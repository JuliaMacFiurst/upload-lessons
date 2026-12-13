import JSZip from 'jszip';
import { uid, validateProject, type CreativeProject } from './core';
import { getAsset, putAsset, saveProject } from './storage';
import { loadVideo } from './animated-source';
import { validateImageBytes } from './media';
const MAX_PACKAGE_BYTES=250_000_000;
export async function projectPackage(project:CreativeProject,read=(id:string)=>getAsset(id)):Promise<Blob>{
 if(validateProject(project).length)throw Error('Invalid project');const zip=new JSZip(),copy=structuredClone(project);
 const versions=[copy,...(copy.localHistory?.past??[]),...(copy.localHistory?.future??[])];const allAssets=Object.assign({},...versions.map(p=>p.assets)) as CreativeProject['assets'];
 for(const [id,asset] of Object.entries(allAssets)){const blob=await read(id);if(!blob)throw Error(`Missing local source: ${asset.name}`);zip.file(`media/${id}`,await blob.arrayBuffer());for(const version of versions){const source=version.assets[id];if(source){delete source.url;delete source.key;if(source.posterUrl?.startsWith('blob:'))delete source.posterUrl}}}
 zip.file('project.json',JSON.stringify({kind:'laplapla-local-project',version:1,project:copy}));
 return zip.generateAsync({type:'blob',compression:'STORE'});
}
/** Validate the entire archive before writing; remap IDs so imported copies never share/delete another project's media. */
export async function readProjectPackage(bytes:ArrayBuffer,ownerId:string){
 if(bytes.byteLength>MAX_PACKAGE_BYTES)throw Error('Project package exceeds 250 MB');const zip=await JSZip.loadAsync(bytes),file=zip.file('project.json');
 if(!file)throw Error('Missing project.json');if((file as unknown as {_data:{uncompressedSize:number}})._data.uncompressedSize>5_000_000)throw Error('Manifest too large');const raw=JSON.parse(await file.async('string'));
 if(raw.kind!=='laplapla-local-project'||raw.version!==1||validateProject(raw.project).length)throw Error('Invalid project package');
 const project=raw.project as CreativeProject,blobs=new Map<string,Blob>();let total=0;const versions=[project,...(project.localHistory?.past??[]),...(project.localHistory?.future??[])],newProjectId=uid();const allAssets=Object.assign({},...versions.map(p=>p.assets)) as CreativeProject['assets'];
 if(Object.keys(zip.files).length>1001)throw Error('Too many files');
 for(const [oldId,asset] of Object.entries(allAssets)){
  if(!/^[a-z0-9_-]{1,120}$/i.test(oldId)||['__proto__','constructor','prototype'].includes(oldId))throw Error('Invalid media ID');const source=zip.file(`media/${oldId}`);if(!source)throw Error(`Missing source: ${asset.name}`);if((source as unknown as {_data:{uncompressedSize:number}})._data.uncompressedSize>5_000_000)throw Error('Media too large');
  const data=await source.async('uint8array');total+=data.length;if(total>MAX_PACKAGE_BYTES)throw Error('Uncompressed project exceeds 250 MB');
  const blob=new Blob([data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength) as ArrayBuffer],{type:asset.mime});await validateImageBytes(blob);
  const id=uid();blobs.set(id,blob);for(const version of versions){if(version.assets[oldId]){delete version.assets[oldId];version.assets[id]={...asset};delete version.assets[id].url;delete version.assets[id].key;if(version.assets[id].posterUrl?.startsWith('blob:'))delete version.assets[id].posterUrl;}for(const page of version.document.pages)for(const element of page.elements)if(element.assetId===oldId)element.assetId=id;}

 }
 for(const version of versions){version.id=newProjectId;version.ownerId=ownerId;delete version.publication;delete version.publicationDraft;if(version.library){delete version.library.storyId;delete version.library.serverUpdatedAt}}
 project.id=newProjectId;project.ownerId=ownerId;project.revision=0;project.updatedAt=new Date().toISOString();
 // An imported backup is an independent workspace; publishing must never overwrite its source publication.
 delete project.publication;if(project.library){delete project.library.storyId;delete project.library.serverUpdatedAt}
 if(validateProject(project).length)throw Error('Invalid restored project');return {project,blobs};
}
export async function importProjectPackage(bytes:ArrayBuffer,ownerId:string){const result=await readProjectPackage(bytes,ownerId);for(const blob of result.blobs.values()){const url=URL.createObjectURL(blob);try{let width:number,height:number;if(blob.type.startsWith('video/')){const video=await loadVideo(url);width=video.videoWidth;height=video.videoHeight;video.removeAttribute('src');video.load()}else{const image=new Image();image.src=url;await image.decode();width=image.naturalWidth;height=image.naturalHeight}if(!width||!height||width*height>20_000_000)throw Error('Invalid source dimensions')}finally{URL.revokeObjectURL(url)}}for(const [id,blob] of result.blobs)await putAsset(id,blob);return saveProject(result.project,null);}
