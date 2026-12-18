import { countryName, countryNameFr } from './countries';
import { langNow, localeNow, tNow } from './i18n';
import { MAX_STEPS } from './data';
import type { Campaign, Product, ProductFormat } from './data';
import type { QuantityRules } from './catalog/schema';
import type { Address, OrderLine } from './store';

/** Séparateur de milliers (espace fine insécable) sur la partie entière. */
const group = (digits: string) => digits.replace(/\B(?=(\d{3})+(?!\d))/g, '\u202F');

export const euro = (n: number) => {
  const [whole, cents] = n.toFixed(2).split('.');
  return `${group(whole)},${cents}\u00A0€`;
};

/**
 * Montant dans la devise configurée — aucune conversion n'est calculée : seul le prix
 * réellement configuré pour le pays et le profil est affiché. XOF/XAF : sans centimes.
 */
export const money = (n: number, currency?: string) => {
  // Hors français : présentation de la langue du client (mêmes montants, aucune conversion).
  if (langNow() !== 'fr') return moneyIntl(n, currency);
  if (!currency || currency === 'EUR') return euro(n);
  if (currency === 'XOF' || currency === 'XAF') return `${group(String(Math.round(n)))}\u00A0F\u00A0CFA`;
  if (currency === 'USD') {
    const [whole, cents] = n.toFixed(2).split('.');
    return `${group(whole)},${cents} $`;
  }
  return `${group(n.toFixed(2))}\u00A0${currency}`;
};

/** Montant présenté selon la langue affichée (hors français). XOF/XAF : sans centimes, « F CFA ». */
function moneyIntl(n: number, currency?: string) {
  const locale = localeNow();
  const cur = currency || 'EUR';
  if (cur === 'XOF' || cur === 'XAF') {
    return `${new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(Math.round(n))} F CFA`;
  }
  try {
    return new Intl.NumberFormat(locale, { style: 'currency', currency: cur, minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
  } catch {
    return `${new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n)} ${cur}`;
  }
}

export const round2 = (n: number) => Math.round(n * 100) / 100;

const FR_MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const monthCache: Record<string, string[]> = { 'fr-FR': FR_MONTHS };

/** Noms des mois dans la langue affichée (« janvier », « January »…). */
function monthNames(): string[] {
  const locale = localeNow();
  if (!monthCache[locale]) {
    try {
      const f = new Intl.DateTimeFormat(locale, { month: 'long' });
      monthCache[locale] = Array.from({ length: 12 }, (_, i) => f.format(new Date(2026, i, 15)));
    } catch {
      return FR_MONTHS;
    }
  }
  return monthCache[locale];
}

/** Tableau des mois qui suit la langue affichée à chaque lecture (`MONTHS[m - 1]`, `MONTHS.map`). */
const liveArray = (make: () => string[]): readonly string[] =>
  new Proxy([] as string[], { get: (_, key) => Reflect.get(make(), key) });

export const MONTHS = liveArray(monthNames);

export const MONTH_INITIALS = liveArray(() => monthNames().map((m) => m.charAt(0).toUpperCase()));

export const currentMonth = () => new Date().getMonth() + 1;

/** « en novembre », « en août », « en avril » */
export const inMonth = (m: number) => tNow().misc.inMonth(monthNames()[m - 1]);

/** « dès mai », « dès octobre » : mois d'ouverture de la prochaine saison. */
export const fromMonth = (m: number) => tNow().misc.fromMonth(monthNames()[m - 1]);

export function qtyLabel(p: Product, q: number) {
  if (p.unit === 'kg') {
    if (q < 1) return `${Math.round(q * 1000)}\u00A0g`;
    const [whole, rest] = String(round2(q)).split('.');
    return `${group(whole)}${rest ? `,${rest}` : ''}\u00A0kg`;
  }
  return `${group(String(q))}\u00A0${q > 1 ? p.noun[1] : p.noun[0]}`;
}

/** Kilos sans décimales, avec séparateur de milliers : « 44 000 kg ». */
export const kgText = (kg: number) => `${group(String(Math.round(kg)))}\u00A0kg`;

/** Équivalent en kilos d'une quantité de conteneurs, quand le poids du conteneur est défini. */
export const kgEquivalent = (p: Product, q: number) =>
  p.unit === 'unit' && p.containerKg ? q * p.containerKg : null;

/** « 1 000 kg », ou « 2 conteneurs (44 000 kg) » quand l'équivalent est connu. */
export function qtyFull(p: Product, q: number) {
  const kg = kgEquivalent(p, q);
  return kg ? `${qtyLabel(p, q)} (${kgText(kg)})` : qtyLabel(p, q);
}

/** Libellé d'un mode de transport, dans la langue affichée. */
export const MODE_LABEL: Readonly<Record<'avion' | 'bateau', string>> = {
  get avion() {
    return tNow().pro.mode.avion;
  },
  get bateau() {
    return tNow().pro.mode.bateau;
  },
};

/** Mode en minuscules, pour une ligne (« avion »). Valeur inconnue : affichée telle quelle. */
const modeWord = (mode: string) =>
  mode === 'avion' || mode === 'bateau' || mode === 'standard' ? tNow().pro.modeLower[mode] : mode;

/** Nom d'un produit suivi de son mode de transport : « Mangue · avion ». */
export const nameWithMode = (p: Product) => (p.mode ? `${p.name} · ${modeWord(p.mode)}` : p.name);

/** Quantité minimale et maximale d'un produit dans une commande. */
export const minQty = (p: Product) => p.min ?? p.step;
export const maxQty = (p: Product) => p.max ?? p.step * MAX_STEPS;

/** Unité du prix affiché, suivie de l'incoterm dans l'espace professionnel : « le kg · FOB ». */
const withTag = (p: Product, unit: string) => (p.priceTag ? `${unit} · ${p.priceTag}` : unit);

export const unitShort = (p: Product) =>
  withTag(p, p.shownUnit ?? (p.unit === 'kg' ? tNow().misc.perKg : p.unitLabel));

/** « la barquette de 250 g » → « la barquette » */
export const unitTiny = (p: Product) =>
  withTag(
    p,
    p.shownUnit ?? (p.unit === 'kg' ? tNow().misc.perKg : p.unitLabel.split(' ').slice(0, 2).join(' ')),
  );

/**
 * Prix affiché d'un produit ou d'une offre. Quand le prix n'est pas défini, on le dit : aucun
 * montant n'est inventé.
 */
export const priceText = (p: Product) =>
  p.noPrice && (p.shownPrice ?? null) === null
    ? // Pros : un prix laissé vide dans la tour se lit « Prix sur demande ».
      p.pro && p.missing !== 'poids'
      ? tNow().common.priceOnRequest
      : p.pro
        ? tNow().misc.priceToConfirm
        : tNow().common.priceToComplete
    : money(p.shownPrice ?? p.price, p.currency);

/** Libellé court pour les sélecteurs de quantité. */
export const stepperLabel = (p: Product, q: number) =>
  p.unit === 'kg' ? qtyLabel(p, q) : String(q);

/** Total d'une ligne. Vaut 0 quand le prix n'est pas défini : voir `lineTotalText`. */
export const linePrice = (p: Product, q: number) => (p.noPrice ? 0 : round2(p.price * q));

/** Total d'une ligne en clair, ou « À confirmer » quand il ne peut pas être calculé. */
export const lineTotalText = (p: Product, q: number) =>
  p.noPrice ? tNow().checkout.toConfirm : money(linePrice(p, q), p.currency);

export const isInSeason = (p: Product, m = currentMonth()) => p.season.includes(m);

export const isAllYear = (p: Product) => p.season.length === 12;

/** Prochain mois d'ouverture de saison, pour un produit hors saison. */
export function nextSeasonStart(p: Product, m = currentMonth()) {
  for (let i = 1; i <= 12; i++) {
    const month = ((m - 1 + i) % 12) + 1;
    if (p.season.includes(month)) return month;
  }
  return m;
}

export const normalize = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

export function formatDate(ts: number) {
  const d = new Date(ts);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return tNow().misc.dateTime(d.getDate(), monthNames()[d.getMonth()], hh, mm);
}

const addressParts = (a: Address, country: string) =>
  [a.line, a.line2, [a.postal, a.city].filter(Boolean).join(' '), a.region, country].filter(Boolean).join(', ');

/** Adresse internationale sur une ligne : rue, complément, code postal + ville, région, pays (affichage). */
export function formatAddress(a: Address) {
  return addressParts(a, countryName(a.country));
}

/** Même adresse, pays en français : la forme envoyée à notre équipe (jamais traduite). */
export function formatAddressForTeam(a: Address) {
  return addressParts(a, countryNameFr(a.country));
}

/** « 2026-11-18 » → « 18 novembre 2026 ». */
export function formatDay(iso: string) {
  const [y, m, d] = iso.split('-').map((part) => parseInt(part, 10));
  if (!y || !m || !d) return '';
  return tNow().misc.day(d, monthNames()[m - 1], y);
}

/** Durée d'une vidéo : 8 → « 0:08 ». */
export const formatDuration = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.round(seconds % 60)).padStart(2, '0')}`;

// Accord en français : le nom de l'unité vient du catalogue (en français).
const FEMININE = new Set(['pièce', 'botte', 'barquette', 'tête']);

/**
 * Message d'ajout : « Raisin blanc, 500 g ajouté au panier », « Kaki, 2 pièces ajoutées au
 * panier », ou « … à votre demande » pour un professionnel.
 */
export function addedMessage(p: Product, qty: number, pro: boolean) {
  const feminine = p.unit !== 'kg' && FEMININE.has(p.noun[0]);
  const plural = p.unit !== 'kg' && qty > 1;
  return tNow().cart.added(`${nameWithMode(p)}, ${qtyLabel(p, qty)}`, feminine, plural, pro);
}

/** Ligne d'une demande, en deux parties : nom (et mode ou emballage), quantité (et prix à confirmer). */
export function requestLineParts(l: OrderLine, fallbackName: string): [string, string] {
  const t = tNow();
  const name = l.name ?? fallbackName;
  const head = l.mode ? `${name} · ${modeWord(l.mode)}` : l.format ? `${name} · ${l.format}` : name;
  // Quantité telle qu'enregistrée à la commande (particuliers) ; sinon règles pro.
  const quantity =
    l.qtyText ??
    (l.unit === 'conteneur'
      ? `${t.misc.containers(l.qty)}${l.kg ? ` (${kgText(l.kg)})` : ''}`
      : kgText(l.qty));
  return [head, `${quantity}${l.priced === false ? ` · ${t.pro.request.priceToConfirm}` : ''}`];
}

/** Ligne d'une demande professionnelle, telle qu'elle a été envoyée : « Mangue · avion — 1 000 kg ». */
export function requestLineText(l: OrderLine, fallbackName: string) {
  const [head, quantity] = requestLineParts(l, fallbackName);
  return `${head} — ${quantity}`;
}

/** Règles de quantité des professionnels, en une ligne, d'après le catalogue. */
export function proRulesText(rules: QuantityRules, modes: boolean) {
  const t = tNow().misc;
  if (!modes) return t.rulesStandard(kgText(rules.standard.minKg));
  return t.rulesModes(kgText(rules.avion.minKg), t.containers(rules.bateau.minContainers));
}

/** Ce qui est déjà dans le panier (ou la demande) pour un produit : libellé de sa carte. */
export function inCartLabel(p: Product, cart: Record<string, number>) {
  const lines = (p.offers ?? [p]).filter((l) => (cart[l.id] ?? 0) > 0);
  // Lignes « produit + emballage » : le produit initial et chaque emballage ont leur ligne.
  const packKeys = p.offers
    ? []
    : Object.keys(cart).filter((k) => k.startsWith(`${p.id}:`) && cart[k] > 0);
  if (lines.length === 0 && packKeys.length === 0) return null;
  const head = p.pro ? tNow().misc.inRequest : tNow().misc.inCart;
  const total = lines.length + packKeys.length;
  if (total > 1) return `${head} · ${tNow().misc.lines(total)}`;
  if (packKeys.length === 1) {
    const key = packKeys[0];
    const label = key.split(':')[1].replace('-', ' ');
    return `${head} · ${cart[key]} × ${label}`;
  }
  const l = lines[0];
  return `${head} · ${qtyLabel(l, cart[l.id])}${l.mode ? ` ${modeWord(l.mode)}` : ''}`;
}

// ───────────── Emballages (formats)

/**
 * Emballage choisi par le client pour un produit. `null` : aucun emballage n'est
 * présélectionné ni choisi — c'est le produit initial (kilo ou pièce) qui s'applique.
 */
export function selectedFormat(p: Product, formats: Record<string, string>): ProductFormat | null {
  const id = formats[p.id];
  const found = id ? (p.formats ?? []).find((f) => f.id === id) : undefined;
  if (found) return found;
  // Produit emballé : jamais de « produit initial » ; l'emballage par défaut (le premier) est choisi.
  return p.packed ? ((p.formats ?? [])[0] ?? null) : null;
}

/** Contenu d'un ou plusieurs emballages : « 10 kg », « 1,5 kg », « 400 g ». */
export { contentsText } from './weight';

/**
 * État de diffusion d'une annonce : affichée seulement si l'équipe l'a activée ET si la
 * date courante est dans sa période de diffusion (bornes absentes = pas de limite).
 */
export function campaignActive(c: Campaign, now = Date.now()): boolean {
  if (c.enabled === false) return false;
  if (c.startsAt) {
    const t = Date.parse(c.startsAt);
    if (Number.isFinite(t) && now < t) return false;
  }
  if (c.endsAt) {
    const t = Date.parse(c.endsAt);
    if (Number.isFinite(t) && now > t) return false;
  }
  return true;
}
