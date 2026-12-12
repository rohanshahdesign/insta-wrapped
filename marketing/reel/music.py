"""A soft lo-fi bed for the reel: warm pad, Rhodes-like arpeggio, gentle kick and hat. 80 BPM."""
import math, wave, os
import numpy as np

SR = 48000
DUR = 29.6
BPM = 80
beat = 60 / BPM
rng = np.random.default_rng(3)
N = int(DUR * SR)
out = np.zeros((N, 2))

def midi(n): return 440 * 2 ** ((n - 69) / 12)

# Fmaj7, Em7, Dm7, Cmaj7 (+ add9 colour), one bar (4 beats) each
CHORDS = [[53, 57, 60, 64, 67], [52, 55, 59, 62, 66], [50, 53, 57, 60, 64], [48, 52, 55, 59, 62]]
BASS = [41, 40, 38, 36]
bar = 4 * beat

def add(sig, start, pan=0.0, gain=1.0):
    o = int(start * SR)
    if o >= N: return
    n = min(len(sig), N - o)
    l, r = math.cos((pan + 1) * math.pi / 4), math.sin((pan + 1) * math.pi / 4)
    out[o:o + n, 0] += sig[:n] * l * gain
    out[o:o + n, 1] += sig[:n] * r * gain

def ar(n, a, rel):
    t = np.arange(n) / SR; d = n / SR
    return np.minimum(1, t / a) * np.minimum(1, np.maximum(0, d - t) / rel)

i = 0
t0 = 0.0
while t0 < DUR:
    ch = CHORDS[i % 4]
    n = int((bar + 0.6) * SR); t = np.arange(n) / SR
    # pad: detuned sines with slow swell
    pad = np.zeros(n)
    for k, m in enumerate(ch):
        f = midi(m)
        for det in (-0.12, 0.12):
            pad += np.sin(2 * math.pi * f * (1 + det / 100) * t + k) * (0.9 if k else 1)
            pad += 0.18 * np.sin(2 * math.pi * 2 * f * t)
    pad *= ar(n, 0.9, 0.9) * (1 + 0.15 * np.sin(2 * math.pi * 0.25 * t))
    add(pad / 12, t0, 0, 0.55)
    # bass
    fb = midi(BASS[i % 4]); bn = int(bar * SR); tb = np.arange(bn) / SR
    bass = (np.sin(2 * math.pi * fb * tb) + 0.25 * np.sin(4 * math.pi * fb * tb)) * ar(bn, 0.02, 0.4)
    add(bass, t0, 0, 0.22)
    # arpeggio (eighths), soft electric-piano tone
    order = [0, 2, 3, 4, 3, 2, 1, 2]
    for s in range(8):
        m = ch[order[s]] + 12
        f = midi(m); pn = int(1.2 * SR); tp = np.arange(pn) / SR
        tone = (np.sin(2 * math.pi * f * tp) + 0.35 * np.sin(4 * math.pi * f * tp) * np.exp(-tp / 0.08)) * np.exp(-tp / 0.45)
        tone *= np.minimum(1, tp / 0.004)
        swing = 0.04 if s % 2 else 0
        add(tone, t0 + s * beat / 2 + swing, 0.35 if s % 2 else -0.35, 0.10 * (0.8 + 0.2 * rng.random()))
    # drums: kick on 1 & 3, hat on the off-beats (start after the intro)
    if t0 >= bar * 0.99:
        for b in (0, 2):
            kn = int(0.4 * SR); tk = np.arange(kn) / SR
            f = 48 + 70 * np.exp(-tk / 0.035)
            kick = np.sin(2 * math.pi * np.cumsum(f) / SR) * np.exp(-tk / 0.12)
            add(kick, t0 + b * beat, 0, 0.35)
        for b in range(4):
            hn = int(0.06 * SR); noise = rng.standard_normal(hn)
            hat = np.diff(noise, prepend=0) * np.exp(-np.arange(hn) / SR / 0.012)
            add(hat, t0 + b * beat + beat / 2 + 0.03, 0.2, 0.045)
    i += 1; t0 += bar

# vinyl crackle
cr = np.zeros(N); idx = rng.integers(0, N, 900); cr[idx] = rng.standard_normal(900) * 0.5
out[:, 0] += cr * 0.04; out[:, 1] += np.roll(cr, 37) * 0.04
# gentle low-pass (one pole) for warmth
a = math.exp(-2 * math.pi * 5500 / SR)
for c in range(2):
    y = np.zeros(N); prev = 0.0
    x = out[:, c]
    # vectorised enough via cumulative loop in chunks
    for j in range(N):
        prev = (1 - a) * x[j] + a * prev; y[j] = prev
    out[:, c] = y
# fades
t = np.arange(N) / SR
out *= np.minimum(1, t / 1.2)[:, None] * np.minimum(1, (DUR - t) / 2.5)[:, None]
out = np.tanh(out * 1.2); out /= np.max(np.abs(out)); out *= 0.8
pcm = (out * 32767).astype(np.int16)
with wave.open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "music.wav"), "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
print("music ok")
