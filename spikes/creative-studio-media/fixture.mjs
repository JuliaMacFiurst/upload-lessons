export const items = [
  { provider: 'pexels', providerId: 'local-image', type: 'image', media_url: 'https://fixture.invalid/image.png', preview_url: 'https://fixture.invalid/image.png', width: 160, height: 120, author: 'Local fixture', nsfw: false },
  { provider: 'giphy', providerId: 'local-gif', type: 'gif', media_url: 'https://fixture.invalid/animation.gif', preview_url: 'https://fixture.invalid/animation.gif', width: 160, height: 120, nsfw: false },
  { provider: 'pexels', providerId: 'local-video', type: 'mp4', media_url: 'https://fixture.invalid/video.mp4', preview_url: 'https://fixture.invalid/poster.png', duration: 4, width: 160, height: 120, nsfw: false },
  { provider: 'laplapla', providerId: 'local-sticker', type: 'sticker', media_url: 'https://fixture.invalid/sticker.png', preview_url: 'https://fixture.invalid/sticker.png', width: 160, height: 120, nsfw: false },
];
export async function fixtureSearch({ query, offset, signal }) {
  await new Promise((resolve, reject) => { const timer = setTimeout(resolve, 60); signal.addEventListener('abort', () => { clearTimeout(timer); reject(new DOMException('Superseded', 'AbortError')); }, { once: true }); });
  if (query === 'error') throw new Error('Fixture search failed');
  const filtered = query === 'empty' ? [] : items;
  return { items: filtered.slice(offset, offset + 2), hasMore: offset + 2 < filtered.length, query, cached: false };
}
