// Quels persos existent, d'un appareil à l'autre. Chaque perso a une empreinte et une date : positive quand il a été ajouté,
// négative quand il a été supprimé. La plus récente gagne. Un stockage vidé n'a aucune date : il ne supprime donc jamais rien.
import { DEFAUT, MAX_PERSO, nettoie } from './perso.js';

const MAX_DATES = 400;

// Seuls les traits différents du perso de base comptent : un nouveau trait ajouté au jeu ne change pas l'empreinte des anciens
export function empreinte(t) {
  const s = JSON.stringify(Object.entries(nettoie(t)).filter(([k, v]) => k === 'nom' || v !== DEFAUT[k]).sort(([a], [b]) => (a < b ? -1 : 1)));
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  return (a >>> 0).toString(36) + (b >>> 0).toString(36);
}

export function nettoieDates(d) {
  const o = {};
  if (d && typeof d === 'object' && !Array.isArray(d)) for (const [k, v] of Object.entries(d)) if (/^[a-z0-9]{2,16}$/.test(k) && Number.isFinite(v) && v) o[k] = v;
  const L = Object.entries(o);
  return L.length <= MAX_DATES ? o : Object.fromEntries(L.sort((x, y) => Math.abs(y[1]) - Math.abs(x[1])).slice(0, MAX_DATES));
}

// La liste vient de changer ici : on date ce qui arrive et ce qui part
export function note(dates, avant, apres, t = Date.now()) {
  const o = { ...dates };
  const A = new Set(avant.map(empreinte));
  const B = new Set(apres.map(empreinte));
  const date = (k) => Math.max(t, Math.abs(o[k] || 0) + 1);
  for (const k of A) if (!B.has(k)) o[k] = -date(k);
  for (const k of B) if (!A.has(k)) o[k] = date(k);
  return nettoieDates(o);
}

export function nettoieRegistre(d) {
  const L = Array.isArray(d?.persos) ? d.persos : [];
  return { persos: L.filter((t) => t && typeof t === 'object' && !Array.isArray(t)).map(nettoie), dates: nettoieDates(d?.dates) };
}

// Réunit deux registres : ceux d'ici d'abord, puis ceux de l'autre, sans doubler
export function reunit(a, b) {
  const dates = { ...a.dates };
  for (const [k, v] of Object.entries(b.dates)) if (!dates[k] || Math.abs(v) > Math.abs(dates[k])) dates[k] = v;
  const vus = new Set();
  const persos = [];
  for (const t of [...a.persos, ...b.persos]) {
    const k = empreinte(t);
    if (vus.has(k) || (dates[k] ?? 1) < 0 || persos.length >= MAX_PERSO) continue;
    vus.add(k);
    persos.push(t);
  }
  return { persos, dates: nettoieDates(dates) };
}
