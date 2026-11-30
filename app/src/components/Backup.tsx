"use client";

import { useRef, useState } from "react";
import { resumeAfterReload } from "@/engine/engine";
import type { ShowState } from "@/engine/types";
import { BACKUP_EXT, backupFilename, makeBackup, parseBackup, restoreBackup, type BackupInfo } from "@/lib/backup";
import { downloadBlob } from "@/lib/export";
import { Dialog } from "./ui";

const fmt = (d: Date) => (isNaN(d.getTime()) ? "-" : d.toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" }));

/**
 * Tombol "Buka file acara": pilih file → tampilkan isinya → konfirmasi → ganti acara di perangkat ini.
 * `current` = acara yang sedang ada (untuk peringatan bahwa acara ini akan diganti).
 */
export function OpenBackup({ current, onLoaded, onError, className = "btn b-sm b-sec", children = "Buka file acara" }: { current?: ShowState | null; onLoaded: (s: ShowState) => void; onError: (msg: string) => void; className?: string; children?: React.ReactNode }) {
  const input = useRef<HTMLInputElement>(null);
  const [info, setInfo] = useState<BackupInfo | null>(null);
  const pick = async (f: File | undefined) => {
    if (!f) return;
    try {
      setInfo(parseBackup(await f.text()));
    } catch (e) {
      onError((e as Error).message);
    }
  };
  const apply = async () => {
    if (!info) return;
    try {
      const s = await restoreBackup(info.file);
      setInfo(null);
      onLoaded(resumeAfterReload(s, Date.now()));
    } catch {
      setInfo(null);
      onError("File acara gagal dibuka. Coba simpan ulang dari laptop asalnya.");
    }
  };
  const replacing = !!current && (current.participants.length > 0 || current.draws.length > 0);
  return (
    <>
      <button className={className} onClick={() => input.current?.click()}>{children}</button>
      <input
        ref={input}
        type="file"
        accept={`${BACKUP_EXT},application/json`}
        hidden
        onChange={(e) => {
          void pick(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      {info && (
        <Dialog tone={replacing ? "dng" : "go"} icon={replacing ? "!" : "✓"} title={`Buka "${info.title}"?`} confirm={replacing ? "Ganti dengan file ini" : "Buka acara"} onConfirm={() => void apply()} onCancel={() => setInfo(null)}>
          <b>{info.participants}</b> peserta · <b>{info.prizes}</b> hadiah · <b>{info.draws}</b> hasil undian
          <br />
          Disimpan {fmt(info.savedAt)}
          {replacing && (
            <>
              <br />
              <br />
              Acara yang sekarang ada di perangkat ini <b>akan diganti</b>. Simpan dulu ke file kalau masih dibutuhkan.
            </>
          )}
        </Dialog>
      )}
    </>
  );
}

/** Kartu "File acara" di jendela operator: simpan & buka. */
export function BackupCard({ state, setState, toast }: { state: ShowState; setState: (s: ShowState) => void; toast: (msg: string, tone?: "go" | "warn") => void }) {
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try {
      downloadBlob(backupFilename(state), await makeBackup(state));
      toast("File acara disimpan");
    } catch {
      toast("Gagal menyimpan file acara", "warn");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="card col" style={{ gap: 10 }}>
      <div className="row">
        <div className="lbl">File acara</div>
        <span className="small muted right">cadangan & pindah laptop</span>
      </div>
      <div className="small muted" style={{ lineHeight: 1.6 }}>
        Simpan seluruh acara (peserta, hadiah & foto, logo, tema, frame LED, hasil undian) ke satu file <b>{BACKUP_EXT}</b>. Simpan sebelum berangkat ke venue dan setelah show, lalu taruh di flashdisk.
      </div>
      <div className="row wrap">
        <button className="btn b-sm b-pri" onClick={() => void save()} disabled={busy}>{busy ? "Menyimpan…" : "Simpan file acara"}</button>
        <OpenBackup current={state} onLoaded={(s) => { setState(s); toast("Acara dibuka dari file"); }} onError={(m) => toast(m, "warn")} />
      </div>
    </div>
  );
}
