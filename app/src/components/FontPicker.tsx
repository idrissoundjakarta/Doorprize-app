"use client";

import { useRef, useState, type ChangeEvent } from "react";
import { uid } from "@/engine/rng";
import type { Theme } from "@/engine/types";
import { CUSTOM_PREFIX, FONTS, FONT_GROUPS, MAX_FONT_MB, fontLabel, fontStack, inspectFont, isCustom, loadCustomFont, useThemeFonts, warmFonts, type CustomFont } from "@/lib/fonts";
import { deleteAsset, saveAsset } from "@/lib/storage";
import { Dialog } from "./ui";

type Which = "fontTitle" | "fontBody";
const SAMPLE: Record<Which, string> = { fontTitle: "Grand Prize", fontBody: "007 Andi Pratama" };
const LABEL: Record<Which, string> = { fontTitle: "Font judul", fontBody: "Font nomor & nama" };

/** Nama tampilan dari nama file font ("BrandSans-Bold.otf" → "BrandSans Bold"). */
const nameFromFile = (n: string) => n.replace(/\.(ttf|otf|woff2?)$/i, "").replace(/[-_]+/g, " ").trim() || "Font saya";

/**
 * Pemilih font: daftar font bawaan dikelompokkan per kesan (tiap nama tampil dengan font-nya sendiri)
 * + "Upload font sendiri" di tempat yang sama, untuk font brand klien.
 */
export function FontPickers({ theme, setTheme }: { theme: Theme; setTheme: (p: Partial<Theme>) => void }) {
  const [open, setOpen] = useState<Which | null>(null);
  const [warn, setWarn] = useState<null | { msg: string; apply: () => void }>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const target = useRef<Which>("fontTitle");
  const custom = theme.customFonts ?? [];
  useThemeFonts(theme);

  const choose = (which: Which, id: string) => {
    if (!isCustom(id)) warmFonts([id]); // simpan untuk offline
    setTheme({ [which]: id } as Partial<Theme>);
    setOpen(null);
  };

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    setErr("");
    if (!f) return;
    if (!/\.(ttf|otf|woff2?)$/i.test(f.name)) return setErr("Format font tidak dikenali. Pakai file .ttf, .otf, .woff, atau .woff2.");
    if (f.size > MAX_FONT_MB * 1024 * 1024) return setErr(`File font terlalu besar (${(f.size / 1024 / 1024).toFixed(1)} MB). Maksimal ${MAX_FONT_MB} MB.`);
    setBusy(true);
    const buf = await f.arrayBuffer();
    const info = await inspectFont(buf);
    setBusy(false);
    if (!info.ok) return setErr("File ini tidak bisa dibaca sebagai font. Coba ekspor ulang sebagai .ttf atau .woff2.");
    const which = target.current;
    const apply = async () => {
      const id = `${CUSTOM_PREFIX}${uid().slice(0, 8)}`;
      await saveAsset(id, new Blob([buf], { type: "font/ttf" }));
      await loadCustomFont(id);
      const cf: CustomFont = { id, name: nameFromFile(f.name), size: f.size };
      setTheme({ customFonts: [...custom, cf], [which]: id } as Partial<Theme>);
      setOpen(null);
    };
    if (!info.digits) setWarn({ msg: "Font ini tidak punya semua angka 0–9. Angka pemenang akan tampil dengan font cadangan. Tetap pakai?", apply: () => void apply() });
    else void apply();
  };

  const remove = (cf: CustomFont) => {
    void deleteAsset(cf.id);
    const patch: Partial<Theme> = { customFonts: custom.filter((c) => c.id !== cf.id) };
    if (theme.fontTitle === cf.id) patch.fontTitle = "Cormorant";
    if (theme.fontBody === cf.id) patch.fontBody = "Manrope";
    setTheme(patch);
  };

  const picker = (which: Which) => {
    const cur = theme[which];
    const isOpen = open === which;
    return (
      <div className="fp">
        <div className="f" style={{ fontSize: 12, color: "var(--mut)", fontWeight: 500 }}>{LABEL[which]}</div>
        <button className={`fp-current ${isOpen ? "open" : ""}`} onClick={() => setOpen(isOpen ? null : which)}>
          <span style={{ fontFamily: fontStack(cur, which === "fontTitle" ? "serif" : "sans-serif"), fontSize: 20, fontWeight: which === "fontBody" ? 700 : 500 }}>{fontLabel(cur, custom)}</span>
          {isCustom(cur) && <span className="chip c-champ" style={{ padding: "2px 8px", fontSize: 10 }}>font kamu</span>}
          <span className="fp-caret">▾</span>
        </button>
        {isOpen && (
          <div className="fp-panel">
            <button className="fp-upload" disabled={busy} onClick={() => { target.current = which; fileRef.current?.click(); }}>
              <span className="fp-upload-ico">Aa<b>+</b></span>
              <span><b>{busy ? "Memeriksa font…" : "Upload font sendiri"}</b><span className="small muted">Font brand klien · .ttf .otf .woff2 · maks {MAX_FONT_MB} MB</span></span>
            </button>
            {custom.length > 0 && (
              <div className="fp-group">
                <div className="fp-glabel">Font kamu</div>
                {custom.map((cf) => (
                  <div key={cf.id} className={`fp-item ${cur === cf.id ? "on" : ""}`}>
                    <button className="fp-pick" onClick={() => choose(which, cf.id)}>
                      <span className="fp-name">{cf.name}</span>
                      <span className="fp-sample" style={{ fontFamily: fontStack(cf.id, "sans-serif") }}>{SAMPLE[which]}</span>
                    </button>
                    <button className="icon-btn dng" title="Hapus font ini" onClick={() => remove(cf)}>✕</button>
                  </div>
                ))}
              </div>
            )}
            {FONT_GROUPS.map((g) => (
              <div key={g} className="fp-group">
                <div className="fp-glabel">{g}</div>
                {FONTS.filter((f) => f.group === g).map((f) => (
                  <div key={f.id} className={`fp-item ${cur === f.id ? "on" : ""}`}>
                    <button className="fp-pick" onClick={() => choose(which, f.id)}>
                      <span className="fp-name">{f.label}</span>
                      <span className="fp-sample" style={{ fontFamily: fontStack(f.id, f.serif ? "serif" : "sans-serif"), fontWeight: which === "fontBody" ? 700 : 500 }}>{SAMPLE[which]}</span>
                    </button>
                    {cur === f.id && <span className="fp-check">✓</span>}
                  </div>
                ))}
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      <div className="grid2">
        {picker("fontTitle")}
        {picker("fontBody")}
      </div>
      <input ref={fileRef} type="file" accept=".ttf,.otf,.woff,.woff2,font/ttf,font/otf,font/woff,font/woff2" hidden onChange={(e) => void onFile(e)} />
      {err && <div className="chip c-dng" style={{ whiteSpace: "normal", alignSelf: "start", lineHeight: 1.5 }}>✕ {err}</div>}
      <div className="small muted" style={{ lineHeight: 1.6 }}>
        Font bawaan berlisensi bebas untuk komersial. Font yang di-upload disimpan di perangkat ini dan ikut di file acara. <b>Pastikan lisensi font brand mengizinkan dipakai di aplikasi/layar</b>; banyak font berbayar hanya berlisensi desktop.
      </div>
      {warn && (
        <Dialog tone="go" icon="!" title="Angka tidak lengkap" confirm="Tetap pakai" onCancel={() => setWarn(null)} onConfirm={() => { warn.apply(); setWarn(null); }}>
          {warn.msg}
        </Dialog>
      )}
    </>
  );
}
