// Les 8 animaux en 3D, construits avec des formes simples (sphères, capsules, cônes),
// et leurs animations calculées à partir de l'état du combattant.
//
// Repère du modèle : +y vers le haut, +z vers l'avant (le visage), pieds en y = 0.

import { celebre, battu } from './celebre.js';
import * as THREE from '../vendor/three.module.min.js';
import { isWeapon } from './items.js';
import { hasSculpt, addSculpt, poseSculpt, devant } from './sculpt.js';
import { buildMii } from './mii.js';
import { poing, taillePoing } from './badass.js';
import { greffe } from './beau/matieres.js';
import { aPoil, pelage, poilPoing } from './beau/pelage.js';

const GEO = new Map();
const geo = (key, make) => {
  if (!GEO.has(key)) GEO.set(key, make());
  return GEO.get(key);
};
export const SPH = (r) => geo(`s${r}`, () => new THREE.SphereGeometry(r, 26, 18));
const CAP = (r, l) => geo(`c${r}_${l}`, () => new THREE.CapsuleGeometry(r, l, 6, 16));
const CONE = (r, h) => geo(`k${r}_${h}`, () => new THREE.ConeGeometry(r, h, 20));
const CYL = (a, b, h) => geo(`y${a}_${b}_${h}`, () => new THREE.CylinderGeometry(a, b, h, 20));
const BOX = (x, y, z) => geo(`b${x}_${y}_${z}`, () => new THREE.BoxGeometry(x, y, z));

export function mat(color, rough = 0.72) {
  return new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0 });
}

export function add(parent, g, m, p = [0, 0, 0], s = [1, 1, 1], r = [0, 0, 0]) {
  const mesh = new THREE.Mesh(g, m);
  mesh.position.set(p[0], p[1], p[2]);
  mesh.scale.set(s[0], s[1], s[2]);
  mesh.rotation.set(r[0], r[1], r[2]);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

export function group(parent, p = [0, 0, 0], r = [0, 0, 0]) {
  const g = new THREE.Group();
  g.position.set(p[0], p[1], p[2]);
  g.rotation.set(r[0], r[1], r[2]);
  parent.add(g);
  return g;
}

// Silhouette de base de chaque animal
const BUILD = {
  renard: { hips: 0.44, legR: 0.09, foot: 0.11, torso: [1, 1.05, 0.88], torsoR: 0.3, head: 0.31, neck: 0.35, arm: 0.22, armR: 0.075, hand: 0.095 },
  ours: { hips: 0.44, legR: 0.125, foot: 0.14, torso: [1.18, 1.1, 1.02], torsoR: 0.34, head: 0.33, neck: 0.37, arm: 0.24, armR: 0.11, hand: 0.13 },
  lapin: { hips: 0.42, legR: 0.09, foot: 0.12, footS: [1, 0.55, 2.0], torso: [1, 1.02, 0.9], torsoR: 0.3, head: 0.31, neck: 0.35, arm: 0.2, armR: 0.075, hand: 0.095 },
  grenouille: { hips: 0.38, legR: 0.1, foot: 0.13, footS: [1.45, 0.4, 1.6], torso: [1.15, 0.95, 0.95], torsoR: 0.31, head: 0.31, headS: [1.32, 0.8, 1.05], neck: 0.29, arm: 0.21, armR: 0.075, hand: 0.1 },
  chat: { hips: 0.44, legR: 0.08, foot: 0.1, torso: [0.92, 1.05, 0.85], torsoR: 0.29, head: 0.31, neck: 0.35, arm: 0.22, armR: 0.07, hand: 0.09 },
  elephant: { hips: 0.44, legR: 0.14, foot: 0.155, torso: [1.2, 1.12, 1.05], torsoR: 0.35, head: 0.36, neck: 0.37, arm: 0.24, armR: 0.12, hand: 0.13 },
  cochon: { hips: 0.42, legR: 0.11, foot: 0.12, torso: [1.22, 1.05, 1.08], torsoR: 0.34, head: 0.32, neck: 0.35, arm: 0.22, armR: 0.1, hand: 0.11 },
  lion: { hips: 0.44, legR: 0.1, foot: 0.12, torso: [1.05, 1.08, 0.92], torsoR: 0.32, head: 0.32, neck: 0.36, arm: 0.23, armR: 0.09, hand: 0.11 },
};

export function eyes(R, M, { x = 0.12, y = 0.05, r = 0.075, slit = false, top = false, z = null }) {
  const H = R.headR;
  const out = [];
  for (const s of [-1, 1]) {
    const ez = z ?? Math.sqrt(Math.max(0.001, H * H - x * x - y * y)) - r * 0.35;
    const e = group(R.head, [s * x, y, ez]);
    add(e, SPH(r), M.eyeW, [0, 0, 0], [1, 1.12, 0.72]);
    add(e, SPH(r * 0.66), M.iris, [0, -r * 0.05, r * 0.42], [1, 1.1, 0.6]);
    add(e, SPH(r * 0.4), M.eyeB, [0, -r * 0.05, r * 0.64], slit ? [0.32, 1.15, 0.5] : [1, 1, 0.5]);
    add(e, SPH(r * 0.17), M.shine, [r * 0.28, r * 0.32, r * 0.78]);
    if (M.lid) {
      // Paupière : une calotte qui bascule vers l'avant pour fermer l'œil
      const lid = group(e);
      add(lid, geo(`lid${r}`, () => new THREE.SphereGeometry(r * 1.17, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2)), M.lid);
      lid.userData.s = s;
      R.lids.push(lid);
    }
    if (top) e.rotation.x = -0.35;
    out.push(e);
  }
  R.eyes.push(...out);
}

function ears(R, M, { x, y, z = -0.02, cone = [0.11, 0.28], tilt = 0.3, flat = 0.6, inner = 'light', tip = null, fwd = 0 }) {
  for (const s of [-1, 1]) {
    const e = group(R.head, [s * x, y, z], [fwd, 0, -s * tilt]);
    add(e, CONE(cone[0], cone[1]), M.main, [0, cone[1] / 2 - 0.02, 0], [1, 1, flat]);
    add(e, CONE(cone[0] * 0.62, cone[1] * 0.65), M[inner], [0, cone[1] * 0.36, cone[0] * 0.3], [1, 1, flat * 0.5]);
    if (tip) add(e, CONE(cone[0] * 0.42, cone[1] * 0.32), M[tip], [0, cone[1] * 0.84, 0], [1, 1, flat * 1.05]);
    R.ears.push(e);
  }
}

// Décor propre à chaque animal
const FEATURES = {
  renard(R, M) {
    add(R.head, CONE(0.12, 0.3), M.main, [0, -0.08, 0.3], [1, 1, 0.85], [Math.PI / 2, 0, 0]);
    add(R.head, SPH(0.1), M.light, [0, -0.135, 0.27], [1, 0.55, 1.25]);
    add(R.head, SPH(0.042), M.nose, [0, -0.08, 0.45]);
    for (const s of [-1, 1]) add(R.head, SPH(0.12), M.light, [s * 0.15, -0.1, 0.13], [1, 0.75, 0.9]);
    ears(R, M, { x: 0.16, y: 0.22, cone: [0.11, 0.3], tilt: 0.3, inner: 'light', tip: 'dark' });
    eyes(R, M, { x: 0.12, y: 0.04, r: 0.072 });
    const t = group(R.hips, [0, 0.1, -0.25], [-1.05, 0, 0]);
    t.userData.base = [-1.05, 0, 0];
    add(t, SPH(0.15), M.main, [0, 0.3, 0], [1, 2.1, 1]);
    add(t, SPH(0.13), M.light, [0, 0.62, 0], [1, 1.35, 1]);
    R.tail = t;
  },
  ours(R, M) {
    add(R.head, SPH(0.15), M.light, [0, -0.09, 0.25], [1.15, 0.85, 1]);
    add(R.head, SPH(0.055), M.nose, [0, -0.035, 0.39], [1.3, 0.9, 0.9]);
    for (const s of [-1, 1]) {
      add(R.head, SPH(0.1), M.main, [s * 0.22, 0.24, -0.02], [1, 1, 0.65]);
      add(R.head, SPH(0.058), M.light, [s * 0.22, 0.24, 0.035], [1, 1, 0.4]);
    }
    eyes(R, M, { x: 0.12, y: 0.06, r: 0.06 });
    const t = group(R.hips, [0, 0.12, -0.32]);
    t.userData.base = [0, 0, 0];
    add(t, SPH(0.08), M.main);
    R.tail = t;
  },
  lapin(R, M) {
    for (const s of [-1, 1]) {
      const e = group(R.head, [s * 0.1, 0.26, -0.03], [-0.15, 0, -s * 0.16]);
      add(e, CAP(0.065, 0.36), M.main, [0, 0.25, 0], [1, 1, 0.55]);
      add(e, CAP(0.04, 0.3), M.accent, [0, 0.25, 0.03], [1, 1, 0.35]);
      R.ears.push(e);
      add(R.head, SPH(0.085), M.light, [s * 0.05, -0.1, 0.25], [1, 0.85, 0.9]);
      add(R.head, BOX(0.034, 0.05, 0.016), M.shine, [s * 0.019, -0.165, 0.29]);
    }
    add(R.head, SPH(0.035), M.nose, [0, -0.05, 0.31], [1.3, 0.9, 0.9]);
    eyes(R, M, { x: 0.12, y: 0.05, r: 0.076 });
    const t = group(R.hips, [0, 0.1, -0.3]);
    t.userData.base = [0, 0, 0];
    add(t, SPH(0.12), M.light);
    R.tail = t;
  },
  grenouille(R, M) {
    // ligne de la bouche : un disque sombre à peine plus grand que la tête
    add(R.head, SPH(0.31), M.nose, [0, -0.06, 0.005], [1.345, 0.045, 1.07]);
    for (const s of [-1, 1]) {
      add(R.head, SPH(0.12), M.main, [s * 0.16, 0.19, 0.08]);
      add(R.head, SPH(0.022), M.nose, [s * 0.05, 0.03, 0.315]);
    }
    eyes(R, M, { x: 0.16, y: 0.23, r: 0.088, z: 0.14, top: true });
    // langue (cachée, sort pendant les coups)
    const tg = group(R.head, [0, -0.07, 0.26]);
    const stem = group(tg);
    add(stem, CYL(0.055, 0.055, 1), M.accent, [0, 0, 0.5], [1, 1, 1], [Math.PI / 2, 0, 0]);
    const tip = add(tg, SPH(0.09), M.accent, [0, 0, 1], [1, 0.8, 1]);
    tg.visible = false;
    R.tongue = { g: tg, stem, tip, len: 1.95 };
  },
  chat(R, M) {
    ears(R, M, { x: 0.17, y: 0.23, z: 0, cone: [0.11, 0.22], tilt: 0.25, flat: 0.55, inner: 'accent' });
    for (const s of [-1, 1]) {
      add(R.head, SPH(0.07), M.light, [s * 0.045, -0.1, 0.26], [1, 0.85, 0.9]);
      for (const a of [-0.12, 0.1]) add(R.head, CYL(0.005, 0.005, 0.3), M.shine, [s * 0.19, -0.09 + a * 0.3, 0.22], [1, 1, 1], [0, 0, Math.PI / 2 + s * a]);
    }
    add(R.head, SPH(0.03), M.nose, [0, -0.06, 0.305], [1.3, 0.8, 0.8]);
    eyes(R, M, { x: 0.12, y: 0.05, r: 0.085, slit: true });
    const t = group(R.hips, [0, 0.1, -0.24]);
    t.userData.base = [0, 0, 0];
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0.02, -0.22), new THREE.Vector3(0, 0.25, -0.42),
      new THREE.Vector3(0, 0.58, -0.44), new THREE.Vector3(0.02, 0.76, -0.3),
    ]);
    add(t, geo('cat-tail', () => new THREE.TubeGeometry(curve, 30, 0.045, 10, false)), M.main);
    add(t, SPH(0.047), M.main, [0.02, 0.76, -0.3]);
    R.tail = t;
  },
  elephant(R, M) {
    for (const s of [-1, 1]) {
      add(R.head, SPH(0.31), M.main, [s * 0.36, 0.02, -0.06], [0.17, 1, 0.86], [0, s * 0.35, 0]);
      add(R.head, SPH(0.24), M.light, [s * 0.385, 0.0, -0.03], [0.12, 0.9, 0.78], [0, s * 0.35, 0]);
      add(R.head, CONE(0.035, 0.17), M.accent, [s * 0.12, -0.18, 0.27], [1, 1, 1], [Math.PI / 2 + 0.5, 0, 0]);
    }
    eyes(R, M, { x: 0.14, y: 0.08, r: 0.06 });
    // trompe articulée en 3 segments
    const s0 = group(R.head, [0, -0.06, 0.31], [-0.35, 0, 0]);
    add(s0, CAP(0.09, 0.22), M.main, [0, -0.13, 0]);
    const s1 = group(s0, [0, -0.27, 0], [-0.25, 0, 0]);
    add(s1, CAP(0.075, 0.2), M.main, [0, -0.11, 0]);
    const s2 = group(s1, [0, -0.24, 0], [-0.45, 0, 0]);
    add(s2, CAP(0.06, 0.14), M.main, [0, -0.08, 0]);
    add(s2, SPH(0.066), M.dark, [0, -0.18, 0], [1, 0.7, 1]);
    s0.userData.base = -0.35;
    s1.userData.base = -0.25;
    s2.userData.base = -0.45;
    R.trunk = [s0, s1, s2];
    const t = group(R.hips, [0, 0.2, -0.34], [-2.6, 0, 0]);
    t.userData.base = [-2.6, 0, 0];
    add(t, CAP(0.025, 0.26), M.main, [0, 0.16, 0]);
    add(t, SPH(0.05), M.dark, [0, 0.33, 0], [1, 1.4, 1]);
    R.tail = t;
  },
  cochon(R, M) {
    add(R.head, CYL(0.12, 0.13, 0.12), M.accent, [0, -0.06, 0.31], [1, 1, 0.9], [Math.PI / 2, 0, 0]);
    for (const s of [-1, 1]) {
      add(R.head, SPH(0.026), M.nose, [s * 0.045, -0.06, 0.375], [1, 1.4, 0.6]);
      const e = group(R.head, [s * 0.18, 0.23, 0.04], [0.65, 0, -s * 0.35]);
      add(e, CONE(0.1, 0.2), M.main, [0, 0.08, 0], [1, 1, 0.45]);
      add(e, CONE(0.06, 0.13), M.accent, [0, 0.06, 0.03], [1, 1, 0.3]);
      R.ears.push(e);
    }
    eyes(R, M, { x: 0.13, y: 0.08, r: 0.062 });
    const pts = [];
    for (let i = 0; i <= 24; i++) {
      const k = i / 24;
      pts.push(new THREE.Vector3(Math.cos(k * Math.PI * 4) * 0.06 - 0.06, Math.sin(k * Math.PI * 4) * 0.06, -k * 0.12));
    }
    const t = group(R.hips, [0.06, 0.14, -0.33]);
    t.userData.base = [0, 0, 0];
    add(t, geo('pig-tail', () => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.022, 8, false)), M.accent);
    R.tail = t;
  },
  lion(R, M) {
    add(R.head, SPH(0.44), M.accent, [0, 0, -0.09], [1, 1, 0.6]);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      add(R.head, CONE(0.12, 0.26), M.accent, [Math.cos(a) * 0.43, Math.sin(a) * 0.43, -0.08], [1, 1, 0.6], [0, 0, a - Math.PI / 2]);
    }
    add(R.head, SPH(0.13), M.light, [0, -0.1, 0.24], [1.25, 0.8, 0.9]);
    add(R.head, CONE(0.05, 0.06), M.nose, [0, -0.045, 0.35], [1.3, 1, 0.8], [Math.PI, 0, 0]);
    for (const s of [-1, 1]) add(R.head, SPH(0.08), M.main, [s * 0.2, 0.25, 0.02], [1, 1, 0.6]);
    eyes(R, M, { x: 0.12, y: 0.06, r: 0.068 });
    const t = group(R.hips, [0, 0.12, -0.28], [-1.9, 0, 0]);
    t.userData.base = [-1.9, 0, 0];
    add(t, CAP(0.03, 0.42), M.main, [0, 0.25, 0]);
    add(t, SPH(0.085), M.accent, [0, 0.5, 0], [1, 1.3, 1]);
    R.tail = t;
  },
};

// Construit le modèle d'un combattant. pal = couleurs (normales ou alternatives)
// Visage et pattes ajoutés sur la sculpture. nez : [largeur, hauteur, épaisseur]
const FACES = {
  renard: { nez: [0.048, 0.034, 0.034], crocs: true, moust: 0 },
  ours: { nez: [0.06, 0.042, 0.04], crocs: true },
  lapin: { nez: [0.034, 0.024, 0.022], dents: true, moust: 0.17 },
  chat: { nez: [0.03, 0.021, 0.02], crocs: true, moust: 0.2, slit: true },
  cochon: {},
  lion: { nez: [0.052, 0.034, 0.032], crocs: true, moust: 0.18 },
  grenouille: { narines: true, top: true },
  elephant: { defenses: true, houppe: true },
};
const PADS = { renard: '#7a4a40', ours: '#5a3a2c', lapin: '#ffb3c4', chat: '#ff9fb6', lion: '#7a4a2c' };

// Modèle sculpté : la peau et les poils viennent de Blender, on ajoute yeux, truffe, bouche, griffes et coussinets
function sculpted(R, M, B, pal) {
  const id = R.def.id;
  const K = FACES[id];
  R.chest = group(R.upper, [0, 0.5, 0]);
  R.head = group(R.chest, [0, B.neck, 0]);
  R.headR = B.head;
  R.headS = B.headS || [1, 1, 1];
  R.armR = group(R.chest);
  R.armL = group(R.chest);
  R.legR = group(R.hips);
  R.legL = group(R.hips);
  R.grip = new THREE.Group();
  const J = addSculpt(R, pal, M.skin, B.hips);
  const { at, ka, kl } = R.info;
  const [ex, ey, ez, er] = at.eye;
  eyes(R, M, { x: ex, y: ey, r: er, z: ez, slit: K.slit });
  R.eyes.forEach((e, i) => {
    e.rotation.set(K.top ? -0.2 : 0, (i ? 1 : -1) * 0.09, 0);
    e.children[1].scale.multiplyScalar(0.86); // petites pupilles, regard fixe
    e.children[2].scale.multiplyScalar(0.82);
    e.scale.set(1.08, 0.94, 1);
    const g = group(e, [0, er, er * 0.5]);
    add(g, SPH(1), M.arcade, [0, 0, 0], [er * 1.32, er * 0.34, er * 0.55]);
    (R.arcades ||= []).push({ g, s: i ? 1 : -1, r: er * (K.top ? 0.86 : 1), pente: K.top ? 0.4 : 0.62 });
  });
  const [ny, nz] = at.nose;
  if (K.nez) add(R.head, SPH(1), M.nose, [0, ny, nz], K.nez);
  // Bouche : gorge, langue et petites dents, cachées quand elle est fermée
  const gum = mat('#5a1f22', 0.5);
  const tongue = mat('#e0717c', 0.35);
  R.mats.push(gum, tongue);
  const [jy, jz] = at.jaw;
  if (id === 'grenouille') {
    add(R.head, SPH(0.3), gum, [0, jy + 0.0, 0], [1, 0.12, 0.76]);
    for (const s of [-1, 1]) add(R.head, SPH(0.014), M.nose, [s * 0.05, ny + 0.02, nz - 0.012]);
    // langue (cachée, sort pendant les coups)
    const tg = group(R.head, [0, -0.07, 0.2]);
    const stem = group(tg);
    add(stem, CYL(0.055, 0.055, 1), M.accent, [0, 0, 0.5], [1, 1, 1], [Math.PI / 2, 0, 0]);
    const tip = add(tg, SPH(0.09), M.accent, [0, 0, 1], [1, 0.8, 1]);
    tg.visible = false;
    R.tongue = { g: tg, stem, tip, len: 2.01 };
  } else {
    const L = nz - jz; // longueur de la bouche
    add(R.head, SPH(0.05), gum, [0, jy - 0.005, jz + L * 0.33], [0.95, 0.35, L * 8]);
    add(J.jaw, SPH(0.03), tongue, [0, 0.024, L * 0.42], [0.8, 0.4, L * 9]);
    if (id !== 'elephant') {
      const x = { ours: 0.075, lion: 0.066, cochon: 0.128 }[id] || 0.05;
      add(R.head, CONE(0.013, 0.05), M.claw, [x, jy + 0.004, devant(R, x, jy + 0.012) + 0.001], [1, 1, 1], [Math.PI - 0.1, 0, 0]); // le croc qui dépasse
    }
    if (K.crocs) for (const s of [-1, 1]) add(R.head, CONE(0.009, 0.035), M.claw, [s * 0.027, jy - 0.018, nz - 0.085], [1, 1, 1], [Math.PI, 0, 0]);
    if (K.dents) for (const s of [-1, 1]) add(R.head, BOX(0.026, 0.042, 0.014), M.eyeW, [s * 0.014, jy - 0.022, nz - 0.03]);
  }
  if (K.moust) for (const s of [-1, 1]) for (let i = 0; i < 3; i++) add(R.head, CYL(0.0035, 0.0015, K.moust), M.claw, [s * (0.075 + K.moust * 0.42), ny - 0.03 - i * 0.02, nz - 0.055], [1, 1, 1], [0, s * 0.35, Math.PI / 2 + s * (0.16 - i * 0.16)]);
  if (K.defenses) for (const s of [-1, 1]) add(R.head, CONE(0.034, 0.2), M.accent, [s * 0.135, -0.17, 0.25], [1, 1, 1], [Math.PI / 2 + 0.45, 0, 0]);
  if (K.houppe) for (let i = 0; i < 7; i++) add(R.head, CONE(0.014, 0.15), M.dark, [(i - 3) * 0.022, 0.335, 0.05 - Math.abs(i - 3) * 0.01], [1, 1, 1], [0.35, 0, -(i - 3) * 0.16]);

  // Pattes : coussinets, griffes ou ongles, à l'échelle de la sculpture
  const [h, fo, fz] = { renard: [1, 1, 1], ours: [1.25, 1.25, 1], lapin: [0.92, 1.05, 1.35], chat: [0.95, 0.92, 1], lion: [1.12, 1.1, 1], elephant: [1.2, 1.2, 1] }[id] || [1, 1, 1];
  const pad = PADS[id] && mat(PADS[id], 0.65);
  if (pad) R.mats.push(pad);
  const tp = taillePoing(id);
  const claws = id === 'ours' || id === 'lion' || id === 'chat';
  for (const k of ['R', 'L']) {
    const foot = J[`foot${k}`];
    const hand = J[`hand${k}`];
    const pg = add(hand, poing(k === 'L' ? 1 : -1, pal[{ renard: 'dark', chat: 'light' }[id] || 'main'], id === 'grenouille' || id === 'elephant' ? 3 : 4), M.skin, [0, 0.012, 0], [tp, tp, tp]);
    if (aPoil(id)) poilPoing(R, pg, id, `${id}${k}${pal.main}${pal.dark}`);
    if (pad) {
      add(foot, SPH(0.04), pad, [0, -0.079, 0.06 * fo * fz], [1.25 * fo, 0.4, 1.15 * fo * fz]);
      for (const i of [-1, 0, 1]) add(foot, SPH(0.018), pad, [i * 0.058 * fo, -0.082, (0.18 - Math.abs(i) * 0.02) * fo * fz], [fo, 0.45, 1.3 * fo]);
    }
    for (const i of [-1, 0, 1]) {
      const a = Math.abs(i);
      if (claws) {
        add(hand, CONE(0.012 * tp, 0.036 * tp), M.claw, [(i * 0.048 + (k === 'L' ? 0.018 : -0.018)) * tp, -0.05 * tp, 0.078 * tp], [1, 1, 1], [0.35, 0, 0]);
        add(foot, CONE(0.011 * fo, 0.04 * fo), M.claw, [i * 0.064 * fo, -0.055, (0.236 - a * 0.022) * fo], [1, 1, 1], [Math.PI / 2 + 0.3, 0, 0]);
      }
      if (id === 'elephant') {
        add(hand, SPH(0.02), M.claw, [i * 0.056 * tp, -(0.142 - a * 0.008) * tp, 0.034 * tp], [1.5, 0.8, 1.3]);
        add(foot, SPH(0.036), M.claw, [i * 0.075, -0.05, 0.158 - a * 0.024], [1, 0.95, 0.5], [0, i * 0.5, 0]);
      }
    }
  }
  R.root.updateMatrixWorld(true);
  if (aPoil(id)) pelage(R, R.peau, id);
  R.blink = Math.random() * 10;
  return R;
}

export function buildModel(def, pal) {
  if (def.traits) return buildMii(def, pal);
  const B = BUILD[def.id];
  const M = {
    main: mat(pal.main),
    light: mat(pal.light),
    dark: mat(pal.dark),
    accent: mat(pal.accent || pal.dark),
    nose: mat(pal.nose || '#222', 0.35),
    iris: mat(pal.iris || '#3a2a1a', 0.3),
    eyeW: mat('#fbfbf7', 0.35),
    eyeB: mat('#111111', 0.25),
    shine: mat('#ffffff', 0.3),
  };
  if (hasSculpt(def.id)) {
    M.skin = mat('#ffffff', def.id === 'grenouille' ? 0.38 : 0.8); // la grenouille est mouillée
    M.skin.vertexColors = true;
    // Peau lisse ; celle de la grenouille brille, elle est mouillée
    greffe(M.skin, { genre: 'peau', perso: true, cle: def.id === 'grenouille' ? 'gren' : '', peint: def.id === 'grenouille' ? 'rug=.34;' : '' });
    M.claw = mat('#f4ead6', 0.4);
    M.arcade = mat(new THREE.Color(pal.main).multiplyScalar(0.8), 0.8);
    M.lid = mat(new THREE.Color(pal.main).multiplyScalar(0.86), 0.8);
  }
  const R = { def, mats: Object.values(M), eyes: [], lids: [], ears: [], tail: null, tongue: null, trunk: null };
  R.root = new THREE.Group();
  R.cy = 0.8;
  // pivot de la vrille au milieu du corps
  R.spin = group(R.root, [0, R.cy * def.s, 0]);
  R.face = group(R.spin, [0, -R.cy * def.s, 0]);
  R.scaleG = group(R.face);
  R.scaleG.scale.setScalar(def.s);
  R.center = group(R.scaleG, [0, R.cy, 0]);
  R.body = group(R.center, [0, -R.cy, 0]);
  R.hips = group(R.body, [0, B.hips, 0]);
  R.upper = group(R.hips);
  if (hasSculpt(def.id)) return sculpted(R, M, B, pal);
  const tr = B.torsoR;
  add(R.upper, SPH(tr), M.main, [0, 0.27, 0], B.torso);
  add(R.upper, SPH(tr * 0.8), M.light, [0, 0.24, tr * 0.28], [B.torso[0] * 0.9, B.torso[1] * 0.95, B.torso[2] * 0.72]);
  R.chest = group(R.upper, [0, 0.5, 0]);
  R.head = group(R.chest, [0, B.neck, 0]);
  R.headR = B.head;
  R.headS = B.headS || [1, 1, 1];
  add(R.head, SPH(B.head), M.main, [0, 0, 0], B.headS || [1, 1, 1]);

  const handM = M[pal.hand || 'main'];
  const footM = M[pal.foot || 'main'];
  const limb = (parent, x, y, len, r, endR, endM, endS = [1, 1, 1], endZ = 0) => {
    const g = group(parent, [x, y, 0]);
    add(g, CAP(r, len), M.main, [0, -len / 2 + 0.02, 0]);
    add(g, SPH(endR), endM, [0, -len, endZ], endS);
    return g;
  };
  const sh = tr * B.torso[0] + B.armR * 0.6;
  R.armR = limb(R.chest, -sh, 0.0, B.arm, B.armR, B.hand, handM);
  R.armL = limb(R.chest, sh, 0.0, B.arm, B.armR, B.hand, handM);
  // La main droite tient les objets ; grip incline l'arme par rapport au bras
  R.handR = group(R.armR, [0, -B.arm, 0]);
  R.grip = group(R.handR);
  const fs = B.footS || [1, 0.6, 1.45];
  const legLen = B.hips - B.foot * fs[1];
  R.legR = limb(R.hips, -0.14 * B.torso[0], 0.02, legLen, B.legR, B.foot, footM, fs, 0.05);
  R.legL = limb(R.hips, 0.14 * B.torso[0], 0.02, legLen, B.legR, B.foot, footM, fs, 0.05);
  FEATURES[def.id](R, M);
  R.blink = Math.random() * 10;
  return R;
}

// ---------------------------------------------------------------- Animations

const ZERO = () => ({
  armR: [0, 0, 0], armL: [0, 0, 0], legR: [0, 0, 0], legL: [0, 0, 0],
  lean: 0, twist: 0, bend: 0, head: [0, 0, 0], tail: [0, 0, 0],
  y: 0, sq: 1, flip: 0, spinY: 0, tongue: 0, trunk: [0, 0, 0], eyes: 1, grip: -1.0, brow: 0.1,
  z: 0, long: null, // élan du corps vers l'avant ; membres étirés pendant la frappe (voir ANIMS)
  x: 0, h: 0, sol: 0, brut: 0, mine: null, // célébrations : pas de côté, pieds au sol, visage (celebre.js)
  elbR: 0.5, elbL: 0.5, kneeR: 0.3, kneeL: 0.3, // coudes et genoux : modèles sculptés seulement
});

function mixInto(P, Q, k) {
  for (const key in Q) {
    const q = Q[key];
    if (Array.isArray(q)) {
      const p = P[key];
      for (let i = 0; i < q.length; i++) p[i] += (q[i] - p[i]) * k;
    } else if (q !== null) P[key] += (q - P[key]) * k;
  }
}

const easeOut = (k) => 1 - (1 - k) * (1 - k);
const easeInOut = (k) => (k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2);
const clamp01 = (k) => (k < 0 ? 0 : k > 1 ? 1 : k);

// Clés de pose : w = armé, h = frappe. Angles en radians.
// long : membre qui frappe et allongement à l'impact. Le jeu touche loin (zones de moves.js) : la patte doit y être.
// z : élan du corps vers l'avant. À contrôler avec outils/contact.html et outils/bouts.html.
// Bras : [-1,6,0,0] = droit devant, [-3,1,0,0] = levé, [0,8,0,0] = en arrière.
const ANIMS = {
  jab: { w: { armR: [-0.5, 0, -0.45], twist: -0.4 }, h: { armR: [-1.8, 0, 0.05], twist: 0.4, lean: 0.12, z: 0.18 }, long: { armR: 1.75 } },
  jab2: { w: { armL: [-0.5, 0, 0.45], twist: -0.35 }, h: { armL: [-1.8, 0, -0.05], twist: 0.4, lean: 0.12, z: 0.2 }, long: { armL: 1.85 } },
  jab3: { w: { legR: [0.6, 0, 0], lean: 0.05 }, h: { legR: [-1.85, 0, 0], lean: -0.3, spinY: 0.4, z: 0.22, armR: [0.7, 0, -0.5], armL: [0.7, 0, 0.5] }, long: { legR: 1.8 } },
  punch: { w: { armR: [1.0, 0, -0.3], twist: -0.6, lean: -0.15, legL: [-0.3, 0, 0] }, h: { armR: [-1.8, 0, 0], twist: 0.45, lean: 0.35, z: 0.3, armL: [0.6, 0, 0.3], legR: [0.5, 0, 0], legL: [-0.5, 0, 0] }, long: { armR: 2 } },
  kick: { w: { legR: [0.9, 0, 0], lean: 0.15, armR: [-0.8, 0, -0.4], armL: [-0.6, 0, 0.4] }, h: { legR: [-1.85, 0, 0], lean: -0.4, spinY: 0.4, z: 0.3, armR: [0.6, 0, -0.6], armL: [0.6, 0, 0.6] }, long: { legR: 1.9 } },
  dblkick: { w: { legR: [0.8, 0, 0], legL: [0.8, 0, 0], lean: 0.5, sq: 0.9 }, h: { legR: [-1.6, 0, 0.1], legL: [-1.6, 0, -0.1], lean: -0.7, y: 0.15, spinY: 0.4, z: 0.3, armR: [0.8, 0, -0.6], armL: [0.8, 0, 0.6] }, long: { legR: 1.85, legL: 1.85 } },
  slam: { w: { armR: [-3.1, 0, -0.25], armL: [-3.1, 0, 0.25], lean: -0.35, sq: 1.08 }, h: { armR: [-1.45, 0, 0.15], armL: [-1.45, 0, -0.15], lean: 0.6, sq: 0.92, spinY: 0.4, z: 0.32 }, long: { armR: 1.85, armL: 1.85 } },
  claw: {
    w: { armR: [-2.8, 0, -0.7], twist: -0.5, lean: -0.1 }, h: { armR: [-1.8, 0, 0.2], twist: 0.45, lean: 0.35, z: 0.32 }, long: { armR: 2.1 },
    fn(P, a) { // la griffe tranche de haut en bas pendant qu'elle touche
      if (a.mf >= a.F0) P.armR[0] += 1.1 * clamp01((a.mf - a.F0) / (a.F1 - a.F0 + 3)) * (1 - clamp01((a.mf - a.F1 - 3) / 8));
    },
  },
  tongue: { w: { lean: -0.12, head: [-0.2, 0, 0], tongue: 0 }, h: { lean: 0.15, head: [-0.08, 0, 0], tongue: 1, spinY: 0.4, z: 0.14, armR: [0.4, 0, -0.4], armL: [0.4, 0, 0.4] } },
  trunk: { w: { trunk: [0.9, 0.6, 0.5], lean: -0.15, head: [-0.25, 0, 0] }, h: { trunk: [-1.25, -0.05, 0.3], lean: 0.3, head: [0.2, 0, 0], spinY: 0.4, z: 0.3 }, long: { trunk: 1.9 } },
  headbutt: { w: { lean: -0.4, head: [-0.35, 0, 0], armR: [0.5, 0, -0.2], armL: [0.5, 0, 0.2] }, h: { lean: 0.75, head: [0.35, 0, 0], armR: [1.0, 0, -0.3], armL: [1.0, 0, 0.3], legL: [0.6, 0, 0], spinY: 0.4, z: 0.22 }, long: { head: 1.12 } },
  scratch: {
    w: { armR: [-2.4, 0, -0.4], armL: [-1.0, 0, 0.3] },
    h: { armR: [-1.6, 0, 0.1], armL: [-1.0, 0, 0.3], lean: 0.2, z: 0.25 },
    long: { armR: 1.9, armL: 1.9 },
    fn(P, a) {
      // Une patte par coup, tendue à l'image où il touche, pendant que l'autre s'arme
      if (a.mf < a.F0 - 2 || a.mf > a.F1 + 1) return;
      a.hits.forEach((h, i) => {
        const k = clamp01(1 - Math.max(h.f0 - a.mf, a.mf - h.f1, 0) / 3);
        if (!k) return;
        const [s, o] = (i + (a.key === 'jab2' ? 1 : 0)) % 2 ? ['L', 'R'] : ['R', 'L'];
        P[`arm${s}`][0] += (-1.8 - P[`arm${s}`][0]) * k;
        P[`elb${s}`] = 0.08;
        P[`arm${o}`][0] += (-0.7 - P[`arm${o}`][0]) * k;
        P[`elb${o}`] = 1.2 * k;
        P.twist = 0.4 * k;
      });
    },
  },
  uppercut: { w: { armR: [0.5, 0, -0.2], sq: 0.85, lean: 0.25, y: -0.05 }, h: { armR: [-2.7, 0, 0.15], armL: [0.4, 0, 0.4], sq: 1.1, twist: 0.3, lean: 0, y: 0.12, z: 0.12 }, long: { armR: 2 } },
  flipkick: {
    w: { sq: 0.85, armR: [-0.5, 0, 0], armL: [-0.5, 0, 0] },
    h: { legR: [-2.5, 0, 0], legL: [0.3, 0, 0], y: 0.34, z: 0.15, armR: [0.6, 0, -0.6], armL: [0.6, 0, 0.6] },
    long: { legR: 2.15 },
    fn(P, a) {
      P.flip = -0.8 * clamp01((a.mf - a.F0 + 4) / 4) * (1 - clamp01((a.mf - a.F1 - 2) / 8));
    },
  },
  trunkup: { w: { trunk: [-0.2, 0.3, 0.3], lean: 0.15 }, h: { trunk: [-2.4, -0.2, -0.1], lean: -0.1, head: [-0.35, 0, 0], y: 0.08 }, long: { trunk: 1.8 } },
  headup: { w: { sq: 0.82, lean: 0.3, head: [0.3, 0, 0] }, h: { sq: 1.18, lean: -0.15, head: [-0.45, 0, 0], y: 0.24 }, long: { head: 1.12 } },
  sweep: {
    w: { sq: 0.8, y: -0.12, legR: [-0.3, 0, 0] },
    h: { legR: [-1.4, 0, 0], y: -0.18, sq: 0.8, lean: 0.2 },
    long: { legR: 1.9 },
    fn(P, a) {
      // Un tour pour s'armer, la jambe devant au premier coup, derrière au second, puis il revient de face
      const b = a.hits[1] || a.hits[0];
      P.spinY = Math.PI * (2 * easeOut(clamp01(a.mf / a.F0)) + clamp01((a.mf - a.hits[0].f1) / Math.max(1, b.f0 - a.hits[0].f1)) + easeInOut(clamp01((a.mf - a.F1 - 1) / 9)));
    },
  },
  splits: { w: { sq: 0.9 }, h: { legR: [-1.5, 0, 0], legL: [1.5, 0, 0], spinY: 0.4, y: -0.2, armR: [-1.6, 0, -0.9], armL: [-1.6, 0, 0.9] }, long: { legR: 1.9, legL: 1.9 } },
  pound: { w: { armR: [-3.0, 0, -0.6], armL: [-3.0, 0, 0.6], sq: 1.1, spinY: -0.6 }, h: { armR: [-0.35, 0, -0.95], armL: [-0.35, 0, 0.95], sq: 0.8, lean: 0.35, y: -0.1, spinY: -1.12 }, long: { armR: 1.95, armL: 1.95 } },
  spin: {
    w: { armR: [0, 0, -1.4], armL: [0, 0, 1.4], legR: [-0.6, 0, -0.3], legL: [0.4, 0, 0.3] },
    h: { armR: [-0.2, 0, -1.5], armL: [-0.2, 0, 1.5], legR: [-0.8, 0, -0.4], legL: [0.5, 0, 0.4] },
    long: { armR: 1.6, armL: 1.6, legR: 1.25, legL: 1.25 },
    fn(P, a) {
      P.spinY = Math.PI * 4 * easeOut(clamp01((a.mf - a.F0 + 2) / (a.F1 - a.F0 + 8)));
    },
  },
  backkick: { w: { legL: [-0.6, 0, 0], lean: 0.25 }, h: { legL: [1.45, 0, 0], lean: 0.2, flip: 0.4, spinY: 0.4, z: -0.25, armR: [-1.2, 0, -0.3], armL: [-1.2, 0, 0.3], head: [-0.5, 0, 0] }, long: { legL: 1.95 } },
  tail: { w: { twist: -0.8 }, h: { twist: 0.5, lean: 0.35, z: -0.25, tail: [-0.5, 0, 0], head: [-0.2, -0.4, 0] }, long: { tail: 1.7 }, fn(P, a) { P.spinY = Math.PI * 2 * easeOut(clamp01(a.mf / a.F0)); } },
  stomp: { w: { legR: [-1.3, 0, 0], legL: [-1.3, 0, 0], sq: 0.88, armR: [-2.6, 0, -0.4], armL: [-2.6, 0, 0.4] }, h: { legR: [0.1, 0, 0.05], legL: [0.1, 0, -0.05], sq: 1.12, y: -0.1, armR: [-2.9, 0, -0.6], armL: [-2.9, 0, 0.6], lean: -0.1 }, long: { legR: 1.7, legL: 1.7 } },
  ledgeatk: { w: { sq: 0.8, y: -0.1 }, h: { legR: [-1.75, 0, 0], lean: -0.3, y: -0.1, spinY: 0.4, z: 0.25 }, long: { legR: 1.8 } },
  // Coups d'arme (grip : inclinaison de l'arme dans la main ; 0 = dans le prolongement du bras)
  wswing: { w: { armR: [-2.5, 0, -0.55], grip: -1.3, twist: -0.4, lean: -0.05 }, h: { armR: [-1.3, 0, 0.15], grip: -0.4, twist: 0.4, lean: 0.18, z: 0.2 } },
  wsmash: { w: { armR: [-3.05, 0, -0.3], grip: -1.6, lean: -0.3, sq: 1.05 }, h: { armR: [-1.4, 0, 0.12], grip: -0.35, lean: 0.5, spinY: 0.4, z: 0.25, sq: 0.92, y: -0.03 } },
  wbat: { w: { armR: [-2.2, 0, -1.0], grip: -1.6, twist: -0.7, lean: -0.15 }, h: { armR: [-1.45, 0, 0.25], grip: -0.3, twist: 0.4, lean: 0.3, z: 0.28 } },
  wthrust: {
    w: { armR: [-1.15, 0, -0.25], grip: -0.15, twist: -0.4, lean: -0.12, legL: [-0.3, 0, 0] },
    h: { armR: [-1.62, 0, 0.05], grip: 0, twist: 0.4, lean: 0.32, z: 0.2, legR: [0.45, 0, 0], legL: [-0.5, 0, 0] },
  },
  wflurry: {
    w: { armR: [-2.2, 0, -0.4], grip: -1.1 },
    h: { armR: [-1.3, 0, 0.1], grip: -0.4, lean: 0.15, z: 0.2 },
    fn(P, a) {
      if (a.mf >= a.F0 - 1 && a.mf <= a.F1 + 1) {
        // Le poisson claque à chaque image où il touche, et remonte entre deux gifles
        const o = Math.min(1, Math.min(...a.hits.map((h) => Math.max(h.f0 - a.mf, a.mf - h.f1, 0))) / 2);
        P.armR[0] = -1.35 - o * 0.8;
        P.grip = -0.4 - o * 0.6;
        P.twist = 0.4 - o * 0.4;
      }
    },
  },
  wair: { w: { armR: [-2.95, 0, -0.4], grip: -1.4, lean: -0.2 }, h: { armR: [-1.0, 0, 0.1], grip: -0.45, lean: 0.35, spinY: 0.4, z: 0.2 } },
};

// Le membre qui frappe se replie à l'armé et se tend au moment du coup
for (const A of Object.values(ANIMS)) {
  for (const [m, j] of [['arm', 'elb'], ['leg', 'knee']]) for (const k of ['R', 'L']) {
    if (A.w[m + k]) A.w[j + k] = 1.35;
    if (A.h[m + k]) A.h[j + k] = 0.08;
  }
}

// États où l'on tient l'objet devant soi
const HOLD = new Set(['idle', 'run', 'crouch', 'jumpsquat', 'land', 'air', 'respawn']);

function stance(P, time) {
  const b = Math.sin(time * 3.2);
  P.armR = [-1.05 + b * 0.05, 0, -0.25];
  P.armL = [-0.75 + b * 0.05, 0, 0.25];
  P.legR = [-0.15, 0, -0.08];
  P.legL = [0.2, 0, 0.08];
  P.y = b * 0.012;
  P.sq = 1 + b * 0.015;
  P.elbR = 1.25;
  P.elbL = 1.05;
  P.lean = 0.06;
  P.tail = [Math.sin(time * 2.1) * 0.15, Math.sin(time * 1.7) * 0.3, 0];
}

// Garde de boxeur : poings devant le menton, jambes écartées, genoux pliés
function garde(P, time, R) {
  stance(P, time);
  if (R.def.parure) return; // les boss gardent leur pose : armes et robes sont réglées dessus
  const b = Math.sin(time * 3.2);
  P.armR = [-1.2 + b * 0.05, 0.3, -0.32];
  P.armL = [-1.42 + b * 0.06, -0.3, 0.32];
  P.elbR = 1.8;
  P.elbL = 1.5;
  P.legR = [0.34, 0, -0.3];
  P.legL = [-0.36, 0, 0.3];
  P.y = -0.035 + b * 0.012;
  P.lean = 0.12;
  P.head = [0.05, 0, 0];
}

function run(P, ph) {
  const s = Math.sin(ph);
  P.legR = [s * 0.95, 0, -0.05];
  P.legL = [-s * 0.95, 0, 0.05];
  P.armR = [-s * 0.85 - 0.35, 0, -0.2];
  P.armL = [s * 0.85 - 0.35, 0, 0.2];
  P.lean = 0.24;
  P.elbR = 1.4;
  P.elbL = 1.4;
  P.kneeR = 0.25 + 1.2 * Math.max(0, -Math.cos(ph));
  P.kneeL = 0.25 + 1.2 * Math.max(0, Math.cos(ph));
  P.y = Math.abs(Math.cos(ph)) * 0.06;
  P.tail = [0.4, Math.sin(ph) * 0.3, 0];
}

function air(P, f, time) {
  const vy = f.vy + (f.ky || 0);
  if (vy > 0) {
    P.legR = [-0.95, 0, -0.1];
    P.legL = [-0.25, 0, 0.1];
    P.armR = [-2.5, 0, -0.35];
    P.armL = [-2.1, 0, 0.35];
    P.sq = 1.04;
    P.kneeR = 1.5;
    P.kneeL = 0.8;
  } else {
    const w = Math.sin(time * 9) * 0.15;
    P.legR = [0.15, 0, -0.12];
    P.legL = [-0.35, 0, 0.12];
    P.armR = [-2.0 + w, 0, -0.6];
    P.armL = [-2.0 - w, 0, 0.6];
    P.kneeR = 0.8;
    P.kneeL = 0.9;
  }
  P.tail = [0.5, 0, 0];
  if (f.djT < 20) P.flip = (f.djT / 20) * Math.PI * 2;
}

// Le 67 : les deux mains à plat devant soi, l'une monte quand l'autre descend, la tête qui dodeline
function sixSept(P, t) {
  const w = Math.sin(t * Math.PI * 4.3);
  const k = Math.min(1, t * 8);
  P.brut = k;
  P.armR = [-0.75 - 0.5 * w * k, 0, -0.38];
  P.armL = [-0.75 + 0.5 * w * k, 0, 0.38];
  P.elbR = 0.95;
  P.elbL = 0.95;
  P.legR = [0, 0, -0.26];
  P.legL = [0, 0, 0.26];
  P.bend = 0.1 * w;
  P.lean = -0.06;
  P.head = [-0.1, 0, -0.16 * w];
  P.y = -0.03 - 0.02 * Math.abs(w);
  P.tail = [0.35, w * 0.4, 0];
  P.mine = [0.35, 0, 1, 0.34];
}

// La danse de l'aura : très calme, les poings qui roulent devant soi, puis un bras qui se tend d'un côté et de l'autre
function aura(P, t) {
  const n = t / 0.55; // un geste toutes les demi-secondes
  const s = Math.floor(n) % 2 ? -1 : 1;
  const q = Math.floor(n) % 4 >= 2; // deux temps où les poings roulent, deux temps où le bras se tend
  const u = n % 1;
  const k = u * u * (3 - 2 * u);
  const r = n * Math.PI * 2;
  P.brut = 1;
  if (q) {
    const d = Math.min(1, u * 3);
    const [tend, plie] = s > 0 ? ['R', 'L'] : ['L', 'R'];
    P[`arm${tend}`] = [-0.5, 0, -s * (0.5 + 1.0 * d)];
    P[`elb${tend}`] = 1.4 * (1 - d) + 0.08;
    P[`arm${plie}`] = [-0.75, s * 0.9, s * 0.25];
    P[`elb${plie}`] = 1.7;
    P.twist = -0.3 * s * d;
    P.bend = 0.14 * s * d;
    P.x = 0.08 * s * d;
  } else {
    P.armR = [-0.95 + 0.32 * Math.sin(r), 0.7, -0.12];
    P.armL = [-0.95 - 0.32 * Math.sin(r), -0.7, 0.12];
    P.elbR = 1.25 + 0.35 * Math.cos(r);
    P.elbL = 1.25 - 0.35 * Math.cos(r);
    P.bend = 0.1 * s * Math.sin(k * Math.PI);
  }
  P.legR = [0, 0, -0.3];
  P.legL = [0, 0, 0.3];
  P.y = -0.05 - 0.035 * Math.abs(Math.sin(n * Math.PI));
  P.lean = -0.1;
  P.head = [-0.14, 0, 0.05 * Math.sin(n * Math.PI)];
  P.tail = [0.4, Math.sin(n * Math.PI) * 0.4, 0];
  P.eyes = 0.45;
  P.mine = [0.5, 0, 0.5, 0];
}

function hurt(P, f, time) {
  P.lean = -0.45;
  P.head = [-0.3, 0, 0];
  P.armR = [-2.7, 0, -0.9];
  P.armL = [-2.4, 0, 0.9];
  P.legR = [0.4, 0, -0.25];
  P.legL = [-0.6, 0, 0.25];
  P.eyes = 0.18;
  P.kneeR = 0.6;
  P.kneeL = 0.9;
  if (f.tumble) {
    const w = Math.sin(time * 14) * 0.4;
    P.armR = [-2.2 + w, 0, -1.3];
    P.armL = [-2.2 - w, 0, 1.3];
    P.legR = [0.6 - w, 0, -0.5];
    P.legL = [-0.6 + w, 0, 0.5];
  }
}

function attack(P, f, time, R) {
  const m = f.move;
  if (!m) return garde(P, time, R);
  const A = ANIMS[m.anim] || ANIMS.punch;
  if (m.air) air(P, f, time);
  else garde(P, time, R);
  P.flip = 0;
  const base = ZERO();
  if (m.air) air(base, { ...f, djT: 99 }, time);
  else garde(base, time, R);
  const F0 = m.first;
  const F1 = m.last;
  const T = m.total;
  const mf = f.mf;
  if (f.chargeF > 0 && m.charge && mf === m.charge.at) {
    mixInto(P, A.w, 1);
    P.lean += Math.sin(time * 70) * 0.04;
    P.sq *= 0.97;
  } else if (mf <= F1 + 1) {
    // Le membre part deux images avant et arrive tendu pile à l'impact : l'image s'y fige (hitlag)
    mixInto(P, A.w, easeOut(Math.min(1, mf / Math.max(1, F0 - 2))));
    mixInto(P, A.h, clamp01((mf - F0 + 3) / 3));
  } else {
    mixInto(P, A.w, 1);
    mixInto(P, A.h, 1);
    mixInto(P, base, easeInOut(clamp01((mf - F1 - 1) / Math.max(1, T - F1 - 1))));
  }
  if (A.fn) A.fn(P, { mf, F0, F1, T, time, hits: m.hits, key: m.key });
  // Étirement : il monte avec la frappe et se range aussitôt (les boss gardent leurs proportions)
  if (A.long && !R.def.parure) P.long = { k: clamp01((mf - F0 + 3) / 3) * (1 - clamp01((mf - F1 - 1) / 5)), m: A.long };
}

// Pose du personnage pour cette image. f : état du combattant (sim.js) ou d'une marionnette.
export function animate(R, f, time) {
  const P = ZERO();
  switch (f.state) {
    case 'run':
      run(P, f.runPhase || 0);
      break;
    case 'crouch':
      garde(P, time, R);
      P.sq = 0.74;
      P.y = -0.08;
      P.legR = [-0.9, 0, -0.25];
      P.legL = [-0.5, 0, 0.25];
      P.armR = [-1.3, 0, -0.3];
      P.armL = [-1.1, 0, 0.3];
      P.lean = 0.35;
      break;
    case 'shield':
      // Ramassé derrière ses deux bras
      stance(P, time);
      P.sq = 0.86;
      P.y = -0.05;
      P.legR = [-0.5, 0, -0.2];
      P.legL = [-0.3, 0, 0.2];
      P.armR = [-2.0, 0, 0.45];
      P.armL = [-2.0, 0, -0.45];
      P.lean = 0.2;
      break;
    case 'dodge':
      // En boule ; le corps entier tourne dans render.js
      P.sq = 0.7;
      P.legR = [-1.7, 0, -0.1];
      P.legL = [-1.6, 0, 0.1];
      P.armR = [-1.5, 0, 0.2];
      P.armL = [-1.5, 0, -0.2];
      P.lean = 0.5;
      break;
    case 'jumpsquat':
      garde(P, time, R);
      P.sq = 0.82;
      P.y = -0.05;
      break;
    case 'land': {
      garde(P, time, R);
      const k = clamp01(f.t / Math.max(1, f.landLag || 4));
      P.sq = 0.84 + 0.16 * k;
      P.y = -0.06 * (1 - k);
      break;
    }
    case 'air':
      air(P, f, time);
      if (f.dansEau) {
        // Il nage : le crawl en avançant ; sur place, ou le temps du demi-tour, il bat des pieds
        const v = clamp01((f.vx * f.facing) / 3);
        const w = time * (5 + 3 * v);
        P.armR = [-1.6 + Math.sin(w) * (0.6 + 0.9 * v), 0, 0.45 - 0.2 * v];
        P.armL = [-1.6 + Math.sin(w + Math.PI) * (0.6 + 0.9 * v), 0, -0.45 + 0.2 * v];
        P.legR = [0.25 * v + Math.sin(w * 1.6) * 0.45, 0, -0.1];
        P.legL = [0.25 * v - Math.sin(w * 1.6) * 0.45, 0, 0.1];
        P.lean = 0.1 + 0.6 * v;
        P.head = [-0.1 - 0.4 * v, 0, Math.sin(w) * 0.06];
        P.flip = 0;
      }
      if (f.burnT > 0) {
        // Brûlé : les deux mains sur les fesses, les jambes qui pédalent
        const w = Math.sin(time * 34);
        P.armR = [0.95, 0, 0.3];
        P.armL = [0.95, 0, -0.3];
        P.legR = [-0.7 + w * 0.8, 0, -0.1];
        P.legL = [-0.7 - w * 0.8, 0, 0.1];
        P.lean = -0.22;
        P.head = [-0.3, 0, w * 0.06];
        P.flip = 0;
      }
      break;
    case 'ride': {
      // Agrippé à la fusée, les jambes qui flottent
      const w = Math.sin(time * 22);
      P.armR = [-2.5, 0, 0.1];
      P.armL = [-2.5, 0, -0.1];
      P.legR = [0.45 + w * 0.25, 0, -0.12];
      P.legL = [0.45 - w * 0.25, 0, 0.12];
      P.head = [-0.25, 0, w * 0.04];
      break;
    }
    case 'porte':
    case 'bulle': {
      // Dans la bulle : en apesanteur, bras et jambes écartés ; dans l'acide, il gigote
      const mal = f.sim && f.sim.piscine && f.bulle && f.sim.piscine.files[f.bulle.k].dmg;
      const w = Math.sin(time * (mal ? 24 : 4));
      P.armR = [-0.9 + w * 0.25, 0, 1.1];
      P.armL = [-0.9 - w * 0.25, 0, -1.1];
      P.legR = [-0.5 + w * 0.2, 0, -0.35];
      P.legL = [-0.5 - w * 0.2, 0, 0.35];
      P.head = [mal ? -0.35 : -0.15, w * 0.15, 0];
      break;
    }
    case 'croc': {
      // Dans la bouche du poisson : tout s'agite
      const w = Math.sin(time * 30);
      P.armR = [-2.4 + w * 0.6, 0, 0.5];
      P.armL = [-2.4 - w * 0.6, 0, -0.5];
      P.legR = [w * 0.8, 0, -0.2];
      P.legL = [-w * 0.8, 0, 0.2];
      P.head = [-0.3, w * 0.25, 0];
      break;
    }
    case 'vine': {
      // Pendu à la liane : les mains l'une au-dessus de l'autre, les jambes qui accompagnent le balancement
      const w = Math.sin(time * 4);
      const v = f.sim && f.sim.jungle ? f.sim.jungle.vines[f.vine].w * f.facing : 0;
      P.armR = [-3.0, 0, 0.12];
      P.armL = [-2.75, 0, -0.12];
      P.legR = [-0.35 - v * 0.35 + w * 0.12, 0, -0.1];
      P.legL = [0.25 - v * 0.35 - w * 0.12, 0, 0.1];
      P.head = [-0.15, 0, 0];
      break;
    }
    case 'ladder': {
      // Mains et pieds alternés d'un barreau à l'autre
      const w = Math.sin(f.runPhase || 0);
      P.armR = [-2.35 - 0.45 * w, 0, 0.12];
      P.armL = [-2.35 + 0.45 * w, 0, -0.12];
      P.legR = [-0.55 + 0.45 * w, 0, -0.12];
      P.legL = [-0.55 - 0.45 * w, 0, 0.12];
      P.bend = w * 0.05;
      P.head = [-0.2, 0, 0];
      break;
    }
    case 'cast': {
      // Boss : il prépare son coup (les bras montent en tremblant), puis il lâche
      stance(P, time);
      const n = { feu: 48, cadeaux: 42, soucoupe: 44, canons: 44, onde: 40 }[f.sort] || 44;
      const k = easeOut(clamp01(f.t / (n * 0.6)));
      const w = Math.sin(time * 46) * 0.05 * k;
      const leve = f.sort === 'soucoupe' || f.sort === 'canons';
      if (f.t < n) {
        P.armR = [-0.4 - (leve ? 2.6 : 2.3) * k + w, 0, -0.35 * k];
        P.armL = leve ? [-0.4 - 2.4 * k - w, 0, 0.5 * k] : [-0.5 - 0.6 * k, 0, 0.5 * k];
        P.grip = -1 + (leve ? 1 : -0.4) * k;
        P.lean = -0.22 * k;
        P.head = [-0.18 * k, 0, 0];
        P.sq = 1 + 0.04 * k;
      } else {
        const q = easeOut(clamp01((f.t - n) / 6));
        P.armR = [-3 + 1.7 * q, 0, 0];
        P.armL = [0.5 * q, 0, 0.5];
        P.grip = -0.6;
        P.lean = 0.5 * q;
        P.sq = 1 - 0.06 * q;
      }
      break;
    }
    case 'roar': {
      // Il rugit : il se ramasse, puis ouvre grand les bras
      stance(P, time);
      const k = clamp01((f.t - 12) / 8);
      const w = Math.sin(time * 60) * 0.05 * k;
      P.armR = [-0.7 + 0.2 * k + w, 0, -0.1 - 1.15 * k];
      P.armL = [-0.7 + 0.2 * k - w, 0, 0.1 + 1.15 * k];
      P.lean = 0.45 - 0.75 * k;
      P.head = [0.3 - 0.75 * k + w, 0, w];
      P.sq = 0.88 + 0.18 * k;
      P.grip = -0.2;
      break;
    }
    case 'attack':
      attack(P, f, time, R);
      break;
    case 'hitstun':
      hurt(P, f, time);
      break;
    case 'knock':
      P.armR = [-2.9, 0, -0.8];
      P.armL = [-2.9, 0, 0.8];
      P.legR = [0.2, 0, -0.3];
      P.legL = [-0.2, 0, 0.3];
      P.eyes = 0.2;
      break;
    case 'ledge': {
      const w = Math.sin(time * 2.2) * 0.12;
      P.armR = [-3.05, 0, 0.15];
      P.armL = [-3.05, 0, -0.15];
      P.legR = [0.25 + w, 0, 0];
      P.legL = [-0.1 - w, 0, 0];
      P.head = [-0.25, 0, 0];
      P.lean = 0.12;
      break;
    }
    case 'climb': {
      const k = clamp01(f.t / 22);
      P.armR = [-3.0 + k * 2.0, 0, 0.1];
      P.armL = [-3.0 + k * 2.0, 0, -0.1];
      P.legR = [-1.4 * Math.sin(k * Math.PI), 0, 0];
      P.legL = [-0.6 * Math.sin(k * Math.PI), 0, 0];
      P.lean = 0.4 * Math.sin(k * Math.PI);
      break;
    }
    case 'fete': // il a gagné : sa danse à lui, sur la musique
      celebre(P, f.danse, f.n);
      break;
    case 'battu':
      battu(P, f, time);
      break;
    case 'win': {
      const b = Math.abs(Math.sin(time * 4));
      P.armR = [-3.0, 0, -0.25];
      P.armL = [-0.4, 0, 0.6];
      P.legR = [-0.3 * b, 0, -0.1];
      P.legL = [0.2 * b, 0, 0.1];
      P.y = b * 0.35;
      P.sq = 1 + b * 0.06;
      P.tail = [0.3, Math.sin(time * 8) * 0.6, 0];
      break;
    }
    case 'trophee':
      // Figé en statue : bien campé, le poing droit au ciel
      P.armR = [-3.0, 0, -0.18];
      P.armL = [-0.55, 0, 0.5];
      P.elbR = 0.1;
      P.elbL = 1.5;
      P.legR = [-0.32, 0, -0.16];
      P.legL = [0.22, 0, 0.16];
      P.twist = -0.12;
      P.head = [-0.14, 0, 0];
      break;
    case 'brandit': {
      // Le trophée à bout de bras, il sautille
      const b = Math.abs(Math.sin(time * 5));
      P.armR = [-2.75, 0, 0.12];
      P.armL = [-2.75, 0, -0.12];
      P.elbR = P.elbL = 0.25;
      P.legR = [-0.35 * b, 0, -0.14];
      P.legL = [0.25 * b, 0, 0.14];
      P.y = b * 0.16;
      P.sq = 1 + b * 0.04;
      P.head = [-0.22, 0, Math.sin(time * 2.5) * 0.08];
      P.tail = [0.3, Math.sin(time * 9) * 0.6, 0];
      break;
    }
    // ---- Les poses des cinématiques (js/cine)
    case 'tombe': {
      // Il tombe sur le dos, sans force : bras et jambes traînent au-dessus de lui
      const w = Math.sin(time * 1.7);
      P.armR = [-1.75 + w * 0.12, 0, -0.75];
      P.armL = [-1.45 - w * 0.15, 0, 0.85];
      P.elbR = P.elbL = 0.45;
      P.legR = [-0.95 + w * 0.12, 0, -0.18];
      P.legL = [-0.55 - w * 0.12, 0, 0.2];
      P.kneeR = 0.9;
      P.kneeL = 0.5;
      P.head = [-0.4, w * 0.12, 0.08];
      P.lean = -0.2;
      P.eyes = 0.25;
      P.tail = [0.3, w * 0.5, 0];
      break;
    }
    case 'gisant':
      P.armR = [-0.5, 0, -1.15];
      P.armL = [-1.2, 0, 0.95];
      P.legR = [-0.35, 0, -0.35];
      P.legL = [0.02, 0, 0.3];
      P.kneeR = 0.9;
      P.kneeL = 0.15;
      P.head = [0.1, 0.55, 0.1];
      P.eyes = 0.05;
      break;
    case 'genoux': {
      // À genoux. f.k : 0 la tête basse, 1 il tend la main vers sa dernière vie ; f.mou : il s'effondre
      const k = f.k || 0;
      const m = f.mou || 0;
      const b = Math.sin(time * 2.1) * 0.03 * (1 - m);
      P.legR = [0.62 - 0.32 * m, 0, -0.16];
      P.legL = [0.62 - 0.32 * m, 0, 0.16];
      P.kneeR = P.kneeL = 1.75 + 0.6 * m;
      P.y = -0.17 - 0.06 * m;
      P.lean = 0.42 - 0.42 * k + 0.22 * m + b;
      P.head = [0.5 - 0.95 * k + 0.12 * m + b, 0, 0.08 * m];
      P.armR = [0.05 - 1.75 * k, 0, -0.12 - 0.1 * k];
      P.armL = [0.1, 0, 0.14];
      P.elbR = 0.25;
      P.elbL = 0.2;
      P.eyes = 0.3 + 0.7 * k;
      P.tail = [-0.5, 0, 0];
      break;
    }
    case 'arme': {
      // Le poing chargé loin derrière. f.k : 0 à 1, il se détend
      const k = f.k || 0;
      P.armR = [0.95 - 2.55 * k, 0, -0.5 + 0.6 * k];
      P.armL = [-1.5 + 2.1 * k, 0, 0.15 + 0.3 * k];
      P.elbR = 1.9 * (1 - k);
      P.elbL = 0.9;
      P.twist = -0.75 + 1.35 * k;
      P.lean = 0.12 + 0.3 * k;
      P.legR = [0.75 - 0.2 * k, 0, -0.1];
      P.legL = [-0.95 + 0.3 * k, 0, 0.1];
      P.kneeR = 0.7;
      P.kneeL = 0.9;
      P.head = [0.1, 0, 0];
      break;
    }
    case 'souffle': {
      // Debout, vidé : les épaules montent et descendent
      const b = Math.sin(time * 4.4);
      const k = f.k || 0; // il lève les yeux
      stance(P, time);
      P.lean = 0.3 - 0.36 * k + b * 0.04 * (1 - k);
      P.head = [0.3 - 0.75 * k, 0, 0];
      P.armR = [0.02 - 0.1 * k, 0, -0.16];
      P.armL = [0.02 - 0.1 * k, 0, 0.16];
      P.elbR = P.elbL = 0.3;
      P.sq = 1 + b * 0.014;
      break;
    }
    case 'saisit': {
      // En l'air, le bras tendu vers le trophée
      P.armR = [-3.05, 0, -0.1];
      P.armL = [0.35, 0, 0.6];
      P.elbR = 0.05;
      P.legR = [-1.15, 0, -0.1];
      P.legL = [0.45, 0, 0.1];
      P.kneeR = 1.6;
      P.kneeL = 0.5;
      P.lean = -0.12;
      P.twist = -0.3;
      P.head = [-0.5, 0, 0];
      P.tail = [0.4, 0.3, 0];
      break;
    }
    case 'danse': {
      // Toujours sur la musique : f.temps compte les temps. f.pas choisit la danse.
      const n = f.temps || 0;
      const b = Math.abs(Math.cos(n * Math.PI));
      const d = Math.sin(n * Math.PI);
      const q = f.pas % 4;
      P.y = 0.02 + b * (q === 3 ? 0.42 : 0.14);
      P.sq = 0.93 + b * 0.11;
      P.tail = [0.3, d * 0.8, 0];
      if (q === 0) {
        // Les bras au ciel, de droite à gauche
        P.armR = [-2.9, 0, -0.3 + d * 0.4];
        P.armL = [-2.9, 0, 0.3 + d * 0.4];
        P.bend = d * 0.16;
        P.head = [-0.12, 0, d * 0.16];
        P.legR = [-0.35 * Math.max(0, d), 0, -0.12];
        P.legL = [-0.35 * Math.max(0, -d), 0, 0.12];
      } else if (q === 1) {
        // Les poings qui pompent l'un après l'autre
        P.armR = [-1.6 - 1.4 * Math.max(0, d), 0, -0.3];
        P.armL = [-1.6 - 1.4 * Math.max(0, -d), 0, 0.3];
        P.elbR = P.elbL = 1.3;
        P.twist = d * 0.35;
        P.legR = [-0.7 * Math.max(0, d), 0, -0.1];
        P.legL = [-0.7 * Math.max(0, -d), 0, 0.1];
        P.kneeR = 1.2 * Math.max(0, d);
        P.kneeL = 1.2 * Math.max(0, -d);
        P.head = [0.05 + 0.12 * b, 0, 0];
      } else if (q === 2) {
        // Il tourne sur lui-même, un tour toutes les deux mesures
        const w = (n % 8) / 8;
        P.spinY = w > 0.5 ? (w - 0.5) * 4 * Math.PI : 0;
        P.armR = [-1.55, 0, -1.1 + d * 0.3];
        P.armL = [-1.55, 0, 1.1 + d * 0.3];
        P.bend = d * 0.2;
        P.legR = [0.3 * d, 0, -0.2];
        P.legL = [-0.3 * d, 0, 0.2];
      } else {
        // Il saute, le poing droit au ciel
        P.armR = [-3, 0, -0.2];
        P.armL = [-0.5, 0, 0.7];
        P.legR = [-0.7 * b, 0, -0.15];
        P.legL = [0.4 * b, 0, 0.15];
        P.kneeR = 1.2 * b;
        P.kneeL = 0.9 * b;
        P.head = [-0.25, 0, 0];
      }
      break;
    }
    case 'wave': {
      stance(P, time);
      P.armR = [-2.8, 0, -0.55 + Math.sin(time * 9) * 0.35];
      break;
    }
    case 'clap': {
      stance(P, time);
      const c = Math.sin(time * 14) * 0.25;
      P.armR = [-1.3, 0, 0.45 + c];
      P.armL = [-1.3, 0, -0.45 - c];
      break;
    }
    case 'throw': {
      // L'objet est déjà parti : le bras finit son geste dans la direction du lancer
      if (f.grounded) stance(P, time);
      else air(P, { ...f, djT: 99 }, time);
      const k = easeOut(clamp01(f.t / 12));
      const d = f.throwDir;
      if (d === 'u') {
        P.armR = [-3.1 + 1.6 * k, 0, -0.15];
        P.lean = -0.2 * (1 - k);
        P.head = [-0.3 * (1 - k), 0, 0];
      } else if (d === 'd') {
        if (f.grounded) {
          P.sq = 0.85 + 0.15 * k;
          P.y = -0.05 * (1 - k);
          P.lean = 0.45 * (1 - k);
          P.armR = [-0.35 - 0.6 * k, 0, -0.1];
        } else {
          P.armR = [-0.2 - 0.8 * k, 0, -0.2];
          P.lean = 0.3 * (1 - k);
        }
      } else {
        P.armR = [-1.75 + 0.7 * k, 0, 0.15 - 0.4 * k];
        P.armL = [0.5 * (1 - k) - 0.6 * k, 0, 0.3];
        P.twist = -0.55 * (1 - k);
        P.lean = 0.06 + 0.3 * (1 - k);
      }
      break;
    }
    case 'nargue': {
      if (f.nargue) aura(P, f.t / 60);
      else sixSept(P, f.t / 60);
      break;
    }
    case 'pickup': {
      stance(P, time);
      const k = Math.sin(clamp01(f.t / 6) * Math.PI);
      P.sq = 1 - 0.2 * k;
      P.y = -0.08 * k;
      P.lean = 0.06 + 0.5 * k;
      P.armR = [-0.9 + 0.5 * k, 0, -0.1];
      break;
    }
    case 'dizzy': {
      // Étourdi : il titube, la tête qui tourne
      stance(P, time);
      const w = Math.sin(time * 5.5);
      P.lean = 0.1 + w * 0.12;
      P.bend = w * 0.18;
      P.head = [0.2, Math.sin(time * 7) * 0.35, w * 0.2];
      P.armR = [-0.35, 0, -0.5 + w * 0.2];
      P.armL = [-0.35, 0, 0.5 + w * 0.2];
      P.eyes = 0.35;
      P.y = -0.02;
      P.sq = 0.97;
      break;
    }
    default:
      garde(P, time, R);
  }
  // Objet en main : le bras droit le tient devant soi (l'arme pointée vers l'avant),
  // ou le parapluie ouvert au-dessus de la tête pendant qu'on plane
  const it = f.item;
  if (it) {
    if (f.gliding) {
      const w = Math.sin(time * 6) * 0.15;
      P.armR = [-3.0, 0, -0.15];
      P.armL = [-0.6, 0, 0.5];
      P.legR = [0.2 + w, 0, -0.1];
      P.legL = [-0.1 - w, 0, 0.1];
      P.flip = 0;
      P.grip = 0;
    } else if (HOLD.has(f.state)) {
      const run = f.state === 'run' ? Math.sin(f.runPhase || 0) * 0.12 : 0;
      P.elbR = Math.min(P.elbR, 1.25);
      if (isWeapon(it)) {
        P.armR = [-0.85 + run, 0, -0.3];
        P.grip = -1.1;
      } else P.armR = [-1.3 + run, 0, -0.35];
    }
  }
  // Regard : décidé en attaque, inquiet quand il encaisse, ravi quand il gagne
  P.brow = { attack: 0.75, throw: 0.6, cast: 0.9, roar: 1, run: 0.6, hitstun: -0.5, knock: -0.4, dizzy: -0.5, ledge: -0.35, win: 0.35, brandit: 0.2, tombe: -0.6, gisant: -0.5, genoux: -0.9, arme: 1, souffle: 0.1, saisit: 0.5, danse: 0.05 }[f.state] ?? (R.def.parure ? 0.12 : 0.72);
  if (P.mine) P.brow = P.mine[0] * 0.8 - P.mine[1] * 0.8;
  if (R.def.mechant) P.brow = Math.max(P.brow, R.def.mechant);
  // clignement des yeux
  const bt = (time + R.blink) % 3.7;
  if (bt < 0.12) P.eyes = Math.min(P.eyes, 0.1);
  applyPose(R, P);
  // Sabre d'un perso : rangé quand sa main tient déjà un objet
  if (R.epee) {
    R.epee.visible = !(R.epeeD && f.item);
    if (!R.epeeD) R.epee.rotation.x = P.grip;
  }
  if (R.J) poseSculpt(R, P, f, time);
  if (R.mimique) R.mimique(R.expr);
}

// Membres allongés pendant la frappe : surtout en longueur, un peu en épaisseur (le poing grossit aussi)
const MEMBRES = ['armR', 'armL', 'legR', 'legL', 'head'];
function etire(R, L) {
  for (const n of MEMBRES) {
    const v = 1 + ((L && L.m[n]) || 1) * (L ? L.k : 0) - (L ? L.k : 0);
    if (n === 'head') R.head.scale.setScalar(v);
    else R[n].scale.set(1 + (v - 1) * 0.45, v, 1 + (v - 1) * 0.45);
  }
  for (const [n, o] of [['trunk', R.trunk && R.trunk[0]], ['tail', R.tail]]) if (o) o.scale.setScalar(1 + (((L && L.m[n]) || 1) - 1) * (L ? L.k : 0));
}

// Le coup porte : de combien l'attaquant doit glisser pour que son membre se pose sur la victime.
// Ra, Rt : les deux modèles déjà posés ; w : largeur de la victime. Rend [x, y] à l'écran, plafonné.
const PA = new THREE.Vector3(), PB = new THREE.Vector3(), PC = new THREE.Vector3(), PD = new THREE.Vector3();
const ARMES = { bat: 0.9, pan: 0.75, baguette: 1, fish: 0.65, umbrella: 0.92 }; // longueur au-delà de la main
export function versLaCible(Ra, f, Rt, w) {
  const A = f.move && ANIMS[f.move.anim];
  if (!A || !Ra.J) return [0, 0];
  Ra.root.updateMatrixWorld(true);
  Rt.root.updateMatrixWorld(true);
  PC.setFromMatrixPosition(Rt.hips.matrixWorld);
  PD.setFromMatrixPosition(Rt.head.matrixWorld);
  const s = Ra.def.s;
  const M = f.move.weapon ? ['arme'] : Ra.tongue && f.move.anim === 'tongue' ? ['tongue'] : Object.keys(A.long || {});
  let best = 9, ox = 0, oy = 0;
  for (const n of M) {
    const o = { armR: [Ra.armR, Ra.J.handR], armL: [Ra.armL, Ra.J.handL], legR: [Ra.legR, Ra.J.footR], legL: [Ra.legL, Ra.J.footL], head: [Ra.upper, Ra.head], trunk: Ra.trunk && [Ra.trunk[0], Ra.trunk[2], 0, -0.2, 0], tail: [Ra.tail, Ra.J.tail3 || Ra.tail, 0, 0.2, 0], tongue: Ra.tongue && [Ra.tongue.stem, Ra.tongue.tip], arme: [Ra.J.handR, Ra.grip, 0, -ARMES[f.move.weapon] / s] }[n];
    if (!o || !o[0] || !o[1]) continue;
    PA.setFromMatrixPosition(o[0].matrixWorld);
    PB.set(o[2] || 0, o[3] || 0, o[4] || 0).applyMatrix4(o[1].matrixWorld);
    for (let i = 2; i <= 5; i++) for (let j = -1; j <= 5; j++) {
      const x = PC.x + (PD.x - PC.x) * j / 4 - (PA.x + (PB.x - PA.x) * i / 5);
      const y = PC.y + (PD.y - PC.y) * j / 4 - (PA.y + (PB.y - PA.y) * i / 5);
      const d = Math.hypot(x, y);
      if (d < best) { best = d; ox = x; oy = y; }
    }
  }
  const m = best - w * 0.36 - 0.07 * s; // épaisseur du corps touché et du poing
  if (best > 8 || m <= 0) return [0, 0];
  const k = Math.min(m, 0.5) / best;
  return [ox * k, Math.max(f.move.air ? -9 : -0.04, Math.min(oy * k, f.move.air ? 9 : 0.18))];
}

// La langue s'arrête sur sa cible au lieu de la traverser
export function langueSur(Ra, Rt) {
  const T = Ra.tongue;
  if (!T || !T.g.visible) return;
  Ra.root.updateMatrixWorld(true);
  PA.setFromMatrixPosition(T.stem.matrixWorld);
  PB.setFromMatrixPosition(T.tip.matrixWorld);
  PC.setFromMatrixPosition(Rt.upper.matrixWorld);
  const k = Math.min(1, Math.max(0.15, (PC.x - PA.x) / (PB.x - PA.x || 1)));
  T.stem.scale.z *= k;
  T.tip.position.z *= k;
}

function applyPose(R, P) {
  R.armR.rotation.set(P.armR[0], P.armR[1], P.armR[2] - 0.12);
  R.armL.rotation.set(P.armL[0], P.armL[1], P.armL[2] + 0.12);
  R.legR.rotation.set(P.legR[0], P.legR[1], P.legR[2]);
  R.legL.rotation.set(P.legL[0], P.legL[1], P.legL[2]);
  R.grip.rotation.x = P.grip;
  R.upper.rotation.set(P.lean, P.twist, P.bend);
  R.head.rotation.set(P.head[0], P.head[1], P.head[2]);
  R.body.position.set(P.x, -R.cy + P.y, P.z);
  etire(R, P.long);
  const sx = 1 / Math.sqrt(P.sq);
  R.body.scale.set(sx, P.sq, sx);
  R.center.rotation.set(P.flip, P.spinY, 0);
  R.center.position.y = R.cy + P.h;
  if (R.tail) {
    const b = R.tail.userData.base;
    R.tail.rotation.set(b[0] + P.tail[0], b[1] + P.tail[1], b[2] + P.tail[2]);
  }
  if (R.tongue) {
    const L = P.tongue * R.tongue.len;
    R.tongue.g.visible = L > 0.05;
    R.tongue.stem.scale.z = Math.max(0.01, L);
    R.tongue.tip.position.z = L;
  }
  if (R.trunk) for (let i = 0; i < 3; i++) R.trunk[i].rotation.x = R.trunk[i].userData.base + P.trunk[i];
  // Paupières : fermeture (clignement, douleur) et expression (sourcils froncés ou levés)
  if (!R.J) for (const e of R.eyes) e.scale.y = P.eyes;
  const shut = 1 - P.eyes;
  for (const l of R.lids) l.rotation.set(-0.92 + shut * 1.75 + Math.max(0, P.brow) * 0.68, 0, l.userData.s * P.brow * 0.62, 'ZXY');
  // Arcades : elles plongent vers le nez dans la colère, remontent dans la peur
  if (R.arcades) for (const { g, s, r, pente } of R.arcades) {
    const b = P.brow;
    g.position.y = r * (0.98 - Math.max(0, b) * 0.3 + Math.max(0, -b) * 0.3);
    g.rotation.z = s * b * pente;
  }
}
