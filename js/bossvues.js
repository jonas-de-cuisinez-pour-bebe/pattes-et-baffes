// Ce qu'on voit des pouvoirs des boss (règles dans boss.js) : boule de feu, cadeaux piégés, soucoupe et son rayon,
// boulets et leurs cibles au sol, onde tranchante, et l'aura des boss en rage. Rien n'est créé hors de l'aventure.

import * as THREE from '../vendor/three.module.min.js';
import { peinture } from './beau/matieres.js';
import { merge } from './details.js';
import { theme } from './beau/formes.js';
import { CHUTE, SOUCOUPE, SORTS } from './boss.js';

const BOX = new THREE.BoxGeometry(1, 1, 1);
const BALL = new THREE.SphereGeometry(1, 18, 12);
const TORE = new THREE.TorusGeometry(0.5, 0.17, 7, 14);
const rnd = (k = 1) => (Math.random() - 0.5) * 2 * k;
export const COULEUR = { sorcier: '#ff9a3a', noel: '#ff4a4a', martien: '#c05bff', pirate: '#5dffa0' };

const lueur = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });

export class BossVues {
  constructor(scene, vue) {
    this.scene = scene;
    this.vue = vue;
    this.pools = {};
    this.trail = 0;
  }

  // Prépare d'avance ce que ce boss lancera : pas d'à-coup au premier tir
  prepare(sim) {
    this.cache();
    if (!sim.boss) return;
    for (const { P } of sim.boss.liste) for (const s of P.sorts) {
      const k = { feu: 'feu', cadeaux: 'cadeau', soucoupe: 'soucoupe', canons: 'boulet', onde: 'onde' }[s];
      const n = { feu: 1, cadeau: 5, soucoupe: 1, boulet: 5, onde: 2 }[k];
      for (let i = 0; i < n; i++) this.un(k, i).visible = true;
    }
    for (const L of Object.values(this.pools)) for (const m of L) if (m.visible) this.vue.compile(m);
    this.cache();
  }

  cache() {
    for (const k in this.pools) for (const m of this.pools[k]) m.visible = false;
  }

  un(k, i) {
    const L = (this.pools[k] ||= []);
    if (!L[i]) {
      theme('objet');
      L[i] = this[`fait_${k}`]();
      theme(null);
      L[i].visible = false;
      this.scene.add(L[i]);
    }
    return L[i];
  }

  mat() {
    return (this.peint ||= peinture({ vertexColors: true }));
  }

  fait_feu() {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(BALL, new THREE.MeshBasicMaterial({ color: '#fff0b0', fog: false })), new THREE.Mesh(BALL, lueur('#ff7a1e', 0.75)));
    g.children[0].scale.setScalar(0.27);
    g.children[1].scale.setScalar(0.42);
    return g;
  }

  fait_cadeau() {
    const g = new THREE.Group();
    const p = [[BOX, '#c0202a', [0, 0, 0], [0.66, 0.6, 0.66]], [BOX, '#8f1219', [0, 0.27, 0], [0.74, 0.16, 0.74]], [BOX, '#ffd23c', [0, 0.01, 0], [0.16, 0.74, 0.76]], [BOX, '#ffd23c', [0, 0.01, 0], [0.76, 0.74, 0.16]]];
    for (const s of [-1, 1]) p.push([TORE, '#ffe27a', [s * 0.16, 0.46, 0], [0.34, 0.26, 0.4], [0, 0, s * 0.5]]);
    // Une tête de mort blanche : ce cadeau-là n'est pas gentil
    p.push([BALL, '#ffffff', [0, 0.02, 0.37], [0.17, 0.15, 0.05]], [BOX, '#ffffff', [0, -0.12, 0.38], [0.16, 0.1, 0.06]]);
    for (const s of [-1, 1]) p.push([BALL, '#17151c', [s * 0.065, 0.03, 0.42], [0.045, 0.05, 0.02]]);
    const m = new THREE.Mesh(merge(p), peinture({ vertexColors: true, emissive: '#ff2a12', emissiveIntensity: 0 }));
    m.castShadow = true;
    g.add(m);
    return g;
  }

  fait_soucoupe() {
    const g = new THREE.Group();
    const coque = new THREE.LatheGeometry([[0, -0.32], [0.55, -0.3], [1.0, -0.16], [2.0, 0], [2.05, 0.06], [1.9, 0.14], [1.0, 0.34], [0.85, 0.4], [0, 0.4]].map(([r, y]) => new THREE.Vector2(r, y)), 36);
    const p = [[coque, (x, y) => (y > 0.3 ? '#6b5a8f' : y < -0.12 ? '#2a2144' : Math.abs(y - 0.05) < 0.06 ? '#c9a94a' : '#4a3a70')]];
    for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + 0.4; p.push([new THREE.ConeGeometry(0.13, 0.7, 7), '#e9dcc0', [Math.cos(a) * 2.05, 0.05, Math.sin(a) * 2.05], 1, [Math.sin(a) * 1.5, 0, -Math.cos(a) * 1.5]]); }
    const corps = new THREE.Mesh(merge(p), this.mat());
    corps.castShadow = true;
    const feux = [];
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; feux.push([BALL, i % 2 ? '#ff3b5c' : '#ffcf3a', [Math.cos(a) * 1.55, 0.2, Math.sin(a) * 1.55], 0.1]); }
    feux.push([BALL, '#ff5a7a', [0, -0.32, 0], [0.5, 0.12, 0.5]]);
    const tourne = new THREE.Group();
    tourne.add(corps, new THREE.Mesh(merge(feux), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false })));
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.85, 22, 10, 0, Math.PI * 2, 0, Math.PI / 2), peinture({ color: '#9affc8', transparent: true, opacity: 0.55, emissive: '#2f9a6a', emissiveIntensity: 0.5 }));
    dome.position.y = 0.38;
    // Le rayon : un cylindre d'une unité, étiré jusqu'au sol
    const geo = new THREE.CylinderGeometry(1, 1, 1, 22, 1, true);
    geo.translate(0, -0.5, 0);
    const rayon = new THREE.Mesh(geo, lueur('#ff4a7a', 0.6));
    const coeur = new THREE.Mesh(geo, lueur('#ffffff', 0.8));
    const sol = new THREE.Mesh(new THREE.RingGeometry(0.72, 1, 34), lueur('#ff3b5c', 0.9));
    sol.rotation.x = -Math.PI / 2;
    for (const m of [rayon, coeur, sol]) m.renderOrder = 4;
    g.add(tourne, dome, rayon, coeur, sol);
    return g;
  }

  fait_boulet() {
    const g = new THREE.Group();
    const m = new THREE.Mesh(BALL, peinture({ color: '#23262e', emissive: '#1f7a4c', emissiveIntensity: 0.22 }));
    m.scale.setScalar(0.5);
    m.castShadow = true;
    const cible = new THREE.Mesh(merge([[new THREE.RingGeometry(0.8, 1, 32), '#ffffff'], [new THREE.RingGeometry(0.3, 0.42, 24), '#ffffff'], [new THREE.PlaneGeometry(0.1, 0.5), '#ffffff', [0, 0.85, 0]], [new THREE.PlaneGeometry(0.1, 0.5), '#ffffff', [0, -0.85, 0]], [new THREE.PlaneGeometry(0.5, 0.1), '#ffffff', [0.85, 0, 0]], [new THREE.PlaneGeometry(0.5, 0.1), '#ffffff', [-0.85, 0, 0]]]), new THREE.MeshBasicMaterial({ color: '#ff3a2a', transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide }));
    cible.rotation.x = -Math.PI / 2 + 0.25;
    cible.renderOrder = 3;
    g.add(m, cible);
    return g;
  }

  fait_onde() {
    const g = new THREE.Group();
    const f = new THREE.Shape();
    f.absarc(0, 0, 1, -1.35, 1.35, false);
    f.absarc(-0.55, 0, 1.05, 1.0, -1.0, true);
    const geo = new THREE.ShapeGeometry(f, 24);
    const a = new THREE.Mesh(geo, lueur('#3dff8f', 0.85));
    const b = new THREE.Mesh(geo, lueur('#eafff2', 0.9));
    b.scale.set(0.72, 0.8, 1);
    b.position.set(0.2, 0, 0.02);
    g.add(a, b);
    return g;
  }

  update(sim, acteurs, dt, time, alpha) {
    if (!sim.boss) return;
    const n = {};
    const fx = this.vue.fx;
    this.trail += dt * 60;
    const pas = Math.min(3, Math.floor(this.trail));
    this.trail -= Math.floor(this.trail);
    this.cache();
    for (const s of sim.boss.tirs) {
      const i = (n[s.k] = (n[s.k] ?? -1) + 1);
      const g = this.un(s.k, i);
      const x = s.px + (s.x - s.px) * alpha;
      const y = s.py + (s.y - s.py) * alpha;
      g.visible = true;
      g.position.set(x, y, 0.35);
      this[`vu_${s.k}`](g, s, x, y, time, pas, fx, alpha);
    }
    for (const a of acteurs) if (a.src?.c.pouvoir && !a.hidden) this.aura(a.src, pas, fx, sim);
  }

  vu_feu(g, s, x, y, time, pas, fx) {
    const w = 1 + 0.12 * Math.sin(time * 30);
    g.scale.setScalar(w * (s.rendu ? 1.35 : 1));
    for (let i = 0; i < pas; i++) fx.spawn({ tex: 'glow', x: x + rnd(0.2), y: y + rnd(0.2), z: 0.3, vx: -s.vx * 0.15, vy: 0.8 + Math.random(), life: 0.42, s0: 0.85, s1: 0.15, add: true, color: s.rendu ? '#6ad0ff' : Math.random() < 0.5 ? '#ff8a2a' : '#ffd36b' });
  }

  vu_cadeau(g, s, x, y, time, pas, fx) {
    const m = g.children[0];
    g.scale.setScalar(1);
    if (s.meche < 0) {
      g.rotation.set(s.t * 0.1, 0.3, s.t * 0.14 * -Math.sign(s.vx || 1));
      m.material.emissiveIntensity = 0;
      return;
    }
    const u = 1 - Math.min(1, s.meche / 80);
    g.rotation.set(0, 0.35, Math.sin(time * 40) * 0.05 * u);
    g.scale.setScalar(1 + 0.18 * u * (0.5 + 0.5 * Math.sin(time * (14 + 26 * u))));
    m.material.emissiveIntensity = u * (0.35 + 0.65 * (Math.sin(time * (14 + 26 * u)) > 0 ? 1 : 0));
    if (pas && Math.random() < 0.6) fx.spawn({ tex: 'spark', x: x + rnd(0.1), y: y + 0.55, z: 0.6, vx: rnd(1.5), vy: 2 + Math.random() * 2, g: 9, life: 0.3, s0: 0.35, s1: 0.06, add: true, color: '#ffd24a' });
  }

  vu_soucoupe(g, s, x, y, time, pas, fx) {
    const [tourne, , rayon, coeur, sol] = g.children;
    g.position.z = 0;
    g.position.y = y + Math.sin(time * 2.4) * 0.12;
    g.rotation.z = Math.max(-0.3, Math.min(0.3, (s.px - s.x) * 3));
    tourne.rotation.y = time * 1.8;
    const f = this.vue.sim.surfaceBelow(s.x, s.sol + 1);
    const bas = f >= 0 ? this.vue.sim.floor(this.vue.sim.stage.surf[f], s.x) : this.vue.stage.blast.B;
    const L = g.position.y - bas - 0.25;
    const vise = s.phase === 'vise';
    const tire = s.phase === 'tire';
    rayon.visible = vise || tire;
    coeur.visible = tire;
    sol.visible = f >= 0 && (vise || tire || s.phase === 'suit');
    for (const m of [rayon, coeur, sol]) m.rotation.z = 0;
    sol.position.set(0, bas + 0.03 - g.position.y, 0.35);
    sol.scale.setScalar(SOUCOUPE.demi * (vise ? 1 + 0.5 * (1 - s.pt / SOUCOUPE.fige) : 1.05));
    sol.material.opacity = vise ? 0.55 + 0.45 * Math.sin(time * 40) : tire ? 1 : 0.45;
    if (vise) {
      rayon.scale.set(0.08, L, 0.08);
      rayon.material.opacity = 0.5 + 0.4 * Math.sin(time * 50);
    } else if (tire) {
      const k = Math.min(1, s.pt / 4) * Math.min(1, (SOUCOUPE.tir - s.pt) / 8);
      rayon.scale.set(SOUCOUPE.demi * k, L, SOUCOUPE.demi * k);
      rayon.material.opacity = 0.65;
      coeur.scale.set(SOUCOUPE.demi * 0.45 * k, L, SOUCOUPE.demi * 0.45 * k);
      for (let i = 0; i < pas * 2; i++) fx.spawn({ tex: 'spark', x: x + rnd(1), y: bas + 0.15, z: 0.4, vx: rnd(7), vy: 2 + Math.random() * 6, g: 10, life: 0.4, s0: 0.5, s1: 0.08, add: true, color: Math.random() < 0.5 ? '#ff6a9a' : '#ffd6e4' });
    }
  }

  vu_boulet(g, s, x, y, time, pas, fx) {
    const [m, cible] = g.children;
    const t = s.t - s.retard;
    m.visible = t >= 0;
    cible.position.set(0, s.sol + 0.06 - y, 0.1);
    const u = Math.max(0, Math.min(1, t / CHUTE));
    cible.scale.setScalar(1.25 * (1.5 - 0.5 * u));
    cible.rotation.z = time * 2;
    cible.material.opacity = 0.35 + 0.6 * u * (0.6 + 0.4 * Math.sin(time * 34));
    if (t >= 0) for (let i = 0; i < pas; i++) fx.spawn({ tex: i % 2 ? 'smoke' : 'glow', x: x + rnd(0.15), y: y + 0.5, z: 0.2, vy: 1, life: 0.4, s0: 0.8, s1: 0.3, a0: 0.7, add: i % 2 === 0, color: i % 2 ? '#4a5a55' : '#5dffa0' });
  }

  vu_onde(g, s, x, y, time, pas, fx) {
    const d = Math.sign(s.vx);
    g.position.y = y + 0.25;
    g.scale.set(d * (0.95 + 0.06 * Math.sin(time * 40)), 0.95, 1);
    for (let i = 0; i < pas; i++) fx.spawn({ tex: 'spark', x: x + rnd(0.2), y: y - 0.5 + Math.random() * 0.4, z: 0.5, vx: -d * (2 + Math.random() * 3), vy: 1 + Math.random() * 3, g: 9, life: 0.35, s0: 0.5, s1: 0.08, add: true, color: s.rendu ? '#6ad0ff' : '#7dffb4' });
  }

  // Ce qui brille autour du boss : la magie qui se concentre quand il prépare un coup, et la rage
  aura(f, pas, fx) {
    const c = COULEUR[f.c.pouvoir];
    for (let i = 0; i < pas; i++) {
      if (f.state === 'cast' && f.t < SORTS[f.sort].n) {
        const a = Math.random() * Math.PI * 2;
        const r = 1.7 + Math.random();
        const cy = f.y + f.h * 0.62;
        fx.spawn({ tex: 'spark', x: f.x + Math.cos(a) * r, y: cy + Math.sin(a) * r, z: 0.6, vx: -Math.cos(a) * r * 3.2, vy: -Math.sin(a) * r * 3.2, life: 0.3, s0: 0.65, s1: 0.2, add: true, color: c });
      }
      if (f.state === 'cast' || f.state === 'respawn') continue;
      if (f.rage ? Math.random() < 0.75 : f.c.pouvoir === 'pirate' && Math.random() < 0.22) {
        fx.spawn({ tex: 'glow', x: f.x + rnd(f.w * 0.62), y: f.y + Math.random() * f.h * 0.7, z: -0.45, vx: rnd(0.4), vy: 2 + Math.random() * 2, life: 0.6, s0: 0.95, s1: 0.12, a0: 0.8, add: true, color: Math.random() < 0.7 ? c : '#ffffff' });
      }
    }
  }
}
