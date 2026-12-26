// La planète qui s'effrite (règles, sans rendu) : les bouts de planète qui tombent, les boules marron,
// l'extraterrestre, les points rouges et l'étoile filante. Chaque combat a sa propre copie des surfaces,
// car ici elles bougent. Le hasard vient du numéro du combat : on peut rejouer un match à l'identique.

import { circleBox } from './geom.js';

const DT = 1 / 60;
const CRACK = 55; // images entre l'impact et la chute du bout de planète
const GONE = 480; // images avant qu'il repousse
const BACK = 60; // images pendant lesquelles il repousse
const MAX_BROKEN = 3; // jamais plus de trois bouts en moins à la fois
export const STUCK = 600; // l'extraterrestre : dix secondes sans pouvoir bouger
export const TURN = 600; // un tour de planète de l'étoile filante
const ENTER = 270; // son arrivée, depuis le bas à gauche

export class Space {
  constructor(sim, stage, seed) {
    let a = (seed ^ 0x3c6ef372) >>> 0;
    this.rng = () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    this.sim = sim;
    this.D = stage.space;
    const surf = stage.surf.map((s) => ({ ...s, home: { L: s.L, R: s.R, y: s.y }, mode: 'ok', t: 0, vy: 0, dx: 0, dy: 0 }));
    this.stage = { ...stage, surf, soft: surf.filter((s) => s.soft) };
    this.surf = surf;
    this.chunks = surf.filter((s) => s.soft && !s.star);
    this.star = surf.find((s) => s.star);
    this.starMode = 'wait';
    this.starT = this.pick(8, 14);
    this.starA = 0;
    this.starX = 0;
    this.starY = -99;
    this.balls = [];
    this.ballT = this.pick(5, 8);
    this.seq = 0;
    this.alien = { x: 0, dir: 1, mode: 'walk', t: 120 };
    this.hots = this.D.hots.map((h) => ({ ...h, s: surf.find((s) => Math.abs(s.y - h.y) < 0.01 && h.x > s.L && h.x < s.R) }));
    this.hide(this.star);
  }

  pick(a, b) {
    return Math.round((a + (b - a) * this.rng()) * 60);
  }

  hide(s) {
    s.off = true;
    s.L = 1e6;
    s.R = -1e6;
    s.y = -99;
  }

  // Une surface se déplace : ce qui est posé dessus part avec elle.
  // Si elle tombe, la première surface croisée en dessous récupère ce qui est posé dessus.
  shift(s, dx, dy, chute = false) {
    const haut = s.y;
    s.dx = dx;
    s.dy = dy;
    s.L += dx;
    s.R += dx;
    s.y += dy;
    const dessous = (x) => {
      let best = null;
      if (chute) for (const q of this.surf) if (q !== s && !q.off && q.y <= haut && q.y > s.y && x >= q.L && x <= q.R && (!best || q.y > best.y)) best = q;
      return best;
    };
    for (const f of this.sim.fighters) {
      if (!f.alive || !f.grounded || f.gnd !== s.i) continue;
      f.x += dx;
      const q = dessous(f.x);
      f.y = (q || s).y;
      if (!q) continue;
      f.gnd = q.i;
      f.ev('land');
    }
    for (const it of this.sim.items) {
      if ((it.state !== 'ground' && it.state !== 'trap') || it.gnd !== s.i) continue;
      it.x += dx;
      it.y += dy;
      const q = dessous(it.x);
      if (!q) continue;
      it.y += q.y - s.y;
      it.gnd = q.i;
    }
  }

  step() {
    for (const s of this.chunks) this.stepChunk(s);
    this.stepStar();
    this.stepBalls();
    this.stepAlien();
    for (const f of this.sim.fighters) if (f.alive && f.state !== 'respawn') this.touch(f);
  }

  // ---- Les bouts de planète : fissurés, ils tombent avec celui qui est dessus
  // (jusqu'à la première surface en dessous), puis repoussent
  stepChunk(s) {
    if (s.mode === 'ok') return;
    s.t++;
    s.dy = 0;
    if (s.mode === 'crack' && s.t >= CRACK) {
      s.mode = 'fall';
      s.vy = 0;
      this.sim.ev('chunk', null, { x: (s.L + s.R) / 2, y: s.y });
    } else if (s.mode === 'fall') {
      s.vy = Math.max(-10, s.vy - 11 * DT);
      this.shift(s, 0, s.vy * DT, true);
      if (s.y < this.stage.blast.B - 5) {
        this.hide(s);
        s.mode = 'gone';
        s.t = 0;
      }
    } else if (s.mode === 'gone' && s.t >= GONE) {
      s.mode = 'back';
      s.t = 0;
    } else if (s.mode === 'back' && s.t >= BACK) {
      Object.assign(s, s.home, { mode: 'ok', off: false, t: 0, dy: 0 });
    }
  }

  // ---- Les boules marron : elles foncent sur la planète et cassent le premier bout touché
  launchBall() {
    const R = this.rng;
    const ok = this.chunks.filter((s) => s.mode === 'ok');
    if (!ok.length) return;
    // Une fois sur trois, vers le bout où quelqu'un se tient
    const under = this.sim.fighters.filter((f) => f.alive && f.grounded).map((f) => this.surf[f.gnd]).filter((s) => ok.includes(s));
    const s = under.length && R() < 0.35 ? under[Math.floor(R() * under.length)] : ok[Math.floor(R() * ok.length)];
    const side = R() < 0.7 ? 1 : -1; // surtout par la droite, comme sur le dessin
    const x = side * 27;
    const y = -1 + 20 * R();
    const tx = (s.L + s.R) / 2 + (R() - 0.5) * 1.5;
    const n = Math.hypot(tx - x, s.y - y);
    const v = 11.5 + 3 * R();
    this.balls.push({ id: ++this.seq, x, y, px: x, py: y, vx: ((tx - x) / n) * v, vy: ((s.y - y) / n) * v, r: 0.8 + 0.25 * R(), hit: [], t: 0 });
    this.sim.ev('ball', null, { x, y });
  }

  stepBalls() {
    if (--this.ballT <= 0) {
      this.launchBall();
      // De temps en temps, elles arrivent en rafale
      if (this.volley > 0) this.volley--;
      else if (this.rng() < 0.25) this.volley = 2;
      this.ballT = this.volley > 0 ? 40 : this.pick(3.5, 7);
    }
    for (const b of this.balls) {
      b.px = b.x;
      b.py = b.y;
      b.t++;
      b.x += b.vx * DT;
      b.y += b.vy * DT;
      for (const f of this.sim.fighters) {
        if (b.hit.includes(f.idx) || !f.hittable() || !circleBox(b.x, b.y, b.r, f.hurtbox())) continue;
        b.hit.push(f.idx);
        this.sim.itemHit(f, { dmg: 9, ang: b.vx > 0 ? 50 : 130, bkb: 34, kbg: 55, by: -1, kind: 'ball', x: b.x, y: b.y });
      }
      // La planète pleine l'arrête sans casser ; un bout de planète se fissure
      const c = this.stage.blocks[0];
      let s = null;
      if (circleBox(b.x, b.y, b.r, [c.L, c.bottom, c.R, c.top])) s = this.surf[c.surf];
      else s = this.chunks.find((q) => q.mode === 'ok' && circleBox(b.x, b.y, b.r, [q.L, q.y - 0.7, q.R, q.y]));
      if (s) {
        b.dead = true;
        const breaks = s.soft && this.chunks.filter((q) => q.mode !== 'ok').length < MAX_BROKEN;
        if (breaks) {
          s.mode = 'crack';
          s.t = 0;
        }
        this.sim.ev('impact', null, { x: b.x, y: b.y, breaks: breaks ? 1 : 0 });
      } else if (Math.abs(b.x) > 30 || b.y < -16 || b.y > 32) b.dead = true;
    }
    if (this.balls.some((b) => b.dead)) this.balls = this.balls.filter((b) => !b.dead);
  }

  // ---- L'étoile filante : elle arrive, fait trois tours de la planète, puis tombe dans le vide
  stepStar() {
    const s = this.star;
    const { cx, cy, rx, ry, hw } = this.D.orbit;
    this.starT--;
    if (this.starMode === 'wait') {
      if (this.starT > 0) return;
      this.starMode = 'in';
      this.starT = ENTER;
      this.starAge = 0;
      this.sim.ev('starin');
    }
    let x;
    let y;
    if (this.starMode === 'fall') {
      this.starVy = Math.max(-13, this.starVy - 9 * DT);
      x = this.starX + this.starVx * DT;
      y = this.starY + this.starVy * DT;
    } else {
      this.starAge++;
      // L'angle décroît : elle monte à gauche, passe au-dessus, redescend à droite
      const a = ((ENTER - this.starAge) / TURN) * Math.PI * 2;
      const far = this.starMode === 'in' ? 1 + 1.1 * (this.starT / ENTER) ** 2 : 1;
      x = cx + rx * far * Math.cos(a);
      y = cy + ry * far * Math.sin(a);
      if (this.starMode === 'in' && this.starT <= 0) {
        this.starMode = 'orbit';
        this.starT = 3 * TURN;
      } else if (this.starMode === 'orbit') {
        if (this.starT === 100) this.sim.ev('starwarn', null, { x, y });
        if (this.starT <= 0) {
          this.starMode = 'fall';
          this.starVx = (x - this.starX) / DT;
          this.starVy = (y - this.starY) / DT;
          this.sim.ev('starfall', null, { x, y });
        }
      }
    }
    if (s.off) {
      Object.assign(s, { off: false, L: x - hw, R: x + hw, y, dx: 0, dy: 0 });
    } else this.shift(s, x - this.starX, y - s.y, this.starMode === 'fall');
    this.starX = x;
    this.starY = y;
    if (this.starMode === 'fall' && y < this.stage.blast.B - 5) {
      this.hide(s);
      this.starMode = 'wait';
      this.starT = this.pick(12, 22);
    }
  }

  // ---- L'extraterrestre : il se dandine au milieu ; qui roule dessus ne peut plus bouger pendant dix secondes
  stepAlien() {
    const A = this.alien;
    A.t--;
    // Sa victime s'est libérée plus tôt que prévu : il revient plus tôt aussi
    if (A.mode === 'hide' && A.t > 150 && !this.sim.fighters.some((f) => f.stuckT > 0)) A.t = 150;
    if (A.mode === 'walk') {
      A.x += A.dir * 1.1 * DT;
      if (Math.abs(A.x) > this.D.alien.range) A.dir = -Math.sign(A.x);
      else if (A.t <= 0) {
        A.t = this.pick(1, 3);
        if (this.rng() < 0.5) A.dir = -A.dir;
      }
    } else if (A.t <= 0) {
      // Parti se cacher dans son trou, il ressort une fois sa victime libérée
      if (A.mode === 'hide') {
        A.mode = 'out';
        A.t = 50;
      } else {
        A.mode = 'walk';
        A.t = 120;
      }
    }
  }

  touch(f) {
    if (f.hitlag > 0) return;
    const A = this.alien;
    if (A.mode === 'walk' && f.stuckT <= 0 && f.alienCd <= 0 && f.intang <= 0 && Math.abs(f.x - A.x) < 0.45 + f.w * 0.3 && f.y < 0.9 && f.y > -0.5 && f.vy <= 0.5) {
      A.mode = 'hide';
      A.t = STUCK + 150;
      f.getStuck(STUCK);
      this.sim.ev('alien', f, { x: A.x, y: 0 });
      return;
    }
    if (!f.grounded) return;
    for (const h of this.hots) {
      if (h.s.off || f.gnd !== h.s.i) continue;
      const x = h.x;
      if (Math.abs(f.x - x) > h.hw + 0.1) continue;
      f.burnSeat(this.D.burn, Math.sign(f.vx) || Math.sign(f.x - x) || 1);
      return;
    }
  }
}
