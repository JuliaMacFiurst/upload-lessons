import type {OperationStage} from './operation-diagnostics';
import { apiJson, blobDataUrl } from './server-client';
import { publicationMetadataSchema,draftMetadataSchema, type PublicationMetadata, type PublishedFile } from './publication-request';
import { assertFinalFiles, type PublicationPlan } from './publication-plan';
export type PublicationReceipt={id:string;slug:string;updatedAt:string;status:string;fileCount?:number;fileBytes?:number;dataBytes?:number;paths?:string[];files?:PublishedFile[];fingerprint?:string;fileHashes?:Record<string,string>};
export type PublicationAttempt={fingerprint:string;receipt:PublicationReceipt;files:PublishedFile[]};
export class PublicationFailure extends Error{constructor(message:string,readonly attempt:PublicationAttempt){super(message);this.name='PublicationFailure'}}
/** Only selected static WebP + public metadata cross the network boundary.
 * A failed attempt stays a non-public draft. Retrying the same local revision reuses its
 * receipt and completed slots; uploaded objects are never deleted speculatively. */
export async function publishMinimal(plan:PublicationPlan,metadata:PublicationMetadata,options:{onStage?:(stage:OperationStage)=>void;attempt?:PublicationAttempt;onProgress?:(attempt:PublicationAttempt)=>void;action?:'draft'|'publish';receipt?:PublicationReceipt;files?:PublishedFile[];fingerprint?:string;fileHashes?:Record<string,string>}={}):Promise<PublicationReceipt>{
 options.onStage?.('metadata');assertFinalFiles(plan);(options.action==='draft'?draftMetadataSchema:publicationMetadataSchema).parse(metadata);
 // Rendering can differ by subpixels when an error/notice changes the editor viewport.
 // Retry identity is the immutable local document revision + chosen frame, rather
 // than a second capture's encoder bytes. Media IDs refer to immutable local blobs.
 let revision=plan.revision;try{const source=JSON.parse(revision);delete source.publicationDraft;delete source.localHistory;delete source.publication;delete source.revision;delete source.updatedAt;delete source.workspace;revision=JSON.stringify(source)}catch{}
 const fingerprint=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify({metadata,revision,frameSeconds:plan.frameSeconds??0}))))).map(b=>b.toString(16).padStart(2,'0')).join('');
 const fileHashes:Record<string,string>={};
 for(const page of plan.pages)for(const file of page.files)fileHashes[page.page.pageId+':'+file.locale]=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await file.blob.arrayBuffer()))).map(b=>b.toString(16).padStart(2,'0')).join('');
 const fileCount=plan.pages.reduce((n,p)=>n+p.files.length,0);
 if(options.receipt){const remote=await apiJson<PublicationReceipt>(`/api/admin/creative-studio/publications/${options.receipt.id}`);if(remote.updatedAt!==options.receipt.updatedAt)throw Error('Library item changed in another session.');if(['published','exported'].includes(remote.status)&&options.fingerprint!==fingerprint)throw Error('Published material requires a separate revision.');}
 options.onStage?.('database');
 const created=options.receipt??(options.attempt?.fingerprint===fingerprint?options.attempt.receipt:await apiJson<PublicationReceipt>('/api/admin/creative-studio/publications',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({metadata})}));
 const attempt:PublicationAttempt={fingerprint,receipt:created,files:options.receipt?(options.files??[]).filter(file=>fileHashes[file.pageId+':'+file.locale]!==undefined&&(options.fingerprint===fingerprint||options.receipt?.fileHashes?.[file.pageId+':'+file.locale]===fileHashes[file.pageId+':'+file.locale])):options.attempt?.fingerprint===fingerprint?[...options.attempt.files]:[]};if(options.attempt?.fingerprint===fingerprint&&options.attempt.receipt.id===created.id){for(const file of options.attempt.files)if(!attempt.files.some(f=>f.pageId===file.pageId&&f.locale===file.locale))attempt.files.push(file)}options.onProgress?.(structuredClone(attempt));
 try{
 for(const [index,page] of plan.pages.entries())for(const file of page.files){if(attempt.files.some(f=>f.pageId===page.page.pageId&&f.locale===file.locale))continue;options.onStage?.('upload');const uploaded=await apiJson<{key:string;url:string}>(`/api/admin/creative-studio/publications/${created.id}/media`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({expectedUpdatedAt:created.updatedAt,pageNumber:index+1,locale:file.locale,...(options.receipt?{metadata}:{}),webp:await blobDataUrl(file.blob)})});attempt.files.push({pageId:page.page.pageId,locale:file.locale,...uploaded});options.onProgress?.(structuredClone(attempt))}
 options.onStage?.(options.action==='draft'?'draft':'publish');
 const receipt=await apiJson<PublicationReceipt>(`/api/admin/creative-studio/publications/${created.id}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({metadata,action:options.action??'publish',expectedUpdatedAt:created.updatedAt,files:attempt.files})});return {...receipt,files:attempt.files,fingerprint,fileHashes};
 }catch(error){throw new PublicationFailure(`${error instanceof Error?error.message:'Publication failed'} [draft ${created.slug}; verified uploads ${attempt.files.length}/${fileCount}]`,attempt)}
}
