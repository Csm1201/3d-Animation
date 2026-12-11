"""Builds the soundtrack for Ep. 8 "The Inside Job": tiptoe heist jazz made for this episode (cut dead by the car), five voice
lines and the bank (stamps, the coffee, the cash, the car through the doors, the tumble through the glass, the alarm, one shot).

Usage: python3 build_audio.py <voice_dir> <out.wav>
voice_dir holds late/quit/bollocks/notquit/shutup .mp3 and music_heist.mp3. Timings match scene.py.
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
DUR = 18.15
N = int(SR * DUR)
ep1.N, ep1.DUR = N, DUR
ep1.mix = np.zeros(N)
mix = ep1.mix
at, add, tt, lowpass, highpass = ep1.at, ep1.add, ep1.tt, ep1.lowpass, ep1.highpass
rng = np.random.default_rng(77)

T = dict(hookEnd=2.0, rewindEnd=2.5, title=17.25)
HIT, SMASH, THRU, LAND, SHOT = 9.9, 9.568, 11.1, 11.55, 17.2
# (file, cue, ffmpeg filter or None, gain)
BOLL = '[0]atrim=0.05:1.02,asetpts=N/SR/TB[a];[0]atrim=1.2:1.95,asetpts=N/SR/TB[b];[a][b]concat=n=2:v=0:a=1,atempo=1.12'
LINES = [('late', 2.75, None, .9), ('quit', 6.05, None, 1.0), ('bollocks', 8.35, BOLL, 1.0), ('notquit', 13.7, None, .9), ('shutup', 15.4, None, 1.0)]
STAMPS = [2.62, 5.82, 8.22, 9.02, 13.82, 14.62, 15.42, 16.22, 17.02]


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





def glass(d=.7, bright=1.0):
    n = int(d * SR); t = np.arange(n) / SR
    sig = noise(d, 2500, 9000)[:n] * np.exp(-t * 7) * 1.4
    for k in range(14):
        f = 1800 + 5200 * rng.random(); t0 = int(rng.random() * .45 * n); m = n - t0; tt_ = np.arange(m) / SR
        sig[t0:] += np.sin(2 * np.pi * f * tt_) * np.exp(-tt_ * (18 + 30 * rng.random())) * .35 * bright
    return sig


def stamp():
    t = tt(.09)
    return lowpass(rng.standard_normal(len(t)), 900) * np.exp(-t * 60) * 1.8 + np.sin(2 * np.pi * 95 * t) * np.exp(-t * 45)


def sip(d):
    t = tt(d)
    return noise(d, 700, 2600)[: len(t)] * (.5 + .5 * np.sin(2 * np.pi * 31 * t)) * np.sin(np.pi * np.linspace(0, 1, len(t)))


def main():
    voice_dir, out_path = sys.argv[1], sys.argv[2]
    # music: up front under the hook, under the talk, cut dead by the car
    m = load_music(os.path.join(voice_dir, 'music_heist.mp3'), 0, HIT, .01, .02)
    lvl = np.ones(len(m)); lvl[at(T['hookEnd']):at(T['rewindEnd'])] = .15; lvl[at(T['rewindEnd']):] = .75
    add(m * lowpass(lvl, 8), 0, 2.6)
    # hook: the car coming through the doors, slowed down
    add(lowpass(roar(2.2, 1.9, 30, 600), 800), 0, 2.6)
    add(ep1.thud(45, .6), 0, 1.4)
    add(lowpass(np.repeat(glass(.5), 4)[: int(2.0 * SR)], 3500), .02, .55)
    add(ep1.tape_rewind(), T['hookEnd'], .5)
    # the bank: room tone, Linda's stamp, a clock
    add(env(noise(15.0, 80, 500), .3, .3), T['rewindEnd'], .012)
    for t0 in STAMPS:
        add(stamp(), t0, .5)
    for k in range(13):
        add(blip(2200, .02, 200), 2.6 + k * .5, .035)
    for k in range(4):
        add(blip(3000 + 900 * rng.random(), .04, 80), 5.33 + k * .05, .12)                  # ice in the cup
    add(sip(.5), 5.6, .16)
    add(blip(900, .05, 60), 6.5, .5); add(blip(700, .05, 60), 6.68, .4)   # the tally flips
    for t0 in (6.98, 7.1):
        add(ep1.thud(120, .1), t0, .45)                                                     # bundles through the slot
    add(env(noise(.45, 500, 3000), .05, .2), 7.4, .14)                                      # into the bag
    for k in range(12):
        add(blip(1500 + 60 * k, .04, 70), 7.3 + k * .058, .1)                               # the cash counter
    add(blip(1320, .16, 22) + blip(2640, .16, 35) * .4, 7.6, .3)                            # a star
    add(blip(880, .2, 25) + blip(1174.7, .2, 20), 7.95, .22)                               # new objective
    add(ep1.whoosh(.35), 8.08, .5)
    # the car
    t = tt(1.5); f = 70 + 150 * (t / 1.5) ** 2; ph = 2 * np.pi * np.cumsum(f) / SR
    eng = (np.sign(np.sin(ph)) * .35 + np.sin(ph * .5) * .6) * (t / 1.5) ** 1.6
    add(lowpass(eng, 1400) + noise(1.5, 300, 2500)[: len(t)] * .5 * (t / 1.5) ** 3, HIT - 1.5, 1.6)
    add(glass(.8), SMASH, 1.5)
    add(ep1.thud(55, .4), HIT, 2.6); add(ep1.bonk(), HIT, 1.3); add(ep1.splat(), HIT + .02, .9)
    for k in range(6):
        add(blip(2400 + 1800 * rng.random(), .09, 35), HIT + .12 + k * .09, .2)             # the HUD falling off
    for t0 in (HIT - .06, HIT + .08):
        add(blip(1100 + 300 * rng.random(), .35, 9) + blip(2750, .35, 12) * .4, t0, .3)      # rope posts
    t = tt(.9); sq = np.sin(2 * np.pi * np.cumsum(900 - 500 * t / .9) / SR) * np.exp(-t * 3)
    add(env(highpass(sq, 500), .01, .2), HIT + .02, .22)                                    # tyres
    add(env(noise(LAND - HIT, 300, 2200), .1, .15) * (1 + .5 * np.sin(2 * np.pi * 2.4 * tt(LAND - HIT)[: int((LAND - HIT) * SR)])), HIT + .1, .35)   # the air going past
    add(glass(.7, 1.3), THRU, 1.6)
    add(ep1.thud(70, .3), LAND, 1.6)
    t = tt(.3); add(np.sin(2 * np.pi * (300 + 120 * np.sin(2 * np.pi * 9 * t)) * t) * np.exp(-t * 9), LAND + .05, .1)    # the chair
    for k in range(9):
        add(blip(3500 + 3000 * rng.random(), .06, 50), LAND + .1 + k * .11 + .05 * rng.random(), .1)      # glass coming down
    # the alarm: a bell, muffled and bored
    d = T['title'] - LAND; t = tt(d); bell = np.zeros(len(t))
    for k in range(int(d * 11)):
        i = int(k / 11 * SR); tt_ = np.arange(len(t) - i) / SR
        bell[i:] += (np.sin(2 * np.pi * 1850 * tt_) + .5 * np.sin(2 * np.pi * 2770 * tt_)) * np.exp(-tt_ * 28)
    add(env(lowpass(bell, 2600), .05, .05), LAND, .13)
    add(sip(.5) * (1 + .5 * np.sin(2 * np.pi * 13 * tt(.5))), 11.97, .15)                   # a shaky sip
    add(ep1.thud(140, .12), 12.02, .35)                                                     # car door
    for k, t0 in enumerate((12.4, 12.62, 13.1, 13.3, 13.48)):
        add(step(), t0, .7); add(blip(4000 + 2000 * rng.random(), .03, 90), t0, .08)                # footsteps on glass
    add(env(noise(.2, 500, 3000), .02, .1), 12.85, .12)                                     # the bag
    add(blip(1900, .03, 120), 13.68, .35)                            # click
    add(shot(), SHOT, 1.0)
    add(ep1.whoosh(.4), T['title'] - .05, .3)
    for k, f in enumerate([523.3, 659.3, 784.0, 1046.5]):     # title sting, as Eps. 1-7
        add(ep1.pluck(f, 1.0), T['title'] + .05 + k * .03, .5)

    voice = np.zeros(N)
    for name, t0, flt, gain in LINES:
        cmd = ['ffmpeg', '-v', 'error', '-i', os.path.join(voice_dir, f'{name}.mp3')] + (['-filter_complex', flt] if flt else []) + ['-f', 'f32le', '-ac', '1', '-ar', str(SR), '-']
        raw = subprocess.run(cmd, capture_output=True, check=True).stdout
        v = np.frombuffer(raw, dtype=np.float32).astype(np.float64)
        v = v / max(np.abs(v).max(), 1e-9) * gain
        i = at(t0); v = v[: N - i]
        if name == 'bollocks':
            v = v[: at(HIT) - i + int(.03 * SR)]                                             # cut off by the car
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
