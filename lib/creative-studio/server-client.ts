import {applyCommand,type CreativeProject} from './core';
import {getAsset} from './storage';

export async function apiJson<T>(url:string,init?:RequestInit):Promise<T>{
  const response=await fetch(url,{credentials:'same-origin',...init});
  const body=await response.json().catch(()=>({error:'Invalid server response'}));
  if(!response.ok)throw Error(typeof body.error==='string'?body.error:`Request failed (${response.status})`);
  return body as T;
}
export function blobDataUrl(blob:Blob):Promise<string>{return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(reader.error);reader.readAsDataURL(blob)})}
export async function saveServerProject(project:CreativeProject,onCreated:(created:CreativeProject)=>Promise<void>):Promise<CreativeProject>{
  let current=project;
  if(!current.library?.storyId){
    const created=await apiJson<{project:CreativeProject}>('/api/admin/creative-studio/projects',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({project:current})});
    current=created.project;
    await onCreated(current);
  }
  for(const [assetId,asset] of Object.entries(current.assets)){
    if(asset.url&&asset.key)continue;
    const blob=await getAsset(assetId);
    if(!blob)throw Error(`Missing local image ${assetId}`);
    const uploaded=await apiJson<{url:string;key:string;mime:string;width:number;height:number;sizeBytes:number}>(`/api/admin/creative-studio/projects/${current.library!.storyId}/media`,{
      method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({kind:'source',assetId,imageBase64:await blobDataUrl(blob)})
    });
    current=applyCommand(current,{type:'SetAssetRemote',assetId,...uploaded});
  }
  const saved=await apiJson<{project:CreativeProject}>(`/api/admin/creative-studio/projects/${current.library!.storyId}`,{
    method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({project:current})
  });
  return saved.project;
}
