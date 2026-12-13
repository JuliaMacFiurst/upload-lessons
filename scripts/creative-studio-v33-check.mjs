import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createProject, applyCommand } from '../lib/creative-studio/core.ts';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const out = resolve('.pilot-reports/creative-studio-v33');
await mkdir(out, { recursive: true });
const browser = await chromium.launch({
  headless: true, executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
});
const page = await browser.newPage({ viewport: { width: 1500, height: 1000 } });
const report = [];
const errors = [];
page.on('pageerror', error => errors.push(error.message));
const pass = name => { report.push({ name, status: 'PASS' }); console.log('PASS', name); };
async function menu(name) {
  const item = page.locator('.menu').filter({ has: page.locator('summary').filter({ hasText: new RegExp(`^${name}$`) }) });
  if (!await item.evaluate(node => node.open)) await item.locator('summary').click();
  return item;
}
const action = async (section, name) => (await menu(section)).getByRole('button', { name, exact: true }).click();
const undo = () => page.locator('.toolbar').getByRole('button', { name: 'Отменить', exact: true }).click();
const redo = () => page.locator('.toolbar').getByRole('button', { name: 'Повторить', exact: true }).click();
async function dragBy(target, dx, dy) {
  const box = await target.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + dx, box.y + box.height / 2 + dy, { steps: 12 });
  await page.mouse.up();
}
const panel = id => page.locator(`[data-panel-id=${id}]`);
const rect = async id => Object.fromEntries(Object.entries(await panel(id).boundingBox()).map(([key, value]) => [key, Math.round(value)]));
const row = id => page.locator(`[data-layer=${id}]`);
const group = name => page.locator('[data-group]').filter({ has: page.getByRole('button', { name, exact: true }) });
const order = () => page.locator('[data-layer] small').allTextContents();
const zOf = id => row(id).locator('small').textContent();
const snap = name => page.screenshot({ path: resolve(out, name) });

async function seed() {
  let project = createProject('browser-test-admin');
  project.title = 'V3.3 QA';
  project = applyCommand(project, { type: 'AddPage' });
  const [first, second] = project.document.pages;
  project.assets.shared = { name: 'Shared', mime: 'image/png' };
  const shape = (id, z, extra = {}) => ({
    id, name: id, kind: 'image', assetId: 'shared', visible: true, locked: false,
    box: { x: .1 + z * .04, y: .1 + z * .04, width: .3, height: .23 }, rotation: 0, z, ...extra,
  });
  const typography = { fontFamily: 'Arial, sans-serif', fontWeight: 400, minFontPx: 18, maxFontPx: 32, lineHeight: 1.2, letterSpacingPx: 0, paddingPx: 0, align: 'start' };
  const text = (id, z) => shape(id, z, { kind: 'text', assetId: undefined, fieldId: id, typography,
    region: { id: `region-${id}`, geometry: { kind: 'rect', outline: { x: 0, y: 0, width: 1, height: 1 }, flowBoxes: [{ id: `flow-${id}`, order: 0, box: { x: 0, y: 0, width: 1, height: 1 } }] } },
  });
  first.elements = [shape('bg', 0, { role: 'background', locked: true }), shape('photo', 1), shape('locked', 2, { locked: true }), text('textA', 3), text('textB', 4), shape('extra', 5)];
  first.groups = [{ id: 'existing', name: 'Фото', elementIds: ['extra'] }];
  second.elements = [shape('sharedOtherPage', 0)];
  project.sourceContent.fields = ['textA', 'textB'].map(id => ({ id, values: { ru: 'Лес', en: 'Forest', he: 'יער' } }));
  const png = await require('sharp')({ create: { width: 12, height: 12, channels: 3, background: 'purple' } }).png().toBuffer();
  await page.evaluate(async ({ project, bytes }) => new Promise((done, reject) => {
    const request = indexedDB.open('laplapla-creative-studio-v1', 1);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const tx = db.transaction(['projects', 'assets'], 'readwrite');
      tx.objectStore('projects').put(project);
      tx.objectStore('assets').put(new Blob([new Uint8Array(bytes)], { type: 'image/png' }), 'shared');
      tx.oncomplete = () => { db.close(); done(); };
      tx.onerror = () => reject(tx.error);
    };
  }), { project, bytes: [...png] });
  return project.id;
}
const open = async id => (await menu('Проект')).getByRole('combobox', { name: 'Открыть сохранённый проект' }).selectOption(id);

try {
  await page.goto('http://127.0.0.1:4271');
  await page.getByRole('heading', { name: 'Творческая студия' }).waitFor();
  const id = await seed();
  await page.reload();
  await open(id);
  await row('textB').waitFor();

  for (const panelId of ['layers', 'properties']) {
    const box = await rect(panelId);
    await dragBy(panel(panelId).locator('header strong'), (panelId === 'layers' ? 180 : 875) - box.x, 110 - box.y);
    assert.equal(await panel(panelId).getAttribute('data-floating'), 'true');
    const original = await rect(panelId);
    const grip = edge => panel(panelId).locator(`[data-resize-edge=${edge}]`);
    await dragBy(grip('e'), 95, 0);
    let changed = await rect(panelId);
    assert.equal(changed.width, original.width + 95);
    assert.equal(changed.height, original.height);
    await dragBy(grip('s'), 0, 305 - original.height);
    assert.equal((await rect(panelId)).height, 305);
    changed = await rect(panelId);
    await dragBy(grip('se'), 35, -65);
    assert.equal((await rect(panelId)).width, changed.width + 35);
    assert.equal((await rect(panelId)).height, Math.max(160, changed.height - 65));
    await snap(`${panelId}-wide-low.png`);
    changed = await rect(panelId);
    await dragBy(grip('se'), -110, 220);
    assert.equal((await rect(panelId)).width, Math.max(200, changed.width - 110));
    assert.equal((await rect(panelId)).height, changed.height + 220);
    await snap(`${panelId}-narrow-tall.png`);
    changed = await rect(panelId);
    await dragBy(panel(panelId).locator('header strong'), -20, 35);
    assert.deepEqual(await rect(panelId), { ...changed, x: changed.x - 20, y: changed.y + 35 });
    pass(`Width, height, corners and movement of ${panelId}`);
  }
  const savedRects = await Promise.all(['layers', 'properties'].map(rect));
  await page.reload();
  for (const [index, name] of ['layers', 'properties'].entries()) {
    await panel(name).locator('[data-resize-edge=se]').waitFor();
    assert.deepEqual(await rect(name), savedRects[index]);
  }
  await page.setViewportSize({ width: 960, height: 620 });
  await page.waitForFunction(() => [...document.querySelectorAll('[data-floating=true]')].every(node => node.getBoundingClientRect().right <= innerWidth));
  for (const name of ['layers', 'properties']) {
    const box = await rect(name);
    assert.ok(box.x >= 0 && box.y >= 0 && box.x + box.width <= 960 && box.y + box.height <= 620);
  }
  await snap('smaller-window.png');
  await page.setViewportSize({ width: 1500, height: 1000 });
  await page.waitForFunction(x => document.querySelector('[data-panel-id=properties]').getBoundingClientRect().left === x, savedRects[1].x);
  assert.deepEqual(await Promise.all(['layers', 'properties'].map(rect)), savedRects);
  await action('Вид', 'Восстановить расположение панелей');
  await page.waitForFunction(() => !document.querySelector('[data-floating=true]') && !localStorage.getItem('creative-studio-panel-layers'));
  assert.equal(await page.locator('[data-floating=true]').count(), 0);
  assert.equal(await page.evaluate(() => localStorage.getItem('creative-studio-panel-layers')), null);
  pass('Panel geometry persists, clamps and resets');

  await open(id);
  await row('textB').getByRole('checkbox').check();
  await row('textA').getByRole('checkbox').click({ modifiers: ['Shift'] });
  const bulk = page.locator('[data-bulk-actions]');
  assert.match(await bulk.textContent(), /Отмечено 2/);
  await row('photo').getByRole('button').first().click();
  assert.match(await bulk.textContent(), /Отмечено 1/);
  await row('photo').getByRole('checkbox').uncheck();await row('textB').getByRole('checkbox').check();await row('textA').getByRole('checkbox').click({modifiers:['Shift']});
  await snap('multiple-selection.png');
  await bulk.getByRole('button', { name: 'Сгруппировать' }).click();
  let texts = group('Группа');
  await texts.waitFor();
  await undo();
  await texts.waitFor({ state: 'hidden' });
  await redo();
  await texts.waitFor();
  await texts.locator('[data-group-name]').fill('Тексты');
  texts = group('Тексты');
  await texts.getByRole('button', { name: 'Тексты', exact: true }).click();
  await row('textA').waitFor({ state: 'hidden' });
  assert.equal(await page.locator('[data-element=textA]').isVisible(), true);
  await texts.getByRole('button', { name: 'Тексты', exact: true }).click();
  await row('textA').getByRole('checkbox').check();
  const groupCheck = texts.getByRole('checkbox');
  assert.equal(await groupCheck.evaluate(node => node.indeterminate), true);
  await groupCheck.click();
  assert.equal(await row('textB').getByRole('checkbox').isChecked(), true);
  await snap('group-tree.png');
  await texts.getByRole('button', { name: 'Тексты (2)', exact: true }).click();
  await page.getByLabel('Шрифт текстов группы').selectOption('Nunito, Arial, sans-serif');
  await page.waitForFunction(() => document.querySelector('select[aria-label="Шрифт текстов группы"]')?.value === 'Nunito, Arial, sans-serif');
  assert.equal(await page.getByLabel('Шрифт текстов группы').inputValue(), 'Nunito, Arial, sans-serif');
  await undo();
  assert.equal(await page.getByLabel('Шрифт текстов группы').inputValue(), 'Arial, sans-serif');
  pass('Checkbox range, mixed group checkbox, creation, rename, collapse and group font');

  const initialZ = await zOf('photo');
  const photo = () => row('photo').getByRole('button').first();
  await photo().dragTo(texts);
  assert.equal(await texts.locator('..').locator('.groupChildren [data-layer=photo]').count(), 1);
  await photo().dragTo(group('Фото'));
  assert.equal(await group('Фото').locator('..').locator('.groupChildren [data-layer=photo]').count(), 1);
  await photo().dragTo(page.locator('[data-group-root]'));
  assert.equal(await page.locator('.groupChildren [data-layer=photo]').count(), 0);
  assert.equal(await zOf('photo'), initialZ);
  await row('photo').locator('[data-reorder]').dragTo(row('textB'), { targetPosition: { x: 70, y: 3 } });
  assert.ok(Number((await zOf('photo')).slice(1)) > Number((await zOf('textB')).slice(1)));
  await texts.getByTitle('Разгруппировать').click();
  assert.equal(await texts.count(), 0);
  await undo();
  await texts.waitFor();
  pass('Native drag between, into and out of groups keeps z; insertion and ungroup Undo work');

  const pages = page.locator('.pages button');
  await pages.nth(1).click();
  assert.equal(await bulk.count(), 0);
  await pages.nth(0).click();
  await page.getByRole('button', { name: 'Отметить все' }).click();
  assert.match(await bulk.textContent(), /Отмечено 6/);
  const before = await order();
  await bulk.getByRole('button', { name: 'Удалить', exact: true }).click();
  const dialog = page.getByRole('dialog');
  assert.match(await dialog.textContent(), /Удалить слои \(4\)/);
  assert.match(await dialog.textContent(), /Защищённые слои останутся \(2\)/);
  await snap('bulk-confirmation.png');
  await dialog.getByRole('button', { name: 'Отменить', exact: true }).click();
  assert.equal(await page.locator('[data-element]').count(), 6);
  await bulk.getByRole('button', { name: 'Удалить', exact: true }).click();
  await dialog.getByRole('button', { name: 'Удалить', exact: true }).click();
  assert.equal(await page.locator('[data-element]').count(), 2);
  assert.deepEqual(await page.locator('[data-layer]').evaluateAll(nodes => nodes.map(n => n.dataset.layer)), ['locked', 'bg']);
  assert.match(await bulk.textContent(), /Отмечено 2/);
  assert.equal(await bulk.getByRole('button', { name: 'Удалить', exact: true }).isDisabled(), true);
  await snap('after-bulk-deletion.png');
  await action('Текст', 'Неразмещённые тексты');
  assert.match(await dialog.textContent(), /Лес/);
  await dialog.getByRole('button', { name: 'Отменить', exact: true }).click();
  await undo();
  assert.deepEqual(await order(), before);
  assert.equal(await texts.locator('..').locator('.groupChildren [data-layer]').count(), 2);
  await snap('after-undo.png');
  await redo();
  assert.equal(await page.locator('[data-element]').count(), 2);
  pass('Protected bulk deletion, cancel, source queue and one-step Undo/Redo');

  await action('Проект', 'Сохранить проект в браузере');
  await dialog.getByRole('button', { name: 'Сохранить локальный проект' }).click();
  await page.getByText('Локальный проект сохранён:', { exact: false }).waitFor();
  await page.reload();
  await open(id);
  await dialog.getByRole('button', { name: 'Отменить', exact: true }).click();
  await row('locked').waitFor();
  await pages.nth(1).click();
  await row('sharedOtherPage').locator('img').waitFor();
  assert.ok(await page.locator('[data-element=sharedOtherPage] img').evaluate(img => img.complete && img.naturalWidth > 0));
  await pages.nth(0).click();
  await undo();
  await row('textB').waitFor();
  await row('photo').locator('img').waitFor();
  pass('IndexedDB reopen retains shared media and history assets');
  assert.deepEqual(errors, []);
} catch (error) {
  await snap('failure.png');
  throw error;
} finally {
  await writeFile(resolve(out, 'report.json'), JSON.stringify({ report, errors }, null, 2));
  await browser.close();
}
