import { SeedProductEntry } from '../baseSeedProducts';

const CI_HEMA_MERCHANT_ID = 'matrouh-rest-ci-hema';
const CI_HEMA_MERCHANT_NAME = 'سي هيما';

function ciHemaItem(
  slug: string,
  name: string,
  menuCategory: string,
  basePrice: number,
  imageUrl: string,
  description: string,
  options?: {
    isBestSeller?: boolean;
    isOnOffer?: boolean;
    compareAtBasePrice?: number;
    unitLabel?: string;
  }
): SeedProductEntry {
  return {
    id: `ci_hema_${slug}`,
    name,
    description,
    category: 'restaurants_cafes',
    menuCategory,
    merchantId: CI_HEMA_MERCHANT_ID,
    merchantShopName: CI_HEMA_MERCHANT_NAME,
    basePrice,
    compareAtBasePrice: options?.compareAtBasePrice,
    costPrice: Math.round(basePrice * 0.72),
    stock: 75,
    unitLabel: options?.unitLabel ?? 'قطعة',
    imageUrl,
    isBestSeller: Boolean(options?.isBestSeller),
    isOnOffer: Boolean(options?.isOnOffer),
    active: true,
    soldCount: options?.isBestSeller ? 184 : 62,
  };
}

/**
 * Complete active menu for مطعم سي هيما (مرسى مطروح)
 * 103 verified items across 9 sections with Sanad-native photography and offer styling.
 */
export const CI_HEMA_MENU_PRODUCTS: SeedProductEntry[] = [
  // ── عروض التوفير (2) ──
  ciHemaItem(
    'offer_3_crepes',
    'عرض التوفير: 3 كريب من اختيارك',
    'عروض التوفير',
    299,
    '/assets/menus/ci-hema/offer-crepe-trio.webp',
    'وفر 151 ج.م مع عرض اللمة من سي هيما: 3 كريب ساخن من اختيارك بدلاً من 450 ج.م.',
    { isBestSeller: true, isOnOffer: true, compareAtBasePrice: 450, unitLabel: 'عرض' }
  ),
  ciHemaItem(
    'offer_3_medium_pizzas',
    'عرض التوفير: 3 بيتزا وسط',
    'عروض التوفير',
    300,
    '/assets/menus/ci-hema/offer-pizza-trio.webp',
    'وفر 150 ج.م مع عرض البيتزا من سي هيما: 3 بيتزا وسط ساخنة بالجبنة الموتزاريلا بدلاً من 450 ج.م.',
    { isBestSeller: true, isOnOffer: true, compareAtBasePrice: 450, unitLabel: 'عرض' }
  ),

  // ── السندوتشات (13) ──
  ciHemaItem(
    'sand_liver',
    'سندوتش كبدة',
    'السندوتشات',
    40,
    '/assets/menus/el-ahrar/sandwich-liver.webp',
    'كبدة إسكندراني متبلة بالثوم والفلفل والكمون في عيش طازج ساخن.',
    { isBestSeller: true, unitLabel: 'سندوتش' }
  ),
  ciHemaItem(
    'sand_fries',
    'سندوتش بطاطس',
    'السندوتشات',
    30,
    '/assets/menus/pizza-el-tekia/syrian-fries.webp',
    'بطاطس محمرة ذهبية مقرمشة مع كاتشب ومايونيز في عيش طازج.',
    { unitLabel: 'سندوتش' }
  ),
  ciHemaItem(
    'sand_fries_mozzarella',
    'سندوتش بطاطس موتزاريلا',
    'السندوتشات',
    50,
    '/assets/menus/pizza-el-tekia/syrian-fries.webp',
    'بطاطس محمرة ساخنة مغطاة بطبقة جبنة موتزاريلا سايحة.',
    { unitLabel: 'سندوتش' }
  ),
  ciHemaItem(
    'sand_sujuk_khalta',
    'سندوتش سجق خلطة',
    'السندوتشات',
    50,
    '/assets/menus/el-ahrar/sandwich-sausage.webp',
    'سجق بلدي متشوح بخلطة الفلفل والطماطم والبهارات الشرقية.',
    { isBestSeller: true, unitLabel: 'سندوتش' }
  ),
  ciHemaItem(
    'sand_kofta',
    'سندوتش كفتة',
    'السندوتشات',
    100,
    '/assets/menus/el-ahrar/sandwich-kofta.webp',
    'كفتة لحم مشوية على الفحم مع سلطة طحينة وبقدونس.',
    { isBestSeller: true, unitLabel: 'سندوتش' }
  ),
  ciHemaItem(
    'sand_sausage',
    'سندوتش سوسيس',
    'السندوتشات',
    50,
    '/assets/menus/pizza-el-tekia/french-sandwich.webp',
    'سوسيس مشوي ساخن مع صوص الكاتشب والمسطردة والخيار المخلل.',
    { unitLabel: 'سندوتش' }
  ),
  ciHemaItem(
    'sand_mix_meats',
    'سندوتش مشكل لحوم',
    'السندوتشات',
    90,
    '/assets/menus/pizza-el-tekia/syrian-meat.webp',
    'تشكيلة لحوم (كبدة، سجق، كفتة) مع صوص الطحينة والبهارات.',
    { unitLabel: 'سندوتش' }
  ),
  ciHemaItem(
    'sand_pane',
    'سندوتش بانية',
    'السندوتشات',
    90,
    '/assets/menus/burger-makkah/chicken-classic.webp',
    'صدور دجاج بانية ذهبية مقرمشة مع خس وطماطم ومايونيز.',
    { unitLabel: 'سندوتش' }
  ),
  ciHemaItem(
    'sand_crispy',
    'سندوتش كريسبي',
    'السندوتشات',
    90,
    '/assets/menus/burger-makkah/crispy-classic.webp',
    'قطع دجاج استربس كريسبي مقرمشة مع خس وخيار مخلل وصوص.',
    { isBestSeller: true, unitLabel: 'سندوتش' }
  ),
  ciHemaItem(
    'sand_zinger',
    'سندوتش زنجر',
    'السندوتشات',
    90,
    '/assets/menus/burger-makkah/crispy-zinger.webp',
    'دجاج زنجر حار مقرمش مع صوص خاص وخس طازج.',
    { unitLabel: 'سندوتش' }
  ),
  ciHemaItem(
    'sand_shish_tawook',
    'سندوتش شيش طاووق',
    'السندوتشات',
    90,
    '/assets/menus/shawarma-masri/tandoori-french.webp',
    'قطع شيش طاووق مشوية متبلة مع فلفل ألوان وثومية.',
    { unitLabel: 'سندوتش' }
  ),
  ciHemaItem(
    'sand_chicken_fajita',
    'سندوتش فاهيتا فراخ',
    'السندوتشات',
    100,
    '/assets/menus/shawarma-masri/tandoori-french.webp',
    'شرائح دجاج فاهيتا متشوح مع فلفل ألوان وبصل وجبنة سايحة.',
    { unitLabel: 'سندوتش' }
  ),
  ciHemaItem(
    'sand_fried_cheese',
    'سندوتش جبنة مقلية',
    'السندوتشات',
    40,
    '/assets/menus/burger-makkah/chicken-mozzarella-sticks.webp',
    'أصابع جبنة مقلية مقرمشة من الخارج وسايحة من الداخل في خبز ساخن.',
    { unitLabel: 'سندوتش' }
  ),

  // ── الوجبات (4) ──
  ciHemaItem(
    'meal_strips',
    'وجبة استربس',
    'الوجبات',
    150,
    '/assets/menus/burger-makkah/crispy-classic.webp',
    'وجبة قطع دجاج استربس مقرمشة مع أرز بسمتي، بطاطس، كول سلو، ثومية، وخبز.',
    { isBestSeller: true, unitLabel: 'وجبة' }
  ),
  ciHemaItem(
    'meal_pane',
    'وجبة بانية',
    'الوجبات',
    150,
    '/assets/menus/burger-makkah/chicken-classic.webp',
    'وجبة دجاج بانية ذهبي مقرمش مع أرز بسمتي، بطاطس محمرة، وسلطات.',
    { unitLabel: 'وجبة' }
  ),
  ciHemaItem(
    'meal_shish_tawook',
    'وجبة شيش طاووق',
    'الوجبات',
    160,
    '/assets/menus/shawarma-masri/tandoori-french.webp',
    'وجبة شيش طاووق مشوي على الفحم مع أرز بسمتي، بطاطس، ثومية، وخبز.',
    { isBestSeller: true, unitLabel: 'وجبة' }
  ),
  ciHemaItem(
    'meal_kofta',
    'وجبة كفتة',
    'الوجبات',
    150,
    '/assets/menus/el-ahrar/sandwich-kofta.webp',
    'وجبة كفتة لحم مشوية مع أرز بسمتي، بطاطس، سلطة طحينة، وخبز.',
    { unitLabel: 'وجبة' }
  ),

  // ── البيتزا (24) ──
  ciHemaItem(
    'pizza_margherita',
    'بيتزا مارجريتا',
    'البيتزا',
    100,
    '/assets/menus/pizza-el-tekia/pizza-margherita.webp',
    'صلصة طماطم إيطالي مع طبقة غنية من جبنة الموتزاريلا والزعتر.',
    { unitLabel: 'بيتزا' }
  ),
  ciHemaItem(
    'pizza_kiri',
    'بيتزا كيري',
    'البيتزا',
    120,
    '/assets/menus/pizza-el-tekia/pizza-mix-cheese.webp',
    'بيتزا غنية بجبنة كيري الكريمية مع موتزاريلا سايحة.',
    { unitLabel: 'بيتزا' }
  ),
  ciHemaItem(
    'pizza_mix_cheese',
    'بيتزا مشكل جبن',
    'البيتزا',
    130,
    '/assets/menus/pizza-el-tekia/pizza-mix-cheese.webp',
    'تشكيلة جبن فاخرة (موتزاريلا، شيدر، رومي، كيري) مخبوزة ذهبية.',
    { isBestSeller: true, unitLabel: 'بيتزا' }
  ),
  ciHemaItem(
    'pizza_minced',
    'بيتزا مفروم',
    'البيتزا',
    120,
    '/assets/menus/pizza-el-tekia/pizza-minced-beef.webp',
    'لحم مفروم بلدي معصج مع فلفل وزيتون وجبنة موتزاريلا.',
    { unitLabel: 'بيتزا' }
  ),
  ciHemaItem(
    'pizza_pastrami',
    'بيتزا بسطرمة',
    'البيتزا',
    140,
    '/assets/menus/pizza-milano/pizza-pastrami.webp',
    'شرائح بسطرمة بلدي مع فلفل ألوان وزيتون وموتزاريلا.',
    { unitLabel: 'بيتزا' }
  ),
  ciHemaItem(
    'pizza_sujuk',
    'بيتزا سجق',
    'البيتزا',
    120,
    '/assets/menus/pizza-el-tekia/pizza-sausage.webp',
    'سجق بلدي متبل مع طماطم وفلفل وزيتون وموتزاريلا.',
    { isBestSeller: true, unitLabel: 'بيتزا' }
  ),
  ciHemaItem(
    'pizza_sausage',
    'بيتزا سوسيس',
    'البيتزا',
    120,
    '/assets/menus/pizza-el-tekia/pizza-hotdog.webp',
    'شرائح سوسيس مع فلفل وزيتون وصلصة بيتزا وموتزاريلا.',
    { unitLabel: 'بيتزا' }
  ),
  ciHemaItem(
    'pizza_salami',
    'بيتزا سلامي',
    'البيتزا',
    140,
    '/assets/menus/pizza-milano/forno-salami.webp',
    'شرائح سلامي بقري مدخن مع جبنة موتزاريلا سايحة.',
    { unitLabel: 'بيتزا' }
  ),
  ciHemaItem(
    'pizza_mix_meats',
    'بيتزا مشكل لحوم',
    'البيتزا',
    140,
    '/assets/menus/pizza-el-tekia/pizza-meats.webp',
    'توليفة لحوم (سجق، بسطرمة، مفروم، سوسيس) مع موتزاريلا.',
    { isBestSeller: true, unitLabel: 'بيتزا' }
  ),
  ciHemaItem(
    'pizza_two_flavors',
    'بيتزا صنفين',
    'البيتزا',
    140,
    '/assets/menus/pizza-el-tekia/pizza-meats.webp',
    'بيتزا نصفين بحشوتين مختلفتين من اختيارك.',
    { unitLabel: 'بيتزا' }
  ),
  ciHemaItem(
    'pizza_super_supreme',
    'بيتزا سوبر سوبريم',
    'البيتزا',
    140,
    '/assets/menus/pizza-el-tekia/pizza-meats.webp',
    'لحم مفروم وببروني وفلفل ألوان ومشروم وزيتون وموتزاريلا.',
    { isBestSeller: true, unitLabel: 'بيتزا' }
  ),
  ciHemaItem(
    'pizza_mushroom',
    'بيتزا مشروم',
    'البيتزا',
    120,
    '/assets/menus/pizza-el-tekia/pizza-mushroom.webp',
    'شرائح مشروم طازج مع فلفل وزيتون وموتزاريلا.',
    { unitLabel: 'بيتزا' }
  ),
  ciHemaItem(
    'pizza_chicken',
    'بيتزا فراخ',
    'البيتزا',
    130,
    '/assets/menus/pizza-el-tekia/pizza-chicken.webp',
    'قطع دجاج مشوية متبلة مع فلفل ألوان وزيتون وموتزاريلا.',
    { unitLabel: 'بيتزا' }
  ),
  ciHemaItem(
    'pizza_chicken_bbq',
    'بيتزا فراخ باربيكيو',
    'البيتزا',
    150,
    '/assets/menus/pizza-milano/pizza-chicken-bbq.webp',
    'قطع دجاج مع صوص الباربكيو المدخن وبصل وموتزاريلا.',
    { unitLabel: 'بيتزا' }
  ),
  ciHemaItem(
    'pizza_chicken_ranch',
    'بيتزا فراخ رانش',
    'البيتزا',
    150,
    '/assets/menus/pizza-milano/pizza-chicken-ranch.webp',
    'قطع دجاج غنية بصوص الرانش الكريمي والجبنة الموتزاريلا.',
    { isBestSeller: true, unitLabel: 'بيتزا' }
  ),
  ciHemaItem(
    'pizza_mix_chicken',
    'بيتزا ميكس فراخ',
    'البيتزا',
    170,
    '/assets/menus/pizza-el-tekia/pizza-chicken.webp',
    'تشكيلة فراخ (مشوي، كريسبي، شيش) مع موتزاريلا وفلفل ألوان.',
    { unitLabel: 'بيتزا' }
  ),
  ciHemaItem(
    'pizza_crispy',
    'بيتزا كريسبي',
    'البيتزا',
    140,
    '/assets/menus/pizza-el-tekia/pizza-chicken.webp',
    'قطع دجاج كريسبي مقرمش مع موتزاريلا وصوص خاص.',
    { unitLabel: 'بيتزا' }
  ),
  ciHemaItem(
    'pizza_tuna',
    'بيتزا تونة',
    'البيتزا',
    130,
    '/assets/menus/pizza-milano/pizza-tuna.webp',
    'تونة قطع فاخرة مع بصل وفلفل ألوان وزيتون وموتزاريلا.',
    { unitLabel: 'بيتزا' }
  ),
  ciHemaItem(
    'pizza_pastrami_kiri',
    'بيتزا بسطرمة كيري',
    'البيتزا',
    170,
    '/assets/menus/pizza-milano/pizza-pastrami.webp',
    'بسطرمة بلدي مع جبنة كيري الكريمية وموتزاريلا.',
    { unitLabel: 'بيتزا' }
  ),
  ciHemaItem(
    'pizza_sujuk_kiri',
    'بيتزا سجق كيري',
    'البيتزا',
    150,
    '/assets/menus/pizza-el-tekia/pizza-sausage.webp',
    'سجق بلدي متبل مع جبنة كيري وموتزاريلا سايحة.',
    { unitLabel: 'بيتزا' }
  ),
  ciHemaItem(
    'pizza_chicken_pastrami',
    'بيتزا فراخ بسطرمة',
    'البيتزا',
    170,
    '/assets/menus/pizza-el-tekia/pizza-chicken.webp',
    'ميكس قطع الدجاج المتبلة مع شرائح البسطرمة البلدي والموتزاريلا.',
    { unitLabel: 'بيتزا' }
  ),
  ciHemaItem(
    'pizza_chicken_kiri',
    'بيتزا فراخ كيري',
    'البيتزا',
    170,
    '/assets/menus/pizza-el-tekia/pizza-chicken.webp',
    'قطع دجاج متبلة مع جبنة كيري الكريمية وموتزاريلا.',
    { unitLabel: 'بيتزا' }
  ),
  ciHemaItem(
    'pizza_shrimp',
    'بيتزا جمبري',
    'البيتزا',
    220,
    '/assets/menus/pizza-el-tekia/pizza-seafood.webp',
    'جمبري طازج متبل مع فلفل ألوان وزيتون وموتزاريلا.',
    { isBestSeller: true, unitLabel: 'بيتزا' }
  ),
  ciHemaItem(
    'pizza_seafood',
    'بيتزا سي فود',
    'البيتزا',
    250,
    '/assets/menus/pizza-el-tekia/pizza-seafood.webp',
    'مأكولات بحرية مشكلة (جمبري، كاليماري، كابوريا) مع موتزاريلا.',
    { isBestSeller: true, unitLabel: 'بيتزا' }
  ),

  // ── الكريب الحادق (26) ──
  ciHemaItem(
    'crepe_mozzarella',
    'كريب موتزاريلا',
    'الكريب الحادق',
    90,
    '/assets/menus/pizza-el-tekia/crepe-mozzarella.webp',
    'كريب مقرمش محشو جبنة موتزاريلا سايحة وفلفل وزيتون.',
    { unitLabel: 'كريب' }
  ),
  ciHemaItem(
    'crepe_cheddar',
    'كريب شيدر',
    'الكريب الحادق',
    90,
    '/assets/menus/pizza-el-tekia/crepe-mix-cheese.webp',
    'كريب ساخن محشو جبنة شيدر غنية وموتزاريلا.',
    { unitLabel: 'كريب' }
  ),
  ciHemaItem(
    'crepe_roumi',
    'كريب رومي',
    'الكريب الحادق',
    100,
    '/assets/menus/pizza-el-tekia/crepe-mix-cheese.webp',
    'كريب محشو جبنة رومي قديمة وموتزاريلا سايحة.',
    { unitLabel: 'كريب' }
  ),
  ciHemaItem(
    'crepe_mix_cheese',
    'كريب مشكل جبن',
    'الكريب الحادق',
    130,
    '/assets/menus/pizza-el-tekia/crepe-mix-cheese.webp',
    'كريب غني بتشكيلة موتزاريلا وشيدر ورومي.',
    { isBestSeller: true, unitLabel: 'كريب' }
  ),
  ciHemaItem(
    'crepe_minced',
    'كريب مفروم',
    'الكريب الحادق',
    120,
    '/assets/menus/pizza-el-tekia/crepe-meats.webp',
    'كريب محشو لحم مفروم بلدي معصج وموتزاريلا وصوص.',
    { unitLabel: 'كريب' }
  ),
  ciHemaItem(
    'crepe_pastrami',
    'كريب بسطرمة',
    'الكريب الحادق',
    150,
    '/assets/menus/pizza-el-tekia/crepe-pastrami.webp',
    'كريب محشو بسطرمة بلدي وجبنة موتزاريلا وفلفل وزيتون.',
    { unitLabel: 'كريب' }
  ),
  ciHemaItem(
    'crepe_sujuk',
    'كريب سجق',
    'الكريب الحادق',
    120,
    '/assets/menus/pizza-el-tekia/crepe-sausage.webp',
    'كريب محشو سجق بلدي متبل وموتزاريلا وصوص.',
    { unitLabel: 'كريب' }
  ),
  ciHemaItem(
    'crepe_sausage',
    'كريب سوسيس',
    'الكريب الحادق',
    120,
    '/assets/menus/pizza-el-tekia/crepe-hotdog.webp',
    'كريب محشو شرائح سوسيس مع بطاطس وجبنة سايحة.',
    { unitLabel: 'كريب' }
  ),
  ciHemaItem(
    'crepe_salami',
    'كريب سلامي',
    'الكريب الحادق',
    150,
    '/assets/menus/pizza-el-tekia/crepe-pastrami.webp',
    'كريب محشو شرائح سلامي مدخن وموتزاريلا وزيتون.',
    { unitLabel: 'كريب' }
  ),
  ciHemaItem(
    'crepe_mix_meats',
    'كريب مشكل لحوم',
    'الكريب الحادق',
    160,
    '/assets/menus/pizza-el-tekia/crepe-meats.webp',
    'كريب محشو تشكيلة لحوم مشكلة (سجق، بسطرمة، مفروم، سوسيس) وموتزاريلا.',
    { isBestSeller: true, unitLabel: 'كريب' }
  ),
  ciHemaItem(
    'crepe_mushroom',
    'كريب مشروم',
    'الكريب الحادق',
    120,
    '/assets/menus/pizza-el-tekia/crepe-mozzarella.webp',
    'كريب محشو مشروم متشوح مع جبنة موتزاريلا وفلفل ألوان.',
    { unitLabel: 'كريب' }
  ),
  ciHemaItem(
    'crepe_fries',
    'كريب بطاطس',
    'الكريب الحادق',
    100,
    '/assets/menus/pizza-el-tekia/crepe-fries.webp',
    'كريب بطاطس محمرة مقرمشة مع كاتشب ومايونيز وموتزاريلا.',
    { unitLabel: 'كريب' }
  ),
  ciHemaItem(
    'crepe_chicken',
    'كريب فراخ',
    'الكريب الحادق',
    140,
    '/assets/menus/pizza-el-tekia/crepe-chicken.webp',
    'كريب قطع دجاج مشوية متبلة مع موتزاريلا وصوص.',
    { unitLabel: 'كريب' }
  ),
  ciHemaItem(
    'crepe_crispy',
    'كريب كريسبي',
    'الكريب الحادق',
    150,
    '/assets/menus/pizza-el-tekia/crepe-chicken.webp',
    'كريب دجاج كريسبي مقرمش مع بطاطس وموتزاريلا وصوص.',
    { isBestSeller: true, unitLabel: 'كريب' }
  ),
  ciHemaItem(
    'crepe_zinger',
    'كريب زنجر',
    'الكريب الحادق',
    150,
    '/assets/menus/pizza-el-tekia/crepe-zinger.webp',
    'كريب دجاج زنجر حار مقرمش مع جبنة سايحة وصوص.',
    { isBestSeller: true, unitLabel: 'كريب' }
  ),
  ciHemaItem(
    'crepe_pane',
    'كريب بانية',
    'الكريب الحادق',
    140,
    '/assets/menus/pizza-el-tekia/crepe-chicken.webp',
    'كريب شرائح دجاج بانية ذهبية مع بطاطس وموتزاريلا.',
    { unitLabel: 'كريب' }
  ),
  ciHemaItem(
    'crepe_mix_chicken',
    'كريب ميكس فراخ',
    'الكريب الحادق',
    170,
    '/assets/menus/pizza-el-tekia/crepe-zinger.webp',
    'كريب ميكس فراخ (كريسبي، شيش، فاهيتا) مع موتزاريلا وصوص.',
    { isBestSeller: true, unitLabel: 'كريب' }
  ),
  ciHemaItem(
    'crepe_chicken_burger',
    'كريب برجر فراخ',
    'الكريب الحادق',
    130,
    '/assets/menus/pizza-el-tekia/crepe-burger.webp',
    'كريب محشو برجر فراخ مشوي مع بطاطس وموتزاريلا وصوص.',
    { unitLabel: 'كريب' }
  ),
  ciHemaItem(
    'crepe_beef_burger',
    'كريب برجر لحمة',
    'الكريب الحادق',
    130,
    '/assets/menus/pizza-el-tekia/crepe-burger.webp',
    'كريب محشو برجر لحم بقري مع بطاطس وموتزاريلا.',
    { unitLabel: 'كريب' }
  ),
  ciHemaItem(
    'crepe_tuna',
    'كريب تونة',
    'الكريب الحادق',
    140,
    '/assets/menus/pizza-el-tekia/crepe-mix-cheese.webp',
    'كريب محشو تونة قطع مع فلفل وزيتون ومايونيز وموتزاريلا.',
    { unitLabel: 'كريب' }
  ),
  ciHemaItem(
    'crepe_fajita',
    'كريب فاهيتا',
    'الكريب الحادق',
    150,
    '/assets/menus/pizza-el-tekia/crepe-chicken.webp',
    'كريب فاهيتا دجاج بالفلفل الألوان والبصل والموتزاريلا.',
    { unitLabel: 'كريب' }
  ),
  ciHemaItem(
    'crepe_super_crispy',
    'كريب سوبر كريسبي',
    'الكريب الحادق',
    160,
    '/assets/menus/pizza-el-tekia/crepe-zinger.webp',
    'كريب سوبر كريسبي محشو دجاج مقرمش ورومي مدخن وشيدر وموتزاريلا.',
    { unitLabel: 'كريب' }
  ),
  ciHemaItem(
    'crepe_shish_tawook',
    'كريب شيش طاووق',
    'الكريب الحادق',
    140,
    '/assets/menus/pizza-el-tekia/crepe-chicken.webp',
    'كريب قطع شيش طاووق مشوية مع ثومية وموتزاريلا.',
    { unitLabel: 'كريب' }
  ),
  ciHemaItem(
    'crepe_kofta',
    'كريب كفتة',
    'الكريب الحادق',
    140,
    '/assets/menus/pizza-el-tekia/crepe-meats.webp',
    'كريب كفتة لحم مشوية مع طحينة وبطاطس وموتزاريلا.',
    { unitLabel: 'كريب' }
  ),
  ciHemaItem(
    'crepe_shrimp',
    'كريب جمبري',
    'الكريب الحادق',
    250,
    '/assets/menus/pizza-el-tekia/fateer-seafood.webp',
    'كريب جمبري متبل ساخن مع موتزاريلا وفلفل ألوان.',
    { unitLabel: 'كريب' }
  ),
  ciHemaItem(
    'crepe_seafood',
    'كريب سي فود',
    'الكريب الحادق',
    280,
    '/assets/menus/pizza-el-tekia/fateer-seafood.webp',
    'كريب مأكولات بحرية مشكلة (جمبري، كاليماري، كابوريا) وموتزاريلا.',
    { unitLabel: 'كريب' }
  ),

  // ── الكريب الحلو (4) ──
  ciHemaItem(
    'crepe_chocolate',
    'كريب شوكولاتة',
    'الكريب الحلو',
    100,
    '/assets/menus/pizza-el-tekia/crepe-choco.webp',
    'كريب حلو دافئ غني بصوص الشوكولاتة السايحة.',
    { isBestSeller: true, unitLabel: 'كريب' }
  ),
  ciHemaItem(
    'crepe_choco_banana',
    'كريب شوكولاتة موز',
    'الكريب الحلو',
    110,
    '/assets/menus/pizza-el-tekia/crepe-choco.webp',
    'كريب شوكولاتة سايحة مع شرائح الموز الطازج.',
    { unitLabel: 'كريب' }
  ),
  ciHemaItem(
    'crepe_banana_nuts',
    'كريب موز مكسرات',
    'الكريب الحلو',
    120,
    '/assets/menus/pizza-el-tekia/crepe-choco.webp',
    'كريب حلو بشرائح الموز والشوكولاتة ورشة مكسرات محمصة.',
    { unitLabel: 'كريب' }
  ),
  ciHemaItem(
    'crepe_nuts_fruits',
    'كريب مكسرات فواكه',
    'الكريب الحلو',
    140,
    '/assets/menus/pizza-el-tekia/crepe-choco.webp',
    'كريب حلو فاخر بتشكيلة فواكه موسمية ومكسرات وصوص شوكولاتة.',
    { unitLabel: 'كريب' }
  ),

  // ── البرجر (6) ──
  ciHemaItem(
    'burger_beef',
    'برجر لحمة',
    'البرجر',
    70,
    '/assets/menus/burger-makkah/burger-classic.webp',
    'قطعة برجر لحم بقري مشوي مع خس وطماطم وخيار مخلل وصوص.',
    { unitLabel: 'برجر' }
  ),
  ciHemaItem(
    'burger_beef_cheese',
    'برجر لحمة جبنة',
    'البرجر',
    85,
    '/assets/menus/burger-makkah/burger-cheese.webp',
    'برجر لحم بقري مشوي مع شريحة جبنة شيدر سايحة وخس وطماطم.',
    { isBestSeller: true, unitLabel: 'برجر' }
  ),
  ciHemaItem(
    'burger_beef_egg',
    'برجر لحمة بيض',
    'البرجر',
    85,
    '/assets/menus/burger-makkah/burger-smoked.webp',
    'برجر لحم بقري مشوي تعلوه بيضة مقلية طازجة مع خس وصوص.',
    { unitLabel: 'برجر' }
  ),
  ciHemaItem(
    'burger_beef_mix',
    'برجر لحمة ميكس',
    'البرجر',
    90,
    '/assets/menus/burger-makkah/burger-makka.webp',
    'برجر لحم ميكس غني بالجبنة والصوصات الخاصة والخضار الطازج.',
    { unitLabel: 'برجر' }
  ),
  ciHemaItem(
    'burger_chicken',
    'برجر فراخ',
    'البرجر',
    70,
    '/assets/menus/burger-makkah/chicken-classic.webp',
    'برجر دجاج مقرمش مع خس وطماطم ومايونيز.',
    { unitLabel: 'برجر' }
  ),
  ciHemaItem(
    'burger_chicken_cheese',
    'برجر فراخ جبنة',
    'البرجر',
    85,
    '/assets/menus/burger-makkah/chicken-cheesy.webp',
    'برجر دجاج مقرمش مع شريحة جبنة شيدر سايحة وخس وصوص.',
    { unitLabel: 'برجر' }
  ),

  // ── المكرونات والطواجن (14) ──
  ciHemaItem(
    'pasta_minced',
    'مكرونة مفروم',
    'المكرونات والطواجن',
    120,
    '/assets/menus/pizza-milano/pasta-bolognese.webp',
    'طاجن مكرونة بالصلصة الحمراء واللحم المفروم البلدي المعصج.',
    { unitLabel: 'طاجن' }
  ),
  ciHemaItem(
    'pasta_sujuk',
    'مكرونة سجق',
    'المكرونات والطواجن',
    120,
    '/assets/menus/pizza-el-tekia/pasta-bake.webp',
    'طاجن مكرونة بالسجق البلدي المتبل والصلصة الغنية.',
    { isBestSeller: true, unitLabel: 'طاجن' }
  ),
  ciHemaItem(
    'pasta_pastrami',
    'مكرونة بسطرمة',
    'المكرونات والطواجن',
    140,
    '/assets/menus/pizza-el-tekia/pasta-bake.webp',
    'طاجن مكرونة بشرائح البسطرمة البلدي والجبنة السايحة.',
    { unitLabel: 'طاجن' }
  ),
  ciHemaItem(
    'pasta_sausage',
    'مكرونة سوسيس',
    'المكرونات والطواجن',
    120,
    '/assets/menus/pizza-el-tekia/pasta-bake.webp',
    'طاجن مكرونة بالسوسيس وصلصة الطماطم المتبلة.',
    { unitLabel: 'طاجن' }
  ),
  ciHemaItem(
    'pasta_mix_meats',
    'مكرونة مشكل لحوم',
    'المكرونات والطواجن',
    150,
    '/assets/menus/pizza-el-tekia/pasta-bake.webp',
    'طاجن مكرونة بتشكيلة لحوم مشكلة (مفروم، سجق، بسطرمة) في الفرن.',
    { unitLabel: 'طاجن' }
  ),
  ciHemaItem(
    'pasta_chicken',
    'مكرونة فراخ',
    'المكرونات والطواجن',
    130,
    '/assets/menus/pizza-el-tekia/pasta-bake.webp',
    'طاجن مكرونة بقطع الدجاج المتبلة والفلفل الألوان.',
    { unitLabel: 'طاجن' }
  ),
  ciHemaItem(
    'pasta_negresco',
    'مكرونة نجريسكو',
    'المكرونات والطواجن',
    150,
    '/assets/menus/pizza-milano/pasta-carbonara.webp',
    'طاجن نجريسكو دجاج بالوايت صوص والمشروم ووش جبنة موتزاريلا.',
    { isBestSeller: true, unitLabel: 'طاجن' }
  ),
  ciHemaItem(
    'pasta_pane',
    'مكرونة بانية',
    'المكرونات والطواجن',
    130,
    '/assets/menus/pizza-el-tekia/pasta-bake.webp',
    'مكرونة ساخنة تعلوها شرائح دجاج بانية ذهبية مقرمشة.',
    { unitLabel: 'طاجن' }
  ),
  ciHemaItem(
    'pasta_crispy',
    'مكرونة كريسبي',
    'المكرونات والطواجن',
    130,
    '/assets/menus/pizza-el-tekia/pasta-bake.webp',
    'مكرونة ساخنة مع قطع دجاج كريسبي مقرمش وصوص جبنة.',
    { unitLabel: 'طاجن' }
  ),
  ciHemaItem(
    'pasta_mushroom',
    'مكرونة مشروم',
    'المكرونات والطواجن',
    100,
    '/assets/menus/pizza-milano/pasta-carbonara.webp',
    'مكرونة بصوص الكريمة الأبيض وشرائح المشروم الطازج.',
    { unitLabel: 'طبق' }
  ),
  ciHemaItem(
    'pasta_mix_cheese',
    'مكرونة مشكل جبن',
    'المكرونات والطواجن',
    130,
    '/assets/menus/pizza-milano/pasta-quattro-formaggi.webp',
    'مكرونة غارقة في صوص مشكل الجبن الشيدر والموتزاريلا والرومي.',
    { unitLabel: 'طبق' }
  ),
  ciHemaItem(
    'pasta_mix_chicken',
    'مكرونة ميكس فراخ',
    'المكرونات والطواجن',
    150,
    '/assets/menus/pizza-el-tekia/pasta-bake.webp',
    'طاجن مكرونة بميكس الدجاج المتبل والكريسبي والموتزاريلا.',
    { unitLabel: 'طاجن' }
  ),
  ciHemaItem(
    'pasta_shrimp',
    'مكرونة جمبري',
    'المكرونات والطواجن',
    200,
    '/assets/menus/pizza-el-tekia/pasta-seafood.webp',
    'مكرونة بالجمبري الطازج والصوص الغني بالثوم والأعشاب.',
    { isBestSeller: true, unitLabel: 'طبق' }
  ),
  ciHemaItem(
    'pasta_seafood',
    'مكرونة سي فود',
    'المكرونات والطواجن',
    220,
    '/assets/menus/pizza-milano/pasta-frutti-di-mare.webp',
    'مكرونة فواكه البحر (جمبري، كاليماري، كابوريا) بالصوص الفاخر.',
    { unitLabel: 'طبق' }
  ),

  // ── الإضافات والمشروبات (10) ──
  ciHemaItem(
    'fries_packet',
    'باكت بطاطس',
    'الإضافات والمشروبات',
    40,
    '/assets/menus/burger-makkah/fries-plain-large.webp',
    'باكت بطاطس محمرة ذهبية مقرمشة.',
    { unitLabel: 'باكت' }
  ),
  ciHemaItem(
    'fries_cheese_packet',
    'باكت بطاطس جبنة',
    'الإضافات والمشروبات',
    50,
    '/assets/menus/burger-makkah/fries-cheese.webp',
    'باكت بطاطس محمرة مغطاة بصوص الجبنة الشيدر السايحة.',
    { isBestSeller: true, unitLabel: 'باكت' }
  ),
  ciHemaItem(
    'tahini_cup',
    'علبة طحينة',
    'الإضافات والمشروبات',
    25,
    '/assets/menus/el-ahrar/tahini.webp',
    'سلطة طحينة بلدي متبلة بالليمون والكمون.',
    { unitLabel: 'علبة' }
  ),
  ciHemaItem(
    'toumeya_cup',
    'علبة ثومية',
    'الإضافات والمشروبات',
    25,
    '/assets/menus/pizza-el-tekia/extras-dips.webp',
    'صوص ثومية كريمي غني طازج.',
    { unitLabel: 'علبة' }
  ),
  ciHemaItem(
    'ranch_sauce',
    'صوص رانش',
    'الإضافات والمشروبات',
    30,
    '/assets/menus/pizza-el-tekia/extras-dips.webp',
    'صوص رانش كريمي بالأعشاب.',
    { unitLabel: 'علبة' }
  ),
  ciHemaItem(
    'bbq_sauce',
    'صوص باربيكيو',
    'الإضافات والمشروبات',
    30,
    '/assets/menus/pizza-el-tekia/extras-dips.webp',
    'صوص باربيكيو مدخن غني.',
    { unitLabel: 'علبة' }
  ),
  ciHemaItem(
    'water_small',
    'مياه صغيرة',
    'الإضافات والمشروبات',
    10,
    '/assets/menus/burger-makkah/drink-water.webp',
    'زجاجة مياه معدنية باردة صغيرة.',
    { unitLabel: 'زجاجة' }
  ),
  ciHemaItem(
    'water_large',
    'مياه كبيرة',
    'الإضافات والمشروبات',
    20,
    '/assets/menus/burger-makkah/drink-water.webp',
    'زجاجة مياه معدنية باردة كبيرة.',
    { unitLabel: 'زجاجة' }
  ),
  ciHemaItem(
    'maxi_cola',
    'ماكسي كولا',
    'الإضافات والمشروبات',
    20,
    '/assets/menus/burger-makkah/drink-vcola.webp',
    'مشروب ماكسي كولا غازي مثلج.',
    { unitLabel: 'زجاجة' }
  ),
  ciHemaItem(
    'cans_soda',
    'كانز',
    'الإضافات والمشروبات',
    25,
    '/assets/menus/burger-makkah/drink-pepsi.webp',
    'مشروب غازي كانز بارد.',
    { unitLabel: 'كان' }
  ),
];
