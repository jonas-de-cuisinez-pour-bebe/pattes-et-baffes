// Les persos survivent à une mise à jour : stockage vidé, deux appareils, suppressions, et l'envoi vers le compte. node outils/test-registre.mjs
import { readFileSync, existsSync } from 'node:fs';
import { nettoie, MAX_PERSO } from '../js/perso.js';
import { empreinte, note, reunit, nettoieRegistre } from '../js/registre.js';
import { deballe } from '../js/valise.js';
let bad = 0;
const ok = (c, m) => { console.log(`${c ? 'OK  ' : 'RATÉ'} ${m}`); if (!c) bad++; };
const p = (nom, x = {}) => nettoie({ nom, ...x });
const noms = (r) => r.persos.map((t) => t.nom).join();
const vide = { persos: [], dates: {} };
const A = { persos: [p('Un'), p('Deux'), p('Trois')], dates: {} };
A.dates = note({}, [], A.persos, 1000);
ok(noms(reunit(vide, A)) === 'Un,Deux,Trois', 'stockage vidé : tout revient du compte');
ok(noms(reunit(A, vide)) === 'Un,Deux,Trois', 'compte vide : rien ne disparaît');
const S = { persos: [A.persos[0], A.persos[2]], dates: note(A.dates, A.persos, [A.persos[0], A.persos[2]], 2000) };
ok(noms(reunit(S, A)) === 'Un,Trois' && noms(reunit(A, S)) === 'Un,Trois', 'un perso supprimé ne revient pas, dans les deux sens');
const R = { persos: A.persos, dates: note(S.dates, S.persos, A.persos, 1500) };
ok(noms(reunit(S, R)) === 'Un,Trois,Deux', 'recréé après coup : il revient, même avec une horloge en retard');
const M = [p('Un', { peau: '#ffffff' }), A.persos[1], A.persos[2]];
const E = { persos: M, dates: note(A.dates, A.persos, M, 3000) };
ok(reunit(E, A).persos.length === 3 && reunit(A, E).persos.every((t) => empreinte(t) !== empreinte(A.persos[0])), 'retouché : une seule version, la dernière');
ok(reunit({ persos: A.persos, dates: {} }, { persos: [p('Autre')], dates: {} }).persos.length === 4, 'anciennes sauvegardes sans date : réunies');
ok(reunit({ persos: Array.from({ length: 20 }, (_, i) => p(`a${i}`)), dates: {} }, { persos: Array.from({ length: 20 }, (_, i) => p(`b${i}`)), dates: {} }).persos.length === MAX_PERSO, 'jamais plus que la limite');
ok(nettoieRegistre({ persos: [null, 3, { nom: '<b>x' }], dates: { a: 'x', '<>': 3 } }).persos[0].nom === 'bx', 'sauvegarde abîmée : nettoyée');

// Le vrai module d'envoi, face à un faux compte
const base = {};
const faux = (json) => ({ exists: json !== undefined, metadata: { fromCache: faux.cache }, data: () => ({ json }) });
const lent = (ms) => new Promise((r) => setTimeout(r, ms));
let coupe = null;
globalThis.window = { claude: { use: async (n) => (n === 'user' ? { id: async () => 'moi' } : { doc: (c) => ({ get: async () => { if (coupe === c) throw new Error('panne'); return faux(base[c]); }, set: async (d) => { base[c] = d.json; } }) }) } };
const nuage = await import('../js/nuage.js');
base['data/users/moi/persos'] = JSON.stringify(A);
let ici = vide;
faux.cache = true;
await nuage.branche({ aventure: { lire: () => ({ e: 1 }), fond() {} }, persos: { lire: () => ici, fond: (d) => { ici = reunit(ici, nettoieRegistre(d)); } } });
await lent(60);
ok(JSON.parse(base['data/users/moi/persos']).persos.length === 3, 'réponse incertaine du compte : on n’écrit rien par-dessus');
faux.cache = false;
nuage.range(0);
await lent(60);
ok(noms(ici) === 'Un,Deux,Trois' && JSON.parse(base['data/users/moi/persos']).persos.length === 3, 'appli vidée par une mise à jour : les persos reviennent, le compte reste entier');
const plus = [...ici.persos, p('Quatre')];
ici = { persos: plus, dates: note(ici.dates, ici.persos, plus) };
coupe = 'data/users/moi/aventure';
nuage.range(0);
await lent(60);
ok(JSON.parse(base['data/users/moi/persos']).persos.length === 4, 'nouveau perso : dans le compte, même si l’aventure est en panne');
const f = new URL('../mes-persos.txt', import.meta.url);
if (existsSync(f)) {
  const L = deballe(readFileSync(f, 'utf8'));
  ok(reunit(vide, { persos: L, dates: {} }).persos.length === L.length, `les ${L.length} persos sauvegardés reviennent tous`);
  if (process.argv[2]) (await import('node:fs')).writeFileSync(process.argv[2], JSON.stringify({ json: JSON.stringify({ persos: L, dates: {} }) }));
}
console.log(bad ? `${bad} raté(s)` : 'Tout est bon');
process.exit(bad ? 1 : 0);
