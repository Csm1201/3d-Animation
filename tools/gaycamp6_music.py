"""Score for camp Short Part 5, the dance-off (public/gaycamp6/music.wav). Same synth kit as Parts 1-2: no samples, no credits.
Follows the cut and ducks under every line."""
import wave

import numpy as np

SR = 44100
TOTAL = 59.2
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


def machine(a, b, bpm=90, g=1.0):
    """The boss's beat: a clunky, too-slow drum machine with a square plonk."""
    for k, at in grid(a, b, bpm, 0.5):
        if k % 2 == 0:
            put(at, kick(0.9 * g))
            put(at, pluck([45, 45, 48, 43][(k // 2) % 4], 0.2, 0.35 * g))
        else:
            put(at, snare(0.45 * g))


def house(a, b, bpm=120, g=1.0, hats=True, bassl=True, arps=True):
    """His beat: four-on-the-floor disco-house; layers come in as the fighters join."""
    line = [41, 41, 53, 41, 44, 41, 51, 46]
    for k, at in grid(a, b, bpm):
        if k % 4 == 0:
            put(at, kick(1.0 * g))
        if k % 8 == 4:
            put(at, clap(0.8 * g))
        if hats and k % 4 == 2:
            put(at, hat(0.6 * g, open_=True))
        if hats and k % 2 == 1:
            put(at, hat(0.3 * g))
        if bassl and k % 2 == 1:
            put(at, bass(line[(k // 2) % 8], 0.18, 0.5 * g))
        if arps:
            put(at, pluck([65, 68, 72, 77, 80, 77, 72, 68][k % 8], 0.16, 0.22 * g))


def conga(a, b, bpm=120, g=1.0):
    """Conga: one, two, three, KICK."""
    for k, at in grid(a, b, bpm, 0.5):
        put(at, tom([50, 50, 50, 57][k % 4], 0.6 * g))
        if k % 4 == 3:
            put(at, stab([65, 69, 72], 0.25, 0.35 * g))
        put(at, hat(0.25 * g))


# 0-1.5 HOOK: the drop, the big move, a crowd roar
house(0, 1.45, 120)
put(0, hit((53, 57, 60, 65), 0.45))
put(1.3, riser(0.2, 0.5))
# 1.9-10.4 Day 12, the plan: scheming pizzicato, a slap on the poster, a stab on "competition"
put(2.0, stab([49, 52, 55], 0.3, 0.45))
sneak(2.2, 10.3, 0.6, 96)
put(2.2, strings([50, 53, 57], 7.8, 0.11))
put(4.6, stab([62, 65, 69], 0.35, 0.4))
put(8.4, stab([50, 54, 57], 0.3, 0.3))
# 10.4-16.6 rehearsal: the clunky machine, then it falls apart on the tangle
machine(10.5, 14.45, 90, 0.8)
put(14.5, stab([61, 64, 67, 70], 0.4, 0.5))
put(14.9, trombone([58, 57, 56, 55], 0.6))
# 17.0-23.7 Day 13, he arrives: a sneaky strut, a sparkle on "Babe."
sneak(17.0, 19.3, 0.6, 104)
put(19.4, stab([62, 66, 69, 74], 0.4, 0.45))
for k, at in grid(20.9, 23.5, 120):
    put(at, pluck([74, 78, 81, 86][k % 4], 0.18, 0.18))
# 23.7-31.3 the boss's routine: the clunky machine, a stab on the point, then the order
machine(23.9, 28.25, 90, 1.0)
put(28.3, hit((38, 45, 50, 57), 0.45))
# 29.95 "Get him! NOW!!": a stab under the order, then a tom run as the first fighter charges
put(29.95, stab([49, 52, 55, 58], 0.35, 0.45))
put(31.25, tom(45, 0.5))
put(31.5, tom(50, 0.55))
put(31.75, tom(57, 0.6))
# 31.3-42.6 his turn: the snap, the drop on the first missed grab, layers build as each fighter misses and joins
put(32, hit((53, 57, 60, 65), 0.7))
house(32, 34, 120, 0.9, hats=False, bassl=False, arps=False)
house(34, 36, 120, 0.9, hats=True, bassl=False, arps=False)
house(36, 38, 120, 0.95, hats=True, bassl=True, arps=False)
house(38, 41.1, 120, 1.0)
put(39.1, riser(2.0, 0.55))
# stop-down: the music drops out so "SERVE!" lands alone, then the drop hits right after the word
put(41.95, hit((53, 57, 60, 65), 0.6))
house(41.95, 42.7, 120, 1.0)
# 42.8-48.6 the verdict: near silence, a low pad, the sad trombone after "Rules are rules."
put(42.9, pad([41, 48, 53], 3.0, 0.1))
put(45.1, stab([49, 52, 55], 0.4, 0.4))
put(46, pad([40, 47, 52], 2.4, 0.08))
put(48.05, trombone([55, 54, 53, 52], 0.4))
# 48.6-52.8 the conga
conga(48.6, 52.7, 120, 0.9)
# 52.8-55.1 the boss alone: a thin pad, a tiny pluck on the hip sway
put(52.9, pad([53, 57, 60], 2.1, 0.07))
put(54.3, pluck(77, 0.3, 0.25))
put(54.55, pluck(81, 0.3, 0.2))
# 55.1-59.2 the road: the house groove again, light, a final hit
house(55.1, 58.8, 120, 0.55, hats=True, bassl=True, arps=True)
put(58.9, hit((53, 57, 60, 65), 0.6))

# ---------------------------------------------------------------- duck under dialogue
LINES = [(0.1, 1.2), (2.4, 5.75), (5.95, 8.3), (8.4, 10.2), (10.7, 12.8), (15.0, 16.4), (19.5, 23.4), (28.5, 29.9), (29.95, 31.5),
         (33.0, 35.0), (40.4, 42.4), (43.1, 45.05), (46.2, 48.0), (49.6, 52.65), (53.2, 54.3), (56.1, 58.25)]
duck = np.ones(N)
tt = np.arange(N) / SR
for a, b in LINES:
    d = np.clip(np.minimum((tt - (a - 0.08)) / 0.08, ((b + 0.15) - tt) / 0.15), 0, 1)
    duck = np.minimum(duck, 1 - 0.6 * d)
out *= duck

out = np.tanh(out * 0.9) * 0.8
fade = np.clip((TOTAL - tt) / 0.3, 0, 1)
out *= fade
w = wave.open('public/gaycamp6/music.wav', 'wb')
w.setnchannels(1)
w.setsampwidth(2)
w.setframerate(SR)
w.writeframes((np.clip(out, -1, 1) * 32767).astype(np.int16).tobytes())
w.close()
print('wrote public/gaycamp6/music.wav', round(len(out) / SR, 2), 's peak', round(float(np.max(np.abs(out))), 2))
