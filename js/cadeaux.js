// Le monde de Noël de Noé (règles, sans rendu). Toucher le Père Noël ouvre un des deux cadeaux bleus : un objet
// en sort. Toutes les 30 secondes, le lutin fait exploser un des deux cadeaux noirs, qui revient plus tard.
// On marche sur les cadeaux : chaque combat a donc sa propre copie des surfaces. Le hasard vient du numéro du combat.

import { circleBox, clamp } from './geom.js';
import { addItem, ITEM_KINDS } from './items.js';

export const EVERY = 1800; // trente secondes entre deux explosions
export const WARN = 180; // le lutin prévient trois secondes avant
export const FLY = 32; // la magie du Père Noël vole jusqu'au cadeau
export const SHUT = 120; // couvercle refermé
const GONE = 540; // images avant qu'un nouveau cadeau noir arrive
export const BACK = 45;
const REST = 120; // le Père Noël souffle un peu entre deux cadeaux

export class Noel {
  constructor(sim, stage, seed) {
    let a = (seed ^ 0x1f83d9ab) >>> 0;
    this.rng = () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    this.sim = sim;
    this.D = stage.noel;
    const surf = stage.surf.map((s) => ({ ...s, home: { L: s.L, R: s.R, y: s.y } }));
    this.stage = { ...stage, surf, soft: surf.filter((s) => s.soft) };
    const gift = (g) => ({ ...g, x: (g.L + g.R) / 2, s: surf.find((s) => s.soft && s.L === g.L && s.y === g.y), mode: 'ok', t: 0 });
    this.blues = this.D.blues.map(gift);
    this.blacks = this.D.blacks.map(gift);
    this.santa = { cd: 0, joy: 0, n: 0, used: [false, false] };
    this.clock = EVERY; // compte à rebours du lutin
    this.next = -1; // le cadeau noir désigné
    this.bag = [];
  }

  step() {
    this.stepSanta();
    this.stepBlues();
    this.stepElf();
    this.stepBlacks();
  }

  // ---- Le Père Noël : un corps ou un coup qui le touche. Rester collé ne compte qu'une fois.
  touched(f) {
    if (!f.alive || f.state === 'respawn') return false;
    const { x, hw, h } = this.D.santa;
    const box = [x - hw, 0, x + hw, h];
    const b = f.hurtbox();
    if (b[0] < box[2] && b[2] > box[0] && b[1] < box[3]) return true;
    if (f.state !== 'attack' || !f.move) return false;
    return f.move.hits.some((g) => f.mf >= g.f0 && f.mf <= g.f1 && g.boxes.some(([bx, by, r]) => circleBox(f.x + bx * f.facing, f.y + by, r, box)));
  }

  stepSanta() {
    const P = this.santa;
    if (P.cd > 0) P.cd--;
    if (P.joy > 0) P.joy--;
    for (const f of this.sim.fighters) {
      if (!this.touched(f)) {
        P.used[f.idx] = false;
        continue;
      }
      if (P.used[f.idx] || P.cd > 0) continue;
      const shut = this.blues.filter((g) => g.mode === 'ok');
      if (!shut.length) continue;
      const g = shut[Math.floor(this.rng() * shut.length)];
      g.mode = 'open';
      g.t = 0;
      g.to = f.idx;
      P.used[f.idx] = true;
      P.cd = REST;
      P.joy = 90;
      P.n++;
      this.sim.ev('hoho', null, { x: this.D.santa.x, y: this.D.santa.h });
    }
  }

  // ---- Les cadeaux bleus : le couvercle saute, un objet sort
  kind() {
    if (!this.bag.length) {
      this.bag = ITEM_KINDS.slice();
      for (let i = this.bag.length - 1; i > 0; i--) {
        const j = Math.floor(this.rng() * (i + 1));
        [this.bag[i], this.bag[j]] = [this.bag[j], this.bag[i]];
      }
    }
    return this.bag.pop();
  }

  stepBlues() {
    for (const g of this.blues) {
      if (g.mode !== 'open') continue;
      g.t++;
      if (g.t === FLY) {
        // Il part vers celui qui a touché le Père Noël, et retombe devant le cadeau ou dessus
        const f = this.sim.fighters[g.to];
        const it = addItem(this.sim, this.kind(), g.x, g.y + 0.4, 'loose');
        it.vx = (Math.sign(f.x - g.x) || 1) * (1.5 + 3.5 * this.rng());
        it.vy = 14;
        this.sim.ev('gift', null, { x: g.x, y: g.y, w: g.R - g.L, kind: it.kind });
        for (const o of this.sim.fighters) {
          if (!o.grounded || o.gnd !== g.s.i || !o.alive || o.hitlag > 0 || o.state === 'hitstun') continue;
          this.lift(o); // debout sur le couvercle : un petit bond, sans mal
          o.popUp(2.2);
        }
      } else if (g.t >= SHUT) {
        g.mode = 'ok';
        g.t = 0;
      }
    }
  }

  lift(f) {
    f.grounded = false;
    f.gnd = -1;
    f.y += 0.02;
  }

  // ---- Le lutin : il montre un cadeau noir, compte trois secondes, et boum
  stepElf() {
    this.clock--;
    if (this.clock === WARN) {
      const ok = this.blacks.filter((g) => g.mode === 'ok');
      const g = ok[Math.floor(this.rng() * ok.length)];
      this.next = this.blacks.indexOf(g);
      g.mode = 'warn';
      g.t = 0;
    }
    if (this.clock > 0) {
      if (this.clock <= WARN && this.clock % 60 === 0) this.sim.ev('nwarn', null, { n: this.clock / 60 });
      return;
    }
    this.explode(this.blacks[this.next]);
    this.next = -1;
    this.clock = EVERY;
  }

  explode(g) {
    const cy = g.y * 0.55;
    const s = g.s;
    this.sim.ev('nboom', null, { x: g.x, y: cy, r: g.r });
    for (const f of this.sim.fighters) {
      const on = f.alive && f.grounded && f.gnd === s.i;
      const hb = f.hurtbox();
      if (f.hittable() && f.hitlag === 0 && circleBox(g.x, cy, g.r, hb)) {
        this.sim.itemHit(f, { dmg: 18, ang: f.x >= g.x ? 58 : 122, bkb: 48, kbg: 78, by: -1, kind: 'cadeau', x: clamp(g.x, hb[0], hb[2]), y: clamp(cy, hb[1], hb[3]) });
      }
      if (!on) continue;
      this.lift(f); // plus rien sous les pieds
      if (f.state !== 'hitstun') {
        f.move = null;
        f.setState('air');
      }
    }
    for (const it of this.sim.items) {
      if ((it.state !== 'ground' && it.state !== 'trap') || it.gnd !== s.i) continue;
      it.state = 'loose';
      it.gnd = -1;
      it.vx = (this.rng() - 0.5) * 6;
      it.vy = 9;
    }
    g.mode = 'gone';
    g.t = 0;
    Object.assign(s, { off: true, L: 1e6, R: -1e6, y: -99 });
  }

  stepBlacks() {
    for (const g of this.blacks) {
      if (g.mode === 'ok') continue;
      g.t++;
      if (g.mode === 'gone' && g.t >= GONE) {
        g.mode = 'back';
        g.t = 0;
        this.sim.ev('nback', null, { x: g.x, y: 0 });
      } else if (g.mode === 'back' && g.t >= BACK) {
        g.mode = 'ok';
        g.t = 0;
        Object.assign(g.s, g.s.home, { off: false });
      }
    }
  }
}
