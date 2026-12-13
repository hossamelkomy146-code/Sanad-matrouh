import { SeedProductEntry } from './baseSeedProducts';

export type MobileAccessoriesSubSection =
  | 'ساعات ذكية'
  | 'سماعات بلوتوث'
  | 'سماعات سلك و AUX'
  | 'باور بانك'
  | 'صبات بلوتوث'
  | 'مبردات الهاتف'
  | 'شواحن حائط'
  | 'شواحن سيارة'
  | 'كابلات شحن'
  | 'العناية الشخصية'
  | 'كشافات وطوارئ';

export interface MobileAccessoriesSubSectionMeta {
  id: MobileAccessoriesSubSection;
  title: string;
  subtitle: string;
  coverImage: string;
}

export const MOBILE_ACCESSORIES_SUBSECTIONS: MobileAccessoriesSubSectionMeta[] = [
  {
    id: 'ساعات ذكية',
    title: 'ساعات ذكية',
    subtitle: 'ساعات Ultra و Series 10 و itel الأصلية بشحن لاسلكي وسترابات إضافية',
    coverImage: '/assets/mobile_accessories/p_081.webp',
  },
  {
    id: 'سماعات بلوتوث',
    title: 'سماعات بلوتوث',
    subtitle: 'سماعات Anker Soundcore و Joyroom و itel و Oraimo بعزل ضوضاء ENC/ANC',
    coverImage: '/assets/mobile_accessories/p_011.webp',
  },
  {
    id: 'باور بانك',
    title: 'باور بانك',
    subtitle: 'شواحن متنقلة Joyroom من 10,000 حتى 30,000 مللي أمبير وشحن مغناطيسي 65W',
    coverImage: '/assets/mobile_accessories/p_029.webp',
  },
  {
    id: 'صبات بلوتوث',
    title: 'صبات بلوتوث',
    subtitle: 'سماعات صب بلوتوث Kisonli و BDT بإضاءة RGB وصوت قوي حتى 20W',
    coverImage: '/assets/mobile_accessories/p_028.webp',
  },
  {
    id: 'مبردات الهاتف',
    title: 'مبردات الهاتف',
    subtitle: 'مبردات ألعاب مغناطيسية MEMO و K52 و K56 لتبريد فوري أثناء اللعب',
    coverImage: '/assets/mobile_accessories/p_059.webp',
  },
  {
    id: 'شواحن حائط',
    title: 'شواحن حائط',
    subtitle: 'شواحن سريعة شاومي وأوبو و Covo و STRONG بقدرات حتى 120W GaN',
    coverImage: '/assets/mobile_accessories/p_148.webp',
  },
  {
    id: 'شواحن سيارة',
    title: 'شواحن سيارة',
    subtitle: 'شواحن سيارة سريعة DADU و LDNIO و Earldom بقدرات PD و Super VOOC',
    coverImage: '/assets/mobile_accessories/p_018.webp',
  },
  {
    id: 'كابلات شحن',
    title: 'كابلات شحن',
    subtitle: 'كابلات تايب سي وآيفون ومايكرو أصلية من Covo و DADU و Yesido و STRONG',
    coverImage: '/assets/mobile_accessories/p_163.webp',
  },
  {
    id: 'سماعات سلك و AUX',
    title: 'سماعات سلك و AUX',
    subtitle: 'سماعات هاند فري DADU و STRONG و AORAX وكابلات صوت AUX أصلية',
    coverImage: '/assets/mobile_accessories/p_072.webp',
  },
  {
    id: 'العناية الشخصية',
    title: 'العناية الشخصية',
    subtitle: 'ماكينات حلاقة وتحديد Kemei ومكاوي شعر وأطقم عناية متكاملة',
    coverImage: '/assets/mobile_accessories/p_108.webp',
  },
  {
    id: 'كشافات وطوارئ',
    title: 'كشافات وطوارئ',
    subtitle: 'كشافات ليزر قوية وكشافات طوارئ LED قابلة للشحن للمنزل والرحلات',
    coverImage: '/assets/mobile_accessories/p_074.webp',
  },
];

interface RawMobileAccessoryItem {
  page: number;
  suffix?: string;
  sub: MobileAccessoriesSubSection;
  name: string;
  desc?: string;
  /** Wholesale price from supplier sheet; null means unpriced (left empty for supervisor pricing) */
  wholesale: number | null;
  /** Optional wholesale compare-at price for special offers */
  compareWholesale?: number;
  unitLabel?: string;
}

const MARKUP_MULTIPLIER = 1.4; // +40% margin on wholesale

const RAW_MOBILE_ACCESSORIES: RawMobileAccessoryItem[] = [
  // ==================== 1. ساعات ذكية ====================
  { page: 1, sub: 'ساعات ذكية', name: 'ساعة ذكية T70 MAX Ultra 3 بشاشة AMOLED (7 ستراب)', desc: 'شاشة 2.02 بوصة AMOLED، شحن لاسلكي، مرفقة بـ 7 سترابات متنوعة.', wholesale: 300 },
  { page: 2, sub: 'ساعات ذكية', name: 'ساعة ذكية Ultra 3 بشاشة 2.01 بوصة (7 ستراب)', desc: 'تصميم ألترا رياضي مميز مع طقم 7 سترابات متنوعة.', wholesale: 300 },
  { page: 3, sub: 'ساعات ذكية', name: 'ساعة ذكية HM20-Ultra2 شحن لاسلكي (2 ستراب)', desc: 'شحن لاسلكي، قياس نبضات القلب وأوضاع رياضية مع 2 ستراب.', wholesale: 260 },
  { page: 4, sub: 'ساعات ذكية', name: 'ساعة ذكية GY2 Series 10 شاشة 2.3 بوصة (2 ستراب)', desc: 'شاشة كبيرة 2.3 بوصة، شحن لاسلكي مع 2 ستراب.', wholesale: 260 },
  { page: 5, sub: 'ساعات ذكية', name: 'ساعة ذكية H19 Pro Max (2 ستراب)', desc: 'شاشة واضحة وبطارية قوية مع 2 ستراب.', wholesale: 260 },
  { page: 6, sub: 'ساعات ذكية', name: 'ساعة ذكية Watch 10 مقاس 49MM شاشة 2.19 بوصة (2 ستراب)', desc: 'شاشة كاملة 2.19 بوصة بتصميم عصري مع 2 ستراب.', wholesale: 260 },
  { page: 7, sub: 'ساعات ذكية', name: 'ساعة ذكية T8000 Ultra 3 شحن لاسلكي', desc: 'شاشة 2.20 بوصة عالية الوضوح مع شحن لاسلكي.', wholesale: 190 },
  { page: 8, sub: 'ساعات ذكية', name: 'ساعة ذكية T2000 Ultra 2 شحن لاسلكي', desc: 'شاشة 2.08 بوصة بتصميم رياضي وشحن لاسلكي.', wholesale: 190 },
  { page: 9, sub: 'ساعات ذكية', name: 'ساعة ذكية T900 Ultra شحن لاسلكي', desc: 'شاشة 2.09 بوصة مع شحن لاسلكي وإشعارات الهاتف.', wholesale: 190 },
  { page: 10, sub: 'ساعات ذكية', name: 'ساعة ذكية T9000 Ultra 3 شاشة 2.20 بوصة', desc: 'شاشة 2.20 بوصة مع شحن لاسلكي ومتابعة النشاط اليومي.', wholesale: 190 },
  { page: 81, sub: 'ساعات ذكية', name: 'ساعة ذكية itel Fit O23 Plus مقاومة للماء IP68', desc: 'شاشة 2.04 بوصة HD، مقاومة للماء IP68، ضمان 12 شهر.', wholesale: 1250 },
  { page: 83, sub: 'ساعات ذكية', name: 'ساعة ذكية itel Climber One (عرض خاص)', desc: 'ساعة رياضية دائرية متينة من itel بشاشة عالية السطوع وعرض خاص.', wholesale: 1250, compareWholesale: 1550 },

  // ==================== 2. سماعات بلوتوث ====================
  { page: 11, sub: 'سماعات بلوتوث', name: 'سماعة بلوتوث Soundcore by Anker R50i', desc: 'صوت قوي BassUp، مقاومة للماء IPX5، بطارية تدوم حتى 30 ساعة.', wholesale: 185 },
  { page: 12, sub: 'سماعات بلوتوث', name: 'سماعة بلوتوث Oramo OR6 TWS بشاشة رقمية', desc: 'شاشة رقمية لنسبة البطارية وصوت نقي Hi-Fi.', wholesale: 125 },
  { page: 13, sub: 'سماعات بلوتوث', name: 'سماعة بلوتوث Oraimo OR-10 Hi-Fi', desc: 'صوت ستيريو Hi-Fi مريح للأذن وبطارية تشغيل 5 ساعات.', wholesale: 190 },
  { page: 14, sub: 'سماعات بلوتوث', name: 'سماعة بلوتوث Oramo OR8 TWS', desc: 'صوت نقي Hi-Fi وتصميم مدمج خفيف الوزن.', wholesale: 130 },
  { page: 15, sub: 'سماعات بلوتوث', name: 'سماعة بلوتوث Oamiori A-17 بشاشة رقمية وعزل ضوضاء', desc: 'بلوتوث 5.0 مع شاشة رقمية لمستوى الشحن وعزل ضوضاء.', wholesale: 85 },
  { page: 17, sub: 'سماعات بلوتوث', name: 'سماعة بلوتوث Joyroom JR-T03S Pro Max (أبيض)', desc: 'سماعة Joyroom الأصلية بجودة صوت ممتازة واتصال فوري.', wholesale: 770 },
  { page: 19, sub: 'سماعات بلوتوث', name: 'سماعة بلوتوث Joyroom Funpods FN2 بعزل ضوضاء ANC', desc: 'عزل ضوضاء نشط ANC وصوت نقي للمكالمات والموسيقى.', wholesale: 950 },
  { page: 21, sub: 'سماعات بلوتوث', name: 'سماعة بلوتوث Joyroom Funpods FN3/FN5 بعزل -38dB ANC', desc: 'عزل ضوضاء قوي حتى -38dB مع شاشة ذكية لمستوى البطارية.', wholesale: 990 },
  { page: 22, sub: 'سماعات بلوتوث', name: 'سماعة بلوتوث AORAX Pro موديل AORAX-312 (أبيض)', desc: 'تصميم برو مريح مع جودة صوت واضحة وثابتة.', wholesale: 215 },
  { page: 23, sub: 'سماعات بلوتوث', name: 'سماعة بلوتوث Joyroom JBuds BB3 بلوتوث 5.4 و ENC', desc: 'بلوتوث 5.4 حديث، شاشة بطارية وعزل ضوضاء للمكالمات ENC.', wholesale: 800 },
  { page: 25, sub: 'سماعات بلوتوث', name: 'سماعة بلوتوث Joyroom Funpods FK3 (4 مايك ENC + جراب)', desc: '4 ميكروفونات لعزل الضوضاء أثناء المكالمات مع جراب حماية.', wholesale: 850 },
  { page: 27, sub: 'سماعات بلوتوث', name: 'سماعة بلوتوث Joyroom Jpods PB3 بلوتوث 5.4 و ENC', desc: 'بلوتوث 5.4، بطارية تدوم حتى 20 ساعة وعزل ضوضاء ENC.', wholesale: 785 },
  { page: 54, sub: 'سماعات بلوتوث', name: 'سماعة بلوتوث AORAX Pro 2 موديل AORAX-314 (أسود)', desc: 'سماعة لاسلكية باللون الأسود بصوت ستيريو نقي.', wholesale: 245 },
  { page: 75, sub: 'سماعات بلوتوث', name: 'سماعة بلوتوث itel BudsAce New (6 مايك ENC)', desc: '6 ميكروفونات لعزل الضوضاء وضمان 12 شهر.', wholesale: 980 },
  { page: 77, sub: 'سماعات بلوتوث', name: 'سماعة بلوتوث itel BudsGo درايفر 12mm', desc: 'درايفر 12 مم لصوت عميق ووضوح مكالمات AI وضمان 12 شهر.', wholesale: 700 },
  { page: 79, sub: 'سماعات بلوتوث', name: 'سماعة بلوتوث itel Buds 11 بطارية 75 ساعة و 4-Mic ENC', desc: 'عزل ضوضاء 4-Mic ENC AI وبطارية عملاقة تدوم حتى 75 ساعة.', wholesale: 750 },
  { page: 84, sub: 'سماعات بلوتوث', name: 'سماعة بلوتوث AORAX Pro 2 موديل AORAX-315 (أبيض)', desc: 'إصدار برو 2 باللون الأبيض بجودة صوت متوازنة.', wholesale: 225 },
  { page: 146, sub: 'سماعات بلوتوث', name: 'سماعة بلوتوث AORAX Pro موديل AORAX-313 (أسود)', desc: 'سماعة برو لاسلكية باللون الأسود مع علبة شحن مدمجة.', wholesale: 235 },

  // ==================== 3. باور بانك ====================
  { page: 29, sub: 'باور بانك', name: 'باور بانك Joyroom JR-QP193 سعة 30000mAh شحن سريع 22.5W', desc: 'سعة عملاقة 30,000 مللي أمبير بشاشة رقمية وشحن سريع 22.5W.', wholesale: 1240 },
  { page: 31, sub: 'باور بانك', name: 'باور بانك Joyroom JR-PBF05 Pro سعة 30000mAh قوة 65W PD', desc: 'شحن فائق السرعة 65W PD مناسب للهواتف واللاب توب.', wholesale: 2020 },
  { page: 33, sub: 'باور بانك', name: 'باور بانك مغناطيسي لاسلكي Joyroom JR-W020 سعة 10000mAh', desc: 'شحن لاسلكي مغناطيسي وسلكي سريع بقدرة 22.5W.', wholesale: 930 },
  { page: 35, sub: 'باور بانك', name: 'باور بانك مغناطيسي نحيف Joyroom JR-PBM01 Pro سعة 10000mAh', desc: 'تصميم فائق النحافة مع شحن مغناطيسي وسريع 22.5W.', wholesale: 1130 },
  { page: 37, sub: 'باور بانك', name: 'باور بانك Joyroom JR-QP191 Mini سعة 10000mAh شحن سريع 22.5W', desc: 'حجم ميني عملي مع شاشة رقمية وشحن سريع 22.5W.', wholesale: 625 },
  { page: 39, sub: 'باور بانك', name: 'باور بانك Joyroom JR-PBF10 سعة 20000mAh شحن سريع 22.5W', desc: 'سعة 20,000 مللي أمبير مع مخارج متعددة وشحن سريع 22.5W.', wholesale: 880 },
  { page: 41, sub: 'باور بانك', name: 'باور بانك Joyroom JR-PBF11 سعة 20000mAh قوة 2.4A LED', desc: 'سعة 20,000 مللي أمبير بمؤشر LED وحماية ذكية.', wholesale: 770 },
  { page: 43, sub: 'باور بانك', name: 'باور بانك Joyroom سعة 10000mAh بكابل تايب سي مدمج 22.5W', desc: 'مزود بكابل تايب سي مدمج لراحة التنقل مع شحن سريع 22.5W.', wholesale: 700 },
  { page: 45, sub: 'باور بانك', name: 'باور بانك Joyroom JR-QP192 Mini سعة 20000mAh شحن سريع 22.5W', desc: 'شاشة رقمية واضحة وسعة 20,000 مللي أمبير بشحن سريع 22.5W.', wholesale: 920 },
  { page: 47, sub: 'باور بانك', name: 'باور بانك Joyroom سعة 10000mAh قوة 2.4A LED', desc: 'شاحن متنقل خفيف الوزن ومناسب للاستخدام اليومي.', wholesale: 360 },
  { page: 49, sub: 'باور بانك', name: 'باور بانك Joyroom JR-PR1 Elva سعة 10000mAh بكابل سحب 70 سم', desc: 'كابل سحب مدمج بطول 70 سم وشحن سريع 22.5W.', wholesale: 795 },
  { page: 51, sub: 'باور بانك', name: 'باور بانك Joyroom سعة 10000mAh شحن سريع 22.5W LED', desc: 'تصميم أنيق بسعة 10,000 مللي أمبير وشحن سريع 22.5W.', wholesale: 550 },
  { page: 53, sub: 'باور بانك', name: 'باور بانك ميني Joyroom JR-PC1 سعة 10000mAh بكابلين مدمجين', desc: 'حجم صغير جداً بكابلين مدمجين وشحن سريع 22.5W.', wholesale: 1040 },
  { page: 55, sub: 'باور بانك', name: 'باور بانك Joyroom 20-PC2 سعة 20000mAh بـ 3 كابلات مدمجة', desc: 'سعة 20,000 مللي أمبير مع 3 كابلات مدمجة لجميع الهواتف.', wholesale: 1280 },
  { page: 57, sub: 'باور بانك', name: 'باور بانك مغناطيسي بحلقة تثبيت Joyroom JR-W050 سعة 10000mAh', desc: 'شحن لاسلكي مغناطيسي وسريع 20W PD مع حلقة تثبيت مدمجة.', wholesale: 950 },

  // ==================== 4. صبات بلوتوث ====================
  { page: 24, sub: 'صبات بلوتوث', name: 'سماعة صب بلوتوث مزدوجة BDT AN-19 قوة 20W (قطعتين)', desc: 'تعمل كقطعة واحدة أو قطعتين متصلتين بصوت محيطي قوي 20W.', wholesale: 510 },
  { page: 28, sub: 'صبات بلوتوث', name: 'سماعة صب بلوتوث Kisonli K2 قوة 10W بإضاءة RGB', desc: 'صوت نقي وقوي 10W مع إضاءة RGB متفاعلة.', wholesale: 270 },
  { page: 30, sub: 'صبات بلوتوث', name: 'سماعة صب بلوتوث 2×1 Kisonli K25 قوة 10W بإضاءة RGB', desc: 'قطعتان متصلتان معاً لإخراج صوت ستيريو مزدوج وإضاءة RGB.', wholesale: 370 },
  { page: 32, sub: 'صبات بلوتوث', name: 'سماعة بلوتوث Kisonli K20 مقاومة للرذاذ IPX4 و RGB', desc: 'مقاومة للرذاذ IPX4 مناسبة للخروج والرحلات بإضاءة RGB.', wholesale: 365 },
  { page: 36, sub: 'صبات بلوتوث', name: 'سماعة بلوتوث XKT V36mini مقاومة للماء IPX6 و RGB', desc: 'حجم ميني محمول، مقاومة للماء IPX6 وإضاءة RGB جذابة.', wholesale: 260 },
  { page: 40, sub: 'صبات بلوتوث', name: 'سماعة بلوتوث مكعبة Kisonli قوة 10W بإضاءة RGB', desc: 'تصميم مكعب عصري بصوت 10W وإضاءة RGB ملونة.', wholesale: 245 },
  { page: 46, sub: 'صبات بلوتوث', name: 'سماعة صب بلوتوث Kisonli قوة 10W بحلقتي إضاءة RGB', desc: 'صب قوي بقدرة 10W وحلقتي إضاءة RGB جانبيتين.', wholesale: 235 },
  { page: 48, sub: 'صبات بلوتوث', name: 'سماعة بلوتوث دائرية محمولة X-SCOOI XS-866', desc: 'تصميم دائري مدمج سهل الحمل مع حبل تعليق.', wholesale: 180 },
  { page: 52, sub: 'صبات بلوتوث', name: 'سماعة صب بلوتوث XERTMT JL-23 بحلقتي RGB', desc: 'صوت عميق مع إضاءة RGB مزدوجة وتصميم متين.', wholesale: 215 },
  { page: 58, sub: 'صبات بلوتوث', name: 'سماعة بلوتوث مستطيلة BDT AN-219 قوة 5W', desc: 'تصميم مستطيل كلاسيكي أنيق وصوت واضح 5W.', wholesale: 155 },
  { page: 62, sub: 'صبات بلوتوث', name: 'سماعة بلوتوث ريترو PhoenixY بإضاءة RGB', desc: 'تصميم ريترو مميز مع إضاءة RGB ملونة.', wholesale: 250 },
  { page: 64, sub: 'صبات بلوتوث', name: 'سماعة بلوتوث شكل قارب رياضي BDT AN-S1 قوة 5W', desc: 'تصميم قارب سباق فريد ومناسب كهدية مميزة.', wholesale: 235 },
  { page: 68, sub: 'صبات بلوتوث', name: 'سماعة بلوتوث وحامل موبايل شكل ونش BDT AN717 قوة 5W', desc: 'سماعة بلوتوث 2 في 1 تعمل كحامل موبايل بتصميم مبتكر.', wholesale: 260 },
  { page: 127, sub: 'صبات بلوتوث', name: 'سماعة صب بلوتوث BDT قوة 15W بحلقتي إضاءة RGB', desc: 'قدرة صوتية قوية 15W مع إضاءة RGB وحامل علوي.', wholesale: 240 },
  { page: 129, sub: 'صبات بلوتوث', name: 'سماعة بلوتوث صغيرة BDT AN-118S قوة 5W', desc: 'حجم صغير وألوان زاهية مع حبل تعليق عملي.', wholesale: 140 },
  { page: 132, sub: 'صبات بلوتوث', name: 'سماعة بلوتوث شكل موتوسيكل BDT MOTO2 (منفذ تايب سي)', desc: 'تصميم موتوسيكل رياضي رائع مع شحن تايب سي.', wholesale: 260 },

  // ==================== 5. مبردات الهاتف ====================
  { page: 59, sub: 'مبردات الهاتف', name: 'مبرد هاتف مغناطيسي للألعاب MEMO CX06', desc: 'تبريد فائق السرعة وتثبيت مغناطيسي ثابت للألعاب الثقيلة.', wholesale: 395 },
  { page: 61, sub: 'مبردات الهاتف', name: 'مبرد هاتف للألعاب K52 بمشابك تثبيت', desc: 'تبريد فعال وصوت هادئ مناسب لجميع أحجام الهواتف.', wholesale: 285 },
  { page: 63, sub: 'مبردات الهاتف', name: 'مبرد هاتف للألعاب K56 بمشابك وكابل', desc: 'أداء تبريد قوي يمنع سخونة الهاتف أثناء اللعب.', wholesale: 285 },
  { page: 65, sub: 'مبردات الهاتف', name: 'مبرد هاتف مغناطيسي مزود بباور بانك MEMO CX-12', desc: 'مبرد ألعاب مغناطيسي احترافي مزود ببطارية باور بانك مدمجة.', wholesale: 585 },
  { page: 66, sub: 'مبردات الهاتف', name: 'مبرد هاتف مغناطيسي MEMO CX07 قوة 15W', desc: 'تبريد قوي بقدرة 15W مع تثبيت مغناطيسي محكم.', wholesale: 395 },
  { page: 69, sub: 'مبردات الهاتف', name: 'مبرد هاتف للألعاب Game Winner Mobile Radiator', desc: 'مبرد اقتصادي عملي للألعاب والاستخدام اليومي.', wholesale: 130 },
  { page: 71, sub: 'مبردات الهاتف', name: 'مبرد هاتف مغناطيسي MEMO CX08 قوة 15W', desc: 'إصدار CX08 الاحترافي بقدرة 15W وتبريد سريع.', wholesale: 395 },
  { page: 73, sub: 'مبردات الهاتف', name: 'مبرد هاتف للألعاب والبث المباشر G6 Live Radiator', desc: 'خفيف الوزن ومثالي للبث المباشر والألعاب الطويلة.', wholesale: 130 },

  // ==================== 6. شواحن سيارة ====================
  { page: 18, sub: 'شواحن سيارة', name: 'شاحن سيارة شفاف DADU DC-127 قوة 55W PD Super VOOC (تايب سي)', desc: 'تصميم شفاف عصري بشحن فائق 55W PD مع كابل تايب سي.', wholesale: 160 },
  { page: 26, sub: 'شواحن سيارة', name: 'شاحن سيارة شفاف DADU DC-185 منفذين 3.4A Super VOOC (تايب سي)', desc: 'منفذان للشحن السريع مع كابل تايب سي.', wholesale: 100 },
  { page: 34, sub: 'شواحن سيارة', name: 'شاحن سيارة معدني DADU DC-169 قوة 30W Super VOOC (مايكرو)', desc: 'هيكل معدني متين وشحن سريع 30W مع كابل مايكرو.', wholesale: 100 },
  { page: 42, sub: 'شواحن سيارة', name: 'شاحن سيارة معدني DADU DC-169 قوة 30W Super VOOC (تايب سي)', desc: 'هيكل معدني أنيق وشحن سريع 30W مع كابل تايب سي.', wholesale: 105 },
  { page: 56, sub: 'شواحن سيارة', name: 'شاحن سيارة سريع Earldom قوة 30W PD (USB + Type-C)', desc: 'يدعم الشحن السريع PD و QC بقدرة 30W بمنفذي USB و Type-C.', wholesale: 175 },
  { page: 70, sub: 'شواحن سيارة', name: 'شاحن سيارة بمنفذين Earldom CCMBH قوة 2.4A (مايكرو)', desc: 'منفذان USB مع كابل مايكرو وحماية ضد زيادة التيار.', wholesale: 70 },
  { page: 130, sub: 'شواحن سيارة', name: 'شاحن سيارة بمنفذين Earldom CCUBC قوة 2.4A (تايب سي)', desc: 'شاحن سيارة عملي بمنفذين وكابل تايب سي.', wholesale: 75 },
  { page: 131, sub: 'شواحن سيارة', name: 'شاحن سيارة معدني COVO H02 T-C قوة 55W Super VOOC (تايب سي)', desc: 'تصميم معدني مدمج من سبائك الزنك بشحن فائق 55W.', wholesale: 160 },
  { page: 133, sub: 'شواحن سيارة', name: 'شاحن سيارة شفاف DADU DC-185 منفذين 3.4A Super VOOC (مايكرو)', desc: 'شاحن سيارة شفاف بمنفذين وكابل مايكرو.', wholesale: 97 },
  { page: 136, sub: 'شواحن سيارة', name: 'شاحن سيارة معدني صغير DADU DC-176 قوة 35W Super VOOC (تايب سي)', desc: 'حجم فائق الصغر مع حلقة سحب وشحن سريع 35W.', wholesale: 145 },
  { page: 137, sub: 'شواحن سيارة', name: 'شاحن سيارة سريع LDNIO C1 قوة 38W PD + QC3.0 (تايب سي)', desc: 'شحن فائق PD + QC3.0 بقدرة 38W مع كابل تايب سي.', wholesale: 335 },

  // ==================== 7. شواحن حائط ====================
  { page: 67, sub: 'شواحن حائط', name: 'شاحن حائط سريع X-POWER CH-02 منفذين USB (أسود)', desc: 'شاحن حائط بمنفذين USB بلون أسود متين — بانتظار تحديد السعر.', wholesale: null },
  { page: 100, sub: 'شواحن حائط', name: 'شاحن حائط STRONG CS01M قوة 3.1A (مايكرو)', desc: 'شاحن منزلي سريع 3.1A بكابل مايكرو — بانتظار تحديد السعر.', wholesale: null },
  { page: 121, sub: 'شواحن حائط', name: 'شاحن حائط سريع START ST-085 GaN 120W مع كابل 4 في 1', desc: 'شاحن فائق السرعة بتقنية GaN بقدرة 120W مع كابل 4 في 1 — بانتظار تحديد السعر.', wholesale: null },
  { page: 128, sub: 'شواحن حائط', name: 'شاحن حائط سريع STRONG S252A قوة 3.4A وكابل 1.5 متر (مايكرو)', desc: 'شحن سريع 3.4A مرفق بكابل طويل 1.5 متر.', wholesale: 78 },
  { page: 141, sub: 'شواحن حائط', name: 'شاحن حائط سريع X-POWER CH-03 منفذين USB (أبيض)', desc: 'شاحن حائط بمنفذين USB بلون أبيض — بانتظار تحديد السعر.', wholesale: null },
  { page: 144, sub: 'شواحن حائط', name: 'شاحن حائط منزلي Black Bear BC-05 قوة 3.4A منفذين USB (مايكرو)', desc: 'شاحن منزلي قوي بمنفذين USB — بانتظار تحديد السعر.', wholesale: null },
  { page: 145, sub: 'شواحن حائط', name: 'شاحن حائط سريع STRONG CS01T قوة 3.1A (تايب سي)', desc: 'شاحن منزلي سريع 3.1A بكابل تايب سي — بانتظار تحديد السعر.', wholesale: null },
  { page: 148, sub: 'شواحن حائط', name: 'شاحن حائط سريع شاومي Xiaomi 67W HyperCharge (تايب سي)', desc: 'شاحن شاومي أصلي بقدرة 67W مع كابل تايب سي وضمان.', wholesale: 180 },
  { page: 149, sub: 'شواحن حائط', name: 'شاحن حائط سريع شاومي Xiaomi 33W HyperCharge (تايب سي)', desc: 'شاحن شاومي أصلي بقدرة 33W مع كابل تايب سي وضمان.', wholesale: 170 },
  { page: 150, sub: 'شواحن حائط', name: 'شاحن حائط سريع Covo M-31-V8 قوة 25W Super VOOC (مايكرو)', desc: 'شاحن Covo أصلي بقدرة 25W مع كابل مايكرو وضمان.', wholesale: 120 },
  { page: 151, sub: 'شواحن حائط', name: 'شاحن حائط سريع Covo M-30-V8 قوة 30W Super VOOC (مايكرو)', desc: 'شاحن Covo بقدرة 30W Super VOOC مع كابل مايكرو وضمان.', wholesale: 140 },
  { page: 152, sub: 'شواحن حائط', name: 'شاحن حائط سريع Covo M-31-TC قوة 25W Super VOOC (تايب سي)', desc: 'شاحن Covo بقدرة 25W مع كابل تايب سي وضمان.', wholesale: 125 },
  { page: 153, sub: 'شواحن حائط', name: 'شاحن حائط سريع Covo M-30-TC قوة 30W Super VOOC (تايب سي)', desc: 'شاحن Covo بقدرة 30W Super VOOC مع كابل تايب سي وضمان.', wholesale: 145 },
  { page: 154, sub: 'شواحن حائط', name: 'شاحن حائط سريع Covo M-35-TC-TC قوة 45W PD GaN (تايب سي)', desc: 'شاحن GaN فائق السرعة 45W PD و Super VOOC مع كابل تايب سي.', wholesale: 175 },
  { page: 155, sub: 'شواحن حائط', name: 'رأس شاحن حائط منفذين USB من Covo M-15 قوة 2.4A (أسود)', desc: 'رأس شاحن بمنفذين USB من Covo بضمان وحماية كاملة.', wholesale: 58 },
  { page: 156, sub: 'شواحن حائط', name: 'شاحن حائط سريع أوبو OPPO 45W SuperVOOC (تايب سي)', desc: 'شاحن أوبو أصلي بقدرة 45W SuperVOOC مع كابل تايب سي وضمان.', wholesale: 145 },
  { page: 157, sub: 'شواحن حائط', name: 'شاحن حائط فائق السرعة شاومي Xiaomi 120W HyperCharge (تايب سي)', desc: 'شاحن شاومي أصلي بقدرة 120W HyperCharge مع كابل تايب سي وضمان.', wholesale: 205 },
  { page: 158, sub: 'شواحن حائط', name: 'شاحن حائط صغير STRONG ST-52 GaN قوة 65W (تايب سي)', desc: 'شاحن ميني GaN قوي 65W مع كابل تايب سي.', wholesale: 130 },
  { page: 159, sub: 'شواحن حائط', name: 'شاحن حائط فائق السرعة STRONG قوة 100W Super VOOC (تايب سي)', desc: 'شاحن سريع بقدرة 100W Super VOOC مع كابل تايب سي.', wholesale: 140 },
  { page: 160, sub: 'شواحن حائط', name: 'شاحن حائط سريع STRONG قوة 67W (تايب سي)', desc: 'شاحن STRONG بقدرة 67W مع كابل تايب سي.', wholesale: 120 },
  { page: 161, sub: 'شواحن حائط', name: 'شاحن حائط سريع STRONG قوة 65W Super VOOC (تايب سي)', desc: 'شاحن STRONG بقدرة 65W Super VOOC مع كابل تايب سي.', wholesale: 135 },

  // ==================== 8. كابلات شحن ====================
  { page: 162, sub: 'كابلات شحن', name: 'كابل شحن سريع Covo PD 20 TC-IP (تايب سي إلى آيفون 27W)', desc: 'كابل PD بقدرة 27W وطول 1 متر من تايب سي إلى آيفون بضمان.', wholesale: 90 },
  { page: 163, sub: 'كابلات شحن', name: 'كابل شحن سريع Covo C-30-TC-TC (تايب سي إلى تايب سي 65W)', desc: 'كابل شحن ونقل بيانات بقدرة 65W وطول 1 متر بضمان.', wholesale: 80 },
  { page: 164, sub: 'كابلات شحن', name: 'كابل شحن سريع Covo C-76 TC (USB إلى تايب سي 60W)', desc: 'كابل قوي بقدرة 60W لنقل البيانات والشحن السريع بضمان.', wholesale: 62 },
  { page: 165, sub: 'كابلات شحن', name: 'كابل شحن سريع Covo C-76 IP (USB إلى آيفون 27W)', desc: 'كابل شحن سريع للآيفون بقدرة 27W بضمان.', wholesale: 65 },
  { page: 166, sub: 'كابلات شحن', name: 'كابل شحن سريع Covo C-76 V8 (USB إلى مايكرو 60W)', desc: 'كابل مايكرو متين للشحن السريع بقدرة 60W بضمان.', wholesale: 58 },

  // Page 167: STRONG Braided Fast Data Cable (5 connectors)
  { page: 167, suffix: 'micro', sub: 'كابلات شحن', name: 'كابل شحن قماشي STRONG Braided سريع (مايكرو Micro)', desc: 'كابل مضفر بالقماش مقاوم للقطع — منفذ مايكرو.', wholesale: 38 },
  { page: 167, suffix: 'typec', sub: 'كابلات شحن', name: 'كابل شحن قماشي STRONG Braided سريع (تايب سي Type-C)', desc: 'كابل مضفر بالقماش مقاوم للقطع — منفذ تايب سي.', wholesale: 40 },
  { page: 167, suffix: 'iphone', sub: 'كابلات شحن', name: 'كابل شحن قماشي STRONG Braided سريع (آيفون Lightning)', desc: 'كابل مضفر بالقماش مقاوم للقطع — منفذ آيفون.', wholesale: 45 },
  { page: 167, suffix: 'c2c', sub: 'كابلات شحن', name: 'كابل شحن قماشي STRONG Braided سريع (تايب سي إلى تايب سي)', desc: 'كابل مضفر بالقماش مقاوم للقطع — تايب سي إلى تايب سي.', wholesale: 55 },
  { page: 167, suffix: 'c2ip', sub: 'كابلات شحن', name: 'كابل شحن قماشي STRONG Braided سريع (تايب سي إلى آيفون)', desc: 'كابل مضفر بالقماش مقاوم للقطع — تايب سي إلى آيفون.', wholesale: 62 },

  // Page 168: STRONG Fast Charger Data Cable (2 connectors)
  { page: 168, suffix: 'micro', sub: 'كابلات شحن', name: 'كابل شحن سريع STRONG Fast Charger (مايكرو Micro)', desc: 'كابل شحن ونقل بيانات سريع من STRONG — منفذ مايكرو.', wholesale: 38 },
  { page: 168, suffix: 'typec', sub: 'كابلات شحن', name: 'كابل شحن سريع STRONG Fast Charger (تايب سي Type-C)', desc: 'كابل شحن ونقل بيانات سريع من STRONG — منفذ تايب سي.', wholesale: 40 },

  // Page 169: STRONG 7A 87W Super Fast Data Cable (5 connectors)
  { page: 169, suffix: 'micro', sub: 'كابلات شحن', name: 'كابل شحن فائق السرعة STRONG 7A 87W (مايكرو Micro)', desc: 'كابل 7 أمبير سريع جداً حتى 87W — منفذ مايكرو.', wholesale: 38 },
  { page: 169, suffix: 'typec', sub: 'كابلات شحن', name: 'كابل شحن فائق السرعة STRONG 7A 87W (تايب سي Type-C)', desc: 'كابل 7 أمبير سريع جداً حتى 87W — منفذ تايب سي.', wholesale: 40 },
  { page: 169, suffix: 'iphone', sub: 'كابلات شحن', name: 'كابل شحن فائق السرعة STRONG 7A 87W (آيفون Lightning)', desc: 'كابل 7 أمبير سريع جداً — منفذ آيفون.', wholesale: 43 },
  { page: 169, suffix: 'c2c', sub: 'كابلات شحن', name: 'كابل شحن فائق السرعة STRONG 7A 87W (تايب سي إلى تايب سي)', desc: 'كابل 7 أمبير سريع جداً حتى 87W — تايب سي إلى تايب سي.', wholesale: 55 },
  { page: 169, suffix: 'c2ip', sub: 'كابلات شحن', name: 'كابل شحن فائق السرعة STRONG 7A 87W (تايب سي إلى آيفون)', desc: 'كابل 7 أمبير سريع جداً — تايب سي إلى آيفون.', wholesale: 64 },

  { page: 170, sub: 'كابلات شحن', name: 'كابل شحن سريع DADU DC-C209 طول 2 متر قوة 18W (تايب سي)', desc: 'طول مريح 2 متر مع شحن سريع 18W لمنفذ تايب سي.', wholesale: 78 },
  { page: 171, sub: 'كابلات شحن', name: 'كابل شحن سريع X195 قوة 2.4A (آيفون Lightning)', desc: 'كابل شحن عملي للآيفون بشدة تيار 2.4A.', wholesale: 14.5 },
  { page: 172, sub: 'كابلات شحن', name: 'كابل شحن سريع DADU DC-C209 طول 2 متر قوة 18W (آيفون)', desc: 'طول 2 متر مع شحن سريع 18W لأجهزة الآيفون.', wholesale: 85 },
  { page: 173, sub: 'كابلات شحن', name: 'كابل شحن سيليكون DADU DC-C162 Ice Silicone (تايب سي)', desc: 'خامة سيليكون ناعمة ومقاومة للتشابك لمنفذ تايب سي.', wholesale: 47 },
  { page: 174, sub: 'كابلات شحن', name: 'كابل شحن سريع Yesido CA121M قوة 2A (تايب سي)', desc: 'كابل Yesido أصلي عالي الجودة لمنفذ تايب سي.', wholesale: 65 },
  { page: 175, sub: 'كابلات شحن', name: 'كابل شحن معدني مضيء DADU PC-2258 قوة 25W (تايب سي)', desc: 'كابل معدني بإضاءة Rainbow بقدرة 25W لمنفذ تايب سي.', wholesale: 58 },
  { page: 176, sub: 'كابلات شحن', name: 'كابل شحن سريع Yesido CA121L قوة 2A (آيفون)', desc: 'كابل Yesido أصلي متين لأجهزة الآيفون.', wholesale: 65 },
  { page: 177, sub: 'كابلات شحن', name: 'كابل شحن قماشي AORAX 663 قوة 18W (مايكرو Micro)', desc: 'كابل مضفر باللون الأسود بقدرة 18W لمنفذ مايكرو.', wholesale: 55 },
  { page: 178, sub: 'كابلات شحن', name: 'كابل شحن جيلي DADU DC-C239 قوة 18W (مايكرو - برتقالي)', desc: 'خامة جيلي مرنة متينة بقدرة 18W لمنفذ مايكرو.', wholesale: 55 },
  { page: 179, sub: 'كابلات شحن', name: 'كابل شحن سريع بزاوية START ST-A012 قوة 18W (مايكرو)', desc: 'تصميم رأس بزاوية مريح للألعاب بقدرة 18W لمنفذ مايكرو.', wholesale: 34 },
  { page: 180, sub: 'كابلات شحن', name: 'كابل شحن معدني 4 في 1 من START ST-A017 قوة 60W PD', desc: 'كابل شامل 4 في 1 بقدرة 60W PD يجمع كل المنافذ في كابل واحد.', wholesale: 68 },
  { page: 181, sub: 'كابلات شحن', name: 'كابل شحن قماشي نايلون STORM STR-04 قوة 5A (تايب سي)', desc: 'كابل نايلون مضفر بشدة تيار 5A وطول 1 متر لمنفذ تايب سي.', wholesale: 75 },
  { page: 182, sub: 'كابلات شحن', name: 'كابل شحن سحب معدني 5 في 1 من DADU DC-C253 قوة 3A', desc: 'كابل سحب متعدد الرؤوس 5 في 1 عملي للسفر والسيارة.', wholesale: 130 },
  { page: 183, sub: 'كابلات شحن', name: 'كابل شحن معدني DADU DC-C211 قوة 3.0A (تايب سي)', desc: 'كابل معدني متين بقدرة 3.0A لمنفذ تايب سي.', wholesale: 45 },
  { page: 184, sub: 'كابلات شحن', name: 'كابل شحن سريع X196 قوة 2.4A (تايب سي)', desc: 'كابل شحن اقتصادي عملي 2.4A لمنفذ تايب سي.', wholesale: 11 },
  { page: 185, sub: 'كابلات شحن', name: 'كابل شحن سريع Yesido CA121M قوة 2A (مايكرو Micro)', desc: 'كابل Yesido أصلي عالي المتانة لمنفذ مايكرو.', wholesale: 58 },
  { page: 186, sub: 'كابلات شحن', name: 'كابل شحن سيليكون DADU DC-G376 قوة 25W (تايب سي)', desc: 'سيليكون ناعم مقاوم للقطع بشحن سريع 25W لمنفذ تايب سي.', wholesale: 48 },
  { page: 187, sub: 'كابلات شحن', name: 'كابل شحن معدني START ST-A019 طول 2 متر قوة 25W (مايكرو)', desc: 'طول 2 متر مع شحن سريع 25W لمنفذ مايكرو.', wholesale: 45 },
  { page: 188, sub: 'كابلات شحن', name: 'كابل شحن معدني مضيء DADU DC-C258 قوة 25W (مايكرو)', desc: 'كابل معدني بإضاءة Rainbow بقدرة 25W لمنفذ مايكرو.', wholesale: 55 },
  { page: 189, sub: 'كابلات شحن', name: 'كابل شحن سريع DADU DC-C257 قوة 18W (مايكرو)', desc: 'كابل شحن سريع 18W عملي ومتين لمنفذ مايكرو.', wholesale: 42 },
  { page: 190, sub: 'كابلات شحن', name: 'كابل شحن سيليكون DADU DC-C162 Ice Silicone (مايكرو)', desc: 'كابل سيليكون مقاوم للتشابك لمنفذ مايكرو.', wholesale: 45 },
  { page: 191, sub: 'كابلات شحن', name: 'كابل شحن معدني DADU DC-C211 قوة 3.0A (مايكرو)', desc: 'كابل معدني متين بقدرة 3.0A لمنفذ مايكرو.', wholesale: 43 },
  { page: 192, sub: 'كابلات شحن', name: 'كابل شحن S05V قوة 2.4A (مايكرو - أبيض)', desc: 'كابل شحن اقتصادي بشدة تيار 2.4A لمنفذ مايكرو.', wholesale: 9 },

  // ==================== 9. سماعات سلك و AUX ====================
  { page: 38, sub: 'سماعات سلك و AUX', name: 'سماعة سلك STRONG ST-03 Bass (منفذ 3.5mm - أسود)', desc: 'صوت Bass واضح ومايك للمكالمات بمنفذ 3.5 مم.', wholesale: 35 },
  { page: 44, sub: 'سماعات سلك و AUX', name: 'سماعة سلك Champ L29 Bass (أبيض - 3.5mm)', desc: 'سماعة هاند فري اقتصادية خفيفة بصوت نقي.', wholesale: 12.5 },
  { page: 50, sub: 'سماعات سلك و AUX', name: 'سماعة سلك STRONG ST-83 Bass (أسود - 3.5mm)', desc: 'صوت ستيريو Bass قوي وتصميم مريح للأذن.', wholesale: 35 },
  { page: 60, sub: 'سماعات سلك و AUX', name: 'سماعة سلك STRONG ST-15 Stereo (أبيض - 135 سم)', desc: 'سلك بطول مريح 135 سم وصوت ستيريو نقي.', wholesale: 35 },
  { page: 72, sub: 'سماعات سلك و AUX', name: 'سماعة سلك DADU DH-080 Metallic Bass Hi-Fi (أسود)', desc: 'هيكل معدني فاخر وصوت Bass Hi-Fi عميق.', wholesale: 110 },
  { page: 76, sub: 'سماعات سلك و AUX', name: 'سماعة سلك STRONG ST-18 Super Bass بمايك (أبيض)', desc: 'صوت Super Bass واضح مع ميكروفون للمكالمات.', wholesale: 35 },
  { page: 80, sub: 'سماعات سلك و AUX', name: 'سماعة سلك DADU DH-082 Stereo Bass Hi-Fi (فضي)', desc: 'تصميم أنيق وصوت ستيريو Hi-Fi فائق النقاء.', wholesale: 110 },
  { page: 88, sub: 'سماعات سلك و AUX', name: 'سماعة سلك DADU DH-083 Stereo Hi-Fi (أسود وبرتقالي)', desc: 'تصميم رياضي مميز وصوت Hi-Fi قوي.', wholesale: 110 },
  { page: 92, sub: 'سماعات سلك و AUX', name: 'سماعة سلك STRONG ST-73 Hi-Fi (أبيض)', desc: 'سماعة سلك مريحة بصوت Hi-Fi متوازن.', wholesale: 35 },
  { page: 94, sub: 'سماعات سلك و AUX', name: 'سماعة سلك DADU Hi-Res Super Bass (أسود وفضي)', desc: 'دقة صوت عالية Hi-Res مع Bass قوي.', wholesale: 85 },
  { page: 102, sub: 'سماعات سلك و AUX', name: 'سماعة سلك DADU DH-028 Stereo Music (أسود)', desc: 'صوت ستيريو نقي مخصص للموسيقى والمكالمات.', wholesale: 85 },
  { page: 106, sub: 'سماعات سلك و AUX', name: 'سماعة سلك DADU DH-076 Hi-Fi Bass (أبيض وفضي)', desc: 'صوت Hi-Fi Bass مع تصميم معدني أنيق.', wholesale: 85 },
  { page: 109, sub: 'سماعات سلك و AUX', name: 'كابل صوت AUX تايب سي LDNIO LS-Y81c (USB-C إلى 3.5mm)', desc: 'كابل صوت Hi-Fi من تايب سي إلى AUX بطول 1 متر للسيارة والسماعات.', wholesale: 100 },
  { page: 110, sub: 'سماعات سلك و AUX', name: 'سماعة سلك AORAX HF-212 Stereo (أبيض)', desc: 'سماعة ستيريو نقية ومريحة للاستخدام اليومي.', wholesale: 65 },
  { page: 112, sub: 'سماعات سلك و AUX', name: 'كابل صوت AUX آيفون LDNIO LS-Y81i (Lightning إلى 3.5mm)', desc: 'كابل صوت Hi-Fi من آيفون إلى AUX بطول 1 متر للسيارة والسماعات.', wholesale: 110 },
  { page: 114, sub: 'سماعات سلك و AUX', name: 'كابل صوت AUX سوستة Earldom AUX12 طول 1.8 متر', desc: 'كابل AUX مرن بتصميم سوستة بطول 1.8 متر للسيارة.', wholesale: 62 },
  { page: 116, sub: 'سماعات سلك و AUX', name: 'سماعة سلك AORAX HF-210 Sport Stereo (أسود)', desc: 'سماعة رياضية بثبات عالٍ وصوت ستيريو نقي.', wholesale: 65 },
  { page: 118, sub: 'سماعات سلك و AUX', name: 'كابل صوت AUX بزاوية Earldom AUX21 (3.5mm)', desc: 'رأس بزاوية 90 درجة لنقل صوت نقي دون تشويش.', wholesale: 46 },
  { page: 122, sub: 'سماعات سلك و AUX', name: 'كابل صوت AUX مكدودو Mcdodo بزاوية (طول 1 متر)', desc: 'جودة Mcdodo العالية لنقل صوت ستيريو نقي.', wholesale: 30 },
  { page: 124, sub: 'سماعات سلك و AUX', name: 'سماعة سلك AORAX HF-201 Stereo (أبيض)', desc: 'سماعة أذن مريحة مع مايك واضح للمكالمات.', wholesale: 65 },
  { page: 125, sub: 'سماعات سلك و AUX', name: 'سماعة سلك Celebrat G6 High-Fidelity (أبيض)', desc: 'صوت واضح High-Fidelity وسلك مرن.', wholesale: 22 },
  { page: 126, sub: 'سماعات سلك و AUX', name: 'سماعة سلك BlueSpectrum F-1 Stereo (أبيض)', desc: 'صوت ستيريو نقي ومريح للأذن.', wholesale: 35 },
  { page: 135, sub: 'سماعات سلك و AUX', name: 'سماعة سلك Celebrat G13 Bass Stereo (أسود)', desc: 'سماعة سوداء بصوت Bass واضح ومناسب للمكالمات.', wholesale: 22 },
  { page: 138, sub: 'سماعات سلك و AUX', name: 'سماعة سلك STRONG ST-71 Best Voice (أبيض)', desc: 'صوت مكالمات نقي جداً ومريح للاستخدام الطويل.', wholesale: 35 },
  { page: 139, sub: 'سماعات سلك و AUX', name: 'سماعة سلك RECRSI EP-E42 Universal بمايك (أبيض)', desc: 'متوافقة مع جميع الأجهزة بمنفذ 3.5 مم مع مايك.', wholesale: 24 },
  { page: 140, sub: 'سماعات سلك و AUX', name: 'سماعة سلك STRONG ST-87 / ST-47 معدنية (ألوان متعددة)', desc: 'سماعة معدنية أنيقة متعددة الألوان — بانتظار تحديد السعر.', wholesale: null },
  { page: 142, sub: 'سماعات سلك و AUX', name: 'سماعة سلك STRONG ST-26 Hi-Fi Audio (أبيض)', desc: 'جودة صوت Hi-Fi عالية مع عزل مريح للأذن.', wholesale: 35 },
  { page: 143, sub: 'سماعات سلك و AUX', name: 'سماعة سلك YSION X4 Extra Bass (أبيض)', desc: 'صوت Extra Bass واضح بسعر اقتصادي.', wholesale: 21 },
  { page: 147, sub: 'سماعات سلك و AUX', name: 'سماعة سلك SY-30 Extra Bass Hi-Fi (فضي)', desc: 'سماعة سلك اقتصادية بصوت Extra Bass واضح.', wholesale: 17 },

  // ==================== 10. العناية الشخصية ====================
  { page: 16, sub: 'العناية الشخصية', name: 'ماكينة حلاقة وتحديد Kemei KM-099 المعدنية الذهبية (شحن USB)', desc: 'شفرات دقيقة للتحديد والزيرو بهيكل معدني ذهبي وشحن USB.', wholesale: 170 },
  { page: 20, sub: 'العناية الشخصية', name: 'ماكينة حلاقة وتحديد احترافية Kemei المعدنية الذهبية', desc: 'تصميم معدني فاخر للحلاقة الدقيقة والتدريج.', wholesale: 170 },
  { page: 85, sub: 'العناية الشخصية', name: 'ماكينة إزالة الشعر للسيدات Kemei KM-200A متعددة الرؤوس', desc: 'إزالة شعر ناعمة وسريعة برؤوس متعددة قابلة للشحن.', wholesale: 440 },
  { page: 87, sub: 'العناية الشخصية', name: 'ماكينة إزالة الشعر للسيدات Kemei KM-189A القابلة للشحن', desc: 'أداء احترافي لطيف على البشرة مع بطارية قابلة للشحن.', wholesale: 560 },
  { page: 89, sub: 'العناية الشخصية', name: 'ماكينة إزالة الشعر للسيدات Kemei الكهربائية المدمجة', desc: 'تصميم عملي مدمج وسهل الاستخدام اليومي.', wholesale: 340 },
  { page: 91, sub: 'العناية الشخصية', name: 'طقم العناية والتجميل للسيدات 6 في 1 من Kemei KM-7115 بشاشة LED', desc: 'طقم متكامل 6 في 1 برؤوس متعددة وشاشة LED رقمية.', wholesale: 845 },
  { page: 93, sub: 'العناية الشخصية', name: 'ماكينة حلاقة وإزالة شعر للسيدات 4 في 1 من Kemei', desc: '4 رؤوس متنوعة للعناية الكاملة وإزالة الشعر بسهولة.', wholesale: 520 },
  { page: 95, sub: 'العناية الشخصية', name: 'مكواة فرد شعر احترافية Kemei KM-974', desc: 'تسخين سريع وتوزيع حرارة متساوٍ لشعر ناعم ولامع.', wholesale: 310 },
  { page: 97, sub: 'العناية الشخصية', name: 'مكواة فرد شعر احترافية Kemei KM-467P', desc: 'ألواح سيراميك ناعمة لفرد الشعر بسرعة وأمان.', wholesale: 310 },
  { page: 98, sub: 'العناية الشخصية', name: 'مكواة فرد شعر احترافية BUBO Hair Iron', desc: 'تصميم خفيف وسريع التسخين للاستخدام اليومي.', wholesale: 215 },
  { page: 101, sub: 'العناية الشخصية', name: 'ماكينة حلاقة وتنعيم Kemei (أبيض وأزرق)', desc: 'ماكينة تنعيم دقيقة ومريحة للبشرة.', wholesale: 230 },
  { page: 103, sub: 'العناية الشخصية', name: 'ماكينة حلاقة وتحديد Kemei احترافية (أسود)', desc: 'موتور قوي وشفرات حادة لتحديد اللحية والشعر بدقة.', wholesale: 375 },
  { page: 105, sub: 'العناية الشخصية', name: 'ماكينة حلاقة وتحديد Kemei (أسود وأصفر)', desc: 'تحديد زيرو احترافي ببطارية طويلة العمر.', wholesale: 430 },
  { page: 107, sub: 'العناية الشخصية', name: 'ماكينة حلاقة وتحديد Kemei بشاشة رقمية (ألوان متدرجة)', desc: 'شاشة رقمية لنسبة البطارية وتصميم معدني متدرج أنيق.', wholesale: 490 },
  { page: 108, sub: 'العناية الشخصية', name: 'ماكينة حلاقة وتحديد Kemei American Design بشاشة ديجيتال', desc: 'تصميم احترافي بشاشة ديجيتال وقوة قص فائقة.', wholesale: 495 },
  { page: 111, sub: 'العناية الشخصية', name: 'ماكينة حلاقة شعر ولحية Kemei KM-1028 الكهربائية', desc: 'مناسبة لقص الشعر وتهذيب اللحية مع أمشاط تدريج.', wholesale: 310 },
  { page: 113, sub: 'العناية الشخصية', name: 'ماكينة حلاقة كهربائية احترافية Kemei KM-C609', desc: 'طلاء معدني فاخر وقوة أداء عالية للصالونات والمنزل.', wholesale: 510 },
  { page: 115, sub: 'العناية الشخصية', name: 'ماكينة قص شعر احترافية Kemei KM-8845 (أبيض)', desc: 'ماكينة قص شعر قوية بدقة عالية وتصميم مريح لليد.', wholesale: 430 },
  { page: 117, sub: 'العناية الشخصية', name: 'ماكينة تشذيب وتحديد اللحية والجسم Kemei USB Trimmer', desc: 'تصميم مريح للتحديد الدقيق للوجه والجسم بشحن USB.', wholesale: 490 },
  { page: 119, sub: 'العناية الشخصية', name: 'ماكينة حلاقة وتنعيم Kemei Perfect Shaving (فضي)', desc: 'حلاقة ناعمة ومريحة للبشرة الحساسة.', wholesale: 330 },
  { page: 120, sub: 'العناية الشخصية', name: 'ماكينة حلاقة وتحديد Kemei بشاشة رقمية (أزرق وذهبي)', desc: 'شاشة رقمية وشفرات زيرو حادة لتحديد احترافي.', wholesale: 430 },
  { page: 123, sub: 'العناية الشخصية', name: 'ماكينة حلاقة وتحديد Kemei بشاشة ديجيتال (برتقالي)', desc: 'شاشة ديجيتال وموتور هادئ وقوي للاستخدام اليومي.', wholesale: 350 },

  // ==================== 11. كشافات وطوارئ ====================
  { page: 74, sub: 'كشافات وطوارئ', name: 'كشاف يدوي قوي فائق الإضاءة High Power Flashlight', desc: 'إضاءة قوية بعيدة المدى وهيكل معدني متين قابل للشحن.', wholesale: 250 },
  { page: 78, sub: 'كشافات وطوارئ', name: 'كشاف ليزر قوي سداسي النواة Six Core Laser Cannon', desc: 'شعاع إضاءة ليزر فائق القوة للرحلات والتخييم والطوارئ.', wholesale: 360 },
  { page: 82, sub: 'كشافات وطوارئ', name: 'كشاف يدوي معدني قوي 5000m High Power Flashlight', desc: 'مدى إضاءة طويل وهيكل ألومنيوم متين مع حبل يد.', wholesale: 310 },
  { page: 86, sub: 'كشافات وطوارئ', name: 'كشاف يدوي تكتيكي قوي بعلبة حماية مبطنة', desc: 'كشاف زوم تكتيكي عملي داخل علبة حفظ متينة.', wholesale: 155 },
  { page: 90, sub: 'كشافات وطوارئ', name: 'كشاف طوارئ ليد طويل قابل للشحن LSIF LED Emergency Light', desc: 'إضاءة LED قوية وطويلة العمر للمنزل عند انقطاع الكهرباء.', wholesale: 285 },
  { page: 96, sub: 'كشافات وطوارئ', name: 'كشاف طوارئ ليد قابل للشحن LL-6806R (برتقالي)', desc: 'إضاءة ساطعة منتشرة وتصميم مدمج بمقبض حمل علوي.', wholesale: 155 },
  { page: 99, sub: 'كشافات وطوارئ', name: 'كشاف طوارئ ليد قابل للشحن FEIAN FA-606 (28+14+1 LED)', desc: 'كشاف متعدد الأوضاع بإضاءة أمامية وجانبية قوية.', wholesale: 115 },
  { page: 104, sub: 'كشافات وطوارئ', name: 'كشاف طوارئ ليد محمول SOOYA SY-518 (28 SMD LED)', desc: 'كشاف طوارئ خفيف بـ 28 لمبة SMD LED وإضاءة أمامية.', wholesale: 135 },
  { page: 134, sub: 'كشافات وطوارئ', name: 'كشاف طوارئ ليد قوي A-2013 بقدرة 8W + 30 LED (أسود)', desc: 'إضاءة أمامية 8W وجانبية 30 LED ببطارية طويلة المدى.', wholesale: 240 },
];

export const MOBILE_ACCESSORIES_PRODUCTS: SeedProductEntry[] = RAW_MOBILE_ACCESSORIES.map(
  (item, idx) => {
    const pageStr = String(item.page).padStart(3, '0');
    const id = item.suffix
      ? `sanad_mob_p${pageStr}_${item.suffix}`
      : `sanad_mob_p${pageStr}`;
    const hasPrice = typeof item.wholesale === 'number' && item.wholesale > 0;
    const basePrice = hasPrice ? Math.round(item.wholesale! * MARKUP_MULTIPLIER) : 0;
    const compareAtBasePrice =
      hasPrice && typeof item.compareWholesale === 'number' && item.compareWholesale > item.wholesale!
        ? Math.round(item.compareWholesale * MARKUP_MULTIPLIER)
        : undefined;

    return {
      id,
      name: item.name,
      description:
        item.desc ||
        `${item.name} — متوفر ضمن قسم إكسسوارات المحمول في متجر سند بتوصيل سريع.`,
      category: 'mobile_accessories',
      menuCategory: item.sub,
      basePrice,
      ...(compareAtBasePrice ? { compareAtBasePrice } : {}),
      costPrice: hasPrice ? item.wholesale! : 0,
      stock: 50,
      unitLabel: item.unitLabel || '1 قطعة',
      imageUrl: `/assets/mobile_accessories/p_${pageStr}.webp`,
      active: true,
      isOnOffer: Boolean(compareAtBasePrice),
      isBestSeller: hasPrice && idx % 11 === 0,
      soldCount: hasPrice ? 24 + ((idx * 17) % 140) : 0,
    };
  }
);
