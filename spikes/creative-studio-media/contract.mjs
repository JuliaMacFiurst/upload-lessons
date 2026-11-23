export const TABS = ['all', 'image', 'gif', 'video', 'sticker', 'upload'];
const TYPES = new Set(['image', 'gif', 'mp4', 'webm', 'sticker']);
const PROVIDERS = new Set(['giphy', 'reddit', 'imgflip', 'pixabay', 'pexels', 'laplapla']);

export function normalizeResult(raw) {
  if (!raw || typeof raw !== 'object' || !PROVIDERS.has(raw.provider) || !TYPES.has(raw.type)) return null;
  if (typeof raw.providerId !== 'string' || !raw.providerId || raw.nsfw !== false) return null;
  const sourceUrl = safeUrl(raw.media_url);
  const previewUrl = safeUrl(raw.preview_url);
  if (!sourceUrl || !previewUrl) return null;
  const mediaType = raw.type === 'mp4' || raw.type === 'webm' ? 'video' : raw.type;
  return {
    provider: raw.provider, providerId: raw.providerId, mediaType, sourceUrl, previewUrl,
    width: positive(raw.width), height: positive(raw.height), duration: positive(raw.duration),
    mimeType: ({ image: undefined, gif: 'image/gif', mp4: 'video/mp4', webm: 'video/webm', sticker: undefined })[raw.type],
    attribution: { author: typeof raw.author === 'string' ? raw.author : undefined, sourcePage: safeUrl(raw.source_url), provider: raw.provider },
    rights: { verificationStatus: 'unknown' },
    exportCompatibility: mediaType === 'video' ? 'static-export-blocked' : 'unverified',
  };
}
function positive(value) { const number = Number(value); return Number.isFinite(number) && number > 0 ? number : undefined; }
function safeUrl(value) { try { const url = new URL(value); return url.protocol === 'https:' ? url.href : undefined; } catch { return undefined; } }
export function normalizePage(response, tab = 'all') {
  if (!response || !Array.isArray(response.items) || typeof response.hasMore !== 'boolean') throw new Error('Invalid search response');
  const seen = new Set();
  const items = response.items.map(normalizeResult).filter(Boolean).filter(item => tab === 'all' || item.mediaType === tab).filter(item => { const key = `${item.provider}:${item.providerId}`; if (seen.has(key)) return false; seen.add(key); return true; });
  return { items, hasMore: response.hasMore };
}
export function createSearchController(search) {
  let controller;
  return { async run(query, tab, offset = 0) { controller?.abort(); controller = new AbortController(); const current = controller; const result = await search({ query, tab, offset, signal: current.signal }); if (current.signal.aborted) throw new DOMException('Superseded', 'AbortError'); return normalizePage(result, tab); }, cancel() { controller?.abort(); } };
}
