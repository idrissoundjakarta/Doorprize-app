"use client";

import { useEffect, useRef, useState } from "react";
import { loadImage } from "@/lib/image";

/** Rasio foto hadiah di layar show (lihat .photo di show.css). */
export const PRIZE_ASPECT = 13 / 10;
/** Ukuran hasil yang disimpan. */
const OUT_W = 1040;
const OUT_H = Math.round(OUT_W / PRIZE_ASPECT);
/** Di bawah ini foto mulai terlihat pecah di layar LED besar. */
export const MIN_W = 520;
export const MIN_H = 400;
export const MAX_MB = 20;

type Mode = "potong" | "utuh";

/**
 * Atur foto hadiah sebelum disimpan (seperti crop di WhatsApp):
 * - Area terang = yang tampil di layar; area redup = bagian yang terpotong.
 * - Geser untuk mengatur posisi, slider untuk zoom.
 * - "Tampilkan utuh": tanpa dipotong, sisi kosong diisi versi blur dari foto itu sendiri.
 * - Peringatan kalau resolusi terlalu kecil untuk layar LED.
 */
export function CropDialog({ file, onDone, onCancel }: { file: File; onDone: (dataUrl: string) => void; onCancel: () => void }) {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [loadErr, setLoadErr] = useState("");
  const tooBig = file.size > MAX_MB * 1024 * 1024;
  const err = tooBig ? `File terlalu besar (${(file.size / 1024 / 1024).toFixed(1)} MB). Maksimal ${MAX_MB} MB.` : loadErr;
  const [mode, setMode] = useState<Mode>("potong");
  const [zoom, setZoom] = useState(1);
  const [off, setOff] = useState({ x: 0, y: 0 });
  const frameRef = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(480);
  const H = W / PRIZE_ASPECT;
  const drag = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);

  useEffect(() => {
    if (tooBig) return;
    const url = URL.createObjectURL(file);
    loadImage(url)
      .then(setImg)
      .catch(() => setLoadErr("File ini tidak bisa dibaca sebagai gambar. Coba JPG atau PNG."));
    return () => URL.revokeObjectURL(url);
  }, [file, tooBig]);

  // Lebar bingkai mengikuti lebar dialog (HP kecil tetap muat).
  useEffect(() => {
    const el = frameRef.current?.parentElement;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(Math.min(480, el.clientWidth - 24))); // dikurangi padding
    ro.observe(el);
    return () => ro.disconnect();
  }, [img]);

  const iw = img?.naturalWidth ?? 1, ih = img?.naturalHeight ?? 1;
  const base = Math.max(W / iw, H / ih);
  const scale = base * zoom;
  const dw = iw * scale, dh = ih * scale;
  const clampOff = (x: number, y: number) => ({ x: Math.min(0, Math.max(W - dw, x)), y: Math.min(0, Math.max(H - dh, y)) });
  const pos = clampOff(off.x, off.y);

  // Foto baru / ukuran bingkai berubah: mulai dari tengah, tanpa zoom.
  useEffect(() => {
    if (!img) return;
    const b = Math.max(W / img.naturalWidth, H / img.naturalHeight);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- posisi awal bergantung ukuran foto & bingkai
    setZoom(1);
    setOff({ x: (W - img.naturalWidth * b) / 2, y: (H - img.naturalHeight * b) / 2 });
  }, [img, W, H]);

  // Resolusi asli yang benar-benar terpakai.
  const usedW = mode === "potong" ? Math.round(W / scale) : iw;
  const usedH = mode === "potong" ? Math.round(H / scale) : ih;
  const small = usedW < MIN_W || usedH < MIN_H;
  const cutPct = mode === "potong" ? Math.round((1 - (usedW * usedH) / (iw * ih)) * 100) : 0;

  const setZoomKeep = (z: number) => {
    // Zoom ke arah tengah bingkai.
    const cx = (W / 2 - pos.x) / scale, cy = (H / 2 - pos.y) / scale;
    const ns = base * z;
    setZoom(z);
    setOff(clampOffFor(W / 2 - cx * ns, H / 2 - cy * ns, iw * ns, ih * ns));
  };
  const clampOffFor = (x: number, y: number, w: number, h: number) => ({ x: Math.min(0, Math.max(W - w, x)), y: Math.min(0, Math.max(H - h, y)) });

  const save = () => {
    if (!img) return;
    const c = document.createElement("canvas");
    c.width = OUT_W;
    c.height = OUT_H;
    const g = c.getContext("2d")!;
    if (mode === "potong") {
      g.drawImage(img, -pos.x / scale, -pos.y / scale, W / scale, H / scale, 0, 0, OUT_W, OUT_H);
    } else {
      // Latar: foto yang sama diperbesar & diblur, lalu foto utuh di tengah.
      const cover = Math.max(OUT_W / iw, OUT_H / ih);
      g.filter = "blur(28px) brightness(0.75)";
      g.drawImage(img, (OUT_W - iw * cover) / 2 - 40, (OUT_H - ih * cover) / 2 - 40, iw * cover + 80, ih * cover + 80);
      g.filter = "none";
      const fit = Math.min(OUT_W / iw, OUT_H / ih);
      g.drawImage(img, (OUT_W - iw * fit) / 2, (OUT_H - ih * fit) / 2, iw * fit, ih * fit);
    }
    onDone(c.toDataURL("image/jpeg", 0.88));
  };

  const fit = Math.min(W / iw, H / ih);
  return (
    <div className="overlay" onClick={onCancel}>
      <div className="dialog crop-dialog" onClick={(e) => e.stopPropagation()}>
        <div className="h2" style={{ fontSize: 22 }}>Atur foto hadiah</div>
        {err ? (
          <div className="chip c-dng" style={{ whiteSpace: "normal", marginTop: 14, lineHeight: 1.5 }}>✕ {err}</div>
        ) : !img ? (
          <div className="muted" style={{ marginTop: 14 }}>Memuat foto…</div>
        ) : (
          <>
            <div className="muted small" style={{ marginTop: 6, lineHeight: 1.5 }}>
              {mode === "potong" ? "Area terang = yang tampil di layar. Area redup akan terpotong. Geser foto untuk mengatur posisi." : "Foto tampil utuh tanpa dipotong. Sisi kosong diisi versi blur dari foto ini."}
            </div>
            <div className="seg g" style={{ alignSelf: "start", marginTop: 12 }}>
              <button className={mode === "potong" ? "on" : ""} onClick={() => setMode("potong")}>Potong pas bingkai</button>
              <button className={mode === "utuh" ? "on" : ""} onClick={() => setMode("utuh")}>Tampilkan utuh</button>
            </div>
            <div className="crop-stage">
              <div
                ref={frameRef}
                className="crop-frame"
                style={{ width: W, height: H, cursor: mode === "potong" ? "grab" : "default" }}
                onPointerDown={(e) => {
                  if (mode !== "potong") return;
                  e.currentTarget.setPointerCapture?.(e.pointerId);
                  drag.current = { x: e.clientX, y: e.clientY, ox: pos.x, oy: pos.y };
                }}
                onPointerMove={(e) => {
                  const d = drag.current;
                  if (d) setOff(clampOff(d.ox + e.clientX - d.x, d.oy + e.clientY - d.y));
                }}
                onPointerUp={() => (drag.current = null)}
                onPointerCancel={() => (drag.current = null)}
              >
                {mode === "potong" ? (
                  <>
                    {/* Bagian yang terpotong (redup, di luar bingkai) */}
                    <img src={img.src} alt="" className="crop-ghost" style={{ width: dw, height: dh, left: pos.x, top: pos.y }} draggable={false} />
                    <div className="crop-window"><img src={img.src} alt="" style={{ width: dw, height: dh, left: pos.x, top: pos.y }} draggable={false} /></div>
                  </>
                ) : (
                  <div className="crop-window" style={{ background: "#222" }}>
                    <img src={img.src} alt="" style={{ width: W * 1.2, height: H * 1.2, left: -W * 0.1, top: -H * 0.1, objectFit: "cover", filter: "blur(14px) brightness(.75)" }} draggable={false} />
                    <img src={img.src} alt="" style={{ width: iw * fit, height: ih * fit, left: (W - iw * fit) / 2, top: (H - ih * fit) / 2 }} draggable={false} />
                  </div>
                )}
              </div>
            </div>
            {mode === "potong" && (
              <label className="f" style={{ marginTop: 4 }}>
                Zoom
                <input type="range" min={1} max={4} step={0.01} value={zoom} onChange={(e) => setZoomKeep(+e.target.value)} />
              </label>
            )}
            <div className="row wrap" style={{ gap: 8, marginTop: 10 }}>
              <span className="chip c-neu">Foto asli {iw}×{ih} px</span>
              {mode === "potong" && cutPct > 0 && <span className="chip c-info">i {cutPct}% foto terpotong</span>}
              {small ? (
                <span className="chip c-warn" style={{ whiteSpace: "normal" }}>! Resolusi kecil ({usedW}×{usedH} px), bisa terlihat pecah di LED. Disarankan minimal {MIN_W}×{MIN_H} px</span>
              ) : (
                <span className="chip c-go">✓ Resolusi cukup untuk LED</span>
              )}
            </div>
          </>
        )}
        <div className="row" style={{ marginTop: 20, gap: 12 }}>
          <button className="btn b-sec grow" onClick={onCancel}>Batal</button>
          {!err && <button className="btn b-pri grow" onClick={save} disabled={!img}>Pakai foto ini</button>}
        </div>
      </div>
    </div>
  );
}
