// Ce qui fait réagir la foule : un gros coup, une éjection, une mort, et un combattant qui domine vraiment (elle scande son nom).
// Aucun rendu ni son ici : main.js joue ce que rend cette classe.
export const GROS_COUP = 95; // recul à partir duquel elle crie « oh ! »
export const DOMINE = 160; // une vie d'avance vaut 100, un point de dégâts d'écart vaut 1
const REPOS_OH = 240; // images entre deux « oh ! »
const REPOS_NOM = 60 * 20; // entre deux chants
const SOUFFLE = 75; // après une mort, elle acclame d'abord

// L'avance d'un combattant sur le meilleur des adversaires encore en jeu
export function avance(sim, f) {
  let m = Infinity;
  for (const o of sim.fighters) if (o.team !== f.team && o.stocks > 0) m = Math.min(m, (f.stocks - o.stocks) * 100 + Math.min(200, o.pct) - Math.min(200, f.pct));
  return m;
}

export class Foule {
  constructor() {
    this.oh = -REPOS_OH;
    this.nom = -REPOS_NOM + 60 * 5; // rien dans les premières secondes
    this.bruit = -SOUFFLE;
  }

  // Rend null, ou { type: 'oh' | 'ko' }
  evenement(e, frame) {
    if (e.type === 'ko') {
      this.bruit = frame;
      return { type: 'ko', fin: !!e.last };
    }
    const gros = e.type === 'final' || (e.type === 'hit' && e.kb >= GROS_COUP && e.by !== e.f);
    if (!gros || frame - this.oh < REPOS_OH) return null;
    this.oh = frame;
    return { type: 'oh' };
  }

  // À chaque image du combat : l'indice de celui dont elle scande le nom, ou −1
  scande(sim) {
    const n = sim.frame;
    if (n - this.nom < REPOS_NOM || n - this.bruit < SOUFFLE || n % 10) return -1;
    let k = -1;
    let m = DOMINE;
    sim.fighters.forEach((f, i) => {
      if (f.stocks <= 0 || f.c.pouvoir) return; // pas pour les boss
      const a = avance(sim, f);
      if (a !== Infinity && a >= m) { k = i; m = a + 1e-6; }
    });
    if (k >= 0) this.nom = n;
    return k;
  }
}
