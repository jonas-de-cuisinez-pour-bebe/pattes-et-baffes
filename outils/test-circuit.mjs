// Contrôles du circuit : les Formule 1, la pompe, le pont troué, l'ordi.
//   node outils/test-circuit.mjs [graines]
import { Sim, NOINPUT } from '../js/sim.js';
import { ROSTER } from '../js/roster.js';
import { createAI, aiInput, buildGraph, nextHop } from '../js/ai.js';
import { STAGES } from '../js/stages.js';

let bad = 0;
const ok = (c, m) => { console.log(`${c ? 'OK  ' : 'RATÉ'} ${m}`); if (!c) bad++; };
const ref = JSON.stringify(STAGES);
const mk = (a = 'lion', seed = 5, o = {}) => new Sim([{ char: a }, { char: 'ours' }], { stage: 'circuit', seed, ...o });
const press = (sim, k = {}, n = 1, each) => {
  const E = [];
  for (let i = 0; i < n; i++) {
    sim.step([{ ...NOINPUT, ...k, pj: k.j && !i ? 1 : 0, pl: k.l && !i ? 1 : 0, pr: k.r && !i ? 1 : 0 }, NOINPUT]);
    E.push(...sim.events.map((e) => ({ ...e, i: sim.frame })));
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
    for (const a of T.surf) for (const b of T.surf) if (a !== b && nextHop(adj, a.i, b.i) < 0) non.push(`${c.name} ${a.i}>${b.i}`);
  }
  ok(!non.length, `chaque animal va de partout à partout ${non.join(', ')}`);
}
{
  // Par le trou, deux sauts suffisent ; sous le pont, on se cogne
  const rate = [], passe = [];
  for (const c of ROSTER) {
    const s = mk(c.id);
    const f = s.fighters[0];
    f.reset(-1.4, 0, -1, true);
    press(s, { j: 1 }, 20); press(s, {}, 2); press(s, { j: 1, l: 1 }, 45); press(s, {}, 20); if (f.state === 'ledge') press(s, { l: 1 }, 50);
    press(s, {}, 30);
    if (!(f.grounded && f.y > 4.7)) rate.push(`${c.name} ${f.state} ${f.x.toFixed(1)} ${f.y.toFixed(1)}`);
    const q = mk(c.id);
    const h = q.fighters[0];
    h.reset(-8, 0, 1, true);
    let top = 0;
    press(q, { j: 1 }, 20, () => { top = Math.max(top, h.y + h.h); }); press(q, {}, 2); press(q, { j: 1 }, 60, () => { top = Math.max(top, h.y + h.h); });
    if (h.y > 1 || top > 4.6) passe.push(`${c.name} ${h.y.toFixed(1)} ${top.toFixed(1)}`);
  }
  ok(!rate.length, `par le trou, chacun monte sur le pont ${rate.join(', ')}`);
  ok(!passe.length, `sous le pont, on se cogne sans le traverser ${passe.join(', ')}`);
}
{
  const s = mk();
  const E = press(s, {}, 3800, () => { for (const f of s.fighters) f.reset(0, 9 + f.idx, 1, false); });
  const P = E.filter((e) => e.type === 'f1passe');
  const ec = P.slice(1).map((e, i) => (e.i - P[i].i) / 60);
  ok(P.length === 6 && ec.every((v) => v === 10), `une Formule 1 toutes les ${ec[0]} s (${P.map((e) => e.qui.map((k) => 'RV'[k]).join('+')).join(' ')})`);
  ok(E.filter((e) => e.type === 'f1vient').every((e) => P.some((p) => p.i - e.i === 130)), 'annoncée deux secondes avant');
}
for (const [nom, y] of [['le pont', 4.8], ['la route', 0]]) {
  const s = mk();
  const f = s.fighters[0];
  while (!s.circuit.autos[y ? 0 : 1].on) { f.reset(-8, y, 1, true); s.circuit.pompe.t = 0; press(s); }
  f.pct = 0;
  let haut = 0;
  const E = press(s, {}, 130, () => { haut = Math.max(haut, f.y - y); });
  ok(E.filter((e) => e.type === 'f1choc' && e.f === 0).length === 1 && f.pct === 9 && haut > 1.4, `sur ${nom} : ${f.pct} %, envoyé ${haut.toFixed(1)} m en l'air, une seule fois`);
}
{
  const rate = [], marge = [];
  for (const c of ROSTER) for (const [k, y] of [[0, 4.8], [1, 0]]) {
    let bons = 0;
    for (let d = 4; d < 11; d += 0.4) {
      const s = mk(c.id);
      const f = s.fighters[0];
      const V = s.circuit.D.voies[k];
      const A = s.circuit.autos[k];
      s.fighters[1].stocks = 1;
      while (!A.on || (-8 - A.x) * V.dir > d) { f.reset(-8, y, 1, true); s.circuit.pompe.t = 0; press(s); }
      if (!press(s, { j: 1 }, 50).some((e) => e.type === 'f1choc' && e.f === 0)) bons++;
    }
    // bons x 0,4 m à 23 m/s : la marge pour appuyer, en images
    marge.push(`${c.name} ${y ? 'haut' : 'bas'} ${Math.round(((bons * 0.4) / 23) * 60)}`);
    if (bons < 5) rate.push(marge.at(-1));
  }
  ok(!rate.length, `chacun peut sauter par-dessus, en haut comme en bas ${rate}`);
  console.log(`     marge pour appuyer (images) : ${marge.join(', ')}`);
}
{
  const s = mk();
  const f = s.fighters[0];
  let bas = 0, vus = new Set();
  f.reset(3.4, 0, 1, true);
  const E = press(s, {}, 1100, () => {
    if (f.x < 2 || f.x > 9 || s.circuit.pompe.mode === 'calme') f.reset(3.4, 0, 1, true);
    s.fighters[1].reset(-9, 9, 1, false);
    for (const g of s.circuit.gouttes) { vus.add(Math.round(g.x)); if (g.x > 1.3 && g.x < 12.4 && g.y > 4.2) bas++; }
  });
  ok(nb(E, 'burn') >= 2 && f.pct > 0, `l'essence brûle (${nb(E, 'burn')} brûlures)`);
  ok(Math.min(...vus) < 1 && Math.max(...vus) > 10, `elle gicle de ${Math.min(...vus)} à ${Math.max(...vus)}`);
  ok(!bas, 'elle ne traverse pas le pont');
}
{
  const N = +process.argv[2] || 24;
  const T = {};
  let fini = 0, im = 0, nan = 0, haut = 0, bas = 0;
  const t0 = performance.now();
  for (let g = 0; g < N; g++) {
    const sim = new Sim(Array.from({ length: g % 3 ? 2 : 4 }, (_, i) => ({ char: ROSTER[(g + i * 3) % ROSTER.length].id })), { stage: 'circuit', seed: g * 31 + 7, items: g % 2 === 0, stocks: 3 });
    const ai = sim.fighters.map((_, i) => createAI(1 + ((g + i) % 3)));
    for (let i = 0; i < 60 * 240 && !sim.over; i++) {
      sim.step(sim.fighters.map((f, k) => aiInput(ai[k], f, sim)));
      im++;
      for (const e of sim.events) T[e.type] = (T[e.type] || 0) + 1;
      for (const f of sim.fighters) {
        if (![f.x, f.y, f.vx, f.vy, f.pct].every(Number.isFinite)) nan++;
        if (f.grounded) f.y > 4 ? haut++ : bas++;
      }
    }
    if (sim.over) fini++;
  }
  console.log(`     ${N} combats d'ordis : ${fini} finis, ${T.ko} K.-O., ${(im / N / 60).toFixed(0)} s de moyenne, ${T.f1choc} percutés, ${T.burn} brûlés, ${((100 * haut) / (haut + bas)).toFixed(0)} % du temps sur le pont, ${((performance.now() - t0) / im).toFixed(3)} ms par image`);
  ok(fini >= N * 0.9 && !nan && T.f1choc && T.burn, 'les combats d’ordis vont au bout');
}
{
  const joue = () => {
    const sim = new Sim([{ char: 'lion' }, { char: 'chat' }], { stage: 'circuit', seed: 77, items: true });
    const ai = [createAI(3), createAI(2)];
    for (let i = 0; i < 2500; i++) sim.step(sim.fighters.map((f, k) => aiInput(ai[k], f, sim)));
    return JSON.stringify(sim.fighters.map((f) => [f.x, f.y, f.pct, f.stocks]));
  };
  ok(joue() === joue(), 'même graine, même combat');
}
ok(JSON.stringify(STAGES) === ref, 'la définition du niveau ne bouge pas');
console.log(bad ? `${bad} raté(s)` : 'Tout est bon');
process.exit(bad ? 1 : 0);
