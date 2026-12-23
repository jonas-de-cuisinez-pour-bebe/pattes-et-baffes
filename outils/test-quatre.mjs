// Combats à trois et à quatre : départs, règles, ordi, dans les huit niveaux.
//   node outils/test-quatre.mjs [graines]
import { Sim, NOINPUT } from '../js/sim.js';
import { ROSTER, palOf, nomDe, cleDe } from '../js/roster.js';
import { createAI, aiInput } from '../js/ai.js';
import { STAGES } from '../js/stages.js';

let bad = 0;
const ok = (c, m) => {
  console.log(`${c ? 'OK  ' : 'RATÉ'} ${m}`);
  if (!c) bad++;
};
const quatre = (a = 0, pas = 1) => [0, 1, 2, 3].map((i) => ({ char: ROSTER[(a + i * pas) % 8].id }));
{
  const rate = [];
  for (const S of STAGES) for (let a = 0; a < 8; a++) {
    const s = new Sim(quatre(a), { stage: S.id, seed: 3 });
    for (let i = 0; i < 90; i++) s.step([NOINPUT, NOINPUT, NOINPUT, NOINPUT]);
    s.fighters.forEach((f, i) => {
      if (!f.alive || f.stocks < 3 || f.pct || !f.grounded) rate.push(`${S.id} J${i + 1} ${f.c.name} ${f.state} ${f.pct} %`);
    });
    const F = s.fighters;
    for (let i = 0; i < 4; i++) for (let j = 0; j < i; j++) if (Math.hypot(s.nx(F[i].x, F[j].x) - F[j].x, F[i].y - F[j].y) < 1.2) rate.push(`${S.id} J${i + 1} sur J${j + 1}`);
  }
  ok(!rate.length, `départs : chacun tient debout à sa place, sans mal ${rate.slice(0, 6).join(', ')}`);
}
{
  const s = new Sim(quatre(), { stage: 'arene', seed: 3 });
  const F = s.fighters;
  F.forEach((f, i) => f.reset(-3 + i * 0.1, 0, 1, true));
  s.step([{ ...NOINPUT, a: 1, pa: 1 }]);
  for (let i = 0; i < 25; i++) s.step([]);
  ok(F[1].pct > 0 && F[2].pct > 0 && F[3].pct > 0 && F[0].pct === 0, 'un coup touche tous ceux qui sont à portée');
  const t = new Sim(quatre(), { stage: 'arene', seed: 3 });
  t.fighters.forEach((f) => (f.stocks = 1));
  const fin = [];
  for (const i of [2, 0, 3]) {
    t.fighters[i].x = 30;
    t.step([]);
    fin.push(t.over);
  }
  ok(fin.join() === 'false,false,true' && t.winner === 1, 'le combat continue jusqu’au dernier debout');
  ok(t.fighters[2].outF < t.fighters[0].outF && t.fighters[0].outF < t.fighters[3].outF, 'l’ordre des sorties est gardé pour le classement');
  const c = new Set();
  for (const r of ROSTER) for (let a = 0; a < 4; a++) c.add(palOf(r, a).main + r.id).add(nomDe(r, a)).add(cleDe(r, a));
  ok(c.size === 96, 'le même animal pris quatre fois a quatre couleurs et quatre noms');
}
{
  const run = () => {
    const s = new Sim(quatre(2), { stage: 'mars', seed: 5, items: true });
    const ai = [3, 2, 1, 3].map((n) => createAI(n));
    for (let i = 0; i < 3000 && !s.over; i++) s.step(s.fighters.map((f, k) => aiInput(ai[k], f, s)));
    return s.fighters.map((f) => [f.x, f.y, f.pct]).join('|');
  };
  ok(run() === run(), 'même graine, même combat');
}
const G = Number(process.argv[2]) || 6;
for (const n of [3, 4]) for (const S of STAGES) {
  let fini = 0, t = 0, long = 0, ms = 0, pas = 0;
  const v = [0, 0, 0, 0];
  const cible = [0, 0, 0, 0];
  for (let g = 0; g < G; g++) {
    const s = new Sim(quatre(g, 1 + 2 * (g % 2)).slice(0, n), { stage: S.id, seed: g * 17 + 3, items: g % 2 === 0 });
    const ai = s.fighters.map(() => createAI(1 + (g % 3)));
    const t0 = performance.now();
    while (!s.over && s.frame < 21600) {
      s.step(s.fighters.map((f, i) => aiInput(ai[i], f, s)));
      for (const f of s.fighters) if (!Number.isFinite(f.x + f.y + f.pct)) throw new Error(`position folle ${S.id} ${g}`);
      for (const e of s.events) if (e.type === 'hit') cible[e.f]++;
    }
    ms += performance.now() - t0;
    pas += s.frame;
    if (s.over) { fini++; v[s.winner]++; }
    t += s.frame / 60;
    long = Math.max(long, s.frame / 60);
  }
  const tot = cible.reduce((a, b) => a + b, 0);
  ok(fini === G, `${n} ordis, ${S.id.padEnd(8)} ${fini}/${G} finis, ${(t / G).toFixed(0)} s (max ${long.toFixed(0)}), victoires ${v.slice(0, n).join('/')}, coups reçus ${cible.slice(0, n).map((c) => Math.round((100 * c) / tot)).join('/')} %, ${(ms / pas).toFixed(3)} ms par image`);
}
console.log(bad ? `\n${bad} raté(s)` : '\nTout est bon');
process.exit(bad ? 1 : 0);
