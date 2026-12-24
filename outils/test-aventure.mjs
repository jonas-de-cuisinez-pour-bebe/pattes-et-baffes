// L'aventure : étapes, boss, étoiles, difficulté. L'ordi de niveau 2 tient la place du joueur. node outils/test-aventure.mjs [combats par étape] [seul|duo]
import { Sim } from '../js/sim.js';
import { ROSTER, BOSS, rosterById } from '../js/roster.js';
import { STAGES } from '../js/stages.js';
import { createAI, aiInput } from '../js/ai.js';
import * as A from '../js/aventure.js';
import * as P from '../js/partie.js';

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
// ---- La partie : cinq vies, deux continues, trophée
const p = P.nouvelle(1);
p.vies = [2];
ok(P.repart(p).vies[0] === 2 && p.continues === 0, 'les vies suivent d’une étape à l’autre');
p.vies = [0];
P.repart(p);
ok(p.vies[0] === 5 && p.continues === 1 && !P.perdue({ ...p, vies: [0] }), 'premier continue : cinq vies');
p.vies = [0];
P.repart(p);
ok(p.continues === 2 && P.perdue({ ...p, vies: [0] }), 'deuxième continue, puis game over');
const d = P.nouvelle(2);
d.vies = [0, 3];
ok(!P.aTerre(d) && P.repart(d).vies.join() === '1,3' && d.continues === 0, 'à deux : celui qui est tombé revient avec une vie');
ok(P.etoilesDe([0]) === 3 && P.etoilesDe([1]) === 2 && P.etoilesDe([4]) === 1 && P.etoilesDe([4, 0]) === 3, 'étoiles selon les vies perdues');
const T = {};
const perso = { id: 'perso0v7', traits: { nom: 'Léa' } };
ok(['or', 'argent', 'bronze'].every((m, i) => P.gagne(T, rosterById('ours'), i, 1) === m) && T.ours.or === 1 && P.meilleur(T.ours) === 'or', 'or, argent ou bronze selon les continues');
P.gagne(T, perso, 2, 1);
const relu = P.nettoieTrophees(JSON.parse(JSON.stringify({ ...T, dragon: { or: 1, argent: 0, bronze: 0 }, chat: { or: -1 } })));
ok(Object.keys(relu).join() === 'ours,perso:léa' && relu['perso:léa'].traits.nom === 'Léa' && P.meilleur(relu['perso:léa']) === 'bronze', 'les trophées se relisent, et ce qui est faux est écarté');
const pp = P.nettoieParties({ a: { etape: 3, vies: [2], continues: 1, t: 5 }, b: { etape: 30, vies: [2], continues: 0 }, c: { finie: true, t: 9 }, d: null });
ok(Object.keys(pp).join() === 'a,c', 'une partie abîmée est écartée');
const vide = () => ({ etoiles: A.nettoieEtoiles(), parties: {}, trophees: {} });
const f = P.fusionne({ ...vide(), parties: { x: { etape: 1, vies: [5], continues: 0, t: 1 } }, trophees: { ours: { or: 1, argent: 0, bronze: 0, t: 1 } } }, { ...vide(), etoiles: A.nettoieEtoiles([3]), parties: { x: { finie: true, t: 2 } }, trophees: { ours: { or: 0, argent: 2, bronze: 0, t: 2 } } });
ok(f.etoiles[0] === 3 && f.parties.x.finie && f.trophees.ours.or === 1 && f.trophees.ours.argent === 2, 'deux sauvegardes se réunissent sans rien perdre');
const L = A.combattants(0, [{ char: 'lapin', alt: 0 }]);
ok(L[1].char === 'lapin' && L[1].alt !== 0, 'le même animal que le joueur se change');
for (const [a, b] of [['lapin', 'lapin'], ['cochon', 'cochon'], ['ours', 'renard']]) for (let k = 0; k < 10; k++) {
  const D = A.combattants(k, [{ char: a, alt: 0 }, { char: b, alt: +(a === b) }]);
  if (new Set(D.map((c) => `${c.char}/${c.alt}`)).size !== D.length || D.length > 4 || D.some((c, i) => c.team !== +(i > 1)) || D[1].stocks !== 5) ok(false, `à deux, étape ${k + 1} : tenues, équipes ou vies`);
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
// Des aventures entières, avec les vies qui suivent : combien vont au bout, et avec quel trophée
if (!process.argv[3] || process.argv[3] === 'seul') {
  const N = Number(process.argv[2]) || 16;
  const res = { or: 0, argent: 0, bronze: 0, perdu: 0 };
  const chute = {};
  for (let n = 0; n < N; n++) {
    const p = P.nouvelle(1);
    let perdu = false;
    while (p.etape < 10 && !perdu) {
      P.repart(p);
      const C = A.combattants(p.etape, [{ char: ROSTER[n % 8].id, alt: 0, stocks: p.vies[0] }]);
      const s = new Sim(C, { stage: A.ETAPES[p.etape].stage, seed: n * 31 + p.etape * 7 + p.continues, items: true });
      const ai = C.map((c) => createAI(c.cpu || 3));
      while (!s.over && s.frame < 28800) s.step(s.fighters.map((g, i) => aiInput(ai[i], g, s)));
      p.vies = [Math.max(0, s.fighters[0].stocks)];
      if (s.winner === 0) p.etape++;
      else {
        p.vies = [0];
        chute[p.etape + 1] = (chute[p.etape + 1] || 0) + 1;
        perdu = P.perdue(p);
      }
    }
    res[perdu ? 'perdu' : P.METAUX[p.continues]]++;
  }
  console.log('--- Aventures entières, un ordi difficile à la place du joueur :', JSON.stringify(res), 'à terre par étape :', JSON.stringify(chute));
}
console.log(bad ? `\n${bad} raté(s)` : '\nTout est bon');
process.exit(bad ? 1 : 0);
