// Game over : il tombe du ciel dans l'orage, s'écrase, ses cinq vies s'éteignent une à une… et l'ombre de l'adversaire se lève.
import * as THREE from '../../vendor/three.module.min.js';
import { Film } from './film.js';
import { Sol, Foudre, ciel, pluie, lettres, aligne, faisceau, TEMPETE, val, clamp, pas, mix, sorti, hasard } from './effets.js';

// Les deux grands coups de la musique (outils/cinematiques.py)
export const T = { IMPACT: 5.5, TITRE: 12.3, FIN: 14.6 };
const VIES = [7.7, 8.25, 8.8, 9.35, 10.15]; // chaque vie s'éteint
const OMBRE = 10.7;

export class Chute extends Film {
  // heros : [{char, alt, def}] (un ou deux), ennemi : {char, alt, def}
  constructor(view, heros, ennemi, o = {}) {
    super(view, o);
    const S = this.scene;
    S.fog = new THREE.FogExp2('#070a12', 0.028);
    this.U = { T: val(0), trou: val(0.9), ecl: val(0), tour: val(1), ed: val(new THREE.Vector3(0.4, 0.4, -1)), sombre: val(new THREE.Color('#04060d')), clair: val(new THREE.Color('#2b3852')), lum: val(new THREE.Color('#ffe3b0')) };
    this.ciel = ciel(TEMPETE, this.U);
    S.add(this.ciel);
    this.jette(this.ciel.geometry, this.ciel.material);

    this.hemi = new THREE.HemisphereLight('#8fa8d8', '#10131c', 0.5);
    this.haut = new THREE.DirectionalLight('#ffe6bd', 3);
    this.haut.position.set(1, 10, 1);
    this.spot = new THREE.SpotLight('#cfe0ff', 0, 30, 0.34, 0.75, 1.2);
    this.spot.position.set(1.6, 11, 2.4);
    this.spot.castShadow = true;
    this.spot.shadow.mapSize.set(1024, 1024);
    this.spot.shadow.bias = -0.0006;
    this.spot.shadow.normalBias = 0.03;
    this.contre = new THREE.DirectionalLight('#9dbcff', 0.6); // l'éclair, de dos
    this.contre.position.set(2, 6, -10);
    this.braise = new THREE.PointLight('#ff4a14', 0, 9, 1.6);
    this.braise.position.set(0, 0.35, 0.3);
    S.add(this.hemi, this.haut, this.spot, this.spot.target, this.contre, this.braise);

    this.sol = this.jette(new Sol({ base: '#232a38', loin: 34 }));
    this.sol.U.pluie.value = 1;
    S.add(this.sol.o);
    this.eau = pluie(this.calme ? 900 : 2600);
    S.add(this.eau);
    this.jette(this.eau.geometry, this.eau.material);
    this.foudre = this.jette(new Foudre());
    S.add(this.foudre.o);
    this.cone = this.jette(faisceau('#a9c6ff', 0.25, 3.4, 12));
    this.cone.position.copy(this.spot.position);
    this.cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), this.spot.position.clone().negate().normalize());
    S.add(this.cone);

    // Des morceaux de l'arène tombent avec lui, puis jaillissent du sol
    const g = this.jette(new THREE.DodecahedronGeometry(1, 0));
    const m = this.jette(new THREE.MeshStandardMaterial({ color: '#3a4152', roughness: 0.9, flatShading: true }));
    this.N = 46;
    this.rocs = this.jette(new THREE.InstancedMesh(g, m, this.N));
    this.rocs.castShadow = true;
    this.rocs.frustumCulled = false;
    S.add(this.rocs);
    this.O = new THREE.Object3D();

    this.H = heros.map((h, i) => this.acteur({ ...h, etat: 'tombe', cote: heros.length > 1 ? (i ? 1 : -1) : 0 }));
    this.creeVies();
    this.creeEnnemi(ennemi);

    // Le titre : de la pierre fendue, plantée dans le sol
    const style = { face: ['#c9ced8', '#8a919f', '#4b505c'], cote: '#5d6370', haut: 2.15, prof: 0.7, use: true };
    this.mots = [lettres('GAME', style), lettres('OVER', style)];
    this.titre = this.mots.map((w) => {
      const G = new THREE.Group();
      G.userData.l = aligne(w.L, 0.02);
      G.add(...w.L);
      S.add(G);
      this.jette(w);
      return G;
    });
  }

  creeVies() {
    // Cinq cœurs de lumière en arc au-dessus de lui
    const s = new THREE.Shape();
    s.moveTo(0, -0.95);
    s.bezierCurveTo(-1.5, 0.1, -0.95, 1.1, 0, 0.42);
    s.bezierCurveTo(0.95, 1.1, 1.5, 0.1, 0, -0.95);
    const g = this.jette(new THREE.ExtrudeGeometry(s, { depth: 0.3, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.14, bevelSegments: 4, curveSegments: 14 }).translate(0, 0, -0.15));
    this.vies = VIES.map((_, i) => {
      const m = this.jette(new THREE.MeshStandardMaterial({ color: '#7a1210', emissive: '#ff1408', emissiveIntensity: 0, roughness: 0.3 }));
      const o = new THREE.Mesh(g, m);
      const a = (i - 2) * 0.36;
      o.userData.p = new THREE.Vector3(Math.sin(a) * 2.35, 0.55 + Math.cos(a) * 2.0, 0.25);
      o.scale.setScalar(0.001);
      this.scene.add(o);
      return o;
    });
  }

  creeEnnemi(e) {
    const meme = this.H.some((h) => this.view.model(h.char, h.alt || 0, h.def) === this.view.model(e.char, e.alt || 0, e.def));
    const a = (this.E = this.acteur({ ...e, alt: meme ? (e.alt || 0) + 1 : e.alt, etat: 'idle', vu: false }));
    // Une ombre : tout en noir, sauf les yeux
    const noir = this.jette(new THREE.MeshBasicMaterial({ color: '#010205', fog: false }));
    const garde = [];
    a.R.root.traverse((o) => {
      if (!o.isMesh) return;
      garde.push([o, o.material, o.castShadow]);
      o.material = noir;
      o.castShadow = false;
    });
    a.rend = () => garde.forEach(([o, m, c]) => { o.material = m; o.castShadow = c; });
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const k = c.getContext('2d');
    const d = k.createRadialGradient(64, 64, 0, 64, 64, 64);
    d.addColorStop(0, '#fff');
    d.addColorStop(0.18, 'rgba(255,90,60,1)');
    d.addColorStop(0.4, 'rgba(255,20,10,.35)');
    d.addColorStop(1, 'rgba(255,0,0,0)');
    k.fillStyle = d;
    k.fillRect(0, 0, 128, 128);
    const t = this.jette(new THREE.CanvasTexture(c));
    this.yeux = [1, -1].map(() => {
      const s = new THREE.Sprite(this.jette(new THREE.SpriteMaterial({ map: t, color: new THREE.Color(7, 1.5, 1), blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, transparent: true, fog: false })));
      s.visible = false;
      this.scene.add(s);
      return s;
    });
  }

  eclair(x, z, force = 1, son = true) {
    this.foudre.frappe(this.T, x, 34, 0, z, undefined, 0.11 * Math.abs(z) / 16);
    this.U.ed.value.set(x, 9, z).normalize();
    this.contre.position.set(x * 0.5 + 0.5, 6, -9);
    this.fe = force;
    if (son) this.son('foudre', { force });
  }

  joue(t, dt) {
    const { U, pel, sol } = this;
    const P = pel.U;
    const tombe = t < T.IMPACT;
    U.T.value = t;
    sol.U.T.value = t;
    this.cone.material.uniforms.T.value = t;

    // ---- La foudre
    if (this.passe(1.25)) this.eclair(-14, -16, 0.9);
    if (this.passe(3.7)) this.eclair(9, -14, 0.7);
    if (this.passe(OMBRE)) this.eclair(5, -26, 1.5);
    if (this.passe(T.TITRE)) this.eclair(-9, -24, 1.7, false);
    for (let k = 0; k < 40; k++) if (this.passe(T.TITRE + 8 + k * 9.5)) this.eclair((k % 2 ? -1 : 1) * (9 + 7 * hasard(k)), -26, 0.9);
    const ecl = this.foudre.force(t) * (this.fe || 0) * (this.calme ? 0.4 : 1);
    U.ecl.value = ecl;
    this.contre.intensity = (t > T.TITRE ? 1.7 : 0.6) + ecl * 9;

    // ---- Les réglages de l'image
    P.bandes.value = 0.13 * pas(0, 0.6, t) * (1 - 0.35 * pas(T.FIN - 0.6, T.FIN + 0.4, t));
    P.noir.value = 1 - pas(0, 0.7, t);
    P.satur.value = tombe ? 0.78 : mix(0.86, 0.95, pas(T.TITRE, T.TITRE + 1, t));
    P.contraste.value = 1.08;
    P.teinte.value.set(tombe ? '#e6ecff' : '#dfe8ff');
    P.ombre.value.setRGB(0.0, 0.012, 0.03);
    P.vignette.value = 0.62;
    P.grain.value = 0.07;
    P.halo.value = 0.85;
    P.rayon.value = 0;
    P.zoom.value = 0;
    P.aberr.value = 0.0016;
    P.flash.value = 0;
    P.manga.value = 0;
    P.expo.value = 1.05;
    this.soleil = null;

    sol.o.visible = !tombe;
    this.eau.visible = true;
    this.spot.visible = true;
    this.haut.intensity = tombe ? mix(3.4, 0.7, pas(0, T.IMPACT, t)) : 0;
    this.hemi.intensity = tombe ? 0.75 : 0.34 + ecl * 1.4;
    this.scene.fog.density = tombe ? 0.012 : 0.022;
    if (tombe) this.pendantLaChute(t, dt, P);
    else this.auSol(t, dt, P, ecl);
    if (this.passe(T.IMPACT)) this.impact();
  }

  pendantLaChute(t, dt, P) {
    const { U } = this;
    U.tour.value = 1;
    U.trou.value = mix(0.62, 0.05, pas(0, 4.2, t) ** 0.8);
    this.spot.intensity = 0;
    this.cone.visible = false;
    this.titre.forEach((g) => { g.visible = false; });
    for (const v of this.vies) v.visible = false;
    // La pluie remonte : il tombe plus vite qu'elle
    const u = this.eau.material.uniforms;
    u.dir.value.set(0.05, 1, 0.02);
    const vite = t < 2.1 ? 13 : t < 3.75 ? 5 : 26;
    u.ph.value += dt * vite;
    u.etire.value = t < 2.1 ? 1.3 : t < 3.75 ? 0.6 : 2.6;
    u.force.value = 0.34;
    for (const a of this.H) {
      a.pose.state = 'tombe';
      a.x = a.cote * 1.05;
      a.z = a.cote * -0.4;
      a.y = Math.sin(t * 0.9 + a.cote) * 0.12 - 0.6;
      a.flip = -1.25 + Math.sin(t * 0.7 + a.cote * 2) * 0.2 - t * 0.06;
      a.roll = Math.sin(t * 0.5 + a.cote) * 0.3 + a.cote * 0.3;
      a.ry = 0.5 + t * 0.16 + a.cote;
      a.vu = true;
    }
    // Rochers et nuages qui défilent
    for (let i = 0; i < this.N; i++) {
      const [h, k, l] = [hasard(i), hasard(i + 0.4), hasard(i + 0.8)];
      const an = h * 6.28;
      const r = 1.9 + k * 5;
      const y = ((l * 22 + t * (0.8 + h * 2.4) * (t > 3.75 ? 1.6 : 1)) % 22) - 9;
      this.O.position.set(Math.cos(an) * r, y, Math.sin(an) * r);
      this.O.rotation.set(t * (0.4 + h), t * k * 1.3, l * 6);
      this.O.scale.setScalar(0.07 + 0.3 * l ** 3);
      this.O.updateMatrix();
      this.rocs.setMatrixAt(i, this.O.matrix);
    }
    this.rocs.instanceMatrix.needsUpdate = true;
    this.fum = (this.fum || 0) + dt * 11;
    while (this.fum > 1) {
      this.fum--;
      const an = Math.random() * 6.28;
      const r = 3 + Math.random() * 4;
      this.nuee.emet({ x: Math.cos(an) * r, y: -13, z: Math.sin(an) * r, vy: 13 + Math.random() * 6, vie: 1.7, taille: 2.6 + Math.random() * 2, fin: 5, sorte: 2, coul: '#26314a', force: 1 });
    }
    // Des étincelles qui lui échappent, comme si sa force s'en allait
    if (Math.random() < dt * 34) for (const a of this.H) this.nuee.emet({ x: a.x + (Math.random() - 0.5) * 0.7, y: a.y + 0.7, z: a.z + (Math.random() - 0.5) * 0.7, vy: 2.5 + Math.random() * 2.4, vx: (Math.random() - 0.5) * 0.6, vie: 1.3, taille: 0.045, fin: 0.01, coul: '#ffcf7a', force: 5 });

    this.soleil = this.S0 ||= new THREE.Vector3();
    const c = this.cam;
    this.soleil.set(c.position.x, c.position.y + 200, c.position.z + 0.01);
    if (t < 2.1) {
      // De dessous : il tombe vers nous, la lumière s'éloigne derrière lui
      const k = t / 2.1;
      const a = 0.5 + k * 0.55;
      this.vue(Math.sin(a) * 1.5, -3.5 + k * 0.7, Math.cos(a) * 1.5, 0, 0.55, 0, 52, 0.25 - k * 0.3);
      P.rayon.value = 0.42;
    } else if (t < 3.75) {
      // Tout près, presque arrêté
      const k = (t - 2.1) / 1.65;
      const a = -0.75 + k * 0.5;
      const h = this.H[0];
      const d = h.cote ? 2.9 : 2.25;
      const y = 0.32 + h.def.h * 0.12;
      this.vue(Math.sin(a) * d, y + 0.75 - k * 0.2, Math.cos(a) * d, 0, y - 0.1, 0, 33, -0.3 + k * 0.18);
      P.rayon.value = 0.25;
    } else {
      // Au-dessus : il disparaît dans le noir
      const k = (t - 3.75) / 1.75;
      const e = k * k * k;
      this.vue(0.5 - k * 0.3, 2.9 + e * 26, 0.9, 0, 0, 0, 46 + k * 20, k * 1.1);
      P.zoom.value = 0.05 + 0.24 * k;
      P.noir.value = Math.max(P.noir.value, pas(0.88, 0.98, k));
      this.soleil = null;
    }
    if (this.passe(2.1) || this.passe(3.75)) this.son('vent');
  }

  impact() {
    const { nuee } = this;
    this.secoue(1.5);
    this.son('impact');
    this.nuee.d.array.fill(-1e4);
    nuee.a = 0;
    nuee.b = nuee.n - 1;
    for (let i = 0; i < 46; i++) {
      const a = (i / 46) * 6.283;
      const v = 6 + Math.random() * 4;
      nuee.emet({ x: Math.cos(a) * 0.6, y: 0.25, z: Math.sin(a) * 0.6, vx: Math.cos(a) * v, vy: 0.5 + Math.random(), vz: Math.sin(a) * v, vie: 2.6, taille: 1.1, fin: 3.6, frein: 2.4, sorte: 2, coul: '#3a4358' });
    }
    nuee.gerbe(150, 0, 0.2, 0, { v: 11, haut: true, vie: 2.4, taille: 0.085, fin: 0.01, g: 9, frein: 0.5, coul: ['#ff7a2a', '#ffb45a', '#ff3a10'], force: 9, elan: 1 });
    nuee.gerbe(170, 0, 0.1, 0, { v: 8, haut: true, vie: 1.2, taille: 0.06, fin: 0.04, g: 13, coul: '#a9c4ff', force: 1.4, elan: 2 });
  }

  auSol(t, dt, P, ecl) {
    const { U, sol } = this;
    const a = t - T.IMPACT;
    const u = this.eau.material.uniforms;
    U.tour.value = 0;
    U.trou.value = 0;
    u.dir.value.set(0.16, -1, 0.05);
    u.ph.value += dt * (a < 1.8 ? 2.2 + a * 3 : 11);
    u.etire.value = 0.75;
    u.force.value = 0.3 + ecl * 0.7;
    u.centre.value.set(this.cam.position.x * 0.5, 5, this.cam.position.z * 0.5);

    // Le sol se fend, rougeoie, refroidit, puis se rallume avec le titre
    const f2 = pas(T.TITRE, T.TITRE + 0.25, t);
    sol.U.fiss.value = 4.6 * sorti(a / 0.4) + 6 * f2;
    sol.U.fissF.value = 1.5 * Math.exp(-a * 0.5) + 0.14 + 1.5 * f2 * (0.35 + 0.65 * Math.exp(-(t - T.TITRE) * 0.7));
    sol.U.chaud.value = 1;
    this.braise.intensity = sol.U.fissF.value * 2.6;
    // Le projecteur hésite, puis tient bon ; il meurt au titre
    let lum = pas(0.9, 1.1, a);
    if (a > 0.9 && a < 1.7) lum *= Math.sin(a * 21) > -0.2 ? 1 : 0.35;
    const mort = pas(T.TITRE - 0.75, T.TITRE - 0.35, t);
    lum *= 1 - mort * 0.93;
    if (t > T.TITRE) lum = 0.75 * pas(T.TITRE + 0.2, T.TITRE + 2.2, t);
    this.spot.intensity = 170 * lum;
    this.cone.visible = lum > 0.02;
    this.cone.material.uniforms.f.value = 0.13 * lum;
    sol.U.amb.value.setScalar(0.12 + ecl * 0.9);
    sol.U.spot.value.set(0, 0, 2.7, lum * 1.15);

    // Les rochers jaillissent et retombent
    for (let i = 0; i < this.N; i++) {
      const [h, k, l] = [hasard(i), hasard(i + 0.4), hasard(i + 0.8)];
      const an = h * 6.28;
      const v = 1.6 + k * 4.6;
      const vy = 3.5 + l * 6.5;
      const s = 0.05 + 0.2 * k * l;
      const tv = (2 * vy) / 9.5;
      const q = Math.min(a, tv);
      this.O.position.set(Math.cos(an) * (0.7 + v * q), Math.max(s * 0.5, vy * q - 4.75 * q * q), Math.sin(an) * (0.7 + v * q));
      this.O.rotation.set(q * 5 * h + h * 6, q * 4 * l, l * 6);
      this.O.scale.setScalar(s);
      this.O.updateMatrix();
      this.rocs.setMatrixAt(i, this.O.matrix);
    }
    this.rocs.instanceMatrix.needsUpdate = a < 4;

    // Lui : couché, puis à genoux, la main vers sa dernière vie, puis plus rien
    const lève = pas(7.0, 7.7, t);
    const main = pas(9.3, 9.9, t) * (1 - pas(10.2, 10.6, t));
    const mou = pas(T.TITRE - 0.25, T.TITRE + 0.15, t);
    for (const h of this.H) {
      const p = h.pose;
      const s = h.def.s;
      h.x = h.cote * 0.95;
      h.z = 0;
      h.ry = 0.85 - h.cote * 0.75 - 0.6 * pas(9, 10, t);
      p.k = main * (h.cote > 0 ? 0.55 : 1);
      p.mou = mou;
      const ci = h.R.cy * s;
      if (lève < 1) {
        p.state = lève < 0.45 ? 'gisant' : 'genoux';
        const e = a < 0.45 ? Math.sin(clamp(a / 0.45) * Math.PI) * 0.35 : 0; // un rebond
        h.flip = -1.5 * (1 - lève);
        h.y = mix(-ci + 0.3 * s, 0, lève) + e;
      } else {
        p.state = 'genoux';
        h.flip = 0;
        h.y = 0;
      }
      h.roll = 0;
    }

    // Les vies
    for (const [i, o] of this.vies.entries()) {
      const n = pas(7.15 + i * 0.07, 7.5 + i * 0.07, t);
      const e = t - VIES[i];
      o.visible = n > 0 && e < 0.02;
      const q = o.userData.p;
      const haut = this.H[0].def.h * 0.5;
      o.position.set(q.x, q.y + haut - 0.5 + Math.sin(t * 2 + i) * 0.05, q.z);
      if (i === 4) {
        // La dernière descend vers lui
        const k = pas(9.35, 10.1, t);
        o.position.lerp(this.V1 ||= new THREE.Vector3(0.1, 0, 0.85), k);
        o.position.y = mix(q.y + haut - 0.5, this.H[0].def.h * 0.86, k);
      }
      const bat = 1 + 0.14 * Math.max(0, Math.sin(t * 7.2 - i * 0.6)) ** 6;
      o.scale.setScalar(0.17 * n * bat);
      o.rotation.y = Math.sin(t * 1.1 + i) * 0.5;
      const faible = e > -0.35 ? 0.35 + 0.65 * Math.abs(Math.sin(t * 9)) : 1;
      o.material.emissiveIntensity = 1.15 * faible;
      if (this.passe(VIES[i])) {
        this.nuee.gerbe(i === 4 ? 70 : 34, o.position.x, o.position.y, o.position.z, { v: i === 4 ? 2.6 : 1.9, vie: i === 4 ? 2 : 1.3, taille: 0.075, fin: 0.01, g: 1.6, frein: 1.4, coul: ['#ff3a20', '#ff8a5a'], force: 6 });
        this.nuee.emet({ x: o.position.x, y: o.position.y, z: o.position.z, vie: 0.35, taille: 0.6, fin: 1.7, coul: '#ff4a30', force: 3 });
        this.son('vie', { n: i });
      }
    }
    if (this.passe(7.2)) this.son('coeurs');

    // L'ombre géante
    const E = this.E;
    E.vu = t > OMBRE;
    const gr = 10.5 / E.def.h;
    E.s = gr * (1 + 0.06 * pas(OMBRE, T.TITRE, t));
    E.x = t < T.TITRE ? 2.6 : 0;
    E.z = -13;
    E.y = -2.2 + 1.0 * pas(OMBRE, T.TITRE, t);
    E.ry = -0.05;
    E.pose.state = t > T.TITRE - 0.9 && t < T.TITRE + 0.1 ? 'roar' : 'idle';
    E.pose.t = (t - (T.TITRE - 0.9)) * 60;
    if (this.passe(OMBRE + 0.55)) this.son('ombre');

    // Braises qui montent, tout le temps
    if (Math.random() < dt * (t > T.TITRE ? 38 : 13)) {
      const b = Math.random() * 6.28;
      const r = Math.random() * (t > T.TITRE ? 6 : 2.4);
      this.nuee.emet({ x: Math.cos(b) * r, y: 0.05, z: Math.sin(b) * r, vx: (Math.random() - 0.4) * 0.5, vy: 0.7 + Math.random() * 1.1, vie: 3.2, taille: 0.05, fin: 0.01, coul: '#ff6a24', force: 6 });
    }

    // ---- GAME OVER tombe du ciel
    const etroit = this.cam.aspect < 1.1;
    const [g, o] = this.titre;
    const L = g.userData.l + o.userData.l + 1.5;
    const place = (G, x, y, quand, z, ry) => {
      const k = clamp((t - (quand - 0.22)) / 0.22);
      G.visible = k > 0;
      const reb = t > quand ? Math.abs(Math.sin((t - quand) * 16)) * 0.12 * Math.exp(-(t - quand) * 7) : 0;
      G.position.set(x, y - 0.12 + (1 - k * k) * 13 + reb, z);
      G.rotation.set(-0.03, ry, 0);
    };
    if (etroit) {
      place(g, 0, 1.75, T.TITRE, -2.9, 0);
      place(o, 0, 0, T.TITRE, -2.6, 0);
    } else {
      place(g, -L / 2 + g.userData.l / 2, 0, T.TITRE, -2.7, 0.09);
      place(o, L / 2 - o.userData.l / 2, 0, T.TITRE, -2.7, -0.09);
    }
    const chaud = Math.exp(-Math.max(0, t - T.TITRE) * 1.1);
    for (const w of this.mots) for (const l of w.L) l.userData.mat.color.setRGB(0.62 + 2.4 * chaud + ecl * 0.8, 0.62 + 0.9 * chaud + ecl * 0.9, 0.7 + 0.5 * chaud + ecl * 1.2);
    if (this.passe(T.TITRE)) {
      this.secoue(1.35);
      this.son('titre');
      for (let i = 0; i < 60; i++) {
        const x = (Math.random() - 0.5) * L;
        this.nuee.emet({ x, y: 0.2, z: -2.4, vx: (Math.random() - 0.5) * 4, vy: 0.6 + Math.random() * 1.6, vz: 1 + Math.random() * 3.4, vie: 2.4, taille: 0.8, fin: 2.6, frein: 1.9, sorte: 2, coul: '#30384a' });
      }
      for (let i = 0; i < 6; i++) this.nuee.gerbe(34, (i / 5 - 0.5) * L, 0.15, -2.4, { v: 7.5, haut: true, vie: 1.8, taille: 0.08, fin: 0.01, g: 8, coul: ['#ff7a2a', '#ff3a10', '#ffc27a'], force: 8, elan: 1 });
    }

    // ---- Les plans
    if (a < 1.7) {
      // Au ras du sol, le choc
      const k = a / 1.7;
      this.vue(1.5 - k * 0.35, 0.42 + k * 0.25, 5.2 - k * 0.5, 0, 0.62, 0, 40, 0.05);
      P.onde.value.set(0.5, 0.42, a * 1.25, a < 1.1 && !this.calme ? 0.05 * (1 - a / 1.1) : 0);
      P.zoom.value = 0.12 * Math.exp(-a * 8);
      P.aberr.value = 0.0016 + 0.012 * Math.exp(-a * 5);
      if (!this.calme) {
        P.flash.value = a < 0.05 ? 1 : 0.85 * Math.exp(-(a - 0.05) * 9);
        P.flashC.value.set('#fff2e0');
      }
    } else if (t < 9.25) {
      // De haut, qui descend : les vies apparaissent et s'éteignent
      const k = pas(7.2, 9.25, t) * 0.75 + 0.25 * clamp((t - 7.2) / 2.05);
      const an = -0.55 + k * 0.5;
      const d = 6.7 - k * 0.9;
      this.vue(Math.sin(an) * d, 3.0 - k * 1.5, Math.cos(an) * d, 0, 1.35, 0, 38, 0);
      P.onde.value.w = 0;
    } else if (t < OMBRE) {
      // La dernière vie, tout contre son visage
      const k = (t - 9.25) / (OMBRE - 9.25);
      const h = this.H[0];
      const y = h.def.h * 0.72;
      const d = h.cote ? 1.65 : 1;
      this.vue((h.cote ? 0 : h.x) + 1.5 - k * 0.3, y + 0.12, (2.75 - k * 0.45) * d, h.cote ? 0 : 0.08, y + 0.05, 0.25, 30, -0.03);
      P.vignette.value = 0.75;
    } else if (t < T.TITRE) {
      // Derrière lui : il est tout petit, l'ombre remplit le ciel
      const k = (t - OMBRE) / (T.TITRE - OMBRE);
      this.vue(0.9 - k * 0.2, 0.5, 4.6 + k * 0.6, 1.5, 3.3, -5, 54, 0.05 - k * 0.07);
      for (const h of this.H) h.ry = Math.PI + 0.2;
      U.clair.value.set('#465a86');
    } else {
      const k = t - T.TITRE;
      const e = sorti(k / 6);
      const d = (etroit ? 8.6 : 10.2) - e * 0.8 + Math.sin(k * 0.13) * 0.25;
      this.vue(Math.sin(k * 0.17) * 0.8, etroit ? 1.5 : 0.95, d, 0, etroit ? 1.35 : 1.25, -1, 40, 0);
      for (const h of this.H) {
        h.z = 2.6;
        h.ry = h.cote > 0 ? -0.85 : 0.85;
      }
      sol.U.spot.value.set(0, 2.6, 2.3, lum * 1.4);
      U.clair.value.set('#33435f');
      P.onde.value.set(0.5, 0.45, k * 1.3, k < 0.9 && !this.calme ? 0.04 * (1 - k / 0.9) : 0);
      P.zoom.value = 0.1 * Math.exp(-k * 7);
      P.aberr.value = 0.0016 + 0.01 * Math.exp(-k * 5);
      P.flashC.value.set('#ffd9c0');
      P.flash.value = this.calme ? 0 : 0.75 * Math.exp(-k * 10);
    }
    this.spot.target.position.set(0, 0.4, t > T.TITRE ? 2.6 : 0);
    // Un voile noir quand le projecteur meurt
    P.expo.value = 1.05 * (1 - 0.35 * mort * (t < T.TITRE ? 1 : 0));
  }

  apres(t) {
    // Les yeux de l'ombre suivent ses paupières
    const on = this.E.vu ? pas(OMBRE + 0.5, OMBRE + 0.7, t) * (t < T.TITRE ? 1 : 0.55) : 0;
    this.E.R.root.updateMatrixWorld(true);
    const L = this.E.R.lids?.length ? this.E.R.lids : this.E.R.eyes;
    for (const [i, s] of this.yeux.entries()) {
      s.visible = on > 0 && !!L[i];
      if (!s.visible) continue;
      L[i].getWorldPosition(s.position);
      s.position.z += 0.4;
      s.scale.set(1.15 * on, 0.8 * on, 1);
    }
  }
}
