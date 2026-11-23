import { fixtureSearch } from './fixture.mjs';
export function createTransport(mode='fixture') {
  if (mode !== 'live') return fixtureSearch;
  return async ({query,tab,offset,signal,lang='ru'}) => {
    const types=tab==='all'?['image','gif','mp4','webm','sticker']:tab==='video'?['mp4','webm']:[tab];
    const response=await fetch('/api/admin/creative-media-search',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',signal,body:JSON.stringify({query,lang,offset,limit:12,types})});
    if(!response.ok) throw new Error('Media search unavailable');
    return response.json();
  };
}
