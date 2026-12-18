import type { Photo } from './data';

/** Médaillon de chaque rayon (même famille que ceux du suivi de commande). */
export const SHELF_MEDALS: Record<string, Photo> = {
  tout: require('../assets/rayons/rayon-tout.webp'),
  promos: require('../assets/rayons/rayon-promos.webp'),
  saison: require('../assets/rayons/rayon-saison.webp'),
  fruits: require('../assets/rayons/rayon-fruits.webp'),
  legumes: require('../assets/rayons/rayon-legumes.webp'),
  agrumes: require('../assets/rayons/rayon-agrumes.webp'),
  rouges: require('../assets/rayons/rayon-rouges.webp'),
  exotiques: require('../assets/rayons/rayon-exotiques.webp'),
  seches: require('../assets/rayons/rayon-seches.webp'),
  transformes: require('../assets/rayons/rayon-transformes.webp'),
  aromates: require('../assets/rayons/rayon-aromates.webp'),
};
