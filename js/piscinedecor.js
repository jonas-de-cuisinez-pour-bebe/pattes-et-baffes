// Décor de la piscine, d'après le dessin : le bassin coupé en deux comme un aquarium, les plongeoirs et l'arche en gris, les
// plaques bleues, le petit bateau, le plongeur aux grandes palmes, les deux files de bulles, et le passage au sec dessous.
// Tout ce qui est fixe tient en un maillage. Le bateau et le plongeur servent aussi à la bibliothèque.
import * as THREE from '../vendor/three.module.min.js';
import { objet } from './beau/formes.js';
import { peinture } from './beau/matieres.js';
import { FURS, fanGeo, merge, paintMat } from './details.js';

const REDUCED = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const rng = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const { sin, cos, PI, abs, max, min, exp } = Math;
const BOX = new THREE.BoxGeometry(1, 1, 1);
const BALL = new THREE.SphereGeometry(1, 16, 12);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 16);
const BOUEE = new THREE.TorusGeometry(1, 0.32, 10, 24);
const GRIS = '#8d95a6';
const CLAIR = '#c3cad6';
const SOMBRE = '#646c7e';
const BLEU = '#3aa9e0';
const PALE = '#8fd6f5';
const MARINE = '#2447c4';
const PALME = '#1b2a9c';
const AVANT = 1.05; // la vitre : devant les nageurs
const FOND = -6;

const ombre = (m) => {
  m.castShadow = m.receiveShadow = true;
  return m;
};

// ---------------------------------------------------------------- Le bateau : coque bleue à trois hublots, une voile. y = 0 : le pont
export const makeBateau = objet(makeBateau0);
function makeBateau0(hw = 2.6) {
  const g = new THREE.Group();
  const p = [];
  // La coque : plus étroite en bas, comme sur le dessin. En retrait sous le pont : qui nage à la surface passe devant elle
  const forme = new THREE.Shape();
  forme.moveTo(-hw, 0);
  forme.quadraticCurveTo(-hw * 0.82, -1.1, -hw * 0.5, -1.9);
  forme.lineTo(hw * 0.5, -1.9);
  forme.quadraticCurveTo(hw * 0.82, -1.1, hw, 0);
  forme.closePath();
  const coque = new THREE.ExtrudeGeometry(forme, { depth: 1.5, bevelEnabled: true, bevelSize: 0.1, bevelThickness: 0.16, bevelSegments: 3, curveSegments: 10 });
  p.push([coque, (x, y) => (y > -0.42 ? '#ffffff' : y > -1.35 ? MARINE : '#16267a'), [0, -0.12, -1.63]]);
  p.push([BOX, '#e3b06a', [0, -0.05, -0.43], [2 * hw - 0.1, 0.1, 2.52]]);
  for (let i = 1; i < 9; i++) p.push([BOX, '#b98444', [-hw + (i * 2 * hw) / 9, 0.003, -0.43], [0.04, 0.012, 2.48]]);
  for (const x of [-1.15, -0.25, 1.15]) p.push([new THREE.TorusGeometry(0.25, 0.07, 10, 22), '#ffffff', [x, -0.86, 0.11]], [CYL, PALE, [x, -0.86, 0.05], [0.23, 0.08, 0.23], [PI / 2, 0, 0]]);
  // Le mât est derrière les combattants
  p.push([CYL, '#f3f5f9', [0, 1.9, -0.72], [0.075, 3.9, 0.075]], [BALL, '#ffcf3a', [0, 3.92, -0.72], 0.15], [CYL, '#f3f5f9', [0, 0.95, -0.72], [0.05, 2.3, 0.05], [0, 0, PI / 2]]);
  g.add(ombre(new THREE.Mesh(merge(p), paintMat)));
  // Les deux moitiés de la voile, bombées
  const toile = (s) => {
    const n = 12;
    const P = [];
    const pt = (i, j) => {
      const v = j / n;
      const l = (s < 0 ? 1.12 : 1.02) * Math.pow(1 - v, 0.45) * (v < 1 ? 1 : 0);
      const u = i / 6;
      return [s * (0.07 + l * u), 1.06 + v * 2.6, 0.3 * sin(PI * u) * sin(PI * min(1, v + 0.15)) - 0.72];
    };
    for (let j = 0; j < n; j++) for (let i = 0; i < 6; i++) {
      const [a, b, c, d] = [pt(i, j), pt(i + 1, j), pt(i + 1, j + 1), pt(i, j + 1)];
      P.push(...a, ...b, ...c, ...a, ...c, ...d);
    }
    const q = new THREE.BufferGeometry();
    q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    q.computeVertexNormals();
    return q;
  };
  const voile = new THREE.Mesh(merge([[toile(-1), (x, y) => (y > 1.7 && y < 2.25 ? BLEU : '#ffffff'), [0, 0, 0], 1], [toile(1), (x, y) => (y > 1.7 && y < 2.25 ? BLEU : '#ffffff'), [0, 0, 0], 1]]), peinture({ vertexColors: true, side: THREE.DoubleSide }));
  voile.castShadow = true;
  g.add(voile);
  return { g, voile };
}

// ---------------------------------------------------------------- Le plongeur : tout bleu, les bras levés, des palmes bleu foncé. y = 0 : la surface
export const makePlongeur = objet(makePlongeur0);
function makePlongeur0() {
  const g = new THREE.Group();
  const p = [];
  const peau = '#5cc0ee';
  p.push([BALL, BLEU, [0, 0.35, 0], [0.42, 0.72, 0.32]], [BALL, BLEU, [0, -0.35, 0], [0.36, 0.42, 0.3]]);
  p.push([BOX, '#ffd23a', [0, -0.12, 0], [0.74, 0.13, 0.62]]);
  // La tête, le masque et le tuba, les cheveux bouclés
  p.push([BALL, peau, [0, 1.34, 0], [0.42, 0.42, 0.4]]);
  p.push([BOX, '#1d2a6b', [0, 1.4, 0.3], [0.62, 0.3, 0.2]], [BOX, '#d8f4ff', [0, 1.4, 0.38], [0.5, 0.19, 0.1]]);
  for (const s of [-1, 1]) p.push([BALL, '#14172b', [s * 0.12, 1.39, 0.43], [0.05, 0.075, 0.03]]);
  p.push([new THREE.TorusGeometry(0.1, 0.03, 8, 14, PI), '#1d2a6b', [0, 1.16, 0.385], 1, [0, 0, PI]]);
  for (const [x, y, z, r] of [[-0.3, 1.64, 0, 0.17], [-0.1, 1.74, 0.08, 0.19], [0.13, 1.75, 0.05, 0.19], [0.32, 1.63, 0, 0.17], [0, 1.72, -0.18, 0.22], [-0.2, 1.7, -0.12, 0.17], [0.22, 1.7, -0.12, 0.17]]) p.push([BALL, '#2b86c8', [x, y, z], r]);
  p.push([CYL, '#ffd23a', [0.47, 1.5, 0.05], [0.05, 0.75, 0.05]], [BALL, '#ff5a4a', [0.47, 1.9, 0.05], [0.07, 0.09, 0.07]]);
  // Les bras levés et les doigts écartés
  for (const s of [-1, 1]) {
    p.push([CYL, BLEU, [s * 0.58, 0.72, 0], [0.11, 0.62, 0.11], [0, 0, -s * 1.15]], [CYL, peau, [s * 0.98, 0.95, 0], [0.09, 0.42, 0.09], [0, 0, -s * 0.8]]);
    for (const a of [-0.5, 0, 0.5]) p.push([CYL, peau, [s * (1.17 + 0.09 * cos(a)), 1.14 + a * 0.12 + 0.05, 0], [0.04, 0.24, 0.04], [0, 0, -s * (0.75 - a)]]);
  }
  const corps = ombre(new THREE.Mesh(merge(p), paintMat));
  g.add(corps);
  // Une jambe et sa palme : elles battent
  const jambe = (s) => {
    const J = new THREE.Group();
    J.position.set(s * 0.2, -0.6, 0);
    const palme = new THREE.Shape();
    palme.moveTo(-0.16, 0);
    palme.quadraticCurveTo(-0.34, -0.6, -0.42, -1.25);
    for (let i = 0; i < 4; i++) palme.quadraticCurveTo(-0.42 + (i + 0.5) * 0.21, -1.52, -0.42 + (i + 1) * 0.21, -1.25);
    palme.quadraticCurveTo(0.34, -0.6, 0.16, 0);
    palme.closePath();
    const q = [
      [CYL, BLEU, [s * 0.12, -0.35, 0], [0.13, 0.8, 0.13], [0, 0, s * 0.3]],
      [BALL, peau, [s * 0.26, -0.78, 0.04], [0.17, 0.14, 0.2]],
      [new THREE.ExtrudeGeometry(palme, { depth: 0.1, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 2 }), PALME, [s * 0.32, -0.76, -0.03], 1, [0, 0, s * 0.16]],
    ];
    for (const a of [-0.2, 0, 0.2]) q.push([BOX, '#3148d6', [s * 0.42 + a, -1.5, 0.11], [0.05, 0.9, 0.05], [0, 0, s * 0.16 + a * 0.5]]);
    J.add(new THREE.Mesh(merge(q), paintMat));
    g.add(J);
    return J;
  };
  return { g, corps, jambes: [jambe(-1), jambe(1)] };
}

// Les bulles : un seul maillage pour toutes, transparentes au milieu, brillantes au bord
function makeBulles(n) {
  const geo = new THREE.SphereGeometry(1, 24, 18);
  const teinte = new THREE.InstancedBufferAttribute(new Float32Array(n), 1);
  geo.setAttribute('teinte', teinte);
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { t: { value: 0 } },
    vertexShader: `attribute float teinte; varying vec3 vN; varying vec3 vV; varying float vT; varying vec3 vO;
      void main(){ vec4 p = modelViewMatrix * instanceMatrix * vec4(position, 1.0); vN = normalize(mat3(modelViewMatrix) * mat3(instanceMatrix) * normal); vV = normalize(-p.xyz); vT = teinte; vO = position; gl_Position = projectionMatrix * p; }`,
    fragmentShader: `uniform float t; varying vec3 vN; varying vec3 vV; varying float vT; varying vec3 vO;
      void main(){
        float b = 1.0 - max(0.0, dot(normalize(vN), normalize(vV)));
        vec3 bleu = mix(vec3(0.10, 0.48, 0.98), vec3(0.02, 0.36, 0.86), smoothstep(0.45, 0.95, b));
        vec3 acide = mix(vec3(0.16, 0.62, 0.05), vec3(0.30, 0.78, 0.02), b);
        // L'acide bouillonne
        float bout = smoothstep(0.55, 0.8, sin(vO.x * 7.0 + t * 2.0) * sin(vO.y * 6.0 - t * 3.1) + 0.25 * sin(vO.z * 9.0 + t));
        vec3 c = mix(bleu, acide + bout * vec3(0.25, 0.3, 0.0), vT);
        float a = mix(0.30, 0.55, vT) + pow(b, 2.0) * 0.8 + bout * 0.2 * vT;
        float r = smoothstep(0.955, 0.985, dot(normalize(vN), normalize(vec3(-0.45, 0.6, 0.66))));
        float r2 = smoothstep(0.985, 0.995, dot(normalize(vN), normalize(vec3(0.5, -0.5, 0.7))));
        gl_FragColor = vec4(mix(c, vec3(1.0), max(r, r2 * 0.6)), clamp(max(a, r), 0.0, 1.0));
        #include <colorspace_fragment>
      }`,
    toneMapped: false,
  });
  const m = new THREE.InstancedMesh(geo, mat, n);
  m.frustumCulled = false;
  m.renderOrder = 6;
  return { m, mat, teinte };
}

const VAGUE = 'float vague(float x, float t){ return 0.07 * sin(x * 1.1 + t * 1.3) + 0.05 * sin(x * 2.3 - t * 1.9) + 0.025 * sin(x * 4.7 + t * 2.6); }';

// L'eau : bien bleue derrière les nageurs, à peine teintée devant eux pour qu'on les voie bien, et la surface qui ondule
function makeEau(E, profond) {
  const g = new THREE.Group();
  const uni = { t: { value: 0 } };
  const w = E.R - E.L;
  const vitre = new THREE.PlaneGeometry(w, -profond + 0.4);
  vitre.translate((E.L + E.R) / 2, (profond + 0.4) / 2, 0);
  const teinte = (force) => new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { t: uni.t, force: { value: force } },
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float t; uniform float force; varying vec3 vP; ${VAGUE}
      void main(){
        float d = vague(vP.x, t) - vP.y;
        if (d < 0.0) discard;
        float k = clamp(d / 6.0, 0.0, 1.0);
        vec3 c = mix(vec3(0.33, 0.80, 0.92), vec3(0.05, 0.30, 0.66), k);
        // Rayons du soleil qui descendent en biais, et reflets qui dansent près du fond
        float x = vP.x + vP.y * 0.45;
        float r = pow(max(0.0, sin(x * 0.9 + sin(t * 0.3) * 1.2) * 0.5 + sin(x * 2.1 - t * 0.35) * 0.35 + 0.15), 2.0) * (1.0 - k * 0.85);
        vec2 q = vP.xy * vec2(1.7, 2.6);
        float n = abs(sin(q.x + sin(q.y + t * 0.8) * 1.3) + sin(q.y * 1.2 - t * 0.6 + sin(q.x * 0.8) * 1.4)) * 0.5;
        float ca = pow(1.0 - n, 7.0) * smoothstep(0.35, 1.0, k) * 0.4;
        float bord = smoothstep(0.13, 0.05, d);
        c += r * 0.22 + ca * vec3(0.6, 0.9, 1.0);
        c = mix(c, vec3(1.0), bord * 0.85);
        gl_FragColor = vec4(c, clamp((0.34 + 0.2 * k + r * 0.1 + ca * 0.3) * force + bord * 0.6, 0.0, 0.95));
        #include <colorspace_fragment>
      }`,
    toneMapped: false,
  });
  const v = new THREE.Mesh(vitre, teinte(0.22));
  v.position.z = AVANT;
  v.renderOrder = 4;
  const f = new THREE.Mesh(vitre, teinte(0.95));
  f.position.z = -1.5;
  f.renderOrder = 2;
  const nappe = new THREE.PlaneGeometry(w, AVANT - FOND, 90, 1);
  nappe.rotateX(-PI / 2);
  nappe.translate((E.L + E.R) / 2, 0, (AVANT + FOND) / 2);
  const m2 = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: uni,
    vertexShader: `uniform float t; varying vec3 vP; ${VAGUE} void main(){ vec3 p = position; p.y += vague(p.x + p.z * 0.35 * step(p.z, 1.0), t); vP = p; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
    fragmentShader: `uniform float t; varying vec3 vP;
      void main(){
        vec2 q = vP.xz * vec2(1.0, 1.9);
        float n = abs(sin(q.x + sin(q.y + t * 0.9) * 1.2) + sin(q.y * 1.1 - t * 0.7 + sin(q.x * 0.9) * 1.5)) * 0.5;
        float ca = pow(1.0 - n, 5.0);
        vec3 c = mix(vec3(0.20, 0.70, 0.88), vec3(0.62, 0.93, 0.98), 0.35 + 0.3 * sin(vP.x * 0.7 + vP.z + t * 0.5));
        gl_FragColor = vec4(mix(c, vec3(1.0), ca * 0.75), 0.72);
        #include <colorspace_fragment>
      }`,
    toneMapped: false,
  });
  const s = new THREE.Mesh(nappe, m2);
  s.renderOrder = 1;
  g.add(f, v, s);
  return { g, uni };
}

// Une planche grise : dessus clair antidérapant, tranche arrondie ; elast : le bout qui fait rebondir, en jaune
function planche(out, L, R, y, elast) {
  const w = R - L;
  const x = (L + R) / 2;
  out.push([BOX, GRIS, [x, y - 0.2, -0.1], [w, 0.4, 2.1]], [BOX, CLAIR, [x, y - 0.03, -0.1], [w - 0.06, 0.07, 2.0]]);
  for (let i = 1; i < w * 2; i++) out.push([BOX, '#a9b1c0', [L + i / 2, y + 0.002, -0.1], [0.05, 0.02, 1.9]]);
  if (elast !== undefined) {
    out.push([BOX, '#ffd23a', [elast, y + 0.015, -0.1], [1.5, 0.045, 2.04]]);
    for (let i = 0; i < 4; i++) out.push([BOX, '#3b4254', [elast - 0.56 + i * 0.375, y + 0.03, -0.1], [0.13, 0.03, 2.06], [0, 0.5, 0]]);
  }
}

// Une plaque bleue du dessin, bien épaisse, avec ses reflets clairs
function plaque(out, L, R, y, h = 0.42) {
  const w = R - L;
  const x = (L + R) / 2;
  out.push([BOX, BLEU, [x, y - h / 2, -0.1], [w, h, 2]], [BOX, PALE, [x, y - 0.03, -0.1], [w - 0.08, 0.07, 1.92]], [BOX, '#c9eefc', [x, y - h * 0.42, 0.91], [w - 0.3, 0.06, 0.03]]);
}

const poteau = (out, x, y0, y1, z = -1.9, r = 0.15, c = SOMBRE) => out.push([CYL, c, [x, (y0 + y1) / 2, z], [r, y1 - y0, r]]);

// Les deux nageurs bleus de la plaque de gauche, posés sur y = 0
function nageur(out, x, z, s, k) {
  out.push([BALL, BLEU, [x, 0.42 * s, z], [0.3 * s, 0.42 * s, 0.26 * s]], [BALL, '#5cc0ee', [x, 1.02 * s, z], 0.3 * s], [BOUEE, k ? '#ff7a5c' : '#ffd23a', [x, 0.4 * s, z], 0.36 * s, [PI / 2 + 0.12, 0, 0]]);
  for (const e of [-1, 1]) out.push([CYL, '#5cc0ee', [x + e * 0.36 * s, 0.86 * s, z], [0.07 * s, 0.5 * s, 0.07 * s], [0, 0, -e * 0.7]], [BALL, '#14172b', [x + e * 0.1 * s, 1.06 * s, z + 0.27 * s], 0.045 * s]);
  out.push(k ? [BALL, '#2b86c8', [x, 1.2 * s, z - 0.03], [0.31 * s, 0.2 * s, 0.3 * s]] : [new THREE.TorusGeometry(0.14, 0.05, 8, 16), '#2b86c8', [x, 1.42 * s, z], s]);
}

export const makePiscine = objet(makePiscine0);
function makePiscine0(S) {
  const g = new THREE.Group();
  const D = S.piscine;
  const E = D.eau;
  const R = rng(771);
  const p = [];
  const [mur, marche, fond, bord, passage, puits] = S.blocks;
  const bloc = (b, z0, z1, c, haut) => {
    const x = (b.L + b.R) / 2;
    p.push([BOX, c, [x, (b.top + b.bottom) / 2, (z0 + z1) / 2], [b.R - b.L, b.top - b.bottom, z0 - z1]]);
    if (haut) p.push([BOX, haut, [x, b.top - 0.05, (z0 + z1) / 2], [b.R - b.L + 0.06, 0.12, z0 - z1 + 0.08]]);
  };
  const Z = AVANT + 0.05;
  // ---- Le bassin : murs gris, fond carrelé
  bloc(mur, Z, FOND, GRIS, CLAIR);
  bloc(marche, Z, FOND, GRIS);
  bloc(fond, Z, FOND, GRIS);
  bloc(bord, Z, FOND, GRIS, CLAIR);
  bloc(passage, Z + 0.2, FOND, SOMBRE, '#a7afbe');
  bloc(puits, Z, FOND, GRIS, CLAIR);
  p.push([BOX, '#7fd2ea', [(marche.L + marche.R) / 2, marche.top - 0.02, -2.5], [marche.R - marche.L - 0.04, 0.08, 6.9]], [BOX, '#7fd2ea', [(fond.L + fond.R) / 2, fond.top - 0.02, -2.5], [fond.R - fond.L - 0.04, 0.08, 6.9]]);
  // Le mur du fond, en grands carreaux, avec une frise
  p.push([BOX, '#54b9dc', [(E.L + E.R) / 2, -3.3, FOND - 0.3], [E.R - E.L, 7, 0.5]]);
  for (let i = 0; i < 27; i++) for (let j = 0; j < 7; j++) {
    const x = E.L + 0.45 + i * 0.9;
    const y = -0.42 - j * 0.9;
    if (x > E.R || (x < marche.R && y < marche.top)) continue;
    p.push([BOX, j === 1 ? (i % 2 ? '#ffffff' : '#2f8fd0') : ['#8adcf0', '#7ad2ea', '#96e2f3'][Math.floor(R() * 3)], [x, y, FOND - 0.04], [0.84, 0.84, 0.08]]);
  }
  // Les lignes d'eau, au fond
  for (const x of [-6.6, -0.8, 5, 9.6]) p.push([BOX, '#2f7fc0', [x, fond.top + 0.025, -2.6], [0.3, 0.02, 6]]);
  // ---- Le passage au sec : mur sombre, carreaux, lampes rondes, tuyaux
  p.push([BOX, '#4c5366', [(passage.L + passage.R) / 2, -8.4, -3.4], [passage.R - passage.L, 3.4, 0.4]]);
  for (let i = 0; i < 24; i++) p.push([BOX, i % 2 ? '#5c6479' : '#566075', [passage.L + 0.65 + i * 1.22, -9.35, -3.17], [1.16, 1.15, 0.08]]);
  p.push([BOX, '#ffd23a', [(passage.L + passage.R) / 2, -8.68, -3.15], [passage.R - passage.L, 0.14, 0.08]]);
  for (const [y, c] of [[-7.15, '#d8574a'], [-7.5, '#3aa9e0']]) p.push([CYL, c, [-0.7, y, -2.9], [0.12, 28, 0.12], [0, 0, PI / 2]]);
  for (let i = 0; i < 6; i++) p.push([CYL, '#c3cad6', [-12 + i * 4.6, -7.32, -2.9], [0.06, 0.8, 0.3]]);
  for (let i = 0; i < 6; i++) p.push([CYL, '#8b93a5', [-11 + i * 4.4, -8.15, -3.1], [0.3, 0.12, 0.3], [PI / 2, 0, 0]], [BALL, '#fff2b8', [-11 + i * 4.4, -8.15, -3.02], [0.23, 0.23, 0.14]]);
  // Le puits : mur du fond, trappe à barreaux et échelle
  p.push([BOX, '#4c5366', [13.15, -4.7, -1.9], [1.8, 10.6, 0.3]]);
  for (let i = 0; i < 6; i++) p.push([BOX, '#dfe4ec', [12.45 + i * 0.28, 0.54, -0.4], [0.1, 0.12, 2.6]]);
  p.push([BOX, CLAIR, [13.15, 0.53, 0.88], [1.7, 0.14, 0.12]], [BOX, CLAIR, [13.15, 0.53, -1.68], [1.7, 0.14, 0.12]]);
  const L = S.ladders[0];
  for (const s of [-1, 1]) p.push([CYL, '#eef1f6', [L.x + s * 0.42, (L.y0 + L.y1) / 2, -0.95], [0.07, L.y1 - L.y0, 0.07]]);
  for (let y = L.y0 + 0.3; y < L.y1 - 0.2; y += 0.5) p.push([CYL, '#eef1f6', [L.x, y, -0.95], [0.05, 0.84, 0.05], [0, 0, PI / 2]]);
  // Une flèche sur le bord : on descend par là
  p.push([BOX, '#ffd23a', [13.15, 2.05, -1.75], [1.5, 0.95, 0.1]], [BOX, '#3b4254', [13.15, 2.2, -1.68], [0.18, 0.4, 0.06]], [new THREE.ConeGeometry(0.3, 0.34, 3), '#3b4254', [13.15, 1.87, -1.68], [1, 1, 0.2], [PI, 0, 0]]);
  poteau(p, 13.15, 0.6, 1.6, -1.8, 0.07);

  // ---- En gris : les plongeoirs, l'arche, le tablier, et le mur qui les porte
  const M = S.mushrooms;
  const [bas, haut, arche, tablier, nageurs, cime, dessus, petite, nuage] = S.plates;
  p.push([BOX, GRIS, [-15, 5.1, -1.75], [0.7, 5.9, 1.2]], [BOX, CLAIR, [-15, 8.0, -0.9], [0.6, 0.5, 2.4], [0, 0, -0.1]]);
  planche(p, bas.L, bas.R, bas.y, M[0].x);
  p.push([BOX, SOMBRE, [bas.L + 0.7, bas.y - 0.6, -0.1], [1.3, 0.5, 0.9]]);
  planche(p, haut.L, haut.R, haut.y, M[1].x);
  planche(p, tablier.L, tablier.R, tablier.y, M[2].x);
  poteau(p, -8.2, -2.6, haut.y - 0.3, -3.2, 0.24);
  poteau(p, -14.2, 2.2, haut.y - 0.3, -2.2, 0.2);
  poteau(p, 1.3, fond.top, tablier.y - 0.3, -3.2, 0.24);
  for (const [x, y] of [[-8.2, haut.y], [1.3, tablier.y]]) p.push([BOX, SOMBRE, [x, y - 0.55, -2], [0.5, 0.35, 2.9]]);
  // L'arche bombée : des dalles qui suivent la courbe, et les petites bosses du dessin sur le rebord du fond
  const w = arche.R - arche.L;
  const yA = (x) => arche.y + D.arche.h * sin((PI * (x - arche.L)) / w);
  const n = 18;
  for (let i = 0; i < n; i++) {
    const a = arche.L + (i * w) / n;
    const b = a + w / n;
    const dy = yA(b) - yA(a);
    const x = (a + b) / 2;
    const y = (yA(a) + yA(b)) / 2;
    const inc = Math.atan2(dy, w / n);
    const l = Math.hypot(dy, w / n) + 0.05;
    p.push([BOX, GRIS, [x + 0.2 * sin(inc), y - 0.2 * cos(inc), -0.1], [l, 0.4, 2.1], [0, 0, inc]], [BOX, i % 2 ? CLAIR : '#b3bbc9', [x + 0.03 * sin(inc), y - 0.03 * cos(inc), -0.1], [l, 0.07, 2.0], [0, 0, inc]]);
    if (i % 2 === 0) p.push([BALL, i % 4 ? GRIS : CLAIR, [x, y + 0.08, -1.1], [0.34, 0.3, 0.26]]);
  }

  // ---- En bleu : les plaques, le nuage, les deux nageurs
  plaque(p, nageurs.L, nageurs.R, nageurs.y);
  plaque(p, cime.L, cime.R, cime.y);
  plaque(p, dessus.L, dessus.R, dessus.y);
  plaque(p, petite.L, petite.R, petite.y, 1.25);
  for (const [x, y0, y1] of [[-11.4, 2.2, 4.7], [-9.3, haut.y, cime.y - 0.3], [5.9, fond.top, dessus.y - 0.3], [10.7, 0, petite.y - 1.1]]) {
    poteau(p, x, y0, y1, -2.2, 0.14, '#2f7fc0');
    p.push([BOX, '#2f7fc0', [x, y1, -1.5], [0.3, 0.24, 1.7]]);
  }
  for (const [x, dy, r, z] of [[-14.8, -0.3, 0.46, 0.1], [-14.1, -0.24, 0.52, 0.2], [-13.4, -0.3, 0.45, 0.1], [-14.5, -0.42, 0.45, -0.6], [-13.7, -0.4, 0.5, -0.6]]) p.push([BALL, x < -14.3 ? '#4fb8ea' : BLEU, [x, nuage.y + dy, z], [r * 1.25, r * 0.62, r * 1.3]]);
  g.add(ombre(new THREE.Mesh(merge(p), paintMat)));

  // Les hommes-grenouilles du dessin : ils dansent sur place, derrière
  const duo = [0, 1].map((k) => {
    const q = [];
    nageur(q, 0, 0, 1, k);
    const m = ombre(new THREE.Mesh(merge(q), paintMat));
    m.position.set(k ? -9 : -10.5, nageurs.y, -0.95);
    g.add(m);
    return m;
  });

  // ---- Autour : la plage de la piscine, ses parasols, ses transats, ses palmiers, et les animaux qui regardent
  const q = [];
  const DALLE = '#efe6d6';
  q.push([BOX, DALLE, [0, -0.35, FOND - 9.3], [56, 0.7, 17.4]], [BOX, '#ffffff', [0, 0.05, FOND - 0.75], [56, 0.16, 0.5]]);
  for (let i = -13; i <= 13; i++) q.push([BOX, '#ddd2bf', [i * 2.1, 0.006, FOND - 9.3], [0.05, 0.02, 17]]);
  for (let j = 0; j < 8; j++) q.push([BOX, '#ddd2bf', [0, 0.006, FOND - 1.6 - j * 2.1], [56, 0.02, 0.05]]);
  // Dessous : la terre et les rochers de l'île
  q.push([BOX, '#b98d62', [0, -2.4, FOND - 9.3], [54, 3.6, 16], [0, 0, 0], false, 'terre']);
  const ROC = new THREE.IcosahedronGeometry(1, 0);
  for (let i = 0; i < 26; i++) {
    const x = -25 + i * 2 + R();
    const k = 1 - abs(x) / 30;
    q.push([ROC, ['#a08a78', '#8d7a6c', '#b39c86'][i % 3], [x, -4.6 - k * 5 * R(), FOND - 5 - R() * 7], [2.6 + R() * 1.4, 2.4 + k * 5, 3.4], [0, i, 0], true, 'roche']);
  }
  for (let i = 0; i < 13; i++) q.push([ROC, ['#a08a78', '#8d7a6c', '#b39c86'][i % 3], [-13 + i * 2.15, -11.9 - 1.7 * (1 - abs(i - 6) / 7), -2.4 - R()], [1.9, 1.5 + 1.6 * (1 - abs(i - 6) / 7), 2.5], [0, i, 0], true, 'roche']);
  const parasol = (x, z, a, b) => {
    q.push([CYL, '#ffffff', [x, 1.5, z], [0.07, 3, 0.07]]);
    q.push([new THREE.SphereGeometry(1, 16, 5, 0, PI * 2, 0, PI / 2.6), (u, v, k) => (Math.floor(((Math.atan2(k, u) + PI) / PI) * 4 + 1e-4) % 2 ? a : b), [x, 2.15, z], [1.9, 1.1, 1.9]]);
  };
  const transat = (x, z, c) => {
    q.push([BOX, '#ffffff', [x, 0.42, z], [0.8, 0.1, 1.9]], [BOX, c, [x, 0.5, z + 0.1], [0.72, 0.09, 1.6]], [BOX, c, [x, 0.85, z - 0.95], [0.72, 0.9, 0.09], [-0.5, 0, 0]]);
    for (const s of [-1, 1]) for (const e of [-0.8, 0.8]) q.push([BOX, '#ffffff', [x + s * 0.34, 0.2, z + e], [0.07, 0.42, 0.07]]);
  };
  [[-21, '#ff7a5c'], [-11.5, '#3aa9e0'], [9, '#ffd23a'], [20.5, '#5fcf8a']].forEach(([x, c], i) => {
    parasol(x, FOND - 5.5, c, '#ffffff');
    transat(x - 1.7, FOND - 4.6, c);
    transat(x + 1.7, FOND - 4.6, i % 2 ? '#ffffff' : c);
  });
  // Palmiers et haie
  for (let i = 0; i < 28; i++) q.push([BALL, ['#4f9f4a', '#5fb152', '#448f45'][i % 3], [-26.5 + i * 1.96, 0.9, FOND - 16.4 + R()], [1.3, 1.25 + R() * 0.4, 1.1], [0, i, 0], false, 'feuille']);
  for (const [x, z, h] of [[-24, -9, 8.5], [-15.6, -13.5, 7.4], [-3.4, -14.5, 6.4], [5.4, -14, 7.6], [15.5, -13, 8.8], [24.4, -8, 7.6]]) {
    for (let i = 0; i < 9; i++) q.push([CYL, i % 2 ? '#a9794c' : '#966840', [x + 0.05 * i * i * 0.35, ((i + 0.5) * h) / 9, FOND + z], [0.3 - i * 0.015, h / 9 + 0.04, 0.3 - i * 0.015]]);
    const tx = x + 1.3;
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * PI * 2;
      for (let k = 0; k < 5; k++) q.push([BALL, k % 2 ? '#57ad4d' : '#469a45', [tx + cos(a) * (0.5 + k * 0.62), h + 0.25 - 0.13 * k * k + 0.2 * k, FOND + z + sin(a) * (0.5 + k * 0.62)], [0.55, 0.09, 0.3 - k * 0.03], [0, -a, 0.12 - k * 0.26, 'YXZ']]);
    }
    for (let i = 0; i < 3; i++) q.push([BALL, '#7a4c2c', [tx + cos(i * 2.1) * 0.3, h - 0.15, FOND + z + sin(i * 2.1) * 0.3], 0.2]);
  }
  // Un toboggan en colimaçon, au fond à droite
  for (let i = 0; i < 34; i++) {
    const a = i * 0.36;
    const y = 7.4 - i * 0.2;
    q.push([BOX, i % 4 < 2 ? '#ff7a5c' : '#ff9478', [17.5 + cos(a) * 2, y, FOND - 8.5 + sin(a) * 2], [0.85, 0.16, 1.3], [0, -a, 0]], [BOX, '#ffb29c', [17.5 + cos(a) * 2.62, y + 0.25, FOND - 8.5 + sin(a) * 2.62], [0.9, 0.6, 0.14], [0, -a + PI / 2, 0]]);
  }
  q.push([CYL, '#ffffff', [17.5, 3.8, FOND - 8.5], [0.3, 7.6, 0.3]], [CYL, '#3aa9e0', [17.5, 7.7, FOND - 8.5], [1.5, 0.2, 1.5]]);
  const loin = new THREE.Mesh(merge(q), paintMat);
  loin.receiveShadow = true;
  g.add(loin);

  // Les animaux au bord du bassin, chacun sa bouée
  const gens = Array.from({ length: 18 }, (_, i) => ({ x: -23 + i * 2.7 + (R() - 0.5), z: FOND - 1.9 - R() * 0.8, s: 1.3 + R() * 0.35, p: R() * 6.3, a: (R() - 0.5) * 0.6, i }));
  const mat = peinture({ vertexColors: true });
  const C = new THREE.Color();
  const troupe = (geo, liste, couleur) => {
    const m = new THREE.InstancedMesh(geo, mat, liste.length);
    m.frustumCulled = false;
    m.castShadow = false;
    liste.forEach((v, k) => m.setColorAt(k, C.set(couleur(v))));
    g.add(m);
    return { m, liste };
  };
  const troupes = [0, 1, 2].map((e) => troupe(fanGeo(e), gens.filter((v) => v.i % 3 === e), (v) => FURS[(v.i * 5 + e) % FURS.length]));
  troupes.push(troupe(merge([[BOUEE, '#ffffff', [0, 0.34, 0], 0.3, [PI / 2, 0, 0]]]), gens, (v) => ['#ff7a5c', '#ffd23a', '#3aa9e0', '#5fcf8a', '#f58bb4'][v.i % 5]));
  let joie = 0;

  // ---- L'eau, le bateau, le plongeur, les bulles
  const eau = makeEau(E, D.fond);
  g.add(eau.g);
  const bateau = makeBateau(D.bateau.hw);
  bateau.g.position.set(D.bateau.x, D.bateau.y, 0);
  g.add(bateau.g);
  const T = M[D.plongeur];
  const plongeur = makePlongeur();
  plongeur.g.position.set(T.x, 0, -0.35);
  g.add(plongeur.g);
  const total = D.files.reduce((s, f) => s + f.pts.length, 0) + 4;
  const bulles = makeBulles(total);
  g.add(bulles.m);
  const o = new THREE.Object3D();
  let rebond = 9; // temps depuis que quelqu'un a sauté sur le plongeur

  return {
    group: g,
    cheer(d = 2.6) { joie = max(joie, d); },
    spring(i) { if (i === D.plongeur) rebond = 0; },
    update(dt, t, frame, tide, sim, alpha = 1) {
      eau.uni.t.value = REDUCED ? 0 : t;
      bulles.mat.uniforms.t.value = REDUCED ? 0 : t;
      joie = max(0, joie - dt);
      rebond += dt;
      const G = sim && sim.piscine;
      const B = D.bateau;
      const x = G ? G.bateau.px + (G.bateau.x - G.bateau.px) * alpha : B.x + B.va * sin((2 * PI * t) / (B.tour / 60));
      bateau.g.position.x = x;
      bateau.voile.rotation.y = REDUCED ? 0 : 0.05 * sin(t * 1.3);
      bateau.voile.scale.z = 1;
      // Le plongeur s'enfonce sous le choc, puis remonte en se balançant
      const e = REDUCED ? 0 : exp(-rebond * 4) * cos(rebond * 13);
      plongeur.g.position.y = -0.45 * e + (REDUCED ? 0 : 0.03 * sin(t * 1.7));
      plongeur.corps.scale.y = 1 - 0.16 * e;
      plongeur.jambes.forEach((J, i) => { J.rotation.x = REDUCED ? 0 : 0.35 * sin(t * 3.2 + i * PI); });
      duo.forEach((m, i) => {
        const v = REDUCED ? 0 : t * (2.6 + joie * 1.5) + i * 1.4;
        m.position.y = nageurs.y + abs(sin(v)) * (0.1 + 0.25 * min(1, joie));
        m.rotation.z = REDUCED ? 0 : 0.1 * sin(v);
      });
      const j = min(1, joie);
      for (const { m, liste } of troupes) {
        liste.forEach((v, i) => {
          const w2 = REDUCED ? 0 : t * (2.6 + 5 * j) + v.p;
          o.position.set(v.x, 0.1 + abs(sin(w2)) * (REDUCED ? 0 : 0.06 + 0.5 * j), v.z);
          o.rotation.set(0, v.a, REDUCED ? 0 : sin(w2 * 0.5) * 0.09);
          o.scale.setScalar(v.s);
          o.updateMatrix();
          m.setMatrixAt(i, o.matrix);
        });
        m.instanceMatrix.needsUpdate = true;
      }
      // Les bulles des files flottent sur place ; celles qui emportent quelqu'un l'entourent
      let i = 0;
      const met = (bx, by, bz, r, vert) => {
        const k = REDUCED ? 0 : 0.05 * sin(t * 2.3 + i * 1.9);
        o.position.set(bx, by, bz);
        o.rotation.set(0, 0, 0);
        o.scale.set(r * (1 + k), r * (1 - k), r);
        o.updateMatrix();
        bulles.m.setMatrixAt(i, o.matrix);
        bulles.teinte.array[i++] = vert;
      };
      D.files.forEach((F, k) => F.pts.forEach(([bx, by], q2) => met(bx + (REDUCED ? 0 : 0.05 * sin(t + q2)), by + (REDUCED ? 0 : 0.09 * sin(t * 1.4 + q2 * 0.8)), 0, F.r * (q2 % 2 ? 0.92 : 1.04), k)));
      if (sim) for (const f of sim.fighters) {
        if (f.state !== 'bulle' || i >= total) continue;
        met(f.px + (f.x - f.px) * alpha, f.py + (f.y - f.py) * alpha + f.h * 0.5, 0.1, f.h * 0.72, D.files[f.bulle.k].dmg ? 1 : 0);
      }
      bulles.m.count = i;
      bulles.m.instanceMatrix.needsUpdate = true;
      bulles.teinte.needsUpdate = true;
    },
  };
}
