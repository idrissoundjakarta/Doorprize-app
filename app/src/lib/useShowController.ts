"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { autoDuration, reduce, resumeAfterReload } from "@/engine/engine";
import { preflight, preflightOk } from "@/engine/preflight";
import { emptyShow, sampleShow } from "@/engine/sample";
import type { Action, ShowState } from "@/engine/types";
import { openChannel, type Command, type Message } from "./channel";
import { loadShow, requestPersistence, saveShow } from "./storage";
import { ns } from "./ns";

export const HANGUS_WINDOW_MS = 3000;
const OPERATOR_LOCK = ns("doorprize-operator");

/**
 * Peran jendela operator ini:
 * - "active": satu-satunya yang menjalankan engine, mengundi, menyimpan, dan mengirim ke layar LED.
 * - "passive": ada jendela operator lain yang aktif; jendela ini dikunci supaya tidak ada undian ganda.
 */
export type OperatorRole = "checking" | "active" | "passive";

type Locks = { request: (name: string, opts: { ifAvailable?: boolean; steal?: boolean; signal?: AbortSignal }, cb: (lock: unknown) => Promise<unknown>) => Promise<unknown> };
const locksApi = (): Locks | null => (typeof navigator !== "undefined" && (navigator as Navigator & { locks?: Locks }).locks) || null;

/**
 * Dipakai di jendela operator. Memegang engine & data, menyimpan otomatis,
 * menjalankan timer adegan auto, dan menyiarkan state ke jendela show.
 */
export function useShowController() {
  const [state, setState] = useState<ShowState | null>(null);
  const [hangusArmed, setHangusArmed] = useState(false);
  const [showAliveAt, setShowAliveAt] = useState(0);
  /** Ukuran layar jendela LED yang terhubung (piksel), untuk cek rasio terhadap setup. */
  const [showSize, setShowSize] = useState<{ w: number; h: number } | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);
  /** Waktu terakhir operator mencoba mulai padahal data belum lengkap. */
  const [blockedAt, setBlockedAt] = useState(0);
  /** true = belum ada data tersimpan: tampilkan halaman awal (acara baru / data contoh). */
  const [welcome, setWelcome] = useState(false);
  const stateRef = useRef<ShowState | null>(null);
  const armedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const channel = useRef<ReturnType<typeof openChannel> | null>(null);
  const commandRef = useRef<(c: Command) => void>(() => {});
  const [role, setRole] = useState<OperatorRole>("checking");
  const roleRef = useRef<OperatorRole>("checking");
  const releaseRef = useRef<(() => void) | null>(null);
  const waitRef = useRef<AbortController | null>(null);

  const takeOverRef = useRef<() => void>(() => {});

  /**
   * Kunci operator (Web Locks): hanya satu jendela operator per browser yang boleh aktif.
   * - "try": coba ambil saat dibuka; kalau sudah dipegang jendela lain → terkunci & antre.
   * - "wait": antre; kalau jendela aktif ditutup, kendali pindah ke sini otomatis.
   * - "steal": ambil alih (jendela lama langsung terkunci lalu ikut antre).
   */
  useEffect(() => {
    let alive = true;
    const becomeActive = async () => {
      // Baca data terbaru dari penyimpanan (bisa sudah diubah jendela operator lain).
      const saved = await loadShow();
      if (!alive) return;
      setWelcome(!saved);
      setState(saved ? resumeAfterReload(saved, Date.now()) : null);
      roleRef.current = "active";
      setRole("active");
    };
    const becomePassive = () => {
      roleRef.current = "passive";
      setRole("passive");
      setHangusArmed(false);
    };
    const acquire = (mode: "try" | "wait" | "steal") => {
      const locks = locksApi();
      if (!locks) {
        // Browser lama tanpa Web Locks: tetap jalan seperti biasa (tanpa pengaman).
        void becomeActive();
        return;
      }
      waitRef.current?.abort();
      const ctl = mode === "wait" ? new AbortController() : null;
      waitRef.current = ctl;
      const opts = mode === "try" ? { ifAvailable: true } : mode === "steal" ? { steal: true } : { signal: ctl!.signal };
      locks
        .request(OPERATOR_LOCK, opts, async (lock) => {
          if (!alive) return;
          if (!lock) {
            becomePassive();
            acquire("wait");
            return;
          }
          // Beri waktu jendela lama menuntaskan simpanan terakhirnya sebelum dibaca.
          if (mode !== "try") await new Promise((r) => setTimeout(r, 250));
          await becomeActive();
          await new Promise<void>((res) => (releaseRef.current = res));
        })
        .catch(() => {
          // Antrean dibatalkan sendiri (mau ambil alih) → abaikan.
          if (!alive || (mode === "wait" && ctl?.signal.aborted)) return;
          // Diambil alih jendela lain → kunci jendela ini, lalu antre lagi.
          becomePassive();
          acquire("wait");
        });
    };
    takeOverRef.current = () => acquire("steal");
    acquire("try");
    void requestPersistence();
    return () => {
      alive = false;
      waitRef.current?.abort();
      releaseRef.current?.();
    };
  }, []);

  /** Pindahkan kendali operator ke jendela ini. */
  const takeOver = useCallback(() => takeOverRef.current(), []);

  // Simpan otomatis setiap ada perubahan (hanya jendela operator aktif).
  useEffect(() => {
    stateRef.current = state;
    if (state && roleRef.current === "active") void saveShow(state).then((ok) => setSaveFailed(!ok));
  }, [state]);

  const dispatch = useCallback((a: Action) => setState((s) => (s && roleRef.current === "active" ? reduce(s, a) : s)), []);

  const disarm = useCallback(() => {
    if (armedTimer.current) clearTimeout(armedTimer.current);
    armedTimer.current = null;
    setHangusArmed(false);
  }, []);

  const command = useCallback(
    (cmd: Command) => {
      if (roleRef.current !== "active") return;
      const now = Date.now();
      switch (cmd) {
        case "next": {
          disarm();
          // Show belum dimulai & data belum lengkap: jangan mulai, beri tahu operator.
          const st = stateRef.current;
          if (st && st.draws.length === 0 && (st.scene.kind === "looping" || st.scene.kind === "end") && !preflightOk(preflight(st))) {
            setBlockedAt(now);
            break;
          }
          dispatch({ type: "NEXT", now });
          break;
        }
        case "back":
          disarm();
          dispatch({ type: "BACK", now });
          break;
        case "blank":
          dispatch({ type: "TOGGLE_BLANK" });
          break;
        case "mute":
          setState((s) => (s ? { ...s, settings: { ...s.settings, sound: !s.settings.sound } } : s));
          break;
        case "hangus":
          if (stateRef.current?.scene.kind !== "reveal") return;
          if (armedTimer.current) {
            disarm();
            dispatch({ type: "HANGUS", now });
          } else {
            setHangusArmed(true);
            armedTimer.current = setTimeout(disarm, HANGUS_WINDOW_MS);
          }
          break;
      }
    },
    [dispatch, disarm],
  );

  useEffect(() => {
    commandRef.current = command;
  }, [command]);

  // Timer adegan auto (opener, undi). Dihitung dari waktu mulai adegan,
  // jadi tetap benar walaupun jendela di-refresh di tengah jalan.
  const seq = state?.sceneSeq;
  const sceneAt = state?.sceneAt;
  const duration = state ? autoDuration(state) : null;
  useEffect(() => {
    if (role !== "active" || seq === undefined || sceneAt === undefined || duration === null) return;
    const left = Math.max(0, duration - (Date.now() - sceneAt));
    const id = setTimeout(() => dispatch({ type: "AUTO_DONE", seq, now: Date.now() }), left);
    return () => clearTimeout(id);
  }, [role, seq, sceneAt, duration, dispatch]);

  // Komunikasi dengan jendela show.
  useEffect(() => {
    const ch = openChannel((m: Message) => {
      if (roleRef.current !== "active") return; // jendela terkunci tidak menjawab layar LED
      if (m.t === "hello" && stateRef.current) ch.send({ t: "state", state: stateRef.current, hangusArmed: false });
      if (m.t === "alive" || m.t === "hello") setShowAliveAt(Date.now());
      if (m.t === "alive" && m.w && m.h) setShowSize((cur) => (cur && cur.w === m.w && cur.h === m.h ? cur : { w: m.w!, h: m.h! }));
      if (m.t === "cmd") commandRef.current(m.cmd);
    });
    channel.current = ch;
    return () => ch.close();
  }, []);

  useEffect(() => {
    if (state && role === "active") channel.current?.send({ t: "state", state, hangusArmed });
  }, [state, hangusArmed, role]);

  // "Terhubung" kalau ada detak dari jendela show dalam 3 detik terakhir.
  const [now, setNow] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const showConnected = now - showAliveAt < 3000;

  /** Hangus langsung (setelah konfirmasi dialog di jendela operator). */
  const hangusNow = useCallback(() => {
    disarm();
    dispatch({ type: "HANGUS", now: Date.now() });
  }, [disarm, dispatch]);

  /** Mulai acara: kosong (setup dari awal) atau data contoh. */
  const start = useCallback((kind: "baru" | "contoh") => {
    setState(kind === "baru" ? emptyShow() : sampleShow());
    setWelcome(false);
  }, []);

  /** Buka acara dari file (halaman awal). */
  const load = useCallback((s: ShowState) => {
    setState(s);
    setWelcome(false);
  }, []);

  return { state, setState, dispatch, command, hangusNow, hangusArmed, showConnected, saveFailed, welcome, start, load, blockedAt, showSize, role, takeOver };
}
