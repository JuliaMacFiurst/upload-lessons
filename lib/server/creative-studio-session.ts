import { createPagesServerClient } from '@supabase/auth-helpers-nextjs';
import type { NextApiRequest, NextApiResponse } from 'next';
import { assertAdminUser, getServiceSupabaseClient } from './admin-session';

export async function requireCreativeStudioSession(req:NextApiRequest,res:NextApiResponse){
  const client=createPagesServerClient({req,res});
  const {data:{user},error}=await client.auth.getUser();
  assertAdminUser(user,error);
  return {supabase:getServiceSupabaseClient(),ownerId:user!.id};
}
