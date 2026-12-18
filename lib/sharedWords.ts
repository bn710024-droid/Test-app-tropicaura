/**
 * Textes des promotions, des box et des notifications dans la langue du client.
 * `promotions.js`, `box.js` et `inbox.js` sont communs avec la tour et l'application (en français) :
 * l'application garde leurs calculs et remplace seulement leurs phrases par celles-ci.
 */
import { tNow, localeNow } from './i18n';
import { PROMO_THEMES, thresholdOf, type Promo, type PromoProgress } from './promotions';
import { BOX_UNITS, type BoxItem } from './box';
import { momentOf, type Box, type InboxItem, type InboxDay } from './inbox';

const num = (n: number) => new Intl.NumberFormat(localeNow(), { maximumFractionDigits: 2 }).format(n);
const two = (n: number) => String(n).padStart(2, '0');

/** Thème d'une promotion, avec son nom traduit. */
export function themeOf(id?: string | null) {
  const key = (id && id in PROMO_THEMES ? id : 'promo') as keyof typeof PROMO_THEMES;
  return { ...PROMO_THEMES[key], label: tNow().shared.theme[key] };
}

export function leftText(endsAt: string | null | undefined, now = Date.now()) {
  const w = tNow().shared;
  if (!endsAt) return w.noEnd;
  const end = Date.parse(endsAt);
  const ms = (Number.isFinite(end) ? end : now) - now;
  if (ms <= 0) return w.ended;
  const min = Math.ceil(ms / 60000);
  if (min >= 1440) return w.leftDays(Math.floor(min / 1440), two(Math.floor((min % 1440) / 60)));
  if (min >= 60) return w.leftHours(Math.floor(min / 60), two(min % 60));
  return w.leftMinutes(min);
}

export const remaining = (p: Pick<Promo, 'endsAt'>, now = Date.now()) => (p.endsAt ? tNow().shared.still(leftText(p.endsAt, now)) : null);

export function promoTag(p: Promo) {
  if (p.kind === 'remise') return `−${num(p.percent ?? 0)} %`;
  return p.kind === 'cadeau' ? tNow().shared.gift : tNow().shared.freeShipping;
}

type Gift = { qty: number; name: string; label?: string | null };
export const giftText = (g: Gift) => tNow().shared.giftOffered(g.qty, `${g.name}${g.label ? ` (${g.label})` : ''}`);

type Money = (n: number, currency: string) => string;
export function promoRule(p: Promo, currency: string, money: Money): string | null {
  const w = tNow().shared;
  if (p.kind === 'remise') return p.scope?.mode === 'tout' ? w.discountAll(promoTag(p)) : w.discountSome(promoTag(p));
  const goal = thresholdOf(p, currency);
  if (!goal) return null;
  const from = goal.unit === 'montant' ? w.fromAmount(money(goal.target, currency)) : w.fromItems(goal.target, num(goal.target));
  return p.kind === 'livraison' ? w.thenFreeShipping(from) : w.thenGift(from, giftText(p.gift as Gift));
}

export function progressText(x: PromoProgress, currency: string, money: Money) {
  const w = tNow().shared;
  const gift = x.promo.kind === 'livraison' ? '' : giftText(x.promo.gift as Gift);
  if (x.reached) return x.promo.kind === 'livraison' ? w.freeShipping : w.giftWon(gift);
  const left = x.unit === 'montant' ? money(x.left, currency) : w.items(x.left, num(x.left));
  return x.promo.kind === 'livraison' ? w.leftForFreeShipping(left) : w.leftForGift(left, gift);
}

/** Quantité d'un produit de la box : « 2 sachets », « 500 g ». */
export function boxAmount(item: Pick<BoxItem, 'amount' | 'unit'>) {
  const units = tNow().shared.unit;
  const key = (item.unit in units ? item.unit : item.unit === 'kg' || item.unit === 'g' ? item.unit : 'piece') as string;
  const word = key === 'kg' || key === 'g' ? key : units[key as keyof typeof units](item.amount);
  return `${num(item.amount)} ${word}`;
}

export function boxWeight(items: Pick<BoxItem, 'amount' | 'unit'>[] | null | undefined) {
  let grams = 0;
  for (const i of items ?? []) {
    const per = (BOX_UNITS as Record<string, [string, string, number | null]>)[i.unit]?.[2];
    if (!per) return null;
    grams += i.amount * per;
  }
  return grams > 0 ? (grams >= 1000 ? `${num(grams / 1000)} kg` : `${num(grams)} g`) : null;
}

const dayKey = (t: number) => new Date(t).toDateString();

export function dayLabel(at: number, now = Date.now()) {
  const w = tNow().shared;
  if (dayKey(at) === dayKey(now)) return w.today;
  const before = new Date(now);
  before.setDate(before.getDate() - 1);
  if (dayKey(at) === dayKey(before.getTime())) return w.yesterday;
  const d = new Date(at);
  const sameYear = d.getFullYear() === new Date(now).getFullYear();
  const text = d.toLocaleDateString(localeNow(), { weekday: 'long', day: 'numeric', month: 'long', ...(sameYear ? null : { year: 'numeric' }) });
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Du plus récent au plus ancien, rangés par jour. */
export function byDay<T extends InboxItem>(items: T[], box: Box, now = Date.now()): InboxDay<T>[] {
  const list = items.map((item) => ({ item, at: momentOf(item, box, now) })).sort((a, b) => b.at - a.at);
  const days: InboxDay<T>[] = [];
  for (const x of list) {
    const key = dayKey(x.at);
    const last = days.at(-1);
    if (last?.key === key) last.rows.push(x);
    else days.push({ key, label: dayLabel(x.at, now), rows: [x] });
  }
  return days;
}

export function timeLabel(item: InboxItem, at: number, now = Date.now()) {
  if (item.dayOnly && at === item.at) return '';
  const w = tNow().shared;
  const min = Math.floor((now - at) / 60_000);
  if (dayKey(at) === dayKey(now)) return min < 1 ? w.justNow : min < 60 ? w.minutesAgo(min) : w.hoursAgo(Math.floor(min / 60));
  return new Date(at).toLocaleTimeString(localeNow(), { hour: '2-digit', minute: '2-digit' });
}

/** Nom d'une zone de transport (repérée par son id) ; zone inconnue : le nom donné. */
export function zoneName(z: { id?: string; zone?: string; label: string }) {
  const names = tNow().shared.zone as Record<string, string>;
  return names[z.id ?? z.zone ?? ''] ?? z.label;
}

/** « le kg » enregistré dans le catalogue, dit dans la langue du client ; un autre libellé reste tel quel. */
export const unitLabelOf = (label: string) => (label === 'le kg' ? tNow().shared.perKg : label);

/** Nom réglé par l'équipe ; resté celui par défaut (en français) : celui de la langue du client. */
export const teamOr = (label: string | undefined, frDefault: string, own: string) => (!label || label === frDefault ? own : label);
