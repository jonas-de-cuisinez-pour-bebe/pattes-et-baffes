// La Forêt géante, d'après le dessin de Jonas : un gros arbre à gauche, un arbre à deux échelles au milieu,
// un géant à droite dont les branches tordues portent des touffes, des ronces au sol, et deux champignons
// ascenseurs, le rouge et le violet. Le décor fixe tient en un maillage, les feuilles en instances.

import * as THREE from '../vendor/three.module.min.js';
import { peinture, greffe } from './beau/matieres.js';
import { merge, makeCrowd, makeMotes, paintMat } from './details.js';
import { makeMushroom } from './volcan.js';

const REDUCED = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const rng = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const BOX = new THREE.BoxGeometry(1, 1, 1);
const ROCK = new THREE.IcosahedronGeometry(1, 0);
const CONE5 = new THREE.ConeGeometry(1, 1, 5);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 9);
const lerp = (a, b, t) => a + (b - a) * t;

// Une boule de feuillage cabossée, à facettes
export const BLOB = [3, 11, 29].map((k) => {
  const g = new THREE.IcosahedronGeometry(1, 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const r = 1 + 0.09 * Math.sin(x * 5 + k) + 0.08 * Math.sin(y * 6 + k * 2) + 0.08 * Math.sin(z * 5.5 - k);
    p.setXYZ(i, x * r, y * r, z * r);
  }
  g.computeVertexNormals();
  return g;
});

// Un tube qui suit des points [x, y, z, rayon]
export function limb(pts, n = 8) {
  const rows = pts.map(([x, y, z, r], i) => {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(pts.length - 1, i + 1)];
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
    const u = new THREE.Vector3(0, 0, 1);
    const v = new THREE.Vector3().crossVectors(d, u).normalize();
    u.crossVectors(v, d).normalize();
    return Array.from({ length: n + 1 }, (_, j) => {
      const t = (j / n) * Math.PI * 2;
      const q = r * (1 + 0.1 * Math.sin(j * 2.4 + i * 0.7) * (j % n ? 1 : 0));
      return [x + (v.x * Math.cos(t) + u.x * Math.sin(t)) * q, y + (v.y * Math.cos(t) + u.y * Math.sin(t)) * q, z + (v.z * Math.cos(t) + u.z * Math.sin(t)) * q];
    });
  });
  const p = [];
  for (let i = 0; i < rows.length - 1; i++) {
    for (let j = 0; j < n; j++) {
      const a = rows[i][j], b = rows[i][j + 1], c = rows[i + 1][j + 1], d = rows[i + 1][j];
      p.push(...a, ...c, ...b, ...a, ...d, ...c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.computeVertexNormals();
  return g;
}

const GREENS = [
  ['#2f6b34', '#4b8f3a', '#74b445', '#a5d65a'],
  ['#2c6640', '#3f8a4c', '#62ad58', '#93d06c'],
  ['#3b6f2c', '#5f9632', '#8dba3f', '#c0dc5b'],
];
const BARK = ['#6b4a34', '#7a553a', '#5f412f', '#83603f'];
export const bark = (x, y, z) => BARK[Math.floor((Math.sin(x * 9 + z * 7) * 0.5 + 0.5 + Math.sin(y * 0.8 + x * 3) * 0.12) * 3.99) & 3];

// Les petites feuilles en instances : [x, y, z, taille, couleur]
export function makeLeaves(leaves, R) {
  // ---- Feuilles : une pointe pliée, répétée partout, qui frémit au vent
  const lg = new THREE.BufferGeometry();
  lg.setAttribute('position', new THREE.Float32BufferAttribute([0, -0.5, 0, 0.36, 0.05, 0.12, 0, 0.75, 0, 0, -0.5, 0, 0, 0.75, 0, -0.36, 0.05, 0.12], 3));
  lg.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from({ length: 6 }, () => [0, 0.55, 0.83]).flat(), 3));
  const wind = { value: 0 };
  const lm = peinture({ side: THREE.DoubleSide });
  greffe(lm, { genre: 'feuille', echelle: 0.6, cle: 'vent', suite: (s) => {
    s.uniforms.wind = wind;
    s.vertexShader = 'uniform float wind;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float wp = instanceMatrix[3].x * 0.7 + instanceMatrix[3].y * 0.9;
      transformed.x += sin(wind * 1.9 + wp) * 0.16 * (position.y + 0.5);
      transformed.z += sin(wind * 2.7 + wp * 1.7) * 0.2 * (position.y + 0.5);`);
  } });
  const leaf = new THREE.InstancedMesh(lg, lm, leaves.length);
  const o = new THREE.Object3D();
  const col = new THREE.Color();
  leaves.forEach(([x, y, z, s, c], i) => {
    o.position.set(x, y, z);
    o.rotation.set((R() - 0.5) * 0.9, (R() - 0.5) * 1.2, R() * Math.PI * 2);
    o.scale.setScalar(s * 1.35);
    o.updateMatrix();
    leaf.setMatrixAt(i, o.matrix);
    leaf.setColorAt(i, col.set(c));
  });
  leaf.frustumCulled = false;
  return { mesh: leaf, wind };
}

export function makeForest(S) {
  const g = new THREE.Group();
  const R = rng(2212);
  const parts = [];
  const leaves = []; // [x, y, z, taille, teinte, éclairage]

  // Une touffe : des boules, plus claires vers le haut, et des feuilles piquées dessus
  const puff = (x, y, z, r, tone, dense = 1, flat = 0.8) => {
    const G = GREENS[tone];
    const base = Math.min(1, Math.max(0, 0.5 + z * 0.05));
    parts.push([BLOB[(R() * 3) | 0], (a, b, c) => G[Math.min(3, Math.max(0, Math.floor((b * 0.42 + 0.45 + (a * -0.12) + 0.1 * Math.sin(a * 13 + c * 17) + base * 0.15) * 4)))], [x, y, z], [r, r * flat, r * 0.85], [0, 0, 0], true]);
    const n = Math.round(r * r * 7 * dense);
    for (let i = 0; i < n; i++) {
      const a = R() * Math.PI * 2;
      const h = R() * 1.7 - 0.7;
      const k = Math.sqrt(Math.max(0, 1 - Math.min(1, h * h)));
      const f = Math.abs(Math.sin(a)) * k; // surtout la face tournée vers nous
      leaves.push([x + Math.cos(a) * k * r * 1.03, y + Math.max(-0.9, Math.min(1, h)) * r * flat * 1.03, z + f * r * 0.88, 0.2 + R() * 0.2, G[Math.min(3, Math.max(0, Math.floor((h * 0.5 + 0.55 + R() * 0.25) * 3.6)))]]);
    }
  };
  // Une cime entière : grosses boules au fond, plus petites sur le pourtour
  const crown = (x, y, z, w, h, n, tone) => {
    parts.push([BLOB[0], GREENS[tone][0], [x, y, z - 3.4], [w * 0.95, h * 0.95, 2.2]]); // le fond, dans l'ombre
    // Le cœur : plusieurs rangées de touffes qui se chevauchent, comme des tuiles
    for (let j = 0; j < 4; j++) {
      const v = 0.62 - j * 0.42;
      const m = Math.max(2, Math.round((w * Math.sqrt(1 - Math.min(0.9, v * v))) / 1.7));
      for (let i = 0; i < m; i++) {
        const u = m > 1 ? (i / (m - 1)) * 2 - 1 : 0;
        puff(x + (u * 0.68 + (R() - 0.5) * 0.14) * w * Math.sqrt(1 - Math.min(0.9, v * v)), y + v * h + (R() - 0.5) * 0.7, z - 1.2 + j * 0.35, 1.55 + R() * 0.75, R() > 0.8 ? (tone + 1) % 3 : tone, 1);
      }
    }
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + R() * 0.3;
      const k = 0.62 + R() * 0.3;
      puff(x + Math.cos(a) * w * k, y + Math.sin(a) * h * k, z - 0.8 + R() * 1.6, (0.28 + R() * 0.14) * Math.min(w, h * 1.4), (tone + (R() > 0.75 ? 1 : 0)) % 3);
    }
  };

  // ---- Sol : terre, herbe, et le creux des ronces
  const T = S.thorns;
  for (const b of S.blocks) {
    const w = b.R - b.L;
    const cx = (b.L + b.R) / 2;
    parts.push([BOX, '#6d4a33', [cx, -1.7, -1.2], [w - 0.1, 3, 5.4]]);
    parts.push([BOX, '#63a044', [cx, -0.13, -1.2], [w, 0.26, 5.7]]);
    parts.push([BOX, '#8ecb58', [cx, -0.06, 1.66], [w + 0.03, 0.12, 0.08]]);
    for (let i = 0; i < w * 2.2; i++) {
      const x = b.L + 0.2 + ((w - 0.4) * i) / (w * 2.2);
      parts.push([CONE5, i % 2 ? '#63a044' : '#579339', [x, -0.36, 1.6], [0.3, 0.35 + R() * 0.3, 0.1], [Math.PI, i, 0], true]);
      if (R() > 0.45) parts.push([ROCK, ['#8a6446', '#5a3c2a', '#a08a72'][i % 3], [x, -0.9 - R() * 1.8, 1.45], 0.14 + R() * 0.18, [i, x, 0], true]);
      // Touffes d'herbe et fleurs, derrière les combattants
      for (const a of [-0.4, 0, 0.4]) parts.push([CONE5, i % 3 ? '#8ecb58' : '#5c9a3e', [x + a * 0.15, 0.12, -2.2 - (i % 4) * 0.4], [0.035, 0.34, 0.035], [0, 0, -a]]);
      if (R() > 0.72) parts.push([ROCK, ['#fff3d8', '#ffc94d', '#f08fb0'][i % 3], [x, 0.34, -2.1 - (i % 3) * 0.4], 0.08, [i, 0, 0], true]);
    }
    // Racines et rochers qui pendent dessous
    for (let i = 0; i < w * 0.9; i++) parts.push([CONE5, ['#5a3c2a', '#6d4a33', '#4d3425'][i % 3], [b.L + 0.6 + ((w - 1.2) * i) / (w * 0.9), -3.6 - R() * 0.7, -1.4 + (R() - 0.5) * 2], [0.7 + R() * 0.4, 1.6 + R() * 1.6, 1.2], [Math.PI, i, 0], true]);
  }
  parts.push([BOX, '#5d3f2c', [(T.L + T.R) / 2, -1.95, -1.2], [T.R - T.L + 0.2, 2.6, 5.2]]);
  for (let i = 0; i < 9; i++) parts.push([ROCK, ['#7a5a40', '#4a3123', '#93806a'][i % 3], [T.L + 0.5 + R() * 4.7, -1.2 - R() * 1.7, 1.36], 0.13 + R() * 0.15, [i, 0, 0], true]);
  for (let i = 0; i < 6; i++) parts.push([CONE5, '#4d3425', [T.L + 0.6 + i * 0.9, -3.9, -1.4], [0.8, 2 + R(), 1.2], [Math.PI, i, 0], true]);

  // ---- Ronces : des tiges en arceaux, hérissées d'épines claires
  const W = T.R - T.L;
  for (let i = 0; i < 30; i++) {
    const x = T.L + 0.35 + ((W - 0.7) * ((i * 7) % 30)) / 29;
    const z = 0.95 - (i % 6) * 0.62;
    const h = 0.75 + R() * 0.65 - (z > 0 ? 0.3 : 0);
    const s = R() > 0.5 ? 1 : -1;
    const l = 0.5 + R() * 0.4;
    const pt = (t) => [Math.max(T.L + 0.1, Math.min(T.R - 0.1, x + s * l * (t * 2 - 1))), -0.75 + Math.sin(t * Math.PI) * (h + 0.75), z];
    parts.push([limb([0, 0.2, 0.4, 0.6, 0.8, 1].map((t) => [...pt(t), 0.075 - 0.02 * t]), 5), ['#4f6b2e', '#6a4a5e', '#5d7a35'][i % 3], undefined, 1, [0, 0, 0], true]);
    for (let k = 1; k < 9; k++) {
      const [a, b] = pt(k / 9);
      const o = (k / 9 - 0.5) * -2 * s + (k % 2 ? 0.6 : -0.6);
      parts.push([CONE5, k % 3 ? '#f3dfb4' : '#e58c7a', [a - Math.sin(o) * 0.13, b + Math.cos(o) * 0.13, z], [0.045, 0.27, 0.045], [0, 0, o]]);
    }
    if (i % 3 === 0) parts.push([ROCK, '#b8325a', [x, h - 0.12, z + 0.1], 0.1, [i, 0, 0], true]);
  }
  for (let i = 0; i < 9; i++) puff(T.L + 0.5 + (i * (W - 1)) / 8, -0.55, -1.2 - (i % 3) * 0.7, 0.62, 0, 1.2);

  // ---- Les trois arbres
  const trunks = [
    { x: -12.6, z: -3.6, r: 1.25, h: 17, lean: -0.3 },
    { x: 2.9, z: -3.2, r: 0.95, h: 15.5, lean: 0.15 },
    { x: 15.6, z: -3.9, r: 1.75, h: 23, lean: 0.7 },
  ];
  const trunkX = (k, y) => k.x + k.lean * Math.sin((y / k.h) * 3) + 0.12 * Math.sin(y * 0.9 + k.x);
  for (const k of trunks) {
    const pts = [];
    for (let i = 0; i <= 14; i++) {
      const y = -0.5 + (k.h * i) / 14;
      pts.push([trunkX(k, y), y, k.z, k.r * (0.62 + 0.38 * (1 - i / 14) + 0.85 * Math.exp(-i * 0.95))]);
    }
    parts.push([limb(pts, 13), bark, undefined, 1, [0, 0, 0], true]);
    // Racines, nœuds et mousse
    for (let i = 0; i < 7; i++) {
      const a = (i / 6) * Math.PI;
      const c = Math.cos(a);
      const d = Math.sin(a);
      parts.push([limb([[k.x + c * k.r, 1.3, k.z + d * k.r * 0.8, 0.34], [k.x + c * k.r * 1.8, 0.35, k.z + d * k.r * 1.2, 0.26], [k.x + c * k.r * 2.6, -0.1, k.z + d * k.r * 1.5, 0.12]], 6), bark, undefined, 1, [0, 0, 0], true]);
    }
    for (let i = 0; i < 4; i++) {
      const y = 2.5 + i * k.h * 0.2;
      const x = trunkX(k, y) + (i % 2 ? 0.3 : -0.35) * k.r;
      parts.push([CYL, '#4d3425', [x, y, k.z + k.r * 0.8], [0.24, 0.2, 0.32], [Math.PI / 2, 0, 0]]);
      parts.push([ROCK, '#6fa348', [x + 0.4, y - 1, k.z + k.r * 0.72], [0.4, 0.22, 0.25], [i, 0, 0], true]);
    }
  }

  // Cimes démesurées, derrière les combattants, et bouquets qui descendent le long des troncs
  crown(-13, 18.6, -6, 8.4, 5.2, 13, 0);
  crown(2.6, 17.6, -6, 7.4, 4.4, 12, 2);
  crown(15.5, 24, -6.4, 10.5, 6, 15, 1);
  for (const [x, y, r, t] of [[-17.6, 11.5, 2.6, 0], [-18.3, 7, 2, 1], [-8.7, 14.4, 2.2, 0], [-2.6, 13.6, 2.1, 2], [8, 14.8, 2, 2], [19.6, 17, 3.2, 1], [20.2, 11.4, 2.7, 1], [19.8, 6, 2.2, 0], [9.4, 20.4, 2.8, 1]]) puff(x, y, -5.4, r, t);

  // Les troncs entrent dans le feuillage
  for (const k of trunks) for (const s of [-1, 0.2, 1]) puff(trunkX(k, k.h - 1) + s * k.r * 1.3, k.h - 0.7 + (s === 0.2 ? 0.8 : 0), k.z + 0.7, k.r * 1.15 + 0.5, k.r > 1.5 ? 1 : k.r > 1 ? 0 : 2);

  // ---- Branches où l'on marche : le bois part du tronc, un dessus clair, des feuilles dessous et derrière
  for (const p of S.plates) {
    const w = p.R - p.L;
    const cx = (p.L + p.R) / 2;
    if (p.float) {
      // Au-dessus des ronces : des rondins suspendus par des lianes
      for (let i = 0; i < 3; i++) parts.push([CYL, bark, [cx, p.y - 0.17, -0.6 + i * 0.6], [0.17, w, 0.3], [0, 0, Math.PI / 2], true]);
      parts.push([BOX, '#d9b178', [cx, p.y - 0.03, 0], [w - 0.06, 0.06, 1.75]]);
      for (const s of [-1, 1]) {
        const x = cx + s * (w / 2 - 0.2);
        parts.push([limb([0, 0.25, 0.5, 0.75, 1].map((t) => [x + Math.sin(t * 5 + x) * 0.16, lerp(p.y - 0.1, 16, t), lerp(-0.85, -5, t), 0.04]), 5), '#5f8a3c']);
        parts.push([BOX, '#5f8a3c', [x, p.y - 0.14, 0], [0.1, 0.36, 1.9]]);
        for (let i = 0; i < 7; i++) leaves.push([x + (R() - 0.5) * 0.3, p.y + 0.6 + i * 0.75, -0.95 - i * 0.24, 0.2, GREENS[i % 3][2]]);
      }
      continue;
    }
    const k = trunks[p.tree];
    const s = cx > k.x ? 1 : -1;
    const over = p.L < k.x && p.R > k.x;
    const x0 = over ? cx : trunkX(k, p.y - 0.9);
    const far = s > 0 ? p.R : p.L;
    const near = s > 0 ? p.L : p.R;
    if (over) {
      for (const q of [-1, 1]) parts.push([limb([[k.x, p.y - 1.6, k.z, 0.34], [cx + q * w * 0.3, p.y - 0.7, -1.6, 0.24], [cx + q * w * 0.42, p.y - 0.25, -0.3, 0.17]], 7), bark, undefined, 1, [0, 0, 0], true]);
    } else {
      // Tordue comme sur le dessin : elle zigzague jusqu'au bout
      const mid = lerp(x0, near, 0.55);
      parts.push([limb([[x0, p.y - 1.1, k.z, 0.44], [mid, p.y - 0.35, -2.2, 0.33], [lerp(mid, near, 0.6), p.y - 0.75, -1.2, 0.3], [near, p.y - 0.36, -0.5, 0.27], [cx, p.y - 0.42, -0.2, 0.23], [far, p.y - 0.28, -0.1, 0.13]], 8), bark, undefined, 1, [0, 0, 0], true]);
    }
    // Le dessus, bien lisible
    parts.push([BOX, '#8a6040', [cx, p.y - 0.16, 0], [w - 0.08, 0.2, 1.7]]);
    parts.push([BOX, '#e0b97f', [cx, p.y - 0.035, 0], [w, 0.07, 1.8]]);
    parts.push([BOX, '#f6dca6', [cx, p.y - 0.04, 0.91], [w + 0.03, 0.09, 0.05]]);
    for (let i = 1; i < w * 1.6; i++) parts.push([BOX, '#b98d58', [p.L + i / 1.6, p.y + 0.001, 0], [0.035, 0.01, 1.78]]);
    const t = p.tree === 1 ? 2 : p.tree === 2 ? 1 : 0;
    // Touffe au bout, plus grosse derrière ; petites sous la branche
    puff(far - s * 0.3, p.y - 0.1, -2.7, 1.25 + R() * 0.45, t);
    puff(cx - s * 0.4, p.y - 0.7, -2.5, 0.95, (t + 1) % 3);
    for (let i = 0; i < 3; i++) puff(p.L + 0.4 + ((w - 0.8) * i) / 2, p.y - 0.55 - (i % 2) * 0.12, 0.15, 0.36 + R() * 0.12, t, 2.5);
  }

  // ---- Les deux échelles
  for (const L of S.ladders) {
    for (const s of [-1, 1]) parts.push([BOX, '#a86c36', [L.x + s * 0.42, (L.y0 + L.y1) / 2 - 0.1, -0.95], [0.13, L.y1 - L.y0 + 0.2, 0.13]]);
    for (let y = L.y0 + 0.3; y < L.y1 - 0.2; y += 0.55) parts.push([BOX, R() > 0.5 ? '#dba265' : '#c98a4b', [L.x, y, -0.92], [0.94, 0.12, 0.12], [0, 0, (R() - 0.5) * 0.1]]);
  }

  // ---- Au loin : des rangées d'arbres géants qui se perdent dans la brume
  for (let i = 0; i < 26; i++) {
    const row = i % 3;
    const z = -26 - row * 26 - R() * 12;
    const x = (i - 12.5) * (5.6 + row * 4) + (R() - 0.5) * 6;
    const h = 24 + R() * 16 + row * 8;
    const r = 1.1 + R() * 0.9 + row * 0.4;
    const c = ['#5b6247', '#76825d', '#94a378'][row];
    const f = [['#3f7f49', '#56985a', '#74b06a'], ['#6da36c', '#83b57c', '#9ac68c'], ['#97c08f', '#a8cd9c', '#bad9aa']][row];
    parts.push([new THREE.CylinderGeometry(0.6, 1, 1, 7), c, [x, h / 2 - 12, z], [r, h, r], [0, i, 0], true]);
    for (let q = 0; q < 5; q++) parts.push([BLOB[q % 3], (a, b) => f[b > 0.45 ? 2 : b > -0.25 ? 1 : 0], [x + (R() - 0.5) * 9, h - 14 + (R() - 0.2) * 7, z - R() * 3], [5 + R() * 3.5, 3.4 + R() * 2, 4], [0, q, 0], true]);
  }

  const wood = new THREE.Mesh(merge(parts), paintMat);
  wood.receiveShadow = true;
  g.add(wood);

  const { mesh: leaf, wind } = makeLeaves(leaves, R);
  g.add(leaf);

  const mush = S.mushrooms.map((q) => makeMushroom(q, !q.poison, !!q.poison));
  for (const m of mush) g.add(m.g);
  const crowd = makeCrowd(g, [[-9, -1, -20, 0.2], [9, -1, -20, -0.2]], '#3f8a4c');
  const motes = makeMotes(['#d8ef7a', '#fff0b0', '#8fc95a'], [0, 9, 0], [36, 26, 12], 1);
  g.add(motes);
  return {
    group: g,
    cheer: crowd.cheer,
    spring: (i) => mush[i].spring(),
    update(dt, t, f) {
      wind.value = REDUCED ? 0 : t;
      for (const m of mush) m.update(f, dt, t);
      crowd.update(dt, t);
      motes.material.uniforms.time.value = t;
    },
  };
}
