// Contrôles du monde de Mars : vol, cratères, Martien, soleil, fusée, ordi.
//   node outils/test-mars.mjs [graines]
import { Sim, NOINPUT } from '../js/sim.js';
import { ROSTER } from '../js/roster.js';
import { createAI, aiInput, buildGraph, nextHop } from '../js/ai.js';
import { STAGES } from '../js/stages.js';
import { COUNT } from '../js/mars.js';

let bad = 0;
const ok = (c, m) => {
  console.log(`${c ? 'OK  ' : 'RATÉ'} ${m}`);
  if (!c) bad++;
};
const ref = JSON.stringify(STAGES);
const mk = (a = 'lion', seed = 5, o = {}) => new Sim([{ char: a }, { char: 'ours' }], { stage: 'mars', seed, ...o });
const press = (sim, k = {}, n = 1, each) => {
  const E = [];
  for (let i = 0; i < n; i++) {
    const first = i === 0;
    sim.step([{ ...NOINPUT, ...k, pa: k.a && first ? 1 : 0, pj: k.j && first ? 1 : 0, pl: k.l && first ? 1 : 0, pr: k.r && first ? 1 : 0 }, NOINPUT]);
    E.push(...sim.events.map((e) => ({ ...e })));
    if (each) each(i);
  }
  return E;
};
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
  let plus = 0;
  for (const c of ROSTER) {
    const run = (hold) => {
      const s = mk(c.id);
      const f = s.fighters[0];
      f.reset(4.5, 0, 1, true);
      let top = 0;
      let n = 0;
      let haut = 0;
      press(s, { j: 1 }, hold ? 900 : 8, () => {
        if (f.y > top) { top = f.y; haut = n; }
        if (!f.grounded) n++;
      });
      if (!hold) press(s, {}, 400, () => {
        top = Math.max(top, f.y);
        if (!f.grounded) n++;
      });
      return { top, n, haut, sol: f.grounded };
    };
    const a = run(false);
    const b = run(true);
    if (!(b.top > a.top + 1.5 && b.n > a.n + 100 && b.n - b.haut > 60 && b.sol)) rate.push(`${c.name} ${JSON.stringify([a, b])}`);
    plus += (b.n - a.n) / 60 / ROSTER.length;
  }
  ok(!rate.length, `Saut maintenu : on vole ${plus.toFixed(1)} s de plus, plus haut, puis on redescend jusqu’au sol ${rate.join(' ')}`);
}
{
  const s = mk();
  const f = s.fighters[0];
  let tout = true;
  for (const c of s.mars.D.craters) {
    f.reset(c.x, 0, 1, true);
    let top = 0;
    const E = press(s, {}, 60, () => (top = Math.max(top, f.y)));
    if (!E.some((e) => e.type === 'spring') || Math.abs(top - c.up) > 0.5 || f.pct) tout = false;
  }
  ok(tout, 'les trois cratères font rebondir, à leur hauteur, sans mal');
}
{
  const s = mk();
  const f = s.fighters[0];
  let E = [];
  const M = s.mars.D.martian;
  f.reset(-3, 0, 1, true);
  E = press(s, { r: 1 }, 45);
  ok(E.filter((e) => e.type === 'prick').length === 1 && f.pct === M.dmg && f.x < M.x, `s’approcher du Martien : une piqûre, ${f.pct} %, renvoyé en arrière`);
  const s2 = mk();
  s2.fighters[0].reset(M.x - M.hw - 1.2, 0, 1, true);
  ok(!press(s2, {}, 200).some((e) => e.type === 'prick'), 'à distance, il ne pique pas');
  const s3 = mk();
  s3.fighters[0].reset(M.x, 5.1, 1, true);
  ok(!press(s3, {}, 200).some((e) => e.type === 'prick'), 'sur la plaque au-dessus de sa tête, il ne pique pas');
}
{
  const s = mk();
  const f = s.fighters[0];
  const S = s.mars.D.sun;
  f.reset(S.x + S.burn - 0.5, S.y - 1, -1, false);
  const E = press(s, {}, 120);
  ok(E.filter((e) => e.type === 'burn').length === 1 && f.pct === S.dmg && f.stocks === 3 && f.x > S.x + S.burn, 'le soleil brûle une fois et repousse vers le niveau');
}
{
  const go = (c, dx, y, ground) => {
    const s = mk(c, 9);
    const f = s.fighters[0];
    s.fighters[1].reset(-7, 0, 1, true);
    s.mars.rocket.t = 1;
    const E = press(s, {}, COUNT - 1);
    f.reset(10.8 + dx, y, 1, ground);
    return { s, f, E };
  };
  const rate = [];
  for (const c of ROSTER) {
    for (const [dx, y] of [[-1.4, 0], [1.4, 0], [0, 6.2]]) {
      const a = go(c.id, dx, y, true);
      if (a.E.filter((e) => e.type === 'rwarn').length !== 3) rate.push('compte à rebours');
      press(a.s, {}, 60);
      if (a.f.y < y + 1.2) rate.push(`${c.name} pas emporté (${dx})`);
      press(a.s, {}, 260);
      if (a.f.stocks !== 2) rate.push(`${c.name} garde sa vie (${dx}) ${a.f.stocks}`);
      const b = go(c.id, dx, y, true);
      press(b.s, {}, 60);
      press(b.s, { l: 1, j: 1 }, 12);
      press(b.s, {}, 400);
      if (b.f.stocks !== 3) rate.push(`${c.name} saute et meurt (${dx})`);
    }
    const d = go(c.id, -3, 0, true);
    press(d.s, {}, 200);
    if (d.f.y > 0.1 || d.f.stocks !== 3) rate.push(`${c.name} emporté de trop loin`);
  }
  ok(!rate.length, `fusée : elle emporte dessus et à côté ; rester coûte une vie, sauter sauve ${rate.slice(0, 5).join(', ')}`);
  const s = mk('lion', 3);
  let vols = 0;
  let retours = 0;
  const quand = [];
  for (let i = 0; i < 60 * 240; i++) {
    for (const f of s.fighters) f.reset(-7 + f.idx * 0.9, 0, 1, true);
    for (const e of press(s)) {
      if (e.type === 'rgo') { vols++; quand.push(s.frame / 60); }
      if (e.type === 'rback') retours++;
    }
    const R = s.mars.rocket;
    if (R.mode === 'ok' && (R.s.y !== 6.2 || R.s.off || R.up !== 0)) ok(false, 'la fusée ne se repose pas à sa place');
  }
  ok(vols >= 6 && vols <= 12 && vols - retours <= 1, `elle décolle ${vols} fois en 4 minutes (${quand.map((q) => q.toFixed(0)).join(', ')} s) et revient`);
}
{
  const run = () => {
    const sim = mk('renard', 99, { items: true });
    const ai = [createAI(3), createAI(3)];
    for (let i = 0; i < 4000 && !sim.over; i++) sim.step(sim.fighters.map((f, k) => aiInput(ai[k], f, sim)));
    return sim.fighters.map((f) => [f.x, f.y, f.pct, f.stocks]).join('|');
  };
  ok(run() === run(), 'même graine, même combat');
}
{
  const G = Number(process.argv[2]) || 2;
  let n = 0, fini = 0, t = 0, long = 0;
  const C = {};
  const W = {};
  const J = {};
  for (const items of [false, true]) for (const a of ROSTER) for (const b of ROSTER) for (let g = 0; g < G; g++) {
    const sim = new Sim([{ char: a.id }, { char: b.id }], { stage: 'mars', seed: g * 31 + 7, items });
    const niv = 1 + (g % 3 === 0 ? 2 : g % 3);
    const ai = [createAI(niv), createAI(niv)];
    while (!sim.over && sim.frame < 21600) {
      sim.step(sim.fighters.map((f, i) => aiInput(ai[i], f, sim)));
      for (const e of sim.events) C[e.type] = (C[e.type] || 0) + 1;
      for (const f of sim.fighters) {
        if (!Number.isFinite(f.x + f.y + f.pct) || Math.abs(f.x) > 1000) throw new Error(`position folle ${a.id}/${b.id}/${g}`);
        if (f.alive && f.grounded && f.ground.off) C.vide = (C.vide || 0) + 1;
      }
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
  ok(!C.vide, 'personne ne tient debout sur une fusée partie');
  console.log('     par combat : ' + ['spring', 'prick', 'burn', 'rgo', 'ride', 'ko'].map((k) => `${k} ${((C[k] || 0) / n).toFixed(1)}`).join(', '));
  console.log('     victoires : ' + Object.keys(J).map((k) => `${k} ${Math.round((100 * (W[k] || 0)) / J[k])} %`).join(', '));
}
ok(JSON.stringify(STAGES) === ref, 'la description des niveaux n’a pas été abîmée');
console.log(bad ? `\n${bad} raté(s)` : '\nTout est bon');
process.exit(bad ? 1 : 0);
