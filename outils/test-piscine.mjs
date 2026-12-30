// Contrôles de la piscine : plongeoirs, bateau, plongeur, bulles bleues et vertes, nage, noyade, passage, ordi.
//   node outils/test-piscine.mjs [graines]
import { Sim, NOINPUT } from '../js/sim.js';
import { ROSTER } from '../js/roster.js';
import { createAI, aiInput, buildGraph, nextHop } from '../js/ai.js';
import { STAGES } from '../js/stages.js';

let bad = 0;
const ok = (c, m) => { console.log(`${c ? 'OK  ' : 'RATÉ'} ${m}`); if (!c) bad++; };
const ref = JSON.stringify(STAGES);
const mk = (a = 'lion', seed = 5, o = {}) => new Sim([{ char: a }, { char: 'ours' }], { stage: 'piscine', seed, ...o });
let av = {};
const press = (sim, k = {}, n = 1, each) => {
  const E = [];
  for (let i = 0; i < n; i++) {
    const p = {};
    for (const c of 'lruadjtb') p['p' + c] = k[c] && !(i ? k[c] : av[c]) ? 1 : 0;
    sim.step([{ ...NOINPUT, ...k, ...p }, NOINPUT]);
    av = k;
    E.push(...sim.events.filter((e) => e.f === 0).map((e) => ({ ...e, i: sim.frame })));
    if (each) each(i);
  }
  return E;
};
const nb = (E, t) => E.filter((e) => e.type === t).length;
const pose = (s, x, y, sol = false) => { av = {}; s.fighters[1].reset(-14, 2.2, 1, true); s.fighters[0].reset(x, y, 1, sol); return s.fighters[0]; };
const T = mk().stage;
const nom = (i) => { const s = T.surf[i]; return `${((s.L + s.R) / 2).toFixed(0)}/${s.y}`; };
{
  const non = [];
  const but = T.surf.filter((s) => !s.eau && !s.off);
  for (const c of ROSTER) {
    const adj = buildGraph(T, c);
    for (const a of but) for (const b of but) if (a !== b && nextHop(adj, a.i, b.i) < 0) non.push(`${c.name} ${nom(a.i)}>${nom(b.i)}`);
  }
  console.log(`     trajets sans passer par l'eau ni les bulles : ${non.length} impossibles ${[...new Set(non.map((v) => v.split(' ').at(-1)))].join(', ')}`);
}
for (const [q, y, sur] of [['du plongeoir bas, le plongeoir haut', 2.2, 8.2], ['du plongeoir haut, la plaque du haut', 8.2, 11.3], ['du second tablier, la file de bulles', 8.2, 9], ['de la tête du plongeur, la plaque au-dessus', 1.95, 4.8]]) {
  const x = { 'du plongeoir bas, le plongeoir haut': -10.3, 'du plongeoir haut, la plaque du haut': -6.4, 'du second tablier, la file de bulles': 4.6 }[q] ?? 3.1;
  const rate = [];
  for (const c of ROSTER) {
    const s = mk(c.id);
    const f = pose(s, x, y + 0.5);
    let h = 0;
    const E = press(s, {}, 90, () => { h = Math.max(h, f.y); });
    if (!nb(E, 'spring') || h < sur + 0.3) rate.push(`${c.name} ${h.toFixed(1)}`);
  }
  ok(!rate.length, `${q} : chacun rebondit plus haut que ${sur} ${rate}`);
}
{
  const s = mk();
  const f = pose(s, -10.3, 2.2, true);
  const E = press(s, {}, 60);
  ok(!nb(E, 'spring') && f.y === 2.2, 'debout au bout du plongeoir, on ne rebondit pas');
  const air = [];
  pose(s, -14, 8.2, true);
  press(s, { r: 1 }, 170, () => { if (f.x < 5 && !f.grounded) air.push(f.x.toFixed(1)); });
  ok(!air.length && f.x > 5, `on court du plongeoir haut au second tablier par l’arche sans trébucher ${air}`);
  pose(s, -3, 8.2, true); press(s, {}, 2);
  ok(Math.abs(f.y - 9.39) < 0.05, `l'arche est bombée (${f.y.toFixed(2)})`);
}
{
  const s = mk();
  const P = s.piscine.pont;
  const f = pose(s, s.piscine.bateau.x, 1.5, true);
  const dx = f.x - s.piscine.bateau.x;
  let a = 9, b = -9;
  press(s, {}, 1200, () => { a = Math.min(a, P.L); b = Math.max(b, P.R); });
  ok(a < -8.9 && b > 1.3 && a > -9.4 && b < 2.2, `le bateau va de ${a.toFixed(1)} à ${b.toFixed(1)}, sans toucher plongeoir ni plongeur`);
  ok(f.grounded && Math.abs(f.x - s.piscine.bateau.x - dx) < 0.01, 'il emporte qui est dessus');
}
for (const [k, n] of [[0, 'bleue'], [1, 'verte']]) {
  const rate = [], pct = new Set();
  for (const c of ROSTER) for (const sens of [1, -1]) {
    const s = mk(c.id);
    const F = s.piscine.files[k];
    const [de, a] = sens > 0 ? [F.pts[0], F.pts.at(-1)] : [F.pts.at(-1), F.pts[0]];
    const f = pose(s, de[0], de[1] - 0.6);
    const E = press(s, {}, 170);
    const v = E.find((e) => e.type === 'ploc');
    if (nb(E, 'bulle') !== 1 || !v || Math.hypot(v.x - a[0], v.y - a[1]) > 0.3 || f.stocks < 3) rate.push(`${c.name} ${sens} : ${nb(E, 'bulle')} bulles, ${f.stocks} vies`);
    pct.add(f.pct);
  }
  ok(!rate.length, `la file ${n} emmène à l'autre bout, dans les deux sens, une seule fois ${rate}`);
  ok(k ? [...pct].every((p) => p >= 9 && p <= 18) : [...pct].join() === '0', `file ${n} : ${[...pct].join(' ou ')} % de dégâts`);
}
{
  const s = mk();
  const f = pose(s, 9.4, 6);
  press(s, {}, 20);
  const E = press(s, { j: 1 }, 3);
  ok(nb(E, 'ploc') === 1 && f.state === 'air', 'Saut fait éclater la bulle');
}
{
  const s = mk();
  const f = pose(s, -4, -1);
  let fond = 0;
  press(s, { d: 1 }, 90, () => { fond = Math.min(fond, f.y); });
  ok(fond === -6, `Bas fait descendre jusqu'au fond (${fond})`);
  let n = 0;
  press(s, {}, 5); press(s, { u: 1, j: 1 }, 100, () => { if (f.y < -1.2) n++; });
  ok(f.y > -1.5 && f.y < 0, `Haut fait remonter en ${(n / 60).toFixed(1)} s, et l'on flotte (${f.y.toFixed(2)})`);
}
{
  const s = mk();
  const f = pose(s, 7, -1.5);
  const E = press(s, { d: 1 }, 640);
  const K = E.find((e) => e.type === 'ko'), S = E.find((e) => e.type === 'splash');
  ok(K && f.stocks === 2 && Math.abs((K.i - S.i) / 60 - 10) < 0.1, `sous l'eau, noyé au bout de ${((K.i - S.i) / 60).toFixed(1)} s, une vie de moins`);
  ok(nb(E, 'souffle') === 4 && nb(E, 'noyade') === 1, `prévenu avant (${E.filter((e) => e.type === 'souffle').map((e) => e.n)})`);
}
{
  const s = mk();
  const f = pose(s, -11, -2.4);
  press(s, { d: 1 }, 480);
  const bas = f.souffle;
  pose(s, -14, 2.2, true); f.souffle = bas;
  press(s, {}, 125);
  ok(bas < 0.25 && f.souffle === 1, 'dehors, on reprend tout son souffle en deux secondes');
}
{
  // Se retourner en nageant
  const rate = [];
  for (const c of ROSTER) for (const y of [-3, -c.h * 0.62]) {
    const s = mk(c.id);
    const f = pose(s, -4, y);
    const vu = [];
    for (const [k, d] of [['l', -1], ['r', 1], ['l', -1]]) {
      press(s, { [k]: 1 }, 2);
      vu.push(f.facing === d);
      press(s, { [k]: 1 }, 30);
      vu.push(f.vx * d > 1 && f.dansEau);
    }
    if (vu.includes(false)) rate.push(`${c.name} ${y.toFixed(1)} ${vu}`);
  }
  ok(!rate.length, `chacun se retourne aussitôt en nageant, au fond comme à la surface ${rate}`);
  const s = mk();
  let f = pose(s, -4, -3);
  press(s, {}, 4); press(s, { a: 1 }, 2);
  const coup = f.state;
  press(s, { l: 1 }, 3);
  ok(coup === 'attack' && f.state === 'attack' && f.facing === 1, 'pas au milieu d’un coup');
  press(s, { l: 1 }, 60);
  ok(f.facing === -1, 'mais dès qu’il est fini');
  f = pose(s, -4, 6); press(s, { l: 1 }, 6);
  ok(f.facing === 1 && !f.grounded, 'en l’air, rien ne change : on garde son sens');
}
{
  // Respirer à la surface
  const rate = [], temps = [];
  for (const c of ROSTER) {
    const s = mk(c.id);
    let f = pose(s, -4, -c.h * 0.62);
    let mini = 1;
    press(s, {}, 1800, () => { mini = Math.min(mini, f.souffle); });
    if (f.stocks < 3 || mini < 0.95 || !f.dansEau) rate.push(`${c.name} flotte : ${f.stocks} vies, souffle ${mini.toFixed(2)}`);
    f = pose(s, -4, -3);
    press(s, { d: 1 }, 420);
    const bas = f.souffle;
    let n = 0, t = 0;
    const E = press(s, { u: 1, j: 1 }, 130, () => { if (f.tete && t < 1) { n++; t = f.souffle; } });
    // Il remonte, sort la tête, et retrouve tout son air sans sortir de l'eau
    const F = press(s, {}, 130, () => { if (f.tete && t < 1) { n++; t = f.souffle; } });
    temps.push(n / 60 / (1 - bas));
    if (bas > 0.35 || f.souffle < 1 || nb([...E, ...F], 'inspire') < 1 || f.stocks < 3) rate.push(`${c.name} remonte : ${bas.toFixed(2)} puis ${f.souffle.toFixed(2)}, ${nb([...E, ...F], 'inspire')} inspirations`);
  }
  ok(!rate.length, `à la surface, chacun respire : trente secondes à flotter sans se noyer, et après une plongée tout son air revient ${rate.join(' ; ')}`);
  ok(Math.max(...temps) < 2.6, `tout le souffle en ${Math.min(...temps).toFixed(1)} à ${Math.max(...temps).toFixed(1)} s`);
  const s = mk();
  const f = pose(s, -4, -3);
  const E = press(s, { d: 1 }, 330).concat(press(s, { u: 1, j: 1 }, 60), press(s, {}, 90));
  ok(nb(E, 'inspire') === 1 && f.souffle === 1, 'il reprend sa respiration une seule fois, pas à chaque vaguelette');
}
{
  // L'ordi va chercher celui qui flotte sans fin, et sort respirer
  const rien = [], noye = [], gagne = [];
  for (const lv of [1, 2, 3]) for (let g = 0; g < 6; g++) {
    const c = ROSTER[(g * 3 + lv) % ROSTER.length];
    const s = new Sim([{ char: ROSTER[g].id }, { char: c.id }], { stage: 'piscine', seed: g * 17 + lv, stocks: 3 });
    const ai = createAI(lv);
    s.fighters[0].reset(g % 2 ? -4 : 6, -1, 1, false);
    let max = 0, i = 0, dernier = 0;
    for (; i < 60 * 90 && s.fighters[0].stocks === 3 && s.fighters[1].stocks === 3; i++) {
      s.step([NOINPUT, aiInput(ai, s.fighters[1], s)]);
      const p = s.fighters[0].pct;
      if (p > max) { max = p; dernier = i; }
      if (s.events.some((e) => e.type === 'noyade' && e.f === 1)) noye.push(`${c.name} ${lv}`);
    }
    if (max < 20) rien.push(`${c.name} niveau ${lv} : ${max.toFixed(0)} %`);
    if (s.fighters[0].stocks < 3) gagne.push(i / 60);
  }
  ok(!rien.length && !noye.length, `l'ordi frappe un joueur qui flotte sans bouger ${rien} ${noye.length ? `noyés : ${noye}` : ''}`);
  console.log(`     il le met K.-O. ${gagne.length} fois sur 18 en 90 s (${gagne.map((v) => v.toFixed(0)).join(', ')} s)`);
}
{
  const rate = [];
  for (const c of ROSTER) for (const [x, d, y] of [[-11.6, 'l', 2.2], [10.8, 'r', 0.6]]) {
    const s = mk(c.id);
    const f = pose(s, x, -2.4);
    press(s, { u: 1 }, 60); press(s, {}, 4);
    for (let i = 0; i < 120 && !f.grounded && f.state !== 'ledge'; i++) {
      const e = (x < 0 ? -13.8 : 12.4) - f.x - f.vx * 0.15;
      press(s, { l: e < -0.2 ? 1 : 0, r: e > 0.2 ? 1 : 0, j: i % 22 < 18 && f.y < y + 1 ? 1 : 0 });
    }
    press(s, {}, 10); if (f.state === 'ledge') press(s, { [d]: 1 }, 24);
    if (!f.grounded || f.y < y - 0.1) rate.push(`${c.name} ${x} : ${f.x.toFixed(1)}, ${f.y.toFixed(1)}`);
  }
  ok(!rate.length, `du fond, chacun sort de l'eau à gauche et à droite ${rate}`);
}
{
  const rate = [];
  for (const c of ROSTER) {
    const s = mk(c.id);
    const f = pose(s, 13.1, 0.6, true);
    press(s, { d: 1 }, 130);
    const bas = f.y;
    for (let i = 0; i < 400 && f.x > -12.2; i++) press(s, { l: 1 });
    const loin = f.x, sec = f.souffle;
    press(s, { r: 1 }, 12);
    for (let i = 0; i < 400 && f.x < 13; i++) press(s, { r: 1 });
    press(s, {}, 8); press(s, { u: 1 }, 170);
    if (bas !== -10 || loin > -12 || !f.alive || sec < 1 || Math.abs(f.y - 0.6) > 0.05) rate.push(`${c.name} bas ${bas.toFixed(1)}, loin ${loin.toFixed(1)}, souffle ${sec}, retour ${f.x.toFixed(1)} ${f.y.toFixed(1)}`);
  }
  ok(!rate.length, `chacun descend par la trappe, court au sec sous le bassin et remonte par l'échelle ${rate.join(' ; ')}`);
}
{
  const N = +process.argv[2] || 24;
  const E = {}, sf = {};
  let fini = 0, seuls = 0, im = 0, nan = 0, eau = 0, n = 0;
  const longs = [];
  const t0 = performance.now();
  for (let g = 0; g < N; g++) {
    const sim = new Sim(Array.from({ length: g % 3 ? 2 : 4 }, (_, i) => ({ char: ROSTER[(g + i * 3) % ROSTER.length].id })), { stage: 'piscine', seed: g * 31 + 7, items: g % 2 === 0, stocks: 3 });
    const ai = sim.fighters.map((_, i) => createAI(1 + ((g + i) % 3)));
    for (let i = 0; i < 60 * 300 && !sim.over; i++) {
      sim.step(sim.fighters.map((f, k) => aiInput(ai[k], f, sim)));
      im++;
      for (const e of sim.events) { E[e.type] = (E[e.type] || 0) + 1; if (e.type === 'ko' && e.by < 0) seuls++; }
      for (const f of sim.fighters) {
        if (![f.x, f.y, f.vx, f.vy, f.pct].every(Number.isFinite)) nan++;
        if (!f.alive) continue;
        n++;
        if (f.dansEau) eau++;
        if (f.grounded) sf[nom(f.gnd)] = (sf[nom(f.gnd)] || 0) + 1;
      }
    }
    if (sim.over) fini++; else longs.push(g);
  }
  const tot = Object.values(sf).reduce((a, b) => a + b, 0);
  console.log(`     ${N} combats d'ordis : ${fini} finis (pas finis : ${longs}), ${E.ko} K.-O. (${seuls} tout seuls), ${(im / N / 60).toFixed(0)} s de moyenne, ${E.noyade || 0} noyés, ${E.bulle} bulles, ${E.spring} rebonds, ${((100 * eau) / n).toFixed(0)} % dans l'eau, ${((performance.now() - t0) / im).toFixed(3)} ms par image`);
  console.log(`     où ils se tiennent (%) : ${Object.entries(sf).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${((100 * v) / tot).toFixed(0)}`).join(', ')}`);
  ok(fini >= N * 0.9 && !nan && (E.noyade || 0) < N * 0.35, 'les combats d’ordis vont au bout, et ils ne se noient presque jamais');
}
{
  const joue = () => {
    const sim = new Sim([{ char: 'lion' }, { char: 'chat' }], { stage: 'piscine', seed: 77, items: true });
    const ai = [createAI(3), createAI(2)];
    for (let i = 0; i < 2500; i++) sim.step(sim.fighters.map((f, k) => aiInput(ai[k], f, sim)));
    return JSON.stringify(sim.fighters.map((f) => [f.x, f.y, f.pct, f.stocks]));
  };
  ok(joue() === joue(), 'même graine, même combat');
}
ok(JSON.stringify(STAGES) === ref, 'la définition du niveau ne bouge pas');
console.log(bad ? `${bad} raté(s)` : 'Tout est bon');
process.exit(bad ? 1 : 0);
