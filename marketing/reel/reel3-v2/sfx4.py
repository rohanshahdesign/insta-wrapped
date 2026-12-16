"""Synthesize the reel's sound effects and lay them on the reel's timeline.

Writes sfx/*.wav (each effect on its own) and sfx_track.wav (the full 24.5 s mix).
"""
import math
import os
import wave

import numpy as np

SR = 48000
rng = np.random.default_rng(7)
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "sfx")
os.makedirs(OUT, exist_ok=True)


def t_axis(d):
    return np.arange(int(d * SR)) / SR


def biquad_bp(x, f, q):
    """Band-pass with a (possibly time-varying) centre frequency array f."""
    y = np.zeros_like(x)
    x1 = x2 = y1 = y2 = 0.0
    fs = np.broadcast_to(f, x.shape)
    for i in range(len(x)):
        w = 2 * math.pi * fs[i] / SR
        a = math.sin(w) / (2 * q)
        b0, b2 = a, -a
        a0, a1, a2 = 1 + a, -2 * math.cos(w), 1 - a
        yi = (b0 * x[i] + b2 * x2 - a1 * y1 - a2 * y2) / a0
        x2, x1, y2, y1 = x1, x[i], y1, yi
        y[i] = yi
    return y


def norm(x, peak=0.9):
    m = np.max(np.abs(x)) or 1
    return x / m * peak


def env(t, a, d):
    """Fast attack, exponential decay."""
    return np.minimum(1, t / max(a, 1e-4)) * np.exp(-np.maximum(0, t - a) / d)


def whoosh(d=0.55, f0=300, f1=2600, peak=0.6):
    t = t_axis(d)
    p = t / d
    f = f0 * (f1 / f0) ** (np.sin(p * math.pi / 2))
    x = biquad_bp(rng.standard_normal(len(t)), f, 1.4)
    shape = np.sin(np.clip(p, 0, 1) * math.pi) ** 1.6
    return norm(x * shape, peak)


def click(peak=0.55):
    t = t_axis(0.06)
    body = np.sin(2 * math.pi * 2400 * t) * env(t, 0.0005, 0.006)
    snap = rng.standard_normal(len(t)) * env(t, 0.0002, 0.0025)
    return norm(body * 0.7 + snap * 0.5, peak)


def tick(f=3200, peak=0.25):
    t = t_axis(0.025)
    return norm(np.sin(2 * math.pi * f * t) * env(t, 0.0003, 0.004), peak)


def pop(f0=900, f1=260, peak=0.55):
    t = t_axis(0.14)
    f = f1 + (f0 - f1) * np.exp(-t / 0.02)
    ph = 2 * math.pi * np.cumsum(f) / SR
    return norm(np.sin(ph) * env(t, 0.001, 0.035), peak)


def sparkle(peak=0.35):
    out = np.zeros(int(0.9 * SR))
    notes = [1568, 2093, 2637, 3136, 2349, 3520]
    for i, f in enumerate(notes):
        t = t_axis(0.5)
        s = (np.sin(2 * math.pi * f * t) + 0.3 * np.sin(2 * math.pi * f * 2.01 * t)) * env(t, 0.002, 0.12)
        o = int(i * 0.055 * SR)
        out[o:o + len(s)] += s[: len(out) - o]
    return norm(out, peak)


def lock_click(peak=0.6):
    a, b = click(0.5), click(0.6)
    out = np.zeros(int(0.15 * SR))
    out[: len(a)] += a
    o = int(0.07 * SR)
    out[o:o + len(b)] += b[: len(out) - o]
    t = t_axis(0.15)
    out += np.sin(2 * math.pi * 180 * t) * env(t, 0.001, 0.02) * 0.4
    return norm(out, peak)


def chime(peak=0.5):
    t = t_axis(1.8)
    out = np.zeros(len(t))
    for f, amp in [(523.25, 1), (659.25, .7), (783.99, .6), (1046.5, .45)]:
        for k, (m, a2) in enumerate([(1, 1), (2.0, .35), (3.01, .15)]):
            out += amp * a2 * np.sin(2 * math.pi * f * m * t) * env(t, 0.004, 0.55 / (k + 1))
    return norm(out, peak)


def suck(d=0.6, peak=0.45):
    # reversed whoosh: rises into the moment the icons merge
    return whoosh(d, 2400, 400, peak)[::-1]


def thump(peak=0.7):
    t = t_axis(0.35)
    f = 45 + 90 * np.exp(-t / 0.03)
    ph = 2 * math.pi * np.cumsum(f) / SR
    return norm(np.sin(ph) * env(t, 0.002, 0.09), peak)


def write(name, x):
    pcm = (np.clip(x, -1, 1) * 32767).astype(np.int16)
    with wave.open(os.path.join(OUT, name + ".wav"), "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())


LIB = {
    "whoosh": whoosh(), "whoosh_big": whoosh(0.8, 200, 3000, 0.75), "click": click(), "tick": tick(),
    "pop": pop(), "sparkle": sparkle(), "lock": lock_click(), "chime": chime(), "suck": suck(), "thump": thump(),
}
# whooshes sat too loud under the voice: 40% of their earlier level
for k in ("whoosh", "whoosh_big", "suck"):
    LIB[k] = LIB[k] * 0.4
for k, v in LIB.items():
    write(k, v)

# ───────── timeline from events.json (animation's own times) ─────────
import json
E = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "events.json")))
Ls = {int(k): v for k, v in E["L"].items()}
DUR = E["T"]
events = []
add = lambda t, k, g=1.0: events.append((t, k, g))
add(0.0, "whoosh_big", 0.6)
add(E["one"] - 0.2, "suck", 0.8); add(E["one"] - 0.15, "thump", 0.9); add(E["one"] - 0.12, "pop", 0.9); add(E["one"] - 0.1, "sparkle", 0.7)
for k in ("likes", "circle", "doom", "pers"):
    add(E[k] - 0.15, "whoosh", 0.8); add(E[k], "pop", 0.55)
for t in (Ls[3]["a"] - 0.25, Ls[6]["a"] - 0.05, Ls[7]["a"] - 0.05, Ls[8]["a"] - 0.05, Ls[10]["a"] - 0.05, Ls[11]["a"] - 0.1):
    add(t, "whoosh_big", 0.7)
for k in ("menu", "account", "perms", "export4", "export5"):
    add(E[k] - 0.05, "click", 1.0); add(E[k] + 0.2, "whoosh", 0.45)
add(E["json"] - 0.05, "click", 1.0); add(E["json"], "pop", 0.8); add(E["json"] + 0.05, "sparkle", 0.5)
add(E["ready"] - 0.15, "chime", 0.45)
add(E["download"], "whoosh", 0.8); add(E["download"] + 0.05, "pop", 0.7)
add(E["drop"] + 0.4, "thump", 0.8)
for i in range(10): add(E["drop"] + 0.45 + i * 0.04, "tick", 0.6)          # unzip
for i in range(8): add(E["drop"] + 0.55 + i * 0.05, "pop", 0.3)            # files burst
add(E["wrapped"], "sparkle", 0.8)
add(Ls[7]["a"], "thump", 1.0)
for i in range(9): add(E["safe"] - 0.1 + i * 0.06, "tick", 0.7)            # lock rattle
for i in range(9): add(Ls[8]["a"] + 0.25 + i * 0.28 + 0.5, "tick", 0.35)   # packets hit the shield
add(E["leaves"] - 0.05, "thump", 0.9); add(E["leaves"], "pop", 0.6)
for i in range(12): add(E["browser"] - 0.6 + i * 0.05, "tick", 0.35)       # cards dealt
for k in ("server", "login", "never"): add(E[k] - 0.06, "thump", 1.0); add(E[k] - 0.05, "click", 0.8)
add(E["airplane"] + 0.05, "lock", 1.0); add(E["airplane"] + 0.1, "pop", 0.7)
add(E["works"] - 0.05, "chime", 0.8); add(E["works"], "sparkle", 0.6)
for i in range(28): add(Ls[11]["a"] - 0.05 + i * 0.05, "tick", 0.45)       # receipt printing
add(E["bio"] - 0.05, "pop", 0.9); add(E["bio"], "sparkle", 0.8); add(E["bio"] + 0.3, "chime", 0.6)
# end card: follow @rohanxmakes
L12 = Ls[12]["a"]
add(L12 - 0.3, "whoosh_big", 0.6)
for i in range(12): add(L12 + 0.2 + i * 0.075, "tick", 0.55)   # handle types out
for i in range(3): add(L12 + 0.5 + i * 0.12, "pop", 0.4)       # cards land
add(L12 + 1.4, "whoosh", 0.3); add(L12 + 2.2, "chime", 0.5)

mix = np.zeros(int(DUR * SR))
for t0, k, g in events:
    s = LIB[k] * g
    o = int(t0 * SR)
    n = min(len(s), len(mix) - o)
    if n > 0:
        mix[o:o + n] += s[:n]
mix = np.tanh(mix * 0.9) * 0.9  # soft limit, keep relative levels
pcm = (mix * 32767).astype(np.int16)
with wave.open(os.path.join(os.path.dirname(OUT), "sfx_track.wav"), "wb") as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
print("events", len(events))
