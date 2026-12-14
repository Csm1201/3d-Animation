#!/usr/bin/env python3
"""Episode 4 voice lines: cut the multi-voice dialogue recording (vidIQ voiceover, one turn per line,
same order as make_vo.LINES) into sfx/b4_vo/<key>.wav, and write durations.json.
Source: sfx/b4_dialogue.mp3 (vidIQ voiceover 422edaa4-a40c-4445-baac-96b4216f0851, v2 script).
Voices: ME Liam, SUB Charlie, MGR George, R10 Chris, B5 Callum, REF Daniel, R4 Harry."""
import json, os, subprocess
import numpy as np, soundfile as sf
from make_vo import LINES

HERE = os.path.dirname(os.path.abspath(__file__))
SFX = os.path.join(HERE, "sfx")
OUT = os.path.join(SFX, "b4_vo")
GAPS = [(3.70,4.08),(5.86,6.32),(7.24,7.74),(10.36,10.84),(12.52,12.76),(13.52,14.44),(16.7,17.5),
        (19.18,19.92),(22.92,23.44),(25.26,25.62),(26.88,27.34),(29.94,30.34),(31.96,32.86),(33.24,33.8)]
# silences between lines (from a word-timestamp transcription); each line is cut at the quietest point of its gap

def load(path, sr=48000):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-ac", "1", "-ar", str(sr), "-f", "f32le", "-"],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32), sr

if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    a, sr = load(os.path.join(SFX, "b4_dialogue.mp3"))
    env = np.convolve(np.abs(a), np.ones(960) / 960, "same")            # 20 ms envelope
    cuts = [0] + [int(g0 * sr) + int(np.argmin(env[int(g0 * sr): int(g1 * sr)])) for g0, g1 in GAPS] + [len(a)]
    assert len(cuts) == len(LINES) + 1
    durs = {}
    for (key, who, text, speed, kind), c0, c1 in zip(LINES, cuts, cuts[1:]):
        seg = a[c0:c1]
        env = np.convolve(np.abs(seg), np.ones(240) / 240, "same")      # 5 ms envelope
        nz = np.nonzero(env > 0.02 * env.max())[0]
        seg = seg[max(nz[0] - int(0.03 * sr), 0): nz[-1] + int(0.1 * sr)].copy()
        f = int(0.01 * sr); seg[:f] *= np.linspace(0, 1, f); seg[-f:] *= np.linspace(1, 0, f)
        sf.write(os.path.join(OUT, key + ".wav"), seg, sr)
        durs[key] = {"dur": len(seg) / sr, "kind": kind, "who": who}
        print(key, who, f"{len(seg) / sr:.2f}s")
    json.dump(durs, open(os.path.join(OUT, "durations.json"), "w"), indent=1)
