#!/usr/bin/env python3
"""Episode 4 voice lines with Kokoro (open-source TTS, runs locally via kokoro-onnx).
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
    ("t0", "ME",  "I'm eighteen. I've never played... and I'm being subbed on.", 1.22, "thought"),
    ("s1", "SUB", "Only a YELLOW?!", 1.05, "shout"),
    ("t1", "ME",  "He's not getting up.", 0.95, "thought"),
    ("s2", "MGR", "Twenty-three. You're on.", 0.95, "say"),
    ("t2", "ME",  "Me? I've never even played—", 1.05, "say"),
    ("s3", "MGR", "You have now.", 0.9, "say"),
    ("s4", "R10", "Their keeper always dives to his right.", 0.9, "say"),
    ("s5", "R10", "If you get a chance... hit it the other way.", 0.9, "say"),
    ("s6", "B5",  "I've won three of these. You ain't winning this one, kid.", 0.92, "say"),
    ("s7", "REF", "Fair shoulder! Play on!", 1.1, "shout"),
    ("s8", "B5",  "That's two.", 0.85, "say"),
    ("s9", "R4",  "Stop fighting him. Run!", 1.1, "shout"),
    ("t3", "ME",  "I'm through. I'm actually through.", 1.1, "thought"),
    ("t4", "ME",  "He's catching me.", 1.15, "thought"),
    ("t5", "ME",  "Two seconds. What do I do?", 1.05, "thought"),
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
