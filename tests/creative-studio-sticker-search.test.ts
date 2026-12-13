import test from 'node:test';
import assert from 'node:assert/strict';
import {createClient} from '@supabase/supabase-js';
import {searchStickerAssets} from '../lib/server/sticker-assets';

test('catalogue searches indexed tags before limit, deduplicates and excludes source sheets (real SDK, isolated fetch)',async()=>{
 const requests:URL[]=[];
 const client=createClient('https://isolated.supabase.co','qa-key',{auth:{persistSession:false,autoRefreshToken:false},global:{fetch:async input=>{const url=new URL(String(input));requests.push(url);const rows=url.searchParams.has('tags')?[{id:'older',title:'Older asset',storage_path:'stickers/older.webp',tags:['tree'],updated_at:'2020-01-01'},{id:'same',storage_path:'stickers/same.webp',updated_at:'2026-01-01'}]:[{id:'same',storage_path:'stickers/same.webp',updated_at:'2026-01-01'},{id:'source',storage_path:'stickers/source.webp',updated_at:'2026-02-01'}];return Response.json(rows)}}});
 const rows=await searchStickerAssets(client,'tree',200);assert.deepEqual(rows.map(row=>row.id),['same','older']);assert.equal(requests.length,2);assert.equal(requests[1].searchParams.get('tags'),'ov.{tree}');assert.ok(requests.every(url=>url.searchParams.get('limit')==='200'));
});
test('catalogue rejects filter syntax injection and preserves ordinary browse behaviour',async()=>{
 const requests:URL[]=[];const client=createClient('https://isolated.supabase.co','qa-key',{auth:{persistSession:false,autoRefreshToken:false},global:{fetch:async input=>{requests.push(new URL(String(input)));return Response.json([])}}});
 await searchStickerAssets(client,'tree),id.neq.null',80);assert.ok(!requests[0].searchParams.get('or')?.includes('),id.neq.null'));requests.length=0;await searchStickerAssets(client,'',80);assert.equal(requests.length,1);assert.equal(requests[0].searchParams.has('tags'),false);
});
