// La Planète de Noé, d'après son dessin : une planète bleue cabossée avec de grandes dents dessous, cinq points
// rouges qui brûlent, un extraterrestre violet à tête quadrillée, des boules marron et une étoile filante.
// Les règles (ce qui tombe, ce qui tourne) sont dans space.js ; ici on ne fait que dessiner.

import { objet } from './beau/formes.js';
import * as THREE from '../vendor/three.module.min.js';
import { peinture } from './beau/matieres.js';
import { merge, makeCrowd, makeMotes, paintMat } from './details.js';

const REDUCED = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const rng = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const BOX = new THREE.BoxGeometry(1, 1, 1);
const ROCK = new THREE.IcosahedronGeometry(1, 0);
const BALL = new THREE.SphereGeometry(1, 14, 10);
const CONE5 = new THREE.ConeGeometry(1, 1, 5);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 9);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const TOP = '#b4f0ff';
const BLUES = ['#2f63bb', '#3f7fd6', '#5a9cec', '#7cbcfa'];
const BACK = ['#2b55a8', '#3563bb', '#4074cf', '#5088de'];

// Le contour du dessin de Noé, ramené aux mesures du niveau
const OUTLINE = [
  [-13, 5.1], [-10.1, 5.6], [-6.3, 8.6], [-5.6, 7.7], [-4.5, 9.6], [-3.1, 10.1], [-0.3, 9.1], [1.6, 9.4], [2.3, 10.4], [2.7, 9.5], [5.4, 10], [6, 10.5],
  [10.1, 10], [11, 10.1], [10.9, 9.2], [9.8, 8.1], [8.5, 7.7], [8.1, 6.6], [9.8, 7], [10.9, 5.3], [12.9, 5.5], [13.3, 4.4], [12, 3.7], [10.1, 4.4],
  [8.4, 1.2], [7.2, 1], [6.3, 2.4], [5.8, 1.6], [3.7, -0.4], [2.9, -5], [1.4, -6.2], [-1.2, -1.6], [-3.8, -5.8], [-4.9, -6.2], [-5.6, -0.8], [-10.8, -4.4],
  [-10.3, 1.1], [-11.8, 1.1], [-12.9, 2.7], [-12.4, 3],
];
function inside(x, y) {
  let c = false;
  for (let i = 0, j = OUTLINE.length - 1; i < OUTLINE.length; j = i++) {
    const [xi, yi] = OUTLINE[i], [xj, yj] = OUTLINE[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}
function edge(x, y) {
  let d = 99;
  for (let i = 0, j = OUTLINE.length - 1; i < OUTLINE.length; j = i++) {
    const [ax, ay] = OUTLINE[j], [bx, by] = OUTLINE[i];
    const t = clamp(((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2), 0, 1);
    d = Math.min(d, Math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay)));
  }
  return d;
}
const CRATERS = [[-9.6, 3.2, 1.1], [-3.6, 6.1, 1.3], [0.2, 6.4, 0.8], [8.9, 3.4, 0.9], [4.6, 2.4, 0.9], [-7.4, 0.2, 1.2], [6.9, 8.9, 0.7], [0.6, 1.9, 0.7], [-4.7, -3, 0.8], [1.8, -3.6, 0.7], [-1.2, 9, 0.5]];

// Un morceau de roche : dessus plat exact, dessous cabossé qui se resserre
function chunkGeo(w, h, d, seed, point = 0.55) {
  const g = new THREE.BoxGeometry(1, 1, 1, Math.max(4, Math.round(w * 1.5)), 4, 4);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const t = 0.5 - y; // 0 en haut, 1 en bas
    const k = 1 - point * t ** 1.4;
    const n = t > 0.01 ? 0.14 * Math.sin(x * w * 2.3 + seed) + 0.12 * Math.sin(z * 9 + seed * 2 + y * 7) : 0;
    p.setXYZ(i, x * w * k * (1 + n * 0.4 * (w < 8 ? 1 : 0.3)), -t * h * (1 + n * 1.6 + 0.25 * Math.cos(x * 3)), z * d * k * (1 + n));
  }
  return g;
}
const rock = (h, s) => (x, y, z) => BLUES[clamp(Math.floor((1 + y / h) * 3.2 + 0.5 * Math.sin(x * 5 + s) + 0.4 * Math.sin(z * 6 + y * 4)), 0, 3)];

// Les pièces d'un point rouge : un œuf de braise cerclé de bleu foncé, comme sur le dessin
function hotParts(x, y, hw, solid, glow, R) {
  solid.push([new THREE.TorusGeometry(1, 0.17, 6, 18), '#173a7c', [x, y + 0.03, 0.1], [hw + 0.1, 0.85, 1], [-Math.PI / 2, 0, 0]]);
  glow.push([BALL, (a, b) => (b > 0.93 ? '#ff6a4a' : '#ff1f1f'), [x, y + 0.01, 0.1], [hw, 0.24, 0.8]]);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    glow.push([CONE5, i % 2 ? '#ff3a22' : '#ff8a3a', [x + Math.cos(a) * hw * 0.5, y + 0.3, 0.1 + Math.sin(a) * 0.4], [0.075, 0.26 + R() * 0.2, 0.075]]);
  }
}

function makeAlien(...a) { return objet(makeAlien0)(...a); }
function makeAlien0() {
  const g = new THREE.Group();
  const p = [];
  const V = '#9b4dff';
  const D = '#5f1fc0';
  // Tête ronde quadrillée
  p.push([new THREE.SphereGeometry(1, 16, 12), (x, y, z) => ((Math.floor((Math.atan2(z, x) / Math.PI + 1) * 8) + Math.floor((Math.asin(clamp(y, -1, 1)) / Math.PI + 0.5) * 12)) % 2 ? V : '#7a30e0'), [0, 0.86, 0], [0.4, 0.36, 0.36]]);
  p.push([CYL, V, [0, 0.38, 0], [0.2, 0.36, 0.18]]);
  for (const s of [-1, 1]) {
    p.push([BOX, D, [0, 0.4, 0.17], [0.05, 0.36, 0.05], [0, 0, s * 0.7]]); // le X sur le ventre
    p.push([BALL, D, [s * 0.17, 0.09, 0.05], [0.18, 0.1, 0.22]]);
    p.push([CYL, D, [s * 0.18, 1.28, 0], [0.025, 0.3, 0.025], [0, 0, -s * 0.35]]);
    p.push([BALL, '#c8ff5a', [s * 0.24, 1.45, 0], 0.075]);
    p.push([BALL, '#ffffff', [s * 0.15, 0.9, 0.29], [0.12, 0.15, 0.09]]);
    p.push([BALL, '#1b0b3a', [s * 0.15, 0.89, 0.365], [0.055, 0.08, 0.03]]);
    p.push([CYL, V, [s * 0.28, 0.42, 0], [0.05, 0.28, 0.05], [0, 0, s * 0.8]]);
  }
  p.push([BOX, '#1b0b3a', [0, 0.68, 0.32], [0.16, 0.035, 0.05]]);
  g.add(new THREE.Mesh(merge(p), paintMat));
  return g;
}

function starShape(r, k) {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 + Math.PI / 2;
    const q = i % 2 ? r * k : r;
    s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q);
  }
  return s;
}

export function makeSpace(S) {
  const g = new THREE.Group();
  const R = rng(1951);
  const parts = [];

  // ---- La planète, derrière : la silhouette du dessin, bombée et trouée de cratères
  const sh = new THREE.Shape(OUTLINE.map(([x, y]) => new THREE.Vector2(x, y)));
  const slab = new THREE.ExtrudeGeometry(sh, { depth: 3.4, bevelEnabled: true, bevelSize: 0.25, bevelThickness: 0.5, bevelSegments: 1 });
  parts.push([slab, (x, y) => BACK[clamp(Math.floor((y + 6) / 5), 0, 3)], [0, 0, -8.4], 1, [0, 0, 0], true]);
  const N = 0.62;
  const relief = [];
  const pz = (x, y) => {
    const d = inside(x, y) ? edge(x, y) : 0;
    let z = -5.1 + 2.3 * Math.sqrt(Math.min(1, d / 3.4)) + (d > 0.3 ? 0.13 * Math.sin(x * 1.7 + y) + 0.13 * Math.sin(y * 2.1 - x * 0.8) : 0);
    for (const [cx, cy, r] of CRATERS) {
      const q = Math.hypot(x - cx, y - cy) / r;
      if (q < 1.35) z += q < 0.85 ? -0.5 : 0.16 * (1.35 - q) * 2;
    }
    return z;
  };
  for (let x = -13.4; x < 13.6; x += N) {
    for (let y = -6.4; y < 10.8; y += N) {
      const c = [[x, y], [x + N, y], [x + N, y + N], [x, y + N]];
      if (!c.every(([a, b]) => inside(a, b))) continue;
      // Points un peu bousculés, pour une roche et pas un damier
      const [a, b, d, e] = c.map(([u, v]) => {
        const m = edge(u, v) > 0.6 ? 0.2 : 0;
        const p = u + m * Math.sin(u * 7.1 + v * 3.7);
        const q = v + m * Math.sin(v * 6.3 - u * 4.9);
        return [p, q, pz(p, q)];
      });
      relief.push(...a, ...b, ...d, ...a, ...d, ...e);
    }
  }
  const rg = new THREE.BufferGeometry();
  rg.setAttribute('position', new THREE.Float32BufferAttribute(relief, 3));
  rg.computeVertexNormals();
  parts.push([rg, (x, y) => {
    for (const [cx, cy, r] of CRATERS) if (Math.hypot(x - cx, y - cy) < r * 0.85) return BACK[0];
    return BACK[clamp(Math.floor((y + 7) / 5.2 + 0.4 * Math.sin(x * 2.1 + y * 1.3)), 0, 3)];
  }]);

  // La planète du fond ne reçoit pas d'ombres : plus claire, et deux fois moins de travail pour la carte graphique
  g.add(new THREE.Mesh(merge(parts), paintMat));
  parts.length = 0;

  // ---- Le cœur, qui ne tombe jamais, et ses dents
  const C = S.blocks[0];
  const cw = C.R - C.L;
  const glow = [];
  const top = (x, y, w, d) => {
    parts.push([BOX, TOP, [x, y - 0.06, 0], [w, 0.12, d]]);
  };
  parts.push([chunkGeo(cw - 0.1, 1.5, 3.3, 3, 0.2), rock(1.5, 3), [0, -0.11, 0], 1, [0, 0, 0], true]);
  top(0, 0, cw, 3.35);
  for (const [x, l, r] of [[-4.6, 4.6, 1.5], [-2.2, 3, 1.1], [0.4, 2.4, 0.9], [2.5, 4.9, 1.6], [4.9, 2.7, 1.1]]) parts.push([new THREE.ConeGeometry(1, 1, 7, 3), (a, b) => BLUES[clamp(Math.floor((b + 0.5) * 3.2), 0, 3)], [x, -1 - l / 2, -1.9], [r, l, 1.1], [Math.PI, x, 0], true]);
  for (let i = 0; i < 16; i++) parts.push([ROCK, BLUES[1 + (i % 3)], [C.L + 0.5 + R() * (cw - 1), 0.02, -1.45 - R() * 0.1], 0.12 + R() * 0.2, [i, R() * 3, 0], true]);
  // Le trou de l'extraterrestre, au milieu
  parts.push([new THREE.TorusGeometry(1, 0.2, 6, 16), '#5f1fc0', [0, 0.01, -1.05], [0.6, 0.42, 0.5], [-Math.PI / 2, 0, 0]]);
  parts.push([CYL, '#120a2c', [0, 0.005, -1.05], [0.52, 0.02, 0.36]]);
  const H = S.space.hots;
  for (const h of H) if (h.y === 0) hotParts(h.x, 0, h.hw, parts, glow, R);

  // ---- Au loin : une planète à anneau, deux lunes, des cailloux qui flottent
  const far = [];
  const stripe = (c) => (x, y) => c[Math.floor((y + 1) * 4.5) % c.length];
  const B24 = new THREE.SphereGeometry(1, 26, 18);
  far.push([B24, stripe(['#f3b06a', '#e08a55', '#ffd08f']), [-42, 24, -90], 11, [0, 0, 0.35]]);
  far.push([new THREE.TorusGeometry(1.7, 0.16, 2, 48), '#ffe1ad', [-42, 24, -90], [11, 11, 1.5], [1.25, 0.32, 0]]);
  far.push([B24, stripe(['#f2a0c8', '#dc7fb4']), [48, 6, -100], 7, [0.2, 0, -0.4]]);
  far.push([B24, stripe(['#8fe0c0', '#6cc7a8']), [30, 37, -110], 4.5, [0, 0, 0.8]]);
  for (let i = 0; i < 26; i++) {
    const s = i % 2 ? 1 : -1;
    far.push([ROCK, ['#6a5aa8', '#4c4590', '#8a78c4'][i % 3], [s * (18 + R() * 26), -14 + R() * 44, -16 - R() * 34], [0.5 + R() * 1.4, 0.4 + R(), 0.6 + R()], [i, i * 2, 0], true]);
  }
  g.add(new THREE.Mesh(merge(far), peinture({ vertexColors: true, fog: false })));

  const solid = new THREE.Mesh(merge(parts), paintMat);
  solid.receiveShadow = true;
  g.add(solid);
  const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, toneMapped: false });
  g.add(new THREE.Mesh(merge(glow), glowMat));

  // ---- Les bouts qui se détachent : chacun son maillage, pour pouvoir tomber
  const crackMat = new THREE.MeshBasicMaterial({ color: '#ffb35c', fog: false });
  const chunks = [];
  S.surf.forEach((s, i) => {
    if (!s.soft || s.star) return;
    const w = s.R - s.L;
    const cx = (s.L + s.R) / 2;
    const h = 0.9 + Math.min(0.9, w * 0.16);
    const q = [];
    const gl = [];
    // La masse de roche reste derrière les combattants : devant, seule une dalle mince, pour ne jamais les cacher
    q.push([chunkGeo(w - 0.06, h, 2.1, i * 1.7, 0.6), rock(h, i), [0, -0.11, -1.75], 1, [0, 0, 0], true]);
    q.push([chunkGeo(w - 0.04, 0.3, 2.3, i * 2.3, 0.12), BLUES[2], [0, -0.11, -0.1], 1, [0, 0, 0], true]);
    q.push([BOX, TOP, [0, -0.06, -0.1], [w, 0.12, 2.3]]);
    q.push([BOX, '#e6fbff', [0, -0.055, 1.07], [w + 0.03, 0.12, 0.06]]);
    // Petites pointes et cailloux au fond, comme les bosses du dessin
    for (let k = 0; k < w * 1.4; k++) q.push([k % 3 ? ROCK : CONE5, BLUES[1 + (k % 3)], [(R() - 0.5) * (w - 0.5), k % 3 ? 0.03 : 0.2, -1.05 - R() * 0.3], k % 3 ? 0.1 + R() * 0.16 : [0.16, 0.5 + R() * 0.3, 0.16], [k % 3 ? k : 0, k, 0], true]);
    for (const p of H) if (Math.abs(p.y - s.y) < 0.01 && p.x > s.L && p.x < s.R) hotParts(p.x - cx, 0, p.hw, q, gl, R);
    const G = new THREE.Group();
    const m = new THREE.Mesh(merge(q), paintMat);
    m.castShadow = m.receiveShadow = true;
    G.add(m);
    if (gl.length) G.add(new THREE.Mesh(merge(gl), glowMat));
    // Fissures : un éclair orange sur la tranche, visible quand ça craque
    const cr = [];
    for (let k = 0; k < 5; k++) {
      const x = (k / 4 - 0.5) * w * 0.7;
      for (let j = 0; j < 3; j++) cr.push([BOX, '#fff', [x + (j % 2 ? 0.1 : -0.06), -0.16 - j * 0.24, j ? -0.62 - j * 0.1 : 1.1], [0.06, 0.3, 0.05], [0, 0, j % 2 ? 0.6 : -0.6]]);
      cr.push([BOX, '#fff', [x, 0.012, 0.1 + (k % 2) * 0.4], [0.06, 0.01, 1.1], [0, (k - 2) * 0.3, 0]]);
    }
    const crack = new THREE.Mesh(merge(cr), crackMat);
    G.add(crack);
    G.position.set(cx, s.y, 0);
    g.add(G);
    chunks.push({ i, G, crack, cx, y: s.y });
  });

  // ---- L'étoile filante : couchée vers nous, on se tient en son centre
  const star = new THREE.Group();
  const sg = new THREE.ExtrudeGeometry(starShape(2.05, 0.55), { depth: 0.3, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.12, bevelSegments: 1 });
  const body = new THREE.Mesh(merge([
    [sg, (x, y) => (Math.hypot(x, y) < 1.05 ? '#ffe15a' : '#ffb21f'), [0, 0, -0.42], 1, [0, 0, 0], true],
  ]), peinture({ vertexColors: true, emissive: '#8a4a00', emissiveIntensity: 0.9, fog: false }));
  body.rotation.x = -0.95;
  star.add(body);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 9, 1, true), new THREE.MeshBasicMaterial({ color: '#ff3a2e', transparent: true, opacity: 0.6, depthWrite: false, fog: false, side: THREE.DoubleSide }));
  tail.geometry.translate(0, 0.5, 0);
  star.add(tail);
  star.visible = false;
  g.add(star);

  // ---- Les boules marron
  const bg = new THREE.IcosahedronGeometry(1, 2);
  const bp = bg.attributes.position;
  for (let i = 0; i < bp.count; i++) {
    const x = bp.getX(i), y = bp.getY(i), z = bp.getZ(i);
    const k = 1 + 0.1 * Math.sin(x * 4 + 1) + 0.1 * Math.sin(y * 5) + 0.08 * Math.sin(z * 6);
    bp.setXYZ(i, x * k * 1.2, y * k * 0.9, z * k * 0.95);
  }
  const balls = new THREE.InstancedMesh(merge([[bg, (x, y, z) => ['#6b3f1e', '#8a5528', '#a56a35'][Math.floor((Math.sin(x * 6) + Math.sin(y * 7 + z * 5)) * 0.7 + 1.5) % 3], [0, 0, 0], 1, [0, 0, 0], true]]), paintMat, 12);
  balls.count = 0;
  balls.frustumCulled = false;
  balls.castShadow = true;
  g.add(balls);

  // ---- L'extraterrestre et le compte à rebours de sa victime
  const alien = makeAlien();
  g.add(alien);
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const count = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, fog: false, toneMapped: false }));
  count.renderOrder = 20;
  count.visible = false;
  g.add(count);
  let shown = -1;
  const draw = (n) => {
    if (n === shown) return;
    shown = n;
    const c = cv.getContext('2d');
    c.clearRect(0, 0, 128, 128);
    c.fillStyle = '#5f1fc0';
    c.beginPath();
    c.arc(64, 64, 56, 0, Math.PI * 2);
    c.fill();
    c.lineWidth = 8;
    c.strokeStyle = '#ffffff';
    c.stroke();
    c.fillStyle = '#ffffff';
    c.font = '900 72px system-ui, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(String(n), 64, 69);
    tex.needsUpdate = true;
  };

  // ---- Ciel étoilé
  const sp = [];
  const sc = [];
  const col = new THREE.Color();
  for (let i = 0; i < 700; i++) {
    const a = R() * Math.PI * 2;
    const h = R() * 2 - 1;
    const k = Math.sqrt(1 - h * h);
    sp.push(Math.cos(a) * k * 380, h * 380, -Math.abs(Math.sin(a)) * k * 380);
    col.set(['#ffffff', '#ffe9b8', '#bcd8ff', '#ffc4e6'][i % 4]).multiplyScalar(0.45 + R() * 0.55).toArray(sc, i * 3);
  }
  const stg = new THREE.BufferGeometry();
  stg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  stg.setAttribute('color', new THREE.Float32BufferAttribute(sc, 3));
  const stars = new THREE.Points(stg, new THREE.PointsMaterial({ size: 2.6, vertexColors: true, fog: false, toneMapped: false, depthWrite: false }));
  stars.frustumCulled = false;
  g.add(stars);

  const crowd = makeCrowd(g, [[-19, -5, -15, 0.3], [19, -5, -15, -0.3]], '#7a30e0');
  const motes = makeMotes(['#fff6c8', '#a9ecff', '#e0b8ff'], [0, 4, 0], [40, 28, 12], 0.4);
  g.add(motes);
  const o = new THREE.Object3D();

  return {
    group: g,
    cheer: crowd.cheer,
    update(dt, t, f, tide, sim, alpha = 1) {
      crowd.update(dt, t);
      motes.material.uniforms.time.value = t;
      glowMat.color.setScalar(REDUCED ? 1 : 0.9 + 0.22 * Math.sin(t * 5));
      const Z = sim && sim.space;
      if (!Z) return;
      const back = 1 - alpha;
      for (const c of chunks) {
        const s = Z.surf[c.i];
        const G = c.G;
        G.visible = s.mode !== 'gone';
        c.crack.visible = s.mode === 'crack' || s.mode === 'fall';
        let x = c.cx;
        let y = s.off ? c.y : s.y - s.dy * back;
        let k = 1;
        G.rotation.z = 0;
        if (s.mode === 'crack' && !REDUCED) {
          x += Math.sin(t * 70 + c.i) * 0.05;
          y += Math.sin(t * 83) * 0.03;
        } else if (s.mode === 'fall') G.rotation.z = (c.cx > 0 ? -1 : 1) * Math.min(0.16, s.t * 0.0016);
        else if (s.mode === 'back') k = clamp(s.t / 60, 0.05, 1) ** 0.5;
        G.position.set(x, y, 0);
        G.scale.setScalar(k);
      }
      // Étoile
      const st = Z.star;
      star.visible = !st.off;
      if (!st.off) {
        star.position.set(Z.starX - st.dx * back, st.y - st.dy * back - 0.14, 0);
        body.rotation.z = REDUCED ? 0 : Math.sin(t * 1.6) * 0.16;
        const v = Math.hypot(st.dx, st.dy);
        if (v > 0.001) tail.rotation.z = Math.atan2(st.dy, st.dx) + Math.PI / 2;
        tail.position.set(0, -0.35, -0.9);
        tail.scale.set(0.95, 5.2 + (REDUCED ? 0 : Math.sin(t * 21) * 0.35), 0.5);
        const warn = Z.starMode === 'orbit' && Z.starT < 100;
        body.material.emissiveIntensity = warn ? 0.9 + Math.sin(t * 24) * 0.9 : 0.9;
      }
      // Boules
      balls.count = Math.min(12, Z.balls.length);
      for (let i = 0; i < balls.count; i++) {
        const b = Z.balls[i];
        o.position.set(b.px + (b.x - b.px) * alpha, b.py + (b.y - b.py) * alpha, 0);
        o.rotation.set(b.t * 0.05, b.id, b.t * -0.09 * Math.sign(b.vx));
        o.scale.setScalar(b.r);
        o.updateMatrix();
        balls.setMatrixAt(i, o.matrix);
      }
      balls.instanceMatrix.needsUpdate = true;
      // Extraterrestre : il se dandine ; quand il a attrapé quelqu'un, il danse sur sa tête
      const A = Z.alien;
      const v = sim.fighters.find((q) => q.stuckT > 0 && q.alive);
      count.visible = !!v;
      const hop = REDUCED ? 0 : Math.abs(Math.sin(t * 9));
      alien.scale.setScalar(1);
      if (v) {
        const x = v.px + (v.x - v.px) * alpha;
        const y = v.py + (v.y - v.py) * alpha;
        const lie = v.state === 'knock' ? 0.45 : 1;
        alien.visible = true;
        alien.position.set(x, y + v.h * lie + 0.02 + hop * 0.22, 0);
        alien.rotation.set(0, Math.sin(t * 4) * 0.6, Math.sin(t * 9) * 0.12);
        alien.scale.setScalar(0.72);
        draw(Math.ceil(v.stuckT / 60));
        count.position.set(x + v.w * 0.8 + 0.55, y + v.h + 0.5, 0.6);
        count.scale.setScalar(0.95 + 0.18 * Math.max(0, 1 - ((600 - v.stuckT) % 60) / 14));
      } else {
        alien.visible = A.mode !== 'hide';
        const up = A.mode === 'out' ? 1 - A.t / 50 : 1;
        alien.position.set(A.x, (up - 1) * 1.6 + (A.mode === 'walk' ? hop * 0.06 : 0), 0);
        alien.rotation.set(0, A.dir * 0.6, REDUCED ? 0 : Math.sin(t * 9) * 0.13);
      }
    },
  };
}
