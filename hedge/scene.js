// The Hedge — a short 3D animation built from primitives with three.js.
// Everything is a pure function of time, so the film can be scrubbed and
// rendered frame-by-frame (see render-video.mjs). Choreography is in story time t;
// the hook is a slow-motion flash-forward of the teacup; scene 9 runs at half speed.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// Story time t: film 2.0–26.0 is 1:1, scene 9 (story 26.0–27.3) plays at 0.5x, then 1:1 to the end.
// Film 0–2.0 is the hook: story 37.42–37.82 (the cup falling) at 0.2x.
const HOOK = 2.0, HOOK_S0 = 37.55, HOOK_RATE = 0.2;
const WARP = [[2.0, 2.0], [26.0, 26.0], [27.3, 28.6], [40.6, 41.9]];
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
renderer.toneMappingExposure = 1.08;
stage.prepend(renderer.domElement);

const scene = new THREE.Scene();
const SKY = new THREE.Color(0x8cc4f2);
const SUN_DIR = new THREE.Vector3(0.35, 0.88, 0.32).normalize(); // high late-morning sun
scene.background = SKY;
scene.fog = new THREE.Fog(0xcfe3f2, 60, 260);
const camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.05, 600);
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1280, 720, { type: THREE.HalfFloatType, samples: 4 }));
composer.addPass(new RenderPass(scene, camera));
const ao = new GTAOPass(scene, camera, 1280, 720);
ao.updateGtaoMaterial({ radius: 0.6, distanceExponent: 1.5, thickness: 1.0, scale: 1.0, samples: 12 });
ao.blendIntensity = 0.85;
composer.addPass(ao);
const bloom = new UnrealBloomPass(new THREE.Vector2(1280, 720), 0.22, 0.55, 0.92);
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

scene.add(new THREE.HemisphereLight(0xb4cdf0, 0x6a5a3a, 0.85));
const sun = new THREE.DirectionalLight(0xfff0d8, 3.2);
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096); sun.shadow.radius = 3;
Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, near: 1, far: 160 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
scene.add(sun, sun.target);

// sky dome with gradient
{
  const geo = new THREE.SphereGeometry(500, 32, 16);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x2f6fc8) }, mid: { value: new THREE.Color(0x8cc0ec) }, bottom: { value: new THREE.Color(0xdcecf6) },
      sunDir: { value: SUN_DIR }, sunCol: { value: new THREE.Color(0xfff2d0) } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform vec3 top; uniform vec3 mid; uniform vec3 bottom; uniform vec3 sunDir; uniform vec3 sunCol; varying vec3 vP;
      void main(){
        float h = clamp(vP.y, 0., 1.);
        vec3 c = mix(bottom, mid, smoothstep(0.0, 0.18, h));
        c = mix(c, top, smoothstep(0.15, 0.7, h));
        float s = max(dot(normalize(vP), normalize(sunDir)), 0.);
        c += sunCol * (pow(s, 6.) * 0.45 + pow(s, 300.) * 4.0);
        gl_FragColor = vec4(c, 1.);
      }`,
  });
  const dome = new THREE.Mesh(geo, mat); dome.renderOrder = -1;
  scene.add(dome);
  scene.userData.dome = dome;
  // image-based lighting from the same sky (+ a grassy ground) for reflections and soft fill
  const envScene = new THREE.Scene();
  envScene.add(new THREE.Mesh(geo, mat));
  const gnd = new THREE.Mesh(new THREE.CircleGeometry(400, 32), new THREE.MeshBasicMaterial({ color: 0x4f6a35 }));
  gnd.rotation.x = -PI / 2; gnd.position.y = -5; envScene.add(gnd);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(envScene, 0.02).texture;
  scene.environmentIntensity = 0.75;
}
// ───────────────────────────── world: two back gardens ─────────────────────────────
// Boundary at x = 0: Jay's garden x < 0, Gerald's x > 0. House backs at z = 0, gardens run to the rear fence at z = 20.8.
const REAR = 20.8, SIDE = 8;
const world = {};
{
  const R = rng(21);
  const flat = (w, d, color, x, z, y = 0.005, rough = 0.95) => {
    const m = mesh(scene, new THREE.PlaneGeometry(w, d), std(color, rough), [x, y, z], [-PI / 2, 0, 0]);
    m.castShadow = false; return m;
  };
  // wider neighbourhood ground
  flat(400, 400, 0x5f8f3e, 0, 0, -0.01);
  // Gerald's immaculate striped lawn (stripes run along z, alternate across x)
  for (let i = 0; i < 9; i++) {
    const x0 = 0.0 + i * (SIDE / 9);
    flat(SIDE / 9 + 0.001, REAR - 3.0, i % 2 ? 0x6fae44 : 0x5c9a36, x0 + SIDE / 18, 3.0 + (REAR - 3.0) / 2, 0.006, 0.9);
  }
  // Jay's scruffy lawn (patchy) with clover and dry bits
  flat(SIDE, REAR - 3.0, 0x6a9440, -SIDE / 2, 3.0 + (REAR - 3.0) / 2, 0.006);
  for (let i = 0; i < 40; i++) {
    const p = mesh(scene, new THREE.CircleGeometry(0.3 + R() * 0.7, 10), std(R() < 0.5 ? 0x8a9a4a : 0x557f33, 1), [-0.6 - R() * 7, 0.008 + i * 0.0001, 3.5 + R() * 16.8], [-PI / 2, 0, 0]);
    p.castShadow = false;
  }
  // patios (grey slabs with joints)
  for (const sx of [-1, 1]) {
    flat(SIDE, 3.0, 0xb9b4a8, sx * SIDE / 2, 1.5, 0.012, 0.85);
    for (let k = 1; k < 13; k++) flat(0.02, 3.0, 0x8f8a80, sx * k * 0.6, 1.5, 0.014);
    for (let k = 1; k < 5; k++) flat(SIDE, 0.02, 0x8f8a80, sx * SIDE / 2, k * 0.6, 0.014);
  }
  // house backs: Jay's red-brown brick, Gerald's cream render
  const house = (x, color, brick) => {
    const g = new THREE.Group(); g.position.set(x, 0, 0); scene.add(g);
    const wallM = std(color, 0.9);
    mesh(g, boxG(SIDE, 6.0, 8), wallM, [0, 3.0, -4.0]);
    const roofM = std(0x4a4440, 0.85);
    const roof = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.6, SIDE + 0.3, 3, 1), roofM);
    roof.rotation.set(0, 0, PI / 2); roof.rotation.order = 'ZXY'; roof.position.set(0, 6.0 + 1.25, -4.0); roof.scale.set(0.55, 1, 0.98); roof.castShadow = true; g.add(roof);
    if (brick) for (let r = 0; r < 26; r++) { const m = mesh(g, boxG(SIDE, 0.012, 0.01), std(0x6e3a2c, 1), [0, 0.2 + r * 0.23, 0.002]); m.castShadow = false; }
    const glass = std(0x24364a, 0.15, 0.3), frame = std(0xf4f4f0, 0.5);
    const win = (wx, wy, w, h) => { mesh(g, boxG(w + 0.12, h + 0.12, 0.06), frame, [wx, wy, 0.02]); mesh(g, boxG(w, h, 0.07), glass, [wx, wy, 0.03]); mesh(g, boxG(0.05, h, 0.08), frame, [wx, wy, 0.035]); };
    return { g, win, frame };
  };
  const hj = house(-SIDE / 2, 0x8a4b3a, true), hg = house(SIDE / 2, 0xefe6d2, false);
  hj.win(-2.0, 1.4, 1.2, 1.1); hj.win(2.2, 4.3, 1.2, 1.1); hj.win(-2.0, 4.3, 1.2, 1.1);
  mesh(hj.g, boxG(0.95, 2.05, 0.08), std(0x2d5a3a, 0.6), [0.6 + 0.4, 1.03, 0.04]); // Jay's back door (green)
  hg.win(2.4, 4.3, 1.3, 1.1); hg.win(-1.5, 4.3, 1.3, 1.1); hg.win(2.6, 1.4, 1.1, 1.1);
  // fences: lap panels (boxes with horizontal grooves)
  const fenceM = std(0x8a5a36, 0.9), grooveM = std(0x6a4226, 1);
  const fence = (x0, z0, x1, z1, h) => {
    const len = Math.hypot(x1 - x0, z1 - z0), ang = Math.atan2(x1 - x0, z1 - z0);
    const g = new THREE.Group(); g.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2); g.rotation.y = ang; scene.add(g);
    mesh(g, boxG(0.04, h, len), fenceM, [0, h / 2, 0]);
    for (let y = 0.15; y < h; y += 0.15) { const m = mesh(g, boxG(0.05, 0.012, len), grooveM, [0, y, 0]); m.castShadow = false; }
    for (let z = -len / 2; z <= len / 2 + 0.01; z += 1.8) mesh(g, boxG(0.1, h + 0.08, 0.1), grooveM, [0, (h + 0.08) / 2, z]);
    return g;
  };
  fence(0, 0, 0, 6.0, 1.2);                       // the low fence between the patios
  fence(-SIDE, 0, -SIDE, REAR, 1.8); fence(SIDE, 0, SIDE, REAR, 1.8);
  fence(-SIDE, REAR, -0.62, REAR, 1.8); fence(0.62, REAR, SIDE, REAR, 1.8);
  // the white rear gate
  {
    const gm = std(0xf6f6f2, 0.55);
    const g = new THREE.Group(); g.position.set(0, 0, REAR); scene.add(g);
    for (let i = 0; i < 9; i++) mesh(g, boxG(0.1, 1.5, 0.04), gm, [-0.5 + i * 0.125, 0.8, 0]);
    for (const y of [0.35, 1.25]) mesh(g, boxG(1.24, 0.1, 0.05), gm, [0, y, 0.01]);
    mesh(g, boxG(0.06, 1.1, 0.05), gm, [0, 0.8, 0.02], [0, 0, 0.72]);
    for (const x of [-0.66, 0.66]) mesh(g, boxG(0.12, 1.9, 0.12), gm, [x, 0.95, 0]);
  }
  // teak slatted table with the tools on it (Jay's side)
  {
    const teak = std(0x9a7650, 0.8);
    const g = new THREE.Group(); g.position.set(-2.5, 0, 5.0); scene.add(g); world.table = g;
    for (let i = 0; i < 7; i++) mesh(g, boxG(0.12, 0.035, 0.75), teak, [-0.42 + i * 0.14, 0.74, 0]);
    for (const [x, z] of [[-0.45, -0.3], [0.45, -0.3], [-0.45, 0.3], [0.45, 0.3]]) mesh(g, boxG(0.06, 0.72, 0.06), teak, [x, 0.36, z]);
  }
  // wheelie bin
  {
    const g = new THREE.Group(); g.position.set(-6.6, 0, 1.2); scene.add(g);
    mesh(g, boxG(0.58, 1.0, 0.72), std(0x2a2d30, 0.6), [0, 0.5, 0]);
    mesh(g, boxG(0.62, 0.05, 0.78), std(0x2d6a3a, 0.6), [0, 1.02, 0]);
  }
  // Gerald's stone bird bath and rose bed
  {
    const stone = std(0xc9c3b6, 0.85);
    const g = new THREE.Group(); g.position.set(5.5, 0, 13); scene.add(g);
    mesh(g, new THREE.CylinderGeometry(0.11, 0.16, 0.8, 14), stone, [0, 0.4, 0]);
    mesh(g, new THREE.CylinderGeometry(0.42, 0.2, 0.14, 20), stone, [0, 0.86, 0]);
    const water = mesh(g, new THREE.CircleGeometry(0.36, 20), std(0x8fb8d0, 0.05, 0.2), [0, 0.92, 0], [-PI / 2, 0, 0]); water.castShadow = false;
    const roseLeaf = std(0x2f5a24, 0.9);
    for (let z = 3.5; z < REAR - 0.5; z += 0.9) {
      mesh(scene, sphG(0.42, 10, 8), roseLeaf, [SIDE - 0.55, 0.38, z + R() * 0.3], [0, 0, 0], [1, 0.9, 1.1]);
      for (let k = 0; k < 4; k++) mesh(scene, sphG(0.07, 8, 6), std(R() < 0.5 ? 0xd2283c : 0xf08aa8, 0.6), [SIDE - 0.55 + (R() - 0.5) * 0.6, 0.55 + R() * 0.25, z + (R() - 0.5) * 0.7]);
    }
  }
  // background: rows of roofs beyond the fences, round trees, a TV aerial, a few distant hedges
  {
    const roofM = [std(0x5a4c44, 0.85), std(0x7a3e30, 0.85), std(0x4f4a48, 0.85)];
    const walls = [0xe8dcc4, 0x9a5a44, 0xd9cfbd, 0xb0705a];
    for (const [cx, cz, rot] of [[0, 34, 0], [-22, 12, PI / 2], [22, 12, PI / 2], [-22, -6, PI / 2], [22, -6, PI / 2]]) {
      for (let k = -2; k <= 2; k++) {
        const g = new THREE.Group(); g.rotation.y = rot;
        const off = k * 9;
        g.position.set(cx + (rot ? 0 : off), 0, cz + (rot ? off : 0)); scene.add(g);
        mesh(g, boxG(8.6, 6.0, 7), std(walls[(k + 5) % 4], 0.9), [0, 3, 0]);
        const roof = new THREE.Mesh(new THREE.CylinderGeometry(4.1, 4.1, 8.8, 3, 1), roofM[(k + 5) % 3]);
        roof.rotation.set(0, 0, PI / 2); roof.position.set(0, 7.1, 0); roof.scale.set(0.5, 1, 0.9); roof.castShadow = true; g.add(roof);
        mesh(g, boxG(0.5, 1.0, 0.6), std(0x7a3e30, 0.9), [2.4, 8.2, 0]);
      }
    }
    const aer = std(0x777777, 0.4, 0.8);
    mesh(scene, new THREE.CylinderGeometry(0.02, 0.02, 1.6, 6), aer, [-4, 9.0, -6]);
    for (let i = 0; i < 5; i++) mesh(scene, boxG(0.9 - i * 0.12, 0.015, 0.015), aer, [-4, 9.3 + i * 0.13, -6]);
    const treeM = [std(0x3f7a2c, 0.9), std(0x4e8a34, 0.9), std(0x2f6424, 0.9)], trunk = std(0x5a4028, 0.9);
    for (const [x, z, s] of [[-12, 26, 1.2], [6, 28, 1.5], [14, 25, 1.1], [-16, 18, 1.3], [17, 16, 1.0], [-3, 29, 1.0], [12, 3, 0.9], [-14, 2, 1.1]]) {
      mesh(scene, new THREE.CylinderGeometry(0.18 * s, 0.25 * s, 3 * s, 8), trunk, [x, 1.5 * s, z]);
      for (let k = 0; k < 4; k++) mesh(scene, sphG(1.6 * s, 12, 10), treeM[k % 3], [x + (R() - 0.5) * 2 * s, 3.6 * s + R() * 1.4 * s, z + (R() - 0.5) * 2 * s]);
    }
  }
}

// the conservatory on Gerald's house: glass box x 0.4–4.4, z 0–3.0, 2.6 m tall, white uPVC, brick plinth, roller blinds
const CONS = { x0: 0.4, x1: 4.4, z1: 3.0, h: 2.6 };
const conservatory = (() => {
  const g = new THREE.Group(); scene.add(g);
  const white = std(0xf7f7f4, 0.45), brick = std(0xf0ece2, 0.9);
  const glass = new THREE.MeshStandardMaterial({ color: 0xcfe6f2, roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.16, envMapIntensity: 1.4, depthWrite: false });
  const { x0, x1, z1, h } = CONS, w = x1 - x0, cx = (x0 + x1) / 2;
  // plinth (front + side)
  mesh(g, boxG(w, 0.5, 0.2), brick, [cx, 0.25, z1 - 0.1]);
  mesh(g, boxG(0.2, 0.5, z1), brick, [x1 - 0.1, 0.25, z1 / 2]);
  mesh(g, boxG(0.2, 0.5, z1), brick, [x0 + 0.1, 0.25, z1 / 2]);
  // glass panes
  const pane = (wd, ht, pos, rot) => { const m = mesh(g, new THREE.PlaneGeometry(wd, ht), glass, pos, rot); m.castShadow = false; m.receiveShadow = false; m.renderOrder = 2; return m; };
  pane(w, h - 0.5, [cx, 0.5 + (h - 0.5) / 2, z1], [0, 0, 0]);
  pane(z1, h - 0.5, [x1, 0.5 + (h - 0.5) / 2, z1 / 2], [0, PI / 2, 0]);
  pane(z1, h - 0.5, [x0, 0.5 + (h - 0.5) / 2, z1 / 2], [0, PI / 2, 0]);
  // pitched glass roof rising to the house wall
  const roofLen = Math.hypot(z1, 0.7);
  pane(w, roofLen, [cx, h + 0.35, z1 / 2], [-PI / 2 + Math.atan2(0.7, z1), 0, 0]);
  // white frame: mullions, transoms, ridge
  for (let i = 0; i <= 4; i++) mesh(g, boxG(0.07, h - 0.5, 0.08), white, [x0 + i * w / 4, 0.5 + (h - 0.5) / 2, z1]);
  for (const y of [0.52, h]) mesh(g, boxG(w + 0.08, 0.08, 0.1), white, [cx, y, z1]);
  for (const x of [x0, x1]) { mesh(g, boxG(0.08, h - 0.5, 0.08), white, [x, 0.5 + (h - 0.5) / 2, 0.05]); mesh(g, boxG(0.1, 0.08, z1), white, [x, h, z1 / 2]); mesh(g, boxG(0.08, h - 0.5, 0.08), white, [x, 0.5 + (h - 0.5) / 2, z1 / 2]); }
  for (let i = 1; i < 4; i++) mesh(g, boxG(0.05, 0.05, roofLen), white, [x0 + i * w / 4, h + 0.35, z1 / 2], [-Math.atan2(0.7, z1), 0, 0]);
  mesh(g, boxG(w + 0.1, 0.1, 0.12), white, [cx, h + 0.7, 0.06]);
  // interior: terracotta tiles, wicker chair, a pot plant
  const tiles = mesh(g, new THREE.PlaneGeometry(w - 0.4, z1 - 0.2), std(0xb5623e, 0.7), [cx, 0.02, z1 / 2], [-PI / 2, 0, 0]); tiles.castShadow = false;
  for (let i = 1; i < 10; i++) { const l = mesh(g, new THREE.PlaneGeometry(0.012, z1 - 0.2), std(0x8a4a30, 0.9), [x0 + 0.2 + i * (w - 0.4) / 10, 0.022, z1 / 2], [-PI / 2, 0, 0]); l.castShadow = false; }
  const wick = std(0xc8a46a, 0.85);
  const chair = new THREE.Group(); chair.position.set(3.4, 0, 1.6); chair.rotation.y = -0.6; g.add(chair);
  mesh(chair, new THREE.CylinderGeometry(0.36, 0.3, 0.42, 16), wick, [0, 0.21, 0]);
  mesh(chair, new THREE.CylinderGeometry(0.4, 0.38, 0.6, 16, 1, true, PI * 0.6, PI * 1.4), new THREE.MeshStandardMaterial({ color: 0xc8a46a, roughness: 0.85, side: THREE.DoubleSide }), [0, 0.7, 0]);
  mesh(chair, new THREE.CylinderGeometry(0.33, 0.33, 0.08, 16), std(0x6b8fb0, 0.8), [0, 0.45, 0]);
  mesh(g, new THREE.CylinderGeometry(0.16, 0.12, 0.3, 12), std(0xb5623e, 0.7), [0.75, 0.15, 0.5]);
  mesh(g, sphG(0.28, 10, 8), std(0x3f7a2c, 0.9), [0.75, 0.5, 0.5]);
  // roller blinds: one white plane per bay just inside the garden glass, scaled on y from its top
  const blinds = [];
  const blindM = new THREE.MeshStandardMaterial({ color: 0xf8f6ef, roughness: 0.9, side: THREE.DoubleSide });
  for (let i = 0; i < 4; i++) {
    const piv = new THREE.Group(); piv.position.set(x0 + (i + 0.5) * w / 4, h - 0.04, z1 - 0.05); g.add(piv);
    const m = mesh(piv, new THREE.PlaneGeometry(w / 4 - 0.08, h - 0.58), blindM, [0, -(h - 0.58) / 2, 0]);
    mesh(piv, new THREE.CylinderGeometry(0.035, 0.035, w / 4 - 0.06, 10), blindM, [0, 0, 0], [0, 0, PI / 2]);
    blinds.push(piv);
  }
  return { g, blinds };
})();
// ───────────────────────────── people ─────────────────────────────
function makePerson(o) {
  const root = new THREE.Group();
  const r = { root };
  const fabric = (c, r) => new THREE.MeshPhysicalMaterial({ color: c, roughness: r, sheen: 0.6, sheenRoughness: 0.6, sheenColor: new THREE.Color(c).lerp(new THREE.Color(0xffffff), 0.4) });
  const skin = new THREE.MeshPhysicalMaterial({ color: o.skin, roughness: 0.52, sheen: 0.25, sheenColor: new THREE.Color(0xffb69a) });
  const top = fabric(o.top, 0.8), bottom = fabric(o.bottom, 0.85), shoe = std(o.shoe, 0.35, 0.1);
  r.skinMat = skin;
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
    mesh(spine, sphG(0.13), skin, [0, tH + 0.05, -0.02], [0, 0, 0], [1.9, 0.75, 1]);
    for (const s of [-1, 1]) mesh(spine, sphG(0.12), top, [s * 0.13, tH - 0.13, 0.14], [0, 0, 0], [1.2, 0.85, 0.6]);
  }
  // neck + head
  const neck = mesh(spine, new THREE.CylinderGeometry(0.055 + 0.04 * M, 0.06 + 0.05 * M, 0.12, 10), skin, [0, tH + 0.06, 0]);
  neck.castShadow = true;
  const head = new THREE.Group(); head.position.set(0, tH + 0.12, 0); spine.add(head); r.head = head;
  const hR = 0.12;
  mesh(head, sphG(hR, 24, 18), skin, [0, hR, 0], [0, 0, 0], [1, 1.08, 1.02]);
  mesh(head, sphG(0.022), skin, [0, hR - 0.005, hR + 0.005]); // nose
  for (const s of [-1, 1]) mesh(head, sphG(0.025), skin, [s * hR, hR, 0], [0, 0, 0], [0.5, 1, 0.8]); // ears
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
    brow.userData.side = s; r.brows.push(brow);
    if (o.lashes) for (const k of [-1, 0, 1]) mesh(eye, boxG(0.004, 0.02, 0.004), black, [k * 0.012, 0.03, 0.012], [0, 0, -k * 0.4]);
  }
  if (o.lids) {
    // heavy upper lids (half-lidded look); r.lids[i].scale.y opens/closes them
    r.lids = [-1, 1].map((s) => { const g = new THREE.Group(); g.position.set(s * 0.045, hR + 0.025, hR - 0.02); head.add(g);
      mesh(g, new THREE.SphereGeometry(0.029, 14, 8, 0, 2 * PI, 0, PI / 2), skin, [0, 0, 0], [-0.55, 0, 0]); return g; });
  }
  r.mouth = mesh(head, boxG(0.06, 0.014, 0.014), std(o.lips || 0x7a2a2a, 0.4), [0, hR - 0.05, hR - 0.005]);
  // hair
  if (o.hairStyle === 'big') {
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
  'lLX', 'lLZ', 'kL', 'fL', 'lRX', 'lRZ', 'kR', 'fR', 'hipDrop', 'brow', 'mouth', 'eyeS'];
const P0 = () => Object.fromEntries(J.map((k) => [k, 0]));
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
  for (const b of r.brows) b.rotation.z = b.userData.side * p.brow * 0.45;
  r.mouth.scale.set(1 - 0.3 * p.mouth, 1 + 4 * p.mouth, 1);
  for (const e of r.eyes) e.scale.setScalar(1 + p.eyeS);
}
function placeRoot(r, x, y, z, yaw) { r.root.position.set(x, y, z); r.root.rotation.set(0, yaw, 0); }
const FACE_PX = PI / 2, FACE_NX = 3 * PI / 2, FACE_NZ = PI;
const toWorld = (cp, lx, lz) => [cp.x + lx * Math.cos(cp.yaw) + lz * Math.sin(cp.yaw), cp.z - lx * Math.sin(cp.yaw) + lz * Math.cos(cp.yaw)];
// ───────────────────────────── the hedge: 0.2 m voxels with a per-voxel cut time ─────────────────────────────
const VS = 0.2, H8 = 2.44; // voxel size, eight feet
const PETROL_ON = 21.9, FRONT_OUT = 24.0, FRONT_BACK = 24.2, FRONT_HOME = 25.6, ENGINE_OFF = 26.0;
// the shaft centreline: straight from the balls up to z 11, then bending gently toward Gerald's side (x +0.6 at the tip)
const shaftX = (z) => 0.6 * smooth((11.0 - z) / 5.0);
function keepTop(x, z) {
  // height of THE SHAPE at (x, z); 0 = cut to the ground
  let top = 0;
  for (const cx of [-1.45, 1.45]) { // balls
    const d = Math.hypot(x - cx, z - 19.2);
    if (d < 1.35) top = Math.max(top, 0.5 + 1.7 * Math.sqrt(1 - (d / 1.35) ** 2));
  }
  if (z > 8.4 && z < 18.75) { // shaft
    const d = Math.abs(x - shaftX(z));
    if (d < 0.75) top = Math.max(top, Math.max(1.7, H8 * Math.sqrt(1 - (d / 0.75) ** 2)));
  }
  { // head: a fat ellipsoid plus a flared rim where it meets the shaft
    const cx = shaftX(7.25), q = ((x - cx) / 0.98) ** 2 + ((z - 7.25) / 1.2) ** 2;
    if (q < 1) top = Math.max(top, 1.15 + 1.29 * Math.sqrt(1 - q));
    const rx = shaftX(8.45);
    if (Math.abs(z - 8.45) < 0.15 && Math.abs(x - rx) < 1.0) top = Math.max(top, 1.75);
  }
  return Math.min(top, H8);
}
const hedge = (() => {
  const R = rng(77);
  const hash = (a, b, c) => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - Math.floor(s); };
  const lump = (x, z) => 0.18 * Math.sin(x * 2.1 + z * 0.9) + 0.14 * Math.sin(z * 1.7 - x * 1.3) + 0.08 * Math.sin(z * 4.3 + x * 3.1);
  const halfW = (z) => 1.6 + 1.4 * smooth((z - 17.1) / 1.4);
  const outerTop = (x, z) => { const hw = halfW(z), e = Math.abs(x) / hw; return 3.2 + lump(x, z) - 0.55 * Math.max(0, e - 0.7) / 0.3; };
  const V = [];
  for (let z = 6.0 + VS / 2; z < 20.6; z += VS) {
    const hw = halfW(z);
    for (let x = -hw + VS / 2; x < hw; x += VS) {
      const top = outerTop(x, z), kt = keepTop(x, z);
      for (let y = VS / 2; y < top; y += VS) {
        const keep = y < kt;
        // depth below the original skin: outer voxels are dark old growth, inner voxels show as fresh light-green cut faces
        const depth = Math.min(top - y, hw - Math.abs(x), z - 6.0, 20.6 - z);
        V.push({ x, y, z, keep, depth });
      }
    }
  }
  // cut schedule
  for (const v of V) {
    const h = hash(v.x, v.y, v.z);
    if (v.keep) { v.tc = Infinity; continue; }
    if (v.x < -1.1 && v.z < 6.9 && v.y > 1.2 && v.y < 2.3 && h < 0.6) v.tc = 2.4 + (v.z - 6.0) * 2.4 + h * 0.5; // shears: a nibble on Jay's face
    else if (v.x < -0.5 && v.z < 7.5 && v.y > 0.9) v.tc = 13.55 + (v.y - 0.9) * 0.55 + (v.z - 6.0) * 0.4 + h * 0.25; // trimmer
    else if (h < 0.55 || v.y > H8) v.tc = PETROL_ON + 0.05 + (v.z - 6.0) / ((20.6 - 6.0) / (FRONT_OUT - PETROL_ON)) + h * 0.25; // petrol, outward
    else v.tc = FRONT_BACK + (20.6 - v.z) / ((20.6 - 6.0) / (FRONT_HOME - FRONT_BACK)) + h * 0.2; // petrol, back home
  }
  const N = V.length;
  const geo = new THREE.BoxGeometry(VS * 1.08, VS * 1.08, VS * 1.08);
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0 });
  const im = new THREE.InstancedMesh(geo, mat, N);
  im.castShadow = true; im.receiveShadow = true;
  const old = [new THREE.Color(0x2f5d1e), new THREE.Color(0x3a6a22), new THREE.Color(0x4f8a2b), new THREE.Color(0x355f20)];
  const fresh = [new THREE.Color(0x6aa83a), new THREE.Color(0x7ab842), new THREE.Color(0x5f9a34)];
  const c = new THREE.Color(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  V.forEach((v, i) => {
    const h = hash(v.z, v.x, v.y);
    if (v.depth < 0.45) c.copy(old[Math.floor(h * 4)]); else c.copy(fresh[Math.floor(h * 3)]);
    c.offsetHSL(0, 0, (h - 0.5) * 0.06);
    if (v.y > 2.9 && v.depth < 0.25) c.lerp(new THREE.Color(0x6aa83a), 0.5); // new growth on top
    im.setColorAt(i, c);
    v.jx = (hash(v.x + 1, v.y, v.z) - 0.5) * 0.04; v.jy = (hash(v.x, v.y + 1, v.z) - 0.5) * 0.04; v.jz = (hash(v.x, v.y, v.z + 1) - 0.5) * 0.04;
    v.rot = (h - 0.5) * 0.5;
  });
  im.instanceColor.needsUpdate = true;
  scene.add(im);
  let lastT = -1;
  function update(t) {
    if (t === lastT) return; lastT = t;
    V.forEach((v, i) => {
      const s = t < v.tc ? 1 : Math.max(0, 1 - (t - v.tc) / 0.07);
      e.set(v.rot, v.rot * 1.7, -v.rot); q.setFromEuler(e);
      m4.compose(new THREE.Vector3(v.x + v.jx, v.y + v.jy, v.z + v.jz), q, new THREE.Vector3(s, s, s));
      im.setMatrixAt(i, m4);
    });
    im.instanceMatrix.needsUpdate = true;
  }
  return { V, im, update, outerTop, halfW };
})();

// ───────────── leaves: every cut voxel throws a leaf; they tumble, flutter and settle ─────────────
const leaves = (() => {
  const R = rng(88);
  const src = hedge.V.filter((v) => v.tc < 1e9);
  const L = [];
  for (const v of src) {
    const n = v.tc > PETROL_ON ? 1 : 2;
    for (let k = 0; k < n; k++) {
      const petrol = v.tc > PETROL_ON;
      const side = v.x < 0 ? -1 : 1;
      // spray away from the blade: out to the sides and up; the trimmer and shears spray toward Jay (-x)
      const sp = petrol ? 2.0 + R() * 4.5 : 0.8 + R() * 1.6;
      const ang = (R() - 0.5) * 1.6;
      const dirx = petrol ? side : -1;
      L.push({ t0: v.tc, x: v.x, y: v.y, z: v.z, vx: dirx * sp * Math.cos(ang), vz: sp * Math.sin(ang) * 0.8 + (petrol ? (v.tc < FRONT_BACK ? 1.2 : -1.2) : 0),
        vy: (petrol ? 1.5 + R() * 3.5 : 0.4 + R()), ph: R() * 6.28, sz: 0.06 + R() * 0.06, fall: 0.7 + R() * 0.5, col: R() });
    }
  }
  const N = L.length;
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(N * 3), size = new Float32Array(N), col = new Float32Array(N * 3), rot = new Float32Array(N);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('size', new THREE.BufferAttribute(size, 1));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('rot', new THREE.BufferAttribute(rot, 1));
  const cA = new THREE.Color(0x3f7a26), cB = new THREE.Color(0x8cbf3e), cC = new THREE.Color(0xa7b04a);
  L.forEach((l, i) => { const c = l.col < 0.6 ? cA.clone().lerp(cB, l.col / 0.6) : cB.clone().lerp(cC, (l.col - 0.6) / 0.4); col.set([c.r, c.g, c.b], i * 3); });
  const mat = new THREE.ShaderMaterial({
    uniforms: { scale: { value: 400 } },
    vertexShader: `attribute float size; attribute vec3 color; attribute float rot; uniform float scale; varying vec3 vC; varying float vR;
      void main(){ vC = color; vR = rot; vec4 mv = modelViewMatrix * vec4(position, 1.); gl_PointSize = min(size * scale / -mv.z, scale * 0.05); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec3 vC; varying float vR;
      void main(){ vec2 q = gl_PointCoord - 0.5; float c = cos(vR), s = sin(vR); q = vec2(c*q.x - s*q.y, s*q.x + c*q.y);
        if ((q.x*q.x)/0.06 + (q.y*q.y)/0.22 > 1.0) discard; gl_FragColor = vec4(vC * (0.85 + 0.3 * (q.y + 0.5)), 1.); }`,
  });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; scene.add(pts);
  const K = 2.2;
  function at(l, a, out) {
    const d = (1 - Math.exp(-K * a)) / K;
    let x = l.x + l.vx * d + 0.12 * Math.sin(a * 3.2 + l.ph) * Math.min(1, a);
    let z = l.z + l.vz * d + 0.12 * Math.cos(a * 2.7 + l.ph) * Math.min(1, a);
    let y = l.y + l.vy * d - l.fall * (a - d) - 0.35 * a * a * Math.exp(-a);
    if (y < 0.012) y = 0.012;
    out[0] = x; out[1] = y; out[2] = z;
    return y <= 0.012;
  }
  const tmp = [0, 0, 0];
  function update(t) {
    for (let i = 0; i < N; i++) {
      const l = L[i], a = t - l.t0;
      if (a < 0) { size[i] = 0; pos[i * 3 + 1] = -5; continue; }
      const rest = at(l, a, tmp);
      pos.set(tmp, i * 3);
      size[i] = l.sz;
      rot[i] = rest ? l.ph : l.ph + a * 5;
    }
    geo.attributes.position.needsUpdate = true; geo.attributes.size.needsUpdate = true; geo.attributes.rot.needsUpdate = true;
  }
  return { pts, mat, update, L };
})();

// big soft green-brown cloud puffs that ride the petrol cut front and make the storm opaque from the ground
const storm = (() => {
  const N = 260, R = rng(31);
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(N * 3), size = new Float32Array(N), alpha = new Float32Array(N);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('size', new THREE.BufferAttribute(size, 1));
  geo.setAttribute('alpha', new THREE.BufferAttribute(alpha, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { scale: { value: 400 } },
    vertexShader: `attribute float size; attribute float alpha; uniform float scale; varying float vA;
      void main(){ vA = alpha; vec4 mv = modelViewMatrix * vec4(position, 1.); gl_PointSize = size * scale / -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying float vA;
      void main(){ vec2 q = gl_PointCoord - 0.5; float r = length(q) * 2.; if (r > 1.) discard;
        float a = vA * pow(1. - r, 1.3); gl_FragColor = vec4(mix(vec3(0.33,0.47,0.18), vec3(0.55,0.62,0.3), 1. - r), a); }`,
  });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = 5; scene.add(pts);
  const P = [];
  for (let i = 0; i < N; i++) {
    const back = i % 2 === 1;
    const z = 6 + R() * 14.6;
    const tb = back ? FRONT_BACK + (20.6 - z) / (14.6 / (FRONT_HOME - FRONT_BACK)) : PETROL_ON + (z - 6) / (14.6 / (FRONT_OUT - PETROL_ON));
    P.push({ tb, x: (R() - 0.5) * 3.4, y: 0.6 + R() * 2.4, z, dx: (R() - 0.5) * 2.5, up: 0.4 + R() * 1.2, sz: 2.0 + R() * 2.4, life: 1.6 + R() * 1.6 });
  }
  function update(t) {
    for (let i = 0; i < N; i++) {
      const p = P[i], a = t - p.tb;
      if (a < 0 || a > p.life) { alpha[i] = 0; size[i] = 0; continue; }
      pos[i * 3] = p.x + p.dx * (1 - Math.exp(-1.5 * a)); pos[i * 3 + 1] = p.y + p.up * a; pos[i * 3 + 2] = p.z;
      alpha[i] = 0.5 * clamp(a / 0.15) * (1 - clamp((a - p.life * 0.5) / (p.life * 0.5)));
      size[i] = p.sz * (0.7 + 0.4 * a);
    }
    geo.attributes.position.needsUpdate = true; geo.attributes.size.needsUpdate = true; geo.attributes.alpha.needsUpdate = true;
  }
  return { pts, mat, update };
})();

// ───────────── cast ─────────────
const jay = makePerson({ skin: 0x9c6a48, top: 0xf4f4ef, bottom: 0x8d9096, shoe: 0xf4f4f4, hair: 0x15110e, cap: 0x161616, gloves: 0xf2c418,
  lids: true, stripes: true, baggy: 0.012, muffs: true, sleeves: true, chain: true, lips: 0x5a3028 });
const gerald = makePerson({ skin: 0xe8a08a, top: 0xd6a12c, cardigan: true, cardiganTrim: 0xc89220, longSleeves: true, bottom: 0xcbb994, shoe: 0x5a3a22,
  hair: 0xf2f0ea, hairStyle: 'swept', browColor: 0xf6f4ee, bushy: true, collar: 0xbcd4ea, cravat: 0x7a1f2e, lips: 0xa0504a });
const margaret = makePerson({ skin: 0xf0cfb8, top: 0xc3afd8, longSleeves: true, bottom: 0x9a9fb2, skirt: 0x9a9fb2, shinColor: 0xd9b89a, shoe: 0x2a2a2a,
  hair: 0xb9b8b4, hairStyle: 'bob', pearls: true, lips: 0xb5656a, scale: 0.9 });
scene.add(jay.root, gerald.root, margaret.root);
const GERALD_SKIN = new THREE.Color(0xe8a08a), GERALD_RED = new THREE.Color(0xe2685a), GERALD_PALE = new THREE.Color(0xf0d0c2);
const geraldBrowY = gerald.brows.map((b) => b.position.y);
// Jay's thumb (for the measure and the thumbs-up): sticks out along the hand's +z
const jayThumb = mesh(jay.hand.R, capG(0.016, 0.035), std(0xf2c418, 0.45), [0, 0.0, 0.045], [PI / 2, 0, 0]);

// ───────────── props: matrix helpers ─────────────
const _p = new THREE.Vector3(), _p2 = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _s = new THREE.Vector3();
const LM = (x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1));
function onParent(parent, local, out = new THREE.Matrix4()) { return out.multiplyMatrices(parent.matrixWorld, local); }
function lerpM(a, b, u, out = new THREE.Matrix4()) {
  a.decompose(_p, _q, _s); b.decompose(_p2, _q2, _s);
  _p.lerp(_p2, u); _q.slerp(_q2, u); return out.compose(_p, _q, _s.set(1, 1, 1));
}
function setM(obj, m) { obj.matrixAutoUpdate = false; obj.matrix.copy(m); }
// a world matrix at a point with a yaw then local euler
const WM = (x, y, z, yaw, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().multiplyMatrices(LM(x, y, z, 0, yaw, 0), LM(0, 0, 0, rx, ry, rz));

// ───────────── tools (grip at the origin, the working end along -y) ─────────────
const steel = std(0xc9ccd2, 0.25, 0.9), blackP = std(0x151515, 0.6), woodH = std(0x8a5a30, 0.6);
const shears = (() => {
  const g = new THREE.Group(); scene.add(g);
  for (const s of [-1, 1]) mesh(g, new THREE.CylinderGeometry(0.016, 0.018, 0.2, 8), woodH, [s * 0.03, 0.02, 0]);
  const blades = [-1, 1].map((s) => { const piv = new THREE.Group(); piv.position.set(0, -0.09, 0); g.add(piv);
    mesh(piv, boxG(0.03, 0.3, 0.006), steel, [0, -0.15, 0]); return piv; });
  return { g, blades };
})();
const trimmer = (() => {
  const g = new THREE.Group(); scene.add(g);
  const yel = std(0xf2c21a, 0.45);
  mesh(g, rboxG(0.1, 0.32, 0.12, 0.03), yel, [0, -0.08, 0]);
  mesh(g, new THREE.TorusGeometry(0.06, 0.014, 6, 14), blackP, [0, -0.28, 0.02], [0, PI / 2, 0]);
  mesh(g, boxG(0.05, 0.55, 0.012), steel, [0, -0.52, 0]);
  for (let i = 0; i < 10; i++) for (const s of [-1, 1]) mesh(g, boxG(0.02, 0.018, 0.01), steel, [s * 0.032, -0.28 - i * 0.052, 0]);
  return { g };
})();
// the orange cable: trimmer rear → sag → Jay's back door
const cable = (() => {
  const m = new THREE.Mesh(new THREE.BufferGeometry(), std(0xff6a1a, 0.5)); m.castShadow = true; scene.add(m);
  let last = '';
  function update(start) {
    const key = start.toArray().map((v) => v.toFixed(3)).join();
    if (key === last) return; last = key;
    const pts = [start.clone(), new THREE.Vector3(start.x - 0.15, Math.max(0.03, start.y * 0.35), start.z - 0.25), new THREE.Vector3(-2.9, 0.025, 4.2), new THREE.Vector3(-3.0, 0.025, 2.0), new THREE.Vector3(-3.0, 0.3, 0.05)];
    m.geometry.dispose();
    m.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.009, 6, false);
  }
  return { m, update };
})();
const cutter = (() => {
  const g = new THREE.Group(); scene.add(g);
  const red = std(0xc8201a, 0.4, 0.1);
  mesh(g, rboxG(0.16, 0.26, 0.2, 0.03), red, [0, -0.12, 0.06]);
  mesh(g, new THREE.CylinderGeometry(0.06, 0.06, 0.12, 12), blackP, [0, -0.1, 0.18], [PI / 2, 0, 0]);
  for (let i = 0; i < 4; i++) mesh(g, boxG(0.13, 0.008, 0.06), blackP, [0, -0.06 - i * 0.03, 0.2]);
  mesh(g, new THREE.TorusGeometry(0.085, 0.013, 6, 18), blackP, [0, -0.06, 0.13], [0, PI / 2, 0]);   // loop handle
  mesh(g, boxG(0.05, 0.02, 0.02), blackP, [0, -0.02, -0.06]);                                    // pull-cord T
  mesh(g, boxG(0.07, 0.78, 0.016), steel, [0, -0.64, 0]);
  for (let i = 0; i < 14; i++) for (const s of [-1, 1]) mesh(g, boxG(0.022, 0.02, 0.012), steel, [s * 0.044, -0.28 - i * 0.05, 0]);
  return { g, cord: new THREE.Vector3(0, -0.02, -0.06), engine: new THREE.Vector3(0, -0.12, 0.25) };
})();
const cord = mesh(scene, new THREE.CylinderGeometry(0.003, 0.003, 1, 4), blackP);
function placeLine(m, a, b) {
  const d = _p2.copy(b).sub(a), len = d.length();
  m.position.copy(a).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  m.scale.set(1, Math.max(0.001, len), 1);
}
// blue two-stroke smoke puffs
const PUFFS = [[20.05, 0.6], [20.18, 0.5], [20.3, 0.4], [20.92, 1], [21.0, 0.9], [21.15, 0.8], [21.35, 0.6], [21.6, 0.5]];
const puffs = PUFFS.map(() => { const m = new THREE.Mesh(sphG(0.1, 10, 8), new THREE.MeshStandardMaterial({ color: 0x8fa4c8, transparent: true, opacity: 0, depthWrite: false, roughness: 1 })); scene.add(m); return m; });

// Gerald's cup and saucer; Margaret's floral cup
function makeCup(floral, saucer) {
  const g = new THREE.Group(); scene.add(g);
  const china = std(0xfbfaf6, 0.2);
  if (saucer) mesh(g, new THREE.CylinderGeometry(0.075, 0.06, 0.012, 20), china, [0, 0, 0]);
  const cup = new THREE.Group(); cup.position.y = saucer ? 0.006 : 0; g.add(cup);
  mesh(cup, new THREE.CylinderGeometry(0.042, 0.03, 0.06, 18, 1, true), new THREE.MeshStandardMaterial({ color: 0xfbfaf6, roughness: 0.2, side: THREE.DoubleSide }), [0, 0.03, 0]);
  mesh(cup, new THREE.CylinderGeometry(0.03, 0.03, 0.004, 14), china, [0, 0.002, 0]);
  mesh(cup, new THREE.TorusGeometry(0.018, 0.005, 6, 12), china, [0.048, 0.032, 0]);
  if (floral) { const R = rng(12); for (let i = 0; i < 9; i++) { const a = R() * 2 * PI; mesh(cup, sphG(0.009, 6, 5), std(R() < 0.6 ? 0xe86a8a : 0x6aa05a, 0.5), [Math.cos(a) * 0.037, 0.015 + R() * 0.035, Math.sin(a) * 0.037], [0, 0, 0], [1, 1, 0.4]); } }
  const tea = mesh(cup, new THREE.CircleGeometry(0.038, 16), std(0x8a5428, 0.15), [0, 0.05, 0], [-PI / 2, 0, 0]); tea.castShadow = false;
  return { g, cup, tea };
}
const gCup = makeCup(false, true), mCup = makeCup(true, false);
const teaLeaf = mesh(scene, new THREE.PlaneGeometry(0.05, 0.028), new THREE.MeshStandardMaterial({ color: 0x5f9a34, roughness: 0.8, side: THREE.DoubleSide }));
// spilled tea droplets (hook + scene 12) and china shards
const drops = Array.from({ length: 10 }, () => mesh(scene, sphG(0.007, 6, 5), new THREE.MeshStandardMaterial({ color: 0xb8742c, emissive: 0x3a1c06, roughness: 0.1 })));
const shards = Array.from({ length: 9 }, (_, i) => mesh(scene, boxG(0.03 + (i % 3) * 0.012, 0.006, 0.022), std(0xfbfaf6, 0.25)));

// leaves stuck on Gerald + a twig in his hair
const geraldLeaves = (() => {
  const R = rng(66), out = [];
  const lm = [new THREE.MeshStandardMaterial({ color: 0x4f8a2b, roughness: 0.8, side: THREE.DoubleSide }), new THREE.MeshStandardMaterial({ color: 0x7ab842, roughness: 0.8, side: THREE.DoubleSide })];
  for (let i = 0; i < 18; i++) {
    const onHead = i < 7;
    const parent = onHead ? gerald.head : gerald.spine;
    const a = R() * 2 * PI;
    const p = onHead ? [Math.sin(a) * 0.12, 0.2 + R() * 0.05, Math.cos(a) * 0.1 - 0.02] : [(R() - 0.5) * 0.42, 0.38 + R() * 0.16, (R() < 0.5 ? 0.1 : -0.1) + (R() - 0.5) * 0.06];
    const m = mesh(parent, new THREE.PlaneGeometry(0.05, 0.028), lm[i % 2], p, [R() * 3, R() * 3, R() * 3]);
    m.userData.t = 23.6 + R() * 2.0; out.push(m);
  }
  const twig = mesh(gerald.head, new THREE.CylinderGeometry(0.004, 0.006, 0.16, 5), woodH, [0.04, 0.25, -0.03], [0.2, 0, -0.6]);
  twig.userData.t = 24.8; out.push(twig);
  return out;
})();

// sparrows on the bird bath
const sparrows = [[-0.3, 0.6], [0.28, 2.4]].map(([dx, yaw]) => {
  const g = new THREE.Group(); scene.add(g);
  const brown = std(0x8a6a48, 0.8);
  mesh(g, sphG(0.035, 10, 8), brown, [0, 0.03, 0], [0, 0, 0], [1, 0.9, 1.5]);
  mesh(g, sphG(0.022, 8, 6), std(0x6a4a30, 0.8), [0, 0.06, 0.04]);
  mesh(g, new THREE.ConeGeometry(0.006, 0.015, 5), std(0x333333, 0.5), [0, 0.06, 0.065], [PI / 2, 0, 0]);
  const wings = [-1, 1].map((s) => { const w = new THREE.Group(); w.position.set(s * 0.025, 0.04, 0); g.add(w); mesh(w, boxG(0.05, 0.004, 0.04), brown, [s * 0.025, 0, 0]); return w; });
  return { g, wings, dx, yaw };
});

// the Peeker over the far fence (garden beyond Jay's)
const peeker = (() => {
  const g = new THREE.Group(); g.position.set(-SIDE - 0.35, 0, 12.6); g.rotation.y = PI / 2; scene.add(g);
  const skin = std(0xf0c8b0, 0.6);
  mesh(g, sphG(0.13, 16, 12), skin, [0, 0, 0], [0, 0, 0], [1, 1.08, 1]);
  const straw = std(0xe8d090, 0.8);
  mesh(g, new THREE.CylinderGeometry(0.42, 0.42, 0.015, 28), straw, [0, 0.08, 0]);
  mesh(g, new THREE.CylinderGeometry(0.14, 0.15, 0.12, 20), straw, [0, 0.14, 0]);
  mesh(g, new THREE.CylinderGeometry(0.152, 0.152, 0.035, 20), std(0xf2c418, 0.5), [0, 0.1, 0]);
  const shades = new THREE.Group(); g.add(shades);
  for (const s of [-1, 1]) mesh(shades, new THREE.CylinderGeometry(0.04, 0.04, 0.01, 16), std(0x111111, 0.1, 0.4), [s * 0.05, 0.025, 0.125], [PI / 2, 0, 0]);
  const mouth = mesh(g, boxG(0.05, 0.012, 0.01), std(0x7a2a2a, 0.4), [0, -0.06, 0.125]);
  const hands = [-1, 1].map((s) => mesh(g, sphG(0.045, 10, 8), skin, [s * 0.22, -0.13, 0.22], [0, 0, 0], [1, 0.8, 1.2]));
  return { g, shades, mouth, hands };
})();

// ───────────── timeline (story seconds) ─────────────
const JMARK = [-2.35, 6.3], JTAB = [-2.4, 5.85], JWAIT = [-2.6, 7.6], JEND = [-0.5, 4.3];
const GSTART = [2.2, 3.4], GLEAN = [0.45, 4.6], GRET = [4.5, 9.5], MPOS = [1.9, 2.2];
const SNIPS = [2.0, 2.6, 3.2, 3.8, 4.4, 5.0];
const TRIM_ON = 13.3, TRIM_OFF = 17.5, YANK1 = 20.0, YANK2 = 20.9;
const BLINDS = 36.1, DROP = 37.5;
const SMASH = 37.99; // hand at y 1.244 when she lets go: sqrt(2 * 1.19 / 9.8) = 0.49 s
const VOICE = [
  { name: 'gerald-disgrace', t: 5.3, d: 4.15, who: 'gerald' },
  { name: 'gerald-lower', t: 10.1, d: 2.48, who: 'gerald' },
  { name: 'gerald-deaf', t: 15.7, d: 1.59, who: 'gerald', gain: 1.25 },
  { name: 'jay-exactly', t: 33.0, d: 2.77, who: 'jay' },
  { name: 'gerald-goodgod', t: 38.75, d: 1.62, who: 'gerald', gain: 1.5 },
];
const talking = (who, t) => VOICE.some((v) => v.who === who && t >= v.t && t <= v.t + v.d);
const pulse = (t, at, w = 0.12) => Math.max(0, 1 - Math.abs(t - at) / w);
const lerp2 = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u)];
const frontOut = (t) => 6.0 + (t - PETROL_ON) * (14.6 / (FRONT_OUT - PETROL_ON));
const frontBack = (t) => 20.6 - (t - FRONT_BACK) * (14.6 / (FRONT_HOME - FRONT_BACK));
const yawTo = (a, b) => Math.atan2(b[0] - a[0], b[1] - a[1]);
// set a few joints toward targets by weight
function mix(p, w, o) { if (w <= 0) return p; for (const k in o) p[k] = lerp(p[k], o[k], w); return p; }

function jayState(t) {
  let pos = JMARK.slice(), yaw = FACE_PX, phase = null;
  let p = P.stand();
  p.headX = 0.04 * Math.sin(t * 5.2); // nodding along to a tune only he can hear
  // shears up (2.0 – 5.4), snipping
  const clip = 1 - sseg(t, 5.3, 5.8);
  const snipOpen = 1 - Math.max(...SNIPS.map((s) => pulse(t, s, 0.18)));
  if (t < 12.6) {
    mix(p, clip, { aLX: -1.05, aRX: -1.0, eLX: -0.95, eRX: -0.95, aLZ: -0.25, aRZ: 0.3 });
    p.aLZ += 0.08 * snipOpen * clip; p.aRZ -= 0.08 * snipOpen * clip;
    mix(p, 1 - clip, { aLX: -0.45, eLX: -0.9, aLZ: 0.05, aRX: -0.1, eRX: -0.25, aRZ: -0.1 });
    // looks at Gerald, then up at the hedge, then the thumb measure
    p.headY = 0.62 * sseg(t, 5.7, 6.1) * (1 - sseg(t, 7.5, 7.9));
    p.headX -= 0.42 * sseg(t, 7.6, 8.0) * (1 - sseg(t, 9.95, 10.3));
    const th = sseg(t, 8.85, 9.15) * (1 - sseg(t, 9.75, 10.0));
    mix(p, th, { aRX: -1.85, eRX: -0.05, aRZ: 0.12, aRY: 0, headZ: 0.16, eyeS: -0.35 });
    // small thoughtful nod
    p.headX += 0.12 * Math.sin(seg(t, 10.2, 10.9) * PI * 2) * (t > 10.2 && t < 10.9 ? 1 : 0);
  } else if (t < 13.7) {
    // turn to the table, swap shears for the trimmer, turn back
    const go = sseg(t, 12.6, 12.95), back = sseg(t, 13.35, 13.65);
    pos = lerp2(lerp2(JMARK, JTAB, go), JMARK, back);
    yaw = lerp(lerp(FACE_PX, PI, go), FACE_PX, back);
    if ((go > 0 && go < 1) || (back > 0 && back < 1)) { phase = (t - 12.6) * 12; const w = P.walk(phase, 0.25, 0.2); for (const k of ['lLX', 'lRX', 'kL', 'kR', 'hipDrop']) p[k] = w[k]; }
    const putL = Math.sin(seg(t, 12.8, 13.1) * PI), getR = sseg(t, 13.0, 13.15);
    mix(p, putL, { aLX: -0.85, eLX: -0.3, spineX: 0.3 });
    p.aLX = lerp(p.aLX, -0.1, 1 - putL); p.eLX = lerp(-0.3, -0.2, 1 - putL);
    mix(p, getR * (1 - sseg(t, 13.2, 13.45)), { aRX: -0.85, eRX: -0.3, spineX: 0.3 });
    mix(p, sseg(t, 13.2, 13.6), { aRX: -1.3, eRX: -0.7, aLX: -1.2, eLX: -0.8, aLZ: -0.3 });
  } else if (t < 18.0) {
    // trimming: arms up into the hedge, sweeping side to side; then off, and the long flat stare
    const on = 1 - sseg(t, TRIM_OFF, TRIM_OFF + 0.3);
    const sw = Math.sin((t - 13.7) * 3.1);
    mix(p, on, { aRX: -1.55 + 0.2 * sw, eRX: -0.55, aLX: -1.45 + 0.2 * sw, eLX: -0.7, aLZ: -0.35, aRZ: 0.05, spineY: 0.12 * sw });
    mix(p, 1 - on, { aRX: -0.55, eRX: -0.8, aLX: -0.1, eLX: -0.2 });
    p.headY = 0.62 * sseg(t, 17.6, 17.95);
    p.headX = 0.0;
  } else if (t < 21.9) {
    pos = lerp2(JMARK, JTAB, sseg(t, 18.0, 18.3));
    if (t < 18.3) { phase = (t - 18.0) * 12; const w = P.walk(phase, 0.22, 0.2); for (const k of ['lLX', 'lRX', 'kL', 'kR', 'hipDrop']) p[k] = w[k]; }
    p.headY = 0.62 * (1 - sseg(t, 18.15, 18.45));
    // trimmer down on the table (reach across, left)
    mix(p, Math.sin(seg(t, 18.3, 18.7) * PI), { aRX: -0.75, eRX: -0.3, aRZ: 0.55, spineX: 0.22, spineY: 0.3 });
    if (t < 18.5) mix(p, 1, { aRX: -0.55, eRX: -0.8 });
    // ear defenders: left hand reaches down to them, both hands put them on
    mix(p, Math.sin(seg(t, 18.7, 19.0) * PI), { aLX: -0.6, eLX: -0.3, aLZ: 0.35, spineX: 0.2 });
    const on = sseg(t, 18.95, 19.15) * (1 - sseg(t, 19.45, 19.7));
    mix(p, on, { aLX: -1.0, aLZ: 1.0, eLX: -2.0, aRX: -0.9, aRZ: -0.55, eRX: -2.3, headX: 0.05 });
    // lift the cutter (left hand), hold it in front
    mix(p, Math.sin(seg(t, 19.55, 19.85) * PI), { aLX: -0.65, eLX: -0.25, aLZ: 0.4, spineX: 0.22 });
    const hold = sseg(t, 19.75, 19.95);
    mix(p, hold, { aLX: -0.75, eLX: -0.75, aLZ: -0.05, aRX: -0.5, eRX: -0.9, aRZ: 0.25 });
    // yank, yank
    for (const y of [YANK1, YANK2]) {
      const pull = sseg(t, y - 0.03, y + 0.16) * (1 - sseg(t, y + 0.3, y + 0.6));
      mix(p, pull, { aRX: 0.35, aRZ: -0.55, eRX: -1.5, spineY: -0.4, spineX: 0.08 });
    }
    // roaring: both hands on it, blade up toward the hedge
    mix(p, sseg(t, 21.1, 21.6), { aLX: -0.8, eLX: -0.6, aRX: -0.75, eRX: -0.75, aRZ: 0.3, aLZ: -0.1 });
  } else if (t < 26.0) {
    // the run: sidestepping along his side of the hedge with the front, out and back
    let z;
    if (t < FRONT_OUT) z = Math.min(20.0, frontOut(t) + 0.3);
    else if (t < FRONT_BACK) z = 20.0;
    else if (t < FRONT_HOME) z = Math.max(JMARK[1], frontBack(t) - 0.3);
    else z = JMARK[1];
    const x = -(hedge.halfW(z) + 0.75);
    pos = [Math.min(JMARK[0], x), z];
    yaw = FACE_PX;
    phase = t * 14;
    const w = P.walk(phase, 0.45, 0.1); for (const k of ['lLX', 'lRX', 'kL', 'kR', 'hipDrop']) p[k] = w[k];
    p.lLZ = 0.25 * Math.sin(phase); p.lRZ = 0.25 * Math.sin(phase);
    mix(p, 1, { aLX: -1.15, eLX: -0.55, aRX: -1.05, eRX: -0.7, aRZ: 0.3, aLZ: -0.1, spineX: 0.1 });
    if (t > FRONT_HOME) { phase = null; mix(p, sseg(t, FRONT_HOME, 25.9), P.stand()); }
  } else {
    // waits on his side, then strolls to the low fence: thumbs-up
    const toW = sseg(t, 26.2, 27.1), toE = sseg(t, 32.3, 33.15);
    pos = lerp2(lerp2(JMARK, JWAIT, toW), JEND, toE);
    yaw = FACE_PX;
    if (toE > 0) yaw = lerp(FACE_PX, yawTo(JWAIT, JEND), sseg(t, 32.3, 32.5));
    if (toE >= 1 || t > 33.0) yaw = lerp(yawTo(JWAIT, JEND), yawTo(JEND, GRET) + 2 * PI * 0, sseg(t, 33.0, 33.35));
    if ((toW > 0 && toW < 1) || (toE > 0 && toE < 1)) { phase = (t - 26.2) * 10; const w = P.walk(phase, 0.4, 0.5); for (const k of ['lLX', 'lRX', 'kL', 'kR', 'hipDrop', 'aRX']) p[k] = w[k]; }
    mix(p, 1 - sseg(t, 33.0, 33.3), { aLX: 0.0, eLX: -0.2, aLZ: 0.12 });
    mix(p, Math.sin(seg(t, 33.1, 33.55) * PI), { aLX: -0.5, eLX: -0.2, aLZ: -0.25, spineX: 0.15 }); // leans the cutter on the fence
    const up = sseg(t, 33.25, 33.55);
    mix(p, up, { aRX: -1.25, eRX: -1.35, aRZ: 0.2, aRY: 0.3 });
    p.headY = 0;
  }
  // gum, lids, grin
  p.mouth = Math.max(p.mouth, 0.03 + 0.07 * Math.max(0, Math.sin(t * 8.5)));
  if (t > 20.95 && t < 26) p.mouth = 0.22;
  if (talking('jay', t)) p.mouth = 0.12 + 0.35 * Math.abs(Math.sin(t * 14));
  p.brow = t > 20.95 && t < 26 ? -0.3 : 0.1;
  return { x: pos[0], z: pos[1], yaw, pose: p, phase };
}

function geraldRed(t) {
  return 0.2 * sseg(t, 5.3, 9.4) + 0.35 * sseg(t, 10.1, 12.4) + 0.45 * sseg(t, 15.7, 17.0);
}
function geraldState(t) {
  let pos = GLEAN.slice(), yaw = FACE_NX, phase = null;
  const p = P.stand();
  let browLift = 0;
  const visible = t >= 4.85;
  // left hand: cup and saucer held at chest
  mix(p, 1, { aLX: -0.42, eLX: -1.4, aLZ: -0.08 });
  if (t < 5.6) {
    const u = sseg(t, 4.85, 5.6);
    pos = lerp2(GSTART, GLEAN, u);
    yaw = lerp(yawTo(GSTART, GLEAN), FACE_NX - 2 * PI, sseg(t, 5.3, 5.6));
    phase = (t - 4.85) * 10; const w = P.walk(phase, 0.32, 0.4); for (const k of ['lLX', 'lRX', 'kL', 'kR', 'hipDrop', 'aRX']) p[k] = w[k];
  } else if (t < 23.3) {
    // the lean: right forearm on the fence top
    const lean = sseg(t, 5.5, 5.9);
    mix(p, lean, { spineX: 0.2, aRX: -1.25, eRX: -0.7, aRZ: 0.12, headX: -0.08 });
    p.brow = 0.35;
    // "Lower!": finger jabs at the fence top
    const jab = sseg(t, 11.3, 11.5) * (1 - sseg(t, 12.3, 12.6));
    let hit = 0; for (const h of [11.6, 11.85, 12.1]) hit = Math.max(hit, pulse(t, h, 0.1));
    mix(p, jab, { aRX: -1.05 + 0.25 * hit, eRX: -0.35, spineX: 0.28 });
    p.brow = lerp(p.brow, 1, sseg(t, 10.0, 10.5));
    // DEAF: chest forward, head out
    const bel = sseg(t, 15.6, 15.85) * (1 - sseg(t, 17.4, 18.0));
    mix(p, bel, { spineX: 0.34, headX: -0.3, aRX: -0.9, eRX: -0.4, aRZ: 0.25 });
    // falters into confusion as the ear defenders go on; startled by the roar
    p.brow = lerp(p.brow, -0.3, sseg(t, 18.6, 19.4));
    p.headZ = 0.14 * sseg(t, 19.2, 19.6) * (1 - sseg(t, 20.8, 21.0));
    const st = sseg(t, 20.9, 21.05);
    mix(p, st, { spineX: -0.08, headX: 0.05, eyeS: 0.35 });
    if (t > 20.9) p.brow = lerp(p.brow, -0.8, st);
  } else {
    // retreat backwards onto the lawn, cup high, forearm over his head like a man in a hailstorm
    const u = sseg(t, 23.3, 25.0);
    pos = lerp2(GLEAN, GRET, u);
    yaw = FACE_NX;
    if (u > 0 && u < 1) { phase = -(t - 23.3) * 9; const w = P.walk(phase, 0.38, 0.1); for (const k of ['lLX', 'lRX', 'kL', 'kR', 'hipDrop']) p[k] = w[k]; }
    const shield = sseg(t, 23.3, 23.6) * (1 - sseg(t, 26.3, 27.0));
    mix(p, shield, { aLX: -2.55, eLX: -0.35, aLZ: 0.15, aRX: -2.3, eRX: -1.3, aRZ: -0.45, spineX: 0.12, headX: 0.15 });
    p.eyeS = -0.5 * shield;
    p.brow = lerp(-0.8, -1, sseg(t, 26.4, 27.2));
    // frozen; slowly looks up at the hedge; eyebrows climb
    p.headX = lerp(p.headX, -0.28, sseg(t, 26.6, 27.3));
    browLift = 0.012 * sseg(t, 26.6, 27.2) + 0.012 * sseg(t, 29.5, 31.5) + 0.01 * sseg(t, 38.0, 38.5);
    // turns his head to Jay for the thumbs-up
    p.headY = -0.55 * sseg(t, 33.0, 33.5) * (1 - sseg(t, 37.95, 38.25));
    p.headX = lerp(p.headX, -0.05, sseg(t, 33.0, 33.5));
    // the smash: flinch, turn toward the conservatory
    if (t > 37.94) { p.eyeS = -0.7 * pulse(t, 38.05, 0.12); p.headY = lerp(p.headY, -0.75, sseg(t, 38.0, 38.4)); p.headX = lerp(p.headX, -0.08, sseg(t, 38.0, 38.4)); }
    if (t > 38.0) p.eyeS = Math.max(p.eyeS, 0.25 * sseg(t, 38.3, 38.7));
  }
  if (talking('gerald', t)) {
    const big = t > 15 && t < 18 ? 1.4 : t > 38 ? 0.45 : 1;
    p.mouth = (0.12 + 0.36 * Math.abs(Math.sin(t * 13.5))) * big;
  } else if (t > 27.0 && t < 33.0) p.mouth = 0.18; // jaw hanging
  else if (t > 38.0) p.mouth = 0.1 + 0.03 * Math.sin(t * 40);
  return { x: pos[0], z: pos[1], yaw, pose: p, phase, visible, browLift };
}

function margaretState(t) {
  const p = P.stand();
  mix(p, 1, { aRX: -0.42, eRX: -1.5, aRZ: 0.12, aLX: -0.3, eLX: -1.1, aLZ: -0.15 }); // cup in the right hand, left hand under it
  const shock = sseg(t, 36.95, 37.25);
  mix(p, shock, { eyeS: 0.7, brow: -1, headX: -0.12, spineX: -0.05, aLX: -0.6, eLX: -1.9, aLZ: 0.1 });
  p.mouth = lerp(0.02, 0.95, shock);
  p.headX += 0.05 * sseg(t, 36.4, 36.8) * (1 - shock); // a pleased little nod at the morning
  return { x: MPOS[0], z: MPOS[1], yaw: 0, pose: p };
}

// ───────────── cameras ─────────────
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
function cameraAt(t, film) {
  let pos, look, fov = 42;
  if (film < HOOK) { // floor level in the conservatory, the cup tumbling toward the lens
    const u = film / HOOK;
    const a = HOOK_S0 + film * HOOK_RATE - DROP, cy = 1.27 - 4.9 * Math.max(0, a) ** 2;
    pos = V3(0.95, 0.12, 2.64); look = V3(1.76, lerp(cy, 0.6, 0.35), 2.56); fov = 24;
  } else if (t < 5.0) { // 1: medium on Jay; the tools on the table
    const u = seg(t, 2.0, 5.0);
    pos = V3(-1.05 - 0.12 * u, 1.38, 4.25 + 0.08 * u); look = V3(-2.45, 1.1, 5.9); fov = 46;
  } else if (t < 9.9) { // 2: over Jay's shoulder to Gerald
    pos = V3(-3.05, 1.78, 6.95); look = V3(-0.45, 1.3, 5.05); fov = 46;
  } else if (t < 12.6) { // 3: Gerald close
    const u = seg(t, 9.9, 12.6);
    pos = V3(-0.85 + 0.15 * u, 1.55, 4.75); look = V3(0.45, 1.5, 4.62); fov = 34;
  } else if (t < 15.4) { // 4: tight on the table and tool, tilt up into the hedge
    const u = sseg(t, 13.15, 13.85);
    pos = V3(-1.6, 1.1, 4.35); look = V3(lerp(-2.45, -1.95, u), lerp(0.82, 1.55, u), lerp(5.1, 6.4, u)); fov = 40;
  } else if (t < 18.2) { // 5: low two-shot from Jay's side
    pos = V3(-1.45, 0.85, 3.0); look = V3(-0.95, 1.45, 5.45); fov = 48;
  } else if (t < 21.8) { // 6: Jay close
    const u = seg(t, 18.2, 21.8);
    pos = V3(-1.25 - 0.1 * u, 1.48, 5.05 + 0.05 * u); look = V3(-2.4, 1.42, 5.85); fov = 40;
  } else if (t < 23.2) { // 7: low fast track along the blade
    const j = jayState(t);
    pos = V3(j.x + 0.35, 0.85, j.z + 1.25); look = V3(j.x + 1.0, 1.25, j.z - 0.7); fov = 52;
  } else if (t < 26.0) { // 8: ground-level wide along the hedge from Gerald's lawn
    const u = seg(t, 23.2, 26.0);
    pos = V3(6.6, 0.5 + 0.1 * u, 5.4); look = V3(0, 2, 16); fov = 50;
  } else if (t < 27.3) { // 9: Gerald close, slow motion
    pos = V3(3.35, 1.55, 9.2); look = V3(4.5, 1.6, 9.5); fov = 36;
  } else if (t < 32.3) { // 10: the crane
    const u = sseg(t, 27.5, 31.2), lu = sseg(t, 27.3, 30.4);
    pos = V3(lerp(5.4, 9.0, u), lerp(1.72, 17.0, u), lerp(9.75, 13.0, u)); look = V3(lerp(4.5, 0.3, lu), lerp(1.62, 0, lu), lerp(9.5, 13.0, lu)); fov = lerp(40, 50, u);
  } else if (t < 35.9) { // 11: over Gerald's shoulder to Jay at the fence
    pos = V3(1.5, 1.72, 5.25); look = V3(-0.5, 1.4, 4.3); fov = 40;
  } else if (t < 38.6) { // 12: from the hedge's head at the conservatory
    pos = V3(1.85, 1.42, 4.95); look = V3(1.85, 1.2, 2.25); fov = 22;
  } else { // 13: Gerald close
    pos = V3(3.4, 1.55, 9.2); look = V3(4.5, 1.64, 9.5); fov = 32;
  }
  return { pos, look, fov };
}

// ───────────── frame update ─────────────
const scrub = document.getElementById('scrub'), timeEl = document.getElementById('time');
let stageW = 1280, stageH = 720;
const _hp = new THREE.Vector3(), _hp2 = new THREE.Vector3(), _mA = new THREE.Matrix4(), _mB = new THREE.Matrix4(), _mC = new THREE.Matrix4();
// rest spots on the table (world)
const TAB_Y = 0.76;
const M_SHEARS_TAB = WM(-2.75, TAB_Y + 0.02, 5.15, 0.4, 0, 0, PI / 2);
const M_TRIM_TAB = WM(-2.45, TAB_Y + 0.06, 4.85, 0, 0, 0, PI / 2);
const M_CUT_TAB = WM(-2.3, TAB_Y + 0.1, 5.12, 0, 0, 0, -PI / 2);
const M_CUT_FENCE = WM(-0.32, 0.98, 3.55, 0, 0, 0, PI - 0.25);
const HELD = LM(0, -0.02, 0.0, 0, 0, 0), CARRY = LM(0, -0.02, 0, PI / 2, 0, 0);
const M_MUFFS_HEAD = LM(0, 0.12, -0.005), M_MUFFS_NECK = LM(0, 0.6, -0.02, -PI / 2 - 0.2, 0, 0), M_MUFFS_CUT = LM(0, -0.02, 0.2, 0, 0, 0);

function placeProps(t) {
  jay.root.updateMatrixWorld(true); gerald.root.updateMatrixWorld(true); margaret.root.updateMatrixWorld(true);
  // shears: left hand until 12.95, then on the table
  const shHand = onParent(jay.hand.L, LM(0.03, -0.03, 0.02, 0.15, 0, 0), _mA);
  setM(shears.g, t < 12.85 ? shHand : lerpM(shHand, M_SHEARS_TAB, sseg(t, 12.85, 13.05), _mB));
  const open = t < 12.6 ? 0.28 * (1 - Math.max(...SNIPS.map((s) => pulse(t, s, 0.16)))) : 0.05;
  shears.blades[0].rotation.z = open; shears.blades[1].rotation.z = -open;
  // trimmer: table → right hand → table
  const trHand = onParent(jay.hand.R, HELD, _mA);
  let trM;
  if (t < 13.05) trM = M_TRIM_TAB;
  else if (t < 13.25) trM = lerpM(M_TRIM_TAB, trHand, sseg(t, 13.05, 13.25), _mB);
  else if (t < 18.4) trM = trHand;
  else trM = lerpM(trHand, M_TRIM_TAB, sseg(t, 18.4, 18.62), _mB);
  setM(trimmer.g, trM);
  trimmer.g.updateMatrixWorld(true);
  cable.update(_hp.set(0, 0.06, 0).applyMatrix4(trimmer.g.matrix));
  // cutter: table → left hand → (carried) → leaned on the low fence
  const cutHand = onParent(jay.hand.L, HELD, _mA), cutCarry = onParent(jay.hand.L, CARRY, _mC);
  let cM;
  if (t < 19.62) cM = M_CUT_TAB;
  else if (t < 19.85) cM = lerpM(M_CUT_TAB, cutHand, sseg(t, 19.62, 19.85), _mB);
  else if (t < 26.0) cM = cutHand;
  else if (t < 33.0) cM = lerpM(cutHand, cutCarry, sseg(t, 26.0, 26.4), _mB);
  else cM = lerpM(cutCarry, M_CUT_FENCE, sseg(t, 33.15, 33.5), _mB);
  setM(cutter.g, cM);
  // ear defenders: on the cutter → on his head → round his neck
  const mCut = onParent(cutter.g, M_MUFFS_CUT, new THREE.Matrix4());
  const mHead = onParent(jay.head, M_MUFFS_HEAD, new THREE.Matrix4()), mNeck = onParent(jay.spine, M_MUFFS_NECK, new THREE.Matrix4());
  const mHandL = onParent(jay.hand.L, LM(0, -0.05, 0.05, 0, PI / 2, 0), new THREE.Matrix4());
  let muM;
  if (t < 18.8) muM = mCut;
  else if (t < 19.0) muM = lerpM(mCut, mHandL, sseg(t, 18.8, 19.0), _mB);
  else if (t < 19.4) muM = lerpM(mHandL, mHead, sseg(t, 19.05, 19.4), _mB);
  else if (t < 26.6) muM = mHead;
  else muM = mNeck;
  if (!jay.muffs.parent) scene.add(jay.muffs);
  setM(jay.muffs, muM);
  // pull cord stretched to the right hand during the yanks
  const yk = (t > YANK1 - 0.05 && t < YANK1 + 0.4) || (t > YANK2 - 0.05 && t < YANK2 + 0.4);
  cord.visible = yk;
  if (yk) { const a = cutter.cord.clone().applyMatrix4(cutter.g.matrix); jay.hand.R.getWorldPosition(_hp2); placeLine(cord, a, _hp2); }
  // exhaust puffs
  const eng = cutter.engine.clone().applyMatrix4(cutter.g.matrix);
  PUFFS.forEach(([t0, s], i) => {
    const a = t - t0, m = puffs[i];
    m.visible = a > 0 && a < 1.6;
    if (!m.visible) return;
    m.position.set(eng.x - 0.25 * a, eng.y + 0.35 * a, eng.z + 0.15 * a * Math.sin(i));
    m.scale.setScalar(s * (0.6 + 1.6 * a));
    m.material.opacity = 0.45 * (1 - a / 1.6);
  });
  // Gerald's cup and saucer: level, at his left hand
  gerald.hand.L.getWorldPosition(_hp);
  gCup.g.position.set(_hp.x, _hp.y + 0.045, _hp.z);
  const tremble = t > 38.0 ? 0.035 * Math.sin(t * 57) : t > 15.7 && t < 17.4 ? 0.05 * Math.sin(t * 43) : 0;
  gCup.g.rotation.set(tremble, gerald.root.rotation.y, tremble * 0.6);
  gCup.cup.position.x = t > 38.0 ? 0.003 * Math.sin(t * 71) : 0;
  gCup.g.visible = gerald.root.visible;
  // the leaf that lands in his tea
  {
    const tea = _hp2.set(0, 0.05, 0); gCup.cup.localToWorld(tea);
    gCup.g.updateMatrixWorld(true); gCup.cup.localToWorld(tea.set(0, 0.051, 0));
    const u = seg(t, 25.9, 26.9);
    teaLeaf.visible = t > 25.9;
    if (t < 26.9) {
      teaLeaf.position.set(tea.x + 0.25 * (1 - u) + 0.1 * Math.sin(u * 9), tea.y + 1.3 * (1 - u), tea.z + 0.1 * Math.cos(u * 7) * (1 - u));
      teaLeaf.rotation.set(-PI / 2 + 0.7 * Math.sin(u * 9), 0, 0.6 * Math.cos(u * 8));
    } else { teaLeaf.position.copy(tea); teaLeaf.position.y += 0.002; teaLeaf.rotation.set(-PI / 2, 0, 0.4); }
  }
  // Margaret's cup: in her right hand until DROP, then it falls and smashes
  margaret.hand.R.getWorldPosition(_hp);
  const y0 = _hp.y + 0.03;
  const a = t - DROP;
  if (a < 0) {
    mCup.g.visible = true; mCup.g.position.set(_hp.x, y0, _hp.z + 0.02); mCup.g.rotation.set(0, PI / 2, 0);
  } else {
    const yy = y0 - 4.9 * a * a;
    const hit = yy <= 0.05;
    mCup.g.visible = !hit;
    mCup.g.position.set(_hp.x + 0.05 * a, Math.max(0.05, yy), _hp.z + 0.02 + 0.12 * a);
    mCup.g.rotation.set(4.2 * a, PI / 2, 1.3 * a);
  }
  // tea spilling out as it tumbles
  drops.forEach((d, i) => {
    const e = DROP + 0.05 + i * 0.028 + 0.012 * Math.sin(i * 7.1), b = t - e;
    const sx = 0.05 * Math.sin(i * 3.7), sz = 0.05 * Math.cos(i * 5.3);
    d.visible = b > 0 && t < SMASH + 0.02;
    if (!d.visible) return;
    const ve = -9.8 * (e - DROP);
    d.position.set(_hp.x + 0.05 * (e - DROP) + 0.02 * Math.sin(i * 2.3) + sx * b * 4, Math.max(0.03, y0 - 4.9 * (e - DROP) ** 2 + 0.02 + ve * b - 4.9 * b * b), _hp.z + 0.02 + 0.12 * (e - DROP) + 0.04 + sz * b * 4);
    d.scale.set(1, 1.8 + 0.6 * Math.sin(i), 1);
  });
  shards.forEach((s, i) => {
    const b = t - SMASH, ang = i / shards.length * 2 * PI + 0.3;
    s.visible = b > 0;
    if (!s.visible) return;
    const r = 0.06 + 0.22 * (1 - Math.exp(-9 * b)) * (0.6 + (i % 3) * 0.3);
    s.position.set(_hp.x + Math.cos(ang) * r, 0.03 + Math.max(0, 0.08 * Math.sin(Math.min(1, b / 0.18) * PI)) * (i % 2), _hp.z + 0.1 + Math.sin(ang) * r);
    s.rotation.set(i, i * 1.7 + b * 3 * Math.exp(-6 * b), 0);
  });
}

export function renderAt(film) {
  film = clamp(film, 0, DURATION);
  const t = toStory(film);
  hedge.update(t); leaves.update(t); storm.update(t);

  const j = jayState(t);
  placeRoot(jay, j.x, 0, j.z, j.yaw); applyPose(jay, j.pose);
  jay.lids.forEach((l) => { l.scale.y = j.pose.eyeS < -0.2 ? 1.25 : 1; });
  jayThumb.visible = (t > 8.8 && t < 10.1) || t > 33.2;

  const g = geraldState(t);
  gerald.root.visible = g.visible;
  placeRoot(gerald, g.x, 0, g.z, g.yaw); applyPose(gerald, g.pose);
  gerald.brows.forEach((b, i) => { b.position.y = geraldBrowY[i] + g.browLift; });
  const red = geraldRed(t);
  gerald.skinMat.color.copy(GERALD_SKIN).lerp(GERALD_RED, red).lerp(GERALD_PALE, sseg(t, 38.0, 38.9));
  for (const l of geraldLeaves) l.visible = t > l.userData.t;

  const m = margaretState(t);
  placeRoot(margaret, m.x, 0, m.z, m.yaw); applyPose(margaret, m.pose);

  placeProps(t);

  // blinds: down, then up with a cheerful zip
  const bu = 1 - Math.pow(1 - seg(t, BLINDS, BLINDS + 0.45), 3);
  conservatory.blinds.forEach((b, i) => { b.scale.y = lerp(1, 0.05, clamp(bu * 1.1 - i * 0.03)); });

  // sparrows: on the bird bath rim until the roar, then gone
  sparrows.forEach((s, i) => {
    const a = t - (YANK2 + 0.05 + i * 0.08);
    const base = [5.5 + s.dx, 0.93, 13 + (i ? 0.1 : -0.15)];
    if (a < 0) {
      s.g.position.set(base[0], base[1], base[2]); s.g.rotation.set(0, s.yaw + 0.3 * Math.sin(t * 1.3 + i), 0);
      s.g.position.y += 0.01 * pulse((t * 0.7 + i * 0.37) % 1, 0.5, 0.08);
      for (const w of s.wings) w.rotation.z = 0;
    } else {
      s.g.position.set(base[0] + 2.5 * a, base[1] + 1.8 * a + 0.4 * a * a, base[2] + (i ? 3 : 1.5) * a);
      s.g.rotation.set(0, Math.atan2(2.5, i ? 3 : 1.5), 0);
      s.wings.forEach((w, k) => { w.rotation.z = (k ? 1 : -1) * 0.9 * Math.sin(t * 60); });
    }
    s.g.visible = a < 3;
  });

  // the Peeker: up, gawps, lowers her sunglasses, sinks away
  {
    const up = sseg(t, 30.0, 30.6) * (1 - sseg(t, 31.6, 32.3));
    peeker.g.position.y = lerp(1.35, 1.95, up);
    peeker.g.visible = up > 0.01;
    peeker.mouth.scale.y = 1 + 4 * sseg(t, 30.75, 30.95);
    peeker.shades.position.y = -0.035 * sseg(t, 31.0, 31.3);
    peeker.hands.forEach((h) => { h.position.y = -0.13 - lerp(0.0, 0.0, up) + (1.82 - peeker.g.position.y) + 0.13; });
  }

  const cam = cameraAt(t, film);
  camera.position.copy(cam.pos); camera.lookAt(cam.look);
  if (camera.fov !== cam.fov) { camera.fov = cam.fov; camera.updateProjectionMatrix(); }
  const sc = stageH / (2 * Math.tan(camera.fov * PI / 360));
  leaves.mat.uniforms.scale.value = sc; storm.mat.uniforms.scale.value = sc;
  sun.target.position.set(cam.look.x * 0.5, 0, 6 + cam.look.z * 0.5);
  sun.position.set(sun.target.position.x + SUN_DIR.x * 60, SUN_DIR.y * 60, sun.target.position.z + SUN_DIR.z * 60);
  scene.userData.dome.position.copy(camera.position);

  scene.updateMatrixWorld();
  grade.uniforms.time.value = Math.floor(film * 30) / 30;
  composer.render();
  if (!CAPTURE) { scrub.value = film; timeEl.textContent = `${film.toFixed(1)} / ${DURATION.toFixed(1)}`; }
}

// ───────────── audio (WebAudio synth; same code drives live + offline render) ─────────────
function buildEvents() {
  const ev = [];
  const F = (e) => { e.film = true; ev.push(e); };
  // hook: one long slowed-down tweet over the falling cup; the snip at film 2.0 is SNIPS[0]
  F({ t: 0.25, type: 'slowTweet' });
  F({ t: 0.0, type: 'hum', d: 2.0 });
  for (const s of SNIPS) ev.push({ t: s, type: 'snip' });
  ev.push({ t: 2.15, type: 'whistle', d: 2.8 });
  ev.push({ t: 2.0, type: 'mower', d: ENGINE_OFF - 2.0 });
  ev.push({ t: 12.95, type: 'clunk', v: 0.35 }, { t: 18.6, type: 'clunk', v: 0.5 });
  ev.push({ t: TRIM_ON, type: 'click' }, { t: TRIM_OFF, type: 'click' });
  ev.push({ t: TRIM_ON + 0.02, type: 'trimmer', d: TRIM_OFF - TRIM_ON });
  ev.push({ t: 17.3, type: 'teaRattle', d: 0.7, v: 0.5 }, { t: 38.75, type: 'teaRattle', d: 1.8, v: 0.2 });
  ev.push({ t: 19.15, type: 'muffs' });
  ev.push({ t: YANK1, type: 'pullFail' }, { t: YANK2, type: 'cord' });
  ev.push({ t: YANK2 + 0.06, type: 'flutter' });
  // petrol roar with a Doppler run down the hedge and back; gain + rate sampled in story time
  {
    const curve = [];
    const camP = [6.6, 5.4];
    for (let s = YANK2; s <= ENGINE_OFF + 1e-6; s += 0.05) {
      let g, r;
      if (s < 21.15) { const u = seg(s, YANK2, 21.15); g = lerp(0.35, 1, u); r = lerp(0.55, 1.15, u); }
      else if (s < 23.2) { g = s < 21.8 ? 0.8 : 1; r = s < 21.8 ? 1.0 + 0.1 * Math.sin(s * 9) : 1.18; }
      else {
        const j = jayState(s), j2 = jayState(s + 0.05);
        const d = Math.hypot(camP[0] - j.x, camP[1] - j.z), d2 = Math.hypot(camP[0] - j2.x, camP[1] - j2.z);
        const vr = (d2 - d) / 0.05;
        g = clamp(4.0 / d, 0.18, 1); r = clamp(1.1 - vr * 0.018, 0.85, 1.35);
      }
      curve.push([s, g, r]);
    }
    ev.push({ t: YANK2, type: 'petrol', d: ENGINE_OFF - YANK2, curve });
  }
  ev.push({ t: PETROL_ON, type: 'shred', d: FRONT_HOME - PETROL_ON });
  ev.push({ t: 25.4, type: 'rustle', d: 4.5 });
  ev.push({ t: 26.9, type: 'plip' });
  ev.push({ t: 26.45, type: 'chirp', f: 3600, n: 2, v: 1.4 });
  ev.push({ t: 29.2, type: 'pigeon' });
  for (let s = 33.1; s < 35.6; s += 0.47) ev.push({ t: s, type: 'tick' });
  ev.push({ t: BLINDS, type: 'blinds', d: 0.5 });
  ev.push({ t: SMASH, type: 'smash' });
  for (const v of VOICE) ev.push({ t: v.t, type: 'voice', name: v.name, gain: v.gain || 1 });
  // birdsong until the roar scares them off
  const R = rng(41);
  for (const [base, gap] of [[2800, 1.1], [3500, 1.5], [4300, 0.9]]) {
    for (let t = 2.0 + R() * gap; t < YANK2; t += gap * (0.6 + R() * 0.8)) {
      if (t > 13.3 && t < 17.5 && R() < 0.5) continue;
      if (VOICE.some((v) => v.who === 'gerald' && t > v.t - 0.1 && t < v.t + v.d)) continue;
      ev.push({ t, type: 'chirp', f: base * (0.85 + R() * 0.3), n: 2 + Math.floor(R() * 4) });
    }
  }
  // footsteps
  for (const [fn, v] of [[jayState, 0.4], [geraldState, 0.35]]) {
    let last = null;
    for (let t = 2.0; t < END; t += 1 / 120) {
      const ph = fn(t).phase;
      if (ph == null) { last = null; continue; }
      const k = Math.floor(ph / PI + 0.5);
      if (last != null && k !== last && !(t > 21.9 && t < 26)) ev.push({ t, type: 'step', v });
      last = k;
    }
  }
  for (const e of ev) {
    if (e.film) continue;
    if (e.curve) e.curve = e.curve.map(([s, g, r]) => [toFilm(s) - toFilm(e.t), g, r]);
    if (e.d) e.d = toFilm(e.t + e.d) - toFilm(e.t);
    e.t = toFilm(e.t);
  }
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

  const S = {
    snip(t) {
      const n = noise(), f = hp(3500), g = gain(0); chain(n, f, g, out); n.start(t); n.stop(t + 0.06); env(g, t, 0.001, 0.004, 0.035, 0.55);
      const o = osc('sine', 5200), og = gain(0); chain(o, og, out); o.start(t); o.stop(t + 0.12); env(og, t, 0.001, 0.005, 0.08, 0.06);
    },
    hum(t, { d }) { // the hook: a low muffled room tone
      const n = noise(), f = lp(180), g = gain(0); chain(n, f, g, out); n.start(t); n.stop(t + d);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.12, t + 0.3); g.gain.setValueAtTime(0.12, t + d - 0.05); g.gain.linearRampToValueAtTime(0, t + d);
    },
    slowTweet(t) {
      for (let i = 0; i < 2; i++) {
        const s = t + i * 0.7, o = osc('sine', 1100), g = gain(0); chain(o, g, out);
        o.frequency.setValueAtTime(1100, s); o.frequency.exponentialRampToValueAtTime(1500, s + 0.35); o.frequency.exponentialRampToValueAtTime(900, s + 0.6);
        const v = osc('sine', 6), vg = gain(40); chain(v, vg, o.frequency); v.start(s); v.stop(s + 0.7);
        o.start(s); o.stop(s + 0.7); env(g, s, 0.05, 0.3, 0.3, 0.06);
      }
    },
    whistle(t, { d }) { // Jay's soft tuneless whistle
      const notes = [880, 988, 784, 880, 1046, 988, 880, 740];
      const o = osc('sine', 880), g = gain(0), f = lp(2500); chain(o, f, g, out);
      const v = osc('sine', 5.5), vg = gain(9); chain(v, vg, o.frequency); v.start(t); v.stop(t + d);
      notes.forEach((fr, i) => o.frequency.setTargetAtTime(fr, t + i * d / notes.length, 0.03));
      const nz = noise(), nf = bp(2400, 2), ng = gain(0); chain(nz, nf, ng, out); nz.start(t); nz.stop(t + d);
      o.start(t); o.stop(t + d + 0.1);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.03, t + 0.2); g.gain.setValueAtTime(0.03, t + d - 0.3); g.gain.linearRampToValueAtTime(0, t + d);
      ng.gain.setValueAtTime(0, t); ng.gain.linearRampToValueAtTime(0.012, t + 0.2); ng.gain.linearRampToValueAtTime(0, t + d);
    },
    mower(t, { d }) { // distant lawnmower, a few gardens away; stops dead
      const o = osc('sawtooth', 52), f = lp(320, 1.5), g = gain(0); chain(o, f, g, out);
      const w = osc('sine', 0.37), wg = gain(4); chain(w, wg, o.frequency); w.start(t); w.stop(t + d);
      const n = noise(), nf = bp(250, 1), ng = gain(0); chain(n, nf, ng, out); n.start(t); n.stop(t + d);
      o.start(t); o.stop(t + d);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.035, t + 0.4); g.gain.setValueAtTime(0.035, t + d - 0.03); g.gain.linearRampToValueAtTime(0, t + d);
      ng.gain.setValueAtTime(0, t); ng.gain.linearRampToValueAtTime(0.03, t + 0.4); ng.gain.setValueAtTime(0.03, t + d - 0.03); ng.gain.linearRampToValueAtTime(0, t + d);
    },
    click(t) {
      const n = noise(), f = bp(3000, 4), g = gain(0); chain(n, f, g, out); n.start(t); n.stop(t + 0.03); env(g, t, 0.001, 0.003, 0.015, 0.5);
    },
    clunk(t, { v = 0.5 }) {
      const o = osc('sine', 140), g = gain(0); o.frequency.exponentialRampToValueAtTime(60, t + 0.12); chain(o, g, out); o.start(t); o.stop(t + 0.3); env(g, t, 0.002, 0.01, 0.15, 0.5 * v);
      const n = noise(), f = bp(800, 2), g2 = gain(0); chain(n, f, g2, out); n.start(t); n.stop(t + 0.1); env(g2, t, 0.001, 0.005, 0.05, 0.4 * v);
    },
    trimmer(t, { d }) { // high angry-wasp buzz with load wobble
      const o = osc('square', 118), f = bp(900, 1.2), g = gain(0); chain(o, f, g, out);
      const o2 = osc('sawtooth', 236), g2 = gain(0); chain(o2, lp(2600), g2, out);
      const w = osc('sine', 3.1), wg = gain(9); chain(w, wg, o.frequency); const wg2 = gain(18); chain(w, wg2, o2.frequency);
      const n = noise(), nf = bp(3200, 1.5), ng = gain(0); chain(n, nf, ng, out);
      for (const x of [o, o2, w, n]) { x.start(t); x.stop(t + d + 0.3); }
      o.frequency.setValueAtTime(40, t); o.frequency.exponentialRampToValueAtTime(118, t + 0.18); o.frequency.setValueAtTime(118, t + d); o.frequency.exponentialRampToValueAtTime(30, t + d + 0.25);
      o2.frequency.setValueAtTime(80, t); o2.frequency.exponentialRampToValueAtTime(236, t + 0.18); o2.frequency.setValueAtTime(236, t + d); o2.frequency.exponentialRampToValueAtTime(60, t + d + 0.25);
      const dk0 = t + (15.6 - TRIM_ON), dk1 = t + (17.35 - TRIM_ON); // duck under "Are you DEAF, boy?!"
      for (const [gg, v] of [[g, 0.16], [g2, 0.05], [ng, 0.08]]) {
        gg.gain.setValueAtTime(0, t); gg.gain.linearRampToValueAtTime(v, t + 0.12);
        gg.gain.setValueAtTime(v, dk0); gg.gain.linearRampToValueAtTime(v * 0.2, dk0 + 0.1); gg.gain.setValueAtTime(v * 0.2, dk1); gg.gain.linearRampToValueAtTime(v, dk1 + 0.1);
        gg.gain.setValueAtTime(v, t + d); gg.gain.linearRampToValueAtTime(0, t + d + 0.25);
      }
    },
    teaRattle(t, { d, v = 1 }) {
      const R = rng(Math.floor(t * 100));
      for (let c = t; c < t + d; c += 0.035 + R() * 0.03) {
        const o = osc('sine', 3200 + R() * 1400), g = gain(0); chain(o, g, out); o.start(c); o.stop(c + 0.04); env(g, c, 0.001, 0.003, 0.025, 0.05 * v);
      }
    },
    muffs(t) { S.clunk(t, { v: 0.2 }); },
    pullFail(t) { // zip of the cord, then three dying put-puts
      S.cord(t);
      for (let i = 0; i < 3; i++) {
        const s = t + 0.12 + i * 0.13, o = osc('sawtooth', 70 - i * 10), f = lp(500), g = gain(0); chain(o, f, g, out);
        o.start(s); o.stop(s + 0.12); env(g, s, 0.003, 0.02, 0.08, 0.35 * (1 - i * 0.28));
        const n = noise(), nf = lp(900), ng = gain(0); chain(n, nf, ng, out); n.start(s); n.stop(s + 0.1); env(ng, s, 0.002, 0.01, 0.06, 0.25 * (1 - i * 0.28));
      }
    },
    cord(t) {
      const n = noise(), f = bp(1800, 3), g = gain(0); chain(n, f, g, out); f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(3200, t + 0.15);
      n.start(t); n.stop(t + 0.2); env(g, t, 0.01, 0.1, 0.05, 0.35);
    },
    petrol(t, { d, curve }) { // two-stroke BRRAAANG with Doppler; hard stop
      const o = osc('sawtooth', 92), o2 = osc('square', 184), f = lp(1800, 1.5), g = gain(0);
      const amN = gain(0.7);
      chain(o, f); chain(o2, gain(0.35), f); chain(f, amN, g, out);
      const am = osc('square', 46), amg = gain(0.3); chain(am, amg, amN.gain);
      const n = noise(), nf = bp(1200, 0.8), ng = gain(0); chain(n, nf, ng, out);
      for (const x of [o, o2, am, n]) { x.start(t); x.stop(t + d + 0.02); }
      g.gain.setValueAtTime(0, t);
      ng.gain.setValueAtTime(0, t);
      for (const [dt, gv, r] of curve) {
        const at = t + dt;
        g.gain.linearRampToValueAtTime(0.42 * gv, at); ng.gain.linearRampToValueAtTime(0.14 * gv, at);
        o.frequency.linearRampToValueAtTime(92 * r, at); o2.frequency.linearRampToValueAtTime(184 * r, at); am.frequency.linearRampToValueAtTime(46 * r, at);
        f.frequency.linearRampToValueAtTime(900 + 1800 * gv, at);
      }
      g.gain.setValueAtTime(g.gain.value, t + d - 0.01); g.gain.linearRampToValueAtTime(0, t + d);
      ng.gain.linearRampToValueAtTime(0, t + d);
    },
    shred(t, { d }) { // woody crackle under the roar
      const R = rng(17);
      for (let c = t; c < t + d; c += 0.012 + R() * 0.02) {
        const n = noise(), f = bp(1500 + R() * 2500, 3), g = gain(0); chain(n, f, g, out); n.start(c); n.stop(c + 0.02); env(g, c, 0.001, 0.002, 0.012, 0.12 * (0.4 + R()));
      }
    },
    flutter(t) {
      for (let k = 0; k < 2; k++) for (let c = t + k * 0.08; c < t + 0.6 + k * 0.08; c += 0.028) {
        const n = noise(), f = bp(1100, 1.5), g = gain(0); chain(n, f, g, out); n.start(c); n.stop(c + 0.02); env(g, c, 0.002, 0.004, 0.012, 0.12 * (1 - (c - t) / 0.7));
      }
    },
    rustle(t, { d }) {
      const n = noise(), f = bp(3500, 0.7), g = gain(0); chain(n, f, g, out); n.start(t); n.stop(t + d);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.05, t + 0.3); g.gain.exponentialRampToValueAtTime(0.0005, t + d);
    },
    plip(t) {
      const o = osc('sine', 900), g = gain(0); o.frequency.setValueAtTime(1300, t); o.frequency.exponentialRampToValueAtTime(420, t + 0.09);
      chain(o, g, out); o.start(t); o.stop(t + 0.16); env(g, t, 0.002, 0.01, 0.09, 0.32);
    },
    pigeon(t) { // two slow soft hoots: hoo-HOO hoo
      for (const [dt, fr, dur] of [[0, 330, 0.35], [0.45, 370, 0.55], [1.15, 320, 0.35], [2.0, 330, 0.35], [2.45, 370, 0.55], [3.15, 320, 0.35]]) {
        const s = t + dt, o = osc('sine', fr), f = lp(700), g = gain(0); chain(o, f, g, out);
        o.frequency.setValueAtTime(fr * 0.94, s); o.frequency.linearRampToValueAtTime(fr, s + 0.1); o.frequency.linearRampToValueAtTime(fr * 0.92, s + dur);
        o.start(s); o.stop(s + dur + 0.05); g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(0.06, s + 0.08); g.gain.linearRampToValueAtTime(0, s + dur);
      }
    },
    tick(t) {
      const o = osc('sine', 2400), g = gain(0); chain(o, g, out); o.start(t); o.stop(t + 0.03); env(g, t, 0.001, 0.002, 0.02, 0.03);
    },
    blinds(t, { d }) { // ratchety zip
      for (let c = t; c < t + d; c += 0.018) {
        const n = noise(), f = bp(2200 + 1800 * (c - t) / d, 4), g = gain(0); chain(n, f, g, out); n.start(c); n.stop(c + 0.015); env(g, c, 0.001, 0.002, 0.01, 0.18);
      }
      S.clunk(t + d, { v: 0.15 });
    },
    smash(t) { // bright crack of china, tinkles
      const n = noise(), f = hp(1800), g = gain(0); chain(n, f, g, out); n.start(t); n.stop(t + 0.4); env(g, t, 0.001, 0.02, 0.25, 0.4);
      const n2 = noise(), f2 = bp(5000, 2), g2 = gain(0); chain(n2, f2, g2, out); n2.start(t); n2.stop(t + 0.5); env(g2, t, 0.001, 0.05, 0.35, 0.25);
      const R = rng(5);
      for (let i = 0; i < 11; i++) {
        const s = t + 0.04 + R() * 0.55, o = osc('sine', 3000 + R() * 4500), og = gain(0); chain(o, og, out); o.start(s); o.stop(s + 0.12); env(og, s, 0.001, 0.005, 0.08, 0.07);
      }
    },
    step(t, { v = 0.5 }) {
      const n = noise(), f = lp(700), g = gain(0); chain(n, f, g, out); n.start(t); n.stop(t + 0.1); env(g, t, 0.002, 0.01, 0.06, 0.25 * v);
    },
    chirp(t, { f: fr, n: count, v = 1 }) {
      for (let i = 0; i < count; i++) {
        const s = t + i * 0.09, o = osc('sine', fr), g = gain(0); chain(o, g, out);
        o.frequency.setValueAtTime(fr, s); o.frequency.exponentialRampToValueAtTime(fr * 1.35, s + 0.05);
        o.start(s); o.stop(s + 0.08); env(g, s, 0.005, 0.02, 0.04, 0.035 * v);
      }
    },
    voice(t, { name, gain: gv = 1 }) {
      const buf = voiceBufs[name]; if (!buf || t < ctx.currentTime) return;
      const s = track(ctx.createBufferSource()); s.buffer = buf;
      const g = gain(1.0 * gv); s.connect(g); g.connect(out); s.start(t);
    },
  };

  function ambience(from, base) {
    // soft suburban air: a breath of wind in the trees, on from film 2.0 (the hook is muffled)
    const st = Math.max(from, HOOK), at = base + (st - from), end = base + (DURATION - from);
    if (end <= at) return;
    const n = noise(), f = bp(600, 0.5), g = gain(0.0); chain(n, f, g, out); n.start(at); n.stop(end);
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(0.025, at + 0.05);
  }

  return {
    schedule(events, from, base) {
      ambience(from, base);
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
