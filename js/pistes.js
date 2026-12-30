// Où sont les morceaux. En jouant depuis les sources : des fichiers. Dans le jeu construit, outils/build.mjs
// remplace ce module par les mêmes morceaux, collés dans la page (jouable hors ligne).
export const NOMS = ['menu', 'fight', 'volcan', 'foret', 'planete', 'prince', 'mars', 'plage', 'jungle', 'noel', 'montagne', 'nuit', 'chute', 'victoire', 'gagne'];
// bruits/ : pour les cinématiques, puis la foule pendant le combat (le « oh ! », et le nom de chaque animal scandé)
export const BRUITS = ['foule', 'pluie', 'foudre', 'artifice', 'oh', 'nom-renard', 'nom-ours', 'nom-lapin', 'nom-grenouille', 'nom-chat', 'nom-elephant', 'nom-cochon', 'nom-lion'];

export async function octets(nom) {
  const r = await fetch(new URL(`../${BRUITS.includes(nom) ? 'bruits' : 'musiques'}/${nom}.m4a`, import.meta.url));
  if (!r.ok) throw new Error(`${nom} : ${r.status}`);
  return r.arrayBuffer();
}
