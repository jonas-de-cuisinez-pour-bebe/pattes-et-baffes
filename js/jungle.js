// La jungle de Maxence (règles, sans rendu). La fleur fait rebondir (voir mushrooms dans stages.js), la clôture
// électrocute, on se balance de liane en liane, les sables mouvants avalent qui s'attarde, le singe lance deux noix de
// coco toutes les trois secondes et le hérisson garde le bout du pont. Le hasard vient du numéro du combat.

import { circleBox, clamp } from './geom.js';

const DT = 1 / 60;
const HAND = 0.85; // les mains, en part de la taille
export const SINK = 210; // images dans le sable avant d'y rester
export const EVERY = 180; // le singe : une salve toutes les trois secondes
export const THROW = [0, 16]; // deux noix par salve
export const ARM = 26; // il arme son bras avant
const COCO_G = 20;

export class Jungle {
  constructor(sim, stage, seed) {
    let a = (seed ^ 0x2545f491) >>> 0;
    this.rng = () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    this.sim = sim;
    this.D = stage.jungle;
    this.vines = this.D.vines.map((v, i) => ({ ...v, i, a: 0, w: 0, pa: 0 }));
    this.clock = EVERY; // images avant la prochaine salve
    this.cocos = [];
    this.n = 0;
    this.hog = { x: this.D.hog.x, px: this.D.hog.x, dir: -1, ball: 0 };
    this.bridge = stage.surf.find((s) => s.soft && s.y === this.D.hog.y && this.D.hog.x > s.L && this.D.hog.x < s.R);
  }

  step() {
    for (const f of this.sim.fighters) {
      if (f.vineCd > 0) f.vineCd--;
      if (f.vineOld > 0) f.vineOld--;
    }
    this.stepVines();
    this.stepMonkey();
    this.stepHog();
    for (const f of this.sim.fighters) {
      if (!f.alive || f.state === 'respawn') continue;
      this.fence(f);
      this.sand(f);
    }
  }

  busy(f) {
    return !f.alive || f.state === 'respawn' || f.hitlag > 0 || f.state === 'hitstun';
  }

  // ---- Les lianes : un pendule, que celui qui s'y tient pousse à gauche ou à droite
  stepVines() {
    const F = this.sim.fighters;
    for (const v of this.vines) {
      v.pa = v.a;
      let push = 0;
      let on = 0;
      for (const f of F) {
        if (f.state !== 'vine' || f.vine !== v.i) continue;
        on++;
        push += f.vinePush;
      }
      const acc = (-40 / v.len) * Math.sin(v.a) + clamp(push, -1, 1) * 3.5 * Math.cos(v.a) + (on ? 0 : 0.3 * Math.sin(this.sim.frame * 0.02 + v.i * 1.7));
      v.w = (v.w + acc * DT) * (1 - (on ? 0.25 : 1.4) * DT);
      v.a += v.w * DT;
      if (v.a < v.min || v.a > v.max) {
        v.a = clamp(v.a, v.min, v.max);
        v.w *= -0.25;
      }
    }
    for (const f of F) {
      if (f.state === 'vine') {
        if (f.hitlag <= 0) this.place(f);
      } else if (f.state === 'air' && !f.grounded && f.hitlag <= 0 && f.vineCd <= 0 && !f.in.d && !f.gliding && f.stuckT <= 0) this.reach(f);
    }
  }

  place(f) {
    const v = this.vines[f.vine];
    f.x = v.x + Math.sin(v.a) * f.vineR;
    f.y = v.y - Math.cos(v.a) * f.vineR - f.h * HAND;
  }

  // En l'air, les mains touchent une liane : on l'attrape, avec son élan
  reach(f) {
    for (const v of this.vines) {
      if (f.vineOld > 0 && f.vine === v.i) continue;
      const dx = f.x - v.x;
      const dy = f.y + f.h * HAND - v.y;
      const s = Math.sin(v.a);
      const c = Math.cos(v.a);
      const r = dx * s - dy * c;
      if (r < 0.9 || r > v.len + 0.35 || Math.abs(dx * c + dy * s) > 0.5) continue;
      f.vine = v.i;
      f.vineR = Math.min(r, v.len);
      f.vinePush = 0;
      v.w = clamp(v.w * 0.5 + (((f.vx + f.kx) * c + (f.vy + f.ky) * s) / Math.max(2, f.vineR)) * 0.75, -3, 3);
      f.vx = f.vy = f.kx = f.ky = 0;
      f.bufJ = f.djDelay = 0;
      f.resetAir();
      f.setState('vine');
      this.place(f);
      this.sim.ev('vine', f, { x: f.x, y: f.y + f.h * HAND });
      return;
    }
  }

  // Lâcher : on garde l'élan de la liane
  letGo(f, dir, jump) {
    const v = this.vines[f.vine];
    const t = v.w * f.vineR;
    const vx = t * Math.cos(v.a) + dir * f.c.air * (jump ? 0.7 : 0);
    f.vx = clamp(vx, -f.c.air, f.c.air);
    f.kx = clamp(vx - f.vx, -5, 5);
    f.vy = clamp(t * Math.sin(v.a), 0, 5) + (jump ? f.jumpV * 0.92 : 0);
    f.ky = 0;
    f.vineCd = 12;
    f.vineOld = 45;
    f.jumpsLeft = f.c.jumps - 1;
    f.setState('air');
  }

  // Renvoie faux si l'on lâche pour frapper ou lancer : le coup part dans la même image
  hang(f, I) {
    const v = this.vines[f.vine];
    const dir = (I.r ? 1 : 0) - (I.l ? 1 : 0);
    if (f.bufA > 0 || f.bufT > 0) {
      this.letGo(f, dir, false);
      return false;
    }
    if (dir) f.facing = dir;
    f.vinePush = dir;
    // « Haut » sert à grimper : au clavier, c'est aussi la touche Saut des flèches, donc il faut une direction avec
    if (f.bufJ > 0 && f.t > 6 && (!I.u || dir)) {
      f.bufJ = 0;
      this.letGo(f, dir, true);
      this.sim.ev('jump', f);
      return true;
    }
    if (I.u && !dir) f.vineR = Math.max(1, f.vineR - 4.2 * DT);
    else if (I.d) {
      f.vineR += 5.5 * DT;
      if (f.vineR > v.len + 0.05) this.letGo(f, 0, false);
    }
    return true;
  }

  // ---- La clôture électrique : on reste figé, tout secoué, puis on bondit
  fence(f) {
    const E = this.D.fence;
    if (f.hitlag > 0 || f.y >= E.top || f.y < -3 || f.x < E.L || f.x > E.R) return;
    f.hurt(E.dmg);
    f.move = null;
    f.chargeF = 0;
    f.chargeMul = 1;
    f.dizzy = 0;
    f.grounded = false;
    f.gnd = -1;
    f.y = E.top;
    f.vx *= 0.4;
    f.state = 'air';
    f.popUp(E.up);
    f.hitlag = 22;
    f.pend = null;
    f.zapT = 22;
    f.burnT = 60;
    f.prick = true;
    this.sim.ev('zap', f, { x: f.x, y: E.top });
  }

  // ---- Les sables mouvants : on s'enfonce tant qu'on a les pieds dedans, sauter aide à en sortir
  sand(f) {
    const Q = this.D.sand;
    const inside = f.x > Q.L && f.x < Q.R;
    if (f.grounded && f.gnd === this.D.sandSurf && inside) {
      if (!f.sandy) this.sim.ev('sand', f, { x: f.x, y: 0 });
      f.sandy = true;
      f.sink += 1 / SINK;
      const top = f.c.run * (1 - 0.6 * f.sink);
      f.vx = clamp(f.vx, -top, top);
      if (Math.floor(f.sink * 5) > Math.floor((f.sink - 1 / SINK) * 5)) this.sim.ev('glou', f, { x: f.x, y: 0, k: f.sink });
      if (f.sink >= 1) {
        f.grounded = false;
        f.gnd = -1;
        this.sim.ev('swallow', f, { x: f.x, y: 0 });
        this.sim.ko(f, 0);
        f.sink = 0;
        f.sandy = false;
      }
      return;
    }
    if (f.sandy && !f.grounded && f.vy > 0 && f.state === 'air') {
      f.vy *= 1 - 0.5 * f.sink; // le sable retient
      f.sink = Math.max(0, f.sink - 0.2);
    }
    f.sandy = false;
    f.sink = f.grounded ? 0 : Math.max(0, f.sink - DT);
  }

  // ---- Le singe
  stepMonkey() {
    this.clock--;
    const t = -this.clock;
    if (this.clock === ARM) this.sim.ev('monkey', null, { x: this.D.monkey.x, y: this.D.monkey.y });
    THROW.forEach((at, k) => {
      if (t === at) this.toss(k);
    });
    if (t >= THROW[THROW.length - 1]) this.clock = EVERY - t;
    const S = this.sim.stage;
    for (const c of this.cocos) {
      c.px = c.x;
      c.py = c.y;
      c.vy -= COCO_G * DT;
      c.x += c.vx * DT;
      c.y += c.vy * DT;
      c.t++;
      if (c.t > 6) this.strike(c);
      if (c.gone) continue;
      if (c.vy < 0 && c.t > 10) {
        for (const s of S.surf) {
          if (c.py - 0.3 < s.y || c.y - 0.3 >= s.y || c.x < s.L || c.x > s.R) continue;
          this.crack(c, s.y, s.i === this.D.sandSurf && c.x > this.D.sand.L && c.x < this.D.sand.R ? 1 : 0);
          break;
        }
      }
      if (c.y < S.blast.B || Math.abs(c.x) > 30) c.gone = true;
    }
    if (this.cocos.some((c) => c.gone)) this.cocos = this.cocos.filter((c) => !c.gone);
  }

  // La première noix vise quelqu'un à portée, la seconde un autre, ou tombe au hasard sur le pont
  toss(k) {
    const M = this.D.monkey;
    const near = this.sim.fighters.filter((f) => f.alive && f.state !== 'respawn' && Math.abs(f.x - M.x) < M.range);
    if (k === 0) this.aimed = -1;
    const list = near.filter((f) => f.idx !== this.aimed);
    let tx = -1 + this.rng() * 11;
    let ty = 7;
    if (list.length) {
      const f = list[Math.floor(this.rng() * list.length)];
      this.aimed = f.idx;
      tx = f.x + (this.rng() - 0.5) * 4.4;
      ty = f.y + f.h * 0.5;
    }
    const x = M.x + (k ? 0.75 : -0.75);
    const y = M.y + 2.1;
    const T = 0.62 + Math.hypot(tx - x, ty - y) * 0.055;
    this.cocos.push({ id: this.n++, x, y, px: x, py: y, vx: (tx - x) / T, vy: (ty - y) / T + (COCO_G * T) / 2, t: 0, gone: false });
    this.sim.ev('toss', null, { x, y, k });
  }

  strike(c) {
    const M = this.D.monkey;
    for (const f of this.sim.fighters) {
      if (!f.hittable() || f.hitlag > 0 || !circleBox(c.x, c.y, 0.36, f.hurtbox())) continue;
      if (!this.sim.itemHit(f, { dmg: M.dmg, ang: c.vx < 0 ? 125 : 55, bkb: 30, kbg: 45, by: -1, kind: 'coco', x: c.x, y: c.y })) continue;
      this.crack(c, c.y - 0.3, 0);
      return;
    }
  }

  crack(c, y, soft) {
    c.gone = true;
    this.sim.ev('crack', null, { x: c.x, y, soft });
  }

  // ---- Le hérisson : il va et vient au bout du pont, et se met en boule quand on le touche
  stepHog() {
    const H = this.hog;
    const Q = this.D.hog;
    H.px = H.x;
    if (H.ball > 0) H.ball--;
    else {
      H.x += H.dir * 0.7 * DT;
      if (Math.abs(H.x - Q.x) > Q.walk) H.dir = H.x > Q.x ? -1 : 1;
    }
    for (const f of this.sim.fighters) {
      if (this.busy(f) || f.burnT > 45 || f.y > Q.y + 0.75 || f.y < Q.y - 0.35 || Math.abs(f.x - H.x) > 0.42 + f.w * 0.3) continue;
      const dir = f.x < H.x ? -1 : 1;
      f.hurt(Q.dmg);
      f.move = null;
      f.chargeF = 0;
      f.chargeMul = 1;
      f.dizzy = 0;
      f.grounded = false;
      f.gnd = -1;
      f.y += 0.02;
      f.state = 'air';
      f.popUp(Q.up);
      f.vx = dir * 5;
      f.burnT = 60;
      f.prick = true;
      H.ball = 50;
      this.sim.ev('prick', f, { x: f.x, y: f.y + 0.3 });
    }
  }
}
