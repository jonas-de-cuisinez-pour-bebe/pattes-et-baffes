// Petit sculpteur : des volumes simples fondus en une seule peau (réseau de surface), avec couleurs et ombres douces
// peintes sur les points. Tout est calculé ici, une fois ; le jeu ne fait que lire le résultat.
const { hypot, min, max, abs, sqrt, sin, cos, exp, floor } = Math;
const lim = (v, a, b) => max(a, min(b, v));
const pas = (a, b, x) => { const t = lim((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// ---- Volumes : (x, y, z) → distance signée
const tourne = (r, f) => {
  if (!r) return f;
  const [a, b, c] = r, ca = cos(a), sa = sin(a), cb = cos(b), sb = sin(b), cc = cos(c), sc = sin(c);
  return (x, y, z) => { // l'inverse de Rx·Ry·Rz
    let y1 = ca * y + sa * z, z1 = -sa * y + ca * z;
    let x2 = cb * x - sb * z1, z2 = sb * x + cb * z1;
    return f(cc * x2 + sc * y1, -sc * x2 + cc * y1, z2);
  };
};
export const oeuf = (p, r, rot) => {
  const [a, b, c] = Array.isArray(r) ? r : [r, r, r];
  const f = tourne(rot, (x, y, z) => { const k0 = hypot(x / a, y / b, z / c), k1 = hypot(x / (a * a), y / (b * b), z / (c * c)); return k1 < 1e-9 ? -min(a, b, c) : (k0 * (k0 - 1)) / k1; });
  return (x, y, z) => f(x - p[0], y - p[1], z - p[2]);
};
export const boite = (p, h, r = 0.02, rot) => {
  const f = tourne(rot, (x, y, z) => { const a = abs(x) - h[0] + r, b = abs(y) - h[1] + r, c = abs(z) - h[2] + r; return hypot(max(a, 0), max(b, 0), max(c, 0)) + min(max(a, b, c), 0) - r; });
  return (x, y, z) => f(x - p[0], y - p[1], z - p[2]);
};
// Disque arrondi, axe y ; ez écrase la profondeur
export const disque = (p, R, h, r, rot, ez = 1) => {
  const f = tourne(rot, (x, y, z) => { const a = hypot(x, z / ez) - R + r, b = abs(y) - h + r; return hypot(max(a, 0), max(b, 0)) + min(max(a, b), 0) - r; });
  return (x, y, z) => f(x - p[0], y - p[1], z - p[2]);
};
export const anneau = (p, R, r, rot, ez = 1) => {
  const f = tourne(rot, (x, y, z) => hypot(hypot(x, z / ez) - R, y) - r);
  return (x, y, z) => f(x - p[0], y - p[1], z - p[2]);
};
// Tube courbe : [[x, y, z, rayon], …], adouci entre les points ; plat = [ex, ey, ez] pour l'aplatir
export const tube = (pts, n = 5) => {
  const L = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[min(pts.length - 1, i + 2)];
    for (let j = 0; j < n; j++) { const t = j / n; L.push([0, 1, 2, 3].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t))); }
  }
  L.push(pts[pts.length - 1]);
  for (const q of L) q[3] = max(q[3], 0.004);
  return (x, y, z) => {
    let m = 1e9;
    for (let i = 0; i < L.length - 1; i++) {
      const a = L[i], b = L[i + 1], ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = x - a[0], vy = y - a[1], vz = z - a[2];
      const h = lim((vx * ux + vy * uy + vz * uz) / (ux * ux + uy * uy + uz * uz || 1), 0, 1);
      m = min(m, hypot(vx - ux * h, vy - uy * h, vz - uz * h) - a[3] - (b[3] - a[3]) * h);
    }
    return m;
  };
};
export const gx = (f) => (x, y, z) => f(abs(x), y, z); // les deux côtés d'un coup, en x
export const gz = (f) => (x, y, z) => f(x, y, abs(z)); // ou en z
export const aplati = (f, p, e) => (x, y, z) => f(p[0] + (x - p[0]) / e[0], p[1] + (y - p[1]) / e[1], p[2] + (z - p[2]) / e[2]) * min(...e);

const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const srgb = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
const rgb = (h) => [1, 3, 5].map((i) => lin(parseInt(h.slice(i, i + 2), 16) / 255));

// S = { pas, v: [[volume, couleur, fondu]], creux: [[volume, couleur, fondu]], peint: [[région, couleur, flou]], relief, ombre }
export function sculpte(S) {
  const V = S.v.map(([d, c, k = 0.05]) => ({ d, c: typeof c === 'function' ? c : ((q) => () => q)(rgb(c)), k }));
  const X = (S.creux || []).map(([d, c, k = 0.02]) => ({ d, c: c && rgb(c), k }));
  const T = (S.peint || []).map(([d, c, s = 0.02]) => ({ d, c: rgb(c), s }));
  const D = (x, y, z) => {
    let d = 1e9;
    for (const p of V) {
      const q = p.d(x, y, z);
      const h = max(p.k - abs(d - q), 0) / p.k;
      d = min(d, q) - (d > 1e8 ? 0 : h * h * h * p.k * (1 / 6));
    }
    if (S.relief) d += S.relief(x, y, z);
    for (const p of X) { const q = -p.d(x, y, z), h = max(p.k - abs(d - q), 0) / p.k; d = max(d, q) + h * h * h * p.k * (1 / 6); }
    return d;
  };
  // La boîte : on part large, puis on resserre
  const e = S.pas;
  const B = S.boite || (() => {
    const lo = [9, 9, 9], hi = [-9, -9, -9], g = 0.12;
    for (let x = -3; x <= 3; x += g) for (let y = -3; y <= 3.6; y += g) for (let z = -3; z <= 3; z += g) if (D(x, y, z) < g) { lo[0] = min(lo[0], x); lo[1] = min(lo[1], y); lo[2] = min(lo[2], z); hi[0] = max(hi[0], x); hi[1] = max(hi[1], y); hi[2] = max(hi[2], z); }
    return [lo.map((v) => v - g), hi.map((v) => v + g)];
  })();
  const N = [0, 1, 2].map((i) => Math.ceil((B[1][i] - B[0][i]) / e) + 2);
  const [nx, ny, nz] = N, F = new Float32Array(nx * ny * nz);
  const id = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) F[id(i, j, k)] = D(B[0][0] + i * e, B[0][1] + j * e, B[0][2] + k * e);
  const vi = new Int32Array(nx * ny * nz).fill(-1), P = [];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let n = 0, a = 0, b = 0, c = 0, m = 0;
    const f = []; for (let q = 0; q < 8; q++) { f[q] = F[id(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2))]; if (f[q] < 0) m |= 1 << q; }
    if (!m || m === 255) continue;
    for (let q = 0; q < 8; q++) for (const o of [1, 2, 4]) if (!(q & o)) { const r = q | o; if ((f[q] < 0) !== (f[r] < 0)) { const t = f[q] / (f[q] - f[r]); a += (q & 1) + (o === 1 ? t : 0); b += ((q >> 1) & 1) + (o === 2 ? t : 0); c += (q >> 2) + (o === 4 ? t : 0); n++; } }
    vi[id(i, j, k)] = P.length;
    P.push([B[0][0] + (i + a / n) * e, B[0][1] + (j + b / n) * e, B[0][2] + (k + c / n) * e]);
  }
  const I = [];
  const quad = (a, b, c, d, inv) => (inv ? I.push(a, c, b, a, d, c) : I.push(a, b, c, a, c, d));
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = F[id(i, j, k)] < 0;
    if (s !== F[id(i + 1, j, k)] < 0) quad(vi[id(i, j - 1, k - 1)], vi[id(i, j, k - 1)], vi[id(i, j, k)], vi[id(i, j - 1, k)], !s);
    if (s !== F[id(i, j + 1, k)] < 0) quad(vi[id(i - 1, j, k - 1)], vi[id(i - 1, j, k)], vi[id(i, j, k)], vi[id(i, j, k - 1)], !s);
    if (s !== F[id(i, j, k + 1)] < 0) quad(vi[id(i - 1, j - 1, k)], vi[id(i, j - 1, k)], vi[id(i, j, k)], vi[id(i - 1, j, k)], !s);
  }
  const h = e * 0.35, NO = [], CO = [];
  const grad = (x, y, z) => { const a = D(x + h, y, z) - D(x - h, y, z), b = D(x, y + h, z) - D(x, y - h, z), c = D(x, y, z + h) - D(x, y, z - h), l = hypot(a, b, c) || 1; return [a / l, b / l, c / l, l / (2 * h)]; };
  const R = S.portee || 0.16;
  for (const p of P) {
    // Le point se pose pile sur la surface
    for (let i = 0; i < 2; i++) { const g = grad(...p), d = lim(D(...p) / max(g[3], 0.5), -e * 0.4, e * 0.4); p[0] -= g[0] * d; p[1] -= g[1] * d; p[2] -= g[2] * d; }
    const g = grad(...p);
    NO.push(g.slice(0, 3));
    const ds = V.map((v) => v.d(...p)), dm = min(...ds), fl = S.flou || 0.012;
    let c = [0, 0, 0], w = 0;
    V.forEach((v, i) => { const q = exp(-(ds[i] - dm) / fl); if (q < 0.01) return; const o = v.c(...p); w += q; for (let a = 0; a < 3; a++) c[a] += o[a] * q; });
    c = c.map((v) => v / w);
    for (const t of T) { const q = 1 - pas(-t.s, t.s, t.d(...p)); c = c.map((v, a) => v + (t.c[a] - v) * q); }
    for (const x of X) if (x.c) { const q = 1 - pas(0.002, 0.002 + max(0.008, e * 0.6), x.d(...p)); c = c.map((v, a) => v + (x.c[a] - v) * q); }
    // Ombre des creux : ce qui manque de vide devant la peau
    let o = 0, u = 1;
    for (let i = 1; i <= 5; i++) { const l = (R * i) / 5; o += (l - max(0, D(p[0] + g[0] * l, p[1] + g[1] * l, p[2] + g[2] * l))) * u; u *= 0.72; }
    const om = lim(1 - (S.ombre ?? 1) * 0.9 * (o / R), 0.32, 1);
    CO.push(c.map((v, a) => v * om ** [0.85, 1.05, 1.1][a]));
  }
  return { P, NO, CO, I };
}

// Seize bits par coordonnée, huit par normale et par couleur
export function emballe({ P, NO, CO, I }) {
  const lo = [0, 1, 2].map((a) => min(...P.map((p) => p[a]))), sp = [0, 1, 2].map((a) => max(...P.map((p) => p[a])) - lo[a]);
  const n = P.length;
  if (n > 65535) throw new Error('trop de points');
  const b = Buffer.alloc(n * 12 + I.length * 2);
  P.forEach((p, i) => {
    for (let a = 0; a < 3; a++) { b.writeUInt16LE(Math.round(((p[a] - lo[a]) / sp[a]) * 65535), i * 6 + a * 2); b.writeInt8(Math.round(NO[i][a] * 127), n * 6 + i * 3 + a); b.writeUInt8(Math.round(lim(srgb(CO[i][a]), 0, 1) * 255), n * 9 + i * 3 + a); }
  });
  I.forEach((v, i) => b.writeUInt16LE(v, n * 12 + i * 2));
  return { n, i: I.length, lo: lo.map((v) => +v.toFixed(5)), sp: sp.map((v) => +v.toFixed(5)), b: b.toString('base64') };
}
