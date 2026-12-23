// Reçoit les photos prises par outils/miniatures.html?envoi=1, écrit js/miniatures.js, puis s'arrête.
import { createServer } from 'node:http';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const file = fileURLToPath(new URL('../js/miniatures.js', import.meta.url));
const srv = createServer((q, r) => {
  r.setHeader('Access-Control-Allow-Origin', 'http://localhost:8780');
  if (q.method !== 'POST') return r.end();
  let b = '';
  q.on('data', (d) => (b += d));
  q.on('end', () => {
    const o = JSON.parse(b);
    if (!Object.entries(o).every(([k, v]) => /^[a-z]+$/.test(k) && /^data:image\/webp;base64,[\w+/=]+$/.test(v))) return r.end('refusé');
    writeFileSync(file, `// Photos des niveaux, fabriquées par outils/miniatures.html : ne pas modifier à la main.\nexport const MINI = ${JSON.stringify(o, null, 1)};\n`);
    r.end('enregistré');
    console.log(`${Object.keys(o).length} miniatures, ${(b.length / 1024).toFixed(0)} Ko`);
    srv.close();
    srv.closeAllConnections?.();
  });
}).listen(8797, '127.0.0.1');
