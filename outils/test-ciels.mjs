// Les ciels, dans un Chrome invisible : chaque niveau, puis les trois voyages de la plage. node outils/test-ciels.mjs
// Un réglage oublié dans un ciel faisait planter le dessin : l'image restait figée tout le voyage.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ouvre } from './chrome.mjs';
const R = fileURLToPath(new URL('..', import.meta.url));
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
const serveur = createServer(async (q, r) => {
  try {
    const p = decodeURIComponent(q.url.split('?')[0]);
    const b = await readFile(join(R, p === '/' ? 'index.html' : p));
    r.writeHead(200, { 'content-type': T[extname(p)] || (p === '/' ? 'text/html' : 'application/octet-stream') }).end(b);
  } catch { r.writeHead(404).end(); }
});
await new Promise((ok) => serveur.listen(0, '127.0.0.1', ok));
let bad = 0;
const ok = (c, m) => { console.log(`${c ? 'OK  ' : 'RATÉ'} ${m}`); if (!c) bad++; };
const c = await ouvre(`http://127.0.0.1:${serveur.address().port}/`, { ratio: 1, l: 640, h: 360 });
try {
  await c.attend('!!window.allure');
  const r = JSON.parse(await c.dit(`(async () => {
    const { STAGES } = await import('/js/stages.js');
    const { FLY } = await import('/js/plage.js');
    const v = Object.values(window.allure).find((o) => o && o.plageSky);
    const sain = () => {
      const U = v.sky.material.uniforms, I = v.rendu.U;
      return [...['top', 'mid', 'hor', 'sunCol'].flatMap((k) => U[k].value.toArray()), ...U.cirrus.value.toArray(), I.halo.value, I.expo.value, I.satur.value, I.contraste.value, v.key.intensity, v.hemi.intensity].every(Number.isFinite);
    };
    const rates = [];
    const essai = (nom, f) => { try { f(); if (!sain()) rates.push(nom + ' : couleur invalide'); } catch (e) { rates.push(nom + ' : ' + e.message); } };
    for (const S of STAGES) essai(S.id, () => v.showStage(S.id));
    essai('plage', () => v.showStage('plage'));
    const avant = v.reflets.size;
    for (let n = 0; n < 3; n++) for (let t = 0; t < FLY; t += 3) essai('voyage ' + n + ' image ' + t, () => v.plageSky({ mode: 'vol', t, n: t >= FLY / 2 ? (n + 1) % 3 : n }, 0.5));
    v.showStage('arene');
    return JSON.stringify({ rates: rates.slice(0, 4), n: rates.length, neufs: v.reflets.size - avant });
  })()`));
  ok(!r.n, `tous les niveaux et trois voyages de la plage sans erreur de dessin ${r.rates.join(' | ')}`);
  ok(r.neufs === 0, `aucun reflet recalculé pendant le voyage (${r.neufs})`);
} catch (e) { ok(false, String(e).slice(0, 300)); }
c.ferme();
setTimeout(() => process.exit(bad ? 1 : 0), 700);
