import { supportsLocale } from './fonts';
import { isLayerVisible, resolveText, typographyFor, type CreativeProject, type Page } from './core';
import { resolveTextLayout } from '../../spikes/creative-studio-typography/src/typography';
import type { MeasurementAdapter } from '../../spikes/creative-studio-typography/src/contracts';
import { PUBLIC_FONT_FAMILIES, isPublicPage, type PublicPage, type PublicLocale } from './publication-contract';
export type PageCandidate={page:PublicPage;files:Array<{locale:PublicLocale|'shared';blob:Blob}>;bytes:number};
export type PublicationPlan={pages:PageCandidate[];bytes:number;baselineBytes:number;savings:number;revision:string;frameSeconds?:number;comparisons:Array<{pageId:string;aBytes:number|null;bBytes:number;selected:'A'|'B'}>};
export function dynamicPage(project:CreativeProject,page:Page,measurement:MeasurementAdapter):PublicPage|null {
 if(page.elements.some(e=>Object.values(e.languageGeometry??{}).some(p=>Object.keys(p).length)))return null;
 const visible=page.elements.filter(e=>isLayerVisible(page,e)).sort((a,b)=>a.z-b.z);let textSeen=false;
 for(const element of visible){if(element.kind==='text')textSeen=true;else if(textSeen)return null}
 const texts:PublicPage['texts']=[];
 for(const element of visible.filter(e=>e.kind==='text')){
  const locales={} as PublicPage['texts'][number]['locales'];
  if(element.region?.geometry.kind!=='rect')return null;
  for(const locale of ['ru','en','he'] as const){const intent=typographyFor(element,locale,resolveText(project,element,locale));
   if(!supportsLocale(intent.fontFamily,locale)||!PUBLIC_FONT_FAMILIES.some(f=>f===intent.fontFamily)||intent.italic||(intent.fontFamily.startsWith('Amatic')&&intent.fontWeight!==700))return null;
   const layout=resolveTextLayout(resolveText(project,element,locale),locale,element.region!,intent,{id:'library',width:page.width*element.box.width,height:page.height*element.box.height,devicePixelRatio:1,engineVersion:'spike-dom-v1',requiredFonts:[intent.fontFamily]},measurement);
   if(layout.status!=='fits')return null;
   locales[locale]={fontFamily:intent.fontFamily,fontWeight:intent.fontWeight,fontPx:layout.effectiveFontPx!,color:intent.color??'#202020',lineHeight:intent.lineHeight,letterSpacingPx:intent.letterSpacingPx,paddingPx:intent.paddingPx,align:intent.align,direction:layout.metadata.direction,flows:element.region!.geometry.flowBoxes.map(flow=>({box:flow.box,lines:layout.lines.filter(line=>line.flowBoxId===flow.id).map(line=>line.text.replace(/\n$/,''))}))};
  }texts.push({box:element.box,rotation:element.rotation,locales});
 }
 const result:PublicPage={kind:'creative-publication-v1',pageId:page.id,width:page.width,height:page.height,mode:'A',texts};return isPublicPage(result)&&new TextEncoder().encode(JSON.stringify(result)).length<=45_000?result:null;
}
export function candidate(page:PublicPage,files:PageCandidate['files']):PageCandidate{return {page,files,bytes:files.reduce((sum,file)=>sum+file.blob.size,0)+new TextEncoder().encode(JSON.stringify(page)).length};}
export function chooseCandidate(a:PageCandidate|null,b:PageCandidate){const valid=(value:PageCandidate)=>value.files.every(f=>f.blob.type==='image/webp'&&f.blob.size<=5_000_000);return a&&valid(a)&&(!valid(b)||a.bytes<b.bytes)?a:b;}
export function assertFinalFiles(plan:PublicationPlan){for(const candidate of plan.pages)for(const file of candidate.files){if(file.blob.type!=='image/webp'||file.blob.size>5_000_000||file.blob.size<12)throw Error('WebP must be ≤ 5 000 000 bytes. Reduce resolution explicitly or download locally.');}}
