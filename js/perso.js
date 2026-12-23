// Personnages perso : la liste des traits, leur nettoyage, et la fiche de combat qui en découle.
// Aucun rendu ici : le bonhomme en 3D est dans mii.js, l'écran de création dans creer.js.

import { CUSTOM } from './roster.js';

export const MAX_PERSO = 24;
export const ESSAI = 99; // numéro du perso en cours de création, jamais celui d'un perso gardé

// Choix possibles : clé (donnée par la lecture de la photo) → libellé affiché
export const CHOIX = {
  visage: { rond: 'Rond', ovale: 'Ovale', carre: 'Carré', long: 'Long', coeur: 'En cœur' },
  coiffure: {
    chauve: 'Chauve', rase: 'Rasé', degarni: 'Dégarni', court: 'Court', raie: 'Raie sur le côté', brosse: 'En brosse',
    herisse: 'Hérissé', boucles: 'Bouclé court', afro: 'Afro', carre: 'Au carré', milong: 'Mi-long', long: 'Long',
    ondule: 'Long ondulé', queue: 'Queue de cheval', chignon: 'Chignon', couettes: 'Couettes',
  },
  frange: { aucune: 'Sans', droite: 'Droite', cote: 'Sur le côté', rideau: 'Rideau' },
  barbe: { aucune: 'Sans', trois_jours: 'De trois jours', moustache: 'Moustache', bouc: 'Bouc', courte: 'Courte', longue: 'Longue' },
  sourcils: { fins: 'Fins', normaux: 'Normaux', epais: 'Épais' },
  yeux: { ronds: 'Ronds', amande: 'En amande', tombants: 'Tombants' },
  nez: { petit: 'Petit', rond: 'Rond', long: 'Long', large: 'Large', pointu: 'Pointu' },
  bouche: { sourire: 'Sourire', dents: 'Grand sourire', neutre: 'Neutre' },
  lunettes: { aucune: 'Sans', rondes: 'Rondes', rectangle: 'Rectangulaires', papillon: 'Papillon', soleil: 'De soleil' },
  chapeau: { aucun: 'Sans', casquette: 'Casquette', bonnet: 'Bonnet', pirate: 'Pirate', bandana: 'Bandana', cowboy: 'Cow-boy', hautdeforme: 'Haut-de-forme', sorcier: 'Sorcier', couronne: 'Couronne', viking: 'Viking', noel: 'Père Noël', toque: 'Toque de chef', ramoloss: 'Casquette Ramoloss' },
  oeil: { aucun: 'Sans', gauche: 'Œil gauche', droit: 'Œil droit' },
  crochet: { aucun: 'Sans', gauche: 'Main gauche', droite: 'Main droite', deux: 'Les deux mains' },
  epee: { aucune: 'Sans', oui: 'Avec' },
  haut: { tshirt: 'T-shirt', raye: 'T-shirt rayé', chemise: 'Chemise', sweat: 'Sweat à capuche' },
  carrure: { mince: 'Mince', moyenne: 'Moyenne', costaude: 'Costaude' },
  combat: { equilibre: 'Équilibré', rapide: 'Rapide', costaud: 'Costaud' },
};
// Proportions du visage : 0,5 = dans la moyenne
export const MESURES = ['taille_yeux', 'ecart_yeux', 'taille_nez', 'largeur_bouche', 'levres', 'oreilles', 'menton', 'front', 'joues'];
export const COULEURS = ['peau', 'cheveux', 'barbe_c', 'iris', 'lunettes_c', 'chapeau_c', 'haut_c', 'levres_c'];
export const OUI_NON = ['taches', 'cils', 'boucles_oreilles'];

export const DEFAUT = {
  nom: 'Moi', visage: 'ovale', coiffure: 'court', frange: 'aucune', barbe: 'aucune', sourcils: 'normaux', yeux: 'ronds', nez: 'rond',
  bouche: 'sourire', lunettes: 'aucune', chapeau: 'aucun', oeil: 'aucun', crochet: 'aucun', epee: 'aucune', haut: 'tshirt', carrure: 'moyenne', combat: 'equilibre',
  taille_yeux: 0.5, ecart_yeux: 0.5, taille_nez: 0.5, largeur_bouche: 0.5, levres: 0.4, oreilles: 0.5, menton: 0.5, front: 0.5, joues: 0.5,
  peau: '#e6b08c', cheveux: '#4a3020', barbe_c: '#4a3020', iris: '#5b3a1e', lunettes_c: '#22222a', chapeau_c: '#c8362e', haut_c: '#2f7bd0', levres_c: '#b8615a',
  taches: false, cils: false, boucles_oreilles: false,
};

// Ne garde que des valeurs connues : rien de ce qui vient d'une réponse ou d'une sauvegarde n'entre tel quel dans le jeu
export function nettoie(d) {
  const o = { ...DEFAUT };
  if (!d || typeof d !== 'object') return o;
  for (const k in CHOIX) if (typeof d[k] === 'string' && Object.hasOwn(CHOIX[k], d[k])) o[k] = d[k];
  for (const k of MESURES) if (Number.isFinite(d[k])) o[k] = Math.min(1, Math.max(0, d[k]));
  for (const k of COULEURS) if (typeof d[k] === 'string' && /^#[0-9a-f]{6}$/i.test(d[k])) o[k] = d[k].toLowerCase();
  for (const k of OUI_NON) if (typeof d[k] === 'boolean') o[k] = d[k];
  if (typeof d.nom === 'string') o.nom = d.nom.replace(/[<>&"]/g, '').trim().slice(0, 12) || DEFAUT.nom;
  return o;
}

// Trois façons de se battre, chacune proche d'un animal existant
const COMBAT = {
  equilibre: {
    blurb: 'À l’aise partout, sans point faible.',
    weight: 100, run: 9.4, air: 7.2, gravity: 52, fall: 12.5, jump: 3.4, djump: 2.9, jumps: 2, rise: 2.1,
    w: 0.84, h: 1.66, s: 1, power: 1.05, speed: 0.98, reach: 1.02,
    style: { side: 'slam', up: 'uppercut', down: 'sweep', nair: 'spin', fair: 'kick', bair: 'backkick', uair: 'uppercut', dair: 'stomp' },
    stats: { vitesse: 3, puissance: 3, poids: 3, saut: 3 },
  },
  rapide: {
    blurb: 'Toujours en mouvement, coups de pied vifs.',
    weight: 86, run: 10.5, air: 7.8, gravity: 55, fall: 13.3, jump: 3.4, djump: 2.9, jumps: 2, rise: 2.1,
    w: 0.78, h: 1.6, s: 0.96, power: 0.92, speed: 0.88, reach: 0.98,
    style: { side: 'kick', up: 'flipkick', down: 'sweep', nair: 'spin', fair: 'kick', bair: 'backkick', uair: 'uppercut', dair: 'stomp' },
    stats: { vitesse: 5, puissance: 2, poids: 2, saut: 3 },
  },
  costaud: {
    blurb: 'Plus lent, mais chaque baffe compte.',
    weight: 116, run: 8, air: 6.6, gravity: 54, fall: 13, jump: 3.1, djump: 2.7, jumps: 2, rise: 2,
    w: 0.94, h: 1.78, s: 1.08, power: 1.14, speed: 1.1, reach: 1.05,
    style: { side: 'slam', up: 'uppercut', down: 'pound', nair: 'spin', fair: 'slam', bair: 'backkick', uair: 'uppercut', dair: 'stomp' },
    stats: { vitesse: 2, puissance: 5, poids: 4, saut: 2 },
  },
};

let version = 0;
export function fiche(brut, slot) {
  const t = nettoie(brut);
  const { blurb, ...jeu } = COMBAT[t.combat];
  // L'identifiant change à chaque retouche : le modèle 3D et le portrait gardés en mémoire ne servent plus
  return {
    id: `perso${slot}v${++version}`, slot, name: t.nom, animal: 'Perso', blurb, ...jeu, traits: t,
    pal: { main: t.haut_c, nose: '#222222', iris: t.iris },
    alt: { main: inverse(t.haut_c), nose: '#222222', iris: t.iris },
    altName: `${t.nom} bis`,
  };
}

// Tenue de rechange : la teinte opposée
function inverse(hex) {
  const v = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const lo = Math.min(...v);
  const hi = Math.max(...v);
  if (hi - lo < 40) return hi > 130 ? '#2b3140' : '#f0c030';
  return `#${v.map((x) => (lo + hi - x).toString(16).padStart(2, '0')).join('')}`;
}

export function remplace(liste) {
  CUSTOM.length = 0;
  liste.slice(0, MAX_PERSO).forEach((t, i) => CUSTOM.push(fiche(t, i)));
}

// Couleurs proposées à la main
export const PALETTES = {
  peau: ['#fbdcc8', '#f3c6a5', '#e6b08c', '#d0946a', '#b0754c', '#8a5635', '#643c24', '#432818'],
  cheveux: ['#17120f', '#33211a', '#5a3a24', '#8a5a34', '#b98a4a', '#e2bf74', '#a8431f', '#c9c5c0', '#f3f0ea', '#d8578f', '#3f7fc4'],
  iris: ['#3a2416', '#6b4423', '#8a7a34', '#4f7d4a', '#4a80a8', '#7d8a94'],
  haut_c: ['#c8362e', '#e8792e', '#f0c030', '#4aa35a', '#2f7bd0', '#273a6b', '#7b4fb0', '#e07ba8', '#f4f1ea', '#8d949c', '#24252b'],
  lunettes_c: ['#22222a', '#6b4423', '#b98a4a', '#9aa2aa', '#c8362e', '#2f5fa8', '#f4f1ea'],
};
