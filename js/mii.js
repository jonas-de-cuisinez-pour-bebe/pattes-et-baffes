// Bonhomme perso : une tête caricaturale et un petit corps, fabriqués à partir des traits (perso.js).
// Tout ce qui est fixe est fondu en une seule peau, posée sur les mêmes articulations que les animaux sculptés :
// mêmes animations, et presque le même coût à dessiner.

import { greffe } from './beau/matieres.js';
import { theme } from './beau/formes.js';
import * as THREE from '../vendor/three.module.min.js';
import { SPH, mat, add, group, eyes } from './models.js';
import * as acc from './accessoires.js';
import * as par from './parures.js';
import { poing } from './badass.js';

const { sin, cos, PI, abs, max, min, hypot, atan2, sqrt } = Math;
const clamp = (v, a, b) => min(b, max(a, v));
const step = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const mix = (a, b, k) => a + (b - a) * k;
const teinte = (hex, k) => { const c = new THREE.Color(hex); return k < 0 ? c.multiplyScalar(1 + k) : c.lerp(new THREE.Color('#ffffff'), k); };

const HIPS = 0.44;
const TETE = 1.29; // hauteur du centre de la tête

// ---- Boule déformée, sans couture : f(direction) donne le point
function boule(f, nu = 56, nv = 40) {
  const p = [];
  const idx = [];
  const d = [0, 0, 0];
  for (let j = 0; j <= nv; j++) {
    const th = (j / nv) * PI;
    for (let i = 0; i < nu; i++) {
      const ph = (i / nu) * PI * 2;
      d[0] = sin(th) * sin(ph);
      d[1] = cos(th);
      d[2] = sin(th) * cos(ph);
      p.push(...f(d));
    }
  }
  for (let j = 0; j < nv; j++) {
    for (let i = 0; i < nu; i++) {
      const a = j * nu + i;
      const b = j * nu + ((i + 1) % nu);
      idx.push(a, a + nu, b, b, a + nu, b + nu);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// Points bien répartis sur une boule
function semis(n) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const y = 1 - (2 * (i + 0.5)) / n;
    const r = sqrt(1 - y * y);
    const a = i * 2.39996;
    out.push([r * sin(a), y, r * cos(a)]);
  }
  return out;
}

const tube = (pts, r, closed = false) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q)), closed), closed ? 40 : 18, r, 7, closed);
const PTI = new THREE.SphereGeometry(1, 16, 11);
const BOUCLE = new THREE.SphereGeometry(1, 10, 7);
const PTI2 = new THREE.SphereGeometry(0.02, 10, 7);
const PTI3 = new THREE.IcosahedronGeometry(0.0075, 1);
const M4 = new THREE.Matrix4();
const QT = new THREE.Quaternion();
const EU = new THREE.Euler();
const place = (g, p = [0, 0, 0], s = [1, 1, 1], r = [0, 0, 0]) => g.clone().applyMatrix4(M4.compose(new THREE.Vector3(...p), QT.setFromEuler(EU.set(...r)), new THREE.Vector3(...s)));

// Formes de visage : [largeur, hauteur, resserrement de la mâchoire, angles]
const VISAGES = { rond: [0.335, 0.315, 0.06, 0], ovale: [0.305, 0.34, 0.2, 0], carre: [0.315, 0.33, 0, 0.55], long: [0.28, 0.375, 0.14, 0.12], coeur: [0.325, 0.335, 0.4, 0] };

export function buildMii(def, pal) {
  const T = def.traits;
  // Caricature : on pousse ce qui s'écarte de la moyenne
  const car = (k) => clamp(0.5 + (T[k] - 0.5) * 1.5, -0.1, 1.1);
  const M = {
    skin: mat('#ffffff', 0.72), eyeW: mat('#fbfbf7', 0.35), iris: mat(T.iris, 0.3), eyeB: mat('#111111', 0.25), shine: mat('#ffffff', 0.3),
    lid: mat(teinte(T.peau, -0.1), 0.75), brow: mat(teinte(T.chapeau === 'aucun' && T.coiffure !== 'chauve' ? T.cheveux : T.barbe_c, -0.18), 0.8),
    lip: mat(T.levres > 0.55 ? T.levres_c : teinte(T.levres_c, -0.25), 0.55), gorge: mat('#6a1f24', 0.5), dent: mat('#ffffff', 0.35), langue: mat('#e0717c', 0.4),
  };
  M.skin.vertexColors = true;
  greffe(M.skin, { perso: true, cle: 'mii' });
  const R = { def, mats: Object.values(M), eyes: [], lids: [], ears: [], tail: null, tongue: null, trunk: null, cy: 0.8, headR: 0.32, headS: [1, 1, 1] };
  R.root = new THREE.Group();
  R.spin = group(R.root, [0, R.cy * def.s, 0]);
  R.face = group(R.spin, [0, -R.cy * def.s, 0]);
  R.scaleG = group(R.face);
  R.scaleG.scale.setScalar(def.s);
  R.center = group(R.scaleG, [0, R.cy, 0]);
  R.body = group(R.center, [0, -R.cy, 0]);
  R.hips = group(R.body, [0, HIPS, 0]);
  R.upper = group(R.hips);
  R.chest = group(R.upper, [0, 0.5, 0]);
  R.head = group(R.chest, [0, TETE - HIPS - 0.5 - (def.parure ? 0 : 0.035), 0]);
  R.info = { pose: { arm: 0, leg: 0 }, ka: 1, kl: 1 };
  R.morphs = [0, 0, 0];
  const J = (R.J = {});
  const car1 = { mince: 0.86, moyenne: 1, costaude: 1.2 }[T.carrure];
  // Carrure de bagarreur ; les boss gardent la leur, leurs costumes sont taillés dessus
  const FORT = !def.parure;
  const EP = 0.187 + 0.055 * car1 + (FORT ? 0.035 : 0); // demi-largeur aux épaules
  for (const [k, s] of [['L', 1], ['R', -1]]) {
    const arm = (R[`arm${k}`] = group(R.chest, [s * EP, -0.06, 0]));
    J[`fore${k}`] = group(arm, [0, -0.165, 0]);
    J[`hand${k}`] = group(J[`fore${k}`], [0, -0.155, 0.004]);
    const leg = (R[`leg${k}`] = group(R.hips, [s * 0.105 * mix(1, car1, 0.6), 0.015, 0]));
    J[`shin${k}`] = group(leg, [0, -0.19, 0.02]);
    J[`foot${k}`] = group(J[`shin${k}`], [0, -0.18, -0.032]);
  }
  R.grip = group(J.handR, [0, -0.07, 0.03]);
  J.jaw = group(R.head);

  // ---- Peau unique : chaque morceau est posé dans le repère du modèle, avec son articulation
  const OS = ['hips', 'upper', 'head', 'armL', 'armR', 'legL', 'legR', 'foreL', 'foreR', 'handL', 'handR', 'shinL', 'shinR', 'footL', 'footR'];
  const os = (n) => R[n] || J[n];
  R.root.updateMatrixWorld(true);
  const inv = R.scaleG.matrixWorld.clone().invert();
  const POSE = OS.map((n) => new THREE.Matrix4().multiplyMatrices(inv, os(n).matrixWorld));
  const B = { p: [], n: [], c: [], si: [], sw: [], i: [], m: [] };
  // La matière de chaque point se devine à sa couleur : peau, tissu, poil, métal ou cuir
  const TEINTES = [];
  for (const [c, m] of [[T.peau, 13], [T.cheveux, 17], [T.barbe_c, 17], [pal.main, 7], [T.haut_c, 7], [T.chapeau_c, 7], [def.pantalon || '#3b4a66', 7], ...(def.parure ? [['#f0c040', 12], ['#d9b46a', 12], ['#e0a83a', 12]] : [])]) for (const k of [-0.32, -0.2, -0.1, 0, 0.1, 0.25]) TEINTES.push([new THREE.Color(teinte(c, k)), m]);
  const VUE = new Map();
  const genreDe = (c) => {
    const k = `${(c.r * 60) | 0},${(c.g * 60) | 0},${(c.b * 60) | 0}`;
    let g = VUE.get(k);
    if (g === undefined) {
      let d = 0.004;
      g = 0;
      for (const [q, m] of TEINTES) { const e = (q.r - c.r) ** 2 + (q.g - c.g) ** 2 + (q.b - c.b) ** 2; if (e < d) { d = e; g = m; } }
      VUE.set(k, g);
    }
    return g;
  };
  const c0 = new THREE.Color();
  // couleur : une teinte, ou une fonction du point ; poids : une articulation, ou [a, b, fonction du point → part de b]
  const pose = (g, couleur, bone, poids = null) => {
    const b = OS.indexOf(bone);
    const G = g.clone().applyMatrix4(POSE[b]);
    const P = G.attributes.position;
    const N = G.attributes.normal;
    const O = g.attributes.position;
    const at = B.p.length / 3;
    const fixe = typeof couleur === 'function' ? null : new THREE.Color(couleur);
    for (let i = 0; i < P.count; i++) {
      B.p.push(P.getX(i), P.getY(i), P.getZ(i));
      B.n.push(N.getX(i), N.getY(i), N.getZ(i));
      const c = fixe || c0.copy(couleur(O.getX(i), O.getY(i), O.getZ(i)));
      B.c.push(c.r, c.g, c.b);
      B.m.push(genreDe(c));
      const k = poids ? clamp(poids[1](O.getX(i), O.getY(i), O.getZ(i)), 0, 1) : 0;
      B.si.push(b, poids ? OS.indexOf(poids[0]) : 0, 0, 0);
      B.sw.push(1 - k, k, 0, 0);
    }
    if (G.index) for (const v of G.index.array) B.i.push(at + v);
    else for (let i = 0; i < P.count; i++) B.i.push(at + i);
  };

  // ---- Tête
  const [LA, HA, SER, ANG] = VISAGES[T.visage];
  const joues = car('joues');
  const menton = car('menton');
  const surf = (d) => {
    let [x, y, z] = d;
    if (ANG) {
      // visage carré : la boule tire vers le cube arrondi
      const m = max(abs(x), abs(y) * 0.92, abs(z));
      const k = mix(1, 1 / m, ANG * 0.32);
      x *= k; y *= k; z *= k;
    }
    const bas = step(0.05, 1, -y);
    const w = LA * (1 - SER * bas + (joues - 0.5) * 0.24 * step(0.55, 0, abs(y + 0.35)));
    const h = HA * (y < 0 ? 1 + (menton - 0.5) * 0.3 : 1);
    const av = z > 0 ? step(0.55, 0.95, -y) * z * (0.02 + max(0, menton - 0.5) * 0.12) : 0;
    return [x * w, y * h, z * (z > 0 ? 0.3 : 0.315) + av];
  };
  // Point du visage à la position (x, y) voulue, vu de face
  const face = (x, y) => {
    let dx = x / LA;
    let dy = y / HA;
    let p = [0, 0, 0];
    for (let i = 0; i < 6; i++) {
      p = surf([dx, dy, sqrt(max(0.02, 1 - dx * dx - dy * dy))]);
      dx += (x - p[0]) / LA;
      dy += (y - p[1]) / HA;
    }
    return p;
  };
  const dehors = (d, t) => { const p = surf(d); const k = 1 + t / hypot(...p); return [p[0] * k, p[1] * k, p[2] * k]; };

  const peau = new THREE.Color(T.peau);
  const rose = peau.clone().lerp(new THREE.Color('#e8553f'), 0.2);
  const ombre = teinte(T.peau, -0.14);
  const poil = new THREE.Color(T.barbe_c);
  const yB = -0.158; // hauteur de la bouche
  // Zone de barbe, dans le repère de la boule : > 0 dedans
  const zoneBarbe = (d) => {
    const [x, y, z] = d;
    const az = atan2(abs(x), z);
    const haut = az < 0.55 ? -0.32 : mix(-0.32, 0.08, step(0.55, 1.35, az));
    const trou = hypot(x / 0.27, (y - (yB - 0.012) / HA) / 0.15);
    let m = min((haut - y) * 5, (1.62 - az) * 6, (trou - 1) * 2.2);
    if (T.barbe === 'bouc') m = min(m, (0.3 - abs(x)) * 6);
    return m;
  };
  const cheveuxTeinte = new THREE.Color(T.cheveux);
  const teteG = boule((d) => surf(d), 48, 34);
  pose(teteG, (x, y, z) => {
    const d = [x / LA, y / HA, z / 0.3];
    const n = hypot(...d);
    d[0] /= n; d[1] /= n; d[2] /= n;
    const c = peau.clone().lerp(rose, step(0.1, 0.02, hypot(abs(x) - 0.16, y + 0.075)) * (z > 0 ? 1 : 0));
    c.lerp(ombre, step(-0.6, -1, d[1]) * 0.8);
    if (T.barbe === 'trois_jours') c.lerp(poil, clamp(zoneBarbe(d) * 1.6, 0, 1) * 0.42);
    return c;
  }, 'head');
  pose(place(new THREE.CylinderGeometry(0.085, 0.1, 0.18, 18), [0, -0.33, -0.01]), ombre, 'head');

  // Oreilles
  const or = 0.05 + 0.045 * car('oreilles');
  for (const s of [-1, 1]) {
    const e = surf([s, -0.05, 0]);
    pose(place(PTI, [e[0] + s * or * 0.32, e[1], -0.01], [or * 0.5, or * 1.15, or * 0.8], [0, -s * 0.45, -s * 0.12]), peau, 'head');
    pose(place(PTI, [e[0] + s * or * 0.52, e[1], or * 0.32], [or * 0.32, or * 0.75, or * 0.4], [0, -s * 0.45, -s * 0.12]), ombre, 'head');
    if (T.boucles_oreilles) pose(place(PTI2, [e[0] + s * or * 0.45, e[1] - or * 1.25, 0.012]), '#f0c84a', 'head');
  }

  // Yeux
  const er = 0.05 + 0.034 * car('taille_yeux');
  const ex = 0.088 + 0.05 * car('ecart_yeux');
  const ey = 0.03;
  const ez = face(ex, ey)[2] - er * 0.34;
  eyes(R, M, { x: ex, y: ey, r: er, z: ez });
  const PLI = { ronds: [1, 0], amande: [0.8, 0.16], tombants: [0.9, -0.2] }[T.yeux];
  R.eyes.forEach((e, i) => {
    const s = i ? 1 : -1;
    e.rotation.set(0, s * 0.16, s * PLI[1]);
    e.scale.y = PLI[0] * (FORT ? 0.94 : 1);
    if (FORT) { e.rotation.y = s * 0.09; e.children[1].scale.multiplyScalar(0.88); e.children[2].scale.multiplyScalar(0.86); }
  });
  if (T.cils) for (const l of R.lids) {
    const arc = [];
    for (let i = 0; i <= 8; i++) { const a = mix(0.35, PI - 0.35, i / 8); arc.push([cos(a) * er * 1.18, 0, sin(a) * er * 1.18]); }
    add(l, tube(arc, er * 0.1), M.eyeB);
  }

  // Sourcils : dans des pivots, ils bougent avec l'humeur
  const ep = { fins: 0.014, normaux: 0.021, epais: 0.031 }[T.sourcils];
  const by = ey + er * 1.2 * PLI[0] + 0.034 + ep * 0.4;
  const brows = [-1, 1].map((s) => {
    const p = face(ex, by);
    // Avec une frange, les sourcils passent devant les cheveux : à moitié cachés, ils ont l'air fâchés
    const g = group(R.head, [s * ex, by, p[2] + (T.frange === 'aucune' ? 0.004 : 0.05)]);
    const w = 0.06 + er * 0.25;
    const pts = [];
    for (let i = 0; i <= 4; i++) {
      const x = mix(-w, w, i / 4);
      pts.push([s * x, 0.014 * (1 - (x / w) ** 2) - (T.yeux === 'tombants' ? (x / w) * 0.012 : 0), face(ex + x, by)[2] - p[2]]);
    }
    const b = add(g, tube(pts, ep), M.brow);
    for (const i of [0, 4]) add(g, SPH(ep), M.brow, pts[i]);
    b.scale.z = 1;
    return { g, s };
  });

  // Nez
  const nk = 0.7 + 0.75 * car('taille_nez');
  const nz = face(0, -0.05)[2];
  const nezC = peau.clone().lerp(rose, 0.45);
  const N = (r, p, s, rot) => pose(place(PTI, [p[0] * nk, -0.05 + p[1] * nk, nz + p[2] * nk], s.map((v) => v * r * nk), rot), nezC, 'head');
  if (T.nez === 'petit') N(0.034, [0, 0, 0.008], [1, 0.85, 0.9]);
  if (T.nez === 'rond') { N(0.05, [0, 0, 0.022], [1.05, 0.95, 1]); N(0.03, [0, 0.055, 0.004], [0.8, 1.7, 0.8]); }
  if (T.nez === 'long') { N(0.036, [0, 0.035, 0.012], [0.85, 2.1, 1], [-0.3, 0, 0]); N(0.05, [0, -0.04, 0.052], [1, 0.9, 1.05]); }
  if (T.nez === 'large') { N(0.046, [0, 0, 0.02], [1.15, 0.9, 1]); for (const s of [-1, 1]) N(0.034, [s * 0.044, -0.008, 0.006], [1.05, 0.85, 1]); }
  if (T.nez === 'pointu') pose(place(new THREE.ConeGeometry(0.042 * nk, 0.13 * nk, 18), [0, -0.04, nz + 0.035 * nk], [1, 1, 1.25], [PI / 2 + 0.12, 0, 0]), nezC, 'head');

  if (T.taches) for (const [x, y] of [[0.1, -0.05], [0.13, -0.075], [0.165, -0.05], [0.15, -0.1], [0.19, -0.08], [0.115, -0.1]]) for (const s of [-1, 1]) {
    const p = face(s * x, y);
    pose(place(PTI3, p, [1, 1, 0.5]), teinte(T.peau, -0.32), 'head');
  }

  // Bouche : un trait qui sourit, et une bouche ouverte pour l'effort et les cris
  const bw = 0.05 + 0.055 * car('largeur_bouche');
  const lr = 0.006 + 0.012 * T.levres;
  const bz = face(0, yB)[2];
  const bg = group(R.head, [0, yB, bz]);
  const creux = T.bouche === 'neutre' ? 0.004 : 0.034;
  const trait = [];
  for (let i = 0; i <= 6; i++) { const x = mix(-bw, bw, i / 6); trait.push([x, creux * ((x / bw) ** 2 - 0.5), face(x, yB)[2] - bz + 0.004]); }
  const ferme = group(bg);
  add(ferme, tube(trait, lr), M.lip);
  const ouvre = group(bg, [0, 0.012, -0.012]);
  const demi = new THREE.SphereGeometry(1, 24, 12, 0, PI * 2, PI / 2, PI / 2);
  add(ouvre, demi, M.lip, [0, 0.006, -0.002], [bw * 0.92 + lr, 0.062 + lr, 0.026]);
  add(ouvre, new THREE.SphereGeometry(1, 24, 12, 0, PI * 2, PI / 2, PI / 2), M.gorge, [0, 0.004, 0.003], [bw * 0.88, 0.056, 0.03]);
  add(ouvre, SPH(1), M.dent, [0, -0.003, 0.012], [bw * 0.76, 0.012, 0.022]);
  add(ouvre, SPH(1), M.langue, [0, -0.036, 0.012], [bw * 0.45, 0.013, 0.016]);
  const plafondOuvre = new THREE.CircleGeometry(1, 24);
  add(ouvre, plafondOuvre, M.lip, [0, 0.005, 0], [bw * 0.92 + lr, 0.028, 1], [-PI / 2, 0, 0]);
  const repos = T.bouche === 'dents' ? 0.95 : 0;
  if (repos) bg.scale.x = 1.25;
  R.mimique = (X) => {
    const [fache, souci, joie, jaw] = X;
    const vif = def.mechant ? fache : max(0, fache - 0.82) / 0.18; // la bouche ne se crispe que dans l'effort, au repos il sourit en coin
    const o = max(jaw * 2.6, repos * (def.mechant ? 1 : 1 - vif) * (1 - souci));
    ouvre.visible = o > 0.12;
    ferme.visible = !ouvre.visible;
    ouvre.scale.set(1 - souci * 0.25, clamp(o, 0.3, 1.15), 1);
    ferme.scale.y = 1 + joie * 0.4 - souci * 2 - vif * 1.3;
    if (FORT) ferme.rotation.z = 0.13 * (1 - vif) * (1 - souci);
    for (const { g, s } of brows) {
      const f = max(0, fache - 0.35) * 1.4;
      g.rotation.z = s * (f * (FORT ? 0.72 : 0.5) - souci * 0.35 - 0.13);
      g.position.y = by - f * (FORT ? 0.034 : 0.02) + (souci + joie) * 0.018;
    }
  };

  // ---- Barbe et moustache
  if (['bouc', 'courte', 'longue'].includes(T.barbe)) {
    const ep2 = { bouc: 0.032, courte: 0.028, longue: 0.045 }[T.barbe];
    pose(boule((d) => {
      const m = zoneBarbe(d);
      const p = dehors(d, m <= 0 ? max(-0.02, m * 0.05) : ep2 * step(0, 0.55, m) + 0.003);
      const pend = { bouc: 0.05, courte: 0.012, longue: 0.17 }[T.barbe] * step(0.45, 0.95, -d[1]) * step(-0.3, 0.5, d[2]);
      return [p[0] * (1 - pend * 1.4), p[1] - pend, p[2] + pend * 0.2];
    }, 60, 44), poil, 'head');
  }
  if (['moustache', 'bouc', 'courte', 'longue'].includes(T.barbe)) {
    const g = T.barbe === 'moustache' ? 1.2 : 0.95;
    for (const s of [-1, 1]) {
      const p = face(s * 0.042, yB + 0.04);
      pose(place(PTI, [p[0], yB + 0.038, p[2] + 0.008], [0.055 * g, 0.02 * g, 0.02 * g], [0, s * 0.25, -s * 0.28]), poil, 'head');
    }
  }

  // ---- Cheveux : une coque qui suit le crâne, épaisse là où il y a des cheveux
  const C = T.coiffure;
  const chapeau = T.chapeau !== 'aucun';
  const front = mix(0.46, 0.72, car('front'));
  const serre = C === 'queue' || C === 'chignon' || C === 'couettes';
  const tombe = C === 'carre' || C === 'milong' || C === 'long' || C === 'ondule';
  const racine = (d) => {
    const az = atan2(abs(d[0]), d[2]);
    let L = az < 0.75 ? mix(front, front - 0.05, az / 0.75) : az < 1.3 ? mix(front - 0.05, 0.12, step(0.75, 1.3, az)) : az < 1.62 ? mix(0.12, C === 'afro' || tombe ? -0.1 : -0.02, step(1.3, 1.45, az)) : mix(-0.02, -0.52, step(1.62, 2.1, az));
    if (tombe && az > 1.12) L = mix(L, C === 'carre' ? -0.85 : -0.7, step(1.12, 1.3, az));
    if (T.frange === 'droite' && az < 1.15) L = min(L, 0.44);
    if (T.frange === 'cote' && az < 1.1) L = min(L, 0.62 - 0.26 * step(-0.45, 0.6, d[0]));
    if (T.frange === 'rideau' && az < 1.15) L = min(L, mix(front, 0.2, step(0.05, 0.62, abs(d[0]))));
    return d[1] - L;
  };
  const epais = (d) => {
    const y = d[1];
    const haut = step(0.2, 0.95, y);
    if (C === 'rase') return 0.011;
    if (C === 'degarni') return 0.034 * step(0.62, 0.42, y) - 0.02 * step(0.5, 0.66, y);
    if (serre) return 0.022 + 0.012 * haut;
    if (C === 'afro') return 0.15 + 0.03 * haut + 0.006 * sin(d[0] * 21) * sin(y * 19) * sin(d[2] * 23);
    if (C === 'brosse') return 0.024 + 0.085 * step(0.45, 0.85, y) * (1 - 0.25 * step(0.9, 1, y));
    if (C === 'raie') return 0.034 + haut * (0.045 + 0.04 * step(-0.3, 0.5, d[0])) - 0.04 * step(0.07, 0, abs(d[0] + 0.36)) * haut;
    if (C === 'boucles') return 0.035;
    if (C === 'carre') return 0.05 + 0.03 * step(0.3, -0.5, y) + 0.015 * haut;
    if (C === 'ondule') return 0.066 + 0.02 * haut + 0.01 * sin(y * 24 + 2 * sin(atan2(d[0], d[2]) * 5));
    if (tombe) return 0.048 + 0.02 * haut - 0.022 * step(0.05, 0, abs(d[0])) * haut;
    return 0.03 + 0.035 * haut;
  };
  const ch = (x, y, z) => cheveuxTeinte.clone().multiplyScalar(0.86 + 0.2 * step(-0.1, 0.34, y) + 0.05 * sin(atan2(x, z) * 26));
  if (C !== 'chauve') {
    pose(boule((d) => {
      const m = C === 'degarni' ? min(racine([d[0], d[1], d[2] < 0.35 ? d[2] : -1]), (0.35 - d[2]) * 2) : racine(d);
      let e = epais(d);
      if (chapeau) e = mix(e, min(e, 0.02), step(0.25, 0.45, d[1]));
      return dehors(d, m <= 0 ? max(-0.03, m * 0.3) : -0.002 + e * step(0, 0.16, m));
    }, 64, 48), ch, 'head');
    const boules = (n, r, cond) => { for (const d of semis(n)) if (cond(d)) pose(place(BOUCLE, dehors(d, r * 0.55), [r, r, r]), ch, 'head'); };
    if (C === 'boucles') boules(120, 0.052, (d) => racine(d) > 0.02 && !(chapeau && d[1] > 0.3));
    if (C === 'herisse' && !chapeau) for (const d of semis(70)) {
      if (racine(d) < 0.06 || d[1] < 0.3) continue;
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(d[0] * 0.8, d[1] + 0.35, d[2] * 0.8 + 0.12).normalize());
      EU.setFromQuaternion(q);
      pose(place(new THREE.ConeGeometry(0.062, 0.17, 9), dehors(d, 0.06), [1, 1, 1], [EU.x, EU.y, EU.z]), ch, 'head');
    }
    if (C === 'milong' || C === 'long' || C === 'ondule') {
      const L = C === 'milong' ? 0.2 : 0.36;
      pose(boule((d) => [d[0] * (LA + 0.045) * (1 - 0.12 * step(0, -1, d[1])), -0.13 + d[1] * (d[1] > 0 ? 0.2 : L), -0.15 + d[2] * 0.17], 40, 28), ch, 'head');
      for (const s of [-1, 1]) pose(boule((d) => [s * (LA + 0.005) + d[0] * 0.06, -0.14 + d[1] * (d[1] > 0 ? 0.2 : L * 0.86), -0.02 + d[2] * 0.095], 18, 20), ch, 'head');
    }
    // Cheveux longs bouclés : un nuage de boucles autour de la masse, jamais devant le visage
    if (C === 'ondule') for (const d of semis(210)) {
      const p = [d[0] * (LA + 0.095), -0.12 + d[1] * 0.44, -0.13 + d[2] * 0.21];
      const r = 0.058 + 0.014 * sin(d[0] * 40 + d[1] * 31);
      if (p[1] > 0.26 || (p[2] > -0.1 && abs(p[0]) < LA - 0.01)) continue;
      pose(place(BOUCLE, p, [r, r * 1.15, r]), ch, 'head');
    }
    if (C === 'chignon' && !chapeau) pose(place(PTI, [0, HA + 0.075, -0.09], [0.125, 0.11, 0.125]), ch, 'head');
    const meche = (p, r, base) => {
      const t = group(R.head, p, r);
      const mm = mat(T.cheveux, 0.75);
      R.mats.push(mm);
      add(t, SPH(0.05), mat('#d8436a', 0.6));
      add(t, SPH(1), mm, [0, 0.17, 0], [0.085, 0.2, 0.085]);
      add(t, SPH(1), mm, [0, 0.33, 0], [0.05, 0.1, 0.05]);
      if (base) { t.userData.base = r; R.tail = t; }
    };
    if (C === 'queue') meche([0, 0.12, -0.345], [-2.35, 0, 0], true);
    if (C === 'couettes') for (const s of [-1, 1]) meche([s * (LA + 0.03), 0.08, -0.08], [-0.25, 0, -s * 2.3], false);
  }

  // ---- Chapeau
  const outils = { pose, place, boule, dehors, teinte, T, LA, HA, ex, ey, ez, er };
  if (T.oeil !== 'aucun') acc.bandeau(outils);
  if (acc.AUTRES.includes(T.chapeau)) acc.chapeau(T.chapeau, outils);
  else if (chapeau) {
    const cc = new THREE.Color(T.chapeau_c);
    const bas = T.chapeau === 'casquette' ? 0.42 : 0.36;
    pose(boule((d) => dehors(d, d[1] < bas ? -0.03 : 0.012 + 0.036 * step(bas, bas + 0.05, d[1]) + (T.chapeau === 'bonnet' ? 0.03 * step(0.6, 1, d[1]) : 0.012 * step(0.6, 1, d[1]))), 48, 44), cc, 'head');
    if (T.chapeau === 'casquette') {
      pose(boule((d) => [d[0] * 0.24, 0.155 + d[1] * 0.016 - d[0] * d[0] * 0.05, 0.27 + max(-0.25, d[2]) * 0.24], 36, 12), teinte(T.chapeau_c, -0.18), 'head');
      pose(place(SPH(0.024), [0, HA + 0.058, 0]), teinte(T.chapeau_c, -0.18), 'head');
    } else {
      const rev = [];
      for (let i = 0; i < 28; i++) { const a = (i / 28) * PI * 2; rev.push(dehors([sin(a) * 0.93, 0.36, cos(a) * 0.93], 0.04)); }
      pose(tube(rev, 0.036, true), teinte(T.chapeau_c, 0.25), 'head');
      pose(place(SPH(0.075), [0, HA + 0.12, 0]), teinte(T.chapeau_c, 0.6), 'head');
    }
  }

  // ---- Costume de boss : ce qui brille est posé à part
  if (def.parure) for (const [n, g] of par.parure(def.parure, { ...outils, EP, car1 })) os(n).add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false })));

  // ---- Lunettes
  if (T.lunettes !== 'aucune') {
    const lc = T.lunettes_c;
    const gx = max(ex, 0.108);
    const w = 0.092;
    const h = { rondes: 0.09, rectangle: 0.062, papillon: 0.07, soleil: 0.076 }[T.lunettes];
    const carre = { rondes: 1, rectangle: 0.35, papillon: 0.6, soleil: 0.6 }[T.lunettes];
    const zf = max(face(gx, ey)[2] + er * 0.75, face(gx * 0.4, ey)[2] + 0.02);
    for (const s of [-1, 1]) {
      const pts = [];
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * PI * 2;
        const cx = Math.sign(cos(a)) * abs(cos(a)) ** carre * w;
        let cy = Math.sign(sin(a)) * abs(sin(a)) ** carre * h;
        if (T.lunettes === 'papillon' && cy > 0) cy += max(0, (cx / w)) * 0.03;
        pts.push([s * (gx + cx), ey + cy, zf - (max(0, cx / w)) * 0.035]);
      }
      pose(tube(pts, T.lunettes === 'soleil' ? 0.012 : 0.0105, true), lc, 'head');
      if (T.lunettes === 'soleil') pose(place(PTI, [s * gx, ey, zf - 0.016], [w * 0.98, h * 0.98, 0.02], [0, s * 0.18, 0]), '#1b1d24', 'head');
      const e = surf([s, 0, 0]);
      pose(tube([[s * (gx + w), ey + 0.012, zf - 0.035], [s * max(gx + w, abs(e[0]) - 0.004), ey + 0.014, zf - 0.14], [s * (abs(e[0]) + 0.004), ey + 0.01, 0.03]], 0.009), lc, 'head');
    }
    pose(tube([[-(gx - w), ey + 0.012, zf], [0, ey + 0.022, zf + 0.012], [gx - w, ey + 0.012, zf]], 0.0095), lc, 'head');
  }

  // ---- Corps
  const haut = new THREE.Color(pal.main);
  const clair = haut.r + haut.g + haut.b > 2.1;
  const second = clair ? teinte(pal.main, -0.45) : new THREE.Color('#f6f1e6');
  const pant = new THREE.Color(def.pantalon || (clair || haut.b < 0.25 ? '#34486e' : '#3a3d48'));
  const manches = T.haut === 'chemise' || T.haut === 'sweat';
  const PROF = [[-0.09, 0.02], [-0.085, 0.13], [-0.04, 0.175], [0.04, 0.186], [0.14, 0.19], [0.26, 0.205], [0.36, 0.218], [0.43, 0.214], [0.485, 0.18], [0.52, 0.115], [0.54, 0.075]];
  const rayon = (y) => { let i = 1; while (i < PROF.length - 1 && PROF[i][0] < y) i++; const [a, b] = [PROF[i - 1], PROF[i]]; return mix(a[1], b[1], clamp((y - a[0]) / (b[0] - a[0]), 0, 1)); };
  const large = (y) => mix(1, car1, step(-0.1, 0.12, y)) * (FORT ? mix(1, 0.93, step(0, 0.12, y)) * mix(1, 1.2, step(0.12, 0.4, y)) : 1);
  const tronc = [];
  const NR = 64;
  const idx = [];
  for (let j = 0; j <= NR; j++) {
    const y = mix(-0.09, 0.54, j / NR);
    const r = rayon(y) * large(y);
    for (let i = 0; i < 32; i++) { const a = (i / 32) * PI * 2; tronc.push(sin(a) * r * 1.14, y, cos(a) * r * 0.9); }
  }
  for (let j = 0; j < NR; j++) for (let i = 0; i < 32; i++) { const a = j * 32 + i; const b = j * 32 + ((i + 1) % 32); idx.push(a, b, a + 32, b, b + 32, a + 32); }
  const tg = new THREE.BufferGeometry();
  tg.setAttribute('position', new THREE.Float32BufferAttribute(tronc, 3));
  tg.setIndex(idx);
  tg.computeVertexNormals();
  pose(tg, (x, y, z) => {
    if (y < 0.035) return pant;
    if (T.haut === 'raye' && (y * 13.5) % 1 < 0.42) return second;
    return haut;
  }, 'hips', ['upper', (x, y) => step(-0.02, 0.14, y)]);
  const av = FORT ? 1.17 : 1; // cordons, col et poche suivent le buste élargi
  if (T.haut === 'chemise') {
    for (const s of [-1, 1]) pose(place(new THREE.BoxGeometry(0.1, 0.05, 0.02), [s * 0.055, 0.485, 0.135 * car1 ** 0.5 * av], [1, 1, 1], [-0.75, s * 0.35, -s * 0.5]), teinte(pal.main, 0.3), 'upper');
    for (let i = 0; i < 4; i++) { const y = 0.11 + i * 0.09; pose(place(SPH(0.012), [0, y, rayon(y) * large(y) * 0.9], [1, 1, 0.6]), '#ffffff', 'upper'); }
  }
  if (T.haut === 'sweat') {
    pose(place(new THREE.TorusGeometry(0.135, 0.05, 10, 24), [0, 0.47, -0.035], [1.1 * av, av, 0.9 * av], [PI / 2 - 0.35, 0, 0]), teinte(pal.main, -0.15), 'upper');
    for (const s of [-1, 1]) pose(tube([[s * 0.05, 0.45, 0.168 * car1 * av], [s * 0.055, 0.38, 0.192 * car1 * av], [s * 0.05, 0.31, 0.19 * car1 * av]], 0.007), '#ffffff', 'upper');
    pose(place(PTI, [0, 0.13, 0.14 * car1], [0.115, 0.06, 0.05]), teinte(pal.main, -0.12), 'upper');
  }

  // Membres : un tube souple par membre, plié à l'articulation
  const membre = (rA, rB, rC, l1, l2, z1, z2) => boule((d) => {
    const y = mix(0.03, -(l1 + l2), (1 - d[1]) / 2);
    const k = clamp(-y / (l1 + l2), 0, 1);
    const r = (k < 0.5 ? mix(rA, rB, k * 2) : mix(rB, rC, k * 2 - 1)) * min(1, sqrt(1 - d[1] * d[1]) * 3.2);
    const n = hypot(d[0], d[2]) || 1;
    const z = -y < l1 ? mix(0, z1, -y / l1) : mix(z1, z1 + z2, clamp((-y - l1) / l2, 0, 1));
    return [(d[0] / n) * r, y, (d[2] / n) * r + z];
  }, 14, 24);
  const gB = mix(1, car1, 0.8) * (FORT ? 1.2 : 1);
  const gJ = mix(1, car1, 0.5) * (FORT ? 1.06 : 1);
  const gA = FORT ? 1.22 : 1; // avant-bras
  for (const [k, s] of [['L', 1], ['R', -1]]) {
    // Épaule : une boule du vêtement qui relie le buste au bras
    pose(place(PTI, [s * (EP - 0.02), 0.44, 0], [0.09 * gB, 0.082 * gB, 0.086 * gB]), haut, 'upper');
    pose(membre((manches ? 0.082 : 0.074) * gB, 0.058 * gB * gA, 0.05 * gB * gA, 0.165, 0.155, 0, 0.004), (x, y) => (y > (manches ? -0.29 : -0.115) ? (T.haut === 'raye' && ((y + 1) * 13.5) % 1 < 0.42 ? second : haut) : peau), `arm${k}`, [`fore${k}`, (x, y) => step(-0.125, -0.205, y)]);
    if (!manches) pose(boule((d) => [d[0] * 0.083 * gB, -0.05 + d[1] * 0.08, d[2] * 0.083 * gB], 18, 14), (x, y) => (T.haut === 'raye' && ((y + 1) * 13.5) % 1 < 0.42 ? second : haut), `arm${k}`);
    const croc = T.crochet === 'deux' || T.crochet === (s > 0 ? 'gauche' : 'droite');
    if (croc) acc.crochet(outils, k);
    else if (FORT) pose(place(poing(s, '#ffffff'), [0, 0.012, 0], [1.2, 1.2, 1.2]), peau, `hand${k}`);
    else pose(place(PTI, [0, -0.055, 0], [0.066, 0.076, 0.07]), peau, `hand${k}`);
    if (!croc && !FORT) pose(place(PTI, [-s * 0.045, -0.035, 0.045], [0.026, 0.045, 0.028], [0.5, 0, -s * 0.5]), peau, `hand${k}`);
    pose(membre(0.112 * gJ, 0.092 * gJ, 0.082 * gJ, 0.19, 0.18, 0.02, -0.032), pant, `leg${k}`, [`shin${k}`, (x, y) => step(-0.14, -0.24, y)]);
    pose(boule((d) => [d[0] * 0.082, max(-0.062, -0.022 + d[1] * 0.068 * (d[2] < 0 ? 1 : 1 - d[2] * 0.25)), 0.045 + d[2] * 0.135], 24, 18), teinte(pal.main, clair ? -0.3 : 0.08), `foot${k}`);
    pose(boule((d) => [d[0] * 0.088, clamp(-0.062 + d[1] * 0.05, -0.085, -0.048), 0.047 + d[2] * 0.143], 24, 10), def.mechant ? '#17141a' : '#f7f4ee', `foot${k}`);
  }

  // Une seule matière par triangle : on dédouble les points à la frontière
  for (let t = 0; t < B.i.length; t += 3) {
    const g = B.m[B.i[t]];
    for (let k = 1; k < 3; k++) {
      const v = B.i[t + k];
      if (B.m[v] === g) continue;
      B.i[t + k] = B.m.length;
      B.m.push(g);
      for (const [L, n] of [[B.p, 3], [B.n, 3], [B.c, 3], [B.si, 4], [B.sw, 4]]) for (let j = 0; j < n; j++) L.push(L[v * n + j]);
    }
  }
  const G = new THREE.BufferGeometry();
  G.setAttribute('mati', new THREE.Float32BufferAttribute(B.m.flatMap((m) => [m, { 7: 2, 12: 2, 13: 3, 17: 2.5 }[m] || 2, 0]), 3));
  G.setAttribute('position', new THREE.Float32BufferAttribute(B.p, 3));
  G.setAttribute('normal', new THREE.Float32BufferAttribute(B.n, 3));
  G.setAttribute('color', new THREE.Float32BufferAttribute(B.c, 3));
  G.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(B.si, 4));
  G.setAttribute('skinWeight', new THREE.Float32BufferAttribute(B.sw, 4));
  G.setIndex(B.i);
  const peauG = new THREE.SkinnedMesh(G, M.skin);
  peauG.frustumCulled = false;
  peauG.castShadow = true;
  R.scaleG.add(peauG);
  peauG.bind(new THREE.Skeleton(OS.map(os)), R.scaleG.matrixWorld);
  R.skeleton = peauG.skeleton;
  R.geoPerso = G;

  // Le sabre : dans la main droite, sinon la gauche ; avec deux crochets, il pend à la ceinture
  if (T.epee === 'oui') {
    const ms = mat('#ffffff', 0.4);
    ms.vertexColors = true;
    greffe(ms);
    theme('objet');
    R.mats.push(ms);
    let lame;
    if (def.arme) {
      const [g, vif] = par.arme(def.arme);
      lame = new THREE.Mesh(g, ms);
      if (vif) lame.add(new THREE.Mesh(vif, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false })));
    } else lame = acc.sabre(ms);
    theme(null);
    lame.castShadow = true;
    if (T.crochet === 'deux') {
      lame.position.set(0.21 * car1, 0.17, 0.02);
      lame.rotation.set(PI + 1.05, 0, -0.12);
      R.hips.add(lame);
    } else {
      const droite = T.crochet !== 'droite';
      R.epee = droite ? group(R.grip) : group(J.handL, [0, -0.07, 0.03]);
      R.epeeD = droite;
      lame.rotation.x = PI;
      R.epee.add(lame);
    }
  }

  // Volume de la tête, pour cadrer le portrait (jamais dessiné)
  const cadre = add(R.head, new THREE.BoxGeometry(0.72, 0.8 + (acc.HAUTEUR[T.chapeau] || 0), 0.6), M.skin, [0, 0.03 + (acc.HAUTEUR[T.chapeau] || 0) / 2, 0]);
  cadre.visible = false;
  R.blink = Math.random() * 10;
  return R;
}
