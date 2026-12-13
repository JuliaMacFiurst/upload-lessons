/** Isolated Studio acceptance extension. Start the existing browser harness first. */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const sharp = require('sharp');
const out = resolve(process.env.STUDIO_QA_OUT || '/tmp/creative-studio-cvc1r');
await mkdir(out, { recursive: true });
const bundle = await build({
  entryPoints:[fileURLToPath(new URL('../ux-prototypes/cvc1r/negative-probe.ts',import.meta.url))],
  bundle:true,platform:'browser',write:false,
});
const browser = await chromium.launch({headless:true,
  executablePath:process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
const context = await browser.newContext({viewport:{width:1440,height:1000}});
const page = await context.newPage();
const results = [], errors = [], findings = [];
const count = { menus:0, actions:0, draws:0 };
page.on('pageerror', error => errors.push(error.message));
page.on('dialog', dialog => dialog.accept());
page.setDefaultTimeout(6000);
const origin = 'http://127.0.0.1:4271';
await context.route('**/*', route => {
  const url = route.request().url();
  if (url === origin+'/cvc1r.js') return route.fulfill({contentType:'text/javascript',body:bundle.outputFiles[0].text});
  return url.startsWith(origin+'/') ? route.continue() : route.abort();
});
const modal = () => page.getByRole('dialog');
const shot = name => page.screenshot({path:resolve(out,name+'.png')});
const button = (root,name) => root.getByRole('button',{name,exact:true});
async function menu(title) {
  const item=page.locator('details.menu').filter({has:page.locator('summary').filter({hasText:new RegExp('^'+title+'$')})});
  if (!await item.evaluate(node=>node.open)) { count.menus++; await item.locator('summary').click(); }
  return item;
}
async function action(group,name) {
  count.actions++;
  await button(await menu(group),name).click();
}
async function importJson(data) {
  await action('Текст','Импорт JSON');
  await modal().getByRole('textbox',{name:'JSON',exact:true}).fill(typeof data==='string'?data:JSON.stringify(data,null,2));
}
async function confirmImport() {
  await button(modal(),'Импортировать').click();
  await modal().waitFor({state:'hidden'});
}
async function draw(x,y,w,h) {
  count.draws++;
  await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
  const canvas=page.locator('.canvas');
  const b=await canvas.boundingBox();
  await page.mouse.move(b.x+x*b.width,b.y+y*b.height);
  await page.mouse.down();
  for (const [a,c] of [[x+w,y],[x+w,y+h],[x,y+h],[x,y]]) await page.mouse.move(b.x+a*b.width,b.y+c*b.height,{steps:5});
  await page.mouse.up();
}
async function save() {
  await action('Проект','Сохранить проект в браузере');
  await button(modal(),'Сохранить локальный проект').click();
  await modal().waitFor({state:'hidden'});
}
async function stored(target=page) {
  return target.evaluate(async () => {
    const db = await new Promise((done,fail) => {
      const req=indexedDB.open('laplapla-creative-studio-v1',1);
      req.onsuccess=()=>done(req.result);req.onerror=()=>fail(req.error);
    });
    try {
      return await new Promise((done,fail)=>{
        const req=db.transaction('projects').objectStore('projects').getAll();
        req.onsuccess=()=>done(req.result);req.onerror=()=>fail(req.error);
      });
    } finally { db.close(); }
  });
}
async function run(name,fn) {
  const start=performance.now();
  try { await fn(); results.push({name,status:'PASS',ms:Math.round(performance.now()-start)}); console.log('PASS',name); }
  catch(error) { results.push({name,status:'FAIL',detail:error.message}); console.error('FAIL',name,error.message); await shot('failure-'+results.length); }
}
const input = {schemaVersion:2,metadata:{title:{ru:'Лесная мастерская',en:'Forest workshop',he:'סדנת יער'},
  description:{ru:'Мастерим вместе',en:'Make it together',he:'יוצרים ביחד'},slug:'cvc1r-forest'},items:[
  {id:'heading',page:1,type:'title',ru:'Наш лес',en:'Our forest',he:'היער שלנו'},
  {id:'step',page:2,type:'body',ru:'Подготовьте материалы.',en:'Prepare the materials.',he:'הכינו את החומרים.'},
]};
let projectId, synthetic;
try {
  await page.goto(origin);
  await page.getByRole('heading',{name:'Творческая студия'}).waitFor();
  await shot('01-start');
  await page.addScriptTag({url:origin+'/cvc1r.js'});
  synthetic=await page.evaluate(()=>window.cvc1r.syntheticWorkshop);
  await run('D · malformed input remains editable',async()=>{
    await importJson('{"items":');
    await modal().getByRole('alert').waitFor();
    assert(await button(modal(),'Импортировать').isDisabled());
    await shot('02-invalid-json');
    await button(modal(),'Закрыть').click();
  });
  await run('A · new project, format, multipage, local art, placement, languages and PNG',async()=>{
    await action('Проект','Новый');
    const properties=page.locator('[data-panel-id=properties]');
    await properties.locator('select:has(option[value="1000x1500"])').selectOption('1000x1500');
    await button(properties,'Применить').click();
    await shot('03-format');
    await importJson(input);
    await shot('04-import-v2');
    await confirmImport();
    const art=await sharp({create:{width:1000,height:1500,channels:3,background:'#d2e6ce'}}).png().toBuffer();
    await (await menu('Медиа')).locator('input[type=file]').last().setInputFiles({name:'Forest fixture.png',mimeType:'image/png',buffer:art});
    await page.locator('[data-element] img').waitFor();
    await action('Текст','Последовательное размещение');
    await draw(.12,.10,.76,.20);
    await page.locator('[data-element] .line').first().waitFor();
    await modal().getByRole('heading',{name:'Неразмещённые тексты',exact:true}).waitFor();
    await shot('05-queue');
    await button(modal(),'Отменить').click();
    await shot('05-canvas-ru');
    for(const language of ['EN','HE','RU']){
      await button(page,language).click();
      const value=input.items[0][language.toLowerCase()];
      await page.locator('[data-element] .line').filter({hasText:value}).waitFor();
    }
    await save();
    const row=(await stored()).at(0);
    assert.equal(row.document.pages.length,2);
    assert.equal(row.document.pages[0].width,1000);
    assert.equal(row.document.pages[0].elements.filter(el=>el.kind==='text').length,1);
    projectId=row.id;
    await page.reload({waitUntil:'domcontentloaded'});
    await (await menu('Проект')).getByRole('combobox',{name:'Открыть сохранённый проект'}).selectOption(projectId);
    await page.locator('[data-element] img').waitFor();
    await modal().getByRole('heading',{name:'Неразмещённые тексты',exact:true}).waitFor();
    await button(modal(),'Отменить').click();
    await action('Проект','Экспортировать композицию');
    await modal().getByRole('combobox').selectOption('png');
    const pending=page.waitForEvent('download');
    await button(modal(),'Скачать').click();
    const download=await pending;
    const png=resolve(out,'local-export.png');
    await download.saveAs(png);
    const exported=await sharp(png).metadata();
    assert.equal(exported.format,'png');
    assert.equal(exported.width,1000);
    if(await modal().isVisible()) await button(modal(),'Отменить').last().click();
  });
  await run('C/D · page reassignment, stable layer binding and publication gate',async()=>{
    const old=(await stored()).find(row=>row.id===projectId);
    assert(old);
    const edited=structuredClone(input);
    edited.items[0].page=2;
    edited.items[0].ru='Новый лес';
    await importJson(edited);
    await confirmImport();
    await page.locator('[data-element] .line').filter({hasText:'Новый лес'}).waitFor();
    await save();
    const row=(await stored()).find(hit=>hit.id===projectId);
    const layer=old.document.pages[0].elements.find(el=>el.fieldId==='heading');
    assert.equal(row.sourceContent.fields.find(field=>field.id==='heading').pageNumber,2);
    assert(row.document.pages[0].elements.some(el=>el.id===layer.id && el.fieldId==='heading'));
    findings.push({id:'page-reassignment',sourcePage:2,actualLayerPage:1,stableLayerId:layer.id});
    await shot('06-page-drift');
    await page.locator('.pages button').nth(1).click();
    assert.equal(await page.locator('[data-element] .line').count(),0);
    await page.locator('.pages button').nth(0).click();
    await action('Проект','Сохранить черновик в Library');
    assert(await button(modal(),'Подготовить и сравнить варианты').isDisabled());
    await button(modal(),'Отменить').last().click();
    await action('Проект','Опубликовать в LapLapLa');
    assert(await button(modal(),'Подготовить и сравнить варианты').isDisabled());
    await modal().locator('[data-placement-issues]').waitFor();
    await shot('07-publish-blocked');
    await button(modal(),'Отменить').last().click();
    await page.locator('.pages button').nth(1).click();
    await action('Текст','Последовательное размещение');
    await page.locator('.placement').getByText('Подготовьте материалы.',{exact:true}).waitFor();
    assert.match(await page.locator('.placement strong').innerText(),/· 2 ·/);
    await draw(.12,.38,.76,.20);
    await modal().getByRole('heading',{name:'Неразмещённые тексты',exact:true}).waitFor();
    await button(modal(),'Перенести слой · Страница 2').click();
    await page.locator(`[data-element="${layer.id}"] .line`).first().waitFor();
    await button(modal(),'Отменить').click();
    await page.locator('[data-theme]').focus();
    await page.keyboard.press('Control+KeyZ');
    assert.equal(await page.locator(`[data-element="${layer.id}"]`).count(),0);
    await page.keyboard.press('Control+Shift+KeyZ');
    await page.locator(`[data-element="${layer.id}"]`).waitFor();
    await action('Проект','Опубликовать в LapLapLa');
    await button(modal(),'Подготовить и сравнить варианты').click();
    await modal().locator('li').filter({hasText:/A:.*B:/}).first().waitFor({timeout:30000});
    findings.push({id:'repaired-publication-plan',variants:await modal().locator('li').filter({hasText:/A:.*B:/}).allTextContents()});
    await shot('07-repaired-plan');
    await button(modal(),'Отменить').last().click();
  });
  await run('D · concurrent local save conflict',async()=>{
    const other=await context.newPage();
    other.setDefaultTimeout(6000);
    try {
      await other.goto(origin);
      await other.locator('details.menu summary').filter({hasText:/^Проект$/}).click();
      await other.getByRole('combobox',{name:'Открыть сохранённый проект'}).selectOption(projectId);
      await other.locator('[data-element] img').waitFor();
      await other.getByRole('dialog').getByRole('heading',{name:'Неразмещённые тексты',exact:true}).waitFor();
      await button(other.getByRole('dialog'),'Отменить').click();
      const summary=other.locator('details.menu summary').filter({hasText:/^Проект$/});
      if(!await summary.evaluate(node=>node.parentElement.open)) await summary.click();
      await button(other.locator('details.menu[open]'),'Сохранить проект в браузере').click();
      await button(other.getByRole('dialog'),'Сохранить локальный проект').click();
      await other.getByRole('dialog').waitFor({state:'hidden'});
      const winner=(await stored(other)).find(row=>row.id===projectId);
      await action('Проект','Сохранить проект в браузере');
      await button(modal(),'Сохранить локальный проект').click();
      const conflict=page.locator('[role=alert]').filter({hasText:/сохранён в другой вкладке/i}).last();
      await conflict.waitFor();
      const message=await conflict.innerText();
      findings.push({id:'parallel-save',message});
      await shot('10-save-conflict');
      assert.deepEqual((await stored()).find(row=>row.id===projectId),winner);
    } finally {await other.close();}
  });
  await run('B · 22-item fixture, queue, partial placement and locale review',async()=>{
    await page.reload({waitUntil:'domcontentloaded'});
    await page.getByRole('heading',{name:'Творческая студия'}).waitFor();
    await importJson(synthetic);
    assert.equal(await modal().locator('.structured section').count(),22);
    await shot('08-complex-import');
    await confirmImport();
    const before=count.draws;
    await action('Текст','Последовательное размещение');
    for(const y of [.09,.23,.37,.51]) {
      await draw(.12,y,.76,.13);
      await page.locator('[data-element]').nth(count.draws-before-1).waitFor();
    }
    assert.equal(await page.locator('[data-element]').count(),4);
    await button(page,'HE').click();
    await page.locator('[data-element] .line[dir=rtl]').first().waitFor();
    await shot('09-complex-placement');
    findings.push({id:'complex-placement',placed:4,total:22,pointerGestures:count.draws-before,
      placementText:await page.locator('.placement').innerText()});
    // Overlapping regions here stress the layer list. They are not an approved composition.
    for(let placed=4;placed<22;placed++) {
      await draw(.11,.12,.78,.40);
      await page.locator('[data-element]').nth(placed).waitFor();
    }
    await modal().getByRole('heading',{name:'Неразмещённые тексты',exact:true}).waitFor();
    await button(modal(),'Отменить').click();
    await shot('09-full-layer-list');
    assert.equal(await page.locator('[data-element]').count(),22);
  });
  await run('E · localized B and shared artwork A',async()=>{
    const localized=findings.find(item=>item.id==='repaired-publication-plan');
    assert(localized?.variants.some(row=>row.endsWith('→ B')));
    await page.reload({waitUntil:'domcontentloaded'});
    const artOnly=structuredClone(input);
    artOnly.items=[artOnly.items[0]];
    artOnly.metadata.slug='cvc1r-shared-art';
    await importJson(artOnly);
    await confirmImport();
    const art=await sharp({create:{width:400,height:600,channels:3,background:'#d8e9d7'}}).png().toBuffer();
    await (await menu('Медиа')).locator('input[type=file]').last().setInputFiles({name:'Shared artwork.png',mimeType:'image/png',buffer:art});
    await page.locator('[data-element] img').waitFor();
    await action('Проект','Сохранить черновик в Library');
    await button(modal(),'Подготовить и сравнить варианты').click();
    const list=modal().locator('li').filter({hasText:/A:.*B:/});
    await list.first().waitFor({timeout:30000});
    const variants=await list.allTextContents();
    findings.push({id:'shared-artwork-plan',variants});
    await shot('11-mode-a');
    assert(variants[0].endsWith('→ A'));
    await button(modal(),'Отменить').last().click();
  });
  await run('Independent Chrome probe · flow reserve and stale evidence',async()=>{
    await page.addScriptTag({url:origin+'/cvc1r.js'});
    const result=await page.evaluate(()=>window.cvc1r.investigate());
    assert(result.stale);
    findings.push({id:'exact-reserve',...result.reserve});
    assert(result.reserve.verifiedAlternative);
    assert.deepEqual(result.reserve.flows.map(flow=>flow.lineCount),[1,4]);
    assert.deepEqual(result.reserve.noReserve,[2,3]);
    assert.equal(result.reserve.realOverflow,'overflow');
    assert.deepEqual(result.reserve.padding,[1,4]);
    if(result.reserve.status!=='fits') throw Error('Feasible exact flow allocation returned '+result.reserve.status);
  });
  await run('UX-1 · Guided workspace, capacity, mode round-trip and compact HE',async()=>{
    await page.goto(origin+'/?workspace=guided');
    await page.locator('[data-workspace=guided]').waitFor();
    await shot('ux-01-start');
    const t0=performance.now();
    const next=page.getByTestId('guided-next');
    await next.click();
    await modal().getByRole('textbox',{name:'JSON',exact:true}).fill(JSON.stringify(synthetic,null,2));
    await shot('ux-02-import');
    await confirmImport();
    const queue=page.getByTestId('guided-queue');
    assert.equal(await queue.locator('[data-guided-field]').count(),22);
    await button(queue,'Проверить размеры текста').click();
    await page.getByTestId('guided-capacity').filter({hasText:'22'}).waitFor({timeout:30000});
    await button(page,'Художественное оформление').click();
    const art=await sharp({create:{width:900,height:1350,channels:3,background:'#dbebd9'}}).png().toBuffer();
    await page.locator('input[hidden][type=file]').setInputFiles({name:'Guided background.png',mimeType:'image/png',buffer:art});
    await page.locator('.canvas [data-element] img').waitFor();
    await button(page,'Размещение и проверка').click();
    await next.click();
    await draw(.1,.11,.8,.25);
    await page.locator('.canvas .line').first().waitFor();
    assert.equal(await queue.locator('[data-guided-field][data-status=placed]').count(),1);
    assert.equal(await modal().count(),0);
    assert.equal(await queue.locator('[aria-current=true]').count(),1);
    const guided=await page.locator('.stage').boundingBox();
    const guidedEnd=performance.now();
    await queue.locator('[data-guided-field=title] button').first().click();
    await button(page,'HE').click();
    await page.locator('.canvas .line[dir=rtl]').first().waitFor();
    const selected=await page.locator('[data-selection]').getAttribute('data-selection');
    const range=page.locator('footer input[type=range]');
    await range.focus();
    await page.keyboard.press('ArrowRight');
    const zoom=await range.inputValue();
    await shot('ux-03-guided-he');
    await queue.evaluate(node=>new Promise(done=>{node.addEventListener('scroll',()=>done(),{once:true});node.scrollTop=150;}));
    await page.getByTestId('workspace-toggle').click();
    await page.locator('[data-workspace=advanced]').waitFor();
    const advanced=await page.locator('.stage').boundingBox();
    assert.equal(await page.locator('[data-selection]').getAttribute('data-selection'),selected);
    assert.equal(await range.inputValue(),zoom);
    await shot('ux-04-advanced');
    await page.getByTestId('workspace-toggle').click();
    assert.equal(await page.locator('[data-selection]').getAttribute('data-selection'),selected);
    assert.equal(await range.inputValue(),zoom);
    assert.equal(await queue.evaluate(node=>node.scrollTop),150);
    for(const lang of ['EN','RU','HE']){
      await button(page,lang).click();
      await page.locator('.canvas .line').first().waitFor();
      await shot('ux-language-'+lang.toLowerCase());
    }
    await button(page,'Содержание').click();
    await next.click();
    const edited=structuredClone(synthetic);
    edited.items[0].ru+='!';
    await modal().getByRole('textbox',{name:'JSON',exact:true}).fill(JSON.stringify(edited,null,2));
    await confirmImport();
    await page.getByTestId('guided-capacity').filter({hasText:/Пересчитайте/}).waitFor();
    await shot('ux-05-stale');
    await button(page,'Экспорт и публикация').click();
    await button(queue,'Подготовить публикацию').click();
    assert(await button(modal(),'Подготовить и сравнить варианты').isDisabled());
    await shot('ux-06-publication-blocked');
    await button(modal(),'Отменить').last().click();
    await button(page,'Сменить тему').click();
    await shot('ux-07-light');
    await page.setViewportSize({width:390,height:900});
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await shot('ux-08-compact');
    findings.push({id:'guided-metrics',viewport:[1440,1000],guidedStage:guided,advancedStage:advanced,
      guidedImportToFirstPlacementMs:Math.round(guidedEnd-t0),guidedNextFieldAdditionalMenus:0,guidedNextFieldModalCount:0});
  });
  await run('UX-1 · comparable route timings and actions',async()=>{
    await page.setViewportSize({width:1440,height:1000});
    const fixture=structuredClone(input);
    fixture.items[1].page=1;
    const art=await sharp({create:{width:900,height:1350,channels:3,background:'#dbebd9'}}).png().toBuffer();
    const paths=[];
    for(const workspace of ['advanced','guided']){
      await page.goto(origin+'/?workspace='+workspace);
      await page.locator(`[data-workspace="${workspace}"]`).waitFor();
      const start=performance.now();
      let clicks=0,menus=0,dialogs=0;
      const click=async locator=>{await locator.click();clicks++};
      const openMenu=async name=>{
        const summary=page.locator('details.menu summary').filter({hasText:new RegExp(`^${name}$`)});
        await click(summary);menus++;
        return page.locator('details.menu[open]');
      };
      if(workspace==='guided')await click(page.getByTestId('guided-next'));
      else await click(button(await openMenu('Текст'),'Импорт JSON'));
      dialogs++;
      await modal().getByRole('textbox',{name:'JSON',exact:true}).fill(JSON.stringify(fixture));
      await click(button(modal(),'Импортировать'));
      await modal().waitFor({state:'hidden'});
      if(workspace==='guided')await click(button(page,'Художественное оформление'));
      else await openMenu('Медиа');
      const chooser=page.waitForEvent('filechooser');
      await click(workspace==='guided'?page.getByTestId('guided-next'):page.locator('details.menu[open] label').filter({hasText:/^Фон$/}));
      await(await chooser).setFiles({name:'Forest fixture.png',mimeType:'image/png',buffer:art});
      await page.locator('.canvas [data-element] img').waitFor();
      if(workspace==='guided'){
        await click(button(page,'Размещение и проверка'));
        await click(page.getByTestId('guided-next'));
      }else await click(button(await openMenu('Текст'),'Последовательное размещение'));
      await draw(.1,.1,.8,.25);
      await page.locator('.canvas .line').first().waitFor();
      const stage=await page.locator('.stage').boundingBox();
      paths.push({workspace,clicks,menus,dialogs,gestures:1,
        stageAreaPx:Math.round(stage.width*stage.height),ms:Math.round(performance.now()-start)});
      await shot('route-'+workspace);
    }
    assert(paths[1].menus<paths[0].menus);
    findings.push({id:'comparable-route',paths});
  });
} finally {
  await writeFile(resolve(out,'report.json'),JSON.stringify({
    status:results.every(result=>result.status==='PASS')&&!errors.length?'PASS':'FAIL',
    results,errors,findings,actions:count,
  },null,2));
  await browser.close();
}
if(results.some(result=>result.status==='FAIL')||errors.length) process.exitCode=1;
