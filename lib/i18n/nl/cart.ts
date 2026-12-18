import type { Dict } from '../fr';

export const cart: Dict['cart'] = {
  titleTop: 'Mijn',
  titleAccent: 'winkelmand',
  ready: (n: number) => (n === 1 ? '1 product klaar voor vertrek' : `${n} producten klaar voor vertrek`),
  removed: (name: string) => `${name} uit de winkelmand verwijderd`,
  undo: 'Ongedaan maken',
  seeProduct: (name: string) => `Bekijk ${name}`,
  lineLabel: (name: string, pack: string, total: string) => `${name}${pack ? `, verpakking ${pack}` : ''}, ${total}. Bekijk het product`,
  subtotal: 'Subtotaal',
  subtotalIn: (currency: string) => `Subtotaal · ${currency}`,
  transportNext: 'Met of zonder transport: u kiest bij de volgende stap.',
  teamSees: 'Ons team kan uw winkelmand zien, zodat we u kunnen helpen uw bestelling af te ronden.',
  order: 'Bestellen',
  severalCurrencies: 'Meerdere valuta',
  emptyTitle: 'Uw winkelmand is leeg',
  emptyBody: 'Gedroogde mango, baobabpoeder, hibiscusbloemen: begin met waar u zin in hebt.',
  emptyCta: 'Bekijk de kraam',
  stepper: { remove: 'Uit de winkelmand verwijderen', decrease: 'Hoeveelheid verlagen', increase: 'Hoeveelheid verhogen' },
  added: (what: string, _feminine: boolean, _plural: boolean, pro: boolean) => `${what} toegevoegd aan ${pro ? 'uw aanvraag' : 'de winkelmand'}`,
};
