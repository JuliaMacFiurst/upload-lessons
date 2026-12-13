import type {NextApiRequest,NextApiResponse} from 'next';
import {getAdminSessionErrorStatus,getAdminSessionErrorMessage} from '../../../../../lib/server/admin-session';
import {requireCreativeStudioSession} from '../../../../../lib/server/creative-studio-session';
import {createBedtimeStory,loadBedtimeStory} from '../../../../../lib/server/bedtime-stories-admin';
import {buildLibraryPayload,creativeProjectFromStory} from '../../../../../lib/creative-studio/library-adapter';
import {validateProject,type CreativeProject} from '../../../../../lib/creative-studio/core';

export default async function handler(req:NextApiRequest,res:NextApiResponse){
  res.setHeader('Cache-Control','private, no-store');
  if(req.method!=='GET'&&req.method!=='POST')return res.status(405).json({error:'Method not allowed'});
  let session:Awaited<ReturnType<typeof requireCreativeStudioSession>>;
  try{session=await requireCreativeStudioSession(req,res)}catch(error){return res.status(getAdminSessionErrorStatus(error)).json({error:getAdminSessionErrorMessage(error)})}
  if(req.method==='POST')return res.status(410).json({error:'Creative Studio projects are local. Use minimal Library publication.'});
  try{
    if(req.method==='GET'){
      const {data,error}=await session.supabase.from('bedtime_stories').select('id,status,updated_at,creative_studio_document,creative_studio_owner_id').eq('creative_studio_owner_id',session.ownerId).order('updated_at',{ascending:false}).limit(50);
      if(error)throw error;
      return res.status(200).json({projects:(data||[]).flatMap(row=>{const raw=row.creative_studio_document as CreativeProject;return raw&&raw.ownerId===row.creative_studio_owner_id&&validateProject(raw).length===0?[{id:raw.id,storyId:row.id,title:raw.title,status:row.status||'draft',updatedAt:row.updated_at}]:[]})});
    }
    const project=req.body?.project as CreativeProject|undefined;
    if(!project||project.ownerId!==session.ownerId||project.library?.storyId||validateProject(project).length)return res.status(400).json({error:'Invalid project'});
    const {data:prior,error:priorError}=await session.supabase.from('bedtime_stories').select('id').eq('creative_studio_owner_id',session.ownerId).contains('creative_studio_document',{id:project.id}).maybeSingle();
    if(priorError)throw priorError;
    if(prior){
      const story=await loadBedtimeStory(session.supabase,prior.id);
      return res.status(200).json({project:creativeProjectFromStory(story)});
    }
    const story=await createBedtimeStory(session.supabase,buildLibraryPayload(project));
    const {data:row,error}=await session.supabase.from('bedtime_stories').update({creative_studio_document:project,creative_studio_owner_id:session.ownerId}).eq('id',story.id).eq('status','draft').select('id').maybeSingle();
    if(error||!row){await session.supabase.from('bedtime_stories').delete().eq('id',story.id).eq('status','draft');throw error||Error('Project storage unavailable')}
    const saved=creativeProjectFromStory(await loadBedtimeStory(session.supabase,story.id));
    if(!saved)throw Error('Project could not be restored');
    return res.status(201).json({project:saved});
  }catch(error){
    const code=error&&typeof error==='object'&&'code' in error&&typeof error.code==='string'?error.code:'unknown';
    console.error('Creative Studio project operation failed', {code});
    return res.status(500).json({error:'Project operation failed'});
  }
}
