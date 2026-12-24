// La victoire : le dernier coup de poing, le silence, le trophée qui descend dans la lumière… et la plus grosse fête du monde.
import * as THREE from '../../vendor/three.module.min.js';
import { Film } from './film.js';
import { faitTrophee } from '../trophee3d.js';
import { ROSTER, BOSS } from '../roster.js';
import '../aventure.js'; // c'est lui qui remplit la liste des boss
import { Sol, ciel, confettis, foule, lettres, aligne, faisceau, FETE, NUIT, VITESSE, val, clamp, pas, mix, sorti, hasard } from './effets.js';

// Les grands coups de la musique (outils/cinematiques.py). La fête tourne à 140 battements par minute.
export const MES = 240 / 140;
export const T = { COUP: 4, NUIT: 5.6, BOUM: 10, FIN: 10 + 6 * MES };
const TEMPS = MES / 4;
const OR = { or: ['#ffd23a', '#fff1b0'], argent: ['#cfe2ff', '#ffffff'], bronze: ['#ff9a4a', '#ffdcb4'] };
const FORMES = ['boule', 'patte', 'anneau', 'saule', 'boule', 'etoile', 'saule', 'anneau'];

export class Fete extends Film {
  // heros : [{char, alt, def}] (un ou deux), chef : le dernier boss, metal : or, argent ou bronze
  constructor(view, heros, chef, metal, o = {}) {
    super(view, o);
    const S = this.scene;
    [this.ton, this.clair] = OR[metal].map((c) => new THREE.Color(c));
    this.V = { T: val(0), sens: val(1), mode: val(0), ca: val(new THREE.Color('#ff8a2a')), cb: val(new THREE.Color('#5a1408')) };
    this.N = { T: val(0), feu: val(0), noirc: val(0), feuC: val(new THREE.Color('#ffffff')) };
    this.vitesse = ciel(VITESSE, this.V);
    this.nuit = ciel(NUIT, this.N);
    S.add(this.vitesse, this.nuit);
    this.jette(this.vitesse.geometry, this.vitesse.material, this.nuit.geometry, this.nuit.material);

    // Lumières
    this.hemi = new THREE.HemisphereLight('#cfd8ff', '#3a2a4a', 0.6);
    this.cle = new THREE.SpotLight('#fff0d8', 0, 40, 0.5, 0.7, 1);
    this.cle.position.set(-3.5, 11, 8);
    this.cle.castShadow = true;
    this.cle.shadow.mapSize.set(1536, 1536);
    this.cle.shadow.bias = -0.0006;
    this.cle.shadow.normalBias = 0.03;
    this.dosA = new THREE.DirectionalLight('#ff4fa0', 0);
    this.dosB = new THREE.DirectionalLight('#3f8bff', 0);
    this.dosA.position.set(-7, 5, -7);
    this.dosB.position.set(7, 5, -7);
    S.add(this.hemi, this.cle, this.cle.target, this.dosA, this.dosB);

    this.sol = this.jette(new Sol({ base: '#171a26', loin: 40 }));
    this.sol.U.brume.value.set('#05060e');
    S.add(this.sol.o);

    this.H = heros.map((h, i) => this.acteur({ ...h, cote: heros.length > 1 ? (i ? 1 : -1) : 0, i }));
    this.chef = this.acteur({ ...chef });
    this.trophees = heros.map((h) => {
      const t = this.jette({ o: faitTrophee(h.def, metal), range() { this.o.userData.range(); } }).o;
      S.add(t);
      return t;
    });
    // Le pilier de lumière d'où il descend
    this.pilier = this.jette(faisceau(this.ton, 0.5, 2.3, 17));
    this.pilier.position.y = 16.5;
    this.pilier.rotation.x = Math.PI;
    S.add(this.pilier);
    this.creeStade(heros);
  }

  creeStade(heros) {
    const S = (this.stade = new THREE.Group());
    this.scene.add(S);
    // Les gradins : douze rangs tout autour
    const places = [];
    for (let k = 0; k < 12; k++) {
      const r = 12.5 + k * 1.05;
      const n = Math.floor((r * 6.283) / (this.calme ? 1.5 : 0.98));
      for (let i = 0; i < n; i++) {
        const a = ((i + (k % 2) * 0.5 + (hasard(i + k * 97) - 0.5) * 0.35) / n) * 6.283;
        places.push([Math.sin(a) * r, 0.9 + k * 0.78, Math.cos(a) * r, a + Math.PI]);
      }
    }
    this.foule = this.jette(foule(places));
    const g = this.jette(new THREE.LatheGeometry(Array.from({ length: 26 }, (_, i) => new THREE.Vector2(11.8 + Math.floor(i / 2 + 0.5) * 1.05, 0.9 + Math.floor(i / 2) * 0.78 - (i < 1 ? 0.9 : 0))), 90));
    const gr = new THREE.Mesh(g, this.jette(new THREE.MeshStandardMaterial({ color: '#171326', roughness: 0.8, side: THREE.DoubleSide })));
    // Deux rubans de lumière au bord des gradins
    this.rubans = [[11.75, 0.62, '#ff2f8a'], [24.6, 10.5, '#ffb52a']].map(([r, y, c]) => {
      const m = new THREE.Mesh(this.jette(new THREE.TorusGeometry(r, 0.07, 8, 120)), this.jette(new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(3.5), fog: false })));
      m.rotation.x = Math.PI / 2;
      m.position.y = y;
      return m;
    });
    S.add(this.foule, gr, ...this.rubans);
    this.sol.sans = [this.foule, this.nuee.o]; // trop nombreux pour le reflet

    // Les projecteurs qui balaient le ciel
    this.faisceaux = Array.from({ length: this.calme ? 6 : 12 }, (_, i, L) => {
      const f = this.jette(faisceau(FETE[[0, 4, 2, 6, 7, 3][i % 6]], 0.1, 1.5, 26));
      const a = (i / 12) * 6.283 + 0.26;
      f.position.set(Math.sin(a) * 11.4, 0.5, Math.cos(a) * 11.4);
      f.userData.a = a;
      S.add(f);
      return f;
    });

    // VICTOIRE !
    this.mot = this.jette(lettres('VICTOIRE\u00a0!'.replace('\u00a0', ''), { face: ['#fff6c8', '#ffd400', '#ff9a00', '#ff6a00'], cote: '#c4160e', haut: 2.1, prof: 0.6, ampoules: true }));
    this.titre = new THREE.Group();
    this.Lmot = aligne(this.mot.L, 0.1);
    this.titre.add(...this.mot.L);
    for (const l of this.mot.L) l.userData.x = l.position.x;
    S.add(this.titre);

    this.conf = confettis(this.calme ? 900 : 3600, [[-7, 0.3, 1.5, 7, 20, -3], [7, 0.3, 1.5, -7, 20, -3], [-6, 0.3, -6, 5, 22, 5], [6, 0.3, -6, -5, 22, 5]], T.BOUM);
    S.add(this.conf);
    this.jette(this.conf.geometry, this.conf.material);
    this.sol.sans.push(this.conf);

    // Des ballons
    const b = this.jette(new THREE.SphereGeometry(0.34, 18, 14));
    b.scale(1, 1.2, 1);
    this.ballons = this.jette(new THREE.InstancedMesh(b, this.jette(new THREE.MeshPhysicalMaterial({ roughness: 0.18, clearcoat: 1, metalness: 0 })), 54));
    this.ballons.frustumCulled = false;
    const c = new THREE.Color();
    for (let i = 0; i < 54; i++) this.ballons.setColorAt(i, c.set(FETE[i % FETE.length]));
    S.add(this.ballons);
    this.O = new THREE.Object3D();

    // Tout le monde danse : les autres animaux devant, les boss derrière
    const pris = new Set(heros.map((h) => h.char));
    const amis = ROSTER.filter((r) => !pris.has(r.id) && !r.traits).slice(0, 7);
    const chefs = BOSS.filter((b) => b.id !== this.chef.char);
    this.danseurs = [
      ...amis.map((d, i) => {
        const a = (i - (amis.length - 1) / 2) * 0.47;
        return this.acteur({ char: d.id, x: Math.sin(a) * 4.5, z: 0.6 - Math.cos(a) * 3.4, ry: -a * 0.5 });
      }),
      ...chefs.map((d, i) => this.acteur({ char: d.id, x: [-5.9, 5.9, 0][i], z: [-2.6, -2.6, -5.4][i], ry: [0.5, -0.5, 0][i] })),
    ];
    this.danseurs.forEach((d, i) => { d.pas = [1, 0, 3, 2, 0, 3, 1, 0, 1, 3][i % 10]; });
    this.scene.add(this.titre);
    S.add(this.titre);
  }

  joue(t, dt) {
    const P = this.pel.U;
    this.V.T.value = this.N.T.value = this.sol.U.T.value = t;
    P.bandes.value = 0.13 * pas(0, 0.3, t) * (1 - pas(T.FIN - 0.5, T.FIN + 0.3, t));
    P.noir.value = 1 - pas(0, 0.25, t);
    P.teinte.value.set('#ffffff');
    P.ombre.value.setRGB(0.012, 0.004, 0.02);
    P.satur.value = 1.12;
    P.contraste.value = 1.05;
    P.vignette.value = 0.42;
    P.grain.value = 0.04;
    P.halo.value = 0.75;
    P.aberr.value = 0.0012;
    P.expo.value = 1;
    P.rayon.value = P.zoom.value = P.flash.value = P.manga.value = P.onde.value.w = 0;
    P.centre.value.set(0.5, 0.5);
    this.soleil = null;
    const duel = t < T.NUIT;
    const fete = t >= T.BOUM;
    this.vitesse.visible = t < T.COUP + 0.3;
    this.nuit.visible = !this.vitesse.visible;
    this.sol.o.visible = !duel;
    this.stade.visible = fete;
    this.pilier.visible = !duel;
    this.danseurs.forEach((d) => { d.vu = fete; });
    this.trophees.forEach((o) => { o.visible = t > 6.3; });
    this.chef.vu = duel || fete;
    this.sol.U.led.value = 0;
    this.dosA.intensity = this.dosB.intensity = 0;
    if (duel) this.duel(t, dt, P);
    else if (!fete) this.lumiere(t, dt, P);
    else this.fete(t, dt, P);
  }

  // ---------------------------------------------------------------- 1. Le dernier coup
  duel(t, dt, P) {
    const B = this.chef;
    const [h, h2] = this.H;
    const V = this.V;
    const hb = B.def.h;
    this.hemi.intensity = 1.0;
    this.cle.intensity = 80;
    this.cle.target.position.set(0, 1, 0);
    this.dosA.intensity = 3;
    this.dosA.color.set('#ff7a2a');
    this.dosB.intensity = 1.6;
    for (const o of this.H) { o.flip = o.roll = 0; o.y = 0; o.z = 0; }
    if (h2) h2.vu = t < 1.3 || t > T.COUP + 0.3;
    h.vu = t < 1.3 || t >= 2.4;
    B.vu = t >= 1.3;
    B.flip = B.roll = 0;
    B.s = 1;
    if (t < 1.3) {
      // Il fonce
      V.mode.value = 0;
      V.sens.value = 1.6;
      V.ca.value.set('#ffa03a');
      V.cb.value.set('#7a1a08');
      for (const o of this.H) {
        o.pose.state = 'run';
        o.pose.runPhase += dt * 24;
        o.ry = Math.PI / 2;
        o.x = o.cote * 0.75;
        o.z = o.cote * -0.5;
      }
      const k = t / 1.3;
      const d = h2 ? 4.1 : 3;
      this.vue(1.5 + k * 0.4, 0.55, d - k * 0.5, -0.1 + k * 0.25, h.def.h * 0.56, 0, 38, 0.12 - k * 0.06);
      P.zoom.value = 0.03;
      P.centre.value.set(0.45, 0.5);
    } else if (t < 2.4) {
      // Le boss rugit
      if (this.passe(1.3)) this.son('rugit');
      V.mode.value = 1;
      V.ca.value.set('#b01230');
      V.cb.value.set('#180410');
      B.pose.state = 'roar';
      B.pose.t = (t - 1.3) * 60 + 6;
      B.x = B.y = B.z = 0;
      B.ry = -0.25;
      const k = (t - 1.3) / 1.1;
      this.sec = Math.max(this.sec, 0.5 * pas(0.1, 0.35, k));
      this.vue(-0.5, hb * 0.42, hb * (1.95 - k * 0.45), 0, hb * 0.66, 0, 44, -0.1 + k * 0.05);
      P.zoom.value = 0.05 * k;
    } else if (t < T.COUP + 0.3) {
      // Au ralenti : le poing arrive
      if (this.passe(2.4)) this.son('ralenti');
      V.mode.value = 0;
      V.sens.value = 0.22;
      V.ca.value.set('#ffb52a');
      V.cb.value.set('#5a1040');
      const k = clamp((t - 2.4) / (T.COUP - 2.4));
      const e = k * k * (3 - 2 * k);
      const s = h.def.s;
      B.pose.state = t < T.COUP ? 'cast' : 'hitstun';
      B.pose.sort = 'feu';
      B.pose.t = 20 + k * 12;
      B.x = 0;
      B.y = 0;
      B.ry = -Math.PI / 2 + 0.25;
      h.pose.state = 'arme';
      h.pose.k = pas(0.62, 1, k) * 0.96;
      h.ry = Math.PI / 2;
      h.x = mix(-3.1, -0.3 * B.def.s - 0.72 * s, e);
      h.y = hb * 0.72 - h.def.h * 0.62 + Math.sin(k * 2.6) * 0.35 - 0.2;
      h.flip = 0.25;
      const an = mix(-0.75, 0.12, e);
      const d = hb * mix(2.35, 1.75, e);
      this.vue(Math.sin(an) * d - 0.4, hb * mix(0.45, 0.72, e), Math.cos(an) * d, mix(-1.1, -0.3, e), hb * 0.68, 0, 42, 0.14 - e * 0.1);
      P.aberr.value = 0.0012 + 0.004 * k;
      P.satur.value = mix(1.1, 0.75, e);
      if (Math.random() < dt * 40) this.nuee.emet({ x: h.x + 0.4, y: h.y + h.def.h * 0.6, z: (Math.random() - 0.5) * 0.5, vx: -1.5, vy: (Math.random() - 0.5) * 0.8, vie: 0.7, taille: 0.09, fin: 0.01, coul: '#ffc24a', force: 7 });
      if (this.passe(T.COUP)) {
        this.son('coup');
        this.secoue(1.5);
        const px = -0.32 * B.def.s;
        this.nuee.gerbe(130, px, hb * 0.74, 0.1, { v: 13, vie: 0.8, taille: 0.13, fin: 0.01, frein: 2, coul: ['#ffd24a', '#ff8a2a', '#ffffff'], force: 9 });
        this.nuee.emet({ x: px, y: hb * 0.74, z: 0.3, vie: 0.3, taille: 1, fin: 5, coul: '#ffd890', force: 6, sorte: 1 });
      }
      if (t >= T.COUP) {
        const a = t - T.COUP;
        P.manga.value = this.calme ? 0 : a < 0.07 ? 2 : a < 0.16 ? 1 : 0;
        P.aberr.value = 0.012;
        P.zoom.value = 0.22;
        P.onde.value.set(0.52, 0.55, a * 1.6, this.calme ? 0 : 0.05);
        this.sec = Math.max(this.sec, 1);
      }
    } else {
      // Il s'envole… et devient une étoile
      const k = (t - T.COUP - 0.3) / (T.NUIT - T.COUP - 0.3);
      if (this.passe(T.COUP + 0.3)) this.son('envol');
      this.N.noirc.value = 0;
      for (const o of this.H) {
        o.x = o.cote * 1.1 - 0.75;
        o.y = 0;
        o.ry = Math.PI - 0.35;
        o.pose.state = o === h ? 'arme' : 'win';
        o.pose.k = 1;
      }
      const q = 1 - (1 - k) ** 2.2;
      B.pose.state = 'hitstun';
      B.x = 0.4 + q * 22;
      B.y = 1.2 + q * 26 - k * k * 4;
      B.z = -4 - q * 70;
      B.flip = -k * 24;
      B.vu = k < 0.72;
      this.vue(-0.2, 1.05, 4.4 + k * 0.4, 1.2 + k * 0.8, 1.9 + k * 1.5, -5, 50, 0.08);
      P.zoom.value = 0.1 * Math.exp(-k * 6);
      this.sec = Math.max(this.sec, 0.7 * (1 - k * 2));
      if (B.vu && Math.random() < 0.9) this.nuee.emet({ x: B.x, y: B.y + 1.5, z: B.z, vie: 0.8, taille: 0.8, fin: 2.4, sorte: 2, coul: '#8a8fb0' });
      if (!this.etoile && k >= 0.72) {
        this.etoile = true;
        P.flash.value = 0.12;
        this.son('etoile');
        this.nuee.emet({ x: B.x, y: B.y, z: B.z, vie: 0.7, taille: 15, fin: 1, sorte: 1, coul: '#fff2c0', force: 12 });
        this.nuee.emet({ x: B.x, y: B.y, z: B.z, vie: 0.4, taille: 5, fin: 9, coul: '#ffd86a', force: 3 });
      }
      this.cle.intensity = 55;
      this.hemi.intensity = 0.7;
    }
  }

  // ---------------------------------------------------------------- 2. Le silence, la lumière, le trophée
  lumiere(t, dt, P) {
    const ouvre = pas(6.1, 7.0, t);
    const saut = clamp((t - 9.0) / (T.BOUM - 9.0));
    this.hemi.intensity = 0.16 + 0.24 * ouvre;
    this.hemi.color.set('#aebcff');
    this.cle.color.copy(this.clair);
    this.cle.position.set(0.6, 12, 1.6);
    this.cle.target.position.set(0, 0, 0);
    this.cle.intensity = 62 * ouvre;
    this.dosA.intensity = this.dosB.intensity = 0.5 + 0.9 * ouvre;
    this.dosA.color.set('#5a6cff');
    this.dosB.color.copy(this.ton);
    this.pilier.material.uniforms.f.value = 0.55 * ouvre * (1 + 0.6 * saut);
    this.pilier.material.uniforms.c.value.copy(this.ton);
    this.pilier.material.uniforms.T.value = t;
    this.N.noirc.value = 0.82;
    const s = this.sol.U;
    s.amb.value.setScalar(0.35);
    s.spot.value.set(0, 0, 2.6, ouvre * 1.5);
    s.spotC.value.copy(this.ton);
    s.fissF.value = 0;
    P.satur.value = mix(0.7, 1.1, ouvre);
    P.vignette.value = 0.7;
    if (this.passe(6.1)) this.son('lumiere');

    for (const o of this.H) {
      const p = o.pose;
      o.x = o.cote * 0.85;
      o.z = o.y = 0;
      o.flip = 0;
      o.ry = 0.3 - o.cote * 0.35;
      p.k = pas(6.7, 7.5, t);
      p.state = 'souffle';
      if (t > 8.85) {
        p.state = t < 9.05 ? 'crouch' : 'saisit';
        o.y = t < 9.05 ? 0 : 1.5 * (1 - (1 - sorti((t - 9.05) / 0.75)) ** 1.5);
        o.ry = 0.1 - o.cote * 0.2;
      }
    }
    if (this.passe(9.05)) {
      this.son('saut');
      for (const o of this.H) this.nuee.gerbe(16, o.x, 0.15, o.z, { v: 2.4, haut: true, vie: 0.9, taille: 0.35, fin: 1, frein: 2, sorte: 2, coul: '#8a8098' });
    }
    // Le trophée descend en tournant
    for (const [i, T0] of this.trophees.entries()) {
      const h = this.H[i];
      const e = sorti((t - 6.3) / 3.1);
      T0.scale.setScalar(this.taTro());
      T0.position.set(h.x, mix(13, h.def.h + 2.0, e), 0.1);
      T0.rotation.y = (1 - e) * 12 + t * 0.7;
    }
    // Poussière d'or
    if (Math.random() < dt * 130 * ouvre) {
      const a = Math.random() * 6.28;
      const r = Math.random() * 1.9;
      this.nuee.emet({ x: Math.cos(a) * r, y: Math.random() * 6, z: Math.sin(a) * r, vy: -0.3 - Math.random() * 0.4, vx: (Math.random() - 0.5) * 0.3, vie: 2.4, taille: 0.05, fin: 0.02, sorte: Math.random() < 0.2 ? 1 : 0, coul: `#${this.ton.getHexString()}`, force: 5 });
    }
    // À la fin, la lumière se ramasse
    if (saut > 0.25 && Math.random() < dt * 240) {
      const a = Math.random() * 6.28;
      const y = this.H[0].def.h + 2.3;
      this.nuee.emet({ x: Math.cos(a) * 3.4, y: y + (Math.random() - 0.5) * 3, z: Math.sin(a) * 3.4, vx: -Math.cos(a) * 8, vz: -Math.sin(a) * 8, vie: 0.42, taille: 0.1, fin: 0.02, coul: '#fff0b0', force: 8 });
    }
    this.soleil = this.S0 ||= new THREE.Vector3();
    const T0 = this.trophees[0].position;
    this.soleil.set(0, t < 7.7 ? 13 : T0.y + 1.4, 0);
    P.rayon.value = 1.1 * ouvre;
    P.halo.value = 0.85 + 0.7 * saut;
    if (t < 7.75) {
      const k = (t - T.NUIT) / 2.15;
      this.vue(-1.4 + k * 0.7, 0.5 + k * 0.2, 8.4 - k * 1.6, 0, 1.9 + ouvre * 0.75, 0, 42, 0);
    } else if (t < 8.85) {
      const h = this.H[0];
      const k = (t - 7.75) / 1.1;
      const y = h.def.h * 0.82;
      this.vue(h.x + 1.25 - k * 0.45, y - 0.32, 2.15 - k * 0.25, h.x, y + 0.02 + k * 0.05, 0, 34, -0.06 + k * 0.05);
    } else {
      // Le temps s'arrête : la caméra tourne autour de lui
      const k = clamp((t - 8.85) / 1.15);
      const a = -0.9 + k * k * 0.4 + k * 1.75;
      const y = this.H[0].def.h + mix(0.35, 1.35, sorti(k));
      const d = (this.H.length > 1 ? 5.4 : 4.4) - k * 0.7;
      this.vue(Math.sin(a) * d, y - 1.1, Math.cos(a) * d, 0, y, 0, 44, -0.12 + k * 0.16);
      P.zoom.value = 0.05 * pas(0.7, 1, k);
      P.expo.value = 1 + 0.9 * pas(0.75, 1, k);
    }
  }

  taTro() { return this.H.length > 1 ? 0.62 : 0.74; }

  // ---------------------------------------------------------------- 3. LA FÊTE
  fete(t, dt, P) {
    const a = t - T.BOUM;
    const temps = a / TEMPS; // en battements
    const x = temps % 1;
    const coup = Math.exp(-x * 4);
    const s = this.sol.U;
    s.led.value = 0.75;
    s.temps.value = temps;
    s.amb.value.setScalar(0.8);
    s.spot.value.set(0, 0.4, 2.4, 0.5);
    s.spotC.value.set('#fff2d8');
    s.reflet.value = 1;
    this.N.noirc.value = 0;
    this.hemi.intensity = 0.62;
    this.hemi.color.set('#d8ccff');
    this.cle.color.set('#fff0d8');
    this.cle.position.set(-3.5, 11, 8);
    this.cle.target.position.set(0, 0.8, -0.8);
    this.cle.intensity = 95;
    this.dosA.intensity = 2.2 + coup * 1.4;
    this.dosB.intensity = 2.2 + coup * 1.4;
    this.dosA.color.setHSL((temps / 16) % 1, 0.9, 0.6);
    this.dosB.color.setHSL((temps / 16 + 0.45) % 1, 0.9, 0.6);
    this.pilier.material.uniforms.f.value = 0.16 + 0.8 * Math.exp(-a * 1.5);
    this.pilier.material.uniforms.T.value = t;
    const F = this.foule.material.uniforms;
    F.T.value = t;
    F.temps.value = temps;
    F.lum.value = pas(0, 0.5, a) * 0.5;
    P.halo.value = 0.6;
    this.conf.material.uniforms.T.value = t;

    // Les ballons montent
    for (let i = 0; i < 54; i++) {
      const [p, q, r] = [hasard(i), hasard(i + 0.3), hasard(i + 0.6)];
      const an = p * 6.28;
      const d = 5.5 + q * 5.5;
      const y = a * (0.9 + r * 0.8) - r * 7 - 1;
      const yy = y < 13 ? y : ((y - 13) % 15) - 2;
      this.O.position.set(Math.cos(an) * d + Math.sin(t + i) * 0.3, yy, -Math.abs(Math.sin(an)) * d + 1.5);
      this.O.rotation.z = Math.sin(t * 1.3 + i) * 0.15;
      this.O.updateMatrix();
      this.ballons.setMatrixAt(i, this.O.matrix);
    }
    this.ballons.instanceMatrix.needsUpdate = true;

    // Les projecteurs dansent
    for (const [i, f] of this.faisceaux.entries()) {
      const w = Math.sin((temps / 8) * 3.1416 + i * 0.9);
      const v = Math.cos((temps / 8) * 3.1416 * 0.7 + i * 1.7);
      f.rotation.set(0.35 * v - Math.cos(f.userData.a) * 0.42, 0, 0.45 * w + Math.sin(f.userData.a) * 0.42);
      f.material.uniforms.f.value = 0.42 + coup * 0.3;
      f.material.uniforms.T.value = t;
    }

    // Les lettres tombent une par demi-temps, puis sautent en vague
    const etroit = this.cam.aspect < 1.1;
    const e0 = etroit ? 0.62 : 1;
    this.titre.position.set(0, etroit ? 4.6 : 3.75, -6.6);
    this.titre.scale.setScalar(e0);
    for (const [i, l] of this.mot.L.entries()) {
      const q = temps - 2 - i * 0.5;
      const k = clamp(q / 0.55 + 1);
      l.visible = k > 0;
      l.position.y = (1 - k * k) * 11 + (q > 0 ? Math.abs(Math.sin(q * 5)) * 0.4 * Math.exp(-q * 1.4) : 0) + 0.22 * Math.max(0, Math.sin((temps - i * 0.25) * Math.PI)) * pas(6, 7, temps);
      l.rotation.set(0, Math.sin(temps * 0.785 + i * 0.4) * 0.12 + (1 - k) * 3, (1 - k) * 0.6);
      l.userData.mat.color.setScalar(0.85 + 0.55 * coup);
      l.userData.amp.b.value = temps;
      l.userData.amp.f.value = q > 0 ? 1 : 0;
      l.userData.amp.H.value = this.pel.H;
      if (this.passe(T.BOUM + (2 + i * 0.5) * TEMPS) && t < T.FIN) {
        this.son('lettre', { n: i });
        this.nuee.gerbe(22, l.position.x * e0, this.titre.position.y, -6.1, { v: 4, vie: 0.8, taille: 0.13, fin: 0.01, frein: 2, coul: ['#ffd400', '#ffffff'], force: 6 });
      }
    }

    // Tout le monde danse
    for (const [i, d] of this.danseurs.entries()) {
      d.pose.state = 'danse';
      d.pose.pas = d.pas + Math.floor(temps / 16);
      d.pose.temps = temps + (i % 2);
      d.y = a < 0.5 ? (1 - a / 0.5) ** 2 * 1.5 : 0;
    }
    const B = this.chef;
    B.s = 1;
    B.flip = 0;
    B.roll = 0;
    B.pose.state = 'clap'; // beau joueur : il applaudit
    B.ry = 0;
    B.x = 2.9;
    B.z = -5.2;
    B.y = 0;
    for (const o of this.H) {
      o.x = o.cote * 0.85;
      o.z = 0.9;
      o.flip = o.roll = 0;
      o.y = a < 0.55 ? 1.5 * (1 - (a / 0.55) ** 2) : 0;
      o.pose.state = a < 0.42 ? 'saisit' : 'brandit';
      o.ry = -o.cote * 0.15 + Math.sin(temps * 0.4) * 0.15;
    }
    if (this.passe(T.BOUM + 0.55)) this.nuee.gerbe(24, 0, 0.1, 0.9, { v: 4, haut: true, vie: 0.8, taille: 0.4, fin: 1.2, frein: 2, sorte: 2, coul: '#a08cc0' });

    // Le grand boum
    if (this.passe(T.BOUM)) {
      this.son('boum');
      this.secoue(1.2);
      this.nuee.gerbe(260, 0, 3, 0, { v: 15, vie: 1.6, taille: 0.14, fin: 0.01, frein: 1.4, g: 3, coul: [`#${this.ton.getHexString()}`, '#ffffff', '#ff8a2a'], force: 8 });
      for (let i = 0; i < 5; i++) this.artifice((i - 2) * 7.5, 11 + (i % 2) * 3, -21, FETE[i], ['patte', 'boule', 'anneau', 'boule', 'etoile'][i], 5.5, 0.05 + i * 0.09);
    }
    // Puis un tir à chaque temps, un gros au début de chaque mesure
    const n = Math.floor(temps);
    if (n !== this.n0 && a > 0.9) {
      this.n0 = n;
      const r = (k) => hasard(n * 3.7 + k);
      const gros = n % 4 === 0;
      if (!this.calme || gros) this.artifice((r(1) - 0.5) * 40, 12 + r(2) * 7, -21 - r(3) * 8, FETE[(r(4) * 6) | 0], gros ? FORMES[(n / 4) % 8] : r(5) < 0.5 ? 'boule' : 'anneau', gros ? 9.5 : 6, TEMPS * 2, true);
      if (gros && this.cam.position.z < 4) this.artifice((r(6) - 0.5) * 40, 12 + r(7) * 8, 22, FETE[(r(8) * 6) | 0], 'boule', 6, TEMPS * 2, true);
      if (n % 8 === 0) for (const c of [-1, 1]) for (let i = 0; i < 40; i++) this.nuee.emet({ x: c * 7.4, y: 0.4, z: 0, vx: -c * (0.4 + Math.random() * 1.6), vy: 9 + Math.random() * 4, vz: (Math.random() - 0.5) * 1.6, g: 9, vie: 1.9, taille: 0.11, fin: 0.02, sorte: 3, coul: '#ffd98a', force: 7, t: t + i * 0.018 });
    }
    let feu = 0;
    this.feux = (this.feux || []).filter((f) => t - f.t < 1.4);
    for (const f of this.feux) if (t >= f.t) {
      const q = Math.exp(-(t - f.t) * 3.4) * Math.min(1, (t - f.t) * 12);
      if (q > feu) { feu = q; this.N.feuC.value.set(f.c); }
      if (!f.son) { f.son = true; this.son('artifice', { gros: f.R > 5 }); }
    }
    this.N.feu.value = feu * 0.4;
    F.feu.value = feu;
    F.feuC.value.copy(this.N.feuC.value);

    // ---- Le montage : on coupe sur la musique
    const m = a / MES;
    P.rayon.value = 0.12;
    this.soleil = this.S0 ||= new THREE.Vector3();
    this.soleil.set(0, 5, -6.6);
    const hh = this.H[0].def.h;
    if (m < 1) {
      // On recule à toute allure : le stade apparaît
      const e = sorti(m * 1.15);
      this.vue(Math.sin(0.5 - e * 0.5) * mix(3.4, 12.5, e), mix(1.7, 1.5, e), Math.cos(0.5 - e * 0.5) * mix(3.4, 10.8, e), 0, mix(hh + 1.2, 3.4, e), mix(0, -3, e), mix(40, 58, e), 0);
      P.zoom.value = 0.12 * Math.exp(-a * 4);
      P.onde.value.set(0.5, 0.55, a * 1.3, a < 0.8 && !this.calme ? 0.05 * (1 - a / 0.8) : 0);
      P.flashC.value.copy(this.clair);
      P.flash.value = (this.calme ? 0.35 : 1) * Math.exp(-a * 5.5);
      P.aberr.value = 0.001 + 0.01 * Math.exp(-a * 5);
    } else if (m < 2) {
      // Le titre, d'en bas, les feux derrière
      const k = m - 1;
      this.vue(-3.6 + k * 2.4, 1.1, 2.6, -0.6 + k * 0.5, 5.4, -7, 60, 0.12 - k * 0.1);
    } else if (m < 3) {
      // Par-dessus la foule
      const k = m - 2;
      const q = 2.35 - k * 0.75;
      this.vue(Math.sin(q) * 21, 11.4 - k * 1.5, Math.cos(q) * 21, 0, 2.4, -1, 46, 0);
    } else if (m < 4) {
      // Au ras du sol, le long des danseurs
      const k = m - 3;
      this.vue(-4.4 + k * 5.4, 0.55, 0.6 + Math.sin(k * 3.1) * 0.5, -3.1 + k * 5.4, 1.05, -3.6, 52, -0.06);
    } else if (m < 5) {
      // À la verticale, en tournant
      const k = m - 4;
      const q = 0.6 + k * 0.9;
      this.vue(Math.sin(q) * 1.6, 10.2 - k * 2, Math.cos(q) * 1.6 + 0.5, 0, 0, -0.9, 50, 0.2);
    } else if (m < 6) {
      // Lui, le trophée, les feux
      const k = m - 5;
      const q = 0.75 - k * 0.5;
      const d = this.H.length > 1 ? 4.6 : 3.7;
      this.vue(Math.sin(q) * d, 0.75, 0.9 + Math.cos(q) * d, 0, hh + 0.75, 0.6, 46, -0.05);
    } else {
      // Le dernier plan, qui respire sans fin
      const k = t - T.FIN;
      const q = Math.sin(k * 0.16) * 0.42;
      const d = etroit ? 10.2 : 8.4;
      const e = pas(0, 1.2, k);
      this.vue(Math.sin(q) * d, mix(0.9, 1.25, e), 0.9 + Math.cos(q) * d, 0, etroit ? 3.2 : 3.35, -1.5, 50, 0);
    }
  }

  artifice(x, y, z, coul, forme, R, dans, fusee) {
    const t = this.T + dans;
    if (fusee) for (let i = 0; i < 16; i++) {
      const k = i / 16;
      this.nuee.emet({ x: x + (Math.random() - 0.5) * 0.1, y: mix(1, y, sorti(k)), z, vy: -0.8, vie: 0.55, taille: 0.26, fin: 0.04, coul: '#ffd08a', force: 4, t: this.T + dans * k });
    }
    this.nuee.artifice(x, y, z, coul, forme, R, t);
    (this.feux ||= []).push({ t, c: coul, R });
  }

  // Le trophée suit les mains, une fois le corps placé
  apres(t) {
    const pris = t > 9.62;
    if (!pris) return;
    this.scene.updateMatrixWorld(true);
    for (const [i, T0] of this.trophees.entries()) {
      const { R, def, ...h } = this.H[i];
      T0.scale.setScalar(this.taTro());
      if (this.H[i].pose.state === 'brandit') {
        const saute = R.body.position.y + R.cy;
        T0.position.set(h.x, h.y + def.h - 0.12 + saute * def.s, h.z + 0.12);
        T0.rotation.y = Math.sin(t * 1.3) * 0.35;
      } else {
        const v = R.grip.getWorldPosition(this.v0 ||= new THREE.Vector3());
        const k = pas(9.62, 9.8, t);
        T0.position.lerp(v.setY(v.y - 0.02), k);
      }
    }
  }
}
