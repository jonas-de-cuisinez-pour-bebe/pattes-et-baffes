// Costumes des boss : robe et bâton du vieux sorcier, armure de cuir du Père Noël, cornes et cape du Martien,
// tentacules et manteau du capitaine fantôme. Presque tout se fond dans la peau du bonhomme (« pose », mii.js) ;
// seul ce qui brille est à part (deux petits maillages par boss).

import * as THREE from '../vendor/three.module.min.js';
import { merge } from './details.js';
import { effile, tour } from './accessoires.js';

const { sin, cos, PI, abs, max, min } = Math;
const mix = (a, b, k) => a + (b - a) * k;
const step = (a, b, x) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const BOULE = new THREE.SphereGeometry(1, 16, 12);
const PETITE = new THREE.SphereGeometry(1, 9, 7);
const CONE = new THREE.ConeGeometry(1, 1, 10);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 16);
const BOX = new THREE.BoxGeometry(1, 1, 1);
const TORE = new THREE.TorusGeometry(1, 0.16, 8, 26);

// Bas de manteau ou de robe : chaque moitié suit sa jambe. ouvert : fendu devant
function jupe({ pose, car1 }, coul, { bas, evase, ouvert = 0, bord = null }) {
  const nu = 40;
  const nv = 10;
  const p = [];
  const idx = [];
  const X = 0.105 * mix(1, car1, 0.6);
  for (let j = 0; j <= nv; j++) {
    const k = j / nv;
    const y = mix(0.1, bas, k);
    const r = 0.196 * mix(1, car1, 0.8) + 0.01 + evase * k;
    for (let i = 0; i <= nu; i++) {
      const a = mix(ouvert * (0.3 + 0.7 * k), PI * 2 - ouvert * (0.3 + 0.7 * k), i / nu);
      const w = 1 + 0.05 * k * sin(a * 9);
      p.push(sin(a) * r * 1.14 * w - X, y - 0.015, cos(a) * r * 0.98 * w);
    }
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * (nu + 1) + i;
    idx.push(a, a + nu + 1, a + 1, a + 1, a + nu + 1, a + nu + 2);
    idx.push(a, a + 1, a + nu + 1, a + 1, a + nu + 2, a + nu + 1); // l'envers aussi
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setIndex(idx.filter((_, i) => i % 12 < 6));
  g.computeVertexNormals();
  const N = g.attributes.normal;
  for (let i = 0; i < N.count; i++) if (N.getX(i) * (p[i * 3] + X) + N.getZ(i) * p[i * 3 + 2] < 0) N.setXYZ(i, -N.getX(i), -N.getY(i), -N.getZ(i));
  g.setIndex(idx);
  const c = new THREE.Color(coul);
  const b = new THREE.Color(bord || coul);
  pose(g, (x, y) => (y < bas + 0.035 ? b : c), 'legL', ['legR', (x) => step(-X + 0.09, -X - 0.09, x)]);
}

const epaule = (o, f) => { for (const s of [-1, 1]) f(s, s * (o.EP + 0.01), 0.45); };

const PARURES = {
  // Le gentil : une grande robe, une ceinture de corde
  sorcier(o) {
    const { pose, place, teinte, T } = o;
    jupe(o, T.haut_c, { bas: -0.36, evase: 0.09, bord: '#e0a83a' });
    pose(place(TORE, [0, 0.1, 0], [0.225, 0.19, 0.16], [PI / 2, 0, 0]), '#d9b46a', 'hips');
    pose(effile([[0.05, 0.1, 0.2], [0.07, 0, 0.23], [0.06, -0.12, 0.24]], () => 0.014, 10, 7), '#d9b46a', 'hips');
    pose(place(BOULE, [0.06, -0.13, 0.24], [0.024, 0.04, 0.024]), teinte('#d9b46a', -0.2), 'hips');
    return {};
  },

  // Costaud : fourrure, cuir, épaulières à pointes, cartouchière de boules de Noël
  noel(o) {
    const { pose, place, car1 } = o;
    const cuir = '#2a1c18';
    const fer = '#aab3bd';
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * PI * 2;
      pose(place(BOULE, [sin(a) * 0.19, 0.475 + 0.012 * cos(a * 5), cos(a) * 0.15], [0.068, 0.055, 0.062]), '#f7f2ea', 'upper');
    }
    // Ceinturon et boucle
    pose(tour([[1.0, 0.03], [1.07, 0.035], [1.08, 0.08], [1.07, 0.125], [1.0, 0.13]], 0.222 * car1, 0.178 * car1), cuir, 'hips');
    pose(place(BOX, [0, 0.08, 0.196 * car1], [0.14, 0.115, 0.03]), '#f0c040', 'hips');
    pose(place(BOX, [0, 0.08, 0.205 * car1], [0.08, 0.06, 0.03]), cuir, 'hips');
    // Bandoulière garnie de boules de Noël
    const B = [];
    for (let i = 0; i <= 10; i++) { const k = i / 10; const x = mix(-0.19, 0.19, k); B.push([x * car1, mix(0.14, 0.42, k), (0.215 - x * x * 1.6) * car1]); }
    pose(effile(B, () => 0.026, 20, 8), cuir, 'upper');
    [1, 3, 5, 7, 9].forEach((i, n) => pose(place(BOULE, [B[i][0], B[i][1], B[i][2] + 0.03], [0.036, 0.036, 0.036]), ['#e23a2e', '#2f9a4a', '#f0c040', '#3f7fe0', '#e23a2e'][n], 'upper'));
    epaule(o, (s, x, y) => {
      pose(place(BOULE, [x, y + 0.035, 0], [0.125, 0.085, 0.125], [0, 0, -s * 0.35]), cuir, 'upper');
      pose(place(TORE, [x + s * 0.03, y + 0.005, 0], [0.118, 0.118, 0.12], [PI / 2, s * 0.35, 0]), fer, 'upper');
      for (const [dx, dz, r] of [[0.02, 0, 0.35], [0.085, 0.045, 0.95], [0.085, -0.045, 0.95]]) pose(place(CONE, [x + s * dx, y + 0.13 - dx * 0.55, dz], [0.03, 0.11, 0.03], [dz * 6, 0, -s * r]), fer, 'upper');
    });
    for (const k of ['L', 'R']) {
      pose(place(CYL, [0, -0.115, 0.003], [0.073 * car1, 0.1, 0.073 * car1]), cuir, `fore${k}`);
      for (const a of [-0.9, 0, 0.9, 2.2, -2.2]) pose(place(CONE, [sin(a) * 0.09, -0.115, cos(a) * 0.09], [0.017, 0.05, 0.017], [PI / 2, a, 0]), fer, `fore${k}`);
      pose(place(CYL, [0, -0.13, -0.02], [0.108, 0.11, 0.108]), cuir, `shin${k}`);
      pose(place(TORE, [0, -0.07, -0.015], [0.115, 0.115, 0.2], [PI / 2, 0, 0]), '#f7f2ea', `shin${k}`);
    }
    return {};
  },

  // L'empereur de Mars : couronne de cornes, troisième œil, armure et cape
  martien(o) {
    const { pose, place, dehors, car1, LA, ex, ey, ez, er } = o;
    const noir = '#241b3a';
    const os = '#e9dcc0';
    const vif = '#ff3b5c';
    const G = { head: [], upper: [] };
    // Grandes cornes de côté, et une crête de pointes
    for (const s of [-1, 1]) {
      pose(effile([[s * LA * 0.72, 0.17, 0], [s * (LA + 0.13), 0.25, 0.01], [s * (LA + 0.21), 0.43, 0.05], [s * (LA + 0.1), 0.62, 0.12]], (t) => 0.078 * (1 - t) ** 0.8 + 0.004, 24, 12), (x, y) => new THREE.Color(noir).lerp(new THREE.Color(os), step(0.24, 0.5, y)), 'head');
      pose(effile([[s * LA * 0.86, -0.1, 0.02], [s * (LA + 0.1), -0.17, 0.05], [s * (LA + 0.1), -0.27, 0.13]], (t) => 0.045 * (1 - t) + 0.003, 14, 9), os, 'head');
    }
    for (let i = 0; i < 5; i++) {
      const a = mix(0.75, 2.5, i / 4);
      const q = dehors([0, sin(a), cos(a)], 0.05);
      pose(place(CONE, q, [0.042, 0.19 - abs(i - 1.5) * 0.02, 0.042], [PI / 2 - a, 0, 0]), noir, 'head');
    }
    // Troisième œil
    const q = dehors([0, 0.62, 0.78], 0.004);
    for (const s of [-1, 1]) G.head.push([PETITE, '#ffcf3a', [s * ex, ey, ez + er * 0.42], [er * 0.86, er * 0.7, er * 0.66]], [PETITE, '#7a0010', [s * ex, ey, ez + er * 0.98], [er * 0.14, er * 0.5, er * 0.16]]);
    pose(place(BOULE, q, [0.066, 0.05, 0.03], [-0.5, 0, 0]), noir, 'head');
    G.head.push([PETITE, '#ff2f4a', [q[0], q[1] + 0.004, q[2] + 0.016], [0.044, 0.034, 0.024], [-0.5, 0, 0]]);
    // Plastron, cœur d'énergie
    pose(place(BOULE, [0, 0.31, 0.045 * car1], [0.235 * car1, 0.16, 0.18 * car1]), noir, 'upper');
    for (const s of [-1, 1]) pose(place(BOULE, [s * 0.095 * car1, 0.355, 0.165 * car1], [0.1 * car1, 0.075, 0.07], [0, s * 0.3, s * 0.15]), '#3a2c5e', 'upper');
    for (let i = 0; i < 3; i++) pose(place(BOX, [0, 0.2 - i * 0.055, 0.2 * car1 - i * 0.006], [0.17 - i * 0.025, 0.036, 0.04]), '#3a2c5e', 'upper');
    pose(place(TORE, [0, 0.3, 0.232 * car1], [0.058, 0.058, 0.12]), os, 'upper');
    G.upper.push([PETITE, vif, [0, 0.3, 0.232 * car1], [0.046, 0.046, 0.022]]);
    epaule(o, (s, x, y) => {
      for (let i = 0; i < 3; i++) pose(place(BOULE, [x + s * (0.02 + i * 0.03), y + 0.06 - i * 0.045, 0], [0.135 - i * 0.012, 0.06, 0.14 - i * 0.01], [0, 0, -s * (0.35 + i * 0.25)]), i % 2 ? '#3a2c5e' : noir, 'upper');
      for (const [dz, h] of [[0, 0.24], [0.08, 0.15], [-0.08, 0.15]]) pose(effile([[x + s * 0.03, y + 0.08, dz], [x + s * 0.1, y + 0.08 + h * 0.6, dz * 1.3], [x + s * 0.07, y + 0.08 + h, dz * 1.5]], (t) => 0.036 * (1 - t) + 0.003, 12, 8), os, 'upper');
    });
    // Avant-bras : une lame d'os, comme sur le dessin du Martien
    for (const [k, s] of [['L', 1], ['R', -1]]) {
      pose(place(CYL, [0, -0.09, 0.002], [0.074 * car1, 0.13, 0.074 * car1]), noir, `fore${k}`);
      pose(effile([[s * 0.06, -0.12, -0.02], [s * 0.13, -0.05, -0.06], [s * 0.15, 0.09, -0.1]], (t) => 0.034 * (1 - t) + 0.003, 14, 8), os, `fore${k}`);
      pose(place(CYL, [0, -0.09, -0.012], [0.105, 0.17, 0.105]), noir, `shin${k}`);
      pose(place(CONE, [0, 0.02, 0.1], [0.045, 0.12, 0.045], [0.5, 0, 0]), os, `shin${k}`);
    }
    cape(o, '#7a1230', '#3b0a1c', -0.36);
    return G;
  },

  // Le capitaine fantôme : tentacules, manteau de galons, crâne à la ceinture
  pirate(o) {
    const { pose, place, dehors, car1, teinte, T, ex, ey, ez, er } = o;
    const nuit = '#141d2b';
    const or = '#d9a93a';
    const pale = '#d8f5e4';
    const G = { head: [], upper: [] };
    const peau = new THREE.Color(T.peau);
    const fonce = new THREE.Color('#1c5a58');
    // La barbe : onze tentacules
    for (let i = -5; i <= 5; i++) {
      const u = i / 5;
      const a = u * 1.25;
      const q = dehors([sin(a) * 0.86, -0.58 + 0.2 * abs(u), cos(a) * 0.86], -0.02);
      const L = 0.42 - 0.2 * abs(u) + 0.05 * (i % 2);
      const s = i === 0 ? 0.4 : Math.sign(i);
      const pts = [q, [q[0] * 1.12, q[1] - L * 0.35, q[2] + 0.07], [q[0] * 1.2 + s * 0.02, q[1] - L * 0.75, q[2] + 0.07], [q[0] * 1.25 + s * 0.075, q[1] - L, q[2] + 0.1], [q[0] * 1.25 + s * 0.13, q[1] - L * 0.9, q[2] + 0.13]];
      pose(effile(pts, (t) => mix(0.052, 0.01, t), 20, 9), (x, y) => peau.clone().lerp(fonce, step(q[1], q[1] - L * 0.7, y)), 'head');
      if (i % 2 === 0) for (const t of [0.25, 0.5]) pose(place(PETITE, [mix(q[0], q[0] * 1.2, t), q[1] - L * t * 1.05, q[2] + 0.075 + 0.045 * (1 - t)], [0.016, 0.016, 0.01]), '#bfe6cf', 'head');
    }
    for (const s of [-1, 1]) {
      const q = dehors([s * 0.12, -0.36, 0.93], 0.01);
      pose(effile([q, [s * 0.14, q[1] - 0.005, q[2] + 0.03], [s * 0.24, q[1] - 0.06, q[2]], [s * 0.31, q[1] + 0.02, q[2] - 0.03]], (t) => mix(0.034, 0.008, t), 16, 8), peau.clone().lerp(fonce, 0.35), 'head');
    }
    // L'œil valide brille
    const cote = T.oeil === 'gauche' ? -1 : 1;
    G.head.push([PETITE, '#8dffb0', [cote * ex, ey, ez + er * 0.55], [er * 0.75, er * 0.75, er * 0.55]]);
    // Coquillages et moules sur le chapeau et l'épaule
    for (const [x, y, z, r] of [[0.3, 0.27, 0.12, 0.03], [0.34, 0.25, 0.05, 0.024], [-0.28, 0.3, 0.14, 0.026]]) pose(place(CONE, [x, y, z], [r, r * 1.5, r]), '#cfc7b2', 'head');
    // Manteau : revers, galons, jupe longue fendue
    pose(tour([[1.0, 0.02], [1.05, 0.1], [1.08, 0.3], [1.02, 0.44], [0.75, 0.5]], 0.236 * car1, 0.19 * car1), nuit, 'upper');
    for (const s of [-1, 1]) {
      pose(effile([[s * 0.1, 0.49, 0.13], [s * 0.115, 0.36, 0.2 * car1], [s * 0.075, 0.2, 0.205 * car1], [s * 0.07, 0.05, 0.198 * car1]], () => 0.02, 18, 7), or, 'upper');
      for (let i = 0; i < 4; i++) pose(place(PETITE, [s * 0.12, 0.1 + i * 0.075, 0.2 * car1 - i * 0.002], [0.019, 0.019, 0.014]), or, 'upper');
    }
    pose(place(BOULE, [0, 0.27, 0.115 * car1], [0.085, 0.2, 0.115]), '#8b9a92', 'upper');
    jupe(o, nuit, { bas: -0.33, evase: 0.12, ouvert: 0.42, bord: or });
    pose(tour([[1.0, 0.03], [1.1, 0.035], [1.11, 0.075], [1.1, 0.115], [1.0, 0.12]], 0.225 * car1, 0.186 * car1), '#4a2c1a', 'hips');
    const zc = 0.212 * car1;
    pose(place(BOULE, [0, 0.09, zc], [0.062, 0.056, 0.035]), pale, 'hips');
    pose(place(BOX, [0, 0.036, zc + 0.004], [0.06, 0.036, 0.04]), pale, 'hips');
    for (const s of [-1, 1]) G.hips = [...(G.hips || []), [PETITE, '#5dff9a', [s * 0.024, 0.09, zc + 0.027], [0.015, 0.018, 0.01]]];
    epaule(o, (s, x, y) => {
      pose(place(CYL, [x + s * 0.025, y + 0.075, 0], [0.13, 0.032, 0.12], [0, 0, -s * 0.22]), or, 'upper');
      pose(place(BOULE, [x + s * 0.02, y + 0.09, 0], [0.1, 0.04, 0.092], [0, 0, -s * 0.22]), teinte(or, 0.25), 'upper');
      for (let i = 0; i < 11; i++) { const a = mix(-1.9, 1.9, i / 10); pose(place(CYL, [x + s * (0.02 + cos(a) * 0.115), y + 0.02 - cos(a) * 0.02, sin(a) * 0.112], [0.013, 0.085, 0.013]), teinte(or, i % 2 ? 0 : -0.2), 'upper'); }
    });
    for (const k of ['L', 'R']) {
      pose(place(CYL, [0, -0.045, 0], [0.078 * car1, 0.19, 0.078 * car1]), nuit, `fore${k}`);
      pose(place(CYL, [0, -0.115, 0], [0.096 * car1, 0.055, 0.096 * car1]), teinte(nuit, 0.12), `fore${k}`);
      pose(place(TORE, [0, -0.09, 0], [0.088 * car1, 0.088 * car1, 0.08], [PI / 2, 0, 0]), or, `fore${k}`);
      pose(place(CYL, [0, -0.11, -0.02], [0.112, 0.14, 0.112]), '#33211a', `shin${k}`);
    }
    return G;
  },
};

// Une cape accrochée aux épaules, qui s'écarte des jambes
function cape({ pose, car1 }, coul, dedans, bas) {
  const nu = 18;
  const nv = 12;
  const p = [];
  const idx = [];
  for (let j = 0; j <= nv; j++) {
    const k = j / nv;
    for (let i = 0; i <= nu; i++) {
      const u = (i / nu) * 2 - 1;
      const w = mix(0.25, 0.4, k) * car1;
      p.push(u * w, mix(0.5, bas - 0.05 * abs(sin(u * 8)), k), -(0.17 + 0.22 * k) * car1 + u * u * 0.13 + 0.022 * sin(u * 11) * k);
    }
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i; idx.push(a, a + 1, a + nu + 1, a + 1, a + nu + 2, a + nu + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const e = g.clone();
  e.setIndex(idx.map((_, i) => idx[i - (i % 3) + [0, 2, 1][i % 3]]));
  e.computeVertexNormals();
  pose(g, coul, 'upper', ['hips', (x, y) => step(0.4, 0, y) * 0.7]);
  pose(e, dedans, 'upper', ['hips', (x, y) => step(0.4, 0, y) * 0.7]);
}

// Pose le costume et renvoie les morceaux qui brillent, par articulation
export function parure(k, o) {
  const G = PARURES[k](o);
  return Object.entries(G).filter(([, L]) => L.length).map(([os, L]) => [os, merge(L)]);
}

// ---- Armes : la poignée à l'origine, le bout vers le haut. Chacune : [ce qui est mat, ce qui brille]
const FAITES = {};
export function arme(k) {
  if (FAITES[k]) return FAITES[k];
  let mat = [];
  let vif = [];
  if (k === 'baton') {
    const bois = '#7a5230';
    mat = [
      [effile([[0, -0.62, 0], [0.012, -0.3, 0.01], [-0.008, 0, 0], [0.01, 0.35, -0.01], [0, 0.62, 0]], (t) => 0.021 + 0.006 * sin(t * 30) + 0.008 * t, 30, 9), bois],
      ...[0, 1, 2].map((i) => { const a = (i / 3) * PI * 2; return [effile([[0, 0.58, 0], [cos(a) * 0.075, 0.67, sin(a) * 0.075], [cos(a) * 0.085, 0.78, sin(a) * 0.085], [cos(a) * 0.02, 0.87, sin(a) * 0.02]], (t) => 0.021 * (1 - t) + 0.006, 14, 7), bois]; }),
    ];
    vif = [[BOULE, '#ffb13d', [0, 0.74, 0], 0.062]];
  } else if (k === 'sucre') {
    // Un sucre d'orge géant, affûté au bout
    const R = [[0, -0.16, 0], [0, 0.2, 0], [0, 0.62, 0], [0, 0.82, 0.03], [0, 0.94, 0.15], [0, 0.88, 0.29], [0, 0.72, 0.33]];
    mat = [
      [effile(R, (t) => (t > 0.9 ? mix(0.066, 0.004, (t - 0.9) / 0.1) : 0.066), 70, 14), (x, y, z) => ((((z > 0.12 ? 1.9 - y : y) * 6.5 + Math.atan2(z > 0.12 ? z - 0.3 : z, x) / (PI * 2)) % 1 + 1) % 1 < 0.45 ? '#d6202c' : '#fbf7f0')],
      [CYL, '#2a1c18', [0, -0.02, 0], [0.074, 0.17, 0.074]],
      [TORE, '#f0c040', [0, 0.08, 0], [0.08, 0.08, 0.12], [PI / 2, 0, 0]],
      ...[0, 1, 2, 3].map((i) => [CONE, '#aab3bd', [0, 0.5 + i * 0.1, -0.09], [0.026, 0.1, 0.026], [-PI / 2, 0, 0]]),
    ];
  } else {
    // Le grand sabre du capitaine : la lame est de lumière
    const f = new THREE.Shape();
    f.moveTo(-0.055, 0.1);
    f.quadraticCurveTo(-0.1, 0.55, 0.13, 1.08);
    f.quadraticCurveTo(0.12, 0.5, 0.055, 0.1);
    f.closePath();
    const lame = new THREE.ExtrudeGeometry(f, { depth: 0.012, bevelEnabled: true, bevelSize: 0.014, bevelThickness: 0.012, bevelSegments: 1, curveSegments: 10 });
    vif = [[lame, (x, y) => (y > 0.75 ? '#eafff0' : '#58f59a'), [0.006, 0, 0], 1, [0, -PI / 2, 0]]];
    mat = [
      [CYL, '#2b1a14', [0, 0, 0], [0.028, 0.19, 0.028]],
      [BOULE, '#d9a93a', [0, 0.1, 0], [0.045, 0.03, 0.11]],
      [BOULE, '#e8f3e6', [0, -0.12, 0], [0.045, 0.045, 0.045]],
      [effile([[0, 0.1, 0.09], [0, 0.03, 0.14], [0, -0.05, 0.12], [0, -0.11, 0.01]], () => 0.016, 14, 7), '#d9a93a'],
    ];
  }
  return (FAITES[k] = [merge(mat), vif.length ? merge(vif) : null]);
}
