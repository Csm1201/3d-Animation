"""Score for camp Short Part 3, the trap (public/gaycamp4/music.wav). Same synth kit as Parts 1-2: no samples, no credits.
Follows the cut and ducks under every line."""
import wave

import numpy as np

SR = 44100
TOTAL = 47.0
rng = np.random.default_rng(7)
N = int(TOTAL * SR)


def T(d):
    return np.arange(int(d * SR)) / SR


def hz(midi):
    return 440.0 * 2 ** ((midi - 69) / 12)


def band(x, lo, hi):
    f = np.fft.rfft(x)
    fr = np.fft.rfftfreq(len(x), 1 / SR)
    f[(fr < lo) | (fr > hi)] = 0
    return np.fft.irfft(f, len(x))


def saw(f, t, harm=10):
    return sum(np.sin(2 * np.pi * f * k * t) / k for k in range(1, harm + 1))


def adsr(n, a=0.005, d=0.1, s=0.6, r=0.05, hold=None):
    t = np.arange(n) / SR
    L = n / SR
    hold = L - r if hold is None else hold
    e = np.where(t < a, t / a, s + (1 - s) * np.exp(-(t - a) / max(d, 1e-4)))
    e *= np.clip((L - t) / r, 0, 1)
    return e


out = np.zeros(N)


def put(at, sig, g=1.0):
    i = int(at * SR)
    n = min(len(sig), N - i)
    if n > 0 and i >= 0:
        out[i:i + n] += sig[:n] * g


# ---------------------------------------------------------------- instruments
def kick(g=1.0):
    t = T(0.35)
    f = 45 + 110 * np.exp(-t * 30)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 9) * g


def snare(g=1.0):
    t = T(0.22)
    return (band(rng.standard_normal(len(t)), 1200, 8000) * 0.7 + np.sin(2 * np.pi * 185 * t) * 0.6) * np.exp(-t * 18) * g


def hat(g=1.0, open_=False):
    t = T(0.25 if open_ else 0.06)
    return band(rng.standard_normal(len(t)), 7000, 16000) * np.exp(-t * (12 if open_ else 60)) * 0.5 * g


def clap(g=1.0):
    t = T(0.2)
    n = band(rng.standard_normal(len(t)), 900, 6000)
    e = sum(np.exp(-np.clip(t - d, 0, None) * 60) * (t >= d) for d in (0, 0.012, 0.024)) + np.exp(-t * 14) * 0.6
    return n * e * 0.6 * g


def tom(midi, g=1.0):
    t = T(0.4)
    f = hz(midi) * (1 + 0.5 * np.exp(-t * 20))
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 7) * g


def bass(midi, dur, g=1.0):
    t = T(dur)
    f = hz(midi)
    return (saw(f, t, 6) * 0.5 + np.sin(2 * np.pi * f / 2 * t) * 0.6) * adsr(len(t), 0.004, 0.08, 0.5, 0.03) * g


def stab(chord, dur, g=1.0, harm=8):
    t = T(dur)
    s = sum(saw(hz(m) * (1 + dt), t, harm) for m in chord for dt in (-0.004, 0.004))
    return s / len(chord) * adsr(len(t), 0.003, 0.12, 0.25, 0.04) * g


def strings(chord, dur, g=1.0, trem=0.0):
    t = T(dur)
    s = sum(saw(hz(m) * (1 + dt), t, 7) for m in chord for dt in (-0.006, 0, 0.005))
    e = np.clip(t / 0.3, 0, 1) * np.clip((dur - t) / 0.3, 0, 1)
    if trem:
        e *= 0.6 + 0.4 * np.sin(2 * np.pi * trem * t)
    return s / (3 * len(chord)) * e * g


def pluck(midi, dur=0.18, g=1.0):
    t = T(dur)
    f = hz(midi)
    return (np.sign(np.sin(2 * np.pi * f * t)) * 0.3 + np.sin(2 * np.pi * f * 2 * t) * 0.3) * np.exp(-t * 22) * g


def pad(chord, dur, g=1.0):
    t = T(dur)
    s = sum(np.sin(2 * np.pi * hz(m) * t + np.sin(2 * np.pi * 0.3 * t + m)) for m in chord)
    return s / len(chord) * np.clip(t / 1.0, 0, 1) * np.clip((dur - t) / 0.8, 0, 1) * g


def hit(chord=(38, 45, 50, 57), g=1.0):
    t = T(2.2)
    boom = np.sin(2 * np.pi * np.cumsum(40 + 60 * np.exp(-t * 12)) / SR) * np.exp(-t * 2.5)
    brass = sum(saw(hz(m), t, 12) for m in chord) / len(chord) * np.exp(-t * 2.2)
    crash = band(rng.standard_normal(len(t)), 3000, 14000) * np.exp(-t * 3) * 0.4
    return (boom * 1.2 + brass * 0.7 + crash) * g


def riser(dur, g=1.0):
    t = T(dur)
    f = 200 * 2 ** (3 * t / dur)
    tone = np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.4
    nz = band(rng.standard_normal(len(t)), 2000, 9000) * 0.5
    return (tone + nz) * (t / dur) ** 2 * g


def grid(start, end, bpm, step=0.25):
    b = 60 / bpm
    k = 0
    while start + k * b * step < end - 1e-6:
        yield k, start + k * b * step
        k += 1




# ---------------------------------------------------------------- the cue sheet (the manhunt)
def disco(a, b, bpm=124, g=1.0):
    for k, at in grid(a, b, bpm):
        if k % 4 == 0:
            put(at, kick(1.0 * g))
        if k % 8 == 4:
            put(at, clap(0.8 * g))
        if k % 2 == 1:
            put(at, hat(0.55 * g, open_=True))
        put(at, pluck([62, 66, 69, 74, 78, 74, 69, 66][k % 8], g=0.3 * g))


def sneak(a, b, g=1.0, bpm=100):
    for k, at in grid(a, b, bpm, 0.5):
        put(at, pluck([50, 53, 57, 53, 50, 49, 50, 45][k % 8] - 12, 0.15, 0.45 * g))
        if k % 2 == 0:
            put(at, bass([38, 41, 45, 41][(k // 2) % 4], 0.12, 0.35 * g))


def hunt(a, b, g=1.0):
    """Driving manhunt cue, D minor, 150 bpm."""
    line = [38, 38, 50, 38, 41, 38, 48, 38]
    for k, at in grid(a, b, 150):
        put(at, bass(line[k % 8], 0.1, 0.45 * g))
        if k % 4 == 0:
            put(at, kick(0.85 * g))
        if k % 8 == 4:
            put(at, snare(0.6 * g))
        if k % 2 == 1:
            put(at, hat(0.35 * g))



def trombone(notes, g=1.0):
    """A sad 'wah-wah-wah-waaah' brass sting."""
    at = 0.0
    sig = []
    for k, m in enumerate(notes):
        d = 0.32 if k < len(notes) - 1 else 0.9
        t = T(d)
        vib = 1 + (0.012 * np.sin(2 * np.pi * 6 * t) if k == len(notes) - 1 else 0)
        f = hz(m) * vib
        ph = 2 * np.pi * np.cumsum(f) / SR
        x = sum(np.sin(ph * h) / h ** 0.8 for h in range(1, 9))
        sig.append(x * adsr(len(t), 0.03, 0.2, 0.8, 0.08) * 0.25)
    return np.concatenate(sig) * g


def hiss(d=0.8, g=1.0):
    t = T(d)
    return band(rng.standard_normal(len(t)), 3000, 12000) * np.exp(-t * 3) * np.clip(t / 0.03, 0, 1) * 0.5 * g


# 0-1.5 HOOK: the makeover, a disco burst, hard stop into the rewind
disco(0, 1.45)
put(0, hit((50, 54, 57, 62), 0.7))
put(0.45, stab([62, 66, 69], 0.3, 0.6))
put(1.3, riser(0.2, 0.5))
# 1.9-10.5 Day 7 the plan: a scheming pizzicato, a hit on the poster tap
put(2.1, hit(g=0.55))
sneak(2.3, 10.4, 0.7, 92)
put(2.3, strings([50, 53, 57], 8.0, 0.14))
put(8.2, stab([49, 52, 55], 0.4, 0.35))
# 10.5-15.4 the reveal: a stab, the sad trombone, then a smug little button on "Good."
put(10.55, stab([62, 65, 69], 0.3, 0.5))
put(11.15, trombone([58, 57, 56, 55], 0.9))
put(15.0, pluck(74, 0.3, 0.35))
# 15.8-19.6 Day 8 the trap: a low tense pulse
for k, at in grid(15.8, 19.5, 72, 0.5):
    if k % 2 == 0:
        put(at, kick(0.35))
    put(at, bass([38, 38, 39, 38][(k // 2) % 4], 0.18, 0.3))
put(15.8, strings([38, 45, 50], 3.7, 0.14, trem=7))
put(16.95, stab([49, 52, 55], 0.3, 0.3))
# 19.6-31.4 he resists: pizzicato that gets faster with each beat, a stab on the twitch
sneak(19.6, 23.0, 0.6, 96)
sneak(23.0, 27.3, 0.7, 112)
sneak(27.3, 31.3, 0.85, 132)
put(28.1, stab([61, 64, 67, 70], 0.4, 0.6))
put(30.6, riser(0.8, 0.4))
# 31.4-35.0 he caves: the disco drop, a stab when the makeover lands
disco(31.4, 35.0)
put(31.4, stab([62, 66, 69, 74], 0.6, 0.7))
put(35.0, stab([66, 69, 74, 78], 0.4, 0.6))
# 35.05 NOW: a hit; 35.6 the spray hiss and a shimmer, then near silence as the mist clears
put(35.05, hit(g=0.7))
put(35.6, hiss(0.9, 0.9))
for k, at in grid(35.8, 37.3, 124):
    put(at, pluck([86, 81, 78, 74][k % 4], 0.2, 0.22))
put(37.5, pad([50, 57, 62], 1.8, 0.12))
# 39.3-43.0 the boss and his mirror: a low drone
put(39.3, pad([38, 45, 50], 3.6, 0.16))
put(41.6, pluck(62, 0.4, 0.25))
# 43.0-47.0 the barrel rolls away: a sparkly major lift and a final hit
put(43.0, hit((50, 54, 57, 62), 0.5))
for k, at in grid(43.1, 46.3, 124):
    put(at, pluck([74, 78, 81, 86][k % 4], 0.2, 0.25))
    if k % 4 == 0:
        put(at, kick(0.45))
put(46.2, hit((38, 45, 50, 57), 0.6))

# ---------------------------------------------------------------- duck under dialogue
LINES = [(0.0, 1.5), (2.5, 5.45), (5.6, 8.05), (8.35, 10.3), (11.6, 13.95), (14.1, 15.15), (19.9, 22.9), (24.0, 27.25),
         (28.5, 31.3), (32.1, 34.95), (35.1, 36.1), (37.7, 38.95), (39.6, 41.2), (41.7, 42.8), (43.3, 45.9)]
duck = np.ones(N)
tt = np.arange(N) / SR
for a, b in LINES:
    d = np.clip(np.minimum((tt - (a - 0.08)) / 0.08, ((b + 0.15) - tt) / 0.15), 0, 1)
    duck = np.minimum(duck, 1 - 0.6 * d)
out *= duck

out = np.tanh(out * 0.9) * 0.8
fade = np.clip((TOTAL - tt) / 0.3, 0, 1)
out *= fade
w = wave.open('public/gaycamp4/music.wav', 'wb')
w.setnchannels(1)
w.setsampwidth(2)
w.setframerate(SR)
w.writeframes((np.clip(out, -1, 1) * 32767).astype(np.int16).tobytes())
w.close()
print('wrote public/gaycamp4/music.wav', round(len(out) / SR, 2), 's peak', round(float(np.max(np.abs(out))), 2))
