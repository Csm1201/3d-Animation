"""Score for camp Short Part 4, the squad photo (public/gaycamp5/music.wav). Same synth kit as Parts 1-2: no samples, no credits.
Follows the cut and ducks under every line."""
import wave

import numpy as np

SR = 44100
TOTAL = 50.8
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


# 0-1.5 HOOK: the selfie flash, a disco burst, hard stop into the rewind
disco(0, 1.45)
put(0, hit((50, 54, 57, 62), 0.7))
put(1.3, riser(0.2, 0.5))
# 1.9-6.5 Day 9, the road: a sneaky pulse, a stab on the empty barrel and on the eye twitch
sneak(2.0, 6.4, 0.6, 96)
put(2.9, stab([49, 52, 55], 0.3, 0.4))
put(4.75, stab([61, 64, 67, 70], 0.35, 0.45))
# 6.5-17.9 the plan: scheming pizzicato under strings, a shimmer when the crate opens
sneak(6.5, 11.5, 0.7, 92)
put(6.5, strings([50, 53, 57], 5.0, 0.13))
put(11.6, stab([62, 65, 69], 0.3, 0.45))
for k, at in grid(11.8, 13.9, 124):
    put(at, pluck([74, 78, 81, 86][k % 4], 0.2, 0.2))
sneak(14.0, 17.8, 0.6, 100)
put(16.5, stab([49, 52, 55], 0.3, 0.35))
# 17.9-20.6 the reveal: a stab, the sad trombone, a little button
put(17.95, stab([62, 66, 69, 74], 0.5, 0.6))
put(18.4, trombone([58, 57, 56, 55], 0.8))
put(20.4, pluck(74, 0.3, 0.3))
# 21.0-26.2 Day 10, he arrives: a strutting disco groove, a stab on OMG BOYS, then a hush for "Now."
disco(21.0, 22.3, 118, 0.8)
put(22.6, stab([66, 69, 74, 78], 0.5, 0.6))
sneak(23.2, 24.9, 0.5, 100)
put(25.0, hit(g=0.5))
for k, at in grid(25.2, 26.2, 72, 0.5):
    put(at, bass(38, 0.18, 0.3))
# 26.2-28.9 squad photo: the disco kicks back in, the flash, hard stop
disco(26.2, 28.85, 124)
put(28.3, riser(0.6, 0.5))
put(28.9, hit((50, 54, 57, 62), 0.7))
# 29.8-34.2 posted: a ping, then the phones buzzing up into a driving pulse
put(29.8, pluck(86, 0.25, 0.35))
hunt(30.6, 33.0, 0.7)
put(33.0, stab([62, 66, 69], 0.3, 0.4))
put(33.2, riser(1.0, 0.4))
# 34.2-37.4 the post: sparkly disco as the likes climb, a hit on VIRAL
disco(34.2, 36.55, 128, 0.8)
put(36.6, hit((50, 54, 57, 62), 0.75))
# 37.4-45.0 the reaction: a low drone, then near silence for "My life... is a joke."
put(37.5, pad([50, 57, 62], 3.0, 0.13))
put(40.4, pad([38, 45, 50], 2.2, 0.14))
put(42.6, pad([37, 44, 49], 2.4, 0.07))
put(44.95, trombone([55, 54, 53], 0.35))
# 45.0-46.7 the square is empty: a hit on DELETE IT
put(45.4, hit(g=0.8))
# 46.7-50.8 he walks off: a sparkly major lift and a final hit
put(46.7, hit((50, 54, 57, 62), 0.45))
for k, at in grid(46.8, 49.9, 124):
    put(at, pluck([74, 78, 81, 86][k % 4], 0.2, 0.25))
    if k % 4 == 0:
        put(at, kick(0.45))
put(49.9, hit((38, 45, 50, 57), 0.6))

# ---------------------------------------------------------------- duck under dialogue
LINES = [(0.0, 1.5), (3.3, 5.1), (6.8, 9.0), (9.4, 14.15), (14.1, 16.4), (16.5, 17.75), (19.0, 20.4), (22.23, 25.05),
         (25.15, 26.25), (27.3, 29.3), (30.8, 34.0), (37.6, 40.3), (40.5, 42.55), (42.65, 44.9), (45.4, 46.8), (47.0, 50.55)]
duck = np.ones(N)
tt = np.arange(N) / SR
for a, b in LINES:
    d = np.clip(np.minimum((tt - (a - 0.08)) / 0.08, ((b + 0.15) - tt) / 0.15), 0, 1)
    duck = np.minimum(duck, 1 - 0.6 * d)
out *= duck

out = np.tanh(out * 0.9) * 0.8
fade = np.clip((TOTAL - tt) / 0.3, 0, 1)
out *= fade
w = wave.open('public/gaycamp5/music.wav', 'wb')
w.setnchannels(1)
w.setsampwidth(2)
w.setframerate(SR)
w.writeframes((np.clip(out, -1, 1) * 32767).astype(np.int16).tobytes())
w.close()
print('wrote public/gaycamp5/music.wav', round(len(out) / SR, 2), 's peak', round(float(np.max(np.abs(out))), 2))
