// La lumière qui se faufile partout. Le décor fixe d'un niveau est rangé dans une petite grille en trois dimensions
// (petits cubes de 25 cm : plein ou vide, et de quelle couleur), puis adouci. En regardant la grille juste devant
// une surface, le matériau sait s'il est dans un recoin (ombre douce) et quelle couleur ses voisins lui renvoient.
// Calculé pendant les menus, par petites tranches entre deux images (sinon l'écran accroche) ; les combattants en profitent aussi.

import * as THREE from '../../vendor/three.module.min.js';
import { COMMUN } from './matieres.js';

const PAS = 0.25;

// Rend la main souvent ; la dernière valeur est la grille
export function* volumeParTranches(racine, [cx, cy, hw, hh], zMin = -7, zMax = 3) {
  const A = [cx - hw - 2, cy - hh - 2, zMin];
  const B = [cx + hw + 2, cy + hh + 2, zMax];
  const n = [0, 1, 2].map((k) => Math.ceil((B[k] - A[k]) / PAS));
  const [nx, ny, nz] = n;
  const D = new Float32Array(nx * ny * nz * 4);
  const vu = new Uint8Array(nx * ny * nz);
  racine.updateMatrixWorld(true);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), m = new THREE.Matrix4(), mi = new THREE.Matrix4();
  const ab = new THREE.Vector3(), ac = new THREE.Vector3(), cr = new THREE.Vector3();
  const col = new THREE.Color();
  const pose = (x, y, z, r, g, bl) => {
    const i = Math.floor((x - A[0]) / PAS), j = Math.floor((y - A[1]) / PAS), k = Math.floor((z - A[2]) / PAS);
    if (i < 0 || j < 0 || k < 0 || i >= nx || j >= ny || k >= nz) return;
    const q = i + nx * (j + ny * k);
    if (vu[q]) return;
    vu[q] = 1;
    D[q * 4] = r; D[q * 4 + 1] = g; D[q * 4 + 2] = bl; D[q * 4 + 3] = 1;
  };
  const maille = function* (o, mat) {
    const g = o.geometry, P = g.attributes.position, K = g.attributes.color, I = g.index;
    if (!P || o.isPoints || o.isSprite) return;
    const M = Array.isArray(o.material) ? o.material[0] : o.material;
    if (M.transparent || M.isShaderMaterial) return;
    col.set(M.color || '#ffffff');
    const N = I ? I.count : P.count;
    for (let t = 0; t < N; t += 3) {
      if (t % 384 === 0) yield;
      const i = I ? I.getX(t) : t, j = I ? I.getX(t + 1) : t + 1, k = I ? I.getX(t + 2) : t + 2;
      a.fromBufferAttribute(P, i).applyMatrix4(mat);
      b.fromBufferAttribute(P, j).applyMatrix4(mat);
      c.fromBufferAttribute(P, k).applyMatrix4(mat);
      if (Math.max(a.z, b.z, c.z) < A[2] || Math.min(a.z, b.z, c.z) > B[2] || Math.max(a.x, b.x, c.x) < A[0] || Math.min(a.x, b.x, c.x) > B[0]) continue;
      const r = K ? K.getX(i) * col.r : col.r, v = K ? K.getY(i) * col.g : col.g, l = K ? K.getZ(i) * col.b : col.b;
      ab.subVectors(b, a); ac.subVectors(c, a);
      const nu = Math.min(400, Math.ceil(ab.length() / 0.2)), nv = Math.min(400, Math.ceil(ac.length() / 0.2));
      const aire = cr.crossVectors(ab, ac).length();
      if (aire < 1e-3) { pose(a.x, a.y, a.z, r, v, l); continue; }
      for (let u = 0; u <= nu; u++) for (let w = 0; w <= nv; w++) {
        const p = u / nu, q = w / nv;
        if (p + q > 1.0001) break;
        pose(a.x + ab.x * p + ac.x * q, a.y + ab.y * p + ac.y * q, a.z + ab.z * p + ac.z * q, r, v, l);
      }
    }
  };
  const suit = function* (o) {
    if ((!o.visible && o !== racine) || o.userData.horsVolume) return;
    if (o.isInstancedMesh) {
      if (o.count * (o.geometry.index?.count || 300) < 400000) for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, mi); yield* maille(o, m.multiplyMatrices(o.matrixWorld, mi)); }
    } else if (o.isMesh) yield* maille(o, o.matrixWorld);
    for (const e of o.children) yield* suit(e);
  };
  yield* suit(racine);
  // Adouci : deux passages d'une moyenne sur 3 cases, dans les trois directions
  let S = D, R = new Float32Array(D.length);
  for (let tour = 0; tour < 2; tour++) for (const pas of [4, 4 * nx, 4 * nx * ny]) {
    const L = S.length;
    for (let d = 0; d < L; d += 65536) {
      for (let i = d, f = Math.min(L, d + 65536); i < f; i++) R[i] = ((i >= pas ? S[i - pas] : 0) + S[i] * 2 + (i + pas < L ? S[i + pas] : 0)) / 4;
      yield;
    }
    [S, R] = [R, S];
  }
  const O = new Uint8Array(S.length);
  for (let d = 0; d < O.length; d += 131072) {
    for (let i = d, f = Math.min(O.length, d + 131072); i < f; i++) O[i] = Math.min(255, S[i] * 255);
    yield;
  }
  const t = new THREE.Data3DTexture(O, nx, ny, nz);
  t.format = THREE.RGBAFormat;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.unpackAlignment = 1;
  t.needsUpdate = true;
  return { t, A: new THREE.Vector3(...A), B: new THREE.Vector3(...n.map((v) => 1 / (v * PAS))) };
}

export function metVolume(v, force) {
  if (!v) { COMMUN.volF.value.set(0, 0, 0); return; }
  COMMUN.tVol.value = v.t;
  COMMUN.volA.value.copy(v.A);
  COMMUN.volB.value.copy(v.B);
  COMMUN.volF.value.set(...force);
}
