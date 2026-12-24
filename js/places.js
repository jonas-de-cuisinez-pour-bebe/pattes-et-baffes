// Les quatre places du combat : qui les occupe, avec quelle étiquette, et où sont posés les jetons. Aucun rendu ici.
// mode : 0 = humain, 1 à 3 = ordi de niveau 1, 2, 3, −1 = personne. La place 0 est toujours un humain.
// locked[i] : le jeton de la place i est posé sur la case cur[i].
// Un humain dont le jeton n'est pas posé l'a dans la main. tient[p] : le jeton d'ordi que tient la main p (−1 : aucun).

// S.solo : l'aventure, une ou deux places, des humains seulement. S.duo : on y joue à deux.
// Pendant ce temps, S.baston garde qui occupe les places de la baston.
export function versAventure(S, oui) {
  if (oui && !S.solo) S.baston = S.mode.slice();
  if (!oui && S.solo) S.mode = S.baston;
  S.solo = oui;
  if (oui) S.mode = [0, S.duo ? 0 : -1, -1, -1];
}
export const modesBaston = (S) => (S.solo ? S.baston : S.mode);

export const actives = (S) => [0, 1, 2, 3].filter((i) => S.mode[i] >= 0);
export const humains = (S) => actives(S).filter((i) => S.mode[i] === 0);
export const prets = (S) => actives(S).every((i) => S.locked[i]);

export const valide = (m) => Array.isArray(m) && m.length === 4 && m[0] === 0
  && m.every((v) => Number.isInteger(v) && v >= -1 && v <= 3) && m.filter((v) => v >= 0).length >= 2;

// J1, J2… pour les humains ; ORDI, ou ORDI 3 s'il y en a plusieurs
export function etiquette(S, i) {
  if (S.mode[i] === 0) return `J${i + 1}`;
  return S.mode.filter((m) => m > 0).length > 1 ? `ORDI ${i + 1}` : 'ORDI';
}

// Combien de places avant celle-ci ont pris le même combattant : le numéro de sa tenue
export const tenue = (S, i) => actives(S).filter((k) => k < i && S.cur[k] === S.cur[i]).length;

// ---- Les jetons
export const enMain = (S, p) => (S.tient[p] >= 0 ? S.tient[p] : S.mode[p] === 0 && !S.locked[p] ? p : -1);

// Repose le jeton d'ordi que tient la main p là où il était
export function repose(S, p) {
  const t = S.tient[p];
  if (t < 0) return false;
  S.cur[t] = S.avant[p];
  S.locked[t] = true;
  S.tient[p] = -1;
  return true;
}

// La main p prend un jeton : le sien, ou celui d'un ordi que personne ne tient
export function prend(S, p, i) {
  if (S.mode[p] !== 0 || !S.locked[i] || (i !== p && !(S.mode[i] > 0))) return false;
  repose(S, p);
  if (i !== p) {
    S.avant[p] = S.cur[i];
    S.tient[p] = i;
  }
  S.locked[i] = false;
  return true;
}

// Pose sur la case n le jeton que tient la main p. Rend la place de ce jeton (−1 : la main est vide)
export function pose(S, p, n) {
  const t = enMain(S, p);
  if (t < 0) return -1;
  S.cur[t] = n;
  S.locked[t] = true;
  if (t !== p) S.tient[p] = -1;
  return t;
}

// ---- Les places
// Change une place : 0 humain, 1 à 3 ordi, −1 personne. Rend false si c'est impossible.
export function change(S, p, v, humainPossible) {
  if (p < 1 || S.mode[p] === v) return false;
  if (v === 0 && !humainPossible) return false;
  if (v < 0 && actives(S).length <= (S.solo ? 1 : 2)) return false;
  if (S.solo && (p > 1 || v > 0)) return false; // l'aventure : un ou deux humains
  if (S.mode[p] > 0 && v > 0) { // seul le niveau change : le jeton reste où il est
    S.mode[p] = v;
    return true;
  }
  for (let q = 0; q < 4; q++) if (S.tient[q] === p) S.tient[q] = -1;
  repose(S, p);
  S.mode[p] = v;
  S.locked[p] = v > 0; // le jeton d'un ordi est toujours déjà posé
  return true;
}

// Un combattant au hasard, que personne n'a pris
export function libre(S, n, hasard = Math.random) {
  const pris = actives(S).map((i) => S.cur[i]);
  const L = Array.from({ length: n }, (_, i) => i).filter((i) => !pris.includes(i));
  return L[Math.floor(hasard() * L.length)] ?? 0;
}

// À l'ouverture de l'écran : chaque humain a son jeton en main, ceux des ordis sont posés. n : nombre de combattants.
export function debut(S, n) {
  S.tient = [-1, -1, -1, -1];
  S.avant = [0, 0, 0, 0];
  for (let i = 0; i < 4; i++) {
    if (!(S.cur[i] < n)) S.cur[i] = 0;
    S.locked[i] = S.mode[i] > 0;
  }
}

// ---- Les équipes. S.equipes : on joue en équipes ; S.eq[i] : 0 rouge, 1 bleue. Il faut être au moins trois.
export const EQUIPES = ['rouge', 'bleue'];
export const parEquipes = (S) => !!S.equipes && actives(S).length > 2;
export const campsPrets = (S) => !parEquipes(S) || new Set(actives(S).map((i) => S.eq[i])).size === 2;

// Les humains ensemble contre les ordis ; sans ce mélange, une place sur deux
export function formeEquipes(S) {
  const A = actives(S);
  const H = humains(S);
  const mixte = H.length > 1 && H.length < A.length;
  A.forEach((i, k) => (S.eq[i] = mixte ? +(S.mode[i] > 0) : k % 2));
}
