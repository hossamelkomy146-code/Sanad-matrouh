import { SeedProductEntry } from '../baseSeedProducts';

const AH_MERCHANT_ID = 'matrouh-rest-asl-el-hekaya';
const AH_MERCHANT_NAME = 'أصل الحكاية';

function ahItem(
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
    id: `ahek_${slug}`,
    name,
    description,
    category: 'restaurants_cafes',
    menuCategory,
    merchantId: AH_MERCHANT_ID,
    merchantShopName: AH_MERCHANT_NAME,
    basePrice,
    costPrice: Math.round(basePrice * 0.76),
    stock: 70,
    unitLabel: options?.unitLabel ?? 'صنف',
    imageUrl,
    isBestSeller: Boolean(options?.isBestSeller),
    isOnOffer: false,
    active: true,
    soldCount: options?.isBestSeller ? 58 : 20,
  };
}

const IMG = (file: string) => `/assets/menus/asl-el-hekaya/${file}`;

/**
 * Complete menu for أصل الحكاية (مرسى مطروح) — 22 items across 4 sections.
 */
export const ASL_EL_HEKAYA_MENU_PRODUCTS: SeedProductEntry[] = [
  // ── الوجبات والمشويات ──
  ahItem(
    'lamb_chops_meal',
    'وجبة ريش ضاني',
    'الوجبات والمشويات',
    200,
    '/src/assets/images/ah_lamb_chops_meal_1796502414604.jpg',
    'وجبة ريش ضاني مشوية على الفحم تقدم مع أرز بسمتي أصفر وطحينة ومخلل وعيش طازج.',
    { isBestSeller: true, unitLabel: 'وجبة مشويات' }
  ),
  ahItem(
    'quarter_chicken_meal',
    'وجبة ربع فراخ',
    'الوجبات والمشويات',
    140,
    '/src/assets/images/ah_quarter_chicken_meal_1796502416617.jpg',
    'وجبة ربع فرخة مشوية على الفحم مع أرز بسمتي أصفر وسلطة طحينة ومخلل وعيش.',
    { isBestSeller: true, unitLabel: 'وجبة مشويات' }
  ),
  ahItem(
    'baladi_hawawshi',
    'حواوشي لحمة بلدي',
    'الوجبات والمشويات',
    60,
    '/src/assets/images/ah_baladi_hawawshi_1796502417115.jpg',
    'حواوشي أصل الحكاية محشو لحمة بلدي مفرومة بالتوابل الشرقية ومخبوز حتى القرمشة.',
    { isBestSeller: true, unitLabel: 'رغيف حواوشي' }
  ),

  // ── سندوتشات الفطار ──
  ahItem(
    'foul_sandwich',
    'سندوتش فول',
    'سندوتشات الفطار',
    10,
    IMG('foul-sandwich.webp'),
    'سندوتش فول مدمس ساخن بالزيت والليمون والكمون والطحينة في خبز طازج.',
    { isBestSeller: true, unitLabel: 'سندوتش' }
  ),
  ahItem(
    'taameya_sandwich',
    'سندوتش طعمية',
    'سندوتشات الفطار',
    10,
    IMG('taameya-sandwich.webp'),
    'سندوتش طعمية سخنة مقرمشة بالسمسم مع سلطة خضراء وطحينة.',
    { isBestSeller: true, unitLabel: 'سندوتش' }
  ),
  ahItem(
    'cheese_sandwich',
    'سندوتش جبنة',
    'سندوتشات الفطار',
    10,
    IMG('cheese-sandwich.webp'),
    'سندوتش جبنة بيضاء بالطماطم والخيار والفلفل وزيت الزيتون.',
    { unitLabel: 'سندوتش' }
  ),
  ahItem(
    'shakshouka_sandwich',
    'سندوتش شكشوكة',
    'سندوتشات الفطار',
    10,
    IMG('shakshouka-sandwich.webp'),
    'سندوتش بيض شكشوكة ساخن بالطماطم والفلفل والتوابل.',
    { isBestSeller: true, unitLabel: 'سندوتش' }
  ),
  ahItem(
    'fries_sandwich',
    'سندوتش بطاطس مقلية',
    'سندوتشات الفطار',
    10,
    IMG('fries-sandwich.webp'),
    'سندوتش صوابع بطاطس مقلية ذهبية ومقرمشة بالكاتشب والمايونيز.',
    { unitLabel: 'سندوتش' }
  ),
  ahItem(
    'mashed_potato_sandwich',
    'سندوتش بطاطس',
    'سندوتشات الفطار',
    10,
    IMG('mashed-potato-sandwich.webp'),
    'سندوتش بطاطس بيوريه مهروسة متبلة بالسمن والكمون.',
    { unitLabel: 'سندوتش' }
  ),
  ahItem(
    'chips_sandwich',
    'سندوتش شيبسي',
    'سندوتشات الفطار',
    10,
    IMG('chips-sandwich.webp'),
    'سندوتش شيبسي طازج مقرمش في عيش بلدي ساخن.',
    { unitLabel: 'سندوتش' }
  ),
  ahItem(
    'moussaka_sandwich',
    'سندوتش مسقعة',
    'سندوتشات الفطار',
    10,
    IMG('moussaka-sandwich.webp'),
    'سندوتش مسقعة بلدي بالباذنجان والفلفل والصلصة المتسبكة.',
    { unitLabel: 'سندوتش' }
  ),
  ahItem(
    'eggplant_sandwich',
    'سندوتش بتنجان',
    'سندوتشات الفطار',
    10,
    IMG('eggplant-sandwich.webp'),
    'سندوتش باذنجان مقلي بالدقة والخل والثوم والطحينة.',
    { unitLabel: 'سندوتش' }
  ),

  // ── علب الفطار ──
  ahItem(
    'foul_box',
    'علبة فول',
    'علب الفطار',
    15,
    IMG('foul-box.webp'),
    'علبة فول مدمس ساخن محوج بالطحينة والزيت والكمون والليمون.',
    { isBestSeller: true, unitLabel: 'علبة' }
  ),
  ahItem(
    'taameya_box',
    'علبة طعمية',
    'علب الفطار',
    15,
    IMG('taameya-box.webp'),
    'علبة أقراص طعمية سخنة مقرمشة بالسمسم والخضرة الطازجة.',
    { isBestSeller: true, unitLabel: 'علبة' }
  ),
  ahItem(
    'cheese_box',
    'علبة جبنة',
    'علب الفطار',
    15,
    IMG('cheese-box.webp'),
    'علبة سلطة جبنة بيضاء مع طماطم وخيار وزيتون وزيت.',
    { unitLabel: 'علبة' }
  ),
  ahItem(
    'shakshouka_box',
    'علبة شكشوكة',
    'علب الفطار',
    15,
    IMG('shakshouka-box.webp'),
    'علبة شكشوكة بلدي ساخنة بالبيض والطماطم والفلفل الأخضر.',
    { unitLabel: 'علبة' }
  ),
  ahItem(
    'fries_box',
    'علبة بطاطس مقلية',
    'علب الفطار',
    15,
    IMG('fries-box.webp'),
    'علبة بطاطس محمرة صوابع ذهبية مقرمشة.',
    { unitLabel: 'علبة' }
  ),
  ahItem(
    'mashed_potato_box',
    'علبة بطاطس',
    'علب الفطار',
    15,
    IMG('mashed-potato-box.webp'),
    'علبة بطاطس مهروسة كريمية متبلة بالبقدونس والتوابل.',
    { unitLabel: 'علبة' }
  ),
  ahItem(
    'chips_box',
    'علبة شيبسي',
    'علب الفطار',
    15,
    IMG('chips-box.webp'),
    'علبة شرائح بطاطس شيبسي ذهبية مقرمشة مقلية طازجاً.',
    { unitLabel: 'علبة' }
  ),
  ahItem(
    'moussaka_box',
    'علبة مسقعة',
    'علب الفطار',
    15,
    IMG('moussaka-box.webp'),
    'علبة مسقعة بلدي غنية بالباذنجان والفلفل وصلصة الطماطم.',
    { unitLabel: 'علبة' }
  ),
  ahItem(
    'eggplant_box',
    'علبة بتنجان',
    'علب الفطار',
    15,
    IMG('eggplant-box.webp'),
    'علبة شرائح باذنجان مقلي ومخلل بتتبيلة الثوم والفلفل والليمون.',
    { unitLabel: 'علبة' }
  ),

  // ── المخبوزات ──
  ahItem(
    'bread_mix',
    'عيش شامي وعيش الحبة الكاملة',
    'المخبوزات',
    10,
    IMG('bread-mix.webp'),
    'تشكيلة عيش شامي طازج وعيش الحبة الكاملة الساخن للفطار والمشويات.',
    { unitLabel: 'باكت عيش' }
  ),
];
