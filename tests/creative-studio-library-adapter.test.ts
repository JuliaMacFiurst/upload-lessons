import test from 'node:test';
import assert from 'node:assert/strict';
import {createProject,applyCommand,uid} from '../lib/creative-studio/core';
import {assertPublishable,buildLibraryPayload,creativeProjectFromStory,type ExportedPage} from '../lib/creative-studio/library-adapter';
import type {BedtimeStoryRecord} from '../lib/bedtime-stories/types';

function readyProject(){
 let project=createProject('admin-owner');
 project={...project,library:{...project.library!,title:{ru:'Мастер-класс',en:'Craft guide',he:'מדריך יצירה'},description:{ru:'Делаем открытку',en:'Make a card',he:'יוצרים כרטיס'}}};
 project=applyCommand(project,{type:'AddPage'});
 project=applyCommand(project,{type:'AddPage'});
 return project;
}
function exportsFor(project:ReturnType<typeof readyProject>):ExportedPage[]{return project.document.pages.flatMap((page,index)=>['ru','en','he'].map(locale=>({pageId:page.id,locale:locale as 'ru'|'en'|'he',key:`bedtime_story/${project.library!.slug}/${locale}/slide-0${index+1}-unique.webp`,url:`https://media.laplapla.com/${locale}/${index+1}.webp`})))}

test('draft stays private and published row excludes editable document',()=>{
 const project=readyProject();const payload=buildLibraryPayload(project);
 assert.equal(payload.status,'draft');assert.equal(payload.is_published,false);
 assert.equal(payload.slides.length,3);assert.equal(payload.exported_image_urls['ru-01'],undefined);
 assert.equal(payload.full_json.creative_studio,undefined);
});
test('three page exports map to existing ordered Library keys and localized titles',()=>{
 const project=readyProject();const files=exportsFor(project);assert.doesNotThrow(()=>assertPublishable(project,files));
 const payload=buildLibraryPayload(project,files);
 assert.equal(payload.exported_image_urls['he-03'],files[8].url);
 assert.equal(payload.exported_image_urls['en-02'],files[4].url);
 assert.equal(payload.title.he,'מדריך יצירה');assert.equal(payload.content_type,'slideshow');
});
test('missing locale, duplicate export and oversized slideshow block publication',()=>{
 const project=readyProject();const files=exportsFor(project);
 assert.throws(()=>assertPublishable(project,files.slice(0,-1)),/Missing HE export/);
 assert.throws(()=>assertPublishable(project,[...files,files[0]]),/Unexpected export count|Duplicate export/);
 const oversized={...project,document:{pages:Array.from({length:11},(_,i)=>({...project.document.pages[0],id:uid()+i}))}};
 assert.throws(()=>assertPublishable(oversized,exportsFor(oversized)),/at most 10/);
});
test('single image uses existing media.url and keeps per-language export keys',()=>{
 const project=createProject('admin-owner');project.library={...project.library!,title:{ru:'Кот',en:'Cat',he:'חתול'},description:{ru:'Кот',en:'Cat',he:'חתול'}};
 const files=exportsFor(project);const payload=buildLibraryPayload(project,files);
 assert.equal(payload.content_type,'image');assert.equal(payload.slides.length,0);
 assert.equal(payload.media.url,files[0].url);assert.equal(payload.exported_image_urls['he-01'],files[2].url);
});
test('visible text bound to a missing translation cannot be published',()=>{
 let project=readyProject();
 const fieldId=uid();const elementId=uid();
 project=applyCommand(project,{type:'UpdateText',fieldId,locale:'ru',text:'Привет',scope:'source'});
 project=applyCommand(project,{type:'AddElement',pageId:project.document.pages[0].id,element:{id:elementId,kind:'text',box:{x:0,y:0,width:.5,height:.2},rotation:0,visible:true,locked:false,z:0,fieldId,region:{id:elementId,geometry:{kind:'rect',outline:{x:0,y:0,width:1,height:1},flowBoxes:[{id:uid(),order:0,box:{x:0,y:0,width:1,height:1}}]}},typography:{fontFamily:'Arial',fontWeight:400,minFontPx:12,maxFontPx:24,lineHeight:1.2,letterSpacingPx:0,paddingPx:0,align:'start'}}});
 assert.throws(()=>assertPublishable(project,exportsFor(project)),/Missing EN text/);
});
test('server story restores the editable project only from its private Library columns',()=>{
 const project=readyProject();const payload=buildLibraryPayload(project);
 const story={...payload,id:uid(),created_at:null,updated_at:'2026-11-24T11:00:00Z',creative_studio_document:project,creative_studio_owner_id:project.ownerId} as BedtimeStoryRecord;
 const reopened=creativeProjectFromStory(story);
 assert.equal(reopened?.document.pages.length,3);assert.equal(reopened?.library?.storyId,story.id);
 assert.equal(reopened?.library?.serverUpdatedAt,story.updated_at);
 assert.equal(creativeProjectFromStory({...story,title:{ru:'Старое',en:'Old',he:'ישן'}})?.library?.title.en,'Craft guide');
 assert.equal(creativeProjectFromStory({...story,creative_studio_document:null}),null);
 assert.equal(creativeProjectFromStory({...story,creative_studio_owner_id:'e7f8f9f0-1111-4222-8333-444444444444'}),null);
});
