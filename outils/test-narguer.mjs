// Narguer : le 67, la danse de l'aura, ce qui les arrête, les touches et les manettes. node outils/test-narguer.mjs
let bad = 0;
const ok = (c, m) => { console.log(`${c ? 'OK  ' : 'RATÉ'} ${m}`); if (!c) bad++; };
const ecoute = {};
globalThis.window = { addEventListener: (t, f) => { ecoute[t] = f; } };
globalThis.document = { addEventListener() {}, hidden: false };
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
// ---- Le clavier, puis les manettes. Un réglage de 8BitDo fait avant que la croix nargue attend dans le navigateur
const STORE = 'pattes-et-baffes-manettes';
const B = (i) => ({ k: 'b', i });
garde[STORE] = JSON.stringify({ '2dc8:301b|bitdo': { j: [B(0)], a: [B(1)], t: [B(6)], b: [B(8)], n: [B(10), B(14)], p: [B(11)] } });
const manette = (index, id, mapping, axes) => ({ index, id, connected: true, mapping, axes, buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) });
const branche = (g) => { pads = [g]; input.pollPads(); input.setHumains([0], false); input.readPlayer(0); };
// Ce que reçoit le joueur 1 quand on tient (n images) un bouton, ou une position des sticks et de la croix
const pose = (x, on) => { if (typeof x === 'number') pads[0].buttons[x].pressed = on; else for (const [i, v, repos = 0] of x) pads[0].axes[i] = on ? v : repos; };
const lit = (x, n = 1) => {
  pose(x, true);
  let q;
  for (let i = 0; i < n; i++) { input.pollPads(); q = input.readPlayer(0); }
  pose(x, false); input.pollPads(); input.readPlayer(0);
  return q;
};
const bouge = (q) => q.l || q.r || q.u || q.d || q.j;
{
  input.attachInput();
  const touche = (code) => { ecoute.keydown({ code, key: '', preventDefault() {} }); const r = [0, 1].map((p) => input.readPlayer(p)); ecoute.keyup({ code, preventDefault() {} }); [0, 1].map((p) => input.readPlayer(p)); return r; };
  input.setHumains([0, 1], false);
  let r = touche('KeyR'); ok(r[0].pn && !r[1].pn, 'R : joueur 1');
  r = touche('KeyP'); ok(r[1].pn && !r[0].pn, 'P : joueur 2');
}
const [HAUT, BAS, GAUCHE, DROITE] = [12, 13, 14, 15];
{
  branche(manette(0, 'Xbox', 'standard', [0, 0]));
  ok([HAUT, BAS, GAUCHE, DROITE].every((i) => { const q = lit(i); return q.pn && !bouge(q); }), 'manette : la croix nargue, et ne fait plus ni bouger ni sauter');
  ok(lit(BAS).n === 2 && [HAUT, GAUCHE, DROITE].every((i) => lit(i).n === 1), 'vers le bas, la danse de l’aura ; ailleurs, le 67');
  ok(![0, 8, 11].some((i) => lit(i).pn), 'Select et le clic du stick droit ne narguent plus');
  ok(lit([[0, 1]]).pr && lit([[0, -1]]).pl && lit([[1, -1]]).pj && lit([[1, 1]]).pd && !lit([[0, 1]]).pn, 'on se déplace au stick');
  for (const [i, k] of [[GAUCHE, 0], [BAS, 1]]) {
    const s = mk('foret');
    const f = s.fighters[0];
    s.step([lit(i)]);
    ok(f.state === 'nargue' && f.nargue === k, `dans un combat, croix ${k ? 'vers le bas : l’aura' : 'à gauche : le 67'}`);
  }
  while (input.nextMenuEvent());
  pose(GAUCHE, true); input.pollPads();
  ok(input.nextMenuEvent()?.type === 'left' && input.direction(0).x === -1, 'dans les menus et au choix des combattants, la croix navigue toujours');
  pose(GAUCHE, false); input.pollPads();
  // Réglages
  const info = pm.padInfo(pads[0]);
  pm.bindTo(info, 'n', B(8), true);
  ok(lit(8).pn && lit(HAUT).pn, '« + » ajoute un bouton à la croix');
  pm.bindTo(info, 'j', B(8));
  ok(!lit(8).pn && lit(8).pj && lit(HAUT).pn, 'un bouton repris par une autre action quitte Narguer');
  pm.bindTo(info, 't', B(HAUT));
  ok(lit(HAUT).pt && !lit(HAUT).pn && lit(GAUCHE).pn, 'une direction donnée à Lancer ne nargue plus, les autres si');
  pm.bindTo(info, 'n', B(8));
  ok(lit(8).pn && lit(GAUCHE).l && !lit(GAUCHE).pn, 'Narguer sur un autre bouton : la croix fait bouger de nouveau');
  pm.bindTo(info, 'n', B(DROITE));
  ok(lit(GAUCHE).pn && !bouge(lit(GAUCHE)) && pm.namesOf(info, 'n').join() === 'Croix', '« Changer », puis une direction : toute la croix nargue');
  ok(JSON.parse(garde[STORE])[info.key].n[0].k === 'c', 'et c’est gardé');
}
{
  // La 8BitDo en Bluetooth : la croix est un axe, à 1,29 au repos
  branche(manette(1, '8BitDo Ultimate 2C Wireless (Vendor: 2dc8 Product: 301b)', '', [0, 0, 0, 0, 0, 0, 0, 0, 0, 1.29]));
  const [h, d, b, g] = [-1, -3 / 7, 1 / 7, 5 / 7].map((v) => [[9, v, 1.29]]);
  ok([h, d, g].every((x) => { const q = lit(x); return q.pn && q.n === 1 && !bouge(q); }) && lit(b).n === 2, '8BitDo, réglée avant : sa croix nargue');
  ok(lit(0).pj && lit(1).pa && !lit(10).pn && !lit(14).pn, 'ses autres boutons restent réglés comme avant');
  ok(/Narguer : Croix\./.test(pm.padSummary(pads[0]).text), 'l’écran Commandes le dit');
}
{
  // Sans stick, la croix doit continuer de faire bouger
  branche(manette(2, 'Rétro sans axe', 'standard', []));
  ok(lit(DROITE).r && !lit(DROITE).n && lit(8).pn, 'manette sans stick : la croix fait bouger, Select nargue');
  branche(manette(3, 'Rétro, stick annoncé', 'standard', [0, 0, 0, 0]));
  ok(lit(DROITE).pn && !bouge(lit(DROITE)), 'stick jamais vu bouger : la croix nargue d’abord');
  ok(lit(DROITE, 40).r && lit(GAUCHE).l && !lit(GAUCHE).n && lit(8).pn, 'tenue une demi-seconde, elle fait bouger : personne ne reste coincé');
  lit([[0, 1]]);
  ok(lit(GAUCHE).pn && !bouge(lit(GAUCHE, 60)), 'dès que le stick a servi, elle nargue pour de bon');
}
console.log(bad ? `${bad} raté(s)` : 'Tout est bon');
process.exit(bad ? 1 : 0);
