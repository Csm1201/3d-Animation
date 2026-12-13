# THE HEDGE
*A 3D animated short. Running time 41.9 s. Spoken dialogue (voice files in `audio/`), SFX and ambience. No title card, no end card, no on-screen text or speech bubbles. It opens on a 2.0 s flash-forward hook, hard-cuts into the story, and cuts out on the final line. Look: a hot, bright Saturday around 11 am in the suburbs, a high sun, short crisp shadows, a saturated blue sky, a few cotton-wool clouds and stripes in the lawn. Shooting script, revision 1. All timecodes are film time.*

## Characters
- **JAY** (20s, the lad): 1.78 m (scale 1.0), slim, loose-limbed. Medium-brown skin (#9c6a48), short black hair under a **black cap worn forward**, a thin silver chain. **White tee**, **grey tracksuit bottoms** with two white side stripes, cuffed at the ankle, and chunky white trainers. Yellow rubber gardening gloves. He chews gum the whole time (a slow jaw bob). His eyes stay half-lidded. **He never frowns, never raises his voice and never argues.** His only expressions are a small nod and, at the end, a cheerful grin.
- **GERALD** (60s, the posh neighbour): 1.75 m (scale 1.0) with a soft paunch. Ruddy pink face (#e8a08a) that goes redder with each line, white hair swept back and **big bushy white eyebrows** (they carry his acting). A **mustard cardigan** over a pale blue shirt, a **burgundy paisley cravat**, beige chinos and brown brogues. He holds a **bone-china cup and saucer** (white with a blue rim) in his left hand for the whole film and points with his right. The tea sloshes when he shouts.
- **MARGARET** (60s, his wife, silent): 1.62 m (scale 0.9). Grey bob, **lilac twinset**, a string of pearls. She holds a **floral teacup** (white with pink roses), no saucer. She is only ever seen inside the conservatory.
- **THE PEEKER** (silent extra, crane shot only): an old woman in a wide **straw sunhat** with a yellow band and big round sunglasses. She is on a stepladder in the garden beyond Jay's, so only her head, shoulders and fingertips show over the far fence.

## Props and location
- **THE GARDENS**: two side-by-side back gardens of a pair of semi-detached houses. **Boundary line at x = 0**. Jay's garden is x < 0 and Gerald's is x > 0. Both houses' back walls are at z = 0 and the gardens run out to a **rear fence at z = 20.8**.
  - **Jay's side** (x < 0): a scruffy lawn, a small paved patio and a back door. Against the house there's a **weathered teak slatted table** at (−2.5, 5.0) that holds the tools, and a wheelie bin. Jay's house is red-brown brick (#8a4b3a).
  - **Gerald's side** (x > 0): an immaculate lawn with **light/dark mowing stripes** running along z, a rose bed along the far side fence at x = 8, a stone **bird bath** at (5.5, 13) with two small birds on its rim, and a cream-rendered house (#efe6d2).
  - **Low fence**: 1.2 m tall, brown lap panels, along x = 0 from z = 0 to z = 6.0, between the two patios. Gerald leans over it.
  - **Far fences**: 1.8 m lap-panel fences at x = −8 and x = +8 along the outer edges, and the rear fence at z = 20.8. **The rear gate**: a white wooden gate 1.2 m wide in the rear fence, centred on x = 0 (Gerald calls it his). Beyond the fences: roofs of more houses, a few round trees and a TV aerial.
- **THE CONSERVATORY** (on Gerald's house): a glass box from x = 0.4 to 4.4 and z = 0 to 3.0, 2.6 m tall. It has a white uPVC frame (thin white boxes for mullions), a low white brick plinth 0.5 m high and a pitched glass roof. **White roller blinds** hang down inside the garden-facing glass (z = 3.0); they are opaque and fully down until scene 12. Inside: a wicker chair and terracotta floor tiles.
- **THE HEDGE**: a thick, overgrown privet hedge along the boundary from **z = 6.0 to z = 20.6**, about **3.2 m tall** with a lumpy top (±0.3 m), **3.2 m thick** (x −1.6 to +1.6). It swells into an **overgrown mound about 6 m wide** (x −3 to +3) over the last 3.5 m in front of the rear gate. Before the cut, from the ground it reads as one big shaggy green wall. Built from **0.2 m voxel cubes** in mixed greens (#2f5d1e to #4f8a2b) with some jitter, and a lighter (#6aa83a) top layer where it's freshly grown.
- **THE SHAPE** (the final voxel mask; see build notes for the maths): the hedge cut down so that **the maximum height is exactly 2.44 m (eight feet)**. In plan it is a **cock and balls**:
  - **Balls**: two round domes, radius 1.35 m and 2.2 m tall, centred at (−1.45, 19.2) and (+1.45, 19.2), one on each side of the **rear gate**.
  - **Shaft**: rises from between them and runs up the boundary toward the houses. It is 1.5 m wide with a rounded top 2.44 m high. Over its last 5 m it **curves gently toward Gerald's side** (the centreline reaches x = +0.6 at the tip), so it's **aimed at the conservatory**.
  - **Head**: a fat ellipsoid 1.9 m wide and 2.4 m long (z 6.0 to 8.4), with a 0.2 m flared rim where it meets the shaft. Its tip is 3 m from the conservatory glass.
- **TOOLS** (all three are on Jay's table from the first frame. This is the Chekhov's gun.)
  - **Shears**: two flat steel blades 0.3 m long with wooden handles (cylinders). *Snip.*
  - **Electric trimmer**: a yellow plastic body (box) with a 0.5 m toothed blade bar and an **orange coiled cable** that runs to Jay's back door.
  - **Petrol hedge-cutter**: a **red** engine body (box with a black cylinder for the engine), a pull-cord T-handle, a black loop handle and a 0.75 m double-sided blade bar. It puffs **blue exhaust smoke**. **Orange ear defenders** (two cups on a black band) hang from its handle.
- **THE LEAVES**: the cut-off hedge. Every voxel that gets hidden spawns 1–3 **leaf particles** (small flat green quads, some yellow-green) that spray off the blade, tumble and flutter down. During the petrol cut they make a **dense green blizzard** that swallows the whole hedge.
- **BACKGROUND LIFE**: sparrows on the bird bath (they flee at the petrol roar), a **distant lawnmower** droning a few gardens away, a white jet contrail high up, and the Peeker in the crane shot.

### Blocking (so nobody walks through anything)
- **JAY'S MARK**: (−2.35, 6.3), facing +x into the hedge's near end (the future head), on his side. The table is behind him at (−2.5, 5.0). For the petrol cut he exits along the hedge toward +z, and the cloud hides him.
- **GERALD'S LEAN**: (+0.45, 4.6) on his patio between the conservatory front (z = 3.0) and the hedge start (z = 6.0). His forearms rest on the low fence and he faces −x toward Jay.
- **GERALD'S RETREAT**: in scene 8 he backs off the patio onto his lawn to (+4.5, 9.5) and stays there, facing the hedge (−x), for the rest of the film.
- **JAY AT THE END**: he walks out of the cloud on his side, back to the low fence at (−0.5, 4.3), just in front of the head of the hedge (so Gerald can see him past it). He leans the cutter against the fence, and the ear defenders are round his neck.
- **MARGARET**: inside the conservatory at (+1.9, 2.2) (centred in the second bay, clear of the mullions), facing the blinds (+z).

---

## HOOK

**0. FLASH-FORWARD. INT. CONSERVATORY, FLOOR-LEVEL CLOSE-UP (0:00–0:02.0, slow motion, 0.2×)**
Camera on the terracotta tiles, looking up past the leg of a wicker chair. **A floral teacup tumbles toward the lens in extreme slow motion**, turning over as a ribbon of tea curls out of it. Behind it, through the glass, the garden is a soft out-of-focus **wall of green**. Just before the cup hits the tiles:
**HARD CUT** on a sharp *SNIP* (the shears, scene 1). No smash yet.
SFX: one long, wobbly, slowed-down bird tweet, then the snip.

## ACT ONE: THREE DEMANDS, THREE TOOLS

**1. EXT. JAY'S GARDEN, MEDIUM (0:02.0–0:05.0)**
Jay stands at JAY'S MARK and **clips the near end of the hedge with hand shears**, slowly and neatly. *Snip. Snip.* A few leaves fall. He's chewing gum and nodding slightly to a tune only he can hear. The hedge towers a metre above his cap, shaggy and dark. **On the teak table behind him: the yellow trimmer and the red petrol cutter, with the orange ear defenders hanging off it** (in clear focus, held for a beat).
SFX: birdsong, the distant lawnmower and Jay's soft tuneless whistle.

**2. EXT. BOUNDARY, OVER JAY'S SHOULDER (0:05.0–0:09.9)**
Jay's cap and shoulder in the foreground left, with the hedge's near end filling the left of frame. Across the low fence, **Gerald rises into view** at GERALD'S LEAN with his cup and saucer and sets his forearms on the fence.
> **GERALD** *(clipped, plummy, a pleasant tone with contempt underneath)*: That hedge is a disgrace. Eight feet, not an inch more.

Jay stops clipping. He looks at Gerald, then **up at the hedge**. He **holds his thumb up at arm's length and squints along it**, sizing the hedge like a painter. *(This sets up the thumbs-up.)* He gives a small, thoughtful nod and doesn't clip.

**3. EXT. GERALD'S PATIO, CLOSE-UP ON GERALD (0:09.9–0:12.6)**
Gerald, pinker now. His eyebrows drop and he jabs a finger down at the fence top. The tea slops into the saucer.
> **GERALD** *(sharper, a schoolmaster)*: Did I say you could stop? **Lower!**

**4. EXT. JAY'S GARDEN, TIGHT ON THE TABLE AND TOOL (0:12.6–0:15.4)**
Jay's gloved hand **lays the shears on the table** and picks up the **yellow electric trimmer**. *Click.* **BZZZZZZ.** The camera tilts up with it as he raises it into the hedge's near end, and **twigs and leaves spray at the lens**. Keep it tight: tool, gloves, leaves and Jay's calm chewing face. The hedge reads only as texture.
SFX: the trimmer's high, angry-wasp buzz.

**5. EXT. BOUNDARY, LOW PROFILE TWO-SHOT (0:15.4–0:18.2)**
Camera low on the boundary line, looking along the low fence. Jay is on the left with the buzzing trimmer and Gerald is on the right, leaning in, **red now**, with veins showing and the saucer rattling.
> **GERALD** *(full bellow over the buzz, voice cracking on DEAF)*: Are you **DEAF**, boy?!

Jay **switches the trimmer off.** Sudden silence, just birdsong. He turns his head and looks at Gerald with a long, flat stare. Beat.

**6. EXT. JAY'S GARDEN, CLOSE-UP ON JAY (0:18.2–0:21.8)**
Gerald is soft-focus in the background, his outrage faltering into confusion. Jay sets the trimmer down out of frame. Without hurrying, he **lifts the orange ear defenders off the petrol cutter and puts them on**, one cup and then the other. *(This is his only answer to "Are you deaf?")* He hefts the red cutter into frame and grips the pull cord.
**Yank 1**: *put-put-ptt*. It dies, with a puff of blue smoke.
**Yank 2**: **BRRRAAAAAAAAANNG.** It roars into life. The ear defenders mean Jay doesn't even blink.
SFX: the birds on the bird bath scatter (a quick flutter heard off screen).

## ACT TWO: THE STORM

**7. EXT. HEDGE, LOW TRACKING CLOSE-UP ON THE BLADE (0:21.8–0:23.2)**
The roaring blade bar bites into the hedge and **the camera rushes along beside it**, low and fast. A firehose of leaves and twigs blasts past the lens, with Jay's grinning, chewing face strobing through the green. **No wide**, and no read of the hedge line.
SFX: the engine screams up in pitch, plus a woody shredding crackle.

**8. EXT. GERALD'S LAWN, GROUND-LEVEL WIDE ALONG THE HEDGE (0:23.2–0:26.0)**
Camera low at the lawn's near corner, looking down the length of the hedge, which is foreshortened into a lumpy green wall. **A huge leaf cloud erupts from the near end and races away down the hedge** at cartoon speed, tall and boiling, and swallows it end to end. The roar Dopplers away into the distance, then **comes tearing back**. Leaves rain across the lawn.
In the foreground, **Gerald backs off his patio onto the lawn** to GERALD'S RETREAT, holding his cup high and shielding it with his saucer like a man in a hailstorm. His hair is blown flat.
The hedge itself is never visible through the cloud.

**9. EXT. GERALD'S LAWN, CLOSE-UP ON GERALD (0:26.0–0:28.6, slow motion, about 0.5×)**
**The engine cuts out.** Total silence. **Even the distant lawnmower has stopped.**
Gerald is frozen, **covered in leaves**, with a twig sticking out of his hair. Leaves seesaw down around him in slow motion. **One leaf lands in his tea.** *Plip.* He slowly lowers the saucer and looks up past the camera toward the hedge. His eyebrows climb, and climb.
SFX: one sparrow chirps, then nothing.

## ACT THREE: THE REVEAL

**10. EXT. GERALD'S GARDEN, CRANE UP FROM BEHIND GERALD (0:28.6–0:33.6)**
The shot starts tight on the back of Gerald's leaf-covered head, at ground level, so his head blocks the hedge. **The camera cranes up and up over him**, tilting down as it rises, while the last leaves drift past the lens. It **settles high above the lawn looking down**, and the whole hedge is laid out across the frame like a map:
**the hedge has been cut to exactly eight feet, into a giant cock and balls.** The two round balls sit either side of the white rear gate on the left of frame. The long, neat shaft runs across the gardens and curves gently to the right, so **its head points straight at the conservatory** in the right of frame. Tiny Gerald stands on the striped lawn below it, with a ring of fallen leaves on the grass around the whole shape.
Hold the frame. In the next garden beyond Jay's, at the far fence, **the Peeker's sunhat rises over the fence**. Her mouth drops open, she lowers her sunglasses, and **she sinks slowly back out of sight.**
SFX: silence, then one wood pigeon coos twice, slowly.

**11. EXT. BOUNDARY, LOW TWO-SHOT FROM GERALD'S LAWN (0:33.6–0:37.2)**
Low on Gerald's patio, looking across the low fence. **Jay strolls out of the settling haze** to the fence. The ear defenders are round his neck and he leans the petrol cutter against the fence, where it ticks as it cools. **The head of the hedge looms at the left of frame.** He gives Gerald a **big cheerful thumbs-up** and a grin. *(This pays off the thumb measure in scene 2.)*
> **JAY** *(friendly, matter-of-fact, South London)*: Eight foot. Exactly, mate.

**12. EXT. CONSERVATORY, FROM THE HEDGE'S HEAD (0:37.2–0:39.9)**
The camera sits just in front of the hedge's head, looking at the conservatory 3 m away, with a fringe of fresh-cut privet in the foreground. **The white roller blinds rise** with a cheerful *zzzip*. **Margaret** stands there with her floral teacup, smiling out at a lovely morning. Then her smile fails. **Her eyes go wide and her jaw drops.** **Her fingers open and the cup drops out of frame below the sill** (this is the hook's slow-motion cup, now at normal speed).
**SMASH.** A bright crack of china and a tinkle of pieces.

**13. EXT. GERALD'S LAWN, CLOSE-UP ON GERALD (0:39.9–0:41.9)**
Gerald's leafy face, with the eyebrows at their highest. His teacup trembles on its saucer with a tiny rattle. A small, broken voice:
> **GERALD** *(barely audible, horrified)*: …Oh, good God.

**CUT** hard on the last syllable.

---

## Voice lines (ElevenLabs)
| file | who | line | delivery |
|---|---|---|---|
| `gerald-disgrace` | GERALD | That hedge is a disgrace. Eight feet, not an inch more. | Home Counties RP, 60s, plummy and clipped, pleasant tone over pure contempt |
| `gerald-lower` | GERALD | Did I say you could stop? Lower! | sharper and louder, a schoolmaster scolding a boy, snapped "Lower!" |
| `gerald-deaf` | GERALD | Are you DEAF, boy?! | full apoplectic bellow, shouting over machinery, voice cracking on DEAF |
| `jay-exactly` | JAY | Eight foot. Exactly, mate. | South London lad, 20s, relaxed and cheerful, completely sincere, a slight grin in the voice |
| `gerald-goodgod` | GERALD | …Oh, good God. | tiny, hoarse, almost a whisper, a man watching his world end |

The film reads without them: the rising redness of Gerald's face, the three tools, the ear defenders and the crane shot carry the story.

## Build notes (new for the engine)
- **Strip the field, booth and haze from `occupied`.** Build the gardens set from boxes: two house backs (cream render and brick), lap-panel fences (boxes with horizontal grooves), the low fence, the rear fence with a white gate, a striped lawn (alternate the light/dark green per 0.9 m strip along z), the patios (grey slab plane), the bird bath (cylinder plus a shallow bowl), the rose bed (small red and pink spheres on dark green clusters), the background roofs and trees (sphere clusters), and a wheelie bin. Use a high midday sun with crisp shadows and a light-blue sky gradient.
- **Conservatory**: a glass box (`MeshPhysicalMaterial`, transmission or low-opacity glass), white frame mullions, a brick plinth and a pitched roof. **Roller blinds**: one white plane per bay, scaled on y from the top (down = 1, up = 0.05) with an ease-out roll in scene 12. Interior: a wicker chair and a tiled floor for the hook.
- **Hedge voxels**: a single `InstancedMesh` of 0.2 m cubes covering the original hedge volume (about 15 m × 3.2 m × 3.2 m plus the end mound). To save instances, fill only the shell plus 2 voxels deep. Per-instance green colour with jitter. Each voxel stores its **cut time** `tc`. If `tc` is infinite the voxel is inside THE SHAPE and stays. Otherwise it is hidden once story time passes `tc` (scale it to 0 in the matrix).
  - **Mask (the voxels that stay)**: a voxel at (x, y, z) stays if it is under the height field of any of these:
    - **Balls**: domes at (±1.45, 19.2), radius 1.35, top 2.2.
    - **Shaft**: a centreline polyline from (0, 18.6) straight to (0, 11.0), then a smooth bend to (+0.6, 6.0), half-width 0.75, rounded-top height `2.44·sqrt(1 − (d/0.75)²)` floored at 1.6 at the edges.
    - **Head**: an ellipsoid around the centreline from z 6.0 to 8.4, half-width 0.95, top 2.44, plus a 0.1 m flared rim ring at z ≈ 8.4.
    - Clamp everything to y ≤ 2.44.
    - **Check the silhouette** from the scene 10 end camera before animating anything else. If the plan doesn't read instantly, widen the gap between shaft and balls by one voxel and make the head flare more.
  - **Cut schedule (`tc`)**:
    - Shears (scenes 1–2): a handful of top voxels at z 6–6.6 on Jay's side.
    - Trimmer (scene 4): x < 0, z 6–7.2.
    - Petrol cut (scenes 7–8): a **cut front** sweeps z 6 → 20.6 over 1.4 s of story time and then back, taking every remaining non-mask voxel, with `tc` = front arrival time plus a little hash jitter.
    - All voxels outside the mask are gone before scene 9 begins.
- **Leaf particles**: one pooled system. Each voxel that's cut spawns 1–3 leaf quads at its position with an outward and upward velocity (biased away from the blade), tumbling rotation, drag and flutter (a sine sway on x and z), and they rest on the ground (y = 0.01) with a slow fade. Deterministic from `rng(voxelIndex)` and driven by story time so it scrubs. Add a few big **soft green-brown cloud sprites** that ride the petrol cut front to make the "storm" opaque in scene 8 and dissipate during scene 9. Scene 10 needs a **ring of settled leaves** on the lawn around the shape (the leaves at rest).
- **Gerald rig**: `makePerson` with new options:
  - `cardigan` (a top layer with a button strip) and a `cravat` (a small burgundy cone or box at the neck).
  - Bushy brows: scale the existing brow boxes about 1.8× in white.
  - Hair `swept` (a back-swept cap).
  - A **cup and saucer** prop in his left hand: a cylinder cup, a flat disc saucer and a brown tea disc that tilts and slops.
  - **Face redness**: lerp the skin colour from #e8a08a to #d0584a across scenes 2, 3 and 5.
  - **Leaves on him**: in scenes 9–13, attach about 15 leaf quads to his head and shoulders plus a twig in his hair.
  - Poses: fence lean, finger jab, bellow (chest forward, head out), backing walk with the cup held high, frozen look-up.
- **Jay rig**: `makePerson` with a cap (a half-sphere plus a brim box), a chain (thin torus), track stripes (white boxes down the outer legs), yellow gloves, a gum-chewing jaw bob (mouth y-scale wobble) and half-lidded eyes (eyelid boxes covering the top of the eyes). Poses: clip with shears (two-hand open/close), **thumb measure** (arm out, thumb up, head tilt), trimmer hold, put on ear defenders, pull-cord yank (big right-arm pull with a torso twist), cutter on shoulder, fence lean and **thumbs-up**. The ear defenders mount on the head (on) or the neck (off).
- **Margaret rig**: `makePerson` at scale 0.9 with a grey bob, a twinset and pearls, and a floral cup in her right hand. The face takes her from smile to shock (eyes wide, mouth open). The cup detaches and falls on a parabola with spin (the hook reuses the same fall seen from floor level).
- **Peeker**: head, hat (a wide flat cylinder plus a crown), sunglasses and two hand spheres on the fence top. It rises and sinks on y during scene 10 and isn't rigged.
- **Birds**: two sparrows on the bird bath (small body spheres) that flap off at the roar in scene 6, and one wood pigeon sound in scene 10 (no mesh needed).
- **WARP**: the hook is a **flash-forward** (`TEASE`-style remap as in `road-rage`): film 0–2.0 shows story time from scene 12's cup drop at about 0.3×. After that, story runs linearly from scene 1. Run scene 9 at about 0.5× (leaves settling, the plip). Everything else is at normal speed so the voice lines sit naturally. Cut at 41.9 s with no end card. No `addBubble`, no title.
- **Camera list (`cameraAt`)**:
  - 0: floor-level close-up in the conservatory.
  - 1: medium on Jay's side.
  - 2: over Jay's shoulder.
  - 3: close-up on Gerald.
  - 4: tight on the tool with a tilt.
  - 5: low profile along the fence.
  - 6: close-up on Jay.
  - 7: low fast track along the blade.
  - 8: ground-level wide from (7.5, 0.5, 6.5) toward (0, 2, 16).
  - 9: close-up on Gerald.
  - 10: crane from (6.3, 1.7, 9.9) behind Gerald's head up to about (9, 17, 13) looking at (0.3, 0, 13), ease-in-out with the tilt leading the rise. Screen-right is −z, so the head (and the conservatory) sit frame right and the balls frame left.
  - 11: from (2.5, 1.4, 5.75) across the low fence to Jay at (−0.5, 1.45, 4.3).
  - 12: from (1.85, 1.42, 4.95) looking at Margaret through the blinds (1.85, 1.12, 2.3).
  - 13: close-up on Gerald.
  - **Rule: before scene 10, no camera may sit above 1.8 m or show the hedge's plan.**
- **New SFX in `makeSynth`**:
  - `snip` (short bright metallic noise click).
  - `trimmer` (a buzzy square wave around 110 Hz plus band-passed noise, with load wobble when cutting).
  - `pullFail` (sputter: three decaying put-puts).
  - `petrol` (two-stroke roar: sawtooth around 90 Hz with a fast amplitude LFO, rev-up pitch, a Doppler pitch and gain envelope for the run down the hedge and back, and a hard stop).
  - `shred` (crackly filtered noise layered under the petrol).
  - `leaves` (a soft rustle as the leaves settle).
  - `plip`.
  - `blinds` (a quick ratchety zip).
  - `smash` (a bright noise transient plus a few high sine "tinks").
  - `teaRattle` (a tiny cup-on-saucer chatter).
  - `whistle` (Jay's tuneless hum).
  - `lawnmower` (a distant low-passed drone that stops dead at scene 9).
  - `pigeon` (two soft hoots).
  - Reuse `birdsong` (dropping to one chirp in scene 9) and the hook's slowed tweet (a pitch-dropped chirp).
