import fontList from "@/show/fontList.json";

/** Daftar font bawaan & aturan @font-face (aman dipakai di server maupun browser). */
export type FontFaceDef = { file: string; weight: string };
export type FontDef = { id: string; label: string; group: string; serif: boolean; precache?: boolean; faces: FontFaceDef[] };
export type CustomFont = { id: string; name: string; size: number };

export const FONTS = fontList as FontDef[];
export const FONT_GROUPS = [...new Set(FONTS.map((f) => f.group))];
/** Awalan nama keluarga font upload (supaya tidak bentrok dengan font bawaan). */
export const CUSTOM_PREFIX = "UF-";
export const MAX_FONT_MB = 5;

const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
export const fontUrl = (file: string) => `${BASE}/fonts/${file}`;

/** Aturan @font-face untuk semua font bawaan (browser hanya mengunduh yang benar-benar dipakai). */
export function fontFaceCss(): string {
  return FONTS.flatMap((f) => f.faces.map((x) => `@font-face{font-family:"${f.id}";src:url(${fontUrl(x.file)}) format("woff2");font-weight:${x.weight};font-display:block}`)).join("\n");
}

