// Emporter ses persos : aller-retour, codes abîmés, doublons, limite. node outils/test-valise.mjs [sauvegarde.json]
import { readFileSync } from 'node:fs';
import { emballe, deballe, ajoute, bilan } from '../js/valise.js';
import { nettoie, CHOIX, MAX_PERSO } from '../js/perso.js';
let ko = 0;
const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'NON '} ${t}`); if (!c) ko++; };
const eg = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const L = Array.from({ length: MAX_PERSO }, (_, i) => nettoie({ nom: ['Noé', 'Zoé 🐙', 'Capt\'ain'][i % 3] + i, ...Object.fromEntries(Object.entries(CHOIX).map(([k, v]) => [k, Object.keys(v)[i % Object.keys(v).length]])), menton: i / 24, peau: '#8a5635', cils: !!(i % 2) }));
const c = emballe(L);
ok(eg(deballe(c), L), `${MAX_PERSO} persos : aller-retour identique (${c.length} caractères)`);
ok(eg(deballe(`Voici :\n${c.replace(/(.{60})/g, '$1\n')}\nBon jeu`), L), 'code coupé en lignes au milieu d’un message');
ok(deballe(c.slice(0, -30)) === null, 'code incomplet refusé');
ok(['', 'bonjour', 'PB1.', 'PB1.!!.', 'PB1.e30.'].every((x) => deballe(x) === null), 'autres textes refusés');
ok(eg(ajoute(L.slice(0, 5), L.slice(3, 8)).liste, L.slice(0, 8)), 'ajout sans doubler ni remplacer');
const r = ajoute(L.slice(0, 23), [L[23], nettoie({ nom: 'Trop' })]);
ok(r.liste.length === MAX_PERSO && r.refuses === 1, `limite respectée : ${bilan(r)}`);
const mal = `PB1.${btoa(JSON.stringify([{ nom: '<b>x', peau: 'url(x)', menton: 9, __proto__x: 1 }])).replace(/=+$/, '').replace(/[+]/g, '-').replace(/[/]/g, '_')}.`;
ok(deballe(mal)[0].nom === 'bx' && deballe(mal)[0].peau === '#e6b08c' && deballe(mal)[0].menton === 1, 'valeurs inconnues écartées');
if (process.argv[2]) {
  const V = JSON.parse(readFileSync(process.argv[2])).filter((x) => x[4].includes('"grinch"')).pop();
  const P = JSON.parse(V[4]).persos.map(nettoie);
  ok(P.length === 9 && eg(deballe(emballe(P)), P), `sauvegarde : ${P.map((p) => p.nom).join(', ')} (${emballe(P).length} caractères)`);
}
console.log(ko ? `\n${ko} erreur(s)` : '\nTout est bon');
process.exit(ko ? 1 : 0);
