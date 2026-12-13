import { SeedProductEntry } from '../baseSeedProducts';

const CC_MERCHANT_ID = 'matrouh-rest-chiko-chicken';
const CC_MERCHANT_NAME = 'دجاج تشيكو';

function ccItem(
  slug: string,
  name: string,
  menuCategory: string,
  basePrice: number,
  imageFile: string,
  description: string,
  options?: {
    isBestSeller?: boolean;
    isOnOffer?: boolean;
    compareAtBasePrice?: number;
    unitLabel?: string;
  }
): SeedProductEntry {
  return {
    id: `cc_${slug}`,
    name,
    description,
    category: 'restaurants_cafes',
    menuCategory,
    merchantId: CC_MERCHANT_ID,
    merchantShopName: CC_MERCHANT_NAME,
    basePrice,
    ...(options?.compareAtBasePrice ? { compareAtBasePrice: options.compareAtBasePrice } : {}),
    costPrice: Math.round(basePrice * 0.74),
    stock: 50,
    unitLabel: options?.unitLabel ?? 'وجبة',
    imageUrl: `/assets/menus/chiko-chicken/${imageFile}`,
    isBestSeller: Boolean(options?.isBestSeller),
    isOnOffer: Boolean(options?.isOnOffer),
    active: true,
    soldCount: options?.isOnOffer ? 96 : options?.isBestSeller ? 74 : 28,
  };
}

/**
 * Complete menu for دجاج تشيكو (شارع زاهر جلال، برج مارسيليا خلف موقف علم الروم، مرسى مطروح) — 22 items across 4 sections.
 */
export const CHIKO_CHICKEN_MENU_PRODUCTS: SeedProductEntry[] = [
  // ── عروض الميكس (4) ──
  ccItem(
    'mix_1',
    'وجبة الميكس 1',
    'عروض الميكس',
    335,
    'mix-1.webp',
    'عرض التوفير: نصف فرخة بروست مقرمشة + 4 قطع استربس ذهبي + بطاطس عائلي + كول سلو عائلي + 3 خبز كايزر طري + تومية.',
    { isBestSeller: true, isOnOffer: true, compareAtBasePrice: 395, unitLabel: 'عرض وجبة' }
  ),
  ccItem(
    'mix_2',
    'وجبة الميكس 2',
    'عروض الميكس',
    485,
    'mix-2.webp',
    'عرض العائلة: 3/4 فرخة بروست مقرمشة + 6 قطع استربس ذهبي + بطاطس عائلي + كول سلو عائلي + 5 خبز كايزر + 2 تومية.',
    { isBestSeller: true, isOnOffer: true, compareAtBasePrice: 560, unitLabel: 'عرض عائلي' }
  ),
  ccItem(
    'mix_3',
    'وجبة الميكس 3',
    'عروض الميكس',
    690,
    'mix-3.webp',
    'عرض اللمة الكبير: فرخة كاملة بروست + 8 قطع استربس + بطاطس عائلي + كول سلو عائلي + 6 خبز كايزر + 2 تومية + لتر بيبسي.',
    { isBestSeller: true, isOnOffer: true, compareAtBasePrice: 790, unitLabel: 'عرض عائلي' }
  ),
  ccItem(
    'mix_4',
    'وجبة الميكس 4',
    'عروض الميكس',
    975,
    'mix-4.webp',
    'ميجا وليمة تشيكو: فرخة ونصف بروست + 12 قطعة استربس + بطاطس عائلي + كول سلو عائلي + 10 خبز كايزر + 3 تومية + لتر بيبسي.',
    { isOnOffer: true, compareAtBasePrice: 1120, unitLabel: 'وليمة عائلية' }
  ),

  // ── وجبات بروست (3) ──
  ccItem(
    'quarter_broast',
    '¼ فرخة بروست',
    'وجبات بروست',
    120,
    'quarter-broast.webp',
    'ربع فرخة بروست مقرمشة بخلطة تشيكو الذهبية المتبلة.',
    { isBestSeller: true, unitLabel: 'وجبة' }
  ),
  ccItem(
    'half_broast',
    '½ فرخة بروست',
    'وجبات بروست',
    240,
    'half-broast.webp',
    'نصف فرخة بروست مقرمشة تقدم ساخنة مع بطاطس مقلية، خبز كايزر، وكاتشب.',
    { isBestSeller: true, unitLabel: 'وجبة' }
  ),
  ccItem(
    'whole_broast',
    'فرخة كاملة',
    'وجبات بروست',
    480,
    'whole-broast.webp',
    'فرخة بروست كاملة مقرمشة بخلطة تشيكو مع بطاطس محمرة وخبز كايزر وصلصة كاتشب.',
    { unitLabel: 'وجبة عائلية' }
  ),

  // ── الاستربس والسندوتشات (7) ──
  ccItem(
    'strips_3',
    '3 قطع استربس',
    'الاستربس والسندوتشات',
    100,
    'strips-3.webp',
    '3 قطع صدور دجاج استربس كرسبي مقرمشة تقدم مع بطاطس محمرة وخبز كايزر وكاتشب.',
    { unitLabel: 'وجبة' }
  ),
  ccItem(
    'strips_5',
    '5 قطع استربس',
    'الاستربس والسندوتشات',
    155,
    'strips-5.webp',
    '5 قطع صدور دجاج استربس ذهبية مقرمشة مع بطاطس محمرة وخبز كايزر وكاتشب.',
    { isBestSeller: true, unitLabel: 'وجبة' }
  ),
  ccItem(
    'strips_8',
    '8 قطع استربس',
    'الاستربس والسندوتشات',
    240,
    'strips-8.webp',
    '8 قطع استربس دجاج كرسبي تقدم في صينية مع بطاطس محمرة وخبز كايزر وكاتشب.',
    { unitLabel: 'وجبة' }
  ),
  ccItem(
    'strips_12',
    '12 قطع استربس',
    'الاستربس والسندوتشات',
    340,
    'strips-12.webp',
    '12 قطعة استربس دجاج مقرمشة عائلية مع بطاطس محمرة وخبز كايزر وصلصة كاتشب.',
    { unitLabel: 'وجبة عائلية' }
  ),
  ccItem(
    'strips_15',
    '15 قطع استربس',
    'الاستربس والسندوتشات',
    440,
    'strips-15.webp',
    '15 قطعة استربس دجاج ذهبي مقرمش للمشاركة مع بطاطس محمرة وخبز كايزر وكاتشب.',
    { unitLabel: 'وجبة عائلية' }
  ),
  ccItem(
    'strips_20',
    '20 قطع استربس',
    'الاستربس والسندوتشات',
    580,
    'strips-20.webp',
    '20 قطعة استربس دجاج كرسبي جامبو مع بطاطس محمرة وخبز كايزر وكاتشب.',
    { unitLabel: 'بوكس عائلي' }
  ),
  ccItem(
    'double_zinger',
    'دوبل زنجر',
    'الاستربس والسندوتشات',
    165,
    'double-zinger.webp',
    'سندوتش دوبل زنجر من طبقتين دجاج كرسبي حار مع جبنة شيدر ذائبة وخس طازج وصوص خاص في خبز بريوش بالسمسم.',
    { isBestSeller: true, unitLabel: 'سندوتش' }
  ),

  // ── إضافات ومشروبات (8) ──
  ccItem(
    'fries',
    'بطاطس',
    'إضافات ومشروبات',
    35,
    'fries.webp',
    'باكت بطاطس مقلية ذهبية مقرمشة ساخنة.',
    { unitLabel: 'باكت' }
  ),
  ccItem(
    'coleslaw',
    'كول سلو',
    'إضافات ومشروبات',
    35,
    'coleslaw.webp',
    'سلطة كول سلو طازجة بالكرنب والجزر المبشور والمايونيز الكريمي.',
    { unitLabel: 'علبة' }
  ),
  ccItem(
    'toumeya',
    'تومية',
    'إضافات ومشروبات',
    15,
    'toumeya.webp',
    'صوص تومية كريمي غني محضر طازجاً بجانب البروست والاستربس.',
    { unitLabel: 'علبة' }
  ),
  ccItem(
    'combo_fries_pepsi',
    'كومبو',
    'إضافات ومشروبات',
    50,
    'combo-fries-pepsi.webp',
    'إضافة كومبو تشمل باكت بطاطس مقلية مقرمشة مع مشروب بيبسي كانز بارد.',
    { unitLabel: 'كومبو' }
  ),
  ccItem(
    'kaiser',
    'كايزر',
    'إضافات ومشروبات',
    4,
    'kaiser.webp',
    'رغيف خبز كايزر طري وطازج.',
    { unitLabel: 'رغيف' }
  ),
  ccItem(
    'pepsi_can',
    'بيبسي كانز',
    'إضافات ومشروبات',
    20,
    'pepsi-can.webp',
    'علبة مشروب غازي بيبسي كانز مثلجة ومنعشة.',
    { unitLabel: 'كانز' }
  ),
  ccItem(
    'pepsi_liter',
    'بيبسي لتر',
    'إضافات ومشروبات',
    60,
    'pepsi-liter.webp',
    'زجاجة بيبسي عائلية بحجم لتر باردة ومثالية مع الوجبات العائلية.',
    { unitLabel: 'زجاجة لتر' }
  ),
  ccItem(
    'water',
    'ماية معدنية',
    'إضافات ومشروبات',
    10,
    'water.webp',
    'زجاجة مياه معدنية نقية وباردة.',
    { unitLabel: 'زجاجة' }
  ),
];
