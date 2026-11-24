import { bedtimeStoryPayloadSchema, type BedtimeStoryPayload, type BedtimeStoryRecord } from '../bedtime-stories/types';
import { resolveText, validateProject, type CreativeProject, type Page } from './core';

export const STUDIO_LANGUAGES = ['ru','en','he'] as const;
export type ExportedPage = { pageId:string; locale:typeof STUDIO_LANGUAGES[number]; key:string; url:string };

export function librarySlug(project:CreativeProject){return project.library?.slug?.trim() || `creative-${project.id.slice(0,8)}`}
export function pageText(project:CreativeProject,page:Page,locale:typeof STUDIO_LANGUAGES[number]){
  return [...page.elements].filter(element=>element.visible&&element.kind==='text').sort((a,b)=>a.z-b.z)
    .map(element=>resolveText(project,element,locale).trim()).filter(Boolean).join('\n');
}
export function assertPublishable(project:CreativeProject,exports:ExportedPage[]){
  const errors=validateProject(project);
  if(errors.length)throw Error(errors.join(', '));
  if(project.format!=='image'&&project.format!=='slideshow')throw Error('Unsupported publication type');
  if(project.document.pages.length>10)throw Error('Library supports at most 10 pages');
  for(const locale of STUDIO_LANGUAGES){
    if(!project.library?.title[locale]?.trim()||!project.library.description[locale]?.trim())throw Error(`Missing ${locale.toUpperCase()} title or description`);
    for(const page of project.document.pages){
      for(const element of page.elements){
        if(element.visible&&element.kind==='text'&&!resolveText(project,element,locale).trim())throw Error(`Missing ${locale.toUpperCase()} text on page ${page.id}`);
      }
      if(!exports.some(item=>item.pageId===page.id&&item.locale===locale&&item.url&&item.key))throw Error(`Missing ${locale.toUpperCase()} export for page ${page.id}`);
    }
  }
  if(exports.length!==project.document.pages.length*STUDIO_LANGUAGES.length)throw Error('Unexpected export count');
  if(new Set(exports.map(item=>`${item.pageId}:${item.locale}`)).size!==exports.length)throw Error('Duplicate export');
}
export function buildLibraryPayload(project:CreativeProject,exports:ExportedPage[]=[]):BedtimeStoryPayload{
  const published=exports.length>0;
  if(published)assertPublishable(project,exports);
  const byPage=(page:Page,locale:typeof STUDIO_LANGUAGES[number])=>exports.find(item=>item.pageId===page.id&&item.locale===locale)?.url||'';
  const first=project.document.pages[0];
  const title=project.library?.title||{ru:project.title||'Untitled',en:'',he:''};
  const slides=project.format==='slideshow'?project.document.pages.map((page,index)=>({slide_number:index+1,text:{ru:pageText(project,page,'ru')||title.ru||' ',en:pageText(project,page,'en'),he:pageText(project,page,'he')},image_url:byPage(page,'ru')})):[];
  const exported_image_urls:Record<string,string>={};
  for(const [index,page] of project.document.pages.entries())for(const locale of STUDIO_LANGUAGES){const url=byPage(page,locale);if(url)exported_image_urls[`${locale}-${String(index+1).padStart(2,'0')}`]=url}
  const cover=byPage(first,'ru')||null;
  return bedtimeStoryPayloadSchema.parse({
    slug:librarySlug(project),status:'draft',title,description:project.library?.description||{ru:'',en:'',he:''},
    content_type:project.format,media:{url:project.format==='image'?cover||'':'',posterUrl:'',mimeType:project.format==='image'&&cover?'image/webp':''},
    category_slugs:[project.library?.category||'stories'],emotional_theme:{ru:'',en:'',he:''},
    full_json:{},slides,images:{},cover_image_url:cover,
    instagram_caption:{ru:'',en:'',he:''},instagram_hashtags:[],collection_tags:[],visual_tags:[],stamp_assets:[],marker_assets:[],
    exported_image_urls,publish_date:null,is_published:false
  });
}
export function creativeProjectFromStory(story:BedtimeStoryRecord,privateRow?:{document:unknown;updated_at:string;owner_id:string;project_id:string}):CreativeProject|null{
  const value=privateRow?.document;
  if(!value||typeof value!=='object'||Array.isArray(value))return null;
  const project=value as CreativeProject;
  if(validateProject(project).length||project.ownerId!==privateRow?.owner_id||project.id!==privateRow?.project_id)return null;
  return {...project,library:{slug:story.slug,category:story.category_slugs[0]||'stories',title:project.library?.title||story.title,description:project.library?.description||story.description,storyId:story.id,serverUpdatedAt:privateRow?.updated_at}};
}
