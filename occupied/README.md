# Occupied — a 39-second 3D short

At a busy summer festival, Gaz is desperate for the only portable toilet and bullies whoever is taking so long in there.
The door finally opens on a tiny, serene granny, and what follows her out changes his mind.

* `SCRIPT.md`: the shooting script the animation follows.
* `occupied.mp4`: the rendered film (1280×720, 30 fps, with sound).
* `index.html`: the live, interactive version (three.js, vendored, so it works offline). Serve the folder
  (`python3 -m http.server` in this directory) and open http://localhost:8000. Space = play/pause,
  R = restart, M = mute, and drag the timeline to scrub.
* `render-video.mjs`: re-renders the MP4 with headless Chromium + ffmpeg:
  `node render-video.mjs occupied.mp4` (or `--stills 4,19.5,23` for PNG frames, or `--audio-only` to swap
  in a new soundtrack without re-rendering frames).
* `audio/`: the spoken lines, generated with ElevenLabs (eleven_v4) voices: Gaz is "Harry" (young London),
  Granny is "Beatrice" (mature British), slowed a touch with an old-age wobble added in ffmpeg.

Built on the Road Rage engine (`../road-rage`). Everything else (characters, booth, haze, scenery, sound effects,
music) is generated in code: no external assets.
