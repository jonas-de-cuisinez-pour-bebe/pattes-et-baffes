// Contrôles du monde de Noël : lutins farceurs, cadeaux bleus, grand lutin et cadeaux noirs, ordi.
//   node outils/test-noel.mjs [graines]
import { Sim, NOINPUT } from '../js/sim.js';
import { ROSTER } from '../js/roster.js';
import { createAI, aiInput, buildGraph, nextHop } from '../js/ai.js';
import { STAGES } from '../js/stages.js';
import { EVERY, FLY, WARN } from '../js/cadeaux.js';

let bad = 0;
const ok = (c, m) => {
  console.log(`${c ? 'OK  ' : 'RATÉ'} ${m}`);
  if (!c) bad++;
};
const ref = JSON.stringify(STAGES);
const mk = (a = 'lion', seed = 5, o = {}) => new Sim([{ char: a }, { char: 'ours' }], { stage: 'noel', seed, ...o });
const press = (sim, k = {}, n = 1) => {
  const E = [];
  for (let i = 0; i < n; i++) {
    sim.step([{ ...NOINPUT, ...k, pa: k.a && i === 0 ? 1 : 0 }, NOINPUT]);
    E.push(...sim.events.map((e) => ({ ...e })));
  }
  return E;
};
{
  const non = [];
  for (const c of ROSTER) for (const boum of [-1, 0, 1]) {
    const sim = mk(c.id);
    if (boum >= 0) sim.noel.explode(sim.noel.blacks[boum]);
    const T = sim.stage;
    const adj = buildGraph(T, c);
    for (const a of T.surf) for (const b of T.surf) if (a !== b && !a.off && !b.off && nextHop(adj, a.i, b.i) < 0) non.push(`${c.name} ${a.y}>${b.y} (${boum})`);
  }
  ok(!non.length, `chaque animal va de partout à partout, même un cadeau noir en moins ${non.slice(0, 5).join(', ')}`);
}
{
  const vus = [0, 0];
  const kinds = new Set();
  let un = true;
  for (let seed = 1; seed <= 40; seed++) {
    const sim = mk('lion', seed); // objets coupés : les lutins en donnent quand même
    const f = sim.fighters[0];
    const l = sim.noel.lutins[0];
    sim.noel.lutins[1].cd = 1e6;
    f.reset(12, 0, 1, true);
    Object.assign(l, { mode: 'court', cible: 1, x: 12.9, px: 12.9, t: 0 });
    const E = press(sim, { a: 1 }, 20).concat(press(sim, {}, 400));
    const G = E.filter((e) => e.type === 'gift');
    if (E.filter((e) => e.type === 'aie').length !== 1 || G.length !== 1 || sim.items.length !== 1) un = false;
    else {
      vus[G[0].x < 0 ? 0 : 1]++;
      kinds.add(G[0].kind);
    }
  }
  ok(un, 'une baffe à un lutin farceur : il s’envole, un cadeau bleu s’ouvre, un objet en sort');
  ok(vus[0] > 8 && vus[1] > 8, `les deux cadeaux bleus servent (${vus.join(' / ')}), ${kinds.size} sortes d’objets`);
  ok(kinds.size === 10, 'les dix objets peuvent sortir');
  // Seul contre un lutin : croche-pied, objet chipé, boule de neige, bouclier
  const seul = (x, y) => {
    const s = mk('lion', 4);
    const [f, o] = s.fighters;
    f.reset(x, y, 1, true);
    o.reset(-13, 0, 1, true);
    s.noel.lutins[1].cd = 1e6;
    Object.assign(s.noel.lutins[0], { mode: 'court', cible: 0, x: x - 3, px: x - 3, t: 0 });
    return s;
  };
  let s = seul(3, 0);
  let E = press(s, {}, 90);
  ok(E.filter((e) => e.type === 'slip').length === 1 && s.fighters[0].pct === 2, 'il court vers toi : croche-pied, 2 %');
  s = seul(3, 0);
  E = press(s, { b: 1 }, 60);
  ok(!E.some((e) => e.type === 'slip') && !s.fighters[0].pct, 'bouclier levé : raté');
  s = seul(3, 0);
  const it = { kind: 'bat', state: 'held', holder: 0, owner: -1, x: 3, y: 1, px: 3, py: 1, vx: 0, vy: 0, t: 0, hitList: [], rot: 0, id: 99 };
  s.items.push(it);
  s.fighters[0].item = it;
  E = press(s, {}, 60);
  ok(E.some((e) => e.type === 'chipe') && !s.fighters[0].item && !E.some((e) => e.type === 'slip'), 'un objet en main : il le chipe et le jette');
  const P = s.noel.blues[1];
  s = seul(P.x, P.y);
  E = press(s, {}, 200);
  ok(E.some((e) => e.type === 'neige') && E.some((e) => e.type === 'hit' && e.item === 'neige') && s.fighters[0].grounded, 'perché sur un cadeau : boules de neige');
  let n = 0;
  for (let q = 0; q < 6; q++) {
    s = mk('lion', q + 1);
    for (const e of press(s, {}, 3600)) if (e.type === 'slip') n++;
  }
  ok(n > 12 && n < 100, `sans bouger, ${(n / 12).toFixed(1)} croche-pieds par minute à deux`);
}
{
  const s3 = mk();
  const g = s3.fighters[1];
  const B = s3.noel.blues[1];
  g.reset(B.x, B.y, 1, true);
  B.mode = 'open';
  B.to = 0;
  press(s3, {}, FLY + 6);
  ok(!g.grounded && g.pct === 0, 'debout sur le couvercle : un bond, sans mal');
}
{
  const sim = mk('lion', 3);
  const N = sim.noel;
  const quand = [];
  const ou = new Set();
  let warn = 0;
  let deux = 0;
  for (let i = 0; i < EVERY * 12; i++) {
    for (const f of sim.fighters) f.intang = 9;
    for (const e of press(sim)) {
      if (e.type === 'nwarn') warn++;
      if (e.type === 'nboom') {
        quand.push(sim.frame);
        ou.add(e.x);
      }
    }
    if (N.blacks.every((b) => b.mode === 'gone')) deux++;
  }
  ok(quand.length === 12 && quand.every((f, i) => f === (i + 1) * 1800), `une explosion toutes les 30 secondes exactement (${quand.length} en 6 minutes)`);
  ok(ou.size === 2 && warn === 36 && !deux, 'tantôt l’un, tantôt l’autre, jamais les deux ; compte à rebours 3, 2, 1');
  for (const c of ROSTER) for (const k of [0, 1]) {
    const s = mk(c.id, 9);
    const b = s.noel.blacks[k];
    s.fighters[0].reset(b.x + 0.3, k ? 0 : b.y, 1, true);
    s.noel.explode(b);
    const p = s.fighters[0].pct;
    press(s, {}, 500);
    if (p !== 18 || !s.noel.blacks[k].s.off || s.fighters[0].stocks !== 3 || !s.fighters[0].grounded) ok(false, `${c.name} : ${p} %, vies ${s.fighters[0].stocks}`);
    press(s, {}, 150);
    if (s.noel.blacks[k].mode !== 'ok' || s.stage.surf[b.s.i].L !== b.L) ok(false, 'le cadeau noir ne revient pas');
  }
  ok(true, 'l’explosion fait 18 %, ne tue pas à 0 %, et un nouveau cadeau noir arrive');
  const s = mk();
  const f = s.fighters[0];
  const b = s.noel.blacks[0];
  f.reset(b.x, b.y, 1, true);
  f.intang = 99;
  f.startMove('side');
  s.noel.explode(b);
  press(s, {}, 60);
  ok(f.grounded && f.gnd === 0 && f.pct === 0, 'intouchable et en plein coup dessus : il retombe simplement au sol');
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
    const sim = new Sim([{ char: a.id }, { char: b.id }], { stage: 'noel', seed: g * 31 + 7, items });
    const niv = 1 + (g % 3 === 0 ? 2 : g % 3);
    const ai = [createAI(niv), createAI(niv)];
    while (!sim.over && sim.frame < 21600) {
      sim.step(sim.fighters.map((f, i) => aiInput(ai[i], f, sim)));
      for (const e of sim.events) {
        C[e.type] = (C[e.type] || 0) + 1;
        if (e.type === 'hit' && e.item === 'cadeau') C.touche = (C.touche || 0) + 1;
      }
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
  ok(fini >= n * 0.99, `${fini}/${n} combats finis, ${(t / n).toFixed(0)} s en moyenne, ${long.toFixed(0)} s au plus`);
  ok(!C.vide, 'personne ne tient debout sur un cadeau disparu');
  console.log('     par combat : ' + ['slip', 'chipe', 'neige', 'aie', 'gift', 'nboom', 'touche', 'pickup', 'ko'].map((k) => `${k} ${((C[k] || 0) / n).toFixed(1)}`).join(', '));
  console.log('     victoires : ' + Object.keys(J).map((k) => `${k} ${Math.round((100 * (W[k] || 0)) / J[k])} %`).join(', '));
}
ok(JSON.stringify(STAGES) === ref, 'la description des niveaux n’a pas été abîmée');
console.log(bad ? `\n${bad} raté(s)` : '\nTout est bon');
process.exit(bad ? 1 : 0);
