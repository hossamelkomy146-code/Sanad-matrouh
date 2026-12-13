import { MealSizeOption } from '../../types';
import { SeedProductEntry } from '../baseSeedProducts';

const KOFTA_W_TARB_MERCHANT_ID = 'matrouh-rest-kofta-w-tarb';
const KOFTA_W_TARB_MERCHANT_NAME = 'كفتة وطرب';

function koftaWTarbItem(
  slug: string,
  name: string,
  menuCategory: string,
  basePrice: number,
  imageUrl: string,
  description: string,
  options?: {
    isBestSeller?: boolean;
    unitLabel?: string;
    mealSizes?: MealSizeOption[];
  }
): SeedProductEntry {
  return {
    id: `kofta_w_tarb_${slug}`,
    name,
    description,
    category: 'restaurants_cafes',
    menuCategory,
    merchantId: KOFTA_W_TARB_MERCHANT_ID,
    merchantShopName: KOFTA_W_TARB_MERCHANT_NAME,
    basePrice,
    costPrice: Math.round(basePrice * 0.72),
    stock: 70,
    unitLabel: options?.unitLabel ?? 'سندوتش',
    imageUrl,
    isBestSeller: Boolean(options?.isBestSeller),
    isOnOffer: false,
    mealSizes: options?.mealSizes,
    active: true,
    soldCount: options?.isBestSeller ? 168 : 62,
  };
}

/**
 * Complete active menu for مطعم كفتة وطرب (بجوار مطعم كوكو العربي، مرسى مطروح)
 * 17 verified items across 3 sections: السندوتشات، المقبلات، العصائر.
 */
export const KOFTA_W_TARB_MENU_PRODUCTS: SeedProductEntry[] = [
  // ── السندوتشات (9) ──
  koftaWTarbItem(
    'sandwich_kofta',
    'سندوتش كفتة',
    'السندوتشات',
    80,
    '/assets/menus/el-ahrar/sandwich-kofta.webp',
    'كفتة لحم بلدي مشوية على الفحم في عيش بلدي طازج مع طحينة وبقدونس وبصل سماق.',
    { isBestSeller: true }
  ),
  koftaWTarbItem(
    'sandwich_tarb',
    'سندوتش طرب',
    'السندوتشات',
    95,
    '/assets/menus/el-ahrar/sandwich-tarb.webp',
    'كفتة ملفوفة في المنديل البلدي ومشوية على الفحم حتى القرمشة مع طحينة وبقدونس.',
    { isBestSeller: true }
  ),
  koftaWTarbItem(
    'hawawshi',
    'حواوشي',
    'السندوتشات',
    65,
    '/assets/menus/el-ahrar/hawawshi-ahrar.webp',
    'رغيف حواوشي بلدي محشو لحم مفروم متبل بالبهارات والفلفل ومخبوز ساخن ومقرمش.',
    { isBestSeller: true, unitLabel: 'رغيف' }
  ),
  koftaWTarbItem(
    'sandwich_sausage',
    'سندوتش سجق',
    'السندوتشات',
    75,
    '/assets/menus/el-ahrar/sandwich-sausage.webp',
    'سجق بلدي متبل مشوي على الفحم مع صوص الطحينة والجرجير في خبز طازج.'
  ),
  koftaWTarbItem(
    'sandwich_tandoori_chicken',
    'سندوتش فراخ تندوري',
    'السندوتشات',
    75,
    '/assets/menus/shawarma-masri/tandoori-french.webp',
    'صدور دجاج متبلة بتتبيلة التندوري الغنية ومشوية على الفحم في خبز طازج.'
  ),
  koftaWTarbItem(
    'sandwich_kebab',
    'سندوتش كباب',
    'السندوتشات',
    110,
    '/assets/menus/el-ahrar/sandwich-kebab.webp',
    'قطع لحم بلدي طرية مشوية على الفحم بتتبيلة كفتة وطرب مع طحينة وبصل سماق.',
    { isBestSeller: true }
  ),
  koftaWTarbItem(
    'sandwich_roast_beef',
    'سندوتش روز بيف بقري',
    'السندوتشات',
    100,
    '/assets/menus/kofta-w-tarb/signature-sandwiches.webp',
    'شرائح روز بيف بقري طرية متبلة ومشوية مع صوص الطحينة وبصل السماق في خبز ساخن.'
  ),
  koftaWTarbItem(
    'sandwich_basbousa',
    'سندوتش البسبوسة',
    'السندوتشات',
    110,
    '/assets/menus/kofta-w-tarb/signature-sandwiches.webp',
    'قطع فيليه لحم بتلو وبقري ناعمة مشوية على الفحم على طريقة البسبوسة المصرية الشهيرة.',
    { isBestSeller: true }
  ),
  koftaWTarbItem(
    'sandwich_malfouf_kebda',
    'سندوتش ملفوف كبدة',
    'السندوتشات',
    110,
    '/assets/menus/el-ahrar/sandwich-liver.webp',
    'كبدة بلدي ملفوفة في المنديل ومشوية على الفحم مع طحينة وبقدونس وبصل سماق.'
  ),

  // ── المقبلات (5) ──
  koftaWTarbItem(
    'halal_whiskey',
    'ويسكي حلال',
    'المقبلات',
    20,
    '/assets/menus/abu-hamama/side-halal-whiskey.webp',
    'ماية سلطة بلدي متبلة بالكمون والليمون والشطة الخفيفة على أصول المشويات.',
    { unitLabel: 'كوب' }
  ),
  koftaWTarbItem(
    'fries',
    'بطاطس',
    'المقبلات',
    30,
    '/assets/menus/shawarma-masri/fries.webp',
    'بطاطس محمرة ذهبية مقرمشة تقدم ساخنة.',
    { unitLabel: 'طبق' }
  ),
  koftaWTarbItem(
    'mombar_4pcs',
    'ممبار (4 قطع)',
    'المقبلات',
    60,
    '/assets/menus/abdo-kofta/mombar.webp',
    '4 قطع ممبار بلدي محشو أرز بالخلطة والخضرة ومحمر مقرمش ساخن.',
    { isBestSeller: true, unitLabel: 'طبق' }
  ),
  koftaWTarbItem(
    'baba_ghanoush_sumac_onion',
    'بابا غنوج - بصل سماق',
    'المقبلات',
    10,
    '/assets/menus/el-ahrar/baba-ghanoush.webp',
    'اختر طبقك الجانبي المفضل: بابا غنوج مدخن بالطحينة أو بصل أحمر بالسماق.',
    {
      unitLabel: 'طبق',
      mealSizes: [
        { label: 'بابا غنوج', extraPrice: 0 },
        { label: 'بصل سماق', extraPrice: 0 },
      ],
    }
  ),
  koftaWTarbItem(
    'tahini_pickles_salad',
    'طحينة - مخلل - سلاطة',
    'المقبلات',
    10,
    '/assets/menus/el-ahrar/tahini.webp',
    'اختر طبقك الجانبي: طحينة بلدي أو مخلل مشكل أو سلاطة خضراء طازجة.',
    {
      unitLabel: 'طبق',
      mealSizes: [
        { label: 'طحينة', extraPrice: 0 },
        { label: 'مخلل', extraPrice: 0 },
        { label: 'سلاطة خضراء', extraPrice: 0 },
      ],
    }
  ),

  // ── العصائر (3) ──
  koftaWTarbItem(
    'water',
    'مياه',
    'العصائر',
    15,
    '/assets/menus/shawarma-masri/water.webp',
    'زجاجة مياه معدنية باردة.',
    { unitLabel: 'زجاجة' }
  ),
  koftaWTarbItem(
    'rayeb_mango',
    'رايب مانجو',
    'العصائر',
    20,
    '/assets/menus/kofta-w-tarb/rayeb-mango.webp',
    'لبن رايب كريمي مثلج بطعم المانجو الطبيعي المنعش مع المشويات.',
    { isBestSeller: true, unitLabel: 'كوب' }
  ),
  koftaWTarbItem(
    'v7_cola',
    'V7 Cola',
    'العصائر',
    30,
    '/assets/menus/kabsa-barqa/cola.webp',
    'مشروب V7 كولا غازي مثلج.',
    { unitLabel: 'كان' }
  ),
];
