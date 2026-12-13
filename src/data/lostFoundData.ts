export const LOST_FOUND_VISUALS = {
  hero: '/src/assets/images/lost_found_hero_matrouh_1795690016461.jpg',
  handover: '/src/assets/images/lost_found_handover_trust_1795690015714.jpg',
  essentials: '/src/assets/images/lost_found_essentials_grid_1795690017946.jpg',
};

export const MATROUH_LOST_FOUND_AREAS: readonly string[] = [
  'شارع إسكندرية ووسط البلد',
  'الكورنيش وشاطئ الغرام',
  'الليدو والعوام وبوسيت',
  'عجيبة والأبيض وكليوباترا',
  'علم الروم وسملا',
  'الكيلو 4 / الكيلو 7 / الكيلو 10',
  'الزهور والريفية والعزبة السودانية',
  'محطة القطار وموقف مطروح',
  'منطقة البنوك والمدارس والمستشفى العام',
  'الساحل الشمالي / رأس الحكمة / سيدي عبد الرحمن',
  'منطقة أخرى في محافظة مطروح',
];

export interface LostFoundSafetyGuideline {
  id: string;
  titleAr: string;
  titleEn: string;
  bodyAr: string;
  bodyEn: string;
}

export const LOST_FOUND_SAFETY_GUIDELINES: readonly LostFoundSafetyGuideline[] = [
  {
    id: 'privacy_guard',
    titleAr: 'احمِ بيانات البطاقات والأوراق الرسمية',
    titleEn: 'Protect Sensitive ID & Card Numbers',
    bodyAr:
      'لا تنشر الرقم القومي الكامل (14 رقماً) أو أرقام الكروت البنكية أو صورة مكشوفة للبطاقة؛ يكفي ذكر الاسم الأول أو وصف عام وترك علامة تحقق سرية للتأكد من صاحبها الحقيقي.',
    bodyEn:
      'Never post a full 14-digit National ID, bank card number, or unmasked ID photo; share general clues and use a secret verification question instead.',
  },
  {
    id: 'private_contact',
    titleAr: 'رقم هاتفك محمي ولا يُعرض للعامة',
    titleEn: 'Your Phone Number Stays Private',
    bodyAr:
      'لا تظهر أرقام الهواتف في لوحة البلاغات العامة لمنع الإزعاج؛ عند وجود تطابق، يُرسل صاحب الحاجة طلب استلام موثّق يصل لصاحب البلاغ وإشراف سند فقط.',
    bodyEn:
      'Phone numbers are never displayed publicly on the board; verified handover claims reach only the post author and Sanad supervisors.',
  },
  {
    id: 'safe_handover',
    titleAr: 'التسليم في مكان عام أو عبر مشرفي سند مجاناً',
    titleEn: 'Hand Over Safely or Via Sanad Free of Charge',
    bodyAr:
      'الخدمة مجتمعية ومجانية ١٠٠٪ بلا أي عمولة؛ يُنصح بالتسليم في مكان عام واضح داخل مطروح أو اختيار التنسيق عبر مشرفي متجر سند لضمان الأمان الكامل.',
    bodyEn:
      'This community service is 100% free with zero fees; meet in a busy public spot in Matrouh or opt to coordinate safely through Sanad supervisors.',
  },
];

/**
 * Checks whether text accidentally contains an exposed 14-digit Egyptian National ID
 * or 15–16 digit bank card number (Western or Arabic-Indic digits).
 */
export function containsSensitiveIdNumber(text: string): boolean {
  if (!text) return false;
  const normalized = text
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));
  if (/\d{14,}/.test(normalized)) return true;
  // Also catch spaced/dashed 16-digit bank card patterns like 4532-1234-5678-9012
  if (/(?:\d{4}[\s-]){3}\d{4}/.test(normalized)) return true;
  return false;
}
