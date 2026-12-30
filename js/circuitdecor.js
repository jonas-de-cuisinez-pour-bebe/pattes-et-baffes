// Décor du circuit de Maxence, d'après son dessin : la route posée sur la pelouse, le pont troué sur ses pilotis bleus, le grand virage
// derrière, la pompe « 30 | 18 » et son tuyau, le tableau R / V, les deux rangs d'animaux en maillot rouge ou vert.
// Tout ce qui est fixe tient en un maillage. Les pièces (voiture, pompe, tableau, tribune) servent aussi à la bibliothèque.
import * as THREE from '../vendor/three.module.min.js';
import { objet, sapin } from './beau/formes.js';
import { peinture } from './beau/matieres.js';
import { FURS, fanGeo, merge, paintMat } from './details.js';
import { ANNONCE, DEPART, GLOU } from './circuit.js';

const REDUCED = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const rng = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const { sin, cos, PI, abs } = Math;
const BOX = new THREE.BoxGeometry(1, 1, 1);
const BALL = new THREE.SphereGeometry(1, 16, 12);
const PETIT = new THREE.SphereGeometry(1, 8, 6);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 14);
const PNEU = new THREE.CylinderGeometry(1, 1, 1, 22);
export const ROUGE = '#e0262b';
export const VERT = '#5fbf2a';
const BLEU = '#2f9fd0';
const BITUME = '#565c6b';

function ombre(m) {
  m.castShadow = m.receiveShadow = true;
  return m;
}

// ---------------------------------------------------------------- La Formule 1, le nez vers +x, posée sur y = 0
export const makeF1 = objet(makeF10);
function makeF10(couleur = ROUGE, casque = '#ffffff', numero = 1) {
  const g = new THREE.Group();
  const NOIR = '#1d1f27';
  const GRIS = '#3a3e4a';
  const BLANC = '#f6f7fa';
  // Le nez : un fuseau aplati
  const nez = new THREE.CylinderGeometry(0.13, 0.36, 1.75, 16);
  const p = [
    [BOX, NOIR, [-0.15, 0.17, 0], [3.1, 0.08, 1.25]],
    [nez, couleur, [1.2, 0.42, 0], [0.75, 1, 1], [0, 0, -PI / 2 - 0.1]],
    [BALL, couleur, [2.05, 0.35, 0], [0.16, 0.1, 0.14]],
    // La coque, les pontons, le capot moteur
    [BALL, couleur, [-0.15, 0.45, 0], [1.35, 0.34, 0.42]],
    [BALL, couleur, [-0.45, 0.4, 0.42], [0.95, 0.26, 0.3]],
    [BALL, couleur, [-0.45, 0.4, -0.42], [0.95, 0.26, 0.3]],
    [BALL, couleur, [-0.85, 0.66, 0], [0.85, 0.32, 0.2]],
    [BOX, couleur, [-1.15, 0.86, 0], [0.75, 0.3, 0.05]],
    [CYL, NOIR, [-0.42, 0.95, 0], [0.13, 0.12, 0.13], [0, 0, PI / 2]],
    // Prises d'air
    [BALL, NOIR, [0.32, 0.42, 0.44], [0.12, 0.17, 0.2]],
    [BALL, NOIR, [0.32, 0.42, -0.44], [0.12, 0.17, 0.2]],
    // L'habitacle, le pilote et l'arceau
    [BALL, NOIR, [0.18, 0.68, 0], [0.48, 0.14, 0.27]],
    [BALL, casque, [0.1, 0.84, 0], [0.21, 0.21, 0.2]],
    [BALL, NOIR, [0.18, 0.86, 0], [0.16, 0.085, 0.17]],
    [new THREE.TorusGeometry(0.33, 0.035, 8, 20, PI), GRIS, [0.18, 0.88, 0], [1.25, 1, 1], [PI / 2, 0, -PI / 2, 'YXZ']],
    [CYL, GRIS, [0.6, 0.8, 0], [0.03, 0.24, 0.03], [0, 0, 0.5]],
    // Aileron avant
    [BOX, couleur, [2.0, 0.2, 0], [0.42, 0.06, 1.85]],
    [BOX, BLANC, [1.86, 0.29, 0], [0.22, 0.05, 1.8], [0, 0, 0.25]],
    [BOX, couleur, [1.98, 0.29, 0.93], [0.55, 0.26, 0.05]],
    [BOX, couleur, [1.98, 0.29, -0.93], [0.55, 0.26, 0.05]],
    // Aileron arrière
    [BOX, couleur, [-1.98, 1.0, 0], [0.42, 0.07, 1.4], [0, 0, 0.16]],
    [BOX, BLANC, [-1.9, 0.83, 0], [0.3, 0.05, 1.36], [0, 0, 0.1]],
    [BOX, couleur, [-1.95, 0.8, 0.71], [0.6, 0.6, 0.05]],
    [BOX, couleur, [-1.95, 0.8, -0.71], [0.6, 0.6, 0.05]],
    [BOX, GRIS, [-1.8, 0.6, 0], [0.1, 0.5, 0.1]],
    [CYL, '#9aa0ae', [-1.75, 0.46, 0], [0.08, 0.35, 0.08], [0, 0, PI / 2]],
    [PETIT, '#ff3b30', [-2.02, 0.42, 0], [0.05, 0.09, 0.09]],
  ];
  // Bandes blanches et rond du numéro sur les flancs
  for (const k of [-1, 1]) {
    p.push([BALL, BLANC, [-0.55, 0.45, k * 0.62], [0.24, 0.19, 0.12]]);
    if (numero === 1) p.push([BOX, NOIR, [-0.55, 0.45, k * 0.74], [0.06, 0.22, 0.02]]);
    else p.push([BOX, NOIR, [-0.6, 0.45, k * 0.74], [0.05, 0.2, 0.02], [0, 0, 0.35]], [BOX, NOIR, [-0.5, 0.45, k * 0.74], [0.05, 0.2, 0.02], [0, 0, -0.35]]);
  }
  for (const x of [1.3, -1.35]) for (const k of [-1, 1]) p.push([CYL, GRIS, [x, 0.4, k * 0.5], [0.035, 0.75, 0.035], [PI / 2, 0, 0]], [CYL, GRIS, [x + 0.16, 0.36, k * 0.48], [0.03, 0.75, 0.03], [PI / 2, 0, k * 0.3]]);
  g.add(ombre(new THREE.Mesh(merge(p), paintMat)));
  // Deux essieux qui tournent
  const essieux = [[1.3, 0.36, 0.3], [-1.35, 0.4, 0.4]].map(([x, r, l]) => {
    const q = [];
    for (const k of [-1, 1]) {
      q.push([PNEU, '#17181e', [0, 0, k * 0.8], [r, l, r], [PI / 2, 0, 0]]);
      q.push([PNEU, '#ffd23a', [0, 0, k * (0.8 + l / 2)], [r * 0.72, 0.02, r * 0.72], [PI / 2, 0, 0]]);
      q.push([PNEU, '#2a2d37', [0, 0, k * (0.81 + l / 2)], [r * 0.62, 0.02, r * 0.62], [PI / 2, 0, 0]]);
      for (let i = 0; i < 5; i++) q.push([BOX, '#c3c9d6', [cos((i * 2 * PI) / 5) * r * 0.28, sin((i * 2 * PI) / 5) * r * 0.28, k * (0.83 + l / 2)], [r * 0.52, 0.06, 0.02], [0, 0, (i * 2 * PI) / 5]]);
    }
    const m = ombre(new THREE.Mesh(merge(q), paintMat));
    m.position.set(x, r, 0);
    g.add(m);
    return { m, r };
  });
  return { g, roule(d) { for (const { m, r } of essieux) m.rotation.z = -d / r; } };
}

// ---------------------------------------------------------------- Écrans dessinés
function ecran(w, h, l, H, dessine) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(l, H), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  let vu = null;
  const met = (...a) => {
    const cle = a.join();
    if (cle === vu) return;
    vu = cle;
    dessine(c.getContext('2d'), ...a);
    tex.needsUpdate = true;
  };
  // La police du jeu arrive parfois après le décor : on redessine alors
  document.fonts?.ready.then(() => { const a = vu; vu = null; if (a !== null) met(...a.split(',')); });
  return { m, met };
}
const POLICE = '"Barlow Condensed", "Arial Narrow", Impact, sans-serif';

// Le tableau R / V : le nombre de passages de chaque couleur, un éclair entre les deux. Pied à y = 0
export const makeTableau = objet(makeTableau0);
function makeTableau0(pied = 6) {
  const g = new THREE.Group();
  const p = [
    [CYL, BLEU, [0, pied / 2, -0.15], [0.26, pied, 0.26]],
    [CYL, '#1f7fae', [0, 0.12, -0.15], [0.55, 0.24, 0.55]],
    [BOX, BLEU, [0, pied + 1.45, -0.1], [5.1, 3.2, 0.35]],
    [BOX, '#1b2030', [0, pied + 1.45, 0.06], [4.7, 2.8, 0.08]],
  ];
  for (const k of [-1, 0, 1]) p.push([BOX, '#1f7fae', [k * 1.7, pied + 3.2, 0.25], [0.08, 0.4, 0.5], [0.5, 0, 0]], [BOX, '#fff2b0', [k * 1.7, pied + 3.32, 0.5], [0.8, 0.14, 0.22]]);
  g.add(ombre(new THREE.Mesh(merge(p), paintMat)));
  const e = ecran(512, 300, 4.6, 2.7, (c, r, v) => {
    c.fillStyle = '#141826';
    c.fillRect(0, 0, 512, 300);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    for (const [x, l, n, k] of [[128, 'R', r, '#ff4b45'], [384, 'V', v, '#8bea4a']]) {
      c.fillStyle = k;
      c.font = `italic 900 96px ${POLICE}`;
      c.fillText(l, x, 66);
      c.fillStyle = '#ffffff';
      c.font = `italic 900 170px ${POLICE}`;
      c.fillText(String(n), x, 200);
    }
    c.fillStyle = '#ffd400';
    c.beginPath();
    for (const [x, y] of [[286, 10], [226, 165], [258, 165], [222, 292], [298, 128], [264, 128], [304, 10]]) c.lineTo(x, y);
    c.fill();
  });
  e.m.position.set(0, pied + 1.45, 0.11);
  e.met(0, 0);
  g.add(e.m);
  return { g, score: e.met };
}

// La pompe : deux montants bleus, l'afficheur, le tuyau et son pistolet au bout marron. Le pistolet se pose en (x, y)
export const makePompe = objet(makePompe0);
function makePompe0() {
  const g = new THREE.Group();
  const F = '#2b6fd0';
  const p = [
    [BOX, '#c9ced8', [0, 0.08, 0], [2.3, 0.16, 1.3]],
    [BOX, F, [-0.85, 1.4, 0], [0.18, 2.6, 0.3]],
    [BOX, F, [0.85, 1.4, 0], [0.18, 2.6, 0.3]],
    [BOX, '#f5f7fb', [0, 2.35, 0], [1.6, 0.85, 0.62]],
    [BOX, F, [0, 2.84, 0], [2.05, 0.18, 0.78]],
    [BOX, '#e7ebf2', [0, 0.9, 0], [1.5, 1.5, 0.5]],
    [BOX, F, [0, 0.9, 0.24], [1.2, 0.12, 0.06]],
    [BOX, F, [0, 1.62, 0.02], [1.6, 0.68, 0.62]],
    // La goutte et la flamme : on est prévenu
    [BALL, '#ff8a1f', [0, 0.52, 0.26], [0.22, 0.24, 0.05]],
    [new THREE.ConeGeometry(0.2, 0.42, 14), '#ff8a1f', [0, 0.8, 0.26], [1, 1, 0.25]],
    [BALL, '#ffe04a', [0, 0.47, 0.3], [0.12, 0.13, 0.04]],
  ];
  g.add(ombre(new THREE.Mesh(merge(p), paintMat)));
  const e = ecran(320, 136, 1.42, 0.6, (c, a, b) => {
    c.fillStyle = '#10203a';
    c.fillRect(0, 0, 320, 136);
    c.fillStyle = '#7fd4ff';
    c.fillRect(156, 10, 8, 116);
    c.font = `italic 900 112px ${POLICE}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(String(a), 80, 74);
    c.fillText(String(b), 240, 74);
  });
  e.m.position.set(0, 1.62, 0.34);
  e.met(30, 18);
  g.add(e.m);
  const N = 30;
  const tuyau = ombre(new THREE.InstancedMesh(new THREE.SphereGeometry(1, 9, 7), peinture({ color: '#2f86c4' }), N));
  tuyau.frustumCulled = false;
  g.add(tuyau);
  // Le pistolet pointe vers +y
  const pistolet = ombre(new THREE.Mesh(merge([
    [BOX, '#1f5fc0', [0, -0.05, 0], [0.24, 0.5, 0.2]],
    [BOX, '#1f5fc0', [0.17, -0.2, 0], [0.2, 0.12, 0.14], [0, 0, 0.5]],
    [new THREE.TorusGeometry(0.13, 0.03, 6, 14), '#1b2030', [0.2, -0.02, 0], 1],
    [CYL, '#8a5230', [0, 0.38, 0], [0.065, 0.5, 0.065]],
    [CYL, '#6d3f24', [0, 0.62, 0], [0.09, 0.06, 0.09]],
  ]), paintMat));
  g.add(pistolet);
  const M = new THREE.Matrix4();
  return {
    g, affiche: e.met,
    // Pistolet en (x, y, z) dans le repère de la pompe, tourné de a (0 : vers le haut)
    pose(x, y, z, a) {
      pistolet.position.set(x, y, z);
      pistolet.rotation.z = -a;
      const bx = x - sin(a) * 0.3;
      const by = y - cos(a) * 0.3;
      for (let i = 0; i < N; i++) {
        const u = i / (N - 1);
        const v = 1 - u;
        // Du flanc de la pompe, le tuyau pend puis remonte au pistolet
        const k = [v * v * v, 3 * v * v * u, 3 * v * u * u, u * u * u];
        M.makeScale(0.075, 0.075, 0.075).setPosition(
          k[0] * 0.95 + k[1] * 1.7 + k[2] * (bx - sin(a) * 1.1) + k[3] * bx,
          k[0] * 1.6 + k[1] * 0.2 + k[2] * Math.max(0.1, by - cos(a) * 1.1) + k[3] * by,
          k[0] * 0.1 + k[1] * 0.5 + k[2] * z + k[3] * z,
        );
        tuyau.setMatrixAt(i, M);
      }
      tuyau.instanceMatrix.needsUpdate = true;
    },
  };
}

// Deux rangs d'animaux, les mêmes que dans les gradins des autres niveaux, en maillot rouge ou vert ; un sur trois agite un drapeau. l : longueur, posés sur y = 0 ; bas : pied des poteaux
export const makeTribune = objet(makeTribune0);
function makeTribune0(l = 60, n = 44, rangs = 2, seed = 91, bas = null) {
  const g = new THREE.Group();
  const R = rng(seed);
  const p = [];
  const gens = [];
  for (let r = 0; r < rangs; r++) {
    const y = r * 1.75;
    const z = -r * 1.5;
    p.push([BOX, '#eef1f6', [0, y - 0.35, z], [l, 0.7, 1.5]], [BOX, ROUGE, [0, y - 0.02, z + 0.74], [l, 0.2, 0.1]], [BOX, '#c5ccd8', [0, y - 1.2, z - 0.4], [l, 1.1, 0.8]]);
    const b = bas ?? y - 3.9;
    for (let i = 0; i <= l / 6; i++) p.push([CYL, BLEU, [-l / 2 + 0.4 + (i * (l - 0.8)) / Math.floor(l / 6), (y - 0.5 + b) / 2, z], [0.16, y - 0.5 - b, 0.16]]);
    for (let i = 0; i < n; i++) gens.push({ x: ((i + 0.5) / n - 0.5) * (l - 1) + (R() - 0.5) * 0.4, y, z: z + (R() - 0.5) * 0.3, s: 1.15 + R() * 0.35, p: R() * 6.3, k: R() < 0.5 ? 0 : 1, a: (R() - 0.5) * 0.5 });
  }
  g.add(ombre(new THREE.Mesh(merge(p), paintMat)));
  const mat = peinture({ vertexColors: true });
  const C = new THREE.Color();
  const troupe = (geo, liste, couleur) => {
    const m = new THREE.InstancedMesh(geo, mat, liste.length);
    m.frustumCulled = false;
    liste.forEach((q, i) => m.setColorAt(i, C.set(couleur(q, i))));
    g.add(m);
    return { m, liste };
  };
  const maillot = merge([
    [BALL, '#ffffff', [0, 0.33, 0], [0.29, 0.26, 0.26]],
    [new THREE.TorusGeometry(0.19, 0.06, 8, 16), '#ffffff', [0, 0.56, 0.01], 1, [PI / 2, 0, 0]],
    [BOX, '#ffffff', [0.12, 0.42, 0.25], [0.1, 0.28, 0.04], [0, 0, 0.15]],
  ]);
  const drapeau = merge([[CYL, '#ffffff', [0.4, 1.05, 0.05], [0.025, 0.95, 0.025]], [BOX, '#ffffff', [0.7, 1.34, 0.05], [0.58, 0.36, 0.03]]]);
  const equipe = (q) => (q.k ? VERT : ROUGE);
  const troupes = [
    ...[0, 1, 2].map((e) => troupe(fanGeo(e), gens.filter((_, i) => i % 3 === e), (_, i) => FURS[(i * 5 + e * 3) % FURS.length])),
    troupe(maillot, gens, equipe),
    troupe(drapeau, gens.filter((_, i) => i % 3 === (i % 2)), equipe),
  ];
  const o = new THREE.Object3D();
  const joie = [0, 0];
  return {
    g,
    fete(k) { joie[k] = 2.4; },
    cheer(d = 2.6) { for (const k of [0, 1]) joie[k] = Math.max(joie[k], d); },
    update(dt, t) {
      for (const k of [0, 1]) joie[k] = Math.max(0, joie[k] - dt);
      for (const { m, liste } of troupes) {
        liste.forEach((q, i) => {
          const j = Math.min(1, joie[q.k]);
          const v = REDUCED ? 0 : t * (3 + 5 * j) + q.p;
          o.position.set(q.x, q.y + 0.02 + (REDUCED ? 0 : abs(sin(v)) * (0.07 + 0.5 * j)), q.z);
          o.rotation.set(0, q.a, REDUCED ? 0 : sin(v * 0.5) * 0.1);
          o.scale.setScalar(q.s);
          o.updateMatrix();
          m.setMatrixAt(i, o.matrix);
        });
        m.instanceMatrix.needsUpdate = true;
      }
    },
  };
}

// ---------------------------------------------------------------- Les routes

// Un morceau de route droite, dessus à y, de L à R, de z0 (devant) à z1. L'ordre des bandes suit le dessin
function route(out, L, R, y, z0, z1, ep) {
  const w = R - L;
  const x = (L + R) / 2;
  const zm = (z0 + z1) / 2;
  out.push([BOX, BITUME, [x, y - ep / 2, zm], [w, ep, z0 - z1], [0, 0, 0], false, { m: 'lisse', b: 0.03 }]);
  out.push([BOX, '#8f97a8', [x, y - ep + 0.08, zm], [w + 0.02, 0.2, z0 - z1 + 0.04]]);
  // Vibreurs rouges et blancs des deux côtés
  const n = Math.round(w / 0.8);
  for (let i = 0; i < n; i++) for (const z of [z0 - 0.14, z1 + 0.14]) out.push([BOX, i % 2 ? '#ffffff' : '#e5332a', [L + ((i + 0.5) * w) / n, y - 0.03, z], [w / n, 0.12, 0.32]]);
  // Les joints des morceaux de circuit, et les tirets
  const m = Math.max(1, Math.round(w / 2.6));
  for (let i = 1; i < m; i++) out.push([BOX, '#3c414e', [L + (i * w) / m, y + 0.006, zm], [0.09, 0.02, z0 - z1 - 0.7]]);
  for (let i = 0; i < m; i++) out.push([BOX, '#f4f5f8', [L + ((i + 0.5) * w) / m, y + 0.008, zm], [1.15, 0.02, 0.15]]);
}

// Un ruban le long d'une courbe, à plat : de a à b en travers (z local), dessus décalé de h, épaisseur e
function ruban(courbe, a, b, h, e, n = 70) {
  const P = [];
  const T = new THREE.Vector3();
  const pts = Array.from({ length: n + 1 }, (_, i) => {
    const c = courbe.getPointAt(i / n);
    courbe.getTangentAt(i / n, T);
    const l = Math.hypot(T.x, T.z) || 1;
    const nx = -T.z / l;
    const nz = T.x / l;
    return [[c.x + nx * a, c.y + h, c.z + nz * a], [c.x + nx * b, c.y + h, c.z + nz * b]];
  });
  const bas = ([x, y, z]) => [x, y - e, z];
  const quad = (p, q, r, s) => P.push(...p, ...q, ...r, ...p, ...r, ...s);
  for (let i = 0; i < n; i++) {
    const [A, B] = pts[i];
    const [D, C] = pts[i + 1];
    quad(A, D, C, B);
    quad(bas(A), bas(B), bas(C), bas(D));
    quad(A, bas(A), bas(D), D);
    quad(B, C, bas(C), bas(B));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.computeVertexNormals();
  // Selon le sens de la courbe, le dessus peut regarder vers le bas : on retourne alors toutes les faces
  if (g.attributes.normal.getY(0) < 0) {
    for (let i = 0; i < P.length; i += 9) for (let k = 0; k < 3; k++) [P[i + 3 + k], P[i + 6 + k]] = [P[i + 6 + k], P[i + 3 + k]];
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.computeVertexNormals();
  }
  return g;
}

// ---------------------------------------------------------------- La pelouse
const VERTS = ['#6fbf45', '#5fae3b'];
const TERRE = '#7a5436';
const doux = (a, b, v) => { const u = clamp((v - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
// Le bord avant de la prairie, au ras de la route d'un bout à l'autre : aucun trou
const rive = () => -4.5;
const LOIN = 66; // la route et son talus filent hors de l'image
const sol = (x, z) => -0.4 + doux(24, 62, -z) * (3.2 + 1.5 * sin(x * 0.07 + 1) + 1.1 * sin(x * 0.13 + z * 0.06));

function pelouse(out, R) {
  // Une nappe de (i, j) vers un point, deux triangles par case
  const nappe = (nx, nz, f) => {
    const P = [];
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const [A, B, C, D] = [f(i, j), f(i + 1, j), f(i + 1, j + 1), f(i, j + 1)];
      P.push(...A, ...B, ...C, ...A, ...C, ...D);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.computeVertexNormals();
    return g;
  };
  const X = (i) => (i - 50) * 2;
  const pre = (i, j) => { const x = X(i), a = rive(x), z = a + (-88 - a) * (j / 26) ** 1.4; return [x, sol(x, z), z]; };
  const tonte = (x) => VERTS[Math.floor(x / 4 + 100) & 1];
  out.push([nappe(100, 26, pre), tonte, [0, 0, 0], 1, [0, 0, 0], false, 'herbe']);
  // Sous la route : la terre, et une bande d'herbe devant
  out.push([BOX, TERRE, [0, -8.7, -1], [LOIN * 2, 16, 7.4], [0, 0, 0], false, 'terre']);
  out.push([BOX, VERTS[0], [0, -0.6, -0.75], [LOIN * 2, 0.56, 7.8], [0, 0, 0], false, 'herbe']);
  const touffe = (x, y, z, s) => { for (const a of [-0.4, 0, 0.4]) out.push([new THREE.ConeGeometry(0.05, 0.42, 5), a ? '#7fcc52' : '#4f9a34', [x + a * 0.2, y + 0.15 * s, z], s, [0, 0, -a]]); };
  const fleur = (x, y, z, k) => out.push([PETIT, ['#ffffff', '#ffd23a', '#f58bb4'][k % 3], [x, y + 0.14, z], [0.12, 0.09, 0.12]]);
  for (let i = 0; i < 52; i++) touffe(-29 + i * 1.12 + R() * 0.5, -0.32, 2.45 + R() * 0.5, 0.8 + R() * 0.4);
  for (let i = 0; i < 32; i++) fleur(-28.6 + i * 1.8 + R(), -0.32, 2.4 + R() * 0.6, i);
  for (let i = 0; i < 110; i++) {
    const x = (R() - 0.5) * 84;
    const z = rive(x) - 1 - R() * 22;
    if (i % 3) fleur(x, sol(x, z), z, i); else touffe(x, sol(x, z), z, 1.3 + R() * 0.8);
  }
  // Arbres ronds et sapins, derrière les tribunes
  for (let i = 0; i < 34; i++) {
    const x = -84 + i * 5.1 + (R() - 0.5) * 3;
    const z = -44 - R() * 28;
    const y = sol(x, z);
    const s = 1.5 + R() * 0.8;
    if (i % 3 === 0) { sapin(out, x, y, z, s, i, { etages: 4 }); continue; }
    const v = ['#5fa845', '#74b84e', '#4f9640'][i % 3];
    out.push([CYL, '#7d5637', [x, y + s, z], [0.22 * s, 2.2 * s, 0.22 * s]]);
    for (const [a, b, c, q] of [[0, 2.9, 0, 1.25], [0.8, 2.4, 0.2, 0.85], [-0.8, 2.5, 0.1, 0.9]]) out.push([BALL, v, [x + a * s, y + b * s, z + c * s], q * s, [0, i, 0], false, 'feuille']);
  }
}

export const makeCircuit = objet(makeCircuit0);
function makeCircuit0(S) {
  const g = new THREE.Group();
  const D = S.circuit;
  const T = D.trou;
  const R = rng(1204);
  const ponts = S.plates.map((p) => ({ L: p.L, R: p.R, top: p.y, bottom: p.y - D.ep }));
  const H = ponts[0].top;
  const solide = [];
  // ---- La route du bas, posée sur la pelouse
  route(solide, -LOIN, LOIN, 0, 1.9, -4.4, 0.9);
  // La sortie du décor, de chaque côté : une ligne à damier et deux drapeaux. Au-delà, on perd
  for (const s of [-1, 1]) {
    const x = s < 0 ? S.blast.L : S.blast.R;
    for (let i = 0; i < 3; i++) for (let j = 0; j < 9; j++) solide.push([BOX, (i + j) % 2 ? '#15161c' : '#ffffff', [x + (i - 1) * 0.65, 0.014, 1.55 - j * 0.7], [0.65, 0.03, 0.7]]);
    for (const z of [2.5, -4.9]) {
      solide.push([CYL, BLEU, [x, 1.8, z], [0.09, 4.4, 0.09]], [BALL, '#ffd400', [x, 4.05, z], 0.16]);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) solide.push([BOX, (i + j) % 2 ? '#15161c' : '#ffffff', [x + s * (0.3 + i * 0.4), 3.7 - j * 0.4, z], [0.4, 0.4, 0.05]]);
    }
  }
  // ---- Le pont : deux morceaux, le trou entre les deux
  for (const b of ponts) {
    route(solide, b.L, b.R, H, 1.5, -3.2, b.top - b.bottom);
    const n = 4;
    for (let i = 0; i < n; i++) solide.push([CYL, i % 2 ? BLEU : '#58b9df', [b.L + 0.9 + (i * (b.R - b.L - 1.8)) / (n - 1), b.bottom / 2, -3], [0.2, b.bottom, 0.2]]);
  }
  // Le bord cassé en dents de scie à gauche, la bande noire à droite, comme sur le dessin
  for (let i = 0; i < 8; i++) solide.push([new THREE.ConeGeometry(0.34, 0.42, 4), i % 2 ? BITUME : '#6b7282', [T.L + 0.02, H - 0.24, 1.2 - i * 0.58], [0.8, 1, 0.9], [0, PI / 4, -PI / 2, 'ZYX']]);
  solide.push([BOX, '#15161c', [T.R + 0.42, H + 0.012, -0.85], [0.8, 0.03, 4.1]]);
  for (let i = 0; i < 5; i++) solide.push([BOX, '#ffd400', [T.R + 0.42, H + 0.022, 0.9 - i * 0.88], [0.8, 0.03, 0.3], [0, 0.5, 0]]);
  const fx = (T.L + T.R) / 2;
  // ---- Le grand virage : il part du trou, derrière, et file vers la droite
  const virage = new THREE.CatmullRomCurve3([[fx, H, -3.2], [fx - 0.4, H + 0.2, -7], [fx + 1.2, H + 0.9, -12], [7, H + 1.6, -16.5], [16, H + 1.9, -18.5], [30, H + 2, -19], [52, H + 2, -19]].map((p) => new THREE.Vector3(...p)));
  solide.push([ruban(virage, -1.9, 1.9, 0, 0.5), BITUME, [0, 0, 0]]);
  for (const s of [-1, 1]) solide.push([ruban(virage, s * 1.9 - 0.16, s * 1.9 + 0.16, 0.05, 0.4), (x, y, z) => ((Math.floor((x + z * 0.9) * 0.9) & 1) ? '#ffffff' : '#e5332a'), [0, 0, 0]]);
  const U = new THREE.Vector3();
  for (let i = 1; i < 19; i++) {
    const c = virage.getPointAt(i / 20);
    virage.getTangentAt(i / 20, U);
    const a = Math.atan2(-U.z, U.x);
    solide.push([BOX, '#f4f5f8', [c.x, c.y + 0.015, c.z], [1.3, 0.03, 0.17], [0, a, 0]]);
    if (i % 2) solide.push([CYL, BLEU, [c.x, (c.y - 9.4) / 2, c.z], [0.22, c.y + 8.6, 0.22]]);
  }
  // ---- Bottes de pneus et cônes au bout de la route
  for (const [x, z] of [[-13.6, -3.6], [-12.6, -3.8], [13.6, -3.6], [12.7, -3.8], [-1.9, -3.7]]) for (let i = 0; i < 3; i++) solide.push([new THREE.TorusGeometry(0.33, 0.16, 8, 16), i === 1 ? '#f4f5f8' : '#23252e', [x + (R() - 0.5) * 0.08, 0.16 + i * 0.3, z], 1, [PI / 2, 0, 0]]);
  for (const [x, z] of [[-10.6, 1.35], [10.9, 1.35], [2.6, 1.4]]) solide.push([new THREE.ConeGeometry(0.17, 0.46, 12), '#ff7a1f', [x, 0.26, z]], [CYL, '#ffffff', [x, 0.28, z], [0.115, 0.08, 0.115]], [BOX, '#ff7a1f', [x, 0.03, z], [0.42, 0.06, 0.42]]);
  g.add(ombre(new THREE.Mesh(merge(solide), paintMat)));
  const vert = [];
  pelouse(vert, rng(77));
  const pre = new THREE.Mesh(merge(vert), paintMat);
  pre.receiveShadow = true;
  g.add(pre);

  // ---- Au fond : les tribunes, le tableau, les fanions
  const tribune = makeTribune(66, 46, 2, 91, -9.3);
  tribune.g.position.set(4, 8.6, -31);
  g.add(tribune.g);
  const tableau = makeTableau(11);
  tableau.g.position.set(-11, -0.4, -13);
  g.add(tableau.g);

  // ---- La pompe, sous le pont
  const pompe = makePompe();
  const PZ = -2.2;
  pompe.g.position.set(D.pompe.x, 0, PZ);
  g.add(pompe.g);

  // ---- L'essence : gouttes et flaques en feu
  const NG = 70;
  const essence = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), peinture({ color: '#ff9a2a', emissive: '#a03a00' }), NG);
  essence.frustumCulled = false;
  essence.count = 0;
  g.add(essence);
  const flaques = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1.05, 1, 20), peinture({ color: '#a4501c', emissive: '#7a2c00' }), 10);
  flaques.frustumCulled = false;
  flaques.count = 0;
  g.add(flaques);

  // ---- Les voitures, et les flèches qui clignotent du côté où elles vont entrer
  const COUL = [ROUGE, VERT];
  const autos = D.voies.map((v, k) => {
    const a = makeF1(COUL[k], k ? '#1d1f27' : '#ffffff', k + 1);
    a.g.visible = false;
    g.add(a.g);
    const forme = [];
    for (let i = 0; i < 3; i++) for (const s of [-1, 1]) forme.push([BOX, '#ffffff', [i * 0.62, s * 0.2, 0], [0.16, 0.62, 0.1], [0, 0, s * 0.72]]);
    const mat = new THREE.MeshBasicMaterial({ color: COUL[k], toneMapped: false, transparent: true });
    const fl = new THREE.Mesh(merge(forme), mat);
    const FX = -v.dir * (Math.min(v.bord, 14.5) - 0.5);
    fl.position.set(FX, v.y + 2.5, 0.4);
    fl.scale.set(v.dir, 1, 1);
    mat.side = THREE.DoubleSide;
    fl.visible = false;
    g.add(fl);
    return { a, v, fl, mat, FX };
  });

  const M4 = new THREE.Matrix4();
  const P3 = new THREE.Vector3();
  const vus = [0, 0];
  let jauge = 30;
  return {
    group: g,
    cheer: tribune.cheer,
    f1passe(e) { for (const k of e.qui) tribune.fete(k); },
    update(dt, t, f, tide, sim, alpha = 0) {
      tribune.update(dt, t);
      const C = sim && sim.circuit;
      const tours = C ? C.course.tours : vus;
      tableau.score(tours[0], tours[1]);
      // ---- Les voitures : annoncées sur le grand virage, puis en piste
      const reste = C ? C.course.t - alpha : 1e9;
      const u = clamp(1 - reste / ANNONCE, 0, 1);
      autos.forEach(({ a, v, fl, mat, FX }, k) => {
        const A = C && C.autos[k];
        const vient = !!C && reste <= ANNONCE && C.course.qui.includes(k);
        if (A && A.on) {
          const x = A.x + (v.dir * D.f1.v * alpha) / 60;
          const y = C.hauteur(k, x);
          const pente = clamp((C.hauteur(k, x + v.dir * 0.6) - C.hauteur(k, x - v.dir * 0.6)) / 1.2, -0.6, 0.6);
          a.g.visible = abs(x) < DEPART;
          a.g.position.set(x, y + (REDUCED ? 0 : abs(sin(x * 3.1)) * 0.025), 0);
          a.g.rotation.set(0, v.dir > 0 ? 0 : PI, Math.atan(pente), 'YXZ');
          a.g.scale.setScalar(1);
          a.roule(x * v.dir);
        } else if (vient) {
          // La rouge sort du virage par la droite ; la verte y rentre
          const w = v.dir < 0 ? 0.06 + 0.9 * u : 0.96 - 0.94 * u;
          virage.getPointAt(w, P3);
          a.g.visible = v.dir < 0 || u < 0.94;
          a.g.position.copy(P3);
          virage.getTangentAt(w, U);
          a.g.rotation.set(0, Math.atan2(-U.z, U.x) + (v.dir < 0 ? 0 : PI), 0, 'YXZ');
          a.g.scale.setScalar(1);
          a.roule(u * 40);
        } else a.g.visible = false;
        fl.visible = vient;
        if (vient) {
          mat.opacity = REDUCED ? 1 : 0.35 + 0.65 * (sin(t * 16) > -0.2 ? 1 : 0);
          fl.position.x = FX + v.dir * (REDUCED ? 0 : 0.35 * ((t * 2) % 1));
        }
      });
      // ---- La pompe
      const P = C ? C.pompe : { mode: 'calme', a: 0, t: 0 };
      const tremble = P.mode === 'glou' ? (P.t + alpha) / GLOU : 0;
      const crache = P.mode === 'crache';
      const s = REDUCED ? 0 : sin(t * 47) * 0.05 * tremble;
      pompe.g.rotation.z = s * 0.5;
      pompe.g.scale.set(1 + tremble * 0.05, 1 - tremble * 0.04 + s * 0.4, 1);
      // Au repos, le pistolet pend ; il se dresse en gargouillant
      const leve = crache ? 1 : tremble;
      pompe.pose(0, 1.05 + (D.pompe.y - 1.05) * leve, -PZ * leve + 0.75 * (1 - leve), P.a + (1 - leve) * 2.5 + s * 3);
      if (crache) jauge = Math.max(0, jauge - dt * 10.5);
      else jauge = Math.min(30, jauge + dt * 6);
      pompe.affiche(Math.round(jauge), 18);
      const L = C ? C.gouttes : [];
      essence.count = Math.min(NG, L.length);
      for (let i = 0; i < essence.count; i++) {
        const q = L[i];
        const r = 0.13 + 0.09 * ((i * 0.618) % 1) + 0.05 * Math.min(1, q.t / 8);
        M4.makeRotationZ(Math.atan2(q.vy, q.vx)).scale(P3.set(r * 1.5, r, r)).setPosition(q.x + (q.vx * alpha) / 60, q.y + (q.vy * alpha) / 60, 0.1);
        essence.setMatrixAt(i, M4);
      }
      essence.instanceMatrix.needsUpdate = true;
      const F = C ? C.flaques : [];
      flaques.count = Math.min(10, F.length);
      for (let i = 0; i < flaques.count; i++) {
        const k = Math.min(1, F[i].t / 6) * clamp((95 - F[i].t) / 20, 0, 1);
        M4.makeScale(0.62 * k + 0.01, 0.03, 0.42 * k + 0.01).setPosition(F[i].x, 0.03, 0.1);
        flaques.setMatrixAt(i, M4);
      }
      flaques.instanceMatrix.needsUpdate = true;
    },
  };
}
