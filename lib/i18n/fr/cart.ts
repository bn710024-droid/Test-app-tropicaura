/** Partie « cart » du dictionnaire de l'application (référence française) : panier, quantités, ajouts. */
export const cart = {
  titleTop: 'Mon',
  titleAccent: 'panier',
  ready: (n: number) => (n > 1 ? `${n} produits prêts à partir` : `${n} produit prêt à partir`),
  removed: (name: string) => `${name} retiré du panier`,
  undo: 'Annuler',
  seeProduct: (name: string) => `Voir la fiche ${name}`,
  lineLabel: (name: string, pack: string, total: string) => `${name}${pack ? `, emballage ${pack}` : ''}, ${total}. Voir la fiche`,
  subtotal: 'Sous-total',
  subtotalIn: (currency: string) => `Sous-total · ${currency}`,
  transportNext: 'Avec ou sans transport : vous choisissez à l’étape suivante.',
  teamSees: 'Votre panier est visible par notre équipe, pour vous aider à finaliser votre commande.',
  order: 'Commander',
  severalCurrencies: 'Plusieurs devises',
  emptyTitle: 'Votre panier est vide',
  emptyBody: 'Mangue séchée, poudre de baobab, fleurs d’hibiscus : commencez par ce qui vous fait envie.',
  emptyCta: 'Parcourir l’étal',
  stepper: { remove: 'Retirer du panier', decrease: 'Diminuer la quantité', increase: 'Augmenter la quantité' },
  added: (what: string, feminine: boolean, plural: boolean, pro: boolean) =>
    `${what} ajouté${feminine ? 'e' : ''}${plural ? 's' : ''} ${pro ? 'à votre demande' : 'au panier'}`,
};
