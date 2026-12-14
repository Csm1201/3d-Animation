# The Button — a 60-second 3D short

Daz takes his daughter Maisie's 9th-birthday karting party far too seriously. He barges the kids off the track,
beats Maisie by a helmet, and then celebrates as if he's just won the world championship: a fence climb, a knee
slide, a cape, a pop spray and a lap of honour. Then Kyle, the bored teenage marshal, presses the button.

* `SCRIPT.md`: the shooting script. The **As built** table gives the final film timecodes.
* `the-button.mp4`: the rendered film (1280×720, 30 fps, with sound).
* `index.html`: the live, interactive version (three.js, vendored, so it works offline). Serve the folder
  (`python3 -m http.server` in this directory) and open http://localhost:8000. Space = play/pause,
  R = restart, M = mute, and drag the timeline to scrub.
* `render-video.mjs`: re-renders the MP4 with headless Chromium + ffmpeg:
  `node render-video.mjs the-button.mp4` (or `--stills 25,31,46` for PNG frames, or `--audio-only` to swap
  in a new soundtrack without re-rendering frames).
* `audio/`: the spoken lines. ElevenLabs had run out of credits, so these were generated with vidIQ voiceover
  voices: Daz is "George" (his whispered thought on the grid, `daz-think`, has a touch of reverb), Kyle is "Daniel", and Maisie is "Alice", pitched up to sound like a 9-year-old.

Built on the Hedge/Occupied engine (`../hedge`). The race is a set of pure functions of time: every kart's
distance along the track, its lane offset, the nudges, the photo finish and the parking spots. The whole film
can be scrubbed backwards and forwards. Everything else (characters, karts, warehouse, pop spray, sound
effects, engine whine with Doppler) is generated in code: no external assets.
