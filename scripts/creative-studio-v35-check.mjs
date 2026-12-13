import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createProject, applyCommand } from '../lib/creative-studio/core.ts';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const out = resolve('.pilot-reports/creative-studio-v35');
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
  first.elements[0].localeTypography = {en:{...typography,color:'#abcdef'}};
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
const open = async id => (await menu('Проект')).getByRole('combobox', { name: 'Открыть сохранённый проект' }).selectOption(id);
const modal=page.getByRole('dialog');
const close=async()=>{await modal.getByRole('button',{name:/^(Отменить|Cancel|ביטול)$/}).last().click()};
async function saved(){
 await action('Проект','Сохранить проект в браузере');
 await modal.getByRole('button',{name:'Сохранить локальный проект',exact:true}).click();
 await modal.waitFor({state:'hidden'});
}
try{
 await page.goto('http://127.0.0.1:4271');
 await page.getByRole('heading',{name:'Творческая студия'}).waitFor();
 const id=await seed();await page.reload();await open(id);await close();
 await page.locator('.styleOffer').waitFor();
 await page.locator('.styleOffer').getByRole('button',{name:'Сохранить индивидуальное оформление'}).click();
 const writes=[];page.on('request',r=>{if(r.method()!=='GET'&&r.url().includes('/api/'))writes.push(r.url())});
 await saved();assert.equal(writes.length,0);
 const projectMenu=await menu('Проект');
 for(const button of await projectMenu.locator('[data-tooltip]').all()){
  await button.hover();const tooltip=page.getByRole('tooltip');await tooltip.waitFor();
  const box=await tooltip.boundingBox();
  assert.ok(box.x>=0&&box.y>=0&&box.x+box.width<=1500);
  assert.equal(await tooltip.evaluate(n=>getComputedStyle(n).backgroundColor),'rgb(53, 53, 53)');
  assert.equal(await tooltip.evaluate(n=>getComputedStyle(n).pointerEvents),'none');
 }
 await snap('project-tooltip-dark.png');
 await page.keyboard.press('Escape');
 await action('Вид','Настройки темы');await menu('Проект');
 await projectMenu.getByRole('button',{name:'Экспортировать композицию'}).focus();
 await page.getByRole('tooltip').waitFor();await snap('project-tooltip-light.png');
 await page.keyboard.press('Escape');
 pass('Project tooltips portal, gray themes, keyboard focus, viewport bounds and no click interception');
 const uiNames={ru:['Вид','Язык интерфейса','Творческая студия'],en:['View','Interface language','Creative Studio'],he:['תצוגה','שפת הממשק','סטודיו יצירה']};
 let ui='ru';
 for(const next of ['en','he','ru']){
  const [view,label]=uiNames[ui];await(await menu(view)).getByRole('combobox',{name:label}).selectOption(next);ui=next;
  for(const content of ['RU','EN','HE']){
   await page.getByRole('button',{name:content,exact:true}).click();
   assert.equal(await page.locator('.header h1').textContent(),uiNames[ui][2]);
   assert.equal(await page.locator('.root').getAttribute('dir'),ui==='he'?'rtl':'ltr');
  }
 }
 await saved();
 await(await menu('Вид')).getByRole('combobox',{name:'Язык интерфейса'}).selectOption('en');
 await page.reload();
 await(await menu('Project')).getByRole('combobox',{name:'Open saved project'}).selectOption(id);
 await close();
 assert.equal(await page.locator('.header h1').textContent(),'Creative Studio');
 await(await menu('View')).getByRole('combobox',{name:'Interface language'}).selectOption('ru');
 assert.equal(await page.getByRole('button',{name:'HE',exact:true}).getAttribute('aria-pressed'),'true');
 await page.locator('.styleOffer').getByRole('button',{name:'Закрыть',exact:true}).click();
 pass('Nine independent interface/content combinations and restored content locale');
 await page.getByRole('button',{name:'RU',exact:true}).click();
 await page.locator('[data-layer=textA]').getByRole('button').first().click();
 await(await menu('Текст')).getByRole('button',{name:'Применить оформление текущего языка ко всем языкам'}).click();
 await modal.getByRole('combobox',{name:'Исходный язык оформления'}).selectOption('ru');
 await modal.getByRole('combobox').last().selectOption('project');
 await modal.getByRole('button',{name:'Применить',exact:true}).click();
 await undo();await redo();await saved();
 const pending=page.waitForEvent('download');await action('Проект','Скачать резервную копию проекта');
 const file=await pending;assert.match(file.suggestedFilename(),/\.laplapla\.zip$/);
 const archive=resolve(out,'backup.laplapla.zip');await file.saveAs(archive);
 const zip=await require('jszip').loadAsync(await (await import('node:fs/promises')).readFile(archive));
 const manifest=JSON.parse(await zip.file('project.json').async('string'));
 assert.equal(manifest.project.document.pages[0].elements[0].localeTypography.en.color??'#202020',manifest.project.document.pages[0].elements[0].typography.color??'#202020');
 await page.reload();await open(id);await close();
 assert.equal(await page.locator('.styleOffer').count(),0);
 await(await menu('Проект')).locator('input[accept=".zip,.laplapla.zip"]').setInputFiles(archive);
 await page.getByRole('status').filter({hasText:'Проект восстановлен'}).waitFor();
 await close();
 assert.equal(await page.locator('[data-element=textA]').count(),1);
 assert.equal(await page.locator('.styleOffer').count(),0);
 pass('Saved styles survive reload and real downloaded archive import; local save has zero writes');
 // Restore an already extracted folder with the same validated importer.
 const fs=await import('node:fs/promises');
 const folder=resolve(out,'extracted');await fs.mkdir(folder,{recursive:true});
 for(const entry of Object.values(zip.files)){if(entry.dir)continue;const path=resolve(folder,entry.name);await fs.mkdir(resolve(path,'..'),{recursive:true});await fs.writeFile(path,await entry.async('nodebuffer'))}
 await(await menu('Проект')).locator('input[webkitdirectory]').setInputFiles(folder);
 await page.getByRole('status').filter({hasText:'Проект восстановлен'}).waitFor();
 await close();
 await page.locator('[data-element=textA]').waitFor();
 pass('Extracted folder restores complete editable project through normal file picker');
 // Disabled publication command explains absence of a receipt.
 await menu('Проект');
 const published=projectMenu.getByRole('button',{name:'Открыть опубликованный материал'});
 assert.equal(await published.isDisabled(),true);
 await published.hover();await page.getByRole('tooltip').filter({hasText:'ещё не опубликован'}).waitFor();
 await page.keyboard.press('Escape');
 pass('Unpublished receipt actions are disabled and explained');
 await action('Проект','Опубликовать · LapLapLa');
 await modal.getByRole('button',{name:'Подготовить и сравнить варианты'}).click();
 await modal.getByRole('button',{name:'Опубликовать',exact:true}).click();
 await modal.waitFor({state:'hidden'});
 await action('Проект','Открыть опубликованный материал');
 assert.match(await modal.getByRole('link',{name:'Открыть в Library Admin'}).getAttribute('href'),/bedtime-stories\//);
 assert.match(await modal.getByRole('link',{name:'Открыть опубликованный материал'}).getAttribute('href'),/library\//);
 pass('Published receipt exposes public material and Library Admin links');
 assert.deepEqual(errors,[]);
}catch(error){await snap('failure.png');throw error}
finally{await writeFile(resolve(out,'report.json'),JSON.stringify({report,errors},null,2));await browser.close()}
