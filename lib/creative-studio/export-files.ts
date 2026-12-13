/** Minimal raster PDF: one JPEG XObject per page; page sizes are document pixels at 72 dpi. */
export function rasterPdf(pages:Array<{jpeg:Uint8Array;width:number;height:number}>):Uint8Array {
 const encoder=new TextEncoder(),chunks:Uint8Array[]=[],offsets:number[]=[0];let length=0;
 const append=(data:string|Uint8Array)=>{const bytes=typeof data==='string'?encoder.encode(data):data;chunks.push(bytes);length+=bytes.length};
 const object=(id:number,data:string|Uint8Array)=>{offsets[id]=length;append(`${id} 0 obj\n`);append(data);append('\nendobj\n')};
 append('%PDF-1.4\n');object(1,'<< /Type /Catalog /Pages 2 0 R >>');object(2,`<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_,i)=>`${3+i*3} 0 R`).join(' ')}] >>`);
 pages.forEach((page,i)=>{const id=3+i*3,draw=`q ${page.width} 0 0 ${page.height} 0 0 cm /Im0 Do Q`;
 object(id,`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${page.width} ${page.height}] /Resources << /XObject << /Im0 ${id+1} 0 R >> >> /Contents ${id+2} 0 R >>`);
 offsets[id+1]=length;append(`${id+1} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${page.width} /Height ${page.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${page.jpeg.length} >>\nstream\n`);append(page.jpeg);append('\nendstream\nendobj\n');
 object(id+2,`<< /Length ${encoder.encode(draw).length} >>\nstream\n${draw}\nendstream`);});
 const xref=length,count=3+pages.length*3;append(`xref\n0 ${count}\n0000000000 65535 f \n`);for(let id=1;id<count;id++)append(`${String(offsets[id]).padStart(10,'0')} 00000 n \n`);append(`trailer\n<< /Size ${count} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
 const result=new Uint8Array(length);let cursor=0;for(const chunk of chunks){result.set(chunk,cursor);cursor+=chunk.length}return result;
}
export function downloadBlob(blob:Blob,name:string){const url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(url),30_000);}
export async function convertRaster(blob:Blob,mime:'image/png'|'image/jpeg'|'image/webp',quality=.92){const bitmap=await createImageBitmap(blob),canvas=document.createElement('canvas');canvas.width=bitmap.width;canvas.height=bitmap.height;const context=canvas.getContext('2d')!;if(mime==='image/jpeg'){context.fillStyle='#fff8e8';context.fillRect(0,0,canvas.width,canvas.height)}context.drawImage(bitmap,0,0);bitmap.close();return new Promise<Blob>((resolve,reject)=>canvas.toBlob(value=>value&&value.type===mime?resolve(value):reject(Error('Encoder unavailable')),mime,quality));}
