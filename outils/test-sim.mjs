// Banc d'essai sans écran : l'ordi contre l'ordi, pour vérifier que le moteur tient
// (pas de plantage, matchs qui finissent, éjections vers 100-150 %, peu de chutes bêtes)
// et que les 8 animaux restent à peu près équilibrés.
//
//   node outils/test-sim.mjs            → 8×8 duos, 3 graines chacun, ordi difficile
//   node outils/test-sim.mjs 6 2        → 6 graines, ordi normal
//   node outils/test-sim.mjs 3 3 tour   → même chose sur la Tour du château

import { Sim } from '../js/sim.js';
import { ROSTER } from '../js/roster.js';
import { createAI, aiInput } from '../js/ai.js';

const SEEDS = Number(process.argv[2] || 3);
const LEVEL = Number(process.argv[3] || 3);
const STAGE_ID = process.argv[4] || 'arene';
const MAXF = 60 * 60 * 6;

function runMatch(c1, c2, seed, lv1 = LEVEL, lv2 = LEVEL) {
  const sim = new Sim([{ char: c1 }, { char: c2 }], { stocks: 3, seed, stage: STAGE_ID });
  const ais = [createAI(lv1), createAI(lv2)];
  const kos = [];
  let hits = 0;
  while (!sim.over && sim.frame < MAXF) {
    sim.step(sim.fighters.map((f, i) => aiInput(ais[i], f, sim)));
    for (const e of sim.events) {
      if (e.type === 'ko') kos.push({ pct: e.pct, sd: e.by < 0, side: e.side });
      if (e.type === 'hit') hits++;
    }
    for (const f of sim.fighters) {
      if (!Number.isFinite(f.x) || !Number.isFinite(f.y)) throw new Error(`position invalide ${c1}/${c2} graine ${seed}`);
    }
  }
  return { frames: sim.frame, over: sim.over, winner: sim.winner, kos, hits };
}

// 1) Vérifications de mécanique
function checks() {
  const out = [];
  // Un coup de côté sur une cible à 100 % au centre doit l'éjecter
  const sim = new Sim([{ char: 'lion' }, { char: 'lion' }], { stocks: 3, seed: 1, spawnX: 0.5 });
  const [a, b] = sim.fighters;
  b.pct = 110;
  const press = { l: 0, r: 1, u: 0, d: 0, a: 1, j: 0, pl: 0, pr: 1, pu: 0, pd: 0, pa: 1, pj: 0 };
  const none = { l: 0, r: 0, u: 0, d: 0, a: 0, j: 0, pl: 0, pr: 0, pu: 0, pd: 0, pa: 0, pj: 0 };
  sim.step([press, none]);
  let ko = false;
  for (let i = 0; i < 400 && !ko; i++) {
    sim.step([none, none]);
    if (sim.events.some((e) => e.type === 'ko')) ko = true;
  }
  out.push(['coup de côté à 110 % = éjection', ko]);

  // Le même coup à 0 % ne doit pas éjecter
  const s2 = new Sim([{ char: 'lion' }, { char: 'lion' }], { stocks: 3, seed: 1, spawnX: 0.5 });
  s2.step([press, none]);
  let ko2 = false;
  for (let i = 0; i < 400; i++) {
    s2.step([none, none]);
    if (s2.events.some((e) => e.type === 'ko')) ko2 = true;
  }
  out.push(['même coup à 0 % : pas d’éjection', !ko2 && s2.fighters[1].pct > 10]);

  // Un perso qui tombe juste à côté du bord doit s'y accrocher
  const s3 = new Sim([{ char: 'renard' }, { char: 'ours' }], { stocks: 3, seed: 2 });
  const f3 = s3.fighters[0];
  Object.assign(f3, { grounded: false, state: 'air', x: 8.0, y: -0.3, vy: -2, vx: 0 });
  let grabbed = false;
  for (let i = 0; i < 60; i++) {
    s3.step([none, none]);
    if (f3.state === 'ledge') grabbed = true;
  }
  out.push(['tombe du bord et s’accroche', grabbed]);
  return out;
}

// 2) Récupération de l'ordi depuis le vide
function recoveryTest() {
  let ok = 0;
  let total = 0;
  for (const c of ROSTER) {
    for (const [x, y, vx] of [[10, 1, 4], [11, -1.5, 6], [9, -2.5, 0], [12.5, 2, 5], [8.6, -3.5, 2]]) {
      for (const side of [1, -1]) {
        const sim = new Sim([{ char: c.id }, { char: 'lion' }], { stocks: 3, seed: 7 });
        const f = sim.fighters[0];
        f.grounded = false;
        f.state = 'air';
        f.x = x * side;
        f.y = y;
        f.vx = vx * side;
        f.jumpsLeft = c.jumps - 1;
        const ai = createAI(3);
        const opp = sim.fighters[1];
        opp.x = -6 * side;
        let res = false;
        for (let i = 0; i < 600; i++) {
          sim.step([aiInput(ai, f, sim), { l: 0, r: 0, u: 0, d: 0, a: 0, j: 0, pl: 0, pr: 0, pu: 0, pd: 0, pa: 0, pj: 0 }]);
          if (f.stocks < 3) break;
          if (f.grounded && Math.abs(f.x) <= sim.stage.surf[0].R) {
            res = true;
            break;
          }
        }
        total++;
        if (res) ok++;
        else console.log(`  retour raté : ${c.name} depuis (${(x * side).toFixed(1)}, ${y})`);
      }
    }
  }
  return { ok, total };
}

// ---------------------------------------------------------------- Tour du château
const NONE = { l: 0, r: 0, u: 0, d: 0, a: 0, j: 0, pl: 0, pr: 0, pu: 0, pd: 0, pa: 0, pj: 0 };
const keys = (k, prev = {}) => {
  const o = { ...NONE, ...k };
  for (const c of ['l', 'r', 'u', 'd', 'a', 'j']) o['p' + c] = +(!!o[c] && !prev[c]);
  return o;
};
const placeOn = (f, s, x) =>
  Object.assign(f, { x, y: s.y, grounded: true, gnd: s.i, state: 'idle', t: 0, vx: 0, vy: 0, kx: 0, ky: 0 });
const placeAir = (f, x, y, vx = 0) =>
  Object.assign(f, { x, y, grounded: false, gnd: -1, state: 'air', t: 0, vx, vy: 0, kx: 0, ky: 0 });

function towerSurfaces(S) {
  const plates = S.soft;
  return { left: S.surf[S.blocks[0].surf], right: S.surf[S.blocks[1].surf], top: S.surf[S.blocks[2].surf], P: plates };
}

function towerChecks() {
  const out = [];
  const mk = (a = 'lion', b = 'renard') => new Sim([{ char: a }, { char: b }], { stocks: 3, seed: 3, stage: 'tour' });
  const S = mk().stage;
  const { right, top, P } = towerSurfaces(S);

  // Départ : chacun sur son support
  const s0 = mk();
  out.push(['départ sur les supports', s0.fighters.every((f) => f.grounded && f.gnd >= 0 && !f.ground.soft)]);

  // Bas maintenu sur la plaque 5 : on traverse et on retombe sur la plaque 3, juste dessous
  const s1 = mk();
  const f1 = s1.fighters[0];
  placeOn(f1, P[4], 8.3);
  let prev = {};
  let landed = false;
  for (let i = 0; i < 150 && !landed; i++) {
    const k = keys(i < 40 ? { d: 1 } : {}, prev);
    prev = k;
    s1.step([k, NONE]);
    if (i > 5 && f1.grounded && f1.gnd === P[2].i) landed = true;
  }
  out.push(['Bas maintenu : traverse la plaque 5 et tombe sur la 3', landed]);

  // Un Bas bref sur une plaque ne fait pas tomber
  const s1b = mk();
  const f1b = s1b.fighters[0];
  placeOn(f1b, P[4], 8.3);
  prev = {};
  for (let i = 0; i < 60; i++) {
    const k = keys(i < 3 ? { d: 1 } : {}, prev);
    prev = k;
    s1b.step([k, NONE]);
  }
  out.push(['Bas bref : reste sur la plaque', f1b.grounded && f1b.gnd === P[4].i]);

  // Sauter sous une plaque : on passe à travers et on atterrit dessus (Pompon, saut + double saut)
  const s2 = mk('lapin');
  const f2 = s2.fighters[0];
  placeOn(f2, right, 8.2);
  prev = {};
  let onP3 = false;
  for (let i = 0; i < 160 && !onP3; i++) {
    const j = i < 27 || (i >= 29 && i < 60);
    const k = keys({ j: j ? 1 : 0 }, prev);
    prev = k;
    s2.step([k, NONE]);
    if (i > 10 && f2.grounded && f2.gnd === P[2].i) onP3 = true;
  }
  out.push(['saut par en dessous : atterrit sur la plaque 3', onP3]);

  // Le pied de la tour est un mur
  const s3 = mk();
  const f3 = s3.fighters[1];
  placeOn(f3, right, 9.5);
  prev = {};
  for (let i = 0; i < 90; i++) {
    const k = keys({ r: 1 }, prev);
    prev = k;
    s3.step([NONE, k]);
  }
  out.push(['le pied de la tour arrête la course', f3.grounded && f3.gnd === right.i && f3.x < right.R]);

  // On s'accroche au bord gauche du sommet de la tour, puis on monte dessus
  const s4 = mk('renard');
  const f4 = s4.fighters[0];
  placeAir(f4, 10.0, 12.4);
  let grab = false;
  let up = false;
  prev = {};
  for (let i = 0; i < 120 && !up; i++) {
    const k = keys(grab && f4.t > 10 ? { r: 1 } : {}, prev);
    prev = k;
    s4.step([k, NONE]);
    if (f4.state === 'ledge') grab = true;
    if (grab && f4.grounded && f4.gnd === top.i) up = true;
  }
  out.push(['s’accroche au sommet de la tour et monte', grab && up]);

  // Le coup final se joue vers le haut ou les côtés : une baffe à 150 % en haut de la tour éjecte
  const s5 = mk();
  const [a5, b5] = s5.fighters;
  placeOn(a5, top, 12.2);
  placeOn(b5, top, 12.8);
  a5.facing = 1;
  b5.pct = 150;
  s5.step([keys({ r: 1, a: 1 }), NONE]);
  let ko = false;
  for (let i = 0; i < 400 && !ko; i++) {
    s5.step([NONE, NONE]);
    if (s5.events.some((e) => e.type === 'ko')) ko = true;
  }
  out.push(['baffe à 150 % au sommet = éjection', ko]);

  // Tous les sauts puis l'uppercut, enchaînés depuis le sommet : personne ne sort par le haut
  const sortis = [];
  for (const c of ROSTER) {
    for (let gap = 8; gap <= 40; gap += 4) {
      const s6 = mk(c.id);
      const f6 = s6.fighters[0];
      placeOn(f6, top, 13);
      prev = {};
      for (let i = 0; i < 300; i++) {
        const rise = i >= gap * c.jumps;
        const k = keys(rise ? { u: 1, a: i % 2 } : { j: i % gap < gap - 2 ? 1 : 0 }, prev);
        prev = k;
        s6.step([k, NONE]);
      }
      if (f6.stocks < 3 && !sortis.includes(c.name)) sortis.push(c.name);
    }
  }
  out.push([`tous les sauts depuis le sommet : personne hors jeu ${sortis.join(', ')}`.trim(), !sortis.length]);
  return out;
}

// L'ordi va d'un bout à l'autre du niveau (adversaire immobile au bout)
function climbTest() {
  const res = [];
  for (const c of ROSTER) {
    for (const [from, to] of [['left', 'top'], ['right', 'top'], ['top', 'left']]) {
      const sim = new Sim([{ char: c.id }, { char: 'lion' }], { stocks: 3, seed: 11, stage: 'tour' });
      const T = towerSurfaces(sim.stage);
      const [f, dummy] = sim.fighters;
      placeOn(f, T[from], (T[from].L + T[from].R) / 2);
      placeOn(dummy, T[to], (T[to].L + T[to].R) / 2 + (to === 'top' ? 1 : -1));
      const ai = createAI(3);
      let frames = -1;
      for (let i = 0; i < 60 * 40; i++) {
        sim.step([aiInput(ai, f, sim), NONE]);
        if (f.stocks < 3) break;
        if (f.grounded && f.gnd === T[to].i) {
          frames = i;
          break;
        }
      }
      res.push({ name: c.name, from, to, frames });
    }
  }
  return res;
}

// Récupération de l'ordi depuis le trou ou les côtés
function towerRecovery() {
  let ok = 0;
  let total = 0;
  for (const c of ROSTER) {
    for (const [x, y, vx] of [[-4, -1.5, 0], [0, -2.5, 2], [4, -1, -3], [-13, 0.5, -3], [-13.5, -2, 0], [5.6, -3, 0], [16.6, 12.4, 2], [3, 9, 0], [-1, 3.5, 0]]) {
      const sim = new Sim([{ char: c.id }, { char: 'lion' }], { stocks: 3, seed: 7, stage: 'tour' });
      const [f, opp] = sim.fighters;
      placeAir(f, x, y, vx);
      f.jumpsLeft = c.jumps - 1;
      const T = towerSurfaces(sim.stage);
      placeOn(opp, T.left, -9);
      const ai = createAI(3);
      let res = false;
      for (let i = 0; i < 600; i++) {
        sim.step([aiInput(ai, f, sim), NONE]);
        if (f.stocks < 3) break;
        if (f.grounded) {
          res = true;
          break;
        }
      }
      total++;
      if (res) ok++;
      else console.log(`  retour raté : ${c.name} depuis (${x}, ${y})`);
    }
  }
  return { ok, total };
}

const t0 = Date.now();
if (STAGE_ID === 'tour') {
  for (const [name, pass] of towerChecks()) console.log(`${pass ? 'OK ' : 'ÉCHEC'} ${name}`);
  const cl = climbTest();
  const done = cl.filter((r) => r.frames >= 0);
  for (const r of cl) if (r.frames < 0) console.log(`  trajet raté : ${r.name} ${r.from} → ${r.to}`);
  const avg = done.reduce((s, r) => s + r.frames, 0) / Math.max(1, done.length) / 60;
  console.log(`Trajets de l'ordi d'un bout à l'autre : ${done.length}/${cl.length} (moyenne ${avg.toFixed(1)} s)`);
  const rec = towerRecovery();
  console.log(`Retours sur une surface : ${rec.ok}/${rec.total}`);
} else {
  for (const [name, pass] of checks()) console.log(`${pass ? 'OK ' : 'ÉCHEC'} ${name}`);
  const rec = recoveryTest();
  console.log(`Retours sur la plateforme : ${rec.ok}/${rec.total}`);
}

const wins = Object.fromEntries(ROSTER.map((c) => [c.id, { w: 0, n: 0 }]));
let frames = 0;
let n = 0;
let timeouts = 0;
let sds = 0;
let kos = 0;
const koPct = [];
const sides = { L: 0, R: 0, T: 0, B: 0 };
for (const a of ROSTER) {
  for (const b of ROSTER) {
    for (let s = 1; s <= SEEDS; s++) {
      const r = runMatch(a.id, b.id, s * 7919 + a.id.length * 31 + b.id.length);
      n++;
      frames += r.frames;
      if (!r.over) timeouts++;
      for (const k of r.kos) {
        kos++;
        if (k.sd) sds++;
        else koPct.push(k.pct);
        sides[k.side]++;
      }
      if (a.id !== b.id && r.over && r.winner >= 0) {
        wins[a.id].n++;
        wins[b.id].n++;
        wins[r.winner === 0 ? a.id : b.id].w++;
      }
    }
  }
}
koPct.sort((x, y) => x - y);
const med = koPct[Math.floor(koPct.length / 2)] || 0;
const avg = koPct.reduce((s, v) => s + v, 0) / Math.max(1, koPct.length);
console.log(`\n${n} matchs (ordi niveau ${LEVEL}) en ${((Date.now() - t0) / 1000).toFixed(1)} s`);
console.log(`Durée moyenne : ${(frames / n / 60).toFixed(0)} s — matchs non terminés en 6 min : ${timeouts}`);
console.log(`Éjections : ${kos} dont chutes sans coup reçu : ${sds} (${((100 * sds) / Math.max(1, kos)).toFixed(0)} %)`);
console.log(`% au moment de l'éjection : médiane ${med.toFixed(0)} %, moyenne ${avg.toFixed(0)} %`);
console.log(`Côtés : gauche ${sides.L}, droite ${sides.R}, haut ${sides.T}, bas ${sides.B}`);
console.log('Victoires hors miroirs :');
for (const c of ROSTER) {
  const w = wins[c.id];
  console.log(`  ${c.name.padEnd(9)} ${((100 * w.w) / Math.max(1, w.n)).toFixed(0).padStart(3)} %  (${w.w}/${w.n})`);
}
