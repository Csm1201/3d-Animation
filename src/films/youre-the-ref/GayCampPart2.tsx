/**
 * "What if a really gay guy spawned in the Taliban? PART 2" (script: docs/scripts/what-if-gay-guy-spawned-in-taliban-part-2-script.md)
 * Same low-poly reel look as Part 1. The leader cracks first and sneaks off for a beard makeover; then the whole camp queues;
 * runway night; a rival commander walks in. No religion, rifles slung or racked, nobody hurt.
 */
import React from 'react';
import {AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame} from 'remotion';
import {ConeGeometry, IcosahedronGeometry, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, BackSide, BoxGeometry} from 'three';
import {BodySpec, idleSpec} from '../../core/sportPoses';
import {Cam} from '../../character3d/stage';
import {canvasTex} from '../../character3d/common';
import {Look, Style} from '../../character3d/Worker3D';
import {Actor, armsUp, runAlong} from './Episode2';
import {handLocal} from './Episode4';
import {FONT} from './Overlays';
import {
  Camp, Canvas3D, Caption, Cave, Grade, HIM, House, JOY, MEN, Palm, Rifle, SERIF, SITTING, SMUG, STARE,
  boxG, clamp01, cylG, faceAt, fighter, flat, glowM, keep, lerp, planeG, rnd, shadowCatch, smooth, v3,
} from './GayCampExample';

export const P2_FPS = 30;
const F = (s: number) => Math.round(s * P2_FPS);
export const P2_FRAMES = F(50.3);

// ---------------------------------------------------------------- timeline (s)
const T_D4 = 1.5; // "Day 4" card
const A0 = 1.9; // campfire, night
const T_SPLIT = 3.4; // "Ya salaam... split ends." (2.85)
const B0 = 6.5; // the salon door, next town
const T_KNOCK = 6.8;
const T_OPEN = 7.3;
const T_WELL = 7.6; // "Well, well, well. Look who came crawling back." (3.89)
const T_FIX = 11.55; // "My beard... fix it. Yalla." (2.25)
const T_SIT = 13.9; // "Oh, honey. Sit." (1.75)
const C0 = 15.3; // makeover montage
const T_VOL = 16.3; // "Volume, darling. Volume!" (2.35)
const T_GLAM = 18.7; // the beard is done
const T_MIRROR = 19.2; // the mirror: silence, a single tear
const T_SOB = 19.45; // "Ya habibi... bomboclaat." (2.38)
const T_D5 = 21.8;
const D0 = 22.2; // back at camp
const T_BOSS = 22.6; // "Boss... your beard..." (2.09)
const T_SAND = 24.9; // "Sand. It is the sand." (2.19)
const T_LAV = 27.3; // "...Is that lavender?" (1.31)
const T_WORK = 28.8; // "BOMBOCLAAT! Yalla yalla, get back to work!" (2.95)
const T_D6 = 32.2;
const E0 = 32.6; // the queue outside the salon at night
const T_NEXT = 33.4; // "Next, habibi!" (1.36)
const T_FIRST = 34.85; // "HE was first!" (1.33)
const T_BOGO = 36.25; // "Mm-hm. Beard oil's buy one, get one, boys." (2.82)
const T_D7 = 38.9;
const G0 = 39.3; // runway night
const RUN_SERVE = 1.0; // "Ya habibi! Serve, boss! SERVE!" (3.13)
const BOSS_HABIBI = 4.3; // boss: "Ya habibi!" (1.04), seconds into the runway shot
const H0 = 44.8; // headlights: the rival commander
const T_RIVAL = 46.8; // "...Who did your beard?" (1.36)
const T_BABE = 48.7; // "Hi, babe." (0.94)
const HOOK_FROM = 0.8; // the hook shows the runway from this many seconds in

// ---------------------------------------------------------------- cast
/** The boss stands out: all-black outfit with gold trim, white turban, a bigger build (the rest wear black turbans and beige robes). */
export const bossBase = fighter('#b07b55', '#0d0d0f');
export const BOSS = (beard: 'frizz' | 'glam', extra: Partial<Style> = {}): Style => ({
  ...bossBase,
  kit: {...bossBase.kit!, shirt: '#0d0d0f', shorts: '#0d0d0f', socks: '#0d0d0f', trim: '#d4a63a'},
  hat: {kind: 'turban', color: '#f2efe8', band: '#d4a63a'},
  ...(beard === 'glam' ? {beardGlam: true} : {beardFrizz: true}),
  ...extra,
});
export const BOSS_SCALE = 1.08;
const RIVAL: Style = {...fighter('#8e5f40', '#4a5a3a'), beardFrizz: true, hat: {kind: 'turban', color: '#5a2a22', band: '#5a2a22'}};
const BOAS = ['#b46bff', '#ffd23a', '#5fd0ff', '#7dff8a'];
export const talking = (t: number, a: number, d: number) => t > a && t < a + d;
export const mouth = (t: number, on: boolean, k = 12): Partial<Look> => (on ? {mouth: 'open', mouthOpen: 0.12 + 0.2 * Math.abs(Math.sin(t * k))} : {});
export const SHOUT: Look = {...STARE, brows: -1, browLift: -0.5, mouth: 'open', mouthOpen: 0.7, pupils: 0.7};
export const yawTo = (dx: number, dz: number) => Math.atan2(-dz, dx);

// ---------------------------------------------------------------- props
const Straightener: React.FC = () => (
  <group>
    <mesh geometry={boxG(0.3, 0.035, 0.05)} material={flat('#ff6ec7', 0.4)} position={[0.15, 0.012, 0]} castShadow />
    <mesh geometry={boxG(0.3, 0.035, 0.05)} material={flat('#222', 0.4)} position={[0.15, -0.022, 0]} castShadow />
  </group>
);
const Glass: React.FC = () => (
  <group>
    <mesh geometry={cylG(0.045, 0.035, 0.14, 8)} material={keep('glassM', () => new MeshStandardMaterial({color: '#ff8fc8', roughness: 0.1, transparent: true, opacity: 0.8}))} position={[0, 0.07, 0]} />
    <mesh geometry={cylG(0.006, 0.006, 0.2, 4)} material={flat('#ffffff')} position={[0.02, 0.16, 0]} rotation={[0, 0, -0.3]} />
  </group>
);
const Dryer: React.FC = () => (
  <group>
    <mesh geometry={boxG(0.06, 0.14, 0.06)} material={flat('#ff6ec7', 0.4)} position={[0, 0.05, 0]} />
    <mesh geometry={cylG(0.06, 0.05, 0.2, 10)} material={flat('#ff6ec7', 0.4)} position={[0.08, 0.14, 0]} rotation={[0, 0, Math.PI / 2]} />
  </group>
);
const OilBottle: React.FC = () => (
  <group>
    <mesh geometry={cylG(0.035, 0.035, 0.12, 8)} material={keep('oilM', () => new MeshStandardMaterial({color: '#d8a23a', roughness: 0.15, transparent: true, opacity: 0.85}))} />
    <mesh geometry={cylG(0.012, 0.012, 0.05, 6)} material={flat('#222')} position={[0, 0.08, 0]} />
  </group>
);
const Clipboard: React.FC = () => (
  <group rotation={[0, 0, 0.3]}>
    <mesh geometry={boxG(0.02, 0.28, 0.2)} material={flat('#8a5a34')} />
    <mesh geometry={boxG(0.022, 0.22, 0.17)} material={flat('#ffffff')} position={[0.003, -0.01, 0]} />
  </group>
);
export const textTex = (key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => keep(key, () => canvasTex(w, h, draw));
const signTex = () =>
  textTex('salonSign', 256, 80, (g) => {
    g.fillStyle = '#ff4fa8';
    g.fillRect(0, 0, 256, 80);
    g.fillStyle = '#fff';
    g.font = 'italic bold 52px Georgia, serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('SALON', 128, 42);
  });
const tenTex = () =>
  textTex('ten', 128, 128, (g) => {
    g.fillStyle = '#fff';
    g.fillRect(0, 0, 128, 128);
    g.fillStyle = '#ff2a8a';
    g.font = 'bold 84px Arial, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('10', 64, 68);
  });
const newsTex = () =>
  textTex('news', 128, 160, (g) => {
    g.fillStyle = '#efeae0';
    g.fillRect(0, 0, 128, 160);
    g.save();
    g.translate(64, 80);
    g.rotate(Math.PI); // upside down
    g.fillStyle = '#222';
    g.font = 'bold 22px Georgia, serif';
    g.textAlign = 'center';
    g.fillText('NEWS', 0, -56);
    for (let k = 0; k < 9; k++) g.fillRect(-50, -40 + k * 12, k % 3 === 2 ? 60 : 100, 5);
    g.restore();
  });
export const Card: React.FC<{tex: () => ReturnType<typeof canvasTex>; w: number; h: number}> = ({tex, w, h}) => (
  <mesh geometry={planeG} scale={[w, h, 1]}>
    <meshStandardMaterial map={tex()} side={2} roughness={0.8} />
  </mesh>
);
export const Spark: React.FC<{p: [number, number, number]; s: number; c?: string}> = ({p, s, c = '#ffffff'}) => (
  <mesh geometry={keep('spark2', () => new IcosahedronGeometry(1, 0))} material={glowM(c, 3)} position={p} scale={s} />
);
/** A rack with rifles stood up in it (runway night: weapons put away). */
const RifleRack: React.FC<{x: number; z: number; ry: number}> = ({x, z, ry}) => (
  <group position={[x, 0, z]} rotation={[0, ry, 0]}>
    <mesh geometry={boxG(1.4, 0.08, 0.3)} material={flat('#5a3e26')} position={[0, 0.9, 0]} castShadow />
    <mesh geometry={boxG(1.4, 0.08, 0.3)} material={flat('#5a3e26')} position={[0, 0.15, 0]} castShadow />
    {[-0.6, 0.6].map((a) => (
      <mesh key={a} geometry={boxG(0.08, 1.0, 0.08)} material={flat('#5a3e26')} position={[a, 0.5, 0]} />
    ))}
    {[-0.4, -0.13, 0.13, 0.4].map((a) => (
      <group key={a} position={[a, 0.55, 0.05]} rotation={[0, 0, Math.PI / 2 - 0.08]}>
        <Rifle />
      </group>
    ))}
  </group>
);

// ---------------------------------------------------------------- the salon street
const Street: React.FC<{t: number; doorOpen: number; night?: boolean}> = ({t, doorOpen, night}) => (
  <group>
    <mesh geometry={planeG} material={flat(night ? '#7a6a58' : '#c8a878', 0.95)} rotation={[-Math.PI / 2, 0, 0]} scale={[80, 80, 1]} receiveShadow />
    <House x={0} z={-2.5} w={4} h={3} d={3} c={1} />
    <House x={-5} z={-2.8} w={3.6} h={2.6} d={3} c={2} />
    <House x={5.2} z={-2.6} w={4} h={2.8} d={3} c={3} />
    <House x={-2} z={-9} w={5} h={3.4} d={3} c={0} />
    <House x={6} z={-10} w={4} h={3} d={3} c={2} />
    <Palm x={-2.9} z={-0.4} s={0.9} t={t} i={5} />
    <Palm x={3.3} z={-0.2} s={1.0} t={t} i={6} />
    {/* pink door on its hinge, the sign, fairy lights */}
    <group position={[-1.2, 0, -0.97]} rotation={[0, -doorOpen * 1.7, 0]}>
      <mesh geometry={boxG(0.8, 1.5, 0.05)} material={flat('#ff6ec7', 0.5)} position={[0.4, 0.75, 0.03]} castShadow />
      <mesh geometry={keep('knob', () => new IcosahedronGeometry(0.03, 0))} material={flat('#ffd23a', 0.3, 0.6)} position={[0.7, 0.8, 0.08]} />
    </group>
    <group position={[-0.4, 2.1, -0.95]}>
      <Card tex={signTex} w={1.5} h={0.47} />
    </group>
    {Array.from({length: 12}, (_, k) => (
      <mesh key={k} geometry={keep('bulb', () => new IcosahedronGeometry(0.035, 0))} material={glowM(['#ffe9a8', '#ff9ad0'][k % 2], night ? 4 : 1.5)} position={[-1.9 + k * 0.33, 2.62 - 0.12 * Math.sin((k / 11) * Math.PI), -0.92]} />
    ))}
    {night ? <pointLight position={[-0.5, 2.3, 0.3]} intensity={6} distance={7} color="#ffb6d8" /> : null}
    {night && doorOpen > 0 ? <pointLight position={[-0.8, 1.2, -0.6]} intensity={5 * doorOpen} distance={4} color="#ffd6ee" /> : null}
  </group>
);

/** Sharp characters over a softly blurred set (the reel look). */
export const Shot: React.FC<{cam: Cam; sky: string; fog?: [number, number]; night?: boolean; indoor?: boolean; set: React.ReactNode; children: React.ReactNode; lights?: React.ReactNode; blur?: number}> = ({cam, sky, fog, night, indoor, set, children, lights, blur = 2.5}) => (
  <AbsoluteFill>
    <AbsoluteFill style={{filter: `blur(${blur}px)`}}>
      <Canvas3D cam={cam} sky={sky} fog={fog} night={night} indoor={indoor}>
        {set}
      </Canvas3D>
    </AbsoluteFill>
    <Canvas3D cam={cam} sky={sky} night={night} indoor={indoor} alpha>
      <mesh geometry={planeG} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]} scale={[40, 40, 1]} receiveShadow material={shadowCatch} />
      {lights}
      {children}
    </Canvas3D>
  </AbsoluteFill>
);

// ---------------------------------------------------------------- A: Day 4, the campfire
const BUCKET = {x: 0.65, z: -1.85};
const ShotFire: React.FC = () => {
  const frame = useCurrentFrame();
  const t = frame / P2_FPS + A0;
  const lookAround = t > 4.7 && t < 5.7 ? Math.sin((t - 4.7) * Math.PI * 2) * 45 : 0;
  const spotted = t > 4.4;
  const grab = smooth(clamp01((t - 5.75) / 0.35));
  const hasIt = t > 6.0;
  const touch = t > 2.6 && t < 4.4;
  const cam: Cam = {position: v3(lerp(1.5, 1.3, smooth(clamp01((t - A0) / 4))), 1.25, lerp(0.5, 0.2, smooth(clamp01((t - A0) / 4)))), target: v3(0.75, 0.85, -2.3), fov: 44};
  const fire = <pointLight position={[0.6, 0.8, -3.4]} intensity={7 + 1.5 * Math.sin(t * 23)} distance={8} color="#ff9a40" />;
  return (
    <Shot cam={cam} sky="#141a30" fog={[10, 40]} night set={<><Camp t={t} />{fire}</>} lights={<>{fire}<pointLight position={[1.4, 1.3, -1.2]} intensity={3.5 + 0.6 * Math.sin(t * 19)} distance={5} color="#ffb070" /></>}>
      {/* bucket of water: his reflection */}
      <mesh geometry={cylG(0.22, 0.18, 0.3, 10)} material={flat('#6a5a48', 0.6, 0.3)} position={[BUCKET.x, 0.15, BUCKET.z]} castShadow />
      <mesh geometry={keep('water', () => new ConeGeometry(0.21, 0.001, 16))} material={keep('waterM', () => new MeshStandardMaterial({color: '#3a5a8a', roughness: 0.05, metalness: 0.6}))} position={[BUCKET.x, 0.29, BUCKET.z]} />
      {/* the straightener he dropped in Part 1 */}
      {!hasIt ? (
        <group position={[1.45, 0.04, -1.55]} rotation={[0, 0.6, 0.15]}>
          <Straightener />
          {spotted ? <Spark p={[0.15, 0.08, 0]} s={0.025 + 0.015 * Math.sin(t * 20)} c="#ffe9a8" /> : null}
        </group>
      ) : null}
      <mesh geometry={boxG(0.5, 0.35, 0.4)} material={flat('#6e5a44')} position={[0.6, 0.17, -2.45]} castShadow />
      <Actor
        scale={BOSS_SCALE}
        style={BOSS('frizz')}
        x={0.6}
        z={-2.35}
        yaw={-Math.PI / 2 + (grab > 0 ? -0.5 * grab : 0)}
        spec={{...SITTING, lean: lerp(14, 4, grab), headTilt: spotted ? 0 : 18, nearArm: touch ? [62, 70] : grab > 0 ? [lerp(36, 70, grab), 20] : [36, 40], farArm: [30, 44]}}
        frame={frame}
        look={{tired: 0.3, droop: 2, eyesClosed: false, brows: spotted ? 0.6 : -0.6, browLift: spotted ? 0.6 : -0.2, mouth: 'flat', noBlink: true, yaw: spotted ? (t < 4.7 ? -35 : lookAround) : 0, ...mouth(t, talking(t, T_SPLIT, 2.3), 10)}}
      >
        {(pose) => (hasIt ? <group position={handLocal(pose, false)} rotation={[0, 0, -1.2]}><Straightener /></group> : null)}
      </Actor>
    </Shot>
  );
};

// ---------------------------------------------------------------- B: the salon door
const ShotDoor: React.FC = () => {
  const frame = useCurrentFrame();
  const t = frame / P2_FPS + B0;
  const open = smooth(clamp01((t - T_OPEN) / 0.4));
  const knock = t > T_KNOCK - 0.1 && t < T_KNOCK + 0.5 ? Math.abs(Math.sin((t - T_KNOCK + 0.1) * Math.PI * 3.3)) : 0;
  const out = smooth(clamp01((t - T_OPEN - 0.2) / 0.8));
  const shadesDown = smooth(clamp01((t - (T_WELL + 2.2)) / 0.3));
  const sitPoint = t > T_SIT + 0.6 && t < T_SIT + 1.8 ? smooth(clamp01((t - T_SIT - 0.6) / 0.2)) : 0;
  const two = smooth(clamp01((t - T_FIX + 0.3) / 0.6));
  const cam: Cam = {
    position: v3(lerp(-1.5, -1.0, two), lerp(1.6, 1.6, two), lerp(3.8, 2.9, two)),
    target: v3(lerp(-0.2, -0.2, two), lerp(1.55, 1.6, two), lerp(-0.6, -0.4, two)),
    fov: 44,
  };
  const leaderTalk = talking(t, T_FIX, 2.2);
  const himTalk = talking(t, T_WELL, 3.8) || talking(t, T_SIT, 1.7);
  return (
    <Shot cam={cam} sky="#a9cbe6" fog={[25, 110]} set={<Street t={t} doorOpen={open} />}>
      <Actor
        scale={BOSS_SCALE}
        style={BOSS('frizz', {fakeMo: '#e0b070'})}
        x={0.3}
        z={-0.3}
        yaw={yawTo(-1, 0.15)}
        spec={{...idleSpec(frame, 0.2), lean: 3, headTilt: leaderTalk ? -8 : 0, nearArm: knock > 0 ? [80 + 25 * knock, 70] : [26, 58], farArm: [22, 40]}}
        frame={frame}
        look={{...STARE, brows: -0.5, browLift: -0.2, mouth: 'flat', pupils: undefined, yaw: t > T_OPEN ? -20 : 0, ...mouth(t, leaderTalk, 9)}}
      />
      {open > 0.2 ? (
        <Actor
          style={HIM(shadesDown < 0.5)}
          x={lerp(-0.85, -0.6, out)}
          z={lerp(-1.3, -0.45, out)}
          yaw={yawTo(1, 0.25)}
          spec={{...idleSpec(frame, 0.3), lean: -4, headTilt: 8 + 4 * Math.sin(t * 2), near: {thigh: 8, knee: 14}, far: {thigh: -10, knee: 4}, nearArm: sitPoint > 0 ? [lerp(40, 75, sitPoint), 10] : [lerp(40, 120, shadesDown > 0 && shadesDown < 1 ? 1 : 0), 120], farArm: [-18, 100]}}
          frame={frame}
          look={{...SMUG, mouth: 'smile', ...mouth(t, himTalk, 13), yaw: 10}}
        >
          {(pose) => <group position={handLocal(pose, true)}><Glass /></group>}
        </Actor>
      ) : null}
    </Shot>
  );
};

// ---------------------------------------------------------------- C: the makeover montage
const salonWall = keep('salonWall', () => new MeshStandardMaterial({color: '#f4c6d8', roughness: 0.9, side: BackSide}));
const Salon: React.FC<{t: number}> = ({t}) => (
  <group>
    <mesh geometry={keep('room', () => new BoxGeometry(8, 4, 8))} material={salonWall} position={[0, 2, 0]} />
    {Array.from({length: 8}, (_, i) =>
      Array.from({length: 8}, (_, j) => <mesh key={i + '-' + j} geometry={planeG} material={flat((i + j) % 2 ? '#f5eef8' : '#d9cfe6', 0.6)} rotation={[-Math.PI / 2, 0, 0]} position={[-3.5 + i, 0.005, -3.5 + j]} receiveShadow />),
    )}
    {/* mirror wall behind the camera side, shelves of bottles behind him */}
    {Array.from({length: 7}, (_, k) => (
      <mesh key={k} geometry={cylG(0.06, 0.06, 0.22 + 0.06 * (k % 3), 8)} material={flat(['#ff6ec7', '#b46bff', '#5fd0ff', '#ffd23a'][k % 4], 0.2, 0.2)} position={[-1.5 + k * 0.45, 1.65, -3.85]} />
    ))}
    <mesh geometry={boxG(3.6, 0.06, 0.3)} material={flat('#ffffff')} position={[0, 1.5, -3.85]} />
    {Array.from({length: 22}, (_, k) => (
      <mesh key={'f' + k} geometry={keep('bulb', () => new IcosahedronGeometry(0.035, 0))} material={glowM(['#ffe9a8', '#ff9ad0', '#b8e6ff'][k % 3], 3 + Math.sin(t * 5 + k))} position={[-3.6 + k * 0.34, 3.2 - 0.25 * Math.sin((k / 21) * Math.PI), -3.9]} />
    ))}
    <pointLight position={[0, 3, 1]} intensity={8} distance={10} color="#ffe0f0" />
    <pointLight position={[-2, 2, -2]} intensity={4} distance={6} color="#ff9ad0" />
  </group>
);
const ShotSalon: React.FC = () => {
  const frame = useCurrentFrame();
  const t = frame / P2_FPS + C0;
  const lt = t - C0;
  const glam = t > T_GLAM;
  const mirror = t > T_MIRROR;
  const drying = t > C0 + 0.9 && t < T_GLAM;
  // quick cuts: oil close-up, the dryer two-shot, the braid close-up, the mirror
  const cam: Cam =
    lt < 0.9
      ? {position: v3(0.75, 1.3, 1.05), target: v3(0.05, 1.15, 0), fov: 40}
      : t < T_GLAM
        ? {position: v3(0.55, 1.45, 2.5), target: v3(0.38, 1.15, 0), fov: 44}
        : !mirror
          ? {position: v3(0.6, 1.25, 0.95), target: v3(0.08, 1.12, 0), fov: 40}
          : {position: v3(0, 1.38, lerp(1.6, 1.25, smooth(clamp01((t - T_MIRROR) / 2.5)))), target: v3(0.0, 1.33, 0), fov: 40};
  const tear = clamp01((t - (T_MIRROR + 0.4)) / 1.6);
  const poof = t > T_GLAM - 0.05 && t < T_GLAM + 0.6;
  return (
    <Shot cam={cam} sky="#f4c6d8" fog={[12, 40]} indoor set={<Salon t={t} />} lights={<pointLight position={[0, 3, 1.5]} intensity={8} distance={10} color="#ffe0f0" />} blur={1.5}>
      <mesh geometry={boxG(0.55, 0.38, 0.55)} material={flat('#ff6ec7', 0.5)} position={[0, 0.19, 0]} castShadow />
      <mesh geometry={boxG(0.55, 0.7, 0.08)} material={flat('#ff6ec7', 0.5)} position={[0, 0.6, -0.3]} castShadow />
      <Actor
        scale={BOSS_SCALE}
        style={BOSS(glam ? 'glam' : 'frizz')}
        x={0.02}
        z={0}
        yaw={-Math.PI / 2}
        spec={{...SITTING, headTilt: mirror ? -4 : -8}}
        frame={frame}
        look={
          mirror
            ? {tired: 0.2, droop: -1, eyesClosed: false, brows: 0.9, browLift: 0.8, mouth: talking(t, T_SOB, 2.3) ? 'open' : 'flat', mouthOpen: 0.12 + 0.12 * Math.abs(Math.sin(t * 8)), noBlink: true, pupils: 0.9}
            : {tired: 0.6, droop: 3, eyesClosed: drying, brows: 0.2, browLift: 0.2, mouth: 'flat', noBlink: true}
        }
      >
        {(pose) => (
          <group>
            {mirror && tear > 0 && tear < 1 ? <mesh geometry={keep('tear', () => new IcosahedronGeometry(0.012, 0))} material={glowM('#9ad8ff', 1.5)} position={faceAt(pose, 0.05 - tear * 0.6, 1.02, 0.45)} /> : null}
            {poof || (!mirror && glam)
              ? Array.from({length: 8}, (_, k) => <Spark key={k} p={[0.15 + 0.12 * Math.cos(k + t * 6), 0.8 + 0.25 * Math.sin(k * 2 + t * 5), 0.15 * Math.sin(k * 3)]} s={0.012 + 0.008 * Math.sin(t * 25 + k)} c={['#ffffff', '#ff9ad0', '#ffe9a8'][k % 3]} />)
              : null}
          </group>
        )}
      </Actor>
      {!mirror ? (
        <Actor
          style={HIM(true)}
          x={0.75}
          z={-0.25}
          yaw={Math.PI - 0.25}
          spec={{...idleSpec(frame, 0.3), lean: -2, headTilt: 6, near: {thigh: 8, knee: 14}, far: {thigh: -10, knee: 4}, nearArm: lt < 0.9 ? [100, 40] : [70 + 8 * Math.sin(t * 7), 50], farArm: [-18, 100]}}
          frame={frame}
          look={{...JOY, ...mouth(t, talking(t, T_VOL, 2.3), 13), mouthOpen: talking(t, T_VOL, 2.3) ? 0.2 + 0.3 * Math.abs(Math.sin(t * 13)) : 0.3}}
        >
          {(pose) => (
            <group position={handLocal(pose, false)}>
              {lt < 0.9 ? (
                <group rotation={[0, 0, Math.PI - 0.6]}>
                  <OilBottle />
                </group>
              ) : (
                <Dryer />
              )}
            </group>
          )}
        </Actor>
      ) : null}
      {/* oil drops, then hot-air streaks */}
      {lt < 0.9 ? Array.from({length: 3}, (_, k) => <mesh key={k} geometry={keep('drop', () => new IcosahedronGeometry(0.014, 0))} material={glowM('#ffcf5a', 1.2)} position={[0.13, 1.28 - (((lt * 1.6 + k * 0.33) % 1) * 0.3), 0.02]} />) : null}
      {drying
        ? Array.from({length: 7}, (_, k) => {
            const p = (t * 3 + k / 7) % 1;
            return <mesh key={'a' + k} geometry={boxG(0.12, 0.006, 0.006)} material={keep('airM', () => new MeshBasicMaterial({color: '#ffffff', transparent: true, opacity: 0.6}))} position={[lerp(0.5, 0.1, p), 1.05 + 0.04 * Math.sin(k * 3), -0.05 + 0.05 * Math.cos(k * 2)]} />;
          })
        : null}
    </Shot>
  );
};

// ---------------------------------------------------------------- D: Day 5 back at camp
const ShotCampDay: React.FC = () => {
  const frame = useCurrentFrame();
  const t = frame / P2_FPS + D0;
  const lt = t - D0;
  const walkK = clamp01(lt / 1.8);
  const walk = runAlong((tt) => ({x: lerp(3.2, 0.3, smooth(clamp01((tt - D0) / 1.8))), z: lerp(0.9, 0.3, smooth(clamp01((tt - D0) / 1.8)))}), t, 0.25);
  const lx = lerp(3.2, 0.3, smooth(walkK));
  const lz = lerp(0.9, 0.3, smooth(walkK));
  const yell = smooth(clamp01((t - T_WORK) / 0.15));
  const scatter = smooth(clamp01((t - T_WORK - 0.3) / 0.6));
  const sniff = t > T_LAV - 0.4 && t < T_WORK ? smooth(clamp01((t - T_LAV + 0.4) / 0.4)) : 0;
  const approach = smooth(clamp01((t - T_BOSS + 0.2) / 0.8));
  const close = smooth(clamp01((t - (T_LAV - 0.6)) / 0.5)) * (1 - smooth(clamp01((t - T_WORK + 0.05) / 0.2)));
  const cam: Cam = {
    position: v3(lerp(lerp(lx + 0.3, 0.5, smooth(walkK)), -0.3, close), lerp(1.7, 1.55, close), lerp(4.6, 2.6, close)),
    target: v3(lerp(lerp(lx - 0.2, 0.0, smooth(walkK)), -0.1, close), lerp(1.3, 1.45, close), lerp(-0.4, 0.2, close)),
    fov: 46,
  };
  const leaderTalk = talking(t, T_SAND, 2.1) || talking(t, T_WORK, 3.2);
  const mover = MEN[0];
  return (
    <Shot cam={cam} sky="#a9cbe6" fog={[25, 110]} set={<Camp t={t} />}>
      <Actor
        scale={BOSS_SCALE}
        style={BOSS('glam')}
        x={lx}
        z={lz}
        yaw={walkK < 1 ? walk.yaw : -Math.PI / 2 + (sniff > 0 ? -0.5 : 0)}
        spec={yell > 0 ? armsUp({...idleSpec(frame, 0.2), lean: -8, headTilt: -10}, t, yell, 0.4) : walkK < 1 ? {...walk.spec, lean: -6, headTilt: -10} : {...idleSpec(frame, 0.2), lean: -6, headTilt: -12, nearArm: [26, 58], farArm: [22, 40]}}
        frame={frame}
        look={yell > 0 ? SHOUT : {...SMUG, mouth: 'flat', ...mouth(t, leaderTalk, 10), yaw: sniff > 0 ? -30 : 0, eyesClosed: walkK < 1 && walkK > 0.2}}
      >
        {() => Array.from({length: 3}, (_, k) => (Math.sin(t * 4 + k * 2) > 0.6 ? <Spark key={k} p={[0.2, 1.0 - k * 0.12, (k - 1) * 0.06]} s={0.012} /> : null))}
      </Actor>
      {MEN.map((m, i) => {
        const isMover = i === 0;
        const mx = isMover ? lerp(m.x, -0.55, approach) : m.x;
        const mz = isMover ? lerp(m.z, 0.25, approach) : m.z;
        const r = scatter * (0.8 + 0.3 * i);
        return (
          <Actor
            key={i}
            style={m.st}
            x={mx * (1 + scatter * 0.4)}
            z={mz - r}
            yaw={yawTo(lx - mx, lz - mz)}
            spec={{...idleSpec(frame + i * 9, 0.2), lean: isMover && sniff > 0 ? 18 * sniff : scatter > 0 ? -16 : 6, headTilt: isMover && sniff > 0 ? 12 : 0, nearArm: [26, 58], farArm: [48, 34]}}
            frame={frame + i * 9}
            look={scatter > 0 ? {...STARE, brows: 1, browLift: 1, mouth: 'open', mouthOpen: 0.7, pupils: 0.55} : {...STARE, brows: 0.8, browLift: 0.8, mouth: 'open', mouthOpen: 0.3, pupils: 0.8, eyesClosed: isMover && sniff > 0.8, ...(isMover ? mouth(t, talking(t, T_BOSS, 2.0) || talking(t, T_LAV, 1.3), 11) : {})}}
          >
            {(pose) => (
              <group position={handLocal(pose, false).add(v3(0, 0, -0.15))} rotation={[0, 0, -1.25 - (isMover && sniff > 0 ? 0.35 * sniff : 0)]}>
                <Rifle />
              </group>
            )}
          </Actor>
        );
      })}
      {void mover}
    </Shot>
  );
};

// ---------------------------------------------------------------- E: Day 6, the queue
const QUEUE: {st: Style; x: number}[] = [
  {st: {...MEN[0].st, shades: true}, x: 0.35},
  {st: {...MEN[1].st, hat: {kind: 'cap', color: '#2a5aa0', band: '#1a3a70'}, shades: true}, x: 1.15},
  {st: MEN[2].st, x: 1.95},
  {st: {...MEN[3].st, hat: {kind: 'fedora', color: '#3a3a40', band: '#ff4fa8'}, shades: true}, x: 2.75},
];
const ShotQueue: React.FC = () => {
  const frame = useCurrentFrame();
  const t = frame / P2_FPS + E0;
  const open = smooth(clamp01((t - (T_NEXT - 0.3)) / 0.35));
  const point = t > T_FIRST - 0.1 && t < T_FIRST + 1.6 ? smooth(clamp01((t - T_FIRST + 0.1) / 0.15)) : 0;
  const cam: Cam = {position: v3(1.0, 1.75, 5.6), target: v3(0.9, 1.3, -0.6), fov: 54};
  return (
    <Shot cam={cam} sky="#141a30" fog={[10, 45]} night set={<Street t={t} doorOpen={open} night />} lights={<><pointLight position={[-0.5, 2.3, 0.3]} intensity={6} distance={7} color="#ffb6d8" /><pointLight position={[2, 3, 2]} intensity={3} distance={8} color="#9ab0ff" /></>}>
      {QUEUE.map((q, i) => {
        // pointing: each turns to his neighbour and points
        const turn = point * (i % 2 === 0 ? 1 : -1);
        return (
          <Actor
            key={i}
            style={q.st}
            x={q.x}
            z={-0.25 + 0.05 * Math.sin(i)}
            yaw={i === 2 && point === 0 ? -Math.PI / 2 + 0.3 : Math.PI + 0.15 + turn * 1.2}
            spec={{...idleSpec(frame + i * 7, 0.2), lean: 2, nearArm: point > 0 ? [lerp(26, 90, point), lerp(58, 5, point)] : i === 2 ? [70, 80] : [26, 58], farArm: i === 2 && point === 0 ? [70, 80] : [22, 40]}}
            frame={frame + i * 7}
            look={point > 0 ? {...SHOUT, mouthOpen: 0.5} : {...STARE, brows: -0.4, mouth: 'flat', pupils: undefined, yaw: 25 * Math.sin(t * 1.5 + i * 2)}}
          >
            {(pose) =>
              i === 2 && point === 0 ? (
                <group position={handLocal(pose, false).add(v3(0.06, 0.2, 0.12))} rotation={[0, Math.PI / 2, 0]}>
                  <Card tex={newsTex} w={0.38} h={0.48} />
                </group>
              ) : null
            }
          </Actor>
        );
      })}
      {open > 0.3 ? (
        <Actor style={HIM(true)} x={-0.75} z={-0.75} yaw={yawTo(1, 0.4)} spec={{...idleSpec(frame, 0.3), lean: -4, headTilt: 8, near: {thigh: 8, knee: 14}, far: {thigh: -10, knee: 4}, nearArm: [70, 50], farArm: [-18, 100]}} frame={frame} look={{...SMUG, ...mouth(t, talking(t, T_NEXT, 1.3) || talking(t, T_BOGO, 2.8), 13)}}>
          {(pose) => (
            <group position={handLocal(pose, false)}>
              <Clipboard />
            </group>
          )}
        </Actor>
      ) : null}
    </Shot>
  );
};

// ---------------------------------------------------------------- F/G: Day 7 runway night, then the rival
const RUNWAY_END = 0.5;
const ShotRunway: React.FC<{from?: number}> = ({from = 0}) => {
  const frame = useCurrentFrame();
  const lt = frame / P2_FPS + from; // seconds into the runway shot (global = G0 + lt)
  const t = G0 + lt;
  const freeze = t > H0; // the headlights: everyone freezes mid-pose
  const ft = freeze ? H0 - G0 : lt; // frozen pose time
  const strut = clamp01(ft / 1.6);
  const step = Math.sin(ft * Math.PI * 2.6);
  const spin = smooth(clamp01((ft - 1.6) / 0.5));
  const card = smooth(clamp01((ft - 1.9) / 0.25));
  const lz = lerp(-4.5, RUNWAY_END, smooth(strut));
  const walk = runAlong((tt) => ({x: 0.08 * Math.sin(tt * 4.2), z: lerp(-4.5, RUNWAY_END, smooth(clamp01(tt / 1.6)))}), ft, 0.28);
  const pose: BodySpec = strut < 1 ? {...walk.spec, lean: -5, headTilt: 10 + 4 * step, nearArm: [34 + 5 * step, 70], farArm: [-34 + 28 * step, 30]} : {...idleSpec(frame, 0.2), lean: -6, headTilt: 12, near: {thigh: 10, knee: 16}, far: {thigh: -12, knee: 4}, nearArm: [-30, 120], farArm: [150, 30]};
  // the rival
  const hl = clamp01((t - H0) / 0.25);
  const rivalIn = smooth(clamp01((t - H0 - 0.4) / 1.2));
  const touch = t > T_RIVAL - 0.3 ? smooth(clamp01((t - T_RIVAL + 0.3) / 0.3)) : 0;
  const pointAt = smooth(clamp01((t - (T_RIVAL + 1.45)) / 0.2));
  const babe = talking(t, T_BABE, 0.9);
  const cam: Cam = !freeze
    ? {position: v3(0.05, 1.45, lz + 4.4), target: v3(-0.3, 1.3, lz - 1.0), fov: 50}
    : t < T_RIVAL - 0.5
      ? {position: v3(0.9, 1.7, 2.4), target: v3(0, 1.5, -6), fov: 46}
      : t < T_RIVAL + 1.45
        ? {position: v3(0.5, 1.95, -3.0), target: v3(0, 1.8, -5.6), fov: 42}
        : {position: v3(2.5, 1.7, 3.3), target: v3(-1.5, 1.2, -0.4), fov: 52}; // reverse angle: they point at him, the rival in the headlights behind
  const cave = (
    <>
      <Cave t={freeze ? H0 - G0 : lt} />
      <RifleRack x={-3.4} z={-3.6} ry={0.5} />
      {hl > 0 ? (
        <group>
          {[-0.7, 0.7].map((x) => (
            <mesh key={x} geometry={keep('hlG', () => new IcosahedronGeometry(0.22, 1))} material={glowM('#fff6d8', 6 * hl)} position={[x, 0.9, -8.5]} />
          ))}
          <pointLight position={[0, 1.2, -7.5]} intensity={30 * hl} distance={16} color="#fff2d0" />
        </group>
      ) : null}
    </>
  );
  return (
    <Shot cam={cam} sky="#1d1420" fog={[8, 30]} indoor set={cave} lights={<><pointLight position={[0, 4, -2.5]} intensity={10} distance={14} color="#ff7ac0" />{hl > 0 ? <pointLight position={[0, 1.2, -7.5]} intensity={30 * hl} distance={16} color="#fff2d0" /> : null}</>} blur={2}>
      {/* the leader on the runway */}
      <Actor
        scale={BOSS_SCALE}
        style={BOSS('glam', {boa: '#ff6ec7'})}
        x={strut < 1 ? walk.pos.x : 0}
        z={lz}
        yaw={-Math.PI / 2 + spin * Math.PI * 2 + (strut < 1 ? 0.1 * step : 0)}
        spec={pose}
        frame={freeze ? F(H0 - G0) : frame}
        look={freeze && pointAt === 0 ? {...STARE, brows: 1, browLift: 1, mouth: 'open', mouthOpen: 0.5, pupils: 0.55} : talking(lt, BOSS_HABIBI, 1.0) ? {...JOY, mouthOpen: 0.3 + 0.3 * Math.abs(Math.sin(t * 11))} : {...SMUG, mouth: 'grin'}}
      />
      {/* the fighters clapping along the runway in boas */}
      {[
        [-1.7, -1.7],
        [1.6, -1.6],
        [-1.7, -2.9],
        [1.5, -3.6],
      ].map(([x, z], i) => {
        const ct = freeze ? H0 - G0 : lt;
        const clap = {...idleSpec(frame + i * 9, 0.2), nearArm: [78 + 10 * Math.sin(ct * 16 + i), 70] as [number, number], farArm: [74 - 10 * Math.sin(ct * 16 + i), 74] as [number, number]};
        const pt = {...idleSpec(frame + i * 9, 0.2), nearArm: [90, 4] as [number, number], farArm: [22, 40] as [number, number]};
        return (
          <Actor
            key={i}
            style={{...MEN[i].st, boa: BOAS[i]}}
            x={x}
            z={z}
            yaw={pointAt > 0 ? yawTo(-1.4 - x, 0.4 - z) : x < 0 ? 0.2 : Math.PI - 0.2}
            spec={pointAt > 0 ? pt : clap}
            frame={freeze ? F(H0 - G0) + i * 7 : frame + i * 7}
            look={freeze ? {...STARE, brows: 1, browLift: 1, mouth: 'open', mouthOpen: 0.6, pupils: 0.55} : JOY}
          />
        );
      })}
      {/* him at the judges' table with the 10 */}
      <mesh geometry={boxG(0.4, 0.6, 0.7)} material={flat('#ff6ec7', 0.6)} position={[-1.0, 0.3, 0.4]} castShadow />
      <Actor
        style={HIM(true)}
        x={-1.4}
        z={0.4}
        yaw={yawTo(1, 0.25)}
        spec={{...idleSpec(frame, 0.3), lean: -3, headTilt: 8, nearArm: [lerp(30, 150, card), lerp(60, 20, card)], farArm: babe ? [150 + 10 * Math.sin(t * 12), 30] : [-18, 100]}}
        frame={frame}
        look={{...JOY, ...mouth(t, talking(lt, RUN_SERVE, 3.1) || babe, 13), mouthOpen: talking(lt, RUN_SERVE, 3.1) || babe ? 0.2 + 0.3 * Math.abs(Math.sin(t * 13)) : 0.3}}
      >
        {(p) =>
          card > 0 ? (
            <group position={handLocal(p, false).add(v3(0, 0.22, 0))} rotation={[0, Math.PI / 2, 0]}>
              <Card tex={tenTex} w={0.34} h={0.34} />
            </group>
          ) : null
        }
      </Actor>
      {/* the rival commander in the headlights */}
      {rivalIn > 0 ? (
        <Actor
          style={RIVAL}
          scale={1.18}
          x={0}
          z={lerp(-8.2, -6.2, rivalIn)}
          yaw={-Math.PI / 2}
          spec={rivalIn < 1 ? runAlong((tt) => ({x: 0, z: lerp(-8.2, -6.2, smooth(clamp01((tt - H0 - 0.4) / 1.2)))}), t, 0.2).spec : {...idleSpec(frame, 0.2), lean: 4, headTilt: -4, nearArm: touch > 0 ? [lerp(26, 33, touch) + 3 * Math.sin(t * 5), lerp(58, 130, touch)] : [26, 58], farArm: [22, 40]}}
          frame={frame}
          look={{...STARE, brows: -0.8, browLift: -0.3, mouth: 'flat', pupils: 0.8, ...mouth(t, talking(t, T_RIVAL, 1.3), 7)}}
        />
      ) : null}
    </Shot>
  );
};

// ---------------------------------------------------------------- overlays
const Counter2: React.FC<{n: number; day: string}> = ({n, day}) => (
  <div style={{position: 'absolute', top: 150, left: 40, fontFamily: FONT, color: '#fff', textShadow: '0 2px 8px rgba(0,0,0,.5)'}}>
    <div style={{fontWeight: 700, fontSize: 30, letterSpacing: 1.5}}>BEARDS SAVED</div>
    <div style={{fontWeight: 800, fontSize: 110, lineHeight: 1}}>{n}</div>
    <div style={{display: 'inline-block', marginTop: 10, background: '#ffd23a', color: '#1b1b1b', fontWeight: 800, fontSize: 30, padding: '6px 18px', borderRadius: 30}}>{day}</div>
  </div>
);
const queueCount = (t: number) => (t < E0 + 2.0 ? 1 : Math.min(5, 1 + Math.floor((t - E0 - 2.0) / 0.4) + 1));
const TICKS = [2.0, 2.4, 2.8, 3.2].map((d) => E0 + d);

const SUBS: [number, number, string][] = [
  [T_SPLIT, 2.9, 'Ya salaam... split ends.'],
  [T_FIX, 2.3, 'My beard... fix it. Yalla.'],
  [T_SAND, 2.2, 'Sand. It is the sand.'],
  [T_SOB, 2.4, 'Ya habibi... bomboclaat.'],
  [T_WORK, 3.0, 'BOMBOCLAAT!\nYalla yalla, get back to work!'],
  [G0 + BOSS_HABIBI, 1.1, 'Ya habibi!'],
];
const Subtitle: React.FC<{t: number}> = ({t}) => {
  const s = SUBS.find(([a, d]) => t >= a && t < a + d);
  return s ? (
    <div style={{position: 'absolute', bottom: 330, left: 30, right: 30, textAlign: 'center', whiteSpace: 'pre-line', fontFamily: FONT, fontWeight: 800, fontSize: 50, color: '#fff', WebkitTextStroke: '2px #000', textShadow: '0 3px 10px rgba(0,0,0,.8)'}}>{s[2]}</div>
  ) : null;
};
export const Card0: React.FC<{text: string}> = ({text}) => (
  <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', fontFamily: SERIF, fontStyle: 'italic', color: '#fff', fontSize: 90}}>{text}</AbsoluteFill>
);

export const GayCampPart2: React.FC = () => {
  const frame = useCurrentFrame();
  const t = frame / P2_FPS;
  const card = t >= T_D4 && t < A0 ? 'Day 4' : t >= T_D5 && t < D0 ? 'Day 5' : t >= T_D6 && t < E0 ? 'Day 6' : t >= T_D7 && t < G0 ? 'Day 7' : null;
  let cap: [string, boolean][] | null = null;
  let counter: [number, string] | null = null;
  if (t < T_D4) {
    cap = [['Part 2. ', false], ['How', true], [' did this happen?', false]];
    counter = [5, 'DAY 7'];
  } else if (t >= A0 && t < T_D5) {
    cap = [['Day 4. ', false], ['The leader cracks.', true]];
    counter = [t >= T_MIRROR ? 1 : 0, 'DAY 4'];
  } else if (t >= D0 && t < T_D6) {
    cap = [['Day 5. ', false], ['Act normal.', true]];
    counter = [1, 'DAY 5'];
  } else if (t >= E0 && t < T_D7) {
    cap = [['Day 6. ', false], ["Who's next?", true]];
    counter = [queueCount(t), 'DAY 6'];
  } else if (t >= G0 && t < T_BABE) {
    cap = [['Day 7. ', false], ['Runway night.', true]];
    counter = [5, 'DAY 7'];
  } else if (t >= T_BABE) {
    cap = [['Part 3?', true]];
    counter = [5, 'DAY 7'];
  }
  const A = (src: string, at: number, volume = 1.3, extra: {startFrom?: number; dur?: number; loop?: boolean} = {}) => (
    <Sequence key={src + at} from={F(at)} durationInFrames={extra.dur ? F(extra.dur) : undefined}>
      <Audio src={staticFile(src)} volume={volume} startFrom={extra.startFrom} loop={extra.loop} />
    </Sequence>
  );
  return (
    <AbsoluteFill style={{backgroundColor: '#000'}}>
      <AbsoluteFill style={{filter: 'contrast(1.12) saturate(1.2)'}}>
        <Sequence from={0} durationInFrames={F(T_D4)}>
          <ShotRunway from={HOOK_FROM} />
        </Sequence>
        <Sequence from={F(A0)} durationInFrames={F(B0) - F(A0)}>
          <ShotFire />
        </Sequence>
        <Sequence from={F(B0)} durationInFrames={F(C0) - F(B0)}>
          <ShotDoor />
        </Sequence>
        <Sequence from={F(C0)} durationInFrames={F(T_D5) - F(C0)}>
          <ShotSalon />
        </Sequence>
        <Sequence from={F(D0)} durationInFrames={F(T_D6) - F(D0)}>
          <ShotCampDay />
        </Sequence>
        <Sequence from={F(E0)} durationInFrames={F(T_D7) - F(E0)}>
          <ShotQueue />
        </Sequence>
        <Sequence from={F(G0)}>
          <ShotRunway />
        </Sequence>
      </AbsoluteFill>
      {card ? <Card0 text={card} /> : null}
      <Grade frame={frame} />
      {counter ? <Counter2 n={counter[0]} day={counter[1]} /> : null}
      {cap ? <Caption parts={cap} /> : null}
      <Subtitle t={t} />
      {/* score + sound */}
      <Audio src={staticFile('gaycamp2/music.wav')} volume={0.6} />
      {A('gaycamp/cheer.wav', 0, 0.6, {dur: T_D4})}
      {A('gaycamp2/serve.mp3', RUN_SERVE - HOOK_FROM, 1.3, {dur: T_D4 - (RUN_SERVE - HOOK_FROM)})}
      {A('gaycamp/scratch.wav', T_D4 - 0.15, 0.5)}
      {A('gaycamp/wind.wav', T_D4, 0.5, {dur: 0.5})}
      {A('gaycamp2/crackle.wav', A0, 0.6)}
      {A('gaycamp2/split.mp3', T_SPLIT, 1.4)}
      {A('ep4/twinkle.wav', 4.4, 0.3)}
      {A('gaycamp2/knock.wav', T_KNOCK, 0.9)}
      {A('gaycamp2/knock.wav', T_KNOCK + 0.3, 0.9)}
      {A('gaycamp2/creak.wav', T_OPEN, 0.6)}
      {A('gaycamp2/wellwell.mp3', T_WELL)}
      {A('gaycamp2/fixit.mp3', T_FIX)}
      {A('gaycamp2/sit.mp3', T_SIT)}
      {A('gaycamp2/drip.wav', C0 + 0.2, 0.7)}
      {A('gaycamp2/drip.wav', C0 + 0.55, 0.7)}
      {A('gaycamp2/dryer.wav', C0 + 0.9, 0.45)}
      {A('gaycamp2/volume.mp3', T_VOL)}
      {A('ep4/twinkle.wav', T_GLAM, 0.5)}
      {A('gaycamp2/leader-bc.mp3', T_SOB, 0.9)}
      {A('gaycamp2/boss.mp3', T_BOSS)}
      {A('gaycamp2/sand.mp3', T_SAND)}
      {A('gaycamp2/lavender.mp3', T_LAV)}
      {A('gaycamp2/backtowork.mp3', T_WORK, 1.2)}
      {A('gaycamp2/crickets.wav', E0, 0.5)}
      {A('gaycamp2/creak.wav', T_NEXT - 0.35, 0.5)}
      {A('gaycamp2/next.mp3', T_NEXT)}
      {A('gaycamp2/first.mp3', T_FIRST, 1.2)}
      {TICKS.map((at) => A('gaycamp2/tick.wav', at, 0.6))}
      {A('gaycamp2/bogo.mp3', T_BOGO)}
      {A('gaycamp/cheer.wav', G0, 0.55, {dur: H0 - G0})}
      {A('gaycamp2/serve.mp3', G0 + RUN_SERVE)}
      {A('gaycamp2/boss-habibi.mp3', G0 + BOSS_HABIBI, 1.4)}
      {A('ep4/twinkle.wav', G0 + 1.9, 0.4)}
      {A('gaycamp2/truck.wav', H0, 0.7)}
      {A('gaycamp/scratch.wav', H0 + 0.35, 0.6)}
      {A('gaycamp2/rival.mp3', T_RIVAL, 1.4)}
      {A('gaycamp2/babe.mp3', T_BABE)}
      {void rnd}
      {void cylG}
    </AbsoluteFill>
  );
};
