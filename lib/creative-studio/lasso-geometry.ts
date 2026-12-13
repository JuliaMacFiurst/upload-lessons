import type { Box } from './core';
import { boxInPolygon, isSimplePolygon } from '../../spikes/creative-studio-typography/src/geometry';
export type Point={x:number;y:number};
export type LassoPlacement={box:Box;rotation:number;contour:Point[]};
const angle=(a:number)=>((a+Math.PI/2+Math.PI)%Math.PI)-Math.PI/2;
/** Pixel-space PCA supplies the dominant axis. Certified interior cells, rather than an
 * enclosing box, supply the usable rectangle. Every cell edge is checked against all
 * polygon intersections, including concave notches. The union is therefore contained.
 * The grid is conservative: it may reject a usable narrow region, never fills a notch. */
export function fitLasso(input:Point[],width:number,height:number):LassoPlacement{
 const contour=input.filter((p,i)=>!i||Math.hypot((p.x-input[i-1].x)*width,(p.y-input[i-1].y)*height)>.5);
 if(contour.length>2&&Math.hypot((contour[0].x-contour.at(-1)!.x)*width,(contour[0].y-contour.at(-1)!.y)*height)<2)contour.pop();
 if(contour.length>800||!isSimplePolygon(contour))throw Error('lasso-invalid');
 const points=contour.map(p=>({x:p.x*width,y:p.y*height}));
 // Uniform arc-length sampling prevents slow pointer motion from biasing PCA.
 const samples:Point[]=[];for(let i=0;i<points.length;i++){const a=points[i],b=points[(i+1)%points.length],n=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)/4));for(let j=0;j<n;j++)samples.push({x:a.x+(b.x-a.x)*j/n,y:a.y+(b.y-a.y)*j/n})}
 const cx=samples.reduce((s,p)=>s+p.x,0)/samples.length,cy=samples.reduce((s,p)=>s+p.y,0)/samples.length;
 let xx=0,yy=0,xy=0;for(const p of samples){xx+=(p.x-cx)**2;yy+=(p.y-cy)**2;xy+=(p.x-cx)*(p.y-cy)}
 const anisotropy=Math.hypot(xx-yy,2*xy)/Math.max(1,xx+yy),axis=anisotropy<.18?0:angle(.5*Math.atan2(2*xy,xx-yy));
 // Compare PCA to the minimum-area enclosing edge orientation. Neither alone
 // proves containment; both must pass the same interior-cell certification.
 let obb=axis,area=Infinity;
 for(let i=0;i<points.length;i++){const a=angle(Math.atan2(points[(i+1)%points.length].y-points[i].y,points[(i+1)%points.length].x-points[i].x));const c=Math.cos(a),s=Math.sin(a),x=points.map(p=>p.x*c+p.y*s),y=points.map(p=>-p.x*s+p.y*c),size=(Math.max(...x)-Math.min(...x))*(Math.max(...y)-Math.min(...y));if(size<area){area=size;obb=a}}
 const candidates=anisotropy<.18?[0]:[axis,Math.abs(Math.cos(obb-axis))<.7?angle(obb+Math.PI/2):obb];
 let best:{box:Box;rotation:number;score:number}|undefined;
 for(const a of candidates){const c=Math.cos(a),s=Math.sin(a),rot=points.map(p=>({x:p.x*c+p.y*s,y:-p.x*s+p.y*c})),minX=Math.min(...rot.map(p=>p.x)),minY=Math.min(...rot.map(p=>p.y)),w=Math.max(...rot.map(p=>p.x))-minX,h=Math.max(...rot.map(p=>p.y))-minY;
 if(w<24||h<24)continue;
 const polygon=rot.map(p=>({x:Math.max(0,Math.min(1,(p.x-minX)/w)),y:Math.max(0,Math.min(1,(p.y-minY)/h))})),n=32,heights=Array<number>(n).fill(0);
 for(let row=0;row<n;row++){for(let col=0;col<n;col++)heights[col]=boxInPolygon({x:col/n,y:row/n,width:1/n,height:1/n},polygon,true)?heights[col]+1:0;
 for(let left=0;left<n;left++){let rows=n;for(let right=left;right<n;right++){rows=Math.min(rows,heights[right]);if(!rows)break;const rw=(right-left+1)*w/n-2,rh=rows*h/n-2;if(rw<24||rh<24)continue;const mx=minX+(left+right+1)*w/(2*n),my=minY+(row+1-rows/2)*h/n,px=mx*c-my*s,py=mx*s+my*c,box={x:(px-rw/2)/width,y:(py-rh/2)/height,width:rw/width,height:rh/height};if(box.x<0||box.y<0||box.x+box.width>1||box.y+box.height>1)continue;const score=rw*rh;if(!best||score>best.score)best={box,rotation:a*180/Math.PI,score};}}
 }
 }
 if(!best)throw Error('lasso-small');return {box:best.box,rotation:best.rotation,contour};
}
