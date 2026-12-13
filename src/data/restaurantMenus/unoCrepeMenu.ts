import { SeedProductEntry } from '../baseSeedProducts';

const UNO_CREPE_MERCHANT_ID = 'matrouh-rest-uno-crepe';
const UNO_CREPE_MERCHANT_NAME = 'أونو كريب';

function unoCrepeItem(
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
    id: `uno_crepe_${slug}`,
    name,
    description,
    category: 'restaurants_cafes',
    menuCategory,
    merchantId: UNO_CREPE_MERCHANT_ID,
    merchantShopName: UNO_CREPE_MERCHANT_NAME,
    basePrice,
    costPrice: Math.round(basePrice * 0.72),
    stock: 70,
    unitLabel: options?.unitLabel ?? 'كريب',
    imageUrl,
    isBestSeller: Boolean(options?.isBestSeller),
    isOnOffer: false,
    active: true,
    soldCount: options?.isBestSeller ? 172 : 56,
  };
}

/**
 * Complete active menu for أونو كريب (بجوار مطعم أونو بيتزا، خلف مديرية التموين، مرسى مطروح)
 * 39 verified items across 5 sections: Savory Crepes, Uno Specials, Twisters, Fries, and Sweet Crepes.
 */
export const UNO_CREPE_MENU_PRODUCTS: SeedProductEntry[] = [
  // ── كريب حادق (21) ──
  unoCrepeItem(
    'crepe_mozzarella',
    'كريب موتزريلا',
    'كريب حادق',
    90,
    '/assets/menus/pizza-el-tekia/crepe-mozzarella.webp',
    'كريب مقرمش محشو جبنة موتزاريلا ذائبة مع فلفل وزيتون وصوص.'
  ),
  unoCrepeItem(
    'crepe_fries',
    'كريب بطاطس',
    'كريب حادق',
    100,
    '/assets/menus/pizza-el-tekia/crepe-fries.webp',
    'كريب بطاطس مقرمشة مع جبنة موتزاريلا وكاتشب ومايونيز.'
  ),
  unoCrepeItem(
    'crepe_hotdog',
    'كريب سوسيس',
    'كريب حادق',
    120,
    '/assets/menus/pizza-el-tekia/crepe-hotdog.webp',
    'كريب شرائح سوسيس مشوح مع جبنة موتزاريلا وفلفل وزيتون.'
  ),
  unoCrepeItem(
    'crepe_minced',
    'كريب مفروم',
    'كريب حادق',
    140,
    '/assets/menus/pizza-el-tekia/crepe-meats.webp',
    'كريب لحم بلدي مفروم متبل مع موتزاريلا وخضار وصوصات.'
  ),
  unoCrepeItem(
    'crepe_sausage',
    'كريب سجق',
    'كريب حادق',
    140,
    '/assets/menus/pizza-el-tekia/crepe-sausage.webp',
    'كريب سجق شرقي بلدي متبل مع جبنة موتزاريلا وفلفل ألوان.',
    { isBestSeller: true }
  ),
  unoCrepeItem(
    'crepe_ranch',
    'كريب رانش',
    'كريب حادق',
    140,
    '/assets/menus/pizza-el-tekia/crepe-chicken.webp',
    'كريب فراخ متبلة غارقة في صوص الرانش الكريمي وجبنة الموتزاريلا.',
    { isBestSeller: true }
  ),
  unoCrepeItem(
    'crepe_bbq',
    'كريب باربكيو',
    'كريب حادق',
    140,
    '/assets/menus/pizza-el-tekia/crepe-chicken.webp',
    'كريب دجاج مع صوص الباربكيو المدخن وجبنة موتزاريلا ذائبة.'
  ),
  unoCrepeItem(
    'crepe_thousand_island',
    'كريب ثاوزند أيلاند',
    'كريب حادق',
    140,
    '/assets/menus/pizza-el-tekia/crepe-chicken.webp',
    'كريب دجاج مع صوص الثاوزند أيلاند الكريمي والجبنة.'
  ),
  unoCrepeItem(
    'crepe_chicken_grill',
    'كريب فراخ جريل',
    'كريب حادق',
    140,
    '/assets/menus/pizza-el-tekia/crepe-chicken.webp',
    'كريب شرائح فراخ مشوية على الجريل مع فلفل ألوان وموتزاريلا.'
  ),
  unoCrepeItem(
    'crepe_chicken_jalapeno',
    'كريب تشيكن هالبينو',
    'كريب حادق',
    145,
    '/assets/menus/pizza-el-tekia/crepe-zinger.webp',
    'كريب دجاج مقرمش مع فلفل هالبينو حار وجبنة شيدر وموتزاريلا.'
  ),
  unoCrepeItem(
    'crepe_pastrami',
    'كريب بسطرمة',
    'كريب حادق',
    145,
    '/assets/menus/pizza-el-tekia/crepe-pastrami.webp',
    'كريب شرائح بسطرمة بلدي مع جبنة موتزاريلا وزيتون وفلفل.'
  ),
  unoCrepeItem(
    'crepe_crispy',
    'كريب كرسبي',
    'كريب حادق',
    150,
    '/assets/menus/pizza-el-tekia/crepe-zinger.webp',
    'كريب أصابع دجاج كرسبي مقرمش مع جبنة ذائبة وبطاطس وصوصات.',
    { isBestSeller: true }
  ),
  unoCrepeItem(
    'crepe_mix_cheese',
    'كريب مشكل جبن',
    'كريب حادق',
    150,
    '/assets/menus/pizza-el-tekia/crepe-mix-cheese.webp',
    'كريب غني بتشكيلة أجبان ذائبة (موتزاريلا، شيدر، رومي، كيري).'
  ),
  unoCrepeItem(
    'crepe_zinger',
    'كريب زنجر',
    'كريب حادق',
    155,
    '/assets/menus/pizza-el-tekia/crepe-zinger.webp',
    'كريب دجاج زنجر سبايسي مقرمش مع شيدر وموتزاريلا وصوص.',
    { isBestSeller: true }
  ),
  unoCrepeItem(
    'crepe_smoked',
    'كريب مدخن',
    'كريب حادق',
    155,
    '/assets/menus/pizza-el-tekia/crepe-meats.webp',
    'كريب لحوم وتركي مدخن مع صوص باربيكيو وجبنة موتزاريلا.'
  ),
  unoCrepeItem(
    'crepe_chicken_supreme',
    'كريب تشيكن سوبريم',
    'كريب حادق',
    155,
    '/assets/menus/pizza-el-tekia/crepe-chicken.webp',
    'كريب تشيكن سوبريم بقطع الدجاج والمشروم والخضار والموتزاريلا.'
  ),
  unoCrepeItem(
    'crepe_super_supreme',
    'كريب سوبر سوبريم',
    'كريب حادق',
    155,
    '/assets/menus/pizza-el-tekia/crepe-meats.webp',
    'كريب سوبر سوبريم بحشو غني من اللحوم والخضار والجبنة الذائبة.'
  ),
  unoCrepeItem(
    'crepe_smoke_texas',
    'كريب سموك تكساس',
    'كريب حادق',
    160,
    '/assets/menus/pizza-el-tekia/crepe-burger.webp',
    'كريب لحوم مدخنة بصوص تكساس الغني وجبنة موتزاريلا.'
  ),
  unoCrepeItem(
    'crepe_mix_meats',
    'كريب مشكل لحوم',
    'كريب حادق',
    160,
    '/assets/menus/pizza-el-tekia/crepe-meats.webp',
    'كريب مشكل لحوم (برجر، سجق، بسطرمة، سوسيس) مع موتزاريلا وصوصات.',
    { isBestSeller: true }
  ),
  unoCrepeItem(
    'crepe_mix_chicken',
    'كريب ميكس فراخ',
    'كريب حادق',
    170,
    '/assets/menus/pizza-el-tekia/crepe-chicken.webp',
    'كريب ميكس فراخ (جريل، كرسبي، زنجر، مدخن) مع أجبان وصوصات أونو.',
    { isBestSeller: true }
  ),
  unoCrepeItem(
    'crepe_uno',
    'كريب أونو',
    'كريب حادق',
    180,
    '/assets/menus/uno-crepe/savory-box.webp',
    'كريب أونو السبيشيال الفاخر بتوليفة وزير الكريب الخاصة من الدجاج واللحوم والأجبان.',
    { isBestSeller: true }
  ),

  // ── جديد أونو (4) ──
  unoCrepeItem(
    'new_half_crepe',
    'نص كريب',
    'جديد أونو',
    89,
    '/assets/menus/pizza-el-tekia/crepe-chicken.webp',
    'نصف كريب أونو محشو ساخن ومقرمش بسعر اقتصادي.',
    { unitLabel: 'نص كريب' }
  ),
  unoCrepeItem(
    'new_crepe_roll',
    'ملفوف كريب',
    'جديد أونو',
    160,
    '/assets/menus/uno-crepe/savory-box.webp',
    'رول كريب ملفوف ومقطع محشو دجاج ولحوم وجبنة ذائبة مع صوصات.',
    { isBestSeller: true, unitLabel: 'وجبة' }
  ),
  unoCrepeItem(
    'new_arabic_crepe_meal',
    'وجبة كريب عربي',
    'جديد أونو',
    210,
    '/assets/menus/uno-crepe/savory-box.webp',
    'وجبة كريب عربي مقطعة شرائح تُقدم مع بطاطس مقرمشة وصوصات رانش وشيدر.',
    { isBestSeller: true, unitLabel: 'وجبة' }
  ),
  unoCrepeItem(
    'new_big_uno',
    'بيج أونو',
    'جديد أونو',
    260,
    '/assets/menus/uno-crepe/savory-box.webp',
    'بوكس بيج أونو العملاق لعشاق الكريب المحشو بالأجبان والميكسات.',
    { isBestSeller: true, unitLabel: 'بوكس' }
  ),

  // ── تويستر (5) ──
  unoCrepeItem(
    'twister_fries',
    'تويستر بطاطس',
    'تويستر',
    65,
    '/assets/menus/uno-crepe/twister.webp',
    'رول تورتيلا محمص محشو بطاطس مقرمشة وخس وجبنة وصوص.',
    { unitLabel: 'سندوتش' }
  ),
  unoCrepeItem(
    'twister_crispy',
    'تويستر كرسبي',
    'تويستر',
    90,
    '/assets/menus/uno-crepe/twister.webp',
    'تويستر أصابع دجاج كرسبي مقرمشة مع خس وطماطم وجبنة وصوص رانش.',
    { isBestSeller: true, unitLabel: 'سندوتش' }
  ),
  unoCrepeItem(
    'twister_zinger',
    'تويستر زنجر',
    'تويستر',
    95,
    '/assets/menus/uno-crepe/twister.webp',
    'تويستر دجاج زنجر سبايسي مقرمش مع جبنة شيدر وخس وصوص حار.',
    { isBestSeller: true, unitLabel: 'سندوتش' }
  ),
  unoCrepeItem(
    'twister_chicken_jalapeno',
    'تويستر تشيكن هالبينو',
    'تويستر',
    105,
    '/assets/menus/uno-crepe/twister.webp',
    'تويستر دجاج مقرمش مع فلفل هالبينو وجبنة شيدر ذائبة وصوص.',
    { unitLabel: 'سندوتش' }
  ),
  unoCrepeItem(
    'twister_uno',
    'تويستر أونو',
    'تويستر',
    115,
    '/assets/menus/uno-crepe/twister.webp',
    'تويستر أونو السبيشيال بدجاج مقرمش وتركي مدخن وجبنة وصوصات أونو.',
    { isBestSeller: true, unitLabel: 'سندوتش' }
  ),

  // ── فرايز (4) ──
  unoCrepeItem(
    'fries_classic',
    'فرايز',
    'فرايز',
    40,
    '/assets/menus/shawarma-masri/fries.webp',
    'بطاطس أصابع محمرة ذهبية ومقرمشة.',
    { unitLabel: 'علبة' }
  ),
  unoCrepeItem(
    'fries_cheese',
    'فرايز جبنة',
    'فرايز',
    55,
    '/assets/menus/savor/fries-cheese.webp',
    'بطاطس مقرمشة مغطاة بصوص جبنة شيدر ساخن.',
    { unitLabel: 'علبة' }
  ),
  unoCrepeItem(
    'fries_chicken',
    'تشيكن فرايز',
    'فرايز',
    85,
    '/assets/menus/pasta-ps/fries-chicken-fajita-cheese.webp',
    'بطاطس مقرمشة تعلوها قطع دجاج كرسبي وصوص جبنة شيدر ورانش.',
    { isBestSeller: true, unitLabel: 'طبق' }
  ),
  unoCrepeItem(
    'fries_burger',
    'فرايز برجر',
    'فرايز',
    90,
    '/assets/menus/savor/fries-beef.webp',
    'بطاطس مقرمشة محملة بقطع برجر لحم مشوي وصوص جبنة شيدر وباربيكيو.',
    { unitLabel: 'طبق' }
  ),

  // ── كريب حلو (5) ──
  unoCrepeItem(
    'sweet_nutella',
    'كريب نوتيلا',
    'كريب حلو',
    100,
    '/assets/menus/pizza-el-tekia/crepe-choco.webp',
    'كريب حلو طري محشو ومغطى بشوكولاتة النوتيلا الغنية.',
    { isBestSeller: true }
  ),
  unoCrepeItem(
    'sweet_lotus',
    'كريب لوتس',
    'كريب حلو',
    110,
    '/assets/menus/uno-crepe/sweet-dubai.webp',
    'كريب حلو بزبدة اللوتس الذائبة وقطع بسكويت اللوتس المقرمشة.'
  ),
  unoCrepeItem(
    'sweet_oreo',
    'كريب أوريو',
    'كريب حلو',
    120,
    '/assets/menus/pizza-el-tekia/crepe-choco.webp',
    'كريب حلو بشوكولاتة النوتيلا وقطع بسكويت الأوريو والكريمة.'
  ),
  unoCrepeItem(
    'sweet_pistachio',
    'كريب بستاشيو',
    'كريب حلو',
    140,
    '/assets/menus/uno-crepe/sweet-dubai.webp',
    'كريب حلو غني بكريمة الفستق الفاخرة والفستق المجروش.'
  ),
  unoCrepeItem(
    'sweet_dubai',
    'كريب دبي',
    'كريب حلو',
    150,
    '/assets/menus/uno-crepe/sweet-dubai.webp',
    'كريب دبي الترندي بحشوة الكنافة المحمصة المقرمشة وكريمة البستاشيو وشوكولاتة النوتيلا.',
    { isBestSeller: true }
  ),
];
