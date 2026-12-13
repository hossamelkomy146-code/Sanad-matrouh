import { SeedProductEntry } from '../baseSeedProducts';

const MCD_MERCHANT_ID = 'matrouh-rest-mcdonalds';
const MCD_MERCHANT_NAME = 'ماكدونالدز - McDonald\'s';

const IMG = (file: string) => `/assets/restaurants/mcdonalds/${file}.webp`;

function mcdItem(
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
    id: `mcd_${slug}`,
    name,
    description,
    category: 'restaurants_cafes',
    menuCategory,
    merchantId: MCD_MERCHANT_ID,
    merchantShopName: MCD_MERCHANT_NAME,
    basePrice,
    costPrice: Math.round(basePrice * 0.8),
    stock: 90,
    unitLabel: options?.unitLabel ?? 'وجبة',
    imageUrl: IMG(imageFile),
    isBestSeller: Boolean(options?.isBestSeller),
    isOnOffer: false,
    active: true,
    soldCount: options?.isBestSeller ? 240 : 78,
  };
}

/**
 * Complete menu for ماكدونالدز - McDonald's (مرسى مطروح)
 * 36 verified items with +20% applied to source prices and clean food-only photography.
 */
export const MCDONALDS_MENU_PRODUCTS: SeedProductEntry[] = [
  // ── 1. بوكسات المشاركة (3) ──
  mcdItem(
    'classic_share_box',
    'كلاسيك شير بوكس',
    'بوكسات المشاركة',
    546,
    'classic_share_box',
    'بوكس المشاركة الكلاسيكي: تشكيلة ساندوتشات ماكدونالدز مع البطاطس والمشروبات الغازية.',
    { isBestSeller: true, unitLabel: 'بوكس' }
  ),
  mcdItem(
    'share_box',
    'شير بوكس',
    'بوكسات المشاركة',
    642,
    'share_box',
    'شير بوكس عائلي يضم ساندوتشات بيج ماك وتشيكن ماك وساندوتشات صغيرة مع البطاطس والمشروبات.',
    { isBestSeller: true, unitLabel: 'بوكس' }
  ),
  mcdItem(
    'grand_share_box',
    'جراند شير بوكس',
    'بوكسات المشاركة',
    744,
    'grand_share_box',
    'جراند شير بوكس الكبير للتجمعات: تشكيلة مميزة من الساندوتشات والبطاطس والمشروبات.',
    { unitLabel: 'بوكس' }
  ),

  // ── 2. وجبات الكومبو والناجتس (12) ──
  mcdItem(
    'big_mac_combo',
    'بيج ماك كومبو',
    'وجبات الكومبو والناجتس',
    191,
    'big_mac_combo',
    'وجبة بيج ماك الأصلية مع ماك فرايز ومشروب غازي بارد.',
    { isBestSeller: true }
  ),
  mcdItem(
    'mcchicken_combo',
    'ماك تشيكن كومبو',
    'وجبات الكومبو والناجتس',
    191,
    'mcchicken_combo',
    'وجبة ماك تشيكن المقرمش مع ماك فرايز ومشروب غازي.',
    { isBestSeller: true }
  ),
  mcdItem(
    'big_mac_4_nuggets_small',
    'بيج ماك، ٤ قطع ناجتس، فرايز صغيرة ومشروب صغير',
    'وجبات الكومبو والناجتس',
    239,
    'big_mac_4_nuggets_small',
    'ساندوتش بيج ماك مع 4 قطع تشيكن ماك ناجتس وفرايز صغيرة ومشروب غازي صغير.',
    { isBestSeller: true }
  ),
  mcdItem(
    'triple_cheeseburger_combo_reg',
    'تربيل تشيز برجر كومبو حجم عادي',
    'وجبات الكومبو والناجتس',
    240,
    'triple_cheeseburger_combo_reg',
    'وجبة تربيل تشيز برجر بـ 3 شرائح لحم وجبنة شيدر مع فرايز ومشروب غازي حجم عادي.'
  ),
  mcdItem(
    'chicken_fillet_combo_nuggets',
    'تشيكن فيليه (عادي أو سبايسي) كومبو + ٤ قطع ناجتس وصوص',
    'وجبات الكومبو والناجتس',
    300,
    'chicken_fillet_combo_nuggets',
    'وجبة تشيكن فيليه وسط (عادي أو سبايسي) مع 4 قطع ناجتس وصوص وفرايز ومشروب غازي.'
  ),
  mcdItem(
    'big_tasty_combo_med',
    'بيج تايستي كومبو وسط',
    'وجبات الكومبو والناجتس',
    306,
    'big_tasty_combo_med',
    'وجبة بيج تايستي الشهيرة بصوص التايستي المدخن مع فرايز وسط ومشروب غازي وسط.',
    { isBestSeller: true }
  ),
  mcdItem(
    'triple_cheeseburger_combo_nuggets',
    'تربيل تشيز برجر كومبو + ٤ قطع ناجتس وصوص',
    'وجبات الكومبو والناجتس',
    324,
    'triple_cheeseburger_combo_nuggets',
    'وجبة تربيل تشيز برجر وسط مع 4 قطع ناجتس وصوص وفرايز ومشروب غازي.'
  ),
  mcdItem(
    'grand_chicken_combo_nuggets',
    'جراند تشيكن كومبو + ٤ قطع ناجتس وصوص',
    'وجبات الكومبو والناجتس',
    348,
    'grand_chicken_combo_nuggets',
    'وجبة جراند تشيكن كومبو وسط مع 4 قطع ناجتس وصوص وفرايز ومشروب غازي.'
  ),
  mcdItem(
    'big_tasty_combo_nuggets',
    'بيج تيستي كومبو + ٤ قطع ناجتس وصوص',
    'وجبات الكومبو والناجتس',
    396,
    'big_tasty_combo_nuggets',
    'وجبة بيج تيستي كومبو وسط مع 4 قطع تشيكن ماك ناجتس وصوص وفرايز ومشروب غازي.',
    { isBestSeller: true }
  ),
  mcdItem(
    'mega_mac_combo_nuggets',
    'ميجا ماك كومبو + ٤ قطع ناجتس وصوص',
    'وجبات الكومبو والناجتس',
    396,
    'mega_mac_combo_nuggets',
    'وجبة ميجا ماك بـ 4 شرائح لحم كومبو وسط مع 4 قطع ناجتس وصوص وفرايز ومشروب غازي.'
  ),
  mcdItem(
    'chicken_wrap_combo_med',
    'تشيكن راب كومبو وسط',
    'وجبات الكومبو والناجتس',
    204,
    'chicken_wrap_combo_med',
    'وجبة تشيكن راب كومبو حجم وسط مع فرايز وصوص ومشروب غازي.'
  ),
  mcdItem(
    'spicy_chicken_wrap_combo_med',
    'سبايسي تشيكن راب كومبو وسط',
    'وجبات الكومبو والناجتس',
    204,
    'spicy_chicken_wrap_combo_med',
    'وجبة سبايسي تشيكن راب كومبو حجم وسط مع فرايز وصوص ومشروب غازي.'
  ),

  // ── 3. وجبات الميكس والتوفير (10) ──
  mcdItem(
    'chicken_macdo_single',
    'تشيكن ماكدو (عادي أو سبايسي)',
    'وجبات الميكس والتوفير',
    90,
    'chicken_macdo_single',
    'ساندوتش تشيكن ماكدو المقرمش (عادي أو سبايسي).',
    { unitLabel: 'سندوتش' }
  ),
  mcdItem(
    'chicken_macdo_combo',
    'تشيكن ماكدو، فرايز ومشروب غازي',
    'وجبات الميكس والتوفير',
    119,
    'chicken_macdo_combo',
    'ساندوتش تشيكن ماكدو مع ماك فرايز ومشروب غازي بارد.',
    { isBestSeller: true }
  ),
  mcdItem(
    'filet_o_fish_combo',
    'فيليه-أو-فيش، فرايز ومشروب غازي',
    'وجبات الميكس والتوفير',
    162,
    'filet_o_fish_combo',
    'ساندوتش فيليه-أو-فيش المقرمش بصوص التارتار والجبن مع فرايز ومشروب غازي.'
  ),
  mcdItem(
    'little_tasty_combo',
    'ليتل تايستي، فرايز ومشروب غازي',
    'وجبات الميكس والتوفير',
    174,
    'little_tasty_combo',
    'ساندوتش ليتل تايستي مع ماك فرايز ومشروب غازي.'
  ),
  mcdItem(
    'triple_cheeseburger_sandwich',
    'تربيل تشيز برجر ساندوتش',
    'وجبات الميكس والتوفير',
    216,
    'triple_cheeseburger_sandwich',
    'ساندوتش تربيل تشيز برجر بـ 3 شرائح لحم بقري و3 شرائح جبنة شيدر.',
    { unitLabel: 'سندوتش' }
  ),
  mcdItem(
    'mix_2_meal_sundae',
    'مكس ٢ ميل وصانداي',
    'وجبات الميكس والتوفير',
    216,
    'mix_2_meal_sundae',
    'ساندوتشان مكس ٢ مع ماك فرايز ومشروب غازي وصانداي فادج.'
  ),
  mcdItem(
    'chicken_wrap_combo_macdo',
    'تشيكن راب كومبو وتشيكن ماكدو أو تشيز برجر',
    'وجبات الميكس والتوفير',
    240,
    'chicken_wrap_combo_macdo',
    'تشيكن راب حجم عادي كومبو مضافاً إليه تشيكن ماكدو أو تشيز برجر.'
  ),
  mcdItem(
    'chicken_mac_small_sandwich',
    'تشيكن ماك وساندوتش صغير',
    'وجبات الميكس والتوفير',
    282,
    'chicken_mac_small_sandwich',
    'وجبة تشيكن ماك كومبو مع ساندوتش صغير إضافي وفرايز ومشروب غازي.'
  ),
  mcdItem(
    'chicken_fillet_combo_macdo_sundae',
    'تشيكن فيليه كومبو وتشيكن ماكدو أو تشيز برجر وصانداي',
    'وجبات الميكس والتوفير',
    300,
    'chicken_fillet_combo_macdo_sundae',
    'تشيكن فيليه (عادي أو سبايسي) كومبو حجم عادي مع تشيكن ماكدو أو تشيز برجر وصانداي.'
  ),
  mcdItem(
    'grand_chicken_combo_macdo',
    'جراند تشيكن كومبو وتشيكن ماكدو أو تشيز برجر',
    'وجبات الميكس والتوفير',
    330,
    'grand_chicken_combo_macdo',
    'جراند تشيكن كومبو وسط مع تشيكن ماكدو أو تشيز برجر إضافي.'
  ),
  mcdItem(
    'big_mac_and_chicken_mac_combo',
    'بيج ماك كومبو وتشيكن ماك كومبو وسط',
    'وجبات الميكس والتوفير',
    384,
    'big_mac_and_chicken_mac_combo',
    'وجبتان كومبو وسط: بيج ماك كومبو + تشيكن ماك كومبو مع 2 فرايز و2 مشروب غازي.',
    { isBestSeller: true }
  ),

  // ── 4. البطاطس والمشروبات (2) ──
  mcdItem(
    'two_fries_medium',
    '٢ ماك فرايز حجم وسط',
    'البطاطس والمشروبات',
    150,
    'two_fries_medium',
    'عبوتان من بطاطس ماك فرايز الذهبية المقرمشة حجم وسط.',
    { unitLabel: 'عرض' }
  ),
  mcdItem(
    'two_drinks_medium',
    'مشروبين حجم وسط',
    'البطاطس والمشروبات',
    150,
    'two_drinks_medium',
    'مشروبان غازيان حجم وسط باردان بالثلج.',
    { unitLabel: 'عرض' }
  ),

  // ── 5. الحلويات والآيس كريم (4) ──
  mcdItem(
    'ice_cream_cone',
    'كون آيس كريم',
    'الحلويات والآيس كريم',
    36,
    'ice_cream_cone',
    'كون آيس كريم فانيليا كريمي طازج من ماكدونالدز.',
    { unitLabel: 'قطعة' }
  ),
  mcdItem(
    'milkshake',
    'ميلك شيك',
    'الحلويات والآيس كريم',
    66,
    'milkshake',
    'ميلك شيك شوكولاتة أو فانيليا أو فراولة كريمي بارد.',
    { unitLabel: 'كوب' }
  ),
  mcdItem(
    'two_sundae_or_pie',
    '٢ صانداي أو فطيرة',
    'الحلويات والآيس كريم',
    108,
    'two_sundae_or_pie',
    'قطعتان من اختيارك: صانداي شوكولاتة أو كراميل أو فطيرة تفاح ساخنة مقرمشة.',
    { unitLabel: 'عرض' }
  ),
  mcdItem(
    'two_mcflurry_oreo',
    '٢ ماك فلوري أوريو',
    'الحلويات والآيس كريم',
    144,
    'two_mcflurry_oreo',
    'عبوتان ماك فلوري فانيليا غني بقطع بسكويت الأوريو المقرمش.',
    { isBestSeller: true, unitLabel: 'عرض' }
  ),

  // ── 6. ماك كافيه (4) ──
  mcdItem(
    'mccafe_cappuccino',
    'كابتشينو ماك كافيه',
    'ماك كافيه',
    90,
    'mccafe_cappuccino',
    'كابتشينو ماك كافيه ساخن من حبوب القهوة المحمصة مع فوم الحليب ورشة الكاكاو.',
    { unitLabel: 'كوب' }
  ),
  mcdItem(
    'mccafe_latte',
    'لاتيه ماك كافيه',
    'ماك كافيه',
    90,
    'mccafe_latte',
    'كافيه لاتيه ساخن من ماك كافيه بحليب مبخر ناعم وإسبريسو غني.',
    { unitLabel: 'كوب' }
  ),
  mcdItem(
    'mccafe_spanish_latte',
    'سبانيش لاتيه ماك كافيه',
    'ماك كافيه',
    90,
    'mccafe_spanish_latte',
    'سبانيش لاتيه ساخن من ماك كافيه بالحليب المكثف المحلى والإسبريسو.',
    { unitLabel: 'كوب' }
  ),
  mcdItem(
    'mccafe_iced_spanish_latte',
    'آيس سبانيش لاتيه ماك كافيه',
    'ماك كافيه',
    90,
    'mccafe_iced_spanish_latte',
    'آيس سبانيش لاتيه مثلج ومنعش من ماك كافيه.',
    { isBestSeller: true, unitLabel: 'كوب' }
  ),
];
