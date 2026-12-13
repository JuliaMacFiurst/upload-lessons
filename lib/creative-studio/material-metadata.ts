import type { LibraryMetadata, SourceContent } from './core';
export function suggestedTitles(fields: SourceContent['fields']) {
  const titles=fields.filter(field=>field.textType==='title'&&!field.removed);
  return titles.length===1?titles[0].values:null;
}
export function metadataErrors(metadata: LibraryMetadata|undefined, publish:boolean) {
  const errors:string[]=[];
  if(!metadata||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(metadata.slug)||metadata.slug.length>80)errors.push('slug');
  for(const language of ['ru','en','he'] as const){
    if(publish&&!metadata?.title[language]?.trim())errors.push('title.'+language);
    if(publish&&!metadata?.description[language]?.trim())errors.push('description.'+language);
    if((metadata?.title[language]?.length??0)>1000)errors.push('title.'+language);
    if((metadata?.description[language]?.length??0)>1000)errors.push('description.'+language);
  }
  if(!publish&&!Object.values(metadata?.title??{}).some(value=>value.trim()))errors.push('title.ru');
  return errors;
}
