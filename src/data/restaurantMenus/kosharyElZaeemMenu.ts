import { SeedProductEntry } from '../baseSeedProducts';

const ZAEEM_MERCHANT_ID = 'matrouh-rest-koshary-el-zaeem';
const ZAEEM_MERCHANT_NAME = 'كشري الزعيم';

function zaeemItem(
  slug: string,
  name: string,
  menuCategory: string,
  basePrice: number,
  imageFile: string,
  description: string,
  options?: {
    isBestSeller?: boolean;
    unitLabel?: string;
  }
): SeedProductEntry {
  return {
    id: `koshary_zaeem_${slug}`,
    name,
    description,
    category: 'restaurants_cafes',
    menuCategory,
    merchantId: ZAEEM_MERCHANT_ID,
    merchantShopName: ZAEEM_MERCHANT_NAME,
    basePrice,
    costPrice: Math.round(basePrice * 0.72),
    stock: 60,
    unitLabel: options?.unitLabel ?? 'علبة',
    imageUrl: `/assets/menus/koshary-el-zaeem/${imageFile}`,
    isBestSeller: Boolean(options?.isBestSeller),
    isOnOffer: false,
    active: true,
    soldCount: options?.isBestSeller ? 134 : 48,
  };
}

/**
 * Complete menu for كشري الزعيم (السوق — شارع عمر المختار، مرسى مطروح) — 18 items across 4 sections,
 * presented in Sanad's warm artisanal stoneware studio aesthetic with bespoke AI studio photography.
 */
export const KOSHARY_EL_ZAEEM_MENU_PRODUCTS: SeedProductEntry[] = [
  // ── علب الكشري (4) ──
  zaeemItem(
    'koshary_regular',
    'علبة كشري',
    'علب الكشري',
    30,
    'koshary-regular.webp',
    'علبة كشري الزعيم الأصلي من الأرز والعدس والمكرونة والحمص والبصل المقرمش مع الصلصة والدقة والشطة.',
    { isBestSeller: true, unitLabel: 'علبة' }
  ),
  zaeemItem(
    'koshary_super',
    'علبة سوبر',
    'علب الكشري',
    40,
    'koshary-super.webp',
    'علبة كشري سوبر بحجم أكبر ومكونات وفيرة من العدس والحمص والتقلية المقرمشة مع صلصة الزعيم.',
    { isBestSeller: true, unitLabel: 'علبة' }
  ),
  zaeemItem(
    'koshary_special',
    'علبة اسبيشال',
    'علب الكشري',
    50,
    'koshary-special.webp',
    'علبة كشري اسبيشال غنية بإضافات مضاعفة من الحمص والعدس والتقلية الذهبية مع الدقة والصلصة الحارة.',
    { isBestSeller: true, unitLabel: 'علبة' }
  ),
  zaeemItem(
    'koshary_zaeem',
    'علبة الزعيم',
    'علب الكشري',
    60,
    'koshary-zaeem.webp',
    'العلبة الملكية الأكبر من كشري الزعيم بحصة مشبعة وإضافات كاملة من التقلية والحمص والعدس والدقة.',
    { isBestSeller: true, unitLabel: 'علبة' }
  ),

  // ── طواجن المكرونة (9) ──
  zaeemItem(
    'tagine_meat',
    'طاجن لحمة',
    'طواجن المكرونة',
    50,
    'tagine-meat.webp',
    'طاجن مكرونة فرن ساخن باللحمة المفرومة المتبلة وصلصة الطماطم الغنية على طريقة الزعيم.',
    { isBestSeller: true, unitLabel: 'طاجن' }
  ),
  zaeemItem(
    'tagine_liver',
    'طاجن كبدة',
    'طواجن المكرونة',
    50,
    'tagine-liver.webp',
    'طاجن مكرونة فرن بالكبدة الإسكندراني المتبلة بالثوم والفلفل والكمون وصلصة الطماطم.',
    { unitLabel: 'طاجن' }
  ),
  zaeemItem(
    'tagine_chicken',
    'طاجن فراخ',
    'طواجن المكرونة',
    60,
    'tagine-chicken.webp',
    'طاجن مكرونة فرن بقطع الفراخ المتبلة والصلصة المتسبكة بنكهة شرقية غنية.',
    { isBestSeller: true, unitLabel: 'طاجن' }
  ),
  zaeemItem(
    'tagine_mix_meat',
    'طاجن ميكس لحمة',
    'طواجن المكرونة',
    70,
    'tagine-mix-meat.webp',
    'طاجن مكرونة ميكس غني بتشكيلة اللحوم المتبلة والصلصة المميزة مخبوز ساخناً في الفرن.',
    { unitLabel: 'طاجن' }
  ),
  zaeemItem(
    'tagine_mix_liver',
    'طاجن ميكس بالكبدة',
    'طواجن المكرونة',
    70,
    'tagine-mix-liver.webp',
    'طاجن مكرونة فرن بتوليفة شهية من الكبدة المتبلة والسجق والصلصة الغنية.',
    { unitLabel: 'طاجن' }
  ),
  zaeemItem(
    'tagine_liver_mozzarella',
    'طاجن كبدة بالموتزريلا',
    'طواجن المكرونة',
    75,
    'tagine-liver-mozzarella.webp',
    'طاجن مكرونة بالكبدة المتبلة مغطى بطبقة جبنة موتزاريلا سايحة ومحمرة في الفرن.',
    { unitLabel: 'طاجن' }
  ),
  zaeemItem(
    'tagine_mix_chicken',
    'طاجن ميكس فراخ',
    'طواجن المكرونة',
    80,
    'tagine-mix-chicken.webp',
    'طاجن مكرونة فرن بتشكيلة غنية من قطع الفراخ المتبلة والصلصة الغنية.',
    { unitLabel: 'طاجن' }
  ),
  zaeemItem(
    'tagine_meat_mozzarella',
    'طاجن لحمة بالموتزريلا',
    'طواجن المكرونة',
    80,
    'tagine-meat-mozzarella.webp',
    'طاجن مكرونة باللحمة المفرومة وصلصة الطماطم مغطى بطبقة سخية من الموتزاريلا الذهبية السايحة.',
    { isBestSeller: true, unitLabel: 'طاجن' }
  ),
  zaeemItem(
    'tagine_chicken_mozzarella',
    'طاجن فراخ بالموتزريلا',
    'طواجن المكرونة',
    85,
    'tagine-chicken-mozzarella.webp',
    'طاجن مكرونة بقطع الفراخ المتبلة والصلصة الغنية مع وش موتزاريلا محمر وسايح في الفرن.',
    { isBestSeller: true, unitLabel: 'طاجن' }
  ),

  // ── مشويات الزعيم (1) ──
  zaeemItem(
    'rotisserie_chicken_quarter',
    'ربع فرخة ورك شواية سوري',
    'مشويات الزعيم',
    120,
    'rotisserie-chicken.webp',
    'ربع فرخة (ورك) مشوية على الشواية بتتبيلة سوري شهية تقدم ساخنة مع الأرز والثومية والعيش والمخلل.',
    { isBestSeller: true, unitLabel: 'وجبة' }
  ),

  // ── إضافات ومشروبات (4) ──
  zaeemItem(
    'crispy_toast',
    'توست',
    'إضافات ومشروبات',
    10,
    'crispy-toast.webp',
    'عيش توست كشري محمص ومقرمش بخلطة الكمون والبهارات — الإضافة المفضلة بجانب الكشري.',
    { unitLabel: 'عبوة' }
  ),
  zaeemItem(
    'toppings_trio',
    'عدس + تقلية + حمص',
    'إضافات ومشروبات',
    10,
    'toppings-trio.webp',
    'ثلاثي إضافات الكشري الإضافية: عدس بجبة وبصل تقلية مقرمش وحمص شام طازج.',
    { unitLabel: 'إضافة' }
  ),
  zaeemItem(
    'water_small',
    'مياه صغيرة',
    'إضافات ومشروبات',
    10,
    'water-small.webp',
    'زجاجة مياه معدنية طبيعية باردة حجم صغير.',
    { unitLabel: 'زجاجة' }
  ),
  zaeemItem(
    'can_soda',
    'كانز جيب',
    'إضافات ومشروبات',
    20,
    'can-soda.webp',
    'علبة مشروب غازي مثلج (كانز) منعشة مع الكشري والطواجن.',
    { unitLabel: 'عبوة' }
  ),
];
