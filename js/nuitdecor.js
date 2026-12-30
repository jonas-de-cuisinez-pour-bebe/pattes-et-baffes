// Décor du pont des étoiles, d'après le dessin : le pont bleu sur ses nombreux piliers, les deux téléporteurs à fond rouge et
// au dôme doré, l'escalier de nuages, les trois étoiles et le croissant de lune. Autour, tout ce qui fait rêver la nuit :
// étoiles qui scintillent, étoiles filantes, constellations, lanternes, hiboux, chat endormi, moutons à compter.
import * as THREE from '../vendor/three.module.min.js';
import { objet } from './beau/formes.js';
import { makeMotes, merge, paintMat } from './details.js';
import { FOND } from './nuit.js';

const REDUCED = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const rng = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const { sin, cos, PI, abs, max, min } = Math;
const BOX = new THREE.BoxGeometry(1, 1, 1);
const BALL = new THREE.SphereGeometry(1, 16, 12);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 16);
const CONE = new THREE.ConeGeometry(1, 1, 16);
const BLEU = '#3a70b8';
const CLAIR = '#7fb2ec';
const FONCE = '#22427f';
const VERT = '#2fc49a';
const ROUGE = '#e23a35';
const OR = '#ffce3a';
const NOIR = '#23263f';

// ---------------------------------------------------------------- Les lueurs : une seule série de carrés, additionnés à l'image
// Chaque lueur : [x, y, z, rayon, couleur, force, scintille (0 à 1), genre (0 ronde, 1 à quatre branches), couchée]
function makeLueurs(L) {
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  geo.instanceCount = L.length;
  const C = new THREE.Color();
  const lieu = new THREE.InstancedBufferAttribute(new Float32Array(L.length * 4), 4);
  const teinte = new THREE.InstancedBufferAttribute(new Float32Array(L.length * 4), 4);
  const style = new THREE.InstancedBufferAttribute(new Float32Array(L.length * 4), 4);
  L.forEach(([x, y, z, r, c, f, s = 0, g = 0, plat = 0], i) => {
    lieu.setXYZW(i, x, y, z, r);
    C.set(c);
    teinte.setXYZW(i, C.r, C.g, C.b, f);
    style.setXYZW(i, s, g, plat, (i * 2.399) % 6.283);
  });
  geo.setAttribute('lieu', lieu);
  geo.setAttribute('teinte', teinte);
  geo.setAttribute('style', style);
  const mat = new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 } },
    vertexShader: `uniform float t; attribute vec4 lieu; attribute vec4 teinte; attribute vec4 style; varying vec2 vU; varying vec4 vC; varying float vG;
      void main(){
        vU = position.xy; vG = style.y;
        float k = 1.0 - style.x * (0.5 + 0.32 * sin(t * 2.1 + style.w) + 0.18 * sin(t * 5.3 + style.w * 3.0));
        vC = vec4(teinte.rgb, teinte.a * k);
        vec4 m = viewMatrix * vec4(lieu.xyz, 1.0);
        if (style.z > 0.5) m = viewMatrix * vec4(lieu.xyz + vec3(position.x * lieu.w, 0.0, position.y * lieu.w * 0.5), 1.0);
        else m.xy += position.xy * lieu.w * (0.9 + 0.1 * k);
        gl_Position = projectionMatrix * m;
      }`,
    fragmentShader: `varying vec2 vU; varying vec4 vC; varying float vG;
      void main(){
        float d = length(vU);
        float r = pow(max(0.0, 1.0 - d), 2.4);
        vec2 a = abs(vU);
        float b = (0.012 / (a.x + 0.012) * 0.9 + 0.012 / (a.y + 0.012) * 0.9) * pow(max(0.0, 1.0 - d), 1.6) + pow(max(0.0, 1.0 - d * 2.6), 2.0);
        gl_FragColor = vec4(vC.rgb * vC.a * mix(r, b, vG), 1.0);
      }`,
    blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false, toneMapped: false,
  });
  const m = new THREE.Mesh(geo, mat);
  m.frustumCulled = false;
  m.renderOrder = 3;
  return { m, mat, lieu, teinte };
}

// ---------------------------------------------------------------- Le ciel : mille cinq cents étoiles, plus serrées dans la Voie lactée
function makeEtoiles() {
  const R = rng(9091);
  const N = 1700;
  const p = [], c = [], s = [];
  const C = new THREE.Color();
  for (let i = 0; i < N; i++) {
    const lait = i % 5 < 2;
    let x = (R() - 0.5) * 900;
    let y = -30 + R() * 420;
    if (lait) {
      // Une longue traînée en travers du ciel
      const u = (R() - 0.5) * 1000;
      const v = (R() + R() + R() - 1.5) * 62;
      x = u * 0.86 - v * 0.5;
      y = 165 + u * 0.36 + v * 0.86;
    }
    p.push(x, y, -430);
    C.set(['#ffffff', '#ffe9b8', '#c4dcff', '#ffd0e6', '#ffffff'][i % 5]).multiplyScalar(lait ? 0.35 + R() * 0.5 : 0.5 + R() * 0.6).toArray(c, i * 3);
    s.push(lait ? 1.5 + R() * 1.5 : 2 + R() ** 4 * 7);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  g.setAttribute('taille', new THREE.Float32BufferAttribute(s, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 } },
    vertexShader: `uniform float t; attribute vec3 color; attribute float taille; varying vec3 vC; varying float vB;
      void main(){
        float h = position.x * 0.37 + position.y * 0.71;
        float k = 0.72 + 0.28 * sin(t * (0.9 + fract(h) * 2.4) + h);
        vB = step(5.0, taille); vC = color * k;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = taille * (1.0 + vB * 1.2) * projectionMatrix[1][1] * 0.42;
      }`,
    fragmentShader: `varying vec3 vC; varying float vB;
      void main(){
        vec2 u = gl_PointCoord * 2.0 - 1.0; float d = length(u);
        float r = smoothstep(1.0, 0.2, d);
        vec2 a = abs(u);
        float b = pow(max(0.0, 1.0 - d), 1.5) * (0.06 / (a.x + 0.06) + 0.06 / (a.y + 0.06)) + smoothstep(0.35, 0.0, d);
        gl_FragColor = vec4(vC * mix(r, b, vB), 1.0);
      }`,
    blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false, toneMapped: false,
  });
  const m = new THREE.Points(g, mat);
  m.frustumCulled = false;
  m.renderOrder = -9;
  return { m, mat };
}

// Trois constellations : la Grande Ourse, le Lapin et le Poisson. [points], [traits]
const CONSTELLATIONS = [
  [[8, 104, 5], [[0, 0], [5, 2.2], [9.5, 2], [14.5, 1], [15.5, -4], [23, -4.6], [23.6, 1.6]], [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 3]]],
  [[-66, 84, 5], [[0, 0], [-1, 5], [1.5, 12], [3, 6], [5, 6], [6.8, 12], [9, 5], [8, 0], [4, -2.4]], [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 0]]],
  [[108, 66, 5], [[0, 0], [5, 3.4], [11, 2.6], [15, 0], [11, -2.6], [5, -3.4], [-5, 4], [-5, -4]], [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0], [0, 6], [6, 7], [7, 0]]],
];

// ---------------------------------------------------------------- La lune : un croissant doré qui dort, avec son bonnet de nuit
export const makeLune = objet(makeLune0);
function makeLune0() {
  const g = new THREE.Group();
  const f = new THREE.Shape();
  // Le ventre à droite, les pointes à gauche, comme sur le dessin
  f.absarc(0, 0, 1, -PI * 0.7, PI * 0.7, false);
  const [x0, y0] = [cos(PI * 0.7), sin(PI * 0.7)];
  const cx = -0.78, r = Math.hypot(x0 - cx, y0), a = Math.atan2(y0, x0 - cx);
  f.absarc(cx, 0, r, a, -a, true);
  const croissant = new THREE.ExtrudeGeometry(f, { depth: 0.12, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.12, bevelSegments: 5, curveSegments: 48 });
  const lune = new THREE.Mesh(croissant, new THREE.MeshStandardMaterial({ color: '#ffd68a', emissive: '#ffbe5e', emissiveIntensity: 0.9, roughness: 0.9, fog: false }));
  lune.position.z = -0.06;
  g.add(lune);
  const p = [];
  // L'œil fermé, la joue rose, le petit sourire
  p.push([new THREE.TorusGeometry(0.11, 0.022, 8, 20, PI), '#7a3d12', [0.56, 0.2, 0.2], 1, [0, 0, PI]]);
  for (const k of [-0.8, 0, 0.8]) p.push([CYL, '#7a3d12', [0.56 + 0.13 * sin(k), 0.2 - 0.13 * cos(k), 0.2], [0.014, 0.07, 0.014], [0, 0, k]]);
  p.push([BALL, '#ff8a6a', [0.73, -0.06, 0.17], [0.1, 0.07, 0.03]]);
  p.push([new THREE.TorusGeometry(0.12, 0.022, 8, 20, PI * 0.8), '#7a3d12', [0.46, -0.2, 0.2], 1, [0, 0, PI * 1.12]]);
  for (const [x, y, r2] of [[0.1, -0.72, 0.1], [0.36, -0.62, 0.06], [-0.12, -0.86, 0.05], [0.84, 0.3, 0.05]]) p.push([CYL, '#f0b45e', [x, y, 0.19], [r2, 0.02, r2], [PI / 2, 0, 0]]);
  // Le bonnet : bleu à bande blanche, sa pointe qui retombe, le pompon
  for (let i = 0; i < 9; i++) {
    const u = i / 8;
    p.push([BALL, i % 2 ? '#4a6fe0' : '#3a58c8', [0.02 + 0.7 * u + 0.1 * sin(u * 3), 1.06 + 0.42 * sin(u * 2.5) - 0.62 * u * u, 0.02], [0.42 * (1 - u * 0.78), 0.3 * (1 - u * 0.62), 0.3 * (1 - u * 0.7)], [0, 0, -0.5]]);
  }
  p.push([new THREE.TorusGeometry(0.36, 0.09, 10, 28), '#ffffff', [-0.02, 0.92, 0.02], [1.15, 1.15, 0.8], [PI / 2 + 0.1, 0.2, 0]]);
  p.push([BALL, '#ffffff', [0.92, 0.72, 0.05], 0.13]);
  const traits = new THREE.Mesh(merge(p), new THREE.MeshStandardMaterial({ vertexColors: true, emissive: '#ffffff', emissiveIntensity: 0.12, roughness: 1, fog: false }));
  g.add(traits);
  return g;
}

// ---------------------------------------------------------------- Un nuage dont le dessus arrive à y = 0
export const makeNuageNuit = objet(makeNuageNuit0);
function makeNuageNuit0(hw, seed) {
  const R = rng(seed);
  const p = [];
  const n = hw > 1.3 ? 6 : 5;
  const [B, b] = [new THREE.SphereGeometry(1, 18, 12), new THREE.SphereGeometry(1, 11, 8)];
  // De grosses boules, puis de petites volutes tout autour : le dessus reste presque plat
  const boule = (x, y, z, r, g = B) => p.push([g, '#ffffff', [x, min(y, -r * 0.93), z], r, [0, 0, 0], false, { m: 'lisse', brut: 1 }]);
  for (let i = 0; i < n; i++) {
    const u = ((i + 0.5) / n - 0.5) * 2;
    const r = (0.36 + 0.2 * (1 - u * u) + R() * 0.07) * (hw / 1.4) ** 0.4;
    const x = u * (hw - 0.05);
    boule(x, -r, i % 2 ? 0.15 : -0.12, r);
    boule(x * 0.88, -r, -0.6, r * 0.9);
    for (let k = 0; k < 9; k++) {
      const a = R() * 6.283, h = R() * 1.5 - 1.05, q = Math.sqrt(1 - min(0.95, h * h));
      boule(x + cos(a) * q * r * 0.9, -r + h * r * 0.85, sin(a) * q * r * 0.85, r * (0.32 + R() * 0.3), b);
    }
  }
  // Clair dessus, vert d'eau dessous, sans marche : la couleur suit la hauteur et l'orientation
  const g = merge(p);
  const P = g.attributes.position.array, N = g.attributes.normal.array, C = g.attributes.color.array;
  const [haut, bas] = [new THREE.Color('#f4fffb'), new THREE.Color('#6fb4bf')];
  for (let i = 0; i < C.length; i += 3) {
    const k = min(1, max(0, 0.62 + 0.36 * N[i + 1] + 0.3 * P[i + 1]));
    C[i] = bas.r + (haut.r - bas.r) * k;
    C[i + 1] = bas.g + (haut.g - bas.g) * k;
    C[i + 2] = bas.b + (haut.b - bas.b) * k;
  }
  return g;
}

// ---------------------------------------------------------------- Une étoile bien dodue
function etoileGeo(n, creux, seed) {
  const R = rng(seed);
  const f = new THREE.Shape();
  for (let i = 0; i < n * 2; i++) {
    const a = PI / 2 + (i * PI) / n;
    const r = i % 2 ? creux : 0.88 + R() * 0.14;
    f[i ? 'lineTo' : 'moveTo'](cos(a) * r, sin(a) * r);
  }
  f.closePath();
  const g = new THREE.ExtrudeGeometry(f, { depth: 0.1, bevelEnabled: true, bevelSize: 0.1, bevelThickness: 0.16, bevelSegments: 5 });
  g.translate(0, 0, -0.05);
  return g;
}

// ---------------------------------------------------------------- Un téléporteur : sol rouge, barreaux verts, dôme hachuré d'or. y = 0 : le sol
function profil(hw, H, n = 28) {
  const P = [];
  const droit = 0.45 * H;
  P.push(new THREE.Vector2(hw, 0), new THREE.Vector2(hw, droit));
  for (let i = 1; i <= n; i++) {
    const a = ((i / n) * PI) / 2;
    P.push(new THREE.Vector2(max(1e-3, hw * cos(a)), droit + (H - droit) * sin(a)));
  }
  return P;
}
export const makePorte = objet(makePorte0);
function makePorte0({ hw, haut: H }) {
  const g = new THREE.Group();
  const p = [];
  const Z = min(1.15, hw * 0.75) / hw; // aplati en profondeur, pour rester au-dessus du pont
  p.push([CYL, ROUGE, [0, -0.17, 0], [hw, 0.34, hw * Z]], [CYL, '#ff6a5c', [0, -0.02, 0], [hw * 0.95, 0.045, hw * Z * 0.94]], [CYL, '#a8231f', [0, -0.4, 0], [hw * 0.72, 0.22, hw * Z * 0.72]]);
  p.push([CONE, NOIR, [0, -0.72, 0], [hw * 0.42, 0.5, hw * Z * 0.42], [PI, 0, 0]]);
  // Le contour vert et les barreaux, derrière qui est dedans
  const P = profil(hw * 0.985, H);
  const tour = [...P.map((v) => new THREE.Vector3(v.x, v.y, 0)), ...P.slice(0, -1).reverse().map((v) => new THREE.Vector3(-v.x, v.y, 0))];
  p.push([new THREE.TubeGeometry(new THREE.CatmullRomCurve3(tour, false, 'centripetal'), 90, 0.085, 10), VERT, [0, 0, -hw * Z * 0.5], 1]);
  const n = hw > 2 ? 5 : 3;
  for (let i = 1; i <= n; i++) {
    const x = (i / (n + 1) - 0.5) * 2 * hw;
    p.push([CYL, VERT, [x, H * 0.24, -hw * Z * 0.72], [0.06, H * 0.48, 0.06]], [BALL, '#aef5dc', [x, H * 0.48, -hw * Z * 0.72], 0.1]);
  }
  const m = new THREE.Mesh(merge(p), paintMat);
  m.castShadow = m.receiveShadow = true;
  g.add(m);
  const uni = { t: { value: 0 }, eclat: { value: 0 }, H: { value: H }, hw: { value: hw } };
  const lathe = new THREE.LatheGeometry(profil(hw, H), 48);
  const verre = new THREE.Mesh(lathe, new THREE.ShaderMaterial({
    uniforms: uni,
    vertexShader: `varying vec3 vP; varying vec3 vN; varying vec3 vV;
      void main(){ vP = position; vec4 m = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-m.xyz); gl_Position = projectionMatrix * m; }`,
    fragmentShader: `uniform float t; uniform float eclat; uniform float H; uniform float hw; varying vec3 vP; varying vec3 vN; varying vec3 vV;
      void main(){
        float h = vP.y / H;
        float b = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.0);
        // En bas, des filets de lumière verte qui montent ; en haut, les hachures dorées du dessin
        float f = pow(0.5 + 0.5 * sin(atan(vP.x, vP.z) * 14.0), 6.0) * (0.35 + 0.65 * smoothstep(0.35, 1.0, fract(h * 1.6 - t * 0.7 + sin(vP.x * 3.0) * 0.13)));
        float bas = (1.0 - smoothstep(0.42, 0.6, h));
        vec3 c = vec3(0.12, 0.95, 0.68) * (f * 0.42 + 0.05) * bas;
        float e = smoothstep(0.46, 0.6, h);
        float q = vP.x * 0.9 + vP.y * 0.75;
        float ha = smoothstep(0.55, 0.8, sin(q * 6.5 + sin(vP.x * 2.0) * 0.6)) + 0.6 * smoothstep(0.86, 0.97, sin((vP.x - vP.y) * 3.1 + 0.8));
        c += vec3(1.0, 0.56, 0.03) * (0.07 + 0.42 * min(1.0, ha)) * e * (0.85 + 0.15 * sin(t * 2.0));
        c += mix(vec3(0.2, 1.0, 0.75), vec3(1.0, 0.7, 0.15), e) * b * 0.45;
        c += (vec3(0.45, 1.0, 0.8) * (0.35 + 0.65 * step(0.5, fract(h * 9.0 - t * 5.0)))) * eclat;
        gl_FragColor = vec4(c, 1.0);
      }`,
    blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false,
  }));
  verre.scale.z = Z;
  verre.renderOrder = 5;
  g.add(verre);
  return { g, uni };
}

// ---------------------------------------------------------------- Les bêtes de la nuit
function hibou(p, x, y, z, s, c, ventre) {
  p.push([BALL, c, [x, y + 0.42 * s, z], [0.34 * s, 0.44 * s, 0.3 * s]], [BALL, ventre, [x, y + 0.34 * s, z + 0.1 * s], [0.24 * s, 0.32 * s, 0.23 * s]], [BALL, c, [x, y + 0.88 * s, z], [0.33 * s, 0.28 * s, 0.29 * s]]);
  for (const k of [-1, 1]) {
    p.push([CONE, c, [x + k * 0.2 * s, y + 1.15 * s, z], [0.09 * s, 0.24 * s, 0.07 * s], [0, 0, -k * 0.35]], [BALL, c, [x + k * 0.33 * s, y + 0.44 * s, z - 0.02], [0.09 * s, 0.32 * s, 0.18 * s], [0, 0, k * 0.14]]);
    p.push([CYL, '#f6ead0', [x + k * 0.14 * s, y + 0.91 * s, z + 0.25 * s], [0.14 * s, 0.05 * s, 0.14 * s], [PI / 2, 0, 0]], [CYL, OR, [x + k * 0.1 * s, y + 0.02 * s, z + 0.12 * s], [0.05 * s, 0.07 * s, 0.09 * s]]);
  }
  p.push([CONE, OR, [x, y + 0.8 * s, z + 0.31 * s], [0.05 * s, 0.13 * s, 0.05 * s], [PI, 0, 0]]);
}

// Un chat roulé en boule, son bonnet sur l'oreille
function chat(p, x, y, z) {
  const c = '#e9a05c';
  p.push([BALL, c, [x, y + 0.3, z], [0.6, 0.32, 0.36]], [BALL, '#f7d9b0', [x, y + 0.2, z + 0.14], [0.45, 0.2, 0.26]], [BALL, c, [x - 0.52, y + 0.3, z + 0.12], [0.28, 0.25, 0.25]]);
  for (const k of [-1, 1]) {
    p.push([CONE, c, [x - 0.52 + k * 0.15, y + 0.54, z + 0.1], [0.08, 0.17, 0.06], [0, 0, -k * 0.25]]);
    p.push([new THREE.TorusGeometry(0.05, 0.013, 6, 12, PI), '#3a2418', [x - 0.54 + k * 0.1, y + 0.33, z + 0.36], 1, [0, 0, PI]]);
  }
  p.push([BALL, '#f08a8a', [x - 0.54, y + 0.25, z + 0.38], 0.03]);
  for (let i = 0; i < 9; i++) p.push([BALL, i % 3 ? c : '#c97a3a', [x + 0.58 - i * 0.1, y + 0.13, z + 0.24 + 0.14 * sin(i * 0.4)], 0.095]);
}

function moutonGeo() {
  const p = [];
  for (const [x, y, z, r] of [[0, 0.5, 0, 0.36], [-0.28, 0.52, 0.05, 0.27], [0.26, 0.54, 0.05, 0.27], [0, 0.7, 0.02, 0.27], [-0.12, 0.42, 0.18, 0.25], [0.16, 0.42, 0.18, 0.25], [-0.16, 0.66, 0.12, 0.2], [0.14, 0.68, 0.12, 0.2]]) p.push([BALL, '#ffffff', [x, y, z], r]);
  p.push([BALL, '#4a4560', [0.54, 0.62, 0.1], [0.2, 0.17, 0.16]], [BALL, '#ffffff', [0.47, 0.79, 0.08], 0.13]);
  for (const s of [-1, 1]) p.push([BALL, '#4a4560', [0.46, 0.66, 0.1 + s * 0.18], [0.06, 0.05, 0.11]]);
  p.push([BALL, '#ffffff', [0.62, 0.67, 0.23], 0.04]);
  for (const x of [-0.2, 0.2]) for (const z of [-0.1, 0.16]) p.push([CYL, '#4a4560', [x, 0.12, z], [0.045, 0.26, 0.045]]);
  return merge(p);
}

function zzz() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  x.font = 'italic 900 54px system-ui, sans-serif';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillStyle = '#ffffff';
  x.fillText('z', 32, 32);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export const makeNuit = objet(makeNuit0);
function makeNuit0(S) {
  const g = new THREE.Group();
  const D = S.nuit;
  const R = rng(4177);
  const lueurs = []; // toutes les lumières de la nuit
  const p = [];

  // ---- Le pont : le tablier, sa bordure claire, ses piliers bleus, et des voûtes entre eux
  const LONG = 44;
  const [Z0, Z1] = [1.35, -3.1];
  const zm = (Z0 + Z1) / 2, lz = Z0 - Z1;
  p.push([BOX, BLEU, [0, -0.45, zm], [2 * LONG, 0.9, lz]], [BOX, CLAIR, [0, -0.05, zm], [2 * LONG, 0.12, lz + 0.14]], [BOX, FONCE, [0, -0.93, zm], [2 * LONG, 0.16, lz + 0.2]]);
  for (let i = 0; i < 62; i++) {
    const x = -LONG + 0.7 + i * 1.41;
    for (let k = 0; k < 3; k++) p.push([BOX, ['#6ea4e2', '#7db1ea', '#6299da'][(i * 2 + k * 5) % 3], [x + (k % 2) * 0.7, 0.006, Z0 - 0.75 - k * 1.48], [1.34, 0.03, 1.4]]);
    if (i % 2) p.push([BALL, OR, [x, -0.5, Z0 + 0.02], [0.1, 0.1, 0.05]]);
  }
  // Les piliers du dessin, pas tout à fait réguliers
  const X = [-19.2, -16.6, -13.4, -9.9, -7.6, -5.2, -2.9, -0.6, 2.6, 5, 7.6, 10.6, 12.2, 15.4, 18.6];
  for (let i = 0; i < 6; i++) X.push(22 + i * 3.4, -22.4 - i * 3.4);
  X.sort((a, b) => a - b);
  X.forEach((x, i) => {
    const r = 0.4 + 0.1 * ((i * 7) % 3);
    for (const z of [0.5, -2.3]) {
      p.push([CYL, i % 2 ? BLEU : '#386fbe', [x, -17.5, z], [r, 33, r]], [CYL, CLAIR, [x, -1.25, z], [r + 0.22, 0.5, r + 0.22]], [CYL, FONCE, [x, -1.62, z], [r + 0.1, 0.24, r + 0.1]]);
      for (const y of [-6, -12]) p.push([CYL, CLAIR, [x, y, z], [r + 0.08, 0.2, r + 0.08]]);
    }
    if (i) {
      // La voûte : un demi-anneau aplati d'un pilier au suivant
      const w = x - X[i - 1];
      p.push([new THREE.TorusGeometry(1, 0.16, 8, 20, PI), FONCE, [x - w / 2, -2, 0.62], [w / 2 - 0.35, 0.95, 1.6]]);
    }
  });
  // Le garde-corps du fond, fin, pour laisser voir le ciel
  p.push([BOX, CLAIR, [0, 0.92, Z1 + 0.2], [2 * LONG, 0.1, 0.16]], [BOX, BLEU, [0, 0.42, Z1 + 0.2], [2 * LONG, 0.06, 0.08]]);
  for (let i = 0; i < 89; i++) p.push([BOX, i % 5 ? BLEU : CLAIR, [-LONG + i, 0.45, Z1 + 0.2], [i % 5 ? 0.07 : 0.17, 0.92, i % 5 ? 0.07 : 0.17]]);
  // Les réverbères, et leur flaque de lumière
  const REV = [-31, -22.5, -15.2, -4.6, 6.6, 17, 24, 32];
  for (const x of REV) {
    const z = Z1 + 0.2;
    p.push([CYL, NOIR, [x, 1.9, z], [0.08, 3.8, 0.08]], [CYL, NOIR, [x, 0.25, z], [0.2, 0.5, 0.2]], [CYL, NOIR, [x, 3.72, z], [0.26, 0.1, 0.26]], [CONE, NOIR, [x, 4.62, z], [0.42, 0.36, 0.42]], [BALL, NOIR, [x, 4.84, z], 0.08]);
    for (let k = 0; k < 4; k++) p.push([CYL, NOIR, [x + 0.25 * cos(k * PI / 2 + PI / 4), 4.1, z + 0.25 * sin(k * PI / 2 + PI / 4)], [0.025, 0.7, 0.025]]);
    lueurs.push([x, 4.1, z + 0.3, 1.9, '#ffb450', 0.75, 0.08], [x, 4.1, z + 0.2, 0.55, '#fff0b8', 1.5, 0.06], [x, 0.05, z + 1.9, 3, '#ff9a3a', 0.42, 0.06, 0, 1]);
  }
  hibou(p, -22.5, 4.84, Z1 + 0.2, 0.85, '#8a6a52', '#e6cfae');
  hibou(p, 6.6, 4.84, Z1 + 0.2, 0.95, '#6f6a92', '#d8d3ee');
  hibou(p, 17, 4.84, Z1 + 0.2, 0.75, '#a67c5a', '#f0dcc0');
  // Le chat dort sur la murette, un coussin dessous
  const CHAT = [-5.9, 0.98, Z1 + 0.2];
  p.push([BOX, ROUGE, [CHAT[0], 1.03, CHAT[2]], [1.5, 0.16, 0.8]]);
  chat(p, CHAT[0], 1.1, CHAT[2]);
  // Une guirlande de petites ampoules d'un réverbère à l'autre
  for (let i = 1; i < REV.length; i++) {
    const [a, b] = [REV[i - 1], REV[i]];
    const n = Math.round((b - a) / 0.85);
    for (let k = 1; k < n; k++) {
      const u = k / n;
      const y = 3.65 - 1.0 * min(1, (b - a) / 8) * 4 * u * (1 - u);
      const c = ['#ffd76a', '#8fe8ff', '#ff9ac0', '#b8ff9a'][k % 4];
      p.push([BALL, c, [a + (b - a) * u, y, Z1 + 0.2], 0.07]);
      lueurs.push([a + (b - a) * u, y, Z1 + 0.32, 0.34, c, 0.75, 0.45]);
    }
  }
  const pont = new THREE.Mesh(merge(p), paintMat);
  pont.castShadow = pont.receiveShadow = true;
  g.add(pont);

  // ---- Au loin : des collines qui dorment au-dessus de la mer de nuages, leurs maisons aux fenêtres allumées, un phare
  const q = [];
  const SOMBRES = ['#26386f', '#2c4180', '#213263'];
  for (const [x, y, z, rx, ry, k] of [[-74, -36, -96, 44, 34, 0], [-20, -44, -120, 52, 36, 1], [46, -40, -104, 46, 36, 2], [104, -36, -118, 46, 40, 0], [-128, -38, -130, 50, 44, 1], [16, -52, -150, 70, 52, 2]]) {
    q.push([BALL, SOMBRES[k], [x, y, z], [rx, ry, 22], [0, 0, 0], false, 'herbe']);
    const sol = (u) => y + ry * Math.sqrt(max(0, 1 - u * u)) - 0.4;
    for (let i = 0; i < 9; i++) {
      const u = (i - 4) / 6 + (R() - 0.5) * 0.1;
      const h = 3.4 + R() * 2.6;
      q.push([CONE, ['#1f4a5c', '#255868', '#1a3f52'][i % 3], [x + u * rx, sol(u) + h * 0.45, z + 3 + R() * 3], [h * 0.3, h, h * 0.3], [0, 0, 0], false, { f: 'etage' }]);
      if (i % 2) continue;
      const v = u + 0.09;
      const [hx, hy, hz] = [x + v * rx, sol(v), z + 5];
      q.push([BOX, ['#5a5f9c', '#6a5f98', '#4f6aa0'][i % 3], [hx, hy + 1.1, hz], [2.7, 2.6, 2.2]], [new THREE.ConeGeometry(1, 1, 4), ['#a5476a', '#8a4a86', '#b0593f'][i % 3], [hx, hy + 3.1, hz], [2.3, 1.7, 2], [0, PI / 4, 0]]);
      for (const s of [-0.62, 0.62]) {
        q.push([BOX, '#ffd98a', [hx + s, hy + 1.2, hz + 1.12], [0.6, 0.74, 0.08]]);
        lueurs.push([hx + s, hy + 1.2, hz + 1.4, 1.5, '#ffb347', 1.1, 0.12]);
      }
    }
  }
  const PHARE = [66, -5.6, -98];
  for (let i = 0; i < 6; i++) q.push([CYL, i % 2 ? '#c9405a' : '#e8e6f4', [PHARE[0], PHARE[1] + 1.1 + i * 2.2, PHARE[2]], [1.6 - i * 0.13, 2.2, 1.6 - i * 0.13]]);
  q.push([CYL, NOIR, [PHARE[0], PHARE[1] + 13.4, PHARE[2]], [1.5, 0.3, 1.5]], [CYL, '#fff2b8', [PHARE[0], PHARE[1] + 14.2, PHARE[2]], [0.8, 1.4, 0.8]], [CONE, '#c9405a', [PHARE[0], PHARE[1] + 15.6, PHARE[2]], [1.3, 1.5, 1.3]]);
  lueurs.push([PHARE[0], PHARE[1] + 14.2, PHARE[2] + 2, 7, '#ffe6a0', 1.1, 0.1]);
  // Le pré aux moutons, posé sur un nuage : une barrière au milieu
  const PRE = [17, 10.6, -13];
  for (let i = 0; i < 11; i++) {
    const u = (i - 5) / 5;
    q.push([BALL, (a, b) => `#${new THREE.Color('#8398d0').lerp(new THREE.Color('#eaf4ff'), min(1, max(0, 0.45 + b * 0.55))).getHexString()}`, [PRE[0] + u * 5.6, PRE[1] - 0.75 - 0.25 * (i % 2), PRE[2] + (i % 3) * 0.5 - 0.5], [1.25, 0.95 - 0.3 * abs(u), 1.3], [0, 0, 0], false, 'lisse']);
  }
  q.push([CYL, '#3f8f6a', [PRE[0], PRE[1] - 0.12, PRE[2]], [5.6, 0.26, 1.35]], [CYL, '#57b083', [PRE[0], PRE[1] + 0.01, PRE[2]], [5.5, 0.06, 1.28]]);
  for (const z of [-0.55, 0.55]) q.push([CYL, '#c89a68', [PRE[0], PRE[1] + 0.55, PRE[2] + z], [0.08, 1.1, 0.08]]);
  for (const y of [0.4, 0.8]) q.push([BOX, '#e2b57e', [PRE[0], PRE[1] + y, PRE[2]], [0.09, 0.14, 1.5]]);
  g.add(new THREE.Mesh(merge(q), paintMat));

  // ---- Le ciel
  const ciel = makeEtoiles();
  g.add(ciel.m);
  const traits = [];
  for (const [[cx, cy, k], pts, L] of CONSTELLATIONS) {
    const P = pts.map(([x, y]) => [cx + x * k * 0.8, cy + y * k * 0.8, -400]);
    for (const [a, b] of L) traits.push(...P[a], ...P[b]);
    for (const [x, y, z] of P) lueurs.push([x, y, z, 4.6, '#dfeaff', 1.2, 0.35, 1]);
  }
  const tg = new THREE.BufferGeometry();
  tg.setAttribute('position', new THREE.Float32BufferAttribute(traits, 3));
  const constel = new THREE.LineSegments(tg, new THREE.LineBasicMaterial({ color: '#8fb0f0', transparent: true, opacity: 0.4, fog: false, toneMapped: false, depthWrite: false }));
  constel.frustumCulled = false;
  constel.renderOrder = -8;
  g.add(constel);
  const lune = makeLune();
  const LUNE = [-23, 19.5, -40];
  lune.position.set(...LUNE);
  lune.scale.setScalar(4.3);
  g.add(lune);
  lueurs.push([LUNE[0] + 1.5, LUNE[1], LUNE[2] - 3, 17, '#ffb45a', 0.42, 0.04], [LUNE[0] + 1.5, LUNE[1], LUNE[2] - 2, 8, '#ffd08a', 0.4, 0.05]);

  // ---- Les trois étoiles du dessin : on peut les toucher
  const orMat = new THREE.MeshStandardMaterial({ color: '#ffc81e', emissive: '#ffb000', emissiveIntensity: 0.75, roughness: 0.5, fog: false });
  const etoiles = D.etoiles.map(([x, y, r], i) => {
    const m = new THREE.Mesh(etoileGeo([8, 5, 6][i], [0.56, 0.48, 0.52][i], 31 + i), orMat);
    m.position.set(x, y, -0.5);
    g.add(m);
    const k = lueurs.length;
    lueurs.push([x, y, -0.9, 3.1 * r, '#ffb520', 0.8, 0.25], [x, y, 0.2, 2.7 * r, '#fff3b8', 1, 0.55, 1]);
    return { m, x, y, r, k, joie: 0 };
  });

  // ---- Les téléporteurs
  const portes = D.portes.map((P) => {
    const v = makePorte(P);
    v.g.position.set(P.x, P.y, 0);
    g.add(v.g);
    lueurs.push([P.x, P.y - 1, 0, P.hw * 1.5, '#3fffc0', 0.3, 0.2], [P.x, P.y + P.haut * 0.8, -1.4, P.hw * 1.7, '#ffb820', 0.28, 0.15], [P.x, 0.06, 0, P.hw * 1.3, '#38e8b0', 0.45, 0.15, 0, 1]);
    return v;
  });

  // ---- Les nuages : chacun sa matière, pour se dissoudre grain à grain
  const nuages = D.nuages.map((c, i) => {
    const s = S.plates.find((q2) => abs(q2.y - c.y) < 0.01 && abs((q2.L + q2.R) / 2 - c.x) < 0.3);
    const m = new THREE.Mesh(makeNuageNuit((s.R - s.L) / 2, 17 + i * 11), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, emissive: '#4f86b8', emissiveIntensity: 0.32, alphaHash: true, transparent: true }));
    m.castShadow = true;
    m.position.set(c.x, c.y, 0);
    g.add(m);
    return { m, c, la: 1, k: 0 };
  });

  const ampoules = makeLueurs(lueurs);
  g.add(ampoules.m);

  // ---- Ce qui bouge
  const o = new THREE.Object3D();
  const essaim = (geo, mat, n) => {
    const m = new THREE.InstancedMesh(geo, mat, n);
    m.frustumCulled = false;
    g.add(m);
    return m;
  };
  const moutons = essaim(moutonGeo(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, emissive: '#5a6aa8', emissiveIntensity: 0.35 }), 4);
  // Des lanternes de papier qui montent tout doucement
  const LAMP = 13;
  const papier = merge([[CYL, (x, y) => (y < -0.2 ? '#ffe08a' : y < 0.2 ? '#ffb04a' : '#f0803a'), [0, 0, 0], [0.42, 0.95, 0.42]], [CYL, '#8a3f22', [0, -0.5, 0], [0.36, 0.06, 0.36]], [BALL, '#e8703a', [0, 0.45, 0], [0.42, 0.2, 0.42]]]);
  const lanternes = essaim(papier, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), LAMP);
  const vols = Array.from({ length: LAMP }, (_, i) => ({ x: -34 + i * 5.6 + R() * 3, z: -16 - R() * 26, p: R(), v: 0.012 + R() * 0.008, s: 0.9 + R() * 0.6 }));
  const lueurLampe = makeLueurs(vols.map((v) => [v.x, 0, v.z, 2.6, '#ff9a3a', 0.75, 0.2]));
  g.add(lueurLampe.m);
  // Des chauves-souris devant la lune
  const aile = new THREE.BufferGeometry();
  aile.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.18, 0, 0, -0.25, 1, 0.35, 0.1, 0.5, 0.1, -0.22, 0, 0, -0.25, 1, 0.35, 0.1, 0, 0, 0.18, -1, 0.35, 0.1, 0, 0, -0.25, -0.5, 0.1, -0.22, -1, 0.35, 0.1, 0, 0, -0.25], 3));
  const chauves = essaim(aile, new THREE.MeshBasicMaterial({ color: '#141634', side: THREE.DoubleSide, fog: false }), 6);
  // Les yeux des hiboux : ils clignent
  const YEUX = [[-22.5, 0.85], [6.6, 0.95], [17, 0.75]];
  const yeux = essaim(BALL, new THREE.MeshBasicMaterial({ color: '#1a1420' }), 6);
  // Deux étoiles filantes, chacune son tour
  const file = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    uniforms: { k: { value: 0 } },
    vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform float k; varying vec2 vU; void main(){ float l = pow(vU.x, 2.5) * pow(max(0.0, 1.0 - abs(vU.y * 2.0 - 1.0)), 2.0); gl_FragColor = vec4(vec3(0.85, 0.93, 1.0) * l * k * 1.8, 1.0); }',
    blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false, toneMapped: false,
  }));
  file.renderOrder = -7;
  file.frustumCulled = false;
  g.add(file);
  // Les « z » du chat
  const tz = zzz();
  const Zs = [0, 1, 2].map(() => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tz, color: '#cfe0ff', transparent: true, depthWrite: false, fog: false, toneMapped: false }));
    g.add(s);
    return s;
  });
  const lucioles = makeMotes(['#e6ff8a', '#ffe27a', '#b8ffd0'], [0, 4.5, 0], [40, 14, 9], -0.5);
  g.add(lucioles);

  return {
    group: g,
    cheer(d = 2.6) { for (const e of etoiles) e.joie = max(e.joie, min(1, d / 2.6)); },
    scintille(i) { etoiles[i].joie = 1.6; },
    update(dt, t0, frame, tide, sim, alpha = 1) {
      const t = REDUCED ? 3 : t0;
      const G = sim && sim.nuit;
      ciel.mat.uniforms.t.value = ampoules.mat.uniforms.t.value = lueurLampe.mat.uniforms.t.value = t;
      lucioles.material.uniforms.time.value = t;
      lune.rotation.z = 0.05 * sin(t * 0.5);
      lune.position.y = LUNE[1] + 0.25 * sin(t * 0.4);
      // Les nuages : ils tremblent, s'enfoncent et se dissolvent, puis regonflent
      nuages.forEach((n, i) => {
        const c = G ? G.nuages[i] : null;
        const but = !c || c.mode !== 'parti' ? 1 : 0;
        n.la += (but - n.la) * (1 - Math.exp(-dt * (but ? 9 : 22)));
        const f = c && c.mode === 'fond' ? min(1, (c.t + alpha) / FOND) : 0;
        n.k = f;
        const x = c ? c.px + (c.x - c.px) * alpha : n.c.x + n.c.va * sin((2 * PI * t * 60) / n.c.tour + n.c.ph);
        n.m.position.set(x + (REDUCED ? 0 : f * 0.05 * sin(t * 50 + i)), n.c.y - 0.07 * min(1, f * 5), 0);
        const g2 = 0.55 + 0.45 * n.la;
        n.m.scale.set(g2 * (1 + 0.05 * f), g2 * (1 - 0.1 * f) * (1 + (REDUCED ? 0 : 0.025 * sin(t * 1.6 + i))), g2);
        n.m.material.opacity = but ? n.la * (1 - 0.72 * f * f) : 0.28 * n.la;
        n.m.visible = n.la > 0.03;
      });
      portes.forEach((v, i) => {
        v.uni.t.value = t;
        v.uni.eclat.value = G ? max(0, 1 - G.portes[i].t / 26) * 0.38 : 0;
      });
      for (const [i, e] of etoiles.entries()) {
        e.joie = max(0, e.joie - dt);
        const b = min(1, e.joie);
        const k = e.r * (0.94 + 0.05 * sin(t * 1.7 + i * 2) + 0.28 * b);
        e.m.scale.setScalar(k);
        e.m.rotation.z = 0.12 * sin(t * 0.8 + i) + (REDUCED ? 0 : b * b * 1.2);
        e.m.rotation.y = 0.28 * sin(t * 0.6 + i * 2.2);
        ampoules.teinte.setW(e.k, 0.8 + 1.1 * b);
        ampoules.teinte.setW(e.k + 1, 1 + 1.6 * b);
        ampoules.lieu.setW(e.k + 1, e.r * (2.7 + 2.2 * b));
      }
      ampoules.teinte.needsUpdate = ampoules.lieu.needsUpdate = true;
      // Un mouton, deux moutons, trois moutons…
      for (let i = 0; i < 4; i++) {
        const u = (t * 0.085 + i / 4) % 1;
        const x = -5 + u * 10;
        const saut = max(0, 1 - (x / 1.5) ** 2);
        const pas = saut ? 0 : 0.1 * abs(sin(t * 7 + i));
        o.position.set(PRE[0] + x, PRE[1] + 1.35 * saut + pas, PRE[2] + 0.2);
        o.rotation.set(0, 0, saut ? -0.32 * (x / 1.5) : 0);
        o.scale.setScalar(1.15 * min(1, u * 12, (1 - u) * 12) + 1e-4);
        o.updateMatrix();
        moutons.setMatrixAt(i, o.matrix);
      }
      moutons.instanceMatrix.needsUpdate = true;
      vols.forEach((v, i) => {
        const u = (v.p + t * v.v) % 1;
        const y = -14 + u * 52;
        const x = v.x + 1.2 * sin(t * 0.3 + i * 1.7);
        const s = v.s * min(1, u * 8, (1 - u) * 5);
        o.position.set(x, y, v.z);
        o.rotation.set(0.06 * sin(t * 0.7 + i), t * 0.2 + i, 0.08 * sin(t * 0.5 + i));
        o.scale.setScalar(s + 1e-4);
        o.updateMatrix();
        lanternes.setMatrixAt(i, o.matrix);
        lueurLampe.lieu.setXYZW(i, x, y - 0.1, v.z + 0.4, 2.6 * s);
      });
      lanternes.instanceMatrix.needsUpdate = lueurLampe.lieu.needsUpdate = true;
      for (let i = 0; i < 6; i++) {
        const u = ((t * 2.6 + i * 2.3 + (i % 2) * 5) % 90) - 45;
        o.position.set(LUNE[0] + u, LUNE[1] - 1 + 2.4 * sin(u * 0.16 + i) + i * 0.5, LUNE[2] + 5);
        o.rotation.set(0.5, 0, 0.12 * sin(t + i));
        o.scale.set(1.05, 1.05 * sin(t * 13 + i * 1.7), 1.05);
        o.updateMatrix();
        chauves.setMatrixAt(i, o.matrix);
      }
      chauves.instanceMatrix.needsUpdate = true;
      YEUX.forEach(([x, s], i) => {
        const cligne = (t * 0.31 + i * 0.37) % 1 > 0.965 ? 0.12 : 1;
        const w = 0.035 * s * sin(t * 0.7 + i * 2); // ils suivent le combat du regard
        for (const [k, e] of [-1, 1].entries()) {
          o.position.set(x + e * 0.14 * s + w, 4.84 + 0.91 * s, Z1 + 0.2 + 0.28 * s);
          o.rotation.set(0, 0, 0);
          o.scale.set(0.075 * s, 0.09 * s * cligne, 0.03);
          o.updateMatrix();
          yeux.setMatrixAt(i * 2 + k, o.matrix);
        }
      });
      yeux.instanceMatrix.needsUpdate = true;
      // Une étoile filante toutes les six secondes, jamais au même endroit
      const n = Math.floor(t / 6);
      const u = (t - n * 6) / 0.9;
      file.visible = !REDUCED && u < 1;
      if (file.visible) {
        const h = (n * 0.618) % 1;
        const a = -0.42 - 0.3 * ((n * 0.37) % 1);
        const d = u * 130;
        file.position.set(-150 + h * 260 + cos(a) * d, 175 - 50 * ((n * 0.27) % 1) + sin(a) * d, -395);
        file.rotation.z = a;
        file.scale.set(70, 2.6, 1);
        file.material.uniforms.k.value = sin(PI * u);
      }
      Zs.forEach((s, i) => {
        const v = (t * 0.32 + i / 3) % 1;
        s.position.set(CHAT[0] - 0.7 - 0.7 * v + 0.15 * sin(v * 9), CHAT[1] + 0.75 + 1.5 * v, CHAT[2] + 0.5);
        s.scale.setScalar(0.22 + 0.34 * v);
        s.material.opacity = 0.9 * sin(PI * v);
      });
    },
  };
}
