import { createProject } from '../../lib/creative-studio/core';
import { defaultTypographyPolicy, measureProjectCapacity } from '../../lib/creative-studio/cvc/capacity';
import { fixtureProject, syntheticWorkshop } from '../../scripts/lib/cvc-foundation-fixture';

async function investigate() {
  const project = createProject('browser-test-admin');
  const page = project.document.pages[0];
  const text = 'Alpha\nBeta\nGamma';
  project.sourceContent.fields = [{id:'reserve', values:{ru:text,en:text,he:text}}];
  const first = {x:0,y:0,width:1,height:.28};
  const second = {x:0,y:.4,width:1,height:.6};
  const geometry = {
    box:{x:.1,y:.1,width:.6,height:100/page.height}, rotation:0,
    region:{id:'reserve-flow',geometry:{kind:'rect' as const,outline:{x:0,y:0,width:1,height:1},
      flowBoxes:[{id:'first',order:0,box:first},{id:'second',order:1,box:second}]}},
  };
  // At 10 px, each line with reserve needs 11.5 px. The 28/60 px flows can
  // hold 2+1 with room. Five lines make the default allocation 2+3; tune first
  // to 21 px to exercise the difference between raw and reserved line counts.
  project.sourceContent.fields[0].values.en += '\nDelta\nEpsilon';
  first.height = .21;
  const policy = {...defaultTypographyPolicy,intent:{...defaultTypographyPolicy.intent,
    minFontPx:10,maxFontPx:10,lineHeight:1,paddingPx:0}};
  const report = await measureProjectCapacity(project,{locales:['en'],policy,
    exact:{fieldId:'reserve',pageId:page.id,geometry}});
  const row = report.pages[0].fields[0].profiles[0];
  const constrained = structuredClone(geometry);
  constrained.region.geometry.flowBoxes[0].box.height=.19;
  const control = await measureProjectCapacity(project,{locales:['en'],policy,
    exact:{fieldId:'reserve',pageId:page.id,geometry:constrained}});
  const alternative = control.pages[0].fields[0].profiles[0];
  const exactProbe = async (testGeometry: typeof geometry, testPolicy: typeof policy) => {
    const result = await measureProjectCapacity(project,{locales:['en'],policy:testPolicy,
      exact:{fieldId:'reserve',pageId:page.id,geometry:testGeometry}});
    return result.pages[0].fields[0].profiles[0];
  };
  const noReserve = await exactProbe(geometry,{...policy,reserveRatio:0});
  const padding = await exactProbe(geometry,{...policy,intent:{...policy.intent,paddingPx:4}});
  const short = structuredClone(geometry);
  short.region.geometry.flowBoxes[1].box.height=.3;
  const overflow = await exactProbe(short,policy);
  const demo = fixtureProject();
  const demoPage = demo.document.pages[0];
  const exact = {fieldId:'heading',pageId:demoPage.id,geometry:{...geometry,rotation:0}};
  const before = await measureProjectCapacity(demo,{locales:['en'],policy,exact});
  demo.sourceContent.fields[0].values.en += ' ';
  const after = await measureProjectCapacity(demo,{locales:['en'],policy,exact});
  return {reserve:{
    noReserve:noReserve.flows?.map(flow=>flow.lineCount),padding:padding.flows?.map(flow=>flow.lineCount),realOverflow:overflow.status,
    status:row.status,diagnostics:row.diagnostics,flows:row.flows,
    feasibleAllocation:alternative.flows?.map(flow=>flow.lineCount), alternativeStatus:alternative.status,
    verifiedAlternative: row.flows?.every((flow,index)=>[1,4][index]*11.5 <= flow.availableHeightPx),
  },stale:before.inputDigest!==after.inputDigest, synthetic:syntheticWorkshop.items.length};
}

Object.assign(window,{cvc1r:{investigate,syntheticWorkshop}});
