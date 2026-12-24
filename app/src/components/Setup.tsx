"use client";

import { useEffect, useMemo, useRef, useState, type ChangeEvent, type ReactNode } from "react";
import { TEMPO_MS } from "@/engine/engine";
import { uid } from "@/engine/rng";
import { preflight, preflightOk } from "@/engine/preflight";
import { createShow, emptyShow, generateRange, sampleParticipants, sampleSessions } from "@/engine/sample";
import type { DrawStyle, Palette, Participant, PyroMode, Session, Settings, ShowState, SoundPack, Template, Theme } from "@/engine/types";
import { SOUND_PACKS, previewSoundPack, stopPreview } from "@/show/sound";
import { paletteFromImage } from "@/lib/color";
import { randomPalette } from "@/lib/randomPalette";
import { PYRO_INFO, REVEAL_ITEMS, SHOWCASE_INFO, isGrandSession, objectsOf, revealItemsOf } from "@/lib/objects";
import { fileToDataUrl } from "@/lib/image";
import { parseRows, readSpreadsheet } from "@/lib/import";
import { STYLE_INFO, TEMPLATE_PRESET } from "@/show/presets";
import { FontPickers } from "./FontPicker";
import { ShowView } from "@/show/ShowView";
import { LedStage } from "@/show/LedStage";
import { LED_PRESETS, describeLed, ledOf, makeTemplate, showRect } from "@/lib/led";
import { downloadBlob } from "@/lib/export";
import { deleteAsset, saveAsset } from "@/lib/storage";
import { loadImage } from "@/lib/image";
import { uid as newId } from "@/engine/rng";
import { PreflightList } from "./Preflight";
import { CropDialog, MAX_MB, MIN_H, MIN_W } from "./CropDialog";
import { Dialog, ImgPh, Toggle } from "./ui";

type Props = { state: ShowState; setState: (s: ShowState) => void; onDone: () => void; toast: (m: string) => void };
type Step = "acara" | "tampilan" | "layar" | "peserta" | "sesi" | "gaya";
type PreviewKind = "looping" | "showcase" | "draw" | "reveal";

const STEPS: { id: Step; label: string }[] = [
  { id: "acara", label: "Acara" },
  { id: "tampilan", label: "Tampilan" },
  { id: "layar", label: "Layar LED" },
  { id: "peserta", label: "Peserta" },
  { id: "sesi", label: "Sesi & hadiah" },
  { id: "gaya", label: "Gaya undian" },
];

export function Setup({ state, setState, onDone, toast }: Props) {
  const [step, setStep] = useState<Step>("acara");
  const stepsRef = useRef<HTMLDivElement>(null);
  // Pindah langkah (Lanjut / Sebelumnya / klik langkah): layar naik ke atas, supaya langkah baru
  // langsung terlihat dari awal tanpa perlu scroll. Tidak dijalankan saat Setup pertama dibuka.
  const firstStep = useRef(true);
  useEffect(() => {
    if (firstStep.current) {
      firstStep.current = false;
      return;
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [step]);
  // HP: deretan langkah bisa digeser; langkah yang aktif selalu digeser ke tengah supaya tidak terpotong.
  useEffect(() => {
    const list = stepsRef.current, on = list?.querySelector<HTMLElement>(".step.on");
    if (!list || !on || list.scrollWidth <= list.clientWidth) return;
    list.scrollTo({ left: on.offsetLeft - (list.clientWidth - on.offsetWidth) / 2, behavior: "smooth" });
  }, [step]);
  const [sessions, setSessions] = useState<Session[]>(state.sessions);
  const [participants, setParticipants] = useState<Participant[]>(state.participants);
  const [preview, setPreview] = useState<PreviewKind>("reveal");
  const [previewStyle, setPreviewStyle] = useState<DrawStyle | null>(null);
  const [confirm, setConfirm] = useState(false);
  const dirty = sessions !== state.sessions || participants !== state.participants;
  const st = state.settings;

  // Pengaturan tampilan & gaya berlaku langsung (tanpa mengulang show).
  const setSettings = (patch: Partial<Settings>) => setState({ ...state, settings: { ...st, ...patch } });
  const setTheme = (patch: Partial<Theme>) => setSettings({ theme: { ...st.theme, ...patch } });

  const apply = () => {
    setState({ ...createShow(sessions, participants, st), sceneAt: Date.now() - 10_000 });
    setConfirm(false);
    toast("Data tersimpan, show siap dari awal");
  };
  const save = () => (state.draws.length > 0 ? setConfirm(true) : apply());

  // Selama show belum dimulai, perubahan peserta/sesi langsung tersimpan (tanpa tombol Simpan).
  // Saat gladi, mengubah data cukup mengulang gladi (tidak perlu konfirmasi).
  const running = state.draws.length > 0 && !state.rehearsal;
  useEffect(() => {
    if (!running && (sessions !== state.sessions || participants !== state.participants)) {
      setState({ ...createShow(sessions, participants, st), sceneAt: Date.now() - 10_000 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- hanya saat draf berubah
  }, [sessions, participants]);

  const checks = preflight({ settings: st, sessions, participants });
  const [newEvent, setNewEvent] = useState(false);

  const summary: Record<Step, string> = {
    acara: st.eventTitle || "Belum diisi",
    tampilan: `${TEMPLATE_PRESET[st.theme.template].label}`,
    layar: `${ledOf(st).width}×${ledOf(st).height}${ledOf(st).frameId ? " · frame custom" : ""}`,
    peserta: `${participants.length} peserta`,
    sesi: `${sessions.length} sesi · ${sessions.reduce((n, s) => n + s.prizes.length, 0)} hadiah`,
    gaya: `${STYLE_INFO[st.style].label} · ${st.tempo}`,
  };
  const done: Record<Step, boolean> = {
    acara: !!st.eventTitle,
    tampilan: true,
    layar: true,
    peserta: participants.length > 0,
    sesi: sessions.some((s) => s.prizes.length > 0),
    gaya: true,
  };

  return (
    <div className="setup">
      <nav className="card steps">
        <div className="lbl" style={{ margin: "4px 10px 10px" }}>Langkah setup</div>
        <div className="steps-list" ref={stepsRef}>
        {STEPS.map((s, i) => (
          <button key={s.id} className={`step ${step === s.id ? "on" : done[s.id] ? "done" : ""}`} onClick={() => setStep(s.id)}>
            <span className="n">{done[s.id] && step !== s.id ? "✓" : i + 1}</span>
            <span>
              <b style={{ fontSize: 14 }}>{s.label}</b>
              <small>{summary[s.id]}</small>
            </span>
          </button>
        ))}
        </div>
        <div style={{ height: 10 }} />
        {dirty && running ? (
          <>
            <button className="btn b-pri" onClick={save}>Simpan perubahan <span className="go-ico" style={{ width: 26, height: 26 }}>✓</span></button>
            <span className="chip c-warn" style={{ marginTop: 8, whiteSpace: "normal" }}>! Show sudah berjalan. Perubahan peserta/sesi belum disimpan</span>
          </>
        ) : (
          <button className="btn b-pri" onClick={onDone} disabled={!preflightOk(checks)}>Ke layar show <span className="go-ico" style={{ width: 26, height: 26 }}>→</span></button>
        )}
        <div className="pf-box">
          <div className="lbl" style={{ margin: "14px 10px 6px" }}>Cek sebelum show</div>
          <PreflightList checks={checks} onGo={setStep} compact />
        </div>
        <button className="btn b-sm b-ghost" style={{ marginTop: 10 }} onClick={() => setNewEvent(true)}>Mulai acara baru</button>
      </nav>

      <main className="col">
        {step === "acara" && <StepAcara st={st} setSettings={setSettings} />}
        {step === "tampilan" && <StepTampilan st={st} setTheme={setTheme} />}
        {step === "layar" && <StepLayar state={state} setSettings={setSettings} toast={toast} />}
        {step === "peserta" && <StepPeserta participants={participants} setParticipants={setParticipants} toast={toast} />}
        {step === "sesi" && <StepSesi sessions={sessions} setSessions={setSessions} />}
        {step === "gaya" && <StepGaya st={st} setSettings={setSettings} onPreview={(s) => { setPreviewStyle(s); setPreview("draw"); }} onPreviewScene={(k) => { setPreview(k); setPreviewStyle(null); }} />}
        <div className="row">
          {STEPS.findIndex((s) => s.id === step) > 0 && <button className="btn b-sec" onClick={() => setStep(STEPS[STEPS.findIndex((s) => s.id === step) - 1].id)}>◀ Sebelumnya</button>}
          {STEPS.findIndex((s) => s.id === step) < STEPS.length - 1 && <button className="btn b-pri right" onClick={() => setStep(STEPS[STEPS.findIndex((s) => s.id === step) + 1].id)}>Lanjut <span className="go-ico" style={{ width: 26, height: 26 }}>→</span></button>}
        </div>
      </main>

      <aside className={`side-preview s-${step}`} style={step === "layar" ? { display: "none" } : undefined}>
        <div className="card col" style={{ padding: 16 }}>
          <div className="row"><div className="lbl">Pratinjau langsung</div><span className="small muted right">data contoh</span></div>
          <div className="preview"><PreviewStage state={state} sessions={sessions} participants={participants} kind={preview} style={previewStyle ?? undefined} /></div>
          <div className="seg g" style={{ alignSelf: "start" }}>
            {(["looping", "showcase", "draw", "reveal"] as PreviewKind[]).map((k) => (
              <button key={k} className={preview === k ? "on" : ""} onClick={() => { setPreview(k); setPreviewStyle(null); }}>{{ looping: "Looping", showcase: "Showcase", draw: "Undi", reveal: "Reveal" }[k]}</button>
            ))}
          </div>
          <div className="small muted" style={{ lineHeight: 1.6 }}>Perubahan warna, font, dan gaya langsung terlihat di sini dan di layar LED.</div>
        </div>
      </aside>

      {newEvent && (
        <Dialog title="Mulai acara baru?" confirm="Ya, mulai dari kosong" onCancel={() => setNewEvent(false)} onConfirm={() => { const e = emptyShow(); setSessions(e.sessions); setParticipants(e.participants); setState(e); setNewEvent(false); setStep("acara"); toast("Acara baru siap diisi"); }}>
          Semua data acara ini (peserta, sesi, hadiah, logo, warna, <b style={{ color: "var(--ink)" }}>dan daftar pemenang</b>) akan dihapus dari perangkat ini. Export dulu daftar pemenang kalau masih dibutuhkan.
        </Dialog>
      )}
      {confirm && (
        <Dialog title="Simpan dan mulai ulang show?" confirm="Ya, simpan" onCancel={() => setConfirm(false)} onConfirm={apply}>
          Show sudah berjalan ({state.draws.length} hasil undian). Mengubah peserta atau sesi akan <b style={{ color: "var(--ink)" }}>mengosongkan daftar pemenang</b> dan memulai show dari awal. Export dulu kalau masih dibutuhkan.
        </Dialog>
      )}
    </div>
  );
}

// ================= Pratinjau =================
function PreviewStage({ state, sessions, participants, kind, style }: { state: ShowState; sessions: Session[]; participants: Participant[]; kind: PreviewKind; style?: DrawStyle }) {
  const [tick, setTick] = useState(0);
  const dur = TEMPO_MS[state.settings.tempo];
  // Undi & reveal diputar ulang terus supaya animasinya bisa dilihat.
  useEffect(() => {
    if (kind !== "draw" && kind !== "reveal") return;
    const id = setInterval(() => setTick((t) => t + 1), kind === "draw" ? dur + 1500 : 6000);
    return () => clearInterval(id);
  }, [kind, dur]);
  const ps = useMemo(() => {
    const sess = sessions.length && sessions.some((s) => s.prizes.length) ? sessions : sampleSessions();
    const people = participants.length ? participants : sampleParticipants(50);
    const s = Math.max(0, sess.findIndex((x) => x.prizes.length));
    const prize = sess[s].prizes[sess[s].prizes.length - 1];
    const winner = people.find((p) => p.name) ?? people[0];
    const draw = { id: "preview", sessionId: sess[s].id, prizeId: prize.id, participantId: winner.id, source: "acak" as const, status: "pending" as const, at: 0 };
    // eslint-disable-next-line react-hooks/purity -- pratinjau sengaja mulai ulang dari "sekarang"
    const base: ShowState = { ...state, sessions: sess, participants: people, draws: [draw], blank: false, sceneSeq: 1000 + tick, sceneAt: Date.now() };
    const settings = style ? { ...state.settings, style } : state.settings;
    const p = sess[s].prizes.length - 1;
    const scene: ShowState["scene"] =
      kind === "looping" ? { kind: "looping", session: s } : kind === "showcase" ? { kind: "showcase", session: s, prize: p } : kind === "draw" ? { kind: "draw", session: s, prize: p, drawId: "preview" } : { kind: "reveal", session: s, prize: p, drawId: "preview" };
    return { ...base, settings: { ...settings, sound: false }, scene };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- tick sengaja memicu ulang animasi
  }, [state.settings, sessions, participants, kind, style, tick]);
  return <ShowView state={ps} />;
}

// ================= Langkah 1: Acara =================
function StepAcara({ st, setSettings }: { st: Settings; setSettings: (p: Partial<Settings>) => void }) {
  const onLogo = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) setSettings({ logo: await fileToDataUrl(f, 600, "image/png") });
    e.target.value = "";
  };
  return (
    <>
      <Head n={1} title="Acara" desc="Nama penyelenggara, judul acara, dan logo tampil di semua layar show." />
      <div className="card col">
        <label className="f">Nama perusahaan / penyelenggara<input className="field" value={st.companyName} onChange={(e) => setSettings({ companyName: e.target.value })} placeholder="PT Contoh Sejahtera" /></label>
        <label className="f">Judul acara<input className="field" value={st.eventTitle} onChange={(e) => setSettings({ eventTitle: e.target.value })} placeholder="Annual Gathering 2026" /></label>
        <div className="f" style={{ fontSize: 12, color: "var(--mut)" }}>Logo perusahaan / acara</div>
        <label className="drop">
          <div className={`thumb ${st.logo ? "" : "empty"}`} style={{ background: st.logo ? "#222" : undefined }}>{st.logo ? <img src={st.logo} alt="" style={{ objectFit: "contain" }} /> : <ImgPh />}</div>
          <div className="grow"><b style={{ fontSize: 15 }}>{st.logo ? "Logo terpasang" : "Upload logo"}</b><div className="small muted">PNG transparan paling bagus. Kalau kosong, tampil inisial perusahaan.</div></div>
          {st.logo && <button className="btn b-sm b-dng" onClick={(e) => { e.preventDefault(); setSettings({ logo: undefined }); }}>Hapus</button>}
          <input type="file" accept="image/*" hidden onChange={onLogo} />
        </label>
      </div>
    </>
  );
}

// ================= Langkah 2: Tampilan =================
// Warna dipisah: teks (nomor, nama, judul) dan objek/background, supaya tidak saling "nabrak".
const TEXT_ROLES: { k: keyof Palette; label: string; hint: string }[] = [
  { k: "primary", label: "Nomor & judul", hint: "angka pemenang, judul sesi" },
  { k: "primary2", label: "Kilau nomor", hint: "gradasi terang di angka" },
  { k: "text", label: "Nama & teks utama", hint: "nama pemenang, hadiah" },
  { k: "muted", label: "Teks samar", hint: "divisi, keterangan" },
];
const OBJ_ROLES: { k: keyof Palette; label: string; hint: string }[] = [
  { k: "bg1", label: "Background tengah", hint: "warna dasar layar" },
  { k: "bg2", label: "Background pinggir", hint: "gradasi ke tepi" },
  { k: "obj", label: "Objek utama", hint: "balon, podium, kado, bokeh" },
  { k: "obj2", label: "Kilau objek", hint: "pantulan & cahaya objek" },
];

function ColorGroup({ title, desc, roles, palette, onChange }: { title: string; desc: string; roles: { k: keyof Palette; label: string; hint: string }[]; palette: Palette; onChange: (k: keyof Palette, v: string) => void }) {
  const val = (k: keyof Palette) => palette[k] ?? (k === "obj" ? palette.primary : k === "obj2" ? palette.primary2 : "#000000");
  return (
    <div className="color-group">
      <div><b style={{ fontSize: 14 }}>{title}</b> <span className="small muted">· {desc}</span></div>
      <div className="color-grid">
        {roles.map(({ k, label, hint }) => (
          <label key={k} className="row color-item">
            <input type="color" value={val(k)} onChange={(e) => onChange(k, e.target.value.toUpperCase())} />
            <span style={{ minWidth: 0 }}><b style={{ fontSize: 13 }}>{label}</b><div className="small muted" style={{ fontSize: 11 }}>{hint} · {val(k)}</div></span>
          </label>
        ))}
      </div>
    </div>
  );
}

function StepTampilan({ st, setTheme }: { st: Settings; setTheme: (p: Partial<Theme>) => void }) {
  const th = st.theme;
  const [kv, setKv] = useState<{ src: string; swatches: string[] } | null>(null);
  const isPreset = (p: Palette) => Object.values(TEMPLATE_PRESET).some((t) => JSON.stringify(t.palette) === JSON.stringify(p));
  const onKv = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    const src = await fileToDataUrl(f, 800);
    const { palette, swatches } = await paletteFromImage(src);
    setKv({ src, swatches });
    setTheme({ palette, kvColors: swatches });
  };
  // Riwayat untuk tombol "Sebelumnya" setelah acak warna.
  const [history, setHistory] = useState<Palette[]>([]);
  const setColor = (k: keyof Palette, v: string) => setTheme({ palette: { ...th.palette, [k]: v } });
  const [combo, setCombo] = useState<string | null>(null);
  const applyPalette = (palette: Palette, name: string) => {
    setHistory((h) => [...h.slice(-19), th.palette]);
    setCombo(name);
    setTheme({ palette });
  };
  const shuffle = () => {
    const r = randomPalette({ kv: th.kvColors, last: combo ?? undefined });
    applyPalette(r.palette, r.name);
  };
  const undo = () => {
    const prev = history[history.length - 1];
    if (!prev) return;
    setHistory((h) => h.slice(0, -1));
    setCombo(null);
    setTheme({ palette: prev });
  };
  const pickTemplate = (t: Template) => (isPreset(th.palette) ? setTheme({ template: t, palette: TEMPLATE_PRESET[t].palette, fontTitle: TEMPLATE_PRESET[t].fontTitle }) : setTheme({ template: t }));
  return (
    <>
      <Head n={2} title="Tampilan show" desc="Warna layar LED bisa mengikuti KV acara. Background digambar live, jadi tidak butuh file video." />
      <div className="card row wrap" style={{ gap: 18 }}>
        <label className="drop grow" style={{ minWidth: 280 }}>
          <div className={`thumb ${kv ? "" : "empty"}`} style={{ width: 96, height: 64 }}>{kv ? <img src={kv.src} alt="" /> : <ImgPh />}</div>
          <div className="grow"><b style={{ fontSize: 15 }}>Ambil warna dari KV</b><div className="small muted">KV hanya dipakai untuk mengambil palet, tidak ditampilkan di layar.</div></div>
          <input type="file" accept="image/*" hidden onChange={onKv} />
        </label>
        {kv && (
          <div className="col" style={{ gap: 8 }}>
            <div className="row" style={{ gap: 6 }}>{kv.swatches.map((c) => <div key={c} className="swatch" style={{ background: c }} />)}</div>
            <span className="chip c-go">✓ Palet diterapkan</span>
          </div>
        )}
      </div>

      <div className="card col">
        <div className="lbl">Template background</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 12 }}>
          {(Object.keys(TEMPLATE_PRESET) as Template[]).map((t) => {
            const pr = TEMPLATE_PRESET[t];
            const pal = isPreset(th.palette) ? pr.palette : th.palette;
            const bgImg = t === "gala" ? `radial-gradient(circle at 30% 40%, ${pal.primary}88, transparent 35%), radial-gradient(circle at 75% 65%, ${pal.primary2}55, transparent 30%)` : t === "neon" ? `linear-gradient(115deg, transparent 35%, ${pal.primary}88 47%, transparent 55%), linear-gradient(65deg, transparent 40%, ${pal.primary2}77 52%, transparent 62%)` : `repeating-linear-gradient(90deg, ${pal.primary}33 0 1px, transparent 1px 22px), repeating-linear-gradient(0deg, ${pal.primary}33 0 1px, transparent 1px 22px)`;
            return (
              <button key={t} className={`tpl ${th.template === t ? "on" : ""}`} onClick={() => pickTemplate(t)}>
                <div className="sw" style={{ background: `${bgImg}, radial-gradient(ellipse at 50% 45%, ${pal.bg1}, ${pal.bg2})` }} />
                <div style={{ fontWeight: 600, fontSize: 14, margin: "10px 4px 2px" }}>{pr.label}</div>
                <div className="small muted" style={{ margin: "0 4px 4px" }}>{pr.desc}</div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="card col">
        <div className="row wrap" style={{ gap: 10 }}>
          <div className="lbl">Warna</div>
          <span className="right row" style={{ gap: 8 }}>
            {history.length > 0 && <button className="btn b-sm b-ghost" onClick={undo}>↶ Sebelumnya</button>}
            <button className="btn b-sm b-sec" onClick={shuffle}>⟳ Acak warna</button>
          </span>
        </div>
        <div className="small muted" style={{ lineHeight: 1.6 }}>
          Klik <b>Acak warna</b> untuk referensi pasangan warna yang biasa dipakai di KV{th.kvColors?.length ? <> (dipilih yang paling mirip warna KV)</> : <>. Upload KV di atas supaya acaknya mendekati warna KV</>}. Teks otomatis dijaga tetap terbaca.
        </div>
        {combo && <span className="chip c-neu" style={{ alignSelf: "start" }}>Kombinasi: <b>{combo}</b></span>}
        <ColorGroup title="Teks" desc="Nomor, nama, dan judul" roles={TEXT_ROLES} palette={th.palette} onChange={setColor} />
        <ColorGroup title="Objek & background" desc="Semua benda di layar: background, balon, podium, kado, amplop, cahaya" roles={OBJ_ROLES} palette={th.palette} onChange={setColor} />
      </div>

      <div className="card col">
        <FontPickers theme={th} setTheme={setTheme} />
        <label className="f">Peredup background · {Math.round(th.dim * 100)}%<input type="range" min={0} max={0.8} step={0.05} value={th.dim} onChange={(e) => setTheme({ dim: +e.target.value })} /></label>
        <div className="lbl" style={{ marginTop: 4 }}>Kualitas efek</div>
        <div className="seg g" style={{ alignSelf: "start" }}>
          <button className={th.quality === "otomatis" ? "on" : ""} onClick={() => setTheme({ quality: "otomatis" })}>Otomatis</button>
          <button className={th.quality === "tinggi" ? "on" : ""} onClick={() => setTheme({ quality: "tinggi" })}>Selalu tinggi</button>
          <button className={th.quality === "hemat" ? "on" : ""} onClick={() => setTheme({ quality: "hemat" })}>Selalu hemat</button>
        </div>
        <div className="small muted" style={{ lineHeight: 1.6 }}>
          {th.quality === "otomatis"
            ? "Disarankan. Mulai dengan efek penuh; kalau laptop terlihat berat (animasi patah-patah), efek 3D, confetti, dan background otomatis diringankan."
            : th.quality === "tinggi"
              ? "Efek selalu penuh. Pilih ini hanya kalau laptop sudah dicoba lancar saat gladi."
              : "Efek selalu ringan, untuk laptop lama atau kalau ingin paling aman."}
        </div>
      </div>
    </>
  );
}

// ================= Langkah: Layar LED =================
function StepLayar({ state, setSettings, toast }: { state: ShowState; setSettings: (p: Partial<Settings>) => void; toast: (m: string, tone?: "go" | "warn") => void }) {
  const led = ledOf(state.settings);
  const [w, setW] = useState(String(led.width));
  const [h, setH] = useState(String(led.height));
  const [err, setErr] = useState("");
  const r = showRect(led.width, led.height);
  const full = r.w === led.width && r.h === led.height;
  const hasFrame = !!led.frameId;
  const frameOk = hasFrame && led.frameW === led.width && led.frameH === led.height;

  const setRes = (W: number, H: number) => {
    if (!(W >= 320 && H >= 240 && W <= 16384 && H <= 16384)) {
      setErr("Isi lebar dan tinggi dalam piksel (minimal 320×240).");
      return;
    }
    setErr("");
    setW(String(W));
    setH(String(H));
    setSettings({ led: { ...led, width: W, height: H } });
  };
  const onFrame = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    const url = URL.createObjectURL(f);
    try {
      const img = await loadImage(url);
      if (img.naturalWidth !== led.width || img.naturalHeight !== led.height) {
        setErr(`Ukuran gambar ${img.naturalWidth}×${img.naturalHeight} px, padahal layar LED ${led.width}×${led.height} px. Simpan ulang desain dengan ukuran persis ${led.width}×${led.height} px. Sementara tetap memakai frame bawaan.`);
        return;
      }
      const id = newId();
      if (!(await saveAsset(id, f))) {
        setErr("Gagal menyimpan gambar (penyimpanan penuh?).");
        return;
      }
      if (led.frameId) void deleteAsset(led.frameId);
      setErr("");
      setSettings({ led: { ...led, frameId: id, frameW: img.naturalWidth, frameH: img.naturalHeight } });
      toast("Frame custom terpasang");
    } catch {
      setErr("File ini bukan gambar yang bisa dibaca. Pakai PNG atau JPG.");
    } finally {
      URL.revokeObjectURL(url);
    }
  };
  const useDefault = () => {
    if (led.frameId) void deleteAsset(led.frameId);
    setSettings({ led: { width: led.width, height: led.height } });
    setErr("");
    toast("Kembali ke frame bawaan");
  };

  return (
    <>
      <Head n={3} title="Layar LED" desc="Masukkan resolusi layar dari tim LED. Area show tetap 16:9 dan utuh di tengah; ruang yang tersisa diisi frame." />
      <div className="card col">
        <div className="lbl">Resolusi layar LED</div>
        <div className="row wrap" style={{ gap: 8 }}>
          {LED_PRESETS.map((p) => (
            <button key={p.label} className={`btn b-sm ${led.width === p.w && led.height === p.h ? "b-pri" : "b-sec"}`} onClick={() => setRes(p.w, p.h)}>{p.label}</button>
          ))}
        </div>
        <div className="row wrap" style={{ alignItems: "end", gap: 10 }}>
          <label className="f" style={{ width: 130 }}>Lebar (px)<input className="field" inputMode="numeric" value={w} onChange={(e) => setW(e.target.value.replace(/\D/g, ""))} /></label>
          <span style={{ paddingBottom: 12 }}>×</span>
          <label className="f" style={{ width: 130 }}>Tinggi (px)<input className="field" inputMode="numeric" value={h} onChange={(e) => setH(e.target.value.replace(/\D/g, ""))} /></label>
          <button className="btn b-sec" onClick={() => setRes(+w, +h)}>Terapkan</button>
        </div>
        <span className={`chip ${full ? "c-go" : "c-info"}`} style={{ alignSelf: "start", whiteSpace: "normal" }}>{full ? "✓" : "i"} {describeLed(led.width, led.height)}</span>
      </div>

      <div className="card col">
        <div className="row"><div className="lbl">Pratinjau layar LED</div><span className="small muted right">garis merah = batas area show</span></div>
        <div className="preview" style={{ aspectRatio: `${led.width} / ${led.height}`, margin: "0 auto", width: `min(100%, ${Math.round((420 * led.width) / led.height)}px)` }}><LedStage state={state} guides /></div>
      </div>

      <div className="card col">
        <div className="row wrap">
          <div className="lbl">Frame</div>
          <span className="right">
            {full ? <span className="chip c-neu">Tidak perlu frame (16:9 penuh)</span> : frameOk ? <span className="chip c-go">✓ Frame custom {led.frameW}×{led.frameH}</span> : hasFrame ? <span className="chip c-warn">! Frame custom {led.frameW}×{led.frameH} tidak cocok, sementara frame bawaan</span> : <span className="chip c-go">✓ Frame bawaan (ikut palet acara)</span>}
          </span>
        </div>
        {!full && (
          <>
            <div className="small muted" style={{ lineHeight: 1.6 }}>Frame bawaan langsung siap pakai dan warnanya mengikuti palet acara. Kalau punya desainer: unduh template, desain di area biru (bagian tengah yang abu-abu akan tertutup show), simpan dengan ukuran persis {led.width}×{led.height} px, lalu upload.</div>
            <label className="drop drop-frame">
              <div className={`thumb ${hasFrame ? "" : "empty"}`} style={{ width: 96, height: 56 }}><ImgPh /></div>
              <div className="grow"><b style={{ fontSize: 15 }}>{hasFrame ? "Ganti frame custom" : "Upload frame custom"}</b><div className="small muted">PNG atau JPG, ukuran persis {led.width}×{led.height} px</div></div>
              <input type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={onFrame} />
            </label>
            <div className="row wrap" style={{ gap: 10 }}>
              <button className="btn b-sec" onClick={async () => downloadBlob(`template-frame-led-${led.width}x${led.height}.png`, await makeTemplate(led.width, led.height))}>Unduh template {led.width}×{led.height}</button>
              {hasFrame && <button className="btn b-ghost" onClick={useDefault}>Kembali ke frame bawaan</button>}
            </div>
          </>
        )}
        {err && <div className="chip c-warn" style={{ whiteSpace: "normal", alignSelf: "start", lineHeight: 1.5 }}>! {err}</div>}
      </div>
    </>
  );
}

// ================= Langkah 3: Peserta =================
function StepPeserta({ participants, setParticipants, toast }: { participants: Participant[]; setParticipants: (p: Participant[]) => void; toast: (m: string) => void }) {
  const [mode, setMode] = useState<"range" | "paste" | "file">("file");
  const [from, setFrom] = useState(1);
  const [to, setTo] = useState(500);
  const [paste, setPaste] = useState("");
  const [rows, setRows] = useState<string[][] | null>(null);
  const [fileName, setFileName] = useState("");
  const [header, setHeader] = useState(true);
  const [pad, setPad] = useState(0);
  const [map, setMap] = useState({ number: 0, name: 1, info: 2 });

  const load = (r: string[][], name: string) => {
    const cleaned = r.filter((x) => x.some((c) => String(c ?? "").trim()));
    setRows(cleaned);
    setFileName(name);
    setPad(0);
    const first = cleaned[0] ?? [];
    setHeader(first.length > 0 && !/^\d+$/.test(String(first[0]).trim()));
    const cols = Math.max(...cleaned.slice(0, 20).map((x) => x.length));
    setMap({ number: 0, name: cols > 1 ? 1 : -1, info: cols > 2 ? 2 : -1 });
  };
  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (f) load(await readSpreadsheet(f), f.name);
  };

  const result = useMemo(() => (rows ? parseRows(header ? rows.slice(1) : rows, map, { pad }) : null), [rows, header, map, pad]);
  const headers = rows ? (header ? rows[0] : rows[0].map((_, i) => `Kolom ${String.fromCharCode(65 + i)}`)) : [];
  const colCount = rows ? Math.max(...rows.slice(0, 20).map((r) => r.length)) : 0;
  const colOpts = Array.from({ length: colCount }, (_, i) => ({ i, label: `${String.fromCharCode(65 + i)} · ${headers[i] ?? ""}` }));

  return (
    <>
      <Head n={4} title="Peserta" desc="Nomor kupon tampil besar. Kalau ada nama, nama tampil di bawahnya saat pemenang diumumkan." right={<span className="chip c-champ">★ {participants.length} peserta</span>} />
      <div className="seg" style={{ alignSelf: "start" }}>
        <button className={mode === "file" ? "on" : ""} onClick={() => setMode("file")}>Upload file</button>
        <button className={mode === "paste" ? "on" : ""} onClick={() => setMode("paste")}>Paste data</button>
        <button className={mode === "range" ? "on" : ""} onClick={() => setMode("range")}>Buat nomor kupon</button>
      </div>

      {mode === "range" && (
        <div className="card row wrap" style={{ gap: 14, alignItems: "end" }}>
          <label className="f" style={{ width: 140 }}>Dari nomor<input className="field" type="number" value={from} onChange={(e) => setFrom(+e.target.value)} /></label>
          <label className="f" style={{ width: 140 }}>Sampai nomor<input className="field" type="number" value={to} onChange={(e) => setTo(+e.target.value)} /></label>
          <button className="btn b-pri" disabled={to < from || to - from > 50000} onClick={() => { setParticipants(generateRange(from, to)); toast(`${to - from + 1} nomor kupon dibuat`); }}>Buat {Math.max(0, to - from + 1)} nomor</button>
          <div className="small muted grow">Contoh: 1–500 menjadi 001 … 500.</div>
        </div>
      )}
      {mode === "paste" && (
        <div className="card col">
          <label className="f">Copy kolom data peserta dari Excel, Google Sheets, Numbers, atau tabel lain, lalu paste di sini<textarea className="field" rows={6} value={paste} onChange={(e) => setPaste(e.target.value)} placeholder={"No Kupon\tNama\tDivisi\n001\tAndi Pratama\tFinance\n002\tBudi Santoso\tIT"} /></label>
          <button className="btn b-sec" style={{ alignSelf: "start" }} disabled={!paste.trim()} onClick={() => load(paste.split(/\r?\n/).map((l) => l.split(l.includes("\t") ? "\t" : /[;,]/)), "Data paste")}>Baca data</button>
        </div>
      )}
      {mode === "file" && (
        <label className="card drop">
          <div className="thumb" style={{ background: "var(--go-bg)", color: "var(--go-t)", fontWeight: 700, fontSize: 13 }}>XLS</div>
          <div className="grow"><b style={{ fontSize: 15 }}>{fileName && rows ? fileName : "Pilih file Excel atau CSV"}</b><div className="small muted">{rows ? `${rows.length} baris terbaca` : ".xlsx, .xls, atau .csv · sheet pertama yang dibaca"}</div></div>
          {rows && <span className="chip c-go">✓ Terbaca</span>}
          <input type="file" accept=".xlsx,.xls,.csv,text/csv" hidden onChange={onFile} />
        </label>
      )}

      {rows && result && mode !== "range" && (
        <div className="card col">
          <div className="row wrap">
            <div className="lbl">Pilih kolom</div>
            <span className="right"><Toggle on={header} onChange={setHeader} label="Baris pertama adalah judul kolom" /></span>
          </div>
          <div className="grid3">
            {(["number", "name", "info"] as const).map((k) => (
              <label key={k} className="f">{{ number: "Nomor (wajib)", name: "Nama", info: "Info tambahan" }[k]}
                <select className="field" value={map[k]} onChange={(e) => setMap({ ...map, [k]: +e.target.value })} style={k === "number" ? { background: "var(--ink)", color: "#fff" } : undefined}>
                  {k !== "number" && <option value={-1}>— Tidak dipakai —</option>}
                  {colOpts.map((o) => <option key={o.i} value={o.i}>{o.label}</option>)}
                </select>
              </label>
            ))}
          </div>
          <table className="t">
            <thead><tr><th>Nomor</th><th>Nama</th><th>Info</th><th /></tr></thead>
            <tbody>
              {result.preview.map((r, i) => (
                <tr key={i} className={r.flag && r.flag !== "long" && r.flag !== "name" ? "warn" : ""}>
                  <td><b>{r.number}</b></td><td>{r.name}</td><td className="muted">{r.info}</td>
                  <td style={{ textAlign: "right" }}>
                    {r.flag === "dup" ? <span className="chip c-warn">! Duplikat</span>
                      : r.flag === "sci" ? <span className="chip c-dng">✕ Nomor rusak</span>
                      : r.flag === "short" ? <span className="chip c-warn">! 0 di depan hilang?</span>
                      : r.flag === "name" ? <span className="chip c-info">i Nama sama</span>
                      : r.flag === "long" ? <span className="chip c-info">i Disingkat di layar</span> : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {result.sci > 0 && (
            <div className="row wrap" style={{ padding: 14, borderRadius: 14, background: "var(--dng-bg)", color: "var(--dng-t)", gap: 10 }}>
              <b>✕</b>
              <div className="grow" style={{ minWidth: 220 }}>
                <b>{result.sci} nomor rusak karena format Excel</b> (mis. 1,23E+11)
                <div className="small" style={{ opacity: 0.9 }}>Excel mengubah nomor panjang jadi format ilmiah, jadi angka aslinya sudah hilang. Di Excel, ubah format kolom nomor menjadi <b>Text</b>, ketik/paste ulang nomornya, lalu upload lagi.</div>
              </div>
            </div>
          )}
          {(result.short > 0 || pad > 0) && (
            <div className="row wrap" style={{ padding: 14, borderRadius: 14, background: pad ? "var(--go-bg)" : "var(--warn-bg)", color: pad ? "var(--go-t)" : "var(--warn-t)", gap: 10 }}>
              <b>{pad ? "✓" : "!"}</b>
              <div className="grow" style={{ minWidth: 220 }}>
                {pad ? (
                  <><b>Nomor disamakan jadi {pad} digit</b><div className="small" style={{ opacity: 0.9 }}>Angka 0 ditambahkan di depan nomor yang lebih pendek (mis. 7 → {"7".padStart(pad, "0")}).</div></>
                ) : (
                  <><b>{result.short} nomor lebih pendek dari yang lain</b><div className="small" style={{ opacity: 0.9 }}>Kebanyakan nomor {result.padLen} digit (mis. {"7".padStart(result.padLen, "0")}), tapi ada yang lebih pendek. Biasanya angka 0 di depan hilang karena Excel. Kalau tidak disamakan, kupon fisik &ldquo;{"7".padStart(result.padLen, "0")}&rdquo; bisa tampil sebagai &ldquo;7&rdquo;.</div></>
                )}
              </div>
              <button className="btn b-sm b-sec" onClick={() => setPad(pad ? 0 : result.padLen)}>{pad ? "Batalkan" : `Samakan jadi ${result.padLen} digit`}</button>
            </div>
          )}
          <div className="row wrap" style={{ gap: 8 }}>
            <span className="chip c-go">✓ {result.people.length} peserta siap</span>
            {result.dup > 0 && <span className="chip c-warn">! {result.dup} duplikat dilewati</span>}
            {result.blank > 0 && <span className="chip c-warn">! {result.blank} baris tanpa nomor dilewati</span>}
            {result.long > 0 && <span className="chip c-info">i {result.long} nama panjang disingkat di layar</span>}
            {result.sameName > 0 && <span className="chip c-info" title="Nomornya berbeda, jadi tetap dipakai. Cek apakah orang yang sama terdaftar dua kali (peluangnya jadi dobel).">i {result.sameName} peserta bernama sama</span>}
            <button className="btn b-pri right" disabled={!result.people.length} onClick={() => { setParticipants(result.people); toast(`${result.people.length} peserta dipakai`); }}>Pakai data ini</button>
          </div>
        </div>
      )}

      <div className="card row">
        <div className="grow"><b>Data peserta sekarang</b><div className="small muted">{participants.length} peserta{participants.some((p) => p.name) ? " · dengan nama" : " · nomor saja"}</div></div>
        <button className="btn b-sm b-ghost" onClick={() => { setParticipants(sampleParticipants()); toast("Data contoh 500 peserta dimuat"); }}>Pakai data contoh</button>
      </div>
    </>
  );
}

// ================= Langkah 4: Sesi & hadiah =================
function StepSesi({ sessions, setSessions }: { sessions: Session[]; setSessions: (s: Session[]) => void }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const target = useRef<{ s: number; p: number } | null>(null);
  const upd = (i: number, s: Session) => setSessions(sessions.map((x, j) => (j === i ? s : x)));
  const move = <T,>(arr: T[], i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= arr.length) return arr;
    const a = [...arr];
    [a[i], a[j]] = [a[j], a[i]];
    return a;
  };
  // Foto dipilih → dialog atur foto (crop) dulu, baru disimpan.
  const [cropping, setCropping] = useState<{ file: File; s: number; p: number } | null>(null);
  const onPhoto = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    const t = target.current;
    if (f && t) setCropping({ file: f, ...t });
  };
  const savePhoto = (photo: string, cutout: boolean) => {
    if (!cropping) return;
    const s = sessions[cropping.s];
    upd(cropping.s, { ...s, prizes: s.prizes.map((x, k) => (k === cropping.p ? { ...x, photo, cutout: cutout || undefined } : x)) });
    setCropping(null);
  };
  return (
    <>
      <Head n={5} title="Sesi & hadiah" desc="Bagi hadiah ke beberapa sesi supaya penonton tetap penasaran sampai akhir. Urutan di sini = urutan di show." right={<button className="btn b-sm b-ghost" onClick={() => setSessions(sampleSessions())}>Pakai data contoh</button>} />
      <input ref={fileRef} type="file" accept="image/*" hidden onChange={onPhoto} />
      {cropping && <CropDialog file={cropping.file} onDone={savePhoto} onCancel={() => setCropping(null)} />}
      <div className="small muted" style={{ marginTop: -6 }}>Foto hadiah: rasio 13:10, disarankan minimal {MIN_W}×{MIN_H} px, maks {MAX_MB} MB. Sebelum disimpan, foto bisa diatur posisinya atau ditampilkan utuh.</div>
      {sessions.map((s, i) => (
        <div key={s.id} className={`card col ${isGrandSession(s) ? "grand-card" : ""}`}>
          {isGrandSession(s) && (
            <div className="grand-badge"><span className="grand-star">★</span> Grand prize<span className="small" style={{ fontWeight: 500, opacity: 0.75 }}> · hadiah utama, tampil paling meriah di layar</span></div>
          )}
          <div className="row wrap">
            <input className="field grow" style={{ fontWeight: 600, fontSize: 17, minWidth: 160 }} value={s.name} onChange={(e) => upd(i, { ...s, name: e.target.value })} />
            <button className={`grand-toggle ${isGrandSession(s) ? "on" : ""}`} title="Tandai sesi ini sebagai hadiah utama" onClick={() => upd(i, { ...s, grand: !isGrandSession(s) })}>
              {isGrandSession(s) ? "★ Grand prize" : "☆ Jadikan grand prize"}
            </button>
            <button className="icon-btn" title="Naik" onClick={() => setSessions(move(sessions, i, -1))}>↑</button>
            <button className="icon-btn" title="Turun" onClick={() => setSessions(move(sessions, i, 1))}>↓</button>
            <button className="icon-btn dng" title="Hapus sesi" onClick={() => setSessions(sessions.filter((_, j) => j !== i))}>✕</button>
          </div>
          {s.prizes.map((p, k) => (
            <div key={p.id} className="prize-row">
              <button className={`thumb ${p.photo ? "" : "empty"}`} title="Upload foto hadiah" onClick={() => { target.current = { s: i, p: k }; fileRef.current?.click(); }}>{p.photo ? <img src={p.photo} alt="" className={p.cutout ? "thumb-cutout" : ""} /> : <ImgPh size={22} />}</button>
              <div className="col grow" style={{ gap: 4 }}>
                <input className="field" value={p.name} onChange={(e) => upd(i, { ...s, prizes: s.prizes.map((x, j) => (j === k ? { ...x, name: e.target.value } : x)) })} />
                {!p.photo && <span className="small" style={{ color: "var(--warn-t)", paddingLeft: 4 }}>! Foto belum diupload</span>}
              </div>
              <label className="row small muted" style={{ gap: 6 }}>×<input className="field" type="number" min={1} value={p.qty} onChange={(e) => upd(i, { ...s, prizes: s.prizes.map((x, j) => (j === k ? { ...x, qty: Math.max(1, +e.target.value) } : x)) })} /></label>
              <select className="field" value={p.style ?? ""} title="Gaya undian khusus hadiah ini" onChange={(e) => upd(i, { ...s, prizes: s.prizes.map((x, j) => (j === k ? { ...x, style: (e.target.value || undefined) as DrawStyle | undefined } : x)) })}>
                <option value="">Gaya: ikut acara</option>
                {(Object.keys(STYLE_INFO) as DrawStyle[]).map((d) => <option key={d} value={d}>{STYLE_INFO[d].label}</option>)}
              </select>
              <select className="field" value={p.pyro === undefined ? "" : p.pyro ? "ya" : "tidak"} title="Percikan emas di layar pemenang hadiah ini" onChange={(e) => upd(i, { ...s, prizes: s.prizes.map((x, j) => (j === k ? { ...x, pyro: e.target.value === "" ? undefined : e.target.value === "ya" } : x)) })}>
                <option value="">Percikan: ikut acara</option>
                <option value="ya">Percikan: ya</option>
                <option value="tidak">Percikan: tidak</option>
              </select>
              <div className="acts">
                <button className="icon-btn" title="Naik" onClick={() => upd(i, { ...s, prizes: move(s.prizes, k, -1) })}>↑</button>
                <button className="icon-btn" title="Turun" onClick={() => upd(i, { ...s, prizes: move(s.prizes, k, 1) })}>↓</button>
                <button className="icon-btn dng" title="Hapus hadiah" onClick={() => upd(i, { ...s, prizes: s.prizes.filter((_, j) => j !== k) })}>✕</button>
              </div>
            </div>
          ))}
          <button className="btn b-ghost" onClick={() => upd(i, { ...s, prizes: [...s.prizes, { id: uid(), name: "Hadiah baru", qty: 1 }] })}>+ Tambah hadiah</button>
        </div>
      ))}
      <button className="card drop" style={{ justifyContent: "center" }} onClick={() => setSessions([...sessions, { id: uid(), name: `Sesi ${sessions.length + 1}`, prizes: [] }])}>
        <span className="thumb" style={{ background: "var(--ink)", color: "#fff" }}>+</span><b>Tambah sesi</b>
      </button>
    </>
  );
}

// ================= Langkah 5: Gaya undian =================
/** Langkah Manual per gaya (ditampilkan untuk gaya yang dipilih). */
const MANUAL_FLOW: Record<DrawStyle, string[]> = {
  digit: ["Stop digit 1", "Stop digit 2", "…sampai digit terakhir"],
  debu: ["Bentuk digit 1", "Bentuk digit 2", "…sampai digit terakhir"],
  sorot: ["Nyalakan digit 1", "Nyalakan digit 2", "…sampai digit terakhir"],
  reel: ["Perlambat", "Stop!"],
  amplop: ["Buka segel", "Keluarkan kartu (masih terbalik)", "Balik kartu"],
  kado: ["Goyang makin kencang", "Buka kado!"],
};

function StepGaya({ st, setSettings, onPreview, onPreviewScene }: { st: Settings; setSettings: (p: Partial<Settings>) => void; onPreview: (s: DrawStyle) => void; onPreviewScene: (k: PreviewKind) => void }) {
  const objects = objectsOf({ settings: st });
  const items = revealItemsOf({ settings: st });
  const setObj = (patch: Partial<typeof objects>, k: PreviewKind) => {
    setSettings({ objects: { ...objects, ...patch } });
    onPreviewScene(k);
  };
  return (
    <>
      <Head n={6} title="Gaya undian" desc="Gaya bawaan untuk semua hadiah. Hadiah tertentu bisa memakai gaya lain di langkah Sesi & hadiah." />
      <div className="card col">
        <div className="lbl">Gaya animasi</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 12 }}>
          {(Object.keys(STYLE_INFO) as DrawStyle[]).map((d) => (
            <button key={d} className={`stylecard ${st.style === d ? "on" : ""}`} onClick={() => { setSettings({ style: d }); onPreview(d); }}>
              <div className="row"><b style={{ fontSize: 16 }}>{STYLE_INFO[d].label}</b>{st.style === d && <span className="chip c-go right">✓ Dipakai</span>}</div>
              <div className="small muted" style={{ marginTop: 6 }}>{STYLE_INFO[d].desc}</div>
            </button>
          ))}
        </div>
        <div className="sep" />
        <div className="lbl">Cara jalan animasi</div>
        <div className="seg g" style={{ alignSelf: "start" }}>
          <button className={(st.drawMode ?? "auto") === "auto" ? "on" : ""} onClick={() => setSettings({ drawMode: "auto" })}>Auto · jalan sendiri</button>
          <button className={st.drawMode === "manual" ? "on" : ""} onClick={() => setSettings({ drawMode: "manual" })}>Manual · ikut aba-aba MC</button>
        </div>
        {st.drawMode === "manual" ? (
          <div className="mode-note">
            <div>Animasi <b>{STYLE_INFO[st.style].label}</b> menunggu di tiap langkah. Setiap aba-aba MC, operator tekan NEXT sekali:</div>
            <div className="step-flow">{MANUAL_FLOW[st.style].map((x, i) => <span key={i}>{i > 0 && <i>→</i>}<b>{x}</b></span>)}</div>
            <div className="small muted">Pemenang sudah diundi sebelum animasi mulai, jadi waktu klik tidak mengubah hasil.</div>
          </div>
        ) : (
          <>
            <div className="small muted">Animasi berjalan sendiri dengan durasi:</div>
            <div className="seg g" style={{ alignSelf: "start" }}>
              {(["cepat", "normal", "dramatis"] as const).map((t) => <button key={t} className={st.tempo === t ? "on" : ""} onClick={() => setSettings({ tempo: t })}>{{ cepat: "Cepat · 4 dtk", normal: "Normal · 6 dtk", dramatis: "Dramatis · 8 dtk" }[t]}</button>)}
            </div>
          </>
        )}
      </div>
      <div className="card col">
        <div className="lbl">Objek di layar</div>
        <div className="small muted" style={{ lineHeight: 1.6 }}>Pilih benda yang muncul di layar. Klik pilihan untuk langsung melihatnya di pratinjau.</div>
        <div><b style={{ fontSize: 14 }}>Showcase hadiah</b> <span className="small muted">· saat hadiah diperkenalkan</span></div>
        <div className="obj-grid">
          {(Object.keys(SHOWCASE_INFO) as (keyof typeof SHOWCASE_INFO)[]).map((k) => (
            <button key={k} className={`obj-opt ${objects.showcase === k ? "on" : ""}`} onClick={() => setObj({ showcase: k }, "showcase")}>
              <ObjIcon kind={k} />
              <span><b>{SHOWCASE_INFO[k].label}</b><span className="small muted">{SHOWCASE_INFO[k].desc}</span></span>
            </button>
          ))}
        </div>
        <div style={{ marginTop: 6 }}><b style={{ fontSize: 14 }}>Layar pemenang</b> <span className="small muted">· saat pemenang diumumkan · pilih satu atau lebih</span></div>
        <div className="obj-grid">
          {REVEAL_ITEMS.map(({ id, label, desc }) => {
            const on = items.includes(id);
            return (
              <button key={id} className={`obj-opt pick ${on ? "on" : ""}`} aria-pressed={on} onClick={() => setObj({ revealItems: on ? items.filter((x) => x !== id) : REVEAL_ITEMS.map((r) => r.id).filter((x) => x === id || items.includes(x)) }, "reveal")}>
                <ObjIcon kind={id} />
                <span><b>{label}</b><span className="small muted">{desc}</span></span>
                <i className="obj-check">{on ? "✓" : ""}</i>
              </button>
            );
          })}
        </div>
        <div className="small muted">{items.length === 0 ? "Tidak ada yang dipilih: layar pemenang polos, paling bersih." : `Dipakai: ${REVEAL_ITEMS.filter((r) => items.includes(r.id)).map((r) => r.label).join(" + ")}`}</div>
        <div style={{ marginTop: 6 }}><b style={{ fontSize: 14 }}>Percikan emas</b> <span className="small muted">· air mancur percikan (cold spark) di layar pemenang</span></div>
        <div className="seg g" style={{ alignSelf: "start" }}>
          {(Object.keys(PYRO_INFO) as PyroMode[]).map((k) => (
            <button key={k} className={(objects.pyro ?? "grand") === k ? "on" : ""} onClick={() => setObj({ pyro: k }, "reveal")}>{PYRO_INFO[k].label}</button>
          ))}
        </div>
        <div className="small muted">{PYRO_INFO[objects.pyro ?? "grand"].desc}. Bisa diatur beda per hadiah di langkah Sesi &amp; hadiah.</div>
      </div>
      <div className="card col">
        <div className="lbl">Suara</div>
        <Toggle on={st.sound} onChange={(v) => setSettings({ sound: v })} label="Suara (fanfare pemenang, efek undian)" />
        {st.sound && (
          <>
            <SoundPackPicker st={st} setSettings={setSettings} />
            <label className="f">Volume · {Math.round((st.volume ?? 0.8) * 100)}%<input type="range" min={0.1} max={1} step={0.05} value={st.volume ?? 0.8} onChange={(e) => setSettings({ volume: +e.target.value })} /></label>
          </>
        )}
      </div>
    </>
  );
}

/** Pilihan paket suara: satu pilihan berlaku untuk semua suara acara, tiap paket bisa dicoba dengar. */
function SoundPackPicker({ st, setSettings }: { st: Settings; setSettings: (p: Partial<Settings>) => void }) {
  const cur = st.soundPack ?? "elegan";
  const [playing, setPlaying] = useState<SoundPack | null>(null);
  const [loadingPack, setLoadingPack] = useState<SoundPack | null>(null);
  useEffect(() => () => stopPreview(), []);
  const listen = async (p: SoundPack) => {
    if (playing === p) {
      stopPreview();
      setPlaying(null);
      return;
    }
    setLoadingPack(p);
    const d = await previewSoundPack(p, st.volume ?? 0.8, () => setPlaying((x) => (x === p ? null : x)));
    setLoadingPack(null);
    setPlaying(d > 0 ? p : null);
  };
  return (
    <div className="col" style={{ gap: 8 }}>
      <div><b style={{ fontSize: 14 }}>Paket suara</b> <span className="small muted">· satu pilihan untuk semua suara di acara</span></div>
      <div className="obj-grid">
        {SOUND_PACKS.map(({ id, label, desc }) => (
          <div key={id} className={`obj-opt snd ${cur === id ? "on" : ""}`}>
            <button className="snd-pick" aria-pressed={cur === id} onClick={() => setSettings({ soundPack: id })}>
              <b>{label}</b>
              <span className="small muted">{desc}</span>
            </button>
            <button className={`btn b-sm ${playing === id ? "b-pri" : "b-sec"} snd-play`} onClick={() => void listen(id)} aria-label={`Coba dengar paket ${label}`}>
              {loadingPack === id ? "Memuat…" : playing === id ? "■ Stop" : "▶ Dengar"}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Ikon kecil untuk pilihan objek (garis tipis, satu warna). */
function ObjIcon({ kind }: { kind: string }) {
  const paths: Record<string, ReactNode> = {
    bertingkat: <><rect x="5" y="15" width="14" height="4" rx="1" /><rect x="7" y="11" width="10" height="4" rx="1" /><rect x="9" y="7" width="6" height="4" rx="1" /></>,
    tunggal: <><ellipse cx="12" cy="14" rx="8" ry="2.5" /><path d="M4 14v3c0 1.4 3.6 2.5 8 2.5s8-1.1 8-2.5v-3" /></>,
    panggungkado: <><ellipse cx="12" cy="16" rx="7" ry="2" /><rect x="2.5" y="9" width="4.5" height="5" rx=".6" /><rect x="17" y="10" width="4.5" height="4" rx=".6" /><path d="M4.75 9v5M19.25 10v4" /></>,
    kotak: <><path d="M12 5l7 3.5-7 3.5-7-3.5z" /><path d="M5 8.5v6L12 18l7-3.5v-6" /><path d="M12 12v6" /></>,
    tanpa: <><circle cx="12" cy="12" r="7" /><path d="M7 17L17 7" /></>,
    balon: <><ellipse cx="9.5" cy="9" rx="4" ry="5" /><ellipse cx="15.5" cy="8" rx="3.3" ry="4.2" /><path d="M9.5 14c0 2 1.5 3 2.5 6M15.5 12.2c0 2.5-2 4-3.5 7.8" /></>,
    kado: <><rect x="5" y="10" width="14" height="9" rx="1" /><rect x="4" y="7" width="16" height="3" rx="1" /><path d="M12 7v12M12 7c-2-3-5-3-4.5-1S12 7 12 7s3.5 0 4.5-1S14 4 12 7" /></>,
    bintang: <path d="M12 4l2.4 5 5.4.6-4 3.7 1.1 5.4L12 16l-4.9 2.7 1.1-5.4-4-3.7 5.4-.6z" />,
    pita: <path d="M8 4c4 1 4 3 0 4s-4 3 0 4 4 3 0 4-4 3 0 4M15 5c3 1 3 3 0 4s-3 3 0 4 3 3 0 4" />,
    confetti: <><path d="M6 6l2 1M16 5l1 2M10 10l1 2M18 11l-2 1M7 15l2-1M14 15l1 2M11 19l2-1M19 17l-1 2" /></>,
    polos: <rect x="5" y="6" width="14" height="12" rx="2" />,
  };
  return (
    <svg className="obj-ico" width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">{paths[kind]}</svg>
  );
}

function Head({ n, title, desc, right }: { n: number; title: string; desc: string; right?: ReactNode }) {
  return (
    <div className="row wrap" style={{ alignItems: "end" }}>
      <div className="grow">
        <div className="lbl">Langkah {n}</div>
        <div className="h1">{title}</div>
        <div className="muted small" style={{ marginTop: 4, maxWidth: 640, lineHeight: 1.6 }}>{desc}</div>
      </div>
      {right}
    </div>
  );
}

