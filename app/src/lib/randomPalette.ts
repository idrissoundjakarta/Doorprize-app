import type { Palette } from "@/engine/types";
import { contrast, hexToRgb, rgbToHex } from "./color";

/**
 * "Acak warna": membuat kombinasi warna yang serasi sebagai referensi mix & match.
 * Kalau warna KV tersedia, warna dasar diambil dari KV supaya hasilnya mendekati identitas klien.
 * Teks selalu dijaga terbaca (kontras cukup terhadap background).
 */

type Hsl = [number, number, number]; // h 0-360, s 0-1, l 0-1

function hslToHex([h, s, l]: Hsl): string {
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    const a = s * Math.min(l, 1 - l);
    return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  };
  return rgbToHex([f(0), f(8), f(4)].map((v) => Math.round(v * 255)) as [number, number, number]);
}

function hexToHsl(hex: string): Hsl {
  const [r, g, b] = hexToRgb(hex).map((v) => v / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
  if (!d) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}

const between = (r: () => number, a: number, b: number) => a + (b - a) * r();
const wrap = (h: number) => ((h % 360) + 360) % 360;

/** Naik/turunkan terang warna sampai kontrasnya terhadap background cukup. */
function ensureContrast(fg: Hsl, bg: string, min: number, lighter: boolean): string {
  const c = [...fg] as Hsl;
  for (let i = 0; i < 30 && contrast(hexToRgb(hslToHex(c)), hexToRgb(bg)) < min; i++) c[2] = Math.max(0, Math.min(1, c[2] + (lighter ? 0.025 : -0.025)));
  return hslToHex(c);
}

export const SCHEMES = ["senada", "komplementer", "analog", "triad"] as const;

export function randomPalette(opts: { light: boolean; kv?: string[]; rnd?: () => number }): Palette {
  const r = opts.rnd ?? Math.random;
  // Hue dasar: dari salah satu warna KV (yang cukup berwarna), atau acak.
  const kvHsl = (opts.kv ?? []).map(hexToHsl).filter((c) => c[1] > 0.12);
  const base = kvHsl.length ? kvHsl[Math.floor(r() * kvHsl.length)] : ([r() * 360, between(r, 0.35, 0.7), 0.5] as Hsl);
  const h = base[0];
  const scheme = SCHEMES[Math.floor(r() * SCHEMES.length)];
  const accentHue = scheme === "senada" ? h : scheme === "komplementer" ? h + 180 : scheme === "analog" ? h + between(r, 25, 45) : h + 120;
  // Objek: ambil warna KV lain kalau ada, supaya objek & teks tidak sama persis.
  const other = kvHsl.length > 1 ? kvHsl[Math.floor(r() * kvHsl.length)] : null;
  const objHue = other ? other[0] : scheme === "triad" ? h + 240 : accentHue + between(r, -20, 20);
  const bgSat = Math.min(0.6, Math.max(0.18, base[1] * between(r, 0.5, 0.9)));

  if (opts.light) {
    const bg1 = hslToHex([wrap(h), bgSat, between(r, 0.94, 0.97)]);
    const bg2 = hslToHex([wrap(h), bgSat, between(r, 0.82, 0.88)]);
    const primary = ensureContrast([wrap(accentHue), between(r, 0.55, 0.75), between(r, 0.4, 0.48)], bg1, 3.2, false);
    return {
      bg1, bg2, primary,
      primary2: hslToHex([wrap(accentHue + 12), between(r, 0.6, 0.8), 0.6]),
      text: ensureContrast([wrap(h), 0.25, 0.14], bg1, 9, false),
      muted: ensureContrast([wrap(h), 0.15, 0.42], bg1, 4.5, false),
      obj: hslToHex([wrap(objHue), between(r, 0.5, 0.75), between(r, 0.45, 0.58)]),
      obj2: hslToHex([wrap(objHue + 10), between(r, 0.55, 0.8), between(r, 0.66, 0.76)]),
    };
  }
  const bg1 = hslToHex([wrap(h), bgSat, between(r, 0.13, 0.2)]);
  const bg2 = hslToHex([wrap(h), bgSat, between(r, 0.04, 0.07)]);
  const primary = ensureContrast([wrap(accentHue), between(r, 0.5, 0.75), between(r, 0.6, 0.7)], bg1, 4.5, true);
  return {
    bg1, bg2, primary,
    primary2: hslToHex([wrap(accentHue + 8), between(r, 0.6, 0.85), between(r, 0.8, 0.88)]),
    text: ensureContrast([wrap(h), 0.2, 0.95], bg1, 10, true),
    muted: ensureContrast([wrap(h), 0.18, 0.72], bg1, 4.5, true),
    obj: hslToHex([wrap(objHue), between(r, 0.5, 0.75), between(r, 0.55, 0.66)]),
    obj2: hslToHex([wrap(objHue + 10), between(r, 0.55, 0.85), between(r, 0.75, 0.85)]),
  };
}
