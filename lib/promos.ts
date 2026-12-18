import { useEffect, useState } from 'react';
import type { Space } from './catalog/build';
import type { Product } from './data';
import { bestDiscount, cartPromos, promoInCountry, promoPrice, promoCovers, type Promo, type PromoProgress } from './promotions';
import { promoRule } from './sharedWords';
import { money } from './format';

/**
 * Promotions dans l'application : le moteur est dans `promotions.js` (même fichier que la tour et le
 * site) ; ici, il s'applique aux produits affichés et au panier. Particuliers seulement.
 */

/** Lecture tolérante d'une promotion publiée par la tour ; illisible, elle est ignorée. */
export function parsePromo(raw: unknown): Promo | null {
  const p = raw as Promo | null;
  if (!p || typeof p !== 'object' || typeof p.id !== 'string' || typeof p.name !== 'string') return null;
  // `null` : remise d'un produit sans date de fin. Toute autre valeur doit être une date.
  if (p.endsAt !== null && typeof p.endsAt !== 'string') return null;
  if (p.kind === 'remise' ? !(p.percent >= 1 && p.percent <= 90) : p.kind !== 'cadeau' && p.kind !== 'livraison') return null;
  if (p.kind === 'cadeau' && typeof p.gift?.name !== 'string') return null;
  return p;
}

/** L'heure, remise à jour au prochain début ou à la prochaine fin : les prix changent à la seconde. */
export function usePromoClock(promos: Promo[]): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const next = promos.flatMap((p) => [p.startsAt, p.endsAt]).map((d) => Date.parse(d ?? '')).filter((t) => t > Date.now());
    if (next.length === 0) return;
    const id = setTimeout(() => setNow(Date.now()), Math.min(Math.min(...next) - Date.now() + 50, 86_400_000));
    return () => clearTimeout(id);
  }, [promos, now]);
  return now;
}

/** Catalogue avec les prix remisés ; `was` garde le prix normal, pour l'afficher barré. */
export function discounted(space: Space, promos: Promo[], country: string | null, now: number): Space {
  if (!promos.some((p) => p.kind === 'remise')) return space;
  const cut = (p: Product, d: Promo): Product => {
    const currency = p.currency ?? 'EUR';
    return {
      ...p,
      ...(p.noPrice || !(p.price > 0) ? null : { was: p.price, price: promoPrice(p.price, currency, d.percent), promo: d }),
      ...(p.formats
        ? { formats: p.formats.map((f) => (f.price === null ? f : { ...f, was: f.price, price: promoPrice(f.price, f.currency ?? currency, d.percent) })) }
        : null),
    };
  };
  const found = new Map<string, Promo | null>();
  const apply = (p: Product) => {
    const id = p.id.split(':')[0];
    if (!found.has(id)) found.set(id, bestDiscount(promos, { id, category: p.category }, country, now));
    const d = found.get(id);
    return d ? cut(p, d) : p;
  };
  return { catalog: space.catalog.map(apply), byId: Object.fromEntries(Object.entries(space.byId).map(([id, p]) => [id, apply(p)])) };
}

type Line = { id: string; qty: number };
/** Où en sont les cadeaux et la livraison offerte pour ces lignes, dans cette devise. */
export function progressOf(promos: Promo[], lines: Line[], byId: Record<string, Product>, ctx: { country: string | null; destination?: string | null; currency: string }): PromoProgress[] {
  const priced = lines.flatMap((l) => {
    const p = byId[l.id];
    return p ? [{ id: l.id.split(':')[0], category: p.category, qty: l.qty, price: p.noPrice ? null : p.price, currency: p.currency ?? 'EUR', discounted: p.was !== undefined }] : [];
  });
  return cartPromos(promos, priced, ctx);
}

/** Promotions qui disent quelque chose de vrai à CE client : son pays, sa devise, au moins un produit chiffré. */
export function relevantPromos(promos: Promo[], catalog: Product[], country: string | null, currency: string): Promo[] {
  return promos.filter((p) => {
    if (!promoInCountry(p, country) || !promoRule(p, currency, money)) return false;
    return p.kind === 'remise' ? catalog.some((x) => x.promo?.id === p.id) : catalog.some((x) => !x.noPrice && promoCovers(p, x));
  });
}

/** Produits montrés sur la page d'une promotion. */
export const promoProducts = (p: Promo, catalog: Product[]) =>
  catalog.filter((x) => (p.kind === 'remise' ? x.promo?.id === p.id : !x.noPrice && promoCovers(p, x)));
