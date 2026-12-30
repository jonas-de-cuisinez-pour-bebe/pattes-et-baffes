// Équilibre des trois styles de perso contre les 8 animaux, sur les trois niveaux (ordi difficile des deux côtés),
// et nettoyage des traits.   node outils/test-perso.mjs [graines]
import { Sim } from '../js/sim.js';
import { ROSTER, CUSTOM } from '../js/roster.js';
import { createAI, aiInput } from '../js/ai.js';
import { remplace, nettoie, CHOIX } from '../js/perso.js';
const N = +(process.argv[2] || 3);
const sale = nettoie({ nom: '<img src=x>éèà très très long', peau: 'red;}', coiffure: '__proto__', taille_nez: 9, yeux: 3, haut_c: '#ABCDEF' });
console.log(!/[<>]/.test(sale.nom) && sale.nom.length <= 12 && sale.coiffure === 'court' && sale.peau[0] === '#' && sale.taille_nez === 1 && sale.haut_c === '#abcdef' ? 'OK ' : 'ÉCHEC', 'traits invalides écartés', sale.nom);
console.log(nettoie(null).nom === 'Moi' ? 'OK ' : 'ÉCHEC', 'traits absents');
remplace(Object.keys(CHOIX.combat).map((combat) => ({ nom: combat, combat })));
for (const p of CUSTOM) for (const stage of ['arene', 'tour', 'volcan', 'foret', 'planete', 'prince', 'noel', 'mars', 'jungle', 'plage', 'montagne', 'circuit', 'piscine', 'nuit']) {
  let w = 0, n = 0, f = 0, fini = 0;
  for (const a of ROSTER) for (let s = 0; s < N * 2; s++) {
    const inv = s % 2, duo = inv ? [a.id, p.id] : [p.id, a.id];
    const sim = new Sim(duo.map((char) => ({ char })), { stocks: 3, seed: 977 * (s + 1) + n, stage }), A = [createAI(3), createAI(3)];
    while (!sim.over && sim.frame < 21600) sim.step(sim.fighters.map((x, i) => aiInput(A[i], x, sim)));
    n++; f += sim.frame; fini += +sim.over; if (sim.winner === inv) w++;
  }
  console.log(`${p.name.padEnd(10)} ${stage.padEnd(6)} gagne ${Math.round((100 * w) / n)} %  durée ${Math.round(f / n / 60)} s  finis ${fini}/${n}`);
}
