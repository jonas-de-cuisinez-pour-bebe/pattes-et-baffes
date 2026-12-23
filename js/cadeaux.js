// Le monde de Noël de Noé (règles, sans rendu). Frapper un des deux lutins farceurs ouvre un cadeau bleu : un
// objet en sort. Toutes les 30 secondes, le lutin fait exploser un des deux cadeaux noirs, qui revient plus tard.
// On marche sur les cadeaux : chaque combat a donc sa propre copie des surfaces. Le hasard vient du numéro du combat.

import { circleBox, clamp } from './geom.js';
import { addItem, ITEM_KINDS } from './items.js';

export const EVERY = 1800; // trente secondes entre deux explosions
export const WARN = 180; // le lutin prévient trois secondes avant
export const FLY = 32; // l'étincelle du lutin vole jusqu'au cadeau
export const SHUT = 120; // couvercle refermé
const GONE = 540; // images avant qu'un nouveau cadeau noir arrive
export const BACK = 45;
const RUN = 5; // vitesse d'un lutin farceur (les combattants courent entre 8 et 11)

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
    this.lutins = [150, 420].map((cd, i) => ({ i, mode: 'cache', t: 0, cd, x: 0, y: 0, px: 0, py: 0, vx: 0, vy: 0, dir: 1, cible: -1, but: 0, lances: 0, pause: 0 }));
    this.neiges = [];
    this.clock = EVERY; // compte à rebours du lutin
    this.next = -1; // le cadeau noir désigné
    this.bag = [];
  }

  step() {
    for (const l of this.lutins) this.stepLutin(l);
    this.stepNeiges();
    this.stepBlues();
    this.stepElf();
    this.stepBlacks();
  }

  // ---- Les deux lutins farceurs : ils sortent d'un cadeau, courent vers quelqu'un, lui font une farce et filent se cacher.
  // Croche-pied à qui est par terre, objet chipé et jeté, boules de neige à qui est perché. Un coup les fait voler,
  // et un cadeau bleu s'ouvre. Ils laissent les boss tranquilles : ce sont leurs patrons.
  eligible(f) {
    return f.alive && f.state !== 'respawn' && !f.c.pouvoir && f.intang <= 0;
  }

  mode(l, m) {
    l.mode = m;
    l.t = 0;
  }

  cache(l) {
    const C = [...this.blues, ...this.blacks.filter((g) => g.mode === 'ok')];
    return C[Math.floor(this.rng() * C.length)].x;
  }

  stepLutin(l) {
    l.t++;
    l.px = l.x;
    l.py = l.y;
    const cible = l.cible >= 0 ? this.sim.fighters[l.cible] : null;
    if (l.mode === 'cache') {
      if (l.t < l.cd) return;
      const L = this.sim.fighters.filter((f) => this.eligible(f));
      if (!L.length) return;
      l.cible = L[Math.floor(this.rng() * L.length)].idx;
      l.x = l.px = this.cache(l);
      l.y = l.py = 0;
      l.lances = 0;
      this.mode(l, 'sort');
      this.sim.ev('hihi', null, { x: l.x, y: 0.6 });
      return;
    }
    if (l.mode === 'vole') {
      l.vy -= 34 / 60;
      l.x += l.vx / 60;
      l.y += l.vy / 60;
      if (l.t >= 80) this.range(l, 480);
      return;
    }
    if (this.frappe(l)) return;
    if (l.mode === 'sort') {
      if (l.t >= 26) this.mode(l, 'court');
    } else if (l.mode === 'court') {
      if (!cible || !this.eligible(cible) || l.t > 420) return this.fuit(l);
      const dx = cible.x - l.x;
      l.dir = dx < 0 ? -1 : 1;
      if (l.pause > 0) {
        l.pause--;
        return;
      }
      if (cible.y > 1.4 && cible.grounded) {
        // Perché sur un cadeau : il s'approche et lui lance des boules de neige
        if (Math.abs(dx) > 4) this.avance(l, l.dir * RUN);
        else {
          const T = 0.62;
          this.neiges.push({ x: l.x, y: 0.8, px: l.x, py: 0.8, vx: dx / T, vy: (cible.y + cible.h * 0.5 - 0.8) / T + 11 * T, t: 0 });
          l.pause = 50;
          this.sim.ev('neige', null, { x: l.x, y: 0.8 });
          if (++l.lances >= 3) this.rit(l);
        }
      } else if (Math.abs(dx) > 0.5) this.avance(l, l.dir * RUN);
      else if (cible.y < 0.6) this.farce(l, cible);
    } else if (l.mode === 'rire') {
      if (l.t >= 46) this.fuit(l);
    } else if (l.mode === 'fuit') {
      const dx = l.but - l.x;
      if (Math.abs(dx) < 0.2) return this.range(l, 260 + Math.floor(this.rng() * 260));
      l.dir = dx < 0 ? -1 : 1;
      this.avance(l, l.dir * Math.min(RUN * 1.35, Math.abs(dx) * 60));
    }
  }

  avance(l, v) {
    l.x = clamp(l.x + v / 60, -14, 14);
  }

  range(l, cd) {
    this.mode(l, 'cache');
    l.cd = cd;
    l.cible = -1;
  }

  rit(l) {
    this.mode(l, 'rire');
    this.sim.ev('hihi', null, { x: l.x, y: 0.6 });
  }

  fuit(l) {
    l.but = this.cache(l);
    this.mode(l, 'fuit');
  }

  farce(l, f) {
    const pris = f.state === 'attack' || f.state === 'throw' || f.state === 'pickup' || f.state === 'shield' || f.hitlag > 0;
    if (f.item && !pris) {
      const it = f.item;
      f.item = null;
      f.setReach();
      it.state = 'loose';
      it.holder = -1;
      it.gnd = -1;
      it.vx = l.dir * 5;
      it.vy = 13;
      this.sim.ev('chipe', f, { x: f.x, y: f.y + f.h * 0.6 });
      return this.rit(l);
    }
    if (f.grounded && f.state !== 'knock' && f.state !== 'hitstun' && f.state !== 'dodge' && this.sim.slip(f, -1)) return this.rit(l);
    // Bouclier levé, ou en plein saut : raté, il attend un peu
    l.pause = 24;
    if (++l.lances >= 3) this.fuit(l);
  }

  // Un coup l'envoie valser
  frappe(l) {
    const box = [l.x - 0.3, l.y, l.x + 0.3, l.y + 0.95];
    for (const f of this.sim.fighters) {
      if (f.state !== 'attack' || !f.move || f.c.pouvoir) continue;
      if (!f.move.hits.some((g) => f.mf >= g.f0 && f.mf <= g.f1 && g.boxes.some(([bx, by, r]) => circleBox(f.x + bx * f.facing, f.y + by, r, box)))) continue;
      this.mode(l, 'vole');
      l.vx = (l.x < f.x ? -1 : 1) * 9;
      l.vy = 13;
      this.sim.ev('aie', f, { x: l.x, y: 0.5 });
      this.ouvre(f, l);
      return true;
    }
    return false;
  }

  ouvre(f, l) {
    const shut = this.blues.filter((g) => g.mode === 'ok');
    if (!shut.length) return;
    const g = shut[Math.floor(this.rng() * shut.length)];
    g.mode = 'open';
    g.t = 0;
    g.to = f.idx;
    g.from = { x: l.x, y: 0.6 };
  }

  stepNeiges() {
    for (const n of this.neiges) {
      n.px = n.x;
      n.py = n.y;
      n.t++;
      n.vy -= 22 / 60;
      n.x += n.vx / 60;
      n.y += n.vy / 60;
      for (const f of this.sim.fighters) {
        if (n.fini || !this.eligible(f) || !circleBox(n.x, n.y, 0.18, f.hurtbox())) continue;
        n.fini = this.sim.itemHit(f, { dmg: 1, ang: n.vx < 0 ? 120 : 60, bkb: 8, kbg: 4, by: -1, kind: 'neige', x: n.x, y: n.y });
      }
      if (n.y < 0 || n.t > 120) n.fini = true;
      if (n.fini) this.sim.ev('flocon', null, { x: n.x, y: Math.max(0.1, n.y) });
    }
    if (this.neiges.some((n) => n.fini)) this.neiges = this.neiges.filter((n) => !n.fini);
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
        // Il part vers celui qui a frappé le lutin, et retombe devant le cadeau ou dessus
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
