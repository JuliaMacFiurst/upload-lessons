import { fontCoverage } from '../font-coverage';
import { fontFamilyName, resolveFont, studioFonts } from '../fonts';
import type { Locale, TypographyIntent } from '../../../spikes/creative-studio-typography/src/contracts';
import { sha256 } from './digest';

export type FontAsset = { family: string; file: string; sha256: string };
type LoadedFont = { asset: FontAsset; css: string; face: FontFace };
type FontResult = { font: LoadedFont; substituted: boolean } | { code: string; detail: string };

export function browserFontSession() {
  const pending = new Map<string, Promise<LoadedFont>>();
  const registered: FontFace[] = [];

  async function resolve(intent: TypographyIntent, locale: Locale, text: string): Promise<FontResult> {
    const resolution = resolveFont(intent.fontFamily, locale, text);
    const family = fontFamilyName(resolution.family);
    const declared = studioFonts.find(font => font.family === family);
    const coverage = fontCoverage[family];
    const uncovered = [...text].find(char => {
      const code = char.codePointAt(0)!;
      return !/[\t\n\r\u200e\u200f\u202a-\u202e\u2066-\u2069]/u.test(char) &&
        !coverage?.ranges.some(([start, end]) => code >= start && code <= end);
    });
    if (uncovered !== undefined || resolution.missing) return { code: 'glyph-coverage-unverified', detail: `${family}: ${uncovered ?? ''}` };
    const fileIndex = family === 'Amatic SC' && intent.fontWeight === 700 ? 1 : 0;
    const path = coverage?.files[fileIndex];
    if (!path?.startsWith('assets/fonts/') || !declared || !declared.weights.some(weight => weight === intent.fontWeight) || intent.italic) {
      return { code: 'font-asset-unverified', detail: `${family}, weight ${intent.fontWeight}, ${intent.italic ? 'italic' : 'normal'}` };
    }
    const file = path.split('/').at(-1)!;
    const expected = coverage.sha256[fileIndex];
    // Load the verified bytes under an isolated name so a system face with the same family cannot satisfy the probe.
    const css = `cvc-${expected}-${intent.fontWeight}`;
    if (!pending.has(css)) pending.set(css, (async () => {
      const response = await fetch(`/api/admin/recipe-fonts/${file}`);
      if (!response.ok) throw Error(`Font HTTP ${response.status}`);
      const bytes = await response.arrayBuffer();
      const actual = await sha256(bytes);
      if (actual !== expected) throw Error('Font bytes differ from Studio coverage manifest');
      const face = await new FontFace(css, bytes, { weight: String(intent.fontWeight), style: 'normal' }).load();
      document.fonts.add(face);
      registered.push(face);
      return { asset: { family, file, sha256: actual }, css, face };
    })());
    try {
      return { font: await pending.get(css)!, substituted: resolution.substituted };
    } catch (error) {
      return { code: 'font-load-unverified', detail: error instanceof Error ? error.message : String(error) };
    }
  }

  return { resolve, close: () => registered.forEach(face => document.fonts.delete(face)) };
}
