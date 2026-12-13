import {test} from 'node:test';
import assert from 'node:assert/strict';
import {creativeSearch} from '../lib/server/media/creativeSearch';

test('local provider search survives an independent provider failure without persistence',async()=>{
 const original=globalThis.fetch;const pexels=process.env.PEXELS_API_KEY,giphy=process.env.GIPHY_API_KEY;
 process.env.PEXELS_API_KEY='test';process.env.GIPHY_API_KEY='test';
 globalThis.fetch=async input=>{
  const url=String(input);assert.ok(url.startsWith('https://api.pexels.com/')||url.startsWith('https://api.giphy.com/'));
  if(url.includes('giphy'))throw Error('unavailable');
  return new Response(JSON.stringify({photos:[{id:1,src:{large:'https://images.pexels.com/test.jpg',medium:'https://images.pexels.com/preview.jpg'},photographer:'Synthetic',url:'https://www.pexels.com/photo/1'}]}));
 };
 try{const result=await creativeSearch('tree',['image','gif'],0,12);assert.equal(result.items.length,1);assert.equal(result.items[0].provider,'pexels');assert.deepEqual(result.unavailableSources,['giphy']);assert.equal(result.cached,false)}finally{globalThis.fetch=original;if(pexels===undefined)delete process.env.PEXELS_API_KEY;else process.env.PEXELS_API_KEY=pexels;if(giphy===undefined)delete process.env.GIPHY_API_KEY;else process.env.GIPHY_API_KEY=giphy}
});
test('unsafe queries return an explicit empty result without contacting providers',async()=>{const old=global.fetch;global.fetch=async()=>{throw Error('Must not fetch')};try{const result=await creativeSearch('weapon',['image'],0,12);assert.deepEqual(result.items,[]);assert.equal(result.hasMore,false);assert.deepEqual(result.unavailableSources,[])}finally{global.fetch=old}});
test('local Pexels pagination has no duplicates and Giphy stickers use the existing rated sticker endpoint',async()=>{const old=global.fetch,key=process.env.PEXELS_API_KEY,giphy=process.env.GIPHY_API_KEY;process.env.PEXELS_API_KEY='test';process.env.GIPHY_API_KEY='test';const paths:string[]=[];global.fetch=async input=>{const url=new URL(String(input));paths.push(url.pathname);if(url.hostname==='api.giphy.com'){assert.equal(url.searchParams.get('rating'),'g');return Response.json({data:[]})}const page=Number(url.searchParams.get('page'));return Response.json({photos:Array.from({length:15},(_,i)=>({id:(page-1)*15+i,src:{medium:`https://images.pexels.com/${page}-${i}.jpg`},url:'https://pexels.com/photo/qa',photographer:'QA'}))})};try{const a=await creativeSearch('pagination fixture',['image'],0,12),b=await creativeSearch('pagination fixture',['image'],12,12);assert.equal(a.items.length,12);assert.equal(b.items.length,12);assert.ok(a.items.every(item=>!b.items.some(other=>item.providerId===other.providerId)));await creativeSearch('sticker fixture',['sticker'],0,12);assert.ok(paths.includes('/v1/stickers/search'))}finally{global.fetch=old;if(key===undefined)delete process.env.PEXELS_API_KEY;else process.env.PEXELS_API_KEY=key;if(giphy===undefined)delete process.env.GIPHY_API_KEY;else process.env.GIPHY_API_KEY=giphy}});
