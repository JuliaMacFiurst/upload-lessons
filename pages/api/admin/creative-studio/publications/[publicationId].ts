import stableStringify from 'json-stable-stringify';
const sameJson=(a:unknown,b:unknown)=>stableStringify(a)===stableStringify(b);
import type {NextApiRequest,NextApiResponse} from 'next';
import {z} from 'zod';
import {requireAdminSession} from '../../../../../lib/server/admin-session';
import {loadBedtimeStory,publishBedtimeStory,updateBedtimeStory} from '../../../../../lib/server/bedtime-stories-admin';
import {publicationMetadataSchema,draftMetadataSchema,publicationFileSlots} from '../../../../../lib/creative-studio/publication-request';
import {isMinimalPublication,minimalPayload} from '../../../../../lib/server/minimal-publication';
import {fetchPublicR2Object,parsePublicR2ObjectKey} from '../../../../../lib/server/r2-storage';
import {validatePublishedWebp} from '../../../../../lib/server/creative-studio-export-policy';
const input=z.object({metadata:draftMetadataSchema,action:z.enum(['draft','publish']).default('publish'),expectedUpdatedAt:z.string().min(1),files:z.array(z.object({pageId:z.string(),locale:z.enum(['ru','en','he','shared']),key:z.string(),url:z.string().url()}).strict()).max(30)}).strict();
export default async function handler(req:NextApiRequest,res:NextApiResponse){
 res.setHeader('Cache-Control','private, no-store');if(!['POST','GET'].includes(req.method??''))return res.status(405).json({error:'Method not allowed'});
 let supabase;try{supabase=await requireAdminSession(req, res)}catch{return res.status(401).json({error:'Unauthorized'})}
 try{const id=z.string().uuid().parse(req.query.publicationId);
 if(req.method==='GET'){const story=await loadBedtimeStory(supabase,id);if(!isMinimalPublication(story))return res.status(409).json({error:'Incompatible material'});return res.status(200).json({id:story.id,slug:story.slug,status:story.status,updatedAt:story.updated_at});}
 const body=input.parse(req.body),story=await loadBedtimeStory(supabase,id);
 if(body.action==='publish')publicationMetadataSchema.parse(body.metadata);
 const expected=minimalPayload(body.metadata,body.files);const completed=((['exported','published'].includes(story.status)&&story.is_published)||(body.action==='draft'&&story.status==='draft'&&!story.is_published))&&story.content_type===body.metadata.contentType&&story.category_slugs.includes(body.metadata.category)&&sameJson(story.exported_image_urls,expected.exported_image_urls)&&sameJson(story.slides.map(s=>s.layers[0]),body.metadata.pages)&&sameJson(story.title,expected.title)&&sameJson(story.description,expected.description);
 if(!isMinimalPublication(story)||story.slug!==body.metadata.slug||(!completed&&(!(['draft',...(body.action==='publish'?['archived']:[])].includes(story.status))||story.updated_at!==body.expectedUpdatedAt)))return res.status(409).json({error:'Publication changed or incompatible'});
 if(story.category_slugs?.length&&!story.category_slugs.includes(body.metadata.category))return res.status(409).json({error:'Changing linked draft category requires an atomic Library category update.'});
 const slots=publicationFileSlots(body.metadata);if(body.files.length!==slots.length||new Set(body.files.map(f=>`${f.pageId}:${f.locale}`)).size!==slots.length)throw Error('Invalid final files');
 let fileBytes=0;
 for(const slot of slots){const file=body.files.find(f=>f.pageId===slot.pageId&&f.locale===slot.locale);const index=body.metadata.pages.findIndex(p=>p.pageId===slot.pageId);if(!file||parsePublicR2ObjectKey(file.url)!==file.key||!file.key.startsWith(`bedtime_story/${story.slug}/creative-publication/${id}/${index+1}/${slot.locale}/`))throw Error('Invalid publication file');const blob=await fetchPublicR2Object(file.key);await validatePublishedWebp(blob,'image/webp',body.metadata.pages[index]);fileBytes+=blob.length;}
 const payload=expected;const patch={title:payload.title,description:payload.description,category_slugs:payload.category_slugs,content_type:payload.content_type,media:payload.media,slides:payload.slides,replaceSlides:true,cover_image_url:payload.cover_image_url,exported_image_urls:payload.exported_image_urls,replaceExportedImageUrls:true};const published=completed?story:body.action==='draft'?await updateBedtimeStory(supabase,id,patch,body.expectedUpdatedAt):await publishBedtimeStory(supabase,id,{title:payload.title,description:payload.description,category_slugs:payload.category_slugs,content_type:payload.content_type,media:payload.media,slides:payload.slides,replaceSlides:true,cover_image_url:payload.cover_image_url,exported_image_urls:payload.exported_image_urls,replaceExportedImageUrls:true},new Date(),body.expectedUpdatedAt);
 return res.status(200).json({id:published.id,slug:published.slug,updatedAt:published.updated_at,status:published.status,fileCount:body.files.length,fileBytes,dataBytes:Buffer.byteLength(JSON.stringify(body.metadata),'utf8'),paths:body.files.map(f=>f.key)});
 }catch(error){const message=error instanceof Error?error.message:'Publication failed';return res.status(/changed/.test(message)?409:400).json({error:message})}
}
