import { searchMedia } from './searchMedia';

// Mirrors the existing public Library media text policy; Giphy also requests rating=g.
const blocked=['kiss','kissing','romance','romantic','couple','wedding','sexy','sensual','lingerie','bikini','smoking','cigarette','tobacco','vape','hookah','alcohol','beer','wine','vodka','drunk','blood','weapon','gun','violence','violent','fight','attack','horror','corpse','dead','death','skull','scary','war'];
const safe=(...values:Array<string|undefined>)=>!blocked.some(term=>values.join(' ').toLowerCase().includes(term));
const cache=new Map<string,{until:number;result:Awaited<ReturnType<typeof searchMedia>>}>();
async function providerSearch(input:Parameters<typeof searchMedia>[0]){
 const key=JSON.stringify(input),cached=cache.get(key);
 if(cached&&cached.until>Date.now())return cached.result;
 const result=await searchMedia(input);
 if(cache.size>100)cache.delete(cache.keys().next().value!);
 cache.set(key,{until:Date.now()+60_000,result});return result;
}

/** Read-only adapter over the existing admin provider clients. */
export async function creativeSearch(query:string, types:string[], offset:number, limit:number) {
 if(!safe(query))return {items:[],hasMore:false,query,cached:false,unavailableSources:[] as string[]};
 const requests:Array<{source:'pexels'|'giphy';kind:'image'|'video';type:'image'|'mp4'|'gif'|'sticker'}>=[];
 if(types.includes('image'))requests.push({source:'pexels',kind:'image',type:'image'});
 if(types.some(t=>t==='mp4'||t==='webm'))requests.push({source:'pexels',kind:'video',type:'mp4'});
 if(types.includes('gif'))requests.push({source:'giphy',kind:'image',type:'gif'});
 if(types.includes('sticker'))requests.push({source:'giphy',kind:'image',type:'sticker'});
 const settled=await Promise.allSettled(requests.map(async request=>{
   const pages=await Promise.all(Array.from({length:Math.ceil((offset+limit+1)/15)},(_,i)=>providerSearch({query,source:request.source,kind:request.kind,page:i+1,stickers:request.type==='sticker'})));
   return {request,items:pages.flatMap(p=>p.items)};
 }));
 const results=settled.flatMap(entry=>entry.status==='fulfilled'?[entry.value]:[]);
 const items=[];
 for(let i=0;i<Math.max(0,...results.map(r=>r.items.length));i++)for(const entry of results){const item=entry.items[i];if(item&&safe(item.title,item.author,item.attributionUrl,item.id))items.push({provider:item.source,providerId:item.id,type:entry.request.type,media_url:item.originalUrl,preview_url:item.thumbnailUrl||item.originalUrl,source_url:item.attributionUrl,author:item.author,width:item.width,height:item.height,duration:item.duration,nsfw:false as const})}
 const unavailableSources=[...new Set(requests.filter((_,i)=>settled[i].status==='rejected').map(r=>r.source))];
 return {items:items.slice(offset,offset+limit),hasMore:items.length>offset+limit,query,cached:false,unavailableSources};
}
