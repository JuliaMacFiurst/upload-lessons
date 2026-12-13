import type { CreativeProject } from './core';

export async function apiJson<T>(url:string,init?:RequestInit):Promise<T>{
  const response=await fetch(url,{credentials:'same-origin',...init});
  const body=await response.json().catch(()=>({error:'Invalid server response'}));
  if(!response.ok)throw Error(typeof body.error==='string'?body.error:`Request failed (${response.status})`);
  return body as T;
}
export function blobDataUrl(blob:Blob):Promise<string>{return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(reader.error);reader.readAsDataURL(blob)})}
/** @deprecated Legacy API import compatibility only. Editable workspaces must never leave this device. */
export async function saveServerProject(project:CreativeProject,onCreated:(created:CreativeProject)=>Promise<void>):Promise<CreativeProject>{
  void project;void onCreated;throw Error('LOCAL_WORKSPACE_ONLY');
}
