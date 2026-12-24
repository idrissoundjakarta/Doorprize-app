"""Paket BOOM: paling rame, dentuman & kembang api. Rekaman VSCO-2-CE (CC0) + efek ledakan/naik buatan."""
import sys, glob; sys.path.insert(0, "."); from lib import *
from scipy.signal import butter, sosfilt
OUT = sys.argv[1]; os.makedirs(OUT, exist_ok=True)
rng = np.random.default_rng(11)
trs = Inst("Brass/Trumpet/stac/*.wav"); trp = Inst("Brass/Trumpet/sus/*.wav"); tbn = Inst("Brass/Tenor Trombone/sus/*.wav")
tuba = Inst("Brass/Tuba/sus/*.wav"); horn = Inst("Brass/F Horn/sus/*.wav"); glock = Inst("Percussion/Glock/*.wav")
P = "Percussion/"
def pick(pat, i=0):
    fs = sorted(glob.glob(ROOT + "/" + P + pat)); return one(P + os.path.basename(fs[i % len(fs)]))
BD = [pick("BDrumNewhit_v7_rr*.wav", i) for i in range(2)]; SN = [pick("Snare2-HitNS_v*_rr*.wav", -1 - i) for i in range(3)]
TAMB = [pick("Tamb1-Hit_v*_rr*.wav", -1 - i) for i in range(2)]; SLEIGH = pick("Sleighbells_Hit_v1_rr1*.wav")
CRASH = [one(P + "cymbal-crash1_ff_rr1.wav"), one(P + "cymbal-crash1_ff_rr2.wav")]; GONG = one(P + "gongHit_fff.wav")
SUSC = one(P + "susCymb1-cresc-Short_v1.wav"); TIMP = one("Percussion/Timpani/Timpani1_Hit_v3_rr1_Sum.wav")
C = 60

# ---------- efek buatan (bukan alat musik, jadi aman disintetis) ----------
def env_exp(n, k): return np.exp(-np.linspace(0, k, n))
def stereo(m, w=0.3):
    d = int(0.004 * SR); r = np.concatenate([np.zeros(d), m[:-d]]); return np.stack([m * (1 - w * 0.3), r * (1 - w * 0.3) + m * w * 0.3], 1).astype("float32")
def lp(x, f, o=2): return sosfilt(butter(o, f, "low", fs=SR, output="sos"), x, axis=0)
def bp(x, lo, hi): return sosfilt(butter(2, [lo, hi], "band", fs=SR, output="sos"), x, axis=0)
def sub_drop(dur=1.4, f0=70, f1=32):
    n = int(dur * SR); t = np.arange(n) / SR; f = f1 + (f0 - f1) * np.exp(-t * 4)
    ph = 2 * np.pi * np.cumsum(f) / SR; y = np.sin(ph) * env_exp(n, 4.5) * np.minimum(1, t / 0.004)
    return stereo(np.tanh(y * 1.6), 0)
def uplifter(dur):  # desis naik
    n = int(dur * SR); x = rng.standard_normal(n); out = np.zeros(n); seg = 2048
    for i in range(0, n, seg):
        u = i / n; lo = 300 + 6000 * u ** 2; y = bp(x[i:i + seg + 512], lo, min(18000, lo * 2.2))[:seg]; out[i:i + len(y)] = y[: n - i]
    out *= np.linspace(0, 1, n) ** 2.2; return stereo(out / (np.abs(out).max() + 1e-9), 0.6)
def whistle(dur=0.9, f0=900, f1=2600):  # siulan roket kembang api
    n = int(dur * SR); t = np.arange(n) / SR; f = f0 + (f1 - f0) * (t / dur) ** 0.7
    y = np.sin(2 * np.pi * np.cumsum(f) / SR) * (0.4 + 0.6 * t / dur) * np.minimum(1, (dur - t) / 0.03)
    y += 0.15 * bp(rng.standard_normal(n), 2000, 8000); return stereo(y * 0.5, 0.2)
def bang(big=1.0):  # ledakan: dentuman + desis yang meluruh
    n = int(2.2 * SR); noise = rng.standard_normal(n)
    y = lp(noise, 1800 * big) * env_exp(n, 7) * 1.2 + noise * env_exp(n, 30) * 0.4
    return stereo(y / (np.abs(y).max() + 1e-9), 0.5)
def crackle(dur=2.0, dens=90):  # percikan kembang api
    n = int(dur * SR); y = np.zeros(n)
    for _ in range(int(dur * dens)):
        i = int(rng.random() ** 0.8 * (n - 400)); k = rng.integers(40, 200); a = (1 - i / n) * (0.3 + rng.random() * 0.7)
        y[i:i + k] += rng.standard_normal(k) * env_exp(k, 6) * a
    y = sosfilt(butter(2, 2500, "high", fs=SR, output="sos"), y); return stereo(y / (np.abs(y).max() + 1e-9), 0.8)
def whoosh(dur=0.8):
    n = int(dur * SR); x = rng.standard_normal(n); u = np.linspace(0, 1, n); e = np.sin(np.pi * u) ** 2
    y = np.zeros(n); seg = 1024
    for i in range(0, n, seg):
        f = 400 + 3000 * np.sin(np.pi * i / n); yy = bp(x[i:i + seg + 256], f, f * 2)[:seg]; y[i:i + len(yy)] = yy[: n - i]
    y *= e; return stereo(y / (np.abs(y).max() + 1e-9), 0.7)
SUB = sub_drop(); SUBS = sub_drop(0.8, 90, 45)

def braam(mx, t, root, dur, g=1.0):  # brass rendah menggelegar (akar + kwint)
    for m, inst, gg in ((root - 24, tuba, 0.4), (root - 12, tbn, 0.35), (root - 5, tbn, 0.3), (root - 12, horn, 0.3), (root - 5, horn, 0.28), (root, horn, 0.22)):
        mx.add(inst.note(m, 1, dur, 0.6), t, gg * g, rng.uniform(-0.4, 0.4), 0.35)
def impact(mx, t, g=1.0, gong=True):
    mx.add(SUB, t, 0.9 * g, 0, 0.05)
    mx.add(BD[0], t, 0.8 * g, -0.1, 0.2); mx.add(BD[1], t + 0.004, 0.7 * g, 0.1, 0.2)
    mx.add(shift(TIMP, -5), t, 0.6 * g, 0, 0.25)
    mx.add(CRASH[0], t, 0.4 * g, -0.4, 0.4); mx.add(CRASH[1], t + 0.01, 0.4 * g, 0.4, 0.4)
    mx.add(bang(1.2), t, 0.35 * g, 0, 0.4)
    if gong: mx.add(cut(GONG, 0, 4.0, fade_out=2.0), t, 0.3 * g, 0, 0.5)
def firework(mx, t, pan=0.0, g=1.0, rocket=True):
    if rocket: mx.add(whistle(0.7, 800 + rng.random() * 400, 2200 + rng.random() * 800), t - 0.7, 0.12 * g, pan, 0.4)
    mx.add(bang(0.8), t, 0.35 * g, pan, 0.45); mx.add(BD[int(rng.random() * 2)], t, 0.35 * g, pan, 0.3)
    mx.add(crackle(1.8), t + 0.08, 0.16 * g, pan, 0.5)
def snare_build(mx, t0, dur, g=0.35):  # snare makin rapat: 1/4 → 1/8 → 1/16 → 1/32 (build-up)
    t, i = t0, 0
    while t < t0 + dur - 0.02:
        u = (t - t0) / dur; gap = 0.4 if u < 0.25 else 0.2 if u < 0.5 else 0.1 if u < 0.75 else 0.05
        mx.add(SN[i % 3], t, g * (0.35 + 0.65 * u), 0.1, 0.25); t += gap; i += 1
def arp(mx, t, ms, gap, g):
    for i, m in enumerate(ms): mx.add(glock.note(m, 1, 2.0, 0.8), t + i * gap, g, 0.5 * np.sin(i * 2.3), 0.4)
def party(mx, t0, dur, g=1.0):  # ketukan pesta: bass drum 4/4 + tamborin
    b = 0.25; j = 0
    while j * b < dur:
        t = t0 + j * b
        if j % 2 == 0: mx.add(BD[j % 4 // 2], t, 0.45 * g, 0, 0.2)
        mx.add(TAMB[j % 2], t + (b / 2 if j % 2 else 0), 0.2 * g, 0.45, 0.25)
        if j % 4 == 2: mx.add(SN[j % 3], t, 0.3 * g, 0.1, 0.25)
        j += 1

def opener(mx, t0=0.1):
    hit = t0 + 2.2
    snare_build(mx, t0, 2.2, 0.4); mx.add(uplifter(2.2), t0, 0.22, 0, 0.3); mx.add(cut(SUSC, 0, 1.42, fade_out=0.02), hit - 1.42, 0.35, 0, 0.35)
    impact(mx, hit, 1.0); braam(mx, hit, C, 2.2)
    for i, m in enumerate([C + 12, C + 16, C + 19, C + 24]): mx.add(trp.note(m if m <= 84 else m - 12, 1, 1.6, 0.6), hit, 0.24, -0.4 + i * 0.27, 0.4)
    arp(mx, hit + 0.05, [C + 24, C + 28, C + 31, C + 36, C + 40], 0.06, 0.13)
    firework(mx, hit + 1.2, -0.6, 0.9); firework(mx, hit + 1.55, 0.6, 0.9); mx.add(SLEIGH, hit, 0.3, 0.5, 0.3)

def showcase(mx, t0=0.1):  # tetap rame tapi singkat, supaya MC bisa langsung bicara
    mx.add(whoosh(0.7), t0, 0.35, 0, 0.3)
    h = t0 + 0.6
    mx.add(SUBS, h, 0.7, 0, 0.05); mx.add(BD[0], h, 0.6, 0, 0.2); mx.add(CRASH[0], h, 0.3, 0.3, 0.45)
    mx.add(SLEIGH, h, 0.3, -0.4, 0.3); arp(mx, h + 0.05, [C + 24, C + 31, C + 28, C + 36], 0.09, 0.12)
    firework(mx, h + 0.9, 0.5, 0.6)

def rise(mx, t0, dur):
    mx.k = 1.6
    end = t0 + dur
    # detak bass drum makin cepat (deg-degan) di paruh awal, lalu build-up snare + desis naik
    t, gap = t0, 0.55; half = t0 + dur * 0.5
    while t < half: mx.add(BD[int(t * 7) % 2], t, 0.3 + 0.2 * (t - t0) / dur, 0, 0.2); t += gap; gap = max(0.25, gap * 0.9)
    snare_build(mx, half, dur * 0.5 - 0.1, 0.4)
    mx.add(uplifter(dur - 0.1), t0, 0.25, 0, 0.3)
    braam(mx, t0 + dur * 0.35, C + 7, dur * 0.65 - 0.1, 0.5)
    mx.add(cut(SUSC, 0, 1.42, fade_out=0.02), end - 1.42, 0.3, 0, 0.35)
    mx.k = 1.0

STEPS = [C, C + 2, C + 4, C + 5, C + 7, C + 9, C + 11]
def step(mx, t0, k):
    mx.k = 1.4
    r = STEPS[min(k, len(STEPS)) - 1]
    mx.add(SUBS, t0, 0.6, 0, 0.05); mx.add(BD[k % 2], t0, 0.7, 0, 0.2); mx.add(SN[k % 3], t0, 0.4, 0.1, 0.25)
    mx.add(CRASH[k % 2], t0, 0.22, 0.4 * (1 if k % 2 else -1), 0.4)
    for i, m in enumerate([r + 12, r + 16 if r + 16 <= 84 else r + 4]): mx.add(trs.note(m, 1, 0.3, 0.12), t0, 0.25, -0.3 + 0.6 * i, 0.3)
    mx.add(tbn.note(r - 12, 1, 0.3, 0.12), t0, 0.25, 0, 0.3)
    mx.add(bang(0.7), t0, 0.18, 0.3 * (1 if k % 2 else -1), 0.4)
    mx.k = 1.0

def final(mx, t0):
    impact(mx, t0, 1.0); braam(mx, t0, C, 1.6)
    for i, m in enumerate([C + 12, C + 16, C + 19, C + 24]): mx.add(trp.note(m if m <= 84 else m - 12, 1, 1.3, 0.5), t0, 0.24, -0.4 + i * 0.27, 0.4)
    arp(mx, t0 + 0.05, [C + 24, C + 28, C + 31, C + 36], 0.06, 0.13); firework(mx, t0 + 0.9, 0.5, 0.8)

def fanfare(mx, t0=0.1, grand=False):
    # pickup: snare tr-r-r, desis naik pendek
    snare_build(mx, t0, 0.6, 0.4); mx.add(uplifter(0.6), t0, 0.2, 0, 0.3)
    h = t0 + 0.6
    impact(mx, h, 1.1); braam(mx, h, C, 1.0)
    b = 0.2
    seq = [(0, [C + 12, C + 16, C + 19], C), (b, [C + 12, C + 16, C + 19], C), (2 * b, [C + 17, C + 21, C + 24], C + 5), (4 * b, [C + 19, C + 23, C + 26], C + 7)]
    for i, (dt, ch, root) in enumerate(seq):
        for j, m in enumerate(ch): mx.add(trs.note(m if m <= 84 else m - 12, 1, 0.28, 0.1), h + dt, 0.3, -0.4 + 0.4 * j, 0.3)
        mx.add(tbn.note(root - 12, 1, 0.25, 0.1), h + dt, 0.3, 0, 0.3); mx.add(BD[i % 2], h + dt, 0.5, 0, 0.2)
    f = h + 6 * b; L = 3.6 if grand else 2.8
    impact(mx, f, 1.15); braam(mx, f, C, L)
    for i, m in enumerate([C + 12, C + 16, C + 19, C + 24]): mx.add(trp.note(m if m <= 84 else m - 12, 1, L, 0.8), f, 0.27, -0.45 + i * 0.3, 0.4)
    arp(mx, f + 0.05, [C + 24, C + 28, C + 31, C + 36, C + 40, C + 43], 0.07, 0.13); mx.add(SLEIGH, f, 0.35, 0.5, 0.3)
    party(mx, f + 0.25, L - 0.2, 0.9)
    n = 6 if grand else 4
    for i in range(n): firework(mx, f + 0.7 + i * (0.42 if grand else 0.5), (-1) ** i * (0.3 + 0.4 * rng.random()), 0.85)
    if grand:
        g2 = f + L
        impact(mx, g2, 1.0, gong=False)
        for i in range(3): firework(mx, g2 + 0.35 + i * 0.3, (-1) ** i * 0.6, 0.8, rocket=False)

ITEMS = []
def render(name, dur, fn):
    mx = Mix(dur); fn(mx); ITEMS.append((name, mx.render(verb=2.0)))
render("pembuka", 6.5, opener)
render("layar-hadiah", 4.0, showcase)
for tempo, ms in (("cepat", 4000), ("normal", 6000), ("dramatis", 8000)):
    render(f"undian-{tempo}", ms / 1000 + 0.3, lambda mx, d=ms / 1000: rise(mx, 0.05, d))
for k in range(1, 8): render(f"angka-{k}", 1.6, lambda mx, k=k: step(mx, 0.03, k))
render("angka-terakhir", 3.5, lambda mx: final(mx, 0.03))
render("pemenang", 7.0, lambda mx: fanfare(mx))
render("pemenang-grand", 9.0, lambda mx: fanfare(mx, grand=True))
def demo(mx):
    opener(mx, 0.1); showcase(mx, 6.2); rise(mx, 9.5, 6.0)
    step(mx, 15.5, 1); step(mx, 16.2, 2); final(mx, 16.9); fanfare(mx, 19.0)
render("0-contoh-urutan", 27.0, demo)
write_all(ITEMS, OUT)
print("ok")
