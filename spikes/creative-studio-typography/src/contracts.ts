export type Locale = "ru" | "en" | "he";

export type UnitBox = { x: number; y: number; width: number; height: number };
export type Point = { x: number; y: number };

export type FlowBox = { id: string; order: number; box: UnitBox };

export type TextRegion = {
  id: string;
  geometry:
    | { kind: "rect"; outline: UnitBox; flowBoxes: FlowBox[] }
    | { kind: "lasso"; polygon: Point[]; flowBoxes: FlowBox[] };
};

export type TypographyIntent = {
  mode?: "auto" | "manual";
  fontPx?: number;
  color?: string;
  italic?: boolean;
  direction?: "auto" | "ltr" | "rtl";
  fontFamily: string;
  fontWeight: number;
  minFontPx: number;
  maxFontPx: number;
  lineHeight: number;
  letterSpacingPx: number;
  paddingPx: number;
  align: "start" | "center" | "end";
};

export type RenderProfile = {
  id: "library" | "pinterest";
  width: number;
  height: number;
  devicePixelRatio: number;
  engineVersion: string;
  requiredFonts: string[];
};

export type LayoutLine = {
  text: string;
  startOffset: number;
  endOffset: number;
  flowBoxId: string;
  lineIndex: number;
};

export type DerivedLayoutResult = {
  status: "fits" | "overflow" | "invalid";
  effectiveFontPx: number | null;
  lines: LayoutLine[];
  remainingText: string;
  warnings: string[];
  metadata: {
    locale: Locale;
    direction: "ltr" | "rtl";
    profileId: RenderProfile["id"];
    profileSize: { width: number; height: number };
    engineVersion: string;
    inputFingerprint: string;
  };
};

export type MeasurementAdapter = {
  measure(text: string, options: { fontPx: number; intent: TypographyIntent; direction: "ltr" | "rtl" }): number;
};
