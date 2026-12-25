// La jungle, d'après le dessin de Maxence : l'arbre à fleur, la clôture électrique et ses lianes, le bloc de terre et
// son palmier, l'arbre à échelle, le pont de rondins et son hérisson, les sables mouvants, l'arbre du singe.
// Les règles sont dans jungle.js ; ici on ne fait que dessiner. Tout ce qui est fixe tient en un maillage.

import { objet } from './beau/formes.js';
import * as THREE from '../vendor/three.module.min.js';
import { peinture, greffe } from './beau/matieres.js';
import { merge, makeCrowd, makeMotes, paintMat } from './details.js';
import { BLOB, limb, bark, makeLeaves } from './foret.js';
import { ARM } from './jungle.js';

const REDUCED = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const rng = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const BOX = new THREE.BoxGeometry(1, 1, 1);
const ROCK = new THREE.IcosahedronGeometry(1, 0);
const BALL = new THREE.SphereGeometry(1, 14, 10);
const CONE5 = new THREE.ConeGeometry(1, 1, 5);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 10);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const flat = (v, k) => (REDUCED ? 0 : Math.sin(v) * k);

const GREENS = [['#1f6b3a', '#2f8a42', '#57ab3f', '#9bd24e'], ['#2a7a4a', '#3f9a52', '#72bb4a', '#b9e060'], ['#4a8a2c', '#6fae36', '#9ccb44', '#d3ea6c']];

// Une grande feuille de palmier : une nervure qui retombe, des bords dentelés, pliée en deux
export function frond(len, droop, width) {
  const N = 12;
  const p = [];
  const at = (t) => [t * len * (1 - 0.18 * t * droop), len * (0.34 * t - droop * 0.62 * t * t)];
  for (let i = 0; i < N; i++) {
    const t0 = i / N;
    const t1 = (i + 1) / N;
    const [x0, y0] = at(t0);
    const [x1, y1] = at(t1);
    const w = (t) => width * Math.sin(Math.PI * Math.min(1, t * 0.92 + 0.08)) ** 0.7;
    for (const s of [-1, 1]) {
      const a = [x0, y0, 0];
      const b = [x1, y1, 0];
      const c = [x1 + 0.1 * len, y1 - w(t1) * 0.42, s * w(t1)];
      const d = [x0 + 0.03 * len, y0 - w(t0) * 0.3, s * w(t0) * 0.72];
      if (s > 0) p.push(...a, ...d, ...c, ...a, ...c, ...b);
      else p.push(...a, ...c, ...d, ...a, ...b, ...c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.computeVertexNormals();
  return g;
}

function makeMonkey(...a) { return objet(makeMonkey0)(...a); }
function makeMonkey0() {
  const g = new THREE.Group();
  const D = '#6b3f24';
  const L = '#e2b07c';
  const body = [[BALL, D, [0, 0.95, 0], [0.46, 0.55, 0.4]], [BALL, L, [0, 0.9, 0.2], [0.3, 0.4, 0.26]]];
  for (const k of [-1, 1]) body.push([CYL, D, [k * 0.24, 0.3, 0], [0.12, 0.6, 0.12], [0, 0, k * 0.12]], [BALL, L, [k * 0.3, 0.06, 0.12], [0.17, 0.09, 0.25]]);
  body.push([limb([[0, 0.7, -0.3, 0.09], [0.5, 0.55, -0.6, 0.085], [0.95, 0.95, -0.6, 0.08], [0.9, 1.5, -0.55, 0.07], [0.6, 1.55, -0.5, 0.06]], 6), D]);
  g.add(new THREE.Mesh(merge(body), paintMat));
  const head = new THREE.Group();
  head.position.y = 1.68;
  const h = [[BALL, D, [0, 0, 0], [0.4, 0.38, 0.36]], [BALL, L, [0, -0.1, 0.2], [0.28, 0.21, 0.24]], [BALL, L, [-0.12, 0.09, 0.22], [0.15, 0.15, 0.16]], [BALL, L, [0.12, 0.09, 0.22], [0.15, 0.15, 0.16]], [BOX, '#5a2620', [0, -0.18, 0.42], [0.2, 0.045, 0.05]], [BALL, '#4a2818', [0, -0.04, 0.43], [0.06, 0.035, 0.03]]];
  for (const k of [-1, 1]) h.push([BALL, D, [k * 0.42, 0.04, 0], [0.16, 0.17, 0.08]], [BALL, L, [k * 0.43, 0.04, 0.05], [0.1, 0.11, 0.05]], [BALL, '#ffffff', [k * 0.12, 0.1, 0.35], [0.075, 0.085, 0.05]], [BALL, '#20140f', [k * 0.11, 0.09, 0.392], [0.035, 0.045, 0.025]], [BOX, '#4a2818', [k * 0.13, 0.215, 0.35], [0.14, 0.03, 0.04], [0, 0, k * 0.3]]);
  h.push([CONE5, D, [0, 0.42, 0], [0.1, 0.22, 0.1]], [CONE5, D, [0.08, 0.38, 0], [0.08, 0.2, 0.08], [0, 0, -0.5]]);
  head.add(new THREE.Mesh(merge(h), paintMat));
  g.add(head);
  const arms = [-1, 1].map((k) => {
    const G = new THREE.Group();
    G.position.set(k * 0.4, 1.28, 0.02);
    G.add(new THREE.Mesh(merge([[CYL, D, [0, 0.42, 0], [0.1, 0.86, 0.1]], [BALL, D, [0, 0, 0], 0.14], [BALL, L, [0, 0.88, 0], 0.14]]), paintMat));
    const nut = new THREE.Mesh(cocoGeo(), paintMat);
    nut.position.y = 1.16;
    G.add(nut);
    g.add(G);
    return { G, k, nut };
  });
  g.traverse((m) => m.isMesh && (m.castShadow = true));
  g.scale.setScalar(1.15);
  return { g, head, arms };
}

let COCO;
function cocoGeo() {
  if (COCO) return COCO;
  const p = [[new THREE.IcosahedronGeometry(0.33, 1), (x, y, z) => (Math.sin(x * 40 + z * 23) + Math.sin(y * 31) > 0.5 ? '#6b4324' : '#855530'), [0, 0, 0], [1, 1.1, 1], [0, 0, 0], true]];
  for (const [x, y] of [[-0.08, 0.05], [0.08, 0.05], [0, -0.08]]) p.push([BALL, '#2c180d', [x, y, 0.31], [0.045, 0.045, 0.03]]);
  for (let i = 0; i < 7; i++) p.push([CONE5, '#a87442', [Math.sin(i * 2.1) * 0.16, 0.36, Math.cos(i * 2.1) * 0.16], [0.03, 0.16, 0.03], [i, 0, i * 1.3]]);
  return (COCO = merge(p));
}

function makeHog(...a) { return objet(makeHog0)(...a); }
function makeHog0() {
  const g = new THREE.Group();
  const p = [[BALL, '#c99a6c', [0, 0.3, 0], [0.42, 0.26, 0.3]], [CONE5, '#d8ad80', [0.5, 0.26, 0], [0.17, 0.36, 0.17], [0, 0, -Math.PI / 2]], [BALL, '#ff9bb0', [0.7, 0.27, 0], 0.075], [BALL, '#1d120c', [0.46, 0.37, 0.15], 0.045], [BALL, '#ffffff', [0.475, 0.385, 0.185], 0.014], [BALL, '#c99a6c', [0.3, 0.5, 0.14], [0.08, 0.09, 0.04]]];
  for (const x of [-0.22, 0.2]) for (const z of [-0.14, 0.16]) p.push([CYL, '#8a5f3c', [x, 0.07, z], [0.055, 0.16, 0.055]]);
  g.add(new THREE.Mesh(merge(p), paintMat));
  // Les piquants : en éventail autour du dos
  const q = [];
  for (let i = 0; i < 9; i++) for (let j = 0; j < 7; j++) {
    const a = -0.35 + (i / 8) * (Math.PI + 0.1);
    const b = (j / 6 - 0.5) * 2.5;
    const n = new THREE.Vector3(-Math.cos(a) * Math.cos(b), Math.max(0.05, Math.sin(a) * Math.cos(b)), Math.sin(b)).normalize();
    if (n.x > 0.62) continue;
    const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n));
    q.push([CONE5, (i + j) % 3 ? '#4a2e1e' : '#7a5236', [n.x * 0.42 - 0.06, 0.34 + n.y * 0.32, n.z * 0.32], [0.055, 0.4, 0.055], [e.x, e.y, e.z]]);
  }
  const spikes = new THREE.Mesh(merge(q), paintMat);
  g.add(spikes);
  g.traverse((m) => m.isMesh && (m.castShadow = true));
  return { g, spikes };
}

function makeFlower(...a) { return objet(makeFlower0)(...a); }
function makeFlower0(q) {
  const g = new THREE.Group();
  g.position.set(q.x, q.y, 0);
  g.add(new THREE.Mesh(merge([[limb([[0, -0.9, -2.4, 0.3], [0, 0, -1.4, 0.24], [0, 0.4, -0.5, 0.2], [0, q.h - 0.3, 0, 0.26]], 8), '#6fae36']]), paintMat));
  const cup = new THREE.Group();
  cup.position.y = q.h - 0.35;
  cup.rotation.x = 0.3; // penchée vers nous, pour voir son cœur
  const shape = (s) => {
    // Un pétale : large, creusé, avec les vagues violettes du dessin
    const geo = new THREE.SphereGeometry(1, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2);
    const P = geo.attributes.position;
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i);
      P.setY(i, P.getY(i) * 0.14 + 0.2 * (x + 1) * (x + 1) * 0.9 - (x > 0.5 ? (x - 0.5) * 0.5 : 0));
    }
    geo.computeVertexNormals();
    return [geo, (x, y, z) => (Math.abs(z - 0.28 * Math.sin(x * 11) - (z > 0 ? 0.4 : -0.4)) < 0.1 ? '#a5388f' : x < -0.35 ? '#e0408c' : '#ff8fc4'), [0, 0, 0], s];
  };
  const p = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const wide = Math.abs(Math.cos(a));
    const L = 0.72 + 0.42 * wide;
    const [geo, col] = shape(1);
    p.push([geo, col, [Math.cos(a) * L * 0.95, i % 2 ? -0.04 : 0, -Math.sin(a) * L * 0.75], [L, 1, 0.52], [0, a, 0]]);
  }
  p.push([BALL, '#ffd52e', [0, 0.16, 0], [0.5, 0.2, 0.42]]);
  for (let i = 0; i < 12; i++) p.push([BALL, i % 2 ? '#ffb52e' : '#ffe978', [Math.cos(i * 0.52) * 0.4, 0.27, Math.sin(i * 0.52) * 0.34], 0.09]);
  const m = new THREE.Mesh(merge(p), peinture({ vertexColors: true, side: THREE.DoubleSide }));
  m.castShadow = true;
  cup.add(m);
  g.add(cup);
  return { g, cup, k: 0 };
}

export function makeJungle(S) {
  const g = new THREE.Group();
  const R = rng(4071);
  const D = S.jungle;
  const parts = [];
  const leafy = []; // grandes feuilles : à part, elles se voient des deux côtés
  const leaves = [];
  const FROND = [frond(1, 0.55, 0.2), frond(1, 0.95, 0.2), frond(1, 0.25, 0.23)];
  const big = (x, y, z, len, dir, kind, tone, tilt = 0) => {
    const G = GREENS[tone];
    leafy.push([FROND[kind], (a, b, c) => G[clamp(Math.floor((0.25 + a * 0.55 + Math.abs(c) * 1.2 + 0.12 * Math.sin(a * 60)) * 4), 0, 3)], [x, y, z], [len, len, len], [tilt, dir, 0], true]);
  };
  const puff = (x, y, z, r, tone) => {
    const G = GREENS[tone];
    parts.push([BLOB[(R() * 3) | 0], (a, b, c) => G[clamp(Math.floor((b * 0.42 + 0.45 + 0.1 * Math.sin(a * 13 + c * 17)) * 4), 0, 3)], [x, y, z], [r, r * 0.8, r * 0.85], [0, 0, 0], true]);
    for (let i = 0; i < r * r * 6; i++) {
      const a = R() * Math.PI * 2;
      const h = R() * 1.7 - 0.7;
      const k = Math.sqrt(Math.max(0, 1 - Math.min(1, h * h)));
      leaves.push([x + Math.cos(a) * k * r, y + Math.min(1, h) * r * 0.82, z + Math.abs(Math.sin(a)) * k * r * 0.9, 0.2 + R() * 0.22, G[clamp(Math.floor((h * 0.5 + 0.55 + R() * 0.25) * 3.6), 0, 3)]]);
    }
  };

  // ---- Le sol, en trois morceaux : la clôture et le sable sont dans les trous
  const E = D.fence;
  const Q = D.sand;
  const earth = (L, RR) => {
    const w = RR - L;
    const cx = (L + RR) / 2;
    parts.push([BOX, '#6a4529', [cx, -1.7, -1.2], [w, 3, 5.4]], [BOX, '#4f9a3c', [cx, -0.13, -1.2], [w, 0.26, 5.6]], [BOX, '#8fd052', [cx, -0.06, 1.62], [w + 0.02, 0.12, 0.08]]);
    for (let i = 0; i < w * 2; i++) {
      const x = L + 0.2 + ((w - 0.4) * i) / (w * 2);
      parts.push([CONE5, i % 2 ? '#4f9a3c' : '#3f8634', [x, -0.36, 1.56], [0.3, 0.35 + R() * 0.35, 0.1], [Math.PI, i, 0], true]);
      if (R() > 0.45) parts.push([ROCK, ['#8a6446', '#54331f', '#a08a72'][i % 3], [x, -0.9 - R() * 1.8, 1.42], 0.14 + R() * 0.2, [i, x, 0], true]);
      if (R() > 0.35) for (const a of [-0.5, 0, 0.5]) parts.push([CONE5, i % 3 ? '#8fd052' : '#3f8634', [x + a * 0.2, 0.16, -2.1 - (i % 4) * 0.4], [0.05, 0.44, 0.05], [0, 0, -a]]);
      if (R() > 0.8) parts.push([ROCK, ['#ff6f91', '#ffc94d', '#c77dff'][i % 3], [x, 0.4, -2.2 - (i % 3) * 0.4], 0.11, [i, 0, 0], true]);
    }
    for (let i = 0; i < w * 0.9; i++) parts.push([CONE5, ['#54331f', '#6a4529', '#472b1a'][i % 3], [L + 0.4 + ((w - 0.8) * i) / (w * 0.9), -3.6 - R() * 0.7, -1.4 + (R() - 0.5) * 2], [0.7 + R() * 0.4, 1.6 + R() * 1.8, 1.2], [Math.PI, i, 0], true]);
  };
  earth(S.blocks[0].L, S.blocks[0].R);
  earth(S.blocks[1].L, Q.L);
  earth(Q.R, S.blocks[1].R);

  // ---- La clôture : un socle violet, un cadre de bois, et l'éclair jaune dedans
  const ew = E.R - E.L;
  const ex = (E.L + E.R) / 2;
  parts.push([BOX, '#54331f', [ex, -1.95, -1.2], [ew, 2.6, 5]], [BOX, '#6d3fa0', [ex, -0.5, -0.6], [ew, 0.32, 3.2]], [BOX, '#9b6bd0', [ex, -0.36, 1.02], [ew, 0.1, 0.06]]);
  for (let i = 0; i < 12; i++) parts.push([CONE5, '#472b1a', [E.L + 0.5 + (i * (ew - 1)) / 11, -3.9, -1.4], [0.8, 1.8 + R() * 1.4, 1.2], [Math.PI, i, 0], true]);
  for (const z of [-1.1, 0.85]) {
    parts.push([BOX, '#8a5a34', [ex, 0.95, z], [ew, 0.13, 0.13]], [BOX, '#8a5a34', [ex, -0.22, z], [ew, 0.13, 0.13]]);
    for (let i = 0; i <= 6; i++) {
      const x = E.L + 0.1 + (i * (ew - 0.2)) / 6;
      parts.push([BOX, '#a86c3c', [x, 0.36, z], [0.2, 1.5, 0.2]], [CONE5, '#c98a4b', [x, 1.2, z], [0.15, 0.22, 0.15]], [BALL, '#dff1ff', [x, 0.95, z + 0.12], 0.09]);
    }
  }
  // Un panneau « danger » de chaque côté
  for (const x of [E.L - 0.45, E.R + 0.45]) parts.push([BOX, '#8a5a34', [x, 0.7, -1.3], [0.1, 1.4, 0.1]], [new THREE.CylinderGeometry(0.62, 0.62, 0.08, 3), '#ffd52e', [x, 1.55, -1.24], 1, [Math.PI / 2, 0, 0]], [BOX, '#2c1d2e', [x + 0.05, 1.72, -1.17], [0.09, 0.32, 0.03], [0, 0, -0.45]], [BOX, '#2c1d2e', [x - 0.04, 1.5, -1.17], [0.09, 0.32, 0.03], [0, 0, -0.45]]);
  const zig = (seed, z) => {
    const Z = rng(seed);
    const n = 34;
    const out = [];
    let px = E.L + 0.15;
    let py = 0.36;
    for (let i = 1; i <= n; i++) {
      const x = E.L + 0.15 + ((ew - 0.3) * i) / n;
      const y = i === n ? 0.36 : 0.36 + (i % 2 ? 1 : -1) * (0.22 + Z() * 0.26);
      const l = Math.hypot(x - px, y - py);
      out.push([BOX, '#ffe23a', [(x + px) / 2, (y + py) / 2, z], [l + 0.05, 0.085, 0.05], [0, 0, Math.atan2(y - py, x - px)]], [BOX, '#fffbe0', [(x + px) / 2, (y + py) / 2, z + 0.03], [l, 0.03, 0.04], [0, 0, Math.atan2(y - py, x - px)]]);
      px = x;
      py = y;
    }
    return out;
  };
  const boltMat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, toneMapped: false });
  const bolts = [3, 17, 91].map((s) => {
    const m = new THREE.Mesh(merge([...zig(s, 0.88), ...zig(s + 5, -1.07)]), boltMat);
    g.add(m);
    return m;
  });

  // ---- Les sables mouvants
  const sw = Q.R - Q.L;
  const sx = (Q.L + Q.R) / 2;
  parts.push([BOX, '#a87834', [sx, -1.7, -1.2], [sw, 2.9, 5.4]]);
  for (let i = 0; i < 16; i++) parts.push([CONE5, ['#a87834', '#8f6429', '#c1903f'][i % 3], [Q.L + 0.3 + ((sw - 0.6) * i) / 15, -3.4 - R() * 0.5, -1 + (R() - 0.5) * 2], [0.45 + R() * 0.3, 1.2 + R() * 1.8, 1], [Math.PI, i, 0], true]);
  for (let i = 0; i < 22; i++) parts.push([BALL, i % 2 ? '#c1903f' : '#94692c', [Q.L + 0.3 + R() * (sw - 0.6), -0.5 - R() * 2, 1.46], [0.3 + R() * 0.5, 0.05 + R() * 0.06, 0.06]]);
  parts.push([BOX, '#8a5a34', [Q.R + 0.5, 0.75, -2], [0.1, 1.5, 0.1]], [BOX, '#d8a868', [Q.R + 0.5, 1.35, -1.92], [1.15, 0.6, 0.08], [0, 0, 0.06]]);
  for (let i = 0; i < 3; i++) parts.push([BOX, '#8a4a2a', [Q.R + 0.5, 1.5 - i * 0.15, -1.87], [0.8 - i * 0.22, 0.05, 0.03], [0, 0, 0.06]]);
  const sandGeo = new THREE.PlaneGeometry(sw, 5.5, 52, 16);
  sandGeo.rotateX(-Math.PI / 2);
  const sandT = { value: 0 };
  const sandMat = peinture({ color: '#d9a34a' });
  greffe(sandMat, { genre: 'terre', cle: 'sable', suite: (s) => {
    s.uniforms.sandT = sandT;
    s.vertexShader = 'varying vec2 vS;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vS = position.xz;');
    s.fragmentShader = 'uniform float sandT;\nvarying vec2 vS;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      vec2 q = vec2(vS.x * 0.9, vS.y * 1.6);
      float r = length(q);
      float w = sin(r * 5.5 + sandT * 1.3 + sin(atan(q.y, q.x) * 3.0) * 0.8);
      float w2 = sin(vS.x * 3.1 - sandT * 0.5 + sin(vS.y * 4.0));
      diffuseColor.rgb *= 0.9 + 0.13 * smoothstep(-0.2, 0.9, w) + 0.05 * w2 - 0.2 * exp(-r * r * 0.7);`);
  } });
  const sand = new THREE.Mesh(sandGeo, sandMat);
  sand.position.set(sx, 0.005, -1.24);
  sand.receiveShadow = true;
  g.add(sand);
  parts.push([BOX, '#efc069', [sx, -0.05, 1.5], [sw, 0.1, 0.05]]);

  // ---- Le gros bloc de terre, ses points sombres et ses racines qui pendent
  const B = S.blocks[2];
  const bw = B.R - B.L;
  const bx = (B.L + B.R) / 2;
  const bh = B.top - B.bottom;
  parts.push([BOX, '#7a4c2c', [bx, B.bottom + bh / 2, -1.1], [bw - 0.06, bh - 0.05, 4.6]], [BOX, '#4f9a3c', [bx, B.top - 0.14, -1.1], [bw, 0.28, 4.9]], [BOX, '#8fd052', [bx, B.top - 0.06, 1.38], [bw + 0.03, 0.12, 0.08]]);
  for (let i = 0; i < 12; i++) parts.push([CONE5, i % 2 ? '#4f9a3c' : '#3f8634', [B.L + 0.2 + ((bw - 0.4) * i) / 11, B.top - 0.4, 1.3], [0.26, 0.45 + R() * 0.35, 0.1], [Math.PI, i, 0], true]);
  for (let i = 0; i < 26; i++) parts.push([ROCK, ['#4a2a1a', '#5e3820', '#94643e'][i % 3], [B.L + 0.3 + R() * (bw - 0.6), B.bottom + 0.25 + R() * (bh - 1), 1.18], [0.12 + R() * 0.14, 0.1 + R() * 0.12, 0.08], [0, 0, i], true]);
  for (let i = 0; i < 9; i++) parts.push([CONE5, ['#5e3820', '#7a4c2c'][i % 2], [B.L + 0.35 + ((bw - 0.7) * i) / 8, B.bottom - 0.3, -1 + (R() - 0.5) * 2.4], [0.35 + R() * 0.2, 0.7 + R() * 0.7, 0.6], [Math.PI, i, 0], true]);
  for (const [x, z] of [[B.L + 0.3, 1.2], [B.R - 0.5, 1.2], [bx, 1.25]]) parts.push([limb([[x, B.top - 0.2, z, 0.05], [x + 0.1, B.top - 1.1, z + 0.06, 0.05], [x - 0.08, B.top - 1.9, z + 0.05, 0.03]], 5), '#57ab3f']);

  // ---- Les quatre arbres
  const trunks = [
    { x: -14.5, z: -2.7, r: 1.05, y: -0.4, h: 11.2 },
    { x: -3.5, z: -2.1, r: 0.6, y: 6.8, h: 7.4 },
    { x: 0.3, z: -2.2, r: 0.8, y: -0.4, h: 10.4 },
    { x: 13.7, z: -2.9, r: 1.45, y: -0.4, h: 12.2 },
  ];
  for (const k of trunks) {
    const pts = [];
    for (let i = 0; i <= 12; i++) {
      const t = i / 12;
      pts.push([k.x + 0.1 * Math.sin(t * 9 + k.x), k.y + k.h * t, k.z, k.r * (0.52 + 0.4 * (1 - t) + 0.9 * Math.exp(-t * 13))]);
    }
    parts.push([limb(pts, 12), bark, undefined, 1, [0, 0, 0], true]);
    // Les anneaux des palmiers
    for (let y = k.y + 1; y < k.y + k.h - 0.3; y += 0.62) {
      const t = (y - k.y) / k.h;
      const r = k.r * (0.52 + 0.4 * (1 - t) + 0.9 * Math.exp(-t * 13)) + 0.05;
      parts.push([CYL, '#5f3d27', [k.x + 0.1 * Math.sin(t * 9 + k.x), y, k.z], [r, 0.08, r]]);
    }
    if (k.y < 0) for (let i = 0; i < 6; i++) {
      const a = (i / 5) * Math.PI;
      parts.push([limb([[k.x + Math.cos(a) * k.r, 1.1, k.z + Math.sin(a) * k.r * 0.7, 0.3], [k.x + Math.cos(a) * k.r * 1.8, 0.3, k.z + Math.sin(a) * k.r, 0.22], [k.x + Math.cos(a) * k.r * 2.5, -0.1, k.z + Math.sin(a) * k.r * 1.3, 0.1]], 6), bark, undefined, 1, [0, 0, 0], true]);
    }
  }
  // Les cimes : de grandes feuilles qui retombent, derrière les combattants
  const crown = (x, y, z, len, n, tone) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + 0.2;
      big(x, y - 0.1 * (i % 3), z, len * (0.8 + R() * 0.35) * (Math.sin(a) < -0.4 ? 0.7 : 1), a, i % 3 === 0 ? 0 : i % 3 === 1 ? 1 : 2, (tone + (i % 4 === 0 ? 1 : 0)) % 3);
    }
  };
  crown(trunks[1].x, 14.3, -2.4, 4.6, 13, 0);
  crown(trunks[2].x, 9.9, -2.7, 2.9, 11, 2);
  crown(trunks[3].x, 11.5, -3.2, 4.4, 12, 1);
  crown(trunks[0].x, 10.4, -3.1, 2.6, 9, 2);
  for (let i = 0; i < 4; i++) parts.push([cocoGeo(), '#6b4324', [trunks[1].x + (i - 1.5) * 0.34, 13.95 - (i % 2) * 0.2, -1.6], 0.85, [i, i, 0], true]);

  // ---- Les plateformes : un bâton brun, une grande feuille dessous et derrière
  for (const p of S.plates) {
    if (p.bridge) continue;
    const w = p.R - p.L;
    const cx = (p.L + p.R) / 2;
    const k = trunks[p.tree];
    const s = cx > k.x ? 1 : -1;
    parts.push([BOX, '#8a5a34', [cx, p.y - 0.15, 0], [w - 0.1, 0.18, 1.6]], [BOX, '#d49a5c', [cx, p.y - 0.035, 0], [w, 0.07, 1.7]], [BOX, '#f3cd8c', [cx, p.y - 0.045, 0.86], [w + 0.03, 0.1, 0.05]]);
    for (let i = 1; i < w * 1.8; i++) parts.push([BOX, '#a8713c', [p.L + i / 1.8, p.y + 0.001, 0], [0.035, 0.01, 1.68]]);
    const x0 = clamp(k.x, p.L + 0.3, p.R - 0.3);
    parts.push([limb([[k.x, p.y - 1, k.z, 0.26], [x0 + (cx - x0) * 0.4, p.y - 0.5, -1.4, 0.2], [cx, p.y - 0.28, -0.3, 0.14]], 7), bark, undefined, 1, [0, 0, 0], true]);
    const t = p.tree === 3 ? 1 : p.tree;
    const d = s > 0 ? 0 : Math.PI;
    if (!p.top) {
      // Comme sur le dessin : la feuille part du tronc et dépasse au bout du bâton
      big(k.x + s * k.r * 0.4, p.y - 0.25, -1.35, Math.abs((s > 0 ? p.R : p.L) - k.x) + 1.3, d, 0, t);
      big(k.x + s * k.r * 0.4, p.y - 0.1, -1.7, Math.abs((s > 0 ? p.R : p.L) - k.x) + 0.7, d + s * 0.35, 2, (t + 1) % 3);
    }
    for (let i = 0; i < 3; i++) big(p.L + 0.3 + ((w - 0.6) * i) / 2, p.y - 0.22, 0.1, 0.95 + R() * 0.3, d + (i - 1) * 0.5, 1, (t + i) % 3);
  }

  // ---- Le pont : des rondins, deux cordes vertes et leurs montants
  const P = S.plates.find((p) => p.bridge);
  const pw = P.R - P.L;
  for (let i = 0, n = Math.round(pw / 0.33); i <= n; i++) {
    const x = P.L + (pw * i) / n;
    parts.push([CYL, i % 3 ? '#8a5530' : '#a06a3c', [x, P.y - 0.17, -0.1], [0.17, 2.1, 0.17], [Math.PI / 2, 0, 0]], [CYL, '#e0b27a', [x, P.y - 0.17, 0.96], [0.12, 0.03, 0.12], [Math.PI / 2, 0, 0]], [CYL, '#a8713c', [x, P.y - 0.17, 0.98], [0.05, 0.03, 0.05], [Math.PI / 2, 0, 0]]);
  }
  const sag = (t) => 0.42 * 4 * t * (1 - t);
  for (const z of [-1.1, 0.92]) parts.push([limb(Array.from({ length: 15 }, (_, i) => [P.L + (pw * i) / 14, P.y - 0.38 - 0.03 * Math.sin(i * 2), z, 0.07]), 6), '#7cc23e']);
  parts.push([limb(Array.from({ length: 19 }, (_, i) => [P.L - 0.6 + ((pw + 1.9) * i) / 18, P.y + 1.75 - sag(i / 18), -1.12, 0.075]), 6), '#7cc23e']);
  for (let i = 0; i < 9; i++) {
    const t = (i + 0.5) / 9;
    const x = P.L + pw * t;
    parts.push([limb([[x, P.y - 0.3, -1.12, 0.05], [x + 0.06, P.y + 0.6, -1.12, 0.045], [x, P.y + 1.75 - sag((x - P.L + 0.6) / (pw + 1.9)), -1.12, 0.05]], 5), '#57ab3f']);
    for (let j = 0; j < 3; j++) leaves.push([x + (R() - 0.5) * 0.5, P.y + 1.7 - sag(t) + (R() - 0.5) * 0.3, -1, 0.2, GREENS[j][2]]);
  }

  // ---- La corde des lianes, de l'arbre à fleur au palmier
  const rope = [[trunks[0].x, 10, -2], [-12.4, 10.2, -0.5], ...D.vines.slice(0, 3).map((v) => [v.x, v.y, -0.12]), [-6, 10.7, -0.3], [trunks[1].x, 11.6, -1.7]];
  parts.push([limb(rope.map((q) => [...q, 0.075]), 6), '#a9cf6a']);
  for (let i = 0; i < 16; i++) leaves.push([-13 + i * 0.52, 10.15 + (R() - 0.5) * 0.3, -0.05, 0.24, GREENS[i % 3][2 + (i % 2)]]);

  // ---- Les échelles
  for (const L of S.ladders) {
    for (const s of [-1, 1]) parts.push([BOX, '#a86c36', [L.x + s * 0.42, (L.y0 + L.y1) / 2 - 0.1, -0.98], [0.13, L.y1 - L.y0 + 0.2, 0.13]]);
    for (let y = L.y0 + 0.3; y < L.y1 - 0.2; y += 0.55) parts.push([BOX, R() > 0.5 ? '#dba265' : '#c98a4b', [L.x, y, -0.95], [0.94, 0.12, 0.12], [0, 0, (R() - 0.5) * 0.1]]);
  }

  // ---- Buissons derrière, puis la jungle au loin : arbres dans la brume, temple, cascade
  for (const [x, r, t] of [[-17, 1.3, 0], [-12.9, 0.9, 1], [-1.9, 0.8, 0], [1.5, 0.7, 2], [11.8, 1, 1], [16.4, 1.5, 0]]) puff(x, 0.35, -4.2, r, t);
  for (const [x, y, z, len, d, t] of [[-17, 0.2, -3.6, 2.4, 0.4, 1], [-16.8, 0.2, -3.6, 2.2, 2.5, 0], [16.2, 0.2, -3.7, 2.6, 0.7, 1], [15.8, 0.2, -3.7, 2.4, 2.6, 2], [11.6, 0.1, -3.4, 1.9, 0.2, 0], [11.4, 0.1, -3.4, 1.7, 2.9, 1]]) big(x, y, z, len, d, 1, t);
  const far = [];
  for (let i = 0; i < 30; i++) {
    const row = i % 3;
    const z = -40 - row * 22 - R() * 10;
    const x = (i - 14.5) * (5.6 + row * 3) + (R() - 0.5) * 6;
    const h = 20 + R() * 14 + row * 8;
    const c = ['#8a9a68', '#a3b584', '#bccb9c'][row];
    const f = [['#6fb573', '#86c47c', '#a6d58a'], ['#93c98f', '#a5d399', '#badfa8'], ['#b2d9ab', '#c0e1b5', '#cfe9c2']][row];
    far.push([new THREE.CylinderGeometry(0.6, 1, 1, 7), c, [x, h / 2 - 13, z], [0.8 + R() * 0.6 + row * 0.3, h, 1], [0, i, (R() - 0.5) * 0.12], true]);
    if (i % 2) for (let q = 0; q < 8; q++) leafy.push([FROND[q % 2], f[q % 3], [x, h - 13, z], [8 + R() * 3, 8, 10], [0, (q / 8) * Math.PI * 2 + i, 0], true]);
    else for (let q = 0; q < 4; q++) far.push([BLOB[q % 3], (a, b) => f[b > 0.45 ? 2 : b > -0.25 ? 1 : 0], [x + (R() - 0.5) * 8, h - 14 + (R() - 0.2) * 6, z - R() * 3], [3.8 + R() * 2.4, 2.4 + R() * 1.5, 3.4], [0, q, 0], true]);
  }
  const TX = 17;
  const TZ = -52;
  for (let i = 0; i < 6; i++) far.push([BOX, i % 2 ? '#b9b48c' : '#a7a47e', [TX, -8 + i * 2.6, TZ], [17 - i * 2.5, 2.6, 12 - i * 1.6], [0, 0.35, 0]]);
  far.push([BOX, '#c6c199', [TX, 8.6, TZ], [4.4, 3.2, 4], [0, 0.35, 0]], [BOX, '#4d4a3a', [TX + 0.7, 8.2, TZ + 1.95], [1.2, 2, 0.4], [0, 0.35, 0]], [BOX, '#93906c', [TX, 10.5, TZ], [5.2, 0.6, 4.8], [0, 0.35, 0]]);
  for (let i = 0; i < 11; i++) far.push([BOX, '#d2cda6', [TX + 2.7 - i * 0.09, -7.6 + i * 1.35, TZ + 7 - i * 0.55], [2.6, 0.5, 1.4], [0, 0.35, 0]]);
  for (const [x, w, h] of [[-23, 13, 17], [-13, 9, 14]]) far.push([BLOB[1], (a, b) => (b > 0.35 ? '#7fb868' : '#8d9a76'), [x, -3, -58], [w, h, 7], [0, x, 0], true]);
  const rock = new THREE.Mesh(merge(far), paintMat);
  g.add(rock);
  const fallT = { value: 0 };
  const fall = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 26), new THREE.ShaderMaterial({
    uniforms: { t: fallT },
    transparent: true,
    depthWrite: false,
    vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform float t; varying vec2 u; void main(){ float a = sin(u.x * 31.0 + sin(u.y * 7.0 + t * 5.0) * 0.7) * 0.5 + 0.5; float b = sin(u.y * 34.0 + t * 9.0 + u.x * 17.0) * 0.5 + 0.5; vec3 c = mix(vec3(0.70, 0.88, 0.93), vec3(1.0), a * 0.6 + b * 0.25); float e = smoothstep(0.0, 0.12, u.x) * smoothstep(1.0, 0.88, u.x) * smoothstep(0.0, 0.25, u.y); gl_FragColor = vec4(c, 0.92 * e); }',
  }));
  fall.position.set(-18, -2.5, -50);
  g.add(fall);

  const wood = new THREE.Mesh(merge(parts), paintMat);
  wood.receiveShadow = true;
  g.add(wood);
  const green = new THREE.Mesh(merge(leafy), peinture({ vertexColors: true, side: THREE.DoubleSide }));
  g.add(green);
  const { mesh: leaf, wind } = makeLeaves(leaves, R);
  g.add(leaf);

  // ---- Les lianes : elles tournent autour de leur attache
  const vines = D.vines.map((v, i) => {
    const G = new THREE.Group();
    G.position.set(v.x, v.y, -0.12);
    const n = 12;
    const tone = ['#7cc23e', '#57ab3f', '#9bd24e'][i % 3];
    const p = [[limb(Array.from({ length: n + 1 }, (_, k) => [0.07 * Math.sin(k * 1.4 + i), (-v.len * k) / n, 0.05 * Math.cos(k * 1.7), 0.085 - 0.02 * (k / n)]), 7), tone]];
    for (let k = 1; k < 12; k++) p.push([CYL, '#3f8634', [0.07 * Math.sin(k * 1.4 + i), (-v.len * k) / n, 0], [0.1, 0.07, 0.1]]);
    const l = [];
    for (let k = 0; k < 9; k++) l.push([FROND[k % 2], GREENS[k % 3][2], [0, -0.5 - (k * (v.len - 0.8)) / 8, 0], [0.62, 0.62, 0.8], [0, k * 2.4, 0], true]);
    for (let k = 0; k < 4; k++) l.push([FROND[1], GREENS[1][3], [0, -v.len, 0], [0.7, 0.7, 0.9], [0, k * 1.57, 0], true]);
    G.add(new THREE.Mesh(merge([...p, ...l]), green.material));
    G.children[0].castShadow = true;
    g.add(G);
    return G;
  });

  const flower = makeFlower(S.mushrooms[0]);
  g.add(flower.g);
  const monkey = makeMonkey();
  monkey.g.position.set(D.monkey.x, D.monkey.y, -0.95);
  g.add(monkey.g);
  const hog = makeHog();
  g.add(hog.g);
  const nuts = Array.from({ length: 6 }, () => {
    const m = new THREE.Mesh(cocoGeo(), paintMat);
    m.castShadow = true;
    m.visible = false;
    g.add(m);
    return m;
  });

  const crowd = makeCrowd(g, [[-9, -1.5, -20, 0.2], [8, -1.5, -20, -0.2]], '#c9743a');
  const motes = makeMotes(['#f4ff9a', '#ffd38a', '#9fe070'], [0, 8, 0], [38, 24, 12], 1);
  g.add(motes);

  return {
    group: g,
    cheer: crowd.cheer,
    spring() {
      flower.k = 1;
    },
    update(dt, t, f, tide, sim, alpha = 0) {
      wind.value = REDUCED ? 0 : t;
      sandT.value = REDUCED ? 0 : t;
      fallT.value = REDUCED ? 0 : t;
      crowd.update(dt, t);
      motes.material.uniforms.time.value = t;
      const b = REDUCED ? 0 : Math.floor(t * 11) % 3;
      bolts.forEach((m, i) => (m.visible = i === b));
      flower.k = Math.max(0, flower.k - dt * 2.4);
      const k = flower.k * Math.sin(flower.k * 13);
      flower.cup.scale.set(1 - k * 0.12, 1 + k * 0.7, 1 - k * 0.12);
      flower.cup.position.y = 0.75 + k * 0.22;
      flower.cup.rotation.z = flat(t * 1.1, 0.03);
      const J = sim && sim.jungle;
      vines.forEach((G, i) => {
        const v = J ? J.vines[i] : null;
        G.rotation.z = v ? v.pa + (v.a - v.pa) * alpha : flat(t * 0.9 + i * 1.7, 0.05);
      });
      // Le singe : il lève les bras, lance une noix après l'autre, et se gratte la tête entre deux
      const c = J ? J.clock : 90;
      const wind1 = c <= ARM ? clamp((ARM - c) / 14, 0, 1) : 0;
      monkey.arms.forEach(({ G, k: s, nut }, i) => {
        const done = c <= 0 ? clamp((-c - i * 16) / 6, 0, 1) : 0;
        const after = c > 120 ? clamp(1 - (180 - c - 16) / 26, 0, 1) : 0;
        const up = Math.max(wind1 - done * 1.0, 0);
        nut.visible = !(done > 0) && (c < 110 || (i > 0 && c > 170 && false));
        G.rotation.set(up * -0.55 + (done + after) * 1.5, 0, -s * (2.25 - up * 1.95 - (done + after) * 0.6) + flat(t * 3 + i, 0.06));
      });
      monkey.g.position.y = D.monkey.y + Math.abs(flat(t * 5, 0.05)) + (c <= 0 ? 0.12 : 0);
      monkey.head.rotation.set(0, -0.35 + flat(t * 0.8, 0.45), flat(t * 2.1, 0.1));
      const H = J ? J.hog : { x: D.hog.x, px: D.hog.x, dir: -1, ball: 0 };
      const roll = clamp(H.ball / 12, 0, 1);
      hog.g.position.set(H.px + (H.x - H.px) * alpha, D.hog.y + (H.ball ? 0 : Math.abs(flat(t * 9, 0.03))), 0.25);
      hog.g.rotation.y = H.dir > 0 ? -0.35 : Math.PI + 0.35;
      hog.spikes.scale.setScalar(1 + roll * 0.28);
      nuts.forEach((m, i) => {
        const q = J && J.cocos[i];
        m.visible = !!q;
        if (!q) return;
        m.position.set(q.px + (q.x - q.px) * alpha, q.py + (q.y - q.py) * alpha, 0.15);
        m.rotation.set(q.id, q.id * 2, -Math.sign(q.vx) * (q.t + alpha) * 0.22);
      });
    },
  };
}
