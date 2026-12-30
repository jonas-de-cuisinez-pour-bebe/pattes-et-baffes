// L'aventure et les persos gardés aussi dans le compte claude.ai de qui joue (capacités « db » et « user ») : le stockage du
// navigateur ou de l'application peut être vidé, et ne suit pas d'un appareil à l'autre. Hors de claude.ai, rien ne se passe.
const VIDE = 1500; // on attend un peu : plusieurs changements, un seul envoi
let docs = []; // { nom, lire, fond, ref, dernier } : lire rend l'état du jeu, fond y fait entrer une copie venue du compte
let minuterie = 0;
let envoi = Promise.resolve();

// Réunit toujours avec ce qui est rangé avant d'écrire : un autre appareil a pu jouer entre-temps, ou ce stockage être vide
async function synchro(d) {
  const s = await d.ref.get();
  if (s.metadata?.fromCache) throw new Error('copie locale');
  if (s.exists) {
    const recu = s.data().json;
    if (typeof recu === 'string') {
      d.dernier = recu;
      d.fond(JSON.parse(recu));
    }
  }
  const j = JSON.stringify(d.lire());
  if (j === d.dernier) return;
  await d.ref.set({ json: j });
  d.dernier = j;
}

// sujets : { aventure: { lire, fond }, persos: { lire, fond } }, un document chacun
export async function branche(sujets) {
  try {
    if (!window.claude?.use) return;
    const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
    const id = db && user && (await user.id());
    if (!id) return;
    docs = Object.entries(sujets).map(([nom, s]) => ({ nom, ...s, ref: db.doc(`data/users/${id}/${nom}`), dernier: '' }));
    range(0);
  } catch (e) {
    console.warn('Sauvegarde du compte indisponible', e);
  }
}

export function range(ms = VIDE, essais = 3) {
  if (!docs.length) return;
  clearTimeout(minuterie);
  minuterie = setTimeout(() => {
    envoi = envoi.then(async () => {
      // Un document qui échoue n'empêche pas l'autre
      const R = await Promise.allSettled(docs.map(synchro));
      const e = R.find((r) => r.status === 'rejected');
      if (!e) return;
      if (essais > 0) range(6000, essais - 1);
      else console.warn('Sauvegarde du compte impossible', e.reason);
    });
  }, ms);
}
