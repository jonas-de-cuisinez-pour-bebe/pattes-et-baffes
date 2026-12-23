// Détails du décor : îles habitées, montgolfières, oiseaux, gradins de spectateurs, lierre, pollen…
// Règle : tout ce qui est fixe est fondu en un seul maillage (couleurs sur les points), tout ce qui
// se répète passe en instances. Aucun matériau à texture, aucune ombre portée : presque gratuit.

import * as THREE from '../vendor/three.module.min.js';

const REDUCED = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const rng = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
export const paintMat = new THREE.MeshLambertMaterial({ vertexColors: true });

const E = new THREE.Euler();
const Q = new THREE.Quaternion();
const M4 = new THREE.Matrix4();
const VP = new THREE.Vector3();
const VS = new THREE.Vector3();

// Une pièce : [géométrie, couleur ou fonction(x, y, z des points de la pièce) → couleur, position, échelle, rotation, facettes]
export function merge(parts) {
  const pos = [];
  const nor = [];
  const col = [];
  const c = new THREE.Color();
  for (const [geo, color, p = [0, 0, 0], s = 1, r = [0, 0, 0], flat = false] of parts) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    const local = g.attributes.position.array.slice();
    const S = Array.isArray(s) ? s : [s, s, s];
    M4.compose(VP.set(...p), Q.setFromEuler(E.set(...r)), VS.set(...S));
    g.applyMatrix4(M4);
    if (flat) g.computeVertexNormals();
    const a = g.attributes.position.array;
    for (let i = 0; i < a.length; i += 3) {
      pos.push(a[i], a[i + 1], a[i + 2]);
      nor.push(g.attributes.normal.array[i], g.attributes.normal.array[i + 1], g.attributes.normal.array[i + 2]);
      if (typeof color === 'function') {
        const t = i - (i % 9); // une couleur par triangle, prise à son centre
        c.set(color((local[t] + local[t + 3] + local[t + 6]) / 3, (local[t + 1] + local[t + 4] + local[t + 7]) / 3, (local[t + 2] + local[t + 5] + local[t + 8]) / 3));
      } else c.set(color);
      col.push(c.r, c.g, c.b);
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return out;
}

const BOX = new THREE.BoxGeometry(1, 1, 1);
const BALL = new THREE.SphereGeometry(1, 10, 7);
const ROCK = new THREE.IcosahedronGeometry(1, 0);
const CONE4 = new THREE.ConeGeometry(1, 1, 4);
const CONE7 = new THREE.ConeGeometry(1, 1, 7);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 7);

function pine(out, x, y, z, s, R) {
  const g = ['#4f9456', '#5fa35a', '#6fb163'][(R() * 3) | 0];
  out.push([CYL, '#8a6a4a', [x, y + 0.08 * s, z], [0.035 * s, 0.2 * s, 0.035 * s]]);
  for (let i = 0; i < 3; i++) out.push([CONE7, g, [x, y + (0.3 + i * 0.17) * s, z], [(0.2 - i * 0.045) * s, 0.28 * s, (0.2 - i * 0.045) * s], [0, i + x * 9, 0], true]);
}
function roundTree(out, x, y, z, s, R) {
  const g = ['#7cba5c', '#8cc665', '#e9a7b4'][(R() * 3) | 0]; // un arbre sur trois est en fleurs
  out.push([CYL, '#8a6a4a', [x, y + 0.12 * s, z], [0.03 * s, 0.26 * s, 0.03 * s]]);
  out.push([ROCK, g, [x, y + 0.36 * s, z], [0.18 * s, 0.17 * s, 0.18 * s], [x, z * 3, 0], true]);
  out.push([ROCK, g, [x + 0.1 * s, y + 0.29 * s, z + 0.05 * s], 0.11 * s, [z, x * 5, 0], true]);
}
function house(out, x, y, z, s, ry, roof) {
  out.push([BOX, '#f3e6cf', [x, y + 0.11 * s, z], [0.26 * s, 0.22 * s, 0.22 * s], [0, ry, 0]]);
  out.push([CONE4, roof, [x, y + 0.31 * s, z], [0.23 * s, 0.2 * s, 0.21 * s], [0, ry + Math.PI / 4, 0], true]);
  const c = Math.cos(ry);
  const k = Math.sin(ry);
  const at = (lx, ly, lz) => [x + (lx * c + lz * k) * s, y + ly * s, z + (-lx * k + lz * c) * s];
  out.push([BOX, '#7d5233', at(-0.05, 0.07, 0.112), [0.06 * s, 0.13 * s, 0.01 * s], [0, ry, 0]]);
  out.push([BOX, '#ffdc8c', at(0.065, 0.12, 0.112), [0.055 * s, 0.06 * s, 0.01 * s], [0, ry, 0]]);
  out.push([BOX, '#c9b79c', at(0.07, 0.36, -0.03), [0.045 * s, 0.14 * s, 0.045 * s], [0, ry, 0]]);
}

// Une île complète, rayon 1 (k : numéro, sert de graine)
export function islandGeo(k) {
  const R = rng(97 + k * 131);
  const out = [];
  const strata = (x, y) => (y > 0.62 ? '#a58d74' : y > 0.1 ? '#b9a48e' : y > -0.5 ? '#a08a78' : '#8f7a6c');
  out.push([new THREE.ConeGeometry(1, 2.2, 9, 5), (x, y) => strata(x, -y), [0, -1.1, 0], 1, [Math.PI, 0, 0], true]);
  for (let i = 0; i < 5; i++) {
    const a = R() * 6.28;
    const h = R();
    out.push([ROCK, h > 0.5 ? '#a99380' : '#96806f', [Math.cos(a) * (0.82 - h * 0.45), -0.3 - h * 0.9, Math.sin(a) * (0.82 - h * 0.45)], 0.16 + R() * 0.12, [a, h, 0], true]);
  }
  out.push([new THREE.CylinderGeometry(1.06, 0.98, 0.28, 11), '#97c96f', [0, 0.1, 0], 1, [0, k, 0], true]);
  out.push([new THREE.CylinderGeometry(1.0, 0.86, 0.2, 9), '#7fb05d', [0, -0.08, 0], 1, [0, k * 2, 0], true]);
  const y = 0.24;
  const n = 5 + (k % 3);
  for (let i = 0; i < n; i++) {
    const a = i * 2.1 + k;
    const r = 0.38 + R() * 0.45;
    (R() > 0.42 ? pine : roundTree)(out, Math.cos(a) * r, y, Math.sin(a) * r, 0.75 + R() * 0.6, R);
  }
  // Un hameau sur les îles paires, un menhir et des cailloux sur les autres
  if (k % 2 === 0) {
    house(out, 0.1, y, 0.28, 1.25, 0.4 - k, '#d2553f');
    house(out, -0.3, y, 0.08, 1, 0.9 - k, '#4f78c0');
  } else out.push([ROCK, '#c3b5a2', [0.05, y + 0.14, 0.15], [0.09, 0.24, 0.07], [0, 0, 0.15], true]);
  for (let i = 0; i < 7; i++) {
    const a = R() * 6.28;
    const r = 0.3 + R() * 0.62;
    out.push([ROCK, ['#79b257', '#88bf60', '#c9bcab'][i % 3], [Math.cos(a) * r, y + 0.02, Math.sin(a) * r], 0.045 + R() * 0.04, [a, 0, 0], true]);
  }
  // Racines qui pendent sous l'herbe
  for (let i = 0; i < 9; i++) {
    const a = R() * 6.28;
    const h = 0.14 + R() * 0.3;
    out.push([CONE4, '#6d9a50', [Math.cos(a) * 0.96, -0.05 - h / 2, Math.sin(a) * 0.96], [0.022, h, 0.022], [Math.PI, 0, 0]]);
  }
  return merge(out);
}

// Un nuage en une pièce, plus sombre dessous
export function cloudGeo(i) {
  const n = 4 + (i % 3);
  const puff = new THREE.SphereGeometry(1, 14, 10);
  const parts = [];
  for (let j = 0; j < n; j++) {
    const mid = j > 0 && j < n - 1 ? 0.45 : 0;
    parts.push([puff, '#ffffff', [j * 1.25 - n * 0.62, Math.sin(j * 1.7 + i) * 0.3 + mid * 0.5, (j % 2) * 0.5], 0.9 + Math.abs(Math.sin(j * 2.3 + i)) * 0.4 + mid]);
  }
  const g = merge(parts);
  const no = g.attributes.normal.array;
  const c = g.attributes.color.array;
  for (let k = 0; k < c.length; k += 3) {
    const u = 0.5 + 0.5 * no[k + 1];
    c[k] = 0.8 + 0.2 * u;
    c[k + 1] = 0.82 + 0.18 * u;
    c[k + 2] = 0.92 + 0.08 * u;
  }
  return g;
}

// ---------------------------------------------------------------- Le monde autour (les deux niveaux)

export function makeSkyLife(scene) {
  const balloons = [];
  const envelope = new THREE.SphereGeometry(1, 16, 12);
  for (const [a, b, x, y, z, s] of [['#e2493f', '#fff1dc', -23, 9, -64, 3.4], ['#3f7fd0', '#ffd36b', 34, 15, -96, 4], ['#5fae6b', '#fff1dc', 6, 24, -150, 5]]) {
    const parts = [
      [envelope, (px, py, pz) => (py < -0.86 ? '#7d5233' : Math.floor(((Math.atan2(pz, px) + Math.PI) / Math.PI) * 4 + 1e-4) % 2 ? a : b), [0, 0, 0], [1, 1.12, 1]],
      [CONE7, a, [0, -1.12, 0], [0.42, 0.5, 0.42], [Math.PI, 0, 0]],
      [BOX, '#a8743f', [0, -1.78, 0], [0.36, 0.26, 0.36]],
      [BOX, '#e0b06a', [0, -1.65, 0], [0.42, 0.05, 0.42]],
      [BALL, '#c98650', [0.07, -1.56, 0.05], 0.09],
      [BALL, '#8f949c', [-0.09, -1.57, 0], 0.08],
    ];
    for (const [i, j] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) parts.push([BOX, '#6b5138', [i * 0.17, -1.45, j * 0.17], [0.015, 0.45, 0.015]]);
    const m = new THREE.Mesh(merge(parts), paintMat);
    m.scale.setScalar(s);
    m.position.set(x, y, z);
    scene.add(m);
    balloons.push({ m, x, y, ph: x });
  }

  // Oiseaux : un V aplati ; l'échelle verticale qui oscille fait battre les ailes
  const bird = new THREE.BufferGeometry();
  bird.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.3, 0, 0, -0.35, 1, 0.42, -0.12, 0, 0, 0.3, -1, 0.42, -0.12, 0, 0, -0.35], 3));
  const N = 16;
  const birds = new THREE.InstancedMesh(bird, new THREE.MeshBasicMaterial({ color: '#5d5a72', side: THREE.DoubleSide }), N);
  birds.frustumCulled = false;
  scene.add(birds);
  const o = new THREE.Object3D();

  const life = (t) => {
    if (REDUCED) t = 8;
    for (const b of balloons) {
      b.m.position.set(b.x + Math.sin(t * 0.05 + b.ph) * 5, b.y + Math.sin(t * 0.35 + b.ph) * 0.9, b.m.position.z);
      b.m.rotation.set(0, t * 0.06 + b.ph, Math.sin(t * 0.5 + b.ph) * 0.03);
    }
    for (let i = 0; i < N; i++) {
      const f = i < 9 ? 0 : 1; // deux vols, en sens opposés
      const k = f ? i - 9 : i;
      const side = k % 2 ? 1 : -1;
      const row = Math.ceil(k / 2);
      const dir = f ? -1 : 1;
      const x = ((t * (f ? 3.2 : 4) + (f ? 60 : 20)) % 170) - 85;
      o.position.set(dir * (x - row * 1.7), (f ? 17 : 10) + Math.sin(t * 0.4 + f) * 2 + Math.sin(t * 1.1 + i) * 0.25, (f ? -80 : -55) + side * row * 1.5);
      o.rotation.set(0, (dir * Math.PI) / 2, 0);
      o.scale.set(0.85, Math.sin(t * 7 + i * 1.9) * 1.3, 0.85);
      o.updateMatrix();
      birds.setMatrixAt(i, o.matrix);
    }
    birds.instanceMatrix.needsUpdate = true;
  };
  life.meshes = [...balloons.map((b) => b.m), birds];
  return life;
}

// Pollen ou pétales qui dérivent autour des combattants : un seul nuage de points, calculé par la carte graphique
export function makeMotes(colors, center, box, rise = 1) {
  const N = REDUCED ? 0 : 70;
  const R = rng(4242);
  const p = [];
  const c = [];
  const col = new THREE.Color();
  for (let i = 0; i < N; i++) {
    p.push(R(), R(), R());
    col.set(colors[i % colors.length]).toArray(c, i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  const m = new THREE.Points(g, new THREE.ShaderMaterial({
    defines: { RISE: (rise * 0.022).toFixed(3) }, // négatif : des braises qui montent
    uniforms: { time: { value: 0 }, c0: { value: new THREE.Vector3(...center) }, box: { value: new THREE.Vector3(...box) } },
    vertexShader: `uniform float time; uniform vec3 c0; uniform vec3 box; attribute vec3 color; varying vec3 vC; varying float vA; varying float vR;
      void main(){
        vec3 q = fract(position + vec3(time * 0.018 * (0.6 + position.z), -time * RISE * (0.5 + position.x), 0.0));
        vA = smoothstep(0.0, 0.12, q.x) * smoothstep(1.0, 0.88, q.x) * smoothstep(0.0, 0.12, q.y) * smoothstep(1.0, 0.88, q.y);
        vec3 w = c0 + (q - 0.5) * box;
        w.x += sin(time * 0.7 + position.x * 40.0) * 0.5; w.y += sin(time * 0.9 + position.z * 40.0) * 0.3;
        vC = color; vR = time * (1.0 + position.y) + position.x * 6.0;
        vec4 mv = viewMatrix * vec4(w, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = (170.0 + 150.0 * position.z) / -mv.z;
      }`,
    fragmentShader: `varying vec3 vC; varying float vA; varying float vR;
      void main(){ vec2 u = gl_PointCoord - 0.5; float s = sin(vR), k = cos(vR); u = mat2(k, -s, s, k) * u; u.y *= 2.1;
        float d = length(u); if (d > 0.5) discard;
        gl_FragColor = vec4(vC, vA * 0.8 * smoothstep(0.5, 0.36, d));
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, fog: false, toneMapped: false,
  }));
  m.frustumCulled = false;
  return m;
}

// ---------------------------------------------------------------- Le public

const FURS = ['#e2803a', '#9a6a42', '#f2ece2', '#7bbf5a', '#4a4550', '#9aa4b4', '#efa3b0', '#e8b04c'];
function fanGeo(kind) {
  const p = [
    [BALL, '#ffffff', [0, 0.3, 0], [0.26, 0.32, 0.23]],
    [BALL, '#ffffff', [0, 0.74, 0.02], [0.27, 0.25, 0.25]],
    [BALL, '#ffffff', [0, 0.68, 0.22], [0.12, 0.09, 0.1]],
    [ROCK, '#1d1a1f', [0, 0.72, 0.32], 0.035],
    [ROCK, '#1d1a1f', [-0.1, 0.8, 0.235], 0.035],
    [ROCK, '#1d1a1f', [0.1, 0.8, 0.235], 0.035],
    [BALL, '#ffffff', [-0.3, 0.62, 0.05], [0.07, 0.2, 0.07], [0, 0, 0.5]],
    [BALL, '#ffffff', [0.3, 0.62, 0.05], [0.07, 0.2, 0.07], [0, 0, -0.5]],
  ];
  for (const s of [-1, 1]) {
    if (kind === 0) p.push([BALL, '#ffffff', [s * 0.19, 0.95, 0], [0.09, 0.09, 0.05]]);
    else if (kind === 1) p.push([BALL, '#ffffff', [s * 0.1, 1.14, -0.02], [0.06, 0.24, 0.045], [0, 0, -s * 0.14]]);
    else p.push([CONE4, '#ffffff', [s * 0.16, 1.02, 0], [0.09, 0.2, 0.06], [0, 0, -s * 0.25]]);
  }
  return merge(p);
}

// Gradins flottants : [x, y, z, rotation]. Le public sautille, et bondit pendant quelques secondes après un K.-O.
export function makeCrowd(group, stands, cloth) {
  const wood = [];
  const seats = [];
  const R = rng(777);
  for (const [x, y, z, ry] of stands) {
    const c = Math.cos(ry);
    const s = Math.sin(ry);
    const at = (lx, ly, lz) => [x + lx * c + lz * s, y + ly, z - lx * s + lz * c];
    const rot = [0, ry, 0];
    for (let r = 0; r < 3; r++) {
      wood.push([BOX, r % 2 ? '#c79a62' : '#b98a55', at(0, r * 0.62 - 0.31, -r * 0.9), [7.4 - r * 0.5, 0.62, 0.9], rot]);
      wood.push([BOX, '#e0bb7d', at(0, r * 0.62 + 0.02, -r * 0.9 + 0.44), [7.5 - r * 0.5, 0.1, 0.1], rot]);
      const n = 7 - r;
      for (let i = 0; i < n; i++) seats.push([...at((i - (n - 1) / 2) * 0.98 + (R() - 0.5) * 0.2, r * 0.62, -r * 0.9), ry + (R() - 0.5) * 0.4, 0.92 + R() * 0.3]);
    }
    wood.push([BOX, cloth, at(0, -0.3, 0.47), [7.1, 0.46, 0.04], rot]);
    for (let i = 0; i < 9; i++) wood.push([CONE4, i % 2 ? '#ffe2a0' : cloth, at((i - 4) * 0.8, -0.72, 0.47), [0.42, 0.42, 0.03], [Math.PI, ry, 0, 'YXZ']]);
    wood.push([CONE7, '#a99380', at(0, -1.9, -0.9), [3.6, 2.6, 1.7], [Math.PI, ry, 0, 'YXZ'], true]);
    wood.push([ROCK, '#8f7a6c', at(-1.8, -1.3, -0.8), 0.9, [1, ry, 0], true], [ROCK, '#96806f', at(1.7, -1.4, -0.9), 1, [2, ry, 0], true]);
    for (const e of [-1, 1]) {
      wood.push([CYL, '#8a5f38', at(e * 3.85, 1.1, 0.3), [0.06, 3, 0.06]]);
      wood.push([BALL, '#e5b24a', at(e * 3.85, 2.65, 0.3), 0.13]);
      wood.push([BOX, cloth, at(e * 3.85 - e * 0.42, 2.2, 0.3), [0.8, 0.55, 0.03], rot]);
    }
  }
  group.add(new THREE.Mesh(merge(wood), paintMat));
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const sets = [0, 1, 2].map((k) => {
    const list = seats.filter((_, i) => i % 3 === k);
    const m = new THREE.InstancedMesh(fanGeo(k), mat, list.length);
    m.frustumCulled = false;
    const col = new THREE.Color();
    list.forEach((_, i) => m.setColorAt(i, col.set(FURS[(i * 5 + k * 3) % FURS.length])));
    group.add(m);
    return { m, list };
  });
  const o = new THREE.Object3D();
  let joy = 0;
  return {
    cheer() { joy = 2.6; },
    update(dt, t) {
      joy = Math.max(0, joy - dt);
      if (REDUCED) t = 0;
      const amp = 0.07 + 0.5 * Math.min(1, joy);
      const sp = joy > 0 ? 9 : 4;
      for (const { m, list } of sets) {
        list.forEach(([x, y, z, ry, s], i) => {
          const ph = x * 3.1 + i * 1.7;
          o.position.set(x, y + Math.abs(Math.sin(t * sp + ph)) * amp, z);
          o.rotation.set(0, ry, Math.sin(t * sp * 0.5 + ph) * 0.08);
          o.scale.setScalar(s);
          o.updateMatrix();
          m.setMatrixAt(i, o.matrix);
        });
        m.instanceMatrix.needsUpdate = true;
      }
    },
  };
}

// ---------------------------------------------------------------- L'arène

export function arenaDetails(g, B, W, D) {
  const R = rng(31337);
  const parts = [];
  const zF = D / 2;
  // Demi-largeur du dessous rocheux à la hauteur y
  const P = B.poly.map(([x, y]) => [x * 0.955, y * 0.94 - 0.42]);
  const half = (y) => {
    let w = 0;
    P.forEach(([x1, y1], i) => {
      const [x2, y2] = P[(i + 1) % P.length];
      if ((y1 - y) * (y2 - y) <= 0 && y1 !== y2) w = Math.max(w, Math.abs(x1 + ((x2 - x1) * (y - y1)) / (y2 - y1)));
    });
    return w;
  };
  // Pierres taillées qui affleurent dans la roche
  for (let i = 0; i < 30; i++) {
    const y = -0.95 - R() * R() * 4.2;
    const w = half(y) - 0.5;
    if (w <= 0) continue;
    const x = (R() * 2 - 1) * w;
    const s = 0.1 + R() * 0.17;
    parts.push([BOX, ['#b3a294', '#a09083', '#ab9b8d'][i % 3], [x, y, 2.5], [s * 4.2, s * 1.5, 0.14]]);
  }
  // Lianes et touffes accrochées sous le liseré doré
  for (let i = 0; i < 20; i++) {
    const x = (R() * 2 - 1) * (W / 2 - 0.3);
    const L = 0.2 + R() * R() * 1.2;
    const n = Math.ceil(L / 0.1);
    for (let k = 0; k < n; k++) parts.push([ROCK, k % 2 ? '#6fa352' : '#86ba5e', [x + Math.sin(k * 0.9 + i) * 0.05, -0.44 - k * 0.1, zF + 0.04], [0.055 - k * 0.002, 0.065, 0.035], [0, 0, k + i], true]);
    if (i % 3 === 0) parts.push([ROCK, i % 2 ? '#f3a6bb' : '#fff0b8', [x, -0.46 - n * 0.1, zF + 0.06], 0.05, [i, 0, 0], true]);
  }
  // Médaillons sculptés sur la tranche
  for (const x of [-6, -3, 0, 3, 6]) {
    if (Math.abs(x) > W / 2 - 0.6) continue;
    parts.push([new THREE.CylinderGeometry(0.17, 0.17, 0.05, 18), '#e5b24a', [x, -0.25, zF + 0.05], 1, [Math.PI / 2, 0, 0]]);
    parts.push([ROCK, '#8a5a2c', [x, -0.28, zF + 0.075], [0.07, 0.055, 0.02]]);
    for (const [dx, dy] of [[-0.085, -0.2], [-0.03, -0.165], [0.03, -0.165], [0.085, -0.2]]) parts.push([ROCK, '#8a5a2c', [x + dx, dy, zF + 0.075], [0.024, 0.03, 0.02]]);
  }
  // Herbe et fleurs dans les joints du bord arrière, derrière les combattants
  for (let i = 0; i < 44; i++) {
    const x = (R() * 2 - 1) * (W / 2 - 0.2);
    const z = -D / 2 + 0.12 + R() * 0.3;
    const h = 0.1 + R() * 0.14;
    for (const a of [-0.35, 0, 0.35]) parts.push([CONE4, i % 2 ? '#7db657' : '#94c868', [x + a * 0.14, h / 2, z], [0.03, h, 0.03], [0, i, -a]]);
    if (i % 4 === 0) parts.push([ROCK, ['#fff6e0', '#f3a6bb', '#ffd869'][i % 3], [x, h + 0.04, z], 0.05, [i, 0, 0], true]);
  }
  // Deux mâts au fond, reliés par une guirlande de fanions
  const zB = -D / 2 - 0.1;
  const X = W / 2 - 0.5;
  for (const s of [-1, 1]) {
    parts.push([CYL, '#9a6b3f', [s * X, 2.35, zB], [0.07, 5.5, 0.07]], [BALL, '#e5b24a', [s * X, 5.2, zB], 0.15]);
    for (const y of [0.4, 2, 3.6]) parts.push([CYL, '#e5b24a', [s * X, y, zB], [0.1, 0.07, 0.1]]);
  }
  const F = ['#e2493f', '#fff1dc', '#3f7fd0', '#ffd36b', '#5fae6b'];
  const n = 34;
  const rope = (u) => 5 - 0.7 * (1 - (2 * u - 1) ** 2);
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n;
    const x = -X + 2 * X * u;
    const sl = Math.atan2(rope(u + 0.01) - rope(u - 0.01), 0.04 * X);
    parts.push([BOX, '#f5ead6', [x, rope(u), zB], [(2 * X) / n + 0.02, 0.025, 0.025], [0, 0, sl]]);
    parts.push([CONE4, F[i % 5], [x, rope(u) - 0.13, zB], [0.13, 0.25, 0.012], [Math.PI, 0, -sl]]);
  }
  g.add(new THREE.Mesh(merge(parts), paintMat));
  const crowd = makeCrowd(g, [[-14, -1.6, -17, 0.5], [14, -1.6, -17, -0.5]], '#d2453c');
  const motes = makeMotes(['#ffd9e2', '#ffffff', '#fff0b8'], [0, 2.5, -1], [30, 14, 12]);
  g.add(motes);
  return { cheer: crowd.cheer, update(dt, t) { crowd.update(dt, t); motes.material.uniforms.time.value = t; } };
}

// ---------------------------------------------------------------- La tour du château

export function castleDetails(g, S, tower, D) {
  const R = rng(9001);
  const parts = [];
  const zF = D / 2;
  const R0 = (tower.R - tower.L) / 2;
  const TX = (tower.L + tower.R) / 2;
  const onTower = (deg, r) => {
    const a = (deg * Math.PI) / 180;
    return [TX + r * Math.cos(a), r * Math.sin(a), Math.PI / 2 - a];
  };
  const leaves = [];
  const vine = (at, y0, y1, w) => {
    // du bas vers le haut, de plus en plus fin
    for (let y = y0; y < y1; y += 0.13) {
      const k = (y - y0) / (y1 - y0);
      const n = 1 + Math.round((1 - k) * 2);
      for (let i = 0; i < n; i++) leaves.push([at(Math.sin(y * 1.1) * 0.35 + (R() - 0.5) * w * (1.15 - k)), y + R() * 0.12, 0.11 + R() * 0.11]);
    }
  };
  // Piliers : lierre, corbeaux sous la corniche
  for (const b of S.blocks) {
    if (b === tower) continue;
    const R1 = near(b.R, tower.L) ? b.R - 0.1 : b.R;
    const flag = S.spawn.find(([x]) => x >= b.L && x <= b.R)?.[0] ?? 99;
    for (let x = b.L + 0.25; x < R1 - 0.1; x += 0.55) if (Math.abs(x - flag) > 1) parts.push([BOX, '#e4d6bd', [x, b.top - 0.64, zF + 0.05], [0.2, 0.26, 0.2]]);
    vine((d) => [b.L + 0.45 + d, zF + 0.04, 0], b.top - 9, b.top - 1.2, 0.9);
    for (let i = 0; i < 9; i++) {
      const x = b.L + 0.4 + R() * (R1 - b.L - 0.8);
      const h = 0.1 + R() * 0.12;
      for (const a of [-0.35, 0, 0.35]) parts.push([CONE4, i % 2 ? '#7db657' : '#94c868', [x + a * 0.14, b.top + h / 2, -zF + 0.55], [0.03, h, 0.03], [0, i, -a]]);
    }
  }
  // Tour bleue : corbeaux, boucliers, jardinières, lierre
  for (let deg = 12; deg <= 168; deg += 12) {
    const [x, z, ry] = onTower(deg, R0 + 0.08);
    parts.push([BOX, '#f2e7d3', [x, tower.top - 0.72, z], [0.24, 0.36, 0.26], [0, ry, 0]]);
  }
  for (const [deg, c] of [[48, '#e2493f'], [132, '#ffd36b']]) {
    const [x, z, ry] = onTower(deg, R0 + 0.07);
    parts.push([CYL, '#e5b24a', [x, tower.top - 2.6, z], [0.44, 0.08, 0.44], [Math.PI / 2, ry, 0, 'YXZ']]);
    parts.push([BALL, c, [x, tower.top - 2.6, z], [0.34, 0.34, 0.13], [0, ry, 0]]);
    parts.push([BALL, '#e5b24a', [x + Math.sin(ry) * 0.12, tower.top - 2.6, z + Math.cos(ry) * 0.12], 0.09]);
  }
  for (const [deg, y] of [[90, 2.4], [90, 7.3], [58, 10.4], [124, 5]]) {
    const [x, z, ry] = onTower(deg, R0 + 0.16);
    parts.push([BOX, '#a8743f', [x, y - 0.26, z], [0.95, 0.2, 0.26], [0, ry, 0]]);
    for (let i = 0; i < 7; i++) {
      const u = (i - 3) * 0.13;
      parts.push([ROCK, ['#f3a6bb', '#79b257', '#ffd869', '#88bf60', '#e2493f'][i % 5], [x + Math.cos(ry) * u, y - 0.1 + (i % 2) * 0.05, z - Math.sin(ry) * u + 0.03], 0.09, [i, 0, 0], true]);
    }
  }
  vine((d) => { const [x, z, ry] = onTower(118 + d * 24, R0 + 0.04); return [x, z, ry]; }, -9, 4.2, 1);
  vine((d) => { const [x, z, ry] = onTower(48 + d * 20, R0 + 0.04); return [x, z, ry]; }, -5, 8.8, 0.8);
  g.add(new THREE.Mesh(merge(parts), paintMat));

  const ivy = new THREE.InstancedMesh(merge([[ROCK, '#ffffff', [0, 0, 0], [1, 1.1, 0.45], [0, 0, 0], true]]), paintMat, leaves.length);
  const o = new THREE.Object3D();
  const c = new THREE.Color();
  leaves.forEach(([[x, z, ry], y, s], i) => {
    o.position.set(x, y, z);
    o.rotation.set(0, ry, i * 1.3);
    o.scale.setScalar(s);
    o.updateMatrix();
    ivy.setMatrixAt(i, o.matrix);
    ivy.setColorAt(i, c.set(['#5c9148', '#6fa652', '#82b85f', '#4f8344'][i % 4]));
  });
  ivy.frustumCulled = false;
  g.add(ivy);

  const crowd = makeCrowd(g, [[2.5, -10.5, -26, 0.05], [28, 4, -26, -0.45]], '#4f6fc4');
  const motes = makeMotes(['#ffe0a0', '#ffc27a', '#fff3d6'], [2.5, 7, -1], [32, 22, 12]);
  g.add(motes);
  return { cheer: crowd.cheer, update(dt, t) { crowd.update(dt, t); motes.material.uniforms.time.value = t; } };
}
const near = (a, b) => Math.abs(a - b) < 1e-6;

// Le château au loin, d'une seule pièce : murs, toits, fenêtres éclairées, village au pied
export function farCastleGeo(T) {
  const R = rng(515);
  const wall = '#efe0c8';
  const roof = '#5068b8';
  const p = [
    [new THREE.ConeGeometry(36, 40, 11, 5), (x, y) => (y < -13 ? '#a58d74' : y < 2 ? '#b9a48e' : '#9c8675'), [0, -20.6, 0], 1, [Math.PI, 0, 0], true],
    [new THREE.CylinderGeometry(37.5, 36, 1.6, 13), '#97c96f', [0, -0.6, 0], 1, [0, 0, 0], true],
    [BOX, wall, [-1, 11, -4], [13, 22, 11]],
    [BOX, '#d9c8ab', [-1, 22, -4], [14, 1, 12]],
    [CONE4, roof, [-1, 26.4, -4], [9.8, 8, 9.8], [0, Math.PI / 4, 0], true],
    [CYL, wall, [4.5, 26, 1], [1.7, 12, 1.7]],
    [CONE7, '#c9503f', [4.5, 34.4, 1], [2.3, 5, 2.3]],
  ];
  const win = (x, y, z, w, h, ry = 0) => p.push([BOX, '#ffd98c', [x, y, z], [w, h, 0.3], [0, ry, 0]]);
  for (const y of [8, 13, 18]) for (const x of [-5, -1, 3]) win(x, y, 1.6, 1.1, 2);
  for (const [x, z, r, h] of T) {
    p.push([new THREE.CylinderGeometry(r, r * 1.05, h, 14), wall, [x, h / 2, z]]);
    p.push([new THREE.CylinderGeometry(r * 1.12, r * 1.02, 1.3, 14), '#d9c8ab', [x, h - 0.5, z]]);
    p.push([new THREE.ConeGeometry(r * 1.3, r * 2.3, 14), roof, [x, h + r * 1.15, z]]);
    p.push([CYL, '#3b3431', [x, h + r * 2.3 + 0.9, z], [0.12, 2.6, 0.12]]);
    for (let y = 9; y < h - 3; y += 6) win(x, y, z + r * 1.03, 0.9, 1.8);
  }
  for (let i = 0; i < T.length; i++) {
    const [x1, z1] = T[i];
    const [x2, z2] = T[(i + 1) % T.length];
    const len = Math.hypot(x2 - x1, z2 - z1);
    const ry = -Math.atan2(z2 - z1, x2 - x1);
    p.push([BOX, wall, [(x1 + x2) / 2, 5.5, (z1 + z2) / 2], [len, 11, 2.4], [0, ry, 0]]);
    const n = Math.floor(len / 2.3);
    for (let k = 1; k < n; k++) p.push([BOX, wall, [x1 + ((x2 - x1) * k) / n, 11.7, z1 + ((z2 - z1) * k) / n], [1.1, 1.4, 2.4], [0, ry, 0]]);
  }
  // Porte, chemin, maisons et arbres devant les murs
  p.push([BOX, '#7d5233', [0, 3, 13.9], [4.4, 6, 0.6]], [CYL, '#7d5233', [0, 6, 13.9], [2.2, 0.6, 2.2], [Math.PI / 2, 0, 0]]);
  p.push([BOX, '#dcc79d', [0, 0.25, 23], [4, 0.1, 18]]);
  for (const [x, z, ry, c] of [[-9, 24, 0.3, '#d2553f'], [8, 26, -0.4, '#d2553f'], [-17, 21, 0.5, '#4f78c0'], [15, 22, -0.2, '#e0964a'], [-5, 30, 0.1, '#e0964a']]) house(p, x, 0.2, z, 17, ry, c);
  for (let i = 0; i < 20; i++) {
    const a = 0.25 + R() * 2.65;
    const r = 26 + R() * 8;
    const x = Math.cos(a) * r;
    if (Math.abs(x) > 3.5) (i % 3 ? pine : roundTree)(p, x, 0.2, Math.sin(a) * r, 8 + R() * 6, R);
  }
  return merge(p);
}
