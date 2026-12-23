// Le monde de la plage (règles, sans rendu), d'après trois dessins. Trois scènes qui s'enchaînent en boucle :
// la grande plage et son marchand de glaces, la toute petite île au feu de camp, la mer au gros poisson.
// Au bout de 22 s une plateforme sort du sol ; à 30 s elle décolle. Elle monte d'abord pour de vrai, lentement : on peut
// encore sauter dessus. La marée monte derrière elle et noie qui est resté en bas. Ensuite c'est le monde qui s'éloigne
// (W : sa hauteur), des nuages servent de marches, et celui qui tombe rebondit ou se pose sur le monde suivant.
// Chaque combat a ses propres scènes. Le hasard vient du numéro du combat.
import { build } from './stages.js';
import { circleBox } from './geom.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const hide = (s) => Object.assign(s, { off: true, L: 1e6, R: -1e6, y: -99, dy: 0 });
const smooth = (q) => q * q * (3 - 2 * q);

export const SCENE = 1800; // une scène dure trente secondes
export const UP = 1320; // la plateforme commence à sortir
export const EMERGE = 70;
export const RISE = 150; // le décollage : elle monte jusqu'à HIGH
export const HIGH = 6.5;
export const TIDE = SCENE + 30; // la marée monte derrière elle
const TOP_TIDE = 2.2;
export const FLY = 360; // le voyage ; on change de scène au milieu
export const LOW = 85; // de combien le monde s'éloigne
export const DOCK = 110; // l'arrivée : elle descend vers sa place
export const STAY = 250; // puis elle attend un peu avant de s'enfoncer
// Les nuages où l'on tient debout : [centre, hauteur, demi-largeur]
export const CLOUDS = [[-7.6, 5.0, 1.5], [7.6, 5.0, 1.5], [-11, 7.4, 1.4], [11, 7.4, 1.4], [-4.6, 2.0, 1.7], [4.6, 2.0, 1.7]];
export const CLOUD_IN = 40;
export const CLOUD_OUT = FLY - 40;
export const BED = -6; // tout en bas, un matelas de nuages renvoie en l'air
export const GRACE = 420; // à l'arrivée, on ne se noie pas pendant sept secondes
export const SINK = 210; // images avant la noyade, au bord ; plus c'est loin du sable, plus ça va vite
export const LEAP = 100; // le saut du poisson
export const BUBBLES = 75; // les bulles qui l'annoncent
export const FISH_SPAN = 8;
const FISH_LOW = -2.2;
const FISH_H = 7.6;

export class Plage {
  constructor(sim, stage, seed) {
    let a = (seed ^ 0x51f15e5d) >>> 0;
    this.rng = () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    this.sim = sim;
    this.D = stage.plage;
    this.scenes = this.D.scenes.map((d, n) => this.prepare(stage, d, n));
    this.n = 0;
    this.t = 0;
    this.mode = 'jeu'; // 'jeu' ou 'vol'
    this.level = 0; // hauteur de la marée
    this.W = this.pW = 0; // hauteur du monde pendant le voyage
    this.cloudsOn = false;
    this.tours = 0;
    this.raft = { x: 0, y: -99, py: -99, px: 0, on: false };
    this.fish = { mode: 'non', t: 0, x0: 0, dir: 1, n: 0, x: 0, y: -9, a: 0, px: 0, py: -9, pa: 0, who: -1 };
    this.fishT = 0;
    this.stage = this.scenes[0].sol;
  }

  prepare(base, d, n) {
    const def = { ...base, ...d, id: base.id, name: base.name, mushrooms: d.mushrooms || undefined };
    const sol = build({ ...def, plates: [...d.plates, { L: 0, R: 1, y: 0 }, ...CLOUDS.map(() => ({ L: 0, R: 1, y: 0 }))] });
    sol.ledges = []; // rien où s'accrocher : tout autour, c'est l'eau
    const C = sol.surf.slice(-CLOUDS.length);
    const P = sol.surf[C[0].i - 1];
    P.fixe = true; // on ne passe pas à travers la plateforme
    for (const s of [P, ...C]) hide(s);
    // En vol : la plateforme, les nuages, et le monde d'arrivée qui monte (M)
    const M = hide({ ...sol.surf[0], soft: true, block: -1, fixe: true });
    const vol = { ...sol, blocks: [], surf: sol.surf.map((s) => (s === P || C.includes(s) ? s : s.i ? hide({ ...s }) : M)), soft: [P, ...C, M], mushrooms: undefined, blast: { ...sol.blast, T: 22, B: -30 }, cle: `vol${n}` };
    sol.cle = `sol${n}`;
    return { d, sol, vol, P, C, M };
  }

  get S() {
    return this.scenes[this.n];
  }

  get scene() {
    return this.S.d;
  }

  // Distance au sable : 0 sur la plage, sinon à combien on est du bord le plus proche
  far(x) {
    let best = Infinity;
    for (const [L, R] of this.scene.sand) best = Math.min(best, x < L ? L - x : x > R ? x - R : 0);
    return best;
  }

  // Le côté du sable le plus proche
  shore(x) {
    let best = Infinity;
    let dir = 1;
    for (const [L, R] of this.scene.sand) {
      const d = x < L ? L - x : x > R ? x - R : 0;
      if (d < best) [best, dir] = [d, x < (L + R) / 2 ? 1 : -1];
    }
    return dir;
  }

  // Un objet tombe là où l'on peut aller le chercher
  itemX(s, x) {
    if (s.i !== 0) return x;
    const [a, b] = this.scene.items;
    return a + ((x - s.L) / (s.R - s.L)) * (b - a);
  }

  step() {
    this.t++;
    const R = this.raft;
    R.px = R.x;
    R.py = R.y;
    if (this.mode === 'vol') this.flight();
    else {
      this.stepRaft();
      if (this.t >= TIDE) this.tide();
      if (this.mode === 'jeu') this.stepFish();
    }
    for (const f of this.sim.fighters) {
      if (!f.alive || f.state === 'croc') continue;
      if (f.state === 'respawn') {
        this.guide(f);
        continue;
      }
      if (this.mode === 'jeu') {
        this.water(f);
        if (!f.alive) continue;
        if (this.scene.fire) this.fire(f);
      } else {
        f.sink = 0;
        this.catch(f);
      }
      this.hold(f);
    }
  }

  // Le bord du terrain retient celui qui marche ; un gros coup, lui, fait passer par-dessus
  hold(f) {
    const m = this.D.lim;
    if (Math.abs(f.x) <= m || f.state === 'hitstun' || f.hitlag > 0) return;
    const s = Math.sign(f.x);
    f.x -= s * Math.min(0.15, Math.abs(f.x) - m);
    if (f.vx * s > 0) f.vx = 0;
  }

  // ---- L'eau : on s'y enfonce comme dans des sables mouvants, sauter aide à en sortir
  water(f) {
    const far = this.far(f.x);
    if (f.grounded && f.gnd === 0 && far > 0) {
      if (!f.sandy) this.sim.ev('splash', f, { x: f.x, y: 0, k: 0.4 });
      f.sandy = true;
      const W = this.scene.water;
      const d = (1 + W.deep * far) / W.sink;
      const old = f.sink;
      f.sink += d;
      // Tout juste arrivé, on a le temps de rejoindre le sable
      if (this.tours + this.n > 0 && this.t < GRACE) f.sink = Math.min(f.sink, Math.max(old, 0.3));
      const top = f.c.run * (0.85 - 0.45 * f.sink);
      f.vx = clamp(f.vx, -top, top);
      if (Math.floor(f.sink * 5) > Math.floor(old * 5)) this.sim.ev('glou', f, { x: f.x, y: 0, k: f.sink });
      if (f.sink >= 1) this.drown(f);
      return;
    }
    if (f.sandy) {
      f.sandy = false;
      if (!f.grounded) {
        f.vy *= 1 - 0.3 * f.sink;
        f.sink = Math.max(0, f.sink - 0.2);
      }
    }
    if (f.sink > 0) f.sink = Math.max(0, f.sink - (f.grounded ? 1 / 40 : 1 / 90));
  }

  drown(f) {
    if (this.sim.over) return;
    f.grounded = false;
    f.gnd = -1;
    this.sim.ev('swallow', f, { x: f.x, y: this.level });
    this.sim.ko(f, 0);
    f.sink = 0;
    f.sandy = false;
  }

  // ---- Le feu de camp : on s'y brûle les fesses
  fire(f) {
    const F = this.scene.fire;
    if (f.hitlag > 0 || f.state === 'hitstun' || f.burnT > 45 || f.y > F.top || Math.abs(f.x - F.x) > F.hw + f.w * 0.25) return;
    f.burnSeat(F, f.x < F.x ? -1 : 1);
  }

  // ---- La plateforme
  lift(dy, dx = 0) {
    this.move(this.S.P, dy, dx);
    this.raft.x += dx;
    this.raft.y = this.S.P.y;
  }

  // Déplace une surface avec ceux et ce qui sont posés dessus
  move(s, dy, dx = 0) {
    s.y += dy;
    s.dy = dy;
    s.L += dx;
    s.R += dx;
    for (const f of this.sim.fighters) {
      if (!f.alive || f.state === 'respawn' || !f.grounded || f.gnd !== s.i) continue;
      f.x += dx;
      f.y = s.y;
    }
    for (const it of this.sim.items) {
      if ((it.state !== 'ground' && it.state !== 'trap') || it.gnd !== s.i) continue;
      it.x += dx;
      it.y += dy;
    }
  }

  // Celui qui revient pendant le départ ou le voyage se place au-dessus de la plateforme
  guide(f) {
    if (this.S.P.off || (this.mode === 'jeu' && this.t < SCENE - 100)) return;
    const [x, y] = this.S.sol.respawn[f.idx];
    f.x += clamp(this.raft.x + x - f.x, -0.35, 0.35);
    f.y += clamp(this.raft.y + y - 2.2 - f.y, -0.2, 0.2);
  }

  // Ce qui était sous les pieds disparaît
  tombe(f) {
    f.grounded = false;
    f.gnd = -1;
    f.sandy = false;
    f.jumpsLeft = Math.max(f.jumpsLeft, f.c.jumps - 1);
    if (!f.alive || f.state === 'respawn' || f.state === 'hitstun') return;
    f.move = null;
    f.chargeF = 0;
    f.chargeMul = 1;
    f.setState('air');
  }

  put(x, y) {
    const { P } = this.S;
    const hw = this.D.raft.hw;
    Object.assign(P, { off: false, L: x - hw, R: x + hw, y, dy: 0 });
    Object.assign(this.raft, { x, y, px: x, py: y, on: true });
    this.key();
  }

  key() {
    const { sol, vol, P } = this.S;
    // p : la plateforme est en place (l'ordi ne calcule ses chemins qu'une fois par clé)
    // (d : elle arrive, a : elle est arrivée)
    sol.cle = `sol${this.n}${P.off ? '' : this.t >= UP + EMERGE ? 'p' : this.t < DOCK ? 'd' : this.t < UP ? 'a' : ''}`;
    vol.cle = `vol${this.n}${this.cloudsOn && Math.abs(this.raft.x) < 0.01 ? 'c' : ''}`;
  }

  // Descendue : ceux qui y sont encore se retrouvent sur le sol
  remove() {
    const { P } = this.S;
    for (const f of this.sim.fighters) {
      if (!f.alive || !f.grounded || f.gnd !== P.i) continue;
      f.gnd = 0;
      f.y = 0;
    }
    for (const it of this.sim.items) if ((it.state === 'ground' || it.state === 'trap') && it.gnd === P.i) Object.assign(it, { gnd: 0, y: it.y - P.y });
    hide(P);
    this.raft.on = false;
    this.raft.y = this.raft.py = -99;
    this.key();
  }

  stepRaft() {
    const { P } = this.S;
    const t = this.t;
    const top = this.scene.raft.y;
    if (t < UP) {
      if (!P.off && t <= DOCK) {
        const q = t / DOCK;
        const x = this.scene.raft.x * q * (2 - q);
        this.lift(HIGH + (top - HIGH) * smooth(q) - P.y, x - this.raft.x);
        if (t === DOCK) this.key();
      } else if (!P.off && t <= STAY) P.dy = 0;
      else if (!P.off) {
        this.lift(-0.03);
        if (P.y <= 0.02) this.remove();
      }
      return;
    }
    if (t === UP) {
      this.put(this.scene.raft.x, -0.35);
      this.sim.ev('raft', null, { x: this.raft.x, y: 0 });
    }
    if (t <= UP + EMERGE) {
      const k = (q) => -0.35 + (top + 0.35) * q * q * (3 - 2 * q);
      this.lift(k((t - UP) / EMERGE) - P.y);
      // Elle sort sous nos pieds : on monte avec elle
      for (const f of this.sim.fighters) {
        if (!f.alive || !f.grounded || f.gnd !== 0 || f.x < P.L || f.x > P.R || P.y < 0) continue;
        f.gnd = P.i;
        f.y = P.y;
        f.sink = 0;
        f.sandy = false;
      }
      if (t === UP + EMERGE) this.key();
    } else if (t <= SCENE) P.dy = 0;
    else {
      const q = (t - SCENE) / RISE;
      this.lift(top + (HIGH - top) * Math.pow(q, 1.6) - P.y);
    }
    const left = SCENE - t;
    if (left > 0 && left <= 180 && left % 60 === 0) this.sim.ev('rwarn', null, { n: left / 60 });
    if (t === SCENE) this.sim.ev('raftgo', null, { x: this.raft.x, y: this.raft.y });
    if (t >= SCENE + RISE) this.go();
  }

  // ---- La marée : elle monte derrière la plateforme. Qui est resté en bas perd une vie.
  tide() {
    if (this.t === TIDE) this.sim.ev('tide', null, { n: SCENE + RISE - TIDE });
    this.level = clamp((this.t - TIDE) / (SCENE + RISE - TIDE), 0, 1) * TOP_TIDE;
    for (const f of this.sim.fighters) {
      if (!f.alive || f.state === 'respawn' || f.state === 'croc') continue;
      if (f.grounded && f.gnd === this.S.P.i) continue;
      if (f.y + f.h * 0.75 < this.level) this.drown(f);
    }
  }

  // ---- Le monde s'éloigne
  go() {
    this.mode = 'vol';
    this.t = 0;
    this.fish.mode = 'non';
    this.board(this.S, this.S.P.i);
  }

  // Passe au voyage dans la scène q ; i : numéro de la plateforme dans la scène d'avant
  board(q, i) {
    const { P, vol } = q;
    this.sim.stage = vol;
    for (const f of this.sim.fighters) {
      if (!f.grounded) continue;
      if (f.gnd >= i) f.gnd += P.i - i;
      else this.tombe(f);
    }
    for (const it of this.sim.items) {
      if (it.state !== 'ground' && it.state !== 'trap' && it.state !== 'fall') continue;
      if (it.gnd >= i) it.gnd += P.i - i; // sur la plateforme ou sur un nuage
      else it.state = 'gone';
    }
  }

  // La hauteur du monde à l'image t du voyage : il tombe, puis le suivant remonte
  height(t) {
    const v = t < FLY / 2 ? (2 * t) / FLY : 2 - (2 * t) / FLY;
    return -LOW * (0.06 * v + 0.94 * Math.pow(v, 2.2));
  }

  flight() {
    const t = this.t;
    this.pW = this.W;
    this.W = this.height(t);
    if (t === FLY / 2) {
      const from = this.S;
      this.n = (this.n + 1) % this.scenes.length;
      if (this.n === 0) this.tours++;
      const to = this.S;
      [from.P, ...from.C].forEach((s, k) => {
        const { L, R, y, dy, off } = s;
        hide(s);
        Object.assign([to.P, ...to.C][k], { L, R, y, dy, off });
      });
      this.level = 0;
      this.key();
      this.board(to, from.P.i);
      this.sim.ev('monde', null, { n: this.n });
    }
    // Pendant le voyage elle revient au milieu
    const x = this.raft.x;
    this.lift(0, clamp(-x, -0.11, 0.11));
    if (x && !this.raft.x) this.key();
    this.stepClouds(t);
    const { M, sol } = this.S;
    if (t > FLY / 2 && this.W > BED - 3) {
      if (M.off) Object.assign(M, { off: false, L: sol.surf[0].L, R: sol.surf[0].R, y: this.pW });
      this.move(M, this.W - M.y);
    }
    if (t < FLY) return;
    hide(M);
    this.mode = 'jeu';
    this.t = 0;
    this.W = this.pW = 0;
    this.sim.stage = sol;
    this.key();
    this.fishT = this.pick(5.5, 8);
    this.sim.ev('raftin', null, { x: this.raft.x, y: this.raft.y });
  }

  // ---- Les nuages : des marches pour remonter sur la plateforme
  stepClouds(t) {
    const { C } = this.S;
    if (t === CLOUD_IN) {
      C.forEach((s, k) => {
        const [x, y, hw] = CLOUDS[k];
        Object.assign(s, { off: false, L: x - hw, R: x + hw, y, dy: 0 });
      });
      this.cloudsOn = true;
      this.key();
    } else if (t === CLOUD_OUT) {
      for (const f of this.sim.fighters) if (f.alive && f.grounded && C.some((s) => s.i === f.gnd)) this.tombe(f);
      for (const it of this.sim.items) if (C.some((s) => s.i === it.gnd) && it.state !== 'held') it.state = 'gone';
      C.forEach(hide);
      this.cloudsOn = false;
      this.key();
    } else if (this.cloudsOn) C.forEach((s, k) => this.move(s, CLOUDS[k][1] + 0.12 * Math.sin((t - CLOUD_IN) * 0.05 + k) - 0.12 * Math.sin(k) - s.y));
  }

  // Tomber pendant le voyage ne coûte rien : le matelas de nuages renvoie, puis le nouveau monde nous cueille
  catch(f) {
    if (f.grounded) return;
    const { M } = this.S;
    if (!M.off) {
      if (f.y < M.y) f.y = M.y + 0.001;
      return;
    }
    if (f.y >= BED || f.hitlag > 0) return;
    f.y = BED;
    f.vy = Math.max(f.vy, 0);
    f.ky = Math.max(f.ky, 0);
    if (this.t < CLOUD_IN || this.t > CLOUD_OUT) return;
    f.kx *= 0.3;
    f.popUp(9.4);
    this.sim.ev('nuage', f, { x: f.x, y: BED });
  }

  pick(a, b) {
    return Math.round((a + (b - a) * this.rng()) * 60);
  }

  // ---- Le gros poisson : des bulles, puis il saute ; qui passe dans sa bouche part au fond avec lui
  fishAt(t, F = this.fish) {
    const u = t / LEAP;
    const vy = (4 * FISH_H * (1 - 2 * u)) / LEAP;
    const vx = (F.dir * FISH_SPAN) / LEAP;
    const n = Math.hypot(vx, vy);
    const x = F.x0 + F.dir * FISH_SPAN * u;
    const y = FISH_LOW + FISH_H * 4 * u * (1 - u);
    return { x, y, a: Math.atan2(vy, Math.abs(vx)), mx: x + (vx / n) * 1.45, my: y + (vy / n) * 1.45 };
  }

  stepFish() {
    const F = this.fish;
    if (!this.scene.fish) return;
    F.px = F.x;
    F.py = F.y;
    F.pa = F.a;
    F.t++;
    if (F.mode === 'non') {
      if (--this.fishT > 0 || this.t > UP - LEAP - BUBBLES) return;
      F.mode = 'bulles';
      F.t = 0;
      F.n++;
      F.dir = this.rng() < 0.5 ? -1 : 1;
      F.x0 = -F.dir * (FISH_SPAN / 2) + (this.rng() - 0.5) * 7;
      F.who = -1;
      this.fishT = this.pick(8.5, 11.5); // toutes les dix secondes, à peu près
      this.sim.ev('bubbles', null, { x: F.x0, y: 0 });
      return;
    }
    if (F.mode === 'bulles') {
      this.fishT--;
      if (F.t < BUBBLES) return;
      F.mode = 'saut';
      F.t = 0;
      const p = this.fishAt(0);
      F.x = F.px = p.x;
      F.y = F.py = p.y;
      F.a = F.pa = p.a;
      this.sim.ev('leap', null, { x: F.x0, y: 0 });
      return;
    }
    this.fishT--;
    const p = this.fishAt(F.t);
    F.x = p.x;
    F.y = p.y;
    F.a = p.a;
    const f = F.who >= 0 ? this.sim.fighters[F.who] : null;
    if (f) {
      // À moitié dehors : on le voit se débattre
      f.x = p.mx + F.dir * Math.cos(p.a) * 0.75;
      f.y = p.my + Math.sin(p.a) * 0.75 - f.h * 0.5;
    } else if (p.my > -0.4) this.bite(p);
    if (F.t < LEAP) return;
    F.mode = 'non';
    F.y = F.py = -9;
    this.sim.ev('splash', null, { x: F.x, y: 0, k: 1 });
    if (f) {
      F.who = -1;
      this.drown(f);
    }
  }

  bite(p) {
    for (const f of this.sim.fighters) {
      if (!f.hittable() || f.state === 'croc' || !circleBox(p.mx, p.my, 0.75, f.hurtbox())) continue;
      f.move = null;
      f.pend = null;
      f.chargeF = 0;
      f.chargeMul = 1;
      f.dizzy = f.stuckT = f.hitlag = f.hitstun = 0;
      f.tumble = false;
      f.grounded = false;
      f.gnd = -1;
      f.sink = 0;
      f.sandy = false;
      f.vx = f.vy = f.kx = f.ky = 0;
      f.bufA = f.bufJ = f.bufT = f.djDelay = 0;
      f.facing = this.fish.dir;
      f.setState('croc');
      this.fish.who = f.idx;
      this.sim.ev('croc', f, { x: p.mx, y: p.my });
      return;
    }
  }

  // ---- Pour l'ordi : est-ce le moment de monter sur la plateforme ?
  boarding(lv) {
    return this.mode === 'jeu' && this.t > UP + { 1: 170, 2: 110, 3: 75 }[lv];
  }
}
