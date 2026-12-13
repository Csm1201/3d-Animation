/**
 * "What if a real gay guy spawned in the Taliban? PART 4": the squad photo.
 * Script: docs/scripts/what-if-gay-guy-spawned-in-taliban-part-4-script.md
 * Bad style failed, so the boss flips the bait to fabulous style: he and four fighters dress in sequins and boas so
 * he'll "come to his own people". He isn't fooled, shouts "OMG BOYS!", takes a squad selfie, posts it, it goes viral,
 * and he strolls off while the camp stares at four million likes.
 * No religion; rifles never shown in the glam scenes and never aimed at him; he's never hurt; he wins; the outfits are a
 * disguise, nobody in the camp turns gay. The app on the phone is a made-up generic one ("Glitter").
 */
import React from 'react';
import {AbsoluteFill, Audio, Freeze, Img, Sequence, getInputProps, staticFile, useCurrentFrame} from 'remotion';
import {IcosahedronGeometry, MeshStandardMaterial} from 'three';
import {canvasTex, once} from '../../character3d/common';
import {BodySpec, idleSpec} from '../../core/sportPoses';
import {Cam} from '../../character3d/stage';
import {Style} from '../../character3d/Worker3D';
import {Actor, runAlong} from './Episode2';
import {handLocal} from './Episode4';
import {FONT} from './Overlays';
import {Camp, Caption, Grade, HIM, JOY, MEN, Palm, SMUG, STARE, boxG, clamp01, cylG, faceAt, flat, glowM, keep, lerp, planeG, smooth, v3} from './GayCampExample';
import {BOSS, BOSS_SCALE, Card0, SHOUT, Shot, Spark, mouth, talking, yawTo} from './GayCampPart2';
import {Post, Village, holdLow} from './GayCampManhunt';
import {TrapBarrel, TitleBanner} from './GayCampTrap';

export const SF_FPS = 30;
const F = (s: number) => Math.round(s * SF_FPS);

// ---------------------------------------------------------------- timeline (seconds)
const T_D9 = 1.5; // "Day 9" card
const A0 = 1.9; // the road: his barrel, empty
const T_LID = 2.9;
const T_EMPTY = 3.3; // fighter: "...Empty, boss." (1.33, ElevenLabs Rayan)
const A1 = 4.7; // the boss reads the card, eye twitch
const B0 = 6.5; // the plan, at the camp
const T_FAILED = 6.8; // boss: "Bad style... failed." (2.35)
const T_GOODS = 9.4; // boss: "So. GOOD style. He will come... to his own people." (4.44)
const T_OPEN = 11.6; // the crate of boas and sequins opens
const T_WHERE = 14.1; // fighter, holding up a boa: "Boss... where did you get these?" (2.25, ElevenLabs Ahmed)
const T_ASK = 16.5; // boss: "Don't ask." (1.22)
const C0 = 17.9; // the reveal: the glam squad
const T_ITCH = 19.0; // fighter 4: "...It itches." (1.78, ElevenLabs Ahmed)
const T_D10 = 20.6; // "Day 10" card
const D0 = 21.0; // he arrives in the square
const T_STOP = 22.3;
const T_OMG = 22.6; // him: (gasp) "OMG, BOYS!" (gasp starts 0.37 s earlier; 2.8 in all)
const T_NOWW = 25.15; // boss, whispering: "...Now." (1.07)
const E0 = 26.2; // the squad photo
const T_SQUAD = 27.3; // him: "Squad photo!" (1.88)
const E1 = 27.9; // cut to the selfie angle; they freeze up, awkward
const T_FLASH = 28.9; // the flash (freeze)
const T_SEND = 29.8; // he taps send
const F0 = 30.6; // the buzz
const T_POSTED = 30.8; // him: "Posted! Tagged! You're welcome!" (2.76)
const T_PING = 33.0; // the boss's phone pings
const F1 = 33.2; // push in over the boss's shoulder
const G0 = 34.2; // his POV: the post
const T_VIRAL = 36.6;
const H0 = 37.4; // the reaction
const T_FAMOUS = 37.6; // fighter: "Boss... we are famous." (2.48, ElevenLabs Rayan)
const T_SHADES = 38.4; // fighter 3 lowers his star shades
const T_MILLION = 40.5; // boss: "...Four million likes." (1.95)
const T_JOKE = 42.65; // boss, phone lowered, flat: "My life... is a joke." (2.30)
const I0 = 45.0; // the square is empty
const T_DELETE = 45.4; // boss: "Get him! NOW!!" (1.54, ElevenLabs Pharaoh)
const J0 = 46.7; // the road: he walks off
const T_FOLLOW = 47.0; // him: "Mwah! Don't forget to follow, boys!" (2.92)
const T_TURN = 47.8;
export const SF_FRAMES = F(50.8);
const HOOK_T = T_FLASH - 0.03; // the hook plays the selfie from the flash

// ---------------------------------------------------------------- cast
/** Him, in his own look: pink shades, pink boa, the cream robe with the pink trim. */
export const ME = (shades = true): Style => ({...HIM(shades), kit: {...HIM(true).kit!, shirt: '#f3ede2', trim: '#ff4fa8'}, hat: {kind: 'turban', color: '#1a1a1c', band: '#ff4fa8'}});
/** The boss in his usual black and gold, with the salon beard from Part 3. */
const BOSS_PLAIN: Style = BOSS('glam');
/** The boss in glam: gold sequins, a pink boa, pink shades (the hearts are a prop). */
export const BOSS_GLAM: Style = BOSS('glam', {
  kit: {shirt: '#e0a91c', shorts: '#e0a91c', socks: '#0d0d0f', trim: '#ffd23a', longSleeves: true, trousers: true, robe: true, pattern: 'sequin'},
  boa: '#ff6ec7',
  shades: true,
  shadesColor: '#ff2fa0',
  shadesShape: 'heart',
});
const fighterKit = (i: number) => MEN[i].st.kit!;
/** The four fighters in glam. */
export const GLAM: Style[] = [
  {...MEN[0].st, kit: {...fighterKit(0), shirt: '#ff2f9a', trim: '#ff2f9a', pattern: 'sequin'}},
  {...MEN[1].st, kit: {...fighterKit(1), shirt: '#b98cff', trim: '#f4f0ff'}, boa: '#ffffff'},
  {...MEN[2].st, kit: {...fighterKit(2), shirt: '#d9a520', trim: '#ffd23a', pattern: 'sequin'}, shades: true, shadesColor: '#f4f4f4', shadesShape: 'star'},
  {...MEN[3].st, kit: {...fighterKit(3), shirt: '#22c7c0', trim: '#22c7c0'}, boa: '#ff6ec7'},
];
const PLAIN: Style[] = MEN.map((m) => m.st);

// ---------------------------------------------------------------- props
/** A phone in the hand: pink case (his) or black; the glowing screen faces the holder (-x). */
// The phone sits just in front of the fist (toward the holder) and a little above it, so the fist grips its
// back and lower edge instead of poking through the screen.
const Phone: React.FC<{pink?: boolean; glow?: number}> = ({pink, glow = 1.2}) => (
  <group rotation={[0, 0, 0.25]}>
   <group position={[-0.062, 0.045, 0]}>
    <mesh geometry={boxG(0.016, 0.16, 0.08)} material={flat(pink ? '#ff5fb7' : '#16161a', 0.35, 0.2)} castShadow />
    <mesh geometry={boxG(0.004, 0.145, 0.068)} material={glowM('#ffd6ef', glow)} position={[-0.009, 0, 0]} />
    <mesh geometry={cylG(0.009, 0.009, 0.004, 10)} material={flat('#0a0a0a', 0.2)} position={[0.009, 0.055, 0.022]} rotation={[0, 0, Math.PI / 2]} />
   </group>
  </group>
);
/** A loose feather boa in the hand, hanging down. */
const HandBoa: React.FC<{c: string; t: number}> = ({c, t}) => (
  <group>
    {Array.from({length: 9}, (_, k) => (
      <mesh key={k} geometry={keep('boaBall2', () => new IcosahedronGeometry(0.05, 0))} material={flat(c, 0.95)} position={[0.03 * Math.sin(t * 5 + k), -k * 0.065, 0.02 * Math.cos(t * 4 + k)]} />
    ))}
  </group>
);
/** The note in the barrel: a pink lipstick kiss and "Too slow, boys x". */
let NOTE_MAT: MeshStandardMaterial | null = null;
const noteMat = () =>
  (NOTE_MAT =
    NOTE_MAT ??
    new MeshStandardMaterial({
      roughness: 0.8,
      map: once('tooSlowNote', () =>
        canvasTex(400, 300, (g) => {
          g.fillStyle = '#fff6fa';
          g.fillRect(0, 0, 400, 300);
          g.fillStyle = '#ff2f8a';
          const lip = (cx: number, cy: number, s: number) => {
            g.beginPath();
            g.ellipse(cx - 22 * s, cy - 6 * s, 30 * s, 16 * s, -0.25, 0, Math.PI * 2);
            g.ellipse(cx + 22 * s, cy - 6 * s, 30 * s, 16 * s, 0.25, 0, Math.PI * 2);
            g.fill();
            g.beginPath();
            g.ellipse(cx, cy + 14 * s, 46 * s, 18 * s, 0, 0, Math.PI * 2);
            g.fill();
          };
          lip(300, 80, 1);
          g.fillStyle = '#3a1a2a';
          g.textAlign = 'center';
          g.font = 'italic 700 60px Georgia, serif';
          g.fillText('Too slow,', 170, 175);
          g.fillText('boys x', 200, 245);
        }),
      ),
    }));
const Note: React.FC = () => (
  <group>
    <mesh geometry={boxG(0.008, 0.21, 0.28)} material={flat('#fff6fa', 0.8)} />
    <mesh geometry={planeG} material={noteMat()} position={[0.006, 0, 0]} rotation={[0, Math.PI / 2, 0]} scale={[0.27, 0.2, 1]} />
  </group>
);
/** The crate of costumes: lid flips open, boas and sequins glitter inside. */
const CostumeCrate: React.FC<{x: number; z: number; open: number; t: number}> = ({x, z, open, t}) => (
  <group position={[x, 0, z]} rotation={[0, -0.3, 0]}>
    <mesh geometry={boxG(0.7, 0.5, 0.5)} material={flat('#8a6a44')} position={[0, 0.25, 0]} castShadow receiveShadow />
    <group position={[0, 0.5, -0.25]} rotation={[-open * 1.9, 0, 0]}>
      <mesh geometry={boxG(0.72, 0.04, 0.52)} material={flat('#7a5a38')} position={[0, 0.02, 0.26]} castShadow />
    </group>
    {open > 0.2 ? (
      <group position={[0, 0.5, 0]}>
        {Array.from({length: 12}, (_, k) => (
          <mesh key={k} geometry={keep('boaBall3', () => new IcosahedronGeometry(0.07, 0))} material={flat(['#ff6ec7', '#ffffff', '#b98cff'][k % 3], 0.9)} position={[-0.28 + (k % 6) * 0.11, 0.03 + 0.04 * Math.sin(k * 2.3), -0.12 + Math.floor(k / 6) * 0.2]} />
        ))}
        <mesh geometry={boxG(0.3, 0.02, 0.18)} material={flat('#e0a91c', 0.3, 0.5)} position={[0.32, -0.05, 0.25]} rotation={[0.2, 0, -0.9]} />
        {Array.from({length: 10}, (_, k) => (
          <Spark key={k} p={[-0.3 + k * 0.07, 0.15 + 0.25 * Math.abs(Math.sin(t * 3 + k)), 0.1 * Math.sin(k)]} s={0.018 * open} c={k % 2 ? '#ffd23a' : '#ffffff'} />
        ))}
      </group>
    ) : null}
  </group>
);
const Crate: React.FC<{x: number; z: number}> = ({x, z}) => <mesh geometry={boxG(0.5, 0.42, 0.45)} material={flat('#8a6a44')} position={[x, 0.21, z]} castShadow receiveShadow />;

// ---------------------------------------------------------------- shared pose bits
const HIP: [number, number] = [-25, 115];
const PHONE_LOOK: [number, number] = [62, 105]; // phone held up at chest height, looking at it
const twitch = (t: number) => (Math.sin(t * 37) > 0.6 ? 1 : 0);

// ---------------------------------------------------------------- A: Day 9, the barrel at the bottom of the road
const ShotRoad: React.FC = () => {
  const frame = useCurrentFrame();
  const t = frame / SF_FPS + A0;
  if (t >= A1) {
    // the boss reads the note; his eye twitches
    const tw = twitch(t);
    return (
      <Shot cam={{position: v3(0.2, 1.55, 3.4), target: v3(0, 1.15, 0), fov: 50}} sky="#f0b47a" fog={[15, 70]} set={<Camp t={t} />}>
        <Palm x={-1.6} z={-1.8} s={0.8} t={t} i={2} />
        <Actor
          scale={BOSS_SCALE}
          style={BOSS_PLAIN}
          x={0}
          z={0}
          yaw={yawTo(0.15, 1)}
          spec={{...idleSpec(frame, 0.1), lean: 4, headTilt: 14 + 3 * tw, nearArm: [40, 105], farArm: [22, 40]}}
          frame={frame}
          look={{...STARE, brows: tw ? -1 : -0.6, browLift: tw ? 0.9 : -0.2, mouth: 'flat', pupils: 0.6}}
        >
          {(pose) => (
            <group position={handLocal(pose, false).add(v3(0.05, 0.08, 0))} rotation={[0, 0, 0.35]}>
              <Note />
            </group>
          )}
        </Actor>
      </Shot>
    );
  }
  // two fighters run in and pop the lid off his barrel, lying on its side by a palm
  const RUN = [
    {i: 0, from: {x: -3.2, z: 1.2}, to: {x: -0.55, z: 0.55}},
    {i: 1, from: {x: -3.6, z: 0.2}, to: {x: 0.35, z: -0.55}},
  ];
  const lid = clamp01((t - T_LID) / 0.5);
  const noteUp = smooth(clamp01((t - T_EMPTY + 0.2) / 0.5));
  return (
    <Shot cam={{position: v3(0.6, 1.6, 5.4), target: v3(-0.2, 0.75, 0), fov: 52}} sky="#f0b47a" fog={[15, 70]} set={<Camp t={t} />}>
      <Palm x={0.9} z={-1.3} s={0.85} t={t} i={1} />
      <group position={[0.15, 0.42, 0]} rotation={[0, 0.5, Math.PI / 2]}>
        <group position={[-0.4, 0, 0]}>
          <TrapBarrel x={0} z={0} lid={lid > 0 ? 1 : 0} />
        </group>
      </group>
      {lid > 0 && lid < 1 ? (
        <mesh geometry={cylG(0.36, 0.36, 0.05, 16)} material={flat('#6a4a2c')} position={[-0.3 - lid * 0.9, 0.3 + 0.7 * Math.sin(lid * Math.PI), 0.4 + lid * 0.4]} rotation={[lid * 6, 0, Math.PI / 2]} />
      ) : null}
      {RUN.map(({i, from, to}) => {
        const k = clamp01((t - A0) / 0.9);
        const r = runAlong((tt) => {
          const q = smooth(clamp01((tt - A0) / 0.9));
          return {x: lerp(from.x, to.x, q), z: lerp(from.z, to.z, q)};
        }, t, 0.7, i * 0.4);
        const there = k >= 1;
        const peering = there && t > T_LID - 0.2;
        return (
          <Actor
            key={i}
            style={PLAIN[i]}
            x={lerp(from.x, to.x, smooth(k))}
            z={lerp(from.z, to.z, smooth(k))}
            yaw={there ? yawTo(0.15 - to.x, 0 - to.z) : r.yaw}
            spec={there ? {...idleSpec(frame + i * 9, 0.2), lean: peering ? 18 : 6, headTilt: peering ? 12 : 0, nearArm: i === 0 && t > T_EMPTY - 0.3 ? [lerp(40, 120, noteUp), 60] : [40, 60], farArm: [30, 50]} : r.spec}
            frame={frame + i * 9}
            look={{...STARE, brows: 0.6, browLift: 0.6, mouth: talking(t, T_EMPTY, 1.3) && i === 0 ? 'open' : 'flat', mouthOpen: 0.3, pupils: 0.7}}
          >
            {(pose) => (
              <>
                {i !== 0 || t < T_EMPTY - 0.3 ? holdLow(pose) : null}
                {i === 0 && t > T_EMPTY - 0.3 ? (
                  <group position={handLocal(pose, false).add(v3(0.05, 0.08, 0))} rotation={[0, 0, 0.35]}>
                    <Note />
                  </group>
                ) : null}
              </>
            )}
          </Actor>
        );
      })}
    </Shot>
  );
};

// ---------------------------------------------------------------- B: the plan, at the camp
const POS_PLAN: [number, number][] = [[-1.55, 0.1], [-0.95, 0.95], [0.95, 0.95], [1.55, 0.1]];
const ShotPlan: React.FC = () => {
  const frame = useCurrentFrame();
  const t = frame / SF_FPS + B0;
  const open = smooth(clamp01((t - T_OPEN) / 0.5));
  const bossTalk = talking(t, T_FAILED, 2.1) || talking(t, T_GOODS, 4.7) || talking(t, T_ASK, 1.1);
  const holding = t > T_WHERE - 0.4;
  const lean = t > T_OPEN + 0.3 && t < T_WHERE;
  return (
    <Shot cam={{position: v3(0.25, 1.65, 6.6), target: v3(0.05, 1.0, -0.2), fov: 52}} sky="#f0b47a" fog={[20, 90]} set={<Camp t={t} />}>
      <Post x={-0.6} z={-1.4} poster />
      <CostumeCrate x={0.0} z={0.55} open={open} t={t} />
      <Actor
        scale={BOSS_SCALE}
        style={BOSS_PLAIN}
        x={0.0}
        z={-0.35}
        yaw={yawTo(0, 1)}
        spec={{...idleSpec(frame, 0.2), lean: -4, nearArm: t > T_OPEN - 0.4 && t < T_OPEN + 0.5 ? [80, 40] : bossTalk ? [55 + 15 * Math.sin(t * 6), 50] : [26, 58], farArm: [22, 40]}}
        frame={frame}
        look={{...STARE, brows: -0.9, browLift: -0.3, mouth: 'flat', pupils: 0.7, ...mouth(t, bossTalk, 9)}}
      />
      {POS_PLAN.map(([x0, z0], i) => (
        <Actor
          key={i}
          style={PLAIN[i]}
          x={x0}
          z={z0}
          yaw={yawTo(0 - x0, 0.2 - z0)}
          spec={{...idleSpec(frame + i * 9, 0.2), lean: lean ? 14 : 3, headTilt: lean ? 10 : 0, nearArm: i === 1 && holding ? [150, 20] : [26, 58], farArm: [40, 40]}}
          frame={frame + i * 9}
          look={{...STARE, brows: lean ? 0.9 : -0.3, browLift: lean ? 0.9 : 0, mouth: i === 1 && talking(t, T_WHERE, 2.2) ? 'open' : 'flat', mouthOpen: 0.3, pupils: 0.7}}
        >
          {(pose) => (
            <>
              {i !== 1 || !holding ? holdLow(pose) : null}
              {i === 1 && holding ? (
                <group position={handLocal(pose, false)}>
                  <HandBoa c="#ff6ec7" t={t} />
                </group>
              ) : null}
            </>
          )}
        </Actor>
      ))}
    </Shot>
  );
};

// ---------------------------------------------------------------- C: the reveal, the glam squad in a row
const ROW: number[] = [-1.5, -0.75, 0, 0.75, 1.5];
const ShotReveal: React.FC = () => {
  const frame = useCurrentFrame();
  const t = frame / SF_FPS + C0;
  const scratch = t > T_ITCH - 0.4;
  // order along the row: F1, F2, boss, F3, F4
  return (
    <Shot cam={{position: v3(0, 1.6, 6.8), target: v3(0, 1.0, 0), fov: 50}} sky="#f0b47a" fog={[20, 90]} set={<Camp t={t} />}>
      {ROW.map((x, k) => {
        const isBoss = k === 2;
        const i = k < 2 ? k : k - 1;
        const st = isBoss ? BOSS_GLAM : GLAM[i];
        const itchy = !isBoss && i === 3 && scratch;
        return (
          <Actor
            key={k}
            scale={isBoss ? BOSS_SCALE : 1}
            style={st}
            x={x}
            z={isBoss ? -0.15 : 0}
            yaw={yawTo(0, 1)}
            spec={{...idleSpec(frame + k * 7, 0.15), lean: 0, nearArm: itchy ? [118 + 10 * Math.sin(t * 24), 145] : [12, 14], farArm: [12, 14]}}
            frame={frame + k * 7}
            look={{...STARE, brows: isBoss ? -0.8 : -0.5, browLift: isBoss ? -0.3 : 0.1, mouth: itchy && talking(t, T_ITCH, 1.7) ? 'open' : 'flat', mouthOpen: 0.25, pupils: 0.7}}
          >
            {() => null}
          </Actor>
        );
      })}
    </Shot>
  );
};

// ---------------------------------------------------------------- the square: the squad, him, the photo, the buzz
type Who = {st: Style; boss: boolean; i: number};
const SQUAD: Who[] = [
  {st: GLAM[0], boss: false, i: 0},
  {st: GLAM[1], boss: false, i: 1},
  {st: BOSS_GLAM, boss: true, i: -1},
  {st: GLAM[2], boss: false, i: 2},
  {st: GLAM[3], boss: false, i: 3},
];
/** The line in the square, waiting. */
const LINE: [number, number][] = [[0.25, -0.35], [0.9, -0.55], [1.55, -0.75], [2.2, -0.5], [2.8, -0.3]];
/** The selfie cluster round him (he's at 0, 0.8): front pair, the boss behind him, back pair. */
const CLUSTER: [number, number][] = [[-1.0, 0.4], [1.08, 0.18], [0.42, 0.55], [-0.6, -0.35], [0.72, -0.45]];
/** In the selfie the back pair stand on crates so their heads clear the front row. */
const LIFT = [0, 0, 0, 0.42, 0.42];
const ME_AT = {x: -0.38, z: 0.95};
const poseFor = (w: Who, t: number, k: number): BodySpec => {
  const base = idleSpec(k * 13 + t * 30, 0.15);
  // Nobody poses: they freeze up. Stiff arms, clasped hands, a neck rub, a half-hearted wave.
  if (w.boss) return {...base, lean: -2, headTilt: -5, nearArm: [24, 78], farArm: [24, 78]};
  if (w.i === 0) return {...base, lean: 3, headTilt: 10, nearArm: [140, 128], farArm: [5, 6]};
  if (w.i === 1) return {...base, lean: -3, headTilt: -3, nearArm: [3, 4], farArm: [3, 4]};
  if (w.i === 2) return {...base, lean: 4, headTilt: 6, nearArm: [58 + 6 * Math.sin(t * 9), 72], farArm: [5, 6]};
  return {...base, lean: 8, headTilt: 12, nearArm: [20, 82], farArm: [20, 82]};
};
const Squad: React.FC<{t: number; frame: number; where: (k: number) => [number, number]; posed: number; facing: (k: number, x: number, z: number) => number; phones?: number; lift?: boolean; walk?: (k: number) => BodySpec | null}> = ({t, frame, where, posed, facing, phones = 0, lift = false, walk}) => (
  <>
    {SQUAD.map((w, k) => {
      const [x, z] = where(k);
      const idle: BodySpec = {...idleSpec(frame + k * 7, 0.15), lean: 0, nearArm: [12, 14], farArm: [12, 14]};
      const p = poseFor(w, t, k);
      const pose: BodySpec = posed > 0 ? {...idle, lean: lerp(idle.lean ?? 0, p.lean ?? 0, posed), headTilt: lerp(0, p.headTilt ?? 0, posed), nearArm: [lerp(12, p.nearArm[0], posed), lerp(14, p.nearArm[1], posed)], farArm: [lerp(12, p.farArm[0], posed), lerp(14, p.farArm[1], posed)]} : idle;
      const phoneUp = phones > 0 && (w.boss ? t > T_PING : w.i < 2 && t > F0 + 0.6 + w.i * 0.3);
      const walking = walk ? walk(k) : null;
      const spec: BodySpec = walking ?? (phoneUp ? {...pose, nearArm: PHONE_LOOK, headTilt: 14} : pose);
      return (
        <React.Fragment key={k}>
        {lift && LIFT[k] > 0 ? <Crate x={x} z={z} /> : null}
        <Actor
          scale={w.boss ? BOSS_SCALE : 1}
          style={w.st}
          x={x}
          z={z}
          y={lift ? LIFT[k] : 0}
          yaw={facing(k, x, z)}
          spec={spec}
          frame={frame + k * 7}
          look={posed > 0.5 && !phoneUp ? {...STARE, brows: w.boss ? 0.3 : 0.7, browLift: w.boss ? 0.2 : 0.6, mouth: w.i === 2 ? 'open' : 'flat', mouthOpen: 0.15, pupils: 0.5} : {...STARE, brows: w.boss ? -0.8 : -0.4, browLift: w.boss ? -0.3 : 0, mouth: 'flat', pupils: 0.7, ...(w.boss ? mouth(t, talking(t, T_NOWW, 0.9), 9) : {})}}
        >
          {(pose2) => (
            <>
              {phoneUp ? <group position={handLocal(pose2, false)}><Phone /></group> : null}
            </>
          )}
        </Actor>
        </React.Fragment>
      );
    })}
  </>
);

/** D: he strolls into the square and sees them. */
const ShotArrive: React.FC = () => {
  const frame = useCurrentFrame();
  const t = frame / SF_FPS + D0;
  const k = clamp01((t - D0) / (T_STOP - D0));
  const from = {x: -2.6, z: 2.4};
  const to = {x: -0.85, z: 0.75};
  const walk = runAlong((tt) => {
    const q = clamp01((tt - D0) / (T_STOP - D0));
    return {x: lerp(from.x, to.x, q), z: lerp(from.z, to.z, q)};
  }, t, 0.25);
  const edge = smooth(clamp01((t - (T_NOWW + 0.5)) / 1.0)) * 0.35;
  const delighted = t > T_OMG - 0.15;
  return (
    <Shot cam={{position: v3(0.35, 1.75, 8.8), target: v3(0.35, 1.0, 0), fov: 52}} sky="#a9cbe6" fog={[25, 110]} set={<Village t={t} />}>
      <Squad t={t} frame={frame} where={(i) => [LINE[i][0] - edge, LINE[i][1]]} posed={0} facing={(i, x, z) => yawTo(-1.05 - x, 0.75 - z) * 0.6 + yawTo(0, 1) * 0.4} />
      <Actor
        style={ME(t < T_STOP + 0.1)}
        x={lerp(from.x, to.x, k)}
        z={lerp(from.z, to.z, k)}
        yaw={k < 1 ? walk.yaw : yawTo(1, -0.2)}
        spec={k < 1 ? walk.spec : delighted ? {...idleSpec(frame, 0.2), lean: -6, headTilt: -4, nearArm: [120, 150], farArm: [120, 150]} : {...idleSpec(frame, 0.2), lean: 0, nearArm: [95, 140], farArm: [26, 58]}}
        frame={frame}
        look={delighted ? {...JOY, ...mouth(t, talking(t, T_OMG, 2.4), 12)} : {...STARE, brows: 0.8, browLift: 0.8, mouth: 'flat'}}
      />
    </Shot>
  );
};

/** E: the squad closes in; "Squad photo!"; nobody knows how to pose; flash. Also plays as the hook. */
const ShotPhoto: React.FC<{from?: number; still?: boolean}> = ({from, still}) => {
  const frame = useCurrentFrame();
  const t = still ? T_FLASH + 0.25 : frame / SF_FPS + (from ?? E0);
  // They walk in from the line and close in round him (a real walk cycle, staggered starts).
  const WALK_T = 1.45;
  const closeAt = (k: number, tt: number) => smooth(clamp01((tt - E0 - k * 0.06) / WALK_T));
  const posed = smooth(clamp01((t - (E1 + 0.05)) / 0.25));
  const selfie = t >= E1;
  const sending = t > T_SEND - 0.15;
  const cam: Cam = selfie ? {position: v3(0.02, 1.7, 5.2), target: v3(0.02, 1.15, 0), fov: 60} : {position: v3(0.35, 1.7, 6.6), target: v3(0.2, 1.0, 0.1), fov: 52};
  const path = (i: number) => (tt: number) => ({x: lerp(LINE[i][0] - 0.35, CLUSTER[i][0], closeAt(i, tt)), z: lerp(LINE[i][1], CLUSTER[i][1], closeAt(i, tt))});
  const where = (i: number): [number, number] => {
    if (selfie) return CLUSTER[i];
    const q = path(i)(t);
    return [q.x, q.z];
  };
  const walk = (i: number): BodySpec | null => {
    if (selfie || closeAt(i, t) >= 0.985) return null;
    const r = runAlong(path(i), t, 0.18, i * 0.37);
    return r.spec;
  };
  const meSpec: BodySpec = sending
    ? {...idleSpec(frame, 0.2), lean: 6, headTilt: 14, nearArm: PHONE_LOOK, farArm: [26, 58]}
    : t > T_SQUAD - 0.1
      ? {...idleSpec(frame, 0.2), lean: -4, headTilt: -4, nearArm: [lerp(40, 95, smooth(clamp01((t - T_SQUAD + 0.1) / 0.25))), 5], farArm: HIP}
      : {...idleSpec(frame, 0.2), lean: 0, nearArm: [120, 150], farArm: [120, 150]};
  return (
    <Shot cam={cam} sky="#a9cbe6" fog={[25, 110]} set={<Village t={t} />}>
      <Squad t={t} frame={frame} where={where} posed={posed} lift={selfie} walk={walk} facing={(i, x, z) => (selfie ? yawTo(-x * 0.6, 5.2 - z) + ([0, 0.45, 0, 0, -0.4][i] ?? 0) : yawTo(ME_AT.x - x, ME_AT.z - z))} />
      <Actor
        style={ME(true)}
        x={ME_AT.x}
        z={ME_AT.z}
        yaw={selfie || t > T_SQUAD ? yawTo(0, 1) : yawTo(1, -0.4)}
        spec={meSpec}
        frame={frame}
        look={sending ? {...SMUG, pupils: 0.5} : {...SMUG, mouth: 'smile', ...mouth(t, talking(t, T_SQUAD, 1.9), 13)}}
      >
        {(pose) => (t > T_SQUAD - 0.1 ? <group position={handLocal(pose, false)}><Phone pink glow={sending ? 1.4 : 0.6} /></group> : null)}
      </Actor>
      {/* the flash */}
      {t > T_FLASH && t < T_FLASH + 0.35 ? <pointLight position={[0, 1.6, 3.6]} intensity={40 * (1 - (t - T_FLASH) / 0.35)} distance={9} color="#ffffff" /> : null}
    </Shot>
  );
};

/** F: the buzz: phones ping all over the square; the boss's pings; push in over his shoulder onto the screen. */
const BOSS_BUZZ = {x: 0.55, z: -0.35};
const ShotBuzz: React.FC = () => {
  const frame = useCurrentFrame();
  const t = frame / SF_FPS + F0;
  const back = smooth(clamp01((t - F0) / 2.4));
  const push = 0.72 * smooth(clamp01((t - F1) / (G0 - F1)));
  const SPOTS: [number, number][] = [[-0.55, 0.35], [0.0, 0.55], [BOSS_BUZZ.x, BOSS_BUZZ.z], [1.15, 0.2], [1.6, -0.25]];
  const cam: Cam =
    t < F1
      ? {position: v3(-0.35, 1.7, 7.0), target: v3(-0.3, 1.0, 0), fov: 52}
      : {
          position: v3(lerp(BOSS_BUZZ.x + 0.5, BOSS_BUZZ.x - 0.1, push), lerp(1.7, 1.66, push), lerp(BOSS_BUZZ.z + 3.0, BOSS_BUZZ.z + 1.15, push)),
          target: v3(lerp(BOSS_BUZZ.x, BOSS_BUZZ.x - 0.22, push), lerp(1.45, 1.62, push), lerp(BOSS_BUZZ.z, BOSS_BUZZ.z + 0.12, push)),
          fov: lerp(46, 28, push),
        };
  return (
    <Shot cam={cam} sky="#a9cbe6" fog={[25, 110]} set={<Village t={t} />}>
      <Squad t={t} frame={frame} where={(i) => SPOTS[i]} posed={0} facing={(i, x, z) => (i === 2 ? yawTo(0, 1) : yawTo(-0.2 - x, 1.2 - z))} phones={1} />
      <Actor
        style={ME(true)}
        x={lerp(-0.9, -1.7, back)}
        z={lerp(1.0, 1.4, back)}
        yaw={yawTo(1, -0.3)}
        spec={{...runAlong((tt) => ({x: lerp(-0.9, -1.7, smooth(clamp01((tt - F0) / 2.4))), z: lerp(1.0, 1.4, smooth(clamp01((tt - F0) / 2.4)))}), t, 0.2, 0, {x: 1, z: 0.6}).spec, nearArm: PHONE_LOOK}}
        frame={frame}
        look={{...SMUG, ...mouth(t, talking(t, T_POSTED, 3.15), 12)}}
      >
        {(pose) => <group position={handLocal(pose, false)}><Phone pink /></group>}
      </Actor>
      {t > T_PING ? <pointLight position={[BOSS_BUZZ.x + 0.1, 1.35, BOSS_BUZZ.z + 0.35]} intensity={2.5} distance={1.6} color="#ff7ad0" /> : null}
    </Shot>
  );
};

/** H: the reaction: the boss lit by his screen, fighter 3 lowering his star shades, him slipping away behind. */
const ShotReaction: React.FC = () => {
  const frame = useCurrentFrame();
  const t = frame / SF_FPS + H0;
  const away = clamp01((t - H0) / 3.0);
  const shadesDown = t > T_SHADES;
  const famous = talking(t, T_FAMOUS, 2.45);
  const down = smooth(clamp01((t - (T_JOKE - 0.35)) / 0.45)); // the phone drops for "My life... is a joke."
  return (
    <Shot cam={{position: v3(1.05, 1.6, 3.4), target: v3(0.75, 1.15, -0.3), fov: 50}} sky="#a9cbe6" fog={[25, 110]} set={<Village t={t} />} blur={4}>
      <Actor
        scale={BOSS_SCALE}
        style={BOSS_GLAM}
        x={0.55}
        z={-0.35}
        yaw={yawTo(0.2, 1)}
        spec={{...idleSpec(frame, 0.1), lean: lerp(4, 7, down), headTilt: lerp(14, 22, down), nearArm: [lerp(PHONE_LOOK[0], 18, down), lerp(PHONE_LOOK[1], 25, down)], farArm: [22, 40]}}
        frame={frame}
        look={{...STARE, brows: lerp(0.9, 0.35, down), browLift: lerp(0.9, 0.1, down), mouth: 'flat', pupils: lerp(0.55, 0.9, down), ...mouth(t, talking(t, T_MILLION, 1.8) || talking(t, T_JOKE, 2.2), 7)}}
      >
        {(pose) => (
          <>
            <group position={handLocal(pose, false)}><Phone /></group>
          </>
        )}
      </Actor>
      <Actor
        style={shadesDown ? {...GLAM[2], shades: false} : GLAM[2]}
        x={1.35}
        z={-0.75}
        yaw={yawTo(-0.3, 1)}
        spec={{...idleSpec(frame + 20, 0.1), lean: 3, headTilt: 10, nearArm: PHONE_LOOK, farArm: t > T_SHADES - 0.35 && t < T_SHADES + 0.4 ? [110, 140] : [22, 40]}}
        frame={frame + 20}
        look={{...STARE, brows: 1, browLift: 1, mouth: famous ? 'open' : 'flat', mouthOpen: 0.3, pupils: 0.6}}
      >
        {(pose) => (
          <>
            <group position={handLocal(pose, false)}><Phone /></group>
          </>
        )}
      </Actor>
      {/* him, far behind, slipping off behind the palms with a little wave */}
      {away < 1 ? (
        <Actor
          style={ME(true)}
          x={lerp(2.6, -1.4, away)}
          z={-3.0}
          yaw={yawTo(-1, 0)}
          spec={{...runAlong((tt) => ({x: lerp(2.6, -1.4, clamp01((tt - H0) / 3.0)), z: -3.0}), t, 0.25).spec, farArm: [150 + 15 * Math.sin(t * 12), 20]}}
          frame={frame}
          look={SMUG}
        />
      ) : null}
      <Palm x={-1.2} z={-3.6} s={0.85} t={t} i={4} />
      <pointLight position={[0.65, 1.35, 0.0]} intensity={0.7} distance={1.2} color="#ff7ad0" />
    </Shot>
  );
};

/** I: the square is empty; the boss explodes. */
const ShotEmpty: React.FC = () => {
  const frame = useCurrentFrame();
  const t = frame / SF_FPS + I0;
  const furious = t > T_DELETE - 0.2;
  return (
    <Shot cam={{position: v3(0.4, 1.65, 4.6), target: v3(0.35, 1.05, -0.3), fov: 52}} sky="#a9cbe6" fog={[25, 110]} set={<Village t={t} />}>
      <Actor
        scale={BOSS_SCALE}
        style={BOSS_GLAM}
        x={0.35}
        z={-0.35}
        yaw={yawTo(0, 1)}
        spec={furious ? {...idleSpec(frame, 0.1), lean: 8, headTilt: -6, nearArm: [155, 15], farArm: [60 + 20 * Math.sin(t * 14), 40]} : {...idleSpec(frame, 0.1), lean: 0, headTilt: -4, nearArm: PHONE_LOOK, farArm: [22, 40]}}
        frame={frame}
        look={furious ? {...SHOUT, ...mouth(t, talking(t, T_DELETE, 1.45), 11)} : {...STARE, brows: 0.6, browLift: 0.8, mouth: 'flat', pupils: 0.8}}
      >
        {(pose) => (
          <>
            <group position={handLocal(pose, false)}><Phone /></group>
          </>
        )}
      </Actor>
      {[[-0.8, -0.9, 0], [1.4, -1.0, 3]].map(([x, z, i]) => (
        <Actor key={i} style={GLAM[i]} x={x} z={z} yaw={yawTo(0, 1)} spec={{...idleSpec(frame + i * 11, 0.1), lean: 3, headTilt: 14, nearArm: PHONE_LOOK, farArm: [22, 40]}} frame={frame + i * 11} look={{...STARE, brows: 0.7, browLift: 0.7, mouth: 'flat', pupils: 0.6}}>
          {(pose) => <group position={handLocal(pose, false)}><Phone /></group>}
        </Actor>
      ))}
    </Shot>
  );
};

/** J: down the road into the sun: he walks off, turns, holds the post up and blows a kiss. */
const ShotWalkOff: React.FC = () => {
  const frame = useCurrentFrame();
  const t = frame / SF_FPS + J0;
  const k = clamp01((t - J0) / (T_TURN - J0));
  const z = lerp(-0.6, -2.4, k);
  const turned = t > T_TURN;
  const kiss = t > T_TURN + 1.0 && t < T_TURN + 1.6;
  return (
    <Shot cam={{position: v3(1.3, 1.45, 3.0), target: v3(0, 0.75, -3.5), fov: 48}} sky="#f0a46a" fog={[15, 70]} set={<Camp t={t} />}>
      <Actor
        style={ME(true)}
        x={0}
        z={z}
        yaw={turned ? yawTo(0.35, 1) : yawTo(0, -1)}
        spec={turned ? {...idleSpec(frame, 0.2), lean: -4, nearArm: [150, 20], farArm: kiss ? [115, 150] : [70, 40]} : runAlong((tt) => ({x: 0, z: lerp(-0.6, -2.4, clamp01((tt - J0) / (T_TURN - J0)))}), t, 0.25).spec}
        frame={frame}
        look={kiss ? {...SMUG, mouth: 'flat'} : {...SMUG, ...mouth(t, talking(t, T_FOLLOW, 3.5), 12)}}
      >
        {(pose) => <group position={handLocal(pose, false)}><Phone pink glow={1.6} /></group>}
      </Actor>
    </Shot>
  );
};

/** The selfie on its own, for the post on the boss's phone (rendered to public/gaycamp5/selfie.png). */
export const SelfieStill: React.FC = () => <ShotPhoto still />;

// ---------------------------------------------------------------- G: the boss's POV, the post on the "Glitter" app (2D)
const likesAt = (t: number) => {
  if (t < T_POSTED + 0.6) return 0;
  if (t < G0) return Math.round(12000 * smooth(clamp01((t - T_POSTED - 0.6) / (G0 - T_POSTED - 0.6))));
  if (t < G0 + 1.0) return Math.round(lerp(12000, 900000, smooth(clamp01((t - G0) / 1.0))));
  return Math.round(lerp(900000, 4100000, smooth(clamp01((t - G0 - 1.0) / (T_VIRAL - G0 - 1.0)))));
};
const fmt = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1000 ? `${Math.round(n / 1000)}K` : `${n}`);
const COMMENTS = ['ICONS', 'who styled them??', 'the one in the gold vest is SERVING', 'SLAYYY'];
const PostPOV: React.FC<{t: number}> = ({t}) => {
  const lt = t - G0;
  const viral = t > T_VIRAL;
  const stamp = clamp01((t - T_VIRAL) / 0.18);
  return (
    <AbsoluteFill style={{background: '#1a0a14'}}>
      {/* the phone: a thin black bezel at the edges */}
      <div style={{position: 'absolute', inset: 18, borderRadius: 70, background: '#0b0b0d', padding: 22}}>
        <div style={{position: 'relative', width: '100%', height: '100%', borderRadius: 52, overflow: 'hidden', background: '#fff7fb', fontFamily: FONT}}>
          {/* app header */}
          <div style={{height: 330, background: 'linear-gradient(180deg, #ff4fae 0%, #ff7ac6 100%)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center', paddingBottom: 26, gap: 16}}>
            <div style={{width: 64, height: 64, borderRadius: 32, background: '#fff', color: '#ff3fa4', fontSize: 46, fontWeight: 900, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>♥</div>
            <div style={{color: '#fff', fontSize: 66, fontWeight: 900, letterSpacing: 1, borderRadius: 40}}>Glitter</div>
          </div>
          {/* handle */}
          <div style={{display: 'flex', alignItems: 'center', gap: 20, padding: '26px 34px'}}>
            <div style={{width: 84, height: 84, borderRadius: 42, background: 'linear-gradient(135deg, #ff4fae, #ffd23a)', border: '5px solid #fff', boxShadow: '0 0 0 4px #ff4fae'}} />
            <div style={{fontSize: 50, fontWeight: 900, color: '#2a1020'}}>@notgary</div>
            <div style={{marginLeft: 'auto', fontSize: 34, fontWeight: 800, color: '#ff3fa4'}}>• just now</div>
          </div>
          {/* the photo */}
          <div style={{position: 'relative', margin: '0 0', height: 820, overflow: 'hidden', background: '#000'}}>
            <Img src={staticFile('gaycamp5/selfie.png')} style={{width: '100%', height: '100%', objectFit: 'cover', objectPosition: '50% 38%'}} />
            <div style={{position: 'absolute', inset: 0, background: 'radial-gradient(ellipse at 50% 45%, rgba(255,255,255,0.18) 0%, rgba(0,0,0,0) 45%, rgba(0,0,0,0.35) 100%)'}} />
            {viral ? (
              <div style={{position: 'absolute', top: 60, right: 40, transform: `rotate(-12deg) scale(${lerp(2.4, 1, stamp)})`, opacity: stamp, border: '10px solid #ff2a3d', color: '#ff2a3d', background: 'rgba(255,255,255,0.85)', fontSize: 110, fontWeight: 900, padding: '4px 30px', borderRadius: 18, letterSpacing: 6}}>VIRAL</div>
            ) : null}
            {/* hearts floating up */}
            {Array.from({length: 10}, (_, i) => {
              const p = (lt * 0.7 + i * 0.13) % 1;
              return (
                <div key={i} style={{position: 'absolute', left: `${12 + ((i * 37) % 76)}%`, bottom: `${p * 100}%`, fontSize: 60 + (i % 3) * 20, color: i % 2 ? '#ff3fa4' : '#ff7ac6', opacity: Math.sin(p * Math.PI)}}>♥</div>
              );
            })}
          </div>
          {/* likes and caption */}
          <div style={{padding: '24px 34px 0', display: 'flex', alignItems: 'center', gap: 18}}>
            <div style={{fontSize: 74, color: '#ff2f8a'}}>♥</div>
            <div style={{fontSize: 70, fontWeight: 900, color: viral ? '#ff2a3d' : '#2a1020'}}>{fmt(likesAt(t))}</div>
            <div style={{fontSize: 40, fontWeight: 800, color: '#7a5a6a', marginTop: 12}}>likes</div>
          </div>
          <div style={{padding: '8px 34px', fontSize: 48, color: '#2a1020'}}>
            <b>@notgary</b> my new besties 💅
          </div>
          {/* comments sliding in */}
          <div style={{padding: '6px 24px'}}>
            {COMMENTS.map((c, i) => {
              const a = clamp01((lt - 0.25 - i * 0.45) / 0.25);
              return a > 0 ? (
                <div key={c} style={{opacity: a, transform: `translateX(${(1 - a) * 120}px)`, display: 'inline-block', margin: '8px 10px', background: '#ffe1f1', color: '#3a1a2a', fontSize: 40, fontWeight: 800, padding: '12px 24px', borderRadius: 30}}>{c}</div>
              ) : null;
            })}
          </div>
          {/* his sequinned thumb */}
          <div style={{position: 'absolute', right: 70, bottom: -230, width: 170, height: 300, borderRadius: 95, background: 'linear-gradient(160deg, #c48a5e 0%, #a8704a 100%)', transform: 'rotate(-18deg)', boxShadow: '0 0 0 0 transparent'}} />
          <div style={{position: 'absolute', right: 0, bottom: -330, width: 300, height: 240, borderRadius: 60, background: 'repeating-radial-gradient(circle at 30% 30%, #ffe27a 0 6px, #c99412 6px 12px)', transform: 'rotate(-18deg)'}} />
        </div>
      </div>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- overlays
const PartBadge: React.FC = () => (
  <div style={{position: 'absolute', top: 150, right: 40, fontFamily: FONT, fontWeight: 900, fontSize: 44, letterSpacing: 2, color: '#1b1b1b', background: '#ffd23a', padding: '8px 22px', borderRadius: 14, boxShadow: '0 3px 10px rgba(0,0,0,.35)'}}>PART 4</div>
);
/** The top-left meter: the boss's dignity, knocked down by each humiliation, gone once the post goes viral. */
const DIGNITY: [number, number][] = [[A1, 85], [T_OPEN, 60], [C0, 35], [T_OMG, 20], [T_FLASH, 10], [T_POSTED, 3]];
const dignityAt = (t: number) => {
  let d = 100;
  for (const [at, to] of DIGNITY) d = lerp(d, to, smooth(clamp01((t - at) / 0.5)));
  return Math.round(lerp(d, 0, smooth(clamp01((t - T_POSTED - 0.5) / (T_VIRAL - T_POSTED - 0.5)))));
};
const Likes: React.FC<{t: number; day: string}> = ({t, day}) => {
  const gone = t > T_VIRAL;
  const d = dignityAt(t);
  return (
    <div style={{position: 'absolute', top: 150, left: 40, fontFamily: FONT, color: '#fff', textShadow: '0 2px 8px rgba(0,0,0,.6)'}}>
      <div style={{fontWeight: 700, fontSize: 30, letterSpacing: 1.5}}>BOSS'S DIGNITY</div>
      {gone ? (
        <div style={{marginTop: 8, color: '#ff3b4f', fontWeight: 900, fontSize: 84, lineHeight: 1, letterSpacing: 2, WebkitTextStroke: '2px #fff', textShadow: '0 3px 10px rgba(0,0,0,.6)'}}>GONE</div>
      ) : (
        <div style={{fontWeight: 800, fontSize: 110, lineHeight: 1, color: d <= 20 ? '#ff8a8a' : '#fff'}}>{d}%</div>
      )}
      <div style={{marginTop: 10, color: '#ffd23a', fontWeight: 900, fontSize: 34, letterSpacing: 1.5, WebkitTextStroke: '1.5px #000', textShadow: '0 2px 8px rgba(0,0,0,.8)'}}>{day}</div>
    </div>
  );
};
const SUBS: [number, number, string][] = [
  [T_FAILED, 2.4, 'Bad style... failed.'],
  [T_GOODS, 4.8, 'So. GOOD style.\nHe will come... to his own people.'],
  [T_ASK, 1.3, "Don't ask."],
  [T_NOWW, 1.1, '...Now.'],
  [T_MILLION, 2.0, '...Four million likes.'],
  [T_JOKE, 2.4, 'My life... is a joke.'],
  [T_DELETE, 1.6, 'Get him! NOW!!'],
];
const Subtitle: React.FC<{t: number}> = ({t}) => {
  const s = SUBS.find(([a, d]) => t >= a && t < a + d);
  return s ? (
    <div style={{position: 'absolute', bottom: 330, left: 30, right: 30, textAlign: 'center', whiteSpace: 'pre-line', fontFamily: FONT, fontWeight: 800, fontSize: 50, color: '#fff', WebkitTextStroke: '2px #000', textShadow: '0 3px 10px rgba(0,0,0,.8)'}}>{s[2]}</div>
  ) : null;
};
/** The camera flash: a white frame that fades fast. */
const Flash: React.FC<{t: number; hook?: boolean}> = ({t, hook}) => {
  // In the hook the flash is a quick pop, so the squad reads from frame 0 (no white-out opener).
  const len = hook ? 0.12 : 0.3;
  const a = t >= T_FLASH && t < T_FLASH + len ? 1 - (t - T_FLASH) / len : 0;
  return a > 0 ? <AbsoluteFill style={{background: 'radial-gradient(circle at 50% 30%, #ffffff 0%, #fff8fd 60%, rgba(255,255,255,0.85) 100%)', opacity: (hook ? 0.45 : 0.95) * a}} /> : null;
};

// ---------------------------------------------------------------- punchy edit (as Parts 2 and 3)
const PUNCH: [number, number, number, number, number][] = [
  [T_GOODS + 0.4, 1.0, 1.3, 50, 38], // "So. GOOD style."
  [C0 + 0.1, 0.45, 1.2, 50, 45], // the reveal (freeze)
  [T_ITCH, 1.2, 1.35, 82, 45], // "...It itches."
  [T_OMG, 1.2, 1.3, 25, 48], // "OMG BOYS!"
  [T_NOWW, 0.9, 1.3, 58, 42], // "...Now."
  [T_JOKE + 0.2, 2.2, 1.22, 40, 36], // "My life... is a joke."
  [T_DELETE, 1.3, 1.25, 50, 40], // "Get him! NOW!!"
];
const SHAKE: [number, number, number][] = [[0, 0.3, 14], [T_FLASH, 0.3, 14], [T_VIRAL, 0.3, 16], [T_DELETE, 0.35, 14]];
const WHIP = [A0, A1, B0, C0, D0, E0, E1, F0, G0, H0, I0, J0];
const FREEZE: [number, number][] = [
  [C0 + 0.12, 0.4], // the glam squad
  [T_FLASH, 0.35], // the flash
];
const snap = (t: number, a: number, d: number) => {
  const i = clamp01((t - a) / 0.1);
  const o = clamp01((a + d - t) / 0.13);
  return t < a || t > a + d ? 0 : Math.min(1 - Math.pow(1 - i, 3), smooth(o));
};
const editFx = (t: number) => {
  let scale = 1;
  let ox = 50;
  let oy = 50;
  for (const [a, d, k, x, y] of PUNCH) {
    const w = snap(t, a, d);
    if (w > 0) {
      scale = lerp(1, k, w);
      ox = x;
      oy = y;
    }
  }
  let dx = 0;
  let dy = 0;
  let rot = 0;
  for (const [a, d, amp] of SHAKE) {
    if (t >= a && t < a + d) {
      const k = amp * (1 - (t - a) / d);
      dx += k * Math.sin(t * 97.3);
      dy += k * Math.cos(t * 83.1);
      rot += (k / 14) * Math.sin(t * 61.7);
    }
  }
  let blur = 0;
  for (const c of WHIP) {
    if (t >= c && t < c + 0.24) {
      const k = 1 - smooth((t - c) / 0.24);
      scale *= 1 + 0.16 * k;
      blur = Math.max(blur, 7 * k);
    }
  }
  return {transform: `translate(${dx}px, ${dy}px) rotate(${rot}deg) scale(${scale})`, transformOrigin: `${ox}% ${oy}%`, blur};
};

export const GayCampSelfie: React.FC = () => {
  const frame = useCurrentFrame();
  const t = frame / SF_FPS;
  const fx = editFx(t);
  const fz = FREEZE.find(([a, d]) => t >= a && t < a + d);
  const card = t >= T_D9 && t < A0 ? 'Day 9' : t >= T_D10 && t < D0 ? 'Day 10' : null;
  const pov = t >= G0 && t < H0;
  let cap: [string, boolean][] | null = null;
  let day: string | null = null;
  if (t < T_D9) {
    cap = [['Part 4. What could ', false], ['possibly', true], [' go wrong?', false]];
    day = 'DAY 10';
  } else if (t >= A0 && t < B0) {
    cap = [['Day 9. ', false], ['Too slow.', true]];
    day = 'DAY 9';
  } else if (t >= B0 && t < T_D10) {
    cap = [['Day 9. ', false], ['The plan.', true]];
    day = 'DAY 9';
  } else if (t >= D0 && t < J0 && !pov) {
    cap = [['Day 10. ', false], ['The bait.', true]];
    day = 'DAY 10';
  } else if (pov) {
    day = 'DAY 10';
  } else if (t >= J0) {
    cap = [['Part 5?', true]];
    day = 'DAY 10';
  }
  const ft = t < T_D9 ? t + HOOK_T : t; // the hook replays the flash
  const A = (src: string, at: number, volume = 1.3, extra: {startFrom?: number; dur?: number} = {}) => (
    <Sequence key={src + at} from={F(at)} durationInFrames={extra.dur ? F(extra.dur) : undefined}>
      <Audio src={staticFile(src)} volume={volume} startFrom={extra.startFrom} />
    </Sequence>
  );
  const audioOnly = !!(getInputProps() as {audioOnly?: boolean}).audioOnly;
  return (
    <AbsoluteFill style={{backgroundColor: '#000'}}>
      {audioOnly ? null : (
        <AbsoluteFill style={{filter: `contrast(1.12) saturate(1.2)${fx.blur > 0.2 ? ` blur(${fx.blur.toFixed(1)}px)` : ''}`, transform: fx.transform, transformOrigin: fx.transformOrigin}}>
          <Freeze frame={fz ? F(fz[0]) : 0} active={!!fz}>
            <Sequence from={0} durationInFrames={F(T_D9)}>
              <ShotPhoto from={HOOK_T} />
            </Sequence>
            <Sequence from={F(A0)} durationInFrames={F(B0) - F(A0)}>
              <ShotRoad />
            </Sequence>
            <Sequence from={F(B0)} durationInFrames={F(C0) - F(B0)}>
              <ShotPlan />
            </Sequence>
            <Sequence from={F(C0)} durationInFrames={F(T_D10) - F(C0)}>
              <ShotReveal />
            </Sequence>
            <Sequence from={F(D0)} durationInFrames={F(E0) - F(D0)}>
              <ShotArrive />
            </Sequence>
            <Sequence from={F(E0)} durationInFrames={F(F0) - F(E0)}>
              <ShotPhoto />
            </Sequence>
            <Sequence from={F(F0)} durationInFrames={F(G0) - F(F0)}>
              <ShotBuzz />
            </Sequence>
            <Sequence from={F(H0)} durationInFrames={F(I0) - F(H0)}>
              <ShotReaction />
            </Sequence>
            <Sequence from={F(I0)} durationInFrames={F(J0) - F(I0)}>
              <ShotEmpty />
            </Sequence>
            <Sequence from={F(J0)}>
              <ShotWalkOff />
            </Sequence>
          </Freeze>
          {pov ? <PostPOV t={t} /> : null}
          <Flash t={ft} hook={t < T_D9} />
        </AbsoluteFill>
      )}
      {card ? <Card0 text={card} /> : null}
      {!pov ? <Grade frame={frame} /> : null}
      {t < 3.0 ? <TitleBanner t={t} /> : null}
      <PartBadge />
      {day && !card && !pov ? <Likes t={t} day={day} /> : null}
      {cap ? <Caption parts={cap} /> : null}
      <Subtitle t={t} />
      {/* score + sound */}
      <Audio src={staticFile('gaycamp5/music.wav')} volume={0.55} />
      {A('gaycamp5/squad_hook.mp3', 0, 1.5, {dur: T_D9})}
      {A('gaycamp5/shutter.wav', 0, 0.8)}
      {A('ep4/whack.wav', 0, 0.35)}
      {A('gaycamp/scratch.wav', T_D9 - 0.15, 0.5)}
      {A('gaycamp/wind.wav', T_D9, 0.5, {dur: 0.5})}
      {A('gaycamp/run.wav', A0, 0.45, {dur: 0.9})}
      {A('gaycamp/pop.wav', T_LID, 0.8)}
      {A('gaycamp5/empty.mp3', T_EMPTY, 1.4)}
      {A('gaycamp5/failed.mp3', T_FAILED, 1.5)}
      {A('gaycamp5/goodstyle.mp3', T_GOODS, 1.5)}
      {A('gaycamp2/creak.wav', T_OPEN - 0.05, 0.5)}
      {A('ep4/twinkle.wav', T_OPEN + 0.2, 0.55)}
      {A('gaycamp5/where.mp3', T_WHERE, 1.4)}
      {A('gaycamp5/dontask.mp3', T_ASK, 1.5)}
      {A('gaycamp/scratch.wav', C0 + 0.1, 0.45)}
      {A('gaycamp5/itches.mp3', T_ITCH, 1.5)}
      {A('gaycamp/strut.wav', D0, 0.4, {dur: T_STOP - D0})}
      {A('gaycamp5/omg.mp3', T_OMG - 0.37, 1.5)}
      {A('gaycamp5/now.mp3', T_NOWW, 1.6)}
      {A('gaycamp5/squad.mp3', T_SQUAD, 1.5)}
      {A('gaycamp5/shutter.wav', T_FLASH, 0.8)}
      {A('ep4/whack.wav', T_FLASH, 0.35)}
      {A('gaycamp5/send.wav', T_SEND, 0.6)}
      {A('gaycamp5/posted.mp3', T_POSTED, 1.5)}
      {[31.4, 31.75, 32.1, 32.4, 32.65].map((a) => A('gaycamp5/buzz.wav', a, 0.35))}
      {A('gaycamp5/ping.wav', T_PING, 0.7)}
      {Array.from({length: 12}, (_, i) => A('gaycamp5/ping.wav', G0 + 0.15 + i * 0.19 * (1 - i / 16), 0.32))}
      {A('ep4/whack.wav', T_VIRAL, 0.6)}
      {A('gaycamp5/famous.mp3', T_FAMOUS, 1.4)}
      {A('gaycamp5/million.mp3', T_MILLION, 1.5)}
      {A('gaycamp5/joke.mp3', T_JOKE, 1.6)}
      {A('gaycamp5/gethim.mp3', T_DELETE, 1.6)}
      {A('gaycamp5/follow.mp3', T_FOLLOW, 1.4)}
      {A('gaycamp/kiss.wav', T_TURN + 1.05, 0.5)}
      {A('gaycamp5/ping.wav', 47.4, 0.5)}
      {A('ep4/twinkle.wav', 47.5, 0.5)}
      {/* whooshes on the cuts */}
      {[A0, B0, C0, D0, E0, F0, G0, H0, I0, J0].map((c) => A('ep4/whoosh.wav', c - 0.08, 0.3))}
    </AbsoluteFill>
  );
};
