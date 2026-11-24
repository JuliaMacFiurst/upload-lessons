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
  try{
    if(req.method==='GET'){
      const {data,error}=await session.supabase.from('creative_studio_projects').select('story_id,project_id,document,updated_at').eq('owner_id',session.ownerId).order('updated_at',{ascending:false}).limit(50);
      if(error)throw error;
      const ids=(data||[]).map(row=>row.story_id);
      const statuses=ids.length?await session.supabase.from('bedtime_stories').select('id,status').in('id',ids):{data:[],error:null};
      if(statuses.error)throw statuses.error;
      const statusById=new Map((statuses.data||[]).map(row=>[row.id,row.status]));
      return res.status(200).json({projects:(data||[]).flatMap(row=>{const raw=row.document as CreativeProject;return raw&&validateProject(raw).length===0?[{id:raw.id,storyId:row.story_id,title:raw.title,status:statusById.get(row.story_id)||'draft',updatedAt:row.updated_at}]:[]})});
    }
    const project=req.body?.project as CreativeProject|undefined;
    if(!project||project.ownerId!==session.ownerId||project.library?.storyId||validateProject(project).length)return res.status(400).json({error:'Invalid project'});
    const {data:prior,error:priorError}=await session.supabase.from('creative_studio_projects').select('story_id,project_id,owner_id,document,updated_at').eq('project_id',project.id).eq('owner_id',session.ownerId).maybeSingle();
    if(priorError)throw priorError;
    if(prior){
      const story=await loadBedtimeStory(session.supabase,prior.story_id);
      return res.status(200).json({project:creativeProjectFromStory(story,prior)});
    }
    const story=await createBedtimeStory(session.supabase,buildLibraryPayload(project));
    const {data:row,error}=await session.supabase.from('creative_studio_projects').insert({story_id:story.id,project_id:project.id,owner_id:session.ownerId,document:project}).select('story_id,project_id,owner_id,document,updated_at').single();
    if(error||!row){await session.supabase.from('bedtime_stories').delete().eq('id',story.id).eq('status','draft');throw error||Error('Project storage unavailable')}
    const saved=creativeProjectFromStory(story,row);
    if(!saved)throw Error('Project could not be restored');
    return res.status(201).json({project:saved});
  }catch(error){return res.status(400).json({error:error instanceof Error?error.message:'Project operation failed'})}
}
