// Combats en équipes : pas de mal entre alliés, fin de partie, ordis, écran de choix. node outils/test-equipes.mjs [graines]
import { Sim, NOINPUT } from '../js/sim.js';
import { ROSTER } from '../js/roster.js';
import { createAI, aiInput } from '../js/ai.js';
import { STAGES } from '../js/stages.js';
import * as P from '../js/places.js';

let bad = 0;
const ok = (c, m) => {
  console.log(`${c ? 'OK  ' : 'RATÉ'} ${m}`);
  if (!c) bad++;
};
const camp = (T, a = 0) => T.map((team, i) => ({ char: ROSTER[(a + i) % 8].id, team }));
{
  const s = new Sim(camp([0, 1, 0, 1]), { stage: 'arene', seed: 3 });
  const F = s.fighters;
  ok(F[0].x < 0 && F[2].x < 0 && F[1].x > 0 && F[3].x > 0, 'les rouges partent à gauche, les bleus à droite');
  F.forEach((f, i) => f.reset(-3 + i * 0.1, 0, 1, true));
  s.step([{ ...NOINPUT, a: 1, pa: 1 }]);
  for (let i = 0; i < 25; i++) s.step([]);
  ok(F[1].pct > 0 && F[3].pct > 0 && F[2].pct === 0, 'un coup touche les adversaires, pas l’allié');
  ok(!s.itemHit(F[2], { dmg: 9, ang: 45, bkb: 30, kbg: 50, by: 0, x: 0, y: 0 }) && !s.slip(F[2], 0) && F[2].pct === 0, 'ni ses objets');
}
{
  const s = new Sim(camp([0, 1, 0, 1]), { stage: 'arene', seed: 3 });
  s.fighters.forEach((f) => (f.stocks = 1));
  const fin = [];
  for (const i of [0, 1, 3]) {
    if (i === 3) ok(s.dernier(s.fighters[3]) && !s.dernier(s.fighters[2]) === false, 'le dernier de chaque équipe est reconnu');
    s.fighters[i].x = 30;
    s.step([]);
    fin.push(s.over);
  }
  ok(fin.join() === 'false,false,true' && s.fighters[s.winner].team === 0, 'fini quand une équipe entière est sortie');
}
{
  const S = { mode: [0, 0, 2, 3], eq: [0, 1, 0, 1], equipes: true };
  P.formeEquipes(S);
  ok(S.eq.join() === '0,0,1,1' && P.campsPrets(S), 'deux humains et deux ordis : les humains ensemble');
  S.mode = [0, 2, 2, 2];
  P.formeEquipes(S);
  ok(S.eq.join() === '0,1,0,1', 'un seul humain : deux contre deux');
  S.eq = [0, 0, 0, 0];
  ok(!P.campsPrets(S), 'une équipe vide est refusée');
  S.mode = [0, 2, -1, -1];
  ok(P.campsPrets(S) && !P.parEquipes(S), 'à deux, pas d’équipes');
}
const G = Number(process.argv[2]) || 4;
for (const T of [[0, 0, 1, 1], [0, 1, 1, 1]]) for (const S of STAGES) {
  let fini = 0, t = 0, ami = 0;
  const v = [0, 0];
  for (let g = 0; g < G; g++) {
    const s = new Sim(camp(T, g), { stage: S.id, seed: g * 13 + 5, items: g % 2 === 0 });
    const ai = s.fighters.map(() => createAI(2 + (g % 2)));
    while (!s.over && s.frame < 28800) {
      s.step(s.fighters.map((f, i) => aiInput(ai[i], f, s)));
      for (const e of s.events) if (e.type === 'hit' && s.allies(s.fighters[e.f], e.by)) ami++;
    }
    if (s.over) { fini++; if (s.winner >= 0) v[s.fighters[s.winner].team]++; }
    t += s.frame / 60;
  }
  ok(fini === G && !ami, `${T.join('')} ${S.id.padEnd(8)} ${fini}/${G} finis, ${(t / G).toFixed(0)} s, rouges ${v[0]} bleus ${v[1]}, ${ami} coup entre alliés`);
}
console.log(bad ? `\n${bad} raté(s)` : '\nTout est bon');
process.exit(bad ? 1 : 0);
