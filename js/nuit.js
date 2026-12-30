// Le pont des étoiles (règles, sans rendu), d'après le dessin. Un long pont dans la nuit, sans aucun trou. Deux téléporteurs,
// un grand à gauche et un petit à droite : qui se tient au milieu de l'un ressort de l'autre. Six nuages montent jusqu'aux
// étoiles : ils se balancent, portent qui est dessus, et se dissolvent dès qu'on s'y pose. Les étoiles sont belles et
// scintillent : les toucher les fait briller, rien de plus.
import { circleBox } from './geom.js';

export const FOND = 54; // images avant qu'un nuage touché disparaisse
export const RETOUR = 210; // images avant qu'il revienne
export const PART = 11; // images pour disparaître dans un téléporteur, puis autant pour réapparaître
const REPOS = 45; // après un voyage, avant de pouvoir repartir
const LIBRES = new Set(['idle', 'run', 'crouch', 'land', 'dizzy', 'shield']);
const EN_AIR = new Set(['air', 'attack', 'throw', 'dodge', 'hitstun']); // ce qui continue sans sol sous les pieds

export class Nuit {
  constructor(sim, stage) {
    this.sim = sim;
    const D = (this.D = stage.nuit);
    // Les nuages bougent : chaque combat a ses propres plaques
    const surf = stage.surf.map((s) => ({ ...s }));
    const at = (x, y) => surf.find((s) => s.soft && Math.abs(s.y - y) < 0.01 && x >= s.L && x <= s.R);
    this.portes = D.portes.map((p, i) => ({ ...p, i, s: at(p.x, p.y), t: 999 }));
    this.nuages = D.nuages.map((c, i) => {
      const s = at(c.x, c.y);
      s.nuage = true; // aucun objet n'y tombe
      const n = { ...c, i, s, hw: (s.R - s.L) / 2, x0: c.x, y0: c.y, mode: 'ok', t: 0 };
      n.x = n.px = Nuit.ou(n, 0);
      s.L = n.x - n.hw;
      s.R = n.x + n.hw;
      return n;
    });
    this.stage = { ...stage, surf, soft: surf.filter((s) => s.soft) };
    this.etoiles = D.etoiles.map(([x, y, r], i) => ({ x, y, r, i, cd: 0 }));
    this.t = 0;
  }

  // Où est un nuage à l'image t
  static ou(c, t) {
    return c.x0 + c.va * Math.sin((2 * Math.PI * t) / c.tour + c.ph);
  }

  step() {
    this.t++;
    for (const c of this.nuages) this.stepNuage(c);
    for (const p of this.portes) p.t++;
    for (const e of this.etoiles) if (e.cd > 0) e.cd--;
    for (const f of this.sim.fighters) {
      if (!f.alive || f.state === 'respawn') {
        f.porteCd = 0;
        f.porteDe = -1;
        continue;
      }
      if (f.state === 'porte') continue;
      this.entre(f);
      this.etoile(f);
    }
  }

  // ---- Les nuages
  stepNuage(c) {
    const s = c.s;
    c.t++;
    c.px = c.x;
    c.x = Nuit.ou(c, this.t);
    if (c.mode === 'parti') {
      if (c.t < RETOUR) return;
      Object.assign(s, { off: false, L: c.x - c.hw, R: c.x + c.hw, y: c.y0 });
      Object.assign(c, { mode: 'ok', t: 0, px: c.x });
      this.sim.ev('renait', null, { x: c.x, y: c.y0, k: c.hw });
      return;
    }
    const dx = c.x - c.px;
    s.L += dx;
    s.R += dx;
    let dessus = false;
    let elan = false; // un saut commencé part toujours : le nuage attend ces quelques images
    for (const f of this.sim.fighters) {
      if (!f.alive || !f.grounded || f.gnd !== s.i) continue;
      f.x += dx;
      dessus = true;
      if (f.state === 'jumpsquat') elan = true;
    }
    for (const it of this.sim.items) if ((it.state === 'ground' || it.state === 'trap') && it.gnd === s.i) it.x += dx;
    if (c.mode === 'ok' && dessus) {
      c.mode = 'fond';
      c.t = 0;
      this.sim.ev('dissout', null, { x: c.x, y: c.y0, k: c.hw, i: c.i });
    } else if (c.mode === 'fond' && c.t >= FOND && !elan) this.part(c);
  }

  part(c) {
    const s = c.s;
    c.mode = 'parti';
    c.t = 0;
    this.sim.ev('evapore', null, { x: c.x, y: c.y0, k: c.hw });
    for (const f of this.sim.fighters) {
      if (!f.alive || !f.grounded || f.gnd !== s.i) continue;
      f.grounded = false;
      f.gnd = -1;
      if (!EN_AIR.has(f.state)) f.setState('air');
    }
    Object.assign(s, { off: true, L: 1e6, R: -1e6, y: -99 });
    // Un objet posé dessus tombe jusqu'à la surface d'en dessous
    for (const it of this.sim.items) {
      if (it.gnd !== s.i || (it.state !== 'ground' && it.state !== 'trap')) continue;
      it.gnd = Math.max(0, this.sim.surfaceBelow(it.x, it.y - it.r - 0.1));
      if (it.state === 'ground') it.state = 'fall';
      else it.y = this.stage.surf[it.gnd].y + it.r;
    }
  }

  // ---- Les téléporteurs
  dans(p, f) {
    return Math.abs(f.x - p.x) < p.zone && f.y > p.y - 0.1 && f.y < p.y + p.haut;
  }

  entre(f) {
    if (f.porteCd > 0) f.porteCd--;
    // On vient d'en sortir : il faut d'abord s'écarter du milieu
    if (f.porteDe >= 0 && f.porteCd === 0 && !this.dans(this.portes[f.porteDe], f)) f.porteDe = -1;
    if (f.porteDe >= 0 || f.porteCd > 0 || !f.grounded || f.hitlag > 0 || !LIBRES.has(f.state)) return;
    const p = this.portes.find((q) => f.gnd === q.s.i && Math.abs(f.x - q.x) < q.zone);
    if (!p) return;
    const q = this.portes[1 - p.i];
    Object.assign(f, { move: null, chargeF: 0, chargeMul: 1, vx: 0, vy: 0, kx: 0, ky: 0, porte: { de: p.i, vers: q.i, t: 0, x: f.x } });
    f.intang = Math.max(f.intang, 2 * PART + 4);
    f.setState('porte');
    p.t = 0;
    this.sim.ev('porte', f, { x: p.x, y: p.y, k: p.i });
  }

  // Dans la lumière : on glisse vers le milieu, on disparaît, on réapparaît de l'autre côté
  voyage(f) {
    const V = f.porte;
    V.t++;
    f.vx = f.vy = f.kx = f.ky = 0;
    const [p, q] = [this.portes[V.de], this.portes[V.vers]];
    if (V.t < PART) f.x = V.x + (p.x - V.x) * (V.t / PART);
    else if (V.t === PART) {
      f.x = f.px = q.x;
      f.y = f.py = q.y;
      f.gnd = q.s.i;
      f.grounded = true;
      q.t = 0;
      this.sim.ev('sortie', f, { x: q.x, y: q.y, k: q.i });
    } else if (V.t >= 2 * PART) {
      f.porte = null;
      f.porteDe = q.i;
      f.porteCd = REPOS;
      f.setState('idle');
    }
  }

  // Ce qui reste de visible pendant le voyage : 1 entier, 0 disparu
  static visible(f, alpha = 0) {
    if (f.state !== 'porte' || !f.porte) return 1;
    return Math.min(1, Math.abs(f.porte.t + alpha - PART) / PART);
  }

  // ---- Les étoiles : juste belles
  etoile(f) {
    const b = f.hurtbox();
    for (const e of this.etoiles) {
      if (e.cd > 0 || !circleBox(e.x, e.y, e.r, b)) continue;
      e.cd = 50;
      this.sim.ev('scintille', f, { x: e.x, y: e.y, i: e.i });
    }
  }
}
