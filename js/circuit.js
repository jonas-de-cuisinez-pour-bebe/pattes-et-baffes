// Le circuit de Maxence (règles, sans rendu). Deux étages : la route du bas et un pont plein, percé d'un trou par où
// l'on saute pour monter. Toutes les dix secondes une Formule 1 traverse un étage (parfois les deux) : elle fait mal et
// envoie en l'air. La pompe crache de l'essence partout sur la route du bas : qui la touche est brûlé.
import { circleBox } from './geom.js';

export const TOUTES = 600; // images entre deux passages
export const ANNONCE = 130; // la voiture tourne derrière, les flèches clignotent du côté où elle va entrer
export const DEPART = 27; // elle entre et sort hors de l'image
const CALME = 420;
export const GLOU = 65; // la pompe gargouille avant de cracher
export const CRACHE = 170;
const FLAQUE = 95; // une flaque brûle encore un moment
const G = 24;

export class Circuit {
  constructor(sim, stage, seed) {
    let a = (seed ^ 0x1f1f1f1f) >>> 0;
    this.rng = () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    this.sim = sim;
    this.D = stage.circuit;
    this.stage = stage;
    // t : images avant le prochain passage ; qui : les voies concernées ; tours : le tableau rouge / vert
    this.course = { t: 480, n: 0, qui: [0], tours: [0, 0] };
    this.autos = this.D.voies.map((v, k) => ({ k, on: false, t: 0, x: -v.dir * DEPART, y: v.y, n: 0 }));
    this.pompe = { mode: 'calme', t: 0, n: 0, a: 0 };
    this.gouttes = [];
    this.flaques = [];
  }

  step() {
    for (const f of this.sim.fighters) if (f.essenceCd > 0) f.essenceCd--;
    this.stepCourse();
    this.stepPompe();
  }

  open(f) {
    return f.alive && f.state !== 'respawn' && f.hitlag === 0 && f.state !== 'hitstun' && f.intang <= 0;
  }

  // ---- Les Formule 1
  // Hauteur de la voiture : elle saute par-dessus le trou du pont, et arrive et repart en vol
  hauteur(k, x) {
    const V = this.D.voies[k];
    const T = this.D.trou;
    const dehors = Math.abs(x) - V.bord;
    if (dehors > 0) {
      const u = dehors / (DEPART - V.bord);
      return Math.sign(x) === V.dir ? V.y + 1.2 * u - 7 * u * u : V.y + 2.4 * Math.sin(Math.PI * 0.8 * u);
    }
    if (V.y > 1 && x > T.L - 1.4 && x < T.R + 1.4) return V.y + 0.7 * Math.sin((Math.PI * (x - T.L + 1.4)) / (T.R - T.L + 2.8));
    return V.y;
  }

  stepCourse() {
    const C = this.course;
    C.t--;
    if (C.t === ANNONCE) this.sim.ev('f1vient', null, { qui: C.qui });
    if (C.t <= 0) {
      for (const k of C.qui) Object.assign(this.autos[k], { on: true, t: 0, n: C.n });
      this.sim.ev('f1passe', null, { qui: C.qui });
      C.n++;
      C.t = TOUTES;
      C.qui = [[0], [1], [0, 1]][C.n % 3];
    }
    for (const A of this.autos) {
      if (!A.on) continue;
      const V = this.D.voies[A.k];
      A.t++;
      A.x = V.dir * (-DEPART + (A.t * this.D.f1.v) / 60);
      A.y = this.hauteur(A.k, A.x);
      if (A.x * V.dir >= DEPART) {
        A.on = false;
        C.tours[A.k]++;
        continue;
      }
      if (Math.abs(A.x) < V.bord + 1) for (const f of this.sim.fighters) this.percute(A, V, f);
    }
  }

  percute(A, V, f) {
    const S = this.D.f1;
    if (!this.open(f) || f.state === 'ledge' || f.f1N === A.n) return;
    const b = f.hurtbox();
    if (b[2] < A.x - S.long || b[0] > A.x + S.long || b[1] > A.y + S.haut || b[3] < A.y + 0.1) return;
    f.f1N = A.n;
    f.hurt(S.dmg);
    this.jette(f, S.up, V.dir * S.push);
    this.sim.ev('f1choc', f, { x: f.x, y: f.y + 0.6, dir: V.dir });
  }

  // On s'envole en gardant la main
  jette(f, up, vx) {
    f.move = null;
    f.chargeF = 0;
    f.chargeMul = 1;
    f.dizzy = 0;
    f.ladder = null;
    f.grounded = false;
    f.gnd = -1;
    f.y += 0.02;
    f.popUp(up);
    f.vx = vx;
  }

  // ---- La pompe : calme, gargouille, puis crache dans tous les sens
  stepPompe() {
    const P = this.pompe;
    const Q = this.D.pompe;
    const go = (mode) => {
      P.mode = mode;
      P.t = 0;
    };
    P.t++;
    if (P.mode === 'calme' && P.t >= CALME) {
      go('glou');
      P.n++;
      this.sim.ev('glou', null, { x: Q.x, y: Q.y });
    } else if (P.mode === 'glou' && P.t >= GLOU) {
      go('crache');
      this.sim.ev('crache', null, { x: Q.x, y: Q.y, n: CRACHE });
    } else if (P.mode === 'crache' && P.t >= CRACHE) go('calme');
    // Le tuyau se tord : l'angle balaie de gauche à droite (0 : tout droit vers le haut)
    P.a = P.mode === 'crache' ? 1.25 * Math.sin(P.t * 0.075 + P.n * 2.1) : P.a * 0.92;
    if (P.mode === 'crache' && P.t % 3 === 0) {
      const a = P.a + (this.rng() - 0.5) * 0.4;
      const v = 8 + 5.5 * this.rng();
      this.gouttes.push({ x: Q.x + 0.5 * Math.sin(a), y: Q.y + 0.5 * Math.cos(a), vx: v * Math.sin(a), vy: v * Math.cos(a), t: 0 });
    }
    const sol = this.stage.blocks[0];
    for (const g of this.gouttes) {
      g.t++;
      g.vy -= G / 60;
      g.x += g.vx / 60;
      g.y += g.vy / 60;
      // Sous le pont : l'essence s'écrase au plafond et retombe
      for (const b of this.stage.blocks) if (b !== sol && g.x > b.L && g.x < b.R && g.y > b.bottom - 0.2 && g.y < b.top) {
        g.y = b.bottom - 0.2;
        g.vy = -Math.abs(g.vy) * 0.3;
      }
      if (g.y <= 0.05 && g.vy < 0 && g.x > sol.L && g.x < sol.R) {
        g.fini = true;
        const p = this.flaques.find((q) => Math.abs(q.x - g.x) < 0.7);
        if (p) p.t = 0;
        else if (this.flaques.length < 10) this.flaques.push({ x: g.x, t: 0 });
      } else if (g.y < -10) g.fini = true;
    }
    for (const p of this.flaques) p.t++;
    for (const f of this.sim.fighters) {
      if (!this.open(f) || f.essenceCd > 0) continue;
      const b = f.hurtbox();
      const g = this.gouttes.find((q) => !q.fini && circleBox(q.x, q.y, Q.r, b));
      const p = !g && f.grounded && f.gnd === 0 && this.flaques.find((q) => Math.abs(q.x - f.x) < 0.55 + f.w * 0.2);
      if (!g && !p) continue;
      if (g) g.fini = true;
      f.essenceCd = 55;
      f.burnSeat({ dmg: g ? Q.dmg : Q.flaque, up: 1.5 }, f.x < Q.x ? -1 : 1);
    }
    this.gouttes = this.gouttes.filter((g) => !g.fini);
    this.flaques = this.flaques.filter((p) => p.t < FLAQUE);
  }
}
