import type { DerivedLayoutResult, LayoutLine, Locale, MeasurementAdapter, RenderProfile, TextRegion, TypographyIntent } from "./contracts.js";
import { orderedFlowBoxes, validateTextRegion } from "./geometry.js";

const directionFor = (locale: Locale) => locale === "he" ? "rtl" as const : "ltr" as const;
const fingerprint = (value: unknown) => `spike-${JSON.stringify(value).split("").reduce((hash, char) => ((hash * 31 + char.charCodeAt(0)) >>> 0), 2166136261).toString(16)}`;

function invalid(locale: Locale, profile: RenderProfile, warnings: string[]): DerivedLayoutResult {
  return { status: "invalid", effectiveFontPx: null, lines: [], remainingText: "", warnings, metadata: { locale, direction: directionFor(locale), profileId: profile.id, profileSize: { width: profile.width, height: profile.height }, engineVersion: profile.engineVersion, inputFingerprint: "invalid" } };
}

function graphemes(text: string, locale: Locale) {
  return Array.from(new Intl.Segmenter(locale, { granularity: "grapheme" }).segment(text), (part) => part.segment);
}

function lineFits(text: string, maxWidth: number, fontPx: number, intent: TypographyIntent, direction: "ltr" | "rtl", measure: MeasurementAdapter) {
  return measure.measure(text, { fontPx, intent, direction }) <= maxWidth + 0.01;
}

function bestEnd(text: string, start: number, maxWidth: number, fontPx: number, intent: TypographyIntent, direction: "ltr" | "rtl", measure: MeasurementAdapter, locale: Locale) {
  const rest = text.slice(start);
  const clusters = graphemes(rest, locale);
  let low = 0; let high = clusters.length;
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    if (lineFits(clusters.slice(0, mid).join(""), maxWidth, fontPx, intent, direction, measure)) low = mid;
    else high = mid - 1;
  }
  if (low === 0) return start;
  return start + clusters.slice(0, low).join("").length;
}

function preferredEnd(text: string, start: number, candidate: number) {
  if (candidate >= text.length) return candidate;
  for (let i = candidate; i > start; i -= 1) if (/\s/u.test(text[i - 1])) return i;
  return candidate;
}

function allocate(text: string, locale: Locale, region: TextRegion, intent: TypographyIntent, profile: RenderProfile, measure: MeasurementAdapter, fontPx: number): { lines: LayoutLine[]; offset: number } {
  const lines: LayoutLine[] = []; let offset = 0; const direction = directionFor(locale);
  for (const flow of orderedFlowBoxes(region.geometry.flowBoxes)) {
    const width = flow.box.width * profile.width - intent.paddingPx * 2;
    const height = flow.box.height * profile.height - intent.paddingPx * 2;
    const maxLines = Math.max(0, Math.floor(height / (fontPx * intent.lineHeight)));
    for (let lineIndex = 0; lineIndex < maxLines && offset < text.length; lineIndex += 1) {
      const candidate = bestEnd(text, offset, width, fontPx, intent, direction, measure, locale);
      if (candidate === offset) return { lines, offset };
      const end = preferredEnd(text, offset, candidate);
      lines.push({ text: text.slice(offset, end), startOffset: offset, endOffset: end, flowBoxId: flow.id, lineIndex });
      offset = end;
    }
  }
  return { lines, offset };
}

export function resolveTextLayout(text: string, locale: Locale, region: TextRegion, intent: TypographyIntent, profile: RenderProfile, measure: MeasurementAdapter): DerivedLayoutResult {
  const geometry = validateTextRegion(region);
  if (!geometry.valid) return invalid(locale, profile, geometry.errors);
  if (!text.length) return invalid(locale, profile, ["Text must not be empty."]);
  if (intent.minFontPx <= 0 || intent.maxFontPx < intent.minFontPx || intent.lineHeight <= 0 || intent.paddingPx < 0) return invalid(locale, profile, ["Typography intent is invalid."]);
  const direction = directionFor(locale);
  const profileWarnings = profile.requiredFonts.filter((font) => !font.trim()).length ? ["Render profile contains an invalid required font."] : [];
  for (let size = Math.floor(intent.maxFontPx); size >= Math.ceil(intent.minFontPx); size -= 1) {
    const result = allocate(text, locale, region, intent, profile, measure, size);
    if (result.offset === text.length) return { status: "fits", effectiveFontPx: size, lines: result.lines, remainingText: "", warnings: profileWarnings, metadata: { locale, direction, profileId: profile.id, profileSize: { width: profile.width, height: profile.height }, engineVersion: profile.engineVersion, inputFingerprint: fingerprint({ text, locale, region, intent, profile }) } };
  }
  const atMinimum = allocate(text, locale, region, intent, profile, measure, Math.ceil(intent.minFontPx));
  return { status: "overflow", effectiveFontPx: Math.ceil(intent.minFontPx), lines: atMinimum.lines, remainingText: text.slice(atMinimum.offset), warnings: [...profileWarnings, "Text does not fit at the configured minimum font size."], metadata: { locale, direction, profileId: profile.id, profileSize: { width: profile.width, height: profile.height }, engineVersion: profile.engineVersion, inputFingerprint: fingerprint({ text, locale, region, intent, profile }) } };
}

export const reconstructText = (result: DerivedLayoutResult) => result.lines.map((line) => line.text).join("") + result.remainingText;
