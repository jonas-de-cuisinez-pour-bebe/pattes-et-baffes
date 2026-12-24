// Un film : une scène à part, ses acteurs (les mêmes modèles que dans le jeu, empruntés puis rendus), sa caméra, sa pellicule.
import * as THREE from '../../vendor/three.module.min.js';
import { animate } from '../models.js';
import { Pellicule } from './post.js';
import { Nuee, mix } from './effets.js';

const doux = (t, n) => Math.sin(t * 13.1 + n * 7) * 0.5 + Math.sin(t * 21.7 + n * 3) * 0.3 + Math.sin(t * 34.3 + n * 11) * 0.2;

export class Film {
  constructor(view, { son = () => {}, calme = false } = {}) {
    this.view = view;
    this.r = view.r;
    this.son = son;
    this.calme = calme; // l'appareil demande moins de mouvement
    this.T = 0;
    this.t0 = -1;
    this.scene = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(40, 1, 0.08, 700);
    this.pel = new Pellicule(this.r);
    this.nuee = new Nuee();
    this.scene.add(this.nuee.o);
    this.acteurs = [];
    this.jete = [this.pel, this.nuee]; // tout ce qui a une méthode range()
    this.look = new THREE.Vector3();
    this.sec = 0;
    this.lent = 0;
    this.taille();
  }

  taille() {
    const { view } = this;
    this.cam.aspect = view.W / view.H;
    this.pel.taille(view.W, view.H);
    this.nuee.U.H.value = this.pel.H;
  }

  acteur(o) {
    const R = this.view.model(o.char, o.alt || 0, o.def);
    this.view.setEmissive({ R, emi: '' }, 0, 'w');
    this.scene.add(R.root);
    R.spin.rotation.set(0, 0, 0);
    R.root.rotation.set(0, 0, 0);
    const a = { x: 0, y: 0, z: 0, ry: 0, flip: 0, roll: 0, s: 1, vu: true, dec: this.acteurs.length * 1.7, pose: { t: 0, vy: 0, djT: 99, runPhase: 0 }, ...o, R };
    a.pose.state = o.etat || 'idle';
    this.acteurs.push(a);
    return a;
  }

  joueActeurs() {
    for (const a of this.acteurs) {
      const { R } = a;
      R.root.visible = a.vu;
      if (!a.vu) continue;
      R.root.position.set(a.x, a.y, a.z);
      R.root.scale.setScalar(a.s);
      R.face.rotation.y = a.ry;
      animate(R, a.pose, this.T + a.dec);
      if (a.flip || a.roll) {
        R.center.rotation.x += a.flip;
        R.center.rotation.z = a.roll;
      }
    }
  }

  // La caméra : où, vers quoi, angle. Sur un téléphone debout, l'angle s'ouvre pour garder la largeur.
  vue(x, y, z, lx, ly, lz, fov = 40, penche = 0) {
    const c = this.cam;
    const k = this.sec * this.sec;
    const t = this.T;
    c.position.set(x + doux(t, 1) * k * 0.35, y + doux(t, 2) * k * 0.35, z + doux(t, 3) * k * 0.2);
    c.up.set(0, 1, 0);
    c.lookAt(lx, ly, lz);
    c.rotateZ(penche + doux(t, 4) * k * 0.04);
    const f = c.aspect < 1.25 ? (Math.atan(Math.tan((fov * Math.PI) / 360) * Math.min(2.1, (1.25 / c.aspect) ** 0.8)) * 360) / Math.PI : fov;
    if (Math.abs(f - c.fov) > 0.01 || c.aspect !== this.asp) {
      c.fov = f;
      this.asp = c.aspect;
      c.updateProjectionMatrix();
    }
    c.updateMatrixWorld();
  }

  secoue(k) { this.sec = Math.max(this.sec, this.calme ? k * 0.25 : k); }

  // Vrai une seule fois, quand le film passe l'instant t
  passe(t) { return this.t0 < t && this.T >= t; }

  avance(dt) {
    this.t0 = this.T;
    this.T += dt;
    this.sec = Math.max(0, this.sec - dt * 1.5);
    this.nuee.U.T.value = this.T;
    this.joue(this.T, dt);
    this.joueActeurs();
    this.apres?.(this.T, dt);
    this.nuee.envoie();
  }

  rend(dt) {
    // Trop lourd pour cet ordinateur ? On baisse la finesse de l'image, une fois ou deux.
    if (dt > 0.036) this.lent += 1; else this.lent = Math.max(0, this.lent - 0.5);
    if (this.lent > 24 && this.pel.q > 0.5) {
      this.pel.q *= 0.78;
      this.lent = -30;
      this.taille();
    }
    const ap = this.r.info;
    ap.autoReset = false;
    ap.reset();
    this.sol?.o.visible && this.sol.miroir(this.r, this.scene, this.cam, this.pel.W, this.pel.H);
    this.pel.rend(this.scene, this.cam, this.T, this.soleil);
    ap.autoReset = true;
  }

  // Prépare les dessins de la carte graphique pendant l'écran noir
  prepare() {
    this.scene.traverse((o) => { if (o.isMesh || o.isPoints) { o.userData.vu = o.visible; o.visible = true; } });
    const p = this.r.compileAsync ? this.r.compileAsync(this.scene, this.cam) : Promise.resolve();
    this.scene.traverse((o) => { if (o.userData.vu !== undefined) { o.visible = o.userData.vu; delete o.userData.vu; } });
    // Un tour à vide, tout allumé, sous l'écran noir : rien ne saccadera à la première image de chaque plan
    return p.catch(() => {}).then(() => {
      if (this.fini) return;
      this.avance(0);
      const L = [];
      this.scene.traverse((o) => { if (!o.visible) { L.push(o); o.visible = true; } });
      this.pel.U.noir.value = 1;
      this.rend(0);
      for (const o of L) o.visible = false;
    });
  }

  // Saute à l'instant t sans jouer ce qu'il y a entre les deux
  vise(t) {
    this.T = t;
    this.t0 = t;
    this.nuee.d.array.fill(-1e4);
    this.nuee.a = 0;
    this.nuee.b = this.nuee.n - 1;
  }

  jette(...L) { this.jete.push(...L); return L[0]; }

  range() {
    this.fini = true;
    for (const a of this.acteurs) {
      a.rend?.();
      a.R.root.scale.setScalar(1);
      a.R.root.visible = false;
      a.R.center.rotation.set(0, 0, 0);
      this.view.scene.add(a.R.root);
    }
    for (const o of this.jete) (o.range || o.dispose).call(o);
    this.r.setRenderTarget(null);
    this.r.info.autoReset = true;
  }
}
export { mix };
