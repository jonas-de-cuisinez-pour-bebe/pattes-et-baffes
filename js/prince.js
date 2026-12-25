// La Planète du Petit Prince, d'après le dessin : une planète ronde et cabossée au contour brun, fissurée, avec
// trois petits volcans, la rose sous sa cloche, le Petit Prince, le grand trou au nuage violet, les étoiles
// bleu-gris en file et en fleur, les météorites à traînée rouge et les baobabs.
// Les règles (ce qui tombe, ce qui pousse) sont dans ronde.js ; ici on ne fait que dessiner.

import { objet } from './beau/formes.js';
import * as THREE from '../vendor/three.module.min.js';
import { peinture } from './beau/matieres.js';
import { merge, makeMotes, paintMat } from './details.js';
import { Ronde, polar, BLOW, ROCK_LIFE } from './ronde.js';

const REDUCED = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const rng = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const BOX = new THREE.BoxGeometry(1, 1, 1);
const ROCK = new THREE.IcosahedronGeometry(1, 0);
const BALL = new THREE.SphereGeometry(1, 14, 10);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 9);
const CONE = new THREE.ConeGeometry(1, 1, 9);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const SAND = ['#b07a45', '#c4905a', '#d6a76f', '#e6c08a'];
const DARK = '#6b4324';
const ROCKS = ['#6b3f1e', '#8a5528', '#a56a35'];

function starGeo(r, k, depth) {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 + Math.PI / 2;
    const q = i % 2 ? r * k : r;
    s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q);
  }
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: r * 0.12, bevelThickness: r * 0.12, bevelSegments: 1 });
}

// Le trait du dessin : une suite de barres brunes posées sur la face avant
function trace(pts, z, w, out) {
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1];
    const [bx, by] = pts[i];
    out.push([BOX, DARK, [(ax + bx) / 2, (ay + by) / 2, z((ax + bx) / 2, (ay + by) / 2)], [Math.hypot(bx - ax, by - ay) + w, w, 0.22], [0, 0, Math.atan2(by - ay, bx - ax)]]);
  }
}

function makePrince(...a) { return objet(makePrince0)(...a); }
function makePrince0() {
  const p = [];
  const V = '#6fa83a';
  const skin = '#ffd3a6';
  for (const s of [-1, 1]) {
    p.push([CYL, V, [s * 0.13, 0.3, 0], [0.1, 0.6, 0.1]]);
    p.push([BALL, '#5a3a22', [s * 0.13, 0.05, 0.05], [0.12, 0.08, 0.17]]);
    p.push([CYL, V, [s * 0.34, 0.86, 0.02], [0.07, 0.5, 0.07], [0, 0, s * 0.55]]);
    p.push([BALL, skin, [s * 0.47, 0.66, 0.02], 0.075]);
    p.push([BALL, '#26324a', [s * 0.12, 1.43, 0.3], [0.04, 0.06, 0.03]]);
    p.push([BALL, '#ffab91', [s * 0.21, 1.33, 0.26], [0.06, 0.035, 0.03]]);
  }
  p.push([new THREE.CylinderGeometry(0.19, 0.36, 0.72, 12), (x, y) => (y < -0.28 ? '#588a2c' : V), [0, 0.82, 0], 1]);
  p.push([BALL, skin, [0, 1.42, 0], [0.32, 0.32, 0.31]]);
  p.push([BALL, skin, [0, 1.38, 0.31], 0.035]);
  p.push([BOX, '#b5553f', [0, 1.28, 0.29], [0.1, 0.025, 0.03]]);
  // Les cheveux en bataille, blonds comme les blés
  const R = rng(77);
  for (let i = 0; i < 20; i++) {
    const a = i * 2.4;
    const h = 0.25 + 0.75 * (i / 19);
    const k = Math.sqrt(1 - h * h);
    const z = Math.sin(a) * k;
    if (z > 0.45 && h < 0.7) continue;
    p.push([CONE, i % 3 ? '#ffd83d' : '#ffe87a', [Math.cos(a) * k * 0.32, 1.42 + h * 0.31, z * 0.31], [0.12, 0.3 + R() * 0.12, 0.12], [z * 1.1, 0, -Math.cos(a) * k * 1.3], true]);
  }
  p.push([new THREE.TorusGeometry(0.2, 0.075, 8, 16), '#ffc22e', [0, 1.13, 0], 1, [Math.PI / 2, 0, 0]]);
  const g = new THREE.Group();
  const m = new THREE.Mesh(merge(p), paintMat);
  m.castShadow = true;
  g.add(m);
  // L'écharpe, qui flotte
  const scarf = new THREE.Mesh(merge([[BOX, '#ffc22e', [0.3, 0, 0], [0.56, 0.17, 0.05]], [BOX, '#ffab1c', [0.6, -0.02, 0], [0.16, 0.2, 0.055]]]), paintMat);
  scarf.position.set(0.16, 1.12, -0.12);
  g.add(scarf);
  g.userData.scarf = scarf;
  return g;
}

function makeRose(...a) { return objet(makeRose0)(...a); }
function makeRose0() {
  const g = new THREE.Group();
  const p = [];
  p.push([CYL, '#3f8a34', [0, 0.32, 0], [0.035, 0.64, 0.035]]);
  for (const [y, s] of [[0.22, 1], [0.38, -1], [0.5, 1]]) p.push([BALL, '#5cab46', [s * 0.13, y, 0.02], [0.13, 0.03, 0.07], [0, 0, s * 0.5]]);
  p.push([BALL, '#e2447f', [0, 0.76, 0], 0.14]);
  for (let i = 0; i < 8; i++) {
    const a = i * 0.785;
    const k = i % 2 ? 0.13 : 0.09;
    p.push([BALL, i % 2 ? '#ff7fae' : '#ff5f98', [Math.cos(a) * k, 0.76 + (i % 2 ? -0.02 : 0.06), Math.sin(a) * k], [0.1, 0.13, 0.05], [0, -a + Math.PI / 2, 0]]);
  }
  p.push([new THREE.TorusGeometry(0.44, 0.04, 6, 24), '#8fa3b8', [0, 0.03, 0], 1, [Math.PI / 2, 0, 0]]);
  p.push([BALL, '#9fb4c8', [0, 1.27, 0], 0.07]);
  g.add(new THREE.Mesh(merge(p), paintMat));
  const pr = [];
  for (let i = 0; i <= 10; i++) pr.push(new THREE.Vector2(Math.cos((i / 10) * Math.PI / 2) * 0.43, 0.78 + Math.sin((i / 10) * Math.PI / 2) * 0.43));
  const dome = new THREE.Mesh(new THREE.LatheGeometry([new THREE.Vector2(0.43, 0), ...pr], 24), peinture({ color: '#cfe4f7', emissive: '#5f7f9c', transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide }));
  dome.renderOrder = 1;
  g.add(dome);
  return g;
}

// Un baobab : gros tronc ventru, branches courtes, touffes vertes
function makeBaobab(seed) {
  const R = rng(seed);
  const p = [];
  const bark = (x, y) => (Math.sin(x * 9 + y * 4) > 0.2 ? '#9a6b48' : '#7e5436');
  p.push([new THREE.CylinderGeometry(0.42, 0.62, 1.5, 10, 3), bark, [0, 0.72, 0], 1, [0, 0, 0], true]);
  p.push([new THREE.SphereGeometry(0.58, 10, 8), bark, [0, 0.7, 0], [1, 1.1, 1], [0, 0, 0], true]);
  for (let i = 0; i < 6; i++) {
    const a = i * 1.047 + R() * 0.4;
    p.push([CONE, '#7e5436', [Math.cos(a) * 0.55, 0.1, Math.sin(a) * 0.5], [0.2, 0.5, 0.2], [0, -a, 0.35], true]);
    const l = 0.75 + R() * 0.3;
    const e = [Math.cos(a) * l, 1.75 + R() * 0.3, Math.sin(a) * l * 0.7];
    p.push([CYL, '#8a5d3d', [e[0] * 0.55, 1.5, e[2] * 0.55], [0.12, l, 0.12], [Math.sin(a) * 0.85, 0, -Math.cos(a) * 0.85]]);
    for (let k = 0; k < 2; k++) p.push([ROCK, ['#4f9a3c', '#69b84a', '#8bd05c'][(i + k) % 3], [e[0] * (1 + k * 0.1), e[1] + k * 0.2, e[2]], [0.42 + R() * 0.14, 0.3, 0.38], [i, k, 0], true]);
  }
  p.push([ROCK, '#8bd05c', [0, 2.15, 0], [0.55, 0.34, 0.5], [0, 1, 0], true]);
  const mat = peinture({ vertexColors: true, emissive: '#ff2a10', emissiveIntensity: 0 });
  const m = new THREE.Mesh(merge(p), mat);
  m.castShadow = true;
  const g = new THREE.Group();
  g.add(m);
  g.visible = false;
  return { g, mat };
}

export function makePlanet(S) {
  const W = S.ronde;
  const { R, hole } = W;
  const g = new THREE.Group();
  const rnd = rng(1943);
  // Le sol exact, sans les volcans (posés dessus à part) : c'est lui qui creuse le trou
  const dig = (x) => {
    const G = Ronde.prototype.ground.call({ D: { hole, lavas: [] }, near: Ronde.prototype.near, P: 2 * Math.PI * R }, x);
    return G;
  };
  // On pose une chose sur la planète : à l'endroit x, à l'altitude y
  const put = (o, x, y, z = 0) => {
    const [X, Y, a] = polar(R, x, y);
    o.position.set(X, Y, z);
    o.rotation.z = -a;
  };

  // ---- La planète : une bande de sol exacte où l'on marche, deux faces bombées et cabossées
  const N = 200;
  const key = [[-3.6, 0], [-3.3, 0.45], [-2.5, 0.8], [-1.7, 0.965], [-1.35, 1], [0.6, 1], [0.8, 0.975], [1.15, 0.86], [1.4, 0.68], [1.55, 0.45], [1.6, 0.22], [1.62, 0]];
  const rows = [];
  for (let j = 0; j < key.length - 1; j++) {
    const cut = j < 5 ? 1 : 3; // la face avant, qu'on voit, a un maillage plus fin
    for (let q = 0; q < cut; q++) rows.push([key[j][0] + ((key[j + 1][0] - key[j][0]) * q) / cut, key[j][1] + ((key[j + 1][1] - key[j][1]) * q) / cut]);
  }
  rows.push(key[key.length - 1]);
  // Une surface cabossée : creux et bosses doux, les mêmes pour la forme et pour la couleur
  const bump = (x, y) => Math.sin(x * 1.3 + Math.sin(y * 0.9)) * 0.5 + Math.sin(y * 1.7 - x * 0.6 + 1) * 0.4 + Math.sin(x * 2.9 + y * 2.3) * 0.22;
  const pos = [];
  const idx = [];
  rows.forEach(([z, k], j) => {
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2;
      // Le trou s'enfonce dans la face avant, puis s'efface vers le milieu
      const r = (R + dig(a * R) * clamp((k - 0.35) / 0.4, 0, 1)) * k;
      const x = Math.sin(a) * r;
      const y = Math.cos(a) * r;
      pos.push(x, y - R, z + (k < 0.97 ? bump(x, y) * 0.2 * Math.min(1, (0.97 - k) * 8) : 0));
      const n = (i + 1) % N;
      if (j < rows.length - 1) idx.push(j * N + i, (j + 1) * N + i, (j + 1) * N + n, j * N + i, (j + 1) * N + n, j * N + n);
    }
  });
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  pg.setIndex(idx);
  pg.computeVertexNormals();
  const tone = [];
  for (let i = 0; i <= 16; i++) {
    const q = (i / 16) * 2.999;
    tone.push('#' + new THREE.Color(SAND[Math.floor(q)]).lerp(new THREE.Color(SAND[Math.floor(q) + 1]), q % 1).getHexString());
  }
  const col = (x, y, z) => {
    const r = Math.hypot(x, y + R);
    const a = Math.atan2(x, y + R);
    // Le trou se teinte de violet, en fondu avec le sable de la face
    const deep = dig(a * R);
    if (deep < -0.05 && r > R - 2.6 && z > -1.6) {
      const v = clamp(-deep * 1.6, 0, 1) * (z > 0.65 ? clamp((r - (R - 2.6)) / 0.9, 0, 1) : 1);
      return '#' + new THREE.Color(tone[8]).lerp(new THREE.Color(z > 0.6 ? '#7a4a86' : '#5b3672'), v).getHexString();
    }
    if (z > -1.5 && z < 0.62 && r > R - 0.4) return Math.sin(a * 41) + Math.sin(a * 23 + z * 4) > 0.5 ? '#f3d49c' : '#e9c487';
    return tone[clamp(Math.round(8 + bump(x, y + R) * 8), 0, 16)];
  };
  const parts = [[pg, col, [0, 0, 0], 1, [0, 0, 0, 'XYZ']]];
  // Le contour brun du dessin, juste sous le bord
  const edge = [];
  for (let i = 0; i <= 150; i++) {
    const a = (i / 150) * Math.PI * 2;
    const r = R + dig(a * R) - 0.1;
    edge.push([Math.sin(a) * r, Math.cos(a) * r - R]);
  }
  trace(edge, () => 0.66, 0.13, parts);
  // Les fissures en zigzag, relevées sur la feuille
  const face = (x, y) => {
    const k = Math.hypot(x, y + R) / R;
    const b = k < 0.97 ? bump(x, y + R) * 0.2 * Math.min(1, (0.97 - k) * 8) : 0;
    for (let j = rows.length - 1; j > 5; j--) if (k < rows[j - 1][1]) return b + rows[j][0] + ((rows[j - 1][0] - rows[j][0]) * (k - rows[j][1])) / (rows[j - 1][1] - rows[j][1]);
    return 0.6;
  };
  // Un trait qui épouse les bosses : on le découpe en petits morceaux
  const fine = (L) => {
    const out = [L[0]];
    for (let i = 1; i < L.length; i++) {
      const [a, b] = [L[i - 1], L[i]];
      const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.35);
      for (let q = 1; q <= n; q++) out.push([a[0] + ((b[0] - a[0]) * q) / n, a[1] + ((b[1] - a[1]) * q) / n]);
    }
    return out;
  };
  const inner = (p) => {
    const k = Math.min(1, (R - 0.3) / Math.hypot(p[0], p[1] + R));
    return [p[0] * k, (p[1] + R) * k - R];
  };
  const F = 0.0172;
  const paper = (L) => L.map(([px, py]) => [(py - 640) * F, (px - 640) * F - R]);
  const crack = (L) => trace(fine(paper(L).map(inner)), (x, y) => face(x, y) - 0.02, 0.13, parts);
  crack([[612, 636], [684, 594], [688, 730], [822, 688]]);
  crack([[822, 688], [832, 684], [876, 740], [876, 796], [840, 812], [790, 920], [750, 1000]]);
  crack([[472, 750], [508, 826], [580, 842], [650, 930]]);
  // Quelques cratères ronds et cailloux sur la face
  for (const [x, y, r] of [[-1.9, -8.6, 0.6], [2.6, -9.6, 0.75], [3.4, -5.6, 0.5], [-0.2, -11.2, 0.45], [-2.6, -4.4, 0.4]]) {
    // Le cratère suit la surface point par point
    const drape = (geo, h) => {
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) p.setXYZ(i, x + p.getX(i) * r, y + p.getY(i) * r, face(x + p.getX(i) * r, y + p.getY(i) * r) + p.getZ(i) * r + h);
      geo.computeVertexNormals();
      return geo;
    };
    parts.push([drape(new THREE.TorusGeometry(1, 0.2, 5, 18), 0), SAND[1]]);
    parts.push([drape(new THREE.RingGeometry(0.01, 0.95, 18, 4), 0.035), '#9c6a3a']);
  }
  // Herbes, fleurs et cailloux au fond de la bande, jamais sur le passage
  for (let i = 0; i < 74; i++) {
    const x = (i / 74) * 2 * Math.PI * R + rnd() * 0.4;
    if (dig(x) < -0.05) continue;
    const [X, Y, a] = polar(R, x, 0);
    const z = -1.12 - rnd() * 0.25;
    const t = rnd();
    if (t < 0.45) for (let k = -1; k < 2; k++) parts.push([CONE, k ? '#7fae4a' : '#98c45c', [X + Math.cos(a) * k * 0.09, Y - Math.sin(a) * k * 0.09, z], [0.05, 0.36 + rnd() * 0.25, 0.05], [0, 0, -a - k * 0.4]]);
    else if (t < 0.75) parts.push([ROCK, SAND[Math.floor(rnd() * 3)], [X, Y, z], 0.12 + rnd() * 0.18, [i, i * 2, 0], true]);
    else {
      parts.push([CYL, '#7fae4a', [X + Math.sin(a) * 0.17, Y + Math.cos(a) * 0.17, z], [0.022, 0.36, 0.022], [0, 0, -a]]);
      parts.push([BALL, ['#ffffff', '#ffd95a', '#ff9fc0'][i % 3], [X + Math.sin(a) * 0.38, Y + Math.cos(a) * 0.38, z], [0.09, 0.09, 0.06]]);
    }
  }

  // ---- Les trois volcans : un cône brun foncé, la gueule pleine de lave
  const glow = [];
  for (const L of W.lavas) {
    const [X, Y, a] = polar(R, L.x, 0);
    const u = [Math.sin(a), Math.cos(a)];
    const at = (h, s = 0, z = 0) => [X + u[0] * h + u[1] * s, Y + u[1] * h - u[0] * s, z];
    parts.push([new THREE.CylinderGeometry(L.hw + 0.12, L.foot, L.h + 0.1, 13, 2, true), (x, y) => (Math.sin(x * 11 + y * 7) > 0.1 ? '#5a3319' : '#74441f'), at(L.h / 2 - 0.05), [1, 1, 0.9], [0, 0, -a], true]);
    parts.push([new THREE.TorusGeometry(L.hw + 0.06, 0.085, 6, 16), '#4a2913', at(L.h - 0.02), [1, 0.9, 1], [-Math.PI / 2, a, 0], true]);
    glow.push([BALL, (x, y, z) => (Math.sin(x * 9) + Math.sin(z * 8 + x * 3) > 0.4 ? '#ffb13a' : '#ff3d1c'), at(L.h - 0.06), [L.hw + 0.02, 0.16, (L.hw + 0.02) * 0.9], [0, 0, -a]]);
    // Coulures de lave sur la pente, devant
    for (const [s, l] of [[-0.24, 0.34], [0.06, 0.48], [0.33, 0.26]]) glow.push([BALL, '#ff5a22', at(L.h - l * 0.55, s * 1.25, 0.62 + l * 0.32), [0.085, l * 0.55, 0.06], [0.75, 0, -a]]);
  }
  const planet = new THREE.Mesh(merge(parts), paintMat);
  planet.receiveShadow = true;
  g.add(planet);
  const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, toneMapped: false });
  g.add(new THREE.Mesh(merge(glow), glowMat));

  // ---- Le Petit Prince et sa rose, derrière le passage
  const prince = makePrince();
  prince.rotation.order = 'ZYX';
  put(prince, W.prince, 0, -0.95);
  prince.scale.setScalar(1.12);
  g.add(prince);
  const rose = makeRose();
  put(rose, W.rose, 0, -0.95);
  rose.scale.setScalar(1.15);
  g.add(rose);

  // ---- Le nuage violet, qui tourne au fond du trou
  const puff = document.createElement('canvas');
  puff.width = puff.height = 128;
  {
    const c = puff.getContext('2d');
    const R2 = rng(9);
    for (let i = 0; i < 26; i++) {
      const a = R2() * 6.28;
      const d = R2() * 34;
      const x = 64 + Math.cos(a) * d;
      const y = 64 + Math.sin(a) * d;
      const q = c.createRadialGradient(x, y, 0, x, y, 26);
      q.addColorStop(0, 'rgba(255,255,255,0.5)');
      q.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = q;
      c.fillRect(0, 0, 128, 128);
    }
    // La spirale du dessin
    c.strokeStyle = 'rgba(255,255,255,0.9)';
    c.lineWidth = 5;
    c.lineCap = 'round';
    c.beginPath();
    for (let i = 0; i < 60; i++) {
      const a = i * 0.21;
      const d = 5 + i * 0.6;
      c[i ? 'lineTo' : 'moveTo'](64 + Math.cos(a) * d, 64 + Math.sin(a) * d);
    }
    c.stroke();
  }
  const ptex = new THREE.CanvasTexture(puff);
  ptex.colorSpace = THREE.SRGBColorSpace;
  const cloud = [];
  for (let i = 0; i < 11; i++) {
    const front = i < 4;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: ptex, color: ['#8b3fe0', '#a55cf0', '#6a2cb8', '#c07cff'][i % 4], transparent: true, depthWrite: false, fog: false, opacity: front ? 0.42 : 0.85 }));
    s.renderOrder = front ? 4 : 0;
    g.add(s);
    cloud.push({ s, x: ((i * 0.37) % 1) * 2 - 1, y: ((i * 0.61) % 1), z: front ? 0.75 : -0.6 - (i % 3) * 0.25, ph: i * 1.7, r: 1.5 + (i % 3) * 0.4 });
  }

  // ---- Les étoiles bleu-gris du dessin : la file, la fleur, les isolées
  const sg = starGeo(1, 0.52, 0.3);
  const STARS = paper([[300, 1130], [335, 1182], [392, 1226], [436, 1268], [535, 1285], [574, 1298], [237, 1415], [300, 1420], [215, 1462], [262, 1476], [258, 1440], [993, 238], [997, 398], [940, 1190]]);
  const starMat = peinture({ color: '#b9cfe6', emissive: '#6f8db0', emissiveIntensity: 0.8, fog: false });
  const stars = new THREE.InstancedMesh(sg, starMat, STARS.length);
  stars.frustumCulled = false;
  g.add(stars);

  // ---- Au loin : les autres petites planètes (l'allumeur de réverbères, le roi) et le ciel étoilé
  const far = [];
  const B24 = new THREE.SphereGeometry(1, 24, 16);
  const spots = (c) => (x, y) => c[Math.floor((y + 1) * 4.5) % c.length];
  far.push([B24, spots(['#e59a8a', '#d98172', '#f0b3a2']), [-40, 14, -80], 6.5]);
  far.push([CYL, '#4d4a66', [-40, 23, -80], [0.25, 6, 0.25]], [BALL, '#ffe9a0', [-40, 26.6, -80], 1.1]);
  far.push([B24, spots(['#8fc7c9', '#74b3bb', '#a9dcd8']), [54, -44, -95], 9]);
  far.push([new THREE.TorusGeometry(1.6, 0.13, 2, 40), '#d9f1ea', [54, -44, -95], [9, 9, 1.5], [1.25, -0.3, 0]]);
  far.push([B24, spots(['#cdb4f0', '#b397df']), [38, 24, -110], 5]);
  far.push([CONE, '#ffd95a', [38, 30.6, -110], [2.2, 3, 2.2]]);
  g.add(new THREE.Mesh(merge(far), peinture({ vertexColors: true, fog: false })));
  const sp = [];
  const sc = [];
  const c1 = new THREE.Color();
  for (let i = 0; i < 650; i++) {
    const a = rnd() * Math.PI * 2;
    const h = rnd() * 2 - 1;
    const k = Math.sqrt(1 - h * h);
    sp.push(Math.cos(a) * k * 380, h * 380, -Math.abs(Math.sin(a)) * k * 380);
    c1.set(['#ffffff', '#ffe9b8', '#bcd8ff'][i % 3]).multiplyScalar(0.45 + rnd() * 0.55).toArray(sc, i * 3);
  }
  const stg = new THREE.BufferGeometry();
  stg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  stg.setAttribute('color', new THREE.Float32BufferAttribute(sc, 3));
  const sky = new THREE.Points(stg, new THREE.PointsMaterial({ size: 2.6, vertexColors: true, fog: false, toneMapped: false, depthWrite: false }));
  sky.frustumCulled = false;
  g.add(sky);
  const motes = makeMotes(['#ffe9a8', '#cfe0ff', '#e7c8ff'], [0, -R, 0], [40, 34, 10], 0.3);
  g.add(motes);

  // ---- Météorites en vol et tombées, leurs flammes, et la cible au sol
  const rg = new THREE.IcosahedronGeometry(1, 1);
  const rock = new THREE.InstancedMesh(merge([[rg, (x, y, z) => ROCKS[Math.floor((Math.sin(x * 5) + Math.sin(y * 6 + z * 4)) * 0.7 + 1.5) % 3], [0, 0, 0], 1, [0, 0, 0], true]]), paintMat, 20);
  rock.castShadow = true;
  const flameGeo = new THREE.ConeGeometry(1, 1, 10, 1, true);
  flameGeo.translate(0, 0.5, 0);
  const flame = new THREE.InstancedMesh(flameGeo, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.78, depthWrite: false, fog: false, toneMapped: false, side: THREE.DoubleSide }), 48);
  const aim = new THREE.InstancedMesh(new THREE.RingGeometry(0.72, 0.95, 28), new THREE.MeshBasicMaterial({ color: '#ff4a2a', transparent: true, opacity: 0.75, depthWrite: false, fog: false, toneMapped: false, side: THREE.DoubleSide }), 8);
  for (const m of [rock, flame, aim]) {
    m.count = 0;
    m.frustumCulled = false;
    g.add(m);
  }
  const RED = new THREE.Color('#ff3b22');
  const ORANGE = new THREE.Color('#ffa531');
  for (let i = 0; i < 48; i++) flame.setColorAt(i, RED);

  // ---- Les baobabs : trois arbres prêts à servir
  const trees = [1, 2, 3].map((i) => makeBaobab(i * 91));
  for (const t of trees) g.add(t.g);

  const o = new THREE.Object3D();
  o.rotation.order = 'ZYX';
  const add = (mesh, c) => {
    if (mesh.count >= mesh.instanceMatrix.count) return;
    o.updateMatrix();
    mesh.setMatrixAt(mesh.count, o.matrix);
    if (c) mesh.setColorAt(mesh.count, c);
    mesh.count++;
  };

  return {
    group: g,
    update(dt, t, f, tide, sim, alpha = 1) {
      if (REDUCED) t = 3;
      motes.material.uniforms.time.value = t;
      glowMat.color.setScalar(REDUCED ? 1 : 0.92 + 0.16 * Math.sin(t * 4));
      prince.userData.scarf.rotation.set(0, Math.sin(t * 2.3) * 0.35, 0.18 + Math.sin(t * 3.1) * 0.14);
      prince.position.z = -0.95;
      prince.rotation.y = 0.25 + Math.sin(t * 0.5) * 0.35;
      for (const c of cloud) {
        const a = t * 0.8 + c.ph;
        put(c.s, hole.x + c.x * 0.85 + Math.cos(a) * 0.25, -1.1 + c.y * 1.25 + Math.sin(a * 1.3) * 0.14, c.z);
        c.s.material.rotation = t * (c.ph % 2 > 1 ? 0.7 : -0.5) + c.ph;
        c.s.scale.setScalar(c.r * (1 + 0.08 * Math.sin(a * 1.7)));
      }
      STARS.forEach(([x, y], i) => {
        o.position.set(x, y, -7);
        o.rotation.set(0, Math.sin(t * 0.7 + i) * 0.4, Math.sin(t * 0.4 + i * 2) * 0.25);
        o.scale.setScalar(0.42 * (1 + 0.12 * Math.sin(t * 2 + i * 1.9)));
        o.updateMatrix();
        stars.setMatrixAt(i, o.matrix);
      });
      stars.instanceMatrix.needsUpdate = true;

      const Z = sim && sim.ronde;
      rock.count = flame.count = aim.count = 0;
      for (const b of trees) b.g.visible = false;
      if (!Z) return;
      const back = 1 - alpha;
      for (const m of Z.meteors) {
        const x = m.wx - (m.wx - m.pwx) * back;
        const y = m.wy - (m.wy - m.pwy) * back - R;
        o.position.set(x, y, 0);
        o.rotation.set(m.t * 0.06, m.id, m.t * 0.08);
        o.scale.setScalar(m.r);
        add(rock);
        // La queue rouge, à l'opposé de la course
        const a = Math.atan2(m.vy, m.vx) + Math.PI / 2;
        const v = 1 + 0.12 * Math.sin(t * 31 + m.id);
        o.rotation.set(0, 0, a);
        o.position.z = -0.1;
        o.scale.set(m.r * 1.15, m.r * 5 * v, m.r);
        add(flame, RED);
        o.position.z = 0;
        o.scale.set(m.r * 0.75, m.r * 3 * v, m.r * 0.7);
        add(flame, ORANGE);
        if (m.eta > 75) continue;
        const [X, Y, b] = polar(R, m.aim, Z.ground(m.aim) + 0.03);
        o.position.set(X, Y, 0);
        o.rotation.set(-Math.PI / 2, 0, -b);
        o.scale.setScalar(m.r * (1 + 1.6 * Math.max(0, m.eta) / 75));
        add(aim);
      }
      // Tombées : la boule brune entre ses deux flammes, comme sur le dessin
      for (const k of Z.rocks) {
        const out = Math.min(1, (ROCK_LIFE - k.t) / 30);
        const [X, Y, a] = polar(R, k.x, k.r * 0.45 * out);
        o.position.set(X, Y, 0);
        o.rotation.set(0.4, k.id, -a);
        o.scale.setScalar(k.r * (0.4 + 0.6 * out));
        add(rock);
        for (let i = 0; i < 4; i++) {
          const s = i % 2 ? 1 : -1;
          const [fx, fy] = polar(R, k.x + s * k.r * (i < 2 ? 0.85 : 0.35), 0);
          o.position.set(fx, fy, i < 2 ? 0.1 : -0.35);
          o.rotation.set(0, 0, -a - s * 0.4);
          o.scale.set(k.r * 0.45, k.r * (1.7 + 0.5 * Math.sin(t * 23 + i * 2 + k.id)) * out, k.r * 0.4);
          add(flame, i < 2 ? ORANGE : RED);
        }
      }
      for (const m of [rock, flame, aim]) m.instanceMatrix.needsUpdate = true;
      flame.instanceColor.needsUpdate = true;

      for (const b of Z.baobabs) {
        const T = trees.find((q) => q.id === b.id) || trees.find((q) => !Z.baobabs.some((w) => w.id === q.id));
        if (!T) continue;
        T.id = b.id;
        const k = Ronde.size(b);
        const h = Ronde.heat(b);
        T.g.visible = true;
        put(T.g, b.x + (h && !REDUCED ? Math.sin(t * 60) * 0.05 * h : 0), -0.04, -0.75);
        const swell = 1 + h * 0.28 + (h ? 0.05 * Math.sin(b.t * (0.25 + h * 0.5)) : 0);
        T.g.scale.set((0.12 + 0.95 * k) * swell, (0.1 + 0.97 * k) * (1 + h * 0.08), (0.12 + 0.95 * k) * swell);
        T.mat.emissiveIntensity = h ? (0.25 + 0.5 * h) * (0.5 + 0.5 * Math.sin((b.t - BLOW) * (0.25 + 0.35 * h))) : 0;
      }
    },
  };
}
