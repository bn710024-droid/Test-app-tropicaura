import type { Dict } from '../fr';

const by = (mode: string) => (mode === 'avion' ? ' per vliegtuig' : mode === 'bateau' ? ' per schip' : '');

export const product: Dict['product'] = {
  favAdded: 'Toegevoegd aan uw favorieten',
  favRemoved: 'Verwijderd uit uw favorieten',
  addFavoriteOf: (name: string) => `${name} toevoegen aan favorieten`,
  removeFavoriteOf: (name: string) => `${name} verwijderen uit favorieten`,
  seeCart: 'Winkelmand bekijken',
  seeRequest: 'Aanvraag bekijken',
  openCart: 'Winkelmand openen',
  openRequest: 'Mijn lopende aanvraag openen',

  mode: { avion: 'vliegtuig', bateau: 'schip' },
  modeTitle: { avion: 'Vliegtuig', bateau: 'Schip' },
  modeBy: { avion: 'per vliegtuig', bateau: 'per schip' },

  prevOf: (name: string) => `Vorig product: ${name}`,
  nextOf: (name: string) => `Volgend product: ${name}`,
  pager: (i: number, n: number) => `Product ${i} van ${n}. Veeg om de andere producten te ontdekken.`,
  proPager: (i: number, n: number) => `Product ${i} van ${n} · veeg om te ontdekken`,
  otherProducts: 'Andere producten',
  sameAisle: 'In dezelfde afdeling',

  bio: 'Biologisch',
  rating: (value: string, n: number) => `Beoordeling ${value} van 5, ${n} ${n === 1 ? 'review' : 'reviews'}`,
  reviews: (n: number) => (n === 1 ? '1 review' : `${n} reviews`),
  contains: (weight: string) => `bevat ${weight}`,
  inBox: 'In de box',
  offerOf: (name: string) => `Aanbieding ${name}`,
  ownPrice: 'Aanbiedingsprijs',
  rightNow: 'Op dit moment',
  contentsLine: (per: string, noun: string, total: string) => `Inhoud: ${per} per ${noun} · totale inhoud ${total}`,
  season: 'Seizoen',
  seasonStatus: {
    allYear: 'Het hele jaar verkrijgbaar',
    inSeason: 'Volop in het seizoen',
    backIn: (month: string) => `Terug in ${month}`,
  },
  outOfSeason: (month: string) =>
    `Buiten het hoogseizoen in ${month}: smaak en prijs zijn het best in de gekleurde maanden hierboven.`,
  seasonMonths: (months: string) => `Seizoensmaanden: ${months}`,
  allYearLower: 'het hele jaar',

  maxReached: 'Maximale hoeveelheid voor dit product bereikt',
  formatNoPrice: 'De prijs van deze verpakking staat nog niet vast: ons team bevestigt hem aan u.',
  productNoPrice: 'De prijs van dit product staat nog niet vast: hij is binnenkort beschikbaar.',
  quantity: 'Hoeveelheid',
  quantityBy: (mode: string) => `Hoeveelheid · ${mode}`,
  containersBy: (mode: string) => `Containers · ${mode}`,
  quantityOf: (noun: string) => `Hoeveelheid · ${noun}`,
  total: 'Totaal',
  add: 'Toevoegen',
  added: 'Toegevoegd',
  addA11y: (qty: string, mode: string, pro: boolean, total: string) =>
    `${qty}${by(mode)} toevoegen aan ${pro ? 'de aanvraag' : 'de winkelmand'}, ${total || 'prijs nog te bevestigen'}`,

  card: {
    hint: 'Opent de productpagina',
    byModes: (air: boolean, sea: boolean) => (air && sea ? 'per vliegtuig of schip' : air ? 'per vliegtuig' : 'per schip'),
    chooseModes: (name: string) => `Kies vliegtuig of schip voor ${name}`,
    addA11y: (qty: string, name: string, mode: string, pro: boolean) =>
      `${qty} ${name}${by(mode)} toevoegen aan ${pro ? 'de aanvraag' : 'de winkelmand'}`,
  },

  formats: {
    title: 'Kies uw verpakking',
    available: (name: string) => `Beschikbare verpakkingen voor ${name}`,
    initial: 'Oorspronkelijk product',
    priceToComplete: 'prijs nog aan te vullen',
    pricePer: (price: string, noun: string) => `${price} per ${noun}`,
    perKg: ' / kg',
    demoNote: 'Demonstratieverpakkingen en -prijzen: te vervangen door de gegevens van de echte catalogus.',
  },

  offer: {
    title: 'Zakelijk aanbod',
    standard: 'Standaard',
    transport: (mode: string, onRequest: boolean) =>
      `${mode === 'avion' ? 'Luchtvracht' : mode === 'bateau' ? 'Zeevracht' : 'Standaardtransport'}${onRequest ? ', prijs op aanvraag' : ''}`,
    minStep: (min: string, step: string) => `Minimaal ${min}, daarna in stappen van ${step}.`,
    min: (min: string) => `Minimaal ${min}.`,
    perContainer: (kg: string) => `${kg} per container`,
    perContainerRef: (kg: string, ref: string) => `${kg} per container (referentie ${ref})`,
    noContainerWeight: 'gewicht per container niet ingesteld',
    minWeight: (min: string, weight: string) => `Minimaal ${min} · ${weight}.`,
    missingWeight: 'Het containergewicht is voor dit aanbod niet ingesteld, dus het totaal kan niet worden berekend. Ons team bevestigt het aan u.',
    missingPrice: 'Voor dit aanbod is geen prijs opgegeven. U kunt uw aanvraag wel versturen: ons team laat u de prijs weten.',
    containerPrice: (price: string, kg: string) => `Dat is ${price} per container van ${kg}.`,
    containerCount: 'Aantal containers',
    choose: (qty: string) => `${qty} kiezen`,
    otherNumber: 'Ander aantal',
    otherQuantity: 'Andere hoeveelheid',
    typeContainers: 'Voer een ander aantal containers in',
    typeKg: 'Voer een andere hoeveelheid in kilo in',
    containersUnit: 'containers',
    confirmTyped: 'Ingevoerde hoeveelheid bevestigen',
    ok: 'OK',
    yourChoice: 'Uw keuze',
    totalOf: (incoterm: string) => `Totaal ${incoterm}`,
    inRequest: (qty: string) => `Al in uw aanvraag: ${qty}.`,
    noPayment: 'Hier betaalt u niets. Na uw aanvraag nemen we via WhatsApp contact met u op.',
  },

  containers: (n: string, count: number) => `${n} ${count === 1 ? 'container' : 'containers'}`,
  check: {
    zeroKg: (current: string) => `Voer een aantal kilo groter dan nul in. De hoeveelheid blijft ${current}.`,
    zeroContainers: (current: string) => `Voer een aantal containers groter dan nul in. De hoeveelheid blijft ${current}.`,
    belowMin: (mode: string, min: string) => `Het minimum${by(mode)} is ${min}: hoeveelheid verhoogd naar ${min}.`,
    aboveMax: (max: string) =>
      `De app accepteert maximaal ${max} per regel: hoeveelheid verlaagd naar ${max}. Wilt u meer, vermeld dit dan in de toelichting bij uw aanvraag.`,
    notStep: (typed: string, step: string, qty: string) => `${typed} is geen stap van ${step}: hoeveelheid afgerond op ${qty}.`,
    wholeContainer: (qty: string) => `Een container kan niet worden gesplitst: hoeveelheid afgerond op ${qty}.`,
  },
};
