# The Hedge — a 42-second 3D short

Gerald, the posh neighbour, wants Jay's overgrown hedge cut to eight feet, "not an inch more", and keeps demanding it lower.
Jay works through his tools, gets the ear defenders on, and gives Gerald exactly what he asked for: eight feet, in a
shape the whole street can see from above.

* `SCRIPT.md`: the shooting script the animation follows.
* `hedge.mp4`: the rendered film (1280×720, 30 fps, with sound).
* `index.html`: the live, interactive version (three.js, vendored, so it works offline). Serve the folder
  (`python3 -m http.server` in this directory) and open http://localhost:8000. Space = play/pause,
  R = restart, M = mute, and drag the timeline to scrub.
* `render-video.mjs`: re-renders the MP4 with headless Chromium + ffmpeg:
  `node render-video.mjs hedge.mp4` (or `--stills 4,19.5,33.5` for PNG frames, or `--audio-only` to swap
  in a new soundtrack without re-rendering frames).
* `audio/`: the spoken lines, generated with ElevenLabs (eleven_v4) voices: Gerald is "Giles" (posh RP),
  Jay is "Harry" (young London).

Built on the Occupied engine (`../occupied`). The hedge is built from instanced voxels, each with its own
cut time, so the whole cut can be scrubbed backwards and forwards. Everything else (characters, gardens, leaves,
tools, sound effects) is generated in code: no external assets.
