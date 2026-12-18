import type { Dict } from '../fr';

export const cart: Dict['cart'] = {
  titleTop: 'O meu',
  titleAccent: 'cesto',
  ready: (n: number) => (n === 1 ? '1 produto pronto a partir' : `${n} produtos prontos a partir`),
  removed: (name: string) => `${name} retirado do cesto`,
  undo: 'Anular',
  seeProduct: (name: string) => `Ver a ficha de ${name}`,
  lineLabel: (name: string, pack: string, total: string) => `${name}${pack ? `, embalagem ${pack}` : ''}, ${total}. Ver a ficha`,
  subtotal: 'Subtotal',
  subtotalIn: (currency: string) => `Subtotal · ${currency}`,
  transportNext: 'Com ou sem transporte: escolhe no passo seguinte.',
  teamSees: 'A nossa equipa pode ver o seu cesto, para o ajudar a concluir a encomenda.',
  order: 'Encomendar',
  severalCurrencies: 'Várias moedas',
  emptyTitle: 'O seu cesto está vazio',
  emptyBody: 'Manga desidratada, pó de baobá, flores de hibisco: comece pelo que mais lhe apetecer.',
  emptyCta: 'Ver a banca',
  stepper: { remove: 'Retirar do cesto', decrease: 'Diminuir a quantidade', increase: 'Aumentar a quantidade' },
  added: (what: string, _feminine: boolean, _plural: boolean, pro: boolean) => `${what}: adicionado ${pro ? 'ao seu pedido de cotação' : 'ao cesto'}`,
};
