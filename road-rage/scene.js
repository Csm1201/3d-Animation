// Road Rage — a short 3D animation built from primitives with three.js.
// Everything is a pure function of time t, so the film can be scrubbed and
// rendered frame-by-frame (see render-video.mjs).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const STORY = 38; // story-time length; all choreography below is in story time
// [story, film] knots: slows the stopped-car honk, the reveal, the frozen pause and the slow turn
// [story, film] keyframes. The film opens cold on the first brake check (story START), no title card.
// Hook: a flash-forward teaser plays first (film 0..TEASE): tight on Dale as Brenda's shadow rises over
// him while she unfolds out of her car (story TS0..TS1). She is never in frame. Then hard cut to the story.
const TEASE = 2.8, TS0 = 20.25, TS1 = 21.85;
const START = 3.0;
const WARP = [[0, 0], [11.7, 11.7], [12.0, 13.0], [20.1, 21.1], [22.3, 24.2], [24.7, 27.4], [27.3, 30.7], [STORY, 39.8]]
  .filter(([st]) => st > START).map(([st, f]) => [st, f - START + TEASE]);
WARP.unshift([START, TEASE]);
// no end card: cut out a beat after the final meep (story END), keeping the last segment's speed
const END = 35.0;
{ const [s0, f0] = WARP[WARP.length - 2], [s1, f1] = WARP[WARP.length - 1]; WARP[WARP.length - 1] = [END, f0 + (f1 - f0) * (END - s0) / (s1 - s0)]; }
export const DURATION = WARP[WARP.length - 1][1];
const toStory = (f) => { if (f < TEASE) return TS0 + (TS1 - TS0) * f / TEASE; for (let i = 1; i < WARP.length; i++) if (f <= WARP[i][1]) { const [s0, f0] = WARP[i - 1], [s1, f1] = WARP[i]; return s0 + (s1 - s0) * (f - f0) / (f1 - f0); } return END; };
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
const SKY = new THREE.Color(0x9fd0f5);
const SUN_DIR = new THREE.Vector3(-0.8, 0.28, -0.55).normalize(); // low, warm, from behind-left
scene.background = SKY;
scene.fog = new THREE.Fog(0xe8c9a8, 40, 220);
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
const sun = new THREE.DirectionalLight(0xffc488, 3.6);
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
    uniforms: { top: { value: new THREE.Color(0x3a6db5) }, mid: { value: new THREE.Color(0x9fc0e0) }, bottom: { value: new THREE.Color(0xffc995) },
      sunDir: { value: SUN_DIR }, sunCol: { value: new THREE.Color(0xffb46a) } },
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

// ───────────────────────────── world ─────────────────────────────
const LZ = 1.8; // lane centre (cars drive along +x in the +z lane)
{
  const R = rng(7);
  const noiseTex = (w, h, paint, rx, ry) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    paint(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8;
    return t;
  };
  const grassTex = noiseTex(512, 512, (g, w, h) => {
    g.fillStyle = '#6f9f48'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1400; i++) {
      const r = 6 + R() * 40, x = R() * w, y = R() * h;
      const l = 30 + R() * 16, hue = 80 + R() * 25;
      g.fillStyle = `hsla(${hue},${38 + R() * 20}%,${l}%,0.18)`;
      g.beginPath(); g.arc(x, y, r, 0, 2 * PI); g.fill();
    }
    for (let i = 0; i < 9000; i++) { g.fillStyle = `hsla(${70 + R() * 40},45%,${22 + R() * 30}%,0.5)`; g.fillRect(R() * w, R() * h, 1.5, 3); }
  }, 260, 130);
  const ground = mesh(scene, new THREE.PlaneGeometry(1400, 700), new THREE.MeshStandardMaterial({ map: grassTex, roughness: 1 }), [0, 0, 0], [-PI / 2, 0, 0]);
  ground.castShadow = false;
  const roadTex = noiseTex(256, 512, (g, w, h) => {
    g.fillStyle = '#45474b'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 26000; i++) { const l = 18 + R() * 30; g.fillStyle = `rgba(${l * 2.4},${l * 2.4},${l * 2.5},0.35)`; g.fillRect(R() * w, R() * h, 1.2, 1.2); }
    // darker worn wheel tracks in each lane (v axis = across the road)
    for (const zc of [-2.6, -1.0, 1.0, 2.6]) {
      const y = (zc / 8 + 0.5) * h, grd = g.createLinearGradient(0, y - 22, 0, y + 22);
      grd.addColorStop(0, 'rgba(0,0,0,0)'); grd.addColorStop(0.5, 'rgba(20,20,24,0.28)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = grd; g.fillRect(0, y - 22, w, 44);
    }
    for (let i = 0; i < 14; i++) { g.strokeStyle = 'rgba(25,25,28,0.5)'; g.lineWidth = 1.5; g.beginPath(); let x = R() * w, y = R() * h; g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (R() - 0.5) * 40; y += (R() - 0.5) * 40; g.lineTo(x, y); } g.stroke(); }
  }, 1, 1);
  roadTex.repeat.set(125, 1); roadTex.rotation = 0;
  // the texture is drawn with v across the road; rotate UVs so u runs along x
  const roadGeo = new THREE.PlaneGeometry(500, 8);
  const ruv = roadGeo.attributes.uv; for (let i = 0; i < ruv.count; i++) ruv.setXY(i, ruv.getX(i), ruv.getY(i));
  const road = mesh(scene, roadGeo, new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.92 }), [50, 0.01, 0], [-PI / 2, 0, 0]);
  road.castShadow = false;
  for (const z of [-4.6, 4.6]) {
    const sh = mesh(scene, new THREE.PlaneGeometry(500, 1.2), std(0x8f8468, 1), [50, 0.008, z], [-PI / 2, 0, 0]);
    sh.castShadow = false;
  }
  const white = std(0xe4e4dc, 0.8), yellow = std(0xe0b12c, 0.8);
  for (const z of [-3.75, 3.75]) {
    const l = mesh(scene, new THREE.PlaneGeometry(500, 0.14), white, [50, 0.02, z], [-PI / 2, 0, 0]);
    l.castShadow = false;
  }
  const dashGeo = new THREE.PlaneGeometry(3, 0.14);
  const dashes = new THREE.InstancedMesh(dashGeo, yellow, 90);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-PI / 2, 0, 0));
  for (let i = 0; i < 90; i++) {
    m4.compose(new THREE.Vector3(-190 + i * 6, 0.02, 0), q, new THREE.Vector3(1, 1, 1));
    dashes.setMatrixAt(i, m4);
  }
  dashes.receiveShadow = true; scene.add(dashes);

  // ── vegetation: lumpy multi-lobe trees, layered pines, bushes, grass tufts; per-instance colour variation
  const lumpy = (geo, amt, seed) => {
    // displace vertices along their direction by a position hash (shared vertices move together)
    const p = geo.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const h = Math.sin(v.x * 12.9898 + v.y * 78.233 + v.z * 37.719 + seed) * 43758.5453;
      const n = (h - Math.floor(h)) * 2 - 1;
      v.multiplyScalar(1 + n * amt);
      p.setXYZ(i, v.x, v.y, v.z);
    }
    geo.computeVertexNormals();
    return geo;
  };
  const merge = (parts) => {
    // parts: [geometry, matrix] (indexed geometries)
    let nPos = 0, nIdx = 0;
    for (const [g] of parts) { nPos += g.attributes.position.count; nIdx += g.index.count; }
    const pos = new Float32Array(nPos * 3), nor = new Float32Array(nPos * 3), idx = new Uint32Array(nIdx);
    let po = 0, io = 0;
    for (const [g, m] of parts) {
      g.applyMatrix4(m);
      pos.set(g.attributes.position.array, po * 3); nor.set(g.attributes.normal.array, po * 3);
      for (let i = 0; i < g.index.count; i++) idx[io + i] = g.index.array[i] + po;
      po += g.attributes.position.count; io += g.index.count;
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    out.setIndex(new THREE.BufferAttribute(idx, 1));
    return out;
  };
  const M = (x, y, z, s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion(), new THREE.Vector3(s, s * 0.9, s));
  const crownGeo = merge([
    [lumpy(new THREE.SphereGeometry(1.25, 14, 10), 0.13, 1), M(0, 0, 0)],
    [lumpy(new THREE.SphereGeometry(0.95, 12, 9), 0.15, 2), M(0.85, -0.35, 0.3)],
    [lumpy(new THREE.SphereGeometry(0.9, 12, 9), 0.15, 3), M(-0.75, -0.3, -0.4)],
    [lumpy(new THREE.SphereGeometry(0.85, 12, 9), 0.15, 4), M(0.1, 0.75, -0.2)],
    [lumpy(new THREE.SphereGeometry(0.8, 12, 9), 0.15, 5), M(-0.2, -0.45, 0.85)],
  ]);
  const pineGeo = merge([
    [lumpy(new THREE.ConeGeometry(1.45, 2.2, 10, 2), 0.06, 6), M(0, -1.1, 0)],
    [lumpy(new THREE.ConeGeometry(1.15, 1.9, 10, 2), 0.06, 7), M(0, 0.0, 0)],
    [lumpy(new THREE.ConeGeometry(0.8, 1.6, 9, 2), 0.06, 8), M(0, 1.0, 0)],
    [lumpy(new THREE.ConeGeometry(0.45, 1.1, 8, 1), 0.05, 9), M(0, 1.8, 0)],
  ]);
  const trunkGeo = new THREE.CylinderGeometry(0.13, 0.24, 2.4, 8);
  const trunks = [], crowns = [], pines = [];
  for (let i = 0; i < 300; i++) {
    const side = R() < 0.62 ? 1 : -1;
    const z = side > 0 ? 8 + R() * 70 : -(17 + R() * 60);
    const x = -160 + R() * 380;
    const s = 0.7 + R() * 0.9;
    const tilt = (R() - 0.5) * 0.08;
    const kind = R() < 0.4 ? 'pine' : 'round';
    trunks.push({ x, z, s: s * (kind === 'pine' ? 0.8 : 1), r: R() * PI, tilt, sy: 1 });
    (kind === 'pine' ? pines : crowns).push({ x, z, s, r: R() * PI, tilt, sy: 0.85 + R() * 0.35 });
  }
  const tint = (base, R, spread) => { const c = new THREE.Color(base); const hsl = {}; c.getHSL(hsl); return c.setHSL(hsl.h + (R() - 0.5) * spread * 0.15, hsl.s * (0.8 + R() * 0.3), hsl.l * (0.75 + R() * 0.45)); };
  const mk = (geo, mat, arr, yOf, sc = 1, colorOf = null) => {
    const im = new THREE.InstancedMesh(geo, mat, arr.length);
    arr.forEach((o, i) => {
      m4.compose(new THREE.Vector3(o.x, yOf(o), o.z),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(o.tilt || 0, o.r || 0, (o.tilt || 0) * 0.7)),
        new THREE.Vector3(o.s * sc, o.s * sc * (o.sy || 1), o.s * sc));
      im.setMatrixAt(i, m4);
      if (colorOf) im.setColorAt(i, colorOf(o));
    });
    im.castShadow = true; im.receiveShadow = true; scene.add(im);
    return im;
  };
  mk(trunkGeo, std(0xffffff, 0.95), trunks, (o) => 1.2 * o.s, 1, () => tint(0x5e4632, R, 0.5));
  mk(crownGeo, std(0xffffff, 0.9), crowns, (o) => 3.3 * o.s, 1, () => tint(R() < 0.25 ? 0x6a8f3a : 0x3f7a35, R, 1));
  mk(pineGeo, std(0xffffff, 0.9), pines, (o) => 3.4 * o.s, 1, () => tint(0x2c5a34, R, 0.6));

  // bushes
  const bushGeo = merge([
    [lumpy(new THREE.SphereGeometry(0.6, 10, 8), 0.15, 11), M(0, 0, 0)],
    [lumpy(new THREE.SphereGeometry(0.45, 10, 8), 0.15, 12), M(0.5, -0.1, 0.1)],
    [lumpy(new THREE.SphereGeometry(0.4, 10, 8), 0.15, 13), M(-0.45, -0.12, -0.1)],
  ]);
  const bushes = [];
  for (let i = 0; i < 220; i++) {
    const side = R() < 0.6 ? 1 : -1;
    bushes.push({ x: -160 + R() * 380, z: side * (6 + R() * 12) + (side < 0 ? -8 : 0), s: 0.6 + R() * 0.8, r: R() * 3, sy: 0.7 + R() * 0.3 });
  }
  mk(bushGeo, std(0xffffff, 0.9), bushes, (o) => 0.3 * o.s, 1, () => tint(0x4a8a3c, R, 1));

  // grass tufts (three crossed blades) along the verges near the action
  const blade = () => { const g = new THREE.ConeGeometry(0.022, 0.2, 3, 1); g.translate(0, 0.1, 0); return g; };
  const tuftParts = [];
  for (let k = 0; k < 7; k++) {
    const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler((R() - 0.5) * 0.6, R() * PI, (R() - 0.5) * 0.6));
    m.setPosition((R() - 0.5) * 0.12, 0, (R() - 0.5) * 0.12);
    tuftParts.push([blade(), m]);
  }
  const tuftGeo = merge(tuftParts);
  const tufts = [];
  for (let i = 0; i < 9000; i++) {
    const side = R() < 0.5 ? 1 : -1;
    const z = side * (4.2 + Math.pow(R(), 1.6) * 14);
    tufts.push({ x: -40 + R() * 160, z, s: 0.5 + R() * 0.7, r: R() * PI });
  }
  const tuftMesh = mk(tuftGeo, std(0xffffff, 0.95), tufts, () => 0, 1, (o) => tint(Math.abs(o.z) < 5.3 ? 0x7f8f52 : 0x5f8f42, R, 0.6));
  tuftMesh.castShadow = false;

  // telephone poles + wires
  const poleMat = std(0x7a5a3c, 0.9);
  const wireMat = new THREE.LineBasicMaterial({ color: 0x222222 });
  const tops = [];
  for (let x = -150; x <= 230; x += 32) {
    mesh(scene, new THREE.CylinderGeometry(0.12, 0.16, 8, 8), poleMat, [x, 4, 6.4]);
    mesh(scene, boxG(0.15, 0.15, 1.8), poleMat, [x, 7.4, 6.4]);
    tops.push(x);
  }
  for (const dz of [-0.75, 0, 0.75]) {
    const pts = [];
    for (let i = 0; i < tops.length - 1; i++) {
      for (let k = 0; k <= 8; k++) {
        const u = k / 8, x = lerp(tops[i], tops[i + 1], u);
        pts.push(new THREE.Vector3(x, 7.5 - Math.sin(u * PI) * 0.6, 6.4 + dz));
      }
    }
    scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), wireMat));
  }

  // hills + clouds
  const hillMat = std(0x5e9446, 1);
  for (let i = 0; i < 16; i++) {
    const h = mesh(scene, sphG(1, 24, 12), hillMat, [-200 + i * 38 + R() * 20, -4, 110 + R() * 90], [0, 0, 0],
      [30 + R() * 30, 14 + R() * 16, 25 + R() * 20]);
    h.castShadow = false;
  }
  const farMat = std(0x7fa7c4, 1);
  for (let i = 0; i < 10; i++) {
    const h = mesh(scene, new THREE.ConeGeometry(1, 1, 6), farMat, [-260 + i * 70 + R() * 30, 18, 300 + R() * 60], [0, R(), 0],
      [60 + R() * 40, 40 + R() * 30, 60]);
    h.castShadow = false;
  }
  const cloudMat = new THREE.MeshStandardMaterial({ color: 0xfff1e4, roughness: 1, emissive: 0xffc9a0, emissiveIntensity: 0.4 });
  for (let i = 0; i < 18; i++) {
    const g = new THREE.Group();
    g.position.set(-200 + R() * 450, 30 + R() * 25, 90 + R() * 160);
    for (let k = 0; k < 6; k++) {
      const c = new THREE.Mesh(sphG(4 + R() * 4, 12, 8), cloudMat);
      c.position.set(k * 5 - 12 + R() * 3, R() * 3, R() * 4); c.scale.y = 0.6;
      g.add(c);
    }
    scene.add(g);
  }

  // signs
  const signPost = (x, z, tex, w = 1.5, h = 1.9) => {
    mesh(scene, new THREE.CylinderGeometry(0.05, 0.05, 2.6, 8), std(0x888888, 0.4, 0.8), [x, 1.3, z]);
    const s = mesh(scene, new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 }),
      [x - 0.06, 2.4, z], [0, -PI / 2, 0]);
    mesh(scene, new THREE.PlaneGeometry(w, h), std(0x9a9a9a, 0.6), [x + 0.02, 2.4, z], [0, PI / 2, 0]);
    return s;
  };
  signPost(8, -5.6, textTexture([{ text: 'SPEED', font: 'bold 60px Arial' }, { text: 'LIMIT', font: 'bold 60px Arial' }, { text: '45', font: 'bold 150px Arial' }], { w: 300, h: 380, border: '#111' }), 1.2, 1.5);
  signPost(48, 5.6, textTexture([{ text: 'PLEASE', font: 'bold 64px Arial' }, { text: 'DRIVE', font: 'bold 64px Arial' }, { text: 'NICELY', font: 'bold 64px Arial' }], { w: 360, h: 300, bg: '#ffd400', border: '#111' }), 1.6, 1.4);
  // mailbox near the stop point
  mesh(scene, new THREE.CylinderGeometry(0.05, 0.05, 1.1, 6), poleMat, [70, 0.55, 5.4]);
  mesh(scene, boxG(0.5, 0.3, 0.3), std(0x2a5db0, 0.5, 0.3), [70, 1.2, 5.4]);
}

// ───────────────────────────── cars ─────────────────────────────
function makeCar(o) {
  const car = new THREE.Group();
  const body = new THREE.Group(); car.add(body);
  const L = o.len, W = 1.9, half = L / 2;
  const paint = new THREE.MeshPhysicalMaterial({ color: o.color, roughness: 0.38, metalness: 0.35, clearcoat: 1, clearcoatRoughness: 0.06 });
  const interior = std(0x2a2a2e, 0.9);
  const dark = std(0x1d1e22, 0.6);
  const chrome = std(0xd6dbe0, 0.25, 0.9);
  const glass = new THREE.MeshPhysicalMaterial({ color: o.glass, roughness: 0.03, metalness: 0.1, clearcoat: 1, transparent: true, opacity: o.glassOpacity, depthWrite: false });
  const yb = 0.34, yt = 0.98, hB = yt - yb, yc = (yb + yt) / 2;
  const dF = 0.55, dR = -0.65;
  // lower body: front, rear, middle (door hole on -z side)
  mesh(body, rboxG(half - dF, hB, W, 0.14), o.hoodColor ? [paint, paint, std(o.hoodColor, 0.6), paint, paint, paint] : paint, [(half + dF) / 2, yc, 0]);
  mesh(body, rboxG(half + dR, hB, W, 0.14), paint, [(-half + dR) / 2, yc, 0]);
  mesh(body, boxG(dF - dR, hB, W / 2 + 0.75), [paint, paint, interior, paint, paint, interior], [(dF + dR) / 2, yc, (W / 2 - 0.75) / 2]);
  // rounded nose / tail caps
  mesh(body, new THREE.CylinderGeometry(hB / 2, hB / 2, W, 16, 1, false, 0, PI), paint, [half, yc, 0], [PI / 2, 0, 0], [0.45, 1, 1]);
  // cabin (side profile extruded)
  const xr = -half + 0.55, xf = half - 1.35, ch = 0.6;
  const shp = new THREE.Shape();
  shp.moveTo(xr, 0); shp.lineTo(xf, 0); shp.lineTo(xf - 0.55, ch); shp.lineTo(xr + 0.3, ch); shp.lineTo(xr, 0);
  const cabGeo = new THREE.ExtrudeGeometry(shp, { depth: W - 0.16, bevelEnabled: false });
  cabGeo.translate(0, 0, -(W - 0.16) / 2);
  const cab = mesh(body, cabGeo, glass, [0, yt, 0]); cab.castShadow = false;
  mesh(body, rboxG(xf - 0.55 - xr - 0.3 + 0.16, 0.08, W - 0.08, 0.035), paint, [(xf - 0.55 + xr + 0.3) / 2, yt + ch + 0.03, 0]);
  // pillars
  const pil = (x0, x1) => {
    for (const z of [-(W - 0.16) / 2 - 0.01, (W - 0.16) / 2 + 0.01]) {
      const len = Math.hypot(x1 - x0, ch);
      mesh(body, boxG(0.08, len, 0.05), paint, [(x0 + x1) / 2, yt + ch / 2, z], [0, 0, -Math.atan2(x1 - x0, ch)]);
    }
  };
  pil(xf, xf - 0.55); pil(xr, xr + 0.3); pil(dR - 0.02, dR - 0.02);
  // seats + steering wheel
  mesh(body, boxG(0.18, 0.55, 0.55), interior, [dR + 0.12, yt + 0.12, -0.42], [0, 0, 0.12]);
  mesh(body, boxG(0.12, 0.16, 0.3), interior, [dR + 0.08, yt + 0.48, -0.42]);
  mesh(body, boxG(0.18, 0.55, 0.55), interior, [dR + 0.12, yt + 0.12, 0.42], [0, 0, 0.12]);
  mesh(body, new THREE.TorusGeometry(0.17, 0.025, 8, 20), dark, [0.32, yt + 0.12, -0.42], [0, PI / 2, 0.35]);
  // wheels
  car.userData.wheels = [];
  const tire = std(0x151515, 0.85), hub = std(0xbfc4c9, 0.3, 0.8);
  for (const x of [half - 0.85, -half + 0.85]) for (const z of [-W / 2 + 0.14, W / 2 - 0.14]) {
    const w = new THREE.Group(); w.position.set(x, 0.36, z); car.add(w);
    mesh(w, new THREE.CylinderGeometry(0.36, 0.36, 0.26, 20), tire, [0, 0, 0], [PI / 2, 0, 0]);
    const missing = o.missingHub && x > 0 && z < 0;
    if (!missing) {
      mesh(w, new THREE.CylinderGeometry(0.22, 0.22, 0.27, 6), hub, [0, 0, 0], [PI / 2, 0, 0]);
      mesh(w, boxG(0.34, 0.06, 0.28), dark, [0, 0, 0]);
    }
    car.userData.wheels.push(w);
  }
  // bumpers + grille
  const bumpF = mesh(body, rboxG(0.18, 0.22, W + 0.04, 0.07), dark, [half + 0.06, 0.44, 0]);
  const bumpR = mesh(body, rboxG(0.18, 0.22, W + 0.04, 0.07), dark, [-half - 0.06, 0.44, 0]);
  if (o.saggyBumper) { bumpR.rotation.x = 0.12; bumpR.position.y = 0.38; bumpR.position.z = 0.08; }
  mesh(body, boxG(0.04, 0.2, 0.7), dark, [half + 0.15, 0.72, 0]);
  // lights
  const mkLight = (color, inten) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: inten, roughness: 0.3 });
  const head = mkLight(0xfff6d0, 1.2), tail = mkLight(0xd01010, 0.35), rev = mkLight(0xffffff, 0.0);
  const blinkL = mkLight(0xffa000, 0.05), blinkR = mkLight(0xffa000, 0.05);
  for (const z of [-0.62, 0.62]) {
    mesh(body, boxG(0.06, 0.15, 0.34), head, [half + 0.16, 0.78, z]);
    mesh(body, boxG(0.06, 0.16, 0.36), tail, [-half - 0.01, 0.8, z]);
    mesh(body, boxG(0.06, 0.08, 0.14), rev, [-half - 0.01, 0.62, z * 0.5]);
  }
  for (const [z, m] of [[-0.86, blinkL], [0.86, blinkR]]) {
    mesh(body, boxG(0.06, 0.08, 0.12), m, [half + 0.16, 0.62, z]);
    mesh(body, boxG(0.06, 0.08, 0.12), m, [-half - 0.01, 0.62, z]);
  }
  car.userData.mats = { tail, rev, blinkL, blinkR };
  // plates
  const plate = textTexture([{ text: o.plate, font: 'bold 120px Arial' }], { w: 512, h: 200, bg: '#f7f3e3', border: '#2a3f8f' });
  const plateMat = new THREE.MeshStandardMaterial({ map: plate, roughness: 0.5 });
  mesh(body, new THREE.PlaneGeometry(0.52, 0.2), plateMat, [-half - 0.15, 0.48, 0], [0, -PI / 2, 0]);
  if (o.sticker) {
    mesh(body, new THREE.PlaneGeometry(0.7, 0.24), new THREE.MeshStandardMaterial({ map: o.sticker, roughness: 0.6 }),
      [-half - 0.012, 0.62, 0.55], [0, -PI / 2, 0.06]);
  }
  // driver door (hinged at front edge, -z side)
  const door = new THREE.Group(); door.position.set(dF, 0, -W / 2); body.add(door);
  const doorMat = o.doorColor ? std(o.doorColor, 0.75) : paint;
  mesh(door, rboxG(dF - dR, hB, 0.2, 0.06), [doorMat, doorMat, doorMat, doorMat, interior, doorMat], [-(dF - dR) / 2, yc, 0.1]);
  const dg = mesh(door, boxG(dF - dR - 0.12, ch - 0.04, 0.03), glass, [-(dF - dR) / 2 - 0.04, yt + (ch - 0.04) / 2, 0.05]);
  dg.castShadow = false;
  mesh(door, boxG(0.1, 0.03, 0.04), chrome, [-(dF - dR) + 0.18, yt - 0.12, -0.02]);
  car.userData.door = door;
  if (o.flag) {
    // clip-on window flag: pole on the driver-side rear window, rainbow flag that flaps in the wind
    const pole = mesh(body, new THREE.CylinderGeometry(0.008, 0.008, 0.75, 6), std(0x222222, 0.5), [-0.95, 1.45, -W / 2 + 0.02], [0, 0, 0.32]);
    pole.castShadow = true;
    const c = document.createElement('canvas'); c.width = 240; c.height = 160;
    const g = c.getContext('2d');
    ['#e40303', '#ff8c00', '#ffed00', '#008026', '#004dff', '#750787'].forEach((col, k) => { g.fillStyle = col; g.fillRect(0, k * 160 / 6, 240, 160 / 6 + 1); });
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const geo = new THREE.PlaneGeometry(0.42, 0.28, 14, 3); geo.translate(-0.21, 0, 0); // hinge at the pole (x = 0)
    const flag = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, roughness: 0.8 }));
    flag.castShadow = true;
    const holder = new THREE.Group(); holder.position.set(-0.95 - Math.sin(0.32) * 0.3, 1.45 + Math.cos(0.32) * 0.3 - 0.12, -W / 2 + 0.02);
    holder.add(flag); body.add(holder);
    flag.userData.base = Float32Array.from(geo.attributes.position.array);
    car.userData.flag = flag;
  }
  car.userData.body = body;
  car.traverse((m) => { if (m.isMesh && m.material === glass) m.renderOrder = 2; });
  return car;
}

const stickerTex = textTexture([{ text: 'I ♥ LEG DAY', font: 'bold 92px Arial', color: '#d6005f' }], { w: 600, h: 200, bg: '#fff', border: '#d6005f' });
const frontCar = makeCar({ flag: true, len: 4.0, color: 0xff7eb6, hoodColor: 0x8e959b, doorColor: 0x47b3a3, glass: 0x10141a, glassOpacity: 0.86, plate: '8RK 2T1', saggyBumper: true, missingHub: true, sticker: stickerTex });
const playerCar = makeCar({ len: 4.4, color: 0x2f6fde, glass: 0x9ec9e8, glassOpacity: 0.32, plate: 'HONK 4U' });
scene.add(frontCar, playerCar);

// ───────────────────────────── car motion ─────────────────────────────
const vFrontKeys = [[0, 18.5], [2.2, 17], [3.0, 13], [3.5, 3.5], [4.6, 11], [6.4, 11], [6.9, 5], [7.8, 10], [10.2, 10], [11.0, 0]];
const gapKeys = [[0, -2.5], [3.0, 12], [3.9, 6.6], [5.2, 9.5], [6.5, 9.5], [7.3, 6.2], [8.6, 9], [10.0, 9], [11.7, 6.8]];
const DT = 1 / 240;
const NS = Math.ceil((STORY + 1) / DT);
const fxTab = new Float64Array(NS + 1);
{
  let x = -30;
  for (let i = 0; i <= NS; i++) { fxTab[i] = x; x += keys(vFrontKeys, i * DT) * DT; }
}
function frontX(t) {
  const f = clamp(t, 0, STORY) / DT, i = Math.floor(f);
  return lerp(fxTab[i], fxTab[Math.min(i + 1, NS)], f - i);
}
const REV = [31.6, 33.6];
function playerX(t) { return frontX(t) - keys(gapKeys, t, true) - 3.2 * sseg(t, REV[0], REV[1]); }
function frontZoff(t) {
  // cold open: overtakes in the oncoming lane, then cuts in front of Dale
  const lane = -3.6 * (1 - sseg(t, 0.9, 2.3));
  const amp = keys([[0, 0], [2.0, 0], [2.8, 0.45], [6.8, 0.55], [8.0, 1.35], [9.5, 0.6], [10.6, 0]], t, true);
  return lane + amp * Math.sin(1.7 * t);
}
function playerZoff(t) { return keys([[0, 0.12], [10.5, 0]], t) * Math.sin(0.8 * t + 1); }
function carPose(xf, zf, t) {
  const h = 0.06;
  const x = xf(t), z = zf(t);
  const dx = xf(t + h) - xf(t - h), dz = zf(t + h) - zf(t - h);
  const v = dx / (2 * h);
  const v1 = (xf(t + 0.15) - xf(t + 0.15 - h)) / h, v0 = (xf(t - 0.15 + h) - xf(t - 0.15)) / h;
  const a = (v1 - v0) / 0.3;
  const yaw = Math.abs(dx) > 0.02 ? Math.atan2(-dz, Math.abs(dx)) * Math.sign(dx) : 0;
  return { x, z, yaw, v, a };
}
const frontPose = (t) => carPose(frontX, (u) => LZ + frontZoff(u), t);
const playerPose = (t) => carPose(playerX, (u) => LZ + playerZoff(u), t);
export const FX = frontX(20), PX = playerX(20);

// ───────────────────────────── people ─────────────────────────────
function makePerson(o) {
  const root = new THREE.Group();
  const r = { root };
  const fabric = (c, r) => new THREE.MeshPhysicalMaterial({ color: c, roughness: r, sheen: 0.6, sheenRoughness: 0.6, sheenColor: new THREE.Color(c).lerp(new THREE.Color(0xffffff), 0.4) });
  const skin = new THREE.MeshPhysicalMaterial({ color: o.skin, roughness: 0.52, sheen: 0.25, sheenColor: new THREE.Color(0xffb69a) });
  const top = fabric(o.top, 0.8), bottom = fabric(o.bottom, 0.85), shoe = std(o.shoe, 0.35, 0.1);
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
    const brow = mesh(head, boxG(0.055, 0.013, 0.012), hairM, [s * 0.047, hR + 0.065, hR - 0.0]);
    brow.userData.side = s; r.brows.push(brow);
    if (o.lashes) for (const k of [-1, 0, 1]) mesh(eye, boxG(0.004, 0.02, 0.004), black, [k * 0.012, 0.03, 0.012], [0, 0, -k * 0.4]);
  }
  r.mouth = mesh(head, boxG(0.06, 0.014, 0.014), std(o.lips || 0x7a2a2a, 0.4), [0, hR - 0.05, hR - 0.005]);
  // hair
  if (o.hairStyle === 'big') {
    mesh(head, sphG(0.17, 20, 14), hairM, [0, hR + 0.05, -0.05], [0, 0, 0], [1.15, 1.0, 1.0]);
    mesh(head, sphG(0.08, 14, 10), hairM, [0, hR + 0.21, -0.04]);
    mesh(head, new THREE.SphereGeometry(0.13, 16, 12, 0, 2 * PI, 0, PI / 2), hairM, [0, hR + 0.02, 0.02], [-0.3, 0, 0], [1.02, 0.7, 0.9]);
    for (const s of [-1, 1]) mesh(head, new THREE.TorusGeometry(0.03, 0.006, 6, 14), std(0xf5c542, 0.2, 1), [s * 0.125, hR - 0.05, 0], [0, PI / 2, 0]);
  } else {
    mesh(head, new THREE.SphereGeometry(hR * 1.06, 20, 12, 0, 2 * PI, 0, PI / 2), hairM, [0, hR + 0.02, -0.012], [-0.25, 0, 0], [1, 0.85, 1.05]);
  }
  if (o.sweat) {
    r.sweat = new THREE.Group(); head.add(r.sweat);
    const sm = new THREE.MeshStandardMaterial({ color: 0x7cc8ff, roughness: 0.1, transparent: true, opacity: 0.9 });
    mesh(r.sweat, sphG(0.022), sm, [0.1, hR + 0.07, hR - 0.03]);
    mesh(r.sweat, new THREE.ConeGeometry(0.0215, 0.04, 10), sm, [0.1, hR + 0.1, hR - 0.03]);
    r.sweat.visible = false;
  }
  // arms
  const shX = tR * 0.98, shY = tH - 0.04;
  const upL = 0.29, foreL = 0.27;
  const armR_ = 0.05 + 0.035 * M, foreR_ = 0.042 + 0.026 * M;
  r.arm = {}; r.elbow = {};
  for (const [side, s] of [['L', 1], ['R', -1]]) {
    const arm = new THREE.Group(); arm.position.set(s * shX, shY, 0); spine.add(arm);
    mesh(arm, capG(armR_, upL - armR_), M ? skin : skin, [0, -upL / 2, 0]);
    if (o.sleeves) mesh(arm, capG(armR_ + 0.018, 0.08), top, [0, -0.05, 0]);
    if (M) {
      mesh(arm, sphG(0.1), skin, [0, -0.02, 0], [0, 0, 0], [1.05, 0.95, 1.0]); // delt
      r['bicep' + side] = mesh(arm, sphG(0.075), skin, [0, -upL * 0.55, 0.035], [0, 0, 0], [1, 1.3, 1]);
    }
    const elbow = new THREE.Group(); elbow.position.y = -upL; arm.add(elbow);
    mesh(elbow, capG(foreR_, foreL - foreR_), skin, [0, -foreL / 2, 0]);
    mesh(elbow, sphG(0.05 + 0.02 * M), skin, [0, -foreL - 0.03, 0], [0, 0, 0], [0.8, 1, 0.7]);
    if (o.nails) mesh(elbow, boxG(0.06, 0.02, 0.05), std(0xd6005f, 0.2), [0, -foreL - 0.07, 0.01]);
    r.arm[side] = arm; r.elbow[side] = elbow;
  }
  // legs
  r.leg = {}; r.knee = {}; r.foot = {};
  const thR = 0.075 + 0.05 * M, shR = 0.06 + 0.025 * M;
  for (const [side, s] of [['L', 1], ['R', -1]]) {
    const leg = new THREE.Group(); leg.position.set(s * (0.09 + 0.03 * M), 0, 0); hips.add(leg);
    mesh(leg, capG(thR, thigh - thR), bottom, [0, -thigh / 2, 0]);
    const knee = new THREE.Group(); knee.position.y = -thigh; leg.add(knee);
    mesh(knee, capG(shR, shin - shR), o.bareShins ? skin : bottom, [0, -shin / 2, 0]);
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

const guy = makePerson({ skin: 0xf0c29a, top: 0x58b4e8, bottom: 0x2f3f66, shoe: 0xeeeeee, hair: 0x4a2f1b, sleeves: true, sweat: true });
const lady = makePerson({ skin: 0xc98b62, top: 0xe0157a, bottom: 0x2b2b3a, shoe: 0xc8102e, hair: 0xf3d36b, muscle: 1, heels: true, scale: 1.38, lashes: true, lips: 0xd01040, hairStyle: 'big', nails: true });
scene.add(guy.root, lady.root);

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

// ───────────── timeline / choreography ─────────────
const T = {
  pDoorOpen: [12.0, 12.5], swivelOut: [12.5, 13.0], standUp: [13.0, 13.45], stepOut: [13.45, 13.85], slam: [13.85, 14.1],
  storm: [14.15, 17.0], point: [17.0, 18.4], fDoorOpen: [18.4, 19.0],
  heel: [19.0, 20.1], rise: [20.1, 21.8], ladyStep: [21.8, 22.4], flex: [22.5, 24.4], hipsOn: [24.4, 24.9],
  turn: [24.7, 27.3], back: [27.3, 29.4], pDoor2: [28.95, 29.4], stepIn: [29.4, 29.75], sitDown: [29.75, 30.1], swivelIn: [30.1, 30.5], close2: [30.5, 30.75],
};
const SEAT = { lx: -0.2, lz: -0.42, y: 0.62 };
const OUT = { lx: -0.3, lz: -1.5 };   // standing in the gap between the open door and the car
const CLEAR = { lx: -0.55, lz: -2.4 }; // past the end of the open door, outside its swing
const STOP_SPOT = () => [FX - 2.75, LZ - 1.95];
const BACK_SPOT = () => [PX - 0.55, LZ - 2.45]; // clear of the door's swing while it opens
// Voice lines (story time). Audio files are optional: drop road-rage/audio/<name>.mp3 in and they play
// in the live page and in render-video.mjs; no on-screen text.
const VOICE = [
  { name: 'dale-car', t: 7.9, d: 2.3, who: 'dale' },
  { name: 'dale-hey', t: 14.6, d: 2.0, who: 'dale' },
  { name: 'dale-out', t: 17.05, d: 1.2, who: 'dale' },
  { name: 'dale-fair', t: 26.2, d: 2.8, who: 'dale', gain: 1.0 }, // spans the slow-mo boundary: 2.85 s of audio ≈ 2.8 s story time
  { name: 'brenda-bye', t: 31.6, d: 1.5, who: 'brenda', gain: 1.0 },
];
const talking = (who, t) => VOICE.some((v) => v.who === who && t >= v.t && t <= v.t + v.d);
const HONKS = [[3.7, 0.25, 'honk.', 's'], [7.15, 0.22, 'HONK HONK!', 'm'], [7.45, 0.22, null], [11.72, 0.26, 'HOOOOOONK!!!', 'l']];
const honkAt = (t) => { for (const [s, d] of HONKS) if (t >= s && t <= s + d) return 1; return 0; };

function guyState(t) {
  const pp = fullPlayerPose(t);
  const seatW = toWorld(pp, SEAT.lx, SEAT.lz), outW = toWorld(pp, OUT.lx, OUT.lz);
  const seatY = SEAT.y - (guy.d.shin + guy.d.ankle) + pp.bodyY;
  let x, z, y = 0, yaw, pose, phase = null;
  const sit = P.sit();
  if (t < T.swivelOut[0] || t >= T.close2[0]) {
    [x, z] = seatW; y = seatY; yaw = pp.yaw + FACE_PX;
    pose = sit;
    // honk pounding + head shaking
    const hk = honkAt(t);
    pose.aRX = -1.25 - 0.25 * hk; pose.eRX = -0.25 + 0.2 * hk;
    pose.brow = t < 30 ? keys([[0, 0.2], [3.2, 1], [30, 1]], t) : -0.6;
    pose.mouth = hk * 0.8;
    if (t > 7 && t < 10) pose.headY = 0.25 * Math.sin(t * 9) * sseg(t, 7, 7.4);
    if (talking('dale', t)) { pose.mouth = 0.25 + 0.45 * Math.abs(Math.sin(t * 15)); pose.aLX = -1.6 + 0.2 * Math.sin(t * 11); pose.eLX = -0.9; pose.aLZ = 0.5; }
    if (t > 3.3 && t < 4.2) pose.spineX = 0.25 * Math.sin(seg(t, 3.3, 4.2) * PI);
    if (t >= T.close2[0]) { pose.brow = -0.8; pose.eyeS = 0.2; pose.headY = 0; pose.mouth = 0; }
  } else if (t < T.standUp[0]) {
    const u = sseg(t, ...T.swivelOut);
    const mid = toWorld(pp, SEAT.lx, -0.85);
    x = lerp(seatW[0], mid[0], u); z = lerp(seatW[1], mid[1], u); y = seatY;
    yaw = pp.yaw + lerp(FACE_PX, FACE_NZ, u);
    pose = sit; pose.aRX = lerp(-0.95, -0.3, u); pose.aLX = lerp(-0.95, -0.3, u); pose.brow = 1;
  } else if (t < T.storm[0]) {
    const u = sseg(t, ...T.standUp);
    const mid = toWorld(pp, SEAT.lx, -0.85), clearW = toWorld(pp, CLEAR.lx, CLEAR.lz);
    // stand up in the door gap, then step back around the end of the open door before shutting it
    const uo = sseg(t, ...T.stepOut);
    x = lerp(lerp(mid[0], outW[0], u), clearW[0], uo); z = lerp(lerp(mid[1], outW[1], u), clearW[1], uo);
    y = lerp(seatY, 0, u);
    const us = sseg(t, ...T.slam);
    yaw = pp.yaw + lerp(FACE_NZ, FACE_PX + 2 * PI, us);
    pose = blend(P.sit(), P.stand(), u);
    const step = Math.sin(seg(t, ...T.stepOut) * PI);
    if (step > 0) pose = blend(pose, P.walk(seg(t, ...T.stepOut) * 2 * PI, 0.45, 0.4), step);
    // slam: right arm sweeps the door shut
    const sl = Math.sin(seg(t, ...T.slam) * PI);
    pose.aLX = -1.2 * sl; pose.aLZ = 0.6 * sl; pose.brow = 1; pose.mouth = 0.3 * sl;
  } else if (t < T.point[0]) {
    const u = seg(t, ...T.storm), e = smooth(u);
    const [sx, sz] = STOP_SPOT(), [cx, cz] = toWorld(pp, CLEAR.lx, CLEAR.lz);
    x = lerp(cx, sx, e); z = lerp(cz, sz, e); yaw = FACE_PX;
    const dist = Math.hypot(sx - cx, sz - cz) * e;
    phase = dist / 0.62 * PI;
    pose = P.walk(phase, 0.6, 0.5);
    pose.brow = 1; pose.spineX = 0.12;
    const wave = sseg(t, 14.4, 14.8);
    pose.aRX = lerp(pose.aRX, -2.3 + 0.45 * Math.sin(t * 13), wave);
    pose.aLX = lerp(pose.aLX, -2.0 + 0.45 * Math.sin(t * 13 + 2), wave);
    pose.aRZ = lerp(pose.aRZ, -0.35, wave); pose.aLZ = lerp(pose.aLZ, 0.35, wave);
    pose.eRX = lerp(pose.eRX, -0.7, wave); pose.eLX = lerp(pose.eLX, -0.7, wave);
    pose.mouth = 0.4 + 0.4 * Math.abs(Math.sin(t * 9));
    pose.headY = 0.1 * Math.sin(t * 7);
  } else {
    const [sx, sz] = STOP_SPOT();
    x = sx; z = sz; yaw = FACE_PX;
    pose = P.stand(); pose.brow = 1;
    if (t < T.fDoorOpen[1]) {
      // pointing + shaking fist
      const pi = sseg(t, 17.0, 17.3) * (1 - sseg(t, 18.4, 18.9));
      pose.aRX = -1.5 + 0.12 * Math.sin(t * 22); pose.aRZ = -0.25; pose.eRX = -0.1;
      pose.aLX = -0.4; pose.aLZ = 0.5; pose.eLX = -1.8; pose.eLZ = 0; // hand on hip-ish
      pose = blend(P.stand(), pose, pi); pose.brow = 1;
      pose.spineX = 0.15 * pi; pose.mouth = pi * (0.5 + 0.4 * Math.abs(Math.sin(t * 11)));
      pose.headY = 0.25 * sseg(t, 18.4, 18.9);
      // door creaks -> he cracks his knuckles and puffs his chest
      const kc = sseg(t, 18.45, 18.75);
      if (kc > 0) {
        pose = blend(pose, { ...pose, aLX: -1.25, aRX: -1.25, aLZ: -0.45, aRZ: 0.45, eLX: -1.35, eRX: -1.35, spineX: -0.14, headX: -0.05, mouth: 0 }, kc);
        pose.aLX += 0.06 * Math.sin(t * 30) * kc; pose.brow = 1;
      }
    } else if (t < T.turn[0]) {
      // looking up at her, slowly wilting (still puffed up when she starts to emerge)
      const l = sseg(t, 20.1, 21.9);
      const puff = 1 - sseg(t, 19.4, 20.8);
      pose.aLX = -1.25 * puff; pose.aRX = -1.25 * puff; pose.aLZ = -0.45 * puff + 0.05; pose.aRZ = 0.45 * puff - 0.05;
      pose.eLX = -1.35 * puff; pose.eRX = -1.35 * puff;
      const shrink = sseg(t, 22.3, 23.5);
      pose.headX = -0.65 * l - 0.15 * sseg(t, 21.8, 22.2) + 0.1 * shrink;
      pose.headY = 0.25 * (1 - sseg(t, 19.6, 20.4));
      pose.spineX = -0.12 * l + 0.05 * shrink - 0.14 * puff;
      pose.brow = lerp(1, -1, sseg(t, 20.6, 21.6));
      pose.mouth = 0.5 * sseg(t, 20.8, 21.4) * (1 - sseg(t, 23.6, 24.0));
      pose.eyeS = 0.35 * sseg(t, 21.6, 22.0);
      pose.aLX += 0.05 * shrink; pose.aRX += 0.05 * shrink;
      pose.spineZ = 0;
      // frozen: he just stands there and stares up at her
      pose.headX = -0.68 * l; pose.spineX = -0.1 * l - 0.14 * puff;
      pose.aLX = -1.25 * puff; pose.aRX = -1.25 * puff;
      // gulp
      if (t > 23.95 && t < 24.35) pose.headX += 0.12 * Math.sin(seg(t, 23.95, 24.35) * PI);
    } else if (t < T.back[0]) {
      const u = sseg(t, ...T.turn);
      yaw = lerp(FACE_PX, FACE_NX, u);
      pose.brow = -1; pose.eyeS = 0.35; pose.headX = lerp(-0.6, 0, sseg(t, 24.7, 25.6));
      pose.mouth = talking('dale', t) ? 0.15 + 0.25 * Math.abs(Math.sin(t * 16)) : 0;
      // tiny shuffle steps while turning
      const sh = Math.sin(seg(t, ...T.turn) * PI * 5) * 0.12 * Math.sin(seg(t, ...T.turn) * PI);
      pose.lLX = sh; pose.lRX = -sh;
      pose.aLZ = 0.02; pose.aRZ = -0.02; pose.eLX = 0; pose.eRX = 0;
    } else {
      const u = seg(t, ...T.back), e = smooth(u);
      const [bx, bz] = BACK_SPOT();
      x = lerp(sx, bx, e); z = lerp(sz, bz, e); yaw = FACE_NX;
      const dist = Math.hypot(bx - sx, bz - sz) * e;
      phase = dist / 0.7 * PI;
      pose = P.walk(phase, 0.62, 1.25);
      pose.eLX = -1.3; pose.eRX = -1.3; pose.brow = -1; pose.eyeS = 0.25;
      if (t >= T.stepIn[0]) {
        const ui = sseg(t, ...T.stepIn);
        const out2 = toWorld(pp, OUT.lx, OUT.lz);
        x = lerp(bx, out2[0], ui); z = lerp(bz, out2[1], ui);
        yaw = lerp(FACE_NX, FACE_NZ + 2 * PI, ui) ;
        pose = blend(pose, P.stand(), ui); pose.brow = -1;
        if (t >= T.sitDown[0]) {
          const us = sseg(t, ...T.sitDown);
          const mid = toWorld(pp, SEAT.lx, -0.85);
          x = lerp(out2[0], mid[0], us); z = lerp(out2[1], mid[1], us); y = lerp(0, seatY, us);
          pose = blend(P.stand(), P.sit(), us); pose.brow = -1;
          if (t >= T.swivelIn[0]) {
            const uw = sseg(t, ...T.swivelIn);
            x = lerp(mid[0], seatW[0], uw); z = lerp(mid[1], seatW[1], uw); y = seatY;
            yaw = pp.yaw + lerp(FACE_NZ, FACE_PX, uw);
            pose = P.sit(); pose.brow = -1;
          }
        }
      }
    }
  }
  return { x, y, z, yaw, pose, phase };
}

const L_EXIT = () => [FX - 0.3, LZ - 1.85];
function ladyState(t) {
  const s = lady.scale;
  let x, y = 0, z, yaw, pose, visible = t >= T.heel[0];
  if (t < T.rise[0]) {
    // sitting inside, one stiletto comes out and stomps down
    x = FX - 0.3; z = LZ - 0.55; yaw = FACE_NZ;
    pose = P.sit(); pose.aLX = -0.4; pose.aRX = -0.4; pose.spineX = 0.3; pose.headX = 0.3;
    pose.lLX = -1.9; pose.kL = 2.4;
    const u1 = sseg(t, 19.0, 19.3), u2 = easeIn(seg(t, 19.3, 19.45));
    pose.lRX = lerp(lerp(-1.3, -1.75, u1), -1.45, u2);
    pose.kR = lerp(lerp(1.9, 0.9, u1), 0.52, u2);
    pose.fR = lerp(lerp(0.2, 0.7, u1), 0.93, u2);
    y = 0.6 - hipsAuto(lady, pose) * s;
  } else if (t < T.ladyStep[0]) {
    const e = sseg(t, ...T.rise);
    const ez = sseg(t, 20.1, 20.9);
    x = FX - 0.3; z = lerp(LZ - 1.25, L_EXIT()[1], ez); yaw = FACE_NZ;
    const a = lerp(1.25, 0, sseg(t, 20.5, 21.7));
    pose = P.crouch(a);
    pose.spineX = lerp(1.15, 0, sseg(t, 20.4, 21.75)); pose.headX = lerp(-0.4, 0, e);
    pose.brow = 1;
    // slow head raise reveals the glare
    pose.aLZ = 0.25; pose.aRZ = -0.25;
  } else if (t < T.flex[0]) {
    const u = seg(t, ...T.ladyStep), e = smooth(u);
    const [ex, ez] = L_EXIT();
    x = lerp(ex, ex - 0.55, e); z = lerp(ez, LZ - 1.95, e);
    yaw = lerp(FACE_NZ, FACE_NX, sseg(t, 21.8, 22.2));
    pose = P.walk(e * PI, 0.35, 0.4);
    pose.aLZ = 0.3; pose.aRZ = -0.3; pose.brow = 1;
  } else {
    x = FX - 0.85; z = LZ - 1.95; yaw = FACE_NX;
    pose = P.stand(); pose.brow = 1; pose.aLZ = 0.32; pose.aRZ = -0.32;
    // she just stands there, arms hanging off those shoulders, staring down at him. Slow, heavy breathing.
    pose.headX = 0.22; pose.eLX = -0.12; pose.eRX = -0.12;
    pose.spineX = -0.03 + 0.015 * Math.sin(t * 2.2);
    pose.aLZ = 0.34 + 0.015 * Math.sin(t * 2.2); pose.aRZ = -0.34 - 0.015 * Math.sin(t * 2.2);
        // bye-bye wave at the end
    const wv = sseg(t, 31.4, 31.8);
    if (wv > 0) {
      pose.aRZ = lerp(pose.aRZ, -2.4, wv); pose.aRX = lerp(pose.aRX, 0, wv);
      pose.eRZ = lerp(pose.eRZ, -0.4 + 0.45 * Math.sin(t * 11), wv);
      pose.headZ = 0.12; pose.brow = lerp(1, 0.2, wv);
      if (talking('brenda', t)) pose.mouth = 0.12 + 0.3 * Math.abs(Math.sin(t * 13));
    }
  }
  return { x, y, z, yaw, pose, visible };
}

// biceps pump during flex
function ladyExtras(t) {
  const fl = sseg(t, 22.5, 22.85) * (1 - sseg(t, 24.3, 24.6));
  const b = 1 + fl * (0.35 + 0.12 * Math.sin(t * 9));
  for (const k of ['bicepL', 'bicepR']) lady[k].scale.set(1, 1.3, 1);
}

// ───────────── speech bubbles ─────────────
const overlay = document.getElementById('overlay');
const bubbles = [];
const SHOW_BUBBLES = params.has('bubbles');
function addBubble(t0, t1, text, cls, anchor, dx = 0, dy = 0) {
  if (!SHOW_BUBBLES) return;
  const el = document.createElement('div');
  el.className = cls; el.textContent = text; el.style.display = 'none';
  overlay.appendChild(el);
  bubbles.push({ t0, t1, el, anchor, dx, dy, rot: cls.startsWith('honk') ? (Math.sin(t0 * 13) * 12) : 0 });
}
const v3 = new THREE.Vector3();
const headTop = (r, up) => () => r.head.getWorldPosition(v3).add(new THREE.Vector3(0, up, 0));
const carFront = (car, up = 1.4) => () => car.localToWorld(v3.set(1.6, up, 0));
addBubble(7.85, 9.8, 'What the fuck is this bitch doing?!', 'bubble shout', headTop(guy, 0.5));
addBubble(14.6, 16.8, 'HEY!! WHO TAUGHT YOU TO DRIVE?!', 'bubble shout', headTop(guy, 0.55));
addBubble(17.05, 18.5, 'GET OUT OF THE CAR!', 'bubble shout', headTop(guy, 0.55));
addBubble(23.1, 24.75, '. . .', 'bubble small', headTop(guy, 0.5));
addBubble(26.2, 29.0, 'Yeah, fair enough. Have a nice day.', 'bubble small', headTop(guy, 0.5));
addBubble(31.6, 33.5, 'Drive safe, honey! 💋', 'bubble lady', headTop(lady, 0.75));
addBubble(34.0, 34.9, 'meep.', 'bubble small', carFront(playerCar, 1.2));

function updateBubbles(t) {
  const w = stageW, h = stageH;
  for (const b of bubbles) {
    const on = t >= b.t0 && t <= b.t1;
    if (!on) { b.el.style.display = 'none'; continue; }
    const p = b.anchor().project(camera);
    if (p.z > 1) { b.el.style.display = 'none'; continue; }
    const age = t - b.t0, left = b.t1 - t;
    const pop = Math.min(1, age / 0.12) * Math.min(1, left / 0.12);
    const scale = (0.6 + 0.4 * pop) * (b.el.className.startsWith('honk') ? 1 + 0.08 * Math.sin(age * 40) : 1);
    let sx = (p.x * 0.5 + 0.5) * w + b.dx, sy = (-p.y * 0.5 + 0.5) * h + b.dy;
    b.el.style.display = 'block';
    const bw = b.el.offsetWidth, bh = b.el.offsetHeight;
    // keep bubbles on screen
    const isHonk = b.el.className.startsWith('honk');
    sx = isHonk ? clamp(sx, bw / 2 + 8, w - bw / 2 - 8) : clamp(sx, bw * 0.25 + 8, w - bw * 0.75 - 8);
    sy = clamp(sy, bh + 8, h - 8);
    if (isHonk) {
      b.el.style.transform = `translate(${sx - bw / 2}px, ${sy - bh / 2}px) rotate(${b.rot}deg) scale(${scale})`;
    } else {
      b.el.style.transform = `translate(${sx - bw * 0.25}px, ${sy - bh}px) scale(${scale})`;
      b.el.style.transformOrigin = '25% 100%';
    }
    b.el.style.opacity = pop;
  }
}

// ───────────── cameras ─────────────
const _a = new THREE.Vector3(), _b = new THREE.Vector3();
const SHAKES = [[19.45, 0.05], [21.75, 0.09], [22.35, 0.07]];
function shake(t) {
  let s = 0;
  for (const [t0, a] of SHAKES) if (t >= t0) s += a * Math.exp(-(t - t0) * 7);
  return [s * Math.sin(t * 61), s * Math.sin(t * 47 + 1)];
}
const SUN_TEASE = new THREE.Vector3(1, 0.13, 0.04).normalize(); // very low, straight through her onto him
function teaserCam(film, S) {
  // in front of Dale, between him and her, looking back at his face; slow push in
  const u = smooth(seg(film, 0, TEASE)), g = S.gp;
  return { pos: new THREE.Vector3(g.x + 1.95 - 0.4 * u, 1.0, g.z - 0.35 + 0.1 * u), look: new THREE.Vector3(g.x, 1.5 + 0.05 * u, g.z), fov: 38 };
}
function cameraAt(t, S) {
  const { fp, pp, gp, lp } = S;
  const mid = (fp.x + pp.x) / 2;
  let pos, look, fov = 40;
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  if (t < 3.0) {
    const u = sseg(t, 0, 3.0);
    pos = V(mid - 16 + 6 * u, 7 - 2.5 * u, LZ - 16 + 4 * u); look = V(mid + 3, 0.8, LZ); fov = 42;
  } else if (t < 6.6) {
    // driver's-eye view over the hood
    const [hx, hz] = toWorld(pp, 0.7, -0.15); // just past the windshield, above the hood
    pos = V(hx, 1.4, hz); look = V(fp.x, 1.2, fp.z); fov = 48;
  } else if (t < 10.0) {
    const u = seg(t, 6.6, 10);
    const pan = 2.6 * sseg(t, 7.4, 8.0) * (1 - sseg(t, 9.6, 10.0)); // drift toward Dale while he rants
    pos = V(mid - 1 + 2 * u - pan, 1.3, LZ - 9.5 + 1.0 * u); look = V(mid + 0.5 - pan, 1.0, LZ); fov = 42;
  } else if (t < 12.4) {
    pos = V(fp.x + 6.5, 1.5, LZ - 5.2); look = V(pp.x + 0.5, 0.9, LZ); fov = 38;
  } else if (t < 15.8) {
    const gx = clamp(gp.x, PX - 0.5, FX);
    pos = V(gx + 1.0, 1.7, LZ - 7.2); look = V(gx + 1.6, 1.05, LZ - 0.6); fov = 40;
  } else if (t < 19.0) {
    const u = seg(t, 15.8, 19);
    pos = V(FX + 2.2, 1.45, LZ - 4.6 + 0.4 * u); look = V((gp.x + FX - 0.2) / 2, 1.45, gp.z); fov = 36 - 4 * u;
  } else if (t < 20.1) {
    const u = seg(t, 19, 20.1);
    const fx = FX - 0.13, fz = LZ - 1.63; // where the stiletto lands
    pos = V(fx - 1.5 + 0.2 * u, 0.3, fz - 1.7); look = V(fx, 0.18, fz); fov = 34;
  } else if (t < 22.3) {
    const u = seg(t, 20.1, 22.3);
    pos = V(gp.x - 1.6 + 0.15 * u, 1.85, gp.z - 1.3); look = V(lp.x, lerp(1.5, 2.5, sseg(t, 20.3, 21.8)), lp.z + 0.2); fov = 50;
  } else if (t < 24.65) {
    const u = seg(t, 22.3, 24.65);
    const m = (gp.x + lp.x) / 2;
    pos = V(m + 0.3, 1.6, LZ - 7.6 + 1.0 * u); look = V(m, 1.65, LZ - 1.9); fov = 40;
  } else if (t < 27.3) {
    const u = seg(t, 24.7, 27.3);
    pos = V(gp.x - 2.8 + 0.3 * u, 1.7, gp.z - 1.7); look = V(gp.x + 0.4, 1.9, gp.z); fov = 44;
  } else {
    const u = seg(t, 27.3, STORY);
    const m = (FX + PX) / 2 - 1.2;
    pos = V(m - 1.0 - 2.0 * u, 2.2 + 0.5 * u, LZ - 9.5 - 2.0 * u); look = V(m - 0.5 * u, 1.4, LZ - 0.8); fov = 40;
  }
  const [sx, sy] = shake(t);
  pos.x += sx; pos.y += sy;
  return { pos, look, fov };
}

// ───────────── frame update ─────────────
function waveFlag(flag, t, speed) {
  // travelling sine wave whose amplitude grows from the pole outward; stronger at speed
  const pos = flag.geometry.attributes.position, base = flag.userData.base;
  const wind = 0.035 + Math.min(speed, 15) * 0.006, freq = 6 + Math.min(speed, 15) * 0.9;
  for (let i = 0; i < pos.count; i++) {
    const x = base[i * 3], y = base[i * 3 + 1];
    const k = -x / 0.42; // 0 at the pole, 1 at the free end
    pos.setXYZ(i, x * (1 - 0.04 * k), y - 0.02 * k * k * (1 - Math.min(speed, 10) / 10),
      k * wind * Math.sin(k * 9 - t * freq) + k * k * 0.03 * Math.sin(t * freq * 0.6 + y * 8));
  }
  pos.needsUpdate = true; flag.geometry.computeVertexNormals();
}
function updateCar(car, cp, t, opts) {
  if (car.userData.flag) waveFlag(car.userData.flag, t, Math.abs(cp.v));
  car.position.set(cp.x, 0, cp.z);
  car.rotation.y = cp.yaw;
  const body = car.userData.body;
  body.position.y = cp.bodyY;
  body.rotation.z = clamp(cp.a * 0.007, -0.06, 0.05) + (opts.pitch || 0);
  body.rotation.x = opts.roll || 0;
  for (const w of car.userData.wheels) w.rotation.z = -cp.x / 0.36;
  const m = car.userData.mats;
  m.tail.emissiveIntensity = opts.brake ? 2.6 : 0.35;
  m.rev.emissiveIntensity = opts.rev ? 2.2 : 0;
  m.blinkL.emissiveIntensity = opts.blinkL ? 3 : 0.05;
  m.blinkR.emissiveIntensity = opts.blinkR ? 3 : 0.05;
  car.userData.door.rotation.y = -opts.door;
}
// augment poses with suspension
function frontBodyY(t) {
  if (t < 21.0) return -0.09;
  const k = t - 21.0;
  return -0.09 * Math.exp(-k * 3.2) * Math.cos(k * 13);
}
function frontRoll(t) {
  if (t < 21.0) return -0.055;
  const k = t - 21.0;
  return -0.055 * Math.exp(-k * 3.2) * Math.cos(k * 13);
}
function fullFrontPose(t) { const p = frontPose(t); p.bodyY = frontBodyY(t); return p; }
function fullPlayerPose(t) { const p = playerPose(t); p.bodyY = 0; if (t > T.pDoorOpen[0] && t < T.standUp[1]) p.bodyY = -0.02 * Math.sin(seg(t, 12.5, 13.45) * PI); return p; }

const scrub = document.getElementById('scrub'), timeEl = document.getElementById('time');
let stageW = 1280, stageH = 720;

export function renderAt(film) {
  film = clamp(film, 0, DURATION);
  const t = toStory(film);
  const fp = fullFrontPose(t), pp = fullPlayerPose(t);
  const blink = Math.floor(t * 3) % 2 === 0;
  updateCar(frontCar, fp, t, {
    brake: fp.a < -3 || (t > 10.2 && t < 19.0),
    blinkL: t > 0.6 && blink,
    roll: frontRoll(t),
    door: lerp(0, 1.15, sseg(t, ...T.fDoorOpen)),
  });
  const pDoor = Math.max(
    lerp(0, 1.1, sseg(t, ...T.pDoorOpen)) * (1 - sseg(t, ...T.slam)),
    lerp(0, 1.1, sseg(t, ...T.pDoor2)) * (1 - sseg(t, ...T.close2)));
  updateCar(playerCar, pp, t, {
    brake: pp.a < -3 || (t > 10.8 && t < 12.5) || (t > 31.0 && t < 31.6) || t > 33.6,
    rev: t > REV[0] - 0.2 && t < REV[1],
    door: pDoor,
  });

  const g = guyState(t);
  placeRoot(guy, g.x, g.y, g.z, g.yaw); applyPose(guy, g.pose);
  guy.sweat.visible = t > 23.3 && t < 29.5;
  if (guy.sweat.visible) guy.sweat.position.y = -0.04 * seg(t, 23.3, 25) - 0.02 * Math.sin(t * 3);
  const l = ladyState(t);
  lady.root.visible = l.visible;
  placeRoot(lady, l.x, l.y, l.z, l.yaw); applyPose(lady, l.pose); ladyExtras(t);

  const S = { fp, pp, gp: guy.root.position, lp: lady.root.position };
  const tease = film < TEASE;
  const cam = tease ? teaserCam(film, S) : cameraAt(t, S);
  camera.position.copy(cam.pos); camera.lookAt(cam.look);
  if (camera.fov !== cam.fov) { camera.fov = cam.fov; camera.updateProjectionMatrix(); }
  // sun & shadows follow the action (in the teaser the sun sits low behind Brenda so her shadow falls on Dale)
  const sd = tease ? SUN_TEASE : SUN_DIR;
  sun.target.position.set(cam.look.x, 0, LZ);
  sun.position.set(cam.look.x + sd.x * 60, sd.y * 60, LZ + sd.z * 60);
  scene.userData.dome.position.copy(camera.position);

  scene.updateMatrixWorld();
  grade.uniforms.time.value = Math.floor(film * 30) / 30;
  composer.render();
  updateBubbles(t);
  if (!CAPTURE) { scrub.value = film; timeEl.textContent = `${film.toFixed(1)} / ${DURATION.toFixed(1)}`; }
}

// ───────────── audio (WebAudio synth; same code drives live + offline render) ─────────────
function buildEvents() {
  const ev = [];
  for (const [s, d] of HONKS) ev.push({ t: s, type: 'horn', d });
  ev.push({ t: 3.0, type: 'screech', d: 0.7, v: 0.5 }, { t: 6.45, type: 'screech', d: 0.55, v: 0.45 }, { t: 10.25, type: 'screech', d: 1.35, v: 0.7 });
  for (const v of VOICE) ev.push({ t: v.t, type: 'voice', name: v.name, gain: v.gain || 1 });
  ev.push({ t: 12.0, type: 'doorOpen' }, { t: 14.03, type: 'slam', v: 1 });
  ev.push({ t: 18.4, type: 'creak', d: 0.65 });
  ev.push({ t: 19.45, type: 'heel', v: 1 }, { t: 19.45, type: 'thud', v: 0.8 });
  ev.push({ t: 19.95, type: 'drone', d: 1.9 });
  ev.push({ t: 21.0, type: 'boing' });
  ev.push({ t: 21.78, type: 'sting' });
  ev.push({ t: 22.35, type: 'heel', v: 1 }, { t: 22.35, type: 'thud', v: 0.5 });
  ev.push({ t: 24.0, type: 'gulp' });
  ev.push({ t: 24.9, type: 'crickets', d: 2.3 }, { t: 24.75, type: 'ticks', d: 2.55 });
  ev.push({ t: 18.6, type: 'crack' });
  ev.push({ t: 29.0, type: 'doorOpen' }, { t: 30.72, type: 'slam', v: 0.6 });
  ev.push({ t: 31.0, type: 'lock' });
  ev.push({ t: 34.05, type: 'meep' });
  // footsteps from the guy's walk phase
  let last = null;
  for (let t = 13.8; t < 29.4; t += 1 / 120) {
    const ph = guyState(t).phase;
    if (ph == null) { last = null; continue; }
    const k = Math.floor(ph / PI + 0.5);
    if (last != null && k !== last) ev.push({ t, type: 'step', v: t < 20 ? 0.55 : 0.4 });
    last = k;
  }
  for (const e of ev) { if (e.d) e.d = toFilm(e.t + e.d) - toFilm(e.t); e.t = toFilm(e.t); }
  ev.push({ t: 0.0, type: 'drone', d: TEASE - 0.1 }, { t: 0.05, type: 'thud', v: 0.6 }, { t: 1.4, type: 'thud', v: 0.45 });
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

  const S = {
    horn(t, { d }) {
      const g = gain(0), f = lp(2400, 1.5), ws = ctx.createWaveShaper();
      const curve = new Float32Array(256); for (let i = 0; i < 256; i++) { const x = i / 128 - 1; curve[i] = Math.tanh(x * 2.5); }
      ws.curve = curve;
      for (const fr of [392, 494]) { const o = osc('sawtooth', fr); o.connect(ws); o.start(t); o.stop(t + d + 0.15); }
      ws.connect(f); f.connect(g); g.connect(out);
      env(g, t, 0.015, d, 0.06, 0.22);
    },
    screech(t, { d, v = 0.5 }) {
      const n = noise(), f = bp(2600, 9), g = gain(0);
      n.connect(f); f.connect(g); g.connect(out); n.start(t); n.stop(t + d + 0.2);
      const o = osc('sine', 1900); const og = gain(0); o.connect(og); og.connect(out);
      o.frequency.setValueAtTime(2100, t); o.frequency.linearRampToValueAtTime(1500, t + d);
      const lfo = osc('sine', 23), lg = gain(90); lfo.connect(lg); lg.connect(o.frequency);
      o.start(t); o.stop(t + d + 0.2); lfo.start(t); lfo.stop(t + d + 0.2);
      env(g, t, 0.04, d - 0.1, 0.12, 0.6 * v); env(og, t, 0.04, d - 0.1, 0.12, 0.05 * v);
    },
    doorOpen(t) {
      const n = noise(), f = bp(1800, 3), g = gain(0); n.connect(f); f.connect(g); g.connect(out);
      n.start(t); n.stop(t + 0.15); env(g, t, 0.002, 0.01, 0.06, 0.5);
      const n2 = noise(), f2 = bp(900, 2), g2 = gain(0); n2.connect(f2); f2.connect(g2); g2.connect(out);
      n2.start(t + 0.08); n2.stop(t + 0.3); env(g2, t + 0.08, 0.002, 0.01, 0.1, 0.3);
    },
    slam(t, { v = 1 }) {
      const o = osc('sine', 90), g = gain(0); o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.25);
      o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.4); env(g, t, 0.003, 0.02, 0.25, 0.6 * v);
      const n = noise(), f = lp(1500), g2 = gain(0); n.connect(f); f.connect(g2); g2.connect(out);
      n.start(t); n.stop(t + 0.3); env(g2, t, 0.002, 0.02, 0.15, 0.6 * v);
    },
    creak(t, { d }) {
      const o = osc('sawtooth', 150), f = bp(700, 6), g = gain(0);
      const lfo = osc('square', 28), lg = gain(40); lfo.connect(lg); lg.connect(o.frequency);
      o.frequency.setValueAtTime(140, t); o.frequency.linearRampToValueAtTime(220, t + d);
      o.connect(f); f.connect(g); g.connect(out); o.start(t); o.stop(t + d + 0.1); lfo.start(t); lfo.stop(t + d + 0.1);
      env(g, t, 0.05, d - 0.1, 0.1, 0.25);
    },
    heel(t, { v = 1 }) {
      const n = noise(), f = bp(3800, 6), g = gain(0); n.connect(f); f.connect(g); g.connect(out);
      n.start(t); n.stop(t + 0.1); env(g, t, 0.001, 0.005, 0.05, 0.55 * v);
      const o = osc('triangle', 2600), og = gain(0); o.connect(og); og.connect(out); o.start(t); o.stop(t + 0.08);
      env(og, t, 0.001, 0.003, 0.05, 0.15 * v);
    },
    thud(t, { v = 1 }) {
      const o = osc('sine', 70), g = gain(0); o.frequency.setValueAtTime(85, t); o.frequency.exponentialRampToValueAtTime(30, t + 0.5);
      o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.7); env(g, t, 0.004, 0.05, 0.5, 0.7 * v);
    },
    step(t, { v = 0.5 }) {
      const n = noise(), f = lp(700), g = gain(0); n.connect(f); f.connect(g); g.connect(out);
      n.start(t); n.stop(t + 0.12); env(g, t, 0.002, 0.01, 0.07, 0.5 * v);
    },
    drone(t, { d }) {
      for (const [fr, det] of [[55, 0], [82.4, 3], [110, -4]]) {
        const o = osc('sawtooth', fr), f = lp(300, 2), g = gain(0);
        o.detune.value = det; o.frequency.setValueAtTime(fr, t); o.frequency.linearRampToValueAtTime(fr * 1.5, t + d);
        f.frequency.setValueAtTime(200, t); f.frequency.linearRampToValueAtTime(1400, t + d);
        o.connect(f); f.connect(g); g.connect(out); o.start(t); o.stop(t + d + 0.1);
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.11, t + d * 0.95); g.gain.linearRampToValueAtTime(0, t + d);
      }
    },
    boing(t) {
      const o = osc('sine', 120), g = gain(0); o.connect(g); g.connect(out);
      o.frequency.setValueAtTime(90, t); o.frequency.exponentialRampToValueAtTime(320, t + 0.35);
      const lfo = osc('sine', 14), lg = gain(30); lfo.connect(lg); lg.connect(o.frequency);
      o.start(t); o.stop(t + 0.8); lfo.start(t); lfo.stop(t + 0.8); env(g, t, 0.01, 0.2, 0.5, 0.35);
    },
    sting(t) {
      // DUN ... DUN ... DUNNNN
      const hits = [[0, 0.25, [73.4, 110, 146.8]], [0.38, 0.25, [69.3, 103.8, 138.6]], [0.8, 2.0, [65.4, 98, 155.6, 196]]];
      for (const [dt, d, notes] of hits) {
        for (const fr of notes) {
          const o = osc('sawtooth', fr), f = lp(900, 1), g = gain(0);
          o.connect(f); f.connect(g); g.connect(out); o.start(t + dt); o.stop(t + dt + d + 0.6);
          f.frequency.setValueAtTime(2400, t + dt); f.frequency.exponentialRampToValueAtTime(500, t + dt + d);
          env(g, t + dt, 0.02, d, 0.5, 0.09);
        }
        const k = osc('sine', 60), kg = gain(0); k.frequency.setValueAtTime(90, t + dt); k.frequency.exponentialRampToValueAtTime(35, t + dt + 0.4);
        k.connect(kg); kg.connect(out); k.start(t + dt); k.stop(t + dt + 0.6); env(kg, t + dt, 0.003, 0.05, 0.4, 0.5);
      }
    },
    flex(t) {
      for (let i = 0; i < 3; i++) {
        const n = noise(), f = bp(500 + i * 200, 4), g = gain(0); n.connect(f); f.connect(g); g.connect(out);
        const s = t + i * 0.18; n.start(s); n.stop(s + 0.2); env(g, s, 0.02, 0.04, 0.1, 0.35);
      }
    },
    gulp(t) {
      const o = osc('sine', 300), g = gain(0); o.connect(g); g.connect(out);
      o.frequency.setValueAtTime(520, t); o.frequency.exponentialRampToValueAtTime(140, t + 0.18);
      o.frequency.setValueAtTime(180, t + 0.2); o.frequency.exponentialRampToValueAtTime(500, t + 0.32);
      o.start(t); o.stop(t + 0.4); env(g, t, 0.01, 0.28, 0.08, 0.3);
    },
    crickets(t, { d }) {
      for (let c = t; c < t + d; c += 0.62) {
        for (let k = 0; k < 3; k++) {
          const s = c + k * 0.055, o = osc('sine', 4300), g = gain(0); o.connect(g); g.connect(out);
          o.start(s); o.stop(s + 0.05); env(g, s, 0.005, 0.02, 0.02, 0.05);
        }
      }
    },
    ticks(t, { d }) {
      // the pink car's blinker, still going
      for (let c = t; c < t + d; c += 0.333) {
        const n = noise(), f = bp(c % 0.666 < 0.333 ? 2200 : 1700, 8), g = gain(0); n.connect(f); f.connect(g); g.connect(out);
        n.start(c); n.stop(c + 0.04); env(g, c, 0.001, 0.005, 0.025, 0.5);
      }
    },
    crack(t) {
      for (let i = 0; i < 4; i++) {
        const s = t + i * 0.07 + (i % 2) * 0.02, n = noise(), f = bp(2400 + i * 300, 5), g = gain(0);
        n.connect(f); f.connect(g); g.connect(out); n.start(s); n.stop(s + 0.04); env(g, s, 0.001, 0.003, 0.02, 0.9);
      }
    },
    voice(t, { name, gain: gv = 1 }) {
      const buf = voiceBufs[name]; if (!buf || t < ctx.currentTime) return;
      const s = track(ctx.createBufferSource()); s.buffer = buf;
      const g = gain(1.0 * gv); s.connect(g); g.connect(out); s.start(t);
    },
    meep(t) {
      const o = osc('square', 1250), f = lp(3000), g = gain(0); o.connect(f); f.connect(g); g.connect(out);
      o.frequency.setValueAtTime(1250, t); o.frequency.linearRampToValueAtTime(1150, t + 0.12);
      o.start(t); o.stop(t + 0.2); env(g, t, 0.01, 0.08, 0.05, 0.05);
    },
    lock(t) {
      for (const dt of [0, 0.18]) {
        const o = osc('square', 1760), g = gain(0); o.connect(g); g.connect(out); o.start(t + dt); o.stop(t + dt + 0.12);
        env(g, t + dt, 0.003, 0.07, 0.03, 0.06);
      }
    },
    trombone(t) {
      // wah wah wah waaaah
      const notes = [[0, 0.42, 233], [0.48, 0.42, 220], [0.96, 0.42, 207.7], [1.44, 1.5, 196]];
      for (const [dt, d, fr] of notes) {
        const o = osc('sawtooth', fr), f = lp(1100, 3), g = gain(0);
        f.frequency.setValueAtTime(350, t + dt); f.frequency.linearRampToValueAtTime(1300, t + dt + 0.12); f.frequency.linearRampToValueAtTime(600, t + dt + d);
        o.connect(f); f.connect(g); g.connect(out); o.start(t + dt); o.stop(t + dt + d + 0.2);
        if (d > 1) { const lfo = osc('sine', 6), lg = gain(7); lfo.connect(lg); lg.connect(o.frequency); lfo.start(t + dt + 0.3); lfo.stop(t + dt + d + 0.2); o.frequency.setValueAtTime(fr, t + dt + 0.4); o.frequency.linearRampToValueAtTime(fr * 0.94, t + dt + d); }
        env(g, t + dt, 0.04, d - 0.12, 0.12, 0.13);
      }
    },
  };

  function engine(from, base) {
    // player-car engine + road noise
    const o1 = osc('sawtooth', 50), o2 = osc('square', 25), f = lp(380, 2), g = gain(0.0);
    o1.connect(f); o2.connect(f); f.connect(g); g.connect(out);
    const n = noise(), nf = lp(500), ng = gain(0); n.connect(nf); nf.connect(ng); ng.connect(out);
    const start = base, end = base + (DURATION - from);
    o1.start(start); o2.start(start); n.start(start); o1.stop(end); o2.stop(end); n.stop(end);
    for (let tt = from; tt <= DURATION; tt += 0.05) {
      const at = base + (tt - from);
      const v = Math.abs(fullPlayerPose(toStory(tt)).v);
      const fr = 38 + v * 5.2;
      o1.frequency.setValueAtTime(fr, at); o2.frequency.setValueAtTime(fr / 2, at);
      g.gain.setValueAtTime(tt > DURATION - 0.6 ? 0 : 0.05 + v * 0.004, at);
      ng.gain.setValueAtTime(tt > DURATION - 0.6 ? 0 : v * 0.012, at);
    }
  }

  return {
    schedule(events, from, base) {
      engine(from, base);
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
