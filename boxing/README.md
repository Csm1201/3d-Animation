# Sins of the Ring — a 73-second 3D short

A title fight: Osama bin Laden vs Johnny Sins. The joke is the Johnny Sins meme, the man who has done every
job. The ring announcer turns out to be Johnny Sins. So do the referee, the cornerman, the ring-card guy and
the ringside doctor, the timekeeper and the three judges (an astronaut, a chef and a pilot, who score the knockout 10, 10, 10). When the house lights come on, every face in the crowd is Johnny Sins too. Osama runs
for it past a Johnny janitor (and slips on his wet floor), a Johnny security guard, a Johnny firefighter and a
Johnny traffic cop, dives into a taxi, and the driver is Johnny Sins. Then Osama pulls off his beard and turban: he was
Johnny Sins all along. The end credits list every part, and every one is played by Johnny Sins.

The film opens on the knockout punch in slow motion, then goes back to the start of the night.

* `SCRIPT.md`: the shooting script.
* `sins-of-the-ring.mp4`: the rendered film (1280×720, 30 fps, with sound).
* `index.html`: the live, interactive version (three.js, vendored, so it works offline). Serve the folder
  (`python3 -m http.server` in this directory) and open http://localhost:8000. Space = play/pause,
  R = restart, M = mute, and drag the timeline to scrub.
* `render-video.mjs`: re-renders the MP4 with headless Chromium + ffmpeg:
  `node render-video.mjs sins-of-the-ring.mp4` (or `--stills 14.6,48.4,58.2` for PNG frames, or
  `--audio-only` to swap in a new soundtrack without re-rendering frames).
* `audio/`: the spoken lines, made with stock vidIQ voiceover voices (no cloned voices). Every Johnny is
  "Brian"; Osama's one line, "Drive! Drive!", is "Bill". The announcer and the referee's count have a touch of
  arena reverb.

Built on the same engine as the other shorts in this repo. Everything you see and hear apart from the spoken
lines is generated in code: the arena, the ring and its ropes (which bow when Osama is punched into them), the
crowd of 250 instanced Johnnys whose heads all turn at once, the car park, the taxi, and the sound effects
(crowd, boos, bells, punches, wolf whistles, the drone, the engine). There are no external assets.

This is satire about a meme. Osama is shown in his well-known look (olive-brown skin, turban, long beard, camo jacket); the film
doesn't joke about religion.
