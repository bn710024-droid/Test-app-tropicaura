import type { Dict } from '../fr';

export const cart: Dict['cart'] = {
  titleTop: 'My',
  titleAccent: 'basket',
  ready: (n: number) => (n === 1 ? '1 product ready to go' : `${n} products ready to go`),
  removed: (name: string) => `${name} removed from your basket`,
  undo: 'Undo',
  seeProduct: (name: string) => `View ${name}`,
  lineLabel: (name: string, pack: string, total: string) => `${name}${pack ? `, pack ${pack}` : ''}, ${total}. View product`,
  subtotal: 'Subtotal',
  subtotalIn: (currency: string) => `Subtotal · ${currency}`,
  transportNext: 'With or without transport: you choose at the next step.',
  teamSees: 'Our team can see your basket, so they can help you complete your order.',
  order: 'Order',
  severalCurrencies: 'Several currencies',
  emptyTitle: 'Your basket is empty',
  emptyBody: 'Dried mango, baobab powder, hibiscus flowers: start with whatever takes your fancy.',
  emptyCta: 'Browse the stall',
  stepper: { remove: 'Remove from basket', decrease: 'Decrease quantity', increase: 'Increase quantity' },
  added: (what: string, _feminine: boolean, _plural: boolean, pro: boolean) => `${what} added to ${pro ? 'your request' : 'your basket'}`,
};
