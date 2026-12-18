import type { Dict } from '../fr';

export const cart: Dict['cart'] = {
  titleTop: 'Mi',
  titleAccent: 'cesta',
  ready: (n: number) => (n === 1 ? '1 producto listo para salir' : `${n} productos listos para salir`),
  removed: (name: string) => `${name} eliminado de la cesta`,
  undo: 'Deshacer',
  seeProduct: (name: string) => `Ver la ficha de ${name}`,
  lineLabel: (name: string, pack: string, total: string) => `${name}${pack ? `, envase ${pack}` : ''}, ${total}. Ver la ficha`,
  subtotal: 'Subtotal',
  subtotalIn: (currency: string) => `Subtotal · ${currency}`,
  transportNext: 'Con o sin transporte: lo elige en el siguiente paso.',
  teamSees: 'Nuestro equipo puede ver su cesta para ayudarle a completar su pedido.',
  order: 'Hacer el pedido',
  severalCurrencies: 'Varias monedas',
  emptyTitle: 'Su cesta está vacía',
  emptyBody: 'Mango deshidratado, polvo de baobab, flores de hibisco: empiece por lo que más le apetezca.',
  emptyCta: 'Ver el puesto',
  stepper: { remove: 'Quitar de la cesta', decrease: 'Reducir la cantidad', increase: 'Aumentar la cantidad' },
  added: (what: string, _feminine: boolean, _plural: boolean, pro: boolean) => `${what}: añadido a ${pro ? 'su solicitud' : 'la cesta'}`,
};
