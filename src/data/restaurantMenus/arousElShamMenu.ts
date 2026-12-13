import { SeedProductEntry } from '../baseSeedProducts';

const AROUS_MERCHANT_ID = 'matrouh-rest-arous-el-sham';
const AROUS_MERCHANT_NAME = 'عروس الشام';

function arousItem(
  slug: string,
  name: string,
  menuCategory: string,
  basePrice: number,
  imageUrl: string,
  description: string,
  options?: {
    unitLabel?: string;
    isBestSeller?: boolean;
    isOnOffer?: boolean;
  }
): SeedProductEntry {
  return {
    id: `arous_${slug}`,
    name,
    description,
    category: 'restaurants_cafes',
    menuCategory,
    merchantId: AROUS_MERCHANT_ID,
    merchantShopName: AROUS_MERCHANT_NAME,
    basePrice,
    costPrice: Math.round(basePrice * 0.72),
    stock: 100,
    unitLabel: options?.unitLabel || 'قطعة',
    imageUrl,
    isBestSeller: Boolean(options?.isBestSeller),
    isOnOffer: Boolean(options?.isOnOffer),
    active: true,
    soldCount: options?.isBestSeller ? 185 : 68,
  };
}

/**
 * Complete verified menu for مطعم عروس الشام (مرسى مطروح)
 * 139 verified items across 9 sections with enhanced high-clarity product photography.
 */
export const AROUS_EL_SHAM_MENU_PRODUCTS: SeedProductEntry[] = [
  // ── 1. عروض وبوكسات (14) ──
  arousItem(
    'student_offer',
    'عرض الطلبة',
    'عروض وبوكسات',
    25,
    '/assets/menus/arous-el-sham/student-offer.webp',
    'عرض الطلبة الاقتصادي — ساندوتش بطاطس سوري مقرمش وطازج بسعر خاص.',
    { unitLabel: 'عرض', isBestSeller: true, isOnOffer: true }
  ),
  arousItem(
    'maria_kaiser_arous',
    'ماريا كيزر العروس',
    'عروض وبوكسات',
    140,
    '/assets/menus/arous-el-sham/maria-kaiser-arous.webp',
    'ماريا كيزر عروس الشام المحشو شاورما وجبنة سايحة مع بطاطس وصوصات.',
    { unitLabel: 'بوكس', isBestSeller: true }
  ),
  arousItem(
    'box_tarwaqa',
    'بوكس التروقة',
    'عروض وبوكسات',
    155,
    '/assets/menus/arous-el-sham/box-rawaqan.webp',
    'بوكس التروقة المتكامل بسندوتش وبطاطس وصوصات مميزة.',
    { unitLabel: 'بوكس' }
  ),
  arousItem(
    'box_maria_arous',
    'بوكس ماريا العروس',
    'عروض وبوكسات',
    185,
    '/assets/menus/arous-el-sham/maria-kaiser-arous.webp',
    'بوكس ماريا العروس الغني مع البطاطس المحمرة والتومية والمخلل.',
    { unitLabel: 'بوكس' }
  ),
  arousItem(
    'box_teneen',
    'بوكس التنين',
    'عروض وبوكسات',
    220,
    '/assets/menus/arous-el-sham/box-akeel.webp',
    'بوكس التنين المشبع بتشكيلة متنوعة من الشاورما والكرسبي والبطاطس.',
    { unitLabel: 'بوكس' }
  ),
  arousItem(
    'box_anteem',
    'بوكس الأنتيم',
    'عروض وبوكسات',
    225,
    '/assets/menus/arous-el-sham/box-anteem.webp',
    'بوكس الأنتيم لفردين: 2 برجر شهي مع بطاطس وكول سلو ومخلل وصوصات.',
    { unitLabel: 'بوكس', isBestSeller: true, isOnOffer: true }
  ),
  arousItem(
    'box_rawaqan',
    'بوكس الروقان',
    'عروض وبوكسات',
    235,
    '/assets/menus/arous-el-sham/box-rawaqan.webp',
    'بوكس الروقان: فراخ مقرمشة وبرجر وبطاطس وصوصات وتومية.',
    { unitLabel: 'بوكس', isOnOffer: true }
  ),
  arousItem(
    'box_akeel',
    'بوكس الأكيل',
    'عروض وبوكسات',
    240,
    '/assets/menus/arous-el-sham/box-akeel.webp',
    'بوكس الأكيل: أرز بسمتي وقطع فراخ مقرمشة وساندوتشات سوري وبطاطس.',
    { unitLabel: 'بوكس', isBestSeller: true }
  ),
  arousItem(
    'box_arous',
    'بوكس العروس',
    'عروض وبوكسات',
    260,
    '/assets/menus/arous-el-sham/box-share-crispy.webp',
    'بوكس العروس الخاص بتشكيلة شاورما وكرسبي وبطاطس وصوصات.',
    { unitLabel: 'بوكس', isBestSeller: true }
  ),
  arousItem(
    'box_share_crispy',
    'بوكس الشير كرسبي',
    'عروض وبوكسات',
    260,
    '/assets/menus/arous-el-sham/box-share-crispy.webp',
    'بوكس شير كرسبي للمشاركة مع قطع كرسبي مقرمشة وبطاطس وتومية ومخلل.',
    { unitLabel: 'بوكس', isOnOffer: true }
  ),
  arousItem(
    'box_family',
    'بوكس العيلة',
    'عروض وبوكسات',
    385,
    '/assets/menus/arous-el-sham/box-family.webp',
    'بوكس العيلة الكبير: قطع شاورما سوري عربي مع بطاطس وتوست وتومية ومخلل.',
    { unitLabel: 'بوكس', isBestSeller: true, isOnOffer: true }
  ),
  arousItem(
    'box_refaqa',
    'بوكس الرفاقة',
    'عروض وبوكسات',
    410,
    '/assets/menus/arous-el-sham/box-refaqa.webp',
    'بوكس الرفاقة للصحبة: تشكيلة شاورما وكرسبي وبطاطس وتومية وكول سلو ومخلل.',
    { unitLabel: 'بوكس', isBestSeller: true, isOnOffer: true }
  ),
  arousItem(
    'mix_qarmasha',
    'ميكس القرمشة',
    'عروض وبوكسات',
    760,
    '/assets/menus/arous-el-sham/tray-mix-farfasha.webp',
    'صينية ميكس القرمشة العائلية بتشكيلة غنية من البروستد والكرسبي والشاورما والبطاطس.',
    { unitLabel: 'صينية', isOnOffer: true }
  ),
  arousItem(
    'tray_mix_farfasha',
    'صينية الميكس فرفشة',
    'عروض وبوكسات',
    810,
    '/assets/menus/arous-el-sham/tray-mix-farfasha.webp',
    'صينية الميكس فرفشة العملاقة: قطع شاورما عربي وقطع فراخ مقرمشة وبطاطس وصوصات.',
    { unitLabel: 'صينية', isBestSeller: true, isOnOffer: true }
  ),

  // ── 2. الشاورما والفتة (16) ──
  arousItem(
    'wrap_shawarma_souri_chicken',
    'ساندوتش شاورما سوري فراخ',
    'الشاورما والفتة',
    80,
    '/assets/menus/arous-el-sham/wrap-shawarma-souri-chicken.webp',
    'ساندوتش شاورما فراخ سوري على الفحم مع تومية وخيار مخلل في عيش صاج محمص.',
    { unitLabel: 'ساندوتش', isBestSeller: true }
  ),
  arousItem(
    'shamroukh_shawarma',
    'شمروخ شاورما',
    'الشاورما والفتة',
    135,
    '/assets/menus/arous-el-sham/shamroukh-shawarma.webp',
    'شمروخ شاورما عملاق محشو شاورما فراخ سوري وجبنة سايحة وتومية.',
    { unitLabel: 'ساندوتش', isBestSeller: true }
  ),
  arousItem(
    'shamroukh_zinger',
    'شمروخ زنجر',
    'الشاورما والفتة',
    135,
    '/assets/menus/arous-el-sham/shamroukh-shawarma.webp',
    'شمروخ زنجر مقرمش حار بحجم جامبو مع الجبنة السايحة والصوص.',
    { unitLabel: 'ساندوتش' }
  ),
  arousItem(
    'meal_arabic_shawarma',
    'وجبة شاورما فراخ عربي',
    'الشاورما والفتة',
    120,
    '/assets/menus/arous-el-sham/meal-arabic-shawarma.webp',
    'وجبة شاورما فراخ عربي مقطعة مع بطاطس محمرة وتومية ومخلل.',
    { unitLabel: 'وجبة', isBestSeller: true }
  ),
  arousItem(
    'meal_shawarma_roll',
    'وجبة شاورما فراخ رول',
    'الشاورما والفتة',
    180,
    '/assets/menus/arous-el-sham/meal-shawarma-roll.webp',
    'وجبة شاورما فراخ رول سوري فاخرة تقدم مع التومية الكريمي.',
    { unitLabel: 'وجبة' }
  ),
  arousItem(
    'meal_shawarma_double',
    'وجبة شاورما فراخ دبل',
    'الشاورما والفتة',
    180,
    '/assets/menus/arous-el-sham/meal-arabic-shawarma.webp',
    'وجبة شاورما فراخ دبل بكمية مضاعفة مع البطاطس والتومية والمخلل.',
    { unitLabel: 'وجبة', isBestSeller: true }
  ),
  arousItem(
    'shawarma_quarter_kg',
    'ربع كيلو شاورما',
    'الشاورما والفتة',
    215,
    '/assets/menus/arous-el-sham/shawarma-weight.webp',
    'ربع كيلو شاورما فراخ سوري ساخنة مع عيش سوري وتومية ومخلل.',
    { unitLabel: 'ربع كيلو' }
  ),
  arousItem(
    'shawarma_half_kg',
    'نصف كيلو شاورما فراخ',
    'الشاورما والفتة',
    365,
    '/assets/menus/arous-el-sham/shawarma-weight.webp',
    'نصف كيلو شاورما فراخ سوري متبلة مع عيش سوري وتومية ومخلل.',
    { unitLabel: 'نصف كيلو', isBestSeller: true }
  ),
  arousItem(
    'shawarma_one_kg',
    'كيلو شاورما فراخ',
    'الشاورما والفتة',
    665,
    '/assets/menus/arous-el-sham/shawarma-weight.webp',
    'كيلو شاورما فراخ سوري عائلي مع عيش سوري وتومية ومخلل.',
    { unitLabel: 'كيلو' }
  ),
  arousItem(
    'fattah_liver_alexandrian',
    'فتة كبدة اسكندراني',
    'الشاورما والفتة',
    90,
    '/assets/menus/arous-el-sham/fattah-liver-alexandrian.webp',
    'فتة أرز بسمتي وعيش محمص مع كبدة إسكندراني متبلة وصوص.',
    { unitLabel: 'طبق' }
  ),
  arousItem(
    'fattah_shawarma_chicken',
    'فتة شاورما فراخ',
    'الشاورما والفتة',
    115,
    '/assets/menus/arous-el-sham/fattah-shawarma-chicken.webp',
    'فتة شاورما فراخ سوري على أرز بسمتي وعيش محمص وتومية كريمي.',
    { unitLabel: 'طبق', isBestSeller: true }
  ),
  arousItem(
    'fattah_fajita_chicken',
    'فتة فاهيتا فراخ',
    'الشاورما والفتة',
    115,
    '/assets/menus/arous-el-sham/fattah-fajita-chicken.webp',
    'فتة فاهيتا فراخ متبلة بالفلفل الألوان على أرز بسمتي وعيش مقرمش.',
    { unitLabel: 'طبق' }
  ),
  arousItem(
    'fattah_mexicano_chicken',
    'فتة ميكسيكانو فراخ',
    'الشاورما والفتة',
    115,
    '/assets/menus/arous-el-sham/fattah-mexicano-chicken.webp',
    'فتة فراخ ميكسيكانو بصوص غني وأرز بسمتي وعيش محمص.',
    { unitLabel: 'طبق' }
  ),
  arousItem(
    'fattah_crispy',
    'فتة كرسبي',
    'الشاورما والفتة',
    115,
    '/assets/menus/arous-el-sham/fattah-crispy.webp',
    'فتة قطع فراخ كرسبي مقرمشة على أرز بسمتي وصوص وتومية.',
    { unitLabel: 'طبق', isBestSeller: true }
  ),
  arousItem(
    'fattah_zinger',
    'فتة زنجر',
    'الشاورما والفتة',
    115,
    '/assets/menus/arous-el-sham/fattah-zinger.webp',
    'فتة فراخ زنجر سبايسي مقرمشة مع أرز بسمتي وصوص خاص.',
    { unitLabel: 'طبق' }
  ),
  arousItem(
    'fattah_shawarma_bechamel',
    'فتة شاورما باشاميل',
    'الشاورما والفتة',
    125,
    '/assets/menus/arous-el-sham/fattah-shawarma-bechamel.webp',
    'فتة شاورما فراخ مخبوزة في الفرن بصوص الباشاميل والجبنة السايحة.',
    { unitLabel: 'طاجن', isBestSeller: true }
  ),

  // ── 3. السندوتشات والبرجر (16) ──
  arousItem(
    'wrap_fries',
    'بطاطس',
    'السندوتشات والبرجر',
    35,
    '/assets/menus/arous-el-sham/wrap-fries.webp',
    'ساندوتش بطاطس سوري مقرمش بالتومية والمخلل في عيش صاج.',
    { unitLabel: 'ساندوتش', isBestSeller: true }
  ),
  arousItem(
    'wrap_falafel_arous',
    'فلافل العروس',
    'السندوتشات والبرجر',
    35,
    '/assets/menus/arous-el-sham/wrap-falafel-arous.webp',
    'ساندوتش فلافل العروس الشامي المقرمش بالخضار الطازج والطحينة.',
    { unitLabel: 'ساندوتش' }
  ),
  arousItem(
    'wrap_fries_mozzarella',
    'بطاطس موتزاريلا',
    'السندوتشات والبرجر',
    45,
    '/assets/menus/arous-el-sham/wrap-fries-mozzarella.webp',
    'ساندوتش بطاطس سوري محشو جبنة موتزاريلا سايحة وتومية.',
    { unitLabel: 'ساندوتش', isBestSeller: true }
  ),
  arousItem(
    'wrap_liver_baladi',
    'كبدة بلدي',
    'السندوتشات والبرجر',
    70,
    '/assets/menus/arous-el-sham/wrap-liver-baladi.webp',
    'ساندوتش كبدة بلدي متبلة بالفلفل والثوم في عيش سوري طازج.',
    { unitLabel: 'ساندوتش' }
  ),
  arousItem(
    'wrap_mexicano_chicken',
    'ميكسيكانو فراخ',
    'السندوتشات والبرجر',
    85,
    '/assets/menus/arous-el-sham/wrap-mexicano-chicken.webp',
    'ساندوتش ميكسيكانو فراخ متبل بالفلفل الألوان والصوص الحار.',
    { unitLabel: 'ساندوتش' }
  ),
  arousItem(
    'wrap_shish_tawook',
    'شيش طاووق',
    'السندوتشات والبرجر',
    85,
    '/assets/menus/arous-el-sham/wrap-shish-tawook.webp',
    'ساندوتش شيش طاووق مشوي على الفحم بالتومية والمخلل.',
    { unitLabel: 'ساندوتش' }
  ),
  arousItem(
    'wrap_pane',
    'بانيه',
    'السندوتشات والبرجر',
    85,
    '/assets/menus/arous-el-sham/wrap-pane.webp',
    'ساندوتش فراخ بانيه ذهبية مقرمشة مع خس ومايونيز وتومية.',
    { unitLabel: 'ساندوتش' }
  ),
  arousItem(
    'wrap_crispy',
    'كرسبي',
    'السندوتشات والبرجر',
    85,
    '/assets/menus/arous-el-sham/wrap-crispy.webp',
    'ساندوتش فراخ كرسبي مقرمشة بالخس والصوص في عيش سوري.',
    { unitLabel: 'ساندوتش', isBestSeller: true }
  ),
  arousItem(
    'wrap_zinger',
    'زنجر',
    'السندوتشات والبرجر',
    85,
    '/assets/menus/arous-el-sham/wrap-zinger.webp',
    'ساندوتش فراخ زنجر سبايسي مقرمشة بالخس والصوص.',
    { unitLabel: 'ساندوتش' }
  ),
  arousItem(
    'wrap_fajita_chicken',
    'فاهيتا فراخ',
    'السندوتشات والبرجر',
    85,
    '/assets/menus/arous-el-sham/wrap-fajita-chicken.webp',
    'ساندوتش فاهيتا فراخ مشوية مع فلفل ألوان وبصل وجبنة.',
    { unitLabel: 'ساندوتش' }
  ),
  arousItem(
    'wrap_kofta_baladi',
    'كفتة بلدي',
    'السندوتشات والبرجر',
    90,
    '/assets/menus/arous-el-sham/wrap-kofta-baladi.webp',
    'ساندوتش كفتة لحمة بلدي مشوية على الفحم بالطحينة والبقدونس.',
    { unitLabel: 'ساندوتش' }
  ),
  arousItem(
    'burger_chicken',
    'برجر فراخ',
    'السندوتشات والبرجر',
    105,
    '/assets/menus/arous-el-sham/burger-chicken.webp',
    'برجر فراخ مقرمش مع خس وطماطم وصوص مايونيز في عيش كيزر طازج.',
    { unitLabel: 'ساندوتش' }
  ),
  arousItem(
    'burger_beef',
    'برجر لحمة',
    'السندوتشات والبرجر',
    110,
    '/assets/menus/arous-el-sham/burger-beef.webp',
    'برجر لحم مشوي طازج مع خس وطماطم ومخلل وصوص برجر.',
    { unitLabel: 'ساندوتش' }
  ),
  arousItem(
    'burger_cheese_chicken',
    'تشيز برجر فراخ',
    'السندوتشات والبرجر',
    125,
    '/assets/menus/arous-el-sham/burger-cheese-chicken.webp',
    'برجر فراخ مقرمش مع شريحة جبنة شيدر سايحة وخس وصوص.',
    { unitLabel: 'ساندوتش' }
  ),
  arousItem(
    'burger_cheese_beef',
    'تشيز برجر لحمة',
    'السندوتشات والبرجر',
    135,
    '/assets/menus/arous-el-sham/burger-cheese-beef.webp',
    'برجر لحم مشوي مع جبنة شيدر سايحة وخس وطماطم وصوص.',
    { unitLabel: 'ساندوتش', isBestSeller: true }
  ),
  arousItem(
    'burger_double_cheese_beef',
    'تشيز برجر لحمة دبل',
    'السندوتشات والبرجر',
    170,
    '/assets/menus/arous-el-sham/burger-double-cheese-beef.webp',
    'دبل برجر لحم مشوي بطبقتين من اللحم والجبنة الشيدر السايحة.',
    { unitLabel: 'ساندوتش', isBestSeller: true }
  ),

  // ── 4. الوجبات والبروستد (14) ──
  arousItem(
    'meal_zinger_arabi',
    'وجبة زنجر عربي',
    'الوجبات والبروستد',
    135,
    '/assets/menus/arous-el-sham/meal-zinger.webp',
    'وجبة زنجر عربي مقطع مع بطاطس محمرة وتومية ومخلل.',
    { unitLabel: 'وجبة' }
  ),
  arousItem(
    'meal_crispy_arabi',
    'وجبة كرسبي عربي',
    'الوجبات والبروستد',
    135,
    '/assets/menus/arous-el-sham/meal-pane-souri.webp',
    'وجبة كرسبي عربي مقطع مع بطاطس محمرة وتومية ومخلل.',
    { unitLabel: 'وجبة' }
  ),
  arousItem(
    'meal_pane_souri',
    'وجبة بانيه سوري',
    'الوجبات والبروستد',
    140,
    '/assets/menus/arous-el-sham/meal-pane-souri.webp',
    'وجبة بانيه سوري مع أرز بسمتي وبطاطس وتومية وعيش.',
    { unitLabel: 'وجبة', isBestSeller: true }
  ),
  arousItem(
    'meal_mexicano',
    'وجبة ميكسيكانو',
    'الوجبات والبروستد',
    140,
    '/assets/menus/arous-el-sham/meal-mexicano.webp',
    'وجبة فراخ ميكسيكانو ساخنة مع أرز بسمتي وبطاطس وتومية.',
    { unitLabel: 'وجبة' }
  ),
  arousItem(
    'meal_zinger',
    'وجبة زنجر',
    'الوجبات والبروستد',
    140,
    '/assets/menus/arous-el-sham/meal-zinger.webp',
    'وجبة فراخ زنجر مقرمشة مع أرز بسمتي وبطاطس وتومية وعيش.',
    { unitLabel: 'وجبة' }
  ),
  arousItem(
    'meal_pane_mix_grill',
    'وجبة بانيه ميكس جريل',
    'الوجبات والبروستد',
    140,
    '/assets/menus/arous-el-sham/meal-pane-mix-grill.webp',
    'وجبة فراخ مشوية جريل مع أرز وبطاطس وتومية وعيش.',
    { unitLabel: 'وجبة' }
  ),
  arousItem(
    'meal_crispy',
    'وجبة كرسبي',
    'الوجبات والبروستد',
    140,
    '/assets/menus/arous-el-sham/meal-zinger.webp',
    'وجبة قطع فراخ كرسبي مقرمشة مع أرز بسمتي وبطاطس وتومية.',
    { unitLabel: 'وجبة' }
  ),
  arousItem(
    'meal_chicken_burger',
    'وجبة برجر فراخ',
    'الوجبات والبروستد',
    150,
    '/assets/menus/arous-el-sham/meal-chicken-burger.webp',
    'وجبة برجر فراخ مع أرز وبطاطس محمرة وكول سلو وعيش.',
    { unitLabel: 'وجبة' }
  ),
  arousItem(
    'meal_shish_tawook',
    'وجبة شيش طاووق',
    'الوجبات والبروستد',
    150,
    '/assets/menus/arous-el-sham/meal-shish-tawook.webp',
    'وجبة أسياخ شيش طاووق مشوية مع أرز بسمتي وبطاطس وتومية وعيش.',
    { unitLabel: 'وجبة', isBestSeller: true }
  ),
  arousItem(
    'meal_beef_burger',
    'وجبة برجر لحمة',
    'الوجبات والبروستد',
    150,
    '/assets/menus/arous-el-sham/meal-beef-burger.webp',
    'وجبة برجر لحم مشوي مع أرز وبطاطس محمرة وصوصات وعيش.',
    { unitLabel: 'وجبة' }
  ),
  arousItem(
    'meal_pane',
    'وجبة بانيه',
    'الوجبات والبروستد',
    150,
    '/assets/menus/arous-el-sham/meal-pane-souri.webp',
    'وجبة فراخ بانيه مقرمشة مع أرز بسمتي وبطاطس محمرة وتومية.',
    { unitLabel: 'وجبة' }
  ),
  arousItem(
    'meal_cheese_burger_beef',
    'وجبة تشيز برجر لحمة',
    'الوجبات والبروستد',
    155,
    '/assets/menus/arous-el-sham/meal-cheese-burger-beef.webp',
    'وجبة تشيز برجر لحمة بالجبنة الشيدر مع أرز وبطاطس وصوصات.',
    { unitLabel: 'وجبة' }
  ),
  arousItem(
    'meal_broasted_2pcs',
    'وجبة بروستد 2 قطعه',
    'الوجبات والبروستد',
    175,
    '/assets/menus/arous-el-sham/meal-broasted-2pcs.webp',
    'وجبة بروستد قطعتين فراخ مقرمشة مع أرز وبطاطس وكول سلو وتومية وعيش.',
    { unitLabel: 'وجبة', isBestSeller: true }
  ),
  arousItem(
    'meal_crispy_extra_cheese_corn',
    'وجبة كرسبي اكسترا جبنه مع ذره',
    'الوجبات والبروستد',
    180,
    '/assets/menus/arous-el-sham/crispy-extra-cheese-corn.webp',
    'وجبة فراخ كرسبي مغطاة بطبقة غنية من الجبنة السايحة مع الذرة الحلوة والأرز والتومية.',
    { unitLabel: 'وجبة', isBestSeller: true }
  ),

  // ── 5. المشويات والصواني (16) ──
  arousItem(
    'quarter_thigh_grilled_syrian',
    'ربع ورك مشوي على الطريقة السورية',
    'المشويات والصواني',
    110,
    '/assets/menus/arous-el-sham/syrian-grilled-chicken.webp',
    'ربع فرخة ورك مشوية بالتتبيلة السورية الأصلية على الفحم.',
    { unitLabel: 'وجبة' }
  ),
  arousItem(
    'meal_mix_grill',
    'وجبة مكس مشوي',
    'المشويات والصواني',
    160,
    '/assets/menus/arous-el-sham/mix-grill-platter.webp',
    'وجبة مكس مشويات فحم من الكفتة والشيش طاووق مع الأرز والسلطات.',
    { unitLabel: 'وجبة' }
  ),
  arousItem(
    'quarter_chicken_arous',
    'ربع فرخة العروس',
    'المشويات والصواني',
    170,
    '/assets/menus/arous-el-sham/syrian-grilled-chicken.webp',
    'ربع فرخة العروس المشوية بتتبيلة خاصة مع الأرز والتومية والمخلل.',
    { unitLabel: 'وجبة' }
  ),
  arousItem(
    'shish_tawook_grill',
    'شيش طاووق مشوي',
    'المشويات والصواني',
    190,
    '/assets/menus/arous-el-sham/mix-grill-platter.webp',
    'طبق شيش طاووق مشوي على الفحم مع عيش سوري وتومية وخضار مشوي.',
    { unitLabel: 'طبق' }
  ),
  arousItem(
    'half_chicken_two_thighs',
    'نصف فرخة مشوية وركين',
    'المشويات والصواني',
    190,
    '/assets/menus/arous-el-sham/syrian-grilled-chicken.webp',
    'نصف فرخة مشوية (وركين) متبلة ومشوية على الفحم.',
    { unitLabel: 'نصف فرخة' }
  ),
  arousItem(
    'half_chicken_syrian',
    'نصف فرخة مشوية على الطريقة السورية',
    'المشويات والصواني',
    190,
    '/assets/menus/arous-el-sham/syrian-grilled-chicken.webp',
    'نصف فرخة مشوية على الطريقة السورية الأصلية مع التومية والعيش.',
    { unitLabel: 'نصف فرخة' }
  ),
  arousItem(
    'half_chicken_syrian_rice',
    'نصف فرخة مشوية على الطريقة السورية مع أرز',
    'المشويات والصواني',
    210,
    '/assets/menus/arous-el-sham/syrian-grilled-chicken.webp',
    'نصف فرخة مشوية على الطريقة السورية تقدم مع أرز بسمتي وتومية ومخلل.',
    { unitLabel: 'وجبة', isBestSeller: true }
  ),
  arousItem(
    'mixed_grills',
    'مشكل مشويات',
    'المشويات والصواني',
    230,
    '/assets/menus/arous-el-sham/mix-grill-platter.webp',
    'طبق مشكل مشويات فحم فاخر من الكفتة البلدي والشيش طاووق.',
    { unitLabel: 'طبق', isBestSeller: true }
  ),
  arousItem(
    'kofta_baladi_grill',
    'كفتة لحمة بلدي',
    'المشويات والصواني',
    280,
    '/assets/menus/julio-grills/kofta-baladi.webp',
    'كفتة لحمة بلدي صافي مشوية على الفحم مع طحينة وسلطة وعيش.',
    { unitLabel: 'طبق', isBestSeller: true }
  ),
  arousItem(
    'whole_chicken_plain',
    'فرخة بدون إضافات',
    'المشويات والصواني',
    290,
    '/assets/menus/arous-el-sham/syrian-grilled-chicken.webp',
    'فرخة كاملة مشوية على الفحم بدون إضافات.',
    { unitLabel: 'فرخة' }
  ),
  arousItem(
    'whole_chicken_syrian',
    'فرخة مشوية على الطريقة السورية',
    'المشويات والصواني',
    325,
    '/assets/menus/arous-el-sham/syrian-grilled-chicken.webp',
    'فرخة كاملة مشوية على الطريقة السورية مع عيش سوري وتومية ومخلل.',
    { unitLabel: 'فرخة', isBestSeller: true }
  ),
  arousItem(
    'whole_chicken_syrian_rice',
    'فرخة مشوية على الطريقة السورية مع أرز',
    'المشويات والصواني',
    360,
    '/assets/menus/arous-el-sham/syrian-grilled-chicken.webp',
    'فرخة كاملة مشوية على الطريقة السورية تقدم مع أرز بسمتي وتومية ومخلل.',
    { unitLabel: 'وجبة عائلية', isBestSeller: true }
  ),
  arousItem(
    'tray_sohab',
    'صينية الصحاب',
    'المشويات والصواني',
    1165,
    '/assets/menus/arous-el-sham/tray-sohab.webp',
    'صينية الصحاب للمشويات: فراخ مشوية وكفتة وشيش طاووق وكرسبي وأرز وصوصات.',
    { unitLabel: 'صينية', isBestSeller: true }
  ),
  arousItem(
    'tray_kheir',
    'صينية الخير',
    'المشويات والصواني',
    1515,
    '/assets/menus/arous-el-sham/tray-kheir.webp',
    'صينية الخير العامرة: أسياخ شيش طاووق وكفتة مشوية وبانيه وبطاطس وصوصات.',
    { unitLabel: 'صينية' }
  ),
  arousItem(
    'tray_family',
    'صينية العيلة',
    'المشويات والصواني',
    1665,
    '/assets/menus/arous-el-sham/tray-family.webp',
    'صينية العيلة الملكية: تشكيلة مشويات وفراخ كاملة وكفتة وشيش وأرز وسلطات.',
    { unitLabel: 'صينية', isBestSeller: true }
  ),
  arousItem(
    'tray_arous',
    'صينية العروس',
    'المشويات والصواني',
    2115,
    '/assets/menus/arous-el-sham/tray-arous.webp',
    'صينية العروس العملاقة للعزومات: تشكيلة مشويات كاملة وفراخ وكفتة وشيش وكرسبي ومقبلات.',
    { unitLabel: 'صينية', isBestSeller: true }
  ),

  // ── 6. البيتزا (18) ──
  arousItem(
    'pizza_margherita',
    'بيتزا مارجريتا',
    'البيتزا',
    130,
    '/assets/menus/arous-el-sham/pizza-margherita.webp',
    'بيتزا مارجريتا كلاسيكية بصوص الطماطم الإيطالي والموتزاريلا والزعتر.',
    { unitLabel: 'بيتزا' }
  ),
  arousItem(
    'pizza_veggies',
    'بيتزا خضار',
    'البيتزا',
    135,
    '/assets/menus/arous-el-sham/pizza-veggies.webp',
    'بيتزا خضار طازجة بالفلفل الألوان والزيتون والطماطم والموتزاريلا.',
    { unitLabel: 'بيتزا' }
  ),
  arousItem(
    'pizza_mushroom',
    'بيتزا مشروم',
    'البيتزا',
    135,
    '/assets/menus/arous-el-sham/pizza-mushroom.webp',
    'بيتزا مشروم فريش مع جبنة موتزاريلا سايحة وصوص طماطم.',
    { unitLabel: 'بيتزا' }
  ),
  arousItem(
    'pizza_mix_cheese',
    'بيتزا مشكل جبن',
    'البيتزا',
    145,
    '/assets/menus/arous-el-sham/pizza-mix-cheese.webp',
    'بيتزا مشكل جبن غنية بالموتزاريلا والشيدر والرومي والكيري.',
    { unitLabel: 'بيتزا', isBestSeller: true }
  ),
  arousItem(
    'pizza_smoked_turkey',
    'بيتزا شرائح رومي مدخن',
    'البيتزا',
    145,
    '/assets/menus/arous-el-sham/pizza-smoked-turkey.webp',
    'بيتزا شرائح رومي مدخن مع جبنة موتزاريلا وفلفل وزيتون.',
    { unitLabel: 'بيتزا' }
  ),
  arousItem(
    'pizza_shawarma_chicken',
    'بيتزا شاورما فراخ',
    'البيتزا',
    145,
    '/assets/menus/arous-el-sham/pizza-shawarma-chicken.webp',
    'بيتزا شاورما فراخ سوري متبلة مع جبنة موتزاريلا سايحة.',
    { unitLabel: 'بيتزا', isBestSeller: true }
  ),
  arousItem(
    'pizza_sausage',
    'بيتزا سوسيس',
    'البيتزا',
    145,
    '/assets/menus/arous-el-sham/pizza-sausage.webp',
    'بيتزا سوسيس مع فلفل ألوان وزيتون وموتزاريلا.',
    { unitLabel: 'بيتزا' }
  ),
  arousItem(
    'pizza_shawarma_bbq',
    'بيتزا شاورما فراخ باربكيو',
    'البيتزا',
    150,
    '/assets/menus/arous-el-sham/pizza-shawarma-bbq.webp',
    'بيتزا شاورما فراخ بصوص الباربكيو المدخن والجبنة الموتزاريلا.',
    { unitLabel: 'بيتزا', isBestSeller: true }
  ),
  arousItem(
    'pizza_chicken_ranch',
    'بيتزا تشيكن رانش',
    'البيتزا',
    150,
    '/assets/menus/arous-el-sham/pizza-shawarma-chicken.webp',
    'بيتزا قطع دجاج مشوية بصوص الرانش الكريمي والجبنة الموتزاريلا.',
    { unitLabel: 'بيتزا', isBestSeller: true }
  ),
  arousItem(
    'pizza_minced_meat',
    'بيتزا مفروم',
    'البيتزا',
    150,
    '/assets/menus/arous-el-sham/gourmet-pizza.webp',
    'بيتزا لحم مفروم متبل مع فلفل وزيتون وموتزاريلا.',
    { unitLabel: 'بيتزا' }
  ),
  arousItem(
    'pizza_tuna',
    'بيتزا تونة',
    'البيتزا',
    150,
    '/assets/menus/uno-pizza/seafood-pizza.webp',
    'بيتزا قطع تونة فاخرة مع بصل وفلفل وزيتون وموتزاريلا.',
    { unitLabel: 'بيتزا' }
  ),
  arousItem(
    'pizza_pastrami',
    'بيتزا بسطرمة',
    'البيتزا',
    155,
    '/assets/menus/arous-el-sham/gourmet-pizza.webp',
    'بيتزا بسطرمة بلدي مع فلفل وزيتون وجبنة موتزاريلا.',
    { unitLabel: 'بيتزا' }
  ),
  arousItem(
    'pizza_mix_meats',
    'بيتزا مشكل لحوم',
    'البيتزا',
    155,
    '/assets/menus/arous-el-sham/gourmet-pizza.webp',
    'بيتزا مشكل لحوم من السجق والمفروم والبسطرمة والهوت دوج والموتزاريلا.',
    { unitLabel: 'بيتزا', isBestSeller: true }
  ),
  arousItem(
    'pizza_sogoq',
    'بيتزا سجق',
    'البيتزا',
    160,
    '/assets/menus/el-matam-el-souri/pizza-sogoq.webp',
    'بيتزا سجق بلدي متبل بالفلفل والطماطم والموتزاريلا.',
    { unitLabel: 'بيتزا' }
  ),
  arousItem(
    'pizza_pepperoni',
    'بيتزا ببروني',
    'البيتزا',
    160,
    '/assets/menus/arous-el-sham/gourmet-pizza.webp',
    'بيتزا شرائح ببروني بقري مقرمش مع جبنة موتزاريلا سايحة.',
    { unitLabel: 'بيتزا' }
  ),
  arousItem(
    'pizza_salami',
    'بيتزا سلامي',
    'البيتزا',
    160,
    '/assets/menus/arous-el-sham/gourmet-pizza.webp',
    'بيتزا شرائح سلامي مدخن مع زيتون وجبنة موتزاريلا.',
    { unitLabel: 'بيتزا' }
  ),
  arousItem(
    'pizza_hotdog',
    'بيتزا هوت دوج',
    'البيتزا',
    160,
    '/assets/menus/arous-el-sham/pizza-sausage.webp',
    'بيتزا هوت دوج مع فلفل ألوان وزيتون وجبنة موتزاريلا.',
    { unitLabel: 'بيتزا' }
  ),
  arousItem(
    'pizza_arous',
    'بيتزا العروس',
    'البيتزا',
    175,
    '/assets/menus/arous-el-sham/gourmet-pizza.webp',
    'بيتزا العروس الخاصة سوبريم بكل الإضافات المميزة والجبنة السايحة.',
    { unitLabel: 'بيتزا', isBestSeller: true }
  ),

  // ── 7. الكريب الحادق والحلو (21) ──
  arousItem(
    'crepe_fries',
    'كريب بطاطس',
    'الكريب الحادق والحلو',
    75,
    '/assets/menus/arous-el-sham/crepe-fries.webp',
    'كريب بطاطس مقرمشة مع كاتشب ومايونيز وخيار مخلل.',
    { unitLabel: 'كريب' }
  ),
  arousItem(
    'crepe_fries_mozzarella',
    'كريب بطاطس موتزاريلا',
    'الكريب الحادق والحلو',
    95,
    '/assets/menus/arous-el-sham/crepe-fries-mozzarella.webp',
    'كريب بطاطس مقرمشة مع جبنة موتزاريلا سايحة وصوصات.',
    { unitLabel: 'كريب', isBestSeller: true }
  ),
  arousItem(
    'crepe_mozzarella',
    'كريب موتزاريلا',
    'الكريب الحادق والحلو',
    110,
    '/assets/menus/arous-el-sham/crepe-mozzarella.webp',
    'كريب جبنة موتزاريلا سايحة مع زيتون وفلفل.',
    { unitLabel: 'كريب' }
  ),
  arousItem(
    'crepe_mix_cheese',
    'كريب ميكس جبن',
    'الكريب الحادق والحلو',
    115,
    '/assets/menus/arous-el-sham/crepe-mix-cheese.webp',
    'كريب ميكس جبن غني بالموتزاريلا والشيدر والرومي.',
    { unitLabel: 'كريب' }
  ),
  arousItem(
    'crepe_sogoq',
    'كريب سجق',
    'الكريب الحادق والحلو',
    115,
    '/assets/menus/arous-el-sham/crepe-sausage.webp',
    'كريب سجق بلدي متبل مع فلفل وجبنة سايحة.',
    { unitLabel: 'كريب' }
  ),
  arousItem(
    'crepe_minced_meat',
    'كريب مفروم',
    'الكريب الحادق والحلو',
    120,
    '/assets/menus/arous-el-sham/crepe-minced-meat.webp',
    'كريب لحم مفروم متبل مع جبنة موتزاريلا وصوص.',
    { unitLabel: 'كريب' }
  ),
  arousItem(
    'crepe_shawarma_chicken',
    'كريب شاورما فراخ',
    'الكريب الحادق والحلو',
    120,
    '/assets/menus/arous-el-sham/crepe-shawarma-chicken.webp',
    'كريب شاورما فراخ سوري مع تومية ومخلل وجبنة سايحة.',
    { unitLabel: 'كريب', isBestSeller: true }
  ),
  arousItem(
    'crepe_fajita_chicken',
    'كريب فاهيتا فراخ',
    'الكريب الحادق والحلو',
    120,
    '/assets/menus/arous-el-sham/crepe-fajita-chicken.webp',
    'كريب فاهيتا فراخ مشوية بالفلفل الألوان والجبنة.',
    { unitLabel: 'كريب' }
  ),
  arousItem(
    'crepe_crispy',
    'كريب كرسبي',
    'الكريب الحادق والحلو',
    120,
    '/assets/menus/arous-el-sham/crepe-crispy.webp',
    'كريب قطع فراخ كرسبي مقرمشة بالجبنة والصوص.',
    { unitLabel: 'كريب', isBestSeller: true }
  ),
  arousItem(
    'crepe_zinger',
    'كريب زنجر',
    'الكريب الحادق والحلو',
    120,
    '/assets/menus/arous-el-sham/crepe-zinger.webp',
    'كريب فراخ زنجر سبايسي مقرمشة مع الجبنة السايحة.',
    { unitLabel: 'كريب', isBestSeller: true }
  ),
  arousItem(
    'crepe_pane',
    'كريب بانيه',
    'الكريب الحادق والحلو',
    120,
    '/assets/menus/arous-el-sham/crepe-pane.webp',
    'كريب فراخ بانيه مقرمشة بالجبنة والصوص.',
    { unitLabel: 'كريب' }
  ),
  arousItem(
    'crepe_mix_chicken',
    'كريب ميكس فراخ',
    'الكريب الحادق والحلو',
    125,
    '/assets/menus/arous-el-sham/crepe-mix-chicken.webp',
    'كريب ميكس فراخ يجمع الشاورما والكرسبي والبانيه مع الجبنة السايحة.',
    { unitLabel: 'كريب', isBestSeller: true }
  ),
  arousItem(
    'crepe_pastrami',
    'كريب بسطرمة',
    'الكريب الحادق والحلو',
    125,
    '/assets/menus/arous-el-sham/crepe-pastrami.webp',
    'كريب بسطرمة بلدي مع جبنة موتزاريلا وفلفل وزيتون.',
    { unitLabel: 'كريب' }
  ),
  arousItem(
    'crepe_shish_tawook',
    'كريب شيش طاووق',
    'الكريب الحادق والحلو',
    130,
    '/assets/menus/arous-el-sham/crepe-shish-tawook.webp',
    'كريب قطع شيش طاووق مشوية مع تومية وجبنة سايحة.',
    { unitLabel: 'كريب' }
  ),
  arousItem(
    'crepe_arous_el_sham_savory',
    'كريب عروس الشام حادق',
    'الكريب الحادق والحلو',
    150,
    '/assets/menus/arous-el-sham/crepe-mix-chicken.webp',
    'كريب عروس الشام الحادق الخاص بتشكيلة غنية ومميزة من الحشوات والجبن.',
    { unitLabel: 'كريب', isBestSeller: true }
  ),
  arousItem(
    'crepe_kofta_baladi',
    'كريب كفتة بلدي',
    'الكريب الحادق والحلو',
    190,
    '/assets/menus/arous-el-sham/crepe-kofta-baladi.webp',
    'كريب كفتة لحمة بلدي مشوية على الفحم مع الجبنة والطحينة.',
    { unitLabel: 'كريب' }
  ),
  arousItem(
    'crepe_chocolate',
    'كريب شوكولاتة',
    'الكريب الحادق والحلو',
    90,
    '/assets/menus/arous-el-sham/crepe-chocolate.webp',
    'كريب حلو محشو شوكولاتة نوتيلا سايحة.',
    { unitLabel: 'كريب' }
  ),
  arousItem(
    'crepe_chocolate_banana',
    'كريب شوكولاتة موز',
    'الكريب الحادق والحلو',
    100,
    '/assets/menus/arous-el-sham/crepe-chocolate-banana.webp',
    'كريب شوكولاتة غنية مع شرائح موز طازجة.',
    { unitLabel: 'كريب', isBestSeller: true }
  ),
  arousItem(
    'crepe_oreo',
    'كريب أوريو',
    'الكريب الحادق والحلو',
    100,
    '/assets/menus/arous-el-sham/crepe-oreo.webp',
    'كريب شوكولاتة مع بسكويت أوريو مقرمش وصوص شوكولاتة.',
    { unitLabel: 'كريب' }
  ),
  arousItem(
    'crepe_chocolate_fruits',
    'كريب شوكولاتة بالفواكة',
    'الكريب الحادق والحلو',
    110,
    '/assets/menus/arous-el-sham/crepe-chocolate-fruits.webp',
    'كريب شوكولاتة غنية مع فواكه طازجة مقطعة.',
    { unitLabel: 'كريب' }
  ),
  arousItem(
    'crepe_chocolate_nuts',
    'كريب شوكولاتة مكسرات',
    'الكريب الحادق والحلو',
    110,
    '/assets/menus/arous-el-sham/crepe-chocolate-nuts.webp',
    'كريب شوكولاتة فاخرة مغطى بالمكسرات المحمصة.',
    { unitLabel: 'كريب' }
  ),

  // ── 8. المكرونات والحواوشي (13) ──
  arousItem(
    'casserole_potato_cheese',
    'طاجن بطاطس بالجبنة',
    'المكرونات والحواوشي',
    70,
    '/assets/menus/pasta-ps/fries-cheese.webp',
    'طاجن بطاطس فرن ساخن مغطى بالجبنة الموتزاريلا والشيدر السايحة.',
    { unitLabel: 'طاجن' }
  ),
  arousItem(
    'pasta_negresco_chicken',
    'نجرسكو فراخ',
    'المكرونات والحواوشي',
    100,
    '/assets/menus/baba-gemy/oven-negresco-chicken.webp',
    'طاجن مكرونة نجرسكو فراخ بالوايت صوص والجبنة الموتزاريلا.',
    { unitLabel: 'طاجن', isBestSeller: true }
  ),
  arousItem(
    'pasta_bechamel_shawarma',
    'باشاميل شاورما فراخ',
    'المكرونات والحواوشي',
    100,
    '/assets/menus/baba-gemy/oven-negresco-chicken.webp',
    'طاجن مكرونة بالباشاميل محشو شاورما فراخ سوري وموتزاريلا.',
    { unitLabel: 'طاجن' }
  ),
  arousItem(
    'pasta_bechamel_sogoq',
    'باشاميل سجق',
    'المكرونات والحواوشي',
    100,
    '/assets/menus/baba-gemy/oven-sausage-cheese.webp',
    'طاجن مكرونة باشاميل بالسجق البلدي والجبنة السايحة.',
    { unitLabel: 'طاجن' }
  ),
  arousItem(
    'pasta_bechamel_mix_cheese',
    'باشاميل ميكس جبن',
    'المكرونات والحواوشي',
    105,
    '/assets/menus/baba-gemy/oven-mix-cheese.webp',
    'طاجن مكرونة باشاميل غني بميكس الأجبان السايحة في الفرن.',
    { unitLabel: 'طاجن' }
  ),
  arousItem(
    'pasta_bechamel_pastrami',
    'باشاميل بسطرمة',
    'المكرونات والحواوشي',
    110,
    '/assets/menus/baba-gemy/oven-bechamel-meat.webp',
    'طاجن مكرونة باشاميل بالبسطرمة البلدي والجبنة السايحة.',
    { unitLabel: 'طاجن' }
  ),
  arousItem(
    'pasta_bechamel_mix_meats',
    'باشاميل ميكس لحوم',
    'المكرونات والحواوشي',
    115,
    '/assets/menus/baba-gemy/oven-bechamel-meat.webp',
    'طاجن مكرونة باشاميل بميكس اللحوم والجبنة الموتزاريلا.',
    { unitLabel: 'طاجن' }
  ),
  arousItem(
    'pasta_arous',
    'مكرونة العروس',
    'المكرونات والحواوشي',
    125,
    '/assets/menus/baba-gemy/oven-mix-cheese.webp',
    'طاجن مكرونة العروس الخاص بالخلطة المميزة والجبنة السايحة.',
    { unitLabel: 'طاجن', isBestSeller: true }
  ),
  arousItem(
    'pasta_sausage',
    'مكرونة سوسيس',
    'المكرونات والحواوشي',
    125,
    '/assets/menus/baba-gemy/oven-sausage-cheese.webp',
    'طاجن مكرونة فرن بالسوسيس والصوص الكريمي والجبنة.',
    { unitLabel: 'طاجن' }
  ),
  arousItem(
    'hawawshi_meat',
    'حواوشي لحمة',
    'المكرونات والحواوشي',
    100,
    '/assets/menus/arous-el-sham/hawawshi-meat.webp',
    'حواوشي لحمة بلدي متبل ومقرمش ومشوي ساخن.',
    { unitLabel: 'رغيف', isBestSeller: true }
  ),
  arousItem(
    'hawawshi_sogoq',
    'حواوشي سجق',
    'المكرونات والحواوشي',
    100,
    '/assets/menus/arous-el-sham/hawawshi-sausage.webp',
    'حواوشي سجق بلدي متبل مقرمش ساخن.',
    { unitLabel: 'رغيف' }
  ),
  arousItem(
    'hawawshi_pastrami',
    'حواوشي بسطرمة',
    'المكرونات والحواوشي',
    110,
    '/assets/menus/arous-el-sham/hawawshi-pastrami.webp',
    'حواوشي لحمة وبسطرمة بلدي ساخن ومقرمش.',
    { unitLabel: 'رغيف' }
  ),
  arousItem(
    'hawawshi_shawarma_chicken',
    'حواوشي شاورما فراخ',
    'المكرونات والحواوشي',
    110,
    '/assets/menus/arous-el-sham/hawawshi-shawarma-chicken.webp',
    'حواوشي شاورما فراخ سوري متبلة مقرمش ساخن.',
    { unitLabel: 'رغيف' }
  ),

  // ── 9. الإضافات والمقبلات (11) ──
  arousItem(
    'syrian_bread_loaf',
    'رغيف عيش سوري',
    'الإضافات والمقبلات',
    5,
    '/assets/menus/arous-el-sham/syrian-bread.webp',
    'رغيف عيش صاج سوري طازج وطري.',
    { unitLabel: 'رغيف' }
  ),
  arousItem(
    'falafel_1pc',
    'فلافل عدد 1 حبة',
    'الإضافات والمقبلات',
    6,
    '/assets/menus/abu-hamama/taameya-large-sesame.webp',
    'قرص فلافل شامي مقرمش بالسمسم طازج.',
    { unitLabel: 'قطعة' }
  ),
  arousItem(
    'toumeya',
    'توميه',
    'الإضافات والمقبلات',
    15,
    '/assets/menus/arous-el-sham/toumeya-cup.webp',
    'علبة تومية سوري كريمي أصلية.',
    { unitLabel: 'علبة', isBestSeller: true }
  ),
  arousItem(
    'toumeya_plate',
    'طبق تومية',
    'الإضافات والمقبلات',
    15,
    '/assets/menus/arous-el-sham/toumeya-cup.webp',
    'طبق تومية شامي كريمي طازجة.',
    { unitLabel: 'طبق' }
  ),
  arousItem(
    'tahini_plate',
    'طبق طحينة',
    'الإضافات والمقبلات',
    15,
    '/assets/menus/el-matam-el-souri/tahini-plate.webp',
    'طبق سلطة طحينة بلدي متبلة.',
    { unitLabel: 'طبق' }
  ),
  arousItem(
    'coleslaw_plate',
    'طبق كول سلو',
    'الإضافات والمقبلات',
    15,
    '/assets/menus/chicken-fire/coleslaw.webp',
    'طبق سلطة كول سلو طازجة وكريمية.',
    { unitLabel: 'طبق' }
  ),
  arousItem(
    'pickles_plate',
    'طبق مخلل',
    'الإضافات والمقبلات',
    15,
    '/assets/menus/el-matam-el-souri/pickles-plate.webp',
    'طبق مخلل شامي مشكل طازج.',
    { unitLabel: 'طبق' }
  ),
  arousItem(
    'fries_plate',
    'طبق بطاطس',
    'الإضافات والمقبلات',
    35,
    '/assets/menus/chicken-fire/fries.webp',
    'طبق بطاطس محمرة ذهبية ومقرمشة.',
    { unitLabel: 'طبق' }
  ),
  arousItem(
    'crispy_piece',
    'قطعة كرسبي',
    'الإضافات والمقبلات',
    40,
    '/assets/menus/chicken-fire/strips-3.webp',
    'قطعة فراخ كرسبي مقرمشة إضافية.',
    { unitLabel: 'قطعة' }
  ),
  arousItem(
    'basmati_rice_plate',
    'طبق أرز بسمتي',
    'الإضافات والمقبلات',
    50,
    '/assets/menus/chicken-fire/plain-rice.webp',
    'طبق أرز بسمتي أصفر متبل بالبهارات الشامية.',
    { unitLabel: 'طبق' }
  ),
  arousItem(
    'cheddar_sauce',
    'صوص شيدر',
    'الإضافات والمقبلات',
    60,
    '/assets/menus/chicken-fire/cheddar-sauce.webp',
    'علبة صوص جبنة شيدر دافئة وكريمية.',
    { unitLabel: 'علبة' }
  ),
];
