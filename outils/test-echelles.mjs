// L'ordi sur les échelles : descend-il jusqu'à un adversaire resté en bas, sans demi-tour ni va-et-vient ?
//   node outils/test-echelles.mjs [graines]
import { Sim, NOINPUT } from '../js/sim.js';
import { createAI, aiInput } from '../js/ai.js';
import { stageById } from '../js/stages.js';

const G = +(process.argv[2] || 12);
let bad = 0;
const ok = (c, m) => {
  console.log(`${c ? 'OK  ' : 'RATÉ'} ${m}`);
  if (!c) bad++;
};
const med = (a) => a.sort((x, y) => x - y)[a.length >> 1] ?? 0;

// 1. L'ordi en haut, l'adversaire au pied : il sautille (saut) ou reste immobile
for (const id of ['foret', 'jungle']) {
  const S = stageById(id);
  for (const [k, L] of S.ladders.entries()) for (const saut of [false, true]) {
    const T = [];
    let rates = 0;
    let vaetvient = 0;
    for (let g = 0; g < G; g++) for (const niv of [1, 3]) {
      const sim = new Sim([{ char: 'renard' }, { char: 'ours' }], { stage: id, seed: 100 + g, items: false });
      const [a, b] = sim.fighters;
      const ai = createAI(niv);
      a.reset(L.x + ((g % 3) - 1) * 0.8, L.y1, 1, true);
      a.gnd = L.top;
      const bas = sim.surfaceAt(L.x, L.y0 - 0.05);
      const sol = bas >= 0 ? bas : sim.surfaceBelow(L.x, L.y0 + 0.3);
      const s = S.surf[sol];
      const bx = Math.max(s.L + 0.6, Math.min(s.R - 0.6, L.x + (g % 2 ? 1.6 : -1.6)));
      b.reset(bx, s.y, 1, true);
      b.gnd = sol;
      let t = -1;
      let sens = 0;
      let tours = 0;
      let y = a.y;
      for (let f = 0; f < 900 && t < 0; f++) {
        const j = saut && f % 50 < 4 ? 1 : 0;
        sim.step([aiInput(ai, a, sim), { ...NOINPUT, j, pj: saut && f % 50 === 0 ? 1 : 0 }]);
        b.pct = 0;
        if (a.state === 'ladder') {
          const d = Math.sign(a.y - y);
          if (d && sens && d !== sens) tours++;
          if (d) sens = d;
        } else sens = 0;
        y = a.y;
        if (a.y < s.y + 1.5 && a.alive) t = f;
      }
      if (t < 0) rates++;
      else T.push(t / 60);
      if (tours > 1) vaetvient++;
    }
    const n = G * 2;
    ok(rates <= n * 0.05 && !vaetvient && med(T) < 4, `${id}, échelle ${k + 1} (${L.y1} m), adversaire ${saut ? 'qui sautille' : 'immobile'} : jamais arrivé ${rates}/${n}, va-et-vient ${vaetvient}/${n}, temps médian ${med(T).toFixed(1)} s, pire ${Math.max(0, ...T).toFixed(1)} s`);
  }
}

// 2. De vrais combats entre ordis : temps passé sur l'échelle et changements de sens
for (const id of ['foret', 'jungle', 'volcan']) {
  let prises = 0;
  let tours = 0;
  let longues = 0;
  let hesite = 0; // plus d'un demi-tour sur une même prise
  let descentes = 0;
  for (let g = 0; g < G; g++) {
    const sim = new Sim(['renard', 'ours', 'grenouille', 'elephant'].map((char) => ({ char })), { stage: id, seed: 300 + g });
    const ais = sim.fighters.map(() => createAI(2));
    const m = sim.fighters.map(() => ({ on: false, d: 0, t: 0, y: 0, y0: 0 }));
    for (let f = 0; f < 3600 && !sim.over; f++) {
      sim.step(sim.fighters.map((w, i) => aiInput(ais[i], w, sim)));
      sim.fighters.forEach((w, i) => {
        const q = m[i];
        if (w.state === 'ladder') {
          if (!q.on) { prises++; q.on = true; q.d = 0; q.t = 0; q.n = 0; q.y0 = w.y; } else {
            const d = Math.sign(w.y - q.y);
            if (d && q.d && d !== q.d) {
              tours++;
              if (++q.n === 2) hesite++;
            }
            if (d) q.d = d;
            if (++q.t === 240) longues++;
          }
        } else if (q.on) { q.on = false; if (w.y < q.y0 - 2) descentes++; }
        q.y = w.y;
      });
    }
  }
  ok(!hesite && !longues, `${id}, ${G} combats : ${prises} prises d’échelle, ${descentes} vraies descentes, ${tours} demi-tours, ${hesite} hésitations (2 demi-tours ou plus), ${longues} fois plus de 4 s dessus`);
}
console.log(bad ? `${bad} raté(s)` : 'Tout va bien');
process.exit(bad ? 1 : 0);
