// Les 8 combattants : caractéristiques de jeu, couleurs et style de coups.
//
// Unités : 1 unité ≈ 1 mètre de jeu (un perso moyen mesure ~1,6). Vitesses en unités/s.
// weight  : poids (70 = plume, 135 = poids lourd), freine l'éjection
// run/air : vitesse max au sol / en l'air
// gravity, fall : gravité et vitesse de chute max (la chute rapide = ×1,6)
// jump, djump : hauteur du saut et du double saut ; jumps = nombre total de sauts
// rise    : hauteur gagnée par l'uppercut aérien (le coup qui sert à revenir)
// w, h    : taille de la zone touchable ; s = échelle du modèle 3D
// power   : multiplicateur de dégâts ; speed : multiplicateur de durée des coups (< 1 = plus vif)
// reach   : multiplicateur de portée
// style   : variante de chaque coup (voir moves.js), qui donne aussi l'animation

export const ROSTER = [
  {
    id: 'renard', name: 'Filou', animal: 'Renard',
    blurb: 'Vif et léger : il enchaîne les coups de pied.',
    weight: 84, run: 10.6, air: 7.8, gravity: 56, fall: 13.5, jump: 3.3, djump: 2.8, jumps: 2, rise: 2.1,
    w: 0.74, h: 1.52, s: 0.93, power: 0.9, speed: 0.86, reach: 0.96,
    pal: { main: '#e8742a', light: '#fff1dc', dark: '#3b2418', nose: '#1b1210', iris: '#6b3a12', hand: 'dark', foot: 'dark' },
    alt: { main: '#e7edf2', light: '#ffffff', dark: '#4f5d6b', nose: '#1b1210', iris: '#2a5a8a', hand: 'dark', foot: 'dark' },
    altName: 'Filou polaire',
    style: { side: 'kick', up: 'flipkick', down: 'sweep', nair: 'spin', fair: 'kick', bair: 'tail', uair: 'uppercut', dair: 'stomp' },
    stats: { vitesse: 5, puissance: 2, poids: 2, saut: 3 },
  },
  {
    id: 'ours', name: 'Bourru', animal: 'Ours',
    blurb: 'Lent, lourd, et chaque baffe fait très mal.',
    weight: 120, run: 7.6, air: 6.4, gravity: 54, fall: 13, jump: 3.0, djump: 2.6, jumps: 2, rise: 1.9,
    w: 0.98, h: 1.86, s: 1.14, power: 1.17, speed: 1.15, reach: 1.06,
    pal: { main: '#8a5a33', light: '#dcb289', dark: '#3d2616', nose: '#1d1410', iris: '#2b1a10', hand: 'main', foot: 'dark' },
    alt: { main: '#f2f0ea', light: '#ffffff', dark: '#9aa4ad', nose: '#1d1410', iris: '#2b1a10', hand: 'main', foot: 'dark' },
    altName: 'Bourru polaire',
    style: { side: 'slam', up: 'uppercut', down: 'pound', nair: 'spin', fair: 'slam', bair: 'backkick', uair: 'uppercut', dair: 'stomp' },
    stats: { vitesse: 2, puissance: 5, poids: 4, saut: 2 },
  },
  {
    id: 'lapin', name: 'Pompon', animal: 'Lapin',
    blurb: 'Trois sauts et un coup de talon qui enfonce.',
    weight: 78, run: 9.6, air: 7.1, gravity: 46, fall: 11, jump: 3.8, djump: 3.0, jumps: 3, rise: 2.3,
    w: 0.7, h: 1.46, s: 0.88, power: 0.95, speed: 0.88, reach: 1.0,
    pal: { main: '#f6f3ef', light: '#ffffff', dark: '#d9cfc5', accent: '#ff9fb6', nose: '#ff7f9f', iris: '#c2185b', hand: 'main', foot: 'light' },
    alt: { main: '#a6764f', light: '#f3e2cf', dark: '#6e4a2e', accent: '#ffb0a0', nose: '#3a2418', iris: '#3a2418', hand: 'main', foot: 'light' },
    altName: 'Pompon brun',
    style: { side: 'dblkick', up: 'flipkick', down: 'sweep', nair: 'spin', fair: 'kick', bair: 'backkick', uair: 'uppercut', dair: 'stomp' },
    stats: { vitesse: 4, puissance: 2, poids: 1, saut: 5 },
  },
  {
    id: 'grenouille', name: 'Rainette', animal: 'Grenouille',
    blurb: 'Sa langue frappe de loin. Saute très haut.',
    weight: 90, run: 8.6, air: 7.0, gravity: 50, fall: 12, jump: 4.0, djump: 3.1, jumps: 2, rise: 2.0,
    w: 0.8, h: 1.42, s: 0.95, power: 1.0, speed: 1.0, reach: 1.0,
    pal: { main: '#55b748', light: '#e3f5a8', dark: '#2f7a2a', accent: '#ff6f8e', nose: '#1d3d16', iris: '#d9a400', hand: 'main', foot: 'main' },
    alt: { main: '#2f8fe6', light: '#ffe36b', dark: '#164f8a', accent: '#ff6f8e', nose: '#0d2440', iris: '#111111', hand: 'main', foot: 'main' },
    altName: 'Rainette bleue',
    style: { side: 'tongue', up: 'uppercut', down: 'splits', nair: 'spin', fair: 'tongue', bair: 'backkick', uair: 'uppercut', dair: 'stomp' },
    stats: { vitesse: 3, puissance: 3, poids: 2, saut: 5 },
  },
  {
    id: 'chat', name: 'Minuit', animal: 'Chat',
    blurb: 'Le plus rapide : griffes en rafale.',
    weight: 80, run: 11.2, air: 8.2, gravity: 58, fall: 14, jump: 3.4, djump: 2.9, jumps: 2, rise: 2.1,
    w: 0.7, h: 1.5, s: 0.9, power: 0.88, speed: 0.82, reach: 0.95,
    pal: { main: '#2d2a37', light: '#efe9f7', dark: '#17151d', accent: '#ff9fc0', nose: '#ff8fb0', iris: '#b8e03c', hand: 'light', foot: 'light' },
    alt: { main: '#f0a04b', light: '#fff4e3', dark: '#b8692a', accent: '#ffb0c8', nose: '#d9607e', iris: '#3fa34d', hand: 'light', foot: 'light' },
    altName: 'Minuit roux',
    style: { side: 'scratch', up: 'flipkick', down: 'sweep', nair: 'spin', fair: 'scratch', bair: 'backkick', uair: 'uppercut', dair: 'stomp', jab: 'scratch' },
    stats: { vitesse: 5, puissance: 2, poids: 2, saut: 3 },
  },
  {
    id: 'elephant', name: 'Barrus', animal: 'Éléphant',
    blurb: 'Le plus lourd. Coups de trompe dévastateurs.',
    weight: 130, run: 6.8, air: 5.9, gravity: 55, fall: 13, jump: 2.9, djump: 2.5, jumps: 2, rise: 1.8,
    w: 1.1, h: 1.96, s: 1.2, power: 1.24, speed: 1.26, reach: 1.08,
    pal: { main: '#8f9db3', light: '#c9d3e2', dark: '#5d6a80', accent: '#f2ecdc', nose: '#3c4556', iris: '#2b2b2b', hand: 'main', foot: 'light' },
    alt: { main: '#e59ab4', light: '#f9d2df', dark: '#b8668a', accent: '#fff6e6', nose: '#6b2f45', iris: '#2b2b2b', hand: 'main', foot: 'light' },
    altName: 'Barrus rose',
    style: { side: 'trunk', up: 'trunkup', down: 'pound', nair: 'spin', fair: 'trunk', bair: 'backkick', uair: 'trunkup', dair: 'stomp' },
    stats: { vitesse: 1, puissance: 5, poids: 5, saut: 1 },
  },
  {
    id: 'cochon', name: 'Truffe', animal: 'Cochon',
    blurb: 'Fonce tête baissée. Solide sur ses pattes.',
    weight: 110, run: 8.2, air: 6.6, gravity: 53, fall: 12.5, jump: 3.1, djump: 2.7, jumps: 2, rise: 2.0,
    w: 0.94, h: 1.58, s: 1.02, power: 1.12, speed: 1.05, reach: 1.0,
    pal: { main: '#f4a3b6', light: '#ffd6df', dark: '#c76f87', accent: '#d9798f', nose: '#5a2633', iris: '#3b2026', hand: 'main', foot: 'dark' },
    alt: { main: '#5a4a44', light: '#a88f80', dark: '#2e2421', accent: '#7c675e', nose: '#1a1312', iris: '#d9a400', hand: 'main', foot: 'dark' },
    altName: 'Truffe sauvage',
    style: { side: 'headbutt', up: 'headup', down: 'splits', nair: 'spin', fair: 'headbutt', bair: 'backkick', uair: 'headup', dair: 'stomp' },
    stats: { vitesse: 3, puissance: 4, poids: 4, saut: 2 },
  },
  {
    id: 'lion', name: 'Léon', animal: 'Lion',
    blurb: 'Équilibré et puissant : la griffe royale.',
    weight: 102, run: 9.6, air: 7.2, gravity: 52, fall: 12.5, jump: 3.3, djump: 2.9, jumps: 2, rise: 2.0,
    w: 0.84, h: 1.7, s: 1.06, power: 1.03, speed: 1.0, reach: 1.04,
    pal: { main: '#e0a23c', light: '#f8dfab', dark: '#8a4a1f', accent: '#a5521c', nose: '#4a2410', iris: '#7a4a10', hand: 'main', foot: 'main' },
    alt: { main: '#f1ead9', light: '#ffffff', dark: '#b9a77f', accent: '#d8c79f', nose: '#6b4c3b', iris: '#2c6fb3', hand: 'main', foot: 'main' },
    altName: 'Léon blanc',
    style: { side: 'claw', up: 'uppercut', down: 'sweep', nair: 'spin', fair: 'claw', bair: 'backkick', uair: 'uppercut', dair: 'stomp' },
    stats: { vitesse: 3, puissance: 4, poids: 3, saut: 3 },
  },
];

// Personnages créés par le joueur (perso.js), rangés après les animaux
export const CUSTOM = [];
// Les boss de l'aventure (aventure.js) : ils ne se choisissent pas
export const BOSS = [];
export const allChars = () => [...ROSTER, ...CUSTOM];

// Le même combattant pris plusieurs fois change de tenue : 0 = la sienne, 1 = la rechange, 2 et 3 = teintes de secours
const TEINTES = [null, null, ['#8f63d2', '#4a2f78', 'lilas'], ['#2fb3a5', '#17635b', 'turquoise']];
const teinteDe = (c, alt) => (c.id === 'grenouille' && alt === 3 ? ['#f08a2c', '#8f4a10', 'orange'] : TEINTES[alt]);
export function palOf(c, alt = 0) {
  alt = Number(alt);
  if (alt < 2) return alt ? c.alt : c.pal;
  const [main, dark] = teinteDe(c, alt);
  return { ...c.pal, main, dark };
}
export function nomDe(c, alt = 0) {
  alt = Number(alt);
  return alt < 2 ? (alt ? c.altName : c.name) : `${c.name} ${teinteDe(c, alt)[2]}`;
}
export const cleDe = (c, alt = 0) => c.id + ['', '*', '*2', '*3'][Number(alt)];
export const rosterById = (id) => ROSTER.find((c) => c.id === id) || CUSTOM.find((c) => c.id === id) || BOSS.find((c) => c.id === id) || ROSTER[0];
