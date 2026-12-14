// The Button — a short 3D animation built from primitives with three.js.
// Everything is a pure function of time, so the film can be scrubbed and
// rendered frame-by-frame (see render-video.mjs). Choreography is in story time t;
// the hook is a slow-motion flash-forward of Daz's knee slide; the photo finish runs at 0.4x.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// Story time t: film 2.0-30.1 is 1:1, the photo finish (story 30.1-30.5) plays at 0.4x, then 1:1 to the end.
// Film 0-2.0 is the hook: story 37.2-37.7 (the knee slide) at 0.25x.
const HOOK = 2.0, HOOK_S0 = 37.2, HOOK_RATE = 0.25;
const WARP = [[2.0, 2.0], [30.1, 30.1], [30.5, 31.1], [59.3, 59.9]];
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
const SUN_DIR = new THREE.Vector3(0.25, 0.95, 0.18).normalize(); // the roof lights, as one soft key
scene.background = new THREE.Color(0x0e0f12);
scene.fog = new THREE.Fog(0x2a2c31, 22, 70); // rubber haze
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


const hemi = new THREE.HemisphereLight(0xdfe6f0, 0x3a3630, 1.05);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xf4f6ff, 2.2);
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096); sun.shadow.radius = 4;
Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 20, bottom: -20, near: 1, far: 80 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
sun.position.set(SUN_DIR.x * 40, SUN_DIR.y * 40, SUN_DIR.z * 40); sun.target.position.set(0, 0, -2);
scene.add(sun, sun.target);
if (params.has("dbg")) window.DBG = { bloom, ao, scene, sun, hemi, renderer, composer, camera };

{
  // image-based light: a dim grey box with a bright ceiling band (the strip lights)
  const envScene = new THREE.Scene();
  envScene.add(new THREE.Mesh(new THREE.BoxGeometry(60, 20, 40), new THREE.MeshBasicMaterial({ color: 0x24262b, side: THREE.BackSide })));
  for (let i = -2; i <= 2; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.2, 30), new THREE.MeshBasicMaterial({ color: 0xffffff })); m.position.set(i * 9, 9, 0); envScene.add(m); }
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(envScene, 0.02).texture;
  scene.environmentIntensity = 0.6;
}
// ───────────────────────────── the track: centreline sampled by distance ─────────────────────────────
// s = 0 at the start of the main straight (-14, -6); karts run +x along it. Start/finish line at x = 0 (s = 14).
// Hairpin East (centre 14, 0, r 6), back straight along z = +6 running -x with the chicane, Hairpin West.
// Positive lateral offset = the inside of the loop.
const CHIC_A = 1.2, CHIC_S0 = 8.0, CHIC_S1 = 20.25; // chicane bulge and its span past Hairpin East's exit
const TRACK = (() => {
  const raw = [];
  const R = 6, push = (x, z) => raw.push([x, z]);
  for (let x = -14; x < 14; x += 0.05) push(x, -6);
  const mk = [raw.length];
  for (let a = -PI / 2; a < PI / 2; a += 0.05 / R) push(14 + R * Math.cos(a), R * Math.sin(a));
  mk.push(raw.length);
  for (let x = 14; x > -14; x -= 0.05) {
    const u = clamp((6 - x) / 12); // chicane between x = 6 and x = -6: a smooth kick toward +z and back
    push(x, 6 + CHIC_A * Math.sin(PI * u) ** 2);
  }
  mk.push(raw.length);
  for (let a = -PI / 2; a < PI / 2; a += 0.05 / R) push(-14 - R * Math.cos(a), -R * Math.sin(a));
  mk.push(raw.length);
  const n = raw.length, cum = new Float32Array(n + 1);
  for (let i = 1; i <= n; i++) { const a = raw[i - 1], b = raw[i % n]; cum[i] = cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]); }
  const head = new Float32Array(2 * n);
  for (let i = 0; i < n; i++) { const a = raw[(i + n - 6) % n], b = raw[(i + 6) % n]; let hx = b[0] - a[0], hz = b[1] - a[1]; const l = Math.hypot(hx, hz); head[2 * i] = hx / l; head[2 * i + 1] = hz / l; }
  return { raw, cum, L: cum[n], n, head, marks: mk.map((i) => cum[i]) };
})();
const LAP = TRACK.L, LINE_S = 14;
const _tr = { x: 0, z: 0, hx: 1, hz: 0, yaw: PI / 2 };
function trackAt(s, off = 0, out = {}) {
  const { raw, cum, L, n } = TRACK;
  s = ((s % L) + L) % L;
  let lo = 0, hi = n;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= s) lo = m; else hi = m; }
  const a = raw[lo], b = raw[(lo + 1) % n], u = (s - cum[lo]) / Math.max(1e-6, cum[lo + 1] - cum[lo]);
  const H = TRACK.head, i0 = lo % n, i1 = (lo + 1) % n;   // per-vertex headings, interpolated: no stepping on curves
  let hx = lerp(H[2 * i0], H[2 * i1], u), hz = lerp(H[2 * i0 + 1], H[2 * i1 + 1], u); const hl = Math.hypot(hx, hz); hx /= hl; hz /= hl;
  out.x = lerp(a[0], b[0], u) - hz * off; out.z = lerp(a[1], b[1], u) + hx * off;
  out.hx = hx; out.hz = hz; out.yaw = Math.atan2(hx, hz);
  return out;
}
// curvature (signed, + = turning toward the inside) for the steering wheels
function curvAt(s) { const a = trackAt(s - 0.8, 0, {}), b = trackAt(s + 0.8, 0, {}); let d = b.yaw - a.yaw; while (d > PI) d -= 2 * PI; while (d < -PI) d += 2 * PI; return d / 1.6; }

// ───────────────────────────── world: the warehouse ─────────────────────────────
const W = {};
{
  const flat = (w, d, mat, x, z, y = 0.005) => { const m = mesh(scene, new THREE.PlaneGeometry(w, d), mat, [x, y, z], [-PI / 2, 0, 0]); m.castShadow = false; return m; };
  // concrete floor with a faint mottled texture
  const concTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'); const R = rng(9);
    g.fillStyle = '#5d5f63'; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 2600; i++) { const v = 80 + R() * 40 | 0; g.fillStyle = `rgba(${v},${v},${v + 4},0.12)`; g.beginPath(); g.arc(R() * 512, R() * 512, 2 + R() * 14, 0, 7); g.fill(); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(10, 7); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  flat(50, 32, new THREE.MeshStandardMaterial({ map: concTex, roughness: 0.85 }), 0, 0, 0);
  // pit-lane concrete, smoother and lighter
  flat(30, 5.2, std(0x8a8c90, 0.55), 0, -11.4, 0.004);
  // walls, roof
  const wallM = std(0x3d4048, 0.9), roofM = std(0x1c1d21, 0.9);
  mesh(scene, boxG(50, 9, 0.3), wallM, [0, 4.5, -14.15]);
  mesh(scene, boxG(50, 9, 0.3), wallM, [0, 4.5, 15.5]);
  for (const s of [-1, 1]) mesh(scene, boxG(0.3, 9, 30), wallM, [s * 25, 4.5, 0.7]);
  mesh(scene, boxG(50, 0.3, 30), roofM, [0, 9.1, 0.7]).castShadow = false;
  // a painted stripe and steel portal frames along the walls
  mesh(scene, boxG(50, 0.5, 0.02), std(0xe8b01a, 0.6), [0, 1.1, -13.99]);
  for (let x = -24; x <= 24; x += 6) { mesh(scene, boxG(0.3, 9, 0.3), std(0x2b2d33, 0.6, 0.5), [x, 4.5, 15.2]); }
  for (let x = -18; x <= 18; x += 6) mesh(scene, boxG(0.25, 0.5, 30), std(0x2b2d33, 0.6, 0.5), [x, 8.7, 0.7]);
  // roof strip lights: six rows across the hall (each row along z), switched off row by row in scene 11
  W.rows = [];
  for (const x of [-20, -12, -4, 4, 12, 20]) {
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xf2f6ff, emissiveIntensity: 2.2 });
    const g = new THREE.Group(); scene.add(g);
    for (let z = -12; z <= 13; z += 2.5) { const m = mesh(g, boxG(0.22, 0.08, 1.6), mat, [x, 8.55, z]); m.castShadow = false; mesh(g, boxG(0.3, 0.06, 1.7), std(0x777a80, 0.5, 0.6), [x, 8.62, z]).castShadow = false; }
    const pl = new THREE.PointLight(0xf2f5ff, 90, 26, 1.4); pl.position.set(x, 7.5, 0); scene.add(pl);
    W.rows.push({ x, mat, pl });
  }

  // ── the track ──
  // asphalt in track space: u runs along the lap (5 m per tile), v across the 5 m width.
  // aggregate grain, a dark rubbered racing line down the middle, and the odd skid streak
  const asphalt = (() => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 512; const g = c.getContext('2d'); const R = rng(4);
    g.fillStyle = '#26282d'; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 14000; i++) { const v = 34 + R() * 46 | 0; g.fillStyle = `rgba(${v},${v},${v + 3},0.9)`; g.fillRect(R() * 512, R() * 512, 1 + R() * 1.6, 1 + R() * 1.6); }
    // the rubbered line: a soft dark band across v ~ 0.35..0.65
    const gr = g.createLinearGradient(0, 0, 0, 512);
    gr.addColorStop(0.0, 'rgba(10,10,12,0)'); gr.addColorStop(0.3, 'rgba(10,10,12,0)'); gr.addColorStop(0.42, 'rgba(10,10,12,0.42)');
    gr.addColorStop(0.58, 'rgba(10,10,12,0.42)'); gr.addColorStop(0.7, 'rgba(10,10,12,0)'); gr.addColorStop(1, 'rgba(10,10,12,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
    // skid streaks: pairs of thin dark lines running along u
    for (let i = 0; i < 7; i++) {
      const y = 120 + R() * 270, x0 = R() * 512, L = 90 + R() * 200, a = 0.18 + R() * 0.2, wob = (R() - 0.5) * 30;
      for (const dy of [0, 22]) {
        g.strokeStyle = `rgba(6,6,8,${a})`; g.lineWidth = 5; g.beginPath();
        for (let k = 0; k <= 12; k++) { const x = x0 + (k / 12) * L, yy = y + dy + wob * Math.sin(k / 12 * PI); k ? g.lineTo(x % 512, yy) : g.moveTo(x % 512, yy); if (x % 512 < (x0 + ((k - 1) / 12) * L) % 512) { g.stroke(); g.beginPath(); g.moveTo(x % 512, yy); } }
        g.stroke();
      }
    }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
  })();
  const ribbon = (o0, o1, y, mat, step = 0.25, s0 = 0, s1 = LAP) => {
    const pos = [], uv = [], idx = [];
    const p = {}; let k = 0;
    for (let s = s0; s <= s1 + 1e-6; s += step) {
      trackAt(s, o0, p); pos.push(p.x, y, p.z); trackAt(s, o1, p); pos.push(p.x, y, p.z);
      uv.push(s / 5, 0, s / 5, (o1 - o0) / 5);
      if (k) { const a = 2 * (k - 1); idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
      k++;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; scene.add(m); return m;
  };
  const asphaltM = new THREE.MeshStandardMaterial({ map: asphalt, roughness: 0.62, side: THREE.DoubleSide });
  ribbon(-2.5, 2.5, 0.01, asphaltM);
  const lineM = new THREE.MeshStandardMaterial({ color: 0xeeeeee, roughness: 0.6, side: THREE.DoubleSide });
  ribbon(-2.48, -2.36, 0.014, lineM); ribbon(2.36, 2.48, 0.014, lineM);
  // kerbs: red/white blocks on the inside of each hairpin and both sides of the chicane
  const kerbR = std(0xd0202a, 0.6), kerbW = std(0xf2f2f2, 0.6);
  const kerbs = (s0, s1, off) => { const p = {}; let i = 0; for (let s = s0; s < s1; s += 0.9, i++) { trackAt(s + 0.45, off, p); mesh(scene, boxG(0.5, 0.05, 0.9), i % 2 ? kerbR : kerbW, [p.x, 0.025, p.z], [0, p.yaw, 0]).castShadow = false; } };
  const [HE0, HE1, BS1, HW1] = TRACK.marks;
  W.S = { HE0, HE1, BS1, HW1 };
  kerbs(HE0 - 1, HE1 + 1, 2.75); kerbs(BS1 - 1, HW1 + 1, 2.75);
  kerbs(HE1 + CHIC_S0 - 0.5, HE1 + CHIC_S1 + 0.5, 2.75); kerbs(HE1 + CHIC_S0 - 0.5, HE1 + CHIC_S1 + 0.5, -2.75);
  // the chequered start/finish strip at x = 0
  const chk = (() => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 32; const g = c.getContext('2d');
    for (let i = 0; i < 32; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? '#111' : '#f4f4f4'; g.fillRect(i * 8, j * 8, 8, 8); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; return t;
  })();
  mesh(scene, new THREE.PlaneGeometry(5.0, 0.6), new THREE.MeshStandardMaterial({ map: chk, roughness: 0.6 }), [0, 0.016, -6], [-PI / 2, 0, PI / 2]).castShadow = false;
  W.chk = chk;
  // painted grid boxes: a white bracket ahead of each of the six slots
  {
    const gm = new THREE.MeshStandardMaterial({ color: 0xf0f0ea, roughness: 0.6 }), pa = {}, pb = {};
    const bar = (s0, o0, s1, o1) => { trackAt(s0, o0, pa); trackAt(s1, o1, pb); const dx = pb.x - pa.x, dz = pb.z - pa.z, L = Math.hypot(dx, dz);
      mesh(scene, boxG(0.07, 0.006, L + 0.07), gm, [(pa.x + pb.x) / 2, 0.016, (pa.z + pb.z) / 2], [0, Math.atan2(dx, dz), 0]).castShadow = false; };
    for (const sg of [5, 8, 11]) for (const o of [-1, 1]) {
      const f = sg + 1.0; bar(f, o - 0.5, f, o + 0.5); bar(f, o - 0.5, f - 0.45, o - 0.5); bar(f, o + 0.5, f - 0.45, o + 0.5);
    }
  }
  // advert boards (bold colour blocks and shapes, no words) on the pit wall and the hall walls
  const advert = (i) => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d');
    const P = [['#e8262f', '#ffd21f'], ['#1f5fd0', '#ffffff'], ['#18a558', '#f4f4f4'], ['#ff7a12', '#1d1d22'], ['#8a3cc8', '#ffd21f'], ['#111317', '#2ad1e8']][i % 6];
    g.fillStyle = P[0]; g.fillRect(0, 0, 256, 64); g.fillStyle = P[1];
    if (i % 3 === 0) { g.beginPath(); g.arc(40, 32, 20, 0, 7); g.fill(); g.fillRect(76, 24, 150, 16); }
    else if (i % 3 === 1) { for (let k = 0; k < 6; k++) { g.beginPath(); g.moveTo(20 + k * 40, 58); g.lineTo(44 + k * 40, 6); g.lineTo(58 + k * 40, 6); g.lineTo(34 + k * 40, 58); g.fill(); } }
    else { g.fillRect(14, 12, 40, 40); g.fillStyle = P[0]; g.fillRect(24, 22, 20, 20); g.fillStyle = P[1]; g.fillRect(70, 16, 120, 12); g.fillRect(70, 36, 80, 12); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshStandardMaterial({ map: t, roughness: 0.5 });
  };
  const ADS = [0, 1, 2, 3, 4, 5].map(advert);
  let ai = 0;
  for (const [x0, x1] of [[-21.5, -11.2], [-8.8, -0.5], [9.9, 21.5]])        // pit wall, track side (z = -8.59)
    for (let x = x0; x + 1.9 <= x1; x += 2.1) mesh(scene, new THREE.PlaneGeometry(1.9, 0.5), ADS[ai++ % 6], [x + 0.95, 0.45, -8.59]).castShadow = false;
  for (let x = -22; x <= 20; x += 4.4) mesh(scene, new THREE.PlaneGeometry(4.0, 1.0), ADS[ai++ % 6], [x + 2, 2.2, 15.34], [0, PI, 0]).castShadow = false; // far wall
  for (const sx of [-1, 1]) for (let z = -6; z <= 12; z += 4.6) mesh(scene, new THREE.PlaneGeometry(4.2, 1.0), ADS[ai++ % 6], [sx * 24.84, 2.2, z], [0, -sx * PI / 2, 0]).castShadow = false;
  // two orange cones at the chicane
  W.cones = [[HE1 + 10.0, -2.2], [HE1 + 14.1, 2.45]].map(([s, off]) => {
    const p = trackAt(s, off, {}); const g = new THREE.Group(); g.position.set(p.x, 0, p.z); scene.add(g);
    mesh(g, new THREE.ConeGeometry(0.13, 0.42, 14), std(0xff6a10, 0.5), [0, 0.23, 0]);
    mesh(g, boxG(0.3, 0.03, 0.3), std(0xff6a10, 0.5), [0, 0.015, 0]);
    mesh(g, new THREE.CylinderGeometry(0.085, 0.1, 0.06, 14), std(0xf4f4f4, 0.5), [0, 0.25, 0]);
    return { g, x: p.x, z: p.z };
  });

  // ── tyre walls: instanced tori, 3 high; a few stacks wobble when hit ──
  const stacks = [];
  const addStacks = (s0, s1, off, step = 0.78) => { const p = {}; for (let s = s0; s <= s1; s += step) { trackAt(s, off, p); stacks.push({ x: p.x, z: p.z, hit: 1e9, band: stacks.length % 2 }); } };
  addStacks(HE0 - 2, HE1 + 2, -3.15);                 // outside Hairpin East
  addStacks(HE1 + 2.6, BS1 - 2.6, -3.15, 0.8);        // outside the back straight (and the chicane)
  addStacks(BS1 - 2, HW1 + 2, -3.15);                 // outside Hairpin West
  for (const [x, z] of [[11.62, -2.75], [11.62, -1.98], [12.39, -2.36]]) stacks.push({ x, z, hit: 1e9, band: 1, runoff: true });
  const tyreG = new THREE.TorusGeometry(0.27, 0.11, 10, 20), bandG = new THREE.TorusGeometry(0.27, 0.113, 6, 20, 2 * PI);
  const tyres = new THREE.InstancedMesh(tyreG, std(0x141416, 0.85), stacks.length * 3);
  const bands = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.385, 0.385, 0.05, 20, 1, true), new THREE.MeshStandardMaterial({ roughness: 0.6, side: THREE.DoubleSide }), stacks.length * 3);
  tyres.castShadow = true; tyres.receiveShadow = true; bands.castShadow = false;
  scene.add(tyres, bands);
  const _m = new THREE.Matrix4(), _r = new THREE.Matrix4(), cB = new THREE.Color(0x1f5fd0), cW = new THREE.Color(0xf2f2f2);
  stacks.forEach((st, i) => { for (let k = 0; k < 3; k++) bands.setColorAt(i * 3 + k, st.band ? cB : cW); });
  W.stacks = stacks;
  W.updateTyres = (t) => {
    stacks.forEach((st, i) => {
      const a = t - st.hit, w = a > 0 && a < 1.2 ? Math.exp(-a * 3.5) * Math.sin(a * 22) * 0.2 : 0;
      for (let k = 0; k < 3; k++) {
        const y = 0.11 + k * 0.215;
        _m.makeRotationX(PI / 2); _r.makeRotationZ(w * (1 + k * 0.6)); _m.premultiply(_r);
        _m.setPosition(st.x + w * y * 1.2, y, st.z);
        tyres.setMatrixAt(i * 3 + k, _m);
        _r.makeRotationZ(w * (1 + k * 0.6)); _r.setPosition(st.x + w * y * 1.2, y, st.z); bands.setMatrixAt(i * 3 + k, _r);
      }
    });
    tyres.instanceMatrix.needsUpdate = true; bands.instanceMatrix.needsUpdate = true;
  };

  // ── pit wall (z = -8.75) with gaps at x = -10 (pit entry) and x = +8.8 (pit exit), and a catch fence over x 1..7.5 ──
  const pitM = std(0xf2f2f0, 0.6), pitR = std(0xd0202a, 0.6);
  for (const [x0, x1] of [[-22, -10.75], [-9.25, 8.0], [9.6, 22]]) {
    mesh(scene, boxG(x1 - x0, 1.0, 0.3), pitM, [(x0 + x1) / 2, 0.5, -8.75]);
    mesh(scene, boxG(x1 - x0, 0.12, 0.31), pitR, [(x0 + x1) / 2, 0.85, -8.75]);
  }
  const fenceTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
    g.clearRect(0, 0, 64, 64); g.strokeStyle = 'rgba(200,205,212,0.95)'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(0, 32); g.lineTo(32, 0); g.lineTo(64, 32); g.lineTo(32, 64); g.closePath(); g.stroke();
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(6.5 / 0.18, 2.4 / 0.18); return t;
  })();
  W.fence = new THREE.Group(); scene.add(W.fence);
  const fm = mesh(W.fence, new THREE.PlaneGeometry(6.5, 2.4), new THREE.MeshStandardMaterial({ map: fenceTex, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide, roughness: 0.4, metalness: 0.6 }), [4.25, 2.2, -8.75]);
  fm.castShadow = false;
  for (let x = 1; x <= 7.51; x += 1.625) mesh(W.fence, new THREE.CylinderGeometry(0.035, 0.035, 2.5, 8), std(0x9aa0a8, 0.4, 0.8), [x, 2.25, -8.75]);
  mesh(W.fence, new THREE.CylinderGeometry(0.03, 0.03, 6.5, 8), std(0x9aa0a8, 0.4, 0.8), [4.25, 3.4, -8.75], [0, 0, PI / 2]);

  // ── start gantry over the line: five red lamps and one green ──
  const gm = std(0x26282d, 0.5, 0.6);
  W.gantryLegs = [-9.0, -3.05].map((z) => mesh(scene, boxG(0.18, 3.5, 0.18), gm, [0, 1.75, z]));
  mesh(scene, boxG(0.25, 0.25, 6.2), gm, [0, 3.45, -6]);
  mesh(scene, boxG(0.3, 0.5, 2.6), std(0x111214, 0.5), [0.05, 3.1, -6]);
  W.lamps = [];
  for (let i = 0; i < 6; i++) {
    const green = i === 5, mat = new THREE.MeshStandardMaterial({ color: green ? 0x0a2a0e : 0x2a0a0a, emissive: green ? 0x10ff30 : 0xff0000, emissiveIntensity: 0, roughness: 0.3 });
    const m = mesh(scene, sphG(0.085, 14, 10), mat, [-0.22, 3.1, -6.95 + i * 0.38]); m.castShadow = false;
    W.lamps.push(mat);
  }

  // ── pit lane furniture: bench, helmet rack, podium, marshal's post, vending machine, the light switch ──
  const benchM = std(0x2d5da8, 0.5);
  mesh(scene, boxG(5.2, 0.06, 0.42), benchM, [-2.0, 0.45, -12.55]);
  for (const x of [-4.4, -2, 0.4]) mesh(scene, boxG(0.06, 0.45, 0.38), std(0x666a70, 0.4, 0.7), [x, 0.225, -12.55]);
  mesh(scene, boxG(1.6, 1.2, 0.35), std(0x4a4d55, 0.5, 0.5), [-7.6, 0.6, -13.75]);
  for (let i = 0; i < 6; i++) mesh(scene, sphG(0.13, 12, 10), std([0x2a62d0, 0xf2c018, 0xe0202a, 0x7a3ac0, 0xff7a12, 0xe85a9a][i], 0.3), [-8.2 + (i % 3) * 0.6, 0.9 + (i > 2 ? 0.35 : 0), -13.65], [0, 0, 0], [1, 0.95, 1.05]);
  const PODIUM = { x: 6, z: -11.5 };
  W.podium = PODIUM;
  mesh(scene, boxG(0.9, 0.6, 0.9), std(0xd8a521, 0.35, 0.5), [PODIUM.x, 0.3, PODIUM.z]);
  mesh(scene, boxG(0.9, 0.4, 0.9), std(0xd4d7dc, 0.4, 0.25), [PODIUM.x - 0.92, 0.2, PODIUM.z]);
  mesh(scene, boxG(0.9, 0.25, 0.9), std(0xa8683a, 0.4, 0.4), [PODIUM.x + 0.92, 0.125, PODIUM.z]);
  // marshal's post
  mesh(scene, boxG(0.9, 0.6, 0.9), std(0x55585f, 0.6, 0.4), [-0.6, 0.3, -9.65]);
  for (const [x, z, l, r] of [[-0.6, -9.2, 0.9, 0], [-1.05, -9.65, 0.9, PI / 2]]) mesh(scene, boxG(l, 0.04, 0.04), std(0xe8b01a, 0.5), [x, 1.6, z], [0, r, 0]);
  for (const [x, z] of [[-1.05, -9.2], [-0.15, -9.2], [-1.05, -10.1]]) mesh(scene, boxG(0.04, 1.0, 0.04), std(0xe8b01a, 0.5), [x, 1.1, z]);
  // vending machine (glowing front)
  mesh(scene, boxG(1.0, 1.9, 0.8), std(0xb0101a, 0.4), [-12.6, 0.95, -13.55]);
  mesh(scene, boxG(0.7, 1.2, 0.02), new THREE.MeshStandardMaterial({ color: 0x222222, emissive: 0xbfe0ff, emissiveIntensity: 0.9 }), [-12.65, 1.15, -13.14]);
  // the big isolator switch on the back wall
  mesh(scene, boxG(0.45, 0.6, 0.2), std(0x7a7f88, 0.5, 0.5), [2.0, 1.45, -13.9]);
  W.lever = new THREE.Group(); W.lever.position.set(2.28, 1.55, -13.85); scene.add(W.lever);
  mesh(W.lever, boxG(0.05, 0.3, 0.05), std(0xd0202a, 0.4), [0, 0.12, 0]);
  mesh(W.lever, boxG(0.12, 0.05, 0.08), std(0xd0202a, 0.4), [0, 0.27, 0]);

  // ── the viewing gallery: a deck over the back of the pit lane, with a glass balustrade ──
  mesh(scene, boxG(26, 0.25, 1.6), std(0x3a3d44, 0.6, 0.3), [0, 3.0, -13.2]);
  mesh(scene, boxG(26, 0.06, 1.6), std(0x6b5a48, 0.7), [0, 3.15, -13.2]);
  const glass = new THREE.Mesh(new THREE.BoxGeometry(26, 1.0, 0.03), new THREE.MeshPhysicalMaterial({ color: 0xcfe6f2, roughness: 0.05, transmission: 0.0, transparent: true, opacity: 0.18 }));
  glass.position.set(0, 3.68, -12.42); scene.add(glass);
  mesh(scene, boxG(26, 0.05, 0.06), std(0xb0b4ba, 0.3, 0.8), [0, 4.2, -12.42]);
  for (let x = -12; x <= 12; x += 3) mesh(scene, boxG(0.12, 3.0, 0.12), std(0x2b2d33, 0.6, 0.5), [x, 1.5, -12.45]);

  // ── the party-room door: blue, with a porthole, warm light behind ──
  mesh(scene, boxG(1.3, 2.25, 0.12), std(0xd8d8d0, 0.6), [-6, 1.12, -14.02]);
  mesh(scene, boxG(1.0, 2.05, 0.05), new THREE.MeshBasicMaterial({ color: 0xffb64a }), [-6, 1.03, -14.06]);
  W.door = new THREE.Group(); W.door.position.set(-6.5, 0, -13.97); scene.add(W.door);
  mesh(W.door, boxG(1.0, 2.05, 0.05), std(0x2a5ab0, 0.5), [0.5, 1.03, 0]);
  mesh(W.door, new THREE.CylinderGeometry(0.14, 0.14, 0.06, 18), new THREE.MeshStandardMaterial({ color: 0xffd08a, emissive: 0xffa040, emissiveIntensity: 1.2 }), [0.5, 1.5, 0], [PI / 2, 0, 0]);
  W.doorLight = new THREE.PointLight(0xffcf9a, 0, 7, 1.4); W.doorLight.position.set(-5.3, 1.7, -11.9); scene.add(W.doorLight);
}
// ───────────────────────────── people ─────────────────────────────
function makePerson(o) {
  const root = new THREE.Group();
  const r = { root };
  const fabric = (c, r) => new THREE.MeshPhysicalMaterial({ color: c, roughness: r, sheen: 0.6, sheenRoughness: 0.6, sheenColor: new THREE.Color(c).lerp(new THREE.Color(0xffffff), 0.4) });
  const skin = new THREE.MeshPhysicalMaterial({ color: o.skin, roughness: 0.52, sheen: 0.25, sheenColor: new THREE.Color(0xffb69a) });
  const top = fabric(o.top, 0.8), bottom = fabric(o.bottom, 0.85), shoe = std(o.shoe, 0.35, 0.1);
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
    mesh(spine, sphG(0.13), skin, [0, tH + 0.05, -0.02], [0, 0, 0], [1.9, 0.75, 1]);
    for (const s of [-1, 1]) mesh(spine, sphG(0.12), top, [s * 0.13, tH - 0.13, 0.14], [0, 0, 0], [1.2, 0.85, 0.6]);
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
const OVERALL = 0x2c3d63;
const daz = makePerson({ skin: 0xe2a184, top: 0x18181b, longSleeves: true, bottom: 0x18181b, shoe: 0x111111, hair: 0x5a3a22, gloves: 0xd0202a, lips: 0x9a4a40 });
const maisie = makePerson({ skin: 0xf4d2bd, top: OVERALL, longSleeves: true, bottom: OVERALL, shoe: 0x222222, hair: 0xc8561e, lips: 0xc06a6a, lashes: true, scale: 0.72 });
const kyle = makePerson({ skin: 0xe9c2a6, top: 0x161616, bottom: 0x161616, shoe: 0x1a1a1a, hair: 0x6a4a2a, lids: true, lips: 0x9a5a50, scale: 0.98 });
const mum = makePerson({ skin: 0xf0cdb4, top: 0x8a3a5a, longSleeves: true, bottom: 0x2f4a7a, shoe: 0xd8d8d8, hair: 0xb8642a, hairStyle: 'bob', lips: 0xb5505a, lashes: true });
const KID_COL = { blue: 0x1f5fd0, yellow: 0xf2c018, purple: 0x7a3ac0, orange: 0xff7a12 };
const kids = Object.entries(KID_COL).map(([name, col], i) => {
  const r = makePerson({ skin: [0xf0c8a8, 0x8a5a3c, 0xf6d6c0, 0xc89070][i], top: OVERALL, longSleeves: true, bottom: OVERALL, shoe: 0x222222, hair: [0x2a1a10, 0x111111, 0xe0c070, 0x3a2414][i], lips: 0xa05a50, scale: [0.72, 0.7, 0.62, 0.68][i] });
  r.name = name; r.col = col; return r;
});
const KID = Object.fromEntries(kids.map((k) => [k.name, k]));
scene.add(daz.root, maisie.root, kyle.root, mum.root, ...kids.map((k) => k.root));

// helmets: shell + visor (visor.rotation.x < 0 flips it up)
function addHelmet(r, color, gold) {
  const hR = 0.12;
  const g = new THREE.Group(); g.position.set(0, hR + 0.01, -0.005); r.head.add(g);
  const shell = gold ? new THREE.MeshStandardMaterial({ color, roughness: 0.18, metalness: 0.85 }) : new THREE.MeshPhysicalMaterial({ color, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.1 });
  // shell: snug over the head (head radius 0.12): a full crown, and a lower band with the face opening cut out at the front (+z is phi = PI/2)
  const HS = 0.14, SC = [1, 1.04, 1.08];
  mesh(g, new THREE.SphereGeometry(HS, 26, 10, 0, 2 * PI, 0, PI * 0.34), shell, [0, 0, 0], [0, 0, 0], SC);
  mesh(g, new THREE.SphereGeometry(HS, 26, 10, PI / 2 + 0.95, 2 * PI - 1.9, PI * 0.34, PI * 0.38), new THREE.MeshPhysicalMaterial({ color, roughness: 0.25, clearcoat: 1, side: THREE.DoubleSide, metalness: gold ? 0.85 : 0 }), [0, 0, 0], [0, 0, 0], SC);
  // padded rim round the bottom edge of the shell
  mesh(g, new THREE.TorusGeometry(HS * Math.sin(PI * 0.72), 0.014, 8, 26), std(0x151515, 0.6), [0, HS * Math.cos(PI * 0.72) * 1.04, -0.008], [PI / 2 + 0.45, 0, 0], [1, 1.12, 1]);
  // visor pivots about the shell's centre, so flipping it up slides it over the crown instead of lifting it off
  const visor = new THREE.Group(); g.add(visor);
  const vm = new THREE.MeshPhysicalMaterial({ color: 0x0c0e12, roughness: 0.05, metalness: 0.3, transparent: true, opacity: gold ? 0.92 : 0.75, clearcoat: 1 });
  mesh(visor, new THREE.SphereGeometry(HS + 0.006, 20, 12, PI / 2 - 0.95, 1.9, PI * 0.36, PI * 0.3), vm, [0, 0, 0.004], [0, 0, 0], SC).castShadow = false;
  r.helmet = g; r.visor = visor; r.visorMat = vm;
  return g;
}
addHelmet(daz, 0xd8a521, true);
addHelmet(maisie, 0xe85a9a);
kids.forEach((k) => addHelmet(k, k.col));
// Daz: goatee, belly, sponsor patches, short hair (shown when the helmet comes off)
mesh(daz.head, sphG(0.026, 12, 10), std(0x5a3a22, 0.9), [0, 0.12 - 0.105, 0.098], [0, 0, 0], [0.9, 1.1, 0.8]); // goatee, under the mouth
mesh(daz.spine, sphG(0.2, 18, 12), std(0x18181b, 0.8), [0, 0.18, 0.06], [0, 0, 0], [1.05, 1.0, 0.95]);
{
  const R = rng(31), cols = [0xe0202a, 0xf2c018, 0x1f8fe0, 0xf4f4f4, 0x2ab04a, 0xff7a12];
  for (let i = 0; i < 9; i++) {
    const a = (R() - 0.5) * 1.6, y = 0.12 + R() * 0.32, w = 0.05 + R() * 0.05;
    const m = mesh(daz.spine, i % 3 === 0 ? new THREE.CylinderGeometry(w * 0.6, w * 0.6, 0.01, 14) : boxG(w * 1.6, w * 0.7, 0.01), std(cols[i % cols.length], 0.5), [Math.sin(a) * 0.205, y, Math.cos(a) * 0.15 + 0.06], [i % 3 === 0 ? PI / 2 : 0, a, 0]);
    m.castShadow = false;
  }
  for (const s of ['L', 'R']) mesh(daz.arm[s], boxG(0.07, 0.04, 0.012), std(cols[s === 'L' ? 1 : 2], 0.5), [0, -0.08, 0.055]).castShadow = false;
  mesh(daz.spine, boxG(0.012, 0.42, 0.012), std(0xe0202a, 0.5), [0.205, 0.25, 0.0]); mesh(daz.spine, boxG(0.012, 0.42, 0.012), std(0xe0202a, 0.5), [-0.205, 0.25, 0.0]);
}
// Maisie: ginger plaits and the glittery sash
for (const s of [-1, 1]) mesh(maisie.head, capG(0.028, 0.14), std(0xc8561e, 0.85), [s * 0.11, 0.0, -0.06], [0.25, 0, s * 0.25]);
const maisieSashM = new THREE.MeshPhysicalMaterial({ color: 0xff5aa8, roughness: 0.35, sheen: 1, sheenColor: new THREE.Color(0xffe08a), metalness: 0.2 });
mesh(maisie.spine, boxG(0.42, 0.07, 0.3), maisieSashM, [0, 0.27, 0.0], [0, 0, 0.75]).castShadow = false;
{ const R = rng(8); for (let i = 0; i < 14; i++) { const u = R() - 0.5; mesh(maisie.spine, sphG(0.008, 6, 5), new THREE.MeshStandardMaterial({ color: 0xffd860, emissive: 0xffc020, emissiveIntensity: 0.8, metalness: 0.8, roughness: 0.2 }), [u * 0.28 * Math.cos(0.75), 0.27 + u * 0.28 * Math.sin(0.75), 0.155], [0, 0, 0]).castShadow = false; } }
// Kyle: curtain fringe, hi-vis vest with grey strips, lanyard, whistle
for (const s of [-1, 1]) mesh(kyle.head, boxG(0.11, 0.05, 0.05), std(0x6a4a2a, 0.85), [s * 0.05, 0.12 + 0.085, 0.09], [0.3, 0, s * 0.35]);
const vestM = std(0xff7a12, 0.55);
mesh(kyle.spine, new THREE.CylinderGeometry(0.212, 0.172, 0.44, 18, 1, true), vestM, [0, 0.27, 0], [0, 0, 0], [1, 1, 0.66]);
for (const y of [0.16, 0.3]) mesh(kyle.spine, new THREE.CylinderGeometry(0.2 + (0.3 - y) * 0.08 + 0.016, 0.2 + (0.3 - y) * 0.08 + 0.016, 0.03, 18, 1, true), std(0xb8bcc4, 0.2, 0.7), [0, y, 0], [0, 0, 0], [1, 1, 0.68]);
mesh(kyle.spine, new THREE.TorusGeometry(0.09, 0.005, 5, 20), std(0x1a4ad0, 0.5), [0, 0.47, 0.04], [PI / 2 - 0.5, 0, 0], [1, 1.6, 1]).castShadow = false;
const whistle = mesh(kyle.spine, new THREE.CylinderGeometry(0.012, 0.012, 0.045, 10), std(0xc0c4ca, 0.2, 0.9), [0.03, 0.34, 0.13], [0, 0, PI / 2]);
// Mum: a cardigan over the top
mesh(mum.spine, boxG(0.03, 0.4, 0.02), std(0x5a2038, 0.8), [0, 0.24, 0.12]);
// ───────────── karts ─────────────
function makeKart(color) {
  const g = new THREE.Group(); scene.add(g);
  const body = new THREE.MeshPhysicalMaterial({ color, roughness: 0.25, clearcoat: 1.0, clearcoatRoughness: 0.12 });
  const dark = new THREE.Color(color).multiplyScalar(0.28);
  const trim = std(dark.getHex(), 0.4), white = std(0xf4f4f0, 0.35);
  const blk = std(0x141414, 0.7), rub = std(0x1a1a1c, 0.9), steelM = std(0xb4bac2, 0.25, 0.9);
  // chassis: tube frame + floor tray
  mesh(g, boxG(0.7, 0.03, 1.3), std(0x2a2c30, 0.5, 0.6), [0, 0.085, 0]);
  for (const s of [-1, 1]) mesh(g, new THREE.CylinderGeometry(0.018, 0.018, 1.36, 8), steelM, [s * 0.36, 0.1, 0], [PI / 2, 0, 0]);
  for (const z of [0.5, -0.52]) mesh(g, new THREE.CylinderGeometry(0.016, 0.016, 1.0, 8), steelM, [0, 0.11, z], [0, 0, PI / 2]);
  // sculpted nose fairing: a squashed half-capsule with a contrasting chin spoiler
  mesh(g, rboxG(0.64, 0.17, 0.42, 0.08), body, [0, 0.19, 0.56]);
  mesh(g, sphG(0.3, 24, 14), body, [0, 0.18, 0.76], [0, 0, 0], [1.08, 0.42, 0.55]);
  mesh(g, rboxG(0.78, 0.05, 0.16, 0.02), trim, [0, 0.09, 0.86]);                   // front spoiler
  mesh(g, new THREE.CircleGeometry(0.085, 24), white, [0, 0.265, 0.7], [-1.1, 0, 0]); // number roundel
  mesh(g, new THREE.RingGeometry(0.085, 0.1, 24), trim, [0, 0.266, 0.7], [-1.1, 0, 0]);
  mesh(g, rboxG(0.5, 0.2, 0.08, 0.03), body, [0, 0.3, 0.38], [-0.4, 0, 0]);          // dash panel
  // side pods with a racing stripe
  for (const s of [-1, 1]) {
    mesh(g, rboxG(0.15, 0.15, 0.78, 0.065), body, [s * 0.37, 0.19, -0.04]);
    mesh(g, boxG(0.005, 0.035, 0.66), white, [s * 0.447, 0.21, -0.04]);
    mesh(g, boxG(0.005, 0.012, 0.66), trim, [s * 0.447, 0.18, -0.04]);
  }
  // big plastic rear bumper
  mesh(g, rboxG(0.98, 0.12, 0.14, 0.05), trim, [0, 0.15, -0.8]);
  mesh(g, boxG(0.9, 0.02, 0.02), white, [0, 0.19, -0.875]);
  // bucket seat with a padded rim
  mesh(g, rboxG(0.44, 0.46, 0.1, 0.05), blk, [0, 0.34, -0.36], [-0.28, 0, 0]);
  mesh(g, new THREE.TorusGeometry(0.2, 0.03, 8, 20, PI), std(0x262628, 0.8), [0, 0.47, -0.4], [-0.28, 0, 0]);
  mesh(g, rboxG(0.42, 0.08, 0.36, 0.035), blk, [0, 0.15, -0.2]);
  // engine on the left behind the seat, exhaust out the right; fuel tank up front
  mesh(g, rboxG(0.2, 0.2, 0.22, 0.04), std(0x5c6068, 0.4, 0.6), [-0.24, 0.24, -0.6]);
  mesh(g, new THREE.CylinderGeometry(0.07, 0.07, 0.04, 14), std(0x9a1b1b, 0.5), [-0.36, 0.26, -0.6], [0, 0, PI / 2]);
  mesh(g, new THREE.CylinderGeometry(0.035, 0.03, 0.26, 10), steelM, [0.2, 0.2, -0.66], [PI / 2, 0, 0]);
  mesh(g, new THREE.CylinderGeometry(0.05, 0.05, 0.1, 10), steelM, [0.2, 0.2, -0.82], [PI / 2, 0, 0]);
  // column + wheel
  mesh(g, new THREE.CylinderGeometry(0.018, 0.018, 0.4, 8), blk, [0, 0.33, 0.33], [-0.95, 0, 0]);
  const wheel = new THREE.Group(); wheel.position.set(0, 0.46, 0.22); wheel.rotation.x = -1.0; g.add(wheel);
  mesh(wheel, new THREE.TorusGeometry(0.13, 0.02, 8, 24), blk);
  mesh(wheel, boxG(0.24, 0.03, 0.02), blk);
  mesh(wheel, new THREE.CylinderGeometry(0.035, 0.035, 0.025, 12), std(color, 0.4), [0, 0, 0.005], [PI / 2, 0, 0]);
  // tyres: lathed rounded-shoulder profile, coloured rims
  const rimM = std(color, 0.3, 0.5);
  const wheels = [];
  for (const [x, z, r, w] of [[-0.48, 0.5, 0.12, 0.13], [0.48, 0.5, 0.12, 0.13], [-0.5, -0.52, 0.135, 0.2], [0.5, -0.52, 0.135, 0.2]]) {
    const wg = new THREE.Group(); wg.position.set(x, r, z); g.add(wg);
    const pts = [], h = w / 2, ri = r * 0.6, sh = 0.03;
    pts.push(new THREE.Vector2(ri, -h));
    for (let i = 0; i <= 6; i++) { const a = -PI / 2 + (i / 6) * PI / 2; pts.push(new THREE.Vector2(r - sh + sh * Math.cos(a), -h + sh + sh * Math.sin(a))); }
    for (let i = 0; i <= 6; i++) { const a = (i / 6) * PI / 2; pts.push(new THREE.Vector2(r - sh + sh * Math.cos(a), h - sh + sh * Math.sin(a))); }
    pts.push(new THREE.Vector2(ri, h));
    mesh(wg, new THREE.LatheGeometry(pts, 26), rub, [0, 0, 0], [0, 0, PI / 2]);
    mesh(wg, new THREE.CylinderGeometry(ri, ri, w - 0.02, 18), rimM, [0, 0, 0], [0, 0, PI / 2]);
    mesh(wg, new THREE.CylinderGeometry(ri * 0.35, ri * 0.35, w + 0.01, 10), steelM, [0, 0, 0], [0, 0, PI / 2]);
    for (const k of [0, 1]) mesh(wg, boxG(w + 0.004, 0.022, ri * 1.7), steelM, [0, 0, 0], [k * PI / 2, 0, 0]); // spokes so the spin reads
    wheels.push({ g: wg, r, front: z > 0 });
  }
  return { g, wheel, wheels, body };
}
const K = {
  daz: makeKart(0x2ab04a), maisie: makeKart(0xe85a9a), blue: makeKart(KID_COL.blue),
  yellow: makeKart(KID_COL.yellow), orange: makeKart(KID_COL.orange), purple: makeKart(KID_COL.purple),
};

// ───────────── the race: every kart's distance along the track is precomputed by integration ─────────────
// Daz starts on the back row and carves through the field, hitting every kid on the way:
// Purple (launch), Orange (rear-ended into Hairpin East), Blue (into the tyres), Yellow (side-swiped out of the chicane),
// Maisie (squeezed against the pit wall in front of Kyle), then Purple again as he laps her.
const T0 = 13.6, FIN = 30.3, FINISH_S = LINE_S + 2 * LAP;
const DT = 1 / 200, TMAX = 62, NT = Math.ceil((TMAX - 10) / DT) + 1;
const ti = (t) => (t - 10) / DT;
function tab(arr, t) { const x = clamp(ti(t), 0, NT - 1), i = Math.floor(x), u = x - i; return i >= NT - 1 ? arr[NT - 1] : lerp(arr[i], arr[i + 1], u); }
const [HE0_, HE1_] = TRACK.marks;
function cornerAt(s) {
  const m = ((s % LAP) + LAP) % LAP, [HE0, HE1, BS1, HW1] = TRACK.marks;
  const c = (a, b) => sseg(m, a - 4, a + 1) * (1 - sseg(m, b - 1, b + 3));
  const cw = (a, b) => { const mm = m < 20 ? m + LAP : m; return sseg(mm, a - 4, a + 1) * (1 - sseg(mm, b - 1, b + 3)); }; // Hairpin West exits across the lap wrap
  return { hair: Math.max(c(HE0, HE1), cw(BS1, HW1)), chic: c(HE1 + CHIC_S0, HE1 + CHIC_S1) };
}
const vAt = (s, V) => { const c = cornerAt(s); return V * (1 - 0.3 * c.hair - 0.08 * c.chic); };
function integrate(s0, V, f) {
  const a = new Float32Array(NT); let s = s0;
  for (let i = 0; i < NT; i++) {
    const t = 10 + i * DT; a[i] = s;
    if (t >= T0) s += DT * vAt(s, V) * smooth((t - T0) / 1.6) * f(t);
  }
  return a;
}
const crossT = (arr, sTarget) => { for (let i = 1; i < NT; i++) if (arr[i] >= sTarget) return 10 + (i - 1 + (sTarget - arr[i - 1]) / Math.max(1e-6, arr[i] - arr[i - 1])) * DT; return 1e9; };
function solve(fn, lo, hi, target) { for (let k = 0; k < 44; k++) { const m = (lo + hi) / 2; if (fn(m) < target) lo = m; else hi = m; } return (lo + hi) / 2; }
const dip = (t, T, a, hold = 0.3) => 1 - a * sseg(t, T - 0.05, T + 0.05) * (1 - sseg(t, T + hold, T + hold + 0.45));

// where each hit happens, as a distance along Daz's run (Purple at the launch is a time)
const GLOAT = [25.1, 25.5, 26.6, 27.2];
const HIT_AT = { orange: HE0_ - 1.2, blue: HE0_ + 5.5, yellow: HE1_ + 21.5, maisie: LAP + LINE_S - 3.0, purple2: LAP + HE0_ + 12 };
const H = { purple: T0 + 0.8 };
const DAZ_S0 = 5.0;
let VRACE = 12, S_DAZ0 = null;
const dazDip = (t) => dip(t, H.purple, 0.25) * dip(t, H.orange, 0.4) * dip(t, H.blue, 0.3) * dip(t, H.yellow, 0.3) * dip(t, H.maisie, 0.22) * dip(t, H.purple2, 0.6, 0.35)
  * (1 - 0.5 * sseg(t, GLOAT[0], GLOAT[1]) * (1 - sseg(t, GLOAT[2], GLOAT[3]))); // turning round to gloat
for (const k in HIT_AT) H[k] = 1e9;
for (let it = 0; it < 4; it++) { // hit times depend on Daz's run and his run dips at the hits: iterate to a fixed point
  let lo = 8, hi = 22; for (let k = 0; k < 40; k++) { const m = (lo + hi) / 2; if (crossT(integrate(DAZ_S0, m, dazDip), FINISH_S) > FIN) lo = m; else hi = m; }
  VRACE = (lo + hi) / 2; S_DAZ0 = integrate(DAZ_S0, VRACE, dazDip);
  for (const k in HIT_AT) H[k] = crossT(S_DAZ0, HIT_AT[k]);
}
const S_NOM = integrate(DAZ_S0, VRACE, () => 1);
const T_HIT = H.blue, T_CHIC = crossT(S_DAZ0, HE1_ + (CHIC_S0 + CHIC_S1) / 2), T_TAP = H.purple2;

// a victim: runs at `base` until the hit, is shoved, stops dead for `stall` s, then rejoins at `after`
const victimF = (T, base, stall, after, carry = 0.35) => (t) => t < T ? base
  : t < T + stall ? base * Math.max(0, 1 - (t - T) / carry)
  : after * smooth((t - T - stall) / 0.9);
// grid: (s, lateral offset); + offset = the inside of the loop
const GRID = { maisie: [11, 1.0], yellow: [11, -1.0], orange: [8, 1.0], blue: [8, -1.0], purple: [5, 1.0], daz: [5, -1.0] };
const gapAt = (name, T, gap) => tab(S_DAZ0, T) + gap; // victim's distance at the hit: ahead (+) or behind (-) Daz
function victim(name, T, gap, stall, after, sTarget, tTarget, carry = 0.35) {
  const s0 = GRID[name][0];
  const base = solve((b) => tab(integrate(s0, VRACE, victimF(T, b, 1e9, 0, carry)), T), 0.05, 1.6, gapAt(name, T, gap));
  if (sTarget == null) return { base, after, s: integrate(s0, VRACE, victimF(T, base, stall, after, carry)) };
  const af = solve((a) => -crossT(integrate(s0, VRACE, victimF(T, base, stall, a, carry)), sTarget), 0.3, 1.8, -tTarget);
  return { base, after: af, s: integrate(s0, VRACE, victimF(T, base, stall, af, carry)) };
}
const VIC = {
  orange: victim('orange', H.orange, 1.5, 1.7, 0, FINISH_S, 32.8, 0.8),
  blue: victim('blue', H.blue, -0.25, 1.6, 0, FINISH_S, 32.4),
  yellow: victim('yellow', H.yellow, 0.15, 1.4, 0, FINISH_S, 31.5),
};
// Purple: barged on the launch, spins, then trundles; lapped and rear-ended on lap 2
const PUR_STALL = 1.5;
const PUR_B = solve((b) => tab(integrate(GRID.purple[0], VRACE, () => b), H.purple), 0.1, 1.2, tab(S_DAZ0, H.purple) - 0.15);
const purF = (fp) => (t) => t < H.purple ? PUR_B : t < H.purple + PUR_STALL ? PUR_B * Math.max(0, 1 - (t - H.purple) / 0.3)
  : fp * smooth((t - H.purple - PUR_STALL) / 1.0) * (t > T_TAP ? 1 - 0.15 * Math.exp(-(t - T_TAP) * 2) : 1);
const FP = solve((fp) => tab(integrate(GRID.purple[0], VRACE, purF(fp)), T_TAP), 0.1, 1.2, tab(S_DAZ0, T_TAP) - LAP + 2.25); // on the hairpin's inside line, so the centreline gap is longer than the real one
const S_PUR0 = integrate(GRID.purple[0], VRACE, purF(FP));
// Maisie: leads lap 1, gets squeezed at H.maisie, then reels him in to lose by a helmet
const M_K1 = 0.8, M_K2 = 1.12;             // shaken after the squeeze, then she comes at him
const maiF = (b, a2) => (t) => t < H.maisie ? b : t < H.maisie + 1.1 ? b * (1 - 0.75 * Math.sin(PI * (t - H.maisie) / 1.1)) : a2 * lerp(M_K1, M_K2, sseg(t, 26.8, 27.6)) * (t < 29.4 ? 1 : 0.985);
const M_BASE = solve((b) => tab(integrate(GRID.maisie[0], VRACE, maiF(b, b)), H.maisie), 0.5, 1.4, tab(S_DAZ0, H.maisie) + 0.35);
const M_AFTER = solve((a) => -crossT(integrate(GRID.maisie[0], VRACE, maiF(M_BASE, a)), FINISH_S), 0.6, 1.6, -(FIN + 0.035));
const S_MAI0 = integrate(GRID.maisie[0], VRACE, maiF(M_BASE, M_AFTER));
const dazLagFin = 0.035;

// after the flag each kart coasts to a stop (kids by the pit wall, Daz across the inside into the run-off tyres)
function withFinish(raw, finishS, stopX, pw = 2, minT = FIN) {
  let tc = crossT(raw, finishS); if (tc < minT) { finishS += LAP; tc = crossT(raw, finishS); }
  const vc = (tab(raw, tc + 0.01) - tab(raw, tc - 0.01)) / 0.02;
  const stopS = finishS + stopX;   // the line is at x = 0, so distance past the line = x
  const D = stopS - finishS, T = pw * D / Math.max(1, vc);   // s = D (1 - (1-u)^pw): leaves the line at full speed, stops dead at T
  const out = new Float32Array(NT);
  for (let i = 0; i < NT; i++) { const t = 10 + i * DT; out[i] = t < tc ? raw[i] : finishS + D * (1 - (1 - clamp((t - tc) / T)) ** pw); }
  return { s: out, tc, stopS, tStop: tc + T };
}
const RACE = {
  daz: withFinish(S_DAZ0, FINISH_S, 10.3, 3),
  maisie: withFinish(S_MAI0, FINISH_S, 12.6),
  yellow: withFinish(VIC.yellow.s, FINISH_S, 10.9),
  blue: withFinish(VIC.blue.s, FINISH_S, 7.1),
  orange: withFinish(VIC.orange.s, FINISH_S, 5.4),
  purple: withFinish(S_PUR0, LINE_S + LAP, 3.7),
};
const T_CROSS_M = RACE.maisie.tc;
const BLUE_STALL = [H.blue + 0.25, H.blue + 1.6];
// the bulge of the chicane, as an offset: adding it to a kart's offset drives it dead straight through
const chicBulge = (s) => { const m = ((s % LAP) + LAP) % LAP - HE1_; return m > CHIC_S0 - 1 && m < CHIC_S1 + 1 ? trackAt(s, 0, {}).z - 6 : 0; };
// lateral offsets (+ = inside)
function offOf(name, t) {
  const r = RACE[name], s = tab(r.s, t), done = t > r.tc;
  let o;
  switch (name) {
    case 'daz':
      o = keys([[T0 + 0.25, -1.0], [H.purple, 0.02], [H.purple + 0.6, 0.3], [H.orange - 0.9, 0.4], [H.orange + 0.1, 0.4], [H.orange + 0.4, -0.35], [H.blue - 0.05, -0.87], [H.blue + 0.5, -0.6],
        [T_CHIC - 1.3, 1.3], [H.yellow - 0.45, 1.3], [H.yellow, 0.12], [H.yellow + 0.6, -0.2], [H.maisie - 0.9, -0.55], [H.maisie, -0.62], [H.maisie + 0.7, -0.2],
        [T_TAP - 0.9, 1.92], [T_TAP, 1.95], [T_TAP + 0.32, -0.4], [T_TAP + 0.9, 0.4], [27.6, 0.6], [28.6, 1.15]], t, true);
      if (t > T_CHIC - 2.5 && t < T_CHIC + 2.5) o += chicBulge(s) * (1 - sseg(t, H.yellow - 0.45, H.yellow)); // straight over the kerbs, then swings out at Yellow
      if (done) o = lerp(1.15, 3.05, sseg(t, r.tc + 0.15, r.tc + 1.5));
      return o;
    case 'maisie':
      o = keys([[T0 + 0.2, 1.0], [T0 + 2.0, 0.6], [H.maisie - 2.5, 0.6], [H.maisie - 1.2, -1.62], [H.maisie, -1.62], [H.maisie + 0.25, -1.98], [H.maisie + 1.3, -1.3], [27.6, -1.0], [28.6, -1.15]], t, true);
      o += 0.12 * Math.sin((t - H.maisie) * 12) * Math.exp(-(t - H.maisie) * 3) * (t > H.maisie ? 1 : 0);
      break;
    case 'blue': o = keys([[T0 + 0.1, -1.0], [T0 + 1.5, -1.87], [H.blue, -1.87], [H.blue + 0.3, -2.55]], t, true); if (t > BLUE_STALL[1]) o = lerp(-2.55, -0.9, sseg(t, BLUE_STALL[1], BLUE_STALL[1] + 2.0)); break;
    case 'orange': o = keys([[T0 + 0.1, 1.0], [T0 + 2.0, 0.4], [H.orange, 0.4], [H.orange + 0.45, 2.2], [H.orange + 1.7, 2.2], [H.orange + 3.4, 0.6]], t, true); break;
    case 'yellow': o = keys([[T0 + 0.1, -1.0], [T0 + 2.0, -0.9], [H.yellow, -0.88], [H.yellow + 0.45, -2.35], [H.yellow + 1.4, -2.35], [H.yellow + 3.0, -0.6]], t, true); break;
    case 'purple':
      o = keys([[T0 + 0.1, 1.0], [H.purple, 1.0], [H.purple + 0.5, 2.15], [H.purple + PUR_STALL, 2.15], [H.purple + PUR_STALL + 1.5, 1.95]], t, true);
      if (t > T_TAP) o += 0.35 * Math.sin((t - T_TAP) * 9) * Math.exp(-(t - T_TAP) * 2.5);
      break;
  }
  if (done) o = lerp(o, -2.05, sseg(t, r.tc + 0.1, r.tStop - 0.1));
  return o;
}
// spins and wobbles after a hit (added to the direction of travel)
const spin = (t, T, amt, dur) => t > T ? amt * (1 - (1 - clamp((t - T) / dur)) ** 2) : 0;
const wob = (t, T, amp, f = 2.6, k = 1.2) => { const a = t - T; return a > 0 ? amp * Math.sin(Math.min(a, 1.2) * f) * Math.exp(-a * k) : 0; };
function yawExtra(name, t) {
  switch (name) {
    case 'purple': return spin(t, H.purple + 0.02, 2 * PI, 1.1) + wob(t, T_TAP, 0.3, 11, 2.2);
    case 'orange': return spin(t, H.orange + 0.02, 2 * PI, 1.3);
    case 'blue': return wob(t, H.blue + 0.25, 0.55);
    case 'yellow': return spin(t, H.yellow + 0.02, -2 * PI, 1.2);
    case 'maisie': return wob(t, H.maisie, -0.22, 9, 3);
    case 'daz': return wob(t, H.purple, -0.12, 10, 4) + wob(t, H.orange, 0.1, 10, 4) + wob(t, H.blue, -0.12, 10, 4) + wob(t, H.yellow, -0.15, 10, 4) + wob(t, H.maisie, -0.1, 10, 4) + wob(t, T_TAP, 0.12, 10, 4);
  }
  return 0;
}
// pose of a kart at time t: position, yaw (with lateral drift and bump wobble), speed
const _k = {};
function kartState(name, t) {
  const r = RACE[name];
  if (t > r.tStop) t = r.tStop; // parked
  const tt = Math.min(t, r.tStop - 0.04);
  const s = tab(r.s, t), o = offOf(name, t);
  trackAt(s, o, _k);
  const x = _k.x, z = _k.z;
  const a = trackAt(tab(r.s, tt - 0.04), offOf(name, tt - 0.04), {}), b = trackAt(tab(r.s, tt + 0.04), offOf(name, tt + 0.04), {});
  const v = t >= r.tStop ? 0 : Math.hypot(b.x - a.x, b.z - a.z) / 0.08;
  const ty = trackAt(s, o, {}).yaw, my = Math.hypot(b.x - a.x, b.z - a.z) > 1e-3 ? Math.atan2(b.x - a.x, b.z - a.z) : ty;
  let d = my - ty; while (d > PI) d -= 2 * PI; while (d < -PI) d += 2 * PI;
  let yaw = ty + d * clamp(v / 2.5);       // slow or shoved sideways: keep pointing down the track
  yaw += yawExtra(name, t);
  return { x, z, yaw, v, s, off: o, curv: curvAt(s) };
}

// ───────────── matrix helpers ─────────────
const _p = new THREE.Vector3(), _p2 = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _s = new THREE.Vector3();
const LM = (x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1));
function onParent(parent, local, out = new THREE.Matrix4()) { return out.multiplyMatrices(parent.matrixWorld, local); }
function lerpM(a, b, u, out = new THREE.Matrix4()) {
  a.decompose(_p, _q, _s); b.decompose(_p2, _q2, _s);
  _p.lerp(_p2, u); _q.slerp(_q2, u); return out.compose(_p, _q, _s.set(1, 1, 1));
}
function setM(obj, m) { obj.matrixAutoUpdate = false; obj.matrix.copy(m); }
// world matrix at a point, turned by yaw, then local euler (YXZ so pitch is applied after the heading)
const WM = (x, y, z, yaw, rx = 0, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, yaw, rz, 'YXZ')), new THREE.Vector3(1, 1, 1));
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const lerpAng = (a, b, u) => { const d = ((b - a) % (2 * PI) + 3 * PI) % (2 * PI) - PI; return a + d * u; };
const pulse = (t, at, w = 0.12) => Math.max(0, 1 - Math.abs(t - at) / w);
function mix(p, w, o) { if (w <= 0) return p; for (const k in o) p[k] = lerp(p[k], o[k], w); return p; }
const yawTo = (x0, z0, x1, z1) => Math.atan2(x1 - x0, z1 - z0);
const hop = (u) => 4 * u * (1 - u); // 0 → 1 → 0

// a polyline walked at constant speed per segment: [[t, x, z], ...]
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
  const moving = t > pts[0][0] && t < pts[pts.length - 1][0];
  let yaw;
  if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 0.02) yaw = Math.atan2(b[0] - a[0], b[1] - a[1]);
  else { const n = pts.length, [, x0, z0] = t <= pts[0][0] ? pts[0] : pts[n - 2], [, x1, z1] = t <= pts[0][0] ? pts[1] : pts[n - 1]; yaw = Math.atan2(x1 - x0, z1 - z0); }
  return { x, z, yaw, dist, moving, speed: Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.18 };
}
// walking / running pose from distance travelled
function gait(dist, speed, run = 0, step = 0.62) {
  const st = lerp(step, step * 1.55, run), amp = lerp(0.5, 0.85, run);
  const p = P.walk(dist / st * PI, amp * clamp(speed / 1.2, 0.35, 1), lerp(0.7, 0.95, run));
  mix(p, run, { spineX: 0.28, eLX: -1.35, eRX: -1.35 });
  return p;
}

// ───────────── props ─────────────
// chequered texture for the flag
const chkTex = (() => {
  const c = document.createElement('canvas'); c.width = 128; c.height = 96; const g = c.getContext('2d');
  for (let i = 0; i < 8; i++) for (let j = 0; j < 6; j++) { g.fillStyle = (i + j) % 2 ? '#111' : '#f6f6f6'; g.fillRect(i * 16, j * 16, 16, 16); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; return t;
})();
function makeCloth(w, h, nx, ny) {
  const geo = new THREE.PlaneGeometry(w, h, nx, ny);
  geo.translate(w / 2, -h / 2, 0); // hangs from its top-left corner
  const base = geo.attributes.position.array.slice();
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: chkTex, roughness: 0.75, side: THREE.DoubleSide }));
  m.castShadow = true; scene.add(m);
  return { m, base, w, h };
}
// wave: displacement along the cloth normal, growing with distance from the attached edge
function waveCloth(c, t, amp, freq, along = 'x') {
  const a = c.m.geometry.attributes.position.array;
  for (let i = 0; i < a.length; i += 3) {
    const x = c.base[i], y = c.base[i + 1];
    const d = along === 'x' ? x / c.w : -y / c.h;
    a[i] = x; a[i + 1] = y;
    a[i + 2] = amp * d * Math.sin(t * freq - d * 5.5 + (along === 'x' ? y * 3 : x * 4));
  }
  c.m.geometry.attributes.position.needsUpdate = true; c.m.geometry.computeVertexNormals();
}
const flag = (() => {
  const g = new THREE.Group(); scene.add(g);
  mesh(g, new THREE.CylinderGeometry(0.012, 0.012, 1.0, 8), std(0x222222, 0.4, 0.5), [0, 0.5, 0]);
  mesh(g, sphG(0.02, 8, 6), std(0xd8a521, 0.3, 0.8), [0, 1.0, 0]);
  return g;
})();
const flagCloth = makeCloth(0.62, 0.44, 12, 8);
const cape = makeCloth(0.72, 0.62, 10, 10); // the same flag, worn
const remote = (() => {
  const g = new THREE.Group(); scene.add(g);
  mesh(g, rboxG(0.06, 0.03, 0.12, 0.012), std(0x1a1a1c, 0.5), [0, 0, 0]);
  const btn = mesh(g, new THREE.CylinderGeometry(0.016, 0.016, 0.014, 16), new THREE.MeshStandardMaterial({ color: 0xd0101a, emissive: 0xff1010, emissiveIntensity: 0.25, roughness: 0.3 }), [0, 0.018, 0.02]);
  mesh(g, boxG(0.004, 0.004, 0.05), std(0x888888, 0.4, 0.8), [0.022, 0.03, -0.055], [0.4, 0, 0]); // aerial
  return { g, btn };
})();
const phone = (() => {
  const g = new THREE.Group(); scene.add(g);
  mesh(g, rboxG(0.075, 0.15, 0.012, 0.01), std(0x202024, 0.3, 0.3));
  mesh(g, new THREE.PlaneGeometry(0.066, 0.13), new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0x9ac8ff, emissiveIntensity: 0.9 }), [0, 0, -0.007], [0, PI, 0]).castShadow = false;
  return g;
})();
// a bottle of champagne: dark green glass, gold foil, cream label, a mushroom cork that pops off at the spray
const bottle = (() => {
  const g = new THREE.Group(); scene.add(g);
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x0f3a1c, roughness: 0.08, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.05 });
  const prof = [[0, 0], [0.036, 0], [0.043, 0.008], [0.044, 0.17], [0.04, 0.2], [0.028, 0.225], [0.017, 0.245], [0.0155, 0.29], [0.0175, 0.295], [0.0175, 0.302], [0, 0.302]];
  mesh(g, new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 28), glass);
  const foil = new THREE.MeshStandardMaterial({ color: 0xd9b04a, roughness: 0.28, metalness: 1 });
  mesh(g, new THREE.CylinderGeometry(0.0185, 0.022, 0.07, 20, 1, true), foil, [0, 0.27, 0]);                 // foil over the neck
  mesh(g, new THREE.CylinderGeometry(0.03, 0.035, 0.018, 20, 1, true), foil, [0, 0.231, 0]);                  // foil collar on the shoulder
  mesh(g, new THREE.CylinderGeometry(0.0451, 0.0451, 0.075, 28, 1, true, -1.1, 2.2), std(0xf3ead2, 0.5), [0, 0.1, 0]); // label
  mesh(g, new THREE.CylinderGeometry(0.0453, 0.0453, 0.01, 28, 1, true, -1.1, 2.2), foil, [0, 0.135, 0]);    // gold band on the label
  mesh(g, new THREE.CylinderGeometry(0.0453, 0.0453, 0.01, 28, 1, true, -1.1, 2.2), foil, [0, 0.065, 0]);
  mesh(g, sphG(0.011, 12, 8), new THREE.MeshStandardMaterial({ color: 0xb0122a, roughness: 0.4 }), [0, 0.1, 0.044], [0, 0, 0], [1, 1, 0.35]); // red seal on the label
  const corkM = std(0xc9a070, 0.85);
  const cork = new THREE.Group(); cork.position.set(0, 0.302, 0); g.add(cork);
  mesh(cork, new THREE.CylinderGeometry(0.014, 0.014, 0.02, 12), corkM, [0, 0.01, 0]);
  mesh(cork, sphG(0.02, 14, 8), corkM, [0, 0.026, 0], [0, 0, 0], [1, 0.7, 1]);
  mesh(cork, new THREE.CylinderGeometry(0.021, 0.021, 0.004, 14), foil, [0, 0.022, 0]);                       // the wire cage cap
  g.cork = cork;
  return g;
})();
// the cork once it pops: flies up and out on a ballistic arc
const flyCork = (() => { const c = bottle.cork.clone(); scene.add(c); c.visible = false; return c; })();
const cake = (() => {
  const g = new THREE.Group(); scene.add(g);
  mesh(g, new THREE.CylinderGeometry(0.2, 0.2, 0.025, 24), std(0xf0f0f0, 0.3, 0.4), [0, 0.0, 0]);
  mesh(g, new THREE.CylinderGeometry(0.16, 0.16, 0.12, 24), std(0xfff2e8, 0.6), [0, 0.07, 0]);
  mesh(g, new THREE.CylinderGeometry(0.163, 0.163, 0.03, 24), std(0xff7ab8, 0.5), [0, 0.12, 0]);
  const flameM = new THREE.MeshStandardMaterial({ color: 0xffd080, emissive: 0xffa030, emissiveIntensity: 3 });
  const flames = [];
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * 2 * PI;
    mesh(g, new THREE.CylinderGeometry(0.006, 0.006, 0.06, 6), std([0x3aa0ff, 0xffd030, 0xff5aa8][i % 3], 0.5), [Math.cos(a) * 0.11, 0.165, Math.sin(a) * 0.11]);
    const f = mesh(g, sphG(0.011, 8, 6), flameM, [Math.cos(a) * 0.11, 0.205, Math.sin(a) * 0.11], [0, 0, 0], [1, 1.7, 1]); f.castShadow = false; flames.push(f);
  }
  const light = new THREE.PointLight(0xffc080, 0, 3.5, 1.6); light.position.set(0, 0.3, 0); g.add(light);
  return { g, flames, light };
})();
// pop spray: instanced droplets, each on a ballistic path from where the bottle was when it left
const SPRAY0 = 43.8, SPRAY1 = 45.25, NSPRAY = 720;
const spray = new THREE.InstancedMesh(sphG(0.02, 7, 5), new THREE.MeshStandardMaterial({ color: 0xfff4d6, emissive: 0x3a3010, roughness: 0.1, transparent: true, opacity: 0.8 }), NSPRAY); // champagne foam
spray.castShadow = false; spray.frustumCulled = false; scene.add(spray);
const SPRAY_TAB = []; // [t, mouth xyz, dir xyz], filled on the first frame by posing Daz
// Daz's helmet comes off: reparent to the scene and drive it by matrix
scene.attach(daz.helmet);

// ───────────── timing ─────────────
const VOICE = [
  { name: 'daz-roar-slow', t: 0.1, d: 2.95, who: 'none', film: true, gain: 1.1 },
  { name: 'kyle-brief', t: 2.4, d: 4.47, who: 'kyle' },
  { name: 'daz-think', t: 7.6, d: 3.76, who: 'daz', thought: true, gain: 1.15 },
  { name: 'daz-pole', t: 25.15, d: 1.72, who: 'daz', gain: 1.1 },
  { name: 'daz-fyeah', t: 31.95, d: 2.4, who: 'daz', gain: 1.1 },
  { name: 'daz-roar2', t: 34.75, d: 1.75, who: 'daz' },
  { name: 'daz-roar', t: 37.0, d: 1.65, who: 'daz', gain: 1.1 },
  { name: 'daz-daddy', t: 45.4, d: 2.51, who: 'daz', gain: 1.1 },
  { name: 'kyle-over', t: 48.75, d: 1.33, who: 'kyle' },
  { name: 'maisie-birthday', t: 55.6, d: 3.0, who: 'maisie' },
];
const talking = (who, t) => VOICE.some((v) => !v.film && !v.thought && v.who === who && t >= v.t && t <= v.t + v.d);
const talkMouth = (who, t, base = 0.05) => talking(who, t) ? 0.25 + 0.35 * Math.abs(Math.sin(t * 17)) * (0.6 + 0.4 * Math.sin(t * 5.3)) : base;
const LAMP_T = [11.4, 11.8, 12.2, 12.6, 13.0];
const KISS = 39.8, YANK = 40.5, BUTTON = 51.5, LEVER = 54.0;
const ROW_OFF = { '-20': 54.3, '-12': 54.7, '-4': 55.1, '4': 55.5, '20': 55.9, '12': 59.15 };
const DOOR_SHUT = 58.95, HONOUR0 = 51.05;
const KP = { x: -0.6, y: 0.6, z: -9.65 };               // Kyle's marshal post
const KGROUND = [-0.85, -10.3];                          // where he waits for the knee slide
const ROW = { blue: -3.4, yellow: -2.7, maisie: -1.9, daz: -1.0, purple: -0.1, orange: 0.6 }, ROW_Z = -11.4;
const PODIUM_TOP = [6.0, 0.6, -11.5], PODIUM_2 = [5.08, 0.4, -11.5], PODIUM_3 = [6.92, 0.25, -11.5];
const MUM_GAL = [4.6, 3.15, -13.0], MUM_DOOR = [-6.0, -13.6], DOOR_IN = [-6.0, -14.5];
const KID_EXIT = { maisie: 33.2, yellow: 33.45, blue: 33.75, orange: 33.95 };

// Daz's paths
const D_RUN1 = [[32.75, 10.15, -3.75], [33.33, 9.6, -6.5], [33.83, 8.8, -8.75], [34.07, 7.9, -9.45], [34.4, 6.3, -9.45]];
const D_RUN2 = [[35.8, 6.3, -9.4], [36.35, 7.2, -10.5], [36.95, 5.8, -10.85]];
const SLIDE0 = 37.0, SLIDE1 = 38.8, SLIDE_X0 = 5.8, SLIDE_X1 = -0.3, SLIDE_Z = -10.85;
const slideX = (t) => lerp(SLIDE_X0, SLIDE_X1, 1 - (1 - clamp((t - SLIDE0) / (SLIDE1 - SLIDE0))) ** 2);
const D_RUN3 = [[40.75, -0.3, -10.85], [41.95, 5.6, -10.5]];
const D_RUN4 = [[48.8, 6.2, -10.45], [49.33, 8.6, -9.6], [49.59, 8.8, -8.4], [50.02, 9.6, -6.5], [50.6, 10.05, -3.75]];
// the lap of honour: off the run-off and round towards Hairpin East
const HONOUR = new THREE.CatmullRomCurve3([[10.3, -2.95], [10.9, -3.02], [11.5, -3.5], [12.3, -4.2], [13.4, -4.75], [14.8, -5.0], [16.4, -4.5], [17.8, -3.4]].map(([x, z]) => V3(x, 0, z)));
const HONOUR_L = HONOUR.getLength();
function honourD(t) {
  const a = t - HONOUR0;
  if (a <= 0) return 0;
  if (a < 0.5) return 0.5 * 6.4 * a * a;                   // 0 → 3.2 m/s
  if (a < 1.1) { const b = a - 0.5; return 0.8 + 3.2 * b - 0.5 * (2.6 / 0.6) * b * b; } // the button: 3.2 → 0.6
  return 0.8 + 1.14 + 0.6 * (a - 1.1) + 0.05 * Math.sin((a - 1.1) * 6) * 0;
}
function honourState(t) {
  const d = honourD(t), u = clamp(d / HONOUR_L);
  const p = HONOUR.getPointAt(u), tg = HONOUR.getTangentAt(u);
  const yaw = lerpAng(PI / 2, Math.atan2(tg.x, tg.z), clamp(d / 0.6));
  const v = (honourD(t + 0.02) - honourD(t - 0.02)) / 0.04;
  return { x: p.x, z: p.z, yaw, v, s: RACE.daz.stopS + d, curv: 0 };
}

// ───────────── karts ─────────────
function kartAt(name, t) {
  if (name === 'daz' && t > HONOUR0) return honourState(t);
  return kartState(name, t);
}
const steerOf = (name, t) => {
  const a = kartAt(name, t - 0.06), b = kartAt(name, t + 0.06);
  let d = b.yaw - a.yaw; while (d > PI) d -= 2 * PI; while (d < -PI) d += 2 * PI;
  return clamp(d / 0.12 * 0.32, -0.7, 0.7);
};
const SEAT_Z = -0.22, SEAT_HIP = 0.29;
const seatXZ = (k, dz = SEAT_Z, dx = 0) => [k.x + Math.sin(k.yaw) * dz + Math.cos(k.yaw) * dx, k.z + Math.cos(k.yaw) * dz - Math.sin(k.yaw) * dx];
function seatPose(big, steer = 0) {
  const p = P0();
  Object.assign(p, big ? { lLX: -1.95, lRX: -1.95, kL: 1.75, kR: 1.75, lLZ: 0.38, lRZ: -0.38 } : { lLX: -1.4, lRX: -1.4, kL: 0.55, kR: 0.55, lLZ: 0.08, lRZ: -0.08 });
  Object.assign(p, { fL: 0.3, fR: 0.3, spineX: -0.08, aLX: -0.9, aRX: -0.9, eLX: -0.45, eRX: -0.45, aLZ: -0.14, aRZ: 0.14 });
  p.aLX += steer * 0.35; p.aRX -= steer * 0.35; p.spineZ = -steer * 0.12; p.headZ = steer * 0.08;
  return p;
}
// bumps: kerbs at the chicane, the hits
function kartBump(name, t) {
  let b = 0;
  if (name === 'daz') b += 0.025 * Math.abs(Math.sin(t * 61)) * (sseg(t, T_CHIC - 0.45, T_CHIC - 0.35) * (1 - sseg(t, T_CHIC + 0.35, T_CHIC + 0.45)));
  for (const [v, T] of HIT_LIST) if (name === 'daz' || name === v) b += 0.035 * pulse(t, T, 0.08);
  if (t > 7.5 && t < T0) b += 0.004 * Math.sin(t * 90 + name.length); // engines idling on the grid
  return b;
}
const HIT_LIST = [['purple', H.purple], ['orange', H.orange], ['blue', H.blue], ['yellow', H.yellow], ['maisie', H.maisie], ['purple', T_TAP]];

// ───────────── Daz ─────────────
function dazState(t) {
  let x, z, y = 0, yaw, p, seat = false, visor = 0, kart = null;
  if (t < 7.5) { // 1: the briefing; chest out, bouncing on his toes
    x = ROW.daz; z = ROW_Z; yaw = 0; p = P.stand();
    p.hipDrop = -0.02 * Math.abs(Math.sin(t * 4.2)); p.spineX = -0.08; p.headX = -0.12;
    mix(p, 1, { aLX: -0.05, aLZ: 0.28, eLX: -0.6, aRZ: -0.28, eRX: -0.6 }); // hands on hips-ish
    const fg = sseg(t, 6.55, 6.75) * (1 - sseg(t, 7.3, 7.5));
    mix(p, fg, { aLX: -1.45, aRX: -1.45, eLX: -0.05, eRX: -0.05, aLZ: -0.05, aRZ: 0.05, spineY: -0.15, headZ: 0.12 });
    p.aLX -= 0.18 * pulse(t, 6.85, 0.1) + 0.18 * pulse(t, 7.1, 0.1); p.aRX -= 0.18 * pulse(t, 6.85, 0.1) + 0.18 * pulse(t, 7.1, 0.1);
    p.mouth = 0.12 + 0.2 * fg; p.brow = -0.3; visor = -1.25;
    p.headY = 0.12;
  } else if (t < 31.7) { // in the kart
    kart = kartAt('daz', t); seat = true;
    { const sp = seatXZ(kart); x = sp[0]; z = sp[1]; yaw = kart.yaw; }
    p = seatPose(true, steerOf('daz', t));
    visor = t < 10.78 ? -1.25 : lerp(-1.25, 0, sseg(t, 10.78, 10.88));
    // 2: the thought ("Five kids. Two laps. No mercy."): looks down at tiny Purple beside him, then up the grid; slow nod
    const atP = sseg(t, 7.65, 7.95) * (1 - sseg(t, 8.55, 8.85));
    p.headY -= 0.85 * atP; p.headX += 0.3 * atP;
    const ahead = sseg(t, 8.7, 9.0) * (1 - sseg(t, 10.5, 10.7));
    p.headX += (-0.08 + 0.06 * Math.sin((t - 8.7) * 5)) * ahead; p.spineX += 0.08 * ahead;
    mix(p, sseg(t, 9.4, 9.6) * (1 - sseg(t, 10.3, 10.5)), { aLX: -1.0, aRX: -1.0, eLX: -1.5, eRX: -1.5, aLZ: -0.35, aRZ: 0.35 }); // cracks his knuckles
    mix(p, sseg(t, 10.6, 10.78) * (1 - sseg(t, 10.95, 11.15)), { aRX: -2.6, eRX: -0.9, aRZ: 0.2 }); // visor slap
    p.mouth = 0.02;
    // revs on the grid: hunched, grinning
    if (t > 11 && t < T0) { p.spineX = 0.18 + 0.03 * Math.sin(t * 9); }
    // every hit: shoulder into them, elbow out (+1 = victim on his right)
    for (const [T, side] of [[H.purple, 1], [H.blue, -1], [H.yellow, -1], [H.maisie, -1]]) {
      const w = pulse(t, T, 0.3);
      p.spineZ -= side * 0.22 * w;
      if (side > 0) mix(p, w, { aRZ: -0.9, eRX: -1.4 }); else mix(p, w, { aLZ: 0.9, eLX: -1.4 });
    }
    for (const T of [H.orange, T_TAP]) p.spineX += 0.28 * pulse(t, T + 0.05, 0.2); // rear-enders: thrown forward
    // 5: turns round to gloat, finger up — "Daddy's on POLE!"
    const g = sseg(t, 24.95, 25.25) * (1 - sseg(t, 26.75, 27.05));
    mix(p, g, { spineY: 0.65, headY: 1.25, headX: -0.15, aRX: -2.75, eRX: -0.1, aRZ: -0.1, spineX: -0.15 });
    if (g > 0) p.aRZ += 0.12 * Math.sin(t * 12) * g;
    // 6: realises; hunched and furious to the line, head thrust over the line
    const hunch = sseg(t, 27.1, 27.6) * (1 - sseg(t, 30.45, 30.7));
    mix(p, hunch, { spineX: 0.42, headX: -0.25, brow: 1 });
    p.headX += 0.35 * pulse(t, 30.3, 0.2) * 0; p.spineX += 0.25 * sseg(t, 29.9, 30.25) * (1 - sseg(t, 30.4, 30.7));
    // over the line: both arms up while it coasts
    const up = sseg(t, 30.55, 30.8);
    mix(p, up, { aLX: -2.9, aRX: -2.9, aLZ: 0.35, aRZ: -0.35, eLX: -0.2, eRX: -0.2, spineX: -0.2, headX: -0.3, mouth: 0.9, brow: -0.2 });
    if (t > 30.6) p.mouth = 0.85;
  } else if (t < D_RUN1[0][0]) { // 7a: stands up in the moving kart, helmet off, GET IN!, leaps out
    kart = kartAt('daz', t);
    const sp = seatXZ(kart, -0.18);
    const st = sseg(t, 31.7, 31.95), out = seg(t, 32.48, D_RUN1[0][0]);
    yaw = kart.yaw;
    p = blend(seatPose(true), P.stand(), st);
    seat = 1 - st;
    x = sp[0]; z = sp[1]; y = 0.16 * st;
    // helmet off over 31.85 – 32.05
    const hl = Math.sin(seg(t, 31.82, 32.08) * PI);
    mix(p, hl, { aLX: -2.9, aRX: -2.9, eLX: -1.2, eRX: -1.2, aLZ: 0.2, aRZ: -0.2 });
    // fists, pumping
    const pump = sseg(t, 32.08, 32.15);
    mix(p, pump, { aLX: -2.6 + 0.35 * Math.sin(t * 14), aRX: -2.6 - 0.35 * Math.sin(t * 14), eLX: -0.9, eRX: -0.9, aLZ: 0.5, aRZ: -0.5, spineX: -0.25, headX: -0.35, brow: 0.8 });
    p.mouth = talking('daz', t) ? 0.75 + 0.2 * Math.sin(t * 20) : 0.6;
    if (out > 0) { // leap left, over the side pod
      const [lx, lz] = [D_RUN1[0][1], D_RUN1[0][2]];
      x = lerp(sp[0], lx, out); z = lerp(sp[1], lz, out); y = lerp(0.16, 0, out) + 0.35 * hop(out);
      yaw = lerpAng(kart.yaw, yawTo(sp[0], sp[1], D_RUN1[1][1], D_RUN1[1][2]), out);
      mix(p, out, { lLX: -0.9, kL: 1.3, lRX: 0.3, kR: 0.6 });
    }
  } else if (t < 34.4) { // run to the catch fence
    const a = pathAt(D_RUN1, t); x = a.x; z = a.z; yaw = a.yaw;
    p = gait(a.dist, a.speed, 1); p.mouth = talkMouth('daz', t, 0.5); p.brow = 0.6;
    mix(p, 1, { aLX: -2.4 + 0.3 * Math.sin(t * 15), aLZ: 0.3, eLX: -0.6 }); // one fist in the air
  } else if (t < 35.8) { // 7b: up the fence, shaking it like a caged animal, roaring
    const up = sseg(t, 34.4, 34.6), dn = sseg(t, 35.55, 35.8);
    x = 6.3 + 0.04 * Math.sin(t * 21) * (t > 34.7 && t < 35.5 ? 1 : 0); z = lerp(-9.45, -9.12, up * (1 - dn)) - 0.2 * dn;
    y = lerp(0, 0.72, up) * (1 - dn) + 0.25 * hop(seg(t, 34.4, 34.6)) * (1 - up);
    yaw = 0;
    p = P.stand();
    const sh = t > 34.7 && t < 35.5 ? Math.sin(t * 21) : 0;
    mix(p, up * (1 - dn), { aLX: -2.7, aRX: -2.7, aLZ: 0.55 + 0.1 * sh, aRZ: -0.55 + 0.1 * sh, eLX: -0.5, eRX: -0.5, lLX: -0.55, lRX: -0.35, kL: 1.0, kR: 0.8, lLZ: 0.25, lRZ: -0.25, headX: -0.35 });
    p.spineZ = 0.12 * sh; p.spineX = -0.1;
    p.mouth = talkMouth('daz', t, 0.3); if (talking('daz', t)) p.mouth = 0.85 + 0.1 * Math.sin(t * 25); p.brow = 0.9;
    if (dn > 0) { mix(p, dn, { aLX: -0.3, aRX: -0.3, lLX: -0.3, lRX: -0.3, kL: 0.5, kR: 0.5 }); yaw = lerpAng(0, PI * 0.8, dn); }
  } else if (t < SLIDE0) { // run-up into the knee slide
    const a = pathAt(D_RUN2, t); x = a.x; z = a.z; yaw = a.yaw;
    p = gait(a.dist, Math.max(a.speed, 2.2), 1);
    const kn = sseg(t, 36.85, 37.0);
    mix(p, kn, kneelSlide(t));
    if (t > 36.95) { x = SLIDE_X0; z = SLIDE_Z; yaw = -PI / 2; }
  } else if (t < 38.8) { // 8a: the knee slide
    x = slideX(t); z = SLIDE_Z; yaw = -PI / 2;
    p = kneelSlide(t);
  } else if (t < 40.75) { // 8b: up; the kiss; the flag
    x = SLIDE_X1; z = SLIDE_Z; yaw = -PI / 2;
    p = blend(kneelSlide(38.8), P.stand(), sseg(t, 38.8, 39.25));
    const kiss = sseg(t, 39.3, 39.55) * (1 - sseg(t, 40.1, 40.3));
    mix(p, kiss, { aLX: -1.75, aRX: -1.75, eLX: -0.75, eRX: -0.75, aLZ: -0.25, aRZ: 0.25, spineX: 0.38, headX: 0.25, mouth: 0.0, eyeS: -0.4 });
    x -= 0.12 * kiss;
    p.mouth = kiss > 0.5 ? 0.02 + 0.1 * pulse(t, KISS, 0.08) : 0.45;
    // grabs the flag off Kyle's pole
    const yk = Math.sin(seg(t, 40.32, 40.7) * PI);
    mix(p, yk, { aRX: -1.2, eRX: -0.2, aRZ: 0.35, spineY: -0.3 });
    // throws it round his shoulders
    mix(p, sseg(t, 40.55, 40.7), { aLX: -2.2, aRX: -2.2, eLX: -1.8, eRX: -1.8, aLZ: 0.35, aRZ: -0.35 });
    p.brow = -0.3;
  } else if (t < 41.95) { // run to the podium, cape out
    const a = pathAt(D_RUN3, t); x = a.x; z = a.z; yaw = a.yaw;
    p = gait(a.dist, a.speed, 1);
    mix(p, sseg(t, 40.75, 40.95), { aLX: -2.6 + 0.2 * Math.sin(t * 13), aRX: -2.6 - 0.2 * Math.sin(t * 13), aLZ: 0.4, aRZ: -0.4, eLX: -0.4, eRX: -0.4 });
    p.mouth = 0.7;
  } else if (t < 48.5) { // 9: the podium
    const j = seg(t, 41.95, 42.3);
    x = lerp(5.6, PODIUM_TOP[0], j); z = lerp(-10.5, PODIUM_TOP[2], j); y = lerp(0, PODIUM_TOP[1], j) + 0.45 * hop(j);
    yaw = lerpAng(D_RUN3.length ? PI / 2 : 0, 0, sseg(t, 41.95, 42.25));
    p = P.stand();
    if (j < 1) mix(p, hop(j), { lLX: -0.9, kL: 1.4, lRX: -0.6, kR: 1.0, aLX: -2.6, aRX: -2.6 });
    // lands, arms up
    const land = sseg(t, 42.3, 42.45);
    mix(p, land * (1 - sseg(t, 42.6, 42.8)), { aLX: -2.9, aRX: -2.9, aLZ: 0.45, aRZ: -0.45, eLX: -0.1, eRX: -0.1, headX: -0.25, mouth: 0.8 });
    // takes Maisie's pop with his right hand (she is on his right)
    const take = sseg(t, 42.7, 42.95);
    mix(p, take * (1 - sseg(t, 43.05, 43.2)), { aRX: -0.9, aRZ: -0.75, eRX: -0.3, spineY: -0.35, headY: -0.6 });
    // shake it
    const shk = sseg(t, 43.1, 43.2) * (1 - sseg(t, 43.75, 43.85));
    mix(p, shk, { aRX: -1.3 + 0.45 * Math.sin(t * 34), eRX: -1.3 + 0.4 * Math.sin(t * 34), aRZ: -0.1, headX: -0.1, mouth: 0.55 });
    // spray: arm out, sweeping across everyone
    const spr = sseg(t, 43.75, 43.85) * (1 - sseg(t, SPRAY1, SPRAY1 + 0.2));
    const sw = Math.sin((t - SPRAY0) * 3.1);
    mix(p, spr, { aRX: -1.75, eRX: -0.25, aRZ: 0.1, spineY: 0.55 * sw, headY: 0.35 * sw, spineX: -0.12, aLX: -2.6, aLZ: 0.5, eLX: -0.6, mouth: 0.8, brow: -0.2 });
    // "WHO'S THE DADDY?!" — arms wide, chest out
    const dd = sseg(t, 45.35, 45.6);
    mix(p, dd, { aLX: -0.2, aRX: -0.2, aLZ: 2.25, aRZ: -2.25, eLX: -0.2, eRX: -0.2, spineX: -0.22, headX: -0.32, spineY: 0, headY: 0, brow: 0.5 });
    if (dd > 0.5) { p.aLZ += 0.12 * Math.sin(t * 8); p.aRZ -= 0.12 * Math.sin(t * 8); p.mouth = talkMouth('daz', t, 0.5); }
    // then thumbs to chest, nodding
    mix(p, sseg(t, 47.85, 48.1), { aLX: -0.6, aRX: -0.6, aLZ: -0.4, aRZ: 0.4, eLX: -2.0, eRX: -2.0, headX: 0.12 * Math.sin(t * 9), spineX: -0.15 });
    if (t > 48.1) p.mouth = 0.35;
  } else if (t < 50.6) { // 10a: hops down, sprints for the kart
    if (t < 48.8) {
      const j = seg(t, 48.5, 48.8);
      x = lerp(PODIUM_TOP[0], 6.2, j); z = lerp(PODIUM_TOP[2], -10.45, j); y = lerp(PODIUM_TOP[1], 0, j) + 0.25 * hop(j); yaw = 0.4;
      p = P.stand(); mix(p, hop(j), { lLX: -0.6, kL: 1.0, kR: 0.6 });
    } else {
      const a = pathAt(D_RUN4, t); x = a.x; z = a.z; yaw = a.yaw;
      p = gait(a.dist, a.speed, 1); p.mouth = 0.4;
      mix(p, sseg(t, 48.8, 49.0), { aLX: -2.5 + 0.2 * Math.sin(t * 14), aLZ: 0.3 });
    }
  } else { // 10: in the kart for the lap of honour, which goes very wrong
    kart = kartAt('daz', t);
    const into = sseg(t, 50.6, 51.0);
    const sp = seatXZ(kart);
    seat = into;
    p = blend(P.stand(), seatPose(true, t > HONOUR0 ? steerOf('daz', t) : 0), into);
    x = lerp(D_RUN4[4][1], sp[0], into); z = lerp(D_RUN4[4][2], sp[1], into); y = 0.25 * hop(seg(t, 50.6, 51.0)) * (1 - into);
    yaw = lerpAng(PI / 2 + 0.4, kart.yaw, into);
    // waves to the crowd as it pulls away
    const wv = sseg(t, 51.0, 51.15) * (1 - sseg(t, 51.55, 51.75));
    mix(p, wv, { aLX: -2.75, aLZ: 0.4 + 0.25 * Math.sin(t * 13), eLX: -0.3, headX: -0.15, mouth: 0.7 });
    // the button: it dies under him. looks down, bangs the wheel, rocks it, slumps
    const dead = sseg(t, 51.65, 51.9);
    mix(p, dead, { headX: 0.38, spineX: 0.15, brow: -0.6, eyeS: 0.35, mouth: 0.3 });
    const bang = pulse(t, 52.45, 0.12) + pulse(t, 52.9, 0.12) + pulse(t, 53.3, 0.12);
    p.aLX -= 0.5 * bang; p.aRX -= 0.5 * bang; p.spineX += 0.2 * bang;
    const rock = t > 53.5 ? Math.sin((t - 53.5) * 7) * (1 - sseg(t, 55.5, 56.5)) : 0;
    p.spineX += 0.22 * Math.max(0, rock) * sseg(t, 53.5, 53.8);
    mix(p, sseg(t, 56.3, 57.2), { spineX: -0.22, headX: -0.1, aLX: -0.7, aRX: -0.7, brow: -0.8, mouth: 0.05, eyeS: 0 });
  }
  if (p.mouth === 0 && talking('daz', t)) p.mouth = talkMouth('daz', t);
  return { x, y, z, yaw, pose: p, seat, visor, kart };
}
function kneelSlide(t) {
  const p = P0();
  Object.assign(p, { lLX: 0.05, lRX: 0.05, kL: 1.62, kR: 1.62, fL: 0.6, fR: 0.6, lLZ: 0.12, lRZ: -0.12,
    spineX: -0.38, headX: -0.42, aLX: -0.5, aRX: -0.5, aLZ: 1.25, aRZ: -1.25, eLX: -0.35, eRX: -0.35, brow: 0.8, mouth: 0.95, eyeS: 0.1 });
  p.aLZ += 0.08 * Math.sin(t * 9); p.aRZ -= 0.08 * Math.sin(t * 9);
  return p;
}

// ───────────── Maisie and the kids ─────────────
const KID_SPOT = { // where they end up for the podium
  maisie: { pos: PODIUM_2, path: [[38.9, 12.6, -7.25], [40.1, 9.2, -7.55], [40.6, 8.8, -9.3], [41.7, 5.6, -10.45]] },
  yellow: { pos: PODIUM_3, path: [[38.9, 10.9, -7.25], [39.75, 9.0, -7.7], [40.3, 8.8, -9.3], [41.3, 7.5, -10.45]] },
  blue: { pos: [4.05, 0, -10.75], path: [[38.95, 7.1, -7.25], [39.6, 8.55, -7.7], [40.25, 8.75, -9.35], [42.0, 4.05, -10.75]] },
  orange: { pos: [8.0, 0, -10.7], path: [[39.0, 5.4, -7.25], [40.35, 8.5, -7.7], [40.95, 8.75, -9.35], [41.6, 8.0, -10.7]] },
};
// to the party room
const KID_DOOR = {
  blue: [[48.6, 4.05, -10.75], [52.0, -1.0, -11.65], [54.6, -5.4, -13.1], [55.15, DOOR_IN[0], DOOR_IN[1]]],
  orange: [[48.75, 8.0, -10.7], [52.4, 1.6, -11.6], [54.9, -5.3, -13.0], [55.45, DOOR_IN[0], DOOR_IN[1]]],
  yellow: [[48.8, 6.92, -11.0], [52.6, 1.0, -11.55], [55.25, -5.2, -13.0], [55.8, DOOR_IN[0], DOOR_IN[1]]],
  maisie: [[48.75, 5.2, -10.6], [52.4, -0.5, -11.7], [55.0, -5.25, -12.85]],
};
function kidState(name, t) {
  const r = name === 'maisie' ? maisie : KID[name];
  let x, z, y = 0, yaw, p, seat = false, visor = -1.2, kart = null, visible = true;
  const big = false;
  if (t < 7.5) { // the briefing
    x = ROW[name]; z = ROW_Z; yaw = 0; p = P.stand();
    if (name === 'maisie') { mix(p, 1, { aLX: -0.55, aRX: -0.55, eLX: -1.9, eRX: -1.9, aLZ: -0.35, aRZ: 0.35 }); p.headY = 0.5 * sseg(t, 6.6, 6.9); p.brow = -0.2 * sseg(t, 6.6, 6.9); }
    else { p.headX = 0.03 * Math.sin(t * 2 + r.scale * 9); p.headY = 0.15 * Math.sin(t * 0.7 + ROW[name]); }
    if (name === 'purple') mix(p, 1, { aLX: -0.3, eLX: -1.2, aLZ: -0.2 });
    return { x, y, z, yaw, pose: p, seat, visor, kart, visible };
  }
  const exit = KID_EXIT[name] ?? 1e9;
  if (t < exit + 0.55) {
    kart = kartAt(name, t);
    p = seatPose(big, steerOf(name, t)); seat = true;
    { const sp = seatXZ(kart); x = sp[0]; z = sp[1]; yaw = kart.yaw; }
    visor = t < 10.8 ? -1.2 : lerp(-1.2, 0, sseg(t, 10.8, 10.95));
    if (name === 'maisie') {
      mix(p, sseg(t, 11.0, 11.3) * (1 - sseg(t, T0, T0 + 0.5)), { spineX: 0.2, headX: -0.1 }); // on pole, leaning on the wheel
      mix(p, sseg(t, 27.4, 27.9) * (1 - sseg(t, 30.4, 30.8)), { spineX: 0.35, headX: -0.2 });
      if (t > 30.5) mix(p, sseg(t, 30.5, 31.0), { spineX: -0.15, headX: 0.15, aLX: -0.6, aRX: -0.6 }); // deflates
    }
    // hit: arms fly up, head snaps about
    for (const [v, T] of HIT_LIST) if (v === name) { const a = t - T; if (a > 0 && a < 1.6) { const w = Math.exp(-a * 2); mix(p, w, { aLX: -2.6, aRX: -2.5, aLZ: 0.6, aRZ: -0.6, eLX: -0.3, eRX: -0.3 }); p.headZ = 0.22 * Math.sin(a * 14) * w; p.spineX -= 0.2 * w; } }
    // after a hit, the angry fist shaken at him
    for (const [v, T] of HIT_LIST) if (v === name && name !== 'maisie') { const w = sseg(t, T + 1.0, T + 1.25) * (1 - sseg(t, T + 2.2, T + 2.5)); mix(p, w, { aRX: -2.4 + 0.3 * Math.sin(t * 16), eRX: -1.2, aRZ: -0.3 }); }
    if (t > exit) { // climb out on the track side
      const u = seg(t, exit, exit + 0.55), sp = seatXZ(kart);
      const ox = kart.x, oz = -7.25;
      x = lerp(sp[0], ox, u); z = lerp(sp[1], oz, u); y = 0.18 * hop(u) + lerp(0.0, 0, u);
      yaw = lerpAng(kart.yaw, PI, u);
      p = blend(p, P.stand(), sseg(t, exit, exit + 0.45));
      visor = lerp(0, -1.2, u);
      return { x, y, z, yaw, pose: p, seat: 1 - sseg(t, exit, exit + 0.45), visor, kart, visible };
    }
    return { x, y, z, yaw, pose: p, seat, visor, kart, visible };
  }
  if (name === 'purple') { const k = kartAt('purple', t), sp = seatXZ(k); return { x: sp[0], y: 0, z: sp[1], yaw: k.yaw, pose: seatPose(false), seat: true, visor: 0, kart: k, visible }; }
  visor = -1.2;
  const spot = KID_SPOT[name], dpath = KID_DOOR[name];
  if (t < spot.path[0][0]) { // watching Daz through the fence, by their karts
    x = spot.path[0][1]; z = spot.path[0][2]; yaw = PI;
    p = P.stand();
    if (name === 'maisie') mix(p, 1, { aLX: -0.55, aRX: -0.55, eLX: -1.9, eRX: -1.9, aLZ: -0.35, aRZ: 0.35, brow: -0.2 });
    else { p.headY = 0.25 * Math.sin(t * 0.8 + r.scale * 5); p.mouth = 0.25 * sseg(t, 37.0, 37.3); if (name === 'orange') mix(p, sseg(t, 35.0, 35.3), { aLX: -2.6, aLZ: 0.3, eLX: -0.3 }); }
    if (name === 'yellow') mix(p, sseg(t, 37.1, 37.4), { aLX: -1.6, aRX: -1.6, eLX: -2.0, eRX: -2.0, aLZ: -0.3, aRZ: 0.3 }); // hands over mouth
    return { x, y, z, yaw, pose: p, seat, visor, kart, visible };
  }
  const pl = spot.path, last = pl[pl.length - 1];
  const onStep = name === 'maisie' || name === 'yellow';
  const hopT = last[0], hopE = hopT + 0.3;
  if (t < hopT) {
    const a = pathAt(pl, t); x = a.x; z = a.z; yaw = a.yaw; p = gait(a.dist, a.speed, 0.7, 0.45);
  } else if (t < dpath[0][0]) {
    const j = onStep ? seg(t, hopT, hopE) : 1;
    x = lerp(last[1], spot.pos[0], j); z = lerp(last[2], spot.pos[2], j); y = lerp(0, spot.pos[1], j) + (onStep ? 0.25 * hop(j) : 0);
    const face = onStep ? 0 : yawTo(spot.pos[0], spot.pos[2], PODIUM_TOP[0], PODIUM_TOP[2]);
    yaw = lerpAng(yawTo(last[1], last[2], spot.pos[0], spot.pos[2]), face, sseg(t, hopT, hopT + 0.35));
    p = P.stand();
    if (j < 1) mix(p, hop(j), { lLX: -0.8, kL: 1.3, lRX: -0.4, kR: 0.8 });
    if (name === 'maisie') {
      mix(p, sseg(t, 41.6, 41.9), { aRX: -0.75, eRX: -1.15, aRZ: 0.05 }); // holding her pop
      const give = sseg(t, 42.7, 42.95); mix(p, give * (1 - sseg(t, 43.05, 43.3)), { aRX: -1.0, eRX: -0.4, aRZ: 0.5, headY: 0.4 });
      if (t > 43.1) mix(p, sseg(t, 43.1, 43.3), { aRX: -0.1, eRX: -0.2, headY: 0.35, brow: -0.3 });
      p.headY += 0.3 * sseg(t, 42.4, 42.6) * (1 - sseg(t, 47.8, 47.95));
      // the stare
      mix(p, sseg(t, 47.85, 48.0), { headY: 0, headX: 0.04, brow: -0.15, eyeS: -0.12, mouth: 0.0, aLX: -0.55, aRX: -0.55, eLX: -1.9, eRX: -1.9, aLZ: -0.35, aRZ: 0.35 });
    } else {
      p.headX = -0.15; p.mouth = 0.2;
    }
    // the spray: everyone shields their faces (Maisie just turns her head)
    const sh = sseg(t, SPRAY0 + (name === 'blue' ? 0.3 : name === 'orange' ? 0.9 : 0.5), SPRAY0 + 0.7 + (name === 'orange' ? 0.6 : 0)) * (1 - sseg(t, SPRAY1, SPRAY1 + 0.5));
    if (name === 'maisie') mix(p, sseg(t, SPRAY0 + 0.1, SPRAY0 + 0.3) * (1 - sseg(t, SPRAY1, SPRAY1 + 0.6)), { headY: 1.0, eyeS: -0.4, spineY: 0.2 });
    else mix(p, sh, { aLX: -2.2, aRX: -2.2, eLX: -1.6, eRX: -1.6, aLZ: -0.25, aRZ: 0.25, spineX: 0.2, headX: 0.25, mouth: 0.6 });
  } else {
    // down and off to the party room
    const t0 = dpath[0][0] + (onStep ? 0.3 : 0);
    const pts = dpath.slice(); pts[0] = [t0, spot.pos[0], spot.pos[2] + (onStep ? 0.75 : 0)];
    const off = onStep ? seg(t, dpath[0][0], t0) : 1;
    if (off < 1) { x = spot.pos[0]; z = lerp(spot.pos[2], spot.pos[2] + 0.75, off); y = spot.pos[1] * (1 - off) + 0.2 * hop(off); yaw = 0; p = P.stand(); mix(p, hop(off), { lLX: -0.6, kL: 1.0 }); }
    else { const a = pathAt(pts, t); x = a.x; z = a.z; yaw = a.yaw; p = a.moving ? gait(a.dist, a.speed, 0.6, 0.45) : P.stand(); }
    if (name === 'maisie') {
      if (t > 55.0) { // at the door: turns to the hall for her line, then goes in
        yaw = lerpAng(yaw, 0.35, sseg(t, 55.0, 55.35));
        mix(p, sseg(t, 55.0, 55.4), { aLX: 0.15, aRX: 0.15, eLX: -1.5, eRX: -1.5, aLZ: 0.55, aRZ: -0.55, spineZ: 0.06 }); // hands on hips
        p.mouth = talkMouth('maisie', t, 0); p.brow = -0.15; p.headX = -0.05;
        p.headZ = 0.12 * sseg(t, 56.7, 57.0);
        if (t > 58.6) { const g = seg(t, 58.6, 58.95); x = lerp(-5.25, DOOR_IN[0], g); z = lerp(-12.85, DOOR_IN[1], g); yaw = lerpAng(0.35, PI, sseg(t, 58.6, 58.72)); p = gait(g * 1.8, 2, 0.4, 0.42); visible = g < 0.95; }
      }
    } else visible = t < dpath[dpath.length - 1][0] - 0.05;
  }
  return { x, y, z, yaw, pose: p, seat, visor, kart, visible };
}

// ───────────── Kyle ─────────────
const K_LEVER = [[51.8, 3.0, -10.3], [53.65, 2.28, -13.3]];
function kyleState(t) {
  let x = KP.x, y = KP.y, z = KP.z, yaw = 0, p = P.stand(), remoteUp = 0;
  p.eyeS = -0.25; // bored
  // remote held loosely in the left hand at chest height
  mix(p, 1, { aLX: -0.55, eLX: -1.3, aLZ: -0.05 });
  if (t < 7.5) { // the briefing, to the line-up below
    yaw = PI;
    p.mouth = talkMouth('kyle', t, 0.02);
    const wag = sseg(t, 2.4, 2.6) * (1 - sseg(t, 3.5, 3.7));
    mix(p, wag, { aRX: -1.35, eRX: -1.0, aRZ: 0.15 }); p.aRZ += 0.15 * Math.sin(t * 16) * wag;
    const chop = sseg(t, 3.7, 3.85) * (1 - sseg(t, 4.6, 4.8));
    mix(p, chop, { aRX: -1.2, eRX: -0.4, aRZ: -0.1 }); p.aRX += 0.25 * Math.sin(t * 10) * chop;
    remoteUp = sseg(t, 5.25, 5.55) * (1 - sseg(t, 7.0, 7.3));
    mix(p, remoteUp, { aLX: -1.75, eLX: -1.2, aLZ: 0.15, headY: 0.15 });
    p.headX = 0.25; // looking down at them
  } else if (t < 36.4) { // the race, from the post
    yaw = 0;
    // eyes follow the nearest kart going past
    let best = 1e9, bx = 0;
    for (const n of ['daz', 'maisie', 'yellow', 'blue', 'orange', 'purple']) { const k = kartAt(n, t); const d = Math.hypot(k.x - x, k.z - z); if (d < best) { best = d; bx = k.x; } }
    p.headY = clamp(-Math.atan2(bx - x, 4) * 0.8, -0.8, 0.8) * sseg(t, T0, T0 + 0.5);
    // the thumb hovering over the button
    const hov = sseg(t, 19.3, 19.5) * (1 - sseg(t, 23, 23.3));
    mix(p, hov, { aLX: -0.95, eLX: -1.35 });
    // the flag
    const fl = sseg(t, 29.35, 29.6);
    mix(p, fl, { aRX: -2.6, eRX: -0.3, aRZ: -0.15 });
    p.aRZ -= 0.35 * Math.sin(t * 9) * fl * (1 - sseg(t, 31.4, 31.7));
    mix(p, sseg(t, 31.6, 32.0), { aRX: -0.5, eRX: -0.9, aRZ: -0.05 });
    if (t > 31.8) p.headY = lerp(p.headY, -0.6, sseg(t, 31.8, 32.3)) * (1 - sseg(t, 34.0, 34.4)) + 0.5 * sseg(t, 34.0, 34.4);
  } else if (t < 41.0) { // hops down to wait at the bottom of the post
    const j = seg(t, 36.4, 36.75);
    x = lerp(KP.x, KGROUND[0], j); z = lerp(KP.z - 0.2, KGROUND[1], j); y = lerp(KP.y, 0, j) + 0.2 * hop(j);
    yaw = lerpAng(0, PI / 2, sseg(t, 36.4, 36.8));
    if (j < 1) mix(p, hop(j), { lLX: -0.6, kL: 1.0, kR: 0.6 });
    mix(p, 1, { aRX: -0.45, eRX: -0.95, aRZ: -0.05 }); // flag held low
    // the kiss: his head pulled down, eyes shut
    const kiss = sseg(t, 39.35, 39.6) * (1 - sseg(t, 40.1, 40.35));
    mix(p, kiss, { spineX: 0.42, headX: 0.35, eyeS: -0.6, brow: -0.4 });
    p.headY = 0.3 * sseg(t, 38.0, 38.6) * (1 - sseg(t, 38.6, 39.0));
    // flag gone: he looks at the bare stick
    mix(p, sseg(t, 40.6, 40.85), { aRX: -0.9, eRX: -1.2, headX: 0.35, headY: -0.15 });
  } else { // by the podium, then the button, then the lights
    y = 0;
    const pts = [[41.0, KGROUND[0], KGROUND[1]], [42.9, 3.0, -10.3]];
    if (t < 51.8) {
      const a = pathAt(pts, t); x = a.x; z = a.z;
      yaw = a.moving ? a.yaw : lerpAng(a.yaw, yawTo(3.0, -10.3, PODIUM_TOP[0], PODIUM_TOP[2]), sseg(t, 42.9, 43.3));
      if (a.moving) { const g = gait(a.dist, a.speed, 0, 0.6); for (const k of ['lLX', 'lRX', 'kL', 'kR', 'hipDrop']) p[k] = g[k]; }
      mix(p, 1, { aRX: -0.1, eRX: -0.2 });
      p.mouth = talkMouth('kyle', t, 0.02);
      if (t > 48.3) yaw = lerpAng(yaw, yawTo(3.0, -10.3, 7.0, -9.4), sseg(t, 48.3, 48.7)); // to Daz, running past
      // the button
      remoteUp = sseg(t, 50.9, 51.2);
      mix(p, remoteUp, { aLX: -1.2, eLX: -1.2, aLZ: 0.1, headX: 0.25 });
      if (t > 50.9) yaw = lerpAng(yaw, yawTo(3.0, -10.3, 10.5, -3.5), sseg(t, 50.9, 51.2));
    } else { // to the light switch
      const a = pathAt(K_LEVER, t); x = a.x; z = a.z;
      yaw = a.moving ? a.yaw : PI;
      if (a.moving) { const g = gait(a.dist, a.speed, 0, 0.65); for (const k of ['lLX', 'lRX', 'kL', 'kR', 'hipDrop', 'spineY']) p[k] = g[k]; }
      const pull = sseg(t, 53.75, 53.95) * (1 - sseg(t, 54.6, 54.9));
      mix(p, pull, { aRX: lerp(-2.0, -1.2, sseg(t, 53.95, 54.05)), eRX: -0.4, aRZ: 0.1, spineX: 0.1 * sseg(t, 53.95, 54.05) });
    }
  }
  return { x, y, z, yaw, pose: p, remoteUp };
}

// ───────────── Mum ─────────────
function mumState(t) {
  let x, y, z, yaw, p = P.stand(), visible = true, mode;
  if (t < 50) { // in the gallery, filming the lot on her phone
    [x, y, z] = MUM_GAL; yaw = 0; mode = 'phone';
    mix(p, 1, { aRX: -1.55, eRX: -1.15, aRZ: 0.25, aLX: -0.4, eLX: -1.2, aLZ: -0.2 });
    p.headX = 0.25 + 0.1 * sseg(t, 33.5, 34.5);
    p.mouth = 0.08 + 0.5 * sseg(t, 34.4, 34.7) * (1 - sseg(t, 36.0, 36.5)) + 0.5 * sseg(t, 43.9, 44.2) * (1 - sseg(t, 45.5, 46));
    if (t > 7.5 && t < 33.0) { x = MUM_GAL[0] - 4.2; p.headY = -0.3; }
  } else { // at the door with the cake
    x = MUM_DOOR[0]; y = 0; z = MUM_DOOR[1]; yaw = 0; mode = 'cake';
    mix(p, 1, { aLX: -0.85, aRX: -0.85, eLX: -1.1, eRX: -1.1, aLZ: -0.12, aRZ: 0.12 });
    p.headX = 0.05; p.mouth = 0.15;
    p.headY = 0.4 * sseg(t, 55.9, 56.3) * (1 - sseg(t, 58.2, 58.4));
    if (t > 58.3) { const g = seg(t, 58.3, 58.75); z = lerp(MUM_DOOR[1], DOOR_IN[1] - 0.2, g); visible = g < 0.95; }
  }
  return { x, y, z, yaw, pose: p, visible, mode };
}

// ───────────── faces: an emotion track per character, laid over the body pose ─────────────
// F(p, t, a, b, exp, w): expression `exp` held from a to b (eased in and out over r)
function F(p, t, a, b, exp, w = 1, r = 0.15) { const k = w * sseg(t, a - r, a) * (1 - sseg(t, b, b + r)); if (k > 0) mix(p, k, EXP[exp]); }
function faceOf(who, t, p) {
  const hitsOn = HIT_LIST.filter(([v]) => v === who).map(([, T]) => T);
  if (who === 'daz') {
    F(p, t, 0, 2.0, 'joy');                                   // the hook: the slide, in slow motion
    F(p, t, 2.0, 7.5, 'smug'); F(p, t, 6.55, 7.45, 'grin');
    F(p, t, 7.5, 8.7, 'smug'); F(p, t, 8.7, 10.6, 'determined'); F(p, t, 8.7, 10.6, 'smug', 0.45); // the thought
    F(p, t, 10.6, T0, 'grin'); p.flush = Math.max(p.flush, 0.3 * sseg(t, 11, 11.5) * (1 - sseg(t, T0, T0 + 1)));
    F(p, t, T0, 25.0, 'grin', 0.85);
    for (const [, T] of HIT_LIST) F(p, t, T, T + 0.8, 'laugh', 1, 0.08);
    F(p, t, 25.0, 27.05, 'laugh');
    F(p, t, 27.05, 27.55, 'shock', 1, 0.08);                  // she's right there
    F(p, t, 27.55, 30.45, 'rage');
    F(p, t, 30.45, 34.4, 'joy'); F(p, t, 34.4, 35.8, 'rage'); F(p, t, 35.8, 39.25, 'joy');
    F(p, t, 39.25, 40.35, 'smug'); F(p, t, 40.35, 48.0, 'joy'); F(p, t, 48.0, 48.5, 'smug');
    F(p, t, 48.5, 51.6, 'excited');
    F(p, t, 51.65, 52.3, 'shock', 1, 0.08); F(p, t, 52.3, 53.5, 'angry'); F(p, t, 53.5, 70, 'sad');
  } else if (who === 'kyle') {
    F(p, t, 0, 70, 'flat');
    F(p, t, 5.25, 7.2, 'smug', 0.5);                          // "...and I've got the button."
    F(p, t, 19.4, 23.3, 'annoyed', 0.8); F(p, t, H.maisie, H.maisie + 0.5, 'shock', 0.35, 0.08);
    F(p, t, 31.6, 33.0, 'annoyed', 0.6);
    F(p, t, 39.35, 40.4, 'disgust');                          // kissed on the head
    F(p, t, 40.4, 41.2, 'annoyed');                           // flag nicked
    F(p, t, SPRAY0 + 0.3, SPRAY1 + 0.2, 'disgust');           // sprayed
    F(p, t, 51.3, 52.4, 'smug', 0.8);                         // presses the button
    F(p, t, 53.9, 55.0, 'smug', 0.6);                         // pulls the lever
  } else if (who === 'mum') {
    F(p, t, 0, 30.4, 'worried', 0.7); F(p, t, 30.45, 31.4, 'happy', 0.6); F(p, t, 31.4, 50, 'wince');
    F(p, t, 50, 70, 'happy', 0.85); F(p, t, 55.6, 58.6, 'annoyed', 0.6);
  } else if (who === 'maisie') {
    F(p, t, 2.0, 7.5, 'happy', 0.8); F(p, t, 6.6, 7.5, 'annoyed', 0.6);
    F(p, t, 7.5, 11.0, 'excited', 0.8); F(p, t, 11.0, H.maisie, 'determined');
    F(p, t, H.maisie, H.maisie + 0.5, 'shock', 1, 0.08); F(p, t, H.maisie + 0.5, 27.4, 'angry');
    F(p, t, 27.4, 30.45, 'determined'); p.flush = Math.max(p.flush, 0.35 * sseg(t, 27.4, 28) * (1 - sseg(t, 30.4, 31)));
    F(p, t, 30.45, 31.2, 'shock', 1, 0.08); F(p, t, 31.2, 33.2, 'sad');
    F(p, t, 33.2, 39.3, 'annoyed'); F(p, t, 39.3, 40.4, 'disgust'); F(p, t, 40.4, 41.6, 'annoyed');
    F(p, t, 41.6, 42.7, 'happy', 0.7); F(p, t, 42.75, 43.3, 'shock', 1, 0.08); F(p, t, 43.3, SPRAY0, 'angry');
    F(p, t, SPRAY0, SPRAY1, 'disgust'); F(p, t, SPRAY1, 47.85, 'annoyed'); F(p, t, 47.85, 55.5, 'flat');
    F(p, t, 55.5, 58.6, 'annoyed'); F(p, t, 58.6, 70, 'happy', 0.6);
  } else { // the other kids
    F(p, t, 2.0, 7.5, 'excited', 0.8); F(p, t, 7.5, 11.0, 'happy'); F(p, t, 11.0, 33.0, 'determined', 0.75);
    for (const T of hitsOn) { F(p, t, T, T + 0.6, 'shock', 1, 0.06); F(p, t, T + 0.6, T + 3.2, 'angry'); }
    if (who === 'purple') F(p, t, T_TAP + 3.2, 70, 'sad', 0.8);
    else {
      F(p, t, 33.0, 37.0, 'annoyed'); F(p, t, 37.0, 38.8, 'shock'); F(p, t, 38.8, SPRAY0, 'annoyed');
      F(p, t, SPRAY0, SPRAY1 + 0.3, 'disgust'); F(p, t, SPRAY1 + 0.3, 48.6, 'annoyed'); F(p, t, 48.6, 70, 'happy');
    }
  }
  if (talking(who, t)) p.mouth = Math.max(p.mouth, talkMouth(who, t));
  return p;
}

// ───────────── cameras ─────────────
const KYLE_HAND_GUESS = V3(-0.58, 1.6, -9.42);
function cameraAt(t, film, live) {
  let pos, look, fov = 42;
  if (film < HOOK) { // the knee slide, from the floor, in slow motion
    const x = slideX(t);
    pos = V3(0.2, 0.4, -10.0); look = V3(x + 0.1, 0.62, -10.85); fov = 32;
  } else if (t < 4.6) { // 1a: over Kyle's shoulder, down at the line-up
    const u = seg(t, 2.0, 4.6);
    pos = V3(-0.15 + 0.1 * u, 2.75, -8.75); look = V3(-1.35, 1.05, -11.4); fov = 46;
  } else if (t < 6.4) { // 1b: Kyle, up from below, holding up the remote
    pos = V3(-0.95, 1.35, -11.05); look = V3(-0.6, 2.3, -9.65); fov = 42;
  } else if (t < 7.5) { // 1c: Daz's finger guns
    pos = V3(-0.85, 1.7, -10.05); look = V3(-1.15, 1.55, -11.4); fov = 34;
  } else if (t < 9.6) { // 2a: the back row; Daz sizes up the field (a thought, not a word out loud)
    const u = seg(t, 7.5, 9.6);
    pos = V3(lerp(-7.55, -7.95, u), lerp(1.08, 1.02, u), lerp(-7.75, -7.45, u)); look = V3(-9.0, 0.98, -7.05); fov = lerp(34, 28, u);
  } else if (t < 11.0) { // 2b: over his shoulder at the five kids ahead; the visor slap
    pos = V3(-10.35, 1.45, -7.55); look = V3(-4.2, 0.55, -5.9); fov = 40;
  } else if (t < 12.45) { // 3a: the lights
    pos = V3(-2.6, 1.2, -5.3); look = V3(-0.2, 3.05, -6.0); fov = 30;
  } else if (t < 13.6) { // 3b: the grid, low, from in front; Daz at the back, looming
    pos = V3(1.8, 0.4, -6.0); look = V3(-5.5, 0.6, -6.0); fov = 30;
  } else if (t < 14.95) { // 3c: away — and straight into Purple
    const k = kartAt('daz', t);
    pos = V3(-3.6, 0.7, -2.7); look = V3(lerp(-7.5, k.x, 0.6), 0.45, lerp(-5.6, k.z, 0.6)); fov = 44;
  } else if (t < 17.6) { // 4a: Hairpin East — Orange rear-ended, Blue into the tyres
    const k = kartAt('daz', t);
    pos = V3(22.6, 2.5, -7.8); look = V3(lerp(17.0, k.x, 0.55), 0.35, lerp(-3.6, k.z, 0.55)); fov = 42;
  } else if (t < 19.85) { // 4c: the chicane, straight over the kerbs, then Yellow
    const k = kartAt('daz', t);
    pos = V3(-10.6, 1.55, 10.1); look = V3(lerp(-2.0, k.x, 0.65), 0.4, lerp(6.6, k.z, 0.65)); fov = 40;
  } else if (t < 21.0) { // 4b: Kyle's thumb, hovering
    const h = live ? kyle.hand.L.getWorldPosition(_hv) : KYLE_HAND_GUESS;
    pos = V3(h.x - 0.3, h.y + 0.18, h.z + 0.3); look = V3(h.x, h.y - 0.02, h.z); fov = 30;
  } else if (t < 22.75) { // 4e: over Kyle's shoulder — Daz squeezes Maisie into the pit wall right in front of him
    const k = kartAt('daz', t);
    pos = V3(0.35, 2.3, -10.25); look = V3(clamp(k.x, -8, 2.5) - 0.8, 0.5, -7.3); fov = 44;
  } else if (t < 23.5) { // 4f: Kyle's face
    pos = V3(0.75, 1.95, -8.5); look = V3(-0.6, 2.05, -9.65); fov = 34;
  } else if (t < 25.0) { // 4d: lap 2, Hairpin East: Purple again
    const k = kartAt('daz', t);
    pos = V3(12.2, 0.6, 0.4); look = V3(lerp(17.0, k.x, 0.5), 0.4, lerp(1.0, k.z, 0.5)); fov = 44;
  } else if (t < 27.5) { // 5: in front of Daz, looking back past him at Maisie
    const k = kartAt('daz', t), fx = Math.sin(k.yaw), fz = Math.cos(k.yaw);
    pos = V3(k.x + fx * 2.3 - fz * 0.35, 1.05, k.z + fz * 2.3 + fx * 0.35); look = V3(k.x - fx * 1.2, 0.72, k.z - fz * 1.2); fov = 42;
  } else if (t < 29.1) { // 6a: Hairpin West, side by side
    const a = kartAt('daz', t), b = kartAt('maisie', t);
    pos = V3(-12.0, 1.7, -0.6); look = V3((a.x + b.x) / 2, 0.4, (a.z + b.z) / 2); fov = 46;
  } else if (t < 31.5) { // 6b: on the line
    const k = kartAt('daz', t), u = sseg(t, 30.45, 31.3);
    pos = V3(0.0, 3.0, -0.9); look = V3(lerp(0, k.x * 0.5, u), 0.3, -6.0); fov = 42;
  } else if (t < 33.7) { // 7a: stands up in the kart
    const k = kartAt('daz', t);
    pos = V3(12.6, 1.3, -5.4); look = V3(lerp(k.x, 9.6, sseg(t, 32.5, 33.4)), lerp(1.2, 1.0, sseg(t, 32.5, 33.4)), lerp(k.z, -6.5, sseg(t, 32.5, 33.4))); fov = 40;
  } else if (t < 35.6) { // 7b: through the catch fence
    pos = V3(6.25, 1.85, -7.0); look = V3(6.3, 1.95, -9.2); fov = 42;
  } else if (t < 36.75) { // Mum in the gallery, filming
    pos = V3(5.3, 2.3, -10.2); look = V3(4.6, 3.95, -13.0); fov = 38;
  } else if (t < 39.1) { // 8a: the knee slide, from ahead and low
    const x = slideX(t);
    pos = V3(-2.6, 0.5, -11.6); look = V3(Math.max(x, 0.5), 0.7, -10.85); fov = 34;
  } else if (t < 40.8) { // 8b: Daz and Kyle
    pos = V3(-0.2, 1.55, -12.3); look = V3(-0.55, 1.45, -10.6); fov = 40;
  } else if (t < 42.1) { // running for the podium, cape flying
    const d = dazState(t);
    pos = V3(-2.3, 1.6, -11.2); look = V3(d.x, 1.2, d.z); fov = 40;
  } else if (t < 45.1) { // 9a: the podium; the spray
    pos = V3(6.0, 1.55, -8.95); look = V3(6.0, 1.55, -11.5); fov = 54;
  } else if (t < 47.9) { // 9b: hero shot from below
    pos = V3(6.05, 0.65, -9.85); look = V3(6.0, 2.25, -11.5); fov = 42;
  } else if (t < 48.5) { // Maisie's stare
    pos = V3(4.92, 1.52, -10.78); look = V3(5.08, 1.58, -11.5); fov = 28;
  } else if (t < 49.9) { // 10a: Kyle, "Session's over, mate."
    pos = V3(4.25, 1.62, -11.2); look = V3(3.0, 1.62, -10.3); fov = 32;
  } else if (t < 51.2) { // Daz sprints to the kart
    const d = dazState(t);
    pos = V3(13.0, 1.5, -0.8); look = V3(d.x, 0.9, d.z); fov = 44;
  } else if (t < 51.8) { // 10b: the button (cut before the arm swings away)
    const h = live ? kyle.hand.L.getWorldPosition(_hv) : V3(3.2, 1.35, -10.1);
    pos = V3(h.x - 0.32, h.y + 0.12, h.z - 0.12); look = V3(h.x, h.y, h.z); fov = 30;
  } else if (t < 54.0) { // 10c: the crawl, from in front
    const k = kartAt('daz', t), fx = Math.sin(k.yaw), fz = Math.cos(k.yaw);
    pos = V3(k.x + fx * 2.4 + fz * 0.5, 0.95, k.z + fz * 2.4 - fx * 0.5); look = V3(k.x, 0.8, k.z); fov = 38;
  } else if (t < 54.85) { // 11: Kyle, the lights
    pos = V3(1.2, 1.7, -12.0); look = V3(2.28, 1.6, -13.85); fov = 42;
  } else if (t < 55.6) { // the hall going dark, row by row
    pos = V3(-14, 6.5, 9.0); look = V3(4, 0.0, -5.0); fov = 56;
  } else if (t < 58.65) { // Maisie at the door
    pos = V3(-4.55, 1.2, -11.45); look = V3(-5.45, 1.1, -13.1); fov = 38;
  } else { // the last light
    pos = V3(9.4, 2.9, -9.2); look = V3(14.4, 0.5, -4.9); fov = 42;
  }
  return { pos, look, fov };
}
const _hv = new THREE.Vector3();

// ───────────── frame update ─────────────
const scrub = document.getElementById('scrub'), timeEl = document.getElementById('time');
let stageW = 1280, stageH = 720;
const _hp = new THREE.Vector3(), _hp2 = new THREE.Vector3(), _mA = new THREE.Matrix4(), _mB = new THREE.Matrix4();
const KART_NAMES = ['daz', 'maisie', 'blue', 'yellow', 'orange', 'purple'];
const RUNOFF = W.stacks.filter((s) => s.runoff);
RUNOFF[0].hit = 32.12;
// tyre-wall hits: Blue at the hairpin, Yellow out of the chicane, and (lightly) the run-off
for (const [name, at] of [['blue', H.blue + 0.32], ['yellow', H.yellow + 0.45]]) {
  const k = kartState(name, at); let best = null, bd = 9;
  for (const st of W.stacks) { const d = Math.hypot(st.x - k.x, st.z - k.z); if (d < bd && !st.hit) { bd = d; best = st; } }
  if (best) best.hit = at;
}
// the cone goes flying at Daz's closest pass
const CONE_HIT = (() => { const c = W.cones[1].g.position; let bt = T_CHIC, bd = 9;
  for (let t = T_CHIC - 0.6; t < T_CHIC + 0.6; t += 0.005) { const k = kartState('daz', t), d = Math.hypot(k.x - c.x, k.z - c.z); if (d < bd) { bd = d; bt = t; } }
  return bt - 0.03; })();

function placeRacer(r, st, kartName) {
  placeRoot(r, st.x, st.y || 0, st.z, st.yaw);
  applyPose(r, st.pose);
  const w = st.seat === true ? 1 : (st.seat || 0);
  if (w > 0) r.root.position.y = lerp(st.y || 0, SEAT_HIP + kartBump(kartName, tNow) - r.hips.position.y * r.scale, w);
}
let tNow = 0;
function placeKart(name, t) {
  const k = kartAt(name, t), kg = K[name];
  kg.g.position.set(k.x, kartBump(name, t), k.z); kg.g.rotation.set(0, k.yaw, 0);
  const steer = steerOf(name, t);
  kg.wheel.rotation.z = -steer * 1.6;
  for (const w of kg.wheels) { w.g.rotation.order = 'YXZ'; w.g.rotation.x = k.s / w.r; w.g.rotation.y = w.front ? steer * 0.9 : 0; }
  kg.g.rotation.z = -steer * Math.min(1, k.v / 12) * 0.05;
}
function rowOn(x, t) { const off = ROW_OFF[String(x)]; return t < off ? 1 : t < off + 0.12 ? (Math.sin((t - off) * 90) > 0 ? 0.6 : 0.1) : 0; }

function placeProps(t) {
  scene.updateMatrixWorld(true);
  // Daz's helmet: on his head until he rips it off, then thrown back over the kart
  const onHead = onParent(daz.head, LM(0, 0.13, -0.005), _mA);
  const REL = 32.02;
  if (t < 31.88) setM(daz.helmet, onHead);
  else if (t < REL) setM(daz.helmet, lerpM(onHead, onParent(daz.hand.R, LM(0, 0.06, 0.1, PI, 0, 0), _mB), sseg(t, 31.88, 31.98)));
  else {
    const k = kartAt('daz', REL), a = t - REL, sp = seatXZ(k);
    const fl = Math.min(a, 0.72), bounce = a > 0.72 ? 0.12 * Math.abs(Math.sin((a - 0.72) * 9)) * Math.exp(-(a - 0.72) * 5) : 0;
    const hx = sp[0] - 2.2 * fl - 0.3 * Math.min(Math.max(a - 0.72, 0), 0.4), hz = sp[1] + 0.9 * fl;
    const hy = Math.max(0.17, 1.95 + 3.0 * fl - 4.9 * fl * fl * 1.9) + bounce;
    setM(daz.helmet, WM(hx, hy, hz, 0, -a * 9 * Math.exp(-Math.max(0, a - 0.72) * 3), a * 3));
  }
  daz.visor.rotation.x = dazNow.visor;
  // Kyle's remote, left hand
  kyle.hand.L.getWorldPosition(_hp);
  setM(remote.g, WM(_hp.x, _hp.y + 0.01, _hp.z, kyle.root.rotation.y + 0.3, -0.5 - 0.6 * kyleNow.remoteUp, 0));
  const press = pulse(t, BUTTON, 0.08) + pulse(t, 20.15, 0.05) * 0.3 + pulse(t, 21.45, 0.05) * 0.3;
  remote.btn.position.y = 0.018 - 0.008 * press;
  remote.btn.material.emissiveIntensity = 0.25 + 2.5 * pulse(t, BUTTON, 0.25);
  // the flag: leaning on the post's rail, then in Kyle's right hand; the cloth goes to Daz
  let fM;
  if (t < 29.3) fM = WM(KP.x + 0.42, KP.y + 0.05, KP.z + 0.42, 0, -0.15, 0.25);
  else {
    kyle.hand.R.getWorldPosition(_hp);
    const up = t < 31.7 ? 1 : 1 - sseg(t, 31.6, 32.0);
    const wav = t < 31.6 ? 0.45 * Math.sin(t * 9) : 0;
    const lean = lerp(0.9, 0.05, up); // pole angle from vertical
    fM = WM(_hp.x, _hp.y - 0.12, _hp.z, kyle.root.rotation.y, lean * 1.0 + 0.1, wav - 0.1);
    if (t > YANK + 0.15) fM = WM(_hp.x, _hp.y - 0.12, _hp.z, kyle.root.rotation.y, 0.35, -0.2);
  }
  setM(flag, fM);
  const clothOnPole = t < YANK + 0.12;
  flagCloth.m.visible = clothOnPole;
  if (clothOnPole) {
    setM(flagCloth.m, _mA.multiplyMatrices(fM, LM(0, 0.98, 0)));
    waveCloth(flagCloth, t, t > 29.5 && t < 31.8 ? 0.12 : 0.03, 14);
  }
  // the cape
  cape.m.visible = t > YANK + 0.12;
  if (cape.m.visible) {
    const run = dazNow.run ? 1 : 0;
    const lift = 0.15 + 0.75 * run + 0.15 * Math.sin(t * 3);
    setM(cape.m, onParent(daz.spine, LM(-0.36, 0.52, -0.17, lift, 0, 0), _mB));
    waveCloth(cape, t, 0.05 + 0.1 * run, run ? 16 : 5, 'y');
  }
  // Mum's phone / the cake
  phone.visible = mumNow.mode === 'phone' && mumNow.visible;
  if (phone.visible) { mum.hand.R.getWorldPosition(_hp); setM(phone, WM(_hp.x - 0.03, _hp.y + 0.08, _hp.z + 0.02, 0, -0.1, PI / 2)); }
  cake.g.visible = mumNow.mode === 'cake' && mumNow.visible;
  if (cake.g.visible) {
    mum.hand.L.getWorldPosition(_hp); mum.hand.R.getWorldPosition(_hp2);
    cake.g.position.set((_hp.x + _hp2.x) / 2, (_hp.y + _hp2.y) / 2 + 0.03, (_hp.z + _hp2.z) / 2 + 0.06); cake.g.rotation.set(0, 0, 0);
    cake.flames.forEach((f, i) => { f.scale.set(1, 1.6 + 0.35 * Math.sin(t * 23 + i * 1.7), 1); });
    cake.light.intensity = 0.3 + 0.05 * Math.sin(t * 19);
  }
  // the pop: in Maisie's right hand, then Daz's
  const bMai = t > 40.0 && t < 42.95, bDaz = t >= 42.95 && t < 48.5;
  bottle.visible = bMai || bDaz;
  if (bMai) { maisie.hand.R.getWorldPosition(_hp); setM(bottle, WM(_hp.x, _hp.y - 0.12, _hp.z + 0.02, 0, 0, 0)); }
  if (bDaz) setM(bottle, bottleOnDaz(t));
  // the cork: on the bottle until the pop, then flying
  bottle.cork.visible = t < SPRAY0;
  flyCork.visible = t >= SPRAY0 && t < SPRAY0 + 1.6 && SPRAY_TAB.length > 0;
  if (flyCork.visible) {
    const [ox, oy, oz, dx, dy, dz] = SPRAY_TAB[0], a = t - SPRAY0, v = 7;
    flyCork.position.set(ox + dx * v * a, Math.max(0.02, oy + 0.02 + dy * v * a + 2.5 * a - 4.9 * a * a), oz + dz * v * a);
    flyCork.rotation.set(a * 23, 0, a * 17);
  }
  // the spray
  let n = 0;
  for (let i = 0; i < NSPRAY; i++) {
    const te = SPRAY0 + (i / NSPRAY) * (SPRAY1 - SPRAY0), a = t - te;
    if (a < 0 || a > 0.9) continue;
    const e = SPRAY_TAB[Math.min(SPRAY_TAB.length - 1, Math.round((te - SPRAY0) * 60))];
    const j1 = Math.sin(i * 12.9898) * 0.5, j2 = Math.sin(i * 78.233) * 0.5, sp = 6.2 + 1.6 * Math.sin(i * 3.1);
    const j3 = Math.sin(i * 45.164) * 0.5, vx = (e[3] + j1 * 0.3) * sp, vy = (e[4] + j2 * 0.3) * sp, vz = (e[5] + j3 * 0.3) * sp;
    const y = e[1] + vy * a - 4.9 * a * a;
    if (y < 0.02) continue;
    const g = 0.8 + 1.6 * a; _mA.makeScale(g, g * 1.5, g).setPosition(e[0] + vx * a, y, e[2] + vz * a); // foam swells as it flies
    spray.setMatrixAt(n++, _mA);
  }
  spray.count = n; spray.instanceMatrix.needsUpdate = true;
  // the chicane cone
  {
    const c = W.cones[1].g, a = t - CONE_HIT;
    if (a > 0) {
      const f = Math.min(a, 0.62);
      c.position.set(W.cones[1].x - 2.6 * f, Math.max(0, 2.4 * f - 4.9 * f * f * 1.6), W.cones[1].z - 0.8 * f);
      c.rotation.set(-a * 8 * Math.exp(-Math.max(0, a - 0.62) * 9), 0, a > 0.62 ? PI / 2 : a * 6);
      if (a > 0.62) { c.position.y = 0.13; c.rotation.set(0, 0.6, PI / 2); }
    } else { c.position.set(W.cones[1].x, 0, W.cones[1].z); c.rotation.set(0, 0, 0); }
  }
  // the fence shakes with him; the lever
  W.fence.position.z = t > 34.7 && t < 35.5 ? 0.03 * Math.sin(t * 21) : 0;
  W.lever.rotation.x = -1.1 * sseg(t, 53.95, 54.05);
}
function bottleOnDaz(t) {
  daz.hand.R.getWorldPosition(_hp);
  const spr = sseg(t, 43.75, 43.85) * (1 - sseg(t, SPRAY1, SPRAY1 + 0.2));
  const sw = Math.sin((t - SPRAY0) * 3.1);
  const yaw = daz.root.rotation.y + 0.55 * sw * spr;
  const pitch = lerp(0.2, 1.25, spr) + 0.4 * sseg(t, 45.35, 45.6);
  return WM(_hp.x, _hp.y - 0.06, _hp.z, yaw, pitch, 0);
}
function buildSprayTab() {
  // pose Daz at each emission time and read where the bottle's mouth points
  for (let te = SPRAY0; te <= SPRAY1 + 1e-6; te += 1 / 60) {
    const d = dazState(te); placeRoot(daz, d.x, d.y, d.z, d.yaw); applyPose(daz, d.pose); daz.root.updateMatrixWorld(true);
    const m = bottleOnDaz(te);
    const o = V3(0, 0.3, 0).applyMatrix4(m), dir = V3(0, 1, 0).transformDirection(m);
    dir.y += 0.25; dir.normalize();
    SPRAY_TAB.push([o.x, o.y, o.z, dir.x, dir.y, dir.z]);
  }
}

let dazNow = null, kyleNow = null, mumNow = null;
const kyleFill = new THREE.PointLight(0xfff2e6, 0, 3.5, 1.5); kyleFill.position.set(-0.85, 1.75, -10.6); scene.add(kyleFill);
if (window.DBG) Object.assign(window.DBG, { daz, maisie, kyle, mum, KID, applyPose, P, EXP, mix, P0, K });
export function renderAt(film) {
  film = clamp(film, 0, DURATION);
  const t = toStory(film); tNow = t;
  if (!SPRAY_TAB.length) buildSprayTab();
  W.updateTyres(t);
  for (const n of KART_NAMES) placeKart(n, t);
  // people
  dazNow = dazState(t); faceOf('daz', t, dazNow.pose);
  dazNow.run = (t > 32.75 && t < 34.4) || (t > 35.8 && t < 36.95) || (t > 40.75 && t < 41.95) || (t > 48.8 && t < 50.6);
  placeRacer(daz, dazNow, 'daz');
  for (const name of ['maisie', 'blue', 'yellow', 'orange', 'purple']) {
    const r = name === 'maisie' ? maisie : KID[name], st = kidState(name, t); faceOf(name, t, st.pose);
    r.root.visible = st.visible !== false;
    placeRacer(r, st, name);
    r.visor.rotation.x = st.visor;
  }
  kyleNow = kyleState(t); faceOf('kyle', t, kyleNow.pose);
  placeRoot(kyle, kyleNow.x, kyleNow.y, kyleNow.z, kyleNow.yaw); applyPose(kyle, kyleNow.pose);
  kyle.lids.forEach((l) => { l.scale.y = 1.25 - 0.25 * sseg(t, 51.3, 51.45) * (1 - sseg(t, 51.7, 51.9)); });
  mumNow = mumState(t); faceOf('mum', t, mumNow.pose);
  mum.root.visible = mumNow.visible;
  placeRoot(mum, mumNow.x, mumNow.y, mumNow.z, mumNow.yaw); applyPose(mum, mumNow.pose);

  // start lights
  kyleFill.intensity = film >= 4.6 && film < 6.4 ? 3.0 : 0; // fill on Kyle's face in the low-angle shot
  W.gantryLegs[1].visible = !(t >= 29.1 && t < 31.5); // cheat the near leg out of the photo-finish shot
  W.gantryLegs[0].visible = !(t >= 22.75 && t < 23.5); // and the far leg out of Kyle's close-up
  W.lamps.forEach((m, i) => { m.emissiveIntensity = i < 5 ? (t > LAMP_T[i] && t < T0 ? 1.6 : 0) : (t > T0 && t < T0 + 2.5 ? 1.6 : 0); });
  // the hall lights, row by row
  let on = 0;
  for (const r of W.rows) { const v = rowOn(r.x, t); r.mat.emissiveIntensity = 2.2 * v; r.pl.intensity = 90 * v; if (r.x !== 12) on += v; }
  const amb = on / 5, last = rowOn(12, t);
  sun.intensity = 2.2 * amb; hemi.intensity = 0.08 + 0.97 * amb + 0.06 * last; scene.environmentIntensity = 0.04 + 0.56 * amb;
  scene.fog.color.setRGB(0.165 * (0.15 + 0.85 * amb), 0.172 * (0.15 + 0.85 * amb), 0.192 * (0.15 + 0.85 * amb));
  // the party door: open from 51.6, shut behind Maisie
  const open = sseg(t, 51.4, 51.9) * (1 - sseg(t, DOOR_SHUT, DOOR_SHUT + 0.15));
  W.door.rotation.y = 1.45 * open; W.doorLight.intensity = 2.4 * open;

  placeProps(t);

  const cam = cameraAt(t, film, true);
  if (window.DBG) window.DBG.st = { t, kyle: [kyleNow.x, kyleNow.y, kyleNow.z, kyleNow.yaw], daz: [dazNow.x, dazNow.y, dazNow.z, dazNow.yaw], cam: [cam.pos.x, cam.pos.y, cam.pos.z, cam.look.x, cam.look.y, cam.look.z] };
  camera.position.copy(cam.pos); camera.lookAt(cam.look);
  if (camera.fov !== cam.fov) { camera.fov = cam.fov; camera.updateProjectionMatrix(); }
  scene.updateMatrixWorld();
  grade.uniforms.time.value = Math.floor(film * 30) / 30;
  composer.render();
  if (!CAPTURE) { scrub.value = film; timeEl.textContent = `${film.toFixed(1)} / ${DURATION.toFixed(1)}`; }
}

// ───────────── audio (WebAudio synth; same code drives live + offline render) ─────────────
function buildEvents() {
  const ev = [];
  const F = (e) => { e.film = true; ev.push(e); };
  // hook: muffled room, the slide slowed right down
  F({ t: 0.0, type: 'hookRumble', d: 2.0 });
  F({ t: 0.0, type: 'slide', d: 2.0, slow: true });
  // the hall: fluorescent hum + air, dying row by row
  {
    const curve = [];
    for (let s = 2.0; s <= END + 1e-6; s += 0.05) {
      let on = 0; for (const x of [-20, -12, -4, 4, 20]) on += rowOn(x, s);
      curve.push([s, on / 5 * 0.85 + 0.15 * rowOn(12, s), 1]);
    }
    ev.push({ t: 2.0, type: 'hallHum', d: END - 2.0, curve });
  }
  ev.push({ t: 2.05, type: 'refWhistle' });
  // engines: per kart, gain by distance to the camera, pitch by speed with Doppler
  const engineRun = (name, t0, t1, level) => {
    const curve = [];
    let prevD = null;
    for (let s = t0; s <= t1 + 1e-6; s += 0.05) {
      const k = kartAt(name, s), cam = cameraAt(s, toFilm(s), false);
      const d = Math.hypot(cam.pos.x - k.x, cam.pos.y - 0.3, cam.pos.z - k.z);
      const vr = prevD == null ? 0 : (d - prevD) / 0.05; prevD = d;
      let rpm = 0.62 + k.v * 0.075;
      if (s < T0) rpm += 0.35 * Math.max(0, Math.sin((s - 11) * 5.3)) * sseg(s, 11.2, 11.5); // revs on the grid
      if (name === 'daz' && s > HONOUR0) rpm = s < BUTTON ? 0.62 + k.v * 0.3 : lerp(1.4, 0.5, sseg(s, BUTTON, BUTTON + 0.5)) + 0.04 * Math.sin(s * 23);
      if (s > 30.1 && s < 30.5) rpm *= 0.55; // the photo finish, in slow motion
      const near = clamp(3.2 / Math.max(d, 0.5), 0.03, 1), bed = s > T0 && s < 32.1 ? 0.5 : 0; // a floor so the race is never silent in the wide shots
      const g = Math.max(near, bed) * level * (s < T0 ? 0.55 : 1);
      curve.push([s, g, clamp(rpm * (1 - clamp(vr, -14, 14) * 0.012), 0.3, 3)]);
    }
    ev.push({ t: t0, type: 'engine', d: t1 - t0, curve, base: name === 'daz' ? 92 : 118 + KART_NAMES.indexOf(name) * 9 });
  };
  for (const n of KART_NAMES) {
    const r = RACE[n];
    const stop = n === 'purple' ? Math.min(END, r.tStop + 1.5) : n === 'daz' ? 32.45 : (KID_EXIT[n] ?? r.tStop) + 0.15;
    engineRun(n, 7.6, stop, n === 'daz' ? 0.26 : 0.15);
  }
  engineRun('daz', HONOUR0 - 0.05, 59.12, 0.3);
  ev.push({ t: HONOUR0 - 0.1, type: 'starter' });
  // start lights
  LAMP_T.forEach((s) => ev.push({ t: s, type: 'beep', f: 660, d: 0.22 }));
  ev.push({ t: T0, type: 'beep', f: 1320, d: 0.5 });
  // the race
  // every hit: a plastic knock and a skid; the side-swipes into the tyres get the rubber boing; spinners screech
  const SPIN = { purple: 1, orange: 1, yellow: 1 };
  HIT_LIST.forEach(([v, T], i) => {
    const rear = v === 'orange' || i === HIT_LIST.length - 1;
    ev.push({ t: T, type: 'tonk', v: rear ? 0.95 : 0.8, f: 260 + 40 * i });
    ev.push({ t: T + 0.06, type: 'skid', d: SPIN[v] && i < HIT_LIST.length - 1 ? 1.1 : 0.55, v: 0.6 });
  });
  ev.push({ t: H.blue + 0.32, type: 'tyreThud', v: 1 }, { t: H.yellow + 0.45, type: 'tyreThud', v: 0.9 });
  ev.push({ t: T_CHIC - 0.32, type: 'rattle', d: 0.68 });
  ev.push({ t: CONE_HIT, type: 'tonk', v: 0.45, f: 520 });
  ev.push({ t: CONE_HIT + 0.62, type: 'clatter', v: 0.35 });
  ev.push({ t: 20.15, type: 'click', v: 0.15 }, { t: 21.45, type: 'click', v: 0.15 });
  for (let s = 29.7; s < 31.6; s += 0.35) ev.push({ t: s, type: 'whoosh', v: 0.35 });
  ev.push({ t: 30.3, type: 'whoosh', v: 1.0, d: 0.9 });
  // 7: helmet, tyres, the fence
  ev.push({ t: 32.12, type: 'tyreThud', v: 0.45 });
  ev.push({ t: 32.65, type: 'clatter', v: 0.7 }, { t: 32.85, type: 'clatter', v: 0.3 });
  ev.push({ t: 32.75, type: 'thud', v: 0.6 });
  ev.push({ t: 34.45, type: 'fenceHit', v: 1 });
  for (let s = 34.72; s < 35.5; s += PI / 21) ev.push({ t: s, type: 'fenceHit', v: 0.55 });
  ev.push({ t: 35.78, type: 'thud', v: 0.7 });
  ev.push({ t: SLIDE0, type: 'slide', d: SLIDE1 - SLIDE0 });
  ev.push({ t: KISS, type: 'kiss' });
  ev.push({ t: YANK + 0.02, type: 'whoosh', v: 0.8, d: 0.35 });
  ev.push({ t: 42.3, type: 'thud', v: 0.8 });
  ev.push({ t: 43.12, type: 'slosh', d: 0.66 });
  ev.push({ t: SPRAY0, type: 'pop' });
  ev.push({ t: SPRAY0 + 0.02, type: 'spray', d: SPRAY1 - SPRAY0 });
  ev.push({ t: 48.78, type: 'thud', v: 0.5 });
  ev.push({ t: 50.95, type: 'clunk', v: 0.5 });
  // 10: the button
  ev.push({ t: BUTTON, type: 'remoteBeep' });
  ev.push({ t: BUTTON + 0.05, type: 'powerDown' });
  for (const s of [52.45, 52.9, 53.3]) ev.push({ t: s, type: 'thud', v: 0.35 });
  // 11: the lights
  ev.push({ t: 53.98, type: 'clunk', v: 1.2 });
  for (const k in ROW_OFF) ev.push({ t: ROW_OFF[k], type: 'lightOff', v: k === '12' ? 1.3 : 0.9 });
  ev.push({ t: 51.6, type: 'party', d: DOOR_SHUT - 51.6 });
  ev.push({ t: DOOR_SHUT + 0.12, type: 'doorShut' });
  for (const v of VOICE) (v.film ? F : (e) => ev.push(e))({ t: v.t, type: 'voice', name: v.name, gain: v.gain || 1 });
  // footsteps along every walk and run
  const steps = (pts, L, v) => { let last = null; for (let s = pts[0][0]; s <= pts[pts.length - 1][0]; s += 1 / 120) { const k = Math.floor(pathPos(pts, s)[2] / L); if (last != null && k !== last) ev.push({ t: s, type: 'step', v }); last = k; } };
  for (const p of [D_RUN1, D_RUN2, D_RUN3, D_RUN4]) steps(p, 0.62 * 1.55, 0.6);
  for (const n of ['maisie', 'yellow', 'blue', 'orange']) { steps(KID_SPOT[n].path, 0.45 * 1.4, 0.25); steps(KID_DOOR[n], 0.45 * 1.3, 0.2); }
  steps([[41.0, KGROUND[0], KGROUND[1]], [42.9, 3.0, -10.3]], 0.6, 0.3); steps(K_LEVER, 0.65, 0.35);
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
    hookRumble(t, { d }) {
      const n = noise(), f = lp(140), g = gain(0); chain(n, f, g, out); n.start(t); n.stop(t + d);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.16, t + 0.25); g.gain.setValueAtTime(0.16, t + d - 0.08); g.gain.linearRampToValueAtTime(0, t + d);
    },
    hallHum(t, { d, curve }) { // mains hum of the strip lights + a breath of air handling
      const o = osc('sine', 100), o2 = osc('sine', 200), g = gain(0); chain(o, g); chain(o2, gain(0.5), g); g.connect(out);
      const n = noise(), nf = bp(500, 0.4), ng = gain(0); chain(n, nf, ng, out);
      for (const x of [o, o2, n]) { x.start(t); x.stop(t + d); }
      g.gain.setValueAtTime(0, t); ng.gain.setValueAtTime(0, t);
      for (const [dt, v] of curve) { g.gain.linearRampToValueAtTime(0.012 * v, t + dt); ng.gain.linearRampToValueAtTime(0.02 * v, t + dt); }
    },
    refWhistle(t) {
      const o = osc('sine', 2900), g = gain(0); chain(o, bp(2900, 3), g, out);
      const v = osc('sine', 42), vg = gain(120); chain(v, vg, o.frequency); v.start(t); v.stop(t + 0.5);
      o.start(t); o.stop(t + 0.5); env(g, t, 0.01, 0.3, 0.12, 0.12);
    },
    engine(t, { d, curve, base }) { // two-stroke kart: buzzy saw + putter, lowpassed with load
      const o = osc('sawtooth', base), o2 = osc('square', base * 2), f = lp(1400, 2), g = gain(0);
      const amN = gain(0.75); chain(o, f); chain(o2, gain(0.25), f); chain(f, amN, g, out);
      const am = osc('square', base / 2), amg = gain(0.25); chain(am, amg, amN.gain);
      const n = noise(), nf = bp(900, 0.9), ng = gain(0); chain(n, nf, ng, out);
      for (const x of [o, o2, am, n]) { x.start(t); x.stop(t + d + 0.05); }
      g.gain.setValueAtTime(0, t); ng.gain.setValueAtTime(0, t);
      for (const [dt, gv, r] of curve) {
        const at = t + dt;
        g.gain.linearRampToValueAtTime(0.5 * gv, at); ng.gain.linearRampToValueAtTime(0.1 * gv, at);
        o.frequency.linearRampToValueAtTime(base * r, at); o2.frequency.linearRampToValueAtTime(base * 2 * r, at); am.frequency.linearRampToValueAtTime(base * r / 2, at);
        f.frequency.linearRampToValueAtTime(600 + 1400 * Math.min(r, 2.2) * Math.min(1, gv * 3), at);
      }
      g.gain.linearRampToValueAtTime(0, t + d + 0.04); ng.gain.linearRampToValueAtTime(0, t + d + 0.04);
    },
    starter(t) { // pull-start: a zip and it catches
      const n = noise(), f = bp(1500, 3), g = gain(0); chain(n, f, g, out); f.frequency.setValueAtTime(800, t); f.frequency.exponentialRampToValueAtTime(2800, t + 0.15);
      n.start(t); n.stop(t + 0.2); env(g, t, 0.01, 0.1, 0.05, 0.25);
    },
    beep(t, { f: fr, d }) {
      const o = osc('square', fr), f = lp(2500), g = gain(0); chain(o, f, g, out); o.start(t); o.stop(t + d + 0.05);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.09, t + 0.005); g.gain.setValueAtTime(0.09, t + d); g.gain.linearRampToValueAtTime(0, t + d + 0.03);
    },
    tonk(t, { v = 1, f: fr = 300 }) { // plastic bodywork knock
      const o = osc('triangle', fr), g = gain(0); o.frequency.exponentialRampToValueAtTime(fr * 0.5, t + 0.08); chain(o, g, out); o.start(t); o.stop(t + 0.2); env(g, t, 0.001, 0.01, 0.12, 0.45 * v);
      const n = noise(), f = bp(1600, 2), g2 = gain(0); chain(n, f, g2, out); n.start(t); n.stop(t + 0.08); env(g2, t, 0.001, 0.005, 0.05, 0.35 * v);
    },
    skid(t, { d, v = 1 }) {
      const n = noise(), f = bp(2600, 6), g = gain(0); chain(n, f, g, out); n.start(t); n.stop(t + d);
      f.frequency.setValueAtTime(2900, t); f.frequency.linearRampToValueAtTime(2100, t + d);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.16 * v, t + 0.04); g.gain.exponentialRampToValueAtTime(0.0005, t + d);
    },
    tyreThud(t, { v = 1 }) { // rubber stack: boing
      const o = osc('sine', 120), g = gain(0); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(70, t + 0.25); chain(o, g, out); o.start(t); o.stop(t + 0.4); env(g, t, 0.003, 0.02, 0.3, 0.6 * v);
      const w = osc('sine', 14), wg = gain(20); chain(w, wg, o.frequency); w.start(t); w.stop(t + 0.4);
      const n = noise(), f = lp(500), g2 = gain(0); chain(n, f, g2, out); n.start(t); n.stop(t + 0.12); env(g2, t, 0.001, 0.01, 0.08, 0.4 * v);
    },
    rattle(t, { d }) { // over the kerbs
      for (let c = t; c < t + d; c += 0.032) {
        const n = noise(), f = bp(700 + 300 * Math.sin(c * 40), 2), g = gain(0); chain(n, f, g, out); n.start(c); n.stop(c + 0.03); env(g, c, 0.001, 0.004, 0.02, 0.28);
      }
    },
    clatter(t, { v = 1 }) {
      const R = rng(Math.floor(t * 100));
      for (let i = 0; i < 5; i++) { const s = t + i * (0.05 + R() * 0.05); S.tonk(s, { v: v * 0.5 * (1 - i * 0.15), f: 380 + R() * 200 }); }
    },
    click(t, { v = 0.5 }) {
      const n = noise(), f = bp(3200, 4), g = gain(0); chain(n, f, g, out); n.start(t); n.stop(t + 0.03); env(g, t, 0.001, 0.003, 0.015, v);
    },
    whoosh(t, { v = 1, d = 0.3 }) {
      const n = noise(), f = bp(900, 1.2), g = gain(0); chain(n, f, g, out); n.start(t); n.stop(t + d + 0.05);
      f.frequency.setValueAtTime(500, t); f.frequency.exponentialRampToValueAtTime(1800, t + d * 0.5); f.frequency.exponentialRampToValueAtTime(600, t + d);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.12 * v, t + d * 0.45); g.gain.linearRampToValueAtTime(0, t + d);
    },
    thud(t, { v = 1 }) {
      const o = osc('sine', 90), g = gain(0); o.frequency.exponentialRampToValueAtTime(45, t + 0.12); chain(o, g, out); o.start(t); o.stop(t + 0.25); env(g, t, 0.002, 0.01, 0.15, 0.55 * v);
      const n = noise(), f = lp(400), g2 = gain(0); chain(n, f, g2, out); n.start(t); n.stop(t + 0.08); env(g2, t, 0.001, 0.005, 0.05, 0.3 * v);
    },
    fenceHit(t, { v = 1 }) { // chain-link: a bright jangle
      const R = rng(Math.floor(t * 1000));
      const n = noise(), f = hp(2500), g = gain(0); chain(n, f, g, out); n.start(t); n.stop(t + 0.25); env(g, t, 0.001, 0.01, 0.18, 0.12 * v);
      for (let i = 0; i < 4; i++) { const o = osc('square', 1800 + R() * 2600), og = gain(0); chain(o, bp(3000, 2), og, out); const s = t + R() * 0.05; o.start(s); o.stop(s + 0.1); env(og, s, 0.001, 0.005, 0.07, 0.03 * v); }
      S.thud(t, { v: 0.25 * v });
    },
    slide(t, { d, slow }) { // knees on smooth concrete: a long hissing skid that slows
      const n = noise(), f = bp(slow ? 450 : 1200, 1.2), g = gain(0); chain(n, f, g, out); n.start(t); n.stop(t + d);
      f.frequency.setValueAtTime(slow ? 520 : 1500, t); f.frequency.exponentialRampToValueAtTime(slow ? 300 : 600, t + d);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(slow ? 0.1 : 0.2, t + 0.05); g.gain.exponentialRampToValueAtTime(0.001, t + d);
    },
    kiss(t) { // MWAH
      const n = noise(), f = bp(1400, 3), g = gain(0); chain(n, f, g, out); n.start(t); n.stop(t + 0.12); env(g, t, 0.002, 0.03, 0.06, 0.25);
      const o = osc('sine', 900), og = gain(0); o.frequency.setValueAtTime(500, t + 0.1); o.frequency.exponentialRampToValueAtTime(1400, t + 0.16); chain(o, og, out); o.start(t + 0.1); o.stop(t + 0.22); env(og, t + 0.1, 0.002, 0.02, 0.05, 0.25);
    },
    slosh(t, { d }) {
      for (let c = t; c < t + d; c += 0.092) {
        const n = noise(), f = bp(600, 2), g = gain(0); chain(n, f, g, out); n.start(c); n.stop(c + 0.09);
        f.frequency.setValueAtTime(400, c); f.frequency.exponentialRampToValueAtTime(900, c + 0.07); env(g, c, 0.01, 0.02, 0.05, 0.2);
      }
    },
    pop(t) {
      const o = osc('sine', 600), g = gain(0); o.frequency.setValueAtTime(900, t); o.frequency.exponentialRampToValueAtTime(220, t + 0.06); chain(o, g, out); o.start(t); o.stop(t + 0.12); env(g, t, 0.001, 0.005, 0.06, 0.5);
      const n = noise(), f = hp(1500), g2 = gain(0); chain(n, f, g2, out); n.start(t); n.stop(t + 0.1); env(g2, t, 0.001, 0.01, 0.06, 0.4);
    },
    spray(t, { d }) { // pressurised fizz
      const n = noise(), f = hp(2200), g = gain(0); chain(n, f, g, out); n.start(t); n.stop(t + d + 0.3);
      const n2 = noise(), f2 = bp(5200, 1), g2 = gain(0); chain(n2, f2, g2, out); n2.start(t); n2.stop(t + d + 0.3);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.22, t + 0.05); g.gain.linearRampToValueAtTime(0.14, t + d * 0.7); g.gain.linearRampToValueAtTime(0, t + d + 0.25);
      g2.gain.setValueAtTime(0, t); g2.gain.linearRampToValueAtTime(0.08, t + 0.05); g2.gain.linearRampToValueAtTime(0, t + d + 0.25);
    },
    clunk(t, { v = 0.5 }) {
      const o = osc('sine', 140), g = gain(0); o.frequency.exponentialRampToValueAtTime(60, t + 0.12); chain(o, g, out); o.start(t); o.stop(t + 0.3); env(g, t, 0.002, 0.01, 0.15, 0.5 * v);
      const n = noise(), f = bp(800, 2), g2 = gain(0); chain(n, f, g2, out); n.start(t); n.stop(t + 0.1); env(g2, t, 0.001, 0.005, 0.05, 0.4 * v);
    },
    lightOff(t, { v = 1 }) { // the big contactor clunk, and the tubes' ping dying
      S.clunk(t, { v });
      const o = osc('sine', 2200), g = gain(0); o.frequency.exponentialRampToValueAtTime(1500, t + 0.4); chain(o, g, out); o.start(t); o.stop(t + 0.5); env(g, t, 0.002, 0.02, 0.35, 0.02 * v);
      const n = noise(), f = lp(180), g2 = gain(0); chain(n, f, g2, out); n.start(t); n.stop(t + 0.6); env(g2, t, 0.002, 0.03, 0.5, 0.25 * v);
    },
    remoteBeep(t) {
      for (const [dt, fr] of [[0, 1760], [0.09, 2350]]) { const o = osc('square', fr), g = gain(0); chain(o, lp(4000), g, out); o.start(t + dt); o.stop(t + dt + 0.08); env(g, t + dt, 0.002, 0.05, 0.02, 0.06); }
    },
    powerDown(t) { // the limiter cutting in: a sad descending whine
      const o = osc('sawtooth', 420), g = gain(0); chain(o, lp(1200), g, out);
      o.frequency.setValueAtTime(420, t); o.frequency.exponentialRampToValueAtTime(90, t + 0.7);
      o.start(t); o.stop(t + 0.8); env(g, t, 0.01, 0.3, 0.4, 0.07);
    },
    party(t, { d }) { // behind the party door: Happy Birthday, muffled
      const N = [[67, 0.75], [67, 0.25], [69, 1], [67, 1], [72, 1], [71, 2], [67, 0.75], [67, 0.25], [69, 1], [67, 1], [74, 1], [72, 2],
        [67, 0.75], [67, 0.25], [79, 1], [76, 1], [72, 1], [71, 1], [69, 2], [77, 0.75], [77, 0.25], [76, 1], [72, 1], [74, 1], [72, 2]];
      const beat = 0.34, f = lp(650, 0.8), g = gain(0); chain(f, g, out);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.11, t + 0.4); g.gain.setValueAtTime(0.11, t + d - 0.02); g.gain.linearRampToValueAtTime(0, t + d + 0.03);
      let s = t + 0.15;
      for (const [m, b] of N) {
        if (s > t + d) break;
        const fr = 440 * 2 ** ((m - 69) / 12), o = osc('square', fr), og = gain(0); chain(o, og, f);
        const len = b * beat; o.start(s); o.stop(Math.min(s + len, t + d + 0.05)); env(og, s, 0.01, len * 0.6, len * 0.35, 0.5);
        s += len;
      }
      const n = noise(), nf = bp(700, 0.6), ng = gain(0); chain(n, nf, ng, out); n.start(t); n.stop(t + d + 0.05); // kids' chatter wash
      ng.gain.setValueAtTime(0, t); ng.gain.linearRampToValueAtTime(0.03, t + 0.4); ng.gain.setValueAtTime(0.03, t + d - 0.02); ng.gain.linearRampToValueAtTime(0, t + d + 0.03);
    },
    doorShut(t) { S.thud(t, { v: 1 }); S.click(t + 0.06, { v: 0.4 }); },
    step(t, { v = 0.5 }) {
      const n = noise(), f = lp(800), g = gain(0); chain(n, f, g, out); n.start(t); n.stop(t + 0.08); env(g, t, 0.002, 0.01, 0.05, 0.3 * v);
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
