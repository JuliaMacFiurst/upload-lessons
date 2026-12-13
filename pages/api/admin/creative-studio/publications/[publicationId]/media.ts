import {draftMetadataSchema} from '../../../../../../lib/creative-studio/publication-request';
import {randomUUID} from 'node:crypto';
import type {NextApiRequest,NextApiResponse} from 'next';
import {z} from 'zod';
import {requireAdminSession} from '../../../../../../lib/server/admin-session';
import {loadBedtimeStory} from '../../../../../../lib/server/bedtime-stories-admin';
import {isMinimalPublication} from '../../../../../../lib/server/minimal-publication';
import {validatePublishedWebp} from '../../../../../../lib/server/creative-studio-export-policy';
import {uploadPublicR2Object,headPublicR2Object} from '../../../../../../lib/server/r2-storage';
export const config={api:{bodyParser:{sizeLimit:'7mb'}}};
const input=z.object({metadata:draftMetadataSchema.optional(),expectedUpdatedAt:z.string(),pageNumber:z.number().int().min(1).max(10),locale:z.enum(['ru','en','he','shared']),webp:z.string().max(6_666_700)}).strict();
export default async function handler(req:NextApiRequest,res:NextApiResponse){
 res.setHeader('Cache-Control','private, no-store');if(req.method!=='POST')return res.status(405).json({error:'Method not allowed'});
 let supabase;try{supabase=await requireAdminSession(req, res)}catch{return res.status(401).json({error:'Unauthorized'})}
 try{const id=z.string().uuid().parse(req.query.publicationId),body=input.parse(req.body),story=await loadBedtimeStory(supabase,id);
 if(story.status!=='draft'||!isMinimalPublication(story)||story.updated_at!==body.expectedUpdatedAt)return res.status(409).json({error:'Publication changed or incompatible'});
 if(body.metadata&&body.metadata.slug!==story.slug)throw Error('Invalid material slug');
 const page=(body.metadata?.pages[body.pageNumber-1]??story.slides[body.pageNumber-1]?.layers[0]) as unknown as import('../../../../../../lib/creative-studio/publication-contract').PublicPage;if(!page||(page.mode==='A'?(body.locale!=='shared'):(body.locale==='shared')))throw Error('Invalid final page slot');
 const match=/^data:image\/webp;base64,([A-Za-z0-9+/]+={0,2})$/.exec(body.webp);if(!match)throw Error('Only final WebP is accepted');const bytes=Buffer.from(match[1],'base64');await validatePublishedWebp(bytes,'image/webp',page);
 const key=`bedtime_story/${story.slug}/creative-publication/${id}/${body.pageNumber}/${body.locale}/${randomUUID()}.webp`,url=await uploadPublicR2Object({key,body:bytes,contentType:'image/webp'});const stored=await headPublicR2Object(key);if(!stored||stored.size!==bytes.length||stored.contentType.split(';')[0]!=='image/webp')throw Error('R2 upload verification failed');return res.status(200).json({key,url});
 }catch(error){return res.status(400).json({error:error instanceof Error?error.message:'Invalid WebP'})}
}
