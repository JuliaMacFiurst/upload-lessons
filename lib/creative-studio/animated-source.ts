/** Browser decoder contract, kept local so browsers without WebCodecs fail explicitly. */
type DecodedFrame={image:VideoFrame};
type Decoder={tracks:{ready:Promise<void>;selectedTrack:{frameCount:number}|null};decode:(options:{frameIndex:number})=>Promise<DecodedFrame>;close:()=>void};
type DecoderClass={new(options:{data:ArrayBuffer;type:string}):Decoder;isTypeSupported:(mime:string)=>Promise<boolean>};
export async function decodeGif(blob:Blob){
 const Decoder=(globalThis as unknown as {ImageDecoder?:DecoderClass}).ImageDecoder;
 if(!Decoder||!await Decoder.isTypeSupported('image/gif'))throw Error('GIF frame decoder unavailable in this browser; use video/WebM');
 const decoder=new Decoder({data:await blob.arrayBuffer(),type:'image/gif'});await decoder.tracks.ready;
 const frames:VideoFrame[]=[],durations:number[]=[];let total=0;
 try{for(let index=0;index<(decoder.tracks.selectedTrack?.frameCount??0);index++){const {image}=await decoder.decode({frameIndex:index});frames.push(image);const duration=(image.duration??100000)/1_000_000;durations.push(duration);total+=duration;if(total>120||frames.length*image.displayWidth*image.displayHeight>80_000_000)throw Error('GIF exceeds local decoding budget')}
 return {at(seconds:number,loop=true){let time=loop?seconds%total:Math.min(seconds,total-.00001);let index=0;while(index<durations.length-1&&time>=durations[index])time-=durations[index++];return frames[index]},duration:total,close(){frames.forEach(frame=>frame.close())}};
 }catch(error){frames.forEach(frame=>frame.close());throw error}finally{decoder.close()}
}
export async function loadVideo(url:string){const video=document.createElement('video');video.muted=true;video.preload='auto';video.crossOrigin='anonymous';video.src=url;await new Promise<void>((resolve,reject)=>{video.onloadeddata=()=>resolve();video.onerror=()=>reject(Error('Video could not be decoded'))});return video;}
export async function seekVideo(video:HTMLVideoElement,time:number){const target=Math.max(0,Math.min(time,Math.max(0,video.duration-.001)));if(Math.abs(video.currentTime-target)<.001&&video.readyState>=2)return;await new Promise<void>((resolve,reject)=>{video.onseeked=()=>resolve();video.onerror=()=>reject(Error('Video seek failed'));video.currentTime=target})}
