import type { Dict } from '../fr';

/** Pluriel arabe (règle CLDR écrite à la main : les téléphones n'ont pas toujours Intl.PluralRules). */
const plural = (n: number, f: { one: string; two: string; few: string; many: string }) =>
  n === 1 ? f.one : n === 2 ? f.two : n % 100 >= 3 && n % 100 <= 10 ? f.few : f.many;

export const cart: Dict['cart'] = {
  titleTop: 'سلة',
  titleAccent: 'مشترياتي',
  ready: (n: number) =>
    plural(n, { one: 'منتج واحد جاهز للانطلاق', two: 'منتجان جاهزان للانطلاق', few: `${n} منتجات جاهزة للانطلاق`, many: `${n} منتجًا جاهزًا للانطلاق` }),
  removed: (name: string) => `أُزيل ${name} من السلة`,
  undo: 'تراجع',
  seeProduct: (name: string) => `عرض بطاقة ${name}`,
  lineLabel: (name: string, pack: string, total: string) => `${name}${pack ? `، العبوة ${pack}` : ''}، ${total}. عرض البطاقة`,
  subtotal: 'المجموع الفرعي',
  subtotalIn: (currency: string) => `المجموع الفرعي · ${currency}`,
  transportNext: 'مع النقل أو بدونه: تختار ذلك في الخطوة التالية.',
  teamSees: 'يستطيع فريقنا رؤية سلتك لمساعدتك على إتمام طلبك.',
  order: 'اطلب الآن',
  severalCurrencies: 'عدة عملات',
  emptyTitle: 'سلتك فارغة',
  emptyBody: 'مانجو مجففة، مسحوق الباوباب، أزهار الكركديه: ابدأ بما يروق لك.',
  emptyCta: 'تصفّح المعروضات',
  stepper: { remove: 'إزالة من السلة', decrease: 'إنقاص الكمية', increase: 'زيادة الكمية' },
  added: (what: string, _feminine: boolean, _plural: boolean, pro: boolean) => `${what}: أُضيف إلى ${pro ? 'طلب العرض' : 'السلة'}`,
};
