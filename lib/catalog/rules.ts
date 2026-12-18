import type {
  CatalogFormat,
  Incoterm,
  Mode,
  QuantityRules,
  Visibility,
  WholesaleOffer,
} from './schema';
import { tNow } from '../i18n';
import { MVP_ALL_COUNTRIES } from '../config';

/**
 * Règles de quantité et de prix des offres professionnelles. Fonctions pures : elles ne
 * dépendent ni des écrans ni des images, et se testent seules.
 */

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Ce qu'il faut savoir d'une offre pour la commander : unité, bornes, prix. */
export type Orderable = {
  /** 'kg' : quantité en kilos. 'unit' : quantité en unités entières (conteneurs). */
  unit: 'kg' | 'unit';
  noun: [string, string];
  step: number;
  min: number;
  max: number;
  /** Vrai : seules les quantités multiples du palier sont acceptées. */
  strictStep: boolean;
  mode: Mode | null;
  /** Prix d'une unité commandée (un kilo, ou un conteneur). 0 si `noPrice`. */
  price: number;
  /** Vrai : le prix (ou ce qui permet de le calculer) n'est pas défini pour cette offre. */
  noPrice: boolean;
  /** Ce qui manque quand `noPrice` est vrai. */
  missing: 'prix' | 'poids' | null;
  /** Prix tel qu'il est configuré, et son unité : « 0,70 € le kg ». */
  shownPrice: number | null;
  shownUnit: string;
  /** Bateau : kilos par conteneur, ou `null` s'il n'est pas défini. */
  containerKg: number | null;
};

/**
 * Traduit une offre du catalogue en règles applicables, pour un incoterm donné.
 * Aucun prix n'est inventé : s'il manque, `noPrice` est vrai et aucun total n'est calculé.
 */
export function resolveOffer(
  offer: WholesaleOffer,
  rules: QuantityRules,
  incoterm: Incoterm,
): Orderable {
  const configured = offer.prices[incoterm];
  const raw = typeof configured === 'number' && configured > 0 ? configured : null;

  if (offer.mode === 'bateau') {
    const r = rules.bateau;
    const containerKg = offer.containerKg === undefined ? r.containerKg : offer.containerKg;
    const perContainer = offer.priceUnit === 'conteneur';
    // Prix au kilo : il faut connaître le poids du conteneur pour chiffrer un conteneur.
    const price = raw === null ? null : perContainer ? raw : containerKg ? raw * containerKg : null;
    return {
      unit: 'unit',
      noun: ['conteneur', 'conteneurs'],
      step: Math.max(1, Math.round(offer.stepQty ?? r.stepContainers)),
      min: Math.max(1, Math.round(offer.minQty ?? r.minContainers)),
      max: Math.max(1, Math.round(offer.maxQty ?? r.maxContainers)),
      strictStep: true,
      mode: 'bateau',
      price: price === null ? 0 : round2(price),
      noPrice: price === null,
      missing: price !== null ? null : raw === null ? 'prix' : 'poids',
      shownPrice: raw,
      shownUnit: perContainer ? 'le conteneur' : 'le kg',
      containerKg: containerKg ?? null,
    };
  }

  const r = offer.mode === 'avion' ? rules.avion : rules.standard;
  // Par avion ou sans mode, le prix est au kilo : un prix « au conteneur » n'est pas retenu.
  const price = offer.priceUnit === 'kg' ? raw : null;
  return {
    unit: 'kg',
    noun: ['kg', 'kg'],
    step: offer.stepQty ?? r.stepKg,
    min: offer.minQty ?? r.minKg,
    max: offer.maxQty ?? r.maxKg,
    strictStep: offer.mode === 'avion',
    mode: offer.mode,
    price: price ?? 0,
    noPrice: price === null,
    missing: price === null ? 'prix' : null,
    shownPrice: price,
    shownUnit: 'le kg',
    containerKg: null,
  };
}

const thousands = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '\u202F');

/** « 1 500 kg », « 2 conteneurs ». */
export function quantityText(line: Pick<Orderable, 'unit' | 'noun'>, qty: number) {
  if (line.unit === 'kg') return `${thousands(qty)}\u00A0kg`;
  // Conteneurs : le mot vient de l'application, il suit la langue affichée.
  if (line.noun[0] === 'conteneur') return tNow().product.containers(thousands(qty), qty);
  return `${thousands(qty)}\u00A0${qty > 1 ? line.noun[1] : line.noun[0]}`;
}

/** Équivalent en kilos d'une quantité : pour un bateau, conteneurs × poids du conteneur. */
export function kgEquivalent(line: Pick<Orderable, 'unit' | 'containerKg'>, qty: number) {
  if (line.unit === 'kg') return qty;
  return line.containerKg ? qty * line.containerKg : null;
}

/** Total d'une ligne, ou `null` si le prix n'est pas défini. */
export function lineTotal(line: Pick<Orderable, 'price' | 'noPrice'>, qty: number) {
  return line.noPrice ? null : round2(line.price * qty);
}

/** Quantité valide la plus proche : au moins le minimum, au plus le maximum, sur un palier. */
export function nearestValid(
  line: Pick<Orderable, 'step' | 'min' | 'max' | 'strictStep'>,
  qty: number,
) {
  let q = Math.round(qty);
  if (line.strictStep) q = Math.round(q / line.step) * line.step;
  return Math.max(line.min, Math.min(q, line.max));
}

/**
 * Contrôle une quantité saisie à la main. Renvoie la quantité retenue et, si la saisie a dû
 * être corrigée ou refusée, une phrase qui explique pourquoi.
 */
export function checkQuantity(
  line: Pick<Orderable, 'unit' | 'noun' | 'step' | 'min' | 'max' | 'strictStep' | 'mode'>,
  typed: number,
  current: number,
): { qty: number; note: string | null } {
  const say = (n: number) => quantityText(line, n);
  const t = tNow().product.check;
  if (!Number.isFinite(typed) || typed <= 0) {
    return {
      qty: current,
      note: line.unit === 'kg' ? t.zeroKg(say(current)) : t.zeroContainers(say(current)),
    };
  }
  if (typed < line.min) {
    return {
      qty: line.min,
      note: t.belowMin(line.mode ?? '', say(line.min)),
    };
  }
  if (typed > line.max) {
    return {
      qty: line.max,
      note: t.aboveMax(say(line.max)),
    };
  }
  const qty = nearestValid(line, typed);
  if (qty !== typed) {
    return {
      qty,
      note:
        line.unit === 'kg'
          ? t.notStep(say(typed), say(line.step), say(qty))
          : t.wholeContainer(say(qty)),
    };
  }
  return { qty, note: null };
}

/**
 * Visibilité d'un produit pour un pays client donné.
 * - Pays inconnu (`null`) : les produits réservés à un pays ('pays') sont masqués — on ne
 *   peut pas confirmer l'éligibilité ; les produits monde / monde-sauf restent affichés
 *   (l'exclusion sera re-vérifiée dès que le pays sera connu, notamment à l'adresse).
 */
export function visibleIn(v: Visibility, country: string | null, allCountries = MVP_ALL_COUNTRIES): boolean {
  if (allCountries) return true;
  if (v.mode === 'pays') return !!country && v.countries.includes(country);
  if (v.mode === 'monde_sauf') return !country || !v.countries.includes(country);
  return true;
}

/**
 * Emballage proposé à un client, selon son pays :
 * - l'emballage doit être actif (`available`) et visible dans ce pays (`visibility`) ;
 * - les réglages par pays (`settings`) s'appliquent dans l'ordre publié : disponibilité,
 *   prix, devise, photo propres — sans jamais convertir ni inventer de valeur ;
 * - pays inconnu : seuls les réglages « monde » s'appliquent, le reste attend le pays.
 * Renvoie `null` si l'emballage ne doit pas être proposé.
 */
export function resolveFormatForCountry(
  f: CatalogFormat,
  country: string | null,
): CatalogFormat | null {
  if (f.available === false) return null;
  if (!visibleIn(f.visibility ?? { mode: 'monde', countries: [] }, country)) return null;
  let out = f;
  for (const s of f.settings ?? []) {
    const applies =
      s.mode === 'monde' ||
      (!!country &&
        (s.mode === 'pays' ? s.countries.includes(country) : !s.countries.includes(country)));
    if (!applies) continue;
    if (s.available === false) return null;
    out = {
      ...out,
      ...(s.price !== undefined ? { price: s.price } : null),
      ...(s.currency ? { currency: s.currency } : null),
      ...(s.photo ? { photo: s.photo } : null),
      ...(s.preview ? { preview: s.preview } : null),
    };
  }
  return out;
}

/** Emballages proposés à un client dans un pays donné. */
export function resolveFormatsForCountry(
  formats: CatalogFormat[],
  country: string | null,
): CatalogFormat[] {
  return formats
    .map((f) => resolveFormatForCountry(f, country))
    .filter((f): f is CatalogFormat => !!f);
}
