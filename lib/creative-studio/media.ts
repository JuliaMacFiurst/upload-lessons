export const MAX_LOCAL_IMAGE_BYTES=5_000_000;
export const MAX_LOCAL_IMAGE_PIXELS=20_000_000;

export async function validateImageBytes(blob:Blob):Promise<void>{
  if(blob.size<12||blob.size>MAX_LOCAL_IMAGE_BYTES)throw Error('Invalid image size');
  const bytes=new Uint8Array(await blob.slice(0,12).arrayBuffer());
  const png=blob.type==='image/png'&&[137,80,78,71,13,10,26,10].every((value,index)=>bytes[index]===value);
  const jpeg=blob.type==='image/jpeg'&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255;
  const webp=blob.type==='image/webp'&&String.fromCharCode(...bytes.slice(0,4))==='RIFF'&&String.fromCharCode(...bytes.slice(8,12))==='WEBP';
  const gif=blob.type==='image/gif'&&/^GIF8[79]a/.test(String.fromCharCode(...bytes.slice(0,6)));
  const webm=blob.type==='video/webm'&&bytes[0]===0x1a&&bytes[1]===0x45&&bytes[2]===0xdf&&bytes[3]===0xa3;
  const mp4=blob.type==='video/mp4'&&String.fromCharCode(...bytes.slice(4,8))==='ftyp';
  if(!png&&!jpeg&&!webp&&!gif&&!webm&&!mp4)throw Error('Image MIME and bytes do not match');
}
