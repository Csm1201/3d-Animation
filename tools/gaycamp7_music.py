"""Score and sound effects for camp Short Part 6, the cage (public/gaycamp7/). Same synth kit as Parts 1-2: no samples, no credits.
Follows the cut and ducks under every line."""
import wave

import numpy as np

SR = 44100
TOTAL = 58.8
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



def write(path, x):
    w = wave.open(path, 'wb')
    w.setnchannels(1)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes((np.clip(x, -1, 1) * 32767).astype(np.int16).tobytes())
    w.close()


# ---------------------------------------------------------------- sound effects
def clang():
    t = T(1.6)
    parts = [(211, 1.0, 3.0), (537, 0.7, 4.5), (884, 0.5, 6), (1290, 0.35, 8), (1730, 0.25, 10), (2410, 0.15, 14)]
    x = sum(a * np.sin(2 * np.pi * f * t + f) * np.exp(-t * d) for f, a, d in parts)
    x += band(rng.standard_normal(len(t)), 800, 6000) * np.exp(-t * 40) * 0.8
    x += np.sin(2 * np.pi * np.cumsum(60 + 80 * np.exp(-t * 25)) / SR) * np.exp(-t * 7) * 0.9
    return x / np.max(np.abs(x)) * 0.95


def bell():
    t = T(1.4)
    x = np.zeros(len(t))
    for k, at in enumerate([0, 0.18, 0.36, 0.5]):
        s = T(1.4 - at)
        y = sum(a * np.sin(2 * np.pi * f * s) * np.exp(-s * d) for f, a, d in [(2093, 1, 5), (5230, 0.4, 9), (6280, 0.25, 12)])
        i = int(at * SR)
        n = min(len(y), len(x) - i)
        x[i:i + n] += y[:n] * (0.9 - k * 0.15)
    return x / np.max(np.abs(x)) * 0.8


def ding():
    t = T(1.2)
    x = np.sin(2 * np.pi * 1318.5 * t) * np.exp(-t * 4) + 0.6 * np.sin(2 * np.pi * 1975.5 * t) * np.exp(-t * 5) * (t > 0.09)
    return x / np.max(np.abs(x)) * 0.8


def hum():
    t = T(1.0)
    x = (np.sin(2 * np.pi * 120 * t) * 0.5 + band(rng.standard_normal(len(t)), 3000, 9000) * 0.15) * np.clip(t / 0.15, 0, 1) * np.clip((1.0 - t) / 0.4, 0, 1)
    x[:int(0.03 * SR)] += band(rng.standard_normal(int(0.03 * SR)), 1000, 6000) * 0.8  # the click
    return x * 0.8


def rattle():
    t = T(0.95)
    x = np.zeros(len(t))
    for k in range(9):
        at = k * 0.1 + rng.random() * 0.02
        s = T(0.25)
        y = sum(a * np.sin(2 * np.pi * f * s) * np.exp(-s * d) for f, a, d in [(620, 1, 18), (1410, 0.6, 22), (2210, 0.4, 30)])
        y += band(rng.standard_normal(len(s)), 1500, 7000) * np.exp(-s * 60) * 0.6
        i = int(at * SR)
        n = min(len(y), len(x) - i)
        x[i:i + n] += y[:n] * (0.7 + 0.3 * rng.random())
    return x / np.max(np.abs(x)) * 0.85


def zip_():
    t = T(0.55)
    teeth = (np.sin(2 * np.pi * np.cumsum(40 + 160 * t / 0.55) / SR) > 0.6).astype(float)
    x = band(rng.standard_normal(len(t)), 2000, 9000) * teeth * np.clip(t / 0.05, 0, 1) * np.clip((0.55 - t) / 0.08, 0, 1)
    return x / np.max(np.abs(x)) * 0.7


for name, fn in [('clang', clang), ('bell', bell), ('ding', ding), ('hum', hum), ('rattle', rattle), ('zip', zip_)]:
    write(f'public/gaycamp7/{name}.wav', fn())


def brass(chord, dur, g=1.0):
    t = T(dur)
    x = sum(saw(hz(m), t, 14) for m in chord) / len(chord)
    x = band(x, 80, 4000) * adsr(len(t), 0.04, 0.5, 0.75, 0.25)
    return x * g


# ---------------------------------------------------------------- the score
# 0-1.5 HOOK: a hit under the clang, a riser into the cut
put(0, hit((53, 57, 60, 65), 0.45))
put(1.3, riser(0.2, 0.5))
# 1.9-9.7 Day 14, the order: scheming pizzicato and strings, a stab on "ME", the box lands
sneak(2.0, 8.3, 0.55, 96)
put(2.0, strings([50, 53, 57], 6.5, 0.1))
put(7.8, stab([50, 54, 57, 62], 0.35, 0.4))
put(8.85, hit((38, 45, 50, 57), 0.55))
# 9.7-15.4 the reveal: a shimmer as the box falls open, the bell, then near silence for the lines
put(10.1, strings([62, 66, 69, 74], 1.0, 0.12, 6))
put(13.4, stab([49, 52, 55], 0.35, 0.35))
# 15.8-23.3 Day 15, the trap: a sneaky strut, tiptoe plucks, the clang hit
sneak(15.8, 18.5, 0.6, 104)
for k, at in grid(21.0, 23.2, 104):
    put(at, pluck([62, 65, 69, 72][k % 4], 0.16, 0.2))
put(23.3, hit((38, 45, 50, 57), 0.6))
# 24.0-30.0 they caught him: the triumphant brass, a film-ending fanfare
put(24.1, brass([50, 57, 62, 66], 0.5, 0.45))
put(24.6, brass([52, 59, 64, 68], 0.5, 0.45))
put(25.1, brass([55, 62, 67, 71], 1.6, 0.5))
put(26.8, brass([50, 57, 62, 66, 69], 3.0, 0.3))
# 30.0-42.3 the twist: smug plucks, dead silence after the second clang, a sad trombone
for k, at in grid(30.1, 33.8, 96):
    put(at, pluck([57, 60, 64, 67][k % 4], 0.16, 0.16))
put(33.9, hit((38, 45, 50, 57), 0.55))
put(36.8, pad([41, 48, 53], 3.8, 0.07))
put(40.9, trombone([58, 57, 56, 55], 0.6))
# 42.3-47.0 he takes charge: a low build, a riser to the zip, the hook's hit on "hold STILL."
put(42.5, pad([45, 52, 57], 2.5, 0.08))
put(44.2, riser(1.2, 0.45))
put(45.9, hit((53, 57, 60, 65), 0.55))
# 47.0-52.1 the payoff: his house groove, light
house(47.0, 51.45, 120, 0.5, hats=True, bassl=True, arps=False)
# 52.1-58.8 the post and the wink: the full groove, a final hit
house(52.1, 58.4, 120, 0.8)
put(58.45, hit((53, 57, 60, 65), 0.55))

# ---------------------------------------------------------------- duck under dialogue
LINES = [(0.15, 1.3), (2.2, 4.8), (6.5, 8.8), (11.4, 13.3), (13.5, 15.1), (18.7, 20.7), (25.9, 26.9), (27.3, 29.7), (31.9, 33.5), (35.6, 36.4),
         (36.8, 39.0), (39.3, 40.8), (42.7, 44.9), (45.5, 46.7), (47.9, 49.7), (50.0, 51.4), (55.3, 58.3)]
duck = np.ones(N)
tt = np.arange(N) / SR
for a, b in LINES:
    d = np.clip(np.minimum((tt - (a - 0.08)) / 0.08, ((b + 0.15) - tt) / 0.15), 0, 1)
    duck = np.minimum(duck, 1 - 0.6 * d)
out *= duck

out = np.tanh(out * 0.9) * 0.8
fade = np.clip((TOTAL - tt) / 0.3, 0, 1)
out *= fade
write('public/gaycamp7/music.wav', out)
print('wrote public/gaycamp7/music.wav', round(len(out) / SR, 2), 's peak', round(float(np.max(np.abs(out))), 2))
