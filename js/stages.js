// Les niveaux. Chacun est fait de blocs pleins (on se cogne dessus, on s'accroche à leurs bords)
// et de plaques qu'on traverse par en dessous (on retombe dessus ; Bas maintenu pour descendre à travers).
// Unités : 1 ≈ 1 mètre de jeu, y vers le haut, le dessus des supports de départ à y = 0.
// Sortir des zones d'éjection (blast) fait perdre une vie.

const ARENE_POLY = [[-7.5, 0], [7.5, 0], [7.5, -0.9], [2.4, -4.4], [0.8, -5.4], [-0.8, -5.4], [-2.4, -4.4], [-7.5, -0.9]];

// Les trois scènes de la plage, dans l'ordre des dessins
const PLAGE = [
  {
    // La grande plage : un peu d'eau à gauche, le marchand de glaces qui fait rebondir, le grand palmier
    sand: [[-9.4, 40]],
    items: [-8.8, 13],
    water: { sink: 210, deep: 0.35 },
    plates: [{ L: 8.0, R: 10.8, y: 2.5 }, { L: 3.7, R: 6.4, y: 4.8 }, { L: 8.0, R: 10.5, y: 7.1 }],
    mushrooms: [{ x: -7.2, y: 0, h: 3.1, hw: 1.35, up: 5.6 }],
    tree: { x: 7.2, h: 9.4 },
    raft: { x: -0.8, y: 2.2 },
  },
  {
    // La toute petite île : le feu de camp et le petit palmier
    sand: [[-4.9, 4.9]],
    items: [-4.4, 4.4],
    water: { sink: 190, deep: 0.35 },
    plates: [{ L: 0.5, R: 2.1, y: 2.0 }, { L: 3.1, R: 4.8, y: 1.8 }, { L: 0.7, R: 2.1, y: 3.9 }, { L: 3.1, R: 4.6, y: 3.7 }, { L: 1.7, R: 3.6, y: 5.7 }],
    tree: { x: 2.6, h: 5.4 },
    fire: { x: -2.3, hw: 0.55, top: 0.9, dmg: 5, up: 3.4 },
    raft: { x: -7.9, y: 1.8 },
  },
  {
    // La mer : un bout de plage de chaque côté, et le gros poisson au milieu
    sand: [[-15, -8.4], [8.4, 15]],
    items: [-12, 12],
    water: { sink: 300, deep: 0 },
    plates: [],
    fish: true,
    raft: { x: 0, y: 1.7 },
  },
];

const DEFS = [
  {
    id: 'arene',
    name: 'Arène céleste',
    blurb: 'Une grande plateforme au-dessus des nuages, le vide tout autour.',
    blocks: [{ L: -7.5, R: 7.5, top: 0, poly: ARENE_POLY }],
    plates: [],
    blast: { L: -17.5, R: 17.5, T: 15, B: -10 },
    spawn: [[-4, 0], [4, 0], [-1.4, 0], [1.4, 0]],
    respawn: [[-1.6, 6.5], [1.6, 6.5], [-4.6, 6.5], [4.6, 6.5]],
    // Cadrage : centre vers lequel la caméra penche, zone toujours gardée en vue, tailles mini
    cam: { cx: 0, cy: 1, keep: [2.5, -2.5, -1.4, 2.6], pull: [0.85, 0.7], minHW: [5.8, 5], minHH: 3.2 },
  },
  {
    id: 'tour',
    name: 'Tour du château',
    blurb: 'Grimpe de plaque en plaque jusqu’en haut de la tour. Entre les plaques : le trou.',
    blocks: [
      { L: -11.2, R: -6.6, top: 0, bottom: -32, name: 'support gauche' },
      { L: 6.6, R: 10.5, top: 0, bottom: -32, name: 'support droit' },
      { L: 10.5, R: 15.5, top: 14, bottom: -32, name: 'tour' },
    ],
    // Les plaques rouges du dessin, de bas en haut : la grande du milieu, puis un zigzag le long de la tour
    plates: [
      { L: -2.6, R: 2.6, y: 2 },
      { L: 3.6, R: 5.9, y: 4 },
      { L: 7.0, R: 9.3, y: 6 },
      { L: 3.4, R: 5.7, y: 8 },
      { L: 7.2, R: 9.5, y: 10 },
      { L: 3.8, R: 6.1, y: 11.8 },
      { L: 7.6, R: 9.6, y: 12.6 },
    ],
    // Plafond : aucun saut parti du sommet ne doit l'atteindre (le lapin, le plus haut, monte à 26)
    blast: { L: -19.5, R: 24, T: 28, B: -9 },
    spawn: [[-8.9, 0], [8.55, 0], [-1.3, 2], [1.3, 2]],
    respawn: [[-8.9, 3.4], [8.55, 3.4], [-1.4, 5.4], [1.4, 5.4]],
    cam: { cx: 2.2, cy: 7, keep: null, pull: [0.8, 0.75], minHW: [7, 5.5], minHH: 4, maxD: 54, overview: [-12.2, 16.5, -3.4, 18.8] },
  },
  {
    id: 'volcan',
    name: 'Volcan des champignons',
    blurb: 'La lave monte et descend dans le cratère, l’échelle en sort, et les champignons font rebondir.',
    blocks: [
      // Le bord du cratère, où l'on tient debout, puis les deux parois en morceaux
      { L: -3.3, R: -2.1, top: 10, bottom: 8.8, rim: true },
      { L: 2.1, R: 3.3, top: 10, bottom: 8.8, rim: true },
      ...coneWalls(),
    ],
    plates: [
      { L: -11.8, R: -6.4, y: 1.6 },
      { L: 6.4, R: 11.8, y: 1.6 },
      { L: -7.4, R: -4.9, y: 4.0 },
      { L: -11.6, R: -8.8, y: 5.4 },
      { L: -7.8, R: -4.7, y: 7.2 },
      { L: -11.2, R: -9.0, y: 9.2 },
      { L: 4.9, R: 7.2, y: 3.8 },
      { L: 8.4, R: 11.6, y: 5.8 },
      { L: 4.6, R: 6.8, y: 7.4 },
      { L: 8.4, R: 10.8, y: 9.3 },
      // Dans le cratère : deux petites plaques de part et d'autre de l'échelle, et la planche où elle arrive
      { L: -2.9, R: -0.45, y: 3.6 },
      { L: 0.45, R: 2.4, y: 6.2 },
      { L: -0.95, R: 0.95, y: 10 },
      // Les deux îlots du haut, avec chacun son champignon
      { L: -11.6, R: -2.6, y: 12.4, isle: true },
      { L: 2.6, R: 11.6, y: 12.4, isle: true },
    ],
    // La lave : fixe dehors ; dans le cratère, elle monte et descend au hasard (voir Tide), jusqu'à hi.
    // jet : le geyser, toutes les 30 secondes environ (écart tiré entre gap[0] et gap[1] secondes, la première fois entre first)
    lava: { out: -1.5, lo: -1.2, hi: 8, dmg: 6, up: 7, jet: { first: [14, 34], gap: [6, 24], hw: 1.9, h: 9, dmg: 10, up: 8 } },
    ladders: [{ x: 0, y0: 1.2, y1: 10 }],
    // Quand l'un grossit, l'autre rapetisse
    mushrooms: [{ x: -7.1, y: 12.4, ph: 0.5 }, { x: 7.1, y: 12.4, ph: 0 }],
    // softTop : le haut n'éjecte que si l'on y est envoyé par un coup, jamais en sautant
    blast: { L: -20, R: 20, T: 29, B: -12 },
    softTop: true,
    spawn: [[-9.1, 1.6], [9.1, 1.6], [-6.2, 4], [6.1, 3.8]],
    respawn: [[-4.6, 15.2], [4.6, 15.2], [-10, 15.2], [10, 15.2]],
    cam: { cx: 0, cy: 7, keep: null, pull: [0.8, 0.75], minHW: [7, 5.5], minHH: 4, maxD: 56, overview: [-12.6, 12.6, -4.2, 17.4] },
  },
  {
    id: 'foret',
    name: 'Forêt géante',
    blurb: 'Des arbres immenses où grimper, des ronces qui piquent, et deux champignons qui envoient très haut. Le violet est empoisonné !',
    // Le sol, coupé en deux par les ronces
    blocks: [
      { L: -15, R: -8.9, top: 0, bottom: -3.2 },
      { L: -3.2, R: 15.4, top: 0, bottom: -3.2 },
    ],
    plates: [
      // Les petites plaques au-dessus des ronces
      { L: -7.2, R: -4.9, y: 2.3, float: true },
      { L: -8.0, R: -6.2, y: 4.4, float: true },
      { L: -5.4, R: -3.7, y: 4.2, float: true },
      { L: -6.9, R: -4.9, y: 6.4, float: true },
      // Branches du gros arbre de gauche
      { L: -11.4, R: -9.0, y: 2.6, tree: 0 },
      { L: -14.6, R: -12.4, y: 4.8, tree: 0 },
      { L: -11.4, R: -8.6, y: 6.9, tree: 0 },
      { L: -14.8, R: -12.0, y: 9.0, tree: 0 },
      { L: -11.0, R: -7.4, y: 10.8, tree: 0 },
      { L: -14.4, R: -11.0, y: 13.2, tree: 0 },
      // L'arbre du milieu, avec ses deux échelles
      { L: 1.9, R: 4.1, y: 4.4, tree: 1 },
      { L: -0.2, R: 2.4, y: 8.4, tree: 1 },
      { L: 3.7, R: 6.3, y: 10.4, tree: 1 },
      { L: -3.4, R: -0.7, y: 10.4, tree: 1 },
      { L: 0.9, R: 4.4, y: 12.6, tree: 1 },
      // Les branches tordues de l'arbre géant de droite
      { L: 10.4, R: 13.2, y: 2.4, tree: 2 },
      { L: 7.0, R: 9.4, y: 4.6, tree: 2 },
      { L: 10.2, R: 12.8, y: 6.6, tree: 2 },
      { L: 7.2, R: 9.8, y: 8.7, tree: 2 },
      { L: 11.0, R: 14.4, y: 10.8, tree: 2 },
      { L: 7.6, R: 10.2, y: 12.8, tree: 2 },
      { L: 10.8, R: 14.0, y: 15.0, tree: 2 },
      { L: 6.6, R: 9.6, y: 17.0, tree: 2 },
    ],
    // Les ronces : on s'y pique les fesses et on bondit
    thorns: { L: -8.9, R: -3.2, top: 0.4, dmg: 5, up: 3.6 },
    ladders: [{ x: 0.9, y0: 0.05, y1: 8.4 }, { x: 5.0, y0: 0.05, y1: 10.4 }],
    // Deux champignons-ascenseurs, toujours de la même taille. Le violet monte plus haut, mais il empoisonne.
    mushrooms: [
      { x: -1.6, y: 0, h: 1.7, hw: 1.15, up: 10 },
      { x: 8.3, y: 0, h: 1.7, hw: 1.15, up: 16.5, poison: { dmg: 3, tick: 1, every: 40, time: 200 } },
    ],
    blast: { L: -21.5, R: 22, T: 32, B: -11 },
    softTop: true,
    spawn: [[-12, 0], [12, 0], [-10.2, 2.6], [3, 4.4]],
    respawn: [[-12.4, 16.2], [12.4, 18], [-9.4, 14.2], [2.6, 15.6]],
    cam: { cx: 0, cy: 8, keep: null, pull: [0.8, 0.75], minHW: [7, 5.5], minHH: 4, maxD: 62, overview: [-15.6, 15.8, -2.6, 20.6] },
  },
  {
    id: 'planete',
    name: 'Planète de Noé',
    blurb: 'Des boules marron cassent la planète, l’extraterrestre te bloque 10 secondes, et on peut monter sur l’étoile filante.',
    // Le cœur de la planète : le seul morceau qui ne tombe jamais
    blocks: [{ L: -6.4, R: 6.4, top: 0, bottom: -1.2 }],
    // Tout le reste se casse
    plates: [
      { L: -11.4, R: -7.0, y: 1.5 },
      { L: 7.0, R: 11.4, y: 1.5 },
      { L: -2.6, R: 2.6, y: 3.3 },
      { L: -8.8, R: -4.2, y: 4.5 },
      { L: 4.2, R: 8.8, y: 4.5 },
      { L: 9.8, R: 12.2, y: 5.4 },
      { L: -6.6, R: -2.7, y: 7.4 },
      { L: 2.7, R: 6.6, y: 7.4 },
      { L: -2.0, R: 2.0, y: 8.7 },
      { L: -1.6, R: 1.6, y: -90, star: true },
    ],
    space: {
      // Les cinq points rouges : ils brûlent les fesses
      hots: [{ x: -3.7, y: 0, hw: 0.55 }, { x: 3.7, y: 0, hw: 0.55 }, { x: 0.9, y: 3.3, hw: 0.5 }, { x: -6.6, y: 4.5, hw: 0.5 }, { x: 6.6, y: 4.5, hw: 0.5 }],
      burn: { dmg: 5, up: 3.4 },
      alien: { range: 1.9 },
      orbit: { cx: 0, cy: 3.4, rx: 14, ry: 9.6, hw: 1.6 },
    },
    blast: { L: -22, R: 22, T: 27, B: -12 },
    softTop: true,
    spawn: [[-5.4, 0], [5.4, 0], [-1.6, 0], [1.6, 0]],
    respawn: [[-4.6, 10.5], [4.6, 10.5], [-1.2, 11.5], [1.2, 11.5]],
    cam: { cx: 0, cy: 4, keep: null, pull: [0.8, 0.75], minHW: [7, 5.5], minHH: 4, maxD: 58, overview: [-14.6, 14.6, -6.6, 14] },
  },
  {
    id: 'prince',
    name: 'Planète du Petit Prince',
    blurb: 'Une toute petite planète dont on fait le tour, même la tête en bas. Gare aux météorites, au nuage violet, à la lave et aux baobabs !',
    // Le sol est rond : ici il est déroulé à plat, sans fin (voir ronde.js)
    blocks: [{ L: -1000, R: 1000, top: 0, bottom: -5 }],
    plates: [],
    ronde: {
      R: 6.5,
      g: 0.62, // gravité, par rapport aux autres niveaux
      jump: 1.25, // hauteur des sauts
      fall: 0.76, // vitesse de chute
      // Comme sur le dessin : les volcans en haut, la rose et le Petit Prince à gauche, puis le trou
      lavas: [{ x: -2.4, hw: 0.5, foot: 1.2, h: 0.62 }, { x: 1.15, hw: 0.5, foot: 1.2, h: 0.62 }, { x: 5, hw: 0.5, foot: 1.2, h: 0.62 }],
      prince: -5.2,
      rose: -6.9,
      hole: { x: -11.6, hw: 1.8, depth: 1.6 },
      burn: { dmg: 6, up: 3.4 },
      ember: { dmg: 4, up: 2.4 },
      poison: { dmg: 3, tick: 1, every: 30, time: 180 },
    },
    // On n'est éjecté que vers l'espace, et seulement par un coup
    blast: { L: -1e6, R: 1e6, T: 11, B: -50 },
    softTop: true,
    spawn: [[-8.5, 0], [8.5, 0], [-15.5, 0], [15.5, 0]],
    respawn: [[-8, 5.5], [8, 5.5], [-15.5, 5.5], [15.5, 5.5]],
    cam: { cx: 0, cy: -6.5, keep: null, pull: [0.72, 0.65], minHW: [8, 6], minHH: 6.4, maxD: 64, overview: [-10, 10, -15.6, 2.8] },
  },
  {
    id: 'noel',
    name: 'Noël de Noé',
    blurb: 'Deux petits lutins farceurs font des croche-pieds et chipent les objets : une baffe, et un cadeau bleu s’ouvre ! Toutes les 30 secondes, le grand lutin fait exploser un cadeau noir.',
    blocks: [{ L: -14.4, R: 14.4, top: 0, bottom: -3 }],
    // Le dessus des cadeaux, à leur place sur le dessin (voir cadeaux.js)
    plates: [
      { L: -11.4, R: -8.0, y: 2.9 },
      { L: -7.2, R: -4.4, y: 2.6 },
      { L: 0.8, R: 3.0, y: 1.8 },
      { L: 4.0, R: 10.2, y: 4.6 },
    ],
    noel: {
      elf: { x: -1.9 },
      blues: [{ L: -11.4, R: -8.0, y: 2.9 }, { L: 4.0, R: 10.2, y: 4.6, big: true }],
      blacks: [{ L: -7.2, R: -4.4, y: 2.6, r: 3.1 }, { L: 0.8, R: 3.0, y: 1.8, r: 2.7 }],
    },
    blast: { L: -22.5, R: 22.5, T: 21, B: -11 },
    softTop: true,
    spawn: [[-3.6, 0], [3.6, 0], [-9.7, 2.9], [7.1, 4.6]],
    respawn: [[-6, 7.5], [6, 7.5], [-9.6, 8], [9, 9]],
    cam: { cx: 0, cy: 3, keep: null, pull: [0.8, 0.75], minHW: [7, 5.5], minHH: 4, maxD: 58, overview: [-15.4, 15.4, -3.4, 9] },
  },
  {
    id: 'mars',
    name: 'Mars de Maxence',
    blurb: 'On vole ! Garde Saut appuyé pour planer. Rebondis dans les cratères, mais gare au Martien et à ses épées, au soleil qui brûle, et à la fusée qui décolle !',
    blocks: [{ L: -14, R: 14, top: 0, bottom: -3 }],
    plates: [
      { L: -9.6, R: -5.8, y: 8 },
      { L: -1.2, R: 3.6, y: 5.1 },
      { L: 10.05, R: 11.55, y: 6.2 }, // le nez de la fusée
    ],
    // Gravité, vitesse de chute, hauteur des sauts et poids (un coup envoie plus loin), par rapport aux autres niveaux
    low: { g: 0.48, fall: 0.58, jump: 1.4, weight: 0.8 },
    mars: {
      craters: [{ x: -10.3, hw: 1.35, up: 7.5 }, { x: -4.6, hw: 0.85, up: 4.2 }, { x: 6.2, hw: 0.85, up: 4.2 }],
      martian: { x: 1.2, hw: 1.75, h: 3.1, dmg: 5, up: 3.4 },
      rocket: { x: 10.8, h: 6.2, near: 1.9, grip: 1.15 },
      sun: { x: -17.5, y: 15.5, r: 4.6, burn: 6, dmg: 6 },
    },
    blast: { L: -21, R: 21, T: 21, B: -11 },
    softTop: true,
    spawn: [[-7.2, 0], [8.2, 0], [-2.4, 0], [4.2, 0]],
    respawn: [[-5, 11], [6.5, 9.5], [-1, 10], [3, 10]],
    cam: { cx: 0, cy: 4, keep: null, pull: [0.8, 0.75], minHW: [7, 5.5], minHH: 4, maxD: 62, overview: [-16.4, 15, -3.4, 13.4] },
  },
  {
    id: 'jungle',
    name: 'Jungle de Maxence',
    blurb: 'Balance-toi de liane en liane au-dessus de la clôture électrique ! Gare aux sables mouvants, au hérisson du pont et au singe qui lance des noix de coco.',
    blocks: [
      { L: -17.2, R: -12.6, top: 0, bottom: -3.2 },
      { L: -2.6, R: 17, top: 0, bottom: -3.2 }, // les sables mouvants sont dans celui-ci
      { L: -5.4, R: -1.4, top: 7, bottom: 3.5, isle: true }, // le gros bloc de terre qui porte le palmier
    ],
    plates: [
      // L'arbre à fleur
      { L: -13.8, R: -11.6, y: 3.4, tree: 0 },
      { L: -17.4, R: -15.2, y: 5.4, tree: 0 },
      { L: -13.8, R: -11.2, y: 7.8, tree: 0 },
      { L: -17.4, R: -15.2, y: 9.8, tree: 0 },
      // Le palmier du bloc
      { L: -7.0, R: -4.9, y: 11.2, tree: 1 },
      { L: -2.4, R: -0.6, y: 11.6, tree: 1 },
      { L: -4.6, R: -2.4, y: 13.6, tree: 1, top: true },
      // L'arbre à échelle
      { L: -0.7, R: 1.5, y: 9.4, tree: 2, top: true },
      // Le pont
      { L: 1.2, R: 12, y: 7, bridge: true },
      // L'arbre du singe
      { L: 14.2, R: 16.8, y: 9.4, tree: 3 },
      { L: 11.4, R: 14.4, y: 11.8, tree: 3, top: true },
    ],
    ladders: [{ x: 0.3, y0: 0.05, y1: 9.4 }, { x: -3.5, y0: 7.05, y1: 13.6 }, { x: 10.6, y0: 0.05, y1: 7 }],
    // La grande fleur : elle fait rebondir très haut, sans danger
    mushrooms: [{ x: -14.5, y: 11.2, h: 1.1, hw: 1.7, up: 9 }],
    jungle: {
      fence: { L: -12.6, R: -2.6, top: 1, dmg: 7, up: 4.4 },
      sand: { L: 1.9, R: 9.5 },
      sandSurf: 1,
      vines: [
        { x: -10.5, y: 10.3, len: 7.6, min: -0.8, max: 0.8 },
        { x: -8.9, y: 10.0, len: 7.4, min: -0.8, max: 0.42 },
        { x: -7.3, y: 10.1, len: 7.3, min: -0.8, max: 0.2 },
        { x: 4.9, y: 6.8, len: 4.4, min: -0.95, max: 0.95 },
      ],
      monkey: { x: 12.9, y: 11.8, range: 17, dmg: 5 },
      hog: { x: 2.7, y: 7, walk: 0.7, dmg: 5, up: 3.4 },
    },
    blast: { L: -23, R: 22.8, T: 36, B: -11 },
    softTop: true,
    spawn: [[-15, 0], [13.4, 0], [-3.4, 7], [7.6, 7]],
    respawn: [[-15, 14.5], [13, 15], [-3.4, 16], [6, 12]],
    cam: { cx: 0, cy: 6, keep: null, pull: [0.8, 0.75], minHW: [7, 5.5], minHH: 4, maxD: 84, overview: [-17.6, 17.4, -2.8, 16.4] },
  },
  {
    id: 'plage',
    name: 'Plage aux trois mondes',
    blurb: 'Toutes les 30 secondes, une plateforme surgit : monte dessus, elle t’emmène ailleurs ! Rebondis sur le marchand de glaces, ne reste pas dans l’eau et fuis la bouche du gros poisson.',
    blocks: [{ L: -17.5, R: 17.5, top: 0, bottom: -4 }],
    plates: PLAGE[0].plates,
    mushrooms: PLAGE[0].mushrooms,
    // sand : là où l'on a pied ; items : où tombent les objets ; raft : où sort la plateforme (voir plage.js)
    plage: { lim: 13.8, raft: { hw: 4.43 }, scenes: PLAGE },
    blast: { L: -17.5, R: 17.5, T: 16, B: -9 },
    softTop: true,
    spawn: [[-2.6, 0], [2.6, 0], [-7.6, 0], [11.4, 0]],
    respawn: [[-1.4, 7.2], [1.4, 7.2], [-2.5, 9], [2.5, 9]],
    cam: { cx: 0, cy: 3.4, keep: null, pull: [0.8, 0.75], minHW: [7, 5.5], minHH: 4, maxD: 62, overview: [-14.4, 13.6, -2, 11] },
  },
  {
    id: 'montagne',
    name: 'Montagne du dahu',
    blurb: 'Le dahu tourne sans fin, d’une montagne à l’autre : saute, ou gare aux fesses ! Méfie-toi des marmottes et de l’avalanche. Les nuages disparaissent, la plante empoisonne.',
    blocks: [{ L: -15.4, R: 15.4, top: 0, bottom: -3 }],
    plates: [
      // La montagne du dahu : ses deux sentiers, puis le sommet enneigé
      { L: -11.1, R: -3.9, y: 3.2, mont: 0 },
      { L: -10.1, R: -4.9, y: 6.3, mont: 0 },
      { L: -9, R: -6, y: 9.5, mont: 0, top: true },
      // L'autre montagne
      { L: 2.6, R: 8.2, y: 3.4, mont: 1 },
      { L: 3.6, R: 7.2, y: 6.6, mont: 1 },
      { L: 3.9, R: 6.9, y: 9.8, mont: 1, top: true },
    ],
    montagne: {
      monts: [{ x: -7.5, z: -2.8, r: 3.9, h: 9.5 }, { x: 5.4, z: -2.8, r: 3.7, h: 9.8 }],
      // Le dahu monte la première montagne, bondit d'un sommet à l'autre, descend la seconde, et revient par derrière
      dahu: {
        z: -2.8, rz: 2.8, dmg: 8, up: 5, push: 6,
        tours: [
          { x: -7.5, y: 0, r: 5.3 }, { x: -7.5, y: 3.2, r: 3.75 }, { x: -7.5, y: 6.3, r: 2.75 }, { x: -7.5, y: 9.5, r: 1.6 },
          { x: 5.4, y: 9.8, r: 1.6 }, { x: 5.4, y: 6.6, r: 2.1 }, { x: 5.4, y: 3.4, r: 3.1 }, { x: 5.4, y: 0, r: 4.9 },
        ],
      },
      plante: { x: -0.7, h: 3.6, r: 0.8, voit: 3.3, cou: 2.7, poison: { dmg: 3, tick: 1, every: 60, time: 600 } },
      // L'avalanche : le chemin de la neige sur chaque montagne, du sommet jusqu'au vide
      avalanche: {
        r: 1.3, long: 4.8, v: 11, dmg: 7,
        pentes: [
          { dir: -1, pts: [[-7.5, 9.7], [-9.9, 6.5], [-11.4, 3.4], [-12.9, 0.6], [-15.8, 0.6], [-18.5, -9]] },
          { dir: 1, pts: [[5.4, 10], [7.6, 6.8], [9, 3.6], [10.6, 0.6], [15.8, 0.6], [18.5, -9]] },
        ],
      },
      marmottes: [-3.2, 2.4, 9, 13.2],
      clouds: [
        { x: -13, y: 5, hw: 1, up: 6 }, { x: -12.4, y: 8.4, hw: 0.95, up: 6 }, { x: -10.6, y: 11.6, hw: 0.95, up: 6 },
        { x: -7.4, y: 13.6, hw: 1, up: 5 }, { x: -4.2, y: 11.8, hw: 0.95, up: 6 }, { x: -2.6, y: 9, hw: 0.95, up: 6 },
        { x: -0.6, y: 6.2, hw: 1.9, up: 7.5, gros: true }, { x: 0.4, y: 13.6, hw: 2, up: 5.5, gros: true },
        { x: 2.2, y: 10.4, hw: 0.95, up: 6 }, { x: 9, y: 11.6, hw: 0.95, up: 6 }, { x: 10.9, y: 8.4, hw: 1.05, up: 6 }, { x: 12.6, y: 5, hw: 1.05, up: 6 },
      ],
    },
    blast: { L: -22.5, R: 22.5, T: 24, B: -11 },
    softTop: true,
    spawn: [[-14, 0], [11, 0], [3.6, 0], [5.4, 3.4]],
    respawn: [[-7.5, 15.5], [5.4, 13], [-3, 15.5], [9, 14]],
    cam: { cx: 0, cy: 4.6, keep: null, pull: [0.8, 0.75], minHW: [7, 5.5], minHH: 4, maxD: 66, overview: [-15.6, 15.6, -2.8, 14.4] },
  },
  {
    id: 'circuit',
    name: 'Circuit de Maxence',
    blurb: 'Une Formule 1 déboule toutes les dix secondes : saute ! La pompe crache de l’essence qui brûle. Saute à travers le pont pour monter, appuie sur Bas pour redescendre. Ne sors pas du décor !',
    blocks: [
      // La route continue au-delà des bords : aucun trou où tomber, on perd en sortant du décor (blast)
      { L: -26, R: 26, top: 0, bottom: -0.9, name: 'route' },
    ],
    // Les deux morceaux du pont : on les traverse en sautant, Bas pour redescendre
    plates: [{ L: -12.4, R: -2.3, y: 4.8 }, { L: 1.3, R: 12.4, y: 4.8 }],
    circuit: {
      trou: { L: -2.3, R: 1.3 },
      ep: 0.6, // épaisseur du pont
      sur: 19.5, // au-delà, les ordis font demi-tour et aucun objet ne tombe
      // La rouge passe sur le pont, la verte en bas ; long : demi-longueur
      voies: [{ y: 4.8, dir: -1, bord: 12.4, couleur: 'rouge' }, { y: 0, dir: 1, bord: 40, couleur: 'verte' }],
      f1: { v: 23, long: 2.1, haut: 0.9, dmg: 9, up: 5, push: 6.5 },
      pompe: { x: 5.4, y: 1.55, r: 0.26, dmg: 4, flaque: 3 },
    },
    blast: { L: -22.5, R: 22.5, T: 18, B: -10.5 },
    spawn: [[-7.5, 4.8], [7.5, 4.8], [-5, 0], [10.4, 0]],
    respawn: [[-6, 9.5], [5, 9.5], [-9, 9.5], [8.4, 9.5]],
    cam: { cx: 0, cy: 3.4, keep: null, pull: [0.8, 0.75], minHW: [7, 5.5], minHH: 4, maxD: 62, overview: [-14.8, 14.8, -1.8, 9.6] },
  },
  {
    id: 'piscine',
    name: 'Piscine aux bulles',
    blurb: 'Rebondis au bout des plongeoirs gris et sur la tête du plongeur. Les bulles bleues t’emmènent à l’autre bout, les vertes aussi, mais elles piquent ! Dans l’eau tu nages : remonte respirer à la surface avant dix secondes, sinon tu te noies.',
    blocks: [
      { L: -15.4, R: -12.8, top: 2.2, bottom: -6.8, name: 'mur' },
      { L: -12.8, R: -9.6, top: -2.6, bottom: -6.8, name: 'marche' },
      { L: -9.6, R: 11.5, top: -6, bottom: -6.8, name: 'fond' },
      { L: 11.5, R: 12.3, top: 0.6, bottom: -6.8, name: 'bord' },
      // Le passage débouche dehors à gauche : sans cette sortie, personne ne pourrait y être éjecté
      { L: -15.4, R: 14, top: -10, bottom: -11, name: 'passage' },
      { L: 14, R: 15.4, top: 0.6, bottom: -11, name: 'puits' },
    ],
    plates: [
      // En gris : les deux plongeoirs, l'arche, le second tablier
      { L: -12.8, R: -9.4, y: 2.2 },
      { L: -15.2, R: -5.4, y: 8.2 },
      { L: -5.4, R: -0.4, y: 8.2 },
      { L: -0.4, R: 5.4, y: 8.2 },
      // En bleu : la plaque aux deux nageurs, celle du haut, celle au-dessus du plongeur, la petite de droite, le nuage
      { L: -12.3, R: -7.2, y: 5 },
      { L: -12.5, R: -6.2, y: 11.3 },
      { L: 0.4, R: 6.9, y: 4.8 },
      { L: 9.5, R: 11.9, y: 10.5 },
      { L: -15.2, R: -12.9, y: 5.7 },
      { L: -6.4, R: -1.2, y: 1.5 }, // le pont du bateau
      { L: 12.3, R: 14, y: 0.6 }, // la trappe du passage
    ],
    ladders: [{ x: 13.15, y0: -10, y1: 0.6 }],
    // Ce qui fait rebondir : le bout des trois planches grises, puis la tête du plongeur
    mushrooms: [
      { x: -10.3, y: 2.2, h: 0.05, hw: 0.75, up: 6.6 },
      { x: -6.4, y: 8.2, h: 0.05, hw: 0.75, up: 5 },
      { x: 4.6, y: 8.2, h: 0.05, hw: 0.75, up: 4.6 },
      { x: 3.1, y: 0, h: 1.9, hw: 0.75, up: 4.6 },
    ],
    piscine: {
      eau: { L: -12.8, R: 11.5, y: 0 },
      fond: -6,
      arche: { x: -3, y: 8.2, h: 1.2 },
      bateau: { x: -3.8, y: 1.5, hw: 2.6, va: 2.6, tour: 560 },
      trappe: { x: 13.15, y: 0.6 },
      acide: { x: 14.8, y: 0.6 }, // le bord où débouche la file verte
      plongeur: 3, // son rang dans les rebonds
      bords: [[-15.4, -1], [11.5, -1], [15.4, 1]], // les seuls bords où l'on s'accroche
      // sort : de quel côté on est lâché, au premier et au dernier bout
      files: [
        { r: 0.62, v: 11, repos: 90, sort: [0, -0.4], pts: [[10.6, 1.7], [10.2, 4.2], [9.4, 6.5], [8, 8.7], [6.3, 10.6], [4.3, 11.6], [2.3, 12], [0.5, 11.4]] },
        { r: 0.68, v: 11, repos: 130, sort: [-0.5, -0.5], dmg: 3, tous: 22, pts: [[14.9, 1.9], [14.85, 3.8], [14.3, 5.8], [14.2, 7.4], [14.4, 9], [14.1, 10.5], [13.8, 12.2], [13.7, 13.5], [13.8, 14.8]] },
      ],
    },
    blast: { L: -19.5, R: 19.5, T: 20, B: -15 },
    softTop: true,
    spawn: [[-8.8, 8.2], [2, 8.2], [-10, 5], [5, 4.8]],
    respawn: [[-9, 14.5], [-1.4, 13.5], [-4.6, 13.5], [10.7, 13.5]],
    cam: { cx: 0, cy: 3.6, keep: null, pull: [0.8, 0.75], minHW: [7, 5.5], minHH: 4, maxD: 62, overview: [-15.8, 15.8, -11.2, 15.4] },
  },
  {
    id: 'nuit',
    name: 'Pont des étoiles',
    blurb: 'Une belle nuit au clair de lune. Entre dans un téléporteur pour ressortir de l’autre côté du monde. Grimpe de nuage en nuage jusqu’aux étoiles, mais ne traîne pas : un nuage disparaît quand on saute dessus !',
    blocks: [
      // Le pont continue au-delà des bords : aucun trou où tomber, on perd en sortant du décor
      { L: -26, R: 26, top: 0, bottom: -0.9, name: 'pont' },
    ],
    plates: [
      // En rouge sur le dessin : le sol des deux téléporteurs
      { L: -12.7, R: -7.3, y: 2.4 },
      { L: 11, R: 14, y: 1.8 },
      // Les traits bleus : l'escalier de nuages
      { L: -4.1, R: -1.1, y: 2.2 },
      { L: -1.85, R: 1.15, y: 3.8 },
      { L: 0.6, R: 3.4, y: 5.3 },
      { L: 2.8, R: 5.6, y: 6.6 },
      { L: -0.95, R: 1.25, y: 8.3 },
      { L: 1.8, R: 4, y: 10.3 },
    ],
    nuit: {
      sur: 19.5, // au-delà, les ordis font demi-tour et aucun objet ne tombe
      // zone : demi-largeur du milieu, où l'on est emporté ; haut : hauteur du dôme
      portes: [{ x: -10, y: 2.4, hw: 2.7, haut: 5.1, zone: 1.4 }, { x: 12.5, y: 1.8, hw: 1.5, haut: 3.5, zone: 0.7 }],
      // va : de combien il se balance ; tour : en combien d'images ; ph : décalage
      nuages: [
        { x: -2.6, y: 2.2, va: 1, tour: 420, ph: 0 },
        { x: -0.35, y: 3.8, va: 0.9, tour: 380, ph: 2.1 },
        { x: 2, y: 5.3, va: 1, tour: 440, ph: 4 },
        { x: 4.2, y: 6.6, va: 0.9, tour: 400, ph: 1.1 },
        { x: 0.15, y: 8.3, va: 1.1, tour: 460, ph: 3.2 },
        { x: 2.9, y: 10.3, va: 0.9, tour: 420, ph: 5.2 },
      ],
      etoiles: [[-2.2, 10.2, 1], [-0.6, 13.3, 0.9], [3.3, 13.6, 1]],
      lune: [-11.6, 13],
    },
    blast: { L: -22.5, R: 22.5, T: 23, B: -10.5 },
    softTop: true,
    spawn: [[-5.5, 0], [6.5, 0], [-15.5, 0], [16, 0]],
    respawn: [[-6, 9.5], [7.5, 9.5], [-14.5, 9.5], [9.5, 11.5]],
    cam: { cx: 0, cy: 3.8, keep: null, pull: [0.8, 0.75], minHW: [7, 5.5], minHH: 4, maxD: 62, overview: [-15.6, 15.6, -3.6, 14.6] },
  },
];

// ---- Le volcan : parois évasées vers le bas (hauteur, bord intérieur, bord extérieur)
function coneProfile() {
  return [[-4, 6.6, 8.0], [0, 4.6, 6.0], [2.5, 3.7, 5.0], [5.5, 2.8, 4.0], [8.8, 2.1, 3.3], [10, 2.1, 3.3]];
}
function coneWalls() {
  const P = coneProfile();
  const out = [];
  for (let k = 0; k < P.length - 2; k++) {
    const [y0, i0, o0] = P[k];
    const [y1, i1, o1] = P[k + 1];
    for (const s of [-1, 1]) {
      const poly = [[s * i1, y1], [s * o1, y1], [s * o0, y0], [s * i0, y0]];
      const xs = poly.map((p) => p[0]);
      out.push({ L: Math.min(...xs), R: Math.max(...xs), top: y1, bottom: y0, poly, wall: true });
    }
  }
  return out;
}
export const CONE = coneProfile();

// Milieu de la paroi à la hauteur y : en deçà, on est dans le cratère
function wallMid(y) {
  const P = CONE;
  if (y <= P[0][0]) return (P[0][1] + P[0][2]) / 2;
  for (let k = 1; k < P.length; k++) {
    if (y > P[k][0]) continue;
    const t = (y - P[k - 1][0]) / (P[k][0] - P[k - 1][0]);
    return ((P[k - 1][1] + P[k - 1][2]) * (1 - t) + (P[k][1] + P[k][2]) * t) / 2;
  }
  return (P[P.length - 1][1] + P[P.length - 1][2]) / 2;
}

// Hauteur de la lave du cratère à l'image f, et de celle qui est sous le point (x, y)
export const RIM = CONE[CONE.length - 1]; // le bord du cratère : hauteur, bord intérieur, bord extérieur
export const craterLava = (T, f) => T.level(f);
export const lavaAt = (T, x, y, f) => {
  // Au bord du cratère ou au-dessus : elle n'y est que quand elle déborde
  if (y >= RIM[0] - 0.1) return Math.abs(x) < RIM[2] && T.level(f) > RIM[0] ? T.level(f) : T.L.out;
  return Math.abs(x) < wallMid(y) ? T.level(f) : T.L.out;
};
// Le point est-il dans la colonne du geyser ?
export const inJet = (T, x, y, f) => {
  const k = T.jet(f);
  return k > 0 && Math.abs(x) < T.L.jet.hw && y > RIM[0] - 0.1 && y < RIM[0] + T.L.jet.h * k;
};

// La marée du cratère : une suite de montées et de descentes tirées au sort, propre à chaque combat (seed).
// Parfois la lave monte doucement, parfois très vite ; parfois elle hésite à mi-chemin. De temps en temps elle
// se retire, le volcan gronde, puis elle déborde en geyser. Tout se déduit de l'image demandée.
export class Tide {
  constructor(L, seed) {
    this.L = L;
    let a = (seed ^ 0x5bd1e995) >>> 0;
    this.rng = () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    this.seg = [{ f0: 0, f1: this.pick(60, 200), y0: L.lo, y1: L.lo }];
    this.jets = []; // { warn, boom, end, off } : grondement, jaillissement, fin du jet, lave redescendue
    this.rushes = []; // débuts des montées rapides
    this.due = this.pick(L.jet.first[0], L.jet.first[1]) * 60;
    this.cur = 0;
  }

  pick(a, b) {
    return Math.round(a + (b - a) * this.rng());
  }

  go(y1, frames) {
    const s = this.seg[this.seg.length - 1];
    this.seg.push({ f0: s.f1, f1: s.f1 + Math.max(1, Math.round(frames)), y0: s.y1, y1 });
  }

  // Une montée et une descente de plus, ou une éruption si c'est l'heure
  more() {
    const { lo, hi, jet } = this.L;
    const R = this.rng;
    const now = this.seg[this.seg.length - 1];
    if (now.f1 >= this.due) {
      this.go(lo, 50 + Math.abs(now.y1 - lo) * 14);
      const warn = this.seg[this.seg.length - 1].f1;
      this.go(lo, this.pick(85, 170));
      this.go(RIM[0] + 0.3, 40);
      const boom = this.seg[this.seg.length - 1].f1 - 5;
      this.go(RIM[0] + 0.3, this.pick(130, 210));
      const end = this.seg[this.seg.length - 1].f1;
      this.go(lo, this.pick(110, 170));
      const off = this.seg[this.seg.length - 1].f1;
      this.jets.push({ warn, boom, end, off });
      this.go(lo, this.pick(90, 240));
      this.due = off + this.pick(jet.gap[0], jet.gap[1]) * 60;
      return;
    }
    // Montée : rapide une fois sur trois ou quatre, sinon moyenne ou lente (unités par seconde)
    const r = R();
    const fast = r < 0.3;
    const v = fast ? 4.5 + 3 * R() : r < 0.62 ? 1.6 + 1.2 * R() : 0.55 + 0.5 * R();
    const top = 1.8 + (hi - 1.8) * R() ** 0.85;
    if (fast) this.rushes.push(now.f1);
    if (!fast && R() < 0.3) {
      // Elle hésite à mi-chemin, ou recule un peu, avant de repartir
      const mid = now.y1 + (top - now.y1) * (0.35 + 0.3 * R());
      this.go(mid, ((mid - now.y1) / v) * 60);
      this.go(mid - 0.8 * R(), this.pick(35, 100));
      this.go(top, (Math.abs(top - mid) / (R() < 0.4 ? 5 : v)) * 60);
    } else this.go(top, (Math.abs(top - now.y1) / v) * 60);
    this.go(top - 0.3 * R(), this.pick(15, 140));
    const low = lo + 1.6 * R() ** 2;
    this.go(low, ((top - low) / (R() < 0.35 ? 4 : 1.2 + 1.3 * R())) * 60);
    this.go(low, this.pick(40, 260));
  }

  until(f) {
    while (this.seg[this.seg.length - 1].f1 < f) this.more();
  }

  level(f) {
    this.until(f);
    let i = this.cur;
    while (i > 0 && this.seg[i].f0 > f) i--;
    while (this.seg[i].f1 < f) i++;
    this.cur = i;
    const s = this.seg[i];
    const u = Math.max(0, (f - s.f0) / (s.f1 - s.f0));
    return s.y0 + (s.y1 - s.y0) * (0.5 - 0.5 * Math.cos(Math.PI * u));
  }

  // L'éruption en cours ou annoncée à l'image f (grondement compris), s'il y en a une
  jetAt(f) {
    this.until(f);
    for (let i = this.jets.length - 1; i >= 0; i--) if (f >= this.jets[i].warn) return f < this.jets[i].off ? this.jets[i] : null;
    return null;
  }

  // Hauteur du geyser, de 0 à 1
  jet(f) {
    const j = this.jetAt(f);
    if (!j || f <= j.boom || f >= j.end + 12) return 0;
    return Math.min(1, (f - j.boom) / 16) * Math.min(1, (j.end + 12 - f) / 26) * (0.95 + 0.05 * Math.sin(f * 0.4));
  }
}

// Champignon à l'image f : k de 0 (tout petit) à 1 (énorme), dessus et demi-largeur du chapeau, hauteur du rebond
export const MUSH_T = 420;
export function mushAt(m, f) {
  if (m.h) return { k: 0.6, top: m.y + m.h, hw: m.hw, up: m.up };
  const k = 0.5 - 0.5 * Math.cos(2 * Math.PI * (f / MUSH_T + m.ph));
  return { k, top: m.y + 1.1 + 2.1 * k, hw: 0.85 + 0.75 * k, up: 3.2 + 5.3 * k };
}

// Le point est-il dans les ronces ?
export const inThorns = (S, x, y) => y < S.thorns.top && y > -3 && x > S.thorns.L && x < S.thorns.R;

// Axes de séparation d'un contour convexe (pour le test boîte / bloc)
function axesOf(poly) {
  const cx = poly.reduce((s, p) => s + p[0], 0) / poly.length;
  const cy = poly.reduce((s, p) => s + p[1], 0) / poly.length;
  const axes = [[1, 0], [0, 1]];
  for (let i = 0; i < poly.length; i++) {
    const [ax, ay] = poly[i];
    const [bx, by] = poly[(i + 1) % poly.length];
    let nx = by - ay;
    let ny = -(bx - ax);
    const n = Math.hypot(nx, ny);
    nx /= n;
    ny /= n;
    if (nx * ((ax + bx) / 2 - cx) + ny * ((ay + by) / 2 - cy) < 0) {
      nx = -nx;
      ny = -ny;
    }
    if (!axes.some(([x, y]) => Math.abs(x - nx) < 1e-6 && Math.abs(y - ny) < 1e-6)) axes.push([nx, ny]);
  }
  return axes.map(([nx, ny]) => {
    let pmin = Infinity;
    let pmax = -Infinity;
    for (const [px, py] of poly) {
      const d = px * nx + py * ny;
      if (d < pmin) pmin = d;
      if (d > pmax) pmax = d;
    }
    return { nx, ny, pmin, pmax };
  });
}

// Les parois sont en plusieurs morceaux empilés : leurs joints ne doivent pas accrocher
function wallAxes(b, axes) {
  if (b.wall || b.rim) for (const a of axes) if (a.nx === 0) a[b.wall ? 'sep' : 'up'] = true;
  return axes;
}

const near = (a, b) => Math.abs(a - b) < 1e-6;

export function build(def) {
  const blocks = def.blocks.map((b) => {
    const poly = b.poly || [[b.L, b.top], [b.R, b.top], [b.R, b.bottom], [b.L, b.bottom]];
    return { ...b, poly, axes: wallAxes(b, axesOf(poly)) };
  });
  // Surfaces où l'on tient debout : le dessus des blocs, puis les plaques
  const surf = [];
  blocks.forEach((b, i) => {
    if (b.wall) {
      b.surf = -1; // paroi du volcan : on ne tient pas dessus
      return;
    }
    // Un bloc plus haut collé à côté fait un mur au bout de ce dessus (le pied de la tour)
    const wallL = blocks.some((o) => o !== b && !o.wall && near(o.R, b.L) && o.top > b.top + 0.01);
    const wallR = blocks.some((o) => o !== b && !o.wall && near(o.L, b.R) && o.top > b.top + 0.01);
    b.surf = surf.length;
    surf.push({ i: surf.length, L: b.L, R: b.R, y: b.top, soft: false, block: i, wallL, wallR });
  });
  for (const p of def.plates) surf.push({ i: surf.length, L: p.L, R: p.R, y: p.y, soft: true, block: -1, wallL: false, wallR: false, ...(p.star && { star: true }) });
  // Bords auxquels on s'accroche : les coins du dessus des blocs, sauf contre un mur
  const ledges = [];
  for (const b of blocks) {
    if (b.wall || def.ronde) continue;
    const T = def.thorns || def.jungle?.fence; // pas de prise au bord des ronces ni de la clôture : on y tombe
    const s = surf[b.surf];
    if (!s.wallR && !(T && near(b.R, T.L))) ledges.push({ i: ledges.length, x: b.R, y: b.top, side: 1, surf: b.surf });
    if (!s.wallL && !(T && near(b.L, T.R))) ledges.push({ i: ledges.length, x: b.L, y: b.top, side: -1, surf: b.surf });
  }
  // Échelles : la surface où elles arrivent ; plaques que la lave recouvre par moments
  const ladders = def.ladders && def.ladders.map((l) => ({ ...l, top: surf.find((s) => near(s.y, l.y1) && l.x >= s.L && l.x <= s.R).i }));
  if (def.lava) for (const s of surf) s.hot = s.y < def.lava.hi + 0.3 && Math.abs((s.L + s.R) / 2) < wallMid(s.y);
  // Le sommet : recouvert seulement quand le volcan déborde
  if (def.lava) for (const s of surf) s.summit = near(s.y, RIM[0]) && Math.abs((s.L + s.R) / 2) < RIM[2];
  return { ...def, ladders, blocks, surf, soft: surf.filter((s) => s.soft), ledges };
}

export const STAGES = DEFS.map(build);
export const stageById = (id) => STAGES.find((s) => s.id === id) || STAGES[0];
