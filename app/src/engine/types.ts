// Model data show. Semua bisa disimpan sebagai JSON.

export type Participant = {
  id: string;
  /** Identitas utama yang tampil besar (nomor kupon, atau nama kalau tidak ada nomor). */
  number: string;
  name?: string;
  info?: string;
};

export type Prize = {
  id: string;
  name: string;
  qty: number;
  /** Foto hadiah (data URL, sudah dikecilkan). */
  photo?: string;
  /** Percikan emas di layar pemenang hadiah ini (kosong = ikut pengaturan acara). */
  pyro?: boolean;
  /** Foto produk tanpa latar (PNG transparan): tampil tanpa kartu, langsung berdiri di podium. */
  cutout?: boolean;
  /** Gaya undian khusus hadiah ini (kosong = ikut pengaturan acara). */
  style?: DrawStyle;
};

export type Session = {
  id: string;
  name: string;
  prizes: Prize[];
  /** Sesi hadiah utama: tampil lebih menonjol (badge, confetti & ornamen lebih meriah). Kosong = dilihat dari nama "grand". */
  grand?: boolean;
};

export type DrawStatus = "pending" | "sah" | "hangus";
/** "manual" disiapkan untuk fitur "pilih sebagai pemenang" (ditunda). */
export type DrawSource = "acak" | "manual";

export type Draw = {
  id: string;
  sessionId: string;
  prizeId: string;
  participantId: string;
  source: DrawSource;
  status: DrawStatus;
  at: number;
  /** Jumlah peserta yang ikut diundi saat undian ini (bukti keadilan di laporan). */
  pool?: number;
};

export type DrawStyle = "digit" | "reel" | "amplop" | "debu" | "sorot" | "kado";
export type Tempo = "cepat" | "normal" | "dramatis";
export type Template = "gala" | "neon" | "navy";

/** Palet layar show (biasanya diambil dari KV klien). */
export type Palette = {
  bg1: string; // warna dasar terang/tengah background
  bg2: string; // warna dasar gelap/pinggir background
  primary: string; // aksen utama (nomor, judul)
  primary2: string; // aksen terang (kilau)
  text: string; // teks utama
  muted: string; // teks sekunder
  /** Warna objek di layar (3D, bokeh, amplop, sorot, dll.). Kosong = ikut aksen teks. */
  obj?: string;
  /** Warna kilau objek. Kosong = ikut kilau teks. */
  obj2?: string;
};

/** Objek di layar yang bisa dipilih user. */
export type ShowcaseObject = "bertingkat" | "tunggal" | "panggungkado" | "kotak" | "tanpa";
export type RevealObject = "balon" | "kado" | "bintang" | "confetti" | "polos";
/** Percikan emas (cold spark) di layar pemenang: hanya sesi Grand prize, semua pemenang, atau tidak ada. */
export type PyroMode = "grand" | "semua" | "tidak";
/** Objek layar pemenang yang bisa dipilih bebas (boleh lebih dari satu; kosong = polos). */
export type RevealItem = "balon" | "bintang" | "kado" | "pita" | "confetti";
export type SceneObjects = {
  showcase: ShowcaseObject;
  /** Paket lama (sebelum pilihan bebas); dipakai hanya kalau revealItems kosong. */
  reveal: RevealObject;
  revealItems?: RevealItem[];
  pyro?: PyroMode;
};

export type Theme = {
  template: Template;
  palette: Palette;
  fontTitle: string;
  fontBody: string;
  /** 0..1, peredup background supaya teks terbaca. */
  dim: number;
  /**
   * Kualitas efek (background WebGL, 3D, confetti).
   * "otomatis" = mulai tinggi, turun sendiri ke hemat kalau perangkat terlihat berat.
   */
  quality: "otomatis" | "tinggi" | "hemat";
  /** Font upload (font brand). File disimpan sebagai aset di perangkat dengan id yang sama. */
  customFonts?: { id: string; name: string; size: number }[];
  /** Warna yang diambil dari KV (untuk "Acak warna" yang mendekati KV). */
  kvColors?: string[];
};

/** Layar LED venue: resolusi piksel + frame opsional di luar area show 16:9. */
export type LedSettings = {
  width: number;
  height: number;
  /** Frame custom (gambar disimpan terpisah di penyimpanan aset, berdasarkan id). Kosong = frame bawaan. */
  frameId?: string;
  frameW?: number;
  frameH?: number;
};

/** Paket suara: satu pilihan berlaku untuk semua suara di acara. */
export type SoundPack = "elegan" | "meriah" | "boom";

export type Settings = {
  /** Kosong = 1920×1080 (16:9). */
  led?: LedSettings;
  eventTitle: string;
  companyName: string;
  /** Logo klien (data URL, sudah dikecilkan). */
  logo?: string;
  style: DrawStyle;
  tempo: Tempo;
  /** Undian: "auto" (ikut tempo) atau "manual" (maju per aba-aba MC, langkahnya sesuai gaya). Kosong = auto. */
  drawMode?: "auto" | "manual";
  sound: boolean;
  /** Paket suara (kosong = elegan). */
  soundPack?: SoundPack;
  /** Volume suara 0..1 (kosong = 0,8). */
  volume?: number;
  /** Objek di layar per adegan (kosong = podium bertingkat & balon). */
  objects?: SceneObjects;
  theme: Theme;
};

/**
 * Adegan = satu langkah di cue list. Jenis adegan baru (batch, eliminasi,
 * claim timer, recap, dll.) cukup ditambah sebagai `kind` baru + aturannya
 * di engine, tanpa mengubah adegan yang sudah ada.
 */
export type Scene =
  | { kind: "looping"; session: number }
  | { kind: "opener"; session: number }
  | { kind: "showcase"; session: number; prize: number }
  | { kind: "ready"; session: number; prize: number }
  | {
      kind: "draw";
      session: number;
      prize: number;
      drawId: string;
      /** Mode Manual: undian maju selangkah demi selangkah mengikuti aba-aba MC (klik operator). */
      manual?: boolean;
      /** Manual: jumlah langkah yang sudah dijalankan. */
      revealed?: number;
      /** Manual: waktu langkah terakhir (untuk anti dobel-klik & jeda sebelum reveal). */
      lockedAt?: number;
      /** Manual: waktu tiap langkah (dipakai animasi supaya jendela LED & pratinjau sinkron). */
      stepTimes?: number[];
    }
  | { kind: "reveal"; session: number; prize: number; drawId: string }
  | { kind: "end" };

export type SceneKind = Scene["kind"];

export type ShowState = {
  version: 1;
  settings: Settings;
  sessions: Session[];
  participants: Participant[];
  draws: Draw[];
  scene: Scene;
  /** Bertambah setiap ganti adegan. Dipakai untuk menolak sinyal "auto selesai" yang basi. */
  sceneSeq: number;
  /** Waktu (ms) adegan sekarang dimulai. */
  sceneAt: number;
  /** Layar hitam: konten disembunyikan, background + brand tetap. */
  blank: boolean;
  /** true kalau masih memakai data contoh (ditandai di UI supaya tidak terbawa ke acara asli). */
  sample?: boolean;
  /** Mode gladi: hasil undian hanya latihan dan dibersihkan saat gladi selesai. */
  rehearsal?: boolean;
};

export type Action =
  | { type: "NEXT"; now: number }
  | { type: "BACK"; now: number }
  | { type: "AUTO_DONE"; seq: number; now: number }
  | { type: "HANGUS"; now: number }
  | { type: "TOGGLE_BLANK" }
  | { type: "JUMP_SESSION"; session: number; now: number }
  | { type: "RESTART"; now: number }
  | { type: "START_REHEARSAL"; now: number }
  | { type: "END_REHEARSAL"; now: number };
