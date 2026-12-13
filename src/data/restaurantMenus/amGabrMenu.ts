import { MealAddonOption, MealSizeOption } from '../../types';
import { SeedProductEntry } from '../baseSeedProducts';

const AM_GABR_MERCHANT_ID = 'matrouh-rest-am-gabr';
const AM_GABR_MERCHANT_NAME = 'عم جبر - بتاع الفطير';

const AM_GABR_SAVORY_ADDONS: MealAddonOption[] = [
  { label: 'إضافة جبنة', price: 30 },
  { label: 'إضافة لحوم', price: 50 },
  { label: 'إضافة كيري (M)', price: 30 },
  { label: 'إضافة كيري (L)', price: 60 },
];

function mlSizes(mPrice: number, lPrice: number): MealSizeOption[] {
  return [
    { label: 'وسط (M)', extraPrice: 0 },
    { label: 'كبير (L)', extraPrice: lPrice - mPrice },
  ];
}

function amGabrItem(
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
    id: `am_gabr_${slug}`,
    name,
    description,
    category: 'restaurants_cafes',
    menuCategory,
    merchantId: AM_GABR_MERCHANT_ID,
    merchantShopName: AM_GABR_MERCHANT_NAME,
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
    soldCount: options?.isBestSeller ? 186 : 64,
  };
}

/**
 * Complete active menu for مطعم عم جبر - بتاع الفطير (شارع جامع السنترال بجوار كافيه روقان، مرسى مطروح)
 * 77 verified items across 10 sections with M/L sizes and optional savory add-ons.
 */
export const AM_GABR_MENU_PRODUCTS: SeedProductEntry[] = [
  // ── فطائر عم جبر (5) ──
  amGabrItem(
    'special_two_flavors',
    'فطيرة عم جبر (صنفين من اختيارك)',
    'فطائر عم جبر',
    350,
    '/assets/restaurants/am-gabr-cover.webp',
    'فطيرة مميزة مقسمة صنفين من اختيارك (سجق - مفروم - فراخ - بسطرمة - سوسيس - سلامي).',
    { isBestSeller: true, mealAddons: AM_GABR_SAVORY_ADDONS }
  ),
  amGabrItem(
    'meshaltet_large',
    'مشلتت عم جبر كبير',
    'فطائر عم جبر',
    250,
    '/assets/menus/pizza-el-tekia/fateer-sweet-classic.webp',
    'فطير مشلتت بلدي مورق حجم كبير يقدم مع عسل أسود، عسل أبيض، طحينة، جبنة قديمة، وقشطة بلدي.',
    { isBestSeller: true }
  ),
  amGabrItem(
    'meshaltet_medium',
    'مشلتت عم جبر وسط',
    'فطائر عم جبر',
    170,
    '/assets/menus/pizza-el-tekia/fateer-sweet-classic.webp',
    'فطير مشلتت بلدي مورق حجم وسط يقدم مع عسل أسود، عسل أبيض، طحينة، جبنة قديمة، وقشطة بلدي.',
    { isBestSeller: true }
  ),
  amGabrItem(
    'fetar_am_gabr',
    'فطار عم جبر',
    'فطائر عم جبر',
    40,
    '/assets/menus/pizza-el-tekia/fateer-sweet-classic.webp',
    'وجبة فطار عم جبر: مثلث مشلتت بلدي طازج مع عسل وطحينة وجبنة.',
    { unitLabel: 'وجبة' }
  ),
  amGabrItem(
    'super_family_4',
    'سوبر فاميلي عم جبر (4 أصناف)',
    'فطائر عم جبر',
    550,
    '/assets/menus/pizza-el-tekia/fateer-meats.webp',
    'فطيرة عائلية عملاقة مقسمة 4 أصناف غنية (سجق + فراخ + بسطرمة + مفروم).',
    { isBestSeller: true, mealAddons: AM_GABR_SAVORY_ADDONS }
  ),

  // ── فطائر التنين (رول) (8) ──
  amGabrItem(
    'roll_sujuk',
    'رول سجق',
    'فطائر التنين',
    240,
    '/assets/menus/pizza-el-tekia/roll-savory.webp',
    'فطير رول التنين المقرمش محشو سجق بلدي متبل مع جبنة سايحة.',
    { isBestSeller: true, unitLabel: 'رول' }
  ),
  amGabrItem(
    'roll_minced',
    'رول مفروم',
    'فطائر التنين',
    240,
    '/assets/menus/pizza-el-tekia/roll-savory.webp',
    'فطير رول التنين محشو لحم مفروم بلدي معصج وموتزاريلا.',
    { unitLabel: 'رول' }
  ),
  amGabrItem(
    'roll_pastrami',
    'رول بسطرمة',
    'فطائر التنين',
    250,
    '/assets/menus/pizza-el-tekia/roll-savory.webp',
    'فطير رول التنين محشو بسطرمة بلدي مع جبنة رومي وموتزاريلا.',
    { unitLabel: 'رول' }
  ),
  amGabrItem(
    'roll_sausage',
    'رول سوسيس',
    'فطائر التنين',
    240,
    '/assets/menus/pizza-el-tekia/roll-savory.webp',
    'فطير رول التنين محشو شرائح سوسيس مع فلفل وزيتون وجبنة سايحة.',
    { unitLabel: 'رول' }
  ),
  amGabrItem(
    'roll_chicken',
    'رول فراخ',
    'فطائر التنين',
    250,
    '/assets/menus/pizza-el-tekia/roll-savory.webp',
    'فطير رول التنين محشو قطع دجاج متبلة مع موتزاريلا وصوص.',
    { isBestSeller: true, unitLabel: 'رول' }
  ),
  amGabrItem(
    'roll_mix_cheese',
    'رول ميكس جبن',
    'فطائر التنين',
    280,
    '/assets/menus/pizza-el-tekia/roll-savory.webp',
    'فطير رول التنين محشو تشكيلة جبن سايحة غنية (موتزاريلا، شيدر، رومي، كيري).',
    { unitLabel: 'رول' }
  ),
  amGabrItem(
    'roll_mix_meats',
    'رول ميكس لحوم',
    'فطائر التنين',
    280,
    '/assets/menus/pizza-el-tekia/roll-savory.webp',
    'فطير رول التنين محشو ميكس لحوم مشكلة مع موتزاريلا وزيتون.',
    { isBestSeller: true, unitLabel: 'رول' }
  ),
  amGabrItem(
    'roll_mix_chicken',
    'رول ميكس فراخ',
    'فطائر التنين',
    280,
    '/assets/menus/pizza-el-tekia/roll-savory.webp',
    'فطير رول التنين محشو ميكس فراخ (شاورما، كرسبي، مدخن) وجبنة سايحة.',
    { unitLabel: 'رول' }
  ),

  // ── فطائر اللحوم (13) ──
  amGabrItem(
    'meat_vegetables',
    'فطيرة خضروات',
    'فطائر اللحوم',
    170,
    '/assets/menus/pizza-el-tekia/pizza-margherita.webp',
    'فطيرة خضروات مشكلة طازجة مع جبنة موتزاريلا — اختر وسط (M) أو كبير (L).',
    { mealSizes: mlSizes(170, 260), mealAddons: AM_GABR_SAVORY_ADDONS }
  ),
  amGabrItem(
    'meat_sujuk',
    'فطيرة سجق',
    'فطائر اللحوم',
    220,
    '/assets/menus/pizza-el-tekia/fateer-meats.webp',
    'فطيرة سجق بلدي متبل مع طماطم وفلفل وزيتون وجبنة — اختر وسط (M) أو كبير (L).',
    { isBestSeller: true, mealSizes: mlSizes(220, 310), mealAddons: AM_GABR_SAVORY_ADDONS }
  ),
  amGabrItem(
    'meat_minced',
    'فطيرة مفروم',
    'فطائر اللحوم',
    220,
    '/assets/menus/pizza-el-tekia/pizza-minced-beef.webp',
    'فطيرة لحم مفروم بلدي معصج بالبهارات وجبنة — اختر وسط (M) أو كبير (L).',
    { mealSizes: mlSizes(220, 310), mealAddons: AM_GABR_SAVORY_ADDONS }
  ),
  amGabrItem(
    'meat_pastrami',
    'فطيرة بسطرمة',
    'فطائر اللحوم',
    230,
    '/assets/menus/pizza-milano/pizza-pastrami.webp',
    'فطيرة بسطرمة بلدي مع فلفل وزيتون وجبنة سايحة — اختر وسط (M) أو كبير (L).',
    { isBestSeller: true, mealSizes: mlSizes(230, 320), mealAddons: AM_GABR_SAVORY_ADDONS }
  ),
  amGabrItem(
    'meat_sausage',
    'فطيرة سوسيس',
    'فطائر اللحوم',
    220,
    '/assets/menus/pizza-el-tekia/pizza-hotdog.webp',
    'فطيرة سوسيس مع خضروات وموتزاريلا — اختر وسط (M) أو كبير (L).',
    { mealSizes: mlSizes(220, 310), mealAddons: AM_GABR_SAVORY_ADDONS }
  ),
  amGabrItem(
    'meat_pepperoni',
    'فطيرة بيبروني',
    'فطائر اللحوم',
    220,
    '/assets/menus/pizza-milano/forno-salami.webp',
    'فطيرة شرائح بيبروني بقري مع موتزاريلا وزيتون — اختر وسط (M) أو كبير (L).',
    { mealSizes: mlSizes(220, 310), mealAddons: AM_GABR_SAVORY_ADDONS }
  ),
  amGabrItem(
    'meat_sujuk_cheese',
    'فطيرة سجق جبن',
    'فطائر اللحوم',
    270,
    '/assets/menus/pizza-el-tekia/fateer-meats.webp',
    'فطيرة سجق بلدي مع طبقة غنية من ميكس الجبن السايحة — اختر وسط (M) أو كبير (L).',
    { mealSizes: mlSizes(270, 370), mealAddons: AM_GABR_SAVORY_ADDONS }
  ),
  amGabrItem(
    'meat_sujuk_kiri',
    'فطيرة سجق كيري',
    'فطائر اللحوم',
    250,
    '/assets/menus/pizza-el-tekia/fateer-meats.webp',
    'فطيرة سجق بلدي غنية بجبنة كيري الكريمية — اختر وسط (M) أو كبير (L).',
    { mealSizes: mlSizes(250, 350), mealAddons: AM_GABR_SAVORY_ADDONS }
  ),
  amGabrItem(
    'meat_pastrami_cheese',
    'فطيرة بسطرمة جبن',
    'فطائر اللحوم',
    280,
    '/assets/menus/pizza-milano/pizza-pastrami.webp',
    'فطيرة بسطرمة بلدي مع ميكس جبن سايحة — اختر وسط (M) أو كبير (L).',
    { mealSizes: mlSizes(280, 380), mealAddons: AM_GABR_SAVORY_ADDONS }
  ),
  amGabrItem(
    'meat_pastrami_kiri',
    'فطيرة بسطرمة كيري',
    'فطائر اللحوم',
    260,
    '/assets/menus/pizza-milano/pizza-pastrami.webp',
    'فطيرة بسطرمة بلدي مع جبنة كيري الكريمية — اختر وسط (M) أو كبير (L).',
    { mealSizes: mlSizes(260, 360), mealAddons: AM_GABR_SAVORY_ADDONS }
  ),
  amGabrItem(
    'meat_sujuk_ranch',
    'فطيرة سجق رانش',
    'فطائر اللحوم',
    250,
    '/assets/menus/pizza-el-tekia/fateer-meats.webp',
    'فطيرة سجق بلدي بصوص الرانش الكريمي والموتزاريلا — اختر وسط (M) أو كبير (L).',
    { mealSizes: mlSizes(250, 370), mealAddons: AM_GABR_SAVORY_ADDONS }
  ),
  amGabrItem(
    'meat_sujuk_pastrami_kiri',
    'فطيرة سجق بسطرمة كيري',
    'فطائر اللحوم',
    280,
    '/assets/menus/pizza-el-tekia/fateer-meats.webp',
    'فطيرة التوليفة المميزة: سجق + بسطرمة + جبنة كيري — اختر وسط (M) أو كبير (L).',
    { isBestSeller: true, mealSizes: mlSizes(280, 380), mealAddons: AM_GABR_SAVORY_ADDONS }
  ),
  amGabrItem(
    'meat_mushroom',
    'فطيرة مشروم',
    'فطائر اللحوم',
    210,
    '/assets/menus/pizza-el-tekia/pizza-mushroom.webp',
    'فطيرة شرائح مشروم طازج مع جبنة موتزاريلا وزيتون — اختر وسط (M) أو كبير (L).',
    { mealSizes: mlSizes(210, 300), mealAddons: AM_GABR_SAVORY_ADDONS }
  ),

  // ── فطائر الفراخ (8) ──
  amGabrItem(
    'chicken_classic',
    'فطيرة فراخ',
    'فطائر الفراخ',
    230,
    '/assets/menus/pizza-el-tekia/fateer-chicken.webp',
    'فطيرة قطع دجاج متبلة مع فلفل وزيتون وموتزاريلا — اختر وسط (M) أو كبير (L).',
    { isBestSeller: true, mealSizes: mlSizes(230, 320), mealAddons: AM_GABR_SAVORY_ADDONS }
  ),
  amGabrItem(
    'chicken_bbq',
    'فطيرة فراخ باربيكيو',
    'فطائر الفراخ',
    260,
    '/assets/menus/pizza-milano/pizza-chicken-bbq.webp',
    'فطيرة قطع دجاج بصوص الباربكيو المدخن والجبنة السايحة — اختر وسط (M) أو كبير (L).',
    { mealSizes: mlSizes(260, 360), mealAddons: AM_GABR_SAVORY_ADDONS }
  ),
  amGabrItem(
    'chicken_ranch',
    'فطيرة فراخ رانش',
    'فطائر الفراخ',
    260,
    '/assets/menus/pizza-milano/pizza-chicken-ranch.webp',
    'فطيرة قطع دجاج غنية بصوص الرانش الكريمي والموتزاريلا — اختر وسط (M) أو كبير (L).',
    { isBestSeller: true, mealSizes: mlSizes(260, 360), mealAddons: AM_GABR_SAVORY_ADDONS }
  ),
  amGabrItem(
    'chicken_zinger',
    'فطيرة زنجر',
    'فطائر الفراخ',
    250,
    '/assets/menus/pizza-el-tekia/fateer-chicken.webp',
    'فطيرة دجاج زنجر مقرمش سبايسي مع موتزاريلا — اختر وسط (M) أو كبير (L).',
    { mealSizes: mlSizes(250, 340), mealAddons: AM_GABR_SAVORY_ADDONS }
  ),
  amGabrItem(
    'chicken_crispy',
    'فطيرة كرسبي',
    'فطائر الفراخ',
    250,
    '/assets/menus/pizza-el-tekia/fateer-chicken.webp',
    'فطيرة دجاج كرسبي ذهبي مقرمش مع جبنة سايحة — اختر وسط (M) أو كبير (L).',
    { mealSizes: mlSizes(250, 340), mealAddons: AM_GABR_SAVORY_ADDONS }
  ),
  amGabrItem(
    'chicken_cordon_bleu',
    'فطيرة كوردن بلو',
    'فطائر الفراخ',
    280,
    '/assets/menus/pizza-el-tekia/fateer-chicken.webp',
    'فطيرة دجاج كوردن بلو مع رومي مدخن وجبنة شيدر وموتزاريلا — اختر وسط (M) أو كبير (L).',
    { mealSizes: mlSizes(280, 380), mealAddons: AM_GABR_SAVORY_ADDONS }
  ),
  amGabrItem(
    'chicken_cheese',
    'فطيرة جبن فراخ',
    'فطائر الفراخ',
    280,
    '/assets/menus/pizza-el-tekia/fateer-cheese.webp',
    'فطيرة قطع فراخ متبلة غارقة في ميكس الجبن السايحة — اختر وسط (M) أو كبير (L).',
    { mealSizes: mlSizes(280, 380), mealAddons: AM_GABR_SAVORY_ADDONS }
  ),
  amGabrItem(
    'chicken_fajita',
    'فطيرة فاهيتا',
    'فطائر الفراخ',
    250,
    '/assets/menus/pizza-el-tekia/fateer-chicken.webp',
    'فطيرة فاهيتا دجاج بالفلفل الألوان والبصل والبهارات — اختر وسط (M) أو كبير (L).',
    { mealSizes: mlSizes(250, 340), mealAddons: AM_GABR_SAVORY_ADDONS }
  ),

  // ── فطائر شرقي وش بيتزا (11) ──
  amGabrItem(
    'pizza_top_sujuk',
    'فطيرة سجق وش بيتزا',
    'فطائر شرقي وش بيتزا',
    250,
    '/assets/menus/pizza-el-tekia/pizza-sausage.webp',
    'فطيرة شرقي سجق بلدي مغطاة بوش بيتزا بالموتزاريلا والزيتون — اختر وسط (M) أو كبير (L).',
    { isBestSeller: true, mealSizes: mlSizes(250, 370), mealAddons: AM_GABR_SAVORY_ADDONS }
  ),
  amGabrItem(
    'pizza_top_minced',
    'فطيرة مفروم وش بيتزا',
    'فطائر شرقي وش بيتزا',
    250,
    '/assets/menus/pizza-el-tekia/pizza-minced-beef.webp',
    'فطيرة شرقي مفروم بلدي بوش بيتزا وموتزاريلا — اختر وسط (M) أو كبير (L).',
    { mealSizes: mlSizes(250, 370), mealAddons: AM_GABR_SAVORY_ADDONS }
  ),
  amGabrItem(
    'pizza_top_sausage',
    'فطيرة سوسيس وش بيتزا',
    'فطائر شرقي وش بيتزا',
    250,
    '/assets/menus/pizza-el-tekia/pizza-hotdog.webp',
    'فطيرة شرقي سوسيس بوش بيتزا ساخن — اختر وسط (M) أو كبير (L).',
    { mealSizes: mlSizes(250, 370), mealAddons: AM_GABR_SAVORY_ADDONS }
  ),
  amGabrItem(
    'pizza_top_pastrami',
    'فطيرة بسطرمة وش بيتزا',
    'فطائر شرقي وش بيتزا',
    260,
    '/assets/menus/pizza-milano/pizza-pastrami.webp',
    'فطيرة شرقي بسطرمة بلدي بوش بيتزا وموتزاريلا — اختر وسط (M) أو كبير (L).',
    { mealSizes: mlSizes(260, 380), mealAddons: AM_GABR_SAVORY_ADDONS }
  ),
  amGabrItem(
    'pizza_top_chicken',
    'فطيرة فراخ وش بيتزا',
    'فطائر شرقي وش بيتزا',
    260,
    '/assets/menus/pizza-el-tekia/pizza-chicken.webp',
    'فطيرة شرقي فراخ بوش بيتزا بالموتزاريلا والفلفل والزيتون — اختر وسط (M) أو كبير (L).',
    { mealSizes: mlSizes(260, 380), mealAddons: AM_GABR_SAVORY_ADDONS }
  ),
  amGabrItem(
    'pizza_top_chicken_ranch',
    'فطيرة فراخ رانش وش بيتزا',
    'فطائر شرقي وش بيتزا',
    290,
    '/assets/menus/pizza-milano/pizza-chicken-ranch.webp',
    'فطيرة شرقي فراخ بصوص الرانش ووش بيتزا غني — اختر وسط (M) أو كبير (L).',
    { isBestSeller: true, mealSizes: mlSizes(290, 420), mealAddons: AM_GABR_SAVORY_ADDONS }
  ),
  amGabrItem(
    'pizza_top_mix_cheese',
    'فطيرة ميكس جبن وش بيتزا',
    'فطائر شرقي وش بيتزا',
    280,
    '/assets/menus/pizza-el-tekia/pizza-mix-cheese.webp',
    'فطيرة شرقي ميكس جبن مغطاة بوش بيتزا سايح — اختر وسط (M) أو كبير (L).',
    { mealSizes: mlSizes(280, 410), mealAddons: AM_GABR_SAVORY_ADDONS }
  ),
  amGabrItem(
    'pizza_top_mix_meats',
    'فطيرة ميكس لحوم وش بيتزا',
    'فطائر شرقي وش بيتزا',
    280,
    '/assets/menus/pizza-el-tekia/pizza-meats.webp',
    'فطيرة شرقي ميكس لحوم مغطاة بوش بيتزا بالموتزاريلا — اختر وسط (M) أو كبير (L).',
    { isBestSeller: true, mealSizes: mlSizes(280, 410), mealAddons: AM_GABR_SAVORY_ADDONS }
  ),
  amGabrItem(
    'pizza_top_mix_chicken',
    'فطيرة ميكس فراخ وش بيتزا',
    'فطائر شرقي وش بيتزا',
    280,
    '/assets/menus/pizza-el-tekia/pizza-chicken.webp',
    'فطيرة شرقي ميكس فراخ مع وش بيتزا غني — اختر وسط (M) أو كبير (L).',
    { mealSizes: mlSizes(280, 410), mealAddons: AM_GABR_SAVORY_ADDONS }
  ),
  amGabrItem(
    'pizza_top_sujuk_kiri',
    'فطيرة سجق كيري وش بيتزا',
    'فطائر شرقي وش بيتزا',
    280,
    '/assets/menus/pizza-el-tekia/pizza-sausage.webp',
    'فطيرة شرقي سجق وجبنة كيري مغطاة بوش بيتزا — اختر وسط (M) أو كبير (L).',
    { mealSizes: mlSizes(280, 410), mealAddons: AM_GABR_SAVORY_ADDONS }
  ),
  amGabrItem(
    'pizza_top_pastrami_kiri',
    'فطيرة بسطرمة كيري وش بيتزا',
    'فطائر شرقي وش بيتزا',
    290,
    '/assets/menus/pizza-milano/pizza-pastrami.webp',
    'فطيرة شرقي بسطرمة وجبنة كيري مغطاة بوش بيتزا — اختر وسط (M) أو كبير (L).',
    { mealSizes: mlSizes(290, 420), mealAddons: AM_GABR_SAVORY_ADDONS }
  ),

  // ── فطائر فواكه البحر (6) ──
  amGabrItem(
    'seafood_shrimp',
    'فطيرة جمبري',
    'فطائر فواكه البحر',
    400,
    '/assets/menus/pizza-el-tekia/fateer-seafood.webp',
    'فطيرة جمبري بلدي متبل مع فلفل وزيتون وموتزاريلا — اختر وسط (M) أو كبير (L).',
    { isBestSeller: true, mealSizes: mlSizes(400, 500), mealAddons: AM_GABR_SAVORY_ADDONS }
  ),
  amGabrItem(
    'seafood_shrimp_ranch',
    'فطيرة جمبري رانش',
    'فطائر فواكه البحر',
    430,
    '/assets/menus/pizza-el-tekia/fateer-seafood.webp',
    'فطيرة جمبري بصوص الرانش الكريمي والجبنة السايحة — اختر وسط (M) أو كبير (L).',
    { mealSizes: mlSizes(430, 530), mealAddons: AM_GABR_SAVORY_ADDONS }
  ),
  amGabrItem(
    'seafood_calamari',
    'فطيرة كاليماري',
    'فطائر فواكه البحر',
    350,
    '/assets/menus/pizza-el-tekia/fateer-seafood.webp',
    'فطيرة كاليماري متبل طازج مع فلفل وزيتون وموتزاريلا — اختر وسط (M) أو كبير (L).',
    { mealSizes: mlSizes(350, 400), mealAddons: AM_GABR_SAVORY_ADDONS }
  ),
  amGabrItem(
    'seafood_tuna',
    'فطيرة تونة',
    'فطائر فواكه البحر',
    280,
    '/assets/menus/pizza-milano/pizza-tuna.webp',
    'فطيرة تونة قطع مع بصل وفلفل وزيتون وجبنة موتزاريلا — اختر وسط (M) أو كبير (L).',
    { mealSizes: mlSizes(280, 350), mealAddons: AM_GABR_SAVORY_ADDONS }
  ),
  amGabrItem(
    'seafood_mix',
    'فطيرة سي فود',
    'فطائر فواكه البحر',
    450,
    '/assets/menus/pizza-el-tekia/fateer-seafood.webp',
    'فطيرة مأكولات بحرية فاخرة (جمبري، كاليماري، كابوريا) وموتزاريلا — اختر وسط (M) أو كبير (L).',
    { isBestSeller: true, mealSizes: mlSizes(450, 550), mealAddons: AM_GABR_SAVORY_ADDONS }
  ),
  amGabrItem(
    'seafood_ranch',
    'فطيرة سي فود رانش',
    'فطائر فواكه البحر',
    480,
    '/assets/menus/pizza-el-tekia/fateer-seafood.webp',
    'فطيرة سي فود مشكل بصوص الرانش الكريمي والموتزاريلا — اختر وسط (M) أو كبير (L).',
    { mealSizes: mlSizes(480, 580), mealAddons: AM_GABR_SAVORY_ADDONS }
  ),

  // ── فطائر ميكسات (3) ──
  amGabrItem(
    'mix_meats',
    'فطيرة ميكس لحوم',
    'فطائر ميكسات',
    250,
    '/assets/menus/pizza-el-tekia/fateer-meats.webp',
    'فطيرة تشكيلة لحوم (سجق، بسطرمة، مفروم، سوسيس) مع موتزاريلا — اختر وسط (M) أو كبير (L).',
    { isBestSeller: true, mealSizes: mlSizes(250, 350), mealAddons: AM_GABR_SAVORY_ADDONS }
  ),
  amGabrItem(
    'mix_cheese',
    'فطيرة ميكس جبن',
    'فطائر ميكسات',
    250,
    '/assets/menus/pizza-el-tekia/fateer-cheese.webp',
    'فطيرة ميكس جبن (موتزاريلا، شيدر، رومي، كيري) — اختر وسط (M) أو كبير (L).',
    { mealSizes: mlSizes(250, 350), mealAddons: AM_GABR_SAVORY_ADDONS }
  ),
  amGabrItem(
    'mix_chicken',
    'فطيرة ميكس فراخ',
    'فطائر ميكسات',
    250,
    '/assets/menus/pizza-el-tekia/fateer-chicken.webp',
    'فطيرة ميكس فراخ متنوعة مع فلفل وزيتون وموتزاريلا — اختر وسط (M) أو كبير (L).',
    { mealSizes: mlSizes(250, 350), mealAddons: AM_GABR_SAVORY_ADDONS }
  ),

  // ── فطائر الحلو (15) ──
  amGabrItem(
    'sweet_boghacha',
    'فطيرة بغاشة سكر ولبن',
    'فطائر الحلو',
    90,
    '/assets/menus/pizza-el-tekia/fateer-sweet-classic.webp',
    'فطيرة بغاشة مورقة مقرمشة بالسكر البودرة واللبن الدافئ.',
    { isBestSeller: true }
  ),
  amGabrItem(
    'sweet_custard',
    'فطيرة كاستر',
    'فطائر الحلو',
    100,
    '/assets/menus/pizza-el-tekia/fateer-sweet-classic.webp',
    'فطيرة حلوة محشوة كريمة الكاسترد والسكر البودرة.'
  ),
  amGabrItem(
    'sweet_coconut_raisins',
    'فطيرة جوز هند وزبيب',
    'فطائر الحلو',
    140,
    '/assets/menus/pizza-el-tekia/fateer-sweet-classic.webp',
    'فطيرة حلوة غنية بجوز الهند والزبيب والسكر البودرة واللبن.'
  ),
  amGabrItem(
    'sweet_qishta_honey',
    'فطيرة قشطة وعسل',
    'فطائر الحلو',
    160,
    '/assets/menus/pizza-el-tekia/fateer-sweet-classic.webp',
    'فطيرة مورقة ساخنة بالقشطة البلدي الطازجة والعسل الأبيض.'
  ),
  amGabrItem(
    'sweet_basbousa_qishta',
    'فطيرة بسبوسة قشطة',
    'فطائر الحلو',
    180,
    '/assets/menus/pizza-el-tekia/fateer-sweet-classic.webp',
    'فطيرة شرقية فاخرة محشوة بسبوسة مرملة وقشطة بلدي.'
  ),
  amGabrItem(
    'sweet_nutella',
    'فطيرة نوتيلا',
    'فطائر الحلو',
    160,
    '/assets/menus/pizza-el-tekia/fateer-sweet-choco.webp',
    'فطيرة حلوة ساخنة مغطاة بطبقة غنية من شوكولاتة النوتيلا.',
    { isBestSeller: true }
  ),
  amGabrItem(
    'sweet_nutella_hazelnut',
    'فطيرة نوتيلا بندق',
    'فطائر الحلو',
    180,
    '/assets/menus/pizza-el-tekia/fateer-sweet-choco.webp',
    'فطيرة نوتيلا فاخرة مرشوشة بالبندق المحمص المجروش.'
  ),
  amGabrItem(
    'sweet_nutella_banana',
    'فطيرة نوتيلا موز',
    'فطائر الحلو',
    180,
    '/assets/menus/pizza-el-tekia/fateer-sweet-choco.webp',
    'فطيرة نوتيلا سايحة مع شرائح الموز الطازج.'
  ),
  amGabrItem(
    'sweet_lotus',
    'فطيرة لوتس',
    'فطائر الحلو',
    190,
    '/assets/menus/pizza-el-tekia/fateer-sweet-choco.webp',
    'فطيرة حلوة بزبدة اللوتس وبسكويت اللوتس المطحون.'
  ),
  amGabrItem(
    'sweet_pistachio',
    'فطيرة بيستاشيو فسدق',
    'فطائر الحلو',
    220,
    '/assets/menus/pizza-el-tekia/fateer-sweet-choco.webp',
    'فطيرة حلوة بكريمة البيستاشيو الغنية وحبات الفسدق المجروش.',
    { isBestSeller: true }
  ),
  amGabrItem(
    'sweet_oreo_nutella',
    'فطيرة أوريو نوتيلا',
    'فطائر الحلو',
    180,
    '/assets/menus/pizza-el-tekia/fateer-sweet-choco.webp',
    'فطيرة نوتيلا مقرمشة بقطع بسكويت الأوريو.'
  ),
  amGabrItem(
    'sweet_dates_qishta',
    'فطيرة تمر بالقشطة',
    'فطائر الحلو',
    200,
    '/assets/menus/pizza-el-tekia/fateer-sweet-classic.webp',
    'فطيرة شرقية مميزة محشوة تمر طري وقشطة بلدي طازجة.'
  ),
  amGabrItem(
    'sweet_hot_cider',
    'فطيرة هوت سيدر',
    'فطائر الحلو',
    190,
    '/assets/menus/pizza-el-tekia/fateer-sweet-classic.webp',
    'فطيرة حلوة دافئة بنكهة التفاح والقرفة والهوت سيدر المميزة.'
  ),
  amGabrItem(
    'sweet_am_gabr_fourseason',
    'فطيرة عم جبر (فورسيزون)',
    'فطائر الحلو',
    240,
    '/assets/menus/pizza-el-tekia/fateer-sweet-choco.webp',
    'فطيرة عم جبر الحلوة أربع أرباع بأفخم أربعة صوصات حلوة.',
    { isBestSeller: true }
  ),
  amGabrItem(
    'sweet_dubai',
    'فطيرة دبي',
    'فطائر الحلو',
    240,
    '/assets/menus/pizza-el-tekia/fateer-sweet-choco.webp',
    'فطيرة دبي المحشوة كنافة محمصة وكريمة بيستاشيو وشوكولاتة فاخرة.',
    { isBestSeller: true }
  ),

  // ── مقبلات (5) ──
  amGabrItem(
    'fries_small',
    'باكت بطاطس صغير',
    'مقبلات',
    30,
    '/assets/menus/shawarma-masri/fries.webp',
    'باكت بطاطس محمرة ذهبية مقرمشة حجم صغير.',
    { unitLabel: 'باكت' }
  ),
  amGabrItem(
    'fries_large',
    'باكت بطاطس كبير',
    'مقبلات',
    45,
    '/assets/menus/shawarma-masri/fries.webp',
    'باكت بطاطس محمرة ذهبية مقرمشة حجم كبير.',
    { unitLabel: 'باكت' }
  ),
  amGabrItem(
    'fries_cheese',
    'باكت بطاطس جبنة',
    'مقبلات',
    60,
    '/assets/menus/pizza-el-tekia/cheese-fries.webp',
    'باكت بطاطس محمرة غارقة في صوص الجبنة الشيدر السايحة.',
    { unitLabel: 'باكت' }
  ),
  amGabrItem(
    'fries_jalapeno',
    'باكت بطاطس هالبينو',
    'مقبلات',
    70,
    '/assets/menus/pizza-el-tekia/cheese-fries.webp',
    'باكت بطاطس بصوص الجبنة وشرائح الهالبينو الحار.',
    { unitLabel: 'باكت' }
  ),
  amGabrItem(
    'fries_crispy',
    'باكت بطاطس كرسبي',
    'مقبلات',
    85,
    '/assets/menus/pizza-el-tekia/cheese-fries.webp',
    'باكت بطاطس مع قطع دجاج كرسبي وصوص جبنة.',
    { isBestSeller: true, unitLabel: 'باكت' }
  ),

  // ── الإضافات (3) ──
  amGabrItem(
    'extra_cheese',
    'إضافة جبنة',
    'الإضافات',
    30,
    '/assets/menus/pizza-el-tekia/fateer-cheese.webp',
    'إضافة جبنة سايحة إضافية على الفطيرة.',
    { unitLabel: 'إضافة' }
  ),
  amGabrItem(
    'extra_meats',
    'إضافة لحوم',
    'الإضافات',
    50,
    '/assets/menus/pizza-el-tekia/fateer-meats.webp',
    'إضافة حشوة لحوم إضافية على الفطيرة.',
    { unitLabel: 'إضافة' }
  ),
  amGabrItem(
    'extra_kiri',
    'إضافة كيري',
    'الإضافات',
    30,
    '/assets/menus/pizza-el-tekia/extras-dips.webp',
    'إضافة جبنة كيري الكريمية — اختر وسط (M: 30 ج.م) أو كبير (L: 60 ج.م).',
    { unitLabel: 'إضافة', mealSizes: mlSizes(30, 60) }
  ),
];
