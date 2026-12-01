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

type Mode = "potong" | "utuh" | "transparan";

/** Cek apakah gambar punya latar transparan (PNG/WebP tanpa background). */
function hasTransparency(img: HTMLImageElement): boolean {
  const c = document.createElement("canvas");
  const s = Math.min(1, 200 / Math.max(img.naturalWidth, img.naturalHeight));
  c.width = Math.max(1, Math.round(img.naturalWidth * s));
  c.height = Math.max(1, Math.round(img.naturalHeight * s));
  const g = c.getContext("2d")!;
  g.drawImage(img, 0, 0, c.width, c.height);
  const d = g.getImageData(0, 0, c.width, c.height).data;
  let clear = 0;
  for (let i = 3; i < d.length; i += 4) if (d[i] < 20) clear++;
  return clear / (d.length / 4) > 0.04; // minimal 4% piksel transparan
}

/** Potong sisi transparan di sekeliling produk, kecilkan, simpan sebagai PNG. */
function cutoutPng(img: HTMLImageElement, max = 1200): string {
  const iw = img.naturalWidth, ih = img.naturalHeight;
  const c = document.createElement("canvas");
  c.width = iw;
  c.height = ih;
  const g = c.getContext("2d")!;
  g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, iw, ih).data;
  let x0 = iw, y0 = ih, x1 = 0, y1 = 0;
  for (let y = 0; y < ih; y += 2)
    for (let x = 0; x < iw; x += 2)
      if (d[(y * iw + x) * 4 + 3] > 12) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
  if (x1 <= x0 || y1 <= y0) [x0, y0, x1, y1] = [0, 0, iw - 1, ih - 1];
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1, sc = Math.min(1, max / Math.max(bw, bh));
  const o = document.createElement("canvas");
  o.width = Math.round(bw * sc);
  o.height = Math.round(bh * sc);
  o.getContext("2d")!.drawImage(c, x0, y0, bw, bh, 0, 0, o.width, o.height);
  return o.toDataURL("image/png");
}

/**
 * Atur foto hadiah sebelum disimpan (seperti crop di WhatsApp):
 * - Area terang = yang tampil di layar; area redup = bagian yang terpotong.
 * - Geser untuk mengatur posisi, slider untuk zoom.
 * - "Tampilkan utuh": tanpa dipotong, sisi kosong diisi versi blur dari foto itu sendiri.
 * - Peringatan kalau resolusi terlalu kecil untuk layar LED.
 */
export function CropDialog({ file, onDone, onCancel }: { file: File; onDone: (dataUrl: string, cutout: boolean) => void; onCancel: () => void }) {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [loadErr, setLoadErr] = useState("");
  const tooBig = file.size > MAX_MB * 1024 * 1024;
  const err = tooBig ? `File terlalu besar (${(file.size / 1024 / 1024).toFixed(1)} MB). Maksimal ${MAX_MB} MB.` : loadErr;
  const [mode, setMode] = useState<Mode>("potong");
  const [transparent, setTransparent] = useState(false);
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
      .then((im) => {
        setImg(im);
        if (hasTransparency(im)) {
          setTransparent(true);
          setMode("transparan");
        }
      })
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
    if (mode === "transparan") {
      onDone(cutoutPng(img), true);
      return;
    }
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
    onDone(c.toDataURL("image/jpeg", 0.88), false);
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
              {mode === "potong"
                ? "Area terang = yang tampil di layar. Area redup akan terpotong. Geser foto untuk mengatur posisi."
                : mode === "utuh"
                  ? "Foto tampil utuh tanpa dipotong. Sisi kosong diisi versi blur dari foto ini."
                  : "Latar foto ini transparan: produk tampil tanpa kotak, langsung berdiri di podium. Tampilan paling premium."}
            </div>
            <div className="seg g" style={{ alignSelf: "start", marginTop: 12 }}>
              <button className={mode === "potong" ? "on" : ""} onClick={() => setMode("potong")}>Potong</button>
              <button className={mode === "utuh" ? "on" : ""} onClick={() => setMode("utuh")}>Utuh</button>
              {transparent && <button className={mode === "transparan" ? "on" : ""} onClick={() => setMode("transparan")}>Tanpa kotak ✦</button>}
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
                ) : mode === "transparan" ? (
                  <div className="crop-window crop-checker">
                    <img src={img.src} alt="" style={{ width: iw * fit, height: ih * fit, left: (W - iw * fit) / 2, top: (H - ih * fit) / 2 }} draggable={false} />
                  </div>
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
