// La foule : à quoi elle réagit, combien de fois, et quel nom elle scande. node outils/test-foule.mjs
import { existsSync, readFileSync } from 'node:fs';
import { Sim } from '../js/sim.js';
import { createAI, aiInput } from '../js/ai.js';
import { ROSTER } from '../js/roster.js';
import { BRUITS } from '../js/pistes.js';
import { Foule, avance, GROS_COUP } from '../js/foule.js';
let bad = 0;
const ok = (c, m) => { console.log(`${c ? 'OK  ' : 'RATÉ'} ${m}`); if (!c) bad++; };
const F = new Foule();
ok(F.evenement({ type: 'hit', kb: GROS_COUP - 1, f: 0, by: 1 }, 10) === null, 'petit coup : rien');
ok(F.evenement({ type: 'hit', kb: 150, f: 0, by: 1 }, 10)?.type === 'oh', 'gros coup : « oh ! »');
ok(F.evenement({ type: 'hit', kb: 150, f: 0, by: 1 }, 40) === null, 'pas deux « oh ! » coup sur coup');
ok(F.evenement({ type: 'ko', last: 0 }, 41)?.type === 'ko', 'éjection ou mort : toujours acclamée');
const mk = (stocks, pct, team) => ({ frame: 3000, fighters: stocks.map((s, i) => ({ stocks: s, pct: pct[i], team: team ? team[i] : i, c: {} })) });
ok(new Foule().scande(mk([3, 1], [20, 50])) === 0, 'deux vies d’avance : elle scande son nom');
ok(new Foule().scande(mk([3, 3], [20, 60])) === -1 && new Foule().scande(mk([2, 1], [90, 20])) === -1, 'combat serré : non');
ok(avance(mk([3, 3, 1, 1], [0, 0, 0, 0], [0, 0, 1, 1]), { team: 0, stocks: 3, pct: 0 }) === 200, 'en équipe, on ne compte que les adversaires');
{ const f = new Foule(); const s = mk([3, 1], [0, 0]); f.scande(s); s.frame += 600; ok(f.scande(s) === -1, 'pas sans arrêt'); }
{ const s = mk([3, 1], [0, 0]); s.fighters[0].c.pouvoir = 1; ok(new Foule().scande(s) === -1, 'jamais pour un boss'); }
ok(ROSTER.every((c) => BRUITS.includes(`nom-${c.id}`)) && BRUITS.every((b) => existsSync(new URL(`../bruits/${b}.m4a`, import.meta.url))), 'chaque animal a son chant, chaque son existe');
// Vrais combats d'ordis
let oh = 0; let ko = 0; let nom = 0; let t = 0; let avec = 0; const N = 24;
for (let g = 0; g < N; g++) {
  const s = new Sim([{ char: ROSTER[g % 8].id }, { char: ROSTER[(g * 3 + 1) % 8].id }], { stage: ['arene', 'foret', 'mars', 'montagne'][g % 4], seed: g + 1 });
  const A = [createAI(1 + (g % 3)), createAI(1 + ((g >> 1) % 3))];
  const f = new Foule();
  let n = 0;
  let fini = false;
  for (let i = 0; i < 60 * 180 && !fini; i++) {
    s.step(A.map((a, k) => aiInput(a, s.fighters[k], s)));
    for (const e of s.events) { const r = f.evenement(e, s.frame); if (r?.type === 'oh') oh++; if (r?.type === "ko") ko++; if (e.type === "end") fini = true; }
    if (f.scande(s) >= 0) n++;
    t++;
  }
  nom += n; avec += n > 0;
}
const min = t / 3600;
console.log(`par minute : ${(oh / min).toFixed(1)} « oh ! », ${(ko / min).toFixed(1)} acclamations ; ${nom} noms scandés, dans ${avec} combats sur ${N}`);
ok(oh / min > 1 && oh / min < 15, 'ni muette, ni épuisante');
ok(avec > N * 0.15 && nom / N < 2.5, `le nom reste une récompense (${(nom / N).toFixed(1)} fois par combat)`);
console.log(bad ? `${bad} raté(s)` : 'Tout est bon');
process.exit(bad ? 1 : 0);
