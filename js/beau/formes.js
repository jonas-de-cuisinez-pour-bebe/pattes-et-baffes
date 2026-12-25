// Les formes du décor. merge() fond des pièces simples (boîte, boule, cône…) en un seul maillage, comme avant,
// mais chaque pièce est refaite au passage : arêtes adoucies, rochers usés, touffes de feuilles, sapins à branches.
// Elle reçoit aussi sa matière, déduite du niveau, de la forme et de la couleur, ou donnée en 7e champ.

import * as THREE from '../../vendor/three.module.min.js';
import { G } from './matieres.js';

const E = new THREE.Euler();
const Q = new THREE.Quaternion();
const M4 = new THREE.Matrix4();
const N3 = new THREE.Matrix3();
const VP = new THREE.Vector3();
const VS = new THREE.Vector3();
const V = new THREE.Vector3();
const W = new THREE.Vector3();
const X = new THREE.Vector3();
const { min, max, abs, sin, cos, PI, hypot, floor } = Math;

// Un tirage au sort qui ne dépend que de l'endroit : le même décor à chaque lancement
const tir = (x, y, z) => { const v = sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return v - floor(v); };

// ---- Le niveau en cours de construction : ses règles de matière
let THEME = null;
export const theme = (id) => { THEME = id; };
// Construit un objet fabriqué ou vivant : tout lisse, puis le niveau reprend ses règles
export const objet = (f) => (...a) => { const t = THEME; THEME = 'objet'; try { return f(...a); } finally { THEME = t; } };

const hsl = {};
const C = new THREE.Color();
// Règle d'or : lisse par défaut. Seule la nature a du grain : roche, terre, herbe, feuillage, écorce, neige, glace,
// lave, et le bois. Tout ce qui est fabriqué ou vivant (fusée, bateau, montgolfière, animal…) reste lisse :
// sa construction se fait sous theme('objet'), ou la pièce donne sa matière en 7e champ.
function matiere(type, couleur, S) {
  const t = THEME;
  if (!t || t === 'objet') return G.lisse;
  C.set(couleur).getHSL(hsl, THREE.SRGBColorSpace);
  const { h, s, l } = hsl;
  const vert = h > 0.17 && h < 0.47 && s > 0.14;
  const brun = h > 0.02 && h < 0.125 && s > 0.27 && l < 0.62;
  const gris = s < 0.24;
  const pale = l > 0.86;
  const epais = min(abs(S[0]), abs(S[1]), abs(S[2])), grand = max(abs(S[0]), abs(S[1]), abs(S[2]));
  if (t === 'noel') {
    if (h > 0.5 && h < 0.7 && l > 0.6 && s > 0.3 && l < 0.92) return G.glace;
    if (l > 0.92 && type !== 'cyl') return G.neige;
    if (vert && type === 'cone') return G.feuille;
    if (brun && type !== 'sphere') return G.bois;
    return G.lisse;
  }
  if (t === 'planete') {
    if (h > 0.5 && h < 0.68 && s > 0.25) return G.glace;
    return type === 'roc' ? G.roche : G.lisse;
  }
  if (t === 'prince') {
    if (brun || (h > 0.05 && h < 0.13 && s > 0.25)) return type === 'roc' ? G.roche : type === 'autre' && grand > 0.5 ? G.terre : G.lisse;
    return G.lisse;
  }
  if (t === 'mars') {
    if (h > 0.68 && h < 0.82) return type === 'roc' ? G.glace : G.lisse;
    if ((h < 0.1 || h > 0.97) && s > 0.2 && s < 0.86 && l < 0.75) return type === 'boite' && S[1] < 0.6 ? G.terre : G.roche;
    return G.lisse;
  }
  if (vert) {
    if (type === 'roc' && grand > epais * 2.3 && grand > 2) return G.herbe;
    if (type === 'cone' || type === 'roc' || type === 'autre') return G.feuille;
    if (type === 'boite') return epais > 0.05 ? G.herbe : G.lisse;
    if (type === 'sphere') return grand > 0.8 ? G.herbe : G.lisse;
    return grand > 1.5 ? G.ecorce : G.lisse;
  }
  if (type === 'sphere') return t === 'montagne' && pale && gris && grand > 0.6 ? G.neige : G.lisse;
  if (t === 'plage' && h > 0.08 && h < 0.17 && l > 0.6 && type !== 'cone' && type !== 'boite') return grand > 0.5 ? G.terre : G.lisse;
  if (t === 'volcan' && ((l < 0.4 && type !== 'cyl') || (brun && type === 'autre'))) return grand > 0.15 ? G.lave : G.lisse;
  if (t === 'foret' && type === 'boite' && h > 0.05 && h < 0.17 && s >= 0.2) return epais > 1.2 ? G.terre : G.bois;
  if (t === 'montagne') {
    if (pale && gris) return type === 'cone' || type === 'autre' ? G.roche : G.lisse;
    if (gris || (h > 0.55 && h < 0.7 && s < 0.35)) return grand > 0.6 ? G.roche : G.lisse;
    if (h > 0.02 && h < 0.13 && s > 0.3 && type === 'boite' && epais > 0.25) return G.terre;
  }
  if (brun) {
    if (type === 'boite') return epais > 1.2 ? G.terre : G.bois;
    if (type === 'cone' || type === 'roc') return grand > (type === 'cone' ? 0.3 : 0.1) ? G.roche : G.lisse;
    if (type === 'autre') return G.ecorce;
    return grand > 1.2 ? G.ecorce : G.bois;
  }
  if (gris) return type === 'roc' || type === 'cone' ? (grand > 0.12 ? G.roche : G.lisse) : (type === 'boite' || type === 'cyl') && grand > 0.6 && t !== 'plage' && !(t === 'jungle' && l > 0.8) ? G.pierre : G.lisse;
  if (h > 0.05 && h < 0.17 && s < 0.6 && l < 0.9) return type === 'roc' || type === 'cone' ? G.roche : grand > 0.6 ? G.pierre : G.lisse;
  return G.lisse;
}

// Matières dont la forme doit couler, sans facettes ni damier de couleurs
const NATURE = new Set([G.neige, G.glace, G.roche, G.ecorce, G.feuille, G.herbe, G.terre, G.lave, G.pierre]);

// Une géométrie quelconque, ressoudée : normales moyennées sauf sur les arêtes plus vives que « vif »
const DOUX = new WeakMap();
function doux(geo, vif) {
  let c = DOUX.get(geo);
  if (!c) DOUX.set(geo, (c = {}));
  if (c[vif]) return c[vif];
  const p = geo.attributes.position, ix = geo.index;
  const n = ix ? ix.count : p.count;
  const P = new Array(n * 3), N = new Array(n * 3), F = [], ou = new Map(), I = [];
  for (let i = 0; i < n; i++) { const v = ix ? ix.getX(i) : i; P[i * 3] = p.getX(v); P[i * 3 + 1] = p.getY(v); P[i * 3 + 2] = p.getZ(v); I.push(i); }
  const cles = [];
  for (let f = 0; f < n; f += 3) {
    const a = f * 3;
    const ux = P[a + 3] - P[a], uy = P[a + 4] - P[a + 1], uz = P[a + 5] - P[a + 2], vx = P[a + 6] - P[a], vy = P[a + 7] - P[a + 1], vz = P[a + 8] - P[a + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = hypot(x, y, z) || 1;
    F.push([x, y, z, x / l, y / l, z / l]);
    for (let k = 0; k < 3; k++) {
      const e = a + k * 3, cle = `${Math.round(P[e] * 2e3)},${Math.round(P[e + 1] * 2e3)},${Math.round(P[e + 2] * 2e3)}`;
      cles.push(cle);
      const L = ou.get(cle);
      if (L) L.push(f / 3); else ou.set(cle, [f / 3]);
    }
  }
  for (let i = 0; i < n; i++) {
    const m = F[(i / 3) | 0];
    let x = 0, y = 0, z = 0;
    for (const f of ou.get(cles[i])) { const q = F[f]; if (q[3] * m[3] + q[4] * m[4] + q[5] * m[5] > vif) { x += q[0]; y += q[1]; z += q[2]; } }
    const l = hypot(x, y, z) || 1;
    N[i * 3] = x / l; N[i * 3 + 1] = y / l; N[i * 3 + 2] = z / l;
  }
  return (c[vif] = { P, N, I, fondu: true });
}

// Adoucit une géométrie faite à la main (sans index), à partir de ses faces
export function lisse(geo, vif = 0.35) {
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(doux(geo, vif).N, 3));
  return geo;
}

// La forme est-elle encore celle de ses paramètres, ou a-t-elle été sculptée ou déplacée après coup ?
const INTACTE = new WeakMap();
function intacte(geo) {
  let v = INTACTE.get(geo);
  if (v !== undefined) return v;
  const q = geo.parameters || {}, p = geo.attributes.position, t = geo.type;
  v = true;
  const loin = (a, b) => abs(a - b) > 1e-4;
  for (let i = 0; i < p.count && v; i += max(1, floor(p.count / 40))) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (t === 'SphereGeometry') v = !loin(hypot(x, y, z), q.radius);
    else if (t === 'TorusGeometry') v = !loin(hypot(hypot(x, y) - q.radius, z), q.tube);
    else if (t === 'BoxGeometry') v = abs(x) <= q.width / 2 + 1e-4 && abs(y) <= q.height / 2 + 1e-4 && abs(z) <= q.depth / 2 + 1e-4 && (!loin(abs(x), q.width / 2) || !loin(abs(y), q.height / 2) || !loin(abs(z), q.depth / 2));
    else if (t === 'CylinderGeometry' || t === 'ConeGeometry') v = abs(y) <= q.height / 2 + 1e-4 && hypot(x, z) <= max(q.radiusTop ?? 0, q.radiusBottom ?? q.radius) + 1e-4;
  }
  if (t === 'CylinderGeometry' || t === 'ConeGeometry') v &&= !loin(p.getY(0), q.height / 2);
  INTACTE.set(geo, v);
  return v;
}

// ---- Boîte aux arêtes adoucies : 24 points, 44 triangles ; la lumière glisse d'une face à l'autre
const BI = [];
{
  // point = coin (3 bits) * 3 + axe de la face
  const p = (c, a) => c * 3 + a;
  const f = (a, b, c, d) => BI.push([a, b, c], [a, c, d]);
  for (let a = 0; a < 3; a++) {
    const u = (a + 1) % 3, v = (a + 2) % 3;
    for (const s of [0, 1]) {
      const k = (i, j) => p((s << a) | (i << u) | (j << v), a);
      f(k(0, 0), k(1, 0), k(1, 1), k(0, 1));
    }
    // arêtes parallèles à a, entre les faces u et v
    for (const i of [0, 1]) for (const j of [0, 1]) {
      const c = (e) => (e << a) | (i << u) | (j << v);
      f(p(c(0), u), p(c(1), u), p(c(1), v), p(c(0), v));
    }
  }
  for (let c = 0; c < 8; c++) BI.push([p(c, 0), p(c, 1), p(c, 2)]);
}
function boite(S, bi = 0.07) {
  const m = min(abs(S[0]), abs(S[1]), abs(S[2]));
  const b = min(bi, m * 0.2);
  const P = [], N = [], I = [];
  for (let c = 0; c < 8; c++) for (let a = 0; a < 3; a++) {
    for (let k = 0; k < 3; k++) {
      const s = (c >> k) & 1 ? 0.5 : -0.5;
      P.push(k === a ? s : s * (1 - (2 * b) / max(1e-6, abs(S[k]))));
      N.push(k === a ? s * 2 : 0);
    }
  }
  const at = (i) => [P[i * 3] * S[0], P[i * 3 + 1] * S[1], P[i * 3 + 2] * S[2]];
  for (const [i, j, k] of BI) {
    const a = at(i), q = at(j), r = at(k);
    const n = [(q[1] - a[1]) * (r[2] - a[2]) - (q[2] - a[2]) * (r[1] - a[1]), (q[2] - a[2]) * (r[0] - a[0]) - (q[0] - a[0]) * (r[2] - a[2]), (q[0] - a[0]) * (r[1] - a[1]) - (q[1] - a[1]) * (r[0] - a[0])];
    const o = n[0] * (a[0] + q[0] + r[0]) + n[1] * (a[1] + q[1] + r[1]) + n[2] * (a[2] + q[2] + r[2]);
    const inv = S[0] * S[1] * S[2] < 0;
    if ((o < 0) !== inv) I.push(i, k, j); else I.push(i, j, k);
  }
  return { P, N, I };
}

// ---- Cylindre ou cône tronqué, arrondi aux deux bouts
function tour(rt, rb, h, n, ouvert, S) {
  const r = max(abs(S[0]), abs(S[2]));
  const b = min(0.05, 0.2 * max(rt, rb) * r, 0.2 * h * abs(S[1]));
  const br = b / r, bh = b / abs(S[1]);
  const pr = [];
  const pente = (rb - rt) / h;
  if (!ouvert && rt > br) pr.push([0, h / 2, 0, 1], [rt - br, h / 2, 0, 1]);
  pr.push([rt, h / 2 - (rt > br && !ouvert ? bh : 0), 1, pente], [rb, -h / 2 + (rb > br && !ouvert ? bh : 0), 1, pente]);
  if (!ouvert && rb > br) pr.push([rb - br, -h / 2, 0, -1], [0, -h / 2, 0, -1]);
  const P = [], N = [], I = [];
  for (const [q, y, nr, ny] of pr) for (let i = 0; i <= n; i++) {
    const a = (i / n) * PI * 2;
    const l = hypot(nr, ny) || 1;
    P.push(sin(a) * q, y, cos(a) * q);
    N.push((sin(a) * nr) / l, ny / l, (cos(a) * nr) / l);
  }
  for (let j = 0; j < pr.length - 1; j++) for (let i = 0; i < n; i++) {
    const a = j * (n + 1) + i, c = a + n + 1;
    if (pr[j][0] > 1e-6) I.push(a, c, a + 1);
    if (pr[j + 1][0] > 1e-6) I.push(a + 1, c, c + 1);
  }
  return { P, N, I };
}

// ---- Rochers : une boule taillée puis usée. Trois tailles de détail, huit modèles
const ROCS = new Map();
const bruit = (x, y, z) => sin(x * 2.1 + sin(y * 1.7 + 1.3) * 1.3) * cos(z * 2.3 + sin(x * 1.1) * 1.2) * 0.5 + sin(y * 3.7 + z * 2.9 + x) * 0.22;
function roc(d, k) {
  const cle = d * 10 + k;
  let g = ROCS.get(cle);
  if (g) return g;
  const src = new THREE.IcosahedronGeometry(1, d);
  const ps = src.attributes.position.array;
  const vu = new Map(), P = [], I = [];
  // Quelques coups de ciseau : des plans qui coupent la boule
  const plans = [];
  for (let i = 0; i < 9; i++) {
    const y = 1 - (2 * (i + 0.5)) / 9, a = i * 2.4 + k * 1.3, q = Math.sqrt(1 - y * y);
    plans.push([cos(a) * q, y, sin(a) * q, 0.74 + 0.2 * tir(i, k, 3)]);
  }
  for (let i = 0; i < ps.length; i += 3) {
    const key = `${ps[i].toFixed(4)},${ps[i + 1].toFixed(4)},${ps[i + 2].toFixed(4)}`;
    let n = vu.get(key);
    if (n === undefined) {
      n = P.length / 3;
      vu.set(key, n);
      const [x, y, z] = [ps[i], ps[i + 1], ps[i + 2]];
      let r = 1.12;
      for (const [a, b, c, h] of plans) { const u = x * a + y * b + z * c; if (u > 0.05) r = min(r, h / u); }
      r += bruit(x * 2 + k, y * 2, z * 2) * 0.07 + bruit(x * 5 + k, y * 5, z * 5) * 0.03;
      P.push(x * r, y * r, z * r);
    }
    I.push(n);
  }
  const G3 = new THREE.BufferGeometry();
  G3.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  G3.setIndex(I);
  G3.computeVertexNormals();
  g = { P, N: Array.from(G3.attributes.normal.array), I };
  ROCS.set(cle, g);
  return g;
}

// ---- Feuillage. Les feuilles sont tournées vers la caméra (z > 0) et éclairées comme une masse ronde
function feuille(o, cx, cy, cz, ax, ay, az, w, l, nx, ny, nz, clair) {
  // une feuille pliée : pointe, deux bords, attache ; a = direction, nor = lumière
  let bx = ay * nz - az * ny, by = az * nx - ax * nz, bz = ax * ny - ay * nx;
  let q = hypot(bx, by, bz);
  if (q < 1e-3) { bx = 1; by = 0; bz = 0; q = 1; }
  bx *= w / q; by *= w / q; bz *= w / q;
  const k = o.P.length / 3;
  o.P.push(cx, cy, cz, cx + ax * l * 0.45 + bx, cy + ay * l * 0.45 + by, cz + az * l * 0.45 + bz, cx + ax * l * 0.45 - bx, cy + ay * l * 0.45 - by, cz + az * l * 0.45 - bz, cx + ax * l, cy + ay * l, cz + az * l);
  for (let i = 0; i < 4; i++) { o.N.push(nx, ny, nz); o.K.push(clair * (i === 0 ? 0.72 : i === 3 ? 1.12 : 1)); }
  // sens des triangles : vers nous
  if (ax * by - ay * bx < 0) o.I.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
  else o.I.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
  if (DOUBLE) o.I.push(...o.I.slice(-6).reverse());
}
let DOUBLE = false;
export const deuxFaces = (v) => { DOUBLE = v; };

const TOUFFES = new Map();
function touffe(n, k) {
  const cle = `${n}/${k}/${DOUBLE}`;
  let o = TOUFFES.get(cle);
  if (o) return o;
  o = { P: [], N: [], I: [], K: [] };
  const c = roc(1, k % 8), pt = min(1, Math.sqrt(130 / n));
  for (let i = 0; i < c.P.length; i++) { o.P.push(c.P[i] * 0.86); o.N.push(c.N[i]); }
  for (let i = 0; i < c.P.length / 3; i++) o.K.push(0.62);
  o.I.push(...c.I);
  for (let i = 0; i < n; i++) {
    const y = 1 - (2 * (i + 0.5)) / n, a = i * 2.39996 + k, q = Math.sqrt(1 - y * y);
    const x = cos(a) * q, z = sin(a) * q;
    const r = 0.74 + 0.2 * tir(i, k, 1);
    const t = tir(i, k, 2) * 6.28, d = 0.75;
    const ax = x * d + cos(t) * 0.6, ay = y * d - 0.25 + sin(t) * 0.35, az = z * d + sin(t) * 0.6;
    const L = hypot(ax, ay, az);
    feuille(o, x * r, y * r, z * r, ax / L, ay / L, az / L, 0.13 * pt, (0.42 + 0.14 * tir(i, k, 5)) * pt, x, y, z, 0.82 + 0.4 * tir(i, k, 7) + y * 0.12);
  }
  TOUFFES.set(cle, o);
  return o;
}

// Un étage de sapin (cône vert) : des branches qui tombent, chacune avec ses rameaux
const ETAGES = new Map();
function etage(n, k, fin) {
  const cle = `${n}/${k}/${fin}/${DOUBLE}`;
  let o = ETAGES.get(cle);
  if (o) return o;
  o = { P: [], N: [], I: [], K: [] };
  const c = tour(0.02, fin > 3 ? 0.34 : 0.44, 0.9, 9, true, [1, 1, 1]);
  const b = 0;
  for (let i = 0; i < c.P.length; i++) { o.P.push(c.P[i]); o.N.push(c.N[i]); }
  for (let i = 0; i < c.P.length / 3; i++) o.K.push(0.5);
  o.I.push(...c.I.map((i) => i + b));
  for (let e = 0; e < fin; e++) for (let i = 0; i < n; i++) {
    const h = e / fin; // 0 : en bas
    const a = ((i + (e % 2) * 0.5) / n) * PI * 2 + k + tir(i, e, k) * 0.35;
    const x = cos(a), z = sin(a);
    const R0 = 0.28 * (1 - h), y0 = -0.26 + h * 0.8, L = (1 - h * 0.82) * (0.9 + 0.2 * tir(i, e, k + 1));
    const dy = -0.3 * (1 - h * 0.3);
    const m = fin > 3 ? 6 : fin > 2 ? 5 : 3;
    const cl = 0.78 + 0.4 * tir(i, e, k + 2);
    { const q = hypot(L - R0, dy - 0.06); feuille(o, x * R0, y0, z * R0, (x * (L - R0)) / q, (dy - 0.06) / q, (z * (L - R0)) / q, 0.035, q, x * 0.72, 0.62, z * 0.72, cl * 0.6); }
    for (let j = 0; j < m; j++) {
      const u = (j + 0.3) / m, r = R0 + (L - R0) * u, y = y0 + dy * u - 0.06 * u * u;
      for (const s of j === m - 1 ? [0] : [-1, 1]) {
        const an = a + s * (0.95 - u * 0.35), le = (0.36 - u * 0.12) * (1 - h * 0.4);
        const ax = cos(an), az = sin(an), ay = -0.35;
        const q = hypot(ax, ay, az);
        feuille(o, x * r, y, z * r, ax / q, ay / q, az / q, (fin > 3 ? 0.045 : 0.06) * (1 - h * 0.35), le * (s ? 1 : 1.35), x * 0.72, 0.62, z * 0.72, cl * (0.72 + u * 0.5));
      }
    }
  }
  ETAGES.set(cle, o);
  return o;
}

// ---- Le reste passe tel quel, avec plus de côtés quand la pièce est grosse
const FINES = new Map();
function fine(geo, taille) {
  const p = geo.parameters;
  if (geo.type === 'SphereGeometry' && p.phiLength === PI * 2 && p.thetaLength === PI && p.phiStart === 0) {
    const n = taille > 1.4 ? 40 : taille > 0.45 ? 32 : taille > 0.12 ? 16 : 8;
    const w = max(n, p.widthSegments);
    const cle = `s${p.radius}/${w}`;
    let g = FINES.get(cle);
    if (!g) FINES.set(cle, (g = new THREE.SphereGeometry(p.radius, w, (w * 0.7) | 0)));
    return g;
  }
  if (geo.type === 'TorusGeometry' && taille > 0.3) {
    const cle = `t${p.radius}/${p.tube}/${p.arc}/${max(p.tubularSegments, 36)}`;
    let g = FINES.get(cle);
    if (!g) FINES.set(cle, (g = new THREE.TorusGeometry(p.radius, p.tube, max(p.radialSegments, 12), max(p.tubularSegments, 36), p.arc)));
    return g;
  }
  return geo;
}

const CONG = new Map();
function congere(n, k) {
  const cle = n * 10 + k;
  let g = CONG.get(cle);
  if (g) return g;
  const s = new THREE.SphereGeometry(1, n, (n * 0.6) | 0);
  const P = s.attributes.position.array;
  for (let i = 0; i < P.length; i += 3) {
    const [x, y, z] = [P[i], P[i + 1], P[i + 2]];
    const r = 1 + bruit(x * 1.6 + k * 3, y * 1.6, z * 1.6) * 0.2 + bruit(x * 3.7, y * 3.7 + k, z * 3.7) * 0.06;
    P[i] = x * r; P[i + 1] = y * r; P[i + 2] = z * r;
  }
  s.computeVertexNormals();
  // la couture de la boule : mêmes normales des deux côtés
  const N = s.attributes.normal.array, w = n + 1;
  for (let j = 0; j <= ((n * 0.6) | 0); j++) for (let e = 0; e < 3; e++) { const a = j * w * 3 + e, b = (j * w + n) * 3 + e; N[a] = N[b] = (N[a] + N[b]) / 2; }
  g = lis(s);
  CONG.set(cle, g);
  return g;
}

const brute = new WeakMap();
const lis = (geo) => {
  let o = brute.get(geo);
  if (o) return o;
  const a = geo.attributes;
  if (!a.normal) geo.computeVertexNormals();
  const n = a.position.count;
  o = { P: a.position.array, N: geo.attributes.normal.array, I: geo.index ? geo.index.array : Array.from({ length: n }, (_, i) => i) };
  brute.set(geo, o);
  return o;
};
const eclate = ({ P, N, I }, facettes) => {
  const p = [], n = [], i = [];
  for (let k = 0; k < I.length; k++) { const v = I[k] * 3; p.push(P[v], P[v + 1], P[v + 2]); n.push(N[v], N[v + 1], N[v + 2]); i.push(k); }
  return { P: p, N: n, I: i, facettes };
};

const plein = (p) => (p.thetaLength === undefined || abs(p.thetaLength - PI * 2) < 1e-6) && !(p.heightSegments > 1);

// Une pièce : [géométrie, couleur ou fonction(x, y, z), position, échelle, rotation, facettes, matière ou { m, e, brut }]
export function merge(parts) {
  const pos = [], nor = [], col = [], mat = [], idx = [];
  const c = new THREE.Color();
  for (const [geo, color, p = [0, 0, 0], s = 1, r = [0, 0, 0], flat = false, plus] of parts) {
    const S = Array.isArray(s) ? s : [s, s, s];
    const o = plus === undefined ? {} : typeof plus === 'string' ? { m: plus } : plus;
    const fn = typeof color === 'function';
    const ty = geo.type, pr = geo.parameters || {};
    const taille = max(abs(S[0]), abs(S[1]), abs(S[2]));
    const petit = min(abs(S[0]), abs(S[1]), abs(S[2]));
    const vue = taille / (1 + max(0, -p[2] - 4) / 14); // taille apparente
    const type = ty === 'BoxGeometry' ? 'boite' : ty === 'CylinderGeometry' ? 'cyl' : ty === 'ConeGeometry' ? 'cone' : ty === 'IcosahedronGeometry' ? 'roc' : ty === 'SphereGeometry' ? 'sphere' : 'autre';
    let genre = o.m !== undefined ? G[o.m] : fn ? matiere(type, color(0, 0, 0), S) : matiere(type, color, S);
    let g;
    const k = floor(tir(p[0], p[1], p[2]) * 8);
    const nat = THEME && NATURE.has(genre) && (type !== 'sphere' || !intacte(geo));
    if (o.brut) g = lis(geo);
    else if (type === 'boite' && pr.width === 1 && pr.height === 1 && pr.depth === 1 && !fn && intacte(geo) && vue > 0.05 && petit > 0.004) g = boite(S, o.b);
    else if (type === 'roc' && THEME && genre === G.feuille) g = touffe(vue > 2 ? 300 : vue > 1.1 ? 200 : vue > 0.5 ? 110 : vue > 0.2 ? 60 : vue > 0.09 ? 26 : 12, k);
    else if (type === 'roc' && pr.detail === 0 && THEME) g = roc(vue > 0.35 ? 3 : vue > 0.09 ? 2 : 1, k);
    else if (type === 'cone' && THEME && (genre === G.feuille || o.f === 'etage') && abs(S[0]) > 0.1) g = etage(vue > 0.95 ? 21 : vue > 0.6 ? 15 : vue > 0.3 ? 11 : 8, o.k ?? k, vue > 0.95 ? 5 : vue > 0.3 ? 3 : 2);
    else if ((type === 'cyl' || type === 'cone') && plein(pr) && !fn && intacte(geo) && !(flat && pr.radialSegments <= 6) && pr.radialSegments > 4) {
      const R = max(pr.radiusTop ?? 0, pr.radiusBottom ?? pr.radius);
      g = tour(pr.radiusTop ?? 0, pr.radiusBottom ?? pr.radius, pr.height, max(pr.radialSegments, vue * R > 1 ? 44 : vue * R > 0.3 ? 26 : vue * R > 0.07 ? 16 : 9), pr.openEnded, S);
    } else if (nat && (type !== 'boite' || !intacte(geo)) && (fn || flat || type === 'autre' || !intacte(geo)) && !(pr.radialSegments <= 4 && plein(pr))) g = doux(geo, genre === G.glace ? 0.86 : genre === G.feuille ? 0.7 : 0.35);
    else if (type === 'sphere' && genre === G.neige && !fn && THEME) g = congere(vue > 0.6 ? 34 : vue > 0.2 ? 22 : 12, k);
    else g = lis(intacte(geo) ? fine(geo, vue) : geo);
    const refait = g.K || g === ROCS.get(3 * 10 + k) || g === ROCS.get(2 * 10 + k) || g === ROCS.get(10 + k);
    if (g.fondu || (fn && g.K)) ;
    else if (fn) g = Object.assign(eclate(g, flat && !refait), { K: g.K });
    else if (flat && !refait && !g.boite) g = type === 'boite' ? g : eclate(g, true);

    M4.compose(VP.set(...p), Q.setFromEuler(E.set(r[0], r[1], r[2], r[3] || 'XYZ')), VS.set(...S));
    N3.getNormalMatrix(M4);
    const b = pos.length / 3;
    const n = g.P.length / 3;
    if (!fn) c.set(color);
    const cr = c.r, cg = c.g, cb = c.b;
    // Sens du fil (bois, écorce) : le long de la pièce
    let axe = 0;
    if (genre === G.bois || genre === G.metal || genre === G.ecorce) {
      let best = -1;
      for (let a = 0; a < 3; a++) {
        X.setFromMatrixColumn(M4, a);
        const L = X.length();
        if (L > best * 1.01) { best = L; axe = abs(X.y) >= max(abs(X.x), abs(X.z)) ? 0 : abs(X.x) >= abs(X.z) ? 1 : 2; }
      }
    }
    const loin = max(0, -p[2] - 8);
    const ech = o.e || 1 / (1 + loin / 16);
    const code = genre + 32 * axe, dec = tir(p[0] + 3, p[1], p[2]) * (genre === G.neige || genre === G.herbe ? 0 : 7);
    for (let i = 0; i < n; i++) {
      const v = i * 3;
      V.set(g.P[v], g.P[v + 1], g.P[v + 2]).applyMatrix4(M4);
      W.set(g.N[v], g.N[v + 1], g.N[v + 2]);
      if (g.K) W.applyQuaternion(Q).normalize(); else W.applyMatrix3(N3).normalize();
      pos.push(V.x, V.y, V.z);
      nor.push(W.x, W.y, W.z);
      mat.push(code, ech, dec);
      if (fn) {
        const t = v - (v % 9), q = g.K ? g.K[i] : 1;
        if (g.fondu || g.K) c.set(color(g.P[v], g.P[v + 1], g.P[v + 2]));
        else c.set(color((g.P[t] + g.P[t + 3] + g.P[t + 6]) / 3, (g.P[t + 1] + g.P[t + 4] + g.P[t + 7]) / 3, (g.P[t + 2] + g.P[t + 5] + g.P[t + 8]) / 3));
        col.push(c.r * q, c.g * q, c.b * q);
      } else {
        const q = g.K ? g.K[i] : 1;
        col.push(cr * q, cg * q, cb * q);
      }
    }
    const inv = M4.determinant() < 0;
    for (let i = 0; i < g.I.length; i += 3) {
      const a = b + g.I[i], d = b + g.I[i + (inv ? 2 : 1)], e = b + g.I[i + (inv ? 1 : 2)];
      idx.push(a, d, e);
      if (g.facettes) {
        const A = a * 3, D = d * 3, F = e * 3;
        const ux = pos[D] - pos[A], uy = pos[D + 1] - pos[A + 1], uz = pos[D + 2] - pos[A + 2], vx = pos[F] - pos[A], vy = pos[F + 1] - pos[A + 1], vz = pos[F + 2] - pos[A + 2];
        let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        const l = hypot(nx, ny, nz) || 1;
        nx /= l; ny /= l; nz /= l;
        for (const j of [A, D, F]) { nor[j] = nx; nor[j + 1] = ny; nor[j + 2] = nz; }
      }
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  out.setAttribute('mati', new THREE.Float32BufferAttribute(mat, 3));
  out.setIndex(idx);
  return out;
}

// ---- Un vrai sapin : tronc et étages de branches (la neige vient du dépôt du niveau)
export function sapin(out, x, y, z, s, k, { verts = ['#1c5f43', '#237350', '#2b855c', '#36976a'], etages = 6 } = {}) {
  out.push([new THREE.CylinderGeometry(0.5, 1, 1, 12), '#5d3d2a', [x, y + 0.42 * s, z], [0.17 * s, 0.95 * s, 0.17 * s], [0, k, 0], false, 'ecorce']);
  for (let i = 0; i < etages; i++) {
    const u = i / (etages - 1);
    const r = (1.32 - u * 0.98) * s, h = (1.25 - u * 0.25) * s, cy = y + (0.98 + u * 2.55) * s;
    out.push([CONE, verts[floor(u * (verts.length - 0.01))], [x, cy, z], [r, h, r], [0, i * 1.7 + k + x, 0], true, 'feuille']);
  }
}
const CONE = new THREE.ConeGeometry(1, 1, 9);
