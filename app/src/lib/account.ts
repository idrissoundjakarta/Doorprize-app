"use client";

import { useSyncExternalStore } from "react";
import { ns } from "./ns";

/**
 * Akun penyelenggara — TAHAP TAMPILAN (pratinjau).
 * Belum tersambung ke server (Supabase menyusul). Data akun disimpan di perangkat ini saja
 * supaya alur & tampilannya bisa dicoba. Data peserta undian TIDAK PERNAH masuk ke akun/server.
 */
export type Account = {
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
    cache = JSON.parse(localStorage.getItem(KEY) ?? "null") as Account | null;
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
