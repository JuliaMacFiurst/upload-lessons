import type {NextApiRequest,NextApiResponse} from 'next';
import {z} from 'zod';
import {requireAdminSession} from '../../../../../lib/server/admin-session';
import {createBedtimeStory} from '../../../../../lib/server/bedtime-stories-admin';
import {draftMetadataSchema} from '../../../../../lib/creative-studio/publication-request';
import {minimalPayload} from '../../../../../lib/server/minimal-publication';
/** New publications use the existing Library admin authorization, not private-project ownership columns. */
export default async function handler(req:NextApiRequest,res:NextApiResponse){
 res.setHeader('Cache-Control','private, no-store');if(req.method!=='POST')return res.status(405).json({error:'Method not allowed'});
 let supabase;try{supabase=await requireAdminSession(req, res)}catch{return res.status(401).json({error:'Unauthorized'})}
 try{const {metadata}=z.object({metadata:draftMetadataSchema}).strict().parse(req.body);const story=await createBedtimeStory(supabase,minimalPayload(metadata));return res.status(201).json({id:story.id,slug:story.slug,updatedAt:story.updated_at,status:story.status})}catch(error){return res.status(400).json({error:error instanceof Error?error.message:'Invalid publication'})}
}
