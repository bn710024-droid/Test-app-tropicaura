import type { Dict } from '../fr';

const by = (mode: string) => (mode === 'avion' ? ' por avião' : mode === 'bateau' ? ' por barco' : '');

export const product: Dict['product'] = {
  favAdded: 'Adicionado aos seus favoritos',
  favRemoved: 'Removido dos seus favoritos',
  addFavoriteOf: (name: string) => `Adicionar ${name} aos favoritos`,
  removeFavoriteOf: (name: string) => `Remover ${name} dos favoritos`,
  seeCart: 'Ver o cesto',
  seeRequest: 'Ver o pedido de cotação',
  openCart: 'Abrir o cesto',
  openRequest: 'Abrir o meu pedido de cotação em curso',

  mode: { avion: 'avião', bateau: 'barco' },
  modeTitle: { avion: 'Avião', bateau: 'Barco' },
  modeBy: { avion: 'por avião', bateau: 'por barco' },

  prevOf: (name: string) => `Produto anterior: ${name}`,
  nextOf: (name: string) => `Produto seguinte: ${name}`,
  pager: (i: number, n: number) => `Produto ${i} de ${n}. Deslize para descobrir os outros produtos.`,
  proPager: (i: number, n: number) => `Produto ${i} de ${n} · deslize para descobrir`,
  otherProducts: 'Outros produtos',
  sameAisle: 'Na mesma secção',

  bio: 'Biológico',
  rating: (value: string, n: number) => `Classificação de ${value} em 5, ${n} ${n === 1 ? 'avaliação' : 'avaliações'}`,
  reviews: (n: number) => (n === 1 ? '1 avaliação' : `${n} avaliações`),
  contains: (weight: string) => `contém ${weight}`,
  inBox: 'Na caixa',
  offerOf: (name: string) => `Oferta ${name}`,
  ownPrice: 'Preço promocional',
  rightNow: 'De momento',
  contentsLine: (per: string, noun: string, total: string) => `Conteúdo: ${per} por ${noun} · conteúdo total ${total}`,
  season: 'Época',
  seasonStatus: {
    allYear: 'Disponível todo o ano',
    inSeason: 'Em plena época',
    backIn: (month: string) => `De volta em ${month}`,
  },
  outOfSeason: (month: string) =>
    `Fora da sua plena época em ${month}: o sabor e o preço são melhores nos meses coloridos acima.`,
  seasonMonths: (months: string) => `Meses da época: ${months}`,
  allYearLower: 'todo o ano',

  maxReached: 'Quantidade máxima atingida para este produto',
  formatNoPrice: 'O preço desta embalagem ainda não está definido: a nossa equipa irá confirmá-lo.',
  productNoPrice: 'O preço deste produto ainda não está definido: estará disponível em breve.',
  quantity: 'Quantidade',
  quantityBy: (mode: string) => `Quantidade · ${mode}`,
  containersBy: (mode: string) => `Contentores · ${mode}`,
  quantityOf: (noun: string) => `Quantidade · ${noun}`,
  total: 'Total',
  add: 'Adicionar',
  added: 'Adicionado',
  addA11y: (qty: string, mode: string, pro: boolean, total: string) =>
    `Adicionar ${qty}${by(mode)} ${pro ? 'ao pedido de cotação' : 'ao cesto'}, ${total || 'preço a confirmar'}`,

  card: {
    hint: 'Abre a ficha do produto',
    byModes: (air: boolean, sea: boolean) => (air && sea ? 'por avião ou barco' : air ? 'por avião' : 'por barco'),
    chooseModes: (name: string) => `Escolher avião ou barco para ${name}`,
    addA11y: (qty: string, name: string, mode: string, pro: boolean) =>
      `Adicionar ${qty} de ${name}${by(mode)} ${pro ? 'ao pedido de cotação' : 'ao cesto'}`,
  },

  formats: {
    title: 'Escolha a embalagem',
    available: (name: string) => `Embalagens disponíveis para ${name}`,
    initial: 'Produto original',
    priceToComplete: 'preço por completar',
    pricePer: (price: string, noun: string) => `${price} por ${noun}`,
    perKg: ' / kg',
    demoNote: 'Embalagens e preços de demonstração: a substituir pelos dados do catálogo real.',
  },

  offer: {
    title: 'Oferta profissional',
    standard: 'Normal',
    transport: (mode: string, onRequest: boolean) =>
      `${mode === 'avion' ? 'Transporte aéreo' : mode === 'bateau' ? 'Transporte marítimo' : 'Transporte normal'}${onRequest ? ', preço sob consulta' : ''}`,
    minStep: (min: string, step: string) => `Mínimo ${min}, depois por escalões de ${step}.`,
    min: (min: string) => `Mínimo ${min}.`,
    perContainer: (kg: string) => `${kg} por contentor`,
    perContainerRef: (kg: string, ref: string) => `${kg} por contentor (referência ${ref})`,
    noContainerWeight: 'peso por contentor não definido',
    minWeight: (min: string, weight: string) => `Mínimo ${min} · ${weight}.`,
    missingWeight: 'O peso do contentor não está definido para esta oferta: não é possível calcular o total. A nossa equipa irá confirmá-lo.',
    missingPrice: 'Preço não comunicado para esta oferta. Pode enviar o seu pedido de cotação: a nossa equipa indicar-lhe-á o preço.',
    containerPrice: (price: string, kg: string) => `Ou seja, ${price} por contentor de ${kg}.`,
    containerCount: 'Número de contentores',
    choose: (qty: string) => `Escolher ${qty}`,
    otherNumber: 'Outro número',
    otherQuantity: 'Outra quantidade',
    typeContainers: 'Introduzir outro número de contentores',
    typeKg: 'Introduzir outra quantidade em quilos',
    containersUnit: 'contentores',
    confirmTyped: 'Confirmar a quantidade introduzida',
    ok: 'OK',
    yourChoice: 'A sua escolha',
    totalOf: (incoterm: string) => `Total ${incoterm}`,
    inRequest: (qty: string) => `Já no seu pedido de cotação: ${qty}.`,
    noPayment: 'Nenhum pagamento aqui. Depois do seu pedido, escrevemos-lhe pelo WhatsApp.',
  },

  containers: (n: string, count: number) => `${n} ${count === 1 ? 'contentor' : 'contentores'}`,
  check: {
    zeroKg: (current: string) => `Introduza um número de quilos superior a zero. A quantidade mantém-se em ${current}.`,
    zeroContainers: (current: string) => `Introduza um número de contentores superior a zero. A quantidade mantém-se em ${current}.`,
    belowMin: (mode: string, min: string) => `O mínimo${by(mode)} é de ${min}: quantidade aumentada para ${min}.`,
    aboveMax: (max: string) =>
      `A aplicação aceita até ${max} por linha: quantidade reduzida para ${max}. Para mais, indique-o nos detalhes do seu pedido de cotação.`,
    notStep: (typed: string, step: string, qty: string) => `${typed} não é um escalão de ${step}: quantidade arredondada para ${qty}.`,
    wholeContainer: (qty: string) => `Um contentor não se pode dividir: quantidade arredondada para ${qty}.`,
  },
};
