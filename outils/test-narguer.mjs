// Narguer : le 67, la danse de l'aura, ce qui les arrête, les touches et les manettes. node outils/test-narguer.mjs
let bad = 0;
const ok = (c, m) => { console.log(`${c ? 'OK  ' : 'RATÉ'} ${m}`); if (!c) bad++; };
const ecoute = {};
globalThis.window = { addEventListener: (t, f) => { ecoute[t] = f; } };
globalThis.document = { addEventListener() {}, hidden: false };
const bouton = (i, on) => { pads[0].buttons[i].pressed = on; };
let pads = [];
Object.defineProperty(globalThis, 'navigator', { value: { getGamepads: () => pads, language: 'fr' }, configurable: true });
const garde = {};
globalThis.localStorage = { getItem: (k) => garde[k] ?? null, setItem: (k, v) => { garde[k] = v; } };
const { Sim, NOINPUT } = await import('../js/sim.js');
const { STAGES } = await import('../js/stages.js');
const { ROSTER } = await import('../js/roster.js');
const input = await import('../js/input.js');
const pm = await import('../js/pads.js');
const N = (k = {}) => ({ ...NOINPUT, n: 1, pn: 1, ...k });
const mk = (stage = 'arene', char = 'lion') => { const s = new Sim([{ char }, { char: 'ours' }], { stage, seed: 3 }); s.fighters[0].reset(0, s.fighters[0].groundY ?? 0, 1, true); return s; };
{
  const s = mk();
  const f = s.fighters[0];
  for (const [k, I, n] of [[0, N(), 84], [1, N({ d: 1 }), 132]]) {
    s.step([I]);
    ok(f.state === 'nargue' && f.nargue === k && s.events.some((e) => e.type === 'nargue' && e.k === k), k ? 'avec Bas : la danse de l’aura' : 'la touche seule : le 67');
    let t = 0;
    while (f.state === 'nargue' && t < 400) { s.step([k ? { ...NOINPUT, d: 1 } : NOINPUT]); t++; }
    ok(Math.abs(t - n) < 3, `elle dure ${(t / 60).toFixed(1)} s puis s'arrête seule`);
    s.step([]); s.step([]);
  }
  for (const [nom, I, st] of [['Droite', { r: 1, pr: 1 }, 'run'], ['Saut', { j: 1, pj: 1 }, 'jumpsquat'], ['Frappe', { a: 1, pa: 1 }, 'attack'], ['Bouclier', { b: 1, pb: 1 }, 'shield']]) {
    s.step([N()]); s.step([]); s.step([{ ...NOINPUT, ...I }]);
    ok(f.state === st, `${nom} l'arrête aussitôt (${f.state})`);
    for (let i = 0; i < 90; i++) s.step([]);
    f.reset(0, 0, 1, true);
  }
  f.y = 3; f.grounded = false; f.state = 'air';
  s.step([N()]);
  ok(f.state === 'air', 'rien en l’air');
}
{
  const s = mk();
  const [a, b] = s.fighters;
  a.reset(0, 0, 1, true); b.reset(1, 0, -1, true); a.intang = b.intang = 0;
  s.step([N()]);
  for (let i = 0; i < 40 && a.state === 'nargue'; i++) s.step([NOINPUT, i ? NOINPUT : { ...NOINPUT, a: 1, pa: 1 }]);
  ok(a.pct > 0 && a.state === 'hitstun', 'on peut le frapper pendant qu’il nargue');
}
{
  const rate = [];
  for (const S of STAGES) for (const c of ROSTER) {
    const s = new Sim([{ char: c.id }, { char: 'ours' }], { stage: S.id, seed: 3 });
    for (let i = 0; i < 40; i++) s.step([]);
    const f = s.fighters[0];
    if (!f.grounded) continue;
    s.step([N()]);
    if (f.state !== 'nargue') rate.push(`${S.id} ${c.id} ${f.state}`);
  }
  ok(!rate.length, `chaque animal, dans chaque niveau ${rate}`);
}
{
  input.attachInput();
  const touche = (code) => { ecoute.keydown({ code, key: '', preventDefault() {} }); const r = [0, 1].map((p) => input.readPlayer(p)); ecoute.keyup({ code, preventDefault() {} }); [0, 1].map((p) => input.readPlayer(p)); return r; };
  input.setHumains([0, 1], false);
  let r = touche('KeyR'); ok(r[0].pn && !r[1].pn, 'R : joueur 1');
  r = touche('KeyP'); ok(r[1].pn && !r[0].pn, 'P : joueur 2');
  pads = [{ index: 0, id: 'Xbox', connected: true, mapping: 'standard', axes: [0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }];
  const lit = (i) => { bouton(i, true); input.pollPads(); const q = input.readPlayer(0); bouton(i, false); input.pollPads(); input.readPlayer(0); return q; };
  ok(lit(8).pn && lit(11).pn && !lit(0).pn, 'manette : Select ou R3');
  const info = pm.padInfo(pads[0]);
  garde['pattes-et-baffes-manettes'] = '{}';
  pm.bindTo(info, 'j', { k: 'b', i: 8 });
  ok(!pm.bindingsOf(info).n.some((b) => b.i === 8) && pm.bindingsOf(info).n.length === 1, 'un bouton repris par une autre action quitte Narguer');
}
console.log(bad ? `${bad} raté(s)` : 'Tout est bon');
process.exit(bad ? 1 : 0);
