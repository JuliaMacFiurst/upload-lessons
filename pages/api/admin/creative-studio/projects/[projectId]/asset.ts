import type {NextApiRequest,NextApiResponse} from 'next';
import {getAdminSessionErrorStatus,getAdminSessionErrorMessage} from '../../../../../../lib/server/admin-session';
import {requireCreativeStudioSession} from '../../../../../../lib/server/creative-studio-session';
import {loadBedtimeStory} from '../../../../../../lib/server/bedtime-stories-admin';
import {loadPrivateProject} from '../../../../../../lib/server/creative-studio-projects';
import {creativeProjectFromStory} from '../../../../../../lib/creative-studio/library-adapter';
import {fetchPublicR2Object} from '../../../../../../lib/server/r2-storage';

export default async function handler(req:NextApiRequest,res:NextApiResponse){
  res.setHeader('Cache-Control','private, no-store');
  if(req.method!=='GET')return res.status(405).json({error:'Method not allowed'});
  let session:Awaited<ReturnType<typeof requireCreativeStudioSession>>;
  try{session=await requireCreativeStudioSession(req,res)}catch(error){return res.status(getAdminSessionErrorStatus(error)).json({error:getAdminSessionErrorMessage(error)})}
  try{
    const storyId=typeof req.query.projectId==='string'?req.query.projectId:'';
    const assetId=typeof req.query.assetId==='string'?req.query.assetId:'';
    const story=await loadBedtimeStory(session.supabase,storyId);
    const row=await loadPrivateProject(session.supabase,storyId,session.ownerId);
    const project=row&&creativeProjectFromStory(story,row);
    if(!project||project.ownerId!==session.ownerId)return res.status(404).json({error:'Project not found'});
    const asset=project.assets[assetId];
    if(!asset?.key||!asset.key.startsWith(`bedtime_story/${story.slug}/creative-assets/`)||asset.mime!=='image/webp')return res.status(404).json({error:'Asset not found'});
    const body=await fetchPublicR2Object(asset.key);
    res.setHeader('Content-Type','image/webp');res.setHeader('X-Content-Type-Options','nosniff');return res.status(200).send(body);
  }catch{return res.status(404).json({error:'Asset unavailable'})}
}
