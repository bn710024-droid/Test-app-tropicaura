import type { Dict } from '../fr';

const by = (mode: string) => (mode === 'avion' ? ' per Luftfracht' : mode === 'bateau' ? ' per Seefracht' : '');

export const product: Dict['product'] = {
  favAdded: 'Zu Ihren Favoriten hinzugefügt',
  favRemoved: 'Aus Ihren Favoriten entfernt',
  addFavoriteOf: (name: string) => `${name} zu den Favoriten hinzufügen`,
  removeFavoriteOf: (name: string) => `${name} aus den Favoriten entfernen`,
  seeCart: 'Warenkorb ansehen',
  seeRequest: 'Anfrage ansehen',
  openCart: 'Warenkorb öffnen',
  openRequest: 'Meine laufende Anfrage öffnen',

  mode: { avion: 'Luftfracht', bateau: 'Seefracht' },
  modeTitle: { avion: 'Luftfracht', bateau: 'Seefracht' },
  modeBy: { avion: 'per Luftfracht', bateau: 'per Seefracht' },

  prevOf: (name: string) => `Vorheriges Produkt: ${name}`,
  nextOf: (name: string) => `Nächstes Produkt: ${name}`,
  pager: (i: number, n: number) => `Produkt ${i} von ${n}. Wischen Sie, um die anderen Produkte zu entdecken.`,
  proPager: (i: number, n: number) => `Produkt ${i} von ${n} · zum Entdecken wischen`,
  otherProducts: 'Weitere Produkte',
  sameAisle: 'In derselben Abteilung',

  bio: 'Bio',
  rating: (value: string, n: number) => `Bewertung ${value} von 5, ${n} ${n === 1 ? 'Bewertung' : 'Bewertungen'}`,
  reviews: (n: number) => (n === 1 ? '1 Bewertung' : `${n} Bewertungen`),
  contains: (weight: string) => `enthält ${weight}`,
  inBox: 'In der Box',
  offerOf: (name: string) => `Angebot ${name}`,
  ownPrice: 'Aktionspreis',
  rightNow: 'Derzeit',
  contentsLine: (per: string, noun: string, total: string) => `Inhalt: ${per} pro ${noun} · Gesamtinhalt ${total}`,
  season: 'Saison',
  seasonStatus: {
    allYear: 'Das ganze Jahr erhältlich',
    inSeason: 'Hochsaison',
    backIn: (month: string) => `Wieder ab ${month}`,
  },
  outOfSeason: (month: string) =>
    `Im ${month} nicht in der Hauptsaison: Geschmack und Preis sind in den oben farbig markierten Monaten am besten.`,
  seasonMonths: (months: string) => `Saisonmonate: ${months}`,
  allYearLower: 'das ganze Jahr',

  maxReached: 'Höchstmenge für dieses Produkt erreicht',
  formatNoPrice: 'Der Preis dieser Verpackung steht noch nicht fest: Unser Team bestätigt ihn Ihnen.',
  productNoPrice: 'Der Preis dieses Produkts steht noch nicht fest: Er ist bald verfügbar.',
  quantity: 'Menge',
  quantityBy: (mode: string) => `Menge · ${mode}`,
  containersBy: (mode: string) => `Container · ${mode}`,
  quantityOf: (noun: string) => `Menge · ${noun}`,
  total: 'Gesamt',
  add: 'Hinzufügen',
  added: 'Hinzugefügt',
  addA11y: (qty: string, mode: string, pro: boolean, total: string) =>
    `${qty}${by(mode)} ${pro ? 'zur Anfrage' : 'zum Warenkorb'} hinzufügen, ${total || 'Preis noch zu bestätigen'}`,

  card: {
    hint: 'Öffnet die Produktseite',
    byModes: (air: boolean, sea: boolean) => (air && sea ? 'per Luft- oder Seefracht' : air ? 'per Luftfracht' : 'per Seefracht'),
    chooseModes: (name: string) => `Luft- oder Seefracht für ${name} wählen`,
    addA11y: (qty: string, name: string, mode: string, pro: boolean) =>
      `${qty} ${name}${by(mode)} ${pro ? 'zur Anfrage' : 'zum Warenkorb'} hinzufügen`,
  },

  formats: {
    title: 'Wählen Sie Ihre Verpackung',
    available: (name: string) => `Verfügbare Verpackungen für ${name}`,
    initial: 'Ursprüngliches Produkt',
    priceToComplete: 'Preis noch zu ergänzen',
    pricePer: (price: string, noun: string) => `${price} pro ${noun}`,
    perKg: ' / kg',
    demoNote: 'Verpackungen und Preise zur Demonstration: werden durch die Daten des echten Katalogs ersetzt.',
  },

  offer: {
    title: 'Angebot für Geschäftskunden',
    standard: 'Standard',
    transport: (mode: string, onRequest: boolean) =>
      `${mode === 'avion' ? 'Transport per Luftfracht' : mode === 'bateau' ? 'Transport per Seefracht' : 'Standardtransport'}${onRequest ? ', Preis auf Anfrage' : ''}`,
    minStep: (min: string, step: string) => `Mindestens ${min}, danach in Schritten von ${step}.`,
    min: (min: string) => `Mindestens ${min}.`,
    perContainer: (kg: string) => `${kg} pro Container`,
    perContainerRef: (kg: string, ref: string) => `${kg} pro Container (Referenz ${ref})`,
    noContainerWeight: 'Gewicht pro Container nicht festgelegt',
    minWeight: (min: string, weight: string) => `Mindestens ${min} · ${weight}.`,
    missingWeight: 'Das Containergewicht ist für dieses Angebot nicht festgelegt, daher kann der Gesamtbetrag nicht berechnet werden. Unser Team bestätigt ihn Ihnen.',
    missingPrice: 'Für dieses Angebot wurde kein Preis angegeben. Sie können Ihre Anfrage trotzdem senden: Unser Team nennt Ihnen den Preis.',
    containerPrice: (price: string, kg: string) => `Das sind ${price} pro Container mit ${kg}.`,
    containerCount: 'Anzahl der Container',
    choose: (qty: string) => `${qty} wählen`,
    otherNumber: 'Andere Anzahl',
    otherQuantity: 'Andere Menge',
    typeContainers: 'Andere Anzahl Container eingeben',
    typeKg: 'Andere Menge in Kilo eingeben',
    containersUnit: 'Container',
    confirmTyped: 'Eingegebene Menge bestätigen',
    ok: 'OK',
    yourChoice: 'Ihre Auswahl',
    totalOf: (incoterm: string) => `Gesamt ${incoterm}`,
    inRequest: (qty: string) => `Bereits in Ihrer Anfrage: ${qty}.`,
    noPayment: 'Hier wird nichts bezahlt. Nach Ihrer Anfrage schreiben wir Ihnen über WhatsApp.',
  },

  containers: (n: string, _count: number) => `${n} Container`,
  check: {
    zeroKg: (current: string) => `Geben Sie eine Kilozahl größer als null ein. Die Menge bleibt bei ${current}.`,
    zeroContainers: (current: string) => `Geben Sie eine Containerzahl größer als null ein. Die Menge bleibt bei ${current}.`,
    belowMin: (mode: string, min: string) => `Die Mindestmenge${by(mode)} beträgt ${min}: Menge auf ${min} erhöht.`,
    aboveMax: (max: string) =>
      `Die App akzeptiert bis zu ${max} pro Zeile: Menge auf ${max} reduziert. Für mehr vermerken Sie es bitte in den Angaben zu Ihrer Anfrage.`,
    notStep: (typed: string, step: string, qty: string) => `${typed} ist kein Schritt von ${step}: Menge auf ${qty} gerundet.`,
    wholeContainer: (qty: string) => `Ein Container lässt sich nicht teilen: Menge auf ${qty} gerundet.`,
  },
};
