// Les objets : ce qu'ils sont, leur apparition, leur vol et leurs effets (explosion, crème, peau de banane,
// abeilles, boomerang…). Aucun rendu ici : ce module tourne dans la simulation, donc aussi dans Node
// pour les bancs d'essai. Les coups portés avec une arme en main sont dans moves.js.
//
// Deux familles :
// - ceux qui se lancent : Frappe ou Lancer les jette (bombe, tarte, peau de banane, ruche, boomerang) ;
// - ceux qui se gardent : Frappe frappe avec, Lancer les jette exprès (batte, poêle, baguette, poisson, parapluie).
//
// États d'un objet :
//   fall    il descend du ciel vers la surface tirée à son apparition (il ne touche rien en route)
//   ground  posé sur une surface : on peut le ramasser ; il disparaît au bout de 15 s, en clignotant à la fin
//   held    dans la main d'un combattant
//   thrown  lancé : il touche les combattants
//   loose   il retombe sans danger (une arme qui a déjà touché, un objet qui a rebondi)
//   trap    piège posé : bombe à retardement, peau de banane
//   swarm   l'essaim d'abeilles sorti d'une ruche cassée
//   gone    disparu (retiré de la liste à la fin de l'image)

import { satBox, circleBox, clamp } from './geom.js';
import { lavaAt, inJet, inThorns } from './stages.js';

const DT = 1 / 60;
export const GROUND_LIFE = 900; // 15 s au sol
export const BLINK = 120; // il clignote pendant ses 2 dernières secondes
export const FUSE = 120; // bombe posée : 2 s avant l'explosion
export const BANANA_LIFE = 600; // peau de banane posée : 10 s
export const BAGUETTE_USES = 10;
export const MAX_ITEMS = 3;
const SPAWN_FALL = 7; // vitesse de descente à l'apparition (u/s)
const LOOSE_G = 30;
const BOOM_R = 1.9; // rayon de l'explosion
const BOOMERANG_BACK = 30; // images avant le demi-tour du boomerang

// r : rayon ; spd et arc : vitesse d'un lancer vers l'avant (u/s) ; g : gravité en vol
// self : peut toucher celui qui l'a lancé ; straight : images de vol en ligne droite avant de retomber
// hit : ce que fait une arme lancée exprès
export const ITEMS = {
  bomb: { name: 'Bombe', throwable: true, self: true, r: 0.24, spd: 11, arc: 6, g: 30 },
  pie: { name: 'Tarte à la crème', throwable: true, r: 0.24, spd: 17, arc: 0.4, g: 30, straight: 24 },
  banana: { name: 'Peau de banane', throwable: true, self: true, r: 0.2, spd: 9, arc: 7, g: 30 },
  hive: { name: 'Ruche', throwable: true, r: 0.27, spd: 11, arc: 5, g: 30 },
  boomerang: { name: 'Boomerang', throwable: true, r: 0.3, spd: 15, arc: 0, g: 0 },
  bat: { name: 'Batte', weapon: true, r: 0.22, spd: 13, arc: 4, g: 30, hit: { dmg: 11, ang: 40, bkb: 30, kbg: 75 } },
  pan: { name: 'Poêle', weapon: true, r: 0.24, spd: 13, arc: 4, g: 30, hit: { dmg: 10, ang: 50, bkb: 28, kbg: 70, dizzy: 70 } },
  baguette: { name: 'Baguette', weapon: true, r: 0.2, spd: 15, arc: 3, g: 30, hit: { dmg: 6, ang: 40, bkb: 20, kbg: 50 } },
  fish: { name: 'Poisson', weapon: true, r: 0.22, spd: 13, arc: 4, g: 30, hit: { dmg: 7, ang: 40, bkb: 24, kbg: 60 } },
  umbrella: { name: 'Parapluie', weapon: true, r: 0.22, spd: 12, arc: 4, g: 30, hit: { dmg: 7, ang: 40, bkb: 24, kbg: 60 } },
};
export const ITEM_KINDS = Object.keys(ITEMS);
export const isWeapon = (it) => !!(it && ITEMS[it.kind].weapon);
export const isThrowable = (it) => !!(it && ITEMS[it.kind].throwable);
// Touchable par un objet (pas pendant le gel d'impact d'un autre coup)
const open = (f) => f.hittable() && f.hitlag === 0;

export function addItem(sim, kind, x, y, state = 'ground', gnd = -1) {
  const it = {
    id: ++sim.itemSeq, kind, x, y, px: x, py: y, vx: 0, vy: 0, r: ITEMS[kind].r,
    state, t: 0, life: 0, owner: -1, holder: -1, grace: 0, hitList: [], gnd,
    uses: kind === 'baguette' ? BAGUETTE_USES : 0, fuse: 0, target: -1, sting: 0, pass: 0,
  };
  sim.items.push(it);
  return it;
}

// Tirage dans un sac mélangé : les 10 sortes tombent une fois chacune avant que le sac se remplisse
function nextKind(sim) {
  if (!sim.itemBag.length) {
    const bag = ITEM_KINDS.slice();
    for (let i = bag.length - 1; i > 0; i--) {
      const j = Math.floor(sim.rng() * (i + 1));
      [bag[i], bag[j]] = [bag[j], bag[i]];
    }
    sim.itemBag = bag;
  }
  return sim.itemBag.pop();
}

// Un objet tombe du ciel toutes les 8 à 12 s, sur une surface tirée au hasard (les plus larges plus souvent)
function spawnTick(sim) {
  if (--sim.itemT > 0) return;
  sim.itemT = 480 + Math.floor(sim.rng() * 240);
  if (sim.items.filter((i) => i.state !== 'swarm').length >= MAX_ITEMS) return;
  const S = sim.stage;
  let total = 0;
  for (const s of S.surf) if (!s.hot && !s.off && !s.star && !s.eau && !s.nuage && (!s.mode || s.mode === 'ok')) total += s.R - s.L;
  let pick = sim.rng() * total;
  let s = S.surf[S.surf.length - 1];
  for (const q of S.surf) {
    if (q.off || q.star || q.eau || q.nuage || (q.mode && q.mode !== 'ok')) continue;
    if (q.hot) continue; // pas d'objet sur une plaque que la lave recouvre
    pick -= q.R - q.L;
    if (pick <= 0) {
      s = q;
      break;
    }
  }
  const kind = nextKind(sim);
  let x = s.L + 0.6 + sim.rng() * Math.max(0, s.R - s.L - 1.2);
  if (sim.ronde) x = sim.ronde.itemX(x);
  if (sim.plage) x = sim.plage.itemX(s, x);
  const sur = (S.circuit || S.nuit)?.sur;
  if (sur) x = Math.max(-sur, Math.min(sur, x));
  addItem(sim, kind, x, s.y + 7, 'fall', s.i);
  sim.ev('ispawn', null, { x, y: s.y, kind });
}

// Une image de tous les objets (appelée par Sim.step après les coups)
export function updateItems(sim) {
  if (sim.opts.items) spawnTick(sim);
  const list = sim.items;
  for (let i = 0; i < list.length; i++) {
    const it = list[i];
    if (it.state === 'gone') continue;
    it.px = it.x;
    it.py = it.y;
    it.t++;
    if (it.grace > 0) it.grace--;
    switch (it.state) {
      case 'fall':
        stepFall(sim, it);
        break;
      case 'ground':
        if (++it.life >= GROUND_LIFE) vanish(sim, it);
        break;
      case 'held':
        stepHeld(sim, it);
        break;
      case 'thrown':
        stepThrown(sim, it);
        break;
      case 'loose':
        stepLoose(sim, it);
        break;
      case 'trap':
        stepTrap(sim, it);
        break;
      case 'swarm':
        stepSwarm(sim, it);
        break;
      default:
        break;
    }
    if (it.state !== 'gone' && it.state !== 'held' && outOfBounds(sim, it)) it.state = 'gone';
    // Dans les ronces : perdu
    if (sim.stage.thorns && it.state !== 'gone' && it.state !== 'held' && inThorns(sim.stage, it.x, it.y)) {
      it.state = 'gone';
      sim.ev('rustle', null, { x: it.x, y: it.y });
    }
    if (sim.ronde && (it.state === 'ground' || it.state === 'trap') && sim.ronde.lavaAt(it.x)) {
      it.state = 'gone';
      sim.ev('sizzle', null, { x: it.x, y: it.y });
    }
    // Dans la lave : il grésille et disparaît
    if (sim.stage.lava && it.state !== 'gone' && it.state !== 'held' && it.state !== 'fall' && (it.y < lavaAt(sim.tide, it.x, it.y, sim.frame) || inJet(sim.tide, it.x, it.y, sim.frame))) {
      it.state = 'gone';
      sim.ev('sizzle', null, { x: it.x, y: it.y });
    }
  }
  if (sim.items.some((i) => i.state === 'gone')) sim.items = sim.items.filter((i) => i.state !== 'gone');
}

function outOfBounds(sim, it) {
  const B = sim.stage.blast;
  return it.x < B.L - 3 || it.x > B.R + 3 || it.y < B.B - 3;
}

function stepFall(sim, it) {
  const sy = sim.floor(sim.stage.surf[it.gnd], it.x);
  it.y -= SPAWN_FALL * DT;
  if (it.y - it.r <= sy) {
    it.y = sy + it.r;
    it.state = 'ground';
    it.life = 0;
    sim.ev('iland', null, { x: it.x, y: sy, kind: it.kind, spawn: 1 });
  }
}

// En main : il suit la main (pour l'ordi et les effets ; le rendu l'accroche à la main du modèle)
function stepHeld(sim, it) {
  const f = sim.fighters[it.holder];
  if (!f || f.item !== it) {
    it.state = 'gone';
    return;
  }
  it.x = f.x + f.facing * f.w * 0.45;
  it.y = f.y + f.h * 0.55;
}

// ---------------------------------------------------------------- Vol et rebonds

// Avance l'objet avec la gravité g ; renvoie le contact avec le niveau ({ top, surf, nx, ny }) ou null
function move(sim, it, g) {
  if (sim.ronde) g *= sim.ronde.D.g;
  it.vy = Math.max(it.vy - g * DT, -20);
  const dx = it.vx * DT;
  const dy = it.vy * DT;
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 0.12));
  for (let k = 0; k < n; k++) {
    const y0 = it.y;
    it.x += dx / n;
    it.y += dy / n;
    const c = collide(sim, it, y0);
    if (c) return c;
  }
  return null;
}

function collide(sim, it, y0) {
  const r = it.r;
  const S = sim.stage;
  if (sim.ronde) {
    const gy = sim.ronde.ground(it.x);
    if (it.y - r > gy) return null;
    it.y = gy + r;
    return it.vy > 0.01 ? null : { top: true, surf: 0, nx: 0, ny: 1 };
  }
  for (const b of S.blocks) {
    const h = satBox(b.axes, it.x - r, it.y - r, it.x + r, it.y + r);
    if (!h) continue;
    if (h.ny > 0.7 && it.x >= b.L && it.x <= b.R) {
      if (it.vy > 0.01) {
        it.y += h.d;
        continue;
      }
      it.y = b.top + r;
      return { top: true, surf: b.surf, nx: 0, ny: 1 };
    }
    it.x += h.nx * h.d;
    it.y += h.ny * h.d;
    return { top: false, surf: -1, nx: h.nx, ny: h.ny };
  }
  if (it.vy <= 0) {
    for (const s of S.soft) {
      const sy = s.arc ? sim.floor(s, it.x) : s.y;
      if (y0 - r < sy - 1e-6 - (s.arc ? 0.06 : 0) || it.y - r >= sy || it.x < s.L || it.x > s.R) continue;
      it.y = sy + r;
      return { top: true, surf: s.i, nx: 0, ny: 1 };
    }
  }
  return null;
}

// Rebond sans danger ; posé pour de bon quand il ne rebondit presque plus
function bounce(sim, it, c) {
  if (c.top) {
    if (it.vy < -4) {
      it.vy = -it.vy * 0.3;
      it.vx *= 0.6;
    } else land(sim, it, c.surf);
    return;
  }
  const vn = it.vx * c.nx + it.vy * c.ny;
  if (vn < 0) {
    it.vx -= 1.4 * vn * c.nx;
    it.vy -= 1.4 * vn * c.ny;
  }
}

function land(sim, it, surf) {
  it.state = 'ground';
  it.gnd = surf;
  it.vx = 0;
  it.vy = 0;
  it.life = 0;
  it.owner = -1;
  sim.ev('iland', null, { x: it.x, y: it.y - it.r, kind: it.kind });
}

function stepLoose(sim, it) {
  const c = move(sim, it, LOOSE_G);
  if (c) bounce(sim, it, c);
}

function stepThrown(sim, it) {
  if (it.kind === 'boomerang') return stepBoomerang(sim, it);
  const D = ITEMS[it.kind];
  const c = move(sim, it, D.straight && it.t <= D.straight ? 0 : D.g);
  // Les combattants d'abord : un objet qui touche quelqu'un en arrivant au sol le touche quand même
  if (hitFighters(sim, it)) return;
  if (c) contact(sim, it, c);
}

// L'objet lancé cogne le niveau
function contact(sim, it, c) {
  switch (it.kind) {
    case 'bomb':
      return explode(sim, it);
    case 'pie':
      it.state = 'gone';
      sim.ev('splat', null, { x: it.x, y: it.y, hit: 0 });
      return;
    case 'hive':
      return breakHive(sim, it);
    case 'banana':
      if (c.top) return setTrap(sim, it, c.surf);
      it.vx = -it.vx * 0.3;
      return;
    default:
      // Arme lancée : elle rebondit puis retombe sans danger
      it.state = 'loose';
      it.owner = -1;
      bounce(sim, it, c);
  }
}

// Touche-t-il un combattant ? Renvoie vrai si l'objet s'arrête là.
function hitFighters(sim, it) {
  const self = ITEMS[it.kind].self;
  for (const f of sim.fighters) {
    if (!open(f) || it.hitList.includes(f.idx) || sim.allies(f, it.owner)) continue;
    if (f.idx === it.owner && (!self || it.grace > 0)) continue;
    if (!circleBox(sim.nx(it.x, f.x), it.y, it.r, f.hurtbox())) continue;
    onHit(sim, it, f);
    if (it.state !== 'thrown') return true;
  }
  return false;
}

// Angle d'éjection d'un objet lancé : vers où il allait
function angleOf(it, a) {
  if (it.vy > Math.abs(it.vx)) return 88;
  return it.vx >= 0 ? a : 180 - a;
}

function onHit(sim, it, f) {
  const k = it.kind;
  const by = it.owner;
  const at = { by, kind: k, x: it.x, y: it.y };
  switch (k) {
    case 'bomb':
      return explode(sim, it);
    case 'pie':
      // Peu de dégâts, presque pas de recul, mais de la crème plein la figure et un instant sonné
      sim.itemHit(f, { ...at, dmg: 5, ang: angleOf(it, 60), bkb: 10, kbg: 8, stun: 45, cream: 210 });
      it.state = 'gone';
      sim.ev('splat', f, { x: it.x, y: it.y, hit: 1 });
      return;
    case 'banana':
      if (f.grounded) sim.slip(f, by);
      else sim.itemHit(f, { ...at, dmg: 3, ang: 80, bkb: 18, kbg: 10 });
      it.state = 'gone';
      return;
    case 'hive':
      sim.itemHit(f, { ...at, dmg: 3, ang: angleOf(it, 70), bkb: 14, kbg: 10 });
      return breakHive(sim, it);
    case 'boomerang':
      it.hitList.push(f.idx);
      sim.itemHit(f, { ...at, dmg: 7, ang: angleOf(it, 40), bkb: 26, kbg: 55 });
      return;
    default: {
      // Arme lancée exprès
      const h = ITEMS[k].hit;
      sim.itemHit(f, { ...at, ...h, ang: angleOf(it, h.ang) });
      if (k === 'baguette' && --it.uses <= 0) return crumble(sim, it);
      it.state = 'loose';
      it.owner = -1;
      it.vx = -it.vx * 0.25;
      it.vy = 5;
    }
  }
}

// ---------------------------------------------------------------- Effets

// Explosion : touche tout le monde autour, le lanceur compris ; les bombes voisines sautent aussi
export function explode(sim, it) {
  it.state = 'gone';
  const { y } = it;
  let { x } = it;
  sim.ev('boom', null, { x, y, by: it.owner });
  for (const f of sim.fighters) {
    if (!open(f)) continue;
    x = sim.nx(x, f.x);
    const hb = f.hurtbox();
    if (!circleBox(x, y, BOOM_R, hb)) continue;
    const cx = (hb[0] + hb[2]) / 2;
    sim.itemHit(f, {
      dmg: 16, ang: cx >= x ? 55 : 125, bkb: 45, kbg: 82, by: it.owner, kind: 'bomb',
      x: clamp(x, hb[0], hb[2]), y: clamp(y, hb[1], hb[3]),
    });
  }
  for (const o of sim.items) {
    if (o === it || o.kind !== 'bomb' || o.state === 'held' || o.state === 'gone' || o.state === 'fall') continue;
    if (Math.hypot(sim.nx(o.x, x) - x, o.y - y) > BOOM_R + 0.3) continue;
    if (o.state !== 'trap') {
      o.state = 'trap';
      o.vx = 0;
      o.vy = 0;
      o.fuse = 8;
    } else o.fuse = Math.min(o.fuse, 8);
  }
}

function setTrap(sim, it, surf) {
  it.state = 'trap';
  it.gnd = surf;
  it.vx = 0;
  it.vy = 0;
  it.t = 0;
  if (it.kind === 'bomb') it.fuse = FUSE;
  else it.life = BANANA_LIFE;
  sim.ev('trap', null, { x: it.x, y: it.y - it.r, kind: it.kind });
}

function stepTrap(sim, it) {
  if (it.kind === 'bomb') {
    if (--it.fuse <= 0) explode(sim, it);
    else if (it.fuse % 20 === 0) sim.ev('tick', null, { x: it.x, y: it.y, fuse: it.fuse });
    return;
  }
  if (--it.life <= 0) return vanish(sim, it);
  // Peau de banane : qui marche ou retombe dessus glisse, son lanceur compris
  for (const f of sim.fighters) {
    if (!f.grounded || !open(f) || f.gnd !== it.gnd) continue;
    if (f.state === 'knock' || f.state === 'climb' || f.state === 'hitstun') continue;
    if (f.idx === it.owner && it.grace > 0) continue;
    if (Math.abs(sim.nx(f.x, it.x) - it.x) > f.ecbW / 2 + it.r * 0.6) continue;
    if (!sim.slip(f, it.owner)) continue;
    it.state = 'gone';
    return;
  }
}

function vanish(sim, it) {
  it.state = 'gone';
  sim.ev('ivanish', null, { x: it.x, y: it.y, kind: it.kind });
}

// La baguette s'émiette
export function crumble(sim, it, x = it.x, y = it.y) {
  it.state = 'gone';
  sim.ev('crumbs', null, { x, y });
}

// La ruche casse : l'essaim poursuit le combattant le plus proche (jamais celui qui l'a lancée) pendant 4 s
function breakHive(sim, it) {
  it.state = 'swarm';
  it.t = 0;
  it.life = 240;
  it.vx = 0;
  it.vy = 0;
  it.sting = 20;
  it.target = swarmTarget(sim, it);
  sim.ev('hive', null, { x: it.x, y: it.y });
}

function swarmTarget(sim, it) {
  let best = -1;
  let bd = Infinity;
  for (const f of sim.fighters) {
    if (!f.alive || f.state === 'respawn' || f.idx === it.owner || sim.allies(f, it.owner)) continue;
    const d = Math.hypot(sim.nx(f.x, it.x) - it.x, f.y + f.h * 0.5 - it.y);
    if (d < bd) {
      bd = d;
      best = f.idx;
    }
  }
  return best;
}

function stepSwarm(sim, it) {
  if (--it.life <= 0) {
    it.state = 'gone';
    return;
  }
  let f = sim.fighters[it.target];
  if (!f || !f.alive || f.state === 'respawn') {
    it.target = swarmTarget(sim, it);
    f = sim.fighters[it.target];
  }
  if (!f) {
    // Plus personne à piquer : l'essaim s'en va
    it.life = Math.min(it.life, 30);
    it.y += 2 * DT;
    return;
  }
  const dx = sim.nx(f.x, it.x) - it.x;
  const dy = f.y + f.h * 0.6 - it.y;
  const d = Math.hypot(dx, dy);
  if (d > 0.05) {
    const k = Math.min(1, (6.2 * DT) / d);
    it.x += dx * k;
    it.y += dy * k;
  }
  if (it.sting > 0) it.sting--;
  else if (d < 0.75 && open(f) && sim.itemHit(f, { dmg: 1.5, ang: 90, bkb: 22, kbg: 0, by: it.owner, kind: 'bees', x: it.x, y: it.y })) {
    it.sting = 32;
    sim.ev('sting', f, { x: it.x, y: it.y });
  }
}

// Le boomerang part, ralentit, revient vers son lanceur et touche à l'aller comme au retour.
// Son lanceur le rattrape s'il a les mains libres ; sinon il passe et continue tout droit.
function stepBoomerang(sim, it) {
  const o = sim.fighters[it.owner];
  if (it.t === BOOMERANG_BACK) it.hitList.length = 0;
  if (it.t <= BOOMERANG_BACK) {
    it.vx *= 0.975;
    it.vy *= 0.975;
  } else if (!it.pass) {
    if (!o || !o.alive || o.state === 'respawn') it.pass = 1;
    else {
      const dx = sim.nx(o.x, it.x) - it.x;
      const dy = o.y + o.h * 0.55 - it.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d < o.h * 0.5 + 0.35) {
        if (!o.item && o.canCatch()) {
          o.catchItem(it);
          return;
        }
        it.pass = 1;
      } else {
        it.vx += ((dx / d) * 14 - it.vx) * 0.09;
        it.vy += ((dy / d) * 14 - it.vy) * 0.09;
      }
    }
  }
  if (it.t > 200) {
    it.state = 'loose';
    it.owner = -1;
    return;
  }
  const c = move(sim, it, 0);
  if (c) {
    if (it.t < BOOMERANG_BACK) {
      // Il cogne le décor à l'aller : demi-tour
      it.t = BOOMERANG_BACK;
      it.hitList.length = 0;
    } else {
      it.state = 'loose';
      it.owner = -1;
      bounce(sim, it, c);
      return;
    }
  }
  hitFighters(sim, it);
}

// ---------------------------------------------------------------- Ramasser, lancer, attraper, renvoyer

// L'objet quitte la main de f. d : 'f' devant, 'b' derrière (f s'est déjà retourné), 'u' en l'air,
// 'd' en bas : posé à ses pieds au sol, jeté vers le bas en l'air
export function releaseItem(sim, it, f, d) {
  it.holder = -1;
  it.owner = f.idx;
  it.grace = 14;
  it.hitList.length = 0;
  it.t = 0;
  it.pass = 0;
  if (d === 'd' && f.grounded) {
    const g = f.ground;
    it.x = clamp(f.x + f.facing * (f.ecbW / 2 + it.r + 0.15), g.L + it.r, g.R - it.r);
    it.y = sim.floor(g, it.x) + it.r;
    it.px = it.x;
    it.py = it.y;
    it.vx = 0;
    it.vy = 0;
    if (it.kind === 'bomb' || it.kind === 'banana') {
      setTrap(sim, it, f.gnd);
      it.grace = 40;
      return;
    }
    if (it.kind === 'hive') return breakHive(sim, it);
    land(sim, it, f.gnd);
    return;
  }
  throwFrom(it, f, d);
  it.px = it.x;
  it.py = it.y;
  it.state = 'thrown';
}

// Un coup reçu peut faire lâcher ce qu'on tient : 1 % par point de dégâts du coup, doublé à 100 % de blessures, triplé
// à 200 %. Un petit coup : 3 % quand on est en forme ; un gros : 15 %, puis 30 % à 100 %. Jamais plus d'une fois sur deux.
export const dropChance = (dmg, pct) => Math.min(0.5, dmg * 0.01 * (1 + Math.min(pct, 200) / 100));

export function dropOnHit(sim, f, dmg) {
  const it = f.item;
  if (!it || sim.rng() >= dropChance(dmg, f.pct)) return;
  f.item = null;
  f.setReach();
  it.holder = -1;
  it.owner = -1;
  it.gnd = -1;
  it.hitList.length = 0;
  it.t = 0;
  it.pass = 0;
  // Il saute de la main et retombe tout près, sans blesser personne : le premier qui le ramasse l'a
  it.x = f.x;
  it.y = f.y + f.h * 0.6;
  it.px = it.x;
  it.py = it.y;
  it.vx = (sim.rng() < 0.5 ? -1 : 1) * (1.5 + sim.rng() * 1.5);
  it.vy = 8;
  it.state = 'loose';
  sim.ev('lache', f, { x: it.x, y: it.y, kind: it.kind });
}

// Départ d'un lancer : depuis la main, vers le haut, le bas ou devant (le perso s'est déjà tourné)
function throwFrom(it, f, d) {
  const D = ITEMS[it.kind];
  it.x = f.x + f.facing * f.w * 0.45;
  it.y = f.y + f.h * 0.6;
  if (d === 'u') {
    it.vx = f.vx * 0.3 + f.facing * 0.4;
    it.vy = 15;
  } else if (d === 'd') {
    it.vx = f.vx * 0.3;
    it.vy = -15;
  } else {
    it.vx = f.facing * D.spd + f.vx * 0.3;
    it.vy = D.arc + Math.max(0, f.vy) * 0.2;
  }
}

// Pour l'ordi : simule le lancer de l'objet tenu par f (face : sens du lancer, 1 ou −1) jusqu'au premier
// contact, avec le décor ou avec l'adversaire o (supposé garder sa vitesse). { x, y, t } ou null s'il sort.
// mv : mouvement supposé de l'adversaire { vx, vy, air } (par défaut, celui qu'il a) ;
// en l'air, il retombe au plus sur la surface sous lui.
export function predictThrow(sim, f, d, face = f.facing, o = null, mv = null) {
  const it = f.item;
  const D = ITEMS[it.kind];
  const g = { kind: it.kind, r: it.r, x: 0, y: 0, vx: 0, vy: 0 };
  throwFrom(g, { x: f.x, y: f.y, w: f.w, h: f.h, vx: f.vx, vy: f.vy, facing: face }, d);
  const hb = o && o.alive ? o.hurtbox() : null;
  const m = hb && (mv || { vx: o.vx, vy: o.vy, air: !o.grounded });
  let floor = -Infinity;
  if (hb && m.air) {
    const si = o.grounded ? -1 : sim.surfaceBelow(o.x, o.y);
    floor = o.grounded ? 0 : si >= 0 ? sim.stage.surf[si].y - o.y : -Infinity;
  }
  for (let k = 1; k <= 150; k++) {
    if (move(sim, g, D.straight && k <= D.straight ? 0 : D.g)) return { x: g.x, y: g.y, t: k };
    if (hb) {
      const s = k * DT;
      const ox = m.vx * s;
      const oy = m.air ? Math.max(floor, -3, m.vy * s - 0.5 * o.g * s * s) : 0;
      if (circleBox(g.x, g.y, g.r, [hb[0] + ox, hb[1] + oy, hb[2] + ox, hb[3] + oy])) return { x: g.x, y: g.y, t: k, hit: true };
    }
    if (outOfBounds(sim, g)) return null;
  }
  return null;
}

// Pour l'ordi : une bombe lancée maintenant risque-t-elle d'exploser aussi sur le lanceur ?
// On essaie plusieurs suites : l'adversaire garde son élan, s'arrête, fonce sur nous ou saute.
export function bombDanger(sim, f, d, face, o) {
  const hyps = [null];
  if (o && o.alive) {
    const toward = Math.sign(f.x - o.x) || 1;
    const air = !o.grounded;
    hyps.push({ vx: 0, vy: air ? o.vy : 0, air });
    hyps.push({ vx: toward * (air ? o.c.air : o.c.run), vy: air ? o.vy : 0, air });
    if (o.grounded) hyps.push({ vx: o.vx, vy: o.jumpV, air: true });
  }
  const hb = f.hurtbox();
  for (const mv of hyps) {
    const p = predictThrow(sim, f, d, face, o, mv);
    if (!p) continue;
    const s = p.t * DT;
    const fx = f.vx * s * (f.grounded ? 0.5 : 1);
    if (circleBox(p.x, p.y, BOOM_R + 0.5, [hb[0] + fx, hb[1], hb[2] + fx, hb[3]])) return true;
  }
  return false;
}

// Objet au sol à portée de main
export function nearItem(sim, f) {
  let best = null;
  let bd = Infinity;
  for (const it of sim.items) {
    if (it.state !== 'ground') continue;
    const dx = Math.abs(sim.nx(it.x, f.x) - f.x);
    if (dx > f.w * 0.5 + 0.55 || Math.abs(it.y - it.r - f.y) > 0.4) continue;
    if (dx < bd) {
      bd = dx;
      best = it;
    }
  }
  return best;
}

// Objet lancé qui passe à portée de main (Lancer l'attrape au vol)
export function catchable(sim, f) {
  const cx = f.x;
  const cy = f.y + f.h * 0.55;
  const rr = f.h * 0.5 + 0.45;
  for (const it of sim.items) {
    if (it.state !== 'thrown') continue;
    if ((sim.nx(it.x, cx) - cx) ** 2 + (it.y - cy) ** 2 <= rr * rr) return it;
  }
  return null;
}

// La poêle renvoie les objets lancés qui passent dans sa zone de frappe
export function reflect(sim, a, cx, cy, r) {
  for (const it of sim.items) {
    if (it.state !== 'thrown' || it.owner === a.idx) continue;
    if ((sim.nx(it.x, cx) - cx) ** 2 + (it.y - cy) ** 2 > (r + it.r) ** 2) continue;
    const sp = Math.max(9, Math.hypot(it.vx, it.vy)) * 1.15;
    it.vx = a.facing * sp;
    it.vy = it.kind === 'pie' || it.kind === 'boomerang' ? 0.5 : 4;
    it.owner = a.idx;
    it.grace = 10;
    it.hitList.length = 0;
    if (it.kind === 'boomerang') it.t = 0;
    sim.ev('reflect', a, { x: it.x, y: it.y, kind: it.kind });
  }
}
