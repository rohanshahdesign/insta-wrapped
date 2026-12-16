"""Punchy beat for reel2: kicks land on every card cut (0.68 s ≈ 88 BPM), riser into the first cut."""
import math, wave, os, sys
import numpy as np
SR = 48000; DUR = float(sys.argv[1]) if len(sys.argv) > 1 else 11.66
HOOK, STEP = 0.35, 0.5
rng = np.random.default_rng(11); N = int(DUR * SR); out = np.zeros(N)
def add(sig, t0, g=1.0):
    o = int(t0 * SR)
    if o >= N or o < 0: return
    n = min(len(sig), N - o); out[o:o + n] += sig[:n] * g
def tt(d): return np.arange(int(d * SR)) / SR
def kick():
    t = tt(0.45); f = 45 + 110 * np.exp(-t / 0.03)
    return np.sin(2 * math.pi * np.cumsum(f) / SR) * np.exp(-t / 0.16) + 0.3 * rng.standard_normal(len(t)) * np.exp(-t / 0.004)
def clap():
    t = tt(0.25); n = rng.standard_normal(len(t))
    bp = np.diff(n, prepend=0); e = np.zeros(len(t))
    for d in (0, 0.012, 0.024): e += np.exp(-np.maximum(0, t - d) / 0.06) * (t >= d)
    return bp * e * 0.5
def hat(open_=False):
    t = tt(0.2 if open_ else 0.05); n = np.diff(rng.standard_normal(len(t)), prepend=0)
    return n * np.exp(-t / (0.06 if open_ else 0.012))
def bass(m, d):
    f = 440 * 2 ** ((m - 69) / 12); t = tt(d)
    return (np.tanh(2.2 * np.sin(2 * math.pi * f * t)) * 0.8) * np.minimum(1, t / 0.01) * np.exp(-t / (d * 0.8))
def riser(d):
    t = tt(d); p = t / d; n = rng.standard_normal(len(t))
    sweep = np.sin(2 * math.pi * np.cumsum(200 + 1800 * p ** 2) / SR)
    return (n * 0.25 + sweep * 0.35) * p ** 2.2
def chord_stab(notes, d=0.5):
    t = tt(d); s = sum(np.sin(2 * math.pi * 440 * 2 ** ((m - 69) / 12) * t) for m in notes)
    return s / len(notes) * np.exp(-t / 0.18) * np.minimum(1, t / 0.005)

# hook: low drone + riser into the first cut
t = tt(HOOK); add(np.sin(2 * math.pi * 55 * t) * np.minimum(1, t / 0.3) * 0.25, 0)
add(riser(HOOK - 0.05), 0.05, 0.6)
# groove from the first cut
prog = [[57, 60, 64], [55, 59, 62], [53, 57, 60], [55, 59, 62]]
bl = [45, 43, 41, 43]
b = 0; tb = HOOK
BREAK = (24.0, 27.9)
while tb < DUR - 0.05:
    if BREAK[0] <= tb < BREAK[1]:
        if b % 4 == 0: add(bass(bl[(b // 2) % 4], STEP * 4), tb, 0.25)
        b += 1; tb += STEP; continue
    add(kick(), tb, 0.9)
    if b % 2 == 1: add(clap(), tb, 0.55)
    add(hat(), tb + STEP / 2, 0.22); add(hat(), tb + STEP / 4, 0.1); add(hat(), tb + 3 * STEP / 4, 0.1)
    if b % 4 == 3: add(hat(True), tb + STEP / 2, 0.15)
    bar = (b // 2) % 4
    if b % 2 == 0:
        add(bass(bl[bar], STEP * 2), tb, 0.35)
        add(chord_stab([n + 12 for n in prog[bar]]), tb, 0.18)
    b += 1; tb += STEP
# impact on the first cut
add(kick(), HOOK, 0.6)
out = np.tanh(out * 1.1); out /= np.max(np.abs(out)); out *= 0.85
# soft fade at the very end so the loop seam is clean
fade = int(0.08 * SR); out[-fade:] *= np.linspace(1, 0, fade)
pcm = (out * 32767).astype(np.int16)
with wave.open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "beat4.wav"), "wb") as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
print("ok")
