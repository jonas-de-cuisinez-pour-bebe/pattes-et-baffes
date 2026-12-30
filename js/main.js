// Chef d'orchestre : écrans, boucle de jeu à pas fixe, événements du combat.

import { Allure } from './beau/allure.js';
import * as accueil from './accueil.js';
import { Sim, FPS } from './sim.js';
import { ROSTER, CUSTOM, allChars, palOf, nomDe, cleDe } from './roster.js';
import * as places from './places.js';
import * as av from './aventure.js';
import * as pt from './partie.js';
import * as nuage from './nuage.js';
import * as registre from './registre.js';
import { Foule } from './foule.js';
import { photosTrophees } from './trophee3d.js';
import { remplace, nettoie, fiche, MAX_PERSO, ESSAI } from './perso.js';
import * as creer from './creer.js';
import * as valise from './valise.js';
import { STAGES } from './stages.js';
import { createAI, aiInput } from './ai.js';
import { steer } from './ronde.js';
import { TEMPS } from './celebre.js';
import { View, makePortraits, PCOLORS, CPU_COLOR } from './render.js';
import { COULEUR } from './bossvues.js';
import * as input from './input.js';
import * as pads from './pads.js';
import * as audio from './audio.js';
import * as ui from './ui.js';
import { Chute, T as CHUTE } from './cine/chute.js';
import { Fete, T as FETE } from './cine/fete.js';

const STEP = 1 / FPS;
const STORE = 'pattes-et-baffes';
const touchDevice = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

const G = {
  screen: 'title',
  // Quatre places (voir places.js). stage : un niveau, ou 'hasard'
  sel: { cur: [0, 7, 4, 2], mode: [0, 2, -1, -1], locked: [false, false, false, false], tient: [-1, -1, -1, -1], avant: [0, 0, 0, 0], note: '', solo: false, duo: false, baston: null, stage: 'arene', items: true, equipes: false, eq: [0, 1, 0, 1] },
  noteT: 0,
  // Une main par humain : où elle est (en pixels), si elle a bougé depuis son dernier geste, si on la voit
  mains: [0, 1, 2, 3].map(() => ({ x: 0, y: 0, elan: 0, bouge: false, vue: true })),
  vueT: 0, // quand refaire les combattants en 3D (0 : rien à faire)
  selPads: 0,
  attend: -1, // la place qui attend une manette pour devenir humaine
  niveau: 'arene', // le niveau du combat, une fois le sort jeté
  // Écran de choix du niveau : tuile visée, heure d'ouverture, tirage au sort en cours
  accueil: 0, // le mode visé à l'accueil : 0 baston, 1 aventure, 2 les trophées
  accueilMode: 0, // le dernier des deux modes visés : Bas y revient depuis les trophées
  nivCur: 'arene',
  nivAt: 0,
  tirage: null,
  resChoice: 0,
  // Aventure : les étoiles gagnées, l'étape visée sur la carte, celle qu'on joue (−1 : aucune)
  etoiles: av.nettoieEtoiles(),
  etape: -1,
  partie: null, // l'aventure en cours (partie.js), jamais gardée : on la fait d'une traite
  avant: [], // les vies de chaque joueur au début du combat
  arret: null, // la question « quitter l'aventure ? » : { choix, at, oui }
  trophees: {},
  vitrine: [], // la collection affichée, et la case visée
  vitCur: 0,
  photos: {},
  film: null,
  sim: null,
  ai: [], // un par combattant, null pour un humain
  qui: [], // la place (0 à 3) de chaque combattant
  labels: null,
  phase: '',
  phaseT: 0,
  count: 0,
  paused: false,
  pauseChoice: 0,
  slowUntil: 0,
  time: 0,
  realT: 0,
  acc: 0,
  resultsAt: 0,
  pads: 0,
  // Création de perso : d'où on vient, case retouchée (-1 = nouveau), joueur qui l'a demandé
  creerI: -1,
  // Persos : leurs dates, la dernière liste vue, et ce qui est arrivé du compte sans pouvoir encore entrer (registre.js)
  dates: {},
  connus: [],
  attente: null,
  creerJ: 0,
  // Écran titre : 0 = Jouer, 1 = Crée ton perso, 2 = Manette
  // Écran Manette : d'où on vient, manette affichée, capture en cours, gestes « garder appuyé »
  padsFrom: 'title',
  padTab: 0,
  cap: null,
  lastCap: '',
  hold: { back: 0, start: 0 },
  padsSig: '',
  cardSig: '',
};
let view = null;

// ---- Préférences gardées dans ce navigateur
function loadPrefs() {
  try {
    return JSON.parse(localStorage.getItem(STORE) || '{}') || {};
  } catch {
    return {};
  }
}

const prefs = () => ({ cur: G.sel.cur, mode: places.modesBaston(G.sel), duo: G.sel.duo, stage: G.sel.stage, items: G.sel.items, equipes: G.sel.equipes, eq: G.sel.eq, aventure: G.etoiles, trophees: G.trophees, muted: audio.isMuted(), musique: audio.isMusic(), vibre: input.isVibrations(), manettes: input.choixManettes(), persos: CUSTOM.map((c) => c.traits), dates: G.dates });

function savePrefs() {
  try {
    localStorage.setItem(STORE, JSON.stringify(prefs()));
  } catch {
    // stockage indisponible : tant pis
  }
  nuage.range();
}

// Les persos du compte. En plein combat ou en pleine création, on attend le retour au menu : les numéros des cases changent
const mesPersos = () => ({ persos: CUSTOM.map((c) => c.traits), dates: G.dates });
const registreEntier = () => (G.attente ? registre.reunit(mesPersos(), G.attente) : mesPersos());
function persosDuCompte(d) {
  G.attente = registre.reunit(G.attente || { persos: [], dates: {} }, registre.nettoieRegistre(d));
  if (G.screen === 'title' || G.screen === 'select') faitEntrer();
}
function faitEntrer() {
  if (!G.attente) return;
  const avant = CUSTOM.map((c) => registre.empreinte(c.traits));
  const r = registreEntier();
  G.attente = null;
  G.dates = r.dates;
  const apres = r.persos.map(registre.empreinte);
  if (avant.join() === apres.join()) return;
  const cur = G.sel.cur.map((v) => {
    if (v < ROSTER.length) return v;
    const i = apres.indexOf(avant[v - ROSTER.length]);
    return i < 0 ? 0 : ROSTER.length + i;
  });
  remplace(r.persos);
  G.connus = r.persos; // déjà datés
  G.sel.cur = cur;
  persosChanges();
  if (G.screen === 'select') refreshSelect();
}

// La copie gardée dans le compte arrive après le démarrage : on réunit les deux
function duCompte(d) {
  const f = pt.fusionne({ etoiles: G.etoiles, trophees: G.trophees }, { etoiles: av.nettoieEtoiles(d?.etoiles), trophees: pt.nettoieTrophees(d?.trophees) });
  Object.assign(G, f);
  try {
    localStorage.setItem(STORE, JSON.stringify(prefs()));
  } catch {
    // le compte suffit
  }
  if (G.screen === 'carte') montreCarte();
  else if (G.screen === 'trophees') goTrophees(false);
}

function restore(d) {
  G.dates = registre.nettoieDates(d.dates);
  if (Array.isArray(d.persos)) remplace(d.persos.filter((t) => t && typeof t === 'object').map(nettoie));
  G.connus = CUSTOM.map((c) => c.traits);
  // Les anciennes préférences n'avaient que deux joueurs
  if (Array.isArray(d.cur)) d.cur.slice(0, 4).forEach((v, i) => {
    if (Number.isInteger(v) && v >= 0 && v < allChars().length) G.sel.cur[i] = v;
  });
  if (Number.isInteger(d.p2) && d.p2 >= 0 && d.p2 <= 3) G.sel.mode[1] = d.p2;
  if (places.valide(d.mode)) G.sel.mode = d.mode.slice();
  if (d.stage === ui.HASARD || STAGES.some((s) => s.id === d.stage)) G.sel.stage = d.stage;
  if (Array.isArray(d.manettes)) input.remetChoix([...new Set(d.manettes)].filter((j) => [0, 1, 2, 3].includes(j)));
  if (typeof d.items === 'boolean') G.sel.items = d.items;
  G.etoiles = av.nettoieEtoiles(d.aventure);
  G.trophees = pt.nettoieTrophees(d.trophees);
  if (typeof d.duo === 'boolean') G.sel.duo = d.duo;
  if (typeof d.equipes === 'boolean') G.sel.equipes = d.equipes;
  if (Array.isArray(d.eq) && d.eq.length === 4 && d.eq.every((v) => v === 0 || v === 1)) G.sel.eq = d.eq.slice();
  if (typeof d.muted === 'boolean') audio.setMuted(d.muted);
  if (typeof d.musique === 'boolean') audio.setMusic(d.musique);
  if (typeof d.vibre === 'boolean') input.setVibrations(d.vibre);
}

// ---- Écrans
function goTitle() {
  G.screen = 'title';
  faitEntrer();
  ui.setPadsIcon(false);
  view.setTitle();
  ui.show('title');
  ui.setTitleChoice(G.accueil);
  accueil.entre();
  ui.hideHUD();
  ui.setPauseButton(false);
  ui.setTouchVisible(false);
  audio.music('menu');
}

// Depuis l'accueil : 0 une baston à plusieurs, 1 l'aventure, 2 les trophées
function goMode(i) {
  audio.initAudio();
  if (accueil.passe()) return;
  G.accueil = i;
  ui.setTitleChoice(i);
  audio.sfx('hit', { k: 1 });
  accueil.depart(() => {
    if (i === 2) return goTrophees();
    places.versAventure(G.sel, i === 1);
    goSelect();
  });
}

function viseMode(i) {
  if (G.accueil === i || G.screen !== 'title') return;
  G.accueil = i;
  if (i < 2) G.accueilMode = i;
  ui.setTitleChoice(i);
  audio.sfx('move');
}

function goSelect() {
  G.etape = -1;
  G.partie = null;
  faitEntrer();
  G.screen = 'select';
  places.debut(G.sel, allChars().length);
  G.attend = -1;
  ui.show('select');
  ui.hideHUD();
  ui.setPauseButton(false);
  ui.setTouchVisible(false);
  ui.clearBanner();
  refreshSelect();
  for (const i of places.humains(G.sel)) placeMain(i);
  audio.music('menu');
}

// À deux, l'ordi reste gris ; à trois ou quatre, chaque place a sa couleur
// En équipes, des rouges contre des bleus, une nuance par allié
const NUANCES = [['#ff4545', '#b81d2c', '#ff7a4d'], ['#2f7bff', '#0f9fc9', '#5a55e0']];
// Aventure à deux : J2 est bleu, les adversaires non
const NUANCES_DUO = ['#6d7480', '#9a6a35'];
const couleurPlace = (S, i) => (places.parEquipes(S) ? NUANCES[S.eq[i]][places.actives(S).filter((k) => k < i && S.eq[k] === S.eq[i]).length % 3] : S.mode[i] > 0 && places.actives(S).length === 2 ? CPU_COLOR : PCOLORS[i]);

// Portrait d'une tenue : les teintes de secours ne sont photographiées que si quelqu'un les porte
function portrait(c, alt) {
  const k = cleDe(c, alt);
  if (!ui.aPortrait(k)) ui.ajoutePortraits(makePortraits([c], [Number(alt)]));
  return k;
}

// apercu : une main passe d'une case à l'autre ; la 3D attend qu'elle ralentisse
function refreshSelect(apercu = false) {
  const S = G.sel;
  // Une manette débranchée : son joueur devient un ordi
  G.selPads = G.pads;
  if (G.screen === 'select') {
    const H = places.humains(S);
    for (const i of H.slice(input.maxHumains(touchDevice))) {
      if (S.cur[i] >= allChars().length) S.cur[i] = 0;
      places.change(S, i, S.solo ? -1 : 2, true);
    }
  }
  input.setHumains(places.humains(S), touchDevice);
  const A = places.actives(S);
  ui.renderSelect({ ...S, A, vis: A.map((i) => couleurPlace(S, i)), mains: G.screen === 'select' });
  if (apercu) {
    G.vueT = G.realT + 0.1;
    return;
  }
  G.vueT = 0;
  view.setSelect(A.map((i) => ({ char: allChars()[S.cur[i]]?.id, alt: places.tenue(S, i), locked: S.locked[i] })), ui.bandeSelect(A));
}

// ---- Choix du niveau, une fois tous les combattants prêts
const REDUCED = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

function goNiveaux() {
  G.screen = 'niveaux';
  G.sel.locked = [true, true, true, true];
  G.nivCur = G.sel.stage;
  G.nivAt = G.realT;
  G.tirage = null;
  ui.show('select'); // affiché le temps de mesurer où placer les combattants
  refreshSelect(); // les combattants restent derrière
  ui.show('niveaux');
  ui.setPadsIcon(false);
  ui.renderNiveaux(G.nivCur, G.sel.items);
}

function quitNiveaux() {
  audio.sfx('back');
  if (G.tirage) {
    G.tirage = null;
    G.nivCur = ui.HASARD;
    return ui.renderNiveaux(G.nivCur, G.sel.items);
  }
  G.screen = 'select';
  ui.show('select');
  refreshSelect();
}

function nivVise(id) {
  if (G.tirage || id === G.nivCur) return;
  G.nivCur = id;
  audio.sfx('move');
  ui.renderNiveaux(id, G.sel.items);
}

// Au hasard, mais jamais deux fois de suite le même niveau
function auHasard() {
  const L = STAGES.filter((s) => s.id !== G.niveau || !G.sim);
  return L[Math.floor(Math.random() * L.length)].id;
}

function nivChoix(id) {
  if (G.tirage || G.screen !== 'niveaux') return;
  G.nivCur = id;
  if (id === ui.OBJETS) {
    G.sel.items = !G.sel.items;
    audio.sfx('move');
    savePrefs();
    return ui.renderNiveaux(id, G.sel.items);
  }
  G.sel.stage = id;
  if (id !== ui.HASARD) {
    audio.sfx('go');
    return startFight(id);
  }
  const but = auHasard();
  if (REDUCED) {
    audio.sfx('go');
    return startFight(but);
  }
  // Le sort : la lumière saute de niveau en niveau, de plus en plus lentement, et s'arrête sur le bon
  const sauts = [];
  let t = G.realT;
  const n = 12;
  let avant = -1;
  for (let i = 0; i < n; i++) {
    let k = STAGES.findIndex((s) => s.id === but);
    if (i < n - 1) do k = Math.floor(Math.random() * STAGES.length);
    while (k === avant || (i === n - 2 && STAGES[k].id === but));
    avant = k;
    sauts.push({ id: STAGES[k].id, t });
    t += 0.06 + 0.14 * (i / n) ** 2;
  }
  G.tirage = { sauts, i: -1, but, fin: sauts[n - 1].t + 0.75 };
}

function updateTirage() {
  const T = G.tirage;
  if (!T) return;
  while (T.i < T.sauts.length - 1 && G.realT >= T.sauts[T.i + 1].t) {
    T.i++;
    const der = T.i === T.sauts.length - 1;
    G.nivCur = T.sauts[T.i].id;
    ui.renderNiveaux(G.nivCur, G.sel.items, true, der);
    audio.sfx(der ? 'go' : 'move');
  }
  if (G.realT >= T.fin) {
    G.tirage = null;
    startFight(T.but);
  }
}

function niveauxEvent(ev) {
  if (ev.type === 'back') return quitNiveaux();
  if (G.tirage) return;
  if (ev.type === 'ok' || ev.type === 'start') {
    // Un court délai : marteler Frappe à l'écran d'avant ne choisit pas le niveau à ta place
    if (G.realT - G.nivAt > 0.35) nivChoix(G.nivCur);
  } else if (ev.type === 'tab') nivChoix(ui.OBJETS);
  else if (ev.type === 'left' || ev.type === 'right' || ev.type === 'up' || ev.type === 'down') nivVise(ui.voisinNiveau(G.nivCur, ev.type));
}

function startFight(niveau = G.sel.stage === ui.HASARD ? auHasard() : G.sel.stage) {
  const S = G.sel;
  G.etape = -1;
  G.partie = null;
  G.niveau = niveau;
  G.qui = places.actives(S);
  G.sim = new Sim(G.qui.map((i) => ({ char: allChars()[S.cur[i]].id, alt: places.tenue(S, i), cpu: S.mode[i], team: places.parEquipes(S) ? S.eq[i] : undefined })), {
    stocks: 3, seed: (Math.random() * 2 ** 31) | 0, stage: niveau, items: S.items,
  });
  G.ai = G.qui.map((i) => (S.mode[i] ? createAI(S.mode[i]) : null));
  G.turn = G.qui.map(() => ({}));
  input.setHumains(places.humains(S), touchDevice);
  G.labels = G.qui.map((i) => ({ label: places.etiquette(S, i), color: couleurPlace(S, i) }));
  lanceCombat(niveau);
}

// ---- Aventure
// Toujours depuis le premier monde, et d'une traite : la carte montre le chemin, on n'y choisit rien
const joueurs = () => places.actives(G.sel).map((i) => allChars()[G.sel.cur[i]]);
const finie = (p) => !p || pt.perdue(p) || p.etape >= av.ETAPES.length;
const enCours = () => !finie(G.partie) && G.partie.lancee;

function goCarte() {
  G.screen = 'carte';
  G.etape = -1;
  G.nivAt = G.realT;
  if (finie(G.partie)) G.partie = pt.nouvelle(joueurs().length);
  G.sel.locked = [true, true, true, true];
  ui.hideHUD();
  ui.setPauseButton(false);
  ui.setTouchVisible(false);
  ui.show('select'); // le temps de mesurer où placer les combattants
  refreshSelect();
  ui.show('carte');
  ui.setPadsIcon(false);
  montreCarte();
  audio.music('menu');
}

function montreCarte() {
  const L = joueurs();
  ui.renderCarte({
    etoiles: G.etoiles, duo: L.length > 1, partie: G.partie, enCours: enCours(),
    vies: L.map((c, i) => ({ nom: c.name, key: portrait(c, 0), n: G.partie.vies[i] })),
  });
}

function carteGo() {
  if (G.screen !== 'carte') return;
  audio.sfx('go');
  startEtape();
}

function carteEvent(ev) {
  if (ev.type === 'back') return sortCarte();
  if ((ev.type === 'ok' || ev.type === 'start') && G.realT - G.nivAt > 0.35) carteGo();
}

// Quitter la carte arrête l'aventure
function sortCarte() {
  if (enCours()) return demandeArret(goSelect);
  audio.sfx('back');
  goSelect();
}

// ---- Rien ne fait sortir d'une aventure commencée sans cette question. « Continuer » est choisi d'avance et
// Retour referme : pour quitter, il faut aller sur « Quitter » exprès. combat : on ne perd que le combat en cours
function demandeArret(oui, combat = false) {
  if (G.arret) return;
  G.arret = { choix: 0, at: G.realT, oui };
  audio.sfx('back');
  ui.showArret({ combat, etape: G.partie.etape + 1, total: av.ETAPES.length, duo: joueurs().length > 1 });
}

function repondArret(quitte) {
  const a = G.arret;
  // Un court délai : marteler un bouton ne répond pas à la question
  if (!a || G.realT - a.at < 0.5) return;
  G.arret = null;
  ui.cacheArret();
  if (quitte) return a.oui();
  audio.sfx('ok');
  if (G.paused) setPaused(false); // « Continuer le combat » le relance
}

function arretEvent(ev) {
  if (['left', 'right', 'up', 'down', 'tab'].includes(ev.type)) {
    G.arret.choix = 1 - G.arret.choix;
    ui.setArretChoice(G.arret.choix);
    audio.sfx('move');
  } else if (ev.type === 'ok') repondArret(G.arret.choix === 1);
  else if (ev.type === 'back' || ev.type === 'start') repondArret(false);
}

// L'étape où en est l'aventure ; à terre, cela coûte un continue
function startEtape() {
  const S = G.sel;
  const A = places.actives(S);
  const J = joueurs();
  if (finie(G.partie)) G.partie = pt.nouvelle(J.length);
  pt.repart(G.partie).lancee = true;
  const k = G.partie.etape;
  const E = av.ETAPES[k];
  const vies = G.partie.vies.slice();
  G.avant = vies;
  G.etape = k;
  G.niveau = E.stage;
  const L = av.combattants(k, A.map((i, j) => ({ char: J[j].id, alt: places.tenue(S, i), stocks: vies[j] })));
  G.qui = L.map((_, i) => i);
  G.sim = new Sim(L, { seed: (Math.random() * 2 ** 31) | 0, stage: E.stage, items: G.sel.items });
  G.ai = L.map((c) => (c.cpu ? createAI(c.cpu) : null));
  G.turn = L.map(() => ({}));
  input.setHumains(A, touchDevice);
  const n = A.length;
  const seul = L.length === n + 1;
  G.labels = L.map((c, i) => (i < n ? { label: `J${i + 1}`, color: PCOLORS[i], max: pt.VIES } : { label: c.char.startsWith('boss-') ? 'BOSS' : seul ? 'ORDI' : `ORDI ${i - n + 1}`, color: c.char.startsWith('boss-') ? '#7a3fe0' : (n > 1 ? NUANCES_DUO : NUANCES[1])[i - n] }));
  lanceCombat(E.stage);
}

// Une vie perdue compte tout de suite : abandonner le combat ne la rend pas
function noteVies() {
  if (G.partie && G.phase === 'play') G.partie.vies = G.partie.vies.map((_, i) => Math.max(0, G.sim.fighters[i].stocks));
}

const sac = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;
// Fin d'une étape : les étoiles, et la suite
function finEtape(W) {
  const k = G.etape;
  const p = G.partie;
  const J = joueurs();
  const duo = J.length > 1;
  if (!W || W.team !== 0) {
    if (pt.perdue(p)) return { title: 'Game over', sub: `Plus de vies, plus de continues. Il faut repartir de l’étape 1.`, boutons: ['Recommencer', 'La carte', 'Autre combattant'] };
    const r = pt.reste(p);
    return { title: 'Continuer ?', sub: `Plus de vies ! Un continue ${duo ? 'vous en rend cinq chacun' : 't’en rend cinq'}, à la même étape. Il en reste ${r}.`, boutons: ['Continuer', 'La carte', 'Arrêter'] };
  }
  const n = pt.etoilesDe(J.map((_, i) => G.avant[i] - G.sim.fighters[i].stocks));
  G.etoiles[k] = Math.max(G.etoiles[k], n);
  p.etape = k + 1;
  p.vies = p.vies.map((v) => Math.max(1, v)); // celui qui est tombé revient avec une vie
  const reste = duo ? `Vies : ${J.map((c, i) => `${c.name} ${p.vies[i]}`).join(', ')}.` : `Il te reste ${sac(p.vies[0], 'vie')}.`;
  return { title: `Étape ${k + 1} réussie !`, sub: `${ui.etoiles(n)} en ${fmtTime(G.sim.frame / FPS)}. ${reste}`, boutons: ['Étape suivante', 'La carte', 'Arrêter'] };
}

// Ce que font les trois boutons des résultats
function suite(i) {
  if (i === 2 && G.etape >= 0 && enCours()) return demandeArret(goSelect);
  audio.sfx(i ? 'ok' : 'go');
  if (i === 2) return goSelect();
  if (G.etape < 0) return i ? goNiveaux() : startFight();
  if (i) return goCarte();
  startEtape(); // la suivante, la même avec un continue, ou la première
}

// ---- Les cinématiques de l'aventure (js/cine) : la chute au game over, la fête à la fin
const finAventure = () => G.partie && G.etape === av.ETAPES.length - 1 && G.sim.fighters[G.sim.winner]?.team === 0;
const finPartie = () => G.partie && G.etape >= 0 && G.sim.fighters[G.sim.winner]?.team !== 0 && pt.perdue(G.partie);
const FILMS = {
  chute: { T: CHUTE, bruits: ['pluie', 'foudre'], saute: CHUTE.TITRE - 0.06 },
  victoire: { T: FETE, bruits: ['foule', 'artifice'], saute: FETE.BOUM - 0.06 },
};
// Dès la fin du combat, on charge les sons du film qui vient
function prepareFilm() {
  const nom = finAventure() ? 'victoire' : finPartie() ? 'chute' : null;
  if (nom) audio.precharge(nom, FILMS[nom].bruits);
  else audio.precharge('gagne', ['foule']);
}

function goFilm(nom) {
  const J = joueurs();
  const F = G.sim.fighters;
  const heros = J.map((d, i) => ({ char: d.id, alt: F[i].alt, def: d }));
  const E = F[G.sim.winner]?.team ? F[G.sim.winner] : F.find((f) => f.team !== 0);
  const ennemi = { char: E.c.id, alt: E.alt, def: E.c };
  const fin = finEtape(F[G.sim.winner]);
  let montre;
  let metal;
  if (nom === 'victoire') {
    const c = G.partie.continues;
    for (const [i, d] of J.entries()) if (J.findIndex((o) => pt.cleDe(o) === pt.cleDe(d)) === i) metal = pt.gagne(G.trophees, d, c, Date.now());
    montre = () => {
      ui.showSacre({ metal, nom: J.map((d) => d.name).join(' et '), duo: J.length > 1, continues: c });
      ui.setSacreChoice(0);
    };
  } else montre = () => {
    ui.showChute(fin.sub);
    ui.setChuteChoice(0);
  };
  savePrefs();
  G.screen = 'film';
  ui.show(null);
  ui.hideHUD();
  ui.clearBanner();
  ui.setPauseButton(false);
  ui.setTouchVisible(false);
  ui.setPadsIcon(false);
  ui.setFilm(true);
  audio.music(null);
  const S = FILMS[nom];
  const f = (G.film = { nom, montre, choix: 0, pret: false, vu: false, n: 0 });
  const o = { son: audio.film, calme: REDUCED };
  try {
    view.setFilm(nom === 'victoire' ? new Fete(view, heros, ennemi, metal, o) : new Chute(view, heros, ennemi, o));
  } catch (err) {
    // La carte graphique n'en veut pas : on montre au moins la fin
    console.error(err);
    view.setFilm(null);
    f.pret = f.vu = true;
    return montre();
  }
  const film = view.film;
  const attente = new Promise((r) => { setTimeout(r, 3500); });
  Promise.race([Promise.all([film.prepare(), audio.precharge(nom, S.bruits)]), attente]).then(() => {
    if (G.film !== f) return;
    f.pret = true;
    if (nom === 'chute') audio.film('pluie');
    if (REDUCED) {
      // Animations réduites : droit à la dernière scène
      sauteFilm();
      return sauteFilm();
    }
    audio.musiqueFilm(nom);
  });
}

// Tant que le film n'est pas prêt, l'écran reste noir ; ensuite il suit l'heure de la musique
function dtFilm(dt) {
  const f = G.film;
  const film = view.film;
  if (!film || !f.pret) return film ? 0 : dt;
  const h = f.vu ? null : audio.heureFilm(f.nom);
  if (h === null || h < 0) return dt;
  const d = h - film.T;
  if (d < -0.7) return dt; // la musique vient d'être coupée puis remise
  if (d > 0.7) {
    film.vise(h);
    return dt;
  }
  return Math.max(0, dt + Math.max(-0.006, Math.min(0.006, d * 0.2)));
}

function updateFilm() {
  const f = G.film;
  const t = view.film ? view.film.T : 0;
  const { T } = FILMS[f.nom];
  if (!f.vu) ui.setPasser(f.pret && t > 1 && t < T.FIN - 2);
  if (!f.vu && f.pret && t >= T.FIN) {
    f.vu = true;
    f.at = G.realT;
    ui.setPasser(false);
    f.montre();
  }
  // La foule ne se tait pas : elle repart toutes les huit secondes
  if (f.nom === 'victoire' && t > T.BOUM + 6 + f.n * 8) audio.film('foule', { feux: f.n++ % 2 === 0 });
}

function sauteFilm() {
  const f = G.film;
  if (!f?.pret || f.vu || !view.film) return;
  const S = FILMS[f.nom];
  const t = view.film.T < S.saute ? S.saute : S.T.FIN - 0.05;
  view.film.vise(t);
  audio.musiqueFilm(f.nom, t);
}

function quitteFilm() {
  audio.finBruits();
  view.setFilm(null);
  view.showStage('arene');
  ui.setFilm(false);
  G.film = null;
}

function chuteSuite(i) {
  quitteFilm();
  suite(i);
}

function sacreSuite(i) {
  quitteFilm();
  if (i === 0) {
    audio.sfx('ok');
    const cle = pt.cleDe(joueurs()[0]);
    goTrophees();
    const k = G.vitrine.findIndex((v) => v.cle === cle);
    if (k >= 0) vitrineVise(k);
  } else if (i === 1) {
    audio.sfx('ok');
    goSelect();
  } else {
    audio.sfx('back');
    goTitle();
  }
}

function filmEvent(ev) {
  const f = G.film;
  if (!f.vu) {
    if ((ev.type === 'ok' || ev.type === 'start') && view.film?.T > 0.8) sauteFilm();
    return;
  }
  if (G.realT - (f.at || 0) < 0.8) return;
  const chute = f.nom === 'chute';
  if (['left', 'right', 'up', 'down'].includes(ev.type)) {
    f.choix = (f.choix + (ev.type === 'left' || ev.type === 'up' ? 2 : 1)) % 3;
    chute ? ui.setChuteChoice(f.choix) : ui.setSacreChoice(f.choix);
    audio.sfx('move');
  } else if (ev.type === 'ok' || ev.type === 'start') chute ? chuteSuite(f.choix) : sacreSuite(f.choix);
  else if (ev.type === 'back') chute ? chuteSuite(1) : sacreSuite(2);
}

// ---- La collection de trophées : les huit animaux, puis les persos créés qui en ont un
function goTrophees(neuf = true) {
  G.screen = 'trophees';
  if (neuf) G.vitCur = 0;
  G.nivAt = G.realT;
  const T = G.trophees;
  const L = ROSTER.map((c) => ({ cle: c.id, def: c }));
  for (const k in T) if (T[k].traits) L.push({ cle: k, def: fiche(T[k].traits, 'T') });
  G.vitrine = L.map((o) => ({ ...o, t: T[o.cle] || null, metal: T[o.cle] ? pt.meilleur(T[o.cle]) : null }));
  // Le premier gagné d'abord sous les yeux
  if (neuf) G.vitCur = Math.max(0, G.vitrine.findIndex((v) => v.metal));
  const id = (v) => `${v.cle}/${v.metal}`;
  const manque = G.vitrine.filter((v) => v.metal && !G.photos[id(v)]);
  if (manque.length) Object.assign(G.photos, photosTrophees(manque.map((v) => ({ cle: id(v), def: v.def, metal: v.metal }))));
  ui.show('trophees');
  ui.hideHUD();
  ui.setPadsIcon(false);
  ui.renderTrophees(G.vitrine.map((v) => ({ nom: v.def.name, metal: v.metal, t: v.t, photo: v.metal ? G.photos[id(v)] : null, key: v.def.traits ? null : v.cle })));
  montreVitrine();
  audio.music('menu');
}

function montreVitrine() {
  const v = G.vitrine[G.vitCur];
  view.setVitrine(v.metal ? { def: v.def, metal: v.metal } : null, ui.viseTrophee(G.vitCur, { nom: v.def.name, metal: v.metal, t: v.t }));
}

function vitrineVise(i) {
  if (i === G.vitCur || !G.vitrine[i]) return;
  G.vitCur = i;
  audio.sfx('move');
  montreVitrine();
}

function sortTrophees() {
  audio.sfx('back');
  goTitle();
}

function tropheesEvent(ev) {
  if (ev.type === 'back') return sortTrophees();
  if (['left', 'right', 'up', 'down'].includes(ev.type)) vitrineVise(ui.voisinTrophee(G.vitCur, ev.type));
}

// Le combat est prêt (G.sim, G.ai, G.labels) : on passe à l'écran
function lanceCombat(niveau) {
  input.geler();
  G.foule = new Foule();
  audio.prechargeFoule(G.sim.fighters.map((f) => f.c.id));
  view.setFight(G.sim, G.labels);
  ui.setupHUD(G.sim, G.labels);
  ui.show(null);
  ui.setPadsIcon(false);
  ui.setPauseButton(true);
  ui.setTouchVisible(touchDevice);
  ui.setThrowButton(false);
  G.screen = 'fight';
  G.phase = 'count';
  G.phaseT = 0;
  G.count = 0;
  entreeBoss();
  G.paused = false;
  G.slowUntil = 0;
  G.acc = 0;
  audio.music(['volcan', 'foret', 'planete', 'prince', 'noel', 'mars', 'jungle', 'plage', 'montagne', 'nuit'].includes(niveau) ? niveau : niveau === 'piscine' ? 'plage' : 'fight');
  savePrefs();
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
}

function goResults() {
  const sim = G.sim;
  const w = sim.winner;
  G.screen = 'results';
  G.resultsAt = G.realT;
  G.resChoice = 0;
  ui.setResultChoice(0);
  ui.hideHUD();
  ui.setPauseButton(false);
  ui.setTouchVisible(false);
  ui.setPadsIcon(false);
  const F = sim.fighters;
  const W = w >= 0 ? F[w] : null;
  // Classement : le dernier debout, puis ceux qui ont tenu le plus longtemps
  const eq = new Set(F.map((f) => f.team)).size < F.length;
  const gagne = (f) => !!W && f.team === W.team;
  const rang = (f) => 1 + F.filter((o) => o !== f && (o === W || (f !== W && o.outF > f.outF))).length;
  const autres = F.filter((f) => f !== W).sort((a, b) => b.outF - a.outF);
  // La fête a lieu dans le monde du combat : un niveau tout neuf, sans combattants, où le décor continue de vivre
  G.monde = mondeVide(sim.stage.id);
  view.setResults(W && { char: W.c.id, alt: W.alt }, autres.map((f) => ({ char: f.c.id, alt: f.alt, gagne: gagne(f) })), G.monde);
  G.fete = -1;
  const name = (f) => nomDe(f.c, f.alt);
  const stat = (key, fmt, lowWins = false) => {
    const vals = F.map((f) => f.stats[key]);
    const top = lowWins ? Math.min(...vals) : Math.max(...vals);
    const best = vals.filter((v) => v === top).length === 1 ? vals.indexOf(top) : -1; // un seul meilleur, sinon personne
    return { vals: vals.map(fmt), best };
  };
  const pct = (v) => `${Math.round(v)} %`;
  const n = (v) => String(v);
  const rows = [
    ...(G.etape >= 0 ? [] : eq ? [{ label: 'Équipe', vals: F.map((f) => (f.team ? 'Bleue' : 'Rouge')), best: -1 }] : F.length > 2 ? [{ label: 'Place', vals: F.map((f) => (rang(f) === 1 ? '1er' : `${rang(f)}e`)), best: w }] : []),
    { label: 'Éjections', ...stat('kos', n) },
    { label: 'Vies perdues', ...stat('falls', n, true) },
    { label: 'Dégâts infligés', ...stat('dealt', pct) },
    { label: 'Dégâts reçus', ...stat('taken', pct, true) },
    { label: 'Pourcentage max', ...stat('maxPct', pct, true) },
    { label: 'Chutes toutes seules', ...stat('sds', n, true) },
  ];
  const fin = G.etape >= 0 ? finEtape(W) : null;
  if (fin) savePrefs();
  ui.showResults({
    boutons: fin?.boutons,
    title: fin ? fin.title : W && eq ? `L’équipe ${places.EQUIPES[W.team]} gagne\u00a0!` : W ? `Victoire de ${name(W)}\u00a0!` : 'Égalité !',
    sub: fin ? fin.sub : W && eq ? `${F.filter(gagne).map((f) => G.labels[f.idx].label).join(' et ')} l’emporte${F.filter(gagne).length > 1 ? 'nt' : ''} en ${fmtTime(sim.frame / FPS)}.` : W ? `${G.labels[w].label} gagne avec ${W.stocks} vie${W.stocks > 1 ? 's' : ''} restante${W.stocks > 1 ? 's' : ''}, en ${fmtTime(sim.frame / FPS)}.` : 'Les derniers sont tombés en même temps.',
    players: F.map((f, i) => ({ label: G.labels[i].label, color: G.labels[i].color, key: portrait(f.c, f.alt), main: palOf(f.c, f.alt).main })),
    rows,
  });
  view.fete.place = ui.placeLibre();
  audio.music(W ? 'gagne' : 'menu');
  if (W) {
    audio.acclame();
    ui.banner(eq && W.team !== undefined && G.etape < 0 ? `Les ${places.EQUIPES[W.team]}s !` : `${name(W)} !`, 'fete', 1900);
  }
}

// Les niveaux dont les habitants peuvent continuer leur vie pendant la fête : aucun ne vient gêner les danseurs
const VIVANTS = new Set(['jungle', 'montagne', 'mars']);
function mondeVide(stage) {
  const M = new Sim([{ char: 'renard' }, { char: 'renard' }], { stage, seed: 7 });
  for (const f of M.fighters) { f.stocks = 0; f.state = 'out'; }
  M.vit = VIVANTS.has(stage);
  return M;
}

// La danse suit la musique : on compte les temps, et on se recale doucement sur ce qu'on entend
function updateFete(dt) {
  G.fete += dt / TEMPS;
  const p = audio.heureFilm('gagne');
  if (p !== null) {
    const e = p / TEMPS - 1 - G.fete;
    G.fete += (e - Math.round(e)) * Math.min(1, dt * 8);
  }
  view.avanceFete(G.fete, dt);
  if (!G.monde.vit) return 1;
  G.acc = Math.min(G.acc + dt, 3 * STEP);
  while (G.acc >= STEP) { G.monde.step([]); G.acc -= STEP; }
  return G.acc / STEP;
}

function fmtTime(s) {
  const m = Math.floor(s / 60);
  const r = Math.round(s % 60);
  return m ? `${m} min ${String(r).padStart(2, '0')}` : `${r} s`;
}

// ---- Pause
function setPaused(on) {
  if (G.screen !== 'fight' || G.phase === 'end' || G.arret) return;
  G.paused = on;
  G.pauseChoice = 0;
  ui.setPauseVisible(on);
  ui.setPauseChoice(0);
  if (!on && document.activeElement && document.activeElement.blur) document.activeElement.blur();
}

// ---- Sélection : chaque humain a une main qui pose des jetons sur les combattants
// La main p au-dessus de sa case (un peu décalée, pour qu'on les voie toutes)
function placeMain(p) {
  const c = ui.centreCarte(G.sel.cur[p]);
  const m = G.mains[p];
  if (c) {
    m.x = c.x + (p % 2 ? 16 : -8);
    m.y = c.y + (p > 1 ? 18 : 0);
  }
  m.elan = 0;
  m.bouge = false;
  m.vue = !touchDevice || input.commandesDe(p).includes('pad');
}

function note(texte) {
  G.sel.note = texte;
  G.noteT = G.realT + 3.5;
}

function apresGeste(son) {
  audio.sfx(son);
  refreshSelect();
  savePrefs();
}

// Humain, ordi (niveau 1 à 3) ou personne. En aventure : un deuxième joueur, ou non
function changePlace(p, v) {
  const S = G.sel;
  const avant = S.mode[p];
  const possible = places.humains(S).length < input.maxHumains(touchDevice);
  if (!places.change(S, p, v, possible)) {
    if (v !== 0 || avant === 0) return;
    G.attend = p;
    note(touchDevice ? 'Pour un humain de plus, branche une manette' : `Appuie sur un bouton de la manette : elle sera pour J${p + 1}`);
    return apresGeste('back');
  }
  G.sel.note = '';
  G.attend = -1;
  if (S.solo) S.duo = v === 0;
  if (avant < 0) S.cur[p] = places.libre({ ...S, mode: S.mode.map((m, i) => (i === p ? -1 : m)) }, ROSTER.length);
  if (avant < 0 && S.equipes && !S.solo) S.eq[p] = +(places.actives(S).filter((i) => i !== p && S.eq[i]).length < places.actives(S).length / 2); // la moins nombreuse
  apresGeste('move');
  if (v === 0) placeMain(p);
}

function versNiveaux() {
  if (!places.prets(G.sel) || !places.campsPrets(G.sel)) return;
  audio.sfx('ok');
  if (G.sel.solo) goCarte();
  else goNiveaux();
}

// La main p appuie sur ce qu'elle a dessous. pointeur : à la souris ou au doigt
function agit(p, z, pointeur = false) {
  const S = G.sel;
  const m = G.mains[p];
  const bouge = m.bouge;
  m.bouge = false;
  const t = places.enMain(S, p);
  switch (z?.type) {
    case 'mode': return changePlace(z.p, z.v);
    case 'plus': return changePlace(z.p, S.solo ? 0 : 2);
    case 'moins': return changePlace(z.p, -1);
    case 'go': return versNiveaux();
    case 'accueil':
      audio.sfx('back');
      return goTitle();
    case 'equipes':
      S.equipes = !S.equipes;
      if (S.equipes) places.formeEquipes(S);
      return apresGeste('move');
    case 'camp':
      S.eq[z.p] = 1 - S.eq[z.p];
      return apresGeste('move');
    case 'valise': return goValise();
    case 'aide': return goAide();
    case 'manette':
      if (!input.donneManette(z.p)) return;
      if (input.padsNow().length) {
        placeMain(z.p);
        note(`J${z.p + 1} joue à la manette`);
      } else note(`Appuie sur un bouton de la manette : elle sera pour J${z.p + 1}`);
      return apresGeste('ok');
    case 'retoucher': return goCreer(z.n - ROSTER.length, Math.max(0, places.actives(S).find((i) => S.cur[i] === z.n) ?? p));
    case 'bouton': return z.el.click();
    case 'fiche':
      if (t === z.p && t !== p) places.repose(S, p);
      else if (!places.prend(S, p, z.p)) return;
      return apresGeste('move');
    case 'jeton':
    case 'carte': {
      if (t < 0 && z.type === 'jeton' && z.i !== p && places.prend(S, p, z.i)) return apresGeste('move');
      if (t < 0 && z.n === S.cur[p]) {
        // Déjà posé ici : sans avoir bougé, on enchaîne ; en y revenant, on reprend son jeton
        if (!bouge && !pointeur) return versNiveaux();
        if (!bouge) return;
        places.prend(S, p, p);
        return apresGeste('move');
      }
      if (t < 0) places.prend(S, p, p);
      const qui = places.enMain(S, p);
      if (!allChars()[z.n]) {
        places.repose(S, p);
        return goCreer(-1, qui);
      }
      places.pose(S, p, z.n);
      S.note = '';
      return apresGeste('ok');
    }
    default:
      if (!pointeur) versNiveaux();
  }
}

// Clic ou toucher : c'est la main du joueur 1
function clic(z, x, y, doigt) {
  audio.initAudio();
  const m = G.mains[0];
  if (Math.hypot(x - m.x, y - m.y) > 12) m.bouge = true;
  m.x = x;
  m.y = y;
  m.vue = !doigt;
  agit(0, z, true);
}

function sourisBouge(x, y) {
  if (G.screen !== 'select') return;
  const m = G.mains[0];
  m.x = x;
  m.y = y;
  m.bouge = true;
  m.vue = true;
}

// Une fois par image : les mains avancent, et montrent ce qu'elles survolent
function majMains(dt) {
  const S = G.sel;
  const H = places.humains(S);
  const W = window.innerWidth;
  const h = window.innerHeight;
  let survol = false;
  for (const p of H) {
    const m = G.mains[p];
    const d = input.direction(p);
    if (d.x || d.y) {
      // Départ doux pour viser juste, puis pleine vitesse
      m.elan = Math.min(1, m.elan + dt * 3.6);
      const v = Math.max(420, Math.min(1150, W * 0.8)) * (0.4 + 0.6 * m.elan);
      m.x = Math.max(6, Math.min(W - 14, m.x + d.x * v * dt));
      m.y += d.y * v * dt;
      if (m.y > h - 40 && d.y > 0) ui.defile(d.y * v * dt);
      if (m.y < 40 && d.y < 0) ui.defile(d.y * v * dt);
      m.y = Math.max(6, Math.min(h - 14, m.y));
      m.bouge = true;
      m.vue = true;
    } else m.elan = 0;
    if (!m.vue) continue;
    const z = ui.sous(m.x, m.y);
    m.zone = z;
    // Le combattant survolé avec un jeton en main se montre tout de suite
    const t = places.enMain(S, p);
    if (t >= 0 && (z?.type === 'carte' || z?.type === 'jeton') && S.cur[t] !== z.n && allChars()[z.n]) {
      S.cur[t] = z.n;
      survol = true;
    }
  }
  if (survol) {
    audio.sfx('move');
    refreshSelect(true);
  }
  ui.montreMains(H.map((p) => ({ p, ...G.mains[p], jeton: places.enMain(S, p) })), S);
}

// Une manette sans joueur appuie sur un bouton : elle prend la première place qui n'est pas à un humain
function rejoint(ev) {
  const S = G.sel;
  const p = S.mode.findIndex((m, i) => m !== 0 && (!S.solo || i === 1));
  if (p < 0) return;
  if (S.mode[p] < 0) S.cur[p] = places.libre(S, ROSTER.length);
  places.change(S, p, 0, true);
  if (S.solo) S.duo = true;
  input.placeManette(ev.pad, p, places.humains(S), touchDevice);
  note(`J${p + 1} entre dans la partie !`);
  apresGeste('ok');
  placeMain(p);
}

function selectEvent(ev) {
  const S = G.sel;
  if (ev.player === -2) {
    if (ev.type === 'ok' || ev.type === 'start') rejoint(ev);
    return;
  }
  if (ev.type === 'start') return versNiveaux();
  if (ev.type === 'back') {
    // Le jeton d'un ordi retourne à sa place, puis on reprend le sien ; le joueur 1 finit par revenir à l'accueil
    const p = ev.player < 0 ? places.humains(S).find((i) => S.tient[i] >= 0) ?? places.humains(S).reverse().find((i) => S.locked[i]) ?? 0 : ev.player;
    if (places.repose(S, p) || places.prend(S, p, p)) {
      G.mains[p].bouge = false;
      return apresGeste('back');
    }
    if (p > 0) return;
    audio.sfx('back');
    return goTitle();
  }
  if (ev.type !== 'ok') return;
  const p = ev.player < 0 ? input.joueurEntree() : ev.player;
  const m = G.mains[p];
  m.vue = true;
  agit(p, ui.sous(m.x, m.y));
}

// ---- Création de perso
function goCreer(i = -1, joueur = 0) {
  if (i < 0 && CUSTOM.length >= MAX_PERSO) i = CUSTOM.length - 1;
  G.creerI = i;
  G.creerJ = joueur;
  G.screen = 'creer';
  audio.sfx('ok');
  ui.setPadsIcon(false);
  ui.show('creer');
  input.setLibre(true);
  creer.ouvre(i >= 0 ? CUSTOM[i].traits : null);
}

function sortCreer() {
  creer.ferme();
  input.setLibre(false);
  view.oublie(`perso${ESSAI}v`);
  goSelect();
}

// ---- Mes persos : les emporter dans un autre navigateur
function goValise() {
  G.screen = 'valise';
  audio.sfx('ok');
  ui.setPadsIcon(false);
  ui.show('valise');
  input.setLibre(true);
  valise.ouvre();
}

function sortValise() {
  audio.sfx('back');
  input.setLibre(false);
  goSelect();
}

// ---- Commandes : les touches et les règles, ouvertes depuis le choix du combattant
function goAide() {
  G.screen = 'aide';
  audio.sfx('ok');
  ui.setPadsIcon(false);
  ui.show('aide');
}

// On retrouve le choix tel qu'on l'a laissé
function sortAide() {
  audio.sfx('back');
  G.screen = 'select';
  ui.show('select');
  refreshSelect();
}

// La liste a changé : nouveaux modèles, portraits et grille
function persosChanges() {
  const L = CUSTOM.map((c) => c.traits);
  G.dates = registre.note(G.dates, G.connus, L);
  G.connus = L;
  view.setActors([]);
  view.oublie('perso');
  view.selKey = '';
  ui.setPortraits(CUSTOM.length ? makePortraits(CUSTOM) : {});
  const max = allChars().length;
  G.sel.cur = G.sel.cur.map((v) => (v < max ? v : 0));
  ui.renderGrid();
  savePrefs();
}

// ---- Écran Manette : essayer les boutons, les changer
const DIR_LABEL = Object.fromEntries(pads.DIRS.map((d) => [d.id, d.label]));

function goPads(from) {
  G.padsFrom = from;
  G.screen = 'pads';
  G.cap = null;
  G.padsSig = '';
  G.hold.back = 0;
  G.hold.start = 0;
  if (G.padTab >= input.padsNow().length) G.padTab = 0;
  ui.setPadsIcon(false);
  ui.show('pads');
}

function leavePads() {
  G.cap = null;
  G.hold.back = 0;
  G.hold.start = 0;
  ui.setHold('#padback', 0);
  ui.setHold('#padall', 0);
  audio.sfx('back');
  if (G.padsFrom === 'select') {
    G.screen = 'select';
    ui.show('select');
    refreshSelect();
  } else {
    goTitle();
  }
}

function startCapture(g, seq, add) {
  G.cap = { id: g.id, act: seq[0], seq: seq.slice(1), add, st: pads.captureStart(g), t0: G.realT };
  G.lastCap = seq[0];
  audio.sfx('move');
}

function cancelCapture() {
  G.cap = null;
  audio.sfx('back');
}

function padsAction(act, arg) {
  audio.initAudio();
  if (act === 'back') return G.cap ? cancelCapture() : leavePads();
  if (act === 'cancel') return cancelCapture();
  if (act === 'tab') {
    G.padTab = +arg || 0;
    G.cap = null;
    audio.sfx('move');
    return;
  }
  const g = input.padsNow()[G.padTab];
  if (act === 'vibre') {
    input.setVibrations(!input.isVibrations());
    audio.sfx('move');
    input.secoue(g, 0.8, 0.6, 250); // on la sent tout de suite
    return savePrefs();
  }
  if (!g) return;
  if (act === 'change' || act === 'add') startCapture(g, [arg], act === 'add');
  else if (act === 'all') startCapture(g, pads.ACTIONS.map((a) => a.id), false);
  else if (act === 'croix') startCapture(g, pads.DIRS.map((d) => d.id), false);
  else if (act === 'reset') {
    pads.resetBindings(pads.padInfo(g));
    G.cap = null;
    audio.sfx('back');
  }
}

// Au clavier : flèches pour passer d'un bouton à l'autre, Entrée ou Espace pour l'actionner, Échap pour revenir.
// Les boutons de la manette, eux, ne font que s'allumer : c'est l'écran où on les essaie.
function padsMenu(ev) {
  if (ev.src !== 'key') return;
  if (ev.type === 'back') return G.cap ? cancelCapture() : leavePads();
  if (ev.type === 'ok') {
    const el = document.activeElement;
    if (el && el.tagName === 'BUTTON' && el.closest('#pads')) return el.click();
    return focusPads(0);
  }
  if (ev.type === 'up' || ev.type === 'left') focusPads(-1);
  else if (ev.type === 'down' || ev.type === 'right') focusPads(1);
}

function padsButtons() {
  return [...document.querySelectorAll('#pads button')].filter((b) => b.offsetParent !== null);
}

function focusPads(dir) {
  const list = padsButtons();
  if (!list.length) return;
  const i = list.indexOf(document.activeElement);
  const n = i < 0 || dir === 0 ? (dir < 0 ? list.length - 1 : 0) : (i + dir + list.length) % list.length;
  list[n].focus();
  audio.sfx('move');
}

// Les boutons de l'écran sont refaits à chaque changement : on remet le focus clavier où il était
function padsFocusKey() {
  const el = document.activeElement;
  return el && el.closest && el.closest('#pads') && el.dataset.pa ? `${el.dataset.pa}|${el.dataset.arg || ''}` : '';
}

function restorePadsFocus(key) {
  if (!key) return;
  const [pa, arg] = key.split('|');
  const q = (s) => document.querySelector(`#pads ${s}`);
  const el = q(`[data-pa="${pa}"]${arg ? `[data-arg="${arg}"]` : ''}`) || (G.cap && q('[data-pa="cancel"]'))
    || q(`[data-pa="change"][data-arg="${G.lastCap}"]`) || q('[data-pa="croix"]');
  if (el && el !== document.activeElement) el.focus();
}

function padsModel(list, g) {
  const M = { tabs: [], title: '', note: '', hint: '', pad: null, vibre: !g ? null : input.peutVibrer(g) ? input.isVibrations() : 'non' };
  if (list.length > 1) M.tabs = list.map((p, i) => ({ label: `${i + 1} : ${pads.padInfo(p).name}`, on: i === G.padTab }));
  if (!g) {
    const blocked = input.padsAreBlocked();
    M.title = blocked ? 'Manettes inaccessibles' : 'Aucune manette';
    M.note = blocked
      ? 'La page qui affiche le jeu ne lui donne pas accès aux manettes : ouvre le jeu dans son propre onglet.'
      : 'Allume ta manette, puis appuie sur un de ses boutons : le navigateur ne la montre qu’après un premier appui.';
    M.hint = 'Échap ou Retour pour revenir.';
    return M;
  }
  const info = pads.padInfo(g);
  const bind = pads.bindingsOf(info);
  const custom = pads.hasCustom(info);
  const cap = G.cap;
  const croixCap = cap && DIR_LABEL[cap.act];
  const croix = pads.croixKnown(g);
  const nargue = pads.narguerAvec(g);
  M.title = info.name;
  M.note = custom ? 'Réglage perso, gardé dans ce navigateur pour cette manette.' : pads.padNote(info);
  M.pad = {
    custom,
    dir: { chips: ['Stick gauche', !croix ? null : pads.croixNargue(g) ? 'Croix, dans les menus' : 'Croix'], cap: croixCap ? `Croix vers ${croixCap}…` : '' },
    rows: pads.ACTIONS.map((a) => ({
      id: a.id,
      label: a.label,
      chips: (a.id === 'n' ? nargue : bind[a.id]).map((b) => pads.bindName(info, b)),
      cap: cap && cap.act === a.id ? (cap.add ? 'Le bouton à ajouter…' : 'Appuie sur un bouton…') : '',
    })),
  };
  const kn = pads.padKeyNames(g);
  M.hint = cap
    ? 'Échap ou Annuler pour arrêter.'
    : `Appuie sur les boutons pour les essayer : l’action s’allume. À la manette seule, garde ${kn.pause || 'Pause'} pour tout régler, garde ${kn.back} pour revenir.`;
  return M;
}

function updatePads(dt) {
  const list = input.padsNow();
  if (G.padTab >= list.length) G.padTab = 0;
  const g = list[G.padTab];
  if (G.cap) {
    // Une capture abandonnée (manette débranchée, rien en 15 s) s'arrête toute seule
    if (!g || g.id !== G.cap.id || G.realT - G.cap.t0 > 15) {
      cancelCapture();
    } else {
      const b = pads.captureStep(G.cap.st, g);
      if (b) {
        pads.bindTo(pads.padInfo(g), G.cap.act, b, G.cap.add);
        audio.sfx('ok');
        if (G.cap.seq.length) startCapture(g, G.cap.seq, false);
        else G.cap = null;
      }
    }
    G.hold.back = 0;
    G.hold.start = 0;
  } else if (g) {
    const m = input.padMenuState(G.padTab);
    G.hold.back = m.back ? G.hold.back + dt : 0;
    G.hold.start = m.start && !m.back ? G.hold.start + dt : 0;
    if (G.hold.back >= 1) return leavePads();
    if (G.hold.start >= 1) {
      G.hold.start = 0;
      startCapture(g, pads.ACTIONS.map((a) => a.id), false);
    }
  } else {
    G.hold.back = 0;
    G.hold.start = 0;
  }
  ui.setHold('#padback', G.hold.back);
  ui.setHold('#padall', G.hold.start);
  const model = padsModel(list, g);
  const sig = JSON.stringify(model);
  if (sig !== G.padsSig) {
    G.padsSig = sig;
    const fk = padsFocusKey();
    ui.renderPads(model);
    restorePadsFocus(fk);
  }
  if (g) ui.padsLive(pads.padLive(g));
}

// Carte « Manette » de l'écran Commandes, refaite quand on branche une manette ou qu'on change ses boutons
function updatePadCard() {
  const list = input.padsNow();
  const sig = `${list.map((g) => `${g.mapping}|${g.id}|${pads.croixNargue(g)}`).join('§')}#${pads.bindVersion()}`;
  if (sig === G.cardSig) return;
  G.cardSig = sig;
  if (!list.length) return ui.setPadCard(null);
  const s = pads.padSummary(list[0]);
  const alt = list.length > 1
    ? `${list.length} manettes branchées, une par joueur. L’icône manette, en haut du choix des combattants, change les boutons.`
    : `${pads.croixNargue(list[0]) ? 'Stick pour bouger, croix pour narguer (vers le bas, la danse de l’aura).' : 'Stick ou croix pour bouger.'} L’icône manette, en haut du choix des combattants, change les boutons.`;
  ui.setPadCard({ name: s.name, text: s.text, alt });
}

// ---- Clavier et manettes dans les menus
function handleMenu(ev) {
  if (ev.type === 'mute') return toggleMute();
  if (G.arret) return arretEvent(ev);
  if (G.screen === 'pads') return padsMenu(ev);
  if (G.screen === 'creer') {
    if (ev.type === 'back') {
      audio.sfx('back');
      sortCreer();
    }
    return;
  }
  if (G.screen === 'valise') {
    if (ev.type === 'back') sortValise();
    return;
  }
  if (G.screen === 'aide') {
    if (ev.type === 'back' || ev.type === 'ok' || ev.type === 'start') sortAide();
    return;
  }
  if (G.screen === 'title') {
    if (ev.type === 'ok' || ev.type === 'start') goMode(G.accueil);
    else if (['left', 'right', 'up', 'down'].includes(ev.type)) {
      if (accueil.passe()) return;
      // Les trophées sont en haut, les deux modes côte à côte en bas
      if (ev.type === 'up') viseMode(2);
      else if (ev.type === 'down') viseMode(G.accueilMode);
      else viseMode(G.accueil === 2 ? +(ev.type === 'right') : 1 - G.accueil);
    }
  } else if (G.screen === 'select') {
    selectEvent(ev);
  } else if (G.screen === 'niveaux') {
    niveauxEvent(ev);
  } else if (G.screen === 'carte') {
    carteEvent(ev);
  } else if (G.screen === 'film') {
    filmEvent(ev);
  } else if (G.screen === 'trophees') {
    tropheesEvent(ev);
  } else if (G.screen === 'fight') {
    if (G.paused) {
      if (ev.type === 'back' || ev.type === 'start') setPaused(false);
      else if (ev.type === 'up' || ev.type === 'down') {
        G.pauseChoice = 1 - G.pauseChoice;
        ui.setPauseChoice(G.pauseChoice);
        audio.sfx('move');
      } else if (ev.type === 'ok') {
        if (G.pauseChoice === 0) setPaused(false);
        else abandonne();
      }
    } else if ((ev.type === 'back' && ev.player === -1) || ev.type === 'start') {
      setPaused(true);
    }
  } else if (G.screen === 'results') {
    // Un court délai : on ne relance pas la partie en martelant Frappe à la fin du combat
    if (G.realT - G.resultsAt < 1.8) return;
    if (ev.type === 'left' || ev.type === 'right' || ev.type === 'up' || ev.type === 'down') {
      G.resChoice = (G.resChoice + (ev.type === 'left' || ev.type === 'up' ? 2 : 1)) % 3;
      ui.setResultChoice(G.resChoice);
      audio.sfx('move');
    } else if (ev.type === 'ok' || ev.type === 'start') {
      suite(G.resChoice);
    } else if (ev.type === 'back') {
      audio.sfx('back');
      if (G.etape >= 0) goCarte();
      else goSelect();
    }
  }
}

// En aventure, on demande d'abord ; en baston, on sort tout de suite
function abandonne() {
  if (G.etape >= 0) demandeArret(quitFight, true);
  else quitFight();
}

function quitFight() {
  G.paused = false;
  audio.finBruits();
  ui.setPauseVisible(false);
  audio.sfx('back');
  if (G.etape >= 0) goCarte();
  else goSelect();
}

// La musique seule, sans toucher aux bruitages
function toggleMusique() {
  audio.initAudio();
  audio.setMusic(!audio.isMusic());
  ui.setMusicIcon(audio.isMusic());
  savePrefs();
}

function toggleMute() {
  audio.initAudio();
  audio.setMuted(!audio.isMuted());
  ui.setMuteIcon(audio.isMuted());
  savePrefs();
}

// ---- Événements du combat : sons, effets, ralentis
function colorOf(i) {
  return G.labels[i].color;
}

// Les manettes vibrent sur les gros coups : fort pour qui le prend, un peu pour qui le donne
const GROS = 55; // recul à partir duquel un coup est « gros »
function vibrations(e) {
  const joueur = (k) => (k >= 0 && !G.ai[k] ? G.qui[k] : -1);
  if (e.type === 'hit' && e.kb >= GROS) {
    const k = Math.min(1, (e.kb - GROS) / 90);
    input.vibre(joueur(e.f), 0.45 + 0.55 * k, 0.35 + 0.4 * k, 140 + 200 * k);
    if (e.by !== e.f) input.vibre(joueur(e.by), 0.12 + 0.2 * k, 0.3 + 0.3 * k, 90);
  } else if (e.type === 'final') input.vibre(joueur(e.by), 0.6, 0.8, 350);
  else if (e.type === 'sbreak') input.vibre(joueur(e.f), 0.8, 0.8, 300);
  else if (e.type === 'ko') input.vibre(joueur(e.f), 1, 0.7, 450);
}

function onEvent(e) {
  vibrations(e);
  const sim = G.sim;
  const f = e.f >= 0 ? sim.fighters[e.f] : null;
  switch (e.type) {
    case 'hit':
      view.hit(e);
      audio.sfx('hit', e);
      if (e.item) audio.sfx('ihit', e);
      if (e.homerun) ui.flash('#fff3b0', 0.45);
      ui.bump(e.f);
      break;
    // ---- Bouclier et esquive
    case 'shield':
    case 'dodge':
      audio.sfx(e.type);
      break;
    case 'block':
      view.block(e);
      audio.sfx('block', e);
      break;
    case 'sbreak':
      view.burst(e.x, e.y, colorOf(e.f), 18);
      audio.sfx('sbreak');
      ui.flash(colorOf(e.f), 0.2);
      break;
    // ---- Pouvoirs des boss
    case 'cast':
      audio.sfx('cast', e);
      break;
    case 'tir':
    case 'renvoi':
    case 'casse':
      view[e.type](e, f);
      audio.sfx(e.type, e);
      break;
    case 'rage':
      view.rage(e, f);
      audio.sfx('rugit');
      ui.flash(COULEUR[f.c.pouvoir], 0.4);
      ui.banner(`${f.c.name} est furieux !`, 'boss', 1500);
      break;
    case 'eclat':
      view.eclat(e);
      audio.sfx(e.k === 'cadeau' || e.k === 'boulet' ? 'boom' : 'flocon');
      break;
    case 'vise':
    case 'rayon':
    case 'bip':
      audio.sfx(e.type);
      if (e.type === 'rayon') view.shake(0.5);
      break;
    // ---- Objets
    case 'ispawn':
      view.itemSpawn(e);
      audio.sfx('spawn');
      break;
    case 'iland':
      if (e.spawn) view.dust(e.x, e.y, 0, 3);
      audio.sfx('iland', e);
      break;
    case 'ivanish':
      view.itemVanish(e);
      audio.sfx('vanish');
      break;
    case 'lache':
      view.burst(e.x, e.y, '#fff3b0', 6);
      audio.sfx('lache');
      break;
    case 'pickup':
      view.glint(e.x, e.y + 0.2, '#fff3b0');
      audio.sfx('pickup');
      break;
    case 'catch':
      view.burst(e.x, e.y, '#fff3b0', 6);
      audio.sfx('catch');
      break;
    case 'throw':
      audio.sfx(e.kind === 'boomerang' ? 'whoosh' : 'throw');
      break;
    case 'boom':
      view.boom(e);
      audio.sfx('boom');
      ui.flash('#ffd27a', 0.25);
      break;
    case 'tick':
      view.tick(e);
      audio.sfx('tick');
      break;
    case 'trap':
      audio.sfx(e.kind === 'bomb' ? 'fuse' : 'trap');
      break;
    case 'splat':
      view.splat(e);
      audio.sfx('splat');
      break;
    case 'slip':
      view.slip(e);
      audio.sfx('slip');
      break;
    case 'hive':
      view.hiveBreak(e);
      audio.sfx('buzz');
      break;
    case 'sting':
      view.sting(e);
      audio.sfx('sting');
      break;
    case 'crumbs':
      view.crumbs(e);
      audio.sfx('crumbs');
      break;
    case 'reflect':
      view.reflect(e);
      audio.sfx('reflect');
      break;
    case 'fullcharge':
      view.glint(f.x + f.facing * f.w * 0.7, f.y + f.h * 1.1, '#fff3b0');
      audio.sfx('fullcharge');
      break;
    case 'dizzy':
      audio.sfx('dizzy');
      break;
    case 'final':
      G.slowUntil = G.realT + 1.15;
      view.focusOn(f, 1.15);
      audio.sfx('final');
      ui.flash('#ffffff', 0.55);
      break;
    case 'ko':
      view.ko(e, colorOf(e.f));
      audio.sfx('ko');
      ui.flash(colorOf(e.f), 0.32);
      noteVies();
      break;
    case 'end':
      G.phase = 'end';
      G.phaseT = 0;
      ui.banner('TERMINÉ !', 'end', 2300);
      prepareFilm();
      break;
    case 'jump':
      if (e.ground) view.dust(f.x, f.y, 0, 3);
      audio.sfx('jump');
      break;
    case 'drop':
      view.dust(f.x, f.y + 0.02, 0, 2);
      audio.sfx('drop');
      break;
    case 'djump':
      view.burst(f.x, f.y + 0.1, '#ffffff', 6);
      audio.sfx('djump');
      break;
    case 'land':
      view.dust(f.x, f.y, 0, e.hard ? 8 : 3, !!e.hard);
      audio.sfx('land', e);
      if (e.hard) view.shake(0.18);
      break;
    case 'bounce':
      view.dust(e.x, e.y, 0, 6, true);
      audio.sfx('bounce');
      view.shake(0.25);
      break;
    case 'ledge':
      view.glint(f.ledge.x, f.ledge.y + 0.05);
      audio.sfx('ledge');
      break;
    // ---- Volcan
    case 'spring':
      view.spring(e);
      audio.sfx('spring', e);
      break;
    case 'burn':
      view.burn(e);
      audio.sfx('burn');
      ui.bump(e.f);
      break;
    // ---- Forêt
    case 'prick':
      view.prick(e);
      audio.sfx('prick');
      ui.bump(e.f);
      break;
    case 'poison':
      view.poison(e);
      audio.sfx('poison');
      ui.bump(e.f);
      break;
    case 'ptick':
      audio.sfx('ptick');
      ui.bump(e.f);
      break;
    case 'rustle':
      view.rustle(e);
      audio.sfx('rustle');
      break;
    // ---- Planète de Noé
    case 'ball':
    case 'starin':
    case 'starwarn':
      audio.sfx(e.type);
      break;
    case 'impact':
    case 'chunk':
    case 'free':
    case 'starfall':
      view[e.type](e);
      audio.sfx(e.type, e);
      break;
    // ---- Planète du Petit Prince
    case 'meteor':
      audio.sfx('ball');
      break;
    case 'sprout':
    case 'bboom':
      view[e.type](e);
      audio.sfx(e.type);
      break;
    // ---- Noël
    case 'hihi':
    case 'chipe':
    case 'aie':
    case 'flocon':
      view[e.type](e);
      audio.sfx(e.type);
      break;
    case 'neige':
      audio.sfx('throw');
      break;
    case 'gift':
    case 'nboom':
    case 'nback':
      view[e.type](e);
      audio.sfx(e.type);
      if (e.type === 'nboom') ui.flash('#ffd27a', 0.25);
      break;
    // ---- Montagne
    case 'corne':
      view.corne(e);
      audio.sfx('corne');
      ui.bump(e.f);
      break;
    case 'pouf':
    case 'gnac':
      view[e.type](e);
      audio.sfx(e.type);
      break;
    case 'avalanche':
      view.avalanche(e);
      audio.sfx('avalanche');
      break;
    case 'enneige':
      view.enneige(e);
      audio.sfx('enneige');
      ui.bump(e.f);
      break;
    case 'siffle':
      audio.sfx('siffle', e);
      break;
    case 'cloche':
    case 'feuille':
      audio.sfx(e.type === 'feuille' ? 'rustle' : 'cloche');
      break;
    // ---- Circuit
    case 'f1choc':
      view.f1choc(e);
      audio.sfx('f1choc');
      ui.bump(e.f);
      break;
    case 'f1passe':
      view.f1passe(e);
      audio.sfx('f1passe');
      break;
    case 'f1vient':
    case 'pompe':
    case 'crache':
      audio.sfx(e.type);
      break;
    // ---- Mars
    case 'mstab':
    case 'rgo':
    case 'ride':
      view[e.type](e);
      audio.sfx(e.type);
      break;
    // ---- Jungle
    case 'zap':
      view.zap(e);
      audio.sfx('zap');
      ui.bump(e.f);
      break;
    case 'vine':
    case 'swallow':
    case 'crack':
      view[e.type](e);
      audio.sfx(e.type, e);
      break;
    case 'sand':
      view.sandPuff(e);
      break;
    case 'glou':
      view.sandPuff(e, 4);
      audio.sfx('glou', e);
      break;
    case 'nargue':
      view.nargue(e);
      audio.sfx('nargue', e);
      break;
    // ---- Pont des étoiles
    case 'dissout':
    case 'evapore':
    case 'renait':
    case 'porte':
    case 'sortie':
    case 'scintille':
      view[e.type](e);
      audio.sfx(e.type, e);
      break;
    // ---- Piscine
    case 'bulle':
      view.embulle(e);
      audio.sfx('bulle', e);
      break;
    case 'acide':
    case 'ploc':
    case 'noyade':
      view[e.type](e);
      audio.sfx(e.type, e);
      if (e.type === 'acide') ui.bump(e.f);
      break;
    case 'souffle':
      audio.sfx('souffle', e);
      break;
    case 'inspire':
      view.splash({ ...e, k: 0.2 });
      audio.sfx('inspire', e);
      break;
    // ---- Plage
    case 'splash':
    case 'croc':
    case 'raftgo':
      view[e.type](e);
      audio.sfx(e.type, e);
      break;
    case 'leap':
      view.splash({ ...e, k: 1 });
      audio.sfx('splash', { k: 1 });
      break;
    case 'raft':
      view.splash({ ...e, k: 1 });
      audio.sfx('rumble', { n: 70 });
      break;
    case 'tide':
    case 'bubbles':
    case 'raftin':
      audio.sfx(e.type, e);
      break;
    case 'monkey':
    case 'toss':
      audio.sfx(e.type);
      break;
    case 'rwarn':
      audio.sfx('rwarn', e);
      break;
    case 'rback':
      audio.sfx('rback');
      break;
    case 'nwarn':
      audio.sfx('nwarn', e);
      break;
    case 'bwarn':
      audio.sfx('bwarn');
      break;
    case 'alien':
      view.alien(e);
      audio.sfx('alien');
      ui.bump(e.f);
      break;
    case 'rumble':
    case 'rush':
      audio.sfx(e.type, e);
      break;
    case 'geyser':
      view.geyser(e);
      audio.sfx('geyser', e);
      break;
    case 'sizzle':
      view.sizzle(e);
      audio.sfx('sizzle');
      break;
    case 'ladder':
      audio.sfx('ledge');
      break;
    case 'swing':
      audio.sfx('swing', e);
      break;
    case 'charge':
      audio.sfx('charge');
      break;
    case 'rise':
      audio.sfx('rise');
      break;
    case 'respawn':
      audio.sfx('respawn');
      break;
    case 'leave':
      view.burst(f.x, f.y, colorOf(e.f), 10);
      break;
    default:
      break;
  }
}

function stepSim() {
  const sim = G.sim;
  // Planète ronde : Gauche et Droite suivent l'écran, même la tête en bas
  const W = sim.ronde;
  const turn = (k, I) => (W ? steer(G.turn[k], sim.fighters[k], I, W.R) : I);
  sim.step(G.qui.map((p, k) => (G.ai[k] ? aiInput(G.ai[k], sim.fighters[k], sim) : turn(k, input.readPlayer(p)))));
  for (const e of sim.events) onEvent(e);
  foule(sim);
}

// La foule réagit (foule.js) : un son, et les gradins qui bondissent
function foule(sim) {
  for (const e of sim.events) {
    const r = G.foule.evenement(e, sim.frame);
    if (!r) continue;
    audio.foule(r.type, r);
    view.foule(r.type === 'ko' ? 3.4 : 1.3);
  }
  const k = G.phase === 'play' ? G.foule.scande(sim) : -1;
  if (k < 0) return;
  const c = sim.fighters[k].c;
  audio.foule('nom', { id: c.id, nom: c.name });
  view.foule(4.4);
}

// Un boss se présente avant le compte à rebours : gros plan, il rugit, son nom s'affiche
const ENTREE = 2.5;
function entreeBoss() {
  const f = G.sim.boss?.liste[0].f;
  G.entree = f || null;
  if (!f) return;
  G.phaseT = -ENTREE;
  G.rugi = false;
  view.focusOn(f, ENTREE - 0.45);
}

function updateEntree() {
  const f = G.entree;
  const t = G.phaseT + ENTREE;
  if (!G.rugi && t > 0.35) {
    G.rugi = true;
    f.state = 'roar';
    ui.banner(f.c.name, 'boss', 1900, f.c.animal);
    audio.sfx('rugit');
    if (f.c.mechant) view.rage({ x: f.x, y: f.y + f.h / 2 }, f);
  }
  if (G.rugi) f.t = (t - 0.35) * 60;
  if (t < ENTREE - 0.3) return;
  // Rien ne reste de cette mise en scène dans le combat
  f.state = 'idle';
  f.t = 0;
  G.entree = null;
}

function updateCount(dt) {
  G.phaseT += dt;
  if (G.entree) updateEntree();
  const idx = Math.floor((G.phaseT - 0.25) / 0.68);
  if (G.phaseT > 0.25 && idx < 3 && idx + 1 > G.count) {
    G.count = idx + 1;
    ui.banner(String(3 - idx), 'count', 660);
    audio.sfx('count');
  }
  if (G.phaseT >= 0.25 + 0.68 * 3) {
    G.phase = 'play';
    for (let p = 0; p < 4; p++) input.readPlayer(p);
    ui.banner('PARTEZ !', 'go', 900);
    audio.sfx('go');
  }
}

// Sur écran tactile, le bouton Lancer n'apparaît que s'il sert : objet en main, ou objet lancé qui arrive
function throwUseful(sim) {
  if (!sim.items.length) return false;
  const f = sim.fighters[0];
  return !!f.item || sim.items.some((i) => i.state === 'thrown' && i.owner !== 0 && Math.abs(sim.nx(i.x, f.x) - f.x) < 4 && Math.abs(i.y - f.y - 0.8) < 3);
}

// ---- Boucle principale
let last = 0;
let allure = null;
function frame(now) {
  requestAnimationFrame(frame);
  const dtReal = last ? Math.min(0.1, Math.max(0, (now - last) / 1000)) : 1 / 60;
  last = now;
  G.realT += dtReal;
  allure?.image(dtReal * 1000, G.screen === 'fight' && !G.paused && G.phase !== 'count');
  G.pads = input.pollPads();
  let ev;
  while ((ev = input.nextMenuEvent())) handleMenu(ev);

  let dt = dtReal;
  let alpha = 1;
  if (G.screen === 'fight') {
    if (G.paused) {
      dt = 0;
    } else {
      const scale = G.realT < G.slowUntil ? 0.12 : G.phase === 'end' ? 0.35 : 1;
      dt = dtReal * scale;
      if (G.phase === 'count') {
        updateCount(dtReal);
      } else {
        G.acc += dt;
        let n = 0;
        while (G.acc >= STEP && n < 6) {
          stepSim();
          G.acc -= STEP;
          n++;
        }
        if (n === 6) G.acc = 0;
        alpha = G.acc / STEP;
        if (G.phase === 'end') {
          G.phaseT += dtReal;
          if (G.phaseT > 2.6) finAventure() ? goFilm('victoire') : finPartie() ? goFilm('chute') : goResults();
        }
      }
    }
    if (G.screen === 'fight') {
      ui.updateHUD(G.sim);
      if (touchDevice) ui.setThrowButton(throwUseful(G.sim));
    }
  }
  if (G.screen === 'results') alpha = updateFete(dtReal);
  if (G.screen === 'pads') updatePads(dtReal);
  else if (G.screen === 'niveaux') updateTirage();
  else if (G.screen === 'film') updateFilm();
  else if (G.screen === 'aide') updatePadCard();
  else if (G.screen === 'select') {
    ui.setPadsIcon(!touchDevice || G.pads > 0);
    if (G.vueT && G.realT > G.vueT) refreshSelect();
    if (G.attend > 0 && G.pads > G.selPads) {
      const p = G.attend;
      const g = input.padsNow().at(-1);
      changePlace(p, 0);
      input.placeManette(g.index, p, places.humains(G.sel), touchDevice);
      note(`J${p + 1} joue à la manette`);
      apresGeste('ok');
      placeMain(p);
    } else if (G.selPads !== G.pads || (G.sel.note && G.realT > G.noteT)) {
      G.sel.note = '';
      refreshSelect();
    }
    majMains(dtReal);
  }
  G.time += dt;
  if (G.screen === 'title') accueil.anime(dtReal, G.realT);
  if (!accueil.couvre()) view.update(G.screen === 'film' ? dtFilm(dtReal) : dtReal, dt, G.time, alpha);
  ui.setFocusHint(!touchDevice && G.screen !== 'title' && G.screen !== 'film' && G.screen !== 'aide' && G.screen !== 'creer' && G.screen !== 'valise' && !document.hasFocus());
}

// ---- Démarrage
function start(data) {
  restore({ ...loadPrefs(), ...(data || {}) });
  let portraits;
  accueil.init(viseMode);
  try {
    view = new View(document.getElementById('gl'), document.getElementById('tags'));
    portraits = makePortraits(allChars());
    // Le reste des niveaux se prépare tranquillement, tant qu'on est dans les menus
    allure = window.allure = new Allure(view);
    audio.prepareAudio();
    const suiteChauffe = () => { if (G.screen === 'fight' && !G.paused) setTimeout(suiteChauffe, 1500); else if (view.chauffe(4, G.niveau)) setTimeout(suiteChauffe, 8); };
    setTimeout(suiteChauffe, 700);
  } catch (err) {
    // Sans WebGL, pas de 3D : on le dit au lieu de laisser « Chargement… »
    console.error(err);
    document.getElementById('title').classList.add('fini');
    document.getElementById('play').textContent = 'La 3D (WebGL) est indisponible sur ce navigateur';
    return;
  }
  creer.initCreer({
    apercu: (def, joie) => view.setCreer(def, joie),
    son: (n) => { audio.initAudio(); audio.sfx(n); },
    garde(t) {
      const L = CUSTOM.map((c) => c.traits);
      const i = G.creerI >= 0 ? G.creerI : L.length;
      L[i] = t;
      remplace(L);
      G.sel.cur[G.creerJ] = ROSTER.length + i;
      persosChanges();
      audio.sfx('ok');
      sortCreer();
    },
    supprime() {
      const at = ROSTER.length + G.creerI;
      remplace(CUSTOM.map((c) => c.traits).filter((_, i) => i !== G.creerI));
      G.sel.cur = G.sel.cur.map((v) => (v === at ? 0 : v > at ? v - 1 : v));
      persosChanges();
      audio.sfx('back');
      sortCreer();
    },
    sortie() {
      audio.sfx('back');
      sortCreer();
    },
  });
  valise.initValise({
    persos: () => CUSTOM.map((c) => c.traits),
    remplace(L) {
      remplace(L);
      persosChanges();
    },
    son: (s) => { audio.initAudio(); audio.sfx(s); },
    sortie: sortValise,
  });
  ui.initUI(portraits, {
    aideRetour: sortAide,
    clic,
    souris: sourisBouge,
    portrait,
    niveaux: () => suite(1),
    carteGo,
    carteRetour: sortCarte,
    sacre: sacreSuite,
    chute: chuteSuite,
    passer: sauteFilm,
    tropheeChoix: vitrineVise,
    tropheesRetour: sortTrophees,
    nivRetour: quitNiveaux,
    nivChoix,
    nivSurvol: nivVise,
    mode: goMode,
    resume: () => setPaused(false),
    quit: abandonne,
    arret: (i) => repondArret(i === 1),
    again: () => suite(0),
    change: () => suite(2),
    mute: toggleMute,
    musique: toggleMusique,
    pause: () => setPaused(!G.paused),
    padsOpen() {
      audio.initAudio();
      audio.sfx('ok');
      goPads(G.screen === 'select' ? 'select' : 'title');
    },
    pads: padsAction,
  });
  ui.setMusicIcon(audio.isMusic());
  ui.setMuteIcon(audio.isMuted());
  ui.setTouchMode(touchDevice);
  ui.setupTouch();
  input.attachInput(() => audio.initAudio());
  input.keyLabels().then(ui.setKeyLabels);
  window.addEventListener('resize', () => {
    view.resize();
    if (G.screen === 'results') view.fete.place = ui.placeLibre();
    if (G.screen === 'trophees') montreVitrine();
    if (G.screen === 'select') {
      refreshSelect();
      for (const i of places.humains(G.sel)) placeMain(i);
    }
  });
  window.addEventListener('pointerdown', () => audio.initAudio(), { passive: true });
  // Le jeu se met en pause si la fenêtre perd le clavier
  window.addEventListener('blur', () => {
    if (G.screen === 'fight' && G.phase === 'play' && !G.paused) setPaused(true);
  });
  const hot = window.claude && window.claude.hot;
  if (hot && hot.snapshot) hot.snapshot(prefs);
  goTitle();
  nuage.branche({ aventure: { lire: () => ({ etoiles: G.etoiles, trophees: G.trophees }), fond: duCompte }, persos: { lire: registreEntier, fond: persosDuCompte } });
  requestAnimationFrame(frame);
}

const hot = window.claude && window.claude.hot;
if (hot && hot.ready) hot.ready(start);
else start((hot && hot.data) || {});
