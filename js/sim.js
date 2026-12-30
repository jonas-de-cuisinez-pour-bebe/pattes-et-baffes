// Simulation du combat : physique, coups, pourcentages, éjections, vies.
// Aucun rendu ici : ce module tourne aussi dans Node pour les tests (outils/test-sim.mjs).

import { rosterById } from './roster.js';
import { buildMoves, moveReach } from './moves.js';
import { stageById, lavaAt, inJet, inThorns, mushAt, Tide } from './stages.js';
import { Space } from './space.js';
import { Ronde } from './ronde.js';
import { Noel } from './cadeaux.js';
import { Mars } from './mars.js';
import { Jungle } from './jungle.js';
import { Montagne } from './montagne.js';
import { Circuit } from './circuit.js';
import { Piscine } from './piscine.js';
import { Nuit } from './nuit.js';
import { Plage } from './plage.js';
import { Boss } from './boss.js';
import { satBox, circleBox, clamp } from './geom.js';
import { ITEMS, isThrowable, updateItems, releaseItem, nearItem, catchable, reflect, crumble, dropOnHit } from './items.js';

export const FPS = 60;
const DT = 1 / FPS;

const KB_DECEL = 18.4; // le recul ralentit de 18,4 u/s chaque seconde
const KB_SPEED = 0.18; // vitesse d'éjection (u/s) par point de recul
const HITSTUN = 0.4; // images d'étourdissement par point de recul
const TUMBLE_KB = 80; // au-delà, le perso part en vrille
const JUMPSQUAT = 4;
const LAND_LAG = 4;
const GROUND_ACCEL = 70;
const GROUND_FRICTION = 46;
const AIR_ACCEL = 40;
const AIR_FRICTION = 6;
const KB_GROUND_FRICTION = 40;
const DROP_HOLD = 5; // images de Bas maintenu pour passer à travers une plaque
const KNOCK = 26; // images au sol après une chute en vrille
const GLIDE = 2.2; // vitesse de chute sous le parapluie ouvert
const LADDER_REACH = 0.95; // jusqu'où l'on attrape une échelle
const LADDER_UP = 5.8;
const LADDER_DOWN = 6.6;
const DIZZY_CD = 240; // pas de nouvel étourdissement de la poêle pendant 4 s

// Bouclier : il s'use quand on le tient et quand il encaisse, et se refait tout seul. À zéro, il casse : on est sonné.
export const SHIELD = 50;
const SHIELD_DRAIN = 0.2; // par image tenue
const SHIELD_REGEN = 0.14; // par image sans bouclier
const SHIELD_HIT = 1.15; // usure par point de dégât arrêté
const SHIELD_MIN = 6; // images minimum
const SHIELD_LAG = 5; // le temps de le baisser
const PERFECT = 5; // levé si juste avant le coup : rien ne s'use, et l'attaquant reste figé
const BREAK_DIZZY = 150;
// Esquive : bouclier et une direction. Au sol une roulade, en l'air une feinte (une par saut)
const DODGE_LEN = 24;
const DODGE_AIR = 28;
const DODGE_FROM = 3; // à partir de cette image, on ne peut plus être touché…
const DODGE_SAFE = 15; // … pendant autant d'images
const DODGE_SPEED = 9.4;
const DODGE_CD = 58; // images entre deux roulades, la roulade comprise

// t : la touche Lancer (objets), b : le bouclier
const NARGUE = [84, 132]; // durée du 67 et de la danse de l'aura
export const NOINPUT = Object.freeze({ l: 0, r: 0, u: 0, d: 0, a: 0, j: 0, t: 0, b: 0, n: 0, pl: 0, pr: 0, pu: 0, pd: 0, pa: 0, pj: 0, pt: 0, pb: 0, pn: 0 });

const approach = (v, target, step) => (v < target ? Math.min(target, v + step) : Math.max(target, v - step));

// Recul (formule classique du genre) : grandit avec le % de la cible et les dégâts du coup,
// diminue avec le poids.
export function knockback(g, pct, dmg, weight) {
  return g.bkb + (g.kbg / 100) * (18 + 1.4 * (pct / 10 + (pct * dmg) / 20) * (200 / (weight + 100)));
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

class Fighter {
  constructor(sim, idx, cfg) {
    const c = rosterById(cfg.char);
    this.sim = sim;
    this.idx = idx;
    this.team = cfg.team ?? idx; // sans équipes, chacun est la sienne
    this.slot = cfg.slot ?? idx; // d'où il part
    this.c = c;
    this.alt = Number(cfg.alt || 0);
    this.cpu = cfg.cpu || 0;
    this.moves = buildMoves(c);
    this.reach = moveReach(this.moves.side);
    this.reachJab = moveReach(this.moves.jab1);
    this.reachDown = moveReach(this.moves.down);
    this.baseReach = this.reach;
    this.baseReachJab = this.reachJab;
    this.w = c.w;
    this.h = c.h;
    this.ecbW = c.w * 0.62;
    this.ecbH = c.h * 0.9;
    this.weight = c.weight;
    this.g = c.gravity;
    this.fall = c.fall;
    this.ffall = c.fall * 1.6;
    this.jumpV = Math.sqrt(2 * c.gravity * c.jump);
    this.djumpV = Math.sqrt(2 * c.gravity * c.djump);
    this.riseV = Math.sqrt(2 * c.gravity * c.rise);
    const W = sim.stage.ronde || sim.stage.low;
    if (W) {
      // Gravité plus faible : on saute un peu plus haut, et surtout plus longtemps
      this.g *= W.g;
      this.fall *= W.fall;
      this.ffall *= W.fall;
      const k = Math.sqrt(W.g * W.jump);
      this.jumpV *= k;
      this.djumpV *= k;
      this.riseV *= k;
      if (W.weight) this.weight *= W.weight;
    }
    this.vies = cfg.stocks ?? sim.opts.stocks; // au départ
    this.stocks = this.vies;
    this.pct = 0;
    this.stats = { kos: 0, falls: 0, sds: 0, dealt: 0, taken: 0, maxPct: 0 };
    this.in = NOINPUT;
    const [sx, sy] = sim.stage.spawn[this.slot];
    const x = sim.opts.spawnX != null ? (idx === 0 ? -sim.opts.spawnX : sim.opts.spawnX) : sx;
    this.reset(x, sy, this.toCenter(sx), true);
  }

  // Au départ, on regarde vers les autres (les troisième et quatrième : vers le milieu)
  toCenter(x) {
    return this.slot < 2 ? (this.slot === 0 ? 1 : -1) : x < 0 ? 1 : -1;
  }

  reset(x, y, facing, grounded) {
    Object.assign(this, {
      x, y, px: x, py: y, vx: 0, vy: 0, kx: 0, ky: 0, facing, grounded,
      gnd: grounded ? this.sim.surfaceAt(x, y) : -1,
      state: grounded ? 'idle' : 'air', t: 0,
      move: null, mf: 0, hitList: [], chargeF: 0, chargeMul: 1,
      jumpsLeft: this.c.jumps, boostUsed: false, fastFall: false, firstJump: false, jumpCut: false,
      hitlag: 0, hitstun: 0, tumble: false, intang: 0, pend: null,
      ledgeSide: 0, ledgeIdx: -1, ledgeCd: 0, ledgeInv: false, climbAtk: false, climbFrom: null,
      dropT: 0, dropOf: -1,
      bufA: 0, bufJ: 0, djDelay: 0, djT: 99, landLag: 0, respawnT: 0,
      lastHit: -1, lastHitF: -99999, wasLag: false,
      // Objets : celui qu'on tient, la touche Lancer, la poêle (étourdi), la tarte (crème), le parapluie
      item: null, bufT: 0, dizzy: 0, dizzyCd: 0, creamT: 0, gliding: false, throwDir: 'f', knockLen: KNOCK,
      // Volcan : échelle tenue, délai avant de la rattraper, fesses brûlées
      ladder: null, ladderCd: 0, ladderSide: 0, burnT: 0, prick: false, poisonT: 0, poison: null, stuckT: 0, alienCd: 0,
      // Mars : réserve de vol, délais avant de reprendre la fusée ou un coup de soleil
      fuel: 1, flying: false, rideCd: 0, sunCd: 0, rideSide: 1, rideY: 0,
      // Jungle : liane tenue et place dessus, délais avant de la reprendre, enfoncement dans le sable (1 : avalé)
      vine: -1, vineR: 0, vinePush: 0, vineCd: 0, vineOld: 0, sink: 0, sandy: false, zapT: 0,
      // Piscine : souffle qui reste (0 : noyé), tête hors de l'eau, images passées dessous, bulle qui l'emporte, délai avant d'être repris
      souffle: 1, dansEau: false, tete: true, sousT: 0, bulle: null, bulleCd: 0, nargue: 0,
      // Pont des étoiles : voyage en cours, téléporteur d'où l'on vient de sortir, délai avant de repartir
      porte: null, porteDe: -1, porteCd: 0,
      // Bouclier et esquive
      shield: SHIELD, shieldT: 0, dodgeCd: 0, dodgeDir: 0, dodgeAir: false, airDodged: false,
      reach: this.baseReach, reachJab: this.baseReachJab,
    });
  }

  // La portée que l'ordi prend en compte suit l'arme tenue
  setReach() {
    const it = this.item;
    const k = it && ITEMS[it.kind].weapon ? it.kind : null;
    this.reach = k ? moveReach(this.moves[`${k}_side`]) : this.baseReach;
    this.reachJab = k ? moveReach(this.moves[`${k}_jab`]) : this.baseReachJab;
  }

  // Mains libres et disponible pour attraper un objet au vol
  canCatch() {
    const s = this.state;
    return this.hitlag === 0 && (s === 'idle' || s === 'run' || s === 'crouch' || s === 'air' || s === 'land' || s === 'jumpsquat');
  }

  pickUp(it) {
    it.state = 'held';
    it.holder = this.idx;
    it.owner = -1;
    it.vx = 0;
    it.vy = 0;
    this.item = it;
    this.setReach();
    this.bufA = 0;
    this.bufT = 0;
    this.state = 'pickup';
    this.t = 0;
    this.ev('pickup', { kind: it.kind, x: it.x, y: it.y });
  }

  catchItem(it) {
    it.state = 'held';
    it.holder = this.idx;
    it.owner = -1;
    it.vx = 0;
    it.vy = 0;
    it.hitList.length = 0;
    this.item = it;
    this.setReach();
    this.bufT = 0;
    this.ev('catch', { kind: it.kind, x: it.x, y: it.y });
  }

  // Direction d'un lancer : Haut, Bas, derrière (on se retourne) ou devant
  throwDirOf(I, dir) {
    if (I.u) return 'u';
    if (I.d) return 'd';
    return dir === -this.facing ? 'b' : 'f';
  }

  throwItem(d) {
    const it = this.item;
    this.throwDir = d;
    if (d === 'b') {
      this.facing = -this.facing;
      d = 'f';
    }
    this.item = null;
    this.setReach();
    this.bufA = 0;
    this.bufJ = 0;
    this.bufT = 0;
    this.djDelay = 0;
    this.move = null;
    this.state = 'throw';
    this.t = 0;
    releaseItem(this.sim, it, this, d);
    this.ev('throw', { kind: it.kind, d: this.throwDir });
  }

  // Lancer : jeter l'objet tenu, sinon attraper celui qui arrive, sinon ramasser celui qui est par terre
  useThrowKey(I, dir) {
    if (this.item) {
      this.throwItem(this.throwDirOf(I, dir));
      return true;
    }
    const c = catchable(this.sim, this);
    if (c && this.canCatch()) {
      this.catchItem(c);
      return true;
    }
    if (this.grounded) {
      const g = nearItem(this.sim, this);
      if (g) {
        this.pickUp(g);
        return true;
      }
    }
    return false;
  }

  // La surface sous les pieds (dessus d'un bloc ou plaque), quand on est au sol
  get ground() {
    return this.sim.stage.surf[this.gnd];
  }

  // Hauteur du sol sous les pieds
  get groundY() {
    return this.sim.floor(this.ground, this.x);
  }

  get alive() {
    return this.state !== 'dead' && this.state !== 'out';
  }

  hittable() {
    return this.alive && this.state !== 'respawn' && this.intang <= 0;
  }

  hurtbox() {
    let w = this.w;
    let h = this.h;
    if (this.state === 'crouch') h *= 0.68;
    if (this.state === 'knock') {
      h = this.w * 0.6;
      w = this.h * 0.9;
    }
    if (this.sink > 0) h *= 1 - 0.7 * this.sink; // enfoncé dans le sable
    return [this.x - w / 2, this.y, this.x + w / 2, this.y + h];
  }

  setState(s) {
    if (this.state !== s) {
      this.state = s;
      this.t = 0;
    }
  }

  ev(type, data) {
    this.sim.ev(type, this, data);
  }

  update(I) {
    this.px = this.x;
    this.py = this.y;
    // Attrapé par l'extraterrestre : plus aucune touche ne répond
    if (this.stuckT > 0) {
      I = NOINPUT;
      this.bufA = this.bufJ = this.bufT = 0;
      if (--this.stuckT === 0) this.unstick();
    }
    this.in = I;
    if (this.state === 'out') return;
    if (this.state === 'dead') {
      if (--this.respawnT <= 0) this.respawn();
      return;
    }
    if (I.pa) this.bufA = 7;
    else if (this.bufA > 0) this.bufA--;
    if (I.pj) this.bufJ = 5;
    else if (this.bufJ > 0) this.bufJ--;
    if (I.pt) this.bufT = 6;
    else if (this.bufT > 0) this.bufT--;
    if (this.hitlag > 0) {
      this.hitlag--;
      if (this.zapT > 0) this.zapT--;
      if (this.hitlag === 0 && this.pend) this.launch();
      return;
    }
    if (this.dizzy > 0) this.dizzy--;
    if (this.dizzyCd > 0) this.dizzyCd--;
    if (this.creamT > 0) this.creamT--;
    if (this.intang > 0 && this.intang < 9000) this.intang--;
    if (this.ledgeCd > 0) this.ledgeCd--;
    if (this.dropT > 0) this.dropT--;
    if (this.ladderCd > 0) this.ladderCd--;
    if (this.burnT > 0) this.burnT--;
    if (this.poisonT > 0) this.poisoned();
    if (this.alienCd > 0) this.alienCd--;
    if (this.dodgeCd > 0) this.dodgeCd--;
    if (this.state !== 'shield' && this.shield < SHIELD) this.shield = Math.min(SHIELD, this.shield + SHIELD_REGEN);
    this.djT++;
    this.t++;
    if (this.state === 'respawn') return this.stRespawn(I);
    if (this.state === 'ledge') return this.stLedge(I);
    if (this.state === 'climb') return this.stClimb();
    if (this.state === 'ride') return this.sim.mars.ride(this, I);
    if (this.state === 'croc') return; // dans la bouche du poisson
    if (this.state === 'bulle') return this.sim.piscine.voyage(this);
    if (this.state === 'porte') return this.sim.nuit.voyage(this);
    if (this.state === 'ladder' && this.stLadder(I)) return;
    if (this.state === 'vine' && this.sim.jungle.hang(this, I)) return;
    this.act(I);
    if (this.state === 'ladder') return;
    this.physics(I);
  }

  // ---- Décisions selon l'état et les touches ----
  act(I) {
    const dir = (I.r ? 1 : 0) - (I.l ? 1 : 0);
    if (this.state === 'hitstun') {
      if (--this.hitstun > 0) return;
      this.state = this.grounded ? 'idle' : 'air';
      this.t = 0;
    }
    if (this.state === 'attack') return this.stepMove(I);
    if (this.state === 'cast' || this.state === 'roar') return; // un boss prépare son coup, ou rugit (boss.js)
    if (this.state === 'dodge' && this.stDodge()) return;
    if (this.state === 'shield' && this.stShield(I, dir)) return;
    if (this.state === 'nargue' && this.stNargue(I)) return;
    if (this.state === 'land') {
      if (this.t < this.landLag) return;
      this.setState('idle');
    }
    if (this.state === 'knock') {
      if (this.t < this.knockLen) return;
      this.setState('idle');
      this.intang = Math.max(this.intang, 12);
    }
    // Objets : le temps de ramasser ou de lancer, puis l'étourdissement de la poêle une fois au sol
    if (this.state === 'pickup' || this.state === 'throw') {
      if (this.t < (this.state === 'pickup' ? 6 : this.grounded ? 12 : 10)) return;
      this.setState(this.grounded ? 'idle' : 'air');
    }
    if ((this.dizzy > 0 || this.stuckT > 0) && this.grounded) {
      const s = this.state;
      if (s === 'idle' || s === 'run' || s === 'crouch' || s === 'dizzy') {
        if (s !== 'dizzy') this.ev('dizzy');
        this.setState('dizzy');
        return;
      }
    }
    if (this.state === 'dizzy') this.setState(this.grounded ? 'idle' : 'air');
    if (this.sim.stage.ladders && this.tryLadder(I)) return;
    if (this.state === 'jumpsquat') {
      // Haut + Frappe pendant l'élan du saut = coup vers le haut au sol (ou lancer vers le haut)
      if (this.bufA > 0 && I.u) {
        this.bufA = 0;
        this.bufJ = 0;
        if (isThrowable(this.item)) return this.throwItem('u');
        return this.startMove('up');
      }
      if (this.bufT > 0 && this.item) return this.throwItem(this.throwDirOf(I, dir));
      if (this.t >= JUMPSQUAT) this.takeoff(dir);
      return;
    }
    if (this.grounded) {
      // La touche tenue attend la fin du geste demandé (frapper, sauter ou lancer depuis le bouclier)
      if (I.b && this.shield > 4 && !(this.bufA > 0 || this.bufJ > 0 || this.bufT > 0)) {
        if (dir && I.pb && this.dodgeCd <= 0) return this.startDodge(dir);
        this.setState('shield');
        this.shieldT = 0;
        this.ev('shield');
        return;
      }
      if (this.bufT > 0 && this.useThrowKey(I, dir)) return;
      if (I.pn && !(this.bufA > 0 || this.bufJ > 0)) {
        this.nargue = I.d || I.n === 2 ? 1 : 0; // 2 : le bas de la croix d'une manette
        this.setState('nargue');
        this.ev('nargue', { k: this.nargue });
        return;
      }
      if (this.bufA > 0) {
        this.bufA = 0;
        this.bufJ = 0;
        return this.groundAttack(I, dir);
      }
      if (this.bufJ > 0) {
        this.bufJ = 0;
        this.setState('jumpsquat');
        return;
      }
      if (I.d) {
        this.setState('crouch');
        // Bas maintenu sur une plaque : on passe à travers (un Bas bref reste un accroupi ou un coup bas)
        if (this.ground.soft && !this.ground.fixe && this.t >= DROP_HOLD) this.dropThrough();
      } else if (dir) {
        this.facing = dir;
        this.setState('run');
      } else this.setState('idle');
      return;
    }
    // En l'air
    if (I.pb && !this.airDodged) return this.startDodge(dir);
    if (this.bufT > 0 && this.useThrowKey(I, dir)) return;
    if (this.djDelay > 0) {
      if (this.bufA > 0) {
        this.djDelay = 0;
        this.bufA = 0;
        return this.airAttack(I, dir);
      }
      if (--this.djDelay === 0) this.doubleJump(dir);
    }
    if (this.bufA > 0) {
      this.bufA = 0;
      this.bufJ = 0;
      return this.airAttack(I, dir);
    }
    if (this.bufJ > 0 && this.jumpsLeft > 0 && this.djDelay === 0) {
      this.bufJ = 0;
      // Laisse 3 images pour transformer « Haut » en uppercut si Frappe suit aussitôt
      if (I.u) this.djDelay = 3;
      else this.doubleJump(dir);
    }
    if (this.state !== 'air') this.setState('air');
  }

  // ---- Narguer : le 67, ou la danse de l'aura avec Bas. Aucun effet sur le combat ; toute autre touche l'arrête aussitôt.
  // Renvoie faux quand c'est fini
  stNargue(I) {
    const autre = I.pl || I.pr || I.pu || I.pd || I.b || this.bufA > 0 || this.bufJ > 0 || this.bufT > 0 || this.dizzy > 0 || this.stuckT > 0;
    if (this.grounded && !autre && this.t < NARGUE[this.nargue]) return true;
    this.setState(this.grounded ? 'idle' : 'air');
    return false;
  }

  // ---- Bouclier et esquive ----
  // Renvoie faux quand on en sort en faisant autre chose dans la même image
  stShield(I, dir) {
    if (!this.grounded) {
      this.setState('air');
      return false;
    }
    if (this.shieldT > 0) { // le choc du coup arrêté
      this.shieldT--;
      return true;
    }
    this.shield -= SHIELD_DRAIN;
    if (this.shield <= 0) {
      this.breakShield();
      return true;
    }
    if (dir && this.dodgeCd <= 0) {
      this.startDodge(dir);
      return true;
    }
    if (this.bufA > 0 || this.bufJ > 0 || this.bufT > 0) {
      this.setState('idle');
      return false;
    }
    if (!I.b && this.t >= SHIELD_MIN) {
      this.landLag = SHIELD_LAG;
      this.setState('land');
    }
    return true;
  }

  startDodge(dir) {
    this.state = 'dodge';
    this.t = 0;
    this.dodgeDir = dir;
    this.dodgeAir = !this.grounded;
    this.bufA = this.bufJ = this.bufT = 0;
    this.djDelay = 0;
    if (this.dodgeAir) {
      this.airDodged = true;
      this.fastFall = false;
      this.vy = Math.max(this.vy, -3);
      if (dir) this.vx = dir * this.c.air;
    } else {
      this.dodgeCd = DODGE_CD;
      this.facing = dir;
    }
    this.ev('dodge', { air: this.dodgeAir ? 1 : 0 });
  }

  stDodge() {
    if (!this.dodgeAir && !this.grounded) { // le sol s'est dérobé
      this.setState('air');
      return false;
    }
    if (this.t === DODGE_FROM) this.intang = Math.max(this.intang, DODGE_SAFE);
    if (!this.dodgeAir && this.t >= DODGE_FROM && this.t < DODGE_FROM + DODGE_SAFE) this.vx = this.dodgeDir * DODGE_SPEED;
    if (this.t < (this.dodgeAir ? DODGE_AIR : DODGE_LEN)) return true;
    // Au bout de la roulade, on se retrouve face à celui qu'on vient de passer
    if (!this.dodgeAir) this.facing = -this.dodgeDir;
    this.setState(this.grounded ? 'idle' : 'air');
    return false;
  }

  breakShield() {
    this.shield = SHIELD * 0.5;
    this.shieldT = 0;
    this.setState('idle');
    this.dizzy = BREAK_DIZZY;
    this.dizzyCd = DIZZY_CD;
    this.ev('sbreak', { x: this.x, y: this.y + this.h / 2 });
  }

  takeoff(dir) {
    const gy = this.groundY;
    this.grounded = false;
    this.gnd = -1;
    this.setState('air');
    this.vy = this.jumpV;
    this.vx = clamp(this.vx + dir * 1.2, -this.c.air * 1.15, this.c.air * 1.15);
    this.jumpsLeft = this.c.jumps - 1;
    this.firstJump = true;
    this.jumpCut = false;
    this.fastFall = false;
    this.y = gy + 0.001;
    this.ev('jump', { ground: 1 });
  }

  // Descendre à travers la plaque sous ses pieds
  dropThrough() {
    this.dropOf = this.gnd;
    this.dropT = 14;
    this.grounded = false;
    this.gnd = -1;
    this.y -= 0.02;
    this.vy = -1.5;
    this.jumpsLeft = Math.min(this.jumpsLeft, this.c.jumps - 1);
    this.firstJump = false;
    this.setState('air');
    this.ev('drop');
  }

  doubleJump(dir) {
    if (this.jumpsLeft <= 0) return;
    this.jumpsLeft--;
    this.vy = this.djumpV;
    this.ky = Math.max(0, this.ky);
    this.vx = dir * this.c.air;
    this.fastFall = false;
    this.firstJump = false;
    this.djT = 0;
    this.setState('air');
    this.ev('djump');
  }

  // Avec un objet : Frappe ramasse ce qui est par terre (mains libres), jette un objet à lancer,
  // ou frappe avec l'arme tenue (neutre et côté ; Haut et Bas restent les coups de l'animal)
  groundAttack(I, dir) {
    const it = this.item;
    if (!it && !I.u && !I.d && this.sim.items.length) {
      const g = nearItem(this.sim, this);
      if (g) return this.pickUp(g);
    }
    if (isThrowable(it)) return this.throwItem(this.throwDirOf(I, dir));
    if (I.u) return this.startMove('up');
    if (I.d) return this.startMove('down');
    if (dir) {
      this.facing = dir;
      return this.startMove(it ? `${it.kind}_side` : 'side');
    }
    return this.startMove(it ? `${it.kind}_jab` : 'jab1');
  }

  // En l'air, Haut + Frappe reste toujours l'uppercut qui fait revenir, objet en main ou pas
  airAttack(I, dir) {
    const it = this.item;
    if (I.u) return this.startMove('uair');
    if (isThrowable(it)) return this.throwItem(this.throwDirOf(I, dir));
    if (I.d) return this.startMove('dair');
    if (dir === -this.facing) return this.startMove('bair');
    if (it) return this.startMove(`${it.kind}_fair`);
    if (dir === this.facing) return this.startMove('fair');
    return this.startMove('nair');
  }

  startMove(key) {
    this.atkN = (this.atkN || 0) + 1; // pour l'ordi : il ne décide qu'une fois par coup
    const m = this.moves[key];
    this.move = m;
    this.mf = 0;
    this.hitList.length = 0;
    this.chargeF = 0;
    this.chargeMul = 1;
    this.state = 'attack';
    this.t = 0;
  }

  stepMove(I) {
    const m = this.move;
    // Garder Frappe enfoncé charge les coups au sol (jusqu'à +40 % de dégâts)
    if (m.charge && this.mf === m.charge.at && I.a && this.chargeF < m.charge.max) {
      if (this.chargeF === 0) this.ev('charge');
      this.chargeF++;
      this.chargeMul = 1 + (0.4 * this.chargeF) / m.charge.max;
      if (m.homerun && this.chargeF === m.charge.max) this.ev('fullcharge');
      return;
    }
    this.mf++;
    if (m.rise && this.mf === m.rise && !this.boostUsed) {
      this.vy = this.riseV;
      this.ky = Math.max(0, this.ky);
      this.vx = this.vx * 0.5 + this.facing * 1.5;
      this.boostUsed = true;
      this.fastFall = false;
      this.ev('rise');
    }
    if (m.lunge && this.mf >= m.lunge[0] && this.mf <= m.lunge[1]) this.vx = this.facing * m.lunge[2];
    if (this.mf === m.first) this.ev('swing', { heavy: m.charge ? 1 : 0, air: m.air ? 1 : 0 });
    if (m.next && this.bufA > 0 && this.mf >= m.link && !(m.weapon && !this.item)) {
      this.bufA = 0;
      return this.startMove(m.next);
    }
    if (this.mf >= m.total) {
      this.move = null;
      this.state = this.grounded ? 'idle' : 'air';
      this.t = 0;
    }
  }

  // ---- Physique ----
  physics(I) {
    const dir = (I.r ? 1 : 0) - (I.l ? 1 : 0);
    const st = this.state;
    if (this.grounded) {
      if (st === 'run') this.vx = approach(this.vx, dir * this.c.run, GROUND_ACCEL * DT);
      else if (!(st === 'attack' && this.move.lunge && this.mf >= this.move.lunge[0] && this.mf <= this.move.lunge[1]))
        this.vx = approach(this.vx, 0, GROUND_FRICTION * DT);
      this.kx = approach(this.kx, 0, KB_GROUND_FRICTION * DT);
      this.ky = 0;
      this.vy = 0;
      const g = this.ground;
      let nx = this.x + (this.vx + this.kx) * DT;
      // Un mur au bout (le pied de la tour) arrête la course
      const hw = this.ecbW / 2;
      if (g.wallR && nx > g.R - hw) {
        nx = g.R - hw;
        this.vx = Math.min(this.vx, 0);
        this.kx = Math.min(this.kx, 0);
      } else if (g.wallL && nx < g.L + hw) {
        nx = g.L + hw;
        this.vx = Math.max(this.vx, 0);
        this.kx = Math.max(this.kx, 0);
      }
      const suite = this.sim.piscine && (nx < g.L || nx > g.R) && this.sim.piscine.suite(g, nx);
      if (suite) this.gnd = suite.i;
      else if (nx < g.L || nx > g.R) {
        // Pas de chute pendant une attaque, un atterrissage ou au sol
        if (st === 'attack' || st === 'land' || st === 'jumpsquat' || st === 'knock' || st === 'pickup' || st === 'throw' || st === 'dizzy' || st === 'shield' || st === 'dodge' || st === 'cast' || st === 'roar') {
          nx = clamp(nx, g.L, g.R);
          this.vx = 0;
          this.kx = 0;
        } else {
          this.x = nx;
          this.grounded = false;
          this.gnd = -1;
          this.jumpsLeft = Math.min(this.jumpsLeft, this.c.jumps - 1);
          this.firstJump = false;
          if (st !== 'hitstun') this.setState('air');
          return;
        }
      }
      this.x = nx;
      this.y = this.sim.floor(suite || g, nx);
      return;
    }
    // En l'air
    const canDrift = st === 'air' || st === 'attack' || st === 'throw' || st === 'dodge';
    if (canDrift && dir) this.vx = approach(this.vx, dir * this.c.air, AIR_ACCEL * DT);
    else this.vx = approach(this.vx, 0, AIR_FRICTION * DT);
    this.vy -= this.g * DT;
    if (st !== 'hitstun' && I.pd && this.vy < 2 && !this.fastFall) {
      this.fastFall = true;
      this.ev('ffall');
    }
    const maxF = this.fastFall ? this.ffall : this.fall;
    if (this.fastFall) this.vy = -maxF;
    else if (this.vy < -maxF) this.vy = -maxF;
    // Parapluie ouvert : Haut maintenu en tombant, on descend en planant
    if (this.item) {
      this.gliding = this.item.kind === 'umbrella' && st === 'air' && !!I.u && this.vy <= 0;
      if (this.gliding) {
        this.fastFall = false;
        if (this.vy < -GLIDE) this.vy = -GLIDE;
      }
    } else this.gliding = false;
    if (this.sim.mars) this.sim.mars.fly(this, I);
    if (this.sim.piscine) this.sim.piscine.nage(this, I);
    // Saut court : relâcher la touche pendant la montée coupe le saut
    if (this.firstJump && !this.jumpCut && this.vy > 0 && !I.j && st === 'air') {
      this.vy *= 0.65;
      this.jumpCut = true;
    }
    const sp = Math.hypot(this.kx, this.ky);
    if (sp > 0) {
      const ns = Math.max(0, sp - KB_DECEL * DT);
      this.kx *= ns / sp;
      this.ky *= ns / sp;
    }
    this.moveCollide((this.vx + this.kx) * DT, (this.vy + this.ky) * DT);
    if (!this.grounded) this.checkLedge();
  }

  // Sur la planète ronde : on tourne autour, et on retombe toujours sur le sol
  moveRound(dx, dy) {
    const W = this.sim.ronde;
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 0.18));
    for (let i = 0; i < n; i++) {
      W.glide(this, DT / n);
      const gy = W.ground(this.x);
      if (this.y > gy) continue;
      this.y = gy;
      if (this.vy + this.ky <= 0.01 && this.land(0)) return;
    }
  }

  moveCollide(dx, dy) {
    if (this.sim.ronde) return this.moveRound(dx, dy);
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 0.18));
    for (let i = 0; i < n; i++) {
      const y0 = this.y;
      this.x += dx / n;
      if (!this.grounded) this.y += dy / n;
      if (this.collideStage()) return;
      if (this.collidePlates(y0)) return;
    }
  }

  // Renvoie vrai si le perso vient d'atterrir sur un bloc
  collideStage() {
    const hw = this.ecbW / 2;
    const B = this.sim.stage.blocks;
    for (let bi = 0; bi < B.length; bi++) {
      const blk = B[bi];
      const r = satBox(blk.axes, this.x - hw, this.y, this.x + hw, this.y + this.ecbH);
      if (!r) continue;
      const { d, nx, ny } = r;
      if (ny > 0.7) {
        if (this.x < blk.L || this.x > blk.R) {
          // Le centre est déjà hors du bloc : on glisse le long du bord
          if (this.x > (blk.L + blk.R) / 2) this.x = Math.max(this.x, blk.R + hw + 0.001);
          else this.x = Math.min(this.x, blk.L - hw - 0.001);
          continue;
        }
        const vyT = this.vy + this.ky;
        if (vyT > 0.01) {
          this.y += d;
          continue;
        }
        this.y = blk.top;
        return this.land(blk.surf);
      }
      this.x += nx * d;
      this.y += ny * d;
      const kn = this.kx * nx + this.ky * ny;
      const sn = this.vx * nx + this.vy * ny;
      if (kn + sn < 0) {
        const fast = this.state === 'hitstun' && this.tumble && Math.hypot(this.vx + this.kx, this.vy + this.ky) > 9;
        if (fast) {
          this.kx = (this.kx - 2 * kn * nx) * 0.6;
          this.ky = (this.ky - 2 * kn * ny) * 0.6;
          this.ev('bounce', { x: this.x - nx * hw, y: this.y + this.ecbH / 2 });
        } else if (kn < 0) {
          this.kx -= kn * nx;
          this.ky -= kn * ny;
        }
        if (sn < 0) {
          this.vx -= sn * nx;
          this.vy -= sn * ny;
        }
      }
    }
    return false;
  }

  // Plaques : on les traverse en montant, on retombe dessus en descendant
  collidePlates(y0) {
    if (this.vy + this.ky > 0) return false;
    if (this.sim.stage.mushrooms && this.hitMush(y0)) return true;
    for (const s of this.sim.stage.soft) {
      const sy = s.arc ? this.sim.floor(s, this.x) : s.y;
      if (y0 < sy - 1e-6 - (s.dy > 0 ? s.dy : 0) - (s.arc ? 0.06 : 0) || this.y >= sy || this.x < s.L || this.x > s.R) continue;
      if (this.dropT > 0 && this.dropOf === s.i) continue;
      this.y = sy;
      return this.land(s.i);
    }
    return false;
  }

  land(si) {
    const s = this.sim.stage.surf[si];
    const sy = this.sim.floor(s, this.x);
    const vyT = this.vy + this.ky;
    if (this.state === 'hitstun' && this.tumble) {
      if (vyT < -9) {
        // Rebond au sol après un gros coup
        this.ky = Math.abs(this.ky) * 0.5 + 2;
        this.vy = 0;
        this.y = sy + 0.01;
        this.ev('bounce', { x: this.x, y: sy });
        return false;
      }
      this.gnd = si;
      this.grounded = true;
      this.vy = 0;
      this.ky = 0;
      this.kx *= 0.4;
      this.resetAir();
      this.hitstun = 0;
      this.tumble = false;
      this.knockLen = KNOCK;
      this.setState('knock');
      this.ev('land', { hard: 1 });
      return true;
    }
    this.gnd = si;
    this.grounded = true;
    this.vy = 0;
    this.ky = 0;
    this.resetAir();
    if (this.state === 'attack' && this.move && this.move.air) {
      this.landLag = this.move.landLag || LAND_LAG;
      this.move = null;
      this.state = 'land';
      this.t = 0;
    } else if (this.state !== 'hitstun') {
      this.landLag = LAND_LAG;
      this.state = 'land';
      this.t = 0;
    }
    this.ev('land');
    return true;
  }

  resetAir() {
    this.airDodged = false;
    this.jumpsLeft = this.c.jumps;
    this.boostUsed = false;
    this.fastFall = false;
    this.ledgeInv = false;
    this.firstJump = false;
    this.djDelay = 0;
    this.fuel = 1;
  }

  // ---- Bords ----
  checkLedge() {
    if (this.state !== 'air' || this.ledgeCd > 0) return;
    if (this.vy + this.ky > 1) return;
    const L = this.sim.stage.ledges;
    for (let i = 0; i < L.length; i++) {
      const lg = L[i];
      if (this.y > lg.y - 0.15) continue;
      const handY = this.y + this.h * 0.88 - lg.y;
      if (handY < -0.45 || handY > 0.8) continue;
      const dx = (this.x - lg.x) * lg.side;
      if (dx > -0.25 && dx < this.w * 0.5 + 0.75) {
        if (this.sim.fighters.some((o) => o !== this && o.state === 'ledge' && o.ledgeIdx === i)) continue;
        this.grabLedge(i);
        return;
      }
    }
  }

  get ledge() {
    return this.sim.stage.ledges[this.ledgeIdx];
  }

  grabLedge(i) {
    const lg = this.sim.stage.ledges[i];
    const side = lg.side;
    this.state = 'ledge';
    this.t = 0;
    this.ledgeIdx = i;
    this.ledgeSide = side;
    this.facing = -side;
    this.x = lg.x + side * this.w * 0.42;
    this.y = lg.y - this.h * 0.86;
    this.vx = this.vy = this.kx = this.ky = 0;
    this.fastFall = false;
    this.jumpsLeft = this.c.jumps - 1;
    this.boostUsed = false;
    if (!this.ledgeInv) {
      this.intang = Math.max(this.intang, 50);
      this.ledgeInv = true;
    }
    this.ev('ledge');
  }

  stLedge(I) {
    const side = this.ledgeSide;
    const toward = side > 0 ? I.l : I.r;
    const away = side > 0 ? I.r : I.l;
    if (this.t > 210) return this.dropLedge();
    if (this.t < 8) return;
    if (this.bufA > 0) {
      this.bufA = 0;
      return this.startClimb(true);
    }
    if (this.bufJ > 0) {
      this.bufJ = 0;
      return this.ledgeJump();
    }
    if (toward) return this.startClimb(false);
    if (I.d || away) this.dropLedge();
  }

  dropLedge() {
    const side = this.ledgeSide;
    this.state = 'air';
    this.t = 0;
    this.ledgeCd = 30;
    this.x += side * 0.15;
    this.vy = 0;
  }

  ledgeJump() {
    const side = this.ledgeSide;
    const ex = this.ledge.x;
    this.state = 'air';
    this.t = 0;
    this.ledgeCd = 20;
    this.x = ex + side * (this.ecbW / 2 + 0.02);
    this.vy = this.jumpV * 1.05;
    this.vx = -side * 3;
    this.firstJump = false;
    this.ev('jump');
  }

  startClimb(atk) {
    this.state = 'climb';
    this.t = 0;
    this.climbAtk = atk;
    this.climbFrom = { x: this.x, y: this.y };
    this.intang = Math.max(this.intang, 24);
  }

  stClimb() {
    const D = 22;
    const side = this.ledgeSide;
    const lg = this.ledge;
    const k = Math.min(1, this.t / D);
    const tx = lg.x - side * 0.55;
    this.y = this.climbFrom.y + (lg.y - this.climbFrom.y) * Math.min(1, k * 1.6);
    this.x = this.climbFrom.x + (tx - this.climbFrom.x) * Math.max(0, (k - 0.35) / 0.65);
    if (this.t >= D) {
      this.x = tx;
      this.y = lg.y;
      this.gnd = lg.surf;
      this.grounded = true;
      this.resetAir();
      if (this.climbAtk) this.startMove('ledgeatk');
      else this.setState('idle');
    }
  }

  // ---- Échelles : Haut à côté = on monte, Bas = on descend, Frappe = on lâche ----
  tryLadder(I) {
    if (this.ladderCd > 0 || this.bufA > 0 || this.bufT > 0) return false;
    for (const L of this.sim.stage.ladders) {
      if (Math.abs(this.x - L.x) > LADDER_REACH) continue;
      if (this.grounded && this.gnd === L.top) {
        // Debout tout en haut : Bas maintenu fait descendre par l'échelle
        if (I.d && this.state === 'crouch' && this.t >= DROP_HOLD) return this.grabLadder(L, L.y1 - 0.1);
      } else if (I.u && this.y > L.y0 - 0.4 && this.y < L.y1 - 0.15) return this.grabLadder(L, Math.max(this.y, L.y0));
    }
    return false;
  }

  grabLadder(L, y) {
    this.ladder = L;
    this.ladderSide = 0;
    this.grounded = false;
    this.gnd = -1;
    this.y = y;
    this.vx = this.vy = this.kx = this.ky = 0;
    this.bufJ = 0;
    this.gliding = false;
    this.resetAir();
    this.setState('ladder');
    this.ev('ladder');
    return true;
  }

  leaveLadder(vx, vy) {
    this.setState('air');
    this.ladder = null;
    this.ladderCd = 16;
    this.vx = vx;
    this.vy = vy;
    this.jumpsLeft = this.c.jumps - 1;
  }

  // Renvoie faux si l'on vient de lâcher l'échelle pour frapper ou lancer : le coup part dans la même image
  stLadder(I) {
    const L = this.ladder;
    const dir = (I.r ? 1 : 0) - (I.l ? 1 : 0);
    if (this.bufA > 0 || this.bufT > 0) {
      this.leaveLadder(0, 0);
      return false;
    }
    if (dir) this.facing = dir;
    if (this.bufJ > 0 && !I.u) {
      this.bufJ = 0;
      this.leaveLadder(dir * this.c.air, this.jumpV);
      this.ev('jump');
      return true;
    }
    this.bufJ = 0;
    // Gauche ou Droite seule : on descend de l'échelle de ce côté, d'un petit bond
    this.ladderSide = dir && !I.u && !I.d ? this.ladderSide + 1 : 0;
    if (this.ladderSide && (I.pl || I.pr || this.ladderSide > 12)) {
      this.leaveLadder(dir * this.c.air * 0.75, this.jumpV * 0.5);
      return true;
    }
    this.x = approach(this.x, L.x, 7 * DT);
    if (I.u) this.y += LADDER_UP * DT;
    else if (I.d) this.y -= LADDER_DOWN * DT;
    if (this.y >= L.y1) {
      this.y = L.y1;
      this.gnd = L.top;
      this.grounded = true;
      this.ladder = null;
      this.resetAir();
      this.setState('idle');
      this.ev('land');
    } else if (this.y < L.y0) {
      this.y = L.y0;
      if (I.d) this.leaveLadder(0, 0);
    }
    return true;
  }

  // ---- Champignons : on rebondit en retombant dessus, d'autant plus haut qu'il est gros ----
  hitMush(y0) {
    const S = this.sim.stage;
    for (let i = 0; i < S.mushrooms.length; i++) {
      const m = mushAt(S.mushrooms[i], this.sim.frame);
      if (Math.abs(this.x - S.mushrooms[i].x) > m.hw + this.w * 0.2) continue;
      const before = mushAt(S.mushrooms[i], this.sim.frame - 1).top;
      if (y0 < Math.min(before, m.top) - 0.02 || this.y >= m.top) continue;
      this.y = m.top;
      this.popUp(m.up);
      this.ev('spring', { i, k: m.k, x: this.x, y: m.top });
      const P = S.mushrooms[i].poison;
      if (P) {
        this.poison = P;
        this.poisonT = P.time;
        this.hurt(P.dmg);
        this.ev('poison', { x: this.x, y: m.top });
      }
      if (this.sim.montagne) this.sim.montagne.pouf(i);
      return true;
    }
    return false;
  }

  // Dégâts du décor : ils comptent, mais ne repoussent pas
  hurt(dmg) {
    if (this.intang > 0) return;
    this.pct = Math.min(999, Math.round((this.pct + dmg) * 10) / 10);
    this.stats.taken += dmg;
  }

  // Le nuage du champignon violet : un petit pourcentage de temps en temps
  poisoned() {
    this.poisonT--;
    if (this.poisonT % this.poison.every === 0) {
      this.hurt(this.poison.tick);
      this.ev('ptick', { x: this.x, y: this.y });
    }
  }

  // Ronces : aïe, les fesses
  touchThorns() {
    const T = this.sim.stage.thorns;
    if (this.hitlag > 0 || !inThorns(this.sim.stage, this.x, this.y)) return;
    this.hurt(T.dmg);
    this.move = null;
    this.chargeF = 0;
    this.chargeMul = 1;
    this.dizzy = 0;
    this.grounded = false;
    this.gnd = -1;
    this.y = T.top;
    this.vx *= 0.5;
    this.popUp(T.up);
    this.burnT = 60;
    this.prick = true;
    this.ev('prick', { x: this.x, y: T.top });
  }

  // Planète : l'extraterrestre fait rouler par terre, puis on reste sonné sur place
  getStuck(n) {
    this.stuckT = n;
    this.move = null;
    this.chargeF = 0;
    this.chargeMul = 1;
    this.djDelay = 0;
    this.hitstun = 0;
    this.tumble = false;
    this.vx *= 0.3;
    if (this.grounded) {
      this.knockLen = 44;
      this.state = 'knock';
    } else this.state = 'air';
    this.t = 0;
  }

  // Libéré : au bout des dix secondes, ou par un gros coup qui le fait décoller (il peut alors revenir)
  unstick() {
    this.stuckT = 0;
    this.alienCd = 240;
    if (this.state === 'dizzy') this.setState(this.grounded ? 'idle' : 'air');
    this.ev('free', { x: this.x, y: this.y });
  }

  // Point rouge : les fesses brûlées, on saute sur place vers le côté
  burnSeat(b, dir) {
    this.hurt(b.dmg);
    this.move = null;
    this.chargeF = 0;
    this.chargeMul = 1;
    this.dizzy = 0;
    this.grounded = false;
    this.gnd = -1;
    this.y += 0.02;
    this.vx = dir * Math.max(2, Math.min(2.8, Math.abs(this.vx)));
    this.popUp(b.up);
    this.burnT = 75;
    this.prick = false;
    this.ev('burn', { x: this.x, y: this.y });
  }

  // Propulsé vers le haut, sans danger : on garde la main, et ses sauts
  popUp(height) {
    this.vy = Math.sqrt(2 * this.g * height);
    this.ky = 0;
    this.kx *= 0.4;
    this.fastFall = false;
    this.resetAir();
    this.jumpsLeft = this.c.jumps - 1;
    this.bufJ = 0;
    if (this.state !== 'attack' || !this.move || !this.move.air) {
      this.move = null;
      this.hitstun = 0;
      this.tumble = false;
      this.state = 'air';
      this.t = 0;
    }
  }

  // Lave : un petit pourcentage, les fesses en feu, et on décolle
  touchLava() {
    if (this.hitlag > 0) return;
    const { stage: S, tide, frame } = this.sim;
    const jet = inJet(tide, this.x, this.y, frame);
    if (jet && this.burnT > 45) return; // déjà emporté par le geyser
    const y = jet ? this.y : lavaAt(tide, this.x, this.y, frame);
    if (!jet && this.y >= y - 0.04) return;
    const dmg = jet ? S.lava.jet.dmg : S.lava.dmg;
    if (this.intang <= 0) {
      this.pct = Math.min(999, Math.round((this.pct + dmg) * 10) / 10);
      this.stats.taken += dmg;
    }
    this.move = null;
    this.chargeF = 0;
    this.chargeMul = 1;
    this.dizzy = 0;
    this.ladder = null;
    this.ladderCd = 24;
    this.grounded = false;
    this.gnd = -1;
    this.y = y;
    this.vx *= 0.25; // vers le haut, pas hors du niveau : on doit pouvoir revenir
    if (tide.jet(frame) > 0) this.vx += this.x < 0 ? -4.5 : 4.5; // le geyser rejette de côté, vers un îlot
    this.popUp(jet ? S.lava.jet.up : S.lava.up);
    this.burnT = 75;
    this.prick = false;
    this.ev('burn', { x: this.x, y });
  }

  // ---- Coups reçus ----
  launch() {
    const { kb, ang, stun } = this.pend;
    this.pend = null;
    let a = (ang * Math.PI) / 180;
    // Influence directionnelle : tenir une direction dévie l'éjection de 15° au plus
    const I = this.in;
    const dx = (I.r ? 1 : 0) - (I.l ? 1 : 0);
    const dy = (I.u ? 1 : 0) - (I.d ? 1 : 0);
    if (dx || dy) {
      const n = Math.hypot(dx, dy);
      a += ((Math.cos(a) * dy - Math.sin(a) * dx) / n) * 0.26;
    }
    const sp = kb * KB_SPEED;
    const kx = Math.cos(a) * sp;
    let ky = Math.sin(a) * sp;
    if (this.grounded && ky < 0) ky = -ky * 0.8;
    this.vx = 0;
    this.vy = 0;
    this.fastFall = false;
    // stun : la tarte sonne longtemps sans presque faire reculer
    this.hitstun = Math.max(1, Math.round(kb * HITSTUN), stun || 0);
    this.tumble = kb > TUMBLE_KB;
    this.kx = kx;
    if (this.grounded && ky < 4 && !this.tumble) {
      this.ky = 0;
    } else {
      this.ky = ky;
      if (this.grounded) {
        this.y = Math.max(this.y, this.groundY + 0.02);
        this.grounded = false;
        this.gnd = -1;
      }
    }
    if (this.tumble) {
      if (this.stuckT > 0) this.unstick();
      this.jumpsLeft = Math.max(this.jumpsLeft, 1);
      this.boostUsed = false;
    }
    this.state = 'hitstun';
    this.t = 0;
    this.ev('launch', { kb });
  }

  // ---- Retour après une vie perdue ----
  respawn() {
    const [x, y] = this.sim.stage.respawn[this.slot];
    this.reset(x, y, this.toCenter(x), false);
    this.state = 'respawn';
    this.poisonT = this.burnT = 0;
    this.pct = 0;
    this.intang = 9999;
    this.jumpsLeft = this.c.jumps - 1;
    this.ev('respawn');
  }

  stRespawn(I) {
    const any = I.l || I.r || I.d || I.u || I.a || I.j || I.t;
    if ((this.t > 30 && any) || this.t > 240) {
      this.state = 'air';
      this.t = 0;
      this.intang = 120;
      this.bufA = 0;
      this.bufJ = 0;
      this.bufT = 0;
      this.ev('leave');
    }
  }
}

export class Sim {
  constructor(players, opts = {}) {
    // items : des objets tombent du ciel pendant le combat (voir items.js)
    this.opts = { stocks: 3, seed: 1, stage: 'arene', items: false, ...opts };
    this.stage = stageById(this.opts.stage);
    this.rng = mulberry32(this.opts.seed);
    this.tide = this.stage.lava ? new Tide(this.stage.lava, this.opts.seed) : null; // la lave du cratère
    this.frame = 0;
    this.events = [];
    this.over = false;
    this.winner = -1;
    this.items = [];
    this.itemSeq = 0;
    this.itemT = 240; // le premier objet tombe au bout de 4 s
    this.itemBag = [];
    // Planète : les surfaces bougent, chaque combat a les siennes
    this.space = this.stage.space ? new Space(this, this.stage, this.opts.seed) : null;
    if (this.space) this.stage = this.space.stage;
    // Petit Prince : le sol fait le tour de la planète
    this.ronde = this.stage.ronde ? new Ronde(this, this.stage, this.opts.seed) : null;
    // Noël : les cadeaux s'ouvrent, explosent et reviennent
    this.noel = this.stage.noel ? new Noel(this, this.stage, this.opts.seed) : null;
    if (this.noel) this.stage = this.noel.stage;
    // Mars : la fusée s'en va et revient
    this.mars = this.stage.mars ? new Mars(this, this.stage, this.opts.seed) : null;
    if (this.mars) this.stage = this.mars.stage;
    // Jungle : lianes, clôture, sables mouvants, singe, hérisson
    this.jungle = this.stage.jungle ? new Jungle(this, this.stage, this.opts.seed) : null;
    // Plage : trois scènes, une plateforme qui emmène de l'une à l'autre
    this.plage = this.stage.plage ? new Plage(this, this.stage, this.opts.seed) : null;
    if (this.plage) this.stage = this.plage.stage;
    // Montagne : le dahu, les nuages qui s'évaporent, la plante carnivore
    this.montagne = this.stage.montagne ? new Montagne(this, this.stage) : null;
    if (this.montagne) this.stage = this.montagne.stage;
    // Circuit : les Formule 1 et la pompe à essence
    this.circuit = this.stage.circuit ? new Circuit(this, this.stage, this.opts.seed) : null;
    // Piscine : la nage, le bateau, les files de bulles
    this.piscine = this.stage.piscine ? new Piscine(this, this.stage) : null;
    if (this.piscine) this.stage = this.piscine.stage;
    // Pont des étoiles : les nuages, les téléporteurs
    this.nuit = this.stage.nuit ? new Nuit(this, this.stage) : null;
    if (this.nuit) this.stage = this.nuit.stage;
    if (players.some((p) => p.team !== undefined)) {
      // En équipes, chacun part de son côté : les rouges à gauche, les bleus à droite
      const places = players.map((_, i) => i).sort((a, b) => this.stage.spawn[a][0] - this.stage.spawn[b][0]);
      const ordre = players.map((_, i) => i).sort((a, b) => players[a].team - players[b].team || a - b);
      players = players.map((p, i) => ({ ...p, slot: places[ordre.indexOf(i)] }));
    }
    this.fighters = players.map((p, i) => new Fighter(this, i, p));
    // Aventure : les pouvoirs des boss
    this.boss = this.fighters.some((f) => f.c.pouvoir) ? new Boss(this, this.opts.seed) : null;
  }

  // Indice de la surface dont le dessus est à la hauteur y sous x (−1 si aucune)
  surfaceAt(x, y) {
    if (this.ronde) return 0;
    for (const s of this.stage.surf) if (Math.abs(s.y - y) < 0.05 && x >= s.L && x <= s.R) return s.i;
    return -1;
  }

  // Hauteur de la surface s à l'endroit x
  floor(s, x) {
    return this.ronde ? this.ronde.ground(x) : s.arc ? Piscine.bosse(s, x) : s.y;
  }

  // Position x ramenée au plus près de ref (sur la planète ronde, on compare toujours par le plus court chemin)
  nx(x, ref) {
    return this.ronde ? this.ronde.near(x, ref) : x;
  }

  // Indice de la surface la plus haute juste sous le point (x, y) (−1 : le vide)
  surfaceBelow(x, y) {
    if (this.ronde) return 0;
    let best = -1;
    let by = -Infinity;
    for (const s of this.stage.surf) {
      if (x >= s.L && x <= s.R && s.y <= y + 0.01 && s.y > by) {
        best = s.i;
        by = s.y;
      }
    }
    return best;
  }

  ev(type, f, data) {
    this.events.push({ type, f: f ? f.idx : -1, ...data });
  }

  step(inputs) {
    this.events.length = 0;
    this.frame++;
    const F = this.fighters;
    for (let i = 0; i < F.length; i++) {
      F[i].wasLag = F[i].hitlag > 0;
      F[i].update(inputs[i] || NOINPUT);
    }
    if (this.tide) this.volcano();
    if (this.space) this.space.step();
    if (this.ronde) this.ronde.step();
    if (this.noel) this.noel.step();
    if (this.mars) this.mars.step();
    if (this.jungle) this.jungle.step();
    if (this.plage) this.plage.step();
    if (this.montagne) this.montagne.step();
    if (this.circuit) this.circuit.step();
    if (this.piscine) this.piscine.step();
    if (this.nuit) this.nuit.step();
    if (this.boss) this.boss.step();
    if (this.stage.lava) for (const f of F) if (f.alive && f.state !== 'respawn') f.touchLava();
    if (this.stage.thorns) for (const f of F) if (f.alive && f.state !== 'respawn') f.touchThorns();
    this.resolveHits();
    if (this.opts.items || this.items.length) updateItems(this);
    for (const f of F) if (f.alive && f.state !== 'respawn') this.checkBlast(f);
    this.softPush();
    for (const f of F) if (f.pct > f.stats.maxPct) f.stats.maxPct = f.pct;
    if (this.ronde) this.ronde.wrap();
  }

  // Ce que le volcan annonce : grondement avant l'éruption, jaillissement, montée brusque
  volcano() {
    const f = this.frame;
    this.tide.until(f + 1);
    const j = this.tide.jetAt(f);
    if (j && f === j.warn) this.ev('rumble', null, { n: j.boom - j.warn });
    if (j && f === j.boom) this.ev('geyser', null, { n: j.end - j.boom, x: 0, y: 10 });
    if (this.tide.rushes.includes(f)) this.ev('rush');
  }

  resolveHits() {
    const F = this.fighters;
    for (const a of F) {
      if (a.state !== 'attack' || a.wasLag || !a.move) continue;
      const m = a.move;
      for (let gi = 0; gi < m.hits.length; gi++) {
        const g = m.hits[gi];
        // La poêle renvoie les objets lancés qui passent dans son coup (avec un peu de marge)
        if (m.weapon === 'pan' && this.items.length && a.mf >= g.f0 - 2 && a.mf <= g.f1 + 1) {
          for (const [bx, by, br] of g.boxes) reflect(this, a, a.x + bx * a.facing, a.y + by, br + 0.15);
        }
        if (a.mf < g.f0 || a.mf > g.f1) continue;
        for (const t of F) {
          if (t === a || !t.hittable() || a.team === t.team) continue;
          const key = m.multi ? t.idx * 100 + gi : t.idx;
          if (a.hitList.includes(key)) continue;
          const hb = t.hurtbox();
          for (const [bx, by, br] of g.boxes) {
            let cx = a.x + bx * a.facing;
            let cy = a.y + by;
            if (this.ronde) [cx, cy] = this.ronde.seen(a, bx * a.facing, by, t);
            if (circleBox(cx, cy, br, hb)) {
              a.hitList.push(key);
              this.applyHit(a, t, g, cx, cy, hb);
              break;
            }
          }
        }
      }
    }
  }

  applyHit(a, t, g, cx, cy, hb) {
    const dmg = Math.round(g.dmg * a.chargeMul * 10) / 10;
    if (t.state === 'shield') return this.block(t, dmg, a.facing, a, cx, cy);
    t.pct = Math.min(999, Math.round((t.pct + dmg) * 10) / 10);
    let kb = knockback(g, t.pct, dmg, t.weight);
    if (t.state === 'crouch') kb *= 0.85;
    const m = a.move;
    // Coup de batte chargé à fond : le coup de circuit
    const homerun = m.homerun && a.chargeF >= m.charge.max ? 1 : 0;
    if (homerun) kb *= 1.15;
    const ang = (a.facing < 0 ? 180 - g.ang : g.ang) + (this.ronde ? this.ronde.lean(a, t) : 0);
    t.pend = { kb, ang };
    t.dizzy = 0;
    if (m.dizzy && t.dizzyCd <= 0) {
      t.dizzy = m.dizzy;
      t.dizzyCd = DIZZY_CD;
    }
    if (t.state === 'cast') this.boss.casse(t, t.t);
    const lag = Math.min(16, Math.floor(4 + dmg * 0.45));
    a.hitlag = lag;
    t.hitlag = lag;
    if (t.state === 'ledge' || t.state === 'climb') {
      t.grounded = false;
      t.gnd = -1;
    }
    t.state = 'hitstun';
    t.t = 0;
    t.move = null;
    t.hitstun = 999;
    t.chargeF = 0;
    t.chargeMul = 1;
    t.djDelay = 0;
    t.lastHit = a.idx;
    t.lastHitF = this.frame;
    a.stats.dealt += dmg;
    t.stats.taken += dmg;
    const px = clamp(cx, hb[0], hb[2]);
    const py = clamp(cy, hb[1], hb[3]);
    const hx = (cx + px) / 2;
    const hy = (cy + py) / 2;
    if (m.weapon) this.ev('hit', t, { x: hx, y: hy, dmg, kb, by: a.idx, lag, charged: a.chargeF > 0 ? 1 : 0, item: m.weapon, homerun });
    else this.ev('hit', t, { x: hx, y: hy, dmg, kb, by: a.idx, lag, charged: a.chargeF > 0 ? 1 : 0 });
    if (this.dernier(t) && this.predictKO(t, kb, ang)) {
      this.ev('final', t, { by: a.idx });
    }
    dropOnHit(this, t, dmg);
    // La baguette s'émiette au bout de 10 coups
    if (m.weapon === 'baguette' && a.item && a.item.kind === 'baguette' && --a.item.uses <= 0) {
      crumble(this, a.item, a.x + a.facing * a.w * 0.9, a.y + a.h * 0.6);
      a.item = null;
      a.setReach();
    }
  }

  // Un coup arrêté par le bouclier. dir : de quel côté il pousse, a : l'attaquant (rien pour un objet)
  block(t, dmg, dir, a, x, y) {
    const perfect = t.t <= PERFECT && t.shieldT <= 0 ? 1 : 0;
    const lag = Math.min(10, Math.floor(3 + dmg * 0.35));
    if (a) a.hitlag = lag + (perfect ? 14 : 0);
    if (!perfect) {
      t.shield -= dmg * SHIELD_HIT;
      t.hitlag = lag;
      t.shieldT = Math.round(2 + dmg * 0.7);
      t.kx = dir * Math.min(9, 2 + dmg * 0.35);
    }
    this.ev('block', t, { x, y, dmg, perfect, by: a ? a.idx : -1 });
    if (t.shield <= 0) t.breakShield();
  }

  // Coup porté par un objet (lancé, explosion, abeilles). p : { dmg, ang, bkb, kbg, by, kind, x, y, stun?, dizzy?, cream? }
  itemHit(t, p) {
    if (!t.hittable() || t.hitlag > 0 || this.allies(t, p.by)) return false;
    const dmg = p.dmg;
    if (t.state === 'shield') {
      this.block(t, dmg, Math.cos((p.ang * Math.PI) / 180) < 0 ? -1 : 1, null, p.x, p.y);
      return true;
    }
    t.pct = Math.min(999, Math.round((t.pct + dmg) * 10) / 10);
    let kb = knockback(p, t.pct, dmg, t.weight);
    if (t.state === 'crouch') kb *= 0.85;
    const ang = p.ang;
    t.pend = { kb, ang, stun: p.stun || 0 };
    const cast = t.state === 'cast' ? t.t : -1;
    const lag = Math.min(12, Math.floor(3 + dmg * 0.4));
    t.hitlag = lag;
    if (t.state === 'ledge' || t.state === 'climb') {
      t.grounded = false;
      t.gnd = -1;
    }
    t.state = 'hitstun';
    t.t = 0;
    t.move = null;
    t.hitstun = 999;
    t.chargeF = 0;
    t.chargeMul = 1;
    t.djDelay = 0;
    t.dizzy = 0;
    if (p.dizzy && t.dizzyCd <= 0) {
      t.dizzy = p.dizzy;
      t.dizzyCd = DIZZY_CD;
    }
    if (cast >= 0) this.boss.casse(t, cast);
    if (p.cream) t.creamT = p.cream;
    this.credit(t, p.by, dmg);
    this.ev('hit', t, { x: p.x, y: p.y, dmg, kb, by: p.by, lag, charged: 0, item: p.kind });
    if (this.dernier(t) && this.predictKO(t, kb, ang)) {
      this.ev('final', t, { by: p.by });
    }
    dropOnHit(this, t, dmg);
    return true;
  }

  // Le dernier qui a touché t gagne l'éjection ; se faire mal soi-même (bombe, banane) n'est à personne
  credit(t, by, dmg) {
    if (by >= 0 && by !== t.idx) {
      t.lastHit = by;
      t.lastHitF = this.frame;
      this.fighters[by].stats.dealt += dmg;
    } else if (by === t.idx) t.lastHit = -1;
    t.stats.taken += dmg;
  }

  // Peau de banane : on glisse et on tombe sur le dos (2 %, un peu plus long qu'une chute normale)
  slip(f, by) {
    if (!f.hittable() || f.hitlag > 0 || f.state === 'shield' || this.allies(f, by)) return false;
    f.pct = Math.min(999, Math.round((f.pct + 2) * 10) / 10);
    f.move = null;
    f.chargeF = 0;
    f.chargeMul = 1;
    f.djDelay = 0;
    f.dizzy = 0;
    f.pend = null;
    f.hitstun = 0;
    f.tumble = false;
    f.kx = f.facing * 5;
    f.knockLen = 44;
    f.state = 'knock';
    f.t = 0;
    this.credit(f, by, 2);
    this.ev('slip', f, { x: f.x, y: f.y, by });
    return true;
  }

  // Le coup va-t-il sortir la cible (sans compter sa correction) ? Sert au ralenti du coup final.
  // Même équipe, sans être soi-même : on ne se blesse pas entre alliés. by : numéro d'un combattant, ou −1
  allies(f, by) {
    return by >= 0 && by !== f.idx && this.fighters[by].team === f.team;
  }

  equipesDebout() {
    return new Set(this.fighters.filter((f) => f.stocks > 0).map((f) => f.team)).size;
  }

  // Sa dernière vie est-elle la dernière de son équipe, face à une seule autre ?
  dernier(t) {
    return t.stocks === 1 && !this.fighters.some((f) => f !== t && f.team === t.team && f.stocks > 0) && this.equipesDebout() === 2;
  }

  predictKO(t, kb, ang) {
    if (kb < 90) return false;
    const a = (ang * Math.PI) / 180;
    let kx = Math.cos(a) * kb * KB_SPEED;
    let ky = Math.sin(a) * kb * KB_SPEED;
    if (t.grounded && ky < 0) ky = -ky * 0.8;
    const { blast, blocks, soft } = this.stage;
    const half = t.h / 2;
    let x = t.x;
    let y = t.y + half;
    let vy = 0;
    const frames = Math.round(kb * HITSTUN) + 20;
    if (this.ronde) {
      const b = { x: t.x, y: t.y, vx: 0, vy: 0, kx, ky };
      for (let i = 0; i < frames; i++) {
        b.vy = Math.max(b.vy - t.g * DT, -t.fall);
        const sp = Math.hypot(b.kx, b.ky);
        const k = sp > 0 ? Math.max(0, sp - KB_DECEL * DT) / sp : 0;
        b.kx *= k;
        b.ky *= k;
        this.ronde.glide(b, DT);
        if (b.y + half > blast.T - 0.5 && b.ky > 2) return true;
        if (i > 2 && b.y < 0) return false;
      }
      return false;
    }
    for (let i = 0; i < frames; i++) {
      vy = Math.max(vy - t.g * DT, -t.fall);
      const sp = Math.hypot(kx, ky);
      if (sp > 0) {
        const ns = Math.max(0, sp - KB_DECEL * DT);
        kx *= ns / sp;
        ky *= ns / sp;
      }
      const y0 = y;
      x += kx * DT;
      y += (vy + ky) * DT;
      if (x < blast.L + 1 || x > blast.R - 1 || y > blast.T - 0.5) return true;
      for (const b of blocks) if (y < b.top && x > b.L && x < b.R) return false;
      if (vy + ky <= 0) for (const s of soft) if (y0 - half >= s.y && y - half < s.y && x >= s.L && x <= s.R) return false;
    }
    return false;
  }

  checkBlast(f) {
    const B = this.stage.blast;
    const cy = f.y + f.h * 0.5;
    // Volcan : un champignon ou un saut n'éjecte jamais par le haut, seul un coup le peut
    const top = cy > B.T && (!this.stage.softTop || f.ky > 2);
    if (f.x < B.L || f.x > B.R || top || f.y < B.B) this.ko(f, cy);
  }

  ko(f, cy) {
    const B = this.stage.blast;
    const side = f.x < B.L ? 'L' : f.x > B.R ? 'R' : cy > B.T ? 'T' : 'B';
    const ex = clamp(f.x, B.L, B.R);
    const ey = clamp(cy, B.B, B.T);
    f.stocks--;
    f.stats.falls++;
    const credited = f.lastHit >= 0 && this.frame - f.lastHitF < 360;
    if (credited) this.fighters[f.lastHit].stats.kos++;
    else f.stats.sds++;
    f.state = f.stocks > 0 ? 'dead' : 'out';
    f.respawnT = 90;
    if (f.stocks <= 0) f.outF = this.frame; // pour le classement
    // L'objet tenu est perdu avec la vie
    if (f.item) {
      f.item.state = 'gone';
      f.item = null;
      f.setReach();
    }
    f.move = null;
    f.pend = null;
    f.hitlag = 0;
    f.vx = f.vy = f.kx = f.ky = 0;
    this.ev('ko', f, { x: ex, y: ey, side, pct: f.pct, last: f.stocks === 0 ? 1 : 0, by: credited ? f.lastHit : -1 });
    const left = this.fighters.filter((o) => o.stocks > 0);
    if (this.equipesDebout() <= 1 && !this.over) {
      this.over = true;
      this.winner = left.length ? left[0].idx : -1;
      this.ev('end', null, { winner: this.winner });
    }
  }

  // Les combattants au sol se repoussent doucement au lieu de se superposer
  softPush() {
    const F = this.fighters;
    for (let i = 0; i < F.length; i++) {
      for (let j = i + 1; j < F.length; j++) {
        const a = F[i];
        const b = F[j];
        if (!a.grounded || !b.grounded || !a.alive || !b.alive) continue;
        if (a.state === 'climb' || b.state === 'climb') continue;
        if (a.gnd !== b.gnd) continue;
        const min = (a.w + b.w) * 0.32;
        const dx = this.nx(b.x, a.x) - a.x;
        if (Math.abs(dx) >= min) continue;
        const s = dx === 0 ? (a.idx < b.idx ? 1 : -1) : Math.sign(dx);
        const push = Math.min(0.05, (min - Math.abs(dx)) / 2);
        const g = a.ground;
        a.x = clamp(a.x - s * push, g.wallL ? g.L + a.ecbW / 2 : g.L, g.wallR ? g.R - a.ecbW / 2 : g.R);
        b.x = clamp(b.x + s * push, g.wallL ? g.L + b.ecbW / 2 : g.L, g.wallR ? g.R - b.ecbW / 2 : g.R);
        if (this.ronde) for (const f of [a, b]) f.y = this.ronde.ground(f.x);
      }
    }
  }
}
