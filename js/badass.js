// Carrure de bagarreur : remodèle une seule fois, au chargement, les corps sculptés dans Blender.
// Épaules larges, taille fine, cou court, gros bras et doigts refermés en poing. Rien à calculer pendant le jeu.

import * as THREE from '../vendor/three.module.min.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const step = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const mix = (a, b, k) => a + (b - a) * k;

// ep : largeur aux épaules ; taille : largeur à la taille ; bras, avant : épaisseur ; main : taille du poing ;
// cou : de combien la tête descend ; cuisse : épaisseur
const CORPS = {
  renard: { ep: 1.41, taille: 0.89, bras: 1.32, avant: 1.45, main: 1.34, cou: 0.075, cuisse: 1.16 },
  ours: { ep: 1.32, taille: 0.92, bras: 1.28, avant: 1.36, main: 1.24, cou: 0.085, cuisse: 1.1 },
  lapin: { ep: 1.43, taille: 0.89, bras: 1.36, avant: 1.5, main: 1.39, cou: 0.08, cuisse: 1.16 },
  grenouille: { ep: 1.32, taille: 0.89, bras: 1.4, avant: 1.55, main: 1.34, cou: 0.03, cuisse: 1.18 },
  chat: { ep: 1.43, taille: 0.89, bras: 1.36, avant: 1.5, main: 1.36, cou: 0.075, cuisse: 1.16 },
  elephant: { ep: 1.24, taille: 0.94, bras: 1.22, avant: 1.26, main: 1.62, cou: 0.06, cuisse: 1.06 },
  cochon: { ep: 1.35, taille: 0.89, bras: 1.32, avant: 1.42, main: 1.32, cou: 0.075, cuisse: 1.12 },
  lion: { ep: 1.41, taille: 0.87, bras: 1.32, avant: 1.42, main: 1.29, cou: 0.06, cuisse: 1.14 },
};

// Poing fermé en une seule forme (repère de la main : bras vers +y, paume vers +z ; s = 1 à gauche, -1 à droite).
// n doigts roulés dans la paume et le pouce par-dessus ; l'ombre des creux est peinte sur les points.
export function poing(s, couleur, n = 4) {
  const P = [];
  const N = [];
  const C = [];
  const I = [];
  const c = new THREE.Color(couleur);
  const ajoute = (g) => {
    const p = g.attributes.position;
    const m = g.attributes.normal;
    const at = P.length / 3;
    for (let i = 0; i < p.count; i++) {
      const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
      P.push(x, y, z);
      N.push(m.getX(i), m.getY(i), m.getZ(i));
      const k = mix(0.62, 1, step(0.8, 1.12, Math.hypot(x / 0.092, (y + 0.072) / 0.078, (z - 0.01) / 0.078)));
      C.push(c.r * k, c.g * k, c.b * k);
    }
    for (const v of g.index.array) I.push(at + v);
  };
  const boule = (x, y, z, a, b2 = a, c2 = a) => ajoute(new THREE.SphereGeometry(1, 14, 10).applyMatrix4(new THREE.Matrix4().makeScale(a, b2, c2).setPosition(x, y, z)));
  const doigt = (pts, r) => {
    ajoute(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q))), 12, r, 9, false));
    boule(...pts[0], r);
    boule(...pts[pts.length - 1], r);
  };
  boule(0, -0.058, -0.002, 0.08, 0.072, 0.062);
  const r = 0.1 / n + 0.004;
  for (let i = 0; i < n; i++) {
    const x = ((i + 0.5) / n - 0.5) * 0.168;
    const k = 1 - Math.abs(x) * 0.9; // les doigts du bord sont plus courts
    doigt([[x, -0.055, -0.04], [x, -0.116 * k, -0.038], [x, -0.132 * k, 0.012], [x, -0.1 * k, 0.058], [x, -0.052, 0.052]], r);
  }
  doigt([[-s * 0.07, -0.02, 0.005], [-s * 0.086, -0.048, 0.048], [-s * 0.05, -0.07, 0.084], [s * 0.004, -0.076, 0.09]], 0.025);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  g.setIndex(I);
  return g;
}
export const taillePoing = (id) => CORPS[id].main;

// À appeler deux fois : `avant` avec les articulations d'origine, puis `apres` une fois qu'elles ont bougé
export function carrure(R, at, os) {
  const K = CORPS[R.def.id];
  const inv = new THREE.Matrix4();
  const poses = () => {
    R.root.updateMatrixWorld(true);
    inv.copy(R.scaleG.matrixWorld).invert();
    return os.map((o) => new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
  };
  const A = poses();
  R.armL.position.x *= K.ep;
  R.armR.position.x *= K.ep;
  R.head.position.y -= K.cou;
  return { K, A, B: poses(), at };
}

export function remodele(g, id, bones, { K, A, B, at }) {
  const pos = g.attributes.position;
  const si = g.attributes.skinIndex.array;
  const sw = g.attributes.skinWeight.array;
  const inv = A.map((m) => m.clone().invert());
  const ySh = at.sh[1];
  const yH = at.hip[1];
  const v = new THREE.Vector3();
  const o = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    o.set(0, 0, 0);
    let tot = 0;
    for (let k = 0; k < 4; k++) {
      const w = sw[i * 4 + k];
      if (!w) continue;
      const b = si[i * 4 + k];
      const n = bones[b];
      v.fromBufferAttribute(pos, i);
      if (n === 'hips' || n === 'upper') {
        // Buste en V
        const t = step(yH + 0.1, ySh, v.y);
        const kx = mix(mix(1, K.taille, step(yH - 0.04, yH + 0.12, v.y)), K.ep, t);
        v.x *= kx;
        v.z *= mix(1, 1 + (K.ep - 1) * 0.45, t);
      } else {
        v.applyMatrix4(inv[b]);
        if (n.startsWith('arm')) {
          const e = mix(1.06, K.bras, step(0.02, -0.07, v.y));
          v.x *= e; v.z *= e;
        } else if (n.startsWith('fore')) {
          const e = mix(K.bras, K.avant, step(0, -0.1, v.y));
          v.x *= e; v.z *= e;
        } else if (n.startsWith('hand')) v.multiplyScalar(0.62); // la main ouverte se cache dans le poing
        else if (n.startsWith('leg')) { const e = mix(1, K.cuisse, step(0.02, -0.08, v.y)); v.x *= e; v.z *= e; }
        else if (n.startsWith('shin')) { v.x *= 1.06; v.z *= 1.06; }
        else if (n.startsWith('foot')) { v.x *= 1.1; v.z *= 1.06; }
        v.applyMatrix4(B[b]);
      }
      o.addScaledVector(v, w);
      tot += w;
    }
    o.divideScalar(tot);
    pos.setXYZ(i, o.x, o.y, o.z);
  }
  // Normales refaites, sans marquer les coutures (points doublés)
  g.computeVertexNormals();
  const N = g.attributes.normal;
  const M = new Map();
  for (let i = 0; i < pos.count; i++) {
    const c = `${Math.round(pos.getX(i) * 2e4)},${Math.round(pos.getY(i) * 2e4)},${Math.round(pos.getZ(i) * 2e4)}`;
    if (M.has(c)) M.get(c).push(i);
    else M.set(c, [i]);
  }
  for (const L of M.values()) {
    if (L.length < 2) continue;
    v.set(0, 0, 0);
    for (const i of L) v.add(o.fromBufferAttribute(N, i));
    v.normalize();
    for (const i of L) N.setXYZ(i, v.x, v.y, v.z);
  }
}
