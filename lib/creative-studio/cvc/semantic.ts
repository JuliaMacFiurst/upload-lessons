import type { Locale } from '../../../spikes/creative-studio-typography/src/contracts';

type Provenance = 'source-fact' | 'model-proposal' | 'owner-confirmed';
export type SemanticEntry = { provenance: Provenance } & (
  | { kind: 'role'; fieldId: string; role: string }
  | { kind: 'group'; fieldIds: string[]; keepTogether: boolean }
  | { kind: 'heading'; fieldId: string; relatedFieldIds: string[] }
  | { kind: 'reading-order'; pageId: string; fieldIds: string[]; locale: Locale }
  | { kind: 'illustration'; pageId: string; visualId: string; relatedFieldIds: string[]; required: boolean }
  | { kind: 'entity'; visualId: string; entityId: string }
  | { kind: 'transition'; pageId: string; entityId: string; from: string; to: string }
  | { kind: 'visibility'; fieldId: string; locales: Locale[] }
  | { kind: 'required'; fieldId: string; required: boolean; reason: string }
);

export type CvcFoundation = { version: 1; semantics: SemanticEntry[] };
export const cvcLocales = ['ru', 'en', 'he'] as const;
export const isCvcLocale = (value: unknown): value is Locale => cvcLocales.some(locale => locale === value);

export function validCvcFoundation(value: unknown): value is CvcFoundation {
  if (!value || typeof value !== 'object') return false;
  const foundation = value as CvcFoundation;
  if (foundation.version !== 1 || !Array.isArray(foundation.semantics) || foundation.semantics.length > 500 ||
      Object.keys(foundation).some(key => !['version', 'semantics'].includes(key))) return false;
  const string = (item: unknown) => typeof item === 'string' && item.trim().length > 0 && item.length <= 1000;
  const strings = (items: unknown) => Array.isArray(items) && items.length <= 100 && items.every(string);
  return foundation.semantics.every(entry => {
    if (!entry || typeof entry !== 'object' || !['source-fact', 'model-proposal', 'owner-confirmed'].includes(entry.provenance)) return false;
    const schema: Record<string, Record<string, (item: never) => boolean>> = {
      role: { fieldId: string, role: string },
      group: { fieldIds: strings, keepTogether: item => typeof item === 'boolean' },
      heading: { fieldId: string, relatedFieldIds: strings },
      'reading-order': { pageId: string, fieldIds: strings, locale: isCvcLocale },
      illustration: { pageId: string, visualId: string, relatedFieldIds: strings, required: item => typeof item === 'boolean' },
      entity: { visualId: string, entityId: string },
      transition: { pageId: string, entityId: string, from: string, to: string },
      visibility: { fieldId: string, locales: items => Array.isArray(items) && (items as unknown[]).length <= 3 && (items as unknown[]).every(isCvcLocale) },
      required: { fieldId: string, required: item => typeof item === 'boolean', reason: string },
    };
    if (!Object.hasOwn(schema, entry.kind)) return false;
    const validators = schema[entry.kind];
    return Object.keys(entry).length === Object.keys(validators).length + 2 &&
      Object.entries(validators).every(([key, validate]) => Object.hasOwn(entry, key) && validate((entry as unknown as Record<string, never>)[key]));
  });
}
