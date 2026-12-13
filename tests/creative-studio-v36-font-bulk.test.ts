import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fontCoverage} from '../lib/creative-studio/font-coverage';
import {resolveFont,setFontAvailability,supportsText} from '../lib/creative-studio/fonts';
import {createProject,applyCommand,authoredTypography,typographyFor,initialHistory,dispatch,undo,redo} from '../lib/creative-studio/core';
import {typographyChanges} from '../lib/creative-studio/multilingual-typography';
import {selectTreeRows} from '../lib/creative-studio/multi-selection';
const nunito='Nunito, Arial, sans-serif',varela='Varela Round, Arial, sans-serif',arial='Arial, sans-serif';
test('fallback uses actual text coverage and Varela availability, without inventing Hebrew support for Nunito',()=>{
 assert.ok(supportsText(nunito,'Лес Forest'));assert.ok(!supportsText(nunito,'יער'));assert.ok(supportsText(varela,'יער'));assert.ok(!supportsText(varela,'Лес'));
 assert.equal(resolveFont(nunito,'he','יער').family,varela);assert.equal(resolveFont(nunito,'he','Forest').family,nunito);assert.equal(resolveFont(varela,'ru','Лес').family,arial);
 setFontAvailability(varela,false);try{assert.equal(resolveFont(nunito,'he','יער').family,arial)}finally{setFontAvailability(varela,true)}
 assert.equal(resolveFont(nunito,'he','יער😀').missing,true);
});
test('generated coverage is tied to the exact audited local font bytes',()=>{
 for(const entry of Object.values(fontCoverage))for(const [i,file] of entry.files.entries())if(!file.startsWith('/System/')||existsSync(file))assert.equal(createHash('sha256').update(readFileSync(file)).digest('hex'),entry.sha256[i],file);
});
function fixture(){let p=createProject();const style={fontFamily:nunito,fontWeight:400,fontPx:24,mode:'manual' as const,minFontPx:18,maxFontPx:40,lineHeight:1.2,letterSpacingPx:0,paddingPx:0,align:'start' as const,color:'#112233'};for(const [index,id] of ['a','b','locked'].entries()){
 p.sourceContent.fields.push({id,values:{ru:'Лес',en:'Forest',he:'יער'}});p=applyCommand(p,{type:'AddElement',pageId:p.document.pages[0].id,element:{id,fieldId:id,kind:'text',visible:true,locked:id==='locked',z:index,box:{x:.1,y:.1,width:.8,height:.3},rotation:0,region:{id,geometry:{kind:'rect',outline:{x:0,y:0,width:1,height:1},flowBoxes:[{id:'flow',order:0,box:{x:0,y:0,width:1,height:1}}]}},typography:{...style,fontPx:24+index,color:index?'#334455':'#112233'}}});}return p}
test('bulk property commands preserve untapped values and explicit HE override through RU updates, with atomic undo/redo',()=>{
 let p=fixture();const page=p.document.pages[0],targets=page.elements.map(element=>({pageId:page.id,element}));
 let h=dispatch(initialHistory(p),{type:'Batch',commands:typographyChanges(targets,'ru',false,{fontFamily:arial}).commands});
 assert.equal(h.past.length,1);assert.equal(h.present.document.pages[0].elements[1].typography?.fontPx,25);assert.equal(h.present.document.pages[0].elements[1].typography?.color,'#334455');assert.equal(h.present.document.pages[0].elements[2].typography?.fontFamily,nunito);
 assert.deepEqual(undo(h).present,p);assert.deepEqual(redo(undo(h)).present,h.present);
 p=h.present;h=dispatch(h,{type:'Batch',commands:typographyChanges(p.document.pages[0].elements.map(element=>({pageId:page.id,element})),'he',false,{fontFamily:'Amatic SC, Arial, sans-serif'}).commands});
 const el=h.present.document.pages[0].elements[0];assert.deepEqual(Object.keys(el.languageStyles!.he!),['fontFamily']);
 h=dispatch(h,{type:'UpdateTypography',pageId:page.id,elementId:el.id,locale:'ru',typography:{...authoredTypography(el,'ru'),fontFamily:nunito,color:'#cc0000'},forceProperties:['fontFamily','color']});
 assert.equal(typographyFor(h.present.document.pages[0].elements[0],'he').fontFamily,'Amatic SC, Arial, sans-serif');assert.equal(authoredTypography(h.present.document.pages[0].elements[0],'he').color,'#cc0000');
});
test('sparse color update never stores an automatically selected HE fallback',()=>{const p=fixture(),el=p.document.pages[0].elements[0],pageId=p.document.pages[0].id;const next=applyCommand(p,{type:'Batch',commands:typographyChanges([{element:el,pageId}],'he',false,{color:'#ff0000'}).commands});assert.deepEqual(next.document.pages[0].elements[0].languageStyles?.he,{color:'#ff0000'});assert.equal(typographyFor(next.document.pages[0].elements[0],'he').fontFamily,varela)});
test('visible tree ranges, discontiguous toggles and checkbox selections share one id set',()=>{
 const visible=['a','b','graphic','locked','d'];assert.deepEqual(selectTreeRows(visible,['a'],'locked','a',true,false),['a','b','graphic','locked']);assert.deepEqual(selectTreeRows(visible,['a'],'d','a',false,true),['a','d']);assert.deepEqual(selectTreeRows(visible,['a','d'],'a','d',false,true),['d']);assert.deepEqual(selectTreeRows(['a','group-tail'],['a'],'group-tail','a',true,false),['a','group-tail']);
});
