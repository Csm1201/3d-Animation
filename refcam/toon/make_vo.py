#!/usr/bin/env python3
"""Episode 4 voice lines (v2 script). The episode uses the acted recording cut by split_vo.py;
this Kokoro version is the offline fallback.
Episode 4 voice lines with Kokoro (open-source TTS, runs locally via kokoro-onnx).
Model files: /home/user/dl/kokoro/{kokoro-v1.0.onnx,voices-v1.0.bin}
  (https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0)
Writes sfx/b4_vo/<key>.wav (keys match the overlay names in make_overlays.py) and durations.json.
Delete a wav to regenerate that line."""
import json, os
import numpy as np, soundfile as sf
from kokoro_onnx import Kokoro

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "sfx", "b4_vo")
MODEL = "/home/user/dl/kokoro"

VOICES = {   # one distinct voice per character
    "ME":  "bm_fable",    # #23, 18, British
    "MGR": "bm_george",   # the manager, older British
    "SUB": "am_puck",     # the red sub on the bench
    "R10": "am_liam",     # the injured star
    "B5":  "am_onyx",     # deep, the villain
    "REF": "bm_daniel",   # the referee
    "R4":  "am_fenrir",   # the captain
}
LINES = [    # (overlay key, speaker, text, speed, kind) kind: say | shout | thought
    ("t0", "ME",  "My first ever game... is a Champions League final.", 1.22, "thought"),
    ("s1", "SUB", "Yellow?! He's done his leg!", 1.05, "shout"),
    ("t1", "ME",  "He's not moving.", 0.95, "thought"),
    ("s2", "MGR", "Twenty-three. Bib off. You're on.", 0.95, "say"),
    ("t2", "ME",  "Gaffer, I've not even—", 1.05, "say"),
    ("s3", "MGR", "I know. Go.", 0.9, "say"),
    ("s4", "R10", "Keeper goes early. Always to his right.", 0.9, "say"),
    ("s5", "R10", "You get a sniff... other corner.", 0.9, "say"),
    ("s6", "B5",  "I've lifted this three times, kid. Enjoy the view.", 0.92, "say"),
    ("s7", "REF", "Shoulder to shoulder! Play on!", 1.1, "shout"),
    ("s8", "B5",  "Stay down, son.", 0.85, "say"),
    ("s9", "R4",  "Stop wrestling him. You're quicker. RUN!", 1.1, "shout"),
    ("t3", "ME",  "Nobody's near me... I'm through.", 1.1, "thought"),
    ("t4", "ME",  "He's coming.", 1.15, "thought"),
    ("t5", "ME",  "Keeper's leaning. Two seconds.", 1.05, "thought"),
]

if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    k = Kokoro(os.path.join(MODEL, "kokoro-v1.0.onnx"), os.path.join(MODEL, "voices-v1.0.bin"))
    lang = lambda v: "en-gb" if v.startswith("b") else "en-us"
    durs = {}
    for key, who, text, speed, kind in LINES:
        path = os.path.join(OUT, key + ".wav")
        if not os.path.exists(path):
            v = VOICES[who]; audio, sr = k.create(text, voice=v, speed=speed, lang=lang(v))
            nz = np.nonzero(np.abs(audio) > 0.01)[0]                 # trim leading/trailing silence
            audio = audio[max(nz[0] - int(0.02 * sr), 0): nz[-1] + int(0.08 * sr)]
            sf.write(path, audio, sr); print("tts", key, who, f"{len(audio) / sr:.2f}s", flush=True)
        info = sf.info(path); durs[key] = {"dur": info.frames / info.samplerate, "kind": kind, "who": who}
    json.dump(durs, open(os.path.join(OUT, "durations.json"), "w"), indent=1)
    print("voice lines in", OUT)
