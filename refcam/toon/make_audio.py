"""Match sound for episode 1 (corner), built from scratch so there are no licensing questions.

corner: sfx/main_audio.wav + sfx/hook_audio.wav; freekick: sfx/fk_main.wav + sfx/fk_hook.wav (48 kHz stereo).
Crowd = hundreds of synthetic voices (glottal pulse + vowel formants + syllable envelopes) in a big reverberant bowl,
plus claps, an original chant, gasps, a goal roar, boos and fan whistles. Close sounds: kicks, header, post, punch, net.
Usage: python3 make_audio.py [corner|freekick|tackle]
"""
import os
import numpy as np
from scipy.signal import butter, sosfilt, sosfiltfilt, fftconvolve, sawtooth

SR = 48000
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, "sfx"); os.makedirs(OUT, exist_ok=True)
import sys
EP = sys.argv[1] if len(sys.argv) > 1 else "corner"
rng = np.random.default_rng(7)

def bp(x, lo, hi, order=2): return sosfilt(butter(order, [lo, hi], "bandpass", fs=SR, output="sos"), x)
def lp(x, f, order=2): return sosfilt(butter(order, f, "lowpass", fs=SR, output="sos"), x)
def hp(x, f, order=2): return sosfilt(butter(order, f, "highpass", fs=SR, output="sos"), x)
def smooth_noise(n, rate_hz):
    """Slowly varying random curve, about rate_hz wiggles per second, roughly in [-1, 1]."""
    k = max(2, int(n / SR * rate_hz) + 2)
    pts = rng.uniform(-1, 1, k); return np.interp(np.linspace(0, k - 1, n), np.arange(k), pts)
def curve(keys, n):
    """Piecewise-linear automation from (seconds, value) keys."""
    t = np.arange(n) / SR; ks = np.array(keys); return np.interp(t, ks[:, 0], ks[:, 1])
def at(buf, sig, t, gain=1.0):
    i = int(t * SR); j = min(len(buf), i + len(sig))
    if i < len(buf): buf[i:j] += sig[: j - i] * gain

VOWELS = {"ah": (800, 1200, 2600), "oh": (500, 850, 2500), "oo": (330, 800, 2300), "eh": (550, 1800, 2550), "ay": (650, 1600, 2600)}
def formant(x, vowel):
    f = VOWELS[vowel]; return 1.0 * bp(x, f[0] * 0.8, f[0] * 1.25) + 0.6 * bp(x, f[1] * 0.85, f[1] * 1.18) + 0.25 * bp(x, f[2] * 0.9, f[2] * 1.1)

def voices(n_voices, dur, vowel, f0=(110, 260), syll=(2.5, 6.0), sustain=0.0, glide=None, onset=None):
    """A group of voices on one vowel. sustain 0 = chatter (syllables), 1 = held shout.
    glide: (t0, t1, ratio) pitch glide; onset: (t, spread) everyone starts around t (gasps, roars)."""
    n = int(dur * SR); src = np.zeros(n); t = np.arange(n) / SR
    for _ in range(n_voices):
        base = rng.uniform(*f0) * np.exp(0.04 * smooth_noise(n, 3))
        if glide:
            g0, g1, r = glide; base = base * np.interp(t, [g0, g1], [1.0, r])
        ph = np.cumsum(base) / SR
        v = sawtooth(2 * np.pi * ph + rng.uniform(0, 6.28), 0.15) + 0.35 * rng.standard_normal(n)   # buzz + breath
        sy = rng.uniform(*syll); env = np.clip(smooth_noise(n, sy * 2) * 1.4 + 0.2, 0, 1) ** 1.5
        env = sustain * np.clip(0.7 + 0.3 * smooth_noise(n, 1.5), 0, 1) + (1 - sustain) * env
        if onset:
            t0 = onset[0] + abs(rng.normal(0, onset[1])); env = env * np.clip((t - t0) / 0.08, 0, 1)
        src += v * env * rng.uniform(0.4, 1.0)
    return formant(src, vowel) / np.sqrt(n_voices)

def claps(dur, times, people=120, jitter=0.03):
    n = int(dur * SR); out = np.zeros(n); burst_len = int(0.03 * SR)
    for tc in times:
        for _ in range(people):
            b = rng.standard_normal(burst_len) * np.exp(-np.arange(burst_len) / (0.005 * SR))
            at(out, b, tc + rng.normal(0, jitter), rng.uniform(0.3, 1.0))
    return bp(out, 900, 3500) / np.sqrt(people)

def chant(dur, start, beats=0.42, people=90):
    """Original two-note terrace chant: 'oh-oh, oh-oh-OH' then three claps, repeated."""
    n = int(dur * SR); t = np.arange(n) / SR; out = np.zeros(n)
    notes = [(0, 1.0, 1), (1, 1.0, 1), (2, 1.19, 1), (3, 1.0, 1), (4, 1.33, 2)]    # (beat, pitch ratio, length)
    bar = 9 * beats; hits = []
    for b0 in np.arange(start, dur, bar):
        for k in (6, 7, 8): hits.append(b0 + k * beats)
    for _ in range(people):
        f0 = rng.uniform(120, 200); env = np.zeros(n); pitch = np.full(n, f0)
        for b0 in np.arange(start, dur, bar):
            for bt, r, ln in notes:
                a = b0 + bt * beats + rng.normal(0, 0.03); e = a + ln * beats * 0.9
                m = (t >= a) & (t < e); pitch[m] = f0 * r
                env[m] = np.clip((t[m] - a) / 0.04, 0, 1) * np.clip((e - t[m]) / 0.06, 0, 1)
        ph = np.cumsum(pitch) / SR
        out += (sawtooth(2 * np.pi * ph, 0.15) + 0.3 * rng.standard_normal(n)) * env
    return formant(out, "oh") / np.sqrt(people), claps(dur, hits, 140, 0.035)

def fan_whistles(dur, t0, t1, count=14):
    n = int(dur * SR); out = np.zeros(n)
    for _ in range(count):
        a = rng.uniform(t0, t1); ln = rng.uniform(0.4, 1.3); m = int(ln * SR); tt = np.arange(m) / SR
        f = rng.uniform(2300, 3400) * (1 + 0.08 * np.sin(2 * np.pi * rng.uniform(4, 8) * tt)) * np.interp(tt, [0, ln], [1.0, rng.uniform(0.85, 1.1)])
        w = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.clip(tt / 0.03, 0, 1) * np.clip((ln - tt) / 0.08, 0, 1)
        at(out, w + 0.05 * rng.standard_normal(m), a, rng.uniform(0.2, 0.6))
    return out

def reverb(x, secs=1.9, wet=0.55, seed=0):
    """Big open stadium bowl: diffuse exponential tail, slightly darker over time; returns stereo."""
    r = np.random.default_rng(seed); m = int(secs * SR); tt = np.arange(m) / SR
    outs = []
    for ch in range(2):
        ir = r.standard_normal(m) * np.exp(-tt * 6.9 / secs); ir = lp(ir, 5000); ir[: int(0.03 * SR)] *= 0.2
        ir /= np.sqrt(np.sum(ir ** 2))
        outs.append((1 - wet) * x + wet * fftconvolve(x, ir)[: len(x)])
    return np.stack(outs, 1)

# ---------------------------------------------------------------- close sounds
def thump(f0=130, f1=55, decay=0.07, slap=0.6, slap_band=(700, 2400), click=0.3, dur=0.35):
    m = int(dur * SR); tt = np.arange(m) / SR
    f = f1 + (f0 - f1) * np.exp(-tt / 0.012)
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt / decay)
    s = bp(rng.standard_normal(m), *slap_band) * np.exp(-tt / 0.012) * slap
    c = hp(rng.standard_normal(m), 3000) * np.exp(-tt / 0.0015) * click
    return body + s * 2.5 + c
def clang():
    m = int(2.2 * SR); tt = np.arange(m) / SR; out = np.zeros(m)
    for f, a, d in ((452, 1.0, 0.9), (1187, 0.6, 0.55), (2210, 0.35, 0.35), (3480, 0.2, 0.22), (611, 0.4, 0.7)):
        out += a * np.sin(2 * np.pi * f * tt * (1 + 0.0015 * np.sin(2 * np.pi * 5 * tt))) * np.exp(-tt / d)
    return out * 0.5 + thump(160, 70, 0.05, 0.8, (1000, 4000), 0.6, 2.2) * 0.8
def net():
    m = int(0.9 * SR); tt = np.arange(m) / SR
    sw = bp(rng.standard_normal(m), 1500, 7000) * np.exp(-tt / 0.22) * np.clip(tt / 0.02, 0, 1)
    rattle = bp(rng.standard_normal(m), 300, 1200) * (0.5 + 0.5 * np.sin(2 * np.pi * 23 * tt)) * np.exp(-tt / 0.15)
    return 0.6 * sw + 0.5 * rattle
def whoosh(dur=0.6, rise=True):
    m = int(dur * SR); tt = np.arange(m) / SR; x = rng.standard_normal(m); out = np.zeros(m); seg = m // 24
    for k in range(24):           # sweep a band through the noise
        u = k / 23 if rise else 1 - k / 23; fc = 300 * (12 ** u); a, b = k * seg, (k + 1) * seg + 400
        out[a:min(b, m)] += bp(x[a:min(b, m)], fc * 0.7, min(fc * 1.4, 20000))
    return out * np.sin(np.pi * tt / dur) ** 2 * 0.6
def slowmo_thud(): return thump(55, 22, 0.35, 0.4, (200, 700), 0.05, 1.6) * 1.3
def heartbeat(dur):
    m = int(dur * SR); tt = np.arange(m) / SR
    return 0.9 * np.sin(2 * np.pi * 52 * tt) * np.exp(-25 * np.mod(tt, 0.8)) + 0.6 * np.sin(2 * np.pi * 46 * tt) * np.exp(-25 * np.mod(tt + 0.6, 0.8))
def ding():
    m = int(1.5 * SR); tt = np.arange(m) / SR
    return 0.35 * np.sin(2 * np.pi * 880 * tt) * np.exp(-5 * tt) + 0.2 * np.sin(2 * np.pi * 1320 * tt) * np.exp(-6 * tt)

def master(st, peak=0.9):
    st = st / (np.max(np.abs(st)) + 1e-9) * 1.25
    st = np.tanh(st) ; st = st / np.max(np.abs(st)) * peak
    return st
def write_wav(path, st):
    import wave
    d = (np.clip(st, -1, 1) * 32767).astype("<i2")
    with wave.open(path, "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(d.tobytes())

def whistle(dur=0.45):
    """Referee's pea whistle: ~3 kHz tone with the pea's fast warble."""
    m = int(dur * SR); tt = np.arange(m) / SR
    f = 3050 * (1 + 0.035 * np.sin(2 * np.pi * 34 * tt))
    w = np.sin(2 * np.pi * np.cumsum(f) / SR) * (0.65 + 0.35 * np.sin(2 * np.pi * 34 * tt))
    w += 0.3 * np.sin(2 * np.pi * 2 * np.cumsum(f) / SR) + 0.08 * bp(rng.standard_normal(m), 2500, 6000)
    return w * np.clip(tt / 0.015, 0, 1) * np.clip((dur - tt) / 0.05, 0, 1)

def build_corner():
    # ---------------------------------------------------------------- main cut (21.6s): live 0-7.6, replay 7.6-10.6, live2 10.6-16.6, freeze 16.6-21.6
    D = 21.6; N = int(D * SR)
    print("crowd layers...", flush=True)
    chatter = voices(110, D, "ah", syll=(3, 6)) + voices(90, D, "eh", syll=(3, 6), f0=(160, 300)) + voices(70, D, "oh", syll=(2, 5))
    build = voices(110, D, "oh", sustain=0.8, glide=(0.8, 2.6, 1.35))            # rising "ooooo" as the corner comes in
    gasp = voices(150, D, "oo", sustain=0.9, glide=(2.9, 3.9, 0.72), onset=(2.84, 0.05), f0=(140, 300))   # off the post
    roar = voices(220, D, "ah", sustain=0.95, f0=(170, 380), onset=(5.98, 0.06)) + voices(120, D, "ay", sustain=0.9, f0=(200, 420), onset=(6.0, 0.08))
    boo = voices(130, D, "oo", sustain=0.85, f0=(90, 170), onset=(10.9, 0.3))
    ch_v, ch_c = chant(D, 10.9)
    pre_v, pre_c = chant(D, -1.2, people=60)
    whis = fan_whistles(D, 11.0, 16.5)
    crowd = (chatter * curve([(0, 0.9), (1.0, 1.0), (2.8, 1.0), (3.4, 0.6), (5.9, 0.7), (7.6, 0.4), (16.6, 0.5)], N)
             + pre_v * 0.9 * curve([(0, 1), (0.9, 1), (1.3, 0)], N) + pre_c * 0.8 * curve([(0, 1), (1.0, 1), (1.2, 0)], N)
             + build * curve([(0.7, 0), (1.2, 0.5), (2.7, 1.0), (2.85, 0.2), (3.2, 0)], N)
             + gasp * 1.3 * curve([(2.8, 0), (2.9, 1.2), (3.6, 0.8), (4.3, 0.3), (4.6, 0.5), (5.5, 0.9), (5.95, 0.6)], N)
             + roar * 2.6 * curve([(5.95, 0), (6.15, 1.6), (7.4, 1.3), (9, 0.8), (11, 0.35), (16.6, 0.3)], N)
             + boo * 0.7 * curve([(10.8, 0), (11.8, 1.0), (15.5, 0.8), (16.6, 0.6)], N)
             + ch_v * 0.6 * curve([(10.8, 0), (11.4, 1.0), (16.6, 0.8)], N) + ch_c * 0.7 * curve([(10.8, 0), (11.4, 1.0), (16.6, 0.7)], N)
             + whis * 0.5)
    dist = lp(crowd, 7000) + 0.12 * lp(rng.standard_normal(N), 400) * curve([(0, 1), (6, 1.2), (16.6, 0.6)], N)   # low stadium rumble
    print("reverb...", flush=True)
    crowd_st = reverb(dist, 1.9, 0.6, 1)
    # replay (7.6-10.6) and freeze (16.6+): crowd pulled back and muffled, like slow motion / thinking time
    duck = curve([(7.5, 1), (7.7, 0.35), (10.5, 0.35), (10.7, 1), (16.5, 1), (16.9, 0.28)], N)
    muffled = np.stack([lp(crowd_st[:, c], 650) for c in range(2)], 1)
    mfx = curve([(7.55, 0), (7.7, 1), (10.5, 1), (10.65, 0), (16.5, 0), (16.9, 1)], N)[:, None]
    crowd_st = (crowd_st * (1 - mfx) + muffled * mfx * 1.6) * duck[:, None]

    fx = np.zeros(N)
    at(fx, thump(), 1.0, 1.0)                                    # corner kick
    at(fx, thump(110, 60, 0.05, 0.9, (500, 1600), 0.1), 2.1, 0.7)  # header
    at(fx, clang(), 2.8, 0.75)                                   # post
    at(fx, thump(150, 70, 0.04, 1.2, (900, 3000), 0.4), 3.3, 0.8)   # keeper's punch
    at(fx, thump(90, 45, 0.06, 0.2, (300, 900), 0.0), 3.9, 0.35)  # bounce
    at(fx, thump(100, 50, 0.05, 0.5, (400, 1200), 0.1), 4.25, 0.65)  # shin
    at(fx, thump(120, 60, 0.04, 0.6, (500, 1500), 0.05), 4.7, 0.55)  # arm
    at(fx, thump(90, 45, 0.06, 0.2, (300, 900), 0.0), 5.15, 0.3)  # bounce
    at(fx, thump(150, 50, 0.08, 1.0, (600, 2600), 0.5), 5.6, 1.2)  # volley
    at(fx, net(), 5.95, 0.9)                                      # net
    at(fx, whoosh(0.5, True), 7.35, 0.8); at(fx, slowmo_thud(), 9.8, 0.9); at(fx, whoosh(0.5, False), 10.45, 0.7)
    fx_st = reverb(fx, 0.9, 0.18, 2)
    tense = np.zeros(N); at(tense, heartbeat(5.0), 16.6, 0.5); at(tense, ding(), 16.8, 0.8)
    main = master(crowd_st * 1.0 + fx_st * 1.1 + tense[:, None])
    write_wav(os.path.join(OUT, "main_audio.wav"), main)

    # ---------------------------------------------------------------- hook (1.6s, slow-motion arm moment, contact ~0.8s)
    H = 1.6; HN = int(H * SR)
    hc = reverb(lp(voices(160, H, "ah", sustain=0.6) + voices(80, H, "oh", sustain=0.6), 600), 1.9, 0.6, 3) * 0.7
    hf = np.zeros(HN); at(hf, slowmo_thud(), 0.8, 1.0)
    hook = master(hc + reverb(hf, 0.9, 0.2, 4) * 1.2, 0.85)
    write_wav(os.path.join(OUT, "hook_audio.wav"), hook)

def build_freekick():
    # main cut (21.6s): live 0-5.2 (kick 2.0, ball past #9 2.9, goal 3.2), replay 5.2-8.2 (story 2.55-3.3 at 0.25x:
    # duck 6.6, net 7.8), live2 8.2-14.0 (protests), freeze 14.0-21.6 (decision cards at 15.5)
    D = 21.6; N = int(D * SR)
    print("crowd layers...", flush=True)
    chatter = voices(110, D, "ah", syll=(3, 6)) + voices(90, D, "eh", syll=(3, 6), f0=(160, 300)) + voices(70, D, "oh", syll=(2, 5))
    hush = voices(120, D, "oh", sustain=0.85, glide=(1.5, 3.1, 1.3))                       # "ooooh" as it's struck and rises
    roar = voices(220, D, "ah", sustain=0.95, f0=(170, 380), onset=(3.18, 0.06)) + voices(120, D, "ay", sustain=0.9, f0=(200, 420), onset=(3.2, 0.08))
    groan = voices(90, D, "oo", sustain=0.9, glide=(3.25, 4.2, 0.7), onset=(3.22, 0.06), f0=(110, 220))   # the teal end
    boo = voices(140, D, "oo", sustain=0.85, f0=(90, 170), onset=(4.0, 0.3))
    ch_v, ch_c = chant(D, 8.6)
    pre_v, pre_c = chant(D, -2.0, people=60)
    whis = fan_whistles(D, 4.0, 13.8, 18)
    crowd = (chatter * curve([(0, 0.9), (1.4, 0.75), (2.0, 0.6), (3.2, 0.7), (5.2, 0.4), (14, 0.5)], N)
             + pre_v * 0.9 * curve([(0, 1), (0.9, 1), (1.4, 0)], N) + pre_c * 0.8 * curve([(0, 1), (1.0, 1), (1.3, 0)], N)
             + hush * curve([(1.4, 0), (2.0, 0.6), (3.0, 1.1), (3.2, 0.3), (3.4, 0)], N)
             + roar * 2.6 * curve([(3.15, 0), (3.35, 1.6), (4.6, 1.3), (6, 0.9), (8.2, 0.5), (14, 0.35)], N)
             + groan * 0.9 * curve([(3.2, 0), (3.35, 1.0), (4.2, 0.4), (4.6, 0)], N)
             + boo * 0.75 * curve([(3.9, 0), (4.8, 1.0), (13, 0.8), (14, 0.6)], N)
             + ch_v * 0.6 * curve([(8.4, 0), (9.0, 1.0), (14, 0.8)], N) + ch_c * 0.7 * curve([(8.4, 0), (9.0, 1.0), (14, 0.7)], N)
             + whis * 0.5)
    dist = lp(crowd, 7000) + 0.12 * lp(rng.standard_normal(N), 400) * curve([(0, 1), (3.2, 1.2), (14, 0.6)], N)
    print("reverb...", flush=True)
    crowd_st = reverb(dist, 1.9, 0.6, 1)
    duck = curve([(5.1, 1), (5.3, 0.35), (8.1, 0.35), (8.3, 1), (13.9, 1), (14.3, 0.28)], N)
    muffled = np.stack([lp(crowd_st[:, c], 650) for c in range(2)], 1)
    mfx = curve([(5.15, 0), (5.3, 1), (8.1, 1), (8.25, 0), (13.9, 0), (14.3, 1)], N)[:, None]
    crowd_st = (crowd_st * (1 - mfx) + muffled * mfx * 1.6) * duck[:, None]
    fx = np.zeros(N)
    at(fx, whistle(0.4), 1.25, 0.55)                                   # ref's whistle to take it
    at(fx, thump(110, 50, 0.04, 0.3, (300, 900), 0.0), 1.72, 0.25)     # #7's dummy run, a scuff of grass
    at(fx, thump(150, 50, 0.08, 1.0, (600, 2600), 0.5), 2.0, 1.2)      # the strike
    at(fx, net(), 3.2, 1.0)                                            # top corner
    at(fx, whoosh(0.5, True), 4.95, 0.8)
    at(fx, whoosh(1.4, True), 5.95, 0.55)                              # slow-motion ball over #9's head
    at(fx, slowmo_thud() * 0.6, 7.8, 0.8)                              # slow-motion net
    at(fx, whoosh(0.5, False), 8.05, 0.7)
    fx_st = reverb(fx, 0.9, 0.18, 2)
    tense = np.zeros(N); at(tense, heartbeat(7.6), 14.0, 0.5); at(tense, ding(), 15.5, 0.8)
    write_wav(os.path.join(OUT, "fk_main.wav"), master(crowd_st * 1.0 + fx_st * 1.1 + tense[:, None]))
    # hook (1.6s): replay frames from main 6.3s: the duck (0.3s in) and the ball hitting the net (1.5s in)
    H = 1.6; HN = int(H * SR)
    hc = reverb(lp(voices(160, H, "ah", sustain=0.6) + voices(80, H, "oh", sustain=0.6), 600), 1.9, 0.6, 3) * 0.7
    hf = np.zeros(HN); at(hf, whoosh(1.0, True), 0.0, 0.6); at(hf, slowmo_thud() * 0.7, 1.5, 1.0)
    write_wav(os.path.join(OUT, "fk_hook.wav"), master(hc + reverb(hf, 0.9, 0.2, 4) * 1.2, 0.85))

def breathing(dur, t0, t1, rate=1.5, level=1.0):
    """The ref's own heavy breathing, close to the mic: filtered noise in/out puffs."""
    n = int(dur * SR); out = np.zeros(n); tt = np.arange(n) / SR
    env = np.clip(np.sin(np.pi * rate * tt), 0, None) ** 2 + 0.6 * np.clip(-np.sin(np.pi * rate * tt), 0, None) ** 3
    gate = np.clip((tt - t0) / 0.3, 0, 1) * np.clip((t1 - tt) / 0.6, 0, 1)
    return bp(rng.standard_normal(n), 350, 1700) * env * gate * level

def scrape(dur=0.32):
    """Studs ripping through turf."""
    m = int(dur * SR); tt = np.arange(m) / SR
    return bp(rng.standard_normal(m), 900, 5000) * (1 - tt / dur) ** 1.5 * (0.6 + 0.4 * np.sin(2 * np.pi * 37 * tt))

def build_tackle():
    # main cut (21.6s): live 0-5.2 (pass 0.15, through 1.05, slide 1.98, touch 2.28, ankle 2.33, down 2.68, keeper 2.98),
    # replay 5.2-8.2 (story 2.05-2.8 at 0.25x: touch 6.12, ankle 6.32, down 7.72), live2 8.2-14.0 (protests), freeze 14.0-21.6
    D = 21.6; N = int(D * SR)
    print("crowd layers...", flush=True)
    chatter = voices(110, D, "ah", syll=(3, 6)) + voices(90, D, "eh", syll=(3, 6), f0=(160, 300)) + voices(70, D, "oh", syll=(2, 5))
    build = voices(140, D, "oh", sustain=0.85, glide=(0.4, 2.3, 1.4))                     # "he's through!" anticipation
    gasp = voices(160, D, "ah", sustain=0.9, onset=(2.34, 0.04), f0=(150, 320))
    anger = voices(200, D, "ay", sustain=0.9, f0=(140, 300), onset=(2.45, 0.1))           # the teal end on its feet
    ch_v, ch_c = chant(D, 2.9, beats=0.5, people=110)                                       # "OFF! OFF!"
    whis = fan_whistles(D, 4.0, 13.8, 20)                                                   # purple end
    crowd = (chatter * curve([(0, 0.9), (1.0, 0.8), (2.3, 0.6), (3.0, 0.7), (5.2, 0.4), (14, 0.5)], N)
             + build * curve([(0.3, 0), (1.0, 0.6), (2.25, 1.3), (2.34, 0.2), (2.5, 0)], N)
             + gasp * 1.4 * curve([(2.33, 0), (2.4, 1.3), (2.9, 0.7), (3.3, 0)], N)
             + anger * 2.0 * curve([(2.45, 0), (2.7, 1.4), (4.0, 1.1), (5.2, 0.8), (8.2, 0.5), (14, 0.35)], N)
             + ch_v * 0.8 * curve([(2.9, 0), (3.3, 1.0), (14, 0.8)], N) + ch_c * 0.8 * curve([(2.9, 0), (3.3, 1.0), (14, 0.7)], N)
             + whis * 0.45)
    dist = lp(crowd, 7000) + 0.12 * lp(rng.standard_normal(N), 400) * curve([(0, 1), (2.4, 1.3), (14, 0.6)], N)
    print("reverb...", flush=True)
    crowd_st = reverb(dist, 1.9, 0.6, 1)
    duck = curve([(5.1, 1), (5.3, 0.35), (8.1, 0.35), (8.3, 1), (13.9, 1), (14.3, 0.28)], N)
    muffled = np.stack([lp(crowd_st[:, c], 650) for c in range(2)], 1)
    mfx = curve([(5.15, 0), (5.3, 1), (8.1, 1), (8.25, 0), (13.9, 0), (14.3, 1)], N)[:, None]
    crowd_st = (crowd_st * (1 - mfx) + muffled * mfx * 1.6) * duck[:, None]
    fx = np.zeros(N)
    at(fx, thump(140, 55, 0.05, 0.8, (500, 2000), 0.3), 0.15, 0.7)                        # the through ball
    for tt_ in (1.05, 1.5, 2.0): at(fx, thump(120, 60, 0.04, 0.5, (500, 1500), 0.1), tt_, 0.35)   # #9's touches
    at(fx, scrape(0.34), 1.98, 0.55)                                                       # the slide
    at(fx, thump(150, 60, 0.04, 0.9, (600, 2400), 0.3), 2.28, 0.55)                        # boot on ball
    at(fx, thump(85, 40, 0.09, 0.5, (200, 800), 0.0), 2.33, 1.3)                           # ...then boot on ankle, bodies
    at(fx, thump(70, 35, 0.12, 0.3, (150, 600), 0.0), 2.68, 1.1)                           # #9 hits the turf
    at(fx, thump(90, 45, 0.07, 0.3, (200, 700), 0.0), 2.98, 0.5)                           # keeper smothers it
    at(fx, whistle(0.95), 2.5, 0.7)                                                        # one hard, long blast
    steps = np.zeros(N)
    for tt_ in np.arange(0.05, 4.4, 0.31): at(steps, thump(60, 35, 0.05, 0.2, (150, 500), 0.0), tt_, 0.25 * (1 - tt_ / 5))
    at(fx, whoosh(0.5, True), 4.95, 0.8)
    at(fx, scrape(1.2) * 0.6, 5.92, 0.5)                                                    # slow-motion slide
    at(fx, slowmo_thud() * 0.45, 6.12, 0.7)                                                # slow touch on the ball
    at(fx, slowmo_thud(), 6.32, 1.0)                                                       # slow contact on the ankle
    at(fx, slowmo_thud() * 0.7, 7.72, 0.8)                                                 # slow landing
    at(fx, whoosh(0.5, False), 8.05, 0.7)
    fx_st = reverb(fx, 0.9, 0.18, 2)
    br = breathing(D, 0.0, 5.0, 1.6, 0.55) + breathing(D, 8.2, 14.0, 0.9, 0.3)              # the ref, blowing hard
    close = np.stack([br + steps, br * 0.9 + steps], 1)
    tense = np.zeros(N); at(tense, heartbeat(7.6), 14.0, 0.5); at(tense, ding(), 15.5, 0.8)
    write_wav(os.path.join(OUT, "tk_main.wav"), master(crowd_st * 1.0 + fx_st * 1.1 + close * 0.8 + tense[:, None]))
    # hook (1.6s): replay frames from story 2.13s at 0.25x: touch on the ball at 0.6s, the ankle at 0.8s
    H = 1.6; HN = int(H * SR)
    hc = reverb(lp(voices(160, H, "ah", sustain=0.6) + voices(80, H, "oh", sustain=0.6), 600), 1.9, 0.6, 3) * 0.7
    hf = np.zeros(HN); at(hf, scrape(1.0) * 0.6, 0.0, 0.5); at(hf, slowmo_thud() * 0.45, 0.6, 0.8); at(hf, slowmo_thud(), 0.8, 1.0)
    write_wav(os.path.join(OUT, "tk_hook.wav"), master(hc + reverb(hf, 0.9, 0.2, 4) * 1.2, 0.85))

def build_bench():
    # episode 4, one track in output time (36.8s): hook 0-3 (story 15.15-16.0 at 0.28x), then story == output time,
    # freeze from 28.8. Bench 3-8.4 (tackle 4.0, yellow 6.0), the call 8.4-12, handover 12-16, first touch 16.75,
    # bodied 19.35 / 21.3, through on goal 24.2-28.8 (lob 24.48, #5 closing).
    # written on the old timeline (story == output); bench_timing.W re-times every event to the paced cut
    import bench_timing as bt
    W = bt.W; G_ = globals()
    def curve(keys, n): return G_["curve"]([(W(t_), v) for t_, v in keys], n)
    def at(buf, sig, t_, gain=1.0): return G_["at"](buf, sig, W(t_), gain)
    def voices(*a, glide=None, onset=None, **k):
        return G_["voices"](*a, glide=None if glide is None else (W(glide[0]), W(glide[1]), glide[2]),
                           onset=None if onset is None else (W(onset[0]), onset[1]), **k)
    def claps(dur, times, *a, **k): return G_["claps"](dur, [W(t_) for t_ in times], *a, **k)
    def fan_whistles(dur, t0, t1, count=14): return G_["fan_whistles"](dur, W(t0), W(t1), count)
    def breathing(dur, t0, t1, *a): return G_["breathing"](dur, W(t0), W(t1), *a)
    D = bt.D; N = int(D * SR)
    print("crowd layers...", flush=True)
    chatter = voices(110, D, "ah", syll=(3, 6)) + voices(90, D, "eh", syll=(3, 6), f0=(160, 300)) + voices(70, D, "oh", syll=(2, 5))
    build = voices(140, D, "oh", sustain=0.85, glide=(3.0, 4.0, 1.35))                      # #10's run
    gasp = voices(160, D, "ah", sustain=0.9, onset=(4.02, 0.04), f0=(150, 320))
    howl = voices(200, D, "ay", sustain=0.9, f0=(140, 300), onset=(6.05, 0.1))              # "only a yellow?!"
    jeer = voices(120, D, "oh", sustain=0.7, f0=(140, 280), onset=(16.85, 0.08), glide=(16.9, 17.8, 0.8))
    roar = voices(220, D, "ah", sustain=0.95, glide=(24.5, 28.8, 1.5), f0=(140, 300))
    whis = fan_whistles(D, 6.1, 11.5, 22)
    cl = claps(D, list(np.arange(12.15, 16.0, 0.18)), 140, 0.06)                             # applause for #10
    crowd = (chatter * curve([(0, 0.7), (3, 0.8), (4.0, 0.7), (4.1, 0.08), (6.0, 0.1), (6.1, 0.6), (12, 0.6), (16, 0.7), (24.2, 0.6), (28.8, 0.5)], N)
             + build * curve([(3.0, 0), (3.4, 0.7), (3.98, 1.3), (4.04, 0.0)], N)
             + gasp * 1.3 * curve([(4.0, 0), (4.06, 1.2), (4.6, 0.5), (5.2, 0.0)], N)
             + howl * 2.0 * curve([(6.05, 0), (6.3, 1.4), (8.4, 0.7), (12, 0.25)], N)
             + jeer * 0.9 * curve([(16.85, 0), (17.1, 1.0), (18.4, 0.3), (19, 0)], N)
             + roar * 2.2 * curve([(24.4, 0), (25.4, 0.7), (27.0, 1.2), (28.8, 1.6)], N)
             + cl * 1.3 * curve([(12.1, 0), (12.4, 1.0), (15.8, 0.8), (16.05, 0)], N) + whis * 0.45)
    dist = lp(crowd, 7000) + 0.12 * lp(rng.standard_normal(N), 400)
    print("reverb...", flush=True)
    crowd_st = reverb(dist, 1.9, 0.6, 1)
    muffled = np.stack([lp(crowd_st[:, c], 600) for c in range(2)], 1)
    mfx = curve([(0, 1), (2.95, 1), (3.0, 0), (28.75, 0), (29.0, 1)], N)[:, None]           # hook + freeze: in his head
    duck = curve([(0, 0.8), (3.0, 1), (28.75, 1), (29.2, 0.3), (30.5, 0.12)], N)
    crowd_st = (crowd_st * (1 - mfx) + muffled * mfx * 1.6) * duck[:, None]
    fx = np.zeros(N)
    for tt_ in (0.7, 1.9): at(fx, slowmo_thud() * 0.35, tt_, 0.6)                        # hook: studs on the grass, slowed
    at(fx, whoosh(0.4, True), 2.65, 0.6)
    for tt_ in (3.15, 3.45, 3.75): at(fx, thump(120, 60, 0.04, 0.5, (500, 1500), 0.1), tt_, 0.35)   # #10's touches
    at(fx, scrape(0.34), 3.72, 0.6)                                                        # the slide
    at(fx, thump(80, 38, 0.1, 0.6, (200, 900), 0.0), 4.0, 1.4)                             # studs through the leg
    at(fx, hp(rng.standard_normal(int(0.03 * SR)), 2000) * np.exp(-np.arange(int(0.03 * SR)) / 300), 4.0, 0.9)   # the crack
    at(fx, thump(70, 35, 0.12, 0.3, (150, 600), 0.0), 4.35, 1.1)                           # he lands
    at(fx, whistle(0.9), 4.15, 0.6)
    shouts = voices(6, D, "ay", sustain=0.4, f0=(130, 220), syll=(3, 5)) * curve([(4.5, 0), (4.7, 1), (6.0, 0.6), (8.4, 0)], N)
    steps = np.zeros(N)
    for tt_ in np.arange(5.0, 6.4, 0.16): at(steps, thump(60, 35, 0.04, 0.3, (150, 500), 0.0), tt_ + rng.uniform(0, 0.05), 0.25)   # physios sprint
    for tt_ in np.arange(15.15, 16.0, 0.42): at(steps, thump(60, 35, 0.05, 0.2, (150, 500), 0.0), tt_, 0.3)
    at(fx, thump(140, 55, 0.05, 0.8, (500, 2000), 0.3), 16.15, 0.5)                        # #7's pass
    at(fx, thump(110, 70, 0.03, 1.0, (900, 2600), 0.5), 16.75, 0.6)                        # ...off the shin
    at(fx, thump(140, 55, 0.05, 0.8, (500, 2000), 0.3), 19.0, 0.5)
    for tt_, g in ((19.35, 1.3), (19.75, 1.1), (21.3, 1.2), (21.6, 0.9)): at(fx, thump(75, 35, 0.1, 0.5, (200, 800), 0.0), tt_, g)   # bodies, turf
    at(fx, thump(150, 60, 0.04, 0.9, (600, 2400), 0.3), 24.48, 0.6)                        # #4's chip
    at(fx, thump(100, 50, 0.04, 0.5, (400, 1400), 0.1), 25.3, 0.4)
    for tt_ in np.arange(25.75 - 0.35 * 0.6, 28.8, 0.6): at(fx, thump(120, 60, 0.04, 0.5, (500, 1500), 0.1), max(tt_, 25.7), 0.35)   # our touches
    for k_, tt_ in enumerate(np.arange(25.0, 28.8, 0.32)):                                  # #5's heavy footsteps, closing
        at(steps, thump(55, 30, 0.07, 0.25, (120, 400), 0.0), tt_, 0.25 + 0.9 * k_ / 12)
    fx_st = reverb(fx, 0.9, 0.18, 2)
    br = breathing(D, 9.4, 12.0, 1.1, 0.35) + breathing(D, 24.3, 28.8, 1.9, 0.6)
    close = np.stack([br + steps + shouts * 0.5, br * 0.9 + steps + shouts * 0.5], 1)
    tense = np.zeros(N)
    at(tense, heartbeat(3.0), 0.0, 0.45); at(tense, heartbeat(2.6), 9.4, 0.3)
    at(tense, heartbeat(8.0), 28.8, 0.55); at(tense, ding(), 30.3, 0.8)
    # voices (make_vo.py), placed at the subtitle starts make_overlays.py wrote (already in output seconds)
    import json, soundfile as sf
    from scipy.signal import resample_poly
    vo_dir = os.path.join(OUT, "b4_vo"); vt_path = os.path.join(os.path.dirname(OUT), "overlays_bench", "vo_times.json")
    say = np.zeros(N); shout = np.zeros(N); inner = np.zeros(N); talk = np.zeros(N)
    if os.path.exists(vt_path) and os.path.exists(os.path.join(vo_dir, "durations.json")):
        info = json.load(open(os.path.join(vo_dir, "durations.json")))
        for key, t0 in json.load(open(vt_path)).items():
            x, sr = sf.read(os.path.join(vo_dir, key + ".wav")); x = resample_poly(x, SR, sr)
            kind = info[key]["kind"]
            act = np.abs(x) > 0.05 * np.max(np.abs(x))                        # level each line by loudness, not peak
            x = x * (0.2 / (np.sqrt(np.mean(x[act] ** 2)) + 1e-9)) * (1.25 if kind == "shout" else 1.0)
            x = np.tanh(x)                                                    # soft-limit the loudest peaks
            G_["at"]({"say": say, "shout": shout, "thought": inner}[kind], x, t0, 1.0)
            G_["at"](talk, np.ones(len(x)), t0, 1.0)
    talk = lp(np.convolve(talk, np.ones(int(0.12 * SR)) / int(0.12 * SR), "same"), 20)
    duck_vo = (1 - 0.6 * np.clip(talk, 0, 1))[:, None]                        # crowd dips under the lines
    spoken = reverb(hp(say + shout * 1.2, 120), 0.6, 0.14, 4)                    # out on the pitch / at the bench
    thought = np.stack([hp(inner, 100)] * 2, 1)                                  # in his head: dry and close
    vo = spoken * 2.2 + thought * 1.8
    write_wav(os.path.join(OUT, "b4_main.wav"),
              master(crowd_st * duck_vo + fx_st * 1.1 + close * 0.8 + tense[:, None] + vo))

def bell(strikes=(0.0,), dur=2.0):
    """Boxing-ring bell: a bright struck bell, a few quick strikes."""
    m = int(dur * SR); tt = np.arange(m) / SR; out = np.zeros(m)
    for t0 in strikes:
        u = np.clip(tt - t0, 0, None); on = (tt >= t0)
        for f, a, d in ((1180, 1.0, 0.9), (2950, 0.5, 0.45), (5100, 0.25, 0.25), (1520, 0.35, 0.6)):
            out += on * a * np.sin(2 * np.pi * f * u) * np.exp(-u / d)
    return out * 0.4

def beat(dur, bpm=140, start=0.0):
    """Original half-time trap loop: 808 kick + sub, clap on 3, rolling hats. Built from scratch."""
    n = int(dur * SR); out = np.zeros(n); b = 60 / bpm
    kick = thump(150, 45, 0.18, 0.2, (100, 400), 0.2, 0.6)
    m = int(0.6 * SR); tt = np.arange(m) / SR
    sub = np.sin(2 * np.pi * 49 * tt) * np.exp(-tt / 0.35) * 0.9
    sn = int(0.25 * SR); ts = np.arange(sn) / SR
    clap_ = bp(rng.standard_normal(sn), 900, 4000) * (np.exp(-ts / 0.05) + 0.6 * np.exp(-np.clip(ts - 0.012, 0, None) / 0.05) * (ts > 0.012))
    hn = int(0.04 * SR); th = np.arange(hn) / SR; hat = hp(rng.standard_normal(hn), 7000) * np.exp(-th / 0.008)
    bar = 4 * b; t0 = start
    while t0 < dur:
        for k_t, root in ((0, 1.0), (1.5 * b, 1.0), (2.75 * b, 0.8)):
            at(out, kick, t0 + k_t, 0.9); at(out, sub * root, t0 + k_t, 0.8)
        at(out, clap_, t0 + 2 * b, 0.7)
        for k in range(8):
            at(out, hat, t0 + k * b / 2, 0.25 + 0.1 * (k % 2))
        for k in range(6):                                   # a hat roll into the next bar
            at(out, hat, t0 + 3.5 * b + k * b / 12, 0.18)
        t0 += bar
    return out

def build_boxing():
    # boxing short "SMALL vs BIG" (20 s). Bell 2.6; overhand 4.75 (slipped); hook 5.95 (rolled); lunge 7.0 (pivot);
    # slow motion 8.6-10.5 with the check hook landing at 9.4; he hits the canvas at 11.7; KO bell 12.2; celebration.
    D = 20.0; N = int(D * SR)
    print("crowd layers...", flush=True)
    chatter = voices(100, D, "ah", syll=(3, 6)) + voices(80, D, "eh", syll=(3, 6), f0=(160, 300))
    ooh = voices(150, D, "oo", sustain=0.85, onset=(7.25, 0.06), f0=(140, 300), glide=(7.3, 8.2, 0.85))
    gasp = voices(160, D, "ah", sustain=0.9, onset=(9.5, 0.05), f0=(150, 320))
    roar = voices(240, D, "ah", sustain=0.95, onset=(11.75, 0.08), f0=(140, 320), glide=(11.8, 13.5, 1.25))
    cl = claps(D, list(np.arange(13.4, 18.5, 0.16)), 160, 0.05)
    crowd = (chatter * curve([(0, 0.5), (2.6, 0.8), (8.6, 0.8), (8.8, 0.2), (11.7, 0.3), (12, 0.8)], N)
             + ooh * 1.1 * curve([(7.2, 0), (7.4, 1.0), (8.5, 0.5), (8.7, 0)], N)
             + gasp * 0.9 * curve([(9.45, 0), (9.7, 0.8), (10.5, 0.5), (11.6, 0.3), (11.8, 0)], N)
             + roar * 2.4 * curve([(11.7, 0), (12.2, 1.4), (15.0, 1.1), (18.5, 0.6), (20, 0.4)], N)
             + cl * 1.2 * curve([(13.4, 0), (13.8, 1.0), (18.4, 0.5)], N))
    dist = lp(crowd, 7000) + 0.1 * lp(rng.standard_normal(N), 400)
    print("reverb...", flush=True)
    crowd_st = reverb(dist, 2.2, 0.62, 1)
    slow = curve([(0, 0), (8.55, 0), (8.7, 1), (11.6, 1), (11.75, 0)], N)[:, None]        # slow motion: muffled
    muffled = np.stack([lp(crowd_st[:, c], 500) for c in range(2)], 1)
    crowd_st = crowd_st * (1 - slow) + muffled * slow * 1.4
    fx = np.zeros(N)
    at(fx, slowmo_thud() * 0.5, 0.15, 0.7)                                                   # title hit
    for tt_ in (1.62, 1.88): at(fx, thump(170, 90, 0.04, 1.0, (600, 2200), 0.2), tt_, 0.55)  # glove taps
    for tt_ in np.arange(3.0, 8.5, 0.31): at(fx, thump(90, 50, 0.03, 0.4, (300, 1200), 0.05), tt_ + rng.uniform(0, 0.06), 0.12)  # footwork
    at(fx, whoosh(0.4, True), 4.62, 1.1); at(fx, whoosh(0.35, False), 5.85, 1.0)             # overhand, hook (both miss)
    at(fx, whoosh(0.55, True), 6.8, 1.0)                                                     # the charge
    for tt_ in (6.85, 7.05, 7.25, 7.5): at(fx, thump(70, 40, 0.06, 0.5, (200, 800), 0.0), tt_, 0.4)  # heavy steps
    ring = np.zeros(N); at(ring, bell((0.0, 0.32, 0.64), 2.4), 2.55, 1.0); at(ring, bell((0.0, 0.3, 0.6, 0.9, 1.2), 3.0), 12.2, 0.8)
    # slow motion: heartbeat, sub drone, a long whoosh into the punch, the impact
    m = int(1.95 * SR); tt = np.arange(m) / SR
    drone = np.sin(2 * np.pi * 41 * tt) * 0.35 * np.sin(np.pi * tt / 1.95) ** 2
    at(fx, drone, 8.6, 1.0); at(fx, heartbeat(1.9) * 0.6, 8.62, 0.8)
    at(fx, lp(whoosh(0.9, True), 2500), 8.55, 1.6)
    hit = slowmo_thud() * 1.4 + np.concatenate([hp(rng.standard_normal(int(0.05 * SR)), 1800) * np.exp(-np.arange(int(0.05 * SR)) / 500) * 1.2,
                                                 np.zeros(len(slowmo_thud()) - int(0.05 * SR))])
    at(fx, hit, 9.4, 1.3)
    at(fx, thump(55, 28, 0.25, 0.6, (150, 700), 0.1, 1.2) * 1.5, 11.7, 1.4)                  # he hits the canvas
    at(fx, bp(rng.standard_normal(int(0.5 * SR)), 300, 1500) * np.exp(-np.arange(int(0.5 * SR)) / 4000) * 0.5, 11.72, 0.8)  # ropes rattle
    fx_st = reverb(fx, 0.9, 0.22, 3) + np.stack([ring] * 2, 1) * 0.9
    print("music...", flush=True)
    mus = beat(D)
    mus_env = curve([(0, 0.0), (0.1, 0.55), (2.5, 0.55), (2.6, 0.9), (8.5, 0.9), (8.6, 0.0), (11.7, 0.0), (11.72, 1.05), (19.0, 1.0), (20, 0.0)], N)
    mus_st = np.stack([mus * mus_env] * 2, 1)
    write_wav(os.path.join(OUT, "box_main.wav"), master(crowd_st * 0.9 + fx_st * 1.2 + mus_st * 0.75))

{"corner": build_corner, "freekick": build_freekick, "tackle": build_tackle, "bench": build_bench, "boxing": build_boxing}[EP]()
print("wrote", OUT)
