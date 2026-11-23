import { complexHebrew, copy, craftRegion, intent, libraryProfile, overflowText, pinterestProfile, storyRegion } from "../src/fixtures.js";
import { resolveTextLayout } from "../src/typography.js";
import type { Locale, MeasurementAdapter, RenderProfile } from "../src/contracts.js";

declare global {
  interface Window {
    htmlToImage: { toBlob(node: HTMLElement, options: Record<string, unknown>): Promise<Blob | null> };
  }
}

const preview = document.querySelector<HTMLDivElement>("#preview")!;
const diagnostics = document.querySelector<HTMLPreElement>("#diagnostics")!;
const status = document.querySelector<HTMLElement>("#status")!;
let locale: Locale = "ru"; let profile: RenderProfile = libraryProfile; let lastResult: ReturnType<typeof resolveTextLayout> | null = null;
const overflowMode = new URLSearchParams(location.search).get("fixture") === "overflow";
const complexHebrewMode = new URLSearchParams(location.search).get("fixture") === "complex-hebrew";
const activeRegion = overflowMode ? { id: "overflow", geometry: { kind: "rect" as const, outline: { x: 0.1, y: 0.1, width: .22, height: .09 }, flowBoxes: [{ id: "tiny", order: 0, box: { x: 0.1, y: 0.1, width: .22, height: .09 } }] } } : craftRegion;
const resolvedRegion = complexHebrewMode ? storyRegion : activeRegion;
const activeText = () => overflowMode ? overflowText : complexHebrewMode ? complexHebrew : copy[locale];
const ui = {
  ru: { title: "Типографический spike", export: "Экспорт PNG", blocked: "Экспорт заблокирован: текст не помещается.", font: "Экспорт заблокирован: шрифт не загружен.", exported: "Экспортировано" },
  en: { title: "Typography spike", export: "Export PNG", blocked: "Export blocked: text does not fit.", font: "Export blocked: font is not loaded.", exported: "Exported" },
  he: { title: "ניסוי טיפוגרפיה", export: "ייצוא PNG", blocked: "הייצוא נחסם: הטקסט אינו מתאים.", font: "הייצוא נחסם: הגופן לא נטען.", exported: "יוצא" },
} as const;

const measure: MeasurementAdapter = { measure(text, { fontPx, intent: style, direction }) { const span = document.createElement("span"); span.style.cssText = `position:fixed;visibility:hidden;white-space:pre;font-family:${style.fontFamily};font-size:${fontPx}px;font-weight:${style.fontWeight};letter-spacing:${style.letterSpacingPx}px;direction:${direction}`; span.textContent = text; document.body.append(span); const width = span.getBoundingClientRect().width; span.remove(); return width; } };

function render() {
  lastResult = resolveTextLayout(activeText(), locale, resolvedRegion, intent, profile, measure);
  document.documentElement.lang = locale; document.querySelector("h1")!.textContent = ui[locale].title; document.querySelector<HTMLButtonElement>("#export")!.textContent = ui[locale].export;
  preview.innerHTML = '<div class="decor one"></div><div class="decor two"></div><img alt="Local fixture illustration A" class="fixture-image fixture-image-a" src="./assets/photo-a.svg"><img alt="Local fixture illustration B" class="fixture-image fixture-image-b" src="./assets/photo-b.svg">';
  preview.dataset.layoutStatus = lastResult.status;
  // The document is measured in the export profile's logical pixels; the preview is a scaled view of that document.
  const previewScale = preview.getBoundingClientRect().width / profile.width;
  const boxes = new Map(resolvedRegion.geometry.flowBoxes.map((flow) => [flow.id, flow]));
  for (const flow of resolvedRegion.geometry.flowBoxes) { const element = document.createElement("div"); element.className = "flow"; element.dataset.flow = flow.id; element.style.left = `${flow.box.x * 100}%`; element.style.top = `${flow.box.y * 100}%`; element.style.width = `${flow.box.width * 100}%`; element.style.height = `${flow.box.height * 100}%`; element.style.padding = `${intent.paddingPx * previewScale}px`; element.dir = lastResult.metadata.direction; preview.append(element); }
  for (const line of lastResult.lines) { const flow = boxes.get(line.flowBoxId)!; const target = preview.querySelector<HTMLElement>(`[data-flow="${flow.id}"]`)!; const element = document.createElement("span"); element.className = "flow-line"; element.dataset.start = String(line.startOffset); element.dataset.end = String(line.endOffset); element.dataset.lineIndex = String(line.lineIndex); element.style.top = `${intent.paddingPx * previewScale + line.lineIndex * lastResult.effectiveFontPx! * intent.lineHeight * previewScale}px`; element.style.left = `${intent.paddingPx * previewScale}px`; element.style.right = `${intent.paddingPx * previewScale}px`; element.style.fontFamily = intent.fontFamily; element.style.fontWeight = String(intent.fontWeight); element.style.fontSize = `${lastResult.effectiveFontPx! * previewScale}px`; element.style.lineHeight = String(intent.lineHeight); element.style.letterSpacing = `${intent.letterSpacingPx * previewScale}px`; element.textContent = line.text; target.append(element); }
  const overflow = lastResult.status === "overflow" ? ` — ${lastResult.remainingText.length}` : "";
  status.textContent = `${locale.toUpperCase()} · ${profile.id} · ${lastResult.status}${overflow}`;
  diagnostics.textContent = JSON.stringify({ ...lastResult, lines: lastResult.lines.map(({ text, ...line }) => ({ ...line, text })) }, null, 2);
  document.querySelectorAll<HTMLButtonElement>("[data-locale], [data-profile]").forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.locale === locale || button.dataset.profile === profile.id)));
}

document.querySelectorAll<HTMLButtonElement>("[data-locale]").forEach((button) => button.addEventListener("click", () => { locale = button.dataset.locale as Locale; render(); }));
document.querySelectorAll<HTMLButtonElement>("[data-profile]").forEach((button) => button.addEventListener("click", () => { profile = button.dataset.profile === "pinterest" ? pinterestProfile : libraryProfile; render(); }));
document.querySelector<HTMLButtonElement>("#export")!.addEventListener("click", async () => {
  if (!lastResult || lastResult.status !== "fits") { status.textContent = ui[locale].blocked; return; }
  await document.fonts.ready;
  if (!document.fonts.check(`${lastResult.effectiveFontPx}px Arial`)) { status.textContent = ui[locale].font; return; }
  const blob = await window.htmlToImage.toBlob(preview, { pixelRatio: profile.width / preview.getBoundingClientRect().width, backgroundColor: "#fbfaf5", cacheBust: true });
  if (!blob) throw new Error("PNG export returned no Blob");
  const url = URL.createObjectURL(blob); const a = document.createElement("a"); a.href = url; a.download = `spike-${profile.id}-${locale}.png`; a.click(); URL.revokeObjectURL(url); status.textContent = `${ui[locale].exported} ${locale.toUpperCase()} (${blob.size} bytes)`;
});

await document.fonts.ready; render();
