// Où sont les morceaux. En jouant depuis les sources : des fichiers. Dans le jeu construit, outils/build.mjs
// remplace ce module par les mêmes morceaux, collés dans la page (jouable hors ligne).
export const NOMS = ['menu', 'fight', 'volcan', 'foret', 'planete', 'prince', 'mars', 'plage', 'jungle', 'noel', 'montagne', 'chute', 'victoire', 'gagne'];
export const BRUITS = ['foule', 'pluie', 'foudre', 'artifice']; // bruits/, pour les cinématiques

export async function octets(nom) {
  const r = await fetch(new URL(`../${BRUITS.includes(nom) ? 'bruits' : 'musiques'}/${nom}.m4a`, import.meta.url));
  if (!r.ok) throw new Error(`${nom} : ${r.status}`);
  return r.arrayBuffer();
}
