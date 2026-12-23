// Les pouvoirs des boss de l'aventure : boule de feu, cadeaux piégés, soucoupe, canons, onde tranchante.
// Aucun rendu ici (voir bossvues.js). Un boss prépare toujours son coup à l'avance, et brille : c'est là qu'il faut
// le frapper. Le coup est annulé et il reste sonné. À sa dernière vie (sauf le premier), il entre en rage.

import { circleBox } from './geom.js';

const DT = 1 / 60;
export const SONNE = 110; // images où il reste sonné quand on casse son sort
export const RUGIR = 60;

// n : image où le coup part ; len : durée totale ; attente : images entre deux pouvoirs
export const POUVOIRS = {
  sorcier: { sorts: ['feu'], attente: 400, premier: 200 },
  noel: { sorts: ['cadeaux'], attente: 340, premier: 170, rage: true },
  martien: { sorts: ['soucoupe'], attente: 330, premier: 160, rage: true },
  pirate: { sorts: ['canons', 'onde'], attente: 280, premier: 150, rage: true },
};
export const SORTS = {
  feu: { n: 48, len: 66 },
  cadeaux: { n: 42, len: 60 },
  soucoupe: { n: 44, len: 62 },
  canons: { n: 44, len: 62 },
  onde: { n: 40, len: 62 },
};
const SOU = { suivre: 100, fige: 34, tir: 34, demi: 0.95, haut: 5.2 };
export const SOUCOUPE = SOU;
export const CHUTE = 58; // images entre la cible au sol et l'impact du boulet

export class Boss {
  constructor(sim, seed) {
    this.sim = sim;
    let a = (seed ^ 0x5bd1e995) >>> 0;
    this.rng = () => ((a = (Math.imul(a, 1664525) + 1013904223) >>> 0) / 4294967296);
    this.tirs = [];
    this.seq = 0;
    this.liste = sim.fighters.filter((f) => f.c.pouvoir).map((f) => {
      const P = POUVOIRS[f.c.pouvoir];
      return { f, P, cd: P.premier, k: 0 };
    });
    for (const b of this.liste) Object.assign(b.f, { rage: false, sort: null });
  }

  cible(f) {
    let best = null;
    for (const o of this.sim.fighters) {
      if (o.team === f.team || !o.alive || o.state === 'respawn') continue;
      if (!best || Math.abs(o.x - f.x) < Math.abs(best.x - f.x)) best = o;
    }
    return best;
  }

  step() {
    for (const b of this.liste) this.agit(b);
    const L = this.tirs;
    for (const s of L) {
      s.t++;
      s.px = s.x;
      s.py = s.y;
      this[s.k](s);
    }
    if (L.some((s) => s.fini)) this.tirs = L.filter((s) => !s.fini);
  }

  agit(b) {
    const { f, P } = b;
    if (!f.alive || f.state === 'respawn') return;
    if (f.state === 'cast' || f.state === 'roar') {
      if (!f.grounded) return f.setState('air');
      if (f.hitlag > 0) return;
      if (f.state === 'roar') {
        if (f.t >= RUGIR) f.setState('idle');
        return;
      }
      const D = SORTS[f.sort];
      const o = this.cible(f);
      if (o && f.t < D.n) f.facing = this.sim.nx(o.x, f.x) < f.x ? -1 : 1;
      if (f.t === D.n) this.lance(f, o);
      if (f.t >= D.len) f.setState('idle');
      return;
    }
    if (b.cd > 0) b.cd--;
    const libre = f.grounded && f.hitlag === 0 && f.dizzy <= 0 && (f.state === 'idle' || f.state === 'run' || f.state === 'crouch');
    if (!libre) return;
    if (P.rage && !f.rage && f.vies > 1 && f.stocks === 1) {
      f.rage = true;
      f.move = null;
      f.setState('roar');
      f.intang = Math.max(f.intang, RUGIR);
      b.cd = 50;
      f.ev('rage', { x: f.x, y: f.y + f.h / 2 });
      return;
    }
    const o = this.cible(f);
    if (b.cd > 0 || !o) return;
    // Trop près, la magie lui reviendrait dans la figure : il attend un peu de recul, sans attendre toujours
    if (Math.abs(o.x - f.x) < 1.6 + f.w * 0.5 && b.k % 2 === 0 && this.rng() < 0.97) return;
    f.sort = P.sorts[b.k++ % P.sorts.length];
    b.cd = Math.round(P.attente * (f.rage ? 0.62 : 1) * (0.85 + 0.3 * this.rng()));
    f.setState('cast');
    f.ev('cast', { k: f.sort, x: f.x, y: f.y + f.h });
  }

  // Frappé pendant qu'il prépare son coup : c'est son point faible
  casse(f, t) {
    if (t > SORTS[f.sort].n) return;
    f.dizzy = SONNE;
    f.ev('casse', { x: f.x, y: f.y + f.h * 0.7 });
  }

  tir(k, f, o) {
    const s = { k, id: ++this.seq, by: f.idx, t: 0, px: o.x, py: o.y, touches: [], ...o };
    this.tirs.push(s);
    return s;
  }

  lance(f, o) {
    const S = this.sim;
    const d = f.facing;
    const X = f.x + d * f.w * 0.8;
    const ox = o ? S.nx(o.x, f.x) : f.x + d * 5;
    const oy = o ? o.y : f.y;
    if (f.sort === 'feu') this.tir('feu', f, { x: X, y: f.y + f.h * 0.6, vx: d * 4.6, vy: 0, r: 0.42 });
    else if (f.sort === 'cadeaux') {
      const n = f.rage ? 5 : 3;
      for (let i = 0; i < n; i++) {
        const T = 0.75 + i * 0.09;
        const but = ox + (i - (n - 1) / 2) * 1.9;
        this.tir('cadeau', f, { x: X, y: f.y + f.h * 0.85, vx: Math.max(-13, Math.min(13, (but - X) / T)), vy: Math.min(17, 15 * T + (oy - f.y - f.h * 0.85) / T), r: 0.36, meche: -1, tour: i });
      }
    } else if (f.sort === 'soucoupe') this.tir('soucoupe', f, { x: f.x, y: f.y + 13, cx: ox, salves: f.rage ? 2 : 1, phase: 'suit', pt: 0, r: 1, sol: f.y });
    else if (f.sort === 'canons') {
      const n = f.rage ? 5 : 3;
      for (let i = 0; i < n; i++) {
        const x = ox + [0, 2.3, -2.3, 4.6, -4.6][i];
        const g = S.surfaceBelow(x, oy + 1.2);
        if (g >= 0) this.tir('boulet', f, { x, y: S.floor(S.stage.surf[g], x) + 16, sol: S.floor(S.stage.surf[g], x), r: 0.5, retard: i * 13 });
      }
    } else if (f.sort === 'onde') {
      this.pousse(f, d);
      if (f.rage) this.pousse(f, -d);
    }
    f.ev('tir', { k: f.sort, x: X, y: f.y + f.h * 0.6 });
  }

  pousse(f, d) {
    this.tir('onde', f, { x: f.x + d * f.w * 0.9, y: f.y + 0.6, vx: d * 8.2, r: 0.62, sol: f.gnd });
  }

  ennemi(s, f) {
    return f.team !== this.sim.fighters[s.by].team;
  }

  // Un coup donné dans un tir le renvoie à celui qui l'a lancé
  renvoi(s) {
    for (const a of this.sim.fighters) {
      if (a.state !== 'attack' || !a.move || !this.ennemi(s, a)) continue;
      for (const g of a.move.hits) {
        if (a.mf < g.f0 - 1 || a.mf > g.f1 + 1) continue;
        for (const [bx, by, br] of g.boxes) {
          if (Math.hypot(a.x + bx * a.facing - s.x, a.y + by - s.y) > br + s.r + 0.12) continue;
          this.rend(s, a, a.facing);
          return true;
        }
      }
    }
    return false;
  }

  rend(s, a, dir) {
    s.by = a.idx;
    s.rendu = true;
    s.touches.length = 0;
    s.t = 0;
    s.vx = dir * Math.max(9, Math.abs(s.vx) * 1.5);
    if (s.k === 'cadeau') {
      s.vy = 8;
      s.meche = -1;
    }
    a.ev('renvoi', { x: s.x, y: s.y });
  }

  // Touche les adversaires du tir. Levé juste à temps, le bouclier renvoie ce qui peut l'être
  touche(s, r, p, rendable) {
    let n = 0;
    for (const t of this.sim.fighters) {
      if (!this.ennemi(s, t) || s.touches.includes(t.idx) || !t.hittable() || t.hitlag > 0) continue;
      if (!circleBox(s.x, s.y, r, t.hurtbox())) continue;
      if (rendable && t.state === 'shield' && t.t <= 5) {
        this.rend(s, t, t.facing);
        return 0;
      }
      s.touches.push(t.idx);
      const dir = Math.abs(t.x - s.x) < 0.15 ? (s.vx < 0 ? -1 : 1) : t.x < s.x ? -1 : 1;
      const cote = p.suit ? Math.sign(s.vx) : dir;
      if (this.sim.itemHit(t, { ...p, ang: cote < 0 ? 180 - p.ang : p.ang, by: s.by, x: s.x, y: s.y })) n++;
    }
    return n;
  }

  // ---- Les tirs, image par image
  feu(s) {
    if (!s.rendu) {
      const o = this.cible(this.sim.fighters[s.by]);
      if (o) s.vy += Math.max(-0.05, Math.min(0.05, (o.y + o.h * 0.5 - s.y) * 0.03));
      s.vy = Math.max(-1.6, Math.min(1.6, s.vy));
      this.renvoi(s);
    }
    s.x += s.vx * DT;
    s.y += (s.rendu ? 0 : s.vy) * DT;
    if (this.touche(s, s.r, { dmg: s.rendu ? 11 : 6, ang: 45, bkb: 26, kbg: 62, kind: 'feu', suit: 1 }, true) || s.t > 170) this.eclate(s, 'feu');
  }

  cadeau(s) {
    if (s.meche < 0) {
      s.vy -= 30 * DT;
      const y0 = s.y;
      s.x += s.vx * DT;
      s.y += s.vy * DT;
      if (s.vy < 0) {
        const g = this.sim.surfaceBelow(s.x, y0 - s.r + 0.05);
        const y = g >= 0 ? this.sim.floor(this.sim.stage.surf[g], s.x) + s.r : -Infinity;
        if (s.y <= y) {
          s.y = y;
          if (s.rendu) return this.saute(s);
          s.meche = 78 + s.tour * 9;
          s.vx = 0;
          this.sim.ev('pose', null, { x: s.x, y: s.y });
        }
      }
      if (s.y < this.sim.stage.blast.B) s.fini = true;
      if (s.rendu) for (const t of this.sim.fighters) if (this.ennemi(s, t) && t.hittable() && circleBox(s.x, s.y, s.r, t.hurtbox())) return this.saute(s);
      if (!s.rendu) this.renvoi(s);
      return;
    }
    if (this.renvoi(s)) return;
    if (s.meche % 26 === 0) this.sim.ev('bip', null, { x: s.x, y: s.y });
    if (--s.meche <= 0) this.saute(s);
  }

  saute(s) {
    this.touche(s, 1.45, { dmg: s.rendu ? 14 : 10, ang: 58, bkb: 32, kbg: 74, kind: 'cadeau' });
    this.eclate(s, 'cadeau');
  }

  // La soucoupe suit sa cible, s'arrête, puis tire. Le rayon ne fait pas de différence : il touche aussi le boss
  soucoupe(s) {
    const S = this.sim;
    const f = S.fighters[s.by];
    const o = this.cible(f);
    s.pt++;
    const B = S.stage.blast;
    if (s.phase === 'suit') {
      if (o) {
        s.cx = Math.max(B.L + 2, Math.min(B.R - 2, o.x));
        s.sol = o.y;
      }
      s.x += Math.max(-7 * DT, Math.min(7 * DT, (s.cx - s.x) * 0.07));
      s.y += (Math.min(B.T - 1.5, s.sol + SOU.haut) - s.y) * 0.05;
      if (s.pt >= SOU.suivre) {
        s.phase = 'vise';
        s.pt = 0;
        S.ev('vise', null, { x: s.x, y: s.y });
      }
    } else if (s.phase === 'vise') {
      if (s.pt >= SOU.fige) {
        s.phase = 'tire';
        s.pt = 0;
        s.touches.length = 0;
        S.ev('rayon', null, { x: s.x, y: s.y });
      }
    } else if (s.phase === 'tire') {
      for (const t of S.fighters) {
        if (s.touches.includes(t.idx) || !t.hittable() || t.hitlag > 0) continue;
        const [x0, y0, x1] = t.hurtbox();
        if (x1 < s.x - SOU.demi || x0 > s.x + SOU.demi || y0 > s.y) continue;
        s.touches.push(t.idx);
        const ami = t.team === f.team;
        if (ami) t.dizzyCd = 0;
        S.itemHit(t, { dmg: ami ? 9 : 12, ang: ami ? 90 : t.x < s.x ? 100 : 80, bkb: ami ? 20 : 40, kbg: ami ? 20 : 66, by: ami ? -1 : s.by, kind: 'rayon', x: s.x, y: t.y + t.h / 2, dizzy: ami ? SONNE : 0 });
      }
      if (s.pt >= SOU.tir) {
        s.phase = --s.salves > 0 ? 'suit' : 'part';
        s.pt = s.salves > 0 ? 50 : 0;
      }
    } else {
      s.y += 0.02 * s.pt * 0.6;
      s.x += 0.01 * s.pt;
      if (s.pt > 70) s.fini = true;
    }
  }

  boulet(s) {
    const t = s.t - s.retard;
    if (t < 0) return;
    s.y = s.sol + 16 * (1 - (t / CHUTE) ** 2) + 0.4;
    if (t < CHUTE) return;
    s.y = s.sol + 0.4;
    this.touche(s, 1.25, { dmg: 11, ang: 66, bkb: 34, kbg: 74, kind: 'boulet' });
    this.eclate(s, 'boulet');
  }

  onde(s) {
    const g = this.sim.stage.surf[s.sol];
    if (!s.rendu) this.renvoi(s);
    s.x += s.vx * DT;
    if (!g || s.x < g.L || s.x > g.R || s.t > 110) return this.eclate(s, 'onde');
    s.y = this.sim.floor(g, s.x) + 0.6;
    if (this.touche(s, s.r, { dmg: s.rendu ? 14 : 10, ang: 52, bkb: 34, kbg: 70, kind: 'onde', suit: 1 }, true)) this.eclate(s, 'onde');
  }

  eclate(s, k) {
    s.fini = true;
    this.sim.ev('eclat', null, { k, x: s.x, y: s.y });
  }
}
