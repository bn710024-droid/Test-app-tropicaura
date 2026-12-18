import type { Dict } from '../fr';

const by = (mode: string) => (mode === 'avion' ? ' en avión' : mode === 'bateau' ? ' en barco' : '');

export const product: Dict['product'] = {
  favAdded: 'Añadido a sus favoritos',
  favRemoved: 'Eliminado de sus favoritos',
  addFavoriteOf: (name: string) => `Añadir ${name} a favoritos`,
  removeFavoriteOf: (name: string) => `Quitar ${name} de favoritos`,
  seeCart: 'Ver la cesta',
  seeRequest: 'Ver la solicitud',
  openCart: 'Abrir la cesta',
  openRequest: 'Abrir mi solicitud en curso',

  mode: { avion: 'avión', bateau: 'barco' },
  modeTitle: { avion: 'Avión', bateau: 'Barco' },
  modeBy: { avion: 'en avión', bateau: 'en barco' },

  prevOf: (name: string) => `Producto anterior: ${name}`,
  nextOf: (name: string) => `Producto siguiente: ${name}`,
  pager: (i: number, n: number) => `Producto ${i} de ${n}. Deslice para descubrir los demás productos.`,
  proPager: (i: number, n: number) => `Producto ${i} de ${n} · deslice para descubrir`,
  otherProducts: 'Otros productos',
  sameAisle: 'En la misma sección',

  bio: 'Ecológico',
  rating: (value: string, n: number) => `Valoración de ${value} sobre 5, ${n} ${n === 1 ? 'opinión' : 'opiniones'}`,
  reviews: (n: number) => (n === 1 ? '1 opinión' : `${n} opiniones`),
  contains: (weight: string) => `contiene ${weight}`,
  inBox: 'En la caja',
  offerOf: (name: string) => `Oferta ${name}`,
  ownPrice: 'Precio rebajado',
  rightNow: 'Ahora mismo',
  contentsLine: (per: string, noun: string, total: string) => `Contenido: ${per} por ${noun} · contenido total ${total}`,
  season: 'Temporada',
  seasonStatus: {
    allYear: 'Disponible todo el año',
    inSeason: 'En plena temporada',
    backIn: (month: string) => `Vuelve en ${month}`,
  },
  outOfSeason: (month: string) =>
    `Fuera de su plena temporada en ${month}: el sabor y el precio son mejores en los meses coloreados arriba.`,
  seasonMonths: (months: string) => `Meses de temporada: ${months}`,
  allYearLower: 'todo el año',

  maxReached: 'Se ha alcanzado la cantidad máxima para este producto',
  formatNoPrice: 'El precio de este envase aún no está fijado: nuestro equipo se lo confirmará.',
  productNoPrice: 'El precio de este producto aún no está fijado: pronto estará disponible.',
  quantity: 'Cantidad',
  quantityBy: (mode: string) => `Cantidad · ${mode}`,
  containersBy: (mode: string) => `Contenedores · ${mode}`,
  quantityOf: (noun: string) => `Cantidad · ${noun}`,
  total: 'Total',
  add: 'Añadir',
  added: 'Añadido',
  addA11y: (qty: string, mode: string, pro: boolean, total: string) =>
    `Añadir ${qty}${by(mode)} a ${pro ? 'la solicitud' : 'la cesta'}, ${total || 'precio por confirmar'}`,

  card: {
    hint: 'Abre la ficha del producto',
    byModes: (air: boolean, sea: boolean) => (air && sea ? 'en avión o en barco' : air ? 'en avión' : 'en barco'),
    chooseModes: (name: string) => `Elegir avión o barco para ${name}`,
    addA11y: (qty: string, name: string, mode: string, pro: boolean) =>
      `Añadir ${qty} de ${name}${by(mode)} a ${pro ? 'la solicitud' : 'la cesta'}`,
  },

  formats: {
    title: 'Elija su envase',
    available: (name: string) => `Envases disponibles para ${name}`,
    initial: 'Producto original',
    priceToComplete: 'precio por completar',
    pricePer: (price: string, noun: string) => `${price} por ${noun}`,
    perKg: ' / kg',
    demoNote: 'Envases y precios de demostración: se sustituirán por los datos del catálogo real.',
  },

  offer: {
    title: 'Oferta profesional',
    standard: 'Estándar',
    transport: (mode: string, onRequest: boolean) =>
      `${mode === 'avion' ? 'Transporte aéreo' : mode === 'bateau' ? 'Transporte marítimo' : 'Transporte estándar'}${onRequest ? ', precio a consultar' : ''}`,
    minStep: (min: string, step: string) => `Mínimo ${min} y, después, por tramos de ${step}.`,
    min: (min: string) => `Mínimo ${min}.`,
    perContainer: (kg: string) => `${kg} por contenedor`,
    perContainerRef: (kg: string, ref: string) => `${kg} por contenedor (referencia ${ref})`,
    noContainerWeight: 'peso por contenedor sin definir',
    minWeight: (min: string, weight: string) => `Mínimo ${min} · ${weight}.`,
    missingWeight: 'El peso del contenedor no está definido para esta oferta, por lo que no se puede calcular el total. Nuestro equipo se lo confirmará.',
    missingPrice: 'Precio no comunicado para esta oferta. Puede enviar su solicitud: nuestro equipo le indicará el precio.',
    containerPrice: (price: string, kg: string) => `Es decir, ${price} el contenedor de ${kg}.`,
    containerCount: 'Número de contenedores',
    choose: (qty: string) => `Elegir ${qty}`,
    otherNumber: 'Otro número',
    otherQuantity: 'Otra cantidad',
    typeContainers: 'Introducir otro número de contenedores',
    typeKg: 'Introducir otra cantidad en kilos',
    containersUnit: 'contenedores',
    confirmTyped: 'Confirmar la cantidad introducida',
    ok: 'OK',
    yourChoice: 'Su elección',
    totalOf: (incoterm: string) => `Total ${incoterm}`,
    inRequest: (qty: string) => `Ya en su solicitud: ${qty}.`,
    noPayment: 'Aquí no se paga nada. Tras su solicitud, le escribiremos por WhatsApp.',
  },

  containers: (n: string, count: number) => `${n} ${count === 1 ? 'contenedor' : 'contenedores'}`,
  check: {
    zeroKg: (current: string) => `Introduzca un número de kilos superior a cero. La cantidad sigue siendo ${current}.`,
    zeroContainers: (current: string) => `Introduzca un número de contenedores superior a cero. La cantidad sigue siendo ${current}.`,
    belowMin: (mode: string, min: string) => `El mínimo${by(mode)} es de ${min}: cantidad aumentada a ${min}.`,
    aboveMax: (max: string) =>
      `La aplicación admite hasta ${max} por línea: cantidad reducida a ${max}. Si necesita más, indíquelo en los detalles de su solicitud.`,
    notStep: (typed: string, step: string, qty: string) => `${typed} no es un tramo de ${step}: cantidad redondeada a ${qty}.`,
    wholeContainer: (qty: string) => `Un contenedor no se puede dividir: cantidad redondeada a ${qty}.`,
  },
};
