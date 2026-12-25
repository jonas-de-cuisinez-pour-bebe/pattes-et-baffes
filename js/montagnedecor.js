// Décor de la montagne : deux pics enneigés, le dahu et ses deux pattes courtes, les nuages, la plante carnivore.
// D'après un dessin. Tout ce qui est fixe tient en un maillage ; seuls le dahu, la plante et les nuages bougent.
import { objet } from './beau/formes.js';
import * as THREE from '../vendor/three.module.min.js';
import { peinture } from './beau/matieres.js';
import { merge, paintMat, makeMotes, makeCrowd } from './details.js';
import { cap, chemin, coulee, GRONDE, SORT, TOUR, VISE, MORD, MACHE } from './montagne.js';

// Les nuages restent bien blancs, même à l'ombre
const blanc = peinture({ vertexColors: true, emissive: '#8b93a1' });
const REDUCED = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const rng = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const BOX = new THREE.BoxGeometry(1, 1, 1);
const BALL = new THREE.SphereGeometry(1, 16, 12);
const PETIT = new THREE.SphereGeometry(1, 8, 6);
const ROCK = new THREE.IcosahedronGeometry(1, 0);
const CONE = new THREE.ConeGeometry(1, 1, 7);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 10);

// Une dalle de rocher aux coins ronds : dessus à y = 0, plus étroite dessous
function dalle(hw, hd, h, seed) {
  const g = new THREE.CylinderGeometry(1, 0.8, h, 40, 2);
  const p = g.attributes.position;
  const R = rng(seed);
  const bosse = Array.from({ length: 41 }, () => R());
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const z = p.getZ(i);
    const y = p.getY(i) - h / 2;
    const r = Math.hypot(x, z);
    if (r > 1e-4) {
      const c = x / r;
      const s = z / r;
      const k = 1 / (Math.abs(c) ** 5 + Math.abs(s) ** 5) ** 0.2;
      const n = y < -0.01 ? 1 - 0.1 * bosse[Math.round(((Math.atan2(s, c) + Math.PI) / (2 * Math.PI)) * 40)] : 1;
      p.setXYZ(i, x * k * hw * n, y, z * k * hd * n);
    } else p.setY(i, y);
  }
  g.computeVertexNormals();
  return g;
}

// Un pic taillé à la serpe, la neige coule par endroits
function pic(r, h, seed) {
  const g = new THREE.ConeGeometry(1, 1, 13, 9);
  const p = g.attributes.position;
  const R = rng(seed);
  const n = {};
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i) + 0.5;
    const z = p.getZ(i);
    const key = `${Math.round(x * 1e3)},${Math.round(y * 1e3)},${Math.round(z * 1e3)}`;
    n[key] ??= [R() - 0.5, R() - 0.5, R() - 0.5];
    const [a, b, c] = n[key];
    const k = y > 0.97 || y < 0.02 ? 0 : 1;
    p.setXYZ(i, (x + a * 0.13 * k) * r, (y + b * 0.05 * k) * h, (z + c * 0.13 * k) * r);
  }
  return g;
}
const roche = (h) => (x, y, z) => {
  const u = y / h + 0.05 * Math.sin(x * 2.3 + z) + 0.04 * Math.sin(x * 5.1);
  if (u > 0.6) return '#ffffff';
  const v = Math.sin(x * 3.7 + y * 1.3) + Math.sin(z * 4.1 - y * 2.1);
  return v > 0.7 ? '#c6ccd8' : v > -0.4 ? '#b3bac9' : '#a0a8b9';
};

function sapin(out, x, y, z, s, k) {
  out.push([CYL, '#7a5434', [x, y + 0.25 * s, z], [0.13 * s, 0.5 * s, 0.13 * s]]);
  for (let i = 0; i < 3; i++) out.push([CONE, ['#2f7d4e', '#3a8d57', '#469c62'][(i + k) % 3], [x, y + (0.9 + i * 0.6) * s, z], [(0.85 - i * 0.2) * s, 1.05 * s, (0.85 - i * 0.2) * s], [0, i + k, 0], true]);
}

// Un nuage dont le dessus plat arrive à y = 0, demi-largeur hw
function nuage(hw, seed, visage) {
  const R = rng(seed);
  const out = [];
  const n = hw > 1.5 ? 6 : 4;
  const s = hw > 1.5 ? 0.62 : 0.46;
  for (let i = 0; i < n; i++) {
    const x = ((i + 0.5) / n - 0.5) * 2 * (hw - s * 0.35);
    const m = 1 - 0.45 * Math.abs(x / hw);
    const r = s * (0.9 + 0.35 * m + R() * 0.12);
    out.push([BALL, (a, b) => (b > -0.3 ? '#ffffff' : '#dbe8f8'), [x, -r * 0.92 + 0.08, visage ? 0 : (i % 2 ? 0.28 : -0.22) * s], [r * 1.15, r, r * 1.05]]);
    out.push([BALL, '#eef5fd', [x * 0.9, -r * 1.15, -0.45 * s], r * 0.8]);
  }
  if (visage) {
    for (const k of [-1, 1]) {
      out.push([PETIT, '#23202b', [k * 0.4, -0.5, 0.9], [0.14, 0.21, 0.08]]);
      out.push([PETIT, '#ffffff', [k * 0.4 + 0.04, -0.42, 0.97], 0.05]);
      out.push([PETIT, '#ffb3bd', [k * 0.74, -0.8, 0.86], [0.16, 0.1, 0.06]]);
    }
    out.push([new THREE.TorusGeometry(0.22, 0.05, 6, 12, Math.PI), '#23202b', [0, -0.72, 0.95], 1, [0, 0, Math.PI]]);
  }
  return merge(out);
}

function makeDahu(...a) { return objet(makeDahu0)(...a); }
function makeDahu0() {
  const g = new THREE.Group();
  const corps = new THREE.Group();
  g.add(corps);
  const POIL = '#8a5a34';
  const CLAIR = '#c99763';
  const NOIR = '#2b2028';
  corps.add(new THREE.Mesh(merge([
    [BALL, (x, y) => (y < -0.45 ? CLAIR : POIL), [0, 0, 0], [0.98, 0.6, 0.55]],
    [BALL, POIL, [0.62, 0.3, 0], [0.42, 0.5, 0.36], [0, 0, -0.5]],
    [BALL, CLAIR, [0.72, 0.05, 0], [0.3, 0.42, 0.3]],
    [PETIT, CLAIR, [-0.98, 0.2, 0], [0.16, 0.24, 0.13], [0, 0, 0.6]],
    // Le collier et sa cloche
    [new THREE.TorusGeometry(0.4, 0.06, 6, 18), '#d8322a', [0.74, 0.42, 0], [1, 1, 1], [0, Math.PI / 2, 0.5]],
    [new THREE.CylinderGeometry(0.1, 0.19, 0.27, 9), '#ffd23a', [1.04, 0.02, 0]],
    [PETIT, '#7a5a12', [1.04, -0.14, 0], 0.06],
  ]), paintMat));
  // La tête, souriante, et les deux grandes cornes annelées
  const tete = new THREE.Group();
  tete.position.set(0.92, 0.72, 0);
  corps.add(tete);
  const t = [
    [BALL, POIL, [0.12, 0.12, 0], [0.42, 0.4, 0.36]],
    [BALL, CLAIR, [0.46, -0.02, 0], [0.32, 0.25, 0.26]],
    [PETIT, NOIR, [0.76, 0.06, 0], [0.08, 0.09, 0.13]],
    [PETIT, CLAIR, [0.38, -0.3, 0], [0.09, 0.2, 0.08]],
  ];
  for (const k of [-1, 1]) {
    t.push([PETIT, '#ffffff', [0.36, 0.24, k * 0.24], [0.13, 0.15, 0.12]]);
    t.push([PETIT, NOIR, [0.44, 0.24, k * 0.3], [0.07, 0.09, 0.07]]);
    t.push([BOX, NOIR, [0.36, 0.42, k * 0.26], [0.26, 0.05, 0.1], [0, 0, -0.4]]);
    t.push([PETIT, POIL, [-0.1, 0.3, k * 0.4], [0.1, 0.07, 0.22], [k * 0.4, 0, 0]]);
    t.push([new THREE.TorusGeometry(0.13, 0.025, 5, 9, 1.6), NOIR, [0.58, -0.05, k * 0.2], 1, [0, k * 0.5, -2.3]]);
    // Chaque corne : un grand arc vers l'avant, un anneau noir sur deux
    let x = 0.1;
    let y = 0.42;
    let a = 2.05;
    for (let i = 0; i < 15; i++) {
      const r = 0.15 - i * 0.0075;
      const l = 0.112;
      t.push([new THREE.CylinderGeometry(r * (i % 2 ? 1.12 : 0.92), r * (i % 2 ? 1.15 : 1), l, 8), i % 2 ? NOIR : '#e8d2a4', [x + (Math.cos(a) * l) / 2, y + (Math.sin(a) * l) / 2, k * (0.17 + i * 0.014)], 1, [0, 0, a - Math.PI / 2]]);
      x += Math.cos(a) * l;
      y += Math.sin(a) * l;
      a -= 0.1;
    }
    t.push([CONE, '#f6ead0', [x + Math.cos(a) * 0.09, y + Math.sin(a) * 0.09, k * 0.38], [0.035, 0.24, 0.035], [0, 0, a - Math.PI / 2]]);
  }
  tete.add(new THREE.Mesh(merge(t), paintMat));
  // Quatre pattes : celles du côté de la montagne sont deux fois plus courtes
  const pattes = [];
  for (const [x, z, ph] of [[0.55, 0.36, 0], [-0.55, 0.36, 2.6], [0.55, -0.36, 0.7], [-0.55, -0.36, 3.3]]) {
    const L = z > 0 ? 1.15 : 0.48;
    const p = new THREE.Group();
    p.add(new THREE.Mesh(merge([
      [CYL, POIL, [0, -L * 0.42, 0], [0.15, L * 0.85, 0.15]],
      [BALL, POIL, [0, -0.02, 0], [0.22, 0.26, 0.2]],
      [CYL, NOIR, [0.03, -L * 0.93, 0], [0.17, L * 0.16 + 0.03, 0.16]],
    ]), paintMat));
    g.add(p);
    pattes.push({ p, x, z, L, ph });
  }
  g.traverse((o) => (o.castShadow = true));
  return { g, corps, tete, pattes };
}

function makeMarmotte(...a) { return objet(makeMarmotte0)(...a); }
function makeMarmotte0() {
  const POIL = '#a9743f';
  const CLAIR = '#e8c48f';
  const NOIR = '#2b2028';
  const p = [
    [BALL, (x, y, z) => (z > 0.55 ? CLAIR : POIL), [0, 0.42, 0], [0.32, 0.45, 0.28]],
    [BALL, POIL, [0, 0.92, 0.03], [0.25, 0.23, 0.23]],
    [PETIT, CLAIR, [0, 0.85, 0.22], [0.14, 0.11, 0.1]],
    [PETIT, NOIR, [0, 0.91, 0.32], [0.05, 0.04, 0.04]],
    [BOX, '#ffffff', [0, 0.76, 0.3], [0.09, 0.09, 0.03]],
  ];
  for (const k of [-1, 1]) {
    p.push([PETIT, '#ffffff', [k * 0.11, 1, 0.2], [0.065, 0.08, 0.05]], [PETIT, NOIR, [k * 0.105, 1, 0.25], [0.035, 0.05, 0.03]]);
    p.push([PETIT, POIL, [k * 0.2, 1.1, 0], [0.07, 0.07, 0.04]]);
    p.push([PETIT, POIL, [k * 0.2, 0.52, 0.2], [0.07, 0.17, 0.07]]);
    p.push([PETIT, NOIR, [k * 0.14, 0.04, 0.2], [0.1, 0.06, 0.16]]);
  }
  const m = new THREE.Mesh(merge(p), paintMat);
  m.castShadow = true;
  m.scale.setScalar(0.92);
  return m;
}

function makePlante(...a) { return objet(makePlante0)(...a); }
function makePlante0(D) {
  const g = new THREE.Group();
  const VERT = '#3fa04a';
  const Z = -1.35;
  const pot = [
    [new THREE.CylinderGeometry(0.85, 0.6, 1.05, 16), '#d8392e', [D.x, 0.53, Z]],
    [new THREE.CylinderGeometry(0.98, 0.95, 0.26, 16), '#ef5142', [D.x, 1.08, Z]],
    [new THREE.CylinderGeometry(0.84, 0.84, 0.04, 16), '#5b3a26', [D.x, 1.21, Z]],
  ];
  for (let i = 0; i < 5; i++) {
    const a = i * 1.26 + 0.3;
    pot.push([PETIT, i % 2 ? VERT : '#56b85a', [D.x + Math.cos(a) * 0.75, 1.45, Z + Math.sin(a) * 0.5], [0.55, 0.07, 0.24], [0, -a, 0.35]]);
  }
  // Une tête de mort sur le pot : on est prévenu
  pot.push([PETIT, '#fff6e6', [D.x, 0.62, Z + 0.74], [0.2, 0.19, 0.08]], [BOX, '#fff6e6', [D.x, 0.44, Z + 0.72], [0.18, 0.12, 0.08]]);
  for (const k of [-1, 1]) pot.push([PETIT, '#2b1420', [D.x + k * 0.075, 0.63, Z + 0.81], [0.05, 0.055, 0.03]]);
  const fixe = new THREE.Mesh(merge(pot), paintMat);
  fixe.castShadow = true;
  g.add(fixe);
  const N = 26;
  const tige = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 9, 7), peinture({ color: '#4bb052' }), N);
  tige.frustumCulled = false;
  g.add(tige);
  // La tête : deux mâchoires, vert pomme derrière, rouge à pois, violet dedans
  const tete = new THREE.Group();
  g.add(tete);
  const R = D.r * 1.1;
  const machoire = (haut) => {
    const m = [
      [new THREE.SphereGeometry(1, 18, 9, 0, Math.PI * 2, 0, Math.PI / 2), (x, y, z) => (Math.sin(x * 7 + 1) * Math.sin(z * 7) * Math.sin(y * 6 + 1) > 0.3 ? '#ffd9d2' : '#e0342f'), [0, 0, 0], R],
      [new THREE.CircleGeometry(1, 18), '#7b2ba8', [0, 0.01, 0], R * 0.96, [Math.PI / 2, 0, 0]],
      [new THREE.TorusGeometry(1, 0.085, 7, 20), '#ff6a55', [0, 0, 0], R, [Math.PI / 2, 0, 0]],
    ];
    for (let i = 0; i < 9; i++) {
      const a = -1.45 + i * 0.36;
      m.push([new THREE.ConeGeometry(0.1, 0.3, 5), '#fffdf2', [Math.cos(a) * R * 0.92, -0.13, Math.sin(a) * R * 0.92], 1, [Math.PI, 0, 0]]);
    }
    if (haut) for (const k of [-1, 1]) m.push([PETIT, '#fff8c8', [R * 0.45, R * 0.72, k * R * 0.42], 0.17], [PETIT, '#2b1420', [R * 0.6, R * 0.75, k * R * 0.42], [0.07, 0.11, 0.07]], [BOX, '#8f1c1c', [R * 0.52, R * 0.93, k * R * 0.4], [0.36, 0.07, 0.16], [0, 0, -0.5]]);
    else m.push([PETIT, '#ff7fb0', [R * 0.4, -0.08, 0], [0.42, 0.06, 0.22]]);
    const o = new THREE.Mesh(merge(m), paintMat);
    o.castShadow = true;
    return o;
  };
  const H = machoire(true);
  const B = new THREE.Group();
  const b = machoire(false);
  b.rotation.x = Math.PI;
  B.add(b);
  tete.add(H, B);
  return { g, tige, tete, H, B, N, Z };
}

export function makeMontagne(S) {
  const g = new THREE.Group();
  const D = S.montagne;
  const R = rng(4242);
  const solide = [];
  // ---- Le sol orangé, comme sur le dessin, posé sur les nuages
  const sol = S.blocks[0];
  const hw = (sol.R - sol.L) / 2;
  solide.push([dalle(hw + 0.15, 5.6, 1.1, 5), (x, y, z) => (y > -0.05 ? (Math.sin(x * 1.7 + z) + Math.sin(z * 2.3 - x) > 0.9 ? '#f2a24c' : '#ee9238') : y > -0.6 ? '#d9762a' : '#b45c2c'), [0, 0, -3.2], 1, [0, 0, 0], false, 'terre']);
  for (let i = 0; i < 26; i++) {
    const x = (R() - 0.5) * 2 * (hw - 1.4);
    const k = 1 - (x / hw) ** 2 * 0.6;
    solide.push([ROCK, ['#a8623a', '#94533a', '#bd7443'][i % 3], [x, -1.5 - R() * 1.6 * k, -3.2 + (R() - 0.5) * 6], [1.7 + R(), 1.3 + R() * 1.7 * k, 1.5 + R()], [R() * 3, R() * 3, 0], true]);
  }
  // ---- Les montagnes, aplaties pour laisser la place de se battre devant, et leurs paliers
  D.monts.forEach((m, i) => {
    solide.push([pic(m.r + 0.5, m.h + 1.5, 31 + i * 17), roche(m.h + 1.5), [m.x, 0, m.z], [1, 1, 0.5], [0, 0, 0], true, 'roche']);
  });
  for (const s of S.plates) {
    const m = D.monts[s.mont];
    const w = (s.R - s.L) / 2;
    const x = (s.L + s.R) / 2;
    if (s.top) {
      solide.push([dalle(w + 0.12, 3.7, 0.6, 9 + s.mont), '#ffffff', [x, s.y, m.z], 1, [0, 0, 0], false, 'neige']);
      solide.push([ROCK, '#eaf2fb', [x, s.y - 1.1, -1.8], [w * 0.95, 1.25, 2.1], [0, x, 0], true]);
      for (let i = 0; i < 5; i++) solide.push([CONE, '#e4f1ff', [x - w + 0.25 + (i * (w * 2 - 0.5)) / 4, s.y - 0.72, 0.7], [0.09, 0.35 + (i % 3) * 0.16, 0.09], [Math.PI, 0, 0]]);
      continue;
    }
    // Un sentier qui fait le tour : le dahu y passe devant comme derrière
    solide.push([dalle(w + 0.1, 3.7, 0.75, 40 + s.y), (a, b) => (b > -0.04 ? '#e3a35a' : b > -0.35 ? '#b6bdcb' : '#98a1b3'), [x, s.y, m.z], 1, [0, 0, 0], false, 'terre']);
    for (let i = 0; i < 7; i++) solide.push([ROCK, ['#adb5c4', '#9ba4b6', '#bcc3cf'][i % 3], [x + (i / 6 - 0.5) * 2 * (w - 0.7), s.y - 0.8, 0.1 - R() * 0.7], [0.65, 0.4 + R() * 0.35, 0.6], [R() * 3, R() * 3, 0], true]);
    for (let i = 0; i < 6; i++) solide.push([CONE, i % 2 ? '#6fae4c' : '#86c25a', [x - w + 0.2 + R() * 2 * (w - 0.2), s.y + 0.1, 0.72 - R() * 0.15], [0.05, 0.26, 0.05], [0, 0, (R() - 0.5) * 0.7]]);
  }
  // ---- Sapins, chalet, barrière, fleurs et panneau
  const deco = [];
  [[-14.3, -4.6, 1.5], [-13, -7.6, 1.9], [14.8, -7, 1.6], [10.2, -8, 2], [0.8, -7.9, 1.7], [-2.6, -8, 1.9], [12.6, -8.2, 1.5]].forEach(([x, z, s], i) => sapin(deco, x, 0, z, s, i));
  const C = [13, 0, -4.6];
  deco.push([BOX, '#9a6238', [C[0], 0.9, C[2]], [2.5, 1.8, 1.8], [0, 0, 0], false, 'bois'], [BOX, '#c9c2b8', [C[0], 0.25, C[2]], [2.6, 0.5, 1.9]]);
  for (const k of [-1, 1]) deco.push([BOX, '#6d3d25', [C[0] + k * 0.78, 2.35, C[2]], [2, 0.16, 2.4], [0, 0, -k * 0.62]], [BOX, '#ffffff', [C[0] + k * 0.72, 2.5, C[2]], [1.6, 0.14, 2.3], [0, 0, -k * 0.62]], [BOX, '#ffe08a', [C[0] + k * 0.75, 1.15, C[2] + 0.91], [0.5, 0.5, 0.04]], [BOX, '#d8392e', [C[0] + k * 0.75, 0.82, C[2] + 0.98], [0.62, 0.14, 0.16]]);
  deco.push([BOX, '#9a6238', [C[0], 2.1, C[2]], [1.35, 0.9, 1.75], [0, 0, 0], false, 'bois'], [BOX, '#5a3320', [C[0], 0.85, C[2] + 0.91], [0.55, 1.1, 0.05]], [BOX, '#a39a90', [C[0] + 0.7, 3, C[2] - 0.4], [0.35, 0.9, 0.35]]);
  for (let i = 0; i < 6; i++) deco.push([BOX, '#a9764a', [11.2 + i * 0.76, 0.4, -1.9], [0.12, 0.85, 0.12]]);
  deco.push([BOX, '#b98556', [13.1, 0.6, -1.86], [4, 0.1, 0.06]], [BOX, '#b98556', [13.1, 0.32, -1.86], [4, 0.1, 0.06]]);
  for (let i = 0; i < 46; i++) {
    const x = (R() - 0.5) * 2 * (hw - 0.6);
    const z = R() < 0.5 ? 1.1 + R() * 0.9 : -1.9 - R() * 3;
    if (i % 3) deco.push([CONE, i % 2 ? '#7fb84e' : '#5f9f45', [x, 0.13, z], [0.05, 0.28, 0.05], [0, 0, (R() - 0.5) * 0.8]]);
    else deco.push([PETIT, i % 2 ? '#ffffff' : '#ff6f91', [x, 0.2, z], [0.11, 0.06, 0.11]], [PETIT, '#ffd23a', [x, 0.25, z], 0.045]);
  }
  // Le panneau « attention, dahu » : un triangle jaune au bord du sentier
  const PX = -13.4;
  deco.push([CYL, '#8f98a8', [PX, 0.75, -1.5], [0.06, 1.5, 0.06]]);
  // L'ordre est écrit : sinon merge garde celui de la dernière pièce qui en a donné un
  const tri = new THREE.CylinderGeometry(0.72, 0.72, 0.07, 3);
  deco.push([tri, '#0b0b0f', [PX, 1.62, -1.46], 1.25, [Math.PI / 2, Math.PI, 0, 'XYZ']], [tri, '#ffd400', [PX, 1.62, -1.42], 1.06, [Math.PI / 2, Math.PI, 0, 'XYZ']]);
  deco.push([PETIT, '#0b0b0f', [PX - 0.03, 1.66, -1.36], [0.23, 0.13, 0.03]], [PETIT, '#0b0b0f', [PX + 0.2, 1.8, -1.36], [0.09, 0.08, 0.03]], [BOX, '#0b0b0f', [PX + 0.13, 1.97, -1.36], [0.03, 0.24, 0.03], [0, 0, 0.35]]);
  for (const [x, l] of [[-0.18, 0.2], [-0.08, 0.1], [0.05, 0.2], [0.14, 0.1]]) deco.push([BOX, '#0b0b0f', [PX + x, 1.56 - l / 2, -1.36], [0.035, l, 0.03]]);
  // Les trous des marmottes
  for (const x of D.marmottes) {
    deco.push([CYL, '#3a2218', [x, 0.03, 0.1], [0.42, 0.05, 0.34]]);
    for (let i = 0; i < 9; i++) deco.push([ROCK, i % 2 ? '#c4742f' : '#a85f28', [x + Math.cos(i * 0.7) * 0.5, 0.05, 0.1 + Math.sin(i * 0.7) * 0.4], [0.17, 0.12, 0.15], [i, i * 2, 0], true]);
  }
  const base = new THREE.Mesh(merge(solide), paintMat);
  base.castShadow = base.receiveShadow = true;
  const dm = new THREE.Mesh(merge(deco), paintMat);
  dm.castShadow = dm.receiveShadow = true;
  g.add(base, dm);
  // ---- Au loin : la chaîne de montagnes
  const loin = [];
  for (let i = 0; i < 13; i++) {
    const x = -66 + i * 11 + R() * 4;
    const h = 15 + R() * 13;
    loin.push([pic(8.5 + R() * 4, h, 100 + i), (a, b, c) => (b / h + 0.06 * Math.sin(a * 1.3 + c) > 0.6 ? '#f4faff' : Math.sin(a + b) > 0 ? '#93a9cf' : '#839bc4'), [x, -11, -52 - (i % 3) * 8], 1, [0, 0, 0], true, { m: 'roche', e: 0.22 }]);
  }
  g.add(new THREE.Mesh(merge(loin), paintMat));
  // ---- Le soleil du dessin, en haut à gauche
  const soleil = new THREE.Group();
  const jaune = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, toneMapped: false });
  soleil.add(new THREE.Mesh(merge([[BALL, '#ffd92e', [0, 0, 0], [3, 3, 1]]]), jaune));
  const rs = [];
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    rs.push([CONE, i % 2 ? '#ffb52a' : '#ffd92e', [Math.cos(a) * 4.2, Math.sin(a) * 4.2, 0], [0.42, i % 2 ? 1.3 : 2, 0.3], [0, 0, a - Math.PI / 2]]);
  }
  const rayons = new THREE.Mesh(merge(rs), jaune);
  soleil.add(rayons);
  soleil.position.set(-22, 22, -42);
  g.add(soleil);

  const nuages = D.clouds.map((c, i) => {
    const m = new THREE.Mesh(nuage(c.hw, 11 + i * 7, i === 7), blanc);
    m.position.set(c.x, c.y, 0);
    m.castShadow = true;
    g.add(m);
    return { m, c, k: 1, t: 0 };
  });
  const dahu = makeDahu();
  dahu.g.scale.setScalar(0.94);
  g.add(dahu.g);
  const pl = makePlante(D.plante);
  g.add(pl.g);
  const marmottes = D.marmottes.map((x) => {
    const m = makeMarmotte();
    m.position.set(x, 0, 0.1);
    m.visible = false;
    g.add(m);
    return m;
  });
  // La neige de l'avalanche : des boules serrées, posées le long de la pente
  const NB = 64;
  const boules = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), peinture({ color: '#ffffff', emissive: '#8b93a1' }), NB);
  boules.frustumCulled = false;
  boules.castShadow = true;
  boules.visible = false;
  g.add(boules);
  const grains = Array.from({ length: NB }, (_, i) => ({ d: (i / NB) ** 1.15 * D.avalanche.long, x: (R() - 0.5) * 1.5, y: (R() - 0.5) * 1.4, z: (R() - 0.5) * 1.8, r: 0.45 + R() * 0.5, p: R() * 6.3 }));
  const foule = makeCrowd(g, [[-20.5, -3, -16, 0.3], [20.5, -3, -16, -0.3]], '#d8392e');
  const pollen = makeMotes(['#ffffff', '#ffe9a8'], [0, 5, 1], [34, 16, 8], 0.4);
  g.add(pollen);

  const M4 = new THREE.Matrix4();
  const flat = (v, k) => (REDUCED ? 0 : Math.sin(v) * k);
  return {
    group: g,
    cheer: foule.cheer,
    spring(i) {
      nuages[i].t = 1;
    },
    update(dt, t, f, tide, sim, alpha = 0) {
      foule.update(dt, t);
      pollen.material.uniforms.time.value = t;
      if (!REDUCED) rayons.rotation.z = t * 0.1;
      const M = sim && sim.montagne;
      nuages.forEach((n, i) => {
        const off = M && M.clouds[i].off > 0;
        n.t = Math.max(0, n.t - dt * 7);
        n.k = off ? Math.max(0, n.k - dt * 7) : Math.min(1, n.k + dt * 3.5);
        n.m.visible = n.k > 0.01;
        const s = n.k * (1 + 0.25 * Math.sin(n.k * Math.PI));
        n.m.scale.set(s * (1 + n.t * 0.15), s * (1 - n.t * 0.35), s);
        n.m.position.y = n.c.y + flat(t * 1.1 + i * 1.7, 0.05);
      });
      // ---- Le dahu galope
      const w = (2 * Math.PI) / TOUR;
      const a = M ? M.dahu.a + (alpha - 1) * w : ((t * 60 * w) % (2 * Math.PI)) - Math.PI;
      const tour = M ? M.dahu.n : Math.floor((t * 60) / TOUR);
      const P = chemin(D.dahu, a, tour);
      dahu.g.position.set(P.x, P.y, P.z);
      dahu.g.rotation.set(0, cap(D.dahu, a, tour), 0);
      const ph = f * 0.42;
      const saute = Math.abs(Math.sin(ph / 2)) * 0.16;
      // Pattes courtes côté montagne : il penche, toujours du même côté
      dahu.corps.position.y = 1.12 + saute;
      dahu.corps.rotation.set(-0.3, 0, Math.sin(ph) * 0.07);
      const vise = clamp((Math.cos(a) - 0.2) * 2.4, 0, 1);
      dahu.tete.position.set(0.92 + 0.12 * vise, 0.72 - 0.38 * vise, 0);
      dahu.tete.rotation.set(0.2 * vise, -0.4 * vise, -1.12 * vise + Math.sin(ph + 1) * 0.05);
      for (const q of dahu.pattes) {
        q.p.position.set(q.x, q.L + 0.02 + saute, q.z);
        // En plein bond : pattes tendues, devant et derrière
        q.p.rotation.z = P.bond > 0.4 ? Math.sign(q.x) * 1.1 : Math.sin(ph + q.ph) * (q.L > 0.8 ? 0.62 : 0.85);
      }
      // ---- Les marmottes
      marmottes.forEach((m, i) => {
        const Q = M ? M.marmottes[i] : { mode: 'dehors', t: 99, x: D.marmottes[i], y: 0, siffle: 0 };
        const h = Q.mode === 'trou' ? clamp(1 - (Q.t + alpha) / 9, 0, 1) : Q.mode === 'dehors' ? clamp((Q.t + alpha) / SORT, 0, 1) : 1;
        m.visible = h > 0.02 && (Q.mode !== 'trou' || Q.t < 9);
        if (!m.visible) return;
        const vole = Q.mode === 'vole';
        m.position.set(Q.x + (vole ? (Q.vx * alpha) / 60 : 0), Q.y - (1 - h) * 1.25, 0.1);
        // En sifflant, elle se dresse et tremble
        const s = Q.siffle > 0 ? 1 : 0;
        m.scale.set(0.92 - s * 0.08, 0.92 + s * (0.16 + 0.05 * Math.sin(t * 40)), 0.92 - s * 0.08);
        m.rotation.set(0, vole ? 0 : flat(t * 1.3 + i * 2, 0.7) * (1 - s), vole ? -Math.sign(Q.vx) * Q.t * 0.35 : 0);
      });
      // ---- L'avalanche
      const V = M ? M.neige : null;
      boules.visible = !!V && V.mode !== 'calme';
      if (boules.visible) {
        const { pts } = D.avalanche.pentes[V.k];
        const gronde = V.mode === 'gronde';
        const gros = gronde ? clamp((V.t + alpha) / GRONDE, 0, 1) : 1;
        const s = V.s + (alpha * D.avalanche.v) / 60;
        grains.forEach((b, i) => {
          const [x, y] = coulee(pts, gronde ? 0 : Math.max(0, s - b.d));
          const u = gronde ? 0.6 : 1;
          const saut = gronde ? Math.sin(t * 45 + b.p) * 0.05 * gros : Math.abs(Math.sin(s * 1.1 + b.p)) * 0.55;
          const fini = !gronde && s < b.d ? 0.6 : 1;
          const r = b.r * (1 - (0.35 * b.d) / D.avalanche.long) * gros * fini;
          M4.makeScale(r, r, r).setPosition(x + b.x * u, y + b.y * u * 0.7 + saut, -0.2 + b.z * u);
          boules.setMatrixAt(i, M4);
        });
        boules.instanceMatrix.needsUpdate = true;
      }
      // ---- La plante
      const Q = M ? M.plante : { mode: 'idle', t: 0, dir: 1, x: D.plante.x + flat(t * 2, 0.3), y: D.plante.h };
      const q = Q.t + alpha;
      const ouvre = Q.mode === 'vise' ? 0.2 + 0.75 * clamp(q / VISE, 0, 1) : Q.mode === 'mord' ? 0.95 * (1 - clamp((q - MORD + 4) / 4, 0, 1)) : Q.mode === 'mache' && q < MACHE - 20 ? 0.14 + 0.14 * Math.sin(q * 0.5) : 0.16 + flat(t * 2.1, 0.07);
      pl.tete.position.set(Q.x, Q.y, 0.1);
      pl.H.rotation.z = ouvre;
      pl.B.rotation.z = -ouvre * 0.8;
      // Elle se tourne un peu vers nous, du côté qu'elle vise
      const cote = Q.dir > 0 ? -0.55 : Math.PI + 0.55;
      const penche = Q.mode === 'mord' || (Q.mode === 'mache' && q < 14) ? Math.atan2(Q.ty - 1.4, Math.abs(Q.tx - D.plante.x) + 0.5) * 0.6 : 0;
      pl.tete.rotation.set(0, cote, penche + flat(t * 1.6, 0.06));
      const bx = Q.x - Math.cos(cote) * 0.5;
      for (let i = 0; i < pl.N; i++) {
        const u = i / (pl.N - 1);
        const v = 1 - u;
        const my = Math.max(2.6, Q.y * 0.9);
        const x = v * v * D.plante.x + 2 * u * v * (D.plante.x - (Q.x - D.plante.x) * 0.5) + u * u * bx;
        const y = v * v * 1.2 + 2 * u * v * my + u * u * Q.y;
        const z = pl.Z * v * v + 2 * u * v * -0.9 - u * u * 0.2;
        const r = 0.2 - 0.03 * u;
        M4.makeScale(r, r * 1.25, r).setPosition(x, y, z);
        pl.tige.setMatrixAt(i, M4);
      }
      pl.tige.instanceMatrix.needsUpdate = true;
    },
  };
}
