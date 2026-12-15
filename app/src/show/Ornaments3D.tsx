"use client";

import { useEffect, useRef } from "react";
import type { ShowState } from "@/engine/types";
import { hexToRgb, isLightPalette, mix, rgbToHex } from "@/lib/color";
import type { OrnamentOptions } from "./three/ornamentScene";
import { useLowQuality } from "@/lib/perf";
import { objColors, revealItemsOf } from "@/lib/objects";

/** Pilihan ornamen per template: Gala elegan, Neon paling meriah, Navy paling kalem. */
function ornamentsFor(state: ShowState, grand: boolean, low: boolean): OrnamentOptions {
  const { template, palette: raw } = state.settings.theme;
  // Ornamen = objek: pakai warna objek, terpisah dari warna teks.
  const p = { ...raw, primary: objColors(raw).obj, primary2: objColors(raw).obj2 };
  const light = isLightPalette(p);
  const pearl = rgbToHex(mix(hexToRgb(light ? p.bg1 : p.text), [255, 255, 255], 0.55));
  const champagne = rgbToHex(mix(hexToRgb(p.primary), [255, 255, 255], 0.35));
  let balloons: string[], stars: number, gifts: number, curls: number, confettiCount: number;
  if (template === "neon") {
    balloons = [p.primary, `metal:${p.primary2}`, "#FFFFFF", p.primary2, `metal:${p.primary}`];
    stars = 1;
    gifts = 4;
    curls = 6;
    confettiCount = 420;
  } else if (template === "navy") {
    balloons = [`metal:${p.primary}`, pearl, `metal:${p.primary2}`];
    stars = 0;
    gifts = 2;
    curls = 2;
    confettiCount = 220;
  } else {
    // Selang-seling: objek utama, mutiara, objek kedua (warna dominan KV), mutiara.
    balloons = [`metal:${p.primary}`, pearl, `metal:${p.primary2}`, pearl];
    stars = 1;
    gifts = 4;
    curls = 4;
    confettiCount = 340;
  }
  if (grand) {
    balloons = [...balloons, `metal:${p.primary}`];
    stars += 1;
    curls += 2;
    confettiCount = Math.round(confettiCount * 1.5);
  }
  // Objek layar pemenang yang dipilih (Setup → Gaya undian), boleh digabung bebas.
  const items = new Set(revealItemsOf(state));
  const hasBalloon = items.has("balon");
  if (!hasBalloon) balloons = [];
  // Bintang: pendamping buket balon, atau jadi "buket" sendiri kalau tanpa balon.
  stars = items.has("bintang") ? (hasBalloon ? Math.max(1, stars) : grand ? 3 : 2) : 0;
  if (!items.has("kado")) gifts = 0;
  else if (!hasBalloon) gifts += 2;
  if (!items.has("pita")) curls = 0;
  else if (!hasBalloon) curls += 2;
  if (!items.has("confetti")) confettiCount = 0;
  else if (items.size === 1) confettiCount = Math.round(confettiCount * 1.4);
  if (low) {
    balloons = balloons.length ? balloons.slice(0, Math.max(2, Math.ceil(balloons.length * 0.6))) : [];
    stars = Math.min(stars, 1);
    gifts = Math.ceil(gifts / 2);
    curls = Math.floor(curls / 2);
    confettiCount = Math.round(confettiCount * 0.35);
  }
  const confetti = [p.primary, p.primary2, champagne, "#FFFFFF", pearl];
  return { balloons, stars, starColor: p.primary, gift: light ? p.primary : pearl, ribbon: light ? "#F2F2F2" : p.primary, gifts, curls, confetti, confettiCount, hemat: low };
}

/** Ornamen 3D di layar pemenang (di belakang teks). */
export function Ornaments3D({ state, grand }: { state: ShowState; grand: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const { sceneAt } = state;
  const low = useLowQuality(state.settings.theme);
  const key = JSON.stringify([state.settings.theme.template, state.settings.theme.palette, low, grand, revealItemsOf(state).join(",")]);
  useEffect(() => {
    let alive = true, raf = 0, dispose = () => {};
    const cv = ref.current!;
    void import("./three/ornamentScene").then(({ createOrnamentScene }) => {
      if (!alive) return;
      const mobile = window.matchMedia("(pointer: coarse)").matches && Math.min(screen.width, screen.height) < 900;
      const g = createOrnamentScene(cv, ornamentsFor(state, grand, low || mobile));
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
    // eslint-disable-next-line react-hooks/exhaustive-deps -- dibuat ulang hanya saat tampilan/adegan berubah
  }, [sceneAt, key]);
  return <canvas ref={ref} className="ornament-canvas" />;
}
