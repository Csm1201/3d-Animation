"""Builds the soundtrack for Ep. 5 "The Follower": a sneaky pizzicato track made for this episode, one voice line and the
sound of each part of his day (toothbrush, bus stop, office, treadmills, bedroom).

Usage: python3 build_audio.py <voice_dir> <out.wav>
voice_dir holds mission.mp3 and music_sneak.mp3. Timings match T and LINES in scene.py.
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
DUR = 14.8
N = int(SR * DUR)
ep1.N, ep1.DUR = N, DUR
ep1.mix = np.zeros(N)
mix = ep1.mix
at, add, tt, lowpass, highpass = ep1.at, ep1.add, ep1.tt, ep1.lowpass, ep1.highpass
rng = np.random.default_rng(55)

T = dict(bath=0.0, bus=2.2, office=4.4, gym=7.4, bed=9.7, bed2=12.5, lamp=13.3, title=13.9)
LINES = [('mission', 5.2)]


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


def glide(d, f0, f1):
    """Slide whistle."""
    t = tt(d); f = np.linspace(f0, f1, len(t)); ph = np.cumsum(f) / SR
    return env(np.sin(2 * np.pi * ph) + .25 * np.sin(4 * np.pi * ph), .03, .08)


def step():
    t = tt(.07)
    return lowpass(rng.standard_normal(len(t)), 1100) * np.exp(-t * 55) * 1.6


def squeak(d=.22):
    """Trousers sliding along a bench."""
    t = tt(d)
    return env(noise(d, 600, 2600) * .7 + np.sin(2 * np.pi * (500 + 900 * t / d) * t) * .25, .02, .06)


def main():
    voice_dir, out_path = sys.argv[1], sys.argv[2]
    # music: one track for the whole day, quieter once the lamp goes off
    m = load_music(os.path.join(voice_dir, 'music_sneak.mp3'), 0, T['title'] + .2, .02, .4)
    lvl = np.ones(len(m)); lvl[at(T['lamp']):] = .45
    add(m * lowpass(lvl, 5), 0, 2.0)
    # bathroom: brushing, stops when he notices, starts again
    def brushing(t0, t1, gain):
        d = t1 - t0; t = tt(d)
        add(env(noise(d, 1800, 5200) * (.5 + .5 * np.sign(np.sin(2 * np.pi * 8.5 * t))), .02, .05), t0, gain)
    brushing(0, .95, .16); brushing(1.75, 2.2, .13)
    # bus stop: street air, a sip, the two of them sliding along the bench
    add(env(noise(2.2, 80, 500), .1, .1), T['bus'], .1)
    t = tt(.4); add(noise(.4, 700, 2600) * (.5 + .5 * np.sin(2 * np.pi * 31 * t)) * np.sin(np.pi * np.linspace(0, 1, len(t))), T['bus'] + .15, .16)
    for t0 in (.55, 1.3, 1.75):
        add(squeak(), T['bus'] + t0, .3)
    # office: typing, the hood rising behind him (slide whistle), sinking again
    o = T['office']
    for k in range(11):
        add(blip(2400 + 500 * rng.random(), .025, 180) + noise(.025, 1500, 5000)[: int(.025 * SR)] * .3, o + .05 + k * .085 + .02 * rng.random(), .16)
    add(env(noise(3.0, 60, 220), .1, .1), o, .08)                       # air conditioning
    add(glide(.7, 330, 760), o + .3, .12); add(glide(.3, 700, 300), o + 2.65, .1)
    # gym: treadmills, his jog and the player's sprint, then the player goes off the back
    g = T['gym']
    add(env(noise(2.3, 90, 380) + .3 * np.sin(2 * np.pi * 58 * tt(2.3)), .05, .1), g, .16)
    for k in range(9):
        add(step(), g + .05 + k * .26, .26)
    for k in range(9):
        add(step(), g + .02 + k * .15, .32)
    add(ep1.whoosh(.3), g + 1.33, .4)
    add(ep1.thud(70, .3), g + 1.72, .8)
    t = tt(.6); add(sum(np.sin(2 * np.pi * f * t) * np.exp(-t * dk) for f, dk in ((310, 9), (640, 12), (1270, 16))) + noise(.6, 500, 3000) * np.exp(-t * 25), g + 1.74, .35)
    # bedroom: night, something sliding out from under the bed, two pats on the duvet, lights out
    b = T['bed']
    for k in range(14):
        add(blip(4300, .03, 90), b + .1 + k * .29, .035); add(blip(4300, .03, 90), b + .16 + k * .29, .03)      # crickets
    add(env(noise(.7, 200, 1200) * (.6 + .4 * np.sin(2 * np.pi * 9 * tt(.7))), .05, .1), b + .8, .22)
    for t0 in (2.26, 2.52):
        add(ep1.thud(120, .1), b + t0, .35)
    add(ep1.whoosh(.2), T['bed2'] - .08, .25)
    add(blip(1800, .03, 150), T['lamp'], .5); add(blip(900, .05, 90), T['lamp'] + .01, .35)                     # lamp switch
    add(ep1.whoosh(.4), T['title'] - .1, .3)
    for k, f in enumerate([523.3, 659.3, 784.0, 1046.5]):     # title sting, as Eps. 1-4
        add(ep1.pluck(f, 1.0), T['title'] + k * .03, .5)

    voice = np.zeros(N)
    for name, t0 in LINES:
        v = ep1.load_voice(os.path.join(voice_dir, f'{name}.mp3')); i = at(t0); v = v[: N - i]
        voice[i:i + len(v)] += v
    active = (np.abs(voice) > .01).astype(float)
    win = int(.12 * SR)
    active = np.convolve(active, np.ones(win) / win, mode='same') > .02
    duck = lowpass(np.where(active, .32, 1.0), 12)
    voice_gain = 1.1 * np.abs(mix).max() / max(np.abs(voice).max(), 1e-9)
    mix[:] = mix * duck + voice * voice_gain

    peak = np.abs(mix).max()
    pcm = (np.clip(mix / peak * .89, -1, 1) * 32767).astype(np.int16)
    with wave.open(out_path, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
    print(f'wrote {out_path} ({DUR}s, peak normalised from {peak:.2f})')


if __name__ == '__main__':
    main()
