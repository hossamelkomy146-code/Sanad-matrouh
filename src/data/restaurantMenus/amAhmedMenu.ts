import { SeedProductEntry } from '../baseSeedProducts';

const AA_MERCHANT_ID = 'matrouh-rest-am-ahmed';
const AA_MERCHANT_NAME = 'عم أحمد للمأكولات الشعبية';

function aaItem(
  slug: string,
  name: string,
  menuCategory: string,
  basePrice: number,
  imageUrl: string,
  description: string,
  options?: {
    isBestSeller?: boolean;
    unitLabel?: string;
  }
): SeedProductEntry {
  return {
    id: `aa_${slug}`,
    name,
    description,
    category: 'restaurants_cafes',
    menuCategory,
    merchantId: AA_MERCHANT_ID,
    merchantShopName: AA_MERCHANT_NAME,
    basePrice,
    costPrice: Math.round(basePrice * 0.72),
    stock: 80,
    unitLabel: options?.unitLabel ?? 'صنف',
    imageUrl,
    isBestSeller: Boolean(options?.isBestSeller),
    isOnOffer: false,
    active: true,
    soldCount: options?.isBestSeller ? 64 : 18,
  };
}

const IMG = (file: string) => `/assets/menus/am-ahmed/${file}`;

/**
 * Complete menu for عم أحمد للمأكولات الشعبية (أمام مديرية التربية والتعليم - مرسى مطروح) — 29 items.
 */
export const AM_AHMED_MENU_PRODUCTS: SeedProductEntry[] = [
  // ── السندوتشات ──
  aaItem(
    'shrimp_sandwich',
    'سندوتش جمبري',
    'السندوتشات',
    20,
    IMG('shrimp-sandwich.webp'),
    'سندوتش جمبري مقلي مقرمش في خبز بلدي طازج.',
    { isBestSeller: true, unitLabel: 'سندوتش' }
  ),
  aaItem(
    'foul_egg_sandwich',
    'سندوتش فول بالبيض',
    'السندوتشات',
    15,
    IMG('foul-egg-sandwich.webp'),
    'سندوتش فول مدمس ساخن مع شرائح البيض المسلوق والتوابل.',
    { isBestSeller: true, unitLabel: 'سندوتش' }
  ),
  aaItem(
    'mixed_egg_sandwich',
    'سندوتش مشكل بيض (بيض - بطاطس - طعمية)',
    'السندوتشات',
    15,
    '/src/assets/images/am_ahmed_mixed_egg_sandwich_1796500830922.jpg',
    'سندوتش فطار مشبع يجمع بين البيض والبطاطس المحمرة والطعمية الساخنة في خبز بلدي.',
    { isBestSeller: true, unitLabel: 'سندوتش' }
  ),
  aaItem(
    'foul_taameya_sandwich',
    'سندوتش فول على طعمية',
    'السندوتشات',
    10,
    IMG('foul-taameya-sandwich.webp'),
    'سندوتش فول مدمس مع طعمية مقرمشة وسلطة وطحينة.',
    { isBestSeller: true, unitLabel: 'سندوتش' }
  ),
  aaItem(
    'mixed_sandwich',
    'سندوتش مشكل (بطاطس - طعمية - باذنجان)',
    'السندوتشات',
    10,
    IMG('mixed-sandwich.webp'),
    'سندوتش مشكل يجمع بين البطاطس والطعمية والباذنجان المقلي بالتتبيلة.',
    { isBestSeller: true, unitLabel: 'سندوتش' }
  ),
  aaItem(
    'foul_sandwich',
    'سندوتش فول',
    'السندوتشات',
    10,
    IMG('foul-sandwich.webp'),
    'سندوتش فول مدمس بالزيت والليمون والكمون والطحينة.',
    { unitLabel: 'سندوتش' }
  ),
  aaItem(
    'taameya_sandwich',
    'سندوتش طعمية',
    'السندوتشات',
    10,
    IMG('taameya-sandwich.webp'),
    'سندوتش طعمية مصرية مقرمشة بالسلطة الخضراء والطحينة.',
    { isBestSeller: true, unitLabel: 'سندوتش' }
  ),
  aaItem(
    'fries_sandwich',
    'سندوتش بطاطس',
    'السندوتشات',
    10,
    IMG('fries-sandwich.webp'),
    'سندوتش بطاطس محمرة ذهبية مقرمشة في عيش بلدي.',
    { unitLabel: 'سندوتش' }
  ),
  aaItem(
    'chips_sandwich',
    'سندوتش شيبسي',
    'السندوتشات',
    10,
    IMG('chips-sandwich.webp'),
    'سندوتش شيبسي مقرمش طازج في خبز بلدي.',
    { unitLabel: 'سندوتش' }
  ),
  aaItem(
    'mashed_potato_sandwich',
    'سندوتش بطاطس مهروسة',
    'السندوتشات',
    10,
    IMG('mashed-potato-sandwich.webp'),
    'سندوتش بطاطس مهروسة بالزبدة والتوابل الدافئة.',
    { unitLabel: 'سندوتش' }
  ),
  aaItem(
    'moussaka_sandwich',
    'سندوتش مسقعة',
    'السندوتشات',
    10,
    IMG('moussaka-sandwich.webp'),
    'سندوتش مسقعة بلدي بالباذنجان والفلفل وصلصة الطماطم.',
    { unitLabel: 'سندوتش' }
  ),
  aaItem(
    'eggplant_sandwich',
    'سندوتش باذنجان',
    'السندوتشات',
    10,
    IMG('eggplant-sandwich.webp'),
    'سندوتش باذنجان مقلي متبل بالدقة والثوم والخل.',
    { unitLabel: 'سندوتش' }
  ),
  aaItem(
    'baba_ghanoush_sandwich',
    'سندوتش بابا غنوج',
    'السندوتشات',
    10,
    IMG('baba-ghanoush-sandwich.webp'),
    'سندوتش بابا غنوج مشوي بالطحينة والليمون.',
    { unitLabel: 'سندوتش' }
  ),
  aaItem(
    'cheese_sandwich',
    'سندوتش جبنة',
    'السندوتشات',
    10,
    IMG('cheese-sandwich.webp'),
    'سندوتش جبنة بالطماطم والخضار الطازج.',
    { unitLabel: 'سندوتش' }
  ),
  aaItem(
    'shakshuka_sandwich',
    'سندوتش شكشوكة',
    'السندوتشات',
    10,
    IMG('shakshuka-sandwich.webp'),
    'سندوتش شكشوكة بيض بالطماطم والفلفل المتبل.',
    { unitLabel: 'سندوتش' }
  ),

  // ── العلب والأطباق ──
  aaItem(
    'foul_box',
    'علبة فول',
    'العلب والأطباق',
    15,
    IMG('foul-box.webp'),
    'علبة فول مدمس ساخن بالزيت الحار والطحينة والتوابل.',
    { isBestSeller: true, unitLabel: 'علبة' }
  ),
  aaItem(
    'shakshuka_box',
    'علبة شكشوكة',
    'العلب والأطباق',
    15,
    IMG('shakshuka-box.webp'),
    'علبة شكشوكة ساخنة بالبيض والطماطم والفلفل الأخضر.',
    { unitLabel: 'علبة' }
  ),
  aaItem(
    'moussaka_box',
    'علبة مسقعة',
    'العلب والأطباق',
    15,
    IMG('moussaka-box.webp'),
    'علبة مسقعة بلدي غنية بالباذنجان والفلفل والصلصة.',
    { unitLabel: 'علبة' }
  ),
  aaItem(
    'baba_ghanoush_box',
    'علبة بابا غنوج',
    'العلب والأطباق',
    10,
    IMG('baba-ghanoush-box.webp'),
    'علبة بابا غنوج كريمي بالطحينة وزيت الزيتون.',
    { unitLabel: 'علبة' }
  ),
  aaItem(
    'eggplant_box',
    'علبة باذنجان',
    'العلب والأطباق',
    10,
    IMG('eggplant-box.webp'),
    'علبة باذنجان مقلي بالدقة والثوم والفلفل الأخضر.',
    { unitLabel: 'علبة' }
  ),
  aaItem(
    'mashed_potato_box',
    'علبة بطاطس مهروسة',
    'العلب والأطباق',
    10,
    IMG('mashed-potato-box.webp'),
    'علبة بطاطس مهروسة ناعمة وساخنة.',
    { unitLabel: 'علبة' }
  ),
  aaItem(
    'shrimp_fries_plate',
    'طبق جمبري',
    'العلب والأطباق',
    10,
    IMG('shrimp-fries-plate.webp'),
    'طبق بطاطس جمبري مقرمشة ومتبلة بالبهارات.',
    { unitLabel: 'طبق' }
  ),
  aaItem(
    'old_cheese_plate',
    'طبق جبنة قديمة',
    'العلب والأطباق',
    10,
    IMG('old-cheese-plate.webp'),
    'طبق جبنة قديمة بالطحينة والطماطم والخضار.',
    { unitLabel: 'طبق' }
  ),

  // ── الإضافات والسلطات ──
  aaItem(
    'taameya_patty',
    'قرص طعمية',
    'الإضافات والسلطات',
    3,
    IMG('taameya-patty.webp'),
    'قرص طعمية ساخن مقرمش بالسمسم والكزبرة.',
    { isBestSeller: true, unitLabel: 'قرص' }
  ),
  aaItem(
    'bread_loaf',
    'رغيف عيش',
    'الإضافات والسلطات',
    2,
    IMG('bread-loaf.webp'),
    'رغيف عيش بلدي طازج ساخن.',
    { unitLabel: 'رغيف' }
  ),
  aaItem(
    'pickles',
    'مخلل',
    'الإضافات والسلطات',
    10,
    IMG('pickles.webp'),
    'طبق مخلل مشكل بلدي طازج.',
    { unitLabel: 'طبق' }
  ),
  aaItem(
    'pickled_eggplant',
    'باذنجان مخلل',
    'الإضافات والسلطات',
    10,
    IMG('pickled-eggplant.webp'),
    'طبق باذنجان مخلل محشي بالدقة والثوم والليمون.',
    { unitLabel: 'طبق' }
  ),
  aaItem(
    'tomato_cucumber_slices',
    'طماطم وخيار (شرائح)',
    'الإضافات والسلطات',
    10,
    IMG('tomato-cucumber-slices.webp'),
    'طبق شرائح طماطم وخيار وبصل وفلفل أخضر طازج.',
    { unitLabel: 'طبق' }
  ),
  aaItem(
    'green_salad_plate',
    'طبق سلطة خضراء',
    'الإضافات والسلطات',
    10,
    IMG('green-salad-plate.webp'),
    'طبق سلطة خضراء بلدي طازجة بالليمون والتوابل.',
    { unitLabel: 'طبق' }
  ),
];
