import type {SupabaseClient} from '@supabase/supabase-js';
import type {CreativeProject} from '../creative-studio/core';

export type PrivateProjectRow={story_id:string;project_id:string;owner_id:string;document:CreativeProject;updated_at:string};

export async function loadPrivateProject(supabase:SupabaseClient,storyId:string,ownerId:string):Promise<PrivateProjectRow|null>{
  const {data,error}=await supabase.from('creative_studio_projects').select('story_id,project_id,owner_id,document,updated_at').eq('story_id',storyId).eq('owner_id',ownerId).maybeSingle();
  if(error)throw error;
  return data as PrivateProjectRow|null;
}
