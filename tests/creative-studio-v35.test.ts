import test from 'node:test';
import assert from 'node:assert/strict';
import {createProject,applyCommand,typographyFor,type Element} from '../lib/creative-studio/core';
import {hasLanguageStyleDifferences} from '../lib/creative-studio/style-differences';
import {typographyChanges} from '../lib/creative-studio/multilingual-typography';
import {projectPackage,readProjectPackage} from '../lib/creative-studio/project-package';

test('old independent styles survive archives and confirmed per-layer copy survives a new archive',async()=>{
 const project=createProject();
 const page=project.document.pages[0];
 const style={fontFamily:'Arial, sans-serif',fontWeight:400,minFontPx:18,maxFontPx:40,lineHeight:1.2,paddingPx:2,letterSpacingPx:0,align:'start' as const};
 page.elements=['a','b'].map((id,z):Element=>({id,z,kind:'text',fieldId:id,visible:true,locked:false,rotation:0,box:{x:.1,y:.1,width:.8,height:.4},typography:{...style,color:z?'#445566':'#112233'},localeTypography:{en:{...style,color:'#998877'}},region:{id,geometry:{kind:'rect',outline:{x:0,y:0,width:1,height:1},flowBoxes:[{id:'flow',order:0,box:{x:0,y:0,width:1,height:1}}]}}}));
 project.sourceContent.fields=['a','b'].map(id=>({id,values:{ru:'Лес',en:'Forest',he:'יער'}}));
 project.workspace={locale:'he'};
 assert.equal(hasLanguageStyleDifferences(project),true);
 const original=await readProjectPackage(await(await projectPackage(project)).arrayBuffer(),'restored');
 assert.equal(typographyFor(original.project.document.pages[0].elements[0],'en').color,'#998877');
 const {commands}=typographyChanges(page.elements.map(element=>({element,pageId:page.id})),'ru',true);
 const changed=applyCommand(project,{type:'Batch',commands});
 assert.equal(hasLanguageStyleDifferences(changed),false);
 assert.deepEqual(changed.sourceContent,project.sourceContent);
 const restored=await readProjectPackage(await(await projectPackage(changed)).arrayBuffer(),'restored');
 for(const [i,element] of restored.project.document.pages[0].elements.entries()){
  for(const language of ['ru','en','he'] as const)assert.equal(typographyFor(element,language).color,i?'#445566':'#112233');
 }
 assert.equal(restored.project.workspace?.locale,'he');
});
