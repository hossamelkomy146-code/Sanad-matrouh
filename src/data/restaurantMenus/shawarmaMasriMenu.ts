import { SeedProductEntry } from '../baseSeedProducts';

const SHAWARMA_MASRI_MERCHANT_ID = 'matrouh-rest-shawarma-masri';
const SHAWARMA_MASRI_MERCHANT_NAME = 'شاورما مصري';

function shawarmaMasriItem(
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
    id: `shawarma_masri_${slug}`,
    name,
    description,
    category: 'restaurants_cafes',
    menuCategory,
    merchantId: SHAWARMA_MASRI_MERCHANT_ID,
    merchantShopName: SHAWARMA_MASRI_MERCHANT_NAME,
    basePrice,
    compareAtBasePrice: options?.compareAtBasePrice,
    costPrice: Math.round(basePrice * 0.72),
    stock: 60,
    unitLabel: options?.unitLabel ?? 'سندوتش',
    imageUrl: `/assets/menus/shawarma-masri/${imageFile}`,
    isBestSeller: Boolean(options?.isBestSeller),
    isOnOffer: Boolean(options?.isOnOffer),
    active: true,
    soldCount: options?.isBestSeller ? 142 : 52,
  };
}

/**
 * Complete menu for شاورما مصري (مرسى مطروح) — 12 items across 4 sections,
 * styled in Sanad's warm editorial cream-stone studio aesthetic with bespoke AI visuals.
 */
export const SHAWARMA_MASRI_MENU_PRODUCTS: SeedProductEntry[] = [
  // ── عروض واختراعات (2) ──
  shawarmaMasriItem(
    'raya',
    'رايا',
    'عروض واختراعات',
    110,
    'raya.webp',
    'اختراع رايا المميز من شاورما مصري: خبز كيزر سمسم محمص محشو شاورما متبلة مع صوص الجبنة الشيدر والطماطم والخيار المخلل والثومية بعرض خاص.',
    { isBestSeller: true, isOnOffer: true, compareAtBasePrice: 130, unitLabel: 'عرض' }
  ),
  shawarmaMasriItem(
    'sakina',
    'سكينة',
    'عروض واختراعات',
    150,
    'sakina.webp',
    'اختراع سكينة الفاخر بحجم جامبو محشو شاورما لحم مصري غنية مع بصل وطماطم وبقدونس وخيار مخلل وصوص الطحينة الكريمي.',
    { isBestSeller: true, unitLabel: 'سندوتش' }
  ),

  // ── شاورما لحم (2) ──
  shawarmaMasriItem(
    'beef_kaiser',
    'شاورما لحم كيزر',
    'شاورما لحم',
    70,
    'beef-kaiser.webp',
    'شاورما لحم بلدي بالتتبيلة المصرية الأصيلة في خبز كيزر طازج مع البقدونس والطماطم وصوص الطحينة.',
    { isBestSeller: true, unitLabel: 'سندوتش' }
  ),
  shawarmaMasriItem(
    'beef_french',
    'شاورما لحم فرنساوى',
    'شاورما لحم',
    110,
    'beef-french.webp',
    'شاورما لحم مصري وفيرة في خبز فرنساوي مقرمش بالسمسم مع الطماطم والبقدونس وصوص الطحينة الأصلي.',
    { isBestSeller: true, unitLabel: 'سندوتش' }
  ),

  // ── شاورما تندوري (2) ──
  shawarmaMasriItem(
    'tandoori_kaiser',
    'شاورما تندورى كيزر',
    'شاورما تندوري',
    55,
    'tandoori-kaiser.webp',
    'شاورما فراخ بتتبيلة التندوري المميزة في خبز كيزر طري مع صوص الثومية والمخلل.',
    { isBestSeller: true, unitLabel: 'سندوتش' }
  ),
  shawarmaMasriItem(
    'tandoori_french',
    'شاورما تندورى فرنساوى',
    'شاورما تندوري',
    85,
    'tandoori-french.webp',
    'شاورما فراخ تندوري ساخنة في خبز فرنساوي محمص بالسمسم مع صوص الثومية الكريمي.',
    { isBestSeller: true, unitLabel: 'سندوتش' }
  ),

  // ── بطاطس وإضافات ومشروبات (6) ──
  shawarmaMasriItem(
    'fries',
    'بطاطس',
    'بطاطس وإضافات ومشروبات',
    35,
    'fries.webp',
    'بطاطس محمرة ذهبية مقرمشة متبلة ببهارات شاورما مصري تقدم ساخنة.',
    { isBestSeller: true, unitLabel: 'باكت' }
  ),
  shawarmaMasriItem(
    'tahini',
    'طحينة',
    'بطاطس وإضافات ومشروبات',
    10,
    'tahini.webp',
    'علبة صوص طحينة مصري كريمي بالكمون والليمون — الإضافة الأساسية مع شاورما اللحم.',
    { unitLabel: 'علبة' }
  ),
  shawarmaMasriItem(
    'toumeya',
    'تومية',
    'بطاطس وإضافات ومشروبات',
    10,
    'toumeya.webp',
    'علبة صوص ثومية كريمي غني بالنكهة يناسب شاورما التندوري والبطاطس.',
    { unitLabel: 'علبة' }
  ),
  shawarmaMasriItem(
    'cucumber_pickles',
    'مخلل خيار',
    'بطاطس وإضافات ومشروبات',
    10,
    'cucumber-pickles.webp',
    'علبة شرائح خيار مخلل مقرمش بطعم متوازن بجانب الشاورما.',
    { unitLabel: 'علبة' }
  ),
  shawarmaMasriItem(
    'olives',
    'زيتون مخلل',
    'بطاطس وإضافات ومشروبات',
    10,
    'olives.webp',
    'علبة شرائح زيتون مخلل متبل بالأعشاب وزيت الزيتون.',
    { unitLabel: 'علبة' }
  ),
  shawarmaMasriItem(
    'water',
    'مياه',
    'بطاطس وإضافات ومشروبات',
    10,
    'water.webp',
    'زجاجة مياه معدنية طبيعية باردة.',
    { unitLabel: 'زجاجة' }
  ),
];
