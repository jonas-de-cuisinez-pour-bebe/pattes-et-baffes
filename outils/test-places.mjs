// Les quatre places et qui joue avec quoi (clavier, manettes, écran tactile), sans navigateur.
//   node outils/test-places.mjs
import * as P from '../js/places.js';
let manettes = [];
Object.defineProperty(globalThis, 'navigator', { value: { getGamepads: () => manettes }, configurable: true });
const ecoute = {};
globalThis.window = { addEventListener: (t, f) => (ecoute[t] = f) };
globalThis.document = { addEventListener() {}, hidden: false };
const I = await import('../js/input.js');
let bad = 0;
const ok = (c, m) => { console.log(`${c ? 'OK  ' : 'RATÉ'} ${m}`); if (!c) bad++; };
const pad = (index) => ({ index, id: 'Test Vendor: 045e Product: 02fd', connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) });
const S = (mode) => ({ cur: [0, 0, 0, 1], mode, locked: [true, true, true, true], tient: [-1, -1, -1, -1], avant: [0, 0, 0, 0] });

let s = S([0, 2, 2, 2]);
ok(P.etiquette(s, 0) === 'J1' && P.etiquette(s, 2) === 'ORDI 3', 'étiquettes');
ok([0, 1, 2, 3].map((i) => P.tenue(s, i)).join() === '0,1,2,0', 'une tenue différente par doublon');
ok(P.valide([0, 2, -1, -1]) && !P.valide([1, 2, 0, 0]) && !P.valide([0, -1, -1, -1]) && !P.valide('x'), 'préférences abîmées refusées');

// Jetons
s = { ...S([0, 0, 2, -1]), cur: [0, 99, 5, 1] }; P.debut(s, 8);
ok(s.cur[1] === 0 && s.locked.join() === 'false,false,true,false' && P.enMain(s, 0) === 0 && P.enMain(s, 1) === 1, 'au début : jetons des humains en main, ceux des ordis posés');
ok(P.pose(s, 0, 3) === 0 && s.cur[0] === 3 && P.enMain(s, 0) === -1 && !P.prets(s), 'poser son jeton');
ok(P.prend(s, 0, 2) && P.enMain(s, 0) === 2 && !s.locked[2] && !P.prend(s, 1, 2), 'prendre le jeton d’un ordi : une seule main à la fois');
s.cur[2] = 7; P.repose(s, 0);
ok(s.cur[2] === 5 && s.locked[2] && P.enMain(s, 0) === -1, 'l’annuler le remet où il était');
ok(!P.prend(s, 0, 1), 'le jeton d’un autre humain ne se prend pas');
P.prend(s, 1, 2); P.pose(s, 1, 6);
ok(s.cur[2] === 6 && P.enMain(s, 1) === 1, 'après le jeton d’un ordi, on retrouve le sien');
P.pose(s, 1, 3);
ok(P.prets(s), 'tous posés : prêts');
// Humain, ordi, niveau, personne
ok(P.change(s, 2, 3, true) && s.locked[2] && s.cur[2] === 6, 'changer le niveau ne bouge pas le jeton');
P.prend(s, 0, 2); P.change(s, 2, 0, true);
ok(P.enMain(s, 0) === -1 && P.enMain(s, 2) === 2, 'un ordi tenu qui devient humain : le jeton passe dans sa main');
P.change(s, 2, 1, true); P.prend(s, 1, 2); P.change(s, 1, 2, true);
ok(s.locked[1] && s.locked[2] && s.tient[1] === -1, 'un humain qui devient ordi lâche ce qu’il tenait');
ok(P.change(s, 2, -1, true) && !P.change(s, 1, -1, true) && P.prets(s), 'jamais moins de deux joueurs');
ok(!P.change(s, 1, 0, false) && !P.change(s, 0, 2, true), 'pas d’humain sans manette, et J1 reste humain');
ok([0, .5, .99].every((h) => { const v = P.libre(s, 8, () => h); return v >= 0 && v < 8 && !P.actives(s).some((i) => s.cur[i] === v); }), 'un nouvel ordi prend un combattant libre');

// Aventure : un ou deux humains, et la baston retrouve ses places
s = { ...S([0, 2, 3, -1]), solo: false, duo: false }; P.versAventure(s, true);
ok(P.actives(s).join() === '0' && P.modesBaston(s).join() === '0,2,3,-1' && !P.change(s, 1, 2, true) && !P.change(s, 2, 0, true), 'aventure : seul, sans ordi ni troisième joueur');
ok(!P.change(s, 1, 0, false) && P.change(s, 1, 0, true) && P.humains(s).join() === '0,1' && !P.prets(s), 'aventure : un deuxième joueur entre, son jeton en main');
ok(P.change(s, 1, -1, true) && P.actives(s).length === 1, 'aventure : et peut repartir');
s.duo = true; P.versAventure(s, true); ok(P.humains(s).length === 2 && P.modesBaston(s).join() === '0,2,3,-1', 'aventure : à deux, retenu');
P.versAventure(s, false); ok(s.mode.join() === '0,2,3,-1' && !s.solo, 'la baston retrouve ses places');

I.attachInput();
const tap = (code) => { ecoute.keydown({ code, key: code, preventDefault() {} }); };
const lache = (code) => ecoute.keyup({ code, preventDefault() {} });
const qui = (code) => { tap(code); const r = [0, 1, 2, 3].filter((p) => { const i = I.readPlayer(p); return i.l || i.r || i.a; }); lache(code); for (let p = 0; p < 4; p++) I.readPlayer(p); return r.join(); };
const quiPad = (k) => { manettes[k].buttons[14].pressed = true; I.pollPads(); const r = [0, 1, 2, 3].filter((p) => I.readPlayer(p).l).join(); manettes[k].buttons[14].pressed = false; I.pollPads(); for (let p = 0; p < 4; p++) I.readPlayer(p); return r; };
const vide = () => { const L = []; let e; while ((e = I.nextMenuEvent())) L.push(e); return L; };
I.pollPads(); I.setHumains([0], false);
ok(qui('KeyA') === '0' && qui('ArrowLeft') === '0', 'seul : tout le clavier au joueur 1');
I.setHumains([0, 2], false);
ok(qui('KeyA') === '0' && qui('ArrowLeft') === '2', 'deux humains (J1 et J3) : une moitié du clavier chacun');
ok(I.maxHumains(false) === 2 && I.maxHumains(true) === 1, 'sans manette : deux humains au clavier, un sur tactile');
manettes = [pad(0), pad(3)]; I.pollPads(); I.setHumains([0, 1, 2, 3], false);
ok(I.maxHumains(false) === 4 && quiPad(0) === '0' && quiPad(1) === '1' && qui('KeyA') === '2' && qui('ArrowLeft') === '3', 'quatre humains : deux manettes et le clavier partagé');
manettes = [pad(0), pad(1), pad(2)]; I.pollPads(); I.setHumains([0, 1, 2], false);
ok([0, 1, 2].map(quiPad).join() === '0,1,2' && qui('KeyA') === '0', 'trois manettes, trois humains');
manettes = [pad(0), pad(1), pad(2), pad(3)]; I.pollPads(); I.setHumains([0, 1, 2, 3], false);
ok([0, 1, 2, 3].map(quiPad).join() === '0,1,2,3', 'quatre manettes, quatre humains');
I.geler(); const m1 = manettes[1]; manettes = [manettes[0], manettes[2], manettes[3]]; I.pollPads();
ok(quiPad(1) === '2' && quiPad(2) === '3', 'une manette débranchée en plein combat ne décale personne');
manettes = [...manettes, m1]; I.pollPads();
ok(quiPad(3) === '1', 'rebranchée, elle revient à son joueur');
manettes = [pad(0), pad(1), pad(2), pad(5)]; I.pollPads();
ok(quiPad(3) === '3', 'une autre manette reprend la place vide');
manettes = [pad(0), pad(1)]; I.setHumains([0], false); I.pollPads(); vide();
manettes[1].buttons[0].pressed = true; I.pollPads();
let ev = vide()[0];
ok(ev.player === -2 && ev.pad === 1 && ev.type === 'ok', 'une manette sans joueur se signale');
I.placeManette(1, 1, [0, 1], false); I.setHumains([0, 1], false);
ok(quiPad(1) === '1' && quiPad(0) === '0', 'elle rejoint à la bonne place');
manettes = [pad(0)]; I.pollPads(); I.setHumains([0, 1], true);
ok(quiPad(0) === '1' && I.commandesDe(0).join() === 'ecran', 'tactile : J1 à l’écran, la manette à J2');
// Direction de la main : stick à fond ou à moitié, croix, clavier
manettes = [pad(0)]; I.setHumains([0], false); manettes[0].axes = [0.5, 0, 0, 0]; I.pollPads();
let d = I.direction(0); ok(d.x === 0.5 && d.y === 0, 'stick à moitié : la main va moins vite');
manettes[0].axes = [0.1, 0.1, 0, 0]; I.pollPads(); d = I.direction(0); ok(!d.x && !d.y, 'un stick au repos ne bouge rien');
manettes[0].buttons[12].pressed = true; manettes[0].buttons[15].pressed = true; I.pollPads(); d = I.direction(0);
ok(Math.abs(Math.hypot(d.x, d.y) - 1) < 1e-9 && d.x > 0 && d.y < 0, 'croix en diagonale : pas plus vite');
manettes = []; I.pollPads(); I.setHumains([0, 1], false); tap('ArrowLeft'); ok(I.direction(1).x === -1 && !I.direction(0).x, 'les flèches bougent la main de J2 seulement'); lache('ArrowLeft');
ok(I.joueurEntree() === 1, 'Entrée agit pour qui a les flèches');
// Boutons par défaut : le bouton du haut saute, les autres frappent (manette standard, 8BitDo en Bluetooth)
for (const [nom, id, mapping, haut, frappe] of [['standard', 'Test Vendor: 045e Product: 02fd', 'standard', 3, [0, 1, 2, 5]], ['8BitDo', 'Ultimate 2C Vendor: 2dc8 Product: 301b', '', 4, [0, 1, 3, 7]]]) {
  const g = { ...pad(0), id, mapping };
  manettes = [g]; I.setHumains([0], false); I.pollPads(); I.readPlayer(0);
  const lit = (i) => { g.buttons[i].pressed = true; I.pollPads(); const r = I.readPlayer(0); g.buttons[i].pressed = false; I.pollPads(); I.readPlayer(0); return r; };
  const y = lit(haut);
  ok(y.j && !y.a && frappe.every((i) => { const r = lit(i); return r.a && !r.j; }), `manette ${nom} : Y saute, A et B frappent`);
}
vide();
// Donner la manette au joueur de son choix
manettes = []; I.pollPads(); I.remetChoix([]); manettes = [pad(0)]; I.pollPads(); I.setHumains([0, 1, 2], false);
ok(quiPad(0) === '0', 'une manette, trois humains : d’office au joueur 1');
ok(I.donneManette(2) && quiPad(0) === '2' && qui('KeyA') === '0' && qui('ArrowLeft') === '1', 'donnée au joueur 3 : le clavier reste aux joueurs 1 et 2');
ok(!I.donneManette(2), 'il l’a déjà : rien à changer');
I.setHumains([0, 2], false); I.geler();
ok(quiPad(0) === '2' && qui('KeyA') === '0' && qui('ArrowLeft') === '2', 'gardée en combat, et à deux humains (J1 et J3)');
I.setHumains([0], false); ok(quiPad(0) === '0', 'si J3 redevient un ordi, elle revient au joueur 1');
I.setHumains([0, 1, 2], false); manettes = []; I.pollPads(); manettes = [pad(4)]; I.pollPads(); I.setHumains([0, 1, 2], false);
ok(quiPad(0) === '2', 'éteinte puis rallumée, elle revient au joueur 3');
manettes = [pad(4), pad(5)]; I.pollPads(); I.setHumains([0, 1, 2], false);
ok(quiPad(0) === '2' && quiPad(1) === '0', 'une deuxième manette va au premier sans manette');
ok(I.donneManette(2) && quiPad(0) === '0' && quiPad(1) === '2', '« Autre manette » échange les deux');
manettes = []; I.pollPads(); I.remetChoix([]); I.setHumains([0, 2], false);
ok(I.donneManette(2) && I.commandesDe(2).join() === 'fleches', 'choisie avant que le navigateur la voie');
manettes = [pad(0)]; I.pollPads();
ok(quiPad(0) === '2' && I.choixManettes().join() === '2', 'au premier appui, elle va au joueur 3');
{
  const S = { mode: [0, 0, 2, 2], locked: [true, false, true, true], cur: [1, 1, 2, 3], tient: [-1, -1, -1, -1], equipes: true, eq: [0, 0, 0, 0], solo: false, duo: false };
  P.versAventure(S, true);
  ok(P.actives(S).join() === '0' && P.humains(S).join() === '0' && P.prets(S) && P.campsPrets(S), 'aventure : le joueur 1 suffit');
  P.versAventure(S, false);
  ok(P.actives(S).length === 4 && !P.prets(S), 'retour à la baston : les quatre places sont gardées');
}
console.log(bad ? `\n${bad} raté(s)` : '\nTout est bon');
process.exit(bad ? 1 : 0);
