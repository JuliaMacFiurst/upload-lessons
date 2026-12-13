import type { Locale, TypographyIntent } from '../../spikes/creative-studio-typography/src/contracts';
import { authoredTypography, type Element } from './core';
import { studioFonts, supportsLocale } from './fonts';

export const textLocales = ['ru', 'en', 'he'] as const;
export type TypographyTarget = { pageId: string; element: Element };

export function typographyDelta(before: TypographyIntent, after: TypographyIntent): Partial<TypographyIntent> {
  return Object.fromEntries(
    (Object.keys(after) as (keyof TypographyIntent)[]).filter(key => before[key] !== after[key]).map(key => [key, after[key]])
  );
}

export function typographyChanges(
  targets: TypographyTarget[], language: Locale, synchronize: boolean,
  patch?: Partial<TypographyIntent>,
) {
  const fallbacks = new Set<Locale>();
  if (patch && !Object.keys(patch).length) return { commands: [], fallbacks: [] };
  const commands = targets.flatMap(({ pageId, element }) => {
    if (element.locked || element.kind !== 'text' || !element.typography) return [];
    const source = authoredTypography(element, language);
    const affected = synchronize ? textLocales : [language];
    return affected.flatMap(locale => {
      const previous = authoredTypography(element, locale);
      const change = patch ? { ...patch } : {
        ...source, mode: source.mode, fontPx: source.fontPx, color: source.color, italic: source.italic,
      };
      const isStyleCopy = !patch;
      if (isStyleCopy) delete change.direction;
      if (locale !== language) delete change.direction;
      if (change.mode === 'manual' && change.fontPx === undefined) change.fontPx = source.maxFontPx;
      // Maintain valid Auto Fit bounds when older projects have custom minima.
      if (change.maxFontPx !== undefined && change.maxFontPx < (change.minFontPx ?? previous.minFontPx)) {
        change.maxFontPx = change.minFontPx ?? previous.minFontPx;
      }
      const typography = { ...previous, ...change };
      if (!element.styleInheritance && change.fontFamily !== undefined && !supportsLocale(typography.fontFamily, locale)) {
        fallbacks.add(locale);
      }
      const font = studioFonts.find(item => item.css === typography.fontFamily);
      if (font && (change.fontWeight !== undefined || change.italic !== undefined)) {
        if (change.italic !== undefined && !font.italic) typography.italic = false;
        if (change.fontWeight !== undefined && !font.weights.some(weight => weight === typography.fontWeight)) {
          typography.fontWeight = font.weights.reduce((best, weight) =>
            Math.abs(weight - typography.fontWeight) < Math.abs(best - typography.fontWeight) ? weight : best, font.weights[0]);
        }
      }
      if (!patch && !Object.keys(typographyDelta(previous, typography)).length) return [];
      if (patch?.direction !== undefined && Object.keys(patch).length === 1 && locale !== language) return [];
      return [{ type: 'UpdateTypography' as const, pageId, elementId: element.id, locale, typography,forceProperties:patch?Object.keys(patch) as (keyof TypographyIntent)[]:undefined }];
    });
  });
  return { commands, fallbacks: [...fallbacks] };
}
