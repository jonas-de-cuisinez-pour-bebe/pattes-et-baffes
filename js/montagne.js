// La montagne du dahu (règles, sans rendu). Le dahu a deux pattes plus courtes : il ne sait que tourner autour de sa
// montagne, toujours dans le même sens, d'un sentier à l'autre. Sur son passage, un coup de corne dans les fesses.
// Les nuages font rebondir, puis disparaissent un moment. La plante carnivore empoisonne pendant dix secondes.
// Rien n'est tiré au sort : tout se déduit du temps et de la place des combattants.
import { circleBox, clamp } from './geom.js';

export const TOUR = 204; // images pour un tour de montagne
export const VISE = 30; // la plante vise
export const MORD = 9; // puis elle mord
export const MACHE = 70; // et elle mâche
const ETAPES = [0, 1, 2, 1]; // il monte, puis il redescend
const DEVANT = 0.64; // cosinus de l'angle à partir duquel il passe parmi les combattants
const RETOUR = 220; // images avant qu'un nuage revienne

// Où est le dahu, pour un angle et un numéro de tour
export function chemin(S, a, n) {
  if (a < -Math.PI) {
    a += 2 * Math.PI;
    n--;
  }
  const tour = (k) => S.tours[ETAPES[((k % 4) + 4) % 4]];
  const p = tour(n);
  // Derrière, il grimpe ou il descend vers le sentier suivant : une moitié du chemin de chaque côté, sans à-coup
  const q = tour(a > 0 ? n + 1 : n - 1);
  const k = clamp((Math.abs(a) - 1.9) / (Math.PI - 1.9), 0, 1);
  const u = (k * k) / 2;
  const r = p.r + (q.r - p.r) * u;
  return { x: S.x + r * Math.sin(a), y: p.y + (q.y - p.y) * u, z: S.z + S.rz * Math.cos(a), r, devant: Math.cos(a) > DEVANT };
}

export class Montagne {
  constructor(sim, stage) {
    this.sim = sim;
    this.D = stage.montagne;
    this.clouds = this.D.clouds.map((c, i) => ({ ...c, i, h: 0.01, x0: c.x, off: 0 }));
    this.stage = { ...stage, mushrooms: this.clouds };
    this.dahu = { a: -Math.PI, n: 0, hits: 0 };
    this.place();
    this.plante = { mode: 'idle', t: 0, dir: 1, x: this.D.plante.x, y: this.D.plante.h, tx: 0, ty: 0, n: 0 };
  }

  step() {
    for (const f of this.sim.fighters) {
      if (f.corneCd > 0) f.corneCd--;
      if (f.gnacCd > 0) f.gnacCd--;
    }
    for (const c of this.clouds) if (c.off > 0 && --c.off === 0) c.x = c.x0;
    this.stepDahu();
    this.stepPlante();
  }

  // Un nuage vient de servir : pouf
  pouf(i) {
    const c = this.clouds[i];
    this.sim.ev('pouf', null, { x: c.x0, y: c.y, k: c.hw });
    c.off = RETOUR;
    c.x = 1e6;
  }

  open(f) {
    return f.alive && f.state !== 'respawn' && f.hitlag === 0 && f.state !== 'hitstun' && f.intang <= 0;
  }

  // ---- Le dahu. a : angle, 0 devant, ±π derrière la montagne ; il change de sentier quand on ne le voit pas
  place() {
    Object.assign(this.dahu, chemin(this.D.dahu, this.dahu.a, this.dahu.n));
  }

  stepDahu() {
    const A = this.dahu;
    const old = A.a;
    A.a += (2 * Math.PI) / TOUR;
    if (A.a >= Math.PI) {
      A.a -= 2 * Math.PI;
      A.n++;
    }
    this.place();
    if (old < -1.75 && A.a >= -1.75) this.sim.ev('cloche', null, { x: A.x, y: A.y });
    if (!A.devant) return;
    for (const f of this.sim.fighters) {
      if (!this.open(f) || f.corneCd > 0) continue;
      const dx = f.x - A.x;
      if (dx < -0.9 - f.w * 0.25 || dx > 1.7 + f.w * 0.25 || f.y > A.y + 1.4 || f.y + f.h < A.y + 0.3) continue;
      this.corne(f);
    }
  }

  corne(f) {
    const S = this.D.dahu;
    this.dahu.hits++;
    f.corneCd = 50;
    this.jette(f, S.dmg, S.up, S.push);
    f.burnT = 75;
    f.prick = true;
    this.sim.ev('corne', f, { x: f.x, y: f.y + 0.5 });
  }

  // Une secousse du décor : des dégâts, et l'on s'envole en gardant la main
  jette(f, dmg, up, vx) {
    f.hurt(dmg);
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

  // ---- La plante : elle se dandine, vise qui s'approche, mord là où il était, puis mâche
  stepPlante() {
    const P = this.plante;
    const Q = this.D.plante;
    const go = (mode) => {
      P.mode = mode;
      P.t = 0;
    };
    P.t++;
    const rx = Q.x + 0.3 * Math.sin(this.sim.frame * 0.035);
    const near = (f) => f.alive && f.poisonT < 120 && f.state !== 'respawn' && Math.hypot(f.x - Q.x, (f.y + f.h / 2 - 2) * 0.9) < Q.voit;
    if (P.mode === 'idle') {
      P.x += (rx - P.x) * 0.1;
      P.y += (Q.h - P.y) * 0.1;
      if (P.t > 20) {
        const f = this.sim.fighters.filter(near).sort((a, b) => Math.abs(a.x - Q.x) - Math.abs(b.x - Q.x))[0];
        if (f) {
          P.cible = f.idx;
          P.dir = f.x < Q.x ? -1 : 1;
          go('vise');
          this.sim.ev('feuille', null, { x: P.x, y: P.y });
        }
      }
    } else if (P.mode === 'vise') {
      P.x += (Q.x - P.dir * 0.8 - P.x) * 0.12;
      P.y += (Q.h + 0.35 - P.y) * 0.12;
      if (P.t === VISE - 6) {
        // Elle a choisi : bouger maintenant suffit à lui échapper
        const f = this.sim.fighters[P.cible];
        const dx = f.x - Q.x;
        const dy = f.y + f.h * 0.6 - 1.4;
        const k = Math.min(1, Q.cou / Math.max(0.01, Math.hypot(dx, dy)));
        P.tx = Q.x + dx * k;
        P.ty = Math.max(0.9, 1.4 + dy * k);
      }
      if (P.t >= VISE) {
        go('mord');
        P.x0 = P.x;
        P.y0 = P.y;
        this.sim.ev('gnac', null, { x: P.tx, y: P.ty });
      }
    } else if (P.mode === 'mord') {
      const k = Math.min(1, P.t / (MORD - 3));
      P.x = P.x0 + (P.tx - P.x0) * k;
      P.y = P.y0 + (P.ty - P.y0) * k;
      if (P.t >= MORD) go('mache');
    } else {
      if (P.t > 14) {
        P.x += (rx - P.x) * 0.07;
        P.y += (Q.h - P.y) * 0.07;
      }
      if (P.t >= MACHE) go('idle');
    }
    for (const f of this.sim.fighters) {
      if (!this.open(f) || f.gnacCd > 0 || !circleBox(P.x, P.y, Q.r, f.hurtbox())) continue;
      f.gnacCd = 80;
      P.n++;
      const dir = Math.sign(f.x - Q.x) || 1;
      this.jette(f, Q.poison.dmg, 1.5, dir * 6);
      f.poison = Q.poison;
      f.poisonT = Q.poison.time;
      this.sim.ev('poison', f, { x: f.x, y: f.y + 0.6 });
    }
  }
}
