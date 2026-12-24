// L'aventure gardée aussi dans le compte claude.ai de qui joue (capacités « db » et « user ») : le stockage du navigateur
// peut être vidé, et ne suit pas d'un appareil à l'autre. Hors de claude.ai, rien ne se passe : le navigateur suffit.
const VIDE = 1500; // on attend un peu : plusieurs changements, un seul envoi
let doc = null;
let lire = null; // rend l'état du jeu
let fond = null; // y fait entrer une copie venue du compte
let minuterie = 0;
let envoi = Promise.resolve();
let dernier = '';

const dit = () => JSON.stringify(lire());

// Réunit toujours avec ce qui est rangé avant d'écrire : un autre appareil a pu jouer entre-temps
async function synchro() {
  const s = await doc.get();
  if (s.metadata?.fromCache) throw new Error('copie locale');
  if (s.exists) {
    const recu = s.data().json;
    if (typeof recu === 'string') {
      dernier = recu;
      fond(JSON.parse(recu));
    }
  }
  const j = dit();
  if (j === dernier) return;
  await doc.set({ json: j });
  dernier = j;
}

export async function branche(lecture, fusion) {
  lire = lecture;
  fond = fusion;
  try {
    if (!window.claude?.use) return;
    const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
    const id = db && user && (await user.id());
    if (!id) return;
    doc = db.doc(`data/users/${id}/aventure`);
    range(0);
  } catch (e) {
    console.warn('Sauvegarde du compte indisponible', e);
  }
}

export function range(ms = VIDE, essais = 3) {
  if (!doc) return;
  clearTimeout(minuterie);
  minuterie = setTimeout(() => {
    envoi = envoi.then(synchro).catch((e) => {
      if (essais > 0) range(6000, essais - 1);
      else console.warn('Sauvegarde du compte impossible', e);
    });
  }, ms);
}
