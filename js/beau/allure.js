// La qualité se règle toute seule : si l'ordinateur ne tient pas 60 images par seconde, on allège d'un cran.
// Les crans ne touchent que l'image, jamais les règles du jeu.

import { FINESSE } from './pelage.js';

// q : finesse du dessin ; poils : quantité ; ombre : taille de la carte ; ech : lissage des bords
export const CRANS = [
  { q: 0.7, poils: 0.85, ombre: 2048, ech: 4 },
  { q: 0.62, poils: 0.68, ombre: 2048, ech: 4 },
  { q: 0.54, poils: 0.5, ombre: 1024, ech: 4 },
  { q: 0.44, poils: 0.32, ombre: 1024, ech: 2 },
  { q: 0.36, poils: 0.2, ombre: 512, ech: 2 },
];
const CLE = 'pattes-allure';
const LOT = 45; // images regardées avant de décider
const LONG = 300, RATE = 25, TROP = 12; // sur 5 s, plus de 4 % d'images ratées : ça se sent, même si la moyenne est bonne
const LENT = 19.5; // ms : au-delà, on rate des images à 60 par seconde

export class Allure {
  constructor(vue) {
    this.vue = vue;
    this.L = [];
    this.attente = 1.5;
    this.calme = 0;
    this.vues = 0; this.ratees = 0; this.accrocs = 0;
    this.remontees = 0;
    this.debut = 0;
    const force = new URLSearchParams(location.search).get('qualite');
    this.fige = force !== null;
    let n = +force || 0;
    if (!this.fige) try { n = +localStorage.getItem(CLE) || 0; } catch {}
    this.cran = 0;
    this.met(n);
  }

  met(n) {
    n = Math.min(CRANS.length - 1, Math.max(0, n | 0));
    this.cran = n;
    const c = CRANS[n], { rendu, key } = this.vue;
    FINESSE.poils = c.poils;
    rendu.q = c.q;
    if (rendu.image.samples !== c.ech) { rendu.image.dispose(); rendu.image.samples = c.ech; }
    if (key.shadow.mapSize.x !== c.ombre) {
      key.shadow.mapSize.set(c.ombre, c.ombre);
      key.shadow.map?.dispose();
      key.shadow.map = null;
    }
    this.vue.resize();
    this.L.length = 0;
    this.vues = this.ratees = 0;
    this.attente = 1.2;
    if (!this.fige) try { localStorage.setItem(CLE, n); } catch {}
  }

  // À chaque image ; actif : un combat est en cours, c'est là que ça compte
  image(ms, actif) {
    if (this.fige) return;
    if (!actif || document.hidden || ms > 95) { this.attente = Math.max(this.attente, 0.8); this.L.length = 0; return; }
    if (this.attente > 0) { this.attente -= ms / 1000; return; }
    this.L.push(ms);
    if (ms > RATE) this.ratees++;
    if (++this.vues >= LONG) {
      const trop = this.ratees >= TROP && this.ratees < LONG / 2;
      this.vues = this.ratees = 0;
      // Deux crans au plus par ce chemin : au-delà, ce n'est pas l'image qui ralentit
      if (trop) { this.calme = 0; if (this.accrocs < 2 && this.cran < CRANS.length - 1) { this.accrocs++; this.met(this.cran + 1); return; } }
    }
    if (this.L.length < LOT) return;
    const m = this.L.sort((a, b) => a - b)[LOT >> 1];
    this.L.length = 0;
    if (m > LENT) {
      this.calme = 0;
      this.debut ||= m;
      if (this.cran < CRANS.length - 1) this.met(this.cran + 1);
      // Tout en bas et toujours pile 30 : c'est le navigateur qui bride (économie d'énergie), pas la carte graphique
      else if (Math.abs(m - 33.3) < 1.2 && Math.abs(this.debut - 33.3) < 1.2) { this.met(1); this.fige = true; }
      return;
    }
    // Une minute sans accroc : on retente un cran plus beau, deux fois au plus
    this.calme += (m * LOT) / 1000;
    if (this.cran && this.calme > 60 && this.remontees < 2) { this.calme = 0; this.remontees++; this.met(this.cran - 1); }
  }
}
