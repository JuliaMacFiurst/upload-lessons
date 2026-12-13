import type { Box, CreativeProject } from '../core';
import { domMeasurement } from '../dom-measurement';
import { containRotation } from '../transforms';
import { resolveTextLayout } from '../../../spikes/creative-studio-typography/src/typography';
import { isValidBox, validateTextRegion } from '../../../spikes/creative-studio-typography/src/geometry';
import type { DerivedLayoutResult, Locale, TextRegion, TypographyIntent } from '../../../spikes/creative-studio-typography/src/contracts';
import { browserFontSession, type FontAsset } from './browser-font';
import { digestV1 } from './digest';
import { projectCanonicalSource, sourceTypography, type Diagnostic } from './source';

export type TypographyPolicy = {
  version: 1;
  status: 'experimental' | 'owner-confirmed';
  source: 'canonical';
  intent: TypographyIntent;
  reserveRatio: number;
  wrapping: 'studio' | 'preserve-tokens';
};

export const defaultTypographyPolicy: Readonly<TypographyPolicy> = Object.freeze({
  version: 1, status: 'experimental', source: 'canonical',
  intent: Object.freeze({
    fontFamily: 'Nunito, Arial, sans-serif', fontWeight: 400, minFontPx: 18, maxFontPx: 42,
    lineHeight: 1.24, letterSpacingPx: 0, paddingPx: 8, align: 'start', direction: 'auto',
  }),
  reserveRatio: .15, wrapping: 'studio',
});

export type CapacityConfig = {
  engineVersion: string;
  widthFractions: number[];
};

const defaults: CapacityConfig = {
  engineVersion: 'cvc-studio-dom-v2',
  widthFractions: [.30, .50, .75],
};

export type ExactGeometry = { box: Box; rotation: number; region: TextRegion };

type ProfileInput = {
  widthPx: number;
  heightPx: number;
  region: TextRegion;
  kind: 'width-probe' | 'exact-region';
  id: string;
};

export type CapacityEvidence = {
  fieldId: string;
  pageId: string;
  locale: Locale;
  textDigest: string;
  inputDigest: string;
  typographyDigest: string;
  configurationDigest: string;
  profileId: string;
  kind: ProfileInput['kind'];
  engineVersion: string;
  font?: FontAsset;
  typography: TypographyIntent;
  usefulWidthPx: number;
  fontPx: number;
  availableHeightPx: number;
  requiredHeightPx: number | null;
  flows?: Array<{ id: string; lineCount: number; requiredHeightPx: number; availableHeightPx: number }>;
  lineCount: number | null;
  paddingPx: number;
  reserveRatio: number;
  status: 'fits' | 'overflow' | 'missing-evidence';
  complete: boolean;
  diagnostics: string[];
};

function validPolicy(policy: TypographyPolicy) {
  const { intent } = policy;
  return policy.version === 1 && ['experimental', 'owner-confirmed'].includes(policy.status) &&
    policy.source === 'canonical' && ['studio', 'preserve-tokens'].includes(policy.wrapping) &&
    Number.isFinite(policy.reserveRatio) && policy.reserveRatio >= 0 && policy.reserveRatio <= 1 &&
    typeof intent.fontFamily === 'string' && intent.fontFamily.trim() &&
    Number.isFinite(intent.fontWeight) && intent.fontWeight > 0 &&
    Number.isFinite(intent.minFontPx) && intent.minFontPx >= 1 &&
    Number.isFinite(intent.maxFontPx) && intent.maxFontPx >= intent.minFontPx && intent.maxFontPx <= 8192 &&
    Number.isFinite(intent.lineHeight) && intent.lineHeight > 0 &&
    Number.isFinite(intent.paddingPx) && intent.paddingPx >= 0 &&
    Number.isFinite(intent.letterSpacingPx) && ['start', 'center', 'end'].includes(intent.align) &&
    (intent.direction === undefined || ['auto', 'ltr', 'rtl'].includes(intent.direction)) &&
    (intent.italic === undefined || typeof intent.italic === 'boolean');
}

function rectangle(): TextRegion {
  const box = { x: 0, y: 0, width: 1, height: 1 };
  return { id: 'width-probe', geometry: { kind: 'rect', outline: box, flowBoxes: [{ id: 'probe', order: 0, box }] } };
}

function exactProfile(page: { width: number; height: number }, exact: ExactGeometry): ProfileInput {
  if (!isValidBox(exact.box) || !Number.isFinite(exact.rotation) || !validateTextRegion(exact.region).valid) throw Error('Invalid exact text region');
  const contained = containRotation(exact.box, exact.rotation, page.width, page.height);
  if (!contained || Math.abs(contained.x - exact.box.x) > 1e-8 || Math.abs(contained.y - exact.box.y) > 1e-8) {
    throw Error('Rotated text region exceeds the page');
  }
  return {
    kind: 'exact-region', id: exact.region.id, region: exact.region,
    widthPx: page.width * exact.box.width, heightPx: page.height * exact.box.height,
  };
}

function splitToken(text: string, layout: DerivedLayoutResult) {
  const tokenChar = (char: string) => /[\S\u00a0\u2007\u202f]/u.test(char);
  return layout.lines.some(({endOffset}) =>
    endOffset < text.length && tokenChar(text[endOffset - 1]) && tokenChar(text[endOffset]));
}

function measureProfile(text: string, locale: Locale, profile: ProfileInput, intent: TypographyIntent,
  font: FontAsset, css: string, reserveRatio: number, wrapping: TypographyPolicy['wrapping'], engineVersion: string) {
  const layout = resolveTextLayout(text, locale, profile.region, { ...intent, fontFamily: css }, {
    id: 'library', width: profile.widthPx, height: profile.heightPx,
    requiredFonts: [font.family], devicePixelRatio: 1, engineVersion,
  }, domMeasurement, reserveRatio);
  if (layout.status === 'invalid') return {
    status: 'missing-evidence' as const, complete: false, requiredHeightPx: null, lineCount: null, diagnostics: layout.warnings,
  };
  if (layout.status === 'overflow') return {
    status: 'overflow' as const, complete: true, requiredHeightPx: null, lineCount: null, diagnostics: ['exceeds-probe-bounds'],
  };
  const heightFor = (lines: number) => lines * intent.fontPx! * intent.lineHeight * (1 + reserveRatio) + 2 * intent.paddingPx;
  const flows = profile.region.geometry.flowBoxes.map(flow => {
    const lineCount = layout.lines.filter(line => line.flowBoxId === flow.id).length;
    return { id: flow.id, lineCount, requiredHeightPx: lineCount ? heightFor(lineCount) : 0,
      availableHeightPx: profile.heightPx * flow.box.height };
  });
  const reserveOverflows = flows.some(flow => flow.requiredHeightPx > flow.availableHeightPx + 1e-8);
  const diagnostics = [
    ...(reserveOverflows ? ['insufficient-vertical-reserve'] : []),
    ...(wrapping === 'preserve-tokens' && splitToken(text, layout) ? ['unbreakable-token-would-wrap'] : []),
  ];
  return {
    status: diagnostics.length ? 'overflow' as const : 'fits' as const, complete: true,
    requiredHeightPx: profile.kind === 'width-probe' ? heightFor(layout.lines.length) : null,
    lineCount: layout.lines.length, flows, diagnostics,
  };
}

export async function measureProjectCapacity(project: CreativeProject, options: {
  locales?: Locale[];
  policy?: TypographyPolicy;
  config?: CapacityConfig;
  exact?: { fieldId: string; pageId: string; geometry: ExactGeometry };
} = {}) {
  const snapshot = structuredClone(project);
  const config = structuredClone(options.config ?? defaults);
  const overridePolicy = options.policy && structuredClone(options.policy);
  const exact = options.exact && structuredClone(options.exact);
  const projection = await projectCanonicalSource(snapshot, options.locales);
  if (!config.engineVersion?.trim() || !config.widthFractions.length || config.widthFractions.length > 12 ||
      new Set(config.widthFractions).size !== config.widthFractions.length ||
      config.widthFractions.some(value => !Number.isFinite(value) || value <= 0 || value > 1)) throw Error('Invalid capacity configuration');
  if (overridePolicy && !validPolicy(overridePolicy)) throw Error('Invalid CVC typography policy');
  if (exact && (!projection.pages.some(page => page.pageId === exact.pageId) ||
      !projection.fields.some(field => field.fieldId === exact.fieldId && field.required && field.pageIds.includes(exact.pageId)))) {
    throw Error('Exact capacity target does not belong to a required source field on this page');
  }
  const configurationDigest = await digestV1('measurement-configuration', {
    ...config, allocationVersion: 2, requiredLocales: projection.requiredLocales, exact, browser: navigator.userAgent,
  });
  const fonts = browserFontSession();
  const evidence: CapacityEvidence[] = [];
  const diagnostics: Diagnostic[] = [...projection.diagnostics];
  try {
    for (const page of projection.pages) {
      if (exact && exact.pageId !== page.pageId) continue;
      const profiles: ProfileInput[] = exact ? [exactProfile(page, exact.geometry)] :
        config.widthFractions.map(fraction => ({
          kind: 'width-probe', id: `width-${fraction}`, widthPx: page.width * fraction,
          heightPx: page.height, region: rectangle(),
        }));
      for (const field of projection.fields) {
        if (!field.required || !field.pageIds.includes(page.pageId) || (exact && exact.fieldId !== field.fieldId)) continue;
        for (const locale of projection.requiredLocales) {
          const text = field.values[locale];
          const localLayers = field.layers.filter(layer => layer.pageId === page.pageId);
          if (!overridePolicy && localLayers.length > 1 && locale === projection.requiredLocales[0]) {
            diagnostics.push({ code: 'multiple-text-layers-using-default-typography', severity: 'warning', fieldId: field.fieldId, pageId: page.pageId });
          }
          const authored = sourceTypography(snapshot, field.fieldId, page.pageId, locale) ?? snapshot.typographyDefaults?.[locale];
          const policy = overridePolicy ?? {
            ...defaultTypographyPolicy,
            intent: authored ?? {
              ...defaultTypographyPolicy.intent, fontFamily: locale === 'he' ? 'Varela Round, Arial, sans-serif' : defaultTypographyPolicy.intent.fontFamily,
            },
          };
          if (!validPolicy(policy)) throw Error('Invalid source typography policy');
          const authoredIntent = {...policy.intent};
          delete authoredIntent.color;
          if (!Number.isFinite(authoredIntent.fontPx ?? authoredIntent.maxFontPx)) throw Error('Invalid preferred font size');
          const typographyDigest = await digestV1('typography-policy', { ...policy, intent: authoredIntent });
          const textDigest = await digestV1('text', text);
          const font = text.trim() ? await fonts.resolve(policy.intent, locale, text) : { code: 'missing-locale-text', detail: '' };
          if ('code' in font) diagnostics.push({ code: font.code, severity: 'blocking', fieldId: field.fieldId, pageId: page.pageId, locale, detail: font.detail });
          else if (font.substituted) diagnostics.push({ code: 'font-substitution', severity: 'warning', fieldId: field.fieldId, pageId: page.pageId, locale, detail: font.font.asset.family });
          const preferred = authoredIntent.mode === 'manual' ? authoredIntent.fontPx ?? authoredIntent.maxFontPx : authoredIntent.maxFontPx;
          const sizes = [...new Set([Math.max(preferred, authoredIntent.minFontPx), authoredIntent.minFontPx])];
          const inputDigest = await digestV1('capacity-input', {
            ...projection.digests, configurationDigest, typographyDigest, textDigest,
            pageId: page.pageId, fieldId: field.fieldId, locale, font: 'font' in font ? font.font.asset : font.code,
          });
          const start = evidence.length;
          for (const profile of profiles) {
            const usefulWidthPx = Math.min(...profile.region.geometry.flowBoxes.map(flow =>
              profile.widthPx * flow.box.width - 2 * authoredIntent.paddingPx));
            for (const fontPx of sizes) {
              const typography = { ...authoredIntent, mode: 'manual' as const, fontPx, direction: authoredIntent.direction && authoredIntent.direction !== 'auto' ? authoredIntent.direction : locale === 'he' ? 'rtl' as const : 'ltr' as const };
              const probe = 'font' in font && usefulWidthPx > 0
                ? measureProfile(text, locale, profile, typography, font.font.asset, font.font.css, policy.reserveRatio, policy.wrapping, config.engineVersion)
                : {
                  status: 'missing-evidence' as const, complete: false, requiredHeightPx: null, lineCount: null,
                  diagnostics: ['code' in font ? font.code : 'padding-exhausts-width'],
                };
              evidence.push({
                fieldId: field.fieldId, pageId: page.pageId, locale, textDigest, inputDigest, typographyDigest,
                configurationDigest, profileId: profile.id, kind: profile.kind, engineVersion: config.engineVersion,
                font: 'font' in font ? font.font.asset : undefined, typography, usefulWidthPx, fontPx,
                availableHeightPx: profile.heightPx, paddingPx: typography.paddingPx, reserveRatio: policy.reserveRatio,
                ...probe,
              });
            }
          }
          const rows = evidence.slice(start);
          if (rows.every(row => row.status !== 'fits')) {
            diagnostics.push({ code: rows.some(row => row.complete) ? 'no-tested-capacity' : 'capacity-evidence-missing',
              severity: 'blocking', fieldId: field.fieldId, pageId: page.pageId, locale });
          }
        }
      }
    }
  } finally {
    fonts.close();
  }
  const pages = projection.pages.map(page => ({
    ...page,
    fields: projection.fields.filter(field => field.pageIds.includes(page.pageId)).map(field => {
      const profiles = evidence.filter(row => row.pageId === page.pageId && row.fieldId === field.fieldId);
      const comparison = [...new Set(profiles.map(row => row.profileId))].map(profileId => {
        const rows = profiles.filter(row => row.profileId === profileId);
        return { profileId, minimum: compareLocales(rows.filter(row => row.fontPx === row.typography.minFontPx)),
          preferred: compareLocales(projection.requiredLocales.flatMap(locale => rows.find(row => row.locale === locale) ?? [])) };
      });
      function compareLocales(rows: CapacityEvidence[]) {
        const comparable = rows.length === projection.requiredLocales.length &&
          rows.every(row => row.complete && row.requiredHeightPx !== null);
        const maxHeightPx = comparable ? Math.max(...rows.map(row => row.requiredHeightPx!)) : null;
        return { maxHeightPx, locales: maxHeightPx === null ? [] :
          rows.filter(row => row.requiredHeightPx === maxHeightPx).map(row => row.locale) };
      }
      return { fieldId: field.fieldId, sourceType: field.sourceType, profiles, comparison };
    }),
  }));
  const inputDigest = await digestV1('capacity-report-input', {
    ...projection.digests, configurationDigest,
    inputs: [...new Set(evidence.map(row => row.inputDigest))],
  });
  return { version: 1 as const, inputDigest, projection, pages, diagnostics };
}

export function isCapacityStale(previous: { inputDigest: string }, current: { inputDigest: string }) {
  return previous.inputDigest !== current.inputDigest;
}
