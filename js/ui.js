// Interface HTML par-dessus la 3D : écrans, sélection, barre des pourcentages, bandeaux, commandes tactiles.

import { ROSTER, CUSTOM, allChars, palOf, nomDe, cleDe } from './roster.js';
import { etiquette, tenue, humains, parEquipes, campsPrets, EQUIPES } from './places.js';
import { MAX_PERSO } from './perso.js';
import { STAGES } from './stages.js';
import { MINI } from './miniatures.js';
import { METAUX, VIES, aTerre, reste, total } from './partie.js';
import { ETAPES, estBoss, texteDe } from './aventure.js';
import { touch, touchPress, commandesDe, padsNow, padsAreBlocked } from './input.js';
import { MAIN } from './main-svg.js';

const $ = (s) => document.querySelector(s);
const REDUCED = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
export const LEVELS = ['Humain', 'facile', 'normal', 'difficile'];
const STAT_NAMES = { vitesse: 'Vitesse', puissance: 'Puissance', poids: 'Poids', saut: 'Saut' };
const SCREENS = ['title', 'select', 'pause', 'results', 'pads', 'creer', 'niveaux', 'valise', 'aide', 'carte', 'sacre', 'chute', 'trophees'];

let P = {};
let cards = [];
let TOUCH = false;

export function setTouchMode(on) {
  TOUCH = on;
  document.body.classList.toggle('touch', on);
}

const img = (key) => (P[key] ? `<img src="${P[key]}" alt="">` : '');
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
let portrait = cleDe; // rend la clé d'un portrait, en le dessinant s'il manque
export const aPortrait = (k) => !!P[k];
export const ajoutePortraits = (p) => Object.assign(P, p);

// Grille : les animaux, les persos créés, puis la case pour en créer un
export function renderGrid() {
  const curs = '<span class="jetons"></span>';
  let html = allChars().map((c, i) => `<button class="card" data-i="${i}" style="--m:${c.pal.main}">
      <span class="ph">${img(c.id)}</span><b>${esc(c.name)}</b><small>${c.animal}</small>${curs}${c.traits ? `<span class="edit" title="Retoucher ${esc(c.name)}">✎</span>` : ''}</button>`).join('');
  if (CUSTOM.length < MAX_PERSO) html += `<button class="card plus" data-i="${ROSTER.length + CUSTOM.length}"><span class="ph"><i>+</i></span><b>Toi ?</b><small>Crée ton perso</small>${curs}</button>`;
  $('#grid').innerHTML = html;
  cards = [...document.querySelectorAll('.card')];
  // Assez de colonnes pour tenir sur deux rangées, puis trois quand la famille est grande
  const n = cards.length;
  const c = n <= 12 ? 6 : n <= 16 ? 8 : n <= 20 ? 10 : 11;
  const g = $('#grid');
  g.style.setProperty('--c', c);
  g.style.setProperty('--r', Math.ceil(n / c));
  g.classList.toggle('foule', n > 20);
}

export function setPortraits(p) {
  for (const k in P) if (k.startsWith('perso')) delete P[k];
  Object.assign(P, p);
}

export function initUI(portraits, h) {
  P = portraits;
  portrait = h.portrait;
  renderGrid();
  $('#places').innerHTML = [0, 1, 2, 3].map((i) => `<div class="side" id="side${i}" data-p="${i}"></div>`).join('');
  $('#mains').innerHTML = [0, 1, 2, 3].map((i) => `<div class="main m${i}" hidden>${MAIN}<span class="jeton"></span></div>`).join('');
  mains = [...document.querySelectorAll('.main')];
  // Souris et doigt : un seul écouteur, la main du joueur 1 fait le reste
  $('#select').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b) b.blur();
    h.clic(zoneDe(e.target), e.clientX, e.clientY, e.pointerType === 'touch' || (TOUCH && e.pointerType !== 'mouse'));
  });
  window.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse') h.souris(e.clientX, e.clientY);
  }, { passive: true });
  const on = (id, fn) => $(id).addEventListener('click', (e) => {
    e.currentTarget.blur();
    fn();
  });
  on('#play', () => h.mode(0));
  on('#solo', () => h.mode(1));
  on('#mestrophees', () => h.mode(2));
  ['#chuterejoue', '#chutecarte', '#chuteautre'].forEach((s, i) => on(s, () => h.chute(i)));
  on('#passer', () => h.passer());
  ['#sacretroph', '#sacrerejoue', '#sacreaccueil'].forEach((s, i) => on(s, () => h.sacre(i)));
  on('#trophretour', h.tropheesRetour);
  initTrophees(h);
  on('#resume', h.resume);
  on('#quit', h.quit);
  on('#arretnon', () => h.arret(0));
  on('#arretoui', () => h.arret(1));
  on('#again', h.again);
  on('#change', h.change);
  on('#autreniveau', h.niveaux);
  on('#nivretour', h.nivRetour);
  initNiveaux(h);
  initCarte(h);
  on('#carteretour', h.carteRetour);
  on('#mute', h.mute);
  on('#musbtn', h.musique);
  on('#pausebtn', h.pause);
  on('#padsico', h.padsOpen);
  on('#aideretour', h.aideRetour);
  // Écran Manette : un seul écouteur pour tous ses boutons (ils sont refaits à chaque changement)
  $('#pads').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-pa]');
    if (!b) return;
    if (e.detail > 0) b.blur();
    h.pads(b.dataset.pa, b.dataset.arg);
  });
  const play = $('#play');
  play.disabled = false;
  $('#solo').hidden = false;
  $('#mestrophees').hidden = false;
}

export function setTitleChoice(i) {
  $('#play').classList.toggle('sel', i === 0);
  $('#solo').classList.toggle('sel', i === 1);
  $('#mestrophees').classList.toggle('sel', i === 2);
}

export function show(name) {
  document.body.classList.remove('mains');
  for (const s of SCREENS) $('#' + s).hidden = s !== name && !(name === 'pause' && s === 'pause');
  if (name !== 'pause') $('#pause').hidden = true;
}

export function setPauseVisible(on) {
  $('#pause').hidden = !on;
}

export function setPauseChoice(i) {
  $('#resume').classList.toggle('sel', i === 0);
  $('#quit').classList.toggle('sel', i === 1);
}

// La question avant de sortir d'une aventure, par-dessus la carte, la pause ou les résultats
export function showArret({ combat, etape, total, duo }) {
  $('#arrettitre').textContent = combat ? 'Abandonner ce combat ?' : 'Quitter l’aventure ?';
  $('#arrettexte').textContent = combat
    ? `${duo ? 'Vous revenez' : 'Tu reviens'} à la carte, et l’étape ${etape} sera à refaire. Les vies perdues restent perdues.`
    : `${duo ? 'Vous en êtes' : 'Tu en es'} à l’étape ${etape} sur ${total}. Si ${duo ? 'vous quittez, il faudra' : 'tu quittes, il faudra'} tout reprendre à l’étape 1.`;
  $('#arretnon').textContent = combat ? 'Continuer le combat' : 'Continuer l’aventure';
  $('#arretoui').textContent = combat ? 'Abandonner' : 'Quitter l’aventure';
  setArretChoice(0);
  $('#arret').hidden = false;
}

export function cacheArret() {
  $('#arret').hidden = true;
}

export function setArretChoice(i) {
  $('#arretnon').classList.toggle('sel', i === 0);
  $('#arretoui').classList.toggle('sel', i === 1);
}

export function setMusicIcon(on) {
  const b = $('#musbtn');
  b.classList.toggle('on', !on);
  b.setAttribute('aria-label', on ? 'Couper la musique' : 'Remettre la musique');
}

export function setMuteIcon(m) {
  const b = $('#mute');
  b.classList.toggle('on', m);
  b.setAttribute('aria-label', m ? 'Remettre le son' : 'Couper le son');
}

let padsIcon = false;
export function setPadsIcon(on) {
  if (on === padsIcon) return;
  padsIcon = on;
  $('#padsico').hidden = !on;
}

// Carte « Manette » de l'écran Commandes : nom de la manette et ses boutons
export function setPadCard(c) {
  $('#padcard').hidden = !c;
  if (!c) return;
  $('#padcname').textContent = c.name;
  $('#padsum').textContent = c.text;
  $('#padsum2').textContent = c.alt;
}

// ---- Écran Manette
let padEls = null;

function chipsHTML(list) {
  if (!list.length) return '<span class="chip none">aucun bouton</span>';
  return list.map((n, i) => (n === null ? '<span class="chip none">croix non trouvée</span>' : `<span class="chip" data-c="${i}">${esc(n)}</span>`)).join('');
}

const cancelBtn = '<button class="btn sm ghost" data-pa="cancel">Annuler</button>';

export function renderPads(M) {
  const tabs = $('#padtabs');
  tabs.hidden = M.tabs.length < 2;
  tabs.innerHTML = M.tabs.map((t, i) => `<button class="btn sm${t.on ? '' : ' ghost'}" data-pa="tab" data-arg="${i}">${esc(t.label)}</button>`).join('');
  $('#padname').textContent = M.title;
  $('#padnote').textContent = M.note;
  $('#padhint').textContent = M.hint;
  const rows = $('#padrows');
  const p = M.pad;
  rows.hidden = !p;
  $('#padall').hidden = !p;
  $('#padreset').hidden = !p || !p.custom;
  const v = $('#padvibre');
  v.hidden = M.vibre === null;
  v.disabled = M.vibre === 'non';
  v.textContent = M.vibre === 'non' ? 'Vibrations : pas ici' : `Vibrations : ${M.vibre ? 'Oui' : 'Non'}`;
  v.title = M.vibre === 'non' ? 'Ce navigateur ne sait pas faire vibrer cette manette, ou elle n’a pas de moteur' : '';
  padEls = null;
  if (!p) {
    rows.innerHTML = '';
    return;
  }
  const d = p.dir;
  let html = `<span class="plab" data-row="dir">Bouger</span>
    <div class="chips" data-row="dir"><span class="cross"><i data-d="u"></i><i data-d="l"></i><i data-d="r"></i><i data-d="d"></i></span>${d.cap ? `<span class="cap">${esc(d.cap)}</span>` : chipsHTML(d.chips)}</div>
    <div class="pbtns">${d.cap ? cancelBtn : '<button class="btn sm ghost" data-pa="croix">Régler la croix</button>'}</div>`;
  for (const r of p.rows) {
    html += `<span class="plab" data-row="${r.id}">${r.label}</span>
    <div class="chips" data-row="${r.id}">${r.cap ? `<span class="cap">${esc(r.cap)}</span>` : chipsHTML(r.chips)}</div>
    <div class="pbtns">${r.cap ? cancelBtn : `<button class="btn sm ghost" data-pa="change" data-arg="${r.id}">Changer</button><button class="btn sm ghost" data-pa="add" data-arg="${r.id}" aria-label="Ajouter un bouton pour ${r.label}" title="Ajouter un bouton">+</button>`}</div>`;
  }
  rows.innerHTML = html;
  padEls = { labs: {}, chips: {}, cross: {} };
  rows.querySelectorAll('.plab').forEach((el) => {
    padEls.labs[el.dataset.row] = el;
  });
  rows.querySelectorAll('.chips').forEach((el) => {
    padEls.chips[el.dataset.row] = [...el.querySelectorAll('.chip[data-c]')];
  });
  rows.querySelectorAll('.cross i').forEach((el) => {
    padEls.cross[el.dataset.d] = el;
  });
}

// Ce qui est enfoncé s'allume : action, bouton, direction
export function padsLive(L) {
  if (!padEls || !L) return;
  for (const id in L.acts) {
    const arr = L.acts[id];
    const lab = padEls.labs[id];
    if (lab) lab.classList.toggle('on', arr.some(Boolean));
    for (const c of padEls.chips[id] || []) c.classList.toggle('on', !!arr[+c.dataset.c]);
  }
  for (const k in padEls.cross) padEls.cross[k].classList.toggle('on', !!L.dir[k]);
  if (padEls.labs.dir) padEls.labs.dir.classList.toggle('on', L.dir.u || L.dir.d || L.dir.l || L.dir.r);
  for (const c of padEls.chips.dir || []) c.classList.toggle('on', !!L.dirChips[+c.dataset.c]);
}

// Remplissage d'un bouton qu'on garde appuyé à la manette (0 à 1)
export function setHold(sel, k) {
  const el = $(sel);
  const pct = Math.round(Math.min(1, k) * 100);
  el.style.backgroundImage = pct > 0 ? `linear-gradient(90deg,rgba(255,207,51,.85) ${pct}%,transparent ${pct}%)` : '';
}

export function setKeyLabels(l) {
  $('#k1move').textContent = `${l.up} ${l.left} ${l.down} ${l.right}`;
  $('#k1up').textContent = l.up;
  $('#k2garde').textContent = l.garde2;
  COMMANDES.zqsd = `${l.up}${l.left}${l.down}${l.right}`;
}

// ---- Sélection
const COMMANDES = { ecran: 'écran tactile', pad: 'manette', zqsd: 'ZQSD', fleches: 'flèches' };

const jetonTexte = (S, i) => (S.mode[i] === 0 ? `J${i + 1}` : `O${i + 1}`);

function sideHTML(S, i) {
  const m = S.mode[i];
  if (m < 0) return `<button class="ajout" data-a="plus"><b>+</b> ${S.solo ? 'Jouer à deux' : 'Ajouter un joueur'}</button>`;
  const c = allChars()[S.cur[i]];
  const alt = tenue(S, i);
  const cmd = commandesDe(i);
  const joue = cmd.includes('zqsd') && cmd.includes('fleches') ? `Clavier${cmd.includes('pad') ? ' ou manette' : ''}` : cmd.map((k) => COMMANDES[k]).join(' ou ');
  const seg = (v, on, texte, titre) => `<button data-a="mode" data-v="${v}" class="${on ? 'on' : ''}" aria-pressed="${on}"${titre ? ` title="${titre}"` : ''}>${texte}</button>`;
  // Un interrupteur Humain / Ordi, et pour un ordi son niveau
  const qui = i && !S.solo
    ? `<div class="seg qui" role="group" aria-label="Qui joue">${seg(0, m === 0, 'Humain')}${seg(m || 2, m > 0, 'Ordi')}</div>${m ? `<div class="seg nivo" role="group" aria-label="Niveau de l'ordi"><span>Niveau</span>${[1, 2, 3].map((v) => seg(v, m === v, v, `Niveau ${v} : ${LEVELS[v]}`)).join('')}</div>` : ''}`
    : '';
  const moins = i && (S.solo || S.A.length > 2) ? `<button class="moins" data-a="moins" aria-label="Retirer ${etiquette(S, i)}" title="Retirer">×</button>` : '';
  // Plusieurs humains : on choisit qui a la manette
  const n = padsNow().length;
  const pad = cmd.includes('pad');
  const donne = !m && (n || !TOUCH) && !padsAreBlocked() && humains(S).length > 1 && !cmd.includes('ecran') && (!pad || n > 1)
    ? `<button class="manette" data-a="manette">${pad ? 'Autre manette' : 'Donner la manette'}</button>` : '';
  const stats = c ? Object.entries(c.stats)
    .map(([k, v]) => `<div><span>${STAT_NAMES[k]}</span><i><em style="width:${v * 20}%"></em></i></div>`)
    .join('') : '';
  const photo = c ? `<span class="ph" style="--m:${palOf(c, alt).main}">${img(portrait(c, alt))}</span>` : '<span class="ph" style="--m:var(--key)"></span>';
  const camp = parEquipes(S) ? `<button class="camp" data-a="camp" title="Changer d’équipe">Équipe ${EQUIPES[S.eq[i]]}</button>` : '';
  return `<div class="who">${photo}<span class="badge">${m ? `O<em>RDI </em>${i + 1}` : etiquette(S, i)}${m === 0 && S.locked[i] ? ' ✓' : ''}</span>
    <div><b>${c ? esc(nomDe(c, alt)) : 'Toi ?'}</b><small>${m ? c?.animal ?? '' : joue}</small></div></div>
    ${camp ? '' : `<div class="stats">${stats}</div>`}${qui || donne || camp ? `<div class="regl">${camp}${qui}${donne}</div>` : ''}${moins}`;
}

// S.A : places occupées, S.vis : leurs couleurs, S.tient : jetons d'ordi tenus par les mains
export function renderSelect(S) {
  const el = $('#select');
  el.classList.toggle('solo', !!S.solo);
  S.A.forEach((i, k) => el.style.setProperty(`--c${i}`, S.vis[k]));
  cards.forEach((card, n) => {
    const ici = S.A.filter((i) => S.cur[i] === n);
    const poses = ici.filter((i) => S.locked[i]);
    const cle = poses.map((i) => jetonTexte(S, i)).join();
    const J = card.querySelector('.jetons');
    if (J.dataset.cle !== cle) {
      const avant = (J.dataset.cle || '').split(',');
      J.dataset.cle = cle;
      J.innerHTML = poses.map((i) => `<span class="jeton${avant.includes(jetonTexte(S, i)) ? '' : ' neuf'}" data-i="${i}" style="--c:var(--c${i})">${jetonTexte(S, i)}</span>`).join('');
    }
    // Un liseré par joueur ; en pointillé tant que le jeton est en main
    card.style.boxShadow = ici.length ? ici.map((i, k) => `0 0 0 ${2 + 4 * (k + 1)}px ${S.locked[i] ? `var(--c${i})` : `color-mix(in srgb,var(--c${i}) 55%,transparent)`}`).join(',') : '';
  });
  for (let i = 0; i < 4; i++) {
    const side = $(`#side${i}`);
    side.hidden = !!S.solo && i > 1;
    if (side.hidden) continue;
    const vide = S.mode[i] < 0;
    const html = sideHTML(S, i);
    if (side.dataset.html !== html) {
      side.dataset.html = html;
      side.innerHTML = html;
    }
    side.classList.toggle('vide', vide);
    side.classList.toggle('tour', !vide && !S.locked[i]);
  }
  const E = $('#equipebtn');
  E.hidden = S.A.length < 3;
  E.textContent = `Équipes : ${S.equipes ? 'Oui' : 'Non'}`;
  const pose = S.A.every((i) => S.locked[i]);
  const fini = pose && campsPrets(S);
  const tenu = S.tient.find((t) => t >= 0);
  const libres = humains(S).filter((i) => !S.locked[i]);
  const ordi = S.A.find((i) => S.mode[i] > 0);
  let msg;
  if (S.note) msg = S.note;
  else if (tenu !== undefined) msg = TOUCH ? `Touche le combattant de l’${etiquette(S, tenu).toLowerCase()}` : `Pose le jeton de l’${etiquette(S, tenu).toLowerCase()} sur un combattant`;
  else if (pose && !fini) msg = 'Il faut quelqu’un dans chaque équipe';
  else if (fini && S.solo) msg = TOUCH ? 'C’est parti ?' : 'C’est parti ? Frappe !';
  else if (fini) msg = TOUCH ? (ordi === undefined ? 'Prêts ?' : 'Prêts ? Ou touche le jeton d’un ordi pour le changer') : ordi === undefined ? 'Prêts ? Frappe !' : 'Prêts ? Frappe ! Ou prends le jeton d’un ordi pour le déplacer';
  else if (TOUCH && libres[0] === 0) msg = 'Touche ton combattant';
  else if (libres.length > 1) msg = 'Chacun pose son jeton sur un combattant';
  else msg = `${S.A.length > 1 && libres[0] ? `J${libres[0] + 1} : p` : 'P'}ose ton jeton sur un combattant`;
  $('#gotext').textContent = msg;
  $('#fight').hidden = !fini;
  $('#fight').textContent = S.solo ? 'Voir la carte' : 'Choisir le niveau';
  document.body.classList.toggle('mains', !!S.mains && !TOUCH);
}

// ---- Les mains
let mains = [];

export function centreCarte(n) {
  const r = cards[n]?.getBoundingClientRect();
  return r && { x: r.left + r.width / 2, y: r.top + r.height * 0.45 };
}

export const defile = (dy) => $('#select').scrollBy(0, dy);

// Ce qu'il y a sous un élément de l'écran : un jeton, un combattant, un réglage, une fiche…
function zoneDe(el) {
  const c = el?.closest?.('.card');
  if (c) {
    const n = +c.dataset.i;
    if (el.closest('.edit')) return { type: 'retoucher', n, el: el.closest('.edit') };
    const j = el.closest('.jeton');
    return j ? { type: 'jeton', i: +j.dataset.i, n, el: j } : { type: 'carte', n, el: c };
  }
  const b = el?.closest?.('button');
  const s = el?.closest?.('.side');
  if (b?.id === 'fight') return { type: 'go', el: b };
  if (b?.id === 'accueilbtn') return { type: 'accueil', el: b };
  if (b?.id === 'valisebtn') return { type: 'valise', el: b };
  if (b?.id === 'equipebtn') return { type: 'equipes', el: b };
  if (b?.id === 'aidebtn') return { type: 'aide', el: b };
  if (s && b) return { type: b.dataset.a, p: +s.dataset.p, v: +b.dataset.v, el: b };
  if (s) return { type: 'fiche', p: +s.dataset.p, el: s };
  return b ? { type: 'bouton', el: b } : null;
}

// Sous un point de l'écran, avec un peu de marge autour des combattants et des boutons
const MARGES = [[0, 0], [0, 12], [0, -12], [12, 0], [-12, 0]];
export function sous(x, y) {
  for (const [dx, dy] of MARGES) {
    const z = zoneDe(document.elementFromPoint(x + dx, y + dy));
    if (z) return z;
  }
  return null;
}

let vises = [];
export function montreMains(L, S) {
  for (const el of vises) el.classList.remove('dessus');
  vises = [];
  for (let p = 0; p < 4; p++) {
    const el = mains[p];
    const m = L.find((q) => q.p === p);
    el.hidden = !m || !m.vue;
    if (el.hidden) continue;
    el.style.transform = `translate(${m.x.toFixed(1)}px,${m.y.toFixed(1)}px)`;
    const j = el.lastElementChild;
    const cle = m.jeton < 0 ? '' : jetonTexte(S, m.jeton);
    if (j.textContent !== cle) {
      j.textContent = cle;
      j.style.setProperty('--c', `var(--c${Math.max(0, m.jeton)})`);
      el.classList.toggle('pleine', !!cle);
    }
    const z = m.zone;
    if (z && z.type !== 'fiche' && (z.type !== 'carte' || m.jeton >= 0) && z.el.isConnected) {
      z.el.classList.add('dessus');
      vises.push(z.el);
    }
  }
}

// Où montrer les combattants en 3D : entre la grille et les fiches, chacun au-dessus de la sienne (en pixels)
export function bandeSelect(A) {
  const haut = $('#grid').getBoundingClientRect().bottom;
  const f = $('#places').getBoundingClientRect();
  const go = $('#go').getBoundingClientRect();
  const x = A.map((i) => {
    const r = $(`#side${i}`).getBoundingClientRect();
    return r.left + r.width / 2;
  });
  return { haut: Math.max(haut, go.bottom), bas: f.top, x, range: new Set(x.map(Math.round)).size === x.length };
}

// ---- Choix du niveau : une photo par niveau, Aléatoire, et l'interrupteur des objets
export const HASARD = 'hasard';
export const OBJETS = 'objets';
let tuiles = {};

function initNiveaux(h) {
  const g = $('#nivgrid');
  g.innerHTML = STAGES.map((s) => `<button class="niv" data-n="${s.id}"><span class="vue"><img src="${MINI[s.id] || ''}" alt=""></span><b>${esc(s.name)}</b></button>`).join('')
    + `<button class="niv hasard" data-n="${HASARD}"><span class="vue bande">${STAGES.map((s) => `<img src="${MINI[s.id] || ''}" alt="">`).join('')}</span><b>Aléatoire</b></button>`
    + `<button class="btn ghost" id="nivobj" data-n="${OBJETS}"></button>`;
  tuiles = {};
  for (const el of g.querySelectorAll('[data-n]')) tuiles[el.dataset.n] = el;
  g.addEventListener('click', (e) => {
    const el = e.target.closest('[data-n]');
    if (!el) return;
    if (e.detail > 0) el.blur();
    h.nivChoix(el.dataset.n);
  });
  // La souris qui passe choisit la tuile ; un écran qui s'ouvre sous une souris immobile n'y change rien
  g.addEventListener('pointermove', (e) => {
    const el = e.pointerType === 'mouse' && e.target.closest('[data-n]');
    if (el) h.nivSurvol(el.dataset.n);
  });
}

export function renderNiveaux(cur, items, tirage = false, choisi = false) {
  $('#niveaux').classList.toggle('tirage', tirage);
  for (const k in tuiles) {
    tuiles[k].classList.toggle('on', k === cur);
    tuiles[k].classList.toggle('choisi', choisi && k === cur);
  }
  const o = tuiles[OBJETS];
  o.textContent = `Objets : ${items ? 'Oui' : 'Non'}`;
  o.classList.toggle('off', !items);
  const st = STAGES.find((s) => s.id === cur);
  $('#nivtexte').textContent = tirage ? (choisi && st ? `${st.name} !` : 'Le sort décide…') : st ? st.blurb : cur === OBJETS
    ? (items ? 'Un objet tombe du ciel toutes les 10 secondes environ.' : 'Combat sans objets.')
    : 'Un niveau au hasard, et un autre à chaque revanche.';
  if (!tirage) tuiles[cur]?.scrollIntoView({ block: 'nearest' });
}

// ---- L'aventure : une carte de dix étapes
let etapes = {};
export const etoiles = (n) => '★'.repeat(n) + '☆'.repeat(3 - n);

function initCarte(h) {
  const g = $('#cartegrid');
  g.innerHTML = ETAPES.map((e, k) => {
    const s = STAGES.find((x) => x.id === e.stage);
    return `<button class="niv" data-k="${k}"><span class="vue"><img src="${MINI[s.id] || ''}" alt=""></span><i class="num">${k + 1}</i>${estBoss(e) ? '<i class="boss">Boss</i>' : ''}<b>${esc(e.nom || s.name)}</b><em></em></button>`;
  }).join('');
  etapes = {};
  for (const el of g.children) etapes[el.dataset.k] = el;
  $('#cartgo').addEventListener('click', h.carteGo);
  g.addEventListener('click', (e) => {
    const el = e.target.closest('.ici');
    if (!el) return;
    if (e.detail > 0) el.blur();
    h.carteGo();
  });
}

export function renderCarte({ etoiles: L, duo, partie: p, enCours, vies }) {
  const terre = aTerre(p);
  for (const k in etapes) {
    const el = etapes[k];
    const ici = +k === p.etape;
    const fait = +k < p.etape;
    el.classList.toggle('on', ici);
    el.classList.toggle('ici', ici);
    el.classList.toggle('ferme', !ici && !fait);
    el.setAttribute('aria-disabled', !ici);
    el.querySelector('em').textContent = ici ? (terre ? 'Continuer ?' : enCours ? 'À toi !' : 'Départ') : fait ? etoiles(L[k]) : 'À venir';
  }
  $('#cartetotal').textContent = `${L.reduce((a, b) => a + b, 0)} étoiles sur ${ETAPES.length * 3}`;
  $('#cartvies').innerHTML = vies.map((v) => `<span class="jv">${img(v.key)}<b>${esc(v.nom)}</b><span class="stk">${Array.from({ length: VIES }, (_, i) => `<i${i < v.n ? '' : ' class="lost"'}></i>`).join('')}</span></span>`).join('')
    + `<span class="cont">Continues : ${reste(p)}</span>`;
  $('#cartgo').textContent = terre ? 'Continuer' : enCours ? 'Étape suivante' : 'C’est parti !';
  const vous = duo ? 'vous en rend cinq chacun' : 't’en rend cinq';
  $('#cartetexte').textContent = terre ? `Plus de vies ! Repartir d’ici coûte un continue et ${vous}.` : texteDe(p.etape, duo);
  etapes[p.etape]?.scrollIntoView({ block: 'nearest' });
}

const TUILES = () => tuiles;
// La tuile voisine dans une direction, d'après leur place à l'écran (deux ou cinq colonnes)
export function voisinNiveau(cur, dir, tuiles = TUILES()) {
  const mid = (el) => {
    const r = el.getBoundingClientRect();
    return [r.left + r.width / 2, r.top + r.height / 2];
  };
  const [x, y] = mid(tuiles[cur]);
  const [ux, uy] = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[dir];
  let best = null;
  let score = Infinity;
  let loin = null; // rien de ce côté : on repart de l'autre bout
  let scoreLoin = Infinity;
  for (const k in tuiles) {
    if (k === cur) continue;
    const [a, b] = mid(tuiles[k]);
    const av = (a - x) * ux + (b - y) * uy;
    const cote = Math.abs((a - x) * uy) + Math.abs((b - y) * ux);
    if (ux && cote > 20) continue;
    if (av > 5 && av + cote * 2 < score) [best, score] = [k, av + cote * 2];
    if (av < -5 && av + cote * 0.5 < scoreLoin) [loin, scoreLoin] = [k, av + cote * 0.5];
  }
  return best || loin || cur;
}

export function setResultChoice(i) {
  ['#again', '#autreniveau', '#change'].forEach((s, k) => $(s).classList.toggle('sel', i === k));
}

// ---- Barre des pourcentages
let hudCache = [];
let hudMax = [];
let pctEls = [];
let stkEls = [];
let pcEls = [];

export function setupHUD(sim, labels) {
  const hud = $('#hud');
  hud.innerHTML = sim.fighters
    .map((f, i) => {
      const pal = palOf(f.c, f.alt);
      return `<div class="pc" style="--c:${labels[i].color};--m:${pal.main}">
        <span class="ph">${img(portrait(f.c, f.alt))}</span>
        <span class="nm"><em>${labels[i].label}</em> ${esc(nomDe(f.c, f.alt))}</span>
        <strong class="pct">0<small>%</small></strong><span class="stk"></span></div>`;
    })
    .join('');
  pcEls = [...hud.querySelectorAll('.pc')];
  pctEls = [...hud.querySelectorAll('.pct')];
  stkEls = [...hud.querySelectorAll('.stk')];
  hudMax = sim.fighters.map((f, i) => labels[i].max || f.vies); // aventure : les vies déjà perdues se voient
  hudCache = sim.fighters.map(() => ({ pct: -1, stocks: -1, out: false }));
  hud.className = `n${sim.fighters.length}`;
  hud.hidden = false;
  updateHUD(sim);
}

export function hideHUD() {
  $('#hud').hidden = true;
}

const PCT_STOPS = [[0, [255, 255, 255]], [45, [255, 236, 120]], [90, [255, 168, 64]], [140, [255, 78, 52]], [200, [190, 20, 40]]];
function pctColor(p) {
  let a = PCT_STOPS[0];
  for (const b of PCT_STOPS) {
    if (p <= b[0]) {
      const k = b[0] === a[0] ? 1 : (p - a[0]) / (b[0] - a[0]);
      const c = a[1].map((v, i) => Math.round(v + (b[1][i] - v) * k));
      return `rgb(${c})`;
    }
    a = b;
  }
  return 'rgb(190,20,40)';
}

export function updateHUD(sim) {
  sim.fighters.forEach((f, i) => {
    const c = hudCache[i];
    const pct = Math.floor(f.pct);
    if (pct !== c.pct) {
      c.pct = pct;
      pctEls[i].firstChild.nodeValue = String(pct);
      pctEls[i].style.color = pctColor(f.pct);
    }
    const st = Math.max(0, f.stocks);
    if (st !== c.stocks) {
      c.stocks = st;
      stkEls[i].innerHTML = Array.from({ length: hudMax[i] }, (_, k) => `<i${k < st ? '' : ' class="lost"'}></i>`).join('');
    }
    const out = f.state === 'out';
    if (out !== c.out) {
      c.out = out;
      pcEls[i].classList.toggle('out', out);
    }
  });
}

export function bump(i) {
  const el = pctEls[i];
  if (!el) return;
  el.classList.remove('bump');
  void el.offsetWidth;
  el.classList.add('bump');
}

// ---- Bandeaux et flashs
let bannerT = 0;
export function banner(text, cls = '', ms = 900, sous = '') {
  const b = $('#banner');
  b.textContent = text;
  if (sous) b.appendChild(document.createElement('small')).textContent = sous;
  b.className = '';
  void b.offsetWidth;
  b.className = `show ${cls}`;
  b.style.animationDuration = `${ms}ms`;
  clearTimeout(bannerT);
  bannerT = setTimeout(() => {
    b.className = '';
  }, ms + 30);
}

// La foule scande un nom : il bat dans les deux coins du haut, sur ses quatre cris
let scandeT = 0;
export function scande(nom, color) {
  const e = $('#scande');
  for (const s of e.children) s.textContent = `${nom} !`;
  e.style.setProperty('--c', color);
  e.className = '';
  void e.offsetWidth;
  e.className = 'on';
  clearTimeout(scandeT);
  scandeT = setTimeout(() => { e.className = ''; }, 4300);
}

export function clearBanner() {
  $('#scande').className = '';
  clearTimeout(bannerT);
  $('#banner').className = '';
}

export function flash(color = '#ffffff', strength = 0.6) {
  if (REDUCED) return;
  const f = $('#flash');
  f.style.transition = 'none';
  f.style.background = color;
  f.style.opacity = String(strength);
  void f.offsetWidth;
  f.style.transition = 'opacity .5s ease-out';
  f.style.opacity = '0';
}

export function setFocusHint(on) {
  const el = $('#focus');
  if (el.hidden === !on) return;
  el.hidden = !on;
}

export function setPauseButton(on) {
  $('#pausebtn').hidden = !on;
}

// ---- Résultats
export function showResults(r) {
  $('#restitle').textContent = r.title;
  $('#ressub').textContent = r.sub;
  ['#again', '#autreniveau', '#change'].forEach((s, k) => ($(s).textContent = (r.boutons || ['Revanche', 'Autre niveau', 'Autres combattants'])[k]));
  const head = r.players
    .map((p) => `<span class="h" style="--c:${p.color};--m:${p.main}">${img(p.key)}${p.label}</span>`)
    .join('');
  const rows = r.rows
    .map((row) => {
      const best = row.best;
      const vals = row.vals
        .map((v, i) => `<span class="v${best === i ? ' win' : ''}">${v}</span>`)
        .join('');
      return `<span class="lab">${row.label}</span>${vals}`;
    })
    .join('');
  $('#results').classList.toggle('foule', r.players.length > 2);
  $('#restable').style.setProperty('--n', r.players.length);
  $('#restable').innerHTML = `<span></span>${head}${rows}`;
  show('results');
}

// La part de l'écran que laisse le tableau : [largeur, hauteur], de 0 à 1
export function placeLibre() {
  const p = $('#results .panel');
  const W = window.innerWidth;
  const H = window.innerHeight;
  // À côté, ou au-dessus : là où il reste le plus de place (téléphone couché : une bande à gauche)
  if (p.offsetLeft > W * 0.3 || p.offsetLeft / W > p.offsetTop / H) return [Math.max(0.2, p.offsetLeft / W), 1];
  return [1, Math.max(0.3, p.offsetTop / H)];
}

// ---- Fin de l'aventure
const LAURIER = { or: 'Trophée d’or', argent: 'Trophée d’argent', bronze: 'Trophée de bronze' };
// ---- Les cinématiques : le bouton pour passer, et l'écran qui suit le « Game over »
export function setFilm(on) {
  document.body.classList.toggle('film', on);
  $('#passer').hidden = true;
}
export function setPasser(on) {
  $('#passer').hidden = !on;
}
export function showChute(texte) {
  $('#chutetexte').textContent = texte;
  show('chute');
}
export function setChuteChoice(i) {
  ['#chuterejoue', '#chutecarte', '#chuteautre'].forEach((s, k) => $(s).classList.toggle('sel', i === k));
}

export function showSacre(o) {
  $('#sacretitre').textContent = `${o.nom} ${o.duo ? 'ont' : 'a'} fini l’aventure !`;
  $('#sacremetal').textContent = `${LAURIER[o.metal]} !`;
  $('#sacre').dataset.m = o.metal;
  $('#sacretexte').textContent = o.continues ? `Avec ${o.continues} continue${o.continues > 1 ? 's' : ''}. ${o.continues > 1 ? 'Un seul, et c’est l’argent. ' : ''}Sans aucun, c’est l’or.` : 'Sans un seul continue. Chapeau !';
  show('sacre');
}
export function setSacreChoice(i) {
  ['#sacretroph', '#sacrerejoue', '#sacreaccueil'].forEach((s, k) => $(s).classList.toggle('sel', i === k));
}

// ---- La collection
let cases = {};
function initTrophees(h) {
  const g = $('#trophgrid');
  const vise = (e) => {
    const el = e.target.closest('[data-v]');
    if (el) h.tropheeChoix(+el.dataset.v);
  };
  g.addEventListener('click', vise);
  g.addEventListener('pointermove', (e) => e.pointerType === 'mouse' && vise(e));
}
const compte = (t) => METAUX.filter((m) => t[m]).map((m) => `<i class="med" data-m="${m}">${t[m]}</i>`).join('');
export function renderTrophees(L) {
  const g = $('#trophgrid');
  g.innerHTML = L.map((o, i) => `<button class="troph${o.metal ? '' : ' vide'}" data-v="${i}">
    <span class="vue">${o.photo ? `<img src="${o.photo}" alt="">` : o.key ? img(o.key) : ''}</span><b>${esc(o.nom)}</b><em>${o.t ? compte(o.t) : 'À gagner'}</em></button>`).join('');
  cases = {};
  for (const el of g.children) cases[el.dataset.v] = el;
  const n = L.filter((o) => o.t).length;
  $('#trophtotal').textContent = n ? `${n} combattant${n > 1 ? 's' : ''} sacré${n > 1 ? 's' : ''}` : 'Vitrine vide';
}
// Rend la place libre pour le trophée en 3D
export function viseTrophee(i, o) {
  for (const k in cases) cases[k].classList.toggle('on', +k === i);
  cases[i]?.scrollIntoView({ block: 'nearest' });
  $('#trophnom').textContent = o.nom;
  $('#trophtexte').textContent = o.metal ? `${LAURIER[o.metal]}. Aventure finie ${total(o.t)} fois.` : `Finis l’aventure avec ${o.nom} pour gagner son trophée : or sans continue, argent avec un, bronze avec deux.`;
  const r = $('#trophplace').getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height };
}
export const voisinTrophee = (cur, dir) => +voisinNiveau(String(cur), dir, cases);

// ---- Commandes tactiles (joueur 1 contre l'ordi)
export function setupTouch() {
  const stick = $('#stick');
  const knob = stick.querySelector('i');
  let id = null;
  let cx = 0;
  let cy = 0;
  const setDir = (dx, dy) => {
    const r = 46;
    const m = Math.hypot(dx, dy);
    const k = m > r ? r / m : 1;
    knob.style.transform = `translate(${dx * k}px,${dy * k}px)`;
    const was = touch.u;
    touch.l = +(dx < -20);
    touch.r = +(dx > 20);
    touch.d = +(dy > 28);
    touch.u = +(dy < -30);
    touch.j = touch.u;
    if (touch.u && !was) {
      touchPress('u');
      touchPress('j');
    }
  };
  stick.addEventListener('pointerdown', (e) => {
    id = e.pointerId;
    stick.setPointerCapture(id);
    const b = stick.getBoundingClientRect();
    cx = b.left + b.width / 2;
    cy = b.top + b.height / 2;
    setDir(e.clientX - cx, e.clientY - cy);
  });
  stick.addEventListener('pointermove', (e) => {
    if (e.pointerId === id) setDir(e.clientX - cx, e.clientY - cy);
  });
  const end = (e) => {
    if (e.pointerId !== id) return;
    id = null;
    setDir(0, 0);
  };
  stick.addEventListener('pointerup', end);
  stick.addEventListener('pointercancel', end);
  const btn = (sel, act) => {
    const b = $(sel);
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      touchPress(act);
    });
    const up = () => {
      touch[act] = 0;
    };
    b.addEventListener('pointerup', up);
    b.addEventListener('pointercancel', up);
    b.addEventListener('pointerleave', up);
  };
  btn('#thit', 'a');
  btn('#tjump', 'j');
  btn('#tthrow', 't');
  btn('#tgarde', 'b');
  btn('#tnargue', 'n');
}

// Le bouton Lancer n'est là que quand il sert (objet en main, objet qui arrive)
let throwShown = false;
export function setThrowButton(on) {
  if (on === throwShown) return;
  throwShown = on;
  $('#tthrow').classList.toggle('on', on);
}

export function setTouchVisible(on) {
  $('#touch').hidden = !on;
  document.body.classList.toggle('touchui', on);
}
