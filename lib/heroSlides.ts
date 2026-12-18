import { CAMPAIGNS, PRODUCT_BY_ID, type Campaign, type Photo, type Product } from './data';
import { campaignActive, isInSeason, money, nextSeasonStart } from './format';
import { formatters, langNow, tNow } from './i18n';
import { type Promo } from './promotions';
import { promoRule, promoTag, remaining, themeOf } from './sharedWords';
import { C } from './theme';

/** Photo d'une affiche. `focus` : où se trouve le sujet (de 0 à 100 %) quand la photo est couchée. */
export type PosterPhoto = { source: Photo; focus: number };

/** Une affiche en haut du Marché : promotion ou annonce, toutes deux composées pareil. */
export type HeroSlide = {
  key: string;
  photo: PosterPhoto;
  kicker: string;
  title: string;
  body: string;
  /** Texte du bouton ; `null` : pas de bouton. */
  cta: string | null;
  accent: string;
  /** « −20 % ». */
  tag: string | null;
  endsAt: string | null;
  /** Ce qu'ouvre un toucher ; absent : rien. */
  promoId?: string;
  productId?: string;
  boxId?: string;
};

const RUBAN: PosterPhoto = { source: require('../assets/affiches/ruban.webp'), focus: 85 };
const COFFRET: PosterPhoto = { source: require('../assets/affiches/coffret.webp'), focus: 76 };
const MIX: PosterPhoto = { source: require('../assets/affiches/mix.webp'), focus: 51 };
const MARCHE: PosterPhoto = { source: require('../assets/decor/marche-mobile.webp'), focus: 50 };
const DEMANDES: PosterPhoto = { source: require('../assets/decor/panier-pro-mobile.webp'), focus: 50 };

/** Photo d'une promotion : celle de l'équipe, sinon une image de la marque selon le temps fort. */
export function promoPhoto(p: Promo): PosterPhoto {
  const own = p.imageUrl || p.imageWideUrl;
  if (own) return { source: { uri: own }, focus: 68 };
  if (p.kind === 'cadeau' || p.theme === 'fetes') return COFFRET;
  return p.theme === 'blackfriday' || p.kind === 'livraison' ? RUBAN : MIX;
}

export const promoSlide = (p: Promo, currency: string): HeroSlide => ({
  key: `promo-${p.id}`,
  photo: promoPhoto(p),
  kicker: '',
  title: p.name,
  body: p.body || promoRule(p, currency, money) || '',
  cta: p.cta || tNow().home.hero.seeOffer,
  accent: themeOf(p.theme).accent,
  tag: p.kind === 'remise' ? promoTag(p) : null,
  endsAt: p.endsAt,
  promoId: p.id,
});

/** Annonce de l'équipe. Sans titre ni bouton, la photo se suffit à elle-même. `null` : rien à montrer. */
export function campaignSlide(c: Campaign, products: Record<string, Product>, index: number): HeroSlide | null {
  const product = c.id ? products[c.id] : undefined;
  // Box sans prix dans la devise du client : elle n'est pas dans `products`, l'annonce se tait.
  if (c.link === 'box' ? !products[c.key ?? ''] : c.id ? !product : !c.photo) return null;
  const link = c.photo ? (c.link ?? 'button') : 'button';
  const title = c.title || (link === 'button' ? [product?.name, c.accent].filter(Boolean).join(' ') : '');
  return {
    key: c.key ?? `annonce-${c.id ?? index}`,
    photo: c.photo ? { source: c.photo, focus: 68 } : product?.category.endsWith('-pro') ? DEMANDES : MARCHE,
    kicker: title ? (c.kicker ?? '') : '',
    title,
    body: c.body,
    cta: (link === 'button' && product) || link === 'box' ? c.cta || tNow().home.hero.discover : null,
    accent: C.leaf,
    tag: null,
    endsAt: null,
    ...(link !== 'none' && product ? { productId: product.id } : null),
    ...(link === 'box' ? { boxId: c.key } : null),
  };
}

type Slide = { key: string; id: string | null; kicker: string; title: string; accent: string; body: string; cta: string; back?: Product };

/** Annonces de produits pour la mise en page « ordinateur » de l'application (components/DesktopHero.tsx). */
export function buildSlides(campaigns: Campaign[] = CAMPAIGNS, products: Record<string, Product> = PRODUCT_BY_ID): Slide[] {
  return campaigns
    .filter((c) => campaignActive(c) && c.id && products[c.id])
    .map((c) => {
      const product = products[c.id as string];
      const t = tNow().home.hero;
      const month = formatters(langNow()).date(new Date(2000, nextSeasonStart(product) - 1, 1), { month: 'long' });
      return {
        key: c.key ?? product.id,
        id: product.id,
        kicker: c.kicker ?? (isInSeason(product) ? t.campaignNow : t.campaignSoon(month)),
        title: c.title ?? product.name,
        accent: c.accent,
        body: c.body,
        cta: c.cta ?? t.discover,
        back: product,
      };
    });
}

/** « Encore 2 j 04 h », ou rien pour une offre sans date de fin. */
export const slideTime = (s: HeroSlide, now: number) => (s.endsAt ? remaining({ endsAt: s.endsAt }, now) : null);
