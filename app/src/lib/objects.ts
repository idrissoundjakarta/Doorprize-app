import type { Palette, PyroMode, SceneObjects, Session, ShowState } from "@/engine/types";

export const DEFAULT_OBJECTS: SceneObjects = { showcase: "bertingkat", reveal: "balon", pyro: "grand" };

export const objectsOf = (state: Pick<ShowState, "settings">): SceneObjects => ({ ...DEFAULT_OBJECTS, ...state.settings.objects });

/** Warna objek (3D, background, amplop, dll.), terpisah dari warna teks. */
export const objColors = (p: Palette): { obj: string; obj2: string } => ({ obj: p.obj ?? p.primary, obj2: p.obj2 ?? p.primary2 });

/** Sesi hadiah utama: ditandai manual, atau (data lama) namanya mengandung "grand". */
export const isGrandSession = (s?: Pick<Session, "grand" | "name">): boolean => (s?.grand !== undefined ? s.grand : /grand/i.test(s?.name ?? ""));

export const SHOWCASE_INFO: Record<SceneObjects["showcase"], { label: string; desc: string }> = {
  bertingkat: { label: "Podium bertingkat", desc: "Tiga tingkat bundar + sorot lampu" },
  tunggal: { label: "Panggung bundar", desc: "Satu panggung lebar, lebih kalem" },
  panggungkado: { label: "Panggung + kado", desc: "Panggung bundar dikelilingi kado berpita" },
  kotak: { label: "Podium kotak", desc: "Tiga tingkat kotak, kesan modern" },
  tanpa: { label: "Tanpa podium", desc: "Foto hadiah melayang saja" },
};

export const REVEAL_INFO: Record<SceneObjects["reveal"], { label: string; desc: string }> = {
  balon: { label: "Balon & kado", desc: "Buket balon, bintang foil, kado, pita, confetti" },
  kado: { label: "Kado & pita", desc: "Tanpa balon: kado, pita serpentin, confetti" },
  bintang: { label: "Bintang foil", desc: "Balon bintang + confetti, elegan" },
  confetti: { label: "Confetti saja", desc: "Hujan confetti foil, tanpa objek lain" },
  polos: { label: "Polos", desc: "Tanpa objek & confetti, paling bersih" },
};

export const PYRO_INFO: Record<PyroMode, { label: string; desc: string }> = {
  grand: { label: "Hanya Grand prize", desc: "Momen hadiah utama terasa paling spesial" },
  semua: { label: "Semua pemenang", desc: "Setiap pemenang disambut percikan" },
  tidak: { label: "Tidak ada", desc: "Tanpa percikan" },
};

/** Apakah layar pemenang hadiah ini memakai percikan emas? Pengaturan per hadiah mengalahkan pengaturan acara. */
export function pyroOn(state: Pick<ShowState, "settings" | "sessions">, session: number, prize: number): boolean {
  const s = state.sessions[session];
  const p = s?.prizes[prize];
  if (p?.pyro !== undefined) return p.pyro;
  const mode = objectsOf(state).pyro ?? "grand";
  return mode === "semua" || (mode === "grand" && isGrandSession(s));
}
