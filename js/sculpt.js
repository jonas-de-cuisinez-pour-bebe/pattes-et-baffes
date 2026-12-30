// Corps sculptés dans Blender : une seule peau, posée sur les pivots du modèle (models.js) et sur des
// articulations en plus : coudes, poignets, genoux, chevilles, mâchoire, oreilles, bout de la queue, trompe.

import * as THREE from '../vendor/three.module.min.js';
import * as renard from './sculpt/renard.js';
import * as ours from './sculpt/ours.js';
import * as lapin from './sculpt/lapin.js';
import * as grenouille from './sculpt/grenouille.js';
import * as chat from './sculpt/chat.js';
import * as elephant from './sculpt/elephant.js';
import * as cochon from './sculpt/cochon.js';
import * as lion from './sculpt/lion.js';
import { carrure, remodele } from './badass.js';

const DATA = { renard, ours, lapin, grenouille, chat, elephant, cochon, lion };
const off = new URLSearchParams(globalThis.location?.search || '').get('sculpture') === '0';
export const hasSculpt = (id) => !off && id in DATA;
export const sculptInfo = (id) => DATA[id].INFO;

const GEOS = {};
function load(id) {
  if (GEOS[id]) return GEOS[id];
  const { INFO, DATA: b64 } = DATA[id];
  const s = atob(b64);
  const bytes = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) bytes[i] = s.charCodeAt(i);
  const T = { uint8: Uint8Array, int8: Int8Array, uint16: Uint16Array };
  const get = (k) => {
    const [at, n, type] = INFO.arrays[k];
    return new T[type](bytes.buffer, at, n);
  };
  const g = new THREE.BufferGeometry();
  const q = get('position');
  const pos = new Float32Array(q.length);
  for (let i = 0; i < q.length; i++) pos[i] = INFO.lo[i % 3] + (q[i] / 65535) * INFO.span[i % 3];
  const floats = (a) => Float32Array.from(a, (v) => v / 127);
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(floats(get('normal')), 3));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(get('skinIndex'), 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(get('skinWeight'), 4, true));
  g.setIndex(new THREE.BufferAttribute(get('index'), 1));
  g.morphTargetsRelative = true;
  g.morphAttributes.position = INFO.morphs.map((k) => {
    const out = new Float32Array(q.length);
    const v = get(`m_${k}`);
    get(`mi_${k}`).forEach((at, i) => { for (let c = 0; c < 3; c++) out[at * 3 + c] = (v[i * 3 + c] / 127) * INFO.morphScale; });
    return new THREE.BufferAttribute(out, 3);
  });
  return (GEOS[id] = { g, INFO, robe: get('robe'), acc: get('acc') });
}

const step = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// Couleurs peintes d'avance sur les points, ombres comprises : rien à calculer pendant le jeu
function paint(id, pal) {
  const { g, robe, acc } = load(id);
  const [main, light, dark, accent] = ['main', 'light', 'dark', 'accent'].map((k) => new THREE.Color(pal[k] || pal.dark));
  const f = new Float32Array(acc.length * 3);
  const c = new THREE.Color();
  for (let i = 0; i < acc.length; i++) {
    c.copy(main).lerp(light, step(0.38, 0.62, robe[i * 4] / 255)).lerp(accent, step(0.38, 0.62, acc[i] / 255)).lerp(dark, step(0.38, 0.62, robe[i * 4 + 1] / 255));
    c.multiplyScalar(0.5 + 0.5 * (robe[i * 4 + 3] / 255)).toArray(f, i * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.index = g.index;
  Object.assign(geo.attributes, g.attributes);
  geo.setAttribute('color', new THREE.BufferAttribute(f, 3));
  geo.morphTargetsRelative = true;
  geo.morphAttributes.position = g.morphAttributes.position;
  return geo;
}

const grp = (parent, p, r = [0, 0, 0]) => {
  const g = new THREE.Group();
  g.position.set(...p);
  g.rotation.set(...r);
  parent.add(g);
  return g;
};

// Pose la peau sur le modèle R. Les pivots R.* sont ceux que l'animation connaît déjà.
export function addSculpt(R, pal, skinM, hips) {
  const { INFO } = load(R.def.id);
  const { pose, at, hy, ka, kl } = INFO;
  const J = (R.J = {});
  R.info = INFO;
  R.head.position.y = hy - hips - 0.5;
  for (const [k, s] of [['L', 1], ['R', -1]]) {
    const arm = R[`arm${k}`];
    arm.position.set(s * at.sh[0], at.sh[1] - hips - 0.5, at.sh[2]);
    arm.rotation.set(0, 0, s * pose.arm);
    J[`fore${k}`] = grp(arm, [0, -0.165 * ka, 0]);
    J[`hand${k}`] = grp(J[`fore${k}`], [0, -0.155 * ka, 0.004]);
    const leg = R[`leg${k}`];
    leg.position.set(s * at.hip[0], at.hip[1] - hips, at.hip[2]);
    leg.rotation.set(0, 0, s * pose.leg);
    J[`shin${k}`] = grp(leg, [0, -0.19 * kl, 0.02]);
    J[`foot${k}`] = grp(J[`shin${k}`], [0, -0.18 * kl, -0.032]);
    if (at.ear) J[`ear${k}`] = grp(R.head, [s * at.ear[0], at.ear[1], at.ear[2]], [pose.earX, s * pose.earY, -s * pose.ear]);
  }
  // La main droite tient les objets
  J.handR.add(R.grip);
  R.grip.position.set(0, -0.07, 0.03);
  J.jaw = grp(R.head, [0, at.jaw[0], at.jaw[1]]);
  if (at.tail) {
    R.tail = grp(R.hips, [at.tail[0], at.tail[1] - hips, at.tail[2]], [pose.tail, 0, 0]);
    R.tail.userData.base = [pose.tail, 0, 0];
    if (at.tl) {
      J.tail2 = grp(R.tail, [0, at.tl[0], 0]);
      J.tail3 = grp(J.tail2, [0, at.tl[1], 0]);
    }
  }
  if (INFO.bones.includes('trunk1')) {
    const base = [-0.35, -0.25, -0.45];
    const t0 = grp(R.head, [0, -0.06, 0.29], [base[0], 0, 0]);
    const t1 = grp(t0, [0, -0.27, 0], [base[1], 0, 0]);
    const t2 = grp(t1, [0, -0.24, 0], [base[2], 0, 0]);
    R.trunk = [t0, t1, t2];
    R.trunk.forEach((t, i) => { t.userData.base = base[i]; });
  }

  R.root.updateMatrixWorld(true);
  const bone = (n) => ({ hips: R.hips, upper: R.upper, head: R.head, tail1: R.tail }[n] || (n.startsWith('trunk') ? R.trunk[n[5] - 1] : R[n] || J[n]));
  const os = INFO.bones.map(bone);
  const C = carrure(R, at, os);
  const L = load(R.def.id);
  if (!L.fait) { remodele(L.g, R.def.id, INFO.bones, C); L.fait = true; }
  const skeleton = new THREE.Skeleton(os);
  const skin = new THREE.SkinnedMesh(paint(R.def.id, pal), skinM);
  skin.frustumCulled = false;
  skin.castShadow = true;
  R.scaleG.add(skin);
  skin.bind(skeleton, R.scaleG.matrixWorld);
  R.morphs = skin.morphTargetInfluences;
  R.peau = skin;
  R.acc = L.acc;
  skin.receiveShadow = true;
  R.skeleton = skeleton;
  // Volume de la tête, pour cadrer le portrait (jamais dessiné)
  const [lo, hi] = at.box;
  const w = Math.min(0.72, hi[0] - lo[0]);
  const box = new THREE.Mesh(new THREE.BoxGeometry(w, hi[1] - lo[1] + 0.1, hi[2] - lo[2]), skinM);
  box.position.set(0, (hi[1] + lo[1]) / 2 - 0.03, 0);
  box.visible = false;
  R.head.add(box);
  return J;
}

// Où est la peau du visage, vue de face, au point (x, y) du repère de la tête
export function devant(R, x, y) {
  const p = load(R.def.id).g.attributes.position;
  const y0 = R.hips.position.y + 0.5 + R.head.position.y + y;
  let z = 0;
  for (let i = 0; i < p.count; i++) if (Math.abs(p.getX(i) - x) < 0.016 && Math.abs(p.getY(i) - y0) < 0.016) z = Math.max(z, p.getZ(i));
  return z;
}

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const PLANTED = new Set(['idle', 'crouch', 'jumpsquat', 'land', 'attack', 'wave', 'clap', 'dizzy', 'pickup', 'throw', 'respawn', 'cast', 'roar', 'souffle', 'nargue']);

// Articulations et visage, déduits de la pose générale P (models.js) et de l'état f
export function poseSculpt(R, P, f, time) {
  const J = R.J;
  const { pose, kl } = R.info;
  const st = f.state;
  const inAir = st === 'air' || (st === 'attack' && f.move?.air) || (st === 'throw' && !f.grounded) || (f.item && f.gliding);
  const planted = (PLANTED.has(st) || !!P.sol) && !inAir;
  for (const k of ['R', 'L']) {
    // Bras : le coude plie, l'épaule compense, la main garde la direction voulue
    // Bras levé : on l'écarte et on le tend, sinon la main traverse la tête
    const arm = R[`arm${k}`];
    const s = k === 'L' ? 1 : -1;
    const up = clamp((Math.abs(arm.rotation.x) - 1.5) / 0.7, 0, 1) * (1 - P.brut); // brut : les angles de la pose, tels quels
    arm.rotation.z = s * Math.max(s * arm.rotation.z, 0.62 * up);
    const b = P[`elb${k}`] * (1 - 0.75 * up);
    arm.rotation.x += b * 0.5 * (1 - P.brut);
    J[`fore${k}`].rotation.x = -b;
    // Poing dans l'axe de l'avant-bras, sauf s'il tient quelque chose
    J[`hand${k}`].rotation.x = b * (f.item || (R.epee && k === (R.epeeD ? 'R' : 'L')) ? 0.5 : 0.08);
    // Jambes : au sol, le genou plie juste ce qu'il faut pour que le pied reste posé
    const leg = R[`leg${k}`];
    const r = leg.rotation.x;
    let kn = P[`knee${k}`];
    const kick = Math.abs(r) > 0.85 && st === 'attack';
    if (planted && !kick) kn = 2 * Math.acos(clamp((1 - (0.03 - P.y) / (0.37 * kl)) / (Math.cos(r) * Math.cos(leg.rotation.z)), 0.25, 1));
    if (P.sol) kn = Math.max(kn, P[`knee${k}`]); // une danse peut lever le genou
    leg.rotation.x = r - kn * 0.5;
    J[`shin${k}`].rotation.x = kn;
    J[`foot${k}`].rotation.z = planted && !kick ? -leg.rotation.z : 0; // semelle à plat malgré les jambes écartées
    J[`foot${k}`].rotation.x = planted && !kick ? -(r + kn * 0.5) : -kn * 0.5 + (inAir || kick ? 0.45 : 0);
  }
  if (planted) R.body.position.y -= 0.03;
  // La tête regarde l'adversaire malgré le buste penché ou tourné
  R.head.rotation.x -= P.lean * 0.5;
  R.head.rotation.y -= P.twist * 0.55;
  // Queue : chaque partie suit la précédente avec un peu de retard
  if (J.tail2) {
    const sway = st === 'win' ? 8 : 2.1;
    J.tail2.rotation.set(0.42 + P.tail[0] * 0.5 + Math.sin(time * sway - 0.9) * 0.12, P.tail[1] * 0.5, Math.sin(time * sway * 0.8 - 0.9) * 0.2);
    J.tail3.rotation.set(0.4 + P.tail[0] * 0.4 + Math.sin(time * sway - 1.8) * 0.16, P.tail[1] * 0.4, Math.sin(time * sway * 0.8 - 1.8) * 0.28);
  }

  // Visage : colère, souci, joie, bouche
  let [fache, souci, joie, jaw] = {
    run: [0.85, 0, 0, 0.08], hitstun: [0, 1, 0, 0.42], knock: [0, 1, 0, 0.3], dizzy: [0, 0.8, 0, 0.2], ledge: [0, 0.9, 0, 0.16],
    win: [0.55, 0, 0.8, 0.4], wave: [0, 0, 1, 0.24], clap: [0, 0, 0.8, 0.1], throw: [0.8, 0, 0, 0.2], cast: [1, 0, 0, 0.12], roar: [1, 0, 0, 0.46], climb: [0.6, 0, 0, 0.05],
    tombe: [0, 1, 0, 0.22], gisant: [0, 0.8, 0, 0.08], genoux: [0, 1, 0, 0.12], arme: [1, 0, 0, 0.4], souffle: [0.1, 0.2, 0.2, 0.14], saisit: [0.4, 0, 0.7, 0.4], danse: [0, 0, 1, 0.34],
  }[st] || [0.8, 0, 0.3, 0];
  if (P.mine) [fache, souci, joie, jaw] = P.mine;
  if (st === 'attack' && f.move) {
    fache = 1;
    joie = 0;
    jaw = f.mf >= f.move.first - 1 && f.mf <= f.move.last + 4 ? 0.36 : 0.05;
  }
  if (R.def.mechant) {
    fache = Math.max(fache, R.def.mechant * (1 - souci));
    joie = 0;
  }
  const X = R.expr || (R.expr = [fache, souci, joie, jaw]);
  [fache, souci, joie, jaw].forEach((v, i) => { X[i] += (v - X[i]) * 0.3; });
  for (let i = 0; i < 3; i++) R.morphs[i] = X[i];
  // La langue de la grenouille sort bouche ouverte
  J.jaw.rotation.x = Math.max(X[3], Math.min(1, P.tongue * 3) * 0.4);
  // Oreilles : couchées dans l'effort ou la peur, avec un petit frémissement de temps en temps
  if (!J.earL) return;
  const back = X[0] * 0.3 + X[1] * 0.75;
  const tw = (time + R.blink) % 5.3;
  for (const [k, s] of [['L', 1], ['R', -1]]) {
    const q = s > 0 && tw < 0.3 ? Math.sin((tw / 0.3) * Math.PI * 2) * 0.16 : 0;
    // Éléphant : de grands pavillons qui battent comme un éventail
    if (pose.earY) J[`ear${k}`].rotation.set(0, s * (pose.earY + back * 0.7 + Math.sin(time * 1.9) * 0.13 - X[2] * 0.25), 0);
    else J[`ear${k}`].rotation.set(pose.earX - back, 0, -s * (pose.ear + back * 0.45) + q);
  }
}
