import type { Dict } from '../fr';

const plural = (n: number) => new Intl.PluralRules('ar').select(n);

export const home: Dict['home'] = {
  loading: 'نُجهّز البسطة…',
  follow: 'تتبّع',
  tabs: {
    market: 'السوق',
    videos: 'الفيديوهات',
    cart: 'السلة',
    requests: 'طلبات العروض',
    orders: 'الطلبات',
    tracking: 'المتابعة',
    profile: 'الملف الشخصي',
  },
  badge: {
    items: (n: number) => {
      const p = plural(n);
      if (p === 'one') return 'منتج واحد';
      if (p === 'two') return 'منتجان';
      if (p === 'few') return `${n} منتجات`;
      return `${n} منتج`;
    },
    newVideos: (n: number) => {
      const p = plural(n);
      if (p === 'one') return 'فيديو جديد واحد';
      if (p === 'two') return 'فيديوهان جديدان';
      if (p === 'few') return `${n} فيديوهات جديدة`;
      return `${n} فيديو جديد`;
    },
    unread: (n: number) => (plural(n) === 'one' ? 'إشعار واحد غير مقروء' : `${n} غير مقروءة`),
  },
  desktop: {
    homeLabel: 'تروبيكاورا، العودة إلى السوق',
    strap: 'فواكه وخضروات',
    account: (name: string, pro: boolean) => `حساب ${name} ${pro ? 'المهني' : 'الشخصي'}. فتح الملف الشخصي`,
    pro: 'مهني',
    retail: 'فرد',
    origin: 'السنغال · أفريقيا · دولي',
  },
  poster: 'السوق',
  favorites: 'المفضلة',
  onSale: 'عروض',
  results: 'النتائج',
  proCatalog: 'الكتالوج المهني',
  wholeStall: 'البسطة كاملة',
  inSeasonIn: (month: string) => `منتجات الموسم في ${month}`,
  myFavorites: 'مفضلتي',
  searchLong: 'مانجو، شمام، السنغال…',
  searchShort: 'مانجو، شمام…',
  searchLabel: 'ابحث عن فاكهة أو خضار',
  clearSearch: 'مسح البحث',
  openSearch: 'فتح البحث',
  notifications: 'الإشعارات',
  aisle: (label: string) => `قسم ${label}`,
  wholesaleTitle: 'أسعار الجملة',
  rightNow: 'في هذا الموسم',
  productCount: (n: number) => {
    const p = plural(n);
    if (p === 'one') return 'منتج واحد';
    if (p === 'two') return 'منتجان';
    if (p === 'few') return `${n} منتجات`;
    return `${n} منتج`;
  },
  seasonCard: (product: string, price: string) => `${product}، في موسمه، ${price}`,
  noFavoritesTitle: 'لا توجد منتجات مفضلة بعد',
  nothingNamed: 'لا شيء بهذا الاسم',
  noMatch: (q: string) => `لا يوجد منتج يطابق «${q}». جرّب كلمة أخرى.`,
  noMatchInAisle: (q: string) => `لا يوجد منتج في هذا القسم يطابق «${q}». جرّب كلمة أخرى أو تصفّح البسطة كاملة.`,
  favoritesHint: 'المس القلب على أي منتج لتجده هنا.',
  emptyAisle: 'هذا القسم فارغ حاليًا.',
  seeWholeStall: 'عرض البسطة كاملة',
  categories: {
    tout: 'الكل',
    saison: 'منتجات الموسم',
    fruits: 'فواكه',
    legumes: 'خضروات',
    agrumes: 'حمضيات',
    rouges: 'فواكه حمراء',
    exotiques: 'فواكه استوائية',
    seches: 'مجففات',
    transformes: 'منتجات مصنّعة',
    aromates: 'أعشاب عطرية',
  },
  missing: {
    failed: 'لم يُرسَل طلبك. تحقّق من اتصالك ثم أعد المحاولة.',
    sending: 'جارٍ الإرسال…',
  },
  favoritesPage: {
    title: 'قائمة',
    accent: 'المفضلة',
    count: (n: number) => {
      const p = plural(n);
      if (p === 'one') return 'منتج واحد في متناول يدك';
      if (p === 'two') return 'منتجان في متناول يدك';
      if (p === 'few') return `${n} منتجات في متناول يدك`;
      return `${n} منتج في متناول يدك`;
    },
    close: 'إغلاق المفضلة',
    emptyBody: 'المس القلب على أي منتج لتجده هنا وتطلبه مجددًا بلمسة واحدة.',
    browseCatalog: 'تصفّح الكتالوج',
    browseStall: 'تصفّح البسطة',
  },
  hero: {
    announcement: 'إعلان',
    showCampaign: (i: number, n: number) => `عرض الحملة ${i} من ${n}`,
    prevCampaign: 'الحملة السابقة',
    nextCampaign: 'الحملة التالية',
    yourTable: 'مائدتك',
    seeOffer: 'عرض العرض',
    discover: 'اكتشف',
    campaignNow: 'الموسم جارٍ',
    campaignSoon: (month: string) => `موسم قادم · ابتداءً من ${month}`,
  },
  promo: {
    endedTitle: 'انتهى هذا العرض',
    endedBody: 'عادت الأسعار المعتادة. عروض أخرى في الطريق: تابع السوق.',
    backToMarket: 'العودة إلى السوق',
    giftNote: 'هدية واحدة لكل طلب، مرفقة بطردك.',
    promosExcluded: 'المنتجات المخفّضة مسبقًا لا تُحتسب.',
    productsOnOffer: 'المنتجات المشمولة بالعرض',
    productsThatCount: 'المنتجات المحتسبة',
    seeMyCart: 'عرض سلتي',
    limitedOffer: 'عرض لفترة محدودة',
    left: (time: string) => `متبقٍّ ${time}`,
    wasPrice: (price: string) => `بدلًا من ${price}`,
  },
  box: {
    endedTitle: 'هذا الصندوق لم يعد متاحًا',
    endedBody: 'صناديق أخرى في الطريق: تابع السوق.',
    inTheBox: 'في الصندوق',
    order: 'اطلب',
    itemOpen: (item: string) => `${item}. عرض صفحة المنتج`,
  },
};
