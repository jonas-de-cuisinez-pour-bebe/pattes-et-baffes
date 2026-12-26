// Les PNJ : le singe, le hérisson, le Martien, l'extraterrestre, les lutins, le dahu, les marmottes, le Petit Prince, le crabe.
// Leur peau est sculptée d'avance (outils/sculpture/pnj.mjs) ; ici on l'habille d'yeux, de dents, d'épées, et on lui
// donne un peu de vie : clins d'yeux, queue, antennes. Les pivots sont ceux que les décors animent depuis toujours.

import * as THREE from '../../vendor/three.module.min.js';
import { objet } from './formes.js';
import { G } from './matieres.js';
import { merge, paintMat } from '../details.js';
import { PNJ } from '../sculpt/pnj.js';

const { sin, cos, PI, abs, max, hypot, floor } = Math;
const REDUCED = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const bal = (v, k) => (REDUCED ? 0 : sin(v) * k);
const BOULE = new THREE.SphereGeometry(1, 20, 14);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 16);
const VERNIS = 'papier';

const LIN = Float32Array.from({ length: 256 }, (_, i) => { const v = i / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
const LU = {};
function lis(nom) {
  if (LU[nom]) return LU[nom];
  const { n, i, lo, sp, b } = PNJ[nom];
  const s = atob(b), o = new Uint8Array(s.length);
  for (let k = 0; k < s.length; k++) o[k] = s.charCodeAt(k);
  const q = new Uint16Array(o.buffer, 0, n * 3), P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3);
  const h = new Int8Array(o.buffer, n * 6, n * 3);
  for (let k = 0; k < n * 3; k++) { P[k] = lo[k % 3] + (q[k] / 65535) * sp[k % 3]; N[k] = h[k] / 127; C[k] = LIN[o[n * 9 + k]]; }
  return (LU[nom] = { n, P, N, C, I: new Uint16Array(o.buffer.slice(n * 12, n * 12 + i * 2)) });
}

// Un morceau de peau. habit : trois couleurs à la place du rouge, du vert et du bleu purs ; miroir : l'autre côté
function peau(nom, { genre = 'peau', habit, miroir } = {}) {
  const { n, P, N, C, I } = lis(nom);
  const g = new THREE.BufferGeometry();
  const p = P.slice(), m = N.slice(), c = C.slice(), t = new Float32Array(n * 3), idx = I.slice();
  for (let k = 0; k < n; k++) { t[k * 3] = G[genre]; t[k * 3 + 1] = 1; }
  if (habit) {
    const H = habit.map((h) => new THREE.Color(h).toArray());
    for (let k = 0; k < n; k++) { const [a, b, d] = [c[k * 3], c[k * 3 + 1], c[k * 3 + 2]]; for (let j = 0; j < 3; j++) c[k * 3 + j] = a * H[0][j] + b * H[1][j] + d * H[2][j]; }
  }
  if (miroir) {
    for (let k = 0; k < n; k++) { p[k * 3] *= -1; m[k * 3] *= -1; }
    for (let k = 0; k < idx.length; k += 3) { const a = idx[k]; idx[k] = idx[k + 1]; idx[k + 1] = a; }
  }
  for (const [k, a] of [['position', p], ['normal', m], ['color', c], ['mati', t]]) g.setAttribute(k, new THREE.BufferAttribute(a, 3));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  return g;
}
// Plusieurs géométries en une : un seul dessin
function colle(...L) {
  const g = new THREE.BufferGeometry(), I = [];
  let b = 0;
  for (const q of L) { for (const v of q.index.array) I.push(v + b); b += q.attributes.position.count; }
  for (const k of ['position', 'normal', 'color', 'mati']) {
    const a = new Float32Array(b * 3); let at = 0;
    for (const q of L) { a.set(q.attributes[k].array, at); at += q.attributes[k].array.length; }
    g.setAttribute(k, new THREE.BufferAttribute(a, 3));
  }
  g.setIndex(I);
  return g;
}
const maille = (parent, ...L) => { const m = new THREE.Mesh(L.length > 1 ? colle(...L) : L[0], paintMat); m.castShadow = true; parent.add(m); return m; };
const groupe = (parent, p = [0, 0, 0]) => { const g = new THREE.Group(); g.position.set(...p); parent.add(g); return g; };

// Une paire d'yeux vernis : blanc, iris, pupille, deux reflets. Ils se ferment en s'écrasant.
// ax : l'axe du regard, 'z' (de face) ou 'x' (de profil, un œil de chaque côté)
function yeux(parent, [x, y, z], r, { iris = '#5a3a1c', pupille = '#140d0b', blanc = '#ffffff', haut = 1.15, louche = 0.1, ax = 'z', gros = 0.62, fente } = {}) {
  const p = [];
  for (const s of [-1, 1]) {
    const pose = (u, v, w) => (ax === 'z' ? [s * x + u, v, z + w] : [x + w * 0.62, v, s * z + s * w * 0.8 + u * 0.3]);
    const tour = ax === 'z' ? [0, 0, 0] : [0, s > 0 ? 0.65 : PI - 0.65, 0];
    const u = -s * r * louche;
    p.push([BOULE, blanc, pose(0, 0, 0), [r, r * haut, r * 0.72], tour, false, VERNIS]);
    p.push([BOULE, iris, pose(u, 0, r * 0.36), [r * gros, r * gros * 1.12, r * 0.42], tour, false, VERNIS]);
    p.push([BOULE, pupille, pose(u, 0, r * 0.52), [r * gros * (fente ? 0.28 : 0.62), r * gros * (fente ? 0.95 : 0.72), r * 0.31], tour, false, VERNIS]);
    p.push([BOULE, '#ffffff', pose(u + r * 0.2, r * 0.3, r * 0.72), r * 0.15, [0, 0, 0], false, VERNIS], [BOULE, '#ffffff', pose(u - r * 0.17, -r * 0.2, r * 0.76), r * 0.075, [0, 0, 0], false, VERNIS]);
  }
  const m = new THREE.Mesh(merge(p), paintMat);
  m.position.y = y;
  parent.add(m);
  return m;
}
const cligne = (m, t, d = 0) => { const c = (t + d) % 3.7; m.scale.y = c < 0.14 ? max(0.08, abs(c - 0.07) / 0.07) : 1; };

// ---- Le singe : la main s'ouvre autour de la noix de coco
function singe0(noix) {
  const g = new THREE.Group();
  maille(g, peau('singe_corps', { genre: 'poil' }));
  const queue = groupe(g, [0, 0.6, -0.28]);
  maille(queue, peau('singe_queue', { genre: 'poil' }));
  const head = groupe(g, [0, 1.7, 0.03]);
  maille(head, peau('singe_tete', { genre: 'poil' }));
  const y = yeux(head, [0.125, 0.075, 0.315], 0.085, { iris: '#8a4a1a' });
  const arms = [-1, 1].map((k) => {
    const B = groupe(g, [k * 0.4, 1.28, 0.02]);
    maille(B, peau('singe_bras', { genre: 'poil', miroir: k < 0 }));
    const prise = maille(B, peau('singe_prise', { miroir: k < 0 })), libre = maille(B, peau('singe_main', { miroir: k < 0 }));
    const nut = new THREE.Mesh(noix, paintMat);
    nut.position.y = 1.16; nut.castShadow = true;
    B.add(nut);
    return { G: B, k, nut, prise, libre };
  });
  g.scale.setScalar(1.15);
  return { g, head, arms, vit(t) { cligne(y, t); for (const a of arms) a.libre.visible = !(a.prise.visible = a.nut.visible); queue.rotation.set(bal(t * 1.7, 0.08), bal(t * 1.3, 0.28), bal(t * 1.9, 0.12)); } };
}

// ---- Le hérisson : des centaines de piquants couchés vers l'arrière, foncés au pied, clairs au bout
function piquants() {
  const P = [], N = [], C = [], T = [], I = [];
  const c0 = new THREE.Color('#2e1a10'), c1 = new THREE.Color('#8f5a34'), c2 = new THREE.Color('#ffe9c0'), c = new THREE.Color();
  const q = new THREE.Quaternion(), H = new THREE.Vector3(0, 1, 0), d = new THREE.Vector3(), v = new THREE.Vector3(), w = new THREE.Vector3();
  const M = 400;
  for (let i = 0; i < M; i++) {
    const y = 1 - ((i + 0.5) / M) * 2, r = Math.sqrt(1 - y * y), a = i * 2.39996;
    const x = cos(a) * r, z = sin(a) * r;
    if (y < -0.22 || x > 0.5 - max(0, y) * 0.12) continue;
    const h = (k) => { const s = sin(i * 12.9 + k * 78.2) * 43758.5; return s - floor(s); };
    d.set(x * 0.9 - 0.62, y * 1.15 + 0.1, z * 1.05).normalize(); q.setFromUnitVectors(H, d);
    const L = 0.2 + 0.07 * h(1), R = 0.026 + 0.006 * h(2), bx = -0.08 + x * 0.385, by = 0.345 + y * 0.245, bz = z * 0.275, b = P.length / 3;
    [[0, 1], [0.45, 0.82], [0.8, 0.45], [1, 0.02]].forEach(([u, e]) => {
      c.copy(u < 0.5 ? c0 : c1).lerp(u < 0.5 ? c1 : c2, u < 0.5 ? u * 2 : (u - 0.5) * 2);
      for (let j = 0; j < 6; j++) {
        const o = (j / 6) * 2 * PI;
        v.set(cos(o) * R * e, u * L, sin(o) * R * e).applyQuaternion(q); w.set(cos(o), 0.12, sin(o)).applyQuaternion(q);
        P.push(bx + v.x - u * u * 0.05, by + v.y - u * u * 0.02, bz + v.z); N.push(w.x, w.y, w.z); C.push(c.r, c.g, c.b); T.push(0, 1, 0);
      }
    });
    for (let k = 0; k < 3; k++) for (let j = 0; j < 6; j++) { const e = b + k * 6 + j, f = b + k * 6 + ((j + 1) % 6); I.push(e, e + 6, f, f, e + 6, f + 6); }
  }
  const g = new THREE.BufferGeometry();
  for (const [k, a] of [['position', P], ['normal', N], ['color', C], ['mati', T]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, 3));
  g.setIndex(I);
  return g;
}
function herisson0() {
  const g = new THREE.Group();
  maille(g, peau('herisson', { genre: 'poil' }), merge([[BOULE, '#ff8fa6', [0.725, 0.335, 0], [0.058, 0.052, 0.062], [0, 0, 0], false, VERNIS], [BOULE, '#ffffff', [0.755, 0.36, 0.028], 0.012, [0, 0, 0], false, VERNIS], [BOULE, '#ffffff', [0.755, 0.36, -0.028], 0.012, [0, 0, 0], false, VERNIS]]));
  const y = yeux(g, [0.45, 0.4, 0.135], 0.062, { ax: 'x', iris: '#4a2a18', gros: 0.78, louche: 0 });
  const spikes = maille(g, piquants());
  const pattes = [[-0.24, 0.15], [0.2, 0.16], [-0.24, -0.15], [0.2, -0.16]].map(([x, z]) => { const p = groupe(g, [x, 0.15, z]); maille(p, peau('herisson_patte', { genre: 'poil' })); return p; });
  return { g, spikes, vit(t, marche = true) { cligne(y, t, 1.3); pattes.forEach((p, i) => { p.rotation.z = marche ? bal(t * 11 + (i === 0 || i === 3 ? 0 : PI), 0.5) : 0; }); } };
}

// ---- Le Martien : cornes annelées, crocs, quatre bras et quatre épées
function martien0() {
  const g = new THREE.Group();
  maille(g, peau('martien_corps'));
  const head = groupe(g, [0, 3.14, 0]);
  head.scale.setScalar(1.24);
  const dents = [];
  const dent = new THREE.ConeGeometry(1, 1, 8);
  [-0.19, -0.115, -0.04, 0.04, 0.115, 0.19].forEach((x, i) => {
    const croc = i === 1 || i === 4, z = 0.415 - x * x * 2.3, y = -0.115 + x * x * 1.1, h = croc ? 0.13 : 0.08;
    dents.push([dent, '#fffbe8', [x, y - h / 2 + 0.012, z], [0.026, h, 0.022], [PI, 0, 0], false, VERNIS]);
    if (!croc) dents.push([dent, '#fff3d0', [x * 0.9, -0.245 + x * x * 1.3, z - 0.005], [0.024, 0.065, 0.02], [0, 0, 0], false, VERNIS]);
  });
  maille(head, peau('martien_tete'), peau('martien_cornes', { genre: 'papier' }), merge(dents));
  const y = yeux(head, [0.165, 0.07, 0.275], 0.105, { blanc: '#fff6b8', iris: '#ff2a1a', pupille: '#2a0508', haut: 0.95, gros: 0.66, fente: true });
  const arms = [];
  const lame = new THREE.CylinderGeometry(1, 0.72, 1, 4), pointe = new THREE.ConeGeometry(1, 1, 4);
  for (const k of [-1, 1]) for (const j of [0, 1]) {
    const B = groupe(g, [k * 0.45, j ? 2.4 : 1.88, 0.12]);
    const q = -k * PI / 2;
    maille(B, peau('martien_bras', { miroir: k < 0 }), merge([
      [CYL, '#3a2350', [k * 0.9, 0, 0], [0.05, 0.36, 0.05], [0, 0, q]], [BOULE, '#ffcf4a', [k * 0.7, 0, 0], 0.062, [0, 0, 0], false, 'metal'],
      [CYL, '#ffcf4a', [k * 1.04, 0, 0], [0.055, 0.44, 0.055], [0, 0, 0], false, 'metal'], [BOULE, '#ffcf4a', [k * 1.04, 0.23, 0], 0.078, [0, 0, 0], false, 'metal'], [BOULE, '#ffcf4a', [k * 1.04, -0.23, 0], 0.078, [0, 0, 0], false, 'metal'],
      [BOULE, '#ff4a5e', [k * 1.05, 0, 0.055], [0.05, 0.06, 0.04], [0, 0, 0], false, VERNIS],
      [lame, '#a884f2', [k * 1.36, 0, 0], [0.15, 0.62, 0.05], [0, 0, q], true, 'metal'], [pointe, '#bd9dff', [k * 1.88, 0, 0], [0.15, 0.42, 0.05], [0, 0, q], true, 'metal'],
    ]));
    B.rotation.y = -k * 0.38; // les lames viennent vers les combattants
    arms.push({ G: B, k, j });
  }
  return { g, head, arms, vit(t) { cligne(y, t, 0.7); } };
}

// ---- L'extraterrestre de Noé : une tête quadrillée, chaque carreau bombé
function quadrille() {
  const P = [], N = [], C = [], T = [], I = [], A = 16, B = 10, K = 5;
  const V = ['#b06bff', '#6a24d8'].map((h) => new THREE.Color(h));
  const pt = (u, v, e, f) => {
    const a = (u / A) * 2 * PI, b = (v / B - 0.5) * PI, r = 1 + 0.045 * (1 - e ** 6) * (1 - f ** 6);
    return [cos(b) * cos(a) * r * 0.43, sin(b) * r * 0.385, cos(b) * sin(a) * r * 0.39];
  };
  for (let i = 0; i < A; i++) for (let j = 0; j < B; j++) {
    const c = V[(i + j) % 2], b = P.length / 3;
    for (let y = 0; y <= K; y++) for (let x = 0; x <= K; x++) {
      const e = (x / K) * 2 - 1, f = (y / K) * 2 - 1;
      P.push(...pt(i + x / K, j + y / K, e, f)); T.push(G.papier, 1, 0);
      const o = 1 - 0.38 * max(abs(e), abs(f)) ** 5; C.push(c.r * o, c.g * o, c.b * o);
      if (x < K && y < K) { const q = b + y * (K + 1) + x; I.push(q, q + K + 1, q + 1, q + 1, q + K + 1, q + K + 2); }
    }
  }
  const g = new THREE.BufferGeometry();
  for (const [k, a] of [['position', P], ['color', C], ['mati', T]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, 3));
  g.setIndex(I); g.computeVertexNormals();
  return g;
}
function extraterrestre0() {
  const g = new THREE.Group();
  maille(g, peau('alien_corps', { genre: 'papier' }));
  const tete = groupe(g, [0, 0.92, 0]);
  const arc = new THREE.TorusGeometry(1, 0.17, 8, 22, PI);
  maille(tete, quadrille(), merge([[arc, '#2a0b52', [0, -0.13, 0.405], [0.11, 0.095, 0.09], [0.28, 0, PI]], [BOULE, '#ff7fb8', [0.03, -0.222, 0.385], [0.045, 0.036, 0.022], [0.28, 0, 0.2], false, VERNIS]]));
  const y = yeux(tete, [0.165, 0.05, 0.345], 0.14, { iris: '#a6f03c', pupille: '#1b0b3a', haut: 1.2, gros: 0.66 });
  const tige = new THREE.CylinderGeometry(0.6, 1, 1, 10);
  const antennes = [-1, 1].map((s) => {
    const a = groupe(tete, [s * 0.15, 0.34, 0]);
    const p = [[BOULE, '#5a1cc0', [0, 0.01, 0], [0.06, 0.035, 0.06], [0, 0, 0], false, VERNIS], [tige, '#6a24d8', [s * 0.035, 0.12, 0], [0.026, 0.25, 0.026], [0, 0, -s * 0.28]], [BOULE, '#d8ff5e', [s * 0.09, 0.28, 0], 0.085, [0, 0, 0], false, VERNIS], [BOULE, '#ffffff', [s * 0.09 + 0.028, 0.318, 0.062], 0.02, [0, 0, 0], false, VERNIS]];
    maille(a, merge(p));
    return a;
  });
  const bras = [-1, 1].map((s) => { const b = groupe(g, [s * 0.17, 0.46, 0.02]); maille(b, peau('alien_bras', { genre: 'papier', miroir: s < 0 })); return b; });
  g.userData.vit = (t, danse) => {
    cligne(y, t, 2.1);
    antennes.forEach((a, i) => a.rotation.set(bal(t * 9 + i, 0.12), 0, bal(t * 9 + 1, 0.16)));
    bras.forEach((b, i) => { const s = i ? 1 : -1; b.rotation.z = danse ? s * (1.75 + bal(t * 13 + i * PI, 0.45)) : s * (0.15 + bal(t * 9 + i * PI, 0.3)); });
    tete.rotation.z = bal(t * 9 + 0.6, 0.06);
  };
  return g;
}

// ---- Le lutin : habit de tricot, grelots aux souliers, grand bonnet penché
function lutin0(OR = '#f59a4e', V1 = '#5fae2a', V2 = '#8ad043') {
  const g = new THREE.Group();
  const habit = [OR, V1, '#fff4e2'];
  const p = [[CYL, '#5a3420', [0, 0.95, 0], [0.485, 0.11, 0.425]]];
  const cadre = new THREE.TorusGeometry(1, 0.2, 8, 4);
  p.push([cadre, '#ffd23c', [0, 0.95, 0.435], [0.105, 0.105, 0.14], [0, 0, PI / 4], false, 'metal'], [CYL, '#ffd23c', [0.03, 0.95, 0.45], [0.014, 0.1, 0.014], [0, 0, PI / 2], false, 'metal']);
  for (const y of [1.12, 1.24]) p.push([BOULE, '#ffd23c', [0, y, y > 1.2 ? 0.365 : 0.395], [0.042, 0.042, 0.03], [0, 0, 0], false, 'metal']);
  for (const k of [-1, 1]) {
    p.push([BOULE, '#ffd23c', [k * 0.27, 0.4, 0.38], 0.068, [0, 0, 0], false, 'metal'], [CYL, '#6b4a12', [k * 0.27, 0.385, 0.38], [0.07, 0.012, 0.07]]);
    p.push([BOULE, '#a94f18', [k * 0.155, 1.895, 0.325], [0.075, 0.022, 0.03], [0, k * 0.4, k * 0.2]]); // sourcils
  }
  for (let i = -2; i <= 2; i++) p.push([BOULE, '#fffdf4', [i * 0.044, 1.6 + i * i * 0.0035, 0.322 - i * i * 0.006], [0.026, 0.036, 0.02], [0, 0, 0], false, VERNIS]);
  const o = new THREE.Mesh(colle(peau('lutin_corps', { genre: 'tissu', habit }), peau('lutin_souliers'), peau('lutin_tete'), merge(p)), paintMat);
  g.add(o);
  const y = yeux(g, [0.15, 1.765, 0.285], 0.092, { iris: '#3f9a3c', haut: 1.2 });
  const arms = [-1, 1].map((k) => { const B = groupe(g, [k * 0.42, 1.24, 0.05]); maille(B, peau('lutin_bras', { genre: 'tissu', habit, miroir: k > 0 })); return B; });
  const hat = groupe(g, [0, 1.95, 0]);
  maille(hat, peau('lutin_bonnet', { genre: 'tissu', habit: [V1, V2, '#43294d'] }), merge([[BOULE, '#e8252b', [0.13, 0.52, 0.34], [0.085, 0.085, 0.06], [0, 0, 0], false, VERNIS]]));
  const pompon = groupe(hat, [0.44, 1.26, 0]);
  const m = maille(pompon, peau('lutin_pompon', { genre: 'tissu' }));
  m.position.set(0.08, 0.16, 0);
  g.traverse((q) => q.isMesh && (q.castShadow = true));
  return { g, arms, hat, vit(t, d = 0) { cligne(y, t, d); pompon.rotation.z = bal(t * 5 + d, 0.22); } };
}

// ---- Le dahu
function dahu0() {
  const g = new THREE.Group();
  const corps = groupe(g);
  maille(corps, peau('dahu_corps', { genre: 'poil' }), merge([
    [new THREE.TorusGeometry(0.36, 0.055, 10, 30), '#e0342c', [0.76, 0.44, 0], [1, 1, 1], [0, PI / 2, 0.75, 'ZYX']],
    [new THREE.CylinderGeometry(0.09, 0.2, 0.27, 18), '#ffd23a', [1.1, 0.06, 0], 1, [0, 0, 0], false, 'metal'], [new THREE.TorusGeometry(0.19, 0.028, 8, 22), '#ffe27a', [1.1, -0.07, 0], 1, [PI / 2, 0, 0], false, 'metal'], [BOULE, '#7a5a12', [1.1, -0.1, 0], 0.06, [0, 0, 0], false, 'metal'],
  ]));
  const tete = groupe(corps, [0.92, 0.72, 0]);
  maille(tete, peau('dahu_tete', { genre: 'poil' }));
  const y = yeux(tete, [0.335, 0.22, 0.225], 0.105, { ax: 'x', iris: '#7a4a1e', louche: 0 });
  const pattes = [];
  for (const [x, z, ph] of [[0.55, 0.36, 0], [-0.55, 0.36, 2.6], [0.55, -0.36, 0.7], [-0.55, -0.36, 3.3]]) {
    const L = z > 0 ? 1.15 : 0.48; // celles du côté de la montagne sont deux fois plus courtes
    const p = groupe(g);
    maille(p, peau(z > 0 ? 'dahu_longue' : 'dahu_courte', { genre: 'poil' }));
    pattes.push({ p, x, z, L, ph });
  }
  return { g, corps, tete, pattes, vit(t) { cligne(y, t, 0.4); } };
}

// ---- Une marmotte
function marmotte0() {
  const g = new THREE.Group();
  const p = [];
  for (const k of [-1, 1]) p.push([new THREE.BoxGeometry(1, 1, 1), '#fffdf2', [k * 0.024, 0.815, 0.3], [0.044, 0.08, 0.026], [0.1, 0, 0], false, VERNIS]);
  maille(g, peau('marmotte', { genre: 'poil' }), merge(p));
  const y = yeux(g, [0.105, 1.02, 0.21], 0.07, { iris: '#5a3418', haut: 1.2, gros: 0.76 });
  g.scale.setScalar(0.92);
  g.userData.vit = (t, d) => cligne(y, t, d);
  return g;
}

// ---- Le Petit Prince et son écharpe
function prince0() {
  const g = new THREE.Group();
  const p = [];
  for (const y of [0.72, 0.86]) p.push([BOULE, '#ffd23c', [0, y, y > 0.8 ? 0.25 : 0.285], [0.03, 0.03, 0.02], [0, 0, 0], false, 'metal']);
  for (const k of [-1, 1]) p.push([BOULE, '#c98f22', [k * 0.11, 1.535, 0.268], [0.045, 0.012, 0.016], [0, k * 0.4, -k * 0.12]]);
  maille(g, peau('prince'), merge(p));
  const y = yeux(g, [0.115, 1.44, 0.272], 0.064, { iris: '#3a78b8', haut: 1.25, gros: 0.72 });
  // L'écharpe flotte : un ruban ondulé qui s'élargit, à franges
  const r = new THREE.BoxGeometry(1, 1, 1, 14, 1, 2), q = r.attributes.position;
  for (let i = 0; i < q.count; i++) { const u = q.getX(i) + 0.5; q.setXYZ(i, u * 0.72, q.getY(i) * (0.15 + u * 0.09) + sin(u * 6) * 0.045, q.getZ(i) * 0.05 + sin(u * 7 + 1) * 0.05); }
  r.computeVertexNormals();
  const f = [];
  for (let i = 0; i < 5; i++) f.push([CYL, '#ff9f12', [0.755, sin(6) * 0.045 - 0.1 + i * 0.05, sin(8) * 0.05], [0.016, 0.08, 0.016], [0, 0, PI / 2]]);
  const scarf = groupe(g, [0.12, 1.12, -0.12]);
  maille(scarf, merge([[r, '#ffbe24', [0, 0, 0], 1], ...f]));
  g.userData.scarf = scarf;
  g.userData.vit = (t) => cligne(y, t, 1);
  return g;
}

// ---- Le crabe
function crabe0() {
  const g = new THREE.Group();
  maille(g, peau('crabe', { genre: 'papier' }));
  const y = yeux(g, [0.12, 0.53, 0.14], 0.075, { iris: '#3a1a10', gros: 0.68 });
  g.userData.vit = (t) => cligne(y, t);
  return g;
}

export const makeMonkey = objet(singe0), makeHog = objet(herisson0), makeMartian = objet(martien0), makeAlien = objet(extraterrestre0), makeElf = objet(lutin0);
export const makeDahu = objet(dahu0), makeMarmotte = objet(marmotte0), makePrince = objet(prince0), makeCrab = objet(crabe0);
