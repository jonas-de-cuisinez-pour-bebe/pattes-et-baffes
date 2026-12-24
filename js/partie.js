// Une partie d'aventure : cinq vies pour les dix étapes, deux continues, puis un trophée. Aucun rendu ici.
// Une partie par combattant (ou par duo), gardée d'une fois sur l'autre. Les étapes déjà ouvertes se rejouent à part, sans rien risquer.
import { nettoie } from './perso.js';
import { ROSTER } from './roster.js';

export const VIES = 5;
export const CONTINUES = 2;
export const METAUX = ['or', 'argent', 'bronze']; // indice = continues utilisés
const FIN = 10; // nombre d'étapes

// Le nom d'un combattant dans les sauvegardes. Le numéro d'un perso créé change à chaque retouche : on se fie à son nom.
export const cleDe = (c) => (c.traits ? `perso:${c.traits.nom.toLowerCase()}` : c.id);
export const cleEquipe = (L) => L.map(cleDe).sort().join('+');

export const nouvelle = (n) => ({ etape: 0, vies: Array(n).fill(VIES), continues: 0, t: 0 });
export const aTerre = (p) => p.vies.every((v) => v <= 0);
export const reste = (p) => CONTINUES - p.continues;
export const perdue = (p) => aTerre(p) && reste(p) <= 0;

// On repart au combat : à terre, cela coûte un continue et rend cinq vies ; à deux, celui qui était tombé revient avec une vie
export function repart(p) {
  if (aTerre(p)) {
    p.continues++;
    p.vies = p.vies.map(() => VIES);
  } else p.vies = p.vies.map((v) => Math.max(1, v));
  return p;
}

// Étoiles d'une étape : 3 sans perdre de vie, 2 avec une vie perdue, 1 sinon (à deux, celui qui s'en sort le mieux)
export const etoilesDe = (pertes) => Math.max(1, 3 - Math.min(...pertes));

// ---- Trophées : par combattant, combien de chaque métal
export const total = (t) => t.or + t.argent + t.bronze;
export const meilleur = (t) => METAUX.find((m) => t[m] > 0) || null;
export function gagne(T, c, continues, t) {
  const k = cleDe(c);
  const o = T[k] || { or: 0, argent: 0, bronze: 0 };
  const m = METAUX[Math.min(continues, 2)];
  T[k] = { ...o, [m]: o[m] + 1, t, ...(c.traits ? { traits: { ...c.traits } } : {}) };
  return m;
}

// ---- Sauvegarde : ne garder que ce qui est valable, et réunir deux copies (ce navigateur, le compte)
const entier = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;
const objet = (o) => (o && typeof o === 'object' && !Array.isArray(o) ? Object.entries(o).slice(0, 200) : []);
const temps = (t) => (Number.isFinite(t) && t > 0 ? t : 0);
export function nettoieParties(o) {
  const R = {};
  for (const [k, p] of objet(o)) {
    if (!p || typeof p !== 'object') continue;
    if (p.finie === true) R[k] = { finie: true, t: temps(p.t) };
    else if (entier(p.etape, 0, FIN - 1) && entier(p.continues, 0, CONTINUES) && Array.isArray(p.vies) && (p.vies.length === 1 || p.vies.length === 2) && p.vies.every((v) => entier(v, 0, VIES)))
      R[k] = { etape: p.etape, vies: p.vies.slice(), continues: p.continues, t: temps(p.t) };
  }
  return R;
}
export function nettoieTrophees(o) {
  const R = {};
  for (const [k, t] of objet(o)) {
    if (!t || !METAUX.every((m) => entier(t[m], 0, 9999)) || !total(t)) continue;
    const perso = k.startsWith('perso:');
    if (perso ? !t.traits : !ROSTER.some((c) => c.id === k)) continue;
    R[k] = { or: t.or, argent: t.argent, bronze: t.bronze, t: temps(t.t), ...(perso ? { traits: nettoie(t.traits) } : {}) };
  }
  return R;
}
export function fusionne(a, b) {
  const etoiles = a.etoiles.map((v, i) => Math.max(v, b.etoiles[i]));
  const parties = { ...a.parties };
  for (const k in b.parties) if (!parties[k] || b.parties[k].t > parties[k].t) parties[k] = b.parties[k];
  const trophees = { ...a.trophees };
  for (const k in b.trophees) {
    const x = trophees[k];
    const y = b.trophees[k];
    trophees[k] = x ? { ...(y.t > x.t ? y : x), ...Object.fromEntries(METAUX.map((m) => [m, Math.max(x[m], y[m])])) } : y;
  }
  return { etoiles, parties, trophees };
}
