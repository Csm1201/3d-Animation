"""Builds the soundtrack for "Bollocks to the Chimney": a plodding sleigh tune made for this short (cut dead when the sleigh
leaves without him), eight voice lines (Santa and his satnav) and the night's work: the kicked chimney, wind and harness
bells, the flattened snowman, the stamp, thirty presents on one street, the fall, and a quiet living room.

Usage: python3 build_audio.py <voice_dir> <out.wav>
voice_dir holds stops/mincepies/next/bollocks/alfie/wankers/arrived/off .mp3 and music_sleigh.mp3. Timings match scene.py.
"""
import importlib.util
import os
import subprocess
import sys
import wave

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location('ep1_audio', os.path.join(HERE, '..', 'fantastic-3d', 'build_audio.py'))
ep1 = importlib.util.module_from_spec(spec); spec.loader.exec_module(ep1)

SR = ep1.SR
DUR = 54.8
N = int(SR * DUR)
ep1.N, ep1.DUR = N, DUR
ep1.mix = np.zeros(N)
mix = ep1.mix
at, add_new, tt, lowpass, highpass = ep1.at, ep1.add, ep1.tt, ep1.lowpass, ep1.highpass
A0, A_LEN, B0, B_LEN = 9.6, 6.9, 28.1, 2.0        # the two reindeer scenes spliced into the first cut (scene.py GAS_F, PLOT_F)
C0, C_LEN = 21.8, 8.8                             # and the smoke break with the elf (ELF_F)
E0 = C0 + A_LEN                                   # where that starts in this cut: 28.7
P0 = B0 + A_LEN + C_LEN                           # and the plot: 43.8


def n(t):
    """First-cut seconds -> seconds in this cut."""
    return t if t < A0 else (t + A_LEN if t < C0 else (t + A_LEN + C_LEN if t < B0 else t + A_LEN + C_LEN + B_LEN))


def add(sig, t0, gain=1.0):
    add_new(sig, n(t0), gain)

rng = np.random.default_rng(1225)

T = dict(hook=2.0, a=9.6, b=15.5, snow=17.0, clip=19.3, stamp=21.8, sack=25.7, bomb=28.1, leave=29.1, chim=30.7, title=37.1)
PIE_PICK, PIE_FLICK, REACH, LOB, SNOW_HIT = 7.55, 8.95, 13.4, 15.05, 15.85
STAMP_T, CLIP_THROW, STAND, GRAB, HEAVE = 20.95, 21.4, 22.5, 23.9, 25.2
JUMP, HANG, CHIM_IN, HEAD_IN, SAT_BONK, BLOW = 28.15, 28.4, 29.6, 31.0, 31.5, 35.1
ROOF, DISH, JAV, CARHIT, DONK = 26.2, 26.5, 26.8, 27.2, 27.8
SAT = 'highpass=f=320,lowpass=f=3600,acompressor=threshold=-18dB:ratio=3'                      # a small speaker on the dash
BOX = 'aecho=0.8:0.5:22|41:0.35|0.22,lowpass=f=4200'                                          # head down in a fireplace
# (file, cue in first-cut seconds, or minus the time in this cut, ffmpeg filter or None, gain)
LINES = [('bastard', -(A0 + 2.5), None, 1.0), ('elf_shift', -(E0 + 3.3), None, .9), ('kevin', -(E0 + 6.2), None, 1.0), ('elf_scream', -(P0 - 2.4 + .35), 'aecho=0.8:0.6:60:0.3', .55), ('stops', 2.2, SAT, .8), ('mincepies', 4.5, None, 1.0), ('next', 9.7, SAT, .8), ('bollocks', 13.3, None, 1.0),
         ('alfie', 17.05, None, 1.0), ('wankers', 21.9, None, 1.0), ('arrived', 31.9, SAT, .85), ('off', 35.25, BOX, 1.0)]


def env(sig, a=.05, r=.1):
    n = len(sig); e = np.minimum(1, np.arange(n) / (a * SR)) * np.minimum(1, (n - np.arange(n)) / (r * SR))
    return sig * e


def noise(d, lo, hi):
    return highpass(lowpass(rng.standard_normal(int(d * SR)), hi), lo)


def load_music(path, start, dur, fade_in=.05, fade_out=.3):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-ss', str(start), '-t', str(dur), '-i', path, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'],
                         capture_output=True, check=True).stdout
    a = np.frombuffer(raw, dtype=np.float32).astype(np.float64)
    return env(a / max(np.sqrt((a ** 2).mean()), 1e-9) * .1, fade_in, fade_out)


def blip(f, d=.12, decay=22):
    t = tt(d)
    return np.sin(2 * np.pi * f * t) * np.exp(-t * decay)


def bell(f=2600, d=.35, decay=14):
    """One small harness bell: a few inharmonic partials."""
    t = tt(d)
    return sum(np.sin(2 * np.pi * f * m * t) * g for m, g in ((1, 1), (1.48, .6), (2.09, .4), (2.76, .25))) * np.exp(-t * decay)


def whistle(d, f0=2400, f1=700):
    """A falling-object whistle."""
    t = tt(d); f = f0 + (f1 - f0) * (t / d) ** 1.3
    return env(np.sin(2 * np.pi * np.cumsum(f) / SR), .03, .03) * (.4 + .6 * t / d)


def rubble(d, bright=1.0):
    n = int(d * SR); sig = np.zeros(n)
    for k in range(int(d * 28)):
        i = int(rng.random() * n * .9); m = min(n - i, int(.09 * SR)); t = np.arange(m) / SR
        sig[i:i + m] += lowpass(rng.standard_normal(m), 600 + 1800 * rng.random() * bright) * np.exp(-t * 45) * (.5 + rng.random())
    return sig * np.linspace(1, .25, n)


def crunch(d=.5):
    t = tt(d)
    return (noise(d, 200, 3500)[: len(t)] * np.exp(-t * 9) * 1.6 + np.sin(2 * np.pi * 60 * t) * np.exp(-t * 12) * 1.4
            + np.sin(2 * np.pi * (900 - 500 * t / d) * t) * np.exp(-t * 14) * .3)


def clang():
    t = tt(.9)
    return sum(np.sin(2 * np.pi * f * t) * g for f, g in ((540, 1), (1270, .7), (2130, .5), (3310, .3))) * np.exp(-t * 6) + noise(.9, 2000, 7000)[: len(t)] * np.exp(-t * 40)


def rustle(d, lo=900, hi=5000):
    t = tt(d)
    return noise(d, lo, hi)[: len(t)] * (.35 + .65 * np.abs(np.sin(2 * np.pi * 7 * t + 3 * np.sin(2 * np.pi * 1.7 * t)))) * np.sin(np.pi * np.linspace(0, 1, len(t)))


def creak(d=.3, f=240):
    t = tt(d)
    return np.sin(2 * np.pi * (f + 90 * np.sin(2 * np.pi * 9 * t)) * t) * np.sin(np.pi * t / d) ** 2


def chime():
    return np.concatenate([blip(1175, .1, 14), blip(1568, .32, 11)])


def glass(d=.6):
    n = int(d * SR); t = np.arange(n) / SR
    sig = noise(d, 2500, 9000)[:n] * np.exp(-t * 7) * 1.4
    for k in range(12):
        f = 1800 + 5200 * rng.random(); t0 = int(rng.random() * .45 * n); t_ = np.arange(n - t0) / SR
        sig[t0:] += np.sin(2 * np.pi * f * t_) * np.exp(-t_ * (18 + 30 * rng.random())) * .35
    return sig


def main():
    voice_dir, out_path = sys.argv[1], sys.argv[2]
    # ---- hook (0-2.0): the kick, slowed down, then the stack comes down at full speed ----
    add(ep1.thud(42, .7), 0, 2.2)
    add(lowpass(np.repeat(ep1.whoosh(.35), 4), 1500), 0, 1.2)
    add(lowpass(np.repeat(rubble(.4), 4)[: int(1.6 * SR)], 1800), .02, .7)
    for k in range(5):
        add(lowpass(np.repeat(bell(2100 + 300 * rng.random(), .2), 3), 3500), .15 + k * .3, .1)
    add(crunch(.5), 1.6, 1.4); add(rubble(.5, 1.4), 1.62, .9)
    add(blip(1900, .25, 14) + noise(.25, 3000, 8000) * np.exp(-tt(.25) * 30), 1.85, .35)              # the chimney pot
    # ---- music: starts as he sits back down, ducked under the talk, cut dead when the sleigh leaves ----
    mp = os.path.join(voice_dir, 'music_sleigh.mp3')
    add_new(load_music(mp, 0, A0 + .12 - 2.36, .15, .01), 2.36, 1.9)                               # stops dead when the reindeer turns round
    add_new(load_music(mp, 7.5, C0 - A0, .3, .25), A0 + A_LEN, 1.9)                                # back for the round; dips for his smoke
    add_new(load_music(mp, 0, C_LEN, .4, .3), E0, .85)                                             # quiet under the smoke break
    add_new(load_music(mp, 19.7, B0 - C0, .3, .01), E0 + C_LEN, 1.9)                               # then stops dead when the lead pair look round
    # ---- bed to the hang: high wind, harness bells at a trot, runners creaking ----
    d = n(JUMP) - 2.0; t = tt(d)
    wind = noise(d, 250, 1400)[: len(t)] * (.6 + .4 * np.sin(2 * np.pi * .23 * t) + .25 * np.sin(2 * np.pi * .61 * t + 1))
    add_new(env(wind, .2, .1), 2.0, .09)
    for k in range(int(d / .42)):
        t0 = 2.1 + k * .42
        if not P0 <= t0 < P0 + B_LEN:                                                        # the team stands still to plot
            add_new(bell(2500 + 250 * (k % 3), .3), t0, .028 if k % 2 else .045)
    # ---- the team, seen at last (2.0-4.47): hooves treading air ----
    for k in range(9):
        add_new(ep1.thud(150 + 30 * (k % 3), .05), 2.1 + k * .26, .22)
    add_new(env(noise(.3, 150, 900), .03, .2), 3.3, .3)
    # ---- the rear reindeer has heard enough (A0): a look, a tail, a long low note; then Santa gets it ----
    g0 = A0
    add_new(creak(.35, 300), g0 + .12, .25); add_new(bell(2300, .4, 8), g0 + .3, .12)               # the head comes round
    add_new(env(noise(.35, 150, 800), .03, .25), g0 + .75, .45)                                    # a snort
    add_new(creak(.25, 420), g0 + 1.4, .2)                                                         # the tail
    d = .75; t = tt(d); f = 82 - 22 * (t / d) + 9 * np.sin(2 * np.pi * 6 * t)
    ph = 2 * np.pi * np.cumsum(f) / SR; fart = lowpass(np.sign(np.sin(ph)) * (.6 + .4 * np.sin(2 * np.pi * 31 * t)), 700) + .25 * noise(d, 200, 1500)[: len(t)]
    add_new(env(fart, .02, .12), g0 + 1.7, .2)
    add_new(ep1.whoosh(.4), g0 + 2.3, .25)                                                         # it arrives
    for t0 in (3.4, 6.2, 10.6, 12.9, 18.2, 20.2):
        add(creak(.35, 180 + 60 * rng.random()), t0, .04)
    add(ep1.thud(90, .2), 2.2, .5); add(creak(.3), 2.25, .1)                                         # he sits
    for t0 in (2.05, 9.55, 31.75):
        add(chime(), t0, .28)                                                                        # satnav chime before each of its lines
    add(env(noise(.18, 1500, 5000), .02, .08), PIE_PICK, .1)                                         # pastry
    add(ep1.whoosh(.15), PIE_FLICK, .35); add(whistle(.45, 2800, 1400), PIE_FLICK + .08, .05); add(blip(700, .08, 50), PIE_FLICK + .6, .12)
    add(rustle(1.3), REACH, .2)                                                                      # rummaging in the sack
    add(ep1.whoosh(.3), LOB, .6)
    add(whistle(SNOW_HIT - T['b'], 2300, 800), T['b'], .16)
    add(lowpass(ep1.splat(), 500), SNOW_HIT, 2.2); add(ep1.thud(55, .3), SNOW_HIT, 1.2); add(blip(1500, .04, 90) + noise(.04, 2000, 6000), SNOW_HIT + .05, .25)   # whump, carrot
    add(env(lowpass(noise(.7, 80, 500), 400), .05, .2) * (1 + np.sin(2 * np.pi * 9 * tt(.7))), SNOW_HIT + .1, .6); add(blip(900, .05, 70), SNOW_HIT + .78, .35)   # head rolls to the gate
    add(env(noise(.15, 2000, 7000), .01, .1), T['snow'], .18)                                        # paper
    add(ep1.thud(110, .14), STAMP_T, 1.5); add(blip(300, .06, 60), STAMP_T, .6)                     # SOCKS
    add(ep1.whoosh(.35), CLIP_THROW, .5)
    for k in range(5):
        add(env(noise(.05, 1500, 6000), .005, .03), CLIP_THROW + .12 + k * .07, .12 * (1 - k * .15))   # it spins away
    add(creak(.3, 200), STAND, .12); add(blip(1300, .02, 200), STAND + .2, .3); add(blip(1100, .02, 200), STAND + .32, .25)   # knees
    add(ep1.thud(100, .12), 23.05, .4); add(ep1.thud(100, .12), 23.4, .4)                            # boots on the seat
    add(rustle(1.2, 500, 4000), GRAB, .35)
    add(rustle(.9, 300, 3500) + rubble(.9) * .6, HEAVE, .6); add(ep1.whoosh(.5), HEAVE, .5)          # the avalanche
    # ---- the street: thirty presents ----
    for k in range(16):
        add(whistle(.5 + .3 * rng.random(), 2000 + 1400 * rng.random(), 700 + 500 * rng.random()), T['sack'] - .15 + .7 * rng.random() + (k % 3) * .35, .035)
    for k in range(22):
        add(ep1.thud(70 + 60 * rng.random(), .15), T['sack'] + .55 + 1.7 * rng.random(), .3 + .3 * rng.random())
    add(crunch(.6), ROOF, 1.5); add(rubble(.6, 1.3), ROOF + .03, .8)
    add(clang(), DISH, .5)
    for k in range(4):
        add(blip(1700 + 400 * rng.random(), .06, 50), DISH + .25 + k * .13, .14)
    t = tt(.5); add(np.sin(2 * np.pi * 180 * t) * np.exp(-t * 20) * 1.2 + np.sin(2 * np.pi * (95 + 12 * np.sin(2 * np.pi * 14 * t)) * t) * np.exp(-t * 6) * .6, JAV, .8)   # thunk, wobble
    add(crunch(.7), CARHIT, 2.2); add(glass(.6), CARHIT + .03, .6)
    add(blip(520, .12, 25), DONK, .7)
    # car alarm: own two-tone pattern, to the end of the chimney shot, then faint through the wall
    d = n(T['chim']) - n(CARHIT + .15); t = tt(d); tone = np.where((t * 3.2) % 1 < .5, np.sin(2 * np.pi * 980 * t), np.sin(2 * np.pi * 740 * t)) * ((t * 6.4) % 1 < .82)
    s0 = n(CARHIT + .15); lvl = np.ones(len(t)); lvl[at(P0 - s0):at(n(T['leave']) - s0)] = .25     # far below while we are up with the team
    add_new(env(lowpass(tone, 3000), .02, .02) * lowpass(lvl, 20), s0, .1)
    # ---- the lead pair agree on something (B0): no music, no bells ----
    # ---- the smoke break (E0): hat rustle, lighter, a long drag, the elf, the shove ----
    add_new(env(noise(.25, 1500, 6000), .02, .15), E0 + .35, .25)                                  # out from under the hat
    for k in range(3):
        add_new(blip(2600, .015, 300) + noise(.015, 3000, 9000), E0 + 1.2 + k * .14, .55)           # the lighter, third time lucky
    add_new(env(noise(.5, 2000, 7000), .05, .3), E0 + 1.6, .05)
    add_new(env(noise(.8, 800, 3000), .3, .1) * np.linspace(.4, 1, int(.8 * SR)), E0 + 1.7, .25)    # the drag
    add_new(env(noise(1.0, 400, 2500), .1, .6), E0 + 2.5, .3)                                     # and out
    t = tt(.6); add_new(env(np.sin(2 * np.pi * np.cumsum(420 + 260 * np.sin(2 * np.pi * 1.8 * t) - 150 * t) / SR) * (1 + .5 * np.sin(2 * np.pi * 7 * t)), .08, .25), E0 + 2.4, .12)   # the eyes go round
    add_new(ep1.whoosh(.25), E0 + 3.0, .4); add_new(bell(3100, .4, 9), E0 + 3.05, .16)              # up he pops
    add_new(env(noise(.5, 400, 2500), .05, .3), E0 + 5.7, .2)                                      # in his face
    for k in range(3):
        add_new(env(noise(.09, 900, 3500), .01, .05), E0 + 6.1 + k * .3, .22)                      # small coughs
    add_new(ep1.thud(120, .1), E0 + 7.5, .7); add_new(bell(3100, .3, 12), E0 + 7.52, .14); add_new(ep1.thud(90, .12), E0 + 7.85, .5)   # hat, then elf, back down
    add_new(blip(900, .04, 80) + noise(.04, 1500, 5000), E0 + 8.4, .3)                             # ptoo
    add_new(bell(3100, .3, 10), P0 - 2.4 + 1.3, .2); add_new(ep1.thud(140, .1), P0 - 2.4 + 1.3, .6)  # an elf meets a roof
    add_new(lowpass(ep1.splat(), 600), P0 - 2.4 + 1.85, .7)                                        # and another the snow
    p0 = P0
    add_new(bell(2400, .3, 10), p0 + .15, .1); add_new(bell(2700, .3, 10), p0 + .3, .08)             # heads round
    add_new(env(noise(.25, 150, 800), .03, .18), p0 + .85, .4)                                     # a snort between them
    add_new(bell(2500, .25, 12), p0 + 1.2, .1); add_new(bell(2800, .25, 12), p0 + 1.36, .1)          # two nods
    for k in range(2):
        add_new(ep1.thud(170, .05), p0 + 1.72 + k * .13, .4)                                       # a hoof
    d = 2.6; t = tt(d); tone = np.where((t * 3.2) % 1 < .5, np.sin(2 * np.pi * 980 * t), np.sin(2 * np.pi * 740 * t)) * ((t * 6.4) % 1 < .82)
    add(env(lowpass(lowpass(tone, 500), 500), .02, 1.2), T['chim'], .05)
    # ---- it leaves without him ----
    t = tt(.05); add(noise(.05, 1500, 8000)[: len(t)] * np.exp(-t * 70) * 2, JUMP, .8)               # reins crack
    add(env(noise(.3, 150, 900), .03, .2), JUMP + .03, .5)                                           # a snort
    for k in range(12):
        g = .5 * np.exp(-k * .22)
        add(ep1.thud(160, .05), JUMP + .06 + k * .055, g); add(bell(2700, .2), JUMP + .06 + k * .055, .08 * g)
    add(env(noise(1.6, 300, 1200), .05, .4), HANG, .05)                                              # only the wind
    add(whistle(CHIM_IN - 28.7, 1500, 450), 28.7, .2)                                                # a deeper whistle: him
    add(whistle(.5, 2600, 1300), 28.85, .05)
    add(ep1.thud(48, .5), CHIM_IN, 2.4); add(lowpass(ep1.bonk(), 700), CHIM_IN, 1.2); add(env(noise(.5, 300, 2500), .01, .4), CHIM_IN + .02, .5)   # hollow brick thud, soot
    for t0 in (CHIM_IN + .3, CHIM_IN + .62):
        add(env(noise(.09, 400, 2200), .01, .05), t0, .4)                                            # boot scuffs
    add(env(noise(.08, 300, 1500), .01, .05), 30.42, .25); add(bell(2900, .5, 9), 30.44, .1)         # the hat lands
    # ---- interior ----
    d = T['title'] - T['chim']
    add(env(noise(d, 60, 300), .2, .2), T['chim'], .02)
    for k in range(int(d / .5) + 3):
        add(blip(2300 if k % 2 else 1900, .02, 220), T['chim'] + .1 + k * .5, .1)                    # a clock
    for k in range(8):
        add(env(noise(.03, 800, 4000), .003, .02), T['chim'] + .05 + k * .03 + .02 * rng.random(), .08)   # soot in the grate
    add(ep1.thud(60, .35), HEAD_IN, 1.8); add(env(noise(.25, 200, 1500), .01, .2), HEAD_IN + .01, .4)
    for k, t0 in enumerate((SAT_BONK - .33, SAT_BONK - .22, SAT_BONK - .12)):
        add(blip(1400 + 500 * k, .03, 120) + noise(.03, 1500, 5000), t0, .18)                        # plastic down the flue
    add(ep1.bonk(), SAT_BONK, .9)
    for k, t0 in enumerate((SAT_BONK + .32, SAT_BONK + .48, SAT_BONK + .58)):
        add(blip(1800 - 200 * k, .04, 90) + noise(.04, 1500, 5000), t0, .3 - .08 * k)                # onto the hearth
    add(env(noise(.3, 500, 3000), .03, .2), BLOW, .3)                                                # he blows the beard clear
    mix[:] = np.tanh(mix / 2.2) * 2.2                                                             # soft-clip the big hits so the quiet parts are not buried
    voice = np.zeros(N)
    for name, t0, flt, gain in LINES:
        cmd = ['ffmpeg', '-v', 'error', '-i', os.path.join(voice_dir, f'{name}.mp3')] + (['-af', flt] if flt else []) + ['-f', 'f32le', '-ac', '1', '-ar', str(SR), '-']
        raw = subprocess.run(cmd, capture_output=True, check=True).stdout
        v = np.frombuffer(raw, dtype=np.float32).astype(np.float64)
        v = v / max(np.abs(v).max(), 1e-9) * gain
        i = at(n(t0) if t0 >= 0 else -t0); v = v[: N - i]
        voice[i:i + len(v)] += v
    active = (np.abs(voice) > .02).astype(float)
    win = int(.12 * SR)
    active = np.convolve(active, np.ones(win) / win, mode='same') > .02
    duck = lowpass(np.where(active, .3, 1.0), 12)
    voice_gain = .7 * np.abs(mix).max() / max(np.abs(voice).max(), 1e-9)
    mix[:] = mix * duck + voice * voice_gain

    peak = np.abs(mix).max()
    pcm = (np.clip(mix / peak * .89, -1, 1) * 32767).astype(np.int16)
    with wave.open(out_path, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
    print(f'wrote {out_path} ({DUR}s, peak normalised from {peak:.2f})')


if __name__ == '__main__':
    main()
