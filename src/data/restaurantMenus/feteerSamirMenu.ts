import { MealAddonOption, MealSizeOption } from '../../types';
import { SeedProductEntry } from '../baseSeedProducts';

const FETEER_SAMIR_MERCHANT_ID = 'matrouh-rest-feteer-samir';
const FETEER_SAMIR_MERCHANT_NAME = 'فطير سمير';

const HALF_BOX_FILLINGS: MealSizeOption[] = [
  { label: 'فراخ', extraPrice: 0 },
  { label: 'مفروم', extraPrice: 0 },
  { label: 'بسطرمة', extraPrice: 0 },
  { label: 'سجق', extraPrice: 0 },
  { label: 'سوسيس', extraPrice: 0 },
  { label: 'سلامي', extraPrice: 0 },
];

const SAVORY_FETEER_ADDONS: MealAddonOption[] = [
  { label: 'وش بيتزا (M)', price: 30 },
  { label: 'وش بيتزا (L)', price: 60 },
  { label: 'وش شرقي (M)', price: 40 },
  { label: 'وش شرقي (L)', price: 70 },
  { label: 'إضافة كيري (M)', price: 30 },
  { label: 'إضافة كيري (L)', price: 50 },
  { label: 'إضافة جبن (M)', price: 30 },
  { label: 'إضافة جبن (L)', price: 60 },
  { label: 'إضافة لحوم (M)', price: 40 },
  { label: 'إضافة لحوم (L)', price: 70 },
];

function mlSizes(mPrice: number, lPrice: number): MealSizeOption[] {
  return [
    { label: 'وسط (M)', extraPrice: 0 },
    { label: 'كبير (L)', extraPrice: lPrice - mPrice },
  ];
}

function feteerSamirItem(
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
    id: `feteer_samir_${slug}`,
    name,
    description,
    category: 'restaurants_cafes',
    menuCategory,
    merchantId: FETEER_SAMIR_MERCHANT_ID,
    merchantShopName: FETEER_SAMIR_MERCHANT_NAME,
    basePrice,
    costPrice: Math.round(basePrice * 0.72),
    stock: 70,
    unitLabel: options?.unitLabel ?? 'فطيرة',
    imageUrl,
    isBestSeller: Boolean(options?.isBestSeller),
    isOnOffer: false,
    mealSizes: options?.mealSizes,
    mealAddons: options?.mealAddons,
    active: true,
    soldCount: options?.isBestSeller ? 194 : 68,
  };
}

/**
 * Complete active menu for فطير سمير (شارع التحرير بجوار نقابة التطبيقيين، مرسى مطروح)
 * 61 verified items across 9 sections with M/L size options, filling choices, and savory add-ons.
 */
export const FETEER_SAMIR_MENU_PRODUCTS: SeedProductEntry[] = [
  // ── جديد سمير (5) ──
  feteerSamirItem(
    'nos_feteera',
    'نص فطيرة',
    'جديد سمير',
    120,
    '/assets/menus/pizza-el-tekia/fateer-meats.webp',
    'نص فطيرة حادق طازجة بحشوة من اختيارك (فراخ، مفروم، بسطرمة، سجق، سوسيس، أو سلامي).',
    {
      isBestSeller: true,
      unitLabel: 'نص فطيرة',
      mealSizes: HALF_BOX_FILLINGS,
    }
  ),
  feteerSamirItem(
    'sweet_savory_box',
    'بوكس حلو وحادق',
    'جديد سمير',
    150,
    '/assets/restaurants/feteer-samir-cover.webp',
    'بوكس يجمع بين الحادق والحلو — اختر حشوة النص الحادق (فراخ، مفروم، بسطرمة، سجق، سوسيس، أو سلامي).',
    {
      isBestSeller: true,
      unitLabel: 'بوكس',
      mealSizes: HALF_BOX_FILLINGS,
    }
  ),
  feteerSamirItem(
    'share_box',
    'SHARE BOX (شير بوكس)',
    'جديد سمير',
    350,
    '/assets/restaurants/feteer-samir-cover.webp',
    'بوكس المشاركة العائلي من فطير سمير: 2 فطيرة حادق + فطيرة حلو.',
    { isBestSeller: true, unitLabel: 'بوكس' }
  ),
  feteerSamirItem(
    'big_samir',
    'بيج سمير (نص متر)',
    'جديد سمير',
    450,
    '/assets/menus/pizza-el-tekia/fateer-meats.webp',
    'فطيرة نص متر — أكبر فطيرة في مطروح من فطير سمير.',
    { isBestSeller: true }
  ),
  feteerSamirItem(
    'kabeer_el_feteer',
    'فطيرة كبير الفطير (4 أصناف)',
    'جديد سمير',
    500,
    '/assets/menus/pizza-el-tekia/fateer-meats.webp',
    'فطيرة نص متر عملاقة مقسمة إلى 4 أصناف متنوعة من اختيارك.',
    { isBestSeller: true }
  ),

  // ── حلو سمير (15) ──
  feteerSamirItem(
    'sweet_sugar',
    'فطيرة سكر',
    'حلو سمير',
    80,
    '/assets/menus/pizza-el-tekia/fateer-sweet-classic.webp',
    'فطيرة شرقية مورقة ساخنة مرشوشة بالسكر البودرة واللبن الدافئ.'
  ),
  feteerSamirItem(
    'sweet_custard',
    'فطيرة كاستر',
    'حلو سمير',
    90,
    '/assets/menus/pizza-el-tekia/fateer-sweet-classic.webp',
    'فطيرة حلوة محشوة بكريمة الكاسترد الغنية مع رشة سكر بودرة.'
  ),
  feteerSamirItem(
    'sweet_boghacha',
    'فطيرة بغاشة',
    'حلو سمير',
    100,
    '/assets/menus/pizza-el-tekia/fateer-sweet-classic.webp',
    'فطيرة بغاشة مقرمشة بالجوز هند والعسل الأبيض واللبن الدافئ.',
    { isBestSeller: true }
  ),
  feteerSamirItem(
    'sweet_coconut_raisins',
    'فطيرة جوز هند وزبيب',
    'حلو سمير',
    120,
    '/assets/menus/pizza-el-tekia/fateer-sweet-classic.webp',
    'فطيرة حلوة غنية بجوز الهند والزبيب والسكر البودرة واللبن.'
  ),
  feteerSamirItem(
    'sweet_nutella',
    'فطيرة نوتيلا',
    'حلو سمير',
    140,
    '/assets/menus/pizza-el-tekia/fateer-sweet-choco.webp',
    'فطيرة حلوة ساخنة مغطاة بطبقة وفيرة من شوكولاتة النوتيلا السايحة.',
    { isBestSeller: true }
  ),
  feteerSamirItem(
    'sweet_black_white',
    'فطيرة بلاك أند وايت',
    'حلو سمير',
    150,
    '/assets/menus/pizza-el-tekia/fateer-sweet-choco.webp',
    'فطيرة حلوة بميكس الشوكولاتة الغامقة والشوكولاتة البيضاء السايحة.'
  ),
  feteerSamirItem(
    'sweet_qishta_honey',
    'فطيرة قشطة وعسل',
    'حلو سمير',
    150,
    '/assets/menus/pizza-el-tekia/fateer-sweet-classic.webp',
    'فطيرة مورقة ساخنة بالقشطة البلدي الطازجة والعسل الأبيض الطبيعي.'
  ),
  feteerSamirItem(
    'sweet_nutella_banana',
    'فطيرة نوتيلا موز',
    'حلو سمير',
    155,
    '/assets/menus/pizza-el-tekia/fateer-sweet-choco.webp',
    'فطيرة حلوة بشوكولاتة النوتيلا وشرائح الموز الطازج.'
  ),
  feteerSamirItem(
    'sweet_qishta_basbousa',
    'فطيرة قشطة وبسبوسة',
    'حلو سمير',
    160,
    '/assets/menus/pizza-el-tekia/fateer-sweet-classic.webp',
    'فطيرة شرقية فاخرة محشوة بسبوسة مرملة وقشطة بلدي طازجة.'
  ),
  feteerSamirItem(
    'sweet_lotus',
    'فطيرة لوتس',
    'حلو سمير',
    165,
    '/assets/menus/pizza-el-tekia/fateer-sweet-choco.webp',
    'فطيرة حلوة مغطاة بصوص زبدة اللوتس وبسكويت اللوتس المطحون.'
  ),
  feteerSamirItem(
    'sweet_kunafa_basbousa',
    'فطيرة كنافة وبسبوسة',
    'حلو سمير',
    170,
    '/assets/menus/pizza-el-tekia/fateer-sweet-classic.webp',
    'فطيرة شرقية فاخرة محشوة كنافة مقرمشة وبسبوسة بالسمن البلدي.'
  ),
  feteerSamirItem(
    'sweet_pistachio',
    'فطيرة بستاشيو',
    'حلو سمير',
    200,
    '/assets/menus/pizza-el-tekia/fateer-sweet-choco.webp',
    'فطيرة حلوة غنية بكريمة الفستق (البستاشيو) ورشة فستق مجروش.',
    { isBestSeller: true }
  ),
  feteerSamirItem(
    'sweet_four_season',
    'فطيرة فور سيزون',
    'حلو سمير',
    210,
    '/assets/menus/pizza-el-tekia/fateer-sweet-choco.webp',
    'فطيرة حلوة أربع أرباع بأربعة صوصات حلوة متنوعة لإرضاء كل الأذواق.'
  ),
  feteerSamirItem(
    'sweet_dubai',
    'فطيرة دبي',
    'حلو سمير',
    230,
    '/assets/menus/pizza-el-tekia/fateer-sweet-choco.webp',
    'فطيرة دبي الترند المحشوة بالكنافة المحمصة وكريمة البستاشيو والشوكولاتة البلجيكي.',
    { isBestSeller: true }
  ),
  feteerSamirItem(
    'sweet_istanbul',
    'فطيرة اسطنبول',
    'حلو سمير',
    230,
    '/assets/menus/pizza-el-tekia/fateer-sweet-choco.webp',
    'فطيرة اسطنبول الخاصة الفاخرة بالمكسرات والصوصات الشرقية والغربية المميزة.'
  ),

  // ── لحوم (7) ──
  feteerSamirItem(
    'meat_hotdog',
    'فطيرة هوت دوج',
    'لحوم',
    180,
    '/assets/menus/pizza-el-tekia/pizza-hotdog.webp',
    'فطيرة شرقية محشوة شرائح هوت دوج مع فلفل وزيتون وموتزاريلا — اختر وسط (M) أو كبير (L).',
    { mealSizes: mlSizes(180, 260), mealAddons: SAVORY_FETEER_ADDONS }
  ),
  feteerSamirItem(
    'meat_sujuk',
    'فطيرة سجق',
    'لحوم',
    195,
    '/assets/menus/pizza-el-tekia/fateer-meats.webp',
    'فطيرة سجق بلدي متبل مع طماطم وفلفل وزيتون وجبنة موتزاريلا — اختر وسط (M) أو كبير (L).',
    {
      isBestSeller: true,
      mealSizes: mlSizes(195, 275),
      mealAddons: SAVORY_FETEER_ADDONS,
    }
  ),
  feteerSamirItem(
    'meat_sujuk_ranch',
    'فطيرة سجق رانش',
    'لحوم',
    220,
    '/assets/menus/pizza-el-tekia/fateer-meats.webp',
    'فطيرة سجق بلدي مع صوص الرانش الكريمي والموتزاريلا — اختر وسط (M) أو كبير (L).',
    { mealSizes: mlSizes(220, 290), mealAddons: SAVORY_FETEER_ADDONS }
  ),
  feteerSamirItem(
    'meat_minced_beef',
    'فطيرة مفروم',
    'لحوم',
    195,
    '/assets/menus/pizza-el-tekia/pizza-minced-beef.webp',
    'فطيرة لحم مفروم بلدي معصج بالبهارات مع فلفل وزيتون وموتزاريلا — اختر وسط (M) أو كبير (L).',
    { mealSizes: mlSizes(195, 275), mealAddons: SAVORY_FETEER_ADDONS }
  ),
  feteerSamirItem(
    'meat_pepperoni',
    'فطيرة ببروني',
    'لحوم',
    200,
    '/assets/menus/pizza-milano/forno-salami.webp',
    'فطيرة شرائح ببروني بقري مع جبنة موتزاريلا وزيتون — اختر وسط (M) أو كبير (L).',
    { mealSizes: mlSizes(200, 280), mealAddons: SAVORY_FETEER_ADDONS }
  ),
  feteerSamirItem(
    'meat_pastrami',
    'فطيرة بسطرمة',
    'لحوم',
    200,
    '/assets/menus/pizza-milano/pizza-pastrami.webp',
    'فطيرة بسطرمة بلدي مع جبنة رومي وموتزاريلا وفلفل وزيتون — اختر وسط (M) أو كبير (L).',
    {
      isBestSeller: true,
      mealSizes: mlSizes(200, 285),
      mealAddons: SAVORY_FETEER_ADDONS,
    }
  ),
  feteerSamirItem(
    'meat_smoke_texas',
    'فطيرة سموك تكساس',
    'لحوم',
    210,
    '/assets/menus/pizza-el-tekia/fateer-meats.webp',
    'فطيرة لحوم مدخنة بتتبيلة سموك تكساس والباربكيو مع الجبنة السايحة — اختر وسط (M) أو كبير (L).',
    { mealSizes: mlSizes(210, 290), mealAddons: SAVORY_FETEER_ADDONS }
  ),

  // ── فراخ (6) ──
  feteerSamirItem(
    'chicken_classic',
    'فطيرة فراخ',
    'فراخ',
    195,
    '/assets/menus/pizza-el-tekia/fateer-chicken.webp',
    'فطيرة قطع دجاج متبلة مع فلفل ألوان وزيتون وموتزاريلا — اختر وسط (M) أو كبير (L).',
    {
      isBestSeller: true,
      mealSizes: mlSizes(195, 265),
      mealAddons: SAVORY_FETEER_ADDONS,
    }
  ),
  feteerSamirItem(
    'chicken_jalapeno',
    'فطيرة تشيكن هالبينو',
    'فراخ',
    205,
    '/assets/menus/pizza-el-tekia/fateer-chicken.webp',
    'فطيرة قطع دجاج مع شرائح فلفل هالبينو حار وجبنة موتزاريلا — اختر وسط (M) أو كبير (L).',
    { mealSizes: mlSizes(205, 280), mealAddons: SAVORY_FETEER_ADDONS }
  ),
  feteerSamirItem(
    'chicken_mushroom',
    'فطيرة تشيكن مشروم',
    'فراخ',
    210,
    '/assets/menus/pizza-el-tekia/pizza-mushroom.webp',
    'فطيرة قطع دجاج مع شرائح المشروم الطازج والموتزاريلا — اختر وسط (M) أو كبير (L).',
    { mealSizes: mlSizes(210, 280), mealAddons: SAVORY_FETEER_ADDONS }
  ),
  feteerSamirItem(
    'chicken_bbq',
    'فطيرة باربكيو',
    'فراخ',
    220,
    '/assets/menus/pizza-milano/pizza-chicken-bbq.webp',
    'فطيرة قطع دجاج متبلة مع صوص الباربكيو المدخن والجبنة السايحة — اختر وسط (M) أو كبير (L).',
    { mealSizes: mlSizes(220, 295), mealAddons: SAVORY_FETEER_ADDONS }
  ),
  feteerSamirItem(
    'chicken_thousand',
    'فطيرة تشيكن ثاوزند',
    'فراخ',
    220,
    '/assets/menus/pizza-el-tekia/fateer-chicken.webp',
    'فطيرة قطع دجاج مع صوص الثاوزند أيلاند الكريمي والموتزاريلا — اختر وسط (M) أو كبير (L).',
    { mealSizes: mlSizes(220, 295), mealAddons: SAVORY_FETEER_ADDONS }
  ),
  feteerSamirItem(
    'chicken_ranch',
    'فطيرة رانش',
    'فراخ',
    220,
    '/assets/menus/pizza-milano/pizza-chicken-ranch.webp',
    'فطيرة قطع دجاج غنية بصوص الرانش الكريمي والجبنة الموتزاريلا — اختر وسط (M) أو كبير (L).',
    {
      isBestSeller: true,
      mealSizes: mlSizes(220, 300),
      mealAddons: SAVORY_FETEER_ADDONS,
    }
  ),

  // ── فسفور (5) ──
  feteerSamirItem(
    'seafood_tuna',
    'فطيرة تونة قطع',
    'فسفور',
    240,
    '/assets/menus/pizza-milano/pizza-tuna.webp',
    'فطيرة محشوة تونة قطع فاخرة مع بصل وفلفل وزيتون وموتزاريلا — اختر وسط (M) أو كبير (L).',
    { mealSizes: mlSizes(240, 320), mealAddons: SAVORY_FETEER_ADDONS }
  ),
  feteerSamirItem(
    'seafood_tuna_ranch',
    'فطيرة تونة قطع رانش',
    'فسفور',
    260,
    '/assets/menus/pizza-milano/pizza-tuna.webp',
    'فطيرة تونة قطع مع صوص الرانش الكريمي وفلفل وزيتون وجبنة — اختر وسط (M) أو كبير (L).',
    { mealSizes: mlSizes(260, 340), mealAddons: SAVORY_FETEER_ADDONS }
  ),
  feteerSamirItem(
    'seafood_shrimp',
    'فطيرة جمبري',
    'فسفور',
    350,
    '/assets/menus/pizza-el-tekia/fateer-seafood.webp',
    'فطيرة جمبري متبل طازج مع فلفل وزيتون وجبنة موتزاريلا — اختر وسط (M) أو كبير (L).',
    {
      isBestSeller: true,
      mealSizes: mlSizes(350, 450),
      mealAddons: SAVORY_FETEER_ADDONS,
    }
  ),
  feteerSamirItem(
    'seafood_mix',
    'فطيرة سي فود',
    'فسفور',
    350,
    '/assets/menus/pizza-el-tekia/fateer-seafood.webp',
    'فطيرة مأكولات بحرية مشكلة (جمبري، سبيط، كابوريا) مع موتزاريلا — اختر وسط (M) أو كبير (L).',
    { mealSizes: mlSizes(350, 450), mealAddons: SAVORY_FETEER_ADDONS }
  ),
  feteerSamirItem(
    'seafood_ranch',
    'فطيرة سي فود رانش',
    'فسفور',
    370,
    '/assets/menus/pizza-el-tekia/fateer-seafood.webp',
    'فطيرة سي فود مشكل بصوص الرانش الكريمي والجبنة السايحة — اختر وسط (M) أو كبير (L).',
    { mealSizes: mlSizes(370, 480), mealAddons: SAVORY_FETEER_ADDONS }
  ),

  // ── مشكل سمير (9) ──
  feteerSamirItem(
    'mix_vegetables',
    'فطيرة خضروات',
    'مشكل سمير',
    140,
    '/assets/menus/pizza-el-tekia/pizza-margherita.webp',
    'فطيرة خضروات مشكلة طازجة (فلفل ألوان، طماطم، زيتون، مشروم) مع جبنة — اختر وسط (M) أو كبير (L).',
    { mealSizes: mlSizes(140, 220), mealAddons: SAVORY_FETEER_ADDONS }
  ),
  feteerSamirItem(
    'mix_chicken_supreme',
    'فطيرة تشيكن سوبريم',
    'مشكل سمير',
    215,
    '/assets/menus/pizza-el-tekia/fateer-chicken.webp',
    'فطيرة دجاج متبل مع رومي مدخن وخضروات وموتزاريلا — اختر وسط (M) أو كبير (L).',
    { mealSizes: mlSizes(215, 300), mealAddons: SAVORY_FETEER_ADDONS }
  ),
  feteerSamirItem(
    'mix_sujuk_kiri',
    'فطيرة سجق كيري',
    'مشكل سمير',
    215,
    '/assets/menus/pizza-el-tekia/fateer-meats.webp',
    'فطيرة سجق بلدي غنية بجبنة كيري الكريمية والموتزاريلا — اختر وسط (M) أو كبير (L).',
    { mealSizes: mlSizes(215, 295), mealAddons: SAVORY_FETEER_ADDONS }
  ),
  feteerSamirItem(
    'mix_chicken_kiri',
    'فطيرة فراخ كيري',
    'مشكل سمير',
    220,
    '/assets/menus/pizza-el-tekia/fateer-chicken.webp',
    'فطيرة قطع دجاج متبلة مع جبنة كيري الكريمية وموتزاريلا — اختر وسط (M) أو كبير (L).',
    { mealSizes: mlSizes(220, 300), mealAddons: SAVORY_FETEER_ADDONS }
  ),
  feteerSamirItem(
    'mix_cheese',
    'فطيرة مشكل جبن',
    'مشكل سمير',
    220,
    '/assets/menus/pizza-el-tekia/fateer-cheese.webp',
    'فطيرة مشكل جبن غنية (موتزاريلا، شيدر، رومي، كيري) — اختر وسط (M) أو كبير (L).',
    {
      isBestSeller: true,
      mealSizes: mlSizes(220, 300),
      mealAddons: SAVORY_FETEER_ADDONS,
    }
  ),
  feteerSamirItem(
    'mix_smoked',
    'فطيرة مشكل مدخن',
    'مشكل سمير',
    230,
    '/assets/menus/pizza-el-tekia/fateer-meats.webp',
    'فطيرة تشكيلة لحوم وديك رومي مدخن مع جبن سايحة — اختر وسط (M) أو كبير (L).',
    { mealSizes: mlSizes(230, 305), mealAddons: SAVORY_FETEER_ADDONS }
  ),
  feteerSamirItem(
    'mix_meats',
    'فطيرة مشكل لحوم',
    'مشكل سمير',
    235,
    '/assets/menus/pizza-el-tekia/fateer-meats.webp',
    'فطيرة مشكل لحوم (سجق، بسطرمة، لحم مفروم، هوت دوج) مع موتزاريلا — اختر وسط (M) أو كبير (L).',
    {
      isBestSeller: true,
      mealSizes: mlSizes(235, 305),
      mealAddons: SAVORY_FETEER_ADDONS,
    }
  ),
  feteerSamirItem(
    'mix_pastrami_kiri',
    'فطيرة بسطرمة كيري',
    'مشكل سمير',
    220,
    '/assets/menus/pizza-milano/pizza-pastrami.webp',
    'فطيرة بسطرمة بلدي مع جبنة كيري الكريمية وموتزاريلا — اختر وسط (M) أو كبير (L).',
    { mealSizes: mlSizes(220, 305), mealAddons: SAVORY_FETEER_ADDONS }
  ),
  feteerSamirItem(
    'mix_sujuk_pastrami_kiri',
    'فطيرة سجق بسطرمة كيري',
    'مشكل سمير',
    240,
    '/assets/menus/pizza-el-tekia/fateer-meats.webp',
    'فطيرة التوليفة الذهبية: سجق بلدي + بسطرمة + جبنة كيري وموتزاريلا — اختر وسط (M) أو كبير (L).',
    {
      isBestSeller: true,
      mealSizes: mlSizes(240, 320),
      mealAddons: SAVORY_FETEER_ADDONS,
    }
  ),

  // ── ملفوف (5) ──
  feteerSamirItem(
    'malfouf_chicken',
    'ملفوف فراخ',
    'ملفوف',
    180,
    '/assets/menus/pizza-el-tekia/roll-savory.webp',
    'فطير ملفوف مقرمش محشو قطع دجاج متبلة مع جبنة موتزاريلا وصوص.',
    { unitLabel: 'ملفوف' }
  ),
  feteerSamirItem(
    'malfouf_mix_cheese',
    'ملفوف ميكس جبن',
    'ملفوف',
    185,
    '/assets/menus/pizza-el-tekia/roll-savory.webp',
    'فطير ملفوف ساخن محشو تشكيلة جبن سايحة (موتزاريلا، شيدر، رومي، كيري).',
    { unitLabel: 'ملفوف' }
  ),
  feteerSamirItem(
    'malfouf_chicken_supreme',
    'ملفوف تشيكن سوبريم',
    'ملفوف',
    190,
    '/assets/menus/pizza-el-tekia/roll-savory.webp',
    'فطير ملفوف محشو فراخ متبلة ورومي مدخن وجبنة موتزاريلا.',
    { isBestSeller: true, unitLabel: 'ملفوف' }
  ),
  feteerSamirItem(
    'malfouf_cheese_pastrami',
    'ملفوف جبن بسطرمة',
    'ملفوف',
    190,
    '/assets/menus/pizza-el-tekia/roll-savory.webp',
    'فطير ملفوف محشو بسطرمة بلدي وميكس جبن سايحة.',
    { unitLabel: 'ملفوف' }
  ),
  feteerSamirItem(
    'malfouf_mix_meats',
    'ملفوف ميكس لحوم',
    'ملفوف',
    200,
    '/assets/menus/pizza-el-tekia/roll-savory.webp',
    'فطير ملفوف محشو تشكيلة لحوم مشكلة مع موتزاريلا وزيتون.',
    { isBestSeller: true, unitLabel: 'ملفوف' }
  ),

  // ── سبشيال سمير (4) ──
  feteerSamirItem(
    'special_meshaltet',
    'فطيرة مشلتت (قشطة أو عسل أبيض)',
    'سبشيال سمير',
    150,
    '/assets/menus/pizza-el-tekia/fateer-sweet-classic.webp',
    'فطيرة مشلتت بلدي مورقة بالسمن البلدي تقدم مع قشطة أو عسل أبيض — اختر وسط (M) أو كبير (L).',
    { isBestSeller: true, mealSizes: mlSizes(150, 200) }
  ),
  feteerSamirItem(
    'special_two_flavors',
    'فطيرة صنفين',
    'سبشيال سمير',
    260,
    '/assets/menus/pizza-el-tekia/fateer-meats.webp',
    'فطيرة مقسمة لنصفين بحشوتين مختلفتين من اختيارك — اختر وسط (M) أو كبير (L).',
    { mealSizes: mlSizes(260, 340), mealAddons: SAVORY_FETEER_ADDONS }
  ),
  feteerSamirItem(
    'special_samir_basha',
    'فطيرة سمير باشا',
    'سبشيال سمير',
    250,
    '/assets/menus/pizza-el-tekia/fateer-meats.webp',
    'سبشيال سمير باشا: فراخ + ببروني + رومي مدخن + كيري وموتزاريلا — اختر وسط (M) أو كبير (L).',
    {
      isBestSeller: true,
      mealSizes: mlSizes(250, 330),
      mealAddons: SAVORY_FETEER_ADDONS,
    }
  ),
  feteerSamirItem(
    'special_samir_afandy',
    'فطيرة سمير أفندي',
    'سبشيال سمير',
    250,
    '/assets/menus/pizza-el-tekia/fateer-chicken.webp',
    'سبشيال سمير أفندي: فراخ + بسطرمة + جبنة كيري وموتزاريلا — اختر وسط (M) أو كبير (L).',
    {
      isBestSeller: true,
      mealSizes: mlSizes(250, 330),
      mealAddons: SAVORY_FETEER_ADDONS,
    }
  ),

  // ── إضافات (5) ──
  feteerSamirItem(
    'extra_wesh_sharqy',
    'إضافة وش شرقي',
    'إضافات',
    40,
    '/assets/menus/pizza-el-tekia/fateer-cheese.webp',
    'إضافة وش شرقي غني للفطيرة — اختر مقاس وسط (M: 40 ج.م) أو كبير (L: 70 ج.م).',
    { unitLabel: 'إضافة', mealSizes: mlSizes(40, 70) }
  ),
  feteerSamirItem(
    'extra_wesh_pizza',
    'إضافة وش بيتزا',
    'إضافات',
    30,
    '/assets/menus/pizza-el-tekia/pizza-margherita.webp',
    'إضافة وش بيتزا بالصلصة والموتزاريلا والزيتون — اختر وسط (M: 30 ج.م) أو كبير (L: 60 ج.م).',
    { unitLabel: 'إضافة', mealSizes: mlSizes(30, 60) }
  ),
  feteerSamirItem(
    'extra_kiri',
    'إضافة كيري',
    'إضافات',
    30,
    '/assets/menus/pizza-el-tekia/extras-dips.webp',
    'إضافة جبنة كيري كريمية للفطيرة — اختر وسط (M: 30 ج.م) أو كبير (L: 50 ج.م).',
    { unitLabel: 'إضافة', mealSizes: mlSizes(30, 50) }
  ),
  feteerSamirItem(
    'extra_meats',
    'إضافة لحوم',
    'إضافات',
    40,
    '/assets/menus/pizza-el-tekia/fateer-meats.webp',
    'إضافة حشوة لحوم إضافية للفطيرة — اختر وسط (M: 40 ج.م) أو كبير (L: 70 ج.م).',
    { unitLabel: 'إضافة', mealSizes: mlSizes(40, 70) }
  ),
  feteerSamirItem(
    'extra_cheese',
    'إضافة جبن',
    'إضافات',
    30,
    '/assets/menus/pizza-el-tekia/fateer-cheese.webp',
    'إضافة ميكس جبن إضافي للفطيرة — اختر وسط (M: 30 ج.م) أو كبير (L: 60 ج.م).',
    { unitLabel: 'إضافة', mealSizes: mlSizes(30, 60) }
  ),
];
