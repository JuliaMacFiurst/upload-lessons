import test from 'node:test';
import assert from 'node:assert/strict';
import {createProject,applyCommand,dispatch,initialHistory,undo,typographyFor,authoredTypography,elementForLocale,type Element} from '../lib/creative-studio/core';
import {projectPackage,readProjectPackage} from '../lib/creative-studio/project-package';
import {draftMetadataSchema,publicationMetadataSchema} from '../lib/creative-studio/publication-request';
import {metadataErrors,suggestedTitles} from '../lib/creative-studio/material-metadata';
function fixture(){
 const p=createProject();delete p.inheritanceVersion;
 p.sourceContent.fields=[{id:'f',textType:'title',values:{ru:'Лес',en:'Forest',he:'יער'}}];
 const t={fontFamily:'Arial, sans-serif',fontWeight:400,minFontPx:18,maxFontPx:40,fontPx:24,mode:'manual' as const,lineHeight:1.2,letterSpacingPx:0,paddingPx:2,align:'start' as const,color:'#000000'};
 const el:Element={id:'text',fieldId:'f',kind:'text',box:{x:.1,y:.2,width:.6,height:.4},rotation:0,z:0,visible:true,locked:false,typography:t,localeTypography:{en:{...t,color:'#112233'}},region:{id:'r',geometry:{kind:'rect',outline:{x:0,y:0,width:1,height:1},flowBoxes:[{id:'flow',order:0,box:{x:0,y:0,width:1,height:1}}]}}};
 p.document.pages[0].elements=[el];return p;
}
test('legacy migration is reversible and inheritance remains live with independent EN size and HE position',async()=>{
 const p=fixture(),pageId=p.document.pages[0].id;
 let h=dispatch(initialHistory(p),{type:'MigrateInheritance',preserve:false});
 assert.deepEqual(undo(h).present,p);
 let el=h.present.document.pages[0].elements[0];
 h=dispatch(h,{type:'UpdateTypography',pageId,elementId:'text',locale:'en',typography:{...typographyFor(el,'en'),fontPx:20}});
 el=h.present.document.pages[0].elements[0];
 h=dispatch(h,{type:'UpdateTypography',pageId,elementId:'text',locale:'ru',typography:{...typographyFor(el,'ru'),fontFamily:'Nunito, Arial, sans-serif',color:'#ee0000',fontPx:30}});
 el=h.present.document.pages[0].elements[0];
 assert.equal(typographyFor(el,'en').fontPx,20);assert.equal(typographyFor(el,'en').color,'#ee0000');
 assert.equal(typographyFor(el,'he').fontFamily,'Varela Round, Arial, sans-serif');assert.equal(authoredTypography(el,'he').fontFamily,'Nunito, Arial, sans-serif');
 h=dispatch(h,{type:'LanguageGeometry',pageId,elementId:'text',locale:'he',patch:{x:.3,rotation:30}});
 el=h.present.document.pages[0].elements[0];
 assert.equal(elementForLocale(el,'ru').box.x,.1);assert.equal(elementForLocale(el,'en').rotation,0);
 assert.equal(elementForLocale(el,'he').box.x,.3);
 h=dispatch(h,{type:'MoveElement',pageId,elementId:'text',box:{...el.box,y:.3}});
 el=h.present.document.pages[0].elements[0];assert.equal(elementForLocale(el,'he').box.y,.3);
 h=dispatch(h,{type:'ResetInheritance',pageId,elementId:'text',locale:'en',property:'fontPx'});
 assert.equal(typographyFor(h.present.document.pages[0].elements[0],'en').fontPx,30);
 const imported=await readProjectPackage(await(await projectPackage(h.present)).arrayBuffer(),'new');
 assert.equal(typographyFor(imported.project.document.pages[0].elements[0],'en').color,'#ee0000');
 assert.equal(elementForLocale(imported.project.document.pages[0].elements[0],'he').rotation,30);
 assert.deepEqual(imported.project.sourceContent,p.sourceContent);
});
test('preserve migration stores only intentional existing differences',()=>{
 const p=applyCommand(fixture(),{type:'MigrateInheritance',preserve:true}),el=p.document.pages[0].elements[0];
 assert.deepEqual(el.languageStyles?.en,{color:'#112233'});
 assert.equal(typographyFor(el,'he').color,'#000000');
});
test('draft accepts incomplete translations while public metadata errors name the actual missing fields',()=>{
 const p=fixture();p.library!.title={ru:'Лес',en:'',he:''};
 const metadata={slug:'forest',title:p.library!.title,description:p.library!.description,category:'stories',contentType:'image',pages:[{kind:'creative-publication-v1',pageId:'p',mode:'B',width:10,height:10,texts:[]}]};
 assert.equal(draftMetadataSchema.safeParse(metadata).success,true);
 assert.equal(publicationMetadataSchema.safeParse(metadata).success,false);
 assert.deepEqual(metadataErrors(p.library,true),['description.ru','title.en','description.en','title.he','description.he']);
 assert.deepEqual(suggestedTitles(p.sourceContent.fields),p.sourceContent.fields[0].values);
});
test('actual Library draft CAS, failed write, publish, archive and republish retain media',async()=>{
 const {updateBedtimeStory,publishBedtimeStory,loadBedtimeStory}=await import('../lib/server/bedtime-stories-admin');
 const {minimalPayload}=await import('../lib/server/minimal-publication');
 const {publicationMetadataSchema}=await import('../lib/creative-studio/publication-request');
 const metadata=publicationMetadataSchema.parse({slug:'forest',title:{ru:'Лес',en:'Forest',he:'יער'},description:{ru:'Описание',en:'Description',he:'תיאור'},category:'stories',contentType:'image',pages:[{kind:'creative-publication-v1',pageId:'page',mode:'B',width:10,height:10,texts:[]}]});
 const payload=minimalPayload(metadata,['ru','en','he'].map(locale=>({pageId:'page',locale:locale as 'ru'|'en'|'he',key:locale,url:'https://media.example/'+locale+'.webp'})));
 let row:Record<string,unknown>={...payload,id:'c585c654-79c1-45fb-a716-6be8f3ca9df8',created_at:null,updated_at:'v1'};
 let failed=false,race=false;
 const client={from(table:string){
  const filters:Record<string,unknown>={};let patch:Record<string,unknown>|undefined;
  const data=()=>table==='bedtime_story_categories'?[{library_categories:{slug:'stories'}}]:[];
  const query={
   select(){return query},eq(key:string,value:unknown){filters[key]=value;return query},neq(){return query},limit(){return query},
   in:async()=>({data:[{id:'category',slug:'stories'}],error:null}),
   single:async()=>({data:row,error:null}),
   maybeSingle:async()=>{if(failed)return {data:null,error:{message:'isolated database failure'}};if(race||Object.entries(filters).some(([k,v])=>row[k]!==v))return {data:null,error:null};row={...row,...patch,updated_at:String(Number(String(row.updated_at).replace('v',''))+1)};return {data:{id:row.id},error:null}},
   update(value:Record<string,unknown>){patch=value;return query},
   delete(){return query},insert(){return query},
   then(resolve:(v:unknown)=>void){resolve({data:data(),error:null})}
  };return query;
 }} as unknown as import('@supabase/supabase-js').SupabaseClient;
 let saved=await updateBedtimeStory(client,String(row.id),{description:{ru:'Новое'}},'v1');
 assert.equal(saved.status,'draft');assert.equal(saved.is_published,false);
 const prior=structuredClone(row);failed=true;
 await assert.rejects(()=>updateBedtimeStory(client,String(row.id),{title:{ru:'Failure'}},saved.updated_at!),/database failure/);
 assert.deepEqual(row,prior);failed=false;race=true;
 await assert.rejects(()=>updateBedtimeStory(client,String(row.id),{title:{ru:'Race'}},saved.updated_at!),/another session/);
 assert.deepEqual(row,prior);race=false;
 await assert.rejects(()=>updateBedtimeStory(client,String(row.id),{},'stale'),/another session/);
 saved=await publishBedtimeStory(client,String(row.id),{},new Date(),saved.updated_at!);
 assert.equal(saved.is_published,true);
 const urls=saved.exported_image_urls;
 saved=await updateBedtimeStory(client,String(row.id),{status:'archived'},saved.updated_at!);
 assert.equal(saved.is_published,false);assert.deepEqual(saved.exported_image_urls,urls);
 saved=await publishBedtimeStory(client,String(row.id),{},new Date(),saved.updated_at!);
 assert.equal(saved.is_published,true);assert.deepEqual((await loadBedtimeStory(client,String(row.id))).exported_image_urls,urls);
});

test('font fallback is transient, explicit family resets work, and batched reset is one undo step',()=>{
 let p=applyCommand(fixture(),{type:'MigrateInheritance',preserve:false});const pageId=p.document.pages[0].id;
 let el=p.document.pages[0].elements[0];
 p=applyCommand(p,{type:'UpdateTypography',pageId,elementId:el.id,locale:'ru',typography:{...typographyFor(el,'ru'),fontFamily:'Nunito, Arial, sans-serif'},forceProperties:['fontFamily']});
 el=p.document.pages[0].elements[0];
 p=applyCommand(p,{type:'UpdateTypography',pageId,elementId:el.id,locale:'he',typography:{...typographyFor(el,'he'),color:'#123456'}});
 el=p.document.pages[0].elements[0];assert.equal(el.languageStyles?.he?.fontFamily,undefined);
 p=applyCommand(p,{type:'UpdateTypography',pageId,elementId:el.id,locale:'ru',typography:{...typographyFor(el,'ru'),fontFamily:'Arial, sans-serif'},forceProperties:['fontFamily']});
 el=p.document.pages[0].elements[0];assert.equal(authoredTypography(el,'he').fontFamily,'Arial, sans-serif');
 let h=initialHistory(p);h=dispatch(h,{type:'Batch',commands:[{type:'ResetInheritance',pageId,elementId:el.id,locale:'en'},{type:'ResetInheritance',pageId,elementId:el.id,locale:'he'}]});
 assert.equal(h.past.length,1);assert.equal(typographyFor(h.present.document.pages[0].elements[0],'he').color,'#000000');assert.deepEqual(undo(h).present,p);
});

test('linked draft reuses verified new uploads after a failed update, and rejects stale receipts before writing',async()=>{
 const {publishMinimal,PublicationFailure}=await import('../lib/creative-studio/publication-client');
 const {candidate}=await import('../lib/creative-studio/publication-plan');
 const page={kind:'creative-publication-v1' as const,pageId:'p',mode:'A' as const,width:20,height:30,texts:[]};
 const metadata=publicationMetadataSchema.parse({slug:'qa',title:{ru:'Тест',en:'Test',he:'בדיקה'},description:{ru:'Тест',en:'Test',he:'בדיקה'},category:'stories',contentType:'image',pages:[page]});
 const plan={pages:[candidate(page,[{locale:'shared',blob:new Blob([new Uint8Array(20)],{type:'image/webp'})}])],bytes:20,baselineBytes:60,savings:40,revision:'local-v2',comparisons:[]};
 const receipt={id:'draft',slug:'qa',status:'draft',updatedAt:'cas'};let fail=true,stale=false;
 const calls:Array<{url:string;method:string}>=[],originalFetch=globalThis.fetch,originalReader=globalThis.FileReader;
 globalThis.FileReader=class{result='data:image/webp;base64,AAAA';onload?:()=>void;readAsDataURL(){this.onload?.()}} as unknown as typeof FileReader;
 globalThis.fetch=async(url,init)=>{const path=String(url),method=init?.method??'GET';calls.push({url:path,method});if(method==='GET')return Response.json({...receipt,updatedAt:stale?'other':'cas'});if(path.endsWith('/media'))return Response.json({key:'scoped.webp',url:'https://media.example/scoped.webp'});if(fail){fail=false;return Response.json({error:'Finalization unavailable'},{status:503})}return Response.json({...receipt,updatedAt:'new-cas'})};
 try{let attempt;try{await publishMinimal(plan,metadata,{receipt,action:'draft'})}catch(e){assert.ok(e instanceof PublicationFailure);attempt=e.attempt}assert.ok(attempt);
 const saved=await publishMinimal(plan,metadata,{receipt,attempt,action:'draft'});assert.equal(saved.id,'draft');assert.equal(calls.filter(c=>c.url.endsWith('/media')).length,1);assert.equal(calls.filter(c=>c.url.endsWith('/publications')).length,0);
 const before=calls.filter(c=>c.method!=='GET').length;stale=true;await assert.rejects(()=>publishMinimal(plan,metadata,{receipt,action:'draft'}),/another session/);assert.equal(calls.filter(c=>c.method!=='GET').length,before);
 }finally{globalThis.fetch=originalFetch;globalThis.FileReader=originalReader}
});
