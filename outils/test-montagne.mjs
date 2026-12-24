// Contrôles de la montagne du dahu : ronde, coup de corne, nuages, plante, ordi.
//   node outils/test-montagne.mjs [graines]
import { Sim, NOINPUT } from '../js/sim.js';
import { ROSTER } from '../js/roster.js';
import { createAI, aiInput, buildGraph, nextHop } from '../js/ai.js';
import { STAGES } from '../js/stages.js';
import { TOUR } from '../js/montagne.js';

let bad = 0;
const ok = (c, m) => {
  console.log(`${c ? 'OK  ' : 'RATÉ'} ${m}`);
  if (!c) bad++;
};
const ref = JSON.stringify(STAGES);
const mk = (a = 'lion', seed = 5, o = {}) => new Sim([{ char: a }, { char: 'ours' }], { stage: 'montagne', seed, ...o });
const press = (sim, k = {}, n = 1, each) => {
  const E = [];
  for (let i = 0; i < n; i++) {
    sim.step([{ ...NOINPUT, ...k, pj: k.j && !i ? 1 : 0, pl: k.l && !i ? 1 : 0, pr: k.r && !i ? 1 : 0 }, NOINPUT]);
    E.push(...sim.events.map((e) => ({ ...e })));
    if (each) each(i);
  }
  return E;
};
const nb = (E, t) => E.filter((e) => e.type === t).length;
{
  const non = [];
  const T = mk().stage;
  for (const c of ROSTER) {
    const adj = buildGraph(T, c);
    for (const a of T.surf) for (const b of T.surf) if (a !== b && nextHop(adj, a.i, b.i) < 0) non.push(`${c.name} ${a.y}>${b.y}`);
  }
  ok(!non.length, `chaque animal va de partout à partout, sans les nuages ${non.join(', ')}`);
}
{
  const s = mk();
  s.fighters[0].reset(13.5, 0, 1, true);
  let saut = 0;
  const vus = new Set();
  let old = { ...s.montagne.dahu };
  press(s, {}, TOUR * 5, () => {
    const A = s.montagne.dahu;
    saut = Math.max(saut, Math.hypot(A.x - old.x, A.y - old.y, A.z - old.z));
    if (A.devant) vus.add(A.y);
    old = { ...A };
  });
  ok(saut < 0.35, `le dahu tourne sans à-coup (${saut.toFixed(2)} au plus par image)`);
  ok([0, 3.2, 6.3].every((y) => vus.has(y)) && vus.size === 3, `il passe devant sur ses trois sentiers : ${[...vus]}`);
}
{
  const s = mk();
  const f = s.fighters[0];
  f.reset(-7.5, 0, 1, true);
  let x = 0;
  const E = press(s, {}, TOUR, () => (x = Math.max(x, f.x)));
  ok(nb(E, 'corne') === 1 && f.pct === 8 && x > -6.5, `sur son passage : un coup de corne dans les fesses, ${f.pct} %, jusqu'à x = ${x.toFixed(1)}`);
  ok(nb(E, 'cloche') === 1, 'une cloche prévient à chaque tour');
  for (const [X, Y] of [[-7.5, 9.5], [-13.2, 0], [0.8, 0], [5.4, 3.4]]) {
    const q = mk();
    q.fighters[0].reset(X, Y, 1, true);
    ok(nb(press(q, {}, TOUR * 4), 'corne') === 0, `à l'abri en ${X}, ${Y}`);
  }
}
{
  const rate = [];
  for (const c of ROSTER) {
    let bon = false;
    for (let d = 0; d < 60 && !bon; d += 3) {
      const s = mk(c.id);
      s.fighters[0].reset(-7.5, 0, 1, true);
      const E = press(s, {}, 62 + d);
      E.push(...press(s, { j: 1 }, 45));
      bon = !nb(E, 'corne');
    }
    if (!bon) rate.push(c.name);
  }
  ok(!rate.length, `tous les animaux peuvent sauter par-dessus ${rate.join(', ')}`);
}
{
  const rate = [];
  for (const c of ROSTER) for (let i = 0; i < 12; i++) {
    const s = mk(c.id);
    const f = s.fighters[0];
    const n = s.montagne.clouds[i];
    f.reset(n.x0, n.y + 0.6, 1, false);
    let top = 0;
    const E = press(s, {}, 40, () => (top = Math.max(top, f.y)));
    if (!nb(E, 'spring') || !nb(E, 'pouf') || !n.off || f.pct || top < n.y + n.up * 0.6) rate.push(`${c.name} ${i} ${top.toFixed(1)}`);
    press(s, {}, 230);
    if (n.off || n.x !== n.x0) rate.push(`${i} ne revient pas`);
  }
  ok(!rate.length, `chaque nuage fait rebondir, disparaît, puis revient ${rate.slice(0, 5).join(', ')}`);
}
{
  const s = mk();
  const f = s.fighters[0];
  f.reset(-0.7, 0, 1, true);
  const E = press(s, {}, 120);
  ok(nb(E, 'poison') >= 1, 'rester sous la plante : elle mord');
  const q = mk();
  const h = q.fighters[0];
  h.reset(-0.7, 3.4, 1, false);
  press(q, {}, 1);
  const debut = h.poisonT;
  const avant = h.pct;
  h.reset(13.5, 0, 1, true);
  h.poison = q.montagne.D.plante.poison;
  h.poisonT = debut;
  h.pct = avant;
  let n = 0;
  press(q, {}, 700, () => { if (h.poisonT > 0) n++; });
  ok(debut >= 599 && n >= 598, `la toucher : empoisonné ${(n / 60).toFixed(1)} s, ${avant} puis ${h.pct} %`);
}
{
  const N = +process.argv[2] || 24;
  let ko = 0, corne = 0, poison = 0, pouf = 0, fini = 0, im = 0, tombe = 0;
  const t0 = performance.now();
  for (let g = 0; g < N; g++) {
    const quatre = g % 3 === 0;
    const sim = new Sim(Array.from({ length: quatre ? 4 : 2 }, (_, i) => ({ char: ROSTER[(g + i * 3) % ROSTER.length].id })), { stage: 'montagne', seed: g * 31 + 7, items: g % 2 === 0, stocks: 3 });
    const ai = sim.fighters.map((_, i) => createAI(1 + ((g + i) % 3)));
    for (let i = 0; i < 60 * 240 && !sim.over; i++) {
      sim.step(sim.fighters.map((f, k) => aiInput(ai[k], f, sim)));
      im++;
      for (const e of sim.events) {
        if (e.type === 'ko') ko++;
        if (e.type === 'corne') corne++;
        if (e.type === 'poison') poison++;
        if (e.type === 'pouf') pouf++;
      }
      for (const f of sim.fighters) if (![f.x, f.y, f.vx, f.vy, f.pct].every(Number.isFinite)) tombe++;
    }
    if (sim.over) fini++;
  }
  console.log(`     ${N} combats d'ordis : ${fini} finis, ${ko} K.-O., ${(im / N / 60).toFixed(0)} s de moyenne, ${corne} coups de corne, ${poison} poisons, ${pouf} nuages, ${((performance.now() - t0) / im).toFixed(3)} ms par image`);
  ok(fini >= N * 0.9 && !tombe && corne && poison && pouf, 'les combats d’ordis vont au bout');
}
{
  const joue = () => {
    const sim = new Sim([{ char: 'lion' }, { char: 'chat' }], { stage: 'montagne', seed: 77, items: true });
    const ai = [createAI(3), createAI(2)];
    for (let i = 0; i < 2500; i++) sim.step(sim.fighters.map((f, k) => aiInput(ai[k], f, sim)));
    return JSON.stringify(sim.fighters.map((f) => [f.x, f.y, f.pct, f.stocks]));
  };
  ok(joue() === joue(), 'même graine, même combat');
}
ok(JSON.stringify(STAGES) === ref, 'la définition du niveau ne bouge pas');
console.log(bad ? `${bad} raté(s)` : 'Tout est bon');
process.exit(bad ? 1 : 0);
