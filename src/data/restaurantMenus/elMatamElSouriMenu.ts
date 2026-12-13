import { SeedProductEntry } from '../baseSeedProducts';

const MS_MERCHANT_ID = 'matrouh-rest-el-matam-el-souri';
const MS_MERCHANT_NAME = 'المطعم السوري';

function msItem(
  slug: string,
  name: string,
  menuCategory: string,
  basePrice: number,
  imageUrl: string,
  description: string,
  options?: {
    compareAtBasePrice?: number;
    isOnOffer?: boolean;
    isBestSeller?: boolean;
    unitLabel?: string;
  }
): SeedProductEntry {
  const isOnOffer = Boolean(options?.isOnOffer);
  return {
    id: `ms_${slug}`,
    name,
    description,
    category: 'restaurants_cafes',
    menuCategory,
    merchantId: MS_MERCHANT_ID,
    merchantShopName: MS_MERCHANT_NAME,
    basePrice,
    compareAtBasePrice: options?.compareAtBasePrice,
    costPrice: Math.round(basePrice * 0.76),
    stock: 70,
    unitLabel: options?.unitLabel ?? 'سندوتش / صنف',
    imageUrl,
    isBestSeller: Boolean(options?.isBestSeller),
    isOnOffer,
    active: true,
    soldCount: isOnOffer ? 72 : options?.isBestSeller ? 48 : 19,
  };
}

const IMG = (file: string) => `/assets/menus/el-matam-el-souri/${file}`;

/**
 * Complete menu for المطعم السوري (شارع كلية تربية — مرسى مطروح) — 62 items across 7 sections,
 * including 4 active discount offers rendered in Sanad's dark-slate editorial offer style.
 */
export const EL_MATAM_EL_SOURI_MENU_PRODUCTS: SeedProductEntry[] = [
  // ── عروض ركن السوري (Active Offers) ──
  msItem(
    'offer_shawarma_chicken',
    'شاورما فراخ سوري',
    'عروض ركن السوري',
    50,
    '/src/assets/images/ms_souri_offer_shawarma_1796501810994.jpg',
    'رول شاورما فراخ سوري محمص على الجريل مع ثومية كريمي ومخلل خيار — عرض خاص لفترة محدودة.',
    { compareAtBasePrice: 60, isOnOffer: true, isBestSeller: true, unitLabel: 'عرض خاص' }
  ),
  msItem(
    'offer_souri_kebda',
    'كبدة سوري',
    'عروض ركن السوري',
    35,
    IMG('souri-kebda.webp'),
    'سندوتش كبدة متبلة ساخنة في خبز صاج سوري مقرمش بخصم حصري 15 ج.م.',
    { compareAtBasePrice: 50, isOnOffer: true, isBestSeller: true, unitLabel: 'عرض خاص' }
  ),
  msItem(
    'offer_souri_sogoq',
    'سجق سوري',
    'عروض ركن السوري',
    40,
    IMG('souri-sogoq.webp'),
    'سندوتش سجق شرقي متبل في خبز سوري محمص مع الصوص بخصم حصري 15 ج.م.',
    { compareAtBasePrice: 55, isOnOffer: true, isBestSeller: true, unitLabel: 'عرض خاص' }
  ),
  msItem(
    'offer_souri_batates',
    'بطاطس سوري',
    'عروض ركن السوري',
    25,
    IMG('souri-batates.webp'),
    'سندوتش بطاطس محمرة ذهبية بالثومية والمخلل في خبز صاج سوري محمص بسعر العرض.',
    { compareAtBasePrice: 30, isOnOffer: true, unitLabel: 'عرض خاص' }
  ),

  // ── ركن السوري ──
  msItem(
    'souri_strips',
    'استربس سوري',
    'ركن السوري',
    60,
    IMG('souri-strips.webp'),
    'قطع تشيكن استربس مقرمشة بالثومية والمخلل في خبز سوري محمص.',
    { isBestSeller: true, unitLabel: 'سندوتش سوري' }
  ),
  msItem(
    'souri_pane',
    'بانيه سوري',
    'ركن السوري',
    60,
    IMG('souri-pane.webp'),
    'فراخ بانيه ذهبية مقرمشة في خبز صاج سوري محمص مع الثومية.',
    { unitLabel: 'سندوتش سوري' }
  ),
  msItem(
    'souri_crispy',
    'كرسبي سوري',
    'ركن السوري',
    60,
    IMG('souri-crispy.webp'),
    'دجاج كرسبي متبل ومقرمش مع الثومية والمخلل في خبز سوري ساخن.',
    { isBestSeller: true, unitLabel: 'سندوتش سوري' }
  ),
  msItem(
    'souri_super_crunch',
    'سوبر كرانش سوري',
    'ركن السوري',
    55,
    IMG('souri-super-crunch.webp'),
    'دجاج سوبر كرانش مقرمش بالصوص الخاص والجبن في خبز سوري محمص.',
    { unitLabel: 'سندوتش سوري' }
  ),
  msItem(
    'souri_fajita_chicken',
    'فاهيتا فراخ سوري',
    'ركن السوري',
    60,
    IMG('souri-fajita-chicken.webp'),
    'شرائح فاهيتا دجاج بالفلفل الألوان والجبن في خبز صاج سوري.',
    { isBestSeller: true, unitLabel: 'سندوتش سوري' }
  ),
  msItem(
    'souri_shish_tawook',
    'شيش طاووق سوري',
    'ركن السوري',
    60,
    IMG('souri-shish-tawook.webp'),
    'مكعبات شيش طاووق مشوية بتتبيلة شامية مع الثومية في خبز سوري.',
    { unitLabel: 'سندوتش سوري' }
  ),
  msItem(
    'souri_mix_chicken',
    'ميكس فراخ سوري',
    'ركن السوري',
    65,
    IMG('souri-mix-chicken.webp'),
    'تشكيلة غنية من الشاورما والكرسبي والشيش في رول سوري محمص.',
    { isBestSeller: true, unitLabel: 'سندوتش سوري' }
  ),
  msItem(
    'souri_kofta',
    'كفتة سوري',
    'ركن السوري',
    60,
    IMG('souri-kofta.webp'),
    'كفتة لحم مشوية متبلة بالبقدونس والطحينة داخل خبز صاج سوري محمص.',
    { unitLabel: 'سندوتش سوري' }
  ),
  msItem(
    'souri_burger',
    'برجر سوري',
    'ركن السوري',
    60,
    IMG('souri-burger.webp'),
    'شرائح برجر مشوي مع الجبن والصوص داخل خبز صاج سوري محمص.',
    { unitLabel: 'سندوتش سوري' }
  ),
  msItem(
    'souri_sausage',
    'سوسيس سوري',
    'ركن السوري',
    60,
    IMG('souri-sausage.webp'),
    'سوسيس مشوي بالجبن والصوصات داخل رول سوري محمص.',
    { unitLabel: 'سندوتش سوري' }
  ),
  msItem(
    'souri_mix_meat',
    'ميكس لحوم سوري',
    'ركن السوري',
    60,
    IMG('souri-mix-meat.webp'),
    'تشكيلة لحوم شرقية متبلة في خبز سوري محمص مع الصوصات.',
    { unitLabel: 'سندوتش سوري' }
  ),
  msItem(
    'souri_mix_cheese',
    'ميكس جبن سوري',
    'ركن السوري',
    50,
    IMG('souri-mix-cheese.webp'),
    'خلطة أجبان ذائبة (موتزاريلا وشيدر ورومي) في خبز سوري محمص.',
    { unitLabel: 'سندوتش سوري' }
  ),

  // ── الكريب ──
  msItem(
    'crepe_mix_chicken',
    'كريب ميكس فراخ',
    'الكريب',
    100,
    IMG('crepe-mix-chicken.webp'),
    'كريب محمص غني بميكس فراخ شاورما وكرسبي واستربس وموتزاريلا وصوصات.',
    { isBestSeller: true, unitLabel: 'كريب' }
  ),
  msItem(
    'crepe_mix_meat',
    'كريب ميكس لحوم',
    'الكريب',
    100,
    IMG('crepe-mix-meat.webp'),
    'كريب محمص بحشوة ميكس لحوم (برجر وسجق وسوسيس وكفتة) مع الجبن الذائب.',
    { isBestSeller: true, unitLabel: 'كريب' }
  ),
  msItem(
    'crepe_shish_tawook',
    'كريب شيش طاووق',
    'الكريب',
    95,
    IMG('crepe-shish-tawook.webp'),
    'كريب شيش طاووق مشوي مع الجبن الموتزاريلا والخضار والصوصات.',
    { unitLabel: 'كريب' }
  ),
  msItem(
    'crepe_shawarma_chicken',
    'كريب شاورما فراخ',
    'الكريب',
    90,
    IMG('crepe-shawarma-chicken.webp'),
    'كريب محشو شاورما فراخ سوري متبلة مع ثومية وموتزاريلا ومخلل.',
    { isBestSeller: true, unitLabel: 'كريب' }
  ),
  msItem(
    'crepe_fajita_chicken',
    'كريب فاهيتا فراخ',
    'الكريب',
    90,
    IMG('crepe-fajita-chicken.webp'),
    'كريب فاهيتا فراخ بالفلفل الألوان والبصل المكرمل والجبن الذائب.',
    { unitLabel: 'كريب' }
  ),
  msItem(
    'crepe_crispy',
    'كريب كرسبي',
    'الكريب',
    85,
    IMG('crepe-crispy.webp'),
    'كريب دجاج كرسبي مقرمش بالبطاطس والجبن والمايونيز والكاتشب.',
    { isBestSeller: true, unitLabel: 'كريب' }
  ),
  msItem(
    'crepe_super_crunch',
    'كريب سوبر كرانش',
    'الكريب',
    85,
    IMG('crepe-super-crunch.webp'),
    'كريب سوبر كرانش دجاج مقرمش بخلطة التوابل والجبن الذائب.',
    { unitLabel: 'كريب' }
  ),
  msItem(
    'crepe_strips',
    'كريب استربس',
    'الكريب',
    80,
    IMG('crepe-strips.webp'),
    'كريب قطع تشيكن استربس ذهبية مع جبنة موتزاريلا وصوصات.',
    { unitLabel: 'كريب' }
  ),
  msItem(
    'crepe_pane',
    'كريب بانيه',
    'الكريب',
    75,
    IMG('crepe-pane.webp'),
    'كريب فراخ بانيه مقرمشة مع بطاطس وجبنة وصوصات.',
    { unitLabel: 'كريب' }
  ),
  msItem(
    'crepe_burger',
    'كريب برجر',
    'الكريب',
    75,
    IMG('crepe-burger.webp'),
    'كريب برجر لحم مشوي مع شيدر وموتزاريلا وصوص برجر.',
    { unitLabel: 'كريب' }
  ),
  msItem(
    'crepe_mix_cheese',
    'كريب ميكس جبن',
    'الكريب',
    75,
    IMG('crepe-mix-cheese.webp'),
    'كريب غني بميكس أجبان ذائبة (موتزاريلا، شيدر، رومي) مع زيتون وفلفل.',
    { unitLabel: 'كريب' }
  ),
  msItem(
    'crepe_kofta',
    'كريب كفتة',
    'الكريب',
    70,
    IMG('crepe-kofta.webp'),
    'كريب كفتة مشوية مع جبنة موتزاريلا وصوص طحينة وبطاطس.',
    { unitLabel: 'كريب' }
  ),
  msItem(
    'crepe_sogoq',
    'كريب سجق',
    'الكريب',
    65,
    IMG('crepe-sogoq.webp'),
    'كريب سجق بلدي متبل مع فلفل وجبن ذائب في عجينة كريب مقرمشة.',
    { unitLabel: 'كريب' }
  ),
  msItem(
    'crepe_kebda',
    'كريب كبدة',
    'الكريب',
    60,
    IMG('crepe-kebda.webp'),
    'كريب كبدة إسكندراني متبلة مع فلفل أخضر وصوصات.',
    { unitLabel: 'كريب' }
  ),
  msItem(
    'crepe_sausage',
    'كريب سوسيس',
    'الكريب',
    60,
    IMG('crepe-sausage.webp'),
    'كريب سوسيس محمر مع جبنة موتزاريلا وزيتون وفلفل.',
    { unitLabel: 'كريب' }
  ),
  msItem(
    'crepe_batates',
    'كريب بطاطس',
    'الكريب',
    40,
    IMG('crepe-batates.webp'),
    'كريب بطاطس مقرمشة مع جبن ذائب وكاتشب ومايونيز.',
    { unitLabel: 'كريب' }
  ),
  msItem(
    'crepe_banana_nutella',
    'كريب موز نوتيلا',
    'الكريب',
    60,
    IMG('crepe-banana-nutella.webp'),
    'كريب حلو غني بشوكولاتة النوتيلا وشرائح الموز الطازجة.',
    { unitLabel: 'كريب حلو' }
  ),
  msItem(
    'crepe_nutella',
    'كريب نوتيلا',
    'الكريب',
    55,
    IMG('crepe-nutella.webp'),
    'كريب حلو ساخن محشو بشوكولاتة النوتيلا الغنية.',
    { unitLabel: 'كريب حلو' }
  ),

  // ── الحواوشي ──
  msItem(
    'hawawshi_wesh_pizza',
    'حواوشي وش بيتزا',
    'الحواوشي',
    60,
    '/src/assets/images/ms_hawawshi_pizza_1796501807971.jpg',
    'حواوشي لحم بلدي متبل مخبوز بغطاء جبنة موتزاريلا ذائبة وفلفل ألوان وزيتون.',
    { isBestSeller: true, unitLabel: 'رغيف حواوشي' }
  ),
  msItem(
    'hawawshi_souri',
    'حواوشي سوري',
    'الحواوشي',
    50,
    IMG('hawawshi-souri.webp'),
    'حواوشي لحم متبل مخبوز ومحمص في خبز صاج سوري مقرمش.',
    { isBestSeller: true, unitLabel: 'حواوشي سوري' }
  ),
  msItem(
    'hawawshi_eskandarani',
    'حواوشي اسكندراني',
    'الحواوشي',
    40,
    IMG('hawawshi-eskandarani.webp'),
    'حواوشي إسكندراني بعجينة طازجة ذهبية محشوة لحم مفروم متبل بالبهارات.',
    { unitLabel: 'رغيف حواوشي' }
  ),

  // ── البيتزا ──
  msItem(
    'pizza_super_supreme',
    'بيتزا سوبر سوبريم',
    'البيتزا',
    95,
    IMG('pizza-super-supreme.webp'),
    'بيتزا سوبر سوبريم غنية باللحم المفروم والببروني والخضار والزيتون والموتزاريلا.',
    { isBestSeller: true, unitLabel: 'بيتزا كاملة' }
  ),
  msItem(
    'pizza_crispy',
    'بيتزا كرسبي',
    'البيتزا',
    95,
    IMG('pizza-crispy.webp'),
    'بيتزا مغطاة بقطع دجاج كرسبي مقرمش وموتزاريلا ذائبة وصوص خاص.',
    { isBestSeller: true, unitLabel: 'بيتزا كاملة' }
  ),
  msItem(
    'pizza_mixed_meat',
    'بيتزا مشكل لحوم',
    'البيتزا',
    95,
    '/src/assets/images/ms_pizza_mixed_meat_1796501809558.jpg',
    'بيتزا مشكل لحوم (سجق شرقي، لحم مفروم، ببروني) مع الموتزاريلا والفلفل والزيتون.',
    { unitLabel: 'بيتزا كاملة' }
  ),
  msItem(
    'pizza_chicken',
    'بيتزا فراخ',
    'البيتزا',
    90,
    '/src/assets/images/ms_pizza_chicken_1796501810837.jpg',
    'بيتزا قطع دجاج مشوي متبل مع جبن موتزاريلا وفلفل ألوان وزيتون أسود.',
    { unitLabel: 'بيتزا كاملة' }
  ),
  msItem(
    'pizza_sogoq',
    'بيتزا سجق',
    'البيتزا',
    80,
    IMG('pizza-sogoq.webp'),
    'بيتزا سجق شرقي متبل مع صلصة طماطم إيطالية وجبنة موتزاريلا ذائبة.',
    { unitLabel: 'بيتزا كاملة' }
  ),
  msItem(
    'pizza_mushroom',
    'بيتزا مشروم',
    'البيتزا',
    80,
    IMG('pizza-mushroom.webp'),
    'بيتزا شرائح مشروم طازج مع جبنة موتزاريلا وأعشاب إيطالية.',
    { unitLabel: 'بيتزا كاملة' }
  ),

  // ── فاست فود وسندوتشات ──
  msItem(
    'sandwich_fajita_chicken',
    'ساندوتش فاهيتا فراخ',
    'فاست فود وسندوتشات',
    50,
    IMG('sandwich-fajita-chicken.webp'),
    'ساندوتش فينو محمص بحشوة فاهيتا فراخ بالفلفل الألوان والجبن.',
    { isBestSeller: true, unitLabel: 'ساندوتش' }
  ),
  msItem(
    'sandwich_fajita_beef',
    'ساندوتش فاهيتا لحمة',
    'فاست فود وسندوتشات',
    50,
    IMG('sandwich-fajita-beef.webp'),
    'ساندوتش فاهيتا لحم متبل مع فلفل ألوان وبصل وجبن في خبز طازج.',
    { unitLabel: 'ساندوتش' }
  ),
  msItem(
    'sandwich_strips',
    'ساندوتش استربس',
    'فاست فود وسندوتشات',
    50,
    IMG('sandwich-strips.webp'),
    'ساندوتش قطع دجاج استربس مقرمشة مع صوص وجبنة في خبز محمص.',
    { unitLabel: 'ساندوتش' }
  ),
  msItem(
    'sandwich_zinger',
    'ساندوتش زنجر',
    'فاست فود وسندوتشات',
    45,
    IMG('sandwich-zinger.webp'),
    'ساندوتش دجاج زنجر كرسبي حار مع الخس والمايونيز في خبز كيزر بالسمسم.',
    { isBestSeller: true, unitLabel: 'ساندوتش كيزر' }
  ),
  msItem(
    'sandwich_mexicano',
    'ساندوتش ميكسكانو',
    'فاست فود وسندوتشات',
    45,
    IMG('sandwich-mexicano.webp'),
    'ساندوتش دجاج ميكسكانو متبل بالفلفل والصوص الحار والجبن الذائب.',
    { unitLabel: 'ساندوتش' }
  ),
  msItem(
    'sandwich_beef_burger',
    'ساندوتش برجر لحمة',
    'فاست فود وسندوتشات',
    45,
    IMG('sandwich-beef-burger.webp'),
    'برجر لحم مشوي مع شريحة جبن شيدر وخس وطماطم في خبز كيزر طازج.',
    { unitLabel: 'ساندوتش كيزر' }
  ),
  msItem(
    'sandwich_chicken_pane',
    'ساندوتش فراخ بانيه',
    'فاست فود وسندوتشات',
    45,
    IMG('sandwich-chicken-pane.webp'),
    'ساندوتش فراخ بانيه ذهبية مقرمشة في خبز طازج مع صوص.',
    { unitLabel: 'ساندوتش' }
  ),
  msItem(
    'sandwich_shish_batman',
    'ساندوتش شيش طاووق باتمان',
    'فاست فود وسندوتشات',
    45,
    IMG('sandwich-shish-batman.webp'),
    'ساندوتش باتمان محمص بحشوة شيش طاووق مشوي والجبن والصوص.',
    { unitLabel: 'ساندوتش باتمان' }
  ),
  msItem(
    'sandwich_shawarma_batman',
    'ساندوتش شاورما فراخ باتمان',
    'فاست فود وسندوتشات',
    45,
    IMG('sandwich-shawarma-batman.webp'),
    'ساندوتش باتمان محمص بحشوة شاورما فراخ سوري وثومية ومخلل.',
    { unitLabel: 'ساندوتش باتمان' }
  ),
  msItem(
    'sandwich_chicken_burger_kaiser',
    'ساندوتش برجر فراخ كيزر',
    'فاست فود وسندوتشات',
    40,
    IMG('sandwich-chicken-burger-kaiser.webp'),
    'برجر دجاج مقرمش مع الخس والمايونيز في خبز كيزر بالسمسم.',
    { unitLabel: 'ساندوتش كيزر' }
  ),
  msItem(
    'sandwich_fried_cheese',
    'ساندوتش جبنة مقلية',
    'فاست فود وسندوتشات',
    30,
    IMG('sandwich-fried-cheese.webp'),
    'أصابع جبنة مقلية ذهبية مقرمشة في خبز طازج محمص.',
    { unitLabel: 'ساندوتش' }
  ),
  msItem(
    'sandwich_egg_pastrami',
    'ساندوتش بيض بسطرمة',
    'فاست فود وسندوتشات',
    30,
    IMG('sandwich-egg-pastrami.webp'),
    'ساندوتش بيض ساخن مع شرائح البسطرمة البلدي في خبز محمص.',
    { unitLabel: 'ساندوتش' }
  ),

  // ── المقبلات والإضافات ──
  msItem(
    'mozzarella_fries',
    'بطاطس موتزاريلا',
    'المقبلات والإضافات',
    40,
    IMG('mozzarella-fries.webp'),
    'طبق بطاطس محمرة مغطاة بجبنة موتزاريلا ذائبة ساخنة.',
    { isBestSeller: true, unitLabel: 'طبق' }
  ),
  msItem(
    'packet_fries',
    'باكت بطاطس',
    'المقبلات والإضافات',
    20,
    IMG('packet-fries.webp'),
    'باكت بطاطس محمرة ذهبية ومقرمشة.',
    { unitLabel: 'باكت' }
  ),
  msItem(
    'packet_cheese_fries',
    'باكت بطاطس تشيز',
    'المقبلات والإضافات',
    20,
    IMG('packet-cheese-fries.webp'),
    'بطاطس مقرمشة مغطاة بصوص جبنة شيدر غني.',
    { unitLabel: 'باكت' }
  ),
  msItem(
    'spiced_fries',
    'بطاطس متبلة',
    'المقبلات والإضافات',
    20,
    IMG('spiced-fries.webp'),
    'بطاطس محمرة متبلة ببهارات المطعم السوري الخاصة.',
    { unitLabel: 'باكت' }
  ),
  msItem(
    'salad_plate',
    'طبق سلطة',
    'المقبلات والإضافات',
    15,
    IMG('salad-plate.webp'),
    'طبق سلطة خضراء بلدي طازجة بالتتبيلة والليمون.',
    { unitLabel: 'طبق' }
  ),
  msItem(
    'tahini_plate',
    'طبق طحينة',
    'المقبلات والإضافات',
    15,
    IMG('tahini-plate.webp'),
    'طبق سلطة طحينة كريمية بالكمون والليمون.',
    { unitLabel: 'طبق' }
  ),
  msItem(
    'pickles_plate',
    'طبق مخلل',
    'المقبلات والإضافات',
    10,
    IMG('pickles-plate.webp'),
    'طبق مخللات مشكلة (خيار وجزر ولفت وفلفل).',
    { unitLabel: 'طبق' }
  ),
];
