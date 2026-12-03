"""Builds the soundtrack for Ep. 6 "The Respray": a 70s cop-show funk track made for this episode, five voice lines and
the garage (car rolling in, spray gun, sirens, the shooting, paint everywhere).

Usage: python3 build_audio.py <voice_dir> <out.wav>
voice_dir holds again/gun/spraygun/radio/there .mp3 and music_funk.mp3. Timings match T and LINES in scene.py.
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
DUR = 16.7
N = int(SR * DUR)
ep1.N, ep1.DUR = N, DUR
ep1.mix = np.zeros(N)
mix = ep1.mix
at, add, tt, lowpass, highpass = ep1.at, ep1.add, ep1.tt, ep1.lowpass, ep1.highpass
rng = np.random.default_rng(66)

T = dict(hookEnd=2.0, rewindEnd=2.5, arrive=2.5, spray=4.8, cops=6.8, npc=8.6, fire=10.6, after=12.2, title=15.8)
# (file, cue, seconds to skip at the start of the file, radio effect)
LINES = [('again', 2.55, 0, False), ('gun', 7.4, 0, False), ('spraygun', 8.6, 0, False), ('radio', 12.5, 1.3, True), ('there', 13.6, 0, False)]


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


def main():
    voice_dir, out_path = sys.argv[1], sys.argv[2]
    # music: the hook gets the loudest bar; under the story it sits back, and it drops when he is on the floor
    m = load_music(os.path.join(voice_dir, 'music_funk.mp3'), 0, T['title'] + .3, .01, .4)
    lvl = np.ones(len(m)); lvl[at(T['hookEnd']):at(T['rewindEnd'])] = .15; lvl[at(T['rewindEnd']):] = .8; lvl[at(T['after']):] = .5
    add(m * lowpass(lvl, 8), 0, 2.2)
    # hook: the shooting, slowed down
    for k, t0 in enumerate((.08, .7, 1.3, 1.8)):
        add(shot(2.4), t0, .75)
    for t0 in (.3, .9, 1.5):
        add(lowpass(ep1.splat(), 700), t0, .35)
    add(ep1.tape_rewind(), T['hookEnd'], .5)
    # arrive: a sip, the car rolls in and stops, sirens a long way off
    t = tt(.4); add(noise(.4, 700, 2600) * (.5 + .5 * np.sin(2 * np.pi * 31 * t)) * np.sin(np.pi * np.linspace(0, 1, len(t))), 2.62, .14)
    add(ep1.engine(1.5, 190, 60), T['arrive'], .5)
    t = tt(.35); add(env(np.sin(2 * np.pi * (1500 - 500 * t / .35) * t) * .5 + noise(.35, 1200, 4000) * .5, .02, .15), 3.45, .3)   # tyres
    far = lowpass(siren(3.0), 900) * np.linspace(.15, 1, int(3.0 * SR))
    add(far, 3.8, .09)
    # spray: hiss, and the five stars popping off one by one
    add(env(noise(1.5, 2500, 9000), .04, .12), 5.1, .22)
    for i in range(5):
        add(blip(1320 * 2 ** (-i / 6), .14, 26) + blip(2640 * 2 ** (-i / 6), .14, 40) * .4, 5.45 + i * .24, .3)
    # the officers: brakes outside, boots, two guns coming up
    add(env(siren(.9), .05, .3), 6.05, .16)
    for k in range(6):
        add(step(), 6.85 + k * .08, .4)
    for t0 in (7.22, 7.3):
        add(blip(2100, .03, 160) + noise(.03, 2000, 6000)[: int(.03 * SR)] * .5, t0, .35)
    # the shooting: two guns, paint cans going, him hitting the shelf
    k = 0; t0 = 10.75
    while t0 < 11.85:
        add(shot(), t0 + (.05 if k % 2 else 0), .95); t0 += .13 / 2 * (2 if k % 2 else 1.6); k += 1
    for t0 in (10.93, 11.05, 11.2, 11.38, 11.5, 11.7):
        add(ep1.splat(), t0, .4)
    for t0 in (11.0, 11.25, 11.45):
        add(blip(900 + 600 * rng.random(), .09, 30) + noise(.09, 1500, 5000)[: int(.09 * SR)] * .6, t0, .3)       # cans
    add(ep1.thud(60, .35), 11.6, 1.0)
    for t0 in (11.75, 11.9, 12.02):                                    # cans rolling off the shelf
        add(blip(700 + 300 * rng.random(), .12, 20), t0, .2)
    # after: the car leaves with a toot of thanks, paint drips, a sip
    add(ep1.engine(1.1, 80, 240) * np.linspace(1, .2, int(1.1 * SR)), 12.05, .32)
    for t0 in (12.2, 12.36):
        add(env(np.sin(2 * np.pi * 440 * tt(.1)) + np.sin(2 * np.pi * 554 * tt(.1)), .01, .02), t0, .13)
    for t0 in (12.9, 13.5, 14.3, 15.2):
        add(blip(1500, .04, 70) * .6, t0, .1)
    t = tt(.5); add(noise(.5, 700, 2600) * (.5 + .5 * np.sin(2 * np.pi * 31 * t)) * np.sin(np.pi * np.linspace(0, 1, len(t))), 12.6, .14)
    add(ep1.whoosh(.4), T['title'] - .1, .3)
    for k, f in enumerate([523.3, 659.3, 784.0, 1046.5]):     # title sting, as Eps. 1-5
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
