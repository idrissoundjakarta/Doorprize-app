"""Paket ELEGAN: orkestra gala (rekaman VSCO-2-CE, CC0). Kunci D mayor."""
import sys; sys.path.insert(0, "."); from lib import *
OUT = sys.argv[1]; os.makedirs(OUT, exist_ok=True)
trp = Inst("Brass/Trumpet/sus/*.wav"); trs = Inst("Brass/Trumpet/stac/*.wav"); horn = Inst("Brass/F Horn/sus/*.wav")
tbn = Inst("Brass/Tenor Trombone/sus/*.wav"); tuba = Inst("Brass/Tuba/sus/*.wav")
vla = Inst("Strings/Viola Section/susvib/*.wav"); vc = Inst("Strings/Cello Section/susvib/*.wav")
vln = Inst("Strings/Solo Violin/Arco Vib/*.wav", vel_re=r"_(f)\\.", offset=0)
vtrem = Inst("Strings/Violin Section/Trem/*.wav"); ctrem = Inst("Strings/Cello Section/trem/*.wav")
pizz = Inst("Strings/Violin Section/Pizz/*.wav"); harp = Inst("Strings/Harp/*.wav", offset=0); glock = Inst("Percussion/Glock/*.wav")
D = 62; MAJ = [0, 2, 4, 5, 7, 9, 11]
def inscale(m, root=D): return ((m - root) % 12) in MAJ
TIMP_LO = one("Percussion/Timpani/Timpani1_Hit_v3_rr1_Sum.wav")   # ~F#2
TIMP_HI = one("Percussion/Timpani/Timpani5_Hit_v4_rr1_Sum.wav")   # ~G3
def timp(mx, t, target, g=0.6, dur=3.0):  # target midi; sampel dinaikkan/diturunkan ke nada itu
    src, base = (TIMP_LO, 41.5) if target < 48 else (TIMP_HI, 55.1)
    mx.add(cut(shift(src, target - base), 0, dur, fade_out=1.2), t, g, wet=0.25)
ROLL = one("Percussion/Timpani/Rolls/Timpani3_Roll_v5_rr1_Sum.wav")  # ~49
def timp_roll(mx, t, dur, target=45, g=0.5, lo=0.05):
    mx.add(cresc(cut(shift(ROLL, target - 49.3), 1.0, dur, fade_in=0.05, fade_out=0.06), lo), t, g, wet=0.25)
CRASH = one("Percussion/cymbal-crash1_ff_rr1.wav"); CRASH_MF = one("Percussion/cymbal-crash1_mf_rr1.wav")
SUSC = one("Percussion/susCymb1-cresc-Short_v1.wav")  # puncak di 1,42 dtk
def swell(mx, hit, g=0.35):  # simbal gesek naik, puncak tepat saat "hit"
    mx.add(cut(SUSC, 0, 1.42, fade_out=0.02), hit - 1.42, g, wet=0.4)
BELLTREE = one("Percussion/BellTree_Stroke1_v1_Sum.wav"); TRI = one("Percussion/Triangle3-Hit_v1_rr1_Sum.wav")
def chord(mx, inst, ms, t, dur, g, vel=1.0, spread=0.5, wet=0.35, fade=0.4):
    for i, m in enumerate(ms):
        pan = (i / max(1, len(ms) - 1) - 0.5) * 2 * spread
        mx.add(inst.note(m, vel, dur, fade), t, g, pan, wet)
def gliss(mx, t, lo, hi, span, g, wet=0.45):
    ns = [m for m in range(lo, hi + 1) if inscale(m)]
    for i, m in enumerate(ns): mx.add(harp.note(m, 1, 2.0, 0.8), t + span * i / len(ns), g * (0.75 + 0.25 * i / len(ns)), -0.6 + 1.2 * i / len(ns), wet)
def arp(mx, t, ms, gap, g):
    for i, m in enumerate(ms): mx.add(glock.note(m, 1, 2.5, 1.0), t + i * gap, g * (1 - i * 0.06), 0.5 * np.sin(i * 2.3), 0.5)

def tutti(mx, t, dur, g=1.0, top=True):
    """Akor D mayor orkestra penuh."""
    chord(mx, trp, [D + 12, D + 16, D + 19] if top else [D, D + 4, D + 7], t, dur, 0.33 * g, 1)
    chord(mx, horn, [D - 3, D, D + 4], t, dur, 0.3 * g, 0.9)
    chord(mx, tbn, [D - 12, D - 5], t, dur, 0.3 * g, 0.9)
    mx.add(tuba.note(D - 24, 0.9, dur, 0.5), t, 0.35 * g)
    chord(mx, vla, [D - 5, D, D + 4, D + 7], t, dur + 0.3, 0.18 * g, 1, wet=0.45, fade=0.9)
    chord(mx, vc, [D - 24, D - 12], t, dur + 0.3, 0.22 * g, 1, wet=0.45, fade=0.9)

def opener(mx, t0=0.1):
    hit = t0 + 1.9
    timp_roll(mx, t0, 1.9, 45, 0.55)
    swell(mx, hit, 0.4)
    chord(mx, vtrem, [D + 7, D + 11, D + 14], t0 + 0.3, 1.6, 0.06, 0.6, wet=0.5)  # A mayor (dominan) gemetar
    mx.add(cresc(ctrem.note(D - 17, 0.8, 1.6, 0.05), 0.15), t0 + 0.3, 0.25, wet=0.4)
    timp(mx, hit, 38, 0.8); mx.add(CRASH, hit, 0.32, wet=0.45)
    tutti(mx, hit, 2.0)
    gliss(mx, hit + 0.04, D, D + 24, 0.7, 0.14)
    arp(mx, hit + 0.12, [D + 24, D + 28, D + 31, D + 36], 0.09, 0.12)
    mx.add(BELLTREE, hit + 0.3, 0.18, wet=0.5)

def showcase(mx, t0=0.1):
    """Kilau lembut layar hadiah: harpa naik + glockenspiel + bell tree, alas biola pelan."""
    mx.k = 3.2
    gliss(mx, t0, D + 12, D + 31, 1.0, 0.1)
    chord(mx, vla, [D - 5, D + 4], t0 + 0.1, 2.4, 0.06, 0, wet=0.6, fade=1.2)
    chord(mx, vc, [D - 12], t0 + 0.1, 2.4, 0.07, 0, wet=0.6, fade=1.2)
    mx.add(BELLTREE, t0 + 0.85, 0.12, 0.3, 0.6)
    arp(mx, t0 + 1.05, [D + 24, D + 31, D + 28, D + 36], 0.16, 0.07)
    mx.add(TRI, t0 + 1.6, 0.05, -0.3, 0.6)
    mx.k = 1.0

def rise(mx, t0, dur):
    """Ketegangan undian (berhenti tepat di akhir, disusul angka/pemenang)."""
    end = t0 + dur
    mx.k = 3.0
    timp_roll(mx, t0, dur - 0.05, 45, 0.5, 0.04)
    mx.add(cresc(vtrem.note(D + 7, 0.9, dur - 0.1, 0.05), 0.04, 1.6), t0, 0.09, -0.3, 0.45)
    mx.add(cresc(vtrem.note(D + 11, 0.9, dur - 0.1, 0.05), 0.04, 1.6), t0, 0.08, 0.3, 0.45)
    mx.add(cresc(ctrem.note(D - 17, 0.9, dur - 0.1, 0.05), 0.05, 1.6), t0, 0.22, 0, 0.4)
    # biola menaik setengah jalan: E5 → G5 → A5 (makin tegang)
    third = (dur - 0.1) / 3
    for i, m in enumerate([D + 14, D + 17, D + 19]):
        mx.add(cresc(vtrem.note(m, 0.9, third + 0.05, 0.08), 0.3 + i * 0.2, 1.0), t0 + i * third, 0.05 + i * 0.03, 0, 0.45)
    swell(mx, end, 0.3)
    mx.k = 1.0

STEPS = [D, D + 2, D + 4, D + 5, D + 7, D + 9, D + 11]  # tangga naik, langkah terakhir (final) pulang ke D tinggi
def step(mx, t0, k):
    r = STEPS[min(k, len(STEPS)) - 1]
    mx.k = 1.6
    mx.add(pizz.note(r, 1, 1.0, 0.4), t0, 0.35, -0.2, 0.4)
    mx.add(pizz.note(r + 7 if r + 7 <= 86 else r - 5, 1, 1.0, 0.4), t0, 0.25, 0.2, 0.4)
    chord(mx, trs, [r, r + 7] if r + 7 <= 84 else [r - 5, r], t0, 0.5, 0.25, 0.8, wet=0.4)
    mx.add(glock.note(r + 24 if r + 24 <= 108 else r + 12, 1, 1.5, 0.8), t0 + 0.01, 0.12, 0.3, 0.5)
    timp(mx, t0, 45 if k % 2 else 38, 0.45, 1.2)
    mx.k = 1.0

def final(mx, t0):
    timp(mx, t0, 38, 0.9); mx.add(CRASH, t0, 0.3, wet=0.45)
    tutti(mx, t0, 1.4, 0.95)
    gliss(mx, t0 + 0.03, D + 12, D + 36, 0.55, 0.12)
    arp(mx, t0 + 0.08, [D + 24, D + 28, D + 31, D + 36], 0.07, 0.1)

def fanfare(mx, t0=0.1, grand=False):
    A = D + 7
    for dt in (0, 0.14, 0.28):  # ta-ta-ta
        chord(mx, trs, [A + 12, A + 16] , t0 + dt, 0.2, 0.3, 1, wet=0.35)
        chord(mx, horn, [A - 12 + 7, A], t0 + dt, 0.12, 0.18, 0.8, fade=0.08)
    timp(mx, t0 + 0.28, 45, 0.4, 0.6)
    h = t0 + 0.44  # TAAA
    timp(mx, h, 38, 1.0); mx.add(CRASH, h, 0.35, wet=0.45)
    tutti(mx, h, 0.9)
    gliss(mx, h + 0.03, D, D + 24, 0.5, 0.12)
    arp(mx, h + 0.06, [D + 24, D + 28, D + 31, D + 36], 0.07, 0.1)
    # IV – V – I
    p = h + 1.0
    G = D + 5
    chord(mx, trp, [G + 12, G + 16, G + 19 if G + 19 <= 84 else G + 7], p, 0.35, 0.3, 1); chord(mx, horn, [G - 5, G, G + 4], p, 0.35, 0.25, 0.9)
    chord(mx, tbn, [G - 12, G - 5], p, 0.35, 0.25, 0.9); mx.add(tuba.note(G - 24, 0.9, 0.35, 0.2), p, 0.3); timp(mx, p, 43, 0.5, 0.7)
    p2 = p + 0.42; Am = D + 7
    chord(mx, trp, [Am + 4, Am + 7, Am + 12], p2, 0.35, 0.3, 1); chord(mx, horn, [Am - 5, Am, Am + 4], p2, 0.35, 0.25, 0.9)
    chord(mx, tbn, [Am - 12, Am - 5], p2, 0.35, 0.25, 0.9); mx.add(tuba.note(Am - 24, 0.9, 0.35, 0.2), p2, 0.3); timp(mx, p2, 45, 0.55, 0.7)
    f = p2 + 0.44
    L = 3.0 if grand else 2.4
    timp(mx, f, 38, 1.0); mx.add(CRASH, f, 0.38, wet=0.5)
    timp_roll(mx, f + 0.15, L - 0.4, 38, 0.3, 0.6)
    tutti(mx, f, L, 1.05)
    mx.add(vln.note(D + 31 if D + 31 <= 96 else D + 19, 1, L, 0.8), f, 0.12, 0.2, 0.5)
    gliss(mx, f + 0.03, D + 12, D + 36, 0.7, 0.12)
    arp(mx, f + 0.15, [D + 24, D + 28, D + 31, D + 36, D + 40, D + 43], 0.08, 0.1)
    mx.add(BELLTREE, f + 0.4, 0.2, 0.3, 0.5)
    if grand:
        mx.add(CRASH_MF, f + 1.6, 0.25, -0.4, 0.5); timp(mx, f + L - 0.05, 38, 1.0, 2.5); mx.add(CRASH, f + L - 0.05, 0.3, 0.3, 0.5)
        arp(mx, f + 1.7, [D + 36, D + 40, D + 43, D + 46], 0.09, 0.08)

ITEMS = []
def render(name, dur, fn, gain=1.0):
    mx = Mix(dur); fn(mx); ITEMS.append((name, mx.render() * gain))

render("pembuka", 6.0, opener)
render("layar-hadiah", 4.5, showcase)
for tempo, ms in (("cepat", 4000), ("normal", 6000), ("dramatis", 8000)):
    render(f"undian-{tempo}", ms / 1000 + 0.3, lambda mx, d=ms / 1000: rise(mx, 0.05, d))
for k in range(1, 8): render(f"angka-{k}", 1.6, lambda mx, k=k: step(mx, 0.03, k))
render("angka-terakhir", 3.2, lambda mx: final(mx, 0.03))
render("pemenang", 6.5, lambda mx: fanfare(mx))
render("pemenang-grand", 8.0, lambda mx: fanfare(mx, grand=True))
# contoh urutan satu undian (untuk didengar)
def demo(mx):
    # (di demo, cue dipanggil langsung; penguatan undian/angka diatur di dalam fungsinya)
    opener(mx, 0.1); showcase(mx, 5.0); rise(mx, 9.0, 6.0)
    step(mx, 15.0, 1); step(mx, 15.7, 2); final(mx, 16.4); fanfare(mx, 18.0)
render("0-contoh-urutan", 25.5, demo)
write_all(ITEMS, OUT)
print("ok")
