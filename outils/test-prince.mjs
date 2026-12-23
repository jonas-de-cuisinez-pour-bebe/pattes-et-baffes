// Contrôles de la Planète du Petit Prince : gravité ronde, tour complet, coups par-dessus la couture,
// commandes la tête en bas, météorites, nuage violet, lave, baobabs, objets, ordi.
//   node outils/test-prince.mjs [graines]
import { Sim, NOINPUT } from '../js/sim.js';
import { ROSTER } from '../js/roster.js';
import { createAI, aiInput } from '../js/ai.js';
import { STAGES } from '../js/stages.js';
import { addItem } from '../js/items.js';
import { polar, steer, BLOW } from '../js/ronde.js';

let bad = 0;
const ok = (c, m) => {
  console.log(`${c ? 'OK  ' : 'RATÉ'} ${m}`);
  if (!c) bad++;
};
const ref = JSON.stringify(STAGES);
const mk = (a = 'lion', b = 'ours', seed = 5, o = {}) => new Sim([{ char: a }, { char: b }], { stage: 'prince', seed, ...o });
const calm = (a, b) => {
  const sim = mk(a, b);
  sim.ronde.meteorT = sim.ronde.baobabT = 1e9;
  held = {};
  return sim;
};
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
const W0 = mk().ronde;
const { R, P, D } = W0;
const libre = 16; // du plat, presque tout en bas
{
  // Le tour à pied, dans les deux sens (sans les dangers), pieds au sol, sans saut de position à l'écran
  for (const k of ['r', 'l']) {
    const sim = calm();
    sim.ronde.touch = () => {};
    sim.fighters[1].reset(0, 60, 1, false);
    const f = sim.fighters[0];
    let tour = 0;
    let saut = 0;
    let n = 0;
    while (Math.abs(tour) < P && n++ < 2000) {
      sim.fighters[1].y = 60;
      const x = f.x;
      const [X, Y] = polar(R, f.x, f.y);
      press(sim, { [k]: 1 });
      tour += sim.nx(f.x, x) - x;
      const [X2, Y2] = polar(R, f.x, f.y);
      saut = Math.max(saut, Math.hypot(X2 - X, Y2 - Y));
      if (!f.grounded) saut = 99;
    }
    ok(Math.abs(tour) >= P && saut < 0.45, `tour complet à pied vers la ${k === 'r' ? 'droite' : 'gauche'} en ${(n / 60).toFixed(1)} s`);
  }
}
{
  // La gravité tire vers le centre partout : un saut identique en haut, sur le côté et en bas
  const alt = [];
  const air = [];
  for (const x of [8.5, 14, P / 2 - 0.1, -17]) {
    const sim = calm();
    const f = sim.fighters[0];
    f.reset(x, 0, 1, true);
    sim.fighters[1].reset(3, 0, 1, true);
    let m = 0;
    let n = 0;
    press(sim, { j: 1 }, 6);
    while (!f.grounded && n++ < 400) {
      press(sim, { j: 1 });
      m = Math.max(m, f.y);
    }
    alt.push(m);
    air.push(n);
  }
  ok(Math.max(...alt) - Math.min(...alt) < 1e-6, `même saut tout autour : ${alt[0].toFixed(1)} m, ${(air[0] / 60).toFixed(2)} s en l’air`);
  const a = new Sim([{ char: 'lion' }, { char: 'ours' }], { stage: 'arene' });
  let n = 0;
  held = {};
  press(a, { j: 1 }, 6);
  while (!a.fighters[0].grounded && n++ < 400) press(a, { j: 1 });
  ok(air[0] > n * 1.2, `on flotte plus longtemps que dans l’arène (${(n / 60).toFixed(2)} s)`);
}
{
  // On ne s'éjecte jamais tout seul, même en sautant tant qu'on peut
  let haut = 0;
  let morts = 0;
  for (const c of ROSTER) {
    const sim = calm(c.id);
    sim.fighters[1].reset(3, 0, 1, true);
    const f = sim.fighters[0];
    f.reset(libre, 0, 1, true);
    for (let i = 0; i < 700; i++) {
      press(sim, { j: i % 26 < 20 ? 1 : 0, r: 1, u: i % 90 > 60 ? 1 : 0, a: i % 90 > 60 && i % 9 === 0 ? 1 : 0 });
      haut = Math.max(haut, f.y);
    }
    if (f.stocks < 3) morts++;
  }
  ok(!morts, `personne ne s’envole tout seul (au plus haut ${haut.toFixed(1)} m)`);
}
{
  // Un coup fait mal partout, y compris de part et d'autre de la couture, et pousse du bon côté
  const non = [];
  for (const c of ROSTER) for (const x of [9, P / 2 - 0.4, -P / 2 + 0.3]) for (const s of [1, -1]) {
    const sim = calm(c.id, 'lion');
    const [f, t] = sim.fighters;
    f.reset(x, 0, s, true);
    t.reset(x + s * 0.95, 0, -s, true);
    sim.ronde.wrap();
    press(sim, { [s > 0 ? 'r' : 'l']: 1, a: 1 }, 2);
    press(sim, {}, 45);
    const d = (sim.nx(t.x, f.x) - f.x) * s;
    if (!(t.pct > 0 && d > 0.6)) non.push(`${c.name} ${x.toFixed(1)} ${s} ${t.pct} ${d.toFixed(1)}`);
  }
  ok(!non.length, `les coups portent tout autour de la planète ${non.slice(0, 4).join(', ')}`);
}
{
  // Gros coup de côté : on part tout droit dans l'espace ; petit pourcentage : on retombe
  const go = (pct, kb) => {
    const sim = calm();
    const t = sim.fighters[1];
    t.reset(13, 0, 1, true);
    t.pct = pct;
    sim.itemHit(t, { dmg: 10, ang: 40, bkb: kb, kbg: 100, by: 0, kind: 'x', x: 13, y: 1 });
    const v = t.stocks;
    for (let i = 0; i < 300; i++) sim.step([NOINPUT, NOINPUT]);
    return v - t.stocks;
  };
  ok(go(150, 40) === 1 && go(10, 30) === 0, 'un gros coup envoie dans l’espace, un petit non');
}
{
  // Commandes : à l'écran, Droite va à droite, en haut comme en bas ; et on garde le sens sans lâcher
  const non = [];
  for (const x of [8.5, 13.5, 17, P / 2 - 0.05, -17.5]) for (const k of ['r', 'l']) {
    const sim = calm();
    sim.fighters[1].reset(3, 0, 1, true);
    const f = sim.fighters[0];
    f.reset(x, 0, 1, true);
    const mem = {};
    const X = polar(R, f.x, f.y)[0];
    for (let i = 0; i < 14; i++) sim.step([steer(mem, f, { ...NOINPUT, [k]: 1 }, R), NOINPUT]);
    const dx = polar(R, f.x, f.y)[0] - X;
    if (Math.abs(Math.cos(x / R)) > 0.4 && Math.sign(dx) !== (k === 'r' ? 1 : -1)) non.push(`${x} ${k}`);
  }
  ok(!non.length, `Gauche et Droite suivent l’écran ${non.join(', ')}`);
  const sim = calm();
  sim.ronde.touch = () => {};
  sim.fighters[1].reset(0, 60, 1, false);
  const f = sim.fighters[0];
  const mem = {};
  let tour = 0;
  for (let i = 0; i < 420; i++) {
    sim.fighters[1].y = 60;
    const x = f.x;
    sim.step([steer(mem, f, { ...NOINPUT, r: 1 }, R), NOINPUT]);
    tour += sim.nx(f.x, x) - x;
  }
  ok(tour > P, `Droite tenue : on fait le tour sans demi-tour (${(tour / P).toFixed(1)} tours en 7 s)`);
}
{
  // Le nuage violet empoisonne, et chacun ressort du trou
  const non = [];
  let pct = 0;
  for (const c of ROSTER) {
    const sim = calm(c.id);
    const f = sim.fighters[0];
    f.reset(D.hole.x + 2.6, 0, -1, true);
    let n = 0;
    while (sim.fighters[0].poisonT <= 0 && n++ < 100) press(sim, { l: 1 });
    const fond = n < 100;
    press(sim, { l: 1 }, 2);
    for (let i = 0; i < 50; i++) press(sim, { r: 1, j: i % 20 < 12 ? 1 : 0 });
    for (let i = 0; i < 70; i++) press(sim, {});
    pct = Math.max(pct, f.pct);
    if (!fond || f.pct < 5 || f.y < -0.1 || f.stocks < 3) non.push(c.name);
  }
  ok(!non.length, `le trou empoisonne, et l’on en ressort (au plus ${pct.toFixed(0)} %) ${non.join(', ')}`);
  const sim = calm();
  sim.fighters[0].reset(D.hole.x, W0.ground(D.hole.x), 1, true);
  press(sim, {}, 300);
  ok(sim.fighters[0].pct > 12 && sim.fighters[0].pct < 40, `y rester cinq secondes coûte ${sim.fighters[0].pct.toFixed(0)} %`);
}
{
  // La lave brûle les fesses, sans piège
  const non = [];
  for (const c of ROSTER) for (const L of D.lavas) for (const s of [1, -1]) {
    const sim = calm(c.id);
    const f = sim.fighters[0];
    f.reset(L.x - s * 1.5, 0, s, true);
    let b = 0;
    for (let i = 0; i < 150; i++) {
      press(sim, i < 16 ? { [s > 0 ? 'r' : 'l']: 1 } : {});
      b += sim.events.filter((e) => e.type === 'burn').length;
    }
    if (b < 1 || b > 2 || f.stocks < 3 || !f.grounded) non.push(`${c.name} ${L.x} ${s} (${b})`);
  }
  ok(!non.length, `les trois cratères brûlent les fesses, et l’on s’en sort ${non.slice(0, 5).join(', ')}`);
}
{
  // Baobab : inoffensif en poussant, il explose puis disparaît
  const sim = calm();
  const [f, o] = sim.fighters;
  f.reset(libre, 0, 1, true);
  o.reset(8.5, 0, 1, true);
  sim.ronde.baobabs.push({ id: 1, x: libre - 1, t: 0 });
  press(sim, {}, BLOW - 2);
  ok(f.pct === 0 && sim.ronde.baobabs.length === 1, 'le baobab pousse sans faire de mal');
  press(sim, {}, 3);
  ok(f.pct >= 13 && o.pct === 0 && !sim.ronde.baobabs.length, `il explose (${f.pct} %), épargne ceux qui sont loin, et disparaît`);
}
{
  // Fréquences sur deux minutes, et météorites
  const sim = mk('lion', 'ours', 11);
  const C = {};
  let max = 0;
  let mal = 0;
  for (let i = 0; i < 7200; i++) {
    for (const f of sim.fighters) {
      f.stocks = 3;
      f.pct = 0;
    }
    press(sim, {});
    for (const e of sim.events) {
      C[e.type] = (C[e.type] || 0) + 1;
      if (e.type === 'hit' && e.item === 'meteor') mal++;
    }
    max = Math.max(max, sim.ronde.baobabs.length);
    if (sim.ronde.baobabs.some((b) => !sim.ronde.flat(b.x, 0.8))) max = 99;
  }
  ok(C.meteor > 15 && C.meteor < 60 && mal > 0, `en 2 minutes : ${C.meteor} météorites, ${mal} qui touchent quelqu’un`);
  ok(C.sprout >= 12 && C.bboom >= 11 && max <= 3, `${C.sprout} baobabs, jamais plus de 3 à la fois, jamais sur un piège`);
}
{
  // Objets : ils tombent sur du plat, se ramassent et se lancent autour de la couture
  let pose = 0;
  for (let s = 0; s < 40; s++) {
    const sim = mk('lion', 'ours', s, { items: true });
    sim.ronde.meteorT = sim.ronde.baobabT = 1e9;
    for (let i = 0; i < 400; i++) press(sim, {});
    const it = sim.items.find((q) => q.state === 'ground');
    if (it && sim.ronde.flat(it.x, 0) && Math.abs(it.y - it.r) < 1e-9 && Math.abs(it.x) <= P / 2) pose++;
  }
  ok(pose >= 36, `les objets se posent sur du plat (${pose}/40)`);
  const sim = calm();
  const [f, t] = sim.fighters;
  f.reset(P / 2 - 1, 0, 1, true);
  t.reset(-P / 2 + 1.2, 0, -1, true);
  addItem(sim, 'bat', P / 2 - 0.9, 0.22, 'ground', 0);
  press(sim, { a: 1 }, 1);
  press(sim, {}, 12);
  const pris = f.item && f.item.kind === 'bat';
  press(sim, { t: 1 }, 1);
  press(sim, {}, 30);
  ok(pris && t.pct > 5, 'on ramasse et on lance par-dessus la couture');
}
{
  const run = () => {
    const sim = mk('renard', 'chat', 99, { items: true });
    const ai = [createAI(3), createAI(3)];
    for (let i = 0; i < 3000 && !sim.over; i++) sim.step(sim.fighters.map((f, k) => aiInput(ai[k], f, sim)));
    return sim.fighters.map((f) => [f.x, f.y, f.pct, f.stocks]).join('|');
  };
  ok(run() === run(), 'même graine, même combat');
}
{
  const G = Number(process.argv[2]) || 2;
  let n = 0;
  let fini = 0;
  let t = 0;
  let calme = 0;
  let bas = 0;
  let im = 0;
  const C = {};
  for (const lv of [1, 3]) for (const items of [false, true]) for (const a of ROSTER) for (const b of ROSTER) for (let g = 0; g < G; g++) {
    const sim = mk(a.id, b.id, g * 31 + 7, { items });
    const ai = [createAI(lv), createAI(lv)];
    let last = 0;
    while (!sim.over && sim.frame < 21600) {
      sim.step(sim.fighters.map((f, i) => aiInput(ai[i], f, sim)));
      for (const e of sim.events) {
        const k = e.type === 'hit' && (e.item === 'meteor' || e.item === 'baobab') ? e.item + '!' : e.type;
        C[k] = (C[k] || 0) + 1;
        if (e.type === 'hit') {
          calme = Math.max(calme, sim.frame - last);
          last = sim.frame;
        }
      }
      for (const f of sim.fighters) {
        if (!Number.isFinite(f.x + f.y + f.pct)) throw new Error(`position folle ${a.id}/${b.id}/${g}`);
        if (f.y < sim.ronde.ground(f.x) - 1e-6 && f.alive) C.dessous = (C.dessous || 0) + 1;
        if (f.alive) {
          im++;
          if (Math.cos(f.x / R) < 0) bas++;
        }
      }
    }
    n++;
    if (sim.over) fini++;
    t += sim.frame / 60;
  }
  ok(fini === n, `${fini}/${n} combats finis, ${(t / n).toFixed(0)} s en moyenne`);
  ok(calme < 60 * 45, `jamais plus de ${(calme / 60).toFixed(0)} s sans un coup`);
  ok(!C.dessous, `personne sous le sol ${C.dessous || ''}`);
  console.log(`     la tête en bas ${((100 * bas) / im).toFixed(0)} % du temps ; par combat : ` + ['meteor', 'meteor!', 'baobab!', 'burn', 'poison', 'ko'].map((k) => `${k} ${((C[k] || 0) / n).toFixed(1)}`).join(', '));
}
ok(JSON.stringify(STAGES) === ref, 'la description des niveaux n’a pas été abîmée');
console.log(bad ? `\n${bad} raté(s)` : '\nTout est bon');
process.exit(bad ? 1 : 0);
