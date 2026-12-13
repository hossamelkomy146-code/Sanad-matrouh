import { SeedProductEntry } from '../baseSeedProducts';

const SV_MERCHANT_ID = 'matrouh-rest-savor';
const SV_MERCHANT_NAME = 'سافور - SAVOR';

function svItem(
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
    id: `sv_${slug}`,
    name,
    description,
    category: 'restaurants_cafes',
    menuCategory,
    merchantId: SV_MERCHANT_ID,
    merchantShopName: SV_MERCHANT_NAME,
    basePrice,
    costPrice: Math.round(basePrice * 0.74),
    stock: 50,
    unitLabel: options?.unitLabel ?? 'سندوتش',
    imageUrl: `/assets/menus/savor/${imageFile}`,
    isBestSeller: Boolean(options?.isBestSeller),
    isOnOffer: false,
    active: true,
    soldCount: options?.isBestSeller ? 68 : 24,
  };
}

/**
 * Complete menu for سافور - SAVOR (شارع إسكندرية، مرسى مطروح) — 62 items across 6 sections.
 */
export const SAVOR_MENU_PRODUCTS: SeedProductEntry[] = [
  // ── تشيكن كرسبي (7) ──
  svItem(
    'chicken_classic',
    'تشيكن كلاسيك',
    'تشيكن كرسبي',
    125,
    'chicken-classic.webp',
    'صدر دجاج كرسبي مقرمش مع جبنة شيدر وخس طازج وصوص سافور الكلاسيك في خبز بريوش طري.',
    { isBestSeller: true, unitLabel: 'برجر' }
  ),
  svItem(
    'chicken_zinger',
    'تشيكن زنجر',
    'تشيكن كرسبي',
    130,
    'chicken-zinger.webp',
    'دجاج زنجر كرسبي حار متبل مع جبنة شيدر وخس مقرمش وصوص كريمي خاص.',
    { isBestSeller: true, unitLabel: 'برجر' }
  ),
  svItem(
    'chicken_cheese',
    'تشيكن تشيز',
    'تشيكن كرسبي',
    130,
    'chicken-cheese.webp',
    'دجاج كرسبي ذهبي مغطى بطبقة غنية من صوص الجبنة الشيدر الذائبة والخس الطازج.',
    { unitLabel: 'برجر' }
  ),
  svItem(
    'chicken_ranch',
    'تشيكن رانش',
    'تشيكن كرسبي',
    130,
    'chicken-ranch.webp',
    'دجاج كرسبي مقرمش مع جبنة شيدر وخس طازج وصوص الرانش الكريمي الغني.',
    { unitLabel: 'برجر' }
  ),
  svItem(
    'chicken_jalapeno',
    'تشيكن هالبينو',
    'تشيكن كرسبي',
    140,
    'chicken-jalapeno.webp',
    'دجاج كرسبي حار مع شرائح فلفل الهالبينو والجبنة الشيدر وصوص سبايسي خاص.',
    { unitLabel: 'برجر' }
  ),
  svItem(
    'chicken_smoked',
    'تشيكن مدخن',
    'تشيكن كرسبي',
    140,
    'chicken-smoked.webp',
    'دجاج كرسبي مقرمش مع شرائح التركي المدخن والجبنة الذائبة وصوص الباربكيو المدخن.',
    { unitLabel: 'برجر' }
  ),
  svItem(
    'chicken_savor',
    'تشيكن سافور',
    'تشيكن كرسبي',
    155,
    'chicken-savor.webp',
    'سندوتش سافور المميز بدجاج كرسبي وحلقات البصل المقرمشة وصوص سافور السري والجبنة.',
    { isBestSeller: true, unitLabel: 'برجر' }
  ),

  // ── برجر لحمة (6) ──
  svItem(
    'beef_classic',
    'لحمة كلاسيك',
    'برجر لحمة',
    105,
    'beef-classic.webp',
    'قطعة برجر لحم بقري مشوي على اللهب مع خس طازج وصوص سافور الكلاسيك في خبز بريوش.',
    { isBestSeller: true, unitLabel: 'برجر' }
  ),
  svItem(
    'beef_cheese',
    'لحمة جبنة',
    'برجر لحمة',
    115,
    'beef-cheese.webp',
    'برجر لحم بقري مشوي مغطى بشريحة جبنة شيدر ذائبة وخس مقرمش وصوص خاص.',
    { isBestSeller: true, unitLabel: 'برجر' }
  ),
  svItem(
    'beef_smoked',
    'لحمة مدخن',
    'برجر لحمة',
    125,
    'beef-smoked.webp',
    'برجر لحم بقري مشوي مع شرائح البيف بيكون المدخن وجبنة شيدر وصوص مدخن.',
    { unitLabel: 'برجر' }
  ),
  svItem(
    'beef_mushroom',
    'لحمة مشروم',
    'برجر لحمة',
    125,
    'beef-mushroom.webp',
    'برجر لحم بقري مشوي مع مشروم سوتيه طازج وصوص كريمي غني وجبنة ذائبة.',
    { unitLabel: 'برجر' }
  ),
  svItem(
    'beef_jalapeno',
    'لحمة هالبينو',
    'برجر لحمة',
    125,
    'beef-jalapeno.webp',
    'برجر لحم بقري مشوي مع شرائح هالبينو حار وجبنة شيدر وصوص سبايسي.',
    { unitLabel: 'برجر' }
  ),
  svItem(
    'beef_savor',
    'لحمة سافور',
    'برجر لحمة',
    145,
    'beef-savor.webp',
    'برجر سافور الخاص باللحم المشوي وحلقات البصل الذهبية والبيكون المدخن وصوص سافور.',
    { isBestSeller: true, unitLabel: 'برجر' }
  ),

  // ── مكرونة وماك أند تشيز (9) ──
  svItem(
    'chicken_mac_cheese',
    'تشيكن ماك اند تشيز',
    'مكرونة وماك أند تشيز',
    130,
    'chicken-mac-cheese.webp',
    'طبق ماك أند تشيز غني بصوص الجبنة الكريمي مع قطع الدجاج المتبل ورشة أعشاب.',
    { isBestSeller: true, unitLabel: 'طبق' }
  ),
  svItem(
    'pasta_chicken_grill',
    'مكرونة تشيكن جريل',
    'مكرونة وماك أند تشيز',
    125,
    'pasta-chicken-grill.webp',
    'مكرونة كريمي مع شرائح صدور الدجاج المشوي على الجريل والخضار والصوص الخاص.',
    { unitLabel: 'طبق' }
  ),
  svItem(
    'pasta_chicken_jalapeno',
    'مكرونة تشيكن هالبينو',
    'مكرونة وماك أند تشيز',
    140,
    'pasta-chicken-jalapeno.webp',
    'مكرونة بصوص الجبنة الكريمي مع قطع الدجاج الكرسبي وشرائح فلفل الهالبينو.',
    { unitLabel: 'طبق' }
  ),
  svItem(
    'pasta_chicken_smoked',
    'مكرونة تشيكن مدخن',
    'مكرونة وماك أند تشيز',
    140,
    'pasta-chicken-smoked.webp',
    'مكرونة غنية بصوص الجبنة مع قطع الدجاج والتركي المدخن وصوص سافور.',
    { unitLabel: 'طبق' }
  ),
  svItem(
    'pasta_beef',
    'مكرونة لحمة',
    'مكرونة وماك أند تشيز',
    145,
    'pasta-beef.webp',
    'مكرونة كريمي بالجبنة الذائبة مغطاة بلحم مفروم متبل على طريقة سافور.',
    { unitLabel: 'طبق' }
  ),
  svItem(
    'pasta_sogoq',
    'مكرونة سجق',
    'مكرونة وماك أند تشيز',
    135,
    'pasta-sogoq.webp',
    'مكرونة بصوص الجبنة الكريمي مع شرائح السجق الشرقي المتبل.',
    { unitLabel: 'طبق' }
  ),
  svItem(
    'pasta_pastrami',
    'مكرونة بسطرمة',
    'مكرونة وماك أند تشيز',
    135,
    'pasta-pastrami.webp',
    'مكرونة كريمي بالجبنة الشيدر مغطاة بشرائح البسطرمة البلدي.',
    { unitLabel: 'طبق' }
  ),
  svItem(
    'pasta_mix_meat',
    'مكرونة مشكل لحوم',
    'مكرونة وماك أند تشيز',
    155,
    'pasta-mix-meat.webp',
    'مكرونة بصوص الجبنة الكريمي مع ميكس لحم مفروم وبسطرمة وسجق شرقي.',
    { isBestSeller: true, unitLabel: 'طبق' }
  ),
  svItem(
    'pasta_savor',
    'مكرونة سافور',
    'مكرونة وماك أند تشيز',
    165,
    'pasta-savor.webp',
    'طبق مكرونة سافور السبيشال بصوص الجبنة وميكس اللحوم والدجاج والصوص المميز.',
    { isBestSeller: true, unitLabel: 'طبق' }
  ),

  // ── بطاطس (8) ──
  svItem(
    'fries_savor',
    'بطاطس سافور',
    'بطاطس',
    130,
    'fries-savor.webp',
    'كوب بطاطس محمرة مقرمشة محمّلة بميكس اللحوم والدجاج وصوص الجبنة وصوص سافور.',
    { isBestSeller: true, unitLabel: 'كوب' }
  ),
  svItem(
    'fries_plain',
    'بطاطس ساده',
    'بطاطس',
    45,
    'fries-plain.webp',
    'كوب بطاطس مقلية ذهبية مقرمشة متبلة برشة ملح خفيفة.',
    { isBestSeller: true, unitLabel: 'كوب' }
  ),
  svItem(
    'fries_spicy',
    'بطاطس سبايسي',
    'بطاطس',
    65,
    'fries-spicy.webp',
    'بطاطس مقرمشة مغطاة بصوص السبايسي الحار وتوابل سافور.',
    { unitLabel: 'كوب' }
  ),
  svItem(
    'fries_cheese',
    'بطاطس جبنة',
    'بطاطس',
    70,
    'fries-cheese.webp',
    'بطاطس ذهبية مقرمشة غارقة في صوص الجبنة الشيدر الكريمي الساخن.',
    { isBestSeller: true, unitLabel: 'كوب' }
  ),
  svItem(
    'fries_ranch',
    'بطاطس رانش',
    'بطاطس',
    70,
    'fries-ranch.webp',
    'بطاطس مقرمشة مغطاة بصوص الرانش الكريمي والأعشاب.',
    { unitLabel: 'كوب' }
  ),
  svItem(
    'fries_jalapeno',
    'بطاطس هالبينو',
    'بطاطس',
    80,
    'fries-jalapeno.webp',
    'بطاطس محمرة بصوص الجبنة الشيدر وشرائح فلفل الهالبينو الحار.',
    { unitLabel: 'كوب' }
  ),
  svItem(
    'fries_chicken',
    'بطاطس تشيكن',
    'بطاطس',
    105,
    'fries-chicken.webp',
    'بطاطس مقرمشة مع قطع الدجاج الكرسبي وصوص الجبنة والباربكيو.',
    { isBestSeller: true, unitLabel: 'كوب' }
  ),
  svItem(
    'fries_beef',
    'بطاطس لحمة',
    'بطاطس',
    120,
    'fries-beef.webp',
    'بطاطس مقرمشة مغطاة باللحم المفروم المتبل وصوص الجبنة والباربكيو.',
    { unitLabel: 'كوب' }
  ),

  // ── تورتيلا (19) ──
  svItem(
    'tortilla_chicken_classic',
    'تشيكن كلاسيك تورتيلا',
    'تورتيلا',
    125,
    'tortilla-chicken-classic.webp',
    'راب تورتيلا محمص بحشوة الدجاج الكرسبي والخس والجبنة والصوص الكلاسيك.',
    { isBestSeller: true, unitLabel: 'راب تورتيلا' }
  ),
  svItem(
    'tortilla_chicken_zinger',
    'تشيكن زنجر تورتيلا',
    'تورتيلا',
    130,
    'tortilla-chicken-zinger.webp',
    'راب تورتيلا بحشوة الدجاج الزنجر الحار المقرمش مع الجبنة والخس والصوص.',
    { isBestSeller: true, unitLabel: 'راب تورتيلا' }
  ),
  svItem(
    'tortilla_chicken_cheese',
    'تشيكن تشيز تورتيلا',
    'تورتيلا',
    130,
    'tortilla-chicken-cheese.webp',
    'راب تورتيلا محمص بقطع الدجاج الكرسبي وصوص الجبنة الشيدر الغني.',
    { unitLabel: 'راب تورتيلا' }
  ),
  svItem(
    'tortilla_chicken_ranch',
    'تشيكن رانش تورتيلا',
    'تورتيلا',
    130,
    'tortilla-chicken-ranch.webp',
    'راب تورتيلا دجاج كرسبي مقرمش مع خس طازج وصوص الرانش الكريمي.',
    { unitLabel: 'راب تورتيلا' }
  ),
  svItem(
    'tortilla_chicken_smoked',
    'تشيكن مدخن تورتيلا',
    'تورتيلا',
    140,
    'tortilla-chicken-smoked.webp',
    'راب تورتيلا محمص بدجاج كرسبي وتركي مدخن وجبنة وصوص باربكيو مدخن.',
    { unitLabel: 'راب تورتيلا' }
  ),
  svItem(
    'tortilla_chicken_jalapeno',
    'تشيكن هالبينو تورتيلا',
    'تورتيلا',
    140,
    'tortilla-chicken-jalapeno.webp',
    'راب تورتيلا بدجاج كرسبي حار وشرائح هالبينو وجبنة شيدر وصوص سبايسي.',
    { unitLabel: 'راب تورتيلا' }
  ),
  svItem(
    'tortilla_chicken_savor',
    'تشيكن سافور تورتيلا',
    'تورتيلا',
    145,
    'tortilla-chicken-savor.webp',
    'راب تورتيلا سافور المميز بدجاج كرسبي وميكس الجبن والصوص السري.',
    { unitLabel: 'راب تورتيلا' }
  ),
  svItem(
    'tortilla_beef_classic',
    'تورتيلا لحمة كلاسيك',
    'تورتيلا',
    150,
    'tortilla-beef-classic.webp',
    'خبز تورتيلا مطوي محمص على الجريل بحشوة برجر اللحم المشوي والخس والصوص الكلاسيك.',
    { unitLabel: 'تورتيلا' }
  ),
  svItem(
    'tortilla_beef_cheese',
    'تورتيلا لحمة جبنة',
    'تورتيلا',
    155,
    'tortilla-beef-cheese.webp',
    'تورتيلا محمص على الجريل بحشوة اللحم المشوي والجبنة الشيدر الذائبة.',
    { isBestSeller: true, unitLabel: 'تورتيلا' }
  ),
  svItem(
    'tortilla_beef_smoked',
    'تورتيلا لحمة مدخن',
    'تورتيلا',
    165,
    'tortilla-beef-smoked.webp',
    'تورتيلا لحم مشوي مع شرائح البيكون المدخن وجبنة شيدر وصوص مدخن.',
    { unitLabel: 'تورتيلا' }
  ),
  svItem(
    'tortilla_beef_mushroom',
    'تورتيلا لحمة مشروم',
    'تورتيلا',
    165,
    'tortilla-beef-mushroom.webp',
    'تورتيلا لحم مشوي مع مشروم سوتيه طازج وجبنة ذائبة وصوص كريمي.',
    { unitLabel: 'تورتيلا' }
  ),
  svItem(
    'tortilla_beef_jalapeno',
    'تورتيلا لحمة هالبينو',
    'تورتيلا',
    165,
    'tortilla-beef-jalapeno.webp',
    'تورتيلا لحم مشوي مع شرائح فلفل الهالبينو والجبنة الشيدر والصوص الحار.',
    { unitLabel: 'تورتيلا' }
  ),
  svItem(
    'tortilla_beef_savor',
    'تورتيلا لحمة سافور',
    'تورتيلا',
    175,
    'tortilla-beef-savor.webp',
    'تورتيلا سافور السبيشال باللحم المشوي وحلقات البصل المقرمشة وصوص سافور.',
    { isBestSeller: true, unitLabel: 'تورتيلا' }
  ),
  svItem(
    'tortilla_fries_classic',
    'تورتيلا بطاطس كلاسيك',
    'تورتيلا',
    55,
    'tortilla-fries-classic.webp',
    'راب تورتيلا محمص بحشوة البطاطس المقرمشة والصوص الكلاسيك.',
    { unitLabel: 'راب تورتيلا' }
  ),
  svItem(
    'tortilla_fries_spicy',
    'تورتيلا بطاطس سبايسي',
    'تورتيلا',
    65,
    'tortilla-fries-spicy.webp',
    'راب تورتيلا بطاطس مقرمشة مع صوص السبايسي الحار.',
    { unitLabel: 'راب تورتيلا' }
  ),
  svItem(
    'tortilla_fries_cheese',
    'تورتيلا بطاطس جبنة',
    'تورتيلا',
    75,
    'tortilla-fries-cheese.webp',
    'راب تورتيلا بطاطس محمرة غارقة في صوص الجبنة الشيدر الساخن.',
    { isBestSeller: true, unitLabel: 'راب تورتيلا' }
  ),
  svItem(
    'tortilla_fries_ranch',
    'تورتيلا بطاطس رانش',
    'تورتيلا',
    75,
    'tortilla-fries-ranch.webp',
    'راب تورتيلا بطاطس مقرمشة مع صوص الرانش الكريمي.',
    { unitLabel: 'راب تورتيلا' }
  ),
  svItem(
    'tortilla_fries_jalapeno',
    'تورتيلا بطاطس هالبينو',
    'تورتيلا',
    85,
    'tortilla-fries-jalapeno.webp',
    'راب تورتيلا بطاطس مقرمشة مع شرائح الهالبينو وصوص الجبنة.',
    { unitLabel: 'راب تورتيلا' }
  ),
  svItem(
    'tortilla_fries_chicken',
    'تورتيلا بطاطس تشيكن',
    'تورتيلا',
    100,
    'tortilla-fries-chicken.webp',
    'راب تورتيلا محمص بميكس البطاطس المقرمشة وقطع الدجاج الكرسبي والصوص.',
    { isBestSeller: true, unitLabel: 'راب تورتيلا' }
  ),

  // ── صوصات وإضافات (13) ──
  svItem(
    'onion_rings',
    'حلقات بصل',
    'صوصات وإضافات',
    70,
    'onion-rings.webp',
    'كوب حلقات بصل مقلية ذهبية مقرمشة.',
    { isBestSeller: true, unitLabel: 'كوب' }
  ),
  svItem(
    'mozzarella_sticks',
    'موزريلا ستيك',
    'صوصات وإضافات',
    85,
    'mozzarella-sticks.webp',
    'أصابع جبنة موزاريلا مقرمشة ذهبية محشوة جبنة مطاطية ساخنة.',
    { isBestSeller: true, unitLabel: 'كوب' }
  ),
  svItem(
    'chicken_strips_piece',
    'قطعة استربس',
    'صوصات وإضافات',
    45,
    'chicken-strips.webp',
    'قطعة تشيكن استربس كرسبي مقرمشة بتتبيلة سافور.',
    { unitLabel: 'قطعة' }
  ),
  svItem(
    'addon_smoked',
    'إضافة مدخن',
    'صوصات وإضافات',
    40,
    'addon-smoked.webp',
    'علبة شرائح لحم مدخن طازجة كإضافة مع البرجر أو البطاطس.',
    { unitLabel: 'إضافة' }
  ),
  svItem(
    'addon_mushroom',
    'إضافة مشروم',
    'صوصات وإضافات',
    40,
    'addon-mushroom.webp',
    'علبة مشروم سوتيه متبل بالزبدة والأعشاب.',
    { unitLabel: 'إضافة' }
  ),
  svItem(
    'addon_jalapeno',
    'إضافة هالبينو',
    'صوصات وإضافات',
    25,
    'addon-jalapeno.webp',
    'علبة شرائح فلفل هالبينو مخلل حار.',
    { unitLabel: 'إضافة' }
  ),
  svItem(
    'sauce_cheese',
    'صوص تشيز',
    'صوصات وإضافات',
    30,
    'sauce-cheese.webp',
    'كوب صوص جبنة شيدر كريمي ساخن.',
    { unitLabel: 'صوص' }
  ),
  svItem(
    'sauce_texas',
    'صوص تكسس',
    'صوصات وإضافات',
    30,
    'sauce-texas.webp',
    'كوب صوص تكسس سافور الغني المتبل.',
    { unitLabel: 'صوص' }
  ),
  svItem(
    'sauce_ranch',
    'صوص رانش',
    'صوصات وإضافات',
    25,
    'sauce-ranch.webp',
    'كوب صوص رانش كريمي بالأعشاب.',
    { unitLabel: 'صوص' }
  ),
  svItem(
    'sauce_bbq',
    'صوص باربكيو',
    'صوصات وإضافات',
    25,
    'sauce-bbq.webp',
    'كوب صوص باربكيو مدخن غني.',
    { unitLabel: 'صوص' }
  ),
  svItem(
    'sauce_spicy',
    'صوص سبايسي',
    'صوصات وإضافات',
    25,
    'sauce-spicy.webp',
    'كوب صوص سبايسي حار لعشاق الطعم القوي.',
    { unitLabel: 'صوص' }
  ),
  svItem(
    'sauce_thousand_island',
    'صوص ألف جزيرة',
    'صوصات وإضافات',
    20,
    'sauce-thousand-island.webp',
    'كوب صوص ألف جزيرة كريمي.',
    { unitLabel: 'صوص' }
  ),
  svItem(
    'sauce_ketchup',
    'صوص كاتشب',
    'صوصات وإضافات',
    10,
    'sauce-ketchup.webp',
    'كوب صوص كاتشب طماطم.',
    { unitLabel: 'صوص' }
  ),
];
