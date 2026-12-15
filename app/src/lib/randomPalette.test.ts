import { describe, expect, it } from "vitest";
import { contrast, hexToRgb } from "./color";
import { PAIRINGS, paletteFromPairing, randomPalette } from "./randomPalette";

const c = (a: string, b: string) => contrast(hexToRgb(a), hexToRgb(b));

describe("acak warna dari pasangan warna KV", () => {
  it("semua pasangan: teks terbaca dan nomor cukup kontras", () => {
    for (const p of PAIRINGS)
      for (let i = 0; i < 200; i++) {
        const pal = paletteFromPairing(p);
        expect(c(pal.text, pal.bg1), `${p.name} teks`).toBeGreaterThanOrEqual(4.5);
        expect(c(pal.primary, pal.bg1), `${p.name} nomor`).toBeGreaterThanOrEqual(3);
        expect(pal.obj && pal.obj2, p.name).toBeTruthy();
        // Objek pemanis (balon, podium, confetti) harus terlihat jelas di atas latar.
        expect(c(pal.obj!, pal.bg1), `${p.name} objek utama`).toBeGreaterThanOrEqual(2.4);
        expect(c(pal.obj2!, pal.bg1), `${p.name} objek kedua`).toBeGreaterThanOrEqual(2.2);
      }
  });
  it("tidak mengulang kombinasi yang barusan", () => {
    for (let i = 0; i < 50; i++) expect(randomPalette({ last: "Navy & Emas" }).name).not.toBe("Navy & Emas");
  });
  it("dengan warna KV, memilih pasangan yang mirip", () => {
    const names = new Set(Array.from({ length: 40 }, () => randomPalette({ kv: ["#B3122E", "#FFFFFF"] }).name));
    expect(names.has("Merah & Putih")).toBe(true);
    for (const n of names) expect(n).toMatch(/Merah|Maroon|Pink|Hitam|Putih|Blush/);
  });
});
