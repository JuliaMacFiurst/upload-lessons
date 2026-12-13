import test from 'node:test';
import assert from 'node:assert/strict';
import { applyCommand, createProject, dispatch, initialHistory, redo, undo, type Element } from '../lib/creative-studio/core';
import { placementStatus } from '../lib/creative-studio/content-workflow';
import { boundPanel, resizePanel } from '../lib/creative-studio/panel-layout';

function fixture() {
  const project = createProject();
  const page = project.document.pages[0];
  project.assets.image = { name: 'Shared', mime: 'image/png' };
  const layer = (id: string, z: number): Element => ({
    id, z, kind: 'image', assetId: 'image', visible: true, locked: false,
    box: { x: 0.1, y: 0.2, width: 0.3, height: 0.4 }, rotation: 12,
  });
  const text = { ...layer('text', 3), kind: 'text' as const, assetId: undefined, fieldId: 'f',
    typography: { fontFamily: 'Arial', fontWeight: 400, minFontPx: 18, maxFontPx: 32, lineHeight: 1.2, letterSpacingPx: 0, paddingPx: 0, align: 'start' as const },
    region: { id: 'r', geometry: { kind: 'rect' as const, outline: { x: 0, y: 0, width: 1, height: 1 }, flowBoxes: [{ id: 'flow', order: 0, box: { x: 0, y: 0, width: 1, height: 1 } }] } },
  };
  page.elements = [{ ...layer('background', 0), locked: true, role: 'background' }, layer('a', 1), { ...layer('locked', 2), locked: true }, text, layer('b', 4)];
  page.groups = [{ id: 'g1', name: 'One', elementIds: ['a', 'text'] }, { id: 'g2', name: 'Two', elementIds: ['b'] }];
  project.sourceContent.fields = [{ id: 'f', values: { ru: 'Лес', en: 'Forest', he: 'יער' } }];
  return { project, pageId: page.id };
}

test('panel grips preserve the opposite edge and constrain both axes to the viewport', () => {
  const rect = { x: 300, y: 200, width: 360, height: 350 };
  const viewport = { width: 1100, height: 800 };
  assert.deepEqual(resizePanel(rect, 'nw', -50, 100, viewport), { x: 250, y: 300, width: 410, height: 250 });
  assert.deepEqual(resizePanel(rect, 'se', 1000, -1000, viewport), { ...rect, width: 800, height: 160 });
  assert.deepEqual(resizePanel(rect, 'w', 1000, 10, viewport), { ...rect, x: 460, width: 200 });
  assert.deepEqual(boundPanel(rect, { width: 300, height: 250 }), { x: 0, y: 0, width: 300, height: 250 });
});

test('membership changes and direct insertion have independent effects', () => {
  const { project, pageId } = fixture();
  const moved = applyCommand(project, { type: 'AssignLayerGroup', pageId, elementId: 'b', groupId: 'g1' });
  const page = moved.document.pages[0];
  assert.deepEqual(page.elements, project.document.pages[0].elements);
  assert.deepEqual(page.groups?.map(g => g.elementIds), [['a', 'text', 'b']]);
  const detached = applyCommand(moved, { type: 'AssignLayerGroup', pageId, elementId: 'b' });
  const ordered = applyCommand(detached, { type: 'InsertLayer', pageId, elementId: 'b', targetId: 'a', side: 'after' });
  assert.deepEqual(ordered.document.pages[0].groups, detached.document.pages[0].groups);
  assert.deepEqual([...ordered.document.pages[0].elements].sort((a, b) => b.z - a.z).map(e => e.id), ['text', 'locked', 'a', 'b', 'background']);
});

test('bulk deletion is atomic, protects locked/background, restores source and keeps shared assets', () => {
  const { project, pageId } = fixture();
  for (const id of ['locked', 'background', 'missing']) {
    assert.throws(() => applyCommand(project, { type: 'RemoveLayers', pageId, elementIds: ['text', id] }));
  }
  const removed = dispatch(initialHistory(project), { type: 'RemoveLayers', pageId, elementIds: ['a', 'text'] });
  assert.deepEqual(removed.present.assets, project.assets);
  assert.deepEqual(removed.present.sourceContent, project.sourceContent);
  assert.equal(placementStatus(removed.present, project.sourceContent.fields[0]), 'unplaced');
  assert.deepEqual(removed.present.document.pages[0].groups?.map(g => g.id), ['g2']);
  assert.deepEqual(undo(removed).present, project);
  assert.deepEqual(redo(undo(removed)).present, removed.present);
});
