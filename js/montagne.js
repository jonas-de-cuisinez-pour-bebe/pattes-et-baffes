// La montagne du dahu (règles, sans rendu). Le dahu a deux pattes plus courtes : il ne sait que tourner autour de sa
// montagne, toujours dans le même sens, d'un sentier à l'autre jusqu'au sommet, puis il saute sur la montagne voisine. Sur son passage, un coup de corne dans les fesses.
// Les nuages font rebondir, puis disparaissent un moment. La plante carnivore empoisonne pendant dix secondes.
// Rien n'est tiré au sort : tout se déduit du temps et de la place des combattants.
import { circleBox, clamp } from './geom.js';

export const TOUR = 204; // images pour un tour de montagne
export const VISE = 30; // la plante vise
export const MORD = 9; // puis elle mord
export const MACHE = 70; // et elle mâche
const DEVANT = 0.64; // cosinus de l'angle à partir duquel il passe parmi les combattants
export const GRONDE = 130; // l'avalanche gronde avant de partir
const CALME = 1200; // images entre deux avalanches
export const SORT = 12; // une marmotte met ce temps à sortir de son trou
const DEHORS = 200;
const RETOUR = 220; // images avant qu'un nuage revienne

// Où est le dahu, pour un angle et un numéro de tour
export function chemin(S, a, n) {
  if (a < -Math.PI) {
    a += 2 * Math.PI;
    n--;
  } else if (a >= Math.PI) {
    a -= 2 * Math.PI;
    n++;
  }
  const N = S.tours.length;
  const tour = (k) => S.tours[((k % N) + N) % N];
  const p = tour(n);
  // Derrière, il rejoint le sentier suivant : une moitié du chemin de chaque côté, sans à-coup
  const q = tour(a > 0 ? n + 1 : n - 1);
  const debut = p.x === q.x ? 1.9 : Math.PI / 2;
  const k = clamp((Math.abs(a) - debut) / (Math.PI - debut), 0, 1);
  const u = (k * k) / 2;
  const r = p.r + (q.r - p.r) * u;
  // D'un sommet à l'autre, c'est un grand bond
  const bond = p.x !== q.x && p.y > 5 ? 12 * u * (1 - u) : 0;
  const x = p.x + (q.x - p.x) * u;
  return { x: x + r * Math.sin(a), y: p.y + (q.y - p.y) * u + bond, z: S.z + S.rz * Math.cos(a), r, cx: x, bond, devant: Math.cos(a) > DEVANT };
}

// De quel côté il est tourné : là où il va
export function cap(S, a, n) {
  const p = chemin(S, a - 0.03, n);
  const q = chemin(S, a + 0.03, n);
  return Math.atan2(p.z - q.z, q.x - p.x);
}

// Où est la neige, après s unités de descente sur une pente
export function coulee(pts, s) {
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1];
    const [x1, y1] = pts[i];
    const l = Math.hypot(x1 - x0, y1 - y0);
    if (s <= l || i === pts.length - 1) return [x0 + ((x1 - x0) * s) / l, y0 + ((y1 - y0) * s) / l];
    s -= l;
  }
  return pts[0];
}
const longueur = (pts) => pts.reduce((n, p, i) => (i ? n + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), 0);

export class Montagne {
  constructor(sim, stage) {
    this.sim = sim;
    this.D = stage.montagne;
    this.clouds = this.D.clouds.map((c, i) => ({ ...c, i, h: 0.01, x0: c.x, off: 0 }));
    this.stage = { ...stage, mushrooms: this.clouds };
    this.dahu = { a: -Math.PI, n: 0, hits: 0 };
    this.place();
    this.plante = { mode: 'idle', t: 0, dir: 1, x: this.D.plante.x, y: this.D.plante.h, tx: 0, ty: 0, n: 0 };
    // La première avalanche part de la montagne sans dahu
    this.neige = { mode: 'calme', t: 0, n: 0, k: 1, s: 0 };
    this.marmottes = this.D.marmottes.map((x, i) => ({ i, x, x0: x, y: 0, mode: 'trou', t: 0, cd: 90 + i * 110, vx: 0, vy: 0, siffle: 0 }));
  }

  step() {
    for (const f of this.sim.fighters) {
      if (f.corneCd > 0) f.corneCd--;
      if (f.gnacCd > 0) f.gnacCd--;
      if (f.marmotteCd > 0) f.marmotteCd--;
    }
    for (const c of this.clouds) if (c.off > 0 && --c.off === 0) c.x = c.x0;
    this.stepDahu();
    this.stepPlante();
    this.stepNeige();
    for (const m of this.marmottes) this.stepMarmotte(m);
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
    if (old < -1.75 && A.a >= -1.75) {
      this.sim.ev('cloche', null, { x: A.x, y: A.y });
      this.alerte(false);
    }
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

  // ---- L'avalanche : ça gronde au sommet, puis la neige dévale un versant et emporte tout jusqu'au vide
  stepNeige() {
    const N = this.neige;
    const Q = this.D.avalanche;
    N.t++;
    if (N.mode === 'calme') {
      if (N.t < CALME) return;
      N.mode = 'gronde';
      N.t = 0;
      N.n++;
      this.sim.ev('rumble', null, { n: GRONDE });
      this.alerte(true);
      return;
    }
    const P = Q.pentes[N.k];
    if (N.mode === 'gronde') {
      if (N.t < GRONDE) return;
      N.mode = 'coule';
      N.t = 0;
      N.s = 0;
      this.sim.ev('avalanche', null, { x: P.pts[0][0], y: P.pts[0][1] });
    }
    N.s = (N.t * Q.v) / 60;
    if (N.s > longueur(P.pts) + Q.long) {
      N.mode = 'calme';
      N.t = 0;
      N.k = 1 - N.k;
      return;
    }
    const ronds = [];
    for (let d = 0; d <= Q.long; d += 1.6) {
      const p = N.s >= d && coulee(P.pts, N.s - d);
      // Passé le bord, elle tombe sans plus pousser : on a une chance de revenir
      if (p && p[1] > 0.4) ronds.push(p);
    }
    for (const f of this.sim.fighters) {
      if (!f.alive || f.state === 'respawn' || f.hitlag > 0 || f.intang > 0) continue;
      const b = f.hurtbox();
      if (!ronds.some(([x, y]) => circleBox(x, y, Q.r, b))) continue;
      if (f.neigeN !== N.n || f.grounded) {
        const neuf = f.neigeN !== N.n;
        f.neigeN = N.n;
        this.jette(f, neuf ? Q.dmg : 0, neuf ? 1.5 : 0.5, P.dir * 9);
        if (neuf) this.sim.ev('enneige', f, { x: f.x, y: f.y + f.h / 2, dir: P.dir });
      } else f.vx = P.dir * 9;
    }
  }

  // ---- Les marmottes : elles sifflent quand le dahu arrive, sortent toutes avant une avalanche, et font trébucher
  alerte(toutes) {
    let n = 0;
    for (const m of this.marmottes) {
      if (toutes && m.mode === 'trou') {
        m.mode = 'dehors';
        m.t = 0;
      }
      if (m.mode !== 'dehors') continue;
      m.siffle = toutes ? 110 : 45;
      n++;
    }
    if (n) this.sim.ev('siffle', null, { n: toutes ? 3 : 1 });
  }

  stepMarmotte(m) {
    m.t++;
    if (m.siffle > 0) m.siffle--;
    if (m.mode === 'trou') {
      if (m.t < m.cd) return;
      m.mode = 'dehors';
      m.t = 0;
      return;
    }
    if (m.mode === 'vole') {
      m.vy -= 34 / 60;
      m.x += m.vx / 60;
      m.y += m.vy / 60;
      if (m.t >= 80) this.rentre(m, 420);
      return;
    }
    if (m.t < SORT) return;
    if (m.t >= DEHORS && !m.siffle) return this.rentre(m, 380 + m.i * 70);
    const box = [m.x - 0.3, 0, m.x + 0.3, 0.95];
    for (const f of this.sim.fighters) {
      if (f.state === 'attack' && f.move && f.move.hits.some((g) => f.mf >= g.f0 && f.mf <= g.f1 && g.boxes.some(([bx, by, r]) => circleBox(f.x + bx * f.facing, f.y + by, r, box)))) {
        m.mode = 'vole';
        m.t = 0;
        m.vx = (m.x < f.x ? -1 : 1) * 9;
        m.vy = 13;
        this.sim.ev('aie', f, { x: m.x, y: 0.5 });
        return;
      }
      if (!f.alive || f.state === 'respawn' || f.state === 'knock' || f.state === 'hitstun' || f.state === 'dodge' || f.intang > 0) continue;
      if (!f.grounded || f.y > 0.5 || Math.abs(f.vx) < 1 || Math.abs(f.x - m.x) > 0.3 + f.w * 0.3) continue;
      if (f.marmotteCd > 0 || !this.sim.slip(f, -1)) continue;
      f.marmotteCd = 420;
      return this.rentre(m, 600);
    }
  }

  rentre(m, cd) {
    Object.assign(m, { mode: 'trou', t: 0, cd, x: m.x0, y: 0, siffle: 0 });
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
