// Les pouvoirs des boss : chacun part, se casse, se renvoie ou s'évite. node outils/test-boss.mjs
import { Sim, NOINPUT } from '../js/sim.js';
import '../js/aventure.js'; // les boss s'y inscrivent
import { BOSS } from '../js/roster.js';
import { POUVOIRS, SORTS, SONNE } from '../js/boss.js';

let bad = 0;
const ok = (c, m) => {
  console.log(`${c ? 'OK  ' : 'RATÉ'} ${m}`);
  if (!c) bad++;
};
const mk = (boss, seed = 1, stage = 'arene') => new Sim([{ char: 'lion', alt: 0, team: 0 }, { char: boss, alt: 0, team: 1 }], { stage, seed, items: false });
const IDS = Object.fromEntries(BOSS.map((b) => [b.pouvoir, b.id]));
const E = [];
const go = (s, n, j1 = {}) => {
  const L = [];
  for (let i = 0; i < n; i++) {
    s.step([{ ...NOINPUT, ...(typeof j1 === 'function' ? j1(i, s) : j1) }, NOINPUT]);
    for (const e of s.events) L.push({ ...e, i });
  }
  E.push(...L);
  return L;
};
// Le boss prépare ce pouvoir tout de suite, le joueur à d mètres devant lui
const prepare = (boss, sort, d, rage = false, seed = 1) => {
  const s = mk(boss, seed);
  const b = s.boss.liste[0];
  s.fighters[0].reset(-d / 2, 0, 1, true);
  s.fighters[1].reset(d / 2, 0, -1, true);
  b.f.rage = rage;
  b.cd = 0;
  b.k = b.P.sorts.indexOf(sort);
  go(s, 1);
  if (s.fighters[1].state !== 'cast' || s.fighters[1].sort !== sort) throw new Error(`${boss} ne prépare pas ${sort}`);
  b.cd = 1e6;
  return s;
};
const de = (L, t, k) => L.filter((e) => e.type === t && (!k || e.k === k));

ok(!new Sim([{ char: 'lion' }, { char: 'renard' }], { stage: 'arene', seed: 1 }).boss, 'sans boss, rien ne change');

for (const p in POUVOIRS) for (const k of POUVOIRS[p].sorts) {
  let s = prepare(IDS[p], k, 5);
  let L = go(s, 330);
  const t = de(L, 'tir', k);
  ok(t.length === 1 && t[0].i >= SORTS[k].n - 3, `${p}, ${k} : il se prépare ${(SORTS[k].n / 60).toFixed(1)} s, puis le coup part`);
  ok(s.fighters[0].pct > 0, `${p}, ${k} : qui ne bouge pas est touché (${s.fighters[0].pct} %)`);
  ok(!s.boss.tirs.length, `${p}, ${k} : rien ne traîne ensuite`);
  // Point faible
  s = prepare(IDS[p], k, 5);
  s.fighters[0].reset(s.fighters[1].x - 1.5, 0, 1, true);
  L = go(s, 40, (i) => ({ a: i < 3 ? 1 : 0, pa: i ? 0 : 1 }));
  L.push(...go(s, 60));
  ok(de(L, 'casse').length === 1 && !de(L, 'tir').length, `${p}, ${k} : frappé pendant la préparation, le coup est annulé`);
}
ok(SONNE > 60, 'et il reste sonné plus d’une seconde');

// Renvoyer au bouclier, levé juste à temps
for (const [b, k] of [[IDS.sorcier, 'feu'], [IDS.pirate, 'onde']]) {
  const s = prepare(b, k, 7);
  let leve = 0;
  let av = 0;
  const L = go(s, 260, () => {
    const t = s.boss.tirs.find((q) => q.k === k && !q.rendu);
    const f = s.fighters[0];
    if (t && t.x - f.x < (k === 'feu' ? 1.0 : 1.35)) leve = 1;
    if (!t) leve = 0;
    const pb = leve && !av ? 1 : 0;
    av = leve;
    return { b: leve, pb };
  });
  ok(de(L, 'renvoi').length === 1 && s.fighters[1].pct > 0 && !s.fighters[0].pct, `${k} : bouclier au bon moment, retour à l’envoyeur (${s.fighters[1].pct} %)`);
}
// La soucoupe touche aussi son maître
{
  const s = prepare(IDS.martien, 'soucoupe', 5);
  go(s, SORTS.soucoupe.len + 2);
  const t = s.boss.tirs[0];
  while (t.phase !== 'vise') go(s, 1);
  s.fighters[1].reset(t.x, 0, -1, true);
  s.fighters[0].reset(t.x + 5, 0, 1, true);
  go(s, 60);
  ok(s.fighters[1].pct > 0 && !s.fighters[0].pct, 'soucoupe : attirée sur le boss, elle lui tire dessus');
}
// Rage
for (const p in POUVOIRS) {
  const s = mk(IDS[p]);
  const f = s.fighters[1];
  s.fighters[0].reset(-3, 0, 1, true);
  f.reset(3, 0, -1, true);
  f.stocks = 1;
  const L = go(s, 90);
  ok(de(L, 'rage').length === (POUVOIRS[p].rage ? 1 : 0), `${p} : ${POUVOIRS[p].rage ? 'en rage à sa dernière vie' : 'jamais en rage, il est gentil'}`);
}
{
  const n = (rage) => { const s = prepare(IDS.pirate, 'canons', 5, rage); go(s, SORTS.canons.n + 2); return s.boss.tirs.length; };
  ok(n(true) > n(false), `en rage, plus de boulets (${n(false)} puis ${n(true)})`);
}
// Même graine, même combat
{
  const h = () => { const s = mk(IDS.pirate, 7, 'plage'); let q = 0; for (let i = 0; i < 1500; i++) { s.step([{ ...NOINPUT, r: i % 90 < 30 ? 1 : 0, a: i % 40 < 2 ? 1 : 0 }, NOINPUT]); for (const f of s.fighters) q = (q * 31 + Math.round(f.x * 1e4) + Math.round(f.y * 1e4) + f.pct) % 1e9; } return q; };
  ok(h() === h(), 'même graine, même combat');
}
console.log(bad ? `\n${bad} raté(s)` : '\nTout est bon');
process.exit(bad ? 1 : 0);
