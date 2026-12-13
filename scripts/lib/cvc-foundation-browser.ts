import { defaultTypographyPolicy, isCapacityStale, measureProjectCapacity, type TypographyPolicy } from '../../lib/creative-studio/cvc/capacity';
import { domMeasurement } from '../../lib/creative-studio/dom-measurement';
import { loadProject, saveProject } from '../../lib/creative-studio/storage';
import { reconstructText, resolveTextLayout } from '../../spikes/creative-studio-typography/src/typography';
import { fixtureProject } from './cvc-foundation-fixture';

function check(value: unknown, message: string): asserts value {
  if (!value) throw Error(message);
}

const experiment = { ...defaultTypographyPolicy, intent: {...defaultTypographyPolicy.intent} };
const box = { x: .1, y: .1, width: .3, height: .65 };
const rect = {x:0, y:0, width:1, height:1};
const region = { id:'cvc-existing-region', geometry:{kind:'rect' as const,outline:rect,flowBoxes:[{id:'flow',order:0,box:rect}]} };

async function browserSuite() {
  const started = performance.now();
  const project = fixtureProject();
  const complex = fixtureProject(true);
  const original = JSON.stringify(complex.sourceContent);
  const forest = await measureProjectCapacity(project);
  const full = await measureProjectCapacity(complex);
  check(JSON.stringify(complex.sourceContent) === original, 'Canonical text changed');
  const rows = full.pages[0].fields.flatMap(field => field.profiles);
  check(rows.length === 396 && full.pages[0].fields.length === 22, 'Synthetic coverage should be 22 × 3 × 3 × 2');
  check(rows.every(row => row.complete), `Synthetic evidence missing: ${JSON.stringify(full.diagnostics)}`);
  check(rows.some(row => row.locale === 'he' && row.typography.direction === 'rtl' && row.status === 'fits'), 'No Hebrew RTL proof');
  check(forest.pages[0].fields.flatMap(field => field.profiles).every(row => row.complete), 'Forest evidence incomplete');
  const config = {engineVersion:'qa-v1',widthFractions:[.3,.5]};
  const baseline = await measureProjectCapacity(project, {config});
  const same = await measureProjectCapacity({...project,revision:88,workspace:{locale:'he'}}, {config});
  check(!isCapacityStale(baseline, same), 'UI changes invalidate evidence');
  check(isCapacityStale(baseline, await measureProjectCapacity(project, {config:{...config, engineVersion:'qa-v2'}})), 'Engine version did not invalidate');
  check(isCapacityStale(baseline, await measureProjectCapacity(project, {config, locales:['ru','en']})), 'Locale selection did not invalidate');
  check(isCapacityStale(baseline, await measureProjectCapacity(project, {config, policy:{...experiment,reserveRatio:.25}})), 'Changed policy did not invalidate');

  const varied = fixtureProject();
  const field = varied.sourceContent.fields[1];
  field.values.en = 'UnbrokenToken'.repeat(30);
  const strict: TypographyPolicy = {...experiment, wrapping:'preserve-tokens'};
  const narrow = await measureProjectCapacity(varied, {locales:['en'],policy:strict,config:{...config,widthFractions:[.19,.28]}});
  check(narrow.pages[0].fields[1].profiles.every(row => row.status === 'overflow'), 'Long unbreakable token reported as fit');
  check(narrow.diagnostics.some(issue => issue.code === 'no-tested-capacity'), 'Missing long-token diagnosis');

  const resized = {...project,document:{pages:project.document.pages.map(page=>({...page,width:600,height:900}))}};
  check(isCapacityStale(baseline, await measureProjectCapacity(resized, {config})), 'Canvas change did not invalidate');
  const edited = structuredClone(project);
  edited.sourceContent.fields[0].values.en += ' ';
  check(isCapacityStale(baseline, await measureProjectCapacity(edited, {config})), 'Verbatim text change did not invalidate');

  const absent = await measureProjectCapacity(project, { locales:['en'], policy:{...experiment,intent:{...experiment.intent,fontFamily:'Fake QA font'}} });
  check(absent.diagnostics.some(issue => issue.code === 'font-asset-unverified'), 'Unknown asset reported as fit');
  const healthy = await measureProjectCapacity(project, {locales:['en'],config});
  const originalFetch = window.fetch;
  let broken;
  try {
    window.fetch = async () => new Response('', {status:404});
    broken = await measureProjectCapacity(project, {locales:['en'],config});
  } finally {
    window.fetch = originalFetch;
  }
  check(broken.diagnostics.some(issue => issue.code === 'font-load-unverified') && isCapacityStale(healthy, broken), 'Font load failure undetected');
  try {
    await measureProjectCapacity(project, {config:{...config,widthFractions:[-1]}});
    throw Error('Accepted nonpositive width');
  } catch (error) {
    check(error instanceof Error && error.message === 'Invalid capacity configuration', 'Invalid width not rejected');
  }

  const graphics = fixtureProject();
  graphics.sourceContent.fields[0].values.en = 'Cafe\u0301 — 123 and text 🙂';
  const unicode = await measureProjectCapacity(graphics, {locales:['en']});
  check(unicode.diagnostics.some(issue => issue.code === 'glyph-coverage-unverified'), 'Unverified emoji fallback accepted');
  const unicodeText = graphics.sourceContent.fields[0].values.en;
  const unicodeLayout = resolveTextLayout(unicodeText, 'en', region, {...experiment.intent, minFontPx:18,maxFontPx:18},
    {id:'library',width:140,height:330,requiredFonts:['Nunito'],engineVersion:'qa',devicePixelRatio:1}, domMeasurement);
  check(reconstructText(unicodeLayout) === unicodeText && unicodeLayout.lines.every(line => !/^\p{Mark}/u.test(line.text)), 'Studio split or lost a grapheme');

  const a = await measureProjectCapacity(project, {locales:['en'], policy:experiment});
  const b = await measureProjectCapacity(project, {locales:['en'], policy:{...experiment, reserveRatio:0}});
  const plain = b.pages[0].fields[0].profiles[0];
  const reserve = a.pages[0].fields[0].profiles[0];
  check(reserve.requiredHeightPx! > plain.requiredHeightPx! &&
    Math.abs(reserve.requiredHeightPx! - 16 - (plain.requiredHeightPx! - 16) * 1.15) < .01, 'Reserve or padding counted twice');
  const typography = {...experiment.intent,paddingPx:20,letterSpacingPx:1.5,lineHeight:1.7};
  const c = await measureProjectCapacity(project, {locales:['en'], policy:{...experiment,intent:typography}});
  check(c.pages[0].fields[0].profiles[0].usefulWidthPx === 230 && isCapacityStale(a,c), 'Typography metrics did not change input');
  const alternative = await measureProjectCapacity(project, {locales:['en'], policy:{
    ...experiment,intent:{...experiment.intent,fontFamily:'Amatic SC, Arial, sans-serif'},
  }});
  check(isCapacityStale(a, alternative) && alternative.pages[0].fields[0].profiles[0].font?.sha256 !== reserve.font?.sha256, 'Font SHA did not change');

  const saved = await saveProject(complex, null);
  const loaded = await loadProject(complex.id, complex.ownerId);
  check(JSON.stringify(loaded.cvcFoundation) === JSON.stringify(complex.cvcFoundation), 'IndexedDB lost optional state');
  check(JSON.stringify(loaded.sourceContent) === original && saved.revision === loaded.revision, 'IndexedDB altered source');

  project.workspace = {locale:'en'};
  const page = project.document.pages[0];
  const intent = {...experiment.intent, mode:'manual' as const,fontPx:42, paddingPx:11, letterSpacingPx:1.25};
  page.elements.push({id:'cvc-render-layer',fieldId:'step-1',kind:'text',box,rotation:0,typography:intent,region,visible:true,locked:false,z:0});
  await saveProject(project, null);
  const exact = await measureProjectCapacity(project, {locales:['en'], exact:{fieldId:'step-1',pageId:page.id,geometry:{box,rotation:0,region}}});
  const exactRow = exact.pages[0].fields[1].profiles[0];
  check(exactRow.status === 'fits' && exactRow.kind === 'exact-region', 'Exact box did not fit');
  const polygon = { ...region,geometry:{kind:'lasso' as const,polygon:[{x:0,y:0},{x:1,y:0},{x:1,y:1},{x:0,y:1}],
    flowBoxes:[
      {id:'first',order:0,box:{x:.05,y:.02,width:.9,height:.18}},
      {id:'second',order:1,box:{x:.05,y:.25,width:.9,height:.70}},
    ]} };
  const rotated = await measureProjectCapacity(project, {locales:['en'], exact:{fieldId:'step-1',pageId:page.id,geometry:{box,rotation:8,region:polygon}}});
  check(rotated.pages[0].fields[1].profiles[0].flows?.length === 2, 'Rotated polygon flow geometry was not measured');
  return {forest, full, checks:{
    rows:rows.length, fields:full.pages[0].fields.length, ms:Math.round(performance.now()-started),
    widthRange:[...new Set(rows.map(row=>row.usefulWidthPx))], fits:rows.filter(row=>row.status==='fits').length,
    exactRow, longToken:narrow.diagnostics.find(issue=>issue.code==='no-tested-capacity'),
    missingFont:broken.diagnostics.find(issue=>issue.code==='font-load-unverified'),
  }};
}

async function compareEditor(expected: number) {
  const select = [...document.querySelectorAll('select')].find(node => [...node.options].some(option => option.value === 'forest-workshop'));
  check(select, 'Stored project was not offered in normal editor');
  select.value = 'forest-workshop';
  select.dispatchEvent(new Event('change', {bubbles:true}));
  for (let attempt = 0; attempt < 100; attempt++) {
    const lines = [...document.querySelectorAll('[data-element="cvc-render-layer"] .line')];
    if (lines.length) {
      check(lines.length === expected, `Editor layout line count ${lines.length} != evidence ${expected}`);
      check(lines.map(line => line.textContent).join('') === 'Prepare the materials.', 'Editor lost canonical text');
      check(lines.every(line => getComputedStyle(line).direction === 'ltr'), 'Editor changed line direction');
      return {lines:lines.map(line=>line.textContent)};
    }
    await new Promise(resolve => setTimeout(resolve, 60));
  }
  throw Error('Editor did not render the stored project');
}

Object.assign(window, { cvcQa: { browserSuite, compareEditor } });
