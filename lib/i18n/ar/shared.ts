import type { Dict } from '../fr';
/** Pluriel arabe : 1, 2, 3 à 10, 11 et plus. */
const pl = (n: number, one: string, two: string, few: string, many: string) => {
  const k = new Intl.PluralRules('ar').select(n);
  return k === 'one' ? one : k === 'two' ? two : k === 'few' ? few : many;
};
export const shared: Dict['shared'] = {
  theme: { blackfriday: 'الجمعة السوداء', fetes: 'أعياد نهاية العام', ramadan: 'رمضان والتباسكي', promo: 'عرض خاص' },
  noEnd: 'بدون تاريخ انتهاء',
  ended: 'انتهى',
  leftDays: (d, h) => `${d} ي ${h} س`,
  leftHours: (h, m) => `${h} س ${m} د`,
  leftMinutes: (m) => `${m} د`,
  still: (left) => `متبقٍّ ${left}`,
  gift: 'هدية',
  freeShipping: 'توصيل مجاني',
  discountAll: (tag) => `${tag} على كل المنتجات`,
  discountSome: (tag) => `${tag} على منتجات مختارة`,
  fromAmount: (amount) => `عند الشراء بـ ${amount} أو أكثر`,
  fromItems: (n, s) => `عند شراء ${s} ${pl(n, 'منتج', 'منتجين', 'منتجات', 'منتجًا')} أو أكثر`,
  thenFreeShipping: (from) => `${from}، يصبح التوصيل مجانيًا`,
  thenGift: (from, gift) => `${from}: ${gift}`,
  giftOffered: (n, what) => `${n > 1 ? `${n} × ` : ''}${what} هدية`,
  giftWon: (gift) => `حصلت على هدية: ${gift}`,
  items: (n, s) => `${s} ${pl(n, 'منتج', 'منتجين', 'منتجات', 'منتجًا')}`,
  leftForFreeShipping: (left) => `تبقّى ${left} فقط للتوصيل المجاني`,
  leftForGift: (left, gift) => `تبقّى ${left} فقط: ${gift}`,
  unit: {
    piece: (n) => pl(n, 'قطعة', 'قطعتان', 'قطع', 'قطعة'),
    sachet: (n) => pl(n, 'كيس', 'كيسان', 'أكياس', 'كيسًا'),
    pot: (n) => pl(n, 'برطمان', 'برطمانان', 'برطمانات', 'برطمانًا'),
    bouteille: (n) => pl(n, 'زجاجة', 'زجاجتان', 'زجاجات', 'زجاجة'),
    botte: (n) => pl(n, 'حزمة', 'حزمتان', 'حزم', 'حزمة'),
  },
  perKg: 'للكيلوغرام',
  zone: { sn: 'السنغال', ao: 'غرب أفريقيا', af: 'أفريقيا', eu: 'أوروبا', na: 'أمريكا الشمالية', monde: 'بقية العالم' },
  today: 'اليوم',
  yesterday: 'أمس',
  justNow: 'الآن',
  minutesAgo: (m) => `منذ ${m} د`,
  hoursAgo: (h) => `منذ ${h} س`,
};
