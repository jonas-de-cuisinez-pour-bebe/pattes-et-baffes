// Les trophées : la statue d'un combattant, poing levé, en or, en argent ou en bronze, sur son socle.
// Le métal est une image du reflet (matcap) : ni lumière ni reflet à calculer.
import * as THREE from '../vendor/three.module.min.js';
import { buildModel, animate, add } from './models.js';
import { palOf } from './roster.js';

const TONS = {
  or: ['#fff6c4', '#ffc93a', '#c47a0c', '#5a2c04'],
  argent: ['#ffffff', '#cfd8e2', '#76838f', '#28303a'],
  bronze: ['#ffdcb4', '#d08445', '#80401a', '#33140a'],
};
const CAPS = {};
function reflet(m) {
  if (CAPS[m]) return CAPS[m];
  const [clair, ton, ombre, noir] = TONS[m];
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const L = g.createLinearGradient(60, 0, 170, 256);
  L.addColorStop(0, clair);
  L.addColorStop(0.3, ton);
  L.addColorStop(0.52, ombre);
  L.addColorStop(0.6, ton);
  L.addColorStop(0.8, ombre);
  L.addColorStop(1, noir);
  g.fillStyle = L;
  g.fillRect(0, 0, 256, 256);
  const tache = (x, y, r, k) => {
    const t = g.createRadialGradient(x, y, 0, x, y, r);
    t.addColorStop(0, `rgba(255,255,255,${k})`);
    t.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = t;
    g.fillRect(0, 0, 256, 256);
  };
  tache(88, 66, 62, 0.95);
  tache(196, 150, 40, 0.35);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return (CAPS[m] = t);
}

const metal = (m, k = 1) => new THREE.MeshMatcapMaterial({ matcap: reflet(m), color: new THREE.Color(k, k, k), fog: false });

function plaque(nom) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#0b0b0f';
  g.fillRect(0, 0, 512, 128);
  g.fillStyle = '#f4efe6';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  let t = 92;
  do g.font = `italic 900 ${t}px 'Barlow Condensed','Arial Narrow',Impact,sans-serif`;
  while (g.measureText(nom).width > 470 && (t -= 6) > 30);
  g.fillText(nom, 256, 70);
  const x = new THREE.CanvasTexture(c);
  x.colorSpace = THREE.SRGBColorSpace;
  return x;
}

// Environ 1,5 de haut, posé sur y = 0. range() rend la mémoire.
export function faitTrophee(def, m) {
  const G = new THREE.Group();
  const jete = [];
  const M = [metal(m), metal(m, 0.42)];
  const encre = new THREE.MeshStandardMaterial({ color: '#17161c', roughness: 0.28, metalness: 0.1 });
  const cyl = (a, b, h, y, mm) => {
    const g = new THREE.CylinderGeometry(a, b, h, 48);
    jete.push(g);
    return add(G, g, mm, [0, y, 0]);
  };
  cyl(0.5, 0.54, 0.24, 0.12, encre);
  cyl(0.52, 0.52, 0.035, 0.255, M[0]);
  cyl(0.36, 0.44, 0.07, 0.305, encre);
  cyl(0.34, 0.36, 0.05, 0.36, M[0]);
  const tp = plaque(def.name.toUpperCase());
  const mp = new THREE.MeshBasicMaterial({ map: tp, fog: false });
  const gp = new THREE.CylinderGeometry(0.532, 0.548, 0.17, 24, 1, true, -0.62, 1.24);
  jete.push(gp, mp, tp);
  add(G, gp, mp, [0, 0.12, 0]);
  // Le combattant figé, le poing en l'air
  const R = buildModel(def, palOf(def, 0));
  R.blink = 1;
  animate(R, { state: 'trophee', t: 0 }, 0.3);
  // Une statue n'a pas de poils
  for (const p of [R.poil, ...(R.poings || []).map((q) => q.m)]) p?.removeFromParent();
  const fait = new Map();
  R.root.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true;
    // Les parties sombres (pupilles, truffe) restent plus sombres : le visage se lit encore
    const change = (x) => {
      if (!fait.has(x)) {
        const h = {};
        x.color?.getHSL(h);
        fait.set(x, x.vertexColors || !(h.l < 0.09) ? M[0] : M[1]);
      }
      return fait.get(x);
    };
    o.material = Array.isArray(o.material) ? o.material.map(change) : change(o.material);
  });
  R.face.rotation.y = 0.22;
  const e = 1.12 / def.h;
  R.root.scale.setScalar(e);
  R.root.position.y = 0.385;
  G.add(R.root);
  G.userData.range = () => {
    G.removeFromParent();
    for (const x of [...jete, ...M, encre, ...R.mats]) x.dispose();
    R.geoPerso?.dispose();
    R.skeleton?.dispose();
  };
  return G;
}

// Les photos de la collection : L = [{ cle, def, metal }]
export function photosTrophees(L) {
  const out = {};
  const canvas = document.createElement('canvas');
  canvas.width = 240;
  canvas.height = 300;
  let r;
  try {
    r = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
  } catch {
    return out;
  }
  r.outputColorSpace = THREE.SRGBColorSpace;
  r.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight('#ffffff', '#806040', 2.2));
  const cam = new THREE.PerspectiveCamera(24, 0.8, 0.1, 50);
  cam.position.set(0.5, 1.35, 5);
  cam.lookAt(0, 0.86, 0);
  for (const { cle, def, metal: m } of L) {
    const T = faitTrophee(def, m);
    scene.add(T);
    r.render(scene, cam);
    out[cle] = canvas.toDataURL('image/png');
    T.userData.range();
  }
  // Les reflets et les formes partagées servent aussi à la vue du jeu : seul ce dessinateur-ci est rendu
  r.dispose();
  r.forceContextLoss?.();
  return out;
}
