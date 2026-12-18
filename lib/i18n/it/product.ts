import type { Dict } from '../fr';

const by = (mode: string) => (mode === 'avion' ? ' in aereo' : mode === 'bateau' ? ' via nave' : '');

export const product: Dict['product'] = {
  favAdded: 'Aggiunto ai preferiti',
  favRemoved: 'Rimosso dai preferiti',
  addFavoriteOf: (name: string) => `Aggiungi ${name} ai preferiti`,
  removeFavoriteOf: (name: string) => `Rimuovi ${name} dai preferiti`,
  seeCart: 'Vedi il carrello',
  seeRequest: 'Vedi la richiesta',
  openCart: 'Apri il carrello',
  openRequest: 'Apri la mia richiesta in corso',

  mode: { avion: 'aereo', bateau: 'nave' },
  modeTitle: { avion: 'Aereo', bateau: 'Nave' },
  modeBy: { avion: 'in aereo', bateau: 'via nave' },

  prevOf: (name: string) => `Prodotto precedente: ${name}`,
  nextOf: (name: string) => `Prodotto successivo: ${name}`,
  pager: (i: number, n: number) => `Prodotto ${i} di ${n}. Scorra per scoprire gli altri prodotti.`,
  proPager: (i: number, n: number) => `Prodotto ${i} di ${n} · scorra per scoprire`,
  otherProducts: 'Altri prodotti',
  sameAisle: 'Nello stesso reparto',

  bio: 'Bio',
  rating: (value: string, n: number) => `Valutazione ${value} su 5, ${n} ${n === 1 ? 'recensione' : 'recensioni'}`,
  reviews: (n: number) => (n === 1 ? '1 recensione' : `${n} recensioni`),
  contains: (weight: string) => `contiene ${weight}`,
  inBox: 'Nella box',
  offerOf: (name: string) => `Offerta ${name}`,
  ownPrice: 'Prezzo in promozione',
  rightNow: 'In questo momento',
  contentsLine: (per: string, noun: string, total: string) => `Contenuto: ${per} per ${noun} · contenuto totale ${total}`,
  season: 'Stagione',
  seasonStatus: {
    allYear: 'Disponibile tutto l’anno',
    inSeason: 'In piena stagione',
    backIn: (month: string) => `Torna a ${month}`,
  },
  outOfSeason: (month: string) =>
    `Fuori dalla piena stagione a ${month}: gusto e prezzo sono migliori nei mesi colorati qui sopra.`,
  seasonMonths: (months: string) => `Mesi di stagione: ${months}`,
  allYearLower: 'tutto l’anno',

  maxReached: 'Quantità massima raggiunta per questo prodotto',
  formatNoPrice: 'Il prezzo di questa confezione non è ancora stabilito: il nostro team glielo confermerà.',
  productNoPrice: 'Il prezzo di questo prodotto non è ancora stabilito: sarà disponibile a breve.',
  quantity: 'Quantità',
  quantityBy: (mode: string) => `Quantità · ${mode}`,
  containersBy: (mode: string) => `Container · ${mode}`,
  quantityOf: (noun: string) => `Quantità · ${noun}`,
  total: 'Totale',
  add: 'Aggiungi',
  added: 'Aggiunto',
  addA11y: (qty: string, mode: string, pro: boolean, total: string) =>
    `Aggiungi ${qty}${by(mode)} ${pro ? 'alla richiesta' : 'al carrello'}, ${total || 'prezzo da confermare'}`,

  card: {
    hint: 'Apre la scheda del prodotto',
    byModes: (air: boolean, sea: boolean) => (air && sea ? 'in aereo o via nave' : air ? 'in aereo' : 'via nave'),
    chooseModes: (name: string) => `Scegli aereo o nave per ${name}`,
    addA11y: (qty: string, name: string, mode: string, pro: boolean) =>
      `Aggiungi ${qty} di ${name}${by(mode)} ${pro ? 'alla richiesta' : 'al carrello'}`,
  },

  formats: {
    title: 'Scelga la confezione',
    available: (name: string) => `Confezioni disponibili per ${name}`,
    initial: 'Prodotto originale',
    priceToComplete: 'prezzo da completare',
    pricePer: (price: string, noun: string) => `${price} per ${noun}`,
    perKg: ' / kg',
    demoNote: 'Confezioni e prezzi dimostrativi: da sostituire con i dati del catalogo reale.',
  },

  offer: {
    title: 'Offerta professionale',
    standard: 'Standard',
    transport: (mode: string, onRequest: boolean) =>
      `${mode === 'avion' ? 'Trasporto aereo' : mode === 'bateau' ? 'Trasporto via nave' : 'Trasporto standard'}${onRequest ? ', prezzo su richiesta' : ''}`,
    minStep: (min: string, step: string) => `Minimo ${min}, poi a scaglioni di ${step}.`,
    min: (min: string) => `Minimo ${min}.`,
    perContainer: (kg: string) => `${kg} per container`,
    perContainerRef: (kg: string, ref: string) => `${kg} per container (riferimento ${ref})`,
    noContainerWeight: 'peso per container non definito',
    minWeight: (min: string, weight: string) => `Minimo ${min} · ${weight}.`,
    missingWeight: 'Il peso del container non è definito per questa offerta: non è possibile calcolare il totale. Il nostro team glielo confermerà.',
    missingPrice: 'Prezzo non comunicato per questa offerta. Può inviare la sua richiesta: il nostro team le indicherà il prezzo.',
    containerPrice: (price: string, kg: string) => `Ossia ${price} per container da ${kg}.`,
    containerCount: 'Numero di container',
    choose: (qty: string) => `Scegli ${qty}`,
    otherNumber: 'Altro numero',
    otherQuantity: 'Altra quantità',
    typeContainers: 'Inserisca un altro numero di container',
    typeKg: 'Inserisca un’altra quantità in chili',
    containersUnit: 'container',
    confirmTyped: 'Conferma la quantità inserita',
    ok: 'OK',
    yourChoice: 'La sua scelta',
    totalOf: (incoterm: string) => `Totale ${incoterm}`,
    inRequest: (qty: string) => `Già nella sua richiesta: ${qty}.`,
    noPayment: 'Nessun pagamento qui. Dopo la sua richiesta, le scriviamo su WhatsApp.',
  },

  containers: (n: string, _count: number) => `${n} container`,
  check: {
    zeroKg: (current: string) => `Inserisca un numero di chili superiore a zero. La quantità resta ${current}.`,
    zeroContainers: (current: string) => `Inserisca un numero di container superiore a zero. La quantità resta ${current}.`,
    belowMin: (mode: string, min: string) => `Il minimo${by(mode)} è di ${min}: quantità portata a ${min}.`,
    aboveMax: (max: string) =>
      `L’app accetta fino a ${max} per riga: quantità ridotta a ${max}. Per quantità maggiori, lo indichi nei dettagli della sua richiesta.`,
    notStep: (typed: string, step: string, qty: string) => `${typed} non è uno scaglione di ${step}: quantità arrotondata a ${qty}.`,
    wholeContainer: (qty: string) => `Un container non si può dividere: quantità arrotondata a ${qty}.`,
  },
};
