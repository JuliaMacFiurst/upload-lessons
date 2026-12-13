import test from 'node:test';
import assert from 'node:assert/strict';
import { applyCommand, createProject, dispatch, initialHistory, isLayerVisible, redo, typographyFor, undo, validateProject, type CreativeProject, type Element } from '../lib/creative-studio/core';
import { typographyChanges } from '../lib/creative-studio/multilingual-typography';
import { dynamicPage } from '../lib/creative-studio/publication-plan';
import { visibleAnimation } from '../lib/creative-studio/owner-workflow';
import { projectPackage, readProjectPackage } from '../lib/creative-studio/project-package';
import { resolveTextLayout } from '../spikes/creative-studio-typography/src/typography';

const intent = { fontFamily: 'Varela Round, Arial, sans-serif', fontWeight: 400, minFontPx: 18, maxFontPx: 60,
  lineHeight: 1.2, letterSpacingPx: 0, paddingPx: 2, align: 'start' as const };
function fixture() {
  const project = createProject();
  const page = project.document.pages[0];
  const element: Element = {
    id: 'text', kind: 'text', fieldId: 'source', typography: { ...intent, fontFamily: 'Arial, sans-serif' },
    localeTypography: { he: { ...intent, direction: 'rtl', color: '#abcdef', mode: 'manual', fontPx: 30 } },
    visible: true, locked: false, rotation: 0, z: 0, box: { x: 0, y: 0, width: .5, height: .2 },
    region: { id: 'region', geometry: { kind: 'rect', outline: { x: 0, y: 0, width: 1, height: 1 },
      flowBoxes: [{ id: 'flow', order: 0, box: { x: 0, y: 0, width: 1, height: 1 } }] } },
  };
  project.sourceContent.fields = [{ id: 'source', values: { ru: 'Лес', en: 'A forest with many very tall trees', he: 'יער' } }];
  page.elements = [element];
  page.groups = [{ id: 'group', name: 'Group', elementIds: ['text'] }];
  return { project, page, element, targets: [{ element, pageId: page.id }] };
}
const measure = { measure: (text: string, context: {fontPx:number}) => text.length * context.fontPx * .6 };

test('synchronization applies only the requested properties and falls back per language in one history step', () => {
  const { project, targets, element } = fixture();
  const { commands, fallbacks } = typographyChanges(targets, 'en', true, { fontFamily: intent.fontFamily, letterSpacingPx: 1 });
  assert.deepEqual(fallbacks, ['ru']);
  const history = dispatch(initialHistory(project), { type: 'Batch', commands });
  const changed = history.present.document.pages[0].elements[0];
  assert.equal(typographyFor(changed, 'ru').fontFamily, 'Arial, sans-serif');
  assert.equal(typographyFor(changed, 'he').fontFamily, intent.fontFamily);
  assert.equal(typographyFor(changed, 'he').direction, 'rtl');
  assert.equal(typographyFor(changed, 'he').color, '#abcdef');
  assert.equal(typographyFor(changed, 'he').fontPx, 30);
  assert.deepEqual(changed.box, element.box);
  assert.deepEqual(history.present.sourceContent, project.sourceContent);
  assert.deepEqual(undo(history).present, project);
  assert.deepEqual(redo(undo(history)).present, history.present);
});

test('copying style clears optional overrides, preserves RTL and skips locked layers; independent mode updates active language only', () => {
  const { project, targets, element, page } = fixture();
  const locked = { ...element, id: 'locked', locked: true };
  const { commands } = typographyChanges([...targets, { element: locked, pageId: page.id }], 'ru', true);
  const changed = applyCommand(project, { type: 'Batch', commands }).document.pages[0].elements[0];
  assert.equal(typographyFor(changed, 'he').color, undefined);
  assert.equal(typographyFor(changed, 'he').mode, undefined);
  assert.equal(typographyFor(changed, 'he').direction, 'rtl');
  const manual = typographyChanges(targets, 'he', false, { mode: 'manual', fontPx: 42, color: '#ff0022' });
  assert.deepEqual(manual.commands.map(command => command.locale), ['he']);
  const shared = typographyChanges(targets, 'he', true, { mode: 'manual', fontPx: 42, italic: true });
  assert.equal(shared.commands.length, 3);
  assert.ok(shared.commands.every(command => command.typography.fontPx === 42));
});

test('shared Auto Fit intent still produces different sizes for different text', () => {
  const { project, element, targets } = fixture();
  const { commands } = typographyChanges(targets, 'ru', true, { mode: 'auto', maxFontPx: 58 });
  const changed = applyCommand(project, { type: 'Batch', commands }).document.pages[0].elements[0];
  const sizes = (['ru','en'] as const).map(locale => resolveTextLayout(project.sourceContent.fields[0].values[locale], locale,
    element.region!, typographyFor(changed, locale), { id: 'library', width: 200, height: 75, devicePixelRatio: 1, engineVersion: 'qa', requiredFonts: [] }, measure).effectiveFontPx);
  assert.ok(sizes[0]! > sizes[1]!);
});

test('hidden group keeps child flags, disappears from animation and public plan, and survives an archive', async () => {
  const { project, element, page } = fixture();
  project.assets.motion = { name: 'Motion', mime: 'image/gif', mediaType: 'gif' };
  const motion: Element = { id: 'motion', kind: 'image', assetId: 'motion', box: element.box, rotation: 0, z: 1, locked: false, visible: true };
  page.elements.push(motion);
  page.groups![0].elementIds.push(motion.id);
  assert.ok(isLayerVisible(page, element));
  assert.ok(visibleAnimation(project, [page]));
  const history = dispatch(initialHistory(project), { type: 'ToggleGroupVisibility', pageId: page.id, groupId: 'group' });
  const hidden = history.present;
  assert.deepEqual(hidden.document.pages[0].elements, project.document.pages[0].elements);
  assert.equal(visibleAnimation(hidden, hidden.document.pages), false);
  assert.deepEqual(dynamicPage(hidden, hidden.document.pages[0], measure)?.texts, []);
  assert.deepEqual(undo(history).present, project);
  const originalGif = Buffer.from('R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==', 'base64');
  const archive = await projectPackage(hidden, async () => new Blob([originalGif], {type:'image/gif'}));
  const { project: restored } = await readProjectPackage(await archive.arrayBuffer(), 'restored');
  assert.equal(restored.document.pages[0].groups?.[0].visible, false);
  assert.deepEqual(restored.document.pages[0].elements.map(e => e.visible), [true, true]);
  assert.deepEqual(validateProject(restored as CreativeProject), []);
});
