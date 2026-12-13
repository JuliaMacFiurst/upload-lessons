import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createProject, applyCommand } from '../lib/creative-studio/core.ts';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const out = resolve('.pilot-reports/creative-studio-v34');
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
const row = id => page.locator(`[data-layer=${id}]`);
const group = name => page.locator('[data-group]').filter({ has: page.getByRole('button', { name, exact: true }) });
const snap = name => page.screenshot({ path: resolve(out, name) });

async function seed() {
  let project = createProject('browser-test-admin');
  project.title = 'V3.4 QA';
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
  first.width = second.width = 320;
  first.height = second.height = 400;
  first.durationSeconds = .25;
  first.fps = 10;
  first.elements = [text('textA', 0), { ...text('textB', 1), visible: false }, shape('extra', 2)];
  first.elements[2].assetId = 'motion';
  project.assets.motion = { name: 'Animated image', mime: 'image/gif', mediaType: 'gif' };
  project.library.title = { ru: 'Лес', en: 'Forest', he: 'יער' };
  project.library.description = { ru: 'Лес', en: 'Forest', he: 'יער' };
  first.groups = [{ id: 'existing', name: 'Фото', elementIds: ['extra','textB'] }];
  second.elements = [text('textC', 0)];
  second.elements[0].localeTypography = { en: { ...typography, fontWeight: 700 }, he: { ...typography, color: '#334466', direction: 'rtl' } };
  project.sourceContent.fields = ['textA', 'textB', 'textC', 'unused'].map((id,i) => ({ id, pageNumber:i===2?2:1, values: { ru: 'Лес', en: 'A forest with tall trees', he: 'יער' } }));
  const gif = await require('sharp')({ create: { width: 12, height: 12, channels: 3, background: 'purple' } }).gif().toBuffer();
  const png = await require('sharp')({ create: { width: 12, height: 12, channels: 3, background: 'purple' } }).png().toBuffer();
  await page.evaluate(async ({ project, bytes, gif }) => new Promise((done, reject) => {
    const request = indexedDB.open('laplapla-creative-studio-v1', 1);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const tx = db.transaction(['projects', 'assets'], 'readwrite');
      tx.objectStore('projects').put(project);
      tx.objectStore('assets').put(new Blob([new Uint8Array(bytes)], { type: 'image/png' }), 'shared');
      tx.objectStore('assets').put(new Blob([new Uint8Array(gif)], { type: 'image/gif' }), 'motion');
      tx.oncomplete = () => { db.close(); done(); };
      tx.onerror = () => reject(tx.error);
    };
  }), { project, bytes: [...png], gif: [...gif] });
  return project.id;
}
const open = async id => (await menu('Проект')).getByRole('combobox', { name: 'Открыть локальную копию' }).selectOption(id);
const sharp = require('sharp');
const zip = require('jszip');
const modal = page.getByRole('dialog');
const lang = code => page.getByRole('button', { name: code, exact: true }).click();
const localizedFont = names => page.getByLabel(names, { exact: true });
const close = () => modal.getByRole('button', { name: 'Отменить', exact: true }).last().click();
const sync = () => page.getByRole('checkbox', { name: 'Применять изменения ко всем языкам' });
const selectLayer = id => row(id).getByRole('button').first().click();
const rgb = async locator => locator.evaluate(node => getComputedStyle(node).color);
async function save() {
  await action('Проект', 'Сохранить локальный проект');
  assert.equal(await rgb(modal.locator('[data-warning]')), 'rgb(162, 24, 44)');
  await modal.getByRole('button', { name: 'Сохранить локальный проект' }).click();
  await modal.waitFor({ state: 'hidden' });
  assert.match(await page.locator('p[role=status]').first().textContent(), /Локальный проект сохранён/);
}
async function download(format) {
  await action('Проект', 'Экспортировать');
  await modal.getByRole('combobox').selectOption(format);
  const pending = page.waitForEvent('download');
  await modal.getByRole('button', { name: 'Скачать', exact: true }).click();
  const file = await pending;
  const path = resolve(out, file.suggestedFilename());
  await file.saveAs(path);
  return readFile(path);
}
async function noPurple(bytes, options) {
  const { data } = await sharp(bytes, options).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 0; i < data.length; i += 4) {
    assert.ok(!(data[i] > 65 && data[i] < 160 && data[i + 1] < 40 && data[i + 2] > 65 && data[i + 2] < 160));
  }
}
try {
  await page.goto('http://127.0.0.1:4271');
  await page.getByRole('heading', { name: 'Творческая студия' }).waitFor();
  const id = await seed();
  await page.reload();
  await open(id);
  await close();

  await action('Текст', 'Последовательное размещение');
  await page.locator('.canvas').click();
  const warning = page.getByRole('alert').filter({ hasText: 'Контур слишком мал' });
  await warning.waitFor();
  assert.equal(await rgb(warning), 'rgb(255, 158, 170)');
  await snap('lasso-dark.png');
  await action('Вид', 'Настройки темы');
  assert.equal(await rgb(warning), 'rgb(162, 24, 44)');
  await snap('lasso-light.png');
  await page.getByRole('button', { name: 'Завершить режим', exact: true }).click();
  await close();
  await action('Текст', 'Импорт JSON');
  await modal.locator('textarea').fill('{invalid');
  assert.equal(await rgb(modal.getByRole('alert')), 'rgb(162, 24, 44)');
  await modal.getByRole('button', { name: 'Закрыть', exact: true }).click();
  pass('Lasso and import errors share the red style in both themes');

  assert.equal(await sync().isChecked(), true);
  await selectLayer('textA');
  await localizedFont('Шрифт').selectOption('Nunito, Arial, sans-serif');
  assert.match(await page.getByRole('alert').filter({ hasText: 'используется Arial' }).textContent(), /HE/);
  await lang('EN');
  assert.equal(await localizedFont('Font').inputValue(), 'Nunito, Arial, sans-serif');
  await localizedFont('Font').selectOption('Varela Round, Arial, sans-serif');
  await lang('HE');
  assert.equal(await localizedFont('גופן').inputValue(), 'Varela Round, Arial, sans-serif');
  await localizedFont('גופן').selectOption('Arial, sans-serif');
  await lang('RU');
  assert.equal(await localizedFont('Шрифт').inputValue(), 'Arial, sans-serif');
  await page.locator('.toolbar select[aria-label="Макс. размер"]').selectOption('manual');
  await page.getByRole('spinbutton', { name: 'Макс. размер', exact: true }).fill('90');
  const overflowWarning = page.locator('.fitWarnings [role=alert]').filter({hasText:'textA'});
  await overflowWarning.waitFor();
  assert.equal(await rgb(overflowWarning), 'rgb(162, 24, 44)');
  await snap('overflow.png');
  await page.getByRole('spinbutton', { name: 'Макс. размер', exact: true }).fill('22');
  await page.getByLabel('HEX', { exact: true }).fill('#cc2244');
  await page.getByRole('button', { name: 'I', exact: true }).click();
  await page.getByRole('spinbutton', { name: 'Межбуквенный интервал' }).fill('1.5');
  await lang('EN');
  assert.equal(await page.locator('.toolbar select[aria-label="Max size"]').inputValue(), 'manual');
  assert.equal(await page.getByRole('spinbutton', { name: 'Max size', exact: true }).inputValue(), '22');
  assert.equal(await page.getByRole('spinbutton', { name: 'Letter spacing' }).inputValue(), '1.5');
  assert.equal(await page.getByLabel('HEX', { exact: true }).inputValue(), '#cc2244');
  assert.equal(await page.getByRole('button', { name: 'I', exact: true }).getAttribute('aria-pressed'), 'true');
  await lang('RU');
  await page.locator('.toolbar select[aria-label="Макс. размер"]').selectOption('auto');
  const textSize = () => page.locator('[data-element=textA] .flowBox').evaluate(el => Number.parseFloat(getComputedStyle(el).fontSize));
  const ruSize = await textSize();
  await lang('EN');
  assert.ok(await textSize() < ruSize);
  await lang('RU');
  await snap('sync-font-and-color.png');
  await sync().uncheck();
  await page.getByLabel('HEX', { exact: true }).fill('#3355cc');
  await lang('EN');
  assert.equal(await page.getByLabel('HEX', { exact: true }).inputValue(), '#cc2244');
  await lang('RU');
  pass('RU, EN and HE edits, fallback, color, italic, spacing, Manual, independent Auto Fit and opt-out');

  const applyStyle = page.getByRole('button', { name: 'Применить оформление текущего языка ко всем языкам', exact: true });
  for (const [scope, count] of [['layer',1], ['page',2], ['project',3]]) {
    await applyStyle.click();
    await modal.getByRole('combobox').selectOption(scope);
    assert.match(await modal.textContent(), new RegExp(`Слоёв к обновлению ${count}`));
    await snap(`style-copy-${scope}.png`);
    await modal.getByRole('button', { name: 'Применить', exact: true }).click();
    if (scope !== 'project') await undo();
  }
  await page.locator('.pages button').nth(1).click();
  await selectLayer('textC');
  await lang('HE');
  assert.equal(await page.getByLabel('HEX', { exact: true }).inputValue(), '#202020');
  await lang('RU');
  await undo();
  await lang('HE');
  assert.equal(await page.getByLabel('HEX', { exact: true }).inputValue(), '#334466');
  await lang('RU');
  await redo();
  await page.locator('.pages button').nth(0).click();
  const photos = group('Фото');
  await photos.getByRole('button', { name: 'Фото (2)' }).click();
  await applyStyle.click();
  assert.equal(await modal.getByRole('combobox').inputValue(), 'group');
  await modal.getByRole('button', { name: 'Применить', exact: true }).click();
  await sync().check();
  await page.getByLabel('Шрифт текстов группы').selectOption('Varela Round, Arial, sans-serif');
  await lang('EN');
  assert.equal(await page.getByLabel('Group text font').inputValue(), 'Varela Round, Arial, sans-serif');
  await lang('RU');
  await selectLayer('textA');
  await page.getByLabel('HEX', { exact: true }).fill('#3758aa');
  await action('Текст', 'Последовательное размещение');
  const bounds = await page.locator('.canvas').boundingBox();
  const point = (x,y) => page.mouse.move(bounds.x + x*bounds.width,bounds.y + y*bounds.height,{steps:6});
  await point(.1,.55); await page.mouse.down(); await point(.9,.55); await point(.9,.95); await point(.1,.95); await point(.1,.55); await page.mouse.up();
  await modal.waitFor();
  await close();
  const inherited = page.locator('[data-element] .flowBox').last();
  assert.equal(await rgb(inherited), 'rgb(55, 88, 170)');
  pass('All copy scopes, atomic project Undo/Redo, synchronized group and lasso inheritance');

  await action('Проект', 'Экспортировать');
  assert.equal(await rgb(modal.locator('[data-warning]')), 'rgb(162, 24, 44)');
  await close();
  await photos.getByRole('button', { name: 'Фото', exact: true }).click();
  await row('extra').waitFor({state:'hidden'});
  await photos.getByRole('button', { name: 'Скрыть группу' }).click();
  await page.locator('[data-element=extra]').waitFor({state:'hidden'});
  await undo();
  await page.locator('[data-element=extra]').waitFor();
  assert.equal(await page.locator('[data-element=textB]').count(), 0);
  await redo();
  await photos.getByRole('button', { name: 'Фото', exact: true }).click();
  await row('extra').waitFor();
  assert.equal(await row('extra').getAttribute('data-hidden'), 'true');
  assert.equal(await row('extra').getByRole('button', {name:'Видимость'}).getAttribute('aria-pressed'),'true');
  await snap('group-hidden.png');
  const pendingPreview = page.waitForEvent('popup');
  await action('Вид','Предпросмотр');
  const popup = await pendingPreview;
  const previewImage = popup.locator('img').first();
  await previewImage.waitFor();
  await noPurple(Buffer.from(await previewImage.evaluate(async img => [...new Uint8Array(await (await fetch(img.src)).arrayBuffer())])));
  await popup.locator('img').nth(1).waitFor();
  await popup.close();
  const png = await download('png');
  await noPurple(png);
  const gif = await download('gif');
  await noPurple(gif, { animated: true });
  const pack = await zip.loadAsync(await download('psd'));
  const psd = require('ag-psd').readPsd(await pack.file(/layers\.psd$/)[0].async('nodebuffer'), {skipLayerImageData:true,skipCompositeImageData:true});
  assert.equal(psd.children.find(layer=>layer.name==='extra').hidden,true);
  assert.equal(psd.children.find(layer=>layer.name==='textB').hidden,true);
  assert.notEqual(psd.children.find(layer=>layer.name==='textA').hidden,true);
  pass('Group toggles independently of collapse and child visibility; preview, PNG, GIF and PSD agree');

  const uploaded = [];
  const onRequest = request => {
    if (request.method() === 'POST' && /publications\/[^/]+\/media$/.test(request.url())) uploaded.push(request.postDataJSON());
  };
  page.on('request', onRequest);
  await action('Проект', 'Опубликовать в LapLapLa');
  assert.equal(await rgb(modal.locator('[data-warning]').first()), 'rgb(162, 24, 44)');
  await modal.getByRole('button', { name: 'Подготовить и сравнить варианты' }).click();
  await modal.getByRole('button', { name: 'Опубликовать', exact: true }).click();
  await modal.waitFor({ state: 'hidden' });
  page.off('request', onRequest);
  assert.ok(uploaded.some(file => file.pageNumber === 1));
  for (const file of uploaded.filter(file => file.pageNumber === 1)) {
    await noPurple(Buffer.from(file.webp.split(',')[1], 'base64'));
  }
  pass('Isolated publication sends no pixels from the hidden group');

  await sync().uncheck();
  await save();
  const archive = page.waitForEvent('download');
  await action('Проект','Скачать файл проекта');
  const archivePath = resolve(out, 'project.laplapla.zip');
  await (await archive).saveAs(archivePath);
  await page.reload();
  await open(id);
  await photos.getByRole('button', { name: 'Показать группу' }).waitFor();
  assert.equal(await sync().isChecked(),false);
  await close();
  const projectMenu = await menu('Проект');
  await projectMenu.locator('input[type=file]').setInputFiles(archivePath);
  await page.getByText('Проект восстановлен из резервной копии', {exact:false}).waitFor();
  await close();
  await photos.getByRole('button', { name: 'Показать группу' }).click();
  await page.locator('[data-element=extra]').waitFor();
  assert.equal(await page.locator('[data-element=textB]').count(),0);
  pass('IndexedDB and archive restore group and child flags, switch preference stays local');
  assert.deepEqual(errors,[]);
} catch (error) {
  await snap('failure.png');
  throw error;
} finally {
  await writeFile(resolve(out,'report.json'),JSON.stringify({report,errors},null,2));
  await browser.close();
}
