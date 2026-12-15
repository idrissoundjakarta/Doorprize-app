import type { ShowState } from "@/engine/types";
import { loadAsset, normalize, saveAsset } from "./storage";

/**
 * File acara (backup): seluruh acara dalam satu file, untuk dipindah ke laptop lain
 * atau dipulihkan kalau laptop bermasalah. Isinya peserta, sesi & hadiah (termasuk foto),
 * logo, tema, pengaturan LED + gambar frame, dan hasil undian.
 */
export const BACKUP_FORMAT = "doorprize-acara";
export const BACKUP_EXT = ".doorprize";

export type BackupFile = {
  format: typeof BACKUP_FORMAT;
  version: 1;
  savedAt: string;
  state: ShowState;
  /** Aset besar yang disimpan terpisah (mis. frame LED), sebagai data URL. */
  assets: Record<string, string>;
};

function blobToDataUrl(b: Blob): Promise<string> {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result as string);
    r.onerror = () => rej(r.error);
    r.readAsDataURL(b);
  });
}

async function dataUrlToBlob(u: string): Promise<Blob> {
  return (await fetch(u)).blob();
}

/** Id aset yang dipakai acara ini. */
export function assetIds(state: ShowState): string[] {
  const id = state.settings.led?.frameId;
  // Frame LED + font upload (font brand) ikut di file acara.
  return [...(id ? [id] : []), ...(state.settings.theme.customFonts ?? []).map((f) => f.id)];
}

export async function makeBackup(state: ShowState, now = new Date()): Promise<Blob> {
  const assets: Record<string, string> = {};
  for (const id of assetIds(state)) {
    const b = await loadAsset(id);
    if (b) assets[id] = await blobToDataUrl(b);
  }
  const file: BackupFile = { format: BACKUP_FORMAT, version: 1, savedAt: now.toISOString(), state, assets };
  return new Blob([JSON.stringify(file)], { type: "application/json" });
}

export function backupFilename(state: ShowState, now = new Date()): string {
  const slug = (state.settings.eventTitle || "acara").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "acara";
  const stamp = now.toISOString().slice(0, 16).replace("T", "-").replace(":", "");
  return `acara-${slug}-${stamp}${BACKUP_EXT}`;
}

export type BackupInfo = { file: BackupFile; title: string; participants: number; prizes: number; draws: number; savedAt: Date };

/** Baca & periksa file acara. Melempar Error berisi pesan yang bisa ditampilkan ke operator. */
export function parseBackup(text: string): BackupInfo {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("File ini bukan file acara (isinya tidak terbaca).");
  }
  const f = data as Partial<BackupFile>;
  if (!f || f.format !== BACKUP_FORMAT) throw new Error("File ini bukan file acara dari aplikasi ini.");
  if (f.version !== 1) throw new Error("Versi file acara tidak dikenali. Perbarui aplikasi lalu coba lagi.");
  const s = f.state as ShowState | undefined;
  if (!s || !Array.isArray(s.participants) || !Array.isArray(s.sessions) || !Array.isArray(s.draws) || !s.settings || !s.scene)
    throw new Error("File acara rusak atau tidak lengkap.");
  return {
    file: f as BackupFile,
    title: s.settings.eventTitle || "Acara tanpa judul",
    participants: s.participants.length,
    prizes: s.sessions.reduce((n, x) => n + x.prizes.length, 0),
    draws: s.draws.length,
    savedAt: new Date(f.savedAt ?? 0),
  };
}

/** Pulihkan aset dari file lalu kembalikan state yang siap dipakai. */
export async function restoreBackup(file: BackupFile): Promise<ShowState> {
  for (const [id, url] of Object.entries(file.assets ?? {})) await saveAsset(id, await dataUrlToBlob(url));
  return normalize(file.state);
}
