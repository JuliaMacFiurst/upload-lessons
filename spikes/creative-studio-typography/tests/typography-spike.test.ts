import test from "node:test";
import assert from "node:assert/strict";
import { craftRegion, complexHebrew, copy, intent, libraryProfile, overflowText, storyRegion } from "../src/fixtures.js";
import { boxInPolygon, validateTextRegion } from "../src/geometry.js";
import { reconstructText, resolveTextLayout } from "../src/typography.js";
import type { MeasurementAdapter, RenderProfile, TextRegion, TypographyIntent } from "../src/contracts.js";

const measure: MeasurementAdapter = { measure: (text, { fontPx, intent: style }) => Array.from(text).length * fontPx * 0.56 + Math.max(0, Array.from(text).length - 1) * style.letterSpacingPx };

test("geometry accepts ordered non-overlapping FlowBoxes", () => assert.equal(validateTextRegion(craftRegion).valid, true));
test("geometry rejects overlapping FlowBoxes", () => {
  const invalid: TextRegion = { ...storyRegion, geometry: { ...storyRegion.geometry, flowBoxes: [...storyRegion.geometry.flowBoxes, { id: "overlap", order: 2, box: { x: .2, y: .2, width: .3, height: .2 } }] } };
  assert.equal(validateTextRegion(invalid).valid, false);
});
test("geometry rejects a self-intersecting polygon", () => {
  const invalid: TextRegion = { ...craftRegion, geometry: { kind: "lasso", polygon: [{ x: .1, y: .1 }, { x: .9, y: .9 }, { x: .9, y: .1 }, { x: .1, y: .9 }], flowBoxes: craftRegion.geometry.flowBoxes } };
  assert.equal(validateTextRegion(invalid).valid, false);
});
const convex = [{ x: .1, y: .1 }, { x: .9, y: .1 }, { x: .9, y: .9 }, { x: .1, y: .9 }];
const uShaped = [{ x: .1, y: .1 }, { x: .9, y: .1 }, { x: .9, y: .9 }, { x: .65, y: .9 }, { x: .65, y: .35 }, { x: .35, y: .35 }, { x: .35, y: .9 }, { x: .1, y: .9 }];
test("polygon containment accepts a rectangle inside a convex lasso", () => assert.equal(boxInPolygon({ x: .2, y: .2, width: .2, height: .2 }, convex), true));
test("polygon containment accepts a rectangle inside a concave lasso arm", () => assert.equal(boxInPolygon({ x: .14, y: .42, width: .16, height: .22 }, uShaped), true));
test("polygon containment rejects the U-shaped cut-out even when all four corners are inside", () => {
  // The old corner-only implementation accepted this rectangle; its lower edge crosses the U cut-out.
  assert.equal(boxInPolygon({ x: .2, y: .2, width: .6, height: .25 }, uShaped), false);
});
test("polygon containment permits a FlowBox touching a lasso boundary", () => assert.equal(boxInPolygon({ x: .1, y: .2, width: .2, height: .2 }, convex), true));
test("polygon containment rejects a box partly outside", () => assert.equal(boxInPolygon({ x: .05, y: .2, width: .2, height: .2 }, convex), false));
test("polygon containment rejects a rectangle crossing a polygon edge", () => assert.equal(boxInPolygon({ x: .8, y: .2, width: .2, height: .2 }, convex), false));
test("polygon containment rejects a degenerate rectangle", () => assert.equal(boxInPolygon({ x: .2, y: .2, width: 0, height: .2 }, convex), false));
test("polygon containment rejects a self-intersecting polygon directly", () => assert.equal(boxInPolygon({ x: .2, y: .2, width: .1, height: .1 }, [{ x: .1, y: .1 }, { x: .9, y: .9 }, { x: .9, y: .1 }, { x: .1, y: .9 }]), false));
for (const locale of ["ru", "en", "he"] as const) test(`${locale} fits and preserves every source character`, () => {
  const result = resolveTextLayout(copy[locale], locale, craftRegion, intent, libraryProfile, measure);
  assert.equal(result.status, "fits"); assert.equal(reconstructText(result), copy[locale]); assert.ok(result.lines.length > 1);
});
test("mixed Hebrew bidi stays RTL and preserves source characters across FlowBoxes", () => {
  const result = resolveTextLayout(complexHebrew, "he", storyRegion, intent, libraryProfile, measure);
  assert.equal(result.status, "fits"); assert.equal(result.metadata.direction, "rtl"); assert.equal(reconstructText(result), complexHebrew);
});
test("overflow never reduces below the configured minimum", () => {
  const tiny = { ...storyRegion, geometry: { kind: "rect" as const, outline: { x: 0, y: 0, width: .2, height: .08 }, flowBoxes: [{ id: "tiny", order: 0, box: { x: 0, y: 0, width: .2, height: .08 } }] } };
  const result = resolveTextLayout(overflowText, "en", tiny, intent, libraryProfile, measure);
  assert.equal(result.status, "overflow"); assert.equal(result.effectiveFontPx, intent.minFontPx); assert.equal(reconstructText(result), overflowText);
});
test("equal inputs yield an equal deterministic result", () => {
  assert.deepEqual(resolveTextLayout(copy.ru, "ru", craftRegion, intent, libraryProfile, measure), resolveTextLayout(copy.ru, "ru", craftRegion, intent, libraryProfile, measure));
});

test('vertical reserve allows allocation across three differently sized runs without losing graphemes', () => {
 const text='אֶב\nB\nВ\nD\nE';
 const box={x:0,y:0,width:1,height:1};
 const region: TextRegion={id:'reserve',geometry:{kind:'rect',outline:box,flowBoxes:[
  {id:'a',order:0,box:{x:0,y:0,width:.3,height:.19}},
  {id:'b',order:1,box:{x:0,y:.30,width:.6,height:.28}},
  {id:'c',order:2,box:{x:0,y:.65,width:1,height:.35}},
 ]}};
 const intent: TypographyIntent={fontFamily:'Test',fontWeight:400,minFontPx:10,maxFontPx:10,lineHeight:1,paddingPx:1,letterSpacingPx:0,align:'start'};
 const profile: RenderProfile={id:'library',width:400,height:100,requiredFonts:[],devicePixelRatio:1,engineVersion:'test'};
 const result=resolveTextLayout(text,'he',region,intent,profile,{measure:value=>value.length*5},.15);
 assert.equal(result.status,'fits');
 assert.equal(reconstructText(result),text);
 assert.deepEqual(result.lines.map(line=>line.flowBoxId),['a','b','b','c','c']);
});
