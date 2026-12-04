"""Builds the soundtrack for Ep. 7 "The Jet": an 80s fighter-pilot rock theme made for this episode, four voice lines and
the base (parachute, alarm, engines spooling up, the take-off, the wing off the back of his head, what is left afterwards).

Usage: python3 build_audio.py <voice_dir> <out.wav>
voice_dir holds break/again/radio/think .mp3 and music_jet.mp3. Timings match T and LINES in scene.py.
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
DUR = 17.1
N = int(SR * DUR)
ep1.N, ep1.DUR = N, DUR
ep1.mix = np.zeros(N)
mix = ep1.mix
at, add, tt, lowpass, highpass = ep1.at, ep1.add, ep1.tt, ep1.lowpass, ep1.highpass
rng = np.random.default_rng(77)

T = dict(hookEnd=2.0, rewindEnd=2.5, arrive=2.5, land=5.4, npc=7.6, takeoff=10.6, after=12.3, title=16.2)
TOUCH, ROLL, PASS = 6.0, 10.45, 11.405
# (file, cue, seconds to skip at the start of the file, radio effect)
LINES = [('break', 2.5, .5, False), ('again', 7.5, 0, False), ('radio', 12.4, 0, True), ('think', 14.35, 0, False)]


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


def shot(slow=1.0):
    d = .22 * slow; t = tt(d)
    crack = noise(d, 300, 6000 / slow) * np.exp(-t * 38 / slow) * 2.2
    body = np.sin(2 * np.pi * (110 / slow) * t) * np.exp(-t * 22 / slow)
    return crack + body


def siren(d):
    t = tt(d); f = 700 + 260 * np.sin(2 * np.pi * 1.4 * t); ph = 2 * np.pi * np.cumsum(f) / SR
    return np.sin(ph) + .25 * np.sin(3 * ph)


def step():
    t = tt(.07)
    return lowpass(rng.standard_normal(len(t)), 1100) * np.exp(-t * 55) * 1.6


def roar(d, peak, lo=50, hi=1800):
    """Jet noise that swells to `peak` (seconds in) and falls away."""
    n = int(d * SR); t = np.arange(n) / SR
    e = np.where(t < peak, (t / peak) ** 2.2, np.exp(-(t - peak) * 2.6))
    return (noise(d, lo, hi)[:n] * 1.4 + noise(d, 1500, 6000)[:n] * .5 * e) * e


def main():
    voice_dir, out_path = sys.argv[1], sys.argv[2]
    # music: loudest under the hook, back under the story, low once the jet has gone
    m = load_music(os.path.join(voice_dir, 'music_jet.mp3'), 0, T['title'] + .3, .01, .4)
    lvl = np.ones(len(m)); lvl[at(T['hookEnd']):at(T['rewindEnd'])] = .15; lvl[at(T['rewindEnd']):] = .7; lvl[at(T['after']):] = .42
    add(m * lowpass(lvl, 8), 0, 2.2)
    # hook: the jet going over him, slowed down
    add(lowpass(roar(2.0, 1.0, 30, 700), 900), 0, 3.0)
    add(lowpass(ep1.bonk(), 1500), .1, .9)                                   # the wing meets his head
    add(ep1.tape_rewind(), T['hookEnd'], .5)
    # arrive: wind over the apron, the canopy flapping on its way down
    add(env(noise(3.0, 200, 1200), .4, .5), T['arrive'], .05)
    for k in range(7):
        add(env(noise(.16, 300, 1800), .02, .1), 2.9 + k * .42 + .05 * rng.random(), .09 + .012 * k)
    t = tt(.4); add(noise(.4, 700, 2600) * (.5 + .5 * np.sin(2 * np.pi * 31 * t)) * np.sin(np.pi * np.linspace(0, 1, len(t))), 5.55, .13)   # a sip
    # the landing: a thump in the cockpit, four stars, the alarm
    add(ep1.thud(80, .25), TOUCH, .7)
    add(env(noise(.5, 300, 2500), .01, .4), TOUCH + .05, .12)                 # the canopy coming down
    for i in range(4):
        add(blip(880 * 2 ** (i / 6), .14, 26) + blip(1760 * 2 ** (i / 6), .14, 40) * .4, TOUCH + .25 + i * .16, .3)
    t = tt(4.1); kl = np.sign(np.sin(2 * np.pi * 2.2 * t)); f = np.where(kl > 0, 620, 470); ph = 2 * np.pi * np.cumsum(f) / SR
    add(env(lowpass(np.sin(ph) + .3 * np.sin(2 * ph), 1800), .05, .3), TOUCH + .3, .05)
    # engines spooling up behind him
    t = tt(3.6); f = 250 * (7 ** (t / 3.6)); ph = 2 * np.pi * np.cumsum(f) / SR
    add(env(np.sin(ph) * .5 + noise(3.6, 800, 5000)[: len(t)] * .5 * (t / 3.6), .6, .1) * (.3 + .7 * t / 3.6), 6.9, .08)
    # the take-off: it goes over his head, then everything that was standing goes with it
    add(roar(2.3, PASS - ROLL + .05), ROLL, 3.2)
    add(ep1.whoosh(.5), PASS - .2, .7)
    add(ep1.bonk(), PASS, 1.3)                                                 # the wing meets his head
    t = tt(.9); f = 500 + 1300 * np.sin(np.pi * t / .9) ** 1.5; ph = 2 * np.pi * np.cumsum(f) / SR
    add(env(np.sin(ph), .03, .1), PASS + .06, .16)                             # up he goes
    add(ep1.thud(70, .3), PASS + 1.05, 1.0)                                    # and down again, sitting
    add(ep1.thud(55, .4), PASS + .45, .8)                                      # the hut
    for k in range(5):
        add(blip(500 + 500 * rng.random(), .1, 25) + noise(.1, 1000, 4000)[: int(.1 * SR)] * .5, 11.1 + k * .06, .35)   # the barrier snapping
    add(env(noise(.25, 400, 5000), .003, .2) * 1.5, 11.1, .8)
    for t0 in (12.05, 12.2, 12.38):
        add(blip(420 + 300 * rng.random(), .09, 30) + noise(.09, 800, 3000)[: int(.09 * SR)] * .5, t0, .2)             # pieces of it landing
    # after: wind, bits still landing, a sip of nothing, radio static
    add(env(noise(3.5, 150, 900), .1, 1.5), T['after'], .05)
    for t0 in (12.5, 12.95, 13.9):
        add(blip(700 + 500 * rng.random(), .08, 30), t0, .1)
    t = tt(.5); add(noise(.5, 900, 3200) * (.5 + .5 * np.sin(2 * np.pi * 37 * t)) * np.sin(np.pi * np.linspace(0, 1, len(t))), 12.7, .13)   # an empty straw noise
    add(env(noise(.12, 2000, 6000), .005, .05), LINES[2][1] - .1, .15)
    add(ep1.whoosh(.4), T['title'] - .1, .3)
    for k, f in enumerate([523.3, 659.3, 784.0, 1046.5]):     # title sting, as Eps. 1-6
        add(ep1.pluck(f, 1.0), T['title'] + k * .03, .5)

    voice = np.zeros(N)
    for name, t0, skip, radio in LINES:
        raw = subprocess.run(['ffmpeg', '-v', 'error', '-ss', str(skip), '-i', os.path.join(voice_dir, f'{name}.mp3'), '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'],
                             capture_output=True, check=True).stdout
        v = np.frombuffer(raw, dtype=np.float32).astype(np.float64)
        v = v / max(np.abs(v).max(), 1e-9)
        if radio:
            v = np.tanh(highpass(lowpass(v, 2800), 500) * 3) * .7 + rng.standard_normal(len(v)) * .01
        i = at(t0); v = v[: N - i]
        voice[i:i + len(v)] += v
    active = (np.abs(voice) > .02).astype(float)
    win = int(.12 * SR)
    active = np.convolve(active, np.ones(win) / win, mode='same') > .02
    duck = lowpass(np.where(active, .3, 1.0), 12)
    voice_gain = 1.1 * np.abs(mix).max() / max(np.abs(voice).max(), 1e-9)
    mix[:] = mix * duck + voice * voice_gain

    peak = np.abs(mix).max()
    pcm = (np.clip(mix / peak * .89, -1, 1) * 32767).astype(np.int16)
    with wave.open(out_path, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
    print(f'wrote {out_path} ({DUR}s, peak normalised from {peak:.2f})')


if __name__ == '__main__':
    main()
