// Contrôles du pont des étoiles : téléporteurs, nuages qui se balancent et se dissolvent, montée jusqu'aux étoiles, ordi.
//   node outils/test-nuit.mjs [graines]
import { Sim, NOINPUT } from '../js/sim.js';
import { ROSTER } from '../js/roster.js';
import { createAI, aiInput, buildGraph, nextHop } from '../js/ai.js';
import { STAGES } from '../js/stages.js';
import { FOND, RETOUR, PART } from '../js/nuit.js';

let bad = 0;
const ok = (c, m) => { console.log(`${c ? 'OK  ' : 'RATÉ'} ${m}`); if (!c) bad++; };
const ref = JSON.stringify(STAGES);
const mk = (a = 'lion', seed = 5, o = {}) => new Sim([{ char: a }, { char: 'ours' }], { stage: 'nuit', seed, ...o });
let av = {};
const press = (sim, k = {}, n = 1, each) => {
  const E = [];
  for (let i = 0; i < n; i++) {
    const p = {};
    for (const c of 'lruadjtb') p['p' + c] = k[c] && !(i ? k[c] : av[c]) ? 1 : 0;
    sim.step([{ ...NOINPUT, ...k, ...p }, NOINPUT]);
    av = k;
    E.push(...sim.events.map((e) => ({ ...e, i: sim.frame })));
    if (each) each(i);
  }
  return E;
};
const nb = (E, t) => E.filter((e) => e.type === t).length;
const pose = (s, x, y, sol = false) => { av = {}; s.fighters[1].reset(18, 0, -1, true); s.fighters[0].reset(x, y, 1, sol); return s.fighters[0]; };
const T = mk().stage;
const nom = (i) => { const s = T.surf[i]; return `${((s.L + s.R) / 2).toFixed(0)}/${s.y}`; };
{
  const rate = [];
  for (const c of ROSTER) for (const k of [0, 1]) {
    const s = mk(c.id);
    const [p, q] = [s.nuit.portes[k], s.nuit.portes[1 - k]];
    const d = k ? 'l' : 'r';
    // On entre en marchant par le bord, on ressort de l'autre côté
    const f = pose(s, p.x + (k ? 1 : -1) * (p.hw - 0.2), p.y, true);
    const E = press(s, { [d]: 1 }, 45, () => { if (f.state === 'porte') av = {}; });
    if (nb(E, 'porte') !== 1 || nb(E, 'sortie') !== 1 || Math.abs(f.x - q.x) > 9) rate.push(`${c.name} ${k} : ${f.x.toFixed(1)}, ${nb(E, 'porte')} départ`);
    // Sans bouger, on ne repart pas ; en sortant puis revenant, si
    pose(s, p.x, p.y, true);
    s.fighters[0].porteDe = -1;
    const F = press(s, {}, 300);
    if (nb(F, 'porte') !== 1 || Math.abs(f.x - q.x) > 0.01) rate.push(`${c.name} ${k} immobile : ${nb(F, 'porte')} voyages`);
  }
  ok(!rate.length, `chacun passe d'un téléporteur à l'autre, dans les deux sens, une seule fois ${rate.join(' ; ')}`);
  const s = mk();
  const f = pose(s, -10, 0, true);
  const E = press(s, {}, 60);
  ok(!nb(E, 'porte') && f.y === 0, 'sur le pont, sous un téléporteur, rien ne se passe');
  pose(s, -10, 2.4, true);
  press(s, {}, 1);
  let touche = 0;
  press(s, {}, 2 * PART, () => { if (s.fighters[0].hittable()) touche++; });
  ok(!touche, 'pendant le voyage, on ne peut pas être frappé');
  const g = pose(s, 12.5, 1.8, true);
  press(s, {}, 40);
  press(s, { r: 1 }, 14); press(s, { l: 1 }, 16);
  const R = press(s, {}, 90);
  ok(nb(R, 'porte') >= 1 || g.x > 0, 'en s’écartant puis en revenant au milieu, on repart');
}
{
  const s = mk();
  const f = pose(s, s.nuit.nuages[1].x, 3.8, true);
  const c = s.nuit.nuages[1];
  const d0 = f.x - c.x;
  const E = press(s, {}, FOND - 4);
  ok(f.grounded && Math.abs(f.x - c.x - d0) < 0.01 && nb(E, 'dissout') === 1, 'un nuage se balance et porte qui est dessus');
  const F = press(s, {}, 12);
  ok(nb(F, 'evapore') === 1 && !f.grounded && c.s.off, `il disparaît ${(FOND / 60).toFixed(1)} s après qu'on s'y est posé`);
  const G = press(s, {}, RETOUR + 5);
  ok(nb(G, 'renait') >= 1 && !c.s.off && Math.abs(c.s.L + c.hw - c.x) < 1e-9 && c.s.y === 3.8, 'puis il revient à sa place');
  // Quel que soit le geste en cours quand le nuage s'en va, rien ne casse ; et un saut commencé part toujours
  const rate = [];
  for (const c2 of ROSTER) for (let d = 0; d < 14; d++) for (const k of ['j', 'a', 'b', 'd']) {
    const s2 = mk(c2.id);
    const f2 = pose(s2, s2.nuit.nuages[2].x, 5.3, true);
    press(s2, {}, FOND - 10 + d);
    const pose0 = f2.grounded;
    let h = f2.y;
    press(s2, { [k]: 1 }, 40, () => { h = Math.max(h, f2.y); });
    press(s2, {}, 60);
    if (![f2.x, f2.y].every(Number.isFinite) || (k === 'j' && pose0 && h < 6.3)) rate.push(`${c2.name} ${k} ${d}`);
  }
  ok(!rate.length, `sauter, frapper, se protéger ou se baisser au moment où il disparaît ${rate}`);
  const xs = s.nuit.nuages.map((n) => [1e9, -1e9]);
  for (let i = 0; i < 1000; i++) { s.step([NOINPUT, NOINPUT]); s.nuit.nuages.forEach((n, k) => { xs[k] = [Math.min(xs[k][0], n.x), Math.max(xs[k][1], n.x)]; }); }
  ok(xs.every(([a, b]) => b - a > 1.6), `tous les nuages bougent (${xs.map(([a, b]) => (b - a).toFixed(1)).join(', ')})`);
}
{
  // Un joueur qui sait jouer monte jusqu'aux trois étoiles : on pilote avec les gestes de l'ordi, plaque après plaque
  const rate = [], temps = [];
  for (const c of ROSTER) {
    const adj = buildGraph(T, c);
    const L = T.surf.filter((s) => s.nuage).map((s) => s.i);
    if (nextHop(adj, 0, L[0]) < 0) rate.push(`${c.name} : pas de chemin vers le premier nuage`);
    for (let k = 1; k < L.length; k++) if (nextHop(adj, L[k - 1], L[k]) < 0) rate.push(`${c.name} : ${nom(L[k - 1])} vers ${nom(L[k])}`);
    const s = mk(c.id);
    const f = pose(s, -2.6, 0, true);
    const vues = new Set();
    let but = 0, i = 0, saut = 0;
    for (; i < 60 * 60 && vues.size < 3; i++) {
      const N = s.nuit.nuages;
      if (f.grounded) {
        const ici = N.findIndex((n) => n.s.i === f.gnd);
        but = ici < 0 ? 0 : Math.min(5, ici + 1);
        if (ici === 5) but = 6;
        if (ici === 4 && vues.size < 1) but = 7;
      }
      const n = but < 6 ? N[but] : null;
      const E = s.nuit.etoiles;
      const cible = n ? n.x : but === 7 ? E[0].x : (vues.has(2) ? E[1].x : E[2].x);
      const dx = cible - f.x;
      const pret = f.grounded ? (n ? n.mode !== 'parti' && (but > 0 || Math.abs(dx) < 0.8) : true) : f.vy < 1 && f.y < (n ? n.y0 + 0.3 : 99);
      const j = saut > 0 ? 1 : pret && !av.j ? ((saut = 16), 1) : 0;
      if (saut > 0) saut--;
      for (const e of press(s, { l: dx < -0.25 ? 1 : 0, r: dx > 0.25 ? 1 : 0, j })) if (e.type === 'scintille') vues.add(e.i);
    }
    if (vues.size < 3) rate.push(`${c.name} : étoiles ${[...vues]}`);
    else temps.push(i / 60);
  }
  ok(!rate.length, `chacun monte de nuage en nuage et touche les trois étoiles (${temps.map((v) => v.toFixed(0)).join(', ')} s) ${rate.join(' ; ')}`);
}
{
  const s = mk('lion', 5, { items: true });
  let mal = 0, n = 0;
  for (let i = 0; i < 60 * 400; i++) {
    s.items.length > 2 && s.items.shift();
    s.step([NOINPUT, NOINPUT]);
    for (const e of s.events) if (e.type === 'ispawn') { n++; if (Math.abs(e.x) > 19.5 || T.surf.some((q) => q.nuage && q.y === e.y)) mal++; }
  }
  ok(n > 10 && !mal, `${n} objets tombés, aucun sur un nuage ni hors de portée`);
}
{
  const N = +process.argv[2] || 24;
  const E = {}, sf = {};
  let fini = 0, seuls = 0, im = 0, nan = 0;
  const longs = [];
  const t0 = performance.now();
  for (let g = 0; g < N; g++) {
    const sim = new Sim(Array.from({ length: g % 3 ? 2 : 4 }, (_, i) => ({ char: ROSTER[(g + i * 3) % ROSTER.length].id })), { stage: 'nuit', seed: g * 31 + 7, items: g % 2 === 0, stocks: 3 });
    const ai = sim.fighters.map((_, i) => createAI(1 + ((g + i) % 3)));
    for (let i = 0; i < 60 * 300 && !sim.over; i++) {
      sim.step(sim.fighters.map((f, k) => aiInput(ai[k], f, sim)));
      im++;
      for (const e of sim.events) { E[e.type] = (E[e.type] || 0) + 1; if (e.type === 'ko' && e.by < 0) seuls++; }
      for (const f of sim.fighters) {
        if (![f.x, f.y, f.vx, f.vy, f.pct].every(Number.isFinite)) nan++;
        if (f.alive && f.grounded) sf[nom(f.gnd)] = (sf[nom(f.gnd)] || 0) + 1;
      }
    }
    if (sim.over) fini++; else longs.push(g);
  }
  const tot = Object.values(sf).reduce((a, b) => a + b, 0);
  console.log(`     ${N} combats d'ordis : ${fini} finis (pas finis : ${longs}), ${E.ko} K.-O. (${seuls} tout seuls), ${(im / N / 60).toFixed(0)} s de moyenne, ${E.porte || 0} voyages, ${E.dissout} nuages touchés, ${E.scintille || 0} étoiles, ${((performance.now() - t0) / im).toFixed(3)} ms par image`);
  console.log(`     où ils se tiennent (%) : ${Object.entries(sf).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${((100 * v) / tot).toFixed(0)}`).join(', ')}`);
  ok(fini >= N * 0.9 && !nan && E.porte > N, 'les combats d’ordis vont au bout, et ils prennent les téléporteurs');
}
{
  const joue = () => {
    const sim = new Sim([{ char: 'lion' }, { char: 'chat' }], { stage: 'nuit', seed: 77, items: true });
    const ai = [createAI(3), createAI(2)];
    for (let i = 0; i < 2500; i++) sim.step(sim.fighters.map((f, k) => aiInput(ai[k], f, sim)));
    return JSON.stringify(sim.fighters.map((f) => [f.x, f.y, f.pct, f.stocks]));
  };
  ok(joue() === joue(), 'même graine, même combat');
}
ok(JSON.stringify(STAGES) === ref, 'la définition du niveau ne bouge pas');
console.log(bad ? `${bad} raté(s)` : 'Tout est bon');
process.exit(bad ? 1 : 0);
