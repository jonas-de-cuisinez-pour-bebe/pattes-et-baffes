// La Planète du Petit Prince (règles, sans rendu) : une planète toute ronde, dont on fait le tour à pied.
// La gravité est plus faible et tire toujours vers le centre.
//
// La simulation garde ses coordonnées habituelles, mais « déroulées » : x est la distance parcourue le long du
// sol (0 = tout en haut, vers la droite dans le sens des aiguilles), y l'altitude. Au bout d'un tour, x revient au
// même endroit. polar() donne la vraie position à l'écran. Quand on compare deux positions, on prend toujours
// l'image la plus proche (near).
//
// Dangers : météorites en feu, trou au nuage violet, cratères de lave, baobabs qui explosent.

import { circleBox, clamp } from './geom.js';

const DT = 1 / 60;
const GROW = 170; // un baobab pousse
const WARN = 215; // il gonfle et clignote
export const BLOW = 300; // il explose
const BLAST_R = 2.7;
const BLAST_Y = 1.4;
export const ROCK_LIFE = 170; // une météorite tombée brûle encore un moment
const FAR = 30; // d'où partent les météorites

// Position à l'écran du point (x, y) : le haut de la planète est à l'origine, son centre en (0, −R)
export function polar(R, x, y) {
  const a = x / R;
  return [Math.sin(a) * (R + y), Math.cos(a) * (R + y) - R, a];
}

// Commandes d'un joueur : Gauche et Droite suivent l'écran. La tête en bas, le sens s'inverse ; mais tant qu'on
// garde la touche enfoncée, on continue dans le même sens, pour faire le tour de la planète d'une traite.
export function steer(mem, f, I, R) {
  if (!I.l && !I.r) mem.held = false;
  else if (!mem.held) {
    const c = Math.cos(f.x / R);
    if (c < -0.1) mem.flip = true;
    else if (c > 0.1) mem.flip = false;
    mem.held = true;
  }
  return mem.flip ? { ...I, l: I.r, r: I.l, pl: I.pr, pr: I.pl } : I;
}

export class Ronde {
  constructor(sim, stage, seed) {
    let a = (seed ^ 0x1f83d9ab) >>> 0;
    this.rng = () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    this.sim = sim;
    this.D = stage.ronde;
    this.R = this.D.R;
    this.P = 2 * Math.PI * this.R;
    this.seq = 0;
    this.meteors = [];
    this.rocks = [];
    this.baobabs = [];
    this.meteorT = this.pick(4, 7);
    this.volley = 0;
    this.baobabT = this.pick(5, 8);
  }

  pick(a, b) {
    return Math.round((a + (b - a) * this.rng()) * 60);
  }

  // L'image de x la plus proche de ref
  near(x, ref) {
    return x - Math.round((x - ref) / this.P) * this.P;
  }

  // Hauteur du sol : plat, sauf les petits volcans et le trou
  ground(x) {
    const H = this.D.hole;
    const h = Math.abs(this.near(x, H.x) - H.x);
    if (h < H.hw) {
      const u = clamp((H.hw - h) / 0.9, 0, 1);
      return -H.depth * u * u * (3 - 2 * u);
    }
    for (const L of this.D.lavas) {
      const d = Math.abs(this.near(x, L.x) - L.x);
      if (d < L.foot) return d < L.hw ? L.h - 0.1 : d < L.hw + 0.12 ? L.h : (L.h * (L.foot - d)) / (L.foot - L.hw - 0.12);
    }
    return 0;
  }

  lavaAt(x) {
    return this.D.lavas.find((L) => Math.abs(this.near(x, L.x) - L.x) < L.hw) || null;
  }

  inHole(x, y) {
    const H = this.D.hole;
    return y < 0.35 && Math.abs(this.near(x, H.x) - H.x) < H.hw - 0.35;
  }

  // Un endroit plat, loin des volcans, du trou et du Petit Prince
  flat(x, m) {
    const D = this.D;
    const d = (o) => Math.abs(this.near(x, o) - o);
    return d(D.hole.x) > D.hole.hw + m && D.lavas.every((L) => d(L.x) > L.foot + m) && d(D.prince) > 0.8 + m && d(D.rose) > 0.5 + m;
  }

  // Les objets tombent toujours sur du plat
  itemX(x) {
    for (let k = 0; k < 40 && !this.flat(x, 0.3); k++) x += 0.7;
    return this.near(x, 0);
  }

  // Un point du repère de a, vu dans celui de t (les deux ne penchent pas pareil)
  seen(a, bx, by, t) {
    const d = (this.near(a.x, t.x) - t.x) / this.R;
    const c = Math.cos(d);
    const s = Math.sin(d);
    const r = this.R + a.y + by;
    return [t.x + r * s + bx * c, t.y + r * c - bx * s - (this.R + t.y)];
  }

  // L'inclinaison de t par rapport à a, en degrés : un coup donné par a part dans la direction de a
  lean(a, t) {
    return (((t.x - this.near(a.x, t.x)) / this.R) * 180) / Math.PI;
  }

  // Avance un corps en l'air. Le recul file tout droit dans l'espace : la planète se dérobe dessous, il monte.
  glide(b, h) {
    const w = ((b.vx + b.kx) * h) / (this.R + b.y);
    b.x += w * this.R;
    b.y += (b.vy + b.ky) * h;
    const c = Math.cos(w);
    const s = Math.sin(w);
    const kx = b.kx * c - b.ky * s;
    b.ky = b.ky * c + b.kx * s;
    b.kx = kx;
  }

  // Tout le monde revient entre −P/2 et P/2
  wrap() {
    for (const list of [this.sim.fighters, this.sim.items]) {
      for (const o of list) {
        const k = Math.round(o.x / this.P) * this.P;
        if (!k) continue;
        o.x -= k;
        o.px -= k;
      }
    }
  }

  // L'ordi raisonne à plat : le temps de sa réflexion, on lui présente tout du côté le plus proche de lui
  around(me, fn) {
    const S = this.sim;
    const saved = [];
    for (const list of [S.fighters, S.items]) {
      for (const o of list) {
        if (o === me) continue;
        saved.push([o, o.x]);
        o.x = this.near(o.x, me.x);
      }
    }
    const r = fn();
    for (const [o, x] of saved) o.x = x;
    return r;
  }

  step() {
    this.stepMeteors();
    this.stepBaobabs();
    for (const f of this.sim.fighters) if (f.alive && f.state !== 'respawn') this.touch(f);
  }

  // ---- Les météorites : elles arrivent de l'espace, en feu, tout droit vers le sol
  launch() {
    const { R, rng } = this;
    const F = this.sim.fighters.filter((f) => f.alive && f.state !== 'respawn');
    // Une fois sur trois, vers quelqu'un ; sinon n'importe où, plutôt par la droite comme sur le dessin
    let a = rng() < 0.6 ? 0.4 + 2.1 * rng() : rng() * Math.PI * 2;
    if (F.length && rng() < 0.25) a = F[Math.floor(rng() * F.length)].x / R + (rng() - 0.5) * 0.25;
    const from = a + (rng() - 0.5) * 1.5;
    const x = Math.sin(from) * FAR;
    const y = Math.cos(from) * FAR;
    const tx = Math.sin(a) * R;
    const ty = Math.cos(a) * R;
    const n = Math.hypot(tx - x, ty - y);
    const v = 10.5 + 3 * rng();
    const m = { id: ++this.seq, wx: x, wy: y, pwx: x, pwy: y, vx: ((tx - x) / n) * v, vy: ((ty - y) / n) * v, r: 0.55 + 0.2 * rng(), aim: this.near(a * R, 0), eta: (n / v) * 60, t: 0, hit: [] };
    this.place(m);
    this.meteors.push(m);
    this.sim.ev('meteor', null, { x: m.x, y: m.y });
  }

  place(m) {
    m.x = Math.atan2(m.wx, m.wy) * this.R;
    m.y = Math.hypot(m.wx, m.wy) - this.R;
  }

  stepMeteors() {
    if (--this.meteorT <= 0) {
      this.launch();
      if (this.volley > 0) this.volley--;
      else if (this.rng() < 0.25) this.volley = 3;
      this.meteorT = this.volley > 0 ? 35 : this.pick(4, 8);
    }
    for (const m of this.meteors) {
      m.pwx = m.wx;
      m.pwy = m.wy;
      m.t++;
      m.eta--;
      m.wx += m.vx * DT;
      m.wy += m.vy * DT;
      this.place(m);
      for (const f of this.sim.fighters) {
        if (m.hit.includes(f.idx) || !f.hittable()) continue;
        const x = this.near(m.x, f.x);
        if (!circleBox(x, m.y, m.r, f.hurtbox())) continue;
        m.hit.push(f.idx);
        const side = Math.sign(f.x - x) || 1;
        if (this.sim.itemHit(f, { dmg: 10, ang: side > 0 ? 50 : 130, bkb: 34, kbg: 58, by: -1, kind: 'meteor', x, y: m.y })) f.burnT = 60;
      }
      if (m.y - m.r * 0.6 > this.ground(m.x)) continue;
      m.dead = true;
      this.sim.ev('impact', null, { x: m.x, y: this.ground(m.x) + 0.2, breaks: 0 });
      if (this.flat(m.x, -0.4)) this.rocks.push({ id: m.id, x: m.x, r: m.r, t: 0 });
    }
    if (this.meteors.some((m) => m.dead)) this.meteors = this.meteors.filter((m) => !m.dead);
    for (const k of this.rocks) k.t++;
    if (this.rocks.some((k) => k.t >= ROCK_LIFE)) this.rocks = this.rocks.filter((k) => k.t < ROCK_LIFE);
  }

  // ---- Les baobabs : ils poussent, gonflent, explosent et disparaissent
  stepBaobabs() {
    if (--this.baobabT <= 0) {
      this.baobabT = this.pick(5, 10);
      if (this.baobabs.length < 3) {
        for (let k = 0; k < 24; k++) {
          const x = (this.rng() - 0.5) * this.P;
          if (!this.flat(x, 0.8) || this.baobabs.some((b) => Math.abs(this.near(b.x, x) - x) < 4)) continue;
          this.baobabs.push({ id: ++this.seq, x, t: 0 });
          this.sim.ev('sprout', null, { x, y: 0 });
          break;
        }
      }
    }
    for (const b of this.baobabs) {
      b.t++;
      if (b.t === WARN) this.sim.ev('bwarn', null, { x: b.x, y: 1 });
      if (b.t < BLOW) continue;
      this.sim.ev('bboom', null, { x: b.x, y: BLAST_Y });
      for (const f of this.sim.fighters) {
        if (!f.hittable()) continue;
        const [x, y] = this.seen({ x: b.x, y: 0 }, 0, BLAST_Y, f);
        const hb = f.hurtbox();
        if (!circleBox(x, y, BLAST_R, hb)) continue;
        this.sim.itemHit(f, { dmg: 13, ang: f.x >= x ? 55 : 125, bkb: 42, kbg: 72, by: -1, kind: 'baobab', x: clamp(x, hb[0], hb[2]), y: clamp(y, hb[1], hb[3]) });
      }
    }
    if (this.baobabs.some((b) => b.t >= BLOW)) this.baobabs = this.baobabs.filter((b) => b.t < BLOW);
  }

  // 0 : une pousse ; 1 : un arbre. Et la rougeur avant l'explosion, de 0 à 1.
  static size(b) {
    const u = Math.min(1, b.t / GROW);
    return u * u * (3 - 2 * u);
  }

  static heat(b) {
    return clamp((b.t - WARN) / (BLOW - WARN), 0, 1);
  }

  touch(f) {
    if (f.hitlag > 0) return;
    const D = this.D;
    // Le nuage violet : il empoisonne tant qu'on est dedans, et un moment après
    if (this.inHole(f.x, f.y) && f.poisonT <= D.poison.time - 100 && f.intang <= 0) {
      f.poison = D.poison;
      f.poisonT = D.poison.time;
      f.hurt(D.poison.dmg);
      this.sim.ev('poison', f, { x: f.x, y: f.y + 0.4 });
    }
    const y = f.y - this.ground(f.x);
    const L = this.lavaAt(f.x);
    if (L && y < 0.05) return f.burnSeat(D.burn, Math.sign(f.vx) || Math.sign(f.x - this.near(L.x, f.x)) || 1);
    if (y > 0.7 || f.burnT > 30 || f.intang > 0) return;
    for (const k of this.rocks) {
      const dx = f.x - this.near(k.x, f.x);
      if (Math.abs(dx) < k.r * 0.7 + f.w * 0.25) return f.burnSeat(D.ember, Math.sign(f.vx) || Math.sign(dx) || 1);
    }
  }
}
