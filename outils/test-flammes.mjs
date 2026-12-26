// Planète de Noé : un ordi posé près d'une flamme, l'adversaire immobile sur chaque surface.
// Il doit franchir la flamme ou changer de plaque, jamais sauter sur place à côté.
//   node outils/test-flammes.mjs
import { Sim, NOINPUT } from '../js/sim.js';
import { createAI, aiInput } from '../js/ai.js';
import { ROSTER } from '../js/roster.js';

let n = 0;
let bloques = 0;
let pire = 0;
let brulures = 0;
for (let hi = 0; hi < 5; hi++) for (let but = 0; but < 9; but++) for (const u of [0.15, 0.85]) for (const sens of [1, -1]) for (const d of [0.8, 1.3, 2]) for (const lv of [1, 2, 3]) {
  const sim = new Sim([{ char: ROSTER[(n * 5 + hi) % ROSTER.length].id }, { char: 'ours' }], { stage: 'planete', seed: 11 + n, items: false });
  const [a, b] = sim.fighters;
  const h = sim.space.hots[hi];
  const s = sim.stage.surf[but];
  const x0 = h.x - sens * d;
  if (x0 < h.s.L + 0.2 || x0 > h.s.R - 0.2) continue;
  const ai = createAI(lv);
  a.reset(x0, h.s.y, sens, true);
  a.gnd = h.s.i;
  let cote = Math.sign(a.x - h.x);
  let sauts = 0;
  let max = 0;
  let sol = true;
  let touche = false;
  for (let f = 0; f < 900 && !touche; f++) {
    b.reset(s.L + (s.R - s.L) * u, s.y, -sens, true);
    b.gnd = but;
    a.pct = b.pct = 0;
    a.stocks = b.stocks = 3;
    sim.step([aiInput(ai, a, sim), { ...NOINPUT }]);
    for (const e of sim.events) {
      if (e.type === 'burn' && e.f === 0) brulures++;
      if (e.type === 'hit' && e.by === 0) touche = true;
    }
    // Passé de l'autre côté, ailleurs ou plus loin : on repart de zéro
    const c = Math.sign(a.x - h.x);
    if (c !== cote || (a.grounded && a.gnd !== h.s.i) || Math.abs(a.x - h.x) > 2.4) {
      sauts = 0;
      cote = c;
    }
    if (sol && !a.grounded && a.state !== 'hitstun') sauts++;
    sol = a.grounded;
    max = Math.max(max, sauts);
  }
  n++;
  pire = Math.max(pire, max);
  if (max >= 4) bloques++;
}
const ok = bloques === 0;
console.log(`${ok ? 'OK  ' : 'RATÉ'} ${n} essais de 15 s : ${bloques} bloqués à sauter à côté d'une flamme (au pire ${pire} sauts d'affilée), ${(brulures / n).toFixed(2)} brûlures par essai`);
process.exit(ok ? 0 : 1);
