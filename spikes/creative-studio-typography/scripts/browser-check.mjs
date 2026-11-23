import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const { copy } = await import("../browser/dist/src/fixtures.js");
const artifactDir = fileURLToPath(new URL("../artifacts/", import.meta.url));
await mkdir(artifactDir, { recursive: true });

function pngSize(buffer) {
  if (buffer.toString("ascii", 1, 4) !== "PNG") throw new Error("Export is not a PNG.");
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

const browser = await chromium.launch({ headless: true, executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
const errors = [];
page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
page.on("pageerror", (error) => errors.push(String(error)));
await page.goto("http://127.0.0.1:4173/spikes/creative-studio-typography/browser/index.html", { waitUntil: "networkidle" });
await page.waitForFunction(() => document.querySelector("#preview")?.dataset.layoutStatus === "fits");
const mobile = await page.evaluate(() => ({ bodyWidth: document.documentElement.scrollWidth, viewportWidth: window.innerWidth, fontLoaded: document.fonts.check("20px Arial"), status: document.querySelector("#status")?.textContent }));
if (mobile.bodyWidth > mobile.viewportWidth) throw new Error(`Mobile UI overflows horizontally: ${mobile.bodyWidth} > ${mobile.viewportWidth}`);
if (!mobile.fontLoaded) throw new Error("Arial failed document.fonts.check.");
const missingFontDetected = await page.evaluate(async () => {
  try { await new FontFace("CreativeStudioIntentionalMissingFont", "url(data:font/ttf;base64,AA==)").load(); return false; }
  catch { return true; }
});
if (!missingFontDetected) throw new Error("Missing-font detection did not fail closed.");

const outputs = [];
const boundsResults = [];
const toleranceLogicalPx = 1;
async function assertActualTextBounds(currentPage, profile, locale) {
  const report = await currentPage.evaluate((tolerance) => {
    const preview = document.querySelector("#preview"); const previewRect = preview.getBoundingClientRect();
    const scale = previewRect.width / (document.querySelector("#status").textContent.includes("pinterest") ? 1000 : 900);
    const lines = [...document.querySelectorAll(".flow-line")]; const failures = []; const rows = [];
    for (const line of lines) {
      const flow = line.parentElement; const range = document.createRange(); range.selectNodeContents(line);
      const actual = [...range.getClientRects()]; const flowRect = flow.getBoundingClientRect();
      for (const rect of actual) {
        const logical = { left: (rect.left - previewRect.left) / scale, top: (rect.top - previewRect.top) / scale, right: (rect.right - previewRect.left) / scale, bottom: (rect.bottom - previewRect.top) / scale };
        const allowed = { left: (flowRect.left - previewRect.left) / scale, top: (flowRect.top - previewRect.top) / scale, right: (flowRect.right - previewRect.left) / scale, bottom: (flowRect.bottom - previewRect.top) / scale };
        const fits = logical.left >= allowed.left - tolerance && logical.right <= allowed.right + tolerance && logical.top >= allowed.top - tolerance && logical.bottom <= allowed.bottom + tolerance;
        if (!fits) failures.push(`Out of bounds: ${line.textContent}`);
        rows.push({ flowBox: flow.dataset.flow, lineIndex: line.dataset.lineIndex, text: line.textContent, measured: logical, allowed, tolerance, pass: fits });
      }
      if (flow.scrollWidth > flow.clientWidth + .5 || flow.scrollHeight > flow.clientHeight + .5) failures.push(`CSS clipping in ${flow.dataset.flow}`);
    }
    const byLogicalLine = new Map(); for (const row of rows) { const key = `${row.flowBox}:${row.lineIndex}`; const list = byLogicalLine.get(key) || []; list.push(row); byLogicalLine.set(key, list); }
    const lineBounds = [...byLogicalLine.entries()].map(([key, fragments]) => ({ key, flowBox: fragments[0].flowBox, lineIndex: Number(fragments[0].lineIndex), top: Math.min(...fragments.map((row) => row.measured.top)), bottom: Math.max(...fragments.map((row) => row.measured.bottom)) }));
    const byFlow = new Map(); for (const row of lineBounds) { const list = byFlow.get(row.flowBox) || []; list.push(row); byFlow.set(row.flowBox, list); }
    for (const [flow, linesForFlow] of byFlow) { linesForFlow.sort((a, b) => a.lineIndex - b.lineIndex); for (let i = 0; i < linesForFlow.length - 1; i += 1) if (linesForFlow[i].bottom > linesForFlow[i + 1].top + tolerance) failures.push(`Overlapping lines in ${flow}`); }
    return { rows, failures };
  }, toleranceLogicalPx);
  if (report.failures.length) throw new Error(`Text bounds failed for ${locale}/${profile}: ${report.failures.join("; ")}`);
  boundsResults.push(...report.rows.map((row) => ({ locale, profile, ...row })));
}
for (const profile of ["library", "pinterest"]) {
  await page.getByRole("button", { name: profile === "library" ? "Library" : "Pinterest" }).tap();
  for (const locale of ["ru", "en", "he"]) {
    await page.locator(`[data-locale="${locale}"]`).tap();
    await page.waitForFunction(() => document.querySelector("#preview")?.dataset.layoutStatus === "fits");
    const semantics = await page.evaluate(() => {
      const lines = [...document.querySelectorAll(".flow-line")];
      return { direction: document.querySelector(".flow")?.getAttribute("dir"), joined: lines.map((line) => line.textContent).join(""), lineCount: lines.length };
    });
    if (locale === "he" && semantics.direction !== "rtl") throw new Error("Hebrew preview is not RTL.");
    if (semantics.lineCount < 2) throw new Error(`${locale} did not flow over multiple lines.`);
    if (semantics.joined !== copy[locale]) throw new Error(`${locale} preview lost or duplicated text while flowing.`);
    await assertActualTextBounds(page, profile, locale);
    const download = page.waitForEvent("download"); await page.locator("#export").tap(); const file = await download;
    const target = join(artifactDir, `spike-${profile}-${locale}.png`); await file.saveAs(target);
    const size = pngSize(await readFile(target)); const expected = profile === "library" ? { width: 900, height: 1350 } : { width: 1000, height: 1500 };
    if (size.width !== expected.width || size.height !== expected.height) throw new Error(`Unexpected ${profile} PNG dimensions ${size.width}x${size.height}.`);
    outputs.push({ profile, locale, ...size, bytes: (await readFile(target)).byteLength, direction: semantics.direction, joinedLength: semantics.joined.length });
  }
}
await page.screenshot({ path: join(artifactDir, "preview-pinterest-he.png"), fullPage: true });
const negativeBoundsPage = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
await negativeBoundsPage.goto("http://127.0.0.1:4173/spikes/creative-studio-typography/browser/index.html", { waitUntil: "networkidle" });
await negativeBoundsPage.evaluate(() => { const flow = document.querySelector(".flow"); const line = document.createElement("span"); line.className = "flow-line"; line.dataset.lineIndex = "999"; line.style.cssText = "position:absolute;top:0;left:0;right:auto;white-space:pre;font:700 18px Arial"; line.textContent = "This line is intentionally much wider than its FlowBox."; flow.append(line); });
let negativeBoundsDetected = false;
try { await assertActualTextBounds(negativeBoundsPage, "library", "negative-width"); } catch { negativeBoundsDetected = true; }
if (!negativeBoundsDetected) throw new Error("Actual-width negative test was not detected by browser bounds checks.");
await negativeBoundsPage.close();
const complexPage = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
await complexPage.goto("http://127.0.0.1:4173/spikes/creative-studio-typography/browser/index.html?fixture=complex-hebrew", { waitUntil: "networkidle" });
await complexPage.locator('[data-locale="he"]').tap(); await complexPage.waitForFunction(() => document.querySelector("#preview")?.dataset.layoutStatus === "fits");
const complexLogical = await complexPage.evaluate(() => ({ text: [...document.querySelectorAll(".flow-line")].map((line) => line.textContent).join(""), direction: document.querySelector(".flow")?.getAttribute("dir") }));
if (complexLogical.text !== "בשלב 12 (עם glue) מוסיפים 3 כוכבים, פסיק ונקודה. אחר כך כותבים LapLapLa בזהירות — והסיפור ממשיך!") throw new Error("Complex Hebrew lost text between FlowBoxes.");
if (complexLogical.direction !== "rtl") throw new Error("Complex Hebrew flow is not RTL.");
await assertActualTextBounds(complexPage, "library", "he-complex");
const complexDownload = complexPage.waitForEvent("download"); await complexPage.locator("#export").tap(); await (await complexDownload).saveAs(join(artifactDir, "complex-hebrew-flow.png"));
await complexPage.close();
const referencePage = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
await referencePage.goto("http://127.0.0.1:4173/spikes/creative-studio-typography/browser/reference-bidi.html", { waitUntil: "networkidle" });
await referencePage.screenshot({ path: join(artifactDir, "complex-hebrew-reference.png"), fullPage: true });
const reference = await referencePage.locator("#reference-text").evaluate((node) => ({ text: node.textContent, direction: getComputedStyle(node).direction }));
if (reference.direction !== "rtl" || !reference.text.includes("LapLapLa") || !reference.text.includes("12")) throw new Error("Native RTL reference was not rendered as expected.");
await referencePage.close();
await page.setViewportSize({ width: 844, height: 390 });
await page.waitForTimeout(100);
const landscape = await page.evaluate(() => ({ bodyWidth: document.documentElement.scrollWidth, viewportWidth: window.innerWidth }));
if (landscape.bodyWidth > landscape.viewportWidth) throw new Error(`Landscape UI overflows horizontally: ${landscape.bodyWidth} > ${landscape.viewportWidth}`);
const overflowPage = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
await overflowPage.goto("http://127.0.0.1:4173/spikes/creative-studio-typography/browser/index.html?fixture=overflow", { waitUntil: "networkidle" });
await overflowPage.waitForFunction(() => document.querySelector("#preview")?.dataset.layoutStatus === "overflow");
await overflowPage.locator("#export").tap();
const overflowStatus = await overflowPage.locator("#status").textContent();
if (!overflowStatus?.includes("заблокирован")) throw new Error("Overflow fixture did not block PNG export.");
await overflowPage.close();
await browser.close();
await writeFile(join(artifactDir, "text-bounds-results.json"), JSON.stringify({ toleranceLogicalPx, boundsResults }, null, 2));
console.log(JSON.stringify({ mobile, landscape, missingFontDetected, negativeBoundsDetected, overflowStatus, outputs, boundsRows: boundsResults.length, complexLogical, reference, errors }, null, 2));
if (errors.length) process.exitCode = 1;
