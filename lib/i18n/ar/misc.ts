import type { Dict } from '../fr';

const plural = (n: number, f: { one: string; two: string; few: string; many: string }) =>
  n === 1 ? f.one : n === 2 ? f.two : n % 100 >= 3 && n % 100 <= 10 ? f.few : f.many;

export const misc: Dict['misc'] = {
  inMonth: (month: string) => `في ${month}`,
  fromMonth: (month: string) => `ابتداءً من ${month}`,
  dateTime: (day: number, month: string, hh: string, mm: string) => `${day} ${month} · ${hh}:${mm}`,
  day: (day: number, month: string, year: number) => `${day} ${month} ${year}`,
  perKg: 'للكيلوغرام',
  priceToConfirm: 'السعر قيد التأكيد',
  containers: (n: number) => plural(n, { one: 'حاوية واحدة', two: 'حاويتان', few: `${n} حاويات`, many: `${n} حاوية` }),
  rulesStandard: (min: string) => `الحد الأدنى ${min} لكل منتج`,
  rulesModes: (air: string, sea: string) => `شحن جوي ابتداءً من ${air} · شحن بحري ابتداءً من ${sea}`,
  inRequest: 'طلب عرض',
  inCart: 'في السلة',
  lines: (n: number) => plural(n, { one: 'بند واحد', two: 'بندان', few: `${n} بنود`, many: `${n} بندًا` }),
  store: {
    noAccount: 'لا يوجد حساب مطابق على هذا الجهاز. تحقّق من البيانات المُدخلة أو أنشئ حسابك.',
    noSession: 'لا يوجد حساب مفتوح.',
    clash: 'هذا البريد الإلكتروني أو هذا الرقم مستخدم بالفعل في حساب آخر.',
    countryChanged: 'تغيّر بلدك: أُفرغت سلتك، والأسعار الآن هي أسعار منطقتك الجديدة.',
  },
};
