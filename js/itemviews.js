// Les 10 objets en 3D, faits de formes simples, et leur affichage à chaque image :
// au sol (ils clignotent avant de disparaître), en vol (ils tournent), en main (accrochés à la main droite
// du modèle), en piège (bombe qui rougit, peau de banane à plat) et l'essaim d'abeilles.
//
// Repère d'un objet : la poignée (ou le centre pour les petits objets) en 0, l'objet allongé le long de +y.

import * as THREE from '../vendor/three.module.min.js';
import { ITEMS, GROUND_LIFE, BLINK, FUSE, BAGUETTE_USES, isWeapon } from './items.js';
import { polar } from './ronde.js';
import { greffe } from './beau/matieres.js';

const GEO = new Map();
const geo = (k, make) => {
  if (!GEO.has(k)) GEO.set(k, make());
  return GEO.get(k);
};
const SPH = (r, w = 20, h = 14) => geo(`s${r}_${w}_${h}`, () => new THREE.SphereGeometry(r, w, h));
const CYL = (a, b, h, n = 18) => geo(`c${a}_${b}_${h}_${n}`, () => new THREE.CylinderGeometry(a, b, h, n));
const CONE = (r, h, n = 18) => geo(`k${r}_${h}_${n}`, () => new THREE.ConeGeometry(r, h, n));
const BOX = (x, y, z) => geo(`b${x}_${y}_${z}`, () => new THREE.BoxGeometry(x, y, z));
const CAPS = (r, l) => geo(`p${r}_${l}`, () => new THREE.CapsuleGeometry(r, l, 6, 14));
const TORUS = (r, t, arc) => geo(`t${r}_${t}_${arc}`, () => new THREE.TorusGeometry(r, t, 8, 20, arc));
const LATHE = (k, pts, n = 22) => geo(k, () => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), n));

let M = null;
function mats() {
  if (M) return M;
  const std = (color, roughness = 0.6, metalness = 0, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
  M = {
    bomb: std('#2b2f3a', 0.32, 0.25),
    fuse: std('#cdb28a', 0.9),
    spark: new THREE.MeshBasicMaterial({ color: '#ffd23a' }),
    shine: std('#ffffff', 0.2, 0, { transparent: true, opacity: 0.55 }),
    metal: std('#a3acb6', 0.3, 0.65),
    tin: std('#c3c7cc', 0.35, 0.55),
    crust: std('#d9a157', 0.7),
    cream: std('#fffaf0', 0.45),
    cherry: std('#dc2238', 0.28),
    banana: std('#ffd84a', 0.55),
    bananaIn: std('#fff2b8', 0.6),
    stem: std('#6b4a22', 0.85),
    hive: std('#e6a93f', 0.78),
    hiveRing: std('#c98a26', 0.8),
    hole: std('#2a1607', 0.95),
    boom: std('#c8642c', 0.6),
    boom2: std('#f6d37a', 0.6),
    wood: std('#dba569', 0.62),
    tape: std('#262626', 0.85),
    pan: std('#2d2f35', 0.35, 0.55),
    panIn: std('#50545d', 0.28, 0.65),
    bread: std('#d99a47', 0.78),
    breadDark: std('#9e6224', 0.85),
    fish: std('#6aa6c8', 0.32, 0.15),
    fishBelly: std('#e3eff5', 0.4),
    eye: std('#101010', 0.25),
    umbr: std('#e8394a', 0.55, 0, { side: THREE.DoubleSide }),
    umbr2: std('#fff7ee', 0.55, 0, { side: THREE.DoubleSide }),
    umbHandle: std('#7a4a26', 0.6),
    bee: std('#ffc21a', 0.5),
    beeDark: std('#222222', 0.6),
    wing: new THREE.MeshStandardMaterial({ color: '#ffffff', transparent: true, opacity: 0.6, roughness: 0.2, depthWrite: false }),
  };
  // Lisses, tous ; du métal pour la bombe et la poêle, le fil du bois pour les bâtons
  const MAT = { bomb: ['metal', 2], fuse: ['tissu', 1], metal: ['metal', 3], tin: ['metal', 3], crust: ['lisse', 1], cream: ['lisse', 1], banana: ['lisse', 1], bananaIn: ['tissu', 1], stem: ['lisse', 1], hive: ['lisse', 1], hiveRing: ['lisse', 1], boom: ['bois', 3], boom2: ['bois', 3], wood: ['bois', 3], tape: ['tissu', 1], pan: ['metal', 2], panIn: ['metal', 4], bread: ['lisse', 1], breadDark: ['lisse', 1], fish: ['papier', 1], fishBelly: ['papier', 1], umbr: ['satin', 1], umbr2: ['satin', 1], umbHandle: ['bois', 4], bee: ['lisse', 1] };
  for (const k in MAT) greffe(M[k], { uni: true, genre: MAT[k][0], echelle: MAT[k][1] });
  return M;
}

function add(parent, g, m, p = [0, 0, 0], s = [1, 1, 1], r = [0, 0, 0]) {
  const mesh = new THREE.Mesh(g, m);
  mesh.position.set(p[0], p[1], p[2]);
  mesh.scale.set(s[0], s[1], s[2]);
  mesh.rotation.set(r[0], r[1], r[2]);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

function group(parent, p = [0, 0, 0], r = [0, 0, 0]) {
  const g = new THREE.Group();
  g.position.set(p[0], p[1], p[2]);
  g.rotation.set(r[0], r[1], r[2]);
  parent.add(g);
  return g;
}

// ---------------------------------------------------------------- Modèles
// Chaque fabrique remplit g et renvoie { c: centre visuel (y), lie: pose au sol (rotation z), turn: tours/s en vol }

const BUILD = {
  bomb(g, v) {
    v.bodyMat = greffe(M.bomb.clone(), { uni: true, genre: 'metal', echelle: 2 });
    v.body = add(g, SPH(0.24), v.bodyMat);
    add(g, CYL(0.075, 0.085, 0.08), M.metal, [0, 0.235, 0]);
    add(g, CYL(0.016, 0.016, 0.15, 6), M.fuse, [0.035, 0.33, 0], [1, 1, 1], [0, 0, -0.35]);
    v.spark = add(g, SPH(0.05, 8, 6), M.spark, [0.065, 0.405, 0]);
    v.spark.castShadow = false;
    add(g, SPH(0.055, 10, 8), M.shine, [-0.1, 0.1, 0.17], [1, 1.3, 0.6]).castShadow = false;
    return { c: 0, lie: 0, turn: -1.4 };
  },
  pie(g) {
    add(g, CYL(0.26, 0.2, 0.1), M.tin, [0, 0.05, 0]);
    add(g, CYL(0.255, 0.255, 0.035), M.crust, [0, 0.115, 0]);
    add(g, SPH(0.21), M.cream, [0, 0.13, 0], [1, 0.45, 1]);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      add(g, SPH(0.065, 10, 8), M.cream, [Math.cos(a) * 0.18, 0.15, Math.sin(a) * 0.18]);
    }
    add(g, SPH(0.055, 12, 10), M.cherry, [0, 0.26, 0]);
    return { c: 0.12, lie: 0, turn: 0 };
  },
  // Une peau de banane : la queue en haut, quatre pétales qui pendent (ou à plat, une fois posée)
  banana(g, v) {
    add(g, CYL(0.025, 0.035, 0.07, 8), M.stem, [0, 0.03, 0]);
    add(g, CAPS(0.045, 0.06), M.bananaIn, [0, -0.04, 0]);
    v.petals = [];
    for (let i = 0; i < 4; i++) {
      const pv = group(g, [0, -0.01, 0], [0, (i * Math.PI) / 2 + 0.4, 0]);
      const pt = group(pv);
      add(pt, SPH(0.15, 12, 10), M.banana, [0.02, -0.15, 0], [0.42, 1, 0.16]);
      add(pt, SPH(0.13, 10, 8), M.bananaIn, [0.035, -0.14, 0], [0.32, 0.9, 0.1]).castShadow = false;
      v.petals.push(pt);
    }
    return { c: -0.13, lie: 0, turn: -1.6 };
  },
  hive(g) {
    add(g, LATHE('hive', [[0, 0], [0.2, 0], [0.25, 0.06], [0.27, 0.15], [0.26, 0.27], [0.22, 0.38], [0.15, 0.47], [0.07, 0.53], [0, 0.55]]), M.hive);
    for (const [y, r] of [[0.07, 0.25], [0.19, 0.268], [0.31, 0.245], [0.42, 0.18]]) {
      add(g, TORUS(r, 0.022, Math.PI * 2), M.hiveRing, [0, y, 0], [1, 1, 1], [Math.PI / 2, 0, 0]);
    }
    add(g, CYL(0.075, 0.075, 0.03, 14), M.hole, [0, 0.1, 0.245], [1, 1, 1], [Math.PI / 2 - 0.25, 0, 0]);
    return { c: 0.27, lie: 0, turn: -0.8 };
  },
  boomerang(g) {
    for (const a of [0.85, Math.PI - 0.85]) {
      const arm = group(g, [0, 0, 0], [0, 0, a]);
      add(arm, BOX(0.5, 0.12, 0.045), M.boom, [0.24, 0, 0]);
      add(arm, BOX(0.36, 0.035, 0.05), M.boom2, [0.25, 0, 0]);
      add(arm, CYL(0.06, 0.06, 0.045, 12), M.boom, [0.49, 0, 0], [1, 1, 1], [Math.PI / 2, 0, 0]);
    }
    add(g, CYL(0.075, 0.075, 0.05, 14), M.boom, [0, 0, 0], [1, 1, 1], [Math.PI / 2, 0, 0]);
    return { c: 0.17, lie: Math.PI, turn: -3.5 };
  },
  bat(g) {
    add(g, LATHE('bat', [[0, -0.13], [0.052, -0.13], [0.056, -0.105], [0.032, -0.085], [0.029, 0.25], [0.042, 0.45], [0.066, 0.7], [0.076, 0.85], [0.073, 0.92], [0.05, 0.965], [0, 0.975]]), M.wood);
    add(g, CYL(0.035, 0.035, 0.3, 12), M.tape, [0, 0.07, 0]);
    return { c: 0.42, lie: Math.PI / 2, turn: -2.2 };
  },
  pan(g) {
    add(g, BOX(0.055, 0.44, 0.035), M.tape, [0, 0.14, 0]);
    add(g, CYL(0.26, 0.23, 0.07, 26), M.pan, [0, 0.62, 0], [1, 1, 1], [Math.PI / 2, 0, 0]);
    add(g, CYL(0.21, 0.21, 0.012, 26), M.panIn, [0, 0.62, 0.032], [1, 1, 1], [Math.PI / 2, 0, 0]);
    add(g, SPH(0.022, 8, 6), M.metal, [0, 0.33, 0.02]);
    return { c: 0.42, lie: Math.PI / 2, turn: -2 };
  },
  baguette(g) {
    add(g, CAPS(0.065, 1.03), M.bread, [0, 0.52, 0], [1, 1, 0.85]);
    for (let i = 0; i < 5; i++) add(g, BOX(0.1, 0.022, 0.03), M.breadDark, [0, 0.2 + i * 0.17, 0.05], [1, 1, 1], [0, 0, 0.6]);
    return { c: 0.52, lie: Math.PI / 2, turn: -2.1 };
  },
  fish(g) {
    add(g, CONE(0.12, 0.16, 4), M.fish, [0, 0.06, 0], [1, 1, 0.3]);
    add(g, SPH(0.14), M.fish, [0, 0.42, 0], [0.9, 2.1, 0.6]);
    add(g, SPH(0.13), M.fishBelly, [0.035, 0.42, 0], [0.68, 1.9, 0.5]);
    add(g, CONE(0.06, 0.14, 3), M.fish, [-0.13, 0.45, 0], [1, 1, 0.25], [0, 0, Math.PI / 2]);
    for (const z of [0.075, -0.075]) add(g, SPH(0.028, 8, 6), M.eye, [0.04, 0.64, z]);
    return { c: 0.38, lie: Math.PI / 2, turn: -2 };
  },
  // Le parapluie : fermé d'habitude, ouvert quand on plane
  umbrella(g, v) {
    add(g, TORUS(0.065, 0.018, Math.PI), M.umbHandle, [0.065, -0.01, 0], [1, 1, 1], [0, 0, Math.PI]);
    add(g, CYL(0.016, 0.016, 1.0, 8), M.metal, [0, 0.49, 0]);
    v.closed = add(g, CONE(0.1, 0.62, 16), M.umbr, [0, 0.64, 0]);
    add(g, SPH(0.026, 8, 6), M.metal, [0, 0.99, 0]);
    v.open = group(g, [0, 0.36, 0]);
    for (let i = 0; i < 8; i++) {
      const sl = geo(`umb${i}`, () => new THREE.SphereGeometry(0.62, 3, 6, (i * Math.PI) / 4, Math.PI / 4, 0, 1.1));
      add(v.open, sl, i % 2 ? M.umbr2 : M.umbr);
    }
    v.open.visible = false;
    return { c: 0.48, lie: Math.PI / 2, turn: -2 };
  },
};

function bee(parent) {
  const g = group(parent);
  add(g, SPH(0.065, 10, 8), M.bee, [0, 0, 0], [1.35, 1, 1]);
  add(g, CYL(0.067, 0.067, 0.03, 10), M.beeDark, [-0.02, 0, 0], [1, 1, 1], [0, 0, Math.PI / 2]);
  add(g, CONE(0.02, 0.05, 6), M.beeDark, [-0.1, 0, 0], [1, 1, 1], [0, 0, Math.PI / 2]);
  const wings = [];
  for (const z of [0.035, -0.035]) {
    const w = add(g, SPH(0.05, 8, 6), M.wing, [0.01, 0.06, z], [0.6, 0.15, 1]);
    w.castShadow = false;
    wings.push(w);
  }
  g.userData.wings = wings;
  return g;
}

const BOX3 = new THREE.Box3();
const V = new THREE.Vector3();

export class ItemViews {
  constructor(scene, view) {
    mats();
    this.scene = scene;
    this.view = view;
    this.live = new Map();
    this.pool = {};
  }

  make(kind) {
    const list = this.pool[kind];
    if (list && list.length) return list.pop();
    const root = new THREE.Group();
    const spin = group(root);
    const inner = group(spin);
    const v = { kind, root, spin, inner, a: 0, mode: '' };
    Object.assign(v, BUILD[kind](inner, v));
    // Hauteur du point le plus bas posé au sol, pour le poser juste sur la surface
    v.rest = this.lowest(v, kind === 'banana' ? 0.95 : null);
    if (kind === 'banana') v.restTrap = this.lowest(v, 1.42);
    return v;
  }

  lowest(v, petal) {
    if (v.petals && petal != null) for (const p of v.petals) p.rotation.z = petal;
    v.spin.rotation.set(0, 0, v.lie);
    v.inner.position.set(0, -v.c, 0);
    v.inner.scale.set(1, 1, 1);
    v.root.position.set(0, 0, 0);
    v.root.quaternion.identity();
    v.root.scale.setScalar(1);
    v.root.updateMatrixWorld(true);
    // Seulement ce qui se voit (la toile ouverte du parapluie est cachée au sol)
    BOX3.makeEmpty();
    const walk = (o) => {
      if (!o.visible) return;
      if (o.isMesh) BOX3.expandByObject(o, false);
      else for (const c of o.children) walk(c);
    };
    walk(v.spin);
    return BOX3.min.y;
  }

  // L'essaim : sept abeilles qui tournent autour du centre
  swarm() {
    if (this.pool.swarm && this.pool.swarm.length) return this.pool.swarm.pop();
    const root = new THREE.Group();
    const bees = [];
    for (let i = 0; i < 7; i++) bees.push(bee(root));
    return { kind: 'swarm', root, bees };
  }

  release(v) {
    v.root.removeFromParent();
    const k = v.kind;
    (this.pool[k] || (this.pool[k] = [])).push(v);
  }

  clear() {
    for (const v of this.live.values()) this.release(v);
    this.live.clear();
  }

  update(sim, actors, dt, time, alpha) {
    const seen = new Set();
    for (const it of sim.items) {
      seen.add(it.id);
      let v = this.live.get(it.id);
      const want = it.state === 'swarm' ? 'swarm' : it.kind;
      if (v && v.kind !== want) {
        this.release(v);
        v = null;
      }
      if (!v) {
        v = want === 'swarm' ? this.swarm() : this.make(it.kind);
        v.a = 0;
        this.live.set(it.id, v);
      }
      if (want === 'swarm') {
        this.placeSwarm(v, it, dt, time, alpha);
        if (sim.ronde) this.bend(v.root, sim);
      } else this.place(v, it, sim, actors, dt, time, alpha);
    }
    for (const [id, v] of this.live) {
      if (seen.has(id)) continue;
      this.release(v);
      this.live.delete(id);
    }
  }

  place(v, it, sim, actors, dt, time, alpha) {
    const { root, spin, inner } = v;
    const st = it.state;
    let vis = true;
    // Baguette : elle raccourcit à chaque coup
    const sy = it.kind === 'baguette' ? 0.45 + (0.55 * Math.max(0, it.uses ?? BAGUETTE_USES)) / BAGUETTE_USES : 1;
    inner.scale.set(1, sy, 1);
    if (st === 'held') {
      const f = sim.fighters[it.holder];
      const a = f && actors.find((o) => o.src === f);
      if (!a) {
        root.visible = false;
        return;
      }
      const grip = a.R.grip;
      if (isWeapon(it)) {
        // L'arme suit la main, dans le prolongement du bras (le modèle incline la main)
        if (root.parent !== grip) grip.add(root);
        root.position.set(0, 0, 0);
        root.quaternion.identity();
        root.scale.setScalar(1 / a.def.s);
        spin.rotation.set(Math.PI, 0, 0);
        inner.position.set(0, 0, 0);
      } else {
        // Les objets à lancer restent droits, posés dans la main : placés dans la scène à la
        // position de la main (le modèle tourné vers la gauche est dessiné en miroir)
        if (root.parent !== this.scene) this.scene.add(root);
        grip.getWorldPosition(V);
        root.position.copy(V);
        root.quaternion.identity();
        root.scale.setScalar(1);
        spin.rotation.set(0, 0, 0);
        inner.position.set(0, -v.c * sy, 0);
      }
      vis = a.R.root.visible;
      if (v.open) {
        v.open.visible = !!f.gliding;
        v.closed.visible = !f.gliding;
      }
      if (v.petals) for (const p of v.petals) p.rotation.z = 0.35;
      if (v.spark) v.spark.visible = false;
      if (v.bodyMat) v.bodyMat.emissive.setRGB(0, 0, 0);
    } else {
      if (root.parent !== this.scene) this.scene.add(root);
      root.quaternion.identity();
      root.scale.setScalar(1);
      const x = it.px + (it.x - it.px) * alpha;
      const y = it.py + (it.y - it.py) * alpha;
      const rest = st === 'ground' || st === 'trap';
      if (v.open) {
        v.open.visible = false;
        v.closed.visible = true;
      }
      if (rest) {
        v.a = 0;
        let low = v.rest;
        if (v.petals) {
          const trap = st === 'trap';
          for (const p of v.petals) p.rotation.z = trap ? 1.42 : 0.95;
          if (trap) low = v.restTrap;
        }
        spin.rotation.set(0, 0, v.lie);
        inner.position.set(0, -v.c * sy, 0);
        root.position.set(x, it.y - it.r - low, 0);
      } else {
        // En vol : il tourne sur lui-même dans le sens de sa course (la tarte reste à plat)
        if (st === 'thrown' || st === 'loose') v.a += dt * v.turn * Math.PI * 2 * (it.vx >= 0 ? 1 : -1) * (st === 'loose' ? 0.6 : 1);
        if (v.petals) for (const p of v.petals) p.rotation.z = 0.55;
        spin.rotation.set(0, 0, v.lie + v.a);
        if (it.kind === 'pie' && st === 'thrown') spin.rotation.z = -0.25 * Math.sign(it.vx);
        inner.position.set(0, -v.c * sy, 0);
        root.position.set(x, y, st === 'fall' ? 0 : 0.2);
        if (st === 'fall' && Math.random() < dt * 25) this.view.glint(x + (Math.random() - 0.5) * 0.4, y + 0.3, '#fff3b0');
      }
      // Au sol : il clignote pendant ses deux dernières secondes ; un petit éclat de temps en temps pour le repérer
      if (st === 'ground') {
        const left = GROUND_LIFE - it.life;
        if (left < BLINK) vis = Math.floor(time * (left < 45 ? 18 : 9)) % 2 === 0;
        else if (Math.random() < dt * 0.5) this.view.glint(x + (Math.random() - 0.5) * 0.5, it.y - it.r + 0.35, '#fff6c8');
      } else if (st === 'trap' && it.kind === 'banana' && it.life < BLINK) vis = Math.floor(time * 9) % 2 === 0;
      // Bombe : la mèche brûle en vol et une fois posée ; posée, elle rougit de plus en plus vite et gonfle
      if (v.spark) {
        const lit = st === 'thrown' || st === 'trap';
        v.spark.visible = lit;
        if (lit) v.spark.scale.setScalar(0.7 + Math.random() * 0.8);
        if (st === 'trap') {
          const k = 1 - it.fuse / FUSE;
          const on = Math.sin(time * (8 + k * 30)) > 0;
          v.bodyMat.emissive.setRGB(on ? 0.55 + 0.4 * k : 0, on ? 0.05 : 0, 0);
          v.body.scale.setScalar(1 + 0.12 * k);
        } else {
          v.bodyMat.emissive.setRGB(0, 0, 0);
          v.body.scale.setScalar(1);
        }
      }
    }
    root.visible = vis;
    if (sim.ronde && root.parent === this.scene) this.bend(root, sim, st === 'held' ? sim.fighters[it.holder].x : null);
  }

  // Planète ronde : l'objet penche comme le sol ; en main, il est déjà à sa place
  bend(root, sim, hx) {
    const [x, y, a] = polar(sim.ronde.R, hx ?? root.position.x, root.position.y);
    if (hx == null) {
      root.position.x = x;
      root.position.y = y;
    }
    root.rotation.set(0, 0, -a);
  }

  placeSwarm(v, it, dt, time, alpha) {
    if (v.root.parent !== this.scene) this.scene.add(v.root);
    const x = it.px + (it.x - it.px) * alpha;
    const y = it.py + (it.y - it.py) * alpha;
    v.root.position.set(x, y, 0.3);
    const fade = Math.min(1, it.life / 30);
    v.bees.forEach((b, i) => {
      const t = time * (3.2 + i * 0.45) + i * 0.9;
      const r = (0.22 + 0.1 * Math.sin(time * 5 + i)) * (0.5 + 0.5 * fade);
      b.position.set(Math.cos(t) * r, Math.sin(t * 1.3 + i) * r * 0.8, Math.sin(t) * r * 0.7);
      b.rotation.set(0, -t + Math.PI / 2, Math.sin(t * 2) * 0.3);
      b.scale.setScalar(fade);
      const w = Math.sin(time * 70 + i) * 0.7;
      b.userData.wings[0].rotation.x = w;
      b.userData.wings[1].rotation.x = -w;
    });
    v.root.visible = true;
  }
}
