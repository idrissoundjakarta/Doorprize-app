import type { Palette } from "@/engine/types";
import { contrast, hexToRgb, rgbToHex } from "./color";

/**
 * "Acak warna" dari daftar PASANGAN WARNA yang lazim dipakai di KV usaha/acara
 * (navy–emas, merah–putih, biru muda–pink, dst.), bukan acak bebas.
 * - Warna dominan (A) → background + objek kedua; warna pasangan (B) → nomor/judul + objek utama.
 *   Hasilnya dua warna yang berselang-seling (mis. balon dua warna), bukan satu warna mendominasi.
 * - Kalau warna KV ada, dipilih dari pasangan yang paling mirip dengan warna KV.
 * - Sedikit variasi tiap acak, dan teks selalu dijaga terbaca.
 */

type Hsl = [number, number, number]; // h 0-360, s 0-1, l 0-1

export type Pairing = { name: string; a: string; b: string; light?: boolean };

/** Pasangan warna (A dominan, B aksen). Light = background terang (pastel/clean). */
export const PAIRINGS: Pairing[] = [
  { name: "Navy & Emas", a: "#0B1F4B", b: "#E0B54A" },
  { name: "Biru tua & Kuning", a: "#0A2A66", b: "#FFD23F" },
  { name: "Merah & Putih", a: "#B3122E", b: "#FFFFFF" },
  { name: "Merah & Emas", a: "#8E0E12", b: "#F5C04A" },
  { name: "Maroon & Champagne", a: "#5C0F1F", b: "#E8CB9A" },
  { name: "Hitam & Emas", a: "#141414", b: "#D4AF37" },
  { name: "Emerald & Emas", a: "#0F5A43", b: "#D9B45A" },
  { name: "Ungu & Emas", a: "#3D1F6B", b: "#E9C46A" },
  { name: "Teal & Coral", a: "#0E5E6F", b: "#FF7F6B" },
  { name: "Tosca & Kuning", a: "#0B6E6E", b: "#F4D35E" },
  { name: "Navy & Oranye", a: "#0B2545", b: "#FF8C32" },
  { name: "Biru elektrik & Perak", a: "#0039A6", b: "#DCE2EC" },
  { name: "Ungu & Pink neon", a: "#2A1450", b: "#FF4FB8" },
  { name: "Biru muda & Pink", a: "#CFE6F7", b: "#E8437F", light: true },
  { name: "Krem & Coklat", a: "#F4EBDD", b: "#7A4E2D", light: true },
  { name: "Putih & Biru", a: "#F3F7FC", b: "#1F4E9E", light: true },
  { name: "Blush & Burgundy", a: "#FBE4EA", b: "#8E1B3F", light: true },
  { name: "Mint & Hijau tua", a: "#E3F4EC", b: "#1E6B4F", light: true },
];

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

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const wrap = (h: number) => ((h % 360) + 360) % 360;
const hueDist = (a: number, b: number) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));
const shade = ([h, s, l]: Hsl, dl: number, ds = 0, dh = 0): string => hslToHex([wrap(h + dh), clamp01(s + ds), clamp01(l + dl)]);

/** Naik/turunkan terang warna sampai kontrasnya terhadap background cukup. */
function ensureContrast(fg: string, bg: string, min: number): string {
  const c = hexToHsl(fg);
  const lighter = hexToHsl(bg)[2] < 0.5;
  for (let i = 0; i < 40 && contrast(hexToRgb(hslToHex(c)), hexToRgb(bg)) < min; i++) c[2] = clamp01(c[2] + (lighter ? 0.025 : -0.025));
  return hslToHex(c);
}

/** Seberapa mirip pasangan ini dengan warna KV (makin kecil makin mirip). */
function kvDistance(p: Pairing, kv: string[]): number {
  const cols = kv.map(hexToHsl);
  const score = (hex: string) => {
    const c = hexToHsl(hex);
    return Math.min(
      ...cols.map((k) => {
        // Warna netral (hitam/putih/abu) dibandingkan dari terangnya; warna berwarna dari hue-nya.
        if (c[1] < 0.15 || k[1] < 0.15) return Math.abs(c[2] - k[2]) * 180 + (c[1] < 0.15 && k[1] < 0.15 ? 0 : 60);
        return hueDist(c[0], k[0]) + Math.abs(c[2] - k[2]) * 60;
      }),
    );
  };
  return score(p.a) + score(p.b);
}

/** Ubah satu pasangan menjadi palet lengkap (dengan sedikit variasi). */
export function paletteFromPairing(p: Pairing, rnd: () => number = Math.random): Palette {
  const j = (x: number) => (rnd() - 0.5) * x; // variasi kecil
  const A = hexToHsl(p.a), B = hexToHsl(p.b);
  if (p.light) {
    const bg1 = shade(A, 0.02 + j(0.02), j(0.06), j(6));
    const bg2 = shade(A, -0.08 + j(0.03), 0.05, j(6));
    const primary = ensureContrast(shade(B, j(0.04), 0, j(6)), bg1, 3.2);
    // Latar terang: objek dibuat BERANI (jenuh & cukup gelap) supaya tidak tenggelam di latar pastel.
    const bold = (c: Hsl, l: number): Hsl => [wrap(c[0] + j(5)), Math.max(0.6, c[1]), l];
    const objA: Hsl = A[1] < 0.15 ? [B[0], 0.55, 0.62] : bold(A, 0.5);
    return {
      bg1, bg2, primary,
      primary2: shade(B, 0.16, -0.05),
      text: ensureContrast(shade(B, -0.3, -0.2), bg1, 9),
      muted: ensureContrast(shade(B, -0.05, -0.3), bg1, 4.5),
      obj: ensureContrast(hslToHex(bold(B, Math.min(B[2], 0.5))), bg1, 3),
      obj2: ensureContrast(hslToHex(objA), bg1, 2.5),
    };
  }
  // Background gelap dari warna dominan (hitam tetap hitam, navy tetap navy).
  const dark = A[2] < 0.3 ? A : ([A[0], A[1], 0.22] as Hsl);
  const bg1 = shade(dark, Math.min(0.06, 0.24 - dark[2]) + j(0.03), j(0.05), j(5));
  const bg2 = shade(dark, -Math.min(dark[2] * 0.7, 0.14), 0.02, j(5));
  const primary = ensureContrast(shade(B, j(0.04), 0, j(5)), bg1, 4.5);
  const textHue: Hsl = B[1] < 0.15 ? [A[0], 0.15, 0.96] : [B[0], 0.25, 0.95];
  return {
    bg1, bg2, primary,
    primary2: shade(B, B[2] > 0.85 ? -0.02 : 0.18, -0.08),
    text: ensureContrast(hslToHex(textHue), bg1, 10),
    muted: ensureContrast(hslToHex([A[0], 0.2, 0.74]), bg1, 4.5),
    obj: ensureContrast(shade(B, j(0.04), 0, j(5)), bg1, 2.6),
    // Objek kedua = warna dominan versi terang → objek berselang-seling dua warna.
    obj2: ensureContrast(A[1] < 0.15 ? shade(B, 0.25, -0.15) : shade(A, Math.max(0, 0.55 - A[2]) + j(0.05), 0.1, j(6)), bg1, 2.4),
  };
}

/**
 * Pilih pasangan warna secara acak (tidak sama dengan sebelumnya).
 * Dengan warna KV: diambil dari 4 pasangan yang paling mirip dengan KV.
 */
export function randomPalette(opts: { kv?: string[]; last?: string; rnd?: () => number }): { palette: Palette; name: string } {
  const r = opts.rnd ?? Math.random;
  let pool = PAIRINGS.filter((p) => p.name !== opts.last);
  if (opts.kv?.length) pool = [...pool].sort((x, y) => kvDistance(x, opts.kv!) - kvDistance(y, opts.kv!)).slice(0, 4);
  const pick = pool[Math.floor(r() * pool.length)];
  return { palette: paletteFromPairing(pick, r), name: pick.name };
}
