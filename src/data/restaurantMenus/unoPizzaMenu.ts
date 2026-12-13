import { MealSizeOption } from '../../types';
import { SeedProductEntry } from '../baseSeedProducts';

const UNO_MERCHANT_ID = 'matrouh-rest-uno-pizza';
const UNO_MERCHANT_NAME = 'أونو بيتزا';

function unoItem(
  slug: string,
  name: string,
  menuCategory: string,
  basePrice: number,
  imageUrl: string,
  description: string,
  options?: {
    isBestSeller?: boolean;
    isOnOffer?: boolean;
    unitLabel?: string;
    mealSizes?: MealSizeOption[];
  }
): SeedProductEntry {
  return {
    id: `uno_pizza_${slug}`,
    name,
    description,
    category: 'restaurants_cafes',
    menuCategory,
    merchantId: UNO_MERCHANT_ID,
    merchantShopName: UNO_MERCHANT_NAME,
    basePrice,
    costPrice: Math.round(basePrice * 0.72),
    stock: 60,
    unitLabel: options?.unitLabel ?? 'طبق',
    imageUrl,
    isBestSeller: Boolean(options?.isBestSeller),
    isOnOffer: Boolean(options?.isOnOffer),
    mealSizes: options?.mealSizes,
    active: true,
    soldCount: options?.isBestSeller ? 162 : 55,
  };
}

function pizza4Sizes(
  slug: string,
  name: string,
  menuCategory: string,
  prices: [number, number, number, number],
  imageUrl: string,
  description: string,
  isBestSeller = false
): SeedProductEntry {
  const [s, m, l, xl50] = prices;
  return unoItem(slug, name, menuCategory, s, imageUrl, `${description} — اختر الحجم (S / M / L / 50 سم).`, {
    isBestSeller,
    unitLabel: 'بيتزا (متعددة الأحجام)',
    mealSizes: [
      { label: 'صغير (S)', extraPrice: 0 },
      { label: 'وسط (M)', extraPrice: m - s },
      { label: 'كبير (L)', extraPrice: l - s },
      { label: 'عائلي (50 سم)', extraPrice: xl50 - s },
    ],
  });
}

function pizza3Sizes(
  slug: string,
  name: string,
  menuCategory: string,
  prices: [number, number, number],
  imageUrl: string,
  description: string,
  isBestSeller = false
): SeedProductEntry {
  const [m, l, xl50] = prices;
  return unoItem(slug, name, menuCategory, m, imageUrl, `${description} — اختر الحجم (M / L / 50 سم).`, {
    isBestSeller,
    unitLabel: 'بيتزا (M / L / 50 سم)',
    mealSizes: [
      { label: 'وسط (M)', extraPrice: 0 },
      { label: 'كبير (L)', extraPrice: l - m },
      { label: 'عائلي (50 سم)', extraPrice: xl50 - m },
    ],
  });
}

function burger2Weights(
  slug: string,
  name: string,
  menuCategory: string,
  price200: number,
  price400: number,
  imageUrl: string,
  description: string,
  isBestSeller = false
): SeedProductEntry {
  return unoItem(slug, name, menuCategory, price200, imageUrl, `${description} — اختر الوزن (200 جرام أو 400 جرام).`, {
    isBestSeller,
    unitLabel: 'برجر (200 / 400 جرام)',
    mealSizes: [
      { label: '200 جرام', extraPrice: 0 },
      { label: '400 جرام', extraPrice: price400 - price200 },
    ],
  });
}

/**
 * Complete active menu for مطعم أونو بيتزا (خلف مديرية التموين، مرسى مطروح)
 * 103 verified items across 12 sections with full multi-size pizza & multi-weight burger selection.
 */
export const UNO_PIZZA_MENU_PRODUCTS: SeedProductEntry[] = [
  // ── بيتزا فراخ (5) ──
  pizza4Sizes(
    'pizza_chicken',
    'بيتزا فراخ',
    'بيتزا فراخ',
    [120, 180, 250, 390],
    '/assets/menus/pizza-milano/pizza-chicken.webp',
    'بيتزا قطع دجاج متبلة مع صلصة الطماطم وجبنة الموتزاريلا والزيتون والفلفل'
  ),
  pizza4Sizes(
    'pizza_chicken_ranch',
    'بيتزا تشيكن رانش',
    'بيتزا فراخ',
    [130, 190, 260, 400],
    '/assets/menus/pizza-milano/pizza-chicken-ranch.webp',
    'بيتزا قطع دجاج مشوي مع صوص الرانش الكريمي وجبنة الموتزاريلا الذائبة',
    true
  ),
  pizza4Sizes(
    'pizza_chicken_crispy',
    'بيتزا تشيكن كرسبي',
    'بيتزا فراخ',
    [130, 190, 260, 400],
    '/assets/menus/pizza-el-tekia/pizza-chicken.webp',
    'بيتزا قطع دجاج كرسبي مقرمش مع الموتزاريلا والخضار الطازج'
  ),
  pizza4Sizes(
    'pizza_chicken_kiri',
    'بيتزا فراخ كيري',
    'بيتزا فراخ',
    [130, 190, 260, 400],
    '/assets/menus/pizza-milano/pizza-chicken-ranch.webp',
    'بيتزا فراخ متبلة مع طبقة جبنة كيري الكريمية وجبنة موتزاريلا'
  ),
  pizza4Sizes(
    'pizza_chicken_bbq',
    'بيتزا باربيكيو',
    'بيتزا فراخ',
    [130, 190, 260, 400],
    '/assets/menus/pizza-milano/pizza-chicken-bbq.webp',
    'بيتزا قطع دجاج مع صوص الباربيكيو المدخن والموتزاريلا والبصل',
    true
  ),

  // ── بيتزا لحوم (8) ──
  pizza4Sizes(
    'pizza_minced',
    'بيتزا مفروم',
    'بيتزا لحوم',
    [120, 180, 250, 390],
    '/assets/menus/pizza-milano/pizza-minced-beef.webp',
    'بيتزا لحم مفروم متبل مع صلصة أونو وجبنة موتزاريلا وزيتون'
  ),
  pizza4Sizes(
    'pizza_hotdog',
    'بيتزا سوسيس',
    'بيتزا لحوم',
    [120, 180, 250, 390],
    '/assets/menus/pizza-milano/pizza-hotdog.webp',
    'بيتزا شرائح سوسيس مع جبنة موتزاريلا وفلفل ألوان وزيتون'
  ),
  pizza4Sizes(
    'pizza_sausage',
    'بيتزا سجق',
    'بيتزا لحوم',
    [120, 180, 250, 390],
    '/assets/menus/pizza-milano/pizza-sausage.webp',
    'بيتزا سجق شرقي بلدي متبل مع جبنة موتزاريلا وفلفل وطماطم',
    true
  ),
  pizza4Sizes(
    'pizza_pastrami',
    'بيتزا بسطرمة',
    'بيتزا لحوم',
    [120, 180, 250, 390],
    '/assets/menus/pizza-milano/pizza-pastrami.webp',
    'بيتزا شرائح بسطرمة بلدي مع موتزاريلا وزيتون وفلفل'
  ),
  pizza4Sizes(
    'pizza_pepperoni',
    'بيتزا بيبروني',
    'بيتزا لحوم',
    [120, 180, 250, 390],
    '/assets/menus/pizza-el-tekia/pizza-meats.webp',
    'بيتزا شرائح بيبروني مقرمشة مع صلصة الطماطم والموتزاريلا',
    true
  ),
  pizza4Sizes(
    'pizza_smoke_texas',
    'بيتزا سموك تكساس',
    'بيتزا لحوم',
    [130, 190, 260, 400],
    '/assets/menus/pizza-milano/pizza-fantasia.webp',
    'بيتزا لحوم مدخنة بصوص تكساس الغني وجبنة موتزاريلا'
  ),
  pizza4Sizes(
    'pizza_sausage_kiri',
    'بيتزا سجق كيري',
    'بيتزا لحوم',
    [130, 190, 260, 400],
    '/assets/menus/pizza-milano/pizza-sausage.webp',
    'بيتزا سجق شرقي متبل مع جبنة كيري الكريمية وجبنة موتزاريلا'
  ),
  pizza4Sizes(
    'pizza_pastrami_kiri',
    'بيتزا بسطرمة كيري',
    'بيتزا لحوم',
    [130, 190, 260, 400],
    '/assets/menus/pizza-milano/pizza-pastrami.webp',
    'بيتزا بسطرمة بلدي مع جبنة كيري غنية وجبنة موتزاريلا'
  ),

  // ── بيتزا فسفور (4) ──
  pizza4Sizes(
    'pizza_tuna',
    'بيتزا تونة',
    'بيتزا فسفور',
    [130, 195, 265, 410],
    '/assets/menus/pizza-milano/pizza-tuna.webp',
    'بيتزا قطع تونة فاخرة مع بصل وفلفل ألوان وزيتون وموتزاريلا'
  ),
  pizza4Sizes(
    'pizza_shrimp',
    'بيتزا جمبري',
    'بيتزا فسفور',
    [200, 320, 420, 530],
    '/assets/menus/uno-pizza/seafood-pizza.webp',
    'بيتزا جمبري طازج متبل مع جبنة موتزاريلا وفلفل ألوان وزيتون',
    true
  ),
  pizza4Sizes(
    'pizza_seafood',
    'بيتزا سي فود',
    'بيتزا فسفور',
    [200, 320, 420, 530],
    '/assets/menus/uno-pizza/seafood-pizza.webp',
    'بيتزا تشكيلة بحريات (جمبري وسبيط وكابوريا) مع جبنة موتزاريلا',
    true
  ),
  pizza4Sizes(
    'pizza_seafood_ranch',
    'بيتزا سي فود رانش',
    'بيتزا فسفور',
    [215, 320, 450, 560],
    '/assets/menus/uno-pizza/seafood-pizza.webp',
    'بيتزا بحريات فاخرة مغطاة بصوص الرانش الكريمي والموتزاريلا',
    true
  ),

  // ── بيتزا ميكسات (8) ──
  pizza4Sizes(
    'pizza_margherita',
    'بيتزا خضروات (مارجريتا)',
    'بيتزا ميكسات',
    [100, 160, 230, 335],
    '/assets/menus/pizza-milano/pizza-margherita.webp',
    'بيتزا مارجريتا كلاسيكية بصلصة الطماطم الإيطالية والجبنة الموتزاريلا والخضار'
  ),
  pizza4Sizes(
    'pizza_cheese_pastrami',
    'بيتزا جبن بسطرمة',
    'بيتزا ميكسات',
    [130, 190, 260, 400],
    '/assets/menus/pizza-milano/pizza-pastrami.webp',
    'بيتزا ميكس أجبان غنية مع شرائح البسطرمة البلدي'
  ),
  pizza4Sizes(
    'pizza_mix_cheese',
    'بيتزا ميكس جبن',
    'بيتزا ميكسات',
    [130, 190, 260, 400],
    '/assets/menus/pizza-milano/pizza-mix-cheese.webp',
    'بيتزا تشكيلة أجبان ذائبة (موتزاريلا، شيدر، رومي، كيري)',
    true
  ),
  pizza4Sizes(
    'pizza_chicken_thousand',
    'بيتزا تشيكن ثاوزند',
    'بيتزا ميكسات',
    [130, 190, 260, 400],
    '/assets/menus/pizza-milano/pizza-chicken.webp',
    'بيتزا قطع دجاج مع صوص الثاوزند أيلاند الكريمي والموتزاريلا'
  ),
  pizza4Sizes(
    'pizza_chicken_supreme',
    'بيتزا تشيكن سوبريم',
    'بيتزا ميكسات',
    [130, 190, 260, 400],
    '/assets/menus/pizza-milano/pizza-chicken-bbq.webp',
    'بيتزا دجاج سوبريم مع فلفل ألوان ومشروم وزيتون وموتزاريلا'
  ),
  pizza4Sizes(
    'pizza_mix_meats',
    'بيتزا ميكس لحوم',
    'بيتزا ميكسات',
    [135, 200, 270, 410],
    '/assets/menus/pizza-milano/pizza-mix.webp',
    'بيتزا تشكيلة لحوم فاخرة (مفروم، سجق، بسطرمة، سوسيس) مع موتزاريلا',
    true
  ),
  pizza4Sizes(
    'pizza_mix_chicken',
    'بيتزا ميكس فراخ',
    'بيتزا ميكسات',
    [135, 200, 270, 410],
    '/assets/menus/pizza-milano/pizza-chicken-ranch.webp',
    'بيتزا ميكس فراخ (مشوي، كرسبي، مدخن) مع صوصات وجبنة موتزاريلا'
  ),
  pizza4Sizes(
    'pizza_sausage_pastrami_kiri',
    'بيتزا سجق بسطرمة كيري',
    'بيتزا ميكسات',
    [135, 200, 270, 410],
    '/assets/menus/pizza-milano/pizza-mix.webp',
    'بيتزا سجق شرقي وبسطرمة بلدي مع جبنة كيري الكريمية وموتزاريلا',
    true
  ),

  // ── سبيشيال أونو (7) ──
  pizza3Sizes(
    'special_samir_basha',
    'بيتزا سمير باشا',
    'سبيشيال أونو',
    [210, 280, 420],
    '/assets/menus/pizza-milano/pizza-fantasia.webp',
    'توليفة سمير باشا المميزة من أونو بيتزا بحشوة غنية وأجبان فاخرة',
    true
  ),
  pizza3Sizes(
    'special_uno_pizza',
    'بيتزا أونو',
    'سبيشيال أونو',
    [195, 265, 400],
    '/assets/menus/pizza-milano/pizza-mix.webp',
    'بيتزا أونو السبيشيال بخلطة المطعم الخاصة من اللحوم والأجبان والصوصات',
    true
  ),
  pizza3Sizes(
    'special_stuffed_crust',
    'بيتزا حشو أطراف',
    'سبيشيال أونو',
    [230, 310, 450],
    '/assets/menus/pizza-milano/pizza-mix-cheese-bianca.webp',
    'بيتزا بأطراف محشوة جبنة موتزاريلا وسوسيس بحشو سبيشيال',
    true
  ),
  pizza3Sizes(
    'special_two_flavors',
    'بيتزا 2 صنف',
    'سبيشيال أونو',
    [220, 290, 430],
    '/assets/menus/pizza-milano/pizza-napoli.webp',
    'بيتزا مقسمة لصنفين مختلفين من اختيارك في صينية واحدة'
  ),
  unoItem(
    'special_four_flavors_50cm',
    'بيتزا 4 أصناف (50 سم)',
    'سبيشيال أونو',
    450,
    '/assets/menus/pizza-milano/pizza-fantasia.webp',
    'بيتزا عائلية عملاقة مقاس 50 سم مقسمة لـ 4 أصناف مختلفة من اختيارك.',
    { isBestSeller: true, unitLabel: 'بيتزا 50 سم' }
  ),
  unoItem(
    'special_half_pizza',
    'النص بيتزا',
    'سبيشيال أونو',
    110,
    '/assets/menus/pizza-milano/pizza-polci.webp',
    'نصف بيتزا أونو مشبعة وساخنة للفرد بحشوة غنية.',
    { unitLabel: 'نص بيتزا' }
  ),
  unoItem(
    'special_matroos_uno',
    'متروس أونو',
    'سبيشيال أونو',
    220,
    '/assets/menus/uno-pizza/calzone.webp',
    'اختراع متروس أونو المحشو باللحوم والأجبان الذائبة والصوصات.',
    { isBestSeller: true, unitLabel: 'وجبة' }
  ),

  // ── وجبات أونو (4) ──
  unoItem(
    'combo_burger_200',
    'وجبة برجر 200 جرام + بطاطس + كانز',
    'وجبات أونو',
    200,
    '/assets/menus/burger-makkah/burger-makka.webp',
    'عرض أونو: ساندوتش برجر 200 جرام + بطاطس مقرمشة + مشروب كانز مثلج.',
    { isBestSeller: true, isOnOffer: true, unitLabel: 'وجبة' }
  ),
  unoItem(
    'combo_negresco',
    'وجبة نجرسكو + بطاطس + كانز',
    'وجبات أونو',
    200,
    '/assets/menus/pasta-ps/baked-chicken-negresco.webp',
    'عرض أونو: طاجن مكرونة نجرسكو فراخ بالجبن + بطاطس + كانز.',
    { isBestSeller: true, isOnOffer: true, unitLabel: 'وجبة' }
  ),
  unoItem(
    'combo_medium_pizza',
    'وجبة بيتزا وسط + بطاطس + كانز',
    'وجبات أونو',
    250,
    '/assets/menus/pizza-milano/pizza-chicken-ranch.webp',
    'عرض أونو: بيتزا وسط من اختيارك + بطاطس مقرمشة + كانز.',
    { isBestSeller: true, isOnOffer: true, unitLabel: 'وجبة' }
  ),
  unoItem(
    'combo_burger_400',
    'وجبة برجر 400 جرام + بطاطس + كانز',
    'وجبات أونو',
    270,
    '/assets/menus/burger-makkah/cheesy-smash.webp',
    'عرض أونو: ساندوتش برجر دوبل 400 جرام + بطاطس مقرمشة + كانز.',
    { isOnOffer: true, unitLabel: 'وجبة' }
  ),

  // ── برجر فراخ (7) ──
  unoItem(
    'chicken_burger_zinger',
    'برجر زنجر (200 جرام)',
    'برجر فراخ',
    135,
    '/assets/menus/savor/chicken-zinger.webp',
    'صدر دجاج زنجر سبايسي مقرمش 200 جرام مع خس وجبنة وصوص في خبز كيزر طازج.',
    { isBestSeller: true, unitLabel: 'سندوتش' }
  ),
  burger2Weights(
    'chicken_burger_crispy',
    'برجر كرسبي',
    'برجر فراخ',
    135,
    205,
    '/assets/menus/deli/chicken-crispy-kaiser.webp',
    'صدر دجاج كرسبي ذهبي مقرمش مع صوص شيدر وخس ومخلل'
  ),
  unoItem(
    'chicken_burger_grill',
    'برجر تشيكن جريل (200 جرام)',
    'برجر فراخ',
    135,
    '/assets/menus/savor/chicken-classic.webp',
    'صدر دجاج مشوي متبل 200 جرام على الجريل مع جبنة وخس وصوص خاص.',
    { unitLabel: 'سندوتش' }
  ),
  burger2Weights(
    'chicken_burger_jalapeno',
    'برجر تشيكن هالبينو',
    'برجر فراخ',
    150,
    220,
    '/assets/menus/savor/chicken-jalapeno.webp',
    'برجر دجاج مقرمش مع فلفل هالبينو حار وجبنة شيدر ذائبة'
  ),
  burger2Weights(
    'chicken_burger_mushroom',
    'برجر فراخ مشروم',
    'برجر فراخ',
    150,
    220,
    '/assets/menus/deli/chicken-crispy-mushroom.webp',
    'برجر دجاج مع صوص مشروم كريمي وجبنة ذائبة'
  ),
  burger2Weights(
    'chicken_burger_ranch',
    'برجر تشيكن رانش',
    'برجر فراخ',
    150,
    220,
    '/assets/menus/savor/chicken-ranch.webp',
    'برجر دجاج مقرمش غني بصوص الرانش والجبنة الشيدر',
    true
  ),
  burger2Weights(
    'chicken_burger_smoked',
    'برجر فراخ مدخن',
    'برجر فراخ',
    150,
    225,
    '/assets/menus/savor/chicken-smoked.webp',
    'برجر دجاج مع تركي مدخن وصوص باربيكيو وجبنة ذائبة'
  ),

  // ── برجر لحمة (7) ──
  burger2Weights(
    'beef_burger_classic',
    'برجر كلاسيك',
    'برجر لحمة',
    140,
    215,
    '/assets/menus/savor/beef-classic.webp',
    'برجر لحم بقري مشوي على اللهب مع خس وطماطم ومخلل وصوص كلاسيك'
  ),
  burger2Weights(
    'beef_burger_cheese',
    'برجر جبنة',
    'برجر لحمة',
    150,
    220,
    '/assets/menus/savor/beef-cheese.webp',
    'برجر لحم مشوي غارق في جبنة الشيدر الذائبة مع صوص أونو',
    true
  ),
  burger2Weights(
    'beef_burger_mushroom',
    'برجر مشروم',
    'برجر لحمة',
    160,
    230,
    '/assets/menus/savor/beef-mushroom.webp',
    'برجر لحم مشوي مع مشروم سوتيه ساخن وصوص كريمي وجبنة'
  ),
  burger2Weights(
    'beef_burger_smoked',
    'برجر مدخن',
    'برجر لحمة',
    160,
    230,
    '/assets/menus/savor/beef-smoked.webp',
    'برجر لحم مع بيف بيكون مدخن وصوص باربيكيو وجبنة شيدر'
  ),
  burger2Weights(
    'beef_burger_mexican_hotdog',
    'برجر ميكسيكان هوت دوج',
    'برجر لحمة',
    160,
    230,
    '/assets/menus/deli/beef-gladiator-burger.webp',
    'برجر لحم مشوي مع شرائح هوت دوج متبل وصوص مكسيكي حار وجبنة'
  ),
  burger2Weights(
    'beef_burger_onion_rings',
    'برجر حلقات بصل',
    'برجر لحمة',
    160,
    230,
    '/assets/menus/deli/beef-onion-rings-burger.webp',
    'برجر لحم مشوي تعلوه حلقات بصل مقرمشة وصوص باربيكيو وجبنة'
  ),
  burger2Weights(
    'beef_burger_uno',
    'برجر أونو',
    'برجر لحمة',
    170,
    240,
    '/assets/menus/savor/beef-savor.webp',
    'برجر أونو السبيشيال بخلطة المطعم الخاصة وأجبان مدخنة وصوصات غنية',
    true
  ),

  // ── كالزون وحواوشي (13: 6 حواوشي + 7 كالزون) ──
  unoItem(
    'hawawshi_sausage',
    'حواوشي سجق',
    'كالزون وحواوشي',
    130,
    '/assets/menus/fahma/hawawshi-primo.webp',
    'حواوشي بعجينة أونو الطازجة محشو سجق شرقي متبل ومخبوز في الفرن.',
    { unitLabel: 'رغيف' }
  ),
  unoItem(
    'hawawshi_meat',
    'حواوشي لحمة',
    'كالزون وحواوشي',
    130,
    '/assets/menus/fahma/hawawshi-classic.webp',
    'حواوشي لحم مفروم بلدي متبل في عجينة مقرمشة ساخنة.',
    { isBestSeller: true, unitLabel: 'رغيف' }
  ),
  unoItem(
    'hawawshi_pastrami',
    'حواوشي بسطرمة',
    'كالزون وحواوشي',
    130,
    '/assets/menus/moftah-el-sayed/hawawshi-pizza.webp',
    'حواوشي محشو بسطرمة بلدي مع فلفل وجبنة ذائبة.',
    { unitLabel: 'رغيف' }
  ),
  unoItem(
    'hawawshi_mix_meats',
    'حواوشي مشكل لحوم',
    'كالزون وحواوشي',
    140,
    '/assets/menus/moftah-el-sayed/hawawshi-pizza.webp',
    'حواوشي محشو تشكيلة لحوم (لحمة، سجق، بسطرمة) وجبنة.',
    { isBestSeller: true, unitLabel: 'رغيف' }
  ),
  unoItem(
    'hawawshi_mix_cheese',
    'حواوشي مشكل جبن',
    'كالزون وحواوشي',
    140,
    '/assets/menus/moftah-el-sayed/hawawshi-pizza.webp',
    'حواوشي غارق في تشكيلة أجبان ذائبة (موتزاريلا وشيدر ورومي).',
    { unitLabel: 'رغيف' }
  ),
  unoItem(
    'hawawshi_chicken',
    'حواوشي فراخ',
    'كالزون وحواوشي',
    130,
    '/assets/menus/fahma/hawawshi-primo.webp',
    'حواوشي محشو قطع دجاج متبلة وفلفل ألوان وموتزاريلا.',
    { unitLabel: 'رغيف' }
  ),
  unoItem(
    'calzone_chicken',
    'كالزون فراخ',
    'كالزون وحواوشي',
    150,
    '/assets/menus/uno-pizza/calzone.webp',
    'كالزون إيطالي مخبوز ذهبي محشو قطع دجاج متبلة وجبنة موتزاريلا.',
    { isBestSeller: true, unitLabel: 'كالزون' }
  ),
  unoItem(
    'calzone_hotdog',
    'كالزون سوسيس',
    'كالزون وحواوشي',
    150,
    '/assets/menus/uno-pizza/calzone.webp',
    'كالزون محشو شرائح سوسيس وصلصة بيتزا وجبنة موتزاريلا.',
    { unitLabel: 'كالزون' }
  ),
  unoItem(
    'calzone_pastrami',
    'كالزون بسطرمة',
    'كالزون وحواوشي',
    150,
    '/assets/menus/uno-pizza/calzone.webp',
    'كالزون ساخن محشو بسطرمة بلدي وفلفل وجبنة موتزاريلا.',
    { unitLabel: 'كالزون' }
  ),
  unoItem(
    'calzone_mix_cheese',
    'كالزون مشكل جبن',
    'كالزون وحواوشي',
    170,
    '/assets/menus/uno-pizza/calzone.webp',
    'كالزون غني بميكس أجبان ذائبة ومخبوز حتى القرمشة.',
    { unitLabel: 'كالزون' }
  ),
  unoItem(
    'calzone_mix_meats',
    'كالزون مشكل لحوم',
    'كالزون وحواوشي',
    170,
    '/assets/menus/uno-pizza/calzone.webp',
    'كالزون محشو تشكيلة لحوم متنوعة وجبنة موتزاريلا غنية.',
    { isBestSeller: true, unitLabel: 'كالزون' }
  ),
  unoItem(
    'calzone_sausage',
    'كالزون سجق',
    'كالزون وحواوشي',
    155,
    '/assets/menus/uno-pizza/calzone.webp',
    'كالزون محشو سجق شرقي متبل وجبنة موتزاريلا.',
    { unitLabel: 'كالزون' }
  ),
  unoItem(
    'calzone_minced',
    'كالزون مفروم',
    'كالزون وحواوشي',
    155,
    '/assets/menus/uno-pizza/calzone.webp',
    'كالزون محشو لحم مفروم متبل وصلصة وجبنة موتزاريلا.',
    { unitLabel: 'كالزون' }
  ),

  // ── مكرونات (10) ──
  unoItem(
    'pasta_white_sauce_plain',
    'مكرونة وايت صوص سادة',
    'مكرونات',
    110,
    '/assets/menus/baba-gemy/cup-white-sauce.webp',
    'مكرونة بصوص الكريمة الأبيض الغني والجبن البارميزان.'
  ),
  unoItem(
    'pasta_sausage',
    'مكرونة سجق',
    'مكرونات',
    150,
    '/assets/menus/pizza-milano/forno-sausage.webp',
    'طاجن مكرونة بالسجق الشرقي المتبل والصلصة وجبنة الموتزاريلا.'
  ),
  unoItem(
    'pasta_bechamel_meat',
    'مكرونة بشاميل لحمة',
    'مكرونات',
    150,
    '/assets/menus/pasta-ps/baked-bechamel-minced.webp',
    'طاجن مكرونة بالبشاميل الكريمي واللحم المفروم محمر في الفرن.',
    { isBestSeller: true }
  ),
  unoItem(
    'pasta_negresco_chicken',
    'مكرونة نجرسكو فراخ',
    'مكرونات',
    150,
    '/assets/menus/pasta-ps/baked-chicken-negresco.webp',
    'طاجن نجرسكو قطع دجاج بالوايت صوص والموتزاريلا الذائبة في الفرن.',
    { isBestSeller: true }
  ),
  unoItem(
    'pasta_pastrami',
    'مكرونة بسطرمة',
    'مكرونات',
    150,
    '/assets/menus/pizza-milano/forno-pastrami.webp',
    'مكرونة بالبسطرمة البلدي والوايت صوص وجبنة موتزاريلا.'
  ),
  unoItem(
    'pasta_chicken_mushroom',
    'مكرونة تشيكن مشروم',
    'مكرونات',
    160,
    '/assets/menus/pizza-milano/forno-chicken.webp',
    'مكرونة بقطع الدجاج والمشروم الطازج في صوص أبيض كريمي.'
  ),
  unoItem(
    'pasta_mix_meats',
    'مكرونة مشكل لحوم',
    'مكرونات',
    170,
    '/assets/menus/baba-gemy/cheese-mix-meats.webp',
    'طاجن مكرونة بتشكيلة لحوم متنوعة مغطى بجبنة موتزاريلا.'
  ),
  unoItem(
    'pasta_chicken_jalapeno',
    'مكرونة تشيكن هالبينو',
    'مكرونات',
    170,
    '/assets/menus/baba-gemy/cheese-jalapeno.webp',
    'مكرونة قطع دجاج مع فلفل هالبينو وصوص جبنة غني.'
  ),
  unoItem(
    'pasta_chicken_supreme',
    'مكرونة تشيكن سوبريم',
    'مكرونات',
    170,
    '/assets/menus/baba-gemy/cheese-chicken.webp',
    'مكرونة تشيكن سوبريم بالدجاج والخضار والجبن الذائب.'
  ),
  unoItem(
    'pasta_smoke',
    'سموك باستا',
    'مكرونات',
    175,
    '/assets/menus/baba-gemy/cheese-smoke.webp',
    'باستا باللحوم المدخنة والوايت صوص وجبنة موتزاريلا محمرة.',
    { isBestSeller: true }
  ),

  // ── بطاطس (9) ──
  unoItem(
    'fries_classic',
    'بطاطس',
    'بطاطس',
    40,
    '/assets/menus/shawarma-masri/fries.webp',
    'بطاطس أصابع ذهبية مقرمشة — اختر الحجم (صغير أو كبير).',
    {
      unitLabel: 'علبة (صغير / كبير)',
      mealSizes: [
        { label: 'صغير (Small)', extraPrice: 0 },
        { label: 'كبير (Large)', extraPrice: 20 },
      ],
    }
  ),
  unoItem(
    'fries_cheese_sandwich',
    'ساندوتش بطاطس بالجبنة',
    'بطاطس',
    60,
    '/assets/menus/pizza-el-tekia/cheese-fries.webp',
    'ساندوتش بطاطس مقرمشة مغطاة بصوص جبنة شيدر ساخن.',
    { unitLabel: 'سندوتش' }
  ),
  unoItem(
    'fries_half_kilo',
    'بطاطس نصف كيلو',
    'بطاطس',
    80,
    '/assets/menus/shawarma-masri/fries.webp',
    'عبوة بطاطس محمرة مقرمشة وزن نصف كيلو تكفي للمشاركة.',
    { unitLabel: 'نصف كيلو' }
  ),
  unoItem(
    'fries_cheese',
    'بطاطس جبنة',
    'بطاطس',
    65,
    '/assets/menus/savor/fries-cheese.webp',
    'بطاطس مقرمشة غارقة في صوص الجبنة الشيدر الساخن — اختر الحجم.',
    {
      isBestSeller: true,
      unitLabel: 'طبق (صغير / كبير)',
      mealSizes: [
        { label: 'صغير (Small)', extraPrice: 0 },
        { label: 'كبير (Large)', extraPrice: 15 },
      ],
    }
  ),
  unoItem(
    'fries_jalapeno',
    'هالبينو فرايز',
    'بطاطس',
    90,
    '/assets/menus/pasta-ps/fries-cheese.webp',
    'بطاطس مقرمشة بصوص الشيدر الذائب وشرائح الهالبينو الحارة.'
  ),
  unoItem(
    'fries_ranch',
    'رانش فرايز',
    'بطاطس',
    90,
    '/assets/menus/savor/fries-cheese.webp',
    'بطاطس مقرمشة مغطاة بصوص الرانش الكريمي والجبنة.'
  ),
  unoItem(
    'fries_bacon',
    'بيكون فرايز',
    'بطاطس',
    100,
    '/assets/menus/savor/fries-beef.webp',
    'بطاطس مقرمشة مع قطع بيف بيكون مدخن وصوص شيدر غني.'
  ),
  unoItem(
    'fries_chicken',
    'تشيكن فرايز',
    'بطاطس',
    120,
    '/assets/menus/pasta-ps/fries-chicken-fajita-cheese.webp',
    'بطاطس مقرمشة تعلوها قطع دجاج كرسبي وصوص جبنة شيدر ورانش.',
    { isBestSeller: true }
  ),
  unoItem(
    'fries_uno',
    'أونو فرايز',
    'بطاطس',
    130,
    '/assets/menus/pasta-ps/fries-chicken-fajita-cheese.webp',
    'بطاطس أونو السبيشيال المحملة بالدجاج واللحوم المدخنة والأجبان والصوصات.',
    { isBestSeller: true }
  ),

  // ── المشروبات والميلك شيك (21: 12 ساخنة + 5 باردة + 4 ميلك شيك) ──
  unoItem(
    'hot_tea',
    'شاي',
    'المشروبات والميلك شيك',
    25,
    '/assets/menus/uno-pizza/hot-drinks.webp',
    'كوب شاي ساخن مظبوط.',
    { unitLabel: 'كوب' }
  ),
  unoItem(
    'hot_turkish_coffee',
    'قهوة تركي',
    'المشروبات والميلك شيك',
    35,
    '/assets/menus/uno-pizza/hot-drinks.webp',
    'فنجان قهوة تركي محمصة بوش ثقيل.',
    { unitLabel: 'فنجان' }
  ),
  unoItem(
    'hot_french_coffee',
    'قهوة فرنساوي',
    'المشروبات والميلك شيك',
    40,
    '/assets/menus/uno-pizza/hot-drinks.webp',
    'قهوة فرنساوي ناعمة بالحليب الساخن.',
    { unitLabel: 'كوب' }
  ),
  unoItem(
    'hot_espresso',
    'اسبريسو',
    'المشروبات والميلك شيك',
    40,
    '/assets/menus/uno-pizza/hot-drinks.webp',
    'شوت اسبريسو إيطالي غني ومركز.',
    { unitLabel: 'فنجان' }
  ),
  unoItem(
    'hot_nescafe',
    'نسكافيه',
    'المشروبات والميلك شيك',
    50,
    '/assets/menus/uno-pizza/hot-drinks.webp',
    'كوب نسكافيه بالحليب الساخن ورغوة ناعمة.',
    { unitLabel: 'كوب' }
  ),
  unoItem(
    'hot_chocolate',
    'هوت شوكليت',
    'المشروبات والميلك شيك',
    50,
    '/assets/menus/uno-pizza/hot-drinks.webp',
    'شوكولاتة ساخنة كريمية غنية بالكاكاو.',
    { unitLabel: 'كوب' }
  ),
  unoItem(
    'hot_latte',
    'لاتيه',
    'المشروبات والميلك شيك',
    50,
    '/assets/menus/uno-pizza/hot-drinks.webp',
    'كافيه لاتيه ساخن بطبقة حليب مبخر ناعمة.',
    { unitLabel: 'كوب' }
  ),
  unoItem(
    'hot_cappuccino',
    'كابتشينو',
    'المشروبات والميلك شيك',
    50,
    '/assets/menus/uno-pizza/hot-drinks.webp',
    'كابتشينو ساخن بالاسبريسو وفوم الحليب الكثيف.',
    { unitLabel: 'كوب' }
  ),
  unoItem(
    'hot_mocha',
    'موكا',
    'المشروبات والميلك شيك',
    55,
    '/assets/menus/uno-pizza/hot-drinks.webp',
    'موكا ساخنة بمزيج الاسبريسو والشوكولاتة والحليب.',
    { unitLabel: 'كوب' }
  ),
  unoItem(
    'hot_cider',
    'هوت سيدر',
    'المشروبات والميلك شيك',
    65,
    '/assets/menus/uno-pizza/hot-drinks.webp',
    'مشروب تفاح ساخن بالقرفة والقرنفل الدافئ.',
    { unitLabel: 'كوب' }
  ),
  unoItem(
    'hot_macchiato',
    'ميكاتو',
    'المشروبات والميلك شيك',
    65,
    '/assets/menus/uno-pizza/hot-drinks.webp',
    'كراميل ميكاتو بطبقات الحليب والاسبريسو وصوص الكراميل.',
    { unitLabel: 'كوب' }
  ),
  unoItem(
    'hot_sahlab_fruits',
    'سحلب فواكه',
    'المشروبات والميلك شيك',
    70,
    '/assets/menus/uno-pizza/hot-drinks.webp',
    'سحلب ساخن غني بالمكسرات وقطع الفواكه الطازجة.',
    { isBestSeller: true, unitLabel: 'كوب' }
  ),
  unoItem(
    'soft_water',
    'مياه',
    'المشروبات والميلك شيك',
    15,
    '/assets/menus/shawarma-masri/water.webp',
    'زجاجة مياه معدنية باردة.',
    { unitLabel: 'زجاجة' }
  ),
  unoItem(
    'soft_pepsi_can',
    'بيبسي كان',
    'المشروبات والميلك شيك',
    30,
    '/assets/menus/koshary-el-zaeem/can-soda.webp',
    'عبوة بيبسي كان مثلجة.',
    { unitLabel: 'عبوة' }
  ),
  unoItem(
    'soft_fayrouz',
    'فيروز',
    'المشروبات والميلك شيك',
    35,
    '/assets/menus/baba-gemy/drink-can.webp',
    'عبوة مشروب شعير فيروز مثلجة.',
    { unitLabel: 'عبوة' }
  ),
  unoItem(
    'soft_rani',
    'راني',
    'المشروبات والميلك شيك',
    35,
    '/assets/menus/baba-gemy/drink-can.webp',
    'عبوة عصير راني بحبيبات الفاكهة مثلجة.',
    { unitLabel: 'عبوة' }
  ),
  unoItem(
    'soft_redbull',
    'ريدبول',
    'المشروبات والميلك شيك',
    70,
    '/assets/menus/baba-gemy/drink-can.webp',
    'عبوة مشروب طاقة ريدبول مثلجة.',
    { unitLabel: 'عبوة' }
  ),
  unoItem(
    'shake_vanilla',
    'ميلك شيك فانيليا',
    'المشروبات والميلك شيك',
    70,
    '/assets/menus/uno-pizza/milkshake.webp',
    'ميلك شيك فانيليا كريمي مثلج مع كريمة مخفوقة.',
    { unitLabel: 'كوب' }
  ),
  unoItem(
    'shake_mango_strawberry',
    'ميلك شيك مانجا - فراولة',
    'المشروبات والميلك شيك',
    80,
    '/assets/menus/uno-pizza/milkshake.webp',
    'ميلك شيك فواكه طبيعية مثلج — اختر النكهة (مانجا أو فراولة).',
    {
      unitLabel: 'كوب',
      mealSizes: [
        { label: 'مانجا', extraPrice: 0 },
        { label: 'فراولة', extraPrice: 0 },
      ],
    }
  ),
  unoItem(
    'shake_lotus_snickers',
    'ميلك شيك لوتس - سنيكرز',
    'المشروبات والميلك شيك',
    80,
    '/assets/menus/uno-pizza/milkshake.webp',
    'ميلك شيك غني ومثلج — اختر النكهة (لوتس أو سنيكرز).',
    {
      isBestSeller: true,
      unitLabel: 'كوب',
      mealSizes: [
        { label: 'لوتس', extraPrice: 0 },
        { label: 'سنيكرز', extraPrice: 0 },
      ],
    }
  ),
  unoItem(
    'shake_oreo',
    'ميلك شيك أوريو',
    'المشروبات والميلك شيك',
    80,
    '/assets/menus/uno-pizza/milkshake.webp',
    'ميلك شيك أوريو مثلج بقطع البسكويت وصوص الشوكولاتة والكريمة.',
    { isBestSeller: true, unitLabel: 'كوب' }
  ),
];
