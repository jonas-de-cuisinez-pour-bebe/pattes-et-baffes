// Ordi adversaire : il « appuie » sur les mêmes touches qu'un joueur.
// Trois niveaux : 1 facile, 2 normal, 3 difficile.
// Sur l'arène (une seule plateforme), il se bat et revient sur le bord. Sur un niveau à plaques,
// il va de surface en surface par un chemin calculé selon les sauts de son animal, et quand il tombe,
// il vise la surface la plus facile à rattraper.
// Objets : il va chercher ceux qui sont plus près que l'adversaire, lance ceux qui se lancent quand
// l'adversaire est dans l'axe, frappe avec les armes, rattrape parfois au vol et évite les pièges posés.

import { ITEMS, GROUND_LIFE, bombDanger } from './items.js';
import { lavaAt, inJet, inThorns, craterLava, mushAt } from './stages.js';
import { satBox } from './geom.js';
import { moveReach } from './moves.js';
import { BLOW } from './ronde.js';
import { LEAP, BUBBLES } from './plage.js';

// guard : chance d'arrêter ou d'esquiver un coup qu'on voit venir ; see : images avant de le voir
// items : envie d'aller chercher un objet ; catch : chance de rattraper au vol ; avoid : chance d'éviter un piège
const LEVELS = {
  1: { react: 18, aggr: 0.35, edge: 0.0, jumpy: 0.12, di: 0.3, holdMax: 0, items: 0.3, catch: 0, avoid: 0.2, guard: 0.08, see: 13 },
  2: { react: 9, aggr: 0.65, edge: 0.5, jumpy: 0.1, di: 0.7, holdMax: 10, items: 0.7, catch: 0.15, avoid: 0.7, guard: 0.3, see: 8 },
  3: { react: 4, aggr: 0.92, edge: 0.9, jumpy: 0.08, di: 1.0, holdMax: 24, items: 1, catch: 0.45, avoid: 1, guard: 0.55, see: 5 },
};

const EMPTY = { l: 0, r: 0, u: 0, d: 0, a: 0, j: 0, t: 0, b: 0 };
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export function createAI(level = 2) {
  return {
    level,
    p: LEVELS[level] || LEVELS[2],
    cd: 0,
    plan: { move: 0, atk: null, jump: false, dir: 0 },
    prev: { ...EMPTY },
    holdA: 0,
    holdDirs: null,
    ledgeWait: -1,
    respawnWait: -1,
    diHit: -1,
    diOn: false,
    // Niveaux à plaques
    nav: -1, // surface visée pendant un saut (−1 : aucune)
    holdJ: 0, // images pendant lesquelles on garde Saut (saut complet)
    navDir: 0, // direction tenue pendant l'élan
    navCheck: 0,
    hop: -1, // prochaine surface du chemin
    hopCd: 0,
    graph: null,
    oppLand: -1,
    oppLandF: -1,
    lastGnd: -1,
    goal: -1,
    near: false,
    ride: null, // champignon qu'il va prendre comme ascenseur
    aie: [], // blessures récentes (images) : clôture, ronces, hérisson, Martien
    rate: new Map(), // passages qui viennent de le blesser : il cherche un autre chemin pendant un moment
    essai: null, // dernier passage tenté
    still: 0, // depuis combien d'images l'adversaire ne bouge pas
    oppX: 1e9,
    oppY: 0,
    waitT: 0, // patience : images pendant lesquelles on attend l'adversaire au lieu d'aller vers lui
    // Objets
    holdFull: 0, // coup de circuit en cours de charge
    itemGoal: 0, // numéro de l'objet qu'on va chercher (0 : aucun)
    itemLook: 0,
    itemT: 0,
    itemNav: false,
    throwCd: 0,
    rolls: new Map(), // tirages faits une fois par objet (aller le chercher, l'attraper, éviter le piège)
  };
}

export function aiInput(ai, me, sim) {
  return sim.ronde ? sim.ronde.around(me, () => input(ai, me, sim)) : input(ai, me, sim);
}

function input(ai, me, sim) {
  const out = { ...EMPTY };
  if (sim.plage && ai.monde !== sim.stage.cle) newWorld(ai, me, sim);
  // Dans une bulle qui l'éloigne de l'adversaire, il la fait éclater
  if (me.state === 'bulle' && me.bulle.t > 14 && sim.piscine.eloigne(me, foe(ai, me, sim, true)) && !ai.prev.j) {
    ai.prev = { ...EMPTY, j: 1 };
    return { ...EMPTY, j: 1, pl: 0, pr: 0, pu: 0, pd: 0, pa: 0, pj: 1, pt: 0, pb: 0 };
  }
  if (me.state === 'bulle' || me.state === 'porte') ai.prev = { ...EMPTY };
  if (me.state === 'croc' || me.state === 'bulle' || me.state === 'porte') return { ...EMPTY, pl: 0, pr: 0, pu: 0, pd: 0, pa: 0, pj: 0, pt: 0, pb: 0 };
  if (sim.noel || sim.mars || sim.plage || sim.nuit) {
    // Le cadeau visé vient d'exploser, ou la fusée est partie : on change de plan
    const S = sim.stage.surf;
    if (ai.hop >= 0 && S[ai.hop].off) ai.hop = -1;
    if (ai.nav >= 0 && S[ai.nav].off) ai.nav = -1;
  }
  learn(ai, me, sim);
  think(ai, me, sim, out);
  if (sim.items.length) itemsAfter(ai, me, sim, out);
  if (sim.space) spaceAfter(ai, me, sim, out);
  if (sim.ronde) roundAfter(ai, me, sim, out);
  if (sim.noel) noelAfter(ai, me, sim, out);
  if (sim.mars) marsAfter(ai, me, sim, out);
  if (sim.jungle) jungleAfter(ai, me, sim, out);
  if (sim.plage) plageAfter(ai, me, sim, out);
  if (sim.circuit) circuitAfter(ai, me, sim, out);
  if (sim.montagne) montagneAfter(ai, me, sim, out);
  else if (sim.stage.mushrooms) mushAfter(ai, me, sim, out);
  if (sim.piscine) piscineAfter(ai, me, sim, out);
  if (sim.nuit) nuitAfter(ai, me, sim, out);
  guardAfter(ai, me, sim, out);
  const p = ai.prev;
  const res = {
    ...out,
    pl: +(out.l && !p.l), pr: +(out.r && !p.r), pu: +(out.u && !p.u),
    pd: +(out.d && !p.d), pa: +(out.a && !p.a), pj: +(out.j && !p.j), pt: +(out.t && !p.t), pb: +(out.b && !p.b),
  };
  ai.prev = out;
  return res;
}

// Il retient ce qui l'a blessé : un passage qui finit dans la clôture ou les ronces devient plus coûteux pendant
// vingt secondes, et à chaque nouvel échec davantage. Sans cela, il refaisait le même saut raté sans fin.
function learn(ai, me, sim) {
  for (const e of sim.events) {
    if (e.f !== me.idx || (e.type !== 'zap' && e.type !== 'prick')) continue;
    ai.aie.push(sim.frame);
    const E = ai.essai;
    if (E && sim.frame - E.f < 120) {
      const r = ai.rate.get(E.k);
      ai.rate.set(E.k, { n: (r && sim.frame < r.fin ? r.n : 0) + 1, fin: sim.frame + 1200 });
      ai.essai = null;
      ai.hopCd = 0;
    }
    ai.leapF = -999;
  }
  while (ai.aie.length && sim.frame - ai.aie[0] > 900) ai.aie.shift();
}

// Bouclier : face à un coup qui arrive et qu'il a le temps de voir, l'ordi se protège, ou roule de côté.
// Il décide une seule fois par coup.
const GUARD = new Set(['idle', 'run', 'crouch', 'shield']);
function guardAfter(ai, me, sim, out) {
  if (!me.grounded || !GUARD.has(me.state) || me.stuckT > 0 || me.shield < 14) return;
  for (const f of sim.fighters) {
    if (f === me || f.team === me.team || f.state !== 'attack' || !f.move || f.mf > f.move.last) continue;
    const charging = f.chargeF > 0 && f.mf === f.move.charge?.at;
    if (f.mf + f.chargeF < ai.p.see || charging) continue; // pas encore vu, ou il charge encore
    const dx = sim.nx(f.x, me.x) - me.x;
    const loin = (f.reachOf ??= new Map());
    if (!loin.has(f.move)) loin.set(f.move, moveReach(f.move));
    if (Math.abs(dx) > loin.get(f.move) + me.w / 2 + 0.35 || Math.abs(f.y - me.y) > 2.2) continue;
    const key = `${f.idx}:${f.atkN}`;
    if (ai.garde?.key !== key) {
      const r = sim.rng();
      ai.garde = { key, on: r < ai.p.guard, roule: r < ai.p.guard * 0.3 };
    }
    if (!ai.garde.on) continue;
    Object.assign(out, EMPTY, { b: 1 });
    if (ai.garde.roule && me.dodgeCd <= 0) {
      const v = dx > 0 ? -1 : 1;
      const Z = me.ground;
      const place = v > 0 ? Z.R - me.x : me.x - Z.L;
      out[(place > 3 ? v : -v) > 0 ? 'r' : 'l'] = 1;
    }
    ai.holdA = 0;
    ai.holdJ = 0;
    return;
  }
}

// L'adversaire visé. À deux, c'est l'autre. À trois ou quatre : le plus proche qu'on puisse toucher, plutôt celui qui
// vient de nous frapper, et pas celui sur qui tout le monde est déjà. On n'en change qu'une ou deux fois par seconde.
function foe(ai, me, sim, alive) {
  const F = sim.fighters;
  if (F.length === 2) return F.find((f) => f !== me && (alive ? f.alive : f.stocks > 0));
  const cur = F[ai.foe];
  const ok = (f) => f && f.team !== me.team && f.stocks > 0 && f.alive && f.state !== 'respawn';
  if (ok(cur) && sim.frame < ai.foeF) return cur;
  let best = null;
  let bs = Infinity;
  for (const f of F) {
    if (f.team === me.team || f.stocks <= 0) continue;
    let s = Math.hypot(sim.nx(f.x, me.x) - me.x, (f.y - me.y) * 1.4);
    if (!ok(f)) s += 60;
    else if (f.intang > 0) s += 5;
    if (f === cur) s -= 1.5;
    if (me.lastHit === f.idx && sim.frame - me.lastHitF < 240) s -= 3;
    for (const o of F) if (o !== me && o !== f && o.stocks > 0 && o.vise === f.idx) s += 3.5;
    if (s < bs) [best, bs] = [f, s];
  }
  ai.foe = best ? best.idx : -1;
  ai.foeF = sim.frame + 40 + ((me.idx * 13 + sim.frame) % 30);
  me.vise = ai.foe;
  return alive && best && !best.alive ? undefined : best || undefined;
}

function think(ai, me, sim, out) {
  const rng = sim.rng;
  const P = ai.p;
  const st = me.state;
  if (st === 'dead' || st === 'out' || st === 'climb') {
    ai.nav = -1;
    ai.holdJ = 0;
    return;
  }
  const opp = foe(ai, me, sim, false);
  const S = sim.stage;

  if (st === 'respawn') {
    if (ai.respawnWait < 0) ai.respawnWait = 35 + Math.floor(rng() * 50);
    if (me.t >= ai.respawnWait) {
      out.d = 1;
      ai.respawnWait = -1;
    }
    return;
  }

  // Sous un coup : on tient vers le centre du niveau et le haut pour survivre plus longtemps
  if (me.hitlag > 0 || st === 'hitstun') {
    ai.nav = -1;
    ai.holdJ = 0;
    if (ai.diHit !== me.lastHitF) {
      ai.diHit = me.lastHitF;
      ai.diOn = rng() < P.di;
    }
    if (ai.diOn && sim.ronde) {
      // Planète ronde : s'aplatir vers le sol, on sort moins vite de côté que droit vers le ciel
      out[(me.pend ? Math.cos((me.pend.ang * Math.PI) / 180) : me.kx) >= 0 ? 'r' : 'l'] = 1;
      out.d = 1;
    } else if (ai.diOn) {
      if (me.x > S.cam.cx) out.l = 1;
      else out.r = 1;
      out.u = 1;
    }
    return;
  }

  if (st === 'ledge') {
    ai.holdJ = 0;
    if (ai.ledgeWait < 0) ai.ledgeWait = 10 + Math.floor(rng() * (ai.level === 3 ? 20 : 40));
    if (me.t >= ai.ledgeWait) {
      ai.ledgeWait = -1;
      const r = rng();
      if (r < 0.45) out[me.ledgeSide > 0 ? 'l' : 'r'] = 1;
      else if (r < 0.8) {
        out.j = 1;
        // Après le saut depuis le bord, on vise le dessus de ce bord
        if (S.surf.length > 1) {
          ai.nav = me.ledge.surf;
          ai.navCheck = 10;
        }
      } else out.a = 1;
    }
    return;
  }

  if (st === 'ladder') return ladderThink(ai, me, opp, sim, out);
  ai.ech = null;
  if (st === 'vine') return vineThink(ai, me, opp, sim, out);

  // Objets en jeu : les rattraper, les ramasser, les lancer
  if (sim.items.length && itemThink(ai, me, opp, sim, out)) return;

  if (S.surf.length > 1) return thinkMulti(ai, me, opp, sim, out);

  // Arène : une seule plateforme
  const Z = S.surf[0];
  const offstage = !sim.ronde && !me.grounded && (me.x < Z.L || me.x > Z.R || me.y < Z.y - 0.05);
  if (offstage) return recover(ai, me, out, Z);

  // Coup chargé en cours
  if (ai.holdA > 0) {
    ai.holdA--;
    Object.assign(out, ai.holdDirs, { a: 1 });
    return;
  }

  if (--ai.cd <= 0) {
    ai.cd = P.react + Math.floor(rng() * P.react);
    const oppOff = opp && !sim.ronde && (opp.x < Z.L - 0.05 || opp.x > Z.R + 0.05 || opp.y < Z.y - 0.4 || opp.state === 'ledge');
    decide(ai, me, opp, rng, Z, oppOff);
  }
  apply(ai, me, out, rng, Z, false);
}

// Retour vers l'arène depuis le vide
function recover(ai, me, out, Z) {
  const side = me.x > (Z.L + Z.R) / 2 ? 1 : -1;
  const ex = side > 0 ? Z.R : Z.L;
  const outDist = (me.x - ex) * side; // > 0 : à l'extérieur de la plateforme
  // Sous la plateforme : il faut d'abord s'écarter, sinon on se cogne dessous
  if (outDist < 0.35 && me.y < Z.y - 0.7) out[side > 0 ? 'r' : 'l'] = 1;
  else out[side > 0 ? 'l' : 'r'] = 1;
  if (me.state !== 'air') return;
  const vyT = me.vy + me.ky;
  const needUp = me.y < Z.y + (outDist > 3 ? 1.5 : 0.3);
  if (vyT < 0.5 && needUp && me.djDelay === 0) {
    if (me.jumpsLeft > 0) out.j = ai.prev.j ? 0 : 1;
    else if (!me.boostUsed && me.y < Z.y - 0.3 && outDist > 0.2) {
      out.u = 1;
      out.a = ai.prev.a ? 0 : 1;
    }
  }
  // Parapluie en main : on plane jusqu'au bord
  if (me.item && me.item.kind === 'umbrella' && vyT <= 0 && !out.a && !out.j) out.u = 1;
}

// ---------------------------------------------------------------- Combat sur une surface

function decide(ai, me, opp, rng, Z, oppOff) {
  const P = ai.p;
  const plan = ai.plan;
  plan.move = 0;
  plan.atk = null;
  plan.jump = false;
  plan.dir = 0;
  plan.full = false;
  if (!opp || !opp.alive) return;
  const dx = opp.x - me.x;
  const adx = Math.abs(dx);
  const dy = opp.y - me.y;
  const reach = me.reach;

  // Adversaire invincible (il revient) : on se place sans attaquer
  if (opp.state === 'respawn' || (opp.intang > 0 && opp.state !== 'ledge')) {
    const tx = Math.max(Z.L + 1.2, Math.min(Z.R - 1.2, opp.x - Math.sign(dx || 1) * 2));
    if (Math.abs(tx - me.x) > 0.8) plan.move = Math.sign(tx - me.x);
    return;
  }

  // Adversaire hors de la plateforme : on garde le bord
  if (oppOff) {
    const side = opp.x > (Z.L + Z.R) / 2 ? 1 : -1;
    const tx = side > 0 ? Z.R - 0.6 : Z.L + 0.6;
    if (Math.abs(tx - me.x) > 0.25) plan.move = Math.sign(tx - me.x);
    const oy = opp.y - Z.y;
    if (me.grounded && rng() < P.edge && Math.abs(opp.x - me.x) < reach + 0.5 && oy > -1.4 && oy < 1.8) {
      plan.atk = oy > 1.2 ? 'up' : opp.state === 'ledge' ? 'down' : 'side';
      plan.dir = side;
    }
    return;
  }

  // Trop loin : on approche (en sautant parfois)
  if (adx > reach * 0.9 || Math.abs(dy) > 2.2) {
    plan.move = Math.sign(dx);
    if (me.grounded && dy > 1.6 && rng() < 0.6) plan.jump = true;
    else if (me.grounded && rng() < P.jumpy) plan.jump = true;
    if (!me.grounded && adx < reach + 0.4 && Math.abs(dy) < 1.4 && rng() < P.aggr) {
      plan.atk = Math.sign(dx) === me.facing ? 'fair' : 'bair';
    }
    return;
  }

  // À portée : on frappe, ou on recule un peu
  if (rng() < P.aggr) {
    plan.dir = Math.sign(dx) || me.facing;
    if (dy > 1.3) plan.atk = me.grounded ? 'up' : 'uair';
    else if (dy < -1.2 && !me.grounded) plan.atk = 'dair';
    else if (!me.grounded) plan.atk = adx < 0.6 ? 'nair' : Math.sign(dx) === me.facing ? 'fair' : 'bair';
    else {
      // On ne choisit que des coups qui atteignent l'adversaire
      const r = rng();
      const jabOk = adx < me.reachJab + 0.2;
      const downOk = adx < me.reachDown + 0.2;
      if (opp.pct > 90 && r < 0.65) plan.atk = 'side';
      else if (jabOk && r < 0.35) plan.atk = 'jab';
      else if (r < 0.65 || !downOk) plan.atk = 'side';
      else if (r < 0.85 || !jabOk) plan.atk = 'down';
      else plan.atk = 'up';
    }
  } else {
    const r = rng();
    if (r < 0.3) plan.move = -Math.sign(dx);
    else if (r < 0.45 && me.grounded) plan.jump = true;
  }
  // Batte en main contre un adversaire bien entamé : on tente le coup de circuit, chargé à fond
  if (plan.atk === 'side' && me.item && me.item.kind === 'bat' && opp.pct >= 50 && P.holdMax > 0) plan.full = rng() < 0.6;
}

// multi : niveau à plaques, où les surfaces sont petites (on freine selon la vitesse)
function apply(ai, me, out, rng, Z, multi) {
  const P = ai.p;
  const plan = ai.plan;
  let mv = plan.move;
  const c = (Z.L + Z.R) / 2;
  const half = (Z.R - Z.L) / 2;
  if (!multi) {
    // Ne jamais sortir de la plateforme en marchant
    if (mv && me.grounded && (me.x + mv * 0.9 > Z.R - 0.3 || me.x + mv * 0.9 < Z.L + 0.3)) mv = 0;
    // En l'air près du bord : revenir vers le centre
    if (!me.grounded && Math.abs(me.x - c) > half - 1.2 && Math.sign(mv) === Math.sign(me.x - c)) mv = -Math.sign(me.x - c);
  } else {
    if (mv && me.grounded) {
      // Où s'arrêterait-on en lâchant tout de suite ? (freinage au sol : 46 u/s²)
      const stop = me.x + mv * 0.25 + (me.vx * Math.abs(me.vx)) / 92;
      const wallOk = (mv > 0 && Z.wallR) || (mv < 0 && Z.wallL);
      if (!wallOk && (stop > Z.R - 0.35 || stop < Z.L + 0.35)) mv = 0;
    }
    if (!me.grounded) {
      const edge = Math.min(1.2, half * 0.6);
      if (Math.abs(me.x - c) > half - edge && (Math.sign(mv) === Math.sign(me.x - c) || !mv)) mv = -Math.sign(me.x - c);
    }
  }
  if (mv < 0) out.l = 1;
  else if (mv > 0) out.r = 1;
  if (plan.jump && !ai.prev.j) {
    out.j = 1;
    plan.jump = false;
  }
  if (!plan.atk || ai.prev.a) return;
  const busy = me.state === 'attack' || me.state === 'land' || me.state === 'jumpsquat' || me.state === 'knock';
  if (busy) return;
  out.l = 0;
  out.r = 0;
  const d = plan.dir || me.facing;
  switch (plan.atk) {
    case 'side':
      out[d < 0 ? 'l' : 'r'] = 1;
      break;
    case 'up':
    case 'uair':
      out.u = 1;
      break;
    case 'down':
    case 'dair':
      out.d = 1;
      break;
    case 'fair':
      out[me.facing < 0 ? 'l' : 'r'] = 1;
      break;
    case 'bair':
      out[me.facing < 0 ? 'r' : 'l'] = 1;
      break;
    default:
      break;
  }
  out.a = 1;
  if (plan.full && plan.atk === 'side' && me.grounded && me.item && me.item.kind === 'bat') {
    // Coup de circuit : on tient Frappe tant que la batte charge (voir itemThink)
    ai.holdFull = 1;
    plan.full = false;
  } else if (me.grounded && (plan.atk === 'side' || plan.atk === 'up' || plan.atk === 'down') && P.holdMax > 0 && rng() < 0.35) {
    ai.holdA = Math.floor(rng() * P.holdMax);
    ai.holdDirs = { l: out.l, r: out.r, u: out.u, d: out.d, j: 0 };
  }
  plan.atk = null;
}

// ---------------------------------------------------------------- Niveaux à plaques

const DT = 1 / 60;
const AIR_ACCEL = 40; // mêmes valeurs que le moteur
const AIR_FRICTION = 6;
const KB_DECEL = 18.4;
const approach = (v, t, d) => (v < t ? Math.min(v + d, t) : Math.max(v - d, t));

// Comment passer de la surface A à la surface B : sauter depuis le bord, sauter à travers une plaque
// au-dessus, se laisser tomber à travers une plaque, ou marcher jusqu'au bord d'un bloc
function hopMode(A, B, x, S) {
  const L = S && ladderTo(S, A, B);
  if (L) return { mode: 'ladder', tx: clamp(L.x, A.L + 0.12, A.R - 0.12), dir: 0 };
  const dy = B.y - A.y;
  if (S && S.mars && B.L < S.mars.martian.x && B.R > S.mars.martian.x && (A.i === 0 || B.i === 0) && !A.off) {
    // Mars : la plaque est au-dessus du Martien, on y monte et on en descend par le côté
    const P = A.i === 0 ? B : A;
    const side = (x ?? (P.L + P.R) / 2 - 1) < (P.L + P.R) / 2 ? -1 : 1;
    if (A.i === 0) return { mode: 'jump', tx: side < 0 ? P.L - 1.3 : P.R + 1.3, dir: -side };
    return { mode: 'walk', tx: side < 0 ? A.L - 0.6 : A.R + 0.6, dir: side };
  }
  const ovL = Math.max(A.L, B.L);
  const ovR = Math.min(A.R, B.R);
  if (ovR - ovL > 0.6 && ((dy > 0.3 && B.soft) || (dy < -0.3 && A.soft && !A.fixe))) {
    const tx = ovR - ovL > 1 ? clamp(x ?? (ovL + ovR) / 2, ovL + 0.45, ovR - 0.45) : (ovL + ovR) / 2;
    return { mode: dy > 0 ? 'up' : 'drop', tx, dir: 0 };
  }
  if (ovR - ovL > 0.6 && dy < -0.3) {
    const right = B.R > A.R + 0.6 && !A.wallR;
    const left = B.L < A.L - 0.6 && !A.wallL;
    if (!right && !left) return null;
    return { mode: 'walk', tx: right ? A.R + 0.6 : A.L - 0.6, dir: right ? 1 : -1 };
  }
  const right = (B.L + B.R) / 2 > (A.L + A.R) / 2;
  if ((right && A.wallR) || (!right && A.wallL)) return null;
  // Au bord de la clôture ou des ronces, on saute de plus loin : il faut déjà être haut en passant le bord
  const H = S && (S.thorns || (S.jungle && S.jungle.fence));
  const bord = right ? A.R : A.L;
  const m = H && A.y < H.top && Math.abs(bord - (right ? H.L : H.R)) < 0.2 ? 1.15 : 0.45;
  return { mode: 'jump', tx: right ? A.R - m : A.L + m, dir: right ? 1 : -1 };
}

// Un corps « fantôme » qui a les sauts du perso, pour simuler un trajet (k < 1 : un peu moins bon, par prudence)
function ghost(c, x, y, vx, vy, jumpsLeft, k = 1) {
  return {
    c: k === 1 ? c : { ...c, air: c.air * k },
    x, y, vx, vy, kx: 0, ky: 0, jumpsLeft, boostUsed: false, djDelay: 0, state: 'air',
    ecbW: c.w * 0.62, ecbH: c.h * 0.9, h: c.h, w: c.w, g: c.gravity, fall: c.fall,
    djumpV: Math.sqrt(2 * c.gravity * c.djump) * Math.sqrt(k), riseV: Math.sqrt(2 * c.gravity * c.rise) * Math.sqrt(k),
  };
}

// Simule le passage de A à B pour ce perso : nombre d'images, ou −1 si on n'y arrive pas
function hopFrames(S, c, A, B, k) {
  const h = hopMode(A, B, undefined, S);
  if (!h) return -1;
  if (h.mode === 'ladder') return ((B.y - A.y) / 5.8) * 60 + 15;
  const jumpV = Math.sqrt(2 * c.gravity * c.jump) * Math.sqrt(k);
  let g;
  let ignore = -1;
  if (h.mode === 'jump') g = ghost(c, h.tx, A.y + 0.001, h.dir * 1.2, jumpV, c.jumps - 1, k);
  else if (h.mode === 'up') g = ghost(c, h.tx, A.y + 0.001, 0, jumpV, c.jumps - 1, k);
  else if (h.mode === 'drop') {
    g = ghost(c, h.tx, A.y - 0.02, 0, -1.5, c.jumps - 1, k);
    ignore = A.i;
  } else g = ghost(c, h.tx, A.y - 0.001, h.dir * c.run * 0.5, 0, c.jumps - 1, k);
  const r = simulateTo(g, B, S, ignore);
  // Un trajet qui demande l'uppercut de remontée compte double : on préfère un chemin sans
  return r && r.surf === B.i ? r.frames + (r.rose ? 120 : 0) : -1;
}

// Qui peut aller où, et à quel prix : pour chaque surface, les surfaces atteignables (trajet simulé
// avec un perso un peu moins bon que le vrai, pour garder de la marge), coût = durée du trajet
export function buildGraph(S, c) {
  if (S.low) c = { ...c, gravity: c.gravity * S.low.g, fall: c.fall * S.low.fall, jump: c.jump * S.low.jump, djump: c.djump * S.low.jump, rise: c.rise * S.low.jump };
  const adj = S.surf.map(() => []);
  for (const A of S.surf) {
    for (const B of S.surf) {
      if (A === B || A.off || B.off) continue;
      const f = hopFrames(S, c, A, B, 0.9);
      if (f > 0) adj[A.i].push([B.i, 1 + f / 60]);
    }
  }
  // Pont des étoiles : d'un téléporteur à l'autre, c'est tout près
  if (S.nuit) {
    const [a, b] = S.nuit.portes.map((p) => S.surf.find((s) => s.soft && !s.nuage && p.x > s.L && p.x < s.R).i);
    adj[a].push([b, 1.2]);
    adj[b].push([a, 1.2]);
  }
  return adj;
}

function graphFor(ai, me, S) {
  const key = (S.cle || S.id) + ':' + me.c.id;
  if (!ai.graph || ai.graph.key !== key) ai.graph = { key, adj: buildGraph(S, me.c) };
  return ai.graph.adj;
}

// Prochaine surface du chemin le moins risqué de a vers b (−1 si aucun)
export function nextHop(adj, a, b, rate, now) {
  if (a === b || a < 0 || b < 0) return -1;
  const n = adj.length;
  const dist = new Array(n).fill(Infinity);
  const prev = new Array(n).fill(-1);
  const done = new Array(n).fill(false);
  dist[a] = 0;
  for (;;) {
    let u = -1;
    for (let i = 0; i < n; i++) if (!done[i] && dist[i] < Infinity && (u < 0 || dist[i] < dist[u])) u = i;
    if (u < 0 || u === b) break;
    done[u] = true;
    for (const [v, w0] of adj[u]) {
      const r = rate && rate.get(u * 100 + v);
      const w = r && now < r.fin ? w0 + r.n * 4 : w0;
      if (dist[u] + w < dist[v]) {
        dist[v] = dist[u] + w;
        prev[v] = u;
      }
    }
  }
  if (dist[b] === Infinity) return -1;
  let v = b;
  while (prev[v] !== a) v = prev[v];
  return v;
}

// Que faire en l'air pour rejoindre la surface s : direction, double saut, remontée.
// Sert à la fois au vrai pilotage et à la simulation des trajectoires possibles.
function steerPlan(st, s, air) {
  const m = Math.min(0.5, (s.R - s.L) / 2 - 0.05);
  let tx = clamp(st.x, s.L + m, s.R - m);
  // Sous un bloc plein : s'écarter d'abord, sinon on se cogne dessous
  if (!s.soft && st.x > s.L - 0.35 && st.x < s.R + 0.35 && st.y < s.y - 0.7) tx = st.x > (s.L + s.R) / 2 ? s.R + 0.9 : s.L - 0.9;
  const want = clamp((tx - st.x) * 5, -air, air);
  let dir = 0;
  if (want > st.vx + 0.4) dir = 1;
  else if (want < st.vx - 0.4) dir = -1;
  else if (Math.abs(want) >= air - 0.01) dir = Math.sign(want);
  const toward = Math.abs(tx - st.x) > 0.2 ? Math.sign(tx - st.x) : 0;
  const hd = st.x < s.L ? s.L - st.x : st.x > s.R ? st.x - s.R : 0;
  const need = hd > 2 ? 1.2 : hd > 0.3 ? 0.6 : 0.25;
  let jump = false;
  let rise = false;
  // Déjà au-dessus de la surface visée : on va s'y poser, inutile de gaspiller un saut
  const over = hd === 0 && st.y >= s.y - 0.02;
  if (!over && st.vy + st.ky < 0.5 && st.y < s.y + need) {
    if (st.jumpsLeft > 0) jump = true;
    else if (!st.boostUsed && st.y < s.y - 0.2 && hd < 3) rise = true;
  }
  return { dir, toward, jump, rise };
}

// Simule le perso qui vise la surface s : dans combien d'images il se pose (ou s'accroche), ou null s'il tombe.
// L'uppercut de remontée dure tout le coup : pendant ce temps, pas de saut ni de bord à attraper.
function simulateTo(f, s, S, ignore = -1) {
  const c = f.c;
  const st = { x: f.x, y: f.y, vx: f.vx, vy: f.vy, kx: f.kx, ky: f.ky, jumpsLeft: f.jumpsLeft, boostUsed: f.boostUsed };
  const hw = f.ecbW / 2;
  const B = S.blast;
  const now = f.sim ? f.sim.frame : 0;
  const tide = f.sim ? f.sim.tide : null; // (trajets types : comme si la lave était basse)
  const atkLen = Math.max(8, Math.round(34 * (c.speed || 1)));
  let atk = f.state === 'attack' ? 20 : 0; // images d'attaque restantes
  let riseIn = 0;
  let rose = false;
  let lock = f.djDelay > 0 ? 4 : 0;
  for (let i = 1; i <= 240; i++) {
    const p = steerPlan(st, s, c.air);
    let dir = p.dir;
    if (lock > 0) lock--;
    else if (atk === 0 && p.jump) {
      st.jumpsLeft--;
      dir = p.toward;
      st.vy = f.djumpV;
      st.ky = Math.max(0, st.ky);
      st.vx = dir * c.air;
      lock = 2;
    } else if (atk === 0 && p.rise) {
      st.boostUsed = true;
      rose = true;
      riseIn = 4;
      atk = atkLen;
    }
    if (riseIn > 0 && --riseIn === 0) {
      st.vy = f.riseV;
      st.ky = Math.max(0, st.ky);
      st.vx = st.vx * 0.5 + (p.toward || 1) * 1.5;
    }
    if (atk > 0) atk--;
    st.vx = dir ? approach(st.vx, dir * c.air, AIR_ACCEL * DT) : approach(st.vx, 0, AIR_FRICTION * DT);
    st.vy = Math.max(st.vy - f.g * DT, -f.fall);
    const sp = Math.hypot(st.kx, st.ky);
    if (sp > 0) {
      const ns = Math.max(0, sp - KB_DECEL * DT);
      st.kx *= ns / sp;
      st.ky *= ns / sp;
    }
    const y0 = st.y;
    st.x += (st.vx + st.kx) * DT;
    st.y += (st.vy + st.ky) * DT;
    const vyT = st.vy + st.ky;
    for (const b of S.blocks) {
      if (b.wall) {
        // Paroi en pente du volcan : on glisse le long
        const h = satBox(b.axes, st.x - hw, st.y, st.x + hw, st.y + f.ecbH);
        if (h) {
          st.x += h.nx * h.d;
          st.y += h.ny * h.d;
          const vn = st.vx * h.nx + st.vy * h.ny;
          if (vn < 0) {
            st.vx -= vn * h.nx;
            st.vy -= vn * h.ny;
          }
        }
        continue;
      }
      if (st.x + hw <= b.L || st.x - hw >= b.R || st.y >= b.top || st.y + f.ecbH <= b.bottom) continue;
      if (y0 >= b.top - 1e-6 && vyT <= 0.01 && st.x >= b.L && st.x <= b.R) return { frames: i, surf: b.surf, rose };
      if (st.x < (b.L + b.R) / 2) st.x = b.L - hw - 0.001;
      else st.x = b.R + hw + 0.001;
      st.vx = 0;
      st.kx = 0;
    }
    if (vyT <= 0) {
      for (const pl of S.soft) {
        if (pl.i === ignore && i <= 14) continue;
        if (tide && (pl.hot || pl.summit) && craterLava(tide, now + i) > pl.y - 0.6) continue;
        if (y0 >= pl.y && st.y < pl.y && st.x >= pl.L && st.x <= pl.R) return { frames: i, surf: pl.i, rose };
      }
    }
    if (vyT <= 1 && atk === 0) {
      for (const lg of S.ledges) {
        if (st.y > lg.y - 0.15) continue;
        const hy = st.y + f.h * 0.88 - lg.y;
        if (hy < -0.45 || hy > 0.8) continue;
        const dx = (st.x - lg.x) * lg.side;
        if (dx > -0.25 && dx < f.w * 0.5 + 0.75) return { frames: i + 40, surf: lg.surf, rose };
      }
    }
    if (S.thorns && inThorns(S, st.x, st.y)) return null;
    if (S.jungle && st.y < S.jungle.fence.top && st.x > S.jungle.fence.L && st.x < S.jungle.fence.R) return null;
    if (S.lava && (tide ? st.y < lavaAt(tide, st.x, st.y, now + i) || inJet(tide, st.x, st.y, now + i) : st.y < S.lava.lo)) return null;
    if (st.y < B.B + 0.3 || st.x < B.L + 0.5 || st.x > B.R - 0.5) return null;
  }
  return null;
}

// Surface la plus sûre à rattraper pour un perso en l'air : on simule chaque choix
function bestLanding(f, S) {
  let best = -1;
  let bf = Infinity;
  for (const s of S.surf) {
    const r = simulateTo(f, s, S);
    if (r && r.frames < bf) {
      bf = r.frames;
      best = s.i;
    }
  }
  if (best >= 0) return best;
  // Rien ne marche à coup sûr : on tente la surface la plus proche
  let bc = Infinity;
  for (const s of S.surf) {
    const hd = f.x < s.L ? s.L - f.x : f.x > s.R ? f.x - s.R : 0;
    const cost = hd + Math.max(0, s.y - f.y) * 1.5;
    if (cost < bc) {
      bc = cost;
      best = s.i;
    }
  }
  return best;
}

// Où est (ou sera) l'adversaire
function oppSurface(opp, sim, ai) {
  if (!opp || !opp.alive) return -1;
  if (opp.grounded) return opp.gnd;
  if (opp.state === 'ledge') return opp.ledge.surf;
  if (opp.state === 'ladder') return opp.ladder.top;
  const b = sim.surfaceBelow(opp.x, opp.y);
  if (b >= 0 || opp.state === 'respawn') return b;
  // Il est au-dessus du vide : on vise la surface qu'il va sans doute rejoindre
  if (ai.oppLandF !== sim.frame >> 3) {
    ai.oppLandF = sim.frame >> 3;
    ai.oppLand = bestLanding(opp, sim.stage);
  }
  return ai.oppLand;
}

// Pilotage en l'air vers une surface
function steerTo(ai, me, s, out) {
  const p = steerPlan(me, s, me.c.air);
  let dir = p.dir;
  if (me.state === 'air' && ai.holdJ === 0 && me.djDelay === 0) {
    if (p.jump) {
      if (!ai.prev.j) {
        out.j = 1;
        dir = p.toward;
      }
    } else if (p.rise) {
      out.u = 1;
      out.a = ai.prev.a ? 0 : 1;
      dir = 0;
    }
  }
  if (dir > 0) out.r = 1;
  else if (dir < 0) out.l = 1;
  // Parapluie en main au-dessus du vide : on plane
  if (me.item && me.item.kind === 'umbrella' && me.state === 'air' && me.vy <= 0 && !out.j && !out.a && me.sim.surfaceBelow(me.x, me.y) < 0) out.u = 1;
}

function thinkMulti(ai, me, opp, sim, out) {
  const S = sim.stage;
  const rng = sim.rng;
  const P = ai.p;
  const adj = graphFor(ai, me, S);
  if (opp) {
    // Un adversaire qui rebondit dans la clôture ou les ronces compte aussi comme immobile
    const bouge = Math.abs(opp.x - ai.oppX) > 0.5 || (Math.abs(opp.y - ai.oppY) > 0.5 && !(opp.prick && opp.burnT > 0));
    if (bouge) {
      ai.oppX = opp.x;
      ai.oppY = opp.y;
      ai.still = 0;
    } else ai.still++;
  }

  // Forêt : un champignon fait office d'ascenseur
  if (S.thorns && rideMush(ai, me, opp, sim, out)) return;

  // Élan d'un saut voulu : on garde Saut (saut complet) et la direction
  if (me.state === 'jumpsquat' && ai.nav >= 0) {
    out.j = 1;
    if (ai.navDir) out[ai.navDir > 0 ? 'r' : 'l'] = 1;
    return;
  }
  // Au sommet du saut, on lâche Saut pour pouvoir redoubler aussitôt
  if (me.grounded || me.vy + me.ky < 0.6) ai.holdJ = 0;
  if (ai.holdJ > 0) {
    ai.holdJ--;
    out.j = 1;
  }

  // Coup chargé en cours
  if (ai.holdA > 0) {
    ai.holdA--;
    Object.assign(out, ai.holdDirs, { a: 1 });
    return;
  }

  if (!me.grounded) {
    const below = sim.surfaceBelow(me.x, me.y);
    if (--ai.navCheck <= 0) {
      ai.navCheck = 4;
      if (ai.nav >= 0 && !simulateTo(me, S.surf[ai.nav], S)) ai.nav = -1;
      if (ai.nav < 0 && below < 0) ai.nav = bestLanding(me, S);
    }
    if (ai.nav >= 0) {
      const T = S.surf[ai.nav];
      steerTo(ai, me, T, out);
      // Un coup en l'air si l'adversaire passe tout près, mais seulement sans risque : du sol dessous,
      // ou bien au-dessus de la surface visée avec un saut en réserve (un coup bloque sauts et bords)
      // (objet en main : du sol dessous seulement, le coup d'arme dure plus longtemps et on tombe pendant)
      const safe = below >= 0 || (!me.item && me.y > T.y + 1.5 && me.jumpsLeft > 0);
      const close = opp && opp.hittable() && Math.abs(opp.x - me.x) < me.reach + 0.2 && Math.abs(opp.y - me.y) < 1.2;
      if (safe && close && me.state === 'air' && !out.j && !out.a && !ai.prev.a && rng() < P.aggr * 0.25) {
        out.a = 1;
        out.u = out.d = 0;
      }
      return;
    }
    if (below < 0) return;
    // Au-dessus d'une surface : on se bat normalement
    if (--ai.cd <= 0) {
      ai.cd = P.react + Math.floor(rng() * P.react);
      decide(ai, me, opp, rng, S.surf[below], oppIsOff(opp, sim));
    }
    apply(ai, me, out, rng, S.surf[below], true);
    return;
  }

  ai.nav = -1;
  ai.navCheck = 0;
  const here = me.gnd;
  const A = S.surf[here];
  // Nouvelle surface sous les pieds : on oublie l'ancien plan et on recalcule le chemin
  if (here !== ai.lastGnd) {
    ai.lastGnd = here;
    ai.hopCd = 0;
    ai.plan.jump = false;
    ai.plan.move = 0;
  }
  if (--ai.hopCd <= 0) {
    ai.hopCd = Math.max(3, P.react >> 1);
    // Un objet à aller chercher sur une autre surface passe avant l'adversaire
    // (à la plage, quand la plateforme va partir, il faut d'abord monter dessus)
    const ig = sim.plage && sim.plage.boarding(ai.level) ? sim.plage.S.P.i : itemGoalSurf(ai, sim);
    const goal = ig >= 0 ? ig : oppSurface(opp, sim, ai);
    // (au-dessus du cratère, il faut être vraiment à portée : sinon les deux se regardent par-dessus l'écart)
    // (planète : deux qui frappent dans le vide d'un bout à l'autre finissent par aller se chercher)
    // Pareil partout si l'adversaire ne bouge pas : inutile de l'attendre, et s'il est hors de portée on change de place
    const calme = sim.frame - Math.max(me.lastHitF, opp ? opp.lastHitF : 0);
    const plante = ai.still > 60 && calme > 90;
    const vain = here !== goal && ((S.space && calme > 300) || (plante && calme > 150));
    // (un seul perd patience à la fois, chacun dix secondes : à deux, ils se croiseraient)
    const las = calme > 360 && Math.floor(sim.frame / 600) % sim.fighters.length === me.idx;
    const near = ig < 0 && !vain && opp && opp.alive && Math.abs(opp.x - me.x) < me.reach + (S.ladders || S.space ? 0.1 : 1) && Math.abs(opp.y - me.y) < 1.6;
    let hop = goal < 0 || goal === here || near ? -1 : nextHop(adj, here, goal, ai.rate, sim.frame);
    // Volcan : jamais vers une plaque que la lave va recouvrir ; si l'on y est, on sort par l'échelle
    if (hop >= 0 && (lavaNear(sim, S.surf[hop]) || (S.lava && jetBetween(sim, A, S.surf[hop])))) hop = -1;
    // Planète : jamais vers un bout qui tombe ; si c'est le nôtre, on file
    if (hop >= 0 && S.space && S.surf[hop].mode !== 'ok') hop = -1;
    if (hop >= 0 && S.surf[hop].off) hop = -1; // Noël : le cadeau noir a explosé
    if (hop >= 0 && S.surf[hop].eau && (me.souffle < 0.9 || !roll(ai, sim, 'plonge', Math.floor(sim.frame / 400), 0.5))) hop = -1; // Piscine : on ne plonge pas à chaque fois
    if (hop >= 0 && sim.mars && hop === sim.mars.rocket.s.i && sim.mars.rocket.mode !== 'ok') hop = -1; // Mars : elle va décoller
    if (S.space && (A.star || A.mode !== 'ok')) return leaveFast(ai, me, S, adj, out);
    if (lavaNear(sim, A)) {
      // Au sommet, avant un geyser : on file vers l'îlot ou la plaque d'à côté, du côté où l'on est
      const out1 = A.summit ? wayOut(adj, S, here, me.x) : S.ladders[0].top;
      ai.hop = nextHop(adj, here, out1);
      ai.goal = out1;
      ai.near = false;
      ai.waitT = 0;
      ai.itemNav = true;
      return;
    }
    if (ig < 0) {
      // L'adversaire saute d'une plaque à l'autre : on attend qu'il se pose, sinon les deux se croisent sans fin
      // (mais pas éternellement : après six secondes sans un coup, l'un des deux y va quand même)
      if (hop >= 0 && !vain && !las && oppMoving(opp)) hop = -1;
      // Parfois on l'attend de pied ferme au lieu d'aller le chercher, surtout s'il est plus haut :
      // c'est plutôt à celui du haut de descendre
      if (plante) ai.waitT = 0;
      else if (hop >= 0 && ai.hop < 0 && ai.waitT === 0) {
        const higher = S.surf[goal].y > A.y + 0.5;
        if (rng() < (higher ? 0.75 : 0.15)) ai.waitT = (higher ? 45 : 15) + Math.floor(rng() * 45);
      }
    }
    ai.hop = hop;
    ai.goal = goal;
    ai.vain = vain || las;
    ai.near = near;
    ai.itemNav = ig >= 0;
  }
  if (ai.waitT > 0) ai.waitT--;

  if (ai.hop >= 0 && ai.hop !== here && (ai.waitT === 0 || ai.itemNav)) return hopTo(ai, me, A, S.surf[ai.hop], out, ai.itemNav || ai.vain ? null : opp);

  // L'adversaire est ailleurs et on l'attend : on se place au plus près de lui, sans sauter partout
  if (opp && opp.alive && ai.goal !== here && !ai.near) {
    const m = Math.min(0.6, (A.R - A.L) / 2 - 0.05);
    const tx = clamp(opp.x, A.L + m, A.R - m);
    const stop = me.x + (me.vx * Math.abs(me.vx)) / 92;
    if (Math.abs(tx - me.x) > 0.4 && Math.abs(tx - stop) > 0.2 && Math.sign(tx - stop) === Math.sign(tx - me.x)) out[tx > me.x ? 'r' : 'l'] = 1;
    return;
  }

  // Sur la même surface que l'adversaire (ou tout près) : combat
  if (--ai.cd <= 0) {
    ai.cd = P.react + Math.floor(rng() * P.react);
    decide(ai, me, opp, rng, A, oppIsOff(opp, sim));
  }
  apply(ai, me, out, rng, A, true);
}

// L'adversaire est-il en train de changer de surface (élan ou saut) ?
function oppMoving(opp) {
  if (!opp || (opp.prick && opp.burnT > 0)) return false;
  if (opp.state === 'jumpsquat') return true;
  return !opp.grounded && opp.state !== 'ledge' && opp.state !== 'respawn' && opp.state !== 'ladder' && opp.state !== 'vine';
}

function oppIsOff(opp, sim) {
  if (!opp) return false;
  if (opp.state === 'ledge') return true;
  return !opp.grounded && opp.state !== 'respawn' && sim.surfaceBelow(opp.x, opp.y) < 0;
}

// Aller de la surface A (sous nos pieds) à la surface B : se placer, puis sauter ou descendre
function hopTo(ai, me, A, B, out, opp) {
  const free = me.state === 'idle' || me.state === 'run' || me.state === 'crouch';
  const h = hopMode(A, B, me.x, me.sim.stage);
  if (!h) return;
  const dx = h.tx - me.x;
  if (h.mode === 'walk') {
    out[dx > 0 ? 'r' : 'l'] = 1;
    ai.nav = B.i;
    ai.navDir = 0;
    return;
  }
  if (h.mode === 'ladder' && Math.abs(dx) <= 0.35) {
    if (free) out.u = 1; // Haut à côté de l'échelle : on l'attrape
    return;
  }
  if (Math.abs(dx) > 0.3) {
    // Freiner à temps sur les petites plaques
    const stop = me.x + (me.vx * Math.abs(me.vx)) / 92;
    if (Math.sign(h.tx - stop) === Math.sign(dx) || Math.abs(h.tx - stop) < 0.3) out[dx > 0 ? 'r' : 'l'] = 1;
    return;
  }
  if (!free) return;
  // Au dernier moment : si l'adversaire vient de s'élancer, on ne part pas
  if (oppMoving(opp)) return;
  if (h.mode === 'drop') {
    out.d = 1;
    ai.nav = B.i;
    ai.navDir = 0;
    return;
  }
  if (h.mode === 'up' && Math.abs(me.vx) > 2) return;
  if (ai.prev.j) return;
  out.j = 1;
  ai.holdJ = 32;
  ai.essai = { k: A.i * 100 + B.i, f: me.sim.frame };
  ai.nav = B.i;
  ai.navDir = h.dir;
  if (h.dir) out[h.dir > 0 ? 'r' : 'l'] = 1;
}

// ---------------------------------------------------------------- Volcan : lave, échelle, champignons

// L'échelle qui mène de la surface A à la surface B, s'il y en a une
function ladderTo(S, A, B) {
  if (!S.ladders) return null;
  return S.ladders.find((L) => L.top === B.i && A.i !== B.i && A.y > L.y0 - 0.4 && A.y < L.y1 - 0.5 && L.x > A.L - 0.7 && L.x < A.R + 0.7) || null;
}

// La lave va-t-elle recouvrir cette surface ? Dans le cratère il la voit monter ; au sommet, le grondement le prévient
function lavaNear(sim, s) {
  if (s.summit) return !!jetSoon(sim);
  if (!s.hot) return false;
  for (let k = 0; k <= 150; k += 15) if (craterLava(sim.tide, sim.frame + k) > s.y - 0.4) return true;
  return false;
}

// Une éruption est-elle annoncée ou en cours ? (avec un petit temps de réaction)
function jetSoon(sim) {
  const j = sim.tide.jetAt(sim.frame);
  return j && sim.frame > j.warn + 20 && sim.frame < j.end + 40 ? j : null;
}

// Pas de traversée au-dessus du cratère pendant l'éruption
function jetBetween(sim, A, B) {
  return A.y > 7 && B.y > 7 && (A.L + A.R) * (B.L + B.R) < 0 && !!jetSoon(sim);
}

// La sortie la plus rapide du sommet, de préférence du côté où l'on est
function wayOut(adj, S, here, x) {
  let best = -1;
  let bc = Infinity;
  for (const [b, cost] of adj[here]) {
    const s = S.surf[b];
    if (s.hot || s.summit) continue;
    const c = cost + ((s.L + s.R) * x < 0 ? 1 : 0);
    if (c < bc) {
      bc = c;
      best = b;
    }
  }
  return best >= 0 ? best : S.surf.find((s) => !s.hot && !s.summit && nextHop(adj, here, s.i) >= 0)?.i ?? here;
}

// Sur l'échelle : frapper qui est à portée (cela fait lâcher), descendre vers l'adversaire si la lave est loin, sinon monter
function ladderThink(ai, me, opp, sim, out) {
  ai.nav = -1;
  ai.holdJ = 0;
  if (opp && opp.hittable() && !ai.prev.a) {
    const dx = opp.x - me.x;
    const dy = opp.y - me.y;
    if (Math.abs(dx) < me.reach + 0.1 && Math.abs(dy) < 1.7 && sim.rng() < ai.p.aggr * 0.15) {
      out.a = 1;
      if (dy > 1) out.u = 1;
      else if (dy < -0.9) out.d = 1;
      else if (dx) out[dx > 0 ? 'r' : 'l'] = 1;
      return;
    }
  }
  const S = sim.stage;
  if (!S.lava) {
    // Vers la plaque de l'adversaire (celle où il va retomber s'il saute). On choisit son sens en attrapant
    // l'échelle et l'on s'y tient : un seul demi-tour, et seulement s'il a vraiment changé d'étage.
    const L = me.ladder;
    const same = opp && opp.alive && opp.state === 'ladder' && opp.ladder === L;
    const si = same ? -1 : oppSurface(opp, sim, ai);
    const s = si >= 0 ? S.surf[si] : null;
    const ty = same ? opp.y : s ? s.y : null;
    const want = ty === null ? 0 : ty < me.y - 0.6 ? -1 : 1;
    let e = ai.ech;
    if (!e || e.L !== L) e = ai.ech = { L, dir: want || (me.y > (L.y0 + L.y1) / 2 ? -1 : 1), avis: 0, tours: 0 };
    e.avis = want && want !== e.dir ? e.avis + 1 : 0;
    if (e.avis > 40 && !e.tours) {
      e.dir = want;
      e.avis = 0;
      e.tours = 1;
    }
    // Sa plaque est à mi-hauteur, à côté de l'échelle : on saute dessus en arrivant à sa hauteur
    if (s && s.y > L.y0 + 0.6 && s.i !== L.top && L.x > s.L - 1 && L.x < s.R + 1 && me.y > s.y && me.y < s.y + 0.5) {
      const side = clamp(opp.x, s.L + 0.4, s.R - 0.4) - me.x;
      out[side < 0 ? 'l' : 'r'] = 1;
      return;
    }
    out[e.dir < 0 ? 'd' : 'u'] = 1;
    return;
  }
  const inside = opp && opp.alive && Math.abs(opp.x) < 3 && opp.y < me.y - 1.2;
  if (inside && craterLava(sim.tide, sim.frame + 60) < me.y - 3 && !jetSoon(sim)) out.d = 1;
  else out.u = 1;
}

// Forêt : l'adversaire est bien plus haut, un champignon est tout près : on saute dessus et on vise sa surface
function rideMush(ai, me, opp, sim, out) {
  const S = sim.stage;
  if (ai.ride && (--ai.ride.t <= 0 || me.hitstun > 0 || me.state === 'ladder' || me.state === 'ledge')) ai.ride = null;
  if (!ai.ride) {
    if (!me.grounded || me.y > 0.5 || !opp || !opp.alive || opp.y < 6.5 || sim.frame % 30 || me.item) return false;
    const i = S.mushrooms.findIndex((q) => Math.abs(q.x - me.x) < 6.5);
    // Empoisonné, il y réfléchit à deux fois
    if (i < 0 || sim.rng() > (S.mushrooms[i].poison ? 0.2 : 0.35)) return false;
    ai.ride = { i, t: 200 };
  }
  const q = S.mushrooms[ai.ride.i];
  const dx = q.x - me.x;
  if (me.vy > Math.sqrt(2 * me.g * 8)) {
    // Parti ! On vise la surface de l'adversaire, sinon la plus sûre
    const g = oppSurface(opp, sim, ai);
    ai.nav = g >= 0 && simulateTo(me, S.surf[g], S) ? g : bestLanding(me, S);
    ai.ride = null;
    return false;
  }
  if (me.grounded) {
    const far = Math.abs(dx) > 2.1;
    if (far || Math.abs(dx) > 0.5) out[dx > 0 ? 'r' : 'l'] = 1;
    if (!far && !ai.prev.j && me.state !== 'jumpsquat') out.j = 1;
    else if (me.state === 'jumpsquat') out.j = 1;
    return true;
  }
  if (me.vy > 0.5) out.j = ai.prev.j ? 1 : 0;
  else if (me.y < q.y + q.h + 0.2 && me.jumpsLeft > 0 && !ai.prev.j) out.j = 1;
  if (Math.abs(dx) > 0.25) out[dx > 0 ? 'r' : 'l'] = 1;
  return true;
}

// Au-dessus d'un champignon : on s'en écarte pour retomber sur l'îlot, sauf si l'adversaire est plus haut
function mushAfter(ai, me, sim, out) {
  if (me.grounded || me.state !== 'air' || me.vy > 4 || out.a || ai.ride) return;
  for (const q of sim.stage.mushrooms) {
    const m = mushAt(q, sim.frame + 15);
    const dx = me.x - q.x;
    if (Math.abs(dx) > m.hw + me.w * 0.2 + 0.35 || me.y < m.top - 0.3 || me.y > m.top + 6) continue;
    const opp = foe(ai, me, sim, true);
    if (opp && opp.y > me.y + 2.5) return;
    const dir = Math.sign(dx) || 1; // toujours du côté où l'on est déjà, sinon on hésite et on rebondit sans fin
    out.l = dir < 0 ? 1 : 0;
    out.r = dir > 0 ? 1 : 0;
    return;
  }
}

// ---------------------------------------------------------------- Planète

// Le sol se dérobe (ou l'étoile nous emmène) : on saute vers la surface solide la plus facile à atteindre
function leaveFast(ai, me, S, adj, out) {
  ai.hopCd = 1;
  ai.hop = -1;
  if (ai.prev.j || !(me.state === 'idle' || me.state === 'run' || me.state === 'crouch')) return;
  const g = ghost(me.c, me.x, me.y + 0.001, me.vx, me.jumpV, me.c.jumps - 1, 0.9);
  let best = -1;
  let bf = Infinity;
  for (const s of S.surf) {
    if (s.off || s.star || s.mode !== 'ok') continue;
    const r = simulateTo(g, s, S);
    if (r && r.surf === s.i && r.frames < bf) {
      bf = r.frames;
      best = s.i;
    }
  }
  if (best < 0) return; // sur l'étoile, trop loin de tout : on profite du voyage
  const s = S.surf[best];
  out.j = 1;
  ai.holdJ = 32;
  ai.nav = best;
  ai.navDir = me.x < s.L ? 1 : me.x > s.R ? -1 : 0;
  if (ai.navDir) out[ai.navDir > 0 ? 'r' : 'l'] = 1;
}

// Sauter par-dessus les points rouges et l'extraterrestre, et ne pas retomber dessus
function spaceAfter(ai, me, sim, out) {
  const { hots, alien } = sim.space;
  // Une fois parti, même l'étourdi finit son saut ; en échange il voit la flamme un peu plus tard, sinon il ne se
  // brûle presque plus et ses combats s'allongent (test-bouclier, ordi 1)
  if (me.stuckT > 0 || (!ai.over && sim.rng() > ai.p.avoid + (ai.level === 1 ? 0 : 0.12))) return;
  const si = me.grounded ? me.gnd : sim.surfaceBelow(me.x, me.y);
  if (si < 0) return;
  const list = hots.filter((h) => h.s.i === si).map((h) => [h.x, h.hw + 0.15]);
  if (si === 0 && alien.mode === 'walk' && me.alienCd <= 0) list.push([alien.x, 0.5 + me.w * 0.3]);
  hopOver(ai, me, sim, out, si, list);
}

// Planète du Petit Prince : fuir le baobab qui va exploser et la météorite qui arrive, sauter la lave et le trou
function roundAfter(ai, me, sim, out) {
  const W = sim.ronde;
  if (me.state === 'respawn' || me.hitlag > 0 || me.state === 'hitstun') return;
  let away = 0;
  let bd = Infinity;
  const flee = (x, id, reach) => {
    const dx = W.near(x, me.x) - me.x;
    if (Math.abs(dx) > reach || Math.abs(dx) >= bd || !roll(ai, sim, 'fuite', id, ai.p.avoid)) return;
    bd = Math.abs(dx);
    away = dx > 0 ? -1 : 1;
  };
  for (const b of W.baobabs) if (b.t > BLOW - 75) flee(b.x, b.id, 3.6);
  for (const m of W.meteors) if (m.eta < 45) flee(m.aim, m.id, 1.5);
  if (away && me.state !== 'attack') {
    out.a = 0;
    out.l = away < 0 ? 1 : 0;
    out.r = away > 0 ? 1 : 0;
    out.u = out.d = 0;
  }
  // Qui vient de se brûler fait attention, même le plus étourdi
  if (me.burnT <= 20 && sim.rng() > Math.max(0.6, ai.p.avoid + 0.12)) return;
  const list = W.D.lavas.map((L) => [W.near(L.x, me.x), L.hw + 0.12]);
  list.push([W.near(W.D.hole.x, me.x), W.D.hole.hw]);
  for (const k of W.rocks) list.push([W.near(k.x, me.x), k.r * 0.7 + me.w * 0.25]);
  hopOver(ai, me, sim, out, 0, list);
}

// Noël : fuir le cadeau noir qui va exploser, et mettre une baffe aux lutins farceurs
function noelAfter(ai, me, sim, out) {
  const N = sim.noel;
  if (me.state === 'respawn' || me.state === 'ledge' || me.hitlag > 0 || me.state === 'hitstun' || me.state === 'attack') return;
  let go = 0;
  const b = N.next >= 0 ? N.blacks[N.next] : null;
  const late = me.x < N.D.blacks[0].L - 6 || me.x > 13.7; // pas jusque dans le vide
  if (b && N.clock < 80 && !late && Math.abs(me.x - b.x) < b.r + 0.7 && me.y < b.y + b.r && roll(ai, sim, 'lutin', sim.frame + N.clock, ai.p.avoid)) go = me.x < b.x ? -1 : 1;
  else if (me.grounded && me.gnd === 0 && !ai.holdA) {
    // Un lutin farceur à portée : une baffe
    const l = N.lutins.find((q) => (q.mode === 'court' || q.mode === 'rire' || q.mode === 'fuit') && Math.abs(q.x - me.x) < 2.6);
    if (l && !me.c.pouvoir && roll(ai, sim, 'farceur', l.i * 7919 + sim.frame - l.t, ai.p.avoid * 0.6)) {
      const dx = l.x - me.x;
      if (Math.abs(dx) > 1.15) go = Math.sign(dx);
      else if (!ai.prev.a) {
        Object.assign(out, { l: dx < 0 ? 1 : 0, r: dx < 0 ? 0 : 1, u: 0, d: 0, j: 0, b: 0, a: 1 });
        return;
      }
    }
  }
  if (!go) return;
  out.a = out.u = out.d = 0;
  out.l = go < 0 ? 1 : 0;
  out.r = go > 0 ? 1 : 0;
}

// Montagne : sauter par-dessus le dahu qui arrive, ne pas traîner sous la plante
function montagneAfter(ai, me, sim, out) {
  if (!me.grounded || me.state === 'attack' || me.state === 'ledge' || me.hitlag > 0) return;
  const { dahu: A, plante: P, neige: N, D } = sim.montagne;
  const loin = me.x - A.x;
  const vient = A.a > -1.5 && A.a < 0.9 && Math.abs(me.y - A.y) < 0.6 && loin > -0.8 && loin < 5.2;
  if (vient && Math.abs(me.x - A.cx) < A.r * 0.8 + 1.6 && roll(ai, sim, 'dahu', A.n, ai.p.avoid)) {
    out.a = out.d = out.b = 0;
    if (loin < 4.4) {
      out.j = ai.prev.j && me.state !== 'jumpsquat' ? 0 : 1;
      ai.holdJ = 14;
      // On saute à sa rencontre : on retombe derrière lui
      out.l = 1;
      out.r = 0;
    }
    return;
  }
  // Avalanche : tous de l'autre côté de la montagne
  if (N.mode !== 'calme') {
    const { dir, pts } = D.avalanche.pentes[N.k];
    if ((me.x - pts[0][0]) * dir > -1.6 && roll(ai, sim, 'avalanche', N.n, ai.p.avoid)) {
      out.a = out.d = out.b = out.u = 0;
      out.l = dir > 0 ? 1 : 0;
      out.r = dir < 0 ? 1 : 0;
      return;
    }
  }
  if (P.mode === 'vise' && P.cible === me.idx && me.y < 3 && roll(ai, sim, 'plante', P.n * 7 + Math.floor(sim.frame / 200), ai.p.avoid)) {
    const dir = me.x < D.plante.x ? -1 : 1;
    out.a = out.d = 0;
    out.l = dir < 0 ? 1 : 0;
    out.r = dir > 0 ? 1 : 0;
  }
}

// Circuit : sauter par-dessus la Formule 1, s'écarter de la pompe qui gargouille, ne jamais sortir du décor
function circuitAfter(ai, me, sim, out) {
  circuitPense(ai, me, sim, out);
  demiTour(me, sim.circuit.D.sur, out);
}

// Une route sans bord : on prévoit où l'élan mène, et on revient avant la sortie
function demiTour(me, S, out) {
  const x = me.x + (me.vx * Math.abs(me.vx)) / 92 + (me.grounded ? 0 : me.vx * 0.15);
  const cote = Math.sign(me.x);
  if (x * cote > S) {
    out[cote > 0 ? 'r' : 'l'] = 0;
    if (Math.abs(me.x) > S) out[cote > 0 ? 'l' : 'r'] = 1;
  }
}

function circuitPense(ai, me, sim, out) {
  if (me.state === 'attack' || me.state === 'ledge' || me.state === 'respawn' || me.hitlag > 0) return;
  const { autos, pompe: P, flaques, D } = sim.circuit;
  if (!me.grounded) return;
  for (const A of autos) {
    if (!A.on || Math.abs(me.y - D.voies[A.k].y) > 0.6) continue;
    // Images avant que le nez de la voiture arrive
    const n = (((me.x - A.x) * D.voies[A.k].dir - D.f1.long - me.w / 2) / D.f1.v) * 60;
    if (n < -2 || n > 30 || !roll(ai, sim, 'f1', A.n * 2 + A.k, ai.p.avoid)) continue;
    out.a = out.d = out.b = out.l = out.r = 0;
    if (n < 15) {
      out.j = ai.prev.j && me.state !== 'jumpsquat' ? 0 : 1;
      ai.holdJ = 14;
    }
    return;
  }
  if (me.y > 1 || ai.nav >= 0) return;
  const dx = me.x - D.pompe.x;
  if (P.mode !== 'calme' && Math.abs(dx) < 6.5 && roll(ai, sim, 'pompe', P.n, ai.p.avoid)) {
    const dir = dx < 0 || me.x > 18 ? -1 : 1;
    out.a = out.d = 0;
    if (me.x < 18) {
      out.l = dir < 0 ? 1 : 0;
      out.r = dir > 0 ? 1 : 0;
    }
  }
  // Une flaque en feu juste devant : on saute
  const v = out.r ? 1 : out.l ? -1 : 0;
  if (v && flaques.some((p) => (p.x - me.x) * v > 0 && (p.x - me.x) * v < 1.7) && roll(ai, sim, 'flaque', P.n * 40 + (Math.floor(sim.frame / 60) % 40), ai.p.avoid)) out.j = ai.prev.j ? 0 : 1;
}

// Pont des étoiles : pour passer d'un téléporteur à l'autre, se tenir au milieu ; juste après un voyage, en sortir d'abord.
// Sans raison de voyager, on ne traîne pas au milieu.
function nuitAfter(ai, me, sim, out) {
  const G = sim.nuit;
  const p = me.grounded && G.portes.find((q) => q.s.i === me.gnd);
  if (p && (me.state === 'idle' || me.state === 'run' || me.state === 'crouch') && ai.hop === G.portes[1 - p.i].s.i) {
    const sort = me.porteDe === p.i;
    const cote = me.x < p.x ? -1 : 1;
    const dx = sort ? cote : p.x - me.x;
    out.a = out.u = out.d = out.j = out.t = out.b = out.l = out.r = 0;
    ai.nav = -1;
    if (sort || Math.abs(dx) > 0.3) out[dx > 0 ? 'r' : 'l'] = 1;
  }
  demiTour(me, G.D.sur, out);
}

// Piscine : dans l'eau, on remonte respirer avant de manquer d'air, et l'on nage vers la sortie la plus proche. Du côté du passage, les bulles
// bleues ramènent en haut ; l'acide, on s'en écarte.
const SORTIES = [-11.6, 10.9];
function piscineAfter(ai, me, sim, out) {
  if (!me.alive || me.state === 'respawn' || me.hitlag > 0 || me.state === 'hitstun' || me.state === 'ledge' || me.state === 'ladder' || me.state === 'climb') return;
  const G = sim.piscine;
  const press = (d) => {
    out.l = d < 0 ? 1 : 0;
    out.r = d > 0 ? 1 : 0;
  };
  const o = foe(ai, me, sim, true);
  if (me.dansEau) {
    ai.nav = -1;
    ai.hop = -1;
    ai.bain = (ai.bain || 0) + 1;
    if (me.state === 'attack') return;
    // L'adversaire est là aussi : on se bat, tant qu'on a du souffle ; à court d'air, on remonte le reprendre d'abord.
    // Au bout de six secondes de bain on sort : dans l'eau, les coups n'envoient pas assez loin pour finir un combat
    if (me.souffle < { 1: 0.35, 2: 0.5, 3: 0.55 }[ai.level]) ai.apnee = true;
    else if (me.souffle > 0.9) ai.apnee = false;
    const la = o && o.dansEau && Math.abs(o.x - me.x) < 6;
    out.a = out.u = out.d = out.j = out.t = out.b = 0;
    if (la && ai.bain < 360 && (!ai.apnee || (me.tete && o.tete))) {
      const dx = o.x - me.x;
      const dy = o.y - me.y;
      press(Math.abs(dx) > me.reach * 0.8 ? dx : 0);
      if (dy < -0.7) out.d = 1;
      else if (dy > 0.7) out.j = 1;
      if (Math.abs(dx) < me.reach + 0.2 && Math.abs(dy) < 1.1 && !ai.prev.a && sim.rng() < ai.p.aggr * 0.3) {
        out.a = 1;
        out.d = out.j = 0;
        press(dx);
      }
      return;
    }
    const but = [G.bateau.x, ...SORTIES].sort((a, b) => Math.abs(a - me.x) - Math.abs(b - me.x))[0];
    const dx = but - me.x;
    press(Math.abs(dx) > 0.5 ? dx : 0);
    const haut = me.y > -me.h * 0.62 - 0.3;
    if (!haut) {
      // Sous la coque du plongeur ou du bateau, rien ne gêne : on monte tout droit
      if (me.grounded) out.j = ai.prev.j ? 0 : 1;
      else out.u = 1;
    } else if (Math.abs(dx) < (but === G.bateau.x ? 2 : 1.2) && !ai.prev.j) out.j = 1;
    return;
  }
  ai.bain = 0;
  const pleine = !me.grounded && me.state === 'air';
  // Pas de saut dans la file verte
  if (me.x > 12.6 && me.y > 0.3 && !out.a) {
    if (pleine && me.x + me.vx * 0.2 > 13.3) press(-1);
    else if (me.grounded && me.x > 13.4 && !out.d) press(-1);
  }
  // Au bord droit, sans chemin vers l'adversaire : les bulles bleues
  if (me.grounded && me.y > 0 && me.y < 1 && me.x > 11 && ai.hop < 0 && !ai.near && o && ai.goal !== me.gnd) {
    if (me.x > 11.9) press(-1);
    else if (!ai.prev.j) {
      press(-1);
      out.j = 1;
      out.a = out.d = 0;
    }
  }
}

// Mars : quitter la fusée qui part, passer au-dessus du Martien, sortir des cratères, voler pour revenir
function marsAfter(ai, me, sim, out) {
  const M = sim.mars;
  const { D, rocket: R } = M;
  if (me.state === 'respawn' || me.state === 'ledge' || me.state === 'climb' || me.hitlag > 0 || me.state === 'hitstun') return;
  const press = (dir) => {
    out.l = dir < 0 ? 1 : 0;
    out.r = dir > 0 ? 1 : 0;
  };
  const jump = () => {
    out.j = ai.prev.j ? 0 : 1;
  };
  const on = me.grounded && me.gnd === R.s.i;
  if (me.state === 'ride' || (on && R.mode === 'fly')) {
    // Emporté : les plus dégourdis sautent tôt, les autres font un petit tour (et parfois trop long)
    out.a = out.d = out.u = 0;
    const wait = { 1: 95, 2: 45, 3: 12 }[ai.level] + 40 * M.D.rocket.near * ((R.n * 0.37 + me.idx * 0.5) % 1);
    out.l = out.r = out.j = 0;
    if (R.t < wait || (R.up > 14 && !roll(ai, sim, 'reste', R.n, 0.6))) return;
    if (on && me.state === 'jumpsquat') out.l = 1;
    else jump();
    out.l = 1;
    ai.nav = -1;
    return;
  }
  const dr = me.x - D.rocket.x;
  if (R.mode === 'warn' && R.t < 85 && (on || Math.abs(dr) < D.rocket.near + 0.7) && me.state !== 'attack' && roll(ai, sim, 'fusee', R.n, ai.p.avoid)) {
    out.a = out.u = out.d = 0;
    if (me.x > D.rocket.x + 1.2 && me.x < 13.2 && !on) press(me.x < D.rocket.x + 2.3 ? 1 : 0);
    else press(-1);
    if (on) jump();
    return;
  }
  if (Math.hypot(me.x - D.sun.x, me.y - D.sun.y) < D.sun.burn + 1.5 && !me.grounded) press(1);
  const o = foe(ai, me, sim, true);
  const X = D.martian;
  const dx = X.x - me.x;
  // Rebond sur l'antenne : on en profite pour passer du côté de l'adversaire, sinon on s'écarte
  if (bounceAway(ai, me, out, X.x, X.hw + 1.4, o && Math.abs(o.x - X.x) > X.hw + 0.8 ? Math.sign(o.x - X.x) : 0)) return;
  const care = (ai.aie.length > 0 && sim.frame - ai.aie[ai.aie.length - 1] < 240) || roll(ai, sim, 'martien', Math.floor(sim.frame / 240) * 2 + me.idx, ai.p.avoid);
  if (care && me.y < X.h + 0.5 && Math.abs(dx) < X.hw + 1.6 && ai.nav < 0) {
    const side = Math.sign(dx) || 1;
    const past = o && (o.x - X.x) * side > X.hw && o.y < 4.5; // l'adversaire est de l'autre côté
    if (me.grounded && me.gnd === 0) {
      const mv = out.r ? 1 : out.l ? -1 : 0;
      if (mv === side) {
        if (past && me.state !== 'attack') {
          out.a = 0;
          jump();
          ai.holdJ = 30;
          ai.over = side;
        } else press(0);
      }
    } else if (!me.grounded && me.vy < 2 && ai.over && !out.a) {
      press(ai.over);
      if (me.jumpsLeft > 0) jump();
      else out.j = 1;
    }
  } else if (ai.over && !me.grounded && me.y < 9 && Math.abs(dx) < X.hw + 2.4 && !out.a) press(ai.over);
  if (me.grounded) {
    if (me.state !== 'jumpsquat') ai.over = 0;
    return;
  }
  // Le sol visé est un cratère : on rebondirait sans fin, on décide ailleurs
  if (ai.nav === 0 && D.craters.some((c) => Math.abs(me.x - c.x) < c.hw + 0.5)) ai.nav = -1;
  // Porté par un rebond : si l'adversaire est posé plus haut, on en profite pour le rejoindre
  if (me.state === 'air' && ai.nav < 0 && o && o.grounded && o.gnd > 0 && sim.frame % 8 === me.idx && simulateTo(me, sim.stage.surf[o.gnd], sim.stage)) {
    ai.nav = o.gnd;
    ai.navCheck = 10;
    return;
  }
  // Au-dessus d'un cratère, on repart du côté de l'adversaire au lieu de rebondir sans fin
  if (me.vy < 4 && ai.nav < 0 && !out.a && me.y < 9) {
    for (const c of D.craters) if (Math.abs(me.x - c.x) < c.hw + 0.4) press(Math.sign((o ? o.x : 0) - c.x) || 1);
  }
  // Au-dessus du vide, sauts épuisés : on vole vers le bord
  if (me.state === 'air' && ai.nav >= 0 && !out.a && me.fuel > 0 && me.jumpsLeft === 0 && me.vy < 1 && me.y < sim.stage.surf[ai.nav].y + 1.2) out.j = 1;
}

// Jungle, sur une liane : la pousser dans son élan, puis sauter dès que le saut mène quelque part
function vineThink(ai, me, opp, sim, out) {
  const S = sim.stage;
  const v = sim.jungle.vines[me.vine];
  ai.holdJ = 0;
  if (ai.prev.a) return;
  if (me.t <= 1 || !(ai.vineTo >= 0)) {
    const g = oppSurface(opp, sim, ai);
    ai.vineTo = ai.nav >= 0 ? ai.nav : g >= 0 ? g : bestLanding(me, S);
  }
  const T = S.surf[ai.vineTo];
  const to = Math.sign((T.L + T.R) / 2 - me.x) || 1;
  // L'adversaire est à portée : un coup, et tant pis pour la liane
  if (opp && opp.hittable() && Math.abs(opp.x - me.x) < me.reach && Math.abs(opp.y - me.y) < 1.2 && sim.rng() < ai.p.aggr * 0.08) {
    out.a = 1;
    out[opp.x > me.x ? 'r' : 'l'] = 1;
    return;
  }
  const dir = Math.abs(v.w) > 0.25 ? Math.sign(v.w) : to;
  const wait = { 1: 50, 2: 24, 3: 12 }[ai.level];
  if (me.t > wait && me.t % 3 === 0 && !ai.prev.j) {
    const t = v.w * me.vineR;
    const g = ghost(me.c, me.x, me.y, clamp(t * Math.cos(v.a) + to * me.c.air * 0.7, -me.c.air, me.c.air), clamp(t * Math.sin(v.a), 0, 5) + me.jumpV * 0.92, me.c.jumps - 1, 0.95);
    const r = simulateTo(g, T, S);
    const late = me.t > 260;
    if ((r && (r.surf === T.i || me.t > 130)) || late) {
      out.j = 1;
      out[to > 0 ? 'r' : 'l'] = 1;
      ai.nav = r ? r.surf : ai.vineTo;
      ai.navCheck = 10;
      ai.vineTo = -1;
      return;
    }
  }
  if (me.t % 60 > 34 && me.vineR > 1.6 && T.y > me.y) out.u = 1;
  else out[dir > 0 ? 'r' : 'l'] = 1;
}

// Jungle : sortir du sable avant d'être avalé, sauter par-dessus le hérisson, éviter les noix de coco
function jungleAfter(ai, me, sim, out) {
  const { D, hog, bridge, cocos } = sim.jungle;
  if (me.state === 'respawn' || me.hitlag > 0 || me.state === 'hitstun' || me.state === 'ledge' || me.state === 'ladder' || me.state === 'vine') return;
  // Dans la clôture, sous le gros bloc de terre : rien à gagner vers le haut, on file au sol d'à côté
  const I = sim.stage.blocks.find((b) => b.isle);
  if (I && me.state === 'air' && me.y < I.bottom && me.x > I.L - 0.8 && me.x < D.fence.R + 0.2) {
    out.l = out.u = out.d = out.a = 0;
    out.r = 1;
    out.j = me.vy < 0 && me.y < 1.9 && me.jumpsLeft > 0 && !ai.prev.j ? 1 : 0;
    ai.nav = -1;
    return;
  }
  if (me.sink > { 1: 0.6, 2: 0.4, 3: 0.25 }[ai.level] && !ai.sandDir) ai.sandDir = me.x - D.sand.L < D.sand.R - me.x ? -1 : 1;
  if (ai.sandDir) {
    if (me.x < D.sand.L - 0.3 || me.x > D.sand.R + 0.3 || me.y > 5) ai.sandDir = 0;
    else {
      out.a = out.u = out.d = 0;
      out.l = ai.sandDir < 0 ? 1 : 0;
      out.r = ai.sandDir > 0 ? 1 : 0;
      if (me.grounded) out.j = ai.prev.j && me.state !== 'jumpsquat' ? 0 : 1;
      else out.j = me.vy > 0 ? 1 : 0;
      ai.nav = -1;
      return;
    }
  }
  if (me.grounded && me.state !== 'attack' && me.state !== 'jumpsquat' && cocos.length) {
    // Une noix arrive droit dessus : un pas de côté
    for (const c of cocos) {
      const dy = me.y + me.h * 0.6 - c.y;
      if (dy > 0 || dy < -6 || c.vy > 0) continue;
      const t = -dy / Math.max(4, -c.vy);
      const x = c.x + c.vx * t;
      if (Math.abs(x - me.x) > 0.9 || !roll(ai, sim, 'coco', c.id, ai.p.avoid * 0.7)) continue;
      const g = sim.stage.surf[me.gnd];
      let d = x > me.x ? -1 : 1;
      if (me.x + d * 1.4 < g.L || me.x + d * 1.4 > g.R) d = -d;
      out.a = 0;
      out.l = d < 0 ? 1 : 0;
      out.r = d > 0 ? 1 : 0;
      return;
    }
  }
  const si = me.grounded ? me.gnd : sim.surfaceBelow(me.x, me.y);
  if (si !== bridge.i || (!ai.aie.length && !roll(ai, sim, 'herisson', Math.floor(sim.frame / 200) * 4 + me.idx, ai.p.avoid + 0.1))) return;
  const Z = sim.stage.surf[bridge.i];
  const pres = hog.x - me.x;
  if (!me.grounded && me.state === 'air' && (ai.nav < 0 || ai.nav === si) && me.y < Z.y + 6 && Math.abs(pres) < 1.6) {
    // On retombe près de lui : toujours vers le grand côté du pont, sinon on rebondissait d'un bord à l'autre
    // (s'il vient de sauter par-dessus, il garde son élan)
    const v = sim.frame - (ai.leapF ?? -999) < 75 ? ai.leap : hog.x < (Z.L + Z.R) / 2 ? 1 : -1;
    out.l = v < 0 ? 1 : 0;
    out.r = v > 0 ? 1 : 0;
    out.a = out.u = out.d = 0;
    if (me.vy > 0) out.j = 1; // saut complet
    if (me.y < Z.y + 0.9 && me.vy < 0 && Math.abs(pres) < 0.9 && me.jumpsLeft > 0 && !ai.prev.j) out.j = 1;
    return;
  }
  hopOver(ai, me, sim, out, si, [[hog.x, 0.45 + me.w * 0.3]]);
}

// Plage : les surfaces ont changé, on oublie ses plans
function newWorld(ai, me, sim) {
  if (String(ai.monde).slice(0, 4) !== sim.stage.cle.slice(0, 4)) {
    ai.nav = ai.hop = ai.goal = ai.lastGnd = ai.oppLand = -1;
    ai.oppLandF = -1;
    ai.holdJ = ai.hopCd = ai.itemGoal = ai.waitT = 0;
    ai.eau = 0;
  }
  ai.monde = sim.stage.cle;
}

// Plage : fuir le poisson, sortir de l'eau avant la noyade, ne pas y entrer pour rien, sauter le feu
function plageAfter(ai, me, sim, out) {
  const G = sim.plage;
  if (G.mode !== 'jeu' || !me.alive || me.state === 'respawn' || me.hitlag > 0 || me.state === 'hitstun') return;
  const press = (d) => {
    out.l = d < 0 ? 1 : 0;
    out.r = d > 0 ? 1 : 0;
  };
  const F = G.fish;
  if (F.mode !== 'non' && F.who < 0 && roll(ai, sim, 'poisson', F.n * 4 + me.idx, ai.p.avoid)) {
    const t0 = F.mode === 'bulles' ? F.t - BUBBLES : F.t;
    for (let k = 0; k < 46; k += 3) {
      if (t0 + k < 0 || t0 + k > LEAP) continue;
      const p = G.fishAt(t0 + k);
      const dx = me.x + me.vx * 0.2 - p.mx;
      if (Math.abs(dx) > 1.7 || p.my < me.y - 0.9 || p.my > me.y + me.h + 0.9) continue;
      // Il arrive : on passe derrière lui
      out.a = 0;
      press(-F.dir);
      if (me.grounded && !ai.prev.j && p.my < me.y + 0.6 && k < 10) out.j = 1;
      ai.nav = -1;
      return;
    }
  }
  const P = G.S.P;
  const on = me.grounded && me.gnd === P.i;
  if (G.boarding(ai.level) && !on) {
    // Toujours en bas : on file, sans s'occuper du reste (la recherche de chemin s'en charge)
    if (me.grounded && me.gnd === 0 && me.sink > 0.5 && !ai.prev.j) out.j = 1;
    return;
  }
  if (on) return;
  const o = foe(ai, me, sim, true);
  const far = G.far(me.x);
  const sea = !!G.scene.fish; // ici il faut bien traverser
  const low = !me.grounded && me.y < 4 && sim.surfaceBelow(me.x, me.y) === 0;
  const lim = sea ? { 1: 0.65, 2: 0.5, 3: 0.4 }[ai.level] : { 1: 0.5, 2: 0.3, 3: 0.18 }[ai.level];
  if (far > 0 && me.sink > lim && !ai.eau) ai.eau = G.shore(me.x);
  if (ai.eau) {
    if (far <= 0 && G.far(me.x + ai.eau * 0.4) <= 0) ai.eau = 0;
    else {
      out.a = out.u = out.d = 0;
      press(ai.eau);
      if (me.grounded) out.j = ai.prev.j && me.state !== 'jumpsquat' ? 0 : 1;
      else out.j = me.vy > 0 ? 1 : 0;
      ai.nav = -1;
      return;
    }
  }
  if (sea) return;
  const mv = out.r ? 1 : out.l ? -1 : 0;
  const near = o && Math.abs(o.x - me.x) < me.reach + 0.6 && Math.abs(o.y - me.y) < 1.6;
  if (me.grounded && me.gnd === 0 && me.state !== 'attack') {
    // On ne suit pas l'adversaire loin dans l'eau : il devra bien revenir
    const ahead = G.far(me.x + mv * 0.9 + me.vx * 0.12);
    if (mv && ahead > (near ? 1.4 : 0.1) && ahead > far) press(far > 0.3 ? G.shore(me.x) : 0);
    else if (!mv && far > 0.4 && !near && !out.a) press(G.shore(me.x));
  } else if (low && !out.a && (ai.nav <= 0) && G.far(me.x + me.vx * 0.25) > 0.2) press(G.shore(me.x));
  if (G.scene.fire && (me.grounded ? me.gnd === 0 : sim.surfaceBelow(me.x, me.y) === 0) && roll(ai, sim, 'feu', Math.floor(sim.frame / 200) * 4 + me.idx, ai.p.avoid + 0.1)) {
    hopOver(ai, me, sim, out, 0, [[G.scene.fire.x, G.scene.fire.hw + me.w * 0.3]]);
  }
}

// Sauter par-dessus ce qui brûle, et ne pas retomber dedans. list : [centre, demi-largeur]
// Il vient de rebondir sur un piquant : il s'en écarte avant tout, au lieu de retomber dessus
function bounceAway(ai, me, out, x, d, vers = 0) {
  if (!me.prick || me.burnT <= 0 || me.grounded || me.state !== 'air' || Math.abs(me.x - x) > d) return false;
  const v = vers || (me.x === x ? Math.sign(me.vx) || 1 : Math.sign(me.x - x));
  out.l = v < 0 ? 1 : 0;
  out.r = v > 0 ? 1 : 0;
  out.a = out.u = out.d = 0;
  return true;
}

// Où l'on retombe si l'on tient cette direction jusqu'au sol
function landX(me, dir, y) {
  let { x, y: h, vx, vy } = me;
  for (let i = 0; i < 120 && h > y; i++) {
    vx = approach(vx, dir * me.c.air, AIR_ACCEL * DT);
    vy = Math.max(vy - me.g * DT, -me.fall);
    x += (vx + me.kx) * DT;
    h += (vy + me.ky) * DT;
  }
  return x;
}

// Planète de Noé, parti pour franchir : on va au bout. Avant, la prudence le ramenait en arrière à la descente, et il
// recommençait le même saut sans fin à côté de la flamme. Trop court : second saut juste avant de toucher.
// Pas chez le Petit Prince : ses sauts flottent, l'ordi y passerait son temps en l'air (test-prince).
function finishLeap(ai, me, sim, out, si, list) {
  const L = ai.over;
  if (!L) return false;
  if ((me.grounded && me.state !== 'jumpsquat' && sim.frame - L.f > 3) || sim.frame - L.f > 90 || me.hitstun > 0 || (ai.nav >= 0 && ai.nav !== si)) {
    ai.over = null;
    return false;
  }
  if (me.grounded) {
    if (me.state !== 'jumpsquat') return false;
  } else if (me.state !== 'air' || out.a) return false;
  out.l = L.dir < 0 ? 1 : 0;
  out.r = L.dir > 0 ? 1 : 0;
  out.u = out.d = 0;
  if (me.grounded) return true;
  const y = sim.stage.surf[si].y;
  const lx = landX(me, L.dir, y);
  const court = list.some(([x, hw]) => (lx - x) * L.dir < hw + 0.12 && (me.x - x) * L.dir < hw + 0.12 && (lx - x) * L.dir > -hw - 0.12);
  if (court && me.vy < 0 && me.y - y < 0.8 && me.jumpsLeft > 0 && !ai.prev.j) out.j = 1;
  return true;
}

function hopOver(ai, me, sim, out, si, list) {
  if (finishLeap(ai, me, sim, out, si, list)) return;
  for (const [x, hw] of list) {
    const dx = x - me.x;
    if (me.grounded) {
      if (me.state === 'jumpsquat' || me.state === 'attack') continue;
      const mv = out.r ? 1 : out.l ? -1 : 0;
      const ahead = mv && dx * mv > 0 && Math.abs(dx) < hw + 0.35 + Math.abs(me.vx) * 0.14;
      const close = hw > 0.68 && Math.abs(dx) < hw + 0.35; // il vient vers nous
      if (!ahead && !close) continue;
      out.a = 0;
      if (!ai.prev.j) {
        out.j = 1;
        ai.leap = mv || (dx > 0 ? -1 : 1);
        ai.leapF = sim.frame;
        ai.over = ahead && sim.space ? { dir: mv, f: sim.frame } : null;
      } else if (ahead) out.l = out.r = 0;
    } else if (me.vy < 3 && me.y - sim.stage.surf[si].y < 3 && Math.abs(dx) < hw + 0.35 && (ai.nav < 0 || ai.nav === si) && !out.a) {
      const dir = Math.abs(dx) > 0.3 ? -Math.sign(dx) : Math.sign(me.vx) || 1;
      out.l = dir < 0 ? 1 : 0;
      out.r = dir > 0 ? 1 : 0;
      if (me.y - sim.stage.surf[si].y < 0.6 && me.vy < 0 && me.jumpsLeft > 0 && !ai.prev.j) out.j = 1;
    }
  }
}

// ---------------------------------------------------------------- Objets
// Tout ce qui suit ne sert que quand des objets sont en jeu : sans objets, l'ordi joue exactement comme avant.

// Portée des lancers vers l'avant [min, max] : la bombe jamais à bout portant (elle nous toucherait aussi)
const THROW_RANGE = { bomb: [2.4, 7], pie: [0, 11], banana: [0, 6], hive: [0, 6], boomerang: [0, 7] };

// Tirage fait une seule fois par objet et par sujet (pour ne pas changer d'avis à chaque image)
function roll(ai, sim, key, id, p) {
  const k = key + id;
  let v = ai.rolls.get(k);
  if (v === undefined) {
    v = p >= 1 ? true : p <= 0 ? false : sim.rng() < p;
    ai.rolls.set(k, v);
  }
  return v;
}

function itemThink(ai, me, opp, sim, out) {
  // Coup de circuit : Frappe tenue jusqu'à la charge complète (et lâchée dès que le coup est interrompu)
  if (ai.holdFull) {
    const m = me.move;
    if (me.state === 'attack' && me.hitlag === 0 && m && m.homerun && me.chargeF < m.charge.max) {
      out.a = 1;
      return true;
    }
    ai.holdFull = 0;
  }
  if (tryCatch(ai, me, sim, out)) return true;
  if (ai.holdA > 0) return false;
  // Au-dessus du vide : on revient d'abord
  if (!me.grounded && sim.surfaceBelow(me.x, me.y) < 0) return false;
  if (me.item) return holdThink(ai, me, opp, sim, out);
  return seekItem(ai, me, opp, sim, out);
}

// Un objet lancé par l'autre arrive à portée de main : Lancer pour l'attraper (si le tirage le veut)
function tryCatch(ai, me, sim, out) {
  if (me.item || ai.prev.t || ai.p.catch <= 0 || !me.canCatch()) return false;
  const cx = me.x;
  const cy = me.y + me.h * 0.55;
  const rr = me.h * 0.5 + 0.45;
  for (const it of sim.items) {
    if (it.state !== 'thrown' || it.owner === me.idx || sim.allies(me, it.owner)) continue;
    const nx = it.x + it.vx / 30;
    const ny = it.y + it.vy / 30;
    if ((nx - cx) ** 2 + (ny - cy) ** 2 > rr * rr) continue;
    if (!roll(ai, sim, 'catch', it.id, ai.p.catch)) continue;
    out.t = 1;
    return true;
  }
  return false;
}

// Surface de l'objet qu'on va chercher (−1 : aucun)
function itemGoalSurf(ai, sim) {
  if (!ai.itemGoal) return -1;
  const it = sim.items.find((i) => i.id === ai.itemGoal);
  if (!it || it.state !== 'ground') {
    ai.itemGoal = 0;
    return -1;
  }
  return it.gnd;
}

// Mains libres : aller chercher un objet par terre s'il est plus près que l'adversaire (ou presque)
function seekItem(ai, me, opp, sim, out) {
  const P = ai.p;
  let it = null;
  if (ai.itemGoal) {
    it = sim.items.find((i) => i.id === ai.itemGoal && i.state === 'ground') || null;
    if (!it || --ai.itemT <= 0) ai.itemGoal = 0;
    if (!ai.itemGoal) it = null;
  }
  if (!it) {
    if (--ai.itemLook > 0) return false;
    ai.itemLook = P.react;
    const od = opp && opp.alive ? Math.hypot(opp.x - me.x, opp.y - me.y) : Infinity;
    let bd = Infinity;
    const S0 = (sim.circuit || sim.nuit)?.D.sur; // hors de portée : trop près de la sortie
    for (const i of sim.items) {
      if (i.state !== 'ground' || i.life > GROUND_LIFE - 50 || (S0 && Math.abs(i.x) > S0)) continue;
      const d = Math.hypot(i.x - me.x, i.y - me.y);
      if (d > od + 3 || d >= bd) continue;
      if (!roll(ai, sim, 'item', i.id, P.items)) continue;
      bd = d;
      it = i;
    }
    if (!it) return false;
    ai.itemGoal = it.id;
    ai.itemT = 360;
  }
  if (!me.grounded || (sim.plage && sim.plage.boarding(ai.level))) return false;
  // L'adversaire est là, à portée : on se bat
  if (opp && opp.hittable() && Math.abs(opp.x - me.x) < me.reach + 0.3 && Math.abs(opp.y - me.y) < 1.5) return false;
  // Sur une autre surface : le chemin est calculé dans thinkMulti
  if (it.gnd !== me.gnd) return false;
  const free = me.state === 'idle' || me.state === 'run' || me.state === 'crouch';
  const dx = it.x - me.x;
  const reach = me.w * 0.5 + 0.45;
  if (Math.abs(dx) < reach) {
    if (free && !ai.prev.a) out.a = 1;
    return true;
  }
  // Freiner à temps pour s'arrêter dessus
  const stop = me.x + (me.vx * Math.abs(me.vx)) / 92;
  if (Math.sign(it.x - stop) === Math.sign(dx) || Math.abs(it.x - stop) > reach) out[dx > 0 ? 'r' : 'l'] = 1;
  return true;
}

// Objet en main : le lancer quand l'adversaire est dans l'axe et à bonne distance
function holdThink(ai, me, opp, sim, out) {
  if (!opp || !opp.alive || !opp.hittable()) return false;
  const it = me.item;
  const D = ITEMS[it.kind];
  const P = ai.p;
  if (ai.throwCd > 0) {
    ai.throwCd--;
    return false;
  }
  const s = me.state;
  if (!(s === 'idle' || s === 'run' || s === 'crouch' || s === 'air')) return false;
  const dx = opp.x - me.x;
  const adx = Math.abs(dx);
  const dy = opp.y + opp.h * 0.5 - (me.y + me.h * 0.6);
  let dir = null;
  if (D.throwable) {
    const [mn0, mx] = THROW_RANGE[it.kind];
    const mn = ai.level < 2 ? 0 : mn0;
    if (Math.abs(dy) < 1.1 && adx >= mn && adx <= mx) dir = 'side';
    else if (dy > 2 && adx < 1.5 && it.kind !== 'bomb') dir = 'u';
    else if (!me.grounded && dy < -2 && adx < 1.2 && it.kind !== 'bomb') dir = 'd';
    // Une bombe qui toucherait l'adversaire ou le décor tout près de nous nous exploserait dessus :
    // on prend du champ (ou on saute par-dessus si on est acculé)
    if (it.kind === 'bomb' && ai.level >= 2) {
      const risky = dir ? bombDanger(sim, me, 'f', Math.sign(dx) || me.facing, opp) : adx < mn && Math.abs(dy) < 1.5;
      if (risky) {
        if (!me.grounded) return false;
        const away = dx > 0 ? -1 : 1;
        const Z = me.ground;
        const room = away > 0 ? Z.R - me.x : me.x - Z.L;
        if (room > 1.2) out[away > 0 ? 'r' : 'l'] = 1;
        else if (!ai.prev.j) {
          out.j = 1;
          out[away > 0 ? 'l' : 'r'] = 1;
        }
        return true;
      }
    }
  } else if (ai.level >= 2 && Math.abs(dy) < 1.1 && adx >= 3 && adx <= 8) {
    // Une arme se garde ; de temps en temps on la jette quand même
    if (--ai.itemLook <= 0) {
      ai.itemLook = P.react * 2;
      if (sim.rng() < 0.08) dir = 'side';
    }
  }
  if (!dir || ai.prev.t) return false;
  out.t = 1;
  if (dir === 'side') out[dx > 0 ? 'r' : 'l'] = 1;
  else out[dir] = 1;
  ai.throwCd = P.react * 2 + 10;
  return true;
}

// Après la décision : pas de bombe à bout portant, éviter les pièges posés
function itemsAfter(ai, me, sim, out) {
  const P = ai.p;
  // Bombe en main : Frappe la lancerait sous notre nez (sauf l'uppercut de retour, qui la garde)
  if (ai.level >= 2 && me.item && me.item.kind === 'bomb' && out.a && !(out.u && !me.grounded)) out.a = 0;
  if (!me.grounded || P.avoid <= 0) return;
  for (const it of sim.items) {
    if (it.state !== 'trap' || it.gnd !== me.gnd) continue;
    const dx = it.x - me.x;
    if (Math.abs(dx) > 3) continue;
    if (!roll(ai, sim, 'avoid', it.id, P.avoid)) continue;
    if (it.kind === 'bomb') {
      if (Math.abs(dx) > 2.6) continue;
      // On s'éloigne ; acculé, on saute par-dessus
      const away = dx > 0 ? -1 : 1;
      const Z = me.ground;
      const room = away > 0 ? Z.R - me.x : me.x - Z.L;
      out.a = 0;
      out.t = 0;
      out.l = 0;
      out.r = 0;
      out.d = 0;
      if (room > 1.2) out[away > 0 ? 'r' : 'l'] = 1;
      else if (!ai.prev.j) {
        out.j = 1;
        out[away > 0 ? 'l' : 'r'] = 1;
      }
      return;
    }
    // Peau de banane : on saute par-dessus si on court vers elle
    const mv = out.r ? 1 : out.l ? -1 : Math.sign(me.vx);
    if (mv && Math.sign(dx) === mv && Math.abs(dx) < 1.4 + Math.abs(me.vx) * 0.12 && !ai.prev.j) out.j = 1;
  }
}
