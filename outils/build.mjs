// Fabrique dist/pattes-et-baffes.html : un seul fichier, jouable hors ligne par double-clic
// et publiable tel quel. Usage : node outils/build.mjs
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const candidates = [join(root, 'node_modules/esbuild'), join(root, '../mega-battles/node_modules/esbuild')];
const found = candidates.find((p) => existsSync(p));
if (!found) {
  console.error('esbuild introuvable : lance « npm i -D esbuild » dans le dossier du jeu.');
  process.exit(1);
}
const esbuild = require(found);

// Les morceaux de musiques/, collés dans la page en base64
const sons = {
  name: 'sons',
  setup(b) {
    b.onLoad({ filter: /js\/pistes\.js$/ }, async () => {
      const { NOMS, BRUITS } = await import('../js/pistes.js');
      const S = Object.fromEntries([...NOMS, ...BRUITS].map((n) => [n, readFileSync(join(root, BRUITS.includes(n) ? 'bruits' : 'musiques', `${n}.m4a`)).toString('base64')]));
      return {
        loader: 'js',
        contents: `export const NOMS = ${JSON.stringify(NOMS)};
export const BRUITS = ${JSON.stringify(BRUITS)};
const S = ${JSON.stringify(S)};
export async function octets(nom) {
  const b = atob(S[nom]);
  const o = new Uint8Array(b.length);
  for (let i = 0; i < b.length; i++) o[i] = b.charCodeAt(i);
  return o.buffer;
}`,
      };
    });
  },
};

// Les images de l'accueil, pareil
const images = {
  name: 'images',
  setup(b) {
    b.onLoad({ filter: /js\/images\.js$/ }, async () => {
      const { IMAGES } = await import('../js/images.js');
      const S = Object.fromEntries(IMAGES.map((n) => [n, `data:image/webp;base64,${readFileSync(join(root, 'accueil', `${n}.webp`)).toString('base64')}`]));
      return { loader: 'js', contents: `const S = ${JSON.stringify(S)};\nexport const IMAGES = Object.keys(S);\nexport const url = (nom) => S[nom];` };
    });
  },
};

const res = await esbuild.build({
  plugins: [sons, images],
  entryPoints: [join(root, 'js/main.js')],
  bundle: true,
  format: 'iife',
  minify: true,
  write: false,
  target: ['es2020'],
  legalComments: 'inline',
});
const js = res.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const html = readFileSync(join(root, 'index.html'), 'utf8');
const tag = '<script type="module" src="js/main.js"></script>';
if (!html.includes(tag)) throw new Error('Balise <script> de js/main.js introuvable dans index.html');
const out = html.replace(tag, () => `<script>\n${js}</script>`);
mkdirSync(join(root, 'dist'), { recursive: true });
const file = join(root, 'dist/pattes-et-baffes.html');
writeFileSync(file, out);
console.log(`${file} : ${(out.length / 1024).toFixed(0)} Ko`);
