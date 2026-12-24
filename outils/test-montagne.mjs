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
  press(s, {}, TOUR * 9, () => {
    const A = s.montagne.dahu;
    saut = Math.max(saut, Math.hypot(A.x - old.x, A.y - old.y, A.z - old.z));
    if (A.devant) vus.add(`${A.cx} ${A.y}`);
    old = { ...A };
  });
  ok(saut < 0.6, `le dahu tourne sans à-coup (${saut.toFixed(2)} au plus par image)`);
  ok([...vus].join() === '-7.5 0,-7.5 3.2,-7.5 6.3,-7.5 9.5,5.4 9.8,5.4 6.6,5.4 3.4,5.4 0', `il monte jusqu'au sommet, change de montagne et redescend : ${[...vus]}`);
}
{
  const s = mk();
  const f = s.fighters[0];
  f.reset(-7.5, 0, 1, true);
  let x = 0;
  const E = press(s, {}, TOUR, () => (x = Math.max(x, f.x)));
  ok(nb(E, 'corne') === 1 && f.pct === 8 && x > -6.5, `sur son passage : un coup de corne dans les fesses, ${f.pct} %, jusqu'à x = ${x.toFixed(1)}`);
  ok(nb(E, 'cloche') === 1, 'une cloche prévient à chaque tour');
  for (const [X, Y] of [[-7.5, 3.2], [-7.5, 6.3], [-7.5, 9.5], [5.4, 9.8], [5.4, 6.6], [5.4, 3.4], [5.4, 0]]) {
    const q = mk();
    let c = 0;
    // On le remet en place à chaque image tant que le dahu n'est pas là
    for (let i = 0; i < TOUR * 8 && !c; i++) {
      q.fighters[0].reset(X, Y, 1, true);
      c = nb(press(q, {}, 1), 'corne');
    }
    ok(c, `il passe aussi en ${X}, ${Y}`);
  }
  for (const [X, Y] of [[-13.2, 0], [12.6, 0]]) {
    const q = mk();
    q.fighters[0].reset(X, Y, 1, true);
    ok(nb(press(q, {}, TOUR * 5), 'corne') === 0, `à l'abri en ${X}, ${Y}`);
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
  // Les avalanches : l'une à droite, la suivante à gauche
  for (const [k, X, abri] of [[0, 11, 1.5], [1, -14, -2]]) {
    const s = mk();
    const attente = 1200 + 130 + k * 1560;
    s.fighters[0].reset(1.2, 25, 1, false);
    let vu = 0;
    let E = [];
    while (s.montagne.neige.mode !== 'coule' || s.montagne.neige.n !== k + 1) {
      s.fighters[0].reset(5.4 - 13 * k, 3.4 - 0.2 * k, 1, true);
      s.fighters[1].reset(abri, 0, 1, true);
      E.push(...press(s, {}, 1));
      if (++vu > attente + 60) break;
    }
    const f = s.fighters[0];
    f.reset(X, 0, 1, true);
    s.fighters[1].reset(abri, 0, 1, true);
    f.pct = 0;
    let loin = 0;
    const F = press(s, {}, 150, () => (loin = Math.max(loin, Math.abs(f.x))));
    ok(nb(E, 'rumble') === k + 1 && nb(F.filter((e) => e.f === 0), 'enneige') === 1 && f.pct === 7 && loin > 15.4, `avalanche ${k ? 'à gauche' : 'à droite'} : elle gronde, emporte jusqu'à ${loin.toFixed(1)}, ${f.pct} %`);
    ok(!nb(F.filter((e) => e.f === 1), 'enneige'), 'de l’autre côté, on est à l’abri');
  }
  // Emporté, on peut encore revenir
  const perdus = [];
  for (const c of ROSTER) {
    const s = mk(c.id);
    const f = s.fighters[0];
    while (s.montagne.neige.mode !== 'coule') { f.reset(12, 0, 1, true); press(s); }
    let k = 0;
    let ko = false;
    for (let i = 0; i < 300; i++) {
      const j = !f.grounded && f.vy < 0 && f.x > 13 && i % 14 < 7 ? 1 : 0;
      s.step([{ ...NOINPUT, l: f.x > 13 ? 1 : 0, j, pj: j && !k ? 1 : 0, u: f.y < -1 ? 1 : 0, a: f.y < -1 && i % 14 < 3 ? 1 : 0, pa: f.y < -1 && i % 14 === 0 ? 1 : 0 }, NOINPUT]);
      k = j;
      if (s.events.some((e) => e.type === 'ko' && e.f === 0)) ko = true;
    }
    if (ko || f.y < -0.1) perdus.push(c.name);
  }
  ok(!perdus.length, `emporté par la neige, chacun peut revenir ${perdus}`);
  // Tout le monde a le temps de s'enfuir
  const rate = [];
  for (const c of ROSTER) {
    const s = mk(c.id);
    while (s.montagne.neige.mode === 'calme') { s.fighters[0].reset(14, 0, -1, true); press(s); }
    const E = press(s, { l: 1 }, 330);
    if (E.some((e) => e.type === 'enneige' && e.f === 0)) rate.push(c.name);
  }
  ok(!rate.length, `du bord, chacun a le temps de fuir ${rate}`);
}
{
  const s = mk();
  const f = s.fighters[0];
  f.reset(-14, 0, 1, true);
  while (s.montagne.marmottes[1].mode !== 'dehors') { f.reset(4.2, 0, -1, true); press(s); }
  for (let i = 0; i < 15; i++) { f.reset(4.2, 0, -1, true); press(s); }
  const E = press(s, { l: 1 }, 40);
  ok(nb(E, 'slip') === 1 && s.montagne.marmottes[1].mode === 'trou', `marcher sur une marmotte : on trébuche (${f.pct} %), elle rentre`);
  const q = mk();
  const h = q.fighters[0];
  while (q.montagne.marmottes[1].mode !== 'dehors') { h.reset(3.3, 0, -1, true); press(q); }
  for (let i = 0; i < 15; i++) { h.reset(3.3, 0, -1, true); press(q); }
  const V = [];
  for (let i = 0; i < 30; i++) {
    q.step([{ ...NOINPUT, a: i < 3 ? 1 : 0, pa: i ? 0 : 1 }, NOINPUT]);
    V.push(...q.events.map((e) => ({ ...e })));
  }
  ok(nb(V, 'aie') === 1 && q.montagne.marmottes[1].mode === 'vole', 'une baffe envoie valser la marmotte');
}
{
  const N = +process.argv[2] || 24;
  let ko = 0, corne = 0, poison = 0, pouf = 0, neige = 0, croche = 0, fini = 0, im = 0, tombe = 0;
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
        if (e.type === 'enneige') neige++;
        if (e.type === 'slip') croche++;
      }
      for (const f of sim.fighters) if (![f.x, f.y, f.vx, f.vy, f.pct].every(Number.isFinite)) tombe++;
    }
    if (sim.over) fini++;
  }
  console.log(`     ${N} combats d'ordis : ${fini} finis, ${ko} K.-O., ${(im / N / 60).toFixed(0)} s de moyenne, ${corne} coups de corne, ${poison} poisons, ${pouf} nuages, ${neige} emportés par la neige, ${croche} croche-pieds, ${((performance.now() - t0) / im).toFixed(3)} ms par image`);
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
