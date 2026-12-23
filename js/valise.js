// Emporter ses persos : un code à copier ici, à coller dans un autre navigateur. Aucun serveur, aucun fichier.
// Coller ajoute sans jamais remplacer : un perso déjà présent, à l'identique, n'est pas doublé.

import { DEFAUT, MAX_PERSO, nettoie } from './perso.js';

const TETE = 'PB1.';

// Seuls les traits différents du perso de base partent dans le code : il reste court
export function emballe(liste) {
  const L = liste.map((t) => Object.fromEntries(Object.entries(nettoie(t)).filter(([k, v]) => k === 'nom' || v !== DEFAUT[k])));
  const oct = new TextEncoder().encode(JSON.stringify(L));
  let s = '';
  for (const o of oct) s += String.fromCharCode(o);
  return `${TETE}${btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}.`;
}

// Rend la liste des persos, ou null si le texte n'est pas un code entier. Les retours à la ligne d'un message ne gênent pas.
export function deballe(texte) {
  const m = String(texte).replace(/\s+/g, '').match(/PB1\.([\w-]+)\./);
  if (!m) return null;
  try {
    const s = atob(m[1].replace(/-/g, '+').replace(/_/g, '/'));
    const L = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(s, (c) => c.charCodeAt(0))));
    if (!Array.isArray(L)) return null;
    return L.filter((t) => t && typeof t === 'object' && !Array.isArray(t)).slice(0, MAX_PERSO).map(nettoie);
  } catch {
    return null;
  }
}

export function ajoute(ici, venus) {
  const cle = (t) => JSON.stringify(nettoie(t));
  const vus = new Set(ici.map(cle));
  const liste = [...ici];
  let doublons = 0;
  let refuses = 0;
  for (const t of venus) {
    if (vus.has(cle(t))) doublons++;
    else if (liste.length >= MAX_PERSO) refuses++;
    else {
      vus.add(cle(t));
      liste.push(t);
    }
  }
  return { liste, ajoutes: liste.length - ici.length, doublons, refuses };
}

const n = (k, un, des) => `${k} ${k > 1 ? des : un}`;
export function bilan({ ajoutes, doublons, refuses }) {
  const L = [];
  if (ajoutes) L.push(`${n(ajoutes, 'perso ajouté', 'persos ajoutés')}.`);
  if (doublons) L.push(ajoutes ? `${n(doublons, 'était déjà là', 'étaient déjà là')}.` : 'Tu as déjà tous ces persos ici.');
  if (refuses) L.push(`${n(refuses, 'n’a pas trouvé', 'n’ont pas trouvé')} de place : ${MAX_PERSO} persos au maximum.`);
  return L.join(' ') || 'Ce code ne contient aucun perso.';
}

// ---- Écran
const $ = (s) => document.querySelector(s);
let H = null;

export function initValise(h) {
  H = h;
  $('#vcopie').addEventListener('click', copie);
  $('#vajoute').addEventListener('click', colle);
  $('#vretour').addEventListener('click', () => H.sortie());
  $('#vcode').addEventListener('focus', () => $('#vcode').select());
}

export function ouvre() {
  $('#vmsg').textContent = '';
  $('#vcolle').value = '';
  remplit();
}

function remplit() {
  const L = H.persos();
  $('#vici').hidden = !L.length;
  $('#vvide').hidden = !!L.length;
  $('#vcode').value = L.length ? emballe(L) : '';
  $('#vnoms').textContent = L.map((t) => t.nom).join(', ');
}

async function copie() {
  const z = $('#vcode');
  let ok = false;
  try {
    await navigator.clipboard.writeText(z.value);
    ok = true;
  } catch {
    // Presse-papiers fermé dans certains cadres : l'ancienne méthode, puis la main
    z.focus();
    z.select();
    try { ok = document.execCommand('copy'); } catch { ok = false; }
  }
  H.son(ok ? 'ok' : 'back');
  $('#vmsg').textContent = ok ? 'Copié. Ouvre le jeu dans l’autre navigateur, clique sur Jouer puis « Mes persos », et colle-le.' : 'Le code est sélectionné : copie-le avec Cmd + C (ou Ctrl + C).';
}

function colle() {
  const venus = deballe($('#vcolle').value);
  if (!venus) {
    H.son('back');
    $('#vmsg').textContent = $('#vcolle').value.trim() ? 'Ce code n’est pas complet. Recopie-le en entier, de « PB1. » jusqu’au point final.' : 'Colle d’abord un code dans la case.';
    return;
  }
  const r = ajoute(H.persos(), venus);
  if (r.ajoutes) {
    H.remplace(r.liste);
    $('#vcolle').value = '';
    remplit();
  }
  H.son(r.ajoutes ? 'ok' : 'back');
  $('#vmsg').textContent = bilan(r);
}
