import { bedtimeStoryPayloadSchema, type BedtimeStoryRecord } from '../bedtime-stories/types';
import { type PublicationMetadata, type PublishedFile } from '../creative-studio/publication-request';
import { isPublicPage } from '../creative-studio/publication-contract';
export function isMinimalPublication(story:BedtimeStoryRecord){return !story.creative_studio_document&&!story.creative_studio_owner_id&&story.slides.length>0&&story.slides.every(slide=>slide.layers.length===1&&isPublicPage(slide.layers[0]));}
export function minimalPayload(metadata:PublicationMetadata,files:PublishedFile[]=[]){
 const urls:Record<string,string>={};for(const [index,page] of metadata.pages.entries())for(const locale of ['ru','en','he'] as const){const file=files.find(f=>f.pageId===page.pageId&&(f.locale===locale||f.locale==='shared'));if(file)urls[`${locale}-${String(index+1).padStart(2,'0')}`]=file.url;}
 const first=urls['ru-01']||'';
 return bedtimeStoryPayloadSchema.parse({slug:metadata.slug,status:'draft',title:metadata.title,description:metadata.description,category_slugs:[metadata.category],content_type:metadata.contentType,full_json:{},media:{url:metadata.contentType==='image'?first:'',posterUrl:'',mimeType:first?'image/webp':''},cover_image_url:first||null,exported_image_urls:urls,slides:metadata.pages.map((page,index)=>({slide_number:index+1,text:metadata.title,image_url:urls[`ru-${String(index+1).padStart(2,'0')}`]||'',layers:[page]}))});
}
