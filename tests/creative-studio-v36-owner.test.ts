import test from 'node:test';
import assert from 'node:assert/strict';
import {parseContentImport,parseTextImport,contentExample} from '../lib/creative-studio/import-text';
import {createProject,applyCommand,initialHistory,dispatch,undo} from '../lib/creative-studio/core';
import {reconcileContent,contentJson} from '../lib/creative-studio/content-workflow';
import {projectPackage,readProjectPackage} from '../lib/creative-studio/project-package';
import {acquireMedia,MissingSource,sourceLocations} from '../lib/creative-studio/asset-session';

test('V2 metadata stays separate from source queue, remains one command and survives archive',async()=>{
 let p=createProject();const parsed=parseContentImport(JSON.stringify(contentExample));assert.equal(parsed.items.length,2);assert.equal(parsed.metadata?.title?.he,'סדנת יער');
 const original=structuredClone(p);const h=dispatch(initialHistory(p),{type:'Batch',commands:[{type:'ReplaceSourceContent',fields:reconcileContent(p,parsed.items)},{type:'UpdateLibrary',library:{...p.library!,...parsed.metadata}}]});
 p=h.present;assert.deepEqual(undo(h).present,original);assert.equal(p.sourceContent.fields.length,2);assert.equal(p.document.pages[0].elements.length,0);
 assert.deepEqual(parseContentImport(contentJson(p)).metadata,parsed.metadata);
 const restored=await readProjectPackage(await(await projectPackage(p)).arrayBuffer(),'restored');assert.deepEqual(restored.project.library,p.library);
});
test('legacy content import has no metadata patch and V2 rejects wrong types/languages/slug before any command',()=>{
 const legacy={items:contentExample.items};assert.equal(parseContentImport(JSON.stringify(legacy)).metadata,undefined);assert.equal(parseTextImport(JSON.stringify(legacy)).length,2);
 const p=createProject(),before=structuredClone(p);const applied=applyCommand(p,{type:'ReplaceSourceContent',fields:reconcileContent(p,parseTextImport(JSON.stringify(legacy)))});assert.deepEqual(applied.library,before.library);
 for(const patch of [{metadata:{title:{ru:'x',en:2,he:'x'}}},{metadata:{title:{ru:'x',en:'x',he:'x',fr:'x'}}},{metadata:{slug:'INVALID SLUG'}},{schemaVersion:3},{items:[{type:'body',ru:'x'}]}])assert.throws(()=>parseContentImport(JSON.stringify({...contentExample,...patch})));
 assert.deepEqual(p,before);
});
test('capture reads stable bytes instead of expired blob URL and releases only owned video URLs',async()=>{
 const p=createProject();p.assets.photo={name:'Фон',mime:'image/png',url:'blob:http://old-session/dead'};p.assets.video={name:'Video',mime:'video/webm'};
 p.document.pages[0].elements.push({id:'bg',name:'Фон страницы',kind:'image',assetId:'photo',visible:true,locked:true,role:'background',box:{x:0,y:0,width:1,height:1},rotation:0,z:0});
 const original=globalThis.FileReader;globalThis.FileReader=class{result='data:image/png;base64,AAAA';onload?:()=>void;readAsDataURL(){this.onload?.()}} as unknown as typeof FileReader;
 try{const read=async(id:string)=>id==='photo'?new Blob(['photo'],{type:'image/png'}):new Blob(['video'],{type:'video/webm'});const lease=await acquireMedia(p,['photo','video','photo'],read);assert.ok(lease.sources.photo.startsWith('data:image/png'));const video=lease.sources.video;assert.ok((await fetch(video)).ok);lease.release();lease.release();await assert.rejects(()=>fetch(video));assert.deepEqual(sourceLocations(p,'photo'),[{page:1,layer:'Фон страницы'}]);
 await assert.rejects(()=>acquireMedia(p,['photo'],async()=>undefined),(error:unknown)=>error instanceof MissingSource&&error.assetId==='photo');
 }finally{globalThis.FileReader=original}
});

test('V2 duplicate metadata and item text retain separate exact source ranges',async()=>{
 const {jsonRanges}=await import('../lib/creative-studio/content-workflow');
 const raw=JSON.stringify({...contentExample,metadata:{title:{ru:'Same',en:'Same',he:'Same'}},items:[{type:'title',ru:'Same',en:'Same',he:'Same'}]},null,2),ranges=jsonRanges(raw);
 const metadata=ranges.get('/metadata/title/en')!,item=ranges.get('/items/0/en')!;
 assert.equal(JSON.parse(raw.slice(metadata.start,metadata.end)),'Same');assert.equal(JSON.parse(raw.slice(item.start,item.end)),'Same');assert.ok(item.start>metadata.end);
});

test('durable project and history omit temporary media URLs while preserving ids and original document',async()=>{
 const {withoutTemporaryMediaUrls}=await import('../lib/creative-studio/storage');const p=createProject();p.assets.photo={name:'Photo',mime:'image/png',url:'blob:old',posterUrl:'blob:poster'};const before=structuredClone(p);p.localHistory={past:[structuredClone(p)],future:[]};const cleaned=withoutTemporaryMediaUrls(p);
 assert.equal(cleaned.assets.photo.url,undefined);assert.equal(cleaned.localHistory?.past[0].assets.photo.posterUrl,undefined);assert.equal(p.assets.photo.url,'blob:old');assert.equal(cleaned.id,before.id);assert.deepEqual(cleaned.document,before.document);assert.equal(cleaned.assets.photo.name,'Photo');
});
