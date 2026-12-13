import {encodeStudioExport} from '../../../../../../lib/server/creative-studio-export-policy';
import {randomUUID} from 'node:crypto';
import sharp from 'sharp';
import type {NextApiRequest,NextApiResponse} from 'next';
import {getAdminSessionErrorStatus,getAdminSessionErrorMessage} from '../../../../../../lib/server/admin-session';
import {requireCreativeStudioSession} from '../../../../../../lib/server/creative-studio-session';
import {loadBedtimeStory} from '../../../../../../lib/server/bedtime-stories-admin';
import {creativeProjectFromStory} from '../../../../../../lib/creative-studio/library-adapter';
import {decodeBedtimeImage,validateBedtimeImage,bedtimeSlideMediaPath} from '../../../../../../lib/server/bedtime-media';
import {hasR2Config,uploadPublicR2Object} from '../../../../../../lib/server/r2-storage';

export const config={api:{bodyParser:{sizeLimit:'30mb'}}};
export default async function handler(req:NextApiRequest,res:NextApiResponse){
  res.setHeader('Cache-Control','private, no-store');
  if(req.method!=='POST')return res.status(405).json({error:'Method not allowed'});
  let session:Awaited<ReturnType<typeof requireCreativeStudioSession>>;
  try{session=await requireCreativeStudioSession(req,res)}catch(error){return res.status(getAdminSessionErrorStatus(error)).json({error:getAdminSessionErrorMessage(error)})}
  if(req.method==='POST')return res.status(410).json({error:'Legacy projects are read-only. Use local workspace and minimal publication.'});
  if(!hasR2Config())return res.status(503).json({error:'R2 is not configured'});
  const storyId=typeof req.query.projectId==='string'?req.query.projectId:'';
  try{
    const story=await loadBedtimeStory(session.supabase,storyId);
    const project=creativeProjectFromStory(story);
    if(!project||project.ownerId!==session.ownerId)return res.status(404).json({error:'Project not found'});
    const {kind,assetId,pageNumber,locale,imageBase64}=req.body||{};
    if(req.body?.kind==='source')return res.status(410).json({error:'Working media stays local. Upload only final WebP through minimal publication.'});
    if(kind!=='source'&&kind!=='export')return res.status(400).json({error:'Invalid media kind'});
    if(kind==='source'&&(typeof assetId!=='string'||!/^[0-9a-f-]{36}$/.test(assetId)))return res.status(400).json({error:'Invalid asset ID'});
    if(kind==='export'&&(!['ru','en','he'].includes(locale)||!Number.isInteger(pageNumber)||pageNumber<1||pageNumber>project.document.pages.length||pageNumber>10))return res.status(400).json({error:'Invalid page export'});
    const input=decodeBedtimeImage(imageBase64);
    await validateBedtimeImage(input);
    const {data,info}=kind==='export'?await encodeStudioExport(input,typeof imageBase64==='string'?imageBase64.match(/^data:([^;]+);base64,/)?.[1]??'':''):await sharp(input,{limitInputPixels:80_000_000}).rotate().resize({width:2600,height:2600,fit:'inside',withoutEnlargement:true}).webp({quality:92,alphaQuality:95}).toBuffer({resolveWithObject:true});
    const key=kind==='export'?bedtimeSlideMediaPath(story.slug,locale,pageNumber):`bedtime_story/${story.slug}/creative-assets/${randomUUID()}.webp`;
    const url=await uploadPublicR2Object({key,body:data,contentType:'image/webp'});
    return res.status(200).json({key,url,mime:'image/webp',width:info.width,height:info.height,sizeBytes:data.length});
  }catch(error){return res.status(400).json({error:error instanceof Error?error.message:'Media upload failed'})}
}
