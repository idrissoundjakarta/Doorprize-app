"""Paket MERIAH: marching band pesta (rekaman VSCO-2-CE, CC0). Kunci C mayor, tempo cepat."""
import sys, glob; sys.path.insert(0, "."); from lib import *
OUT = sys.argv[1]; os.makedirs(OUT, exist_ok=True)
trs = Inst("Brass/Trumpet/stac/*.wav"); trp = Inst("Brass/Trumpet/sus/*.wav"); tbn = Inst("Brass/Tenor Trombone/sus/*.wav")
tuba = Inst("Brass/Tuba/sus/*.wav"); horn = Inst("Brass/F Horn/sus/*.wav")
glock = Inst("Percussion/Glock/*.wav"); pizz = Inst("Strings/Violin Section/Pizz/*.wav")
P = "Percussion/"
def pick(pat, i=0):
    fs = sorted(glob.glob(ROOT + "/" + P + pat)); return one(P + os.path.basename(fs[i % len(fs)]))
BD = [pick("BDrumNewhit_v7_rr*.wav", i) for i in range(2)]; BD_S = pick("BDrumNewhit_v4_rr1*.wav")
SN = [pick("Snare2-HitNS_v*_rr*.wav", -1 - i) for i in range(3)]
SNROLL = pick("Snare2-rollNS_v5_rr1*.wav")
TAMB = [pick("Tamb1-Hit_v*_rr*.wav", -1 - i) for i in range(2)]; TSHAKE = pick("Tamb1-Shake_v1_rr1*.wav"); TROLL = pick("Tamb1-Roll_v3_rr1*.wav")
SLEIGH = pick("Sleighbells_Hit_v1_rr1*.wav"); CRASH = one(P + "cymbal-crash1_ff_rr1.wav"); CRASH2 = one(P + "cymbal-crash1_ff_rr2.wav")
SUSC = one(P + "susCymb1-cresc-Short_v1.wav"); TRI = one(P + "Triangle3-Hit_v1_rr1_Sum.wav"); BELLTREE = one(P + "BellTree_Stroke2_v1_Sum.wav")
C = 60
def swell(mx, hit, g=0.35): mx.add(cut(SUSC, 0, 1.42, fade_out=0.02), hit - 1.42, g, wet=0.35)
def sroll(mx, t, dur, g=0.4, lo=0.06):
    mx.add(cresc(cut(SNROLL, 0.3, dur, fade_in=0.03, fade_out=0.04), lo, 1.8), t, g, wet=0.2)
def stab(mx, ms, t, g=0.3, dur=0.3, vel=1):
    for i, m in enumerate(ms): mx.add(trs.note(m, vel, dur, 0.12), t, g, (i / max(1, len(ms) - 1) - 0.5) * 0.8, 0.3)
def low(mx, root, t, dur, g=0.3):
    mx.add(tbn.note(root - 12, 1, dur, 0.15), t, g, -0.2, 0.3); mx.add(tuba.note(root - 24, 1, dur, 0.15), t, g, 0.1, 0.25)
def boom(mx, t, g=0.7, i=0): mx.add(BD[i % 2], t, g, 0, 0.2)
def snare(mx, t, g=0.35, i=0): mx.add(SN[i % 3], t, g, 0.1, 0.25)
def crash(mx, t, g=0.35, i=0, pan=0): mx.add([CRASH, CRASH2][i % 2], t, g, pan, 0.35)
def tamb(mx, t, g=0.25, i=0): mx.add(TAMB[i % 2], t, g, 0.45, 0.25)
def arp(mx, t, ms, gap, g):
    for i, m in enumerate(ms): mx.add(glock.note(m, 1, 2.0, 0.8), t + i * gap, g, 0.5 * np.sin(i * 2.3), 0.4)

def opener(mx, t0=0.1):
    hit = t0 + 1.8
    sroll(mx, t0, 1.8, 0.45); swell(mx, hit, 0.35); mx.add(cresc(cut(TROLL, 0.2, 1.8, 0.05, 0.05), 0.05), t0, 0.25, 0.4, 0.2)
    # "ta-DAAA!"
    stab(mx, [C + 7, C + 11, C + 14], hit - 0.16, 0.26, 0.12); low(mx, C - 5, hit - 0.16, 0.12, 0.22)
    boom(mx, hit, 0.85); crash(mx, hit, 0.4); snare(mx, hit, 0.4)
    for i, m in enumerate([C, C + 4, C + 7, C + 12]): mx.add(trp.note(m + 12 if m + 12 <= 84 else m, 1, 1.4, 0.5), hit, 0.24, -0.4 + i * 0.27, 0.35)
    for i, m in enumerate([C - 5, C, C + 4]): mx.add(horn.note(m, 1, 1.4, 0.5), hit, 0.2, -0.3 + i * 0.3, 0.35)
    low(mx, C, hit, 1.4, 0.3)
    mx.add(SLEIGH, hit, 0.3, 0.5, 0.3); mx.add(TSHAKE, hit + 0.05, 0.25, -0.5, 0.3)
    arp(mx, hit + 0.05, [C + 24, C + 28, C + 31, C + 36, C + 40], 0.06, 0.12)
    # ekor: dua hentakan penutup
    for j, dt in enumerate((1.05, 1.3)): boom(mx, hit + dt, 0.5, j); snare(mx, hit + dt, 0.3, j); tamb(mx, hit + dt, 0.25, j)
    stab(mx, [C + 12, C + 16, C + 19], hit + 1.3, 0.24, 0.5)

def showcase(mx, t0=0.1):
    mx.k = 2.2
    mx.add(SLEIGH, t0, 0.25, 0.4, 0.35); mx.add(BELLTREE, t0 + 0.1, 0.12, -0.3, 0.5)
    for i, m in enumerate([C + 12, C + 16, C + 19, C + 24, C + 19, C + 24]):  # pizz memantul ceria
        mx.add(pizz.note(m, 1, 0.6, 0.3), t0 + 0.2 + i * 0.13, 0.22, -0.4 + i * 0.15, 0.35)
    arp(mx, t0 + 1.0, [C + 24, C + 28, C + 31, C + 36], 0.11, 0.1)
    mx.add(TRI, t0 + 1.5, 0.08, 0.3, 0.5)
    mx.k = 1.0

def rise(mx, t0, dur):
    mx.k = 2.0
    end = t0 + dur
    sroll(mx, t0, dur - 0.05, 0.45, 0.04)
    mx.add(cresc(cut(TROLL, 0.2, dur - 0.1, 0.05, 0.05), 0.05), t0, 0.2, 0.4, 0.2)
    # detak bass drum yang makin cepat (deg-deg-an)
    t, gap = t0, 0.6
    while t < end - 0.25:
        boom(mx, t, 0.25 + 0.35 * (t - t0) / dur, int(t * 10)); t += gap; gap = max(0.18, gap * 0.9)
    # terompet bertahan di nada dominan, makin keras
    for i, m in enumerate([C + 7, C + 11, C + 14]): mx.add(cresc(trp.note(m, 1, dur * 0.55, 0.05), 0.05, 1.4), t0 + dur * 0.4, 0.12, -0.3 + i * 0.3, 0.3)
    swell(mx, end, 0.3)
    mx.k = 1.0

STEPS = [C, C + 2, C + 4, C + 5, C + 7, C + 9, C + 11]
def step(mx, t0, k):
    mx.k = 1.5
    r = STEPS[min(k, len(STEPS)) - 1]
    boom(mx, t0, 0.55, k); snare(mx, t0, 0.4, k); tamb(mx, t0 + 0.005, 0.22, k)
    stab(mx, [r + 12, r + 16 if r + 16 <= 84 else r + 4], t0, 0.25, 0.25); low(mx, r, t0, 0.25, 0.2)
    mx.add(glock.note(r + 24 if r + 24 <= 108 else r + 12, 1, 1.2, 0.6), t0 + 0.01, 0.1, 0.3, 0.4)
    mx.k = 1.0

def final(mx, t0):
    boom(mx, t0, 0.85); crash(mx, t0, 0.4); snare(mx, t0, 0.4)
    for i, m in enumerate([C + 12, C + 16, C + 19, C + 24]): mx.add(trp.note(m if m <= 84 else m - 12, 1, 1.2, 0.5), t0, 0.24, -0.4 + i * 0.27, 0.35)
    low(mx, C, t0, 1.2, 0.3); mx.add(SLEIGH, t0, 0.3, 0.5, 0.3)
    arp(mx, t0 + 0.04, [C + 24, C + 28, C + 31, C + 36], 0.06, 0.12)

def fanfare(mx, t0=0.1, grand=False):
    b = 0.2  # ketukan (150 bpm, setengah ketuk = 0,2 dtk)
    # pickup snare: tr-r-r ta ta
    sroll(mx, t0, 0.5, 0.35, 0.3)
    snare(mx, t0 + 0.5, 0.4, 0); snare(mx, t0 + 0.5 + b, 0.4, 1)
    h = t0 + 0.5 + 2 * b
    # frasa: C C | F | G | C~~~ (terompet staccato cerah + bass drum + simbal)
    seq = [(0, [C + 12, C + 16, C + 19], C, 1), (b, [C + 12, C + 16, C + 19], C, 1), (2 * b, [C + 17, C + 21, C + 24], C + 5, 2),
           (4 * b, [C + 19, C + 23, C + 26], C + 7, 2)]
    for i, (dt, ch, root, n) in enumerate(seq):
        stab(mx, [m if m <= 84 else m - 12 for m in ch], h + dt, 0.3, 0.18 * n + 0.1); low(mx, root, h + dt, 0.18 * n, 0.25)
        boom(mx, h + dt, 0.6, i); snare(mx, h + dt, 0.35, i); tamb(mx, h + dt, 0.25, i)
    crash(mx, h, 0.4, 0, -0.3)
    f = h + 6 * b
    L = 3.0 if grand else 2.4
    boom(mx, f, 0.9); crash(mx, f, 0.42, 1, 0.3); snare(mx, f, 0.45)
    for i, m in enumerate([C + 12, C + 16, C + 19, C + 24]): mx.add(trp.note(m if m <= 84 else m - 12, 1, L, 0.8), f, 0.26, -0.45 + i * 0.3, 0.38)
    for i, m in enumerate([C - 5, C, C + 4, C + 7]): mx.add(horn.note(m, 1, L, 0.8), f, 0.2, -0.3 + i * 0.2, 0.38)
    low(mx, C, f, L, 0.32)
    mx.add(SLEIGH, f, 0.35, 0.5, 0.3); mx.add(TSHAKE, f + 0.05, 0.3, -0.5, 0.3); mx.add(BELLTREE, f + 0.3, 0.18, 0.2, 0.5)
    arp(mx, f + 0.05, [C + 24, C + 28, C + 31, C + 36, C + 40, C + 43], 0.07, 0.12)
    # pesta berlanjut: ketukan tamborin + snare ringan di bawah akor panjang
    for j in range(int((L - 0.3) / b)):
        t = f + b * (j + 1)
        tamb(mx, t, 0.16 if j % 2 else 0.22, j)
        if j % 2 == 1: snare(mx, t, 0.16, j)
    boom(mx, f + L - 0.1, 0.8, 1); crash(mx, f + L - 0.1, 0.38, 0); snare(mx, f + L - 0.1, 0.4)
    stab(mx, [C + 12, C + 16, C + 19, C + 24 if C + 24 <= 84 else C + 7], f + L - 0.1, 0.32, 0.6)
    if grand:
        g2 = f + L + 0.3
        sroll(mx, f + L + 0.05, 0.3, 0.35, 0.4); boom(mx, g2, 0.9); crash(mx, g2, 0.45, 1); snare(mx, g2, 0.45)
        stab(mx, [C + 12, C + 16, C + 19], g2, 0.32, 0.9); low(mx, C, g2, 0.9, 0.3)
        arp(mx, g2 + 0.05, [C + 36, C + 40, C + 43, C + 48], 0.07, 0.1); mx.add(SLEIGH, g2, 0.35, -0.5, 0.3)

ITEMS = []
def render(name, dur, fn):
    mx = Mix(dur); fn(mx); ITEMS.append((name, mx.render(verb=1.8)))
render("pembuka", 4.8, opener)
render("layar-hadiah", 3.6, showcase)
for tempo, ms in (("cepat", 4000), ("normal", 6000), ("dramatis", 8000)):
    render(f"undian-{tempo}", ms / 1000 + 0.3, lambda mx, d=ms / 1000: rise(mx, 0.05, d))
for k in range(1, 8): render(f"angka-{k}", 1.4, lambda mx, k=k: step(mx, 0.03, k))
render("angka-terakhir", 2.8, lambda mx: final(mx, 0.03))
render("pemenang", 6.5, lambda mx: fanfare(mx))
render("pemenang-grand", 8.0, lambda mx: fanfare(mx, grand=True))
def demo(mx):
    opener(mx, 0.1); showcase(mx, 4.6); rise(mx, 8.0, 6.0)
    step(mx, 14.0, 1); step(mx, 14.7, 2); final(mx, 15.4); fanfare(mx, 17.0)
render("0-contoh-urutan", 24.5, demo)
write_all(ITEMS, OUT)
print("ok")
