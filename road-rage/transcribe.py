#!/usr/bin/env python3
"""Transcribe audio/video files locally with faster-whisper.
   python3 transcribe.py audio/dale-car.mp3 [more files...] [--model base.en]"""
import sys, subprocess, numpy as np
from faster_whisper import WhisperModel

args = sys.argv[1:]
model = 'base.en'
if '--model' in args:
    i = args.index('--model'); model = args[i + 1]; del args[i:i + 2]
if not args:
    sys.exit(__doc__)
m = WhisperModel(model, device='cpu', compute_type='int8')
for f in args:
    # decode with ffmpeg to 16 kHz mono float PCM (avoids PyAV metadata bugs)
    pcm = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', f, '-ac', '1', '-ar', '16000', '-f', 'f32le', '-'],
                         capture_output=True, check=True).stdout
    segs, _ = m.transcribe(np.frombuffer(pcm, np.float32), language='en' if model.endswith('.en') else None,
                           vad_filter=True, condition_on_previous_text=False)
    for s in segs:
        print(f'{f}\t{s.start:6.2f}-{s.end:6.2f}\t{s.text.strip()}')
