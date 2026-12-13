import { MealSizeOption } from '../../types';
import { SeedProductEntry } from '../baseSeedProducts';

const TABOULA_MERCHANT_ID = 'matrouh-rest-taboula';
const TABOULA_MERCHANT_NAME = 'تبولة';

function taboulaItem(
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
  }
): SeedProductEntry {
  return {
    id: `taboula_${slug}`,
    name,
    description,
    category: 'restaurants_cafes',
    menuCategory,
    merchantId: TABOULA_MERCHANT_ID,
    merchantShopName: TABOULA_MERCHANT_NAME,
    basePrice,
    costPrice: Math.round(basePrice * 0.72),
    stock: 75,
    unitLabel: options?.unitLabel ?? 'قطعة',
    imageUrl,
    isBestSeller: Boolean(options?.isBestSeller),
    isOnOffer: false,
    mealSizes: options?.mealSizes,
    active: true,
    soldCount: options?.isBestSeller ? 178 : 58,
  };
}

/**
 * Complete active menu for مطعم تبولة (شارع التحرير، مرسى مطروح)
 * 195 verified items across 9 sections with weight options on grills/shawarma/mombar/mahashi
 * and 100% Sanad-native editorial photography.
 */
export const TABOULA_MENU_PRODUCTS: SeedProductEntry[] = [
  // ── الكريب الحادق (31) ──
  taboulaItem(
    'crepe_mix_cheese_pastrami',
    'كريب مشكل جبن بسطرمة',
    'الكريب الحادق',
    170,
    '/assets/menus/pizza-el-tekia/crepe-pastrami.webp',
    'كريب مقرمش محشو تشكيلة جبن سايحة مع شرائح بسطرمة بلدي وفلفل وزيتون.',
    { isBestSeller: true, unitLabel: 'كريب' }
  ),
  taboulaItem(
    'crepe_fries_mozzarella',
    'كريب بطاطس موتزريلا',
    'الكريب الحادق',
    80,
    '/assets/menus/pizza-el-tekia/crepe-fries.webp',
    'كريب بطاطس محمرة مقرمشة مع طبقة جبنة موتزاريلا سايحة وصوص.',
    { unitLabel: 'كريب' }
  ),
  taboulaItem(
    'crepe_mushroom',
    'كريب مشروم',
    'الكريب الحادق',
    130,
    '/assets/menus/pizza-el-tekia/crepe-mozzarella.webp',
    'كريب محشو مشروم متشوح بالزبدة مع موتزاريلا وفلفل ألوان.',
    { unitLabel: 'كريب' }
  ),
  taboulaItem(
    'crepe_chicken_shawarma',
    'كريب شاورما فراخ',
    'الكريب الحادق',
    130,
    '/assets/menus/pizza-el-tekia/crepe-chicken.webp',
    'كريب شاورما فراخ سوري متبلة مع ثومية وبطاطس وموتزاريلا.',
    { isBestSeller: true, unitLabel: 'كريب' }
  ),
  taboulaItem(
    'crepe_chicken',
    'كريب فراخ',
    'الكريب الحادق',
    130,
    '/assets/menus/pizza-el-tekia/crepe-chicken.webp',
    'كريب قطع دجاج مشوية متبلة مع موتزاريلا وصوص.',
    { unitLabel: 'كريب' }
  ),
  taboulaItem(
    'crepe_shish_tawook',
    'كريب شيش طاووق',
    'الكريب الحادق',
    130,
    '/assets/menus/pizza-el-tekia/crepe-chicken.webp',
    'كريب شيش طاووق مشوي على الفحم مع ثومية وفلفل وموتزاريلا.',
    { unitLabel: 'كريب' }
  ),
  taboulaItem(
    'crepe_pane',
    'كريب بانية',
    'الكريب الحادق',
    130,
    '/assets/menus/pizza-el-tekia/crepe-chicken.webp',
    'كريب شرائح دجاج بانية ذهبية مقرمشة مع بطاطس وموتزاريلا.',
    { unitLabel: 'كريب' }
  ),
  taboulaItem(
    'crepe_chicken_fajita',
    'كريب فاهيتا فراخ',
    'الكريب الحادق',
    130,
    '/assets/menus/pizza-el-tekia/crepe-chicken.webp',
    'كريب فاهيتا دجاج بالفلفل الألوان والبصل والبهارات والموتزاريلا.',
    { unitLabel: 'كريب' }
  ),
  taboulaItem(
    'crepe_strips',
    'كريب إستربس',
    'الكريب الحادق',
    140,
    '/assets/menus/pizza-el-tekia/crepe-zinger.webp',
    'كريب قطع دجاج إستربس مقرمشة مع بطاطس وموتزاريلا وصوص.',
    { isBestSeller: true, unitLabel: 'كريب' }
  ),
  taboulaItem(
    'crepe_zinger',
    'كريب زنجر',
    'الكريب الحادق',
    140,
    '/assets/menus/pizza-el-tekia/crepe-zinger.webp',
    'كريب دجاج زنجر حار مقرمش مع جبنة سايحة وصوص.',
    { unitLabel: 'كريب' }
  ),
  taboulaItem(
    'crepe_crispy',
    'كريب كريسبي',
    'الكريب الحادق',
    140,
    '/assets/menus/pizza-el-tekia/crepe-zinger.webp',
    'كريب دجاج كريسبي مقرمش مع بطاطس وجبنة موتزاريلا.',
    { unitLabel: 'كريب' }
  ),
  taboulaItem(
    'crepe_mix_chicken',
    'كريب مشكل فراخ',
    'الكريب الحادق',
    180,
    '/assets/menus/pizza-el-tekia/crepe-zinger.webp',
    'كريب غني بتشكيلة فراخ (شاورما، كريسبي، شيش، فاهيتا) وموتزاريلا.',
    { isBestSeller: true, unitLabel: 'كريب' }
  ),
  taboulaItem(
    'crepe_sujuk',
    'كريب سجق',
    'الكريب الحادق',
    120,
    '/assets/menus/pizza-el-tekia/crepe-sausage.webp',
    'كريب محشو سجق بلدي متبل مع طماطم وفلفل وموتزاريلا.',
    { unitLabel: 'كريب' }
  ),
  taboulaItem(
    'crepe_minced',
    'كريب مفروم',
    'الكريب الحادق',
    120,
    '/assets/menus/pizza-el-tekia/crepe-meats.webp',
    'كريب محشو لحم مفروم بلدي معصج وموتزاريلا.',
    { unitLabel: 'كريب' }
  ),
  taboulaItem(
    'crepe_pastrami',
    'كريب بسطرمة',
    'الكريب الحادق',
    150,
    '/assets/menus/pizza-el-tekia/crepe-pastrami.webp',
    'كريب بسطرمة بلدي مع موتزاريلا وفلفل وزيتون.',
    { unitLabel: 'كريب' }
  ),
  taboulaItem(
    'crepe_mix_meats',
    'كريب مشكل لحوم',
    'الكريب الحادق',
    170,
    '/assets/menus/pizza-el-tekia/crepe-meats.webp',
    'كريب تشكيلة لحوم مشكلة (سجق، بسطرمة، مفروم، سوسيس) وموتزاريلا.',
    { isBestSeller: true, unitLabel: 'كريب' }
  ),
  taboulaItem(
    'crepe_burger',
    'كريب برجر',
    'الكريب الحادق',
    160,
    '/assets/menus/pizza-el-tekia/crepe-burger.webp',
    'كريب محشو برجر لحم مشوي مع بطاطس وموتزاريلا وصوص.',
    { unitLabel: 'كريب' }
  ),
  taboulaItem(
    'crepe_sausage',
    'كريب سوسيس',
    'الكريب الحادق',
    130,
    '/assets/menus/pizza-el-tekia/crepe-hotdog.webp',
    'كريب شرائح سوسيس مع بطاطس وجبنة موتزاريلا.',
    { unitLabel: 'كريب' }
  ),
  taboulaItem(
    'crepe_liver',
    'كريب كبدة',
    'الكريب الحادق',
    120,
    '/assets/menus/pizza-el-tekia/crepe-meats.webp',
    'كريب كبدة إسكندراني متبلة بالفلفل والثوم مع موتزاريلا.',
    { unitLabel: 'كريب' }
  ),
  taboulaItem(
    'crepe_kofta',
    'كريب كفتة بلدي',
    'الكريب الحادق',
    160,
    '/assets/menus/pizza-el-tekia/crepe-meats.webp',
    'كريب كفتة بلدي مشوية على الفحم مع طحينة وموتزاريلا.',
    { unitLabel: 'كريب' }
  ),
  taboulaItem(
    'crepe_taboula_special',
    'كريب تبولة',
    'الكريب الحادق',
    180,
    '/assets/menus/pizza-el-tekia/crepe-meats.webp',
    'كريب تبولة الخاص بتوليفة الشيف الغنية من اللحوم والفراخ وميكس الجبن والصوصات.',
    { isBestSeller: true, unitLabel: 'كريب' }
  ),
  taboulaItem(
    'crepe_shrimp',
    'كريب جمبري',
    'الكريب الحادق',
    200,
    '/assets/menus/pizza-el-tekia/fateer-seafood.webp',
    'كريب جمبري متبل ساخن مع موتزاريلا وفلفل ألوان.',
    { unitLabel: 'كريب' }
  ),
  taboulaItem(
    'crepe_calamari',
    'كريب سبيط',
    'الكريب الحادق',
    200,
    '/assets/menus/pizza-el-tekia/fateer-seafood.webp',
    'كريب قطع سبيط متبلة مع موتزاريلا وصوص.',
    { unitLabel: 'كريب' }
  ),
  taboulaItem(
    'crepe_tuna',
    'كريب تونة',
    'الكريب الحادق',
    180,
    '/assets/menus/pizza-el-tekia/crepe-mix-cheese.webp',
    'كريب تونة قطع مع فلفل وزيتون وموتزاريلا.',
    { unitLabel: 'كريب' }
  ),
  taboulaItem(
    'crepe_seafood',
    'كريب سي فود',
    'الكريب الحادق',
    230,
    '/assets/menus/pizza-el-tekia/fateer-seafood.webp',
    'كريب مأكولات بحرية مشكلة (جمبري، سبيط، كابوريا) وموتزاريلا.',
    { unitLabel: 'كريب' }
  ),
  taboulaItem(
    'crepe_samak_food_h',
    'كريب سمك فود أتش',
    'الكريب الحادق',
    250,
    '/assets/menus/pizza-el-tekia/fateer-seafood.webp',
    'كريب سي فود سبيشيال (سمك فود أتش) الفاخر بالموتزاريلا والصوص الخاص.',
    { unitLabel: 'كريب' }
  ),
  taboulaItem(
    'crepe_mozzarella',
    'كريب موتزريلا',
    'الكريب الحادق',
    100,
    '/assets/menus/pizza-el-tekia/crepe-mozzarella.webp',
    'كريب مقرمش محشو جبنة موتزاريلا سايحة.',
    { unitLabel: 'كريب' }
  ),
  taboulaItem(
    'crepe_cheddar',
    'كريب شيدر',
    'الكريب الحادق',
    100,
    '/assets/menus/pizza-el-tekia/crepe-mix-cheese.webp',
    'كريب ساخن محشو جبنة شيدر غنية.',
    { unitLabel: 'كريب' }
  ),
  taboulaItem(
    'crepe_roumi',
    'كريب رومي',
    'الكريب الحادق',
    100,
    '/assets/menus/pizza-el-tekia/crepe-mix-cheese.webp',
    'كريب محشو جبنة رومي قديمة وموتزاريلا.',
    { unitLabel: 'كريب' }
  ),
  taboulaItem(
    'crepe_kiri',
    'كريب كيري',
    'الكريب الحادق',
    120,
    '/assets/menus/pizza-el-tekia/crepe-mix-cheese.webp',
    'كريب غني بجبنة كيري الكريمية والموتزاريلا.',
    { unitLabel: 'كريب' }
  ),
  taboulaItem(
    'crepe_mix_cheese',
    'كريب مشكل جبن',
    'الكريب الحادق',
    130,
    '/assets/menus/pizza-el-tekia/crepe-mix-cheese.webp',
    'كريب ميكس جبن سايحة (موتزاريلا، شيدر، رومي، كيري).',
    { unitLabel: 'كريب' }
  ),

  // ── الكريب الحلو (14) ──
  taboulaItem(
    'sweet_crepe_honey',
    'كريب عسل',
    'الكريب الحلو',
    60,
    '/assets/menus/pizza-el-tekia/fateer-sweet-classic.webp',
    'كريب حلو دافئ بالعسل الأبيض الطبيعي.',
    { unitLabel: 'كريب' }
  ),
  taboulaItem(
    'sweet_crepe_qishta_honey',
    'كريب قشطة وعسل',
    'الكريب الحلو',
    70,
    '/assets/menus/pizza-el-tekia/fateer-sweet-classic.webp',
    'كريب حلو بالقشطة البلدي الطازجة والعسل الأبيض.',
    { isBestSeller: true, unitLabel: 'كريب' }
  ),
  taboulaItem(
    'sweet_crepe_qishta_honey_banana',
    'كريب قشطة وعسل وموز',
    'الكريب الحلو',
    80,
    '/assets/menus/pizza-el-tekia/fateer-sweet-classic.webp',
    'كريب قشطة وعسل أبيض مع شرائح الموز الطازج.',
    { unitLabel: 'كريب' }
  ),
  taboulaItem(
    'sweet_crepe_qishta_honey_apple',
    'كريب قشطة وعسل وتفاح',
    'الكريب الحلو',
    80,
    '/assets/menus/pizza-el-tekia/fateer-sweet-classic.webp',
    'كريب قشطة وعسل مع شرائح التفاح الطازج.',
    { unitLabel: 'كريب' }
  ),
  taboulaItem(
    'sweet_crepe_qishta_honey_fruits',
    'كريب قشطة وعسل ومشكل فواكه',
    'الكريب الحلو',
    90,
    '/assets/menus/pizza-el-tekia/fateer-sweet-classic.webp',
    'كريب قشطة وعسل مع تشكيلة فواكه موسمية طازجة.',
    { unitLabel: 'كريب' }
  ),
  taboulaItem(
    'sweet_crepe_qishta_honey_nuts',
    'كريب قشطة وعسل ومكسرات',
    'الكريب الحلو',
    90,
    '/assets/menus/pizza-el-tekia/fateer-sweet-classic.webp',
    'كريب قشطة وعسل مرشوش بالمكسرات المحمصة.',
    { unitLabel: 'كريب' }
  ),
  taboulaItem(
    'sweet_crepe_choco',
    'كريب شوكولاتة',
    'الكريب الحلو',
    70,
    '/assets/menus/pizza-el-tekia/crepe-choco.webp',
    'كريب حلو دافئ بصوص الشوكولاتة السايحة.',
    { isBestSeller: true, unitLabel: 'كريب' }
  ),
  taboulaItem(
    'sweet_crepe_choco_banana',
    'كريب شوكولاتة موز',
    'الكريب الحلو',
    80,
    '/assets/menus/pizza-el-tekia/crepe-choco.webp',
    'كريب شوكولاتة سايحة مع شرائح الموز الطازج.',
    { unitLabel: 'كريب' }
  ),
  taboulaItem(
    'sweet_crepe_choco_apple',
    'كريب شوكولاتة تفاح',
    'الكريب الحلو',
    90,
    '/assets/menus/pizza-el-tekia/crepe-choco.webp',
    'كريب شوكولاتة مع شرائح التفاح الطازج.',
    { unitLabel: 'كريب' }
  ),
  taboulaItem(
    'sweet_crepe_choco_fruits',
    'كريب شوكولاتة مشكل فواكه',
    'الكريب الحلو',
    100,
    '/assets/menus/pizza-el-tekia/crepe-choco.webp',
    'كريب شوكولاتة سايحة مع تشكيلة فواكه طازجة.',
    { unitLabel: 'كريب' }
  ),
  taboulaItem(
    'sweet_crepe_choco_hohos',
    'كريب شوكولاتة هوهوز',
    'الكريب الحلو',
    100,
    '/assets/menus/pizza-el-tekia/crepe-choco.webp',
    'كريب شوكولاتة غني بقطع كيك الهوهوز.',
    { unitLabel: 'كريب' }
  ),
  taboulaItem(
    'sweet_crepe_choco_twinkies',
    'كريب شوكولاتة توينكز',
    'الكريب الحلو',
    100,
    '/assets/menus/pizza-el-tekia/crepe-choco.webp',
    'كريب شوكولاتة سايحة مع قطع التوينكز المحشو كريمة.',
    { unitLabel: 'كريب' }
  ),
  taboulaItem(
    'sweet_crepe_choco_cake_nuts',
    'كريب شوكولاتة كيك مكسرات',
    'الكريب الحلو',
    100,
    '/assets/menus/pizza-el-tekia/crepe-choco.webp',
    'كريب شوكولاتة مع قطع الكيك ورشة مكسرات محمصة.',
    { unitLabel: 'كريب' }
  ),
  taboulaItem(
    'sweet_crepe_choco_lotus',
    'كريب شوكولاتة لوتس',
    'الكريب الحلو',
    100,
    '/assets/menus/pizza-el-tekia/crepe-choco.webp',
    'كريب شوكولاتة مع صوص وبسكويت اللوتس المطحون.',
    { isBestSeller: true, unitLabel: 'كريب' }
  ),

  // ── المكرونات والباشاميل (24) ──
  taboulaItem(
    'pasta_sauce_liver',
    'مكرونة صلصة كبدة',
    'المكرونات والباشاميل',
    120,
    '/assets/menus/pizza-el-tekia/pasta-bake.webp',
    'طاجن مكرونة بالصلصة الحمراء مع كبدة إسكندراني متبلة.',
    { unitLabel: 'طاجن' }
  ),
  taboulaItem(
    'pasta_sauce_chicken',
    'مكرونة صلصة فراخ',
    'المكرونات والباشاميل',
    120,
    '/assets/menus/pizza-el-tekia/pasta-bake.webp',
    'طاجن مكرونة بالصلصة الحمراء مع قطع دجاج متبلة.',
    { unitLabel: 'طاجن' }
  ),
  taboulaItem(
    'pasta_sauce_calamari',
    'مكرونة صلصة سبيط',
    'المكرونات والباشاميل',
    150,
    '/assets/menus/pizza-el-tekia/pasta-seafood.webp',
    'طاجن مكرونة بالصلصة وقطع السبيط الطازج.',
    { unitLabel: 'طاجن' }
  ),
  taboulaItem(
    'pasta_sauce_seafood',
    'مكرونة صلصة فواكه بحر',
    'المكرونات والباشاميل',
    170,
    '/assets/menus/pizza-milano/pasta-frutti-di-mare.webp',
    'طاجن مكرونة بالصلصة مع فواكه البحر المشكلة.',
    { unitLabel: 'طاجن' }
  ),
  taboulaItem(
    'pasta_sauce_plain',
    'مكرونة صلصة سادة',
    'المكرونات والباشاميل',
    80,
    '/assets/menus/pizza-milano/pasta-bolognese.webp',
    'طاجن مكرونة ساخن بالصلصة الحمراء المتبلة.',
    { unitLabel: 'طاجن' }
  ),
  taboulaItem(
    'pasta_sauce_minced',
    'مكرونة صلصة مفروم',
    'المكرونات والباشاميل',
    120,
    '/assets/menus/pizza-milano/pasta-bolognese.webp',
    'طاجن مكرونة بالصلصة واللحم المفروم البلدي المعصج.',
    { isBestSeller: true, unitLabel: 'طاجن' }
  ),
  taboulaItem(
    'pasta_sauce_sujuk',
    'مكرونة صلصة سجق',
    'المكرونات والباشاميل',
    120,
    '/assets/menus/pizza-el-tekia/pasta-bake.webp',
    'طاجن مكرونة بالصلصة والسجق البلدي المتبل.',
    { unitLabel: 'طاجن' }
  ),
  taboulaItem(
    'pasta_sauce_sausage',
    'مكرونة صلصة سوسيس',
    'المكرونات والباشاميل',
    120,
    '/assets/menus/pizza-el-tekia/pasta-bake.webp',
    'طاجن مكرونة بالصلصة وشرائح السوسيس.',
    { unitLabel: 'طاجن' }
  ),
  taboulaItem(
    'pasta_sauce_mix_meats',
    'مكرونة صلصة مشكل لحوم',
    'المكرونات والباشاميل',
    140,
    '/assets/menus/pizza-el-tekia/pasta-bake.webp',
    'طاجن مكرونة بالصلصة وتشكيلة اللحوم المشكلة.',
    { unitLabel: 'طاجن' }
  ),
  taboulaItem(
    'bechamel_plain',
    'باشاميل سادة',
    'المكرونات والباشاميل',
    80,
    '/assets/menus/abdo-kofta/pasta-oven.webp',
    'طاجن مكرونة بالباشاميل الكريمي والوش الذهبي بالفرن.',
    { unitLabel: 'طاجن' }
  ),
  taboulaItem(
    'bechamel_minced',
    'باشاميل مفروم',
    'المكرونات والباشاميل',
    120,
    '/assets/menus/abdo-kofta/pasta-oven.webp',
    'طاجن مكرونة باشاميل باللحم المفروم البلدي المعصج.',
    { isBestSeller: true, unitLabel: 'طاجن' }
  ),
  taboulaItem(
    'bechamel_pastrami',
    'باشاميل بسطرمة',
    'المكرونات والباشاميل',
    120,
    '/assets/menus/abdo-kofta/pasta-oven.webp',
    'طاجن مكرونة باشاميل بشرائح البسطرمة البلدي.',
    { unitLabel: 'طاجن' }
  ),
  taboulaItem(
    'bechamel_sausage',
    'باشاميل سوسيس',
    'المكرونات والباشاميل',
    120,
    '/assets/menus/abdo-kofta/pasta-oven.webp',
    'طاجن مكرونة باشاميل بالسوسيس والجبنة.',
    { unitLabel: 'طاجن' }
  ),
  taboulaItem(
    'bechamel_sujuk',
    'باشاميل سجق',
    'المكرونات والباشاميل',
    120,
    '/assets/menus/abdo-kofta/pasta-oven.webp',
    'طاجن مكرونة باشاميل بالسجق البلدي المتبل.',
    { unitLabel: 'طاجن' }
  ),
  taboulaItem(
    'bechamel_mix_meats',
    'باشاميل مشكل لحوم',
    'المكرونات والباشاميل',
    140,
    '/assets/menus/abdo-kofta/pasta-oven.webp',
    'طاجن مكرونة باشاميل بميكس اللحوم المشكلة.',
    { unitLabel: 'طاجن' }
  ),
  taboulaItem(
    'bechamel_mushroom',
    'باشاميل مشروم',
    'المكرونات والباشاميل',
    120,
    '/assets/menus/pizza-milano/pasta-carbonara.webp',
    'طاجن مكرونة باشاميل بقطع المشروم الطازج.',
    { unitLabel: 'طاجن' }
  ),
  taboulaItem(
    'bechamel_mozzarella',
    'باشاميل موتزريلا',
    'المكرونات والباشاميل',
    90,
    '/assets/menus/pizza-milano/pasta-quattro-formaggi.webp',
    'طاجن مكرونة باشاميل مع وش غني بجبنة الموتزاريلا.',
    { unitLabel: 'طاجن' }
  ),
  taboulaItem(
    'bechamel_chicken_shawarma',
    'باشاميل شاورما فراخ',
    'المكرونات والباشاميل',
    120,
    '/assets/menus/abdo-kofta/pasta-oven.webp',
    'طاجن مكرونة باشاميل بشاورما الدجاج المتبلة.',
    { unitLabel: 'طاجن' }
  ),
  taboulaItem(
    'bechamel_negresco',
    'باشاميل نجرسكو',
    'المكرونات والباشاميل',
    120,
    '/assets/menus/pizza-milano/pasta-carbonara.webp',
    'طاجن نجرسكو دجاج بالكريمة والمشروم والموتزاريلا الذهبية.',
    { isBestSeller: true, unitLabel: 'طاجن' }
  ),
  taboulaItem(
    'bechamel_roumi',
    'باشاميل رومي',
    'المكرونات والباشاميل',
    90,
    '/assets/menus/pizza-milano/pasta-quattro-formaggi.webp',
    'طاجن مكرونة باشاميل بجبنة رومي قديمة مبشورة.',
    { unitLabel: 'طاجن' }
  ),
  taboulaItem(
    'bechamel_cheese',
    'باشاميل جبن',
    'المكرونات والباشاميل',
    120,
    '/assets/menus/pizza-milano/pasta-quattro-formaggi.webp',
    'طاجن مكرونة باشاميل غني بتشكيلة الجبن السايحة.',
    { unitLabel: 'طاجن' }
  ),
  taboulaItem(
    'bechamel_shrimp',
    'باشاميل جمبري',
    'المكرونات والباشاميل',
    180,
    '/assets/menus/pizza-el-tekia/pasta-seafood.webp',
    'طاجن مكرونة باشاميل بالجمبري الطازج والكريمة.',
    { unitLabel: 'طاجن' }
  ),
  taboulaItem(
    'bechamel_calamari',
    'باشاميل سبيط',
    'المكرونات والباشاميل',
    160,
    '/assets/menus/pizza-el-tekia/pasta-seafood.webp',
    'طاجن مكرونة باشاميل بقطع السبيط المتبلة.',
    { unitLabel: 'طاجن' }
  ),
  taboulaItem(
    'bechamel_seafood',
    'باشاميل فواكه بحر',
    'المكرونات والباشاميل',
    200,
    '/assets/menus/pizza-milano/pasta-frutti-di-mare.webp',
    'طاجن مكرونة باشاميل فواكه بحر فاخرة بالفرن.',
    { unitLabel: 'طاجن' }
  ),

  // ── سندوتشات سوري وفطار (19) ──
  taboulaItem(
    'fries_syrian',
    'بطاطس سوري',
    'سندوتشات سوري وفطار',
    25,
    '/assets/menus/pizza-el-tekia/syrian-fries.webp',
    'سندوتش بطاطس محمرة في خبز سوري محمص مع ثومية وخيار مخلل.',
    { isBestSeller: true, unitLabel: 'سندوتش' }
  ),
  taboulaItem(
    'fries_mozzarella_syrian',
    'بطاطس موتزريلا سوري',
    'سندوتشات سوري وفطار',
    40,
    '/assets/menus/pizza-el-tekia/syrian-fries.webp',
    'سندوتش بطاطس سوري محشو جبنة موتزاريلا سايحة وثومية.',
    { unitLabel: 'سندوتش' }
  ),
  taboulaItem(
    'fries_cheddar_syrian',
    'بطاطس شيدر سوري',
    'سندوتشات سوري وفطار',
    40,
    '/assets/menus/pizza-el-tekia/syrian-fries.webp',
    'سندوتش بطاطس سوري بصوص الجبنة الشيدر السايحة.',
    { unitLabel: 'سندوتش' }
  ),
  taboulaItem(
    'fries_french',
    'بطاطس فرنساوي',
    'سندوتشات سوري وفطار',
    25,
    '/assets/menus/pizza-el-tekia/french-sandwich.webp',
    'سندوتش بطاطس محمرة في عيش فينو فرنساوي طازج.',
    { unitLabel: 'سندوتش' }
  ),
  taboulaItem(
    'fries_mozzarella_french',
    'بطاطس موتزريلا فرنساوي',
    'سندوتشات سوري وفطار',
    40,
    '/assets/menus/pizza-el-tekia/french-sandwich.webp',
    'سندوتش بطاطس فرنساوي بجبنة موتزاريلا سايحة.',
    { unitLabel: 'سندوتش' }
  ),
  taboulaItem(
    'fries_cheddar_french',
    'بطاطس شيدر فرنساوي',
    'سندوتشات سوري وفطار',
    40,
    '/assets/menus/pizza-el-tekia/french-sandwich.webp',
    'سندوتش بطاطس فرنساوي بصوص الشيدر.',
    { unitLabel: 'سندوتش' }
  ),
  taboulaItem(
    'roumi_qishta',
    'جبنة رومي قشطة',
    'سندوتشات سوري وفطار',
    25,
    '/assets/menus/pizza-el-tekia/french-sandwich.webp',
    'سندوتش جبنة رومي مع قشطة بلدي طازجة.',
    { unitLabel: 'سندوتش' }
  ),
  taboulaItem(
    'fried_cheese_french',
    'جبنة مقلية فرنساوي',
    'سندوتشات سوري وفطار',
    40,
    '/assets/menus/burger-makkah/chicken-mozzarella-sticks.webp',
    'سندوتش أصابع جبنة مقلية مقرمشة في خبز فرنساوي.',
    { unitLabel: 'سندوتش' }
  ),
  taboulaItem(
    'egg_pastrami_french',
    'بيض بسطرمة فرنساوي',
    'سندوتشات سوري وفطار',
    25,
    '/assets/menus/pizza-el-tekia/french-sandwich.webp',
    'سندوتش بيض مقلي بالبسطرمة البلدي في عيش فرنساوي.',
    { unitLabel: 'سندوتش' }
  ),
  taboulaItem(
    'egg_pastrami_syrian',
    'بيض بسطرمة سوري',
    'سندوتشات سوري وفطار',
    40,
    '/assets/menus/pizza-el-tekia/syrian-meat.webp',
    'سندوتش بيض بالبسطرمة البلدي في خبز سوري محمص.',
    { unitLabel: 'سندوتش' }
  ),
  taboulaItem(
    'egg_sujuk_syrian',
    'بيض سجق سوري',
    'سندوتشات سوري وفطار',
    40,
    '/assets/menus/pizza-el-tekia/syrian-meat.webp',
    'سندوتش بيض بالسجق البلدي في خبز سوري محمص.',
    { unitLabel: 'سندوتش' }
  ),
  taboulaItem(
    'egg_sujuk_french',
    'بيض سجق فرنساوي',
    'سندوتشات سوري وفطار',
    25,
    '/assets/menus/pizza-el-tekia/french-sandwich.webp',
    'سندوتش بيض بالسجق البلدي في عيش فرنساوي.',
    { unitLabel: 'سندوتش' }
  ),
  taboulaItem(
    'egg_roumi_syrian',
    'بيض رومي سوري',
    'سندوتشات سوري وفطار',
    40,
    '/assets/menus/pizza-el-tekia/syrian-fries.webp',
    'سندوتش أومليت بيض بالجبنة الرومي في خبز سوري محمص.',
    { unitLabel: 'سندوتش' }
  ),
  taboulaItem(
    'egg_roumi_french',
    'بيض رومي فرنساوي',
    'سندوتشات سوري وفطار',
    25,
    '/assets/menus/pizza-el-tekia/french-sandwich.webp',
    'سندوتش بيض بالجبنة الرومي في خبز فرنساوي.',
    { unitLabel: 'سندوتش' }
  ),
  taboulaItem(
    'honey_qishta_french',
    'عسل قشطة فرنساوي',
    'سندوتشات سوري وفطار',
    25,
    '/assets/menus/pizza-el-tekia/fateer-sweet-classic.webp',
    'سندوتش قشطة بلدي وعسل أبيض في خبز فرنساوي طازج.',
    { unitLabel: 'سندوتش' }
  ),
  taboulaItem(
    'halawa_qishta_french',
    'حلاوة قشطة فرنساوي',
    'سندوتشات سوري وفطار',
    25,
    '/assets/menus/pizza-el-tekia/fateer-sweet-classic.webp',
    'سندوتش حلاوة طحينية وقشطة بلدي في خبز فرنساوي.',
    { unitLabel: 'سندوتش' }
  ),
  taboulaItem(
    'choco_qishta',
    'شوكولاتة قشطة',
    'سندوتشات سوري وفطار',
    25,
    '/assets/menus/pizza-el-tekia/crepe-choco.webp',
    'سندوتش شوكولاتة سايحة مع قشطة بلدي.',
    { unitLabel: 'سندوتش' }
  ),
  taboulaItem(
    'choco_nuts',
    'شوكولاتة مكسرات',
    'سندوتشات سوري وفطار',
    25,
    '/assets/menus/pizza-el-tekia/crepe-choco.webp',
    'سندوتش شوكولاتة سايحة مع مكسرات محمصة.',
    { unitLabel: 'سندوتش' }
  ),
  taboulaItem(
    'sweet_mix_sandwich',
    'مشكل حلو',
    'سندوتشات سوري وفطار',
    40,
    '/assets/menus/pizza-el-tekia/fateer-sweet-choco.webp',
    'سندوتش حلو مشكل بالقشطة والعسل والحلاوة والشوكولاتة.',
    { unitLabel: 'سندوتش' }
  ),

  // ── سندوتشات اللحوم والفوسفريكو (19) ──
  taboulaItem(
    'liver_saroukh',
    'كبدة صاروخ',
    'سندوتشات اللحوم والفوسفريكو',
    50,
    '/assets/menus/el-ahrar/sandwich-liver.webp',
    'سندوتش كبدة صاروخ حجم كبير بالثوم والفلفل والكمون.',
    { isBestSeller: true, unitLabel: 'سندوتش' }
  ),
  taboulaItem(
    'liver_alex',
    'كبدة إسكندرانية',
    'سندوتشات اللحوم والفوسفريكو',
    30,
    '/assets/menus/el-ahrar/sandwich-liver.webp',
    'كبدة إسكندراني متبلة على أصولها في خبز طازج.',
    { unitLabel: 'سندوتش' }
  ),
  taboulaItem(
    'liver_alex_fries',
    'كبدة إسكندرانية بالبطاطس',
    'سندوتشات اللحوم والفوسفريكو',
    40,
    '/assets/menus/el-ahrar/sandwich-liver.webp',
    'كبدة إسكندراني مع بطاطس محمرة مقرمشة في خبز ساخن.',
    { unitLabel: 'سندوتش' }
  ),
  taboulaItem(
    'liver_baladi',
    'كبدة بلدي',
    'سندوتشات اللحوم والفوسفريكو',
    50,
    '/assets/menus/el-ahrar/sandwich-liver.webp',
    'سندوتش كبدة بلدي طازجة متشوح مع فلفل وتوابل.',
    { isBestSeller: true, unitLabel: 'سندوتش' }
  ),
  taboulaItem(
    'sujuk_khalta',
    'سجق خلطة',
    'سندوتشات اللحوم والفوسفريكو',
    50,
    '/assets/menus/el-ahrar/sandwich-sausage.webp',
    'سجق بلدي متشوح بخلطة الطماطم والفلفل والتوابل.',
    { unitLabel: 'سندوتش' }
  ),
  taboulaItem(
    'sujuk_grilled',
    'سجق مشوي',
    'سندوتشات اللحوم والفوسفريكو',
    50,
    '/assets/menus/el-ahrar/sandwich-sausage.webp',
    'سجق بلدي مشوي مع طحينة وجرجير في خبز طازج.',
    { unitLabel: 'سندوتش' }
  ),
  taboulaItem(
    'kebab_halla',
    'كباب حلة بلدي',
    'سندوتشات اللحوم والفوسفريكو',
    60,
    '/assets/menus/abdo-kofta/sandwich-kebab.webp',
    'قطع لحم بلدي مطهوة بصوص كباب الحلة الغني بالبصل المكرمل.',
    { isBestSeller: true, unitLabel: 'سندوتش' }
  ),
  taboulaItem(
    'kofta_baladi',
    'كفتة بلدي',
    'سندوتشات اللحوم والفوسفريكو',
    60,
    '/assets/menus/el-ahrar/sandwich-kofta.webp',
    'سندوتش كفتة بلدي مشوية مع طحينة وبقدونس.',
    { unitLabel: 'سندوتش' }
  ),
  taboulaItem(
    'sausage_sand',
    'سوسيس',
    'سندوتشات اللحوم والفوسفريكو',
    40,
    '/assets/menus/pizza-el-tekia/french-sandwich.webp',
    'سندوتش سوسيس مشوي مع خضار وصوص.',
    { unitLabel: 'سندوتش' }
  ),
  taboulaItem(
    'sausage_cheddar',
    'سوسيس شيدر',
    'سندوتشات اللحوم والفوسفريكو',
    50,
    '/assets/menus/pizza-el-tekia/french-sandwich.webp',
    'سندوتش سوسيس مغطى بصوص الجبنة الشيدر السايحة.',
    { unitLabel: 'سندوتش' }
  ),
  taboulaItem(
    'minced_meat',
    'لحمة مفرومة',
    'سندوتشات اللحوم والفوسفريكو',
    50,
    '/assets/menus/pizza-el-tekia/syrian-meat.webp',
    'سندوتش لحم مفروم بلدي معصج بالبهارات الشرقية.',
    { unitLabel: 'سندوتش' }
  ),
  taboulaItem(
    'minced_mozzarella',
    'لحمة مفرومة موتزريلا',
    'سندوتشات اللحوم والفوسفريكو',
    60,
    '/assets/menus/pizza-el-tekia/syrian-meat.webp',
    'سندوتش لحم مفروم معصج مع طبقة موتزاريلا سايحة.',
    { unitLabel: 'سندوتش' }
  ),
  taboulaItem(
    'minced_cheddar',
    'لحمة مفرومة شيدر',
    'سندوتشات اللحوم والفوسفريكو',
    60,
    '/assets/menus/pizza-el-tekia/syrian-meat.webp',
    'سندوتش لحم مفروم مع صوص الجبنة الشيدر.',
    { unitLabel: 'سندوتش' }
  ),
  taboulaItem(
    'minced_egg',
    'لحمة مفرومة بالبيض',
    'سندوتشات اللحوم والفوسفريكو',
    60,
    '/assets/menus/pizza-el-tekia/syrian-meat.webp',
    'سندوتش لحم مفروم مع بيض مقلي ساخن.',
    { unitLabel: 'سندوتش' }
  ),
  taboulaItem(
    'mix_meats_sand',
    'مشكل لحوم',
    'سندوتشات اللحوم والفوسفريكو',
    70,
    '/assets/menus/pizza-el-tekia/syrian-meat.webp',
    'سندوتش مشكل لحوم (كبدة، سجق، مفروم، كفتة) مع طحينة.',
    { isBestSeller: true, unitLabel: 'سندوتش' }
  ),
  taboulaItem(
    'fosforiko_shrimp',
    'فوسفريكو جمبري',
    'سندوتشات اللحوم والفوسفريكو',
    100,
    '/assets/menus/pizza-el-tekia/fateer-seafood.webp',
    'سندوتش جمبري فوسفريكو طازج متبل بالثوم والكمون مع طحينة.',
    { isBestSeller: true, unitLabel: 'سندوتش' }
  ),
  taboulaItem(
    'fosforiko_calamari',
    'فوسفريكو سبيط',
    'سندوتشات اللحوم والفوسفريكو',
    100,
    '/assets/menus/pizza-el-tekia/fateer-seafood.webp',
    'سندوتش سبيط فوسفريكو مقرمش ومتبل مع صوص طحينة.',
    { unitLabel: 'سندوتش' }
  ),
  taboulaItem(
    'fosforiko_tuna',
    'فوسفريكو تونة',
    'سندوتشات اللحوم والفوسفريكو',
    70,
    '/assets/menus/pizza-el-tekia/french-sandwich.webp',
    'سندوتش تونة قطع متبلة بالفلفل والليمون والمايونيز.',
    { unitLabel: 'سندوتش' }
  ),
  taboulaItem(
    'fosforiko_seafood',
    'فوسفريكو فواكه بحر',
    'سندوتشات اللحوم والفوسفريكو',
    120,
    '/assets/menus/pizza-el-tekia/fateer-seafood.webp',
    'سندوتش فواكه بحر مشكل (جمبري، سبيط، كابوريا) ساخن مع صوص طحينة.',
    { unitLabel: 'سندوتش' }
  ),

  // ── الشاورما والفراخ والبرجر (17) ──
  taboulaItem(
    'shawarma_chicken',
    'شاورما فراخ',
    'الشاورما والفراخ والبرجر',
    75,
    '/assets/menus/shawarma-masri/tandoori-french.webp',
    'سندوتش شاورما دجاج سوري مع ثومية وخيار مخلل.',
    { isBestSeller: true, unitLabel: 'سندوتش' }
  ),
  taboulaItem(
    'shawarma_fries',
    'شاورما + بطاطس',
    'الشاورما والفراخ والبرجر',
    80,
    '/assets/menus/shawarma-masri/tandoori-french.webp',
    'سندوتش شاورما دجاج سوري مع بطاطس محمرة وثومية.',
    { unitLabel: 'سندوتش' }
  ),
  taboulaItem(
    'shawarma_extra',
    'شاورما إكسترا',
    'الشاورما والفراخ والبرجر',
    100,
    '/assets/menus/shawarma-masri/tandoori-french.webp',
    'شاورما دجاج بحشوة مضاعفة مع ثومية ومخلل.',
    { unitLabel: 'سندوتش' }
  ),
  taboulaItem(
    'shawarma_saroukh',
    'شاورما صاروخ',
    'الشاورما والفراخ والبرجر',
    130,
    '/assets/menus/shawarma-masri/tandoori-french.webp',
    'سندوتش شاورما صاروخ عملاق محشو شاورما دجاج وثومية وبطاطس.',
    { isBestSeller: true, unitLabel: 'سندوتش' }
  ),
  taboulaItem(
    'sand_kofta_coal',
    'سندوتش كفتة على الفحم',
    'الشاورما والفراخ والبرجر',
    80,
    '/assets/menus/abdo-kofta/sandwich-kofta.webp',
    'كفتة بلدي مشوية على الفحم مع طحينة وبقدونس في خبز طازج.',
    { unitLabel: 'سندوتش' }
  ),
  taboulaItem(
    'sand_kebab_coal',
    'سندوتش كباب على الفحم',
    'الشاورما والفراخ والبرجر',
    100,
    '/assets/menus/abdo-kofta/sandwich-kebab.webp',
    'قطع كباب لحم مشوي على الفحم مع طحينة وبصل سماق.',
    { unitLabel: 'سندوتش' }
  ),
  taboulaItem(
    'sand_shish_coal',
    'سندوتش شيش طاووق على الفحم',
    'الشاورما والفراخ والبرجر',
    90,
    '/assets/menus/shawarma-masri/tandoori-french.webp',
    'قطع شيش طاووق مشوية على الفحم مع ثومية وخيار مخلل.',
    { unitLabel: 'سندوتش' }
  ),
  taboulaItem(
    'sand_pane',
    'سندوتش بانية',
    'الشاورما والفراخ والبرجر',
    80,
    '/assets/menus/burger-makkah/chicken-classic.webp',
    'سندوتش دجاج بانية مقرمش مع خس ومايونيز.',
    { unitLabel: 'سندوتش' }
  ),
  taboulaItem(
    'sand_shish',
    'سندوتش شيش',
    'الشاورما والفراخ والبرجر',
    80,
    '/assets/menus/shawarma-masri/tandoori-french.webp',
    'سندوتش قطع شيش طاووق متبلة مع خضار وصوص.',
    { unitLabel: 'سندوتش' }
  ),
  taboulaItem(
    'sand_strips',
    'سندوتش إستربس',
    'الشاورما والفراخ والبرجر',
    80,
    '/assets/menus/burger-makkah/crispy-classic.webp',
    'سندوتش قطع دجاج إستربس مقرمشة مع صوص وخس.',
    { unitLabel: 'سندوتش' }
  ),
  taboulaItem(
    'sand_zinger_hot',
    'سندوتش زنجر حار',
    'الشاورما والفراخ والبرجر',
    80,
    '/assets/menus/burger-makkah/crispy-zinger.webp',
    'سندوتش دجاج زنجر حار مقرمش مع خس وصوص.',
    { unitLabel: 'سندوتش' }
  ),
  taboulaItem(
    'sand_fajita',
    'سندوتش فاهيتا',
    'الشاورما والفراخ والبرجر',
    80,
    '/assets/menus/shawarma-masri/tandoori-french.webp',
    'سندوتش فاهيتا دجاج بالفلفل الألوان والبصل.',
    { unitLabel: 'سندوتش' }
  ),
  taboulaItem(
    'sand_crispy',
    'سندوتش كريسبي',
    'الشاورما والفراخ والبرجر',
    80,
    '/assets/menus/burger-makkah/crispy-classic.webp',
    'سندوتش دجاج كريسبي ذهبي مقرمش مع صوص.',
    { unitLabel: 'سندوتش' }
  ),
  taboulaItem(
    'burger_plain_fries',
    'برجر سادة + بطاطس',
    'الشاورما والفراخ والبرجر',
    130,
    '/assets/menus/burger-makkah/burger-classic.webp',
    'برجر لحم بقري مشوي يقدم مع باكت بطاطس محمرة.',
    { unitLabel: 'وجبة' }
  ),
  taboulaItem(
    'burger_egg_fries',
    'برجر بيض + بطاطس',
    'الشاورما والفراخ والبرجر',
    130,
    '/assets/menus/burger-makkah/burger-smoked.webp',
    'برجر لحم مشوي مع بيض مقلي يقدم مع بطاطس محمرة.',
    { unitLabel: 'وجبة' }
  ),
  taboulaItem(
    'burger_cheese_fries',
    'برجر جبنة + بطاطس',
    'الشاورما والفراخ والبرجر',
    130,
    '/assets/menus/burger-makkah/burger-cheese.webp',
    'تشيز برجر لحم مع جبنة شيدر سايحة وبطاطس محمرة.',
    { isBestSeller: true, unitLabel: 'وجبة' }
  ),
  taboulaItem(
    'burger_mix_fries',
    'برجر مكس + بطاطس',
    'الشاورما والفراخ والبرجر',
    200,
    '/assets/menus/burger-makkah/burger-makka.webp',
    'برجر مكس دوبل غني بالجبنة والصوصات يقدم مع بطاطس محمرة.',
    { unitLabel: 'وجبة' }
  ),

  // ── المشويات والأكل الشرقي (27) ──
  taboulaItem(
    'chicken_tikka_salad',
    'فراخ تيكا مع سلطة',
    'المشويات والأكل الشرقي',
    300,
    '/assets/menus/abdo-kofta/grilled-whole-chicken.webp',
    'فرخة كاملة مشوية على الفحم بتتبيلة التيكا مع سلطة خضراء وطحينة وخبز.',
    { isBestSeller: true, unitLabel: 'فرخة' }
  ),
  taboulaItem(
    'chicken_tikka_rice',
    'فراخ تيكا مع أرز',
    'المشويات والأكل الشرقي',
    340,
    '/assets/menus/abdo-kofta/grilled-whole-chicken.webp',
    'فرخة كاملة مشوية تيكا تقدم مع أرز بسمتي مبهر وسلطات وخبز.',
    { isBestSeller: true, unitLabel: 'وجبة' }
  ),
  taboulaItem(
    'half_chicken_tikka_rice',
    'نص فراخ تيكا مع أرز',
    'المشويات والأكل الشرقي',
    175,
    '/assets/menus/abdo-kofta/meal-half-chicken.webp',
    'نصف فرخة تيكا مشوية على الفحم مع أرز بسمتي وسلطات.',
    { unitLabel: 'وجبة' }
  ),
  taboulaItem(
    'quarter_breast_rice',
    'ربع فراخ صدر مع أرز',
    'المشويات والأكل الشرقي',
    130,
    '/assets/menus/abdo-kofta/meal-quarter-chicken.webp',
    'ربع فرخة صدر مشوي على الفحم مع أرز بسمتي وسلطات.',
    { unitLabel: 'وجبة' }
  ),
  taboulaItem(
    'quarter_thigh_rice',
    'ربع فراخ ورك مع أرز',
    'المشويات والأكل الشرقي',
    110,
    '/assets/menus/abdo-kofta/meal-quarter-chicken.webp',
    'ربع فرخة ورك مشوي على الفحم مع أرز بسمتي وسلطات.',
    { unitLabel: 'وجبة' }
  ),
  taboulaItem(
    'half_shish_rice',
    'نص فراخ شيش مع أرز',
    'المشويات والأكل الشرقي',
    180,
    '/assets/menus/abdo-kofta/shish-whole-chicken.webp',
    'نصف فرخة شيش مخلية مشوية على الفحم مع أرز بسمتي وسلطات.',
    { unitLabel: 'وجبة' }
  ),
  taboulaItem(
    'half_chicken_tikka_salad',
    'نص فراخ تيكا مع سلطة',
    'المشويات والأكل الشرقي',
    160,
    '/assets/menus/abdo-kofta/meal-half-chicken.webp',
    'نصف فرخة تيكا مشوية على الفحم مع سلطة وطحينة وخبز.',
    { unitLabel: 'وجبة' }
  ),
  taboulaItem(
    'half_shish_tikka_salad',
    'نص فراخ شيش تيكا مع سلطة',
    'المشويات والأكل الشرقي',
    170,
    '/assets/menus/abdo-kofta/shish-whole-chicken.webp',
    'نصف فرخة شيش تيكا مشوية على الفحم مع سلطة وطحينة وخبز.',
    { unitLabel: 'وجبة' }
  ),
  taboulaItem(
    'kofta_weight',
    'كفتة مشوية (بالوزن)',
    'المشويات والأكل الشرقي',
    230,
    '/assets/menus/abdo-kofta/kofta-weight.webp',
    'كفتة بلدي مشوية على الفحم مع سلطات وخبز — اختر الوزن (ربع / تلت / نص / كيلو).',
    {
      isBestSeller: true,
      unitLabel: 'بالوزن',
      mealSizes: [
        { label: 'ربع كيلو', extraPrice: 0 },
        { label: 'تلت كيلو', extraPrice: 60 },
        { label: 'نص كيلو', extraPrice: 140 },
        { label: 'كيلو كامل', extraPrice: 470 },
      ],
    }
  ),
  taboulaItem(
    'kebab_fillet_weight',
    'كباب فلتو (بالوزن)',
    'المشويات والأكل الشرقي',
    270,
    '/assets/menus/abdo-kofta/kebab-shambari.webp',
    'كباب فلتو طري مشوي على الفحم مع سلطات وخبز — اختر الوزن (ربع / تلت / نص / كيلو).',
    {
      isBestSeller: true,
      unitLabel: 'بالوزن',
      mealSizes: [
        { label: 'ربع كيلو', extraPrice: 0 },
        { label: 'تلت كيلو', extraPrice: 30 },
        { label: 'نص كيلو', extraPrice: 180 },
        { label: 'كيلو كامل', extraPrice: 530 },
      ],
    }
  ),
  taboulaItem(
    'mixed_kebab_kofta_weight',
    'مشكل كباب وكفتة (بالوزن)',
    'المشويات والأكل الشرقي',
    260,
    '/assets/menus/abdo-kofta/mixed-grill-weight.webp',
    'تشكيلة كباب فلتو وكفتة بلدي مشوية على الفحم — اختر الوزن (ربع / تلت / نص / كيلو).',
    {
      isBestSeller: true,
      unitLabel: 'بالوزن',
      mealSizes: [
        { label: 'ربع كيلو', extraPrice: 0 },
        { label: 'تلت كيلو', extraPrice: 60 },
        { label: 'نص كيلو', extraPrice: 190 },
        { label: 'كيلو كامل', extraPrice: 540 },
      ],
    }
  ),
  taboulaItem(
    'kilo_mix_mombar',
    'كيلو مشكل محشي + ممبار',
    'المشويات والأكل الشرقي',
    250,
    '/assets/menus/abdo-kofta/mahashi-mix.webp',
    'كيلو مشكل محاشي ساخنة مع ممبار بلدي محمر.',
    { unitLabel: 'كيلو' }
  ),
  taboulaItem(
    'mombar_weight',
    'ممبار محشي (بالوزن)',
    'المشويات والأكل الشرقي',
    90,
    '/assets/menus/abdo-kofta/mombar.webp',
    'ممبار بلدي محشو أرز بالخلطة ومحمر مقرمش — اختر الوزن (ربع / نص / كيلو).',
    {
      isBestSeller: true,
      unitLabel: 'بالوزن',
      mealSizes: [
        { label: 'ربع كيلو', extraPrice: 0 },
        { label: 'نص كيلو', extraPrice: 70 },
        { label: 'كيلو كامل', extraPrice: 210 },
      ],
    }
  ),
  taboulaItem(
    'mahashi_mix_weight',
    'مشكل محشي (بالوزن)',
    'المشويات والأكل الشرقي',
    80,
    '/assets/menus/abdo-kofta/mahashi-mix.webp',
    'تشكيلة محاشي بيتي ساخنة (ورق عنب، كرنب، باذنجان، فلفل) — اختر ربع أو نص كيلو.',
    {
      unitLabel: 'بالوزن',
      mealSizes: [
        { label: 'ربع كيلو', extraPrice: 0 },
        { label: 'نص كيلو', extraPrice: 60 },
      ],
    }
  ),
  taboulaItem(
    'meal_family_taboula',
    'وجبة العائلي',
    'المشويات والأكل الشرقي',
    1350,
    '/assets/menus/abdo-kofta/offer-eila.webp',
    'وليمة العائلي الفاخرة من مشويات الفحم والمحاشي والأرز والسلطات والمشروب العائلي.',
    { isBestSeller: true, unitLabel: 'وجبة عائلية' }
  ),
  taboulaItem(
    'meal_refaqa',
    'وجبة الرفاقة',
    'المشويات والأكل الشرقي',
    750,
    '/assets/menus/abdo-kofta/offer-sahab.webp',
    'وجبة الرفاقة المشتركة من مشويات الفحم والأرز والسلطات والخبز والمشروبات.',
    { isBestSeller: true, unitLabel: 'وجبة' }
  ),
  taboulaItem(
    'meal_single',
    'وجبة سينجل',
    'المشويات والأكل الشرقي',
    250,
    '/assets/menus/abdo-kofta/meal-quarter-mix.webp',
    'وجبة فردية مشبعة من المشويات المشكلة مع أرز بسمتي وسلطات وخبز.',
    { unitLabel: 'وجبة' }
  ),
  taboulaItem(
    'meal_shawarma_arabi',
    'وجبة شاورما عربي',
    'المشويات والأكل الشرقي',
    130,
    '/assets/menus/shawarma-masri/tandoori-french.webp',
    'وجبة شاورما عربي مقطعة مع بطاطس محمرة، ثومية، ومخلل.',
    { isBestSeller: true, unitLabel: 'وجبة' }
  ),
  taboulaItem(
    'meal_shawarma_double',
    'وجبة شاورما دوبل',
    'المشويات والأكل الشرقي',
    190,
    '/assets/menus/shawarma-masri/tandoori-french.webp',
    'وجبة شاورما عربي دوبل مع بطاطس محمرة وثومية ومخلل.',
    { unitLabel: 'وجبة' }
  ),
  taboulaItem(
    'shawarma_fattah',
    'فتة شاورما',
    'المشويات والأكل الشرقي',
    140,
    '/assets/menus/shawarma-masri/tandoori-french.webp',
    'فتة شاورما دجاج على أرز بسمتي وعيش محمص وصوص ثومية غني.',
    { isBestSeller: true, unitLabel: 'وجبة' }
  ),
  taboulaItem(
    'shawarma_weight',
    'شاورما بالوزن',
    'المشويات والأكل الشرقي',
    200,
    '/assets/menus/shawarma-masri/tandoori-french.webp',
    'شاورما دجاج متبلة مع بطاطس وثومية ومخلل وخبز — اختر ربع كيلو أو كيلو كامل.',
    {
      unitLabel: 'بالوزن',
      mealSizes: [
        { label: 'ربع كيلو', extraPrice: 0 },
        { label: 'كيلو كامل', extraPrice: 500 },
      ],
    }
  ),
  taboulaItem(
    'meal_pane',
    'وجبة بانية',
    'المشويات والأكل الشرقي',
    150,
    '/assets/menus/abdo-kofta/chicken-pane-order.webp',
    'وجبة دجاج بانية مقرمش مع أرز وبطاطس وسلطات.',
    { unitLabel: 'وجبة' }
  ),
  taboulaItem(
    'meal_shish',
    'وجبة شيش',
    'المشويات والأكل الشرقي',
    150,
    '/assets/menus/abdo-kofta/shish-whole-chicken.webp',
    'وجبة شيش طاووق مشوي مع أرز وبطاطس وثومية.',
    { unitLabel: 'وجبة' }
  ),
  taboulaItem(
    'meal_strips',
    'وجبة إستربس',
    'المشويات والأكل الشرقي',
    150,
    '/assets/menus/burger-makkah/crispy-classic.webp',
    'وجبة قطع دجاج إستربس مقرمشة مع أرز وبطاطس وسلطات.',
    { unitLabel: 'وجبة' }
  ),
  taboulaItem(
    'meal_zinger_hot',
    'وجبة زنجر حار',
    'المشويات والأكل الشرقي',
    150,
    '/assets/menus/burger-makkah/crispy-zinger.webp',
    'وجبة دجاج زنجر حار مقرمش مع أرز وبطاطس وصوص.',
    { unitLabel: 'وجبة' }
  ),
  taboulaItem(
    'meal_fajita',
    'وجبة فاهيتا',
    'المشويات والأكل الشرقي',
    150,
    '/assets/menus/shawarma-masri/tandoori-french.webp',
    'وجبة فاهيتا دجاج بالفلفل الألوان مع أرز وبطاطس.',
    { unitLabel: 'وجبة' }
  ),
  taboulaItem(
    'meal_crispy',
    'وجبة كريسبي',
    'المشويات والأكل الشرقي',
    150,
    '/assets/menus/burger-makkah/crispy-classic.webp',
    'وجبة دجاج كريسبي مقرمش مع أرز بسمتي وبطاطس وسلطات.',
    { unitLabel: 'وجبة' }
  ),

  // ── البيتزا (19) ──
  taboulaItem(
    'pizza_margherita',
    'بيتزا مارجريتا',
    'البيتزا',
    100,
    '/assets/menus/pizza-el-tekia/pizza-margherita.webp',
    'بيتزا إيطالي بصلصة الطماطم وجبنة الموتزاريلا والزعتر.',
    { unitLabel: 'بيتزا' }
  ),
  taboulaItem(
    'pizza_minced',
    'بيتزا مفروم',
    'البيتزا',
    130,
    '/assets/menus/pizza-el-tekia/pizza-minced-beef.webp',
    'بيتزا لحم مفروم بلدي مع فلفل وزيتون وموتزاريلا.',
    { unitLabel: 'بيتزا' }
  ),
  taboulaItem(
    'pizza_sujuk',
    'بيتزا سجق',
    'البيتزا',
    130,
    '/assets/menus/pizza-el-tekia/pizza-sausage.webp',
    'بيتزا سجق بلدي متبل مع طماطم وفلفل وموتزاريلا.',
    { unitLabel: 'بيتزا' }
  ),
  taboulaItem(
    'pizza_pastrami',
    'بيتزا بسطرمة',
    'البيتزا',
    150,
    '/assets/menus/pizza-milano/pizza-pastrami.webp',
    'بيتزا بسطرمة بلدي مع فلفل ألوان وزيتون وموتزاريلا.',
    { unitLabel: 'بيتزا' }
  ),
  taboulaItem(
    'pizza_sausage',
    'بيتزا سوسيس',
    'البيتزا',
    140,
    '/assets/menus/pizza-el-tekia/pizza-hotdog.webp',
    'بيتزا شرائح سوسيس مع فلفل وزيتون وموتزاريلا.',
    { unitLabel: 'بيتزا' }
  ),
  taboulaItem(
    'pizza_mix_meats',
    'بيتزا مشكل لحوم',
    'البيتزا',
    150,
    '/assets/menus/pizza-el-tekia/pizza-meats.webp',
    'بيتزا مشكل لحوم (سجق، بسطرمة، مفروم، سوسيس) وموتزاريلا.',
    { isBestSeller: true, unitLabel: 'بيتزا' }
  ),
  taboulaItem(
    'pizza_mix_cheese',
    'بيتزا مشكل جبن',
    'البيتزا',
    140,
    '/assets/menus/pizza-el-tekia/pizza-mix-cheese.webp',
    'بيتزا تشكيلة جبن فاخرة (موتزاريلا، شيدر، رومي، كيري).',
    { unitLabel: 'بيتزا' }
  ),
  taboulaItem(
    'pizza_mix_cheese_pastrami',
    'بيتزا مشكل جبن بسطرمة',
    'البيتزا',
    150,
    '/assets/menus/pizza-milano/pizza-pastrami.webp',
    'بيتزا ميكس جبن سايحة مع شرائح البسطرمة البلدي.',
    { unitLabel: 'بيتزا' }
  ),
  taboulaItem(
    'pizza_mushroom',
    'بيتزا مشروم',
    'البيتزا',
    140,
    '/assets/menus/pizza-el-tekia/pizza-mushroom.webp',
    'بيتزا شرائح مشروم طازج مع موتزاريلا وزيتون.',
    { unitLabel: 'بيتزا' }
  ),
  taboulaItem(
    'pizza_chicken_shawarma',
    'بيتزا شاورما فراخ',
    'البيتزا',
    150,
    '/assets/menus/pizza-el-tekia/pizza-chicken.webp',
    'بيتزا شاورما فراخ سوري متبلة مع فلفل وموتزاريلا.',
    { unitLabel: 'بيتزا' }
  ),
  taboulaItem(
    'pizza_chicken',
    'بيتزا فراخ',
    'البيتزا',
    140,
    '/assets/menus/pizza-el-tekia/pizza-chicken.webp',
    'بيتزا قطع دجاج متبلة مع فلفل ألوان وزيتون وموتزاريلا.',
    { unitLabel: 'بيتزا' }
  ),
  taboulaItem(
    'pizza_chicken_bbq',
    'بيتزا فراخ باربيكيو',
    'البيتزا',
    150,
    '/assets/menus/pizza-milano/pizza-chicken-bbq.webp',
    'بيتزا قطع دجاج بصوص الباربكيو المدخن والموتزاريلا.',
    { unitLabel: 'بيتزا' }
  ),
  taboulaItem(
    'pizza_mix_chicken',
    'بيتزا مشكل فراخ (كريسبي - شاورما - فراخ توك)',
    'البيتزا',
    160,
    '/assets/menus/pizza-el-tekia/pizza-chicken.webp',
    'بيتزا مشكل فراخ فاخرة (كريسبي، شاورما، فراخ توك) مع موتزاريلا.',
    { isBestSeller: true, unitLabel: 'بيتزا' }
  ),
  taboulaItem(
    'pizza_shrimp',
    'بيتزا جمبري',
    'البيتزا',
    190,
    '/assets/menus/pizza-el-tekia/pizza-seafood.webp',
    'بيتزا جمبري طازج متبل مع فلفل وزيتون وموتزاريلا.',
    { unitLabel: 'بيتزا' }
  ),
  taboulaItem(
    'pizza_calamari',
    'بيتزا سبيط',
    'البيتزا',
    180,
    '/assets/menus/pizza-el-tekia/pizza-seafood.webp',
    'بيتزا قطع سبيط متبلة مع فلفل ألوان وموتزاريلا.',
    { unitLabel: 'بيتزا' }
  ),
  taboulaItem(
    'pizza_tuna',
    'بيتزا تونة قطع',
    'البيتزا',
    150,
    '/assets/menus/pizza-milano/pizza-tuna.webp',
    'بيتزا تونة قطع فاخرة مع بصل وفلفل وزيتون وموتزاريلا.',
    { unitLabel: 'بيتزا' }
  ),
  taboulaItem(
    'pizza_seafood',
    'بيتزا فواكه البحر',
    'البيتزا',
    200,
    '/assets/menus/pizza-el-tekia/pizza-seafood.webp',
    'بيتزا فواكه البحر (جمبري، سبيط، كابوريا) مع موتزاريلا.',
    { isBestSeller: true, unitLabel: 'بيتزا' }
  ),
  taboulaItem(
    'pizza_super_supreme',
    'بيتزا سوبر سوبريم',
    'البيتزا',
    150,
    '/assets/menus/pizza-el-tekia/pizza-meats.webp',
    'بيتزا سوبر سوبريم باللحوم والمشروم والفلفل والزيتون والموتزاريلا.',
    { unitLabel: 'بيتزا' }
  ),
  taboulaItem(
    'pizza_taboula_special',
    'بيتزا تبولة',
    'البيتزا',
    160,
    '/assets/menus/pizza-el-tekia/pizza-meats.webp',
    'بيتزا تبولة المميزة بخلطة الشيف الخاصة والجبن السايحة.',
    { isBestSeller: true, unitLabel: 'بيتزا' }
  ),

  // ── الشوربة والسلطات والمشروبات (25) ──
  taboulaItem(
    'green_salad',
    'سلطة خضراء',
    'الشوربة والسلطات والمشروبات',
    15,
    '/assets/menus/el-ahrar/beetroot-salad.webp',
    'سلطة خضراء بلدي طازجة بالليمون والكمون.',
    { unitLabel: 'طبق' }
  ),
  taboulaItem(
    'tahini',
    'طحينة',
    'الشوربة والسلطات والمشروبات',
    15,
    '/assets/menus/el-ahrar/tahini.webp',
    'سلطة طحينة بلدي كريمي متبلة.',
    { unitLabel: 'طبق' }
  ),
  taboulaItem(
    'toumeya',
    'ثومية',
    'الشوربة والسلطات والمشروبات',
    15,
    '/assets/menus/pizza-el-tekia/extras-dips.webp',
    'ثومية سوري كريمي طازجة.',
    { unitLabel: 'علبة' }
  ),
  taboulaItem(
    'pickles',
    'مخلل',
    'الشوربة والسلطات والمشروبات',
    15,
    '/assets/menus/el-ahrar/beetroot-salad.webp',
    'تشكيلة مخللات بلدي فاتحة للشهية.',
    { unitLabel: 'طبق' }
  ),
  taboulaItem(
    'baba_ghanoush',
    'بابا غنوج',
    'الشوربة والسلطات والمشروبات',
    15,
    '/assets/menus/el-ahrar/baba-ghanoush.webp',
    'بابا غنوج باذنجان مشوي مدخن بالطحينة وزيت الزيتون.',
    { unitLabel: 'طبق' }
  ),
  taboulaItem(
    'coleslaw',
    'كول سلو',
    'الشوربة والسلطات والمشروبات',
    15,
    '/assets/menus/pizza-el-tekia/extras-dips.webp',
    'سلطة كول سلو كريمي طازجة.',
    { unitLabel: 'علبة' }
  ),
  taboulaItem(
    'rice_with_liver',
    'رز بالكبد',
    'الشوربة والسلطات والمشروبات',
    80,
    '/assets/menus/abdo-kofta/rice-khalta.webp',
    'أرز بالخلطة مع كبد وقوانص متبلة ومحمصة.',
    { unitLabel: 'طبق' }
  ),
  taboulaItem(
    'molokhia',
    'ملوخية',
    'الشوربة والسلطات والمشروبات',
    50,
    '/assets/menus/abdo-kofta/tagine-molokhia.webp',
    'طاجن ملوخية خضراء بالطشة الثوم والكزبرة.',
    { unitLabel: 'طاجن' }
  ),
  taboulaItem(
    'fasolia',
    'فاصوليا',
    'الشوربة والسلطات والمشروبات',
    50,
    '/assets/menus/abdo-kofta/veggies-plain.webp',
    'طاجن فاصوليا بيضاء مطهوة بصلصة الطماطم البلدي.',
    { unitLabel: 'طاجن' }
  ),
  taboulaItem(
    'mixed_veggies_tagine',
    'مشكل خضار',
    'الشوربة والسلطات والمشروبات',
    60,
    '/assets/menus/abdo-kofta/veggies-plain.webp',
    'طاجن تورلي مشكل خضار ساخن بالفرن.',
    { unitLabel: 'طاجن' }
  ),
  taboulaItem(
    'basmati_rice',
    'أرز بسمتي',
    'الشوربة والسلطات والمشروبات',
    50,
    '/assets/menus/abdo-kofta/rice-basmati.webp',
    'طبق أرز بسمتي ذهبي مبهر ساخن.',
    { unitLabel: 'طبق' }
  ),
  taboulaItem(
    'fries_packet',
    'باكيت فرايز',
    'الشوربة والسلطات والمشروبات',
    40,
    '/assets/menus/burger-makkah/fries-plain-large.webp',
    'باكيت بطاطس محمرة ذهبية مقرمشة.',
    { unitLabel: 'باكيت' }
  ),
  taboulaItem(
    'fries_cheddar',
    'فرايز شيدر',
    'الشوربة والسلطات والمشروبات',
    50,
    '/assets/menus/burger-makkah/fries-cheese.webp',
    'بطاطس محمرة بصوص الجبنة الشيدر السايحة.',
    { unitLabel: 'طبق' }
  ),
  taboulaItem(
    'fries_mozzarella',
    'فرايز موتزريلا',
    'الشوربة والسلطات والمشروبات',
    70,
    '/assets/menus/burger-makkah/fries-mozzarella.webp',
    'بطاطس محمرة مغطاة بطبقة جبنة موتزاريلا سايحة.',
    { unitLabel: 'طبق' }
  ),
  taboulaItem(
    'chicken_fries',
    'تشيكن فرايز',
    'الشوربة والسلطات والمشروبات',
    90,
    '/assets/menus/burger-makkah/fries-crispy.webp',
    'بطاطس محمرة تعلوها قطع دجاج مقرمشة وصوص شيدر.',
    { isBestSeller: true, unitLabel: 'طبق' }
  ),
  taboulaItem(
    'fries_cheddar_jalapeno',
    'فرايز شيدر هالبينو',
    'الشوربة والسلطات والمشروبات',
    70,
    '/assets/menus/burger-makkah/fries-jalapeno.webp',
    'بطاطس محمرة بصوص الجبنة الشيدر وشرائح الهالبينو الحار.',
    { unitLabel: 'طبق' }
  ),
  taboulaItem(
    'soup_orzo',
    'شوربة لسان عصفور',
    'الشوربة والسلطات والمشروبات',
    40,
    '/assets/menus/abdo-kofta/soup-orzo.webp',
    'شوربة لسان عصفور ساخنة بشوربة اللحم البلدي.',
    { unitLabel: 'بولة' }
  ),
  taboulaItem(
    'soup_maghrabi',
    'شوربة مغربي',
    'الشوربة والسلطات والمشروبات',
    40,
    '/assets/menus/abdo-kofta/soup-maghrabi.webp',
    'شوربة مغربي مطروحية دافئة غنية بالتوابل.',
    { unitLabel: 'بولة' }
  ),
  taboulaItem(
    'soup_cream',
    'شوربة كريمة',
    'الشوربة والسلطات والمشروبات',
    80,
    '/assets/menus/abdo-kofta/soup-cream.webp',
    'شوربة كريمة دجاج ومشروم غنية وساخنة.',
    { unitLabel: 'بولة' }
  ),
  taboulaItem(
    'soup_kaware',
    'شوربة كوارع',
    'الشوربة والسلطات والمشروبات',
    150,
    '/assets/menus/abdo-kofta/soup-kaware.webp',
    'شوربة كوارع بلدي أصلية ساخنة بالليمون والبهارات.',
    { isBestSeller: true, unitLabel: 'بولة' }
  ),
  taboulaItem(
    'water_small',
    'مياه صغيرة',
    'الشوربة والسلطات والمشروبات',
    10,
    '/assets/menus/burger-makkah/drink-water.webp',
    'زجاجة مياه معدنية باردة صغيرة.',
    { unitLabel: 'زجاجة' }
  ),
  taboulaItem(
    'water_large',
    'مياه كبيرة',
    'الشوربة والسلطات والمشروبات',
    15,
    '/assets/menus/burger-makkah/drink-water.webp',
    'زجاجة مياه معدنية باردة كبيرة.',
    { unitLabel: 'زجاجة' }
  ),
  taboulaItem(
    'cans',
    'كانز',
    'الشوربة والسلطات والمشروبات',
    25,
    '/assets/menus/burger-makkah/drink-pepsi.webp',
    'مشروب غازي كانز مثلج.',
    { unitLabel: 'كان' }
  ),
  taboulaItem(
    'pepsi_liter',
    'بيبسي ليتر',
    'الشوربة والسلطات والمشروبات',
    30,
    '/assets/menus/burger-makkah/drink-pepsi.webp',
    'زجاجة بيبسي عائلي 1 لتر باردة.',
    { unitLabel: 'زجاجة' }
  ),
  taboulaItem(
    'sparkling_soda',
    'مياه غازية',
    'الشوربة والسلطات والمشروبات',
    20,
    '/assets/menus/burger-makkah/drink-7up.webp',
    'مياه غازية منعشة باردة.',
    { unitLabel: 'زجاجة' }
  ),
];
