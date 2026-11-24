import type {NextApiRequest,NextApiResponse} from 'next';
import {getAdminSessionErrorStatus,getAdminSessionErrorMessage} from '../../../../../../lib/server/admin-session';
import {requireCreativeStudioSession} from '../../../../../../lib/server/creative-studio-session';
import {loadBedtimeStory,publishBedtimeStory} from '../../../../../../lib/server/bedtime-stories-admin';
import {loadPrivateProject} from '../../../../../../lib/server/creative-studio-projects';
import {assertPublishable,buildLibraryPayload,creativeProjectFromStory,type ExportedPage} from '../../../../../../lib/creative-studio/library-adapter';
import {headPublicR2Object,parsePublicR2ObjectKey} from '../../../../../../lib/server/r2-storage';

export default async function handler(req:NextApiRequest,res:NextApiResponse){
  res.setHeader('Cache-Control','private, no-store');
  if(req.method!=='POST')return res.status(405).json({error:'Method not allowed'});
  let session:Awaited<ReturnType<typeof requireCreativeStudioSession>>;
  try{session=await requireCreativeStudioSession(req,res)}catch(error){return res.status(getAdminSessionErrorStatus(error)).json({error:getAdminSessionErrorMessage(error)})}
  const storyId=typeof req.query.projectId==='string'?req.query.projectId:'';
  try{
    const story=await loadBedtimeStory(session.supabase,storyId);
    const row=await loadPrivateProject(session.supabase,storyId,session.ownerId);
    const project=row&&creativeProjectFromStory(story,row);
    if(!project||project.ownerId!==session.ownerId)return res.status(404).json({error:'Project not found'});
    if(req.body?.expectedUpdatedAt!==row!.updated_at)return res.status(409).json({error:'Project changed during export'});
    const exports=req.body?.exports as ExportedPage[]|undefined;
    if(!Array.isArray(exports))return res.status(400).json({error:'Missing exports'});
    assertPublishable(project,exports);
    if(project.library?.category!==story.category_slugs[0])return res.status(409).json({error:'Category changed; save through Library first'});
    for(const item of exports){
      const key=parsePublicR2ObjectKey(item.url);
      const pageNumber=project.document.pages.findIndex(page=>page.id===item.pageId)+1;
      const prefix=`bedtime_story/${story.slug}/${item.locale}/slide-${String(pageNumber).padStart(2,'0')}-`;
      if(!key||key!==item.key||!key.startsWith(prefix))return res.status(400).json({error:'Invalid export reference'});
      const metadata=await headPublicR2Object(key);
      if(!metadata||metadata.size<100||metadata.contentType!=='image/webp')return res.status(400).json({error:'Export is missing from R2'});
    }
    const latest=await loadPrivateProject(session.supabase,storyId,session.ownerId);
    if(!latest||latest.updated_at!==row!.updated_at)return res.status(409).json({error:'Project changed during export'});
    const payload=buildLibraryPayload(project,exports);
    const published=await publishBedtimeStory(session.supabase,storyId,{
      title:payload.title,description:payload.description,content_type:payload.content_type,media:payload.media,
      slides:payload.slides,replaceSlides:true,cover_image_url:payload.cover_image_url,
      exported_image_urls:payload.exported_image_urls,replaceExportedImageUrls:true,
    },new Date(),story.updated_at||undefined);
    return res.status(200).json({storyId:published.id,slug:published.slug,status:published.status,project:creativeProjectFromStory(published,latest)});
  }catch(error){
    const message=error instanceof Error?error.message:'Publication failed';
    return res.status(/changed|Category changed/.test(message)?409:400).json({error:message});
  }
}
