// Rendu 3D : ciel, mer de nuages, îles, arène, combattants, caméra, effets et étiquettes J1/J2.

import { danseDe, chocs } from './celebre.js';
import * as THREE from '../vendor/three.module.min.js';
import { arenaDetails, castleDetails, cloudGeo, farCastleGeo, islandGeo, makeSkyLife, paintMat } from './details.js';
import { makeVolcano } from './volcan.js';
import { makeForest } from './foret.js';
import { makeSpace } from './espace.js';
import { makePlanet } from './prince.js';
import { makeNoel } from './noel.js';
import { makeMars } from './marsdecor.js';
import { makeJungle } from './jungledecor.js';
import { makePlage } from './plagedecor.js';
import { cap, coulee, GRONDE } from './montagne.js';
import { makeMontagne } from './montagnedecor.js';
import { makeCircuit } from './circuitdecor.js';
import { makePiscine } from './piscinedecor.js';
import { makeNuit } from './nuitdecor.js';
import { Nuit } from './nuit.js';
import { FLY as VOYAGE } from './plage.js';
import { FLY } from './cadeaux.js';
import { polar } from './ronde.js';
import { buildModel, animate, versLaCible, langueSur } from './models.js';
import { faitTrophee } from './trophee3d.js';
import { ItemViews } from './itemviews.js';
import { ITEMS } from './items.js';
import { BossVues, COULEUR } from './bossvues.js';
import { STAGES, stageById } from './stages.js';
import { ROSTER, rosterById, palOf, cleDe } from './roster.js';

import { prepareMatieres, COMMUN, greffe, peinture } from './beau/matieres.js';
import { theme } from './beau/formes.js';
import { volumeParTranches, metVolume } from './beau/volume.js';
import { Image } from './beau/image.js';

export const PCOLORS = ['#ff4545', '#2f7bff', '#1fa552', '#ef8a00'];
export const CPU_COLOR = '#8f9aa6';
const REDUCED = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const FACE = Math.PI / 2 - 0.45; // un combattant de profil, tourné de 26° vers nous

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
function dampAngle(a, b, k, dt) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * (1 - Math.exp(-k * dt));
}

// Ambiances : grand ciel bleu pour l'arène, fin d'après-midi dorée pour le château
const PALETTES = {
  arene: {
    top: '#3b88d6', mid: '#8fcaf3', horizon: '#ffd9c6', sun: '#fff1d2', sunDir: [-0.45, 0.2, -1],
    cloudHi: '#fffaf3', cloudLo: '#aebfd9',
    hemi: ['#d9eeff', '#ecc59c', 0.8], key: ['#fff3df', 2.3], rim: ['#ffd6ad', 1.3],
    ciel: [1.6, 0.84], image: { halo: 0.07, satur: 1.16, contraste: 1.1, expo: 0.96 }, cirrus: ['#ffffff', 0.22],
  },
  tour: {
    top: '#4a6cc2', mid: '#f2a48e', horizon: '#ffc9ae', sun: '#ffe4b4', sunDir: [0.42, 0.1, -1],
    cloudHi: '#fff0df', cloudLo: '#c6a2b8',
    hemi: ['#dfe6ff', '#f1b98e', 0.8], key: ['#ffe8cc', 2.3], rim: ['#ffb26e', 1.8],
    ciel: [1.35, 0.82], image: { halo: 0.07, satur: 1.14, contraste: 1.1, expo: 0.97 }, cirrus: ['#ffe0c4', 0.2],
  },
  volcan: {
    top: '#43305f', mid: '#b5586a', horizon: '#ff9d63', sun: '#ffd9a0', sunDir: [0.35, 0.12, -1],
    cloudHi: '#ffcaa0', cloudLo: '#9a5a62',
    hemi: ['#ffe6dc', '#ff8a4a', 0.95], key: ['#fff0dd', 2.2], rim: ['#ff7a35', 2.1],
    image: { satur: 1.12, contraste: 1.06 },
  },
  foret: {
    top: '#3f9bb5', mid: '#a9dcb4', horizon: '#dcecb4', sun: '#fffbd6', sunDir: [-0.35, 0.24, -1],
    cloudHi: '#eaf6d2', cloudLo: '#8fbf9a',
    hemi: ['#f0ffe6', '#a9c77a', 0.85], key: ['#fff6d8', 2.45], rim: ['#e6f59a', 1.5],
    ciel: [1.45, 0.88], image: { halo: 0.08, satur: 1.14, contraste: 1.1 }, cirrus: ['#ffffff', 0.08],
  },
  planete: {
    top: '#0a0a2c', mid: '#1f1650', horizon: '#4a2a7c', sun: '#ffd9f2', sunDir: [0.5, 0.3, -1],
    cloudHi: '#8a6ad0', cloudLo: '#3a2a6c',
    hemi: ['#e4e6ff', '#8a78d8', 1.05], key: ['#fff4e6', 1.75], rim: ['#c79bff', 2.2],
    image: { satur: 1.14, contraste: 1.06, expo: 0.95 }, cirrus: ['#7a4ad0', 0.22],
  },
  prince: {
    top: '#10184a', mid: '#25367f', horizon: '#54508f', sun: '#ffe3b0', sunDir: [-0.55, 0.42, -1],
    cloudHi: '#8a90d0', cloudLo: '#3a3f78',
    hemi: ['#f3f0ff', '#d9b9a8', 1.1], key: ['#fff1d6', 2.0], rim: ['#ffcf8a', 1.7],
    image: { satur: 1.14, contraste: 1.06 }, cirrus: ['#5a5ac0', 0.12],
  },
  noel: {
    top: '#1b2a68', mid: '#4a62b4', horizon: '#e8a9c0', sun: '#ffe9d0', sunDir: [0.3, 0.02, -1],
    cloudHi: '#e6ecff', cloudLo: '#7f8fcb',
    hemi: ['#b9ccff', '#8496dc', 0.95], key: ['#ffe6c4', 2.05], rim: ['#ffb4d0', 1.8],
    depot: ['#e9f1ff', 1], image: { satur: 1.14, ombre: '#05070f', expo: 0.98 }, aurore: 0.55, cirrus: ['#ffd9e6', 0.4],
  },
  mars: {
    top: '#2b1236', mid: '#8a3446', horizon: '#f09a62', sun: '#ffd27a', sunDir: [-0.6, 0.42, -1],
    cloudHi: '#f0a878', cloudLo: '#9a4a3c',
    hemi: ['#ffe9dc', '#e08a5c', 0.95], key: ['#fff0d2', 2.3], rim: ['#ffb060', 1.9],
    image: { satur: 1.08, contraste: 1.06 },
  },
  jungle: {
    top: '#2f93c4', mid: '#9fdcc0', horizon: '#eef0b0', sun: '#fff6c4', sunDir: [0.4, 0.26, -1],
    cloudHi: '#eefadb', cloudLo: '#8cc79a',
    hemi: ['#f2ffe4', '#b9c46a', 0.85], key: ['#fff3cc', 2.45], rim: ['#f3f08a', 1.6],
    ciel: [1.5, 0.86], image: { halo: 0.08, satur: 1.16, contraste: 1.1 }, cirrus: ['#ffffff', 0.12],
  },
  // La montagne : grand air pur, soleil d'été en altitude
  montagne: {
    top: '#2a86dc', mid: '#8fd0f6', horizon: '#ffeecb', sun: '#fff4c0', sunDir: [-0.5, 0.36, -1],
    cloudHi: '#ffffff', cloudLo: '#b4cbe8',
    hemi: ['#e6f3ff', '#f3c48e', 0.8], key: ['#fff3d8', 2.3], rim: ['#ffe2b0', 1.5],
    ciel: [1.45, 0.86], image: { halo: 0.08, satur: 1.14, contraste: 1.08, expo: 0.96 }, cirrus: ['#ffffff', 0.3], depot: ['#ffffff', 0],
  },
  // Le circuit : grand beau temps de dimanche de course
  circuit: {
    top: '#2f7fd6', mid: '#8ccbf2', horizon: '#fff0d2', sun: '#fff4c8', sunDir: [0.5, 0.4, -1],
    cloudHi: '#ffffff', cloudLo: '#b7cce6',
    hemi: ['#eaf4ff', '#e6cfb0', 0.85], key: ['#fff3da', 2.3], rim: ['#ffe6bd', 1.5],
    ciel: [1.45, 0.86], image: { halo: 0.08, satur: 1.14, contraste: 1.08, expo: 0.96 }, cirrus: ['#ffffff', 0.3], depot: ['#ffffff', 0],
  },
  // La piscine : après-midi d'été
  piscine: {
    top: '#2487da', mid: '#86d0f5', horizon: '#e2f5fb', sun: '#fff8d8', sunDir: [0.45, 0.42, -1],
    cloudHi: '#ffffff', cloudLo: '#b9d4e8',
    hemi: ['#eef8ff', '#cfe2ea', 0.95], key: ['#fff4da', 2.3], rim: ['#e2f6ff', 1.4],
    ciel: [1.45, 0.95], image: { halo: 0.06, satur: 1.14, contraste: 1.07, expo: 0.96 }, cirrus: ['#ffffff', 0.25], depot: ['#ffffff', 0],
  },
  // Le pont des étoiles : nuit noire et claire à la fois, la lune éclaire en bleu, les réverbères en doré
  nuit: {
    top: '#030409', mid: '#070b20', horizon: '#1a2658', sun: '#06080f', sunDir: [-0.27, 0.18, -1],
    cloudHi: '#5a74b8', cloudLo: '#141d48',
    hemi: ['#c3d2ff', '#7a86d0', 0.95], key: ['#e6edff', 1.75], rim: ['#ffc98a', 1.9],
    image: { halo: 0.12, satur: 1.14, contraste: 1.05, expo: 0.98 }, cirrus: ['#2a3a78', 0.18], depot: ['#ffffff', 0],
  },
  // La plage : plein soleil, puis coucher de soleil, puis matin turquoise
  plage: {
    top: '#1f7fd0', mid: '#7fcdf2', horizon: '#cfeef8', sun: '#fff8d8', sunDir: [0.42, 0.42, -1],
    cloudHi: '#ffffff', cloudLo: '#b9d4e8',
    hemi: ['#eaf7ff', '#f0d29a', 0.8], key: ['#fff4d6', 2.35], rim: ['#fff0c0', 1.4],
    ciel: [1.45, 0.98], image: { halo: 0.06, satur: 1.16, contraste: 1.08, expo: 0.95 }, cirrus: ['#ffffff', 0.22],
  },
  plage1: {
    top: '#4a4a9c', mid: '#e8837a', horizon: '#ffc48a', sun: '#ffe2a0', sunDir: [-0.3, 0.07, -1],
    cloudHi: '#ffd9b8', cloudLo: '#b87a90',
    hemi: ['#ffe4d6', '#f0a878', 0.85], key: ['#ffe2bc', 2.2], rim: ['#ff9a5a', 2.2],
    ciel: [1.35, 0.88], image: { halo: 0.09, satur: 1.12, contraste: 1.06 },
  },
  plage2: {
    top: '#1a6f9c', mid: '#74cfc4', horizon: '#e6f6cf', sun: '#fffbd6', sunDir: [0.1, 0.2, -1],
    cloudHi: '#f6fff0', cloudLo: '#9accc0',
    hemi: ['#eafff6', '#a8d8b8', 0.85], key: ['#fff6dc', 2.35], rim: ['#c8fff0', 1.6],
    ciel: [1.6, 0.82], image: { halo: 0.07, satur: 1.14, contraste: 1.08 }, cirrus: ['#ffffff', 0.2],
  },
};
const SKY = PALETTES.arene;
// Ombres portées : centre x, y et demi-tailles de la zone couverte, par niveau
const SHADOW_BOX = { arene: [0, 0, 13, 12], tour: [2.2, 7, 15.5, 15], volcan: [0, 7, 15, 13], foret: [0, 8.5, 17, 14], planete: [0, 4, 15, 12], prince: [0, -6.5, 12, 12], noel: [0, 3, 16.5, 9], mars: [0, 4.5, 16, 10.5], jungle: [0, 6.5, 18.5, 10.5], plage: [0, 5, 17, 10], montagne: [0, 6, 17.5, 11.5], circuit: [0, 3.6, 17, 9.5], piscine: [0, 1.4, 17.5, 13.5], nuit: [0, 5, 17.5, 11.5] };
const near = (a, b) => Math.abs(a - b) < 1e-6;
const rng = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

// ---------------------------------------------------------------- Textures dessinées

const TEX = {};
function canvasTex(size, draw, h = size) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = h;
  draw(c.getContext('2d'), size, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeTextures() {
  if (TEX.glow) return;
  TEX.glow = canvasTex(128, (g, s) => {
    const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    r.addColorStop(0, 'rgba(255,255,255,1)');
    r.addColorStop(0.3, 'rgba(255,255,255,0.7)');
    r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, s, s);
  });
  TEX.spark = canvasTex(128, (g, s) => {
    g.translate(s / 2, s / 2);
    g.fillStyle = '#fff';
    for (let i = 0; i < 2; i++) {
      g.beginPath();
      g.moveTo(0, -s / 2);
      g.quadraticCurveTo(s * 0.06, 0, 0, s / 2);
      g.quadraticCurveTo(-s * 0.06, 0, 0, -s / 2);
      g.fill();
      g.rotate(Math.PI / 2);
    }
    const r = g.createRadialGradient(0, 0, 0, 0, 0, s * 0.22);
    r.addColorStop(0, 'rgba(255,255,255,1)');
    r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r;
    g.fillRect(-s / 2, -s / 2, s, s);
  });
  // Étoile à cinq branches (perso étourdi)
  TEX.plein = canvasTex(16, (g, s) => {
    g.fillStyle = '#ffffff';
    g.fillRect(2, 4, s - 4, s - 8);
  });
  TEX.star = canvasTex(128, (g, s) => {
    g.translate(s / 2, s / 2);
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? s * 0.2 : s * 0.46;
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    g.closePath();
    g.fillStyle = '#fff';
    g.fill();
  });
  TEX.ring = canvasTex(128, (g, s) => {
    g.strokeStyle = '#fff';
    g.lineWidth = s * 0.08;
    g.beginPath();
    g.arc(s / 2, s / 2, s * 0.42, 0, Math.PI * 2);
    g.stroke();
  });
  TEX.smoke = canvasTex(128, (g, s) => {
    const blobs = [[0.5, 0.5, 0.3], [0.36, 0.55, 0.2], [0.64, 0.46, 0.22], [0.5, 0.38, 0.2], [0.45, 0.64, 0.18]];
    for (const [x, y, rr] of blobs) {
      const r = g.createRadialGradient(x * s, y * s, 0, x * s, y * s, rr * s);
      r.addColorStop(0, 'rgba(255,255,255,0.6)');
      r.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = r;
      g.fillRect(0, 0, s, s);
    }
  });
  // Dalles de pierre claire du dessus de l'arène
  TEX.stone = canvasTex(1024, (g, w, h) => {
    g.fillStyle = '#efe6d4';
    g.fillRect(0, 0, w, h);
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 5200; i++) {
      const v = 190 + Math.floor(rnd() * 50);
      g.fillStyle = `rgba(${v},${v - 12},${v - 34},0.16)`;
      g.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 5, 2 + rnd() * 5);
    }
    g.strokeStyle = 'rgba(126,104,80,0.42)';
    g.lineWidth = 4;
    const cols = 8;
    for (let i = 0; i <= cols; i++) {
      g.beginPath();
      g.moveTo((i * w) / cols, 0);
      g.lineTo((i * w) / cols, h);
      g.stroke();
    }
    for (let j = 0; j <= 3; j++) {
      g.beginPath();
      g.moveTo(0, (j * h) / 3);
      g.lineTo(w, (j * h) / 3);
      g.stroke();
    }
  }, 384);
  TEX.planet = canvasTex(256, (g, w, h) => {
    const bands = ['#f3ede3', '#e4ecf6', '#f6e2cf', '#eef2f7', '#f1dcc8', '#e8eef6', '#f4e9dc'];
    for (let i = 0; i < bands.length; i++) {
      g.fillStyle = bands[i];
      g.fillRect(0, (i * h) / bands.length, w, h / bands.length + 1);
    }
  });
  // Château : briques claires (le matériau leur donne leur teinte), 4 par rang sur 8 rangs = 3,6 m de mur
  TEX.brick = canvasTex(512, (g, s) => {
    const rnd = rng(11);
    g.fillStyle = '#8d8a86';
    g.fillRect(0, 0, s, s);
    const bh = s / 8;
    const bw = s / 4;
    for (let r = 0; r < 8; r++) {
      const off = r % 2 ? bw / 2 : 0;
      for (let c = 0; c < 4; c++) {
        const v = 208 + Math.floor(rnd() * 38);
        // La brique coupée au bord droit revient à gauche : la texture se répète sans couture
        for (const x of [c * bw + off, c * bw + off - s]) {
          if (x + bw < 0 || x > s) continue;
          g.fillStyle = `rgb(${v},${v},${v})`;
          g.fillRect(x + 3, r * bh + 3, bw - 6, bh - 6);
          g.fillStyle = 'rgba(255,255,255,0.22)';
          g.fillRect(x + 3, r * bh + 3, bw - 6, 4);
          g.fillStyle = 'rgba(0,0,0,0.12)';
          g.fillRect(x + 3, r * bh + bh - 9, bw - 6, 6);
        }
      }
    }
    for (let i = 0; i < 3000; i++) {
      const v = 120 + Math.floor(rnd() * 110);
      g.fillStyle = `rgba(${v},${v},${v},0.18)`;
      g.fillRect(rnd() * s, rnd() * s, 2 + rnd() * 4, 2 + rnd() * 4);
    }
  });
  // Dalles du dessus des supports et de la tour
  TEX.flags = canvasTex(512, (g, s) => {
    const rnd = rng(5);
    g.fillStyle = '#8f877b';
    g.fillRect(0, 0, s, s);
    const t = s / 4;
    for (let r = 0; r < 4; r++) {
      const off = r % 2 ? t / 2 : 0;
      for (let c = 0; c < 4; c++) {
        const v = 214 + Math.floor(rnd() * 32);
        for (const x of [c * t + off, c * t + off - s]) {
          if (x + t < 0 || x > s) continue;
          g.fillStyle = `rgb(${v},${v - 5},${v - 15})`;
          g.fillRect(x + 4, r * t + 4, t - 8, t - 8);
        }
      }
    }
    for (let i = 0; i < 2600; i++) {
      const v = 150 + Math.floor(rnd() * 90);
      g.fillStyle = `rgba(${v},${v - 8},${v - 20},0.16)`;
      g.fillRect(rnd() * s, rnd() * s, 2 + rnd() * 4, 2 + rnd() * 4);
    }
  });
  // Planches rouges des plaques
  TEX.plank = canvasTex(512, (g, s) => {
    const rnd = rng(23);
    const bh = s / 6;
    for (let r = 0; r < 6; r++) {
      const v = rnd();
      g.fillStyle = `hsl(${3 + v * 5},64%,${45 + v * 7}%)`;
      g.fillRect(0, r * bh, s, bh);
      for (let i = 0; i < 46; i++) {
        g.fillStyle = `rgba(95,18,8,${0.07 + rnd() * 0.1})`;
        g.fillRect(rnd() * s, r * bh + 6 + rnd() * (bh - 12), 40 + rnd() * 150, 2);
      }
      g.fillStyle = 'rgba(55,8,4,0.6)';
      g.fillRect(0, r * bh, s, 4);
      g.fillStyle = 'rgba(255,215,190,0.2)';
      g.fillRect(0, r * bh + 4, s, 3);
    }
  });
  for (const k of ['brick', 'flags', 'plank']) {
    TEX[k].wrapS = TEX[k].wrapT = THREE.RepeatWrapping;
    TEX[k].anisotropy = 8;
  }
}

// Bannière à queue d'aronde avec une patte dorée
function bannerTex(bg) {
  const key = 'ban' + bg;
  if (!TEX[key]) {
    TEX[key] = canvasTex(128, (g, w, h) => {
      const path = (i) => {
        g.beginPath();
        g.moveTo(i, i);
        g.lineTo(w - i, i);
        g.lineTo(w - i, h - i);
        g.lineTo(w / 2, h - 36 - i * 0.6);
        g.lineTo(i, h - i);
        g.closePath();
      };
      path(0);
      g.fillStyle = '#f0c24f';
      g.fill();
      path(7);
      g.fillStyle = bg;
      g.fill();
      g.fillStyle = '#f6cd5a';
      const cx = w / 2;
      const cy = h * 0.45;
      g.beginPath();
      g.ellipse(cx, cy + 14, 27, 22, 0, 0, Math.PI * 2);
      g.fill();
      for (const [dx, dy, r] of [[-30, -14, 10], [-11, -30, 11], [11, -30, 11], [30, -14, 10]]) {
        g.beginPath();
        g.ellipse(cx + dx, cy + dy, r, r * 1.2, dx * 0.012, 0, Math.PI * 2);
        g.fill();
      }
    }, 256);
  }
  return TEX[key];
}

const BANNERS = {};
function bannerMat(color) {
  if (!BANNERS[color]) {
    BANNERS[color] = new THREE.MeshStandardMaterial({ map: bannerTex(color), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.85 });
  }
  return BANNERS[color];
}

// ---------------------------------------------------------------- Ciel et mer de nuages

function makeSky() {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      top: { value: new THREE.Color(SKY.top) },
      mid: { value: new THREE.Color(SKY.mid) },
      hor: { value: new THREE.Color(SKY.horizon) },
      sunCol: { value: new THREE.Color(SKY.sun) },
      sunDir: { value: new THREE.Vector3(-0.45, 0.2, -1).normalize() },
      cirrus: { value: new THREE.Vector4(1, 1, 1, 0) }, // couleur et force des voiles de nuages
      aurore: { value: 0 },
      time: { value: 0 },
      tMati: COMMUN.tMati,
    },
    vertexShader: `varying vec3 vD;
      void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform vec3 top; uniform vec3 mid; uniform vec3 hor; uniform vec3 sunCol; uniform vec3 sunDir;
      uniform vec4 cirrus; uniform float aurore; uniform float time; uniform highp sampler2DArray tMati;
      varying vec3 vD;
      void main(){
        vec3 d = normalize(vD);
        float h = d.y;
        vec3 c = mix(hor, mid, smoothstep(0.0, 0.17, h));
        c = mix(c, top, smoothstep(0.14, 0.62, h));
        float s = max(dot(d, sunDir), 0.0);
        if (cirrus.a > 0.0 && h > 0.0) {
          vec2 p = d.xz / (h + 0.16);
          float a = textureLod(tMati, vec3(p * vec2(0.09, 0.2) + time * 0.0006, 0.0), 1.0).a;
          float b = textureLod(tMati, vec3(p * vec2(0.22, 0.6) + a * 0.12 - time * 0.0009, 1.0), 1.0).b;
          float e = smoothstep(0.42, 0.78, a * 0.62 + b * 0.45) * smoothstep(0.01, 0.12, h) * cirrus.a;
          c = mix(c, cirrus.rgb * (0.86 + 0.5 * pow(s, 5.0)), e);
        }
        if (aurore > 0.0 && h > 0.0) {
          float x = d.x / max(0.2, -d.z);
          float o = textureLod(tMati, vec3(x * 0.16 + time * 0.0022, 0.31, 0.0), 2.0).a - 0.5;
          float o2 = textureLod(tMati, vec3(x * 0.7 - time * 0.004, 0.77, 1.0), 1.0).b;
          float base = 0.27 + o * 0.55 + sin(x * 2.1 + time * 0.05) * 0.05;
          float r = smoothstep(base - 0.015, base + 0.03, h) * exp(-max(0.0, h - base) * 7.0) * (0.35 + o2 * 1.1);
          c += mix(vec3(0.10, 0.95, 0.55), vec3(0.65, 0.2, 0.95), smoothstep(0.0, 0.32, h - base)) * r * aurore;
        }
        c += sunCol * (pow(s, 900.0) * 3.0 + pow(s, 40.0) * 0.4 + pow(s, 6.0) * 0.16);
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    toneMapped: false,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(700, 32, 16), mat);
  m.renderOrder = -10;
  m.frustumCulled = false;
  return m;
}

function makeCloudSea() {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      time: { value: 0 },
      hi: { value: new THREE.Color(SKY.cloudHi) },
      lo: { value: new THREE.Color(SKY.cloudLo) },
      fogc: { value: new THREE.Color(SKY.horizon) },
      tMati: COMMUN.tMati,
    },
    vertexShader: `varying vec3 vW;
      void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform float time; uniform vec3 hi; uniform vec3 lo; uniform vec3 fogc; uniform highp sampler2DArray tMati;
      varying vec3 vW;
      void main(){
        vec2 p = vW.xz * 0.0052 + vec2(time * 0.0016, time * 0.0007);
        vec4 a = texture(tMati, vec3(p, 1.0));
        vec4 b = texture(tMati, vec3(p * 3.1 + a.rg * 0.12 + 0.4, 1.0));
        float n = a.b * 0.75 + b.b * 0.35 - 0.05;
        vec2 g = (a.rg - 0.5) * 1.1 + (b.rg - 0.5) * 0.5;
        float c = smoothstep(0.3, 0.78, n) + dot(g, vec2(-0.7, 0.5)) * 0.9;
        vec3 col = mix(lo * 0.94, hi, clamp(c, 0.0, 1.15));
        float d = length(vW.xz - cameraPosition.xz);
        col = mix(col, fogc, smoothstep(50.0, 520.0, d));
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
    fog: false,
    toneMapped: false,
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2600, 2600, 1, 1), mat);
  m.rotation.x = -Math.PI / 2;
  m.position.y = -34;
  m.frustumCulled = false;
  return m;
}

// Îles flottantes, nuages et planète pâle au loin
function makeDecor(scene) {
  const islands = [];
  const ISL = [[-58, 2, -105, 8], [70, -7, -140, 11], [-150, 16, -230, 17], [165, 22, -290, 19], [25, 36, -380, 15], [-92, -15, -165, 9], [118, 6, -95, 5]];
  ISL.forEach(([x, y, z, s], k) => {
    const g = new THREE.Mesh(islandGeo(k), paintMat);
    g.position.set(x, y, z);
    g.scale.setScalar(s);
    g.rotation.y = s;
    scene.add(g);
    islands.push({ g, y, ph: k * 1.7 });
  });

  const cloudMat = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#fff6ec', emissiveIntensity: 0.26 });
  const clouds = [];
  for (let i = 0; i < 10; i++) {
    const g = new THREE.Mesh(cloudGeo(i), cloudMat);
    g.scale.set(2.4, 1.6, 1.6);
    g.position.set(-150 + i * 31, -4 + ((i * 7) % 20), -62 - ((i * 13) % 55));
    scene.add(g);
    clouds.push(g);
  }

  const planet = new THREE.Mesh(
    new THREE.SphereGeometry(46, 40, 24),
    new THREE.MeshBasicMaterial({ map: TEX.planet, transparent: true, opacity: 0.5, fog: false, depthWrite: false }),
  );
  planet.position.set(-200, 125, -520);
  planet.rotation.z = 0.35;
  scene.add(planet);
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(64, 100, 96),
    new THREE.MeshBasicMaterial({ color: '#fff3e2', transparent: true, opacity: 0.3, side: THREE.DoubleSide, fog: false, depthWrite: false }),
  );
  ring.position.copy(planet.position);
  ring.rotation.set(-1.22, 0.2, 0.35);
  scene.add(ring);

  const life = makeSkyLife(scene);
  return {
    far: [planet, ring],
    air: life.meshes, // montgolfières et oiseaux : pas dans l'espace
    sky: [...islands.map((i) => i.g), ...clouds],
    update(dt, t) {
      life(t);
      for (const it of islands) it.g.position.y = it.y + Math.sin(t * 0.3 + it.ph) * 0.8;
      for (const c of clouds) {
        c.position.x += dt * 1.4;
        if (c.position.x > 165) c.position.x = -165;
      }
    },
  };
}

// ---------------------------------------------------------------- L'arène

function makeArena(S) {
  const g = new THREE.Group();
  const B = S.blocks[0];
  const W = B.R - B.L + 0.2;
  const D = 5.4;
  const stone = TEX.stone;
  stone.wrapS = stone.wrapT = THREE.RepeatWrapping;
  stone.repeat.set(2, 1);
  stone.anisotropy = 8;
  const topMat = greffe(new THREE.MeshStandardMaterial({ map: stone, roughness: 0.8 }), { genre: 'pierre', echelle: 1, monde: true });
  const sideMat = greffe(new THREE.MeshStandardMaterial({ color: '#d8cab2', roughness: 0.85 }), { genre: 'pierre', echelle: 1, monde: true });
  const slab = new THREE.Mesh(new THREE.BoxGeometry(W, 0.5, D), [sideMat, sideMat, topMat, sideMat, sideMat, sideMat]);
  slab.position.y = -0.25;
  slab.receiveShadow = true;
  g.add(slab);

  const gold = greffe(new THREE.MeshStandardMaterial({ color: '#e5b24a', metalness: 0.55, roughness: 0.35 }), { genre: 'metal', echelle: 1, monde: true });
  for (const z of [D / 2, -D / 2]) {
    const t = new THREE.Mesh(new THREE.BoxGeometry(W + 0.14, 0.14, 0.14), gold);
    t.position.set(0, -0.05, z);
    g.add(t);
  }
  for (const x of [-W / 2, W / 2]) {
    const t = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, D + 0.14), gold);
    t.position.set(x, -0.05, 0);
    g.add(t);
  }
  const band = new THREE.Mesh(new THREE.BoxGeometry(W - 0.4, 0.06, 0.05), gold);
  band.position.set(0, -0.36, D / 2 + 0.01);
  g.add(band);

  // Dessous rocheux qui suit le contour de collision
  const shape = new THREE.Shape();
  const P = B.poly.map(([x, y]) => [x * 0.955, y * 0.94 - 0.42]);
  shape.moveTo(P[0][0], P[0][1]);
  for (let i = 1; i < P.length; i++) shape.lineTo(P[i][0], P[i][1]);
  shape.closePath();
  const depth = D - 1.1;
  const rockGeo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: 0.4, bevelSize: 0.3, bevelSegments: 2, curveSegments: 4 });
  rockGeo.translate(0, 0, -depth / 2);
  const rockMat = greffe(new THREE.MeshStandardMaterial({ color: '#a8978a', roughness: 0.95, flatShading: true }), { genre: 'roche', echelle: 1, monde: true });
  const rock = new THREE.Mesh(rockGeo, rockMat);
  rock.receiveShadow = true;
  g.add(rock);
  // Strates plus sombres
  const strataMat = greffe(new THREE.MeshStandardMaterial({ color: '#8d7c70', roughness: 1, flatShading: true }), { genre: 'roche', echelle: 0.8, monde: true });
  for (const [y, w] of [[-1.25, 13.2], [-2.6, 8.6], [-3.9, 4.6]]) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(w, 0.16, depth + 0.85), strataMat);
    s.position.y = y;
    g.add(s);
  }
  // Cristaux sous l'arène
  const crysMat = new THREE.MeshStandardMaterial({ color: '#9fe6f5', emissive: '#4fbfdc', emissiveIntensity: 0.55, roughness: 0.18, metalness: 0.05 });
  const oct = new THREE.OctahedronGeometry(0.5, 0);
  for (const [x, y, z, s, r] of [
    [0, -5.9, 0, 1.5, 0], [-0.9, -5.4, 0.7, 0.8, 0.3], [1.0, -5.5, -0.6, 0.9, -0.25],
    [-2.9, -4.2, 0.9, 0.75, 0.4], [3.0, -4.1, -0.8, 0.8, -0.4], [-5.2, -2.1, 0.3, 0.6, 0.5], [5.3, -2.2, 0.4, 0.6, -0.5],
  ]) {
    const c = new THREE.Mesh(oct, crysMat);
    c.position.set(x, y, z);
    c.scale.set(s * 0.55, s * 1.9, s * 0.55);
    c.rotation.z = r;
    g.add(c);
  }
  // Emblème patte au centre
  const pawMat = greffe(new THREE.MeshStandardMaterial({ color: '#d9ae52', metalness: 0.4, roughness: 0.45 }), { genre: 'metal', echelle: 1, monde: true });
  const disc = new THREE.CylinderGeometry(1, 1, 0.02, 32);
  const pad = new THREE.Mesh(disc, pawMat);
  pad.scale.set(0.72, 1, 0.55);
  pad.position.set(0, 0.006, 0.35);
  pad.receiveShadow = true;
  g.add(pad);
  for (const [x, z, r] of [[-0.82, -0.32, 0.24], [-0.32, -0.72, 0.25], [0.32, -0.72, 0.25], [0.82, -0.32, 0.24]]) {
    const t = new THREE.Mesh(disc, pawMat);
    t.scale.set(r, 1, r * 1.15);
    t.position.set(x, 0.006, z);
    t.receiveShadow = true;
    g.add(t);
  }
  return { group: g, ...arenaDetails(g, B, W, D) };
}

// ---------------------------------------------------------------- La tour du château

// Coordonnées de texture prises dans le monde : les briques gardent la même taille sur toutes les faces
function worldUV(geo, s = 3.6) {
  const p = geo.attributes.position;
  const n = geo.attributes.normal;
  const uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    if (Math.abs(n.getY(i)) > 0.5) uv.setXY(i, x / s, -z / s);
    else if (Math.abs(n.getX(i)) > 0.5) uv.setXY(i, z / s, y / s);
    else uv.setXY(i, x / s, y / s);
  }
  uv.needsUpdate = true;
  return geo;
}

function scaleUV(geo, su, sv) {
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
  uv.needsUpdate = true;
  return geo;
}

// Beaucoup de petites pièces identiques (créneaux, lisérés) en un seul appel de dessin
// Chaque pièce : [x, y, z, rotation y, largeur, hauteur, profondeur]
function instanced(geo, mat, items, shadow = false) {
  const m = new THREE.InstancedMesh(geo, mat, items.length);
  const o = new THREE.Object3D();
  items.forEach(([x, y, z, ry, sx, sy, sz], i) => {
    o.position.set(x, y, z);
    o.rotation.set(0, ry || 0, 0);
    o.scale.set(sx ?? 1, sy ?? 1, sz ?? 1);
    o.updateMatrix();
    m.setMatrixAt(i, o.matrix);
  });
  m.castShadow = shadow;
  m.receiveShadow = shadow;
  m.frustumCulled = false;
  return m;
}

// Drapeau qui ondule, accroché à sa hampe par le bord gauche
function makeFlag(color, w, h, flags) {
  const geo = new THREE.PlaneGeometry(w, h, 10, 3).translate(w / 2, 0, 0);
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 0.8, side: THREE.DoubleSide }));
  flags.push({ geo, base: Float32Array.from(geo.attributes.position.array), w, ph: flags.length * 1.3 });
  return m;
}

function makeCastle(S) {
  const g = new THREE.Group();
  const flags = [];
  const flames = [];
  const tower = S.blocks.reduce((a, b) => (b.top > a.top ? b : a));
  const BOT = -46; // piliers et tour plongent dans la mer de nuages
  const D = 4.2; // profondeur des supports
  const unit = new THREE.BoxGeometry(1, 1, 1);
  const stoneMat = greffe(new THREE.MeshStandardMaterial({ map: TEX.brick, color: '#ecdfc8', roughness: 0.95 }), { genre: 'pierre', echelle: 1, monde: true });
  const stonePlain = greffe(new THREE.MeshStandardMaterial({ color: '#d6c8b0', roughness: 0.95 }), { genre: 'pierre', echelle: 1, monde: true });
  const capMat = greffe(new THREE.MeshStandardMaterial({ map: TEX.flags, color: '#fff6e8', roughness: 0.85 }), { genre: 'pierre', echelle: 1, monde: true });
  const trimMat = greffe(new THREE.MeshStandardMaterial({ color: '#f2e7d3', roughness: 0.8 }), { genre: 'pierre', echelle: 1, monde: true });
  const towerMat = greffe(new THREE.MeshStandardMaterial({ map: TEX.brick, color: '#8ea7e6', roughness: 0.9 }), { genre: 'pierre', echelle: 1, monde: true });
  const towerPlain = greffe(new THREE.MeshStandardMaterial({ color: '#7f97d2', roughness: 0.9 }), { genre: 'pierre', echelle: 1, monde: true });
  const ironMat = greffe(new THREE.MeshStandardMaterial({ color: '#3b3431', metalness: 0.6, roughness: 0.5 }), { genre: 'metal', echelle: 1, monde: true });
  const gold = greffe(new THREE.MeshStandardMaterial({ color: '#e5b24a', metalness: 0.55, roughness: 0.35 }), { genre: 'metal', echelle: 1, monde: true });
  const merlons = [];
  const blueMerlons = [];
  const trims = [];

  // Torches qui vacillent
  const sconce = new THREE.CylinderGeometry(0.06, 0.1, 0.42, 8);
  const cup = new THREE.CylinderGeometry(0.17, 0.08, 0.16, 10);
  const fireO = new THREE.SpriteMaterial({ map: TEX.glow, color: '#ff8a34', opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const fireI = new THREE.SpriteMaterial({ map: TEX.glow, color: '#ffd98a', opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const torch = (x, y, z) => {
    const s = new THREE.Mesh(sconce, ironMat);
    s.position.set(x, y, z);
    const c = new THREE.Mesh(cup, ironMat);
    c.position.set(x, y + 0.27, z);
    const o = new THREE.Sprite(fireO);
    o.position.set(x, y + 0.6, z + 0.04);
    const i = new THREE.Sprite(fireI);
    i.position.set(x, y + 0.52, z + 0.06);
    g.add(s, c, o, i);
    flames.push({ o, i, ph: flames.length * 2.3 });
  };

  // Les deux supports de départ : piliers de pierre, bannière et torches du joueur qui y commence
  for (const b of S.blocks) {
    if (b === tower) continue;
    const glued = near(b.R, tower.L); // collé au pied de la tour : il rentre dedans, sans jour entre les deux
    const R = glued ? b.R + 2 : b.R;
    const w = R - b.L;
    const geo = worldUV(new THREE.BoxGeometry(w, b.top - BOT, D).translate(b.L + w / 2, (b.top + BOT) / 2, 0));
    const m = new THREE.Mesh(geo, [stoneMat, stoneMat, capMat, stoneMat, stoneMat, stoneMat]);
    m.castShadow = true;
    m.receiveShadow = true;
    g.add(m);
    const cL = b.L - 0.12;
    const cR = glued ? b.R : b.R + 0.12;
    const corn = new THREE.Mesh(unit, trimMat);
    corn.scale.set(cR - cL, 0.36, D + 0.24);
    corn.position.set((cL + cR) / 2, b.top - 0.34, 0);
    g.add(corn);
    // Créneaux le long du bord arrière (derrière les combattants)
    const x0 = b.L + 0.45;
    const x1 = glued ? b.R - 0.3 : b.R - 0.45;
    const n = Math.max(1, Math.round((x1 - x0) / 1.15));
    for (let k = 0; k <= n; k++) merlons.push([x0 + ((x1 - x0) * k) / n, b.top + 0.36, -D / 2 + 0.24, 0, 0.62, 0.72, 0.42]);
    const pi = S.spawn.findIndex(([sx]) => sx >= b.L && sx <= b.R);
    if (pi >= 0) {
      const sx = S.spawn[pi][0];
      const ban = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 2.9), bannerMat(PCOLORS[pi]));
      ban.position.set(sx, b.top - 2.15, D / 2 + 0.03);
      g.add(ban);
      trims.push([sx, b.top - 0.68, D / 2 + 0.07, 0, 1.75, 0.09, 0.09]);
      torch(sx - 1.4, b.top - 1.25, D / 2 + 0.16);
      torch(sx + 1.4, b.top - 1.25, D / 2 + 0.16);
    }
  }

  // La tour bleue : ronde, sa silhouette vue de face est exactement le bloc du jeu
  const R0 = (tower.R - tower.L) / 2;
  const TX = (tower.L + tower.R) / 2;
  const TH = tower.top - BOT;
  const body = new THREE.Mesh(scaleUV(new THREE.CylinderGeometry(R0, R0, TH, 48, 1, true).translate(TX, (tower.top + BOT) / 2, 0), 4, TH / 3.6), towerMat);
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);
  const cap = new THREE.Mesh(scaleUV(new THREE.CylinderGeometry(R0, R0, 0.12, 48).translate(TX, tower.top - 0.06, 0), (2 * R0) / 3.6, (2 * R0) / 3.6), [trimMat, capMat, trimMat]);
  cap.receiveShadow = true;
  g.add(cap);
  // Corniche du sommet et bandeaux de pierre claire
  for (const [y, h, dr] of [[tower.top - 0.34, 0.42, 0.13], [tower.top - 4.75, 0.26, 0.07], [0.6, 0.26, 0.07], [-6, 0.26, 0.07]]) {
    g.add(new THREE.Mesh(new THREE.CylinderGeometry(R0 + dr, R0 + dr, h, 48).translate(TX, y, 0), trimMat));
  }
  // Créneaux sur la moitié arrière du sommet seulement : ils ne cachent jamais les combattants
  for (const deg of [215, 250, 290, 325]) {
    const th = (deg * Math.PI) / 180;
    const r = R0 - 0.28;
    blueMerlons.push([TX + r * Math.cos(th), tower.top + 0.5, r * Math.sin(th), -th - Math.PI / 2, 0.95, 1, 0.5]);
  }
  // Fenêtres en arc, quelques-unes éclairées
  const arch = (w, h) => {
    const sh = new THREE.Shape();
    sh.moveTo(-w / 2, 0);
    sh.lineTo(w / 2, 0);
    sh.lineTo(w / 2, h - w / 2);
    sh.absarc(0, h - w / 2, w / 2, 0, Math.PI, false);
    sh.lineTo(-w / 2, 0);
    return sh;
  };
  const winG = new THREE.ShapeGeometry(arch(0.6, 1.2), 10);
  const frameG = new THREE.ShapeGeometry(arch(0.92, 1.5), 10);
  const winDark = new THREE.MeshStandardMaterial({ color: '#283052', roughness: 1 });
  const winLit = new THREE.MeshStandardMaterial({ color: '#ffd38a', emissive: '#ffa63d', emissiveIntensity: 0.85, roughness: 1 });
  for (const [deg, y, on] of [[90, 2.4, 1], [90, 7.3, 0], [58, 10.4, 1], [124, 5.0, 0], [62, -3.4, 0], [70, -9, 1]]) {
    const th = (deg * Math.PI) / 180;
    for (const [geo, mat, r, dy] of [[frameG, trimMat, R0 + 0.03, -0.15], [winG, on ? winLit : winDark, R0 + 0.06, 0]]) {
      const w = new THREE.Mesh(geo, mat);
      w.position.set(TX + r * Math.cos(th), y + dy, r * Math.sin(th));
      w.rotation.y = Math.PI / 2 - th;
      g.add(w);
    }
  }
  // Grande bannière sur la façade et drapeau doré au sommet : le but
  const tb = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 3.8), bannerMat('#c9343c'));
  tb.position.set(TX, tower.top - 0.72 - 1.9, R0 + 0.09);
  g.add(tb);
  trims.push([TX, tower.top - 0.7, R0 + 0.12, 0, 1.95, 0.1, 0.1]);
  const PX = TX + 1.25;
  const PZ = -1.55;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 4.4, 8), ironMat);
  pole.position.set(PX, tower.top + 2.2, PZ);
  pole.castShadow = true;
  g.add(pole);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 8), gold);
  knob.position.set(PX, tower.top + 4.45, PZ);
  g.add(knob);
  const top = makeFlag('#f3c34a', 1.9, 1.15, flags);
  top.position.set(PX, tower.top + 3.75, PZ);
  g.add(top);

  // Les plaques rouges : planches peintes, liseré doré, une lueur dessous (elles flottent)
  const plankMat = greffe(new THREE.MeshStandardMaterial({ map: TEX.plank, roughness: 0.62 }), { genre: 'tissu', echelle: 1, monde: true });
  const plateSide = greffe(new THREE.MeshStandardMaterial({ color: '#b5302b', roughness: 0.6 }), { genre: 'tissu', echelle: 1, monde: true });
  const glowMat = new THREE.MeshBasicMaterial({
    map: TEX.glow, color: '#ffc46e', transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false,
  });
  const quad = new THREE.PlaneGeometry(1, 1);
  const PD = 2.3;
  for (const p of S.plates) {
    const w = p.R - p.L;
    const cx = (p.L + p.R) / 2;
    const m = new THREE.Mesh(worldUV(new THREE.BoxGeometry(w, 0.34, PD).translate(cx, p.y - 0.17, 0)), [plateSide, plateSide, plankMat, plateSide, plateSide, plateSide]);
    m.castShadow = true;
    m.receiveShadow = true;
    g.add(m);
    trims.push(
      [cx, p.y - 0.05, PD / 2, 0, w + 0.12, 0.12, 0.12], [cx, p.y - 0.05, -PD / 2, 0, w + 0.12, 0.12, 0.12],
      [p.L, p.y - 0.05, 0, 0, 0.12, 0.12, PD], [p.R, p.y - 0.05, 0, 0, 0.12, 0.12, PD],
    );
    const glow = new THREE.Mesh(quad, glowMat);
    glow.rotation.x = Math.PI / 2;
    glow.position.set(cx, p.y - 0.45, 0);
    glow.scale.set(w * 1.25, PD * 1.1, 1);
    g.add(glow);
  }
  g.add(instanced(unit, stonePlain, merlons, true));
  g.add(instanced(unit, towerPlain, blueMerlons, true));
  g.add(instanced(unit, gold, trims));

  // Au loin, à gauche : le reste du château sur son île, dans la brume dorée (loin derrière les plaques)
  const far = new THREE.Group();
  far.position.set(-40, -30, -205);
  far.scale.setScalar(1.3);
  g.add(far);
  const T = [[14, 13, 4, 27], [-15, 11, 3.5, 22], [-7, -13, 3, 34], [19, -10, 3.2, 25]];
  far.add(new THREE.Mesh(farCastleGeo(T), paintMat));
  for (const [x, z, r, h] of T) {
    const f = makeFlag('#e2493f', 3, 1.8, flags);
    f.position.set(x, h + r * 2.3 + 1.2, z);
    far.add(f);
  }
  const extra = castleDetails(g, S, tower, D);

  return {
    group: g,
    cheer: extra.cheer,
    update(dt, t) {
      extra.update(dt, t);
      for (const f of flames) {
        const k = 1 + Math.sin(t * 13 + f.ph) * 0.12 + Math.sin(t * 31 + f.ph * 1.7) * 0.08;
        f.o.scale.set(0.62 * k, 0.85 * k, 1);
        f.i.scale.set(0.28 * k, 0.4 * k, 1);
      }
      for (const f of flags) {
        const a = f.geo.attributes.position;
        for (let i = 0; i < a.count; i++) {
          const u = f.base[i * 3] / f.w;
          a.setZ(i, Math.sin(u * 5.5 - t * 6 + f.ph) * 0.13 * f.w * u);
        }
        a.needsUpdate = true;
        f.geo.computeVertexNormals();
      }
    },
  };
}

// ---------------------------------------------------------------- Effets (particules)

class FX {
  constructor(scene) {
    this.free = [];
    this.live = [];
    for (let i = 0; i < 280; i++) {
      const m = new THREE.SpriteMaterial({ map: TEX.glow, transparent: true, depthWrite: false, fog: false });
      const s = new THREE.Sprite(m);
      s.visible = false;
      s.renderOrder = 5;
      scene.add(s);
      this.free.push({ s, m });
    }
  }

  spawn(o) {
    const p = this.free.pop() || this.live.shift();
    if (!p) return;
    p.m.map = TEX[o.tex || 'glow'];
    p.m.color.set(o.color || '#ffffff');
    p.m.blending = o.add ? THREE.AdditiveBlending : THREE.NormalBlending;
    p.m.rotation = o.rot || 0;
    p.x = o.x;
    p.y = o.y;
    p.z = o.z || 0;
    p.vx = o.vx || 0;
    p.vy = o.vy || 0;
    p.vz = o.vz || 0;
    p.gx = 0;
    p.gy = -(o.g || 0);
    if (this.round && !o.flat) this.bend(p);
    p.life = o.life || 0.3;
    p.age = 0;
    p.s0 = o.s0 ?? 1;
    p.s1 = o.s1 ?? p.s0;
    p.a0 = o.a0 ?? 1;
    p.drag = o.drag || 0;
    p.vr = o.vr || 0;
    p.s.visible = true;
    this.live.push(p);
    this.place(p, 0);
  }

  // Planète ronde : les effets partent de leur vraie place, et « en haut » veut dire loin du centre
  bend(p) {
    const [x, y, a] = polar(this.round, p.x, p.y);
    const c = Math.cos(a);
    const s = Math.sin(a);
    const { vx, vy, gy } = p;
    p.x = x;
    p.y = y;
    p.vx = vx * c + vy * s;
    p.vy = vy * c - vx * s;
    p.gx = gy * s;
    p.gy = gy * c;
  }

  place(p, k) {
    p.s.position.set(p.x, p.y, p.z);
    const sz = p.s0 + (p.s1 - p.s0) * (1 - (1 - k) * (1 - k));
    p.s.scale.set(sz, sz, 1);
    p.m.opacity = p.a0 * (1 - k * k);
  }

  update(dt) {
    for (let i = this.live.length - 1; i >= 0; i--) {
      const p = this.live[i];
      p.age += dt;
      if (p.age >= p.life) {
        p.s.visible = false;
        this.live.splice(i, 1);
        this.free.push(p);
        continue;
      }
      const dr = Math.max(0, 1 - p.drag * dt);
      p.vx *= dr;
      p.vy *= dr;
      p.vz *= dr;
      p.vx += p.gx * dt;
      p.vy += p.gy * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.m.rotation += p.vr * dt;
      this.place(p, p.age / p.life);
    }
  }

  clear() {
    for (const p of this.live) {
      p.s.visible = false;
      this.free.push(p);
    }
    this.live.length = 0;
  }
}

// ---------------------------------------------------------------- La vue

const AVANT = 30; // calque des objets dessinés d'avance, voir dessineAvant()

// Où l'on fête la victoire, niveau par niveau : au large, loin des trous et des pièges. Troisième nombre : on se serre, le sol est étroit
const LIEUX = {
  arene: [0, 0], tour: [13.9, 14, 0.85], volcan: [-7.1, 12.4], foret: [6, 0], planete: [-8.8, 1.5, 0.85], prince: [8.7, 0],
  noel: [1.2, 0], mars: [-6.9, 0], jungle: [6, 0], plage: [1.4, 0], montagne: [-0.2, 0], circuit: [-7.3, 4.8], piscine: [2.4, 8.2, 0.85], nuit: [0.4, 0],
};

const V = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

export class View {
  constructor(canvas, tagLayer) {
    this.canvas = canvas;
    this.tagLayer = tagLayer;
    const r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.0;
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.setClearColor(SKY.horizon);
    this.r = r;
    LAVUE = this;
    prepareMatieres(r);
    r.debug.checkShaderErrors = /[?&]debug/.test(location.search); // ce contrôle fait attendre la carte graphique
    this.rendu = new Image(r);
    makeTextures();
    const scene = (this.scene = new THREE.Scene());
    scene.fog = new THREE.Fog(SKY.horizon, 80, 420);
    this.cam = new THREE.PerspectiveCamera(34, 1, 0.5, 1600);
    this.camPos = new THREE.Vector3(0, 4, 24);
    this.camLook = new THREE.Vector3(0, 1, 0);
    this.cam.position.copy(this.camPos);
    this.look = this.camLook.clone();
    this.snap = true;
    this.addLights();
    this.sky = makeSky();
    scene.add(this.sky);
    this.sea = makeCloudSea();
    scene.add(this.sea);
    theme('ciel');
    this.decor = makeDecor(scene);
    // Les niveaux sont construits au départ ; on n'affiche que celui du combat (l'arène pour les menus)
    this.stageViews = {};
    for (const S of STAGES) {
      theme(S.id);
      const v = S.id === 'tour' ? makeCastle(S) : S.id === 'volcan' ? makeVolcano(S) : S.id === 'foret' ? makeForest(S) : S.id === 'planete' ? makeSpace(S) : S.id === 'prince' ? makePlanet(S) : S.id === 'noel' ? makeNoel(S) : S.id === 'mars' ? makeMars(S) : S.id === 'jungle' ? makeJungle(S) : S.id === 'plage' ? makePlage(S) : S.id === 'montagne' ? makeMontagne(S) : S.id === 'circuit' ? makeCircuit(S) : S.id === 'piscine' ? makePiscine(S) : S.id === 'nuit' ? makeNuit(S) : makeArena(S);
      v.group.visible = false;
      scene.add(v.group);
      this.stageViews[S.id] = v;
    }
    theme(null);
    this.stage = null;
    this.showStage('arene');
    this.fx = new FX(scene);
    this.items = new ItemViews(scene, this);
    this.boss = new BossVues(scene, this);
    this.beams = [];
    this.models = new Map();
    this.actors = [];
    this.rings = [];
    this.bulles = [];
    this.plats = [];
    this.mode = 'title';
    this.shakeAmt = 0;
    this.focus = null;
    this.realT = 0;
    this.bandeH = this.bandeB = this.bandeT = this.decal = 0; // place des jauges, voir bande()
    this.resize();
  }

  addLights() {
    const s = this.scene;
    this.hemi = new THREE.HemisphereLight('#d9eeff', '#ecc59c', 1.2);
    s.add(this.hemi);
    const k = new THREE.DirectionalLight('#fff3df', 2.3);
    this.key = k;
    k.position.set(-7, 15, 11);
    k.castShadow = true;
    k.shadow.mapSize.set(2048, 2048);
    const sc = k.shadow.camera;
    sc.left = -13;
    sc.right = 13;
    sc.top = 12;
    sc.bottom = -12;
    sc.near = 1;
    sc.far = 60;
    k.shadow.bias = -0.0004;
    k.shadow.normalBias = 0.03;
    s.add(k);
    s.add(k.target);
    const rim = new THREE.DirectionalLight('#ffd6ad', 1.3);
    rim.position.set(-6, 7, -12);
    s.add(rim);
    this.rim = rim;
    for (const l of [this.hemi, k, rim]) l.layers.enable(AVANT);
  }

  // ---- Niveau affiché : décor, ambiance du ciel, zone des ombres portées
  showStage(id) {
    const S = stageById(id);
    if (this.stage === S) return;
    if (this.stage) this.stageViews[this.stage.id].group.visible = false;
    this.stage = S;
    this.stageViews[S.id].group.visible = true;
    // La plage change deux fois de ciel en route : ses reflets sont prêts dès l'entrée
    if (S.plage) for (const n of ['plage1', 'plage2']) this.applyPalette(PALETTES[n]);
    this.applyPalette(PALETTES[S.id] || PALETTES.arene);
    for (const o of this.decor.far) o.visible = S.id === 'arene';
    const space = S.space || S.ronde || S.mars;
    this.round = S.ronde ? S.ronde.R : 0;
    if (this.fx) this.fx.round = this.round;
    this.ciel = 0; // plage : la scène dont on a mis le ciel
    for (const o of this.decor.sky) o.visible = !S.lava && !space && !S.plage && !S.nuit && !((S.circuit || S.piscine) && o.position.y < 12); // au circuit, la prairie prend la place des îles et des nuages bas
    for (const o of this.decor.air) o.visible = !space && !S.piscine && !S.nuit;
    this.sea.visible = !S.lava && !space && !S.plage; // au volcan, une mer de lave remplace les nuages
    const [x, y, hw, hh] = SHADOW_BOX[S.id] || SHADOW_BOX.arene;
    const sv = this.stageViews[S.id];
    this.volume(S.id);
    metVolume(sv.volume, [0.85, 1.1, 0.25]);
    const k = this.key;
    k.target.position.set(x, y, 0);
    k.position.set(x - 7, y + 15, 11);
    const sc = k.shadow.camera;
    sc.left = -hw;
    sc.right = hw;
    sc.top = hh;
    sc.bottom = -hh;
    sc.updateProjectionMatrix();
  }

  volume(id) {
    const v = this.stageViews[id];
    while (!v.volume) this.trancheVolume(v, id, 1000);
    return v.volume;
  }

  // Avance la grille de lumière pendant ms millisecondes ; vrai quand elle est prête
  trancheVolume(v, id, ms) {
    if (v.volume) return true;
    v.calcul ||= volumeParTranches(v.group, SHADOW_BOX[id] || SHADOW_BOX.arene);
    const fin = performance.now() + ms;
    do {
      const r = v.calcul.next();
      if (r.done) { v.volume = r.value; v.calcul = null; }
    } while (!v.volume && performance.now() < fin);
    return !!v.volume;
  }

  // Pendant les menus, un niveau à la fois : tout est prêt avant d'y entrer, il n'y a plus d'à-coup
  // Prépare des objets pour l'image du jeu, sans les montrer
  compile(racine) {
    const cache = [];
    racine.traverse((o) => { if (!o.visible) { cache.push(o); o.visible = true; } });
    this.r.setRenderTarget(this.rendu.image);
    this.r.compile(racine, this.cam, this.scene);
    this.r.setRenderTarget(null);
    for (const o of cache) o.visible = false;
  }

  // Objets à ramasser, étincelles, boucliers, ondes : tout ce qui surgit en plein combat
  *chauffeEffets() {
    const g = new THREE.Group();
    for (const k of [...Object.keys(ITEMS), null]) {
      const v = k ? this.items.make(k) : this.items.swarm();
      g.add(v.root);
      this.compile(g);
      this.items.release(v);
      yield;
    }
    for (let i = 0; i < 4; i++) { this.bulle(i, '#ffffff'); this.plat(i, '#ffffff'); }
    const decors = new Set(Object.values(this.stageViews).map((v) => v.group));
    for (const o of this.scene.children) if (!decors.has(o) && !o.isLight) { this.compile(o); yield; }
  }

  // Le premier dessin d'un niveau envoie ses formes et ses images à la carte graphique : on le fait d'avance,
  // quelques objets à la fois, dans une image minuscule que personne ne voit (ombres comprises)
  *dessineAvant(racine) {
    const L = [];
    racine.traverse((o) => { if (o.isMesh || o.isPoints || o.isSprite) L.push(o); });
    const c = (this.camAvant ||= new THREE.PerspectiveCamera(60, 1, 0.1, 5000));
    c.layers.set(AVANT);
    c.position.set(0, 4, 24);
    this.mini ||= new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
    for (let i = 0; i < L.length; ) {
      const lot = [];
      let pts = 0;
      while (i < L.length && lot.length < 12 && pts < 60000) { lot.push(L[i]); pts += L[i].geometry?.attributes.position?.count || 0; i++; }
      const caches = new Set();
      const etat = lot.map((o) => [o, o.frustumCulled]);
      for (const o of lot) {
        o.layers.enable(AVANT);
        o.frustumCulled = false;
        for (let p = o; p && p !== this.scene; p = p.parent) if (!p.visible) { caches.add(p); p.visible = true; }
      }
      this.r.setRenderTarget(this.mini);
      this.r.render(this.scene, c);
      this.r.setRenderTarget(null);
      for (const [o, f] of etat) { o.layers.disable(AVANT); o.frustumCulled = f; }
      for (const p of caches) p.visible = false;
      yield;
    }
  }

  *prepareTout() {
    yield* this.chauffeEffets();
    const L = STAGES.map((S) => S.id);
    while (L.length) {
      const id = L.splice(Math.max(0, L.indexOf(this.bientot)), 1)[0];
      const v = this.stageViews[id];
      while (!this.trancheVolume(v, id, 3)) yield;
      this.r.initTexture(v.volume.t);
      yield;
      this.compile(v.group);
      yield;
      yield* this.dessineAvant(v.group);
    }
  }

  // ms millisecondes de préparation ; faux quand tout est prêt. bientot : le niveau qui va servir passe devant
  chauffe(ms, bientot) {
    this.froids ||= this.prepareTout();
    this.bientot = bientot;
    const fin = performance.now() + ms;
    do { if (this.froids.next().done) return false; } while (performance.now() < fin);
    return true;
  }

  applyPalette(p) {
    const u = this.sky.material.uniforms;
    // Ciel : [couleur, clarté]. L'image du cinéma pâlit les tons clairs, on les renforce avant
    const [cs, cl] = p.ciel || [1, 1];
    const ton = (c, hex) => { c.set(hex); const g = c.r * 0.3 + c.g * 0.59 + c.b * 0.11; return c.setRGB(...[c.r, c.g, c.b].map((v) => Math.max(0, g + (v - g) * cs) * cl)); };
    ton(u.top.value, p.top);
    ton(u.mid.value, p.mid);
    ton(u.hor.value, p.horizon);
    u.sunCol.value.set(p.sun);
    u.sunDir.value.set(...p.sunDir).normalize();
    const ci = p.cirrus ?? (p.cloudHi ? [p.cloudHi, 0.55] : null);
    u.cirrus.value.set(...(ci ? [...new THREE.Color(ci[0]).toArray(), ci[1]] : [1, 1, 1, 0]));
    u.aurore.value = p.aurore || 0;
    const v = this.sea.material.uniforms;
    ton(v.hi.value, p.cloudHi);
    ton(v.lo.value, p.cloudLo);
    v.fogc.value.copy(u.hor.value);
    this.scene.fog.color.copy(u.hor.value);
    this.r.setClearColor(u.hor.value);
    this.hemi.color.set(p.hemi[0]);
    this.hemi.groundColor.set(p.hemi[1]);
    this.hemi.intensity = p.hemi[2];
    this.key.color.set(p.key[0]);
    this.key.intensity = p.key[1];
    this.rim.color.set(p.rim[0]);
    this.rim.intensity = p.rim[1];
    const d = p.depot;
    COMMUN.depot.value.set(...(d ? [...new THREE.Color(d[0]).toArray(), d[1]] : [1, 1, 1, 0]));
    this.rendu.regle(p.image);
    this.ambiance(p.fond || p);
  }

  // Le ciel du niveau se reflète sur les matières
  ambiance(p) {
    const cle = p.top + p.mid + p.horizon + (p.ciel || '');
    this.reflets ||= new Map();
    let t = this.reflets.get(cle);
    if (!t) {
      this.pmrem ||= new THREE.PMREMGenerator(this.r);
      const s = new THREE.Scene();
      const pos = this.sky.position.clone();
      const parent = this.sky.parent;
      this.sky.position.set(0, 0, 0);
      s.add(this.sky);
      t = this.pmrem.fromScene(s, 0.02, 0.5, 1600).texture;
      this.sky.position.copy(pos);
      (parent || this.scene).add(this.sky);
      this.reflets.set(cle, t);
    }
    this.scene.environment = t;
    this.scene.environmentIntensity = p.reflet ?? 0.35;
  }

  resize() {
    this.bandeT = 0;
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.r.setSize(w, h, false);
    this.cam.aspect = w / h;
    this.cam.fov = this.cam.aspect < 0.9 ? 46 : 34;
    this.cam.updateProjectionMatrix();
    this.W = w;
    this.H = h;
    this.rendu.taille(w, h);
    this.film?.taille();
  }

  // ---- Personnages présents sur la scène
  model(char, alt, def = rosterById(char)) {
    const key = cleDe(def, alt);
    let R = this.models.get(key);
    if (!R) {
      R = buildModel(def, palOf(def, alt));
      this.scene.add(R.root);
      this.models.set(key, R);
    }
    R.root.visible = true;
    return R;
  }

  // Une cinématique (js/cine) prend tout l'écran ; elle emprunte les modèles et les rend en partant
  setFilm(film) {
    this.film?.range();
    this.film = film;
    for (const a of this.actors) if (a.tag) a.tag.remove();
    if (film) this.actors = [];
  }

  setActors(list) {
    if (this.trophees?.length && this.mode !== 'vitrine') this.oteTrophees();
    this.items.clear();
    this.boss.cache();
    for (const a of this.actors) {
      a.R.root.visible = false;
      if (a.tag) a.tag.remove();
      if (a.souffle) this.scene.remove(a.souffle);
    }
    for (const r of this.rings) r.visible = false;
    for (const p of this.plats) p.visible = false;
    for (const b of this.bulles) b.visible = false;
    this.actors = list.map((o) => this.makeActor(o));
  }

  makeActor(o) {
    const R = this.model(o.char, o.alt, o.def); // un perso en création n'est pas encore dans la liste : sa fiche est donnée
    const a = {
      R, def: o.def || rosterById(o.char), src: o.src || null, pidx: o.pidx ?? -1,
      x: o.x || 0, y: o.y || 0, z: o.z || 0, state: o.state || 'idle', t: 0,
      faceY: o.faceY ?? 0, faceT: o.faceY ?? 0, spin: 0, lie: 0, runPhase: 0,
      toff: Math.random() * 7, emi: '', hidden: false, trail: 0,
      pose: { state: 'idle', t: 0, vy: 0, ky: 0, djT: 99 },
    };
    R.spin.rotation.z = 0;
    R.root.rotation.z = 0;
    R.root.position.set(a.x, a.y, a.z);
    a.taille = o.taille || 1;
    R.root.scale.setScalar(a.taille);
    R.face.rotation.y = a.faceY;
    this.setEmissive(a, 0, 'w');
    if (o.label) {
      a.tag = document.createElement('div');
      a.tag.className = 'tag';
      a.tag.style.setProperty('--c', o.color);
      a.tag.innerHTML = `<span>${o.label}</span><i></i>`;
      this.tagLayer.appendChild(a.tag);
    }
    if (a.src) {
      a.ring = this.ring(a.pidx, o.color);
      a.plat = this.plat(a.pidx, o.color);
      a.bulle = this.bulle(a.pidx, o.color);
    }
    return a;
  }

  ring(i, color) {
    let r = this.rings[i];
    if (!r) {
      r = new THREE.Mesh(
        new THREE.RingGeometry(0.42, 0.56, 40),
        new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false }),
      );
      r.rotation.order = 'ZYX';
      r.rotation.x = -Math.PI / 2;
      r.renderOrder = 2;
      this.scene.add(r);
      this.rings[i] = r;
    }
    r.material.color.set(color);
    r.visible = false;
    return r;
  }

  // Bouclier : une bulle à la couleur du joueur, claire au bord
  bulle(i, color) {
    let b = this.bulles[i];
    if (!b) {
      b = new THREE.Mesh(this.bulles[0]?.geometry || new THREE.SphereGeometry(1, 28, 18), new THREE.ShaderMaterial({
        transparent: true, depthWrite: false,
        uniforms: { c: { value: new THREE.Color() }, k: { value: 0 } },
        vertexShader: 'varying float v;void main(){vec4 p=modelViewMatrix*vec4(position,1.);v=1.-abs(dot(normalize(normalMatrix*normal),normalize(-p.xyz)));gl_Position=projectionMatrix*p;}',
        fragmentShader: 'uniform vec3 c;uniform float k;varying float v;void main(){gl_FragColor=vec4(mix(c,vec3(1.),v*v*.55+k*.6),.24+.62*v*v+k*.3);}',
      }));
      b.renderOrder = 3;
      this.scene.add(b);
      this.bulles[i] = b;
    }
    b.material.uniforms.c.value.set(color);
    b.visible = false;
    return b;
  }

  plat(i, color) {
    let p = this.plats[i];
    if (!p) {
      p = new THREE.Group();
      p.rotation.order = 'ZYX';
      const top = new THREE.Mesh(
        new THREE.CylinderGeometry(0.85, 0.5, 0.14, 30),
        new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0.2, emissiveIntensity: 0.65 }),
      );
      top.position.y = -0.07;
      p.add(top);
      const glow = new THREE.Mesh(
        new THREE.CylinderGeometry(0.5, 0.02, 1.6, 24, 1, true),
        new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }),
      );
      glow.position.y = -0.95;
      p.add(glow);
      p.userData = { top, glow };
      this.scene.add(p);
      this.plats[i] = p;
    }
    p.userData.top.material.color.set(color);
    p.userData.top.material.emissive.set(color);
    p.userData.glow.material.color.set(color);
    p.visible = false;
    return p;
  }

  setEmissive(a, e, c) {
    const key = c + Math.round(e * 20);
    if (a.emi === key) return;
    a.emi = key;
    const col = c === 'y' ? [1, 0.85, 0.3] : c === 'r' ? [1, 0.55, 0.35] : [1, 1, 1];
    for (const m of a.R.mats) m.emissive.setRGB(col[0] * e, col[1] * e, col[2] * e);
  }

  // ---- Modes de scène
  setTitle() {
    this.showStage('arene');
    this.mode = 'title';
    this.focus = null;
    this.setActors(ROSTER.map((c, i) => ({
      char: c.id, x: -6.3 + i * 1.8, z: (i % 2) * 0.6 - 0.3, faceY: -((i - 3.5) / 3.5) * 0.4,
    })));
  }

  // De deux à quatre combattants, chacun au-dessus de sa fiche (bande : place libre à l'écran, voir ui.bandeSelect)
  setSelect(list, bande) {
    this.showStage('arene');
    const n = list.length;
    // Assez grands pour remplir la bande, sans se toucher ni disparaître derrière les fiches
    const libre = Math.max(90, bande.bas - bande.haut - 14);
    const cote = this.W / (n + 0.4);
    const ppu = Math.min(libre / 2.15, (bande.range && n > 1 ? Math.min(cote, Math.abs(bande.x[1] - bande.x[0])) : cote) / 1.35, 150);
    this.selCam = { ppu, cy: (bande.bas - 8 - this.H / 2) / ppu };
    const xs = list.map((o, i) => (bande.range ? bande.x[i] - this.W / 2 : (i - (n - 1) / 2) * cote) / ppu);
    const key = list.map((o, i) => `${o.char}${o.alt}${o.locked}${xs[i].toFixed(1)}`).join('|');
    if (this.mode === 'select' && this.selKey === key) return;
    if (this.mode !== 'select') this.snap = true;
    this.mode = 'select';
    this.selKey = key;
    this.setActors(list.map((o, i) => ({
      char: o.char, alt: o.alt, x: xs[i], faceY: clamp(-xs[i] * 0.12, -0.55, 0.55), state: o.locked ? 'win' : 'idle',
    })).filter((o) => o.char));
  }

  // Écran de création : un seul perso, refait à chaque retouche
  setCreer(def, joie) {
    this.showStage('arene');
    this.snap = this.mode !== 'creer';
    this.mode = 'creer';
    this.focus = null;
    this.setActors([]);
    this.oublie(def.id.replace(/v\d+$/, 'v'));
    const R = buildModel(def, def.pal);
    this.scene.add(R.root);
    this.models.set(def.id, R);
    this.setActors([{ char: def.id, def, x: 0, faceY: 0.12, state: joie ? 'win' : 'idle' }]);
  }

  // Jette les modèles dont la clé commence ainsi (perso retouché ou supprimé)
  oublie(debut) {
    for (const [k, R] of this.models) {
      if (!k.startsWith(debut)) continue;
      this.scene.remove(R.root);
      jette(R);
      this.models.delete(k);
    }
  }

  setFight(sim, labels) {
    this.showStage(sim.stage.id);
    this.mode = 'fight';
    this.sim = sim;
    this.focus = null;
    this.fx.clear();
    this.setActors(sim.fighters.map((f, i) => ({
      char: f.c.id, alt: f.alt, src: f, pidx: i, z: [0.16, -0.16, 0.5, -0.5][i],
      label: labels[i].label, color: labels[i].color, faceY: f.facing * FACE,
    })));
    this.boss.prepare(sim);
    this.snap = true;
  }

  // La célébration, dans le monde du combat. monde : un niveau tout neuf, sans combattants, pour que le décor vive.
  // w : le gagnant (rien si égalité) ; autres : du deuxième au dernier, gagne : du même camp
  setResults(w, autres, monde) {
    this.showStage(monde.stage.id);
    this.mode = 'results';
    this.sim = null;
    this.monde = monde;
    this.focus = null;
    this.fx.clear();
    const L = LIEUX[monde.stage.id] || LIEUX.arene;
    const [X, Y] = L;
    const list = [];
    const dit = (o) => ({ char: o.char, alt: o.alt, state: o.gagne ? 'fete' : 'battu' });
    if (w) list.push({ ...dit({ ...w, gagne: true }), x: X, y: Y, z: 0.75, faceY: 0.1 });
    const cotes = w ? (autres.length > 2 ? [[1.2, -0.9, -0.4], [-1.15, -0.9, 0.4], [-1.95, -1, 0.55]] : [[1.4, -0.9, -0.4], [-1.4, -0.9, 0.45]]) : [[-1.1, 0, 0.3], [1.1, 0, -0.3], [-2.9, -0.4, 0.5], [2.9, -0.4, -0.5]];
    autres.forEach((o, i) => {
      const x = cotes[i][0] * (L[2] || 1);
      // Le gagnant domine : les autres sont un peu plus petits que lui, même un éléphant battu par un lapin
      const taille = w ? clamp(((o.gagne ? 0.88 : 0.76) * rosterById(w.char).h) / rosterById(o.char).h, 0.6, 0.9) : 1;
      list.push({ ...dit(o), x: X + x, y: Y, z: cotes[i][1], faceY: cotes[i][2], taille });
    });
    this.setActors(list);
    this.actors.forEach((a, i) => { a.pose.danse = danseDe(a.def); a.pose.pas = w ? i - 1 : i; });
    this.fete = { X, Y, n: -1, t: 0, h: Math.max(...this.actors.map((a) => a.def.s)), gagnant: !!w, place: [1, 1],
      x0: Math.min(...this.actors.map((a) => a.x - X)), x1: Math.max(...this.actors.map((a) => a.x - X)) };
    this.snap = true;
  }

  // n : le temps de la musique (voir celebre.js)
  avanceFete(n, dt) {
    const F = this.fete;
    F.t += dt;
    for (const a of this.actors) {
      a.pose.n = n;
      if (a.state !== 'fete' || !chocs(a.pose.danse, F.n, n)) continue;
      const premier = a === this.actors[0];
      this.shake(premier ? 0.22 : 0.1);
      this.dust(a.x, a.y, a.z, premier ? 10 : 5, true);
      if (premier) for (const c of [-1, 1]) this.gerbe(a.x + c * 2.5, a.y);
    }
    F.n = n;
  }

  // Une gerbe d'étincelles, comme au bord d'une scène
  gerbe(x, y) {
    for (let i = 0; i < 18; i++) {
      const v = 5 + Math.random() * 6;
      this.fx.spawn({
        tex: i % 3 ? 'spark' : 'glow', x, y: y + 0.1, z: -0.9, vx: (Math.random() - 0.5) * 1.8, vy: v, g: 11,
        life: 0.45 + Math.random() * 0.45, s0: 0.42, s1: 0.08, add: true, color: i % 2 ? '#ffb347' : '#fff1a8', rot: Math.PI / 2,
      });
    }
  }

  poseTrophee(o) {
    const T = faitTrophee(o.def, o.metal);
    this.salle.add(T);
    return T;
  }

  oteTrophees() {
    for (const T of this.trophees || []) T.userData.range();
    this.trophees = [];
    this.vitrineCle = null;
  }

  // La collection : un trophée en grand, qui tourne. o : { def, metal } ou null ; place : où, en pixels
  setVitrine(o, place) {
    if (this.mode !== 'vitrine') {
      if (!this.salle) {
        // Une pièce sombre, à part : le métal ressort mieux que devant le ciel
        this.salle = new THREE.Scene();
        this.salle.background = new THREE.Color('#302a34');
        this.salle.add(new THREE.HemisphereLight('#ffffff', '#504030', 2.4));
        const d = new THREE.DirectionalLight('#fff0d0', 2);
        d.position.set(-3, 5, 4);
        this.salle.add(d);
      }
      this.mode = 'vitrine';
      this.focus = null;
      this.fx.clear();
      this.setActors([]);
      this.snap = true;
    }
    this.vitrine = place;
    const cle = o ? `${o.def.id}/${o.metal}` : '';
    if (cle === this.vitrineCle && this.trophees?.length === (o ? 1 : 0)) return;
    this.oteTrophees();
    this.vitrineCle = cle;
    if (o) {
      this.trophees = [this.poseTrophee(o)];
      this.vitrineT = this.realT;
    }
  }

  // ---- Effets déclenchés par les événements du combat
  shake(v) {
    if (!REDUCED) this.shakeAmt = Math.max(this.shakeAmt, v);
  }

  // ---- Volcan
  // Champignon : le chapeau s'écrase, une gerbe de spores part vers le haut
  spring(e) {
    this.stageViews[this.stage.id].spring?.(e.i);
    this.fx.spawn({ tex: 'ring', x: e.x, y: e.y, z: 0.3, life: 0.32, s0: 0.5, s1: 2 + 2 * e.k, a0: 0.8, add: true, color: '#fff0c8' });
    for (let i = 0; i < 6 + 8 * e.k; i++) {
      const a = Math.PI * (0.15 + 0.7 * Math.random());
      const sp = 3 + Math.random() * (3 + 5 * e.k);
      this.fx.spawn({
        tex: 'glow', x: e.x + (Math.random() - 0.5) * 0.8, y: e.y, z: 0.3, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 14,
        life: 0.4 + Math.random() * 0.3, s0: 0.24, s1: 0.1, color: i % 2 ? '#ff7a66' : '#fff3dc',
      });
    }
  }

  // Lave : éclaboussure, étincelles et petit nuage de fumée
  burn(e) {
    this.fx.spawn({ tex: 'glow', x: e.x, y: e.y + 0.2, z: 0.6, life: 0.3, s0: 2.6, s1: 1, add: true, color: '#ffb84a' });
    for (let i = 0; i < 18; i++) {
      const a = Math.PI * (0.1 + 0.8 * Math.random());
      const sp = 4 + Math.random() * 9;
      this.fx.spawn({
        tex: i % 3 ? 'spark' : 'glow', x: e.x + (Math.random() - 0.5) * 0.6, y: e.y, z: 0.5, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 20,
        life: 0.45 + Math.random() * 0.4, s0: 0.45, s1: 0.08, add: true, color: i % 2 ? '#ff7a1e' : '#ffd36b',
      });
    }
    this.sizzle(e);
    this.shake(0.25);
  }

  // ---- Forêt
  // Ronces : des étoiles qui piquent et des feuilles arrachées
  prick(e) {
    this.fx.spawn({ tex: 'ring', x: e.x, y: e.y + 0.2, z: 0.6, life: 0.22, s0: 0.3, s1: 2.2, a0: 0.9, color: '#fff3d0' });
    for (let i = 0; i < 16; i++) {
      const a = Math.PI * (0.08 + 0.84 * Math.random());
      const sp = 4 + Math.random() * 7;
      this.fx.spawn({
        tex: i % 2 ? 'spark' : 'glow', x: e.x + (Math.random() - 0.5) * 0.7, y: e.y, z: 0.5, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 18,
        life: 0.35 + Math.random() * 0.35, s0: i % 2 ? 0.5 : 0.22, s1: 0.08, color: i % 2 ? '#fff0c0' : i % 4 ? '#6fae45' : '#d8506e',
      });
    }
    this.shake(0.2);
  }

  rustle(e) {
    for (let i = 0; i < 7; i++) this.fx.spawn({ tex: 'glow', x: e.x, y: e.y + 0.2, z: 0.4, vx: (Math.random() - 0.5) * 5, vy: 2 + Math.random() * 4, g: 14, life: 0.45, s0: 0.24, s1: 0.1, color: i % 2 ? '#6fae45' : '#a5d65a' });
  }

  // Champignon violet : une bouffée, puis un nuage qui suit l'empoisonné
  poison(e) {
    for (let i = 0; i < 14; i++) {
      const a = Math.random() * Math.PI * 2;
      this.fx.spawn({ tex: 'smoke', x: e.x, y: e.y + 0.2, z: 0.3, vx: Math.cos(a) * 3.4, vy: Math.sin(a) * 1.6 + 1, life: 0.9, s0: 0.6, s1: 2, a0: 0.7, drag: 2, color: i % 3 ? '#9a4fe0' : '#b7e04a' });
    }
  }

  poisonCloud(a, f, x, y, dt) {
    const k = Math.min(1, f.poisonT / 50);
    a.gas = (a.gas || 0) + dt;
    while (a.gas > 0.045) {
      a.gas -= 0.045;
      const t = Math.random() * Math.PI * 2;
      const front = Math.random() < 0.3;
      this.fx.spawn({
        tex: 'smoke', x: x + Math.cos(t) * f.w * 0.95, y: y + f.h * (0.5 + Math.sin(t) * 0.5), z: a.z + (front ? 0.6 : -0.5), vx: -Math.sin(t) * 0.9, vy: 0.5 + Math.cos(t) * 0.5,
        life: 0.85, s0: 0.7, s1: 1.6, a0: (front ? 0.45 : 0.95) * k, color: Math.random() < 0.72 ? '#9a4fe0' : '#b7e04a',
      });
      if (Math.random() < 0.3) this.fx.spawn({ tex: 'ring', x: x + (Math.random() - 0.5) * f.w * 1.6, y: y + f.h * Math.random(), z: a.z + 0.6, vy: 1.4, life: 0.5, s0: 0.12, s1: 0.3, a0: 0.9 * k, color: '#d4f56a' });
    }
  }

  // Éruption : fumée et tremblement pendant le grondement, puis pluie de gouttes de lave
  eruption(tide, f, dt) {
    const j = tide.jetAt(f);
    if (!j || dt <= 0) return;
    const warn = f < j.boom;
    const k = tide.jet(f);
    if (warn) this.shake(0.05 + 0.1 * ((f - j.warn) / (j.boom - j.warn)));
    else if (k > 0) this.shake(0.12);
    else return;
    this.boilT = (this.boilT || 0) + dt * (warn ? 30 : 60);
    while (this.boilT > 1) {
      this.boilT--;
      const x = (Math.random() - 0.5) * 3.4;
      if (warn || Math.random() < 0.2) {
        this.fx.spawn({ tex: 'smoke', x, y: warn ? 9.6 : 10 + 9 * k * Math.random(), z: -1.2, vx: (Math.random() - 0.5) * 1.6, vy: 2.5 + Math.random() * 2.5, life: 1 + Math.random() * 0.6, s0: 1.2, s1: 3.6, a0: 0.75, color: Math.random() < 0.5 ? '#3d2f33' : '#6b5350', drag: 0.8, g: -1 });
        if (warn) this.fx.spawn({ tex: 'spark', x, y: 9.8, z: -0.4, vx: (Math.random() - 0.5) * 5, vy: 5 + Math.random() * 6, g: 16, life: 0.7, s0: 0.35, s1: 0.08, add: true, color: '#ffb347' });
      } else {
        const s = Math.random() < 0.5 ? -1 : 1;
        this.fx.spawn({ tex: 'glow', x: x * 0.5, y: 10 + 8.6 * k, z: -0.5 + Math.random(), vx: s * (1 + Math.random() * 6), vy: 2 + Math.random() * 7, g: 20, life: 1 + Math.random() * 0.5, s0: 0.5 + Math.random() * 0.7, s1: 0.25, color: Math.random() < 0.6 ? '#ff6a1c' : '#ffc14d' });
      }
    }
  }

  // ---- Planète de Noé
  // Traînées : fumée et braises derrière les boules marron, poussière rouge et or derrière l'étoile
  spaceTrails(Z, dt) {
    this.trailT = (this.trailT || 0) + dt * 40;
    while (this.trailT > 1) {
      this.trailT--;
      for (const b of Z.balls) {
        this.fx.spawn({ tex: 'smoke', x: b.x - b.vx * 0.06 + (Math.random() - 0.5) * 0.6, y: b.y - b.vy * 0.06 + (Math.random() - 0.5) * 0.6, z: -0.5, vx: b.vx * 0.2, vy: b.vy * 0.2, life: 0.6, s0: 1.3, s1: 0.5, a0: 0.55, color: Math.random() < 0.5 ? '#c98a55' : '#7a5236' });
        if (Math.random() < 0.6) this.fx.spawn({ tex: 'glow', x: b.x - b.vx * 0.07 + (Math.random() - 0.5) * 0.8, y: b.y - b.vy * 0.07 + (Math.random() - 0.5) * 0.8, z: -0.3, life: 0.35, s0: 0.7, s1: 0.1, add: true, color: '#ff9a3c' });
      }
      if (!Z.star.off) this.fx.spawn({ tex: 'spark', x: Z.starX - Z.star.dx * 12 + (Math.random() - 0.5) * 1.8, y: Z.starY - Z.star.dy * 12 + (Math.random() - 0.5) * 1.2, z: -0.6, vy: -0.6, life: 0.8, s0: 0.5, s1: 0.1, add: true, color: Math.random() < 0.5 ? '#ff5a3c' : '#ffd95a' });
    }
  }

  // Une boule s'écrase : éclats marron et bleus, poussière
  impact(e) {
    this.fx.spawn({ tex: 'glow', x: e.x, y: e.y, z: 0.6, life: 0.25, s0: 3.4, s1: 1, add: true, color: '#ffc27a' });
    this.fx.spawn({ tex: 'ring', x: e.x, y: e.y, z: 0.6, life: 0.35, s0: 0.6, s1: 4.5, a0: 0.7, color: '#ffe3bd' });
    for (let i = 0; i < 20; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 3 + Math.random() * 8;
      this.fx.spawn({ tex: i % 3 ? 'glow' : 'smoke', x: e.x, y: e.y, z: 0.4, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp + 2, g: i % 3 ? 16 : 2, life: 0.5 + Math.random() * 0.35, s0: i % 3 ? 0.32 : 0.8, s1: i % 3 ? 0.12 : 1.8, a0: i % 3 ? 1 : 0.5, color: i % 2 ? '#8a5528' : this.round ? '#ff8a3a' : '#5aa4ea' });
    }
    this.shake(e.breaks ? 0.35 : 0.2);
  }

  // Un bout de planète se détache
  chunk(e) {
    for (let i = 0; i < 12; i++) this.fx.spawn({ tex: 'smoke', x: e.x + (Math.random() - 0.5) * 3.6, y: e.y - 0.3, z: -0.4, vx: (Math.random() - 0.5) * 3, vy: 1 + Math.random() * 2, life: 0.8, s0: 0.6, s1: 1.8, a0: 0.6, color: i % 2 ? '#a9ecff' : '#4b93e0' });
    this.shake(0.22);
  }

  // ---- Planète du Petit Prince
  roundTrails(W, dt) {
    this.trailT = (this.trailT || 0) + dt * 45;
    while (this.trailT > 1) {
      this.trailT--;
      for (const m of W.meteors) {
        const x = m.wx - m.vx * 0.07 + (Math.random() - 0.5) * 0.6;
        const y = m.wy - W.R - m.vy * 0.07 + (Math.random() - 0.5) * 0.6;
        this.fx.spawn({ flat: 1, tex: 'glow', x, y, z: -0.2, vx: m.vx * 0.25, vy: m.vy * 0.25, life: 0.4, s0: 1, s1: 0.15, add: true, color: Math.random() < 0.6 ? '#ff4a26' : '#ffb13c' });
        if (Math.random() < 0.4) this.fx.spawn({ flat: 1, tex: 'smoke', x, y, z: -0.5, vx: m.vx * 0.12, vy: m.vy * 0.12, life: 0.8, s0: 0.8, s1: 1.5, a0: 0.4, color: '#6e4a44' });
      }
      for (const L of W.D.lavas) if (Math.random() < 0.06) this.fx.spawn({ tex: 'smoke', x: L.x + (Math.random() - 0.5) * 0.5, y: L.h, z: -0.25, vy: 1.1, life: 1.4, s0: 0.35, s1: 1.3, a0: 0.45, color: '#b9a9a6' });
      for (const k of W.rocks) if (Math.random() < 0.3) this.fx.spawn({ tex: 'glow', x: k.x + (Math.random() - 0.5) * k.r * 2, y: 0.3, z: 0.2, vy: 2, life: 0.4, s0: 0.4, s1: 0.1, add: true, color: '#ff8a2e' });
    }
  }

  // ---- Noël
  // L'étincelle du lutin frappé file jusqu'au cadeau qui s'ouvre ; la mèche du cadeau noir crépite
  noelTrails(N, dt) {
    this.trailT = (this.trailT || 0) + dt * 60;
    while (this.trailT > 1) {
      this.trailT--;
      for (const g of N.blues) {
        if (g.mode !== 'open') continue;
        if (g.t <= FLY) {
          const u = Math.min(1, (g.t + Math.random()) / FLY);
          const S = g.from;
          const x = S.x + (g.x - S.x) * u;
          const y = S.y + (g.y + 0.4 - S.y) * u + Math.sin(u * Math.PI) * 3;
          for (let i = 0; i < 2; i++) this.fx.spawn({ tex: 'spark', x: x + (Math.random() - 0.5) * 0.5, y: y + (Math.random() - 0.5) * 0.5, z: 0.4, vx: (Math.random() - 0.5) * 2, vy: -Math.random() * 2, life: 0.6, s0: 0.8, s1: 0.1, add: true, color: ['#fff0a0', '#ff8a8a', '#9be8ff'][Math.floor(Math.random() * 3)] });
        } else if (g.t < FLY + 40 && Math.random() < 0.5) this.fx.spawn({ tex: 'spark', x: g.x + (Math.random() - 0.5) * (g.R - g.L) * 0.8, y: g.y, z: -0.9, vy: 2 + Math.random() * 4, life: 0.7, s0: 0.5, s1: 0.1, add: true, color: '#ffe78a' });
      }
      if (N.next >= 0) {
        const g = N.blacks[N.next];
        this.fx.spawn({ tex: 'spark', x: g.x + (Math.random() - 0.5) * 0.3, y: g.y + 0.75, z: -1.4, vx: (Math.random() - 0.5) * 5, vy: 2 + Math.random() * 4, g: 12, life: 0.4, s0: 0.5, s1: 0.1, add: true, color: Math.random() < 0.5 ? '#ffd24a' : '#ff6a2a' });
        if (Math.random() < 0.3) this.fx.spawn({ tex: 'smoke', x: g.x, y: g.y + 0.8, z: -1.6, vy: 1.8, life: 0.9, s0: 0.4, s1: 1.4, a0: 0.5, color: '#5d566b' });
      }
    }
  }

  // Mars : la fumée noire de la fusée, comme sur le dessin, et les petits nuages de ceux qui volent
  marsTrails(sim, dt) {
    const { rocket: R, D } = sim.mars;
    const Q = D.rocket;
    this.marsT = (this.marsT || 0) + dt * 60;
    while (this.marsT > 1) {
      this.marsT--;
      const near = R.up < 5;
      const p = R.mode === 'warn' ? 0.5 + 0.9 * (1 - R.t / 180) : R.mode === 'fly' || R.mode === 'back' ? (near ? 1.6 : 0.8) : R.mode === 'ok' ? 0.1 : 0;
      for (let k = p; k > 0; k--) {
        if (Math.random() > k) continue;
        const s = Math.random() < 0.5 ? -1 : 1;
        const hot = R.mode !== 'ok' && R.mode !== 'warn';
        const y = near ? 0.35 : R.up - 1.5;
        this.fx.spawn({ tex: 'smoke', x: Q.x + s * (near ? 1.1 : 0.2), y: y + Math.random() * 0.4, z: -1.6 + Math.random() * 1.2, vx: s * (near ? 1 + Math.random() * (hot ? 5 : 2) : 0.4), vy: near ? 0.5 + Math.random() * 1.2 : -1, life: 0.8 + Math.random() * 0.7, s0: 0.5, s1: hot ? 2.6 : 1.7, a0: 0.75, color: Math.random() < 0.7 ? '#3a333d' : '#5b525e', drag: 1.6 });
        if (hot) this.fx.spawn({ tex: 'glow', x: Q.x + (Math.random() - 0.5) * 0.8, y: R.up + 0.1, z: -1.4, vx: (Math.random() - 0.5) * 3, vy: -5 - Math.random() * 4, life: 0.35, s0: 0.9, s1: 0.2, add: true, color: Math.random() < 0.5 ? '#ff8a2a' : '#ffd36b' });
      }
      for (const f of sim.fighters) {
        if (!f.flying || !f.alive || Math.random() > 0.35 + 0.4 * f.fuel) continue;
        this.fx.spawn({ tex: 'smoke', x: f.x + (Math.random() - 0.5) * 0.5, y: f.y + 0.1, z: 0.1, vx: (Math.random() - 0.5) * 1.6 - f.vx * 0.1, vy: -1.5 - 2 * f.fuel, life: 0.5, s0: 0.22 + 0.2 * f.fuel, s1: 0.75 * (0.5 + f.fuel), a0: 0.7, color: f.fuel > 0.4 ? '#fff3e2' : '#e9b48c' });
      }
    }
  }

  // ---- Montagne : la poussière du dahu, les nuages qui s'évaporent, les crocs de la plante
  montagneTrails(M, dt) {
    const A = M.dahu;
    const N = M.neige;
    if (N.mode !== 'calme') {
      const { pts, dir } = M.D.avalanche.pentes[N.k];
      const gronde = N.mode === 'gronde';
      const [x, y] = gronde ? pts[0] : coulee(pts, N.s);
      if (gronde) this.shake(0.04 + (0.1 * N.t) / GRONDE);
      else if (y > -4) this.shake(0.16);
      this.neigeT = (this.neigeT || 0) + dt * (gronde ? 14 : 75);
      while (this.neigeT > 1) {
        this.neigeT--;
        const q = Math.random() * 1.6;
        this.fx.spawn({ tex: 'smoke', x: x + (Math.random() - 0.5) * 2.2, y: y - 0.4 + Math.random() * 1.6, z: Math.random() * 1.6 - 0.5, vx: gronde ? (Math.random() - 0.5) * 2 : dir * (2 + q * 2), vy: 0.6 + q, life: 0.6 + Math.random() * 0.5, s0: 0.6, s1: gronde ? 1.4 : 2.7, a0: 0.8, drag: 1.2, color: Math.random() < 0.8 ? '#ffffff' : '#cfe2f7' });
      }
    }
    this.montT = (this.montT || 0) + dt * 60;
    while (this.montT > 1) {
      this.montT--;
      const c = cap(M.D.dahu, A.a, A.n);
      if (!A.bond && Math.random() < 0.5) this.fx.spawn({ tex: 'smoke', x: A.x - Math.cos(c) * 0.9, y: A.y + 0.15, z: A.z + Math.sin(c) * 0.9, vx: -Math.cos(c) * 1.5, vy: 0.8 + Math.random(), life: 0.55, s0: 0.35, s1: 1.1, a0: 0.6, drag: 1.5, color: Math.random() < 0.5 ? '#e8b277' : '#f6d9b0' });
      if (Math.random() < 0.08) this.fx.spawn({ tex: 'ring', x: M.plante.x + (Math.random() - 0.5), y: M.plante.y + 0.5, z: 0.6, vy: 0.7, life: 0.7, s0: 0.08, s1: 0.28, a0: 0.8, color: '#c06bf0' });
    }
  }

  pouf(e) {
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const v = 2 + Math.random() * 2.4;
      this.fx.spawn({ tex: 'smoke', x: e.x + Math.cos(a) * e.k * 0.6, y: e.y - 0.4 + Math.sin(a) * 0.3, z: 0.3, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.6, life: 0.6 + Math.random() * 0.3, s0: 0.7 * e.k, s1: 1.5 * e.k, a0: 0.9, drag: 2.5, color: i % 4 ? '#ffffff' : '#cfe2f7' });
    }
  }

  avalanche(e) {
    this.pouf({ x: e.x, y: e.y, k: 2.2 });
    this.shake(0.6);
  }

  enneige(e) {
    for (let i = 0; i < 14; i++) this.fx.spawn({ tex: 'glow', x: e.x, y: e.y, z: 0.8, vx: e.dir * 3 + (Math.random() - 0.5) * 9, vy: 2 + Math.random() * 6, g: 14, life: 0.6, s0: 0.34, s1: 0.12, color: i % 3 ? '#ffffff' : '#cfe2f7' });
    this.shake(0.35);
  }

  corne(e) {
    this.prick(e);
    this.fx.spawn({ tex: 'ring', x: e.x, y: e.y, z: 0.9, life: 0.3, s0: 0.4, s1: 3.6, a0: 1, color: '#ffd400' });
    for (let i = 0; i < 8; i++) this.fx.spawn({ tex: 'spark', x: e.x, y: e.y, z: 0.9, vx: 2 + Math.random() * 9, vy: (Math.random() - 0.3) * 9, g: 10, life: 0.35, s0: 0.6, s1: 0.1, add: true, color: '#ffe27a' });
    this.shake(0.45);
  }

  gnac(e) {
    for (let i = 0; i < 6; i++) this.fx.spawn({ tex: 'glow', x: e.x, y: e.y, z: 0.7, vx: (Math.random() - 0.5) * 5, vy: (Math.random() - 0.2) * 4, g: 9, life: 0.4, s0: 0.22, s1: 0.08, color: i % 2 ? '#b45cf0' : '#c8f05a' });
  }

  // ---- Circuit : la gomme et les étincelles des voitures, les flammes des flaques, les bulles de la pompe
  circuitTrails(C, dt) {
    this.circT = (this.circT || 0) + dt * 60;
    while (this.circT > 1) {
      this.circT--;
      for (const A of C.autos) {
        if (!A.on) continue;
        const d = C.D.voies[A.k].dir;
        this.fx.spawn({ tex: 'smoke', x: A.x - d * 2, y: A.y + 0.25, z: Math.random() * 1.4 - 0.7, vx: -d * (1 + Math.random() * 2), vy: 0.8 + Math.random(), life: 0.6, s0: 0.35, s1: 1.4, a0: 0.55, drag: 1.5, color: '#eef1f6' });
        if (Math.random() < 0.6) this.fx.spawn({ tex: 'spark', x: A.x - d * 1.6, y: A.y + 0.1, z: 0.7, vx: -d * (3 + Math.random() * 7), vy: 1 + Math.random() * 4, g: 12, life: 0.35, s0: 0.45, s1: 0.1, add: true, color: '#ffc04a' });
      }
      for (const p of C.flaques) if (p.t < 80 && Math.random() < 0.4) this.fx.spawn({ tex: 'glow', x: p.x + (Math.random() - 0.5) * 0.9, y: 0.1, z: 0.2 + Math.random() * 0.3, vx: (Math.random() - 0.5) * 0.5, vy: 1.6 + Math.random() * 1.6, life: 0.42, s0: 0.38, s1: 0.08, add: true, color: Math.random() < 0.5 ? '#ff7a1f' : '#ffc83a' });
      const Q = C.D.pompe;
      if (C.pompe.mode === 'glou' && Math.random() < 0.5) this.fx.spawn({ tex: 'ring', x: Q.x + (Math.random() - 0.5) * 1.6, y: 2.2 + Math.random() * 0.6, z: 0.3, vy: 1.4, life: 0.5, s0: 0.12, s1: 0.4, a0: 0.9, color: '#ffb13c' });
    }
  }

  // ---- Narguer : le 67 n'est que le geste ; la danse de l'aura a sa lumière dorée et « +1000 aura »
  mot(nom, lignes) {
    if (!TEX[nom]) TEX[nom] = canvasTex(256, (g, s) => {
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.lineJoin = 'round';
      let h = lignes.length > 1 ? s * 0.36 : s * 0.86;
      const police = () => { g.font = `italic 900 ${h}px "Barlow Condensed", "Arial Narrow", Impact, sans-serif`; };
      police();
      const large = Math.max(...lignes.map((l) => g.measureText(l).width));
      if (large > s * 0.86) { h *= (s * 0.86) / large; police(); } // un nom long tient en entier
      lignes.forEach((l, i) => {
        const y = s / 2 + (i - (lignes.length - 1) / 2) * h * 0.92;
        g.strokeStyle = '#1b1430';
        g.lineWidth = Math.min(s * 0.09, h * 0.16);
        g.strokeText(l, s / 2, y);
        g.fillStyle = '#ffffff';
        g.fillText(l, s / 2, y);
      });
    });
    return nom;
  }

  nargueTrails(sim, dt) {
    for (const f of sim.fighters) {
      if (f.state !== 'nargue' || !f.nargue || f.hitlag > 0) continue;
      const pas = Math.floor(f.t / 3);
      if (pas === f.narguePas) continue;
      f.narguePas = pas;
      const a = Math.random() * Math.PI * 2;
      this.fx.spawn({ tex: 'glow', x: f.x + Math.cos(a) * 0.7, y: f.y + 0.1 + Math.random() * f.h * 0.6, z: Math.sin(a) * 0.5 - 0.2, vy: 2.2 + Math.random() * 1.6, life: 0.6, s0: 0.75, s1: 0.12, a0: 0.75, add: true, color: pas % 3 ? '#ffc93a' : '#b06bff' });
      if (pas % 11 === 0) this.fx.spawn({ tex: 'ring', x: f.x, y: f.y + f.h * 0.5, z: -0.3, life: 0.6, s0: 1, s1: 4, a0: 0.7, add: true, color: '#ffd76a' });
    }
  }

  // La foule : elle bondit plus ou moins longtemps, selon ce qui vient de se passer
  foule(duree) { this.stageViews[this.stage.id].cheer?.(duree); }

  nargue(e) {
    const f = this.sim.fighters[e.f];
    f.narguePas = -1;
    if (e.k) this.fx.spawn({ tex: this.mot('aura', ['+1000', 'AURA']), x: f.x, y: f.y + f.h + 0.8, z: 0.9, vy: 0.7, life: 1.5, s0: 1.7, s1: 2.1, color: '#ffd23a' });
  }

  // ---- Pont des étoiles : le nuage qui s'effiloche, la poussière de lumière qui monte dans les téléporteurs
  nuitTrails(G, dt) {
    this.nuitT = (this.nuitT || 0) + dt * 60;
    while (this.nuitT > 1) {
      this.nuitT--;
      for (const c of G.nuages) {
        if (c.mode !== 'fond' || Math.random() > 0.55) continue;
        const u = Math.random() * 2 - 1;
        this.fx.spawn({ tex: 'smoke', x: c.x + u * c.hw, y: c.y0 - 0.4 - Math.random() * 0.4, z: 0.7, vx: u * 0.9, vy: -0.5 - Math.random(), life: 0.7, s0: 0.35, s1: 0.95, a0: 0.55, drag: 1.5, color: '#c4eee4' });
      }
      for (const p of G.portes) if (Math.random() < 0.12) this.fx.spawn({ tex: 'glow', x: p.x + (Math.random() * 2 - 1) * p.hw * 0.8, y: p.y + 0.1, z: Math.random() - 0.5, vy: 1.6 + Math.random() * 1.4, life: 1.1, s0: 0.2, s1: 0.05, a0: 0.9, add: true, color: Math.random() < 0.7 ? '#6affcf' : '#ffd76a' });
    }
  }

  dissout(e) {
    this.fx.spawn({ tex: 'ring', x: e.x, y: e.y, z: 0.8, life: 0.4, s0: 0.6, s1: 2.6 * e.k, a0: 0.6, color: '#d6fff2' });
  }

  evapore(e) {
    this.pouf({ x: e.x, y: e.y, k: e.k * 0.8 });
  }

  renait(e) {
    for (let i = 0; i < 9; i++) this.fx.spawn({ tex: 'glow', x: e.x + (Math.random() * 2 - 1) * e.k, y: e.y - Math.random() * 0.8, z: 0.8, vy: 0.8 + Math.random(), life: 0.7, s0: 0.22, s1: 0.05, add: true, color: '#c9fff0' });
  }

  // On part (porte) ou l'on arrive (sortie) : une colonne de lumière et des étincelles
  porte(e) {
    this.fx.spawn({ tex: 'ring', x: e.x, y: e.y + 0.9, z: 0.8, life: 0.35, s0: 3, s1: 0.4, a0: 0.9, add: true, color: '#6affcf' });
    for (let i = 0; i < 18; i++) this.fx.spawn({ tex: 'glow', x: e.x + (Math.random() - 0.5) * 1.5, y: e.y + Math.random() * 1.2, z: 0.7, vy: 3 + Math.random() * 7, life: 0.5, s0: 0.36, s1: 0.06, add: true, color: i % 3 ? '#6affcf' : '#ffe27a' });
  }

  sortie(e) {
    this.porte(e);
    this.fx.spawn({ tex: 'ring', x: e.x, y: e.y + 0.9, z: 0.8, life: 0.45, s0: 0.4, s1: 4, a0: 0.9, add: true, color: '#d6fff2' });
  }

  scintille(e) {
    this.stageViews.nuit.scintille(e.i);
    this.fx.spawn({ tex: 'ring', x: e.x, y: e.y, z: 0.7, life: 0.6, s0: 0.8, s1: 4.6, a0: 0.7, add: true, color: '#ffe27a' });
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2;
      const v = 2.5 + Math.random() * 5;
      this.fx.spawn({ tex: i % 3 ? 'glow' : 'spark', x: e.x + Math.cos(a) * 0.6, y: e.y + Math.sin(a) * 0.6, z: 0.8, vx: Math.cos(a) * v, vy: Math.sin(a) * v + 1.5, g: 5, life: 0.7 + Math.random() * 0.5, s0: 0.42, s1: 0.06, add: true, color: i % 2 ? '#ffd23a' : '#fff6c8' });
    }
  }

  // ---- Piscine : les petites bulles de ceux qui nagent, l'acide qui fume autour de ceux qu'il emporte
  piscineTrails(sim, dt) {
    this.pisT = (this.pisT || 0) + dt * 60;
    while (this.pisT > 1) {
      this.pisT--;
      for (const f of sim.fighters) {
        if (!f.alive) continue;
        if (f.dansEau && Math.random() < 0.1 + 0.02 * Math.hypot(f.vx, f.vy) && f.y + f.h * 0.8 < 0) this.fx.spawn({ tex: 'ring', x: f.x + (Math.random() - 0.5) * 0.5, y: f.y + f.h * 0.8, z: 0.5, vy: 1.6, vx: (Math.random() - 0.5) * 0.5, life: Math.min(1, (-f.y - f.h * 0.8) / 1.6 + 0.1), s0: 0.12, s1: 0.26, a0: 0.85, color: '#e6fbff' });
        if (f.state === 'bulle' && sim.piscine.files[f.bulle.k].dmg && Math.random() < 0.3) this.fx.spawn({ tex: 'glow', x: f.x + (Math.random() - 0.5), y: f.y + f.h * Math.random(), z: 0.8, vy: 1.4, life: 0.45, s0: 0.22, s1: 0.06, color: '#c9ff4a' });
      }
    }
  }

  // On entre dans une bulle (bulle), l'acide pique (acide), elle éclate au bout (ploc) ; k : 1 pour la file verte
  embulle(e) {
    this.fx.spawn({ tex: 'ring', x: e.x, y: e.y, z: 0.8, life: 0.3, s0: 0.6, s1: 2.6, a0: 0.9, color: e.k ? '#a6f03a' : '#bff0ff' });
  }

  acide(e) {
    for (let i = 0; i < 6; i++) this.fx.spawn({ tex: 'glow', x: e.x, y: e.y, z: 0.8, vx: (Math.random() - 0.5) * 6, vy: (Math.random() - 0.2) * 6, g: 9, life: 0.4, s0: 0.24, s1: 0.08, color: i % 2 ? '#7be01e' : '#e2ff7a' });
  }

  ploc(e) {
    this.embulle(e);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      this.fx.spawn({ tex: 'glow', x: e.x + Math.cos(a) * 0.7, y: e.y + Math.sin(a) * 0.7, z: 0.6, vx: Math.cos(a) * 4, vy: Math.sin(a) * 4, g: 8, life: 0.35, s0: 0.2, s1: 0.06, color: e.k ? '#a6f03a' : '#dff7ff' });
    }
  }

  noyade(e) {
    for (let i = 0; i < 16; i++) this.fx.spawn({ tex: 'ring', x: e.x + (Math.random() - 0.5) * 1.4, y: e.y + Math.random(), z: 0.6, vy: 1.5 + Math.random() * 2, life: 0.9, s0: 0.15, s1: 0.5, a0: 0.9, color: '#e6fbff' });
  }

  f1choc(e) {
    this.fx.spawn({ tex: 'ring', x: e.x, y: e.y, z: 0.9, life: 0.3, s0: 0.5, s1: 4.4, a0: 1, color: '#ffffff' });
    for (let i = 0; i < 12; i++) this.fx.spawn({ tex: 'spark', x: e.x, y: e.y, z: 0.9, vx: e.dir * Math.random() * 11, vy: (Math.random() - 0.2) * 11, g: 12, life: 0.4, s0: 0.7, s1: 0.1, add: true, color: i % 2 ? '#ffe27a' : '#ff8a3a' });
    this.shake(0.5);
  }

  f1passe(e) {
    this.stageViews.circuit.f1passe(e);
    this.shake(0.12);
  }

  // ---- Jungle : étincelles de la clôture, bulles du sable, éclairs autour de l'électrocuté
  jungleTrails(sim, dt) {
    const { fence: E, sand: Q } = sim.jungle.D;
    this.jungT = (this.jungT || 0) + dt * 60;
    while (this.jungT > 1) {
      this.jungT--;
      if (Math.random() < 0.25) this.fx.spawn({ tex: 'spark', x: E.L + Math.random() * (E.R - E.L), y: 0.2 + Math.random() * 0.7, z: 1, vx: (Math.random() - 0.5) * 3, vy: 1 + Math.random() * 3, g: 12, life: 0.25, s0: 0.45, s1: 0.1, add: true, color: Math.random() < 0.5 ? '#fff27a' : '#bfe6ff' });
      if (Math.random() < 0.05) this.fx.spawn({ tex: 'ring', x: Q.L + 0.6 + Math.random() * (Q.R - Q.L - 1.2), y: 0.05, z: 0.6, vy: 0.3, life: 0.5, s0: 0.1, s1: 0.45, a0: 0.7, color: '#fbe0a0' });
      for (const f of sim.fighters) {
        if (!f.alive) continue;
        if (f.zapT > 0) for (let i = 0; i < 2; i++) this.fx.spawn({ tex: 'spark', x: f.x + (Math.random() - 0.5) * f.w * 1.6, y: f.y + Math.random() * f.h, z: 0.7, life: 0.12, s0: 1.1, s1: 0.2, add: true, vr: 12, color: Math.random() < 0.5 ? '#fff27a' : '#9fdcff' });
        if (f.sink > 0.15 && f.grounded && Math.random() < 0.1 + f.sink * 0.3) this.fx.spawn({ tex: 'glow', x: f.x + (Math.random() - 0.5) * f.w * 1.5, y: 0.05, z: 0.6, vx: (Math.random() - 0.5) * 2, vy: 1.5 + Math.random() * 1.5, g: 10, life: 0.4, s0: 0.26, s1: 0.14, color: '#c9943f' });
      }
    }
  }

  // ---- Plage : le ciel passe doucement d'une scène à l'autre pendant le voyage
  plageSky(G, alpha) {
    const k = G.mode === 'vol' ? clamp((G.t + alpha) / VOYAGE, 0, 1) : 0;
    const old = G.mode === 'vol' && G.t >= VOYAGE / 2 ? (G.n + 2) % 3 : G.n;
    const ciel = old + k;
    if (ciel === this.ciel) return;
    this.ciel = ciel;
    const N = ['plage', 'plage1', 'plage2'];
    // Un réglage qu'un des deux ciels n'a pas prend sa valeur par défaut : sinon le mélange plante et l'image se fige
    const plein = (p) => ({ cirrus: [p.cloudHi, 0.55], ...p, image: { halo: 0.16, expo: 1, satur: 1.1, contraste: 1.06, ...p.image } });
    const A = PALETTES[N[old]];
    const B = PALETTES[N[(old + 1) % 3]];
    const mix = (a, b) => (typeof a === 'number' ? a + (b - a) * k
      : Array.isArray(a) ? a.map((v, i) => mix(v, b[i]))
      : typeof a === 'object' ? Object.fromEntries(Object.keys(a).map((c) => [c, mix(a[c], b[c])]))
      : new THREE.Color(a).lerp(new THREE.Color(b), k));
    // Les reflets ne se mélangent pas (les refaire à chaque image coûterait trop cher) : on change à mi-voyage
    this.applyPalette(k ? { ...mix(plein(A), plein(B)), fond: k < 0.5 ? A : B } : A);
  }

  // Éclaboussures autour de ceux qui sont dans l'eau, bulles du poisson, embruns de la plateforme, étincelles du feu
  plageTrails(sim, dt) {
    const G = sim.plage;
    const F = G.fish;
    const drop = (x, y, k, up = 3) => this.fx.spawn({ tex: 'glow', x, y, z: 0.5 + Math.random() * 0.4, vx: (Math.random() - 0.5) * 3 * k, vy: up * (0.5 + Math.random() * 0.6), g: 13, life: 0.5, s0: 0.24, s1: 0.1, color: Math.random() < 0.5 ? '#ffffff' : '#bff1f5' });
    this.plaT = (this.plaT || 0) + dt * 60;
    while (this.plaT > 1) {
      this.plaT--;
      if (F.mode === 'bulles' && Math.random() < 0.6) this.fx.spawn({ tex: 'ring', x: F.x0 + (Math.random() - 0.5) * 2, y: 0.02, z: 0.7 * Math.random(), vy: 0.6 + Math.random(), life: 0.45, s0: 0.12, s1: 0.5, a0: 0.9, color: '#ffffff' });
      if (F.mode === 'saut' && F.t < 60 && Math.random() < 0.7) drop(F.x - F.dir * 1.6, F.y - 0.3, 1, 0.5);
      if (G.raft.on && (G.mode === 'vol' || G.raft.y > G.raft.py + 0.001)) for (let i = 0; i < 2; i++) this.fx.spawn({ tex: 'glow', x: G.raft.x + (Math.random() - 0.5) * 5, y: G.raft.y - 0.7, z: 0.3, vx: (Math.random() - 0.5) * 2, vy: -4 - Math.random() * 3, life: 0.5, s0: 0.5, s1: 0.15, a0: 0.8, color: Math.random() < 0.5 ? '#ffffff' : '#9fe8ee' });
      if (G.mode === 'jeu' && G.scene.fire && Math.random() < 0.25) this.fx.spawn({ tex: 'glow', x: G.scene.fire.x + (Math.random() - 0.5) * 0.5, y: 0.9, z: 0, vx: (Math.random() - 0.5) * 0.8, vy: 1.6 + Math.random() * 1.5, life: 0.8, s0: 0.13, s1: 0.04, add: true, color: '#ffb04a' });
      for (const f of sim.fighters) {
        if (!f.alive || !f.sandy || !f.grounded) continue;
        if (Math.random() < 0.08 + f.sink * 0.3 + (Math.abs(f.vx) > 2 ? 0.3 : 0)) drop(f.x + (Math.random() - 0.5) * f.w * 1.4, 0, 1, 2.6);
        if (Math.random() < 0.06) this.fx.spawn({ tex: 'ring', x: f.x, y: 0.02, z: 0.8, life: 0.6, s0: 0.5, s1: 1.5, a0: 0.5, color: '#ffffff' });
      }
    }
  }

  splash(e) {
    const k = e.k || 0.5;
    for (let i = 0; i < 8 + k * 26; i++) this.fx.spawn({ tex: 'glow', x: e.x + (Math.random() - 0.5) * (0.8 + k * 1.6), y: (e.y || 0) + 0.05, z: 0.5 * Math.random() + 0.3, vx: (Math.random() - 0.5) * (3 + 6 * k), vy: 2 + Math.random() * (3 + 7 * k), g: 15, life: 0.45 + 0.35 * k, s0: 0.24 + 0.2 * k, s1: 0.1, color: i % 3 ? '#ffffff' : '#9fe8ee' });
    this.fx.spawn({ tex: 'ring', x: e.x, y: (e.y || 0) + 0.05, z: 0.6, life: 0.5, s0: 0.4, s1: 1.8 + 3 * k, a0: 0.8, color: '#ffffff' });
    if (k > 0.8) this.shake(0.3);
  }

  croc(e) {
    this.fx.spawn({ tex: 'ring', x: e.x, y: e.y, z: 0.9, life: 0.3, s0: 0.4, s1: 3, a0: 0.9, color: '#ffffff' });
    this.shake(0.45);
  }

  raftgo(e) {
    this.splash({ x: e.x, y: e.y - 0.4, k: 1 });
    this.shake(0.5);
  }

  zap(e) {
    this.fx.spawn({ tex: 'glow', x: e.x, y: e.y + 0.4, z: 0.6, life: 0.3, s0: 4, s1: 1, add: true, color: '#fff58a' });
    this.fx.spawn({ tex: 'ring', x: e.x, y: e.y + 0.5, z: 0.6, life: 0.3, s0: 0.4, s1: 3.4, a0: 0.9, add: true, color: '#bfe6ff' });
    this.shake(0.3);
  }

  vine(e) {
    for (let i = 0; i < 5; i++) this.fx.spawn({ tex: 'glow', x: e.x, y: e.y, z: 0.4, vx: (Math.random() - 0.5) * 4, vy: 1 + Math.random() * 2, g: 9, life: 0.5, s0: 0.22, s1: 0.1, color: i % 2 ? '#7cc23e' : '#c6e86a' });
  }

  sandPuff(e, n = 6) {
    if (this.stage.plage) return this.splash({ ...e, k: 0.2 });
    for (let i = 0; i < n; i++) this.fx.spawn({ tex: 'glow', x: e.x + (Math.random() - 0.5) * 0.9, y: e.y + 0.05, z: 0.5, vx: (Math.random() - 0.5) * 5, vy: 2 + Math.random() * 3, g: 14, life: 0.45, s0: 0.3, s1: 0.12, color: i % 2 ? '#d9a34a' : '#f1cd84' });
  }

  swallow(e) {
    if (this.stage.plage) return this.splash({ ...e, k: 1 });
    this.sandPuff(e, 20);
    this.fx.spawn({ tex: 'ring', x: e.x, y: 0.1, z: 0.6, life: 0.5, s0: 2.6, s1: 0.2, a0: 0.9, color: '#8f6429' });
  }

  crack(e) {
    if (e.soft) return this.sandPuff(e, 8);
    for (let i = 0; i < 10; i++) {
      const a = Math.PI * (0.1 + 0.8 * Math.random());
      const sp = 2 + Math.random() * 5;
      this.fx.spawn({ tex: 'glow', x: e.x, y: e.y + 0.15, z: 0.5, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 18, life: 0.45, s0: 0.24, s1: 0.12, color: i % 3 ? '#6b4324' : '#fffaf0' });
    }
  }

  mstab(e) {
    for (const s of [-1, 1]) for (const y of [1.9, 2.4]) this.fx.spawn({ tex: 'spark', x: e.x + s * 2.2, y, z: 0.4, vx: s * 5, life: 0.2, s0: 0.7, s1: 0.1, add: true, color: '#d9b8ff' });
  }

  rgo(e) {
    this.fx.spawn({ tex: 'glow', x: e.x, y: 0.5, z: -0.8, life: 0.5, s0: 6, s1: 2, add: true, color: '#ffb84a' });
    this.fx.spawn({ tex: 'ring', x: e.x, y: 0.3, z: 0, life: 0.5, s0: 0.8, s1: 6, a0: 0.7, add: true, color: '#ffd9a0' });
    this.stageViews[this.stage.id].cheer?.();
    this.shake(0.45);
  }

  ride(e) {
    this.fx.spawn({ tex: 'ring', x: e.x, y: e.y, z: 0.6, life: 0.3, s0: 0.3, s1: 2, a0: 0.9, add: true, color: '#fff0a0' });
  }

  // Lutins farceurs : ils sortent en riant, chipent un objet, lancent une boule de neige, ou prennent une baffe
  hihi(e) {
    this.dust(e.x, e.y - 0.5, 0.2, 5);
  }

  chipe(e) {
    this.burst(e.x, e.y, '#ffd98a', 8);
  }

  aie(e) {
    this.burst(e.x, e.y, '#ffffff', 10);
    this.shake(0.15);
    this.stageViews[this.stage.id].cheer?.();
  }

  flocon(e) {
    for (let i = 0; i < 6; i++) this.fx.spawn({ tex: 'glow', x: e.x, y: e.y, z: 0.6, vx: (Math.random() - 0.5) * 5, vy: 1 + Math.random() * 3, g: 12, life: 0.4, s0: 0.24, s1: 0.08, color: '#ffffff' });
  }

  gift(e) {
    this.fx.spawn({ tex: 'glow', x: e.x, y: e.y + 0.4, z: 0.4, life: 0.35, s0: 5, s1: 1.5, add: true, color: '#fff0a0' });
    for (let i = 0; i < 26; i++) {
      const a = Math.PI * (0.15 + 0.7 * Math.random());
      const v = 5 + Math.random() * 7;
      this.fx.spawn({ tex: 'glow', x: e.x + (Math.random() - 0.5) * e.w * 0.6, y: e.y, z: 0.3, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 14, life: 0.9 + Math.random() * 0.4, s0: 0.3, s1: 0.14, drag: 0.8, color: ['#ff5a5a', '#ffd84a', '#5fe08a', '#5ab8ff', '#ffffff'][i % 5] });
    }
  }

  // Le cadeau noir saute : la grosse explosion, plus des lambeaux de papier et de ruban
  nboom(e) {
    this.boom(e);
    this.fx.spawn({ tex: 'ring', x: e.x, y: e.y, z: 0.7, life: 0.45, s0: 1, s1: e.r * 2.3, a0: 0.9, add: true, color: '#ffb36a' });
    for (let i = 0; i < 30; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = 5 + Math.random() * 9;
      this.fx.spawn({ tex: 'glow', x: e.x, y: e.y, z: 0.4, vx: Math.cos(a) * v, vy: Math.sin(a) * v + 3, g: 11, life: 0.8 + Math.random() * 0.5, s0: 0.42, s1: 0.16, drag: 1, color: ['#2c2833', '#6d5f82', '#ff7a3a'][i % 3] });
    }
    this.shake(0.5);
  }

  nback(e) {
    this.dust(e.x, e.y, -0.6, 8);
  }

  sprout(e) {
    this.dust(e.x, e.y, -0.6, 7);
  }

  // Le baobab éclate : flammes, feuilles et bouts d'écorce
  bboom(e) {
    this.boom(e);
    for (let i = 0; i < 26; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 4 + Math.random() * 8;
      this.fx.spawn({ tex: 'glow', x: e.x, y: e.y, z: 0.4, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp + 2, g: 9, life: 0.7 + Math.random() * 0.5, s0: 0.4, s1: 0.16, drag: 1, color: i % 3 ? (i % 2 ? '#69b84a' : '#8bd05c') : '#8a5d3d' });
    }
  }

  alien(e) {
    this.fx.spawn({ tex: 'ring', x: e.x, y: e.y + 0.6, z: 0.6, life: 0.5, s0: 0.4, s1: 4, a0: 0.9, add: true, color: '#c08aff' });
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      this.fx.spawn({ tex: 'spark', x: e.x, y: e.y + 0.6, z: 0.6, vx: Math.cos(a) * 6, vy: Math.sin(a) * 6, life: 0.5, s0: 0.5, s1: 0.1, add: true, color: i % 2 ? '#9b4dff' : '#c8ff5a' });
    }
    this.shake(0.2);
  }

  free(e) {
    this.fx.spawn({ tex: 'ring', x: e.x, y: e.y + 0.7, z: 0.6, life: 0.4, s0: 0.5, s1: 3, a0: 0.8, color: '#e0c4ff' });
  }

  starfall(e) {
    this.fx.spawn({ tex: 'glow', x: e.x, y: e.y, z: 0.5, life: 0.5, s0: 5, s1: 1.5, add: true, color: '#ffd95a' });
  }

  geyser(e) {
    this.fx.spawn({ tex: 'glow', x: e.x, y: e.y + 0.5, z: 0.4, life: 0.45, s0: 7, s1: 2, add: true, color: '#ffa53a' });
    this.fx.spawn({ tex: 'ring', x: e.x, y: e.y + 0.4, z: 0.5, life: 0.5, s0: 1, s1: 9, a0: 0.8, add: true, color: '#ffd08a' });
    this.stageViews[this.stage.id].cheer?.();
    this.shake(0.5);
  }

  sizzle(e) {
    for (let i = 0; i < 6; i++) {
      this.fx.spawn({
        tex: 'smoke', x: e.x + (Math.random() - 0.5) * 0.7, y: e.y + 0.2, z: 0.4, vx: (Math.random() - 0.5) * 1.4, vy: 1.5 + Math.random() * 1.6,
        life: 0.7 + Math.random() * 0.4, s0: 0.4, s1: 1.5, a0: 0.6, color: i % 2 ? '#8a7f7a' : '#d9cfc7', drag: 1.2, g: -1,
      });
    }
  }

  // Les fesses fument et font des flammèches tant que ça brûle
  hotSeat(a, f, x, y, dt) {
    const k = Math.min(1, f.burnT / 40);
    a.trail += dt;
    if (f.prick) {
      // Piqué : des petites étoiles au lieu des flammes
      while (a.trail > 0.07) {
        a.trail -= 0.07;
        this.fx.spawn({ tex: 'spark', x: x - f.facing * f.w * 0.35 + (Math.random() - 0.5) * 0.3, y: y + f.h * 0.3, z: a.z + 0.45, vx: -f.facing * (1 + Math.random() * 2), vy: Math.random() * 2 - 1, life: 0.28, s0: 0.55 * k, s1: 0.1, color: Math.random() < 0.5 ? '#fff3c8' : '#ff8f8f' });
      }
      return;
    }
    while (a.trail > 0.03) {
      a.trail -= 0.03;
      const bx = x - f.facing * f.w * 0.28;
      const by = y + f.h * 0.3;
      this.fx.spawn({ tex: 'glow', x: bx + (Math.random() - 0.5) * 0.2, y: by, z: a.z + 0.45, vx: -f.facing * 1.2, vy: -1 - Math.random(), life: 0.24, s0: 0.62 * k, s1: 0.12, add: true, color: Math.random() < 0.5 ? '#ff6a1e' : '#ffc04a' });
      if (Math.random() < 0.55) this.fx.spawn({ tex: 'smoke', x: bx, y: by, z: a.z + 0.2, vx: -f.facing * 0.6, vy: -0.4, life: 0.7, s0: 0.3, s1: 1, a0: 0.55 * k, color: '#6f6662', g: -3 });
    }
  }

  hit(e) {
    const z = 0.7;
    const big = clamp(e.dmg / 13, 0.3, 1.7);
    const col = e.charged ? '#d4f1ff' : '#ffd66a';
    this.fx.spawn({ tex: 'glow', x: e.x, y: e.y, z, life: 0.14, s0: 1.2 * big + 0.7, s1: 0.4, add: true });
    this.fx.spawn({ tex: 'ring', x: e.x, y: e.y, z, life: 0.24, s0: 0.3, s1: 2.4 * big + 0.8, a0: 0.9, add: true, color: col });
    const n = 5 + Math.round(e.dmg * 0.7);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 5 + Math.random() * 9 * big;
      this.fx.spawn({
        tex: 'spark', x: e.x, y: e.y, z, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, vz: (Math.random() - 0.5) * 3,
        life: 0.18 + Math.random() * 0.2, s0: 0.4 + 0.25 * big, s1: 0.05, add: true, color: col, drag: 4, rot: a,
      });
    }
    if (e.kb > 95) this.shake(Math.min(0.55, (e.kb - 80) / 170));
    // Coup de circuit : un grand éclair doré
    if (e.homerun) {
      this.fx.spawn({ tex: 'ring', x: e.x, y: e.y, z, life: 0.5, s0: 0.5, s1: 7, a0: 1, add: true, color: '#ffe27a' });
      this.fx.spawn({ tex: 'glow', x: e.x, y: e.y, z, life: 0.3, s0: 3.5, s1: 1, add: true, color: '#fff6d0' });
      this.shake(0.8);
    }
  }

  block(e) {
    const c = e.perfect ? '#fff6c8' : '#dff1ff';
    this.fx.spawn({ tex: 'ring', x: e.x, y: e.y, z: 0.7, life: e.perfect ? 0.4 : 0.22, s0: 0.3, s1: e.perfect ? 3.6 : 1.6, a0: 0.9, add: true, color: c });
    if (e.perfect) this.burst(e.x, e.y, c, 10);
  }

  ko(e, color) {
    this.stageViews[this.stage.id].cheer?.();
    const B = this.stage.blast;
    const C = this.stage.cam;
    const bx = clamp(e.x, B.L + 0.6, B.R - 0.6);
    const by = clamp(e.y, B.B + 0.6, B.T - 0.6);
    const dir = new THREE.Vector3(-(bx - C.cx) * 0.6, C.cy + 1.5 - by, 0).normalize();
    let b = this.beams.find((o) => !o.mesh.visible);
    if (!b) {
      const geo = new THREE.CylinderGeometry(1, 0.1, 1, 28, 1, true);
      geo.translate(0, 0.5, 0);
      const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
        transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false,
      }));
      mesh.renderOrder = 6;
      this.scene.add(mesh);
      b = { mesh, age: 0 };
      this.beams.push(b);
    }
    b.mesh.visible = true;
    b.mesh.material.color.set(color);
    b.mesh.position.set(bx, by, 0);
    if (this.round) {
      // Sorti vers l'espace : le faisceau pointe vers le centre de la planète
      const [X, Y, a] = polar(this.round, e.x, by);
      b.mesh.position.set(X, Y, 0);
      dir.set(-Math.sin(a), -Math.cos(a), 0);
    }
    b.mesh.quaternion.setFromUnitVectors(UP, dir);
    b.age = 0;
    for (let i = 0; i < 34; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 6 + Math.random() * 16;
      this.fx.spawn({
        tex: i % 3 ? 'spark' : 'glow', x: bx, y: by, z: 0.5, vx: Math.cos(a) * sp + (this.round ? 0 : dir.x * 8), vy: Math.sin(a) * sp + (this.round ? -8 : dir.y * 8),
        life: 0.4 + Math.random() * 0.5, s0: 0.9, s1: 0.1, add: true, color: i % 2 ? color : '#ffffff', drag: 2,
      });
    }
    this.shake(0.9);
  }

  dust(x, y, z, n = 5, hard = false) {
    for (let i = 0; i < n; i++) {
      const s = i % 2 ? 1 : -1;
      this.fx.spawn({
        tex: 'smoke', x: x + s * 0.2, y: y + 0.12, z: z + 0.3, vx: s * (1.2 + Math.random() * (hard ? 4 : 2.2)),
        vy: 0.4 + Math.random() * 1.2, life: 0.45 + Math.random() * 0.25, s0: 0.35, s1: hard ? 1.6 : 1.05,
        a0: 0.75, color: '#f3e8d6', drag: 3,
      });
    }
  }

  burst(x, y, color, n = 10) {
    this.fx.spawn({ tex: 'ring', x, y, z: 0.4, life: 0.35, s0: 0.4, s1: 2.6, a0: 0.9, add: true, color });
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      this.fx.spawn({ tex: 'spark', x, y, z: 0.4, vx: Math.cos(a) * 4, vy: Math.sin(a) * 4, life: 0.35, s0: 0.35, s1: 0.05, add: true, color, drag: 3 });
    }
  }

  glint(x, y, color = '#ffffff') {
    this.fx.spawn({ tex: 'spark', x, y, z: 0.6, life: 0.22, s0: 0.2, s1: 0.75, add: true, color, vr: 4 });
  }

  // ---- Pouvoirs des boss
  tir(e, f) {
    const c = COULEUR[f.c.pouvoir];
    this.fx.spawn({ tex: 'glow', x: e.x, y: e.y, z: 0.6, life: 0.25, s0: 3.4, s1: 0.8, add: true, color: c });
    this.burst(e.x, e.y, c, 10);
    if (e.k === 'canons' || e.k === 'onde') this.shake(0.35);
  }

  renvoi(e) {
    this.fx.spawn({ tex: 'ring', x: e.x, y: e.y, z: 0.7, life: 0.4, s0: 0.4, s1: 4, a0: 1, add: true, color: '#9be0ff' });
    this.burst(e.x, e.y, '#ffffff', 12);
    this.shake(0.25);
  }

  casse(e) {
    this.fx.spawn({ tex: 'ring', x: e.x, y: e.y, z: 0.7, life: 0.45, s0: 3.6, s1: 0.4, a0: 1, add: true, color: '#fff3b0' });
    this.burst(e.x, e.y, '#ffe27a', 16);
    this.shake(0.4);
  }

  rage(e, f) {
    const c = COULEUR[f.c.pouvoir];
    for (let i = 0; i < 3; i++) this.fx.spawn({ tex: 'ring', x: e.x, y: e.y, z: 0.5, life: 0.5 + i * 0.18, s0: 0.6, s1: 9 + i * 3, a0: 0.6, add: true, color: i === 1 ? '#ffffff' : c });
    this.fx.spawn({ tex: 'glow', x: e.x, y: e.y, z: 0.4, life: 0.6, s0: 2, s1: 9, a0: 0.55, add: true, color: c });
    this.shake(1);
  }

  eclat(e) {
    if (e.k === 'cadeau' || e.k === 'boulet') this.boom(e);
    else this.burst(e.x, e.y, e.k === 'feu' ? '#ff9a3a' : '#7dffb4', 14);
  }

  // ---- Objets
  // Étoiles qui tournent au-dessus de la tête d'un perso étourdi
  stars(a, on, time) {
    const R = a.R;
    if (!on) {
      if (R.stars) R.stars.visible = false;
      return;
    }
    if (!R.stars) {
      R.stars = new THREE.Group();
      for (let i = 0; i < 3; i++) {
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.star, color: '#ffe066', transparent: true, depthWrite: false, fog: false }));
        s.scale.setScalar(0.24);
        R.stars.add(s);
      }
      R.head.add(R.stars);
    }
    R.stars.visible = true;
    R.stars.position.set(0, R.headR * R.headS[1] + 0.2, 0);
    R.stars.children.forEach((s, i) => {
      const t = time * 4.5 + (i * Math.PI * 2) / 3;
      s.position.set(Math.cos(t) * 0.34, Math.sin(t * 2) * 0.04, Math.sin(t) * 0.34);
      s.material.rotation = t;
    });
  }

  // Le souffle qui reste : cinq bulles au-dessus de la tête, qui partent une à une ; les dernières clignotent en rouge.
  // La tête dehors, il respire : elles regonflent l'une après l'autre
  souffle(a, f, time) {
    const on = f.alive && f.souffle < 1 && (f.dansEau || f.state !== 'respawn');
    if (!on) { if (a.souffle) a.souffle.visible = false; return; }
    if (!a.souffle) {
      a.souffle = new THREE.Group();
      for (let i = 0; i < 5; i++) {
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.ring, transparent: true, depthWrite: false, depthTest: false, fog: false }));
        const c = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.glow, transparent: true, depthWrite: false, depthTest: false, fog: false }));
        s.renderOrder = c.renderOrder = 9;
        a.souffle.add(s, c);
      }
      this.scene.add(a.souffle);
    }
    const g = a.souffle;
    g.visible = true;
    const p = a.R.root.position;
    g.position.set(p.x, p.y + f.h + 0.42, p.z + 0.6);
    const n = Math.ceil(f.souffle * 5);
    const peu = n <= 2 && !f.tete;
    const gonfle = f.tete ? 0.3 + 0.7 * (f.souffle * 5 - n + 1) : 1;
    for (let i = 0; i < 5; i++) {
      const [s, c] = [g.children[i * 2], g.children[i * 2 + 1]];
      s.visible = c.visible = i < n;
      const x = (i - 2) * 0.4;
      const k = i === n - 1 ? (0.46 + 0.05 * Math.sin(time * 9)) * gonfle : 0.46;
      s.position.set(x, 0, 0);
      c.position.set(x, 0, -0.01);
      s.scale.setScalar(k);
      c.scale.setScalar(k * 1.5);
      const rouge = peu && Math.floor(time * 5) % 2;
      s.material.color.set(rouge ? '#ff4a3a' : '#ffffff');
      c.material.color.set(rouge ? '#ff2a1a' : '#1f8ff0');
    }
  }

  // Crème plein la figure (tarte) : quelques paquets blancs sur le visage, qui fondent à la fin
  cream(a, left) {
    const R = a.R;
    if (left <= 0) {
      if (R.cream) R.cream.visible = false;
      return;
    }
    if (!R.cream) {
      const g = new THREE.Group();
      const m = new THREE.MeshStandardMaterial({ color: '#fffaf0', roughness: 0.42 });
      const geo = new THREE.SphereGeometry(1, 14, 10);
      const [sx, sy, sz] = R.headS;
      const r = R.headR;
      for (const [x, y, s] of [[0, 0.05, 0.5], [-0.38, 0.22, 0.3], [0.4, 0.15, 0.3], [0.15, -0.3, 0.28], [-0.22, -0.18, 0.26], [0.28, 0.45, 0.22], [-0.05, 0.42, 0.24]]) {
        const z = Math.sqrt(Math.max(0.05, 1 - x * x - y * y));
        const mesh = new THREE.Mesh(geo, m);
        mesh.position.set(x * r * sx, y * r * sy, z * r * sz * 0.92);
        mesh.scale.set(s * r, s * r, s * r * 0.55);
        g.add(mesh);
      }
      for (const [x, l] of [[0.1, 0.5], [-0.25, 0.35]]) {
        const d = new THREE.Mesh(geo, m);
        d.position.set(x * r * sx, -0.55 * r * sy, 0.75 * r * sz);
        d.scale.set(0.07 * r, l * r * 0.5, 0.07 * r);
        g.add(d);
      }
      R.head.add(g);
      R.cream = g;
    }
    R.cream.visible = true;
    R.cream.scale.setScalar(Math.min(1, left / 40));
  }

  itemSpawn(e) {
    const y = e.y + 7.3;
    this.fx.spawn({ tex: 'ring', x: e.x, y, z: 0.3, life: 0.45, s0: 0.2, s1: 1.8, a0: 0.9, add: true, color: '#fff3b0' });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      this.fx.spawn({ tex: 'spark', x: e.x, y, z: 0.3, vx: Math.cos(a) * 3, vy: Math.sin(a) * 3, life: 0.45, s0: 0.35, s1: 0.05, add: true, color: '#ffe680', drag: 3 });
    }
  }

  itemVanish(e) {
    for (let i = 0; i < 5; i++) {
      this.fx.spawn({
        tex: 'smoke', x: e.x + (Math.random() - 0.5) * 0.4, y: e.y + Math.random() * 0.3, z: 0.3, vy: 0.6 + Math.random(),
        vx: (Math.random() - 0.5) * 1.5, life: 0.5, s0: 0.3, s1: 0.9, a0: 0.7, color: '#ffffff', drag: 2,
      });
    }
    this.glint(e.x, e.y + 0.2, '#fff6c8');
  }

  boom(e) {
    const { x, y } = e;
    const z = 0.6;
    this.fx.spawn({ tex: 'glow', x, y, z, life: 0.22, s0: 4.6, s1: 2, add: true, color: '#fff2c0' });
    this.fx.spawn({ tex: 'glow', x, y, z, life: 0.5, s0: 2.5, s1: 6, a0: 0.85, add: true, color: '#ff8a2a' });
    this.fx.spawn({ tex: 'ring', x, y, z, life: 0.38, s0: 0.5, s1: 7, a0: 0.9, add: true, color: '#ffd36b' });
    for (let i = 0; i < 26; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 8 + Math.random() * 13;
      this.fx.spawn({
        tex: 'spark', x, y, z, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, vz: (Math.random() - 0.5) * 4,
        life: 0.3 + Math.random() * 0.35, s0: 0.6, s1: 0.08, add: true, color: i % 2 ? '#ffb347' : '#fff1a8', drag: 3, rot: a,
      });
    }
    for (let i = 0; i < 14; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 1 + Math.random() * 3.5;
      this.fx.spawn({
        tex: 'smoke', x: x + Math.cos(a) * 0.4, y: y + Math.sin(a) * 0.4, z: z - 0.2, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp + 1,
        life: 0.9 + Math.random() * 0.6, s0: 0.9, s1: 2.8, a0: 0.75, color: i % 3 ? '#6b6560' : '#9a8f86', drag: 1.5, g: -1,
      });
    }
    this.shake(0.75);
  }

  splat(e) {
    for (let i = 0; i < 16; i++) {
      const a = Math.random() * Math.PI;
      const sp = 2 + Math.random() * 5;
      this.fx.spawn({
        tex: 'glow', x: e.x, y: e.y, z: 0.5, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp + 1, g: 16,
        life: 0.5 + Math.random() * 0.35, s0: 0.34, s1: 0.2, a0: 1, color: '#fffdf5',
      });
    }
    this.fx.spawn({ tex: 'smoke', x: e.x, y: e.y, z: 0.5, life: 0.4, s0: 0.4, s1: 1.4, a0: 0.8, color: '#ffffff' });
  }

  crumbs(e) {
    for (let i = 0; i < 14; i++) {
      const a = Math.random() * Math.PI;
      const sp = 1.5 + Math.random() * 4;
      this.fx.spawn({
        tex: 'glow', x: e.x, y: e.y, z: 0.5, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 20,
        life: 0.55 + Math.random() * 0.3, s0: 0.2, s1: 0.12, color: i % 2 ? '#d39445' : '#f0c27a',
      });
    }
  }

  hiveBreak(e) {
    for (let i = 0; i < 12; i++) {
      const a = Math.random() * Math.PI;
      const sp = 2 + Math.random() * 4;
      this.fx.spawn({
        tex: 'glow', x: e.x, y: e.y, z: 0.5, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 22,
        life: 0.5 + Math.random() * 0.3, s0: 0.24, s1: 0.16, color: i % 2 ? '#e2a63c' : '#8a5a1c',
      });
    }
    this.fx.spawn({ tex: 'smoke', x: e.x, y: e.y, z: 0.5, life: 0.5, s0: 0.5, s1: 1.5, a0: 0.6, color: '#f3d79a' });
  }

  sting(e) {
    this.fx.spawn({ tex: 'spark', x: e.x, y: e.y, z: 0.6, life: 0.18, s0: 0.5, s1: 0.1, add: true, color: '#ffcf4a', vr: 8 });
  }

  reflect(e) {
    this.fx.spawn({ tex: 'ring', x: e.x, y: e.y, z: 0.6, life: 0.3, s0: 0.3, s1: 2.2, a0: 0.9, add: true, color: '#d8f0ff' });
    this.glint(e.x, e.y, '#ffffff');
  }

  slip(e) {
    this.dust(e.x, e.y, 0, 6, true);
    for (let i = 0; i < 4; i++) {
      this.fx.spawn({ tex: 'spark', x: e.x, y: e.y + 0.3, z: 0.5, vx: (Math.random() - 0.5) * 6, vy: 2 + Math.random() * 3, g: 10, life: 0.4, s0: 0.3, s1: 0.1, add: true, color: '#ffe066' });
    }
  }

  tick(e) {
    this.fx.spawn({ tex: 'spark', x: e.x + 0.06, y: e.y + 0.4, z: 0.5, life: 0.16, s0: 0.45, s1: 0.1, add: true, color: '#ff6a3a' });
  }

  // Ralenti du coup final : la caméra se resserre sur la cible
  focusOn(f, seconds) {
    this.focus = { f, until: this.realT + seconds };
  }

  // ---- Image suivante
  update(dtReal, dt, time, alpha) {
    this.realT += dtReal;
    if (this.film) {
      this.film.avance(dtReal);
      this.film.rend(dtReal);
      return;
    }
    if (this.mode === 'vitrine') {
      const T = this.trophees[0];
      const v = this.realT - this.vitrineT;
      if (T) {
        T.rotation.y = v * 0.7 - 0.3 - 5 * Math.exp(-v * 4); // il arrive en tournant, de face
        T.scale.setScalar(1 - 0.35 * Math.exp(-v * 9));
      }
      this.updCamera(dtReal);
      this.rendu.rend(this.salle, this.cam);
      return;
    }
    this.decor.update(dt, time);
    const monde = this.mode === 'fight' ? this.sim : this.mode === 'results' ? this.monde : undefined;
    this.stageViews[this.stage.id].update?.(dt, time, monde ? monde.frame + alpha : time * 60, (monde && monde.tide) || undefined, monde, alpha);
    if (this.mode === 'fight' && this.sim && this.sim.space && dt > 0) this.spaceTrails(this.sim.space, dt);
    if (this.mode === 'fight' && this.sim && this.sim.ronde && dt > 0) this.roundTrails(this.sim.ronde, dt);
    if (this.mode === 'fight' && this.sim && this.sim.noel && dt > 0) this.noelTrails(this.sim.noel, dt);
    if (this.mode === 'fight' && this.sim && this.sim.mars && dt > 0) this.marsTrails(this.sim, dt);
    if (this.mode === 'fight' && this.sim && this.sim.montagne && dt > 0) this.montagneTrails(this.sim.montagne, dt);
    if (this.mode === 'fight' && this.sim && this.sim.circuit && dt > 0) this.circuitTrails(this.sim.circuit, dt);
    if (this.mode === 'fight' && this.sim && dt > 0) this.nargueTrails(this.sim, dt);
    if (this.mode === 'fight' && this.sim && this.sim.piscine && dt > 0) this.piscineTrails(this.sim, dt);
    if (this.mode === 'fight' && this.sim && this.sim.nuit && dt > 0) this.nuitTrails(this.sim.nuit, dt);
    if (this.mode === 'fight' && this.sim && this.sim.jungle && dt > 0) this.jungleTrails(this.sim, dt);
    if (this.mode === 'fight' && this.sim && this.sim.plage) this.plageSky(this.sim.plage, alpha);
    if (this.mode === 'fight' && this.sim && this.sim.plage && dt > 0) this.plageTrails(this.sim, dt);
    if (this.mode === 'fight' && this.sim && this.sim.tide) this.eruption(this.sim.tide, this.sim.frame, dt);
    this.sea.material.uniforms.time.value = this.sky.material.uniforms.time.value = COMMUN.tempsM.value = time;
    for (const a of this.actors) {
      if (a.src) this.updFighter(a, dt, time, alpha);
      else this.updPuppet(a, dt, time);
    }
    if (this.mode === 'fight') this.contacts(dt);
    if (this.mode === 'fight' && this.sim) {
      this.items.update(this.sim, this.actors, dt, time, alpha);
      this.boss.update(this.sim, this.actors, dt, time, alpha);
    }
    this.fx.update(dt);
    for (const b of this.beams) {
      if (!b.mesh.visible) continue;
      b.age += dt;
      const k = b.age / 0.9;
      if (k >= 1) {
        b.mesh.visible = false;
        continue;
      }
      const w = 0.4 + 3.6 * Math.min(1, k * 5);
      b.mesh.scale.set(w, 34, w);
      b.mesh.material.opacity = 0.85 * (1 - k) * (1 - k);
    }
    this.updCamera(dtReal);
    this.sky.position.copy(this.cam.position);
    this.sea.position.x = this.cam.position.x;
    this.sea.position.z = this.cam.position.z;
    this.rendu.rend(this.scene, this.cam);
    this.updTags();
  }

  // Au moment du choc, celui qui frappe se colle à sa cible (à l'écran seulement), puis reprend sa place
  contacts(dt) {
    for (const a of this.actors) {
      const f = a.src;
      if (!f || a.hidden) continue;
      const t = f.state === 'attack' && f.hitlag > 0 && this.actors.find((o) => o.src && o !== a && !o.hidden && o.src.lastHit === f.idx && o.src.hitlag > 0 && o.src.state === 'hitstun');
      if (t) {
        if (a.colleT !== t.src.lastHitF) {
          a.colleT = t.src.lastHitF;
          a.colle = versLaCible(a.R, f, t.R, t.src.w);
          a.colleK = 1;
        }
        langueSur(a.R, t.R);
      } else a.colleK = damp(a.colleK || 0, 0, 12, dt);
      if (a.colleK > 0.01) {
        a.R.root.position.x += a.colle[0] * a.colleK;
        a.R.root.position.y += a.colle[1] * a.colleK;
      }
    }
  }

  updPuppet(a, dt, time) {
    const R = a.R;
    a.t += dt * 60;
    if (this.mode === 'title') {
      if (a.state === 'idle' && Math.random() < dt * 0.22) {
        a.state = Math.random() < 0.6 ? 'wave' : 'win';
        a.t = 0;
      } else if (a.state !== 'idle' && a.t > 100) {
        a.state = 'idle';
        a.t = 0;
      }
    }
    R.root.position.set(a.x, a.y, a.z);
    R.root.rotation.z = 0;
    if (this.round && this.mode === 'results') {
      const [X, Y, w] = polar(this.round, a.x, a.y);
      R.root.position.set(X, Y, a.z);
      R.root.rotation.z = -w;
    }
    R.root.scale.x = a.taille;
    a.faceY = dampAngle(a.faceY, a.faceT, 10, dt);
    R.face.rotation.y = a.faceY;
    R.spin.rotation.z = 0;
    a.pose.state = a.state;
    a.pose.t = a.t;
    animate(R, a.pose, time + a.toff);
  }

  updFighter(a, dt, time, alpha) {
    const f = a.src;
    const R = a.R;
    const vis = f.state !== 'dead' && f.state !== 'out';
    R.root.visible = vis;
    a.ring.visible = false;
    a.bulle.visible = false;
    a.hidden = !vis;
    if (!vis) {
      if (a.souffle) a.souffle.visible = false;
      a.plat.visible = false;
      return;
    }
    const s = a.def.s;
    const x = f.px + (f.x - f.px) * alpha;
    const y = f.py + (f.y - f.py) * alpha;
    let sx = 0;
    if (f.hitlag > 0 && f.state === 'hitstun') sx = (Math.random() - 0.5) * 0.16;
    a.lie = damp(a.lie, f.state === 'knock' ? 1 : 0, f.state === 'knock' ? 20 : 9, dt);
    if (f.state === 'hitstun' && f.tumble && f.hitlag === 0) {
      a.spin += dt * (9 + Math.hypot(f.kx, f.ky) * 0.45) * f.facing;
    } else if (f.state === 'dodge') {
      // Un tour complet, vers où l'on roule
      const k = clamp((f.t + (f.hitlag > 0 ? 0 : alpha)) / (f.dodgeAir ? 26 : 20), 0, 1);
      a.spin = -Math.PI * 2 * k * (f.dodgeDir || f.facing);
    } else {
      a.spin %= Math.PI * 2;
      if (a.spin > Math.PI) a.spin -= Math.PI * 2;
      if (a.spin < -Math.PI) a.spin += Math.PI * 2;
      a.spin = damp(a.spin, 0, 12, dt);
    }
    if (this.round) {
      const [X, Y, w] = polar(this.round, x + sx, y - a.lie * 0.5 * s);
      R.root.position.set(X, Y, a.z);
      R.root.rotation.z = -w;
    } else {
      if (f.zapT > 0) sx = (Math.random() - 0.5) * 0.3;
      // Dans l'eau, on nage un peu plus près de la vitre : devant la coque du bateau, qui sinon cache celui qui flotte
      a.nage = damp(a.nage || 0, f.dansEau ? 1 : 0, 12, dt);
      R.root.position.set(x + sx, y - a.lie * 0.5 * s - f.sink * f.h * 0.95, a.z + (0.45 - 0.7 * a.z) * a.nage);
      R.root.rotation.z = 0;
      if (f.state === 'vine') {
        // Pendu par les mains : le corps suit l'angle de la liane
        const v = this.sim.jungle.vines[f.vine];
        const w = v.pa + (v.a - v.pa) * alpha;
        const q = f.h * 0.85;
        R.root.position.x += Math.sin(w) * q;
        R.root.position.y += (1 - Math.cos(w)) * q;
        R.root.rotation.z = w;
      }
    }
    // Sur l'échelle, il nous tourne le dos
    a.faceT = f.facing * (f.state === 'ladder' || f.state === 'ride' ? 2.75 : f.state === 'nargue' ? 0.25 : FACE); // pour narguer, il se tourne vers nous
    if (f.state === 'ladder') a.runPhase = y * 3.4;
    if (f.burnT > 0 && f.hitlag === 0) this.hotSeat(a, f, x, y, dt);
    if (f.poisonT > 0 && f.alive) this.poisonCloud(a, f, x, y, dt);
    a.faceY = dampAngle(a.faceY, a.faceT, f.dansEau ? 12 : 22, dt); // dans l'eau, le demi-tour est plus rond
    // Tourné vers la gauche, le modèle est dessiné en miroir : on voit toujours son côté droit,
    // celui du bras qui frappe et de la main qui tient l'objet (la bascule se fait face à la caméra)
    const mir = a.faceY < 0 ? -1 : 1;
    R.root.scale.x = mir;
    R.face.rotation.y = a.faceY * mir;
    R.spin.rotation.z = (a.spin + a.lie * 1.45 * f.facing) * mir;
    if (f.state === 'run') a.runPhase += Math.abs(f.vx) * dt * 2.5 / s;
    f.runPhase = a.runPhase;
    animate(R, f, time + a.toff);
    if (f.state === 'shield') {
      // Elle rapetisse en s'usant, et blanchit quand elle arrête un coup
      const b = a.bulle;
      const up = f.h * 0.48;
      const k = 0.62 + 0.38 * clamp(f.shield / 50, 0, 1);
      const w = this.round ? -R.root.rotation.z : 0;
      const p = R.root.position;
      b.position.set(p.x + Math.sin(w) * up, p.y + Math.cos(w) * up, p.z);
      b.scale.setScalar(f.h * 0.74 * k * Math.min(1, 0.55 + f.t * 0.12));
      b.material.uniforms.k.value = f.hitlag > 0 ? 0.9 : f.shield < 14 ? 0.3 + 0.3 * Math.sin(time * 26) : 0;
      b.visible = true;
    }
    this.stars(a, f.state === 'dizzy', time);
    if (this.sim && this.sim.piscine) this.souffle(a, f, time);
    if (this.sim && this.sim.nuit) {
      // Emporté par un téléporteur : il s'affine en un rayon de lumière
      const v = Nuit.visible(f, alpha);
      R.root.scale.y = a.taille * (1 + 1.1 * (1 - v));
      R.root.scale.z = a.taille * Math.max(0.03, v);
      R.root.scale.x *= Math.max(0.03, v);
    }
    this.cream(a, f.creamT > 0 ? f.creamT : 0);

    // Clignotement (invincible), lueur (charge), rougeur (coup reçu)
    let e = 0;
    let c = 'w';
    if (f.state === 'respawn') e = 0.22;
    else if (f.intang > 0 && f.intang < 9000) e = Math.floor(time * 18) % 2 ? 0.5 : 0.1;
    if (f.state === 'attack' && f.chargeF > 0 && f.move && f.move.charge && f.mf === f.move.charge.at) {
      e = 0.3 + 0.25 * Math.sin(time * 40);
      c = 'y';
      if (Math.random() < dt * 14) this.glint(x + (Math.random() - 0.5) * f.w * 1.4, y + Math.random() * f.h, '#ffe27a');
    }
    if (f.state === 'cast' && f.t < 44) { // il prépare son coup : c'est le moment de le frapper
      e = 0.18 + 0.2 * Math.sin(time * 22);
      c = 'y';
    }
    if (f.hitlag > 0 && f.state === 'hitstun') {
      e = 0.42;
      c = 'r';
    }
    if (f.zapT > 0) {
      e = Math.floor(time * 24) % 2 ? 0.95 : 0.1;
      c = 'y';
    }
    this.setEmissive(a, e, c);

    // Fumée derrière un perso éjecté
    const sp = Math.hypot(f.vx + f.kx, f.vy + f.ky);
    if (f.state === 'hitstun' && f.tumble && sp > 10 && f.hitlag === 0) {
      a.trail += dt;
      while (a.trail > 0.025) {
        a.trail -= 0.025;
        this.fx.spawn({
          tex: 'smoke', x: x + (Math.random() - 0.5) * 0.3, y: y + f.h * 0.5 + (Math.random() - 0.5) * 0.3, z: a.z,
          life: 0.55, s0: 0.5, s1: 1.5, a0: 0.5, color: sp > 22 ? '#ffe9c4' : '#ffffff',
        });
      }
    }

    // Anneau aux couleurs du joueur, sur la surface juste sous ses pieds
    const si = f.state === 'respawn' ? -1 : this.sim.surfaceBelow(x, y);
    if (si >= 0) {
      const sy = this.sim.floor(this.sim.stage.surf[si], x);
      const o = clamp(1 - (y - sy) / 7, 0, 1);
      if (o > 0.03) {
        a.ring.visible = true;
        a.ring.position.set(x, sy + 0.014, R.root.position.z);
        a.ring.rotation.z = 0;
        if (this.round) {
          const [X, Y, w] = polar(this.round, x, sy + 0.03);
          a.ring.position.set(X, Y, a.z);
          a.ring.rotation.z = -w;
        }
        a.ring.material.opacity = 0.8 * o;
        a.ring.scale.setScalar(f.w * (1.25 - 0.35 * (1 - o)));
      }
    }
    // Plateforme de retour
    a.plat.visible = f.state === 'respawn';
    if (a.plat.visible) {
      a.plat.position.set(x, y, a.z);
      a.plat.rotation.z = 0;
      if (this.round) {
        const [X, Y, w] = polar(this.round, x, y);
        a.plat.position.set(X, Y, a.z);
        a.plat.rotation.z = -w;
      }
      a.plat.rotation.y += dt * 1.5;
    }
  }

  fightTarget() {
    const C = this.stage.cam;
    const B = this.stage.blast;
    const narrow = this.cam.aspect < 0.9;
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    let n = 0;
    const over = !!(C.overview && this.sim && this.sim.frame === 0);
    if (over) {
      // Pendant le compte à rebours, tout le niveau : on voit d'où l'on part et le sommet à atteindre
      [minX, maxX, minY, maxY] = C.overview;
      n = 1;
    } else {
      for (const a of this.actors) {
        const f = a.src;
        if (!f || a.hidden) continue;
        n++;
        if (this.round) {
          const [X, Y] = polar(this.round, f.x, Math.min(f.y, B.T + 4) + f.h * 0.5);
          minX = Math.min(minX, X - 2.4);
          maxX = Math.max(maxX, X + 2.4);
          minY = Math.min(minY, Y - 2.2);
          maxY = Math.max(maxY, Y + 2.2);
          continue;
        }
        minX = Math.min(minX, f.x - 1.7);
        maxX = Math.max(maxX, f.x + 1.7);
        minY = Math.min(minY, f.y - 0.8);
        maxY = Math.max(maxY, f.y + f.h + 1.3);
      }
    }
    if (!n) {
      minX = C.cx - 6;
      maxX = C.cx + 6;
      minY = C.cy - 2;
      maxY = C.cy + 2;
    }
    if (C.keep) {
      minX = Math.min(minX, C.keep[0]);
      maxX = Math.max(maxX, C.keep[1]);
      minY = Math.min(minY, C.keep[2]);
      maxY = Math.max(maxY, C.keep[3]);
    }
    minX = Math.max(minX, B.L + 1.5);
    maxX = Math.min(maxX, B.R - 1.5);
    minY = Math.max(minY, B.B + 1);
    if (!this.round) maxY = Math.min(maxY, B.T + (this.stage.softTop ? 5 : 0)); // au volcan, on suit celui que le champignon envoie tout en haut
    // Le cadre penche vers le centre du niveau : on garde le décor en vue, surtout sur un écran étroit
    const cx = C.cx + ((minX + maxX) / 2 - C.cx) * C.pull[narrow ? 1 : 0];
    // Forêt : la caméra devance celui qu'un champignon propulse, sinon il sort du cadre par le haut
    this.camLead = false;
    if ((this.stage.thorns || this.stage.jungle || this.stage.plage || this.stage.montagne || this.stage.circuit || this.stage.piscine || this.stage.nuit) && this.sim && !over) {
      for (const f of this.sim.fighters) {
        if (!f.alive || f.state === 'respawn' || f.vy < 13) continue;
        maxY = Math.max(maxY, Math.min(B.T, f.y + (f.vy * f.vy) / (2 * f.g) + f.h));
        this.camLead = true;
      }
    }
    let cy = (minY + maxY) / 2;
    if (this.round) {
      cy = C.cy + (cy - C.cy) * C.pull[narrow ? 1 : 0];
      maxY = Math.max(maxY, 2 * cy - minY);
      minY = Math.min(minY, 2 * cy - maxY);
    }
    const hw = Math.max(C.minHW[narrow ? 1 : 0], maxX - cx, cx - minX);
    const hh = Math.max(C.minHH, (maxY - minY) / 2);
    const tv = Math.tan((this.cam.fov * Math.PI) / 360);
    // La vue d'ensemble a le droit de reculer davantage : sur un téléphone en hauteur, tout le niveau doit tenir en largeur
    // En hauteur, on ne compte que la place laissée libre par les jauges (voir bande)
    const k = 1 - (this.bandeH + this.bandeB) / this.H;
    const d = clamp(Math.max(hh / (tv * k), hw / (tv * this.cam.aspect)) * 1.08, 12, (over ? 90 : C.maxD || 46) / k);
    return { cx, cy, d };
  }

  // Les jauges ont leur bande à elles, en haut ou en bas de l'écran : on la mesure, et l'image se décale pour que
  // le combat tienne dans le reste. Personne ne passe derrière.
  bande(dt, f) {
    this.bandeT -= dt;
    if (this.mode !== 'fight') this.bandeH = this.bandeB = this.bandeT = 0;
    else if (this.bandeT <= 0) {
      this.bandeT = 0.4;
      let top = 0;
      let bottom = 0;
      for (const el of document.querySelectorAll('#hud:not([hidden]) .pc')) {
        const r = el.getBoundingClientRect();
        if (r.top + r.bottom < this.H) top = Math.max(top, r.bottom + 6);
        else bottom = Math.max(bottom, this.H - r.top + 6);
      }
      this.bandeH = Math.min(top, this.H * 0.3);
      this.bandeB = Math.min(bottom, this.H * 0.3);
    }
    const but = (this.bandeB - this.bandeH) / 2;
    this.decal += (but - this.decal) * f;
    if (Math.abs(but - this.decal) < 0.2) this.decal = but;
    const v = this.cam.view;
    if (v && v.offsetY === this.decal && v.fullWidth === this.W && v.fullHeight === this.H) return;
    this.cam.setViewOffset(this.W, this.H, 0, this.decal, this.W, this.H);
  }

  updCamera(dt) {
    this.bande(dt, this.snap ? 1 : 1 - Math.exp(-5 * dt));
    const t = this.realT;
    const narrow = this.cam.aspect < 0.9;
    let k = 3;
    if (this.mode === 'title') {
      const th = Math.sin(t * 0.13) * 0.42;
      const d = narrow ? 30 : 21;
      this.camPos.set(Math.sin(th) * d, 3.3 + Math.sin(t * 0.21) * 0.5, Math.cos(th) * d);
      this.camLook.set(0, 0.7, 0);
      k = 2;
    } else if (this.mode === 'select') {
      const { ppu, cy } = this.selCam;
      const d = this.H / (2 * ppu * Math.tan((this.cam.fov * Math.PI) / 360));
      this.camPos.set(Math.sin(t * 0.2) * 0.2, cy + d * 0.03, d);
      this.camLook.set(0, cy, 0);
      k = 3;
    } else if (this.mode === 'creer') {
      const x = narrow ? 0 : 0.95;
      this.camPos.set(x, narrow ? 1.5 : 1.35, narrow ? 5.6 : 4.3);
      this.camLook.set(x, narrow ? 0.55 : 1.0, 0);
      k = 4;
    } else if (this.mode === 'vitrine') {
      // Le trophée au milieu de la place que laisse la grille
      const p = this.vitrine;
      const ppu = Math.min(p.h / 2.15, p.w / 1.4);
      const d = this.H / (2 * ppu * Math.tan((this.cam.fov * Math.PI) / 360));
      const x = (this.W / 2 - p.x) / ppu;
      const y = 0.85 + (p.y - this.H / 2) / ppu;
      this.camPos.set(x, y + d * 0.04, d);
      this.camLook.set(x, y, 0);
      k = 8;
    } else if (this.mode === 'results') {
      // Tout le groupe tient dans la place que laisse le tableau (F.place : à gauche, ou au-dessus sur un téléphone).
      // Pendant la première seconde et demie, le tableau n'est pas là : le gagnant a tout l'écran
      const F = this.fete;
      const q = 1 - Math.exp(-Math.max(0, F.t - 1.45) * 4);
      const tan = Math.tan((this.cam.fov * Math.PI) / 360);
      const lx = 1 - q * (1 - F.place[0]);
      const ly = 1 - q * (1 - F.place[1]);
      const coup = F.n > 0 && !REDUCED ? 0.03 * Math.abs(Math.cos(F.n * Math.PI)) ** 6 : 0; // un petit coup de zoom sur le temps
      // Sur la petite planète, tout s'incline avec le sol : on calcule à plat, puis on tourne
      const [X, Y, w] = this.round ? polar(this.round, F.X, F.Y) : [F.X, F.Y, 0];
      const sol = (v, a, b, z) => v.set(X + a * Math.cos(w) + b * Math.sin(w), Y - a * Math.sin(w) + b * Math.cos(w), z);
      if (F.gagnant) {
        // En contre-plongée : l'œil près du sol, face au gagnant, au plus près sans couper personne
        const asp = this.cam.aspect;
        const g = this.actors[0];
        const H = g.def.h;
        const oeil = 0.3;
        const ex = Math.sin(F.t * 0.45) * 0.3;
        let u0, u1, v0, v1;
        const vise = (d) => {
          const p = d - g.z;
          u0 = (-0.6 * H - ex) / p;
          u1 = (0.6 * H - ex) / p;
          v0 = -oeil / p;
          v1 = (1.42 * H - oeil) / p;
          const [a0, a1] = [u0, u1];
          for (const a of this.actors) {
            const c = a.x - F.X;
            const r = 0.44 * a.def.h * a.taille;
            u0 = Math.min(u0, a0 + ((c - r - ex) / (d - a.z) - a0) * q);
            u1 = Math.max(u1, a1 + ((c + r - ex) / (d - a.z) - a1) * q);
          }
          return v1 - v0 <= 2 * tan * ly * 0.95 && u1 - u0 <= 2 * tan * asp * lx * 0.95;
        };
        let lo = 2;
        let hi = 24;
        for (let i = 0; i < 16; i++) {
          const m = (lo + hi) / 2;
          if (vise(m)) hi = m;
          else lo = m;
        }
        vise(hi);
        const pu = (u0 + u1) / 2 + (1 - lx) * tan * asp;
        const pv = (v0 + v1) / 2 - (1 - ly) * tan;
        const d = hi * (1 - coup);
        sol(this.camPos, ex, oeil, d);
        sol(this.camLook, ex + pu * d, oeil + pv * d, 0);
      } else {
        const large = (F.x1 - F.x0) * (0.55 + 0.45 * q) + 1.7 + 0.6 * q;
        const haut = 2.3 * F.h;
        const d = Math.max(haut / (2 * tan * ly), large / (2 * tan * this.cam.aspect * lx)) + 0.4;
        const vu = 2 * d * tan; // hauteur vue
        const x = ((F.x0 + F.x1) / 2) * q * 0.9 + ((1 - lx) / 2) * vu * this.cam.aspect;
        const y = Math.max(haut * 0.44, vu * ly * 0.36) - ((1 - ly) / 2) * vu;
        sol(this.camPos, x + Math.sin(F.t * 0.45) * 0.5, y - 0.35, d * (1 - coup));
        sol(this.camLook, x, y + 0.08, 0);
      }
      this.cam.up.set(Math.sin(w), Math.cos(w), 0);
      k = 9;
    } else {
      const fo = this.focus;
      if (fo && t < fo.until && fo.f.alive) {
        const f = fo.f;
        this.camPos.set(f.x, f.y + f.h * 0.5 + 1.1, 8.5);
        this.camLook.set(f.x, f.y + f.h * 0.5, 0);
        if (this.round) {
          const [X, Y] = polar(this.round, f.x, f.y + f.h * 0.5);
          this.camPos.set(X, Y + 0.4, 11);
          this.camLook.set(X, Y, 0);
        }
        k = 7;
      } else {
        this.focus = null;
        const { cx, cy, d } = this.fightTarget();
        this.camPos.set(cx, cy + d * 0.12, d);
        if (this.round) {
          // Un peu à l'extérieur : on voit le sol où ils marchent, en haut comme en bas
          const C = this.stage.cam;
          const n = Math.hypot(cx - C.cx, cy - C.cy);
          const k = (d * 0.1 * Math.min(1, n / 5)) / (n || 1);
          this.camPos.set(cx + (cx - C.cx) * k, cy + (cy - C.cy) * k, d);
        }
        this.camLook.set(cx, cy, 0);
        k = this.camLead ? 7 : this.round ? 5 : 3.5;
      }
    }
    if (this.snap) {
      this.cam.position.copy(this.camPos);
      this.look.copy(this.camLook);
      this.snap = false;
    } else {
      const f = 1 - Math.exp(-k * dt);
      this.cam.position.lerp(this.camPos, f);
      this.look.lerp(this.camLook, f);
    }
    this.cam.lookAt(this.look);
    this.cam.up.copy(UP);
    if (this.shakeAmt > 0.002) {
      const s = this.shakeAmt;
      this.cam.position.x += (Math.random() - 0.5) * s;
      this.cam.position.y += (Math.random() - 0.5) * s;
      this.shakeAmt *= Math.exp(-dt * 9);
    }
  }

  updTags() {
    const m = 30;
    const haut = this.bandeH ? this.bandeH + 24 : m + 10;
    for (const a of this.actors) {
      if (!a.tag) continue;
      const f = a.src;
      if (!f || a.hidden) {
        a.tag.style.display = 'none';
        continue;
      }
      a.tag.style.display = '';
      const p = a.R.root.position;
      const up = f.h + (f.stuckT > 0 ? 1.75 : 0.5);
      const w = this.round ? -a.R.root.rotation.z : 0;
      V.set(p.x + Math.sin(w) * up, p.y + Math.cos(w) * up, a.z).project(this.cam);
      const sx = (V.x * 0.5 + 0.5) * this.W;
      const sy = (-V.y * 0.5 + 0.5) * this.H;
      const off = V.z > 1 || sx < m || sx > this.W - m || sy < haut || sy > this.H - m - this.bandeB;
      if (off) {
        const cx = clamp(sx, m, this.W - m);
        const cy = clamp(sy, haut, this.H - m - this.bandeB);
        a.tag.classList.add('off');
        a.tag.style.transform = `translate(${cx}px,${cy}px)`;
        a.tag.style.setProperty('--a', `${Math.atan2(sy - cy, sx - cx)}rad`);
      } else {
        a.tag.classList.remove('off');
        a.tag.style.transform = `translate(${sx}px,${sy}px)`;
      }
    }
  }
}

// Portraits des 8 animaux (et de leur variante de couleur), dessinés une fois au démarrage
let LAVUE = null;
// Rend la mémoire d'un modèle, sans toucher aux formes partagées
function jette(R) {
  R.geoPerso?.dispose();
  R.skeleton?.dispose();
  R.poil?.geometry.dispose();
  for (const p of R.poings || []) p.g.dispose();
  for (const m of R.mats) m.dispose();
}
export function makePortraits(liste = ROSTER, tenues = [0, 1]) {
  const size = 192;
  const P = LAVUE.rendu.portrait(size);
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight('#ffffff', '#caa47f', 1.4));
  const d = new THREE.DirectionalLight('#fff4e0', 2.3);
  d.position.set(2, 3, 4);
  scene.add(d);
  const rim = new THREE.DirectionalLight('#cfe6ff', 1.3);
  rim.position.set(-3, 2, -3);
  scene.add(rim);
  scene.environment = LAVUE.scene.environment;
  scene.environmentIntensity = 0.4;
  const F = COMMUN.volF.value.clone();
  COMMUN.volF.value.set(0, 0, 0.2);
  const cam = new THREE.PerspectiveCamera(24, 1, 0.1, 50);
  const tan = Math.tan((cam.fov * Math.PI) / 360);
  const out = {};
  const box = new THREE.Box3();
  const c = new THREE.Vector3();
  const sz = new THREE.Vector3();
  for (const def of liste) {
    for (const alt of tenues) {
      const R = buildModel(def, palOf(def, alt));
      R.blink = 1; // yeux ouverts sur la photo
      animate(R, { state: 'idle', t: 0 }, 0.3);
      R.face.rotation.y = 0.36;
      scene.add(R.root);
      R.root.updateMatrixWorld(true);
      box.setFromObject(R.head);
      box.getCenter(c);
      box.getSize(sz);
      const rad = Math.max(sz.x, sz.y * 0.92) * 0.55 + 0.04;
      const dist = rad / tan;
      cam.position.set(c.x + dist * 0.12, c.y + rad * 0.06, c.z + dist);
      cam.lookAt(c.x, c.y - rad * 0.1, c.z);
      out[cleDe(def, alt)] = P.prend(scene, cam);
      scene.remove(R.root);
      jette(R);
    }
  }
  COMMUN.volF.value.copy(F);
  P.range();
  return out;
}
