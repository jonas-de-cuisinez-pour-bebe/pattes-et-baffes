// Du selfie aux traits : la page demande à Claude de décrire le visage avec les pièces du jeu.
// Aucune clé ici : claude.ai prête Claude à la page, sur le compte de qui joue (capacité « sample »).
// La photo n'est ni gardée ni enregistrée : seuls les traits restent.

import { CHOIX, MESURES, COULEURS, OUI_NON, nettoie } from './perso.js';

const COTE = 1024;
let claudeP = null;
function lecteur() {
  if (!claudeP) claudeP = (async () => (window.claude && window.claude.use ? window.claude.use('sample') : null))().catch(() => null);
  return claudeP;
}
// À appeler en avance : la réponse peut mettre du temps à venir
export const prepare = () => { lecteur(); };

export async function reduit(source) {
  const bmp = await createImageBitmap(source);
  const k = Math.min(1, COTE / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k);
  c.height = Math.round(bmp.height * k);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close?.();
  return new Promise((ok, ko) => c.toBlob((b) => (b ? ok(b) : ko(new Error('image'))), 'image/jpeg', 0.9));
}

const AIDE = {
  visage: 'face outline: rond=round, ovale=oval, carre=square jaw, long=long and narrow, coeur=wide forehead with a narrow chin',
  coiffure: 'chauve=bald, rase=buzz cut, degarni=bald on top with hair on the sides, court=short and flat, raie=short with volume swept to one side, brosse=short sides with an upright flat top, herisse=spiky or messy, boucles=short curly, afro=big rounded curly volume, carre=chin-length bob, milong=straight to the neck or shoulders, long=long straight, ondule=long wavy or curly, queue=ponytail, chignon=bun, couettes=pigtails',
  frange: 'aucune=forehead visible, droite=straight bangs, cote=side-swept over the forehead, rideau=curtain bangs',
  barbe: 'aucune=clean shaven, trois_jours=stubble, moustache=moustache only, bouc=goatee, courte=full short beard, longue=full long beard',
  sourcils: 'fins=thin, normaux=average, epais=thick',
  yeux: 'ronds=round, amande=almond-shaped or upturned, tombants=downturned',
  nez: 'petit=small, rond=round tip, long=long, large=wide, pointu=pointed',
  bouche: 'sourire=closed smile, dents=smile showing teeth, neutre=neutral',
  lunettes: 'aucune=no glasses, rondes=round, rectangle=rectangular, papillon=cat-eye, soleil=sunglasses',
  chapeau: 'aucun=no hat, casquette=cap, bonnet=beanie, pirate=pirate hat, bandana=head scarf, cowboy=wide-brimmed hat, hautdeforme=top hat, sorcier=wizard hat, couronne=crown, viking=horned helmet, noel=Santa hat, toque=chef hat, ramoloss=pink cap with the face of the Pokémon Slowpoke',
  haut: 'tshirt=plain t-shirt or other plain top, raye=striped top, chemise=collared shirt, sweat=hoodie or sweater',
};
const MES = {
  taille_yeux: 'eye size', ecart_yeux: 'distance between the eyes', taille_nez: 'nose size', largeur_bouche: 'mouth width', levres: 'lip fullness',
  oreilles: 'how big or protruding the ears look', menton: 'chin size', front: 'forehead height', joues: 'cheek fullness',
};
const COU = {
  peau: 'skin colour in neutral light', cheveux: 'hair colour', barbe_c: 'beard or eyebrow colour', iris: 'iris colour', lunettes_c: 'glasses frame colour',
  chapeau_c: 'hat colour', haut_c: 'main colour of the top', levres_c: 'natural lip colour',
};
const OUI = { taches: 'true only if many distinct freckle dots are obvious at first glance; redness, pores or skin texture do not count', cils: 'clearly visible dark lashes or eye makeup', boucles_oreilles: 'earrings visible' };

export const PROMPT = `You are the character artist of a cartoon fighting game. The photo shows the player, who wants a friendly caricature of themselves as a game character, like a console avatar. Pick the parts that make the character recognisable at a glance.

Describe only what is visible: shapes, colours, hair, accessories. Do not guess or mention identity, age, gender, origin or mood. If several faces are visible, use the largest one.

Answer with one JSON object and nothing else, with these keys:
${Object.entries(AIDE).map(([k, v]) => `- "${k}": one of ${Object.keys(CHOIX[k]).map((x) => `"${x}"`).join(', ')} (${v})`).join('\n')}
${MESURES.map((k) => `- "${k}": number from 0 to 1, ${MES[k]}, 0.5 is average`).join('\n')}
${COULEURS.map((k) => `- "${k}": "#rrggbb", ${COU[k]}`).join('\n')}
${OUI_NON.map((k) => `- "${k}": true or false, ${OUI[k]}`).join('\n')}

Rules:
- It is a caricature: use the numbers boldly. Give clearly high or low values (below 0.25 or above 0.75) to the two or three features that stand out most on this face, and stay between 0.35 and 0.65 for the rest.
- Colours: correct for the lighting. Give the colour a person would name, not a shadow or a highlight. Skin must be a mid-tone of the lit face, never greyish.
- If something is hidden (hat, crop, hand), choose the most likely option.
- If no human face is visible, answer {"erreur":"visage"} instead.`;

export class PhotoErreur extends Error {
  constructor(code) {
    super(code);
    this.code = code;
  }
}

export async function lisPhoto(source, signal) {
  let image;
  try {
    image = await reduit(source);
  } catch {
    throw new PhotoErreur('format');
  }
  const sample = await lecteur();
  if (!sample) throw new PhotoErreur('indisponible');
  const lim = await Promise.resolve(sample.limits?.()).catch(() => null);
  if (lim && !lim.images) throw new PhotoErreur('indisponible');
  let r;
  try {
    r = await sample.json(PROMPT, { images: [image], signal, cache: false });
  } catch (e) {
    if (signal?.aborted) throw new PhotoErreur('annule');
    console.warn('Lecture de la photo :', e?.code, e?.message);
    throw new PhotoErreur({ not_granted: 'refus', rate_limited: 'limite' }[e?.code] || 'rate');
  }
  if (!r || typeof r !== 'object') throw new PhotoErreur('rate');
  if (r.erreur) throw new PhotoErreur('visage');
  return nettoie(r);
}
