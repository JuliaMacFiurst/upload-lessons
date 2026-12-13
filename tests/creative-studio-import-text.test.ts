import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { parseTextImport } from '../lib/creative-studio/import-text';

test('imports linked translations without modifying their text',()=>{
 const items=parseTextImport(JSON.stringify({items:[{type:'title',ru:'Привет',en:'Hello',he:'שלום'}]}));
 assert.deepEqual(items[0].values,{ru:'Привет',en:'Hello',he:'שלום'});
});
test('rejects malformed input, missing translations and unknown fields',()=>{
 for(const input of ['{',JSON.stringify({items:[{type:'body',ru:'да',en:'yes'}]}),JSON.stringify({items:[{type:'body',ru:'да',en:'yes',he:'כן',extra:true}]})]) assert.throws(()=>parseTextImport(input));
});
