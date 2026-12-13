import { MealAddonOption } from '../../types';
import { SeedProductEntry } from '../baseSeedProducts';

const KHEDIWY_MERCHANT_ID = 'matrouh-rest-koshary-el-khediwy';
const KHEDIWY_MERCHANT_NAME = 'كشري الخديوي';

const KOSHARY_ADDONS: MealAddonOption[] = [
  { label: 'حمص إضافي', price: 10 },
  { label: 'عدس إضافي', price: 10 },
  { label: 'شطة زيت', price: 10 },
  { label: 'صلصة إضافية', price: 10 },
  { label: 'تقلية مقرمشة', price: 10 },
  { label: 'إضافة كبدة', price: 20 },
];

function khediwyItem(
  slug: string,
  name: string,
  menuCategory: string,
  basePrice: number,
  imageUrl: string,
  description: string,
  options?: {
    isBestSeller?: boolean;
    unitLabel?: string;
    mealAddons?: MealAddonOption[];
  }
): SeedProductEntry {
  return {
    id: `koshary_khediwy_${slug}`,
    name,
    description,
    category: 'restaurants_cafes',
    menuCategory,
    merchantId: KHEDIWY_MERCHANT_ID,
    merchantShopName: KHEDIWY_MERCHANT_NAME,
    basePrice,
    costPrice: Math.round(basePrice * 0.72),
    stock: 80,
    unitLabel: options?.unitLabel ?? 'طبق',
    imageUrl,
    isBestSeller: Boolean(options?.isBestSeller),
    isOnOffer: false,
    mealAddons: options?.mealAddons,
    active: true,
    soldCount: options?.isBestSeller ? 175 : 58,
  };
}

/**
 * Complete active menu for كشري الخديوي (شارع الجلاء بجوار مطعم كمنة، مرسى مطروح)
 * 20 verified items across 5 sections, with optional printed add-ons attached to koshary bowls.
 */
export const KOSHARY_EL_KHEDIWY_MENU_PRODUCTS: SeedProductEntry[] = [
  // ── قسم الكشري (4) ──
  khediwyItem(
    'koshary_el_khediwy',
    'كشري الخديوي',
    'قسم الكشري',
    30,
    '/assets/menus/koshary-el-khediwy/koshary-hero.webp',
    'علبة كشري الخديوي الكلاسيكية بالأرز والمكرونة والعدس والحمص والصلصة والتقلية المقرمشة.',
    { isBestSeller: true, unitLabel: 'علبة', mealAddons: KOSHARY_ADDONS }
  ),
  khediwyItem(
    'koshary_super',
    'كشري سوبر',
    'قسم الكشري',
    35,
    '/assets/menus/koshary-el-zaeem/koshary-super.webp',
    'علبة كشري سوبر بحجم مشبع مع دقة الخل والثوم وصلصة الخديوي والتقلية.',
    { isBestSeller: true, unitLabel: 'علبة', mealAddons: KOSHARY_ADDONS }
  ),
  khediwyItem(
    'koshary_jumbo',
    'كشري جامبو',
    'قسم الكشري',
    40,
    '/assets/menus/koshary-el-zaeem/koshary-special.webp',
    'علبة كشري جامبو كبيرة غنية بالعدس والحمص والتقلية الذهبية والصلصة الساخنة.',
    { isBestSeller: true, unitLabel: 'علبة', mealAddons: KOSHARY_ADDONS }
  ),
  khediwyItem(
    'koshary_palestinian',
    'كشري فلسطيني',
    'قسم الكشري',
    50,
    '/assets/menus/koshary-el-khediwy/koshary-hero.webp',
    'علبة كشري فلسطيني العائلية المميزة من كشري الخديوي بجميع الإضافات السخية.',
    { isBestSeller: true, unitLabel: 'علبة', mealAddons: KOSHARY_ADDONS }
  ),

  // ── قسم الطواجن (6) ──
  khediwyItem(
    'tagine_minced_meat',
    'طاجن مكرونة لحمة مفرومة',
    'قسم الطواجن',
    50,
    '/assets/menus/koshary-el-zaeem/tagine-meat.webp',
    'طاجن مكرونة فرن باللحمة المفرومة المتبلة وصلصة الطماطم الغنية.',
    { isBestSeller: true, unitLabel: 'طاجن' }
  ),
  khediwyItem(
    'tagine_chicken',
    'طاجن مكرونة فراخ',
    'قسم الطواجن',
    55,
    '/assets/menus/koshary-el-zaeem/tagine-chicken.webp',
    'طاجن مكرونة فرن بقطع الدجاج المتبلة وصلصة الخديوي الساخنة.',
    { isBestSeller: true, unitLabel: 'طاجن' }
  ),
  khediwyItem(
    'tagine_mix_minced',
    'طاجن ميكس لحم مفروم',
    'قسم الطواجن',
    65,
    '/assets/menus/koshary-el-zaeem/tagine-mix-meat.webp',
    'طاجن ميكس غني باللحم المفروم المتبل والمكرونة في الفرن.',
    { unitLabel: 'طاجن' }
  ),
  khediwyItem(
    'tagine_mix_chicken',
    'طاجن ميكس فراخ',
    'قسم الطواجن',
    70,
    '/assets/menus/koshary-el-zaeem/tagine-mix-chicken.webp',
    'طاجن ميكس قطع فراخ متبلة مع المكرونة والصلصة الساخنة في الفرن.',
    { unitLabel: 'طاجن' }
  ),
  khediwyItem(
    'tagine_meat_mozzarella',
    'طاجن مكرونة لحم موتزاريلا',
    'قسم الطواجن',
    70,
    '/assets/menus/koshary-el-zaeem/tagine-meat-mozzarella.webp',
    'طاجن مكرونة لحم مفروم مغطى بطبقة غنية من جبنة الموتزاريلا الذائبة والمحمرة.',
    { isBestSeller: true, unitLabel: 'طاجن' }
  ),
  khediwyItem(
    'tagine_chicken_mozzarella',
    'طاجن مكرونة فراخ موتزاريلا',
    'قسم الطواجن',
    75,
    '/assets/menus/koshary-el-zaeem/tagine-chicken-mozzarella.webp',
    'طاجن مكرونة فراخ ساخن مغطى بطبقة جبنة موتزاريلا ذائبة في الفرن.',
    { isBestSeller: true, unitLabel: 'طاجن' }
  ),

  // ── الإضافات (6) ──
  khediwyItem(
    'addon_chickpeas',
    'حمص',
    'الإضافات',
    10,
    '/assets/menus/koshary-el-zaeem/toppings-trio.webp',
    'علبة حمص شامي مسلوق متبل بالكمون والليمون.',
    { unitLabel: 'علبة' }
  ),
  khediwyItem(
    'addon_lentils',
    'عدس',
    'الإضافات',
    10,
    '/assets/menus/koshary-el-zaeem/toppings-trio.webp',
    'علبة عدس بجبة مطهو بالكمون والتوابل المصرية.',
    { unitLabel: 'علبة' }
  ),
  khediwyItem(
    'addon_chili_oil',
    'شطة زيت',
    'الإضافات',
    10,
    '/assets/menus/koshary-el-zaeem/toppings-trio.webp',
    'علبة شطة زيت حارة أصلية لمحبي الطعم الحار.',
    { unitLabel: 'علبة' }
  ),
  khediwyItem(
    'addon_salsa',
    'صلصة',
    'الإضافات',
    10,
    '/assets/menus/koshary-el-zaeem/toppings-trio.webp',
    'علبة صلصة طماطم الخديوي الساخنة بالثوم والخل.',
    { unitLabel: 'علبة' }
  ),
  khediwyItem(
    'addon_taqleya',
    'تقلية',
    'الإضافات',
    10,
    '/assets/menus/koshary-el-zaeem/toppings-trio.webp',
    'علبة بصل مقرمش ذهبي محمر طازج.',
    { unitLabel: 'علبة' }
  ),
  khediwyItem(
    'addon_liver',
    'كبدة',
    'الإضافات',
    20,
    '/assets/menus/abdo-kofta/lamb-alex-liver-order.webp',
    'علبة كبدة إسكندراني متبلة لإضافتها على الكشري أو الطاجن.',
    { unitLabel: 'علبة' }
  ),

  // ── المقبلات (3) ──
  khediwyItem(
    'side_cucumber_pickles',
    'خيار مخلل',
    'المقبلات',
    10,
    '/assets/menus/shawarma-masri/cucumber-pickles.webp',
    'طبق خيار مخلل بلدي مقرمش.',
    { unitLabel: 'طبق' }
  ),
  khediwyItem(
    'side_green_salad',
    'سلطة خضراء',
    'المقبلات',
    10,
    '/assets/menus/el-ahrar/green-salad.webp',
    'طبق سلطة خضراء بلدي طازجة.',
    { unitLabel: 'طبق' }
  ),
  khediwyItem(
    'side_crispy_toast',
    'عيش توست',
    'المقبلات',
    10,
    '/assets/menus/koshary-el-zaeem/crispy-toast.webp',
    'كيس عيش شامي محمص مقرمش بالكمون.',
    { unitLabel: 'كيس' }
  ),

  // ── قسم الحلو (1) ──
  khediwyItem(
    'dessert_rice_pudding',
    'أرز بلبن',
    'قسم الحلو',
    20,
    '/assets/menus/kamna/oriental-desserts.webp',
    'علبة أرز بلبن كريمي طازج وبارد من حلواني الخديوي.',
    { isBestSeller: true, unitLabel: 'علبة' }
  ),
];
