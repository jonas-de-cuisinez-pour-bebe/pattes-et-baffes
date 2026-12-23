// Contrôles du Volcan : échelle, lave, champignons, plafond, et comment l'ordi s'en sert.
//   node outils/test-volcan.mjs [graines]
import { Sim, NOINPUT } from '../js/sim.js';
import { ROSTER } from '../js/roster.js';
import { createAI, aiInput } from '../js/ai.js';
import { mushAt, craterLava, MUSH_T, Tide, stageById } from '../js/stages.js';

let bad = 0;
const ok = (c, m) => {
  console.log(`${c ? 'OK  ' : 'RATÉ'} ${m}`);
  if (!c) bad++;
};
const mk = (a = 'lion', items = false) => new Sim([{ char: a }, { char: 'ours' }], { stage: 'volcan', seed: 5, items });
// Appuie sur des touches pendant n images (la première image compte comme un appui)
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
const UP = { u: 1, j: 1 }; // au clavier, Haut est aussi la touche de saut
const put = (f, x, y, si = -1) => {
  f.reset(x, y, 1, si >= 0);
  held = {};
};
const surf = (sim, x, y) => sim.surfaceAt(x, y);

{
  // Le cas vécu : on court hors du bord, on lâche, la lave brûle ; on doit pouvoir revenir
  const lost = ROSTER.filter((c) => {
    const sim = mk(c.id);
    const f = sim.fighters[0];
    put(f, -9.1, 1.6, surf(sim, -9.1, 1.6));
    press(sim, { l: 1 }, 45);
    press(sim, {}, 60);
    for (let k = 0; k < 300 && !(f.grounded && f.y > 0); k++) press(sim, { r: 1 });
    return f.stocks < 3 || !f.grounded;
  }).map((c) => c.name);
  ok(!lost.length, `brûlé en courant hors du bord, chaque animal peut revenir${lost.length ? ' sauf ' + lost.join(', ') : ''}`);
}

{
  const sim = mk();
  const f = sim.fighters[0];
  put(f, -0.8, 3.6, surf(sim, -0.8, 3.6));
  press(sim, UP, 4);
  ok(f.state === 'ladder', 'à côté de l’échelle, Haut l’attrape au lieu de sauter');
  press(sim, UP, 90);
  ok(f.grounded && f.y === 10, 'Haut maintenu : arrivé debout sur la planche du haut');
  press(sim, {}, 5);
  press(sim, { d: 1 }, 30);
  ok(f.state === 'ladder' && f.y < 9.5, 'tout en haut, Bas redescend par l’échelle');
  const y = f.y;
  press(sim, {}, 30);
  ok(f.state === 'ladder' && f.y === y, 'sans toucher à rien, on reste accroché');
  press(sim, { a: 1 }, 2);
  ok(f.state === 'attack' && !f.ladder, 'Frappe : l’échelle est lâchée et le coup part');
  put(f, 0.4, 7);
  press(sim, UP, 2);
  ok(f.state === 'ladder', 'en l’air à côté de l’échelle, Haut l’attrape');
  press(sim, { r: 1 }, 1);
  ok(f.state === 'air' && f.vx > 0, 'Droite seule : on quitte l’échelle de ce côté');
  put(f, 0, 6);
  press(sim, UP, 2);
  sim.itemHit(f, { dmg: 8, ang: 45, bkb: 40, kbg: 50, by: 1, kind: 'pie', x: 0, y: 6 });
  press(sim, {}, 12);
  ok(f.state !== 'ladder', 'un coup reçu fait lâcher l’échelle');
}
{
  // La lave : dehors et dans le cratère, dans tous les états
  const sim = mk();
  const f = sim.fighters[0];
  put(f, -14, 0);
  let top = -9;
  for (let k = 0; k < 90; k++) top = Math.max(top, press(sim, {}).y);
  ok(f.pct >= 6 && f.alive && top > 5, `la lave brûle (${f.pct} %) et fait sauter jusqu’à ${top.toFixed(1)}`);
  while (Math.abs(craterLava(sim.tide, sim.frame) - 3.5) > 0.1) press(sim, {});
  put(f, -1.5, 3.6, surf(sim, -1.5, 3.6));
  let burnt = false;
  for (let k = 0; k < 300 && !burnt; k++) {
    press(sim, {});
    burnt = f.burnT > 0;
  }
  ok(burnt && f.y > 3.5, 'la lave qui monte recouvre la plaque du bas et brûle celui qui y reste');
  put(f, 0, 3);
  f.state = 'air';
  press(sim, UP, 1);
  let onLad = f.state === 'ladder' || f.burnT > 0;
  ok(onLad, 'sur l’échelle aussi, la lave fait lâcher');
}
{
  // La marée : irrégulière, et un geyser toutes les 30 secondes environ
  const L = stageById('volcan').lava;
  const gaps = [];
  const ups = [];
  let peak = 0;
  for (let seed = 1; seed <= 100; seed++) {
    const t = new Tide(L, seed * 7919);
    t.until(60 * 60 * 10);
    t.jets.forEach((j, i) => i && gaps.push((j.boom - t.jets[i - 1].boom) / 60));
    for (const g of t.seg) {
      if (t.jets.some((j) => g.f1 > j.warn && g.f0 < j.off)) continue;
      if (g.y1 > g.y0 + 1) ups.push(((g.y1 - g.y0) / (g.f1 - g.f0)) * 60);
      peak = Math.max(peak, g.y1);
    }
  }
  gaps.sort((a, b) => a - b);
  ups.sort((a, b) => a - b);
  const q = (l, p) => l[Math.floor((l.length - 1) * p)];
  const mean = gaps.reduce((x, y) => x + y, 0) / gaps.length;
  ok(mean > 26 && mean < 34 && q(gaps, 0.9) - q(gaps, 0.1) > 14, `geyser toutes les ${mean.toFixed(0)} s en moyenne, de ${gaps[0].toFixed(0)} à ${q(gaps, 1).toFixed(0)} s`);
  ok(q(ups, 0.9) > 6 * q(ups, 0.1) && peak > 7.5 && peak < 9, `montées de ${q(ups, 0.1).toFixed(1)} à ${q(ups, 0.9).toFixed(1)} par seconde, jusqu’à la hauteur ${peak.toFixed(1)}`);
  // Au sommet pendant l'éruption : brûlé, projeté, jamais éjecté du niveau ; sur les îlots : rien
  let hurt = 0;
  let dead = 0;
  let isle = 0;
  let max = 0;
  for (const c of ROSTER) for (const x of [-2.7, -0.5, 0, 0.6, 2.7]) {
    const sim = new Sim([{ char: c.id }, { char: 'ours' }], { stage: 'volcan', seed: 5 + Math.round(x * 10) });
    sim.tide.until(60 * 200);
    const j = sim.tide.jets[0];
    sim.frame = j.boom - 30;
    const [f, o] = sim.fighters;
    put(f, x, 10, surf(sim, x, 10));
    o.reset(3.2, 12.4, 1, true);
    o.gnd = surf(sim, 3.2, 12.4);
    let b = 0;
    while (sim.frame < j.off) {
      press(sim, {});
      if (f.burnT) b = 1;
      max = Math.max(max, f.pct);
      if (sim.events.some((e) => e.type === 'ko')) dead++;
    }
    hurt += b;
    if (o.pct > 0) isle++;
  }
  ok(hurt === ROSTER.length * 5 && !dead, `le geyser projette tous ceux qui restent au sommet (${max} % au pire) sans éjecter personne`);
  ok(!isle, 'sur les îlots, le geyser ne touche pas');
}
{
  const sim = mk();
  const [a, b] = sim.stage.mushrooms;
  let anti = true;
  for (let t = 0; t < MUSH_T; t += 7) anti &&= Math.abs(mushAt(a, t).k + mushAt(b, t).k - 1) < 1e-9;
  ok(anti, 'quand un champignon grossit, l’autre rapetisse');
  const H = [];
  for (let t0 = 0; t0 < MUSH_T / 2; t0 += 30) {
    const s = mk();
    s.frame = t0;
    const f = s.fighters[0];
    const m = mushAt(b, t0);
    put(f, b.x, m.top + 1.2);
    let y0 = 0;
    let top = 0;
    for (let k = 0; k < 75; k++) {
      press(s, {});
      for (const e of s.events) if (e.type === 'spring' && !y0) y0 = e.y;
      if (y0) top = Math.max(top, f.y - y0);
    }
    H.push(top);
    if (f.pct) ok(false, 'un champignon a fait mal');
  }
  ok(H.every((h, i) => i < 1 || h > H[i - 1] - 0.05) || H.every((h, i) => i < 1 || h < H[i - 1] + 0.05), `plus il est gros, plus on monte : ${H.map((h) => h.toFixed(1)).join(' ')}`);
}
{
  // Plafond : champignon au plus gros, puis tous les sauts et l'uppercut, au meilleur moment
  let best = 0;
  let who = '';
  let kos = 0;
  for (const c of ROSTER) for (let wait = 1; wait < 44; wait += 3) for (let t0 = 0; t0 < MUSH_T; t0 += 35) {
    const s = mk(c.id);
    s.frame = t0;
    const f = s.fighters[0];
    const q = s.stage.mushrooms[1];
    put(f, q.x, mushAt(q, t0).top + 1.5);
    let up = false;
    let n = 0;
    for (let k = 0; k < 260; k++) {
      let I = {};
      if (up && f.vy < 0.6 && f.state === 'air' && ++n % (wait % 5 + 2) === 0) I = f.jumpsLeft > 0 ? { j: 1 } : !f.boostUsed ? { u: 1, a: 1 } : {};
      press(s, I);
      if (s.events.some((e) => e.type === 'spring')) up = true;
      if (s.events.some((e) => e.type === 'ko' && e.f === 0)) kos++;
      if (f.alive && f.y > best) {
        best = f.y;
        who = c.name;
      }
    }
  }
  ok(kos === 0, `aucun animal n’est éjecté par un champignon et tous ses sauts (record : ${who}, ${best.toFixed(1)} ; plafond ${mk().stage.blast.T})`);
}
// L'ordi : combien de fois il se brûle, monte à l'échelle, rebondit ; matchs trop longs
const N = Number(process.argv[2] || 1);
const T = { n: 0, burn: 0, ladder: 0, spring: 0, sec: 0, long: [], ko: 0, sd: 0 };
const where = {};
for (const items of [false, true]) for (const a of ROSTER) for (const b of ROSTER) for (let g = 0; g < N; g++) {
  const sim = new Sim([{ char: a.id }, { char: b.id }], { stage: 'volcan', seed: g * 31 + 7, items });
  const ai = [createAI(3), createAI(3)];
  while (!sim.over && sim.frame < 21600) {
    sim.step(sim.fighters.map((f, i) => aiInput(ai[i], f, sim)));
    for (const e of sim.events) {
      if (e.type in T) T[e.type]++;
      if (e.type === 'ko' && e.by < 0) T.sd++;
    }
    if (sim.frame % 30 === 0) for (const f of sim.fighters) {
      const k = f.state === 'ladder' ? 'échelle' : f.grounded ? `${f.ground.L} à ${f.ground.y}` : 'air';
      where[k] = (where[k] || 0) + 1;
    }
  }
  T.n++;
  T.sec += sim.frame / 60;
  if (!sim.over) T.long.push(`${a.name}/${b.name}`);
}
console.log(`\n${T.n} matchs : ${Math.round(T.sec / T.n)} s en moyenne, par match ${(T.burn / T.n).toFixed(1)} brûlures, ${(T.ladder / T.n).toFixed(1)} échelles, ${(T.spring / T.n).toFixed(1)} rebonds ; ${T.ko} éjections dont ${T.sd} seul ; non finis : ${T.long.join(', ') || 'aucun'}`);
const tot = Object.values(where).reduce((s, v) => s + v, 0);
console.log(Object.entries(where).sort((x, y) => y[1] - x[1]).map(([k, v]) => `${k} : ${((v / tot) * 100).toFixed(1)} %`).join(' | '));
console.log(bad ? `\n${bad} contrôle(s) raté(s)` : '\nTout est bon');
process.exit(bad ? 1 : 0);
