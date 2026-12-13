import { SeedProductEntry } from '../baseSeedProducts';

const BG_MERCHANT_ID = 'matrouh-rest-baba-gemy';
const BG_MERCHANT_NAME = 'بابا جيمي';

function bgItem(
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
    id: `bg_${slug}`,
    name,
    description,
    category: 'restaurants_cafes',
    menuCategory,
    merchantId: BG_MERCHANT_ID,
    merchantShopName: BG_MERCHANT_NAME,
    basePrice,
    costPrice: Math.round(basePrice * 0.74),
    stock: 50,
    unitLabel: options?.unitLabel ?? 'طبق',
    imageUrl: `/assets/menus/baba-gemy/${imageFile}`,
    isBestSeller: Boolean(options?.isBestSeller),
    isOnOffer: false,
    active: true,
    soldCount: options?.isBestSeller ? 74 : 24,
  };
}

/**
 * Complete menu for بابا جيمي (شارع جراند كافيه، مرسى مطروح) — 37 items across 6 sections.
 */
export const BABA_GEMY_MENU_PRODUCTS: SeedProductEntry[] = [
  // ── بابا جيمي كاب (5) ──
  bgItem(
    'cup_red_sauce',
    'ريد صوص كاب',
    'بابا جيمي كاب',
    90,
    'cup-red-sauce.webp',
    'كوب مكرونة سريع ومشبع بصوص الطماطم الإيطالي الأحمر الغني والأعشاب.',
    { unitLabel: 'كاب' }
  ),
  bgItem(
    'cup_spaghetti',
    'إسباجيتي كاب',
    'بابا جيمي كاب',
    90,
    'cup-spaghetti.webp',
    'كوب اسباجتي كلاسيك بصوص الطماطم المتبل والريحان الطازج.',
    { unitLabel: 'كاب' }
  ),
  bgItem(
    'cup_white_sauce',
    'وايت صوص كاب',
    'بابا جيمي كاب',
    100,
    'cup-white-sauce.webp',
    'كوب باستا غني بصوص الوايت صوص الكريمي والجبنة السايحة.',
    { isBestSeller: true, unitLabel: 'كاب' }
  ),
  bgItem(
    'cup_mac_cheese',
    'ماك أند تشيز كاب',
    'بابا جيمي كاب',
    100,
    'cup-mac-cheese.webp',
    'كوب ماك أند تشيز غارق في صوص الجبنة الشيدر الذائبة الساخنة.',
    { isBestSeller: true, unitLabel: 'كاب' }
  ),
  bgItem(
    'cup_fettuccine',
    'فيوتوتشيني كاب',
    'بابا جيمي كاب',
    110,
    'cup-fettuccine.webp',
    'كوب فيتوتشيني إيطالية بالصوص الكريمي المتبل - ابتكار بابا جيمي المميز.',
    { isBestSeller: true, unitLabel: 'كاب' }
  ),

  // ── ماك أند تشيز وطواجن جبن (9) ──
  bgItem(
    'cheese_kiri',
    'كيري',
    'ماك أند تشيز وطواجن جبن',
    150,
    'cheese-kiri.webp',
    'مكرونة غنية بصوص الشيدر الذائب وقطع الجبنة الكيري الكريمية السايحة.'
  ),
  bgItem(
    'cheese_smoke',
    'سموك أند تشيز',
    'ماك أند تشيز وطواجن جبن',
    160,
    'cheese-smoke.webp',
    'طاجن مكرونة بالجبنة الذائبة مع شرائح اللحم المدخن والباربيكيو المدخن في الفرن.',
    { isBestSeller: true }
  ),
  bgItem(
    'cheese_jalapeno',
    'هالبينو أند تشيز',
    'ماك أند تشيز وطواجن جبن',
    160,
    'cheese-jalapeno.webp',
    'ماك أند تشيز بصوص الجبنة الشيدر الكريمي مع حلقات الهالبينو الحار.'
  ),
  bgItem(
    'cheese_sausage_mac',
    'سجق ماك أند تشيز',
    'ماك أند تشيز وطواجن جبن',
    175,
    'cheese-sausage-mac.webp',
    'مكرونة بصوص الشيدر الذهبي السايح مغطاة بشرائح السجق الشرقي المتبل.'
  ),
  bgItem(
    'cheese_minced',
    'مفروم بالجبنة الشيدر',
    'ماك أند تشيز وطواجن جبن',
    175,
    'cheese-minced.webp',
    'باستا بصوص الجبنة الشيدر الغني مع اللحم المفروم المتبل والجبنة الكيري.'
  ),
  bgItem(
    'cheese_chicken',
    'فراخ بالجبنة الشيدر',
    'ماك أند تشيز وطواجن جبن',
    175,
    'cheese-chicken.webp',
    'مكرونة بصوص الشيدر السايح مع قطع الدجاج المتبلة والجبنة الكريمي.'
  ),
  bgItem(
    'cheese_sausage_gratin',
    'سجق جراتان بالجبنة',
    'ماك أند تشيز وطواجن جبن',
    175,
    'cheese-sausage-gratin.webp',
    'طاجن مكرونة بالسجق البلدي وطبقة جبنة موتزاريلا وشيدر محمرة في الفرن.',
    { isBestSeller: true }
  ),
  bgItem(
    'cheese_pastrami',
    'بسطرمة بالجبنة الشيدر',
    'ماك أند تشيز وطواجن جبن',
    185,
    'cheese-pastrami.webp',
    'ماك أند تشيز غنية بصوص الشيدر مع شرائح البسطرمة البلدي المشوحة.'
  ),
  bgItem(
    'cheese_mix_meats',
    'مكس لحوم بالجبنة',
    'ماك أند تشيز وطواجن جبن',
    200,
    'cheese-mix-meats.webp',
    'توليفة مشبعة من المفروم والسجق والبسطرمة فوق مكرونة بصوص الشيدر والموتزاريلا.'
  ),

  // ── باستا وايت صوص (10) ──
  bgItem(
    'white_veggies',
    'باستا خضروات وايت صوص',
    'باستا وايت صوص',
    160,
    'white-veggies.webp',
    'مكرونة بالوايت صوص الكريمي مع تشكيلة خضار طازج وفلفل ألوان ومشروم.'
  ),
  bgItem(
    'white_pastrami',
    'باستا بسطرمة وايت صوص',
    'باستا وايت صوص',
    175,
    'white-pastrami.webp',
    'باستا بالوايت صوص الكريمي الغني مع شرائح البسطرمة المتبلة.'
  ),
  bgItem(
    'white_strips',
    'باستا استربس وايت صوص',
    'باستا وايت صوص',
    175,
    'white-strips.webp',
    'باستا وايت صوص كريمية تعلوها قطع دجاج استربس ذهبية مقرمشة.',
    { isBestSeller: true }
  ),
  bgItem(
    'white_chicken_mushroom',
    'تشيكن ماشروم',
    'باستا وايت صوص',
    180,
    'white-chicken-mushroom.webp',
    'باستا وايت صوص غنية بقطع الدجاج الطرية وشرائح المشروم السوتيه.'
  ),
  bgItem(
    'white_chicken_jalapeno',
    'تشيكن هالبينو',
    'باستا وايت صوص',
    180,
    'white-chicken-jalapeno.webp',
    'باستا وايت صوص بالدجاج المتبل مع حلقات الهالبينو الحار لمذاق سبايسي مميز.'
  ),
  bgItem(
    'white_tuna',
    'باستا تونة وايت صوص',
    'باستا وايت صوص',
    190,
    'white-tuna.webp',
    'مكرونة بالوايت صوص الكريمي مع قطع التونة الفاخرة والفلفل والأعشاب.'
  ),
  bgItem(
    'white_mix_meats',
    'باستا مكس لحوم وايت صوص',
    'باستا وايت صوص',
    190,
    'white-mix-meats.webp',
    'مكرونة بيني بالوايت صوص الغني مع مكس لحم مفروم وسجق وبسطرمة ورشة بارميزان.'
  ),
  bgItem(
    'white_chicken_grill',
    'تشيكن جريل وايت صوص',
    'باستا وايت صوص',
    200,
    'white-chicken-grill.webp',
    'باستا بالوايت صوص الإيطالي تعلوها شرائح صدور دجاج مشوية على الجريل.',
    { isBestSeller: true }
  ),
  bgItem(
    'white_meatballs',
    'كرات اللحم وايت صوص',
    'باستا وايت صوص',
    200,
    'white-meatballs.webp',
    'باستا بالوايت صوص الكريمي مع كرات اللحم البلدي المشوحة والمتبلة.'
  ),
  bgItem(
    'white_alfredo',
    'ألفريدو',
    'باستا وايت صوص',
    210,
    'white-alfredo.webp',
    'باستا ألفريدو أصلية بصوص الكريمة والجبن البارميزان والدجاج والمشروم.',
    { isBestSeller: true }
  ),

  // ── الاسباجتي كلاسيك وريد صوص (4) ──
  bgItem(
    'red_pane',
    'اسباجتي بانيه ريد صوص',
    'الاسباجتي كلاسيك وريد صوص',
    150,
    'red-pane.webp',
    'اسباجتي كلاسيك بالصلصة الحمراء المتبلة مع شرائح الدجاج البانيه المقرمش.'
  ),
  bgItem(
    'red_meatballs',
    'اسباجتي كرات اللحم ريد صوص',
    'الاسباجتي كلاسيك وريد صوص',
    150,
    'red-meatballs.webp',
    'اسباجتي بصوص الطماطم الإيطالي الغني مع كرات اللحم البلدي المتبلة.',
    { isBestSeller: true }
  ),
  bgItem(
    'red_sausage',
    'اسباجتي سجق ريد صوص',
    'الاسباجتي كلاسيك وريد صوص',
    150,
    'red-sausage.webp',
    'اسباجتي بالصلصة الحمراء مع شرائح السجق الشرقي المشوح والفلفل.'
  ),
  bgItem(
    'red_chicken',
    'اسباجتي فراخ ريد صوص',
    'الاسباجتي كلاسيك وريد صوص',
    160,
    'red-chicken.webp',
    'اسباجتي كلاسيك بصوص الطماطم الأحمر الغني مع قطع الدجاج المتبلة.'
  ),

  // ── طواجن فرن وبشاميل (4) ──
  bgItem(
    'oven_bechamel_meat',
    'بشاميل لحمة',
    'طواجن فرن وبشاميل',
    160,
    'oven-bechamel-meat.webp',
    'طاجن مكرونة بشاميل باللحمة المفرومة المتبلة ووجه ذهبي محمر في الفرن.',
    { isBestSeller: true, unitLabel: 'طاجن' }
  ),
  bgItem(
    'oven_mix_cheese',
    'طاجن مكس جبن',
    'طواجن فرن وبشاميل',
    160,
    'oven-mix-cheese.webp',
    'طاجن مكرونة فرن غني بميكس الموتزاريلا والشيدر والجبنة الكريمي الذائبة.',
    { unitLabel: 'طاجن' }
  ),
  bgItem(
    'oven_sausage_cheese',
    'طاجن سجق بالجبن',
    'طواجن فرن وبشاميل',
    160,
    'oven-sausage-cheese.webp',
    'طاجن مكرونة فرن بالسجق الشرقي المتبل وميكس الأجبان الذائبة.',
    { unitLabel: 'طاجن' }
  ),
  bgItem(
    'oven_negresco_chicken',
    'نجرسكو فراخ',
    'طواجن فرن وبشاميل',
    170,
    'oven-negresco-chicken.webp',
    'طاجن نجرسكو دجاج بالوايت صوص الكريمي والجبنة الموتزاريلا المخبوزة في الفرن.',
    { isBestSeller: true, unitLabel: 'طاجن' }
  ),

  // ── المقبلات والمشروبات (5) ──
  bgItem(
    'drink_can',
    'كانز',
    'المقبلات والمشروبات',
    30,
    'drink-can.webp',
    'مشروب غازي كانز مثلج ومنعش.',
    { unitLabel: 'كانز' }
  ),
  bgItem(
    'side_extra_sauce',
    'اضافة صوص',
    'المقبلات والمشروبات',
    35,
    'side-extra-sauce.webp',
    'تشكيلة صوصات جانبية (رانش أو شيدر أو كاتشب أو باربيكيو) لتكملة وجبتك.',
    { unitLabel: 'صوص' }
  ),
  bgItem(
    'side_coleslaw',
    'كلوسلو',
    'المقبلات والمشروبات',
    50,
    'side-coleslaw.webp',
    'سلطة كول سلو طازجة بالكرنب والجزر والدريسينج الكريمي اللذيذ.',
    { unitLabel: 'علبة' }
  ),
  bgItem(
    'side_onion_rings',
    'حلقات بصل',
    'المقبلات والمشروبات',
    70,
    'side-onion-rings.webp',
    'حلقات بصل مقلية مقرمشة بلون ذهبي شهي.',
    { unitLabel: 'طبق' }
  ),
  bgItem(
    'side_mozzarella_sticks',
    'موتزريلا استيك',
    'المقبلات والمشروبات',
    70,
    'side-mozzarella-sticks.webp',
    'أصابع جبنة موتزاريلا مقلية مقرمشة من الخارج وسايحة من الداخل.',
    { isBestSeller: true, unitLabel: 'طبق' }
  ),
];
