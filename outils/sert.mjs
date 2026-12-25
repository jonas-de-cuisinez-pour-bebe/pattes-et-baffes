// Petit serveur d'essai : node outils/sert.mjs [port]. /avant/… sert le jeu d'origine (lecture seule), pour comparer.
import { createServer } from 'node:http';
import { createReadStream, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
const ICI = fileURLToPath(new URL('..', import.meta.url));
const AVANT = join(ICI, '../pattes-et-baffes');
const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.m4a': 'audio/mp4', '.json': 'application/json', '.bin': 'application/octet-stream' };
createServer((q, r) => {
  let p = normalize(decodeURIComponent(q.url.split('?')[0])).replace(/^(\.\.[/\\])+/, '');
  let base = ICI;
  if (p.startsWith('/avant/')) { base = AVANT; p = p.slice(6); }
  if (p.endsWith('/')) p += 'index.html';
  const f = join(base, p);
  if (!f.startsWith(join(base, '/')) || f.includes('/sauvegardes/')) { r.writeHead(403); return r.end(); }
  try {
    const s = statSync(f);
    if (!s.isFile()) throw 0;
    r.writeHead(200, { 'Content-Type': T[extname(f)] || 'application/octet-stream', 'Content-Length': s.size, 'Cache-Control': 'no-store' });
    createReadStream(f).pipe(r);
  } catch { r.writeHead(404); r.end('introuvable'); }
}).listen(+(process.argv[2] || 8783), '127.0.0.1', () => console.log(`http://localhost:${process.argv[2] || 8783}`));
