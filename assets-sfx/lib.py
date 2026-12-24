"""Sampler kecil: memuat rekaman VSCO-2-CE (CC0), menyusun not di timeline, gema aula, master."""
import glob, os, re, functools
import numpy as np, soundfile as sf
from scipy.signal import fftconvolve, butter, sosfilt

ROOT = "/home/user/sgossner/vsco-2-ce"
SR = 44100
NOTE = {"C": 0, "C#": 1, "D": 2, "D#": 3, "E": 4, "F": 5, "F#": 6, "G": 7, "G#": 8, "A": 9, "A#": 10, "B": 11}

def midi_of(name):
    m = re.search(r"_([A-G]#?)(-?\d)(?=_|\.)", name)
    return None if not m else 12 * (int(m.group(2)) + 1) + NOTE[m.group(1)]

@functools.lru_cache(None)
def load(path):
    x, sr = sf.read(path, dtype="float32", always_2d=True)
    if x.shape[1] == 1: x = np.repeat(x, 2, 1)
    x = x[:, :2]
    if sr != SR:
        n = int(len(x) * SR / sr); t = np.linspace(0, len(x) - 1, n)
        x = np.stack([np.interp(t, np.arange(len(x)), x[:, c]) for c in range(2)], 1).astype("float32")
    # buang hening di depan
    e = np.abs(x).max(1); k = np.argmax(e > e.max() * 0.02); x = x[max(0, k - 30):]
    return x

def pitch(x):
    y = x.mean(1)[int(SR * 0.08):int(SR * 0.6)]
    if len(y) < 2048: return None
    y = y - y.mean(); ac = np.correlate(y[:4096], y[:8192], "valid") if False else None
    # autokorelasi via FFT
    n = len(y); f = np.fft.rfft(y, 2 * n); r = np.fft.irfft(f * np.conj(f))[:n]; r /= r[0] + 1e-9
    lo, hi = int(SR / 2000), int(SR / 45)
    seg = r[lo:hi]; thr = seg.max() * 0.85
    i = np.argmax(seg > thr) + lo
    # sempurnakan ke puncak lokal
    while i + 1 < hi and r[i + 1] > r[i]: i += 1
    return 69 + 12 * np.log2(SR / i / 440)

class Inst:
    """Satu instrumen: file per not; oktaf label dikoreksi otomatis dengan median deteksi nada."""
    def __init__(self, pattern, vel_re=r"_v(\d)", detect=True, offset=None):
        self.files = []
        for p in sorted(glob.glob(os.path.join(ROOT, pattern))):
            m = midi_of(os.path.basename(p))
            if m is None: continue
            v = re.search(vel_re, os.path.basename(p)); v = int(v.group(1)) if v else 1
            self.files.append((m, v, p))
        if offset is None and detect:
            offs = []
            for m, v, p in self.files[:: max(1, len(self.files) // 12)]:
                d = pitch(load(p))
                if d: offs.append(round((d - m) / 12) * 12)
            offset = int(np.median(offs)) if offs else 0
        self.offset = offset or 0
        self.vels = sorted({v for _, v, _ in self.files})

    def note(self, midi, vel=1.0, dur=None, fade=0.25, norm=True):
        vi = self.vels[min(len(self.vels) - 1, int(round(vel * (len(self.vels) - 1))))]
        cands = [f for f in self.files if f[1] == vi] or self.files
        m, _, p = min(cands, key=lambda f: (abs(f[0] + self.offset - midi), f[0]))
        x = load(p)
        if norm: x = x / (np.abs(x).max() + 1e-9)
        semi = midi - (m + self.offset)
        if abs(semi) > 1e-3:
            r = 2 ** (semi / 12); n = int(len(x) / r); t = np.arange(n) * r
            x = np.stack([np.interp(t, np.arange(len(x)), x[:, c]) for c in range(2)], 1).astype("float32")
        if dur is not None:
            n = min(len(x), int((dur + fade) * SR)); x = x[:n].copy()
            f = int(fade * SR); s = max(0, n - f)
            x[s:] *= np.linspace(1, 0, n - s)[:, None] ** 2
        return x

def one(path, norm=True):
    x = load(os.path.join(ROOT, path))
    return x / (np.abs(x).max() + 1e-9) if norm else x

def shift(x, semi):
    r = 2 ** (semi / 12); n = int(len(x) / r); t = np.arange(n) * r
    return np.stack([np.interp(t, np.arange(len(x)), x[:, c]) for c in range(2)], 1).astype("float32")

def cut(x, start, dur, fade_in=0.0, fade_out=0.15):
    a = int(start * SR); y = x[a:a + int(dur * SR)].copy(); n = len(y)
    if fade_in: k = int(fade_in * SR); y[:k] *= np.linspace(0, 1, k)[:, None]
    k = min(n, int(fade_out * SR)); y[n - k:] *= np.linspace(1, 0, k)[:, None] ** 2
    return y

def cresc(x, lo=0.06, power=2.2):
    """Bentuk crescendo (pelan → keras) pada potongan rekaman."""
    u = np.linspace(0, 1, len(x)) ** power
    return x * (lo + (1 - lo) * u)[:, None]

class Mix:
    def __init__(self, dur):
        self.buf = np.zeros((int(dur * SR), 2), "float32"); self.wet = np.zeros_like(self.buf)
        self.k = 1.0  # penguatan sementara untuk satu cue
    def add(self, x, t, gain=1.0, pan=0.0, wet=0.3):
        i = int(t * SR)
        if i >= len(self.buf): return
        x = x[: len(self.buf) - i]
        L, R = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
        y = x * gain * self.k * np.array([L, R], "float32") * 1.414
        self.buf[i:i + len(y)] += y * (1 - wet * 0.3)
        self.wet[i:i + len(y)] += y * wet
    def render(self, path=None, verb=2.6, lufs_gain=None):
        rng = np.random.default_rng(7); n = int(verb * SR); pre = int(0.022 * SR)
        ir = np.zeros((n, 2), "float32")
        for c in range(2):
            noise = rng.standard_normal(n - pre).astype("float32")
            env = np.exp(-np.linspace(0, 6.9, n - pre))
            sos = butter(1, 5000, "low", fs=SR, output="sos"); ir[pre:, c] = sosfilt(sos, noise * env)
        ir /= np.sqrt((ir ** 2).sum(0)) + 1e-9
        wet = np.stack([fftconvolve(self.wet[:, c], ir[:, c])[: len(self.buf)] for c in range(2)], 1) * 0.55
        out = self.buf + wet
        out = sosfilt(butter(2, 35, "high", fs=SR, output="sos"), out, axis=0)
        # kurangi dengung bass (low-shelf ~ -4 dB di bawah ±120 Hz): campur dengan versi low-pass terbalik
        low = sosfilt(butter(2, 120, "low", fs=SR, output="sos"), out, axis=0)
        out = out - low * 0.37
        f = int(0.3 * SR); out[-f:] *= np.linspace(1, 0, f)[:, None]
        return out

def write_all(items, folder, target=0.89):
    """Satu penguatan untuk semua file (keseimbangan antar-cue terjaga) + soft-limit."""
    pk = max(np.abs(o).max() for _, o in items)
    g = target / pk * 1.25  # sedikit didorong; puncak-puncak dijinakkan soft-limit
    for name, o in items:
        y = o * g
        a = np.abs(y); over = a > 0.8
        y[over] = np.sign(y[over]) * (0.8 + 0.19 * np.tanh((a[over] - 0.8) / 0.19))
        sf.write(f"{folder}/{name}.wav", y.astype("float32"), SR)
