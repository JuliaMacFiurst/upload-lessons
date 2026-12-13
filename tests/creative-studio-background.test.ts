import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { createProject, dispatch, initialHistory, undo, redo, validateProject } from '../lib/creative-studio/core';
import { shouldOfferBackgroundResize } from '../lib/creative-studio/background-sizing';

test('background role round trips and legacy locked images remain ordinary',()=>{
 let h=initialHistory(createProject()); const pageId=h.present.document.pages[0].id;
 for(const id of ['one','two']) h=dispatch(h,{type:'AddAssetElement',pageId,asset:{id,mime:'image/png',name:id},element:{id,kind:'image',assetId:id,box:{x:0,y:0,width:1,height:1},rotation:0,visible:true,locked:true,z:id==='one'?0:1}});
 assert.equal(h.present.document.pages[0].elements[0].role,undefined);
 h=dispatch(h,{type:'SetBackground',pageId,elementId:'one',enabled:true});
 h=dispatch(h,{type:'SetBackground',pageId,elementId:'two',enabled:true});
 assert.equal(h.present.document.pages[0].elements.find(e=>e.id==='one')?.role,undefined);
 assert.equal(h.present.document.pages[0].elements.find(e=>e.id==='two')?.role,'background');
 assert.equal(undo(h).present.document.pages[0].elements[0].role,'background');
 assert.equal(redo(undo(h)).present.document.pages[0].elements[1].role,'background');
 assert.deepEqual(validateProject(JSON.parse(JSON.stringify(h.present))),[]);
 const invalid=structuredClone(h.present);invalid.document.pages[0].elements[0].role='background';
 assert.ok(validateProject(invalid).includes('Invalid background role'));
});

test('replacing a background offers its different dimensions and keeps history reversible',()=>{
 let h=initialHistory(createProject());const pageId=h.present.document.pages[0].id;
 const add=(id:string,z:number)=>({type:'AddAssetElement' as const,pageId,asset:{id,mime:'image/png',name:id},element:{id,kind:'image' as const,assetId:id,box:{x:0,y:0,width:1,height:1},rotation:0,visible:true,locked:true,z,role:'background' as const}});
 h=dispatch(h,add('old',0));const before=h;
 assert.equal(shouldOfferBackgroundResize(true,h.present.document.pages[0],{width:1200,height:1800},20_000_000),true);
 assert.equal(shouldOfferBackgroundResize(true,h.present.document.pages[0],{width:900,height:1350},20_000_000),false);
 h=dispatch(h,{type:'RemoveElement',pageId,elementId:'old'});
 h=dispatch(h,{type:'ChangeCanvasFormat',width:1200,height:1800});
 h=dispatch(h,add('new',0));
 h={...h,past:[...before.past,before.present]};
 assert.equal(h.present.document.pages[0].width,1200);
 assert.equal(undo(h).present.document.pages[0].elements[0].id,'old');
 assert.equal(redo(undo(h)).present.document.pages[0].elements[0].id,'new');
});
