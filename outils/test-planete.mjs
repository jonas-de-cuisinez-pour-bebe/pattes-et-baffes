// Contrôles de la Planète de Noé : bouts qui tombent, boules marron, extraterrestre, points rouges, étoile filante, ordi.
//   node outils/test-planete.mjs [graines]
import { Sim, NOINPUT } from '../js/sim.js';
import { ROSTER } from '../js/roster.js';
import { createAI, aiInput, buildGraph, nextHop } from '../js/ai.js';
import { STAGES } from '../js/stages.js';
import { STUCK, TURN } from '../js/space.js';

let bad = 0;
const ok = (c, m) => {
  console.log(`${c ? 'OK  ' : 'RATÉ'} ${m}`);
  if (!c) bad++;
};
const ref = JSON.stringify(STAGES);
const mk = (a = 'lion', seed = 5) => new Sim([{ char: a }, { char: 'ours' }], { stage: 'planete', seed });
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
// Un combat calme : ni boule, ni étoile, ni extraterrestre, sauf celui qu'on teste
const calm = (a) => {
  const sim = mk(a);
  sim.space.ballT = 1e9;
  sim.space.starT = 1e9;
  sim.space.alien.mode = 'hide';
  sim.space.alien.t = 1e9;
  sim.space.stepAlien = () => {};
  held = {};
  return sim;
};

{
  const non = [];
  for (const c of ROSTER) {
    const T = mk(c.id).stage;
    const adj = buildGraph(T, c);
    for (const a of T.surf) for (const b of T.surf) if (a !== b && !a.off && !b.off && nextHop(adj, a.i, b.i) < 0) non.push(`${c.name} ${a.y}>${b.y}`);
  }
  ok(!non.length, `chaque animal peut aller de partout à partout ${non.slice(0, 5).join(', ')}`);
}
{
  // Un bout fissuré tombe avec celui qui est dessus, puis repousse
  const sim = calm();
  const Z = sim.space;
  const s = Z.chunks[0];
  const f = sim.fighters[0];
  f.reset((s.L + s.R) / 2, s.y, 1, true);
  s.mode = 'crack';
  press(sim, {}, 50);
  ok(f.grounded && f.y === s.home.y, 'fissuré : on a près d’une seconde pour partir');
  press(sim, {}, 45);
  ok(f.grounded && f.gnd === s.i && f.y < s.home.y - 1 && Math.abs(f.y - s.y) < 1e-9, `il tombe avec celui qui est dessus (${f.y.toFixed(1)})`);
  const vies = f.stocks;
  let n = 0;
  while (f.stocks === vies && n++ < 400) press(sim, {});
  ok(f.stocks === vies - 1, 'qui reste dessus tombe dans le vide');
  press(sim, {}, 700);
  ok(s.mode === 'ok' && s.y === s.home.y && s.L === s.home.L && !s.off, 'puis le bout repousse à sa place');
}
{
  // Celui qui est dessus est récupéré par la première surface en dessous, où qu'il se tienne et quoi qu'il fasse
  const rates = [];
  let n = 0;
  let vide = 0;
  for (let k = 0; k < 9; k++) for (let u = 0.03; u < 1; u += 0.047) for (const pad of [{}, { d: 1 }, { b: 1 }, { a: 1 }]) {
    const sim = calm(ROSTER[n % ROSTER.length].id);
    const s = sim.space.chunks[k];
    const f = sim.fighters[0];
    const x = s.L + (s.R - s.L) * u;
    const sous = sim.stage.surf.filter((q) => q !== s && !q.off && q.y < s.y && x > q.L + 0.05 && x < q.R - 0.05).sort((p, q) => q.y - p.y)[0];
    f.reset(x, s.y, 1, true);
    f.gnd = s.i;
    sim.space.hots = []; // (une flamme le ferait rebondir ailleurs)
    s.mode = 'fall';
    let pris = -1;
    // (Bas tenu ferait descendre de lui-même : on ne le tient qu'un instant)
    for (let i = 0; i < 200 && f.stocks === 3 && pris < 0; i++) {
      press(sim, i < 6 ? pad : {});
      if (f.grounded && f.gnd !== s.i) pris = f.gnd;
    }
    if (!sous) vide++;
    else {
      n++;
      if (pris !== sous.i) rates.push(`plaque ${s.i} x=${x.toFixed(1)} : ${pris} au lieu de ${sous.i}`);
    }
  }
  ok(!rates.length, `bout qui tombe : la surface d’en dessous récupère le joueur (${n} chutes, ${vide} au-dessus du vide) ${rates.slice(0, 4).join(', ')}`);
}
{
  // On peut sauter d'un bout qui tombe
  const non = [];
  for (const c of ROSTER) {
    const sim = calm(c.id);
    const s = sim.space.chunks[0];
    const f = sim.fighters[0];
    f.reset(s.R - 0.6, s.y, 1, true);
    s.mode = 'crack';
    press(sim, {}, 80);
    for (let k = 0; k < 90 && !(f.grounded && f.gnd !== s.i); k++) press(sim, { r: 1, j: k % 24 < 18 ? 1 : 0 });
    if (!((f.grounded && f.gnd !== s.i) || f.state === 'ledge')) non.push(c.name);
  }
  ok(!non.length, `chacun peut sauter à temps d’un bout qui tombe ${non.join(', ')}`);
}
{
  // Les boules : elles cassent un bout de planète, jamais le cœur, et poussent qui les prend
  const sim = mk('lion', 11);
  const Z = sim.space;
  const f = sim.fighters;
  let boules = 0;
  let casse = 0;
  let max = 0;
  for (let i = 0; i < 60 * 120; i++) {
    for (const x of f) if (x.alive) x.intang = 9;
    press(sim, {});
    for (const x of f) x.stocks = 3;
    for (const e of sim.events) {
      if (e.type === 'ball') boules++;
      if (e.type === 'impact' && e.breaks) casse++;
    }
    max = Math.max(max, Z.chunks.filter((c) => c.mode !== 'ok').length);
  }
  ok(boules > 15 && boules < 50 && casse > 8, `en 2 minutes : ${boules} boules, ${casse} bouts cassés`);
  ok(max <= 3, `jamais plus de 3 bouts en moins à la fois (${max})`);
  const s2 = calm();
  const g = s2.fighters[0];
  g.reset(0, 0, 1, true);
  s2.space.balls.push({ id: 1, x: -5.5, y: 0.95, px: -5.5, py: 0.95, vx: 13, vy: 0, r: 0.9, hit: [], t: 0 });
  press(s2, {}, 40);
  ok(g.pct > 5 && s2.space.surf[0].mode === 'ok', `une boule fait mal (${g.pct.toFixed(0)} %) et le cœur tient bon`);
}
{
  // L'extraterrestre : dix secondes sans bouger, même en martelant, et l'autre peut frapper
  const sim = calm();
  const A = sim.space.alien;
  delete sim.space.stepAlien;
  A.mode = 'walk';
  A.t = 60;
  A.x = 0;
  const f = sim.fighters[0];
  f.reset(-0.9, 0, 1, true);
  let n = 0;
  while (f.stuckT <= 0 && n++ < 60) press(sim, { r: 1 });
  ok(f.stuckT === STUCK && STUCK === 600, 'rouler dessus : bloqué dix secondes');
  press(sim, {}, 60);
  const x = f.x;
  for (let k = 0; k < 440; k++) press(sim, { r: k % 40 < 20 ? 1 : 0, j: k % 7 < 3 ? 1 : 0, a: k % 5 < 2 ? 1 : 0 });
  ok(f.grounded && Math.abs(f.x - x) < 0.01 && f.state === 'dizzy', 'aucune touche ne répond');
  const o = sim.fighters[1];
  o.reset(f.x + 1.1, 0, -1, true);
  const p0 = f.pct;
  for (let k = 0; k < 40; k++) sim.step([NOINPUT, { ...NOINPUT, a: k < 2 ? 1 : 0, pa: k === 0 ? 1 : 0 }]);
  ok(f.pct > p0 && f.stuckT > 0, 'l’autre peut le frapper, et un petit coup ne le libère pas');
  press(sim, {}, 70);
  ok(f.stuckT === 0 && f.state !== 'dizzy', 'puis il est libre');
  press(sim, {}, 30);
  ok(f.stuckT === 0, 'et pas repris aussitôt');
}
{
  // Les points rouges : les fesses brûlées, un bond, et l'on s'en sort
  const non = [];
  let pct = 0;
  for (const c of ROSTER) for (let i = 0; i < 5; i++) {
    const sim = calm(c.id);
    const h = sim.space.hots[i];
    const f = sim.fighters[0];
    f.reset(h.x - 0.95, h.y, 1, true);
    let brule = 0;
    for (let k = 0; k < 120; k++) {
      press(sim, { r: k < 25 ? 1 : 0 });
      brule += sim.events.filter((e) => e.type === 'burn').length;
    }
    pct = Math.max(pct, f.pct);
    if (brule < 1 || brule > 2 || f.stocks < 3 || !(f.grounded || f.state === 'ledge')) non.push(`${c.name}/${i} ${brule}`);
  }
  ok(!non.length, `les cinq points rouges brûlent tout le monde, sans piège (au plus ${pct.toFixed(0)} %) ${non.join(', ')}`);
}
{
  // L'étoile filante : on monte dessus, trois tours, puis la chute
  const sim = calm();
  const Z = sim.space;
  Z.starT = 1;
  const f = sim.fighters[0];
  let n = 0;
  while (Z.starMode !== 'orbit' && n++ < 1000) press(sim, {});
  while (Z.starY < 10) press(sim, {});
  f.reset(Z.starX, Z.starY + 1, 1, false);
  press(sim, {}, 30);
  ok(f.grounded && f.gnd === Z.star.i, 'on se pose dessus');
  let dessus = 0;
  let tours = 0;
  let a0 = Math.atan2(Z.starY - 3.4, Z.starX);
  let t = 0;
  while (Z.starMode === 'orbit') {
    press(sim, {});
    t++;
    if (f.gnd === Z.star.i) dessus++;
    const a = Math.atan2(Z.starY - 3.4, Z.starX);
    let d = a - a0;
    if (d > Math.PI) d -= 2 * Math.PI;
    if (d < -Math.PI) d += 2 * Math.PI;
    tours += d / (2 * Math.PI);
    a0 = a;
  }
  ok(dessus === t && Math.abs(tours) > 2.2, `elle nous porte jusqu’au bout (${(t / 60).toFixed(0)} s, un tour en ${TURN / 60} s)`);
  const y = f.y;
  press(sim, {}, 60);
  ok(f.gnd === Z.star.i && f.y < y - 2, 'puis elle tombe dans le vide, avec nous');
  // Les trois tours entiers
  const s2 = calm();
  s2.space.starT = 1;
  let o = 0;
  while (s2.space.starMode !== 'fall') {
    press(s2, {});
    if (s2.space.starMode === 'orbit') o++;
  }
  ok(o === 3 * TURN, `trois tours exactement (${o} images)`);
}
{
  // Même graine, même combat
  const run = () => {
    const sim = mk('renard', 99);
    const ai = [createAI(3), createAI(3)];
    for (let i = 0; i < 3000 && !sim.over; i++) sim.step(sim.fighters.map((f, k) => aiInput(ai[k], f, sim)));
    return sim.fighters.map((f) => [f.x, f.y, f.pct, f.stocks]).join('|') + sim.space.surf.map((s) => s.y).join();
  };
  ok(run() === run(), 'même graine, même combat');
}
{
  // Des combats entiers entre ordis
  const G = Number(process.argv[2]) || 2;
  let n = 0;
  let fini = 0;
  let t = 0;
  const C = {};
  for (const items of [false, true]) for (const a of ROSTER) for (const b of ROSTER) for (let g = 0; g < G; g++) {
    const sim = new Sim([{ char: a.id }, { char: b.id }], { stage: 'planete', seed: g * 31 + 7, items });
    const ai = [createAI(3), createAI(3)];
    while (!sim.over && sim.frame < 21600) {
      sim.step(sim.fighters.map((f, i) => aiInput(ai[i], f, sim)));
      for (const e of sim.events) C[e.type] = (C[e.type] || 0) + 1;
      for (const f of sim.fighters) {
        if (!Number.isFinite(f.x + f.y + f.pct)) throw new Error(`position folle ${a.id}/${b.id}/${g}`);
        if (f.alive && f.grounded && f.gnd !== 0 && f.y !== sim.stage.surf[f.gnd].y && f.hitlag === 0) C.decale = (C.decale || 0) + 1;
      }
    }
    n++;
    if (sim.over) fini++;
    t += sim.frame / 60;
  }
  ok(fini >= n * 0.99, `${fini}/${n} combats finis, ${(t / n).toFixed(0)} s en moyenne`);
  ok(!C.decale, `toujours les pieds sur le sol qui bouge ${C.decale || ''}`);
  console.log('     par combat : ' + ['impact', 'chunk', 'alien', 'burn', 'starin', 'starfall', 'ko'].map((k) => `${k} ${((C[k] || 0) / n).toFixed(1)}`).join(', '));
}
ok(JSON.stringify(STAGES) === ref, 'la description des niveaux n’a pas été abîmée');
console.log(bad ? `\n${bad} raté(s)` : '\nTout est bon');
process.exit(bad ? 1 : 0);
