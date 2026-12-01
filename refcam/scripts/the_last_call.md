# REF CAM: "THE LAST CALL"
*Interactive first-person short. Vertical 9:16, about 60–75 seconds. The viewer is the referee.*

---

## The setup (shown before play)

**Cup final. 90+4'. 1–1.** The winner lifts the trophy.
The video replay system has **gone down**. Whatever you decide stands.

On-screen card, 2 seconds:
> **YOU ARE THE REFEREE.**
> **NO REPLAYS. NO SECOND CHANCE.**

---

## SCENE 1: The run (0:00–0:18)

**VISUAL:** Ref cam. Heavy breathing. You jog behind play as BLUE #9 (Kade) picks up the ball at halfway. The crowd noise builds.

**SFX:** Breathing, studs on grass, crowd rising.

**ASSISTANT REF (earpiece, crackly):** "Comms only, ref. VAR's dead. It's all you."

**YOU (breathless, under your breath):** "Great. Just great."

Kade beats one man, then two. RED #4 (Okafor) tracks back. **Okafor is already on a yellow card.** Show a small "⚠ #4 BOOKED 61'" tag above him for a second.

---

## SCENE 2: The moment (0:18–0:26)

**VISUAL:** Kade cuts into the box. Okafor slides in. The camera is **blocked for half a second** as RED #6 runs across your line of sight.
When the view clears, Kade is falling. Did Okafor touch the ball, the man, or nothing?

Make the contact **truly unclear**: the slide arrives, a boot flicks up, and Kade goes down a beat later than you'd expect.

**SFX:** A thud. The crowd ERUPTS. Half scream "PENALTY!", the other half "DIVE!"

**VISUAL:** Slow-motion freeze. Heartbeat sound. The screen desaturates.

---

## SCENE 3: The pressure (0:26–0:36)

Quick cuts, all first-person:

- **Kade** on the ground, clutching his ankle, looking straight at you: "He took me! Ref, he TOOK me!"
- **Okafor**, hands up, right in your face: "I got the BALL! I got the ball, ref! Don't you DARE!"
- **Red captain** shouting at Kade: "He's been diving all game!"
- **Assistant ref (earpiece):** "...I didn't see it. Sorry. Your call."
- You glance at the big screen: **90+4' — 1–1**
- Your own hand trembles as it reaches for your pocket.

**INNER VOICE (quiet, over the heartbeat):**
"If it's a foul, it's a penalty, and he's off. If it's a dive, *he* gets booked.
If I get it wrong, I'm the story for the rest of my career."

---

## SCENE 4: YOU DECIDE (0:36–0:41)

The screen freezes. Three options appear:

> **🅰 PENALTY**: point to the spot. Okafor gets a second yellow and is sent off.
> **🅱 DIVE**: book Kade for simulation. Play restarts with a free-kick to Red.
> **🅲 PLAY ON**: wave it away. No foul, no card.

**ON-SCREEN TEXT:** *"Comment A, B or C. The ending you pick is the one we post next."*

*(For TikTok or Shorts, end Part 1 here and post the three endings as Part 2, 3 and 4. For YouTube or a web player, use a branch link or chapter markers.)*

---

## ENDING A: PENALTY (≈ 25s)

- Whistle. Your arm points to the spot. The stadium **explodes**.
- You pull out a yellow, then a red. Okafor stares at you, shaking his head, and walks off slowly.
- Kade scores. **2–1.** The final whistle blows.
- **Sting:** a phone in the tunnel shows a fan's clip from the stands. Slowed down, it shows **Okafor's toe touched the ball first.**
- **Final text:** *"You won them the cup. Did you take it from someone else?"*

## ENDING B: DIVE (≈ 25s)

- Whistle. You wave Kade up and show **him** the yellow card. Boos rain down from one end and cheers from the other.
- Kade, furious: "You've just cost us the FINAL."
- Extra time. Red scores on the counter. **Red win 2–1.**
- **Sting:** in the tunnel, the club doctor mutters to Kade's coach: "That ankle's swelling. Someone caught him."
- **Final text:** *"You stopped a cheat... or punished the one honest man on the pitch."*

## ENDING C: PLAY ON (≈ 25s)

- You wave your arms: "Play on!" Both sets of players stop, confused, and look at you.
- Red keep the ball and break while Blue argue. Their striker is clean through on goal...
- **Hard cut to black just before the shot.** Only the crowd's roar and the final whistle are heard.
- **Final text:** *"You didn't choose. The game chose for you."*

---

## Production notes for the ref cam scene

| Beat | What to build in Blender |
|---|---|
| Blocked view | RED #6 crosses 1–2 m from the camera (big, blurry), timed for the moment of contact |
| Unclear contact | Slide reaches the ball and the boot at the same frame; Kade's fall is 0.2s late |
| Player confrontation | Two players walk up close to the camera, arms out (the existing protest pose) |
| Freeze / "You decide" | Hold one frame, desaturate in ffmpeg, add the three options with drawtext |
| Endings | Reuse the existing whistle/card arm; add a red card (a copy of the card with a red material) |

**Why the choice is hard:** each option is defensible and each has a cost.
No ending is "correct". The stings make sure whatever the viewer picks still bites, which drives comments and replays.
