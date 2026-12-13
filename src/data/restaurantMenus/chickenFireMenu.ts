import { SeedProductEntry } from '../baseSeedProducts';

const CF_MERCHANT_ID = 'matrouh-rest-chicken-fire';
const CF_MERCHANT_NAME = 'Chicken Fire';

function cfItem(
  slug: string,
  name: string,
  menuCategory: string,
  basePrice: number,
  imageFile: string,
  description: string,
  options?: {
    compareAtBasePrice?: number;
    isOnOffer?: boolean;
    isBestSeller?: boolean;
    unitLabel?: string;
    stock?: number;
  }
): SeedProductEntry {
  return {
    id: `cf_${slug}`,
    name,
    description,
    category: 'restaurants_cafes',
    menuCategory,
    merchantId: CF_MERCHANT_ID,
    merchantShopName: CF_MERCHANT_NAME,
    basePrice,
    ...(options?.compareAtBasePrice ? { compareAtBasePrice: options.compareAtBasePrice } : {}),
    costPrice: Math.round(basePrice * 0.78),
    stock: options?.stock ?? 50,
    unitLabel: options?.unitLabel ?? 'وجبة / صنف',
    imageUrl: imageFile.startsWith('/') ? imageFile : `/assets/menus/chicken-fire/${imageFile}`,
    isBestSeller: Boolean(options?.isBestSeller),
    isOnOffer: Boolean(options?.isOnOffer),
    active: true,
    soldCount: options?.isBestSeller ? 48 : 14,
  };
}

/**
 * Complete Chicken Fire (تشيكن فاير - مرسى مطروح) menu — 55 items across 7 sections.
 */
export const CHICKEN_FIRE_MENU_PRODUCTS: SeedProductEntry[] = [
  // ── سندوتشات ──
  cfItem(
    'steak_fire',
    'ستيك فاير',
    'سندوتشات',
    125,
    'steak-fire.webp',
    'سندوتش ستيك فاير المقرمش بالجبنة والصوص المميز في خبز طازج.',
    { isBestSeller: true, unitLabel: 'سندوتش' }
  ),
  cfItem(
    'the_ranch',
    'ذارانش',
    'سندوتشات',
    110,
    'the-ranch.webp',
    'سندوتش دجاج بصوص الرانش الكريمي والخس الطازج.',
    { unitLabel: 'سندوتش' }
  ),
  cfItem(
    'mushroom',
    'مشروم',
    'سندوتشات',
    110,
    'mushroom.webp',
    'سندوتش تشيكن فاير بصوص المشروم الغني والجبنة الذائبة.',
    { unitLabel: 'سندوتش' }
  ),
  cfItem(
    'barbecue_sandwich',
    'باربيكيو',
    'سندوتشات',
    105,
    'barbecue-sandwich.webp',
    'سندوتش شرائح اللحم والجبن بصوص الباربيكيو المدخن.',
    { unitLabel: 'سندوتش' }
  ),
  cfItem(
    'tower_fire',
    'تاور فاير',
    'سندوتشات',
    110,
    'tower-fire.webp',
    'سندوتش تاور فاير بقطع الدجاج المتبلة والجبنة والصوص الخاص.',
    { unitLabel: 'سندوتش' }
  ),
  cfItem(
    'zinger_jalapeno',
    'زنجر هالبينو',
    'سندوتشات',
    105,
    'zinger-jalapeno.webp',
    'سندوتش زنجر سبايسي بفلفل الهالبينو والجبن في خبز صاج محمص.',
    { unitLabel: 'سندوتش' }
  ),
  cfItem(
    'crispy',
    'كرسبي',
    'سندوتشات',
    100,
    'crispy.webp',
    'سندوتش دجاج كرسبي مقرمش في خبز تورتيلا طازج مع صوص وبطاطس.',
    { unitLabel: 'سندوتش' }
  ),
  cfItem(
    'fajita',
    'فاهيتا',
    'سندوتشات',
    100,
    'fajita.webp',
    'سندوتش فاهيتا دجاج بالفلفل الألوان والبصل المكرمل في خبز صاج.',
    { unitLabel: 'سندوتش' }
  ),
  cfItem(
    'potato_sandwich',
    'ساندوتش بطاطس',
    'سندوتشات',
    40,
    'potato-sandwich.webp',
    'سندوتش بطاطس محمرة مقرمشة في خبز سوري طازج.',
    { unitLabel: 'سندوتش' }
  ),
  cfItem(
    'cheese_potato_sandwich',
    'ساندوتش بطاطس بالجبنة',
    'سندوتشات',
    65,
    'cheese-potato-sandwich.webp',
    'سندوتش بطاطس مقرمشة مغطاة بصوص الجبنة الشيدر الساخنة.',
    { unitLabel: 'سندوتش' }
  ),

  // ── برجر دجاج ──
  cfItem(
    'chicken_fire_burger',
    'تشيكن فاير',
    'برجر دجاج',
    105,
    'chicken-fire-burger.webp',
    'برجر تشيكن فاير الشهير بقطعة دجاج مقرمشة وجبنة شيدر وخس وصوص فاير.',
    { isBestSeller: true, unitLabel: 'برجر' }
  ),
  cfItem(
    'chicken_jalapeno',
    'تشيكن هالبينو',
    'برجر دجاج',
    105,
    'chicken-jalapeno.webp',
    'برجر دجاج مقرمش بشرائح الهالبينو الحارة وجبنة شيدر ذائبة.',
    { unitLabel: 'برجر' }
  ),
  cfItem(
    'chicken_ranch',
    'تشيكن رانش',
    'برجر دجاج',
    110,
    'chicken-ranch.webp',
    'برجر دجاج مقرمش بصوص الرانش الكريمي والجبن والخضار الطازج.',
    { unitLabel: 'برجر' }
  ),
  cfItem(
    'chicken_onion_rings',
    'تشيكن حلقات بصل',
    'برجر دجاج',
    115,
    'chicken-onion-rings.webp',
    'برجر دجاج مقرمش مع حلقات البصل الذهبية وصوص الباربيكيو والجبن.',
    { unitLabel: 'برجر' }
  ),
  cfItem(
    'chicken_paprika',
    'تشيكن بابريكا',
    'برجر دجاج',
    105,
    'chicken-paprika.webp',
    'برجر دجاج متبل بالبابريكا المدخنة والجبنة الشيدر والخس.',
    { unitLabel: 'برجر' }
  ),
  cfItem(
    'dinosaur_fire',
    'الدينصور فاير',
    'برجر دجاج',
    220,
    'dinosaur-fire.webp',
    'برجر الدينصور فاير العملاق — طبقات دجاج مقرمش وجبنة شيدر وصوصات غنية.',
    { isBestSeller: true, unitLabel: 'برجر' }
  ),
  cfItem(
    'double_chicken_fire',
    'دبل تشيكن فاير',
    'برجر دجاج',
    165,
    'double-chicken-fire.webp',
    'قطعتان من دجاج تشيكن فاير المقرمش مع الدبل شيدر والبيكون والصوص الخاص.',
    { isBestSeller: true, unitLabel: 'برجر' }
  ),
  cfItem(
    'tower_fire_burger',
    'تاور فاير برجر',
    'برجر دجاج',
    220,
    'tower-fire-burger.webp',
    'برجر تاور فاير الثلاثي العملاق بطبقات الدجاج المقرمش والجبن السائح.',
    { unitLabel: 'برجر' }
  ),
  cfItem(
    'cordon_bleu',
    'كور دن بلو',
    'برجر دجاج',
    140,
    'cordon-bleu.webp',
    'سندوتش كوردن بلو محشو جبن ورومي مدخن مع الخس والمايونيز.',
    { unitLabel: 'برجر' }
  ),
  cfItem(
    'crunchy_fire',
    'كرانشي فاير',
    'برجر دجاج',
    110,
    'crunchy-fire.webp',
    'برجر كرانشي فاير المقرمش بخلطة التوابل الخاصة والطماطم والخس.',
    { unitLabel: 'برجر' }
  ),

  // ── وجبات بروست ──
  cfItem(
    'broast_2',
    'قطعتين بروست',
    'وجبات بروست',
    125,
    'broast-2.webp',
    'وجبة قطعتين دجاج بروست مقرمش مع بطاطس، كلوسلو، وثومية وخبز كيزر.',
    { unitLabel: 'وجبة' }
  ),
  cfItem(
    'broast_3',
    '3 قطع بروست',
    'وجبات بروست',
    160,
    'broast-3.webp',
    'وجبة 3 قطع دجاج بروست مقرمش مع بطاطس، كلوسلو، وخبز طازج.',
    { isBestSeller: true, unitLabel: 'وجبة' }
  ),
  cfItem(
    'broast_5',
    '5 قطع بروست',
    'وجبات بروست',
    270,
    'broast-5.webp',
    'وجبة 5 قطع دجاج بروست مع بطاطس وكلوسلو وثومية وخبز كيزر.',
    { unitLabel: 'وجبة' }
  ),
  cfItem(
    'broast_7',
    '7 قطع بروست',
    'وجبات بروست',
    365,
    'broast-7.webp',
    'وجبة 7 قطع دجاج بروست عائلية مع بطاطس وكلوسلو وخبز طازج.',
    { unitLabel: 'وجبة' }
  ),
  cfItem(
    'broast_10',
    '10 قطع بروست',
    'وجبات بروست',
    450,
    'broast-10.webp',
    'وجبة 10 قطع دجاج بروست مقرمش ساخن مثالية للمشاركة.',
    { unitLabel: 'وجبة عائلية' }
  ),
  cfItem(
    'broast_15',
    '15 قطع بروست',
    'وجبات بروست',
    690,
    'broast-15.webp',
    'وجبة 15 قطعة دجاج بروست عائلية مع بطاطس وكلوسلو وخبز كيزر.',
    { unitLabel: 'وجبة عائلية' }
  ),
  cfItem(
    'broast_20',
    '20 قطع بروست',
    'وجبات بروست',
    850,
    'broast-20.webp',
    'وجبة 20 قطعة دجاج بروست عائلية كبيرة مع بطاطس وكلوسلو وخبز.',
    { unitLabel: 'وجبة عائلية' }
  ),

  // ── وجبات استربس ومسحب ──
  cfItem(
    'strips_3',
    'استربس 3 قطع',
    'وجبات استربس ومسحب',
    115,
    'strips-3.webp',
    'وجبة 3 قطع تشيكن استربس مقرمش مع أرز وبطاطس وخبز وصوصات.',
    { unitLabel: 'وجبة' }
  ),
  cfItem(
    'strips_5',
    'استربس 5 قطع',
    'وجبات استربس ومسحب',
    180,
    'strips-5.webp',
    'وجبة 5 قطع تشيكن استربس مع أرز وبطاطس وخبز كيزر وصوصات.',
    { isBestSeller: true, unitLabel: 'وجبة' }
  ),
  cfItem(
    'strips_7',
    'استربس 7 قطع',
    'وجبات استربس ومسحب',
    230,
    'strips-7.webp',
    'وجبة 7 قطع تشيكن استربس مقرمش مع أرز وبطاطس وخبز وصوصات.',
    { unitLabel: 'وجبة' }
  ),
  cfItem(
    'strips_12',
    'استربس 12 قطع',
    'وجبات استربس ومسحب',
    390,
    'strips-12.webp',
    'وجبة 12 قطعة تشيكن استربس عائلية مع أرز وبطاطس وخبز وصوصات.',
    { unitLabel: 'وجبة عائلية' }
  ),
  cfItem(
    'strips_20',
    'استربس 20 قطع',
    'وجبات استربس ومسحب',
    620,
    'strips-20.webp',
    'وجبة 20 قطعة تشيكن استربس عائلية كبيرة مع أرز وبطاطس وخبز وصوصات.',
    { unitLabel: 'وجبة عائلية' }
  ),
  cfItem(
    'msahab_3',
    'مسحب 3 قطع',
    'وجبات استربس ومسحب',
    145,
    'msahab-3.webp',
    'وجبة 3 قطع دجاج مسحب مقرمش مع بطاطس وخبز وصوصات.',
    { unitLabel: 'وجبة' }
  ),
  cfItem(
    'msahab_6',
    'مسحب 6 قطع',
    'وجبات استربس ومسحب',
    270,
    'msahab-6.webp',
    'وجبة 6 قطع دجاج مسحب مقرمش مع بطاطس وخبز وصوصات.',
    { unitLabel: 'وجبة' }
  ),
  cfItem(
    'msahab_15',
    'مسحب 15 قطع',
    'وجبات استربس ومسحب',
    550,
    'msahab-15.webp',
    'وجبة 15 قطعة دجاج مسحب عائلية مع بطاطس وخبز وصوصات.',
    { unitLabel: 'وجبة عائلية' }
  ),

  // ── مقبلات وبطاطس ──
  cfItem(
    'onion_rings',
    'حلقات بصل',
    'مقبلات وبطاطس',
    60,
    'onion-rings.webp',
    'حلقات بصل ذهبية مقرمشة ساخنة.',
    { unitLabel: 'طبق' }
  ),
  cfItem(
    'mozzarella_sticks',
    'موتزاريلا ستيك',
    'مقبلات وبطاطس',
    75,
    'mozzarella-sticks.webp',
    'أصابع جبنة موتزاريلا مقرمشة من الخارج وذائبة من الداخل.',
    { unitLabel: 'طبق' }
  ),
  cfItem(
    'coleslaw',
    'كلوسلو',
    'مقبلات وبطاطس',
    25,
    'coleslaw.webp',
    'سلطة كلوسلو طازجة بصوص المايونيز الكريمي.',
    { unitLabel: 'علبة' }
  ),
  cfItem(
    'fries',
    'بطاطس',
    'مقبلات وبطاطس',
    35,
    'fries.webp',
    'بطاطس محمرة ذهبية مقرمشة.',
    { unitLabel: 'علبة' }
  ),
  cfItem(
    'cheese_fries',
    'بطاطس جبنة',
    'مقبلات وبطاطس',
    75,
    'cheese-fries.webp',
    'بطاطس مقرمشة مغطاة بصوص الجبنة الشيدر الغني.',
    { unitLabel: 'علبة' }
  ),
  cfItem(
    'smoked_fries',
    'بطاطس سموك',
    'مقبلات وبطاطس',
    85,
    '/src/assets/images/cf_smoked_fries_1796500832052.jpg',
    'بطاطس مقرمشة بالصوص المدخن والجبنة الذائبة.',
    { unitLabel: 'علبة' }
  ),
  cfItem(
    'chicken_fries',
    'بطاطس تشكين',
    'مقبلات وبطاطس',
    100,
    'chicken-fries.webp',
    'بطاطس مقرمشة مع قطع الدجاج والجبنة الشيدر والصوصات.',
    { unitLabel: 'علبة' }
  ),
  cfItem(
    'plain_rice',
    'أرز سادة',
    'مقبلات وبطاطس',
    40,
    'plain-rice.webp',
    'أرز أبيض ساخن مطبوخ بعناية.',
    { unitLabel: 'علبة' }
  ),
  cfItem(
    'rizo',
    'ريزو',
    'مقبلات وبطاطس',
    80,
    'rizo.webp',
    'أرز ريزو مبهر بقطع الدجاج المقرمش وصوص الريزو المميز.',
    { isBestSeller: true, unitLabel: 'علبة' }
  ),

  // ── صوصات ──
  cfItem(
    'cheddar_sauce',
    'جبنة شيدر',
    'صوصات',
    55,
    'cheddar-sauce.webp',
    'صوص جبنة شيدر ساخنة وغنية.',
    { unitLabel: 'علبة صوص' }
  ),
  cfItem(
    'ranch_sauce',
    'رانش',
    'صوصات',
    25,
    'ranch-sauce.webp',
    'صوص رانش كريمي بالأعشاب.',
    { unitLabel: 'علبة صوص' }
  ),
  cfItem(
    'texas_sauce',
    'تكساس',
    'صوصات',
    25,
    'texas-sauce.webp',
    'صوص تكساس المتبل بطعم غني ومميز.',
    { unitLabel: 'علبة صوص' }
  ),
  cfItem(
    'fire_sauce',
    'صوص فاير',
    'صوصات',
    30,
    '/src/assets/images/cf_fire_sauce_1796500833655.jpg',
    'صوص فاير الحار الخاص بمطعم تشيكن فاير.',
    { unitLabel: 'علبة صوص' }
  ),
  cfItem(
    'thousand_island',
    'تاوزند ايلند',
    'صوصات',
    25,
    'thousand-island.webp',
    'صوص تاوزند أيلند الكريمي.',
    { unitLabel: 'علبة صوص' }
  ),
  cfItem(
    'bbq_sauce',
    'باربيكيو',
    'صوصات',
    30,
    'bbq-sauce.webp',
    'صوص باربيكيو مدخن.',
    { unitLabel: 'علبة صوص' }
  ),
  cfItem(
    'jalapeno_sauce',
    'هالبينو',
    'صوصات',
    30,
    'jalapeno-sauce.webp',
    'صوص هالبينو سبايسي.',
    { unitLabel: 'علبة صوص' }
  ),

  // ── مشروبات ──
  cfItem(
    'water',
    'مياه',
    'مشروبات',
    15,
    '/src/assets/images/cf_mineral_water_1796500833567.jpg',
    'زجاجة مياه معدنية باردة.',
    { unitLabel: 'زجاجة' }
  ),
  cfItem(
    'soda',
    'صودا',
    'مشروبات',
    30,
    '/src/assets/images/cf_sparkling_soda_1796500833490.jpg',
    'مشروب غازي بارد ومنعش.',
    { unitLabel: 'عبوة' }
  ),
  cfItem(
    'v7_can',
    'V7 كنز',
    'مشروبات',
    30,
    'v7-can.webp',
    'مشروب V7 كولا كنز مثلج.',
    { unitLabel: 'كنز' }
  ),
  cfItem(
    'cola_liter',
    'لتر كولا',
    'مشروبات',
    60,
    'cola-liter.webp',
    'زجاجة كولا عائلية 1 لتر باردة.',
    { unitLabel: 'زجاجة 1 لتر' }
  ),
];
