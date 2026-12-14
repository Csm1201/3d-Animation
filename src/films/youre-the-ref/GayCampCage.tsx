/**
 * "What if a real gay guy spawned in the Taliban? PART 6": the cage.
 * (script: docs/scripts/what-if-gay-guy-spawned-in-taliban-part-6-script.md)
 * The boss buys "the strongest cage" off the Glitter Shop. It's a giant pink birdcage. Baited with a ring light, it
 * actually works: he walks in and the door clangs shut. Then the boss steps in to gloat, the door shuts on him too,
 * and the key is sold separately (3-5 days). He unzips his make-up bag: "...hold STILL."
 * Guardrails: nobody grabs him (he walks in himself), the cage is a cartoon pet cage, he's never hurt; no religion; rifles
 * never shown; the makeover is style only. The app and shop are the made-up "Glitter".
 */
import React from 'react';
import {AbsoluteFill, Audio, Freeze, Img, Sequence, getInputProps, staticFile, useCurrentFrame} from 'remotion';
import {Euler, MeshStandardMaterial, Quaternion, TorusGeometry, Vector3} from 'three';
import {canvasTex, once} from '../../character3d/common';
import {Look, Style} from '../../character3d/Worker3D';
import {BodySpec, idleSpec} from '../../core/sportPoses';
import {Actor, runAlong} from './Episode2';
import {handLocal} from './Episode4';
import {FONT} from './Overlays';
import {Camp, Caption, Grade, JOY, SITTING, SMUG, STARE, boxG, clamp01, cylG, flat, glowM, keep, lerp, planeG, smooth, v3} from './GayCampExample';
import {BOSS_SCALE, Card0, SHOUT, Shot, mouth, talking, yawTo} from './GayCampPart2';
import {Village} from './GayCampManhunt';
import {TitleBanner} from './GayCampTrap';
import {BOSS_GLAM, GLAM, ME} from './GayCampSelfie';

export const CG_FPS = 30;
const F = (s: number) => Math.round(s * CG_FPS);

// ---------------------------------------------------------------- timeline (seconds)
// Line lengths are slots for now (the voices are added later); every line has room to spare.
const T_D14 = 1.5; // "Day 14" card
const A0 = 1.9; // the order, at the camp
const T_NOMORE = 2.2; // boss: "No more chasing. No more dancing." (slot 2.6)
const T_SHOP = 4.7; // the phone screen: the Glitter Shop
const T_BUY = 5.6; // BUY NOW (ding)
const T_SHOP_END = 6.4;
const T_ME = 6.5; // boss: "This time... he comes to ME." (slot 2.3)
const T_DROPBOX = 8.85; // the box hits the ground
const B0 = 9.7; // the reveal
const T_OPEN = 10.1; // the box falls open
const T_BELL = 10.9; // the little bell
const T_PINK = 11.4; // fighter 2: "Boss... it is pink." (slot 1.9, Rayan)
const T_STRONG = 13.5; // boss, through his teeth: "It is... STRONG." (slot 1.6)
const T_D15 = 15.4; // "Day 15" card
const C0 = 15.8; // the square: the trap is set
const T_STOP = 18.4; // he stops in front of the cage
const T_RING = 18.7; // him: "Is that... a RING light?" (slot 2.0)
const T_IN = 21.0; // he walks in
const T_INSIDE = 22.3;
const T_CLANG1 = 23.3; // the door shuts on him
const D0 = 24.0; // they caught him
const T_CHEER = 24.5;
const T_FINALLY = 25.9; // boss: "FINALLY." (slot 1.0)
const T_LIGHTING = 27.3; // him, not looking: "Babe, the lighting in here is AMAZING." (slot 2.4)
const E0 = 30.0; // the twist
const T_ENTER = 30.2; // the boss walks into the cage to gloat
const T_LAUGH = 31.9; // boss: "Who is laughing now?" (slot 1.6)
const T_CLANG2 = 33.9; // the door shuts on the boss too
const T_RATTLE = 34.5;
const T_KEY = 35.6; // boss, very quiet: "...Key." (slot 0.8)
const T_READ = 36.2; // fighter 3 picks up the box panel and reads
const T_SOLD = 36.8; // fighter 3: "Boss... key sold separately." (slot 2.2, Rayan)
const T_DAYS = 39.3; // fighter 3: "Three to five days." (slot 1.5, Rayan)
const T_TROMBONE = 40.9;
const G0 = 42.3; // he takes charge
const T_THREE = 42.7; // him: "Three to five days? Babe..." (slot 2.2)
const T_ZIP = 45.1; // the make-up bag unzips
const T_HOLD = 45.5; // him: "...hold STILL." (slot 1.2)
const H0 = 47.0; // the payoff: the hook played out
const T_BROWS = 47.9; // fighter 4: "...Boss. The eyebrows." (slot 1.8, Ahmed)
const T_POST = 50.0; // boss, muffled: "Do NOT post this." (slot 1.4)
const T_DONE = 50.9; // both eyebrows done
const T_SHUTTER = 51.5; // a shutter click (freeze)
const I0 = 52.1; // the post
const J0 = 55.0; // the wink through the bars
const T_FOLLOW = 55.3; // him: "Day one of three to five, boys. Like and FOLLOW!" (slot 3.0)
const T_WINK = 57.9;
export const CG_FRAMES = F(58.8);
const HOOK_T = H0 + 1.0; // the hook plays the payoff two-shot (one side done, him mid-stroke)

// ---------------------------------------------------------------- props
const barM = () => keep('cageBarM', () => new MeshStandardMaterial({color: '#ff5fb7', roughness: 0.3, metalness: 0.35}));
const goldM = () => keep('cageGoldM', () => new MeshStandardMaterial({color: '#ffcf3a', roughness: 0.25, metalness: 0.8}));
const up = new Vector3(0, 1, 0);
/** A thin rod from a to b. */
const Rod: React.FC<{a: [number, number, number]; b: [number, number, number]; r?: number; m?: MeshStandardMaterial}> = ({a, b, r = 0.012, m}) => {
  const A = new Vector3(...a);
  const B = new Vector3(...b);
  const d = B.clone().sub(A);
  const q = new Quaternion().setFromUnitVectors(up, d.clone().normalize());
  const e = new Euler().setFromQuaternion(q);
  return <mesh geometry={cylG(r, r, 1, 5)} material={m ?? barM()} position={A.clone().add(B).multiplyScalar(0.5).toArray() as [number, number, number]} rotation={[e.x, e.y, e.z]} scale={[1, d.length(), 1]} />;
};
const RC = 0.86; // cage radius
const HC = 2.3; // cage wall height
const NB = 30; // bars round the wall
const DOOR = 0.42; // half-width of the door, as an angle round the front (+z)
const HINGE = Math.PI / 2 + DOOR; // the door's hinge (screen left of the door)
const RINGS = [0.1, 1.15, HC];
const angOf = (k: number) => (2 * Math.PI * k) / NB + Math.PI / NB;
const isDoor = (a: number) => Math.abs(a - Math.PI / 2) < DOOR;
const P = (a: number, y: number, r = RC): [number, number, number] => [r * Math.cos(a), y, r * Math.sin(a)];
/**
 * PRETTY BIRD DELUXE XXL: a giant pink birdcage with a swing, a little bell, a mirror and (for the trap) a ring light.
 * `door` 0 = shut, 1 = swung wide open. The door faces +z.
 */
const Cage: React.FC<{x: number; z: number; door: number; t: number; ring?: boolean; bell?: number; cut?: number; mirror?: boolean}> = ({x, z, door, t, ring = true, bell = 0, cut = 0, mirror = true}) => {
  const wall = Array.from({length: NB}, (_, k) => angOf(k));
  const inCut = (a: number) => cut > 0 && Math.abs(a - Math.PI / 2) < cut;
  const fixed = wall.filter((a) => !isDoor(a) && !inCut(a));
  const doorBars = wall.filter(isDoor);
  const hinge = P(HINGE, 0);
  const swing = door * 1.95;
  const ring1 = (y: number) => fixed.map((a, k) => {
    const b = a + (2 * Math.PI) / NB;
    return isDoor(b) || inCut(b) ? null : <Rod key={'r' + y + k} a={P(a, y)} b={P(b, y)} r={0.014} />;
  });
  const bellSw = bell * Math.sin(t * 14) * Math.exp(-0) * 0.4;
  return (
    <group position={[x, 0, z]}>
      {/* floor and base */}
      <mesh geometry={cylG(RC + 0.06, RC + 0.08, 0.1, 30)} material={flat('#ff8fd0', 0.5)} position={[0, 0.05, 0]} castShadow receiveShadow />
      <mesh geometry={cylG(RC + 0.08, RC + 0.08, 0.02, 30)} material={goldM()} position={[0, 0.1, 0]} />
      {/* the wall */}
      {fixed.map((a, k) => <Rod key={k} a={P(a, 0.1)} b={P(a, HC)} />)}
      {RINGS.map((y) => ring1(y))}
      {/* the dome */}
      {wall.filter((_, k) => k % 2 === 0).map((a, k) => (
        <group key={'d' + k}>
          <Rod a={P(a, HC)} b={P(a, HC + 0.32, RC * 0.62)} />
          <Rod a={P(a, HC + 0.32, RC * 0.62)} b={[0, HC + 0.5, 0]} />
        </group>
      ))}
      <mesh geometry={keep('cageTopRing', () => new TorusGeometry(0.09, 0.018, 6, 16))} material={goldM()} position={[0, HC + 0.62, 0]} />
      {/* the door, on its hinge */}
      <group position={hinge} rotation={[0, swing, 0]} visible={cut === 0}>
        {doorBars.map((a, k) => {
          const p = P(a, 0);
          return <Rod key={'db' + k} a={[p[0] - hinge[0], 0.12, p[2] - hinge[2]]} b={[p[0] - hinge[0], HC - 0.02, p[2] - hinge[2]]} />;
        })}
        {RINGS.map((y, j) => {
          const a0 = HINGE;
          const a1 = Math.PI / 2 - DOOR;
          const p0 = P(a0, y);
          const p1 = P(a1, y);
          return <Rod key={'dr' + j} a={[p0[0] - hinge[0], y === HC ? y - 0.04 : y + 0.04, p0[2] - hinge[2]]} b={[p1[0] - hinge[0], y === HC ? y - 0.04 : y + 0.04, p1[2] - hinge[2]]} r={0.016} />;
        })}
        {/* a little heart latch */}
        {(() => {
          const p1 = P(Math.PI / 2 - DOOR, 0);
          return <mesh geometry={boxG(0.06, 0.08, 0.03)} material={goldM()} position={[p1[0] - hinge[0], 1.2, p1[2] - hinge[2] + 0.02]} />;
        })()}
      </group>
      {/* the swing, high on the left, and the bell hanging from the top */}
      <group position={[-0.42, HC + 0.05, -0.15]} rotation={[0, 0, 0.08 * Math.sin(t * 1.3)]}>
        <Rod a={[-0.18, 0, 0]} b={[-0.18, -0.38, 0]} r={0.006} m={goldM()} />
        <Rod a={[0.18, 0, 0]} b={[0.18, -0.38, 0]} r={0.006} m={goldM()} />
        <Rod a={[-0.22, -0.38, 0]} b={[0.22, -0.38, 0]} r={0.022} m={flat('#ffd23a', 0.5)} />
      </group>
      <group position={[0.1, HC + 0.48, 0.05]} rotation={[bellSw, 0, bellSw * 0.7]}>
        <Rod a={[0, 0, 0]} b={[0, -0.3, 0]} r={0.005} m={goldM()} />
        <mesh geometry={cylG(0.025, 0.07, 0.09, 10)} material={goldM()} position={[0, -0.34, 0]} />
        <mesh geometry={keep('bellBall', () => new TorusGeometry(0.012, 0.012, 4, 6))} material={goldM()} position={[0, -0.4, 0]} />
      </group>
      {/* the mirror on the left inside wall, facing in; the ring light behind where he stands */}
      <group position={[0.52, 0, 0.3]} rotation={[0, Math.PI - 0.55, 0]} visible={mirror}>
        <mesh geometry={boxG(0.05, 1.0, 0.6)} material={flat('#ffd23a', 0.4)} position={[0, 1.25, 0]} />
        <mesh geometry={boxG(0.02, 0.9, 0.5)} material={keep('mirrorM', () => new MeshStandardMaterial({color: '#dfefff', emissive: '#bcd8ff', emissiveIntensity: 0.55, roughness: 0.05, metalness: 0.6}))} position={[0.03, 1.25, 0]} />
        <Rod a={[0, 0.1, 0]} b={[0, 0.76, 0]} r={0.02} m={goldM()} />
      </group>
      {ring ? (
        <group position={[-0.45, 0, -0.42]}>
          <Rod a={[0, 0.1, 0]} b={[0, 1.45, 0]} r={0.015} m={flat('#1a1a1c', 0.4)} />
          <mesh geometry={keep('ringLight', () => new TorusGeometry(0.2, 0.028, 8, 28))} material={glowM('#ffffff', 3)} position={[0, 1.62, 0]} rotation={[0, Math.PI / 2 + 0.6, 0]} />
          <pointLight position={[0.1, 1.6, 0.1]} intensity={2.2} distance={2.5} color="#ffffff" />
        </group>
      ) : null}
    </group>
  );
};

/** The box art and the small print. */
const boxTex = (key: string, lines: [string, string, number, number][]) =>
  once(key, () =>
    canvasTex(512, 512, (g) => {
      g.fillStyle = '#c99a62';
      g.fillRect(0, 0, 512, 512);
      g.strokeStyle = '#a77a48';
      g.lineWidth = 8;
      g.strokeRect(14, 14, 484, 484);
      g.textAlign = 'center';
      for (const [text, color, size, y] of lines) {
        g.fillStyle = color;
        g.font = `900 ${size}px Impact, Arial Black, sans-serif`;
        g.fillText(text, 256, y);
      }
    }),
  );
const frontTex = () => boxTex('cgBoxFront', [['GLITTER SHOP', '#ff2f9a', 44, 70], ['PRETTY BIRD', '#2a1020', 74, 210], ['DELUXE', '#2a1020', 74, 290], ['XXL', '#ff2f9a', 110, 410]]);
const sideTex = () => boxTex('cgBoxSide', [['THIS WAY UP', '#2a1020', 46, 80], ['KEY SOLD', '#c0182a', 72, 260], ['SEPARATELY', '#c0182a', 62, 330], ['Delivery 3-5 days', '#2a1020', 40, 420]]);
const panelM = (tex: () => ReturnType<typeof canvasTex>, k: string) => keep('cgPanel' + k, () => new MeshStandardMaterial({map: tex(), roughness: 0.9}));
const BW = 2.0;
const BH = 2.7;
/** The delivery box. `open` 0..1: the four sides fall flat outward and the lid flies off. `y` drops it in. */
const BigBox: React.FC<{x: number; z: number; y?: number; open?: number; ry?: number}> = ({x, z, y = 0, open = 0, ry = 0}) => {
  const fall = (Math.PI / 2) * smooth(open);
  const plain = flat('#c99a62', 0.9);
  const side = (k: number) => {
    const rot = [0, Math.PI / 2, Math.PI, -Math.PI / 2][k];
    const m = k === 0 ? panelM(frontTex, 'f') : k === 1 ? panelM(sideTex, 's') : plain;
    return (
      <group key={k} rotation={[0, rot, 0]}>
        <group position={[0, 0, BW / 2]} rotation={[fall, 0, 0]}>
          <mesh geometry={boxG(BW, BH, 0.03)} material={plain} position={[0, BH / 2, 0]} castShadow receiveShadow />
          <mesh geometry={planeG} material={m} position={[0, BH / 2, 0.02]} scale={[BW * 0.95, BH * 0.95, 1]} />
        </group>
      </group>
    );
  };
  return (
    <group position={[x, y, z]} rotation={[0, ry, 0]}>
      {[0, 1, 2, 3].map(side)}
      {open < 0.05 ? <mesh geometry={boxG(BW, 0.03, BW)} material={plain} position={[0, BH, 0]} castShadow /> : null}
    </group>
  );
};
/** A box side held up to read: the small print faces +x in the holder's hands. */
const HeldPanel: React.FC = () => (
  <group rotation={[0, Math.PI / 2, 0]}>
    <mesh geometry={boxG(0.7, 0.9, 0.02)} material={flat('#c99a62', 0.9)} />
    <mesh geometry={planeG} material={panelM(sideTex, 's')} position={[0, 0, 0.012]} scale={[0.66, 0.86, 1]} />
  </group>
);
/** A phone in the hand (the screen faces the holder, -x). */
const Phone: React.FC = () => (
  <group rotation={[0, 0, 0.25]} position={[-0.06, 0.045, 0]}>
    <mesh geometry={boxG(0.016, 0.16, 0.08)} material={flat('#16161a', 0.35, 0.2)} castShadow />
    <mesh geometry={boxG(0.004, 0.145, 0.068)} material={glowM('#ffd6ef', 1.2)} position={[-0.009, 0, 0]} />
  </group>
);
/** A make-up brush: a gold handle and a fluffy pink tip, pointing forward out of the fist. */
const Brush: React.FC<{tilt?: number}> = ({tilt = 0}) => (
  <group rotation={[0, 0, -1.2 + tilt]}>
    <mesh geometry={cylG(0.008, 0.01, 0.16, 6)} material={goldM()} position={[0, 0.06, 0]} />
    <mesh geometry={cylG(0.026, 0.012, 0.07, 8)} material={flat('#ff9ad8', 0.9)} position={[0, 0.17, 0]} />
  </group>
);
/** The make-up bag: pink, with brushes fanned out of the top once it's open. */
const MakeupBag: React.FC<{open: number}> = ({open}) => (
  <group>
    <mesh geometry={boxG(0.2, 0.13, 0.11)} material={flat('#ff4fb0', 0.5)} castShadow />
    <mesh geometry={boxG(0.21, 0.015, 0.02)} material={goldM()} position={[0, 0.07, 0]} />
    {open > 0
      ? [-2, -1, 0, 1, 2].map((k) => (
          <group key={k} position={[k * 0.03, 0.07, 0]} rotation={[k * 0.28 * open, 0, 0]} scale={open}>
            <mesh geometry={cylG(0.007, 0.009, 0.2, 6)} material={goldM()} position={[0, 0.1, 0]} />
            <mesh geometry={cylG(0.022, 0.01, 0.06, 8)} material={flat(['#ff9ad8', '#ffd23a', '#b98cff', '#ff9ad8', '#22c7c0'][k + 2], 0.9)} position={[0, 0.22, 0]} />
          </group>
        ))
      : null}
  </group>
);
/** A stack of crates for the boss and the squad to hide behind. */
const Crates: React.FC<{x: number; z: number}> = ({x, z}) => (
  <group position={[x, 0, z]}>
    <mesh geometry={boxG(1.5, 0.7, 0.7)} material={flat('#8a6a44')} position={[0, 0.35, 0]} castShadow receiveShadow />
    <mesh geometry={boxG(0.8, 0.65, 0.65)} material={flat('#9a7a50')} position={[-0.35, 1.02, 0.02]} rotation={[0, 0.1, 0]} castShadow />
    <mesh geometry={boxG(0.7, 0.6, 0.62)} material={flat('#7e6040')} position={[0.38, 0.99, -0.02]} rotation={[0, -0.08, 0]} castShadow />
  </group>
);

// ---------------------------------------------------------------- cast
const FRONT = yawTo(0, 1);
/** Blend two headings the short way round. */
const lerpYaw = (a: number, b: number, k: number) => {
  let d = b - a;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return a + d * k;
};
/** The boss without his heart shades (he takes them off to gloat), with the makeover as it goes on. */
const bossStyle = (shades: boolean, makeover = 0): Style => ({...BOSS_GLAM, shades, makeover});
type St = {x: number; z: number; yaw: number; spec: BodySpec; dy?: number; look: Look; style?: Style; prop?: React.ReactNode; far?: boolean};
const idle = (frame: number, k = 0.2): BodySpec => ({...idleSpec(frame, k), lean: 0, nearArm: [14, 20], farArm: [14, 20]});
const stern: Look = {...STARE, brows: -0.4, browLift: 0, mouth: 'flat', pupils: 0.7};
const glare: Look = {...STARE, brows: -0.9, browLift: -0.3, mouth: 'flat', pupils: 0.7};

// ---------------------------------------------------------------- the square
const CAGE = {x: 0.3, z: 0.2};
const DOOR_FRONT = {x: CAGE.x + 0.55, z: CAGE.z + RC + 0.45}; // where he stops to look in (beside the door)
const ME_IN = {x: CAGE.x + 0.02, z: CAGE.z - 0.22}; // posing at the mirror (front right, inside)
const BOSS_IN = {x: CAGE.x - 0.36, z: CAGE.z + 0.2}; // nose to nose, just inside the door, to his left
const HIDE: [number, number][] = [[-2.45, -0.35], [-2.0, -0.45], [-1.55, -0.35], [-1.15, -0.5]]; // the squad behind the crates
const BOSS_HIDE = {x: -1.85, z: -0.15};
const CRATES = {x: -1.85, z: 0.45};
const SQUAD_OUT: [number, number][] = [[-1.95, 1.0], [-1.55, 1.45], [-1.35, 0.7], [-2.3, 1.55]]; // out in the open, cheering
const BOSS_OUT = {x: -0.55, z: 1.6}; // in front of the cage

/** The cage door over time: open, slammed shut on him, opened again for the boss, slammed on both. */
const doorAt = (t: number) => {
  const slam = (at: number) => (t < at - 0.25 ? 1 : t < at ? 1 - smooth((t - (at - 0.25)) / 0.25) : 0.06 * Math.exp(-(t - at) * 6) * Math.abs(Math.sin((t - at) * 30)));
  if (t < T_CLANG1) return slam(T_CLANG1);
  if (t < E0) return 0;
  if (t < T_ENTER + 0.3) return smooth(clamp01((t - E0) / 0.4)); // the boss swings it open
  return slam(T_CLANG2);
};

/** Him in the square. */
const meAt = (t: number, frame: number): St => {
  const from = {x: 3.6, z: 3.2};
  if (t < T_STOP) {
    const path = (tt: number) => {
      const q = clamp01((tt - C0) / (T_STOP - C0));
      return {x: lerp(from.x, DOOR_FRONT.x, q), z: lerp(from.z, DOOR_FRONT.z, q)};
    };
    const w = runAlong(path, t, 0.22);
    const p = path(t);
    return {x: p.x, z: p.z, yaw: w.yaw, spec: w.spec, look: SMUG, style: ME(true)};
  }
  if (t < T_IN) {
    // sees the ring light, lowers his shades
    const talk = talking(t, T_RING, 2.0);
    return {x: DOOR_FRONT.x, z: DOOR_FRONT.z, yaw: yawTo(-1, -0.3), spec: {...idle(frame), lean: -4, headTilt: -6, nearArm: t > T_RING ? [95, 140] : [26, 40], farArm: [20, 30]}, look: talk ? {...JOY, ...mouth(t, true, 12)} : {...STARE, brows: 0.8, browLift: 0.9, mouth: 'smile'}, style: ME(t < T_RING - 0.2)};
  }
  if (t < T_INSIDE) {
    const path = (tt: number) => {
      const q = smooth(clamp01((tt - T_IN) / (T_INSIDE - T_IN)));
      const door = {x: CAGE.x, z: CAGE.z + RC + 0.1};
      return q < 0.5 ? {x: lerp(DOOR_FRONT.x, door.x, q * 2), z: lerp(DOOR_FRONT.z, door.z, q * 2)} : {x: lerp(door.x, ME_IN.x, q * 2 - 1), z: lerp(door.z, ME_IN.z, q * 2 - 1)};
    };
    const w = runAlong(path, t, 0.22);
    const p = path(t);
    return {x: p.x, z: p.z, yaw: w.yaw, spec: w.spec, look: JOY, style: ME(false)};
  }
  // posing at the mirror (to his left, -x): a hand on the hip, a hair touch, a pout; he never looks round
  const toMirror = yawTo(0.5, 0.55);
  const pose = Math.floor((t - T_INSIDE) / 1.1) % 3;
  const poses: BodySpec[] = [
    {...idle(frame), lean: -6, headTilt: -8, nearArm: [150, 120], farArm: [40, 120]},
    {...idle(frame), lean: 4, headTilt: 10, nearArm: [60, 130], farArm: [60, 130]},
    {...idle(frame), lean: -2, headTilt: -4, nearArm: [120, 150], farArm: [26, 40]},
  ];
  if (t < E0) {
    const talk = talking(t, T_LIGHTING, 2.4);
    return {x: ME_IN.x, z: ME_IN.z, yaw: toMirror, spec: poses[pose], look: talk ? {...JOY, ...mouth(t, true, 12)} : {...SMUG, mouth: 'smile'}, style: ME(false)};
  }
  // the boss is nose to nose: he barely looks up from the mirror
  return {x: ME_IN.x, z: ME_IN.z, yaw: t < T_CLANG2 ? toMirror + 0.4 : yawTo(-0.2, 1), spec: t < T_CLANG2 ? poses[pose] : {...idle(frame), lean: -3, headTilt: 6, nearArm: [60, 120], farArm: [60, 120]}, look: t < T_CLANG2 ? {...SMUG, brows: 0.3, browLift: 0.5} : t < T_SOLD ? {...STARE, brows: 0.6, browLift: 0.8, mouth: 'smile'} : SMUG, style: ME(false)};
};

/** The boss in the square. */
const bossAt = (t: number, frame: number): St => {
  if (t < T_CLANG1 + 0.2) {
    // peeking over the crates
    const peek = 0.06 * Math.sin(t * 3);
    return {x: BOSS_HIDE.x, z: BOSS_HIDE.z, yaw: yawTo(1, 0.4), spec: {...idle(frame), lean: 10, headTilt: -4, nearArm: [70, 100], farArm: [70, 100]}, dy: -0.12 + peek, look: {...glare, brows: -1}, style: bossStyle(true)};
  }
  if (t < T_ENTER) {
    // out from behind the crates, slow and triumphant, wind in his boa
    const path = (tt: number) => {
      const q = smooth(clamp01((tt - (T_CLANG1 + 0.2)) / 2.2));
      return {x: lerp(BOSS_HIDE.x, BOSS_OUT.x, q), z: lerp(BOSS_HIDE.z, BOSS_OUT.z, q)};
    };
    const w = runAlong(path, t, 0.14);
    const p = path(t);
    const there = t > T_CLANG1 + 2.4;
    const talk = talking(t, T_FINALLY, 1.0);
    return {
      x: p.x,
      z: p.z,
      yaw: there ? yawTo(CAGE.x - BOSS_OUT.x, CAGE.z - BOSS_OUT.z + 0.3) : w.yaw,
      spec: there ? {...idle(frame), lean: -8, headTilt: -10, nearArm: talk ? [160, 10] : [60, 100], farArm: talk ? [160, 10] : [60, 100]} : w.spec,
      look: talk ? {...SHOUT, ...mouth(t, true, 9)} : {...SMUG, brows: -0.5, browLift: 0.2},
      style: bossStyle(true),
    };
  }
  if (t < T_CLANG2) {
    // into the cage, shades off, nose to nose
    const path = (tt: number) => {
      const q = smooth(clamp01((tt - T_ENTER) / 1.4));
      const door = {x: CAGE.x - 0.05, z: CAGE.z + RC + 0.05};
      return q < 0.6 ? {x: lerp(BOSS_OUT.x, door.x, q / 0.6), z: lerp(BOSS_OUT.z, door.z, q / 0.6)} : {x: lerp(door.x, BOSS_IN.x, (q - 0.6) / 0.4), z: lerp(door.z, BOSS_IN.z, (q - 0.6) / 0.4)};
    };
    const p = path(t);
    const walking = t < T_ENTER + 1.4;
    const w = runAlong(path, t, 0.18);
    const talk = talking(t, T_LAUGH, 1.6);
    return {
      x: p.x,
      z: p.z,
      yaw: walking ? w.yaw : yawTo(ME_IN.x - BOSS_IN.x, ME_IN.z - BOSS_IN.z),
      spec: walking ? w.spec : {...idle(frame), lean: 10, headTilt: 4, nearArm: [30, 110], farArm: [30, 110]},
      look: talk ? {...SMUG, brows: -0.6, ...mouth(t, true, 10)} : {...SMUG, brows: -0.6, browLift: 0.1},
      style: bossStyle(t < T_ENTER + 0.8),
    };
  }
  // CLANG: he spins round, rattles the door, then turns to the squad
  const rattle = t > T_RATTLE && t < T_RATTLE + 0.9;
  const r = Math.sin(t * 40);
  const toSquad = yawTo(-1, 0.6);
  return {
    x: lerp(BOSS_IN.x, CAGE.x - 0.12, smooth(clamp01((t - T_CLANG2 - 0.1) / 0.4))) + (rattle ? 0.02 * r : 0),
    z: lerp(BOSS_IN.z, CAGE.z + 0.45, smooth(clamp01((t - T_CLANG2 - 0.1) / 0.4))),
    yaw: t < T_RATTLE + 0.95 ? FRONT : toSquad,
    spec: rattle ? {...idle(frame), lean: 8, nearArm: [95 + 6 * r, 30], farArm: [95 - 6 * r, 30]} : t < T_RATTLE ? {...idle(frame), lean: -4, nearArm: [40, 60], farArm: [40, 60]} : {...idle(frame), lean: 2, headTilt: 6, nearArm: [20, 30], farArm: [20, 30]},
    look: t < T_KEY + 0.9 ? {...STARE, brows: 0.8, browLift: 0.9, mouth: 'flat', pupils: 0.55, ...mouth(t, talking(t, T_KEY, 0.8), 6)} : {...STARE, brows: 0.9, browLift: 1, mouth: 'open', mouthOpen: 0.3, pupils: 0.5},
    style: bossStyle(false),
  };
};

/** Fighter i in the square. */
const fighterAt = (i: number, t: number, frame: number): St => {
  const [hx, hz] = HIDE[i];
  const [ox, oz] = SQUAD_OUT[i];
  if (t < T_CLANG1 + 0.3) {
    const peek = 0.05 * Math.sin(t * 3 + i);
    return {x: hx, z: hz, yaw: yawTo(1, 0.45), spec: {...idle(frame + i * 9), lean: 12, nearArm: [60, 100], farArm: [60, 100]}, dy: -0.16 + peek, look: stern};
  }
  const outAt = T_CLANG1 + 0.3 + i * 0.15;
  const path = (tt: number) => {
    const q = smooth(clamp01((tt - outAt) / 1.3));
    return {x: lerp(hx, ox, q), z: lerp(hz, oz, q)};
  };
  if (t < outAt + 1.3) {
    const w = runAlong(path, t, 0.3, i * 0.3);
    const p = path(t);
    return {x: p.x, z: p.z, yaw: w.yaw, spec: {...w.spec, nearArm: [160, 10], farArm: [160, 10]}, look: {...JOY, mouthOpen: 0.6}};
  }
  const toCage = yawTo(CAGE.x - ox, CAGE.z - oz);
  if (t < T_CLANG2) {
    // cheering
    const j = Math.abs(Math.sin((t + i * 0.3) * 6));
    return {x: ox, z: oz, yaw: toCage + 0.3, spec: {...idle(frame + i * 9), lean: -6, nearArm: [150 + 15 * j, 10], farArm: [150 + 15 * (1 - j), 10]}, dy: 0.05 * j, look: {...JOY, mouthOpen: 0.5 + 0.2 * j}};
  }
  // the second clang: they freeze, stare; fighter 3 (i 2) picks up the box side and reads it
  if (i === 2 && t >= T_READ) {
    const reading = talking(t, T_SOLD, 2.2) || talking(t, T_DAYS, 1.5);
    return {x: ox + 0.1, z: oz + 0.2, yaw: yawTo(CAGE.x - ox, CAGE.z - oz + 0.6), spec: {...idle(frame), lean: 4, headTilt: 12, nearArm: [75, 40], farArm: [75, 40]}, look: {...STARE, brows: 0.7, browLift: 0.6, mouth: 'flat', pupils: 0.6, ...mouth(t, reading, 9)}, prop: <HeldPanel />};
  }
  return {x: ox, z: oz, yaw: toCage, spec: {...idle(frame + i * 9), lean: 0, nearArm: [30, 60], farArm: [30, 60]}, look: {...STARE, brows: 0.8, browLift: 0.9, mouth: 'open', mouthOpen: 0.35, pupils: 0.55}};
};

const SquareScene: React.FC<{t: number; frame: number; cam: {position: [number, number, number]; target: [number, number, number]; fov: number}}> = ({t, frame, cam}) => {
  const b = bossAt(t, frame);
  const m = meAt(t, frame);
  const panelOnGround = t < T_READ;
  return (
    <Shot cam={{position: v3(...cam.position), target: v3(...cam.target), fov: cam.fov}} sky="#a9cbe6" fog={[25, 110]} set={<Village t={t} />}>
      <Cage x={CAGE.x} z={CAGE.z} door={doorAt(t)} t={t} bell={t > T_CLANG2 && t < T_CLANG2 + 1.2 ? 1 : 0} />
      <Crates x={CRATES.x} z={CRATES.z} />
      {panelOnGround ? (
        <group position={[-0.7, 0.02, 0.95]} rotation={[-Math.PI / 2, 0, 0.4]}>
          <mesh geometry={boxG(0.7, 0.9, 0.02)} material={flat('#c99a62', 0.9)} />
        </group>
      ) : null}
      <Actor scale={BOSS_SCALE} style={b.style ?? BOSS_GLAM} x={b.x} z={b.z} y={b.dy ?? 0} yaw={b.yaw} spec={b.spec} frame={frame} look={b.look} />
      {[0, 1, 2, 3].map((i) => {
        const f = fighterAt(i, t, frame);
        return (
          <Actor key={i} style={GLAM[i]} x={f.x} z={f.z} y={f.dy ?? 0} yaw={f.yaw} spec={f.spec} frame={frame + i * 7} look={f.look}>
            {f.prop ? () => <group position={[0.42, 1.28, 0]}>{f.prop}</group> : undefined}
          </Actor>
        );
      })}
      <Actor style={m.style ?? ME(true)} x={m.x} z={m.z} y={m.dy ?? 0} yaw={m.yaw} spec={m.spec} frame={frame} look={m.look} />
    </Shot>
  );
};
type CamT = {position: [number, number, number]; target: [number, number, number]; fov: number};
const WIDE: CamT = {position: [-0.1, 1.75, 7.6], target: [-0.1, 1.05, 0.4], fov: 52};
const CAM_DOOR: CamT = {position: [1.4, 1.6, 4.6], target: [0.35, 1.3, 0.6], fov: 46};
const ShotSquare: React.FC<{start: number; cam?: CamT}> = ({start, cam = WIDE}) => {
  const frame = useCurrentFrame();
  const t = frame / CG_FPS + start;
  return <SquareScene t={t} frame={frame} cam={cam} />;
};

// ---------------------------------------------------------------- A: the order (the camp)
const BOSS_SEAT = {x: -0.4, z: 0.4};
const ShotOrder: React.FC = () => {
  const frame = useCurrentFrame();
  const t = frame / CG_FPS + A0;
  const talk = talking(t, T_NOMORE, 2.6) || talking(t, T_ME, 2.3);
  const drop = clamp01((t - (T_DROPBOX - 0.45)) / 0.45);
  const boxY = t < T_DROPBOX - 0.45 ? 9 : t < T_DROPBOX ? 9 * (1 - drop * drop) : 0.08 * Math.exp(-(t - T_DROPBOX) * 7) * Math.abs(Math.sin((t - T_DROPBOX) * 18));
  const jump = t > T_DROPBOX && t < T_DROPBOX + 0.5;
  return (
    <Shot cam={{position: v3(0.6, 1.5, 6.4), target: v3(0.4, 1.1, -0.2), fov: 54}} sky="#f0b47a" fog={[20, 90]} set={<Camp t={t} />}>
      <mesh geometry={boxG(0.5, 0.42, 0.45)} material={flat('#8a6a44')} position={[BOSS_SEAT.x, 0.21, BOSS_SEAT.z]} castShadow receiveShadow />
      <Actor
        scale={BOSS_SCALE}
        style={BOSS_GLAM}
        x={BOSS_SEAT.x}
        z={BOSS_SEAT.z}
        y={jump ? 0.08 : 0}
        yaw={yawTo(0.5, 1)}
        spec={{...SITTING, ...(talk ? {headTilt: -4} : {headTilt: 8}), nearArm: t < T_DROPBOX ? [70, 120] : jump ? [120, 60] : [26, 58], farArm: talk && t < T_SHOP ? [55 + 15 * Math.sin(t * 6), 50] : jump ? [120, 60] : [20, 40]}}
        frame={frame}
        look={jump ? {...STARE, brows: 0.9, browLift: 1, mouth: 'open', mouthOpen: 0.5, pupils: 0.5} : {...glare, ...mouth(t, talk, 9)}}
      >
        {(pose) => (t < T_DROPBOX ? <group position={handLocal(pose, false)}><Phone /></group> : null)}
      </Actor>
      <BigBox x={1.6} z={-0.6} y={boxY} ry={-0.35} />
    </Shot>
  );
};

// ---------------------------------------------------------------- B: the reveal (the camp)
const REVEAL_SQUAD: [number, number][] = [[-1.3, 0.9], [-0.6, 1.5], [2.0, 1.4], [2.6, 0.7]];
const ShotReveal: React.FC = () => {
  const frame = useCurrentFrame();
  const t = frame / CG_FPS + B0;
  const open = clamp01((t - T_OPEN) / 0.5);
  const bossTalk = talking(t, T_STRONG, 1.6);
  return (
    <Shot cam={{position: v3(0.5, 1.75, 7.4), target: v3(0.45, 1.3, -0.4), fov: 54}} sky="#f0b47a" fog={[20, 90]} set={<Camp t={t} />}>
      <Cage x={0.5} z={-0.6} door={0} t={t} ring={false} bell={t > T_BELL && t < T_BELL + 1.2 ? 1 : 0} />
      <BigBox x={0.5} z={-0.6} open={open} />
      <Actor
        scale={BOSS_SCALE}
        style={BOSS_GLAM}
        x={-0.55}
        z={1.15}
        yaw={yawTo(1, -1.2)}
        spec={{...idle(frame), lean: -4, headTilt: -8, nearArm: bossTalk ? [40, 90] : [26, 58], farArm: [26, 58]}}
        frame={frame}
        look={bossTalk ? {...glare, brows: -1, ...mouth(t, true, 7)} : t > T_OPEN ? {...STARE, brows: 0.6, browLift: 0.8, mouth: 'flat', pupils: 0.55} : glare}
      />
      {REVEAL_SQUAD.map(([x, z], i) => (
        <Actor
          key={i}
          style={GLAM[i]}
          x={x}
          z={z}
          yaw={yawTo(0.5 - x, -0.6 - z)}
          spec={{...idle(frame + i * 9), headTilt: -6, nearArm: [14, 20], farArm: [14, 20]}}
          frame={frame + i * 9}
          look={{...STARE, brows: 0.7, browLift: 0.8, mouth: i === 1 && talking(t, T_PINK, 1.9) ? 'open' : 'flat', mouthOpen: 0.3, pupils: 0.6}}
        />
      ))}
    </Shot>
  );
};

// ---------------------------------------------------------------- G/H: inside the cage (the two-shot)
/** The camera is inside the cage by the front bars, looking back at the two of them; the squad presses in at the back. */
const IN_ME = {x: CAGE.x + 0.27, z: CAGE.z - 0.02};
const IN_BOSS = {x: CAGE.x - 0.27, z: CAGE.z - 0.12};
const BACK: [number, number][] = [-2.3, -1.85, -1.3, -0.85].map((a) => [CAGE.x + 1.1 * Math.cos(a), CAGE.z + 1.1 * Math.sin(a)]);
const CAM_IN: CamT = {position: [CAGE.x, 1.62, CAGE.z + 2.55], target: [CAGE.x, 1.42, CAGE.z - 0.1], fov: 44};
const makeoverAt = (t: number) => (t < H0 - 0.3 ? 0 : t < T_DONE ? 0.5 : 1);
const ShotInside: React.FC<{start: number}> = ({start}) => {
  const frame = useCurrentFrame();
  const t = frame / CG_FPS + start;
  const payoff = t >= H0 - 0.3;
  const zipped = t >= T_ZIP;
  const talkMe = talking(t, T_THREE, 2.2) || talking(t, T_HOLD, 1.2);
  // the brush: little strokes on the boss's brow
  const stroke = Math.sin(t * 9);
  const toBoss = yawTo(IN_BOSS.x - IN_ME.x, IN_BOSS.z - IN_ME.z);
  const toMe = yawTo(IN_ME.x - IN_BOSS.x, IN_ME.z - IN_BOSS.z);
  const bossTalk = talking(t, T_POST, 1.4);
  const flinch = payoff ? Math.max(0, stroke) : 0;
  return (
    <Shot cam={{position: v3(...CAM_IN.position), target: v3(...CAM_IN.target), fov: CAM_IN.fov}} sky="#a9cbe6" fog={[25, 110]} set={<Village t={t} />}>
      <Cage x={CAGE.x} z={CAGE.z} door={0} t={t} ring={false} cut={0.75} mirror={false} />
      {/* the boss, pressed back against the bars, half turned to camera */}
      <Actor
        scale={BOSS_SCALE}
        style={bossStyle(false, makeoverAt(t))}
        x={IN_BOSS.x}
        z={IN_BOSS.z}
        yaw={lerpYaw(toMe, FRONT, payoff ? 0.6 : 0.35)}
        spec={{...idle(frame), lean: payoff ? -12 - 3 * flinch : -4, headTilt: payoff ? -10 : 2, nearArm: payoff ? [40, 20] : [26, 58], farArm: payoff ? [40, 20] : [26, 58]}}
        frame={frame}
        look={payoff ? {...STARE, brows: 0.9, browLift: 1, mouth: bossTalk ? 'open' : 'frown', mouthOpen: 0.2, pupils: 0.5, twitch: 0.3 * flinch, ...mouth(t, bossTalk, 5)} : {...STARE, brows: 0.8, browLift: 0.9, mouth: 'flat', pupils: 0.5}}
      />
      {/* him: the make-up bag, then the brush */}
      <Actor
        style={ME(false)}
        x={IN_ME.x}
        z={IN_ME.z}
        yaw={payoff ? lerpYaw(toBoss, FRONT, 0.35) : lerpYaw(toBoss, FRONT, 0.6)}
        spec={payoff ? {...idle(frame), lean: 6, headTilt: 4, nearArm: [100 + 8 * stroke, 40 + 10 * stroke], farArm: [40, 110]} : {...idle(frame), lean: -2, headTilt: zipped ? -6 : 4, nearArm: zipped ? [75, 60] : [70, 100], farArm: [70, 100]}}
        frame={frame}
        look={talkMe ? {...JOY, ...mouth(t, true, 12)} : payoff ? {...SMUG, brows: -0.3, browLift: 0.2, mouth: 'smile'} : {...SMUG, brows: 0.2, browLift: 0.6}}
      >
        {(pose) =>
          payoff ? (
            <group position={handLocal(pose, false)}><Brush tilt={0.2 * stroke} /></group>
          ) : (
            <group position={handLocal(pose, false).clone().add(new Vector3(0.04, 0.06, 0))}><MakeupBag open={clamp01((t - T_ZIP) / 0.35)} /></group>
          )
        }
      </Actor>
      {/* the squad, faces pressed to the back bars */}
      {payoff
        ? BACK.map(([x, z], i) => (
            <Actor key={i} style={GLAM[i]} x={x} z={z} yaw={yawTo(CAGE.x - x, CAGE.z - z)} spec={{...idle(frame + i * 9), lean: 10, headTilt: -4, nearArm: [100, 60], farArm: [100, 60]}} frame={frame + i * 7} look={i === 3 && talking(t, T_BROWS, 1.8) ? {...STARE, brows: 0.5, browLift: 0.7, mouth: 'open', pupils: 0.7, ...mouth(t, true, 8)} : {...STARE, brows: 0.8, browLift: 0.9, mouth: 'open', mouthOpen: 0.35, pupils: 0.6}} />
          ))
        : null}
    </Shot>
  );
};

// ---------------------------------------------------------------- J: the wink through the bars
const ShotWink: React.FC = () => {
  const frame = useCurrentFrame();
  const t = frame / CG_FPS + J0;
  const wink = t > T_WINK && t < T_WINK + 0.45;
  return (
    <Shot cam={{position: v3(CAGE.x - 0.09, 1.7, CAGE.z + 2.1), target: v3(CAGE.x - 0.09, 1.62, CAGE.z), fov: 38}} sky="#f0a46a" fog={[15, 70]} set={<Village t={t} />}>
      <Cage x={CAGE.x} z={CAGE.z} door={0} t={t} />
      <Actor
        style={ME(false)}
        x={CAGE.x - 0.09}
        z={CAGE.z + 0.35}
        yaw={FRONT}
        spec={{...idle(frame), lean: -3, headTilt: 6, nearArm: t > T_FOLLOW + 1.6 ? [150, 30] : [95, 140], farArm: [26, 40]}}
        frame={frame}
        look={wink ? {...SMUG, twitch: 1, mouth: 'smile'} : {...JOY, ...mouth(t, talking(t, T_FOLLOW, 3.0), 12)}}
      />
      <Actor scale={BOSS_SCALE} style={bossStyle(false, 1)} x={CAGE.x - 0.32} z={CAGE.z - 0.3} yaw={yawTo(0.6, 1)} spec={{...idle(frame), lean: -2, nearArm: [60, 120], farArm: [60, 120]}} frame={frame} look={{...STARE, brows: 0.2, browLift: 0.4, mouth: 'flat', pupils: 0.6}} />
    </Shot>
  );
};

// ---------------------------------------------------------------- overlays
/** The Glitter Shop on the boss's phone: STRONGEST CAGE, BUY NOW. */
const ShopPOV: React.FC<{t: number}> = ({t}) => {
  const press = t > T_BUY && t < T_BUY + 0.35;
  const bought = t >= T_BUY;
  return (
    <AbsoluteFill style={{background: '#1a0a14'}}>
      <div style={{position: 'absolute', inset: 18, borderRadius: 70, background: '#0b0b0d', padding: 22}}>
        <div style={{position: 'relative', width: '100%', height: '100%', borderRadius: 52, overflow: 'hidden', background: '#fff7fb', fontFamily: FONT}}>
          <div style={{height: 300, background: 'linear-gradient(180deg, #ff4fae 0%, #ff7ac6 100%)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center', paddingBottom: 24, gap: 16}}>
            <div style={{width: 64, height: 64, borderRadius: 32, background: '#fff', color: '#ff3fa4', fontSize: 46, fontWeight: 900, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>♥</div>
            <div style={{color: '#fff', fontSize: 64, fontWeight: 900}}>Glitter Shop</div>
          </div>
          <div style={{margin: '30px 34px', padding: '22px 30px', borderRadius: 40, background: '#ffe1f1', fontSize: 48, fontWeight: 800, color: '#3a1a2a'}}>🔍 strongest cage</div>
          {/* the listing: a drawn pink birdcage */}
          <div style={{margin: '0 34px', height: 640, borderRadius: 30, background: 'radial-gradient(circle at 50% 40%, #fff 0%, #ffd9ef 100%)', position: 'relative', overflow: 'hidden'}}>
            <svg viewBox="0 0 200 220" style={{position: 'absolute', left: '50%', top: 40, width: 420, marginLeft: -210}}>
              <path d="M30 200 L30 90 Q30 20 100 14 Q170 20 170 90 L170 200" fill="none" stroke="#ff4fb0" strokeWidth="5" />
              {[50, 70, 90, 110, 130, 150].map((x) => (
                <line key={x} x1={x} y1="200" x2={x} y2={x < 100 ? 40 + (100 - x) * 0.5 : 40 + (x - 100) * 0.5} stroke="#ff4fb0" strokeWidth="4" />
              ))}
              <line x1="30" y1="140" x2="170" y2="140" stroke="#ff4fb0" strokeWidth="4" />
              <rect x="20" y="196" width="160" height="14" rx="6" fill="#ff8fd0" />
              <circle cx="100" cy="10" r="7" fill="none" stroke="#ffcf3a" strokeWidth="4" />
              <line x1="60" y1="110" x2="120" y2="110" stroke="#ffcf3a" strokeWidth="5" />
            </svg>
            <div style={{position: 'absolute', top: 24, left: 24, background: '#ff2f8a', color: '#fff', fontSize: 34, fontWeight: 900, padding: '6px 18px', borderRadius: 18}}>#1 STRONGEST</div>
          </div>
          <div style={{padding: '24px 40px 0', fontSize: 58, fontWeight: 900, color: '#2a1020'}}>PRETTY BIRD DELUXE XXL</div>
          <div style={{padding: '6px 40px', fontSize: 40, color: '#ff2f8a', fontWeight: 800}}>★★★★★ "my bird LOVES it"</div>
          <div style={{margin: '28px 40px', height: 130, borderRadius: 65, background: bought ? '#2bb673' : '#ff2f8a', color: '#fff', fontSize: 62, fontWeight: 900, display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `scale(${press ? 0.94 : 1})`}}>{bought ? 'BOUGHT ✓' : 'BUY NOW'}</div>
          {/* his sequinned thumb */}
          <div style={{position: 'absolute', left: '50%', bottom: press ? -120 : -230, width: 170, height: 300, marginLeft: -40, borderRadius: 95, background: 'linear-gradient(160deg, #c48a5e 0%, #a8704a 100%)', transform: 'rotate(-14deg)'}} />
        </div>
      </div>
    </AbsoluteFill>
  );
};
/** The small print, snapped up big: KEY SOLD SEPARATELY. */
const SmallPrint: React.FC<{t: number}> = ({t}) => {
  const a = clamp01((t - T_SOLD - 0.4) / 0.12);
  return (
    <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center'}}>
      <div style={{transform: `rotate(-4deg) scale(${lerp(1.6, 1, a)})`, opacity: a, background: '#c99a62', border: '10px solid #a77a48', borderRadius: 16, padding: '40px 60px', textAlign: 'center', fontFamily: 'Impact, Arial Black, sans-serif', boxShadow: '0 20px 60px rgba(0,0,0,.5)'}}>
        <div style={{color: '#c0182a', fontSize: 120, lineHeight: 1}}>KEY SOLD</div>
        <div style={{color: '#c0182a', fontSize: 104, lineHeight: 1.05}}>SEPARATELY</div>
        <div style={{color: '#2a1020', fontSize: 64, marginTop: 20, fontFamily: FONT, fontWeight: 900}}>Delivery 3-5 days</div>
      </div>
    </AbsoluteFill>
  );
};
const likesAt = (t: number) => Math.round(lerp(0, 1240000, smooth(clamp01((t - I0 - 0.4) / 2.2))));
const fmt = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1000 ? `${Math.round(n / 1000)}K` : `${n}`);
const COMMENTS = ['THE EYEBROWS', 'free him?? no. free the BROWS', 'key sold separately 💀', 'day 1 of 3-5'];
/** The post: the two of them in the cage on Glitter. */
const PostPOV: React.FC<{t: number}> = ({t}) => {
  const lt = t - I0;
  return (
    <AbsoluteFill style={{background: '#1a0a14'}}>
      <div style={{position: 'absolute', inset: 18, borderRadius: 70, background: '#0b0b0d', padding: 22}}>
        <div style={{position: 'relative', width: '100%', height: '100%', borderRadius: 52, overflow: 'hidden', background: '#fff7fb', fontFamily: FONT}}>
          <div style={{height: 300, background: 'linear-gradient(180deg, #ff4fae 0%, #ff7ac6 100%)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center', paddingBottom: 24, gap: 16}}>
            <div style={{width: 64, height: 64, borderRadius: 32, background: '#fff', color: '#ff3fa4', fontSize: 46, fontWeight: 900, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>♥</div>
            <div style={{color: '#fff', fontSize: 66, fontWeight: 900}}>Glitter</div>
          </div>
          <div style={{display: 'flex', alignItems: 'center', gap: 20, padding: '26px 34px'}}>
            <div style={{width: 84, height: 84, borderRadius: 42, background: 'linear-gradient(135deg, #ff4fae, #ffd23a)', border: '5px solid #fff', boxShadow: '0 0 0 4px #ff4fae'}} />
            <div style={{fontSize: 50, fontWeight: 900, color: '#2a1020'}}>@notgary</div>
            <div style={{marginLeft: 'auto', fontSize: 34, fontWeight: 800, color: '#ff3fa4'}}>• just now</div>
          </div>
          <div style={{position: 'relative', height: 820, overflow: 'hidden', background: '#000'}}>
            <Img src={staticFile('gaycamp7/cage.png')} style={{width: '100%', height: '100%', objectFit: 'cover', objectPosition: '50% 40%'}} />
            {Array.from({length: 10}, (_, i) => {
              const p = (lt * 0.7 + i * 0.13) % 1;
              return <div key={i} style={{position: 'absolute', left: `${12 + ((i * 37) % 76)}%`, bottom: `${p * 100}%`, fontSize: 60 + (i % 3) * 20, color: i % 2 ? '#ff3fa4' : '#ff7ac6', opacity: Math.sin(p * Math.PI)}}>♥</div>;
            })}
          </div>
          <div style={{padding: '24px 34px 0', display: 'flex', alignItems: 'center', gap: 18}}>
            <div style={{fontSize: 74, color: '#ff2f8a'}}>♥</div>
            <div style={{fontSize: 70, fontWeight: 900, color: '#2a1020'}}>{fmt(likesAt(t))}</div>
            <div style={{fontSize: 40, fontWeight: 800, color: '#7a5a6a', marginTop: 12}}>likes</div>
          </div>
          <div style={{padding: '8px 34px', fontSize: 46, color: '#2a1020'}}>
            <b>@notgary</b> roomie glow-up 💅 #keysoldseparately
          </div>
          <div style={{padding: '6px 24px'}}>
            {COMMENTS.map((c, i) => {
              const a = clamp01((lt - 0.4 - i * 0.5) / 0.25);
              return a > 0 ? <div key={c} style={{opacity: a, transform: `translateX(${(1 - a) * 120}px)`, display: 'inline-block', margin: '8px 10px', background: '#ffe1f1', color: '#3a1a2a', fontSize: 40, fontWeight: 800, padding: '12px 24px', borderRadius: 30}}>{c}</div> : null;
            })}
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
const PartBadge: React.FC = () => (
  <div style={{position: 'absolute', top: 150, right: 40, fontFamily: FONT, fontWeight: 900, fontSize: 44, letterSpacing: 2, color: '#1b1b1b', background: '#ffd23a', padding: '8px 22px', borderRadius: 14, boxShadow: '0 3px 10px rgba(0,0,0,.35)'}}>PART 6</div>
);
/** BOSS'S DIGNITY: GONE, rebuilt by the trap, 100% (gold, for the first time ever) on the clang, then gone again. */
const dignityAt = (t: number): number | null => {
  if (t < C0 + 0.5) return null;
  if (t >= T_SOLD + 0.6) return null;
  let d = lerp(0, 10, smooth(clamp01((t - C0 - 0.5) / 0.8)));
  d = lerp(d, 50, smooth(clamp01((t - T_IN) / 1.0)));
  d = lerp(d, 80, smooth(clamp01((t - T_CLANG1) / 0.3)));
  d = lerp(d, 100, smooth(clamp01((t - T_FINALLY) / 0.5)));
  d = lerp(d, 0, smooth(clamp01((t - T_CLANG2) / 0.3)));
  return Math.round(d);
};
const Meter: React.FC<{t: number; day: string}> = ({t, day}) => {
  const d = dignityAt(t);
  const gold = d !== null && d >= 100;
  return (
    <div style={{position: 'absolute', top: 150, left: 40, fontFamily: FONT, color: '#fff', textShadow: '0 2px 8px rgba(0,0,0,.6)'}}>
      <div style={{fontWeight: 700, fontSize: 30, letterSpacing: 1.5}}>BOSS'S DIGNITY</div>
      {d === null ? (
        <div style={{marginTop: 8, color: '#ff3b4f', fontWeight: 900, fontSize: 84, lineHeight: 1, letterSpacing: 2, WebkitTextStroke: '2px #fff', textShadow: '0 3px 10px rgba(0,0,0,.6)'}}>GONE</div>
      ) : (
        <div style={{fontWeight: 900, fontSize: 110, lineHeight: 1, color: gold ? '#ffd23a' : d <= 20 ? '#ff8a8a' : '#fff', WebkitTextStroke: gold ? '2px #7a5200' : undefined, transform: gold ? `scale(${1 + 0.06 * Math.abs(Math.sin(t * 8))})` : undefined, transformOrigin: 'left center'}}>{d}%</div>
      )}
      <div style={{marginTop: 10, color: '#ffd23a', fontWeight: 900, fontSize: 34, letterSpacing: 1.5, WebkitTextStroke: '1.5px #000', textShadow: '0 2px 8px rgba(0,0,0,.8)'}}>{day}</div>
    </div>
  );
};
const SUBS: [number, number, string][] = [
  [T_NOMORE, 2.6, 'No more chasing.\nNo more dancing.'],
  [T_ME, 2.3, 'This time...\nhe comes to ME.'],
  [T_PINK, 1.9, 'Boss... it is pink.'],
  [T_STRONG, 1.6, 'It is... STRONG.'],
  [T_RING, 2.0, 'Is that... a RING light?'],
  [T_FINALLY, 1.0, 'FINALLY.'],
  [T_LIGHTING, 2.4, 'Babe, the lighting\nin here is AMAZING.'],
  [T_LAUGH, 1.6, 'Who is laughing now?'],
  [T_KEY, 0.8, '...Key.'],
  [T_SOLD, 2.2, 'Boss...\nkey sold separately.'],
  [T_DAYS, 1.5, 'Three to five days.'],
  [T_THREE, 2.2, 'Three to five days?\nBabe...'],
  [T_HOLD, 1.2, '...hold STILL.'],
  [T_BROWS, 1.8, '...Boss. The eyebrows.'],
  [T_POST, 1.4, 'Do NOT post this.'],
  [T_FOLLOW, 3.0, 'Day one of three to five, boys.\nLike and FOLLOW!'],
];
const Subtitle: React.FC<{t: number}> = ({t}) => {
  const s = SUBS.find(([a, d]) => t >= a && t < a + d);
  return s ? <div style={{position: 'absolute', bottom: 330, left: 30, right: 30, textAlign: 'center', whiteSpace: 'pre-line', fontFamily: FONT, fontWeight: 800, fontSize: 50, color: '#fff', WebkitTextStroke: '2px #000', textShadow: '0 3px 10px rgba(0,0,0,.8)'}}>{s[2]}</div> : null;
};

// ---------------------------------------------------------------- punchy edit
const PUNCH: [number, number, number, number, number][] = [
  [T_ME + 1.2, 1.1, 1.3, 30, 42], // "...he comes to ME."
  [T_BELL, 0.9, 1.35, 48, 32], // the bell
  [T_STRONG, 1.6, 1.3, 25, 46], // "It is... STRONG."
  [T_RING + 0.8, 1.1, 1.25, 55, 45], // "a RING light?"
  [T_CLANG1, 0.5, 1.15, 50, 50], // CLANG
  [T_FINALLY, 1.0, 1.3, 35, 44], // "FINALLY."
  [T_KEY, 0.9, 1.35, 55, 40], // "...Key."
  [T_HOLD, 1.2, 1.3, 50, 42], // "...hold STILL."
  [T_POST, 1.4, 1.25, 38, 42], // "Do NOT post this."
];
const SHAKE: [number, number, number][] = [[0, 0.3, 12], [T_DROPBOX, 0.35, 16], [T_CLANG1, 0.35, 14], [T_CLANG2, 0.4, 16], [T_SOLD + 0.6, 0.35, 14]];
const WHIP = [A0, B0, C0, D0, E0, G0, H0, I0, J0];
const FREEZE: [number, number][] = [
  [T_CLANG2 + 0.05, 0.5], // both of them in the cage
  [T_SHUTTER, 0.55], // the photo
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

/** A still of the two-shot for the post (rendered once to public/gaycamp7/cage.png). */
export const CageStill: React.FC = () => <ShotInside start={T_SHUTTER} />;

export const GayCampCage: React.FC = () => {
  const frame = useCurrentFrame();
  const t = frame / CG_FPS;
  const fx = editFx(t);
  const fz = FREEZE.find(([a, d]) => t >= a && t < a + d);
  const card = t >= T_D14 && t < A0 ? 'Day 14' : t >= T_D15 && t < C0 ? 'Day 15' : null;
  let cap: [string, boolean][] | null = null;
  let day: string | null = null;
  if (t < T_D14) {
    cap = [["Part 6. Who's ", false], ['trapped', true], [' now?', false]];
    day = 'DAY 15';
  } else if (t >= A0 && t < B0) {
    cap = [['Day 14. ', false], ['The order.', true]];
    day = 'DAY 14';
  } else if (t >= B0 && t < T_D15) {
    cap = [['Day 14. ', false], ['The cage.', true]];
    day = 'DAY 14';
  } else if (t >= C0 && t < G0) {
    cap = [['Day 15. ', false], ['The trap.', true]];
    day = 'DAY 15';
  } else if (t >= G0 && t < I0) {
    cap = [['Day 15. ', false], ['Three to five days.', true]];
    day = 'DAY 15';
  } else if (t >= J0) {
    cap = [['Part 7?', true]];
    day = 'DAY 15';
  }
  const pov = t >= T_SHOP && t < T_SHOP_END ? 'shop' : t >= I0 && t < J0 ? 'post' : null;
  const print = t >= T_SOLD + 0.4 && t < T_DAYS + 1.4;
  const A = (src: string, at: number, volume = 1.3, extra: {startFrom?: number; dur?: number} = {}) => (
    <Sequence key={src + at} from={F(at)} durationInFrames={extra.dur ? F(extra.dur) : undefined}>
      <Audio src={staticFile(src)} volume={volume} startFrom={extra.startFrom} />
    </Sequence>
  );
  const audioOnly = !!(getInputProps() as {audioOnly?: boolean}).audioOnly;
  const VO = !!(getInputProps() as {voices?: boolean}).voices;
  return (
    <AbsoluteFill style={{backgroundColor: '#000'}}>
      {audioOnly ? null : (
        <AbsoluteFill style={{filter: `contrast(1.12) saturate(1.2)${fx.blur > 0.2 ? ` blur(${fx.blur.toFixed(1)}px)` : ''}`, transform: fx.transform, transformOrigin: fx.transformOrigin}}>
          <Freeze frame={fz ? F(fz[0]) : 0} active={!!fz}>
            <Sequence from={0} durationInFrames={F(T_D14)}>
              <ShotInside start={HOOK_T} />
            </Sequence>
            <Sequence from={F(A0)} durationInFrames={F(B0) - F(A0)}>
              <ShotOrder />
            </Sequence>
            <Sequence from={F(B0)} durationInFrames={F(T_D15) - F(B0)}>
              <ShotReveal />
            </Sequence>
            <Sequence from={F(C0)} durationInFrames={F(T_IN) - F(C0)}>
              <ShotSquare start={C0} />
            </Sequence>
            <Sequence from={F(T_IN)} durationInFrames={F(D0) - F(T_IN)}>
              <ShotSquare start={T_IN} cam={CAM_DOOR} />
            </Sequence>
            <Sequence from={F(D0)} durationInFrames={F(E0) - F(D0)}>
              <ShotSquare start={D0} />
            </Sequence>
            <Sequence from={F(E0)} durationInFrames={F(G0) - F(E0)}>
              <ShotSquare start={E0} />
            </Sequence>
            <Sequence from={F(G0)} durationInFrames={F(I0) - F(G0)}>
              <ShotInside start={G0} />
            </Sequence>
            <Sequence from={F(J0)}>
              <ShotWink />
            </Sequence>
          </Freeze>
        </AbsoluteFill>
      )}
      {pov === 'shop' ? <ShopPOV t={t} /> : null}
      {pov === 'post' ? <PostPOV t={t} /> : null}
      {print ? <SmallPrint t={t} /> : null}
      {card ? <Card0 text={card} /> : null}
      <Grade frame={frame} />
      {t < 3.0 ? <TitleBanner t={t} /> : null}
      <PartBadge />
      {day && !card && !pov ? <Meter t={t} day={day} /> : null}
      {cap && !pov ? <Caption parts={cap} /> : null}
      <Subtitle t={t} />
      {/* score + sound */}
      <Audio src={staticFile('gaycamp7/music.wav')} volume={0.55} />
      {A('gaycamp7/clang.wav', 0, 0.7)}
      {A('gaycamp/scratch.wav', T_D14 - 0.15, 0.5)}
      {A('gaycamp/wind.wav', T_D14, 0.5, {dur: 0.5})}
      {A('gaycamp7/ding.wav', T_BUY, 0.6)}
      {A('ep4/whack.wav', T_DROPBOX, 0.6)}
      {A('ep4/whoosh.wav', T_DROPBOX - 0.45, 0.35)}
      {A('ep4/whack.wav', T_OPEN + 0.35, 0.3)}
      {A('gaycamp7/bell.wav', T_BELL, 0.6)}
      {A('gaycamp/strut.wav', C0, 0.4, {dur: T_STOP - C0})}
      {A('gaycamp7/hum.wav', T_STOP - 0.1, 0.35)}
      {A('gaycamp7/clang.wav', T_CLANG1, 0.8)}
      {A('ep4/crowd-roar.wav', T_CHEER, 0.25, {dur: 1.4})}
      {A('gaycamp7/clang.wav', T_CLANG2, 0.85)}
      {A('gaycamp7/bell.wav', T_CLANG2 + 0.2, 0.5)}
      {A('gaycamp7/rattle.wav', T_RATTLE, 0.6)}
      {A('gaycamp7/zip.wav', T_ZIP, 0.7)}
      {A('gaycamp5/shutter.wav', T_SHUTTER, 0.7)}
      {A('ep4/twinkle.wav', T_WINK, 0.5)}
      {[A0, B0, C0, D0, E0, G0, H0, I0, J0].map((c) => A('ep4/whoosh.wav', c - 0.08, 0.3))}
      {/* the voices (added once they're recorded) */}
      {VO ? (
        <>
          {A('gaycamp7/hold_hook.mp3', 0.15, 1.4)}
          {A('gaycamp7/nomore.mp3', T_NOMORE, 1.5)}
          {A('gaycamp7/me.mp3', T_ME, 1.5)}
          {A('gaycamp7/pink.mp3', T_PINK, 1.4)}
          {A('gaycamp7/strong.mp3', T_STRONG, 1.5)}
          {A('gaycamp7/ring.mp3', T_RING, 1.5)}
          {A('gaycamp7/finally.mp3', T_FINALLY, 1.6)}
          {A('gaycamp7/lighting.mp3', T_LIGHTING, 1.5)}
          {A('gaycamp7/laugh.mp3', T_LAUGH, 1.5)}
          {A('gaycamp7/key.mp3', T_KEY, 1.7)}
          {A('gaycamp7/sold.mp3', T_SOLD, 1.5)}
          {A('gaycamp7/days.mp3', T_DAYS, 1.5)}
          {A('gaycamp7/three.mp3', T_THREE, 1.5)}
          {A('gaycamp7/hold.mp3', T_HOLD, 1.5)}
          {A('gaycamp7/brows.mp3', T_BROWS, 1.5)}
          {A('gaycamp7/post.mp3', T_POST, 1.6)}
          {A('gaycamp7/follow.mp3', T_FOLLOW, 1.5)}
        </>
      ) : null}
    </AbsoluteFill>
  );
};
