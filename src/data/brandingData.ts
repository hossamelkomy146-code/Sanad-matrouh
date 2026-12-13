import { HeroSlide, RestaurantPromoSlide } from '../types';
import { FEATURE_FLAGS } from '../utils/featureFlags';
import restPromoOffersImg from '../assets/images/restaurant_promo_offers_1795595728820.jpg';
import restPromoGrillsImg from '../assets/images/restaurant_promo_grills_1795595727354.jpg';
import restPromoCafeImg from '../assets/images/restaurant_promo_cafe_1795595728978.jpg';
import sanadBeachesPosterImg from '../assets/images/sanad_beaches_poster_1797165267913.jpg';

export type SanadServiceSlideAction =
  | 'sanad_car'
  | 'sanad_beaches'
  | 'sanad_roadside'
  | 'sanad_craftsman'
  | 'sanad_delivery'
  | 'sanad_clinic'
  | 'sanad_occasions'
  | 'sanad_moving'
  | 'sanad_water'
  | 'sanad_car_sales'
  | 'sanad_lost_found'
  | 'sanad_apartments'
  | 'sanad_home_care'
  | 'sanad_cleaning'
  | 'sanad_laundry'
  | 'matrouh_virginia'
  | 'matrouh_nasr'
  | 'halawany_sweets'
  | 'salary_installment'
  | 'store'
  | 'sanad_cash'
  | 'gameya';

export interface HeroBanner {
  id: string;
  serviceAction: SanadServiceSlideAction;
  shortLabel: string;
  kicker: string;
  title: string;
  subtitle: string;
  highlights: string[];
  ctaLabel: string;
  imageUrl: string;
  accentHex: string;
  accentHoverHex: string;
  surfaceTintClass: string;
  fallbackGradient: string;
}

export const SANAD_LOGO_URL = '/sanad-logo-v2.png';

export const LEGACY_DEFAULT_HERO_IMAGE_URLS = new Set<string>([
  '/assets/aistudio/1795509297695_a2940f11.jpg',
  '/assets/aistudio/1795509667449_d3e45998.jpg',
  '/assets/aistudio/1795509394927_08fc381e.jpg',
  '/assets/aistudio/1795509341792_8fb693a3.jpg',
]);

export function isLegacyDefaultOnlySlides(slides: Array<{ imageUrl: string }>): boolean {
  return slides.length > 0 && slides.every((s) => LEGACY_DEFAULT_HERO_IMAGE_URLS.has(s.imageUrl));
}

export const NEW_FEATURED_HERO_SLIDE_IDS = new Set<string>([
  'featured-virginia-matrouh',
  'featured-nasr-roastery',
  'featured-halawany-blaban-konafa',
  'featured-sanad-fast-shopping',
  'featured-sanad-beaches',
  'service-sanad-apartments',
  'service-sanad-cleaning',
  'service-sanad-moving-pro',
  'service-sanad-lost-found',
  'service-sanad-water',
  'service-sanad-car-sales',
  'service-sanad-moving',
]);

export function mergeActiveHeroSlides(firestoreSlides: HeroSlide[]): HeroSlide[] | undefined {
  if (firestoreSlides.length === 0 || isLegacyDefaultOnlySlides(firestoreSlides)) {
    return undefined;
  }
  const existingIds = new Set(firestoreSlides.map((s) => s.id));
  const existingUrls = new Set(firestoreSlides.map((s) => s.imageUrl));
  const missingNewSlides: HeroSlide[] = HERO_BANNERS.filter(
    (b) =>
      NEW_FEATURED_HERO_SLIDE_IDS.has(b.id) &&
      !existingIds.has(b.id) &&
      !existingUrls.has(b.imageUrl)
  ).map((b, idx) => ({
    id: b.id,
    shortLabel: b.shortLabel,
    title: b.title,
    kicker: b.kicker,
    ctaLabel: b.ctaLabel,
    imageUrl: b.imageUrl,
    serviceAction: b.serviceAction,
    accentHex: b.accentHex,
    sortOrder: idx + 1,
    active: true,
  }));

  const activeFirestoreSlides = firestoreSlides.filter(
    (s) =>
      s.active &&
      (FEATURE_FLAGS.sanadCash || s.serviceAction !== 'sanad_cash') &&
      (FEATURE_FLAGS.sanadGameya || s.serviceAction !== 'gameya')
  );
  const halawanySlide = missingNewSlides.find((s) => s.id === 'featured-halawany-blaban-konafa');
  const beachesSlide = missingNewSlides.find((s) => s.id === 'featured-sanad-beaches');
  const otherMissingSlides = missingNewSlides.filter(
    (s) => s.id !== 'featured-halawany-blaban-konafa' && s.id !== 'featured-sanad-beaches'
  );
  const combined = [...otherMissingSlides, ...activeFirestoreSlides];

  if (halawanySlide) {
    const nasrIdx = combined.findIndex(
      (s) => s.id === 'featured-nasr-roastery' || s.serviceAction === 'matrouh_nasr'
    );
    const virginiaIdx = combined.findIndex(
      (s) => s.id === 'featured-virginia-matrouh' || s.serviceAction === 'matrouh_virginia'
    );
    const insertAfterIdx = Math.max(nasrIdx, virginiaIdx);
    if (insertAfterIdx >= 0) {
      combined.splice(insertAfterIdx + 1, 0, halawanySlide);
    } else {
      combined.unshift(halawanySlide);
    }
  }

  if (beachesSlide) {
    // Always place Sanad Beaches poster as the 5th slide (index 4)
    const targetIdx = Math.min(4, combined.length);
    combined.splice(targetIdx, 0, beachesSlide);
  }

  return combined;
}

export const HERO_BANNERS: HeroBanner[] = [
  {
    id: 'featured-virginia-matrouh',
    serviceAction: 'matrouh_virginia',
    shortLabel: 'فيرجينيا مطروح',
    kicker: 'سند وفرتلك جميع منتجات فيرجينيا الأصلية · زيت زيتون بكر، عسل، تمور وشاي زردة بدوي',
    title: 'فيرجينيا جودة تستحقها — سند وفرتلك جميع منتجات فيرجينيا',
    subtitle:
      'تسوّق أكثر من 100 منتج طبيعي أصلي من فيرجينيا مطروح من الطبيعة إلى مائدتكم مع توصيل سريع حتى باب بيتك.',
    highlights: ['زيت زيتون بكر ممتاز', 'عسل وتمور طبيعية', 'توصيل فوري من سند'],
    ctaLabel: 'تسوّق فيرجينيا',
    imageUrl: '/assets/aistudio/1796721320343_8888d5fb.jpg',
    accentHex: '#15803D',
    accentHoverHex: '#166534',
    surfaceTintClass: 'bg-[#0D1A2B]',
    fallbackGradient: 'from-emerald-950 via-teal-900 to-slate-900',
  },
  {
    id: 'featured-nasr-roastery',
    serviceAction: 'matrouh_nasr',
    shortLabel: 'محمصة نصر',
    kicker: 'محمصة نصر مطروح · لب أبيض وسوبر وعباد وسوداني وحمص طازج بالوزن (ربع · نص · كيلو)',
    title: 'محمصة نصر مطروح — أطيب لب وتسالي مطروح الطازجة بالوزن',
    subtitle:
      'اطلب لب أبيض ولب سوبر ولب عباد سوري وسوداني وحمص مقشر من محمصة نصر بعبوات محكمة التغليف وأوزان ربع ونص وكيلو.',
    highlights: ['تحميص يومي طازج', 'اختيار ربع / نص / كيلو', 'توصيل سريع مع سند'],
    ctaLabel: 'اطلب من محمصة نصر',
    imageUrl: '/assets/aistudio/1796721163291_c0755f13.jpg',
    accentHex: '#0369A1',
    accentHoverHex: '#075985',
    surfaceTintClass: 'bg-[#0D1A2B]',
    fallbackGradient: 'from-sky-950 via-blue-900 to-slate-900',
  },
  {
    id: 'featured-halawany-blaban-konafa',
    serviceAction: 'halawany_sweets',
    shortLabel: 'بـ لبن وكنافة وبسبوسة',
    kicker: 'قسم الحلواني · بـ لبن وكنافة وبسبوسة — أرز باللبن، كشري حلو، كنافة وبسبوسة طازجة',
    title: 'عاوز تحلّي؟ جبنالك الحلو من بـ لبن وكنافة وبسبوسة',
    subtitle:
      'اطلب أشهى الحلويات الشرقية والأرز باللبن والقشطوطة والكنافة والبسبوسة الطازجة من بـ لبن وكنافة وبسبوسة بتوصيل سريع من سند.',
    highlights: ['بـ لبن الأصلي', 'كنافة وبسبوسة طازجة', 'توصيل سريع من سند'],
    ctaLabel: 'اطلب الحلو الآن',
    imageUrl: '/assets/aistudio/1797011059152_fc462166.jpg',
    accentHex: '#C86D24',
    accentHoverHex: '#AE5D1D',
    surfaceTintClass: 'bg-[#13202C]',
    fallbackGradient: 'from-amber-950 via-orange-900 to-slate-900',
  },
  {
    id: 'featured-sanad-fast-shopping',
    serviceAction: 'store',
    shortLabel: 'تسوق وتوصيل سريع',
    kicker: 'سوبر ماركت، خضار وفواكه، منتجات مطروح والمزيد · توصيل فوري لحد باب بيتك',
    title: 'تسوّق كل احتياجاتك — وتوصيل أسرع مع سند',
    subtitle:
      'اطلب مقاضي بيتك ومنتجات السوبر ماركت بأفضل الأسعار وتوصيل سريع ومضمون لحد بابك في أسرع وقت.',
    highlights: ['أقسام تسوق متكاملة', 'توصيل فائق السرعة', 'كاش أو فيزا أو تقسيط'],
    ctaLabel: 'تسوّق الآن',
    imageUrl: '/src/assets/images/sanad_fast_shopping_delivery_1796731087589.jpg',
    accentHex: '#D9530F',
    accentHoverHex: '#B8430B',
    surfaceTintClass: 'bg-[#13202C]',
    fallbackGradient: 'from-orange-950 via-slate-900 to-slate-950',
  },
  {
    id: 'featured-sanad-beaches',
    serviceAction: 'sanad_beaches',
    shortLabel: 'سند شواطئ',
    kicker: 'اختر ملاكي أو سوزوكي أو ميكروباص · 15 شاطئاً بمطروح و3 ملاهي مائية ذهاب وعودة بالحجز',
    title: 'سند شواطئ — رحلتك لشواطئ مطروح والملاهي المائية ذهاب وعودة',
    subtitle:
      'احجز رحلتك ذهاب وعودة إلى شاطئ الرميلة وروميل وعجيبة والأبيض والغرام والأندلسية ومارسيليا وواوا لاند بسيارة ملاكي أو سوزوكي أو ميكروباص.',
    highlights: ['ملاكي · سوزوكي · ميكروباص', 'ذهاب وعودة بالحجز', '15 شاطئاً و3 ملاهي مائية'],
    ctaLabel: 'احجز سند شواطئ الآن',
    imageUrl: sanadBeachesPosterImg,
    accentHex: '#0E7490',
    accentHoverHex: '#0C5E75',
    surfaceTintClass: 'bg-[#0D1A2B]',
    fallbackGradient: 'from-cyan-950 via-sky-900 to-slate-950',
  },
  {
    id: 'service-sanad-apartments',
    serviceAction: 'sanad_apartments',
    shortLabel: 'سند شقق',
    kicker: 'إيجار يومي وشهري وسنوي ومطلوب للإيجار · شقق موثّقة وحجز آمن بوساطة سند',
    title: 'سند لإيجار الشقق المصيفية والسنوية — ابحث واحجز شقتك بأمان في مطروح',
    subtitle:
      'تصفّح الشقق المصيفية والسنوية الموثّقة أو أرسل طلب «مطلوب للإيجار» بمواصفاتك وميزانيتك مع وساطة كاملة وحماية للطرفين.',
    highlights: ['إعلانات موثّقة ومراجعة', 'حجز يومي وشهري وسنوي', 'دعم ووساطة 24/7'],
    ctaLabel: 'تصفّح الشقق الآن',
    imageUrl: '/assets/aistudio/1795854530636_0318a367.jpg',
    accentHex: '#0369A1',
    accentHoverHex: '#075985',
    surfaceTintClass: 'bg-[#0D1A2B]',
    fallbackGradient: 'from-sky-950 via-slate-900 to-slate-950',
  },
  {
    id: 'service-sanad-cleaning',
    serviceAction: 'sanad_cleaning',
    shortLabel: 'تنظيف الشقق',
    kicker: 'فريق متخصص ومعدات متطورة · تجهيز الشقق بين النزلاء وتنظيف دوري وعميق',
    title: 'سند تنظيف الشقق — فريق متخصص ومعدات متطورة لنظافة عميقة ومضمونة',
    subtitle:
      'احجز فريق تنظيف محترف بمعدات متطورة لتجهيز الشقق بين النزلاء أو التنظيف الدوري بالساعة أو التنظيف العميق وبعد التشطيب.',
    highlights: ['فريق متخصص ومدرّب', 'معدات ومواد متطورة', 'توثيق الاستلام بالصور'],
    ctaLabel: 'احجز خدمة التنظيف',
    imageUrl: '/assets/aistudio/1795854274989_9862330a.jpg',
    accentHex: '#0F766E',
    accentHoverHex: '#115E59',
    surfaceTintClass: 'bg-[#0D1A2B]',
    fallbackGradient: 'from-teal-950 via-slate-900 to-slate-950',
  },
  {
    id: 'service-sanad-moving-pro',
    serviceAction: 'sanad_moving',
    shortLabel: 'نقل عفش سند',
    kicker: 'انقل عفشك بكل سهولة وأمان · فريق متخصص وتغليف محكم وسيارات مجهزة',
    title: 'سند نقل عفش — انقل عفشك بكل سهولة وأمان مع فريق متخصص وسيارات مجهزة',
    subtitle:
      'فريق سند المتخصص يتولى التغليف المحكم والفك والتركيب ونقل الأثاث بسيارات مجهزة داخل مطروح ولجميع المحافظات.',
    highlights: ['فريق متخصص وأمين', 'تغليف محكم للأثاث', 'سيارات نقل مجهزة'],
    ctaLabel: 'احجز نقل عفش الآن',
    imageUrl: '/assets/aistudio/1795854198281_e3b1a0a3.jpg',
    accentHex: '#13202C',
    accentHoverHex: '#1F3346',
    surfaceTintClass: 'bg-[#0D1A2B]',
    fallbackGradient: 'from-slate-900 via-slate-800 to-slate-950',
  },
  {
    id: 'service-sanad-lost-found',
    serviceAction: 'sanad_lost_found',
    shortLabel: 'سند مفقودات',
    kicker: 'خدمة مجتمعية مجانية 100% · نزّل مفقوداتك هنا أو بلّغ عن المعثورات بخصوصية تامة',
    title: 'سند مفقودات — خدمة مجانية لاستعادة ممتلكاتك المفقودة في مطروح',
    subtitle:
      'قسم سريع ومجاني للإعلان عن البطاقات والمحافظ والمفاتيح والهواتف المفقودة أو المعثور عليها في مطروح لتسهيل إعادتها لأصحابها بأمان.',
    highlights: ['خدمة مجانية 100%', 'خصوصية وحماية لبياناتك', 'إشعارات فورية للاستلام'],
    ctaLabel: 'افتح سند مفقودات',
    imageUrl: '/assets/aistudio/1795688141515_5c2a9410.jpg',
    accentHex: '#0F766E',
    accentHoverHex: '#115E59',
    surfaceTintClass: 'bg-[#0D1A2B]',
    fallbackGradient: 'from-teal-950 via-slate-900 to-slate-950',
  },
  {
    id: 'service-sanad-water',
    serviceAction: 'sanad_water',
    shortLabel: 'عربية مياه',
    kicker: 'توصيل مياه للمنازل بسعات 5 و10 و20 و25 طن · تحديد الموقع وسعر فوري من الإشراف',
    title: 'سند عربية مياه — هنوصل عربية المياه لحد بيتك',
    subtitle:
      'اطلب عربية مياه خاصة لمنزلك بالكمية المناسبة مع تحديد موقعك على الخريطة ومتابعة قبول السائق حتى الوصول إليك.',
    highlights: ['سعات 5 / 10 / 20 / 25 طن', 'تحديد الموقع على الخريطة', 'متابعة فورية حتى الوصول'],
    ctaLabel: 'اطلب عربية مياه',
    imageUrl: '/assets/aistudio/1795688204271_9e81496a.jpg',
    accentHex: '#0369A1',
    accentHoverHex: '#075985',
    surfaceTintClass: 'bg-[#0D1A2B]',
    fallbackGradient: 'from-sky-950 via-slate-900 to-slate-950',
  },
  {
    id: 'service-sanad-car-sales',
    serviceAction: 'sanad_car_sales',
    shortLabel: 'بيع عربيتك',
    kicker: 'وساطة آمنة وموثّقة من سند لضمان حق البائع والمشتري ومنع أي تحايل أو نصب',
    title: 'سند بيع عربيتك — بيع عربيتك المستعملة بأمان وسرعة',
    subtitle:
      'اعرض سيارتك بصورها ومواصفاتها الكاملة أو تصفّح السيارات المعروضة بوساطة كاملة من إدارة سند لحماية الطرفين.',
    highlights: ['وساطة آمنة وموثّقة', 'حماية كاملة للبائع والمشتري', 'مراجعة الإعلانات من الإشراف'],
    ctaLabel: 'تصفّح أو اعرض عربيتك',
    imageUrl: '/assets/aistudio/1795688221863_17959ec5.jpg',
    accentHex: '#13202C',
    accentHoverHex: '#1F3346',
    surfaceTintClass: 'bg-[#0D1A2B]',
    fallbackGradient: 'from-slate-900 via-slate-800 to-slate-950',
  },
  {
    id: 'service-sanad-moving',
    serviceAction: 'sanad_moving',
    shortLabel: 'سند نقل عفش',
    kicker: 'فك وتركيب نجارة وتكييف وتغليف احترافي وونش رفع مع فرق نقل معتمدة',
    title: 'سند نقل عفش — انقل عفشك بكل سهولة وأمان',
    subtitle:
      'احجز سيارة نقل عفش مغلقة مع فريق متخصص في الفك والتركيب والتغليف والونش الكهربائي داخل مطروح وللمحافظات.',
    highlights: ['فك وتركيب نجارة وتكييف', 'تغليف احترافي وونش رفع', 'سيارات مغلقة ومؤمّنة'],
    ctaLabel: 'احجز نقل عفش',
    imageUrl: '/assets/aistudio/1795688188686_29db808d.jpg',
    accentHex: '#C86D24',
    accentHoverHex: '#AE5D1D',
    surfaceTintClass: 'bg-[#0D1A2B]',
    fallbackGradient: 'from-orange-950 via-slate-900 to-slate-950',
  },
  {
    id: 'service-sanad-car',
    serviceAction: 'sanad_car',
    shortLabel: 'سند كار',
    kicker: 'مشاوير يومية وتوصيل للمحافظات · سائقون معتمدون وتتبع مباشر على الخريطة',
    title: 'سند كار — رحلة آمنة وموثوقة داخل المدينة وللمحافظات',
    subtitle:
      'احجز رحلتك اليومية أو اطلب توصيل للمحافظات بسيارة ملاكي مريحة مع سائقين معتمدين وتتبع مباشر لحالة الرحلة.',
    highlights: ['سائقون معتمدون', 'تتبع مباشر على الخريطة', 'توصيل لجميع المحافظات'],
    ctaLabel: 'احجز رحلتك الآن',
    imageUrl: '/assets/aistudio/image_20261124_230418_a9614123.jpg',
    accentHex: '#13202C',
    accentHoverHex: '#1F3346',
    surfaceTintClass: 'bg-[#0D1A2B]',
    fallbackGradient: 'from-slate-900 via-slate-800 to-slate-950',
  },
  {
    id: 'service-sanad-roadside',
    serviceAction: 'sanad_roadside',
    shortLabel: 'سند ونش',
    kicker: 'إنقاذ طريق 24/7 · ونش سحب سريع، شحن بطارية، وتبديل كاوتش',
    title: 'سند ونش وإنقاذ طريق — نحن معك على الطريق في أي وقت',
    subtitle:
      'استجابة سريعة لطوارئ الطريق على مدار الساعة مع ونش إنقاذ مجهز وتتبع مباشر لموقع السائق حتى يصل إليك.',
    highlights: ['متاح 24/7', 'ونش سحب وإنقاذ سريع', 'تتبع مباشر لموقع الونش'],
    ctaLabel: 'اطلب إنقاذ طريق',
    imageUrl: '/assets/aistudio/image_20261124_230420_1_10101cc7.jpg',
    accentHex: '#B45309',
    accentHoverHex: '#92400E',
    surfaceTintClass: 'bg-[#0D1A2B]',
    fallbackGradient: 'from-amber-950 via-slate-900 to-slate-950',
  },
  {
    id: 'service-sanad-craftsman',
    serviceAction: 'sanad_craftsman',
    shortLabel: 'سند صيانة',
    kicker: 'صيانة الأجهزة المنزلية وأعمال السباكة والكهرباء والتكييف · فنيون معتمدون',
    title: 'سند صيانة وصنايعي — صيانة منزلك وأجهزتك بثقة واحتراف',
    subtitle:
      'اطلب فني صيانة معتمد لمنزلك بسرعة وأمان لصيانة الغسالات والتكييفات والسباكة والكهرباء والنجارة بأعلى جودة.',
    highlights: ['فنيون معتمدون وموثوقون', 'استجابة سريعة', 'جميع تخصصات الصيانة'],
    ctaLabel: 'اطلب فني صيانة',
    imageUrl: '/assets/aistudio/image_20261124_230417_a7c31f7f.jpg',
    accentHex: '#0F766E',
    accentHoverHex: '#115E59',
    surfaceTintClass: 'bg-[#0D1A2B]',
    fallbackGradient: 'from-teal-950 via-slate-900 to-slate-950',
  },
  {
    id: 'service-store',
    serviceAction: 'store',
    shortLabel: 'متجر سند',
    kicker: 'مقاضي البيت طازجة يومياً · التوصيل حتى باب بيتك',
    title: 'متجر سند الإلكتروني — طلبات بيتك ومقاضيك حتى باب البيت',
    subtitle:
      'تسوّق الخضار والفاكهة والسوبر ماركت واللحوم من أفضل التجار المعتمدين مع توصيل سريع ودفع كاش أو تقسيط.',
    highlights: ['منتجات طازجة يومياً', 'توصيل حتى باب بيتك', 'دفع كاش أو تقسيط'],
    ctaLabel: 'تصفّح المتجر الآن',
    imageUrl: '/assets/aistudio/image_20261124_230420_d61403fd.jpg',
    accentHex: '#047857',
    accentHoverHex: '#065F46',
    surfaceTintClass: 'bg-[#0D1A2B]',
    fallbackGradient: 'from-emerald-950 via-emerald-900 to-slate-900',
  },
  {
    id: 'service-sanad-delivery',
    serviceAction: 'sanad_delivery',
    shortLabel: 'سند توصيل',
    kicker: 'سند وصّلي طلب · توصيل سريع وآمن وموثوق في جميع أنحاء مصر',
    title: 'سند توصيل سريع — ابعت أو استلم أي طلب بأمان وسرعة',
    subtitle:
      'مندوب سند يستلم طردك أو طلبك ويسلّمه مباشرة لباب المستلم بسرعة وأمان تام ومتابعة لحظية.',
    highlights: ['توصيل سريع وآمن', 'مناديب موثوقون', 'تغطية واسعة'],
    ctaLabel: 'اطلب مندوب توصيل',
    imageUrl: '/assets/aistudio/image_20261124_230414_e131ff5c.jpg',
    accentHex: '#C86D24',
    accentHoverHex: '#AE5D1D',
    surfaceTintClass: 'bg-[#0D1A2B]',
    fallbackGradient: 'from-orange-950 via-slate-900 to-slate-950',
  },
  {
    id: 'service-clinic',
    serviceAction: 'sanad_clinic',
    shortLabel: 'سند عيادة',
    kicker: 'خدمة مجتمعية مجانية 100% · احجز موعدك الطبي في دقائق',
    title: 'سند عيادة — احجز كشفك مع أفضل الأطباء والاستشاريين مجاناً',
    subtitle:
      'طريقتك الأسهل لحجز عيادتك مع أفضل الأطباء والاستشاريين بمواعيد مرنة وتأكيد فوري لموعد الزيارة.',
    highlights: ['حجز مجاني بالكامل', 'أفضل الأطباء والاستشاريين', 'تأكيد فوري للموعد'],
    ctaLabel: 'احجز عيادتك الآن',
    imageUrl: '/assets/aistudio/image_20261124_230429_45e7b5ca.jpg',
    accentHex: '#0F766E',
    accentHoverHex: '#115E59',
    surfaceTintClass: 'bg-[#0D1A2B]',
    fallbackGradient: 'from-teal-900 via-teal-800 to-slate-900',
  },
  {
    id: 'service-family-sanad',
    serviceAction: 'store',
    shortLabel: 'أسرة سند',
    kicker: 'منظومة سند المتكاملة للأسرة المصرية · كل ما يحتاجه بيتك في تطبيق واحد',
    title: 'سند دايماً في ضهر أسرتك — راحة وأمان لبيتك كل يوم',
    subtitle:
      'من مقاضي البيت والتوصيل السريع إلى المشاوير والونش والصيانة وحجز العيادات — سند معك في كل خطوة.',
    highlights: ['منظومة خدمات شاملة', 'ثقة وأمان للأسرة', 'دعم متواصل 24/7'],
    ctaLabel: 'استكشف خدمات سند',
    imageUrl: '/assets/aistudio/image_20261124_230417_1_d8db2da0.jpg',
    accentHex: '#13202C',
    accentHoverHex: '#1F3346',
    surfaceTintClass: 'bg-[#0D1A2B]',
    fallbackGradient: 'from-slate-900 via-slate-800 to-stone-900',
  },
];

export const DEFAULT_RESTAURANT_PROMO_SLIDES: RestaurantPromoSlide[] = [
  {
    id: 'rest-promo-offers',
    badgeLabel: 'عروض اليوم',
    title: 'عروض المطاعم اليومية — خصومات ووجبات كومبو مميزة',
    subtitle: 'اكتشف أقوى الخصومات والوجبات المخفضة من المطاعم المشاركة واطلبها فوراً بأسهل طرق السداد.',
    ctaLabel: 'استعرض العروض الآن',
    imageUrl: restPromoOffersImg,
    actionType: 'offers',
    targetRestaurantId: '',
    accentHex: '#C86D24',
    sortOrder: 10,
    active: true,
  },
  {
    id: 'rest-promo-grills',
    badgeLabel: 'طلب جماعي',
    title: 'مشويات ووجبات ساخنة — اطلب غداء القسم مع زمايلك',
    subtitle: 'اجمع طلبات زملائك في العمل في سلة واحدة بتوصيل سريع لمقر الشركة أو المنزل.',
    ctaLabel: 'ابدأ طلب جماعي',
    imageUrl: restPromoGrillsImg,
    actionType: 'group_order',
    targetRestaurantId: '',
    accentHex: '#13202C',
    sortOrder: 20,
    active: true,
  },
  {
    id: 'rest-promo-cafe',
    badgeLabel: 'كافيهات وحلويات',
    title: 'أشهر الكافيهات والحلويات — قهوة مختصة وحلويات طازجة',
    subtitle: 'هل تمتلك مطعماً أو كافيه؟ انضم لمنصة سند واعرض منيوك وعروضك لآلاف الموظفين والعملاء.',
    ctaLabel: 'انضم كصاحب مطعم أو كافيه',
    imageUrl: restPromoCafeImg,
    actionType: 'join_restaurant',
    targetRestaurantId: '',
    accentHex: '#B45309',
    sortOrder: 30,
    active: true,
  },
];

export const DEFAULT_PROMOTIONS = [
  {
    id: 'promo_monthly_pantry',
    title: 'عرض مستلزمات الطهي والمطبخ للموظفين',
    message: 'تخفيض خاص على الأرز والزيوت والمكرونة وأساسيات المطبخ مع إمكانية السداد عند المرتب أو بالتقسيط على 3 شهور.',
    discountLabel: 'توفير فوري',
    category: 'cooking' as const,
    productId: '',
    active: true,
    createdBy: 'system',
  },
  {
    id: 'promo_fruits_fresh',
    title: 'عروض الخضروات والفواكه الطازجة',
    message: 'استفد بعرض الأسبوع على الخضروات والفواكه الطازجة يومياً من المزرعة حتى باب المنزل.',
    discountLabel: 'عرض الأسبوع',
    category: 'fruits_veg' as const,
    productId: '',
    active: true,
    createdBy: 'system',
  },
  {
    id: 'promo_cosmetics_bundle',
    title: 'باقة العناية بالبشرة ومستحضرات التجميل',
    message: 'اكتشف منتجات العناية والتجميل الأصلية بضمان الأصالة الكامل من شركة سند.',
    discountLabel: 'خصم حصري',
    category: 'cosmetics' as const,
    productId: '',
    active: true,
    createdBy: 'system',
  },
  {
    id: 'promo_gifts_royal',
    title: 'تخفيض صناديق الهدايا والمناسبات الفاخرة',
    message: 'تصفح هدايا ومناسبات سند بتغليف فاخر وإمكانية السداد الميسّر لجميع مناسباتك.',
    discountLabel: 'عرض لفترة محدودة',
    category: 'gifts_occasions' as const,
    productId: '',
    active: true,
    createdBy: 'system',
  },
  {
    id: 'promo_kids_toys_launch',
    title: 'قسم لعب الأطفال بخصومات خاصة',
    message: 'اكتشف تشكيلة ألعاب الأطفال الآمنة بأسعار مميزة وإمكانية السداد عند المرتب أو بالتقسيط.',
    discountLabel: 'جديد في سند',
    category: 'kids_toys' as const,
    productId: '',
    active: true,
    createdBy: 'system',
  },
];
