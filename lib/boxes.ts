import { BOX_UNITS, boxPrice, type Box } from './box';
import type { Campaign, CategoryId, Product } from './data';

/** Lecture tolérante de la box d'une annonce ; illisible, l'annonce est ignorée. */
export function parseBox(raw: unknown): Box | null {
  const b = raw as Partial<Box> | null;
  if (!b || typeof b !== 'object' || !Array.isArray(b.items) || !b.prices) return null;
  const items = b.items.filter((i) => i && typeof i.productId === 'string' && typeof i.name === 'string' && i.amount > 0 && i.unit in BOX_UNITS);
  const price = (v: unknown) => (typeof v === 'number' && v > 0 ? v : null);
  return items.length > 0 ? { items, prices: { XOF: price(b.prices.XOF), EUR: price(b.prices.EUR), USD: price(b.prices.USD) }, details: typeof b.details === 'string' ? b.details : '' } : null;
}

/**
 * La box comme un article du panier : une ligne, un prix, vendue à l'unité. Son identifiant est la
 * clé de l'annonce. `null` : pas de prix dans la devise de ce client, l'annonce ne lui est pas montrée.
 */
export function boxProduct(c: Campaign, currency: string): Product | null {
  const price = boxPrice(c.box, currency);
  if (c.link !== 'box' || !c.box || !c.key || !c.photo || price === null) return null;
  return {
    id: c.key,
    name: c.title ?? 'Box',
    variety: '',
    // Hors des rayons du catalogue : elle n'apparaît jamais parmi les produits.
    category: 'box' as CategoryId,
    origin: '',
    price,
    currency,
    unit: 'unit',
    unitLabel: 'la box',
    noun: ['box', 'box'],
    step: 1,
    tint: '#C9922E',
    season: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    bio: false,
    rating: 0,
    reviews: 0,
    kcal: 0,
    fibres: 0,
    vitC: 0,
    description: c.box.details,
    tip: '',
    image: c.photo,
    box: c.box,
    boxText: c.body,
    boxEnds: c.endsAt ?? null,
  };
}

/** Les box en cours pour ce client, par identifiant. */
export const boxesOf = (campaigns: Campaign[], currency: string): Record<string, Product> =>
  Object.fromEntries(campaigns.flatMap((c) => {
    const p = boxProduct(c, currency);
    return p ? [[p.id, p] as const] : [];
  }));
