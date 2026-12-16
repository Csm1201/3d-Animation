// Sins of the Ring — a short 3D animation built from primitives with three.js.
// Everything is a pure function of time, so the film can be scrubbed and rendered
// frame-by-frame (see render-video.mjs). Choreography is in story time t.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// Film 0-2.4 is the hook: the round-2 knockout punch (story 39.75-40.35) at 0.25x. After that story = film.
const HOOK = 0, HOOK_S0 = 0, HOOK_RATE = 1;
const WARP = [[0, 0], [74.0, 74.0]];
const END = WARP[WARP.length - 1][0];
export const DURATION = WARP[WARP.length - 1][1];
const toStory = (f) => {
  if (f < HOOK) return HOOK_S0 + f * HOOK_RATE;
  for (let i = 1; i < WARP.length; i++) if (f <= WARP[i][1]) { const [s0, f0] = WARP[i - 1], [s1, f1] = WARP[i]; return s0 + (s1 - s0) * (f - f0) / (f1 - f0); }
  return END;
};
const toFilm = (s) => { for (let i = 1; i < WARP.length; i++) if (s <= WARP[i][0]) { const [s0, f0] = WARP[i - 1], [s1, f1] = WARP[i]; return f0 + (f1 - f0) * (s - s0) / (s1 - s0); } return DURATION; };

const params = new URLSearchParams(location.search);
const CAPTURE = params.has('capture');
if (CAPTURE) document.body.classList.add('capture');

// ───────────────────────────── helpers ─────────────────────────────
const PI = Math.PI;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, u) => a + (b - a) * u;
const smooth = (u) => { u = clamp(u); return u * u * (3 - 2 * u); };
const seg = (t, a, b) => clamp((t - a) / (b - a));
const sseg = (t, a, b) => smooth(seg(t, a, b));
const easeIn = (u) => { u = clamp(u); return u * u * u; };
function keys(k, t, ease = false) {
  if (t <= k[0][0]) return k[0][1];
  for (let i = 1; i < k.length; i++) {
    if (t <= k[i][0]) {
      const [t0, v0] = k[i - 1], [t1, v1] = k[i];
      let u = (t - t0) / (t1 - t0);
      if (ease) u = smooth(u);
      return lerp(v0, v1, u);
    }
  }
  return k[k.length - 1][1];
}
function rng(seed) {
  return () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
}
const std = (color, roughness = 0.7, metalness = 0) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness });
function mesh(parent, geo, mat, pos = [0, 0, 0], rot = [0, 0, 0], scale) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(...pos); m.rotation.set(...rot);
  if (scale) m.scale.set(...scale);
  m.castShadow = true; m.receiveShadow = true;
  parent.add(m);
  return m;
}
const boxG = (x, y, z) => new THREE.BoxGeometry(x, y, z);
const rboxG = (x, y, z, r = 0.1) => new RoundedBoxGeometry(x, y, z, 4, Math.min(r, x / 2 - 0.001, y / 2 - 0.001, z / 2 - 0.001));
const sphG = (r, w = 20, h = 14) => new THREE.SphereGeometry(r, w, h);
const capG = (r, len) => new THREE.CapsuleGeometry(r, len, 6, 14);
function textTexture(lines, { w = 512, h = 256, bg = '#fff', fg = '#111', font = 'bold 90px Arial', border } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  if (border) { g.strokeStyle = border; g.lineWidth = 14; g.strokeRect(10, 10, w - 20, h - 20); }
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  lines.forEach((ln, i) => {
    g.font = ln.font || font; g.fillStyle = ln.color || fg;
    g.fillText(ln.text, w / 2, h * (i + 1) / (lines.length + 1));
  });
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  return tex;
}

// ───────────────────────────── renderer / scene ─────────────────────────────
const stage = document.getElementById('stage');
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: CAPTURE });
renderer.setPixelRatio(CAPTURE ? 1 : Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
stage.prepend(renderer.domElement);

const scene = new THREE.Scene();
const SUN_DIR = new THREE.Vector3(0.12, 1.0, 0.2).normalize(); // the lighting rig straight over the ring
scene.background = new THREE.Color(0x07080b);
scene.fog = new THREE.Fog(0x0c0d12, 14, 46); // arena smoke
const camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.05, 200);
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1280, 720, { type: THREE.HalfFloatType, samples: 4 }));
composer.addPass(new RenderPass(scene, camera));
const ao = new GTAOPass(scene, camera, 1280, 720);
ao.updateGtaoMaterial({ radius: 0.6, distanceExponent: 1.5, thickness: 1.0, scale: 1.0, samples: 12 });
ao.blendIntensity = 0.85;
composer.addPass(ao);
const bloom = new UnrealBloomPass(new THREE.Vector2(1280, 720), 0.32, 0.45, 2.5);
bloom.enabled = false; // tarmac speculars bloomed into a white haze; the shading reads better without it
composer.addPass(bloom);
composer.addPass(new OutputPass());
const grade = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, aspect: { value: 16 / 9 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time; uniform float aspect; varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + time*17.0) * 43758.5453); }
    void main(){
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      float l = dot(c, vec3(0.2126,0.7152,0.0722));
      // split-tone: cool teal shadows, warm highlights
      c += mix(vec3(-0.015,0.01,0.03), vec3(0.03,0.012,-0.02), smoothstep(0.15,0.75,l));
      // gentle S-curve contrast + a touch more saturation
      c = mix(c, c*c*(3.0-2.0*c), 0.28);
      c = mix(vec3(l), c, 1.08);
      // vignette
      vec2 q = (vUv - 0.5) * vec2(aspect, 1.0);
      c *= 1.0 - 0.32 * smoothstep(0.45, 1.15, length(q));
      // fine film grain
      c += (hash(vUv*vec2(1280.,720.)) - 0.5) * 0.025;
      gl_FragColor = vec4(c, 1.);
    }`,
});
composer.addPass(grade);


const hemi = new THREE.HemisphereLight(0xc8d2ff, 0x241a14, 0.35);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff4e6, 2.6);
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096); sun.shadow.radius = 4;
Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 60 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
sun.position.set(SUN_DIR.x * 30, SUN_DIR.y * 30, SUN_DIR.z * 30); sun.target.position.set(0, 0, 0);
scene.add(sun, sun.target);
if (params.has("dbg")) window.DBG = { bloom, ao, scene, sun, hemi, renderer, composer, camera };

{
  // image-based light: a dim grey box with a bright ceiling band (the strip lights)
  const envScene = new THREE.Scene();
  envScene.add(new THREE.Mesh(new THREE.BoxGeometry(60, 20, 40), new THREE.MeshBasicMaterial({ color: 0x15161b, side: THREE.BackSide })));
  for (const [x, z] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(2, 0.3, 2), new THREE.MeshBasicMaterial({ color: 0xffffff })); m.position.set(x, 8, z); envScene.add(m); }
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(envScene, 0.02).texture;
  scene.environmentIntensity = 0.6;
}

// ───────────────────────────── the world ─────────────────────────────
// Arena: ring centred on the origin, canvas at y = RY. Red corner (-3.1, -3.1), blue corner (3.1, 3.1).
// The fire exit is in the west wall (x = -14, z = 0) at the end of an aisle; the car park is a separate set at x ≈ 60.
const RY = 1.0, RH = 3.1;                 // canvas height, half-width of the ring between the posts
const CP = { x: 60, z: 0 };               // car park origin (the outside of the fire exit)
const W = {};
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
{
  // ── arena shell ──
  const floorTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); const R = rng(5);
    g.fillStyle = '#1b1c21'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1800; i++) { const v = 22 + R() * 22 | 0; g.fillStyle = `rgba(${v},${v},${v + 4},0.5)`; g.fillRect(R() * 256, R() * 256, 2, 2); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(10, 10); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  mesh(scene, new THREE.PlaneGeometry(28, 28), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.6 }), [0, 0, 0], [-PI / 2, 0, 0]).castShadow = false;
  const wallM = std(0x14151a, 0.95);
  mesh(scene, boxG(28, 12, 0.3), wallM, [0, 6, -14]); mesh(scene, boxG(28, 12, 0.3), wallM, [0, 6, 14]);
  mesh(scene, boxG(0.3, 12, 28), wallM, [14, 6, 0]);
  for (const [z0, z1] of [[-14, -0.75], [0.75, 14]]) mesh(scene, boxG(0.3, 12, z1 - z0), wallM, [-14, 6, (z0 + z1) / 2]);
  mesh(scene, boxG(0.3, 9.6, 1.5), wallM, [-14, 7.2, 0]);
  mesh(scene, boxG(28, 0.3, 28), std(0x0b0b0e, 0.95), [0, 12, 0]).castShadow = false;

  // ── the ring ──
  const ring = new THREE.Group(); scene.add(ring); W.ring = ring;
  mesh(ring, boxG(7.0, RY - 0.06, 7.0), std(0x10204a, 0.7), [0, (RY - 0.06) / 2, 0]);                 // the skirt
  mesh(ring, boxG(7.02, 0.08, 7.02), std(0xe8e8ec, 0.5), [0, RY - 0.06, 0]);                             // apron edge
  const canvasTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'); const R = rng(8);
    g.fillStyle = '#3a6fc0'; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(255,255,255,${R() * 0.05})`; g.fillRect(R() * 512, R() * 512, 2, 2); }
    g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 10; g.beginPath(); g.arc(256, 256, 70, 0, 7); g.stroke();   // centre circle
    g.fillStyle = 'rgba(200,20,40,0.85)'; g.beginPath(); g.moveTo(256, 206); g.lineTo(306, 256); g.lineTo(256, 306); g.lineTo(206, 256); g.fill(); // a red diamond
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  mesh(ring, new THREE.PlaneGeometry(7.0, 7.0), new THREE.MeshStandardMaterial({ map: canvasTex, roughness: 0.75 }), [0, RY + 0.002, 0], [-PI / 2, 0, 0]).castShadow = false;
  // posts with pads: red (Osama's) corner (-,-), blue (Johnny's) corner (+,+), neutral corners white
  const postM = std(0x9aa0a8, 0.3, 0.8);
  W.posts = [];
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const x = sx * RH, z = sz * RH, padC = sx < 0 && sz < 0 ? 0xc8141e : sx > 0 && sz > 0 ? 0x1f4fd0 : 0xf0f0f0;
    mesh(ring, new THREE.CylinderGeometry(0.06, 0.06, 1.45, 12), postM, [x, RY + 0.72, z]);
    mesh(ring, rboxG(0.24, 0.95, 0.24, 0.06), std(padC, 0.45), [x, RY + 0.78, z]);
    W.posts.push({ x, z });
  }
  // ropes: three per side, top red, middle white, bottom blue. Each side is a group so it can bow when hit.
  const ropeM = [std(0x1f4fd0, 0.4), std(0xf2f2f2, 0.4), std(0xd01020, 0.4)];
  W.ropeY = [RY + 0.42, RY + 0.78, RY + 1.14];
  W.ropes = {};
  const side = (name, a, b) => {
    const g = new THREE.Group(); ring.add(g); W.ropes[name] = { g, a, b, meshes: [] };
    W.ropeY.forEach((y, i) => {
      // a tube along a gentle curve; the middle control point is moved for the bow
      const pts = [V3(a[0], y, a[1]), V3((a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2), V3(b[0], y, b[1])];
      const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(...pts), 24, 0.026, 8), ropeM[i]); m.castShadow = true; g.add(m);
      W.ropes[name].meshes.push({ m, y, i });
    });
  };
  side('N', [-RH, -RH], [RH, -RH]); side('S', [-RH, RH], [RH, RH]); side('W', [-RH, -RH], [-RH, RH]); side('E', [RH, -RH], [RH, RH]);
  // bow one side's ropes outward by `amt` metres at its middle (used when Osama is punched into them)
  W.bowRopes = (name, amt) => {
    const R = W.ropes[name]; if (R.amt === amt) return; R.amt = amt;
    const [ax, az] = R.a, [bx, bz] = R.b, mx = (ax + bx) / 2, mz = (az + bz) / 2, ox = Math.sign(mx) * (Math.abs(mx) > 1 ? 1 : 0), oz = Math.sign(mz) * (Math.abs(mz) > 1 ? 1 : 0);
    for (const r of R.meshes) {
      const k = 1 - r.i * 0.25, cpt = V3(mx + ox * amt * 2 * k, r.y - 0.05 * amt, mz + oz * amt * 2 * k);
      r.m.geometry.dispose(); r.m.geometry = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(V3(ax, r.y, az), cpt, V3(bx, r.y, bz)), 24, 0.026, 8);
    }
  };
  // corner steps outside the red corner and the blue corner
  for (const [sx, sz] of [[-1, -1], [1, 1]]) for (let i = 0; i < 3; i++) mesh(scene, boxG(0.9, (i + 1) * RY / 3, 0.45), std(0x2a2c33, 0.6, 0.3), [sx * (3.8 + (2 - i) * 0.45) - sx * 0.2, (i + 1) * RY / 6, sz * 3.3]);
  // the red corner's stool, bucket and sponge
  W.stool = new THREE.Group(); scene.add(W.stool);
  mesh(W.stool, new THREE.CylinderGeometry(0.2, 0.2, 0.05, 16), std(0x111111, 0.5), [0, 0.45, 0]);
  for (let i = 0; i < 3; i++) { const a = i / 3 * 2 * PI; mesh(W.stool, new THREE.CylinderGeometry(0.02, 0.02, 0.46, 6), postM, [Math.cos(a) * 0.14, 0.22, Math.sin(a) * 0.14], [Math.sin(a) * 0.2, 0, -Math.cos(a) * 0.2]); }
  W.stool.visible = false;
  W.bucket = new THREE.Group(); scene.add(W.bucket);
  mesh(W.bucket, new THREE.CylinderGeometry(0.16, 0.13, 0.3, 16, 1, true), std(0xd01020, 0.5), [0, 0.15, 0]);
  mesh(W.bucket, new THREE.CylinderGeometry(0.15, 0.15, 0.01, 16), new THREE.MeshStandardMaterial({ color: 0x6a9ad8, roughness: 0.05, transparent: true, opacity: 0.8 }), [0, 0.24, 0]);
  W.bucket.position.set(-RH + 0.1, RY, -RH - 0.55);
  // the ring bell on the timekeeper's table, and a commentary desk on the near side
  mesh(scene, boxG(3.2, 0.75, 0.8), std(0x111216, 0.6), [0, 0.375, 4.4]);
  mesh(scene, boxG(3.22, 0.04, 0.82), std(0x2b2d36, 0.4, 0.3), [0, 0.77, 4.4]);
  W.bell = new THREE.Group(); W.bell.position.set(-1.1, 0.79, 4.3); scene.add(W.bell);
  mesh(W.bell, new THREE.SphereGeometry(0.12, 16, 10, 0, 2 * PI, 0, PI / 2), std(0xd4a640, 0.2, 1), [0, 0.12, 0]);
  mesh(W.bell, boxG(0.2, 0.04, 0.14), std(0x3a2a1a, 0.6), [0, 0.02, 0]);
  W.hammer = mesh(W.bell, new THREE.CylinderGeometry(0.012, 0.012, 0.22, 6), std(0x6a4a2a, 0.6), [0.16, 0.22, 0], [0, 0, 0.6]);

  // ── lighting rig over the ring: a square truss with cans; the ring key is a spot that only lights the ring ──
  const truss = std(0x2a2c30, 0.5, 0.7);
  for (const s of [-1, 1]) { mesh(scene, boxG(8.4, 0.3, 0.3), truss, [0, 7.2, s * 4.2]); mesh(scene, boxG(0.3, 0.3, 8.4), truss, [s * 4.2, 7.2, 0]); }
  const canM = new THREE.MeshStandardMaterial({ color: 0x222222, emissive: 0xfff2dc, emissiveIntensity: 2.0 });
  for (let i = -3; i <= 3; i += 2) for (const s of [-1, 1]) { mesh(scene, new THREE.CylinderGeometry(0.16, 0.2, 0.3, 12), canM, [i, 6.95, s * 4.2]); mesh(scene, new THREE.CylinderGeometry(0.16, 0.2, 0.3, 12), canM, [s * 4.2, 6.95, i]); }
  W.key = new THREE.SpotLight(0xfff1de, 3.4, 0, 0.62, 0.35, 0); W.key.position.set(0.6, 9.5, 1.8); W.key.target.position.set(0, RY, 0);
  W.key.castShadow = true; W.key.shadow.mapSize.set(2048, 2048); W.key.shadow.bias = -0.0004; W.key.shadow.normalBias = 0.02;
  scene.add(W.key, W.key.target);
  W.fill = new THREE.SpotLight(0xbcd0ff, 1.1, 0, 0.75, 0.6, 0); W.fill.position.set(-3, 6, 9); W.fill.target.position.set(0, RY + 1, 0); scene.add(W.fill, W.fill.target);
  // the announcer's follow-spot: a tight white cone onto the centre of the ring
  W.follow = new THREE.SpotLight(0xffffff, 0, 0, 0.16, 0.3, 0); W.follow.position.set(0, 11.5, 6); W.follow.target.position.set(0, RY + 1, 0); scene.add(W.follow, W.follow.target);
  // the microphone on its cable from the rig
  W.mic = new THREE.Group(); scene.add(W.mic);
  mesh(W.mic, new THREE.CylinderGeometry(0.018, 0.012, 0.16, 10), std(0x151515, 0.3, 0.5), [0, -0.08, 0]);
  mesh(W.mic, sphG(0.03, 12, 10), std(0x8a8e94, 0.3, 0.8), [0, 0.02, 0]);
  W.micCable = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 1, 6), std(0x111111, 0.5)); scene.add(W.micCable);

  // ── the crowd: banked seats on all four sides (a gap in the west stand is the aisle to the fire exit) ──
  // every one of them is Johnny Sins: bald, bearded, seated, built from instanced parts so heads can turn together
  const seats = [];
  const R = rng(17);
  for (let row = 0; row < 5; row++) {
    const d = 6.0 + row * 0.95, y = 0.25 + row * 0.5;
    for (let k = -6; k <= 6; k += 0.78) {
      for (const [sx, sz, yaw] of [[1, 0, -PI / 2], [-1, 0, PI / 2], [0, 1, PI], [0, -1, 0]]) {
        const x = sx ? sx * d : k, z = sz ? sz * d : k;
        if (sx === -1 && Math.abs(z) < 1.1) continue;               // the aisle
        seats.push({ x: x + (R() - 0.5) * 0.08, y, z: z + (R() - 0.5) * 0.08, yaw, c: [0x2b3a5c, 0x5c2b2b, 0x2b5c3a, 0x3c3c3c, 0x6a5a2a, 0x1c1c22, 0x7a2a5a, 0x2a6a7a][R() * 8 | 0], ph: R() * 6.28, lean: (R() - 0.5) * 0.2 });
      }
    }
    // the tiers themselves
    for (const [sx, sz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const len = 13.2, w = 0.95;
      if (sx === -1) { for (const [z0, z1] of [[-6.6, -1.1], [1.1, 6.6]]) mesh(scene, boxG(w, y + 0.05, z1 - z0), std(0x202228, 0.8), [-d, (y + 0.05) / 2, (z0 + z1) / 2]).castShadow = false; continue; }
      mesh(scene, sx ? boxG(w, y + 0.05, len) : boxG(len, y + 0.05, w), std(0x202228, 0.8), [sx * d, (y + 0.05) / 2, sz * d]).castShadow = false;
    }
  }
  W.seats = seats;
  const N = seats.length;
  const skinC = 0xd89c78, beardC = 0x2a1c14;
  const inst = (geo, mat, colorFn) => { const m = new THREE.InstancedMesh(geo, mat, N); m.castShadow = false; m.receiveShadow = true; if (colorFn) seats.forEach((s, i) => m.setColorAt(i, new THREE.Color(colorFn(s)))); scene.add(m); return m; };
  const crowdSkin = new THREE.MeshPhysicalMaterial({ color: skinC, roughness: 0.45, sheen: 0.2 });
  const C = {
    torso: inst(capG(0.2, 0.32), new THREE.MeshStandardMaterial({ roughness: 0.8 }), (s) => s.c),
    armL: inst(capG(0.055, 0.42), new THREE.MeshStandardMaterial({ roughness: 0.8 }), (s) => s.c),
    armR: inst(capG(0.055, 0.42), new THREE.MeshStandardMaterial({ roughness: 0.8 }), (s) => s.c),
    head: inst(sphG(0.12, 16, 12), crowdSkin),
    beard: inst(new THREE.SphereGeometry(0.125, 16, 8, 0, 2 * PI, PI * 0.64, PI * 0.36), std(beardC, 0.95)),
    tache: inst(new THREE.TorusGeometry(0.03, 0.009, 5, 10, PI), std(beardC, 0.95)),
    eyeW: inst(sphG(0.024, 10, 8), std(0xffffff, 0.3)), eyeW2: inst(sphG(0.024, 10, 8), std(0xffffff, 0.3)),
    pup: inst(sphG(0.012, 8, 6), std(0x111111, 0.3)), pup2: inst(sphG(0.012, 8, 6), std(0x111111, 0.3)),
    brow: inst(boxG(0.055, 0.014, 0.012), std(beardC, 0.9)), brow2: inst(boxG(0.055, 0.014, 0.012), std(beardC, 0.9)),
  };
  for (const k in C) C[k].count = N;
  W.crowd = C;
  const m4 = new THREE.Matrix4(), base = new THREE.Matrix4(), hm = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
  const part = (im, i, M, x, y, z, rx = 0, ry = 0, rz = 0, s = [1, 1, 1]) => {
    e.set(rx, ry, rz); q.setFromEuler(e); sc.set(...s); p.set(x, y, z); m4.compose(p, q, sc); m4.premultiply(M); im.setMatrixAt(i, m4);
  };
  // turn(s, i) → head yaw (relative to the body); cheer 0..1 bounces and raises arms; look: pupils' sideways shift
  W.updateCrowd = (t, cheer, turnTo, turnW) => {
    seats.forEach((s, i) => {
      const bob = cheer * 0.05 * Math.max(0, Math.sin(t * 9 + s.ph));
      e.set(0, s.yaw, 0); q.setFromEuler(e); p.set(s.x, s.y + bob, s.z); sc.set(1, 1, 1); base.compose(p, q, sc);
      part(C.torso, i, base, 0, 0.42, 0, s.lean * 0.3, 0, 0, [1, 1, 0.7]);
      const up = cheer * (0.6 + 0.4 * Math.sin(t * 7 + s.ph * 2));
      part(C.armL, i, base, 0.24, 0.55 + up * 0.25, 0.05, -0.2 - up * 2.4, 0, 0.25 + up * 0.2);
      part(C.armR, i, base, -0.24, 0.55 + up * 0.25, 0.05, -0.2 - up * 2.4, 0, -0.25 - up * 0.2);
      // head yaw: toward turnTo (a world point) by weight turnW
      let hy = Math.sin(t * 0.7 + s.ph) * 0.25 * (1 - turnW);
      if (turnTo && turnW > 0) { const a = Math.atan2(turnTo.x - s.x, turnTo.z - s.z) - s.yaw; const aw = Math.atan2(Math.sin(a), Math.cos(a)); hy = lerp(hy, clamp(aw, -1.3, 1.3), turnW); }
      e.set(-0.1, hy, 0); q.setFromEuler(e); p.set(0, 0.86, 0); hm.compose(p, q, sc); hm.premultiply(base);
      part(C.head, i, hm, 0, 0.12, 0, 0, 0, 0, [1, 1.08, 1.02]);
      part(C.beard, i, hm, 0, 0.12, 0, 0, 0, 0, [1, 1.08, 1.04]);
      part(C.tache, i, hm, 0, 0.085, 0.124, 0, 0, 0, [1.05, 0.55, 0.7]);
      part(C.eyeW, i, hm, 0.045, 0.145, 0.1); part(C.eyeW2, i, hm, -0.045, 0.145, 0.1);
      part(C.pup, i, hm, 0.045, 0.145, 0.121); part(C.pup2, i, hm, -0.045, 0.145, 0.121);
      part(C.brow, i, hm, 0.047, 0.185, 0.115, 0, 0, -0.15); part(C.brow2, i, hm, -0.047, 0.185, 0.115, 0, 0, 0.15);
    });
    for (const k in C) C[k].instanceMatrix.needsUpdate = true;
  };
  // house lights: big panels over the stands; off for the fight, banged on for the reveal
  W.houseMat = new THREE.MeshStandardMaterial({ color: 0x222222, emissive: 0xf4f7ff, emissiveIntensity: 0 });
  for (const [x, z] of [[-9, -9], [9, -9], [-9, 9], [9, 9], [0, -9.5], [0, 9.5], [-9.5, 0], [9.5, 0]]) mesh(scene, boxG(2.4, 0.12, 2.4), W.houseMat, [x, 11.7, z]).castShadow = false;
  W.house = [[-8, -8], [8, -8], [-8, 8], [8, 8]].map(([x, z]) => { const l = new THREE.PointLight(0xf2f5ff, 0, 30, 1.2); l.position.set(x, 10, z); scene.add(l); return l; });

  // ── the fire exit (west wall) ──
  W.exitDoor = new THREE.Group(); W.exitDoor.position.set(-13.84, 0, -0.7); scene.add(W.exitDoor);           // hinged at z = -0.7
  mesh(W.exitDoor, boxG(0.06, 2.3, 1.4), std(0x6a6e76, 0.4, 0.6), [0, 1.15, 0.7]);
  mesh(W.exitDoor, boxG(0.1, 0.06, 1.1), std(0xc8ccd2, 0.3, 0.8), [0.06, 1.05, 0.7]);                        // push bar
  const exitTex = textTexture([{ text: 'EXIT', font: 'bold 150px Arial' }], { w: 512, h: 200, bg: '#0a8a3a', fg: '#ffffff' });
  mesh(scene, new THREE.PlaneGeometry(0.9, 0.35), new THREE.MeshStandardMaterial({ map: exitTex, emissive: 0xffffff, emissiveMap: exitTex, emissiveIntensity: 1.2 }), [-13.83, 2.65, 0], [0, PI / 2, 0]).castShadow = false;
  W.exitLight = new THREE.PointLight(0x3aff8a, 3, 6, 1.5); W.exitLight.position.set(-13.2, 2.6, 0); scene.add(W.exitLight);

  // ── the car park at night ──
  const cp = new THREE.Group(); cp.position.set(CP.x, 0, CP.z); scene.add(cp); W.cp = cp;
  const tarTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); const R2 = rng(12);
    g.fillStyle = '#16171b'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 3000; i++) { const v = 20 + R2() * 30 | 0; g.fillStyle = `rgb(${v},${v},${v + 3})`; g.fillRect(R2() * 256, R2() * 256, 1.5, 1.5); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(12, 12); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  mesh(cp, new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ map: tarTex, roughness: 0.25, metalness: 0.1 }), [0, 0, 0], [-PI / 2, 0, 0]).castShadow = false; // wet tarmac
  for (let z = -8; z <= 8; z += 2.8) mesh(cp, boxG(4.5, 0.005, 0.1), std(0xe8e8e0, 0.6), [9, 0.003, z]).castShadow = false;   // bay lines
  // the arena's outside wall with the fire exit (the door opens outward, toward +x)
  mesh(cp, boxG(0.3, 9, 30), std(0x2a2c33, 0.9), [-0.15, 4.5, 0]);
  W.outDoor = new THREE.Group(); W.outDoor.position.set(0.02, 0, -0.7); cp.add(W.outDoor);
  mesh(W.outDoor, boxG(0.06, 2.3, 1.4), std(0x6a6e76, 0.4, 0.6), [0, 1.15, 0.7]);
  mesh(cp, boxG(0.2, 0.25, 1.8), std(0x3a3c44, 0.6), [0.12, 2.45, 0]);
  W.doorLamp = new THREE.PointLight(0xffd8a0, 4, 9, 1.4); W.doorLamp.position.set(0.6, 2.9, 0); cp.add(W.doorLamp);
  // a street lamp over the taxi rank, and a couple of parked cars as dark shapes
  mesh(cp, new THREE.CylinderGeometry(0.07, 0.09, 6, 10), std(0x3a3c40, 0.5, 0.6), [7.5, 3, -3.2]);
  mesh(cp, boxG(1.2, 0.12, 0.3), std(0x3a3c40, 0.5, 0.6), [7.0, 6, -3.2]);
  mesh(cp, boxG(0.5, 0.06, 0.25), new THREE.MeshStandardMaterial({ color: 0x222222, emissive: 0xffb050, emissiveIntensity: 3 }), [6.6, 5.93, -3.2]).castShadow = false;
  W.street = new THREE.SpotLight(0xffb060, 6, 0, 0.9, 0.5, 0); W.street.position.set(6.6, 5.9, -3.2); W.street.target.position.set(6.6, 0, -1.8);
  W.street.castShadow = true; W.street.shadow.mapSize.set(1024, 1024); cp.add(W.street, W.street.target);
  for (const [x, z, c] of [[11, -6.6, 0x2a3040], [11, 4.6, 0x40302a], [11, 7.4, 0x22262c]]) { mesh(cp, rboxG(4.2, 0.8, 1.8, 0.2), std(c, 0.4, 0.4), [x, 0.6, z]); mesh(cp, rboxG(2.2, 0.6, 1.6, 0.2), std(0x0a0c10, 0.1, 0.5), [x - 0.2, 1.25, z]); }

  // ── the taxi: hollow, so the camera can sit in the back seat. Faces +x; driver on the left (−z) ──
  const taxi = new THREE.Group(); taxi.position.set(6.0, 0, -0.6); cp.add(taxi); W.taxi = taxi;
  const yel = new THREE.MeshPhysicalMaterial({ color: 0xf2b705, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.15 });
  const dark = std(0x111111, 0.6), trim = std(0xb8bcc4, 0.25, 0.9);
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x2a3a4c, roughness: 0.05, metalness: 0.4, transparent: true, opacity: 0.5, side: THREE.DoubleSide });
  mesh(taxi, boxG(4.5, 0.08, 1.78), dark, [0, 0.32, 0]);                                     // floor pan
  mesh(taxi, rboxG(1.2, 0.55, 1.8, 0.12), yel, [1.65, 0.62, 0]);                                // bonnet
  mesh(taxi, rboxG(0.9, 0.55, 1.8, 0.12), yel, [-1.8, 0.62, 0]);                                // boot
  for (const s of [-1, 1]) {
    mesh(taxi, boxG(2.5, 0.6, 0.06), yel, [-0.1, 0.65, s * 0.87]);                              // door panels
    mesh(taxi, boxG(2.5, 0.06, 0.08), trim, [-0.1, 0.96, s * 0.87]);
    mesh(taxi, boxG(2.45, 0.08, 0.07), yel, [-0.12, 1.77, s * 0.86]);
    mesh(taxi, new THREE.PlaneGeometry(2.4, 0.8), glass, [-0.1, 1.37, s * 0.86], [0, 0, 0]);    // side windows
    for (const x of [1.0, -0.15, -1.25]) mesh(taxi, boxG(0.07, 0.85, 0.06), yel, [x, 1.37, s * 0.85]); // pillars
  }
  mesh(taxi, rboxG(2.4, 0.07, 1.76, 0.03), yel, [-0.12, 1.8, 0]);                              // roof
  mesh(taxi, new THREE.PlaneGeometry(1.7, 0.9), glass, [1.18, 1.36, 0], [0, PI / 2, -0.4]);      // windscreen
  mesh(taxi, new THREE.PlaneGeometry(1.7, 0.85), glass, [-1.4, 1.36, 0], [0, -PI / 2, -0.3]);     // rear window
  mesh(taxi, rboxG(0.6, 0.2, 0.25, 0.04), new THREE.MeshStandardMaterial({ map: textTexture([{ text: 'TAXI', font: 'bold 150px Arial' }], { w: 512, h: 200, bg: '#fff4c0', fg: '#111' }), emissive: 0xffe9a0, emissiveIntensity: 0.6 }), [-0.1, 1.93, 0]);
  mesh(taxi, boxG(0.12, 0.35, 1.7), dark, [0.95, 0.85, 0]);                                     // dashboard
  W.taxiWheel = new THREE.Group(); W.taxiWheel.position.set(0.82, 0.98, -0.42); W.taxiWheel.rotation.z = 1.1; taxi.add(W.taxiWheel);
  mesh(W.taxiWheel, new THREE.TorusGeometry(0.17, 0.02, 8, 24), dark, [0, 0, 0], [0, PI / 2, 0]);
  for (const s of [-1, 1]) {                                                                    // front seats
    mesh(taxi, rboxG(0.5, 0.14, 0.55, 0.05), std(0x2a1e16, 0.7), [0.35, 0.55, s * 0.42]);
    mesh(taxi, rboxG(0.12, 0.6, 0.55, 0.05), std(0x2a1e16, 0.7), [0.08, 0.88, s * 0.42], [0, 0, 0.12]);
  }
  mesh(taxi, rboxG(0.5, 0.14, 1.6, 0.05), std(0x2a1e16, 0.7), [-0.75, 0.55, 0]);               // back bench
  mesh(taxi, rboxG(0.12, 0.6, 1.6, 0.05), std(0x2a1e16, 0.7), [-1.0, 0.88, 0], [0, 0, 0.12]);
  W.taxiRearDoor = new THREE.Group(); W.taxiRearDoor.position.set(-1.2, 0, 0.9); taxi.add(W.taxiRearDoor); // passenger side (+z), hinged at its front? hinged at the rear pillar
  mesh(W.taxiRearDoor, boxG(1.05, 0.6, 0.05), yel, [0.55, 0.65, 0]);
  for (const [x, z] of [[1.45, -0.86], [1.45, 0.86], [-1.45, -0.86], [-1.45, 0.86]]) {
    const wg = new THREE.Group(); wg.position.set(x, 0.33, z); taxi.add(wg);
    mesh(wg, new THREE.CylinderGeometry(0.33, 0.33, 0.24, 20), dark, [0, 0, 0], [PI / 2, 0, 0]);
    mesh(wg, new THREE.CylinderGeometry(0.17, 0.17, 0.25, 12), trim, [0, 0, 0], [PI / 2, 0, 0]);
  }
  for (const s of [-1, 1]) {
    mesh(taxi, sphG(0.1, 10, 8), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff2c8, emissiveIntensity: 2 }), [2.25, 0.72, s * 0.62], [0, 0, 0], [0.4, 1, 1]);
    mesh(taxi, boxG(0.04, 0.1, 0.3), new THREE.MeshStandardMaterial({ color: 0x400000, emissive: 0xff1010, emissiveIntensity: 1.5 }), [-2.26, 0.75, s * 0.6]);
  }
  W.cabLight = new THREE.PointLight(0xffd9a8, 0, 3.2, 1.5); W.cabLight.position.set(0.3, 1.45, 0); taxi.add(W.cabLight);
  W.headBeam = new THREE.SpotLight(0xfff2d0, 3, 18, 0.5, 0.5, 1); W.headBeam.position.set(2.3, 0.75, 0); W.headBeam.target.position.set(8, 0, 0); taxi.add(W.headBeam, W.headBeam.target);
  W.moon = new THREE.DirectionalLight(0x8aa0d0, 0.35); W.moon.position.set(CP.x + 10, 20, 10); W.moon.target.position.set(CP.x + 5, 0, 0); scene.add(W.moon, W.moon.target);
}
// ───────────────────────────── people ─────────────────────────────
function makePerson(o) {
  const root = new THREE.Group();
  const r = { root };
  const fabric = (c, r) => new THREE.MeshPhysicalMaterial({ color: c, roughness: r, sheen: 0.6, sheenRoughness: 0.6, sheenColor: new THREE.Color(c).lerp(new THREE.Color(0xffffff), 0.4) });
  const skin = new THREE.MeshPhysicalMaterial({ color: o.skin, roughness: 0.52, sheen: 0.25, sheenColor: new THREE.Color(0xffb69a) });
  const top = o.topSkin ? skin : fabric(o.top, 0.8), bottom = fabric(o.bottom, 0.85), shoe = std(o.shoe, 0.35, 0.1);
  r.skinMat = skin;
  const face = skin.clone(); r.faceMat = face; r.faceBase = new THREE.Color(o.skin); // the head gets its own copy so it can flush
  const handM = o.gloves ? std(o.gloves, 0.45) : skin, armM = o.longSleeves ? top : skin;
  const hairM = std(o.hair, 0.85);
  const M = o.muscle || 0; // 0 = regular guy, 1 = absolute unit
  const thigh = 0.45, shin = 0.42, ankle = o.heels ? 0.13 : 0.07;
  r.d = { thigh, shin, ankle, hipY: thigh + shin + ankle };
  const hips = new THREE.Group(); hips.position.y = r.d.hipY; root.add(hips); r.hips = hips;
  mesh(hips, capG(0.13 + 0.03 * M, 0.12 + 0.06 * M), bottom, [0, 0.02, 0], [0, 0, PI / 2], [1, 1, 0.75]);
  const spine = new THREE.Group(); spine.position.y = 0.06; hips.add(spine); r.spine = spine;
  const tR = 0.2 + 0.14 * M, bR = 0.16 + 0.02 * M, tH = 0.52;
  mesh(spine, new THREE.CylinderGeometry(tR, bR, tH, 18), top, [0, tH / 2, 0], [0, 0, 0], [1, 1, 0.62 + 0.05 * M]);
  mesh(spine, sphG(tR, 18, 10), top, [0, tH, 0], [0, 0, 0], [1, 0.35, 0.62 + 0.05 * M]);
  if (M) {
    // traps, pecs, delts — she is built
    mesh(spine, sphG(0.13), o.topSkin ? skin : top, [0, tH + 0.03, -0.02], [0, 0, 0], [1.8, 0.6, 0.9]);
    if (o.topSkin) for (const s of [-1, 1]) mesh(spine, sphG(0.12), top, [s * 0.1, tH - 0.12, 0.1], [0, 0, 0.12 * s], [1.15, 0.62, 0.42]); // flat pecs, bare chests only
    if (o.topSkin) for (const [x, y] of [[-0.05, 0.22], [0.05, 0.22], [-0.05, 0.14], [0.05, 0.14]]) mesh(spine, sphG(0.035, 8, 6), top, [x, y, 0.14 + 0.02 * M], [0, 0, 0], [1, 0.8, 0.45]); // abs
  }
  // neck + head
  const neck = mesh(spine, new THREE.CylinderGeometry(0.055 + 0.04 * M, 0.06 + 0.05 * M, 0.12, 10), face, [0, tH + 0.06, 0]);
  neck.castShadow = true;
  const head = new THREE.Group(); head.position.set(0, tH + 0.12, 0); spine.add(head); r.head = head;
  const hR = 0.12;
  mesh(head, sphG(hR, 24, 18), face, [0, hR, 0], [0, 0, 0], [1, 1.08, 1.02]);
  mesh(head, sphG(0.022), face, [0, hR - 0.005, hR + 0.005]); // nose
  for (const s of [-1, 1]) mesh(head, sphG(0.025), face, [s * hR, hR, 0], [0, 0, 0], [0.5, 1, 0.8]); // ears
  const white = std(0xffffff, 0.3), black = std(0x111111, 0.3);
  r.eyes = []; r.brows = [];
  for (const s of [-1, 1]) {
    const eye = new THREE.Group(); eye.position.set(s * 0.045, hR + 0.025, hR - 0.02); head.add(eye);
    mesh(eye, sphG(0.026, 14, 10), white);
    mesh(eye, sphG(0.013, 10, 8), black, [0, 0, 0.02]);
    const glint = new THREE.Mesh(sphG(0.0045, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    glint.position.set(0.006, 0.007, 0.031); eye.add(glint);
    r.eyes.push(eye);
    const brow = mesh(head, boxG(0.055, 0.013, 0.012), o.browColor ? std(o.browColor, 0.9) : hairM, [s * 0.047, hR + 0.065, hR - 0.0]);
    if (o.bushy) brow.scale.set(1.35, 2.6, 2.2);
    brow.userData.side = s; brow.userData.y = brow.position.y; r.brows.push(brow);
    if (o.lashes) for (const k of [-1, 0, 1]) mesh(eye, boxG(0.004, 0.02, 0.004), black, [k * 0.012, 0.03, 0.012], [0, 0, -k * 0.4]);
  }
  if (o.lids) {
    // heavy upper lids (half-lidded look); r.lids[i].scale.y opens/closes them
    r.lids = [-1, 1].map((s) => { const g = new THREE.Group(); g.position.set(s * 0.045, hR + 0.025, hR - 0.02); head.add(g);
      mesh(g, new THREE.SphereGeometry(0.029, 14, 8, 0, 2 * PI, 0, PI / 2), face, [0, 0, 0], [-0.55, 0, 0]); return g; });
  }
  // mouth: a lip line that bends into a smile or a frown, and a dark opening (with teeth) behind it
  const mg = new THREE.Group(); mg.position.set(0, hR - 0.05, hR - 0.012); head.add(mg); r.mouth = mg;
  r.lipS = new THREE.Group(); r.lipS.position.z = 0.012; mg.add(r.lipS); // scaled after the arc is rotated
  r.lip = mesh(r.lipS, new THREE.TorusGeometry(0.026, 0.0062, 6, 20, LIP_A), std(o.lips || 0x7a2a2a, 0.4));
  r.hole = mesh(mg, sphG(0.022, 16, 10), std(0x3a0c10, 0.7), [0, 0, 0.006]);
  r.teeth = mesh(mg, boxG(0.032, 0.007, 0.006), std(0xf4f1ea, 0.4), [0, -0.004, 0.013]);
  // beard: a shell round the jaw below the mouth, sideburns, and a moustache over the lip (r.beard)
  if (o.beard) {
    const bm = new THREE.MeshStandardMaterial({ color: o.beard, roughness: 0.95, emissive: o.beard, emissiveIntensity: 0.25 }); const g = new THREE.Group(); head.add(g); r.beard = g;
    mesh(g, new THREE.SphereGeometry(hR * 1.045, 24, 12, 0, 2 * PI, PI * 0.64, PI * 0.36), bm, [0, hR, 0], [0, 0, 0], [1, 1.08, 1.04]);
    mesh(g, new THREE.TorusGeometry(0.03, 0.009, 6, 16, PI), bm, [0, hR - 0.035, hR + 0.004], [0, 0, 0], [1.05, 0.55, 0.7]);
  }
  // hair
  if (o.hairStyle === 'bald') {
    // nothing: a shiny dome
  } else if (o.hairStyle === 'big') {
    mesh(head, sphG(0.17, 20, 14), hairM, [0, hR + 0.05, -0.05], [0, 0, 0], [1.15, 1.0, 1.0]);
    mesh(head, sphG(0.08, 14, 10), hairM, [0, hR + 0.21, -0.04]);
    mesh(head, new THREE.SphereGeometry(0.13, 16, 12, 0, 2 * PI, 0, PI / 2), hairM, [0, hR + 0.02, 0.02], [-0.3, 0, 0], [1.02, 0.7, 0.9]);
    for (const s of [-1, 1]) mesh(head, new THREE.TorusGeometry(0.03, 0.006, 6, 14), std(0xf5c542, 0.2, 1), [s * 0.125, hR - 0.05, 0], [0, PI / 2, 0]);
  } else if (o.hairStyle === 'perm') {
    // tight white perm: a cloud of small curls
    const R = rng(5);
    for (let i = 0; i < 46; i++) {
      const th = R() * 2 * PI, ph = R() * 1.25;
      const x = Math.sin(ph) * Math.cos(th) * 0.13, y = hR + 0.02 + Math.cos(ph) * 0.12, z = Math.sin(ph) * Math.sin(th) * 0.13 - 0.02;
      if (z > 0.06 && y < hR + 0.09) continue; // keep the face clear
      mesh(head, sphG(0.038 + R() * 0.012, 10, 8), hairM, [x, y, z]);
    }
  } else if (o.hairStyle === 'bob') {
    mesh(head, new THREE.SphereGeometry(hR * 1.16, 20, 14, 0, 2 * PI, 0, PI * 0.62), hairM, [0, hR + 0.01, -0.02], [-0.2, 0, 0], [1.05, 1.0, 1.08]);
    mesh(head, new THREE.CylinderGeometry(hR * 1.12, hR * 1.18, 0.12, 20, 1, true, PI * 0.72, PI * 1.56), hairM, [0, hR - 0.03, -0.01]);
  } else if (o.hairStyle === 'swept') {
    mesh(head, new THREE.SphereGeometry(hR * 1.07, 20, 12, 0, 2 * PI, 0, PI / 2), hairM, [0, hR + 0.03, -0.03], [-0.42, 0, 0], [1.02, 0.9, 1.12]);
    mesh(head, sphG(0.06, 12, 8), hairM, [0, hR + 0.11, 0.04], [0, 0, 0], [1.6, 0.55, 1]);
  } else {
    mesh(head, new THREE.SphereGeometry(hR * 1.06, 20, 12, 0, 2 * PI, 0, PI / 2), hairM, [0, hR + 0.02, -0.012], [-0.25, 0, 0], [1, 0.85, 1.05]);
  }
  if (o.cap) {
    const capM = std(o.cap, 0.75);
    mesh(head, new THREE.SphereGeometry(hR * 1.1, 20, 12, 0, 2 * PI, 0, PI / 2), capM, [0, hR + 0.025, -0.005], [-0.12, 0, 0], [1, 0.82, 1.04]);
    mesh(head, boxG(0.17, 0.012, 0.11), capM, [0, hR + 0.045, hR + 0.04], [0.12, 0, 0]);
    mesh(head, sphG(0.012, 8, 6), capM, [0, hR + 0.12, 0]);
  }
  // ear defenders: two orange cups on a black band (r.muffs; parent it to head or spine as needed)
  if (o.muffs) {
    const g = new THREE.Group(); r.muffs = g;
    const om = std(0xff7a12, 0.45), bm = std(0x151515, 0.5);
    for (const s of [-1, 1]) { mesh(g, new THREE.CylinderGeometry(0.048, 0.048, 0.05, 16), om, [s * 0.135, 0, 0], [0, 0, PI / 2]); mesh(g, new THREE.CylinderGeometry(0.03, 0.03, 0.02, 12), bm, [s * 0.16, 0, 0], [0, 0, PI / 2]); }
    mesh(g, new THREE.TorusGeometry(0.14, 0.012, 6, 24, PI), bm, [0, 0, 0]);
  }
  if (o.glasses) {
    const gold = std(0xd4a640, 0.25, 0.9);
    for (const s of [-1, 1]) mesh(head, new THREE.TorusGeometry(0.032, 0.005, 6, 20), gold, [s * 0.046, hR + 0.025, hR + 0.012]);
    mesh(head, boxG(0.03, 0.005, 0.005), gold, [0, hR + 0.03, hR + 0.014]);
  }
  if (o.shades) {
    // wraparound sunglasses pushed up on the head; can slide off and fall (r.shades)
    r.shades = new THREE.Group(); r.shades.position.set(0, hR + 0.115, 0.05); r.shades.rotation.x = -0.5; head.add(r.shades);
    const lens = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.05, metalness: 0.6 });
    mesh(r.shades, new THREE.CylinderGeometry(0.125, 0.125, 0.045, 24, 1, true, -1.1, 2.2), lens, [0, 0, -0.04], [0, 0, 0]);
  }
  if (o.tears) {
    r.tears = [];
    const tm = new THREE.MeshStandardMaterial({ color: 0x8fd3ff, roughness: 0.05, transparent: true, opacity: 0.85 });
    for (const s of [-1, 1]) { const d = mesh(head, sphG(0.012, 10, 8), tm, [s * 0.05, hR, hR + 0.01], [0, 0, 0], [1, 1.3, 1]); d.visible = false; r.tears.push(d); }
  }
  if (o.sweat) {
    r.sweat = new THREE.Group(); head.add(r.sweat);
    const sm = new THREE.MeshStandardMaterial({ color: 0x7cc8ff, roughness: 0.1, transparent: true, opacity: 0.9 });
    mesh(r.sweat, sphG(0.022), sm, [0.1, hR + 0.07, hR - 0.03]);
    mesh(r.sweat, new THREE.ConeGeometry(0.0215, 0.04, 10), sm, [0.1, hR + 0.1, hR - 0.03]);
    r.sweat.visible = false;
  }
  if (o.chain) mesh(spine, new THREE.TorusGeometry(0.075, 0.006, 6, 24), std(0xe0b84a, 0.2, 1), [0, tH + 0.02, 0.03], [PI / 2 - 0.35, 0, 0]);
  if (o.collar) for (const s of [-1, 1]) mesh(spine, boxG(0.07, 0.012, 0.05), std(o.collar, 0.7), [s * 0.045, tH + 0.01, 0.095], [0.5, 0, s * 0.5]);
  if (o.cravat) { const cm = std(o.cravat, 0.55); mesh(spine, sphG(0.04, 10, 8), cm, [0, tH + 0.02, 0.1], [0, 0, 0], [1.1, 0.8, 0.8]); mesh(spine, new THREE.ConeGeometry(0.045, 0.12, 10), cm, [0, tH - 0.06, 0.115], [PI, 0, 0], [1, 1, 0.45]); }
  if (o.cardigan) { const bm = std(0x5a3a1a, 0.4); mesh(spine, boxG(0.03, tH * 0.82, 0.02), std(o.cardiganTrim || o.top, 0.8), [0, tH * 0.45, 0.12]); for (let i = 0; i < 4; i++) mesh(spine, sphG(0.009, 8, 6), bm, [0, 0.06 + i * 0.1, 0.132]); }
  if (o.pearls) for (let i = 0; i < 16; i++) { const a = i / 16 * 2 * PI; mesh(spine, sphG(0.011, 8, 6), std(0xf4efe4, 0.2), [Math.sin(a) * 0.08, tH + 0.02 - Math.max(0, Math.cos(a)) * 0.03, Math.cos(a) * 0.065 + 0.01]); }
  if (o.skirt) {
    const sk = mesh(hips, new THREE.CylinderGeometry(0.17, 0.27, 0.48, 20, 1, true), new THREE.MeshPhysicalMaterial({ color: o.skirt, roughness: 0.85, sheen: 0.5, side: THREE.DoubleSide }), [0, -0.2, 0]);
    sk.castShadow = true;
  }
  // arms
  const shX = tR * 0.98, shY = tH - 0.04;
  const upL = 0.29, foreL = 0.27;
  const armR_ = 0.05 + 0.035 * M, foreR_ = 0.042 + 0.026 * M;
  r.arm = {}; r.elbow = {};
  for (const [side, s] of [['L', 1], ['R', -1]]) {
    const arm = new THREE.Group(); arm.position.set(s * shX, shY, 0); spine.add(arm);
    mesh(arm, capG(armR_ + (o.longSleeves ? 0.008 : 0), upL - armR_), armM, [0, -upL / 2, 0]);
    if (o.sleeves) mesh(arm, capG(armR_ + 0.018, 0.08), top, [0, -0.05, 0]);
    if (M) {
      mesh(arm, sphG(0.1), skin, [0, -0.02, 0], [0, 0, 0], [1.05, 0.95, 1.0]); // delt
      r['bicep' + side] = mesh(arm, sphG(0.075), skin, [0, -upL * 0.55, 0.035], [0, 0, 0], [1, 1.3, 1]);
    }
    const elbow = new THREE.Group(); elbow.position.y = -upL; arm.add(elbow);
    mesh(elbow, capG(foreR_ + (o.longSleeves ? 0.006 : 0), foreL - foreR_), armM, [0, -foreL / 2, 0]);
    if (o.longSleeves) mesh(elbow, new THREE.CylinderGeometry(foreR_ + 0.004, foreR_ + 0.004, 0.03, 10), skin, [0, -foreL + 0.005, 0]);
    r['handMesh' + side] = mesh(elbow, sphG(0.05 + 0.02 * M), handM, [0, -foreL - 0.03, 0], [0, 0, 0], [0.8, 1, 0.7]);
    if (o.gloves) mesh(elbow, new THREE.CylinderGeometry(foreR_ + 0.012, foreR_ + 0.006, 0.07, 10), handM, [0, -foreL + 0.02, 0]);
    if (o.handbag && side === 'L') {
      const bag = new THREE.Group(); bag.position.set(0, -0.12, 0.02); elbow.add(bag);
      mesh(bag, new THREE.TorusGeometry(0.05, 0.006, 6, 16, PI), std(0x111111, 0.2), [0, 0, 0], [0, PI / 2, 0]);
      mesh(bag, rboxG(0.07, 0.13, 0.17, 0.02), std(0x0d0d0d, 0.15, 0.1), [0, -0.1, 0]);
      mesh(bag, boxG(0.072, 0.02, 0.03), std(0xd4a640, 0.25, 0.9), [0, -0.05, 0]);
    }
    if (o.hanky && side === 'R') r.hanky = mesh(elbow, new THREE.PlaneGeometry(0.09, 0.09), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, side: THREE.DoubleSide }), [0, -foreL - 0.07, 0.04], [0.3, 0.6, 0.4]);
    if (o.nails) mesh(elbow, boxG(0.06, 0.02, 0.05), std(0xd6005f, 0.2), [0, -foreL - 0.07, 0.01]);
    r.arm[side] = arm; r.elbow[side] = elbow;
    r.hand = r.hand || {}; r.fore = r.fore || {};
    const hp = new THREE.Group(); hp.position.set(0, -foreL - 0.03, 0.01); elbow.add(hp); r.hand[side] = hp;
    const fp = new THREE.Group(); fp.position.set(0, -foreL * 0.45, 0.04); elbow.add(fp); r.fore[side] = fp;
  }
  // legs
  r.leg = {}; r.knee = {}; r.foot = {};
  const thR = 0.075 + 0.05 * M, shR = 0.06 + 0.025 * M;
  for (const [side, s] of [['L', 1], ['R', -1]]) {
    const leg = new THREE.Group(); leg.position.set(s * (0.09 + 0.03 * M), 0, 0); hips.add(leg);
    mesh(leg, capG(thR, thigh - thR), bottom, [0, -thigh / 2, 0]);
    if (o.stripes) mesh(leg, boxG(0.012, thigh, 0.018), std(0xffffff, 0.6), [s * (thR + 0.002), -thigh / 2, 0]);
    const knee = new THREE.Group(); knee.position.y = -thigh; leg.add(knee);
    mesh(knee, capG(shR + (o.baggy || 0), shin - shR), o.shinColor ? std(o.shinColor, 0.6) : o.bareShins ? skin : bottom, [0, -shin / 2, 0]);
    if (o.stripes) mesh(knee, boxG(0.012, shin * 0.9, 0.018), std(0xffffff, 0.6), [s * (shR + (o.baggy || 0) + 0.002), -shin / 2, 0]);
    if (o.socks) mesh(knee, new THREE.CylinderGeometry(shR + 0.006, shR + 0.004, 0.16, 12), std(0xf6f6f2, 0.9), [0, -shin + 0.06, 0]);
    if (M) mesh(knee, sphG(0.07), bottom, [0, -shin * 0.32, -0.03], [0, 0, 0], [1, 1.5, 1]); // calves
    const foot = new THREE.Group(); foot.position.y = -shin; knee.add(foot);
    if (o.heels) {
      const sh = std(0xc8102e, 0.25, 0.2);
      const f = mesh(foot, boxG(0.09, 0.045, 0.21), sh, [0, -0.07, 0.06], [0.55, 0, 0]);
      mesh(foot, new THREE.CylinderGeometry(0.009, 0.006, 0.12, 6), sh, [0, -0.09, -0.04]);
      mesh(foot, boxG(0.08, 0.02, 0.04), sh, [0, -0.13, 0.135]);
      f.castShadow = true;
    } else {
      mesh(foot, boxG(0.1, 0.07, 0.25), shoe, [0, -ankle + 0.035, 0.06]);
      mesh(foot, boxG(0.102, 0.02, 0.252), std(0xffffff, 0.6), [0, -ankle + 0.01, 0.06]);
    }
    r.leg[side] = leg; r.knee[side] = knee; r.foot[side] = foot;
  }
  root.scale.setScalar(o.scale || 1);
  r.scale = o.scale || 1;
  return r;
}


// ───────────── poses (plain objects that can be blended) ─────────────
const J = ['spineX', 'spineY', 'spineZ', 'headX', 'headY', 'headZ', 'aLX', 'aLY', 'aLZ', 'eLX', 'eLZ', 'aRX', 'aRY', 'aRZ', 'eRX', 'eRZ',
  'lLX', 'lLZ', 'kL', 'fL', 'lRX', 'lRZ', 'kR', 'fR', 'hipDrop', 'brow', 'mouth', 'eyeS', 'smile', 'browUp', 'squint', 'flush'];
const P0 = () => Object.fromEntries(J.map((k) => [k, 0]));
const FLUSH = new THREE.Color(0xd8282a), LIP_A = 0.75 * PI, LIP_R = 0.026, LIP_C = Math.cos(LIP_A / 2); // lip arc: corners sit LIP_C·R from its middle
// expressions, mixed into a pose with mix(p, w, EXP.name)
const EXP = {
  grin: { smile: 1, mouth: 0.22, squint: 0.25 }, laugh: { smile: 1, mouth: 0.7, squint: 0.55, browUp: 0.3 },
  smug: { smile: 0.6, brow: 0.3, squint: 0.4 }, happy: { smile: 0.85, mouth: 0.12, browUp: 0.25 },
  shock: { browUp: 1, eyeS: 0.3, mouth: 0.6, smile: -0.2, brow: -0.2 }, angry: { brow: 1, smile: -0.75, squint: 0.35, flush: 0.45 },
  rage: { brow: 1, smile: -0.6, mouth: 0.5, squint: 0.3, flush: 0.85 }, determined: { brow: 0.75, smile: -0.2, squint: 0.5 },
  sad: { brow: -0.85, smile: -0.8, browUp: 0.35 }, annoyed: { brow: 0.5, smile: -0.5, squint: 0.3 },
  flat: { smile: -0.2, squint: 0.45, brow: 0.1 }, disgust: { brow: 0.6, smile: -0.85, squint: 0.85 },
  wince: { brow: -0.6, smile: -0.55, squint: 0.75 }, joy: { smile: 1, mouth: 0.85, browUp: 0.6, flush: 1 },
  worried: { brow: -0.7, smile: -0.35, browUp: 0.4 }, excited: { smile: 1, mouth: 0.45, browUp: 0.6, eyeS: 0.12 },
};
const P = {
  stand: () => ({ ...P0(), aLZ: 0.1, aRZ: -0.1, eLX: -0.15, eRX: -0.15 }),
  sit: () => ({ ...P0(), lLX: -PI / 2, lRX: -PI / 2, kL: PI / 2, kR: PI / 2, aLX: -0.95, aRX: -0.95, eLX: -0.55, eRX: -0.55, aLZ: 0.12, aRZ: -0.12 }),
  walk: (ph, amp = 0.55, armAmp = 0.7) => {
    const s = Math.sin(ph), c = Math.cos(ph);
    return {
      ...P0(), lLX: -s * amp, lRX: s * amp,
      kL: Math.max(0, c) * amp * 1.5 + 0.05, kR: Math.max(0, -c) * amp * 1.5 + 0.05,
      aLX: s * amp * armAmp, aRX: -s * amp * armAmp, eLX: -0.3, eRX: -0.3, aLZ: 0.08, aRZ: -0.08,
      hipDrop: 0.035 * Math.abs(c) * amp / 0.55, spineY: 0.12 * s * amp,
    };
  },
  crouch: (a) => ({ ...P0(), lLX: -a, lRX: -a, kL: 2 * a, kR: 2 * a, fL: -a, fR: -a, spineX: a * 0.8, headX: -a * 0.6, aLX: -a * 0.7, aRX: -a * 0.7, eLX: -0.3, eRX: -0.3 }),
};
function blend(a, b, u) { const o = {}; for (const k of J) o[k] = lerp(a[k], b[k], u); return o; }
function hipsAuto(r, p) {
  const d = r.d;
  const footY = (lx, k) => d.thigh * Math.cos(lx) + d.shin * Math.cos(lx + k);
  return Math.max(footY(p.lLX, p.kL), footY(p.lRX, p.kR)) + d.ankle - p.hipDrop;
}
function applyPose(r, p) {
  r.spine.rotation.set(p.spineX, p.spineY, p.spineZ);
  r.head.rotation.set(p.headX, p.headY, p.headZ);
  r.arm.L.rotation.set(p.aLX, p.aLY, p.aLZ); r.elbow.L.rotation.set(p.eLX, 0, p.eLZ);
  r.arm.R.rotation.set(p.aRX, p.aRY, p.aRZ); r.elbow.R.rotation.set(p.eRX, 0, p.eRZ);
  r.leg.L.rotation.set(p.lLX, 0, p.lLZ); r.knee.L.rotation.x = p.kL; r.foot.L.rotation.x = p.fL;
  r.leg.R.rotation.set(p.lRX, 0, p.lRZ); r.knee.R.rotation.x = p.kR; r.foot.R.rotation.x = p.fR;
  // hips height keeps the lowest foot on the ground for standing / crouching poses
  r.hips.position.y = hipsAuto(r, p);
  // face: brow > 0 angry, < 0 worried; mouth 0..1 open; eyeS = eye scale bump
  // smile: -1 frown .. +1 grin; browUp: surprise; squint: narrowed eyes; flush: red face (rage or joy)
  for (const b of r.brows) { b.rotation.z = b.userData.side * p.brow * 0.45; b.position.y = b.userData.y + 0.02 * p.browUp - 0.006 * Math.max(0, p.brow); }
  const sm = clamp(p.smile, -1, 1), op = clamp(p.mouth, 0, 1.2), sy = 0.1 + 0.9 * Math.abs(sm), wx = 1 + 0.2 * Math.max(0, sm) - 0.12 * op;
  r.lipS.scale.set(wx, 1, 1);
  if (sm >= 0) { // ∪: corners up at the mouth line, the lower lip drops as the jaw opens
    const s2 = sy + 0.7 * op;
    r.lip.rotation.z = -PI / 2 - LIP_A / 2; r.lipS.scale.y = s2; r.lipS.position.y = LIP_C * LIP_R * s2 + 0.003 * sm;
    const span = Math.max((1 - LIP_C) * LIP_R * s2, 0.03 * op) * clamp(op * 4);
    r.hole.scale.set(wx * Math.sin(LIP_A / 2) * LIP_R / 0.022 * 0.95, Math.max(0.01, span / 2 / 0.022), 0.45); r.hole.position.y = -span / 2 + 0.003 * sm;
  } else {       // ∩: corners down, the opening hangs below the upper lip
    r.lip.rotation.z = PI / 2 - LIP_A / 2; r.lipS.scale.y = sy; r.lipS.position.y = -LIP_C * LIP_R * sy - 0.002;
    const span = 0.034 * op;
    r.hole.scale.set(wx * 0.95, Math.max(0.01, span / 2 / 0.022), 0.45); r.hole.position.y = -0.002 - span / 2;
  }
  r.hole.visible = op > 0.02;
  r.teeth.visible = op > 0.15 && sm > -0.3; r.teeth.position.y = r.hole.position.y + r.hole.scale.y * 0.022 - 0.0045; r.teeth.scale.x = r.hole.scale.x * 0.8;
  for (const e of r.eyes) e.scale.set(1 + p.eyeS, (1 + p.eyeS) * (1 - 0.6 * clamp(p.squint)), 1 + p.eyeS);
  r.faceMat.color.copy(r.faceBase).lerp(FLUSH, 0.55 * clamp(p.flush));
}
function placeRoot(r, x, y, z, yaw) { r.root.position.set(x, y, z); r.root.rotation.set(0, yaw, 0); }
const FACE_PX = PI / 2, FACE_NX = 3 * PI / 2, FACE_NZ = PI;
const toWorld = (cp, lx, lz) => [cp.x + lx * Math.cos(cp.yaw) + lz * Math.sin(cp.yaw), cp.z - lx * Math.sin(cp.yaw) + lz * Math.cos(cp.yaw)];
// ───────────── cast ─────────────
// Every Johnny shares one head: tanned, bald, short dark beard and moustache, dark brows.
const SKIN = 0xd89c78, BEARD = 0x2a1c14, OSKIN = 0x8c5a38; // Johnny's tan; Osama's olive-brown
const JOHNNY_HEAD = { skin: SKIN, hair: BEARD, hairStyle: 'bald', beard: BEARD, browColor: BEARD, lips: 0x9a5048 };
const mk = (o) => { const r = makePerson({ ...JOHNNY_HEAD, ...o }); scene.add(r.root); return r; };
// boxing gloves: the hands become big padded mitts with a cuff
function gloveUp(r, color) {
  const gm = new THREE.MeshPhysicalMaterial({ color, roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.25 });
  for (const s of ['L', 'R']) {
    const h = r['handMesh' + s]; h.material = gm; h.scale.set(1.45, 1.55, 1.5); h.position.z += 0.012;
    mesh(r.elbow[s], new THREE.CylinderGeometry(0.06, 0.055, 0.09, 12), std(0xf2f2f2, 0.5), [0, -0.255, 0]);
  }
}
const bowTie = (r, c = 0x111111) => { const m = std(c, 0.5); for (const s of [-1, 1]) mesh(r.spine, new THREE.ConeGeometry(0.03, 0.05, 4), m, [s * 0.025, 0.535, 0.1], [0, 0, s * PI / 2]); mesh(r.spine, sphG(0.012, 8, 6), m, [0, 0.535, 0.105]); };

// JOHNNY SINS, the fighter: bare chest, black trunks with a white band, blue gloves
const johnny = mk({ topSkin: true, top: SKIN, bottom: 0x111111, bareShins: true, shoe: 0x111111, muscle: 0.75 });
gloveUp(johnny, 0x1f4fd0);
mesh(johnny.hips, new THREE.CylinderGeometry(0.19, 0.19, 0.06, 18), std(0xf2f2f2, 0.5), [0, 0.09, 0], [0, 0, 0], [1, 1, 0.78]);

// OSAMA: tall and thin, olive-brown skin, long grey beard, white turban, camo jacket as his robe, white shorts, red gloves
function makeOsama(skin) {
const osama = mk({ skin, top: 0x5a5e3a, longSleeves: true, bottom: 0xf0f0f0, bareShins: true, shoe: 0x111111, scale: 1.07 });
gloveUp(osama, 0xc8141e);
{
  // camo blotches on the jacket
  const R = rng(4), cm = [std(0x3e4228, 0.85), std(0x7a7450, 0.85), std(0x2c2e1e, 0.85)];
  for (let i = 0; i < 16; i++) { const a = (R() - 0.5) * 2.6, y = 0.08 + R() * 0.4; mesh(osama.spine, sphG(0.05 + R() * 0.03, 8, 6), cm[i % 3], [Math.sin(a) * 0.185, y, Math.cos(a) * 0.125], [0, a, 0], [1, 0.7, 0.25]).castShadow = false; }
  for (const s of ['L', 'R']) for (let i = 0; i < 3; i++) mesh(osama.arm[s], sphG(0.035, 8, 6), cm[(i + 1) % 3], [0, -0.06 - i * 0.08, 0.045], [0, 0, 0], [1, 0.8, 0.3]).castShadow = false;
  // the disguise: a long grey beard, a white turban, and grey brows over his own (osama.disguise)
  const D = new THREE.Group(); osama.head.add(D); osama.disguise = D;
  const gb = new THREE.MeshStandardMaterial({ color: 0xd2cec6, roughness: 0.95, emissive: 0x6a6660, emissiveIntensity: 0.35 }), tw = new THREE.MeshPhysicalMaterial({ color: 0xf4f2ec, roughness: 0.85, sheen: 0.6, sheenColor: new THREE.Color(0xffffff) });
  mesh(D, new THREE.SphereGeometry(0.128, 22, 12, 0, 2 * PI, PI * 0.645, PI * 0.355), gb, [0, 0.12, 0], [0, 0, 0], [1.03, 1.1, 1.07]);
  // the long beard: overlapping tufts, widest at the jaw, tapering to a point on the chest
  for (const [x, y, z, sx, sy, sz] of [[0, 0.02, 0.075, 0.105, 0.1, 0.07], [0, -0.06, 0.08, 0.085, 0.12, 0.06], [0, -0.15, 0.075, 0.06, 0.1, 0.045], [0, -0.22, 0.065, 0.035, 0.07, 0.03],
    [-0.055, -0.02, 0.06, 0.06, 0.1, 0.06], [0.055, -0.02, 0.06, 0.06, 0.1, 0.06], [-0.03, -0.1, 0.075, 0.05, 0.1, 0.045], [0.03, -0.1, 0.075, 0.05, 0.1, 0.045]])
    mesh(D, sphG(1, 14, 10), gb, [x, y, z], [0.12, 0, 0], [sx, sy, sz]);
  mesh(D, new THREE.TorusGeometry(0.03, 0.01, 6, 16, PI), gb, [0, 0.085, 0.124], [0, 0, 0], [1.1, 0.6, 0.7]);    // grey moustache
  mesh(D, sphG(0.15, 24, 16), tw, [0, 0.27, -0.01], [-0.12, 0, 0], [1.0, 0.88, 1.04]);                     // the turban: one smooth wrap
  for (let i = 0; i < 2; i++) mesh(D, new THREE.TorusGeometry(0.13 - i * 0.02, 0.022, 10, 30, PI * 1.2), tw, [0, 0.215 + i * 0.045, 0.0], [PI / 2 - 0.12, 0, 0.6 + i * 1.2], [1, 1.06, 1]); // folds
  osama.greyBrows = osama.brows.map((b) => mesh(b, boxG(0.058, 0.016, 0.014), gb, [0, 0, 0.003]));
  osama.beard.visible = false;    // his own short beard hides under the long one until the unmasking
}
return osama;
}
const osama = makeOsama(OSKIN);
// the last twist: Johnny, dressed as Osama
const fakeOsama = makeOsama(SKIN);

// the mouthguard that flies out in the hook
const guard = new THREE.Group(); scene.add(guard);
mesh(guard, new THREE.TorusGeometry(0.03, 0.012, 6, 14, PI), std(0x2a8af0, 0.3), [0, 0, 0], [PI / 2, 0, 0], [1, 1, 1.4]);
guard.visible = false;

// JOHNNY'S OTHER OUTFITS (one man, quick-changing): the announcer (tux), the referee (blue-grey shirt, bow tie),
// the cornerman (black tee, towel), the taxi driver (flat cap)
const announcer = mk({ top: 0x111114, longSleeves: true, bottom: 0x111114, shoe: 0x0a0a0a, muscle: 0.3 });
mesh(announcer.spine, boxG(0.13, 0.32, 0.02), std(0xf4f4f4, 0.5), [0, 0.37, 0.12]);
bowTie(announcer);
const ref = mk({ top: 0xb8c6d8, bottom: 0x15151a, shoe: 0x0a0a0a, muscle: 0.3, sleeves: true });
bowTie(ref);
const cornerman = mk({ top: 0x151515, bottom: 0x2a3a5a, shoe: 0x222222, muscle: 0.4 });
const towelM = new THREE.MeshPhysicalMaterial({ color: 0xf2f2f2, roughness: 0.95, sheen: 0.8 });
mesh(cornerman.spine, boxG(0.42, 0.05, 0.14), towelM, [0, 0.52, -0.02], [0, 0, 0]);
for (const s of [-1, 1]) mesh(cornerman.spine, boxG(0.11, 0.3, 0.04), towelM, [s * 0.11, 0.38, 0.13]);
const driver = mk({ top: 0x3a4632, longSleeves: true, bottom: 0x2a2a30, shoe: 0x1a1a1a, cap: 0x4a3a2a, muscle: 0.3 });
const CAST = { johnny, osama, announcer, ref, cornerman, driver, fakeOsama };

// ── props carried by people ──
const sponge = mesh(scene, rboxG(0.12, 0.07, 0.09, 0.025), std(0xf2d23a, 0.9), [0, 0, 0]);
const water = (() => { // the spit: a spray of droplets
  const m = new THREE.InstancedMesh(sphG(0.012, 6, 5), new THREE.MeshStandardMaterial({ color: 0xcfe8ff, emissive: 0x4a6a8a, roughness: 0.05, transparent: true, opacity: 0.85 }), 90); m.castShadow = false; m.frustumCulled = false; scene.add(m); m.count = 0; return m;
})();
// ───────────── more Johnnys: every other job in the building ─────────────
// Osama's own skin under the disguise make-up: olive-brown; it turns out to be Johnny's at the unmasking
const hatOn = (r) => { const g = new THREE.Group(); g.position.set(0, 0, 0); r.head.add(g); return g; };
const glow = (c, e = 0.25) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.5, emissive: c, emissiveIntensity: e });
function hardHat(r, c = 0xf2c418) { const g = hatOn(r), m = glow(c, 0.15);
  mesh(g, new THREE.SphereGeometry(0.138, 20, 10, 0, 2 * PI, 0, PI / 2), m, [0, 0.165, -0.005], [0, 0, 0], [1, 0.95, 1.08]);
  mesh(g, new THREE.CylinderGeometry(0.165, 0.165, 0.012, 24), m, [0, 0.168, 0.02], [0.08, 0, 0], [1, 1, 1.12]);
  mesh(g, boxG(0.03, 0.02, 0.25), m, [0, 0.3, 0]); return g; }
function chefHat(r) { const g = hatOn(r), m = glow(0xffffff, 0.2);
  mesh(g, new THREE.CylinderGeometry(0.11, 0.12, 0.16, 20), m, [0, 0.29, -0.01]);
  for (const [x, z] of [[0, 0], [0.07, 0.03], [-0.07, 0.03], [0.04, -0.07], [-0.04, -0.07]]) mesh(g, sphG(0.085, 14, 10), m, [x, 0.4, z - 0.01]); return g; }
function pilotCap(r, c = 0x1a2544, band = 0xd4a640) { const g = hatOn(r);
  mesh(g, new THREE.CylinderGeometry(0.16, 0.128, 0.08, 24), std(c, 0.5), [0, 0.25, -0.005], [-0.08, 0, 0]);
  mesh(g, new THREE.CylinderGeometry(0.13, 0.13, 0.022, 24), std(band, 0.3, 0.8), [0, 0.215, 0], [-0.08, 0, 0]);
  mesh(g, new THREE.CylinderGeometry(0.09, 0.09, 0.01, 18, 1, false, -PI / 2, PI), std(0x0a0a0a, 0.2), [0, 0.215, 0.09], [0.2, 0, 0]);
  mesh(g, sphG(0.022, 10, 8), std(band, 0.3, 0.9), [0, 0.255, 0.155], [0, 0, 0], [1.4, 1, 0.4]); return g; }
function fireHelmet(r) { const g = hatOn(r), m = glow(0xc81a1a, 0.15);
  mesh(g, new THREE.SphereGeometry(0.14, 20, 10, 0, 2 * PI, 0, PI / 2), m, [0, 0.17, 0], [0, 0, 0], [1, 1.05, 1.1]);
  mesh(g, new THREE.CylinderGeometry(0.2, 0.2, 0.014, 24), m, [0, 0.17, -0.04], [-0.12, 0, 0], [0.95, 1, 1.25]);
  mesh(g, boxG(0.09, 0.11, 0.015), std(0xd4a640, 0.3, 0.9), [0, 0.25, 0.15], [-0.35, 0, 0]); return g; }
function astroHelmet(r) { const g = hatOn(r);
  mesh(g, sphG(0.215, 28, 20), new THREE.MeshPhysicalMaterial({ color: 0xdfeeff, roughness: 0.05, transmission: 0.0, transparent: true, opacity: 0.22, depthWrite: false }), [0, 0.12, 0.01]);
  mesh(g, new THREE.TorusGeometry(0.15, 0.04, 10, 28), std(0xf2f2f2, 0.5), [0, -0.07, 0], [PI / 2, 0, 0]); return g; }
function paperHat(r) { const g = hatOn(r), m = glow(0xffffff, 0.2);
  mesh(g, boxG(0.09, 0.07, 0.26), m, [0, 0.27, 0], [0, 0, 0]); mesh(g, boxG(0.12, 0.02, 0.24), std(0xc8141e, 0.5), [0, 0.235, 0]); return g; }
function hiVis(r) { const m = glow(0xd8f020, 0.35), s = std(0xd8d8d8, 0.3, 0.6);
  mesh(r.spine, new THREE.CylinderGeometry(0.218, 0.178, 0.42, 18, 1, true), m, [0, 0.27, 0], [0, 0, 0], [1, 1, 0.66]);
  for (const y of [0.17, 0.32]) mesh(r.spine, new THREE.CylinderGeometry(0.222 - (y - 0.17) * 0.1, 0.214 - (y - 0.17) * 0.1, 0.035, 18, 1, true), s, [0, y, 0], [0, 0, 0], [1, 1, 0.67]); }
function textBoard(lines, w, h, opts) { return new THREE.MeshStandardMaterial({ map: textTexture(lines, opts), roughness: 0.6, emissive: 0xffffff, emissiveMap: textTexture(lines, opts), emissiveIntensity: 0.25 }); }

// the ringside desk: three judges and the timekeeper, chairs hidden behind it, a desk lamp over them
{ const l = new THREE.PointLight(0xfff0d8, 4, 4.5, 1.5); l.position.set(-0.2, 2.4, 4.6); scene.add(l); }
for (const x of [-1.35, -0.35, 0.35, 1.05]) mesh(scene, boxG(0.42, 0.49, 0.42), std(0x18191e, 0.8), [x, 0.245, 5.12]);
const timekeeper = mk({ top: 0x2a3a5a, longSleeves: true, bottom: 0x2a3a5a, shoe: 0x1a1a1a, muscle: 0.3 }); hardHat(timekeeper); hiVis(timekeeper);
const judgeA = mk({ top: 0xf0f0f0, longSleeves: true, bottom: 0xf0f0f0, shoe: 0xf0f0f0, muscle: 0.3 }); astroHelmet(judgeA);
mesh(judgeA.spine, boxG(0.09, 0.07, 0.02), std(0x1f4fd0, 0.4), [-0.08, 0.4, 0.13]); mesh(judgeA.spine, boxG(0.07, 0.05, 0.02), std(0xc8141e, 0.4), [0.08, 0.42, 0.13]);
const judgeB = mk({ top: 0xf4f4f4, longSleeves: true, bottom: 0x222222, shoe: 0x1a1a1a, muscle: 0.3 }); chefHat(judgeB);
for (const y of [0.4, 0.3, 0.2]) mesh(judgeB.spine, sphG(0.014, 8, 6), std(0x222222, 0.4), [0.05, y, 0.128]);
const judgeC = mk({ top: 0xf4f4f4, bottom: 0x1a2544, shoe: 0x0a0a0a, muscle: 0.3, sleeves: true }); pilotCap(judgeC);
for (const s of [-1, 1]) mesh(judgeC.spine, boxG(0.07, 0.02, 0.08), std(0x1a2544, 0.5), [s * 0.2, 0.52, 0], [0, 0, 0]);
mesh(judgeC.spine, boxG(0.05, 0.3, 0.01), std(0x1a2544, 0.5), [0, 0.32, 0.125]);
// the scorecards
const SCORE = [judgeA, judgeB, judgeC].map(() => { const g = new THREE.Group(); scene.add(g);
  mesh(g, boxG(0.34, 0.26, 0.01), textBoard([{ text: '10', font: 'bold 190px Arial' }], 0, 0, { w: 300, h: 230, bg: '#ffffff', fg: '#111111', border: '#c8141e' }), [0, 0, 0]); g.visible = false; return g; });
// the janitor, with his mop
const janitor = mk({ top: 0x6a7480, longSleeves: true, bottom: 0x6a7480, shoe: 0x1a1a1a, muscle: 0.3, cap: 0x6a7480 });
const mop = new THREE.Group(); scene.add(mop);
mesh(mop, new THREE.CylinderGeometry(0.014, 0.014, 1.3, 8), std(0xb08850, 0.6), [0, 0.65, 0]);
mesh(mop, new THREE.CylinderGeometry(0.1, 0.13, 0.1, 12), std(0xe8e2d0, 0.95), [0, 0.02, 0]);
Object.assign(CAST, { timekeeper, judgeA, judgeB, judgeC, janitor });
// the wet patch the mop leaves on the canvas
const wetPatch = mesh(scene, new THREE.CircleGeometry(0.45, 24), new THREE.MeshStandardMaterial({ color: 0x8ab8e8, roughness: 0.02, metalness: 0.3, transparent: true, opacity: 0.6 }), [0.25, RY + 0.006, 0], [-PI / 2, 0, 0], [1.4, 1, 1]);
wetPatch.visible = false;
// Osama's cheats: a horseshoe for his glove, a banana peel
const horseshoe = new THREE.Group(); scene.add(horseshoe);
mesh(horseshoe, new THREE.TorusGeometry(0.09, 0.022, 10, 24, PI * 1.35), new THREE.MeshStandardMaterial({ color: 0xc8ccd4, roughness: 0.25, metalness: 0.6, emissive: 0x30343a }), [0, 0, 0], [0, 0, PI / 2 + PI * 0.325 - PI / 2]);
horseshoe.visible = false;
const peel = new THREE.Group(); scene.add(peel);
{ const pm = std(0xf0d030, 0.6), im = std(0xf6eccc, 0.8);
  mesh(peel, sphG(0.05, 12, 8), pm, [0, 0.03, 0], [0, 0, 0], [1, 0.6, 1]);
  for (let i = 0; i < 4; i++) { const a = i * PI / 2 + 0.4; mesh(peel, capG(0.02, 0.11), i % 2 ? pm : pm, [Math.cos(a) * 0.08, 0.012, Math.sin(a) * 0.08], [PI / 2, 0, 0], [1, 1, 0.35]).rotation.set(PI / 2, 0, -a + PI / 2);
    mesh(peel, capG(0.012, 0.08), im, [Math.cos(a) * 0.075, 0.02, Math.sin(a) * 0.075], [0, 0, 0], [1, 1, 0.4]).rotation.set(PI / 2, 0, -a + PI / 2); }
  mesh(peel, new THREE.CylinderGeometry(0.012, 0.014, 0.06, 8), std(0x5a4a20, 0.7), [0, 0.07, 0]); }
peel.visible = false;
// the quick-change puff: a cloud of white balls that bursts out and shrinks away
const PUFF_N = 26, puffMesh = (() => { const m = new THREE.InstancedMesh(sphG(1, 10, 8), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, emissive: 0xdde4ee, emissiveIntensity: 0.55 }), PUFF_N * 4); m.castShadow = false; m.frustumCulled = false; m.count = 0; scene.add(m); return m; })();
const PUFF_DIR = (() => { const R = rng(23); return Array.from({ length: PUFF_N }, () => { const a = R() * 2 * PI, e = (R() - 0.3) * 1.6; return [Math.cos(a) * Math.cos(e), Math.sin(e) * 0.8 + 0.2, Math.sin(a) * Math.cos(e), 0.6 + 0.6 * R()]; }); })();
// the title card: JOHNNY SINS / VS / BIN LADEN; the VS is punched in by a giant glove
function textPlane(lines, w, h, pw, ph) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  for (const [txt, font, fill, y, stroke] of lines) { g.font = font; if (stroke) { g.lineWidth = stroke; g.strokeStyle = '#000'; g.strokeText(txt, w / 2, y); } g.fillStyle = fill; g.fillText(txt, w / 2, y); }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  return new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, fog: false, transparent: true, depthWrite: false }));
}
const title = new THREE.Group(); title.position.set(0, -300, 0); title.visible = false; scene.add(title);
const titleA = textPlane([['JOHNNY SINS', 'bold 150px Arial', '#ffffff', 100, 14]], 1024, 200, 5.0, 0.98);
const titleB = textPlane([['BIN LADEN', 'bold 150px Arial', '#ffffff', 100, 14]], 1024, 200, 5.0, 0.98);
const titleV = textPlane([['VS', 'italic bold 170px Georgia', '#e8262a', 100, 16]], 512, 200, 2.0, 0.78);
const titleS = textPlane([['in this fight...', 'italic 64px Georgia', '#d4a640', 50, 0]], 1024, 100, 3.6, 0.35);
titleA.position.set(0, 1.05, 0); titleB.position.set(0, -0.75, 0); titleV.position.set(0, 0.15, 0.05); titleS.position.set(0, -1.45, 0);
title.add(titleA, titleB, titleV, titleS);
const titleGlove = new THREE.Group(); title.add(titleGlove);
mesh(titleGlove, sphG(0.62, 28, 20), std(0xd01818, 0.35), [0, 0, 0], [0, 0, 0], [1, 0.9, 1.15]);
mesh(titleGlove, sphG(0.26, 18, 14), std(0xd01818, 0.35), [-0.42, 0.3, 0.25]); // the thumb
mesh(titleGlove, new THREE.CylinderGeometry(0.36, 0.4, 0.5, 24), std(0xf2f2f2, 0.6), [0, 0, -0.75], [PI / 2, 0, 0]); // the cuff
// the captions, "In this fight...", fixed to the camera
scene.add(camera);
const CAPS = [
  [2.6, 6.2, 'In this fight, there is only one man.'],
  [12.45, 15.0, 'The announcer is also the fighter.'],
  [16.95, 18.9, 'The fighter is also the referee.'],
  [19.3, 20.8, 'And the timekeeper.'],
  [29.35, 30.5, 'And the janitor.'],
  [32.5, 34.6, 'And the cornerman.'],
  [45.5, 47.3, 'And all three judges.'],
  [53.65, 55.3, 'And the taxi driver.'],
  [58.0, 60.75, 'In this fight, everyone is Johnny Sins.'],
  [60.85, 62.6, 'Even Bin Laden.'],
].map(([a, b, txt]) => {
  const c = document.createElement('canvas'); c.width = 1600; c.height = 128; const g = c.getContext('2d');
  g.font = 'bold 60px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const w = g.measureText(txt).width + 56; g.fillStyle = 'rgba(0,0,0,0.62)';
  g.beginPath(); g.roundRect(800 - w / 2, 18, w, 92, 22); g.fill();
  g.fillStyle = '#ffffff'; g.fillText(txt, 800, 66);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 0.1), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, fog: false, transparent: true, depthWrite: false }));
  m.renderOrder = 999; m.material.depthTest = false; m.visible = false; camera.add(m); return { a, b, m };
});
// the timekeeper's hammer, in his right fist
const tkHammer = new THREE.Group(); timekeeper.hand.R.add(tkHammer);
mesh(tkHammer, new THREE.CylinderGeometry(0.011, 0.011, 0.2, 6), std(0x6a4a2a, 0.6), [0, -0.1, 0.02]);
mesh(tkHammer, new THREE.CylinderGeometry(0.025, 0.025, 0.07, 10), std(0x3a2a1a, 0.5), [0, -0.2, 0.02], [0, 0, PI / 2]);

// ── the end credits: every part played by the same man ──
const CREDITS = [
  ['', 'JOHNNY SINS vs BIN LADEN', 'title'], ['', 'in this fight...', 'small'], ['', ''], ['', 'STARRING', 'head'], ['', 'JOHNNY SINS', 'big'], ['', ''],
  ['Ring announcer', 'JOHNNY SINS'], ['Fighter in the blue corner', 'JOHNNY SINS'], ['Referee', 'JOHNNY SINS'], ['Timekeeper', 'JOHNNY SINS'],
  ['Janitor', 'JOHNNY SINS'], ['Cornerman', 'JOHNNY SINS'], ['Judge (pilot)', 'JOHNNY SINS'], ['Judge (chef)', 'JOHNNY SINS'],
  ['Judge (astronaut)', 'JOHNNY SINS'], ['The crowd (all of them)', 'JOHNNY SINS'], ['Taxi driver', 'JOHNNY SINS'], ['', ''],
  ['Osama bin Laden', 'OSAMA BIN LADEN'], ['Also Osama bin Laden', 'JOHNNY SINS'], ['', ''],
  ['Horseshoe', 'JOHNNY SINS'], ['Banana peel', 'JOHNNY SINS'], ['Catering', 'JOHNNY SINS'], ['Written and directed by', 'JOHNNY SINS'], ['', ''],
  ['', 'Johnny Sins appeared by kind permission of', 'small'], ['', 'Johnny Sins, Johnny Sins and Johnny Sins.', 'small'], ['', ''], ['', ''], ['', 'THE END', 'title'],
];
const CRED_W = 1024, CRED_LH = 64, CRED_H = CREDITS.length * CRED_LH + 160;
const credits = (() => {
  const c = document.createElement('canvas'); c.width = CRED_W; c.height = CRED_H; const g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, CRED_W, CRED_H); g.textBaseline = 'middle';
  CREDITS.forEach(([role, name, kind], i) => {
    const y = 80 + i * CRED_LH + CRED_LH / 2;
    if (!role) { g.textAlign = 'center'; g.fillStyle = kind === 'small' ? '#bbbbbb' : '#ffffff';
      g.font = kind === 'title' ? 'bold 64px Georgia' : kind === 'big' ? 'bold 54px Arial' : kind === 'head' ? '30px Arial' : kind === 'small' ? 'italic 32px Georgia' : 'bold 36px Arial';
      g.fillText(name, CRED_W / 2, y); return; }
    g.font = '34px Georgia'; g.fillStyle = '#c8c8c8'; g.textAlign = 'right'; g.fillText(role, CRED_W / 2 - 24, y);
    g.font = 'bold 34px Arial'; g.fillStyle = '#ffffff'; g.textAlign = 'left'; g.fillText(name, CRED_W / 2 + 24, y);
  });
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4 * CRED_H / CRED_W), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, fog: false }));
  m.visible = false; scene.add(m); return m;
})();
const CRED_PH = 3.4 * CRED_H / CRED_W; // plane height in metres
function placeCredits(film) {
  // scrolls up from below the frame; stops with THE END in the middle of the screen
  const startY = -200 - 1.75 - CRED_PH / 2, endY = -200 - CRED_PH / 2 + (80 + (CREDITS.length - 0.5) * CRED_LH) / CRED_H * CRED_PH;
  const u = seg(film, CRED0, CRED0 + 9.6), e = u < 0.88 ? u / 0.88 * 0.94 : 0.94 + 0.06 * smooth((u - 0.88) / 0.12);
  credits.position.set(0, lerp(startY, endY, e), 0);
}
// mouth openness per 1/30 s for each voice file (0..40, as chars from "0"), from the speech envelope
const LIPS = {
  'ann-me': '24?H?IIOJ@APR?88GQDQHMKF99:VNJILG>GEEACE<;5650000000000000IWXRKKHGGAIGJB;<94100000001=D99WSQFJCEDLPF=941XXRNFHBA@?<;:4787100000',
  'ann-red': '0?DK<@?CAGKOIIDHGCHD<=RHABEDGCBC=;9?UREE@FGA@BB><9;97642100000000XXXFC9DLC@<STFI8??>BKDEE?AC@<>99710000000000VXXJ?B?:6:WQJJ<DNJIGFJC@A@=70021EXULHKKEBFCLA:?;;51>IFFD@KNHKLJ?D@AD@=;><95520000000000000000',
  'corner': '02GXT71AWJEKLJ=>>=<<;>HSUTK@00KXXF>DFC<?DIFKJ?A@<?;500',
  'osama-anywhere': '1:?ICGJIKJ>HKDIJFA;OTTM00:XTRQ?;FMM>;BFFE0',
  'osama-comeon': '0;FSHABCA>JM00KRWU10PUSTGA9GGIIHFFIFHFDB<GJFRN90',
  'osama-drive': '02PSPEHJKI?BDECE?00024:<03<ENTKJGFJADEDCED?EB:000',
  'osama-who': '000XXHFKMP?970PXRCGLRSE325VQKFBEJJC@BD>:<C;10',
  'ref-count': '9>GHECEFC@>8000000000000000GNIOPKFHHHJCCCA=<9920000000000000CEXWPJJCCGEEAA@63100000000000000',
  'ref-iam': '<BGDACHKHKFDA;:@800',
  'ref-nicetry': '0710XXP75RXXM100XXUJFECBICEHIFH40037<FC900TVWJGKHILKD974=<XRGIGHHHGFHFTO70',
  'taxi-where': '0AOXX:08XSFSG72JTSDHMMH800',
};
// ───────────── helpers ─────────────
const lerpAng = (a, b, u) => { const d = ((b - a) % (2 * PI) + 3 * PI) % (2 * PI) - PI; return a + d * u; };
const pulse = (t, at, w = 0.12) => Math.max(0, 1 - Math.abs(t - at) / w);
function mix(p, w, o) { if (w <= 0) return p; for (const k in o) p[k] = lerp(p[k], o[k], w); return p; }
const yawTo = (x0, z0, x1, z1) => Math.atan2(x1 - x0, z1 - z0);
const hop = (u) => 4 * u * (1 - u); // 0 → 1 → 0
const imp = (t, at, decay = 5, freq = 11) => t < at ? 0 : Math.min(1, (t - at) / 0.04) * Math.exp(-(t - at) * decay) * Math.cos((t - at) * freq);
const win = (t, a, b, r = 0.12) => sseg(t, a - r, a) * (1 - sseg(t, b, b + r)); // 1 inside [a, b], eased edges
function pathPos(pts, t) {
  if (t <= pts[0][0]) return [pts[0][1], pts[0][2], 0];
  let d = 0;
  for (let i = 1; i < pts.length; i++) {
    const [t0, x0, z0] = pts[i - 1], [t1, x1, z1] = pts[i], L = Math.hypot(x1 - x0, z1 - z0);
    if (t <= t1) { const u = (t - t0) / (t1 - t0); return [lerp(x0, x1, u), lerp(z0, z1, u), d + L * u]; }
    d += L;
  }
  const l = pts[pts.length - 1]; return [l[1], l[2], d];
}
function pathAt(pts, t) {
  const [x, z, dist] = pathPos(pts, t);
  const a = pathPos(pts, t - 0.09), b = pathPos(pts, t + 0.09);
  let yaw;
  if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 0.02) yaw = Math.atan2(b[0] - a[0], b[1] - a[1]);
  else { const n = pts.length, [, x0, z0] = t <= pts[0][0] ? pts[0] : pts[n - 2], [, x1, z1] = t <= pts[0][0] ? pts[1] : pts[n - 1]; yaw = Math.atan2(x1 - x0, z1 - z0); }
  return { x, z, yaw, dist, moving: t > pts[0][0] && t < pts[pts.length - 1][0], speed: Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.18 };
}
function gait(dist, speed, run = 0, step = 0.62) {
  const st = lerp(step, step * 1.55, run), amp = lerp(0.5, 0.85, run);
  const p = P.walk(dist / st * PI, amp * clamp(speed / 1.2, 0.35, 1), lerp(0.7, 0.95, run));
  mix(p, run, { spineX: 0.28, eLX: -1.35, eRX: -1.35 });
  return p;
}
// fighting stance: gloves up by the chin, knees soft, a bounce
function guardP(t, bob = 1, ph = 0) {
  const w = t * 10 + ph, b = Math.sin(w), up = Math.max(0, b), sway = Math.sin(w / 2);
  return { ...P0(), aLX: -1.0 + 0.06 * b * bob, aLZ: -0.05, eLX: -2.2 - 0.05 * b * bob, eLZ: -0.4, aRX: -1.0 - 0.06 * b * bob, aRZ: 0.05, eRX: -2.2 + 0.05 * b * bob, eRZ: 0.4,
    lLX: -0.18, lRX: 0.22, kL: 0.32 + 0.12 * (1 - up) * bob, kR: 0.32 + 0.12 * (1 - up) * bob, fL: 0.1 + 0.12 * up * bob, fR: -0.1 + 0.12 * up * bob,
    spineX: 0.14, spineZ: 0.05 * sway * bob, spineY: 0.06 * sway * bob, headX: -0.06, headZ: -0.04 * sway * bob, hipDrop: -0.03 * up * bob };
}
// lying on the back, legs along +z, torso along −z (root sits under the hips)
const lying = () => ({ ...P0(), lLX: -PI / 2, lRX: -PI / 2, lLZ: 0.12, lRZ: -0.12, spineX: -PI / 2, headX: 0.1, aLZ: 1.0, aRZ: -1.0, aLX: 0.2, aRX: 0.2, eLX: -0.4, eRX: -0.4, hipDrop: -0.06 });
const floorSit = () => ({ ...P0(), lLX: -PI / 2, lRX: -PI / 2, lLZ: 0.15, lRZ: -0.15, kL: 0.25, kR: 0.3, spineX: 0.15, headX: 0.05, aLX: 0.25, aRX: 0.25, aLZ: 0.35, aRZ: -0.35, eLX: -0.3, eRX: -0.3, hipDrop: -0.06 });
const S0 = (x, z, yaw, pose, o = {}) => ({ x, y: RY, z, yaw, pose, visible: true, pitch: 0, roll: 0, ...o });
const HIDE = () => S0(0, -40, 0, P.stand(), { y: -20, visible: false });
function place(r, s) {
  r.root.visible = s.visible !== false;
  r.root.position.set(s.x, s.y, s.z); r.root.rotation.set(s.pitch || 0, s.yaw, s.roll || 0, 'YXZ');
  applyPose(r, s.pose);
  if (s.lift) r.hips.position.y += s.lift;
}

// ───────────── the lines (story time; md = how long the mouth moves) ─────────────
const VOICE = [
  { name: 'ann-red', t: 2.8, d: 6.77, who: 'announcer' },
  { name: 'ann-me', t: 10.0, d: 2.35, who: 'announcer' },               // "And in the blue corner... me."
  { name: 'ann-me', t: 10.0, d: 4.28, from: 2.35, who: 'johnny' },      // "...Johnny Sins!" (said after the spin)
  { name: 'osama-who', t: 15.0, d: 1.57, who: 'osama' },
  { name: 'ref-iam', t: 17.35, d: 0.68, who: 'ref' },
  { name: 'ref-nicetry', t: 25.3, d: 2.53, who: 'ref' },
  { name: 'corner', t: 33.0, d: 1.85, who: 'cornerman' },
  { name: 'ref-count', t: 42.2, d: 3.13, who: 'ref' },
  { name: 'osama-drive', t: 52.2, d: 1.67, who: 'osama', gain: 1.1 },
  { name: 'taxi-where', t: 54.1, d: 0.94, who: 'driver' },
  { name: 'osama-anywhere', t: 55.6, d: 1.46, who: 'osama', gain: 1.1 },
  { name: 'osama-comeon', t: 59.1, d: 1.67, who: 'osama', gain: 1.1 },
];
const talking = (who, t) => VOICE.some((v) => v.who === who && t >= v.t + (v.from || 0) && t <= v.t + v.d);
// lip sync: how open the mouth is, read from the voice file's own loudness (LIPS, 30 per second)
function lipAt(who, t) {
  for (const v of VOICE) {
    if (v.who !== who || t < v.t + (v.from || 0) || t > v.t + v.d) continue;
    const L = LIPS[v.name]; if (!L) return 0;
    const f = (t - v.t) * 30, i = Math.floor(f), u = f - i;
    const at = (k) => (k >= 0 && k < L.length ? L.charCodeAt(k) - 48 : 0) / 40;
    return lerp(at(i), at(i + 1), u);
  }
  return 0;
}
const talkMouth = (who, t, base = 0.05) => { const l = lipAt(who, t); return l > 0 ? 0.04 + 0.62 * l : base; };

// ───────────── life: breathing, idle drift, blinks, eye darts ─────────────
const PH = { osama: 0.3, johnny: 1.7, announcer: 2.9, ref: 4.1, cornerman: 5.3, driver: 3.6, timekeeper: 1.2, judgeA: 4.7, judgeB: 0.6, judgeC: 3.1, janitor: 2.5, fakeOsama: 0.9 };
const nz = (t, ph) => Math.sin(t * 0.83 + ph) * 0.6 + Math.sin(t * 1.91 + ph * 2.3) * 0.3 + Math.sin(t * 3.7 + ph * 0.7) * 0.1; // smooth −1..1 drift
function alive(who, t, p) {
  const ph = PH[who] || 0, br = Math.sin(t * 2 * PI / 3.4 + ph); // one breath every 3.4 s
  p.spineX += 0.018 * br; p.aLZ += 0.015 * br; p.aRZ -= 0.015 * br;
  p.headX += 0.025 * nz(t, ph + 1); p.headY += 0.05 * nz(t * 0.8, ph + 4); p.headZ += 0.02 * nz(t * 0.6, ph + 2);
  p.spineZ += 0.012 * nz(t * 0.5, ph + 3);
  // the speaker's head moves with the words: up on the loud syllables
  const l = lipAt(who, t); if (l > 0) { p.headX -= 0.06 * l; p.headZ += 0.03 * l * Math.sin(t * 2.3 + ph); p.brow -= 0.1 * l; p.browUp += 0.25 * l; }
}
const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
// a blink every 2.2–4.6 s per person, plus one on every hit Osama takes
function blinkOf(who, t) {
  const ph = PH[who] || 0; let b = 0;
  for (let k = Math.floor((t - 6) / 2.2) - 1, n = 0; n < 6; k++, n++) { // candidate slots
    const at = k * 3.4 + ph * 1.3 + 2.4 * hash(k + ph * 10); b = Math.max(b, pulse(t, at, 0.075));
  }
  if (who === 'osama') for (const h of [TAP2, SLIP, KO, LAND]) b = Math.max(b, win(t, h, h + 0.1, 0.04));
  if (who === 'johnny') b = Math.max(b, pulse(t, KO + 0.02, 0.06));
  return clamp(b);
}
// small eye darts: a new place to look every second or so
function dart(who, t) {
  const ph = PH[who] || 0, k = Math.floor(t * 0.85 + ph), u = t * 0.85 + ph - k;
  const a = [0.14 * (hash(k + ph) - 0.5), 0.08 * (hash(k * 3.1 + ph) - 0.5)], b = [0.14 * (hash(k + 1 + ph) - 0.5), 0.08 * (hash((k + 1) * 3.1 + ph) - 0.5)];
  const m = smooth(seg(u, 0.9, 1)); return [lerp(a[0], b[0], m), lerp(a[1], b[1], m)];
}

// ───────────── key moments (story time = film time) ─────────────
const TITLE = 2.4, SPIN_ME = 12.35, DING1 = 19.9, TAP2 = 25.1, TOSS = 28.7, SLIP = 31.05, SLIP_LAND = 31.35, DING2 = 31.7;
const DRINK0 = 33.1, DRINK1 = 34.0, SPIT = 34.7, DING3 = 36.3, KO = 39.2, LAND = 40.05;
const COUNT = [42.2, 42.82, 44.1], BELLS = [44.65, 44.88, 45.11], SITUP = 47.3, ESC = 48.6;
const D = -1.3; // the escape, as first built, shifted earlier by D
const DOOR_IN = 52.3 + D, DOOR_OUT = 52.45 + D, CAB_OPEN = 52.95 + D, CAB_SHUT = 53.4 + D, FAKE = 57.9, PULL = 61.0, CRED0 = 63.0;
const RED = [-2.4, -2.4], BLUE = [2.55, 2.55];
const OS_LIE = [-1.95, 0];
const TAXI0 = { x: CP.x + 6.0, z: -0.6 };
const taxiDX = (t) => { const u = Math.max(0, t - PULL); return 1.6 * u * u + 0.5 * u * u * u; };
const MID = [0.1, 0.1], R1_OS = [-0.9, 0], R1_JO = [0.9, 0], REF2 = [-0.3, 0.05];
const DESK_Z = 5.12;

// ───────────── the quick-change: who is on, and the spin as they arrive and leave ─────────────
const SCHED = {
  announcer: [[0, SPIN_ME]],
  johnny: [[SPIN_ME, 16.9], [18.05, 18.95], [20.85, 24.55], [28.2, 29.3], [30.55, 32.0], [36.0, 40.9]],
  ref: [[16.9, 18.05], [24.85, 27.9], [40.9, 45.3]],
  timekeeper: [[19.25, 20.55]],
  janitor: [[29.3, 30.55]],
  cornerman: [[32.45, 35.7]],
  judgeC: [[45.5, 50]], judgeB: [[46.0, 50]], judgeA: [[46.5, 50]],
  driver: [[50, FAKE]],
  fakeOsama: [[FAKE, 99]],
};
const SPIN = 0.3;
function presence(who, t) { // null = not on; else the extra spin (radians) for arriving / leaving
  const iv = SCHED[who]; if (!iv) return { spin: 0 };
  for (const [a, b] of iv) if (t >= a && t < b) {
    let sp = 0;
    if (a > 0 && t < a + SPIN) sp = 7 * PI * (1 - seg(t, a, a + SPIN)) ** 2;
    if (b < 99 && t > b - SPIN) sp = 7 * PI * seg(t, b - SPIN, b) ** 2;
    return { spin: sp };
  }
  return null;
}
// puffs of smoke: [time, x, y, z]
const PUFFS = [
  [SPIN_ME, MID[0], RY + 1.0, MID[1]], [16.9, MID[0], RY + 1.0, MID[1]], [18.05, MID[0], RY + 1.0, MID[1]], [18.95, MID[0], RY + 1.0, MID[1]],
  [19.25, -1.35, 0.85, DESK_Z], [20.55, -1.35, 0.85, DESK_Z], [20.85, R1_JO[0], RY + 1.0, R1_JO[1]],
  [24.55, R1_JO[0], RY + 1.0, R1_JO[1]], [24.85, REF2[0], RY + 1.0, REF2[1]], [27.9, REF2[0], RY + 1.0, REF2[1]], [28.2, R1_JO[0], RY + 1.0, R1_JO[1]],
  [29.3, R1_JO[0], RY + 1.0, R1_JO[1]], [30.55, R1_JO[0], RY + 1.0, R1_JO[1]],
  [32.45, -2.82, RY + 1.0, -2.82], [35.7, -2.82, RY + 1.0, -2.82], [36.0, BLUE[0], RY + 1.0, BLUE[1]],
  [40.9, 0.2, RY + 1.0, 0], [45.5, 1.05, 0.85, DESK_Z], [46.0, 0.35, 0.85, DESK_Z], [46.5, -0.35, 0.85, DESK_Z],
  [FAKE, TAXI0.x + 0.35, 1.25, -1.02],
];
const SWAPS = PUFFS.map((p) => p[0]); // every one gets a fwip

// ───────────── helpers for the new moments ─────────────
const easeOut = (u) => 1 - (1 - clamp(u)) ** 3;
function guardAt(x, z, yaw, t, bob = 1, ph = 0) { return S0(x, z, yaw, guardP(t, bob, ph)); }

// ───────────── Osama ─────────────
const OS_SHUFFLE = [[6.4, -2.85, -2.85], [8.4, -1.95, -1.95]];
const OS_RD2 = [[36.5, RED[0], RED[1]], [37.4, -0.5, 0.0]];
const OS_LUNGE = [[30.75, R1_OS[0], 0], [31.05, 0.05, 0]];
const OS_AISLE = [[51.2 + D, -5.0, 0.0], [52.36 + D, -13.7, 0.0]];
const OS_CP = [[52.45 + D, CP.x + 0.35, 0.0], [52.95 + D, CP.x + 4.4, 1.35], [53.05 + D, CP.x + 5.0, 1.45]];
function osamaState(t) {
  let s;
  if (t < 6.4) { // the red corner, dancing on the spot
    s = S0(-2.85, -2.85, PI / 4, guardP(t, 0.6)); s.pose.headY = 0.25 * Math.sin(t * 1.7);
  } else if (t < 8.4) { // shuffles out, eyes everywhere
    const a = pathAt(OS_SHUFFLE, t);
    s = S0(a.x, a.z, PI / 4, guardP(t, 0.4)); s.pose.headY = 0.35 * Math.sin(t * 3.1);
  } else if (t < 18.95) { // waits; the empty blue corner; the spin; "Who is the referee?"
    s = S0(-1.95, -1.95, PI / 4, guardP(t, 0.4));
    s.pose.headY = 0.12 * Math.sin(t * 1.3);
    if (t > 10.2 && t < 12.3) { s.pose.headY = 0.1; s.pose.headX = -0.1; s.pose.spineX = 0.05; } // squints at the empty corner
    s.pose.headX -= 0.2 * pulse(t, SPIN_ME + 0.15, 0.25);                                                // the double take
    if (t > 14.6 && t < 16.1) s.pose.headY = keys([[14.6, 0], [14.8, 0.8], [15.1, 0.8], [15.3, -0.8], [15.6, -0.8], [15.8, 0]], t); // where's the ref?
    s.pose.headX -= 0.15 * win(t, 16.95, 17.6, 0.1); // leans back from the ref
  } else if (t < 22.0) { // round 1: dancing, never comes close
    s = S0(R1_OS[0], R1_OS[1], PI / 2, guardP(t, 1.1));
  } else if (t < 28.2) { // turns his back: the horseshoe; then caught
    const turn = sseg(t, 22.0, 22.3), back = sseg(t, 25.15, 25.45);
    s = S0(R1_OS[0], R1_OS[1], lerpAng(lerpAng(PI / 2, -PI / 2, turn), PI / 2, back), mix(guardP(t, 0.3), 0.5 * turn, P.crouch(0.3)));
    const hip = win(t, 22.35, 22.75, 0.12); mix(s.pose, hip, { aLX: 0.25, aLZ: 0.2, eLX: -0.5, spineZ: -0.1, headX: 0.3 }); // into his shorts
    const stuff = win(t, 22.9, 23.4, 0.12); mix(s.pose, stuff, { aLX: -0.6, aLZ: -0.25, eLX: -1.2, aRX: -0.55, aRZ: 0.3, eRX: -1.3, headX: 0.45, spineX: 0.2 }); // into the glove
    const sn = win(t, 23.5, 24.9, 0.1); s.pose.spineX += 0.06 * Math.abs(Math.sin(t * 22)) * sn; s.pose.headX += 0.05 * Math.sin(t * 22) * sn; // sniggering
    const give = win(t, 25.95, 26.35, 0.1); mix(s.pose, give, { aRX: -1.2, aRZ: 0.1, eRX: -0.3 }); // hands it over
    const sulk = win(t, 26.5, 28.2, 0.2); mix(s.pose, sulk, { ...P.stand(), headX: 0.3, spineX: 0.12, aLZ: 0.2, aRZ: -0.2, eLX: -0.6, eRX: -0.6 });
  } else if (t < 30.75) { // the banana peel
    s = S0(R1_OS[0], R1_OS[1], PI / 2, guardP(t, 0.5));
    const toss = win(t, 28.45, 28.8, 0.1); mix(s.pose, toss, { aRX: lerp(0.4, -1.2, seg(t, 28.45, 28.8)), aRZ: -0.1, eRX: -0.3, spineX: 0.25 });
    s.pose.spineX += 0.05 * Math.abs(Math.sin(t * 20)) * win(t, 29.0, 30.4, 0.1);
  } else if (t < SLIP) { // the lunge
    const a = pathAt(OS_LUNGE, t);
    s = S0(a.x, a.z, PI / 2, mix(gait(a.dist, 4, 1), 0.4, guardP(t, 0)));
    s.pose.aRX = -1.6; s.pose.eRX = -0.4; // fist out
  } else if (t < 32.0) { // slips on the wet canvas: feet up, flat on his back
    const u = seg(t, SLIP, SLIP_LAND);
    const p = mix(guardP(SLIP, 0), sseg(t, SLIP, SLIP_LAND - 0.05), lying());
    p.lLX -= 0.9 * hop(u); p.lRX -= 0.6 * hop(u); p.aLZ += 1.0 * hop(u); p.aRZ -= 1.0 * hop(u);
    s = S0(lerp(0.05, -0.15, easeOut(u)), 0, PI / 2, p, { lift: 0.45 * hop(u) });
    s.pitch = -0.35 * hop(u);
    if (t > SLIP_LAND) { s.lift = 0.05 * Math.max(0, imp(t, SLIP_LAND, 7, 16)); s.pose.headX += 0.3 * imp(t, SLIP_LAND + 0.03, 6, 13); }
  } else if (t < 36.5) { // on the stool
    s = S0(RED[0], RED[1], PI / 4, P.sit());
    Object.assign(s.pose, { aLX: -0.5, aRX: -0.5, aLZ: 0.45, aRZ: -0.45, eLX: -0.6, eRX: -0.6, spineX: 0.3, headX: 0.25 });
    const drink = win(t, DRINK0, DRINK1, 0.1); s.pose.headX -= 0.4 * drink; s.pose.spineX -= 0.1 * drink;
    const up = win(t, 34.15, 34.65, 0.1); s.pose.headX -= 0.8 * up; s.pose.spineX -= 0.25 * up; s.pose.headY -= 0.35 * up;
    const spit = pulse(t, SPIT, 0.16); s.pose.headX -= 0.25 * spit; s.pose.spineX += 0.25 * spit;
    if (t > 36.2) mix(s.pose, sseg(t, 36.2, 36.5), guardP(t, 0));
  } else if (t < 37.4) { // round 2: out to the middle
    const a = pathAt(OS_RD2, t);
    s = S0(a.x, a.z, lerpAng(a.yaw, PI / 2, sseg(t, 37.2, 37.4)), mix(gait(a.dist, a.speed, 0.2), 0.5, guardP(t, 0)));
  } else if (t < KO) { // the haymaker: winds up, and up, and up
    s = S0(-0.5, 0, PI / 2, guardP(t, 0.4));
    const w = sseg(t, 37.55, 37.8);
    s.pose.aRX = lerp(s.pose.aRX, -1.2 - (t - 37.55) * 13, w); s.pose.eRX = lerp(s.pose.eRX, -0.3, w); s.pose.aRZ = lerp(s.pose.aRZ, -0.25, w); // windmill
    s.pose.spineY = lerp(0, 0.35 + 0.15 * Math.sin(t * 13), w); s.pose.spineX -= 0.1 * w; s.x -= 0.15 * w;
    s.pose.kL += 0.2 * w * Math.abs(Math.sin(t * 6.5)); s.pose.kR += 0.2 * w * Math.abs(Math.cos(t * 6.5));
  } else if (t < LAND) { // KO: flies back and lands flat
    const u = seg(t, KO, LAND), e = easeOut(u);
    const p = mix({ ...guardP(KO, 0) }, sseg(t, KO + 0.05, LAND - 0.15), lying());
    p.headY = 0.6 * pulse(t, KO + 0.06, 0.18) * (1 - u); p.headZ = -0.4 * pulse(t, KO + 0.08, 0.25);
    p.aLZ = lerp(0.42, 1.5, sseg(t, KO, KO + 0.3)); p.aRZ = lerp(-0.42, -1.5, sseg(t, KO, KO + 0.3)); p.eLX = lerp(-2.15, -0.3, e); p.eRX = lerp(-2.15, -0.3, e);
    s = S0(lerp(-0.65, OS_LIE[0], e), 0.0, PI / 2, p, { lift: 0.75 * hop(u) * (1 - 0.3 * u) });
    s.pitch = -0.5 * hop(u);
  } else if (t < SITUP) { // out cold
    s = S0(OS_LIE[0], OS_LIE[1], PI / 2, lying());
    s.lift = 0.07 * Math.max(0, imp(t, LAND, 7, 16)) * (t > LAND + 0.02 ? 1 : 0);
    s.pose.headX += 0.35 * imp(t, LAND + 0.04, 6, 13); s.pose.aLX += 0.4 * imp(t, LAND + 0.03, 6, 12); s.pose.aRX += 0.4 * imp(t, LAND + 0.05, 6, 12);
    s.pose.lLX += 0.25 * imp(t, LAND + 0.02, 7, 12); s.pose.lRX += 0.2 * imp(t, LAND + 0.05, 7, 12);
    s.pose.headY = 0.25 * Math.sin(t * 0.8);
  } else if (t < ESC) { // sits up, sees three Johnnys at the desk
    const k = sseg(t, SITUP, SITUP + 0.45);
    s = S0(OS_LIE[0], OS_LIE[1], PI / 2, mix(lying(), k, floorSit()));
    s.pose.headZ = 0.15 * Math.sin(t * 3) * (1 - sseg(t, 47.7, 47.9));
    s.pose.headY = keys([[47.75, 0], [47.9, -1.15], [48.3, -1.15], [48.45, 0]], t);
    s.pose.headX -= 0.15 * win(t, 47.9, 48.3, 0.05);
  } else if (t < 50.3 + D) { // up, turning for the ropes, two steps
    const k = sseg(t, ESC, ESC + 0.25), u = seg(t, ESC + 0.15, 50.3 + D);
    s = S0(lerp(OS_LIE[0], -2.2, u), 0, lerpAng(PI / 2, -PI / 2, sseg(t, ESC, ESC + 0.2)), mix(floorSit(), k, gait(u * 1.2, 3, 1)));
  } else if (t < 50.95 + D) { // the dive between the ropes
    const u = seg(t, 50.3 + D, 50.8 + D);
    s = S0(lerp(-2.2, -3.7, u), 0, -PI / 2, { ...P0(), aLX: -2.9, aRX: -2.9, aLZ: -0.1, aRZ: 0.1, eLX: -0.1, eRX: -0.1, headX: -0.5, lLX: 0.15, lRX: 0.05 }, { y: t < 50.8 + D ? lerp(RY + 0.25, 0.75, u) + 0.3 * hop(u) : lerp(0.75, 0.18, seg(t, 50.8 + D, 50.95 + D)) });
    s.pitch = PI / 2 - 0.12 * (1 - u);
  } else if (t < 51.2 + D) { // pops up
    const u = seg(t, 50.95 + D, 51.2 + D);
    s = S0(lerp(-3.7, -4.6, u), 0, -PI / 2, mix({ ...P0(), aLX: -2.9, aRX: -2.9, headX: -0.5 }, u, gait(0, 3, 1)), { y: lerp(0.18, 0, u) });
    s.pitch = lerp(PI / 2, 0.2, easeOut(u));
  } else if (t < 52.45 + D) { // the aisle
    const a = pathAt(OS_AISLE, Math.max(t, 51.2 + D));
    s = S0(a.x, 0, -PI / 2, gait(a.dist, 7, 1), { y: 0 });
    s.pose.headY = 0.5 * Math.sin(t * 2.6); s.pitch = 0.15;
    s.pose.aLX = -1.0 + 0.5 * Math.sin(a.dist * 3); s.pose.aRX = -1.0 - 0.5 * Math.sin(a.dist * 3);
  } else if (t < 53.05 + D) { // across the car park to the taxi
    const a = pathAt(OS_CP, t);
    s = S0(a.x, 0, a.yaw, gait(a.dist, 6, 1), { y: 0, pitch: 0.12 });
  } else if (t < CAB_SHUT) { // dives into the back seat
    const u = sseg(t, 53.05 + D, 53.38 + D);
    s = S0(lerp(CP.x + 5.0, TAXI0.x - 0.75, u), 0, lerpAng(PI, PI / 2, u), mix(gait(0, 0, 1), u, P.sit()), { y: lerp(0, 0.24, u) });
    s.z = lerp(1.45, -0.25, u); s.pose.spineX = 0.4 * hop(u);
  } else { // in the back of the cab
    const dx = taxiDX(t);
    s = S0(TAXI0.x - 0.72 + dx, 0, PI / 2, P.sit(), { y: 0.24, z: -0.25 });
    Object.assign(s.pose, { aLX: -0.7, aRX: -0.7, eLX: -0.75, eRX: -0.75, aLZ: 0.25, aRZ: -0.25, spineX: 0.1 });
    s.pose.spineX += 0.3 * win(t, 52.15, 52.65, 0.1);                         // "Drive! Drive!"
    s.pose.spineX -= 0.2 * win(t, 54.0, 55.2, 0.15);                          // the driver turns round: he shrinks back
    const any = win(t, 55.5, 57.0, 0.15); s.pose.spineX += 0.35 * any; mix(s.pose, any, { aLX: -1.4, aRX: -1.4, eLX: -1.2, eRX: -1.2 }); // "Anywhere he isn't!"
    s.pose.spineX -= 0.3 * win(t, FAKE + 0.1, 59.0, 0.12);                     // two of him
    const come = win(t, 59.05, 60.4, 0.15); mix(s.pose, come, { aLX: -2.6, aRX: -2.6, aLZ: 0.5, aRZ: -0.5, eLX: -0.4, eRX: -0.4, headX: -0.25 }); // "Oh, come on!"
    if (t > 60.4) { s.pose.spineX = -0.1; s.pose.headX = 0.15; }              // slumps
  }
  return s;
}

// ───────────── Johnny, the fighter ─────────────
const JO_RD2 = [[36.5, BLUE[0], BLUE[1]], [37.4, 0.6, 0.0]];
const CAM4 = [-1.9, 1.9];
function johnnyState(t) {
  let s;
  if (t < 18.95) { // centre ring: "Johnny Sins!", the flex; turns to Osama
    const toO = yawTo(MID[0], MID[1], -1.95, -1.95), toCam = yawTo(MID[0], MID[1], CAM4[0], CAM4[1]);
    s = S0(MID[0], MID[1], lerpAng(toCam, toO, sseg(t, 14.4, 14.8)), guardP(t, 0.4, 1));
    const f = win(t, 12.9, 14.3, 0.2);
    mix(s.pose, f, { aLX: -PI / 2, aLY: 0, aLZ: 1.45, eLX: -1.9, aRX: -PI / 2, aRY: 0, aRZ: -1.45, eRX: -1.9, spineX: -0.1, headX: -0.1, kL: 0.05, kR: 0.05 });
    s.pose.spineY = 0.2 * Math.sin((t - 12.9) * 5) * f;
  } else if (t < 29.3) { // round 1: bouncing, patient
    s = S0(R1_JO[0], R1_JO[1], -PI / 2, guardP(t, 0.8, 1));
    s.pose.headX += 0.5 * win(t, 28.9, 29.3, 0.1); // looks down at the peel
  } else if (t < 32.0) {
    s = S0(R1_JO[0], R1_JO[1], -PI / 2, guardP(t, 0.6, 1));
    s.pose.headX += 0.45 * win(t, SLIP_LAND, 32.0, 0.15); // looks down at Osama on his back
  } else if (t < 37.4) { // the blue corner, then out for round 2
    const a = pathAt(JO_RD2, Math.max(t, 36.5));
    s = S0(a.x, a.z, lerpAng(a.moving ? a.yaw : -3 * PI / 4, -PI / 2, sseg(t, 37.2, 37.4)), a.moving ? mix(gait(a.dist, a.speed), 0.5, guardP(t, 0, 1)) : guardP(t, 0.4, 1));
  } else { // waits out the windmill; one punch
    const lunge = sseg(t, KO - 0.22, KO);
    s = S0(lerp(0.6, 0.2, lunge), 0.0, -PI / 2, guardP(t, 0.5, 1));
    const fold = win(t, 37.7, 38.75, 0.15); mix(s.pose, fold, { ...P.stand(), aLX: -0.9, aRX: -0.9, eLX: -1.7, eRX: -1.7, aLZ: -0.15, aRZ: 0.15 }); // arms folded, waiting
    s.pose.headY += 0.35 * Math.sin((t - 37.7) * 2.2) * fold;
    const wind = win(t, KO - 0.28, KO - 0.12, 0.05), hit = win(t, KO - 0.1, KO + 0.25, 0.06);
    mix(s.pose, wind, { aRX: -1.0, aRY: 0, aRZ: -0.4, eRX: -1.9, spineY: -0.4 });
    mix(s.pose, hit, { aRX: -2.2, aRY: 0, aRZ: 0.25, eRX: -0.05, spineY: 0.5, spineX: 0.12, lLX: -0.4, kL: 0.4 });
    s.pose.spineY += 0.12 * imp(t, KO + 0.12, 5, 9);
    if (t > 39.8) { const k = sseg(t, 39.8, 40.2); mix(s.pose, k, { ...P.stand(), aLZ: 0.25, aRZ: -0.25 }); s.pose.headX = 0.25 * k; }
  }
  s.pose.mouth = 0.03;
  return s;
}

// ───────────── Johnny's other jobs ─────────────
function announcerState(t) {
  let yaw = -3 * PI / 4;
  if (t > 9.6) yaw = lerpAng(-3 * PI / 4, PI / 4, sseg(t, 9.6, 10.1));             // to the blue corner
  if (t > 11.5) yaw = lerpAng(PI / 4, yawTo(MID[0], MID[1], CAM4[0], CAM4[1]), sseg(t, 11.5, 11.8)); // to us
  const s = S0(MID[0], MID[1], yaw, P.stand());
  Object.assign(s.pose, { aRX: -1.1, aRY: 0, aRZ: 1.2, eRX: -1.7 }); // the mic up at his mouth
  const g = Math.max(win(t, 5.0, 8.9, 0.2), win(t, 10.2, 11.4, 0.2)); // the other arm out to the corner
  mix(s.pose, g, { aLX: -1.35, aLZ: 0.55, eLX: -0.2 });
  s.pose.spineX = -0.12 * win(t, 6.4, 8.6, 0.2);
  s.pose.headX = s.pose.spineX * 0.5;
  const me = win(t, 11.85, 12.3, 0.08); mix(s.pose, me, { aLX: -0.7, aLZ: -0.75, eLX: -2.1 }); // "...me." a thumb at his own chest
  return s;
}
function refState(t) {
  let s;
  if (t < 20) { // "I am."
    s = S0(MID[0], MID[1], yawTo(MID[0], MID[1], -1.95, -1.95), P.stand());
    const me = win(t, 17.3, 17.85, 0.1); mix(s.pose, me, { aLX: -0.7, aLZ: -0.75, eLX: -2.1 });
    s.pose.headX -= 0.08 * me;
  } else if (t < 30) { // behind Osama: the tap, the finger wag, the horseshoe
    s = S0(REF2[0], REF2[1], -PI / 2, P.stand());
    const tap = win(t, TAP2 - 0.12, TAP2 + 0.1, 0.06); mix(s.pose, tap, { aLX: -1.25, aLZ: -0.05, eLX: -0.2 });
    const wag = win(t, 25.35, 25.95, 0.08); mix(s.pose, wag, { aRX: -1.5, aRZ: 0.1, eRX: -1.6 }); s.pose.aRZ += 0.3 * Math.sin(t * 20) * wag;
    const palm = win(t, 25.95, 26.35, 0.08); mix(s.pose, palm, { aRX: -1.15, aRZ: 0, eRX: -0.35 });
    const show = win(t, 26.45, 27.6, 0.12); mix(s.pose, show, { aRX: -2.5, aRZ: -0.15, eRX: -0.4 }); // holds it up for everyone
  } else { // the count
    const k = sseg(t, 41.0, 41.9);
    s = S0(lerp(0.2, -2.2, k), lerp(0, 0.78, k), lerpAng(PI / 2, PI, k), k > 0.02 && k < 0.98 ? gait((t - 41.0) * 1.5, 1.5) : k >= 0.98 ? P.crouch(1.05) : P.stand());
    if (k >= 0.98) {
      Object.assign(s.pose, { spineX: 0.5, headX: -0.1, aLX: -0.3, aLZ: 0.3, eLX: -0.4 });
      let a = 0; for (const c of COUNT) a = Math.max(a, win(t, c - 0.35, c - 0.05, 0.08));
      s.pose.aRX = lerp(-0.6, -2.4, a); s.pose.eRX = -0.3; s.pose.aRZ = -0.15;
      if (t > 44.1) { s.pose.aRX = lerp(-0.6, -2.9, win(t, 44.1, 45.0, 0.1)); s.pose.aRZ = -0.15 - 0.35 * win(t, 44.2, 45.0, 0.1); }
    }
  }
  return s;
}
function deskS(x, t) { // seated at the ringside desk, facing the ring, hands on the desk, watching Osama
  const s = S0(x, DESK_Z, PI, P.sit(), { y: 0 });
  Object.assign(s.pose, { aLX: -1.05, aRX: -1.05, eLX: -0.9, eRX: -0.9, aLZ: 0.1, aRZ: -0.1, spineX: 0.12 });
  const o = osama.root.position; let hy = Math.atan2(o.x - x, o.z - DESK_Z) - PI; hy = Math.atan2(Math.sin(hy), Math.cos(hy));
  s.pose.headY = clamp(hy, -1.0, 1.0); s.pose.headX = -0.1;
  return s;
}
function judgeState(x, ph, at) { return (t) => {
  const s = deskS(x, t);
  const up = win(t, at + 0.15, ESC - 0.65, 0.15); // the scorecards: 10, 10, 10
  mix(s.pose, up, { aLX: -2.95, aLZ: -0.12, eLX: -0.25, aRX: -2.95, aRZ: 0.12, eRX: -0.25, spineX: -0.05, headY: 0, headX: -0.15 });
  s.pose.spineZ += 0.06 * Math.sin(t * 9 + ph) * up; s.y = 0.04 * Math.max(0, Math.sin(t * 9 + ph * 2)) * up;
  const wave = win(t, ESC - 0.6, ESC + 0.4, 0.12); mix(s.pose, wave, { aRX: -2.7, aRZ: -0.3, eRX: -0.5 }); s.pose.aRZ += 0.35 * Math.sin(t * 14 + ph) * wave; // bye!
  return s;
}; }
const judgeCState = judgeState(1.05, 2, 45.5), judgeBState = judgeState(0.35, 1, 46.0), judgeAState = judgeState(-0.35, 0, 46.5);
function timekeeperState(t) {
  const s = deskS(-1.35, t);
  s.pose.spineX = 0.35; s.pose.aRZ = 0;
  const near = win(t, DING1 - 0.35, DING1 + 0.2, 0.2), hit = pulse(t, DING1, 0.07);
  s.pose.aRX = lerp(-1.05, lerp(-2.4, -1.8, hit), near); s.pose.eRX = lerp(-0.9, lerp(-0.4, -0.7, hit), near);
  s.pose.headY = lerp(s.pose.headY, 0.55, near); s.pose.headX = lerp(s.pose.headX, -0.3, near); // a proud look to camera
  return s;
}
function janitorState(t) {
  const s = S0(R1_JO[0], R1_JO[1], -PI / 2, P.stand());
  Object.assign(s.pose, { aLX: -0.7, aRX: -0.55, eLX: -0.9, eRX: -0.6, aLZ: -0.25, aRZ: 0.3, spineX: 0.25, headX: 0.3 }); // both hands on the mop
  s.pose.spineY = 0.25 * Math.sin(t * 7);
  return s;
}
function cornermanState(t) {
  const s = S0(-2.82, -2.82, PI / 4, P.stand());
  const bottle = win(t, DRINK0 - 0.2, DRINK1 + 0.05, 0.2); mix(s.pose, bottle, { aRX: -1.45, aRZ: 0.25, eRX: -0.9, spineX: 0.2 });
  s.pose.headX = 0.3;
  const wave = win(t, 34.2, 34.65, 0.08); mix(s.pose, wave, { aLX: -2.6, aLZ: 0.5, eLX: -0.4 }); s.pose.aLZ += 0.35 * Math.sin(t * 16) * wave; // hi!
  const wet = sseg(t, SPIT + 0.05, SPIT + 0.25); s.pose.headX -= 0.35 * wet * (1 - sseg(t, 35.2, 35.6)); s.pose.spineX -= 0.15 * wet;
  return s;
}
function driverState(t) {
  const dx = taxiDX(t);
  const s = S0(TAXI0.x + 0.35 + dx, -1.02, PI / 2, P.sit(), { y: 0.24 });
  Object.assign(s.pose, { aLX: -1.25, aRX: -1.25, eLX: -0.5, eRX: -0.5, aLZ: 0.05, aRZ: -0.05 }); // hands on the wheel
  const look = Math.max(win(t, 53.6, 55.25, 0.22), win(t, 55.45, FAKE, 0.22));
  s.pose.headY = -1.5 * look; s.pose.spineY = -0.3 * look;
  mix(s.pose, look, { aLX: -0.55, aRX: -0.55, eLX: -0.9, eRX: -0.9 });
  s.pose.headX += 0.22 * (pulse(t, 57.3, 0.1) + pulse(t, 57.55, 0.1)); // a nod, a nod
  return s;
}
function fakeOsamaState(t) {
  const dx = taxiDX(t);
  const s = S0(TAXI0.x + 0.35 + dx, -1.02, PI / 2, P.sit(), { y: 0.24 });
  Object.assign(s.pose, { aLX: -0.55, aRX: -0.55, eLX: -0.9, eRX: -0.9, aLZ: 0.05, aRZ: -0.05 });
  const look = 1 - sseg(t, 60.5, 60.9);
  s.pose.headY = -1.5 * look; s.pose.spineY = -0.3 * look;
  mix(s.pose, 1 - look, { aLX: -1.25, aRX: -1.25, eLX: -0.5, eRX: -0.5 }); // back to the wheel to drive off
  const wave = win(t, 58.3, 58.9, 0.1); mix(s.pose, wave, { aLX: -2.4, aLZ: 0.3, eLX: -0.6 }); s.pose.aLZ += 0.3 * Math.sin(t * 14) * wave; // a little wave
  return s;
}

// ───────────── faces ─────────────
function F(p, t, a, b, exp, w = 1, r = 0.12) { const k = w * sseg(t, a - r, a) * (1 - sseg(t, b, b + r)); if (k > 0) mix(p, k, EXP[exp]); }
function faceOf(who, t, p) {
  if (who === 'osama') {
    F(p, t, 2.4, 10.0, 'worried', 0.6); F(p, t, 6.0, 9.6, 'smug', 0.5);
    F(p, t, 10.2, 12.35, 'annoyed', 0.5); F(p, t, SPIN_ME, 14.6, 'shock'); F(p, t, 14.6, 16.9, 'worried', 0.8);
    F(p, t, 16.9, 18.95, 'annoyed', 0.9); F(p, t, 20.85, 22.0, 'determined', 0.8); F(p, t, 22.0, TAP2, 'smug');
    F(p, t, TAP2, 25.9, 'shock', 1, 0.05); F(p, t, 25.9, 28.2, 'sad', 0.9);
    F(p, t, 28.2, 30.75, 'smug'); F(p, t, 30.75, SLIP, 'rage', 0.7, 0.05); F(p, t, SLIP, 32.0, 'shock', 1, 0.04);
    F(p, t, 32.0, 34.15, 'sad', 0.8); F(p, t, 34.15, SPIT + 0.2, 'shock', 1, 0.06); F(p, t, SPIT + 0.2, 36.3, 'disgust', 0.8);
    F(p, t, 36.3, 37.5, 'determined'); F(p, t, 37.5, KO - 0.1, 'rage', 0.8); F(p, t, KO - 0.1, LAND, 'wince', 1, 0.03);
    F(p, t, LAND, SITUP + 0.3, 'flat'); p.squint = Math.max(p.squint, 0.9 * win(t, LAND, SITUP, 0.1));
    F(p, t, 47.85, 53.5, 'shock', 0.9); F(p, t, 53.5, 55.4, 'shock'); F(p, t, 55.4, 57.1, 'worried');
    F(p, t, FAKE, 59.05, 'shock'); F(p, t, 59.05, 61, 'angry', 0.8); F(p, t, 61, 70, 'sad', 0.8);
  } else if (who === 'johnny') {
    F(p, t, 0, 70, 'smug', 0.7); F(p, t, 12.6, 14.4, 'grin'); F(p, t, 37.7, 38.8, 'happy', 0.6); F(p, t, 38.8, 39.5, 'determined'); F(p, t, 39.8, 41, 'happy', 0.8);
  } else if (who === 'announcer') F(p, t, 0, 14, 'excited', 0.7);
  else if (who === 'ref') { F(p, t, 0, 70, 'smug', 0.6); F(p, t, 25.3, 26.0, 'laugh', 0.6); F(p, t, 42.0, 45.0, 'determined', 0.6); }
  else if (who === 'cornerman') { F(p, t, 32.4, SPIT, 'happy'); F(p, t, 34.15, SPIT, 'grin'); F(p, t, SPIT + 0.05, 36, 'disgust', 0.7); }
  else if (who === 'judgeA' || who === 'judgeB' || who === 'judgeC') F(p, t, 0, 70, 'grin', 0.9);
  else if (who === 'timekeeper') F(p, t, 0, 70, 'grin', 0.8);
  else if (who === 'janitor') F(p, t, 0, 70, 'happy', 0.8);
  else if (who === 'driver') { F(p, t, 0, 70, 'happy', 0.6); F(p, t, 55.5, FAKE, 'smug', 0.8); }
  else if (who === 'fakeOsama') F(p, t, 0, 70, 'grin', 0.9);
  if (talking(who, t)) p.mouth = talkMouth(who, t, 0.04) + 0.15 * p.mouth;
  return p;
}
function eyesOf(who, t) {
  if (who === 'osama') {
    if (t > 6.4 && t < 9.6) return [0.45 * Math.sign(Math.sin(t * 5.5)), 0];
    if (t > 22.3 && t < 24.9) return [0.45 * Math.sign(Math.sin(t * 4.3)), 0]; // checking nobody's watching
    if (t > 52.2 && t < 53.5) return [0.4 * Math.sign(Math.sin(t * 6)), 0];
  }
  return [0, 0];
}
function setEyes(r, [yw, px]) { for (const e of r.eyes) e.rotation.set(px, yw, 0); }

// ───────────── props ─────────────
const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _q = new THREE.Quaternion(), _up = new THREE.Vector3(0, 1, 0);
const handW = (r, side, out = new THREE.Vector3()) => r.hand[side].getWorldPosition(out);
const headW = (r, out = new THREE.Vector3()) => { r.head.getWorldPosition(out); out.y += 0.13 * r.scale; return out; };
const mouthW = (r, out = new THREE.Vector3()) => r.mouth.getWorldPosition(out);
const bottleP = (() => { const g = new THREE.Group(); scene.add(g); mesh(g, new THREE.CylinderGeometry(0.035, 0.035, 0.2, 14), new THREE.MeshPhysicalMaterial({ color: 0x9ad0ff, roughness: 0.05, transmission: 0.3, transparent: true, opacity: 0.75 }), [0, 0, 0]); mesh(g, new THREE.CylinderGeometry(0.015, 0.02, 0.05, 10), std(0x1f4fd0, 0.4), [0, 0.12, 0]); return g; })();
const DROPS = 90;
const _m = new THREE.Matrix4(), _s = new THREE.Vector3();
function setDrop(i, x, y, z, s = 1) { _m.compose(_v.set(x, y, z), _q.identity(), _s.set(s, s, s)); water.setMatrixAt(i, _m); }
const R0 = rng(77), DROPDIR = Array.from({ length: DROPS }, () => [R0() - 0.5, R0(), R0() - 0.5, R0()]);
const PEEL_AT = [0.25, 0];
function placeProps(t) {
  // the microphone, on its cable from the rig
  W.mic.visible = W.micCable.visible = announcer.root.visible;
  if (announcer.root.visible) {
    handW(announcer, 'R', _v); W.mic.position.copy(_v).add(_v2.set(0, 0.08, 0)); W.mic.rotation.set(0, 0, 0);
    const top = _v2.set(_v.x * 0.3, 7.1, _v.z * 0.3), mid = _v.clone().add(top).multiplyScalar(0.5), len = top.distanceTo(_v);
    W.micCable.position.copy(mid); W.micCable.scale.set(1, len, 1); W.micCable.quaternion.setFromUnitVectors(_up, top.clone().sub(_v).normalize());
  }
  W.stool.visible = t > 31.9 && t < 36.6; W.stool.position.set(RED[0] - 0.05, RY, RED[1] - 0.05);
  sponge.visible = false;
  bottleP.visible = cornerman.root.visible && t > DRINK0 - 0.25 && t < DRINK1 + 0.1;
  if (bottleP.visible) { handW(cornerman, 'R', _v); bottleP.position.copy(_v); bottleP.lookAt(mouthW(osama, _v2)); bottleP.rotateX(PI / 2); bottleP.rotateX(-0.6); }
  // the spit
  let n = 0;
  if (t > SPIT && t < SPIT + 0.9) {
    mouthW(osama, _v); const age = t - SPIT, fx = -0.75, fz = -0.75;
    for (let i = 0; i < DROPS; i++) { const [a, b, c, d] = DROPDIR[i]; const ag = age - d * 0.12; if (ag < 0) continue; const sp = 1.4 + b * 1.4;
      setDrop(n++, _v.x + (fx * 0.6 + a * 0.5) * sp * ag, _v.y + (1.6 + b) * sp * ag * 0.6 - 4.9 * ag * ag, _v.z + (fz * 0.6 + c * 0.5) * sp * ag, 1.9 - 0.6 * b); }
  }
  water.count = n; water.instanceMatrix.needsUpdate = true;
  // the timekeeper's hammer and the ringside bell's own hammer
  W.hammer.visible = !timekeeper.root.visible; tkHammer.visible = timekeeper.root.visible;
  W.hammer.rotation.z = 0.6 - 0.9 * Math.max(0, ...[DING2, DING3, ...BELLS].map((b) => pulse(t, b, 0.07)));
  // the judges' scorecards
  SCORE.forEach((c, i) => { const j = [judgeA, judgeB, judgeC][i], at = [46.5, 46.0, 45.5][i]; c.visible = j.root.visible && t > at + 0.2 && t < ESC - 0.55;
    if (c.visible) { handW(j, 'L', _v); handW(j, 'R', _v2); c.position.copy(_v).add(_v2).multiplyScalar(0.5); c.position.y += 0.12; c.rotation.set(0, PI, 0.05 * Math.sin(t * 9 + i)); } });
  // the mop: sweeps the peel away, leaves the canvas wet
  mop.visible = janitor.root.visible;
  if (mop.visible) { handW(janitor, 'L', _v); handW(janitor, 'R', _v2); const mid = _v.clone().add(_v2).multiplyScalar(0.5);
    const foot = new THREE.Vector3(PEEL_AT[0] + 0.12 * Math.sin(t * 7), RY + 0.06, PEEL_AT[1] + 0.35 * Math.sin(t * 7));
    mop.position.copy(foot); mop.quaternion.setFromUnitVectors(_up, mid.sub(foot).normalize()); }
  wetPatch.visible = t > 29.75 && t < 36.0; wetPatch.material.opacity = 0.6 * sseg(t, 29.75, 30.2);
  // the banana peel: out of his jacket, through the air, onto the canvas; mopped up
  peel.visible = t > 28.5 && t < 29.95;
  if (peel.visible) {
    if (t < TOSS) { handW(osama, 'R', _v); peel.position.copy(_v); peel.rotation.set(0, 0, PI); }
    else { const u = seg(t, TOSS, 29.0); handW(osama, 'R', _v); const x = lerp(-0.45, PEEL_AT[0], u), y = lerp(RY + 1.0, RY + 0.005, u) + 0.5 * hop(u); peel.position.set(x, y, lerp(0.1, PEEL_AT[1], u)); peel.rotation.set(u < 1 ? t * 14 : 0, 0.3, u < 1 ? t * 9 : 0); }
    peel.scale.setScalar(t > 29.6 ? 1 - sseg(t, 29.6, 29.95) : 1);
  }
  // the horseshoe: from his shorts to his glove; the referee confiscates it
  horseshoe.visible = (t > 22.6 && t < 23.3) || (t > 25.95 && t < 27.9);
  if (horseshoe.visible) {
    if (t < 23.3) { handW(osama, 'L', _v); horseshoe.position.copy(_v); horseshoe.rotation.set(0.3, t * 0.5, 0); }
    else if (t < 26.2) { handW(osama, 'R', _v); handW(ref, 'R', _v2); horseshoe.position.copy(_v).lerp(_v2, sseg(t, 26.05, 26.2)); horseshoe.rotation.set(0, 0, 0); }
    else { handW(ref, 'R', _v); horseshoe.position.copy(_v).add(_v2.set(0, 0.07, 0)); horseshoe.rotation.set(0, PI / 2, 0); }
  }
  // the loaded glove: lumpy while the horseshoe is in it
  const lump = win(t, 23.3, 26.1, 0.05); osama.handMeshR.scale.set(1.45 * (1 + 0.22 * lump), 1.55 * (1 + 0.15 * lump), 1.5 * (1 + 0.25 * lump));
  // the mouthguard: flies out on the KO, lands on the canvas
  guard.visible = t > KO + 0.02 && t < ESC;
  if (guard.visible) {
    const u = seg(t, KO + 0.02, KO + 0.75), x = lerp(-0.6, -2.1, u), z = lerp(0.05, 0.75, u);
    const y = u < 1 ? lerp(RY + 1.72, RY + 0.02, u) + 1.1 * hop(u) * 0.6 : RY + 0.012;
    guard.position.set(x, y, z); guard.rotation.set(u < 1 ? t * 21 : 0, u < 1 ? t * 13 : 0.6, 0);
  }
  // Osama's turban and beard wobble when he's hit
  const wob = Math.max(t > KO && t < KO + 1.2 ? Math.exp(-(t - KO) * 4) : 0, t > SLIP_LAND && t < SLIP_LAND + 1 ? 0.6 * Math.exp(-(t - SLIP_LAND) * 4) : 0);
  osama.disguise.rotation.set(0.12 * wob * Math.sin((t - KO) * 30), 0, -0.25 * wob);
  // doors, taxi
  W.exitDoor.rotation.y = -1.35 * sseg(t, DOOR_IN - 0.08, DOOR_IN + 0.02) * (1 - 0.3 * sseg(t, DOOR_IN + 0.2, DOOR_IN + 1.2));
  W.outDoor.rotation.y = 1.4 * sseg(t, DOOR_OUT - 0.04, DOOR_OUT + 0.06) * (1 - 0.2 * sseg(t, DOOR_OUT + 0.15, DOOR_OUT + 0.95));
  W.taxiRearDoor.rotation.y = -1.25 * sseg(t, CAB_OPEN - 0.12, CAB_OPEN) * (1 - sseg(t, CAB_SHUT - 0.1, CAB_SHUT));
  W.taxi.position.x = 6.0 + taxiDX(t);
  // puffs
  let pn = 0;
  for (const [at, x, y, z] of PUFFS) {
    const age = t - at; if (age < -0.05 || age > 0.6) continue;
    const u = clamp(age / 0.6), r = 0.12 + 0.6 * easeOut(u + 0.15), sc = 0.17 * (1 - u) * (age < 0 ? 0.5 : 1);
    for (const [dx, dy, dz, k] of PUFF_DIR) { _m.compose(_v.set(x + dx * r, y + dy * r * 1.3 + 0.25 * u, z + dz * r), _q.identity(), _s.setScalar(Math.max(0.001, sc * k))); puffMesh.setMatrixAt(pn++, _m); }
  }
  puffMesh.count = pn; puffMesh.instanceMatrix.needsUpdate = true;
}

// ───────────── cameras ─────────────
const SHAKES = [[TAP2, 0.15], [SLIP_LAND, 0.6], [KO, 1.0], [LAND, 0.9], [DOOR_IN, 0.3], [DOOR_OUT, 0.25], [CAB_SHUT, 0.45], [PULL, 0.15], [DING1, 0.08], [DING2, 0.08], [DING3, 0.08], [FAKE, 0.2]];
function cameraAt(t, film) {
  let pos, look, fov = 40;
  if (film >= CRED0 - 0.1) return { pos: V3(0, -200, 4.7), look: V3(0, -200, 0), fov: 40 }; // the credits
  if (t < TITLE) { // the title; it shakes when the glove lands
    const k = t > PUNCH_T ? Math.exp(-(t - PUNCH_T) * 7) : 0;
    return { pos: V3(0.12 * k * Math.sin(t * 71), -300 + 0.1 * k * Math.sin(t * 53 + 1), 5.6), look: V3(0, -300, 0), fov: 40 };
  }
  if (t < 4.6) { // the arena, high and wide
    const u = seg(t, TITLE, 4.6);
    pos = V3(lerp(4.6, 3.8, u), lerp(5.2, 4.4, u), lerp(7.6, 6.4, u)); look = V3(-0.3, 1.6, -0.4); fov = 46;
  } else if (t < 6.4) { // over the announcer's shoulder at the red corner
    pos = V3(2.2, 2.6, 0.9); look = V3(-2.3, 1.9, -2.3);
  } else if (t < 8.3) { // low on the red corner as Osama shuffles out
    const u = seg(t, 6.4, 8.3);
    pos = V3(lerp(-0.2, -0.35, u), RY + 0.7, lerp(-0.6, -0.5, u)); look = V3(lerp(-2.7, -1.95, u), RY + 1.65, lerp(-2.7, -1.95, u)); fov = 44;
  } else if (t < 9.6) { // Osama, shifty, booed
    pos = V3(-1.0, RY + 1.98, -0.9); look = V3(-1.9, RY + 1.84, -1.9); fov = 32;
  } else if (t < 11.6) { // behind the announcer to the blue corner: nobody there
    const u = seg(t, 9.6, 11.6);
    pos = V3(-2.1, 2.6, 0.7); look = V3(2.3, lerp(1.9, 1.8, u), 2.3); fov = lerp(40, 34, u);
  } else if (t < 14.6) { // "...me." The spin. "Johnny Sins!"
    pos = V3(CAM4[0], RY + 1.5, CAM4[1]); look = V3(MID[0], RY + 1.2, MID[1]); fov = 40;
  } else if (t < 16.6) { // close on Osama: "Who is the referee?"
    pos = V3(-1.0, RY + 1.98, -0.9); look = V3(-1.9, RY + 1.84, -1.9); fov = 30;
  } else if (t < 18.95) { // two-shot, side on: "I am."
    pos = V3(1.15, RY + 1.6, -3.05); look = V3(-0.92, RY + 1.2, -0.92); fov = 46;
  } else if (t < 20.85) { // the bell: the timekeeper, in a hard hat
    pos = V3(-2.0, 1.3, 3.45); look = V3(-1.2, 1.3, 4.95); fov = 40;
  } else if (t < 22.0) { // round 1, wide
    const u = seg(t, 20.85, 22.0);
    pos = V3(lerp(-1.0, 0.2, u), 3.0, 5.0); look = V3(0, 1.8, 0); fov = 42;
  } else if (t < 24.4) { // in front of Osama: the horseshoe
    pos = V3(-2.85, RY + 1.5, 1.6); look = V3(-0.6, RY + 1.15, 0); fov = 46;
  } else if (t < 28.2) { // side on: the ref, "Nice try."
    pos = V3(-0.6, RY + 1.45, 2.4); look = V3(-0.6, RY + 1.3, 0); fov = 44;
  } else if (t < 32.0) { // low on the canvas: the peel, the mop, the slip
    pos = V3(-0.15, RY + 0.8, 2.8); look = V3(0.0, RY + 0.85, 0); fov = 56;
  } else if (t < 34.15) { // the stool, from above
    const u = seg(t, 32.0, 34.15);
    pos = V3(-1.2 - 0.1 * u, RY + 1.85, -1.25 - 0.1 * u); look = V3(RED[0] - 0.05, RY + 0.95, RED[1] - 0.05); fov = 36;
  } else if (t < SPIT) { // up at the cornerman: Johnny
    pos = V3(-2.05, RY + 1.55, -2.55); look = V3(-2.82, RY + 1.75, -2.82); fov = 38;
  } else if (t < 36.0) { // the spit take, side on
    pos = V3(-1.05, RY + 1.55, -3.55); look = V3(-2.55, RY + 1.3, -2.6);
  } else if (t < 37.5) { // round 2, wide
    pos = V3(0.4, 3.1, 5.0); look = V3(0, 1.8, 0);
  } else if (t < KO - 0.25) { // two-shot: the windmill
    pos = V3(0.15, RY + 1.05, 2.3); look = V3(0, RY + 1.2, 0); fov = 46;
  } else if (t < KO + 0.35) { // the punch
    pos = V3(-0.15, RY + 1.8, 1.75); look = V3(-0.4 - 0.3 * seg(t, KO, KO + 0.35), RY + 1.7, 0); fov = 38;
  } else if (t < 41.4) { // he flies, he lands; Johnny spins into the ref
    pos = V3(0.6, 2.5, 3.6); look = V3(-0.9, 1.3, 0); fov = 44;
  } else if (t < 45.3) { // over him for the count
    pos = V3(-1.3, RY + 1.5, -1.3); look = V3(-2.45, RY + 0.6, 0.35); fov = 52;
  } else if (t < SITUP) { // the judges' desk: 10, 10, 10
    const u = seg(t, 45.3, SITUP);
    pos = V3(0.35, 1.7, lerp(3.55, 3.7, u)); look = V3(0.35, 1.45, 5.1); fov = 52;
  } else if (t < 47.95) { // he sits up
    pos = V3(-0.35, RY + 1.2, -0.95); look = V3(-1.95, RY + 0.7, 0.0); fov = 44;
  } else if (t < ESC) { // what he sees: three Johnnys, waving
    pos = V3(-1.6, RY + 0.85, 0.3); look = V3(0.35, 1.3, 5.1); fov = 34;
  } else if (t < 50.95 + D) { // through the ropes, from outside
    pos = V3(-5.6, 1.25, 2.4); look = V3(-3.2, 1.25, 0); fov = 44;
  } else if (t < 52.42 + D) { // chased down the aisle
    const o = osama.root.position;
    pos = V3(Math.max(o.x + 3.0, -10.0), 2.3, 0.75); look = V3(o.x - 3.5, 1.3, -0.15); fov = 52;
  } else if (t < 53.45 + D) { // the car park
    pos = V3(CP.x + 7.6, 1.9, 4.0); look = V3(CP.x + 3.3, 1.0, 0.2); fov = 46;
  } else if (t < 53.55) { // in the cab: "Drive! Drive!"
    pos = V3(TAXI0.x + 0.6, 1.6, -0.1); look = V3(TAXI0.x - 0.72, 1.35, -0.35); fov = 56;
  } else if (t < 55.4) { // the driver turns: Johnny
    pos = V3(TAXI0.x - 0.45, 1.6, 0.5); look = V3(TAXI0.x + 0.35, 1.55, -1.0); fov = 38;
  } else if (t < 57.1) { // "Anywhere he isn't!"
    pos = V3(TAXI0.x + 0.6, 1.66, -0.12); look = V3(TAXI0.x - 0.72, 1.6, -0.25); fov = 34;
  } else if (t < 58.95) { // the driver nods; spins; Osama
    pos = V3(TAXI0.x - 0.45, 1.6, 0.5); look = V3(TAXI0.x + 0.35, 1.55, -1.0); fov = 38;
  } else if (t < 60.75) { // the two of them: "Oh, come on!"
    pos = V3(TAXI0.x + 1.25, 1.62, -0.55); look = V3(TAXI0.x - 0.3, 1.45, -0.6); fov = 62;
  } else { // the taxi pulls away into the night
    pos = V3(CP.x + 4.2, 1.5, 3.4); look = V3(CP.x + 6.3 + 0.7 * taxiDX(t), 1.0, -0.6); fov = 44;
  }
  return { pos, look, fov };
}

const CROWD_BASE = new Map();
function crowdDim(k) {
  for (const key in W.crowd) {
    const m = W.crowd[key].material; if (!CROWD_BASE.has(m)) CROWD_BASE.set(m, m.color.clone());
    m.color.copy(CROWD_BASE.get(m)).multiplyScalar(k);
  }
}

// ───────────── the title punch and the captions ─────────────
const PUNCH_T = 1.0;
function placeTitle(f) {
  const fade = 1 - sseg(f, 1.95, 2.35), sh = f > PUNCH_T ? 0.09 * Math.exp(-(f - PUNCH_T) * 8) : 0;
  const ua = seg(f, 0.1, 0.35), ub = seg(f, 0.32, 0.57);
  titleA.position.x = lerp(-9, 0, easeOut(ua)) + sh * Math.sin(f * 90);
  titleB.position.x = lerp(9, 0, easeOut(ub)) + sh * Math.sin(f * 83 + 2);
  titleA.position.y = 1.05 + sh * Math.sin(f * 77); titleB.position.y = -0.75 + sh * Math.sin(f * 69 + 1);
  titleV.visible = f > PUNCH_T;
  const b = f > PUNCH_T ? 1 + 1.3 * Math.exp(-(f - PUNCH_T) * 9) * Math.cos((f - PUNCH_T) * 22) : 1;
  titleV.scale.setScalar(Math.max(0.2, b)); titleV.rotation.z = -0.12 + 0.25 * Math.exp(-(f - PUNCH_T) * 8) * Math.sin((f - PUNCH_T) * 30);
  titleA.material.opacity = titleB.material.opacity = titleV.material.opacity = fade;
  titleS.material.opacity = sseg(f, 1.3, 1.6) * fade;
  // the glove: in from the bottom right, fast, and back out
  const gin = seg(f, 0.72, PUNCH_T), gout = sseg(f, PUNCH_T + 0.08, PUNCH_T + 0.45);
  const from = V3(5.2, -3.2, 3.2), hit = V3(1.05, 0.05, 0.75);
  const p = from.clone().lerp(hit, gin * gin).lerp(from, gout);
  titleGlove.visible = f > 0.7 && f < PUNCH_T + 0.45;
  titleGlove.position.copy(p).add(V3(0.06 * Math.sin(f * 60) * (f > PUNCH_T ? Math.exp(-(f - PUNCH_T) * 10) : 0), 0, 0));
  titleGlove.scale.setScalar(1 + 0.15 * pulse(f, PUNCH_T, 0.06)); titleGlove.scale.z *= 1 - 0.2 * pulse(f, PUNCH_T, 0.06); // squash on impact
  titleGlove.lookAt(V3(-0.6, -300 + 0.15, 0));
}
function placeCaptions(t, fov) {
  const k = Math.tan(fov * PI / 360) / Math.tan(20 * PI / 180);
  for (const c of CAPS) {
    const on = t > c.a - 0.05 && t < c.b && t < 62.8;
    c.m.visible = on; if (!on) continue;
    const pop = 1 + 0.25 * Math.exp(-(t - c.a) * 14) * (t > c.a ? 1 : 0);
    c.m.position.set(0, -0.255 * k, -1); c.m.scale.setScalar(k * pop);
    c.m.material.opacity = sseg(t, c.a - 0.05, c.a + 0.05) * (1 - sseg(t, c.b - 0.15, c.b));
  }
}

// ───────────── frame update ─────────────
const scrub = document.getElementById('scrub'), timeEl = document.getElementById('time');
let stageW = 1280, stageH = 720;
const STATE = { osama: osamaState, johnny: johnnyState, announcer: announcerState, ref: refState, cornerman: cornermanState, driver: driverState, fakeOsama: fakeOsamaState,
  timekeeper: timekeeperState, judgeA: judgeAState, judgeB: judgeBState, judgeC: judgeCState, janitor: janitorState };
const BG_IN = new THREE.Color(0x07080b), BG_OUT = new THREE.Color(0x050811);
if (window.DBG) Object.assign(window.DBG, { CAST, applyPose, P, EXP, mix, W, osamaState, johnnyState, refState });
export function renderAt(film) {
  film = clamp(film, 0, DURATION);
  const t = toStory(film);
  for (const who in STATE) {
    const pr = who === 'osama' ? { spin: 0 } : presence(who, t);
    if (!pr) { place(CAST[who], HIDE()); continue; }
    const s = STATE[who](t);
    s.yaw += pr.spin;
    if (pr.spin > 0.3) { const a = Math.min(1, pr.spin / 6); s.pose.aLZ += 1.2 * a; s.pose.aRZ -= 1.2 * a; s.pose.spineX -= 0.1 * a; } // arms fly out in the spin
    alive(who, t, s.pose);
    faceOf(who, t, s.pose);
    place(CAST[who], s);
    const e = eyesOf(who, t), d = dart(who, t), held = who === 'osama' && t > LAND && t < SITUP;
    setEyes(CAST[who], [e[0] + (held ? 0 : d[0]), e[1] + (held ? 0 : d[1])]);
    const bl = blinkOf(who, t); if (bl > 0) for (const ey of CAST[who].eyes) ey.scale.y *= 1 - 0.93 * bl;
  }
  scene.updateMatrixWorld();
  placeProps(t);
  W.bowRopes('S', 0);

  // ── lighting ──
  const cam = cameraAt(t, film);
  const outside = cam.pos.x > 30;
  const intro = t >= TITLE && t < 14.6; // spotlight-only for the introductions
  W.key.intensity = intro ? 0.9 : 3.4; W.key.angle = 0.62;
  W.fill.intensity = intro ? 0.15 : 0.7; W.fill.angle = 0.42;
  sun.intensity = outside ? 0 : intro ? 0.25 : 0.9;
  hemi.intensity = outside ? 0.45 : 0.12;
  scene.environmentIntensity = outside ? 0.15 : 0.35;
  W.house.forEach((l) => { l.intensity = 0; }); W.houseMat.emissiveIntensity = 0;
  // the follow-spot: the announcer, Osama, the empty blue corner, the announcer (Johnny)
  W.follow.intensity = intro ? (t > 6.3 && t < 9.6 ? 3.2 : 9) : 0;
  const tgt = t < 6.3 ? announcer.root.position : t < 9.6 ? osama.root.position : t < 11.5 ? V3(BLUE[0], 0, BLUE[1]) : V3(MID[0], 0, MID[1]);
  W.follow.target.position.set(tgt.x, RY + 0.9, tgt.z);
  W.cabLight.intensity = t > CAB_OPEN - 0.1 ? 0.9 : 0; W.headBeam.intensity = 3; W.moon.intensity = 1.1; W.street.intensity = 9;
  scene.background = outside ? BG_OUT : BG_IN;
  scene.fog.color.set(outside ? 0x070a12 : 0x0c0d12);
  let cheer = 0.15;
  if (t > 6.4 && t < 9.8) cheer = 0.35; if (t > 12.8 && t < 15.0) cheer = 1; if (t > DING1 && t < 47) cheer = 0.5; if (t > KO && t < 43) cheer = 1;
  W.updateCrowd(t, cheer, null, 0);
  crowdDim(0.16);

  // ── title and credits ──
  title.visible = t < TITLE; if (title.visible) placeTitle(film);
  credits.visible = film >= CRED0 - 0.1; if (credits.visible) placeCredits(film);

  // ── camera ──
  camera.position.copy(cam.pos); camera.lookAt(cam.look);
  if (camera.fov !== cam.fov) { camera.fov = cam.fov; camera.updateProjectionMatrix(); }
  placeCaptions(t, cam.fov);
  { const k = cam.fov / 40, hd = 0.006 * Math.min(1, k * 1.3);
    let sh = 0;
    for (const [at, a] of SHAKES) if (t > at && t < at + 1) sh += a * Math.exp(-(t - at) * 9);
    sh *= Math.min(1, k * 1.2);
    const calm = t < TITLE || film >= CRED0 - 0.1 ? 0 : 1;
    camera.rotateY(calm * (hd * nz(film * 0.9, 7) + 0.035 * sh * Math.sin(t * 61)));
    camera.rotateX(calm * (hd * 0.7 * nz(film * 0.8, 11) + 0.03 * sh * Math.sin(t * 47 + 1)));
    camera.rotateZ(calm * (0.004 * nz(film * 0.5, 3) + 0.015 * sh * Math.sin(t * 37))); }
  const flash = 0.7 * pulse(t, KO + 0.02, 0.05);
  renderer.toneMappingExposure = 1.15 * (1 + flash) * (film < CRED0 - 0.1 ? 1 - sseg(film, 62.0, 62.8) : 1);
  if (window.DBG) window.DBG.st = { t, cam: [cam.pos.x, cam.pos.y, cam.pos.z].map((v) => +v.toFixed(2)) };
  scene.updateMatrixWorld();
  grade.uniforms.time.value = Math.floor(film * 30) / 30;
  composer.render();
  if (!CAPTURE) { scrub.value = film; timeEl.textContent = `${film.toFixed(1)} / ${DURATION.toFixed(1)}`; }
}
// ───────────── audio (WebAudio synth; same code drives live + offline render) ─────────────
function buildEvents() {
  const ev = [];
  const E = (t, type, o = {}) => ev.push({ t, type, ...o });
  // the title card
  E(0.08, 'whoosh', { v: 0.7, d: 0.3 }); E(0.3, 'whoosh', { v: 0.7, d: 0.3 });
  E(0.35, 'thud', { v: 0.5 }); E(0.57, 'thud', { v: 0.5 });
  E(0.74, 'whoosh', { v: 1.1, d: 0.28 }); E(PUNCH_T, 'punch', { v: 1.1 }); E(PUNCH_T + 0.02, 'thud', { v: 0.9 });
  E(PUNCH_T + 0.12, 'bell', { v: 0.9 }); E(PUNCH_T + 0.36, 'bell', { v: 0.8 }); E(PUNCH_T + 0.05, 'cheer', { d: 1.3, v: 0.8 });
  for (const c of CAPS) E(c.a, 'thud', { v: 0.22 });
  // the arena: a murmuring crowd, hushed for the count, until the fire door bangs shut
  {
    const curve = [];
    for (let s = TITLE; s <= DOOR_OUT + 0.05; s += 0.1) {
      let g = 0.5;
      if (s > 10.0 && s < 12.3) g = 0.12;   // nobody in the blue corner: crickets
      if (s > DING1 && s < KO) g = 0.65;
      if (s > KO && s < 42.0) g = 0.85;
      if (s > 42.0 && s < 45.2) g = 0.3;    // hushed for the count
      if (s > 45.2) g = 0.5;
      curve.push([s, s > DOOR_OUT - 0.02 ? 0 : g]);
    }
    E(TITLE, 'murmur', { d: DOOR_OUT + 0.05 - TITLE, curve });
  }
  E(6.45, 'boo', { d: 3.2, v: 1 });
  E(10.15, 'crickets', { d: 1.9 });
  for (const s of SWAPS) E(s - 0.05, 'fwip');
  E(12.85, 'cheer', { d: 2.3, v: 1 });
  E(14.62, 'sting2');
  E(16.95, 'sting2');
  for (const b of [DING1, DING2, DING3]) E(b, 'bell', { v: 1 });
  for (const b of BELLS) E(b, 'bell', { v: 0.85 });
  E(DING1 + 0.05, 'cheer', { d: 1.2, v: 0.45 });
  // the horseshoe
  E(22.0, 'pizz', { d: 2.5 });
  E(TAP2 - 0.05, 'tap'); E(TAP2 + 0.1, 'tap');
  E(25.2, 'sting2');
  E(26.5, 'cheer', { d: 1.2, v: 0.4 });
  // the banana peel
  E(28.6, 'whoosh', { v: 0.5, d: 0.35 }); E(29.0, 'tap');
  E(29.6, 'squelch', { d: 0.8 });
  E(30.75, 'whoosh', { v: 0.6, d: 0.3 });
  E(SLIP, 'squeak'); E(SLIP + 0.02, 'slideWhistle');
  E(SLIP_LAND, 'canvas'); E(SLIP_LAND + 0.08, 'cheer', { d: 1.3, v: 0.6 });
  // the corner
  E(33.3, 'squirt'); E(33.7, 'gulp');
  E(SPIT, 'spit'); E(SPIT + 0.1, 'cheer', { d: 1.0, v: 0.35 });
  E(DING3 + 0.05, 'cheer', { d: 1.0, v: 0.4 });
  // round 2: the windmill, the one punch
  for (let s = 37.7; s < KO - 0.35; s += 0.48) E(s, 'whoosh', { v: 0.45, d: 0.3 });
  E(KO - 0.2, 'whoosh', { v: 0.8, d: 0.22 }); E(KO, 'punch', { v: 1.5 }); E(KO + 0.04, 'cheer', { d: 2.3, v: 1.4 });
  E(KO + 0.08, 'whoosh', { v: 0.7, d: 0.7 });
  E(39.92, 'tick'); E(LAND, 'canvas');
  for (const c of COUNT) E(c - 0.04, 'slap', { v: 0.7 });
  E(46.8, 'tada');
  E(47.7, 'whoosh', { v: 0.8, d: 0.25 });
  // the escape
  E(50.3 + D, 'whoosh', { v: 0.7, d: 0.45 }); E(50.9 + D, 'thud', { v: 0.9 });
  const steps = (pts, L, v, wet) => { let last = null; for (let s = pts[0][0]; s <= pts[pts.length - 1][0]; s += 1 / 120) { const k = Math.floor(pathPos(pts, s)[2] / L); if (last != null && k !== last) E(s, 'step', { v, wet }); last = k; } };
  steps([[ESC + 0.15, OS_LIE[0], 0], [50.3 + D, -2.2, 0]], 0.5, 0.5);
  steps(OS_AISLE, 1.0, 0.8); steps(OS_CP, 1.0, 0.7, true);
  E(DOOR_IN - 0.05, 'doorBang', { v: 1 });
  E(DOOR_OUT - 0.02, 'doorBang', { v: 0.9 });
  E(DOOR_OUT, 'night', { d: 62.0 - DOOR_OUT });
  E(CAB_OPEN - 0.12, 'click', { v: 0.4 });
  E(CAB_SHUT, 'carDoor');
  E(DOOR_OUT, 'engine', { d: 62.0 - DOOR_OUT });
  E(FAKE + 0.35, 'sting');
  E(CRED0, 'creditsTune', { d: 10.8 });
  for (const v of VOICE) if (v.from == null) E(v.t, 'voice', { name: v.name, gain: v.gain || 1 });
  return ev.sort((a, b) => a.t - b.t);
}

function makeSynth(ctx, out, voiceBufs = {}) {
  const nodes = [];
  const track = (n) => { nodes.push(n); return n; };
  let noiseBuf = null;
  const noise = () => {
    if (!noiseBuf) {
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0); const R = rng(3);
      for (let i = 0; i < d.length; i++) d[i] = R() * 2 - 1;
    }
    const s = track(ctx.createBufferSource()); s.buffer = noiseBuf; s.loop = true; return s;
  };
  const gain = (v = 1) => { const g = ctx.createGain(); g.gain.value = v; return g; };
  const osc = (type, f) => { const o = track(ctx.createOscillator()); o.type = type; o.frequency.value = f; return o; };
  const env = (g, t, a, hold, r, peak = 1) => {
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.setValueAtTime(peak, t + a + hold); g.gain.exponentialRampToValueAtTime(0.0001, t + a + hold + r);
  };
  const lp = (f, q = 0.7) => { const b = ctx.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = f; b.Q.value = q; return b; };
  const bp = (f, q = 1) => { const b = ctx.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; return b; };
  const hp = (f) => { const b = ctx.createBiquadFilter(); b.type = 'highpass'; b.frequency.value = f; return b; };
  const chain = (...n) => { for (let i = 0; i < n.length - 1; i++) n[i].connect(n[i + 1]); return n[n.length - 1]; };

  const sw = (g, t, pts) => { g.gain.setValueAtTime(0, t); for (const [dt, v] of pts) g.gain.linearRampToValueAtTime(v, t + dt); };
  const R = rng(91);

  const S = {
    hookRumble(t, { d }) {
      const n = noise(), f = lp(140), g = gain(0); chain(n, f, g, out); n.start(t); n.stop(t + d);
      sw(g, t, [[0.25, 0.16], [d - 0.08, 0.16], [d, 0]]);
    },
    slowPunch(t) { // the glove landing, stretched out four times
      const o = osc('sine', 70), g = gain(0); o.frequency.setValueAtTime(90, t); o.frequency.exponentialRampToValueAtTime(28, t + 0.9); chain(o, g, out); o.start(t); o.stop(t + 1.3); env(g, t, 0.01, 0.08, 1.0, 0.9);
      const n = noise(), f = lp(600), g2 = gain(0); chain(n, f, g2, out); f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(150, t + 0.6); n.start(t); n.stop(t + 0.8); env(g2, t, 0.005, 0.05, 0.6, 0.5);
    },
    slowRoar(t, { d }) {
      const n = noise(), f = bp(350, 0.7), g = gain(0); chain(n, f, g, out); n.start(t); n.stop(t + d + 0.1);
      sw(g, t, [[0.5, 0.22], [d - 0.1, 0.25], [d, 0]]);
      for (let i = 0; i < 5; i++) { const o = osc('sawtooth', 70 + i * 9), og = gain(0); chain(o, lp(300), og, out); o.start(t); o.stop(t + d + 0.1); sw(og, t, [[0.6, 0.012], [d - 0.1, 0.014], [d, 0]]); }
    },
    murmur(t, { d, curve }) { // a hall full of people: three bands of noise, each with its own slow wobble
      for (const [fc, q, lvl] of [[380, 0.9, 0.15], [900, 1.1, 0.12], [1900, 1.4, 0.06]]) {
        const n = noise(), f = bp(fc, q), am = gain(0.6), g = gain(0); chain(n, f, am, g, out);
        const lfo = osc('sine', 0.7 + R() * 1.3), lg = gain(0.35); chain(lfo, lg, am.gain);
        n.start(t); n.stop(t + d + 0.1); lfo.start(t); lfo.stop(t + d + 0.1);
        g.gain.setValueAtTime(0, t);
        for (const [dt, v] of curve) g.gain.linearRampToValueAtTime(lvl * v, t + dt);
        g.gain.linearRampToValueAtTime(0, t + d);
      }
    },
    boo(t, { d, v = 1 }) { // a booing crowd: a lot of low "oooo"s
      const f = lp(520, 1.2), fm = bp(330, 1.5), g = gain(0); chain(f, fm, g, out);
      for (let i = 0; i < 12; i++) {
        const fr = 105 + R() * 80, o = osc('sawtooth', fr), og = gain(0.06);
        const vib = osc('sine', 4 + R() * 2), vg = gain(fr * 0.02); chain(vib, vg, o.frequency);
        o.frequency.setValueAtTime(fr * 1.08, t); o.frequency.linearRampToValueAtTime(fr * 0.92, t + d);
        chain(o, og, f); const s = t + R() * 0.3; o.start(s); o.stop(t + d + 0.1); vib.start(s); vib.stop(t + d + 0.1);
      }
      sw(g, t, [[0.4, 0.5 * v], [d * 0.7, 0.45 * v], [d, 0]]);
      const n = noise(), nf = bp(400, 1), ng = gain(0); chain(n, nf, ng, out); n.start(t); n.stop(t + d); sw(ng, t, [[0.4, 0.05 * v], [d, 0]]);
    },
    cheer(t, { d, v = 1 }) { // a roar: bright noise and a babble of shouts
      const n = noise(), f = bp(1300, 0.5), g = gain(0); chain(n, f, g, out); n.start(t); n.stop(t + d + 0.1);
      sw(g, t, [[0.18, 0.2 * v], [d * 0.45, 0.16 * v], [d, 0]]);
      const n2 = noise(), f2 = bp(3200, 0.8), g2 = gain(0); chain(n2, f2, g2, out); n2.start(t); n2.stop(t + d + 0.1);
      sw(g2, t, [[0.2, 0.06 * v], [d, 0]]);
      for (let i = 0; i < 8; i++) { const s = t + R() * d * 0.6, fr = 220 + R() * 260, o = osc('sawtooth', fr), og = gain(0); o.frequency.linearRampToValueAtTime(fr * (1.1 + R() * 0.3), s + 0.3); chain(o, bp(fr * 3, 2), og, out); o.start(s); o.stop(s + 0.5); env(og, s, 0.05, 0.15, 0.25, 0.02 * v); }
    },
    whistle(t, { v = 1, f: k = 1 }) { // the wolf whistle
      const o = osc('sine', 1200 * k), g = gain(0); chain(o, g, out); o.start(t); o.stop(t + 0.85);
      o.frequency.setValueAtTime(1100 * k, t); o.frequency.exponentialRampToValueAtTime(2500 * k, t + 0.16);
      o.frequency.setValueAtTime(2500 * k, t + 0.3); o.frequency.exponentialRampToValueAtTime(2700 * k, t + 0.38); o.frequency.exponentialRampToValueAtTime(950 * k, t + 0.8);
      sw(g, t, [[0.03, 0.07 * v], [0.16, 0.07 * v], [0.2, 0], [0.32, 0.07 * v], [0.75, 0.06 * v], [0.82, 0]]);
    },
    bell(t, { v = 1 }) { // the ring bell
      for (const [fr, a, dec] of [[740, 0.2, 1.6], [1860, 0.12, 1.1], [3020, 0.06, 0.7], [4410, 0.03, 0.4]]) {
        const o = osc('sine', fr), g = gain(0); chain(o, g, out); o.start(t); o.stop(t + dec + 0.1); env(g, t, 0.002, 0.01, dec, a * v);
      }
      const n = noise(), f = hp(3000), g = gain(0); chain(n, f, g, out); n.start(t); n.stop(t + 0.03); env(g, t, 0.001, 0.005, 0.02, 0.2 * v);
    },
    punch(t, { v = 1 }) { // glove on face: a deep thump and a leathery smack
      const o = osc('sine', 110), g = gain(0); o.frequency.exponentialRampToValueAtTime(42, t + 0.18); chain(o, g, out); o.start(t); o.stop(t + 0.3); env(g, t, 0.002, 0.02, 0.22, 0.7 * v);
      const n = noise(), f = bp(1400, 1.2), g2 = gain(0); chain(n, f, g2, out); n.start(t); n.stop(t + 0.12); env(g2, t, 0.001, 0.008, 0.08, 0.5 * v);
      const n2 = noise(), f2 = lp(350), g3 = gain(0); chain(n2, f2, g3, out); n2.start(t); n2.stop(t + 0.2); env(g3, t, 0.001, 0.02, 0.15, 0.4 * v);
    },
    tap(t) { const n = noise(), f = bp(900, 2), g = gain(0); chain(n, f, g, out); n.start(t); n.stop(t + 0.05); env(g, t, 0.001, 0.005, 0.04, 0.25); },
    slap(t, { v = 1 }) { const n = noise(), f = bp(1700, 1.4), g = gain(0); chain(n, f, g, out); n.start(t); n.stop(t + 0.08); env(g, t, 0.001, 0.006, 0.05, 0.5 * v); S.thud(t, { v: 0.25 * v }); },
    tsk(t) { for (const dt of [0, 0.07]) { const n = noise(), f = bp(4200, 3), g = gain(0); chain(n, f, g, out); n.start(t + dt); n.stop(t + dt + 0.03); env(g, t + dt, 0.001, 0.004, 0.02, 0.3); } },
    tick(t) { const o = osc('triangle', 900), g = gain(0); chain(o, g, out); o.start(t); o.stop(t + 0.08); env(g, t, 0.001, 0.005, 0.05, 0.12); },
    twang(t, { v = 1 }) { // the ropes taking his weight
      for (const fr of [62, 93, 124]) { const o = osc('sawtooth', fr), g = gain(0); chain(o, lp(500), g, out); const w = osc('sine', 9), wg = gain(4); chain(w, wg, o.frequency); o.start(t); o.stop(t + 0.9); w.start(t); w.stop(t + 0.9); env(g, t, 0.005, 0.02, 0.8, 0.06 * v); }
    },
    canvas(t) { S.thud(t, { v: 1.4 }); const o = osc('sine', 55), g = gain(0); o.frequency.exponentialRampToValueAtTime(35, t + 0.3); chain(o, g, out); o.start(t); o.stop(t + 0.5); env(g, t, 0.003, 0.03, 0.4, 0.6); S.twang(t + 0.02, { v: 0.4 }); },
    squelch(t, { d }) {
      for (let c = t; c < t + d; c += 0.11) { const n = noise(), f = bp(500, 3), g = gain(0); chain(n, f, g, out); f.frequency.setValueAtTime(350, c); f.frequency.exponentialRampToValueAtTime(1100, c + 0.09); n.start(c); n.stop(c + 0.1); env(g, c, 0.01, 0.03, 0.06, 0.28); }
      const n = noise(), f = hp(2500), g = gain(0); chain(n, f, g, out); n.start(t + 0.1); n.stop(t + d + 0.4); sw(g, t + 0.1, [[0.1, 0.04], [d + 0.2, 0]]); // the trickle
    },
    squirt(t) { const n = noise(), f = bp(2600, 2), g = gain(0); chain(n, f, g, out); n.start(t); n.stop(t + 0.35); sw(g, t, [[0.02, 0.1], [0.3, 0.05], [0.35, 0]]); },
    gulp(t) { const o = osc('sine', 180), g = gain(0); o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(320, t + 0.08); chain(o, g, out); o.start(t); o.stop(t + 0.12); env(g, t, 0.005, 0.03, 0.06, 0.25); },
    spit(t) { // PFFFT
      const n = noise(), f = bp(1800, 0.8), g = gain(0); chain(n, f, g, out); n.start(t); n.stop(t + 0.4); f.frequency.setValueAtTime(1200, t); f.frequency.linearRampToValueAtTime(2600, t + 0.25); sw(g, t, [[0.015, 0.4], [0.18, 0.25], [0.38, 0]]);
      const o = osc('sawtooth', 90), og = gain(0); chain(o, lp(400), og, out); o.start(t); o.stop(t + 0.2); env(og, t, 0.005, 0.08, 0.08, 0.12);
      for (let i = 0; i < 6; i++) { const s = t + 0.35 + R() * 0.5; S.tap(s); }
    },
    whoosh(t, { v = 1, d = 0.3 }) {
      const n = noise(), f = bp(900, 1.2), g = gain(0); chain(n, f, g, out); n.start(t); n.stop(t + d + 0.05);
      f.frequency.setValueAtTime(500, t); f.frequency.exponentialRampToValueAtTime(1800, t + d * 0.5); f.frequency.exponentialRampToValueAtTime(600, t + d);
      sw(g, t, [[d * 0.45, 0.13 * v], [d, 0]]);
    },
    thud(t, { v = 1 }) {
      const o = osc('sine', 90), g = gain(0); o.frequency.exponentialRampToValueAtTime(45, t + 0.12); chain(o, g, out); o.start(t); o.stop(t + 0.25); env(g, t, 0.002, 0.01, 0.15, 0.55 * v);
      const n = noise(), f = lp(400), g2 = gain(0); chain(n, f, g2, out); n.start(t); n.stop(t + 0.08); env(g2, t, 0.001, 0.005, 0.05, 0.3 * v);
    },
    click(t, { v = 0.5 }) { const n = noise(), f = bp(3200, 4), g = gain(0); chain(n, f, g, out); n.start(t); n.stop(t + 0.03); env(g, t, 0.001, 0.003, 0.015, v); },
    clunk(t, { v = 0.5 }) {
      const o = osc('sine', 140), g = gain(0); o.frequency.exponentialRampToValueAtTime(55, t + 0.15); chain(o, g, out); o.start(t); o.stop(t + 0.35); env(g, t, 0.002, 0.01, 0.2, 0.5 * v);
      const n = noise(), f = bp(800, 2), g2 = gain(0); chain(n, f, g2, out); n.start(t); n.stop(t + 0.1); env(g2, t, 0.001, 0.005, 0.06, 0.4 * v);
      const n2 = noise(), f2 = lp(160), g3 = gain(0); chain(n2, f2, g3, out); n2.start(t); n2.stop(t + 0.7); env(g3, t, 0.002, 0.03, 0.6, 0.3 * v);
    },
    houseHum(t, { d }) { const o = osc('sine', 100), o2 = osc('sine', 200), g = gain(0); chain(o, g); chain(o2, gain(0.4), g); g.connect(out); for (const x of [o, o2]) { x.start(t); x.stop(t + d); } sw(g, t, [[0.05, 0.014], [d - 0.1, 0.014], [d, 0]]); },
    necks(t, { d }) { // hundreds of heads turning at once: a dry rustle
      const n = noise(), f = bp(2400, 0.7), g = gain(0); chain(n, f, g, out); n.start(t); n.stop(t + d + 0.05); sw(g, t, [[d * 0.3, 0.09], [d, 0]]);
      for (let i = 0; i < 10; i++) S.click(t + R() * d, { v: 0.05 });
    },
    drone(t, { d }) { // dread
      for (const [fr, a] of [[55, 0.09], [55.6, 0.07], [82.4, 0.05], [116.5, 0.025]]) { const o = osc('sawtooth', fr), g = gain(0); chain(o, lp(260), g, out); o.start(t); o.stop(t + d + 0.1); sw(g, t, [[0.6, a], [d - 0.6, a], [d, 0]]); }
    },
    sting(t) { // DUN-DUN: the reveal
      for (const [dt, root] of [[0, 110], [0.32, 103.8]]) for (const k of [1, 1.19, 1.5, 2]) {
        const o = osc('sawtooth', root * k), g = gain(0); chain(o, lp(1400), g, out); o.start(t + dt); o.stop(t + dt + 0.5); env(g, t + dt, 0.01, 0.12, 0.3, 0.05);
      }
      S.thud(t, { v: 0.6 }); S.thud(t + 0.32, { v: 0.7 });
    },
    sting2(t) { // a quick "huh?" stab for the double take
      for (const k of [1, 1.26, 1.5]) { const o = osc('square', 330 * k), g = gain(0); chain(o, lp(2500), g, out); o.start(t); o.stop(t + 0.25); env(g, t, 0.005, 0.05, 0.15, 0.025); }
    },
    stab(t) { // the crash zoom: a dissonant hit
      for (const fr of [146.8, 155.6, 220, 233]) { const o = osc('sawtooth', fr), g = gain(0); chain(o, lp(2000), g, out); o.start(t); o.stop(t + 1.2); env(g, t, 0.005, 0.15, 0.9, 0.05); }
      S.thud(t, { v: 0.9 });
    },
    step(t, { v = 0.5, wet }) {
      const n = noise(), f = lp(800), g = gain(0); chain(n, f, g, out); n.start(t); n.stop(t + 0.08); env(g, t, 0.002, 0.01, 0.05, 0.3 * v);
      if (wet) { const n2 = noise(), f2 = bp(2800, 1.5), g2 = gain(0); chain(n2, f2, g2, out); n2.start(t + 0.01); n2.stop(t + 0.12); env(g2, t + 0.01, 0.005, 0.02, 0.08, 0.12 * v); }
    },
    doorBang(t, { v = 1 }) { // a push-bar fire door slammed open
      S.click(t, { v: 0.5 * v }); S.thud(t + 0.02, { v: 1.2 * v });
      for (const fr of [430, 1130, 1870]) { const o = osc('sine', fr), g = gain(0); chain(o, g, out); o.start(t + 0.02); o.stop(t + 0.5); env(g, t + 0.02, 0.002, 0.01, 0.4, 0.04 * v); }
    },
    carDoor(t) { S.thud(t, { v: 1.1 }); S.click(t + 0.04, { v: 0.45 }); S.clunk(t + 0.01, { v: 0.4 }); },
    night(t, { d }) { // outside: wind, wet road, a far-off siren
      const n = noise(), f = lp(380), g = gain(0); chain(n, f, g, out); n.start(t); n.stop(t + d); sw(g, t, [[0.3, 0.06], [d - 0.4, 0.06], [d, 0]]);
      const n2 = noise(), f2 = hp(4000), g2 = gain(0); chain(n2, f2, g2, out); n2.start(t); n2.stop(t + d); sw(g2, t, [[0.3, 0.012], [d - 0.4, 0.012], [d, 0]]);
      const o = osc('sine', 700), og = gain(0), lfo = osc('sine', 0.35), lg = gain(110); chain(lfo, lg, o.frequency); chain(o, og, out); o.start(t + 1); o.stop(t + d); lfo.start(t + 1); lfo.stop(t + d); sw(og, t + 1, [[1, 0.004], [d - 1.5, 0.004], [d - 1, 0]]);
    },
    engine(t, { d }) { // the cab idling, then pulling away
      const base = 34, o = osc('sawtooth', base), o2 = osc('square', base * 2), f = lp(260, 1.5), am = gain(0.7), g = gain(0);
      chain(o, f); chain(o2, gain(0.3), f); chain(f, am, g, out);
      const lfo = osc('sine', base / 2), lg = gain(0.3); chain(lfo, lg, am.gain);
      for (const x of [o, o2, lfo]) { x.start(t); x.stop(t + d + 0.05); }
      const pull = toFilm(PULL) - toFilm(DOOR_OUT);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.1, t + 0.3); g.gain.setValueAtTime(0.1, t + pull); g.gain.linearRampToValueAtTime(0.2, t + pull + 0.6); g.gain.linearRampToValueAtTime(0, t + d);
      for (const [x, k] of [[o, 1], [o2, 2], [lfo, 0.5]]) { x.frequency.setValueAtTime(base * k, t + pull); x.frequency.linearRampToValueAtTime(base * k * 2.4, t + pull + 1.2); }
      f.frequency.setValueAtTime(260, t + pull); f.frequency.linearRampToValueAtTime(700, t + pull + 1.0);
    },
    squeak(t) { // a trainer on a wet floor
      for (const [dt, a] of [[0, 1], [0.07, 0.7], [0.15, 0.5]]) { const o = osc('sine', 1800), g = gain(0); o.frequency.setValueAtTime(1500, t + dt); o.frequency.linearRampToValueAtTime(2600, t + dt + 0.06); chain(o, g, out); o.start(t + dt); o.stop(t + dt + 0.08); env(g, t + dt, 0.003, 0.02, 0.04, 0.06 * a); }
    },
    slideWhistle(t) { const o = osc('sine', 500), g = gain(0); o.frequency.setValueAtTime(500, t); o.frequency.exponentialRampToValueAtTime(1500, t + 0.22); o.frequency.exponentialRampToValueAtTime(380, t + 0.45); chain(o, g, out); o.start(t); o.stop(t + 0.5); sw(g, t, [[0.03, 0.07], [0.4, 0.07], [0.5, 0]]); },
    tada(t) { // a game-show ta-da for the scorecards
      for (const [dt, ch, d] of [[0, [523, 659, 784], 0.12], [0.14, [523, 659, 784, 1046], 0.7]]) for (const fr of ch) { const o = osc('square', fr), g = gain(0); chain(o, lp(3000), g, out); o.start(t + dt); o.stop(t + dt + d + 0.1); env(g, t + dt, 0.005, 0.03, d, 0.022); }
    },
    creditsTune(t, { d }) { // a cheesy, bouncy end-credits loop: C, Am, F, G
      const bpm = 132, b = 60 / bpm, prog = [[130.8, [261.6, 329.6, 392]], [110, [220, 261.6, 329.6]], [87.3, [174.6, 220, 261.6]], [98, [196, 246.9, 293.7]]];
      const fade = (x) => clamp((t + d - x) / 1.5);
      let bar = 0;
      for (let c = t; c < t + d - 1.2; c += 4 * b, bar++) {
        const [root, chord] = prog[bar % 4];
        for (let i = 0; i < 8; i++) { const at = c + i * b / 2; if (at > t + d - 1.2) break; const fr = root * (i % 2 ? 2 : 1); const o = osc('square', fr), g = gain(0); chain(o, lp(900), g, out); o.start(at); o.stop(at + 0.2); env(g, at, 0.005, 0.03, 0.12, 0.17 * fade(at)); }
        for (const k of [1, 3]) { const at = c + k * b; for (const fr of chord) { const o = osc('sawtooth', fr), g = gain(0); chain(o, lp(2200), g, out); o.start(at); o.stop(at + 0.25); env(g, at, 0.005, 0.04, 0.15, 0.06 * fade(at)); } }
        for (let i = 0; i < 8; i++) { const at = c + i * b / 2, n = noise(), f = hp(7000), g = gain(0); chain(n, f, g, out); n.start(at); n.stop(at + 0.05); env(g, at, 0.001, 0.005, 0.03, 0.08 * fade(at)); }
      }
      // the last chord, held
      const end = t + d - 1.25; for (const fr of [130.8, 261.6, 329.6, 392, 523.3]) { const o = osc('sawtooth', fr), g = gain(0); chain(o, lp(1800), g, out); o.start(end); o.stop(end + 1.25); sw(g, end, [[0.02, 0.07], [0.8, 0.05], [1.2, 0]]); }
    },
    breath(t) { const n = noise(), f = bp(800, 0.8), g = gain(0); chain(n, f, g, out); n.start(t); n.stop(t + 0.9); sw(g, t, [[0.15, 0.05], [0.8, 0]]); },
    rip(t, { d }) { for (let c = t; c < t + d; c += 0.018 + R() * 0.012) { const n = noise(), f = bp(2200 + R() * 1500, 2), g = gain(0); chain(n, f, g, out); n.start(c); n.stop(c + 0.015); env(g, c, 0.001, 0.004, 0.01, 0.18); } },
    fwip(t) { // the quick change: a fast rising swish and a pop
      const n = noise(), f = bp(700, 2.5), g = gain(0); chain(n, f, g, out); n.start(t); n.stop(t + 0.3);
      f.frequency.setValueAtTime(500, t); f.frequency.exponentialRampToValueAtTime(4200, t + 0.22); sw(g, t, [[0.15, 0.16], [0.25, 0]]);
      const o = osc('sine', 600), og = gain(0); o.frequency.setValueAtTime(500, t + 0.22); o.frequency.exponentialRampToValueAtTime(1400, t + 0.28); chain(o, og, out); o.start(t + 0.22); o.stop(t + 0.34); env(og, t + 0.22, 0.003, 0.02, 0.06, 0.12);
    },
    crickets(t, { d }) { // an empty corner
      for (let c = t + 0.1; c < t + d - 0.2; c += 0.42 + R() * 0.12) for (let i = 0; i < 3; i++) {
        const at = c + i * 0.045, o = osc('sine', 4300 + R() * 200), g = gain(0); chain(o, g, out); o.start(at); o.stop(at + 0.04); env(g, at, 0.004, 0.01, 0.02, 0.05);
      }
    },
    pizz(t, { d }) { // sneaky tip-toe pizzicato
      const notes = [196, 233.1, 261.6, 233.1, 196, 174.6, 196, 0, 196, 233.1, 293.7, 261.6, 233.1, 196, 146.8, 0];
      const b = 0.155; let i = 0;
      for (let c = t; c < t + d - 0.05; c += b, i++) { const fr = notes[i % notes.length]; if (!fr) continue;
        const o = osc('triangle', fr), g = gain(0); chain(o, lp(1600), g, out); o.start(c); o.stop(c + 0.2); env(g, c, 0.003, 0.01, 0.15, 0.12);
        const o2 = osc('sine', fr * 2), g2 = gain(0); chain(o2, g2, out); o2.start(c); o2.stop(c + 0.12); env(g2, c, 0.002, 0.005, 0.08, 0.04); }
    },
    voice(t, { name, gain: gv = 1 }) {
      const buf = voiceBufs[name]; if (!buf || t < ctx.currentTime) return;
      const s = track(ctx.createBufferSource()); s.buffer = buf;
      const g = gain(1.0 * gv); s.connect(g); g.connect(out); s.start(t);
    },
  };

  return {
    schedule(events, from, base) {
      for (const e of events) if (e.t >= from && e.type !== 'voice') S[e.type](base + (e.t - from), e);
    },
    scheduleVoices(events, from, base, bufs) {
      Object.assign(voiceBufs, bufs);
      for (const e of events) if (e.t >= from && e.type === 'voice') S.voice(base + (e.t - from), e);
    },
    stopAll() { for (const n of nodes) { try { n.stop(); } catch (_) { /* not started */ } } nodes.length = 0; },
  };
}
// fetch voice files once; decode per audio context
const voiceFiles = Promise.all(VOICE.map(async (v) => {
  try { const r = await fetch(`audio/${v.name}.mp3`); return r.ok ? [v.name, await r.arrayBuffer()] : null; } catch { return null; }
})).then((a) => a.filter(Boolean));
const decodedFor = new WeakMap();
function voicesFor(ctx) {
  if (!decodedFor.has(ctx)) decodedFor.set(ctx, voiceFiles.then(async (files) => {
    const out = {};
    for (const [n, ab] of files) { try { out[n] = await ctx.decodeAudioData(ab.slice(0)); } catch { /* skip bad file */ } }
    return out;
  }));
  return decodedFor.get(ctx);
}

let EVENTS = null;
const events = () => (EVENTS ||= buildEvents());

function masterChain(ctx, dest) {
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -16; comp.ratio.value = 6; comp.attack.value = 0.002;
  const g = ctx.createGain(); g.gain.value = 0.75;
  g.connect(comp); comp.connect(dest);
  return g;
}

// offline render → WAV (used by render-video.mjs)
async function renderAudioWav() {
  const sr = 44100;
  const ctx = new OfflineAudioContext(2, Math.ceil(sr * DURATION), sr);
  const out = masterChain(ctx, ctx.destination);
  const sy = makeSynth(ctx, out);
  sy.schedule(events(), 0, 0);
  sy.scheduleVoices(events(), 0, 0, await voicesFor(ctx));
  const buf = await ctx.startRendering();
  const n = buf.length, ch = [buf.getChannelData(0), buf.getChannelData(1)];
  const ab = new ArrayBuffer(44 + n * 4), dv = new DataView(ab);
  const ws = (o, s) => { for (let i = 0; i < s.length; i++) dv.setUint8(o + i, s.charCodeAt(i)); };
  ws(0, 'RIFF'); dv.setUint32(4, 36 + n * 4, true); ws(8, 'WAVE'); ws(12, 'fmt ');
  dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 2, true); dv.setUint32(24, sr, true);
  dv.setUint32(28, sr * 4, true); dv.setUint16(32, 4, true); dv.setUint16(34, 16, true); ws(36, 'data'); dv.setUint32(40, n * 4, true);
  let o = 44;
  for (let i = 0; i < n; i++) for (let c = 0; c < 2; c++) { dv.setInt16(o, clamp(ch[c][i], -1, 1) * 32767, true); o += 2; }
  let bin = ''; const u8 = new Uint8Array(ab);
  for (let i = 0; i < u8.length; i += 0x8000) bin += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
  return btoa(bin);
}

// ───────────── sizing / playback ─────────────
function resize() {
  let w, h;
  if (CAPTURE) { w = +(params.get('w') || 1280); h = +(params.get('h') || 720); }
  else {
    w = innerWidth; h = w * 9 / 16;
    if (h > innerHeight) { h = innerHeight; w = h * 16 / 9; }
  }
  stageW = Math.round(w); stageH = Math.round(h);
  stage.style.width = stageW + 'px'; stage.style.height = stageH + 'px';
  if (CAPTURE) { stage.style.left = '0'; stage.style.top = '0'; stage.style.transform = 'none'; }
  document.documentElement.style.setProperty('--u', (stageW / 100) + 'px');
  renderer.setSize(stageW, stageH, false);
  composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(stageW, stageH);
  grade.uniforms.aspect.value = stageW / stageH;
  camera.aspect = stageW / stageH; camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

window.renderAt = renderAt;
window.renderAudioWav = renderAudioWav;
window.DURATION = DURATION;

if (!CAPTURE) {
  let t = 0, playing = false, last = 0, actx = null, master = null, synth = null, muted = false;
  const playBtn = document.getElementById('play'), muteBtn = document.getElementById('mute');
  const startAudio = () => {
    if (!actx) { actx = new AudioContext(); master = masterChain(actx, actx.destination); }
    if (synth) synth.stopAll();
    synth = null;
    if (!playing || muted) return;
    actx.resume();
    const sy = synth = makeSynth(actx, master);
    const from = t, base = actx.currentTime + 0.03;
    sy.schedule(events(), from, base);
    voicesFor(actx).then((bufs) => { if (synth === sy) sy.scheduleVoices(events(), from, base, bufs); });
  };
  const stopAudio = () => { if (synth) synth.stopAll(); synth = null; };
  const setPlaying = (p) => {
    playing = p; playBtn.textContent = p ? '⏸' : '▶';
    if (p && t >= DURATION - 0.01) t = 0;
    last = performance.now();
    if (p) startAudio(); else stopAudio();
  };
  document.getElementById('start').addEventListener('click', (e) => {
    e.currentTarget.remove(); setPlaying(true);
    document.getElementById('controls').classList.add('show');
    setTimeout(() => document.getElementById('controls').classList.remove('show'), 2500);
  });
  playBtn.onclick = () => setPlaying(!playing);
  document.getElementById('restart').onclick = () => { t = 0; setPlaying(true); };
  muteBtn.onclick = () => { muted = !muted; muteBtn.textContent = muted ? '🔇' : '🔊'; if (playing) startAudio(); };
  scrub.addEventListener('input', () => { t = +scrub.value; if (playing) startAudio(); });
  addEventListener('keydown', (e) => {
    if (e.code === 'Space') { e.preventDefault(); setPlaying(!playing); }
    if (e.key === 'r' || e.key === 'R') { t = 0; setPlaying(true); }
    if (e.key === 'm' || e.key === 'M') muteBtn.click();
  });
  const loop = (now) => {
    if (playing) {
      t += Math.min(0.1, (now - last) / 1000);
      if (t >= DURATION) { t = DURATION; setPlaying(false); }
    }
    last = now;
    renderAt(t);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
} else {
  renderAt(+(params.get('t') || 0));
  window.READY = true;
}
