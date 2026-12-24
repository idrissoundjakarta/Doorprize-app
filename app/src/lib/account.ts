"use client";

import { useSyncExternalStore } from "react";
import { ns } from "./ns";

/**
 * Akun penyelenggara.
 * - Mode pratinjau (kunci Supabase belum diisi): data akun hanya di perangkat ini, untuk mencoba alurnya.
 * - Mode sungguhan (lib/cloud.ts): data akun ada di server; salinannya disimpan di sini supaya show
 *   tetap jalan tanpa internet setelah masuk sekali.
 * Data peserta undian TIDAK PERNAH masuk ke akun/server.
 */
export type Account = {
  /** Id akun di server (kosong di mode pratinjau). */
  id?: string;
  name: string;
  email: string;
  company: string;
  role: string;
  eventTypes: string[];
  /** Setuju menerima email info & promo (opt-in, bisa berhenti kapan saja). */
  promo: boolean;
  createdAt: number;
};

export const ROLES = ["EO / agency", "PIC perusahaan", "HR", "Marcom / PR", "Lainnya"];
export const EVENT_TYPES = ["Gathering", "Gala dinner", "Family day", "Anniversary perusahaan", "Seminar / konferensi", "Pameran / launching", "Lainnya"];

const KEY = ns("doorprize.akun.pratinjau");
const listeners = new Set<() => void>();
let cache: Account | null | undefined;

function read(): Account | null {
  if (cache !== undefined) return cache;
  try {
    const a = JSON.parse(localStorage.getItem(KEY) ?? "null") as Account | null;
    // Mode akun sungguhan: akun pratinjau lama (tanpa id server) tidak dihitung sudah masuk.
    cache = a && (a.id || !process.env.NEXT_PUBLIC_SUPABASE_URL) ? a : null;
  } catch {
    cache = null;
  }
  return cache;
}

export function saveAccount(a: Account | null): void {
  cache = a;
  try {
    if (a) localStorage.setItem(KEY, JSON.stringify(a));
    else localStorage.removeItem(KEY);
  } catch {
    /* abaikan */
  }
  listeners.forEach((l) => l());
}

export function useAccount(): Account | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      const onStorage = (e: StorageEvent) => {
        if (e.key === KEY) {
          cache = undefined;
          l();
        }
      };
      window.addEventListener("storage", onStorage);
      return () => {
        listeners.delete(l);
        window.removeEventListener("storage", onStorage);
      };
    },
    read,
    () => null,
  );
}

export const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase() || "?";

export const isEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s.trim());
