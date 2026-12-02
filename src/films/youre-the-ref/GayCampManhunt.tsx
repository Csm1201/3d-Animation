/**
 * "What if a really gay guy spawned in the Taliban? PART 2": the manhunt.
 * Script: docs/scripts/what-if-gay-guy-spawned-in-taliban-part-2-screenplay.md
 * The camp hunts him; a fighter finds him in a barrel and takes him for his mate "Gary"; he searches for himself;
 * the boss questions him and he gives himself away; a puff of glitter and he's gone.
 * No religion; rifles held low, never aimed at him; he's never hurt; he gets the last laugh.
 */
import React from 'react';
import {AbsoluteFill, Audio, Freeze, Sequence, getInputProps, staticFile, useCurrentFrame} from 'remotion';
import {BackSide, CanvasTexture, DoubleSide, LatheGeometry, TorusGeometry, Vector2, ConeGeometry, IcosahedronGeometry, MeshBasicMaterial, MeshStandardMaterial, DodecahedronGeometry} from 'three';
import {BodySpec, idleSpec} from '../../core/sportPoses';
import {Cam} from '../../character3d/stage';
import {Style} from '../../character3d/Worker3D';
import {Actor, armsUp, runAlong} from './Episode2';
import {handLocal} from './Episode4';
import {FONT} from './Overlays';
import {Barrel, Camp, Caption, Grade, HIM, House, JOY, MEN, Palm, Rifle, SITTING, SMUG, STARE, Truck, boxG, clamp01, cylG, faceAt, flat, glowM, keep, lerp, planeG, rugTex, smooth, v3} from './GayCampExample';
import {BOSS, BOSS_SCALE, Card, Card0, SHOUT, Shot, Spark, mouth, talking, textTex, yawTo} from './GayCampPart2';

export const MH_FPS = 30;
const F = (s: number) => Math.round(s * MH_FPS);
export const MH_FRAMES = F(49.0);

// ---------------------------------------------------------------- timeline (s)
const T_D4 = 1.5; // "Day 4" card
const A0 = 1.9; // camp: the WANTED poster
const T_SLAP = 2.3;
const T_FIND = 2.6; // boss: "Find him. Yalla!" (1.49)
const T_YES = 4.3; // fighters: "Yes, boss!" (1.04)
const B0 = 5.6; // the village: the barrel
const T_LID = 6.4; // lid off: him inside
const T_GARY_F = 7.1; // fighter: "Gary! What are you doing in a barrel? Boss wants everyone searching. Yalla!" (5.28)
const T_GARY = 12.6; // him (fake deep): "...Yes. Me. Gary. Very normal. Coming." (3.76)
const T_OUT = 14.4; // hauled out of the barrel
const T_TORCH = 15.6; // handed a torch, looks at camera
const T_D5 = 17.4;
const C0 = 17.8; // search montage
const T_PEBBLE = 18.25; // "Not here!" (0.89)
const C1 = 19.3; // beat 2: points at the mountains
const T_WAY = 19.6; // "I saw him go THAT way!" (1.70)
const C2 = 21.8; // beat 3: the feather
const T_CATCH = 22.6; // fighter catches it
const T_EVID = 23.0; // "Evidence! He's close!" (1.88)
const T_HM = 25.15; // fighter: "...Hm." (0.47)
const C3 = 25.8; // beat 4: the boa tail
const T_TAIL = 26.3;
const T_D6 = 27.6;
const E0 = 28.0; // the questioning tent
const T_DESC = 28.5; // boss: "You. Describe the gay man." (1.85)
const T_UGLY = 30.6; // him (deep): "Short. Ugly. Bad skin." (2.82)
const T_SLIDE = 33.45; // the poster slides across
const T_THIS = 33.9; // boss: "...This man?" (0.84)
const T_CRACK = 35.5; // him, cracking: "Well... the cheekbones are nice. And the skin... flawless, actually..." (4.91)
const T_LEAP = 40.4; // he leaps up: "...and that outfit? It SERVED!" (2.32)
const T_DROP = 41.3; // the fake beard drops onto the table
const T_SCRATCH = 42.85;
const T_BC = 43.4; // boss: "...BOMBOCLAAT." (1.12)
const T_SHADES = 44.7; // shades on
const T_KISS = 45.1;
const T_POOF = 45.45; // pink glitter puff
const T_BYE = 45.75; // "Mwah! Bye, Gary's friends!" (2.12)
const T_END = 49.0;
const HOOK_T = T_LEAP + 0.12; // the hook plays the leap from here (mid-motion on frame 0)
const SERVED_FROM = 0.45; // the hook's cut of the line: "...outfit? It SERVE—"

// ---------------------------------------------------------------- cast
/** Him in disguise: no shades, no boa on show, plain robe, black turban (the fake beard is a separate prop so it can peel off). */
// his "disguise" is still too styled to blend in: a crisp cream robe with hot-pink trim, a pink turban band,
// and a glossy fake beard with a braid and a pink bead, against the fighters' dull beige
export const STYLED = (shades: boolean): Style => ({
  ...HIM(shades),
  boa: undefined,
  kit: {...HIM(shades).kit!, shirt: '#f3ede2', trim: '#ff4fa8'},
  hat: {kind: 'turban', color: '#1a1a1c', band: '#ff4fa8'},
});
const GARY: Style = {...STYLED(false), hair: '#141012', beard: true, beardLong: true, beardGlam: true};
const BARE: Style = STYLED(false);
const GARY_SHADES: Style = STYLED(true);
const POSTER_LOOK = HIM(true);

// ---------------------------------------------------------------- props
/** The big fake black beard: a cheek-to-cheek pad and a long point, hinged on his left cheek so it can peel. */
const beardM = () => flat('#141012', 0.9);
const FakeBeardMesh: React.FC = () => (
  <group>
    <mesh geometry={boxG(0.05, 0.08, 0.15)} material={beardM()} castShadow />
    <mesh geometry={keep('fbCone', () => new ConeGeometry(0.065, 0.24, 6))} material={beardM()} position={[0, -0.15, 0]} rotation={[Math.PI, 0, 0]} castShadow />
  </group>
);
/** On his face: peel 0 = stuck on, 1 = hanging off one cheek. */
const FakeBeard: React.FC<{pose: Parameters<typeof handLocal>[0]; peel: number}> = ({pose, peel}) => {
  const p = faceAt(pose, -0.85, 0.95, 0.55);
  return (
    <group position={p} rotation={[0.4 + peel * 0.9, 0, 0.2]}>
      <FakeBeardMesh />
    </group>
  );
};
export const posterTex = () =>
  textTex('wanted', 200, 260, (g) => {
    g.fillStyle = '#efe2c2';
    g.fillRect(0, 0, 200, 260);
    g.fillStyle = '#3a2a1a';
    g.font = 'bold 40px Georgia, serif';
    g.textAlign = 'center';
    g.fillText('WANTED', 100, 46);
    // his face: turban, pink shades, pink boa
    g.fillStyle = '#e6b48e';
    g.beginPath();
    g.arc(100, 130, 42, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#1a1a1c';
    g.fillRect(56, 78, 88, 26);
    g.fillStyle = '#ff4fa8';
    g.fillRect(64, 118, 32, 14);
    g.fillRect(104, 118, 32, 14);
    g.fillRect(96, 122, 8, 4);
    g.strokeStyle = '#b0503a';
    g.lineWidth = 4;
    g.beginPath();
    g.arc(100, 148, 12, 0.15 * Math.PI, 0.85 * Math.PI);
    g.stroke();
    g.fillStyle = '#ff6ec7';
    for (let k = 0; k < 9; k++) {
      g.beginPath();
      g.arc(40 + k * 15, 190 + 6 * Math.sin(k * 1.7), 11, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = '#3a2a1a';
    g.font = 'bold 22px Georgia, serif';
    g.fillText('REWARD', 100, 240);
  });
const Torch: React.FC<{on?: boolean}> = ({on = true}) => (
  <group rotation={[0, 0, -0.4]}>
    <mesh geometry={cylG(0.025, 0.02, 0.22, 8)} material={flat('#2a2a2e', 0.4, 0.5)} position={[0.08, 0, 0]} rotation={[0, 0, Math.PI / 2]} />
    {on ? <mesh geometry={keep('tbulb', () => new IcosahedronGeometry(0.03, 0))} material={glowM('#fff3c4', 3)} position={[0.2, 0, 0]} /> : null}
  </group>
);
const Feather: React.FC = () => (
  <group>
    <mesh geometry={keep('feather', () => new ConeGeometry(0.03, 0.16, 5))} material={flat('#ff6ec7', 0.7)} rotation={[0, 0, 0.6]} />
  </group>
);
const BoaTail: React.FC<{k: number}> = ({k}) => (
  <group>
    {Array.from({length: 4}, (_, i) => (
      <mesh key={i} geometry={keep('boaBall', () => new IcosahedronGeometry(0.045, 0))} material={flat('#ff6ec7', 0.9)} position={[0.04 + i * 0.06 * k, -0.02 - i * 0.05 * k, 0]} />
    ))}
  </group>
);
const pebbleG = keep('pebble', () => new DodecahedronGeometry(0.05, 0));
export const holdLow = (pose: Parameters<typeof handLocal>[0]) => (
  <group position={handLocal(pose, false).add(v3(0, 0, -0.15))} rotation={[0, 0, -1.3]}>
    <Rifle />
  </group>
);

// ---------------------------------------------------------------- sets
export const Post: React.FC<{x: number; z: number; poster: boolean}> = ({x, z, poster}) => (
  <group position={[x, 0, z]}>
    <mesh geometry={boxG(0.12, 2.1, 0.12)} material={flat('#5a3e26')} position={[0, 1.05, 0]} castShadow />
    {poster ? (
      <group position={[0, 1.45, 0.07]}>
        <Card tex={posterTex} w={0.5} h={0.65} />
      </group>
    ) : null}
  </group>
);
export const Village: React.FC<{t: number}> = ({t}) => (
  <group>
    <Camp t={t} />
    <House x={-4.2} z={-4.5} w={3.6} h={2.6} d={3} c={1} />
    <House x={3.6} z={-5.2} w={4} h={2.8} d={3} c={2} />
    <Palm x={-2.4} z={-2.6} s={0.9} t={t} i={3} />
    <Truck x={3.4} z={-1.6} ry={0.4} />
    <Barrel x={-1.5} z={-1.2} c="#3f5a6a" />
    <Barrel x={-1.0} z={-1.7} c="#7a3a2a" />
    <mesh geometry={boxG(0.7, 0.55, 0.6)} material={flat('#8a6a44')} position={[1.5, 0.28, -0.7]} castShadow />
    <mesh geometry={boxG(0.6, 0.5, 0.5)} material={flat('#9a7a50')} position={[1.6, 0.8, -0.75]} rotation={[0, 0.3, 0]} castShadow />
  </group>
);
const tentShell = keep('mhTent', () => new ConeGeometry(3.4, 4.2, 6, 1, true));
const tentMat = keep('mhTentM', () => new MeshStandardMaterial({color: '#5e4630', roughness: 0.95, flatShading: true, side: BackSide}));
/** The questioning tent: a bare bulb swinging on its cord, a table between two stools. */
const Tent: React.FC<{t: number}> = ({t}) => {
  const sw = 0.35 * Math.sin(t * 1.9);
  return (
    <group>
      <mesh geometry={tentShell} material={tentMat} position={[0, 2.1, 0]} />
      <mesh geometry={planeG} material={flat('#3e2e22', 0.95)} rotation={[-Math.PI / 2, 0, 0]} scale={[10, 10, 1]} receiveShadow />
      <mesh geometry={planeG} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]} scale={[2.6, 1.8, 1]} receiveShadow>
        <meshStandardMaterial map={rugTex(1)} roughness={0.9} />
      </mesh>
      <group position={[0, 3.1, 0]} rotation={[sw * 0.6, 0, sw]}>
        <mesh geometry={cylG(0.006, 0.006, 1.2, 4)} material={flat('#111')} position={[0, -0.6, 0]} />
        <mesh geometry={keep('bareBulb', () => new IcosahedronGeometry(0.07, 1))} material={glowM('#fff1c0', 4)} position={[0, -1.25, 0]} />
      </group>
    </group>
  );
};
const TentLights: React.FC<{t: number}> = ({t}) => {
  const sw = 0.35 * Math.sin(t * 1.9);
  return <pointLight position={[Math.sin(sw) * 1.25, 3.1 - 1.25 * Math.cos(sw), 0]} intensity={9} distance={7} color="#ffe6b0" castShadow />;
};
const Table: React.FC = () => (
  <group>
    <mesh geometry={boxG(0.9, 0.06, 0.7)} material={flat('#6a4a2e')} position={[0, 0.74, 0]} castShadow receiveShadow />
    {[[-0.4, -0.3], [0.4, -0.3], [-0.4, 0.3], [0.4, 0.3]].map(([a, b], k) => (
      <mesh key={k} geometry={boxG(0.05, 0.72, 0.05)} material={flat('#5a3e26')} position={[a, 0.36, b]} />
    ))}
    <mesh geometry={boxG(0.4, 0.42, 0.4)} material={flat('#4a3626')} position={[-0.8, 0.21, 0]} castShadow />
    <mesh geometry={boxG(0.4, 0.42, 0.4)} material={flat('#4a3626')} position={[0.8, 0.21, 0]} castShadow />
  </group>
);

// ---------------------------------------------------------------- A: Day 4, WANTED
const ShotWanted: React.FC = () => {
  const frame = useCurrentFrame();
  const t = frame / MH_FPS + A0;
  const slap = smooth(clamp01((t - T_SLAP + 0.25) / 0.25));
  const scatter = smooth(clamp01((t - T_YES - 0.7) / 0.8));
  const cam: Cam = {position: v3(lerp(0.6, 0.3, smooth(clamp01((t - A0) / 3))), 1.55, lerp(4.0, 3.4, smooth(clamp01((t - A0) / 3)))), target: v3(-0.1, 1.3, -0.6), fov: 48};
  const POS = [[-1.5, -0.3], [1.5, -0.2], [-1.1, 0.6], [1.2, 0.7]];
  return (
    <Shot cam={cam} sky="#f0b47a" fog={[20, 90]} set={<Camp t={t} />}>
      <Post x={-0.55} z={-0.9} poster={t > T_SLAP} />
      <Actor
        scale={BOSS_SCALE}
        style={BOSS('frizz')}
        x={0.3}
        z={-0.4}
        yaw={t < T_FIND + 0.2 ? yawTo(-0.8, -0.5) : -Math.PI / 2}
        spec={{...idleSpec(frame, 0.2), lean: -4, nearArm: t < T_SLAP + 0.3 ? [lerp(30, 95, slap), lerp(60, 10, slap)] : t < T_FIND + 1.4 ? [60 + 20 * Math.sin(t * 7), 40] : [26, 58], farArm: [22, 40]}}
        frame={frame}
        look={{...SHOUT, mouthOpen: talking(t, T_FIND, 1.5) ? 0.4 + 0.3 * Math.abs(Math.sin(t * 11)) : 0.1, mouth: talking(t, T_FIND, 1.5) ? 'open' : 'flat'}}
      />
      {MEN.map((m, i) => {
        const [x0, z0] = POS[i];
        const dirx = x0 < 0 ? -1 : 1;
        const x = x0 + dirx * scatter * 4;
        const z = z0 + scatter * (i < 2 ? -2 : 1.5);
        return (
          <Actor
            key={i}
            style={m.st}
            x={x}
            z={z}
            yaw={scatter > 0 ? yawTo(dirx, i < 2 ? -0.5 : 0.4) : yawTo(0.2 - x0, -0.4 - z0)}
            spec={scatter > 0 ? {...runAlong((tt) => ({x: x0 + dirx * 4 * smooth(clamp01((tt - T_YES - 0.7) / 0.8)), z: z0}), t, 0.5).spec} : {...idleSpec(frame + i * 9, 0.2), lean: 4, nearArm: [26, 58], farArm: [48, 34]}}
            frame={frame + i * 9}
            look={{...STARE, brows: -0.6, browLift: -0.2, mouth: talking(t, T_YES, 1.05) ? 'open' : 'flat', mouthOpen: 0.4, pupils: undefined}}
          >
            {holdLow}
          </Actor>
        );
      })}
    </Shot>
  );
};

// ---------------------------------------------------------------- B: the barrel
const BARREL = {x: 0.3, z: 0.0};
// ---------------------------------------------------------------- a proper wooden barrel
export const BH = 0.95; // height
export const brad = (y: number) => 0.41 + 0.07 * Math.sin((Math.PI * y) / BH); // bulging middle
const staveTex = (dark: number) =>
  keep('staveTex' + dark, () => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 64;
    const g = c.getContext('2d')!;
    const n = 16;
    for (let i = 0; i < n; i++) {
      const k = 0.85 + 0.15 * Math.sin(i * 2.7) * Math.cos(i * 1.3);
      const r = Math.round(150 * k * dark), gg = Math.round(96 * k * dark), b = Math.round(52 * k * dark);
      g.fillStyle = `rgb(${r},${gg},${b})`;
      g.fillRect((i * c.width) / n, 0, c.width / n, c.height);
      g.fillStyle = `rgba(40,22,10,${0.9 * dark})`;
      g.fillRect((i * c.width) / n, 0, 3, c.height);
      g.fillStyle = 'rgba(255,230,190,0.08)';
      g.fillRect((i * c.width) / n + 6, 0, 4, c.height);
    }
    const t = new CanvasTexture(c);
    t.anisotropy = 4;
    return t;
  });
export const barrelOuterG = keep('barrelOuterG', () => {
  const pts: Vector2[] = [];
  for (let i = 0; i <= 12; i++) pts.push(new Vector2(brad((i / 12) * BH), (i / 12) * BH));
  return new LatheGeometry(pts, 32);
});
export const barrelInnerG = keep('barrelInnerG', () => {
  const pts: Vector2[] = [];
  for (let i = 12; i >= 0; i--) pts.push(new Vector2(brad((i / 12) * BH) - 0.035, 0.04 + (i / 12) * (BH - 0.04)));
  return new LatheGeometry(pts, 32);
});
export const barrelRimG = keep('barrelRimG', () => new TorusGeometry(brad(BH) - 0.017, 0.02, 6, 32));
export const hoopG = (y: number) => keep('hoop' + y, () => new TorusGeometry(brad(y) + 0.006, 0.022, 6, 32));
export const woodM = keep('barrelWoodM', () => new MeshStandardMaterial({map: staveTex(1), roughness: 0.85, metalness: 0}));
export const woodInM = keep('barrelWoodInM', () => new MeshStandardMaterial({map: staveTex(0.45), roughness: 0.95, metalness: 0, side: DoubleSide}));
export const hoopM = keep('barrelHoopM', () => new MeshStandardMaterial({color: '#2e2a26', roughness: 0.45, metalness: 0.7}));
export const lidG = keep('barrelLidG', () => cylG(brad(BH) + 0.01, brad(BH) + 0.01, 0.045, 32));
export const lidM = keep('barrelLidM', () => new MeshStandardMaterial({map: staveTex(0.9), roughness: 0.85}));
const WoodBarrel: React.FC<{lid: number}> = ({lid}) => (
  <group position={[BARREL.x, 0, BARREL.z]}>
    <mesh geometry={barrelOuterG} material={woodM} castShadow receiveShadow />
    <mesh geometry={barrelInnerG} material={woodInM} receiveShadow />
    <mesh geometry={cylG(brad(0.04) - 0.03, brad(0.04) - 0.03, 0.02, 24)} material={hoopM} position={[0, 0.05, 0]} />
    <mesh geometry={barrelRimG} material={lidM} position={[0, BH, 0]} rotation={[Math.PI / 2, 0, 0]} />
    {[0.1, 0.3, BH - 0.3, BH - 0.1].map((y) => (
      <mesh key={y} geometry={hoopG(y)} material={hoopM} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow />
    ))}
    {/* the lid: lifted, tipped and dropped at its foot */}
    <group position={[lerp(0, -0.75, lid), lerp(BH + 0.02, 0.03, lid) + Math.sin(lid * Math.PI) * 0.35, lerp(0, -0.45, lid)]} rotation={[Math.sin(lid * Math.PI) * 1.2, 0, lerp(0, Math.PI * 2, lid)]}>
      <mesh geometry={lidG} material={lidM} castShadow />
      <mesh geometry={boxG(0.06, 0.03, 0.5)} material={hoopM} position={[0, 0.035, 0]} />
    </group>
  </group>
);
const ShotBarrel: React.FC = () => {
  const frame = useCurrentFrame();
  const t = frame / MH_FPS + B0;
  const lid = smooth(clamp01((t - T_LID) / 0.3));
  const recog = smooth(clamp01((t - (T_GARY_F - 0.2)) / 0.3));
  // climbing out: push up on the rim, swing a leg over and sit on the edge, then the other leg, drop down
  const CLIMB = 1.15;
  const cl = clamp01((t - T_OUT) / CLIMB);
  const out = smooth(cl);
  const ca = smooth(clamp01(cl / 0.35));
  const cb = smooth(clamp01((cl - 0.35) / 0.3));
  const cd = smooth(clamp01((cl - 0.65) / 0.35));
  const climbing = t >= T_OUT && cl < 1;
  const DIR = {x: 0.196, z: 0.981};
  const reach = 0.36 * cb + 0.42 * cd;
  const torch = t > T_TORCH;
  const lookCam = t > T_TORCH + 0.4;
  const fx = lerp(-1.6, -0.55, smooth(clamp01((t - B0) / 0.7)));
  const himTalk = talking(t, T_GARY, 3.7);
  const fTalk = talking(t, T_GARY_F, 4.85);
  // two angles: over the fighter's shoulder onto the barrel, then the two-shot as he climbs out
  const cam: Cam =
    t < T_OUT - 0.1
      ? {position: v3(-0.75, 1.4, 2.6), target: v3(-0.05, 1.0, 0), fov: 46}
      : {position: v3(1.35, 1.5, 3.2), target: v3(0.0, 1.15, 0.2), fov: 46};
  const hx = BARREL.x + DIR.x * reach;
  const hz = BARREL.z + DIR.z * reach;
  const hy = t < T_OUT ? lerp(-0.9, -0.5, smooth(clamp01((t - T_LID - 0.15) / 0.25))) : lerp(lerp(lerp(-0.5, -0.12, ca), 0.06, cb), 0, cd) + Math.sin(cd * Math.PI) * 0.32;
  return (
    <Shot cam={cam} sky="#a9cbe6" fog={[25, 110]} set={<Village t={t} />}>
      <WoodBarrel lid={lid} />
      {/* him crouched in the barrel, then out */}
      <Actor
        style={GARY}
        x={hx}
        z={hz}
        y={hy}
        yaw={lookCam ? yawTo(0.1, 1) : climbing ? yawTo(DIR.x, DIR.z) : yawTo(-1, 0.25)}
        spec={climbing ? {...idleSpec(frame, 0.2), lean: lerp(lerp(14, 6, cb), 2, cd), near: {thigh: lerp(100 * cb, 10, cd), knee: lerp(100 * cb, 10, cd)}, far: {thigh: 95 * Math.sin(cd * Math.PI), knee: 100 * Math.sin(cd * Math.PI)}, nearArm: cb < 0.5 ? [18, 135] : [lerp(10, 40, cd), 20], farArm: cb < 0.5 ? [18, 135] : [lerp(10, 30, cd), 25]} : t < T_OUT ? {...idleSpec(frame, 0.1), lean: -4, headTilt: -12, nearArm: [18, 135], farArm: [18, 135]} : {...idleSpec(frame, 0.2), lean: -2, nearArm: torch ? [70, 40] : [26, 58], farArm: [22, 40]}}
        frame={frame}
        look={lookCam ? {...STARE, brows: 0.8, browLift: 0.6, mouth: 'flat', pupils: 0.9} : t < T_GARY_F ? {...STARE, brows: 1, browLift: 1, mouth: 'open', mouthOpen: 0.3, pupils: 0.55} : {...SMUG, mouth: 'flat', brows: -0.3, ...mouth(t, himTalk, 9)}}
      >
        {(pose) => (
          <group>
            
            {torch ? (
              <group position={handLocal(pose, false)}>
                <Torch />
              </group>
            ) : null}
          </group>
        )}
      </Actor>
      {/* the fighter: suspicious, then he recognises "Gary" */}
      <Actor
        style={MEN[1].st}
        x={t > T_OUT ? lerp(fx, -0.35, out) : fx}
        z={0.15}
        yaw={yawTo(1, -0.1)}
        spec={t > T_TORCH - 0.3 && t < T_TORCH + 0.5 ? {...idleSpec(frame, 0.2), nearArm: [85, 10], farArm: [26, 58]} : t > T_OUT - 0.2 && t < T_OUT + 1.0 ? {...idleSpec(frame, 0.2), lean: 8, nearArm: [95, 20], farArm: [26, 58]} : t > T_OUT + 1.0 && t < T_TORCH - 0.3 ? {...idleSpec(frame, 0.2), nearArm: [150, 120], farArm: [26, 58]} : {...idleSpec(frame, 0.2), lean: t > T_LID && t < T_GARY_F ? 10 : 2, nearArm: lid < 1 && t > T_LID - 0.3 ? [80, 30] : [26, 58], farArm: [48, 34]}}
        frame={frame}
        look={recog > 0 ? {...JOY, mouthOpen: fTalk ? 0.2 + 0.35 * Math.abs(Math.sin(t * 11)) : 0.3} : {...STARE, brows: -0.8, browLift: -0.3, mouth: 'flat', pupils: 0.8}}
      >
        {(pose) => (t > T_TORCH - 0.3 && t < T_TORCH ? <group position={handLocal(pose, true)}><Torch on={false} /></group> : null)}
      </Actor>
      {/* other fighters searching in the background */}
      {t > T_OUT - 0.1 && [3].map((i) => ({k: 1, i})).map(({i, k}) => (
        <Actor key={i} style={MEN[i].st} x={k ? 2.6 : -2.6} z={k ? -3.6 : -3.4} yaw={k ? Math.PI * 0.7 : 0.4} spec={{...idleSpec(frame + i * 7, 0.2), lean: 18, nearArm: [26, 58], farArm: [48, 34]}} frame={frame + i * 7} look={STARE}>
          {holdLow}
        </Actor>
      ))}
    </Shot>
  );
};

// ---------------------------------------------------------------- C: Day 5, searching for himself
const ShotSearch: React.FC = () => {
  const frame = useCurrentFrame();
  const t = frame / MH_FPS + C0;
  const beat = t < C1 ? 0 : t < C2 ? 1 : t < C3 ? 2 : 3;
  let cam: Cam;
  let kids: React.ReactNode;
  if (beat === 0) {
    // he lifts a pebble the size of a coin
    const lift = smooth(clamp01((t - C0 - 0.2) / 0.3));
    cam = {position: v3(1.2, 0.85, 2.1), target: v3(0.1, 0.75, 0), fov: 44};
    kids = (
      <Actor style={GARY} x={0} z={0} yaw={yawTo(1, 0.6)} spec={{...idleSpec(frame, 0.2), lean: 12, headTilt: -14, near: {thigh: 70, knee: 110}, far: {thigh: 60, knee: 100}, nearArm: [lerp(70, 95, lift), 10], farArm: [40, 40]}} y={-0.32} frame={frame} look={{...STARE, brows: 0.6, browLift: 0.6, ...mouth(t, talking(t, T_PEBBLE, 0.9), 10)}}>
        {(pose) => (
          <group>
            
            <mesh geometry={pebbleG} material={flat('#a08868')} position={handLocal(pose, false)} castShadow />
          </group>
        )}
      </Actor>
    );
  } else if (beat === 1) {
    // he points the whole squad at the mountains; they run off, he smirks
    const run = smooth(clamp01((t - (T_WAY + 1.0)) / 1.0));
    cam = {position: v3(0.4, 1.6, 3.6), target: v3(-0.2, 1.3, -1.0), fov: 48};
    kids = (
      <group>
        <Actor style={GARY} x={0.6} z={0.6} yaw={t > T_WAY + 1.4 ? yawTo(0, 1) : yawTo(-0.6, -1)} spec={{...idleSpec(frame, 0.2), lean: -3, nearArm: t < T_WAY + 1.4 ? [155, 5] : [26, 58], farArm: [22, 40]}} frame={frame} look={t > T_WAY + 1.4 ? {...SMUG, mouth: 'grin', yaw: 15} : {...SHOUT, mouthOpen: talking(t, T_WAY, 1.7) ? 0.3 + 0.3 * Math.abs(Math.sin(t * 12)) : 0.2}}>
          
        </Actor>
        {MEN.map((m, i) => {
          const x0 = -1.4 + i * 0.75;
          const path = (tt: number) => ({x: x0 - 0.6 * smooth(clamp01((tt - T_WAY - 1.0) / 1.0)), z: -0.2 - 6 * smooth(clamp01((tt - T_WAY - 1.0) / 1.0))});
          const rr = runAlong(path, t, 0.6);
          return (
            <Actor key={i} style={m.st} x={rr.pos.x} z={rr.pos.z} yaw={run > 0.02 ? rr.yaw : yawTo(0.6 - x0, 0.8)} spec={run > 0.02 ? rr.spec : {...idleSpec(frame + i * 7, 0.2), nearArm: [26, 58], farArm: [48, 34]}} frame={frame + i * 7} look={{...STARE, brows: 0.5, mouth: 'flat', pupils: undefined}}>
              {holdLow}
            </Actor>
          );
        })}
      </group>
    );
  } else if (beat === 2) {
    // a pink feather floats out of his robe; a fighter catches it; he snatches it back
    const fl = clamp01((t - C2 - 0.15) / 0.65);
    const snatch = smooth(clamp01((t - (T_EVID - 0.15)) / 0.2));
    cam = {position: v3(0.1, 1.55, 2.4), target: v3(0.0, 1.35, 0), fov: 44};
    const caught = t > T_CATCH;
    const fpos: [number, number, number] = !caught ? [0.45 - fl * 0.55, 1.25 + 0.15 * Math.sin(fl * 9), 0.15] : [0, 0, 0];
    kids = (
      <group>
        {!caught ? (
          <group position={fpos} rotation={[0, 0, Math.sin(t * 9) * 0.6]}>
            <Feather />
          </group>
        ) : null}
        <Actor style={GARY} x={0.55} z={0} yaw={yawTo(-1, 0.15)} spec={{...idleSpec(frame, 0.2), lean: snatch > 0 ? 6 : 0, nearArm: snatch > 0 ? [lerp(26, 110, snatch), 20] : [26, 58], farArm: [22, 40]}} frame={frame} look={t < T_CATCH + 0.3 ? {...STARE, brows: 1, browLift: 1, mouth: 'open', mouthOpen: 0.3, pupils: 0.55} : {...SHOUT, brows: 0.2, mouthOpen: talking(t, T_EVID, 1.85) ? 0.3 + 0.3 * Math.abs(Math.sin(t * 12)) : 0.2}}>
          {(pose) => (
            <group>
              
              {snatch >= 1 ? (
                <group position={handLocal(pose, false).add(v3(0, 0.08, 0))}>
                  <Feather />
                </group>
              ) : null}
            </group>
          )}
        </Actor>
        <Actor style={MEN[2].st} x={-0.55} z={0.05} yaw={yawTo(1, -0.1)} spec={{...idleSpec(frame, 0.2), nearArm: caught && snatch < 1 ? [100, 30] : [26, 58], farArm: [48, 34]}} frame={frame} look={t > T_HM - 0.2 ? {...STARE, brows: -0.9, browLift: -0.4, mouth: 'flat', pupils: 0.7, yaw: -10} : {...STARE, brows: 0.3, mouth: 'flat', pupils: 0.7}}>
          {(pose) => (
            <group>
              {caught && snatch < 1 ? (
                <group position={handLocal(pose, false).add(v3(0, 0.1, 0))}>
                  <Feather />
                </group>
              ) : null}
              <group position={handLocal(pose, true).add(v3(0, 0, -0.15))} rotation={[0, 0, -1.3]}>
                <Rifle />
              </group>
            </group>
          )}
        </Actor>
      </group>
    );
  } else {
    // walking in a line; the boa slides out of his sleeve; he stuffs it back and whistles
    const lt = t - C3;
    const tail = t > T_TAIL && t < T_TAIL + 1.1 ? Math.sin(clamp01((t - T_TAIL) / 1.1) * Math.PI) : 0;
    cam = {position: v3(-0.4 + lt * 0.75, 1.45, 3.0), target: v3(-0.4 + lt * 0.75, 1.15, 0), fov: 46};
    kids = (
      <group>
        {[MEN[0], null, MEN[2], MEN[3]].map((m, i) => {
          const path = (tt: number) => ({x: -1.8 + i * 0.85 + (tt - C3) * 0.75, z: 0});
          const rr = runAlong(path, t, 0.15);
          if (!m) {
            return (
              <Actor key={i} style={GARY} x={rr.pos.x} z={0} yaw={rr.yaw} spec={{...rr.spec, nearArm: tail > 0 ? [60, 80] : rr.spec.nearArm}} frame={frame} look={t > T_TAIL + 1.0 ? {...SMUG, mouth: 'open', mouthOpen: 0.1, yaw: 30} : {...STARE, mouth: 'flat', pupils: undefined}}>
                {(pose) => (
                  <group>
                    
                    {tail > 0 ? (
                      <group position={handLocal(pose, false)}>
                        <BoaTail k={tail} />
                      </group>
                    ) : null}
                  </group>
                )}
              </Actor>
            );
          }
          return (
            <Actor key={i} style={m.st} x={rr.pos.x} z={0} yaw={i === 2 && t > T_TAIL + 0.3 && t < T_TAIL + 1.6 ? yawTo(-0.3, 1) : rr.yaw} spec={rr.spec} frame={frame + i * 7} look={i === 2 && t > T_TAIL + 0.3 ? {...STARE, brows: -0.8, browLift: -0.3, mouth: 'flat', pupils: 0.8} : {...STARE, mouth: 'flat', pupils: undefined}}>
              {holdLow}
            </Actor>
          );
        })}
      </group>
    );
  }
  return (
    <Shot cam={cam} sky="#a9cbe6" fog={[25, 110]} set={<Camp t={t} />}>
      {kids}
    </Shot>
  );
};

// ---------------------------------------------------------------- E/F: Day 6, the questioning tent (also the hook)
const ShotQuestion: React.FC<{from?: number}> = ({from}) => {
  const frame = useCurrentFrame();
  const t = frame / MH_FPS + (from ?? E0);
  const leap = smooth(clamp01((t - T_LEAP) / 0.35));
  const peel = smooth(clamp01((t - T_LEAP) / 0.6));
  const dropped = t > T_DROP;
  const dropK = smooth(clamp01((t - T_DROP) / 0.35));
  const slide = smooth(clamp01((t - T_SLIDE) / 0.4));
  const lookDown = t > T_THIS + 0.7 && t < T_LEAP;
  const crack = clamp01((t - T_CRACK) / 4.9);
  const recoil = smooth(clamp01((t - T_LEAP - 0.05) / 0.3));
  const shades = t > T_SHADES;
  const kiss = t > T_KISS && t < T_POOF + 0.1;
  const poof = clamp01((t - T_POOF) / 1.0);
  const gone = t > T_POOF + 0.45;
  const himTalk = talking(t, T_UGLY, 2.8) || talking(t, T_CRACK, 4.9) || talking(t, T_LEAP + 0.1, 2.3);
  const bossTalk = talking(t, T_DESC, 2.0) || talking(t, T_THIS, 0.84) || talking(t, T_BC, 1.1);
  // angles: wide two-shot; boss close; him close (drifting in as he cracks); wide for the leap; the empty chair
  const cam: Cam =
    t < T_DESC + 1.9
      ? {position: v3(-0.1, 1.6, 3.8), target: v3(0.0, 1.1, 0), fov: 52}
      : t < T_SLIDE
        ? {position: v3(-0.2, 1.35, 1.5), target: v3(0.75, 1.25, 0), fov: 40}
        : t < T_CRACK
          ? {position: v3(0.25, 1.75, 1.3), target: v3(0.05, 0.85, 0), fov: 42}
          : t < T_LEAP
            ? {position: v3(lerp(-0.1, 0.15, crack), 1.32, lerp(1.5, 1.15, crack)), target: v3(0.78, 1.22, 0), fov: 40}
            : t < T_SCRATCH
              ? {position: v3(-0.6, 1.5, 2.6), target: v3(0.5, 1.4, 0), fov: 52}
            : t < T_POOF + 0.6
              ? {position: v3(-0.1, 1.6, 5.0), target: v3(-0.3, 1.2, 0), fov: 56}
              : {position: v3(0.3, 1.5, 2.1), target: v3(0.6, 0.8, 0), fov: 46};
  const himSpec: BodySpec =
    leap > 0
      ? armsUp({...idleSpec(frame, 0.3), lean: -10, headTilt: 14, near: {thigh: lerp(84, 8, leap), knee: lerp(86, 14, leap)}, far: {thigh: lerp(80, -8, leap), knee: lerp(84, 4, leap)}, nearArm: [36, 40], farArm: [30, 44]}, t, leap * (t < T_SCRATCH ? 1 : 0.85), t < T_SCRATCH ? 1 : 0)
      : {...SITTING, lean: lerp(-2, 6, crack), headTilt: lookDown ? 22 : -4, nearArm: [lerp(40, 70, crack), lerp(40, 90, crack)], farArm: [30, 44]};
  const finalPose: BodySpec | null = t > T_SHADES - 0.3 ? {...idleSpec(frame, 0.3), lean: -4, headTilt: 8, near: {thigh: 8, knee: 14}, far: {thigh: -8, knee: 4}, nearArm: kiss ? [130, 150] : t > T_SHADES - 0.3 && t < T_SHADES + 0.3 ? [140, 150] : [-18, 100], farArm: [26, 58]} : null;
  return (
    <Shot cam={cam} sky="#1d1420" fog={[8, 24]} indoor set={<Tent t={t} />} lights={<TentLights t={t} />} blur={1.5}>
      <Table />
      {/* the poster slides across the table */}
      {t > T_SLIDE - 0.1 ? (
        <group position={[lerp(-0.3, 0.2, slide), 0.78, 0]} rotation={[-Math.PI / 2, 0, Math.PI / 2]}>
          <Card tex={posterTex} w={0.32} h={0.42} />
        </group>
      ) : null}
      {/* the fake beard left on the table / on the chair */}
      {dropped ? (
        <group position={[lerp(0.55, 0.3, dropK), lerp(1.3, 0.83, dropK), 0.05]} rotation={[0, 0, lerp(0, Math.PI / 2, dropK)]}>
          <FakeBeardMesh />
        </group>
      ) : null}
      {/* the boss */}
      <Actor
        scale={BOSS_SCALE}
        style={BOSS('frizz')}
        x={-0.8}
        z={0}
        yaw={0}
        spec={{...SITTING, lean: recoil > 0 && !gone ? -14 * recoil : 4, nearArm: t > T_SLIDE - 0.1 && t < T_SLIDE + 0.6 ? [80, 10] : [60, 60], farArm: [55, 65]}}
        frame={frame}
        look={t > T_LEAP && t < T_BC ? {...STARE, brows: 1, browLift: 1, mouth: 'open', mouthOpen: 0.6, pupils: 0.5} : t >= T_BC && t < T_BC + 1.2 ? {...STARE, brows: -1, browLift: -0.4, mouth: 'open', mouthOpen: 0.25 + 0.2 * Math.abs(Math.sin(t * 9)), pupils: 0.6} : {...STARE, brows: -0.9, browLift: -0.4, mouth: 'flat', pupils: 0.7, ...mouth(t, bossTalk, 9)}}
      />
      {/* two fighters behind the boss, rifles held low */}
      {[0, 3].map((i, k) => (
        <Actor key={i} style={MEN[i].st} x={-1.55} z={k ? 0.65 : -0.65} yaw={yawTo(1, k ? -0.3 : 0.3)} spec={{...idleSpec(frame + i * 7, 0.2), lean: recoil > 0 && !gone ? -12 * recoil : 3, nearArm: [26, 58], farArm: [48, 34]}} frame={frame + i * 7} look={t > T_LEAP && !gone ? {...STARE, brows: 1, browLift: 1, mouth: 'open', mouthOpen: 0.6, pupils: 0.5} : {...STARE, brows: -0.5, mouth: 'flat', pupils: 0.8}}>
          {holdLow}
        </Actor>
      ))}
      {/* him */}
      {!gone ? (
        <Actor
          style={shades ? GARY_SHADES : leap > 0 ? BARE : GARY}
          x={0.8}
          z={0}
          yaw={Math.PI + 0.75 * leap}
          spec={finalPose ?? himSpec}
          frame={frame}
          look={
            leap > 0
              ? {...JOY, mouthOpen: talking(t, T_LEAP + 0.1, 2.3) ? 0.35 + 0.35 * Math.abs(Math.sin(t * 13)) : 0.25}
              : t > T_CRACK
                ? {...STARE, brows: lerp(-0.4, 0.8, crack), browLift: lerp(-0.2, 0.8, crack), mouth: lerp(0, 1, crack) > 0.5 ? 'smile' : 'flat', pupils: lerp(0.8, 0.6, crack), ...mouth(t, himTalk, 11)}
                : {...STARE, brows: -0.5, browLift: -0.2, mouth: 'flat', pupils: 0.8, ...mouth(t, himTalk, 9)}
          }
        >
          {(pose) => (
            <group>
              {leap > 0 && !dropped ? <FakeBeard pose={pose} peel={peel} /> : null}
              {kiss ? <Spark p={[0.6, 1.5, 0]} s={0.02} c="#ff6ec7" /> : null}
            </group>
          )}
        </Actor>
      ) : null}
      {/* the glitter puff */}
      {poof > 0 && poof < 1 ? (
        <group position={[0.8, 1.1, 0]}>
          <mesh geometry={keep('puff', () => new IcosahedronGeometry(1, 1))} scale={0.2 + 0.7 * smooth(poof)}>
            <meshBasicMaterial color="#ff9ad0" transparent opacity={0.85 * (1 - poof)} />
          </mesh>
          {Array.from({length: 26}, (_, k) => {
            const a = k * 2.4;
            const r = 0.15 + 1.1 * smooth(poof) * (0.5 + 0.5 * ((k * 37) % 10) / 10);
            return <Spark key={k} p={[Math.cos(a) * r, 0.2 + Math.sin(k * 1.3) * r * 0.7, Math.sin(a) * r * 0.6]} s={0.02 * (1 - poof * 0.6)} c={['#ffffff', '#ff6ec7', '#ffd23a', '#b46bff'][k % 4]} />;
          })}
        </group>
      ) : null}
      {void MeshBasicMaterial}
    </Shot>
  );
};

// ---------------------------------------------------------------- overlays
const Counter3: React.FC<{n: number | null; day: string; caught?: boolean}> = ({n, day, caught}) => (
  <div style={{position: 'absolute', top: 150, left: 40, fontFamily: FONT, color: '#fff', textShadow: '0 2px 8px rgba(0,0,0,.5)'}}>
    <div style={{fontWeight: 700, fontSize: 30, letterSpacing: 1.5}}>TIMES ALMOST CAUGHT</div>
    {caught ? (
      <div style={{display: 'inline-block', marginTop: 8, background: '#e8233a', color: '#fff', fontWeight: 900, fontSize: 76, lineHeight: 1, padding: '8px 22px', borderRadius: 14, letterSpacing: 2}}>CAUGHT</div>
    ) : (
      <div style={{fontWeight: 800, fontSize: 110, lineHeight: 1}}>{n}</div>
    )}
    <div>
      <div style={{display: 'inline-block', marginTop: 10, background: '#ffd23a', color: '#1b1b1b', fontWeight: 800, fontSize: 30, padding: '6px 18px', borderRadius: 30}}>{day}</div>
    </div>
  </div>
);
const SUBS: [number, number, string][] = [
  [T_FIND, 1.6, 'Find him. Yalla!'],
  [T_DESC, 2.05, 'You. Describe the gay man.'],
  [T_THIS, 1.0, '...This man?'],
  [T_BC, 1.3, '...BOMBOCLAAT.'],
];
const Subtitle: React.FC<{t: number}> = ({t}) => {
  const s = SUBS.find(([a, d]) => t >= a && t < a + d);
  return s ? (
    <div style={{position: 'absolute', bottom: 330, left: 30, right: 30, textAlign: 'center', whiteSpace: 'pre-line', fontFamily: FONT, fontWeight: 800, fontSize: 50, color: '#fff', WebkitTextStroke: '2px #000', textShadow: '0 3px 10px rgba(0,0,0,.8)'}}>{s[2]}</div>
  ) : null;
};

// ---------------------------------------------------------------- punchy edit: snap zooms, shakes, whip cuts, freeze-frames
// snap zoom-ins on reactions: [start, duration, scale, focus x %, focus y %]
const PUNCH: [number, number, number, number, number][] = [
  [6.8, 0.32, 1.45, 70, 50], // found in the barrel (freeze)
  [12.6, 1.0, 1.3, 70, 45], // "Yes. Me. Gary."
  [16.0, 1.35, 1.5, 66, 30], // looks at the camera
  [22.65, 0.35, 1.15, 45, 30], // the feather catch (freeze)
  [33.9, 0.85, 1.2, 50, 55], // "...This man?"
  [39.0, 1.35, 1.3, 25, 38], // "flawless actually—"
  [43.4, 1.15, 1.55, 33, 50], // "...BOMBOCLAAT."
];
// camera shakes on big beats: [start, duration, amplitude px]
const SHAKE: [number, number, number][] = [
  [0, 0.35, 16], [T_SLAP, 0.25, 14], [T_LEAP, 0.4, 18], [T_SCRATCH, 0.2, 10], [T_BC, 0.3, 12], [T_POOF, 0.35, 14],
];
// cuts that land with a quick zoom-in and motion blur
const WHIP = [A0, B0, T_OUT - 0.1, C0, C1, C2, C3, E0, T_DESC + 1.9, T_SLIDE, T_CRACK, T_LEAP, T_SCRATCH, T_POOF + 0.6];
// freeze-frames on the funniest moments: [start, duration]
const FREEZE: [number, number][] = [
  [6.82, 0.28], // him in the barrel, caught
  [22.65, 0.32], // the fighter holding the pink feather
  [T_SCRATCH, 0.5], // everyone recoiling, record scratch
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

export const GayCampManhunt: React.FC = () => {
  const frame = useCurrentFrame();
  const t = frame / MH_FPS;
  const fx = editFx(t);
  const fz = FREEZE.find(([a, d]) => t >= a && t < a + d);
  const card = t >= T_D4 && t < A0 ? 'Day 4' : t >= T_D5 && t < C0 ? 'Day 5' : t >= T_D6 && t < E0 ? 'Day 6' : null;
  let cap: [string, boolean][] | null = null;
  let counter: [number | null, string, boolean] | null = null;
  if (t < T_D4) {
    cap = [['Part 2. ', false], ['Can', true], [' he keep it up?', false]];
    counter = [null, 'DAY 6', true];
  } else if (t >= A0 && t < T_D5) {
    cap = [['Day 4. ', false], ['Wanted.', true]];
    counter = [t > T_LID + 0.2 ? 1 : 0, 'DAY 4', false];
  } else if (t >= C0 && t < T_D6) {
    cap = [['Day 5. ', false], ['Search party.', true]];
    counter = [t > T_TAIL + 0.3 ? 4 : t > T_HM ? 3 : t > T_CATCH ? 2 : 1, 'DAY 5', false];
  } else if (t >= E0 && t < T_SHADES) {
    cap = [['Day 6. ', false], ['Questioning.', true]];
    counter = [4, 'DAY 6', t > T_LEAP + 0.5];
  } else if (t >= T_SHADES) {
    cap = [['Part 3?', true]];
    counter = [null, 'DAY 6', true];
  }
  const A = (src: string, at: number, volume = 1.3, extra: {startFrom?: number; dur?: number} = {}) => (
    <Sequence key={src + at} from={F(at)} durationInFrames={extra.dur ? F(extra.dur) : undefined}>
      <Audio src={staticFile(src)} volume={volume} startFrom={extra.startFrom} />
    </Sequence>
  );
  // audioOnly: skip the 3D layer so the soundtrack can be mixed quickly (render with --props='{"audioOnly":true}')
  const audioOnly = !!(getInputProps() as {audioOnly?: boolean}).audioOnly;
  return (
    <AbsoluteFill style={{backgroundColor: '#000'}}>
      {audioOnly ? null : <AbsoluteFill style={{filter: `contrast(1.12) saturate(1.2)${fx.blur > 0.2 ? ` blur(${fx.blur.toFixed(1)}px)` : ''}`, transform: fx.transform, transformOrigin: fx.transformOrigin}}>
       <Freeze frame={fz ? F(fz[0]) : 0} active={!!fz}>
        <Sequence from={0} durationInFrames={F(T_D4)}>
          <ShotQuestion from={HOOK_T} />
        </Sequence>
        <Sequence from={F(A0)} durationInFrames={F(B0) - F(A0)}>
          <ShotWanted />
        </Sequence>
        <Sequence from={F(B0)} durationInFrames={F(T_D5) - F(B0)}>
          <ShotBarrel />
        </Sequence>
        <Sequence from={F(C0)} durationInFrames={F(T_D6) - F(C0)}>
          <ShotSearch />
        </Sequence>
        <Sequence from={F(E0)}>
          <ShotQuestion />
        </Sequence>
       </Freeze>
      </AbsoluteFill>}
      <FreezeFlash t={t} />
      {card ? <Card0 text={card} /> : null}
      <Grade frame={frame} />
      {counter ? <Counter3 n={counter[0]} day={counter[1]} caught={counter[2]} /> : null}
      {cap ? <Caption parts={cap} /> : null}
      <Subtitle t={t} />
      {/* score + sound */}
      <Audio src={staticFile('gaycamp3/music.wav')} volume={0.6} />
      {A('gaycamp3/served.mp3', 0, 1.4, {startFrom: F(SERVED_FROM), dur: T_D4})}
      {A('gaycamp/ooh.wav', 0.05, 0.5, {dur: T_D4})}
      {A('gaycamp/scratch.wav', T_D4 - 0.15, 0.5)}
      {A('gaycamp/wind.wav', T_D4, 0.5, {dur: 0.5})}
      {A('ep4/whack.wav', T_SLAP, 0.7)}
      {A('gaycamp3/findhim.mp3', T_FIND, 1.4)}
      {A('gaycamp3/yesboss.mp3', T_YES, 1.2)}
      {A('gaycamp/run.wav', T_YES + 0.7, 0.4, {dur: 1.2})}
      {A('gaycamp/pop.wav', T_LID, 0.6)}
      {A('gaycamp3/barrel.mp3', T_GARY_F)}
      {A('gaycamp3/gary.mp3', T_GARY, 1.4)}
      {A('ep4/whoosh.wav', T_OUT, 0.4)}
      {A('ep4/twinkle.wav', T_TORCH + 0.4, 0.35)}
      {A('gaycamp3/nothere.mp3', T_PEBBLE, 1.4)}
      {A('gaycamp3/thatway.mp3', T_WAY, 1.4)}
      {A('gaycamp/run.wav', T_WAY + 1.0, 0.45, {dur: 1.2})}
      {A('ep4/whoosh.wav', C2 + 0.1, 0.25)}
      {A('gaycamp3/evidence.mp3', T_EVID, 1.4)}
      {A('gaycamp3/hm.mp3', T_HM, 1.4)}
      {A('ep4/twinkle.wav', T_TAIL, 0.3)}
      {A('gaycamp3/describe.mp3', T_DESC, 1.4)}
      {A('gaycamp3/ugly.mp3', T_UGLY, 1.4)}
      {A('ep4/whoosh.wav', T_SLIDE, 0.3)}
      {A('gaycamp3/thisman.mp3', T_THIS, 1.4)}
      {A('gaycamp3/crack.mp3', T_CRACK, 1.4)}
      {A('gaycamp3/served.mp3', T_LEAP + 0.1, 1.4)}
      {A('gaycamp/ooh.wav', T_LEAP + 0.15, 0.45)}
      {A('gaycamp/scratch.wav', T_SCRATCH, 0.55)}
      {A('gaycamp3/bc.mp3', T_BC, 1.4)}
      {A('gaycamp/kiss.wav', T_KISS, 0.7)}
      {A('gaycamp/pop.wav', T_POOF, 0.8)}
      {A('ep4/twinkle.wav', T_POOF + 0.05, 0.6)}
      {A('gaycamp3/bye.mp3', T_BYE, 1.3)}
      {/* edit sounds: whooshes on the cuts, scratches on the freeze-frames */}
      {[A0, B0, C0, C1, C3, E0, T_DESC + 1.9, T_CRACK].map((c) => A('ep4/whoosh.wav', c - 0.08, 0.3))}
      {A('gaycamp/scratch.wav', 6.8, 0.45)}
      {A('ep4/whack.wav', 22.65, 0.45)}
      {void T_END}
    </AbsoluteFill>
  );
};
