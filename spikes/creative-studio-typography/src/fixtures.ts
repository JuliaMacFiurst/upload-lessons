import type { Locale, RenderProfile, TextRegion, TypographyIntent } from "./contracts.js";

export const libraryProfile: RenderProfile = { id: "library", width: 900, height: 1350, devicePixelRatio: 1, engineVersion: "spike-dom-v1", requiredFonts: ["Arial"] };
export const pinterestProfile: RenderProfile = { id: "pinterest", width: 1000, height: 1500, devicePixelRatio: 1, engineVersion: "spike-dom-v1", requiredFonts: ["Arial"] };
export const intent: TypographyIntent = { fontFamily: "Arial, sans-serif", fontWeight: 700, minFontPx: 18, maxFontPx: 42, lineHeight: 1.24, letterSpacingPx: 0, paddingPx: 8, align: "start" };

export const craftRegion: TextRegion = { id: "craft-flow", geometry: { kind: "lasso", polygon: [{ x: .06, y: .08 }, { x: .94, y: .08 }, { x: .94, y: .88 }, { x: .60, y: .88 }, { x: .60, y: .96 }, { x: .06, y: .96 }], flowBoxes: [
  { id: "intro", order: 0, box: { x: .08, y: .10, width: .42, height: .18 } },
  { id: "steps", order: 1, box: { x: .08, y: .32, width: .35, height: .48 } },
  { id: "closing", order: 2, box: { x: .64, y: .70, width: .24, height: .14 } },
] } };
export const storyRegion: TextRegion = { id: "story-flow", geometry: { kind: "rect", outline: { x: .08, y: .12, width: .84, height: .76 }, flowBoxes: [
  { id: "story-a", order: 0, box: { x: .10, y: .16, width: .34, height: .22 } },
  { id: "story-b", order: 1, box: { x: .56, y: .52, width: .30, height: .24 } },
] } };
export const copy: Record<Locale, string> = {
  ru: "Девять шагов: вырежьте круги, приклейте ушки, добавьте улыбку и украсьте поделку яркими звёздами. Каждый шаг можно выполнять вместе с ребёнком.",
  en: "Nine steps: cut the circles, glue on the ears, add a smile, and decorate the craft with bright stars. Every step can be done together with a child.",
  he: "תשעה שלבים: גזרו עיגולים, הדביקו אוזניים, הוסיפו חיוך וקשטו את היצירה בכוכבים צבעוניים. כל שלב אפשר לעשות יחד עם ילד בן 7 (with glue).",
};
export const overflowText = "This deliberately long text repeats so that it cannot fit in a very small FlowBox at the configured minimum size. ".repeat(12);
export const complexHebrew = "בשלב 12 (עם glue) מוסיפים 3 כוכבים, פסיק ונקודה. אחר כך כותבים LapLapLa בזהירות — והסיפור ממשיך!";
