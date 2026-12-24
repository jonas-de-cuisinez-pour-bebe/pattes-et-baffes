// L'aventure, seul ou à deux : dix étapes, neuf mondes, quatre boss géants, des étoiles. Aucun rendu ici.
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
// Du plus gentil au plus terrible. parure et arme : le costume (parures.js) ; pouvoir : ses sorts (boss.js) ; mechant : sourcils froncés
BOSS.push(
  boss('sorcier', 'Braisemort', 'Sorcier de lave', 1.4, {
    visage: 'long', coiffure: 'long', barbe: 'longue', sourcils: 'epais', yeux: 'amande', nez: 'pointu', bouche: 'neutre', chapeau: 'sorcier', haut: 'sweat', carrure: 'mince', epee: 'oui',
    peau: '#d0946a', cheveux: '#e8e4dc', barbe_c: '#e8e4dc', chapeau_c: '#5a1f8a', haut_c: '#7a2a1e', iris: '#d9541e', taille_nez: 0.9,
  }, { weight: 118, power: 1.0, parure: 'sorcier', arme: 'baton', pouvoir: 'sorcier' }),
  boss('noel', 'Père Noël', 'Version musclée', 1.5, {
    visage: 'carre', coiffure: 'court', barbe: 'longue', sourcils: 'epais', yeux: 'amande', nez: 'rond', bouche: 'dents', lunettes: 'soleil', chapeau: 'noel', haut: 'tshirt', carrure: 'costaude', combat: 'costaud', epee: 'oui',
    peau: '#e6b08c', cheveux: '#f3f0ea', barbe_c: '#f3f0ea', chapeau_c: '#b3181f', haut_c: '#b3181f', lunettes_c: '#17161c', menton: 0.9,
  }, { parure: 'noel', arme: 'sucre', pouvoir: 'noel', mechant: 0.6, pantalon: '#5e1116' }),
  boss('martien', 'Zorglax', 'Empereur de Mars', 1.6, {
    visage: 'coeur', coiffure: 'chauve', sourcils: 'epais', yeux: 'amande', nez: 'petit', bouche: 'dents', haut: 'sweat', carrure: 'costaude', combat: 'equilibre',
    peau: '#3f8226', barbe_c: '#1f4a16', haut_c: '#3a2466', iris: '#ff2f3c', levres_c: '#1f4a16', taille_yeux: 0.9, oreilles: 1, front: 1, menton: 0.4,
  }, { power: 1.14, parure: 'martien', pouvoir: 'martien', mechant: 0.9, pantalon: '#1d1530' }),
  boss('pirate', 'Barbe-Salée', 'Capitaine fantôme', 1.72, {
    visage: 'carre', coiffure: 'long', barbe: 'aucune', sourcils: 'epais', yeux: 'amande', nez: 'large', bouche: 'dents', chapeau: 'pirate', oeil: 'gauche', crochet: 'gauche', epee: 'oui', haut: 'sweat', carrure: 'costaude', combat: 'costaud',
    peau: '#6fb5a4', cheveux: '#1c4644', barbe_c: '#17383a', levres_c: '#1c5a58', chapeau_c: '#1a1c26', haut_c: '#1d2a40', menton: 0.8,
  }, { weight: 145, power: 1.16, speed: 1.18, parure: 'pirate', arme: 'lame', pouvoir: 'pirate', mechant: 1, pantalon: '#2a2530' }),
);

// contre : [combattant, niveau de l'ordi, vies, tenue]. duo : la même chose à deux joueurs (deux adversaires au plus : quatre dans l'arène)
export const ETAPES = [
  { stage: 'arene', contre: [['lapin', 1, 2]], duo: [['lapin', 1, 2], ['lapin', 1, 2, 1]], texteDuo: 'Pour vous échauffer : Pompon est venu avec son cousin.', texte: 'Pour s’échauffer : Pompon t’attend dans l’arène.' },
  { stage: 'foret', contre: [['grenouille', 1, 2], ['renard', 1, 1, 1]], duo: [['grenouille', 2, 2], ['renard', 1, 2, 1]], texte: 'Rainette et Filou neige gardent la forêt.' },
  { stage: 'volcan', contre: [['boss-sorcier', 1, 2]], duo: [['boss-sorcier', 1, 3]], texte: 'Braisemort lance des boules de feu. Tape dedans pour les lui renvoyer !' },
  { stage: 'jungle', contre: [['lion', 2, 2], ['chat', 1, 1]], duo: [['lion', 2, 3], ['chat', 2, 2]], texte: 'Léon règne sur la jungle, et Minuit l’aide.' },
  { stage: 'tour', contre: [['cochon', 1, 1], ['cochon', 1, 1, 1], ['cochon', 1, 1, 2]], duo: [['cochon', 2, 2], ['cochon', 2, 2, 1]], texteDuo: 'Deux cochons têtus défendent leur tour. Le troisième fait la sieste.', texte: 'Les trois petits cochons défendent leur tour.' },
  { stage: 'noel', contre: [['boss-noel', 2, 2]], duo: [['boss-noel', 2, 4]], texteDuo: 'Vous n’avez pas été sages. Le Père Noël a piégé vos cadeaux : renvoyez-les-lui !', texte: 'Tu n’as pas été sage. Le Père Noël a piégé tes cadeaux : renvoie-les-lui !' },
  { stage: 'planete', contre: [['elephant', 2, 2], ['lapin', 2, 1, 1]], duo: [['elephant', 2, 3], ['lapin', 2, 3, 1]], texte: 'Barrus et Pompon brun font trembler la planète.' },
  { stage: 'mars', contre: [['boss-martien', 2, 3]], duo: [['boss-martien', 2, 5]], texte: 'Zorglax appelle sa soucoupe. Attire le rayon sur lui !' },
  { stage: 'volcan', nom: 'Retour au volcan', contre: [['ours', 2, 1], ['renard', 2, 1], ['chat', 1, 1, 1]], duo: [['ours', 2, 3], ['renard', 2, 2]], texteDuo: 'Bourru et Filou vous attendent au bord de la lave.', texte: 'Braisemort est parti, mais ils sont trois à t’attendre au bord de la lave.' },
  { stage: 'plage', contre: [['boss-pirate', 3, 3]], duo: [['boss-pirate', 3, 5]], texte: 'Barbe-Salée, le capitaine fantôme. Frappe-le quand il brille !' },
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

export const texteDe = (k, duo) => (duo && ETAPES[k].texteDuo) || ETAPES[k].texte;

// Les combattants d'une étape, les joueurs en premier. joueurs : un ou deux { char, alt }
export function combattants(k, joueurs, echecs = 0) {
  const pris = joueurs.map((j) => `${j.char}/${j.alt || 0}`);
  const E = ETAPES[k];
  const adv = (joueurs.length > 1 ? E.duo : E.contre).map(([char, cpu, stocks, alt = 0]) => {
    // Le même animal dans la même tenue qu'un autre : il se change
    for (let a = 3; pris.includes(`${char}/${alt}`) && a >= 0; a--) alt = a;
    pris.push(`${char}/${alt}`);
    return { char, cpu, stocks, alt, team: 1 };
  });
  return [...joueurs.map((j) => ({ ...j, cpu: 0, stocks: viesDe(echecs), team: 0 })), ...adv];
}

export const connus = () => [...ROSTER, ...BOSS].map((c) => c.id);
