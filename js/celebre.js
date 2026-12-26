// Les célébrations de fin de combat : une par personnage, toujours sur la musique (n = le nombre de temps écoulés).
// Une danse dure seize temps, puis recommence. pas : [temps, pose, durée du passage] ; fn : ce qui bouge en plus ;
// chocs : les temps où il frappe le sol (le décor tremble, voir render.js). Les poses sont celles de models.js.

const { sin, cos, PI, abs, max, min, floor } = Math;
const c01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const doux = (k) => k * k * (3 - 2 * k);
const sec = (k) => { k = c01(k); return 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2; }; // il dépasse un peu, puis se cale
export const TEMPS = 0.6; // une seconde six dixièmes ; la musique est à 100 battements par minute
const MESURE = 16;

// Bien campé, jambes écartées, bras le long du corps. sol : les genoux plient pour que les pieds restent posés
const REPOS = {
  armR: [-0.1, 0, -0.34], armL: [-0.1, 0, 0.34], elbR: 0.45, elbL: 0.45, legR: [0, 0, -0.2], legL: [0, 0, 0.2], kneeR: 0, kneeL: 0,
  lean: -0.05, twist: 0, bend: 0, head: [-0.06, 0, 0], tail: [0.35, 0, 0], y: 0, x: 0, z: 0, sq: 1, h: 0, brut: 0, flip: 0, spinY: 0, trunk: [0, 0, 0], eyes: 1, sol: 1,
  mine: [0.75, 0, 0.35, 0.05],
};
const p = (o, base = REPOS) => ({ ...base, ...o });
const FIER = [0.9, 0, 0.45, 0.04];
const CRI = [1, 0, 0.5, 0.5];
const HILARE = [0.35, 0, 1, 0.34];

const POSES = {
  repos: REPOS,
  // Bras croisés haut sur la poitrine, menton levé
  croises: p({ brut: 1, armR: [-0.72, 1.35, 0.2], armL: [-0.3, -1.35, -0.16], elbR: 1.5, elbL: 1.45, lean: -0.14, head: [-0.16, 0, 0], mine: FIER }),
  // Réception du saut : jambes écartées, bras jetés vers le bas et l'arrière, torse bombé
  jete: p({ armR: [0.55, 0, -0.62], armL: [0.55, 0, 0.62], elbR: 0.04, elbL: 0.04, legR: [0, 0, -0.5], legL: [0, 0, 0.5], lean: -0.26, head: [-0.24, 0, 0], y: -0.05, mine: CRI }),
  leves: p({ armR: [-3, 0, -0.3], armL: [-3, 0, 0.3], elbR: 0.1, elbL: 0.1, lean: -0.1, mine: CRI }),
  ouverts: p({ armR: [-0.2, 0, -1.5], armL: [-0.2, 0, 1.5], elbR: 0.12, elbL: 0.12, legR: [0, 0, -0.36], legL: [0, 0, 0.36], lean: -0.24, head: [-0.3, 0, 0], y: -0.03, mine: CRI }),
  // Les deux biceps gonflés
  biceps: p({ brut: 1, armR: [-1.85, 0, -1.35], armL: [-1.85, 0, 1.35], elbR: 1.85, elbL: 1.85, legR: [0, 0, -0.32], legL: [0, 0, 0.32], lean: -0.1, y: -0.03, mine: [1, 0, 0.3, 0.22] }),
  arme: p({ armR: [-2.9, 0, -0.2], armL: [-2.9, 0, 0.2], elbR: 0.6, elbL: 0.6, lean: -0.3, sq: 1.05, mine: CRI }),
  // Les deux poings au sol
  sol: p({ armR: [-0.9, 0, -0.2], armL: [-0.9, 0, 0.2], elbR: 0.1, elbL: 0.1, legR: [-0.3, 0, -0.42], legL: [-0.3, 0, 0.42], lean: 0.75, head: [-0.5, 0, 0], y: -0.17, sq: 0.95, mine: CRI }),
  chut: p({ armR: [-1.5, 0.75, -0.05], elbR: 2.0, armL: [0.1, 0, 0.7], elbL: 1.6, lean: -0.08, bend: -0.05, head: [0, 0.12, 0.08], mine: [0.8, 0, 0.5, 0] }),
  // Les deux paumes poussent vers le bas : « du calme »
  calme: p({ armR: [-1.1, 0, -0.42], armL: [-1.1, 0, 0.42], elbR: 0.5, elbL: 0.5, head: [-0.12, 0, 0], mine: FIER }),
  moi: p({ armR: [-0.85, 0.95, -0.42], armL: [-0.85, -0.95, 0.42], elbR: 2.05, elbL: 2.05, lean: -0.16, head: [-0.14, 0, 0], mine: HILARE }),
  oreilleD: p({ armR: [-1.5, 0, -1.15], elbR: 2.3, armL: [0.1, 0, 0.75], elbL: 1.6, bend: 0.12, twist: -0.25, head: [0, 0.3, 0.16], mine: [0.7, 0, 0.7, 0.08] }),
  oreilleG: p({ armL: [-1.5, 0, 1.15], elbL: 2.3, armR: [0.1, 0, -0.75], elbR: 1.6, bend: -0.12, twist: 0.25, head: [0, -0.3, -0.16], mine: [0.7, 0, 0.7, 0.08] }),
  // Le bras gauche tendu tient l'arc, le droit tire la corde
  arc: p({ armL: [-0.3, 0, 1.55], elbL: 0.05, armR: [-1.35, 0.9, -0.75], elbR: 1.9, twist: 0.25, head: [-0.05, 0.75, 0], legR: [0, 0, -0.38], legL: [0, 0, 0.38], y: -0.06, mine: [1, 0, 0.1, 0] }),
  lache: p({ armL: [-0.3, 0, 1.55], elbL: 0.05, armR: [-0.3, 0, -1.4], elbR: 0.6, twist: 0.1, head: [-0.05, 0.6, 0], legR: [0, 0, -0.38], legL: [0, 0, 0.38], y: -0.06, mine: CRI }),
  // La tête dans le coude, l'autre bras au ciel
  dabD: p({ armR: [-2.3, 0.4, 0.1], elbR: 1.7, armL: [-0.6, 0, 2.1], elbL: 0.05, bend: -0.24, twist: 0.1, lean: 0.12, head: [0.42, -0.4, -0.2], legR: [0, 0, -0.42], legL: [0, 0, 0.3], y: -0.08, mine: FIER }),
  dabG: p({ armL: [-2.3, -0.4, -0.1], elbL: 1.7, armR: [-0.6, 0, -2.1], elbR: 0.05, bend: 0.24, twist: -0.1, lean: 0.12, head: [0.42, 0.4, 0.2], legR: [0, 0, -0.3], legL: [0, 0, 0.42], y: -0.08, mine: FIER }),
  // Le doigt pointé vers le sol, juste devant : « ici, c'est chez moi »
  ici: p({ armR: [-0.62, 0, -0.18], elbR: 0.02, armL: [0.1, 0, 0.75], elbL: 1.7, lean: 0.1, head: [-0.05, 0, 0], legR: [-0.15, 0, -0.3], legL: [0.1, 0, 0.3], y: -0.04, mine: CRI }),
  toi: p({ armR: [-1.6, 0, -0.06], elbR: 0, armL: [0.1, 0, 0.75], elbL: 1.7, twist: 0.3, lean: 0.06, legR: [-0.2, 0, -0.28], legL: [0.15, 0, 0.28], y: -0.05, mine: HILARE }),
  guitare: p({ armL: [-1.05, 0, 1.0], elbL: 0.75, armR: [-0.35, 0.75, -0.42], elbR: 1.45, lean: -0.14, bend: 0.1, legR: [0, 0, -0.42], legL: [0, 0, 0.36], y: -0.08, mine: CRI }),
  // Assis en tailleur, les mains sur les genoux, les yeux fermés
  zen: p({ sol: 0, legR: [-1.45, 0, -0.72], legL: [-1.45, 0, 0.72], kneeR: 2.1, kneeL: 2.1, armR: [-0.55, 0, -0.72], armL: [-0.55, 0, 0.72], elbR: 0.5, elbL: 0.5, y: -0.3, lean: 0, head: [0, 0, 0], eyes: 0.04, mine: [0, 0, 0.75, 0] }),
  // En boule, dans les airs
  boule: p({ sol: 0, legR: [-1.7, 0, -0.1], legL: [-1.7, 0, 0.1], kneeR: 1.9, kneeL: 1.9, armR: [-1.3, 0, 0], armL: [-1.3, 0, 0], elbR: 1, elbL: 1, lean: 0.45, mine: CRI }),
  tete: p({ sol: 0, armR: [-2.6, 0, -0.7], armL: [-2.6, 0, 0.7], elbR: 1.2, elbL: 1.2, legR: [-0.3, 0, -0.9], legL: [0.3, 0, 0.9], kneeR: 0.5, kneeL: 0.9, lean: 0, mine: HILARE }),
};
const P0 = POSES;

// Le rebond de base : le corps s'enfonce sur chaque temps
const creux = (n) => abs(cos(n * PI)) ** 1.6;
function groove(P, n, k = 1) {
  const b = creux(n);
  P.y -= 0.055 * b * k;
  P.head[0] += 0.13 * b * k;
  P.bend += sin(n * PI) * 0.06 * k;
  P.tail[1] += sin(n * PI) * 0.7;
}
// Un saut entre deux temps : hauteur h, et le corps en l'air
const vol = (k, a, b) => (k > a && k < b ? sin(((k - a) / (b - a)) * PI) : 0);
const entre = (k, a, b) => doux(c01((k - a) / (b - a)));
// Le pied frappe : la jambe se lève avant le temps, retombe dessus
function pied(P, s, k) {
  const m = c01(k < 0.45 ? k / 0.45 : (1 - k) / 0.3);
  P[`leg${s}`][0] -= 0.95 * m;
  P[`knee${s}`] = 1.25 * m;
  P.bend += (s === 'R' ? 1 : -1) * 0.13 * m;
}

export const DANSES = {
  // Filou, le crâneur : il court, saute, fait un tour en l'air et retombe bras jetés, comme les grands buteurs
  siu: {
    pas: [[0, P0.repos], [2, P0.leves, 0.4], [4, P0.jete, 0.14], [8, P0.moi, 0.35], [12, P0.toi, 0.3], [14, P0.croises, 0.3]],
    chocs: [4],
    fn(P, k, n) {
      if (k < 2.4) {
        const f = n * PI * 2, m = 1 - entre(k, 2, 2.4);
        P.z -= 0.9 * (1 - entre(k, 0, 2.4));
        P.legR[0] += sin(f) * 0.95 * m; P.legL[0] -= sin(f) * 0.95 * m;
        P.kneeR = (0.5 + 0.7 * cos(f)) * m; P.kneeL = (0.5 - 0.7 * cos(f)) * m;
        P.armR[0] -= sin(f) * 0.9 * m; P.armL[0] += sin(f) * 0.9 * m;
        P.elbR += 0.9 * m; P.elbL += 0.9 * m;
        P.y += 0.05 * m;
      }
      const v = vol(k, 2.4, 4);
      if (v) { P.y += v * 0.85; P.sol = 0; P.spinY = entre(k, 2.5, 3.95) * PI * 2; P.kneeR = P.kneeL = 0.9 * v; P.legR[0] = -0.3 * v; P.legL[0] = 0.25 * v; }
      if (k > 8) groove(P, n);
      if (k > 8 && k < 12) { const q = creux(n); P.armR[0] -= 0.16 * q; P.armL[0] -= 0.16 * q; P.twist += sin(n * PI) * 0.12; }
    },
  },
  // Bourru, la montagne : biceps, il se frappe la poitrine, et le sol prend
  brute: {
    pas: [[0, P0.biceps, 0.3], [4, P0.biceps], [7, P0.arme, 0.5], [8, P0.sol, 0.12], [10, P0.ouverts, 0.4], [12, P0.biceps, 0.3]],
    chocs: [8, 13, 14, 15, 16],
    fn(P, k, n) {
      if (k < 4) { P.twist = (floor(k / 2) % 2 ? -1 : 1) * 0.42 * sec((k % 2) / 0.5); groove(P, n, 0.6); }
      else if (k < 6.6) {
        // Les poings sur la poitrine, l'un après l'autre, deux fois par temps
        const s = sin(n * PI * 2);
        P.brut = 0;
        P.armR = [-0.85, 0.75, -0.5 - 0.35 * max(0, s)]; P.armL = [-0.85, -0.75, 0.5 + 0.35 * max(0, -s)];
        P.elbR = 1.9 - 0.7 * max(0, s); P.elbL = 1.9 - 0.7 * max(0, -s);
        P.twist = s * 0.14; P.lean = -0.18; P.head[0] = -0.32; P.mine = CRI;
      }
      const v = vol(k, 7, 8);
      if (v) { P.y += v * 0.55; P.sol = 0; P.kneeR = P.kneeL = 1.1 * v; }
      if (k >= 10 && k < 12) P.head[1] = sin(n * PI * 4) * 0.12;
      if (k >= 12) pied(P, floor(k) % 2 ? 'L' : 'R', k % 1);
    },
  },
  // Pompon, l'insolent : « 6-7 », les paumes qui montent et descendent, sans s'arrêter
  sixsept: {
    pas: [[0, P0.toi, 0.2], [2, P0.calme, 0.3], [12, P0.leves, 0.3], [14, P0.jete, 0.12]],
    chocs: [14],
    fn(P, k, n) {
      if (k >= 2 && k < 12) {
        const s = sin(n * PI), a = max(-1, min(1, s * 1.7));
        P.armR = [-1.15 - 0.58 * a, 0, -0.3]; P.armL = [-1.15 + 0.58 * a, 0, 0.3];
        P.elbR = 0.85; P.elbL = 0.85;
        P.bend = -a * 0.16; P.head[2] = a * 0.24; P.head[0] = 0.02; P.lean = -0.04;
        P.y -= 0.02 + 0.05 * creux(n + 0.5);
        P.legR[2] -= 0.1; P.legL[2] += 0.1; P.mine = HILARE; P.tail[1] = a * 0.6;
      }
      const v = vol(k, 12.2, 14);
      if (v) { P.y += v * 1.05; P.sol = 0; P.spinY = entre(k, 12.3, 13.95) * PI * 4; P.kneeR = P.kneeL = 1.2 * v; }
    },
  },
  // Rainette, l'acrobate : salto arrière, puis les bras en pendule autour des hanches
  salto: {
    pas: [[0, P0.leves, 0.3], [1, P0.boule, 0.3], [2.6, P0.jete, 0.3], [5, P0.repos, 0.3], [12, P0.biceps, 0.25]],
    chocs: [3],
    fn(P, k, n) {
      const v = vol(k, 1, 3);
      if (v) { P.h = v * 1.15; P.sol = 0; P.flip = -entre(k, 1.1, 2.9) * PI * 2; }
      if (k >= 5 && k < 12) {
        const s = sin(n * PI * 2), a = max(-1, min(1, s * 1.5)), dev = floor(n * 2) % 3 ? 0.35 : -0.35;
        P.armR = [dev, 0, -0.25 + 1.15 * a]; P.armL = [dev, 0, 0.25 + 1.15 * a];
        P.elbR = P.elbL = 0.05; P.bend = -a * 0.2; P.head[2] = a * 0.16; P.x = -a * 0.1;
        P.y -= 0.04; P.legR[2] = -0.26; P.legL[2] = 0.26; P.mine = HILARE;
      }
      if (k >= 12) { P.twist = (k < 14 ? 1 : -1) * 0.45 * sec((k % 2) / 0.4); groove(P, n, 0.6); }
    },
  },
  // Minuit, le glacé : bras croisés, menton levé, il ne bouge presque pas. Puis il glisse en arrière
  glace: {
    pas: [[0, P0.leves, 0.2], [2, P0.croises, 0.22], [8, P0.repos, 0.3], [13, P0.croises, 0.22]],
    chocs: [2],
    fn(P, k, n) {
      const v = vol(k, 0.6, 2);
      if (v) { P.y += v * 0.6; P.sol = 0; P.kneeR = P.kneeL = 0.9 * v; P.spinY = -entre(k, 0.6, 1.9) * PI * 2; }
      if (k > 4 && k < 8) P.head[0] += 0.2 * creux(n / 2 + 0.5); // un seul signe de tête, lent
      if (k > 2 && k < 8) P.head[1] = 0.26 * (entre(k, 2.6, 3.2) - 2 * entre(k, 5, 5.6) + entre(k, 7, 7.6));
      if (k >= 8 && k < 13) {
        // De profil : un pied glisse à plat pendant que l'autre pointe
        const q = entre(k, 8, 8.6) * (1 - entre(k, 12.3, 13)), s = sin(n * PI);
        P.spinY = q * 1.25; P.x = -q * 0.5 * sin((c01((k - 8.6) / 3.7) - 0) * PI);
        P.legR[0] = s * 0.42 * q; P.legL[0] = -s * 0.42 * q; P.kneeR = max(0, -s) * 1.0 * q; P.kneeL = max(0, s) * 1.0 * q;
        P.brut = 0; P.armR[0] = -s * 0.5; P.armL[0] = s * 0.5; P.elbR = P.elbL = 0.9; P.lean = 0.1 * q; P.head[0] = 0.1; P.mine = FIER;
      }
    },
  },
  // Barrus, le sage : il tombe assis en tailleur, ferme les yeux et s'élève. Puis il se relève et tout tremble
  zen: {
    pas: [[0, P0.leves, 0.3], [1.4, P0.zen, 0.45], [9, P0.arme, 0.4], [10, P0.sol, 0.14], [11, P0.ouverts, 0.4], [12, P0.calme, 0.3]],
    chocs: [2, 10, 13, 14, 15, 16],
    fn(P, k) {
      const v = vol(k, 0.5, 2);
      if (v) P.y += v * 0.55;
      if (k > 3 && k < 9) P.y += 0.34 * entre(k, 3, 4.6) * (1 - entre(k, 8.5, 9)) + sin(k * 1.8) * 0.03 * entre(k, 4, 5);
      const w = vol(k, 9, 10);
      if (w) { P.y += w * 0.5; P.sol = 0; }
      if (k > 9) P.trunk = [-1.5 * entre(k, 9, 10), 0, -0.5];
      if (k >= 12) { pied(P, floor(k) % 2 ? 'L' : 'R', k % 1); P.mine = CRI; }
    },
  },
  // Truffe, la rockstar : solo de guitare sans guitare
  rock: {
    pas: [[0, P0.leves, 0.2], [1, P0.guitare, 0.2], [15, P0.arme, 0.35]],
    chocs: [1, 9],
    fn(P, k, n) {
      if (k >= 1.2 && k < 15) {
        P.armR[0] += sin(n * PI * 8) * 0.24; // il gratte
        P.armL[2] += sin(n * PI) * 0.2; P.elbL += sin(n * PI * 2) * 0.25;
        P.head[0] = 0.34 * cos(n * PI * 2); P.lean += 0.1 * cos(n * PI * 2);
        P.y -= 0.05 * creux(n);
      }
      if (k >= 4 && k < 8) { const m = abs(sin(n * PI)); P.legR[0] = -1.15 * m; P.kneeR = 0.5 * m; P.x = 0.25 * sin(entre(k, 4, 8) * PI); }
      const v = vol(k, 8, 9);
      if (v) { P.y += v * 0.75; P.sol = 0; P.legR = [-0.2, 0, -0.95 * v]; P.legL = [-0.2, 0, 0.95 * v]; P.kneeR = P.kneeL = 0.4 * v; }
      if (k >= 11 && k < 15) P.spinY = entre(k, 11, 13) * PI * 2;
      if (k >= 13 && k < 15) { P.armR = [-3 + (n % 1) * PI * 2, 0, -0.35]; P.elbR = 0; } // le moulinet
    },
  },
  // Léon, le roi : il se couronne, ouvre les bras, écoute la foule et calme tout le monde
  roi: {
    pas: [[0, p({ armR: [-2.75, 0.3, 0.1], armL: [-2.75, -0.3, -0.1], elbR: 1.5, elbL: 1.5, head: [0.1, 0, 0], mine: FIER }), 0.35], [2.6, P0.ouverts, 0.2], [6, P0.oreilleD, 0.3], [8, P0.oreilleG, 0.3], [10, P0.calme, 0.3], [14, P0.croises, 0.25]],
    chocs: [3],
    fn(P, k, n) {
      if (k > 3 && k < 6) P.head[1] = sin(n * PI * 6) * 0.09;
      if (k >= 6 && k < 10) groove(P, n, 0.6);
      if (k >= 10 && k < 14) { const b = creux(n); P.armR[0] = -1.35 + 0.6 * b; P.armL[0] = -1.35 + 0.6 * b; P.y -= 0.07 * b; P.head[0] += 0.12 * b; }
      if (k >= 14) P.head[0] += 0.12 * creux(n);
    },
  },
  // Perso petit : toupie sur la tête, puis la tête dans le coude, à gauche, à droite
  petit: {
    pas: [[0, P0.boule, 0.25], [0.5, P0.tete, 0.4], [5, P0.jete, 0.3], [7, P0.dabD, 0.2], [8, P0.dabG, 0.2], [9, P0.dabD, 0.2], [10, P0.dabG, 0.2], [11, P0.calme, 0.3], [15, P0.toi, 0.2]],
    chocs: [5.4],
    fn(P, k, n) {
      const t = entre(k, 0.1, 0.9) * (1 - entre(k, 4.6, 5.4));
      if (k < 5.4) { P.sol = 0; P.flip = k < 3 ? entre(k, 0.1, 0.9) * PI : PI + entre(k, 4.6, 5.4) * PI; P.spinY = -t * k * PI * 2.4; P.y = 0; P.h = 0.2 * t + 0.5 * (vol(k, 0, 0.9) + vol(k, 4.6, 5.4)); }
      if (k >= 11 && k < 15) {
        const a = max(-1, min(1, sin(n * PI) * 1.7));
        P.armR = [-1.15 - 0.45 * a, 0, -0.3]; P.armL = [-1.15 + 0.45 * a, 0, 0.3]; P.elbR = P.elbL = 0.85;
        P.bend = -a * 0.16; P.head[2] = a * 0.2; P.y -= 0.06 * creux(n + 0.5); P.mine = HILARE;
      }
    },
  },
  // Perso moyen : « chut », une flèche tirée au ciel, le grand saut
  moyen: {
    pas: [[0, P0.chut, 0.25], [4, P0.arc, 0.4], [7, P0.lache, 0.1], [8, P0.moi, 0.3], [11, P0.leves, 0.4], [13, P0.jete, 0.14]],
    chocs: [7, 13],
    fn(P, k, n) {
      if (k < 4) { groove(P, n, 0.6); P.head[1] = 0.25 * sin(k * PI / 2); }
      if (k >= 4 && k < 7) { const q = entre(k, 4.4, 6.8); P.elbR += 0.35 * q; P.armR[2] -= 0.35 * q; P.lean = -0.1 * q; }
      if (k >= 8 && k < 11) { groove(P, n); P.twist = sin(n * PI) * 0.2; }
      const v = vol(k, 11.4, 13);
      if (v) { P.y += v * 0.85; P.sol = 0; P.spinY = entre(k, 11.5, 12.95) * PI * 2; P.kneeR = P.kneeL = 0.9 * v; }
    },
  },
  // Perso grand : les biceps, les poings au sol, et « ici, c'est chez moi »
  grand: {
    pas: [[0, P0.biceps, 0.3], [5, P0.arme, 0.5], [6, P0.sol, 0.12], [8, P0.croises, 0.35], [12, P0.ici, 0.2]],
    chocs: [6, 13, 14, 15, 16],
    fn(P, k, n) {
      if (k < 5) { P.twist = (floor(k / 2) % 2 ? -1 : 1) * 0.42 * sec((k % 2) / 0.45); groove(P, n, 0.5); }
      const v = vol(k, 5, 6);
      if (v) { P.y += v * 0.6; P.sol = 0; P.kneeR = P.kneeL = v; }
      if (k >= 8 && k < 12) P.head[0] += 0.16 * creux(n);
      if (k >= 12) { P.armR[0] += 0.25 * creux(n) - 0.25; pied(P, 'L', k % 1); }
    },
  },
  // Un boss a gagné : il ricane, puis rugit
  boss: {
    pas: [[0, P0.croises, 0.4], [8, P0.ouverts, 0.25], [12, P0.croises, 0.4]],
    chocs: [8],
    fn(P, k, n) {
      if (k < 8 || k >= 12) { const r = sin(n * PI * 6) * (k % 4 < 3 ? 1 : 0.2); P.y += 0.012 * r; P.head[0] = -0.2 + 0.05 * r; P.mine = [1, 0, 0.7, 0.24 + 0.14 * r]; }
      else P.head[1] = sin(n * PI * 6) * 0.08;
    },
  },
};

const QUI = { renard: 'siu', ours: 'brute', lapin: 'sixsept', grenouille: 'salto', chat: 'glace', elephant: 'zen', cochon: 'rock', lion: 'roi' };

// La danse d'un personnage. Un perso créé danse selon sa taille : la carrure et le style de combat comptent tous les deux
export function danseDe(def) {
  if (def.parure || def.mechant) return 'boss';
  if (QUI[def.id]) return QUI[def.id];
  const T = def.traits || {};
  const g = ({ mince: -1, costaude: 1 }[T.carrure] || 0) + ({ rapide: -1, costaud: 1 }[T.combat] || 0);
  return g < 0 ? 'petit' : g > 0 ? 'grand' : 'moyen';
}

// Les chocs passés entre deux instants, en temps (pour le tremblement et les étincelles)
export function chocs(nom, avant, n) {
  return DANSES[nom].chocs.some((c) => { const t = floor((n - c) / MESURE) * MESURE + c; return t > avant && t <= n && t >= 0; });
}

function pose(P, Q) {
  for (const c in Q) P[c] = Array.isArray(Q[c]) ? Q[c].slice() : Q[c];
}
function vers(P, Q, k) {
  for (const c in Q) {
    if (c === 'sol') P.sol = k > 0.5 ? Q.sol : P.sol;
    else if (Array.isArray(Q[c])) for (let i = 0; i < Q[c].length; i++) P[c][i] += (Q[c][i] - P[c][i]) * k;
    else P[c] += (Q[c] - P[c]) * k;
  }
}

export function celebre(P, nom, n) {
  const D = DANSES[nom];
  n = max(0, n);
  const k = n % MESURE;
  let i = D.pas.length - 1;
  while (i > 0 && D.pas[i][0] > k) i--;
  const [t, Q, d = 0.35] = D.pas[i];
  // La pose d'avant, puis celle-ci par-dessus. Au tout début, il part de la garde
  pose(P, i ? D.pas[i - 1][1] : n < MESURE ? REPOS : D.pas[D.pas.length - 1][1]);
  const u = (k - t) / d;
  vers(P, Q, d < 0.3 ? sec(u) : doux(c01(u)));
  D.fn(P, k, n);
  P.sq = P.sq * (1 - (P.sol ? 0.02 * creux(n) : 0));
}

// Les perdants. f.pas : 0 à genoux, il tape le sol ; 1 la tête dans les mains ; 2 il boude
export function battu(P, f, time) {
  const q = (f.pas || 0) % 3;
  pose(P, REPOS);
  if (q === 0) {
    const c = (time * 0.9) % 2;
    const b = c < 1.2 ? max(0, sin((c / 1.2) * PI * 3)) : 0;
    P.sol = 0;
    P.legR = [0.62, 0, -0.18]; P.legL = [0.62, 0, 0.18]; P.kneeR = P.kneeL = 1.75; P.y = -0.17;
    P.lean = 0.62; P.head = [0.35, sin(time * 2) * 0.14, 0];
    P.armL = [-0.75, 0, 0.2]; P.elbL = 0.15; P.armR = [-0.75 - 1.1 * b, 0, -0.16]; P.elbR = 0.15 + 0.9 * b;
    P.mine = [0.5, 1, 0, 0.12 + 0.2 * b]; P.eyes = 0.5;
  } else if (q === 1) {
    const s = sin(time * 1.6);
    P.armR = [-2.35, 0.5, 0.05]; P.armL = [-2.35, -0.5, -0.05]; P.elbR = P.elbL = 2.0;
    P.lean = 0.2; P.head = [0.24, s * 0.3, 0]; P.y = -0.04; P.mine = [0, 1, 0, 0.34];
  } else {
    pose(P, P0.croises);
    const c = (time * 1.1) % 3;
    P.lean = 0.06; P.spinY = 0.45; P.head = [0.05, 0.35, 0.06];
    if (c < 1) pied(P, 'R', c);
    P.mine = [1, 0.35, 0, 0]; P.eyes = 0.7;
  }
  P.tail = [-0.5, 0, 0];
}
