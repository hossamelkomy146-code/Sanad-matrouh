import { MealAddonOption, MealSizeOption } from '../../types';
import { SeedProductEntry } from '../baseSeedProducts';

const CRACKZ_MERCHANT_ID = 'matrouh-rest-crackz';
const CRACKZ_MERCHANT_NAME = 'كراكز - Crackz';

const NASHVILLE_SPICE_LEVELS: MealSizeOption[] = [
  { label: 'عادي (بدون شطة)', extraPrice: 0 },
  { label: 'ناشفل LVL 1 (خفيف)', extraPrice: 0 },
  { label: 'ناشفل LVL 2 (متوسط)', extraPrice: 0 },
  { label: 'ناشفل LVL 3 (ليفل الوحش - عالي)', extraPrice: 0 },
];

const SANDWICH_EXTRAS: MealAddonOption[] = [
  { label: 'ترقية إلى كومبو (بطاطس + مشروب)', price: 69 },
  { label: 'صوص جبنة إضافي', price: 44 },
  { label: 'صوص رانش إضافي', price: 34 },
  { label: 'صوص كراكز إضافي', price: 34 },
];

function crackzItem(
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
    mealAddons?: MealAddonOption[];
  }
): SeedProductEntry {
  return {
    id: `crackz_${slug}`,
    name,
    description,
    category: 'restaurants_cafes',
    menuCategory,
    merchantId: CRACKZ_MERCHANT_ID,
    merchantShopName: CRACKZ_MERCHANT_NAME,
    basePrice,
    costPrice: Math.round(basePrice * 0.72),
    stock: 70,
    unitLabel: options?.unitLabel ?? 'سندوتش',
    imageUrl,
    isBestSeller: Boolean(options?.isBestSeller),
    isOnOffer: false,
    mealSizes: options?.mealSizes,
    mealAddons: options?.mealAddons,
    active: true,
    soldCount: options?.isBestSeller ? 176 : 58,
  };
}

/**
 * Complete active menu for مطعم كراكز - Crackz (بجوار مديرية التربية والتعليم، مرسى مطروح)
 * 38 verified items across 5 sections with Nashville heat-level selection (Regular / LVL 1 / LVL 2 / LVL 3)
 * and Double (240g) / Triple (360g) Smash Burger weight options.
 */
export const CRACKZ_MENU_PRODUCTS: SeedProductEntry[] = [
  // ── سندوتشات الفراخ (9) ──
  crackzItem(
    'chicken_original',
    'كراكز أوريجينال (Crackz Original)',
    'سندوتشات الفراخ',
    124,
    '/assets/menus/savor/chicken-classic.webp',
    'فراخ مقرمشة + خيار مخلل + مايونيز — اختر عادي أو درجة حرارة الناشفل (LVL 1 / 2 / 3).',
    {
      isBestSeller: true,
      mealSizes: NASHVILLE_SPICE_LEVELS,
      mealAddons: SANDWICH_EXTRAS,
    }
  ),
  crackzItem(
    'chicken_classic',
    'كراكز كلاسيك (Crackz Classic)',
    'سندوتشات الفراخ',
    144,
    '/assets/menus/crackz/nashville-sandwich.webp',
    'فراخ مقرمشة + خيار مخلل + كلو سلو — اختر عادي أو درجة حرارة الناشفل.',
    {
      isBestSeller: true,
      mealSizes: NASHVILLE_SPICE_LEVELS,
      mealAddons: SANDWICH_EXTRAS,
    }
  ),
  crackzItem(
    'chicken_ranchi',
    'رانشي كراكزي (Ranchi Crackzy)',
    'سندوتشات الفراخ',
    149,
    '/assets/menus/savor/chicken-ranch.webp',
    'فراخ مقرمشة + خيار مخلل + خس + صوص رانش + صوص جبنة.',
    {
      isBestSeller: true,
      mealSizes: NASHVILLE_SPICE_LEVELS,
      mealAddons: SANDWICH_EXTRAS,
    }
  ),
  crackzItem(
    'chicken_mac_attack',
    'ماك أتاك (Mac Attack)',
    'سندوتشات الفراخ',
    169,
    '/assets/menus/crackz/nashville-sandwich.webp',
    'فراخ مقرمشة + خيار مخلل + خس + صوص رانش + صوص جبنة + مكرونة ماك أند تشيز.',
    {
      isBestSeller: true,
      mealSizes: NASHVILLE_SPICE_LEVELS,
      mealAddons: SANDWICH_EXTRAS,
    }
  ),
  crackzItem(
    'chicken_onion',
    'كراكزي أونيون (Crackzy Onion)',
    'سندوتشات الفراخ',
    159,
    '/assets/menus/crackz/nashville-sandwich.webp',
    'فراخ مقرمشة + خيار مخلل + خس + طماطم + صوص كريمي أونيون + حلقات بصل.',
    {
      mealSizes: NASHVILLE_SPICE_LEVELS,
      mealAddons: SANDWICH_EXTRAS,
    }
  ),
  crackzItem(
    'chicken_grill',
    'كراكز جريل (Crackz Grill)',
    'سندوتشات الفراخ',
    144,
    '/assets/menus/savor/chicken-savor.webp',
    'فراخ مشوية على الجريل + خيار مخلل + صوص كراكز.',
    {
      mealAddons: SANDWICH_EXTRAS,
    }
  ),
  crackzItem(
    'chicken_jalapeno',
    'كراكز هالبينو (Crackz Jalapeno)',
    'سندوتشات الفراخ',
    149,
    '/assets/menus/savor/chicken-jalapeno.webp',
    'فراخ مقرمشة + هالبينو + خس + خيار مخلل + جبنة.',
    {
      mealSizes: NASHVILLE_SPICE_LEVELS,
      mealAddons: SANDWICH_EXTRAS,
    }
  ),
  crackzItem(
    'chicken_turkey',
    'تشيكن تركي (Chicken Turkey)',
    'سندوتشات الفراخ',
    159,
    '/assets/menus/savor/chicken-smoked.webp',
    'فراخ مقرمشة + خيار مخلل + خس + تركي مدخن + جبنة + صوص كراكز.',
    {
      isBestSeller: true,
      mealSizes: NASHVILLE_SPICE_LEVELS,
      mealAddons: SANDWICH_EXTRAS,
    }
  ),
  crackzItem(
    'chicken_mega',
    'كراكز ميجا (Crackz Mega)',
    'سندوتشات الفراخ',
    114,
    '/assets/menus/savor/chicken-zinger.webp',
    'سندوتش كراكز ميجا الطويل: فراخ مقرمشة + خيار مخلل + خس + صوص كراكز.',
    {
      mealSizes: NASHVILLE_SPICE_LEVELS,
      mealAddons: SANDWICH_EXTRAS,
    }
  ),

  // ── وجبات التندرز (4) ──
  crackzItem(
    'tenders_3pcs',
    'وجبة 3 قطع تندرز',
    'وجبات التندرز',
    179,
    '/assets/menus/crackz/tenders-box.webp',
    '3 قطع فراخ تندرز مخلية + 2 عيش + بطاطس + كلو سلو + 1 صوص — اختر عادي أو ناشفل (LVL 1 / 2 / 3).',
    {
      isBestSeller: true,
      unitLabel: 'وجبة',
      mealSizes: NASHVILLE_SPICE_LEVELS,
    }
  ),
  crackzItem(
    'tenders_5pcs',
    'وجبة 5 قطع تندرز',
    'وجبات التندرز',
    299,
    '/assets/menus/crackz/tenders-box.webp',
    '5 قطع فراخ تندرز مخلية + 3 عيش + بطاطس + كلو سلو + 1 صوص — اختر عادي أو ناشفل.',
    {
      isBestSeller: true,
      unitLabel: 'وجبة',
      mealSizes: NASHVILLE_SPICE_LEVELS,
    }
  ),
  crackzItem(
    'tenders_7pcs',
    'وجبة 7 قطع تندرز',
    'وجبات التندرز',
    349,
    '/assets/menus/crackz/tenders-box.webp',
    '7 قطع فراخ تندرز مخلية + 4 عيش + بطاطس + كلو سلو + 2 صوص — اختر عادي أو ناشفل.',
    {
      unitLabel: 'وجبة',
      mealSizes: NASHVILLE_SPICE_LEVELS,
    }
  ),
  crackzItem(
    'tenders_10pcs',
    'وجبة 10 قطع تندرز',
    'وجبات التندرز',
    419,
    '/assets/menus/crackz/tenders-box.webp',
    '10 قطع فراخ تندرز مخلية + 5 عيش + بطاطس + 2 كلو سلو + 2 صوص — اختر عادي أو ناشفل.',
    {
      isBestSeller: true,
      unitLabel: 'وجبة عائلية',
      mealSizes: NASHVILLE_SPICE_LEVELS,
    }
  ),

  // ── سماش برجر (2) ──
  crackzItem(
    'smash_mushroom_king',
    'سماش مشروم كينج (Smash Mushroom King)',
    'سماش برجر',
    194,
    '/assets/menus/savor/beef-mushroom.webp',
    'لحمة سماش + خيار مخلل + خس + طماطم + بصل + صوص مشروم + جبنة — اختر دوبل 240 جرام أو تريبل 360 جرام.',
    {
      isBestSeller: true,
      unitLabel: 'سماش برجر (دوبل / تريبل)',
      mealSizes: [
        { label: 'دوبل (240 جرام لحمة)', extraPrice: 0 },
        { label: 'تريبل (360 جرام لحمة)', extraPrice: 60 },
      ],
      mealAddons: SANDWICH_EXTRAS,
    }
  ),
  crackzItem(
    'crackz_smash',
    'كراكز سماش (Crackz Smash)',
    'سماش برجر',
    189,
    '/assets/menus/burger-makkah/cheesy-smash.webp',
    'لحمة سماش + خيار مخلل + خس + طماطم + بصل مكرمل + صوص كراكز + جبنة — اختر دوبل 240 جرام أو تريبل 360 جرام.',
    {
      isBestSeller: true,
      unitLabel: 'سماش برجر (دوبل / تريبل)',
      mealSizes: [
        { label: 'دوبل (240 جرام لحمة)', extraPrice: 0 },
        { label: 'تريبل (360 جرام لحمة)', extraPrice: 60 },
      ],
      mealAddons: SANDWICH_EXTRAS,
    }
  ),

  // ── الأطباق الجانبية والفرايز (9) ──
  crackzItem(
    'side_fries_packet',
    'باكت بطاطس',
    'الأطباق الجانبية والفرايز',
    39,
    '/assets/menus/shawarma-masri/fries.webp',
    'بطاطس أصابع محمرة ذهبية مقرمشة.',
    { unitLabel: 'باكت' }
  ),
  crackzItem(
    'side_cheesy_fries',
    'تشيزي فرايز',
    'الأطباق الجانبية والفرايز',
    64,
    '/assets/menus/savor/fries-cheese.webp',
    'بطاطس مقرمشة مغطاة بصوص جبنة شيدر دافئ.',
    { unitLabel: 'طبق' }
  ),
  crackzItem(
    'side_jalapeno_cheese',
    'تشيزي هالبينو (Jalapeno Cheese)',
    'الأطباق الجانبية والفرايز',
    74,
    '/assets/menus/pasta-ps/fries-cheese.webp',
    'بطاطس + صوص جبنة شيدر + شرائح هالبينو.',
    { unitLabel: 'طبق' }
  ),
  crackzItem(
    'side_crackz_fries',
    'كراكز فرايز (Crackz Fries)',
    'الأطباق الجانبية والفرايز',
    134,
    '/assets/menus/crackz/boom-fries.webp',
    'بطاطس + قطع دجاج مقرمش + صوص جبنة + هالبينو.',
    { isBestSeller: true, unitLabel: 'طبق' }
  ),
  crackzItem(
    'side_mac_and_cheese',
    'كراكز ماك أند تشيز (Crackz Mac & Cheese)',
    'الأطباق الجانبية والفرايز',
    144,
    '/assets/menus/savor/chicken-mac-cheese.webp',
    'قطع دجاج مقرمش + مكرونة ماك أند تشيز + صوص جبنة + هالبينو.',
    { isBestSeller: true, unitLabel: 'طبق' }
  ),
  crackzItem(
    'side_boom_fries',
    'كراكز بوم فرايز (Crackz Boom Fries)',
    'الأطباق الجانبية والفرايز',
    154,
    '/assets/menus/crackz/boom-fries.webp',
    'بطاطس + قطعة دجاج ناشفل + مكرونة ماك أند تشيز + صوص جبنة + هالبينو.',
    { isBestSeller: true, unitLabel: 'طبق' }
  ),
  crackzItem(
    'side_smash_fries',
    'سماش فرايز (Smash Fries)',
    'الأطباق الجانبية والفرايز',
    144,
    '/assets/menus/savor/fries-beef.webp',
    'بطاطس + قطعة سماش برجر مشوي + صوص جبنة + هالبينو.',
    { unitLabel: 'طبق' }
  ),
  crackzItem(
    'side_crackz_rizzo',
    'كراكز ريزو',
    'الأطباق الجانبية والفرايز',
    99,
    '/assets/menus/crackz/rizzo.webp',
    'أرز ريزو مبهر تعلوه قطع دجاج مقرمش وصوص كراكز اللذيذ.',
    { isBestSeller: true, unitLabel: 'علبة' }
  ),
  crackzItem(
    'side_plain_rice',
    'أرز سادة',
    'الأطباق الجانبية والفرايز',
    49,
    '/assets/menus/crackz/rizzo.webp',
    'علبة أرز ريزو مبهر سادة ساخن.',
    { unitLabel: 'علبة' }
  ),

  // ── الصوصات والإضافات (14) ──
  crackzItem(
    'sauce_sweet_chili',
    'سويت شيلي',
    'الصوصات والإضافات',
    29,
    '/assets/menus/pizza-el-tekia/extras-dips.webp',
    'صوص سويت شيلي حار وحلو.',
    { unitLabel: 'صوص' }
  ),
  crackzItem(
    'sauce_texas',
    'صوص تكساس',
    'الصوصات والإضافات',
    24,
    '/assets/menus/pizza-el-tekia/extras-dips.webp',
    'صوص تكساس مدخن متبل.',
    { unitLabel: 'صوص' }
  ),
  crackzItem(
    'sauce_bbq',
    'صوص باربكيو',
    'الصوصات والإضافات',
    24,
    '/assets/menus/pizza-el-tekia/extras-dips.webp',
    'صوص باربكيو مدخن كلاسيكي.',
    { unitLabel: 'صوص' }
  ),
  crackzItem(
    'sauce_ranch',
    'صوص رانش',
    'الصوصات والإضافات',
    34,
    '/assets/menus/pizza-el-tekia/extras-dips.webp',
    'صوص رانش كريمي بالأعشاب.',
    { unitLabel: 'صوص' }
  ),
  crackzItem(
    'sauce_cheese',
    'صوص جبنة',
    'الصوصات والإضافات',
    44,
    '/assets/menus/pizza-el-tekia/extras-dips.webp',
    'صوص جبنة شيدر دافئ وغني.',
    { unitLabel: 'صوص' }
  ),
  crackzItem(
    'sauce_crackz',
    'صوص كراكز',
    'الصوصات والإضافات',
    34,
    '/assets/menus/pizza-el-tekia/extras-dips.webp',
    'صوص كراكز السري المميز للتندرز والبرجر.',
    { unitLabel: 'صوص' }
  ),
  crackzItem(
    'extra_pickles',
    'خيار مخلل',
    'الصوصات والإضافات',
    14,
    '/assets/menus/shawarma-masri/cucumber-pickles.webp',
    'شرائح خيار مخلل مقرمش.',
    { unitLabel: 'علبة' }
  ),
  crackzItem(
    'cup_cheese_sauce',
    'كاب صوص جبنة',
    'الصوصات والإضافات',
    94,
    '/assets/menus/pizza-el-tekia/extras-dips.webp',
    'كاب كبير من صوص الجبنة الشيدر الساخن للتغميس.',
    { unitLabel: 'كاب كبير' }
  ),
  crackzItem(
    'cup_ranch_sauce',
    'كاب صوص رانش',
    'الصوصات والإضافات',
    79,
    '/assets/menus/pizza-el-tekia/extras-dips.webp',
    'كاب كبير من صوص الرانش الكريمي للتغميس.',
    { unitLabel: 'كاب كبير' }
  ),
  crackzItem(
    'cup_sweet_chili_sauce',
    'كاب صوص سويت شيلي',
    'الصوصات والإضافات',
    79,
    '/assets/menus/pizza-el-tekia/extras-dips.webp',
    'كاب كبير من صوص سويت شيلي للتغميس.',
    { unitLabel: 'كاب كبير' }
  ),
  crackzItem(
    'extra_chicken_piece',
    'قطعة فراخ',
    'الصوصات والإضافات',
    69,
    '/assets/menus/crackz/tenders-box.webp',
    'قطعة فراخ كراكز مقرمشة إضافية (عادي أو ناشفل).',
    { unitLabel: 'قطعة', mealSizes: NASHVILLE_SPICE_LEVELS }
  ),
  crackzItem(
    'extra_coleslaw',
    'كلو سلو',
    'الصوصات والإضافات',
    39,
    '/assets/menus/el-ahrar/green-salad.webp',
    'علبة سلطة كول سلو كريمية طازجة.',
    { unitLabel: 'علبة' }
  ),
  crackzItem(
    'extra_bun',
    'خبز',
    'الصوصات والإضافات',
    9,
    '/assets/menus/crackz/tenders-box.webp',
    'رغيف خبز بريوش طازج إضافي.',
    { unitLabel: 'قطعة' }
  ),
  crackzItem(
    'extra_combo',
    'كومبو (بطاطس + مشروب)',
    'الصوصات والإضافات',
    69,
    '/assets/menus/shawarma-masri/fries.webp',
    'إضافة كومبو (باكت بطاطس مقرمشة + مشروب بارد).',
    { unitLabel: 'كومبو' }
  ),
];
