/* The tiny town. One 3D scene, drawn live with three.js (lib/, MIT licence).
   Scroll moves the camera from street level to above the town while yellow
   lights, one per random event, gather into a bell curve. Picking an exam
   makes the same town act out that exam's main idea. At the end of the page
   the same town returns at night behind the form, and lights up as it is filled in. */
import * as T from './lib/three.module.min.js';

const $ = id => document.getElementById(id);
const film = $('top'), run = $('run'), canvas = $('town');
const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
const phone = matchMedia('(max-width:59.99rem)');

const CAPTION = {
  P: 'Every light is one random event. Together they settle into a bell curve.',
  FM: 'The yellow floors are interest. Each year builds on the last, so they climb faster and faster.',
  FAM: 'Night falls and the windows go dark one by one. The lights above count who is left at each age.',
  ASTAM: 'A storm hits. Most claims are small, and a few are huge.',
  ALTAM: 'People move between home, hospital and cemetery. The model follows every one of them.',
  SRM: 'The yellow sheet is the model’s prediction. Some buildings poke through it and some fall short.',
  PA: 'Split the town, then split it again, until each part is mostly one colour.'
};

/* ---------- helpers ---------- */
const TAU = Math.PI * 2, YELLOW = 0xFFC02E, NAVY = 0x14213D;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a, b, u) => a + (b - a) * u;
const smooth = (a, b, v) => { const u = clamp((v - a) / (b - a)); return u * u * (3 - 2 * u); };
let seed = 11;
const rnd = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const between = (a, b) => a + rnd() * (b - a);
const gauss = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(TAU * rnd());
const col = c => new T.Color(c);

/* Join simple shapes, each with its own colour, into one geometry */
function fuse(parts) {
  const pos = [], nor = [], colr = [];
  for (const [geo, c, x = 0, y = 0, z = 0, ry = 0] of parts) {
    const g = (geo.index ? geo.toNonIndexed() : geo.clone()).rotateY(ry).translate(x, y, z), k = col(c);
    pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array);
    for (let i = 0; i < g.attributes.position.count; i++) colr.push(k.r, k.g, k.b);
  }
  const out = new T.BufferGeometry();
  out.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
  out.setAttribute('color', new T.Float32BufferAttribute(colr, 3));
  return out;
}
const box = (w, h, d) => new T.BoxGeometry(w, h, d);
const ball = (r, d = 1) => new T.IcosahedronGeometry(r, d);

let renderer;
try { renderer = new T.WebGLRenderer({canvas, alpha: true, antialias: true, powerPreference: 'high-performance'}); }
catch { film.classList.add('flat', 'nogl'); }

/* The page's own script fills in the exam list and button; this adds the caption */
let exam = '';
const picks = [...document.querySelectorAll('input[name=pick]')];
const describe = () => { $('scene').textContent = CAPTION[exam || 'P']; };
describe();

if (renderer) start();

function start() {
  if (still) film.classList.add('flat');
  const small = phone.matches;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(32, 1, 1, 220);

  /* ---------- light ---------- */
  const sky = new T.HemisphereLight(0xffffff, 0xdbe4f4, 2.15), sun = new T.DirectionalLight(0xfffaf2, 2.35);
  sun.position.set(-22, 34, 20); sun.castShadow = true;
  sun.shadow.mapSize.setScalar(small ? 1024 : 2048);
  Object.assign(sun.shadow.camera, {left: -34, right: 34, top: 34, bottom: -30, near: 5, far: 95});
  sun.shadow.bias = -.0006; sun.shadow.normalBias = .04; sun.shadow.radius = 5;
  scene.add(sky, sun);
  const paint = o => new T.MeshLambertMaterial({vertexColors: true, ...o});
  const add = (geo, mat, shadow = true) => { const m = new T.Mesh(geo, mat); m.castShadow = m.receiveShadow = shadow; scene.add(m); return m; };
  const many = (geo, mat, n, shadow = true) => { const m = new T.InstancedMesh(geo, mat, n); m.castShadow = shadow; m.receiveShadow = shadow; m.frustumCulled = false; scene.add(m); return m; };

  /* ---------- ground: a 5 x 5 grid of blocks on one slab ---------- */
  const PITCH = 8.1, HALF = 3.1, EDGE = 21.7;
  const rounded = (w, r, h, bevel) => {
    const a = w / 2, s = new T.Shape(); s.moveTo(-a + r, -a);
    s.lineTo(a - r, -a); s.quadraticCurveTo(a, -a, a, -a + r); s.lineTo(a, a - r); s.quadraticCurveTo(a, a, a - r, a);
    s.lineTo(-a + r, a); s.quadraticCurveTo(-a, a, -a, a - r); s.lineTo(-a, -a + r); s.quadraticCurveTo(-a, -a, -a + r, -a);
    return new T.ExtrudeGeometry(s, {depth: h, bevelEnabled: !!bevel, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 6}).rotateX(-Math.PI / 2);
  };
  const slab = add(rounded(EDGE * 2, 2.2, 1.1, .18), new T.MeshLambertMaterial({color: 0xCBD5E6})); slab.position.y = -1.28;
  const table = add(new T.PlaneGeometry(260, 260).rotateX(-Math.PI / 2), new T.ShadowMaterial({color: NAVY, opacity: .13})); table.position.y = -1.5; table.castShadow = false;
  const tiles = [], tileMesh = many(rounded(HALF * 2, .55, .16, 0), new T.MeshLambertMaterial(), 25);
  for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) tiles.push({i, j, x: (i - 2) * PITCH, z: (j - 2) * PITCH, ox: 0, oy: 0, oz: 0, px: 0, py: 0, pz: 0});
  const tile = (i, j) => tiles[i * 5 + j];
  { const n = 6 * 24, dash = many(box(.62, .02, .1), new T.MeshLambertMaterial({color: 0xffffff}), n * 2, false), o = new T.Object3D(); let k = 0;
    for (let r = 0; r < 6; r++) for (let s = 0; s < 24; s++) for (const v of [0, 1]) {
      const a = (r - 2.5) * PITCH, b = (s - 11.5) * 1.72, near = Math.abs(((b / PITCH + 2.5) % 1 + 1.5) % 1 - .5) < .13;
      o.position.set(v ? a : b, .02, v ? b : a); o.rotation.y = v ? Math.PI / 2 : 0; o.scale.setScalar(near ? 0 : 1); o.updateMatrix(); dash.setMatrixAt(k++, o.matrix);
    } }

  /* ---------- buildings ---------- */
  const SPECIAL = {'2,2': 'park', '3,3': 'hospital', '2,4': 'cemetery', '1,3': 'homes', '4,1': 'fair'};
  const B = [], trees = [];
  const plant = (t, x, z, s = 1) => trees.push({t, x, z, s: s * between(.8, 1.25), r: rnd() * TAU});
  for (const t of tiles) {
    const kind = SPECIAL[`${t.i},${t.j}`], ring = Math.max(Math.abs(t.i - 2), Math.abs(t.j - 2));
    if (kind === 'park') { for (let k = 0; k < 13; k++) { const a = k / 13 * TAU; plant(t, Math.cos(a) * between(2, 2.6), Math.sin(a) * between(2, 2.6)); } continue; }
    if (kind === 'cemetery') { for (const [x, z] of [[-2.5, -2.4], [2.5, -2.4], [-2.6, 0], [2.6, 0], [-2.5, 2.4], [2.5, 2.4]]) plant(t, x, z, .85); continue; }
    if (kind === 'hospital' || kind === 'fair') { for (const [x, z] of [[-2.5, 2.4], [2.5, 2.5], [2.5, -2.4]]) plant(t, x, z); continue; }
    if (ring < 2 && kind !== 'homes') {
      for (const lx of [-1.5, 1.5]) for (const lz of [-1.5, 1.5]) {
        if (rnd() < .1) { plant(t, lx, lz); plant(t, lx + .8, lz + .5, .7); continue; }
        const f = Math.round(between(4, 11)); B.push({t, x: lx + between(-.12, .12), z: lz + between(-.12, .12), w: between(1.7, 2.3), d: between(1.7, 2.3), h: f * .62, flat: true});
      }
    } else for (const lx of [-2, 0, 2]) for (const lz of [-1.7, 1.7]) {
      if (rnd() < .16 && kind !== 'homes') { plant(t, lx, lz); plant(t, lx + .7, lz - .6, .7); continue; }
      const f = rnd() < .7 ? 2 : 3; B.push({t, x: lx, z: lz, w: between(1.2, 1.5), d: between(1.4, 1.9), h: f * .62, flat: false});
      if (rnd() < .5) plant(t, lx + between(.8, 1), lz + between(-1.1, 1.1) , .6);
    }
  }
  const NB = B.length;
  const xs = B.map(b => b.t.x + b.x), x0 = Math.min(...xs), x1 = Math.max(...xs);
  B.forEach((b, i) => {
    const u = (xs[i] - x0) / (x1 - x0);
    b.u = u; b.now = b.h; b.top = 0; b.gold = 0;
    b.fit = Math.max(.7, 1.1 + 6.4 * u + gauss() * .95);
    b.grow = 2 * (1.25 ** (u * 10) - 1);              /* interest, in floors, on two floors of savings */
    b.group = b.t.i < 3 ? (b.t.j < 2 ? 0 : 1) : (b.t.j < 3 ? 2 : 3);
    b.cls = (b.group === 0 || b.group === 3 ? 1 : 0) ^ (rnd() < .1 ? 1 : 0);
  });

  /* Windows are drawn in the shader, so any building can grow or go dark */
  const lit = {value: .1}, night = {value: 0}, uY = {value: col(YELLOW)}, uW = {value: col(0x9FB0CD)}, uD = {value: col(0x0B1428)};
  const windows = (color, inst) => {
    const m = new T.MeshLambertMaterial({color});
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, {lit, night, uY, uW, uD});
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
        attribute float seed; varying vec3 vP, vS; flat varying vec3 vF; flat varying float vSeed;`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
        vS = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)); vP = position * vS; vF = normal; vSeed = seed;`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        uniform float lit, night; uniform vec3 uY, uW, uD; varying vec3 vP, vS; flat varying vec3 vF; flat varying float vSeed;`)
        .replace('#include <color_fragment>', `#include <color_fragment>
        float glow = 0.;
        if (abs(vF.y) < .5) {
          bool side = abs(vF.x) > .5; float w = side ? vS.z : vS.x, a = (side ? vP.z : vP.x) + w * .5, cw = w / max(1., floor(w / .5));
          vec2 c = vec2(a / cw, vP.y / .62), id = floor(c), f = abs(fract(c) - .5), e = fwidth(c);
          float m = (1. - smoothstep(.21 - e.x, .21 + e.x, f.x)) * (1. - smoothstep(.27 - e.y, .27 + e.y, f.y)) * step((id.y + 1.) * .62, vS.y + .02);
          float h = fract(sin(dot(vec4(id, vSeed, floor(vF.x * 3. + vF.z * 7. + .5)), vec4(12.99, 78.23, 37.72, 9.41))) * 43758.55), on = step(h, lit);
          diffuseColor.rgb *= mix(.84, 1., smoothstep(0., 1.6, vP.y));
          diffuseColor.rgb = mix(diffuseColor.rgb, mix(mix(uW, uD, night), uY, on), m); glow = m * on * night;
        }`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += uY * glow * .95;`);
    };
    const g = box(1, 1, 1).translate(0, .5, 0); g.setAttribute('seed', new T.InstancedBufferAttribute(Float32Array.from({length: inst}, () => rnd() * 9), 1));
    return [g, m];
  };
  const body = many(...windows(0xffffff, NB), NB), gold = many(...windows(YELLOW, NB), NB);
  const prism = new T.BufferGeometry(); {
    const p = [-.5, 0, .5, .5, 0, .5, 0, 1, .5, .5, 0, -.5, -.5, 0, -.5, 0, 1, -.5, .5, 0, .5, .5, 0, -.5, 0, 1, -.5, .5, 0, .5, 0, 1, -.5, 0, 1, .5, -.5, 0, -.5, -.5, 0, .5, 0, 1, .5, -.5, 0, -.5, 0, 1, .5, 0, 1, -.5];
    prism.setAttribute('position', new T.Float32BufferAttribute(p, 3)); prism.computeVertexNormals(); }
  const houses = B.filter(b => !b.flat), flats = B.filter(b => b.flat);
  const roof = many(prism, new T.MeshLambertMaterial(), houses.length), cap = many(box(1, 1, 1).translate(0, .5, 0), new T.MeshLambertMaterial(), flats.length);
  const ROOFS = [NAVY, 0x3B4C74, 0x8FA2C6, 0xffffff, 0xB9C6DE].map(col), white = col(0xffffff), yellow = col(YELLOW), navy = col(NAVY), pale = col(0xE9EEF7);
  B.forEach(b => { b.paint = (b.flat ? white : ROOFS[Math.floor(rnd() * 5)]).clone(); b.tint = b.paint.clone(); });

  /* ---------- trees, landmarks ---------- */
  const leaf = 0xA9B9D8, treeMesh = many(fuse([[new T.CylinderGeometry(.06, .08, .5, 6), 0x5C6B8E, 0, .25], [ball(.42), leaf, 0, .82], [ball(.3), 0xBECBE4, .16, 1.18, .08]]), paint({flatShading: true}), trees.length);
  const riders = [];                                   /* meshes that travel with their block */
  const onTile = (t, geo, mat = paint()) => { const g = new T.Group(), m = new T.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; g.add(m); scene.add(g); riders.push({t, g}); return g; };
  onTile(tile(2, 2), fuse([[new T.CylinderGeometry(1.35, 1.35, .06, 40), 0x9DB3DB, 0, .19], [new T.CylinderGeometry(1.55, 1.55, .04, 40), 0xffffff, 0, .17], [new T.CylinderGeometry(.16, .22, .6, 12), 0xffffff, 0, .45], [new T.CylinderGeometry(.42, .2, .12, 16), 0xffffff, 0, .78]]));
  onTile(tile(3, 3), fuse([[box(4.2, 2.6, 2.1), 0xffffff, 0, 1.46, -.9], [box(1.7, 4, 1.9), 0xffffff, 0, 2.16, -.95], [box(3.9, .25, 1.9), 0xDDE5F2, 0, 2.85, -.9],
    [box(.34, 1.05, .1), YELLOW, 0, 3.3, .03], [box(1.05, .34, .1), YELLOW, 0, 3.3, .035], [box(1.5, .12, 1), NAVY, 0, .98, .6], [box(.1, .8, .1), 0x8FA2C6, -.65, .56, 1], [box(.1, .8, .1), 0x8FA2C6, .65, .56, 1],
    ...[-1.75, -1.25, 1.25, 1.75].flatMap(x => [.8, 1.5, 2.2].map(y => [box(.28, .36, .04), 0x9FB0CD, x, y, .16]))]));
  onTile(tile(2, 4), fuse([[box(1.2, 1.1, 1.5), 0xffffff, 0, .7, -1.7], [new T.ConeGeometry(.5, 1.1, 4), NAVY, 0, 2.6, -1.7, Math.PI / 4], [box(.6, 1, .6), 0xffffff, 0, 1.6, -1.7],
    ...Array.from({length: 18}, (_, k) => [box(.3, .42, .1), 0x9FB0CD, (k % 6 - 2.5) * .75, .36, .1 + Math.floor(k / 6) * .95])]));
  const fair = onTile(tile(4, 1), fuse([[box(.14, 3.3, .14), 0xffffff, -.55, 1.7, .4], [box(.14, 3.3, .14), 0xffffff, .55, 1.7, .4], [box(.14, 3.3, .14), 0xffffff, -.55, 1.7, -.4], [box(.14, 3.3, .14), 0xffffff, .55, 1.7, -.4], [box(3, .16, 1.6), 0xDDE5F2, 0, .24, 0]]));
  const wheel = new T.Group(); wheel.position.y = 3.4; fair.add(wheel);
  { const m = paint(), parts = [[new T.TorusGeometry(2.4, .06, 6, 48), 0xffffff, 0, 0, .28], [new T.TorusGeometry(2.4, .06, 6, 48), 0xffffff, 0, 0, -.28], [new T.CylinderGeometry(.16, .16, 1.1, 12).rotateX(Math.PI / 2), NAVY]];
    for (let k = 0; k < 5; k++) for (const z of [.28, -.28]) parts.push([box(4.8, .05, .05).rotateZ(k / 5 * Math.PI), 0xC3CFE4, 0, 0, z]);
    const w = new T.Mesh(fuse(parts), m); w.castShadow = true; wheel.add(w); }
  const cabins = Array.from({length: 10}, (_, k) => { const m = new T.Mesh(fuse([[box(.5, .42, .5), k % 2 ? YELLOW : NAVY, 0, -.3], [box(.54, .06, .54), 0xffffff, 0, -.06]]), paint()); m.castShadow = true; fair.add(m); return m; });

  /* ---------- cars and people: laps around the blocks ---------- */
  const lap = (hx, hz, s) => {                         /* point on a rectangle, clockwise from above */
    const P = 4 * (hx + hz); s = ((s % P) + P) % P;
    if (s < 2 * hx) return [-hx + s, -hz]; s -= 2 * hx; if (s < 2 * hz) return [hx, -hz + s]; s -= 2 * hz; if (s < 2 * hx) return [hx - s, hz]; return [-hx, hz - (s - 2 * hx)];
  };
  const travel = (o, m, s, soft) => { const a = lap(m.hx, m.hz, s - soft), b = lap(m.hx, m.hz, s + soft); o.x = m.x + (a[0] + b[0]) / 2; o.z = m.z + (a[1] + b[1]) / 2; o.a = Math.atan2(-(b[1] - a[1]), b[0] - a[0]) + (m.dir < 0 ? Math.PI : 0); };
  const wheelGeo = new T.CylinderGeometry(.13, .13, .1, 10).rotateX(Math.PI / 2);
  const carGeo = fuse([[box(1.15, .3, .56), 0xffffff, 0, .3], [box(.6, .26, .5), NAVY, -.05, .56], [box(.52, .05, .46), 0xffffff, -.05, .71], ...[[-.36, .27], [.36, .27], [-.36, -.27], [.36, -.27]].map(([x, z]) => [wheelGeo, 0x22304F, x, .14, z])]);
  const cars = Array.from({length: small ? 26 : 40}, (_, k) => {
    const a = Math.floor(rnd() * 5), b = a + 1 + Math.floor(rnd() * (5 - a)), c = Math.floor(rnd() * 5), d = c + 1 + Math.floor(rnd() * (5 - c)), dir = k % 2 ? 1 : -1, off = -.42 * dir;
    return {x: ((a + b) / 2 - 2.5) * PITCH, z: ((c + d) / 2 - 2.5) * PITCH, hx: (b - a) / 2 * PITCH + off, hz: (d - c) / 2 * PITCH + off, dir, s: rnd() * 90, v: between(1.7, 2.3)};
  });
  const carMesh = many(carGeo, paint(), cars.length); cars.forEach((_, k) => carMesh.setColorAt(k, col([0xffffff, YELLOW, 0x8FA2C6, 0xffffff, 0x3B4C74][k % 5])));
  const walkers = Array.from({length: small ? 60 : 120}, (_, k) => { const t = tiles[Math.floor(rnd() * 25)], h = between(2.72, 2.95); return {x: t.x, z: t.z, hx: h, hz: h, dir: k % 2 ? 1 : -1, s: rnd() * 30, v: between(.45, .8)}; });
  const manMesh = many(fuse([[new T.CapsuleGeometry(.085, .2, 3, 8), 0xffffff, 0, .2], [ball(.085, 2), 0xF1D9BF, 0, .46]]), paint(), walkers.length); walkers.forEach((_, k) => manMesh.setColorAt(k, col([NAVY, 0x3B4C74, YELLOW, 0x8FA2C6][k % 4])));

  /* ---------- clouds, rain ---------- */
  const puff = new T.MeshLambertMaterial({color: 0xffffff}), clouds = Array.from({length: 7}, (_, k) => {
    const parts = Array.from({length: 6}, (_, q) => [ball(between(.8, 1.5) * (q === 2 || q === 3 ? 1.25 : 1), 3), 0xffffff, (q - 2.5) * 1.15, between(0, .5), between(-.5, .5)]);
    const m = add(fuse(parts), puff); m.receiveShadow = false; m.userData = {x: between(-26, 26), z: between(-17, 11), y: between(10.5, 13), v: between(.35, .7), k}; return m;
  });
  const drops = small ? 500 : 1100, rainU = {time: {value: 0}, fade: {value: 0}};
  { const p = [], e = []; for (let k = 0; k < drops; k++) { const x = between(-24, 24), y = rnd() * 20, z = between(-24, 24); p.push(x, y, z, x, y, z); e.push(0, 1); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('end', new T.Float32BufferAttribute(e, 1));
    const rain = new T.LineSegments(g, new T.ShaderMaterial({transparent: true, depthWrite: false, uniforms: rainU,
      vertexShader: 'attribute float end; uniform float time; void main(){ vec3 p = position; p.y = mod(p.y - time * 26., 20.) + end * .8; p.x += end * .12; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }',
      fragmentShader: 'uniform float fade; void main(){ gl_FragColor = vec4(.8, .87, 1., .5 * fade); }'})); rain.frustumCulled = false; scene.add(rain); rainU.mesh = rain; }

  /* ---------- the lights ---------- */
  const N = 260, lightMat = new T.MeshLambertMaterial({color: 0xffffff, emissive: 0xffffff, emissiveIntensity: .0});
  const lights = many(new T.SphereGeometry(1, 20, 14), lightMat, N), stems = many(new T.CylinderGeometry(.035, .035, 1, 6).translate(0, .5, 0), new T.MeshLambertMaterial({color: 0x8FA2C6}), N, false);
  const slots = (heights, dx, dy, y) => { const out = []; heights.forEach((n, k) => { for (let r = 0; r < n; r++) out.push([(k - (heights.length - 1) / 2) * dx, y + r * dy, k, r]); }); return out; };
  /* bell curve: 25 columns that add up to N */
  const SD = 4.3, bellH = Array.from({length: 25}, (_, k) => Math.round(N * Math.exp(-((k - 12) ** 2) / (2 * SD * SD)) / (SD * Math.sqrt(TAU))));
  while (bellH.reduce((a, b) => a + b) > N) bellH[12]--; for (let k = 0; bellH.reduce((a, b) => a + b) < N; k = (k + 1) % 4) bellH[[11, 13, 10, 14][k]]++;
  const BASE = 8.6, bell = slots(bellH, 1.22, .56, BASE);
  /* survival curve: share still alive at ages 40, 42, ... (Gompertz) */
  const survive = a => Math.exp(-.0006 / .092 * (Math.exp(.092 * (a - 40)) - 1)), ages = m => Array.from({length: 31}, (_, k) => Math.round(m * survive(40 + k * 2)));
  let tall = 14; while (ages(tall).reduce((a, b) => a + b) > N) tall -= .1;      /* tallest columns that N lights can fill */
  const alive = slots(ages(tall), .98, .78, BASE);
  const order = Array.from({length: N}, (_, i) => i).sort(() => rnd() - .5);
  const L = Array.from({length: N}, (_, i) => {
    const b = B[i % NB], s = bell[order[i]], street = rnd() < .35;
    const ox = street ? (Math.floor(rnd() * 6) - 2.5) * PITCH + .4 : xs[i % NB], oz = street ? between(-19, 19) : b.t.z + b.z;
    const jumps = []; { let st = 0, t = 1.2 + rnd(); while (st < 2 && t < 26) { t += -Math.log(1 - rnd()) * (st ? 5 : 7); const d = rnd(); st = st ? (d < .5 ? 0 : 2) : (d < .78 ? 1 : 2); jumps.push([t, st]); } }
    return {b, ox, oy: street ? .5 : b.h + (b.flat ? .4 : .7), oz, cx: between(-17, 17), cy: between(9, 20), cz: between(-12, 9), slot: s, late: rnd(), ph: rnd(),
      claim: Math.min(11, .9 * ((1 - rnd()) ** (-1 / 1.35) - .65)), jumps, x: ox, y: 0, z: oz, r: 0, tint: yellow.clone(), dot: rnd()};
  });
  L.slice().sort((a, b) => a.slot[0] - b.slot[0]);
  /* outline over the bell */
  const arc = new T.CatmullRomCurve3(Array.from({length: 60}, (_, q) => { const k = q / 59 * 30 - 3; return new T.Vector3((k - 12) * 1.22, BASE + .6 + .56 * N * Math.exp(-((k - 12) ** 2) / (2 * SD * SD)) / (SD * Math.sqrt(TAU)), 0); }));
  const outline = add(new T.TubeGeometry(arc, 220, .13, 8), new T.MeshLambertMaterial({color: NAVY})), outlineN = outline.geometry.index.count;
  /* regression sheet: the least-squares line through building heights, stretched across town */
  const mu = B.reduce((a, b) => a + b.u, 0) / NB, mh = B.reduce((a, b) => a + b.fit, 0) / NB, slope = B.reduce((a, b) => a + (b.u - mu) * (b.fit - mh), 0) / B.reduce((a, b) => a + (b.u - mu) ** 2, 0), predict = u => mh + slope * (u - mu);
  const sheetMat = new T.MeshLambertMaterial({color: YELLOW, transparent: true, opacity: 0, side: T.DoubleSide, depthWrite: false});
  const sheet = add(new T.PlaneGeometry(x1 - x0 + 3, EDGE * 2 - 2).rotateX(-Math.PI / 2), sheetMat, false);
  { const p = sheet.geometry.attributes.position; for (let k = 0; k < p.count; k++) p.setY(k, .16 + predict((p.getX(k) + (x0 + x1) / 2 - x0) / (x1 - x0))); p.needsUpdate = true; sheet.geometry.computeVertexNormals(); sheet.position.x = (x0 + x1) / 2; }

  /* ---------- New Year fireworks, only while the offer is on ---------- */
  const BURSTS = small ? 3 : 4, SPARKS = 46, fire = many(new T.SphereGeometry(1, 8, 6), new T.MeshBasicMaterial({color: 0xffffff}), BURSTS * SPARKS, false);
  const spark = Array.from({length: SPARKS}, (_, k) => { const y = 1 - 2 * (k + .5) / SPARKS, r = Math.sqrt(1 - y * y), a = k * 2.39996; return [Math.cos(a) * r, y, Math.sin(a) * r]; });
  for (let i = 0; i < BURSTS * SPARKS; i++) fire.setColorAt(i, col(i % SPARKS % 4 ? 0xFFC02E : NAVY));
  function fireworks() {
    const on = mode === 'FORM' ? (sent ? 1 : 0) : Date.now() < (window.promoEnds || 0) ? (mode === 'FAM' ? 1 : mode === 'P' ? 1 - smooth(.2, .3, p) : 0) : 0; fire.visible = on > 0; if (!on) return;
    for (let b = 0; b < BURSTS; b++) {
      const q = clock / 3.6 + b / BURSTS, turn = Math.floor(q), f = q - turn, R = n => { const v = Math.sin((turn * 7.3 + b * 3.1 + n) * 127.1) * 43758.5; return v - Math.floor(v); };
      const night = mode !== 'P', X = night ? mix(-14, 18, R(1)) : mix(1, 13, R(1)), Y = night ? mix(22, 25, R(2)) : mix(5.2, 6.8, R(2)), Z = night ? -6 : mix(3, 10, R(3)), big = night ? 1.5 : .62, up = clamp(f / .28), out = clamp((f - .28) / .72);
      for (let k = 0; k < SPARKS; k++) {
        const d = spark[k], w = out ? (1 - (1 - out) ** 3) * mix(2.4, 3.4, R(4)) * (night ? 1.1 : .5) : 0, size = big * (out ? .13 * (1 - out ** 2) : k < 3 ? .11 : 0) * on;
        put(fire, b * SPARKS + k, X + d[0] * w, out ? Y + d[1] * w - out * out * (night ? 1.6 : .7) : mix(1, Y, 1 - (1 - up) ** 2) - k * .35, Z + d[2] * w, 0, Math.max(size, .0001));
      }
    }
    fire.instanceMatrix.needsUpdate = true;
  }

  /* ---------- small labels that follow something in the town ---------- */
  const tags = Array.from({length: 3}, () => $('tags').appendChild(document.createElement('span')));
  const NEWS = ['Car bump', 'Burst pipe', 'Broken arm', 'Kitchen fire', 'Stolen bike', 'Cracked windscreen', 'Slipped on ice', 'Fallen tree', 'Lost suitcase'];
  const front = L.map((l, i) => i).filter(i => L[i].oz > 4 && L[i].ox > -9 && L[i].ox < 15);

  /* ---------- cameras: position, look-at ---------- */
  const V = (x, y, z) => new T.Vector3(x, y, z);
  const PATH = [[0, V(15, 7.5, 27), V(3, 1.6, 9)], [.2, V(7, 3.4, 25.5), V(1, 2.6, 8)], [.45, V(-13, 17, 31), V(0, 5, 1)], [.78, V(-1.6, 21, 58), V(-1.6, 10.6, 0)], [1, V(-1.6, 20, 57), V(-1.6, 10.6, 0)]];
  const SHOT = {P: PATH[4].slice(1), FM: [V(-18, 15, 51), V(-1.5, 6, 0)], FAM: [V(-2.4, 17, 58), V(-2.4, 9.8, 0)], ASTAM: [V(9, 13, 54), V(-2, 8, 0)], ALTAM: [V(-5, 28, 44), V(-1.5, 2.5, 6)], SRM: [V(-14, 13, 53), V(-1.5, 5, 0)], PA: [V(-18, 40, 49), V(-1.5, 1, 0)], FORM: [V(-7, 18.6, 59), V(0, 11.4, 0)]};
  const eye = PATH[0][1].clone(), look = PATH[0][2].clone(), wantE = V(0, 0, 0), wantL = V(0, 0, 0), tmp = V(0, 0, 0);

  /* ---------- state ---------- */
  let clock = 0, scroll = 0, p = 0, mode = 'P', since = 0, W = 0, H = 0, mx = 0, my = 0, sx = 0, sy = 0, dark = 0, flash = 0, nextFlash = 2;
  let away = false, sent = false, filled = .12, fill = 0;      /* away: the town is behind the form */
  const o = new T.Object3D(), shade = col(0xffffff), DAY = [col(0xffffff), col(0xdbe4f4), 2.15, col(0xfffaf2), 2.35], DUSK = [col(0x5E78B8), col(0x1B2A4E), 1.5, col(0x9DB6FF), .75];
  const put = (m, i, x, y, z, a, sx, sy = sx, sz = sx) => { o.position.set(x, y, z); o.rotation.y = a; o.scale.set(sx, sy, sz); o.updateMatrix(); m.setMatrixAt(i, o.matrix); };

  function step(dt) {
    clock += dt; since += dt;
    p += (scroll - p) * (1 - Math.exp(-dt * 7));
    const wantMode = away ? 'FORM' : p > .76 ? exam || 'P' : 'P';
    if (wantMode !== mode) { mode = wantMode; since = 0; if (!away) film.classList.toggle('night', mode === 'FAM' || mode === 'ASTAM'); }
    const k = 1 - Math.exp(-dt * 3), kq = 1 - Math.exp(-dt * 6), is = m => mode === m, story = is('P');

    /* light */
    fill += ((sent ? 1 : filled) - fill) * (1 - Math.exp(-dt * 1.6));
    dark += ((is('FAM') || is('FORM') ? 1 : is('ASTAM') ? .8 : 0) - dark) * k; night.value = dark;
    if (is('ASTAM') && since > nextFlash) { flash = 1; nextFlash = since + 4.5 + (clock * 7 % 3); } if (!is('ASTAM')) nextFlash = 2; flash *= Math.exp(-dt * 3.2);
    sky.color.lerpColors(DAY[0], DUSK[0], dark); sky.groundColor.lerpColors(DAY[1], DUSK[1], dark); sky.intensity = mix(DAY[2], DUSK[2], dark) + flash * .8;
    sun.color.lerpColors(DAY[3], DUSK[3], dark); sun.intensity = mix(DAY[4], DUSK[4], dark) + flash * .8;
    table.material.opacity = mix(.13, .4, dark);
    const age = clamp((since - 1.8) / 11) * 60 + 40, cycleFAM = since > 18; if (is('FAM') && cycleFAM) since = 1.2;
    lit.value += ((is('FAM') ? (since < 1.8 ? 1 : survive(age)) : is('ASTAM') ? .45 : is('FORM') ? .05 + fill * .75 : .1) - lit.value) * kq;

    /* blocks: PA splits the town in two, then each half in two */
    const cut1 = is('PA') ? smooth(.8, 2.2, since) : 0, cut2 = is('PA') ? smooth(3, 4.4, since) : 0;
    tiles.forEach((t, n) => {
      const left = t.i < 3, near = left ? t.j >= 2 : t.j >= 3, g = left ? (near ? 1 : 0) : (near ? 3 : 2);
      const X = (left ? -2.1 : 2.1) * cut1, Z = (near ? 1.9 : -1.9) * cut2, Y = (cut1 * (left ? .5 : 1.1) + cut2 * (g === 0 || g === 3 ? 1.5 : 0));
      t.ox += (X - t.ox) * kq; t.oy += (Y - t.oy) * kq; t.oz += (Z - t.oz) * kq;
      put(tileMesh, n, t.x + t.ox, t.oy, t.z + t.oz, 0, 1); shade.copy(t.i === 2 && t.j === 2 || t.i === 2 && t.j === 4 ? pale : white); tileMesh.setColorAt(n, shade);
    });
    tileMesh.instanceMatrix.needsUpdate = tileMesh.instanceColor.needsUpdate = true;

    /* buildings */
    if (is('FM') && since > 17) since = 0;
    let nr = 0, nf = 0;
    const year = is('FM') ? clamp((since - 1) / 10) * 10 : 0;
    B.forEach((b, i) => {
      const t = b.t, x = t.x + b.x + t.ox, z = t.z + b.z + t.oz, y = .16 + t.oy;
      const h = is('SRM') ? b.fit : is('FM') ? 1.24 : b.h;
      const g = is('FM') ? Math.floor(Math.min(b.grow, 2 * (1.25 ** Math.min(year, b.u * 10) - 1)) + .01) * .62 : 0;
      b.now += (h - b.now) * k; b.gold += (g - b.gold) * (1 - Math.exp(-dt * 9)); b.top = y + b.now + b.gold;
      put(body, i, x, y, z, 0, b.w, b.now, b.d); put(gold, i, x, y + b.now, z, 0, b.gold > .02 ? b.w * 1.001 : 0, Math.max(b.gold, .001), b.gold > .02 ? b.d * 1.001 : 0);
      shade.copy(is('PA') ? (b.cls ? yellow : navy) : b.paint); b.tint.lerp(shade, kq);
      if (b.flat) { put(cap, nf, x, b.top, z, 0, b.w * .55, .32, b.d * .5); cap.setColorAt(nf++, b.tint); }
      else { put(roof, nr, x, b.top, z, 0, b.w * 1.16, .62, b.d * 1.12); roof.setColorAt(nr++, b.tint); }
      if (is('PA') || b.wall) { b.wall = is('PA'); shade.copy(is('PA') && b.cls ? yellow : white); body.setColorAt(i, shade); body.instanceColor.needsUpdate = true; }
    });
    for (const m of [body, gold, cap, roof]) m.instanceMatrix.needsUpdate = true; cap.instanceColor.needsUpdate = roof.instanceColor.needsUpdate = true;
    trees.forEach((t, i) => put(treeMesh, i, t.t.x + t.x + t.t.ox, .14 + t.t.oy, t.t.z + t.z + t.t.oz, t.r + Math.sin(clock * 1.3 + t.r) * .06 * (1 + dark * 4), t.s)); treeMesh.instanceMatrix.needsUpdate = true;
    riders.forEach(r => r.g.position.set(r.t.x + r.t.ox, r.t.oy, r.t.z + r.t.oz));
    wheel.rotation.z = clock * .22; cabins.forEach((c, i) => { const a = i / 10 * TAU + clock * .22; c.position.set(Math.cos(a) * 2.4, 3.4 + Math.sin(a) * 2.4, 0); });

    /* traffic */
    const go = is('PA') ? 0 : 1; carMesh.userData.s = mix(carMesh.userData.s ?? 1, go, kq); const cs = carMesh.userData.s;
    cars.forEach((c, i) => {
      /* slow down for the car in front */
      let free = 1; const hx = Math.cos(c.a || 0), hz = -Math.sin(c.a || 0);
      for (const d of cars) if (d !== c && c.px !== undefined && d.px !== undefined) { const dx = d.px - c.px, dz = d.pz - c.pz, ahead = dx * hx + dz * hz; if (ahead > 0 && ahead < 1.9 && Math.abs(dx * hz - dz * hx) < .5 && Math.cos(d.a - c.a) > .5) free = Math.min(free, clamp((ahead - 1.35) / .5)); }
      c.go = mix(c.go ?? 1, free, 1 - Math.exp(-dt * 8)); c.s += c.v * c.go * dt * c.dir; travel(o.userData, c, c.s, .55); c.px = o.userData.x; c.pz = o.userData.z; c.a = o.userData.a; put(carMesh, i, o.userData.x, .02, o.userData.z, o.userData.a, cs); });
    walkers.forEach((c, i) => { c.s += c.v * dt * c.dir; travel(o.userData, c, c.s, .12); put(manMesh, i, o.userData.x, .16 + Math.abs(Math.sin(c.s * 9)) * .045, o.userData.z, o.userData.a, cs * 1.15); });
    carMesh.instanceMatrix.needsUpdate = manMesh.instanceMatrix.needsUpdate = true;

    /* weather */
    const storm = is('ASTAM') ? 1 : 0, clear = 1 - smooth(.42, .62, p);
    puff.color.lerp(shade.set(storm ? 0x44557F : 0xffffff), k); rainU.fade.value += (storm - rainU.fade.value) * k; rainU.time.value = clock; rainU.mesh.visible = rainU.fade.value > .02;
    clouds.forEach((c, i) => { const u = c.userData; u.x += u.v * dt; if (u.x > 30) u.x = -30; const s = Math.max(storm * 1.9, clear * smooth(30, 23, Math.abs(u.x))); u.s = mix(u.s ?? s, s, k); u.h = mix(u.h ?? u.y, storm ? 19 + i % 3 : u.y, k); c.visible = u.s > .01; c.scale.setScalar(Math.max(.001, u.s)); c.position.set(u.x, u.h, storm ? u.z * .5 : u.z); });

    /* lights */
    if (is('ALTAM') && since > 26) since = 0;
    const gather = smooth(.2, .42, p), HOME = [tile(1, 3), tile(3, 3), tile(2, 4)];
    L.forEach((l, i) => {
      let x, y, z, r, s = 0, speed = 5, tone = yellow;
      if (story) {
        /* street level: some pop up and fade; then all rise, drift and settle */
        const f = (clock / 7 + l.ph) % 1, few = i < 70 ? 1 : 0, pop = few * smooth(0, .1, f) * (1 - smooth(.72, 1, f)), settle = smooth(.46 + l.late * .16, .6 + l.late * .16, p), wob = 1 - settle;
        x = mix(mix(l.ox, l.cx, gather), l.slot[0], settle) + Math.sin(clock * .7 + l.ph * 9) * .5 * gather * wob;
        z = mix(mix(l.oz, l.cz, gather), 0, settle) + Math.cos(clock * .6 + l.ph * 7) * .5 * gather * wob;
        y = mix(mix(l.oy + .3 + f * 3.4, l.cy, gather), l.slot[1], settle) + Math.sin(clock + l.ph * 11) * .3 * gather * wob;
        r = mix(mix(.2 * pop, .3, smooth(.18 + l.late * .1, .26 + l.late * .1, p)), .36, settle); speed = since < 2 ? 3.5 : 14;
        if (f < .03 && gather === 0) { l.x = l.ox; l.y = l.oy; l.z = l.oz; }
      } else if (is('FAM')) {
        const a = alive[i]; x = a ? a[0] : l.ox; z = 0; const on = a && 40 + a[2] * 2 <= age && since > 1.8; y = on ? a[1] : l.oy; if (!on) { x = l.ox; z = l.oz; } r = on ? .36 : .001; speed = 3.2;
      } else if (is('FORM')) {
        /* the bell curve fills from the bottom up as the form is filled in */
        const on = (l.slot[3] + .5) / bellH[l.slot[2]] < fill; x = on ? l.slot[0] : l.ox; y = on ? l.slot[1] : l.oy; z = on ? 0 : l.oz; r = on ? .36 : .001; speed = 1.6 + l.late * 1.6;
      } else if (is('ASTAM')) {
        const f = ((since - 1.4 - l.ph * 2.4) / 9), n = f < 0 ? 0 : smooth(0, .09, f % 1) * (1 - smooth(.93, 1, f % 1)), c = L[(i + 37 * Math.floor(Math.max(0, f))) % N].claim;
        const b = l.b; x = b.t.x + b.x + (i >= NB ? .5 : 0); z = b.t.z + b.z + (i >= NB ? .4 : 0); y = b.top + .4 + c * n; r = (.16 + .2 * Math.sqrt(c)) * n; s = n > .02 ? 1 : 0; speed = 9;
      } else if (is('ALTAM')) {
        let st = 0, at = -9, was = 0; for (const j of l.jumps) if (j[0] <= since) { was = st; st = j[1]; at = j[0]; }
        const u = smooth(0, 1.3, since - at), d = 3.5 * Math.sqrt((i + .5) / N), a = i * 2.39996, q = HOME[st], w = HOME[was];
        x = mix(w.x, q.x, u) + Math.cos(a) * d; z = mix(w.z, q.z, u) + Math.sin(a) * d; y = 4.6 + Math.sin(u * Math.PI) * 4 * (at > 0 ? 1 : 0) - (st === 2 ? 1.6 * u : 0) + Math.sin(clock * 1.4 + l.ph * 9) * .08; r = .25; speed = 6; tone = st === 0 ? navy : st === 1 ? yellow : white;
      } else if (is('SRM')) { const on = i < NB; x = xs[i % NB]; z = l.b.t.z + l.b.z; y = l.b.top + (l.b.flat ? .55 : .85); r = on ? .3 : 0; tone = navy; speed = 4; }
      else { x = l.x; y = l.y + 1.5; z = l.z; r = 0; speed = 3; }
      const q = 1 - Math.exp(-dt * speed); l.x += (x - l.x) * q; l.y += (y - l.y) * q; l.z += (z - l.z) * q; l.r += (r - l.r) * q; l.tint.lerp(tone, q);
      put(lights, i, l.x, l.y, l.z, 0, Math.max(l.r, .0001)); lights.setColorAt(i, l.tint);
      const foot = l.b.top; put(stems, i, l.x, foot, l.z, 0, s && l.r > .03 ? 1 : 0, Math.max(.001, l.y - foot), s && l.r > .03 ? 1 : 0);
    });
    lights.instanceMatrix.needsUpdate = lights.instanceColor.needsUpdate = stems.instanceMatrix.needsUpdate = true;
    lightMat.emissive.copy(yellow); lightMat.emissiveIntensity = is('ALTAM') || is('SRM') ? 0 : mix(.12, is('FORM') ? .9 : .55, dark);

    const drawn = story ? smooth(.8, .97, p) * (since < 1 ? 0 : smooth(1, 2.6, since + (p < .97 ? 9 : 0))) : is('FORM') ? smooth(.9, 1, fill) : 0;
    outline.material.color.copy(is('FORM') ? white : navy); outline.visible = drawn > 0; outline.geometry.setDrawRange(0, Math.floor(outlineN * drawn / 48) * 48);
    sheetMat.opacity += ((is('SRM') ? .62 * smooth(1.2, 2.4, since) : 0) - sheetMat.opacity) * kq; sheet.visible = sheetMat.opacity > .01;

    /* camera */
    let a = PATH[0], b = PATH[1]; for (let n = 0; n < PATH.length - 1; n++) if (p >= PATH[n][0]) { a = PATH[n]; b = PATH[n + 1]; }
    const u = smooth(a[0], b[0], p); wantE.lerpVectors(a[1], b[1], u); wantL.lerpVectors(a[2], b[2], u);
    if (!story) { wantE.copy(SHOT[mode][0]); wantL.copy(SHOT[mode][1]); }
    const ck = story && since > 2.5 ? 1 : 1 - Math.exp(-dt * 2.2); eye.lerp(wantE, ck); look.lerp(wantL, ck);
    sx += (mx - sx) * kq; sy += (my - sy) * kq;
    tmp.copy(eye).sub(look); const far = away ? (phone.matches ? 1.04 * H / W : Math.max(1.3, 2.3 * H / W)) : Math.max(1, phone.matches ? .95 * H / W : 1.65 * H / W);
    tmp.multiplyScalar(mix(1, far, smooth(.1, .5, p))); tmp.applyAxisAngle(o.up, -sx * .16 + Math.sin(clock * .12) * .05); tmp.y += sy * 1.6;
    camera.position.copy(look).add(tmp); camera.lookAt(look); aim();
    label(); fireworks();
  }

  /* ---------- labels ---------- */
  function pin(el, x, y, z, text, show) {
    if (el.textContent !== text) el.textContent = text;
    tmp.set(x, y, z).project(camera); const px = (tmp.x + 1) / 2 * W, py = (1 - tmp.y) / 2 * H;
    const clear = phone.matches ? py > H * .42 : px > W * .5;
    el.style.opacity = show && clear && px < W - 60 && py > 24 && py < H - 80 ? 1 : 0; el.style.transform = `translate(${px.toFixed(1)}px,${py.toFixed(1)}px) translate(-50%,-140%)`;
  }
  function label() {
    if (mode === 'ALTAM') { [['Home', tile(1, 3)], ['Hospital', tile(3, 3)], ['Cemetery', tile(2, 4)]].forEach(([s, t], i) => pin(tags[i], t.x, i === 2 ? 4.2 : 6, t.z, s, since > 1.2)); return; }
    tags.forEach((el, n) => {
      const T0 = 5.4, q = clock / T0 + n / 3, turn = Math.floor(q), f = q - turn, l = L[front[(turn * 3 + n) * 7 % front.length]];
      pin(el, l.ox, l.oy + .5 + f * .8, l.oz, NEWS[(turn * 3 + n) % NEWS.length], p < .3 && f > .1 && f < .82);
    });
  }

  /* ---------- size, scroll, loop ---------- */
  let ratio = Math.min(devicePixelRatio || 1, small ? 1.6 : 2);
  function size() {
    W = canvas.clientWidth; H = canvas.clientHeight; if (!W || !H) return;
    renderer.setPixelRatio(ratio); renderer.setSize(W, H, false); camera.aspect = W / H;
    aim();
  }
  /* leave room for the words: left on wide screens, top on phones */
  function aim() {
    if (away) camera.setViewOffset(W, H, phone.matches ? 0 : -W * .27, 0, W, H); else if (phone.matches) camera.setViewOffset(W, H, 0, film.classList.contains('flat') ? 0 : -H * mix(.2, .29, smooth(.6, .8, p)), W, H); else camera.setViewOffset(W, H, -W * .2, 0, W, H);
  }
  const beats = [...document.querySelectorAll('.beat')];
  function read() {
    const bar = document.querySelector('.bar').offsetHeight, r = run.getBoundingClientRect(), room = r.height - innerHeight + bar;
    scroll = film.classList.contains('flat') ? 1 : clamp(-(r.top - bar) / Math.max(1, room));
    beats.forEach(b => b.classList.toggle('on', scroll >= +b.dataset.from && scroll < +b.dataset.to));
  }
  let last = 0, raf = 0, seen = true, paused = false, slow = 0, tick = 0;
  function draw() { renderer.render(scene, camera); }
  function frame(ms) {
    raf = 0; const real = (ms - last) / 1000 || 0; last = ms;
    /* if this device struggles (under about 23 frames a second), draw fewer pixels, then refresh shadows less often */
    if (real > .043 && real < .3) { if (++slow > 50) { slow = 0; if (ratio > 1) { ratio = Math.max(1, ratio * .7); size(); } else renderer.shadowMap.autoUpdate = false; } } else if (slow) slow -= .5;
    if (!renderer.shadowMap.autoUpdate) renderer.shadowMap.needsUpdate = ++tick % 3 === 0;
    step(Math.min(.05, real)); draw(); wake();
  }
  function wake() { if (!raf && seen && !paused && !still) raf = requestAnimationFrame(frame); }
  function settle(sec = 12) { p = scroll; for (let k = 0; k < sec * 20; k++) step(.05); draw(); }

  const choose = v => { if (!CAPTION[v] && v !== '') return; exam = v; since = mode === v ? 0 : since; describe(); if ((still || paused) && !away) settle(); };
  picks.forEach(q => q.addEventListener('change', () => choose(q.value)));
  $('exam').addEventListener('change', e => choose(e.target.value));
  addEventListener('scroll', () => { read(); wake(); }, {passive: true});
  $('hold').addEventListener('click', e => { paused = !paused; e.target.textContent = paused ? 'Play' : 'Pause'; last = performance.now(); wake(); });
  film.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { mx = e.clientX / innerWidth * 2 - 1; my = e.clientY / innerHeight * 2 - 1; } });
  const fit = new ResizeObserver(() => { size(); read(); if (still) settle(); else draw(); }); fit.observe(canvas);
  const view = new IntersectionObserver(([e]) => { seen = e.isIntersecting; last = performance.now(); wake(); }); view.observe(canvas);
  if (innerHeight < 480 && !phone.matches) film.classList.add('flat');

  /* ---------- the form at the end: the same canvas moves there and back ---------- */
  const ask = $('form'), dusk = $('dusk'), form = $('request'), home = canvas.parentNode, spot = canvas.nextSibling;
  function count() {
    const e = form.elements; filled = .12 + (e.name.value.trim() ? .26 : 0) + (e.email.value && e.email.validity.valid ? .26 : 0) + (e.exam.value ? .26 : 0) + (e.exam_month.value.trim() ? .05 : 0) + (e.message.value.trim() ? .05 : 0);
    if ((still || paused) && away) settle();
  }
  function place(there) {
    if (there === away) return; away = there; count();
    if (away) dusk.prepend(canvas); else home.insertBefore(canvas, spot);
    dark = away ? 1 : 0; fill = 0; mode = ''; if (!away) film.classList.remove('night');
    size(); read(); p = scroll; const [a, b] = away ? SHOT.FORM : SHOT.P; eye.copy(a); look.copy(b);
    if (still || paused) settle(); else { step(.016); draw(); }
    last = performance.now(); wake();
  }
  ask.classList.add('town'); 
  form.addEventListener('input', count); form.addEventListener('change', count);
  addEventListener('sent', () => { sent = true; if ((still || paused) && away) settle(); });
  ask.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { mx = e.clientX / innerWidth * 2 - 1; my = e.clientY / innerHeight * 2 - 1; } });
  new IntersectionObserver(([e]) => place(e.isIntersecting && run.getBoundingClientRect().bottom < 0), {rootMargin: '200px 0px'}).observe(ask);
  size(); read(); p = scroll; if (still) settle(); else { step(.016); draw(); } canvas.classList.add('on'); wake();

  /* used to check single frames without playing the film */
  window.town = {place, stop() { paused = true; cancelAnimationFrame(raf); raf = 0; }, at(s, e, sec) { scroll = s; if (e !== undefined) choose2(e); p = s; for (let k = 0; k < sec * 20; k++) step(.05); draw(); }};
  function choose2(e) { exam = e; describe(); }
}
