// Un joueur qui ne bouge pas : l'ordi vient-il le frapper, sans se blesser en boucle ni rester planté ?
// Le joueur est posé au milieu puis près des bords de chaque surface, et remis en place après chaque coup.
//   node outils/test-immobile.mjs [niveaux séparés par des virgules] [détail]
import { Sim, NOINPUT } from '../js/sim.js';
import { createAI, aiInput } from '../js/ai.js';
import { STAGES } from '../js/stages.js';
import { ROSTER } from '../js/roster.js';

const ids = process.argv[2] ? process.argv[2].split(',') : ['foret', 'jungle'];
const detail = process.argv[3];
const DUREE = 45 * 60;
let bad = 0;
for (const id of ids) {
  const base = STAGES.find((s) => s.id === id);
  const N = new Sim([{ char: 'chat' }, { char: 'ours' }], { stage: id, seed: 1, items: false }).stage.surf.length;
  let n = 0;
  let boucles = 0;
  let jamais = 0;
  let piq = 0;
  let chutes = 0;
  let coups = 0;
  let fige = 0;
  const cas = [];
  for (let k = 0; k < N; k++) for (const u of [0.12, 0.5, 0.88]) for (const lv of [1, 2, 3]) {
    const g = k * 9 + lv * 3 + u * 10 | 0;
    const sim = new Sim([{ char: ROSTER[g % ROSTER.length].id }, { char: 'ours' }], { stage: id, seed: 40 + g, items: false });
    const s = sim.stage.surf[k];
    if (s.off || s.hot || s.summit) continue;
    const [a, b] = sim.fighters;
    const ai = createAI(lv);
    const px = s.L + (s.R - s.L) * u;
    const pose = () => {
      b.reset(px, s.y, 1, true);
      b.gnd = k;
      b.pct = 0;
    };
    pose();
    let p = 0;
    let c = 0;
    let der = 0;
    let plus = 0;
    let vies = a.stocks;
    let ch = 0;
    let dep = 0;
    let T = 0;
    let im = 0;
    let ax = a.x;
    for (let f = 0; f < DUREE; f++) {
      // Une seconde après un coup, ou s'il a bougé ou perdu une vie, le joueur est remis à sa place
      const loin = Math.abs(b.x - px) > 0.6 || Math.abs(b.y - s.y) > 0.6 || !b.alive;
      dep = loin ? dep + 1 : 0;
      if (dep > 60) pose();
      if (s.off || s.L > s.R || s.y < -5) break; // (la plaque est partie)
      T++;
      b.stocks = 3;
      if (a.stocks < vies) ch++;
      vies = a.stocks = 3;
      a.pct = Math.min(a.pct, 60);
      sim.step([aiInput(ai, a, sim), { ...NOINPUT }]);
      for (const e of sim.events) {
        if ((e.type === 'prick' || e.type === 'zap') && e.f === 0) p++;
        if (e.type === 'hit' && e.by === 0) { c++; der = f; }
      }
      if (Math.abs(a.x - ax) < 0.01 && a.grounded && a.state === 'idle') im++;
      ax = a.x;
      plus = Math.max(plus, f - der);
    }
    if (T < DUREE / 2) continue;
    n++;
    piq += p;
    coups += c;
    chutes += ch;
    fige += im;
    if (p >= 5) boucles++;
    if (!c) jamais++;
    if (p >= 5 || !c || plus > 1500) cas.push(`   joueur surface ${k} (${s.L.toFixed(1)}..${s.R.toFixed(1)} y${s.y}) à x=${px.toFixed(1)}, ordi ${lv} ${a.c.name} : ${p} piqûres, ${ch} chutes, ${c} coups, ${(plus / 60).toFixed(0)} s sans toucher, immobile ${(im / DUREE * 100).toFixed(0)}%`);
  }
  const ok = boucles <= n * 0.02 && jamais <= n * 0.02;
  if (!ok) bad++;
  console.log(`${ok ? 'OK  ' : 'RATÉ'} ${id} : ${n} essais de 45 s, ${boucles} avec 5 piqûres ou plus, ${jamais} sans un seul coup, ${(piq / n).toFixed(1)} piqûres, ${(coups / n).toFixed(1)} coups et ${(chutes / n).toFixed(2)} chutes par essai, immobile ${(fige / n / DUREE * 100).toFixed(0)}% du temps`);
  if (detail) console.log(cas.join('\n'));
}
process.exit(bad ? 1 : 0);
