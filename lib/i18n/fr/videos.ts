/** Partie « videos » du dictionnaire de l'application (référence française) : fil des vidéos, photos de l'équipe, commentaires, recherche. */
export const videos = {
  videos: 'Vidéos',
  photos: 'Photos',
  feedLabel: 'Fil des vidéos',
  all: 'Tout',
  topics: { recolte: 'Récoltes', recette: 'Recettes', coulisses: 'Coulisses' },
  removeFilter: (label: string) => `Filtre ${label}, retirer`,
  searchAndFilter: 'Rechercher et filtrer les vidéos',
  comments: 'Commentaires',
  inThisVideo: 'Dans cette vidéo',
  backToVideo: 'Revenir à la vidéo',
  // Fil des vidéos
  noneYet: 'Aucune vidéo pour l’instant',
  noneIn: (topic: string) => `Pas encore de vidéo dans ${topic}`,
  noneBody: 'Les vidéos publiées par notre équipe apparaîtront ici.',
  seeAll: 'Voir toutes les vidéos',
  teamVideos: 'Vidéos de notre équipe',
  allSeen: 'Vous avez tout vu',
  moreSoon: 'De nouvelles vidéos arrivent bientôt.',
  endOf: (topic: string) => `C’est tout pour ${topic}. D’autres vidéos vous attendent.`,
  restart: 'Revoir depuis le début',
  // Lecteur
  play: (title: string) => `Lire la vidéo : ${title}`,
  pause: (title: string) => `Mettre en pause la vidéo : ${title}`,
  cannotPlay: 'Lecture impossible',
  loadFailed: 'La vidéo ne s’est pas chargée. Vérifiez votre connexion, puis réessayez.',
  retry: 'Réessayer',
  unlike: 'Retirer mon J’aime',
  likeVideo: 'J’aime cette vidéo',
  commentsCount: (n: number) => `Commentaires, ${n}`,
  commentFirst: 'Commentaires, écrire le premier',
  share: 'Partager cette vidéo (WhatsApp, autres applications)',
  unmute: 'Activer le son',
  mute: 'Couper le son',
  more: 'plus',
  // Produits d'une vidéo
  seeProducts: (n: number) => `Voir les ${n} produits de la vidéo`,
  seeProduct: (name: string) => `Voir ${name}`,
  andMore: (n: number) => (n > 1 ? `et ${n} autres produits` : `et ${n} autre produit`),
  see: 'Voir',
  // Photos de l'équipe
  swipePhotos: (n: number) => `${n} photos. Glissez de côté pour les voir.`,
  photoOf: (i: number, n: number) => `Photo ${i} sur ${n}`,
  likePost: 'J’aime cette publication',
  like: 'J’aime',
  commentPost: 'Commenter cette publication',
  comment: 'Commenter',
  teamPhotos: 'Photos de notre équipe',
  // Commentaires
  firstTitle: 'Soyez le premier à réagir',
  firstText: 'Une question, une idée de recette ? L’équipe lit tout.',
  you: 'Vous',
  sentToTeam: ' · envoyé à l’équipe',
  deleteComment: (text: string) => `Supprimer mon commentaire : ${text}`,
  addComment: 'Ajouter un commentaire…',
  yourComment: 'Votre commentaire',
  sendComment: 'Envoyer le commentaire',
  moderation: (first: string) =>
    first
      ? `Notre équipe lit chaque commentaire avant de l’afficher, signé de votre prénom (${first}).`
      : 'Notre équipe lit chaque commentaire avant de l’afficher, signé de votre prénom.',
  // Recherche
  searchPlaceholder: 'Mangue, recette, séchage…',
  searchLabel: 'Rechercher une vidéo',
  clearSearch: 'Effacer la recherche',
  closeSearch: 'Fermer la recherche',
  category: 'Catégorie',
  noneHere: 'Aucune vidéo ici pour l’instant',
  tryOther: 'Essayez un autre mot.',
  nextSoon: 'Les prochaines arrivent bientôt.',
  // Valeurs de secours (publication sans titre, commentaire sans prénom)
  untitled: 'Vidéo',
  client: 'Client',
  /** Vidéos d'exemple embarquées, en attendant les publications de l'équipe. */
  demo: {
    'mangue-campagne': {
      title: 'Mangue du Sénégal : la campagne arrive',
      description: 'Kent et Keitt, récoltées de mai à octobre. Rendez-vous dès mai.',
    },
    commander: {
      title: 'Commander en trois temps',
      description: 'Choisir ses produits, décider du transport, suivre sa commande.',
    },
    'pro-exw-fob': {
      title: 'EXW ou FOB : à vous de choisir',
      description: 'Les deux prix de l’espace professionnel, dès 500 kg par produit.',
    },
    'melon-campagne': {
      title: 'Melon du Sénégal : pleine récolte dès février',
      description: 'La campagne du melon s’étend de février à mai.',
    },
  },
};
