import type { NextApiRequest, NextApiResponse } from 'next';
import { requireCreativeStudioSession } from '../../../../lib/server/creative-studio-session';
import { getAdminSessionErrorStatus,getAdminSessionErrorMessage } from '../../../../lib/server/admin-session';
/** Non-secret storage location, only after the existing admin session check. */
export default async function handler(req:NextApiRequest,res:NextApiResponse){
 res.setHeader('Cache-Control','private, no-store');if(req.method!=='GET')return res.status(405).json({error:'Method not allowed'});
 try{await requireCreativeStudioSession(req,res);const bucket=process.env.R2_BUCKET_NAME?.trim()||null;const account=process.env.R2_ENDPOINT?.match(/^https:\/\/([a-f0-9]{32})\.r2\.cloudflarestorage\.com\/?$/i)?.[1];
 return res.status(200).json({bucket,publicSiteUrl:process.env.NEXT_PUBLIC_SITE_URL?.startsWith('https://')?new URL(process.env.NEXT_PUBLIC_SITE_URL).origin:'https://www.laplapla.com',dashboardUrl:bucket&&account?`https://dash.cloudflare.com/${account}/r2/default/buckets/${encodeURIComponent(bucket)}`:null});
 }catch(error){return res.status(getAdminSessionErrorStatus(error)).json({error:getAdminSessionErrorMessage(error)})}
}
