/** Partie « product » du dictionnaire de l'application (référence française) : fiche produit, cartes, emballages, offres pros, saison. */
export const product = {
  // Favoris et raccourcis
  favAdded: 'Ajouté à vos favoris',
  favRemoved: 'Retiré de vos favoris',
  addFavoriteOf: (name: string) => `Ajouter ${name} aux favoris`,
  removeFavoriteOf: (name: string) => `Retirer ${name} des favoris`,
  seeCart: 'Voir le panier',
  seeRequest: 'Voir la demande',
  openCart: 'Ouvrir le panier',
  openRequest: 'Ouvrir ma demande en cours',

  // Modes de transport (valeurs « avion » et « bateau » du catalogue)
  mode: { avion: 'avion', bateau: 'bateau' },
  modeTitle: { avion: 'Avion', bateau: 'Bateau' },
  modeBy: { avion: 'par avion', bateau: 'par bateau' },

  // Navigation entre produits
  prevOf: (name: string) => `Produit précédent : ${name}`,
  nextOf: (name: string) => `Produit suivant : ${name}`,
  pager: (i: number, n: number) => `Produit ${i} sur ${n}. Glissez pour découvrir les autres produits.`,
  proPager: (i: number, n: number) => `Produit ${i} sur ${n} · glissez pour découvrir`,
  otherProducts: 'Autres produits',
  sameAisle: 'Dans le même rayon',

  // Blocs de la fiche
  bio: 'Bio',
  rating: (value: string, n: number) => `Note ${value} sur 5, ${n} avis`,
  reviews: (n: number) => `${n} avis`,
  contains: (weight: string) => `contient ${weight}`,
  inBox: 'Dans la box',
  offerOf: (name: string) => `Offre ${name}`,
  ownPrice: 'Prix en promotion',
  rightNow: 'En ce moment',
  contentsLine: (per: string, noun: string, total: string) => `Contenu : ${per} par ${noun} · contenu total ${total}`,
  season: 'Saison',
  seasonStatus: {
    allYear: 'Disponible toute l’année',
    inSeason: 'En pleine saison',
    backIn: (month: string) => `Retour en ${month}`,
  },
  outOfSeason: (month: string) =>
    `Hors de sa pleine saison en ${month} : le goût et le prix sont meilleurs quand les mois ci-dessus sont colorés.`,
  seasonMonths: (months: string) => `Mois de saison : ${months}`,
  allYearLower: 'toute l’année',

  // Achat (quai du bas de la fiche)
  maxReached: 'Quantité maximale atteinte pour ce produit',
  formatNoPrice: 'Le prix de ce format n’est pas encore fixé : notre équipe vous le confirmera.',
  productNoPrice: 'Le prix de ce produit n’est pas encore fixé : il sera bientôt disponible.',
  quantity: 'Quantité',
  quantityBy: (mode: string) => `Quantité · ${mode}`,
  containersBy: (mode: string) => `Conteneurs · ${mode}`,
  quantityOf: (noun: string) => `Quantité · ${noun}`,
  total: 'Total',
  add: 'Ajouter',
  added: 'Ajouté',
  /** `mode` : « avion », « bateau » ou vide ; `total` vide : prix à confirmer. */
  addA11y: (qty: string, mode: string, pro: boolean, total: string) =>
    `Ajouter ${qty}${mode === 'avion' ? ' par avion' : mode === 'bateau' ? ' par bateau' : ''} ${pro ? 'à la demande' : 'au panier'}, ${total || 'prix à confirmer'}`,

  // Carte de l'étal
  card: {
    hint: 'Ouvre la fiche produit',
    byModes: (air: boolean, sea: boolean) => (air && sea ? 'par avion ou bateau' : air ? 'par avion' : 'par bateau'),
    chooseModes: (name: string) => `Choisir avion ou bateau pour ${name}`,
    /** `mode` : « avion », « bateau » ou vide. */
    addA11y: (qty: string, name: string, mode: string, pro: boolean) =>
      `Ajouter ${qty} de ${name}${mode === 'avion' ? ' par avion' : mode === 'bateau' ? ' par bateau' : ''} ${pro ? 'à la demande' : 'au panier'}`,
  },

  // Choix de l'emballage
  formats: {
    title: 'Choisissez votre format',
    available: (name: string) => `Formats disponibles pour ${name}`,
    initial: 'Produit initial',
    priceToComplete: 'prix à compléter',
    pricePer: (price: string, noun: string) => `${price} par ${noun}`,
    perKg: ' / kg',
    demoNote: 'Formats et prix de démonstration : à remplacer par les données du catalogue réel.',
  },

  // Offre professionnelle (avion, bateau)
  offer: {
    title: 'Offre professionnelle',
    standard: 'Standard',
    /** `mode` : « avion », « bateau » ou vide (transport par défaut). */
    transport: (mode: string, onRequest: boolean) =>
      `${mode === 'avion' ? 'Transport par avion' : mode === 'bateau' ? 'Transport par bateau' : 'Transport par défaut'}${onRequest ? ', prix sur demande' : ''}`,
    minStep: (min: string, step: string) => `Minimum ${min}, puis par paliers de ${step}.`,
    min: (min: string) => `Minimum ${min}.`,
    perContainer: (kg: string) => `${kg} par conteneur`,
    perContainerRef: (kg: string, ref: string) => `${kg} par conteneur (référence ${ref})`,
    noContainerWeight: 'poids par conteneur non défini',
    minWeight: (min: string, weight: string) => `Minimum ${min} · ${weight}.`,
    missingWeight: 'Le poids du conteneur n’est pas défini pour cette offre : le total ne peut pas être calculé. Notre équipe vous le confirmera.',
    missingPrice: 'Prix non communiqué pour cette offre. Vous pouvez envoyer votre demande : notre équipe vous indiquera le prix.',
    containerPrice: (price: string, kg: string) => `Soit ${price} le conteneur de ${kg}.`,
    containerCount: 'Nombre de conteneurs',
    choose: (qty: string) => `Choisir ${qty}`,
    otherNumber: 'Autre nombre',
    otherQuantity: 'Autre quantité',
    typeContainers: 'Saisir un autre nombre de conteneurs',
    typeKg: 'Saisir une autre quantité en kilos',
    containersUnit: 'conteneurs',
    confirmTyped: 'Valider la quantité saisie',
    ok: 'OK',
    yourChoice: 'Votre choix',
    totalOf: (incoterm: string) => `Total ${incoterm}`,
    inRequest: (qty: string) => `Déjà dans votre demande : ${qty}.`,
    noPayment: 'Aucun paiement ici. Après votre demande, nous vous écrivons sur WhatsApp.',
  },

  // Quantités saisies à la main (lib/catalog/rules.ts)
  containers: (n: string, count: number) => `${n} conteneur${count > 1 ? 's' : ''}`,
  check: {
    zeroKg: (current: string) => `Saisissez un nombre de kilos supérieur à zéro. La quantité reste à ${current}.`,
    zeroContainers: (current: string) => `Saisissez un nombre de conteneurs supérieur à zéro. La quantité reste à ${current}.`,
    /** `mode` : « avion », « bateau » ou vide. */
    belowMin: (mode: string, min: string) =>
      `Le minimum${mode === 'avion' ? ' par avion' : mode === 'bateau' ? ' par bateau' : ''} est de ${min} : quantité portée à ${min}.`,
    aboveMax: (max: string) =>
      `L’application accepte jusqu’à ${max} par ligne : quantité ramenée à ${max}. Pour davantage, indiquez-le dans les précisions de votre demande.`,
    notStep: (typed: string, step: string, qty: string) => `${typed} n’est pas un palier de ${step} : quantité arrondie à ${qty}.`,
    wholeContainer: (qty: string) => `Un conteneur ne se divise pas : quantité arrondie à ${qty}.`,
  },
};
