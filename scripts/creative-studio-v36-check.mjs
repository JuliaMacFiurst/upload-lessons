import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createProject, applyCommand } from '../lib/creative-studio/core.ts';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const out = resolve('.pilot-reports/creative-studio-v36');
await mkdir(out, { recursive: true });
const browser = await chromium.launch({
  headless: true, executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
});
const page = await browser.newPage({ viewport: { width: 1500, height: 1000 } });
const report = [];
const errors = [];
page.on('pageerror', error => errors.push(error.message));page.on('dialog',dialog=>dialog.accept());
const pass = name => { report.push({ name, status: 'PASS' }); console.log('PASS', name); };
async function menu(name) {
  const item = page.locator('.menu').filter({ has: page.locator('summary').filter({ hasText: new RegExp(`^${name}$`) }) });
  if (!await item.evaluate(node => node.open)) await item.locator('summary').click();
  return item;
}
const action = async (section, name) => (await menu(section)).getByRole('button', { name, exact: true }).click();
const snap = name => page.screenshot({ path: resolve(out, name) });

async function seed() {
  let project = createProject('browser-test-admin');delete project.inheritanceVersion;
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
  project.library.title = { ru: 'Лес', en: '', he: '' };
  project.library.description = { ru: '', en: '', he: '' };
  first.groups = [{ id: 'existing', name: 'Фото', elementIds: ['extra','textB'] }];
  second.elements = [text('textC', 0)];
  second.elements[0].localeTypography = { en: { ...typography, fontWeight: 700 }, he: { ...typography, color: '#334466', direction: 'rtl' } };
  project.sourceContent.fields = ['textA', 'textB', 'textC', 'unused'].map((id,i) => ({ id, pageNumber:i===2?2:1,skipped:id==='unused'||id==='textB', values: { ru: 'Лес', en: 'Forest', he: 'יער' } }));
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
const lang=code=>page.getByRole('button',{name:code,exact:true}).click();
const select=id=>page.locator(`[data-layer=${id}]`).getByRole('button').first().click();
const close=()=>modal.getByRole('button',{name:'Отменить',exact:true}).last().click();
const flow=()=>page.locator('[data-element=textA] .flowBox');
const color=()=>flow().evaluate(n=>getComputedStyle(n).color);
async function save(){
 await action('Проект','Сохранить проект в браузере');
 await modal.getByRole('button',{name:'Сохранить локальный проект'}).click();
 await modal.waitFor({state:'hidden'});
}
try{
 await page.goto('http://127.0.0.1:4271');
 await page.getByRole('heading',{name:'Творческая студия'}).waitFor();
 const id=await seed();await page.reload();await open(id);await close();
 await select('textA');await lang('EN');
 await flow().waitFor();
 assert.equal(await color(),'rgb(171, 205, 239)');
 await page.getByRole('button',{name:'Наследовать оформление русского текста'}).click();
 await page.waitForFunction(()=>getComputedStyle(document.querySelector('[data-element=textA] .flowBox')).color==='rgb(32, 32, 32)');
 await lang('RU');
 await page.locator('.toolbar select[aria-label="Макс. размер"]').selectOption('manual');
 await page.getByRole('spinbutton',{name:'Макс. размер',exact:true}).fill('24');
 await lang('EN');
 await page.getByRole('spinbutton',{name:'Макс. размер',exact:true}).fill('20');
 await lang('RU');
 await page.getByLabel('Шрифт',{exact:true}).selectOption('Amatic SC, Arial, sans-serif');
 await page.getByLabel('HEX',{exact:true}).fill('#bb2233');
 await page.getByRole('spinbutton',{name:'Макс. размер',exact:true}).fill('30');
 await lang('EN');
 assert.equal(await page.getByRole('spinbutton',{name:'Макс. размер',exact:true}).inputValue(),'20');
 assert.equal(await page.getByLabel('Шрифт',{exact:true}).inputValue(),'Amatic SC, Arial, sans-serif');
 assert.equal(await color(),'rgb(187, 34, 51)');
 await snap('en-override.png');
 await lang('HE');
 await page.getByRole('spinbutton',{name:'X (0–1)',exact:true}).fill('0.4');
 assert.equal(await page.locator('[data-element=textA]').evaluate(n=>n.style.left),'40%');
 await snap('he-geometry.png');
 await lang('RU');
 assert.equal(await page.locator('[data-element=textA]').evaluate(n=>n.style.left),'10%');
 await snap('ru-base.png');
 await lang('EN');
 await page.locator('fieldset div').filter({hasText:/^fontPx ·/}).getByRole('button').click();
 assert.equal(await page.getByRole('spinbutton',{name:'Макс. размер',exact:true}).inputValue(),'30');
 await save();await page.reload();await open(id);await close();
 await select('textA');
 assert.equal(await page.getByLabel('Шрифт',{exact:true}).inputValue(),'Amatic SC, Arial, sans-serif');
 await lang('HE');
 assert.equal(await page.locator('[data-element=textA]').evaluate(n=>n.style.left),'40%');
 await lang('RU');
 pass('Legacy IndexedDB migration, live RU styles, isolated EN size, isolated HE geometry, reset and reopen');

 const downloads=page.waitForEvent('download');await action('Проект','Скачать резервную копию проекта');
 const archive=resolve(out,'inherited.laplapla.zip');await(await downloads).saveAs(archive);
 await(await menu('Проект')).locator('input[accept=".zip,.laplapla.zip"]').setInputFiles(archive);
 await page.getByRole('status').filter({hasText:'Проект восстановлен'}).waitFor();await close();
 await select('textA');await lang('HE');
 assert.equal(await page.locator('[data-element=textA]').evaluate(n=>n.style.left),'40%');
 await lang('RU');
 const pngDownload=page.waitForEvent('download');await action('Проект','Экспортировать композицию');await modal.getByRole('button',{name:'Продолжить статичный экспорт'}).click();await modal.getByRole('button',{name:'Скачать',exact:true}).click();
 const png=await pngDownload;await png.saveAs(resolve(out,'inherited.png'));
 pass('Downloaded archive restores inheritance and actual PNG exports');

 const requests=[];page.on('request',r=>{if(r.method()!=='GET'&&r.url().includes('/api/'))requests.push({url:r.url(),body:r.postDataJSON()})});
 await save();assert.equal(requests.length,0);
 await action('Проект','Опубликовать в LapLapLa');
 await modal.getByRole('button',{name:'Подготовить и сравнить варианты'}).click();
 await modal.getByText('Заполните отмеченные названия, описания и адрес материала.').waitFor();
 assert.ok(await modal.locator('[aria-invalid=true]').count()>=5);
 await snap('metadata-errors.png');await close();
 await action('Проект','Сохранить черновик в Library');
 await modal.getByRole('button',{name:'Подготовить и сравнить варианты'}).click();
 await modal.getByRole('button',{name:'Сохранить черновик',exact:true}).click();
 await modal.waitFor({state:'hidden'});
 assert.equal(requests.filter(r=>r.url.endsWith('/publications')).length,1);
 const final=requests.find(r=>r.body.action==='draft');
 const publicationId=final.url.split('/').at(-1);
 const other=await browser.newPage();
 const denied=await other.request.get(`http://127.0.0.1:4271/qa-library/${publicationId}?lang=ru`);
 assert.equal(denied.status(),404);
 await other.goto(`http://127.0.0.1:4271/qa-admin-preview/${publicationId}?lang=ru`);
 await other.locator('[data-public-composition]').waitFor();await other.screenshot({path:resolve(out,'draft-admin.png')});await other.close();
 const uploads=requests.filter(r=>r.url.endsWith('/media')).length;
 await save();
 const linkedId=await page.evaluate(async publicationId=>{const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('laplapla-creative-studio-v1',1);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});const rows=await new Promise((resolve,reject)=>{const r=db.transaction('projects').objectStore('projects').getAll();r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});db.close();return rows.find(p=>p.publication?.id===publicationId)?.id},publicationId);
 assert.ok(linkedId);await page.reload();await open(linkedId);await close();
 await action('Проект','Открыть серверный черновик');
 await modal.getByText(/^draft ·/).waitFor();await close();
 pass('Linked draft receipt survives IndexedDB save/reopen and server version verification');

 await writeFile(resolve(out,'network-evidence.json'),JSON.stringify({localSaveMutationCount:0,createCount:requests.filter(r=>r.url.endsWith('/publications')).length,uploadedFileCount:uploads,draftAction:final.body.action,onlyFinalWebP:requests.filter(r=>r.url.endsWith('/media')).every(r=>r.body.webp.startsWith('data:image/webp;base64,')),publicDraftStatus:denied.status(),finalFileSlots:final.body.files.map(f=>({pageId:f.pageId,locale:f.locale,key:f.key}))},null,2));
 await action('Проект','Опубликовать в LapLapLa');
 const inputs=modal.locator('fieldset textarea');
 for(const [i,value] of ['Лес','Описание леса','Forest','Forest description','יער','תיאור היער'].entries())await inputs.nth(i).fill(value);
 await snap('metadata.png');
 await modal.getByRole('button',{name:'Подготовить и сравнить варианты'}).click();
 await modal.getByRole('button',{name:'Опубликовать',exact:true}).click();
 await modal.waitFor({state:'hidden'});
 assert.equal(requests.filter(r=>r.url.endsWith('/publications')).length,1);
 assert.equal(requests.filter(r=>r.url.endsWith('/media')).length,uploads);
 pass('Required fields editable, complete draft hidden publicly, same-id publish reuses files');
 const alt=await seed();await page.reload();await open(alt);await close();
 await page.getByRole('button',{name:'Сохранить существующее индивидуальное оформление'}).click();
 await select('textA');await lang('EN');
 assert.equal(await color(),'rgb(171, 205, 239)');
 await lang('RU');await page.getByLabel('HEX',{exact:true}).fill('#cc2233');
 await lang('EN');assert.equal(await color(),'rgb(171, 205, 239)');
 await save();await page.reload();await open(alt);await close();
 assert.equal(await page.locator('.styleOffer').count(),0);
 pass('Alternative legacy migration preserves individual styles and does not re-prompt after save');
 await lang('RU');
 const group=page.locator('[data-group=existing]');
 await group.getByRole('button',{name:/Фото \(2\)/}).click();
 await page.getByLabel('Шрифт текстов группы',{exact:true}).selectOption('Caveat, Arial, sans-serif');
 await select('textB');
 assert.equal(await page.getByLabel('Шрифт',{exact:true}).inputValue(),'Caveat, Arial, sans-serif');
 await lang('HE');
 assert.equal(await page.getByLabel('Шрифт',{exact:true}).inputValue(),'Caveat, Arial, sans-serif');
 await group.getByRole('button',{name:'Скрыть группу',exact:true}).click();
 assert.equal(await page.locator('[data-element=extra]').count(),0);
 await group.getByRole('button',{name:'Фото',exact:true}).click();
 await group.getByRole('button',{name:'Показать группу',exact:true}).click();
 assert.equal(await page.locator('[data-element=extra]').count(),1);
 assert.equal(await page.locator('[data-element=textB]').count(),0);
 await snap('group-inheritance.png');
 pass('Group font inherits into HE; collapsed visibility keeps individually hidden child hidden');

 assert.deepEqual(errors,[]);
}catch(error){await snap('failure.png');throw error}finally{await writeFile(resolve(out,'report.json'),JSON.stringify({report,errors},null,2));await browser.close()}
