import type { Dict } from '../fr';

const plural = (n: number) => new Intl.PluralRules('ar').select(n);

export const videos: Dict['videos'] = {
  videos: 'الفيديوهات',
  photos: 'الصور',
  feedLabel: 'شريط الفيديوهات',
  all: 'الكل',
  topics: { recolte: 'الحصاد', recette: 'الوصفات', coulisses: 'خلف الكواليس' },
  removeFilter: (label: string) => `مرشّح ${label}، إزالة`,
  searchAndFilter: 'البحث في الفيديوهات وتصفيتها',
  comments: 'التعليقات',
  inThisVideo: 'في هذا الفيديو',
  backToVideo: 'العودة إلى الفيديو',
  noneYet: 'لا توجد فيديوهات بعد',
  noneIn: (topic: string) => `لا توجد فيديوهات في ${topic} بعد`,
  noneBody: 'ستظهر هنا الفيديوهات التي ينشرها فريقنا.',
  seeAll: 'عرض كل الفيديوهات',
  teamVideos: 'فيديوهات فريقنا',
  allSeen: 'شاهدت كل شيء',
  moreSoon: 'فيديوهات جديدة قريبًا.',
  endOf: (topic: string) => `هذا كل ما في ${topic}. فيديوهات أخرى بانتظارك.`,
  restart: 'إعادة المشاهدة من البداية',
  play: (title: string) => `تشغيل الفيديو: ${title}`,
  pause: (title: string) => `إيقاف الفيديو مؤقتًا: ${title}`,
  cannotPlay: 'تعذّر التشغيل',
  loadFailed: 'لم يُحمَّل الفيديو. تحقّق من اتصالك ثم أعد المحاولة.',
  retry: 'أعد المحاولة',
  unlike: 'إلغاء إعجابي',
  likeVideo: 'أعجبني هذا الفيديو',
  commentsCount: (n: number) => `التعليقات، ${n}`,
  commentFirst: 'التعليقات، اكتب أول تعليق',
  share: 'مشاركة هذا الفيديو (WhatsApp، تطبيقات أخرى)',
  unmute: 'تشغيل الصوت',
  mute: 'كتم الصوت',
  more: 'المزيد',
  seeProducts: (n: number) => `عرض منتجات الفيديو (${n})`,
  seeProduct: (name: string) => `عرض ${name}`,
  andMore: (n: number) => {
    const p = plural(n);
    if (p === 'one') return 'ومنتج آخر';
    if (p === 'two') return 'ومنتجان آخران';
    if (p === 'few') return `و${n} منتجات أخرى`;
    return `و${n} منتجًا آخر`;
  },
  see: 'عرض',
  swipePhotos: (n: number) => `${n} صور. اسحب جانبًا لمشاهدتها.`,
  photoOf: (i: number, n: number) => `الصورة ${i} من ${n}`,
  likePost: 'أعجبني هذا المنشور',
  like: 'إعجاب',
  commentPost: 'التعليق على هذا المنشور',
  comment: 'تعليق',
  teamPhotos: 'صور فريقنا',
  firstTitle: 'كن أول من يعلّق',
  firstText: 'سؤال أو فكرة وصفة؟ الفريق يقرأ كل شيء.',
  you: 'أنت',
  sentToTeam: ' · أُرسل إلى الفريق',
  deleteComment: (text: string) => `حذف تعليقي: ${text}`,
  addComment: 'أضف تعليقًا…',
  yourComment: 'تعليقك',
  sendComment: 'إرسال التعليق',
  moderation: (first: string) =>
    first
      ? `يقرأ فريقنا كل تعليق قبل نشره، موقّعًا باسمك الأول (${first}).`
      : 'يقرأ فريقنا كل تعليق قبل نشره، موقّعًا باسمك الأول.',
  searchPlaceholder: 'مانجو، وصفة، تجفيف…',
  searchLabel: 'البحث عن فيديو',
  clearSearch: 'مسح البحث',
  closeSearch: 'إغلاق البحث',
  category: 'الفئة',
  noneHere: 'لا توجد فيديوهات هنا بعد',
  tryOther: 'جرّب كلمة أخرى.',
  nextSoon: 'الفيديوهات القادمة قريبًا.',
  untitled: 'فيديو',
  client: 'عميل',
  demo: {
    'mangue-campagne': {
      title: 'مانجو السنغال: الموسم يقترب',
      description: 'صنفا كنت وكيت، يُقطفان من مايو إلى أكتوبر. موعدنا في مايو.',
    },
    commander: {
      title: 'الطلب في ثلاث خطوات',
      description: 'اختر منتجاتك، وحدّد وسيلة النقل، وتابع طلبك.',
    },
    'pro-exw-fob': {
      title: 'EXW أو FOB: الخيار لك',
      description: 'سعرا المساحة المهنية، ابتداءً من 500 كغ لكل منتج.',
    },
    'melon-campagne': {
      title: 'شمام السنغال: ذروة الحصاد ابتداءً من فبراير',
      description: 'يمتد موسم الشمام من فبراير إلى مايو.',
    },
  },
};
