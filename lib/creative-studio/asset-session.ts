import type {CreativeProject} from './core';
import {getAsset} from './storage';
import {blobDataUrl} from './server-client';
export class MissingSource extends Error {
 constructor(readonly assetId:string,readonly project:CreativeProject){super(`Missing local source: ${project.assets[assetId]?.name??assetId}`);this.name='MissingSource'}
}
export function sourceLocations(project:CreativeProject,id:string){return project.document.pages.flatMap((page,index)=>page.elements.filter(el=>el.assetId===id).map(el=>({page:index+1,layer:el.name??el.id})));}
/** Capture owns its sources. Never fetch a persisted blob URL or depend on the live canvas URL registry. */
export async function acquireMedia(project:CreativeProject,ids:string[],read=getAsset){
 const blobs=new Map<string,Blob>(),sources:Record<string,string>={},urls:string[]=[];
 const release=()=>{urls.splice(0).forEach(url=>URL.revokeObjectURL(url))};
 try{for(const id of new Set(ids)){const blob=await read(id);if(!blob)throw new MissingSource(id,project);blobs.set(id,blob);
 if(blob.type.startsWith('video/')){const url=URL.createObjectURL(blob);urls.push(url);sources[id]=url}else sources[id]=await blobDataUrl(blob);
 }return {blobs,sources,release};}catch(error){release();throw error}
}
