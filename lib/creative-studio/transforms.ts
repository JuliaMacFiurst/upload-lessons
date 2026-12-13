import type { Box } from './core';
export type ResizeHandle='nw'|'n'|'ne'|'e'|'se'|'s'|'sw'|'w';
export function containRotation(box:Box,rotation:number,width:number,height:number):Box|null{
 const a=rotation*Math.PI/180;
 const halfWidth=(Math.abs(box.width*width*Math.cos(a))+Math.abs(box.height*height*Math.sin(a)))/width/2;
 const halfHeight=(Math.abs(box.width*width*Math.sin(a))+Math.abs(box.height*height*Math.cos(a)))/height/2;
 if(halfWidth>.5||halfHeight>.5)return null;
 const boundX=Math.max(halfWidth,box.width/2),boundY=Math.max(halfHeight,box.height/2);
 const cx=Math.max(boundX,Math.min(1-boundX,box.x+box.width/2));
 const cy=Math.max(boundY,Math.min(1-boundY,box.y+box.height/2));
 return {...box,x:cx-box.width/2,y:cy-box.height/2};
}
/** Delta is measured in document pixels, then converted to the rotated local axes. */
export function resizeBox(box:Box,handle:ResizeHandle,dx:number,dy:number,width:number,height:number,rotation:number,keepRatio:boolean):Box {
 const a=rotation*Math.PI/180;
 let lx=(dx*Math.cos(a)+dy*Math.sin(a))/width;
 let ly=(-dx*Math.sin(a)+dy*Math.cos(a))/height;
 if(keepRatio&&handle.length===2){if(Math.abs(lx/box.width)>Math.abs(ly/box.height))ly=lx*box.height/box.width*(handle==='ne'||handle==='sw'?-1:1);else lx=ly*box.width/box.height*(handle==='ne'||handle==='sw'?-1:1)}
 const dw=handle.includes('e')?lx:handle.includes('w')?-lx:0;
 const dh=handle.includes('s')?ly:handle.includes('n')?-ly:0;
 const w=box.width+dw,h=box.height+dh;
 const shiftX=(handle.includes('w')?-dw:dw)*width/2;
 const shiftY=(handle.includes('n')?-dh:dh)*height/2;
 const cx=(box.x+box.width/2)*width+shiftX*Math.cos(a)-shiftY*Math.sin(a);
 const cy=(box.y+box.height/2)*height+shiftX*Math.sin(a)+shiftY*Math.cos(a);
 const next={x:cx/width-w/2,y:cy/height-h/2,width:w,height:h};
 return w>=.01&&h>=.01&&next.x>=0&&next.y>=0&&next.x+w<=1&&next.y+h<=1?next:box;
}
