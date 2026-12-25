// La qualité automatique, sur des ordinateurs simulés. node outils/test-allure.mjs
globalThis.document = { hidden: false };
globalThis.location = { search: '' };
let garde = null;
Object.defineProperty(globalThis, 'localStorage', { value: { getItem: () => garde, setItem: (_, v) => (garde = String(v)) }, configurable: true });
const { Allure, CRANS } = await import('../js/beau/allure.js');
let bad = 0;
const ok = (c, m) => { console.log(`${c ? 'OK  ' : 'RATÉ'} ${m}`); if (!c) bad++; };
const vue = () => ({ rendu: { q: 1, image: { samples: 4, dispose() {} } }, key: { shadow: { mapSize: { x: 2048, set(x) { this.x = x; } }, map: null } }, resize() {} });
// cout : ms par image pour un cran ; l'écran n'affiche qu'à des multiples de 16,7
const joue = (cout, s, bride = 0) => { const a = new Allure(vue()); let n = 0, t = 0; const v = new Set([a.cran]); while (t < s) { const ms = Math.max(bride, Math.ceil(cout(a.cran) / 16.7) * 16.7); a.image(ms, true); t += ms / 1000; if (!v.has(a.cran)) n++; v.add(a.cran); } return a; };
garde = null; ok(joue(() => 8, 120).cran === 0, 'ordinateur rapide : tout reste au plus beau');
garde = null; let a = joue((c) => [30, 24, 15, 10, 8][c], 40); ok(a.cran === 2, `ordinateur moyen : s'arrête au premier cran fluide (${a.cran})`);
a = joue((c) => [30, 24, 15, 10, 8][c], 10); ok(a.cran === 2, 'la fois suivante, il commence directement au bon cran');
garde = null; a = joue((c) => [80, 60, 45, 30, 22][c], 60); ok(a.cran === CRANS.length - 1, 'ordinateur très lent : cran le plus léger');
garde = null; a = joue(() => 8, 60, 33.3); ok(a.cran === 1 && a.fige, 'navigateur bridé à 30 : on ne sacrifie pas l’image pour rien');
garde = null; a = joue((c) => [30, 24, 15, 10, 8][c], 600); ok(a.remontees <= 2 && a.cran === 2, `pas de va-et-vient en dix minutes (${a.remontees} essais)`);
const saute = (part, s) => { const a = new Allure(vue()); for (let t = 0, i = 0; t < s; i++) { const p = part(a.cran), ms = p && i % Math.round(1 / p) === 0 ? 33.4 : 16.7; a.image(ms, true); t += ms / 1000; } return a; };
garde = null; a = saute((c) => [0.08, 0, 0, 0, 0][c], 30); ok(a.cran === 1, `quelques images ratées (8 %) : un cran de moins suffit (${a.cran})`);
garde = null; a = saute(() => 0.01, 120); ok(a.cran === 0, 'un accroc isolé de temps en temps : on ne touche à rien');
garde = null; a = saute(() => 0.08, 50); ok(a.cran === 2, `accrocs qui ne viennent pas de l'image : on s'arrête à deux crans (${a.cran})`);
process.exit(bad ? 1 : 0);
