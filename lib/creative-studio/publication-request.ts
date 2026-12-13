import { z } from 'zod';
import { isPublicPage, type PublicPage } from './publication-contract';
const localized=z.object({ru:z.string().trim().min(1).max(1000),en:z.string().trim().min(1).max(1000),he:z.string().trim().min(1).max(1000)}).strict();
const metadataObject=z.object({slug:z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(80),title:localized,description:localized,category:z.enum(['stories','crafts','science','art']),contentType:z.enum(['image','slideshow']),pages:z.array(z.custom<PublicPage>(isPublicPage)).min(1).max(10)}).strict();
const constrain=(schema:typeof metadataObject)=>schema.refine(v=>v.contentType==='slideshow'||v.pages.length===1).refine(v=>new Set(v.pages.map(p=>p.pageId)).size===v.pages.length).refine(v=>new TextEncoder().encode(JSON.stringify(v)).length<=512_000);
export const publicationMetadataSchema=constrain(metadataObject);
const draftLocalized=z.object({ru:z.string().trim().max(1000),en:z.string().trim().max(1000),he:z.string().trim().max(1000)}).strict();
export const draftMetadataSchema=constrain(metadataObject.extend({title:draftLocalized,description:draftLocalized}) as typeof metadataObject).refine(v=>Object.values(v.title).some(value=>value.trim()),{path:['title','ru'],message:'Title required'});
export type PublicationMetadata=z.infer<typeof publicationMetadataSchema>;
export type PublishedFile={pageId:string;locale:'ru'|'en'|'he'|'shared';key:string;url:string};
export function publicationFileSlots(metadata:PublicationMetadata){return metadata.pages.flatMap(page=>(page.mode==='A'?['shared'] as const:['ru','en','he'] as const).map(locale=>({pageId:page.pageId,locale})));}
