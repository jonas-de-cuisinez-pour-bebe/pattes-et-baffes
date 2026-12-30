// La piscine (règles, sans rendu), d'après le dessin. Les plongeoirs gris font rebondir (ce sont des « champignons », voir
// stages.js), le petit bateau va et vient, le plongeur bleu renvoie sur la plaque au-dessus de lui. Qui touche une bulle bleue
// est emporté à l'autre bout de la file ; les vertes font pareil, mais l'acide pique. On nage dans l'eau, on respire la tête
// dehors, et au bout de dix secondes sans respirer on se noie. Sous le bassin, un passage au sec : on y descend par la trappe et on en remonte par l'échelle.
import { circleBox } from './geom.js';

export const SOUFFLE = 600; // images sous l'eau avant la noyade
const REPRISE = 120; // le temps de reprendre tout son souffle, à la surface ou dehors
const BOUCHE = 0.75; // à cette part de sa taille : hors de l'eau, il respire (il flotte à 0,62)
const PRESQUE = 0.4; // en dessous, on prévient à chaque seconde
const HAUT = 4.6; // vitesses de nage
const BAS = 5.4;
const COULE = 26; // à quelle vitesse la nage prend le dessus sur l'élan
const DT = 1 / 60;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const approach = (v, t, d) => (v < t ? Math.min(t, v + d) : Math.max(t, v - d));

// La file de bulles comme une ligne : longueur parcourue à chaque bulle, puis position à la distance d
function ligne(pts) {
  const D = [0];
  for (let i = 1; i < pts.length; i++) D.push(D[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return { pts, D, long: D.at(-1) };
}
export function sur(L, d) {
  let i = 1;
  while (i < L.D.length - 1 && L.D[i] < d) i++;
  const q = clamp((d - L.D[i - 1]) / (L.D[i] - L.D[i - 1]), 0, 1);
  const [a, b] = [L.pts[i - 1], L.pts[i]];
  return [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q];
}

export class Piscine {
  constructor(sim, stage) {
    this.sim = sim;
    const D = (this.D = stage.piscine);
    // Le bateau bouge : chaque combat a ses propres plaques
    const surf = stage.surf.map((s) => ({ ...s }));
    const at = (x, y) => surf.find((s) => Math.abs(s.y - y) < 0.01 && x >= s.L && x <= s.R);
    // Au fond de l'eau : ni objet, ni plaque de départ
    for (const s of surf) if (!s.soft && s.y < 0 && s.y > D.fond - 0.1) s.eau = true;
    Object.assign(at(D.arche.x, D.arche.y), { arc: D.arche.h });
    this.pont = at(D.bateau.x, D.bateau.y);
    at(D.acide.x, D.acide.y).off = true; // rien ne tombe sous la file verte, et l'ordi n'y va pas
    this.pont.fixe = true; // on ne passe pas à travers la coque
    this.trappe = at(D.trappe.x, D.trappe.y);
    // On ne s'accroche ni aux coins noyés, ni dans le puits du passage
    const garde = D.bords;
    const ledges = stage.ledges.filter((l) => garde.some(([x, side]) => Math.abs(l.x - x) < 0.01 && l.side === side)).map((l, i) => ({ ...l, i }));
    this.stage = { ...stage, surf, soft: surf.filter((s) => s.soft), ledges };
    this.files = D.files.map((f) => ({ ...f, ...ligne(f.pts) }));
    this.bateau = { x: D.bateau.x, px: D.bateau.x, dir: 1 };
    this.t = 0;
  }

  // Où est le bateau à l'image t : il ralentit à chaque bout
  bateauX(t) {
    const B = this.D.bateau;
    return B.x + B.va * Math.sin((2 * Math.PI * t) / B.tour);
  }

  // Hauteur d'une surface à l'endroit x : l'arche est bombée
  static bosse(s, x) {
    return s.y + s.arc * Math.sin(Math.PI * clamp((x - s.L) / (s.R - s.L), 0, 1));
  }

  // Au bout d'une surface, celle qui la prolonge à la même hauteur : on passe de l'une à l'autre sans trébucher
  suite(g, x) {
    for (const s of this.stage.surf) if (s !== g && !s.eau && x >= s.L && x <= s.R && Math.abs(this.sim.floor(s, x) - this.sim.floor(g, x)) < 0.3) return s;
    return null;
  }

  mouille(f) {
    const E = this.D.eau;
    return f.x > E.L && f.x < E.R && f.y > this.D.fond - 0.1 && f.y + f.h * 0.35 < E.y;
  }

  // ---- La nage (appelée par la physique, en l'air seulement)
  nage(f, I) {
    if (!this.mouille(f)) return;
    const E = this.D.eau;
    f.vy += f.g * DT; // l'eau porte
    f.fastFall = false;
    f.gliding = false;
    f.kx *= 0.94;
    f.ky *= 0.94;
    if (f.state === 'hitstun') return;
    // Il flotte la tête dehors
    const flotte = E.y - f.h * 0.62;
    const pres = f.y > flotte - 0.25;
    f.airDodged = false;
    f.boostUsed = false;
    // Il se retourne comme au sol : il regarde où il nage. Pas pendant un coup ni une feinte
    const dir = (I.r ? 1 : 0) - (I.l ? 1 : 0);
    if (dir && f.state === 'air') f.facing = dir;
    // À la surface, on saute hors de l'eau ; plus bas, Saut est une brasse
    if (f.djT > 14) f.jumpsLeft = pres ? f.c.jumps : 0;
    if (f.djT < 14 && f.vy > HAUT) return;
    const monte = I.u || I.j;
    const but = I.d ? -BAS : pres && !(f.y < flotte - 0.05 && monte) ? clamp((flotte - f.y) * 5, -2, 2) : monte ? HAUT : 1.1;
    f.vy = approach(f.vy, but, COULE * DT);
    const v = f.c.air * 0.8;
    f.vx = clamp(f.vx, -v, v);
  }

  step() {
    this.t++;
    this.stepBateau();
    for (const f of this.sim.fighters) {
      if (!f.alive || f.state === 'respawn') {
        f.dansEau = false;
        f.tete = true;
        f.sousT = 0;
        continue;
      }
      if (f.bulleCd > 0 && f.state !== 'bulle') f.bulleCd--;
      this.respire(f);
      if (f.alive) this.touche(f);
    }
  }

  // ---- Le souffle
  respire(f) {
    const E = this.D.eau;
    const eau = this.mouille(f) && f.state !== 'bulle';
    if (eau !== !!f.dansEau) {
      f.dansEau = eau;
      const v = Math.abs(f.vy + f.ky);
      if (f.y > E.y - 2.5) this.sim.ev('splash', f, { x: f.x, y: E.y, k: clamp(v / 22, 0.15, 0.8) });
    }
    // Au fond, on marche au ralenti
    if (eau && f.grounded) f.vx = clamp(f.vx, -f.c.run * 0.5, f.c.run * 0.5);
    // La tête dehors, il respire : hors de l'eau, ou en flottant à la surface
    const tete = !eau || f.y + f.h * BOUCHE > E.y;
    if (tete && f.sousT > 90 && f.souffle < 0.7 && f.state !== 'bulle') this.sim.ev('inspire', f, { x: f.x, y: E.y });
    f.tete = tete;
    f.sousT = tete ? 0 : f.sousT + 1;
    if (tete) {
      f.souffle = Math.min(1, f.souffle + 1 / REPRISE);
      return;
    }
    const n = Math.ceil((f.souffle * SOUFFLE) / 60);
    f.souffle -= 1 / SOUFFLE;
    const reste = Math.ceil((f.souffle * SOUFFLE) / 60 - 1e-6);
    if (reste < n && f.souffle < PRESQUE && reste > 0) this.sim.ev('souffle', f, { x: f.x, y: f.y + f.h, n: reste });
    if (f.souffle > 1e-6 || this.sim.over) return;
    f.grounded = false;
    f.gnd = -1;
    this.sim.ev('noyade', f, { x: f.x, y: f.y + f.h * 0.5 });
    this.sim.ko(f, 0);
    f.dansEau = false;
  }

  // ---- Les files de bulles
  touche(f) {
    if (f.state === 'bulle' || f.bulleCd > 0 || f.hitlag > 0 || f.state === 'ledge' || f.state === 'climb' || f.state === 'ladder' || f.state === 'hitstun') return;
    const b = f.hurtbox();
    for (let k = 0; k < this.files.length; k++) {
      const F = this.files[k];
      for (let i = 0; i < F.pts.length; i++) {
        if (!circleBox(F.pts[i][0], F.pts[i][1], F.r * 0.8, b)) continue;
        // Toujours vers le bout le plus loin
        const dir = F.D[i] < F.long / 2 ? 1 : -1;
        f.bulle = { k, d: F.D[i], dir, t: 0, x: f.x, y: f.y };
        Object.assign(f, { move: null, chargeF: 0, chargeMul: 1, dizzy: 0, grounded: false, gnd: -1, vx: 0, vy: 0, kx: 0, ky: 0, gliding: false });
        f.setState('bulle');
        this.sim.ev('bulle', f, { x: F.pts[i][0], y: F.pts[i][1], k });
        if (F.dmg) this.pique(f, F);
        return;
      }
    }
  }

  pique(f, F) {
    f.hurt(F.dmg);
    this.sim.ev('acide', f, { x: f.x, y: f.y + f.h * 0.5 });
  }

  // Emporté dans la bulle ; Saut la fait éclater
  voyage(f) {
    const B = f.bulle;
    const F = this.files[B.k];
    B.t++;
    B.d += B.dir * F.v * DT;
    const fini = B.dir > 0 ? B.d >= F.long : B.d <= 0;
    const [x, y] = sur(F, clamp(B.d, 0, F.long));
    // Le temps d'y entrer, on glisse vers le milieu de la bulle
    const q = Math.min(1, B.t / 8);
    f.x = B.x + (x - B.x) * q;
    f.y = B.y + (y - f.h * 0.5 - B.y) * q;
    if (F.dmg && B.t % F.tous === 0) this.pique(f, F);
    if (!fini && !(f.bufJ > 0 && B.t > 10)) return;
    f.bufJ = 0;
    f.bulle = null;
    f.bulleCd = F.repos;
    f.popUp(fini ? 1.3 : 2);
    if (fini) f.vx = (B.dir > 0 ? F.sort[1] : F.sort[0]) * f.c.air;
    this.sim.ev('ploc', f, { x, y, k: B.k });
  }

  // Le bout où mène la bulle est-il plus loin de l'autre que là où l'on est ?
  eloigne(f, o) {
    if (!o) return false;
    const [x, y] = this.files[f.bulle.k].pts.at(f.bulle.dir > 0 ? -1 : 0);
    return Math.hypot(o.x - x, o.y - y) > Math.hypot(o.x - f.x, o.y - f.y) + 1;
  }

  // ---- Le bateau
  stepBateau() {
    const B = this.bateau;
    const s = this.pont;
    B.px = B.x;
    B.x = this.bateauX(this.t);
    const dx = B.x - B.px;
    if (dx) B.dir = Math.sign(dx);
    s.L += dx;
    s.R += dx;
    for (const f of this.sim.fighters) if (f.alive && f.grounded && f.gnd === s.i) f.x += dx;
    for (const it of this.sim.items) if ((it.state === 'ground' || it.state === 'trap') && it.gnd === s.i) it.x += dx;
  }
}
