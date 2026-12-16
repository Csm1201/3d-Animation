# Johnny Sins vs Bin Laden — a 74-second 3D short

A title fight, JOHNNY SINS vs BIN LADEN: the title card is punched in by a giant glove, and the film is told
like an "in this town" video, with captions ("In this fight, there is only one man.") that pop up each time
Johnny changes job, ending on "In this fight, everyone is Johnny Sins." / "Even Bin Laden." The joke is the Johnny Sins meme,
the man who has done every job. Tonight there is only one Johnny Sins in the building and he is doing every
job at once: the ring announcer introduces Osama, turns to the empty blue corner, says "...me", and spins into
the fighter in a puff of smoke. From then on he spins into whoever the fight needs: the referee, the
timekeeper, the janitor, the cornerman and all three judges (a pilot, a chef and an astronaut, who score the
knockout 10, 10, 10). Every cheat Osama tries runs into another Johnny: the horseshoe in the glove is
confiscated by the referee, the banana peel is mopped up by the janitor, and Osama slips on the wet canvas.
He is knocked out, runs for it and jumps into a taxi. The driver is Johnny. When Osama begs to go "anywhere
he isn't", the driver spins one last time and turns into Osama.

* `SCRIPT.md`: the shooting script.
* `johnny-sins-vs-bin-laden.mp4`: the rendered film (1280×720, 30 fps, with sound).
* `index.html`: the live, interactive version (three.js, vendored, so it works offline). Serve the folder
  (`python3 -m http.server` in this directory) and open http://localhost:8000. Space = play/pause,
  R = restart, M = mute, and drag the timeline to scrub.
* `render-video.mjs`: re-renders the MP4 with headless Chromium + ffmpeg:
  `node render-video.mjs johnny-sins-vs-bin-laden.mp4` (or `--stills 14.6,48.4,58.2` for PNG frames, or
  `--audio-only` to swap in a new soundtrack without re-rendering frames).
* `audio/`: the spoken lines, made with stock vidIQ voiceover voices (no cloned voices). Every Johnny is
  "Brian"; Osama is "Bill". The announcer and the referee's count have a touch of arena reverb.

Built on the same engine as the other shorts in this repo. Everything you see and hear apart from the spoken
lines is generated in code: the arena, the ring, the crowd of instanced figures, the quick-change spins and
smoke puffs, the car park, the taxi, and the sound effects (crowd, boos, crickets, bells, punches, the sneaky
pizzicato, the slide whistle, the engine, the credits tune). There are no external assets.

This is satire about a meme. Osama is shown in his well-known look (olive-brown skin, turban, long beard, camo
jacket); the film doesn't joke about religion.
