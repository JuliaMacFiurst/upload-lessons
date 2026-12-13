import type { LibraryMetadata, SourceField } from './core';
import type { Locale } from '../../spikes/creative-studio-typography/src/contracts';

export function textImportError(error:unknown,locale:Locale):string{
 const message=error instanceof Error?error.message:'Invalid JSON';
 if(locale==='en')return message;
 if(/metadata|schemaVersion|root/.test(message)){const path=message.match(/metadata(?:\.[a-z]+)*|schemaVersion/)?.[0]??'JSON';return locale==='ru'?`${path}: проверьте структуру, языки RU/EN/HE и тип значения. Названия и описания — строки до 1000 символов; slug — строчные латинские буквы, цифры и дефисы.`:`${path}: יש לבדוק מבנה, שפות RU/EN/HE וסוג ערך. כותרות ותיאורים עד 1000 תווים; slug באותיות לטיניות קטנות, מספרים ומקפים.`;}
 const field=message.match(/items\[\d+\](?:\.[a-z]+)?/)?.[0];
 const detail=message.includes('unknown field')?message.split('unknown field ')[1]:'';
 if(message.includes('100 KB'))return locale==='ru'?'JSON превышает 100 КБ':'JSON חורג מ־100 KB';
 if(message==='Invalid JSON')return locale==='ru'?'Ошибка синтаксиса JSON':'תחביר JSON אינו תקין';
 if(message.includes('unknown field'))return locale==='ru'?`${field}: неизвестное поле ${detail}`:`${field}: שדה לא מוכר ${detail}`;
 if(message.includes('non-empty string'))return locale==='ru'?`${field}: требуется непустой текст до 10000 символов`:`${field}: נדרש טקסט לא ריק עד 10000 תווים`;
 if(message.includes('.type'))return locale==='ru'?`${field}: допустимы title, subtitle, body, list`:`${field}: הערכים המותרים הם title, subtitle, body, list`;
 if(message.includes('must be an object'))return locale==='ru'?`${field}: требуется объект`:`${field}: נדרש אובייקט`;
 return locale==='ru'?'Ожидается объект items с 1–50 элементами без дополнительных полей':'נדרש אובייקט items עם 1–50 פריטים וללא שדות נוספים';
}

/** Import format: {"items":[{"type":"title|subtitle|body|list","ru":"…","en":"…","he":"…"}]}. */
function parseItems(input: string): Array<{id?:string;page?:number;type:'title'|'subtitle'|'body'|'list'; values:SourceField['values']}> {
 if (new TextEncoder().encode(input).length > 100_000) throw Error('JSON exceeds 100 KB');
 let value: unknown;
 try { value=JSON.parse(input); } catch { throw Error('Invalid JSON'); }
 if (!value || typeof value!=='object' || Array.isArray(value) || Object.keys(value).some(k=>k!=='items')) throw Error('Expected an object with only items');
 const items=(value as {items?:unknown}).items;
 if (!Array.isArray(items)||items.length===0||items.length>50) throw Error('items must contain 1–50 entries');
 return items.map((item:unknown,index:number)=>{
  if (!item || typeof item!=='object' || Array.isArray(item)) throw Error(`items[${index}] must be an object`);
  const record=item as Record<string,unknown>;
  const unknown=Object.keys(record).filter(k=>!['id','page','type','ru','en','he'].includes(k));
  if(unknown.length) throw Error(`items[${index}]: unknown field ${unknown[0]}`);
  if(!['title','subtitle','body','list'].includes(String(record.type))) throw Error(`items[${index}].type is invalid`);
  for(const lang of ['ru','en','he']) if(typeof record[lang]!=='string'||!(record[lang] as string).trim()||(record[lang] as string).length>10000) throw Error(`items[${index}].${lang} must be a non-empty string (max 10000 characters)`);
  if(record.id!==undefined&&(typeof record.id!=='string'||!record.id||record.id.length>120))throw Error(`items[${index}].id is invalid`);
  if(record.page!==undefined&&(!Number.isSafeInteger(record.page)||Number(record.page)<1||Number(record.page)>100))throw Error(`items[${index}].page is invalid`);
  if(record.id&&items.slice(0,index).some(prior=>(prior as Record<string,unknown>).id===record.id))throw Error(`items[${index}].id is duplicated`);
  return {id:record.id as string|undefined,page:record.page as number|undefined,type:record.type as 'title'|'subtitle'|'body'|'list',values:{ru:record.ru as string,en:record.en as string,he:record.he as string}};
 });
}

export type ContentMetadata=Partial<Pick<LibraryMetadata,'title'|'description'|'slug'>>;
export const contentExample={schemaVersion:2,metadata:{title:{ru:'Лесная мастерская',en:'Forest workshop',he:'סדנת יער'},description:{ru:'Создаём лесную композицию.',en:'Create a forest composition.',he:'יוצרים יצירה של יער.'},slug:'forest-workshop'},items:[{id:'heading',page:1,type:'title',ru:'Наш лес',en:'Our forest',he:'היער שלנו'},{id:'step-1',page:1,type:'body',ru:'Подготовьте материалы.',en:'Prepare the materials.',he:'הכינו את החומרים.'}]};
export function parseContentImport(input:string){
 if(new TextEncoder().encode(input).length>100_000)throw Error('JSON exceeds 100 KB');
 let raw:unknown;try{raw=JSON.parse(input)}catch{throw Error('Invalid JSON')}
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('Expected an object with items');
 const value=raw as Record<string,unknown>;
 if(Object.keys(value).some(key=>!['items','schemaVersion','metadata'].includes(key)))throw Error('Unknown root field');
 if(value.schemaVersion!==undefined&&value.schemaVersion!==2)throw Error('schemaVersion must be 2');
 let metadata:ContentMetadata|undefined;
 if(value.metadata!==undefined){
 if(value.schemaVersion!==2)throw Error('metadata requires schemaVersion 2');
 if(!value.metadata||typeof value.metadata!=='object'||Array.isArray(value.metadata))throw Error('metadata must be an object');
 const source=value.metadata as Record<string,unknown>;metadata={};
 for(const key of Object.keys(source)){
 if(!['title','description','slug'].includes(key))throw Error(`metadata.${key}: unknown field`);
 if(key==='slug'){if(typeof source.slug!=='string'||source.slug.length>80||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(source.slug))throw Error('metadata.slug is invalid');metadata.slug=source.slug;continue}
 const localized=source[key];if(!localized||typeof localized!=='object'||Array.isArray(localized))throw Error(`metadata.${key} must be an object`);
 const record=localized as Record<string,unknown>;
 for(const lang of Object.keys(record))if(!['ru','en','he'].includes(lang))throw Error(`metadata.${key}.${lang}: unsupported language`);
 for(const lang of ['ru','en','he'])if(typeof record[lang]!=='string'||(record[lang] as string).length>1000)throw Error(`metadata.${key}.${lang} must be a string (max 1000 characters)`);
 metadata[key as 'title'|'description']={ru:record.ru as string,en:record.en as string,he:record.he as string};
 }
 }
 return {items:parseItems(JSON.stringify({items:value.items})),metadata};
}
export function parseTextImport(input:string){return parseContentImport(input).items}
