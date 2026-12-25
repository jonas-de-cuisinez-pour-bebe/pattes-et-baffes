// Le Volcan des champignons, d'après le dessin de Jonas : un volcan ouvert en coupe avec une échelle dedans,
// de la lave qui monte et descend, des dalles de roche autour, et deux îlots où deux champignons grossissent
// et rapetissent chacun leur tour. Tout le décor fixe tient en un seul maillage.

import { objet } from './beau/formes.js';
import * as THREE from '../vendor/three.module.min.js';
import { merge, makeCrowd, makeMotes, paintMat } from './details.js';
import { CONE, RIM, Tide, mushAt } from './stages.js';

const rng = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const BOX = new THREE.BoxGeometry(1, 1, 1);
const ROCK = new THREE.IcosahedronGeometry(1, 0);
const CONE6 = new THREE.ConeGeometry(1, 1, 6);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 9);
const ZF = 1; // la coupe du volcan, juste devant les combattants
const ZB = -1.3; // où commence sa moitié arrière, en demi-cône

const at = (y, col) => {
  for (let k = 1; k < CONE.length; k++) {
    if (y > CONE[k][0]) continue;
    const t = (y - CONE[k - 1][0]) / (CONE[k][0] - CONE[k - 1][0]);
    return CONE[k - 1][col] * (1 - t) + CONE[k][col] * t;
  }
  return CONE[CONE.length - 1][col];
};

// Une nappe de roche à facettes entre des points (lignes × colonnes)
function sheet(rows, flip) {
  const p = [];
  for (let i = 0; i < rows.length - 1; i++) {
    for (let j = 0; j < rows[i].length - 1; j++) {
      const a = rows[i][j], b = rows[i][j + 1], c = rows[i + 1][j + 1], d = rows[i + 1][j];
      if (flip) p.push(...a, ...c, ...b, ...a, ...d, ...c);
      else p.push(...a, ...b, ...c, ...a, ...c, ...d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.computeVertexNormals();
  return g;
}

function coneParts(out, R) {
  const ys = [];
  for (let y = -4; y <= 9.99; y += 0.7) ys.push(y);
  ys.push(10);
  // Une teinte par facette, tirée de sa position
  const h = (x, y, z) => Math.abs(Math.sin(x * 12.9 + y * 78.2 + z * 37.7) * 43758.5) % 1;
  const pick = (list) => (x = R(), y = R(), z = R()) => list[(h(x, y, z) * list.length) | 0];
  const cut = pick(['#8a5a3e', '#7d5038', '#94644a', '#855640']);
  const outer = pick(['#6d4a40', '#644238', '#775248', '#5c3d36']);
  const low = pick(['#a8432c', '#b54d30', '#983b29']);
  const mid = pick(['#7d3a30', '#6f332d', '#8a4032']);
  const high = pick(['#5b3431', '#523030', '#653a35']);
  const inner = (x, y, z) => (y < 1.5 ? low : y < 5 ? mid : high)(x, y, z);
  for (const s of [-1, 1]) {
    // Face coupée, tournée vers nous
    out.push([sheet(ys.map((y) => [0, 0.33, 0.67, 1].map((u, j) => {
      const mid = j === 1 || j === 2;
      const x = at(y, 1) * (1 - u) + at(y, 2) * u + (mid ? (R() - 0.5) * 0.18 : 0);
      return [s * x, y + (mid ? (R() - 0.5) * 0.3 : 0) * (y < 9.9 ? 1 : 0), ZF + (mid ? R() * 0.1 : 0)];
    })), s < 0), cut, undefined, 1, [0, 0, 0], true]);
    // Épaisseur : dessus du bord, côté dehors, côté dedans
    for (const [col, fl, tone] of [[2, s > 0, outer], [1, s < 0, inner]]) {
      out.push([sheet(ys.map((y) => [ZF, 0.2, -0.6, ZB].map((z) => [s * at(y, col), y, z])), !fl), tone, undefined, 1, [0, 0, 0], true]);
    }
    out.push([sheet([[ZF, ZB].map((z) => [s * at(10, 1), 10, z]), [ZF, ZB].map((z) => [s * at(10, 2), 10, z])], s < 0), '#b98a63', undefined, 1, [0, 0, 0], true]);
  }
  // Moitié arrière : dehors, dedans, dessus du bord
  const arc = [];
  for (let i = 0; i <= 14; i++) arc.push(Math.PI * (i / 14));
  const half = (col, y, j) => {
    const r = at(y, col) + (y < 9.9 && y > -3.5 && j > 0 && j < 14 ? (R() - 0.5) * 0.35 : 0);
    return [r * Math.cos(arc[j]), y, ZB - r * Math.sin(arc[j]) * 0.8];
  };
  out.push([sheet(ys.map((y) => arc.map((_, j) => half(2, y, j))), true), outer, undefined, 1, [0, 0, 0], true]);
  out.push([sheet(ys.map((y) => arc.map((_, j) => half(1, y, j))), false), inner, undefined, 1, [0, 0, 0], true]);
  out.push([sheet([arc.map((_, j) => half(1, 10, j)), arc.map((_, j) => half(2, 10, j))], true), '#a87d5c', undefined, 1, [0, 0, 0], true]);
  // Bosses sur les flancs et au pied
  for (let i = 0; i < 26; i++) {
    const s = i % 2 ? 1 : -1;
    const y = -1.6 + R() * 7;
    out.push([ROCK, outer(), [s * (at(y, 2) - 0.18), y, ZF - 0.3 - R() * 1.6], 0.22 + R() * 0.2, [i, y, 0], true]);
  }
  for (let i = 0; i < 16; i++) {
    const x = (i % 2 ? 1 : -1) * (6.6 + R() * 6.5);
    out.push([ROCK, outer(), [x, -1.55, -3 - R() * 7], 0.4 + R() * 0.9, [i, 0, x], true]);
  }
}

function slab(out, p, R) {
  const w = p.R - p.L;
  const cx = (p.L + p.R) / 2;
  const th = p.isle ? 0.6 : 0.34;
  const inside = Math.abs(cx) < 2.5; // dans le cratère : en retrait, pour que la lave les recouvre vraiment
  const D = p.isle ? 3.4 : inside ? 1.8 : 2.3;
  const zc = p.isle ? -0.45 : inside ? -0.15 : 0;
  out.push([BOX, '#6b4638', [cx, p.y - th / 2 - 0.04, zc], [w - 0.06, th - 0.08, D - 0.08]]);
  // Le dessus clair se voit bien sur le fond sombre
  out.push([BOX, p.isle ? '#7fae52' : '#d8a468', [cx, p.y - 0.06, zc], [w, 0.12, D]]);
  out.push([BOX, p.isle ? '#a4cf69' : '#f0c48a', [cx, p.y - 0.045, zc + D / 2], [w + 0.04, 0.09, 0.06]]);
  const n = Math.round(w * (p.isle ? 1.6 : 2));
  for (let i = 0; i < n; i++) {
    const x = p.L + 0.25 + ((w - 0.5) * (i + 0.5)) / n;
    const h = (p.isle ? 0.7 + 1.5 * Math.sin((Math.PI * (i + 0.5)) / n) : 0.25) + R() * 0.3;
    out.push([CONE6, ['#5f3e35', '#6d483b', '#54372f'][i % 3], [x, p.y - th - h / 2 + 0.06, zc - (p.isle ? 0.9 : 0.35) + (R() - 0.5) * 0.5], [0.34 + R() * 0.12, h, p.isle ? 0.75 : 0.5], [Math.PI, i, 0], true]);
  }
  for (let i = 0; i < w * 1.2; i++) {
    const x = p.L + 0.2 + R() * (w - 0.4);
    if (p.isle) for (const a of [-0.35, 0, 0.35]) out.push([CONE6, i % 2 ? '#8fc25a' : '#6d9f49', [x + a * 0.15, p.y + 0.09, zc - D / 2 + 0.25 + R() * 0.4], [0.03, 0.22, 0.03], [0, 0, -a]]);
    else if (R() > 0.5) out.push([ROCK, '#b98450', [x, p.y + 0.03, -D / 2 + 0.2], 0.08 + R() * 0.08, [i, 0, 0], true]);
  }
}

// Les souches et leurs branches, comme sur le dessin
function stump(out, x, y, z, w, h, branches, R) {
  out.push([CYL, (a, b, c) => (Math.sin(a * 40 + c * 70) > 0 ? '#7a4c2c' : '#6c4327'), [x, y + h / 2, z], [w, h, w * 0.8], [0, x, 0], true]);
  out.push([CYL, '#c89a63', [x, y + h, z], [w * 0.86, 0.05, w * 0.7]]);
  out.push([CYL, '#a5763f', [x, y + h + 0.02, z], [w * 0.45, 0.05, w * 0.36]]);
  for (let i = 0; i < 4; i++) out.push([CONE6, '#6c4327', [x + (i % 2 ? 1 : -1) * w * 0.8, y + 0.1, z + (i > 1 ? 0.2 : -0.1)], [w * 0.35, 0.35, w * 0.35], [0, i, 0], true]);
  for (const [s, dy] of branches) out.push([CYL, '#6c4327', [x + s * (w + 0.2), y + h * dy, z], [0.055, 0.55, 0.055], [0, 0, -s * 1.25]]);
}

// ---- Lave : croûte sombre qui dérive sur un fond incandescent, calculée par la carte graphique
const LAVA_FRAG = (mode) => `
  uniform float time; uniform float level; uniform vec3 fogc; uniform float heat; uniform float flow; uniform float cool; uniform float jet;
  varying vec3 vW; varying vec2 vU;
  float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
  void main(){
    ${mode === 'cut' ? `float top = level + sin(vW.x * 2.6 + time * 2.2) * 0.07 + sin(vW.x * 5.3 - time * 3.1) * 0.04;
    if (vW.y > top) discard;
    vec2 p = vW.xy * vec2(0.55, 0.75) + vec2(0.0, -time * 0.12);` : mode === 'jet' ? `if (vU.y > jet - 0.12 + 0.12 * n(vec2(vU.x * 22.0, time * 7.0))) discard;
    vec2 p = vec2(vU.x * 9.0, vU.y * 2.2 - time * 3.4);` : mode === 'flow' ? `float run = flow + 2.2 * n(vec2(vU.x * 7.0, 3.0)) + 0.3 * n(vec2(vU.x * 23.0, time));
    if (vW.y < run || n(vec2(vU.x * 5.0 + 9.0, vW.y * 0.25)) < 0.3 + cool * 0.7) discard;
    vec2 p = vec2(vU.x * 3.0, vW.y * 0.5 + time * 0.9);` : 'vec2 p = vW.xz * 0.34 + vec2(time * 0.06, time * 0.09);'}
    // Grandes plaques sombres, séparées par des veines plus claires : calme, pour bien voir les combattants
    vec2 q = p + 0.7 * vec2(n(p * 1.3 + time * 0.07), n(p * 1.3 + 7.0 - time * 0.06));
    float a = n(q);
    float vein = 1.0 - abs(2.0 * n(q * 1.15 + 3.7) - 1.0);
    vec3 c = mix(vec3(0.30, 0.022, 0.008), vec3(0.62, 0.075, 0.012), smoothstep(0.2, 0.8, a));
    c = mix(c, vec3(1.0, 0.27, 0.025), smoothstep(0.72, 0.93, vein) * 0.75);
    c = mix(c, vec3(1.0, 0.62, 0.16), smoothstep(0.93, 1.0, vein) * 0.7);
    ${mode === 'cut' ? 'c = mix(c, vec3(1.0, 0.8, 0.3), smoothstep(0.28, 0.0, top - vW.y));' : ''}
    ${mode === 'cut' || mode === 'top' ? 'c = mix(c, vec3(1.0, 0.17, 0.01), heat * (0.42 + 0.14 * sin(time * 23.0)));' : ''}
    ${mode === 'jet' ? 'c = mix(vec3(0.62, 0.05, 0.008), vec3(1.0, 0.2, 0.015), smoothstep(0.25, 0.7, a)); c = mix(c, vec3(1.0, 0.62, 0.14), smoothstep(0.78, 0.97, vein) * 0.85);' : ''}
    ${mode === 'flow' ? 'c = mix(c, vec3(1.0, 0.17, 0.01), 0.55 - 0.5 * cool); c = mix(c, vec3(1.0, 0.8, 0.3), smoothstep(0.5, 0.0, vW.y - run) * (1.0 - cool)); c *= 1.0 - 0.75 * cool;' : ''}
    ${mode === 'sea' ? 'c = mix(c, fogc, smoothstep(26.0, 150.0, length(vW - cameraPosition)));' : ''}
    gl_FragColor = vec4(c, 1.0);
    #include <colorspace_fragment>
  }`;
function lavaMat(mode, uni) {
  return new THREE.ShaderMaterial({
    uniforms: uni, fog: false, toneMapped: false, side: THREE.DoubleSide,
    vertexShader: 'uniform float time; varying vec3 vW; varying vec2 vU; void main(){ vU = uv; vec4 w = modelMatrix * vec4(position, 1.0);' + (mode === 'jet' ? 'w.xz *= 1.0 + 0.09 * sin(uv.y * 9.0 - time * 16.0) + 0.05 * sin(uv.x * 31.0 + time * 11.0);' : '') + ' vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: LAVA_FRAG(mode),
  });
}

// ---- Champignons : pied, chapeau à pois, deux yeux et une bouche (sourire quand il est petit, moue quand il gonfle)
export function makeMushroom(...a) { return objet(makeMushroom0)(...a); }
function makeMushroom0(q, red, violet = false) {
  const g = new THREE.Group();
  g.position.set(q.x, q.y, -1);
  const capCol = violet ? '#8a3fd1' : red ? '#e23b34' : '#fff3e2';
  const dot = violet ? '#c9f04f' : red ? '#fff6ea' : '#e23b34';
  const stemCol = violet ? '#f0d9b0' : red ? '#fff1dc' : '#e8574a';
  const dots = [[0, 0.99, 0.1, 0.24]];
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3 + 0.5;
    dots.push([Math.cos(a) * 0.72, 0.62, Math.sin(a) * 0.72, 0.2 + (i % 2) * 0.05]);
  }
  // Rayon 1 en largeur, sommet à 1
  const cap = new THREE.Mesh(merge([
    [new THREE.SphereGeometry(1, 28, 10, 0, Math.PI * 2, 0, Math.PI / 2), capCol],
    [new THREE.CylinderGeometry(0.99, 0.55, 0.2, 28, 1), violet ? '#d9b3f0' : red ? '#f6d9bd' : '#ffd9c4', [0, -0.1, 0]],
    [new THREE.TorusGeometry(0.97, 0.055, 8, 28), capCol, [0, 0, 0], 1, [Math.PI / 2, 0, 0]],
    ...dots.map(([x, y, z, r]) => {
      const l = Math.hypot(x, y, z);
      return [new THREE.SphereGeometry(1, 12, 8), dot, [(x / l) * 0.96, (y / l) * 0.96, (z / l) * 0.96], [r, r * 0.8, r]];
    }),
  ]), paintMat);
  const stem = new THREE.Mesh(merge([[new THREE.CylinderGeometry(0.74, 1, 1, 18, 1), stemCol, [0, 0.5, 0]]]), paintMat);
  cap.castShadow = stem.castShadow = true;
  const face = new THREE.Group();
  const eyes = new THREE.Mesh(merge([-1, 1].flatMap((s) => [
    [new THREE.SphereGeometry(1, 14, 10), '#ffffff', [s * 0.19, 0, 0], [0.16, 0.21, 0.1]],
    [new THREE.SphereGeometry(1, 12, 8), '#2a1b1b', [s * 0.17, -0.02, 0.08], [0.075, 0.11, 0.05]],
    [new THREE.SphereGeometry(1, 8, 6), '#ffffff', [s * 0.17 + 0.03, 0.03, 0.125], 0.025],
    [new THREE.SphereGeometry(1, 10, 8), '#ff9d8c', [s * 0.36, -0.22, -0.03], [0.09, 0.06, 0.04]],
  ])), paintMat);
  const mouth = new THREE.Mesh(merge([[new THREE.TorusGeometry(0.15, 0.032, 6, 14, Math.PI), '#4a1f1c', [0, 0, 0], 1, [0, 0, Math.PI]]]), paintMat);
  face.add(eyes, mouth);
  g.add(stem, cap, face);
  let hit = 9;
  return {
    g,
    spring: () => { hit = 0; },
    update(f, dt, t) {
      hit += dt;
      const m = mushAt(q, f);
      // Écrasé puis relâché quand on rebondit dessus
      const sq = hit < 0.7 ? Math.cos(hit * 22) * Math.exp(-hit * 6) * 0.35 : 0;
      const H = m.top - q.y;
      const capH = 0.5 + 0.5 * m.k;
      const w = m.hw * (1 + sq * 0.4);
      const top = H * (1 - sq * 0.5);
      cap.scale.set(w, capH * (1 - sq * 0.6), w * 0.72);
      cap.position.y = top - capH * (1 - sq * 0.6);
      const sw = 0.4 + 0.24 * m.k;
      stem.scale.set(sw, cap.position.y + 0.05, sw * 0.9);
      // Le visage grandit avec lui ; il cligne des yeux de temps en temps
      const fs = 0.72 + 0.62 * m.k;
      face.scale.setScalar(fs);
      face.position.set(0, Math.max(cap.position.y * 0.6, 0.32), sw * 0.8);
      const mood = q.h ? (violet ? -0.9 : 0.9) : 1 - 2 * m.k;
      mouth.position.set(0, -0.27 - Math.min(0, mood) * -0.1, 0.05);
      mouth.scale.y = Math.sign(mood || 1) * Math.max(0.15, Math.abs(mood) * 0.8);
      eyes.scale.y = (t + q.x) % 3.4 < 0.12 || sq > 0.12 ? 0.15 : 1;
    },
  };
}

export function makeVolcano(S) {
  const g = new THREE.Group();
  const R = rng(4711);
  const parts = [];
  coneParts(parts, R);
  const plank = S.surf[S.ladders[0].top];
  for (const p of S.plates) if (Math.abs(p.L - plank.L) > 0.01 || p.y !== plank.y) slab(parts, p, R);

  // L'échelle, et la planche où elle arrive, posée en travers du cratère
  const L = S.ladders[0];
  const wood = () => (R() > 0.5 ? '#c98a4b' : '#b87a3f');
  for (const s of [-1, 1]) parts.push([BOX, '#a86c36', [L.x + s * 0.42, (L.y0 + L.y1) / 2 - 0.1, -0.62], [0.13, L.y1 - L.y0 + 0.2, 0.13]]);
  for (let y = L.y0 + 0.2; y < L.y1 - 0.2; y += 0.55) parts.push([BOX, wood(), [L.x, y, -0.6], [0.92, 0.12, 0.12], [0, 0, (R() - 0.5) * 0.08]]);
  for (let i = 0; i < 4; i++) parts.push([BOX, wood(), [(plank.L + plank.R) / 2, plank.y - 0.07, -0.75 + i * 0.5], [plank.R - plank.L, 0.14, 0.46]]);
  for (const s of [-1, 1]) {
    // Les cordes qui tiennent la planche au bord du cratère
    for (const z of [-0.8, 0.8]) parts.push([CYL, '#e6cf9f', [s * 1.52, plank.y - 0.09, z], [0.035, 1.2, 0.035], [0, 0, Math.PI / 2]]);
  }

  // Souches des îlots
  for (const [x, w, h, br] of [[-11.0, 0.24, 0.5, []], [-9.6, 0.34, 1.5, [[-1, 0.45], [1, 0.65]]], [-4.9, 0.42, 1.5, []], [-3.5, 0.33, 0.7, []], [3.3, 0.24, 0.7, []], [4.6, 0.36, 1.4, []], [9.4, 0.36, 1.35, [[-1, 0.5], [1, 0.8]]], [10.8, 0.25, 0.6, []]]) {
    stump(parts, x, 12.4, -1.55, w, h, br, R);
  }

  // Au loin : d'autres volcans dans la brume, dont un qui fume
  const far = [[-62, -150, 30, 44], [48, -170, 38, 58], [96, -190, 30, 36], [-118, -200, 42, 50], [8, -210, 34, 30]];
  for (const [x, z, r, h] of far) {
    parts.push([new THREE.CylinderGeometry(0.2, 1, 1, 11, 4), (a, b) => (b > 0.3 ? '#8d4a45' : b > 0 ? '#74404a' : '#623847'), [x, h / 2 - 6, z], [r, h, r], [0, x, 0], true, { m: 'lave', e: 0.25 }]);
    parts.push([CYL, '#ffb04a', [x, h - 6.2, z], [r * 0.17, 0.6, r * 0.17]]);
  }
  const rock = new THREE.Mesh(merge(parts), paintMat);
  rock.receiveShadow = true;
  g.add(rock);

  // Lave : la mer dehors, la coupe et la surface dans le cratère
  const uni = { time: { value: 0 }, level: { value: 0 }, fogc: { value: new THREE.Color('#ff9d63') }, heat: { value: 0 }, flow: { value: 99 }, cool: { value: 0 }, jet: { value: 0 } };
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(700, 420).rotateX(-Math.PI / 2).translate(0, S.lava.out, -150), lavaMat('sea', uni));
  sea.frustumCulled = false;
  g.add(sea);
  const sh = new THREE.Shape(CONE.map(([y, i]) => new THREE.Vector2(-i, y)).concat([...CONE].reverse().map(([y, i]) => new THREE.Vector2(i, y))));
  const cut = new THREE.Mesh(new THREE.ShapeGeometry(sh).translate(0, 0, ZF - 0.04), lavaMat('cut', uni));
  g.add(cut);
  const pool = new THREE.Shape();
  pool.moveTo(-1, 0);
  pool.lineTo(1, 0);
  pool.absarc(0, 0, 1, 0, Math.PI, false);
  const topM = lavaMat('top', uni);
  const back = new THREE.Mesh(new THREE.ShapeGeometry(pool, 14).rotateX(-Math.PI / 2), topM);
  const front = new THREE.Mesh(new THREE.PlaneGeometry(2, ZF - 0.04 - ZB).rotateX(-Math.PI / 2), topM);
  back.position.z = ZB;
  front.position.z = (ZF - 0.04 + ZB) / 2;
  g.add(back, front);

  // L'éruption : nappe qui déborde sur le bord, coulées sur les flancs, colonne du geyser
  const boil = new THREE.Group();
  const lip = new THREE.Mesh(new THREE.PlaneGeometry(RIM[2] * 2 + 0.16, 1.1).translate(0, RIM[0] + 0.15, ZF + 0.03), lavaMat('cut', uni));
  const strips = [];
  const strip = (pts) => {
    const geo = sheet(pts.map((r) => r.map((p) => p.slice(0, 3))), false);
    const uv = [];
    for (let i = 0; i < pts.length - 1; i++) for (let j = 0; j < pts[i].length - 1; j++) for (const q of [pts[i][j], pts[i][j + 1], pts[i + 1][j + 1], pts[i][j], pts[i + 1][j + 1], pts[i + 1][j]]) uv.push(q[3], 0);
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    strips.push(new THREE.Mesh(geo, flowM));
  };
  const flowM = lavaMat('flow', uni);
  const fy = [];
  for (let y = 10.05; y > -1.6; y -= 0.7) fy.push(y);
  for (const s of [-1, 1]) {
    strip(fy.map((y) => [0, 0.5, 1].map((u) => [s * (at(y, 2) + 0.09), y, ZF + 0.12 + (ZB - ZF) * u, u * 0.5 + (s > 0 ? 2 : 0)])));
    strip(fy.map((y) => [0, 0.5, 1].map((u) => [s * (at(y, 2) + 0.09 - 0.75 * u), y, ZF + 0.13, 4 + u * 0.35 + (s > 0 ? 2 : 0)])));
  }
  const JH = S.lava.jet.h;
  const prof = [];
  for (let i = 0; i <= 12; i++) prof.push(new THREE.Vector2(1.15 + 0.75 * (i / 12) ** 2, (i / 12) * JH));
  const jet = new THREE.Mesh(new THREE.LatheGeometry(prof, 22), lavaMat('jet', uni));
  jet.position.set(0, RIM[0], -0.9);
  jet.rotation.y = Math.PI; // la couture du motif derrière
  // Bouillons au sommet de la colonne
  const crown = [];
  for (let i = 0; i < 9; i++) crown.push(new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), topM));
  boil.add(lip, jet, ...crown, ...strips);
  boil.visible = false;
  g.add(boil);
  const idle = new Tide(S.lava, 12); // hors combat (écran de choix)

  const mush = S.mushrooms.map((q, i) => makeMushroom(q, i === 0));
  for (const m of mush) g.add(m.g);

  const crowd = makeCrowd(g, [[-15, -1, -27, 0.3], [15, -1, -27, -0.3]], '#b8472f');
  const motes = makeMotes(['#ffb347', '#ff7a2e', '#ffe08a'], [0, 7, -1], [34, 24, 12], -1);
  g.add(motes);
  let level = 0;
  return {
    group: g,
    cheer: crowd.cheer,
    spring: (i) => mush[i].spring(),
    level: () => level,
    update(dt, t, f, tide = idle) {
      level = tide.level(f);
      const j = tide.jetAt(f);
      const k = tide.jet(f);
      // Elle rougeoie quand elle s'apprête à déborder ou qu'elle monte d'un coup
      const want = j && f < j.end ? 1 : Math.min(1, Math.max(0, (tide.level(f + 8) - level) * 1.4 - 0.25));
      uni.heat.value += (want - uni.heat.value) * Math.min(1, dt * 5);
      boil.visible = !!j && f > j.boom - 12;
      if (boil.visible) {
        uni.flow.value = 10.2 - Math.max(0, f - j.boom + 4) * 0.085;
        uni.cool.value = Math.min(1, Math.max(0, (f - j.end - 20) / (j.off - j.end - 20)));
        uni.jet.value = k;
        jet.visible = k > 0;
        crown.forEach((c, i) => {
          c.visible = k > 0;
          const a = i * 2.4 + t * 1.3;
          const r = i ? 1.05 + 0.35 * Math.sin(t * 5 + i * 2) : 0;
          c.position.set(Math.cos(a) * r, RIM[0] + JH * k - 0.55 + 0.45 * Math.sin(t * 9 + i * 1.9), -0.9 + Math.sin(a) * r * 0.7);
          c.scale.setScalar((i ? 0.62 : 1.25) + 0.2 * Math.sin(t * 7 + i * 3));
        });
        lip.visible = level > RIM[0] - 0.05;
      }
      uni.time.value = t;
      uni.level.value = level;
      const r = level > RIM[0] ? RIM[2] + 0.05 : at(Math.max(-3.9, level), 1);
      back.position.y = front.position.y = level - 0.1;
      back.scale.set(r, 1, r * 0.8);
      front.scale.x = r;
      for (const m of mush) m.update(f, dt, t);
      crowd.update(dt, t);
      motes.material.uniforms.time.value = t;
    },
  };
}
