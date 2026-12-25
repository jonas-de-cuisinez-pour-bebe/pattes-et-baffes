// Photographie les niveaux (outils/miniatures.html) dans un Chrome invisible et écrit js/miniatures.js. Demande outils/sert.mjs.
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ouvre } from './chrome.mjs';

const c = await ouvre('http://localhost:8783/outils/miniatures.html', { ratio: 1 });
await c.attend('!!window.poids');
const o = await c.dit('window.out');
if (Object.entries(o).every(([k, v]) => /^[a-z]+$/.test(k) && /^data:image\/webp;base64,[\w+/=]+$/.test(v))) {
  writeFileSync(fileURLToPath(new URL('../js/miniatures.js', import.meta.url)), `// Photos des niveaux, fabriquées par outils/miniatures.html : ne pas modifier à la main.\nexport const MINI = ${JSON.stringify(o, null, 1)};\n`);
  console.log(Object.keys(o).length, 'miniatures', await c.dit('window.poids'));
} else console.log('refusé');
await c.image(process.argv[2] || '/dev/null');
c.ferme();
setTimeout(() => process.exit(), 600);
