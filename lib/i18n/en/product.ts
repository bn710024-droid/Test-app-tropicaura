import type { Dict } from '../fr';

const by = (mode: string) => (mode === 'avion' ? ' by air' : mode === 'bateau' ? ' by sea' : '');

export const product: Dict['product'] = {
  favAdded: 'Added to your favourites',
  favRemoved: 'Removed from your favourites',
  addFavoriteOf: (name: string) => `Add ${name} to favourites`,
  removeFavoriteOf: (name: string) => `Remove ${name} from favourites`,
  seeCart: 'View basket',
  seeRequest: 'View request',
  openCart: 'Open basket',
  openRequest: 'Open my current request',

  mode: { avion: 'air', bateau: 'sea' },
  modeTitle: { avion: 'Air', bateau: 'Sea' },
  modeBy: { avion: 'by air', bateau: 'by sea' },

  prevOf: (name: string) => `Previous product: ${name}`,
  nextOf: (name: string) => `Next product: ${name}`,
  pager: (i: number, n: number) => `Product ${i} of ${n}. Swipe to discover the other products.`,
  proPager: (i: number, n: number) => `Product ${i} of ${n} · swipe to discover`,
  otherProducts: 'Other products',
  sameAisle: 'In the same aisle',

  bio: 'Organic',
  rating: (value: string, n: number) => `Rated ${value} out of 5, ${n} ${n === 1 ? 'review' : 'reviews'}`,
  reviews: (n: number) => (n === 1 ? '1 review' : `${n} reviews`),
  contains: (weight: string) => `contains ${weight}`,
  inBox: 'In the box',
  offerOf: (name: string) => `Offer: ${name}`,
  ownPrice: 'Offer price',
  rightNow: 'Right now',
  contentsLine: (per: string, noun: string, total: string) => `Contents: ${per} per ${noun} · total contents ${total}`,
  season: 'Season',
  seasonStatus: {
    allYear: 'Available all year round',
    inSeason: 'At the height of the season',
    backIn: (month: string) => `Back in ${month}`,
  },
  outOfSeason: (month: string) =>
    `Out of its peak season in ${month}: flavour and price are at their best in the months coloured above.`,
  seasonMonths: (months: string) => `Months in season: ${months}`,
  allYearLower: 'all year round',

  maxReached: 'Maximum quantity reached for this product',
  formatNoPrice: 'The price of this pack hasn’t been set yet: our team will confirm it with you.',
  productNoPrice: 'The price of this product hasn’t been set yet: it will be available soon.',
  quantity: 'Quantity',
  quantityBy: (mode: string) => `Quantity · ${mode}`,
  containersBy: (mode: string) => `Containers · ${mode}`,
  quantityOf: (noun: string) => `Quantity · ${noun}`,
  total: 'Total',
  add: 'Add',
  added: 'Added',
  addA11y: (qty: string, mode: string, pro: boolean, total: string) =>
    `Add ${qty}${by(mode)} to ${pro ? 'the request' : 'the basket'}, ${total || 'price to be confirmed'}`,

  card: {
    hint: 'Opens the product page',
    byModes: (air: boolean, sea: boolean) => (air && sea ? 'by air or sea' : air ? 'by air' : 'by sea'),
    chooseModes: (name: string) => `Choose air or sea for ${name}`,
    addA11y: (qty: string, name: string, mode: string, pro: boolean) =>
      `Add ${qty} of ${name}${by(mode)} to ${pro ? 'the request' : 'the basket'}`,
  },

  formats: {
    title: 'Choose your pack',
    available: (name: string) => `Packs available for ${name}`,
    initial: 'Original product',
    priceToComplete: 'price to be added',
    pricePer: (price: string, noun: string) => `${price} per ${noun}`,
    perKg: ' / kg',
    demoNote: 'Demonstration packs and prices: to be replaced with real catalogue data.',
  },

  offer: {
    title: 'Trade offer',
    standard: 'Standard',
    transport: (mode: string, onRequest: boolean) =>
      `${mode === 'avion' ? 'Air freight' : mode === 'bateau' ? 'Sea freight' : 'Standard transport'}${onRequest ? ', price on request' : ''}`,
    minStep: (min: string, step: string) => `Minimum ${min}, then in steps of ${step}.`,
    min: (min: string) => `Minimum ${min}.`,
    perContainer: (kg: string) => `${kg} per container`,
    perContainerRef: (kg: string, ref: string) => `${kg} per container (${ref} reference)`,
    noContainerWeight: 'container weight not set',
    minWeight: (min: string, weight: string) => `Minimum ${min} · ${weight}.`,
    missingWeight: 'The container weight hasn’t been set for this offer, so the total can’t be calculated. Our team will confirm it with you.',
    missingPrice: 'No price has been given for this offer. You can still send your request: our team will let you know the price.',
    containerPrice: (price: string, kg: string) => `That is ${price} per ${kg} container.`,
    containerCount: 'Number of containers',
    choose: (qty: string) => `Choose ${qty}`,
    otherNumber: 'Other number',
    otherQuantity: 'Other quantity',
    typeContainers: 'Enter another number of containers',
    typeKg: 'Enter another quantity in kilos',
    containersUnit: 'containers',
    confirmTyped: 'Confirm the quantity entered',
    ok: 'OK',
    yourChoice: 'Your choice',
    totalOf: (incoterm: string) => `Total ${incoterm}`,
    inRequest: (qty: string) => `Already in your request: ${qty}.`,
    noPayment: 'No payment here. Once you’ve sent your request, we’ll contact you on WhatsApp.',
  },

  containers: (n: string, count: number) => `${n} ${count === 1 ? 'container' : 'containers'}`,
  check: {
    zeroKg: (current: string) => `Enter a number of kilos above zero. The quantity stays at ${current}.`,
    zeroContainers: (current: string) => `Enter a number of containers above zero. The quantity stays at ${current}.`,
    belowMin: (mode: string, min: string) => `The minimum${by(mode)} is ${min}: quantity raised to ${min}.`,
    aboveMax: (max: string) =>
      `The app accepts up to ${max} per line: quantity reduced to ${max}. For more, mention it in the details of your request.`,
    notStep: (typed: string, step: string, qty: string) => `${typed} isn’t a step of ${step}: quantity rounded to ${qty}.`,
    wholeContainer: (qty: string) => `A container can’t be split: quantity rounded to ${qty}.`,
  },
};
