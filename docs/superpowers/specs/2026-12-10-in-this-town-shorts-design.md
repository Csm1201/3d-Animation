# "In This Town" Shorts Pipeline — Design

## Intent

The owner wants to publish short vertical videos on Instagram Reels and YouTube
Shorts in the style of the popular "In this town…" stories: blocky, toy-like 3D
characters in a small town. A narrator states a rule ("In this town, everyone
gets one wish on their 10th birthday…") and a twist plays out in 30–60 seconds,
with big captions on screen.

**The owner will not do any animating or hands-on production.** The AI agents
in this repo must take an episode from idea to a finished, uploadable MP4.

## Goals

- One command turns an episode file into a finished 1080×1920 MP4 with
  narration, captions and simple music/SFX.
- The same reusable cast and town, so viewers recognise the characters across
  episodes.
- Episodes are cheap to make once the pipeline exists: a new episode is a new
  text file, not new code.
- The agents can write new episodes (premise, script, shot list) on request.

## Non-goals

- Uploading/posting automatically (the owner uploads; we can add it later).
- Lip-synced dialogue, facial animation, physics, crowds of dozens.
- Running inside Roblox or any game engine.

## Anti-goals (failure even if it "works")

- Using Roblox's name, logo, official characters, avatar meshes or any of its
  assets. The look is "blocky toy town" built from our own primitives.
- Anything that needs the owner to open Blender, animate or edit video.
- Stiff, frozen-looking videos: characters must walk, turn, gesture and the
  camera must cut, or the format doesn't hold attention.

## Constraints

- Runs headless in this Linux cloud container: 4 CPU cores, 15 GB RAM, **no
  GPU**. Blender is used as the Python module `bpy` (5.3.x, Python 3.13 wheel,
  verified installable). Render engine must work on CPU without a display
  (Workbench or low-sample Cycles; builder verifies and picks).
- Render time target: a 45 s episode renders in under ~30 minutes here.
- Voice: offline TTS with `piper-tts` (models download from Hugging Face,
  reachable). No paid APIs required.
- `ffmpeg` is installed for muxing audio, burning captions and encoding.
- Original assets only; music/SFX either generated procedurally or from
  clearly CC0 sources noted in the repo.

## Approaches considered

1. **Blender pipeline in this repo (chosen).** Python builds the town and
   cast from primitives, animates scenes from an episode file, renders, then
   adds voice and captions. Most setup, but fully automatic and repeatable,
   original assets, runs entirely here.
2. Roblox Studio + animation plugin. Most authentic look, but requires the
   owner's computer and manual animating — ruled out by "I'm not doing any of
   the animating".
3. AI video generation (vidIQ / ClipSpeed connectors). Fastest first video, but
   costs credits per clip and can't keep characters consistent shot to shot,
   which the format depends on.

The owner handed the "how" to Claude ("connect to what you think would be
easiest"); approach 1 is Claude's call.

## The design

### Episode file (the only thing that changes per episode)

A YAML file under `episodes/`, e.g. `episodes/001-birthday-wish.yaml`:

- `title`, `hook` (first caption line, shown in the first 2 s)
- `cast`: which characters appear (by id from the cast library)
- `scenes`: ordered list; each has a `location` (town set piece), a
  `narration` line, and a few `actions` (`walk_to`, `turn_to`, `wave`, `jump`,
  `point`, `sit`, `fall`, `emote` with an icon like `!` / `?` / heart above
  the head) and a `camera` (`wide`, `medium`, `closeup`, `over_shoulder`,
  `pan`, `push_in`).
- Scene length comes from the narration audio length, so timing is automatic.

### Assets (built in code, reused every episode)

- **Cast library**: blocky characters (head, torso, two arms, two legs as
  separate rigid parts), each with a name, colour scheme and simple accessory
  (hat, hair block, glasses). Rigid-part animation (rotate limbs) — no
  skinning needed. Start with 6 characters incl. a "main kid", a parent, a
  mayor, a shopkeeper.
- **Town kit**: flat baseplate with roads, houses, a shop, a town hall, a park,
  a school, trees, lamp posts; bright saturated colours, soft shadows, blue
  sky. Locations are named spots with preset camera positions.

### Pipeline stages

1. Parse + validate episode file.
2. TTS each narration line → WAV; measure durations.
3. Build scene in `bpy`, keyframe actions to fit durations, set cameras/cuts.
4. Render frames (1080×1920, 30 fps) → video.
5. ffmpeg: concatenate narration, add music bed + SFX, burn word-by-word
   captions (bold, outlined, centred lower third), encode H.264/AAC MP4.
6. Output to `output/<episode>.mp4` plus a thumbnail PNG.

Single entry point: `python -m town render episodes/001-birthday-wish.yaml`.
A `--preview` flag renders at low resolution/samples for fast checks.

### Agents and their jobs

- **idea-scout**: searches YouTube/Instagram/TikTok for premises already in
  use, logs them in `ideas/used-premises.md`, and proposes only new, checked
  premises (`ideas/backlog.md`).
- **academic-narratologist**: turns a chosen premise into an episode script.
- **design-visual-storyteller**: turns a script into scenes, actions, cameras.
- **blender-addon-engineer**: builds and maintains the pipeline code.
- **technical-artist**: the look — materials, lighting, render settings, speed.
- **marketing-video-optimization-specialist**: hook line, title, caption,
  thumbnail and hashtags for each episode.

### First deliverable

Pipeline working end to end plus **one finished episode** (~30–45 s) the owner
can watch and upload, sent to the owner in this session.

## Calls made by Claude (owner can override)

- **If rendering is too slow, the look wins over speed.** Keep the soft,
  bright toy look; first drop render resolution to 720×1280 and upscale to
  1080×1920 in ffmpeg, then accept renders up to ~90 minutes per episode,
  before simplifying lighting. The owner isn't waiting on renders.
- **Marketing text lives in the episode YAML** (`title`, `hook`, `caption`,
  `hashtags`) and is written out as `output/<episode>.txt` next to the MP4,
  ready to paste when uploading.
- **The thumbnail is its own composed frame**: main character close-up plus
  the hook in large text, not a random still.
- Narration is English. Captions are timed per word by estimating from the
  audio length (piper gives no word timestamps); force alignment can come
  later if needed.

## Left to the builder

Render engine choice and settings; exact YAML schema details; which piper
voice; caption font (must be freely licensed, bundled); music approach; module
layout; test strategy (unit tests for parsing/timing, a smoke render).
