// L'aventure : étapes, boss, étoiles, difficulté. L'ordi de niveau 2 tient la place du joueur. node outils/test-aventure.mjs [combats par étape] [seul|duo]
import { Sim } from '../js/sim.js';
import { ROSTER, BOSS, rosterById } from '../js/roster.js';
import { STAGES } from '../js/stages.js';
import { createAI, aiInput } from '../js/ai.js';
import * as A from '../js/aventure.js';

let bad = 0;
const ok = (c, m) => {
  console.log(`${c ? 'OK  ' : 'RATÉ'} ${m}`);
  if (!c) bad++;
};
ok(A.ETAPES.length === 10 && A.ETAPES.every((e) => STAGES.some((s) => s.id === e.stage)), 'dix étapes, dans des mondes qui existent');
ok(!A.ETAPES.some((e) => e.stage === 'prince'), 'pas de planète ronde dans l’aventure');
ok(A.ETAPES.every((e) => e.contre.every(([c]) => A.connus().includes(c))), 'tous les adversaires existent');
ok(BOSS.length === 4 && BOSS.every((b) => rosterById(b.id) === b && b.h > 2.1), 'quatre boss, bien plus grands que les autres');
let E = A.nettoieEtoiles(['x', 9, -1]);
ok(E.join('') === '0300000000' && A.nettoieEtoiles(null).length === 10, 'une sauvegarde abîmée est nettoyée');
E = A.nettoieEtoiles([2, 1]);
ok(A.prochaine(E) === 2 && A.ouverte(E, 2) && A.ouverte(E, 0) && !A.ouverte(E, 3), 'on avance étape par étape, et on peut rejouer');
ok(A.viesDe(0) === 3 && A.viesDe(1) === 4 && A.viesDe(9) === 5, 'coup de pouce après une défaite');
const L = A.combattants(0, [{ char: 'lapin', alt: 0 }]);
ok(L[1].char === 'lapin' && L[1].alt !== 0, 'le même animal que le joueur se change');
for (const [a, b] of [['lapin', 'lapin'], ['cochon', 'cochon'], ['ours', 'renard']]) for (let k = 0; k < 10; k++) {
  const D = A.combattants(k, [{ char: a, alt: 0 }, { char: b, alt: +(a === b) }], 1);
  if (new Set(D.map((c) => `${c.char}/${c.alt}`)).size !== D.length || D.length > 4 || D.some((c, i) => c.team !== +(i > 1)) || D[1].stocks !== 4) ok(false, `à deux, étape ${k + 1} : tenues, équipes ou vies`);
}
ok(true, 'à deux : quatre combattants au plus, tous différents, les joueurs ensemble');
const G = Number(process.argv[2]) || 16;
for (const duo of [false, true]) {
if (process.argv[3] && (process.argv[3] === 'duo') !== duo) continue;
console.log(duo ? '--- À deux' : '--- Seul');
for (let k = 0; k < A.ETAPES.length; k++) {
  let g = 0, t = 0, fini = 0, pct = 0;
  for (let n = 0; n < G; n++) {
    const C = A.combattants(k, [{ char: ROSTER[n % 8].id, alt: 0 }, ...(duo ? [{ char: ROSTER[(n * 3 + 1) % 8].id, alt: 9 }] : [])]).map((c) => (c.alt === 9 ? { ...c, alt: 1 } : c));
    const s = new Sim(C, { stage: A.ETAPES[k].stage, seed: n * 19 + 3, items: true });
    const ai = C.map((c) => createAI(c.cpu || 2));
    while (!s.over && s.frame < 28800) s.step(s.fighters.map((f, i) => aiInput(ai[i], f, s)));
    if (s.over) fini++;
    if (s.fighters[s.winner]?.team === 0) { g++; pct += Math.max(...s.fighters.filter((f) => f.team === 0).map((f) => f.stocks)); }
    t += s.frame / 60;
  }
  ok(fini === G && g > 0, `étape ${String(k + 1).padStart(2)} ${A.ETAPES[k].stage.padEnd(8)} ${A.estBoss(A.ETAPES[k]) ? 'BOSS' : '    '} gagnée ${g}/${G}, ${(pct / (g || 1)).toFixed(1)} vies restantes, ${(t / G).toFixed(0)} s`);
}
}
console.log(bad ? `\n${bad} raté(s)` : '\nTout est bon');
process.exit(bad ? 1 : 0);
