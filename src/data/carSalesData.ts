import heroCarSaleImg from '../assets/images/car_sale_hero_1795688493225.jpg';
import inspectionCarSaleImg from '../assets/images/car_sale_inspection_1795688494373.jpg';
import handoverCarSaleImg from '../assets/images/car_sale_handover_1795688494032.jpg';
import {
  CAR_SALE_COMMISSION_1M_PLUS_EGP,
  CAR_SALE_COMMISSION_UNDER_1M_EGP,
  CAR_SALE_PRICE_THRESHOLD_EGP,
} from '../types';

export const CAR_SALE_VISUALS = {
  hero: heroCarSaleImg,
  inspection: inspectionCarSaleImg,
  handover: handoverCarSaleImg,
} as const;

export const CAR_SALE_BRANDS: readonly string[] = [
  'هيونداي (Hyundai)',
  'كيا (Kia)',
  'تويوتا (Toyota)',
  'نيسان (Nissan)',
  'شيفروليه (Chevrolet)',
  'إم جي (MG)',
  'فيات (Fiat)',
  'بيجو (Peugeot)',
  'رينو (Renault)',
  'شيري (Chery)',
  'بي واي دي (BYD)',
  'سكودا (Skoda)',
  'فولكس فاجن (VW)',
  'أوبل (Opel)',
  'سوزوكي (Suzuki)',
  'ميتسوبيشي (Mitsubishi)',
  'هوندا (Honda)',
  'مرسيدس (Mercedes-Benz)',
  'بي إم دبليو (BMW)',
  'أودي (Audi)',
  'مازدا (Mazda)',
  'فورد (Ford)',
  'سيتروين (Citroen)',
  'جيتور (Jetour)',
  'جيلي (Geely)',
  'ماركة أخرى',
] as const;

export const CAR_SALE_CITIES: readonly string[] = [
  'مرسى مطروح',
  'الساحل الشمالي / العلمين',
  'الإسكندرية',
  'القاهرة / الجيزة',
  'البحيرة',
  'الدلتا والمحافظات الأخرى',
] as const;

export interface CarSaleTrustCard {
  id: string;
  image: string;
  titleAr: string;
  titleEn: string;
  descAr: string;
  descEn: string;
}

export const CAR_SALE_TRUST_CARDS: CarSaleTrustCard[] = [
  {
    id: 'inspection_transparency',
    image: inspectionCarSaleImg,
    titleAr: 'فحص فني وقانوني قبل إتمام الاتفاق',
    titleEn: 'Technical & Legal Inspection First',
    descAr:
      'ننسّق لك جلسة المعاينة والفحص الفني والقانوني بوساطة كاملة من فريق سند دون أي تواصل عشوائي أو وسطاء غير معروفين.',
    descEn:
      'Sanad coordinates viewing and technical/legal inspection transparently without random direct calls or unverified brokers.',
  },
  {
    id: 'mediated_handover',
    image: handoverCarSaleImg,
    titleAr: 'تواصل آمن وموثّق بإشراف إدارة سند',
    titleEn: 'Verified Sanad Mediation & Protection',
    descAr:
      'يتم التواصل والتنسيق بين البائع والمشتري حصرياً عبر منصة سند دون إظهار أرقام الهواتف لحماية الطرفين من أي تحايل أو إزعاج.',
    descEn:
      'All communication between seller and buyer is coordinated exclusively through Sanad without exposing phone numbers to protect both parties.',
  },
];

export interface CarSaleLegalClause {
  numberAr: string;
  titleAr: string;
  pointsAr: string[];
}

/**
 * Exact verbatim legal & mediation charter required by Sanad Store for «سند بيع عربيتك».
 */
export const CAR_SALE_LEGAL_CLAUSES: readonly CarSaleLegalClause[] = [
  {
    numberAr: '١',
    titleAr: '١. طبيعة الدور وحدود المسؤولية (دور الوسيط)',
    pointsAr: [
      'يقتصر دور التطبيق على توفير مساحة تقنية لعرض وإدراج قوائم السيارات المستعملة والربط بين الأطراف، ولا يُعد التطبيق بائعاً أو مالكاً أو وكيلاً بالنيابة عن أي طرف.',
      'لا يتحمل التطبيق أي مسؤولية قانونية أو مالية أو تعويضية تجاه الحالة الفنية أو الميكانيكية أو الهيكلية للسيارة، أو سلامة أوراقها وملكيتها، أو دقة وصحة البيانات والصور التي يرفعها المستخدم.',
      'يلتزم المشتري بإجراء الفحص الفني والقانوني اللازم قبل إتمام أي اتفاق أو سداد أي مقابل.',
    ],
  },
  {
    numberAr: '٢',
    titleAr: '٢. فترة الفحص أو الضمان وآلية فض النزاعات',
    pointsAr: [
      'في حال إتاحة فترة فحص أو ضمان محددة عبر المنصة أو باتفاق أطراف العملية، يلتزم الطرفان بالمدد والضوابط المعلنة وقت الصفقة.',
      'عند نشوء نزاع أو اعتراض خلال الفترة المحددة، يلتزم الطرفان بتقديم المستندات وتقارير الفحص المعتمدة عبر قنوات الدعم داخل التطبيق خلال مهلة زمنية محددة.',
      'يتولى فريق الدعم أو الوساطة مراجعة المعطيات وتقديم مقترح تسوية ودي؛ وفي حال تعذر التوصل لاتفاق، يحق للطرفين اللجوء إلى الجهات المختصة وفق القوانين المعمول بها، مع التزام التطبيق بتقديم البيانات المتاحة بموجب طلب رسمي أو نظامي.',
    ],
  },
  {
    numberAr: '٣',
    titleAr: '٣. العمولة وحظر تبادل البيانات خارج المنصة',
    pointsAr: [
      'تبلغ عمولة المنصة 3,000 جنيه مصري للسيارات التي يقل سعرها عن مليون جنيه، و5,000 جنيه مصري للسيارات التي يبلغ سعرها مليون جنيه فأكثر، وتُعد هذه العمولة ضماناً لحق البائع والمشتري في إتمام صفقة آمنة وموثّقة بعيداً عن التحايل أو عمليات النصب.',
      'تُعد عمولة التطبيق مستحقة وفق الشروط المعلنة، وهي غير قابلة للاسترداد بعد إتمام الخدمة أو الصفقة الموجبة لها، إلا في الحالات الاستثنائية التي يحددها التطبيق صراحةً.',
      'يُحظر على المستخدمين تبادل أرقام الهواتف أو وسائل التواصل المباشرة أو محاولة إتمام الصفقات خارج المنصة للتحايل على الرسوم أو العمولات، ويحق للتطبيق تعليق أو إغلاق الحساب المخالف واتخاذ الإجراءات النظامية المناسبة.',
    ],
  },
] as const;

export const CAR_SALE_OWNER_PROTECTION_NOTE_AR =
  'تنبيه هام لصاحب العربية والمشتري: عمولة المنصة (3,000 ج.م للسيارات أقل من مليون جنيه، و5,000 ج.م للسيارات بمليون جنيه فأكثر) هي التي تضمن حقك الكامل في البيع والشراء عبر وساطة موثقة ومراقبة من إدارة سند، وتحميك من التحايل أو عمليات النصب في بيع وشراء السيارات. التواصل يتم حصرياً عن طريق منصة سند.';

export function calculateCarSaleCommission(priceEgp: number): number {
  const safePrice = Math.max(0, Math.round(Number(priceEgp) || 0));
  return safePrice >= CAR_SALE_PRICE_THRESHOLD_EGP
    ? CAR_SALE_COMMISSION_1M_PLUS_EGP
    : CAR_SALE_COMMISSION_UNDER_1M_EGP;
}

const ARABIC_INDIC_MAP: Record<string, string> = {
  '٠': '0',
  '١': '1',
  '٢': '2',
  '٣': '3',
  '٤': '4',
  '٥': '5',
  '٦': '6',
  '٧': '7',
  '٨': '8',
  '٩': '9',
  '۰': '0',
  '۱': '1',
  '۲': '2',
  '۳': '3',
  '۴': '4',
  '۵': '5',
  '۶': '6',
  '۷': '7',
  '۸': '8',
  '۹': '9',
};

function normalizeDigits(input: string): string {
  return input.replace(/[٠-٩۰-۹]/g, (ch) => ARABIC_INDIC_MAP[ch] ?? ch);
}

/**
 * Strictly blocks phone numbers, masked/spaced numbers, social media handles,
 * emails, and external contact invitations so buyers and sellers can ONLY
 * communicate through Sanad Platform Mediation.
 */
export function detectProhibitedContactInfo(text: string): {
  blocked: boolean;
  reasonAr: string;
} {
  if (!text || !text.trim()) {
    return { blocked: false, reasonAr: '' };
  }

  const normalized = normalizeDigits(text).toLowerCase();

  // 1. Direct or spaced/dashed Egyptian mobile numbers (010/011/012/015, +20, 0020)
  const compactDigits = normalized.replace(/[\s\-_.,/\\()+]+/g, '');
  if (/(?:0020|20)?0?1[0125]\d{7,}/.test(compactDigits)) {
    return {
      blocked: true,
      reasonAr:
        'يُحظر تماماً كتابة أي رقم موبايل أو رقم تواصل داخل الإعلان. التواصل يتم حصرياً عبر منصة سند.',
    };
  }

  // 2. Any contiguous or separator-spaced 8+ digit phone-like sequence
  const digitRuns = normalized.match(/(?:\d[\s\-_.,/\\()]*){8,}/g);
  if (digitRuns && digitRuns.length > 0) {
    return {
      blocked: true,
      reasonAr:
        'تم اكتشاف تسلسل أرقام يشبه رقم هاتف. يُحظر وضع أرقام اتصال في عنوان أو وصف السيارة.',
    };
  }

  // 3. Email addresses or URLs / social handles
  if (
    /@/.test(normalized) ||
    /(?:https?:\/\/|www\.|\.com\b|\.net\b|\.org\b|wa\.me|t\.me|fb\.com|facebook\.com|instagram\.com)/i.test(
      normalized
    )
  ) {
    return {
      blocked: true,
      reasonAr:
        'يُحظر وضع روابط خارجية أو بريد إلكتروني أو حسابات تواصل داخل الإعلان. إدارة سند هي الوسيط الوحيد المعتمد.',
    };
  }

  // 4. Explicit direct-contact solicitation words in Arabic or English
  if (
    /(?:واتس|واتساب|whatsapp|whats\s*app|تليجرام|تيلجرام|telegram|فيسبوك|فيس\s*بوك|facebook|انستجرام|انستا|instagram|فون|موبايل|تليفون|رقمي|اتصل\s*بي|اتصل\s*علي|كلمني|تواصل\s*خاص|ع\s*الخاص)/i.test(
      normalized
    )
  ) {
    return {
      blocked: true,
      reasonAr:
        'يُحظر ذكر كلمات تدعو للتواصل المباشر (مثل واتساب / فون / رقمي / فيسبوك). جميع المعاينات والاتصالات تتم عبر منصة سند فقط.',
    };
  }

  return { blocked: false, reasonAr: '' };
}
