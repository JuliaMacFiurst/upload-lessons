import type { Locale, TextRegion, TypographyIntent } from '../../spikes/creative-studio-typography/src/contracts';
import { validateTextRegion } from '../../spikes/creative-studio-typography/src/geometry';

export type Box = { x: number; y: number; width: number; height: number };
export type SourceField = { id: string; values: Record<Locale, string> };
export type SourceContent = { schemaVersion: 1; fields: SourceField[] };
export type Element = { id: string; kind: 'image' | 'sticker' | 'text'; box: Box; rotation: number; visible: boolean; locked: boolean; z: number; assetId?: string; fieldId?: string; overrides?: Partial<Record<Locale, string>>; region?: TextRegion; typography?: TypographyIntent };
export type Page = { id: string; width: number; height: number; elements: Element[] };
export type CanvasDocument = { pages: Page[] };
export type PublicationType = 'image' | 'slideshow' | 'video';
export type PublicationCapabilities = { type: PublicationType; allowedElements: ReadonlyArray<Element['kind']>; export: 'png' | 'none'; maxPages: number };
export const capabilities:Record<PublicationType,PublicationCapabilities> = {
  image:{type:'image',allowedElements:['image','sticker','text'],export:'png',maxPages:1},
  slideshow:{type:'slideshow',allowedElements:['image','sticker','text'],export:'png',maxPages:Number.MAX_SAFE_INTEGER},
  video:{type:'video',allowedElements:[],export:'none',maxPages:1}
};
export type LibraryMetadata = { storyId?: string; serverUpdatedAt?: string; slug: string; category: 'stories' | 'crafts' | 'science' | 'art'; title: Record<Locale,string>; description: Record<Locale,string> };
export type CreativeProject = { schemaVersion: 1; id: string; ownerId: string; revision: number; title: string; format: PublicationType; sourceContent: SourceContent; document: CanvasDocument; assets: Record<string, { mime: string; name: string; url?: string; key?: string; width?: number; height?: number; sizeBytes?: number }>; library?: LibraryMetadata; updatedAt: string };
export type Command =
  | { type: 'AddElement'; pageId: string; element: Element }
  | { type: 'AddAssetElement'; pageId: string; element: Element; asset: { id: string; mime: string; name: string } }
  | { type: 'RemoveElement' | 'DuplicateElement' | 'ToggleVisibility'; pageId: string; elementId: string }
  | { type: 'MoveElement' | 'ResizeElement'; pageId: string; elementId: string; box: Box }
  | { type: 'RotateElement'; pageId: string; elementId: string; rotation: number }
  | { type: 'UpdateElement'; pageId: string; elementId: string; patch: Partial<Element> }
  | { type: 'ReorderLayer'; pageId: string; elementId: string; direction: -1 | 1 }
  | { type: 'AddPage' }
  | { type: 'RemovePage' | 'DuplicatePage'; pageId: string }
  | { type: 'UpdateText'; fieldId: string; locale: Locale; text: string; pageId?: string; elementId?: string; scope: 'source' | 'local' }
  | { type: 'UpdateTypography'; pageId: string; elementId: string; typography: TypographyIntent }
  | { type: 'UpdateFlowBox'; pageId: string; elementId: string; region: TextRegion }
  | { type: 'ChangeCanvasFormat'; width: number; height: number }
  | { type: 'RenameProject'; title: string }
  | { type: 'UpdateLibrary'; library: LibraryMetadata }
  | { type: 'SetAssetRemote'; assetId: string; url: string; key: string; mime: string; width: number; height: number; sizeBytes: number };
export const uid = () => crypto.randomUUID();
const validBox = (b: Box) => [b.x,b.y,b.width,b.height].every(Number.isFinite) && b.x>=0 && b.y>=0 && b.width>0 && b.height>0 && b.x+b.width<=1.000001 && b.y+b.height<=1.000001;
export function createProject(ownerId='local-test'): CreativeProject { const id=uid();return { schemaVersion:1,id,ownerId,revision:0,title:'Untitled',format:'image',sourceContent:{schemaVersion:1,fields:[]},document:{pages:[{id:uid(),width:900,height:1350,elements:[]}]},assets:{},library:{slug:`creative-${id.slice(0,8)}`,category:'stories',title:{ru:'Untitled',en:'',he:''},description:{ru:'',en:'',he:''}},updatedAt:new Date().toISOString() }; }
export function withLibraryDefaults(project:CreativeProject):CreativeProject{return project.library?project:{...project,library:{slug:`creative-${project.id.slice(0,8)}`,category:'stories',title:{ru:project.title||'Untitled',en:'',he:''},description:{ru:'',en:'',he:''}}}}
export function validateProject(p: CreativeProject): string[] {
 const errors:string[]=[];
 if(!p||p.schemaVersion!==1||p.sourceContent?.schemaVersion!==1||typeof p.id!=='string'||!p.id||typeof p.ownerId!=='string'||!p.ownerId||!Number.isSafeInteger(p.revision)||p.revision<0||typeof p.title!=='string'||!Array.isArray(p.document?.pages)||!p.document.pages.length||!Array.isArray(p.sourceContent.fields)||!p.assets||typeof p.assets!=='object'||Array.isArray(p.assets)||!capabilities[p.format]) return ['Invalid project schema'];
 if(p.document.pages.length>capabilities[p.format].maxPages)errors.push('Unsupported page count');
 if(p.library&&(typeof p.library.slug!=='string'||p.library.slug.length>80||!['stories','crafts','science','art'].includes(p.library.category)||!['ru','en','he'].every(locale=>typeof p.library?.title?.[locale as Locale]==='string'&&typeof p.library?.description?.[locale as Locale]==='string')))errors.push('Invalid Library metadata');
 const ids=new Set<string>(),fields=new Set<string>();
 for(const field of p.sourceContent.fields){if(!field||typeof field.id!=='string'||!field.id||fields.has(field.id)||!['ru','en','he'].every(locale=>typeof field.values?.[locale as Locale]==='string'))errors.push('Invalid source field');else fields.add(field.id)}
 for(const page of p.document.pages){
  if(!page||typeof page.id!=='string'||!page.id||ids.has(page.id)||!Number.isFinite(page.width)||!Number.isFinite(page.height)||page.width<1||page.height<1||!Array.isArray(page.elements)){errors.push('Invalid page');continue}
  ids.add(page.id);const layerOrders=new Set<number>();
  for(const el of page.elements){
   if(!el||typeof el.id!=='string'||!el.id||ids.has(el.id)||!el.box||!validBox(el.box)||!Number.isFinite(el.rotation)||typeof el.visible!=='boolean'||typeof el.locked!=='boolean'||!Number.isSafeInteger(el.z)||el.z<0||layerOrders.has(el.z)||!capabilities[p.format].allowedElements.includes(el.kind)){errors.push('Invalid element');continue}
   ids.add(el.id);layerOrders.add(el.z);
   if(el.kind==='text'){
    const type=el.typography;
    if(!el.region||!validateTextRegion(el.region).valid||!type||!fields.has(el.fieldId||'')||!Number.isFinite(type.minFontPx)||type.minFontPx<1||!Number.isFinite(type.maxFontPx)||type.maxFontPx<type.minFontPx||!Number.isFinite(type.lineHeight)||type.lineHeight<=0||!Number.isFinite(type.paddingPx)||type.paddingPx<0||Object.values(el.overrides??{}).some(value=>typeof value!=='string'))errors.push('Invalid text region or binding');
   }
   if((el.kind==='image'||el.kind==='sticker')&&!p.assets[el.assetId||''])errors.push('Missing asset');
  }
 }
 return errors;
}
export function resolveText(p:CreativeProject,e:Element,locale:Locale){return e.overrides?.[locale]??p.sourceContent.fields.find(f=>f.id===e.fieldId)?.values[locale]??'';}
export function applyCommand(project:CreativeProject,command:Command):CreativeProject {
 const p=structuredClone(project);const page='pageId'in command?p.document.pages.find(x=>x.id===command.pageId):undefined;const el=page&&'elementId'in command?page.elements.find(x=>x.id===command.elementId):undefined;
 switch(command.type){
 case 'AddElement':if(!page)throw Error('Page missing');page.elements.push(command.element);break;
 case 'AddAssetElement':if(!page||!command.element.assetId||command.element.assetId!==command.asset.id)throw Error('Invalid asset');p.assets[command.asset.id]={mime:command.asset.mime,name:command.asset.name};page.elements.push(command.element);break;
 case 'RemoveElement':if(!page||!el)throw Error('Element missing');page.elements=page.elements.filter(x=>x.id!==el.id).sort((a,b)=>a.z-b.z).map((x,z)=>({...x,z}));break;
 case 'DuplicateElement':if(!page||!el)throw Error('Element missing');page.elements.push({...structuredClone(el),id:uid(),z:Math.max(-1,...page.elements.map(x=>x.z))+1});break;
 case 'ToggleVisibility':if(!el)throw Error('Element missing');el.visible=!el.visible;break;
 case 'MoveElement':case 'ResizeElement':if(!el)throw Error('Element missing');el.box=command.box;break;
 case 'RotateElement':if(!el)throw Error('Element missing');el.rotation=command.rotation;break;
 case 'UpdateElement':if(!el)throw Error('Element missing');Object.assign(el,command.patch);break;
 case 'ReorderLayer':if(!page||!el)throw Error('Element missing');{const sorted=[...page.elements].sort((a,b)=>a.z-b.z);const idx=sorted.findIndex(x=>x.id===el.id);const other=sorted[idx+command.direction];if(other){const old=el.z;el.z=other.z;other.z=old}}break;
 case 'AddPage':p.document.pages.push({id:uid(),width:p.document.pages[0].width,height:p.document.pages[0].height,elements:[]});p.format='slideshow';break;
 case 'RemovePage':if(p.document.pages.length===1)throw Error('Last page');p.document.pages=p.document.pages.filter(x=>x.id!==command.pageId);break;
 case 'DuplicatePage':{const original=p.document.pages.find(x=>x.id===command.pageId);if(!original)throw Error('Page missing');p.document.pages.push({...structuredClone(original),id:uid(),elements:original.elements.map(x=>({...structuredClone(x),id:uid()}))});p.format='slideshow'}break;
 case 'UpdateText':if(command.scope==='source'){let field=p.sourceContent.fields.find(f=>f.id===command.fieldId);if(!field){field={id:command.fieldId,values:{ru:'',en:'',he:''}};p.sourceContent.fields.push(field)}field.values[command.locale]=command.text}else{const target=p.document.pages.find(x=>x.id===command.pageId)?.elements.find(x=>x.id===command.elementId);if(!target||target.fieldId!==command.fieldId)throw Error('Binding missing');target.overrides={...target.overrides,[command.locale]:command.text}}break;
 case 'UpdateTypography':if(!el)throw Error('Element missing');el.typography=command.typography;break;
 case 'UpdateFlowBox':if(!el)throw Error('Element missing');el.region=command.region;break;
 case 'ChangeCanvasFormat':if(command.width<1||command.height<1)throw Error('Canvas size');p.document.pages.forEach(x=>{x.width=command.width;x.height=command.height});break;
 case 'RenameProject':p.title=command.title.slice(0,120);break;
 case 'UpdateLibrary':p.library=command.library;break;
 case 'SetAssetRemote':if(!p.assets[command.assetId])throw Error('Asset missing');p.assets[command.assetId]={...p.assets[command.assetId],url:command.url,key:command.key,mime:command.mime,width:command.width,height:command.height,sizeBytes:command.sizeBytes};break;
 }
 const errors=validateProject(p);if(errors.length)throw Error(errors.join(', '));p.revision++;p.updatedAt=new Date().toISOString();return p;
}
export type History={past:CreativeProject[];present:CreativeProject;future:CreativeProject[];savedRevision:number};
export function initialHistory(project=createProject()):History{return {past:[],present:project,future:[],savedRevision:project.revision};}
export function dispatch(h:History,c:Command):History{return {...h,past:[...h.past,h.present].slice(-50),present:applyCommand(h.present,c),future:[]};}
export function undo(h:History):History{if(!h.past.length)return h;return {...h,present:h.past[h.past.length-1],past:h.past.slice(0,-1),future:[h.present,...h.future]};}
export function redo(h:History):History{if(!h.future.length)return h;return {...h,past:[...h.past,h.present],present:h.future[0],future:h.future.slice(1)};}
