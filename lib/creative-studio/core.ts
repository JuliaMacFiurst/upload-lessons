import { validCvcFoundation, type CvcFoundation } from './cvc/semantic';
import { resolveFont } from './fonts';
import type { Locale, TextRegion, TypographyIntent } from '../../spikes/creative-studio-typography/src/contracts';
import { validateTextRegion } from '../../spikes/creative-studio-typography/src/geometry';
import { containRotation } from './transforms';

export type Box = { x: number; y: number; width: number; height: number };
export type SourceField = { id: string; textType?: 'title'|'subtitle'|'body'|'list'; pageNumber?: number; importIndex?: number; skipped?: boolean; removed?: boolean; values: Record<Locale, string> };
export type SourceContent = { schemaVersion: 1; fields: SourceField[] };
export type Element = { styleInheritance?:1; languageStyles?:Partial<Record<'en'|'he',Partial<TypographyIntent>>>; languageGeometry?:Partial<Record<'en'|'he',Partial<Box>&{rotation?:number}>>; id: string; name?: string; kind: 'image' | 'sticker' | 'text' | 'video'; role?: 'background'; box: Box; rotation: number; visible: boolean; locked: boolean; z: number; assetId?: string; fieldId?: string; overrides?: Partial<Record<Locale, string>>; region?: TextRegion; typography?: TypographyIntent; playback?:{startSeconds:number;endSeconds?:number;loop:boolean;pageStartSeconds?:number}; placementContour?: {x:number;y:number}[]; localeTypography?: Partial<Record<Locale, TypographyIntent>> };
export type LayerGroup = { id: string; name: string; elementIds: string[]; visible?: boolean };
export type Page = { id: string; width: number; height: number; elements: Element[]; groups?: LayerGroup[]; durationSeconds?:number; fps?:number };
export type CanvasDocument = { pages: Page[] };
export type PublicationType = 'image' | 'slideshow' | 'video';
export type PublicationCapabilities = { type: PublicationType; allowedElements: ReadonlyArray<Element['kind']>; export: 'png' | 'none'; maxPages: number };
export const capabilities:Record<PublicationType,PublicationCapabilities> = {
  image:{type:'image',allowedElements:['image','sticker','text','video'],export:'png',maxPages:1},
  slideshow:{type:'slideshow',allowedElements:['image','sticker','text','video'],export:'png',maxPages:Number.MAX_SAFE_INTEGER},
  video:{type:'video',allowedElements:[],export:'none',maxPages:1}
};
export type LibraryMetadata = { storyId?: string; serverUpdatedAt?: string; slug: string; category: 'stories' | 'crafts' | 'science' | 'art'; title: Record<Locale,string>; description: Record<Locale,string> };
export type MediaSource={provider:string;sourceUrl?:string;author?:string;rights:'owner-confirmed'|'provider-terms';licenseUrl?:string};
export type CreativeProject = { schemaVersion: 1; cvcFoundation?: CvcFoundation; id: string; ownerId: string; revision: number; title: string; format: PublicationType; sourceContent: SourceContent; document: CanvasDocument; assets: Record<string, { mime: string; name: string; url?: string; key?: string; width?: number; height?: number; sizeBytes?: number; source?: MediaSource; mediaType?:'image'|'gif'|'video'; originalMime?:string; durationSeconds?:number; posterUrl?:string }>; library?: LibraryMetadata; inheritanceVersion?:1; localHistory?:{past:CreativeProject[];future:CreativeProject[]}; typographyDefaults?:Partial<Record<Locale,TypographyIntent>>; recentColors?:string[]; workspace?:{locale:Locale}; publicationDraft?:import('./publication-client').PublicationAttempt; publication?:{id:string;slug:string;updatedAt:string;status:string;files?:import('./publication-request').PublishedFile[];localSignature?:string;fingerprint?:string;fileHashes?:Record<string,string>;paths?:string[];fileCount?:number;fileBytes?:number;dataBytes?:number}; updatedAt: string };
export type Command =
  | { type: 'MigrateInheritance'; preserve: boolean }
  | { type: 'ResetInheritance'; pageId:string; elementId:string; locale:'en'|'he'; property?:string }
  | { type: 'LanguageGeometry'; pageId:string; elementId:string; locale:'en'|'he'; patch:Partial<Box>&{rotation?:number} }
  | { type: 'ReplaceSourceContent'; fields: SourceField[] }
  | { type: 'RestoreSourceField';fieldId:string }
  | { type: 'SetFieldSkipped'; fieldId: string; skipped: boolean }
  | { type: 'Batch'; commands: Command[] }
  | { type: 'GroupElements'; pageId: string; elementIds: string[]; name: string }
  | { type: 'UngroupElements' | 'DeleteGroup' | 'DuplicateGroup'; pageId: string; groupId: string }
  | { type: 'UpdateGroup'; pageId: string; groupId: string; name: string; elementIds: string[] }
  | { type: 'MoveGroup'; pageId: string; groupId: string; dx: number; dy: number }
  | { type: 'AddElement'; pageId: string; element: Element }
  | { type: 'AddAssetElement'; pageId: string; element: Element; asset: { id: string; mime: string; name: string; source?: MediaSource;mediaType?:'image'|'gif'|'video';durationSeconds?:number;originalMime?:string;width?:number;height?:number;sizeBytes?:number } }
  | { type: 'RemoveElement' | 'DuplicateElement' | 'ToggleVisibility'; pageId: string; elementId: string }
  | { type: 'MoveTextToAssignedPage'; pageId:string; elementId:string; placement?:Pick<Element,'box'|'rotation'|'placementContour'> }
  | { type: 'MoveElement' | 'ResizeElement'; pageId: string; elementId: string; box: Box }
  | { type: 'RotateElement'; pageId: string; elementId: string; rotation: number }
  | { type: 'UpdateElement'; pageId: string; elementId: string; patch: Partial<Element> }
  | { type: 'ToggleGroupVisibility'; pageId: string; groupId: string }
  | { type: 'AssignLayerGroup'; pageId: string; elementId: string; groupId?: string }
  | { type: 'InsertLayer'; pageId: string; elementId: string; targetId: string; side: 'before' | 'after' }
  | { type: 'RemoveLayers'; pageId: string; elementIds: string[] }
  | { type: 'ReorderLayer'; pageId: string; elementId: string; direction: -1 | 1 }
  | { type: 'SetBackground'; pageId: string; elementId: string; enabled: boolean }
  | { type: 'SetPageTiming';pageId:string;durationSeconds:number;fps:number }
  | { type: 'AddPage' }
  | { type: 'RemovePage' | 'DuplicatePage'; pageId: string }
  | { type: 'UpdateText'; fieldId: string; locale: Locale; text: string; pageId?: string; elementId?: string; scope: 'source' | 'local' }
  | { type: 'UpdateTypography'; pageId: string; elementId: string; typography: TypographyIntent; locale?: Locale; forceProperties?:(keyof TypographyIntent)[] }
  | { type: 'UpdateFlowBox'; pageId: string; elementId: string; region: TextRegion }
  | { type: 'ChangeCanvasFormat'; width: number; height: number }
  | { type: 'RenameProject'; title: string }
  | { type: 'UpdateLibrary'; library: LibraryMetadata }
  | { type: 'SetAssetRemote'; assetId: string; url: string; key: string; mime: string; width: number; height: number; sizeBytes: number };
export const uid = () => crypto.randomUUID();
const validBox = (b: Box) => [b.x,b.y,b.width,b.height].every(Number.isFinite) && b.x>=0 && b.y>=0 && b.width>0 && b.height>0 && b.x+b.width<=1.000001 && b.y+b.height<=1.000001;
export function isLayerVisible(page: Page, element: Element): boolean {
  return element.visible && !page.groups?.some(group => group.visible === false && group.elementIds.includes(element.id));
}
export function authoredTypography(element:Element,locale:Locale):TypographyIntent {
  const base=element.localeTypography?.ru??element.typography!;
  if(!element.styleInheritance)return element.localeTypography?.[locale]??element.typography!;
  return {...base,...(locale==='ru'?{}:element.languageStyles?.[locale]),direction:locale==='he'?'rtl':'ltr'};
}
export function typographyFor(element:Element,locale:Locale,text?:string):TypographyIntent {
  const value=authoredTypography(element,locale);
  return {...value,fontFamily:resolveFont(value.fontFamily,locale,text).family};
}
export function elementForLocale(element:Element,locale:Locale):Element {
  if(element.kind!=='text'||!element.styleInheritance||locale==='ru')return element;
  const {rotation,...box}=element.languageGeometry?.[locale]??{};
  return {...element,box:{...element.box,...box},rotation:rotation??element.rotation};
}
function validTypography(t:TypographyIntent):boolean { return !!t && typeof t.fontFamily==='string' && Number.isFinite(t.fontWeight) && t.fontWeight>0 && Number.isFinite(t.minFontPx) && t.minFontPx>=1 && Number.isFinite(t.maxFontPx) && t.maxFontPx>=t.minFontPx && Number.isFinite(t.lineHeight) && t.lineHeight>0 && Number.isFinite(t.paddingPx) && t.paddingPx>=0 && Number.isFinite(t.letterSpacingPx) && ['start','center','end'].includes(t.align) && (t.mode===undefined||['auto','manual'].includes(t.mode)) && (t.fontPx===undefined||(Number.isFinite(t.fontPx)&&t.fontPx>=1&&t.fontPx<=500)) && (t.color===undefined||/^#[a-f0-9]{6}$/i.test(t.color)) && (t.italic===undefined||typeof t.italic==='boolean') && (t.direction===undefined||['auto','ltr','rtl'].includes(t.direction)); }
export function createProject(ownerId='local-test'): CreativeProject { const id=uid();return { schemaVersion:1,inheritanceVersion:1,id,ownerId,revision:0,title:'Untitled',format:'image',sourceContent:{schemaVersion:1,fields:[]},document:{pages:[{id:uid(),width:900,height:1350,elements:[]}]},assets:{},library:{slug:`creative-${id.slice(0,8)}`,category:'stories',title:{ru:'Untitled',en:'',he:''},description:{ru:'',en:'',he:''}},updatedAt:new Date().toISOString() }; }
export function withLibraryDefaults(project:CreativeProject):CreativeProject{return project.library?project:{...project,library:{slug:`creative-${project.id.slice(0,8)}`,category:'stories',title:{ru:project.title||'Untitled',en:'',he:''},description:{ru:'',en:'',he:''}}}}
export function validateProject(p: CreativeProject): string[] {
 const errors:string[]=[];
 if(!p||p.schemaVersion!==1||p.sourceContent?.schemaVersion!==1||typeof p.id!=='string'||!p.id||typeof p.ownerId!=='string'||!p.ownerId||!Number.isSafeInteger(p.revision)||p.revision<0||typeof p.title!=='string'||!Array.isArray(p.document?.pages)||!p.document.pages.length||!Array.isArray(p.sourceContent.fields)||!p.assets||typeof p.assets!=='object'||Array.isArray(p.assets)||!capabilities[p.format]) return ['Invalid project schema'];
 if(p.cvcFoundation!==undefined&&!validCvcFoundation(p.cvcFoundation))errors.push('Invalid CVC foundation');
 if(p.localHistory&&(!Array.isArray(p.localHistory.past)||!Array.isArray(p.localHistory.future)||p.localHistory.past.length>50||p.localHistory.future.length>50||[...p.localHistory.past,...p.localHistory.future].some(h=>!h||h.localHistory||h.id!==p.id||h.ownerId!==p.ownerId||validateProject(h).length)))errors.push('Invalid local history');
 if(p.typographyDefaults&&Object.entries(p.typographyDefaults).some(([l,t])=>!['ru','en','he'].includes(l)||!validTypography(t)))errors.push('Invalid typography defaults');
 if(p.recentColors&&(!Array.isArray(p.recentColors)||p.recentColors.some(c=>!/^#[a-f0-9]{6}$/i.test(c))))errors.push('Invalid recent colors');
 if(p.workspace&&!['ru','en','he'].includes(p.workspace.locale))errors.push('Invalid workspace language');
 if(p.document.pages.length>capabilities[p.format].maxPages)errors.push('Unsupported page count');
 if(p.library&&(typeof p.library.slug!=='string'||p.library.slug.length>80||!['stories','crafts','science','art'].includes(p.library.category)||!['ru','en','he'].every(locale=>typeof p.library?.title?.[locale as Locale]==='string'&&typeof p.library?.description?.[locale as Locale]==='string')))errors.push('Invalid Library metadata');
 const ids=new Set<string>(),fields=new Set<string>();
 for(const field of p.sourceContent.fields){if(!field||typeof field.id!=='string'||!field.id||fields.has(field.id)||!['ru','en','he'].every(locale=>typeof field.values?.[locale as Locale]==='string'))errors.push('Invalid source field');else fields.add(field.id)}
 for(const field of p.sourceContent.fields){if((field.textType!==undefined&&!['title','subtitle','body','list'].includes(field.textType))||(field.pageNumber!==undefined&&(!Number.isSafeInteger(field.pageNumber)||field.pageNumber<1))||(field.importIndex!==undefined&&(!Number.isSafeInteger(field.importIndex)||field.importIndex<0))||(field.skipped!==undefined&&typeof field.skipped!=='boolean')||(field.removed!==undefined&&typeof field.removed!=='boolean'))errors.push('Invalid source metadata')}
 for(const asset of Object.values(p.assets)){if(!asset||typeof asset.mime!=='string'||typeof asset.name!=='string'||(asset.mediaType!==undefined&&!['image','gif','video'].includes(asset.mediaType))||(asset.durationSeconds!==undefined&&(!Number.isFinite(asset.durationSeconds)||asset.durationSeconds<=0)))errors.push('Invalid asset metadata')}
 for(const page of p.document.pages){
  if(!page||typeof page.id!=='string'||!page.id||ids.has(page.id)||!Number.isFinite(page.width)||!Number.isFinite(page.height)||page.width<1||page.height<1||!Array.isArray(page.elements)){errors.push('Invalid page');continue}
  if(page.durationSeconds!==undefined&&(!Number.isFinite(page.durationSeconds)||page.durationSeconds<.1||page.durationSeconds>120))errors.push('Invalid page duration');if(page.fps!==undefined&&![10,12,15,24,25,30].includes(page.fps))errors.push('Invalid frame rate');
  ids.add(page.id);const layerOrders=new Set<number>();let backgrounds=0;
  const grouped = new Set<string>();
  if(page.groups!==undefined&&!Array.isArray(page.groups))errors.push('Invalid groups');
  for(const group of Array.isArray(page.groups)?page.groups:[]){
   if(!group||typeof group.id!=='string'||!group.id||ids.has(group.id)||typeof group.name!=='string'||!group.name.trim()||group.name.length>120||!Array.isArray(group.elementIds)||group.elementIds.length<1||(group.visible!==undefined&&typeof group.visible!=='boolean')){errors.push('Invalid group');continue}
   ids.add(group.id);
   for(const id of group.elementIds){const member=page.elements.find(e=>e.id===id);if(!member||member.role==='background'||grouped.has(id))errors.push('Invalid group member');grouped.add(id)}
  }
  for(const el of page.elements){
   if(!el||typeof el.id!=='string'||!el.id||ids.has(el.id)||!el.box||!validBox(el.box)||!Number.isFinite(el.rotation)||typeof el.visible!=='boolean'||typeof el.locked!=='boolean'||!Number.isSafeInteger(el.z)||el.z<0||layerOrders.has(el.z)||!capabilities[p.format].allowedElements.includes(el.kind)){errors.push('Invalid element');continue}
   ids.add(el.id);layerOrders.add(el.z);
   if(el.playback&&(!Number.isFinite(el.playback.startSeconds)||el.playback.startSeconds<0||typeof el.playback.loop!=='boolean'||(el.playback.endSeconds!==undefined&&(!Number.isFinite(el.playback.endSeconds)||el.playback.endSeconds<=el.playback.startSeconds))||(el.playback.pageStartSeconds!==undefined&&(!Number.isFinite(el.playback.pageStartSeconds)||el.playback.pageStartSeconds<0))))errors.push('Invalid playback');
   if(el.placementContour&&(!Array.isArray(el.placementContour)||el.placementContour.length<3||el.placementContour.length>800||el.placementContour.some(p=>!Number.isFinite(p.x)||!Number.isFinite(p.y)||p.x<0||p.y<0||p.x>1||p.y>1)))errors.push('Invalid placement contour');
   if(el.name!==undefined&&(typeof el.name!=='string'||el.name.length>120))errors.push('Invalid layer name');
   if(el.role!==undefined&&(el.role!=='background'||el.kind!=='image'||++backgrounds>1))errors.push('Invalid background role');
   if(el.kind==='text'){
    for(const language of ['en','he'] as const){
      if(el.styleInheritance&&(!validTypography(typographyFor(el,language))||!validBox(elementForLocale(el,language).box)||!Number.isFinite(elementForLocale(el,language).rotation)))errors.push('Invalid inherited layer');
    }

    const type=el.typography;
    if(!type||!validTypography(type)||Object.entries(el.localeTypography??{}).some(([lang,value])=>!['ru','en','he'].includes(lang)||!validTypography(value)))errors.push('Invalid typography');
    if(!el.region||!validateTextRegion(el.region).valid||!type||!fields.has(el.fieldId||'')||!Number.isFinite(type.minFontPx)||type.minFontPx<1||!Number.isFinite(type.maxFontPx)||type.maxFontPx<type.minFontPx||!Number.isFinite(type.lineHeight)||type.lineHeight<=0||!Number.isFinite(type.paddingPx)||type.paddingPx<0||Object.values(el.overrides??{}).some(value=>typeof value!=='string'))errors.push('Invalid text region or binding');
   }
   if((el.kind==='image'||el.kind==='sticker'||el.kind==='video')&&!p.assets[el.assetId||''])errors.push('Missing asset');
  }
 }
 return errors;
}
export function resolveText(p:CreativeProject,e:Element,locale:Locale){return e.overrides?.[locale]??p.sourceContent.fields.find(f=>f.id===e.fieldId)?.values[locale]??'';}
export function applyCommand(project:CreativeProject,command:Command):CreativeProject {
 if(command.type==='Batch'){const result=command.commands.reduce(applyCommand,project);return {...result,revision:project.revision+1}}
 const p=structuredClone(project);delete p.localHistory;const page='pageId'in command?p.document.pages.find(x=>x.id===command.pageId):undefined;const el=page&&'elementId'in command?page.elements.find(x=>x.id===command.elementId):undefined;
 switch(command.type){
 case 'MigrateInheritance': {
  for(const target of p.document.pages)for(const item of target.elements){
    if(item.kind!=='text'||!item.typography)continue;
    const base=item.localeTypography?.ru??item.typography;
    const overrides:Element['languageStyles']={};
    if(command.preserve||item.locked)for(const language of ['en','he'] as const){
      const previous=authoredTypography(item,language);
      overrides[language]=Object.fromEntries(Object.entries(previous).filter(([key,value])=>key!=='direction'&&value!==base[key as keyof TypographyIntent]));
    }
    item.typography=base;delete item.localeTypography;item.languageStyles=overrides;
    item.languageGeometry={};item.styleInheritance=1;
  }
  p.inheritanceVersion=1;break;
 }
 case 'ResetInheritance': {
  if(!el||el.locked)throw Error('Invalid layer');
  if(command.property){delete (el.languageStyles?.[command.locale] as Record<string,unknown>|undefined)?.[command.property];delete (el.languageGeometry?.[command.locale] as Record<string,unknown>|undefined)?.[command.property];}
  else {if(el.languageStyles)delete el.languageStyles[command.locale];if(el.languageGeometry)delete el.languageGeometry[command.locale];}
  break;
 }
 case 'LanguageGeometry': {
  if(!el||el.locked||!page)throw Error('Invalid layer');
  el.languageGeometry={...el.languageGeometry,[command.locale]:{...el.languageGeometry?.[command.locale],...command.patch}};
  const effective=elementForLocale(el,command.locale);
  if(!validBox(effective.box)||!Number.isFinite(effective.rotation))throw Error('Invalid geometry');
  break;
 }
 case 'ReplaceSourceContent':p.sourceContent.fields=command.fields;break;
 case 'RestoreSourceField':{const field=p.sourceContent.fields.find(f=>f.id===command.fieldId);if(!field)throw Error('Binding missing');field.removed=false}break;
 case 'SetFieldSkipped':{const field=p.sourceContent.fields.find(f=>f.id===command.fieldId);if(!field)throw Error('Binding missing');field.skipped=command.skipped}break;
 case 'GroupElements':if(!page)throw Error('Page missing');{const members=command.elementIds.map(id=>page.elements.find(e=>e.id===id));if(members.length<2||members.some(e=>!e||e.role==='background'||e.locked)||new Set(command.elementIds).size!==members.length)throw Error('Invalid group');page.groups??=[];if(page.groups.some(g=>g.elementIds.some(id=>command.elementIds.includes(id))))throw Error('Invalid group');page.groups.push({id:uid(),name:command.name,elementIds:[...command.elementIds]})}break;
 case 'UpdateGroup':if(!page)throw Error('Page missing');{const group=page.groups?.find(g=>g.id===command.groupId);if(!group)throw Error('Group missing');group.name=command.name;group.elementIds=command.elementIds}break;
 case 'UngroupElements':if(!page)throw Error('Page missing');page.groups=page.groups?.filter(g=>g.id!==command.groupId);break;
 case 'DeleteGroup':if(!page)throw Error('Page missing');{const group=page.groups?.find(g=>g.id===command.groupId);if(!group)throw Error('Group missing');page.elements=page.elements.filter(e=>!group.elementIds.includes(e.id));page.groups=page.groups?.filter(g=>g.id!==group.id)}break;
 case 'DuplicateGroup':if(!page)throw Error('Page missing');{const group=page.groups?.find(g=>g.id===command.groupId);if(!group)throw Error('Group missing');const copied:string[]=[];for(const member of [...page.elements].sort((a,b)=>a.z-b.z).filter(e=>group.elementIds.includes(e.id))){const copy=structuredClone(member);copy.id=uid();if(copy.fieldId){const field=p.sourceContent.fields.find(f=>f.id===copy.fieldId);if(!field)throw Error('Binding missing');const cloned={...structuredClone(field),id:uid(),importIndex:undefined};p.sourceContent.fields.push(cloned);copy.fieldId=cloned.id}copy.z=Math.max(-1,...page.elements.map(e=>e.z))+1;page.elements.push(copy);copied.push(copy.id)}page.groups!.push({id:uid(),name:group.name,visible:group.visible,elementIds:copied})}break;
 case 'MoveGroup':if(!page)throw Error('Page missing');{const group=page.groups?.find(g=>g.id===command.groupId);if(!group)throw Error('Group missing');const members=page.elements.filter(e=>group.elementIds.includes(e.id));if(members.some(e=>e.locked))throw Error('Invalid locked group');for(const e of members)e.box={...e.box,x:e.box.x+command.dx,y:e.box.y+command.dy}}break;
 case 'AddElement':if(!page)throw Error('Page missing');page.elements.push(p.inheritanceVersion&&command.element.kind==='text'?{...command.element,styleInheritance:1,typography:command.element.localeTypography?.ru??command.element.typography,localeTypography:undefined}:command.element);break;
 case 'AddAssetElement':if(!page||!command.element.assetId||command.element.assetId!==command.asset.id)throw Error('Invalid asset');p.assets[command.asset.id]={mime:command.asset.mime,name:command.asset.name,...(command.asset.source?{source:command.asset.source}:{}),mediaType:command.asset.mediaType,originalMime:command.asset.originalMime,durationSeconds:command.asset.durationSeconds,width:command.asset.width,height:command.asset.height,sizeBytes:command.asset.sizeBytes};page.elements.push(command.element);break;
 case 'RemoveElement':if(!page||!el)throw Error('Element missing');page.elements=page.elements.filter(x=>x.id!==el.id).sort((a,b)=>a.z-b.z).map((x,z)=>({...x,z}));page.groups=page.groups?.map(g=>({...g,elementIds:g.elementIds.filter(id=>id!==el.id)})).filter(g=>g.elementIds.length);break;
 case 'DuplicateElement':if(!page||!el)throw Error('Element missing');{const copy=structuredClone(el);delete copy.role;if(copy.kind==='text'){const field=p.sourceContent.fields.find(f=>f.id===copy.fieldId);if(!field)throw Error('Binding missing');const cloned={...structuredClone(field),id:uid(),importIndex:undefined};p.sourceContent.fields.push(cloned);copy.fieldId=cloned.id}page.elements.push({...copy,id:uid(),z:Math.max(-1,...page.elements.map(x=>x.z))+1})}break;
 case 'ToggleVisibility':if(!el)throw Error('Element missing');el.visible=!el.visible;break;
 case 'MoveTextToAssignedPage': {
  if(!el||!page||el.locked||el.kind!=='text')throw Error('Invalid text layer');
  const field=p.sourceContent.fields.find(item=>item.id===el.fieldId);
  const destination=field?.pageNumber===undefined?undefined:p.document.pages[field.pageNumber-1];
  if(!field||field.removed||!destination||destination.id===page.id)throw Error('Invalid destination page');
  const moved={...el,...command.placement,visible:isLayerVisible(page,el),
    z:Math.max(-1,...destination.elements.map(item=>item.z))+1};
  for(const locale of ['ru','en','he'] as const){
   const {box,rotation}=elementForLocale(moved,locale);
   const contained=containRotation(box,rotation,destination.width,destination.height);
   if(!contained||Math.abs(contained.x-box.x)>1e-8||Math.abs(contained.y-box.y)>1e-8)throw Error('Invalid rotation bounds');
  }
  page.elements=page.elements.filter(item=>item.id!==el.id);
  page.groups=page.groups?.map(group=>({...group,elementIds:group.elementIds.filter(id=>id!==el.id)})).filter(group=>group.elementIds.length);
  destination.elements.push(moved);
  field.skipped=false;
  break;
 }
 case 'MoveElement':case 'ResizeElement':if(!el)throw Error('Element missing');el.box=command.box;break;
 case 'RotateElement':if(!el||!page)throw Error('Element missing');{const box=containRotation(el.box,command.rotation,page.width,page.height);if(!box)throw Error('Invalid rotation bounds');el.rotation=command.rotation;el.box=box}break;
 case 'UpdateElement':if(!el)throw Error('Element missing');Object.assign(el,command.patch);break;
 case 'SetBackground':if(!page||!el||el.kind!=='image')throw Error('Invalid background');if(command.enabled){for(const item of page.elements)delete item.role;el.role='background';el.locked=true;page.groups=page.groups?.map(g=>({...g,elementIds:g.elementIds.filter(id=>id!==el.id)})).filter(g=>g.elementIds.length)}else{delete el.role;el.locked=false}break;
 case 'ToggleGroupVisibility': {
  const group = page?.groups?.find(item => item.id === command.groupId);
  if (!group) throw Error('Group missing');
  group.visible = group.visible === false;
  break;
 }
 case 'AssignLayerGroup': {
  if (!page || !el || el.role === 'background' || el.locked) throw Error('Invalid group member');
  const destination = page.groups?.find(group => group.id === command.groupId);
  if (command.groupId && !destination) throw Error('Group missing');
  if (destination?.elementIds.includes(el.id)) break;
  if (destination) destination.elementIds.push(el.id);
  page.groups = page.groups?.map(group => group === destination ? group : {
    ...group, elementIds: group.elementIds.filter(id => id !== el.id),
  }).filter(group => group.elementIds.length);
  break;
 }
 case 'InsertLayer': {
  const target = page?.elements.find(item => item.id === command.targetId);
  if (!page || !el || !target || target === el || el.locked || el.role === 'background' || target.role === 'background') throw Error('Invalid layer order');
  const ordered = page.elements.filter(item => item !== el).sort((a, b) => b.z - a.z);
  ordered.splice(ordered.indexOf(target) + (command.side === 'after' ? 1 : 0), 0, el);
  ordered.forEach((item, index) => { item.z = ordered.length - index - 1; });
  break;
 }
 case 'RemoveLayers': {
  const ids = new Set(command.elementIds);
  if (!page || !ids.size || [...ids].some(id => !page.elements.some(item => item.id === id && !item.locked && item.role !== 'background'))) throw Error('Invalid layer removal');
  page.elements = page.elements.filter(item => !ids.has(item.id)).sort((a, b) => a.z - b.z);
  page.elements.forEach((item, index) => { item.z = index; });
  page.groups = page.groups?.map(group => ({ ...group, elementIds: group.elementIds.filter(id => !ids.has(id)) })).filter(group => group.elementIds.length);
  break;
 }
 case 'ReorderLayer':if(!page||!el)throw Error('Element missing');{const sorted=[...page.elements].sort((a,b)=>a.z-b.z);const idx=sorted.findIndex(x=>x.id===el.id);const other=sorted[idx+command.direction];if(other){const old=el.z;el.z=other.z;other.z=old}}break;
 case 'SetPageTiming':if(!page)throw Error('Page missing');page.durationSeconds=command.durationSeconds;page.fps=command.fps;break;
 case 'AddPage':p.document.pages.push({id:uid(),width:p.document.pages[0].width,height:p.document.pages[0].height,elements:[]});p.format='slideshow';break;
 case 'RemovePage':if(p.document.pages.length===1)throw Error('Last page');{const index=p.document.pages.findIndex(x=>x.id===command.pageId)+1;p.document.pages=p.document.pages.filter(x=>x.id!==command.pageId);for(const field of p.sourceContent.fields){if(field.pageNumber===index){field.pageNumber=1;field.removed=true}else if(field.pageNumber&&field.pageNumber>index)field.pageNumber--}}break;
 case 'DuplicatePage':{const original=p.document.pages.find(x=>x.id===command.pageId);if(!original)throw Error('Page missing');const idMap=new Map(original.elements.map(e=>[e.id,uid()]));const fieldMap=new Map<string,string>();for(const el of original.elements){if(el.fieldId&&!fieldMap.has(el.fieldId)){const field=p.sourceContent.fields.find(f=>f.id===el.fieldId);if(!field)throw Error('Binding missing');const copy={...structuredClone(field),id:uid(),pageNumber:p.document.pages.length+1,importIndex:undefined};p.sourceContent.fields.push(copy);fieldMap.set(field.id,copy.id)}}p.document.pages.push({...structuredClone(original),id:uid(),elements:original.elements.map(x=>({...structuredClone(x),id:idMap.get(x.id)!,...(x.fieldId?{fieldId:fieldMap.get(x.fieldId)!}:{})})),groups:original.groups?.map(g=>({...g,id:uid(),elementIds:g.elementIds.map(id=>idMap.get(id)!)}))});p.format='slideshow'}break;
 case 'UpdateText':if(command.scope==='source'){let field=p.sourceContent.fields.find(f=>f.id===command.fieldId);if(!field){field={id:command.fieldId,values:{ru:'',en:'',he:''}};p.sourceContent.fields.push(field)}field.values[command.locale]=command.text}else{const target=p.document.pages.find(x=>x.id===command.pageId)?.elements.find(x=>x.id===command.elementId);if(!target||target.fieldId!==command.fieldId)throw Error('Binding missing');target.overrides={...target.overrides,[command.locale]:command.text}}break;
 case 'UpdateTypography': {
  if(!el||el.locked)throw Error('Invalid layer');
  const language=command.locale??'ru';
  if(el.styleInheritance){
    const before=typographyFor(el,language,resolveText(p,el,language));
    const delta=Object.fromEntries(Object.entries(command.typography).filter(([key,value])=>key!=='direction'&&(command.forceProperties?command.forceProperties.includes(key as keyof TypographyIntent):value!==before[key as keyof TypographyIntent])));
    if(language==='ru')el.typography={...el.typography!,...delta};
    else el.languageStyles={...el.languageStyles,[language]:{...el.languageStyles?.[language],...delta}};
    p.typographyDefaults={...p.typographyDefaults,[language]:authoredTypography(el,language)};
    if(command.typography.color)p.recentColors=[command.typography.color,...(p.recentColors??[]).filter(c=>c!==command.typography.color)].slice(0,8);
  }else{
    if(command.locale)el.localeTypography={...el.localeTypography,[command.locale]:command.typography};else el.typography=command.typography;
    p.typographyDefaults={...p.typographyDefaults,[language]:command.typography};
    if(command.typography.color)p.recentColors=[command.typography.color,...(p.recentColors??[]).filter(c=>c!==command.typography.color)].slice(0,8);
  }
  break;
 }
 case 'UpdateFlowBox':if(!el)throw Error('Element missing');el.region=command.region;break;
 case 'ChangeCanvasFormat':if(command.width<1||command.height<1)throw Error('Canvas size');p.document.pages.forEach(x=>{x.width=command.width;x.height=command.height});break;
 case 'RenameProject':p.title=command.title.slice(0,120);break;
 case 'UpdateLibrary':p.library=command.library;break;
 case 'SetAssetRemote':if(!p.assets[command.assetId])throw Error('Asset missing');p.assets[command.assetId]={...p.assets[command.assetId],url:command.url,key:command.key,mime:command.mime,width:command.width,height:command.height,sizeBytes:command.sizeBytes};break;
 }
 for(const targetPage of p.document.pages){const priorPage=project.document.pages.find(page=>page.id===targetPage.id);if(!priorPage)continue;for(const target of targetPage.elements){const prior=priorPage.elements.find(e=>e.id===target.id);if(!prior?.placementContour||!target.placementContour||command.type==='UpdateElement'&&'placementContour' in command.patch)continue;if(JSON.stringify(prior.box)===JSON.stringify(target.box)&&prior.rotation===target.rotation)continue;const a=prior.rotation*Math.PI/180,b=target.rotation*Math.PI/180;target.placementContour=prior.placementContour.map(point=>{const x=(point.x-prior.box.x-prior.box.width/2)*priorPage.width,y=(point.y-prior.box.y-prior.box.height/2)*priorPage.height,u=(x*Math.cos(a)+y*Math.sin(a))*target.box.width/prior.box.width,v=(-x*Math.sin(a)+y*Math.cos(a))*target.box.height/prior.box.height;return {x:Math.max(0,Math.min(1,target.box.x+target.box.width/2+(u*Math.cos(b)-v*Math.sin(b))/targetPage.width)),y:Math.max(0,Math.min(1,target.box.y+target.box.height/2+(u*Math.sin(b)+v*Math.cos(b))/targetPage.height))}})}}
 const errors=validateProject(p);if(errors.length)throw Error(errors.join(', '));p.revision++;p.updatedAt=new Date().toISOString();return p;
}
export type History={past:CreativeProject[];present:CreativeProject;future:CreativeProject[];savedRevision:number};
export function initialHistory(project=createProject()):History{const snapshots=(items:CreativeProject[])=>items.filter(p=>p.id===project.id&&p.ownerId===project.ownerId&&!p.localHistory&&!validateProject(p).length).slice(-50);return {past:snapshots(project.localHistory?.past??[]),present:project,future:snapshots(project.localHistory?.future??[]),savedRevision:project.revision};}
export function dispatch(h:History,c:Command):History{return {...h,past:[...h.past,h.present].slice(-50),present:applyCommand(h.present,c),future:[]};}
export function undo(h:History):History{if(!h.past.length)return h;return {...h,present:h.past[h.past.length-1],past:h.past.slice(0,-1),future:[h.present,...h.future]};}
export function redo(h:History):History{if(!h.future.length)return h;return {...h,past:[...h.past,h.present],present:h.future[0],future:h.future.slice(1)};}

export function projectWithHistory(h:History):CreativeProject{const clean=(p:CreativeProject)=>{const copy=structuredClone(p);delete copy.localHistory;return copy};return {...clean(h.present),localHistory:{past:h.past.slice(-50).map(clean),future:h.future.slice(0,50).map(clean)}}}
