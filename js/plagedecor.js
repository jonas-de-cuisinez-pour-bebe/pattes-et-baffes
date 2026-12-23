// La plage aux trois mondes, d'après trois dessins : la grande plage et son marchand de glaces, la petite île au feu de
// camp, la mer au gros poisson rouge. Les règles sont dans plage.js ; ici on ne fait que dessiner. Chaque scène fixe tient
// en deux maillages, et une seule est affichée à la fois. Pendant le voyage, c'est le monde qui descend sous la plateforme.

import * as THREE from '../vendor/three.module.min.js';
import { merge, makeMotes, paintMat, cloudGeo } from './details.js';
import { BLOB, limb, bark } from './foret.js';
import { frond } from './jungledecor.js';
import { FLY, UP, SCENE, BUBBLES, LOW, CLOUDS, CLOUD_IN, CLOUD_OUT, BED } from './plage.js';

const REDUCED = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const rng = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const BOX = new THREE.BoxGeometry(1, 1, 1);
const ROCK = new THREE.IcosahedronGeometry(1, 0);
const BALL = new THREE.SphereGeometry(1, 16, 12);
const CONE5 = new THREE.ConeGeometry(1, 1, 5);
const CONE12 = new THREE.ConeGeometry(1, 1, 12);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 16);
const TORUS = new THREE.TorusGeometry(1, 0.14, 8, 20);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const flat = (v, k) => (REDUCED ? 0 : Math.sin(v) * k);
const SEA = -0.1;
const GREENS = [['#2a7a3a', '#3f9a44', '#72bb40', '#b9e060'], ['#3a8a34', '#58a838', '#8cc63e', '#d3ea6c']];

// Contour d'une île : boîte arrondie [x, z, demi-largeur, demi-profondeur]
const COAST = [[-9.4, 40, -14, 3.2], [-4.9, 4.9, -4.6, 3.0], [-15, -8.4, -6.5, 3.2], [8.4, 15, -6.5, 3.2]];
const ISLES = [[0], [1], [2, 3]];
const boxOf = ([L, R, B, F]) => [(L + R) / 2, (B + F) / 2, (R - L) / 2, (F - B) / 2];
function sdf([cx, cz, hx, hz], x, z) {
  const r = 2.2;
  const qx = Math.abs(x - cx) - hx + r;
  const qz = Math.abs(z - cz) - hz + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - r;
}
const SANDS = ['#f0d08a', '#f4d998', '#f8e2a8', '#ecc97f'];

// Le sable : plat là où l'on marche, il glisse sous l'eau sur les bords et fait des dunes derrière
function sand(c) {
  const b = boxOf(c);
  const [cx, cz, hx, hz] = b;
  const w = Math.min(2 * hx + 9, 52);
  const x0 = cx - hx - 4.5 + w / 2;
  const d = 2 * hz + 9;
  const g = new THREE.PlaneGeometry(w, d, Math.round(w / 0.55), Math.round(d / 0.55));
  g.rotateX(-Math.PI / 2);
  g.translate(x0, 0, cz);
  const P = g.attributes.position;
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i);
    const z = P.getZ(i);
    const s = sdf(b, x, z);
    const dune = smooth(-3.2, -6, z) * smooth(0.5, -3, s) * (0.55 + 0.45 * Math.sin(x * 0.55 + z * 0.3)) * 1.2;
    const j = z < -2.4 || z > 1.8 ? 0.05 * Math.sin(x * 2.1 + z * 3.3) : 0;
    P.setY(i, -0.02 + dune + j - 0.17 * Math.pow(Math.max(0, s + 0.5), 1.35));
  }
  g.computeVertexNormals();
  return [g, (x, y, z) => (y < -0.16 ? '#cda463' : y < -0.05 ? '#ddb873' : SANDS[Math.abs(Math.floor(Math.sin(x * 3.1 + z * 1.7) * 2 + Math.sin(x * 0.9 - z * 5.2) * 1.6 + 8)) & 3]), [0, 0, 0], 1];
}

function makeTree(parts, leafy, S, R, k) {
  const { x, h } = S.tree;
  const z = -1.75;
  const wide = k ? 0.62 : 0.8;
  const pts = [];
  const lean = (t) => x + (k ? 0.35 * (1 - t) * (1 - t) * -1 : 0.12 * Math.sin(t * 7));
  const rad = (t) => wide * (0.42 + 0.35 * (1 - t) + 0.95 * Math.exp(-t * 6));
  for (let i = 0; i <= 14; i++) pts.push([lean(i / 14), -0.3 + (h + 0.3) * (i / 14), z, rad(i / 14)]);
  parts.push([limb(pts, 12), bark, undefined, 1, [0, 0, 0], true]);
  for (let y = 0.8; y < h - 0.3; y += 0.55) parts.push([CYL, '#5f3d27', [lean(y / h), y, z], [rad(y / h) + 0.04, 0.07, rad(y / h) + 0.04]]);
  for (let i = 0; i < 6; i++) {
    const a = (i / 5) * Math.PI;
    parts.push([limb([[x + Math.cos(a) * wide * 0.9, 0.8, z + Math.sin(a) * 0.5, 0.24], [x + Math.cos(a) * wide * 1.7, 0.15, z + Math.sin(a) * 0.8, 0.17], [x + Math.cos(a) * wide * 2.4, -0.1, z + Math.sin(a) * 1.1, 0.08]], 6), bark, undefined, 1, [0, 0, 0], true]);
  }
  const FR = [frond(1, 0.6, 0.2), frond(1, 1, 0.2), frond(1, 0.3, 0.22)];
  const leaf = (px, py, pz, len, dir, kind, tone, tilt = 0) => {
    const G = GREENS[tone];
    leafy.push([FR[kind], (a, b, c) => G[clamp(Math.floor((0.25 + a * 0.55 + Math.abs(c) * 1.2 + 0.12 * Math.sin(a * 60)) * 4), 0, 3)], [px, py, pz], len, [tilt, dir, 0], true]);
  };
  const n = k ? 11 : 13;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + 0.2;
    leaf(lean(1), h - 0.05 * (i % 3), z, (k ? 2.1 : 3.7) * (0.82 + R() * 0.3) * (Math.sin(a) < -0.4 ? 0.72 : 1), a, i % 3, i % 4 ? 0 : 1);
  }
  for (let i = 0; i < 4; i++) parts.push([BALL, i % 2 ? '#7a4c2c' : '#5e3820', [lean(1) + (i - 1.5) * 0.3, h - 0.3, z + 0.55 - (i % 2) * 0.2], 0.24]);
  for (const p of S.plates) {
    const w = p.R - p.L;
    const cx = (p.L + p.R) / 2;
    const s = cx > x ? 1 : -1;
    const top = Math.abs(cx - x) < 0.4;
    parts.push([BOX, '#8a5a34', [cx, p.y - 0.15, 0], [w - 0.1, 0.18, 1.5]], [BOX, '#d49a5c', [cx, p.y - 0.035, 0], [w, 0.07, 1.6]], [BOX, '#f3cd8c', [cx, p.y - 0.045, 0.81], [w + 0.03, 0.1, 0.05]]);
    for (let i = 1; i < w * 1.8; i++) parts.push([BOX, '#a8713c', [p.L + i / 1.8, p.y + 0.001, 0], [0.035, 0.01, 1.58]]);
    parts.push([limb([[lean(p.y / h), p.y - 0.8, z, 0.2], [cx - s * w * 0.2, p.y - 0.45, -1.1, 0.16], [cx, p.y - 0.26, -0.2, 0.11]], 7), bark, undefined, 1, [0, 0, 0], true]);
    if (k && !top) {
      // Sur le dessin de la petite île, chaque bâton a sa feuille dessous
      leaf(lean(p.y / h) + s * 0.2, p.y - 0.2, -1.1, w + 1.5, s > 0 ? 0 : Math.PI, 0, 0);
      leaf(lean(p.y / h) + s * 0.2, p.y - 0.12, -1.5, w + 1.1, (s > 0 ? 0 : Math.PI) + s * 0.4, 2, 1);
    }
  }
}

function sign() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 150;
  const g = c.getContext('2d');
  g.fillStyle = '#fff6ea';
  g.fillRect(0, 0, 512, 150);
  g.font = '900 122px "Arial Rounded MT Bold", "Trebuchet MS", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.lineWidth = 16;
  g.strokeStyle = '#ffffff';
  g.strokeText('GLACE', 256, 82);
  g.fillStyle = '#e8435e';
  g.fillText('GLACE', 256, 82);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

const cone = (parts, x, y, z, s, a, b) => {
  parts.push([CONE12, '#e6a552', [x, y + 0.28 * s, z], [0.17 * s, 0.56 * s, 0.17 * s], [Math.PI, 0, 0]], [BALL, a, [x - 0.03 * s, y + 0.64 * s, z], 0.2 * s], [BALL, b, [x + 0.07 * s, y + 0.74 * s, z + 0.02], 0.15 * s]);
};

// Le marchand de glaces : une caisse à roulettes, trois cornets, et un toit rose sur lequel on rebondit
function makeCart(g, q) {
  const p = [];
  const x = q.x;
  const z = -1.7;
  p.push([BOX, '#3c4152', [x, 0.9, z], [2.42, 0.8, 1.42]], [BOX, '#fff6ea', [x, 0.9, z + 0.03], [2.3, 0.68, 1.42]], [BOX, '#ffd3dc', [x, 1.33, z + 0.12], [2.6, 0.1, 1.7]]);
  p.push([BOX, '#f7a9b8', [x, 2.05, z - 0.55], [2.2, 0.95, 0.12]]);
  for (const k of [-1, 1]) {
    p.push([BOX, '#e8435e', [x + k * 1.12, 2.1, z + 0.5], [0.09, 1.1, 0.09]], [BOX, '#e8435e', [x + k * 1.12, 2.1, z - 0.55], [0.09, 1.1, 0.09]]);
    for (const zz of [0.72, -0.72]) {
      p.push([TORUS, '#2c303c', [x + k * 0.68, 0.46, z + zz], 0.42], [CYL, '#c9ced8', [x + k * 0.68, 0.46, z + zz], [0.1, 0.12, 0.1], [Math.PI / 2, 0, 0]]);
      for (let i = 0; i < 3; i++) p.push([BOX, '#8a90a0', [x + k * 0.68, 0.46, z + zz], [0.78, 0.045, 0.045], [0, 0, (i * Math.PI) / 3]]);
    }
  }
  cone(p, x - 0.72, 1.36, z + 0.72, 1.0, '#6b3f24', '#8a5530');
  cone(p, x, 1.36, z + 0.72, 1.0, '#5a3420', '#ff8fae');
  cone(p, x + 0.72, 1.36, z + 0.72, 1.0, '#ff7f9f', '#ffb3c4');
  const body = new THREE.Mesh(merge(p), paintMat);
  body.castShadow = body.receiveShadow = true;
  g.add(body);
  const s = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 0.58), new THREE.MeshLambertMaterial({ map: sign() }));
  s.position.set(x, 0.92, z + 0.75);
  g.add(s);
  // Le toit : à part, il s'écrase et se regonfle quand on saute dessus
  const roof = new THREE.Group();
  roof.position.set(x, 2.55, 0);
  const r = [[BOX, '#e8435e', [0, 0.17, -0.95], [2.86, 0.34, 2.9]]];
  for (let i = 0; i < 7; i++) {
    const cx = -1.23 + i * 0.41;
    r.push([BOX, i % 2 ? '#fff1ee' : '#f2647b', [cx, 0.44, -0.95], [0.41, 0.24, 2.94]], [CONE5, i % 2 ? '#fff1ee' : '#e8435e', [cx, -0.08, 0.47], [0.23, 0.2, 0.06], [Math.PI, 0, 0]]);
  }
  cone(r, 0, 0.52, -2, 1.9, '#ffb3c4', '#ff7f9f');
  const m = new THREE.Mesh(merge(r), paintMat);
  m.castShadow = true;
  roof.add(m);
  g.add(roof);
  return { roof, k: 0 };
}

function islets(far, seed, spots) {
  const R = rng(seed);
  for (const [x, z, s] of spots) {
    far.push([BLOB[1], '#e9d4a0', [x, 0, z], [6 * s, 0.9 * s, 3 * s], [0, x, 0], true], [BLOB[2], (a, b) => (b > 0.3 ? '#8fc47a' : '#74ae72'), [x - s, 1.2 * s, z - 1], [3.6 * s, 2.2 * s, 2 * s], [0, x, 0], true]);
    for (let i = 0; i < 3; i++) {
      const px = x + (i - 0.6) * 1.8 * s;
      const h = (5 + R() * 2.5) * s;
      far.push([CYL, '#9a7a58', [px + 0.3 * s, h / 2, z + 1], [0.17 * s, h, 0.17 * s], [0, 0, -0.1]]);
      for (let q = 0; q < 7; q++) far.push([CONE5, q % 2 ? '#6fb35c' : '#58a055', [px + 0.6 * s + Math.cos(q * 0.9) * 1.1 * s, h - 0.15 * s, z + 1 + Math.sin(q * 0.9) * s], [0.35 * s, 2.6 * s, 0.14 * s], [0, -q * 0.9, -Math.PI / 2 - 0.35], true]);
    }
  }
}
function sail(out, x, z, s, c) {
  out.push([BLOB[0], '#7a4c2c', [x, 0.5 * s, z], [2.4 * s, 0.7 * s, 0.8 * s]], [BOX, '#8a6a4a', [x, 3 * s, z], [0.1 * s, 5.4 * s, 0.1 * s]]);
  out.push([new THREE.ConeGeometry(1, 1, 3), c, [x + 0.75 * s, 3.3 * s, z], [1.5 * s, 4.4 * s, 0.12 * s], [0, 0, 0]], [new THREE.ConeGeometry(1, 1, 3), '#fffaf0', [x - 0.6 * s, 2.9 * s, z], [1 * s, 3.4 * s, 0.12 * s], [0, 0, 0]]);
}

const rocks = (parts, R, list) => {
  for (const [x, z, s] of list) for (let i = 0; i < 3; i++) parts.push([BLOB[i], ['#8f8a84', '#a7a199', '#77726e'][i], [x + (i - 1) * s * 0.8, 0.1 * s, z + R() * 0.6], [s * (0.9 - i * 0.18), s * (0.75 - i * 0.16), s * 0.7], [0, i, 0], true]);
};
const star = (parts, x, y, z, s, c) => {
  for (let i = 0; i < 5; i++) parts.push([CONE5, c, [x + Math.cos(i * 1.257) * 0.16 * s, y, z + Math.sin(i * 1.257) * 0.16 * s], [0.09 * s, 0.36 * s, 0.05 * s], [Math.PI / 2, 0, -i * 1.257 - Math.PI / 2 + Math.PI]]);
  parts.push([BALL, c, [x, y, z], [0.13 * s, 0.06 * s, 0.13 * s]]);
};

function parasol(parts, x, z, s, a, b, tilt) {
  parts.push([CYL, '#fff6ea', [x, 1.3 * s, z], [0.05, 2.6 * s, 0.05], [0, 0, tilt]]);
  parts.push([new THREE.SphereGeometry(1, 16, 5, 0, Math.PI * 2, 0, Math.PI / 2.6), (px, py, pz) => (Math.floor(((Math.atan2(pz, px) + Math.PI) / Math.PI) * 4 + 1e-4) % 2 ? a : b), [x - Math.sin(tilt) * 2.1 * s, 1.85 * s, z], [1.6 * s, 0.95 * s, 1.6 * s], [0, 0, tilt]]);
}

function makeFish() {
  const g = new THREE.Group();
  const C = (x, y, z) => (Math.sin(x * 9 + 1) * Math.sin(y * 11) > 0.28 ? '#8f1f1c' : y < -0.45 ? '#ef7a5c' : '#d9362b');
  const p = [[BALL, C, [-0.55, 0, 0], [1.75, 1.0, 0.82]]];
  // La queue, un peu carrée comme sur le dessin
  p.push([BALL, '#d9362b', [-2.15, 0, 0], [0.5, 0.36, 0.26]], [BOX, '#b5261f', [-2.75, 0.32, 0], [0.95, 0.62, 0.16], [0, 0, -0.45]], [BOX, '#b5261f', [-2.75, -0.32, 0], [0.95, 0.62, 0.16], [0, 0, 0.45]]);
  p.push([CONE5, '#b5261f', [-0.7, 1.05, 0], [0.75, 0.75, 0.1], [0, 0, 0.35], true], [CONE5, '#b5261f', [-0.4, -0.95, 0.3], [0.3, 0.7, 0.1], [0.5, 0, Math.PI + 0.5], true]);
  // Trois ouïes noires
  for (const z of [-1, 1]) for (let i = 0; i < 3; i++) p.push([BOX, '#231513', [-0.05 - i * 0.27, 0.02 + i * 0.03, z * (0.79 - i * 0.012)], [0.1, 0.52, 0.09], [0, 0, -0.25]]);
  p.push([BALL, '#5c0f14', [0.62, 0, 0], [0.55, 0.6, 0.6]]);
  g.add(new THREE.Mesh(merge(p), paintMat));
  const jaw = (up) => {
    const J = new THREE.Group();
    J.position.set(0.45, 0, 0);
    const s = up ? 1 : -1;
    const q = [[BALL, C, [0.62, s * 0.34, 0], up ? [1.12, 0.52, 0.76] : [1.05, 0.36, 0.7]], [BALL, '#7a141b', [0.68, s * 0.14, 0], [0.9, 0.26, 0.6]]];
    for (let i = 0; i < 9; i++) {
      const a = -1.25 + (i / 8) * 2.5;
      q.push([CONE5, '#fffaf0', [0.68 + Math.cos(a) * 0.86, s * 0.04, Math.sin(a) * 0.58], [0.11, 0.36, 0.11], [up ? Math.PI : 0, 0, 0]]);
    }
    if (up) for (const z of [-1, 1]) q.push([BALL, '#fffaf0', [0.32, 0.62, z * 0.52], 0.25], [BALL, '#1d100e', [0.4, 0.64, z * 0.7], 0.13], [BOX, '#8f1f1c', [0.34, 0.88, z * 0.54], [0.56, 0.12, 0.3], [0, 0, -0.35]]);
    J.add(new THREE.Mesh(merge(q), paintMat));
    g.add(J);
    return J;
  };
  const up = jaw(true);
  const lo = jaw(false);
  g.traverse((m) => m.isMesh && (m.castShadow = true));
  g.visible = false;
  return { g, up, lo };
}

function makeRaft(hw) {
  const g = new THREE.Group();
  const p = [];
  p.push([BOX, '#c98a4b', [0, -0.14, 0], [2 * hw, 0.28, 2.3]]);
  for (let i = 0; i < 13; i++) p.push([BOX, i % 2 ? '#e2ab68' : '#efbf7e', [-hw + (hw * (2 * i + 1)) / 13, -0.02, 0], [(2 * hw) / 13 - 0.04, 0.06, 2.4]]);
  p.push([BOX, '#fff0c2', [0, -0.05, 1.2], [2 * hw + 0.08, 0.13, 0.08]], [BOX, '#2fb7c4', [0, -0.21, 1.19], [2 * hw, 0.14, 0.07]]);
  for (let i = 0; i < 10; i++) p.push([BLOB[i % 3], ['#4fc3c9', '#ff8f7a', '#ffd06a'][i % 3], [-3.85 + i * 0.855, -0.45, 0.3 + 0.3 * Math.sin(i * 2)], [0.55, 0.36, 0.75], [0, i, 0], true]);
  p.push([BLOB[0], '#2b8fa3', [0, -0.7, -0.1], [2.9, 0.55, 0.9], [0, 0, 0], true]);
  star(p, -3.8, 0.03, -0.85, 1.1, '#ff7a5c');
  star(p, 3.8, 0.03, 0.85, 0.8, '#ffd06a');
  const m = new THREE.Mesh(merge(p), paintMat);
  m.castShadow = m.receiveShadow = true;
  g.add(m);
  // La flèche « monte ici »
  const a = new THREE.Mesh(merge([[BOX, '#ffd52e', [0, 0.55, 0], [0.42, 0.7, 0.2]], [new THREE.ConeGeometry(1, 1, 4), '#ffd52e', [0, -0.05, 0], [0.62, 0.6, 0.16], [Math.PI, 0, 0]]]), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }));
  g.add(a);
  g.visible = false;
  return { g, arrow: a };
}

function makeSea() {
  const u = { seaT: { value: 0 }, isl: { value: [new THREE.Vector4(), new THREE.Vector4()] }, deep: { value: new THREE.Color() }, shal: { value: new THREE.Color() } };
  const mat = new THREE.MeshLambertMaterial({ color: '#ffffff', transparent: true });
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = 'varying vec2 vS;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vS = position.xz;');
    s.fragmentShader = `uniform float seaT; uniform vec4 isl[2]; uniform vec3 deep; uniform vec3 shal; varying vec2 vS;
      float coast(vec4 b, vec2 p){ vec2 q = abs(p - b.xy) - b.zw + 2.2; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 2.2; }
      ` + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float d = min(coast(isl[0], vS), coast(isl[1], vS));
      float n = sin(vS.x * 1.3 + seaT * 0.9) + sin(vS.y * 2.1 - seaT * 0.7 + sin(vS.x * 0.6));
      float far = smoothstep(70.0, 14.0, -vS.y);
      vec3 c = mix(shal, deep, smoothstep(0.0, 9.0, d + n * 0.35));
      float w = sin(vS.y * 3.4 + sin(vS.x * 0.55 + seaT * 0.5) * 2.4 + seaT * 0.8) * sin(vS.x * 0.9 + sin(vS.y * 0.8) * 1.7 - seaT * 0.35);
      c += (smoothstep(0.62, 0.72, w) * 0.16 - smoothstep(-0.5, -0.9, w) * 0.05) * far;
      float f = sin(d * 3.0 - seaT * 1.5 + n * 0.5);
      float foam = smoothstep(0.62, 0.8, f) * smoothstep(2.6, 0.2, d) + smoothstep(0.5, 0.15, abs(d - 0.12 + 0.14 * n));
      c = mix(c, vec3(1.0), clamp(foam, 0.0, 1.0) * 0.85);
      diffuseColor = vec4(c, mix(0.55, 1.0, smoothstep(0.2, 3.4, d)) + clamp(foam, 0.0, 1.0) * 0.3);`);
  };
  const geo = new THREE.PlaneGeometry(1400, 700, 1, 1);
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, 0, -330);
  const m = new THREE.Mesh(geo, mat);
  m.receiveShadow = true;
  m.renderOrder = 2;
  return { m, u };
}
// Couleurs de l'eau, au large et au bord, pour chaque scène
const WATER = [['#1f8fc9', '#5fdcd6'], ['#3a6fae', '#f0b48a'], ['#157f8f', '#54d6b4']];

export function makePlage(S) {
  const g = new THREE.Group();
  const D = S.plage;
  const world = new THREE.Group(); // tout ce qui s'éloigne pendant le voyage
  g.add(world);
  const green = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const flames = [];
  let cart;
  let crab;
  const fish = makeFish();

  const scenes = D.scenes.map((d, k) => {
    const G = new THREE.Group();
    const R = rng(911 + k * 77);
    const parts = ISLES[k].map((i) => sand(COAST[i]));
    const leafy = [];
    const far = [];
    if (d.tree) makeTree(parts, leafy, d, R, k);
    if (k === 0) {
      cart = makeCart(G, d.mushrooms[0]);
      parasol(parts, 0.4, -4.4, 1.15, '#ff6f61', '#fff6ea', 0.16);
      parasol(parts, 12.6, -5, 1.1, '#2fb7c4', '#fff0c2', -0.14);
      parts.push([BOX, '#3f9fd0', [1.9, 0.06, -3.6], [1.1, 0.06, 1.9], [0, 0.35, 0]], [BOX, '#fff6ea', [1.9, 0.095, -3.6], [0.3, 0.03, 1.9], [0, 0.35, 0]]);
      // Le château de sable
      for (const [x, h, r] of [[-2.7, 0.95, 0.42], [-1.6, 0.95, 0.42], [-2.15, 1.4, 0.5]]) {
        parts.push([CYL, '#e0b768', [x, h / 2, -3.5], [r, h, r]], [CONE12, '#cf9f52', [x, h + 0.28, -3.5], [r * 1.05, 0.56, r * 1.05]]);
        for (let i = 0; i < 8; i++) parts.push([BOX, '#efcb82', [x + Math.cos(i * 0.785) * r, h + 0.05, -3.5 + Math.sin(i * 0.785) * r], [0.15, 0.17, 0.15], [0, -i * 0.785, 0]]);
      }
      parts.push([BOX, '#d8ac5c', [-2.15, 0.3, -3.3], [1.5, 0.6, 0.3]], [BOX, '#7a4c2c', [-2.15, 0.22, -3.0], [0.3, 0.44, 0.06]], [BOX, '#8a5a34', [-2.15, 2.25, -3.5], [0.03, 0.6, 0.03]], [BOX, '#e8435e', [-1.95, 2.42, -3.5], [0.4, 0.24, 0.03]]);
      // Un seau, un ballon, des coquillages
      parts.push([CYL, '#ffd06a', [-3.7, 0.22, -2.9], [0.24, 0.44, 0.24]], [BALL, (x, y, z) => ['#ff6f61', '#fff6ea', '#3f9fd0'][Math.floor(((Math.atan2(z, x) + Math.PI) / Math.PI) * 3 + 1e-4) % 3], [3.1, 0.42, -3.0], 0.42, [0.5, 0, 0.4]]);
      for (let i = 0; i < 9; i++) star(parts, -8 + i * 2.6 + R(), 0.02, 1.9 + R() * 0.7, 0.55 + R() * 0.35, ['#ff7a5c', '#fff0dc', '#f29bb0'][i % 3]);
      // La barrière de corde : on s'arrête là
      for (const z of [2.2, 0.9, -0.6, -2.2, -3.8]) parts.push([CYL, '#8a5a34', [14.7, 0.55, z], [0.11, 1.2, 0.11]], [BALL, '#b57a45', [14.7, 1.17, z], 0.14]);
      for (const y of [0.55, 0.95]) parts.push([limb(Array.from({ length: 13 }, (_, i) => [14.7, y - 0.1 * Math.abs(Math.sin((i / 3) * Math.PI)), 2.2 - i * 0.5, 0.045]), 5), '#f3e3b8']);
      rocks(parts, R, [[-8.3, -8, 1.1], [17, -9, 1.6]]);
      const c = [[BALL, '#e8533f', [0, 0.24, 0], [0.34, 0.2, 0.24]]];
      for (const s of [-1, 1]) {
        c.push([BALL, '#e8533f', [s * 0.46, 0.34, 0.12], [0.15, 0.12, 0.1]], [BALL, '#1d100e', [s * 0.11, 0.5, 0.1], 0.055], [BOX, '#c93d2c', [s * 0.11, 0.42, 0.1], [0.03, 0.12, 0.03]]);
        for (let i = 0; i < 3; i++) c.push([BOX, '#c93d2c', [s * 0.38, 0.12, -0.14 + i * 0.13], [0.26, 0.05, 0.05], [0, 0, -s * 0.6]]);
      }
      crab = new THREE.Mesh(merge(c), paintMat);
      crab.castShadow = true;
      G.add(crab);
      islets(far, 5, [[-46, -120, 1.5], [58, -170, 2.2]]);
      sail(far, -12, -95, 1.5, '#ff6f61');
      sail(far, 30, -110, 1.7, '#3f9fd0');
    } else if (k === 1) {
      const F = d.fire;
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2;
        parts.push([ROCK, i % 2 ? '#8f8a84' : '#a7a199', [F.x + Math.cos(a) * 0.62, 0.07, Math.sin(a) * 0.45 - 0.1], [0.17, 0.13, 0.15], [i, i, 0], true]);
      }
      parts.push([CYL, '#5a4238', [F.x, 0.02, -0.1], [0.5, 0.05, 0.36]]);
      for (const [a, y] of [[0.75, 0.3], [-0.75, 0.3], [0.45, 0.22]]) parts.push([CYL, '#6b4a34', [F.x, y, -0.1 + a * 0.1], [0.075, 1.05, 0.075], [0.2, 0, a]]);
      for (const [r, h, c, z] of [[0.5, 1.5, '#ff5a2a', -0.12], [0.35, 1.08, '#ff9a2e', 0.02], [0.2, 0.66, '#ffe27a', 0.14]]) {
        const geo = new THREE.ConeGeometry(r, h, 7);
        geo.translate(0, h / 2, 0);
        const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: c, fog: false, toneMapped: false }));
        m.position.set(F.x, 0.12, z);
        G.add(m);
        flames.push(m);
      }
      parts.push([CYL, '#8a5a34', [-3.4, 0.25, -2.6], [0.24, 1.9, 0.24], [0, 0.4, Math.PI / 2]], [CYL, '#e0b27a', [-2.52, 0.25, -2.98], [0.2, 0.05, 0.2], [0, 0.4, Math.PI / 2]]);
      parts.push([CYL, '#7fd0c0', [0.4, 0.13, 2.0], [0.13, 0.5, 0.13], [0, 0.5, 1.45]], [CYL, '#c98a4b', [0.75, 0.17, 1.8], [0.06, 0.16, 0.06], [0, 0.5, 1.45]]);
      star(parts, -0.8, 0.02, 1.9, 0.7, '#ff7a5c');
      star(parts, 3.6, 0.02, 1.8, 0.6, '#f29bb0');
      rocks(parts, R, [[-4.6, -4.4, 0.8], [6.8, -5.2, 0.9]]);
      islets(far, 9, [[-52, -140, 2], [34, -105, 1.3], [80, -190, 2.4]]);
      sail(far, 8, -130, 1.8, '#ffd06a');
    } else {
      for (const s of [-1, 1]) {
        makeTree(parts, leafy, { tree: { x: s * 12.6, h: 5.6 }, plates: [] }, R, 1);
        rocks(parts, R, [[s * 14.4, -5.2, 1.1], [s * 9.4, -5.6, 0.6]]);
        star(parts, s * 10.4, 0.02, 1.9, 0.7, s > 0 ? '#ff7a5c' : '#f29bb0');
        // Panneau : attention au poisson
        parts.push([BOX, '#8a5a34', [s * 9.7, 0.7, -2.4], [0.1, 1.4, 0.1]], [BOX, '#ffd52e', [s * 9.7, 1.45, -2.32], [1.15, 0.72, 0.08]], [BALL, '#c2271d', [s * 9.7 + 0.1, 1.45, -2.27], [0.32, 0.17, 0.03]], [CONE5, '#c2271d', [s * 9.7 - 0.3, 1.45, -2.27], [0.17, 0.26, 0.03], [0, 0, -Math.PI / 2]]);
      }
      islets(far, 13, [[-30, -130, 1.6], [48, -150, 2]]);
      // Des ailerons de rochers au large
      rocks(far, R, [[-14, -48, 2.6], [20, -60, 3.4], [3, -90, 3]]);
    }
    const m = new THREE.Mesh(merge([...parts, ...far]), paintMat);
    m.receiveShadow = true;
    G.add(m);
    if (leafy.length) {
      const l = new THREE.Mesh(merge(leafy), green);
      l.castShadow = true;
      G.add(l);
    }
    G.visible = false;
    world.add(G);
    return G;
  });

  const sea = makeSea();
  world.add(sea.m);
  const shade = new THREE.Mesh(new THREE.CircleGeometry(1, 28), new THREE.MeshBasicMaterial({ color: '#0b3a4a', transparent: true, opacity: 0, depthWrite: false }));
  shade.rotation.x = -Math.PI / 2;
  shade.renderOrder = 3;
  world.add(shade);
  g.add(fish.g);
  const raft = makeRaft(D.raft.hw);
  g.add(raft.g);

  // Les nuages du fond : un seul maillage répété, qui file vers le bas, pâle et loin pour ne pas les prendre pour des marches
  const N = 8;
  const clouds = new THREE.InstancedMesh(cloudGeo(1), new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#c4cad8', emissiveIntensity: 0.6, transparent: true, opacity: 0.3, depthWrite: false }), N);
  clouds.frustumCulled = false;
  clouds.visible = false;
  g.add(clouds);
  // Ceux où l'on tient debout, bien blancs, et tout en bas le matelas qui renvoie
  const NB = 9;
  const steps = new THREE.InstancedMesh(cloudGeo(1), new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#fff6ea', emissiveIntensity: 0.75 }), CLOUDS.length + NB);
  steps.frustumCulled = false;
  steps.visible = false;
  g.add(steps);
  const o = new THREE.Object3D();
  const motes = makeMotes(['#fffbe0', '#ffffff', '#ffe9b0'], [0, 5, 0], [34, 14, 10], 0.4);
  g.add(motes);

  let shown = -1;
  const show = (n) => {
    if (n === shown) return;
    shown = n;
    scenes.forEach((G, i) => (G.visible = i === n));
    const B = ISLES[n].map((i) => boxOf(COAST[i]));
    sea.u.isl.value[0].set(...B[0]);
    sea.u.isl.value[1].set(...(B[1] || B[0]));
  };
  const c1 = new THREE.Color();
  const tint = (a, b, k) => {
    sea.u.deep.value.set(WATER[a][0]).lerp(c1.set(WATER[b][0]), k);
    sea.u.shal.value.set(WATER[a][1]).lerp(c1.set(WATER[b][1]), k);
  };
  show(0);
  tint(0, 0, 0);

  return {
    group: g,
    spring() {
      cart.k = 1;
    },
    update(dt, t, f, tide, sim, alpha = 0) {
      const time = REDUCED ? 0 : t;
      const P = sim && sim.plage;
      const n = P ? P.n : 0;
      show(n);
      sea.u.seaT.value = time;
      motes.material.uniforms.time.value = t;
      // Le voyage
      const fly = !!P && P.mode === 'vol';
      const u = fly ? clamp((P.t + alpha) / FLY, 0, 1) : 0;
      // (au changement de scène, on saute d'un monde à l'autre tout en bas)
      world.position.y = fly ? Math.max(-LOW, P.pW + (P.W - P.pW) * alpha) : 0;
      if (fly) tint(P.t < FLY / 2 ? n : (n + 2) % 3, P.t < FLY / 2 ? (n + 1) % 3 : n, u);
      else if (P) tint(n, n, 0);
      clouds.visible = fly;
      if (fly) {
        const s = Math.sin(Math.PI * u);
        for (let i = 0; i < N; i++) {
          const y = ((((i * 7.3 - 95 * u * u * (3 - 2 * u)) % 44) + 44) % 44) - 18;
          o.position.set(((i * 37) % 46) - 23, y, -22 - (i % 4) * 5);
          o.scale.setScalar(Math.max(0.001, (1.3 + (i % 3) * 0.5) * Math.min(1, s * 2.2)));
          o.updateMatrix();
          clouds.setMatrixAt(i, o.matrix);
        }
        clouds.instanceMatrix.needsUpdate = true;
        const q = P.t + alpha;
        const size = Math.max(0.001, smooth(CLOUD_IN - 22, CLOUD_IN + 4, q) * (1 - smooth(CLOUD_OUT - 4, CLOUD_OUT + 16, q)));
        for (let i = 0; i < CLOUDS.length; i++) {
          const [x, y, hw] = CLOUDS[i];
          const s = P.S.C[i];
          o.position.set(x, (s.off ? y : s.y) - 0.72, -0.35);
          o.scale.set(hw * 0.32 * size, 0.55 * size, 0.6 * size);
          o.updateMatrix();
          steps.setMatrixAt(i, o.matrix);
        }
        for (let i = 0; i < NB; i++) {
          o.position.set((i - (NB - 1) / 2) * 4.4 + flat(t * 0.7 + i, 0.3), BED - 1.3 + flat(t * 1.3 + i * 2, 0.15), -0.6 - (i % 2) * 0.9);
          o.scale.setScalar(size * (0.95 + (i % 3) * 0.12));
          o.updateMatrix();
          steps.setMatrixAt(CLOUDS.length + i, o.matrix);
        }
        steps.instanceMatrix.needsUpdate = true;
      }
      steps.visible = fly;
      sea.m.position.y = SEA + (P ? P.level : 0) + flat(t * 1.1, 0.025);
      // Le marchand de glaces
      cart.k = Math.max(0, cart.k - dt * 2.4);
      const k = cart.k * Math.sin(cart.k * 13);
      cart.roof.scale.set(1 + k * 0.05, 1 - k * 0.55, 1 + k * 0.05);
      const cx = 4.6 + flat(t * 0.35, 1.7);
      crab.position.set(cx, Math.abs(flat(t * 9, 0.04)), 2.3);
      crab.rotation.y = flat(t * 9, 0.08);
      flames.forEach((m, i) => {
        const q = 1 + flat(t * (11 + i * 3) + i, 0.14) + flat(t * 27 + i * 2, 0.07);
        m.scale.set(1.06 - (q - 1) * 0.6, q, 1);
        m.rotation.z = flat(t * 6 + i * 1.7, 0.1);
      });
      // La plateforme
      const A = P ? P.raft : null;
      raft.g.visible = !!A && A.on;
      if (raft.g.visible) {
        raft.g.position.set(A.px + (A.x - A.px) * alpha, A.py + (A.y - A.py) * alpha - 0.0, -0.1);
        raft.arrow.visible = !fly && P.t > UP + 40 && P.t < SCENE + 60;
        raft.arrow.position.y = 2.7 + Math.abs(flat(t * 5, 0.45));
      }
      // Le poisson
      const F = P ? P.fish : null;
      const jump = !!F && F.mode === 'saut' && !fly;
      fish.g.visible = jump;
      shade.material.opacity = 0;
      if (F && F.mode === 'bulles') {
        const q = F.t / BUBBLES;
        shade.position.set(F.x0 - F.dir * (1 - q) * 3, SEA + 0.05, 0);
        shade.scale.set(1.2 + q, 0.55 + 0.3 * q, 1);
        shade.material.opacity = 0.5 * Math.min(1, q * 2);
      }
      if (jump) {
        fish.g.position.set(F.px + (F.x - F.px) * alpha, F.py + (F.y - F.py) * alpha, 0.1);
        // Le modèle regarde vers la droite ; vers la gauche, on le retourne
        fish.g.rotation.set(0, F.dir > 0 ? -0.22 : Math.PI + 0.22, F.pa + (F.a - F.pa) * alpha);
        const open = F.who >= 0 ? 0.27 + flat(t * 22, 0.07) : 0.34 + flat(t * 14, 0.06);
        fish.up.rotation.z = open;
        fish.lo.rotation.z = -open * 1.1;
      }
    },
  };
}

