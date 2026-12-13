import { authoredTypography, isLayerVisible, resolveText, validateProject, type CreativeProject, type SourceField } from '../core';
import { fieldPlacement } from '../content-workflow';
import { digestV1 } from './digest';
import { cvcLocales, type SemanticEntry } from './semantic';
import type { Locale } from '../../../spikes/creative-studio-typography/src/contracts';

export type Diagnostic = {
  code: string;
  severity: 'warning' | 'blocking';
  fieldId?: string;
  pageId?: string;
  layerId?: string;
  locale?: Locale;
  detail?: string;
};

export class InvalidCvcSource extends Error {
  constructor(readonly diagnostics: Diagnostic[]) {
    super('Invalid CVC source');
  }
}

function freeze<T>(value: T): T {
  if (value && typeof value === 'object') {
    for (const child of Object.values(value)) freeze(child);
    Object.freeze(value);
  }
  return value;
}

function inspectSemantics(entries: SemanticEntry[], project: CreativeProject): Diagnostic[] {
  const fields = new Set(project.sourceContent.fields.map(field => field.id));
  const pages = new Set(project.document.pages.map(page => page.id));
  const visuals = new Set(entries.flatMap(entry => entry.kind === 'illustration' ? [entry.visualId] : []));
  const entities = new Set(entries.flatMap(entry => entry.kind === 'entity' ? [entry.entityId] : []));
  const issues: Diagnostic[] = [];
  for (const entry of entries) {
    const ids = [
      ...('fieldId' in entry ? [entry.fieldId] : []),
      ...('fieldIds' in entry ? entry.fieldIds : []),
      ...('relatedFieldIds' in entry ? entry.relatedFieldIds : []),
    ];
    const bad = ids.filter(id => !fields.has(id));
    if ('pageId' in entry && !pages.has(entry.pageId)) bad.push(entry.pageId);
    if (entry.kind === 'entity' && !visuals.has(entry.visualId)) bad.push(entry.visualId);
    if (entry.kind === 'transition' && !entities.has(entry.entityId)) bad.push(entry.entityId);
    for (const detail of bad) issues.push({ code: 'unknown-semantic-reference', severity: 'blocking', detail });
  }
  return issues;
}

export async function projectCanonicalSource(project: CreativeProject, locales: readonly Locale[] = cvcLocales) {
  const diagnostics: Diagnostic[] = [];
  const rawFields = project?.sourceContent?.fields;
  for (const field of Array.isArray(rawFields) ? rawFields : []) {
    for (const locale of cvcLocales) {
      if (typeof field?.values?.[locale] !== 'string' || !field.values[locale].trim()) {
        diagnostics.push({ code: 'missing-locale-text', severity: locales.includes(locale) ? 'blocking' : 'warning', fieldId: field?.id, locale });
      }
    }
  }
  let errors: string[];
  try {
    errors = validateProject(project);
  } catch {
    errors = ['Invalid project schema'];
  }
  if (!locales.length || new Set(locales).size !== locales.length || locales.some(locale => !cvcLocales.includes(locale))) errors.push('Invalid required locales');
  if (errors.length) throw new InvalidCvcSource([...diagnostics, ...errors.map(detail => ({
    code: 'invalid-project', severity: 'blocking' as const, detail,
  }))]);
  const requiredLocales = cvcLocales.filter(locale => locales.includes(locale));
  const pages = project.document.pages.map(({ id, width, height }) => ({ pageId: id, width, height }));
  const layers = new Map<string, Array<{
    pageId: string;
    layerId: string;
    visible: boolean;
    effectiveDifferences: Partial<SourceField['values']>;
  }>>();
  for (const page of project.document.pages) {
    for (const element of page.elements) {
      if (element.kind !== 'text' || !element.fieldId) continue;
      const field = project.sourceContent.fields.find(item => item.id === element.fieldId)!;
      const effectiveDifferences: Partial<SourceField['values']> = {};
      const visible = isLayerVisible(page, element);
      if (!visible) diagnostics.push({ code: 'hidden-layer', severity: 'warning', fieldId: field.id, layerId: element.id, pageId: page.id });
      for (const locale of cvcLocales) {
        const effective = resolveText(project, element, locale);
        if (effective === field.values[locale]) continue;
        effectiveDifferences[locale] = effective;
        diagnostics.push({ code: 'effective-text-differs', severity: 'warning', fieldId: field.id, locale, layerId: element.id, pageId: page.id });
      }
      const refs = layers.get(field.id) ?? [];
      refs.push({ pageId: page.id, layerId: element.id, visible, effectiveDifferences });
      layers.set(field.id, refs);
    }
  }
  const semantics = structuredClone(project.cvcFoundation?.semantics ?? []);
  diagnostics.push(...inspectSemantics(semantics, project));
  const requirements = semantics.filter((entry): entry is Extract<SemanticEntry, { kind: 'required' }> =>
    entry.kind === 'required' && entry.provenance === 'owner-confirmed');
  const fields = project.sourceContent.fields.map(field => {
    const matching = requirements.filter(entry => entry.fieldId === field.id);
    const decisions = new Set(matching.map(entry => entry.required));
    const required = decisions.has(true) || (decisions.size === 0 && !field.removed);
    const refs = layers.get(field.id) ?? [];
    const {pageIds, misplaced, invisible} = fieldPlacement(project, field);
    if (decisions.size > 1) diagnostics.push({ code: 'conflicting-owner-decisions', severity: 'blocking', fieldId: field.id });
    if (field.removed) diagnostics.push({ code: 'removed-field', severity: required ? 'blocking' : 'warning', fieldId: field.id });
    if (field.skipped) diagnostics.push({ code: 'skipped-field', severity: 'warning', fieldId: field.id });
    if (!required && matching.length) diagnostics.push({ code: 'owner-excluded-field', severity: 'warning', fieldId: field.id, detail: matching.map(entry => entry.reason).join('; ') });
    if (!pageIds.length) diagnostics.push({ code: 'unknown-field-page', severity: 'blocking', fieldId: field.id });
    for (const {page, element} of misplaced) {
      diagnostics.push({ code: 'layer-on-other-page', severity: required ? 'blocking' : 'warning', fieldId: field.id, pageId: page.id, layerId: element.id });
    }
    for (const {page, element} of invisible) {
      diagnostics.push({ code: 'placement-invisible', severity: required ? 'blocking' : 'warning', fieldId: field.id, pageId: page.id, layerId: element.id });
    }
    return {
      fieldId: field.id,
      sourceType: field.textType,
      sourcePageNumber: field.pageNumber,
      importIndex: field.importIndex,
      values: { ...field.values },
      skipped: field.skipped,
      removed: field.removed,
      required,
      pageIds,
      layers: refs,
    };
  });
  for (const issue of diagnostics) {
    if (issue.code === 'missing-locale-text' && issue.severity === 'blocking' &&
        fields.some(field => field.fieldId === issue.fieldId && !field.required)) issue.severity = 'warning';
  }
  const [canonical, geometry, semantic] = await Promise.all([
    digestV1('canonical-source', { projectId: project.id, source: project.sourceContent }),
    digestV1('page-geometry', { pages, assignments: fields.map(({fieldId, pageIds}) => ({fieldId, pageIds})) }),
    digestV1('semantic-requirements', semantics),
  ]);
  return freeze({
    version: 1 as const, projectId: project.id, requiredLocales, pages, fields, semantics,
    measurementSource: 'canonical' as const, diagnostics, digests: { canonical, geometry, semantic },
  });
}

export type CanonicalProjection = Awaited<ReturnType<typeof projectCanonicalSource>>;

export function sourceTypography(project: CreativeProject, fieldId: string, pageId: string, locale: Locale) {
  const page = project.document.pages.find(item => item.id === pageId);
  const match = page?.elements.filter(element => element.kind === 'text' && element.fieldId === fieldId) ?? [];
  return match.length === 1 ? authoredTypography(match[0], locale) : undefined;
}
