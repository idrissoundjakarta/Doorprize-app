"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { EVENT_TYPES, ROLES, initials, isEmail, saveAccount, useAccount, type Account } from "@/lib/account";
import { loadShow } from "@/lib/storage";
import { CLOUD_ON, deleteAccount, handleCallback, saveProfile, sendMagicLink, signInGoogle, signOut, unsubscribe, usageThisMonth } from "@/lib/cloud";
import { Dialog, Logo, Toggle } from "./ui";

/** Penanda halaman akun masih pratinjau (belum tersambung ke server). */
export function PreviewBanner() {
  if (CLOUD_ON) return null;
  return (
    <div className="auth-banner">
      <b>Pratinjau tampilan</b> · Belum tersambung ke server. Data akun hanya disimpan di perangkat ini untuk mencoba alurnya.
    </div>
  );
}

function AuthShell({ children, wide = false }: { children: React.ReactNode; wide?: boolean }) {
  return (
    <main className="auth">
      <div className="auth-top">
        <Link prefetch={false} href="/" className="auth-logo"><Logo /></Link>
      </div>
      <PreviewBanner />
      <div className={`auth-card card col ${wide ? "wide" : ""}`}>{children}</div>
      <div className="small muted auth-foot">
        <Link prefetch={false} href="/privasi/">Kebijakan privasi</Link> · Data peserta undian tidak pernah dikirim ke server.
      </div>
    </main>
  );
}

// ======================= Masuk / Daftar =======================
/**
 * Masuk lewat tautan email: DITUNDA (24 Des 2026, keputusan Pak Adi), belum perlu layanan pengirim email.
 * Kodenya tetap ada; ubah ke true untuk menampilkan lagi.
 */
const EMAIL_LINK = false;

type Step = "email" | "cek" | "daftar";

export function MasukPage() {
  const existing = useAccount();
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(CLOUD_ON);
  const [err, setErr] = useState("");
  const [googleName, setGoogleName] = useState("");
  const emailOk = isEmail(email);

  // Mode sungguhan: kembali dari tautan email / Google → tukar kode jadi sesi.
  useEffect(() => {
    if (!CLOUD_ON) return;
    void handleCallback()
      .then((r) => {
        if (r.kind === "ok") {
          saveAccount(r.account);
          location.assign(new URL("../", location.href).toString());
          return;
        }
        if (r.kind === "baru") {
          setEmail(r.email);
          setGoogleName(r.name);
          setStep("daftar");
        }
        if (r.kind === "error") setErr(r.message);
        setBusy(false);
      })
      .catch((e: Error) => {
        setErr(e.message);
        setBusy(false);
      });
  }, []);

  const sendLink = async () => {
    setTouched(true);
    if (!emailOk) return;
    if (!CLOUD_ON) return setStep("cek");
    setBusy(true);
    setErr("");
    try {
      await sendMagicLink(email);
      setStep("cek");
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const google = async () => {
    if (!CLOUD_ON) return setStep("daftar");
    setBusy(true);
    setErr("");
    try {
      await signInGoogle(); // pindah ke halaman Google
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  };
  // Demo: membuka tautan dari email. Akun yang sudah ada → langsung masuk; baru → isi data.
  const openLink = () => {
    if (existing && existing.email.toLowerCase() === email.trim().toLowerCase()) location.assign(new URL("../akun/", location.href).toString());
    else setStep("daftar");
  };

  return (
    <AuthShell wide={step === "daftar"}>
      {step === "email" && (
        <>
          <div className="h2" style={{ fontSize: 26 }}>Masuk atau daftar</div>
          <div className="muted" style={{ lineHeight: 1.6 }}>Untuk penyelenggara acara (EO, PIC perusahaan, HR, Marcom). {EMAIL_LINK ? "Tanpa password: kami kirim tautan masuk ke email kamu." : "Masuk dengan akun Google, tanpa password."}</div>
          {EMAIL_LINK && (
            <>
              <label className="f">
                Email kerja
                <input className="field" type="email" inputMode="email" autoComplete="email" placeholder="nama@perusahaan.co.id" value={email} onChange={(e) => setEmail(e.target.value)} onKeyDown={(e) => e.key === "Enter" && sendLink()} autoFocus />
                {touched && !emailOk && <span className="small" style={{ color: "var(--dng-t)" }}>Format email belum benar</span>}
              </label>
              <button className="btn b-pri btn-block" onClick={() => void sendLink()} disabled={busy}>{busy ? "Memproses…" : "Kirim tautan masuk"}</button>
              <div className="auth-or"><span>atau</span></div>
            </>
          )}
          {err && <div className="small" style={{ color: "var(--dng-t)" }}>{err}</div>}
          <button className={`btn ${EMAIL_LINK ? "b-sec" : "b-pri"} btn-block`} onClick={() => void google()} disabled={busy}>
            <GoogleIcon /> {busy && !EMAIL_LINK ? "Memproses…" : "Lanjut dengan Google"}
          </button>
          <div className="small muted" style={{ textAlign: "center" }}>{EMAIL_LINK ? "Belum punya akun? Masukkan email di atas, akun dibuat otomatis." : "Belum punya akun? Akun dibuat otomatis saat pertama masuk."}</div>
        </>
      )}

      {step === "cek" && (
        <>
          <div className="auth-ico">✉</div>
          <div className="h2" style={{ fontSize: 26, textAlign: "center" }}>Cek email kamu</div>
          <div className="muted" style={{ lineHeight: 1.6, textAlign: "center" }}>
            Kami mengirim tautan masuk ke <b style={{ color: "var(--ink)" }}>{email}</b>. Klik tautan itu untuk melanjutkan. Tautan berlaku 15 menit.
          </div>
          {!CLOUD_ON && <button className="btn b-pri btn-block" onClick={openLink}>Buka tautan masuk <span className="small" style={{ opacity: 0.7 }}>(simulasi)</span></button>}
          {CLOUD_ON && <div className="small muted" style={{ textAlign: "center" }}>Buka tautan di <b>browser yang sama</b> dengan halaman ini.</div>}
          {err && <div className="small" style={{ color: "var(--dng-t)", textAlign: "center" }}>{err}</div>}
          <div className="row" style={{ justifyContent: "center", gap: 16 }}>
            <button className="link small" onClick={() => setStep("email")}>Ganti email</button>
            <button className="link small" disabled={busy} onClick={() => void sendLink()}>{busy ? "Mengirim…" : "Kirim ulang"}</button>
          </div>
          <div className="small muted" style={{ textAlign: "center" }}>Tidak ada di kotak masuk? Cek folder Spam atau Promosi.</div>
        </>
      )}

      {step === "daftar" && <DaftarForm initialEmail={email} initialName={googleName} />}
    </AuthShell>
  );
}

function DaftarForm({ initialEmail, initialName = "" }: { initialEmail: string; initialName?: string }) {
  const [busy, setBusy] = useState(false);
  const [serverErr, setServerErr] = useState("");
  const [f, setF] = useState({ name: initialName, email: initialEmail, company: "", role: "", eventTypes: [] as string[], promo: false, agree: false });
  const [tried, setTried] = useState(false);
  const set = (p: Partial<typeof f>) => setF((x) => ({ ...x, ...p }));
  const missing = {
    name: !f.name.trim(),
    email: !isEmail(f.email),
    company: !f.company.trim(),
    role: !f.role,
    agree: !f.agree,
  };
  const ok = !Object.values(missing).some(Boolean);
  const submit = async () => {
    setTried(true);
    if (!ok) return;
    const acc: Account = { name: f.name.trim(), email: f.email.trim(), company: f.company.trim(), role: f.role, eventTypes: f.eventTypes, promo: f.promo, createdAt: Date.now() };
    if (CLOUD_ON) {
      setBusy(true);
      setServerErr("");
      try {
        saveAccount(await saveProfile({ ...acc, agreedPrivacy: true }));
      } catch (e) {
        setServerErr((e as Error).message);
        setBusy(false);
        return;
      }
    } else saveAccount(acc);
    location.assign(new URL("../akun/?baru=1", location.href).toString());
  };
  const err = (k: keyof typeof missing, msg: string) => tried && missing[k] && <span className="small" style={{ color: "var(--dng-t)" }}>{msg}</span>;
  return (
    <>
      <div className="h2" style={{ fontSize: 26 }}>Lengkapi data penyelenggara</div>
      <div className="muted" style={{ lineHeight: 1.6 }}>Sekali saja. Dipakai untuk akun dan untuk memahami siapa yang memakai aplikasi ini.</div>
      <div className="grid2">
        <label className="f">Nama lengkap<input className="field" autoComplete="name" placeholder="Rina Paramita" value={f.name} onChange={(e) => set({ name: e.target.value })} />{err("name", "Nama wajib diisi")}</label>
        <label className="f">Email kerja<input className="field" type="email" autoComplete="email" placeholder="nama@perusahaan.co.id" value={f.email} disabled={CLOUD_ON} title={CLOUD_ON ? "Email dipakai untuk masuk" : undefined} onChange={(e) => set({ email: e.target.value })} />{err("email", "Format email belum benar")}</label>
      </div>
      <div className="grid2">
        <label className="f">Perusahaan / instansi<input className="field" autoComplete="organization" placeholder="PT Maju Bersama" value={f.company} onChange={(e) => set({ company: e.target.value })} />{err("company", "Perusahaan wajib diisi")}</label>
        <label className="f">
          Peran kamu
          <select className="field" value={f.role} onChange={(e) => set({ role: e.target.value })}>
            <option value="">Pilih peran…</option>
            {ROLES.map((r) => <option key={r}>{r}</option>)}
          </select>
          {err("role", "Pilih salah satu")}
        </label>
      </div>
      <div className="f" style={{ fontSize: 12, color: "var(--mut)", fontWeight: 500 }}>Jenis acara yang biasa kamu adakan <span style={{ fontWeight: 400 }}>(boleh lebih dari satu, opsional)</span></div>
      <div className="chip-pick">
        {EVENT_TYPES.map((t) => {
          const on = f.eventTypes.includes(t);
          return <button key={t} className={on ? "on" : ""} onClick={() => set({ eventTypes: on ? f.eventTypes.filter((x) => x !== t) : [...f.eventTypes, t] })}>{on ? "✓ " : ""}{t}</button>;
        })}
      </div>
      <div className="consent">
        <label className="check">
          <input type="checkbox" checked={f.agree} onChange={(e) => set({ agree: e.target.checked })} />
          <span>Saya menyetujui <Link prefetch={false} href="/privasi/" target="_blank">kebijakan privasi</Link>. <b>Wajib</b></span>
        </label>
        {err("agree", "Centang untuk melanjutkan")}
        <label className="check">
          <input type="checkbox" checked={f.promo} onChange={(e) => set({ promo: e.target.checked })} />
          <span>Kirimi saya tips acara, info fitur baru, dan promo lewat email. <span className="muted">Opsional · bisa berhenti kapan saja.</span></span>
        </label>
      </div>
      {serverErr && <div className="small" style={{ color: "var(--dng-t)" }}>{serverErr}</div>}
      <button className="btn b-pri btn-block" onClick={() => void submit()} disabled={busy}>{busy ? "Menyimpan…" : "Buat akun"}</button>
    </>
  );
}

// ======================= Akun =======================
export function AkunPage() {
  const acc = useAccount();
  const [ready, setReady] = useState(false);
  const [usage, setUsage] = useState<{ events: number; draws: number } | null>(null);
  const [edit, setEdit] = useState<Account | null>(null);
  const [dialog, setDialog] = useState<null | "keluar" | "hapus">(null);
  const [fresh, setFresh] = useState(false);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  /** Simpan profil: ke server (mode sungguhan) lalu salinan di perangkat. */
  const persist = async (a: Account): Promise<boolean> => {
    if (!CLOUD_ON) {
      saveAccount(a);
      return true;
    }
    setBusy(true);
    setErr("");
    try {
      saveAccount(await saveProfile(a));
      return true;
    } catch (e) {
      setErr((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  };
  const leave = async (kind: "keluar" | "hapus") => {
    if (CLOUD_ON) {
      setBusy(true);
      try {
        await (kind === "hapus" ? deleteAccount() : signOut());
      } catch (e) {
        setErr((e as Error).message);
        setBusy(false);
        setDialog(null);
        return;
      }
    }
    saveAccount(null);
    location.assign(new URL("../", location.href).toString());
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- baca parameter URL & data perangkat sekali saat dibuka
    setReady(true);
    setFresh(new URLSearchParams(location.search).has("baru"));
    // Pemakaian bulan ini: dari server (semua perangkat) bila tersambung; kalau tidak, dari perangkat ini.
    if (CLOUD_ON)
      void usageThisMonth().then((u) => {
        if (u) setUsage(u);
      });
    void loadShow().then((s) => {
      if (CLOUD_ON && navigator.onLine) return;
      const now = new Date();
      const thisMonth = (t: number) => {
        const d = new Date(t);
        return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
      };
      setUsage({ events: s ? 1 : 0, draws: s ? s.draws.filter((d) => thisMonth(d.at)).length : 0 });
    });
  }, []);

  if (!ready) return <div className="waiting">Memuat…</div>;
  if (!acc)
    return (
      <AuthShell>
        <div className="h2" style={{ fontSize: 24 }}>Belum masuk</div>
        <div className="muted">Masuk dulu untuk melihat akun.</div>
        <Link prefetch={false} href="/masuk/" className="btn b-pri btn-block">Masuk atau daftar</Link>
      </AuthShell>
    );

  const e = edit ?? acc;
  const setE = (p: Partial<Account>) => setEdit({ ...e, ...p });
  const month = new Date().toLocaleDateString("id-ID", { month: "long", year: "numeric" });

  return (
    <main className="auth">
      <div className="auth-top">
        <Link prefetch={false} href="/" className="auth-logo"><Logo /></Link>
        <Link prefetch={false} href="/" className="btn b-sm b-sec right">← Kembali ke aplikasi</Link>
      </div>
      <PreviewBanner />
      <div className="akun">
        {fresh && (
          <div className="card row" style={{ background: "var(--go-bg)", color: "var(--go-t)", padding: 16 }}>
            <b>✓</b> <div><b>Akun dibuat.</b> Selamat datang, {acc.name.split(" ")[0]}!</div>
          </div>
        )}
        <div className="card row wrap" style={{ gap: 16 }}>
          <div className="akun-avatar">{initials(acc.name)}</div>
          <div className="grow" style={{ minWidth: 0 }}>
            <div className="h2" style={{ fontSize: 22 }}>{acc.name}</div>
            <div className="muted small" style={{ overflowWrap: "anywhere" }}>{acc.email}</div>
            <div className="muted small">{acc.company} · {acc.role} · bergabung {new Date(acc.createdAt).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" })}</div>
          </div>
        </div>

        <div className="card col">
          <div className="row"><div className="lbl">Pemakaian · {month}</div><span className="small muted right">{CLOUD_ON ? "dari semua perangkat akun ini" : "dihitung dari perangkat ini (pratinjau)"}</span></div>
          <div className="akun-stats">
            <div><b>{usage?.events ?? "–"}</b><span>acara dibuat</span></div>
            <div><b>{usage?.draws ?? "–"}</b><span>undian dijalankan</span></div>
          </div>
          <div className="small muted">{CLOUD_ON ? "" : "Nanti dihitung dari semua perangkat yang memakai akun ini. "}Yang dicatat hanya jumlah, bukan nama atau nomor peserta.</div>
        </div>

        <div className="card col">
          <div className="lbl">Data penyelenggara</div>
          <div className="grid2">
            <label className="f">Nama lengkap<input className="field" value={e.name} onChange={(x) => setE({ name: x.target.value })} /></label>
            <label className="f">Email<input className="field" value={e.email} disabled title="Email dipakai untuk masuk" /></label>
          </div>
          <div className="grid2">
            <label className="f">Perusahaan / instansi<input className="field" value={e.company} onChange={(x) => setE({ company: x.target.value })} /></label>
            <label className="f">Peran<select className="field" value={e.role} onChange={(x) => setE({ role: x.target.value })}>{ROLES.map((r) => <option key={r}>{r}</option>)}</select></label>
          </div>
          <div className="f" style={{ fontSize: 12, color: "var(--mut)", fontWeight: 500 }}>Jenis acara</div>
          <div className="chip-pick">
            {EVENT_TYPES.map((t) => {
              const on = e.eventTypes.includes(t);
              return <button key={t} className={on ? "on" : ""} onClick={() => setE({ eventTypes: on ? e.eventTypes.filter((x) => x !== t) : [...e.eventTypes, t] })}>{on ? "✓ " : ""}{t}</button>;
            })}
          </div>
          <div className="row" style={{ gap: 10 }}>
            <button className="btn b-pri" disabled={!edit || busy} onClick={() => void (async () => { if (edit && (await persist(edit))) { setEdit(null); setSaved(true); setTimeout(() => setSaved(false), 2000); } })()}>Simpan perubahan</button>
            {saved && <span className="chip c-go">✓ Tersimpan</span>}
          </div>
        </div>

        <div className="card col">
          <div className="lbl">Email</div>
          <Toggle on={acc.promo} onChange={(v) => void persist({ ...acc, promo: v })} label="Terima tips acara, info fitur baru, dan promo" />
          <div className="small muted">{acc.promo ? "Kamu berlangganan. Matikan kapan saja untuk berhenti; email penting soal akun tetap dikirim." : "Kamu tidak berlangganan email promosi. Email penting soal akun (misalnya tautan masuk) tetap dikirim."}</div>
        </div>

        {err && <div className="card small" style={{ color: "var(--dng-t)", padding: 14 }}>{err}</div>}
        <div className="card col">
          <div className="lbl">Privasi & data</div>
          <div className="small muted" style={{ lineHeight: 1.6 }}>
            Yang disimpan di akun: nama, email, perusahaan, peran, jenis acara, dan jumlah pemakaian. <b>Daftar peserta, nama, dan nomor kupon tidak pernah dikirim ke server</b>; semuanya tetap di perangkat yang menjalankan acara. <Link prefetch={false} href="/privasi/">Baca kebijakan privasi</Link>.
          </div>
          <div className="row wrap" style={{ gap: 10 }}>
            <button className="btn b-sec" onClick={() => setDialog("keluar")}>Keluar</button>
            <button className="btn b-dng" onClick={() => setDialog("hapus")}>Hapus akun</button>
          </div>
        </div>
      </div>
      {dialog === "keluar" && (
        <Dialog tone="go" icon="→" title="Keluar dari akun?" confirm="Keluar" onCancel={() => setDialog(null)} onConfirm={() => void leave("keluar")}>
          Acara di perangkat ini tetap tersimpan dan tetap bisa dijalankan.
        </Dialog>
      )}
      {dialog === "hapus" && (
        <Dialog title="Hapus akun?" confirm="Hapus akun" onCancel={() => setDialog(null)} onConfirm={() => void leave("hapus")}>
          Data akun & catatan pemakaian dihapus permanen. Acara di perangkat ini tidak ikut terhapus.
        </Dialog>
      )}
    </main>
  );
}

// ======================= Berhenti email promosi (tautan di email) =======================
export function BerhentiPage() {
  const [st, setSt] = useState<"proses" | "ok" | "gagal">("proses");
  useEffect(() => {
    const t = new URLSearchParams(location.search).get("t") ?? "";
    if (!CLOUD_ON || !t) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- hasil langsung bila tautan tidak lengkap
      setSt("gagal");
      return;
    }
    void unsubscribe(t)
      .then((ok) => setSt(ok ? "ok" : "gagal"))
      .catch(() => setSt("gagal"));
  }, []);
  return (
    <AuthShell>
      {st === "proses" && <div className="muted">Memproses…</div>}
      {st === "ok" && (
        <>
          <div className="h2" style={{ fontSize: 24 }}>Sudah berhenti berlangganan</div>
          <div className="muted" style={{ lineHeight: 1.6 }}>Kamu tidak akan menerima email promosi lagi. Email penting soal akun (misalnya tautan masuk) tetap dikirim.</div>
        </>
      )}
      {st === "gagal" && (
        <>
          <div className="h2" style={{ fontSize: 24 }}>Tautan tidak berlaku</div>
          <div className="muted" style={{ lineHeight: 1.6 }}>Masuk ke akun, lalu matikan langganan email di halaman Akun.</div>
          <Link prefetch={false} href="/masuk/" className="btn b-pri btn-block">Masuk</Link>
        </>
      )}
    </AuthShell>
  );
}

// ======================= Kebijakan privasi (draf) =======================
export function PrivasiPage() {
  return (
    <main className="auth">
      <div className="auth-top">
        <Link prefetch={false} href="/" className="auth-logo"><Logo /></Link>
        <Link prefetch={false} href="/" className="btn b-sm b-sec right">← Kembali ke aplikasi</Link>
      </div>
      <div className="auth-banner"><b>Draf</b> · Perlu ditinjau orang yang paham hukum (UU PDP) sebelum dipublikasikan.</div>
      <article className="card privasi">
        <h1>Kebijakan privasi</h1>
        <p className="muted">Berlaku sejak: (diisi saat rilis)</p>
        <h2>Ringkasnya</h2>
        <ul>
          <li>Kami menyimpan <b>data akun penyelenggara</b> (yang mendaftar), bukan data peserta undian.</li>
          <li><b>Daftar peserta, nama, dan nomor kupon tidak pernah dikirim ke server kami.</b> Data itu tetap di perangkat yang menjalankan acara.</li>
          <li>Email promosi hanya dikirim kalau kamu setuju, dan bisa berhenti kapan saja.</li>
        </ul>
        <h2>Data yang kami simpan</h2>
        <ul>
          <li><b>Data akun:</b> nama, email, perusahaan/instansi, peran, jenis acara.</li>
          <li><b>Catatan pemakaian:</b> jumlah acara yang dibuat dan jumlah undian yang dijalankan per bulan (angka saja).</li>
          <li><b>Persetujuan email promosi:</b> ya/tidak, beserta waktu persetujuannya.</li>
        </ul>
        <h2>Untuk apa</h2>
        <ul>
          <li>Membuat dan mengamankan akun (tautan masuk lewat email).</li>
          <li>Memahami seberapa sering aplikasi dipakai, untuk memperbaiki produk.</li>
          <li>Mengirim email penting soal akun; email promosi hanya jika disetujui.</li>
        </ul>
        <h2>Data peserta undian</h2>
        <p>Daftar peserta yang kamu upload atau ketik diproses dan disimpan <b>di browser perangkat kamu</b> (penyimpanan lokal). Hasil undian dan laporan juga dibuat di perangkat. Kalau kamu memakai fitur &ldquo;Simpan file acara&rdquo;, file itu tersimpan di perangkatmu sendiri.</p>
        <h2>Hak kamu</h2>
        <ul>
          <li>Melihat dan mengubah data akun di halaman Akun.</li>
          <li>Berhenti berlangganan email promosi kapan saja.</li>
          <li>Menghapus akun beserta catatan pemakaiannya.</li>
        </ul>
        <h2>Kontak</h2>
        <p>(Email kontak diisi saat rilis.)</p>
      </article>
    </main>
  );
}

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 38.2 44 33 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}
