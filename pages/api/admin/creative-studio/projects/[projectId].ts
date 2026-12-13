import type {NextApiRequest,NextApiResponse} from 'next';
import {getAdminSessionErrorStatus,getAdminSessionErrorMessage} from '../../../../../lib/server/admin-session';
import {requireCreativeStudioSession} from '../../../../../lib/server/creative-studio-session';
import {loadBedtimeStory} from '../../../../../lib/server/bedtime-stories-admin';
import {creativeProjectFromStory} from '../../../../../lib/creative-studio/library-adapter';
import {validateProject,type CreativeProject} from '../../../../../lib/creative-studio/core';

export default async function handler(req:NextApiRequest,res:NextApiResponse){
  res.setHeader('Cache-Control','private, no-store');
  if(req.method!=='GET'&&req.method!=='PUT')return res.status(405).json({error:'Method not allowed'});
  let session:Awaited<ReturnType<typeof requireCreativeStudioSession>>;
  try{session=await requireCreativeStudioSession(req,res)}catch(error){return res.status(getAdminSessionErrorStatus(error)).json({error:getAdminSessionErrorMessage(error)})}
  if(req.method==='PUT')return res.status(410).json({error:'Legacy projects are read-only. Save a local copy.'});
  const storyId=typeof req.query.projectId==='string'?req.query.projectId:'';
  if(!/^[0-9a-f-]{36}$/.test(storyId))return res.status(400).json({error:'Invalid ID'});
  try{
    const story=await loadBedtimeStory(session.supabase,storyId);
    const existing=creativeProjectFromStory(story);
    if(!existing||existing.ownerId!==session.ownerId)return res.status(404).json({error:'Project not found'});
    if(req.method==='GET')return res.status(200).json({project:existing,status:story.status});
    const project=req.body?.project as CreativeProject|undefined;
    if(!project||validateProject(project).length||project.id!==existing.id||project.ownerId!==session.ownerId||project.library?.storyId!==storyId||project.library?.serverUpdatedAt!==story.updated_at||project.library?.slug!==story.slug||project.library?.category!==existing.library?.category)return res.status(409).json({error:'Project changed or metadata invalid'});
    const {data,error}=await session.supabase.from('bedtime_stories').update({creative_studio_document:project}).eq('id',storyId).eq('creative_studio_owner_id',session.ownerId).eq('updated_at',story.updated_at).select('id').maybeSingle();
    if(error)throw error;
    if(!data)return res.status(409).json({error:'Project changed in another session'});
    const updated=await loadBedtimeStory(session.supabase,storyId);
    return res.status(200).json({project:creativeProjectFromStory(updated)});
  }catch(error){return res.status(500).json({error:error instanceof Error?error.message:'Project operation failed'})}
}
