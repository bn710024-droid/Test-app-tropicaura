/** Partie « misc » du dictionnaire de l'application (référence française) : unités, dates, petits éléments partagés. */
export const misc = {
  inMonth: (month: string) => `en ${month}`,
  fromMonth: (month: string) => `dès ${month}`,
  /** Date et heure courtes : « 18 novembre · 14h05 ». */
  dateTime: (day: number, month: string, hh: string, mm: string) => `${day} ${month} · ${hh}h${mm}`,
  /** Date complète : « 1er novembre 2026 ». */
  day: (day: number, month: string, year: number) => `${day === 1 ? '1er' : day} ${month} ${year}`,
  perKg: 'le kg',
  priceToConfirm: 'Prix à confirmer',
  containers: (n: number) => `${n} conteneur${n > 1 ? 's' : ''}`,
  rulesStandard: (min: string) => `Minimum ${min} par produit`,
  rulesModes: (air: string, sea: string) => `Avion dès ${air} · bateau dès ${sea}`,
  inRequest: 'Demande',
  inCart: 'Au panier',
  lines: (n: number) => `${n} lignes`,
  /** Messages renvoyés par la gestion des comptes. */
  store: {
    noAccount: 'Aucun compte ne correspond sur cet appareil. Vérifiez la saisie, ou créez votre compte.',
    noSession: 'Aucun compte ouvert.',
    clash: 'Cet e-mail ou ce numéro est déjà utilisé par un autre compte.',
    countryChanged: 'Votre pays a changé : votre panier a été vidé, les prix sont maintenant ceux de votre nouvelle zone.',
  },
};
