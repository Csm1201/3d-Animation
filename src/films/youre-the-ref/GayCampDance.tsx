/**
 * "What if a real gay guy spawned in the Taliban? PART 5": the dance-off.
 * (script: docs/scripts/what-if-gay-guy-spawned-in-taliban-part-5-script.md, draft 2)
 * The boss challenges him to a dance-off ("LOSER SURRENDERS"). The boss's routine is a stiff robot; then he snaps,
 * the beat drops, and the four fighters cross the square one by one to dance with him. By his own rules the boss
 * has to stand aside while the whole squad conga-lines off after him.
 */
import React from 'react';
import {AbsoluteFill, Audio, Freeze, Sequence, getInputProps, staticFile, useCurrentFrame} from 'remotion';
import {MeshStandardMaterial} from 'three';
import {canvasTex, once} from '../../character3d/common';
import {Look} from '../../character3d/Worker3D';
import {BodySpec, idleSpec} from '../../core/sportPoses';
import {Actor, runAlong} from './Episode2';
import {FONT} from './Overlays';
import {Camp, Caption, Grade, JOY, SMUG, STARE, boxG, clamp01, flat, lerp, planeG, smooth, v3} from './GayCampExample';
import {BOSS_SCALE, Card0, SHOUT, Shot, mouth, talking, yawTo} from './GayCampPart2';
import {Village} from './GayCampManhunt';
import {TitleBanner} from './GayCampTrap';
import {BOSS_GLAM, GLAM, ME} from './GayCampSelfie';

export const DC_FPS = 30;
const F = (s: number) => Math.round(s * DC_FPS);

// ---------------------------------------------------------------- timeline (seconds)
const T_D12 = 1.5; // "Day 12" card
const A0 = 1.9; // the plan, at the camp
const T_SLAP = 2.0; // the poster goes up
const T_COMP = 2.4; // boss: "He cannot say no... to a competition." (3.34)
const T_CANYOU = 5.95; // fighter 2: "Boss... can you dance?" (2.30, Rayan)
const T_ANY = 8.4; // boss: "I can do... anything." (1.75)
const B0 = 10.4; // rehearsal
const T_FIVE = 10.7; // boss: "Five, six, seven, EIGHT!" (2.04)
const T_MESS = 12.8; // the fighters go wrong
const T_TANGLE = 14.5; // fighter 4 tangled in his boa (freeze)
const T_ITCH = 15.0; // fighter 4: "...It still itches." (1.36, Ahmed)
const T_D13 = 16.6; // "Day 13" card
const C0 = 17.0; // he arrives in the square
const T_STOP = 19.0;
const T_DANCEOFF = 19.5; // him: "A dance-off? Babe. You should NOT have." (3.87)
const D0 = 23.7; // the boss's routine
const T_ROUTINE = 23.9;
const T_POINT = 28.3; // final pose: the boss points at him
const T_BEAT = 28.5; // boss: "Beat THAT." (1.36)
const T_GETHIM = 29.95; // boss, to the fighters: "Get him! NOW!!" (1.54, the Part 4 take)
const E0 = 31.3; // his turn: the first fighter charges
const T_SNAP = 31.55; // he snaps
const T_DROP = 32.0; // his beat drops on the first missed grab (120 bpm: a beat every 0.5 s, a bar every 2 s)
const BEAT = 0.5;
/**
 * Each fighter charges him to grab him (start time), in order: fighter 3, 1, 2, then 4. He spins out of the way on a
 * beat (half-way through the charge), the fighter grabs air, stumbles on into the space behind him... and dances.
 */
const CROSS = [34.5, 36.5, 31.5, 38.5]; // indexed by fighter (0 pink, 1 lilac, 2 gold, 3 turquoise)
const WALK = 1.0;
const MISS = (i: number) => CROSS[i] + WALK / 2; // the moment he slips out of fighter i's grab
const T_FEET = 33.0; // fighter 3: "Boss... my FEET." (1.99, Rayan)
const T_ITCHY = 38.0; // fighter 4's boa itch makes him wiggle before his dive
const T_SERVE = 40.4; // him: "And... SERVE!" (1.99; "SERVE" lands 1.05 s in)
const T_BIG = T_SERVE + 1.05; // the big synced move
const F0 = 42.8; // the verdict (music cuts at 42.7)
const T_LOST = 43.1; // fighter 1: "Boss... you lost." (1.93, Rayan)
const T_POSTER = 45.1; // the boss looks at the poster
const T_RULES = 46.2; // boss: "...Rules are rules." (1.80)
const T_ASIDE = 47.2; // he steps aside and gestures down the road
const G0 = 48.6; // the conga
const T_RHYTHM = 49.6; // fighter 4: "Sorry, boss. He has... rhythm." (3.03, Ahmed)
const H0 = 52.8; // the boss, alone
const T_BACK = 53.2; // boss, very quietly: "...Come back." (1.04)
const T_SWAY = 54.3; // one tiny hip sway
const I0 = 55.1; // the road
const T_TURN = 56.0;
const T_BYE = 56.1; // him: "Bye, boss! Practise!" (2.12)
const T_KISS = 58.3;
export const DC_FRAMES = F(59.2);
const HOOK_T = T_BIG - 0.15; // the hook plays the big move

// ---------------------------------------------------------------- props
/** The hand-painted poster: DANCE-OFF. LOSER SURRENDERS. */
let POSTER_MAT: MeshStandardMaterial | null = null;
const posterMat = () =>
  (POSTER_MAT =
    POSTER_MAT ??
    new MeshStandardMaterial({
      roughness: 0.85,
      map: once('danceOffPoster', () =>
        canvasTex(360, 480, (g) => {
          g.fillStyle = '#efe0bf';
          g.fillRect(0, 0, 360, 480);
          g.strokeStyle = '#7a5530';
          g.lineWidth = 10;
          g.strokeRect(10, 10, 340, 460);
          g.textAlign = 'center';
          g.fillStyle = '#1a1a1c';
          g.font = '900 78px Impact, Arial Black, sans-serif';
          g.fillText('DANCE', 180, 120);
          g.fillText('-OFF', 180, 200);
          g.fillStyle = '#c0182a';
          g.font = '900 46px Impact, Arial Black, sans-serif';
          g.fillText('LOSER', 180, 320);
          g.fillText('SURRENDERS', 180, 380);
          g.fillStyle = '#1a1a1c';
          g.font = '700 28px Georgia, serif';
          g.fillText('- the boss', 200, 440);
        }),
      ),
    }));
const DancePost: React.FC<{x: number; z: number; up?: number}> = ({x, z, up = 1}) => (
  <group position={[x, 0, z]}>
    <mesh geometry={boxG(0.12, 2.1, 0.12)} material={flat('#5a3e26')} position={[0, 1.05, 0]} castShadow />
    {up > 0 ? (
      <group position={[0, 1.4, 0.075]} scale={[up, up, 1]}>
        <mesh geometry={boxG(0.52, 0.68, 0.01)} material={flat('#efe0bf', 0.9)} />
        <mesh geometry={planeG} material={posterMat()} position={[0, 0, 0.006]} scale={[0.5, 0.66, 1]} />
      </group>
    ) : null}
  </group>
);

// ---------------------------------------------------------------- dance moves (all driven by one beat clock)
const FRONT = yawTo(0, 1);
const tri = (x: number) => 1 - Math.abs(((x % 2) + 2) % 2 - 1); // 0..1..0 over 2 units
/** His beat: phase in beats since the drop. */
const beatOf = (t: number) => (t - T_DROP) / BEAT;
type Move = {spec: BodySpec; yaw: number; dy: number};
/** The groove: a bounce on every beat, alternating arm punches, a head nod and a little twist. */
const groove = (t: number, k: number, big = 0): Move => {
  const b = beatOf(t);
  const bn = Math.abs(Math.sin(Math.PI * b)); // 0 on the beat, 1 between
  const side = Math.floor(b) % 2 === 0 ? 1 : -1;
  const s = 0.5 + 0.5 * Math.sin(Math.PI * b);
  const base: BodySpec = {
    ...idleSpec(k * 9, 0),
    lean: 3 * side * s,
    headTilt: 7 * Math.sin(2 * Math.PI * b),
    near: {thigh: 6 + 12 * (1 - bn), knee: 8 + 26 * (1 - bn)},
    far: {thigh: -4 + 12 * (1 - bn), knee: 8 + 26 * (1 - bn)},
    nearArm: side > 0 ? [lerp(40, 150, s), 30] : [lerp(40, 70, s), 90],
    farArm: side > 0 ? [lerp(40, 70, s), 90] : [lerp(40, 150, s), 30],
  };
  const yaw = FRONT + 0.28 * Math.sin(Math.PI * b);
  if (big <= 0) return {spec: base, yaw, dy: -0.04 * (1 - bn)};
  const up: BodySpec = {...base, lean: -12, headTilt: -10, near: {thigh: 10, knee: 10}, far: {thigh: -12, knee: 10}, nearArm: [168, 8], farArm: [168, 8]};
  return {spec: mix(base, up, big), yaw: lerp(yaw, FRONT, big), dy: lerp(-0.04 * (1 - bn), 0.06, big)};
};
/** His solo before anyone joins: vogue arm frames, a hip twist, a hair flip on each bar. */
const vogue = (t: number): Move => {
  const b = beatOf(t);
  const bar = Math.floor(b / 4);
  const inBar = b - bar * 4;
  const g = groove(t, 0);
  const flip = inBar < 0.6 ? Math.sin((inBar / 0.6) * Math.PI) : 0;
  const frame = bar % 2 === 0 ? {nearArm: [155, 110] as [number, number], farArm: [70, 120] as [number, number]} : {nearArm: [70, 120] as [number, number], farArm: [155, 110] as [number, number]};
  return {spec: {...g.spec, ...frame, headTilt: -14 * flip + 6 * Math.sin(Math.PI * b), lean: -8 * flip + g.spec.lean}, yaw: FRONT + 0.45 * Math.sin((Math.PI * b) / 2), dy: g.dy};
};
const mix = (a: BodySpec, b: BodySpec, k: number): BodySpec => ({
  ...a,
  lean: lerp(a.lean, b.lean, k),
  headTilt: lerp(a.headTilt ?? 0, b.headTilt ?? 0, k),
  near: {...a.near, thigh: lerp(a.near.thigh, b.near.thigh, k), knee: lerp(a.near.knee, b.near.knee, k)},
  far: {...a.far, thigh: lerp(a.far.thigh, b.far.thigh, k), knee: lerp(a.far.knee, b.far.knee, k)},
  nearArm: [lerp(a.nearArm[0], b.nearArm[0], k), lerp(a.nearArm[1], b.nearArm[1], k)],
  farArm: [lerp(a.farArm[0], b.farArm[0], k), lerp(a.farArm[1], b.farArm[1], k)],
});
/** The boss's robot: stiff 90-degree arms that snap to a new shape on every beat of the clunky 90 bpm machine. */
const ROBOT: [number, number][][] = [
  [[90, 90], [0, 10]],
  [[90, -90], [90, 90]],
  [[0, 10], [90, -90]],
  [[175, 5], [0, 10]],
  [[90, 90], [90, 90]],
  [[45, 90], [135, -90]],
];
const robot = (t: number, k: number, late = 0): Move => {
  const b = (t - T_ROUTINE) / (60 / 90) - late;
  const i = Math.max(0, Math.floor(b));
  const [na, fa] = ROBOT[(i + k) % ROBOT.length];
  const march = i % 2 === 0 ? 1 : -1;
  return {
    spec: {...idleSpec(0, 0), lean: 0, headTilt: 8 * march, near: {thigh: march > 0 ? 30 : 0, knee: march > 0 ? 40 : 4}, far: {thigh: march > 0 ? 0 : 30, knee: march > 0 ? 4 : 40}, nearArm: na, farArm: fa},
    yaw: FRONT + [0, 0.5, 0, -0.5][i % 4],
    dy: 0,
  };
};

// ---------------------------------------------------------------- the square: where everyone is, at any time t
const BOSS_AT = {x: -1.15, z: 1.25};
const BOSS_ASIDE = {x: -1.6, z: 1.6};
const ME_AT = {x: 1.05, z: 1.3};
const ROW_BOSS: [number, number][] = [[-1.75, 0.35], [-1.35, -0.15], [-0.95, 0.35], [-0.55, -0.15]];
const ROW_ME: [number, number][] = [[0.85, -0.15], [1.25, 0.35], [0.45, 0.35], [1.65, -0.15]];
const POSTER_AT = {x: -0.25, z: -0.75};
/**
 * A fighter's charge: from the boss's row straight through the spot where he stands (reached half-way, at MISS),
 * then on, stumbling, into the space behind him. A quadratic curve whose midpoint is his spot.
 */
const crossPath = (i: number) => (tt: number) => {
  const u = clamp01((tt - CROSS[i]) / WALK);
  const [x0, z0] = ROW_BOSS[i];
  const [x1, z1] = ROW_ME[i];
  const cx = 2 * ME_AT.x - (x0 + x1) / 2;
  const cz = 2 * ME_AT.z - (z0 + z1) / 2;
  const a = (1 - u) * (1 - u);
  const b = 2 * u * (1 - u);
  const c = u * u;
  return {x: a * x0 + b * cx + c * x1, z: a * z0 + b * cz + c * z1};
};
/** His dodge: as each fighter lunges, he spins back out of reach (away from the camera, so the lunge passes in view). */
const dodgeAt = (t: number) => {
  let dz = 0;
  let dx = 0;
  let spin = 0;
  let w = 0;
  for (let i = 0; i < 4; i++) {
    const u = (t - (MISS(i) - 0.3)) / 0.85;
    if (u <= 0 || u >= 1) continue;
    const k = Math.sin(Math.PI * u);
    dz -= 0.62 * k;
    dx += 0.12 * k;
    spin += 2 * Math.PI * smooth(u);
    w = Math.max(w, k);
  }
  return {dz, dx, spin, w};
};

/** The conga line: he leads off to the right and away; each fighter follows 0.55 s behind the one in front. */
const CONGA_ORDER = [2, 0, 1, 3];
const congaPath = (tt: number) => {
  const q = clamp01((tt - G0 - 0.3) / 3.6);
  const a = Math.PI * 0.55 * q;
  return {x: ME_AT.x + 0.8 * Math.sin(a) + 0.45 * q * q, z: ME_AT.z - 3.0 * (1 - Math.cos(a)) - 1.0 * q};
};
const congaAt = (k: number, tt: number) => congaPath(tt - 0.55 * k);
const congaSpec = (t: number, k: number, sp: BodySpec): BodySpec => {
  const b = (t - G0) / BEAT - k * 0.0;
  const kick = Math.floor(b) % 4 === 3 ? Math.sin((b % 1) * Math.PI) : 0;
  return {...sp, near: {thigh: lerp(sp.near.thigh, 55, kick), knee: lerp(sp.near.knee, 8, kick)}, nearArm: k === 0 ? [150 + 10 * Math.sin(t * 9), 20] : [82, 8], farArm: k === 0 ? [60, 90] : [82, 8]};
};

/** Fighter i's state in the square at time t. */
const fighterAt = (i: number, t: number, frame: number): {x: number; z: number} & Move & {look: Look} => {
  const [bx, bz] = ROW_BOSS[i];
  const [mx, mz] = ROW_ME[i];
  const crossed = t >= CROSS[i] + WALK;
  const crossing = t >= CROSS[i] && !crossed;
  const idle = {...idleSpec(frame + i * 9, 0.15), lean: 0, nearArm: [12, 14] as [number, number], farArm: [12, 14] as [number, number]};
  const stern: Look = {...STARE, brows: -0.4, browLift: 0, mouth: 'flat', pupils: 0.7};
  // conga and after
  if (t >= G0 - 0.1) {
    const k = CONGA_ORDER.indexOf(i) + 1;
    const p = congaAt(k, t);
    const w = runAlong((tt) => congaAt(k, tt), t, 0.16, k * 0.25);
    return {x: p.x, z: p.z, spec: congaSpec(t, k, w.spec), yaw: w.yaw, dy: 0, look: {...JOY, mouthOpen: 0.4}};
  }
  // the verdict: the final pose held, heads turned to the boss
  if (t >= F0 - 0.2) {
    const g = groove(T_BIG + 0.3, i, 1);
    return {x: mx, z: mz, spec: {...g.spec, headTilt: 4}, yaw: lerp(FRONT, yawTo(BOSS_AT.x - mx, BOSS_AT.z - mz), 0.6), dy: 0.06, look: {...STARE, brows: 0.6, browLift: 0.6, mouth: 'flat', ...(i === 0 ? mouth(t, talking(t, T_LOST, 1.8), 9) : {})}};
  }
  if (crossed) {
    const big = smooth(clamp01((t - (T_BIG - 0.25)) / 0.25)) * (t < T_BIG + 1.2 ? 1 : smooth(clamp01((T_BIG + 1.5 - t) / 0.3)));
    const g = groove(t, i, big);
    return {x: mx, z: mz, ...g, look: {...JOY, mouthOpen: 0.35 + 0.2 * big}};
  }
  if (crossing) {
    // the charge: arms out to grab him, a lunge; after the miss, a stumble and a "wait, what?" face
    const w = runAlong(crossPath(i), t, 0.15, i * 0.37);
    const p = crossPath(i)(t);
    const u = clamp01((t - CROSS[i]) / WALK);
    const after = clamp01((u - 0.5) / 0.5);
    const trip = Math.sin(Math.PI * after);
    const grab: [number, number] = [lerp(100, 150, trip), lerp(4, 60, trip)];
    const flail: [number, number] = [lerp(100, 40, trip), lerp(4, 100, trip)];
    return {
      x: p.x,
      z: p.z,
      spec: {...w.spec, lean: u < 0.5 ? lerp(8, 22, u * 2) : lerp(22, 30, trip) * (1 - after) + 4 * after, headTilt: u < 0.5 ? -6 : 10 * trip, nearArm: grab, farArm: u < 0.5 ? grab : flail},
      yaw: w.yaw,
      dy: 0,
      look: u < 0.5 ? {...SHOUT, brows: -0.9, mouthOpen: 0.5} : {...STARE, brows: 0.9, browLift: 0.9, mouth: 'open', mouthOpen: 0.45, pupils: 0.5},
    };
  }
  // waiting in the boss's row
  if (t >= T_ROUTINE && t < T_POINT + 0.2) {
    const r = robot(t, i + 1, 0.5); // half a beat late
    return {x: bx, z: bz, ...r, yaw: r.yaw + [0.3, -0.4, 0.2, -0.25][i], look: {...stern, brows: 0.5, browLift: 0.5}};
  }
  if (t >= T_GETHIM + 0.6) {
    // the order is given: crouched, arms out, eyes on him, waiting for their turn to pounce
    const toMe = yawTo(ME_AT.x - bx, ME_AT.z - bz);
    if (i === 3 && t >= T_ITCHY) {
      // fighter 4's boa itch makes him wiggle before his dive
      const w = Math.sin((t - T_ITCHY) * 22);
      return {x: bx, z: bz, spec: {...idle, lean: 8 * w, headTilt: 10 * w, nearArm: [140, 145], farArm: [20, 30]}, yaw: toMe + 0.15 * w, dy: 0, look: {...STARE, brows: -0.6, browLift: 0.2, mouth: 'flat'}};
    }
    const sway = Math.sin(t * 5 + i);
    return {x: bx, z: bz, spec: {...idle, lean: 12, headTilt: -4, near: {thigh: 24, knee: 40}, far: {thigh: 10, knee: 40}, nearArm: [70 + 6 * sway, 20], farArm: [60 - 6 * sway, 30]}, yaw: toMe, dy: -0.06, look: {...stern, brows: -0.9}};
  }
  return {x: bx, z: bz, spec: idle, yaw: FRONT + 0.25, dy: 0, look: stern};
};

/** The boss in the square. */
const bossAt = (t: number, frame: number): {x: number; z: number} & Move & {look: Look} => {
  const idle = {...idleSpec(frame, 0.2), lean: -2, nearArm: [26, 58] as [number, number], farArm: [26, 58] as [number, number]};
  const glare: Look = {...STARE, brows: -0.9, browLift: -0.3, mouth: 'flat', pupils: 0.7};
  if (t >= T_ASIDE) {
    const q = smooth(clamp01((t - T_ASIDE) / 0.9));
    const p = {x: lerp(BOSS_AT.x, BOSS_ASIDE.x, q), z: lerp(BOSS_AT.z, BOSS_ASIDE.z, q)};
    const gesture = t < G0 + 1.0;
    const alone = t >= H0;
    const sway = t >= T_SWAY && t < T_SWAY + 0.9 ? Math.sin((t - T_SWAY) * Math.PI * 4) : 0;
    const look = alone ? (t < T_BACK ? Math.sin((t - H0) * Math.PI * 2.2) * 0.6 : 0) : 0;
    return {
      ...p,
      spec: gesture ? {...idle, nearArm: [80, 8], lean: 4, headTilt: 6} : {...idle, lean: 3 * sway, headTilt: alone ? 4 : 8, near: {thigh: 6 + 6 * Math.abs(sway), knee: 8 + 14 * Math.abs(sway)}, nearArm: [14, 20], farArm: [14, 20]},
      yaw: gesture ? yawTo(1, 0.4) : alone ? FRONT + look + 0.22 * sway : yawTo(1, -0.4),
      dy: 0,
      look: alone ? {...STARE, brows: 0.5, browLift: 0.8, mouth: 'flat', pupils: 0.6, ...mouth(t, talking(t, T_BACK, 0.95), 7)} : {...glare, brows: 0.2, browLift: 0.3, ...mouth(t, talking(t, T_RULES, 1.7), 8)},
    };
  }
  if (t >= T_POSTER) {
    const atPoster = smooth(clamp01((t - T_POSTER) / 0.4)) * (1 - smooth(clamp01((t - (T_RULES - 0.2)) / 0.35)));
    return {...BOSS_AT, spec: {...idle, headTilt: -6}, yaw: lerp(FRONT + (t > T_RULES - 0.2 ? 0.35 : 0), yawTo(POSTER_AT.x - BOSS_AT.x, POSTER_AT.z - BOSS_AT.z), atPoster), dy: 0, look: {...glare, ...mouth(t, talking(t, T_RULES, 1.7), 8)}};
  }
  if (t >= MISS(3) + 0.6) {
    // frozen mid-robot, staring
    const r = robot(T_POINT - 0.3, 0);
    return {...BOSS_AT, spec: {...r.spec, near: {thigh: 4, knee: 6}, far: {thigh: -4, knee: 6}}, yaw: lerp(FRONT, yawTo(ME_AT.x - BOSS_AT.x, ME_AT.z - BOSS_AT.z), 0.5), dy: 0, look: {...STARE, brows: 0.8, browLift: 0.9, mouth: 'open', mouthOpen: 0.25, pupils: 0.55}};
  }
  if (t >= T_GETHIM) {
    // "Get him! NOW!!": a turn to the squad and a point at him; then a fist pumping them on, charge after charge
    const order = t < T_GETHIM + 1.6;
    const pump = Math.abs(Math.sin((t - T_GETHIM) * Math.PI * 2));
    return {
      ...BOSS_AT,
      spec: {...idle, lean: order ? -8 : 6, headTilt: order ? -8 : 4, nearArm: order ? [100, 0] : [lerp(70, 160, pump), 40], farArm: order ? [40, 80] : [26, 58]},
      yaw: order ? yawTo(-0.4, -1) : yawTo(ME_AT.x - BOSS_AT.x, ME_AT.z - BOSS_AT.z),
      dy: 0,
      look: order ? {...SHOUT, ...mouth(t, talking(t, T_GETHIM, 1.5), 12)} : {...SHOUT, mouthOpen: 0.35},
    };
  }
  if (t >= T_POINT) {
    return {...BOSS_AT, spec: {...idle, lean: -6, nearArm: [95, 0], headTilt: -6}, yaw: yawTo(ME_AT.x - BOSS_AT.x + 0.3, ME_AT.z - BOSS_AT.z + 1.2), dy: 0, look: {...SHOUT, mouthOpen: 0.3, ...mouth(t, talking(t, T_BEAT, 1.3), 8)}};
  }
  if (t >= T_ROUTINE) return {...BOSS_AT, ...robot(t, 0), look: {...glare, brows: -1}};
  return {...BOSS_AT, spec: idle, yaw: FRONT + 0.3, dy: 0, look: glare};
};

/** Him in the square. */
const meAt = (t: number, frame: number): {x: number; z: number; shades: boolean} & Move & {look: Look} => {
  if (t >= G0 - 0.1) {
    const p = congaAt(0, t);
    const w = runAlong((tt) => congaAt(0, tt), t, 0.16);
    return {...p, spec: congaSpec(t, 0, w.spec), yaw: w.yaw, dy: 0, shades: true, look: {...JOY, mouthOpen: 0.5}};
  }
  if (t >= F0 - 0.2) {
    const g = groove(T_BIG + 0.3, 0, 1);
    return {...ME_AT, spec: g.spec, yaw: lerp(FRONT, yawTo(BOSS_AT.x - ME_AT.x, BOSS_AT.z - ME_AT.z), 0.4), dy: 0.06, shades: true, look: SMUG};
  }
  const dg = dodgeAt(t);
  const dodge = (mv: Move): Move => (dg.w > 0 ? {spec: {...mv.spec, lean: lerp(mv.spec.lean, -10, dg.w), nearArm: [lerp(mv.spec.nearArm[0], 165, dg.w), 15], farArm: [lerp(mv.spec.farArm[0], 120, dg.w), 40]}, yaw: mv.yaw + dg.spin, dy: mv.dy + 0.05 * dg.w} : mv);
  const at = {x: ME_AT.x + dg.dx, z: ME_AT.z + dg.dz};
  if (t >= T_DROP) {
    const big = smooth(clamp01((t - (T_BIG - 0.25)) / 0.25)) * (t < T_BIG + 1.2 ? 1 : smooth(clamp01((T_BIG + 1.5 - t) / 0.3)));
    const m = t < T_SERVE - 0.5 ? vogue(t) : groove(t, 0, big);
    return {...at, ...dodge(m), shades: true, look: {...JOY, mouthOpen: 0.5, ...mouth(t, talking(t, T_SERVE, 1.9), 12)}};
  }
  if (t >= T_SNAP - 0.25) {
    const m = dodge({spec: {...idleSpec(frame, 0.2), lean: -4, nearArm: [120, 60], farArm: [-20, 110]}, yaw: FRONT, dy: 0});
    return {...at, ...m, shades: true, look: SMUG};
  }
  if (t >= D0) {
    // watching the boss's routine, unimpressed: arms folded
    return {...ME_AT, spec: {...idleSpec(frame, 0.2), lean: -3, headTilt: 6, nearArm: [60, 120], farArm: [60, 120]}, yaw: lerp(FRONT, yawTo(BOSS_AT.x - ME_AT.x, BOSS_AT.z - ME_AT.z), 0.55), dy: 0, shades: true, look: {...SMUG, brows: 0.4, browLift: 0.6}};
  }
  // he strolls in, reads the poster, lowers his shades, delighted
  const from = {x: 3.4, z: 3.4};
  const k = clamp01((t - C0) / (T_STOP - C0));
  const walk = runAlong((tt) => {
    const q = clamp01((tt - C0) / (T_STOP - C0));
    return {x: lerp(from.x, ME_AT.x, q), z: lerp(from.z, ME_AT.z, q)};
  }, t, 0.25);
  const talk = talking(t, T_DANCEOFF, 3.8);
  return {
    x: lerp(from.x, ME_AT.x, k),
    z: lerp(from.z, ME_AT.z, k),
    spec: k < 1 ? walk.spec : talk ? {...idleSpec(frame, 0.2), lean: -6, headTilt: -4, nearArm: t > T_DANCEOFF + 1.4 ? [120, 150] : [95, 140], farArm: t > T_DANCEOFF + 1.4 ? [120, 150] : [26, 58]} : {...idleSpec(frame, 0.2), lean: 0, nearArm: [95, 140], farArm: [26, 58]},
    yaw: k < 1 ? walk.yaw : talk ? FRONT - 0.3 : yawTo(POSTER_AT.x - ME_AT.x, POSTER_AT.z - ME_AT.z),
    dy: 0,
    shades: t < T_STOP + 0.3,
    look: talk ? {...JOY, ...mouth(t, true, 12)} : {...STARE, brows: 0.8, browLift: 0.8, mouth: 'smile'},
  };
};

/** One square scene, any camera. */
const Square: React.FC<{t: number; frame: number; cam: {position: [number, number, number]; target: [number, number, number]; fov: number}; hideMe?: boolean; hideSquad?: boolean}> = ({t, frame, cam, hideMe, hideSquad}) => {
  const b = bossAt(t, frame);
  const m = meAt(t, frame);
  return (
    <Shot cam={{position: v3(...cam.position), target: v3(...cam.target), fov: cam.fov}} sky="#a9cbe6" fog={[25, 110]} set={<Village t={t} />}>
      <DancePost x={POSTER_AT.x} z={POSTER_AT.z} />
      <Actor scale={BOSS_SCALE} style={BOSS_GLAM} x={b.x} z={b.z} y={b.dy} yaw={b.yaw} spec={b.spec} frame={frame} look={b.look} />
      {hideSquad
        ? null
        : [0, 1, 2, 3].map((i) => {
            const f = fighterAt(i, t, frame);
            return <Actor key={i} style={GLAM[i]} x={f.x} z={f.z} y={f.dy} yaw={f.yaw} spec={f.spec} frame={frame + i * 7} look={f.look} />;
          })}
      {hideMe ? null : <Actor style={ME(m.shades)} x={m.x} z={m.z} y={m.dy} yaw={m.yaw} spec={m.spec} frame={frame} look={m.look} />}
    </Shot>
  );
};
const WIDE = {position: [0.0, 1.7, 7.8] as [number, number, number], target: [0.0, 1.0, 0.6] as [number, number, number], fov: 50};
/** A square shot that starts at `start` (seconds), with its own camera. */
const ShotSquare: React.FC<{start: number; cam?: typeof WIDE; hideMe?: boolean; hideSquad?: boolean}> = ({start, cam = WIDE, hideMe, hideSquad}) => {
  const frame = useCurrentFrame();
  const t = frame / DC_FPS + start;
  return <Square t={t} frame={frame} cam={cam} hideMe={hideMe} hideSquad={hideSquad} />;
};

// ---------------------------------------------------------------- A: the plan, at the camp
const POS_PLAN: [number, number][] = [[0.0, 0.35], [0.65, 0.65], [1.3, 0.65], [1.95, 0.35]];
const ShotPlan: React.FC = () => {
  const frame = useCurrentFrame();
  const t = frame / DC_FPS + A0;
  const up = smooth(clamp01((t - T_SLAP) / 0.18));
  const bossTalk = talking(t, T_COMP, 3.3) || talking(t, T_ANY, 1.7);
  const slap = t > T_SLAP - 0.3 && t < T_SLAP + 0.4;
  return (
    <Shot cam={{position: v3(0.35, 1.65, 6.8), target: v3(0.35, 1.05, -0.2), fov: 54}} sky="#f0b47a" fog={[20, 90]} set={<Camp t={t} />}>
      <DancePost x={-0.75} z={-0.7} up={up} />
      <Actor
        scale={BOSS_SCALE}
        style={BOSS_GLAM}
        x={-1.0}
        z={0.0}
        yaw={slap ? yawTo(0.3, -1) : t > T_ANY ? yawTo(0.2, 1) : yawTo(1, 0.6)}
        spec={{...idleSpec(frame, 0.2), lean: t > T_ANY ? -6 : -3, nearArm: slap ? [120, 10] : bossTalk ? [55 + 15 * Math.sin(t * 6), 50] : [26, 58], farArm: t > T_ANY ? [-20, 110] : [22, 40]}}
        frame={frame}
        look={{...STARE, brows: -0.9, browLift: -0.3, mouth: 'flat', pupils: 0.7, ...mouth(t, bossTalk, 9)}}
      />
      {POS_PLAN.map(([x0, z0], i) => (
        <Actor
          key={i}
          style={GLAM[i]}
          x={x0}
          z={z0}
          yaw={yawTo(-1.1 - x0, -0.5 - z0)}
          spec={{...idleSpec(frame + i * 9, 0.2), lean: 4, headTilt: 6, nearArm: [14, 20], farArm: [14, 20]}}
          frame={frame + i * 9}
          look={{...STARE, brows: 0.6, browLift: 0.7, mouth: i === 1 && talking(t, T_CANYOU, 2.2) ? 'open' : 'flat', mouthOpen: 0.3, pupils: 0.7}}
        />
      ))}
    </Shot>
  );
};

// ---------------------------------------------------------------- B: rehearsal
const POS_REH: [number, number][] = [[-0.45, 0.2], [0.25, 0.2], [0.95, 0.2], [1.65, 0.2]];
const ShotRehearsal: React.FC = () => {
  const frame = useCurrentFrame();
  const t = frame / DC_FPS + B0;
  const count = talking(t, T_FIVE, 2.0);
  const chop = count ? Math.abs(Math.sin((t - T_FIVE) * Math.PI * 2)) : 0;
  return (
    <Shot cam={{position: v3(0.4, 1.65, 6.9), target: v3(0.35, 1.0, 0), fov: 52}} sky="#f0b47a" fog={[20, 90]} set={<Camp t={t} />}>
      <DancePost x={-2.2} z={-1.2} />
      <Actor
        scale={BOSS_SCALE}
        style={BOSS_GLAM}
        x={-1.45}
        z={0.9}
        yaw={yawTo(1, -0.35)}
        spec={{...idleSpec(frame, 0.2), lean: -4, nearArm: count ? [lerp(60, 140, chop), 10] : t > T_TANGLE ? [26, 58] : [95, 0], farArm: [-20, 110]}}
        frame={frame}
        look={{...SHOUT, mouthOpen: 0.2, ...mouth(t, count, 10)}}
      />
      {POS_REH.map(([x0, z0], i) => {
        const mess = t >= T_MESS;
        const b = (t - T_MESS) / (60 / 90);
        // they all turn a different way; 1 and 2 bump boas; 4 ends up wrapped in his own boa
        const yaw = !mess ? FRONT : FRONT + [-1.2, 1.1, -1.1, 0.0][i] * smooth(clamp01(b / 1.2)) + 0.2 * Math.sin(b * Math.PI);
        const tangled = i === 3 && t >= T_TANGLE - 0.4;
        const r = robot(t + 0.3 * i, i + 2, 0);
        const spec: BodySpec = tangled
          ? {...idleSpec(frame, 0.2), lean: 6 * Math.sin(t * 9), headTilt: 12, nearArm: [140, 150], farArm: [150, 140]}
          : mess
            ? {...r.spec, lean: [-6, 6, 4, 0][i]}
            : {...idleSpec(frame + i * 9, 0.2), nearArm: [14, 20], farArm: [14, 20]};
        return (
          <Actor
            key={i}
            style={GLAM[i]}
            x={x0 + (mess && (i === 1 || i === 2) ? (i === 1 ? 0.18 : -0.18) * smooth(clamp01((b - 1.5) / 0.6)) : 0)}
            z={z0}
            yaw={yaw}
            spec={spec}
            frame={frame + i * 9}
            look={tangled ? {...STARE, brows: -0.6, browLift: 0.2, mouth: 'flat', ...mouth(t, talking(t, T_ITCH, 1.3), 8)} : {...STARE, brows: mess ? 0.9 : -0.3, browLift: mess ? 0.9 : 0, mouth: 'flat', pupils: 0.7}}
          />
        );
      })}
    </Shot>
  );
};

// ---------------------------------------------------------------- I: the road: the conga leaves, he turns and blows a kiss
const ShotRoad: React.FC = () => {
  const frame = useCurrentFrame();
  const t = frame / DC_FPS + I0;
  const k = clamp01((t - I0) / (T_TURN - I0));
  const turned = t > T_TURN;
  const kiss = t > T_KISS && t < T_KISS + 0.6;
  const lead = (tt: number) => ({x: 0, z: lerp(-0.4, -1.6, clamp01((tt - I0) / (T_TURN - I0)))});
  return (
    <Shot cam={{position: v3(1.3, 1.5, 3.4), target: v3(0, 0.8, -3.2), fov: 48}} sky="#f0a46a" fog={[15, 70]} set={<Camp t={t} />}>
      <Actor
        style={ME(true)}
        x={0}
        z={lead(t).z}
        yaw={turned ? yawTo(0.35, 1) : yawTo(0, -1)}
        spec={turned ? {...idleSpec(frame, 0.2), lean: -4, nearArm: [150, 20], farArm: kiss ? [115, 150] : [70, 40]} : runAlong(lead, t, 0.2).spec}
        frame={frame}
        look={kiss ? {...SMUG, mouth: 'flat'} : {...SMUG, ...mouth(t, talking(t, T_BYE, 2.0), 12)}}
      />
      {CONGA_ORDER.map((i, n) => {
        const z = lead(t).z - 0.62 * (n + 1);
        const b = (t - I0) / BEAT;
        const kick = Math.floor(b) % 4 === 3 ? Math.sin((b % 1) * Math.PI) : 0;
        const w = turned ? {...idleSpec(frame + n * 7, 0.2), headTilt: 8 * Math.sin(b * Math.PI)} : runAlong((tt) => ({x: 0.05 * Math.sin(n), z: lead(tt).z - 0.62 * (n + 1)}), t, 0.2, n * 0.3).spec;
        return (
          <Actor
            key={i}
            style={GLAM[i]}
            x={0.05 * Math.sin(n)}
            z={z}
            yaw={yawTo(0, -1)}
            spec={{...w, near: {thigh: lerp(w.near.thigh, 50, kick), knee: lerp(w.near.knee, 8, kick)}, nearArm: [82, 8], farArm: [82, 8]}}
            frame={frame + n * 7}
            look={{...JOY, mouthOpen: 0.4}}
          />
        );
      })}
    </Shot>
  );
};

// ---------------------------------------------------------------- overlays
const PartBadge: React.FC = () => (
  <div style={{position: 'absolute', top: 150, right: 40, fontFamily: FONT, fontWeight: 900, fontSize: 44, letterSpacing: 2, color: '#1b1b1b', background: '#ffd23a', padding: '8px 22px', borderRadius: 14, boxShadow: '0 3px 10px rgba(0,0,0,.35)'}}>PART 5</div>
);
/** BOSS'S DIGNITY, carried over from Part 4: GONE, rebuilt in rehearsal, knocked down by each defector, GONE again. */
const dignityAt = (t: number): number | null => {
  if (t < A0) return 0; // the hook: all four have gone
  if (t < B0) return null; // GONE, where Part 4 left it
  if (t >= T_RULES + 0.9) return null;
  let d = lerp(0, 10, smooth(clamp01((t - B0 - 0.5) / 1.5)));
  d = lerp(d, 20, smooth(clamp01((t - C0) / 0.6)));
  d = lerp(d, 35, smooth(clamp01((t - T_POINT) / 0.5)));
  const drops: [number, number][] = [[MISS(2), 20], [MISS(0), 10], [MISS(1), 5], [MISS(3), 0]];
  for (const [at, to] of drops) d = lerp(d, to, smooth(clamp01((t - at) / 0.4)));
  return Math.round(d);
};
const Meter: React.FC<{t: number; day: string}> = ({t, day}) => {
  const d = dignityAt(t);
  return (
    <div style={{position: 'absolute', top: 150, left: 40, fontFamily: FONT, color: '#fff', textShadow: '0 2px 8px rgba(0,0,0,.6)'}}>
      <div style={{fontWeight: 700, fontSize: 30, letterSpacing: 1.5}}>BOSS'S DIGNITY</div>
      {d === null ? (
        <div style={{marginTop: 8, color: '#ff3b4f', fontWeight: 900, fontSize: 84, lineHeight: 1, letterSpacing: 2, WebkitTextStroke: '2px #fff', textShadow: '0 3px 10px rgba(0,0,0,.6)'}}>GONE</div>
      ) : (
        <div style={{fontWeight: 800, fontSize: 110, lineHeight: 1, color: d <= 20 ? '#ff8a8a' : '#fff'}}>{d}%</div>
      )}
      <div style={{marginTop: 10, color: '#ffd23a', fontWeight: 900, fontSize: 34, letterSpacing: 1.5, WebkitTextStroke: '1.5px #000', textShadow: '0 2px 8px rgba(0,0,0,.8)'}}>{day}</div>
    </div>
  );
};
const SUBS: [number, number, string][] = [
  [T_COMP, 3.4, 'He cannot say no...\nto a competition.'],
  [T_CANYOU, 2.3, 'Boss... can you dance?'],
  [T_ANY, 1.8, 'I can do... anything.'],
  [T_FIVE, 2.1, 'Five, six, seven, EIGHT!'],
  [T_ITCH, 1.4, '...It still itches.'],
  [T_DANCEOFF, 3.9, 'A dance-off? Babe.\nYou should NOT have.'],
  [T_BEAT, 1.4, 'Beat THAT.'],
  [T_GETHIM, 1.6, 'Get him! NOW!!'],
  [T_FEET, 2.0, 'Boss... my FEET.'],
  [T_SERVE, 2.0, 'And... SERVE!'],
  [T_LOST, 1.95, 'Boss... you lost.'],
  [T_RULES, 1.85, '...Rules are rules.'],
  [T_RHYTHM, 3.05, 'Sorry, boss.\nHe has... rhythm.'],
  [T_BACK, 1.1, '...Come back.'],
  [T_BYE, 2.15, 'Bye, boss! Practise!'],
];
const Subtitle: React.FC<{t: number}> = ({t}) => {
  const s = SUBS.find(([a, d]) => t >= a && t < a + d);
  return s ? (
    <div style={{position: 'absolute', bottom: 330, left: 30, right: 30, textAlign: 'center', whiteSpace: 'pre-line', fontFamily: FONT, fontWeight: 800, fontSize: 50, color: '#fff', WebkitTextStroke: '2px #000', textShadow: '0 3px 10px rgba(0,0,0,.8)'}}>{s[2]}</div>
  ) : null;
};

// ---------------------------------------------------------------- punchy edit (as Parts 2 to 4)
const PUNCH: [number, number, number, number, number][] = [
  [T_COMP + 2.0, 1.3, 1.35, 28, 42], // "...to a competition." on the poster
  [T_FIVE + 1.5, 0.6, 1.25, 30, 45], // "EIGHT!"
  [T_TANGLE, 1.9, 1.35, 78, 48], // fighter 4 tangled
  [T_DANCEOFF + 1.4, 1.4, 1.3, 75, 50], // "Babe."
  [T_BEAT, 1.2, 1.3, 28, 48], // "Beat THAT."
  [T_GETHIM + 0.7, 0.8, 1.2, 28, 48], // "NOW!!"
  [T_FEET, 1.9, 1.3, 30, 50], // "Boss... my FEET."
  [T_BIG - 0.05, 1.0, 1.12, 60, 50], // SERVE
  [T_POSTER, 1.0, 1.45, 47, 38], // "LOSER SURRENDERS"
  [T_RULES, 1.8, 1.3, 25, 46], // "...Rules are rules."
  [T_BACK, 1.1, 1.25, 50, 45], // "...Come back."
];
const SHAKE: [number, number, number][] = [[0, 0.3, 14], [T_DROP, 0.3, 12], [T_BIG, 0.3, 14], [T_RULES + 0.9, 0.35, 14]];
const WHIP = [A0, B0, C0, D0, E0, F0, T_POSTER, G0, H0, I0];
const FREEZE: [number, number][] = [
  [T_TANGLE + 0.1, 0.45], // fighter 4 in his boa
  [T_SWAY + 0.35, 0.45], // the boss's hip sway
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

/** Cameras for the square shots. */
const CAM_BOSS = {position: [-0.5, 1.6, 5.6] as [number, number, number], target: [-0.85, 1.1, 0.5] as [number, number, number], fov: 50};
const CAM_CONGA = {position: [0.1, 1.75, 8.6] as [number, number, number], target: [0.1, 1.0, 0.2] as [number, number, number], fov: 55};
const CAM_ALONE = {position: [-1.2, 1.55, 5.2] as [number, number, number], target: [-1.45, 1.1, 1.2] as [number, number, number], fov: 50};

export const GayCampDance: React.FC = () => {
  const frame = useCurrentFrame();
  const t = frame / DC_FPS;
  const fx = editFx(t);
  const fz = FREEZE.find(([a, d]) => t >= a && t < a + d);
  const card = t >= T_D12 && t < A0 ? 'Day 12' : t >= T_D13 && t < C0 ? 'Day 13' : null;
  let cap: [string, boolean][] | null = null;
  let day: string | null = null;
  if (t < T_D12) {
    cap = [['Part 5. Whose ', false], ['side', true], [' are they on?', false]];
    day = 'DAY 13';
  } else if (t >= A0 && t < B0) {
    cap = [['Day 12. ', false], ['The plan.', true]];
    day = 'DAY 12';
  } else if (t >= B0 && t < T_D13) {
    cap = [['Day 12. ', false], ['Rehearsal.', true]];
    day = 'DAY 12';
  } else if (t >= C0 && t < I0) {
    cap = [['Day 13. ', false], ['The dance-off.', true]];
    day = 'DAY 13';
  } else if (t >= I0) {
    cap = [['Part 6?', true]];
    day = 'DAY 13';
  }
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
            <Sequence from={0} durationInFrames={F(T_D12)}>
              <ShotSquare start={HOOK_T} />
            </Sequence>
            <Sequence from={F(A0)} durationInFrames={F(B0) - F(A0)}>
              <ShotPlan />
            </Sequence>
            <Sequence from={F(B0)} durationInFrames={F(T_D13) - F(B0)}>
              <ShotRehearsal />
            </Sequence>
            <Sequence from={F(C0)} durationInFrames={F(D0) - F(C0)}>
              <ShotSquare start={C0} />
            </Sequence>
            <Sequence from={F(D0)} durationInFrames={F(E0) - F(D0)}>
              <ShotSquare start={D0} />
            </Sequence>
            <Sequence from={F(E0)} durationInFrames={F(F0) - F(E0)}>
              <ShotSquare start={E0} />
            </Sequence>
            <Sequence from={F(F0)} durationInFrames={F(T_POSTER) - F(F0)}>
              <ShotSquare start={F0} />
            </Sequence>
            <Sequence from={F(T_POSTER)} durationInFrames={F(G0) - F(T_POSTER)}>
              <ShotSquare start={T_POSTER} cam={CAM_BOSS} />
            </Sequence>
            <Sequence from={F(G0)} durationInFrames={F(H0) - F(G0)}>
              <ShotSquare start={G0} cam={CAM_CONGA} />
            </Sequence>
            <Sequence from={F(H0)} durationInFrames={F(I0) - F(H0)}>
              <ShotSquare start={H0} cam={CAM_ALONE} hideMe hideSquad />
            </Sequence>
            <Sequence from={F(I0)}>
              <ShotRoad />
            </Sequence>
          </Freeze>
        </AbsoluteFill>
      )}
      {card ? <Card0 text={card} /> : null}
      <Grade frame={frame} />
      {t < 3.0 ? <TitleBanner t={t} /> : null}
      <PartBadge />
      {day && !card ? <Meter t={t} day={day} /> : null}
      {cap ? <Caption parts={cap} /> : null}
      <Subtitle t={t} />
      {/* score + sound */}
      <Audio src={staticFile('gaycamp6/music.wav')} volume={0.55} />
      {A('gaycamp6/serve_hook.mp3', 0.1, 1.3)}
      {A('ep4/crowd-roar.wav', 1.1, 0.35, {dur: 0.8})}
      {A('ep4/whack.wav', 0, 0.35)}
      {A('gaycamp/scratch.wav', T_D12 - 0.15, 0.5)}
      {A('gaycamp/wind.wav', T_D12, 0.5, {dur: 0.5})}
      {A('ep4/whack.wav', T_SLAP, 0.3)}
      {A('gaycamp6/comp.mp3', T_COMP, 1.5)}
      {A('gaycamp6/canyou.mp3', T_CANYOU, 1.4)}
      {A('gaycamp6/anything.mp3', T_ANY, 1.5)}
      {A('gaycamp6/five.mp3', T_FIVE, 1.5)}
      {A('gaycamp/scratch.wav', T_TANGLE + 0.1, 0.45)}
      {A('gaycamp6/itch.mp3', T_ITCH, 1.5)}
      {A('gaycamp/strut.wav', C0, 0.4, {dur: T_STOP - C0})}
      {A('gaycamp6/danceoff.mp3', T_DANCEOFF, 1.5)}
      {A('gaycamp6/beat.mp3', T_BEAT, 1.6)}
      {A('gaycamp6/gethim.mp3', T_GETHIM, 1.6)}
      {Array.from({length: 4}, (_, i) => A('ep4/whoosh.wav', CROSS[i] + WALK / 2 - 0.12, 0.45))}
      {A('gaycamp6/snap.wav', T_SNAP, 0.9)}
      {A('gaycamp6/feet.mp3', T_FEET, 1.5)}
      {A('gaycamp6/serve.mp3', T_SERVE, 0.9)}
      {A('ep4/crowd-roar.wav', T_BIG + 0.7, 0.3, {dur: 1.3})}
      {A('gaycamp6/lost.mp3', T_LOST, 1.5)}
      {A('gaycamp6/rules.mp3', T_RULES, 1.6)}
      {A('gaycamp6/rhythm.mp3', T_RHYTHM, 1.5)}
      {A('gaycamp6/comeback.mp3', T_BACK, 1.7)}
      {A('gaycamp6/bye.mp3', T_BYE, 1.5)}
      {A('gaycamp/kiss.wav', T_KISS, 0.5)}
      {A('ep4/twinkle.wav', T_KISS + 0.2, 0.5)}
      {/* whooshes on the cuts */}
      {[A0, B0, C0, D0, E0, F0, G0, H0, I0].map((c) => A('ep4/whoosh.wav', c - 0.08, 0.3))}
    </AbsoluteFill>
  );
};
