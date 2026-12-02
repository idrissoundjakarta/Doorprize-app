"use client";

import { useEffect, useRef } from "react";
import { hexToRgb, mix } from "@/lib/color";

/**
 * Percikan emas (cold spark / sparkular) di layar pemenang: air mancur percikan dari bawah
 * kiri-kanan panggung. Menyembur penuh ±2,5 detik, lalu mengecil supaya MC bisa bicara.
 *
 * Simulasi berlangkah tetap (1/60 detik) dengan angka acak ber-seed: hasilnya sama di jendela LED
 * dan pratinjau, dan tetap benar setelah refresh (disimulasikan ulang dari awal adegan).
 */
type Spark = { x: number; y: number; px: number; py: number; vx: number; vy: number; life: number; max: number };

// [posisi x (0..1), kekuatan] — dua di pinggir lebih tinggi, dua di dalam lebih pendek.
const EMIT: [number, number][] = [[0.06, 1], [0.94, 1], [0.27, 0.72], [0.73, 0.72]];
const DT = 1 / 60;

/** Kekuatan semburan menurut waktu sejak layar pemenang muncul. */
function power(t: number): number {
  if (t < 0.15) return 0;
  if (t < 2.6) return 1;
  if (t < 4.6) return 1 - ((t - 2.6) / 2) * 0.7;
  if (t < 7) return 0.3;
  return Math.max(0, 0.3 * (1 - (t - 7) / 2));
}

export function Pyro({ sceneAt, seed, color, glow, light, low }: { sceneAt: number; seed: number; color: string; glow: string; light: boolean; low: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current!;
    const g = cv.getContext("2d")!;
    let s = (seed * 9301 + 49297) % 233280 || 1;
    const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    // Warna: inti putih panas → emas (kilau objek) → oranye keemasan (objek).
    const hot: [number, number, number] = [255, 250, 232];
    const mid = mix(hexToRgb(glow), [255, 214, 120], 0.45);
    const tail = mix(hexToRgb(color), [255, 150, 60], 0.35);
    const sparks: Spark[] = [];
    const rate = low ? 6 : 13; // percikan per langkah per semburan (dikali kekuatan)
    let simT = 0, raf = 0;

    const step = (W: number, H: number) => {
      const p = power(simT);
      const u = H / 720;
      if (p > 0)
        for (const [ex, k] of EMIT) {
          const n = rate * p * k;
          const whole = Math.floor(n) + (rnd() < n % 1 ? 1 : 0);
          for (let i = 0; i < whole; i++) {
            const a = -Math.PI / 2 + (rnd() - 0.5) * 0.2;
            const v = (980 + rnd() * 420) * k * u * (0.75 + 0.25 * p);
            const x = ex * W + (rnd() - 0.5) * 10 * u;
            sparks.push({ x, y: H + 4, px: x, py: H + 4, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0, max: 0.6 + rnd() * 0.9 });
          }
        }
      for (const q of sparks) {
        q.px = q.x;
        q.py = q.y;
        q.vy += 1150 * u * DT;
        q.vx *= 0.995;
        q.x += q.vx * DT;
        q.y += q.vy * DT;
        q.life += DT;
      }
      for (let i = sparks.length - 1; i >= 0; i--) if (sparks[i].life > sparks[i].max) sparks.splice(i, 1);
      simT += DT;
    };

    const draw = () => {
      raf = requestAnimationFrame(draw);
      const dpr = Math.min(devicePixelRatio, low ? 1 : 1.5);
      const W = Math.round(cv.clientWidth * dpr), H = Math.round(cv.clientHeight * dpr);
      if (!W || !H) return;
      if (cv.width !== W || cv.height !== H) {
        cv.width = W;
        cv.height = H;
      }
      // Kejar waktu nyata (maks 9 dtk disimulasikan ulang setelah refresh).
      const target = Math.min(10, (Date.now() - sceneAt) / 1000);
      let guard = 0;
      while (simT < target && guard++ < 600) step(W, H);
      g.clearRect(0, 0, W, H);
      g.globalCompositeOperation = light ? "source-over" : "lighter";
      const u = H / 720;
      // Cahaya di pangkal semburan
      const pw = power(simT);
      if (pw > 0)
        for (const [ex, k] of EMIT) {
          const r = 150 * k * u, x = ex * W;
          const gr = g.createRadialGradient(x, H, 0, x, H, r);
          gr.addColorStop(0, `rgba(${mid.join(",")},${(light ? 0.25 : 0.5) * pw})`);
          gr.addColorStop(1, `rgba(${mid.join(",")},0)`);
          g.fillStyle = gr;
          g.fillRect(x - r, H - r, r * 2, r);
        }
      g.lineCap = "round";
      for (const q of sparks) {
        const k = q.life / q.max;
        const c = k < 0.2 ? hot : k < 0.6 ? mid : tail;
        g.strokeStyle = `rgba(${c.join(",")},${(1 - k) * (light ? 0.85 : 0.95)})`;
        g.lineWidth = (2.2 * (1 - k) + 0.6) * u;
        g.beginPath();
        // Garis pendek searah gerak = kesan percikan cepat.
        g.moveTo(q.px - (q.x - q.px) * 2.5, q.py - (q.y - q.py) * 2.5);
        g.lineTo(q.x, q.y);
        g.stroke();
      }
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [sceneAt, seed, color, glow, light, low]);
  return <canvas ref={ref} className="pyro-canvas" />;
}
