# Road Rage — a 40-second 3D short

A terrible driver weaves and brake-checks. Our hero leans on the horn. They stop. He storms out to
give them a piece of his mind… and out steps a very large, very built lady in red stilettos.
He slowly turns around and gets back in his car.

* `SCRIPT.md`: the shooting script the animation follows.
* `road-rage.mp4`: the rendered film (1280×720, 30 fps, with sound).
* `index.html`: the live, interactive version (three.js, vendored, so it works offline). Serve the folder
  (`python3 -m http.server` in this directory) and open http://localhost:8000. Space = play/pause,
  R = restart, M = mute, and drag the timeline to scrub.
* `render-video.mjs`: re-renders the MP4 with headless Chromium + ffmpeg:
  `node render-video.mjs road-rage.mp4` (or `--stills 4,19.5,23` for PNG frames, or `--audio-only` to swap
  in a new soundtrack without re-rendering frames).
* `audio/`: the spoken lines. Dale was voiced with Chatterbox TTS (open source, run locally, with a high
  "exaggeration" setting so he sounds properly angry); Brenda with Kokoro TTS.
* `transcribe.py`: checks the lines locally with faster-whisper: `python3 transcribe.py audio/*.mp3`.

Everything else (characters, cars, scenery, sound effects, music) is generated in code: no external assets.
