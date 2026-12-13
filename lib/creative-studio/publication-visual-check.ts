import type {PublicPage} from './publication-contract';
/** Fail closed when dynamic rendering cannot preserve text positions and the raster image. */
export async function equivalentPublication(reference:Blob,rendered:Blob,page:PublicPage){
 const first=await createImageBitmap(reference),second=await createImageBitmap(rendered);
 try{if(first.width!==second.width||first.height!==second.height)return false;const canvas=document.createElement('canvas');canvas.width=first.width;canvas.height=first.height;const context=canvas.getContext('2d')!;context.drawImage(first,0,0);const a=context.getImageData(0,0,canvas.width,canvas.height).data;context.clearRect(0,0,canvas.width,canvas.height);context.drawImage(second,0,0);const b=context.getImageData(0,0,canvas.width,canvas.height).data;
 const difference=(x:number,y:number,w:number,h:number)=>{let diff=0,count=0;for(let row=Math.max(0,y);row<Math.min(canvas.height,y+h);row++)for(let col=Math.max(0,x);col<Math.min(canvas.width,x+w);col++){const i=(row*canvas.width+col)*4;for(let c=0;c<3;c++){diff+=Math.abs(a[i+c]-b[i+c]);count++}}return count?diff/count:0};
 return difference(0,0,canvas.width,canvas.height)<2&&page.texts.every(t=>difference(Math.floor(t.box.x*page.width),Math.floor(t.box.y*page.height),Math.ceil(t.box.width*page.width),Math.ceil(t.box.height*page.height))<2);
 }finally{first.close();second.close()}
}
