/** Small deterministic GIF89a encoder. RGB332 palette, no dithering; clears the LZW table before code growth. */
export function encodeGif(frames:ImageData[],fps:number):Uint8Array {
 if(!frames.length)throw Error('No frames');const {width,height}=frames[0],out:number[]=[];
 const byte=(...values:number[])=>out.push(...values),word=(value:number)=>byte(value&255,value>>8),ascii=(value:string)=>{for(const char of value)byte(char.charCodeAt(0))};
 ascii('GIF89a');word(width);word(height);byte(0xf7,0,0);for(let i=0;i<256;i++)byte(Math.round((i>>5)*255/7),Math.round(((i>>2)&7)*255/7),Math.round((i&3)*255/3));
 byte(0x21,0xff,11);ascii('NETSCAPE2.0');byte(3,1,0,0,0);
 for(const [frameIndex,frame] of frames.entries()){if(frame.width!==width||frame.height!==height)throw Error('GIF dimensions differ');byte(0x21,0xf9,4,0);word(Math.max(1,Math.round((frameIndex+1)*100/fps)-Math.round(frameIndex*100/fps)));byte(0,0,0x2c);word(0);word(0);word(width);word(height);byte(0,8);
 const compressed:number[]=[];let bits=0,count=0;const code=(value:number)=>{bits|=value<<count;count+=9;while(count>=8){compressed.push(bits&255);bits>>>=8;count-=8}};
 code(256);let run=0;for(let i=0;i<frame.data.length;i+=4){if(run===200){code(256);run=0}code((frame.data[i]&0xe0)|((frame.data[i+1]&0xe0)>>3)|(frame.data[i+2]>>6));run++}code(257);if(count)compressed.push(bits&255);for(let i=0;i<compressed.length;i+=255){const block=compressed.slice(i,i+255);byte(block.length,...block)}byte(0);
 }byte(0x3b);return new Uint8Array(out);
}
export function webmMime(){return typeof MediaRecorder==='undefined'?null:['video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm'].find(mime=>MediaRecorder.isTypeSupported(mime))??null;}
export async function recordWebm(canvas:HTMLCanvasElement,fps:number,frameCount:number,draw:(index:number)=>Promise<void>):Promise<Blob>{
 const mime=webmMime();if(!mime)throw Error('WebM encoder unavailable');const stream=canvas.captureStream(0),track=stream.getVideoTracks()[0] as CanvasCaptureMediaStreamTrack;
 const recorder=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:4_000_000}),chunks:Blob[]=[];
 const done=new Promise<Blob>((resolve,reject)=>{recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};recorder.onerror=()=>reject(Error('WebM encoding failed'));recorder.onstop=()=>resolve(new Blob(chunks,{type:mime}))});
 try{await draw(0);recorder.start();for(let index=0;index<frameCount;index++){await draw(index);track.requestFrame();await new Promise(resolve=>setTimeout(resolve,1000/fps))}await draw(frameCount-1);track.requestFrame();await new Promise(resolve=>setTimeout(resolve,20));recorder.stop();return await done}finally{if(recorder.state!=='inactive')recorder.stop();stream.getTracks().forEach(t=>t.stop())}
}
