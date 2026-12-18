import type { Dict } from '../fr';

export const cart: Dict['cart'] = {
  titleTop: 'Il mio',
  titleAccent: 'carrello',
  ready: (n: number) => (n === 1 ? '1 prodotto pronto a partire' : `${n} prodotti pronti a partire`),
  removed: (name: string) => `${name} rimosso dal carrello`,
  undo: 'Annulla',
  seeProduct: (name: string) => `Vedi la scheda di ${name}`,
  lineLabel: (name: string, pack: string, total: string) => `${name}${pack ? `, confezione ${pack}` : ''}, ${total}. Vedi la scheda`,
  subtotal: 'Subtotale',
  subtotalIn: (currency: string) => `Subtotale · ${currency}`,
  transportNext: 'Con o senza trasporto: sceglie al passaggio successivo.',
  teamSees: 'Il nostro team può vedere il Suo carrello, per aiutarLa a completare l’ordine.',
  order: 'Ordina',
  severalCurrencies: 'Più valute',
  emptyTitle: 'Il Suo carrello è vuoto',
  emptyBody: 'Mango essiccato, polvere di baobab, fiori di ibisco: inizi da ciò che più Le ispira.',
  emptyCta: 'Scopri il banco',
  stepper: { remove: 'Rimuovi dal carrello', decrease: 'Diminuisci la quantità', increase: 'Aumenta la quantità' },
  added: (what: string, _feminine: boolean, _plural: boolean, pro: boolean) => `${what}: aggiunto ${pro ? 'alla Sua richiesta' : 'al carrello'}`,
};
