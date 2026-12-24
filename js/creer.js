// Écran « Crée ton perso » : photo ou réglages à la main, aperçu en 3D à côté.

import { CHOIX, PALETTES, DEFAUT, nettoie, fiche, ESSAI } from './perso.js';
import { prepare, lisPhoto } from './photo.js';

const $ = (s) => document.querySelector(s);

const ONGLETS = {
  visage: { titre: 'Visage', lignes: [['c', 'visage', 'Forme'], ['k', 'peau', 'Peau'], ['c', 'yeux', 'Yeux'], ['m', 'taille_yeux', 'Taille des yeux'], ['m', 'ecart_yeux', 'Écart des yeux'], ['k', 'iris', 'Couleur des yeux'], ['c', 'sourcils', 'Sourcils'], ['c', 'nez', 'Nez'], ['m', 'taille_nez', 'Taille du nez'], ['c', 'bouche', 'Bouche'], ['m', 'largeur_bouche', 'Largeur'], ['m', 'levres', 'Lèvres'], ['m', 'oreilles', 'Oreilles'], ['m', 'menton', 'Menton'], ['m', 'joues', 'Joues'], ['m', 'front', 'Front'], ['b', 'taches', 'Taches de rousseur'], ['b', 'cils', 'Cils marqués']] },
  cheveux: { titre: 'Cheveux', lignes: [['c', 'coiffure', 'Coiffure'], ['c', 'frange', 'Frange'], ['k', 'cheveux', 'Couleur'], ['c', 'barbe', 'Barbe'], ['k', 'barbe_c', 'Couleur de barbe', 'cheveux']] },
  look: { titre: 'Look', lignes: [['c', 'lunettes', 'Lunettes'], ['k', 'lunettes_c', 'Couleur'], ['c', 'chapeau', 'Chapeau'], ['k', 'chapeau_c', 'Couleur', 'haut_c'], ['c', 'oeil', 'Bandeau de pirate'], ['c', 'crochet', 'Crochet'], ['c', 'epee', 'Épée'], ['c', 'haut', 'Haut'], ['k', 'haut_c', 'Couleur'], ['c', 'carrure', 'Carrure'], ['b', 'boucles_oreilles', 'Boucles d’oreilles']] },
  combat: { titre: 'Combat', lignes: [['c', 'combat', 'Style']] },
};

const MESSAGES = {
  format: 'Je n’arrive pas à ouvrir cette image. Essaie avec un JPEG ou un PNG.',
  indisponible: 'La lecture de photo n’est pas disponible ici. Ouvre le jeu depuis claude.ai, ou règle ton perso à la main.',
  refus: 'Sans ton accord, je ne peux pas lire la photo. Tu peux tout régler à la main.',
  limite: 'Trop de demandes d’un coup. Réessaie dans quelques minutes.',
  visage: 'Je ne vois pas de visage sur cette photo. Essaie de face, bien éclairé.',
  rate: 'La lecture de la photo a raté. Réessaie, ou règle ton perso à la main.',
};

let H = null; // fonctions données par main.js : apercu(fiche, joie), garde(traits), supprime(), sortie(), son(nom)
let T = { ...DEFAUT };
let onglet = 'visage';
let flux = null;
let lecture = null;
let attente = 0;

const dis = (t, ton = '') => { const e = $('#cmsg'); e.textContent = t; e.className = `cmsg ${ton}`; };
const montre = (joie = false) => H.apercu(fiche(T, ESSAI), joie);
// Pendant qu'on fait glisser un curseur, on ne refait le bonhomme que quelques fois par seconde
function bientot() {
  if (attente) return;
  attente = setTimeout(() => { attente = 0; montre(); }, 90);
}

function ligne([type, cle, lib, pal]) {
  const row = document.createElement('div');
  row.className = 'cl';
  const lab = document.createElement('span');
  lab.textContent = lib;
  lab.id = `cl-${cle}`;
  row.append(lab);
  if (type === 'c') {
    const vals = Object.keys(CHOIX[cle]);
    const box = document.createElement('div');
    box.className = 'cpick';
    const v = document.createElement('b');
    v.setAttribute('aria-live', 'polite');
    const ecrit = () => { v.textContent = CHOIX[cle][T[cle]]; };
    const btn = (d, txt, nom) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = txt;
      b.setAttribute('aria-label', `${lib} : ${nom}`);
      b.addEventListener('click', () => {
        T[cle] = vals[(vals.indexOf(T[cle]) + d + vals.length) % vals.length];
        ecrit();
        H.son('move');
        montre();
      });
      return b;
    };
    ecrit();
    box.append(btn(-1, '‹', 'précédent'), v, btn(1, '›', 'suivant'));
    row.append(box);
  } else if (type === 'm') {
    const r = document.createElement('input');
    r.type = 'range';
    r.min = 0;
    r.max = 100;
    r.value = Math.round(T[cle] * 100);
    r.setAttribute('aria-labelledby', lab.id);
    r.addEventListener('input', () => { T[cle] = r.value / 100; bientot(); });
    row.append(r);
  } else if (type === 'k') {
    const box = document.createElement('div');
    box.className = 'csw';
    const libre = document.createElement('input');
    const marque = () => { for (const b of box.querySelectorAll('button')) b.classList.toggle('on', b.dataset.c === T[cle]); libre.value = T[cle]; };
    for (const c of PALETTES[pal || cle]) {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.c = c;
      b.style.background = c;
      b.setAttribute('aria-label', `${lib} ${c}`);
      b.addEventListener('click', () => { T[cle] = c; marque(); H.son('move'); montre(); });
      box.append(b);
    }
    libre.type = 'color';
    libre.title = 'Une autre couleur';
    libre.setAttribute('aria-label', `${lib} : une autre couleur`);
    libre.addEventListener('input', () => { T[cle] = libre.value; marque(); bientot(); });
    box.append(libre);
    marque();
    row.append(box);
  } else {
    const c = document.createElement('input');
    c.type = 'checkbox';
    c.checked = T[cle];
    c.setAttribute('aria-labelledby', lab.id);
    c.addEventListener('change', () => { T[cle] = c.checked; H.son('move'); montre(); });
    row.append(c);
  }
  return row;
}

function dessine() {
  const tabs = $('#ctabs');
  tabs.replaceChildren(...Object.entries(ONGLETS).map(([k, o]) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `btn sm${k === onglet ? '' : ' ghost'}`;
    b.textContent = o.titre;
    b.setAttribute('aria-pressed', String(k === onglet));
    b.addEventListener('click', () => { onglet = k; H.son('move'); dessine(); });
    return b;
  }));
  const L = $('#clignes');
  L.replaceChildren(...ONGLETS[onglet].lignes.map(ligne));
  if (onglet === 'combat') {
    const p = document.createElement('p');
    p.className = 'mini';
    p.textContent = 'Équilibré se joue comme Léon, Rapide comme Filou, Costaud comme Bourru.';
    L.append(p);
  }
  L.scrollTop = 0;
}

function coupeCamera() {
  if (flux) for (const t of flux.getTracks()) t.stop();
  flux = null;
  $('#cvideo').srcObject = null;
  $('#ccam').hidden = true;
}

async function ouvreCamera() {
  if (flux) return;
  dis('');
  try {
    flux = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 960 } } });
  } catch (e) {
    dis(e?.name === 'NotFoundError' ? 'Aucune caméra trouvée. Choisis plutôt une photo.' : 'La caméra n’est pas accessible ici. Choisis plutôt une photo.', 'ko');
    return;
  }
  if ($('#creer').hidden) return coupeCamera();
  const v = $('#cvideo');
  v.srcObject = flux;
  $('#ccam').hidden = false;
  v.play().catch(() => {});
}

function declenche() {
  const v = $('#cvideo');
  if (!v.videoWidth) return;
  const c = document.createElement('canvas');
  c.width = v.videoWidth;
  c.height = v.videoHeight;
  c.getContext('2d').drawImage(v, 0, 0);
  coupeCamera();
  H.son('ok');
  c.toBlob((b) => b && analyse(b), 'image/jpeg', 0.92);
}

async function analyse(blob) {
  lecture?.abort();
  const moi = (lecture = new AbortController());
  $('#creer').classList.add('lit');
  dis('Je regarde ta tête…', 'lit');
  try {
    const t = await lisPhoto(blob, moi.signal);
    if (lecture !== moi) return;
    // Le nom, la carrure, l'attirail de pirate et le style de combat ne se devinent pas sur une photo : ils restent comme ils sont
    T = { ...t, nom: T.nom, carrure: T.carrure, combat: T.combat, oeil: T.oeil, crochet: T.crochet, epee: T.epee };
    dessine();
    montre(true);
    H.son('win');
    dis('Et voilà ! Retouche ce que tu veux, puis garde-le.', 'ok');
  } catch (e) {
    if (lecture !== moi || e.code === 'annule') return;
    dis(MESSAGES[e.code] || MESSAGES.rate, 'ko');
  } finally {
    if (lecture === moi) {
      lecture = null;
      $('#creer').classList.remove('lit');
    }
  }
}

function hasard() {
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const t = { nom: T.nom };
  for (const k in CHOIX) t[k] = pick(Object.keys(CHOIX[k]));
  if (Math.random() < 0.6) t.barbe = 'aucune';
  if (Math.random() < 0.6) t.lunettes = 'aucune';
  if (Math.random() < 0.6) t.chapeau = 'aucun';
  if (Math.random() < 0.85) t.oeil = 'aucun';
  if (Math.random() < 0.85) t.crochet = 'aucun';
  if (Math.random() < 0.8) t.epee = 'aucune';
  for (const k of ['taille_yeux', 'ecart_yeux', 'taille_nez', 'largeur_bouche', 'levres', 'oreilles', 'menton', 'front', 'joues']) t[k] = Math.random();
  t.peau = pick(PALETTES.peau);
  t.cheveux = t.barbe_c = pick(PALETTES.cheveux);
  t.iris = pick(PALETTES.iris);
  t.haut_c = pick(PALETTES.haut_c);
  t.chapeau_c = pick(PALETTES.haut_c);
  t.lunettes_c = pick(PALETTES.lunettes_c);
  T = nettoie(t);
  dessine();
  montre();
  H.son('move');
}

export function initCreer(h) {
  H = h;
  const on = (id, fn) => $(id).addEventListener('click', fn);
  on('#cphoto', ouvreCamera);
  on('#cclic', declenche);
  on('#cstop', coupeCamera);
  on('#cfichier', () => $('#cfile').click());
  on('#chasard', hasard);
  $('#cfile').addEventListener('change', (e) => {
    const f = e.target.files[0];
    e.target.value = '';
    if (f) analyse(f);
  });
  // Une photo collée ou déposée sur la page marche aussi
  const image = (L) => [...(L || [])].find((f) => f.type.startsWith('image/'));
  const ouvert = () => !$('#creer').hidden && !!window.claude?.use;
  window.addEventListener('paste', (e) => {
    const f = ouvert() && image(e.clipboardData?.files);
    if (f) { e.preventDefault(); coupeCamera(); analyse(f); }
  });
  window.addEventListener('dragover', (e) => { if (ouvert()) e.preventDefault(); });
  window.addEventListener('drop', (e) => {
    if (!ouvert()) return;
    e.preventDefault();
    const f = image(e.dataTransfer?.files);
    if (f) { coupeCamera(); analyse(f); }
  });
  $('#cnom').addEventListener('input', (e) => { T.nom = e.target.value; });
  on('#cgarde', () => { const t = nettoie({ ...T, nom: $('#cnom').value }); ferme(); H.garde(t); });
  on('#csuppr', () => {
    const b = $('#csuppr');
    // Deux appuis : le premier demande confirmation
    if (!b.classList.contains('sur')) { b.classList.add('sur'); b.textContent = 'Vraiment ?'; return; }
    ferme();
    H.supprime();
  });
  on('#cretour', () => { ferme(); H.sortie(); });
}

export function ouvre(traits) {
  // Hors de claude.ai (GitHub Pages, en local), personne ne peut lire la photo : pas de boutons qui ne mènent à rien
  const lit = !!window.claude?.use;
  $('#cphoto').hidden = $('#cfichier').hidden = $('#cavis').hidden = !lit;
  T = nettoie(traits || DEFAUT);
  onglet = 'visage';
  $('#cnom').value = traits ? T.nom : '';
  T.nom = traits ? T.nom : '';
  const b = $('#csuppr');
  b.hidden = !traits;
  b.classList.remove('sur');
  b.textContent = 'Supprimer';
  dis('Prends un selfie de face, bien éclairé : ton perso arrive tout seul.');
  prepare();
  dessine();
  montre();
}

export function ferme() {
  clearTimeout(attente);
  attente = 0;
  lecture?.abort();
  lecture = null;
  $('#creer').classList.remove('lit');
  coupeCamera();
}
