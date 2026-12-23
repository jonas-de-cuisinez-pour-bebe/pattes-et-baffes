// Accessoires des bonshommes perso : chapeaux, bandeau de pirate, crochets, épée. Rien ici ne change le combat.
// Les pièces fixes passent par « pose » (mii.js) et se fondent dans la peau du bonhomme : elles ne coûtent rien de plus à dessiner.

import * as THREE from '../vendor/three.module.min.js';
import { merge } from './details.js';

const { sin, cos, PI, abs, max, min, hypot } = Math;
const mix = (a, b, k) => a + (b - a) * k;
const step = (a, b, x) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const V = (q) => new THREE.Vector3(...q);
const BOULE = new THREE.SphereGeometry(1, 18, 13);
const PETITE = new THREE.SphereGeometry(1, 10, 7);
const CONE = new THREE.ConeGeometry(1, 1, 10);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 14);
const BOX = new THREE.BoxGeometry(1, 1, 1);

// Pièce tournée autour de la tête : profil [rayon, hauteur], de bas en haut par l'extérieur
export function tour(prof, ax, az, deforme) {
  const g = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 44, PI, PI * 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const q = [p.getX(i), p.getY(i), p.getZ(i)];
    if (deforme) deforme(q);
    p.setXYZ(i, q[0] * ax, q[1], q[2] * az);
  }
  g.computeVertexNormals();
  return g;
}

// Tube dont l'épaisseur change le long du chemin
export function effile(pts, r, seg = 22, rad = 12) {
  const c = new THREE.CatmullRomCurve3(pts.map(V));
  const g = new THREE.TubeGeometry(c, seg, 1, rad, false);
  const p = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i <= seg; i++) {
    const o = c.getPointAt(i / seg);
    for (let j = 0; j <= rad; j++) {
      const k = i * (rad + 1) + j;
      v.fromBufferAttribute(p, k).sub(o).multiplyScalar(r(i / seg)).add(o);
      p.setXYZ(k, v.x, v.y, v.z);
    }
  }
  g.computeVertexNormals();
  return g;
}

// De combien le chapeau dépasse la tête : le portrait recule d'autant
export const HAUTEUR = { hautdeforme: 0.3, sorcier: 0.42, pirate: 0.12, cowboy: 0.1, noel: 0.2, toque: 0.34, couronne: 0.08, viking: 0.16 };
export const AUTRES = ['pirate', 'bandana', 'cowboy', 'hautdeforme', 'sorcier', 'couronne', 'viking', 'noel', 'toque', 'ramoloss'];

export function chapeau(k, { pose, place, boule, dehors, teinte, T, LA, HA }) {
  const c = T.chapeau_c;
  const ax = LA + 0.022;
  const az = 0.325;
  const tete = (g, coul) => pose(g, coul, 'head');
  const bille = (p, s, coul, rot) => tete(place(BOULE, p, typeof s === 'number' ? [s, s, s] : s, rot), coul);
  const ruban = (y0, y1, r0, r1, coul) => tete(tour([[r0 - 0.05, y0], [r0, y0], [r1, y1], [r1 - 0.05, y1]], ax, az), coul);
  // Calotte posée sur le crâne
  const calotte = (bas, ep, coul) => tete(boule((d) => dehors(d, d[1] < bas ? -0.03 : 0.012 + ep * step(bas, bas + 0.06, d[1]))), coul);

  if (k === 'pirate') {
    // Bord relevé devant et derrière, large sur les côtés
    const plie = (q) => {
      const r = hypot(q[0], q[2]);
      if (r <= 1.001) return;
      const f = (q[2] / r) ** 2;
      const e = r - 1;
      const n = 1 + e * (1 - 0.72 * f);
      q[1] += e * (0.62 * f + 0.1) + 0.0;
      q[0] *= n / r;
      q[2] *= n / r;
    };
    const bord = [[0.9, 0.13], [1.0, 0.13], [1.15, 0.13], [1.3, 0.13], [1.45, 0.13], [1.6, 0.13], [1.62, 0.145], [1.6, 0.16], [1.45, 0.16], [1.3, 0.16], [1.15, 0.16], [1.0, 0.16]];
    tete(tour([...bord, [0.98, 0.3], [0.86, 0.42], [0.6, 0.48], [0, 0.49]], ax, az, plie), c);
    const gal = [];
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * PI * 2;
      const q = [sin(a) * 1.61, 0.145, cos(a) * 1.61];
      plie(q);
      gal.push(V([q[0] * ax, q[1], q[2] * az]));
    }
    tete(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(gal, true), 80, 0.017, 7, true), '#f0c84a');
    // Tête de mort
    const z = 1.13 * az + 0.012;
    const W = '#f7f3e8';
    bille([0, 0.375, z], [0.062, 0.056, 0.034], W);
    bille([0, 0.322, z + 0.004], [0.036, 0.03, 0.026], W);
    for (const s of [-1, 1]) {
      bille([s * 0.024, 0.37, z + 0.03], [0.016, 0.019, 0.01], '#17151c');
      tete(place(BOX, [0, 0.3, z - 0.012], [0.21, 0.02, 0.018], [0, 0, s * 0.5]), W);
      for (const e of [-1, 1]) bille([e * 0.1, 0.3 + s * e * 0.055, z - 0.012], 0.018, W);
    }
  } else if (k === 'bandana') {
    calotte(0.34, 0.034, c);
    for (let i = 0; i < 26; i++) {
      const y = 0.48 + (0.5 * (i + 0.5)) / 26;
      const a = i * 2.39996;
      const r = Math.sqrt(1 - y * y);
      const p = dehors([r * sin(a), y, r * cos(a)], 0.045);
      bille(p, [0.017, 0.017, 0.017], '#ffffff');
    }
    // Le nœud, sur le côté
    bille([LA + 0.015, 0.09, -0.16], [0.045, 0.05, 0.05], teinte(c, -0.15));
    for (const [y, z] of [[-0.1, -0.24], [-0.04, -0.34]]) tete(effile([[LA + 0.02, 0.08, -0.17], [LA + 0.07, 0.02, z * 0.8], [LA + 0.06, y, z]], (t) => 0.018 + 0.03 * sin(t * 2.6)), c);
  } else if (k === 'cowboy') {
    const roule = (q) => {
      const r = hypot(q[0], q[2]);
      if (r > 1.001) q[1] += (r - 1) ** 1.5 * (0.62 * (q[0] / r) ** 2 - 0.12);
      else if (q[1] > 0.36) { q[0] *= 0.82; q[1] -= 0.075 * step(0.3, 0, abs(q[0])); }
    };
    tete(tour([[0.9, 0.135], [1.02, 0.135], [1.25, 0.135], [1.5, 0.135], [1.75, 0.135], [1.78, 0.147], [1.75, 0.16], [1.5, 0.16], [1.25, 0.16], [1.0, 0.16], [0.99, 0.28], [0.95, 0.42], [0.82, 0.49], [0.6, 0.5], [0.3, 0.49], [0, 0.485]], ax, az, roule), c);
    ruban(0.162, 0.215, 1.03, 1.025, teinte(c, -0.5));
    bille([0, 0.19, 1.03 * az], [0.03, 0.03, 0.014], '#f0c84a');
  } else if (k === 'hautdeforme') {
    tete(tour([[0.9, 0.14], [1.0, 0.14], [1.38, 0.15], [1.4, 0.162], [1.38, 0.175], [1.0, 0.168], [0.98, 0.19], [0.94, 0.4], [1.0, 0.66], [1.0, 0.672], [0.97, 0.68], [0.5, 0.68], [0, 0.68]], ax, az), c);
    ruban(0.172, 0.25, 1.015, 0.995, teinte(c, c === '#c8362e' ? -0.7 : 0.55));
  } else if (k === 'sorcier') {
    const penche = (q) => { const h = max(0, q[1] - 0.38); q[0] += h * h * 1.5; q[1] -= h * h * 0.35; };
    tete(tour([[0.9, 0.135], [1.0, 0.135], [1.3, 0.13], [1.62, 0.12], [1.64, 0.133], [1.6, 0.148], [1.3, 0.158], [1.02, 0.17], [0.98, 0.22], [0.82, 0.36], [0.62, 0.5], [0.45, 0.64], [0.28, 0.78], [0.13, 0.9], [0.04, 0.96], [0, 0.965]], ax, az, penche), c);
    ruban(0.172, 0.23, 1.035, 0.995, teinte(c, -0.45));
    tete(place(BOX, [0, 0.2, 1.03 * az], [0.075, 0.066, 0.02]), '#f0c84a');
    for (const [a, y, r] of [[-0.6, 0.31, 0.89], [0.5, 0.4, 0.78], [-0.25, 0.5, 0.63], [2.2, 0.36, 0.84], [-2, 0.42, 0.76], [1.5, 0.3, 0.9], [3.1, 0.5, 0.63]]) {
      const q = [sin(a) * r, y, cos(a) * r];
      penche(q);
      for (const e of [0, 0.8]) tete(place(BOX, [q[0] * ax, q[1], q[2] * az], [0.034, 0.034, 0.034], [e, a + e, e]), '#ffe68a');
    }
  } else if (k === 'couronne') {
    const or = '#f2c230';
    tete(tour([[0.93, 0.17], [1.02, 0.17], [1.04, 0.19], [1.02, 0.21], [1.06, 0.33], [0.98, 0.33], [0.93, 0.17]], ax, az), or);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * PI * 2;
      const p = [sin(a) * 1.03 * ax, 0.38, cos(a) * 1.03 * az];
      tete(place(CONE, p, [0.065, 0.14, 0.024], [0, a, 0]), or);
      bille([p[0], 0.455, p[2]], 0.021, or);
      bille([sin(a) * 1.05 * ax, 0.27, cos(a) * 1.05 * az], [0.025, 0.028, 0.025], i % 2 ? '#ffffff' : c);
    }
  } else if (k === 'viking') {
    calotte(0.36, 0.045, '#9aa5b1');
    const cercle = [];
    for (let i = 0; i < 28; i++) { const a = (i / 28) * PI * 2; cercle.push(V(dehors([sin(a) * 0.93, 0.37, cos(a) * 0.93], 0.048))); }
    tete(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cercle, true), 44, 0.028, 8, true), c);
    const arete = [];
    for (let i = 0; i <= 8; i++) { const a = mix(0.42, PI - 0.42, i / 8); arete.push(dehors([0, sin(a), cos(a)], 0.055)); }
    tete(effile(arete, () => 0.022), c);
    for (const s of [-1, 1]) {
      const x = LA * 0.8;
      tete(place(CYL, [s * x, 0.245, 0], [0.075, 0.07, 0.075], [0, 0, -s * 1.05]), c);
      tete(effile([[s * x, 0.24, 0], [s * (x + 0.12), 0.29, 0], [s * (x + 0.19), 0.4, 0], [s * (x + 0.16), 0.53, 0]], (t) => 0.06 * (1 - t) + 0.004), '#f3ead2');
    }
  } else if (k === 'noel') {
    calotte(0.34, 0.03, c);
    tete(effile([[0, 0.12, 0], [0, 0.3, 0], [0.03, 0.47, 0], [0.15, 0.58, 0], [0.29, 0.53, 0], [0.36, 0.38, 0.01]], (t) => mix(0.315, 0.035, Math.pow(t, 0.8)), 34, 22), c);
    const rev = [];
    for (let i = 0; i < 28; i++) { const a = (i / 28) * PI * 2; rev.push(V(dehors([sin(a) * 0.93, 0.36, cos(a) * 0.93], 0.045))); }
    tete(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rev, true), 44, 0.045, 9, true), '#ffffff');
    bille([0.365, 0.33, 0.01], 0.07, '#ffffff');
  } else if (k === 'toque') {
    const plis = (q) => { const f = step(0.36, 0.5, q[1]) * step(0, 0.5, hypot(q[0], q[2])); const w = 1 + 0.055 * f * cos(Math.atan2(q[0], q[2]) * 11); q[0] *= w; q[2] *= w; };
    tete(tour([[0.9, 0.14], [1.0, 0.14], [1.0, 0.25], [0.99, 0.37], [1.12, 0.43], [1.27, 0.52], [1.28, 0.61], [1.1, 0.7], [0.7, 0.735], [0, 0.73]], ax, az, plis), '#ffffff');
    ruban(0.145, 0.2, 1.02, 1.02, c);
  } else if (k === 'ramoloss') {
    // La casquette Ramoloss : rose, museau crème en guise de visière, grands yeux dans le vague
    const rose = '#f28fa8';
    const creme = '#f7dfc0';
    calotte(0.4, 0.05, rose);
    tete(boule((d) => [d[0] * 0.25, 0.15 + d[1] * (d[1] > 0 ? 0.05 : 0.026) - d[0] * d[0] * 0.045, 0.27 + max(-0.25, d[2]) * 0.25], 36, 14), creme);
    for (const s of [-1, 1]) {
      bille([s * 0.045, 0.196, 0.4], [0.013, 0.008, 0.012], '#7a4a4a'); // narines
      const p = dehors([s * 0.36, 0.7, 0.62], 0.05);
      bille(p, [0.064, 0.066, 0.036], '#ffffff', [-0.5, s * 0.45, 0]);
      bille([p[0] + s * 0.012, p[1] + 0.006, p[2] + 0.03], [0.017, 0.018, 0.013], '#201c22');
      // Oreilles en coquille
      const o = dehors([s * 0.8, 0.62, -0.08], 0.045);
      bille([o[0] + s * 0.03, o[1] + 0.02, o[2]], [0.075, 0.066, 0.05], rose, [0, 0, s * 0.5]);
      bille([o[0] + s * 0.04, o[1] + 0.022, o[2] + 0.034], [0.043, 0.036, 0.022], creme, [0, 0, s * 0.5]);
    }
  }
}

// Bandeau sur l'œil : la coque noire, et la lanière qui fait le tour de la tête en biais
export function bandeau({ pose, place, dehors, T, LA, HA, ex, ey, ez, er }) {
  const s = T.oeil === 'gauche' ? 1 : -1; // le côté gauche du personnage
  const N = '#17161c';
  pose(place(BOULE, [s * ex, ey - 0.002, ez + er * 0.62], [er * 1.34, er * 1.3, er * 0.62], [0, s * 0.16, 0]), N, 'head');
  const pts = [];
  const ep = T.coiffure === 'chauve' ? 0.008 : 0.05;
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * PI * 2;
    let y = 0.1;
    let c = 1;
    for (let j = 0; j < 4; j++) {
      c = Math.sqrt(max(0.05, 1 - y * y));
      y = (ey + (ex * s - sin(a) * c * LA) * s * 0.52) / HA;
      if (T.chapeau !== 'aucun') y = min(y, 0.3); // sous le bord du chapeau
    }
    const devant = step(0.2, 0.55, cos(a));
    pts.push(V(dehors([sin(a) * c, y, cos(a) * c], mix(ep, T.frange === 'aucune' ? 0.01 : 0.055, devant))));
  }
  pose(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 80, 0.0125, 7, true), N, 'head');
}

// Un crochet à la place de la main
export function crochet({ pose, place }, k) {
  const h = `hand${k}`;
  pose(tour([[0.05, 0.015], [0.07, -0.0], [0.072, 0.0], [0.066, 0.045], [0.03, 0.05]].map(([r, y]) => [r, y]), 1, 1), '#5a3a24', h);
  pose(place(CYL, [0, -0.028, 0], [0.066, 0.09, 0.066]), '#6b4423', h);
  pose(place(CYL, [0, -0.068, 0], [0.07, 0.022, 0.07]), '#e0b040', h);
  pose(effile([[0, -0.06, 0], [0, -0.125, 0], [0, -0.175, 0.01], [0, -0.232, 0.055], [0, -0.225, 0.125], [0, -0.165, 0.155], [0, -0.115, 0.135]], (t) => (t < 0.7 ? 0.021 : mix(0.021, 0.002, (t - 0.7) / 0.3)), 30, 10), '#c9d2dc', h);
}

// Le sabre : la poignée à l'origine, la lame vers le haut
let sabreG = null;
export function sabre(mat) {
  if (!sabreG) {
    const f = new THREE.Shape();
    f.moveTo(-0.032, 0.08);
    f.quadraticCurveTo(-0.045, 0.42, 0.075, 0.78);
    f.quadraticCurveTo(0.062, 0.42, 0.034, 0.08);
    f.closePath();
    const lame = new THREE.ExtrudeGeometry(f, { depth: 0.006, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 1, curveSegments: 10 });
    // Le tranchant regarde devant
    sabreG = merge([
      [lame, '#d5dde6', [0, 0, 0.003], 1, [0, -PI / 2, 0]],
      [CYL, '#5a3422', [0, 0, 0], [0.021, 0.14, 0.021]],
      [BOULE, '#f0c040', [0, 0.078, 0], [0.03, 0.02, 0.07]],
      [PETITE, '#f0c040', [0, -0.08, 0], 0.03],
      [effile([[0, 0.075, 0.055], [0, 0.03, 0.09], [0, -0.03, 0.08], [0, -0.075, 0.01]], () => 0.011, 14, 7), '#f0c040'],
    ]);
  }
  return new THREE.Mesh(sabreG, mat);
}
