"use client";

import { useSyncExternalStore } from "react";
import type { Theme } from "@/engine/types";
import { ns } from "./ns";

/**
 * Mode hemat otomatis: tiap jendela yang menampilkan show mengukur sendiri kelancaran
 * animasi (frame per detik). Kalau beberapa detik berturut-turut terlalu patah-patah,
 * efek berat (3D, confetti, background) diturunkan ke hemat di perangkat itu.
 *
 * Tidak kembali naik sendiri (supaya tidak naik-turun di tengah acara). Diingat di perangkat
 * ini, jadi saat dibuka lagi langsung hemat; operator bisa mengembalikannya.
 */
const KEY = ns("doorprize.autoLow");
const MIN_FPS = 38; // di bawah ini mulai terasa patah-patah
const BAD_SECONDS = 3; // berapa detik berturut-turut sebelum diturunkan
const WARMUP_MS = 3000; // abaikan detik-detik awal (memuat, kompilasi efek)

let low = false;
let loaded = false;
const listeners = new Set<() => void>();

function read() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    low = localStorage.getItem(KEY) === "1";
  } catch {
    /* abaikan */
  }
  window.addEventListener("storage", (e) => {
    if (e.key !== KEY) return;
    low = e.newValue === "1";
    listeners.forEach((l) => l());
  });
}

function set(v: boolean) {
  if (low === v) return;
  low = v;
  try {
    if (v) localStorage.setItem(KEY, "1");
    else localStorage.removeItem(KEY);
  } catch {
    /* abaikan */
  }
  listeners.forEach((l) => l());
}

/** Kembalikan kualitas tinggi (dari operator). Berlaku juga untuk jendela LED di laptop yang sama. */
export function resetAutoLow() {
  read();
  set(false);
}

function subscribe(l: () => void) {
  read();
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useAutoLow(): boolean {
  return useSyncExternalStore(subscribe, () => (read(), low), () => false);
}

/** true kalau efek harus dibuat ringan: dipilih "hemat", atau "otomatis" dan perangkat terdeteksi berat. */
export function useLowQuality(theme: Pick<Theme, "quality">): boolean {
  const auto = useAutoLow();
  return theme.quality === "hemat" || (theme.quality !== "tinggi" && auto);
}

let running = false;

/** Mulai mengukur kelancaran di jendela ini (aman dipanggil berkali-kali). */
export function startPerfMonitor() {
  read();
  if (running || typeof window === "undefined") return;
  running = true;
  const t0 = performance.now();
  let frames = 0, secStart = t0, bad = 0, prev = t0;
  const loop = (now: number) => {
    if (low) {
      running = false;
      return;
    }
    // Jendela tersembunyi / tab tidak aktif: browser memperlambat sengaja, jangan dihitung.
    if (document.visibilityState !== "visible" || now - prev > 1000) {
      frames = 0;
      secStart = now;
      bad = 0;
    } else if (now - t0 > WARMUP_MS) {
      frames++;
      if (now - secStart >= 1000) {
        const fps = (frames * 1000) / (now - secStart);
        bad = fps < MIN_FPS ? bad + 1 : 0;
        frames = 0;
        secStart = now;
        if (bad >= BAD_SECONDS) set(true);
      }
    } else secStart = now;
    prev = now;
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
