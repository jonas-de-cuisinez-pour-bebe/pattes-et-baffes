// Contrôles de la jungle : lianes, clôture, fleur, sables mouvants, singe, hérisson, ordi.
//   node outils/test-jungle.mjs [graines]
import { Sim, NOINPUT } from '../js/sim.js';
import { ROSTER } from '../js/roster.js';
import { createAI, aiInput, buildGraph, nextHop } from '../js/ai.js';
import { STAGES } from '../js/stages.js';
import { SINK } from '../js/jungle.js';

let bad = 0;
const ok = (c, m) => {
  console.log(`${c ? 'OK  ' : 'RATÉ'} ${m}`);
  if (!c) bad++;
};
const ref = JSON.stringify(STAGES);
// calme : le singe ne lance rien, pour contrôler le reste
const mk = (a = 'lion', calme = true, seed = 5, o = {}) => {
  const s = new Sim([{ char: a }, { char: 'ours' }], { stage: 'jungle', seed, ...o });
  if (calme) s.jungle.clock = 1e9;
  return s;
};
const press = (sim, k = {}, n = 1, each) => {
  const E = [];
  for (let i = 0; i < n; i++) {
    const p = i === 0 ? 1 : 0;
    sim.step([{ ...NOINPUT, ...k, pa: k.a && p, pj: k.j && p, pl: k.l && p, pr: k.r && p, pd: k.d && p, pu: k.u && p }, NOINPUT]);
    E.push(...sim.events.map((e) => ({ ...e })));
    if (each && each(i) === false) break;
  }
  return E;
};
const has = (E, t) => E.filter((e) => e.type === t).length;
{
  const non = [];
  const T = mk().stage;
  for (const c of ROSTER) {
    const adj = buildGraph(T, c);
    for (const a of T.surf) for (const b of T.surf) if (a !== b && nextHop(adj, a.i, b.i) < 0) non.push(`${c.name} ${a.y}>${b.y}`);
  }
  ok(!non.length, `chaque animal va de partout à partout ${non.join(', ')}`);
}
{
  const rate = [];
  let haut = 0;
  for (const c of ROSTER) {
    const s = mk(c.id);
    const f = s.fighters[0];
    f.reset(-14.5, 14, 1, false);
    let top = 0;
    const E = press(s, {}, 90, () => { top = Math.max(top, f.y); });
    if (!has(E, 'spring') || f.pct || top < 20) rate.push(`${c.name} ${top.toFixed(1)}`);
    // Tout en haut, on garde ses sauts : le pire cas ne doit pas coûter une vie
    f.reset(-14.5, 14, 1, false);
    let vu = 0;
    for (let k = 0; k < 900; k++) {
      const up = f.y > 12.4 && f.vy < 0.5 && f.vy > -3;
      s.step([{ ...NOINPUT, j: 1, u: 1, pj: up && k % 8 === 0 ? 1 : 0, pa: up && k % 8 === 4 ? 1 : 0, a: 1 }, NOINPUT]);
      vu = Math.max(vu, f.y);
      if (Math.abs(f.x + 14.5) > 1) f.x = -14.5;
    }
    haut = Math.max(haut, vu);
    if (f.stocks !== 3) rate.push(`${c.name} perd une vie à ${vu.toFixed(1)}`);
  }
  ok(!rate.length, `la fleur envoie très haut (jusqu’à ${haut.toFixed(1)}) sans jamais coûter une vie ${rate.join(', ')}`);
}
{
  const rate = [];
  for (const c of ROSTER) {
    const s = mk(c.id);
    const f = s.fighters[0];
    f.reset(-13, 0, 1, true);
    let fige = 0;
    let x0 = 0;
    const E = press(s, { r: 1 }, 70, () => { if (f.hitlag > 0) fige++; x0 = f.y; });
    if (has(E, 'zap') !== 1 || f.pct !== 7 || fige < 20 || f.stocks !== 3) rate.push(`${c.name} ${has(E, 'zap')} ${f.pct} ${fige} ${x0}`);
    // Tombé au milieu, on peut toujours en ressortir : chaque décharge renvoie assez haut pour une liane
    f.reset(-9, 2, 1, false);
    const G = press(s, {}, 400, () => f.state !== 'vine');
    if (!has(G, 'vine')) rate.push(`${c.name} n’attrape rien`);
  }
  ok(!rate.length, `la clôture électrocute : figé un tiers de seconde, 7 %, puis renvoyé vers les lianes ${rate.join(', ')}`);
}
{
  const rate = [];
  for (const c of ROSTER) {
    const s = mk(c.id);
    const f = s.fighters[0];
    f.reset(-12.5, 3.4, 1, true); // depuis la branche du bas : sans les lianes, on tombe dans la clôture
    // Un enfant qui tient Droite et appuie sur Saut quand la liane part vers la droite
    const seen = new Set();
    let mal = 0;
    let bloc = false;
    let prev = 0;
    for (let k = 0; k < 900 && !bloc; k++) {
      const v = s.jungle.vines[f.vine];
      const on = f.state === 'vine';
      if (on) seen.add(f.vine);
      const want = f.grounded ? f.x > -11.7 : on ? v.w > 0.6 && v.a > 0.05 : f.vy < 0 && f.jumpsLeft > 0 && f.y < 6;
      const j = want && !prev ? 1 : 0;
      prev = j;
      s.step([{ ...NOINPUT, r: 1, j, pj: j }, NOINPUT]);
      mal += has(s.events, 'zap');
      bloc = f.grounded && f.x > -5.4 && f.y > 6.9; // sur le bloc, ou plus loin encore
    }
    if (!bloc || !seen.size) rate.push(`${c.name} ${[...seen]} ${mal} en ${f.x.toFixed(1)},${f.y.toFixed(1)}`);
  }
  ok(!rate.length, `de l’arbre au bloc de terre par les lianes, en tenant Droite et en sautant au bon moment ${rate.join(' | ')}`);
}
{
  const s = mk();
  const f = s.fighters[0];
  f.reset(-9, 3, 1, false);
  press(s, {}, 20);
  const pris = f.state === 'vine';
  const y0 = f.y;
  press(s, { u: 1 }, 40);
  const monte = f.y > y0 + 1.5;
  let amp = 0;
  press(s, { r: 1 }, 120, () => { amp = Math.max(amp, Math.abs(s.jungle.vines[1].a)); });
  press(s, { a: 1 }, 3);
  const frappe = f.state === 'attack';
  f.reset(-9, 3, 1, false);
  press(s, {}, 20);
  press(s, { d: 1 }, 60);
  ok(pris && monte && amp > 0.4 && frappe && f.state !== 'vine', 'sur une liane : Haut grimpe, les côtés balancent, Frappe frappe, Bas lâche en bas');
}
{
  const rate = [];
  let temps = 0;
  for (const c of ROSTER) {
    const s = mk(c.id);
    const f = s.fighters[0];
    f.reset(5.7, 0, 1, true);
    let n = 0;
    press(s, {}, 400, () => { n++; return f.stocks === 3; });
    temps = n / 60;
    if (f.stocks !== 2 || n < SINK - 5 || n > SINK + 5) rate.push(`${c.name} ${n}`);
    for (const [from, k] of [[2, { r: 1 }], [9.4, { l: 1 }]]) {
      const q = mk(c.id);
      const g = q.fighters[0];
      g.reset(from, 0, 1, true);
      press(q, k, 300, () => g.x > 1.8 && g.x < 9.6);
      if (g.stocks !== 3) rate.push(`${c.name} avalé en marchant tout droit`);
    }
    // Presque avalé, on peut encore sauter dehors
    const q = mk(c.id);
    const g = q.fighters[0];
    g.reset(5.7, 0, 1, true);
    press(q, {}, SINK - 25);
    press(q, { j: 1, r: 1 }, 20);
    press(q, { r: 1 }, 1);
    for (let i = 0; i < 6 && g.x < 9.6; i++) { press(q, { j: 1, r: 1 }, 20, () => g.x < 9.6); press(q, { r: 1 }, 8, () => g.x < 9.6); }
    if (g.stocks !== 3 || g.x < 8) rate.push(`${c.name} ne s’en sort pas (${g.stocks}, ${g.x.toFixed(1)})`);
  }
  ok(!rate.length, `sables mouvants : immobile, on est avalé en ${temps.toFixed(1)} s ; en marchant ou en sautant, on passe ${rate.join(', ')}`);
}
{
  const s = mk('lion', false);
  const quand = [];
  for (let i = 0; i < 60 * 31; i++) {
    s.fighters.forEach((f, k) => f.reset(-15 + k, 0, 1, true));
    for (const e of press(s)) if (e.type === 'toss') quand.push(s.frame);
  }
  const salves = quand.filter((q, i) => i % 2 === 0);
  ok(quand.length === 20 && salves.every((q, i) => !i || q - salves[i - 1] === 180), `le singe lance 2 noix toutes les 3 secondes (${quand.length} en 30 s)`);
  let touche = 0, brise = 0, max = 0, trop = 0;
  for (let g = 0; g < 12; g++) {
    const q = mk('lion', false, g);
    const f = q.fighters[0];
    f.reset(7, 7, 1, true);
    q.fighters[1].reset(-3.4, 7, 1, true);
    const E = press(q, {}, 720);
    touche += E.filter((e) => e.type === 'hit' && e.item === 'coco').length;
    brise += has(E, 'crack');
    max = Math.max(max, ...E.filter((e) => e.type === 'hit').map((e) => e.dmg));
    if (q.jungle.cocos.length > 4) trop++;
  }
  ok(touche > 8 && touche < 90 && brise > touche && max === 5 && !trop, `les noix font 5 % et se cassent (${touche} touchent des immobiles sur ${12 * 8})`);
}
{
  const rate = [];
  for (const c of ROSTER) for (const [x, k, s0] of [[5.5, { l: 1 }, 1], [1.3, { r: 1 }, -1]]) {
    const s = mk(c.id);
    const f = s.fighters[0];
    f.reset(x, 7, -s0, true);
    const E = press(s, k, 60, () => f.burnT === 0);
    if (has(E, 'prick') !== 1 || f.pct !== 5) rate.push(`${c.name} ${x} ${f.pct}`);
  }
  const s = mk();
  s.fighters[0].reset(6, 7, 1, true);
  ok(!rate.length && !has(press(s, {}, 300), 'prick'), `le hérisson pique les fesses (5 %) quand on le touche, pas à distance ${rate.join(', ')}`);
}
{
  const run = () => {
    const sim = mk('renard', false, 99, { items: true });
    const ai = [createAI(3), createAI(3)];
    for (let i = 0; i < 4000 && !sim.over; i++) sim.step(sim.fighters.map((f, k) => aiInput(ai[k], f, sim)));
    return sim.fighters.map((f) => [f.x, f.y, f.pct, f.stocks]).join('|');
  };
  ok(run() === run(), 'même graine, même combat');
}
{
  const G = Number(process.argv[2]) || 2;
  let n = 0, fini = 0, t = 0, long = 0;
  const C = {}, W = {}, J = {}, K = {};
  for (const items of [false, true]) for (const a of ROSTER) for (const b of ROSTER) for (let g = 0; g < G; g++) {
    const sim = new Sim([{ char: a.id }, { char: b.id }], { stage: 'jungle', seed: g * 31 + 7, items });
    const niv = 1 + (g % 3 === 0 ? 2 : g % 3);
    const ai = [createAI(niv), createAI(niv)];
    while (!sim.over && sim.frame < 21600) {
      sim.step(sim.fighters.map((f, i) => aiInput(ai[i], f, sim)));
      for (const e of sim.events) {
        C[e.type] = (C[e.type] || 0) + 1;
        if (e.type === 'hit' && e.item === 'coco') C.coco = (C.coco || 0) + 1;
        if (e.type === 'ko') K[e.side + (e.by < 0 ? '-seul' : '')] = (K[e.side + (e.by < 0 ? '-seul' : '')] || 0) + 1;
      }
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
  ok(fini >= n * 0.98, `${fini}/${n} combats finis, ${(t / n).toFixed(0)} s en moyenne, ${long.toFixed(0)} s au plus`);
  console.log('     par combat : ' + ['hit', 'spring', 'zap', 'vine', 'sand', 'swallow', 'coco', 'prick', 'ko'].map((k) => `${k} ${((C[k] || 0) / n).toFixed(1)}`).join(', '));
  console.log('     sorties : ' + JSON.stringify(K));
  console.log('     victoires : ' + Object.keys(J).map((k) => `${k} ${Math.round((100 * (W[k] || 0)) / J[k])} %`).join(', '));
}
ok(JSON.stringify(STAGES) === ref, 'la description des niveaux n’a pas été abîmée');
console.log(bad ? `\n${bad} raté(s)` : '\nTout est bon');
process.exit(bad ? 1 : 0);
