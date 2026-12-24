// Contrôles de la plage : eau, marchand de glaces, plateforme, marée, voyage, feu de camp, poisson, ordi.
//   node outils/test-plage.mjs [graines]
import { Sim, NOINPUT } from '../js/sim.js';
import { ROSTER } from '../js/roster.js';
import { createAI, aiInput, buildGraph, nextHop } from '../js/ai.js';
import { STAGES } from '../js/stages.js';
import { SCENE, UP, FLY, EMERGE, RISE, STAY, HIGH, CLOUDS, CLOUD_IN, CLOUD_OUT, FOND } from '../js/plage.js';

let bad = 0;
const ok = (c, m) => {
  console.log(`${c ? 'OK  ' : 'RATÉ'} ${m}`);
  if (!c) bad++;
};
const ref = JSON.stringify(STAGES);
const mk = (a = 'lion', seed = 5, o = {}, n = 2) => new Sim([a, 'ours', 'chat', 'lapin'].slice(0, n).map((char) => ({ char })), { stage: 'plage', seed, stocks: 5, ...o });
const press = (sim, k = {}, n = 1, each) => {
  const E = [];
  for (let i = 0; i < n; i++) {
    const p = i === 0 ? 1 : 0;
    sim.step([{ ...NOINPUT, ...k, pa: k.a && p, pj: k.j && p, pl: k.l && p, pr: k.r && p, pd: k.d && p, pu: k.u && p }, NOINPUT, NOINPUT, NOINPUT]);
    E.push(...sim.events.map((e) => ({ ...e })));
    if (each && each(i) === false) break;
  }
  return E;
};
const has = (E, t) => E.filter((e) => e.type === t).length;
// Aller à la scène n : tout le monde est posé sur la plateforme à chaque départ
const versScene = (s, n) => {
  while (s.plage.n !== n || s.plage.mode !== 'jeu' || s.plage.raft.on) {
    if (s.plage.t === SCENE - 40 && s.plage.mode === 'jeu') s.fighters.forEach((f, i) => { f.reset(s.plage.raft.x - 1.5 + i, s.plage.raft.y + 0.1, 1, false); });
    if (s.plage.t === STAY && s.plage.mode === 'jeu') s.fighters.forEach((f, i) => { f.reset(s.plage.n === 2 ? -11 - i * 0.8 : i * 0.8, 0, 1, true); });
    press(s);
  }
  return s;
};
{
  const non = [];
  for (const n of [0, 1, 2]) {
    const s = versScene(mk(), n);
    for (const up of [false, true]) {
      if (up) while (s.plage.t < UP + EMERGE + 5) press(s);
      for (const c of ROSTER) {
        const T = s.stage;
        const adj = buildGraph(T, c);
        for (const a of T.surf) for (const b of T.surf) if (a !== b && !a.off && !b.off && nextHop(adj, a.i, b.i) < 0) non.push(`${c.name} ${n + 1}: ${a.y.toFixed(1)}>${b.y.toFixed(1)}`);
      }
    }
  }
  ok(!non.length, `chaque animal va de partout à partout, plateforme comprise ${non.join(', ')}`);
}
{
  const rate = [];
  for (const c of ROSTER) {
    const s = mk(c.id);
    const f = s.fighters[0];
    f.reset(-7.2, 5, 1, false);
    let top = 0;
    const E = press(s, {}, 90, () => { top = Math.max(top, f.y); });
    if (!has(E, 'spring') || f.pct || top < 7.5) rate.push(`${c.name} ${top.toFixed(1)}`);
  }
  ok(!rate.length, `le marchand de glaces fait rebondir ${rate.join(', ')}`);
}
{
  const rate = [];
  const T = [];
  for (const c of ROSTER) {
    const s = mk(c.id);
    const f = s.fighters[0];
    f.reset(-10.2, 0, -1, true);
    let n = 0;
    press(s, {}, 400, () => { n++; return f.stocks === 5; });
    if (f.stocks !== 4) rate.push(c.name);
    T.push(n / 60);
    // On peut en ressortir à temps en sautant
    f.reset(-11.5, 0, 1, true);
    for (let k = 0; k < 200; k++) s.step([{ ...NOINPUT, r: 1, j: k % 24 < 12 ? 1 : 0, pj: k % 24 === 0 ? 1 : 0 }, NOINPUT]);
    if (f.stocks !== 4 || f.x < -9.4) rate.push(`${c.name} coincé ${f.x.toFixed(1)}`);
    // Au sol, personne ne sort du terrain en marchant
    f.reset(12, 0, 1, true);
    press(s, { r: 1 }, 200);
    if (f.stocks !== 4 || f.x > 14) rate.push(`${c.name} sort à droite`);
  }
  ok(!rate.length, `rester dans l’eau noie en ${Math.min(...T).toFixed(1)} à ${Math.max(...T).toFixed(1)} s, en sauter sauve ${rate.join(', ')}`);
}
{
  const s = mk('lion', 5, {}, 4);
  const E = [];
  // 0 et 1 sur la plateforme, 2 reste en bas, 3 est en l'air juste au-dessus au décollage
  while (s.plage.mode === 'jeu') {
    if (s.plage.t === UP - 20) s.fighters.forEach((f, i) => f.reset([-1, 1, 5, 10][i], 0, 1, true));
    if (s.plage.t === SCENE + 40) s.fighters[3].reset(9, 7.2, 1, false); // dans le palmier, au sec
    if (s.plage.t === SCENE + RISE - 8) s.fighters[3].reset(0, HIGH + 2, 1, false);
    const A = press(s);
    if (has(A, 'raftgo')) ok(s.frame === SCENE, `départ à ${(s.frame / 60).toFixed(1)} s`);
    E.push(...A);
  }
  ok(has(E, 'rwarn') === 3 && has(E, 'raft') === 1 && has(E, 'tide') === 1, 'compte à rebours 3, 2, 1, plateforme et marée annoncées');
  ok(s.fighters.map((f) => f.stocks).join() === '5,5,4,5', `seul celui qui est resté en bas perd une vie (${s.fighters.map((f) => f.stocks)})`);
  const G = press(s, {}, FLY + 5);
  ok(s.plage.n === 1 && s.plage.mode === 'jeu' && s.fighters.map((f) => f.stocks).join() === '5,5,4,5' && has(G, 'monde') === 1, `arrivée dans la scène 2, personne n’est perdu en route (${s.fighters.map((f) => f.stocks)})`);
  press(s, {}, STAY + 90);
  ok(!s.plage.raft.on && s.fighters.slice(0, 2).every((f) => f.grounded && f.gnd === 0), 'la plateforme se retire et nous pose sur l’île');
  // Bas maintenu ne fait pas passer à travers la plateforme
  while (s.plage.t < SCENE - 60) press(s);
  s.fighters[0].reset(s.plage.raft.x, s.plage.raft.y, 1, true);
  s.fighters[0].gnd = s.plage.S.P.i;
  press(s, { d: 1 }, 50);
  ok(s.fighters[0].grounded && s.fighters[0].gnd === s.plage.S.P.i, 'on ne tombe pas à travers la plateforme');
}
{
  // Le décollage : on peut encore sauter du sol sur la plateforme, une bonne seconde après
  const rate = [];
  const marge = [];
  for (const n of [0, 1, 2]) for (const c of ROSTER) {
    let max = -1;
    for (const w of [0, 30, 60, 80]) {
      const s = versScene(mk(c.id), n);
      while (s.plage.t < SCENE + w - 1) press(s);
      const f = s.fighters[0];
      f.reset(s.plage.raft.x, 0, 1, true);
      f.pct = 0;
      const v = f.stocks;
      for (let k = 0; k < 90 && !(f.grounded && f.gnd === s.plage.S.P.i); k++) s.step([{ ...NOINPUT, j: k < 14 || k > 24 ? 1 : 0, pj: k === 0 || k === 25 ? 1 : 0 }, NOINPUT]);
      if (f.stocks === v && f.grounded && f.gnd === s.plage.S.P.i) max = w;
    }
    marge.push(max);
    if (max < 60) rate.push(`${c.name} ${n + 1}: ${max}`);
  }
  ok(!rate.length, `après le décollage, on l’attrape encore depuis le sol pendant ${(Math.min(...marge) / 60).toFixed(1)} s au moins ${rate.join(', ')}`);
}
{
  // Tomber en route coûte une vie, une seule, et l'on revient ; quand le nouveau monde arrive, il nous cueille
  const rate = [];
  let perdues = 0, cueillis = 0;
  for (const c of ROSTER) for (const n of [0, 1, 2]) for (const q of [1, 20, 60, 130, 179, 181, 240, 300, 330, 355]) {
    const s = versScene(mk(c.id), n);
    while (s.plage.t < SCENE - 20) press(s);
    const f = s.fighters[0];
    s.fighters.forEach((o) => { o.reset(s.plage.raft.x, s.plage.raft.y + 0.1, 1, false); });
    while (s.plage.mode === 'jeu' || s.plage.t < q) press(s);
    const v = f.stocks;
    f.reset(13, HIGH - 1, 1, false); // à côté des nuages
    let pire = 0;
    for (let k = 0; k < 600; k++) {
      press(s);
      if (f.alive) pire = Math.min(pire, f.y);
      if (s.plage.mode === 'jeu' && s.plage.t > 30 && f.alive && f.grounded) break;
    }
    const d = v - f.stocks;
    if (d) perdues++;
    else cueillis++;
    if (!f.alive || f.y < -0.01 || pire < FOND - 1 || d !== (q < 200 ? 1 : 0)) rate.push(`${c.name} ${n + 1} ${q} (${f.stocks}/${v} y ${f.y.toFixed(1)} ${pire.toFixed(1)})`);
  }
  ok(!rate.length, `tomber en route coûte une vie et une seule (${perdues} fois), l’arrivée nous cueille (${cueillis} fois) ${rate.slice(0, 8).join(', ')}`);
}
{
  // Arrivé loin du sable : on a le temps de rejoindre la terre
  const rate = [];
  for (const c of ROSTER) for (const n of [1, 2]) {
    const s = versScene(mk(c.id), (n + 2) % 3);
    while (s.plage.t < SCENE - 20) press(s);
    s.fighters.forEach((o) => { o.reset(s.plage.raft.x, s.plage.raft.y + 0.1, 1, false); });
    while (s.plage.mode === 'jeu' || s.plage.t < FLY - 30) press(s);
    const f = s.fighters[0];
    const v = f.stocks;
    f.reset(n === 1 ? 9 : 0, 3, 1, false);
    press(s, {}, 150); // on ne fait rien pendant deux secondes et demie, puis on y va en sautant
    const d = s.plage.shore(f.x);
    for (let k = 0; k < 260 && !(f.grounded && s.plage.far(f.x) <= 0); k++) s.step([{ ...NOINPUT, l: d < 0 ? 1 : 0, r: d > 0 ? 1 : 0, j: k % 24 < 12 ? 1 : 0, pj: k % 24 === 0 ? 1 : 0 }, NOINPUT]);
    if (f.stocks !== v || s.plage.far(f.x) > 0) rate.push(`${c.name} ${n + 1} (${f.stocks}/${v}, ${f.x.toFixed(1)})`);
  }
  ok(!rate.length, `arrivé en pleine eau, on rejoint le sable ${rate.join(', ')}`);
}
{
  // Les nuages : on tient dessus, et de chacun on peut remonter sur la plateforme
  const rate = [];
  const s = versScene(mk(), 0);
  while (s.plage.t < SCENE - 20) press(s);
  s.fighters.forEach((o) => { o.reset(s.plage.raft.x, s.plage.raft.y + 0.1, 1, false); });
  while (s.plage.mode === 'jeu' || s.plage.t < CLOUD_IN + 40) press(s);
  const P = s.plage.S.P.i;
  for (const c of ROSTER) {
    const adj = buildGraph(s.stage, c);
    s.plage.S.C.forEach((q, k) => { if (nextHop(adj, q.i, P) < 0) rate.push(`${c.name} nuage ${k + 1}`); });
  }
  CLOUDS.forEach(([x, y], k) => {
    const f = s.fighters[0];
    f.reset(x, y + 1, 1, false);
    press(s, {}, 25);
    if (!f.grounded || f.gnd !== s.plage.S.C[k].i) rate.push(`ne tient pas sur ${k + 1}`);
  });
  ok(!rate.length && s.plage.t < CLOUD_OUT, `on tient sur les ${CLOUDS.length} nuages et on en remonte ${rate.join(', ')}`);
}
{
  const s = versScene(mk(), 1);
  const rate = [];
  for (const c of ROSTER) {
    const q = new Sim([{ char: c.id }, { char: 'ours' }], { stage: 'plage', seed: 5, stocks: 9 });
    versScene(q, 1);
    const f = q.fighters[0];
    f.reset(-3.6, 0, 1, true);
    f.pct = 0;
    const E = press(q, { r: 1 }, 40);
    if (!has(E, 'burn') || f.pct < 5) rate.push(c.name);
  }
  ok(!rate.length, `le feu de camp brûle les fesses ${rate.join(', ')}`);
  ok(s.plage.far(5.5) > 0 && s.plage.far(4) === 0, 'la petite île fait moins de 10 de large');
}
{
  let sauts = 0, pris = 0, ecarts = [];
  const X = [];
  for (let g = 0; g < 12; g++) {
    const s = mk('lion', 100 + g);
    versScene(s, 2);
    let last = 0;
    s.fighters.forEach((f) => f.reset(-11, 0, 1, true));
    while (s.plage.mode === 'jeu' && s.plage.t < UP) {
      for (const e of press(s)) if (e.type === 'leap') {
        sauts++;
        X.push(e.x);
        if (last) ecarts.push((s.frame - last) / 60);
        last = s.frame;
      }
    }
    pris += s.fighters.filter((f) => f.stocks < 5).length;
  }
  ok(sauts >= 20 && !pris, `${sauts} sauts en 12 passages, écart ${Math.min(...ecarts).toFixed(1)} à ${Math.max(...ecarts).toFixed(1)} s, départs de ${Math.min(...X).toFixed(1)} à ${Math.max(...X).toFixed(1)}, sans danger sur le sable`);
  const rate = [];
  for (const c of ROSTER) {
    const s = mk(c.id);
    versScene(s, 2);
    const f = s.fighters[0];
    const v = f.stocks;
    s.fighters[1].reset(-11, 0, 1, true);
    f.reset(-11, 0, 1, true);
    while (s.plage.fish.mode !== 'saut') press(s);
    const p = s.plage.fishAt(s.plage.fish.t + 14);
    f.reset(p.mx, Math.max(0, p.my - f.h / 2), 1, false);
    const E = press(s, { l: 1 }, 110);
    if (!has(E, 'croc') || f.stocks !== v - 1) rate.push(`${c.name} ${has(E, 'croc')} ${f.stocks}`);
  }
  ok(!rate.length, `pris dans sa bouche, on part au fond et on perd une vie ${rate.join(', ')}`);
}
{
  const run = () => {
    const sim = mk('renard', 99, { items: true });
    const ai = [createAI(3), createAI(3)];
    for (let i = 0; i < 6500 && !sim.over; i++) sim.step(sim.fighters.map((f, k) => aiInput(ai[k], f, sim)));
    return sim.fighters.map((f) => [f.x, f.y, f.pct, f.stocks]).join('|');
  };
  ok(run() === run(), 'même graine, même combat');
}
{
  const G = Number(process.argv[2]) || 2;
  let n = 0, fini = 0, t = 0, long = 0, voyages = 0;
  const C = {}, W = {}, J = {}, K = {}, M = {};
  for (const items of [false, true]) for (const a of ROSTER) for (const b of ROSTER) for (let g = 0; g < G; g++) {
    const sim = new Sim([{ char: a.id }, { char: b.id }], { stage: 'plage', seed: g * 31 + 7, items });
    const niv = 1 + (g % 3 === 0 ? 2 : g % 3);
    const ai = [createAI(niv), createAI(niv)];
    while (!sim.over && sim.frame < 21600) {
      sim.step(sim.fighters.map((f, i) => aiInput(ai[i], f, sim)));
      let eau = '';
      for (const e of sim.events) {
        C[e.type] = (C[e.type] || 0) + 1;
        if (e.type === 'swallow') eau = sim.plage.mode !== 'jeu' ? 'chute' : sim.plage.t >= SCENE ? 'marée' : 'eau';
        if (e.type === 'ko') {
          const k = (eau || e.side) + (e.by < 0 ? '-seul' : '');
          K[k] = (K[k] || 0) + 1;
        }
        if (e.type === 'monde') voyages++;
      }
      M[sim.plage.n] = (M[sim.plage.n] || 0) + 1;
      for (const f of sim.fighters) if (!Number.isFinite(f.x + f.y + f.pct) || Math.abs(f.x) > 1000) throw new Error(`position folle ${a.id}/${b.id}/${g}`);
    }
    n++;
    if (sim.over) {
      fini++;
      if (a !== b) W[sim.fighters[sim.winner].c.name] = (W[sim.fighters[sim.winner].c.name] || 0) + 1;
    }
    if (a !== b) for (const q of [a, b]) J[q.name] = (J[q.name] || 0) + 1;
    t += sim.frame / 60;
    long = Math.max(long, sim.frame / 60);
  }
  ok(fini >= n * 0.98, `${fini}/${n} combats finis, ${(t / n).toFixed(0)} s en moyenne, ${long.toFixed(0)} s au plus, ${(voyages / n).toFixed(1)} voyages`);
  console.log('     par combat : ' + ['hit', 'spring', 'splash', 'swallow', 'burn', 'leap', 'croc', 'ko'].map((k) => `${k} ${((C[k] || 0) / n).toFixed(1)}`).join(', '));
  console.log('     sorties : ' + JSON.stringify(K));
  console.log('     victoires : ' + Object.keys(J).map((k) => `${k} ${Math.round((100 * (W[k] || 0)) / J[k])} %`).join(', '));
}
ok(JSON.stringify(STAGES) === ref, 'la description des niveaux n’a pas été abîmée');
console.log(bad ? `\n${bad} raté(s)` : '\nTout est bon');
process.exit(bad ? 1 : 0);
