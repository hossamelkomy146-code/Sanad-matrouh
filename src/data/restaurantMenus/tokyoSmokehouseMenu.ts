import { SeedProductEntry } from '../baseSeedProducts';

const TK_MERCHANT_ID = 'matrouh-rest-tokyo-smokehouse';
const TK_MERCHANT_NAME = 'Tokyo Smokehouse';

function tkItem(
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
    id: `tk_${slug}`,
    name,
    description,
    category: 'restaurants_cafes',
    menuCategory,
    merchantId: TK_MERCHANT_ID,
    merchantShopName: TK_MERCHANT_NAME,
    basePrice,
    ...(options?.compareAtBasePrice ? { compareAtBasePrice: options.compareAtBasePrice } : {}),
    costPrice: Math.round(basePrice * 0.74),
    stock: 50,
    unitLabel: options?.unitLabel ?? 'سندوتش',
    imageUrl: `/assets/menus/tokyo-smokehouse/${imageFile}`,
    isBestSeller: Boolean(options?.isBestSeller),
    isOnOffer: Boolean(options?.isOnOffer),
    active: true,
    soldCount: options?.isOnOffer ? 124 : options?.isBestSeller ? 80 : 28,
  };
}

/**
 * Complete menu for Tokyo Smokehouse (مرسى مطروح) — 38 items across 6 sections,
 * including the featured December Box offer redesigned cleanly for Sanad.
 */
export const TOKYO_SMOKEHOUSE_MENU_PRODUCTS: SeedProductEntry[] = [
  // ── عروض طوكيو (1) ──
  tkItem(
    'offer_december_box',
    'بوكس ديسمبر',
    'عروض طوكيو',
    230,
    'offer-december-box.webp',
    'عرض التوفير الأقوى بخصم 160 جنيه: بوكس شتوي فاخر يضم 2 برجر مدخن مع بطاطس محمّلة بالجبنة الشيدر وكول سلو وصوص باربيكيو مدخن.',
    { isBestSeller: true, isOnOffer: true, compareAtBasePrice: 390, unitLabel: 'بوكس عرض' }
  ),

  // ── برجر لحم مدخن (9) ──
  tkItem(
    'burger_old_school',
    'أولد سكول',
    'برجر لحم مدخن',
    145,
    'burger-old-school.webp',
    'برجر لحم بقري مشوي على اللهب مع الخس والطماطم والمخلل والصوص الكلاسيكي في خبز بريوش طري.'
  ),
  tkItem(
    'burger_boston',
    'بوسطن برجر',
    'برجر لحم مدخن',
    155,
    'burger-boston.webp',
    'برجر لحم عصاري مع البصل المكرمل والجبنة الشيدر وصوص بوسطن الكريمي المدخن.'
  ),
  tkItem(
    'burger_cheesy_mushroom',
    'تشيزي مشروم',
    'برجر لحم مدخن',
    160,
    'burger-cheesy-mushroom.webp',
    'برجر لحم مشوي غارق في صوص المشروم السوتيه والجبنة الشيدر السايحة.'
  ),
  tkItem(
    'burger_cheesy_lover',
    'تشيزي لوفر',
    'برجر لحم مدخن',
    160,
    'burger-cheesy-lover.webp',
    'برجر لعشاق الجبنة مع دبل شيدر سايح وصوص الجبنة الكريمي والخضار الطازج.',
    { isBestSeller: true }
  ),
  tkItem(
    'burger_smoke',
    'سموك برجر',
    'برجر لحم مدخن',
    160,
    'burger-smoke.webp',
    'برجر لحم مدخن بصوص الباربيكيو الأصلي مع البيف بيكون المقرمش والجبنة الشيدر.',
    { isBestSeller: true }
  ),
  tkItem(
    'burger_hangover',
    'هانج اوفر',
    'برجر لحم مدخن',
    180,
    'burger-hangover.webp',
    'برجر مشبع باللحم المشوي والبيكون المدخن والجبنة السايحة وصوص الهانج أوفر الخاص.'
  ),
  tkItem(
    'burger_smoked_sausage',
    'سجق مدخن',
    'برجر لحم مدخن',
    200,
    'burger-smoked-sausage.webp',
    'سندوتش سجق مدخن على الخشب لعدة ساعات مع الجبنة السايحة وصوص الباربيكيو.'
  ),
  tkItem(
    'burger_tokyo_style',
    'طوكيو ستايل',
    'برجر لحم مدخن',
    260,
    'burger-tokyo-style.webp',
    'توقيع طوكيو سموك هاوس: برجر لحم فاخر تعلوه شرائح اللحم المدخن والجبنة والصوص الخاص.',
    { isBestSeller: true }
  ),
  tkItem(
    'burger_brisket',
    'بريسكت برجر',
    'برجر لحم مدخن',
    265,
    'burger-brisket.webp',
    'لحم بريسكت مدخن على نار هادئة حتى الذوبان مع الجبنة الشيدر وصوص السموك في خبز بريوش.',
    { isBestSeller: true }
  ),

  // ── برجر فراخ كرسبي (8) ──
  tkItem(
    'chicken_crispy',
    'كريسبي',
    'برجر فراخ كرسبي',
    140,
    'chicken-crispy.webp',
    'صدر دجاج كرسبي ذهبي مقرمش مع الخس الطازج والمايونيز في خبز بريوش.'
  ),
  tkItem(
    'chicken_tender_bbq',
    'تندر باربكيو',
    'برجر فراخ كرسبي',
    145,
    'chicken-tender-bbq.webp',
    'تندر دجاج مقرمش مغطى بصوص الباربيكيو المدخن والجبنة الشيدر والخس.'
  ),
  tkItem(
    'chicken_nashville_zinger',
    'ناشفل زنجر',
    'برجر فراخ كرسبي',
    145,
    'chicken-nashville-zinger.webp',
    'دجاج زنجر سبايسي بتتبيلة ناشفل الحارة مع المخلل وصوص الرانش البارد.',
    { isBestSeller: true }
  ),
  tkItem(
    'chicken_mighty_zinger',
    'مايتي زنجر',
    'برجر فراخ كرسبي',
    145,
    'chicken-mighty-zinger.webp',
    'قطعة دجاج زنجر حار مقرمشة مع الجبنة الشيدر والتركي والصوص الحار.'
  ),
  tkItem(
    'chicken_zinger_supreme',
    'زنجر سوبريم',
    'برجر فراخ كرسبي',
    150,
    'chicken-zinger-supreme.webp',
    'تشيكن زنجر سوبريم مقرمش مع شرائح التركي المدخن والجبنة والخس والطماطم.'
  ),
  tkItem(
    'chicken_master',
    'تشيكن ماستر',
    'برجر فراخ كرسبي',
    160,
    'chicken-master.webp',
    'سندوتش دجاج مقرمش محمّل بصوص الشيدر والباربيكيو وقطع الدجاج المقرمشة.'
  ),
  tkItem(
    'chicken_creamy_ranch',
    'تشيكن كريمي رانش',
    'برجر فراخ كرسبي',
    160,
    'chicken-creamy-ranch.webp',
    'صدر دجاج مقرمش غارق في صوص الرانش الكريمي الغني مع الخس والجبنة.'
  ),
  tkItem(
    'chicken_mushroom',
    'تشيكن ماشروم',
    'برجر فراخ كرسبي',
    165,
    'chicken-mushroom.webp',
    'دجاج كرسبي ذهبي مع صوص المشروم الكريمي والجبنة الذائبة.'
  ),

  // ── وجبات وبوكسات مدخنة (7) ──
  tkItem(
    'meal_sausage',
    'وجبة سجق',
    'وجبات وبوكسات مدخنة',
    230,
    'meal-sausage.webp',
    'وجبة سجق مدخن تقدم مع أرز بسمتي متبل وبطاطس فرايز وعيش بريوش وصوصات.',
    { unitLabel: 'وجبة' }
  ),
  tkItem(
    'meal_brisket',
    'وجبة بريسكت',
    'وجبات وبوكسات مدخنة',
    340,
    'meal-brisket.webp',
    'شرائح بريسكت مدخن طرية تقدم مع أرز بسمتي وبطاطس مقرمشة وخبز بريوش وصوص باربيكيو.',
    { isBestSeller: true, unitLabel: 'وجبة' }
  ),
  tkItem(
    'meal_tokyo',
    'وجبة طوكيو',
    'وجبات وبوكسات مدخنة',
    540,
    'meal-tokyo.webp',
    'وجبة طوكيو المشبعة: تشكيلة لحوم مدخنة مع أرز بسمتي وبطاطس وعيش وصوصات.',
    { unitLabel: 'وجبة' }
  ),
  tkItem(
    'meal_couple',
    'وجبة الكابل',
    'وجبات وبوكسات مدخنة',
    780,
    'meal-couple.webp',
    'صينية مدخنة لفردين تضم بريسكت وسجق وأضلاع مدخنة مع أرز بسمتي وبطاطس وخبز وصوصات.',
    { isBestSeller: true, unitLabel: 'صينية' }
  ),
  tkItem(
    'meal_mix_smoke',
    'ميكس سموك',
    'وجبات وبوكسات مدخنة',
    1600,
    'meal-mix-smoke.webp',
    'وليمة عائلية من اللحوم المدخنة على الخشب (بريسكت، أضلاع، سجق، دجاج) مع أرز وبطاطس وصوصات.',
    { unitLabel: 'وليمة' }
  ),
  tkItem(
    'meal_ultra_mix_smoke',
    'الترا ميكس سموك',
    'وجبات وبوكسات مدخنة',
    1800,
    'meal-ultra-mix-smoke.webp',
    'صينية الترا ميكس سموك الضخمة بأوزان مضاعفة من البريسكت والضلوع المدخنة والبطاطس والأرز.',
    { unitLabel: 'وليمة' }
  ),
  tkItem(
    'meal_king_mix_smoke',
    'كينج ميكس سموك',
    'وجبات وبوكسات مدخنة',
    2000,
    'meal-king-mix-smoke.webp',
    'أضخم وليمة مدخنة من طوكيو سموك هاوس للعائلات واللمات مع تشكيلة كاملة من المدخنات والصوصات.',
    { isBestSeller: true, unitLabel: 'وليمة' }
  ),

  // ── فرايز مدخنة (8) ──
  tkItem(
    'fries_cheese',
    'تشيز فرايز',
    'فرايز مدخنة',
    85,
    'fries-cheese.webp',
    'بطاطس فرايز مقرمشة مغطاة بصوص الجبنة الشيدر الذائبة.',
    { unitLabel: 'علبة' }
  ),
  tkItem(
    'fries_jalapeno',
    'هالبينو فرايز',
    'فرايز مدخنة',
    95,
    'fries-jalapeno.webp',
    'بطاطس بالجبنة الشيدر وحلقات الهالبينو الحار والصوص المدخن.',
    { unitLabel: 'علبة' }
  ),
  tkItem(
    'fries_tokyo',
    'طوكيو فرايز',
    'فرايز مدخنة',
    100,
    'fries-tokyo.webp',
    'بطاطس طوكيو المميزة بالجبنة السايحة وصوص طوكيو المدخن والهالبينو.',
    { isBestSeller: true, unitLabel: 'علبة' }
  ),
  tkItem(
    'fries_mushroom',
    'ماشروم فرايز',
    'فرايز مدخنة',
    105,
    'fries-mushroom.webp',
    'بطاطس مقرمشة مغطاة بصوص الشيدر وشرائح المشروم السوتيه الكريمي.',
    { unitLabel: 'علبة' }
  ),
  tkItem(
    'fries_bacon',
    'بيكون فرايز',
    'فرايز مدخنة',
    105,
    'fries-bacon.webp',
    'بطاطس بالجبنة الشيدر وقطع البيف بيكون المدخن المقرمش.',
    { unitLabel: 'علبة' }
  ),
  tkItem(
    'fries_chicken',
    'تشيكن فرايز',
    'فرايز مدخنة',
    110,
    'fries-chicken.webp',
    'بطاطس بالجبنة الشيدر تعلوها قطع الدجاج الكرسبي وصوص الرانش.',
    { unitLabel: 'علبة' }
  ),
  tkItem(
    'fries_beef',
    'بيف فرايز',
    'فرايز مدخنة',
    120,
    'fries-beef.webp',
    'بطاطس مقرمشة محمّلة باللحم البقري المتبل وصوص الجبنة والباربيكيو.',
    { unitLabel: 'علبة' }
  ),
  tkItem(
    'fries_brisket',
    'برسكت فرايز',
    'فرايز مدخنة',
    155,
    'fries-brisket.webp',
    'بطاطس بالجبنة الشيدر محمّلة بشرائح لحم البريسكت المدخن الطري.',
    { isBestSeller: true, unitLabel: 'علبة' }
  ),

  // ── إضافات ومشروبات (5) ──
  tkItem(
    'drink_water_small',
    'مياه صغيرة',
    'إضافات ومشروبات',
    10,
    'drink-water-small.webp',
    'زجاجة مياه معدنية باردة حجم صغير.',
    { unitLabel: 'زجاجة' }
  ),
  tkItem(
    'drink_water_large',
    'مياه كبيرة',
    'إضافات ومشروبات',
    20,
    'drink-water-large.webp',
    'زجاجة مياه معدنية باردة حجم كبير.',
    { unitLabel: 'زجاجة' }
  ),
  tkItem(
    'side_coleslaw',
    'كلوسلو',
    'إضافات ومشروبات',
    30,
    'side-coleslaw.webp',
    'سلطة كول سلو طازجة كريمية بالكرنب والجزر.',
    { unitLabel: 'علبة' }
  ),
  tkItem(
    'drink_soda',
    'مياه غازية',
    'إضافات ومشروبات',
    30,
    'drink-soda.webp',
    'مشروب غازي كانز مثلج ومنعش.',
    { unitLabel: 'كانز' }
  ),
  tkItem(
    'side_combo',
    'كومبو',
    'إضافات ومشروبات',
    65,
    'side-combo.webp',
    'إضافة كومبو بطاطس فرايز ذهبية مقرمشة مع مشروب غازي كانز.',
    { isBestSeller: true, unitLabel: 'كومبو' }
  ),
];
