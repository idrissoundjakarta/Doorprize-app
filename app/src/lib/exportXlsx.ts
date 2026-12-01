import { getParticipant } from "@/engine/engine";
import type { ShowState } from "@/engine/types";

const STATUS = { sah: "Sah", hangus: "Hangus", pending: "Sedang tampil" } as const;

/** Baris sheet "Pemenang": semua hasil undian berurutan, termasuk yang hangus. */
export function winnerRows(state: ShowState): string[][] {
  const rows: string[][] = [["No", "Sesi", "Hadiah", "Nomor", "Nama", "Info", "Status", "Sumber", "Waktu"]];
  state.draws.forEach((d, i) => {
    const session = state.sessions.find((s) => s.id === d.sessionId);
    const prize = session?.prizes.find((p) => p.id === d.prizeId);
    const who = getParticipant(state, d.participantId);
    rows.push([
      String(i + 1),
      session?.name ?? "",
      prize?.name ?? "",
      who?.number ?? "",
      who?.name ?? "",
      who?.info ?? "",
      STATUS[d.status],
      d.source === "acak" ? "Diundi" : "Manual",
      new Date(d.at).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" }),
    ]);
  });
  return rows;
}

/** Baris sheet "Ringkasan": info acara + jumlah sah/hangus per hadiah. */
export function summaryRows(state: ShowState, now = new Date()): string[][] {
  const st = state.settings;
  const rows: string[][] = [
    ["Acara", st.eventTitle || "-"],
    ["Penyelenggara", st.companyName || "-"],
    ["Diexport", now.toLocaleString("id-ID", { dateStyle: "long", timeStyle: "short" })],
    ["Jumlah peserta", String(state.participants.length)],
    [],
    ["Sesi", "Hadiah", "Jumlah hadiah", "Pemenang sah", "Hangus", "Belum diundi"],
  ];
  let tq = 0, ts = 0, th = 0;
  for (const s of state.sessions)
    for (const p of s.prizes) {
      const sah = state.draws.filter((d) => d.prizeId === p.id && d.status === "sah").length;
      const hangus = state.draws.filter((d) => d.prizeId === p.id && d.status === "hangus").length;
      rows.push([s.name, p.name, String(p.qty), String(sah), String(hangus), String(Math.max(0, p.qty - sah))]);
      tq += p.qty;
      ts += sah;
      th += hangus;
    }
  rows.push(["Total", "", String(tq), String(ts), String(th), String(Math.max(0, tq - ts))]);
  return rows;
}

/** Sidik jari daftar peserta (SHA-256 dari semua nomor, diurutkan). Berubah kalau daftar diubah sedikit saja. */
export async function participantFingerprint(numbers: string[]): Promise<string> {
  const data = new TextEncoder().encode([...numbers].sort().join("\n"));
  const hash = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, "0")).join("").toUpperCase();
}

/** Baris sheet "Bukti Undian": cara pemenang dipilih + catatan tiap undian (untuk HR/panitia). */
export function fairnessRows(state: ShowState, fingerprint: string, now = new Date()): string[][] {
  const st = state.settings;
  const rows: string[][] = [
    ["LAPORAN UNDIAN"],
    ["Acara", st.eventTitle || "-"],
    ["Penyelenggara", st.companyName || "-"],
    ["Dibuat", now.toLocaleString("id-ID", { dateStyle: "long", timeStyle: "short" })],
    [],
    ["CARA PEMENANG DIPILIH"],
    ["Pengacak", "Pengacak kriptografis bawaan browser (crypto.getRandomValues) dengan metode tanpa bias. Setiap peserta yang ikut punya peluang yang sama."],
    ["Waktu pemilihan", "Pemenang dipilih tepat saat undian dimulai, sebelum animasi tampil. Animasi, tempo MC, dan waktu klik operator tidak memengaruhi hasil."],
    ["Aturan", "Satu peserta hanya bisa menang sekali. Pemenang yang hangus (tidak hadir) tetap tercatat di bawah dan tidak ikut diundi lagi."],
    ["Gladi", "Hasil gladi (latihan) dihapus dan tidak termasuk di laporan ini."],
    [],
    ["DAFTAR PESERTA"],
    ["Jumlah peserta", String(state.participants.length)],
    ["Sidik jari (SHA-256)", fingerprint],
    ["Arti sidik jari", "Kode unik dari seluruh nomor peserta. Kalau daftar peserta diubah (nomor ditambah, dihapus, atau diganti), kodenya ikut berubah. Bisa dicocokkan ulang dengan daftar asli."],
    [],
    ["CATATAN TIAP UNDIAN"],
    ["No", "Waktu", "Sesi", "Hadiah", "Nomor", "Status", "Peserta yang ikut diundi", "Peluang"],
  ];
  state.draws.forEach((d, i) => {
    const session = state.sessions.find((s) => s.id === d.sessionId);
    const prize = session?.prizes.find((p) => p.id === d.prizeId);
    const who = getParticipant(state, d.participantId);
    rows.push([
      String(i + 1),
      new Date(d.at).toLocaleString("id-ID", { dateStyle: "short", timeStyle: "medium" }),
      session?.name ?? "",
      prize?.name ?? "",
      who?.number ?? "",
      STATUS[d.status],
      d.pool ? String(d.pool) : "-",
      d.pool ? `1 dari ${d.pool}` : "-",
    ]);
  });
  return rows;
}

export function xlsxFilename(state: ShowState, now = new Date()): string {
  const slug = (state.settings.eventTitle || "acara").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "acara";
  return `pemenang-${slug}-${now.toISOString().slice(0, 10)}.xlsx`;
}

/** Buat file .xlsx (pembaca/penulis Excel dimuat hanya saat dibutuhkan). */
export async function winnersXlsx(state: ShowState): Promise<Blob> {
  const XLSX = await import("xlsx");
  const wb = XLSX.utils.book_new();
  const toSheet = (rows: string[][], widths: number[], numeric: number[] = []) => {
    // Semua sel teks (nomor kupon 007 tetap 007), kecuali kolom angka yang ditandai.
    const ws = XLSX.utils.aoa_to_sheet(rows.map((r, i) => r.map((v, c) => (i > 0 && numeric.includes(c) && /^\d+$/.test(v) ? Number(v) : v))));
    ws["!cols"] = widths.map((wch) => ({ wch }));
    return ws;
  };
  const w = winnerRows(state);
  const pemenang = toSheet(w, [5, 16, 28, 10, 26, 16, 14, 9, 20], [0]);
  pemenang["!autofilter"] = { ref: `A1:I${w.length}` };
  XLSX.utils.book_append_sheet(wb, pemenang, "Pemenang");
  XLSX.utils.book_append_sheet(wb, toSheet(summaryRows(state), [18, 28, 14, 14, 10, 14]), "Ringkasan");
  const fp = await participantFingerprint(state.participants.map((p) => p.number));
  XLSX.utils.book_append_sheet(wb, toSheet(fairnessRows(state, fp), [24, 22, 16, 28, 10, 12, 22, 12]), "Bukti Undian");
  const buf = XLSX.write(wb, { bookType: "xlsx", type: "array" }) as ArrayBuffer;
  return new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}
