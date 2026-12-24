// Où sont les images de l'accueil. Dans le jeu construit, outils/build.mjs les colle dans la page.
export const IMAGES = ['fond', 'elephant', 'lapin', 'renard', 'lion', 'ours', 'cochon', 'chat', 'grenouille', 'logo', 'logo-haut', 'baston', 'aventure', 'eclat'];
export const url = (nom) => new URL(`../accueil/${nom}.webp`, import.meta.url).href;
