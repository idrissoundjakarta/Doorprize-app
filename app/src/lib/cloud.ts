"use client";

/**
 * Sambungan akun ke Supabase (server akun).
 *
 * Aktif hanya kalau kunci Supabase diisi saat build (NEXT_PUBLIC_SUPABASE_URL & NEXT_PUBLIC_SUPABASE_ANON_KEY,
 * dari GitHub Secrets). Tanpa kunci, aplikasi tetap memakai mode pratinjau (akun hanya di perangkat ini).
 *
 * Prinsip:
 * - Masuk cukup sekali saat setup (Google atau tautan email). Setelah itu data akun disalin ke perangkat,
 *   jadi show tetap jalan tanpa internet.
 * - Yang dikirim ke server hanya data penyelenggara & angka pemakaian. Data peserta TIDAK PERNAH dikirim.
 * - Kode Supabase hanya dimuat saat dibutuhkan, jadi tidak memperberat layar show.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Account } from "./account";
import { ns } from "./ns";

const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const KEY_ = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

/** true = akun sungguhan (Supabase). false = mode pratinjau. */
export const CLOUD_ON = !!(URL_ && KEY_);

let client: Promise<SupabaseClient> | null = null;
export function cloud(): Promise<SupabaseClient> {
  if (!CLOUD_ON) return Promise.reject(new Error("Supabase belum diatur"));
  client ??= import("@supabase/supabase-js").then(({ createClient }) =>
    createClient(URL_, KEY_, {
      auth: {
        flowType: "pkce",
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false, // ditukar manual di halaman masuk
        storageKey: ns("doorprize.sesi"),
      },
    }),
  );
  return client;
}

/** Alamat halaman di aplikasi ini (ikut base path GitHub Pages / staging). */
const pageUrl = (path: string) => new URL(`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}${path}`, location.origin).toString();

// ------------------------------- Masuk -------------------------------

/** Kirim tautan masuk ke email. Akun baru dibuat otomatis. */
export async function sendMagicLink(email: string): Promise<void> {
  const sb = await cloud();
  const { error } = await sb.auth.signInWithOtp({ email: email.trim(), options: { emailRedirectTo: pageUrl("/masuk/"), shouldCreateUser: true } });
  if (error) throw new Error(errText(error.message));
}

/** Masuk dengan Google (pindah ke halaman Google, lalu kembali ke /masuk/). */
export async function signInGoogle(): Promise<void> {
  const sb = await cloud();
  const { error } = await sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo: pageUrl("/masuk/") } });
  if (error) throw new Error(errText(error.message));
}

export type Callback =
  | { kind: "none" }
  | { kind: "error"; message: string }
  /** Sudah masuk & profil sudah ada. */
  | { kind: "ok"; account: Account }
  /** Sudah masuk tapi belum mengisi data penyelenggara. */
  | { kind: "baru"; email: string; name: string };

/** Dipanggil di halaman /masuk/: tukar kode dari tautan email / Google menjadi sesi. */
export async function handleCallback(): Promise<Callback> {
  const q = new URLSearchParams(location.search);
  const code = q.get("code");
  const err = q.get("error_description");
  if (err) return { kind: "error", message: errText(err) };
  if (!code) return { kind: "none" };
  const sb = await cloud();
  const { error } = await sb.auth.exchangeCodeForSession(code);
  history.replaceState(null, "", location.pathname); // hapus kode dari alamat
  if (error) return { kind: "error", message: errText(error.message) };
  return await whoAmI();
}

/** Cek sesi yang tersimpan & ambil profil dari server. */
export async function whoAmI(): Promise<Callback> {
  const sb = await cloud();
  const { data } = await sb.auth.getUser();
  const u = data.user;
  if (!u) return { kind: "none" };
  const { data: row, error } = await sb.from("organizers").select(COLS).eq("id", u.id).maybeSingle();
  if (error) return { kind: "error", message: errText(error.message) };
  if (!row) return { kind: "baru", email: u.email ?? "", name: String(u.user_metadata?.full_name ?? u.user_metadata?.name ?? "") };
  return { kind: "ok", account: fromRow(row) };
}

// ------------------------------- Profil -------------------------------

const COLS = "id,name,email,company,role,event_types,promo,created_at";
type Row = {
  id: string;
  name: string;
  email: string;
  company: string;
  role: string;
  event_types: string[];
  promo: boolean;
  created_at: string;
};
const fromRow = (r: Row): Account => ({ id: r.id, name: r.name, email: r.email, company: r.company, role: r.role, eventTypes: r.event_types ?? [], promo: r.promo, createdAt: Date.parse(r.created_at) });

/** Simpan data penyelenggara (buat baru atau ubah). Email selalu diambil dari akun masuk. */
export async function saveProfile(a: Omit<Account, "id" | "email" | "createdAt"> & { agreedPrivacy?: boolean }): Promise<Account> {
  const sb = await cloud();
  const { data } = await sb.auth.getUser();
  const u = data.user;
  if (!u) throw new Error("Sesi masuk habis. Masuk lagi dulu.");
  const row = {
    id: u.id,
    name: a.name,
    email: u.email ?? "",
    company: a.company,
    role: a.role,
    event_types: a.eventTypes,
    promo: a.promo,
    ...(a.agreedPrivacy ? { privacy_agreed_at: new Date().toISOString() } : {}),
  };
  const { data: saved, error } = await sb.from("organizers").upsert(row).select(COLS).single();
  if (error) throw new Error(errText(error.message));
  return fromRow(saved as Row);
}

export async function signOut(): Promise<void> {
  const sb = await cloud();
  await sb.auth.signOut({ scope: "local" });
}

/** Hapus akun & catatan pemakaian (permanen). */
export async function deleteAccount(): Promise<void> {
  const sb = await cloud();
  const { error } = await sb.rpc("hapus_akun");
  if (error) throw new Error(errText(error.message));
  await sb.auth.signOut({ scope: "local" });
}

/** Berhenti berlangganan email promosi lewat tautan di email (tanpa perlu masuk). */
export async function unsubscribe(token: string): Promise<boolean> {
  const sb = await cloud();
  const { data, error } = await sb.rpc("berhenti_promo", { t: token });
  if (error) throw new Error(errText(error.message));
  return !!data;
}

// ------------------------------- Pemakaian -------------------------------
// Hanya angka: berapa acara dibuat & berapa undian dijalankan. Dicatat di perangkat dulu (antrean),
// lalu dikirim saat online. Undian offline tetap terhitung begitu perangkat online lagi.

type Usage = { kind: "acara" | "undian"; n: number; at: string };
const QKEY = ns("doorprize.antrean-pemakaian");

function queue(): Usage[] {
  try {
    return JSON.parse(localStorage.getItem(QKEY) ?? "[]") as Usage[];
  } catch {
    return [];
  }
}

export function logUsage(kind: Usage["kind"], n = 1): void {
  if (!CLOUD_ON || n <= 0) return;
  try {
    localStorage.setItem(QKEY, JSON.stringify([...queue(), { kind, n, at: new Date().toISOString() }].slice(-500)));
  } catch {
    /* abaikan */
  }
  void flushUsage();
}

let flushing = false;
export async function flushUsage(): Promise<void> {
  if (!CLOUD_ON || flushing || !navigator.onLine) return;
  const items = queue();
  if (!items.length) return;
  flushing = true;
  try {
    const sb = await cloud();
    const { data } = await sb.auth.getSession(); // tanpa internet: pakai sesi tersimpan
    const uid = data.session?.user.id;
    if (!uid) return;
    const { error } = await sb.from("usage_log").insert(items.map((x) => ({ user_id: uid, kind: x.kind, n: x.n, at: x.at })));
    if (!error) localStorage.setItem(QKEY, JSON.stringify(queue().slice(items.length)));
  } catch {
    /* coba lagi nanti */
  } finally {
    flushing = false;
  }
}

/** Pemakaian bulan ini dari server (semua perangkat). */
export async function usageThisMonth(): Promise<{ events: number; draws: number } | null> {
  try {
    const sb = await cloud();
    const d = new Date();
    const from = new Date(d.getFullYear(), d.getMonth(), 1).toISOString();
    const { data, error } = await sb.from("usage_log").select("kind,n").gte("at", from);
    if (error || !data) return null;
    const sum = (k: string) => data.filter((r) => r.kind === k).reduce((a, r) => a + (r.n as number), 0);
    return { events: sum("acara"), draws: sum("undian") };
  } catch {
    return null;
  }
}

/** Pesan error server → bahasa sehari-hari. */
function errText(m: string): string {
  const s = m.toLowerCase();
  if (s.includes("rate limit") || s.includes("too many") || s.includes("security purposes")) return "Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.";
  if (s.includes("expired") || s.includes("invalid") || s.includes("code verifier")) return "Tautan masuk sudah kedaluwarsa atau dibuka di browser lain. Minta tautan baru dari browser ini.";
  if (s.includes("fetch") || s.includes("network")) return "Tidak tersambung ke internet. Masuk butuh internet (sekali saja).";
  return m;
}
