// Mars, d'après le dessin de Maxence : de gauche à droite, le soleil dans le coin, le grand cratère à deux pics, le
// Martien vert aux quatre épées violettes, la fusée rouge et blanche qui fume noir ; la Terre dans le ciel.
// Les règles sont dans mars.js ; ici on ne fait que dessiner.

import { objet } from './beau/formes.js';
import * as THREE from '../vendor/three.module.min.js';
import { peinture } from './beau/matieres.js';
import { lisse } from './beau/formes.js';
import { merge, makeCrowd, makeMotes, paintMat } from './details.js';
import { AIM, REST, COUNT } from './mars.js';

const REDUCED = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const rng = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const BOX = new THREE.BoxGeometry(1, 1, 1);
const ROCK = new THREE.IcosahedronGeometry(1, 0);
const BALL = new THREE.SphereGeometry(1, 16, 12);
const CONE = new THREE.ConeGeometry(1, 1, 9);
const BLADE = new THREE.ConeGeometry(1, 1, 4);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 16);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const flat = (v, k) => (REDUCED ? 0 : Math.sin(v) * k);

const REDS = ['#c8552e', '#b84826', '#d9683a', '#a63e22'];
const VIOLET = '#4b2f73';

// Un cratère : un anneau de roche autour d'un fond sombre. high(a) : hauteur du bord selon l'angle (0 : à droite, π/2 : au fond)
function craterGeo(hw, rz, high, out, front) {
  const N = 40;
  const P = [];
  const C = [];
  const col = new THREE.Color();
  const ring = (a) => {
    const h = high(a);
    const lean = 1 + h * 0.07; // les pics s'écartent, comme sur le dessin
    return [[0, 0.03], [hw * 0.98, 0.03], [hw * 1.1 * lean, h * 0.62], [hw * 1.24 * lean, h], [hw * 1.4 * lean, h * 0.72], [hw * (1.4 + out), 0.01]].map(([r, y]) => [Math.cos(a) * r, y, -Math.sin(a) * r * rz * (Math.sin(a) < 0 ? front : 1)]);
  };
  const cols = ['#7a2a1b', '#9c3b22', '#c25a30', '#ef9250', '#cf5f33'];
  for (let i = 0; i < N; i++) {
    const A = ring((i / N) * Math.PI * 2);
    const B = ring(((i + 1) / N) * Math.PI * 2);
    for (let k = 0; k < 5; k++) {
      for (const v of k ? [A[k], B[k], B[k + 1], A[k], B[k + 1], A[k + 1]] : [A[0], A[1], B[1]].reverse()) {
        P.push(...v);
        col.set(cols[k]).offsetHSL(0, 0, ((i * 7) % 5) * 0.008 - 0.016);
        C.push(col.r, col.g, col.b);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  lisse(g, 0.5);
  return g;
}

const craterMat = peinture({ vertexColors: true, side: THREE.DoubleSide, genre: 'roche' });

function makeMartian(...a) { return objet(makeMartian0)(...a); }
function makeMartian0() {
  const g = new THREE.Group();
  const LIGHT = '#a4dc4e';
  const DARK = '#6cb23a';
  const p = [];
  for (const k of [-1, 1]) {
    p.push([CYL, DARK, [k * 0.3, 0.72, 0], [0.15, 1.45, 0.15]], [BALL, DARK, [k * 0.36, 0.12, 0.14], [0.26, 0.15, 0.36]], [BALL, DARK, [k * 0.3, 0.75, 0.02], [0.19, 0.17, 0.19]]);
  }
  p.push([BALL, LIGHT, [0, 2.02, 0], [0.62, 0.82, 0.5]], [BALL, '#c4ec7c', [0, 1.92, 0.2], [0.42, 0.58, 0.36]]);
  for (let i = 0; i < 3; i++) p.push([BALL, DARK, [(i - 1) * 0.2, 2.42 - Math.abs(i - 1) * 0.06, 0.42], 0.06]);
  p.push([CYL, DARK, [0, 2.82, 0], [0.15, 0.2, 0.15]]);
  g.add(new THREE.Mesh(merge(p), paintMat));
  const head = new THREE.Group();
  head.position.set(0, 3.1, 0);
  const h = [[BALL, LIGHT, [0, 0, 0], [0.42, 0.37, 0.37]]];
  for (const k of [-1, 1]) {
    h.push([BALL, '#ffffff', [k * 0.16, 0.05, 0.28], [0.12, 0.12, 0.08]], [BALL, '#c4202a', [k * 0.14, 0.03, 0.345], [0.055, 0.065, 0.035]]);
    h.push([BOX, VIOLET, [k * 0.17, 0.18, 0.34], [0.26, 0.065, 0.07], [0, 0, k * 0.5]]); // sourcils fâchés
    // Les deux grandes cornes pointues
    h.push([new THREE.ConeGeometry(0.2, 1.05, 6), VIOLET, [k * 0.42, 0.62, -0.04], [1, 1, 0.7], [0, 0, -k * 0.5]], [new THREE.ConeGeometry(0.1, 0.7, 6), '#6b48a0', [k * 0.4, 0.56, 0.06], [1, 1, 0.6], [0, 0, -k * 0.5]]);
  }
  h.push([BOX, '#3a1c33', [0, -0.17, 0.32], [0.28, 0.07, 0.06]]);
  for (const x of [-0.08, 0.02, 0.1]) h.push([BLADE, '#ffffff', [x, -0.16, 0.36], [0.03, 0.08, 0.02], [Math.PI, 0, 0]]);
  head.add(new THREE.Mesh(merge(h), paintMat));
  g.add(head);
  // Quatre bras, une épée au bout de chacun
  const arms = [];
  for (const k of [-1, 1]) for (const j of [0, 1]) {
    const G = new THREE.Group();
    G.position.set(k * 0.45, j ? 2.4 : 1.88, 0.12);
    const m = new THREE.Mesh(merge([
      [BALL, DARK, [0, 0, 0], 0.15],
      [CYL, LIGHT, [k * 0.42, 0, 0], [0.095, 0.84, 0.095], [0, 0, Math.PI / 2]],
      [BALL, DARK, [k * 0.86, 0, 0], 0.15],
      [BOX, '#ffcf4a', [k * 0.99, 0, 0], [0.09, 0.42, 0.18]],
      [BLADE, VIOLET, [k * 1.55, 0, 0], [0.2, 1.08, 0.07], [0, 0, -k * Math.PI / 2]],
      [BLADE, '#8d68c9', [k * 1.5, 0, 0.03], [0.1, 0.86, 0.075], [0, 0, -k * Math.PI / 2]],
    ]), paintMat);
    G.add(m);
    G.rotation.y = -k * 0.38; // les lames viennent vers les combattants
    g.add(G);
    arms.push({ G, k, j });
  }
  g.traverse((m) => m.isMesh && (m.castShadow = true));
  return { g, head, arms };
}

function makeRocket(...a) { return objet(makeRocket0)(...a); }
function makeRocket0(h) {
  const g = new THREE.Group();
  const RED = '#e2342c';
  const WHITE = '#fbf6f0';
  const p = [];
  const prof = [[0.72, 0.55], [1.0, 1.1], [1.08, 2.4], [1.02, 4.2], [0.86, 5.7], [0.64, 6.7], [0.36, 7.35], [0, 7.6]].map(([r, y]) => new THREE.Vector2(r, y));
  p.push([new THREE.LatheGeometry(prof, 26), (x, y) => (y > 6.45 || (y > 4.45 && y < 5.45) || y < 0.95 ? RED : WHITE), [0, 0, 0]]);
  p.push([new THREE.CylinderGeometry(0.72, 0.9, 0.45, 20), '#4a4550', [0, 0.36, 0]]);
  for (const y of [0.98, 4.44, 5.5]) p.push([new THREE.TorusGeometry(y < 1 ? 0.98 : y < 5 ? 1.0 : 0.9, 0.05, 6, 26), RED, [0, y, 0], 1, [Math.PI / 2, 0, 0]]);
  // Le carré rouge du dessin : une fenêtre
  p.push([BOX, RED, [0, 3.35, 1.0], [0.86, 0.86, 0.18]], [BOX, '#8fd8ff', [0, 3.35, 1.06], [0.58, 0.58, 0.14]], [BOX, '#e8f8ff', [-0.13, 3.47, 1.13], [0.12, 0.26, 0.02], [0, 0, -0.5]]);
  for (const a of [0, 1, 2, 3]) {
    const r = a * Math.PI / 2;
    const fin = new THREE.Shape([[0, 0], [1.0, -0.75], [1.1, -0.1], [0.5, 1.15], [0, 1.7]].map(([x, y]) => new THREE.Vector2(x, y)));
    const G = new THREE.ExtrudeGeometry(fin, { depth: 0.16, bevelEnabled: false });
    G.translate(0.86, 0.75, -0.08);
    p.push([G, RED, [0, 0, 0], 1, [0, r, 0]]);
  }
  // Le balcon où l'on tient debout, et les barreaux où l'on s'accroche
  p.push([BOX, RED, [0, h - 0.09, 1.35], [1.5, 0.18, 2.5]], [BOX, '#ffcf4a', [0, h - 0.09, 2.62], [1.54, 0.1, 0.06]], [BOX, '#b3241f', [-0.5, h - 0.55, 1.15], [0.1, 1.1, 0.1], [-0.75, 0, 0]], [BOX, '#b3241f', [0.5, h - 0.55, 1.15], [0.1, 1.1, 0.1], [-0.75, 0, 0]]);
  for (const k of [-1, 1]) for (let i = 0; i < 9; i++) p.push([BOX, '#ffcf4a', [k * 0.86, 1.4 + i * 0.36, 0.86], [0.42, 0.06, 0.06], [0, k * 0.75, 0]]);
  const body = new THREE.Mesh(merge(p), paintMat);
  body.castShadow = body.receiveShadow = true;
  g.add(body);
  const fire = new THREE.Mesh(merge([
    [new THREE.ConeGeometry(0.66, 3.4, 14, 1, true), '#ff7a1e', [0, -1.6, 0], 1, [Math.PI, 0, 0]],
    [new THREE.ConeGeometry(0.42, 2.4, 12, 1, true), '#ffe27a', [0, -1.1, 0], 1, [Math.PI, 0, 0]],
  ]), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.9, depthWrite: false, fog: false, toneMapped: false, side: THREE.DoubleSide }));
  fire.position.y = 0.3;
  fire.visible = false;
  g.add(fire);
  return { g, fire };
}

function haloTex(stops) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const q = c.getContext('2d');
  const r = q.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [k, v] of stops) r.addColorStop(k, v);
  q.fillStyle = r;
  q.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function makeMars(S) {
  const g = new THREE.Group();
  const R = rng(1976);
  const D = S.mars;
  const parts = [];
  const { L, R: RR } = S.blocks[0];
  const W = RR - L;

  // ---- Le sol : une dalle de roche rouge, des ronds dedans comme sur le dessin, le vide dessous
  parts.push([BOX, '#8f3520', [0, -1.75, -1.4], [W - 0.5, 2.5, 5.4]], [BOX, '#a94426', [0, -0.8, -1.4], [W - 0.2, 1, 5.6]], [BOX, '#dd7440', [0, -0.17, -1.4], [W, 0.34, 5.8]], [BOX, '#f39a5c', [0, -0.05, 1.5], [W + 0.03, 0.1, 0.06]]);
  for (let i = 0; i < 46; i++) {
    const x = L + 0.35 + ((W - 0.7) * i) / 45;
    parts.push([BALL, '#dd7440', [x, -0.36, 1.42], [0.42 + R() * 0.15, 0.16 + R() * 0.18, 0.13]]);
    if (i % 2) parts.push([ROCK, REDS[i % 4], [x, -1.4 - R() * 1.2, 1.2], 0.22 + R() * 0.26, [i, x, 0], true]);
  }
  for (const [x, y, s] of [[-7.6, -1.35, 0.62], [-2.2, -1.75, 0.8], [0.4, -1.1, 0.5], [7.6, -1.6, 0.66], [11.6, -1.3, 0.42], [-12, -1.7, 0.5]]) parts.push([new THREE.TorusGeometry(0.8, 0.2, 7, 20), '#ec8b4e', [x, y, 1.34], [s * 1.15, s * 0.9, s]], [CYL, '#7a2a1b', [x, y, 1.3], [s * 0.8, 0.12, s * 0.62], [Math.PI / 2, 0, 0]]);
  for (let i = 0; i < 22; i++) parts.push([CONE, REDS[i % 4], [L + 0.9 + ((W - 1.8) * i) / 21, -3.8 - R(), -1.4 + (R() - 0.5) * 2.4], [0.8 + R() * 0.5, 2 + R() * 2.8, 1.2], [Math.PI, i, 0], true]);
  // Les deux bouts descendent vers le vide
  for (const k of [-1, 1]) for (let i = 0; i < 4; i++) parts.push([ROCK, REDS[i], [k * (14 - i * 0.1), -1 - i * 0.55, -1.2 - i * 0.5], [0.75, 0.8, 1.5], [i, 0, i * 2], true]);
  // Bosses, dunes et cailloux derrière les combattants
  for (let i = 0; i < 20; i++) parts.push([BALL, i % 3 ? '#d4683a' : '#c25a30', [L + 0.8 + R() * (W - 1.6), -0.05, -3.4 - R() * 0.6], [0.7 + R() * 1.1, 0.24 + R() * 0.35, 0.5]]);
  for (let i = 0; i < 26; i++) {
    const s = 0.08 + R() * 0.16;
    parts.push([ROCK, REDS[i % 4], [L + 0.5 + R() * (W - 1), s * 0.5, R() > 0.75 ? 1.1 : -1.9 - R() * 1.6], s, [i, i * 2, 0], true]);
  }
  // Cristaux violets, assortis aux épées
  for (const [x, z, s] of [[-13.2, -3.3, 1], [-6.3, -3.6, 0.8], [4.1, -3.5, 0.9], [8.1, -3.7, 0.7], [13.2, -3.2, 1.05]]) for (let i = 0; i < 4; i++) parts.push([new THREE.CylinderGeometry(0, 0.16, 1, 5), i % 2 ? '#8d68c9' : '#6b48a0', [x + (i - 1.5) * 0.24 * s, 0.4 * s, z + (i % 2) * 0.2], [s, s * (0.8 + R() * 0.7), s], [0, i, (1.5 - i) * 0.25], true]);
  // Un drapeau planté là
  parts.push([CYL, '#e8e2da', [-6.9, 1.1, -3.1], [0.04, 2.2, 0.04]], [BOX, '#3f8fe0', [-6.45, 1.95, -3.1], [0.9, 0.55, 0.03]], [BALL, '#ffffff', [-6.45, 1.95, -3.07], [0.16, 0.16, 0.02]]);
  // Le pas de tir
  const Q = D.rocket;
  const RZ = -1.95; // la fusée est juste derrière les combattants
  parts.push([CYL, '#4a3a40', [Q.x, 0.03, RZ], [1.75, 0.08, 1.75]], [new THREE.TorusGeometry(1.6, 0.09, 6, 30), '#ffcf4a', [Q.x, 0.08, RZ], 1, [Math.PI / 2, 0, 0]]);

  // ---- Les deux plaques orange du dessin
  for (const s of S.surf) {
    if (!s.soft || s.y === Q.h) continue;
    const w = s.R - s.L;
    const x = (s.L + s.R) / 2;
    parts.push([BOX, '#f0924f', [x, s.y - 0.09, -0.2], [w, 0.18, 2.3]], [BOX, '#ffb878', [x, s.y - 0.05, 0.97], [w + 0.03, 0.1, 0.05]], [BOX, '#c25a30', [x, s.y - 0.28, -0.2], [w - 0.24, 0.24, 2]]);
    for (let i = 0; i < 6; i++) parts.push([CONE, REDS[i % 4], [s.L + 0.4 + ((w - 0.8) * i) / 5, s.y - 0.68 + Math.abs(i - 2.5) * 0.07, -0.3], [0.42, 0.7, 0.6], [Math.PI, i, 0], true]);
  }
  const ground = new THREE.Mesh(merge(parts), paintMat);
  ground.receiveShadow = true;
  g.add(ground);

  // ---- Les cratères : le grand a deux pics, celui de droite un peu plus haut
  const bump = (a, c, w) => Math.exp(-(((a - c) / w) ** 2));
  const craters = D.craters.map((c, i) => {
    const high = i
      ? (a) => 0.24 + 0.2 * Math.max(0, Math.sin(a)) + 0.05 * Math.sin(a * 5 + i)
      : (a) => 0.28 + 0.75 * Math.max(0, Math.sin(a)) + 4.3 * bump(a, 0.72, 0.42) + 3.7 * bump(a, Math.PI - 0.72, 0.42);
    const m = new THREE.Mesh(craterGeo(c.hw, i ? 0.95 : 1.05, high, i ? 0.45 : 0.62, i ? 1 : 0.66), craterMat);
    m.position.set(c.x, 0, i ? -0.2 : -0.45);
    m.castShadow = m.receiveShadow = true;
    g.add(m);
    return { m, t: 0 };
  });

  const martian = makeMartian();
  martian.g.position.set(D.martian.x, 0, -1.25);
  g.add(martian.g);
  const rocket = makeRocket(Q.h);
  rocket.g.position.set(Q.x, 0, RZ);
  g.add(rocket.g);

  // ---- Le compte à rebours de la fusée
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
    c.fillStyle = '#e2342c';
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

  // ---- Le soleil, dans le coin en haut à gauche
  const U = D.sun;
  const sun = new THREE.Group();
  sun.position.set(U.x, U.y, -1.5);
  const glow = (t, s, z, o = 1) => {
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, opacity: o, depthWrite: false, fog: false, toneMapped: false, blending: THREE.AdditiveBlending }));
    m.scale.setScalar(s);
    m.position.z = z;
    return m;
  };
  const halo = glow(haloTex([[0, 'rgba(255,214,80,1)'], [0.42, 'rgba(255,170,40,.55)'], [1, 'rgba(255,120,20,0)']]), U.r * 4.4, -1, 0.75);
  sun.add(halo);
  const basic = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, toneMapped: false });
  const ball = new THREE.Mesh(merge([[new THREE.SphereGeometry(1, 30, 20), (x, y, z) => (Math.sin(x * 9 + y * 4) + Math.sin(y * 11 - z * 6) > 1.1 ? '#ffb71f' : '#ffdc2e'), [0, 0, 0], U.r]]), basic);
  sun.add(ball);
  const ray = [];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    ray.push([BLADE, i % 2 ? '#ff9a1f' : '#ffc52e', [Math.cos(a) * (U.r + 0.75), Math.sin(a) * (U.r + 0.75), 0], [0.55, i % 2 ? 1 : 1.5, 0.3], [0, 0, a - Math.PI / 2]]);
  }
  const rays = new THREE.Mesh(merge(ray), basic);
  sun.add(rays);
  g.add(sun);

  // ---- La Terre, au-dessus du Martien
  const land = (x, y, z) => {
    if (Math.abs(y) > 0.88) return '#f4fbff';
    const v = Math.sin(x * 3.1 + 1.2) + Math.sin(y * 4.3 + x * 2) + Math.sin(z * 3.7 - y * 2.2);
    return v > 1.05 ? '#57b35c' : v > 0.92 ? '#d9cf8a' : v < -1.75 ? '#e6f4ff' : '#3a8fe0';
  };
  const earth = new THREE.Mesh(merge([[new THREE.SphereGeometry(1, 60, 40), land, [0, 0, 0], 5.6]]), paintMat);
  earth.position.set(7, 19.5, -70);
  earth.rotation.z = 0.35;
  const air = glow(haloTex([[0, 'rgba(120,190,255,.9)'], [0.55, 'rgba(110,180,255,.55)'], [1, 'rgba(90,150,255,0)']]), 21, 0, 0.7);
  air.position.set(7, 19.5, -72);
  g.add(air, earth);

  // ---- Au loin : mesas, dunes, îles de roche, une petite base et une lune
  const far = [];
  const isle = (x, y, z, s) => {
    far.push([BALL, '#cf6a40', [x, y, z], [9 * s, 1.1 * s, 5 * s]]);
    for (let i = 0; i < 7; i++) far.push([CONE, ['#a3492f', '#b85434', '#8f3f2b'][i % 3], [x + (i - 3) * 2.1 * s, y - (3.4 - Math.abs(i - 3) * 0.55) * s, z], [2 * s, (6.4 - Math.abs(i - 3)) * s, 2.6 * s], [Math.PI, i, 0], true]);
  };
  const mesa = (x, y, z, s) => {
    for (const [r, h, k, c] of [[2.3, 1.2, 0.6, '#b85434'], [1.9, 1.3, 1.8, '#c8623a'], [1.6, 1.1, 2.9, '#d97646'], [1.62, 0.25, 3.5, '#eb9159']]) far.push([new THREE.CylinderGeometry(r * 0.88, r, h, 9), c, [x, y + k * s, z], s, [0, x, 0], true]);
  };
  isle(-23, 0.5, -34, 1.05);
  isle(24, 2, -38, 1.15);
  isle(0, -4.5, -46, 1.8);
  mesa(-28, 1, -34, 1.3);
  mesa(-19, 0.9, -36, 0.9);
  mesa(19, 2.6, -38, 1.1);
  mesa(-11, -3.4, -46, 1.7);
  mesa(12.5, -3.4, -47, 1.4);
  for (const [x, s] of [[24.5, 1.5], [28.2, 1.05]]) far.push([new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), '#e8f1f6', [x, 3, -37], 1.7 * s], [CYL, '#9fb4c4', [x, 3.05, -37], [1.8 * s, 0.35, 1.8 * s]], [BOX, '#4a5a6c', [x, 3.6, -37 + 1.62 * s], [0.6, 1, 0.3]]);
  far.push([BOX, '#9fb4c4', [26.5, 3.4, -37], [2.4, 0.6, 0.7]]);
  for (const [x, y, z, s] of [[-13, 15, -52, 1.2], [21, 17, -60, 1.5], [30, 11, -55, 1], [-34, 8, -60, 1.6]]) far.push([ROCK, '#a3492f', [x, y, z], [1.5 * s, s, s], [x, y, 0], true]);
  g.add(new THREE.Mesh(merge(far), paintMat));
  // La planète elle-même, très loin en bas
  const globe = new THREE.Mesh(merge([[new THREE.SphereGeometry(1, 80, 40, 0, Math.PI * 2, 0, 1.1), (x, y, z) => (Math.sin(x * 23 + z * 9) + Math.sin(z * 31 - x * 7) > 1 ? '#a64a30' : '#b95636'), [0, -272, -190], 250]]), peinture({ vertexColors: true, fog: false }));
  g.add(globe);
  const moon = new THREE.Mesh(merge([[ROCK, '#d9b59a', [-46, 58, -170], [6, 5, 5], [1, 2, 0]], [BALL, '#f0d5b8', [62, 46, -175], 3.2]]), basic);
  g.add(moon);

  // ---- Un petit robot se promène au fond
  const rover = new THREE.Group();
  const r = [[BOX, '#f2ece2', [0, 0.42, 0], [0.9, 0.2, 0.5]], [BOX, '#3f6bb0', [-0.1, 0.56, 0], [0.8, 0.05, 0.6]], [CYL, '#b8b0a8', [0.34, 0.75, 0], [0.03, 0.5, 0.03]], [BOX, '#f2ece2', [0.36, 1.02, 0], [0.24, 0.16, 0.3]], [BALL, '#2a2530', [0.49, 1.02, 0.08], 0.05], [BALL, '#2a2530', [0.49, 1.02, -0.08], 0.05]];
  for (const x of [-0.34, 0, 0.34]) for (const z of [-0.28, 0.28]) r.push([CYL, '#3a3440', [x, 0.16, z], [0.16, 0.1, 0.16], [Math.PI / 2, 0, 0]]);
  rover.add(new THREE.Mesh(objet(merge)(r), paintMat));
  rover.position.z = -3;
  g.add(rover);

  // ---- Étoiles orange
  const sp = [];
  for (let i = 0; i < 380; i++) {
    const a = R() * Math.PI;
    const h = R() ** 0.8;
    const k = Math.sqrt(1 - h * h);
    sp.push(Math.cos(a) * k * 380, h * 380 + 14, -Math.sin(a) * k * 380);
  }
  const stg = new THREE.BufferGeometry();
  stg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  const stars = new THREE.Points(stg, new THREE.PointsMaterial({ size: 2.5, color: '#ffc78a', transparent: true, opacity: 0.9, fog: false, toneMapped: false, depthWrite: false }));
  stars.frustumCulled = false;
  g.add(stars);

  const crowd = makeCrowd(g, [[-19.5, -3, -16, 0.3], [19.5, -3, -16, -0.3]], '#6b48a0');
  const dust = [makeMotes(['#ffb27a', '#e88a50'], [0, 4, 1], [36, 18, 8], 0.5)];
  g.add(...dust);

  return {
    group: g,
    cheer: crowd.cheer,
    spring(i) {
      craters[i].t = 1;
    },
    update(dt, t, f, tide, sim, alpha = 0) {
      crowd.update(dt, t);
      for (const s of dust) s.material.uniforms.time.value = t;
      if (!REDUCED) {
        rays.rotation.z = t * 0.12;
        ball.rotation.y = t * 0.1;
        earth.rotation.y = t * 0.05;
      }
      halo.scale.setScalar(U.r * (4.4 + flat(t * 1.7, 0.25)));
      const w = Math.sin(t * 0.16);
      rover.position.x = REDUCED ? -2 : -2 + w * 4;
      rover.rotation.y = Math.cos(t * 0.16) >= 0 ? 0 : Math.PI;
      for (const c of craters) {
        c.t = Math.max(0, c.t - dt * 3);
        c.m.scale.set(1 + c.t * 0.07, 1 - 0.16 * Math.sin(c.t * Math.PI), 1);
      }
      const M = sim && sim.mars;
      // Le Martien : il se dandine, arme ses quatre épées, puis les plante
      const A = M ? M.martian : { mode: 'idle', t: 0, dir: 1 };
      const q = A.t + alpha;
      const aim = A.mode === 'aim' ? clamp(q / AIM, 0, 1) : 0;
      const hit = A.mode === 'stab' ? clamp(q / 4, 0, 1) : A.mode === 'rest' ? 1 - clamp(q / REST, 0, 1) : 0;
      martian.g.position.y = Math.abs(flat(t * 2.4, 0.05)) + hit * 0.12;
      martian.g.rotation.set(0, A.dir * (aim + hit) * 0.25, flat(t * 1.3, 0.03) - A.dir * hit * 0.16);
      martian.head.rotation.set(aim * 0.2, flat(t * 0.7, 0.35) * (1 - aim - hit) + A.dir * (aim + hit) * 0.5, flat(t * 1.9, 0.06));
      for (const { G, k, j } of martian.arms) {
        const mine = k === A.dir ? 1 : 0.35;
        G.scale.x = 1 - aim * 0.28 * mine + hit * 0.34 * mine;
        G.rotation.z = k * ((j ? 0.12 : -0.12) + flat(t * 3 + j * 1.6 + k, 0.09) * (1 - hit) + aim * 0.45 * (j ? 1 : -1) * mine - hit * 0.1 * (j ? 1 : -1));
      }
      // La fusée
      const F = M ? M.rocket : { mode: 'ok', t: 0, up: 0 };
      rocket.g.visible = F.mode !== 'gone';
      const shake = F.mode === 'warn' ? 0.02 + 0.05 * (1 - F.t / COUNT) : F.mode === 'fly' && F.up < 3 ? 0.05 : 0;
      rocket.g.position.set(Q.x + flat(t * 67, shake), F.up, RZ);
      const burn = F.mode === 'fly' ? 1 : F.mode === 'back' ? 0.75 : F.mode === 'warn' && F.t < 60 ? 0.35 * (1 - F.t / 60) : 0;
      rocket.fire.visible = burn > 0.02 && (F.up > 0.3 || F.mode === 'warn');
      rocket.fire.scale.set(0.8 + burn * 0.3, Math.max(0.05, burn * (0.9 + flat(t * 41, 0.15))) * clamp(0.25 + F.up / 3, 0.25, 1), 0.8 + burn * 0.3);
      count.visible = F.mode === 'warn' && F.t > 0;
      if (count.visible) {
        draw(Math.max(1, Math.ceil(F.t / 60)));
        count.position.set(Q.x, Q.h + 2.7, 0.6);
        count.scale.setScalar(1.4 + 0.35 * ((F.t % 60) / 60));
      }
    },
  };
}
