import assert from 'node:assert/strict';
import test from 'node:test';
import { applyCommand, createProject, dispatch, initialHistory, redo, undo, validateProject } from '../lib/creative-studio/core';
import { parseContentImport, contentExample } from '../lib/creative-studio/import-text';
import { placementStatus, publicationPlacementProblems, reconcileContent } from '../lib/creative-studio/content-workflow';
import { InvalidCvcSource, projectCanonicalSource } from '../lib/creative-studio/cvc/source';
import { digestV1 } from '../lib/creative-studio/cvc/digest';
import { projectPackage, readProjectPackage } from '../lib/creative-studio/project-package';

function sample() {
  const project = createProject();
  project.sourceContent.fields = reconcileContent(project, parseContentImport(JSON.stringify(contentExample)).items);
  return project;
}

test('CVC projects legacy and V2 strings without normalization or identity inference', async () => {
  const project = sample();
  const texts = {ru:'  ё\n', en:'e\u0301', he:'שָׁלוֹם'};
  const legacy = parseContentImport(JSON.stringify({items: [
    {type:'body', ...texts}, {type:'body', ...texts},
  ]}));
  project.sourceContent.fields = reconcileContent(createProject(), legacy.items);
  const projection = await projectCanonicalSource(project);
  assert.equal(projection.fields.length, 2);
  assert.notEqual(projection.fields[0].fieldId, projection.fields[1].fieldId);
  assert.deepEqual(projection.fields[0].values, texts);
  assert(Object.isFrozen(projection.fields[0].values));
  const v2 = await projectCanonicalSource(sample());
  assert.deepEqual(v2.fields.map(field => [field.fieldId, field.sourceType]), [['heading','title'], ['step-1','body']]);
});

test('CVC retains source order, page assignments, old fields and effective conflicts', async () => {
  const project = applyCommand(sample(), {type:'AddPage'});
  const original = project.sourceContent.fields;
  project.sourceContent.fields = reconcileContent(project, parseContentImport(JSON.stringify({items:[
    {...contentExample.items[1], page:2}, contentExample.items[0],
  ]})).items);
  assert.equal(project.sourceContent.fields[0].id, original[1].id);
  project.sourceContent.fields[0].skipped = true;
  project.sourceContent.fields[1].removed = true;
  const [first, second] = project.document.pages;
  const box = {x:0,y:0,width:1,height:1};
  first.elements.push({
    kind:'text', id:'layer', fieldId:'heading', visible:false, locked:false, z:0, box, rotation:0,
    region:{id:'region',geometry:{kind:'rect',outline:box,flowBoxes:[{id:'flow',order:0,box}]}},
    typography:{fontFamily:'Nunito, Arial, sans-serif',fontWeight:400,minFontPx:18,maxFontPx:42,lineHeight:1.24,paddingPx:8,letterSpacingPx:0,align:'start'},
    overrides:{ru:'Редакторское значение'},
  });
  const result = await projectCanonicalSource(project);
  assert.deepEqual(result.fields.map(field => field.pageIds), [[second.id],[first.id]]);
  assert.deepEqual(result.fields.map(field => field.required), [true, false]);
  assert.equal(result.fields[1].values.ru, 'Наш лес');
  assert.equal(result.fields[1].layers[0].effectiveDifferences.ru, 'Редакторское значение');
  for (const code of ['hidden-layer','effective-text-differs','removed-field','skipped-field']) {
    assert(result.diagnostics.some(issue => issue.code === code));
  }
});

test('CVC validates actual input and distinguishes missing locales and dangling semantic references', async () => {
  const project = sample();
  project.sourceContent.fields[0].values.he = '';
  project.cvcFoundation = {version:1,semantics:[
    {kind:'required',provenance:'model-proposal',fieldId:'heading',required:false,reason:'proposal'},
    {kind:'heading',provenance:'owner-confirmed',fieldId:'heading',relatedFieldIds:['unknown']},
  ]};
  const result = await projectCanonicalSource(project);
  assert(result.fields[0].required);
  assert(result.diagnostics.some(issue => issue.code === 'missing-locale-text' && issue.locale === 'he'));
  assert(result.diagnostics.some(issue => issue.code === 'unknown-semantic-reference'));
  Object.assign(project.sourceContent.fields[0].values, {he:undefined});
  await assert.rejects(projectCanonicalSource(project), error => error instanceof InvalidCvcSource &&
    error.diagnostics.some(issue => issue.code === 'missing-locale-text'));
  project.document.pages[0].width = -1;
  await assert.rejects(projectCanonicalSource(project), InvalidCvcSource);
});

test('CVC digests ignore UI and save revisions, track actual edits, and recover after Undo and reimport', async () => {
  const project = sample();
  const initial = (await projectCanonicalSource(project)).digests;
  const changedUi = {...project, revision:99, updatedAt:'another time', workspace:{locale:'he' as const}};
  assert.deepEqual((await projectCanonicalSource(changedUi)).digests, initial);
  const updated = dispatch(initialHistory(project), {
    type:'ReplaceSourceContent', fields:project.sourceContent.fields.map(field => ({...field, values:{...field.values, ru:field.values.ru+' '}})),
  });
  const updatedDigests = (await projectCanonicalSource(updated.present)).digests;
  assert.notEqual(updatedDigests.canonical, initial.canonical);
  assert.deepEqual((await projectCanonicalSource(undo(updated).present)).digests, initial);
  assert.deepEqual((await projectCanonicalSource(redo(undo(updated)).present)).digests, updatedDigests);
  const reimport = applyCommand(project, {type:'ReplaceSourceContent',
    fields:reconcileContent(project, parseContentImport(JSON.stringify(contentExample)).items)});
  assert.deepEqual((await projectCanonicalSource(reimport)).digests, initial);
  const resized = applyCommand(project, {type:'ChangeCanvasFormat', width:600, height:900});
  assert.notEqual((await projectCanonicalSource(resized)).digests.geometry, initial.geometry);
  assert.notEqual(await digestV1('text','é'), await digestV1('text','e\u0301'));
});

test('CVC container is optional and survives ZIP copy without leaking stale evidence', async () => {
  for (const withFoundation of [false, true]) {
    const project = sample();
    if (withFoundation) project.cvcFoundation = {version:1,semantics:[
      {kind:'group',provenance:'owner-confirmed',fieldIds:['heading','step-1'],keepTogether:true},
    ]};
    assert.deepEqual(validateProject(project), []);
    const copy = await readProjectPackage(await (await projectPackage(project)).arrayBuffer(), 'new-owner');
    assert.deepEqual(copy.project.cvcFoundation, project.cvcFoundation);
    assert.deepEqual(copy.project.sourceContent, project.sourceContent);
    assert.notEqual(copy.project.id, project.id);
  }
});

test('CVC placement guards both publication paths and an explicit move preserves layer identity and styles', async () => {
  const project = applyCommand(sample(), {type:'AddPage'});
  const [first, second] = project.document.pages;
  second.width=600;
  second.height=900;
  const field=project.sourceContent.fields[0];
  const bounds={x:.1,y:.1,width:.6,height:.2};
  const rect={x:0,y:0,width:1,height:1};
  first.elements.push({
    kind:'text',id:'heading-layer',fieldId:field.id,visible:true,locked:false,z:0,box:bounds,rotation:4,
    region:{id:'area',geometry:{kind:'rect',outline:rect,flowBoxes:[{id:'flow',order:0,box:rect}]}},
    typography:{fontFamily:'Nunito, Arial, sans-serif',fontWeight:700,minFontPx:18,maxFontPx:32,lineHeight:1.3,paddingPx:6,letterSpacingPx:1,align:'center'},
    overrides:{en:'Custom English'},styleInheritance:1,languageStyles:{he:{fontWeight:400}},
  });
  assert.equal(placementStatus(project,field),'placed');
  const changed=reconcileContent(project,parseContentImport(JSON.stringify({items:[
    {...contentExample.items[0],page:2},contentExample.items[1],
  ]})).items);
  const movedSource=applyCommand(project,{type:'ReplaceSourceContent',fields:changed});
  assert.equal(movedSource.sourceContent.fields[0].id,field.id);
  for(const draft of [true,false]) assert(publicationPlacementProblems(movedSource,draft).some(item=>item.id===field.id));
  assert((await projectCanonicalSource(movedSource)).diagnostics.some(item=>item.code==='layer-on-other-page'&&item.severity==='blocking'));
  const history=dispatch(initialHistory(movedSource),{type:'MoveTextToAssignedPage',pageId:first.id,elementId:'heading-layer'});
  const moved=history.present.document.pages[1].elements[0];
  assert.deepEqual(moved,first.elements[0]);
  assert.equal(placementStatus(history.present,changed[0]),'placed');
  assert.equal(undo(history).present.document.pages[0].elements[0].id,moved.id);
  assert.equal(redo(undo(history)).present.document.pages[1].elements[0].id,moved.id);

  const returnedSource=applyCommand(history.present,{type:'ReplaceSourceContent',
    fields:reconcileContent(history.present,parseContentImport(JSON.stringify(contentExample)).items)});
  const returned=applyCommand(returnedSource,{type:'MoveTextToAssignedPage',pageId:second.id,elementId:moved.id});
  assert.deepEqual(returned.document.pages[0].elements[0],first.elements[0]);
  const unchanged=reconcileContent(returned,parseContentImport(JSON.stringify(contentExample)).items);
  assert.equal(placementStatus(returned,unchanged[0]),'placed');

  const duplicate={...returned.document.pages[0].elements[0],id:'duplicate',z:1};
  returned.document.pages[0].elements.push(duplicate);
  assert.equal(placementStatus(returned,unchanged[0]),'placed');
  returned.document.pages[0].groups=[{id:'hidden-group',name:'Hidden',elementIds:[duplicate.id],visible:false}];
  assert.equal(placementStatus(returned,unchanged[0]),'needs-review');
  returned.document.pages[0].groups=[];
  duplicate.overrides={he:''};
  assert.equal(placementStatus(returned,unchanged[0]),'needs-review');
  returned.document.pages[0].elements=[];
  assert.equal(placementStatus(returned,unchanged[0]),'unplaced');
  assert.equal(placementStatus(returned,{...unchanged[0],skipped:true}),'skipped');
  assert.equal(placementStatus(returned,{...unchanged[0],removed:true}),'needs-review');
});
