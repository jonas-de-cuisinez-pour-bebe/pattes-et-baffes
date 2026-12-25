// Le pelage : de vrais brins, plantés sur la peau et coiffés dans le bon sens. Chaque brin est un petit ruban de
// trois triangles que la carte graphique tourne vers la caméra ; il suit les articulations et les grimaces.
// Le nombre de brins s'adapte à la taille du personnage à l'écran.

import * as THREE from '../../vendor/three.module.min.js';
import { COMMUN, VOLUME } from './matieres.js';

// longueur (m), brins, largeur, raideur (1 : hérissé, 0 : couché), mèches
// Seul l'ours : sur les autres, le poil brouillait la silhouette (retour de Jonas, 25/12)
const POILS = {
  ours: { L: 0.06, n: 21000, w: 0.0052, r: 0.5 },
};
export const aPoil = (id) => id in POILS;
export const FINESSE = { poils: 0.85 }; // réglée par la qualité automatique

const tir = (i) => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };
const { sin, cos, min, max, abs, hypot, floor } = Math;
const pas = (a, b, x) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

const BRIN = (() => {
  const P = [], I = [];
  const S = 3;
  for (let s = 0; s < S; s++) P.push(-1, s / S, 0, 1, s / S, 0);
  P.push(0, 1, 0);
  for (let s = 0; s < S; s++) {
    const o = s * 2;
    if (s < S - 1) I.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
    else I.push(o, o + 1, o + 2);
  }
  return { p: new THREE.Float32BufferAttribute(P, 3), i: new THREE.Uint16BufferAttribute(I, 1) };
})();

// Où planter : tiré au sort selon la surface, plus serré sur la tête
function semis(g, n, poids) {
  const P = g.attributes.position.array, I = g.index.array, N = I.length / 3;
  const cu = new Float64Array(N);
  let S = 0;
  for (let t = 0; t < N; t++) {
    const a = I[t * 3] * 3, b = I[t * 3 + 1] * 3, c = I[t * 3 + 2] * 3;
    const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
    S += hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) * (poids ? poids(I[t * 3], (P[a] + P[b] + P[c]) / 3, (P[a + 1] + P[b + 1] + P[c + 1]) / 3, (P[a + 2] + P[b + 2] + P[c + 2]) / 3) : 1);
    cu[t] = S;
  }
  const out = [];
  for (let i = 0; i < n; i++) {
    const x = tir(i * 3 + 1) * S;
    let lo = 0, hi = N - 1;
    while (lo < hi) { const m = (lo + hi) >> 1; if (cu[m] < x) lo = m + 1; else hi = m; }
    let a = tir(i * 3 + 2), b = tir(i * 3 + 3);
    if (a + b > 1) { a = 1 - a; b = 1 - b; }
    out.push([I[lo * 3], I[lo * 3 + 1], I[lo * 3 + 2], 1 - a - b, a, b]);
  }
  return out;
}

function matiere(m, base) {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, COMMUN, base);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec3 iP,iN,iD,iC; attribute vec4 iL;
#ifdef VISAGE
attribute vec3 iM0,iM1,iM2; uniform vec3 uMo;
#endif
uniform float uLarge; uniform vec3 uElan; uniform float tempsM;
varying vec3 vPw,vNw,vCo; varying float vT; vec3 dirB; vec3 dirV;`)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal=normalize(iN+iD*.25);')
      .replace('#include <begin_vertex>', `
float t=position.y;
vec3 transformed=iP;
#ifdef VISAGE
transformed+=iM0*uMo.x+iM1*uMo.y+iM2*uMo.z;
#endif
// le brin part dans le sens de la peau, puis retombe dans le sens du poil
vec3 d0=normalize(iN*iL.z+iD), d1=normalize(iN*iL.z*.12+iD*1.05+vec3(0.,-.22,0.));
transformed+=(d0*t+(d1-d0)*t*t*.5)*iL.x-iN*.004;
dirB=mix(d0,d1,t);
#ifdef USE_SKINNING
dirB=mat3(bindMatrixInverse*(skinWeight.x*boneMatX+skinWeight.y*boneMatY+skinWeight.z*boneMatZ+skinWeight.w*boneMatW)*bindMatrix)*dirB;
#endif`)
      .replace('#include <project_vertex>', `
vec4 wP=modelMatrix*vec4(transformed,1.);
float lon=iL.x*length(modelMatrix[1].xyz);
wP.xyz+=(uElan+vec3(sin(tempsM*1.7+wP.y*3.+wP.x*2.),0.,cos(tempsM*1.3+wP.y*4.))*.035)*t*t*lon;
vec4 mvPosition=viewMatrix*wP;
dirV=mat3(modelViewMatrix)*dirB;
float lar=iL.y*uLarge*length(modelMatrix[1].xyz)*(1.-t*.82);
mvPosition.xyz+=normalize(cross(dirV,mvPosition.xyz))*position.x*-lar*sign(determinant(mat3(modelMatrix)));
gl_Position=projectionMatrix*mvPosition;
vPw=wP.xyz; vNw=normalize(mat3(modelMatrix)*objectNormal); vT=t; vCo=iC;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vPw,vNw,vCo; varying float vT;
${VOLUME}`)
      .replace('#include <color_fragment>', 'diffuseColor.rgb*=vCo*(.62+.78*vT);')
      .replace('#include <aomap_fragment>', `
{ vec4 vo=voisin(vPw,normalize(vNw)); float som=(1.-vo.a*volF.x*.55)*(1.-volF.z*(.5-.5*vNw.y));
reflectedLight.indirectDiffuse*=som; reflectedLight.indirectDiffuse+=diffuseColor.rgb*vo.rgb*vo.a*volF.y;
reflectedLight.indirectSpecular*=som*.5;
float bo=1.-saturate(dot(normalize(vNormal),normalize(vViewPosition)));
reflectedLight.indirectDiffuse+=diffuseColor.rgb*irradiance*bo*bo*.8*vT; }`);
  };
  const v = m.defines?.VISAGE ? 1 : 0;
  m.customProgramCacheKey = () => 'poil' + v;
  return m;
}

const inst = (a, n) => new THREE.InstancedBufferAttribute(a, n);
const CACHE = new Map();

// Le corps : peau (SkinnedMesh) déjà en place
export function pelage(R, peau, id) {
  const K = POILS[id];
  const g = peau.geometry;
  let S = CACHE.get(id);
  const P = g.attributes.position.array, N = g.attributes.normal.array, C = g.attributes.color.array;
  const SI = g.attributes.skinIndex.array, SW = g.attributes.skinWeight.array;
  const os = R.info.bones;
  if (!S) {
    // Repères du visage, dans le repère de la peau
    const inv = new THREE.Matrix4().copy(R.scaleG.matrixWorld).invert();
    const ou = (o, p = [0, 0, 0]) => new THREE.Vector3(...p).applyMatrix4(o.matrixWorld).applyMatrix4(inv);
    const { at } = R.info;
    const yeux = R.eyes.map((e) => ou(e));
    const er = at.eye[3];
    const nez = ou(R.head, [0, at.nose[0], at.nose[1]]);
    const tete = ou(R.head);
    const queue = R.tail ? ou(R.tail) : null;
    const iTete = os.indexOf('head');
    const oreille = os.map((o) => /^ear/.test(o));
    const caudal = os.map((o) => /^tail/.test(o));
    const patte = os.map((o) => /^hand/.test(o));
    const pied = os.map((o) => /^foot/.test(o));
    const force = (v) => { let k = 0; for (let j = 1; j < 4; j++) if (SW[v * 4 + j] > SW[v * 4 + k]) k = j; return SI[v * 4 + k]; };
    const q = semis(g, K.n, (v) => { const b = force(v); return b === iTete || oreille[b] ? 1.7 : patte[b] ? 0.4 : 1; });
    const n = q.length;
    S = { q: [], iP: [], iN: [], iD: [], iL: [], si: [], sw: [], m: [[], [], []] };
    const mo = g.morphAttributes.position || [];
    for (let i = 0; i < n; i++) {
      const [a, b, c, u, v, w] = q[i];
      const mel = (A, k) => A[a * 3 + k] * u + A[b * 3 + k] * v + A[c * 3 + k] * w;
      const x = mel(P, 0), y = mel(P, 1), z = mel(P, 2);
      let nx = mel(N, 0), ny = mel(N, 1), nz = mel(N, 2);
      const l = hypot(nx, ny, nz) || 1;
      nx /= l; ny /= l; nz /= l;
      const o = force(a);
      const visage = o === iTete || oreille[o] || os[o] === 'jaw';
      // Sens du poil
      let dx = 0, dy = -1, dz = -0.35;
      if (visage) {
        dx = x - nez.x; dy = y - nez.y - 0.02; dz = z - nez.z - 0.12;
        if (y < tete.y - 0.12) dy -= 0.25;
      } else if (caudal[o] && queue) { dx = x * 0.4; dy = y - queue.y; dz = z - queue.z - 0.06; } else if (y > tete.y - 0.32) { dz = -0.7 + z; }
      const lo = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
      dx /= lo; dy /= lo; dz /= lo;
      // quelques mèches qui divergent
      const me = sin(x * 31 + y * 23) * cos(z * 29 - y * 17);
      dx += me * 0.3 + (tir(i * 5 + 1) - 0.5) * 0.35; dz += cos(x * 27 - z * 31) * 0.22 + (tir(i * 5 + 2) - 0.5) * 0.3; dy += (tir(i * 5 + 3) - 0.5) * 0.25;
      const ps = dx * nx + dy * ny + dz * nz;
      dx -= ps * nx; dy -= ps * ny; dz -= ps * nz;
      const ld = hypot(dx, dy, dz) || 1;
      dx /= ld; dy /= ld; dz /= ld;
      // Longueur : courte autour des yeux, du museau et de la bouche, nulle sous les pieds
      let L = K.L * (0.72 + 0.34 * me + 0.35 * tir(i * 5 + 4));
      if (visage) {
        let d = 9;
        for (const e of yeux) d = min(d, hypot(x - e.x, y - e.y, (z - e.z) * 0.8) - er);
        const dn = hypot(x - nez.x, y - nez.y, z - nez.z);
        if (d < 0.012 || dn < 0.045) continue;
        L *= min(0.2 + 0.8 * pas(0.01, 0.16, d), 0.2 + 0.8 * pas(0.05, 0.27, dn));
        if (oreille[o]) L *= nz > 0.45 ? 0.35 : 0.7;
      }
      if (K.criniere && R.acc && R.acc[a] > 128) L *= K.criniere * (visage ? 1 / max(0.45, min(1, L / (K.L * 0.7))) * 0.62 : 1);
      if (caudal[o]) L *= K.queue || 1;
      if (patte[o]) L *= 0.45;
      if (pied[o]) { if (ny < -0.6) continue; L *= 0.5; }
      if (L < 0.006) continue;
      S.q.push(q[i]);
      S.iP.push(x, y, z);
      S.iN.push(nx, ny, nz);
      S.iD.push(dx, dy, dz);
      S.iL.push(L, K.w * (0.7 + 0.6 * tir(i * 5 + 5)) * min(1, 0.55 + (L / K.L) * 0.5), K.r * (0.75 + 0.5 * tir(i * 5 + 6)), tir(i * 5 + 7));
      let best = a, bw = u;
      if (v > bw) { best = b; bw = v; }
      if (w > bw) best = c;
      for (let k = 0; k < 4; k++) { S.si.push(SI[best * 4 + k]); S.sw.push(SW[best * 4 + k] / 255); }
      for (let k = 0; k < 3; k++) { const A = mo[k]?.array; for (let e = 0; e < 3; e++) S.m[k].push(A ? mel(A, e) : 0); }
    }
    S.at = { iP: inst(new Float32Array(S.iP), 3), iN: inst(new Float32Array(S.iN), 3), iD: inst(new Float32Array(S.iD), 3), iL: inst(new Float32Array(S.iL), 4), skinIndex: inst(new Uint16Array(S.si), 4), skinWeight: inst(new Float32Array(S.sw), 4) };
    S.m.forEach((m, k) => { S.at[`iM${k}`] = inst(new Float32Array(m), 3); });
    for (const k of ['iP', 'iN', 'iD', 'iL', 'si', 'sw', 'm']) delete S[k];
    CACHE.set(id, S);
  }
  const n = S.q.length;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const [a, b, c, u, v, w] = S.q[i];
    const k = 0.98 + 0.42 * (tir(i * 9 + 1) - 0.4);
    for (let e = 0; e < 3; e++) col[i * 3 + e] = (C[a * 3 + e] * u + C[b * 3 + e] * v + C[c * 3 + e] * w) * k;
  }
  // La peau s'assombrit sous les poils : on devine de l'épaisseur
  const cr = new Float32Array(C.length / 3).fill(1);
  for (let i = 0; i < n; i++) { const L = S.at.iL.array[i * 4]; const f = 1 - 0.36 * pas(0.008, 0.04, L); for (let e = 0; e < 3; e++) cr[S.q[i][e]] = min(cr[S.q[i][e]], f); }
  for (let i = 0; i < cr.length; i++) for (let e = 0; e < 3; e++) C[i * 3 + e] *= cr[i];
  const G = new THREE.InstancedBufferGeometry();
  G.setIndex(BRIN.i);
  G.setAttribute('position', BRIN.p);
  for (const k in S.at) G.setAttribute(k, S.at[k]);
  G.setAttribute('iC', inst(col, 3));
  G.instanceCount = n;
  const U = { uLarge: { value: 1 }, uMo: { value: new THREE.Vector3() }, uElan: { value: new THREE.Vector3() } };
  const M = new THREE.MeshStandardMaterial({ roughness: 0.62, metalness: 0 });
  M.defines = { ...M.defines, VISAGE: 1 };
  matiere(M, U);
  const m = new THREE.SkinnedMesh(G, M);
  m.frustumCulled = false;
  m.receiveShadow = true;
  peau.parent.add(m);
  m.bind(peau.skeleton, peau.bindMatrix);
  const v = new THREE.Vector3();
  m.onBeforeRender = (r, sc, cam) => {
    U.uMo.value.fromArray(R.morphs);
    const d = v.setFromMatrixPosition(R.scaleG.matrixWorld).distanceTo(cam.position) * Math.tan((cam.fov * Math.PI) / 360);
    const k = min(1, max(0.22, (FINESSE.poils * 4.2) / max(0.1, d)));
    G.instanceCount = floor(n * k);
    U.uLarge.value = 1 / Math.sqrt(k);
    if (R.elan) U.uElan.value.copy(R.elan);
    for (const p of R.poings || []) { p.g.instanceCount = floor(p.n * k); p.u.uLarge.value = U.uLarge.value; }
  };
  R.mats.push(M);
  R.poil = m;
  R.poilU = U;
  return m;
}

// Les poings, posés à part sur les mains
const PCACHE = new Map();
export function poilPoing(R, mesh, id, cle) {
  const K = POILS[id];
  const g = mesh.geometry;
  let S = PCACHE.get(cle);
  if (!S) {
    const P = g.attributes.position.array, N = g.attributes.normal.array, C = g.attributes.color.array;
    const q = semis(g, floor(K.n * 0.085));
    const a4 = { iP: [], iN: [], iD: [], iL: [], iC: [] };
    q.forEach(([a, b, c, u, v, w], i) => {
      const mel = (A, k) => A[a * 3 + k] * u + A[b * 3 + k] * v + A[c * 3 + k] * w;
      const nx = mel(N, 0), ny = mel(N, 1), nz = mel(N, 2);
      const x = mel(P, 0), y = mel(P, 1), z = mel(P, 2);
      let dx = (tir(i + 7) - 0.5) * 0.4, dy = -1, dz = 0.3 + (tir(i + 9) - 0.5) * 0.4;
      const ps = dx * nx + dy * ny + dz * nz;
      dx -= ps * nx; dy -= ps * ny; dz -= ps * nz;
      const l = hypot(dx, dy, dz) || 1;
      const k = 1 + 0.35 * (tir(i * 9 + 1) - 0.4);
      a4.iP.push(x, y, z); a4.iN.push(nx, ny, nz); a4.iD.push(dx / l, dy / l, dz / l);
      a4.iL.push(K.L * (0.3 + 0.22 * tir(i + 3)), K.w * 0.75, K.r * 0.8, 0);
      a4.iC.push(mel(C, 0) * k, mel(C, 1) * k, mel(C, 2) * k);
    });
    S = { n: q.length, at: { iP: inst(new Float32Array(a4.iP), 3), iN: inst(new Float32Array(a4.iN), 3), iD: inst(new Float32Array(a4.iD), 3), iL: inst(new Float32Array(a4.iL), 4), iC: inst(new Float32Array(a4.iC), 3) } };
    PCACHE.set(cle, S);
  }
  const G = new THREE.InstancedBufferGeometry();
  G.setIndex(BRIN.i);
  G.setAttribute('position', BRIN.p);
  for (const k in S.at) G.setAttribute(k, S.at[k]);
  G.instanceCount = S.n;
  const U = { uLarge: { value: 1 }, uElan: { value: new THREE.Vector3() } };
  const M = matiere(new THREE.MeshStandardMaterial({ roughness: 0.65 }), U);
  const m = new THREE.Mesh(G, M);
  m.frustumCulled = false;
  m.receiveShadow = true;
  mesh.add(m);
  R.mats.push(M);
  (R.poings ||= []).push({ g: G, u: U, n: S.n, m });
}
