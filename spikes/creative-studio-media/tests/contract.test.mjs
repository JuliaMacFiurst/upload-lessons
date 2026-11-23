import test from 'node:test'; import assert from 'node:assert/strict';
import { createSearchController, normalizePage, normalizeResult } from '../contract.mjs';
import { fixtureSearch, items } from '../fixture.mjs';
import { createTransport } from '../transport.mjs';
test('normalizes public response without inventing rights', () => { const result = normalizeResult(items[0]); assert.equal(result.rights.verificationStatus, 'unknown'); assert.equal(result.width, 160); });
test('rejects invalid, unsafe and unsupported results', () => { assert.equal(normalizeResult({ ...items[0], media_url: 'file:///private' }), null); assert.equal(normalizeResult({ ...items[0], type: 'svg' }), null); assert.equal(normalizeResult({ ...items[0], nsfw: true }), null); });
test('dedupes and filters response', () => { assert.equal(normalizePage({ items: [items[0], items[0], items[1]], hasMore: false }, 'image').items.length, 1); });
test('paginates fixture', async () => { const first = await fixtureSearch({ query: '', offset: 0, signal: new AbortController().signal }); assert.equal(first.hasMore, true); assert.equal(first.items.length, 2); });
test('cancels stale search', async () => { const controller = createSearchController(fixtureSearch); const stale = controller.run('old', 'all'); const fresh = controller.run('new', 'all'); await assert.rejects(stale, { name: 'AbortError' }); assert.equal((await fresh).items.length, 2); });
test('live transport calls only the authenticated same-origin admin route', async () => {
  const original = globalThis.fetch; let request;
  globalThis.fetch = async (url, init) => { request = { url, init }; return new Response(JSON.stringify({ items, hasMore: false })); };
  try { await createTransport('live')({ query: 'cat', tab: 'video', offset: 0, lang: 'he', signal: new AbortController().signal });
    assert.equal(request.url, '/api/admin/creative-media-search'); assert.equal(request.init.credentials, 'same-origin');
    assert.deepEqual(JSON.parse(request.init.body).types, ['mp4', 'webm']);
  } finally { globalThis.fetch = original; }
});
