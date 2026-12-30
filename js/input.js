// Clavier, manettes et commandes tactiles → touches tenues {l,r,u,d,a,j,t,b} et touches pressées {pl,...}.
// t : Lancer (ramasser, jeter ou attraper un objet). b : Bouclier (et esquive, avec une direction). n : narguer (2 : le bas
// de la croix d'une manette, la danse de l'aura).
// Les touches sont lues par position physique (event.code) : ZQSD sur un clavier AZERTY = WASD en QWERTY.
// Les manettes passent par pads.js (profils, réglages perso, noms des boutons).

import { croixTenue, readPad, stickDe } from './pads.js';

const KEYS = [
  // Joueur 1 : ZQSD (AZERTY) / WASD (QWERTY), Espace, F ou G pour frapper, E pour lancer, Maj gauche ou C pour le bouclier
  { KeyW: 'u', KeyA: 'l', KeyS: 'd', KeyD: 'r', Space: 'a', KeyF: 'a', KeyG: 'a', KeyE: 't', ShiftLeft: 'b', KeyC: 'b', KeyR: 'n' },
  // Joueur 2 : flèches, Maj droite (ou Alt / Option droite, 0 du pavé) pour frapper, Entrée (ou . du pavé) pour lancer,
  // la touche à gauche de Maj droite (ou 1 du pavé) pour le bouclier
  { ArrowUp: 'u', ArrowLeft: 'l', ArrowDown: 'd', ArrowRight: 'r', ShiftRight: 'a', AltRight: 'a', Numpad0: 'a',
    Enter: 't', NumpadEnter: 't', NumpadDecimal: 't', Slash: 'b', Numpad1: 'b', KeyP: 'n', Numpad2: 'n' },
];
const BLOCK = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab', 'AltRight', 'Enter', 'Slash']);
const ACTS = ['l', 'r', 'u', 'd', 'a', 'j', 't', 'b', 'n'];
const blank = () => ({ l: 0, r: 0, u: 0, d: 0, a: 0, j: 0, t: 0, b: 0, n: 0 });

const down = new Set();
const latch = [blank(), blank(), blank(), blank()];
const prev = [blank(), blank(), blank(), blank()];
const etats = new Map(); // par manette (son numéro dans le navigateur) : touches tenues, menus
let lastPads = [];
let padsBlocked = false;
export const touch = blank();
const menuQ = [];

// ---- Qui joue avec quoi. joueurs : numéros des joueurs humains (0 à 3).
// Les manettes d'abord : celle qu'on a donnée à un joueur lui reste, les autres dans l'ordre : la première pilote le premier humain, et ainsi de suite.
// Clavier : seul contre des ordis, ses deux moitiés pilotent le joueur 1 ; à deux, une moitié chacun ;
// à trois ou quatre, elles vont à ceux qui n'ont pas de manette.
let humains = [0];
let tactile = false;
let keyOwner = [0, 0];
let padOwner = [];
let gel = null; // pendant un combat, chacun garde sa manette même si une autre se débranche
let ordre = [];
// Choix faits à l'écran : numéro de manette → joueur. Un numéro négatif attend une manette (choix d'une autre fois)
let choix = new Map();

function plan() {
  const H = humains;
  const dec = tactile && H.length > 1 ? 1 : 0; // le premier joueur a l'écran tactile
  if (gel) {
    padOwner = lastPads.map((g) => {
      if (!gel.has(g.index)) {
        // Manette arrivée en cours de route : elle remplace celle qui manque, sinon elle va à qui n'en a pas
        const parti = [...gel].find(([i, h]) => h >= 0 && !lastPads.some((q) => q.index === i));
        if (parti) gel.delete(parti[0]);
        gel.set(g.index, parti ? parti[1] : H.find((h) => ![...gel.values()].includes(h)) ?? -2);
      }
      return gel.get(g.index);
    });
    return;
  }
  const pour = H.slice(dec);
  const voulu = (g) => (pour.includes(choix.get(g.index)) ? choix.get(g.index) : -2);
  const reste = pour.filter((h) => !lastPads.some((g) => voulu(g) === h));
  padOwner = lastPads.map((g) => (voulu(g) >= 0 ? voulu(g) : reste.shift() ?? -2));
  if (H.length < 3) keyOwner = [H[0], H[1] ?? H[0]];
  else {
    const R = pour.filter((h) => !padOwner.includes(h));
    keyOwner = R.length ? [R[0], R[1] ?? R[0]] : [H[0], H[1]];
  }
}

export function setHumains(list, surEcran) {
  humains = list.length ? list.slice() : [0];
  tactile = !!surEcran;
  gel = null;
  plan();
}

export function geler() {
  gel = null;
  plan();
  gel = new Map(lastPads.map((g, p) => [g.index, padOwner[p]]));
}

// Combien d'humains peuvent jouer avec ce qui est branché
export const maxHumains = (surEcran) => Math.min(4, lastPads.length + (surEcran ? 1 : 2));

// Une manette sans joueur rejoint la partie : elle prend le rang du nouveau joueur
export function placeManette(index, joueur, liste, surEcran) {
  const rang = liste.indexOf(joueur) - (surEcran ? 1 : 0);
  ordre = ordre.filter((i) => i !== index);
  ordre.splice(Math.max(0, rang), 0, index);
  fixe(index, joueur);
  lastPads.sort((a, b) => ordre.indexOf(a.index) - ordre.indexOf(b.index));
}

// Un joueur ne garde qu'une manette
function fixe(index, joueur) {
  for (const [i, j] of choix) if (j === joueur) choix.delete(i);
  choix.set(index, joueur);
}

// Donne une manette au joueur j : la première, ou la suivante s'il en a déjà une. Son joueur d'avant prend celle de j, s'il y en a une
export function donneManette(j) {
  const n = lastPads.length;
  if (tactile && j === humains[0]) return false;
  if (!n) { // pas encore vue par le navigateur : la prochaine qui arrive sera pour j
    remetChoix([j]);
    return true;
  }
  const a = padOwner.indexOf(j);
  const b = (a + 1) % n;
  if (a === b) return false;
  const avant = padOwner.slice();
  if (a >= 0) avant[a] = avant[b];
  avant[b] = j;
  lastPads.forEach((g, p) => (avant[p] >= 0 ? fixe(g.index, avant[p]) : choix.delete(g.index)));
  plan();
  return true;
}

// Les choix, pour les retrouver la prochaine fois
export const choixManettes = () => [...choix.values()];
export function remetChoix(L) {
  choix = new Map(L.map((j, k) => [-1 - k, j]));
}

// Ce qui pilote un joueur : 'ecran', 'pad', 'zqsd', 'fleches'
export function commandesDe(j) {
  const L = [];
  if (tactile && j === humains[0]) L.push('ecran');
  if (padOwner.includes(j)) L.push('pad');
  if (!tactile && (humains.length < 3 || !L.length)) ['zqsd', 'fleches'].forEach((k, i) => keyOwner[i] === j && L.push(k));
  return L;
}

function keyPlayer(code) {
  for (let p = 0; p < 2; p++) if (KEYS[p][code]) return [keyOwner[p], KEYS[p][code]];
  return null;
}

// Écran de création : les champs et les boutons gardent le clavier, seul Échap reste au jeu
let libre = false;
export function setLibre(on) {
  libre = !!on;
  down.clear();
}

// src : 'key' (clavier) ou 'pad' (manette). L'écran de réglage de la manette n'écoute que le clavier.
// player : 0 à 3, −1 (touche commune) ou −2 (manette qui n'a pas encore de joueur)
function menuEvent(type, player, src = 'key', pad = -1) {
  menuQ.push({ type, player, src, pad });
}

export function attachInput(onAnyInput) {
  window.addEventListener('keydown', (e) => {
    // Les raccourcis du navigateur (Cmd ou Ctrl + touche) restent au navigateur
    if (e.metaKey || (e.ctrlKey && !e.altKey)) return;
    if (libre) {
      if (e.code === 'Escape' && !e.repeat) menuEvent('back', -1);
      return;
    }
    if (BLOCK.has(e.code)) e.preventDefault();
    onAnyInput?.();
    const k = keyPlayer(e.code);
    if (!e.repeat) {
      down.add(e.code);
      if (k) {
        latch[k[0]][k[1]] = 1;
        if (k[1] === 'u') latch[k[0]].j = 1;
      }
    }
    // Évènements de menu (Entrée valide pour tout le monde, comme avant d'être aussi « Lancer » pour J2)
    if (e.code === 'Enter' || e.code === 'NumpadEnter') {
      if (!e.repeat) menuEvent('ok', -1);
    } else if (k) {
      const [p, act] = k;
      const map = { l: 'left', r: 'right', u: 'up', d: 'down', a: 'ok', t: 'ok' };
      if (map[act] && ((act !== 'a' && act !== 't') || !e.repeat)) menuEvent(map[act], p);
    } else if (!e.repeat) {
      if (e.code === 'Escape' || e.code === 'Backspace') menuEvent('back', -1);
      else if (e.code === 'Tab') menuEvent('tab', -1);
      else if (e.key === 'm' || e.key === 'M') menuEvent('mute', -1);
    }
  });
  window.addEventListener('keyup', (e) => {
    down.delete(e.code);
    if (!libre && BLOCK.has(e.code)) e.preventDefault();
  });
  const release = () => {
    down.clear();
    for (const t of ACTS) touch[t] = 0;
  };
  window.addEventListener('blur', release);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) release();
  });
}

export function nextMenuEvent() {
  return menuQ.shift();
}

export function clearMenuEvents() {
  menuQ.length = 0;
}

// Appelée une fois par image : lit les manettes (quatre au plus)
export function pollPads() {
  // Dans un cadre intégré sans permission « gamepad », getGamepads() lève une erreur : on fait sans manette
  let pads = [];
  try {
    if (navigator.getGamepads) pads = Array.from(navigator.getGamepads()).filter((g) => g && g.connected);
    padsBlocked = false;
  } catch {
    pads = [];
    padsBlocked = true;
  }
  for (const g of pads) {
    if (ordre.includes(g.index)) continue;
    ordre.push(g.index);
    // Une manette qui arrive reprend le joueur d'une manette partie
    const parti = choix.has(g.index) ? undefined : [...choix.keys()].find((i) => !pads.some((q) => q.index === i));
    if (parti !== undefined) {
      choix.set(g.index, choix.get(parti));
      choix.delete(parti);
    }
  }
  if (!gel) ordre = ordre.filter((i) => pads.some((g) => g.index === i));
  pads.sort((a, b) => ordre.indexOf(a.index) - ordre.indexOf(b.index));
  lastPads = pads.slice(0, 4);
  plan();
  for (const i of etats.keys()) if (!lastPads.some((g) => g.index === i)) etats.delete(i);
  lastPads.forEach((g, p) => {
    let e = etats.get(g.index);
    if (!e) etats.set(g.index, (e = { h: blank(), m: {}, pm: {} }));
    for (const t of ACTS) e.h[t] = 0;
    readPad(g, e.h, e.m);
    for (const k in e.m) {
      if (e.m[k] && !e.pm[k]) menuEvent(k, padOwner[p], 'pad', g.index);
      e.pm[k] = e.m[k];
    }
  });
  return lastPads.length;
}

// Manettes vues à la dernière lecture, et accès refusé par la page qui contient le jeu
export const padsNow = () => lastPads;
export const padsAreBlocked = () => padsBlocked;
// État des menus de la manette p (bouton tenu ou non), pour les gestes « garder appuyé »
export const padMenuState = (p) => (lastPads[p] && etats.get(lastPads[p].index)?.m) || {};

// Touches du joueur p pour une image de la simulation
export function readPlayer(p) {
  const h = blank();
  for (const code of down) {
    const k = keyPlayer(code);
    if (k && k[0] === p) h[k[1]] = 1;
  }
  h.j = h.j || h.u;
  lastPads.forEach((g, i) => {
    if (padOwner[i] !== p) return;
    const e = etats.get(g.index);
    if (!e) return;
    croixTenue(g, e.m.left || e.m.right);
    for (const t of ACTS) h[t] = h[t] || e.h[t];
  });
  if (p === 0) for (const t of ACTS) h[t] = h[t] || touch[t];
  const L = latch[p];
  const pv = prev[p];
  const out = { ...h };
  for (const t of ACTS) {
    out['p' + t] = +((h[t] && !pv[t]) || L[t]);
    pv[t] = h[t];
    L[t] = 0;
  }
  return out;
}

// ---- Vibrations. fort et fin : les deux moteurs (0 à 1) ; ms : la durée.
// Une manette sans moteur, ou que le navigateur ne sait pas faire vibrer, est ignorée.
let vibrations = true;
export const setVibrations = (on) => { vibrations = !!on; };
export const isVibrations = () => vibrations;
export const peutVibrer = (g) => !!g?.vibrationActuator?.playEffect;

export function secoue(g, fort, fin, ms) {
  if (!vibrations || !peutVibrer(g)) return;
  try {
    g.vibrationActuator.playEffect('dual-rumble', { startDelay: 0, duration: ms, strongMagnitude: Math.min(1, fort), weakMagnitude: Math.min(1, fin) })?.catch?.(() => {});
  } catch {
    // effet refusé par le navigateur : tant pis
  }
}

// La manette du joueur p (0 à 3) vibre, s'il en a une
export function vibre(p, fort, fin, ms) {
  lastPads.forEach((g, i) => {
    if (padOwner[i] === p) secoue(g, fort, fin, ms);
  });
}

// Où le joueur p pousse (x, y de −1 à 1), sans toucher aux appuis en attente : pour la main de l'écran de choix
export function direction(p) {
  let x = 0;
  let y = 0;
  const ajoute = (h) => {
    x += (h.r ? 1 : 0) - (h.l ? 1 : 0);
    y += (h.d ? 1 : 0) - (h.u ? 1 : 0);
  };
  const h = blank();
  for (const code of down) {
    const k = keyPlayer(code);
    if (k && k[0] === p) h[k[1]] = 1;
  }
  ajoute(h);
  lastPads.forEach((g, i) => {
    if (padOwner[i] !== p) return;
    const s = stickDe(g);
    if (s) {
      x += s.x;
      y += s.y;
    } else {
      const m = etats.get(g.index)?.m || {};
      ajoute({ l: m.left, r: m.right, u: m.up, d: m.down });
    }
  });
  const m = Math.hypot(x, y);
  return m > 1 ? { x: x / m, y: y / m } : { x, y };
}

// La touche Entrée est du côté des flèches : elle agit pour qui les tient
export const joueurEntree = () => keyOwner[1];

export function touchPress(act) {
  touch[act] = 1;
  latch[0][act] = 1;
}

// Libellés des touches selon la disposition du clavier
export async function keyLabels() {
  const fr = (navigator.language || '').toLowerCase().startsWith('fr');
  const lab = { up: fr ? 'Z' : 'W', left: fr ? 'Q' : 'A', down: 'S', right: 'D', garde2: fr ? '=' : '/' };
  try {
    if (navigator.keyboard && navigator.keyboard.getLayoutMap) {
      const m = await navigator.keyboard.getLayoutMap();
      const g = (c, d) => (m.get(c) || d).toUpperCase();
      lab.up = g('KeyW', lab.up);
      lab.left = g('KeyA', lab.left);
      lab.down = g('KeyS', lab.down);
      lab.right = g('KeyD', lab.right);
      lab.garde2 = g('Slash', lab.garde2);
    }
  } catch {
    // libellés par défaut
  }
  return lab;
}
