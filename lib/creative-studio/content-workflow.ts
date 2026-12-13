import { isLayerVisible, resolveText, type CreativeProject, type SourceField } from './core';
import { parseTextImport } from './import-text';
export type ImportItem = ReturnType<typeof parseTextImport>[number];
export type PlacementStatus = 'unplaced'|'placed'|'skipped'|'needs-review'|'overflow';
export function fieldPlacement(project: CreativeProject, field: SourceField) {
 const links = project.document.pages.flatMap(page => page.elements
   .filter(element => element.kind === 'text' && element.fieldId === field.id)
   .map(element => ({page, element})));
 const expected = field.pageNumber === undefined ? undefined : project.document.pages[field.pageNumber - 1];
 const pageIds = field.pageNumber === undefined
   ? [...new Set(links.length ? links.map(link => link.page.id) : project.document.pages.slice(0, 1).map(page => page.id))]
   : expected ? [expected.id] : [];
 const misplaced = links.filter(link => !pageIds.includes(link.page.id));
 const invisible = links.filter(({page, element}) => !isLayerVisible(page, element) ||
   (['ru', 'en', 'he'] as const).some(locale => !resolveText(project, element, locale).trim()));
 return {links, pageIds, expected, misplaced, invisible};
}

export function placementStatus(project: CreativeProject, field: SourceField, overflowIds: string[] = []): PlacementStatus {
 const {links, pageIds, misplaced, invisible} = fieldPlacement(project, field);
 if (field.removed || !pageIds.length || misplaced.length) return 'needs-review';
 if (field.skipped) return links.some(({page,element})=>isLayerVisible(page,element)) ? 'needs-review' : 'skipped';
 if (invisible.length) return 'needs-review';
 if (links.some(({element}) => overflowIds.includes(element.id))) return 'overflow';
 if (links.length) return 'placed';
 return 'unplaced';
}

export function publicationPlacementProblems(project: CreativeProject, draft: boolean) {
 return project.sourceContent.fields.filter(field => {
   const placement = fieldPlacement(project, field);
   if (field.removed && !placement.links.length) return false;
   if (!placement.pageIds.length || placement.misplaced.length) return true;
   return !draft && !['placed', 'skipped'].includes(placementStatus(project, field));
 });
}

export function pageFields(project: CreativeProject, pageId: string) {
 return project.sourceContent.fields.filter(field => !field.removed && fieldPlacement(project, field).pageIds.includes(pageId));
}
/** Reconcile by explicit IDs. Legacy positional imports get IDs on their first import. */
export function reconcileContent(project:CreativeProject,items:ImportItem[]):SourceField[]{
 const previous=project.sourceContent.fields;
 const next=items.map((item,index)=>{const old=item.id?previous.find(f=>f.id===item.id):previous.find(f=>f.importIndex===index);return {...old,id:old?.id??item.id??crypto.randomUUID(),values:item.values,textType:item.type,pageNumber:item.page??1,importIndex:index,removed:false};});
 const ids=new Set(next.map(f=>f.id));
 const retained=previous.filter(f=>!ids.has(f.id)&&(f.importIndex===undefined||project.document.pages.some(p=>p.elements.some(e=>e.fieldId===f.id)))).map(f=>f.importIndex===undefined?f:{...f,removed:true});
 return [...next,...retained];
}
export function contentJson(project:CreativeProject){return JSON.stringify({schemaVersion:2,metadata:project.library?{title:project.library.title,description:project.library.description,slug:project.library.slug}:undefined,items:project.sourceContent.fields.filter(f=>!f.removed).map(f=>({id:f.id,type:f.textType??'body',page:f.pageNumber??1,...f.values}))},null,2);}
/** A lexical walk records exact JSON paths, including duplicate string values. JSON.parse validates syntax first. */
export function jsonRanges(input:string):Map<string,{start:number;end:number}>{
 JSON.parse(input);const ranges=new Map<string,{start:number;end:number}>();let cursor=0;
 const whitespace=()=>{while(/\s/.test(input[cursor]??'')&&cursor<input.length)cursor++};
 const string=()=>{const start=cursor++;while(cursor<input.length){if(input[cursor++]==='"')break;if(input[cursor-1]==='\\')cursor++}return JSON.parse(input.slice(start,cursor)) as string};
 function walk(path:string){whitespace();const start=cursor;
 if(input[cursor]==='{'){cursor++;whitespace();while(input[cursor]!=='}'){const key=string();whitespace();cursor++;walk(`${path}/${key.replace(/~/g,'~0').replace(/\//g,'~1')}`);whitespace();if(input[cursor]!==',')break;cursor++;whitespace()}cursor++}
 else if(input[cursor]==='['){cursor++;whitespace();let i=0;while(input[cursor]!==']'){walk(`${path}/${i++}`);whitespace();if(input[cursor]!==',')break;cursor++;whitespace()}cursor++}
 else if(input[cursor]==='"')string();else while(cursor<input.length&&!/[\s,}\]]/.test(input[cursor]))cursor++;
 ranges.set(path,{start,end:cursor});}
 walk('');return ranges;
}
