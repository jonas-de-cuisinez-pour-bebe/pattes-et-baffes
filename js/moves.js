// Coups : un seul bouton « Frappe », dont l'effet dépend de la direction tenue
// (au sol : neutre, côté, haut, bas ; en l'air : neutre, avant, arrière, haut, bas).
//
// Frames à 60 images/s. Une zone de frappe = [x vers l'avant, y depuis les pieds, rayon],
// en unités d'un personnage d'échelle 1, mises ensuite à l'échelle du combattant.
// ang : angle d'éjection en degrés (0 = droit devant, 90 = vers le haut, 180 = derrière, 270 = vers le bas)
// bkb : recul de base, kbg : croissance du recul avec les dégâts (formule dans sim.js)

const H = (f0, f1, boxes, dmg, ang, bkb, kbg) => ({ f0, f1, boxes, dmg, ang, bkb, kbg });

const JABS = {
  jab1: { anim: 'jab', total: 16, hits: [H(3, 4, [[0.72, 0.98, 0.33]], 2.5, 72, 12, 22)], next: 'jab2', link: 6 },
  jab2: { anim: 'jab2', total: 16, hits: [H(3, 4, [[0.74, 0.98, 0.33]], 2.5, 72, 12, 22)], next: 'jab3', link: 6 },
  jab3: { anim: 'jab3', total: 26, hits: [H(5, 7, [[0.86, 0.72, 0.4]], 4.5, 40, 38, 60)] },
};

// Coup au sol vers le côté (chargeable en gardant le bouton)
const SIDE = {
  punch: { total: 40, charge: 7, hits: [H(13, 16, [[0.95, 0.95, 0.42], [0.55, 0.95, 0.3]], 14, 38, 30, 98)] },
  kick: { total: 38, charge: 6, hits: [H(12, 15, [[1.0, 0.72, 0.42], [0.6, 0.75, 0.3]], 13, 36, 30, 100)] },
  dblkick: { total: 38, charge: 6, hits: [H(12, 14, [[1.02, 0.55, 0.46], [0.6, 0.6, 0.32]], 13, 32, 32, 100)] },
  slam: { total: 46, charge: 8, hits: [H(17, 20, [[1.0, 0.65, 0.5], [0.62, 1.1, 0.42]], 17, 35, 32, 100)] },
  claw: { total: 40, charge: 7, hits: [H(13, 16, [[1.06, 1.0, 0.46], [0.6, 1.0, 0.34]], 15, 36, 30, 99)] },
  tongue: { total: 42, charge: 7, hits: [H(13, 16, [[2.25, 0.95, 0.33], [1.65, 0.95, 0.27], [1.05, 0.95, 0.25]], 12, 36, 30, 100)] },
  trunk: { total: 46, charge: 8, hits: [H(16, 19, [[1.45, 0.95, 0.46], [0.95, 1.0, 0.38]], 16, 36, 32, 100)] },
  headbutt: { total: 42, charge: 7, lunge: [9, 17, 9], hits: [H(11, 17, [[0.72, 1.05, 0.5]], 14, 38, 32, 98)] },
  scratch: {
    total: 38, charge: 6, multi: true,
    hits: [
      H(9, 10, [[0.85, 1.0, 0.42]], 3, 70, 26, 4),
      H(13, 14, [[0.85, 1.0, 0.42]], 3, 70, 26, 4),
      H(17, 19, [[0.95, 1.0, 0.46]], 8, 38, 34, 104),
    ],
  },
};

// Coup au sol vers le haut
const UP = {
  uppercut: { total: 40, charge: 6, hits: [H(10, 14, [[0.3, 1.75, 0.46], [0.5, 1.35, 0.36]], 13, 88, 34, 96)] },
  flipkick: { total: 38, charge: 5, hits: [H(9, 13, [[0.25, 1.8, 0.48], [-0.3, 1.45, 0.38]], 12, 86, 34, 98)] },
  trunkup: { total: 44, charge: 7, hits: [H(13, 17, [[0.4, 2.0, 0.5], [0.6, 1.5, 0.42]], 15, 85, 35, 95)] },
  headup: { total: 40, charge: 6, hits: [H(11, 15, [[0.15, 1.85, 0.5], [0.1, 1.45, 0.4]], 14, 90, 35, 95)] },
};

// Coup au sol vers le bas (touche des deux côtés)
const DOWN = {
  sweep: {
    total: 36, charge: 6,
    hits: [H(10, 12, [[0.85, 0.25, 0.42]], 11, 30, 28, 92), H(14, 16, [[-0.85, 0.25, 0.42]], 10, 150, 28, 92)],
  },
  splits: {
    total: 38, charge: 6,
    hits: [H(10, 13, [[0.85, 0.3, 0.43]], 11, 30, 28, 92), H(10, 13, [[-0.85, 0.3, 0.43]], 11, 150, 28, 92)],
  },
  pound: {
    total: 42, charge: 7,
    hits: [H(12, 15, [[0.9, 0.3, 0.5]], 14, 35, 30, 95), H(12, 15, [[-0.9, 0.3, 0.5]], 14, 145, 30, 95)],
  },
};

// Coups en l'air
const NAIR = {
  spin: {
    total: 30, landLag: 8,
    hits: [H(4, 7, [[0.3, 0.8, 0.62]], 9, 45, 18, 85), H(8, 14, [[0.3, 0.8, 0.58]], 5, 45, 12, 70)],
  },
};
const FAIR = {
  kick: { total: 32, landLag: 11, hits: [H(7, 10, [[0.85, 0.72, 0.42], [0.5, 0.8, 0.3]], 11, 40, 22, 94)] },
  slam: { total: 38, landLag: 14, hits: [H(11, 14, [[0.85, 0.85, 0.52]], 14, 35, 24, 95)] },
  tongue: { total: 36, landLag: 12, hits: [H(10, 13, [[1.95, 0.85, 0.3], [1.35, 0.85, 0.27]], 10, 40, 22, 92)] },
  trunk: { total: 38, landLag: 13, hits: [H(10, 13, [[1.3, 0.9, 0.46], [0.85, 0.95, 0.36]], 13, 38, 24, 94)] },
  headbutt: { total: 34, landLag: 12, hits: [H(8, 11, [[0.75, 1.0, 0.5]], 12, 40, 22, 94)] },
  claw: { total: 32, landLag: 11, hits: [H(8, 11, [[0.95, 1.0, 0.45], [0.55, 1.0, 0.32]], 12, 40, 22, 94)] },
  scratch: {
    total: 32, landLag: 10, multi: true,
    hits: [H(6, 7, [[0.85, 0.95, 0.42]], 3, 65, 24, 4), H(10, 12, [[0.9, 0.95, 0.45]], 8, 40, 26, 96)],
  },
};
const BAIR = {
  backkick: { total: 30, landLag: 10, hits: [H(6, 9, [[-0.86, 0.8, 0.45], [-0.5, 0.8, 0.32]], 12, 140, 22, 98)] },
  tail: { total: 30, landLag: 10, hits: [H(6, 10, [[-0.92, 0.62, 0.5], [-0.5, 0.7, 0.34]], 11, 145, 22, 96)] },
};
// L'uppercut aérien donne aussi un élan vers le haut, une fois par saut : c'est le coup pour revenir.
const UAIR = {
  uppercut: { total: 34, landLag: 10, rise: 3, hits: [H(4, 10, [[0.25, 1.7, 0.5], [0.2, 1.2, 0.4]], 10, 85, 32, 80)] },
  trunkup: { total: 36, landLag: 11, rise: 3, hits: [H(5, 11, [[0.35, 1.9, 0.52], [0.3, 1.3, 0.42]], 12, 85, 32, 80)] },
  headup: { total: 34, landLag: 10, rise: 3, hits: [H(4, 10, [[0.15, 1.8, 0.52], [0.1, 1.3, 0.42]], 11, 88, 32, 80)] },
};
// Le coup vers le bas en l'air envoie vers le bas : redoutable sous le bord.
const DAIR = {
  stomp: { total: 40, landLag: 16, hits: [H(11, 14, [[0.1, -0.05, 0.46], [0.1, 0.3, 0.36]], 12, 270, 22, 72)] },
};
const LEDGE_ATK = { anim: 'ledgeatk', total: 32, hits: [H(9, 12, [[0.88, 0.5, 0.46]], 6, 30, 55, 25)] };

// Coups avec une arme en main (voir items.js) : Frappe au sol neutre (jab) ou de côté (side, chargeable),
// et en l'air neutre ou vers l'avant (fair). Les autres directions gardent les coups de l'animal ;
// en l'air, Haut + Frappe reste toujours le coup pour revenir.
// homerun : chargé à fond, le coup de batte part encore plus loin ; dizzy : images d'étourdissement (poêle)
const WEAPON = {
  bat: {
    jab: { anim: 'wswing', total: 26, hits: [H(7, 10, [[1.25, 0.95, 0.38], [0.7, 0.95, 0.3]], 7, 40, 24, 70)] },
    side: { anim: 'wbat', total: 50, charge: 9, homerun: true, hits: [H(15, 18, [[1.45, 0.9, 0.45], [0.85, 0.95, 0.35]], 15, 38, 30, 100)] },
    fair: { anim: 'wair', total: 34, landLag: 12, hits: [H(9, 12, [[1.3, 0.8, 0.42], [0.75, 0.85, 0.32]], 10, 40, 24, 88)] },
  },
  pan: {
    jab: { anim: 'wswing', total: 26, dizzy: 50, hits: [H(7, 10, [[1.0, 1.0, 0.42]], 6, 75, 30, 40)] },
    side: { anim: 'wsmash', total: 46, charge: 8, dizzy: 80, hits: [H(14, 17, [[1.05, 1.15, 0.5], [0.65, 1.0, 0.36]], 13, 45, 32, 90)] },
    fair: { anim: 'wair', total: 34, landLag: 12, dizzy: 50, hits: [H(8, 11, [[1.0, 0.85, 0.46]], 9, 45, 24, 80)] },
  },
  baguette: {
    jab: { anim: 'wthrust', total: 16, next: 'baguette_jab', link: 9, hits: [H(4, 6, [[1.55, 0.95, 0.28], [1.0, 0.95, 0.24]], 3, 45, 16, 30)] },
    side: { anim: 'wthrust', total: 34, charge: 6, lunge: [6, 12, 7], hits: [H(8, 12, [[1.7, 0.95, 0.3], [1.1, 0.95, 0.26]], 8, 38, 26, 80)] },
    fair: { anim: 'wair', total: 26, landLag: 9, hits: [H(5, 8, [[1.6, 0.85, 0.28], [1.0, 0.85, 0.24]], 5, 40, 20, 70)] },
  },
  fish: {
    // Une rafale de petites gifles, puis la grande qui envoie
    jab: {
      anim: 'wflurry', total: 34, multi: true,
      hits: [
        H(3, 3, [[0.95, 0.95, 0.42]], 1.5, 80, 14, 0),
        H(7, 7, [[0.95, 0.95, 0.42]], 1.5, 80, 14, 0),
        H(11, 11, [[0.95, 0.95, 0.42]], 1.5, 80, 14, 0),
        H(15, 15, [[0.95, 0.95, 0.42]], 1.5, 80, 14, 0),
        H(20, 22, [[1.05, 0.95, 0.44]], 6, 40, 36, 85),
      ],
    },
    side: { anim: 'wsmash', total: 40, charge: 7, hits: [H(12, 15, [[1.1, 0.95, 0.46], [0.65, 0.95, 0.34]], 13, 40, 30, 96)] },
    fair: { anim: 'wair', total: 32, landLag: 11, hits: [H(7, 10, [[1.0, 0.85, 0.44]], 9, 40, 22, 86)] },
  },
  umbrella: {
    jab: { anim: 'wthrust', total: 22, hits: [H(6, 9, [[1.2, 0.95, 0.36], [0.7, 0.95, 0.3]], 5, 45, 22, 50)] },
    side: { anim: 'wsmash', total: 42, charge: 7, hits: [H(12, 15, [[1.2, 1.0, 0.46], [0.7, 1.0, 0.36]], 12, 40, 30, 96)] },
    fair: { anim: 'wair', total: 30, landLag: 10, hits: [H(7, 10, [[1.15, 0.85, 0.4]], 8, 40, 22, 86)] },
  },
};

function pick(table, key, fallback) {
  return { ...(table[key] || table[fallback]), anim: table[key] ? key : fallback };
}

const round1 = (v) => Math.round(v * 10) / 10;

// Met un coup à l'échelle du combattant (taille, portée, puissance, vivacité)
function scale(m, c, air) {
  const sp = c.speed;
  const kx = c.s * c.reach;
  const out = { ...m, air: !!air };
  out.total = Math.max(8, Math.round(m.total * sp));
  out.hits = m.hits.map((h) => {
    const f0 = Math.max(1, Math.round(h.f0 * sp));
    return {
      ...h,
      f0,
      f1: f0 + (h.f1 - h.f0),
      dmg: round1(h.dmg * c.power),
      boxes: h.boxes.map(([x, y, r]) => [x * kx, y * c.s, r * kx]),
    };
  });
  if (m.charge) out.charge = { at: Math.max(2, Math.round(m.charge * sp)), max: 60 };
  if (m.link) out.link = Math.round(m.link * sp);
  if (m.landLag) out.landLag = Math.round(m.landLag * sp);
  if (m.lunge) out.lunge = [Math.round(m.lunge[0] * sp), Math.round(m.lunge[1] * sp), m.lunge[2]];
  out.first = Math.min(...out.hits.map((h) => h.f0));
  out.last = Math.max(...out.hits.map((h) => h.f1));
  return out;
}

export function buildMoves(c) {
  const st = c.style;
  const jabAnim = st.jab || null;
  const moves = {
    jab1: { ...JABS.jab1, anim: jabAnim || 'jab' },
    jab2: { ...JABS.jab2, anim: jabAnim || 'jab2' },
    jab3: { ...JABS.jab3 },
    side: pick(SIDE, st.side, 'punch'),
    up: pick(UP, st.up, 'uppercut'),
    down: pick(DOWN, st.down, 'sweep'),
    nair: pick(NAIR, st.nair, 'spin'),
    fair: pick(FAIR, st.fair, 'kick'),
    bair: pick(BAIR, st.bair, 'backkick'),
    uair: pick(UAIR, st.uair, 'uppercut'),
    dair: pick(DAIR, st.dair, 'stomp'),
    ledgeatk: { ...LEDGE_ATK },
  };
  const airKeys = new Set(['nair', 'fair', 'bair', 'uair', 'dair']);
  const out = {};
  for (const [k, m] of Object.entries(moves)) out[k] = { ...scale(m, c, airKeys.has(k)), key: k };
  // Coups avec arme : « bat_jab », « pan_side », « fish_fair »…
  for (const [kind, set] of Object.entries(WEAPON)) {
    for (const [k, m] of Object.entries(set)) {
      const key = `${kind}_${k}`;
      out[key] = { ...scale(m, c, k === 'fair'), key, weapon: kind };
    }
  }
  // Le lapin enfonce plus fort avec son coup de talon
  if (c.id === 'lapin') {
    const d = out.dair.hits[0];
    d.dmg = round1(d.dmg * 1.15);
    d.bkb = 28;
    d.kbg = 80;
  }
  return out;
}

// Portée utile d'un coup vers l'avant, pour l'ordi
export function moveReach(m) {
  let r = 0;
  for (const h of m.hits) for (const [x, , rad] of h.boxes) r = Math.max(r, Math.abs(x) + rad);
  return r;
}
