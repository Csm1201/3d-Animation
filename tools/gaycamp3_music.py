"""Score for camp Short Part 2, the manhunt (public/gaycamp3/music.wav). Same synth kit as Parts 1-2: no samples, no credits.
Follows the cut and ducks under every line."""
import wave

import numpy as np

SR = 44100
TOTAL = 49.0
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


# 0-1.5 HOOK: the leap, a disco burst, hard stop into the rewind
disco(0, 1.45)
put(0, hit((50, 54, 57, 62), 0.7))
put(1.3, riser(0.2, 0.5))
# 1.9-5.6 Day 4 WANTED: a hard hit on the poster, then the manhunt cue
put(2.3, hit(g=0.7))
hunt(2.5, 5.55, 0.8)
put(2.5, strings([50, 53, 57], 3.0, 0.2, trem=10))
# 5.6-17.4 the barrel: sneaky plucks, a stop on the lid, then a comic bounce
sneak(5.6, 6.4)
put(6.4, stab([49, 52, 55], 0.4, 0.5))
sneak(7.0, 14.3, 0.7, 92)
for k, at in grid(14.4, 17.3, 118):
    if k % 4 == 0:
        put(at, kick(0.55))
    if k % 2 == 1:
        put(at, hat(0.3))
    if k % 2 == 0:
        put(at, bass([45, 45, 57, 45, 48, 50, 52, 55][k % 8], 0.2, 0.4))
put(15.95, stab([62, 66, 69], 0.3, 0.45))
# 17.8-27.6 Day 5 searching for himself: the hunt cue, light, with comic stings
hunt(17.8, 27.5, 0.6)
put(18.25, pluck(74, 0.3, 0.4))
put(21.1, riser(0.6, 0.3))
put(22.6, stab([61, 64, 67], 0.35, 0.5))
put(25.15, stab([49, 52, 55], 0.5, 0.45))
# 28.0-40.4 Day 6 the questioning: a slow tense pulse that tightens as his voice cracks
for k, at in grid(28.0, 40.3, 84, 0.5):
    put(at, bass([38, 38, 37, 38][(k // 4) % 4], 0.2, 0.35))
    if k % 4 == 0:
        put(at, kick(0.35))
put(28.0, strings([50, 53, 57], 7.4, 0.16))
put(33.45, hit(g=0.45))
put(35.5, strings([50, 53, 56, 59], 4.9, 0.22, trem=9))
put(39.6, riser(0.8, 0.45))
# 40.4-42.6 the reveal: the disco drop, cut dead by the record scratch
disco(40.4, 42.8)
put(40.4, stab([62, 66, 69, 74], 0.7, 0.8))
# 42.85-44.6 silence, then BOMBOCLAAT; 45.45 the glitter puff: a sparkly major lift
put(45.45, hit((50, 54, 57, 62), 0.6))
for k, at in grid(45.5, 48.4, 124):
    put(at, pluck([74, 78, 81, 86][k % 4], 0.2, 0.25))
put(48.2, hit((38, 45, 50, 57), 0.6))

# ---------------------------------------------------------------- duck under dialogue
LINES = [(0.0, 1.5), (2.6, 4.1), (4.3, 5.2), (7.1, 12.4), (12.6, 16.4), (18.25, 19.15), (19.6, 21.3), (23.0, 24.9),
         (25.15, 25.65), (28.5, 30.4), (30.6, 33.4), (33.9, 34.75), (35.5, 40.4), (40.5, 42.85), (43.4, 44.5), (45.75, 47.9)]
duck = np.ones(N)
tt = np.arange(N) / SR
for a, b in LINES:
    d = np.clip(np.minimum((tt - (a - 0.08)) / 0.08, ((b + 0.15) - tt) / 0.15), 0, 1)
    duck = np.minimum(duck, 1 - 0.6 * d)
out *= duck

out = np.tanh(out * 0.9) * 0.8
fade = np.clip((TOTAL - tt) / 0.3, 0, 1)
out *= fade
w = wave.open('public/gaycamp3/music.wav', 'wb')
w.setnchannels(1)
w.setsampwidth(2)
w.setframerate(SR)
w.writeframes((np.clip(out, -1, 1) * 32767).astype(np.int16).tobytes())
w.close()
print('wrote public/gaycamp3/music.wav', round(len(out) / SR, 2), 's peak', round(float(np.max(np.abs(out))), 2))
