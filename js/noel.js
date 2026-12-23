// Le monde de Noël, d'après le dessin de Noé : de gauche à droite, un cadeau bleu à ruban marron, un cadeau noir,
// le lutin au grand bonnet vert, un petit cadeau noir, l'énorme cadeau bleu à ruban jaune et le Père Noël.
// Les règles sont dans cadeaux.js ; ici on ne fait que dessiner.

import * as THREE from '../vendor/three.module.min.js';
import { merge, makeCrowd, makeMotes, paintMat } from './details.js';
import { WARN, FLY, SHUT, BACK } from './cadeaux.js';

const REDUCED = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const rng = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const BOX = new THREE.BoxGeometry(1, 1, 1);
const ROCK = new THREE.IcosahedronGeometry(1, 0);
const BALL = new THREE.SphereGeometry(1, 16, 12);
const CONE = new THREE.ConeGeometry(1, 1, 9);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 14);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = (t) => t * t * (3 - 2 * t);

const Z0 = -0.72; // face avant des cadeaux : on marche devant
const ZB = -3.5; // face arrière

// Un nœud : deux boucles, deux pans, un cœur
function bow(p, x, y, z, s, c, c2) {
  for (const k of [-1, 1]) {
    p.push([new THREE.TorusGeometry(0.5, 0.17, 8, 18), c, [x + k * 0.55 * s, y + 0.42 * s, z], [s * 1.05, s * 0.75, s * 1.5], [0, k * 0.35, k * 0.5]]);
    p.push([BOX, c2, [x + k * 0.5 * s, y + 0.06 * s, z + 0.12 * s], [0.75 * s, 0.09 * s, 0.4 * s], [0, 0, -k * 0.28]]);
  }
  p.push([BALL, c2, [x, y + 0.26 * s, z + 0.05], [0.27 * s, 0.25 * s, 0.32 * s]]);
}

// Le corps et le couvercle d'un cadeau, chacun dans son repère. face(u, v) : couleur du papier (u, v de 0 à 1)
function giftParts(w, h, face, rib, rib2, bs) {
  const LID = 0.34;
  const bh = h - LID;
  const zc = (Z0 + ZB) / 2;
  const d = Z0 - ZB;
  const body = [];
  for (const i of [0, 1]) for (const j of [0, 1]) body.push([BOX, face(i, j), [(i - 0.5) * w * 0.48, (j + 0.5) * bh * 0.5, zc], [w * 0.48, bh * 0.5, d]]);
  body.push([BOX, rib, [0, bh / 2, zc], [w * 0.13, bh, d + 0.07]]);
  body.push([BOX, rib, [0, bh * 0.5, zc], [w * 0.96 + 0.07, h * 0.12, d + 0.06]]);
  body.push([BOX, '#120d1f', [0, bh + 0.004, zc], [w * 0.88, 0.01, d - 0.2]]); // l'intérieur, dans l'ombre
  // Le couvercle avance jusque sous les pieds des combattants
  const lid = [];
  const zf = 0.62;
  const lz = (zf + ZB - 0.08) / 2;
  const ld = zf - ZB + 0.08;
  for (const i of [0, 1]) lid.push([BOX, face(i, 1), [(i - 0.5) * w * 0.5, -LID / 2, lz], [w * 0.5, LID, ld]]);
  lid.push([BOX, rib, [0, -LID / 2, lz], [w * 0.13, LID + 0.05, ld + 0.05]]);
  lid.push([BOX, '#ffffff', [0, -0.03, zf], [w + 0.02, 0.07, 0.05]]); // liseré clair : on voit où poser les pieds
  bow(lid, 0, 0, -2.35, bs, rib, rib2);
  return { body, lid, bh };
}

function fir(p, x, y, z, s, R, snow = '#f4faff') {
  p.push([CYL, '#6b4630', [x, y + 0.3 * s, z], [0.16 * s, 0.7 * s, 0.16 * s]]);
  for (let i = 0; i < 4; i++) {
    const r = (1.25 - i * 0.26) * s;
    const cy = y + (1.05 + i * 0.72) * s;
    p.push([CONE, ['#1f6b4c', '#27805a', '#2f9267', '#3aa676'][i], [x, cy, z], [r, 1.15 * s, r], [0, i + x, 0], true]);
    p.push([CONE, snow, [x, cy + 0.27 * s, z], [r * 0.56, 0.66 * s, r * 0.56], [0, i + x, 0], true]);
  }
}

function cabin(p, glow, x, y, z, s, ry, wall, R) {
  const c = Math.cos(ry), q = Math.sin(ry);
  const at = (a, b, d) => [x + (a * c + d * q) * s, y + b * s, z + (-a * q + d * c) * s];
  p.push([BOX, wall, at(0, 0.8, 0), [2.4 * s, 1.6 * s, 2 * s], [0, ry, 0]]);
  for (const k of [-1, 1]) p.push([BOX, '#f6fbff', at(k * 0.72, 2.05, 0), [1.95 * s, 0.24 * s, 2.5 * s], [0, ry, -k * 0.72, 'YXZ']]);
  p.push([new THREE.CylinderGeometry(0.01, 1.2, 0.95, 4, 1), wall, at(0, 1.95, 0), [1.15 * s, s, 1.15 * s], [0, ry + Math.PI / 4, 0], true]);
  p.push([BOX, '#9b5a4a', at(0.75, 2.5, -0.3), [0.4 * s, 0.9 * s, 0.4 * s], [0, ry, 0]]);
  p.push([BOX, '#7a4a32', at(0, 0.5, 1.01), [0.5 * s, s, 0.05 * s], [0, ry, 0]]);
  for (const k of [-1, 1]) glow.push([BOX, R() > 0.5 ? '#ffd772' : '#ffbf55', at(k * 0.75, 0.9, 1.02), [0.48 * s, 0.5 * s, 0.05 * s], [0, ry, 0]]);
}

const EYE = '#2a1d1a';
function face(p, y, z, skin, r) {
  p.push([BALL, skin, [0, y, z], [r, r * 0.95, r * 0.92]]);
  for (const k of [-1, 1]) {
    p.push([BALL, '#ffffff', [k * r * 0.36, y + r * 0.16, z + r * 0.76], [r * 0.2, r * 0.25, r * 0.16]]);
    p.push([BALL, EYE, [k * r * 0.34, y + r * 0.15, z + r * 0.89], [r * 0.1, r * 0.15, r * 0.07]]);
    p.push([BALL, '#f58f7c', [k * r * 0.6, y - r * 0.18, z + r * 0.68], [r * 0.18, r * 0.12, r * 0.1]]);
    p.push([BALL, skin, [k * r * 0.98, y, z], [r * 0.14, r * 0.22, r * 0.14]]);
  }
}

// La lueur qui sort d'un cadeau ouvert : vive en bas, éteinte en haut et sur les côtés
function lightGeo(w, h) {
  const g = new THREE.PlaneGeometry(w, h, 8, 6);
  const p = g.attributes.position;
  const c = [];
  for (let i = 0; i < p.count; i++) {
    const k = (0.5 - p.getY(i) / h) ** 2.6 * Math.cos((p.getX(i) / w) * Math.PI);
    c.push(k, k * 0.86, k * 0.45);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  return g;
}

function makeSanta() {
  const g = new THREE.Group();
  const p = [];
  const RED = '#e02a2a';
  for (const k of [-1, 1]) {
    p.push([CYL, '#2b2730', [k * 0.33, 0.42, 0], [0.19, 0.8, 0.2]]);
    p.push([BALL, '#1c1920', [k * 0.35, 0.14, 0.12], [0.26, 0.17, 0.38]]);
  }
  p.push([BALL, RED, [0, 1.3, 0], [0.82, 0.74, 0.68]]);
  p.push([CYL, '#ffffff', [0, 0.82, 0], [0.64, 0.17, 0.55]]);
  p.push([CYL, '#26222b', [0, 1.2, 0], [0.835, 0.17, 0.695]]);
  p.push([BOX, '#ffc93c', [0, 1.2, 0.69], [0.34, 0.27, 0.07]]);
  p.push([BOX, '#26222b', [0, 1.2, 0.72], [0.17, 0.12, 0.05]]);
  p.push([BOX, '#ffffff', [0, 1.62, 0.55], [0.15, 0.62, 0.08], [-0.35, 0, 0]]);
  face(p, 2.24, 0.02, '#ffcfa8', 0.47);
  // La barbe, en boucles
  for (let i = 0; i < 9; i++) {
    const a = (i / 8) * Math.PI;
    p.push([BALL, '#ffffff', [Math.cos(a) * 0.42, 2.12 - Math.sin(a) * 0.34, 0.2 + Math.sin(a) * 0.16], [0.17, 0.19, 0.15]]);
  }
  p.push([BALL, '#ffffff', [0, 1.88, 0.36], [0.31, 0.27, 0.15]]);
  for (const k of [-1, 1]) {
    p.push([BALL, '#ffffff', [k * 0.14, 2.1, 0.47], [0.17, 0.085, 0.09], [0, 0, -k * 0.35]]);
    p.push([BOX, '#ffffff', [k * 0.17, 2.5, 0.42], [0.17, 0.05, 0.06], [0, 0, k * 0.15]]);
  }
  p.push([BALL, '#f58f7c', [0, 2.2, 0.5], 0.09]);
  g.add(new THREE.Mesh(merge(p), paintMat));
  // Les bras, qui se lèvent quand il est content
  const arms = [-1, 1].map((k) => {
    const G = new THREE.Group();
    G.position.set(k * 0.68, 1.62, 0.05);
    const m = new THREE.Mesh(merge([
      [CYL, RED, [0, -0.36, 0], [0.18, 0.72, 0.18]], [BALL, RED, [0, 0, 0], 0.22],
      [CYL, '#ffffff', [0, -0.7, 0], [0.22, 0.14, 0.22]], [BALL, '#2f8a4e', [0, -0.88, 0], [0.18, 0.18, 0.18]],
    ]), paintMat);
    m.castShadow = true;
    G.add(m);
    g.add(G);
    return G;
  });
  // Le bonnet, qui se recourbe comme sur le dessin
  const hat = new THREE.Group();
  hat.position.set(0, 2.52, 0);
  const h = [[CYL, '#ffffff', [0, 0.02, 0], [0.5, 0.2, 0.48]]];
  let hx = 0, hy = 0.1, an = 0;
  for (let i = 0; i < 9; i++) {
    const r = 0.42 * (1 - i / 11);
    an += 0.13;
    hx += Math.sin(an) * 0.125;
    hy += Math.cos(an) * 0.125;
    h.push([BALL, RED, [hx, hy, 0], [r, r * 0.8, r]]);
  }
  h.push([BALL, '#ffffff', [hx + 0.17, hy + 0.02, 0], 0.17]);
  hat.add(new THREE.Mesh(merge(h), paintMat));
  g.add(hat);
  g.traverse((m) => m.isMesh && (m.castShadow = true));
  return { g, arms, hat };
}

function makeElf() {
  const g = new THREE.Group();
  const p = [];
  const OR = '#f59a4e';
  for (const k of [-1, 1]) {
    p.push([CYL, OR, [k * 0.24, 0.42, 0], [0.12, 0.8, 0.12]]);
    p.push([BALL, '#3f8f3c', [k * 0.26, 0.12, 0.12], [0.18, 0.13, 0.32]]);
    p.push([BALL, '#ffd23c', [k * 0.26, 0.2, 0.44], 0.08]);
    p.push([CONE, '#ffc79c', [k * 0.5, 1.72, 0], [0.11, 0.42, 0.08], [0, 0, -k * 1.35]]); // oreilles pointues
  }
  p.push([BALL, OR, [0, 1.06, 0], [0.5, 0.46, 0.42]]);
  p.push([CYL, '#6cb52d', [0, 1.38, 0], [0.33, 0.12, 0.3]]);
  p.push([CYL, '#5a3a22', [0, 0.96, 0], [0.505, 0.1, 0.43]]);
  p.push([BOX, '#ffd23c', [0, 0.96, 0.43], [0.18, 0.15, 0.05]]);
  face(p, 1.7, 0.02, '#ffc79c', 0.38);
  p.push([new THREE.TorusGeometry(0.13, 0.025, 6, 12, Math.PI), EYE, [0, 1.6, 0.36], 1, [0, 0, Math.PI]]);
  g.add(new THREE.Mesh(merge(p), paintMat));
  const arms = [-1, 1].map((k) => {
    const G = new THREE.Group();
    G.position.set(k * 0.42, 1.24, 0.05);
    G.add(new THREE.Mesh(merge([[CYL, OR, [0, -0.28, 0], [0.1, 0.56, 0.1]], [BALL, OR, [0, 0, 0], 0.13], [BALL, '#ffc79c', [0, -0.62, 0], 0.13]]), paintMat));
    g.add(G);
    return G;
  });
  // Le grand bonnet vert penché : bandes sombres, point rouge, pompon orange
  const hat = new THREE.Group();
  hat.position.set(0, 1.95, 0);
  const h = [];
  for (let i = 0; i < 10; i++) {
    const t = i / 9;
    const r = 0.42 * (1 - t * 0.55);
    h.push([CYL, i === 5 || i === 7 ? '#3a2340' : i % 2 ? '#7cc436' : '#6cb52d', [t * t * 0.42, t * 1.22, 0], [r, 0.15, r], [0, 0, -t * 0.5]]);
  }
  h.push([CYL, '#4a3556', [0, 0.02, 0], [0.47, 0.13, 0.45]]);
  h.push([BALL, '#e33030', [0.13, 0.52, 0.33], 0.075]);
  h.push([BALL, '#ff9b52', [0.52, 1.42, 0], 0.24]);
  for (let i = 0; i < 6; i++) h.push([BALL, '#ffb074', [0.52 + Math.cos(i) * 0.15, 1.42 + Math.sin(i) * 0.15, 0.1], 0.12]);
  hat.add(new THREE.Mesh(merge(h), paintMat));
  g.add(hat);
  g.traverse((m) => m.isMesh && (m.castShadow = true));
  return { g, arms, hat };
}

export function makeNoel(S) {
  const g = new THREE.Group();
  const R = rng(2512);
  const D = S.noel;
  const parts = [];
  const glow = [];

  // ---- Le sol : une banquise de neige, de la glace et des stalactites dessous
  const { L, R: RR } = S.blocks[0];
  const W = RR - L;
  parts.push([BOX, '#8fb4dc', [0, -1.72, -1.4], [W - 0.2, 2.5, 5.4]]);
  parts.push([BOX, '#a9cbea', [0, -0.75, -1.4], [W - 0.08, 0.9, 5.6]]);
  parts.push([BOX, '#f3f8ff', [0, -0.16, -1.4], [W, 0.32, 5.8]]);
  parts.push([BOX, '#ffffff', [0, -0.05, 1.5], [W + 0.03, 0.1, 0.06]]);
  for (let i = 0; i < 44; i++) {
    const x = L + 0.35 + ((W - 0.7) * i) / 43;
    parts.push([BALL, '#f3f8ff', [x, -0.32, 1.42], [0.4 + R() * 0.15, 0.2 + R() * 0.16, 0.14]]);
    if (R() > 0.35) parts.push([CONE, R() > 0.5 ? '#d8efff' : '#b9dcf7', [x, -0.8 - R() * 0.2, 1.4], [0.1, 0.6 + R() * 0.7, 0.1], [Math.PI, 0, 0]]);
    if (i % 2) parts.push([ROCK, ['#7ba3d0', '#9cc2e8', '#6b93c4'][i % 3], [x, -1.5 - R() * 1.1, 1.24], 0.2 + R() * 0.24, [i, x, 0], true]);
  }
  for (let i = 0; i < 22; i++) parts.push([CONE, ['#7ba3d0', '#8fb4dc', '#a9cbea'][i % 3], [L + 0.9 + ((W - 1.8) * i) / 21, -3.8 - R(), -1.4 + (R() - 0.5) * 2.4], [0.8 + R() * 0.5, 2 + R() * 2.6, 1.2], [Math.PI, i, 0], true]);
  for (let i = 0; i < 16; i++) parts.push([BALL, '#ffffff', [L + 0.9 + R() * (W - 1.8), 0, -3.5 - R() * 0.5], [0.7 + R() * 0.9, 0.24 + R() * 0.2, 0.5]]);

  // Sapins, sucres d'orge et petits paquets, derrière les combattants
  for (const [x, s] of [[-13.4, 1.15], [-12.3, 0.8], [-3.6, 0.95], [3.4, 0.9], [11, 1.05], [13.7, 1.2]]) fir(parts, x, 0, -3.7, s, R);
  for (const [x, k] of [[-12.6, 1], [13.6, -1]]) {
    for (let i = 0; i < 9; i++) parts.push([CYL, i % 2 ? '#ffffff' : '#e8323c', [x, 0.15 + i * 0.3, -2.5], [0.14, 0.31, 0.14]]);
    for (let i = 0; i < 7; i++) {
      const a = (i / 6) * Math.PI;
      parts.push([BALL, i % 2 ? '#e8323c' : '#ffffff', [x + k * (0.4 - Math.cos(a) * 0.4), 2.75 + Math.sin(a) * 0.42, -2.5], 0.16]);
    }
  }
  [[-0.5, 0.42, '#e8505a', '#ffffff'], [0.2, 0.3, '#5bbf6a', '#ffd23c'], [-3.5, 0.36, '#ffd23c', '#e8505a'], [10.9, 0.4, '#5bbf6a', '#ffffff']].forEach(([x, s, a, b]) => {
    parts.push([BOX, a, [x, s, -2.9], [s * 2, s * 2, s * 2], [0, x, 0]], [BOX, b, [x, s, -2.9], [s * 0.4, s * 2.04, s * 2.04], [0, x, 0]], [BOX, b, [x, s, -2.9], [s * 2.04, s * 2.04, s * 0.4], [0, x, 0]]);
  });
  // Guirlande de lumières tendue derrière
  const bulbs = [];
  const wire = (i) => [L + 0.6 + (i / 56) * (W - 1.2), 6.9 - 1.2 * Math.abs(Math.sin((i / 56) * Math.PI * 4)) ** 1.4];
  for (let i = 0; i <= 56; i++) {
    const [x, y] = wire(i);
    const [x2, y2] = wire(i + 1);
    if (i < 56) parts.push([BOX, '#24443a', [(x + x2) / 2, (y + y2) / 2, -4.6], [Math.hypot(x2 - x, y2 - y) + 0.03, 0.05, 0.05], [0, 0, Math.atan2(y2 - y, x2 - x)]]);
    if (i % 2 === 0) bulbs.push([x, y - 0.16]);
  }
  for (const x of [-13.8, -6.9, 0, 6.9, 13.8]) parts.push([CYL, '#7a5238', [x, 3.5, -4.7], [0.09, 7, 0.09]], [BALL, '#ffd23c', [x, 7.1, -4.7], 0.2]);

  const ground = new THREE.Mesh(merge(parts), paintMat);
  ground.receiveShadow = true;
  g.add(ground);

  // Les ampoules clignotent par couleur
  const lampCols = ['#ff5a5a', '#ffd84a', '#5fe08a', '#5ab8ff'];
  const lamps = lampCols.map((c, k) => {
    const m = new THREE.Mesh(merge(bulbs.filter((_, i) => i % 4 === k).map(([x, y]) => [BALL, '#ffffff', [x, y, -4.55], [0.12, 0.16, 0.12]])), new THREE.MeshBasicMaterial({ color: c, fog: false, toneMapped: false }));
    g.add(m);
    return { m, c: new THREE.Color(c) };
  });

  // ---- Au loin : îles enneigées, village, et un sapin de Noël géant
  const far = [];
  const isle = (x, y, z, s) => {
    far.push([BALL, '#eef6ff', [x, y, z], [9 * s, 1.3 * s, 5 * s]]);
    for (let i = 0; i < 7; i++) far.push([CONE, ['#7f9fd0', '#94b3de', '#6c8cc0'][i % 3], [x + (i - 3) * 2.1 * s, y - (3.4 - Math.abs(i - 3) * 0.55) * s, z], [2 * s, (6.4 - Math.abs(i - 3)) * s, 2.6 * s], [Math.PI, i, 0], true]);
  };
  isle(-23, 1.5, -34, 1.05);
  isle(24, 3, -38, 1.15);
  isle(1, -3.5, -44, 1.7);
  cabin(far, glow, -26.5, 2.6, -32, 1.4, 0.35, '#b9694c', R);
  cabin(far, glow, -20.6, 2.6, -32.5, 1.15, 0.1, '#9a7bb8', R);
  cabin(far, glow, 21, 4.3, -36, 1.4, -0.2, '#c07a4a', R);
  cabin(far, glow, 27.4, 4.2, -36.5, 1.2, -0.45, '#6f9a80', R);
  for (const [x, y, z, s] of [[-30.5, 2.4, -33, 1.5], [-23.3, 2.6, -35, 1.7], [-16.6, 2.2, -33.5, 1.3], [17.2, 4, -37, 1.4], [24.4, 4.2, -39, 1.8], [31.4, 3.8, -37, 1.5], [-10.5, -2.6, -43, 1.9], [12.5, -2.6, -43, 1.9]]) fir(far, x, y, z, s, R);
  for (let i = 0; i < 7; i++) {
    const r = 7.6 - i * 0.98;
    const y = 1.4 + i * 2.5;
    far.push([new THREE.ConeGeometry(1, 1, 14), ['#17604a', '#1d7054', '#23805f'][i % 3], [1, y, -44], [r, 4.4, r], [0, i, 0], true]);
    const n = 11 - i;
    for (let k = 0; k < n; k++) {
      const a = ((k + (i % 2) * 0.5) / n) * Math.PI;
      glow.push([BALL, lampCols[(k + i) % 4], [1 + Math.cos(a) * r * 0.93, y - 1.75, -44 + Math.sin(a) * r * 0.93], 0.36]);
    }
  }
  const star = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 + Math.PI / 2;
    const q = i % 2 ? 0.75 : 1.7;
    star[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q);
  }
  glow.push([new THREE.ExtrudeGeometry(star, { depth: 0.4, bevelEnabled: false }), '#ffe36a', [1, 19.4, -43]]);
  g.add(new THREE.Mesh(merge(far), paintMat));
  const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, toneMapped: false });

  // La lune, et la petite tache bleue que Noé a mise tout en haut à droite : une étoile bleue
  glow.push([BALL, (x, y) => (Math.hypot(x - 0.3, y - 0.2) < 0.25 || Math.hypot(x + 0.35, y + 0.3) < 0.18 ? '#ece2c4' : '#fff7dd'), [-52, 50, -170], 9]);
  glow.push([BALL, '#3f6bff', [25, 21, -40], [0.9, 0.9, 0.9]], [CONE, '#6f95ff', [27, 21.9, -40.2], [0.62, 4.2, 0.62], [0, 0, -1.15]]);
  g.add(new THREE.Mesh(merge(glow), glowMat));

  // ---- Les cadeaux
  const shade = (m) => {
    m.castShadow = m.receiveShadow = true;
    return m;
  };
  const LIGHT = '#2f9fdf', DARK = '#2f55cf';
  const blues = D.blues.map((b) => {
    const w = b.R - b.L;
    const q = b.big
      ? giftParts(w, b.y, (i, j) => (i === j ? DARK : LIGHT), '#ffd91f', '#ffe95e', 1.55) // les quatre bleus du dessin
      : giftParts(w, b.y, () => '#2593dc', '#8f661d', '#a87c2c', 0.95);
    const G = new THREE.Group();
    G.position.set((b.L + b.R) / 2, 0, 0);
    G.add(shade(new THREE.Mesh(merge(q.body), paintMat)));
    const light = new THREE.Mesh(lightGeo(w * 0.86, 3.4), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
    light.position.set(0, q.bh + 1.5, -2);
    light.visible = false;
    G.add(light);
    const lid = new THREE.Group();
    lid.add(shade(new THREE.Mesh(merge(q.lid), paintMat)));
    lid.position.set(0, b.y, 0);
    G.add(lid);
    g.add(G);
    return { G, lid, light, y: b.y };
  });
  const blacks = D.blacks.map((b, i) => {
    const w = b.R - b.L;
    const q = giftParts(w, b.y, () => '#3b3646', i ? '#5f5570' : '#6a5a84', '#83739c', i ? 0.62 : 0.85);
    // Le petit a des points, comme sur le dessin
    if (i) for (const [u, v] of [[-0.3, 0.75], [0.28, 0.82], [-0.27, 0.25], [0.3, 0.2]]) q.body.push([BALL, '#6d6180', [u * w, v * q.bh, Z0 + 0.01], [0.11, 0.11, 0.04]]);
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#ff2a12', emissiveIntensity: 0 });
    const G = new THREE.Group();
    const lid = shade(new THREE.Mesh(merge(q.lid), mat));
    lid.position.y = b.y;
    G.add(shade(new THREE.Mesh(merge(q.body), mat)), lid);
    G.position.set((b.L + b.R) / 2, 0, 0);
    g.add(G);
    return { G, mat, x: (b.L + b.R) / 2, y: b.y };
  });

  const santa = makeSanta();
  santa.g.position.set(D.santa.x, 0, -1.55);
  santa.g.scale.setScalar(1.06);
  g.add(santa.g);
  const elf = makeElf();
  elf.g.position.set(D.elf.x, 0, -1.6);
  elf.g.scale.setScalar(1.12);
  g.add(elf.g);

  // ---- Le compte à rebours du lutin
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const count = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, fog: false, toneMapped: false }));
  count.renderOrder = 20;
  count.visible = false;
  g.add(count);
  let shown = 0;
  const draw = (n) => {
    if (n === shown) return;
    shown = n;
    const c = cv.getContext('2d');
    c.clearRect(0, 0, 128, 128);
    c.fillStyle = '#e02a2a';
    c.beginPath();
    c.arc(64, 64, 56, 0, Math.PI * 2);
    c.fill();
    c.lineWidth = 8;
    c.strokeStyle = '#ffffff';
    c.stroke();
    c.fillStyle = '#ffffff';
    c.font = '900 76px system-ui, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(String(n), 64, 69);
    tex.needsUpdate = true;
  };

  // ---- Le traîneau et ses rennes, qui passent au loin
  const sl = [];
  sl.push([BOX, '#d42a34', [-3.4, 0.6, 0], [2.4, 0.7, 1]], [BOX, '#d42a34', [-4.4, 1.2, 0], [0.4, 1.1, 1]], [BOX, '#ffd23c', [-3.4, 0.05, 0], [3.2, 0.12, 1.1]], [BALL, '#8f661d', [-3.9, 1.5, 0], [0.7, 0.8, 0.5]], [BALL, '#e02a2a', [-2.9, 1.3, 0], [0.4, 0.5, 0.4]], [BALL, '#ffcfa8', [-2.8, 1.9, 0], 0.26], [CONE, '#e02a2a', [-2.85, 2.3, 0], [0.25, 0.6, 0.25]]);
  for (let i = 0; i < 4; i++) {
    const x = i * 1.9;
    sl.push([BALL, '#8a5a38', [x, 0.7, 0], [0.62, 0.34, 0.3]], [BALL, '#9b6844', [x + 0.68, 1.22, 0], [0.32, 0.22, 0.2]], [BALL, i === 3 ? '#ff3a3a' : '#33221a', [x + 1, 1.2, 0], i === 3 ? 0.14 : 0.08]);
    for (const k of [-1, 1]) sl.push([BOX, '#7a4e30', [x + k * 0.35, 0.22, 0], [0.1, 0.75, 0.1], [0, 0, k * 0.5]], [BOX, '#d8b98a', [x + 0.55, 1.62, k * 0.1], [0.06, 0.6, 0.06], [k * 0.4, 0, 0.3]], [BOX, '#d8b98a', [x + 0.42, 1.75, k * 0.2], [0.34, 0.06, 0.06]]);
    sl.push([BOX, '#5a3a22', [x - 1, 0.75, 0], [1.6, 0.05, 0.05]]);
  }
  const sleigh = new THREE.Mesh(merge(sl), paintMat);
  sleigh.scale.setScalar(0.9);
  g.add(sleigh);

  // ---- Étoiles
  const sp = [];
  for (let i = 0; i < 420; i++) {
    const a = R() * Math.PI;
    const h = R() ** 0.8;
    const k = Math.sqrt(1 - h * h);
    sp.push(Math.cos(a) * k * 380, h * 380 + 14, -Math.sin(a) * k * 380);
  }
  const stg = new THREE.BufferGeometry();
  stg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  const stars = new THREE.Points(stg, new THREE.PointsMaterial({ size: 2.3, color: '#fff3d0', transparent: true, opacity: 0.85, fog: false, toneMapped: false, depthWrite: false }));
  stars.frustumCulled = false;
  g.add(stars);

  const crowd = makeCrowd(g, [[-19.5, -3, -16, 0.3], [19.5, -3, -16, -0.3]], '#c8323c');
  const snow = [makeMotes(['#ffffff', '#eaf4ff'], [0, 5, 1], [36, 24, 8], 4.2), makeMotes(['#ffffff', '#dcebff'], [2, 5, -10], [54, 30, 10], 3)];
  g.add(...snow);
  const flat = (v, k) => (REDUCED ? 0 : Math.sin(v) * k);

  return {
    group: g,
    cheer: crowd.cheer,
    update(dt, t, f, tide, sim) {
      crowd.update(dt, t);
      for (const s of snow) s.material.uniforms.time.value = t;
      lamps.forEach((q, k) => q.m.material.color.copy(q.c).multiplyScalar(REDUCED ? 1 : 0.75 + 0.45 * Math.max(0, Math.sin(t * 3 + k * 1.57))));
      const w = ((t * 0.035) % 1) * 150 - 75;
      sleigh.visible = !REDUCED;
      sleigh.position.set(w, 21 + Math.sin(t * 0.5) * 1.2, -58);
      sleigh.rotation.z = Math.cos(t * 0.5) * 0.06;
      const N = sim && sim.noel;
      const warn = N && N.next >= 0;
      const joy = N ? Math.min(1, N.santa.joy / 15) : 0;
      // Le Père Noël : il salue, et saute de joie quand on le touche
      santa.g.position.y = Math.abs(flat(t * 11, 0.28)) * joy;
      santa.g.rotation.set(0, -0.32, flat(t * 1.6, 0.03) * (1 - joy));
      santa.arms[0].rotation.z = -0.35 - joy * 2.3 + flat(t * 12, 0.25) * joy;
      santa.arms[1].rotation.z = joy > 0 ? 0.35 + joy * 2.3 - flat(t * 12, 0.25) * joy : 0.4 + flat(t * 2, 0.08);
      santa.hat.rotation.z = flat(t * 2.2, 0.05) - joy * flat(t * 11, 0.12);
      // Le lutin : il gigote, puis montre le cadeau qui va sauter
      const T = warn ? N.blacks[N.next] : null;
      const side = T ? Math.sign(T.x - D.elf.x) : 0;
      elf.g.position.y = Math.abs(flat(t * (warn ? 13 : 3), warn ? 0.26 : 0.05));
      elf.g.rotation.set(0, side * 0.75, flat(t * 2.4, 0.04));
      elf.arms[0].rotation.z = side < 0 ? -1.75 : warn ? -0.5 : -0.4 + flat(t * 3, 0.15);
      elf.arms[1].rotation.z = side > 0 ? 1.75 : warn ? 0.5 : 0.4 - flat(t * 3, 0.15);
      elf.hat.rotation.z = flat(t * 3, 0.06);
      count.visible = !!T;
      if (T) {
        draw(Math.max(1, Math.ceil(N.clock / 60)));
        count.position.set(T.x, T.y + 1.7, 0.6);
        count.scale.setScalar(1.3 + 0.35 * ((N.clock % 60) / 60));
      }
      blues.forEach((b, i) => {
        const q = N && N.blues[i].mode === 'open' ? N.blues[i].t : 0;
        const o = q > FLY ? Math.min(1, (q - FLY) / 8) * (1 - ease(clamp((q - SHUT + 28) / 26, 0, 1))) : 0;
        const shiver = q > 0 && q <= FLY ? flat(t * 60, 0.03) : 0;
        b.lid.position.set(shiver, b.y + o * 0.95, -o * 0.5);
        b.lid.rotation.x = -o * 0.55;
        b.light.visible = o > 0.01;
        b.light.material.opacity = o * 0.6;
      });
      blacks.forEach((b, i) => {
        const q = N ? N.blacks[i] : null;
        const m = q ? q.mode : 'ok';
        b.G.visible = m !== 'gone';
        let k = 1;
        let dx = 0;
        let e = 0;
        let y = 0;
        if (m === 'warn') {
          const u = 1 - N.clock / WARN;
          k = 1 + u * 0.09 + flat(t * (14 + u * 22), 0.035);
          dx = flat(t * 71, 0.02 + u * 0.06);
          e = 0.12 + u * 0.35 + (REDUCED ? 0 : Math.max(0, Math.sin(t * (9 + u * 20))) * 0.4);
        } else if (m === 'back') {
          // Le nouveau tombe du ciel, et s'écrase un peu en arrivant
          const u = q.t / BACK;
          y = 9 * (1 - Math.min(1, u / 0.75)) ** 1.4;
          k = u > 0.75 ? 1 + 0.1 * Math.sin(((u - 0.75) / 0.25) * Math.PI) : 1;
        }
        b.mat.emissiveIntensity = e;
        b.G.position.set(b.x + dx, y, 0);
        b.G.scale.set(k, m === 'back' ? 2 - k : k, m === 'warn' ? 1 : k);
      });
    },
  };
}
