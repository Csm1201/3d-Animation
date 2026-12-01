"""Score and sound effects for camp Short Part 2 (public/gaycamp2/). Built on the Part 1 synth kit.

Part 1 header follows (same instruments):
 Synthesized here, no samples, no credits.

Follows the cut: hook stinger, a sassy groove for the walk, a tense pulse under the questions,
dead silence after "Lilac", a pride-disco burst for the flag, a spa pad in the tent, an orchestral
hit on the flap, a driving action cue for the chase, a triumphant lift on the bike, a drone to end.
It ducks under the dialogue so every line stays clear.
"""
import wave

import numpy as np

SR = 44100
TOTAL = 50.3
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



# ---------------------------------------------------------------- the cue sheet
def disco(a, b, bpm=124, g=1.0, arp=True):
    for k, at in grid(a, b, bpm):
        if k % 4 == 0:
            put(at, kick(1.0 * g))
        if k % 8 == 4:
            put(at, clap(0.8 * g))
        if k % 2 == 1:
            put(at, hat(0.55 * g, open_=True))
        if arp:
            put(at, pluck([62, 66, 69, 74, 78, 74, 69, 66][k % 8], g=0.3 * g))
        if k % 4 == 0:
            put(at, bass([38, 38, 43, 45][(k // 16) % 4], 0.4, 0.5 * g))


# 0-1.5 HOOK: runway disco at full tilt
disco(0, 1.45)
put(0, stab([62, 66, 69, 74], 0.6, 0.8))
put(1.3, riser(0.2, 0.5))
# 1.9-6.5 Day 4 night: a low, lonely tense pulse
for k, at in grid(1.9, 6.4, 90, 0.5):
    put(at, bass([38, 38, 37, 38][(k // 4) % 4], 0.2, 0.35))
put(1.9, strings([50, 53, 57], 4.5, 0.18))
put(5.3, riser(1.1, 0.3))
# 6.5-15.3 the salon door: a sassy groove
for k, at in grid(6.5, 15.2, 112):
    if k % 4 == 0:
        put(at, kick(0.6))
    if k % 8 == 4:
        put(at, clap(0.5))
    if k % 2 == 1:
        put(at, hat(0.3))
    if k % 2 == 0:
        put(at, bass([45, 45, 57, 45, 48, 50, 52, 55][k % 8], 0.22, 0.45))
# 15.3-19.2 the makeover montage: disco with sparkle; dead stop for the mirror
disco(15.3, 19.15, 128, 0.85)
put(15.3, stab([62, 66, 69, 74], 0.5, 0.6))
put(18.9, riser(0.3, 0.4))
# 19.6-21.8 the single tear: a soft, emotional pad
put(19.5, pad([62, 66, 69, 73], 2.3, 0.35))
put(19.5, strings([74, 78, 81], 2.3, 0.15))
# 22.2-31.4 Day 5 at the camp: comic sneaky plucks with dead stops
def sneak(a, b, g=1.0):
    for k, at in grid(a, b, 100, 0.5):
        put(at, pluck([50, 53, 57, 53, 50, 49, 50, 45][k % 8] - 12, 0.15, 0.45 * g))
        if k % 2 == 0:
            put(at, bass([38, 41, 45, 41][(k // 2) % 4], 0.12, 0.35 * g))


sneak(22.2, 24.85)
put(28.8, hit(g=0.6))
for k, at in grid(28.9, 32.0, 160):
    if k % 2 == 0:
        put(at, tom(45 - (k % 8), 0.4))
# 31.8-38.1 Day 6 queue: tiptoe staccato under the crickets
for k, at in grid(32.6, 38.7, 96, 0.5):
    if k % 2 == 0:
        put(at, pluck([45, 48, 52, 48][(k // 2) % 4] - 12, 0.12, 0.4))
    if k % 4 == 3:
        put(at, hat(0.25))
# 38.5-44.4 Day 7 runway night: full disco, hard cut by the headlights
disco(39.3, 45.15)
put(39.3, stab([62, 66, 69, 74], 0.7, 0.75))
put(41.1, stab([64, 67, 71, 76], 0.5, 0.5))
# 44.4-49.5 cliffhanger: suspense drone, then the final hit
t = T(4.4)
put(45.3, (np.sin(2 * np.pi * 36.7 * t) + 0.4 * np.sin(2 * np.pi * 55 * t) + 0.2 * np.sin(2 * np.pi * 77.8 * t)) * np.clip(t / 0.8, 0, 1) * 0.35)
put(46.6, strings([50, 53, 56], 2.0, 0.18, trem=10))
put(49.7, hit((38, 45, 50, 57), 0.8))

# ---------------------------------------------------------------- duck under dialogue
LINES = [(0.2, 1.5), (3.4, 6.3), (7.6, 11.5), (11.55, 13.85), (13.9, 15.65), (16.3, 18.65), (19.45, 21.85), (22.6, 24.7),
         (24.9, 27.1), (27.3, 28.6), (28.8, 31.8), (33.4, 34.8), (34.85, 36.2), (36.25, 39.1), (40.3, 43.45), (43.6, 44.65), (46.8, 48.2), (48.7, 49.65)]
duck = np.ones(N)
tt = np.arange(N) / SR
for a, b in LINES:
    d = np.clip(np.minimum((tt - (a - 0.08)) / 0.08, ((b + 0.15) - tt) / 0.15), 0, 1)
    duck = np.minimum(duck, 1 - 0.55 * d)
out *= duck

out = np.tanh(out * 0.9) * 0.8
fade = np.clip((TOTAL - tt) / 0.3, 0, 1)
out *= fade
w = wave.open('public/gaycamp2/music.wav', 'wb')
w.setnchannels(1)
w.setsampwidth(2)
w.setframerate(SR)
w.writeframes((np.clip(out, -1, 1) * 32767).astype(np.int16).tobytes())
w.close()
print('wrote public/gaycamp2/music.wav', round(len(out) / SR, 2), 's peak', round(float(np.max(np.abs(out))), 2))


# ---------------------------------------------------------------- sound effects
def save(name, x, peak=0.9):
    x = x / (np.max(np.abs(x)) + 1e-9) * peak
    w = wave.open('public/gaycamp2/' + name, 'wb')
    w.setnchannels(1)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes((np.clip(x, -1, 1) * 32767).astype(np.int16).tobytes())
    w.close()


t = T(4.6)  # campfire crackle
cr = band(rng.standard_normal(len(t)), 200, 1500) * 0.15
for at in rng.uniform(0, 4.5, 70):
    i = int(at * SR)
    n = int(0.03 * SR)
    cr[i:i + n] += band(rng.standard_normal(n), 1500, 7000) * np.exp(-np.arange(n) / SR * 120) * rng.uniform(0.3, 1)
save('crackle.wav', cr, 0.6)
t = T(0.18)  # one knock
save('knock.wav', (np.sin(2 * np.pi * 140 * t) + 0.5 * band(rng.standard_normal(len(t)), 300, 2500)) * np.exp(-t * 35))
t = T(0.9)  # door creak
f = 380 + 120 * np.sin(2 * np.pi * 1.3 * t)
save('creak.wav', np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)) * (0.5 + 0.5 * np.sin(2 * np.pi * 23 * t)) * np.sin(np.pi * t / 0.9) * 0.4, 0.5)
t = T(2.6)  # blow-dryer
save('dryer.wav', (band(rng.standard_normal(len(t)), 300, 5000) + 0.3 * np.sin(2 * np.pi * 220 * t)) * np.clip(t / 0.15, 0, 1) * np.clip((2.6 - t) / 0.2, 0, 1), 0.5)
t = T(0.25)  # oil drip
save('drip.wav', np.sin(2 * np.pi * np.cumsum(900 + 1400 * t / 0.25) / SR) * np.exp(-t * 25), 0.6)
t = T(6.3)  # crickets
ck = np.zeros(len(t))
for c, (fr, rate) in enumerate([(4300, 0.9), (4700, 1.3), (3900, 1.1)]):
    on = (np.sin(2 * np.pi * rate * t + c) > 0.3) * (np.sin(2 * np.pi * 28 * t) > 0)
    ck += np.sin(2 * np.pi * fr * t) * on * 0.3
save('crickets.wav', ck, 0.35)
t = T(0.08)  # counter tick
save('tick.wav', np.sin(2 * np.pi * 1800 * t) * np.exp(-t * 60), 0.5)
t = T(2.0)  # truck idle + headlight thunk
save('truck.wav', (np.sin(2 * np.pi * 42 * t) * (0.6 + 0.4 * np.sin(2 * np.pi * 11 * t)) + band(rng.standard_normal(len(t)), 60, 400) * 0.4) * np.clip(t / 0.1, 0, 1) * np.clip((2 - t) / 0.5, 0, 1), 0.6)
print('sfx done')
