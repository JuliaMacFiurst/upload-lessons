import test from 'node:test';
import assert from 'node:assert/strict';
import type {SupabaseClient} from '@supabase/supabase-js';
import {createProject,applyCommand} from '../lib/creative-studio/core';
import {buildLibraryPayload,assertPublishable,creativeProjectFromStory,type ExportedPage} from '../lib/creative-studio/library-adapter';
import {createBedtimeStory,publishBedtimeStory,loadBedtimeStory} from '../lib/server/bedtime-stories-admin';

const storyId='c585c654-79c1-45fb-a716-6be8f3ca9df8';
function fakeDatabase(){
  let row:Record<string,unknown>|null=null;
  let writes=0;
  const from=(table:string)=>({
    select:(columns:string)=>{
      if(table==='library_categories')return {in:async (_field:string,slugs:string[])=>({data:slugs.map((slug,i)=>({id:`category-${i}`,slug})),error:null})};
      if(table==='bedtime_story_categories')return {eq:async()=>({data:[{library_categories:{slug:'stories'}}],error:null})};
      const filters:Record<string,unknown>={};
      const query={eq(field:string,value:unknown){filters[field]=value;return query},neq(){return query},limit(){return query},async single(){return {data:columns==='*'?row:null,error:row?null:{message:'Not found'}}},then(resolve:(value:{data:unknown[];error:null})=>void){return Promise.resolve({data:[],error:null}).then(resolve)}};
      return query;
    },
    insert:(value:Record<string,unknown>|unknown[])=>({select:()=>({single:async()=>{if(table==='bedtime_stories'){row={id:storyId,...value as Record<string,unknown>,created_at:null,updated_at:'2026-11-24T10:00:00Z'};writes++}return {data:{id:storyId},error:null}}}),then(resolve:(value:{error:null})=>void){return Promise.resolve({error:null}).then(resolve)}}),
    update:(value:Record<string,unknown>)=>{
      const filters:Record<string,unknown>={};
      const query={eq(field:string,expected:unknown){filters[field]=expected;return query},select(){return query},async maybeSingle(){if(!row||Object.entries(filters).some(([key,expected])=>row?.[key]!==expected))return {data:null,error:null};row={...row,...value,updated_at:'2026-11-24T11:00:00Z'};writes++;return {data:{id:storyId},error:null}}};
      return query;
    },
    delete:()=>({eq:async()=>({error:null})}),
  });
  return {client:{from} as unknown as SupabaseClient,get row(){return row},get writes(){return writes}};
}

test('existing Library draft-to-exported path preserves old row until complete localized exports exist',async()=>{
  const db=fakeDatabase();let project=createProject('admin');
  project={...project,library:{...project.library!,title:{ru:'Открытка',en:'Card',he:'כרטיס'},description:{ru:'Описание',en:'Description',he:'תיאור'}}};
  project=applyCommand(project,{type:'AddPage'});project=applyCommand(project,{type:'AddPage'});
  const created=await createBedtimeStory(db.client,buildLibraryPayload(project));
  assert.equal(created.status,'draft');assert.equal(created.is_published,false);
  assert.equal((db.row?.full_json as Record<string,unknown>).creative_studio,undefined);
  const exports:ExportedPage[]=project.document.pages.flatMap((page,index)=>['ru','en','he'].map(locale=>({pageId:page.id,locale:locale as ExportedPage['locale'],key:`bedtime_story/${created.slug}/${locale}/slide-0${index+1}-uuid.webp`,url:`https://media.example/${locale}-${index+1}.webp`})));
  assert.throws(()=>assertPublishable(project,exports.slice(0,-1)),/Missing HE export/);
  assert.equal((await loadBedtimeStory(db.client,storyId)).status,'draft');
  const payload=buildLibraryPayload(project,exports);
  const published=await publishBedtimeStory(db.client,storyId,{title:payload.title,description:payload.description,content_type:payload.content_type,media:payload.media,slides:payload.slides,replaceSlides:true,cover_image_url:payload.cover_image_url,exported_image_urls:payload.exported_image_urls,replaceExportedImageUrls:true},new Date('2026-11-24T10:30:00Z'),created.updated_at||undefined);
  assert.equal(published.status,'exported');assert.equal(published.is_published,true);
  assert.equal(published.exported_image_urls['he-03'],exports[8].url);
  assert.equal(published.slides[2].slide_number,3);
  assert.equal(db.writes,2);
  await assert.rejects(()=>publishBedtimeStory(db.client,storyId,{title:payload.title},new Date(),'2026-11-24T10:00:00Z'),/changed/);
  assert.equal(db.writes,2);
  const revisedExports=exports.map(item=>({...item,url:item.url.replace('.webp','-v2.webp')}));
  const revised=buildLibraryPayload(project,revisedExports);
  assert.equal((await loadBedtimeStory(db.client,storyId)).exported_image_urls['he-03'],exports[8].url);
  const republished=await publishBedtimeStory(db.client,storyId,{title:revised.title,description:revised.description,content_type:revised.content_type,media:revised.media,slides:revised.slides,replaceSlides:true,cover_image_url:revised.cover_image_url,exported_image_urls:revised.exported_image_urls,replaceExportedImageUrls:true},new Date('2026-11-24T11:30:00Z'),published.updated_at||undefined);
  assert.equal(republished.exported_image_urls['he-03'],revisedExports[8].url);
  assert.equal(db.writes,3);
});

test('editable Creative Studio document reuses its Library row and is never part of publication payload',async()=>{
 const db=fakeDatabase();let project=createProject('0c569920-3a64-4fc4-871a-184be00a1234');
 project={...project,library:{...project.library!,title:{ru:'Макет',en:'Layout',he:'פריסה'},description:{ru:'Описание',en:'Description',he:'תיאור'}}};
 const created=await createBedtimeStory(db.client,buildLibraryPayload(project));
 const stored=await db.client.from('bedtime_stories').update({creative_studio_document:project,creative_studio_owner_id:project.ownerId}).eq('id',created.id).eq('updated_at',created.updated_at).select('id').maybeSingle();
 assert.equal(stored.error,null);assert.ok(stored.data);
 const reopened=creativeProjectFromStory(await loadBedtimeStory(db.client,created.id));
 assert.equal(reopened?.id,project.id);assert.equal(reopened?.library?.storyId,created.id);
 assert.equal((buildLibraryPayload(project).full_json as Record<string,unknown>).creative_studio,undefined);
 const exports:ExportedPage[]=project.document.pages.flatMap((page,index)=>['ru','en','he'].map(locale=>({pageId:page.id,locale:locale as ExportedPage['locale'],key:`bedtime_story/${created.slug}/${locale}/slide-0${index+1}-uuid.webp`,url:`https://media.example/${locale}-${index+1}.webp`})));
 const payload=buildLibraryPayload(project,exports);
 const published=await publishBedtimeStory(db.client,created.id,{title:payload.title,description:payload.description,content_type:payload.content_type,media:payload.media,slides:payload.slides,replaceSlides:true,cover_image_url:payload.cover_image_url,exported_image_urls:payload.exported_image_urls,replaceExportedImageUrls:true},new Date(),reopened?.library?.serverUpdatedAt);
 assert.equal(creativeProjectFromStory(published)?.id,project.id);
});
