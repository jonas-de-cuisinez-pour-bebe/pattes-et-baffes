// Contrôles de la Forêt géante : ronces, échelles, champignons (le violet empoisonne), plafond, et l'ordi.
//   node outils/test-foret.mjs [graines]
import { Sim, NOINPUT } from '../js/sim.js';
import { ROSTER } from '../js/roster.js';
import { createAI, aiInput, buildGraph, nextHop } from '../js/ai.js';
import { stageById } from '../js/stages.js';

let bad = 0;
const ok = (c, m) => {
  console.log(`${c ? 'OK  ' : 'RATÉ'} ${m}`);
  if (!c) bad++;
};
const S = stageById('foret');
const mk = (a = 'lion') => new Sim([{ char: a }, { char: 'ours' }], { stage: 'foret', seed: 5 });
let held = {};
const press = (sim, keys, n = 1) => {
  for (let k = 0; k < n; k++) {
    const I = { ...NOINPUT, ...keys };
    for (const q of ['l', 'r', 'u', 'd', 'a', 'j', 't']) I['p' + q] = I[q] && !held[q] ? 1 : 0;
    held = keys;
    sim.step([I, NOINPUT]);
  }
  return sim.fighters[0];
};
const put = (f, x, y, si = -1) => {
  f.reset(x, y, 1, si >= 0);
  held = {};
};

{
  // Partout accessible, à pied, en sautant ou par les échelles
  const non = [];
  for (const c of ROSTER) {
    const adj = buildGraph(S, c);
    for (const a of S.surf) for (const b of S.surf) if (a !== b && nextHop(adj, a.i, b.i) < 0) non.push(`${c.name} ${a.y}>${b.y}`);
  }
  ok(!non.length, `chaque animal peut aller de partout à partout ${non.slice(0, 5).join(', ')}`);
}
for (const L of S.ladders) {
  const sim = mk();
  const f = sim.fighters[0];
  put(f, L.x + 0.4, 0, sim.surfaceAt(L.x, 0));
  press(sim, { u: 1, j: 1 }, 150);
  ok(f.grounded && f.y === L.y1, `échelle de ${L.y1} : Haut mène tout en haut`);
  press(sim, {}, 5);
  press(sim, { d: 1 }, 260);
  ok(f.grounded && f.y === 0, 'Bas maintenu redescend jusqu’au sol');
}
{
  // Ronces : dégâts, fesses, bond, et l'on peut toujours en sortir
  const coinces = [];
  let pct = 0;
  for (const c of ROSTER) for (const x of [-8.4, -6, -3.6]) for (const dir of ['l', 'r']) {
    const sim = mk(c.id);
    const f = sim.fighters[0];
    put(f, x, 2);
    press(sim, {}, 40);
    if (!(f.burnT > 0 && f.prick && f.pct >= 5)) coinces.push(c.name + ' pas piqué');
    // On vise la terre ferme de ce côté-là
    const goal = dir === 'l' ? -12 : 1;
    for (let k = 0; k < 500 && !(f.grounded && f.y < 0.1); k++) press(sim, Math.abs(goal - f.x) < 0.4 ? {} : { [f.x < goal ? 'r' : 'l']: 1 });
    pct = Math.max(pct, f.pct);
    if (!f.grounded || f.stocks < 3) coinces.push(`${c.name} ${x}${dir}`);
  }
  ok(!coinces.length, `les ronces piquent et font bondir, on en sort toujours (${pct} % au pire) ${coinces.slice(0, 4).join(', ')}`);
}
{
  // Champignons : le violet plus haut que le rouge, et lui seul empoisonne
  const H = S.mushrooms.map(() => []);
  const P = S.mushrooms.map(() => []);
  for (const c of ROSTER) S.mushrooms.forEach((q, i) => {
    const sim = mk(c.id);
    const f = sim.fighters[0];
    put(f, q.x, q.h + 1);
    let top = 0;
    let up = false;
    for (let k = 0; k < 300 && !(up && f.vy < 0); k++) {
      press(sim, {});
      if (sim.events.some((e) => e.type === 'spring')) up = true;
      if (up) top = Math.max(top, f.y - q.h);
    }
    f.x = q.x + 2.6; // on le pose à côté, sinon il rebondirait encore
    press(sim, {}, 260);
    H[i].push(top);
    P[i].push(f.pct);
  });
  const r = (a) => `${Math.min(...a).toFixed(1)} à ${Math.max(...a).toFixed(1)}`;
  ok(Math.min(...H[1]) > Math.max(...H[0]) + 4, `rebonds : rouge ${r(H[0])}, violet ${r(H[1])}`);
  ok(Math.max(...P[0]) === 0 && Math.min(...P[1]) >= 6 && Math.max(...P[1]) <= 12, `poison : rouge ${Math.max(...P[0])} %, violet ${r(P[1])} %`);
}
{
  // Plafond : violet, puis tous les sauts et l'uppercut
  let best = 0;
  let kos = 0;
  for (const c of ROSTER) for (let wait = 1; wait < 44; wait += 3) {
    const sim = mk(c.id);
    const f = sim.fighters[0];
    const q = S.mushrooms[1];
    put(f, q.x, q.h + 1.5);
    let up = false;
    let n = 0;
    for (let k = 0; k < 400; k++) {
      let I = {};
      if (up && f.vy < 0.6 && f.state === 'air' && ++n % ((wait % 5) + 2) === 0) I = f.jumpsLeft > 0 ? { j: 1 } : !f.boostUsed ? { u: 1, a: 1 } : {};
      press(sim, I);
      if (sim.events.some((e) => e.type === 'spring')) up = true;
      if (sim.events.some((e) => e.type === 'ko' && e.f === 0)) kos++;
      best = Math.max(best, f.y);
    }
  }
  ok(!kos, `aucun saut n’éjecte par le haut (record ${best.toFixed(1)}, plafond ${S.blast.T})`);
}
{
  const N = Number(process.argv[2] || 1);
  const c = { spring0: 0, spring1: 0, prick: 0, ladder: 0, ko: 0, seul: 0 };
  let n = 0;
  let t = 0;
  let lost = 0;
  const where = S.surf.map(() => 0);
  for (let g = 1; g <= N; g++) for (const items of [false, true]) for (const a of ROSTER) for (const b of ROSTER) {
    const sim = new Sim([{ char: a.id }, { char: b.id }], { stage: 'foret', seed: g * 31 + 7, items });
    const ai = [createAI(3), createAI(3)];
    const hit = [-9999, -9999];
    while (!sim.over && sim.frame < 21600) {
      sim.step(sim.fighters.map((f, i) => aiInput(ai[i], f, sim)));
      for (const e of sim.events) {
        if (e.type === 'spring') c['spring' + e.i]++;
        else if (e.type === 'prick' || e.type === 'ladder') c[e.type]++;
        else if (e.type === 'hit' && e.target !== undefined) hit[e.target] = sim.frame;
      }
      for (const f of sim.fighters) if (f.grounded) where[f.gnd]++;
    }
    n++;
    t += sim.frame / 60;
    if (!sim.over) lost++;
  }
  const p = (v) => (v / n).toFixed(1);
  console.log(`\n${n} combats d’ordis : ${(t / n).toFixed(0)} s en moyenne ; par combat ${p(c.spring0)} rebonds rouges, ${p(c.spring1)} violets, ${p(c.prick)} piqûres, ${p(c.ladder)} échelles`);
  const tot = where.reduce((x, y) => x + y, 0);
  console.log('où : ' + S.surf.map((s) => `${s.L}/${s.y} ${((100 * where[s.i]) / tot).toFixed(0)}%`).join(' | '));
  ok(lost <= n * 0.01, `combats non terminés : ${lost}`);
}
console.log(bad ? `\n${bad} raté(s)` : '\nTout est bon');
process.exit(bad ? 1 : 0);
