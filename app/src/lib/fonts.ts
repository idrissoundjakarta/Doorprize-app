"use client";

import { useEffect, useState } from "react";
import type { Theme } from "@/engine/types";
import { loadAsset } from "./storage";
import { CUSTOM_PREFIX, FONTS, fontUrl, type CustomFont } from "./fontCss";

/**
 * Font layar show.
 * - Font bawaan (lisensi OFL, bebas komersial) disimpan di /fonts/ dan baru diunduh saat dipakai.
 *   Begitu dipakai (mis. dipilih di Setup), salinannya otomatis ikut disimpan untuk offline.
 * - Font upload (font brand klien) disimpan di perangkat sebagai aset & ikut di file acara.
 */
export { CUSTOM_PREFIX, FONTS, FONT_GROUPS, MAX_FONT_MB, fontUrl, type CustomFont, type FontDef } from "./fontCss";

export const isCustom = (id: string) => id.startsWith(CUSTOM_PREFIX);
export const fontLabel = (id: string, custom: CustomFont[] = []) => FONTS.find((f) => f.id === id)?.label ?? custom.find((c) => c.id === id)?.name ?? id;
/** CSS font-family lengkap dengan cadangan. */
export const fontStack = (id: string, fallback: "serif" | "sans-serif") => `"${id}", ${fallback}`;

/** Pastikan file font yang dipakai ikut tersimpan untuk offline (diambil lewat service worker). */
export function warmFonts(ids: string[]): void {
  for (const id of ids) for (const face of FONTS.find((f) => f.id === id)?.faces ?? []) void fetch(fontUrl(face.file)).catch(() => {});
}

const loaded = new Map<string, Promise<boolean>>();

/** Daftarkan font upload ke dokumen ini (sekali per font). */
export function loadCustomFont(id: string): Promise<boolean> {
  if (!loaded.has(id))
    loaded.set(
      id,
      (async () => {
        const blob = await loadAsset(id);
        if (!blob) return false;
        try {
          const face = new FontFace(id, await blob.arrayBuffer(), { weight: "100 900", display: "block" });
          await face.load();
          document.fonts.add(face);
          return true;
        } catch {
          return false;
        }
      })(),
    );
  return loaded.get(id)!;
}

/** Muat font upload yang dipakai tema ini; true kalau sudah siap. */
export function useThemeFonts(theme: Pick<Theme, "fontTitle" | "fontBody" | "customFonts">): boolean {
  const ids = [...new Set([theme.fontTitle, theme.fontBody, ...(theme.customFonts ?? []).map((c) => c.id)])].filter(isCustom);
  const key = ids.join("|");
  const [ready, setReady] = useState<string>("");
  useEffect(() => {
    let alive = true;
    void Promise.all(ids.map(loadCustomFont)).then(() => alive && setReady(key));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- key mewakili daftar id
  }, [key]);
  return ready === key;
}

/** Cek font upload: bisa dibaca, dan punya angka 0–9 (angka pemenang tampil paling besar). */
export async function inspectFont(buf: ArrayBuffer): Promise<{ ok: boolean; digits: boolean; letters: boolean }> {
  const probe = `UF-probe-${Math.random().toString(36).slice(2)}`;
  try {
    const face = new FontFace(probe, buf);
    await face.load();
    document.fonts.add(face);
    const c = document.createElement("canvas").getContext("2d")!;
    // Karakter yang tidak ada di font jatuh ke font cadangan → lebarnya sama dengan cadangan.
    const differs = (s: string) => ["monospace", "serif"].some((fb) => {
      c.font = `64px ${fb}`;
      const a = c.measureText(s).width;
      c.font = `64px "${probe}", ${fb}`;
      return Math.abs(c.measureText(s).width - a) > 0.5;
    });
    const digits = [..."0123456789"].every((d) => differs(d.repeat(3)));
    const letters = differs("AaBbMmWw");
    document.fonts.delete(face);
    return { ok: true, digits, letters };
  } catch {
    return { ok: false, digits: false, letters: false };
  }
}
