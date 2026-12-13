import sharp from 'sharp';
export const MAX_STUDIO_EXPORT_BYTES=5_000_000;
/** Product constraint for finished exports, not a Cloudflare technical limit. Sources retain their existing contract. */
export function assertStudioExportSize(bytes:number){if(!Number.isSafeInteger(bytes)||bytes<1||bytes>MAX_STUDIO_EXPORT_BYTES)throw Error('Export exceeds 5 MB. Choose lower resolution, quality or duration, or download locally.');}
export async function encodeStudioExport(input:Buffer,declaredMime:string){
 const metadata=await sharp(input,{limitInputPixels:80_000_000}).metadata();
 const mime={png:'image/png',jpeg:'image/jpeg',webp:'image/webp'}[metadata.format as 'png'|'jpeg'|'webp'];
 if(!mime||mime!==declaredMime)throw Error('Export MIME and actual format do not match');
 const output=await sharp(input,{limitInputPixels:80_000_000}).webp({quality:92,alphaQuality:95}).toBuffer({resolveWithObject:true});assertStudioExportSize(output.data.length);return output;
}
/** Minimal publication never transcodes or resizes: validate the exact selected final bytes. */
export async function validatePublishedWebp(input:Buffer,mime:string,dimensions:{width:number;height:number}){
 assertStudioExportSize(input.length);if(mime!=='image/webp'||input.toString('ascii',0,4)!=='RIFF'||input.toString('ascii',8,12)!=='WEBP')throw Error('Only final WebP is allowed');
 const metadata=await sharp(input,{limitInputPixels:20_000_000}).metadata();if(metadata.format!=='webp'||(metadata.pages??1)>1||metadata.width!==dimensions.width||metadata.height!==dimensions.height)throw Error('Invalid static WebP dimensions or animation');return metadata;
}
