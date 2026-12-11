// Occupied — a short 3D animation built from primitives with three.js.
// Everything is a pure function of time, so the film can be scrubbed and
// rendered frame-by-frame (see render-video.mjs). Choreography is in story time t;
// WARP maps it to film time (slow motion on the door, the haze and the bird).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// [story, film] knots: 0.5x door swing, 0.4x haze close-up, 0.5x bird drop; everything else 1:1
const WARP = [[0, 0], [16.6, 16.6], [18.6, 20.6], [22.0, 24.0], [23.84, 28.6], [25.34, 31.6], [32.4, 38.66]];
const END = WARP[WARP.length - 1][0];
export const DURATION = WARP[WARP.length - 1][1];
const toStory = (f) => { for (let i = 1; i < WARP.length; i++) if (f <= WARP[i][1]) { const [s0, f0] = WARP[i - 1], [s1, f1] = WARP[i]; return s0 + (s1 - s0) * (f - f0) / (f1 - f0); } return END; };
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
const SUN_DIR = new THREE.Vector3(0.85, 0.3, -0.45).normalize(); // low, warm, from behind the booth (right)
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
// ───────────────────────────── world: the fair field ─────────────────────────────
// The booth stands at the origin with its door facing +z. The camera mostly looks toward -z,
// into the low sun behind the booth.
let bunting = null;
{
  const R = rng(11);
  const m4 = new THREE.Matrix4();
  const noiseTex = (w, h, paint, rx, ry) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    paint(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8;
    return t;
  };
  const grassTex = noiseTex(512, 512, (g, w, h) => {
    g.fillStyle = '#86a04e'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1400; i++) {
      const r = 6 + R() * 40, x = R() * w, y = R() * h;
      const l = 34 + R() * 18, hue = 62 + R() * 30;
      g.fillStyle = `hsla(${hue},${38 + R() * 20}%,${l}%,0.18)`;
      g.beginPath(); g.arc(x, y, r, 0, 2 * PI); g.fill();
    }
    for (let i = 0; i < 9000; i++) { g.fillStyle = `hsla(${70 + R() * 40},45%,${22 + R() * 30}%,0.5)`; g.fillRect(R() * w, R() * h, 1.5, 3); }
  }, 260, 130);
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
  for (let i = 0; i < 260; i++) {
    // tree line on the horizon behind the booth plus scattered trees left/right; keep the fair area clear
    const ang = -PI * 0.95 + R() * PI * 1.9, rad = 34 + R() * 70;
    const x = Math.sin(ang) * rad, z = -Math.cos(ang) * rad * 0.8 - 10;
    if (z > 6) continue;
    const s = 0.8 + R() * 1.0, tilt = (R() - 0.5) * 0.08, kind = R() < 0.3 ? 'pine' : 'round';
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
  const ground = mesh(scene, new THREE.PlaneGeometry(600, 600), new THREE.MeshStandardMaterial({ map: grassTex, roughness: 1 }), [0, 0, 0], [-PI / 2, 0, 0]);
  ground.castShadow = false; grassTex.repeat.set(110, 110);
  // worn dirt path from the right, curving to the booth door
  const dirtTex = noiseTex(256, 256, (g, w, h) => {
    g.fillStyle = '#9a7f58'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 6000; i++) { const l = 30 + R() * 30; g.fillStyle = `hsla(32,30%,${l}%,0.35)`; g.fillRect(R() * w, R() * h, 2, 2); }
  }, 1, 1);
  const pathMat = new THREE.MeshStandardMaterial({ map: dirtTex, roughness: 1, transparent: true, opacity: 0.85 });
  for (let i = 0; i < 26; i++) {
    const u = i / 25, x = 9 * u * u, z = 0.9 + 4.5 * u;
    const p = mesh(scene, new THREE.CircleGeometry(0.75 + 0.25 * R(), 14), pathMat, [x, 0.006 + i * 0.0002, z], [-PI / 2, 0, R() * PI], [1.3, 1, 1]);
    p.castShadow = false;
  }

  // bushes + grass tufts (yellowing summer grass), kept off the path
  const bushGeo = merge([
    [lumpy(new THREE.SphereGeometry(0.6, 10, 8), 0.15, 11), M(0, 0, 0)],
    [lumpy(new THREE.SphereGeometry(0.45, 10, 8), 0.15, 12), M(0.5, -0.1, 0.1)],
    [lumpy(new THREE.SphereGeometry(0.4, 10, 8), 0.15, 13), M(-0.45, -0.12, -0.1)],
  ]);
  const bushes = [];
  for (let i = 0; i < 70; i++) { const a = R() * 2 * PI, r = 16 + R() * 26; bushes.push({ x: Math.sin(a) * r, z: -Math.abs(Math.cos(a) * r) - 4, s: 0.6 + R() * 0.8, r: R() * 3, sy: 0.7 + R() * 0.3 }); }
  mk(bushGeo, std(0xffffff, 0.9), bushes, (o) => 0.3 * o.s, 1, () => tint(0x5a8a3c, R, 1));
  const blade = () => { const g = new THREE.ConeGeometry(0.022, 0.22, 3, 1); g.translate(0, 0.11, 0); return g; };
  const tuftParts = [];
  for (let k = 0; k < 7; k++) {
    const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler((R() - 0.5) * 0.6, R() * PI, (R() - 0.5) * 0.6));
    m.setPosition((R() - 0.5) * 0.12, 0, (R() - 0.5) * 0.12);
    tuftParts.push([blade(), m]);
  }
  const tufts = [];
  for (let i = 0; i < 7000; i++) {
    const x = -16 + R() * 32, z = -14 + R() * 26;
    if (Math.abs(x) < 0.9 && Math.abs(z) < 0.9) continue; // not inside the booth
    const pu = clamp((z - 0.9) / 4.5), px = 9 * pu * pu;
    if (z > 0.3 && z < 5.6 && Math.abs(x - px) < 0.9) continue; // off the path
    tufts.push({ x, z, s: 0.5 + R() * 0.8, r: R() * PI });
  }
  const tuftMesh = mk(merge(tuftParts), std(0xffffff, 0.95), tufts, () => 0, 1, () => tint(R() < 0.4 ? 0xa3a04e : 0x6f9a46, R, 0.6));
  tuftMesh.castShadow = false;

  // distant hills + clouds (behind the booth, under the sun)
  const hillMat = std(0x6b9a4a, 1);
  for (let i = 0; i < 14; i++) {
    const h = mesh(scene, sphG(1, 24, 12), hillMat, [-220 + i * 34 + R() * 20, -4, -(120 + R() * 80)], [0, 0, 0], [30 + R() * 30, 12 + R() * 14, 25 + R() * 20]);
    h.castShadow = false;
  }
  const cloudMat = new THREE.MeshStandardMaterial({ color: 0xfff1e4, roughness: 1, emissive: 0xffc9a0, emissiveIntensity: 0.45 });
  for (let i = 0; i < 16; i++) {
    const g = new THREE.Group(); g.position.set(-220 + R() * 440, 28 + R() * 25, -(90 + R() * 160));
    for (let k = 0; k < 6; k++) { const c = new THREE.Mesh(sphG(4 + R() * 4, 12, 8), cloudMat); c.position.set(k * 5 - 12 + R() * 3, R() * 3, R() * 4); c.scale.y = 0.6; g.add(c); }
    scene.add(g);
  }

  // big white three-peak marquee (left, distant) and a red/white striped tent (right)
  const canvas = std(0xf4f1ea, 0.85);
  const stripeTex = (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 16; const g = c.getContext('2d'); for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#f4f1ea' : '#c8202a'; g.fillRect(i * 16, 0, 16, 16); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const marquee = new THREE.Group(); marquee.position.set(-15, 0, -24); marquee.rotation.y = 0.35; scene.add(marquee);
  mesh(marquee, boxG(14, 2.6, 5.5), canvas, [0, 1.3, 0]);
  for (const x of [-4.6, 0, 4.6]) mesh(marquee, new THREE.ConeGeometry(3.3, 2.6, 4, 1), canvas, [x, 3.9, 0], [0, PI / 4, 0], [1, 1, 0.85]);
  for (const x of [-4.6, 0, 4.6]) { mesh(marquee, new THREE.CylinderGeometry(0.04, 0.04, 1.0, 6), std(0x888888, 0.5, 0.5), [x, 5.6, 0]); mesh(marquee, new THREE.PlaneGeometry(0.5, 0.3), std(0xe2342b, 0.8), [x + 0.25, 5.9, 0]); }
  const tent = new THREE.Group(); tent.position.set(13, 0, -17); scene.add(tent);
  mesh(tent, new THREE.CylinderGeometry(2.6, 2.6, 2.2, 32, 1, true), new THREE.MeshStandardMaterial({ map: stripeTex, roughness: 0.85, side: THREE.DoubleSide }), [0, 1.1, 0]);
  mesh(tent, new THREE.ConeGeometry(3.0, 2.4, 32, 1), new THREE.MeshStandardMaterial({ map: stripeTex, roughness: 0.85 }), [0, 3.4, 0]);
  mesh(tent, sphG(0.15), std(0xf5c542, 0.3, 0.8), [0, 4.7, 0]);
  // hay bales
  const hay = std(0xd8b25a, 1);
  for (const [x, z, r] of [[6.5, -7, 0.3], [8.1, -7.6, -0.4], [-7, -10, 1.2]]) mesh(scene, new THREE.CylinderGeometry(0.7, 0.7, 1.3, 20), hay, [x, 0.7, z], [0, r, PI / 2]);

  // bunting between two poles behind the booth: catenary line + triangle flags (flutter + sag)
  const poleMat = std(0x8a6a48, 0.9);
  const PA = [-4.2, -2.6], PB = [4.4, -3.2], PH = 3.6;
  for (const [x, z] of [PA, PB]) mesh(scene, new THREE.CylinderGeometry(0.06, 0.08, PH, 8), poleMat, [x, PH / 2, z]);
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(Array.from({ length: 33 }, () => new THREE.Vector3())), new THREE.LineBasicMaterial({ color: 0x333333 }));
  scene.add(line);
  const flagCols = [0xd62f2f, 0xf2c230, 0x2f6fd6];
  const flags = [];
  const triG = new THREE.BufferGeometry(); triG.setAttribute('position', new THREE.Float32BufferAttribute([-0.13, 0, 0, 0.13, 0, 0, 0, -0.32, 0], 3)); triG.computeVertexNormals();
  for (let i = 1; i < 22; i++) {
    const f = new THREE.Mesh(triG, new THREE.MeshStandardMaterial({ color: flagCols[i % 3], roughness: 0.8, side: THREE.DoubleSide }));
    f.castShadow = true; scene.add(f); flags.push({ m: f, u: i / 22 });
  }
  bunting = { line, flags, PA, PB, PH };
}
function updateBunting(t, sag) {
  const { line, flags, PA, PB, PH } = bunting;
  const at = (u) => new THREE.Vector3(lerp(PA[0], PB[0], u), PH - 0.1 - (0.7 + sag) * 4 * u * (1 - u), lerp(PA[1], PB[1], u));
  const p = line.geometry.attributes.position;
  for (let i = 0; i <= 32; i++) { const v = at(i / 32); p.setXYZ(i, v.x, v.y, v.z); }
  p.needsUpdate = true;
  for (const f of flags) {
    f.m.position.copy(at(f.u));
    f.m.rotation.set(0.25 * Math.sin(t * 3.1 + f.u * 17) * (1 - sag), Math.atan2(PB[1] - PA[1], PB[0] - PA[0]) * -1, 0);
  }
}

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
  } else if (o.hairStyle === 'perm') {
    // tight white perm: a cloud of small curls
    const R = rng(5);
    for (let i = 0; i < 46; i++) {
      const th = R() * 2 * PI, ph = R() * 1.25;
      const x = Math.sin(ph) * Math.cos(th) * 0.13, y = hR + 0.02 + Math.cos(ph) * 0.12, z = Math.sin(ph) * Math.sin(th) * 0.13 - 0.02;
      if (z > 0.06 && y < hR + 0.09) continue; // keep the face clear
      mesh(head, sphG(0.038 + R() * 0.012, 10, 8), hairM, [x, y, z]);
    }
  } else {
    mesh(head, new THREE.SphereGeometry(hR * 1.06, 20, 12, 0, 2 * PI, 0, PI / 2), hairM, [0, hR + 0.02, -0.012], [-0.25, 0, 0], [1, 0.85, 1.05]);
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
    mesh(arm, capG(armR_, upL - armR_), M ? skin : skin, [0, -upL / 2, 0]);
    if (o.sleeves) mesh(arm, capG(armR_ + 0.018, 0.08), top, [0, -0.05, 0]);
    if (M) {
      mesh(arm, sphG(0.1), skin, [0, -0.02, 0], [0, 0, 0], [1.05, 0.95, 1.0]); // delt
      r['bicep' + side] = mesh(arm, sphG(0.075), skin, [0, -upL * 0.55, 0.035], [0, 0, 0], [1, 1.3, 1]);
    }
    const elbow = new THREE.Group(); elbow.position.y = -upL; arm.add(elbow);
    mesh(elbow, capG(foreR_, foreL - foreR_), skin, [0, -foreL / 2, 0]);
    mesh(elbow, sphG(0.05 + 0.02 * M), skin, [0, -foreL - 0.03, 0], [0, 0, 0], [0.8, 1, 0.7]);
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
    const knee = new THREE.Group(); knee.position.y = -thigh; leg.add(knee);
    mesh(knee, capG(shR, shin - shR), o.shinColor ? std(o.shinColor, 0.6) : o.bareShins ? skin : bottom, [0, -shin / 2, 0]);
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
// ───────────────────────────── the booth ─────────────────────────────
// root pivots on the back-bottom edge (so knock 3 rocks it backwards); body breathes (scale);
// door is hinged on the left (x = -0.4) and swings outward toward +z.
const BW = 1.2, BD = 1.2, SKID = 0.12, WH = 2.05, DOOR_W = 0.8, DOOR_H = 1.95;
const booth = (() => {
  const root = new THREE.Group(); root.position.set(0, 0, -BD / 2); scene.add(root);
  const body = new THREE.Group(); body.position.set(0, 0, BD / 2); root.add(body);
  const blue = new THREE.MeshStandardMaterial({ color: 0x3a78c2, roughness: 0.45 });
  const inner = new THREE.MeshStandardMaterial({ color: 0x1d3c63, roughness: 0.7 });
  const grey = std(0x3b3d42, 0.8);
  mesh(body, rboxG(BW + 0.1, SKID, BD + 0.1, 0.03), grey, [0, SKID / 2, 0]);
  const walls = new THREE.Group(); body.add(walls);
  const T = 0.05, y0 = SKID + WH / 2;
  const panel = (w, h, d, x, y, z) => { const m = mesh(walls, rboxG(w, h, d, 0.02), blue, [x, y, z]); return m; };
  panel(BW, WH, T, 0, y0, -BD / 2 + T / 2); // back
  for (const s of [-1, 1]) {
    panel(T, WH, BD, s * (BW / 2 - T / 2), y0, 0);
    // vertical ribs + louvre slots
    for (let k = -2; k <= 2; k++) mesh(walls, boxG(0.025, WH - 0.2, 0.05), blue, [s * (BW / 2 + 0.005), y0, k * 0.2]);
    for (let k = -2; k <= 2; k++) mesh(walls, boxG(0.03, 0.05, 0.14), std(0x0d1a2a, 0.8), [s * (BW / 2 + 0.01), SKID + WH - 0.18, k * 0.2]);
  }
  // front: strips either side of the doorway + header above it
  const side = (BW - DOOR_W) / 2;
  panel(side, WH, T, -BW / 2 + side / 2, y0, BD / 2 - T / 2);
  panel(side, WH, T, BW / 2 - side / 2, y0, BD / 2 - T / 2);
  panel(DOOR_W, WH - DOOR_H, T, 0, SKID + DOOR_H + (WH - DOOR_H) / 2, BD / 2 - T / 2);
  // dark interior + the toilet itself
  mesh(walls, boxG(BW - 0.12, WH - 0.05, 0.01), inner, [0, y0, -BD / 2 + 0.06]);
  mesh(walls, boxG(BW - 0.12, 0.01, BD - 0.12), inner, [0, SKID + 0.01, 0]);
  mesh(walls, rboxG(0.5, 0.45, 0.55, 0.05), std(0x2c4f80, 0.6), [0, SKID + 0.22, -0.3]);
  mesh(walls, new THREE.CylinderGeometry(0.19, 0.19, 0.04, 20), std(0x111111, 0.5), [0, SKID + 0.46, -0.28]);
  // roof dome (translucent off-white, glows in the sun) + vent pipe
  const roofY = SKID + WH;
  const dome = mesh(walls, new THREE.SphereGeometry(0.62, 28, 10, 0, 2 * PI, 0, PI / 2),
    new THREE.MeshStandardMaterial({ color: 0xeee9dc, roughness: 0.5, emissive: 0xffd9a0, emissiveIntensity: 0.25 }), [0, roofY - 0.01, 0], [0, 0, 0], [1.03, 0.28, 1.03]);
  const vent = new THREE.Group(); vent.position.set(-0.32, roofY + 0.08, -0.3); walls.add(vent);
  mesh(vent, new THREE.CylinderGeometry(0.05, 0.05, 0.35, 12), std(0x151515, 0.6), [0, 0.17, 0]);
  mesh(vent, new THREE.SphereGeometry(0.09, 14, 8, 0, 2 * PI, 0, PI / 2), std(0x151515, 0.6), [0, 0.35, 0]);
  // door
  const door = new THREE.Group(); door.position.set(-DOOR_W / 2, SKID, BD / 2); body.add(door);
  mesh(door, rboxG(DOOR_W - 0.01, DOOR_H - 0.01, 0.05, 0.02), blue, [DOOR_W / 2, DOOR_H / 2, 0.0]);
  for (const y of [0.55, 1.4]) mesh(door, boxG(DOOR_W - 0.22, 0.6, 0.02), std(0x3470b6, 0.5), [DOOR_W / 2, y, 0.03]);
  mesh(door, boxG(DOOR_W - 0.22, 0.6, 0.02), std(0x3470b6, 0.5), [DOOR_W / 2, 0.55, -0.03]);
  mesh(door, rboxG(0.05, 0.24, 0.06, 0.02), std(0x8a8d92, 0.4, 0.3), [DOOR_W - 0.1, 0.98, 0.06]); // pull handle
  // the slider: a dark slot with a block that slides from left (red, OCCUPIED) to right (green, VACANT)
  mesh(door, boxG(0.16, 0.06, 0.02), std(0x111111, 0.6), [DOOR_W - 0.13, 1.2, 0.035]);
  const sliderMat = new THREE.MeshStandardMaterial({ color: 0xd8202a, roughness: 0.35, emissive: 0xd8202a, emissiveIntensity: 0.35 });
  const slider = mesh(door, boxG(0.07, 0.045, 0.02), sliderMat, [DOOR_W - 0.13 - 0.035, 1.2, 0.045]);
  return { root, body, walls, door, slider, sliderMat, dome };
})();
const SLIDER_RED = new THREE.Color(0xd8202a), SLIDER_GREEN = new THREE.Color(0x2fbf4a);

// the dead fly: tiny black body, wings, legs (feet up)
const fly = (() => {
  const g = new THREE.Group(); scene.add(g);
  const blk = std(0x0b0b0b, 0.4);
  mesh(g, sphG(0.022, 10, 8), blk, [0, 0, 0], [0, 0, 0], [1, 0.8, 1.5]);
  mesh(g, sphG(0.014, 8, 6), blk, [0, 0, 0.03]);
  for (const s of [-1, 1]) mesh(g, new THREE.PlaneGeometry(0.03, 0.05), new THREE.MeshStandardMaterial({ color: 0xcfd8e0, transparent: true, opacity: 0.6, side: THREE.DoubleSide }), [s * 0.025, -0.01, -0.01], [PI / 2, 0, s * 0.4]);
  for (let k = 0; k < 6; k++) mesh(g, new THREE.CylinderGeometry(0.002, 0.002, 0.03, 4), blk, [(k % 2 ? 1 : -1) * 0.012, 0.02, -0.015 + (k >> 1) * 0.015], [0, 0, (k % 2 ? 1 : -1) * 0.4]);
  return g;
})();

// the bird: black body, orange beak, flapping wings, little legs
const bird = (() => {
  const root = new THREE.Group(); scene.add(root);
  const body = new THREE.Group(); root.add(body);
  const blk = std(0x161616, 0.5), orange = std(0xf08a1c, 0.4);
  mesh(body, sphG(0.07, 14, 10), blk, [0, 0, 0], [0, 0, 0], [0.8, 0.75, 1.3]);
  mesh(body, sphG(0.05, 12, 8), blk, [0, 0.04, 0.08]);
  mesh(body, new THREE.ConeGeometry(0.015, 0.05, 8), orange, [0, 0.035, 0.14], [PI / 2, 0, 0]);
  mesh(body, boxG(0.06, 0.01, 0.08), blk, [0, 0.01, -0.12], [0.2, 0, 0]);
  const wings = [];
  for (const s of [-1, 1]) {
    const w = new THREE.Group(); w.position.set(s * 0.04, 0.02, 0); body.add(w);
    mesh(w, boxG(0.14, 0.01, 0.07), blk, [s * 0.07, 0, 0]);
    wings.push(w);
  }
  for (const s of [-1, 1]) mesh(body, new THREE.CylinderGeometry(0.004, 0.004, 0.05, 4), orange, [s * 0.02, -0.07, 0]);
  const feather = mesh(scene, new THREE.PlaneGeometry(0.04, 0.09), new THREE.MeshStandardMaterial({ color: 0x222222, side: THREE.DoubleSide, roughness: 0.8 }), [0, -10, 0]);
  return { root, body, wings, feather };
})();

// ───────────────────────────── the haze ─────────────────────────────
// deterministic soft sprites: pours out of the doorway, hugs the ground, billows up; plus a roof-vent plume.
const haze = (() => {
  const N = 900, R = rng(23);
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(N * 3), size = new Float32Array(N), alpha = new Float32Array(N);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('size', new THREE.BufferAttribute(size, 1));
  geo.setAttribute('alpha', new THREE.BufferAttribute(alpha, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { scale: { value: 400 }, col: { value: new THREE.Color(0x9bd44a) }, glow: { value: new THREE.Color(0xe6f27a) } },
    vertexShader: `attribute float size; attribute float alpha; uniform float scale; varying float vA;
      void main(){ vA = alpha; vec4 mv = modelViewMatrix * vec4(position, 1.); gl_PointSize = size * scale / -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 col; uniform vec3 glow; varying float vA;
      void main(){ vec2 q = gl_PointCoord - 0.5; float r = length(q) * 2.; if (r > 1.) discard;
        float a = vA * pow(1. - r, 1.6); gl_FragColor = vec4(mix(col, glow, 0.35 * (1. - r)), a); }`,
  });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = 5; scene.add(pts);
  const P = [];
  for (let i = 0; i < N; i++) {
    const vent = i % 5 === 0;
    P.push({
      vent, tb: vent ? 22.2 + R() * 9 : 20.7 + R() * 9.5,
      x0: (R() - 0.5) * 0.6, y0: 0.2 + R() * 1.5, phi: (R() - 0.5) * 1.6, reach: 0.9 + R() * 1.7,
      rise: 0.3 + R() * 1.7, spin: R() * 6.28, sz: 0.35 + R() * 0.5, life: 3.5 + R() * 3,
    });
  }
  return { pts, geo, P, N, mat };
})();
function updateHaze(t, stopAt) {
  const { geo, P, N } = haze;
  const thin = lerp(1, 0.08, sseg(t, 24.95, 25.34)); // just faint wisps in the final shot, so Gaz stays solid
  const pos = geo.attributes.position.array, size = geo.attributes.size.array, alpha = geo.attributes.alpha.array;
  for (let i = 0; i < N; i++) {
    const p = P[i], a = t - p.tb;
    if (a < 0 || p.tb > stopAt) { alpha[i] = 0; size[i] = 0; continue; }
    let x, y, z;
    if (p.vent) {
      x = -0.32 + p.x0 * 0.3 + 0.25 * a + 0.1 * Math.sin(a * 1.3 + p.spin); y = 2.6 + 0.75 * a; z = -0.3 + 0.12 * Math.sin(a + p.spin);
    } else {
      const r = p.reach * (1 - Math.exp(-0.9 * a));
      x = p.x0 + Math.sin(p.phi) * r + 0.08 * Math.sin(a * 1.7 + p.spin);
      z = 0.6 + Math.cos(p.phi) * r * 1.05;
      // pours down over the step, rolls along the grass, then billows up (most near Gaz)
      const near = Math.exp(-((x - 0.5) ** 2 + (z - 1.9) ** 2) * 0.9);
      y = 0.08 + p.y0 * Math.exp(-2.2 * a) + (p.rise * (0.25 + 0.85 * near)) * (1 - Math.exp(-1.5 * Math.max(0, a - 0.3)));
    }
    pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
    const fadeIn = clamp(a / 0.35), fadeOut = 1 - clamp((a - p.life * 0.6) / (p.life * 0.4));
    const late = 1 - clamp((t - stopAt) / 1.5);
    alpha[i] = 0.11 * fadeIn * fadeOut * Math.max(late, 0.2) * thin;
    size[i] = p.sz * (0.6 + 0.45 * Math.min(a, 3));
  }
  geo.attributes.position.needsUpdate = true; geo.attributes.size.needsUpdate = true; geo.attributes.alpha.needsUpdate = true;
}

const gaz = makePerson({ skin: 0xf2a98a, top: 0xf4f4ef, bottom: 0xb3a27a, shoe: 0xf2f2f2, hair: 0x3a2a1c, bareShins: true, socks: true, shades: true, tears: true, lips: 0x9a4a42 });
const granny = makePerson({ skin: 0xf0cfb8, top: 0xb9a3d6, bottom: 0xd9a3ad, skirt: 0xd9a3ad, shinColor: 0xc9a27e, shoe: 0x151515, hair: 0xf2f0ec, hairStyle: 'perm', glasses: true, pearls: true, handbag: true, hanky: true, sleeves: true, lips: 0xb5656a, scale: 0.75 });
scene.add(gaz.root, granny.root);

// granny's walking stick: dark wood with a crook handle and a rubber foot. Placed in world space
// each frame: hooked over her left forearm in the booth, then planted from her right hand.
const stick = (() => {
  const g = new THREE.Group(), wood = std(0x4a2c18, 0.45, 0.05);
  const shaft = mesh(g, new THREE.CylinderGeometry(0.011, 0.012, 1, 10), wood, [0, 0.5, 0]);
  const handle = new THREE.Group(); g.add(handle);
  mesh(handle, new THREE.TorusGeometry(0.045, 0.012, 8, 18, PI), wood, [0.045, 0, 0]);
  mesh(handle, sphG(0.013), std(0xb08a3a, 0.3, 0.8), [0, 0, 0]); // brass collar
  const foot = mesh(g, new THREE.CylinderGeometry(0.016, 0.018, 0.035, 10), std(0x111111, 0.8), [0, 0.0175, 0]);
  scene.add(g);
  return { g, shaft, handle, foot };
})();
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
function placeStick(top, tip, yaw) {
  const d = _b.copy(top).sub(tip), len = d.length();
  stick.g.position.copy(tip);
  stick.g.quaternion.setFromUnitVectors(_up, d.normalize());
  stick.g.rotateY(yaw);
  stick.shaft.scale.y = len; stick.shaft.position.y = len / 2;
  stick.handle.position.y = len;
}
function updateStick(t, n) {
  granny.root.updateMatrixWorld(true);
  const yaw = granny.root.rotation.y;
  if (t < 19.45) {
    // hooked over the left forearm, hanging straight down with a little sway
    granny.fore.L.getWorldPosition(_a);
    const sway = 0.03 * Math.sin(t * 2.3);
    placeStick(_a, _b.set(_a.x + sway, _a.y - 0.72, _a.z + 0.02), yaw + PI / 2);
  } else {
    granny.hand.R.getWorldPosition(_a);
    const ph = n.phase == null ? 0 : n.phase;
    const fwd = 0.1 + 0.07 * Math.sin(ph * 0.5), side = 0.05;
    const tip = new THREE.Vector3(_a.x + Math.sin(yaw) * fwd + Math.cos(yaw) * -side, n.y, _a.z + Math.cos(yaw) * fwd - Math.sin(yaw) * -side);
    placeStick(_a.clone(), tip, yaw);
  }
}

// ───────────── festival-goers: chatting groups, people with drinks, walkers; the ones nearest the booth react to the haze
const crowd = (() => {
  const R = rng(77);
  const pick = (a) => a[Math.floor(R() * a.length)];
  const tops = [0xe63946, 0x2a9d8f, 0xf4a261, 0x264653, 0xffffff, 0x111111, 0x8ecae6, 0xffb703, 0x9b5de5, 0x06d6a0, 0xef476f, 0x3a86ff];
  const bottoms = [0x2f3f66, 0x1f1f1f, 0x6b5b3e, 0x3d5a80, 0xc9b38a, 0x4a4a4a];
  const skins = [0xf0c29a, 0xe0ac84, 0xc98b62, 0x8d5a3b, 0xf6d3b5, 0x6b4029];
  const hairs = [0x2a1a10, 0x4a2f1b, 0xf3d36b, 0x111111, 0x9a5a2a, 0xd9d4cc];
  const people = [];
  const add = (x, z, yaw, kind, extra = {}) => {
    const r = makePerson({ skin: pick(skins), top: pick(tops), bottom: pick(bottoms), shoe: pick([0xeeeeee, 0x222222, 0x7a4a2a]), hair: pick(hairs),
      sleeves: R() < 0.5, bareShins: R() < 0.35, hairStyle: R() < 0.25 ? 'big' : undefined, skirt: R() < 0.15 ? pick(tops) : undefined, scale: 0.92 + R() * 0.14 });
    const cup = R() < 0.45;
    if (cup) mesh(r.elbow.R, new THREE.CylinderGeometry(0.04, 0.032, 0.13, 12), std(pick([0xd62f2f, 0xf2c230, 0xffffff, 0x2f6fd6]), 0.5), [0, -0.31, 0.04]);
    scene.add(r.root);
    people.push({ r, x, z, yaw, kind, cup, ph: R() * 10, talk: R(), ...extra });
  };
  const groups = [[-5.2, -4.6, 3], [4.6, -6.2, 4], [-9.2, -1.2, 3], [9.8, 2.8, 3], [12.5, -3.2, 2], [-2.6, -10.5, 4], [6.2, -12, 3],
    [-12, -7.5, 3], [15.5, 6.5, 3], [2.4, -8.0, 2], [18.5, -0.5, 3], [-7.5, -15, 3], [11, -16, 4], [-16, -2.5, 2], [21, 9, 3],
    // behind Gaz, so the stench close-up sees festival-goers too
    [3.5, 8.5, 3], [7, 12, 4], [0.5, 12.5, 3], [10, 9.5, 3]];
  for (const [cx, cz, n] of groups) for (let i = 0; i < n; i++) {
    const a = (i / n) * 2 * PI + R(), rr = 0.55 + R() * 0.25;
    const x = cx + Math.cos(a) * rr, z = cz + Math.sin(a) * rr;
    add(x, z, Math.atan2(cx - x, cz - z), 'stand');
  }
  // walkers crossing far behind
  for (let i = 0; i < 5; i++) add(0, -14 - i * 1.7, 0, 'walk', { lane: -14 - i * 1.7, speed: (R() < 0.5 ? 1 : -1) * (0.9 + R() * 0.4), off: R() * 40 });
  return people;
})();
function updateCrowd(t) {
  for (const p of crowd) {
    let x = p.x, z = p.z, yaw = p.yaw, pose;
    if (p.kind === 'walk') {
      x = ((p.off + p.speed * t + 30) % 60 + 60) % 60 - 30; z = p.lane; yaw = p.speed > 0 ? PI / 2 : -PI / 2;
      pose = P.walk((t + p.ph) * 6.5, 0.45, 0.6);
    } else {
      pose = P.stand();
      pose.spineZ = 0.03 * Math.sin(t * 1.3 + p.ph); pose.headY = 0.25 * Math.sin(t * 0.7 + p.ph * 2);
      if (p.talk > 0.6) { const g = Math.max(0, Math.sin(t * 1.1 + p.ph)); pose.aLX = -0.7 * g; pose.eLX = -0.9 * g; pose.mouth = 0.3 * g * Math.abs(Math.sin(t * 13)); }
      if (p.cup) { pose.aRX = -0.45; pose.eRX = -1.35 + 0.25 * Math.max(0, Math.sin(t * 0.9 + p.ph)); pose.aRZ = -0.05; }
      // the haze reaches the nearest groups: hand over the face, turn away, back off
      const d = Math.hypot(p.x, p.z);
      if (d < 11) {
        const r0 = 22.7 + d * 0.13, u = sseg(t, r0, r0 + 0.6);
        if (u > 0) {
          pose.aLX = lerp(pose.aLX, -2.1, u); pose.eLX = lerp(pose.eLX, -2.3, u); pose.aLZ = lerp(pose.aLZ, -0.2, u); pose.headX = 0.15 * u; pose.brow = -u;
          const away = Math.atan2(p.x, p.z);
          yaw = lerp(p.yaw, away + (Math.abs(away - p.yaw) > PI ? 2 * PI * Math.sign(p.yaw - away) : 0), sseg(t, r0 + 0.2, r0 + 1.0));
          const back = 1.4 * sseg(t, r0 + 0.5, r0 + 3.5);
          x += Math.sin(away) * back; z += Math.cos(away) * back;
          const stepping = t > r0 + 0.5 && t < r0 + 3.5;
          if (stepping) { const w = P.walk((t - r0) * 7, 0.35, 0.3); for (const k of ['lLX', 'lRX', 'kL', 'kR', 'hipDrop']) pose[k] = w[k]; }
        }
      }
    }
    placeRoot(p.r, x, 0, z, yaw); applyPose(p.r, pose);
  }
}

// festival dressing: food stalls with striped awnings, a small stage, festoon lights
{
  const R = rng(91);
  const awningTex = (c1, c2) => { const c = document.createElement('canvas'); c.width = 128; c.height = 8; const g = c.getContext('2d'); for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? c1 : c2; g.fillRect(i * 16, 0, 16, 8); } const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; return tx; };
  const stall = (x, z, ry, c1, c2) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g);
    mesh(g, boxG(3, 1.1, 1.4), std(0xf1e7d0, 0.8), [0, 0.55, 0]);
    mesh(g, boxG(3, 0.08, 1.5), std(0x6b4a2e, 0.7), [0, 1.12, 0.05]);
    for (const sx of [-1.45, 1.45]) for (const sz of [-0.65, 0.65]) mesh(g, new THREE.CylinderGeometry(0.04, 0.04, 2.4, 6), std(0xdddddd, 0.4, 0.6), [sx, 1.2, sz]);
    mesh(g, boxG(3.2, 0.06, 1.9), new THREE.MeshStandardMaterial({ map: awningTex(c1, c2), roughness: 0.8 }), [0, 2.42, 0.2], [0.18, 0, 0]);
    mesh(g, boxG(3, 1.0, 0.05), std(0x3b3b3b, 0.7), [0, 1.85, -0.65]);
  };
  stall(-8.5, -9.5, 0.4, '#e63946', '#fff'); stall(9.5, -10.5, -0.35, '#2a9d8f', '#fff'); stall(16, -6, -0.9, '#ffb703', '#fff');
  // stage with truss + speakers, far back
  const st = new THREE.Group(); st.position.set(-2, 0, -26); scene.add(st);
  mesh(st, boxG(10, 1.2, 5), std(0x2b2b2b, 0.8), [0, 0.6, 0]);
  for (const x of [-4.8, 4.8]) { mesh(st, boxG(0.3, 6, 0.3), std(0x9a9a9a, 0.4, 0.8), [x, 3.6, 2]); mesh(st, boxG(1, 1.6, 0.9), std(0x111111, 0.6), [x * 0.85, 2.0, 1.8]); }
  mesh(st, boxG(9.9, 0.3, 0.3), std(0x9a9a9a, 0.4, 0.8), [0, 6.6, 2]);
  mesh(st, boxG(9.6, 4.6, 0.1), std(0x1a2a6c, 0.7), [0, 3.6, -2.3]);
  // festoon lights (warm bulbs) on a long sagging line behind everything
  const bulbMat = new THREE.MeshStandardMaterial({ color: 0xfff2c4, emissive: 0xffc46a, emissiveIntensity: 2.2 });
  for (const [ax, az, bx, bz] of [[-14, -13, 14, -14], [-20, -4, -9, -12]]) {
    for (let i = 0; i <= 26; i++) { const u = i / 26, sag = 0.9 * 4 * u * (1 - u); mesh(scene, sphG(0.06, 8, 6), bulbMat, [lerp(ax, bx, u), 4.2 - sag, lerp(az, bz, u)]).castShadow = false; }
    for (const [px, pz] of [[ax, az], [bx, bz]]) mesh(scene, new THREE.CylinderGeometry(0.06, 0.08, 4.3, 8), std(0x8a6a48, 0.9), [px, 2.15, pz]);
  }
}

// ───────────── timeline (story seconds) ─────────────
const KNOCK = [0, 1.1], CLEAR = [0.55, 1.9];
const VOICE = [
  { name: 'gaz-mate', t: 6.1, d: 1.25, who: 'gaz' },
  { name: 'gaz-piss', t: 9.1, d: 2.27, who: 'gaz' },
  { name: 'gaz-birth', t: 12.75, d: 2.48, who: 'gaz' },
  { name: 'granny-yours', t: 19.6, d: 1.44, who: 'granny', gain: 1.35 },
  { name: 'gaz-hold', t: 26.6, d: 4.75, who: 'gaz' },
];
const talking = (who, t) => VOICE.some((v) => v.who === who && t >= v.t && t <= v.t + v.d);
const KNOCKS = [[5.7, 1], [5.88, 1], [8.6, 2], [8.85, 2], [12.15, 3], [12.4, 3], [12.65, 3]];
const pulse = (t, at, w = 0.12) => Math.max(0, 1 - Math.abs(t - at) / w);
const doorAngle = (t) => 1.83 * (1 - Math.pow(1 - seg(t, 17.25, 18.3), 3)) * (1 - easeIn(seg(t, 30.4, 30.9)));
const SLIDER_GO = 16.15, SLIDER_BACK = 31.2;
const sliderGreen = (t) => sseg(t, SLIDER_GO, SLIDER_GO + 0.08) * (1 - sseg(t, SLIDER_BACK, SLIDER_BACK + 0.08));
function breath(t) {
  // the booth breathes: slow in the hook, one big breath behind Gaz's back, one last sigh at the end
  let b = 0;
  if (t < 2.7) b = Math.sin(t / 1.3 * 2 * PI - PI / 2) * 0.5 + 0.5;
  b += Math.sin(seg(t, 10.9, 12.0) * PI);
  b += 0.8 * Math.sin(seg(t, 31.4, 32.3) * PI);
  return b;
}
function rock(t) {
  let r = -0.012 * (pulse(t, 8.62, 0.15) + pulse(t, 8.87, 0.15));
  for (const [h, k] of KNOCKS) if (k === 3 && t >= h) r -= 0.04 * Math.exp(-3.2 * (t - h)) * Math.abs(Math.sin(11 * (t - h)));
  return r;
}

function peeDance(t, amt) {
  const w = Math.sin(t * 9.5), p = P.stand();
  p.lLZ = -0.07 * amt; p.lRZ = 0.07 * amt;
  p.lLX = -0.08 - 0.14 * Math.max(0, w) * amt; p.kL = 0.18 * amt + 0.3 * Math.max(0, w) * amt;
  p.lRX = -0.08 - 0.14 * Math.max(0, -w) * amt; p.kR = 0.18 * amt + 0.3 * Math.max(0, -w) * amt;
  p.spineZ = 0.05 * w * amt; p.spineX = 0.1 * amt;
  p.aLX = -0.35 * amt; p.aRX = -0.35 * amt; p.aLZ = lerp(0.1, -0.28, amt); p.aRZ = lerp(-0.1, 0.28, amt); p.eLX = -0.45 * amt - 0.15; p.eRX = -0.45 * amt - 0.15;
  return p;
}

function gazState(t) {
  let x, z, yaw = PI, pose, phase = null;
  const visible = t >= 2.6;
  if (t < 5.0) {
    // power-walks in along the path, knees together
    const v = sseg(t, 2.6, 5.0), q = 1 - v;
    x = 6.5 * q * q; z = KNOCK[1] + 3.6 * q;
    yaw = Math.atan2(-13 * q, -3.6);
    phase = (t - 2.6) * 9.5;
    pose = P.walk(phase, 0.38, 0.35);
    pose.aLZ = -0.2; pose.aRZ = 0.2; pose.aLX = -0.3; pose.aRX = -0.3; pose.eLX = -0.6; pose.eRX = -0.6; pose.spineX = 0.12;
    pose.brow = 0.6;
  } else if (t < 16.6) {
    [x, z] = KNOCK;
    pose = peeDance(t, 1); pose.brow = 0.6 + 0.4 * sseg(t, 8, 9);
    // knock 1: knuckle taps
    const k1 = sseg(t, 5.45, 5.6) * (1 - sseg(t, 6.0, 6.3));
    if (k1 > 0) { pose.aRX = lerp(pose.aRX, -1.35, k1); pose.aRZ = lerp(pose.aRZ, 0.12, k1); pose.eRX = lerp(pose.eRX, -0.7 + 0.3 * (pulse(t, 5.7, 0.07) + pulse(t, 5.88, 0.07)), k1); }
    // knock 2: flat palm bangs
    const k2 = sseg(t, 8.35, 8.5) * (1 - sseg(t, 9.0, 9.3));
    if (k2 > 0) { pose.aRX = lerp(pose.aRX, -1.5, k2); pose.aRZ = lerp(pose.aRZ, 0.1, k2); pose.eRX = lerp(pose.eRX, -0.45 + 0.3 * (pulse(t, 8.6, 0.08) + pulse(t, 8.85, 0.08)), k2); }
    // knock 3: hammer fist, BAM BAM BAM
    const k3 = sseg(t, 11.95, 12.1) * (1 - sseg(t, 12.75, 13.0));
    if (k3 > 0) {
      let hit = 0; for (const h of [12.15, 12.4, 12.65]) hit = Math.max(hit, pulse(t, h, 0.11));
      pose.aRX = lerp(pose.aRX, -2.35 + 0.95 * hit, k3); pose.aRZ = lerp(pose.aRZ, 0.15, k3); pose.eRX = lerp(pose.eRX, -0.35, k3); pose.spineX = lerp(pose.spineX, 0.18, k3);
    }
    // eyes squeezed shut while he bounces (he misses the booth breathing)
    if (t > 10.7 && t < 12.0) pose.eyeS = -0.85 * sseg(t, 10.7, 10.85) * (1 - sseg(t, 11.85, 12.0));
    // shouting: arms out, leaning in
    const sh = sseg(t, 12.9, 13.2) * (1 - sseg(t, 15.0, 15.5));
    if (sh > 0) { pose.aLX = lerp(pose.aLX, -0.9, sh); pose.aLZ = lerp(pose.aLZ, 0.5, sh); pose.aRX = lerp(pose.aRX, -0.9, sh); pose.aRZ = lerp(pose.aRZ, -0.5, sh); pose.eLX = lerp(pose.eLX, -0.9, sh); pose.eRX = lerp(pose.eRX, -0.9, sh); pose.spineX = lerp(pose.spineX, 0.2, sh); pose.headX = -0.1 * sh; pose.brow = 1; }
  } else if (t < 25.34) {
    // step back out of the door's swing, puff up, look down, get gassed
    const ub = sseg(t, 16.6, 17.05);
    x = lerp(KNOCK[0], CLEAR[0], ub); z = lerp(KNOCK[1], CLEAR[1], ub);
    const amt = 1 - 0.6 * sseg(t, 16.6, 16.9);
    pose = peeDance(t, amt);
    if (ub > 0 && ub < 1) { phase = -seg(t, 16.6, 17.05) * 2 * PI; pose = blend(pose, P.walk(phase, 0.35, 0.3), Math.sin(ub * PI)); }
    const puff = sseg(t, 17.0, 17.4) * (1 - sseg(t, 19.0, 19.6));
    pose.spineX = lerp(pose.spineX, -0.16, puff); pose.headX = -0.12 * puff;
    pose.aLX = lerp(pose.aLX, 0.0, puff); pose.aRX = lerp(pose.aRX, 0.0, puff); pose.aLZ = lerp(pose.aLZ, 0.42, puff); pose.aRZ = lerp(pose.aRZ, -0.42, puff); pose.eLX = lerp(pose.eLX, -0.25, puff); pose.eRX = lerp(pose.eRX, -0.25, puff);
    pose.brow = 1;
    // look down at her, then follow her past him
    const ld = sseg(t, 18.05, 18.6);
    pose.headX += 0.62 * ld * (1 - 0.6 * sseg(t, 20.6, 21.6));
    pose.headY = -0.5 * sseg(t, 20.4, 21.4) * (1 - sseg(t, 21.6, 22.2));
    pose.brow = lerp(1, -0.2, sseg(t, 19.2, 19.9));
    pose.mouth = 0.25 * sseg(t, 19.3, 19.7) * (1 - sseg(t, 21.0, 21.4));
    if (t > 21.1 && t < 21.45) pose.spineZ = 0.04 * Math.sin(seg(t, 21.1, 21.45) * PI); // the thigh pat
    // the haze hits: watering eyes, wilting brows, deflating chest, trembling lip
    const hz = sseg(t, 22.1, 22.4);
    pose.eyeS = lerp(pose.eyeS, -0.35, hz);
    pose.brow = lerp(pose.brow, -1, sseg(t, 22.5, 23.1));
    pose.spineX = lerp(pose.spineX, 0.12, sseg(t, 22.6, 23.2)); pose.headX = lerp(pose.headX, 0.05, sseg(t, 22.6, 23.2));
    if (t > 22.9) pose.mouth = 0.12 + 0.08 * Math.sin(t * 45);
    pose.aLZ = lerp(pose.aLZ, 0.12, sseg(t, 22.6, 23.2)); pose.aRZ = lerp(pose.aRZ, -0.12, sseg(t, 22.6, 23.2));
  } else {
    // dead still, the dance is gone. wipes a tear. climbs down. backs away.
    const ba = sseg(t, 28.4, 30.8);
    x = lerp(CLEAR[0], 0.62, ba); z = lerp(CLEAR[1], 6.2, ba);
    const amt = 0.4 * (1 - sseg(t, 25.4, 26.0));
    pose = peeDance(t, amt);
    pose.brow = -1; pose.eyeS = -0.3; pose.spineX = 0.08;
    const wipe = Math.sin(seg(t, 26.0, 26.7) * PI);
    if (wipe > 0) { pose.aRX = lerp(pose.aRX, -2.3, wipe); pose.aRZ = lerp(pose.aRZ, 0.35, wipe); pose.eRX = lerp(pose.eRX, -2.0, wipe); }
    if (ba > 0 && ba < 1) {
      phase = -seg(t, 28.4, 30.8) * 7 * PI;
      const w = P.walk(phase, 0.32, 0.12);
      for (const k of ['lLX', 'lRX', 'kL', 'kR', 'hipDrop']) pose[k] = w[k];
      pose.aLX = 0.05; pose.aRX = 0.05; pose.aLZ = 0.08; pose.aRZ = -0.08; pose.eLX = -0.1; pose.eRX = -0.1;
    }
  }
  if (talking('gaz', t)) pose.mouth = Math.max(pose.mouth, (t > 26 ? 0.12 : 0.3) + (t > 26 ? 0.18 : 0.45) * Math.abs(Math.sin(t * 15)));
  return { x, z, yaw, pose, phase, visible };
}

const G_START = [0, -0.05];
function grannyState(t) {
  let x = G_START[0], y = SKID, z = G_START[1], yaw = 0, pose = P.stand(), phase = null;
  pose.spineX = 0.32; pose.headX = -0.32; pose.aLX = -0.35; pose.eLX = -1.2; pose.aLZ = 0.05; // handbag arm crooked
  if (t < 19.3) {
    // dabbing her lips with the hanky
    const d = sseg(t, 17.2, 17.6);
    pose.aRX = -1.0 * d - 0.1; pose.eRX = -2.05 * d; pose.aRZ = 0.18 * d; pose.headY = 0.12 * Math.sin(t * 3) * d;
    pose.headX = -0.32 - 0.1 * sseg(t, 18.4, 19.0);
  } else {
    const ud = sseg(t, 19.3, 19.7);
    // step down off the skid, smile up at him, then toddle past and away
    let px, pz;
    if (t < 20.6) { px = 0; pz = lerp(G_START[1], 0.85, ud); }
    else {
      const u = seg(t, 20.6, 25.6);
      const pts = [[0, 0.85], [0.12, 1.65], [-0.9, 2.3], [-2.4, 2.9], [-4.5, 3.6]];
      const f = u * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(f)), k = smooth(f - i) * 0.5 + (f - i) * 0.5;
      px = lerp(pts[i][0], pts[i + 1][0], k); pz = lerp(pts[i][1], pts[i + 1][1], k);
      const n = pts[Math.min(pts.length - 1, i + 1)];
      yaw = Math.atan2(n[0] - pts[i][0], n[1] - pts[i][1]);
    }
    x = px; z = pz; y = lerp(SKID, 0, sseg(t, 19.35, 19.6));
    const walking = (t > 19.3 && t < 19.7) || t > 20.6;
    if (walking) {
      phase = (t - 19.3) * 11;
      const w = P.walk(phase, 0.2, 0.2);
      for (const k of ['lLX', 'lRX', 'kL', 'kR', 'hipDrop']) pose[k] = w[k];
    }
    pose.aRX = -0.32; pose.eRX = -0.3; pose.aRZ = -0.12; // hand on the stick
    pose.headX = -0.42 * (1 - sseg(t, 21.3, 21.8)); // looking up at him, then where she's going
    // the thigh pat (left hand reaches out to him as she passes)
    const pat = Math.sin(seg(t, 20.95, 21.45) * PI);
    if (pat > 0) { pose.aLX = lerp(pose.aLX, -0.6, pat); pose.aLZ = lerp(pose.aLZ, 0.7, pat); pose.eLX = lerp(pose.eLX, -0.3, pat); }
  }
  pose.mouth = talking('granny', t) ? 0.12 + 0.3 * Math.abs(Math.sin(t * 14)) : 0.05;
  pose.brow = -0.25;
  return { x, y, z, yaw, pose, phase };
}

// ───────────── cameras ─────────────
const V = (x, y, z) => new THREE.Vector3(x, y, z);
function shakeAmt(t) {
  let s = 0;
  for (const [h, k] of KNOCKS) if (k === 3) s += 0.025 * Math.exp(-14 * Math.max(0, t - h)) * (t >= h ? 1 : 0);
  return s;
}
function cameraAt(t) {
  let pos, look, fov = 42;
  if (t < 2.6) { // HOOK: low angle on the breathing booth
    const u = seg(t, 0, 2.6);
    pos = V(1.05 - 0.2 * u, 0.28, 3.7 - 0.6 * u); look = V(0.05, 1.55, 0.2); fov = 44;
  } else if (t < 5.4) { // wide: Gaz power-walks in
    pos = V(6.8, 2.5, 8.8); look = V(1.6, 1.0, 1.2); fov = 42;
  } else if (t < 8.4) { // over his shoulder, knock 1
    pos = V(0.85, 1.85, 3.0); look = V(-0.1, 1.3, 0.6); fov = 40;
  } else if (t < 12.0) { // low side two-shot, knock 2; the booth breathes behind him
    const u = seg(t, 8.4, 12.0);
    pos = V(-3.5 + 0.3 * u, 0.75, 1.0); look = V(0, 1.15, 0.55); fov = 42;
  } else if (t < 15.6) { // front three-quarter, knock 3 rocks the booth
    pos = V(2.45, 1.45, 3.25); look = V(0.05, 1.3, 0.45); fov = 42;
  } else if (t < 16.6) { // insert: the slider
    pos = V(0.66, 1.37, 0.98); look = V(0.27, 1.32, 0.64); fov = 20;
  } else if (t < 18.6) { // over his shoulder at his eye line: the empty doorway, then he looks down
    pos = V(1.9, 1.8, 3.3); look = V(-0.2, lerp(2.1, 1.45, sseg(t, 18.1, 18.6)), 0.6); fov = 27;
  } else if (t < 22.0) { // low, at granny height
    pos = V(-0.75, 0.82, 3.1); look = V(-0.05, 0.85, 0.55); fov = 44;
  } else if (t < 23.84) { // close on Gaz from the doorway as the haze hits
    const u = seg(t, 22.0, 23.84);
    pos = V(-0.05, 1.55, 0.78 + 0.1 * u); look = V(0.55, 1.6, 1.9); fov = 38;
  } else if (t < 25.34) { // wide crane: plume, bird
    const u = seg(t, 23.84, 25.34);
    pos = V(4.6, 6.0 + 0.4 * u, 7.6); look = V(0.3, 1.7, 0.9); fov = 46;
  } else { // profile two-shot
    pos = V(-4.6, 1.25, 2.3); look = V(0, 1.12, 1.9); fov = 40;
  }
  const sh = shakeAmt(t);
  if (sh) { pos.x += sh * Math.sin(t * 91); pos.y += sh * Math.sin(t * 77 + 1); }
  return { pos, look, fov };
}

// ───────────── frame update ─────────────
const scrub = document.getElementById('scrub'), timeEl = document.getElementById('time');
let stageW = 1280, stageH = 720;
const v3 = new THREE.Vector3();

export function renderAt(film) {
  film = clamp(film, 0, DURATION);
  const t = toStory(film);
  // booth
  const b = breath(t);
  booth.walls.scale.set(1 + 0.045 * b, 1 + 0.012 * b, 1 + 0.045 * b);
  booth.dome.scale.set(1.03, 0.28 + 0.03 * b, 1.03);
  booth.root.rotation.x = rock(t);
  booth.door.rotation.y = -doorAngle(t);
  const sg = sliderGreen(t);
  booth.slider.position.x = DOOR_W - 0.13 - 0.035 + 0.07 * sg;
  booth.sliderMat.color.copy(SLIDER_RED).lerp(SLIDER_GREEN, sg > 0.5 ? 1 : 0); booth.sliderMat.emissive.copy(booth.sliderMat.color);
  // fly: drops onto the roof rim in the hook, slides off on knock 3
  {
    const rim = [0.16, SKID + WH + 0.03, 0.5];
    let fx = rim[0], fy = rim[1], fz = rim[2];
    if (t < 1.85) fy = lerp(4.2, rim[1], easeIn(seg(t, 1.45, 1.85)));
    const sl = seg(t, 12.4, 12.55), fall = seg(t, 12.55, 12.95);
    if (t > 12.4) { fz = rim[2] + 0.12 * sl + 0.25 * fall; fy = lerp(rim[1], 0.02, easeIn(fall)); }
    fly.position.set(fx, fy, fz); fly.rotation.set(PI + (t > 12.55 ? fall * 6 : 0), 0.6, 0);
    fly.scale.setScalar(1.5); fly.visible = t > 1.4;
  }
  // bird + feather
  {
    const from = V(5.8, 4.4, 3.4), plume = V(-0.05, 3.05, 0.25), land = V(0.88, 0.05, 2.12);
    const bp = bird.root;
    bird.root.visible = t > 23.8;
    if (t < 24.6) {
      const u = seg(t, 23.84, 24.6);
      bp.position.lerpVectors(from, plume, u); bp.position.y += 0.25 * Math.sin(u * PI);
      bp.rotation.set(0, Math.atan2(plume.x - from.x, plume.z - from.z), 0);
      for (const [i, w] of bird.wings.entries()) w.rotation.z = (i ? 1 : -1) * 0.7 * Math.sin(t * 38);
    } else {
      const u = seg(t, 24.6, 25.15);
      bp.position.set(lerp(plume.x, land.x, u), lerp(plume.y, land.y, easeIn(u)), lerp(plume.z, land.z, u));
      bp.rotation.set(0, Math.atan2(plume.x - from.x, plume.z - from.z), PI * sseg(t, 24.6, 25.1));
      for (const [i, w] of bird.wings.entries()) w.rotation.z = (i ? 1 : -1) * 0.15;
    }
    const fu = seg(t, 24.62, 26.0);
    bird.feather.visible = t > 24.6 && t < 32;
    bird.feather.position.set(lerp(0.0, 0.78, fu) + 0.14 * Math.sin(fu * 14), lerp(3.0, 0.03, fu), lerp(0.3, 2.0, fu));
    bird.feather.rotation.set(t > 26 ? -PI / 2 : 0, 0.5, t > 26 ? 0 : 0.7 * Math.sin(fu * 14));
  }
  updateHaze(t, 30.4);
  updateBunting(t, 0.45 * sseg(t, 24.0, 25.0));

  updateCrowd(t);
  const g = gazState(t);
  gaz.root.visible = g.visible;
  placeRoot(gaz, g.x, 0, g.z, g.yaw); applyPose(gaz, g.pose);
  // tears well up and roll; sunglasses slide off the back of his head and fall
  gaz.tears.forEach((d, i) => {
    const tw = seg(t, 22.15 + i * 0.12, 22.6 + i * 0.12), roll = seg(t, 22.6 + i * 0.12, 23.6 + i * 0.12);
    d.visible = t > 22.15 && t < 32; d.scale.setScalar(0.4 + 0.8 * tw);
    // stay on the skin: z follows the head ellipsoid (centre y 0.12, radii 0.12 / 0.13 / 0.122)
    const tx = (i ? 1 : -1) * 0.05, ty = 0.115 - 0.055 * roll;
    const tz = 0.1224 * Math.sqrt(Math.max(0, 1 - (tx / 0.12) ** 2 - ((ty - 0.12) / 0.1296) ** 2)) + 0.006;
    d.position.set(tx, ty, tz);
    if (i === 0 && t > 26.35) d.visible = false; // wiped away
  });
  {
    const sf = seg(t, 23.1, 23.6);
    gaz.shades.visible = false; // read as a floating arc over his head; dropped
    gaz.shades.position.set(0, 0.235 - 0.05 * sf, 0.05 - 0.22 * sf); gaz.shades.rotation.x = -0.5 - 1.6 * sf;
  }
  const n = grannyState(t);
  placeRoot(granny, n.x, n.y, n.z, n.yaw); applyPose(granny, n.pose);
  granny.root.position.y = n.y;
  granny.hanky.visible = t < 19.45; // tucked away once the stick is in that hand
  updateStick(t, n);

  const cam = cameraAt(t);
  camera.position.copy(cam.pos); camera.lookAt(cam.look);
  if (camera.fov !== cam.fov) { camera.fov = cam.fov; camera.updateProjectionMatrix(); }
  haze.mat.uniforms.scale.value = stageH / (2 * Math.tan(camera.fov * PI / 360));
  sun.target.position.set(cam.look.x * 0.5, 0, 0.5);
  sun.position.set(SUN_DIR.x * 60, SUN_DIR.y * 60, SUN_DIR.z * 60);
  scene.userData.dome.position.copy(camera.position);

  scene.updateMatrixWorld();
  grade.uniforms.time.value = Math.floor(film * 30) / 30;
  composer.render();
  if (!CAPTURE) { scrub.value = film; timeEl.textContent = `${film.toFixed(1)} / ${DURATION.toFixed(1)}`; }
}

// ───────────── audio (WebAudio synth; same code drives live + offline render) ─────────────
function buildEvents() {
  const ev = [];
  ev.push({ t: 0, type: 'rumble', d: 2.6, v: 1 }, { t: 10.85, type: 'rumble', d: 1.25, v: 0.7 }, { t: 31.35, type: 'rumble', d: 1.05, v: 0.6 });
  ev.push({ t: 1.85, type: 'tink' });
  for (const [h, k] of KNOCKS) ev.push({ t: h, type: 'knock', k });
  ev.push({ t: 7.7, type: 'creak', d: 0.35, v: 0.6 }, { t: 10.95, type: 'groan', d: 1.1 });
  ev.push({ t: 12.4, type: 'rattle', d: 0.6 });
  ev.push({ t: 15.55, type: 'flush', d: 1.3 });
  ev.push({ t: SLIDER_GO, type: 'clack' }, { t: SLIDER_BACK, type: 'clack' });
  ev.push({ t: 17.25, type: 'creak', d: 1.05, v: 1, low: true });
  ev.push({ t: 17.3, type: 'drone', d: 6.5 });
  ev.push({ t: 19.6, type: 'clop' });
  ev.push({ t: 25.15, type: 'plip' });
  ev.push({ t: 30.9, type: 'clunk' });
  ev.push({ t: 25.4, type: 'crickets', d: 7 });
  for (const v of VOICE) ev.push({ t: v.t, type: 'voice', name: v.name, gain: v.gain || 1 });
  // birdsong: chirps everywhere, a hush after knock 3, then the birds drop out one at a time in the haze
  const R = rng(41);
  const birds = [[2600, 0.9, 24.6], [3400, 1.3, 23.2], [4200, 0.7, 22.6], [3000, 1.7, 23.9]];
  for (const [base, gap, stop] of birds) {
    for (let t = R() * gap; t < stop; t += gap * (0.6 + R() * 0.8)) {
      if (t > 15.25 && t < 15.9) continue;
      ev.push({ t, type: 'chirp', f: base * (0.85 + R() * 0.3), n: 2 + Math.floor(R() * 4) });
    }
  }
  // footsteps from walk phases
  for (const [fn, v] of [[gazState, 0.45], [grannyState, 0.25]]) {
    let last = null;
    for (let t = 2.6; t < END; t += 1 / 120) {
      const ph = fn(t).phase;
      if (ph == null) { last = null; continue; }
      const k = Math.floor(ph / PI + 0.5);
      if (last != null && k !== last) ev.push({ t, type: 'step', v });
      last = k;
    }
  }
  for (const e of ev) { if (e.d) e.d = toFilm(e.t + e.d) - toFilm(e.t); e.t = toFilm(e.t); }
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
    knock(t, { k }) {
      // 1 = knuckle tok, 2 = palm bang, 3 = fist BAM with a booth thump
      const v = [0, 0.35, 0.65, 1][k];
      const o = osc('sine', [0, 240, 170, 110][k]), g = gain(0); o.frequency.exponentialRampToValueAtTime([0, 140, 90, 50][k], t + 0.12);
      o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.35); env(g, t, 0.002, 0.01, 0.09 + 0.08 * k, 0.8 * v);
      const n = noise(), f = bp([0, 1600, 900, 500][k], 1.4), g2 = gain(0); n.connect(f); f.connect(g2); g2.connect(out);
      n.start(t); n.stop(t + 0.2); env(g2, t, 0.001, 0.005, 0.05 + 0.04 * k, 0.6 * v);
      if (k === 3) S.thud(t, { v: 0.5 });
    },
    thud(t, { v = 1 }) {
      const o = osc('sine', 70), g = gain(0); o.frequency.setValueAtTime(85, t); o.frequency.exponentialRampToValueAtTime(30, t + 0.5);
      o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.7); env(g, t, 0.004, 0.05, 0.5, 0.7 * v);
    },
    rumble(t, { d, v = 1 }) {
      // deep, wet, breathing rumble
      const n = noise(), f = lp(110, 4), g = gain(0); n.connect(f); f.connect(g); g.connect(out);
      const o = osc('sine', 38), og = gain(0); o.connect(og); og.connect(out);
      const lfo = osc('sine', 1 / 1.3), lg = gain(0.25 * v); lfo.connect(lg); lg.connect(g.gain);
      n.start(t); n.stop(t + d + 0.2); o.start(t); o.stop(t + d + 0.2); lfo.start(t); lfo.stop(t + d + 0.2);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.5 * v, t + 0.3); g.gain.setValueAtTime(0.5 * v, t + d - 0.2); g.gain.linearRampToValueAtTime(0, t + d);
      og.gain.setValueAtTime(0, t); og.gain.linearRampToValueAtTime(0.25 * v, t + 0.3); og.gain.linearRampToValueAtTime(0, t + d);
      for (let b = t + 0.2; b < t + d - 0.1; b += 0.23) { const bo = osc('sine', 60), bg = gain(0); bo.frequency.setValueAtTime(55 + 40 * ((b * 7) % 1), b); bo.frequency.exponentialRampToValueAtTime(30, b + 0.12); bo.connect(bg); bg.connect(out); bo.start(b); bo.stop(b + 0.2); env(bg, b, 0.01, 0.02, 0.1, 0.12 * v); }
    },
    tink(t) {
      const o = osc('sine', 3800), g = gain(0); o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.3); env(g, t, 0.001, 0.005, 0.2, 0.12);
      const o2 = osc('sine', 5900), g2 = gain(0); o2.connect(g2); g2.connect(out); o2.start(t); o2.stop(t + 0.2); env(g2, t, 0.001, 0.003, 0.1, 0.05);
    },
    creak(t, { d, v = 1, low = false }) {
      const o = osc('sawtooth', low ? 90 : 150), f = bp(low ? 420 : 700, 6), g = gain(0);
      const lfo = osc('square', low ? 17 : 28), lg = gain(low ? 25 : 40); lfo.connect(lg); lg.connect(o.frequency);
      o.frequency.setValueAtTime(low ? 85 : 140, t); o.frequency.linearRampToValueAtTime(low ? 130 : 220, t + d);
      o.connect(f); f.connect(g); g.connect(out); o.start(t); o.stop(t + d + 0.1); lfo.start(t); lfo.stop(t + d + 0.1);
      env(g, t, 0.05, Math.max(0.01, d - 0.15), 0.1, 0.25 * v);
    },
    groan(t, { d }) { S.creak(t, { d, v: 0.8, low: true }); S.thud(t + d * 0.4, { v: 0.25 }); },
    rattle(t, { d }) {
      for (let c = t; c < t + d; c += 0.045) { const n = noise(), f = bp(1400, 5), g = gain(0); n.connect(f); f.connect(g); g.connect(out); n.start(c); n.stop(c + 0.03); env(g, c, 0.001, 0.004, 0.02, 0.25 * (1 - (c - t) / d)); }
    },
    flush(t, { d }) {
      // pump-flush gurgle: filtered noise whoosh + pitch-dropping bubbles
      const n = noise(), f = bp(700, 1.2), g = gain(0); n.connect(f); f.connect(g); g.connect(out);
      f.frequency.setValueAtTime(1200, t); f.frequency.exponentialRampToValueAtTime(250, t + d);
      n.start(t); n.stop(t + d + 0.1); env(g, t, 0.08, d * 0.5, d * 0.4, 0.45);
      const R = rng(9);
      for (let b = t + 0.1; b < t + d; b += 0.05 + R() * 0.09) {
        const o = osc('sine', 300), bg = gain(0); o.frequency.setValueAtTime(260 + R() * 500, b); o.frequency.exponentialRampToValueAtTime(90 + R() * 80, b + 0.07);
        o.connect(bg); bg.connect(out); o.start(b); o.stop(b + 0.1); env(bg, b, 0.004, 0.02, 0.05, 0.18);
      }
    },
    clack(t) {
      const n = noise(), f = bp(2600, 3), g = gain(0); n.connect(f); f.connect(g); g.connect(out); n.start(t); n.stop(t + 0.08); env(g, t, 0.001, 0.004, 0.04, 0.9);
      const o = osc('square', 900), og = gain(0); o.connect(og); og.connect(out); o.start(t); o.stop(t + 0.05); env(og, t, 0.001, 0.003, 0.03, 0.08);
    },
    clop(t) {
      const n = noise(), f = bp(900, 3), g = gain(0); n.connect(f); f.connect(g); g.connect(out); n.start(t); n.stop(t + 0.1); env(g, t, 0.001, 0.006, 0.06, 0.5);
    },
    clunk(t) { S.thud(t, { v: 0.6 }); S.clack(t + 0.02); },
    plip(t) {
      const o = osc('sine', 700), g = gain(0); o.frequency.setValueAtTime(900, t); o.frequency.exponentialRampToValueAtTime(380, t + 0.08);
      o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.15); env(g, t, 0.002, 0.01, 0.08, 0.3);
    },
    step(t, { v = 0.5 }) {
      const n = noise(), f = lp(600), g = gain(0); n.connect(f); f.connect(g); g.connect(out);
      n.start(t); n.stop(t + 0.12); env(g, t, 0.002, 0.01, 0.07, 0.4 * v);
    },
    drone(t, { d }) {
      // low drone that warps and sags in pitch as the haze hits
      for (const [fr, det] of [[55, 0], [82.4, 4], [110, -5]]) {
        const o = osc('sawtooth', fr), f = lp(260, 2), g = gain(0);
        o.detune.value = det;
        o.frequency.setValueAtTime(fr, t); o.frequency.linearRampToValueAtTime(fr, t + d * 0.45); o.frequency.exponentialRampToValueAtTime(fr * 0.7, t + d);
        o.connect(f); f.connect(g); g.connect(out); o.start(t); o.stop(t + d + 0.1);
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.09, t + d * 0.4); g.gain.linearRampToValueAtTime(0.0, t + d);
      }
    },
    chirp(t, { f: fr, n: count }) {
      for (let i = 0; i < count; i++) {
        const s = t + i * 0.09, o = osc('sine', fr), g = gain(0); o.connect(g); g.connect(out);
        o.frequency.setValueAtTime(fr, s); o.frequency.exponentialRampToValueAtTime(fr * 1.35, s + 0.05);
        o.start(s); o.stop(s + 0.08); env(g, s, 0.005, 0.02, 0.04, 0.035);
      }
    },
    crickets(t, { d }) {
      for (let c = t; c < t + d; c += 0.62) for (let k = 0; k < 3; k++) {
        const s = c + k * 0.055, o = osc('sine', 4300), g = gain(0); o.connect(g); g.connect(out);
        o.start(s); o.stop(s + 0.05); env(g, s, 0.005, 0.02, 0.02, 0.04);
      }
    },
    voice(t, { name, gain: gv = 1 }) {
      const buf = voiceBufs[name]; if (!buf || t < ctx.currentTime) return;
      const s = track(ctx.createBufferSource()); s.buffer = buf;
      const g = gain(1.0 * gv); s.connect(g); g.connect(out); s.start(t);
    },
  };

  function ambience(from, base) {
    // distant crowd murmur + a wheezy fairground organ that goes out of tune at the end
    const end = base + (DURATION - from);
    const n = noise(), nf = bp(450, 0.6), ng = gain(0.07); n.connect(nf); nf.connect(ng); ng.connect(out); n.start(base); n.stop(end);
    const tune = [[392, 494, 587], [349, 440, 523], [330, 392, 494], [349, 440, 587]];
    for (let k = 0; ; k++) {
      const st = k * 1.6; if (st >= DURATION) break;
      const at = base + st - from; if (st + 1.6 < from) continue;
      const story = toStory(st), sour = sseg(story, 25.4, 27) * 45;
      const hush = (story > 15.2 && story < 16.0) ? 0.3 : 1;
      for (const fr of tune[k % 4]) {
        const o = osc('triangle', fr), f = lp(1500), g = gain(0); o.detune.value = (fr % 7) * 2 + sour * ((fr % 2) ? 1 : -1);
        o.connect(f); f.connect(g); g.connect(out);
        const s0 = Math.max(at, base), s1 = at + 1.55; if (s1 <= s0) continue;
        o.start(s0); o.stop(s1 + 0.05);
        g.gain.setValueAtTime(0, s0); g.gain.linearRampToValueAtTime(0.012 * hush, s0 + 0.1); g.gain.setValueAtTime(0.012 * hush, s1 - 0.15); g.gain.linearRampToValueAtTime(0, s1);
      }
    }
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