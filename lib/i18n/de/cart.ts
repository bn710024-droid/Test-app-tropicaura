import type { Dict } from '../fr';

export const cart: Dict['cart'] = {
  titleTop: 'Mein',
  titleAccent: 'Warenkorb',
  ready: (n: number) => (n === 1 ? '1 Produkt bereit zum Versand' : `${n} Produkte bereit zum Versand`),
  removed: (name: string) => `${name} aus dem Warenkorb entfernt`,
  undo: 'Rückgängig',
  seeProduct: (name: string) => `${name} ansehen`,
  lineLabel: (name: string, pack: string, total: string) => `${name}${pack ? `, Verpackung ${pack}` : ''}, ${total}. Produkt ansehen`,
  subtotal: 'Zwischensumme',
  subtotalIn: (currency: string) => `Zwischensumme · ${currency}`,
  transportNext: 'Mit oder ohne Transport: Sie wählen im nächsten Schritt.',
  teamSees: 'Unser Team sieht Ihren Warenkorb und kann Ihnen so beim Abschluss Ihrer Bestellung helfen.',
  order: 'Bestellen',
  severalCurrencies: 'Mehrere Währungen',
  emptyTitle: 'Ihr Warenkorb ist leer',
  emptyBody: 'Getrocknete Mango, Baobabpulver, Hibiskusblüten: Beginnen Sie mit dem, worauf Sie Lust haben.',
  emptyCta: 'Zum Marktstand',
  stepper: { remove: 'Aus dem Warenkorb entfernen', decrease: 'Menge verringern', increase: 'Menge erhöhen' },
  added: (what: string, _feminine: boolean, _plural: boolean, pro: boolean) => `${what} ${pro ? 'zu Ihrer Anfrage' : 'zum Warenkorb'} hinzugefügt`,
};
