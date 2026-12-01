"""Builds the soundtrack for Ep. 4 "The Bank": lobby muzak while the bank is calm, a heist-funk track from the moment the
player walks in, the rubber stamp, the hold-up, the vault door being dragged out, banknotes in the air and the one voice line. Reuses the synth helpers from Ep. 1 (animations/fantastic-3d/build_audio.py).

Usage: python3 build_audio.py <voice_dir> <out.wav>
voice_dir holds sake.mp3 and the two music tracks (music_lobby.mp3, music_heist.mp3). Timings match T, LINES and STAMPS in scene.py.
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
DUR = 17.3
N = int(SR * DUR)
ep1.N, ep1.DUR = N, DUR
ep1.mix = np.zeros(N)
mix = ep1.mix
at, add, tt, lowpass, highpass = ep1.at, ep1.add, ep1.tt, ep1.lowpass, ep1.highpass
rng = np.random.default_rng(41)

T = dict(hookEnd=2.0, rewindEnd=2.6, enter=4.2, rip=11.2, quiet=13.5, title=16.4)
LINES = [('sake', 6.0)]
STAMPS = [2.95, 3.65, 9.55, 10.25, 10.95, 11.65, 12.35, 13.05, 14.45]


def load_music(path, start, dur, fade_in=.05, fade_out=.3):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-ss', str(start), '-t', str(dur), '-i', path, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'],
                         capture_output=True, check=True).stdout
    a = np.frombuffer(raw, dtype=np.float32).astype(np.float64)
    a = a / max(np.sqrt((a ** 2).mean()), 1e-9) * .1                # same loudness for every track
    return env(a, fade_in, fade_out)


def env(sig, a=.05, r=.1):
    n = len(sig); e = np.minimum(1, np.arange(n) / (a * SR)) * np.minimum(1, (n - np.arange(n)) / (r * SR))
    return sig * e


def stamp(low=1.0):
    """Rubber stamp on a pad of paper: a short woody knock."""
    t = tt(.16)
    return (np.sin(2 * np.pi * 150 * low * t) * np.exp(-t * 38) + lowpass(rng.standard_normal(len(t)), 1800 * low) * np.exp(-t * 70) * .8)


def scrape(d, low=1.0):
    """A ton of steel dragged over a tiled floor."""
    t = tt(d)
    n = highpass(lowpass(rng.standard_normal(len(t)), 2400 * low), 300 * low) * (.7 + .3 * np.sin(2 * np.pi * 23 * low * t))
    tone = np.sin(2 * np.pi * (410 * low + 25 * np.sin(2 * np.pi * 5 * t)) * t) * .35 + np.sin(2 * np.pi * 96 * low * t) * .5
    return n + tone


def flutter(d, rate=11.0):
    """Banknotes in the air."""
    t = tt(d)
    return highpass(lowpass(rng.standard_normal(len(t)), 5200), 1700) * (.35 + .65 * np.maximum(0, np.sin(2 * np.pi * rate * t + 2 * np.sin(2 * np.pi * 1.3 * t))) ** 3)


def engine(d, f0, f1):
    t = tt(d); f = np.linspace(f0, f1, len(t)); ph = np.cumsum(f) / SR
    s = (2 * (ph % 1) - 1) + .6 * (2 * ((ph * 2.01) % 1) - 1)
    return lowpass(s + .2 * rng.standard_normal(len(t)), 700)          # heard through the front doors


def step():
    t = tt(.07)
    return lowpass(rng.standard_normal(len(t)), 1100) * np.exp(-t * 55) * 1.6


def blip(f, d=.12, decay=22):
    t = tt(d)
    return np.sin(2 * np.pi * f * t) * np.exp(-t * decay)


def clang(d=.9):
    t = tt(d)
    s = sum(np.sin(2 * np.pi * f * t) * np.exp(-t * dk) for f, dk in ((212, 5), (447, 7), (893, 9), (1340, 12), (2210, 16)))
    return s + lowpass(rng.standard_normal(len(t)), 3000) * np.exp(-t * 30) * 2


def main():
    voice_dir, out_path = sys.argv[1], sys.argv[2]
    # hook: the vault door sliding through the lobby, slowed down
    add(env(scrape(T['hookEnd'], .45), .01, .08), 0, .5)
    add(env(flutter(T['hookEnd'], 4.0), .01, .1), 0, .3)
    add(stamp(.6), 1.88, .7)
    add(ep1.tape_rewind(), T['hookEnd'], .35)
    # music that follows the scene: heist funk under the hook, muzak while the bank is calm, the heist track from the moment
    # the player walks in (ducked while the door goes), and the muzak again once the lobby is quiet
    lobby, heist = os.path.join(voice_dir, 'music_lobby.mp3'), os.path.join(voice_dir, 'music_heist.mp3')
    add(load_music(heist, 12.0, T['hookEnd'], .02, .08), 0, 1.5)
    add(load_music(lobby, 2.0, T['enter'] - T['rewindEnd'] + .05, .15, .05), T['rewindEnd'], 1.9)
    t = tt(.22); add(highpass(rng.standard_normal(len(t)), 900) * np.sin(2 * np.pi * (900 - 2600 * t) * t) * np.exp(-t * 9), T['enter'] - .08, .3)   # needle scratch
    h = load_music(heist, 0, T['quiet'] - T['enter'] + .3, .03, .5)
    lvl = np.ones(len(h)); lvl[at(T['rip'] - .25 - T['enter']):] = .55
    add(h * lowpass(lvl, 4), T['enter'], 2.2)
    add(load_music(lobby, 3.0, T['title'] - T['quiet'] + .3, .4, .4), T['quiet'] + .15, 1.7)
    for k in range(int((T['enter'] - T['rewindEnd']) / .5) + 1):
        add(blip(2100 if k % 2 else 1750, .03, 160), T['rewindEnd'] + .15 + k * .5, .1)
    for ts in STAMPS:
        add(stamp(), ts, .75 if ts < T['rip'] or ts > T['quiet'] else .5)
    # the player walks in: door chime, footsteps, the gun
    add(blip(880, .5, 6), T['enter'] - .1, .22); add(blip(660, .6, 5), T['enter'] + .12, .22)
    for k in range(4):
        add(step(), T['enter'] + .15 + k * .26, .38)
    for dt_, f in ((0, 3100), (.09, 2300)):                                   # the gun comes up: click-clack
        add(blip(f, .05, 70) + lowpass(rng.standard_normal(int(.05 * SR)), 5000) * np.exp(-tt(.05) * 90) * .8, 5.3 + dt_, .45)
    for k in range(7):                                                       # the customer runs for it
        add(step(), 5.85 + k * .15, .3 * (1 - k / 9))
    t = tt(.3); add(highpass(lowpass(rng.standard_normal(len(t)), 1400), 300) * np.sin(np.pi * np.linspace(0, 1, len(t))), 7.5, .12)   # rummaging under the counter
    add(ep1.thud(110, .12), 8.36, .5); add(stamp(.7), 8.37, .4)               # the cash lands on the counter
    add(ep1.whoosh(.2), 8.78, .2)                                              # ...and is gone
    for k in range(8):                                                       # off to the vault
        add(step(), 9.15 + k * .18, .36)
    add(blip(2900, .25, 14), 10.78, .3); add(blip(1900, .2, 18), 10.8, .25)   # the hook on the vault wheel
    # the car outside, the rope, the door
    add(env(engine(2.9, 70, 210), .25, 1.2), T['rip'] - .75, .5)
    add(ep1.pluck(98, .5), T['rip'] - .3, .6); add(ep1.pluck(147, .4), T['rip'] - .28, .4)
    add(clang(), T['rip'], .6)
    add(ep1.thud(60, .4), T['rip'] + .02, .9)
    add(env(scrape(1.0), .02, .25), T['rip'] + .08, .55)
    add(ep1.whoosh(.5), T['rip'] + .55, .5)
    add(env(flutter(3.4), .1, 1.6), T['rip'] + .1, .34)
    # after: the note, the last stamp, the sign, a sip
    q = T['quiet']
    add(env(highpass(lowpass(rng.standard_normal(int(.6 * SR)), 1500), 500), .1, .2), q + 1.38, .14)      # the sign sliding over marble
    add(blip(520, .05, 60), q + 2.02, .25)
    t = tt(.5); slurp = highpass(lowpass(rng.standard_normal(len(t)), 2600), 700) * (.5 + .5 * np.sin(2 * np.pi * 31 * t)) * np.sin(np.pi * np.linspace(0, 1, len(t)))
    add(slurp, q + 2.42, .22)
    add(ep1.whoosh(.4), T['title'] - .1, .3)
    for k, f in enumerate([523.3, 659.3, 784.0, 1046.5]):     # title sting, as Eps. 1-3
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
    out = mix / peak * .89
    pcm = (np.clip(out, -1, 1) * 32767).astype(np.int16)
    with wave.open(out_path, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
    print(f'wrote {out_path} ({DUR}s, peak normalised from {peak:.2f})')


if __name__ == '__main__':
    main()
