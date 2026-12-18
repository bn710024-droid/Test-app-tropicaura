import type { Dict } from '../fr';

const plural = (n: number) => new Intl.PluralRules('ar').select(n);
const by = (mode: string) => (mode === 'avion' ? ' بالشحن الجوي' : mode === 'bateau' ? ' بالشحن البحري' : '');

export const product: Dict['product'] = {
  favAdded: 'أُضيف إلى مفضلتك',
  favRemoved: 'أُزيل من مفضلتك',
  addFavoriteOf: (name: string) => `إضافة ${name} إلى المفضلة`,
  removeFavoriteOf: (name: string) => `إزالة ${name} من المفضلة`,
  seeCart: 'عرض السلة',
  seeRequest: 'عرض طلب العرض',
  openCart: 'فتح السلة',
  openRequest: 'فتح طلب العرض الجاري',

  mode: { avion: 'شحن جوي', bateau: 'شحن بحري' },
  modeTitle: { avion: 'جوي', bateau: 'بحري' },
  modeBy: { avion: 'بالشحن الجوي', bateau: 'بالشحن البحري' },

  prevOf: (name: string) => `المنتج السابق: ${name}`,
  nextOf: (name: string) => `المنتج التالي: ${name}`,
  pager: (i: number, n: number) => `المنتج ${i} من ${n}. اسحب لاكتشاف المنتجات الأخرى.`,
  proPager: (i: number, n: number) => `المنتج ${i} من ${n} · اسحب للاكتشاف`,
  otherProducts: 'منتجات أخرى',
  sameAisle: 'في القسم نفسه',

  bio: 'عضوي',
  rating: (value: string, n: number) => `التقييم ${value} من 5، ${n} ${plural(n) === 'few' ? 'تقييمات' : 'تقييم'}`,
  reviews: (n: number) => {
    const p = plural(n);
    if (p === 'one') return 'تقييم واحد';
    if (p === 'two') return 'تقييمان';
    if (p === 'few') return `${n} تقييمات`;
    return `${n} تقييم`;
  },
  contains: (weight: string) => `يحتوي على ${weight}`,
  inBox: 'في الصندوق',
  offerOf: (name: string) => `عرض ${name}`,
  ownPrice: 'سعر العرض',
  rightNow: 'حاليًا',
  contentsLine: (per: string, noun: string, total: string) => `المحتوى: ${per} لكل ${noun} · المحتوى الإجمالي ${total}`,
  season: 'الموسم',
  seasonStatus: {
    allYear: 'متوفر طوال العام',
    inSeason: 'في ذروة الموسم',
    backIn: (month: string) => `يعود في ${month}`,
  },
  outOfSeason: (month: string) =>
    `ليس في ذروة موسمه في ${month}: يكون المذاق والسعر في أفضل حالاتهما خلال الأشهر الملوّنة أعلاه.`,
  seasonMonths: (months: string) => `أشهر الموسم: ${months}`,
  allYearLower: 'طوال العام',

  maxReached: 'بلغت الكمية القصوى لهذا المنتج',
  formatNoPrice: 'لم يُحدَّد سعر هذه العبوة بعد: سيؤكده لك فريقنا.',
  productNoPrice: 'لم يُحدَّد سعر هذا المنتج بعد: سيتوفر قريبًا.',
  quantity: 'الكمية',
  quantityBy: (mode: string) => `الكمية · ${mode}`,
  containersBy: (mode: string) => `الحاويات · ${mode}`,
  quantityOf: (noun: string) => `الكمية · ${noun}`,
  total: 'الإجمالي',
  add: 'أضف',
  added: 'أُضيف',
  addA11y: (qty: string, mode: string, pro: boolean, total: string) =>
    `إضافة ${qty}${by(mode)} إلى ${pro ? 'طلب العرض' : 'السلة'}، ${total || 'السعر بانتظار التأكيد'}`,

  card: {
    hint: 'يفتح صفحة المنتج',
    byModes: (air: boolean, sea: boolean) => (air && sea ? 'بالشحن الجوي أو البحري' : air ? 'بالشحن الجوي' : 'بالشحن البحري'),
    chooseModes: (name: string) => `اختر الشحن الجوي أو البحري لـ${name}`,
    addA11y: (qty: string, name: string, mode: string, pro: boolean) =>
      `إضافة ${qty} من ${name}${by(mode)} إلى ${pro ? 'طلب العرض' : 'السلة'}`,
  },

  formats: {
    title: 'اختر العبوة',
    available: (name: string) => `العبوات المتاحة لـ${name}`,
    initial: 'المنتج الأصلي',
    priceToComplete: 'السعر قيد الإكمال',
    pricePer: (price: string, noun: string) => `${price} لكل ${noun}`,
    perKg: ' / كغ',
    demoNote: 'عبوات وأسعار للعرض التوضيحي: ستُستبدل ببيانات الكتالوج الفعلي.',
  },

  offer: {
    title: 'العرض المهني',
    standard: 'عادي',
    transport: (mode: string, onRequest: boolean) =>
      `${mode === 'avion' ? 'الشحن الجوي' : mode === 'bateau' ? 'الشحن البحري' : 'النقل العادي'}${onRequest ? '، السعر عند الطلب' : ''}`,
    minStep: (min: string, step: string) => `الحد الأدنى ${min}، ثم بشرائح من ${step}.`,
    min: (min: string) => `الحد الأدنى ${min}.`,
    perContainer: (kg: string) => `${kg} لكل حاوية`,
    perContainerRef: (kg: string, ref: string) => `${kg} لكل حاوية (المرجع ${ref})`,
    noContainerWeight: 'وزن الحاوية غير محدد',
    minWeight: (min: string, weight: string) => `الحد الأدنى ${min} · ${weight}.`,
    missingWeight: 'وزن الحاوية غير محدد لهذا العرض، لذا يتعذّر حساب الإجمالي. سيؤكده لك فريقنا.',
    missingPrice: 'لم يُعلَن سعر هذا العرض. يمكنك إرسال طلبك وسيخبرك فريقنا بالسعر.',
    containerPrice: (price: string, kg: string) => `أي ${price} للحاوية سعة ${kg}.`,
    containerCount: 'عدد الحاويات',
    choose: (qty: string) => `اختيار ${qty}`,
    otherNumber: 'عدد آخر',
    otherQuantity: 'كمية أخرى',
    typeContainers: 'أدخل عددًا آخر من الحاويات',
    typeKg: 'أدخل كمية أخرى بالكيلوغرام',
    containersUnit: 'حاويات',
    confirmTyped: 'تأكيد الكمية المُدخلة',
    ok: 'موافق',
    yourChoice: 'اختيارك',
    totalOf: (incoterm: string) => `الإجمالي ${incoterm}`,
    inRequest: (qty: string) => `موجود بالفعل في طلبك: ${qty}.`,
    noPayment: 'لا دفع هنا. بعد إرسال طلبك، سنراسلك عبر WhatsApp.',
  },

  containers: (n: string, count: number) => {
    const p = plural(count);
    if (p === 'one') return 'حاوية واحدة';
    if (p === 'two') return 'حاويتان';
    if (p === 'few') return `${n} حاويات`;
    return `${n} حاوية`;
  },
  check: {
    zeroKg: (current: string) => `أدخل عددًا من الكيلوغرامات أكبر من صفر. تبقى الكمية ${current}.`,
    zeroContainers: (current: string) => `أدخل عددًا من الحاويات أكبر من صفر. تبقى الكمية ${current}.`,
    belowMin: (mode: string, min: string) => `الحد الأدنى${by(mode)} هو ${min}: رُفعت الكمية إلى ${min}.`,
    aboveMax: (max: string) =>
      `يقبل التطبيق حتى ${max} في السطر الواحد: خُفّضت الكمية إلى ${max}. إن أردت المزيد، فاذكر ذلك في تفاصيل طلبك.`,
    notStep: (typed: string, step: string, qty: string) => `${typed} ليست من مضاعفات ${step}: قُرّبت الكمية إلى ${qty}.`,
    wholeContainer: (qty: string) => `لا يمكن تقسيم الحاوية: قُرّبت الكمية إلى ${qty}.`,
  },
};
