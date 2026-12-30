// Bouclier et esquive : règles, usure, ordi, niveaux. node outils/test-bouclier.mjs [graines]
import { Sim, NOINPUT, SHIELD } from '../js/sim.js';
import { ROSTER } from '../js/roster.js';
import { createAI, aiInput } from '../js/ai.js';
import { STAGES } from '../js/stages.js';

let bad = 0;
const ok = (c, m) => {
  console.log(`${c ? 'OK  ' : 'RATÉ'} ${m}`);
  if (!c) bad++;
};
const B = { ...NOINPUT, b: 1 };
const duel = (o = {}) => {
  const s = new Sim([{ char: 'renard' }, { char: 'ours' }], { stage: 'arene', seed: 4, ...o });
  s.fighters[0].reset(-0.6, 0, 1, true);
  s.fighters[1].reset(0.6, 0, -1, true);
  return s;
};
const frappe = (s, avant, n = 40) => {
  const evs = [];
  const go = (a, b, k) => { for (let i = 0; i < k; i++) { s.step([a, b]); evs.push(...s.events); } };
  if (avant) { s.step([NOINPUT, { ...B, pb: 1 }]); go(NOINPUT, B, avant); }
  s.step([{ ...NOINPUT, a: 1, pa: 1 }, avant ? B : NOINPUT]);
  evs.push(...s.events);
  go(NOINPUT, avant ? B : NOINPUT, n);
  return evs;
};
{
  const s = duel();
  const e = frappe(s, 20);
  ok(e.some((x) => x.type === 'block') && !e.some((x) => x.type === 'hit') && s.fighters[1].pct === 0, 'le bouclier arrête le coup');
  ok(s.fighters[1].shield < SHIELD - 5, `il s’use (${s.fighters[1].shield.toFixed(1)} sur ${SHIELD})`);
  const t = duel();
  ok(frappe(t, 0).some((x) => x.type === 'hit') && t.fighters[1].pct > 0, 'sans bouclier, le coup touche');
}
{
  const s = duel();
  let n = 0;
  s.step([NOINPUT, { ...B, pb: 1 }]);
  while (s.fighters[1].state === 'shield' && n < 1000) { s.step([NOINPUT, B]); n++; }
  for (let i = 0; i < 3; i++) s.step([]);
  ok(n > 200 && n < 300 && s.fighters[1].state === 'dizzy', `tenu trop longtemps, il casse au bout de ${(n / 60).toFixed(1)} s : sonné`);
  for (let i = 0; i < 260; i++) s.step([]);
  ok(s.fighters[1].state === 'idle' && s.fighters[1].shield > 25, 'on se remet, et il se refait');
}
{
  const s = duel();
  const d = { ...NOINPUT, b: 1, pb: 1, l: 1, pl: 1 };
  s.step([NOINPUT, d]);
  const x0 = s.fighters[1].x;
  let safe = 0;
  for (let i = 0; i < 24; i++) { s.step([]); if (!s.fighters[1].hittable()) safe++; }
  ok(x0 - s.fighters[1].x > 1.8 && safe >= 12 && s.fighters[1].grounded, `la roulade passe derrière (${(x0 - s.fighters[1].x).toFixed(1)} m, ${safe} images intouchable)`);
  const a = duel();
  a.step([NOINPUT, { ...NOINPUT, j: 1, pj: 1 }]);
  for (let i = 0; i < 12; i++) a.step([NOINPUT, { ...NOINPUT, j: 1 }]);
  a.step([NOINPUT, { ...B, pb: 1 }]);
  ok(a.fighters[1].state === 'dodge', 'feinte en l’air');
  a.fighters[1].y = 8;
  a.fighters[1].vy = 0;
  for (let i = 0; i < 30; i++) a.step([]);
  a.step([NOINPUT, { ...B, pb: 1 }]);
  ok(a.fighters[1].state !== 'dodge', 'une seule par saut');
}
{
  // Au bord de chaque sol, la roulade vers le vide s'arrête au bord (jungle à part : le bord y touche les sables mouvants)
  const rate = [];
  let n = 0;
  for (const S of STAGES) for (const v of [-1, 1]) {
    const nb = new Sim([{ char: 'chat' }, { char: 'ours' }], { stage: S.id, seed: 2 }).stage.surf.length;
    for (let k = 0; k < nb; k++) {
      const s = new Sim([{ char: 'chat' }, { char: 'ours' }], { stage: S.id, seed: 2 });
      const g = s.stage.surf[k];
      const f = s.fighters[0];
      const x = v > 0 ? g.R - 0.4 : g.L + 0.4;
      if (g.R - g.L < 1 || !Number.isFinite(s.floor(g, x))) continue;
      f.reset(x, s.floor(g, x), v, true);
      f.gnd = g.i;
      f.intang = 0;
      s.step([{ ...NOINPUT, b: 1, pb: 1, [v > 0 ? 'r' : 'l']: 1 }]);
      if (f.state !== 'dodge') continue;
      n++;
      while (f.state === 'dodge') s.step([]);
      if (!f.grounded && f.state !== 'bulle' && !f.sandy && f.stuckT <= 0 && S.id !== 'jungle') rate.push(`${S.id} sol ${k} ${v}`);
    }
  }
  ok(!rate.length && n > 60, `${n} roulades au bord du vide : personne ne tombe ${rate.join(', ')}`);
}
const G = Number(process.argv[2]) || 8;
for (const lv of [1, 2, 3]) {
  let bl = 0, hi = 0, dg = 0, br = 0, fin = 0, t = 0;
  for (let g = 0; g < G * 2; g++) {
    const s = new Sim([{ char: ROSTER[g % 8].id }, { char: ROSTER[(g + 3) % 8].id }], { stage: STAGES[g % STAGES.length].id, seed: g + 1 });
    const ai = [createAI(lv), createAI(lv)];
    while (!s.over && s.frame < 28800) {
      s.step(s.fighters.map((f, i) => aiInput(ai[i], f, s)));
      for (const e of s.events) { if (e.type === 'block') bl++; if (e.type === 'hit') hi++; if (e.type === 'dodge') dg++; if (e.type === 'sbreak') br++; }
    }
    if (s.over) fin++;
    t += s.frame / 60;
  }
  ok(fin === G * 2 && bl > 0 && bl < hi, `ordi ${lv} : ${fin}/${G * 2} finis, ${(t / G / 2).toFixed(0)} s, ${bl} coups arrêtés, ${dg} esquives, ${br} boucliers cassés, ${hi} coups reçus`);
}
console.log(bad ? `\n${bad} raté(s)` : '\nTout est bon');
process.exit(bad ? 1 : 0);
