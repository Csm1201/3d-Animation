/**
 * "What if a really gay guy spawned in the Taliban? PART 3": the trap.
 * Script: docs/scripts/what-if-gay-guy-spawned-in-taliban-part-3-script.md
 * The boss works out he can't walk past bad style, dresses terribly and sits in the square as bait with the fighters
 * hidden in barrels. He resists three times, caves, makes the boss over in seconds, mists the fighters and is gone.
 * No religion; rifles slung or held low, never aimed at him (none at all in the square); he's never hurt; he wins.
 */
import React from 'react';
import {canvasTex, once} from '../../character3d/common';
import {AbsoluteFill, Audio, Freeze, Sequence, getInputProps, staticFile, useCurrentFrame} from 'remotion';
import {IcosahedronGeometry, MeshBasicMaterial, MeshStandardMaterial} from 'three';
import {BodySpec, idleSpec} from '../../core/sportPoses';
import {Cam} from '../../character3d/stage';
import {Style} from '../../character3d/Worker3D';
import {Actor, armsUp, runAlong} from './Episode2';
import {handLocal} from './Episode4';
import {FONT} from './Overlays';
import {Camp, Caption, Grade, HIM, JOY, MEN, Palm, SITTING, SMUG, STARE, boxG, clamp01, cylG, faceAt, flat, glowM, keep, lerp, planeG, smooth, v3} from './GayCampExample';
import {BOSS, BOSS_SCALE, Card0, SHOUT, Shot, Spark, mouth, talking, yawTo} from './GayCampPart2';
import {BH, Post, Village, barrelInnerG, barrelOuterG, barrelRimG, brad, holdLow, hoopG, hoopM, lidG, lidM, woodInM, woodM} from './GayCampManhunt';

export const TR_FPS = 30;
const F = (s: number) => Math.round(s * TR_FPS);
export const TR_FRAMES = F(47.0);

// ---------------------------------------------------------------- timeline (s)
const T_D7 = 1.5; // "Day 7" card
const A0 = 1.9; // the plan: camp, the WANTED poster
const T_TAP = 2.0; // the boss taps the boa on the poster
const T_RES = 2.5; // boss: "He cannot resist... bad style." (2.93)
const T_GIVE = 5.6; // boss: "So. We give him bad style." (2.43)
const A1 = 8.2; // reverse: the fighters
const T_YESQ = 8.35; // fighters: "...Yes, boss?" (1.96)
const B0 = 10.5; // the reveal
const T_POSE = 11.05; // he plants his hands on his hips (freeze)
const T_TERR = 11.6; // fighter: "Boss... you look terrible." (2.35)
const T_GOOD = 14.1; // boss (proud): "Good." (1.07)
const T_D8 = 15.4;
const C0 = 15.8; // the trap: the square, wide
const T_PEEK = 16.9;
const T_WEED = 17.8;
const D0 = 19.6; // he resists: behind the palm with binoculars
const T_TRAP = 19.9; // him: "No. It's a trap. Don't do it." (3.0)
const D1 = 23.0; // insert: the boss scratches his beard
const D2 = 23.85; // him again
const T_BREA = 24.0; // him: "Breathe. Just... breathe." (3.24)
const D3 = 27.3; // insert: the boss holds up a 'No.1 FEMINIST' sign and does the 'clock it' point
const D4 = 28.1; // him: the twitch (freeze)
const T_PACK = 28.3; // him: "...Number one FEMINIST?! YAAS, QUEEN!" (3.58)
const E0 = 31.4; // he caves: the sprint
const T_SIT = 32.1; // him: "Oh honey, NO. Sit DOWN." (2.85)
const T_SPIN = 34.6; // the boss spins once on the crate (the hook opens mid-spin)
const T_FIXED = 35.0; // the makeover lands, just as the lids blast
const T_NOW = 35.05; // lids blast, fighters burst up: "NOW!" (1.07)
const T_SPRAY = 35.6; // the spray: pink mist
const T_GONE = 36.25;
const T_CLEAR = 37.4;
const T_SOFT = 37.7; // fighter (touching his beard): "...Soft." (1.23)
const G0 = 39.3; // the ending: the boss and his mirror
const T_FIND = 39.9; // boss, angry: "FIND HIM. NOW!" (1.88)
const H0 = 43.0; // the barrel rolling away
const T_BYE = 43.3; // from inside the barrel: "Mwah! Same time next week, boys!" (2.59)
const HOOK_T = T_NOW - 0.45; // the hook plays the makeover from here: mid-motion on frame 0, lids blast at 0.45 s

// ---------------------------------------------------------------- cast
/** Him: back in his own look: pink shades, pink boa, the cream robe with the pink trim. */
const ME: Style = {...HIM(true), kit: {...HIM(true).kit!, shirt: '#f3ede2', trim: '#ff4fa8'}, hat: {kind: 'turban', color: '#1a1a1c', band: '#ff4fa8'}};
/** The trap outfit: purple floral robe, orange sleeves and trim, white socks with sandals the frizzy beard he trimmed himself. */
const TRAP: Style = BOSS('frizz', {
  kit: {shirt: '#7b2fa0', shorts: '#7b2fa0', socks: '#ffffff', trim: '#ff7a1a', longSleeves: true, trousers: false, robe: true, pattern: 'floral'},
  hat: {kind: 'turban', color: '#9ee34a', band: '#ff7a1a'},
});
/** After the makeover: his proper black-and-gold, with a salon-fresh beard. */
const FIXED: Style = BOSS('glam');
const GROOMED = (i: number): Style => ({...MEN[i].st, beardGlam: true});

// ---------------------------------------------------------------- props
const Binoculars: React.FC = () => (
  <group>
    {[-0.04, 0.04].map((z) => (
      <mesh key={z} geometry={cylG(0.028, 0.032, 0.1, 10)} material={flat('#1e1e22', 0.4, 0.4)} position={[0, 0, z]} rotation={[0, 0, Math.PI / 2]} />
    ))}
    <mesh geometry={boxG(0.04, 0.025, 0.05)} material={flat('#2a2a2e', 0.4, 0.4)} />
  </group>
);
const Comb: React.FC = () => <mesh geometry={boxG(0.14, 0.035, 0.012)} material={flat('#ff4fa8', 0.4)} rotation={[0, 0, 0.6]} />;
const Brush: React.FC = () => (
  <group rotation={[0, 0, -0.6]}>
    <mesh geometry={boxG(0.1, 0.02, 0.02)} material={flat('#d4a63a', 0.4, 0.3)} />
    <mesh geometry={boxG(0.07, 0.035, 0.045)} material={flat('#3a2418', 0.8)} position={[0.08, 0, 0]} />
  </group>
);
const SprayBottle: React.FC = () => (
  <group>
    <mesh geometry={cylG(0.03, 0.03, 0.11, 10)} material={flat('#ffb3dc', 0.3)} />
    <mesh geometry={boxG(0.035, 0.03, 0.025)} material={flat('#ffffff', 0.4)} position={[0.01, 0.07, 0]} />
  </group>
);
/** The final straw: a hand-made "No.1 FEMINIST" sign, held up high. Faces +x (the actor's front). */
const signMat = () =>
  new MeshStandardMaterial({
    roughness: 0.7,
    map: once('feministSign', () =>
      canvasTex(640, 440, (g) => {
        g.fillStyle = '#fff7fb';
        g.fillRect(0, 0, 640, 440);
        g.strokeStyle = '#ff2fa0';
        g.lineWidth = 26;
        g.strokeRect(13, 13, 614, 414);
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillStyle = '#ff2fa0';
        g.font = '900 150px "Arial Black", Arial, sans-serif';
        g.fillText('No.1', 320, 150);
        g.fillStyle = '#7b2fa0';
        g.font = '900 104px "Arial Black", Arial, sans-serif';
        g.fillText('FEMINIST', 320, 310);
      }),
    ),
  });
let SIGN_MAT: MeshStandardMaterial | null = null;
const Sign: React.FC = () => {
  SIGN_MAT = SIGN_MAT ?? signMat();
  return (
    <group>
      <mesh geometry={boxG(0.025, 0.42, 0.025)} material={flat('#c89a5a', 0.8)} position={[0, -0.12, 0]} />
      <mesh geometry={boxG(0.02, 0.4, 0.58)} material={flat('#fff7fb', 0.7)} position={[0, 0.2, 0]} castShadow />
      <mesh geometry={planeG} material={SIGN_MAT} position={[0.012, 0.2, 0]} rotation={[0, Math.PI / 2, 0]} scale={[0.56, 0.385, 1]} />
    </group>
  );
};
/** The "clock it" point: one long finger out of the fist. */
const Finger: React.FC = () => <mesh geometry={boxG(0.15, 0.035, 0.035)} material={flat('#c98a5e', 0.6)} position={[0.08, 0, 0]} />;
const Mirror: React.FC = () => (
  <group rotation={[0, 0, 0.2]}>
    <mesh geometry={boxG(0.025, 0.12, 0.025)} material={flat('#d4a63a', 0.4, 0.5)} position={[0, 0.02, 0]} />
    <mesh geometry={cylG(0.075, 0.075, 0.02, 20)} material={flat('#d4a63a', 0.4, 0.5)} position={[0, 0.15, 0]} rotation={[0, 0, Math.PI / 2]} />
    <mesh geometry={cylG(0.065, 0.065, 0.024, 20)} material={glowM('#dfeaf4', 0.6)} position={[0, 0.15, 0]} rotation={[0, 0, Math.PI / 2]} />
  </group>
);
/** A wooden barrel at (x, z). lid: 0 closed → 1 blown off and gone; peek lifts it a little. */
export const TrapBarrel: React.FC<{x: number; z: number; lid?: number; peek?: number; spin?: number}> = ({x, z, lid = 0, peek = 0, spin = 0}) => (
  <group position={[x, 0, z]}>
    <mesh geometry={barrelOuterG} material={woodM} castShadow receiveShadow />
    <mesh geometry={barrelInnerG} material={woodInM} receiveShadow />
    <mesh geometry={cylG(brad(0.04) - 0.03, brad(0.04) - 0.03, 0.02, 24)} material={hoopM} position={[0, 0.05, 0]} />
    <mesh geometry={barrelRimG} material={lidM} position={[0, BH, 0]} rotation={[Math.PI / 2, 0, 0]} />
    {[0.1, 0.3, BH - 0.3, BH - 0.1].map((y) => (
      <mesh key={y} geometry={hoopG(y)} material={hoopM} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow />
    ))}
    {lid < 1 ? (
      <group position={[lid * 0.6 * Math.cos(spin), BH + 0.02 + peek * 0.14 + lid * 2.6 - lid * lid * 1.2, lid * 0.6 * Math.sin(spin)]} rotation={[lid * 5 + peek * 0.25, 0, lid * 3]}>
        <mesh geometry={lidG} material={lidM} castShadow />
        <mesh geometry={boxG(0.06, 0.03, 0.5)} material={hoopM} position={[0, 0.035, 0]} />
      </group>
    ) : null}
  </group>
);
const Crate: React.FC<{x: number; z: number}> = ({x, z}) => <mesh geometry={boxG(0.5, 0.42, 0.45)} material={flat('#8a6a44')} position={[x, 0.21, z]} castShadow receiveShadow />;
const Tumbleweed: React.FC<{t: number}> = ({t}) => {
  const k = clamp01((t - T_WEED) / 1.8);
  if (k <= 0 || k >= 1) return null;
  const x = lerp(-4, 4, k);
  return (
    <group position={[x, 0.22 + 0.08 * Math.abs(Math.sin(k * 14)), 1.2]} rotation={[0, 0, -x * 2.2]}>
      <mesh geometry={keep('weed', () => new IcosahedronGeometry(0.22, 1))} material={flat('#9a7a46', 0.95)} />
      <mesh geometry={keep('weed2', () => new IcosahedronGeometry(0.17, 0))} material={flat('#7a5c34', 0.95)} rotation={[0.7, 0.3, 0]} />
    </group>
  );
};
/** The pink mist from his spray bottle (3D puffs; the full-frame haze is an overlay). */
const Mist: React.FC<{t: number}> = ({t}) => {
  const k = clamp01((t - T_SPRAY) / 1.6);
  if (k <= 0 || k >= 1) return null;
  const a = Math.min(1, k * 4) * (1 - smooth(clamp01((k - 0.55) / 0.45)));
  return (
    <group position={[0.2, 0.9, -0.4]}>
      {Array.from({length: 9}, (_, i) => {
        const ang = i * 2.1;
        const r = 0.4 + 1.6 * smooth(Math.min(1, k * 2.2)) * (0.6 + 0.4 * ((i * 37) % 10) / 10);
        return (
          <mesh key={i} geometry={keep('mistBall', () => new IcosahedronGeometry(1, 1))} position={[Math.cos(ang) * r, Math.sin(i * 1.3) * 0.4, Math.sin(ang) * r * 0.6]} scale={0.5 + 0.9 * smooth(Math.min(1, k * 2))}>
            <meshBasicMaterial color={i % 2 ? '#ffb3dc' : '#ffc9e6'} transparent opacity={0.55 * a} depthWrite={false} />
          </mesh>
        );
      })}
      {Array.from({length: 22}, (_, i) => {
        const ang = i * 2.4;
        const r = 0.3 + 2.2 * smooth(Math.min(1, k * 1.5)) * (0.5 + 0.5 * ((i * 53) % 10) / 10);
        return <Spark key={'s' + i} p={[Math.cos(ang) * r, 0.3 + Math.sin(i * 1.7) * 0.8, Math.sin(ang) * r * 0.6]} s={0.02 * a} c={['#ffffff', '#ff6ec7', '#ffd23a'][i % 3]} />;
      })}
    </group>
  );
};

const groundOcc = keep('groundOcc', () => new MeshBasicMaterial({colorWrite: false}));
// ---------------------------------------------------------------- the square: boss on a crate, four barrels around him
const BOSS_AT = {x: 0, z: 0};
const BARRELS = [
  {x: -1.35, z: -0.35, man: 0},
  {x: 1.35, z: -0.45, man: 1},
  {x: -0.85, z: -1.55, man: 2},
  {x: 0.95, z: -1.6, man: 3},
];
const HIDE = {x: -3.6, z: 2.3}; // where he hides behind a palm
const STAND = {x: 0.6, z: 0.35}; // where he grooms the boss

// ---------------------------------------------------------------- A: Day 7, the plan
const ShotPlan: React.FC = () => {
  const frame = useCurrentFrame();
  const t = frame / TR_FPS + A0;
  const tap = t > T_TAP && t < T_RES + 0.4;
  const rev = t >= A1;
  const cam: Cam = rev
    ? {position: v3(0.15, 1.6, 5.6), target: v3(0.05, 1.05, 0.2), fov: 52}
    : {position: v3(lerp(0.5, 0.3, smooth(clamp01((t - A0) / 4))), 1.6, lerp(6.6, 5.9, smooth(clamp01((t - A0) / 4)))), target: v3(-0.05, 1.05, -0.4), fov: 50};
  const POS = [[-0.95, -0.15], [1.05, -0.1], [-0.6, 0.8], [0.8, 0.9]];
  const bossTalk = talking(t, T_RES, 2.9) || talking(t, T_GIVE, 2.4);
  return (
    <Shot cam={cam} sky="#f0b47a" fog={[20, 90]} set={<Camp t={t} />}>
      <Post x={-0.55} z={-0.9} poster />
      <Actor
        scale={BOSS_SCALE}
        style={BOSS('frizz')}
        x={0.3}
        z={-0.4}
        yaw={tap ? yawTo(-0.8, -0.5) : yawTo(0, 1)}
        spec={{...idleSpec(frame, 0.2), lean: -4, nearArm: tap ? [95, 10] : bossTalk ? [55 + 15 * Math.sin(t * 6), 50] : [26, 58], farArm: [22, 40]}}
        frame={frame}
        look={{...STARE, brows: -0.9, browLift: -0.3, mouth: 'flat', pupils: 0.7, ...mouth(t, bossTalk, 9)}}
      />
      {MEN.map((m, i) => {
        const [x0, z0] = POS[i];
        const glance = t > T_YESQ - 0.15 && t < T_YESQ + 1.9;
        return (
          <Actor
            key={i}
            style={m.st}
            x={x0}
            z={z0}
            yaw={glance ? yawTo(-x0 * 0.4, 1) : yawTo(0.3 - x0, -0.4 - z0)}
            spec={{...idleSpec(frame + i * 9, 0.2), lean: 3, headTilt: glance ? 8 : 0, nearArm: [26, 58], farArm: [48, 34]}}
            frame={frame + i * 9}
            look={{...STARE, brows: glance ? 0.8 : -0.4, browLift: glance ? 0.8 : -0.1, mouth: talking(t, T_YESQ, 1.4) ? 'open' : 'flat', mouthOpen: 0.3, pupils: 0.7}}
          >
            {holdLow}
          </Actor>
        );
      })}
    </Shot>
  );
};

// ---------------------------------------------------------------- B: the reveal
const ShotReveal: React.FC = () => {
  const frame = useCurrentFrame();
  const t = frame / TR_FPS + B0;
  const walk = clamp01((t - B0) / 0.55);
  const bx = lerp(2.6, 0.35, smooth(walk));
  const posed = t > T_POSE;
  const cam: Cam = {position: v3(-0.55, 1.6, 7.0), target: v3(-0.5, 1.0, 0), fov: 50};
  const FIGHTERS = [[-0.95, 0.35], [-1.25, -0.45], [-0.6, -0.95]];
  return (
    <Shot cam={cam} sky="#f0b47a" fog={[20, 90]} set={<Camp t={t} />}>
      <Actor
        scale={BOSS_SCALE}
        style={TRAP}
        x={bx}
        z={0}
        yaw={walk < 1 ? Math.PI : yawTo(-0.2, 1)}
        spec={walk < 1 ? runAlong((tt) => ({x: lerp(2.6, 0.35, smooth(clamp01((tt - B0) / 0.55))), z: 0}), t, 0.25).spec : {...idleSpec(frame, 0.2), lean: -7, headTilt: -6, nearArm: posed ? [-25, 115] : [26, 58], farArm: posed ? [-25, 115] : [22, 40]}}
        frame={frame}
        look={talking(t, T_GOOD, 1.0) ? {...SMUG, ...mouth(t, true, 9)} : {...SMUG, brows: 0.2}}
      />
      {FIGHTERS.map(([x, z], k) => (
        <Actor
          key={k}
          style={MEN[k].st}
          x={x}
          z={z}
          yaw={yawTo(bx - x, -z)}
          spec={{...idleSpec(frame + k * 7, 0.2), lean: posed ? -6 : 2, nearArm: [26, 58], farArm: [48, 34]}}
          frame={frame + k * 7}
          look={posed ? {...STARE, brows: 1, browLift: 1, mouth: 'open', mouthOpen: k === 0 && talking(t, T_TERR, 2.3) ? 0.2 + 0.3 * Math.abs(Math.sin(t * 11)) : 0.45, pupils: 0.5} : {...STARE, mouth: 'flat'}}
        >
          {holdLow}
        </Actor>
      ))}
    </Shot>
  );
};

// ---------------------------------------------------------------- the square (trap, inserts, makeover, escape)
const Square: React.FC<{t: number; frame: number; cam: Cam; showHim: boolean; children?: React.ReactNode}> = ({t, frame, cam, showHim, children}) => {
  const now = clamp01((t - T_NOW) / 0.3);
  const rise = smooth(now);
  const spin = smooth(clamp01((t - T_SPIN) / 0.45));
  const fixed = t > T_FIXED;
  const groomed = t > T_GONE;
  const grooming = t > T_SIT - 0.1 && t < T_NOW + 0.3;
  const buckling = t > D3 && t < D4 + 0.2;
  const signOn = t > D3 + 0.1 && !fixed;
  const raise = smooth(clamp01((t - D3) / 0.3));
  const scratching = t > D1 && t < D2;
  const peekK = Math.sin(Math.PI * clamp01((t - T_PEEK) / 0.9));
  // him: sprinting from the palm, grooming, spraying, gone
  const run = clamp01((t - E0) / 0.7);
  const hx = lerp(HIDE.x, STAND.x, smooth(run));
  const hz = lerp(HIDE.z, STAND.z, smooth(run));
  const spraying = t > T_SPRAY - 0.15;
  const bossMirror = t > T_CLEAR - 0.3;
  const bossTalk = talking(t, T_FIND, 1.7);
  const lookMirror = t > T_CLEAR && t < T_FIND - 0.25 ? 1 : 0;
  const furious = t > T_FIND - 0.25;
  const himSpec: BodySpec =
    run < 1
      ? runAlong((tt) => {
          const r = smooth(clamp01((tt - E0) / 0.7));
          return {x: lerp(HIDE.x, STAND.x, r), z: lerp(HIDE.z, STAND.z, r)};
        }, t, 0.9).spec
      : spraying
        ? {...idleSpec(frame, 0.3), lean: 6, nearArm: [95, 5], farArm: [30, 50]}
        : {...idleSpec(frame, 0.3), lean: 8, nearArm: [95 + 25 * Math.sin(t * 23), 70 + 35 * Math.sin(t * 29)], farArm: [85 + 25 * Math.sin(t * 19 + 1), 75 + 30 * Math.sin(t * 27)]};
  return (
    <Shot cam={cam} sky="#a9cbe6" fog={[25, 110]} set={<Village t={t} />}>
      {/* invisible ground: hides anything below it (legs inside the barrels) */}
      <mesh geometry={planeG} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, 0]} scale={[60, 60, 1]} material={groundOcc} renderOrder={-1} />
      <Crate x={BOSS_AT.x} z={BOSS_AT.z} />
      <Tumbleweed t={t} />
      {BARRELS.map((b, i) => {
        const peek = i === 1 ? peekK : 0;
        return (
          <group key={i}>
            <TrapBarrel x={b.x} z={b.z} lid={now > 0 ? clamp01((t - T_NOW) / 1.1) : 0} peek={peek} spin={i * 1.7} />
            {now > 0 || peek > 0.05 ? (
              <Actor
                style={groomed ? GROOMED(b.man) : MEN[b.man].st}
                x={b.x}
                z={b.z}
                y={now > 0 ? lerp(-0.95, -0.22, rise) : lerp(-0.95, -0.68, peek)}
                shadow={false}
                yaw={groomed && t > T_CLEAR ? (i === 0 ? yawTo(0.5, 1) : yawTo(i % 2 ? -1 : 1, 0.3)) : yawTo(BOSS_AT.x - b.x + 0.4, BOSS_AT.z - b.z + 0.4)}
                spec={now > 0 && !groomed ? armsUp({...idleSpec(frame + i * 5, 0.2), lean: 6, nearArm: [40, 40], farArm: [40, 40]}, t, rise, 0.6) : i === 0 && talking(t, T_SOFT - 0.2, 1.6) ? {...idleSpec(frame, 0.2), nearArm: [125, 150], farArm: [18, 135]} : {...idleSpec(frame + i * 5, 0.2), nearArm: [18, 135], farArm: [18, 135]}}
                frame={frame + i * 5}
                look={groomed ? {...STARE, brows: 1, browLift: 1, mouth: i === 0 && talking(t, T_SOFT, 1.2) ? 'open' : 'flat', mouthOpen: 0.25, pupils: 0.55} : now > 0 ? {...SHOUT, mouthOpen: talking(t, T_NOW, 0.9) ? 0.7 : 0.4} : {...STARE, brows: -0.8, mouth: 'flat', pupils: 0.85}}
              />
            ) : null}
          </group>
        );
      })}
      {/* the boss on his crate */}
      <group position={[BOSS_AT.x, 0, BOSS_AT.z]} rotation={[0, spin * Math.PI * 2, 0]}>
        <Actor
          scale={BOSS_SCALE}
          style={fixed ? FIXED : TRAP}
          x={0}
          z={0}
          y={0.02}
          yaw={bossMirror ? yawTo(0.35, 1) : signOn && t < T_SIT ? yawTo(0.75, 1) : yawTo(0, 1)}
          spec={
            buckling
              ? {...SITTING, lean: 2, headTilt: -6, nearArm: [lerp(60, 125, raise), lerp(120, 25, raise)], farArm: [lerp(60, 85, raise) + 6 * Math.sin(t * 14), lerp(120, 8, raise)]}
              : scratching
                ? {...SITTING, lean: 2, headTilt: -8, nearArm: [115 + 10 * Math.sin(t * 22), 150], farArm: [60, 120]}
                : bossMirror
                  ? furious
                    ? {...SITTING, lean: 9, headTilt: -4, nearArm: [75, 25], farArm: [92 + (bossTalk ? 12 * Math.sin(t * 16) : 0), 6]}
                    : {...SITTING, lean: 2, headTilt: lookMirror ? 10 : -2, nearArm: [75, 25], farArm: [40, 60]}
                  : t > T_NOW - 0.2 && t < T_CLEAR
                    ? {...SITTING, lean: -6, nearArm: [40, 50], farArm: [40, 50]}
                    : signOn
                      ? {...SITTING, lean: 0, nearArm: [125, 25], farArm: [85 + 6 * Math.sin(t * 14), 8]}
                      : {...SITTING, lean: 0, nearArm: [60, 120], farArm: [60, 120]}
          }
          frame={frame}
          look={
            bossMirror
              ? furious
                ? {...STARE, yaw: 0, brows: -1, browLift: -0.6, mouth: 'flat', pupils: 0.6, ...mouth(t, bossTalk, 10)}
                : {...STARE, yaw: lookMirror ? 25 : 0, brows: lookMirror ? 0.5 : -0.6, browLift: lookMirror ? 0.6 : -0.2, mouth: 'flat', pupils: 0.7, ...mouth(t, bossTalk, 8)}
              : grooming
                ? {...STARE, brows: 1, browLift: 1, mouth: 'open', mouthOpen: 0.4, pupils: 0.5}
                : {...STARE, brows: -0.8, browLift: -0.3, mouth: 'flat', pupils: 0.75}
          }
        >
          {(pose) => (
            <>
              {bossMirror ? <group position={faceAt(pose, -0.4, 2.1, 1.9)} rotation={[0, -0.9, 0]}><Mirror /></group> : null}
              {signOn ? <group position={handLocal(pose, false)} scale={1.25 + 0.3 * Math.max(0, 1 - (t - D3 - 0.1) / 0.25)}><Sign /></group> : null}
              {signOn && t < T_NOW - 0.2 ? <group position={handLocal(pose, true)}><Finger /></group> : null}
            </>
          )}
        </Actor>
      </group>
      {/* makeover sparkle */}
      {t > T_FIXED && t < T_FIXED + 0.6 ? Array.from({length: 10}, (_, k) => <Spark key={k} p={[0.15 * Math.cos(k * 2.4) * (1 + 4 * (t - T_FIXED)), 1.45 + 0.25 * Math.sin(k * 1.7), 0.2 + 0.15 * Math.sin(k * 2.4) * (1 + 4 * (t - T_FIXED))]} s={0.018 * (1 - (t - T_FIXED) / 0.6)} c={['#ffffff', '#ffd23a', '#ff6ec7'][k % 3]} />) : null}
      {/* him */}
      {showHim && t > E0 && t < T_GONE ? (
        <Actor
          style={ME}
          x={hx}
          z={hz}
          yaw={run < 1 ? yawTo(STAND.x - HIDE.x, STAND.z - HIDE.z) : spraying ? yawTo(-0.3, -1) : yawTo(BOSS_AT.x - STAND.x, BOSS_AT.z - STAND.z)}
          spec={himSpec}
          frame={frame}
          look={talking(t, T_SIT, 2.8) ? {...JOY, mouthOpen: 0.3 + 0.35 * Math.abs(Math.sin(t * 13))} : {...SMUG}}
        >
          {(pose) =>
            run >= 1 ? (
              <group>
                <group position={handLocal(pose, false)}>{spraying ? <SprayBottle /> : <Comb />}</group>
                {!spraying ? <group position={handLocal(pose, true)}><Brush /></group> : null}
              </group>
            ) : null
          }
        </Actor>
      ) : null}
      <Mist t={t} />
      {children}
    </Shot>
  );
};

/** Day 8 wide: the trap. */
const ShotTrap: React.FC = () => {
  const frame = useCurrentFrame();
  const t = frame / TR_FPS + C0;
  const push = smooth(clamp01((t - C0) / 3.8));
  return <Square t={t} frame={frame} showHim={false} cam={{position: v3(0, lerp(2.1, 1.85, push), lerp(7.4, 6.5, push)), target: v3(0, 0.75, -0.5), fov: 52}} />;
};

/** Him behind the palm, and the two inserts on the boss. */
const ShotResist: React.FC = () => {
  const frame = useCurrentFrame();
  const t = frame / TR_FPS + D0;
  if (t >= D1 && t < D2) {
    return <Square t={t} frame={frame} showHim={false} cam={{position: v3(0.6, 1.35, 3.6), target: v3(0, 1.0, 0), fov: 48}} />;
  }
  if (t >= D3 && t < D4) {
    return <Square t={t} frame={frame} showHim={false} cam={{position: v3(0.9, 1.7, 3.9), target: v3(0.0, 1.38, 0), fov: 50}} />;
  }
  const beat = t < D1 ? 0 : t < D3 ? 1 : 2;
  const bino = beat === 0 ? t < T_TRAP + 0.5 : beat === 1 ? false : t < D4 + 0.25;
  const explode = beat === 2 && t > T_PACK;
  const yawBoss = yawTo(BOSS_AT.x - HIDE.x, BOSS_AT.z - HIDE.z);
  const spec: BodySpec = bino
    ? {...idleSpec(frame, 0.2), lean: 6, headTilt: beat === 2 ? 6 * Math.sin(t * 40) : 0, nearArm: [75, 115], farArm: [75, 115]}
    : beat === 0
      ? {...idleSpec(frame, 0.2), lean: 4, nearArm: [80, 30], farArm: [40, 60]}
      : beat === 1
        ? {...idleSpec(frame, 0.3), lean: -3, headTilt: -10, nearArm: [45, 110], farArm: [40, 105]}
        : armsUp({...idleSpec(frame, 0.3), lean: -6, nearArm: [40, 40], farArm: [40, 40]}, t, explode ? 1 : 0, 1);
  const look = bino
    ? {...STARE, brows: -0.4, mouth: 'flat' as const, pupils: 0.8}
    : beat === 0
      ? {...STARE, brows: 0.9, browLift: 0.9, mouth: 'flat' as const, pupils: 0.8, ...mouth(t, talking(t, T_TRAP, 2.9), 11)}
      : beat === 1
        ? {...STARE, eyesClosed: Math.sin(t * 1.3) > -0.2, brows: 0.6, browLift: 0.6, mouth: 'flat' as const, ...mouth(t, talking(t, T_BREA, 3.2), 8)}
        : {...JOY, mouthOpen: talking(t, T_PACK, 3.5) ? 0.4 + 0.35 * Math.abs(Math.sin(t * 13)) : 0.5};
  const cam: Cam = {position: v3(HIDE.x + 3.4, 1.7, HIDE.z + 0.35), target: v3(HIDE.x, 1.4, HIDE.z), fov: 50};
  return (
    <Square t={t} frame={frame} showHim={false} cam={cam}>
      <Palm x={HIDE.x + 0.45} z={HIDE.z - 0.45} s={0.75} t={t} i={2} />
      <Actor style={ME} x={HIDE.x} z={HIDE.z} yaw={explode ? yawTo(0.6, 1) : yawBoss} spec={spec} frame={frame} look={look}>
        {(pose) => (bino ? <group position={faceAt(pose, 0.05, 1.45, 0)}><Binoculars /></group> : null)}
      </Actor>
    </Square>
  );
};

/** He caves: the sprint, the makeover, the lids, the mist, the groomed fighters. */
const ShotCave: React.FC<{from?: number}> = ({from}) => {
  const frame = useCurrentFrame();
  const t = frame / TR_FPS + (from ?? E0);
  const cam: Cam =
    t < T_SIT
      ? {position: v3(-0.45, 1.7, 5.2), target: v3(-0.3, 0.95, 0.4), fov: 58}
      : t < T_CLEAR
        ? {position: v3(0.5, 1.65, 5.2), target: v3(0.05, 0.95, -0.4), fov: 52}
        : {position: v3(-1.0, 1.75, 4.0), target: v3(-1.05, 0.9, -0.8), fov: 52};
  return <Square t={t} frame={frame} showHim cam={cam} />;
};

/** The ending, part 1: the boss and his mirror. */
const ShotMirror: React.FC = () => {
  const frame = useCurrentFrame();
  const t = frame / TR_FPS + G0;
  return <Square t={t} frame={frame} showHim={false} cam={{position: v3(0.4, 1.5, 3.6), target: v3(0.0, 1.0, 0), fov: 50}} />;
};

/** The ending, part 2: a lone barrel rolling away down the road, a pink boa trailing out of it. */
const ShotRoll: React.FC = () => {
  const frame = useCurrentFrame();
  const t = frame / TR_FPS + H0;
  const d = (t - H0) * 2.4;
  const R = brad(BH / 2);
  return (
    <Shot cam={{position: v3(1.6, 1.35, 3.2), target: v3(0, 0.5, -5), fov: 46}} sky="#f0a46a" fog={[15, 70]} set={<Camp t={t} />}>
      <group position={[0, R, -d]} rotation={[-d / R, 0, 0]}>
        <group rotation={[0, 0, Math.PI / 2]} position={[BH / 2, 0, 0]}>
          <TrapBarrel x={0} z={0} lid={1} />
        </group>
      </group>
      {/* the boa trailing out of the open end, which stays on the camera's side as it rolls */}
      {Array.from({length: 6}, (_, k) => (
        <mesh key={k} geometry={keep('boaBall', () => new IcosahedronGeometry(0.045, 0))} material={flat('#ff6ec7', 0.9)} position={[0.52 + k * 0.07, R + 0.25 * Math.sin(-d / R + k * 0.35) - k * 0.03, -d + 0.25 * Math.cos(-d / R + k * 0.35)]} />
      ))}
    </Shot>
  );
};

// ---------------------------------------------------------------- overlays
const Counter4: React.FC<{n: number | null; day: string; caved?: boolean}> = ({n, day, caved}) => (
  <div style={{position: 'absolute', top: 150, left: 40, fontFamily: FONT, color: '#fff', textShadow: '0 2px 8px rgba(0,0,0,.5)'}}>
    <div style={{fontWeight: 700, fontSize: 30, letterSpacing: 1.5}}>TIMES HE RESISTED</div>
    {caved ? (
      <div style={{marginTop: 8, color: '#ff3b4f', fontWeight: 900, fontSize: 84, lineHeight: 1, letterSpacing: 2, WebkitTextStroke: '2px #fff', textShadow: '0 3px 10px rgba(0,0,0,.6)'}}>CAVED</div>
    ) : (
      <div style={{fontWeight: 800, fontSize: 110, lineHeight: 1}}>{n}</div>
    )}
    <div>
      <div style={{marginTop: 10, color: '#ffd23a', fontWeight: 900, fontSize: 34, letterSpacing: 1.5, WebkitTextStroke: '1.5px #000', textShadow: '0 2px 8px rgba(0,0,0,.8)'}}>{day}</div>
    </div>
  </div>
);
/** The video's title across the top, at the start only: on for the first 2.6 s, gone by 3.0 s. */
const TITLE_OUT = 2.6;
export const TitleBanner: React.FC<{t?: number}> = ({t = 0}) => (
  <div style={{opacity: 1 - clamp01((t - TITLE_OUT) / 0.4), position: 'absolute', top: 26, left: 40, right: 40, textAlign: 'center', fontFamily: FONT, fontWeight: 900, fontSize: 42, lineHeight: 1.15, color: '#fff', WebkitTextStroke: '1.5px #000', textShadow: '0 3px 10px rgba(0,0,0,.75)'}}>
    What if a real gay guy spawned in the Taliban?
  </div>
);
/** Transparent still of the title alone, to layer onto an existing render. */
export const TitleOnly: React.FC = () => (
  <AbsoluteFill>
    <TitleBanner />
  </AbsoluteFill>
);
/** Top-right series badge, on screen the whole video. */
const PartBadge: React.FC = () => (
  <div style={{position: 'absolute', top: 150, right: 40, fontFamily: FONT, fontWeight: 900, fontSize: 44, letterSpacing: 2, color: '#1b1b1b', background: '#ffd23a', padding: '8px 22px', borderRadius: 14, boxShadow: '0 3px 10px rgba(0,0,0,.35)'}}>PART 3</div>
);
const SUBS: [number, number, string][] = [
  [T_RES, 3.0, 'He cannot resist... bad style.'],
  [T_GIVE, 2.5, 'So. We give him bad style.'],
  [T_GOOD, 1.1, 'Good.'],
  [T_FIND, 1.9, 'FIND HIM. NOW!'],
];
const Subtitle: React.FC<{t: number}> = ({t}) => {
  const s = SUBS.find(([a, d]) => t >= a && t < a + d);
  return s ? (
    <div style={{position: 'absolute', bottom: 330, left: 30, right: 30, textAlign: 'center', fontFamily: FONT, fontWeight: 800, fontSize: 50, color: '#fff', WebkitTextStroke: '2px #000', textShadow: '0 3px 10px rgba(0,0,0,.8)'}}>{s[2]}</div>
  ) : null;
};
/** Full-frame pink haze while the mist fills the square. */
const Haze: React.FC<{t: number}> = ({t}) => {
  const a = smooth(clamp01((t - T_SPRAY) / 0.35)) * (1 - smooth(clamp01((t - T_GONE - 0.2) / (T_CLEAR - T_GONE - 0.2))));
  return a > 0 ? <AbsoluteFill style={{background: 'radial-gradient(circle at 50% 55%, #ffd6ec 0%, #ff9fd0 70%)', opacity: 0.92 * a}} /> : null;
};

// ---------------------------------------------------------------- punchy edit (as Part 2)
const PUNCH: [number, number, number, number, number][] = [
  [T_GIVE, 1.0, 1.3, 55, 40], // "So. We give him bad style."
  [T_POSE, 0.4, 1.25, 62, 45], // the outfit (freeze)
  [T_TERR, 1.2, 1.35, 22, 42], // "Boss... you look terrible."
  [T_GOOD, 0.9, 1.3, 60, 38], // "Good."
  [T_PEEK + 0.2, 0.6, 1.35, 72, 52], // eyes in the barrel
  [D4, 0.5, 1.45, 45, 35], // his twitch (freeze)
  [T_SOFT, 1.1, 1.3, 40, 45], // "...Soft."
  [T_FIND, 1.3, 1.25, 50, 40], // "FIND HIM. NOW!"
];
const SHAKE: [number, number, number][] = [
  [0.45, 0.35, 16], [T_NOW, 0.4, 18], [T_PACK, 0.3, 12], [T_SPRAY, 0.3, 10],
];
const WHIP = [A0, A1, B0, C0, D0, D1, D2, D3, D4, E0, T_CLEAR, G0, H0];
const FREEZE: [number, number][] = [
  [T_POSE + 0.05, 0.35], // the trap outfit
  [D4 + 0.05, 0.3], // his twitch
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
const FreezeFlash: React.FC<{t: number}> = ({t}) => {
  const fz = FREEZE.find(([a]) => t >= a && t < a + 0.15);
  return fz ? <AbsoluteFill style={{backgroundColor: '#fff', opacity: 0.55 * (1 - (t - fz[0]) / 0.15)}} /> : null;
};

export const GayCampTrap: React.FC = () => {
  const frame = useCurrentFrame();
  const t = frame / TR_FPS;
  const fx = editFx(t);
  const fz = FREEZE.find(([a, d]) => t >= a && t < a + d);
  const card = t >= T_D7 && t < A0 ? 'Day 7' : t >= T_D8 && t < C0 ? 'Day 8' : null;
  let cap: [string, boolean][] | null = null;
  let counter: [number | null, string, boolean] | null = null;
  if (t < T_D7) {
    cap = [['Part 3. ', false], ['Can', true], [' he resist?', false]];
    counter = [null, 'DAY 8', true];
  } else if (t >= A0 && t < T_D8) {
    cap = [['Day 7. ', false], ['The plan.', true]];
    counter = [0, 'DAY 7', false];
  } else if (t >= C0 && t < H0) {
    cap = [['Day 8. ', false], ['The trap.', true]];
    counter = [t > T_PACK ? 3 : t > T_BREA ? 2 : t > T_TRAP ? 1 : 0, 'DAY 8', t > T_SIT];
  } else if (t >= H0) {
    cap = [['Part 4?', true]];
    counter = [null, 'DAY 8', true];
  }
  const A = (src: string, at: number, volume = 1.3, extra: {startFrom?: number; dur?: number} = {}) => (
    <Sequence key={src + at} from={F(at)} durationInFrames={extra.dur ? F(extra.dur) : undefined}>
      <Audio src={staticFile(src)} volume={volume} startFrom={extra.startFrom} />
    </Sequence>
  );
  // audioOnly: skip the 3D layer so the soundtrack can be checked quickly (render with --props='{"audioOnly":true}')
  const audioOnly = !!(getInputProps() as {audioOnly?: boolean}).audioOnly;
  return (
    <AbsoluteFill style={{backgroundColor: '#000'}}>
      {audioOnly ? null : (
        <AbsoluteFill style={{filter: `contrast(1.12) saturate(1.2)${fx.blur > 0.2 ? ` blur(${fx.blur.toFixed(1)}px)` : ''}`, transform: fx.transform, transformOrigin: fx.transformOrigin}}>
          <Freeze frame={fz ? F(fz[0]) : 0} active={!!fz}>
            <Sequence from={0} durationInFrames={F(T_D7)}>
              <ShotCave from={HOOK_T} />
            </Sequence>
            <Sequence from={F(A0)} durationInFrames={F(B0) - F(A0)}>
              <ShotPlan />
            </Sequence>
            <Sequence from={F(B0)} durationInFrames={F(T_D8) - F(B0)}>
              <ShotReveal />
            </Sequence>
            <Sequence from={F(C0)} durationInFrames={F(D0) - F(C0)}>
              <ShotTrap />
            </Sequence>
            <Sequence from={F(D0)} durationInFrames={F(E0) - F(D0)}>
              <ShotResist />
            </Sequence>
            <Sequence from={F(E0)} durationInFrames={F(G0) - F(E0)}>
              <ShotCave />
            </Sequence>
            <Sequence from={F(G0)} durationInFrames={F(H0) - F(G0)}>
              <ShotMirror />
            </Sequence>
            <Sequence from={F(H0)}>
              <ShotRoll />
            </Sequence>
          </Freeze>
          <Haze t={t < T_D7 ? t + HOOK_T : t} />
        </AbsoluteFill>
      )}
      <FreezeFlash t={t} />
      {card ? <Card0 text={card} /> : null}
      <Grade frame={frame} />
      {t < TITLE_OUT + 0.4 ? <TitleBanner t={t} /> : null}
      <PartBadge />
      {counter ? <Counter4 n={counter[0]} day={counter[1]} caved={counter[2]} /> : null}
      {cap ? <Caption parts={cap} /> : null}
      <Subtitle t={t} />
      {/* score + sound */}
      <Audio src={staticFile('gaycamp4/music.wav')} volume={0.6} />
      {A('gaycamp4/sitdown.mp3', 0, 1.4, {dur: T_D7})}
      {A('gaycamp/pop.wav', 0.45, 0.7)}
      {A('gaycamp/pop.wav', 0.5, 0.6)}
      {A('gaycamp/scratch.wav', T_D7 - 0.15, 0.5)}
      {A('gaycamp/wind.wav', T_D7, 0.5, {dur: 0.5})}
      {A('ep4/whack.wav', T_TAP + 0.1, 0.5)}
      {A('gaycamp4/resist.mp3', T_RES, 1.4)}
      {A('gaycamp4/give.mp3', T_GIVE, 1.4)}
      {A('gaycamp4/yesboss.mp3', T_YESQ, 1.3)}
      {A('gaycamp/heel.wav', B0 + 0.05, 0.5)}
      {A('gaycamp4/terrible.mp3', T_TERR, 1.4)}
      {A('gaycamp4/good.mp3', T_GOOD, 1.4)}
      {A('gaycamp2/crickets.wav', C0, 0.5, {dur: D0 - C0})}
      {A('gaycamp2/knock.wav', T_PEEK + 0.75, 0.5)}
      {A('gaycamp/wind.wav', T_WEED - 0.2, 0.45, {dur: 2.0})}
      {A('gaycamp4/trap.mp3', T_TRAP, 1.5)}
      {A('gaycamp4/breathe.mp3', T_BREA, 1.5)}
      {A('gaycamp4/yaas.mp3', T_PACK, 1.6)}
      {A('gaycamp2/knock.wav', D3 + 0.1, 0.55)}
      {A('gaycamp/run.wav', E0, 0.5, {dur: 0.8})}
      {A('gaycamp4/sitdown.mp3', T_SIT, 1.4)}
      {A('ep4/twinkle.wav', T_FIXED, 0.55)}
      {A('gaycamp/pop.wav', T_NOW, 0.7)}
      {A('gaycamp/pop.wav', T_NOW + 0.06, 0.6)}
      {A('gaycamp/pop.wav', T_NOW + 0.12, 0.55)}
      {A('gaycamp4/now.mp3', T_NOW + 0.05, 1.4)}
      {A('ep4/twinkle.wav', T_SPRAY + 0.3, 0.5)}
      {A('gaycamp4/soft.mp3', T_SOFT, 1.5)}
      {A('gaycamp4/findhim.mp3', T_FIND, 1.5)}
      {A('gaycamp/kiss.wav', T_BYE - 0.05, 0.5)}
      {A('gaycamp4/bye.mp3', T_BYE, 1.3)}
      {/* whooshes on the cuts */}
      {[A0, B0, C0, D0, D2, D4, G0, H0].map((c) => A('ep4/whoosh.wav', c - 0.08, 0.3))}
      {A('gaycamp/scratch.wav', D4 + 0.05, 0.45)}
    </AbsoluteFill>
  );
};
