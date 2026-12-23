// L'aventure en solo : dix étapes, une par monde, quatre boss géants, des étoiles. Aucun rendu ici.
import { BOSS, ROSTER } from './roster.js';
import { fiche } from './perso.js';

// Un boss : un bonhomme de perso.js, déguisé et agrandi
function boss(id, name, animal, taille, traits, plus) {
  const c = fiche({ ...traits, nom: 'Boss' }, 0);
  const { slot, ...reste } = c;
  return {
    ...reste, id: `boss-${id}`, name, animal, altName: name,
    s: c.s * taille, w: c.w * taille, h: c.h * taille, // la portée suit la taille (moves.js)
    weight: 135, run: 7.2, air: 6.2, power: 1.12, speed: 1.22, ...plus,
  };
}

BOSS.length = 0;
BOSS.push(
  boss('sorcier', 'Braisemort', 'Sorcier de lave', 1.4, {
    visage: 'long', coiffure: 'long', barbe: 'longue', sourcils: 'epais', yeux: 'amande', nez: 'pointu', bouche: 'neutre', chapeau: 'sorcier', haut: 'sweat', carrure: 'mince',
    peau: '#d0946a', cheveux: '#e8e4dc', barbe_c: '#e8e4dc', chapeau_c: '#5a1f8a', haut_c: '#7a2a1e', iris: '#d9541e', taille_nez: 0.9,
  }, { weight: 118, power: 1.05 }),
  boss('noel', 'Père Noël', 'Il a trop mangé', 1.45, {
    visage: 'rond', coiffure: 'court', barbe: 'longue', sourcils: 'epais', yeux: 'ronds', nez: 'rond', bouche: 'dents', lunettes: 'rondes', chapeau: 'noel', haut: 'sweat', carrure: 'costaude', combat: 'costaud',
    peau: '#f3c6a5', cheveux: '#f3f0ea', barbe_c: '#f3f0ea', chapeau_c: '#c8362e', haut_c: '#c8362e', lunettes_c: '#b98a4a', joues: 1,
  }, {}),
  boss('martien', 'Zorglax', 'Martien', 1.5, {
    visage: 'coeur', coiffure: 'chauve', yeux: 'ronds', nez: 'petit', bouche: 'dents', haut: 'raye', carrure: 'costaude', combat: 'equilibre',
    peau: '#6fc23a', haut_c: '#7b4fb0', iris: '#d01f3c', levres_c: '#2f7a2a', taille_yeux: 1, oreilles: 1, front: 1, menton: 0.1,
  }, { power: 1.14 }),
  boss('pirate', 'Barbe-Salée', 'Terreur des mers', 1.6, {
    visage: 'carre', coiffure: 'long', barbe: 'longue', sourcils: 'epais', yeux: 'tombants', nez: 'large', bouche: 'dents', chapeau: 'pirate', oeil: 'gauche', crochet: 'gauche', epee: 'oui', haut: 'raye', carrure: 'costaude', combat: 'costaud',
    peau: '#d0946a', cheveux: '#17120f', barbe_c: '#17120f', chapeau_c: '#24252b', haut_c: '#273a6b',
  }, { weight: 145, power: 1.16, speed: 1.18 }),
);

// contre : [combattant, niveau de l'ordi, vies, tenue]
export const ETAPES = [
  { stage: 'arene', contre: [['lapin', 1, 2]], texte: 'Pour s’échauffer : Pompon t’attend dans l’arène.' },
  { stage: 'foret', contre: [['grenouille', 1, 2], ['renard', 1, 1, 1]], texte: 'Rainette et Filou neige gardent la forêt.' },
  { stage: 'volcan', contre: [['boss-sorcier', 1, 2]], texte: 'Braisemort, le sorcier de lave, est un géant. Garde ton bouclier prêt !' },
  { stage: 'jungle', contre: [['lion', 2, 2], ['chat', 1, 1]], texte: 'Léon règne sur la jungle, et Minuit l’aide.' },
  { stage: 'tour', contre: [['cochon', 1, 1], ['cochon', 1, 1, 1], ['cochon', 1, 1, 2]], texte: 'Les trois petits cochons défendent leur tour.' },
  { stage: 'noel', contre: [['boss-noel', 2, 2]], texte: 'Tu as été sage ? Le Père Noël vient vérifier.' },
  { stage: 'planete', contre: [['elephant', 2, 2], ['lapin', 2, 1, 1]], texte: 'Barrus et Pompon brun font trembler la planète.' },
  { stage: 'mars', contre: [['boss-martien', 2, 3]], texte: 'Zorglax ne veut pas de visiteurs sur Mars.' },
  { stage: 'prince', contre: [['ours', 2, 1], ['renard', 2, 1], ['chat', 2, 1, 1]], texte: 'Ils sont trois à faire le tour de la petite planète.' },
  { stage: 'plage', contre: [['boss-pirate', 3, 3]], texte: 'Le capitaine Barbe-Salée garde le trésor. Dernier combat !' },
];

export const estBoss = (e) => e.contre.some(([c]) => c.startsWith('boss-'));
export const VIES = 3;

// Les étoiles gardées : 0 = pas encore réussi, 1 à 3 = les vies qui restaient
export const nettoieEtoiles = (L) => ETAPES.map((_, i) => (Array.isArray(L) && Number.isInteger(L[i]) && L[i] > 0 ? Math.min(3, L[i]) : 0));
// La prochaine étape à réussir (ETAPES.length : tout est fini). On peut rejouer toutes celles d'avant.
export function prochaine(etoiles) {
  const i = etoiles.indexOf(0);
  return i < 0 ? ETAPES.length : i;
}
export const ouverte = (etoiles, k) => k <= prochaine(etoiles) && k < ETAPES.length;

// Un coup de pouce : une vie de plus par défaite de suite à la même étape, deux au plus
export const viesDe = (echecs) => VIES + Math.min(2, echecs);
export const etoilesDe = (vies) => Math.max(1, Math.min(3, vies));

// Les combattants d'une étape, le joueur en premier. joueur : { char, alt }
export function combattants(k, joueur, echecs = 0) {
  const adv = ETAPES[k].contre.map(([char, cpu, stocks, alt = 0]) => {
    // Le même animal que le joueur dans la même tenue : il se change
    if (char === joueur.char && alt === (joueur.alt || 0)) alt = 3;
    return { char, cpu, stocks, alt, team: 1 };
  });
  return [{ ...joueur, cpu: 0, stocks: viesDe(echecs), team: 0 }, ...adv];
}

export const connus = () => [...ROSTER, ...BOSS].map((c) => c.id);
