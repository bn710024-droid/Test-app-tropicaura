/**
 * Fichiers du kit « suivi de commande », embarqués dans l'application (`assets/suivi/`).
 * Les PNG d'origine sont gardés à côté ; l'application charge leurs versions WebP, plus légères.
 */

export const A = {
  crateBack: require('../../assets/suivi/cagette/cagette-fond.webp'),
  crateFront: require('../../assets/suivi/cagette/cagette-avant.webp'),
  doorBack: require('../../assets/suivi/porte/porte-fond.webp'),
  doorFront: require('../../assets/suivi/porte/porte-avant.webp'),
  foliage: require('../../assets/suivi/porte/ombre-feuillage.webp'),
  stamp: require('../../assets/suivi/produits-demo/tampon.webp'),
  /** Petits trous d'encre (aucun texte) : texture de la marque « ✓ VALIDÉ » / « ✓ LIVRÉ ». */
  grain: require('../../assets/suivi/encre-grain.png'),
  leaves: [
    require('../../assets/suivi/produits-demo/feuille-0.webp'),
    require('../../assets/suivi/produits-demo/feuille-1.webp'),
    require('../../assets/suivi/produits-demo/feuille-2.webp'),
    require('../../assets/suivi/produits-demo/feuille-3.webp'),
    require('../../assets/suivi/produits-demo/feuille-4.webp'),
    require('../../assets/suivi/produits-demo/feuille-5.webp'),
  ],
  mangoes: [
    require('../../assets/suivi/produits-demo/mangue-0.webp'),
    require('../../assets/suivi/produits-demo/mangue-1.webp'),
    require('../../assets/suivi/produits-demo/mangue-2.webp'),
    require('../../assets/suivi/produits-demo/mangue-3.webp'),
    require('../../assets/suivi/produits-demo/mangue-4.webp'),
    require('../../assets/suivi/produits-demo/mangue-5.webp'),
  ],
};

/** Vidéo (H.264) et image de secours de chaque scène. */
export const SCENES: Record<string, { video: number; poster: number }> = {
  S1_valide: { video: require('../../assets/suivi/videos/S1_valide.mp4'), poster: require('../../assets/suivi/videos/S1_valide.webp') },
  S2_preparation: { video: require('../../assets/suivi/videos/S2_preparation.mp4'), poster: require('../../assets/suivi/videos/S2_preparation.webp') },
  S3A_droite: { video: require('../../assets/suivi/videos/S3A_droite.mp4'), poster: require('../../assets/suivi/videos/S3A_droite.webp') },
  S3B_avion: { video: require('../../assets/suivi/videos/S3B_avion.mp4'), poster: require('../../assets/suivi/videos/S3B_avion.webp') },
  S3C_bateau: { video: require('../../assets/suivi/videos/S3C_bateau.mp4'), poster: require('../../assets/suivi/videos/S3C_bateau.webp') },
  S4_livree: { video: require('../../assets/suivi/videos/S4_livree.mp4'), poster: require('../../assets/suivi/videos/S4_livree.webp') },
};

/** Fond de scène : vert profond au centre, presque noir aux bords, lumière chaude en haut à gauche. */
export const SCENE_COLORS = { center: '#16301F', edge: '#060D08', warm: 'rgba(255,200,130,0.25)' };
