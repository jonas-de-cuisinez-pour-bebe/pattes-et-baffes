// L'écran d'accueil : trois griffures ouvrent le noir, les huit jaillissent du feu un par un, le logo tombe et tout tremble.
// Dessins de ChatGPT d'après la charte (DECISIONS.md, 24/12/2026). Le mouvement est en CSS (index.html, « Accueil »),
// sauf les braises et la profondeur qui suit la souris. Pendant ce temps, la 3D ne tourne pas.
import { IMAGES, url } from './images.js';

// Place de chacun : [nom, profondeur, x, y, hauteur] en écran large (y compté du milieu), puis [x, y, hauteur] en hauteur
const PERSOS = [
  ['elephant', 0.5, 9, -9.5, 38, 30, -33, 48],
  ['lapin', 0.6, 27.5, -12, 36, 1, -35, 48],
  ['renard', 0.9, -41, 0, 40, -31, -21, 46],
  ['lion', 0.9, 41, 1, 41, 32, -4, 46],
  ['ours', 1.2, -26, 5.5, 45, -26, 12, 54],
  ['cochon', 1.4, 29.5, 12, 39, 28, 32, 44],
  ['chat', 1.5, 13.5, 9.5, 40, -27, 45, 42],
  ['grenouille', 2, -8, 9.5, 46, 4, 19, 58],
];
const DOUX = matchMedia('(prefers-reduced-motion: reduce)');
const $ = (s) => document.querySelector(s);
const FIN = 2300; // l'entrée complète, en ms
const COURT = 480; // ce qu'on saute quand on revient à l'accueil

let el, toile, g;
let pret = false;
let voulu = false; // main.js a demandé l'accueil : la 3D est prête, plus rien ne bloque
let vu = false;
let debut = 0;
let part = 0;
const braises = [];
const vise = { x: 0, y: 0 };
const ici = { x: 0, y: 0 };

export function init(survol) {
  el = $('#title');
  const img = (nom, alt = '', cls = '') => `<img src="${url(nom)}" alt="${alt}" class="${cls}" draggable="false">`;
  $('#scene').innerHTML = `<div class="ciel">${img('fond')}</div><div class="foyer"></div>` + PERSOS.map(([nom, p, x, y, h, X, Y, H], i) =>
    `<div class="perso" style="--p:${p};--x:${x};--y:${y};--h:${h};--X:${X};--Y:${Y};--H:${H};--i:${i}"><div>${img(nom)}</div></div>`).join('');
  $('#title .logo').innerHTML = `<span class="choc">${img('eclat')}</span>${img('logo', 'Pattes &amp; Baffes', 'large')}${img('logo-haut', 'Pattes &amp; Baffes', 'haut')}`;
  $('#play').innerHTML = `${img('eclat', '', 'feu')}${img('baston', 'Baston', 'mot')}<small>À plusieurs ou contre des ordis</small>`;
  $('#solo').innerHTML = `${img('eclat', '', 'feu')}${img('aventure', 'Aventure', 'mot')}<small>Seul ou à deux, dix étapes, quatre boss</small>`;
  $('#mestrophees').addEventListener('pointerenter', () => survol(2));
  toile = $('#braises');
  g = toile.getContext('2d');
  $('#play').addEventListener('pointerenter', () => survol(0));
  $('#solo').addEventListener('pointerenter', () => survol(1));
  el.addEventListener('pointermove', (e) => {
    vise.x = e.clientX / innerWidth - 0.5;
    vise.y = e.clientY / innerHeight - 0.5;
  });
  // Tout doit être décodé avant de démarrer, sinon les personnages apparaissent en retard
  const D = Promise.all([...el.querySelectorAll('img')].map((i) => i.decode().catch(() => {})));
  Promise.race([D, new Promise((r) => setTimeout(r, 4000))]).then(() => {
    pret = true;
    if (voulu && !el.hidden) entre();
  });
}

// L'accueil s'affiche : l'entrée complète la première fois, sans les griffures ensuite
export function entre() {
  voulu = true;
  if (!pret) return;
  el.classList.remove('entree', 'court', 'fini');
  void el.offsetWidth;
  const court = vu || DOUX.matches;
  debut = performance.now() - (court ? COURT : 0);
  if (DOUX.matches) el.classList.add('fini');
  else el.classList.add('entree', ...(court ? ['court'] : []));
  vu = true;
}

// Un premier geste pendant l'entrée la termine. Vrai s'il ne doit rien faire d'autre.
export function passe() {
  if (!pret) return true;
  if (el.classList.contains('fini')) return false;
  const reste = performance.now() - debut < FIN - 450;
  el.classList.add('fini');
  return reste;
}

// On quitte l'accueil : trois griffures couvrent l'écran, on change derrière, elles s'effacent
export function depart(suite) {
  if (part) return;
  if (DOUX.matches) return suite();
  const v = $('#griffes');
  v.classList.remove('va');
  void v.getBoundingClientRect();
  v.classList.add('va');
  el.classList.add('fini', 'part');
  part = setTimeout(() => {
    el.classList.remove('part');
    suite();
    part = setTimeout(() => {
      v.classList.remove('va');
      part = 0;
    }, 420);
  }, 370);
}

// Un pas d'animation : la profondeur et les braises
export function anime(dt, t) {
  const k = 1 - Math.exp(-4 * dt);
  ici.x += (vise.x + Math.sin(t * 0.35) * 0.12 - ici.x) * k;
  ici.y += (vise.y + Math.sin(t * 0.5) * 0.08 - ici.y) * k;
  el.style.setProperty('--mx', ici.x.toFixed(4));
  el.style.setProperty('--my', ici.y.toFixed(4));
  if (DOUX.matches) return;
  const W = el.clientWidth;
  const H = el.clientHeight;
  if (toile.width !== W || toile.height !== H) {
    toile.width = W;
    toile.height = H;
  }
  g.clearRect(0, 0, W, H);
  g.lineCap = 'round';
  while (braises.length < 46) braises.push({ v: 0 });
  for (const b of braises) {
    b.v -= dt;
    if (b.v <= 0) {
      // Elles partent du foyer et filent vers nous
      const a = Math.random() * 6.283;
      Object.assign(b, { v: 0.9 + Math.random() * 1.6, d: 0, x: 0.5, y: 0.56, a, s: 0.05 + Math.random() * 0.22, w: 0.6 + Math.random() * 1.9, c: ['#ffd400', '#ff8a1c', '#fff3c0', '#ff5a2a'][(Math.random() * 4) | 0] });
    }
    b.d += b.s * dt * (1 + b.d * 6);
    const f = Math.max(W, H);
    const x = W / 2 + Math.cos(b.a) * b.d * f;
    const y = H * b.y + Math.sin(b.a) * b.d * f - b.d * b.d * 60;
    const l = 4 + b.d * 60 * (b.s * 6);
    g.globalAlpha = Math.min(1, b.v * 2, b.d * 14);
    g.strokeStyle = b.c;
    g.lineWidth = b.w * (1 + b.d * 3);
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x - Math.cos(b.a) * l, y - Math.sin(b.a) * l);
    g.stroke();
  }
}

// Vrai quand l'accueil couvre tout : inutile de dessiner la 3D derrière
let caches = 0;
export function couvre() {
  // (quelques images au départ, pour que le choix du combattant s'ouvre sans à-coup)
  return !el.hidden && caches++ > 3;
}
