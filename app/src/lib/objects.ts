import type { Palette, PyroMode, RevealItem, RevealObject, SceneObjects, Session, ShowState } from "@/engine/types";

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

/** Objek layar pemenang yang bisa dipilih bebas (boleh digabung). */
export const REVEAL_ITEMS: { id: RevealItem; label: string; desc: string }[] = [
  { id: "balon", label: "Balon", desc: "Buket balon kiri-kanan" },
  { id: "bintang", label: "Bintang foil", desc: "Balon bintang mengilap" },
  { id: "kado", label: "Kado", desc: "Kotak kado di bawah" },
  { id: "pita", label: "Pita serpentin", desc: "Pita spiral menjuntai" },
  { id: "confetti", label: "Confetti", desc: "Hujan confetti foil" },
];

/** Paket lama → objek yang setara (supaya acara lama tetap tampil sama). */
const FROM_PRESET: Record<RevealObject, RevealItem[]> = {
  balon: ["balon", "bintang", "kado", "pita", "confetti"],
  kado: ["kado", "pita", "confetti"],
  bintang: ["bintang", "confetti"],
  confetti: ["confetti"],
  polos: [],
};

export const revealItemsOf = (state: Pick<ShowState, "settings">): RevealItem[] => {
  const o = objectsOf(state);
  return o.revealItems ?? FROM_PRESET[o.reveal] ?? FROM_PRESET.balon;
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
