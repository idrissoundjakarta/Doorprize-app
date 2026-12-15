"use client";

import { useEffect, useRef } from "react";
import type { ShowState } from "@/engine/types";
import { hexToRgb, isLightPalette, rgbToHex } from "@/lib/color";

/** Warna kotak kado: satu keluarga dengan latar, tapi lebih terang & lebih jenuh (seperti kado teal di latar teal). */
function giftColor(bg: string): string {
  const [r, g, b] = hexToRgb(bg).map((v) => v / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  let h = 0;
  if (d) h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  const l0 = (max + min) / 2;
  const s0 = d ? d / (1 - Math.abs(2 * l0 - 1)) : 0;
  const light = l0 > 0.6;
  const s = Math.min(0.7, Math.max(0.4, s0 * 1.05));
  const l = light ? Math.max(0.55, l0 - 0.25) : Math.min(0.3, l0 + 0.09);
  const f = (n: number) => {
    const k = (n + h * 2) % 12;
    const a = s * Math.min(l, 1 - l);
    return Math.round((l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))) * 255);
  };
  return rgbToHex([f(0), f(8), f(4)]);
}
import { useLowQuality } from "@/lib/perf";
import { objColors, objectsOf } from "@/lib/objects";

/** Podium 3D + sorot lampu di belakang foto hadiah (adegan Showcase). */
export function Podium3D({ state, grand }: { state: ShowState; grand: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const pal = state.settings.theme.palette;
  const { obj, obj2 } = objColors(pal);
  const shape = objectsOf(state).showcase;
  // Kado di sekeliling panggung: warna senada latar (sedikit ke arah warna objek), pita = warna objek.
  const giftBox = giftColor(pal.bg1);
  const light = isLightPalette(pal);
  const hemat = useLowQuality(state.settings.theme);
  const { sceneAt } = state;
  useEffect(() => {
    let alive = true, raf = 0, dispose = () => {};
    const cv = ref.current!;
    void import("./three/podiumScene").then(({ createPodiumScene }) => {
      if (!alive) return;
      const mobile = window.matchMedia("(pointer: coarse)").matches && Math.min(screen.width, screen.height) < 900;
      const low = hemat || mobile;
      const g = createPodiumScene(cv, { metal: obj, glow: obj2, shape: shape === "tanpa" ? "bertingkat" : shape === "panggungkado" ? "tunggal" : shape, gifts: shape === "panggungkado" ? giftBox : undefined, light, hemat: low, sparkles: (grand ? 260 : 150) * (low ? 0.5 : 1) });
      dispose = g.dispose;
      const loop = () => {
        raf = requestAnimationFrame(loop);
        const cw = cv.clientWidth, ch = cv.clientHeight;
        const [w, h] = g.size();
        if (!cw || !ch) return; // belum tampil (ukuran 0): jangan digambar, supaya posisi tidak jadi NaN
        if (cw !== w || ch !== h) g.resize(cw, ch);
        g.update(Math.max(0, (Date.now() - sceneAt) / 1000));
      };
      loop();
    });
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      dispose();
    };
  }, [sceneAt, obj, obj2, shape, giftBox, light, hemat, grand]);
  return <canvas ref={ref} className="podium-canvas" />;
}
