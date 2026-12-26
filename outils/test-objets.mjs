// Banc d'essai des objets, sans écran : chaque objet fait ce qu'il doit, puis l'ordi contre l'ordi
// avec les objets sur les deux niveaux (pas de plantage, matchs qui finissent, objets vraiment utilisés).
//
//   node outils/test-objets.mjs          → vérifications + 8×8 duos, 2 graines, sur chaque niveau
//   node outils/test-objets.mjs 3 2      → 3 graines, ordi normal

import { Sim, NOINPUT } from '../js/sim.js';
import { addItem, ITEMS, ITEM_KINDS, MAX_ITEMS, GROUND_LIFE } from '../js/items.js';
import { ROSTER } from '../js/roster.js';
import { createAI, aiInput } from '../js/ai.js';

const SEEDS = Number(process.argv[2] || 2);
const LEVEL = Number(process.argv[3] || 3);

// k : touches tenues (l r u d a j t), p : touches enfoncées à cette image (par défaut les mêmes)
const key = (k = '', p = k) => {
  const o = { ...NOINPUT };
  for (const c of k) o[c] = 1;
  for (const c of p) o[`p${c}`] = 1;
  return o;
};
const NONE = key('');

function mk(opts = {}, a = 'lion', b = 'lion') {
  return new Sim([{ char: a }, { char: b }], { stocks: 3, seed: 1, spawnX: 1.5, ...opts });
}
// n images avec les mêmes touches ; renvoie les événements
function run(sim, n, i0 = NONE, i1 = NONE) {
  const ev = [];
  for (let k = 0; k < n; k++) {
    sim.step([typeof i0 === 'function' ? i0(k) : i0, typeof i1 === 'function' ? i1(k) : i1]);
    ev.push(...sim.events);
  }
  return ev;
}
const place = (f, x, s = f.sim.stage.surf[0]) =>
  Object.assign(f, { x, y: s.y, grounded: true, gnd: s.i, state: 'idle', t: 0, vx: 0, vy: 0, kx: 0, ky: 0, hitstun: 0, intang: 0 });
const onGround = (sim, kind, x, s = sim.stage.surf[0]) => addItem(sim, kind, x, s.y + ITEMS[kind].r, 'ground', s.i);
// Donne directement l'objet en main
function give(sim, f, kind) {
  const it = addItem(sim, kind, f.x, f.y + 1, 'held');
  it.holder = f.idx;
  f.item = it;
  f.setReach();
  return it;
}
const hitsBy = (ev, kind, f) => ev.filter((e) => e.type === 'hit' && e.item === kind && (f == null || e.f === f));

function checks() {
  const out = [];
  const ok = (name, cond, info = '') => out.push([name, !!cond, info]);

  // Ramasser avec Frappe, puis frapper avec la batte
  {
    const sim = mk();
    const [a, b] = sim.fighters;
    place(a, -0.5);
    place(b, 0.6);
    onGround(sim, 'bat', -0.3);
    run(sim, 1, key('a'));
    ok('Frappe sur un objet = ramasser', a.item && a.item.kind === 'bat' && a.state === 'pickup');
    run(sim, 8);
    const ev = run(sim, 30, (k) => (k === 0 ? key('a') : NONE));
    ok('coup de batte', hitsBy(ev, 'bat', 1).length === 1 && b.pct > 5, `${b.pct} %`);
  }

  // Coup de circuit : chargé à fond à 60 %, la cible sort par le côté ; sans charger, depuis le centre, elle
  // reste dans l'écran (la cible ne touche à rien ici : elle tomberait ensuite, un ordi reviendrait)
  for (const full of [true, false]) {
    const sim = mk();
    const [a, b] = sim.fighters;
    place(a, -0.6);
    place(b, 0.45);
    b.pct = 60;
    give(sim, a, 'bat');
    const ev = run(sim, 480, (k) => (k === 0 ? key('ra') : full && k < 70 ? key('a', '') : NONE));
    const ko = ev.find((e) => e.type === 'ko');
    const side = ko ? ko.side : '-';
    const hr = ev.some((e) => e.type === 'hit' && e.homerun);
    if (full) ok('coup de circuit chargé à 60 % = éjection par le côté', side === 'R' && hr && ev.some((e) => e.type === 'fullcharge'));
    else ok('batte sans charger à 60 % depuis le centre : pas d’éjection directe', side !== 'R' && side !== 'T', `sortie : ${side}`);
  }

  // Bombe lancée : elle explose sur l'adversaire
  {
    const sim = mk();
    const [a, b] = sim.fighters;
    place(a, -2);
    place(b, 1.5);
    give(sim, a, 'bomb');
    const ev = run(sim, 60, (k) => (k === 0 ? key('t') : NONE));
    ok('bombe lancée : explose sur la cible', ev.some((e) => e.type === 'boom') && hitsBy(ev, 'bomb', 1).length === 1 && a.pct === 0, `${b.pct} %`);
  }

  // Bombe posée (Bas + Lancer) : 2 s puis boum, le poseur s'éloigne
  {
    const sim = mk();
    const [a, b] = sim.fighters;
    place(a, -1);
    place(b, 5);
    give(sim, a, 'bomb');
    run(sim, 1, key('dt', 't'));
    const trap = sim.items.find((i) => i.kind === 'bomb');
    const placed = trap && trap.state === 'trap';
    let boomAt = -1;
    for (let k = 0; k < 200 && boomAt < 0; k++) {
      sim.step([k > 14 && k < 60 ? key('l', k === 15 ? 'l' : '') : NONE, NONE]);
      if (sim.events.some((e) => e.type === 'boom')) boomAt = k + 1;
    }
    ok('bombe posée : piège de 2 s', placed && boomAt >= 115 && boomAt <= 125 && a.pct === 0, `boum à ${boomAt} images`);
  }

  // Bombe lancée en l'air qui retombe sur son lanceur : elle lui explose dessus
  {
    const sim = mk();
    const [a, b] = sim.fighters;
    place(a, -1);
    place(b, 5);
    give(sim, a, 'bomb');
    const ev = run(sim, 120, (k) => (k === 0 ? key('ut', 't') : NONE));
    ok('bombe : touche aussi son lanceur', ev.some((e) => e.type === 'boom') && a.pct >= 16, `${a.pct} %`);
  }

  // Tarte : peu de dégâts, presque pas de recul, crème et sonné
  {
    const sim = mk();
    const [a, b] = sim.fighters;
    place(a, -2);
    place(b, 2);
    give(sim, a, 'pie');
    let stun = 0;
    const x0 = b.x;
    const ev = run(sim, 120, (k) => (k === 0 ? key('t') : NONE));
    const hit = hitsBy(ev, 'pie', 1)[0];
    // On rejoue pour mesurer l'étourdissement
    const s2 = mk();
    place(s2.fighters[0], -2);
    place(s2.fighters[1], 2);
    give(s2, s2.fighters[0], 'pie');
    s2.step([key('t'), NONE]);
    let hitF = -1;
    for (let k = 0; k < 120; k++) {
      s2.step([NONE, NONE]);
      if (s2.events.some((e) => e.type === 'hit')) hitF = k;
      if (hitF >= 0 && s2.fighters[1].state === 'hitstun') stun++;
    }
    ok('tarte : 5 %, crème, sonné ~45 images, recul minime', hit && b.pct === 5 && b.creamT > 0 && stun >= 44 && Math.abs(b.x - x0) < 0.8,
      `sonné ${stun} images, recul ${Math.abs(b.x - x0).toFixed(2)}`);
  }

  // Tarte lancée vers le haut qui retombe sur son lanceur : jamais touché par la sienne
  {
    const sim = mk();
    const [a, b] = sim.fighters;
    place(a, -1);
    place(b, 6);
    give(sim, a, 'pie');
    run(sim, 160, (k) => (k === 0 ? key('ut', 't') : NONE));
    ok('tarte : ne touche pas son lanceur', a.pct === 0);
  }

  // Peau de banane posée : l'adversaire qui marche dessus glisse ; son lanceur aussi, plus tard
  {
    const sim = mk();
    const [a, b] = sim.fighters;
    place(a, -1);
    place(b, 2.5);
    a.facing = 1;
    give(sim, a, 'banana');
    run(sim, 1, key('dt', 't'));
    run(sim, 14);
    const ev = run(sim, 60, NONE, (k) => key('l', k === 0 ? 'l' : ''));
    ok('peau de banane : l’adversaire glisse', ev.some((e) => e.type === 'slip' && e.f === 1) && b.pct === 2);
    const s2 = mk();
    const [c] = s2.fighters;
    place(c, -1);
    place(s2.fighters[1], 5);
    c.facing = 1;
    give(s2, c, 'banana');
    run(s2, 1, key('dt', 't'));
    run(s2, 50);
    const ev2 = run(s2, 40, (k) => key('r', k === 0 ? 'r' : ''));
    ok('peau de banane : son lanceur glisse aussi', ev2.some((e) => e.type === 'slip' && e.f === 0));
  }

  // Ruche : l'essaim pique l'adversaire plusieurs fois, jamais le lanceur
  {
    const sim = mk();
    const [a, b] = sim.fighters;
    place(a, -2);
    place(b, 2);
    give(sim, a, 'hive');
    const ev = run(sim, 300, (k) => (k === 0 ? key('t') : NONE));
    const stings = hitsBy(ev, 'bees', 1).length;
    ok('ruche : l’essaim pique la cible, pas le lanceur', stings >= 4 && a.pct === 0 && ev.some((e) => e.type === 'hive'), `${stings} piqûres`);
  }

  // Boomerang : touche à l'aller et au retour, puis revient dans la main
  {
    const sim = mk();
    const [a, b] = sim.fighters;
    place(a, -3);
    place(b, -1);
    give(sim, a, 'boomerang');
    const ev = run(sim, 160, (k) => (k === 0 ? key('t') : NONE));
    const n = hitsBy(ev, 'boomerang', 1).length;
    ok('boomerang : touche à l’aller et au retour, puis rattrapé', n >= 2 && a.item && a.item.kind === 'boomerang', `${n} touches`);
  }

  // Poêle : BONG, étourdi au sol
  {
    const sim = mk();
    const [a, b] = sim.fighters;
    place(a, -0.5);
    place(b, 0.5);
    give(sim, a, 'pan');
    let dizzy = 0;
    run(sim, 1, key('a'));
    for (let k = 0; k < 120; k++) {
      sim.step([NONE, NONE]);
      if (b.state === 'dizzy') dizzy++;
    }
    ok('poêle : étourdit', dizzy >= 20, `${dizzy} images étourdi`);
  }

  // Poêle : renvoie une tarte lancée au bon moment
  {
    const sim = mk();
    const [a, b] = sim.fighters;
    place(a, -0.5);
    place(b, 4);
    give(sim, a, 'pan');
    sim.step([key('ra'), NONE]);
    const g = a.move.hits[0];
    while (a.mf < g.f0 - 1) sim.step([NONE, NONE]);
    const pie = addItem(sim, 'pie', a.x + 1.2, a.y + 1.0, 'thrown');
    pie.owner = 1;
    pie.vx = -17;
    const ev = run(sim, 60);
    ok('poêle : renvoie la tarte', ev.some((e) => e.type === 'reflect') && b.creamT > 0 && a.pct === 0);
  }

  // Baguette : s'émiette au bout de 10 coups
  {
    const sim = mk();
    const [a, b] = sim.fighters;
    place(a, -1);
    give(sim, a, 'baguette');
    let hits = 0;
    let crumbs = false;
    for (let i = 0; i < 12 && !crumbs; i++) {
      place(b, a.x + 1.1);
      b.pct = 0;
      a.state = 'idle';
      a.facing = 1;
      const ev = run(sim, 22, (k) => (k === 0 ? key('a') : NONE));
      hits += hitsBy(ev, 'baguette', 1).length;
      crumbs = ev.some((e) => e.type === 'crumbs');
    }
    ok('baguette : miettes au 10e coup', crumbs && hits === 10 && !a.item, `${hits} coups`);
  }

  // Poisson : rafale de gifles puis la grande
  {
    const sim = mk();
    const [a, b] = sim.fighters;
    place(a, -0.5);
    place(b, 0.5);
    give(sim, a, 'fish');
    const ev = run(sim, 60, (k) => (k === 0 ? key('a') : NONE));
    ok('poisson : 5 gifles', hitsBy(ev, 'fish', 1).length === 5, `${hitsBy(ev, 'fish', 1).length} gifles`);
  }

  // Parapluie : Haut maintenu en tombant = plane
  {
    const fall = (glide) => {
      const sim = mk();
      const [a] = sim.fighters;
      Object.assign(a, { grounded: false, gnd: -1, state: 'air', x: -1, y: 8, vx: 0, vy: 0 });
      give(sim, a, 'umbrella');
      run(sim, 60, glide ? key('u', '') : NONE);
      return a.y;
    };
    const yg = fall(true);
    const yn = fall(false);
    ok('parapluie : plane en tenant Haut', yg > 5.2 && yn < 2, `${yg.toFixed(1)} contre ${yn.toFixed(1)}`);
  }

  // En l'air, Haut + Frappe reste l'uppercut de retour, même avec un objet en main
  {
    let good = true;
    for (const kind of ['bomb', 'bat']) {
      const sim = mk();
      const [a] = sim.fighters;
      Object.assign(a, { grounded: false, gnd: -1, state: 'air', x: -1, y: 3, vx: 0, vy: 0 });
      give(sim, a, kind);
      sim.step([key('ua', 'a'), NONE]);
      good = good && a.move && a.move.key === 'uair' && a.item && a.item.kind === kind;
    }
    ok('Haut + Frappe en l’air = uppercut, objet gardé', good);
  }

  // Un coup reçu fait parfois lâcher l'arme : plus souvent si le coup est gros, et si l'on est blessé
  {
    const essai = (dmg, pct, bouclier = false) => {
      let n = 0;
      for (let i = 0; i < 4000; i++) {
        const sim = mk({ seed: i + 1 });
        const b = sim.fighters[1];
        place(b, 0);
        give(sim, b, 'bat');
        b.pct = pct;
        if (bouclier) b.state = 'shield';
        sim.itemHit(b, { dmg, ang: 45, bkb: 20, kbg: 50, by: 0, kind: 'bomb', x: 0, y: 1 });
        if (!b.item) n++;
      }
      return n / 40;
    };
    const [petit, gros, petitB, grosB] = [essai(3, 0), essai(15, 0), essai(3, 100), essai(15, 100)];
    ok(`arme lâchée : petit coup ${petit.toFixed(0)} %, gros ${gros.toFixed(0)} % ; blessé à 100 % : ${petitB.toFixed(0)} % et ${grosB.toFixed(0)} %`, petit > 1 && petit < 5 && petitB > petit && gros > petitB && grosB > gros && grosB < 40);
    ok('jamais sous le bouclier', essai(15, 150, true) === 0);
    let vrai = 0;
    let seul = 0;
    let repris = 0;
    let blesse = 0;
    for (const kind of ITEM_KINDS) for (let i = 0; i < 40; i++) {
      const sim = mk({ seed: i + 1, items: false });
      const [a, b] = sim.fighters;
      place(a, 0);
      place(b, 1);
      a.facing = 1;
      give(sim, b, kind);
      b.pct = 60;
      sim.step([key('ra', 'ra'), NONE]);
      let l = null;
      for (let f = 0; f < 240; f++) {
        sim.step([NONE, NONE]);
        for (const e of sim.events) {
          if (e.type === 'lache') l = sim.items.find((q) => q.kind === kind);
          else if (l && (e.type === 'hit' || e.type === 'slip' || e.type === 'boom')) blesse++;
        }
        if (l && l.state === 'ground') break;
      }
      if (!l) continue;
      vrai++;
      if (l.state !== 'ground' || b.item) continue;
      seul++;
      place(a, l.x, sim.stage.surf[l.gnd]);
      run(sim, 40, (k) => (k === 0 ? key('t') : NONE));
      if (a.item === l) repris++;
    }
    ok(`un vrai coup la fait tomber au sol sans blesser, et l’autre peut la prendre (${vrai} fois)`, vrai > 10 && seul === vrai && repris === seul && !blesse);
  }

  // L'objet tenu est perdu avec la vie
  {
    const sim = mk();
    const [a] = sim.fighters;
    const it = give(sim, a, 'bat');
    Object.assign(a, { grounded: false, gnd: -1, state: 'air', x: 30, y: 2 });
    run(sim, 3);
    ok('objet perdu à l’éjection', !a.item && !sim.items.includes(it) && a.stocks === 2);
  }

  // Un objet au sol disparaît au bout de 15 s
  {
    const sim = mk();
    const it = onGround(sim, 'fish', 5);
    const ev = run(sim, GROUND_LIFE + 2);
    ok('objet au sol : disparaît au bout de 15 s', !sim.items.includes(it) && ev.some((e) => e.type === 'ivanish'));
  }

  // Apparitions : jamais plus de 3 objets à la fois ; chaque sorte finit par tomber
  {
    const sim = mk({ items: true, seed: 5 });
    let max = 0;
    const seen = new Set();
    let spawns = 0;
    for (let k = 0; k < 60 * 240; k++) {
      sim.step([NONE, NONE]);
      for (const e of sim.events) if (e.type === 'ispawn') spawns++;
      for (const i of sim.items) seen.add(i.kind);
      max = Math.max(max, sim.items.filter((i) => i.state !== 'swarm').length);
    }
    ok('apparitions : 3 objets au plus, les 10 sortes tombent', max <= MAX_ITEMS && seen.size === ITEM_KINDS.length, `${spawns} apparitions en 4 min`);
  }

  // Attraper au vol avec Lancer
  {
    const sim = mk();
    const [a, b] = sim.fighters;
    place(a, -2);
    place(b, 3);
    const bomb = addItem(sim, 'bomb', 1.5, 1.0, 'thrown');
    bomb.owner = 1;
    bomb.vx = -11;
    bomb.vy = 1;
    let caught = false;
    for (let k = 0; k < 40 && !caught; k++) {
      const near = Math.abs(bomb.x - a.x) < 1.0;
      sim.step([near ? key('t') : NONE, NONE]);
      caught = a.item === bomb;
    }
    ok('Lancer au bon moment : attrapé au vol', caught && a.pct === 0);
  }

  // Lancer vers l'arrière : on se retourne
  {
    const sim = mk();
    const [a] = sim.fighters;
    place(a, -1);
    a.facing = 1;
    const it = give(sim, a, 'fish');
    sim.step([key('lt', 'lt'), NONE]);
    ok('lancer vers l’arrière : se retourne', a.facing === -1 && it.vx < 0 && it.state === 'thrown');
  }

  // Arme lancée exprès : elle touche puis retombe
  {
    const sim = mk();
    const [a, b] = sim.fighters;
    place(a, -2);
    place(b, 1.5);
    give(sim, a, 'bat');
    const ev = run(sim, 120, (k) => (k === 0 ? key('t') : NONE));
    ok('batte lancée : touche puis retombe par terre', hitsBy(ev, 'bat', 1).length === 1 && sim.items.some((i) => i.kind === 'bat' && i.state === 'ground'));
  }
  return out;
}

// ---------------------------------------------------------------- L'ordi contre l'ordi, objets activés
function runMatch(c1, c2, seed, stage) {
  const sim = new Sim([{ char: c1 }, { char: c2 }], { stocks: 3, seed, stage, items: true });
  const ais = [createAI(LEVEL), createAI(LEVEL)];
  const r = { frames: 0, over: false, kos: 0, sds: 0, pickups: 0, throws: 0, itemHits: 0, hits: 0, booms: 0, slips: 0, catches: 0, homeruns: 0 };
  while (!sim.over && sim.frame < 60 * 60 * 6) {
    sim.step(sim.fighters.map((f, i) => aiInput(ais[i], f, sim)));
    for (const e of sim.events) {
      if (e.type === 'ko') {
        r.kos++;
        if (e.by < 0) r.sds++;
      } else if (e.type === 'hit') {
        r.hits++;
        if (e.item) r.itemHits++;
        if (e.homerun) r.homeruns++;
      } else if (e.type === 'pickup') r.pickups++;
      else if (e.type === 'throw') r.throws++;
      else if (e.type === 'boom') r.booms++;
      else if (e.type === 'slip') r.slips++;
      else if (e.type === 'catch') r.catches++;
    }
    for (const f of sim.fighters) if (!Number.isFinite(f.x) || !Number.isFinite(f.y)) throw new Error(`position invalide ${c1}/${c2}`);
    for (const it of sim.items) if (!Number.isFinite(it.x) || !Number.isFinite(it.y)) throw new Error(`objet invalide ${it.kind}`);
  }
  r.frames = sim.frame;
  r.over = sim.over;
  r.winner = sim.winner;
  return r;
}

function cpuBench(stage) {
  const t0 = Date.now();
  const tot = { n: 0, frames: 0, unfinished: 0, kos: 0, sds: 0, pickups: 0, throws: 0, itemHits: 0, hits: 0, booms: 0, slips: 0, catches: 0, homeruns: 0 };
  const wins = Object.fromEntries(ROSTER.map((c) => [c.id, [0, 0]]));
  for (const a of ROSTER) {
    for (const b of ROSTER) {
      for (let s = 1; s <= SEEDS; s++) {
        const r = runMatch(a.id, b.id, s * 31 + 7, stage);
        tot.n++;
        tot.frames += r.frames;
        if (!r.over) tot.unfinished++;
        for (const k of ['kos', 'sds', 'pickups', 'throws', 'itemHits', 'hits', 'booms', 'slips', 'catches', 'homeruns']) tot[k] += r[k];
        if (a.id !== b.id && r.over && r.winner >= 0) {
          wins[a.id][1]++;
          wins[b.id][1]++;
          wins[r.winner === 0 ? a.id : b.id][0]++;
        }
      }
    }
  }
  const per = (v) => (v / tot.n).toFixed(1);
  console.log(`\n${stage === 'tour' ? 'Tour du château' : 'Arène céleste'} : ${tot.n} matchs avec objets (ordi niveau ${LEVEL}) en ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  console.log(`Durée moyenne : ${Math.round(tot.frames / tot.n / 60)} s — non terminés en 6 min : ${tot.unfinished}`);
  console.log(`Par match : ${per(tot.pickups)} ramassés, ${per(tot.throws)} lancés, ${per(tot.catches)} attrapés, ${per(tot.itemHits)} coups d’objet sur ${per(tot.hits)} coups, ${per(tot.booms)} explosions, ${per(tot.slips)} glissades, ${per(tot.homeruns)} coups de circuit`);
  console.log(`Éjections : ${tot.kos} dont chutes sans coup reçu : ${tot.sds} (${Math.round((100 * tot.sds) / tot.kos)} %)`);
  console.log('Victoires hors miroirs :');
  for (const c of ROSTER) {
    const [w, n] = wins[c.id];
    console.log(`  ${c.name.padEnd(10)} ${String(Math.round((100 * w) / n)).padStart(3)} %  (${w}/${n})`);
  }
  return tot;
}

const res = checks();
let bad = 0;
for (const [name, good, info] of res) {
  if (!good) bad++;
  console.log(`${good ? 'OK ' : 'ÉCHEC'} ${name}${info ? `  (${info})` : ''}`);
}
if (process.argv.includes('--vite')) process.exit(bad ? 1 : 0);
cpuBench('arene');
cpuBench('tour');
process.exit(bad ? 1 : 0);
