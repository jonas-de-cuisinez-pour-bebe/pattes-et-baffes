// Le monde de Mars de Maxence (règles, sans rendu). La gravité est faible et l'on vole : Saut maintenu en l'air fait
// monter, puis planer, puis on perd peu à peu de l'altitude. Le Martien pique les fesses de qui s'approche de ses
// épées, la fusée décolle de temps en temps avec ceux qui sont dessus ou à côté, les cratères font rebondir et le
// soleil brûle. La fusée se déplace : chaque combat a sa propre copie des surfaces. Le hasard vient du numéro du combat.

const DT = 1 / 60;
const approach = (v, t, d) => (v < t ? Math.min(v + d, t) : Math.max(v - d, t));

export const FLIGHT = 150; // images de vol avec une réserve pleine
export const AIM = 12; // le Martien arme ses épées
export const STAB = 9; // puis il pique
export const REST = 34;
export const COUNT = 180; // la fusée compte trois secondes avant de partir
export const LAND = 130; // elle se repose doucement
const AWAY = 420; // images passées dans l'espace
const GRAB = 24; // on peut encore se faire emporter juste après le décollage

export class Mars {
  constructor(sim, stage, seed) {
    let a = (seed ^ 0x3c6ef372) >>> 0;
    this.rng = () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    this.sim = sim;
    this.D = stage.mars;
    const surf = stage.surf.map((s) => ({ ...s, home: { L: s.L, R: s.R, y: s.y } }));
    this.stage = { ...stage, surf, soft: surf.filter((s) => s.soft) };
    this.martian = { mode: 'idle', t: 0, dir: 1, n: 0 };
    const top = this.D.rocket.h;
    // up : hauteur au-dessus du sol ; t : images restantes (ok, warn) ou écoulées (fly, gone, back)
    this.rocket = { mode: 'ok', t: this.pick(11, 18), up: 0, n: 0, s: surf.find((s) => s.soft && s.y === top) };
  }

  pick(a, b) {
    return Math.round((a + (b - a) * this.rng()) * 60);
  }

  step() {
    for (const f of this.sim.fighters) {
      if (f.rideCd > 0) f.rideCd--;
      if (f.sunCd > 0) f.sunCd--;
    }
    this.stepRocket();
    this.stepMartian();
    for (const f of this.sim.fighters) {
      if (!f.alive || f.state === 'respawn' || f.state === 'ride' || f.hitlag > 0 || f.state === 'hitstun') continue;
      this.craters(f);
      this.sun(f);
    }
  }

  // ---- Voler : la réserve se vide tant qu'on tient Saut ; pleine on monte, à moitié on plane, vide on retombe
  fly(f, I) {
    f.flying = false;
    if (f.state !== 'air' || !I.j || f.fuel <= 0 || f.fastFall || f.ky > 1) return;
    const v = 4.8 * f.fuel - 1.5;
    if (f.vy > v) return;
    f.fuel = Math.max(0, f.fuel - 1 / FLIGHT);
    f.vy = approach(f.vy, v, f.g * DT + 0.5);
    f.firstJump = false; // lâcher Saut ne coupe pas le vol
    f.flying = true;
  }

  // ---- Les cratères : on y rebondit, d'autant plus haut qu'ils sont grands
  craters(f) {
    if (!f.grounded || f.gnd !== 0) return;
    this.D.craters.forEach((c, i) => {
      if (!f.grounded || Math.abs(f.x - c.x) > c.hw) return;
      this.lift(f);
      f.popUp(c.up);
      this.sim.ev('spring', f, { i, k: c.up / 8, x: f.x, y: 0.1 });
    });
  }

  lift(f) {
    f.grounded = false;
    f.gnd = -1;
    f.y += 0.02;
  }

  // ---- Le soleil : trop près, il brûle les fesses et l'on repart vers le bas
  sun(f) {
    const S = this.D.sun;
    if (f.sunCd > 0 || Math.hypot(f.x - S.x, f.y + f.h / 2 - S.y) > S.burn) return;
    f.sunCd = 50;
    f.burnSeat({ dmg: S.dmg, up: 0.8 }, 1);
    f.vx = 8;
  }

  // ---- Le Martien : il arme, il pique, il souffle
  near(f, more) {
    const M = this.D.martian;
    return f.alive && f.state !== 'respawn' && f.state !== 'ride' && f.y < M.h && f.y > -0.6 && Math.abs(f.x - M.x) < M.hw + f.w * 0.25 + more;
  }

  stepMartian() {
    const A = this.martian;
    const M = this.D.martian;
    const go = (mode) => {
      A.mode = mode;
      A.t = 0;
    };
    A.t++;
    if (A.mode === 'idle') {
      const f = this.sim.fighters.find((q) => this.near(q, 0.35));
      if (!f) return;
      A.dir = f.x < M.x ? -1 : 1;
      go('aim');
    } else if (A.mode === 'aim' && A.t >= AIM) {
      go('stab');
      this.sim.ev('mstab', null, { x: M.x, y: 2.2 });
    } else if (A.mode === 'rest' && A.t >= REST) go('idle');
    if (A.mode !== 'stab') return;
    for (const f of this.sim.fighters) if (this.near(f, 0) && f.hitlag === 0 && f.state !== 'hitstun' && f.burnT < 45) this.prick(f);
    if (A.t >= STAB) go('rest');
  }

  prick(f) {
    const M = this.D.martian;
    // Qui a déjà passé le milieu ressort de l'autre côté
    const dir = f.x < M.x ? -1 : 1;
    this.martian.dir = dir;
    this.martian.n++;
    f.hurt(M.dmg);
    f.move = null;
    f.chargeF = 0;
    f.chargeMul = 1;
    f.dizzy = 0;
    this.lift(f);
    f.popUp(M.up);
    f.vx = dir * 6;
    f.burnT = 60;
    f.prick = true;
    this.sim.ev('prick', f, { x: f.x, y: f.y + 0.3 });
  }

  // ---- La fusée
  stepRocket() {
    const R = this.rocket;
    const go = (mode, t = 0) => {
      R.mode = mode;
      R.t = t;
    };
    if (R.mode === 'ok') {
      if (--R.t > 0) return;
      go('warn', COUNT);
    }
    if (R.mode === 'warn') {
      if (R.t > 0) {
        if (R.t % 60 === 0) this.sim.ev('rwarn', null, { n: R.t / 60 });
        R.t--;
        return;
      }
      go('fly');
      R.n++;
      this.sim.ev('rgo', null, { x: this.D.rocket.x, y: 0 });
    }
    R.t++;
    if (R.mode === 'fly') {
      if (R.t <= GRAB) for (const f of this.sim.fighters) this.grab(f);
      const d = Math.min(12, R.t * DT * 4.2) * DT;
      R.up += d;
      this.shift(d);
      this.lose();
      if (R.up > this.stage.blast.T + 3) {
        this.drop();
        go('gone');
      }
    } else if (R.mode === 'gone' && R.t >= AWAY) {
      go('back');
      this.sim.ev('rback', null, { x: this.D.rocket.x, y: 0 });
    } else if (R.mode === 'back') {
      R.up = 26 * (1 - Math.min(1, R.t / LAND)) ** 2;
      if (R.t < LAND) return;
      R.up = 0;
      Object.assign(R.s, R.s.home, { off: false });
      go('ok', this.pick(13, 24));
    }
  }

  // Dessus ou à côté, la fusée nous emmène
  beside(f, more = 0) {
    const Q = this.D.rocket;
    return Math.abs(f.x - Q.x) < Q.near + more && f.y > this.rocket.up - 0.5 && f.y < this.rocket.up + Q.h - 0.3;
  }

  grab(f) {
    const s = f.state;
    if (!f.alive || s === 'ride' || s === 'respawn' || s === 'hitstun' || s === 'ledge' || s === 'climb' || f.hitlag > 0 || f.rideCd > 0 || !this.beside(f)) return;
    f.rideSide = f.x < this.D.rocket.x ? -1 : 1;
    f.rideY = Math.max(0.7, f.y - this.rocket.up);
    f.move = null;
    f.chargeF = 0;
    f.chargeMul = 1;
    f.dizzy = 0;
    f.grounded = false;
    f.gnd = -1;
    f.vx = f.vy = f.kx = f.ky = 0;
    f.bufA = f.bufJ = f.bufT = f.djDelay = 0;
    f.gliding = f.flying = false;
    f.resetAir();
    f.setState('ride');
    this.sim.ev('ride', f, { x: f.x, y: f.y + 0.6 });
  }

  // Accroché à la fusée : n'importe quelle touche fait lâcher. Saut donne de l'élan.
  ride(f, I) {
    const Q = this.D.rocket;
    f.facing = -f.rideSide;
    f.x = approach(f.x, Q.x + f.rideSide * Q.grip, 0.12);
    f.y = approach(f.y, this.rocket.up + f.rideY, 0.4);
    if (f.t < 10 || !(I.pj || I.pl || I.pr || I.pd || I.pa || I.pt)) return;
    const dir = (I.r ? 1 : 0) - (I.l ? 1 : 0) || f.rideSide;
    f.rideCd = 60;
    f.jumpsLeft = f.c.jumps - 1;
    f.bufA = f.bufJ = f.bufT = 0;
    f.facing = dir;
    f.vx = dir * f.c.air;
    f.vy = I.pj ? f.jumpV * 0.7 : 0;
    f.setState('air');
    this.sim.ev('jump', f);
  }

  // Le nez de la fusée est une surface : ce qui est posé dessus monte avec elle
  shift(d) {
    const s = this.rocket.s;
    s.y += d;
    s.dy = d;
    for (const f of this.sim.fighters) if (f.alive && f.grounded && f.gnd === s.i) f.y = s.y;
    for (const it of this.sim.items) if ((it.state === 'ground' || it.state === 'trap') && it.gnd === s.i) it.y += d;
  }

  // Resté jusque dans le vide : une vie de moins
  lose() {
    for (const f of this.sim.fighters) {
      if (!f.alive || !(f.state === 'ride' || (f.grounded && f.gnd === this.rocket.s.i))) continue;
      const cy = f.y + f.h * 0.5;
      if (cy <= this.stage.blast.T) continue;
      f.grounded = false;
      f.gnd = -1;
      this.sim.ko(f, cy);
    }
  }

  drop() {
    const s = this.rocket.s;
    for (const it of this.sim.items) if ((it.state === 'ground' || it.state === 'trap') && it.gnd === s.i) it.state = 'gone';
    Object.assign(s, { off: true, L: 1e6, R: -1e6, y: -99, dy: 0 });
  }
}
