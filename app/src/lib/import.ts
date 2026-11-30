import { uid } from "@/engine/rng";
import type { Participant } from "@/engine/types";

/** Batas karakter nama sebelum ditandai "disingkat di layar". */
export const LONG_NAME = 28;

/** Baca file xlsx/xls/csv menjadi baris & kolom (sheet pertama). */
export async function readSpreadsheet(file: File): Promise<string[][]> {
  if (/\.csv$/i.test(file.name) || file.type === "text/csv") {
    const text = await file.text();
    const sep = text.includes("\t") ? "\t" : (text.split("\n")[0].match(/;/g)?.length ?? 0) > (text.split("\n")[0].match(/,/g)?.length ?? 0) ? ";" : ",";
    return text.split(/\r?\n/).map((l) => splitCsv(l, sep));
  }
  const XLSX = await import("xlsx");
  const wb = XLSX.read(await file.arrayBuffer(), { type: "array" });
  const ws = wb.Sheets[wb.SheetNames[0]];
  return XLSX.utils.sheet_to_json<string[]>(ws, { header: 1, raw: false, defval: "" });
}

function splitCsv(line: string, sep: string): string[] {
  const out: string[] = [];
  let cur = "", q = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"') {
      if (q && line[i + 1] === '"') { cur += '"'; i++; } else q = !q;
    } else if (c === sep && !q) { out.push(cur); cur = ""; } else cur += c;
  }
  out.push(cur);
  return out;
}

export type ParseResult = {
  people: Participant[];
  dup: number;
  blank: number;
  long: number;
  /** Nomor berformat ilmiah dari Excel (mis. 1,23E+11): angka aslinya sudah rusak. */
  sci: number;
  /** Nomor yang lebih pendek dari kebanyakan nomor (kemungkinan angka 0 di depan hilang di Excel). */
  short: number;
  /** Panjang nomor yang paling umum (untuk tombol "samakan"). */
  padLen: number;
  /** Peserta dengan nama yang sama tapi nomor berbeda (mungkin orang yang sama terdaftar dua kali). */
  sameName: number;
  preview: { number: string; name: string; info: string; flag?: "dup" | "long" | "sci" | "short" | "name" }[];
};

const isSci = (n: string) => /^\d+([.,]\d+)?e[+-]?\d+$/i.test(n);

/**
 * Ubah baris menjadi peserta + bersihkan: lewati baris tanpa nomor & duplikat, tandai nama panjang,
 * dan deteksi masalah umum data dari Excel. `pad` = tambahkan 0 di depan nomor angka sampai sepanjang ini.
 */
export function parseRows(rows: string[][], map: { number: number; name: number; info: number }, opts: { pad?: number } = {}): ParseResult {
  const seen = new Set<string>();
  const people: Participant[] = [];
  let dup = 0, blank = 0, long = 0;
  const get = (r: string[], i: number) => (i >= 0 ? String(r[i] ?? "").trim().replace(/\s+/g, " ") : "");
  const raw: { number: string; name: string; info: string; dup: boolean }[] = [];
  for (const r of rows) {
    let number = get(r, map.number);
    const name = get(r, map.name), info = get(r, map.info);
    if (!number) { blank++; continue; }
    if (opts.pad && /^\d+$/.test(number) && number.length < opts.pad) number = number.padStart(opts.pad, "0");
    const isDup = seen.has(number);
    raw.push({ number, name, info, dup: isDup });
    if (isDup) { dup++; continue; }
    if (name.length > LONG_NAME) long++;
    seen.add(number);
    people.push({ id: uid(), number, name: name || undefined, info: info || undefined });
  }

  // Panjang nomor paling umum. Kalau sebagian nomor berawalan 0 (format kupon 007), nomor yang lebih pendek
  // kemungkinan kehilangan 0 di depan karena Excel menganggapnya angka.
  const lens = new Map<number, number>();
  for (const p of people) if (/^\d+$/.test(p.number)) lens.set(p.number.length, (lens.get(p.number.length) ?? 0) + 1);
  let padLen = 0, best = 0;
  for (const [l, c] of lens) if (c > best) { best = c; padLen = l; }
  const zeroStyle = people.some((p) => p.number.length === padLen && p.number.startsWith("0"));
  const isShort = (n: string) => zeroStyle && /^\d+$/.test(n) && n.length < padLen;
  const short = people.filter((p) => isShort(p.number)).length;
  const sci = people.filter((p) => isSci(p.number)).length;

  const names = new Map<string, number>();
  for (const p of people) if (p.name) names.set(p.name.toLowerCase(), (names.get(p.name.toLowerCase()) ?? 0) + 1);
  const twin = (n: string) => !!n && (names.get(n.toLowerCase()) ?? 0) > 1;
  let sameName = 0;
  for (const c of names.values()) if (c > 1) sameName += c;

  // Pratinjau: dahulukan baris yang bermasalah supaya langsung terlihat.
  const flagOf = (r: (typeof raw)[number]): ParseResult["preview"][number]["flag"] =>
    r.dup ? "dup" : isSci(r.number) ? "sci" : isShort(r.number) ? "short" : twin(r.name) ? "name" : r.name.length > LONG_NAME ? "long" : undefined;
  const flagged = raw.map((r) => ({ number: r.number, name: r.name, info: r.info, flag: flagOf(r) }));
  const problems = flagged.filter((r) => r.flag && r.flag !== "long").slice(0, 4);
  const preview = [...problems, ...flagged.filter((r) => !problems.includes(r))].slice(0, 8);
  return { people, dup, blank, long, sci, short, padLen, sameName, preview };
}
