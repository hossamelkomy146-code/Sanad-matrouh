import { SeedProductEntry } from '../baseSeedProducts';

const EZZAT_MERCHANT_ID = 'matrouh-rest-ezzat-sandwiches';
const EZZAT_MERCHANT_NAME = 'عزت سندوتشات';

function ezzatItem(
  slug: string,
  name: string,
  menuCategory: string,
  basePrice: number,
  imageUrl: string,
  description: string,
  options?: {
    isBestSeller?: boolean;
  }
): SeedProductEntry {
  return {
    id: `ezzat_${slug}`,
    name,
    description,
    category: 'restaurants_cafes',
    menuCategory,
    merchantId: EZZAT_MERCHANT_ID,
    merchantShopName: EZZAT_MERCHANT_NAME,
    basePrice,
    costPrice: Math.round(basePrice * 0.72),
    stock: 100,
    unitLabel: 'سندوتش',
    imageUrl,
    isBestSeller: Boolean(options?.isBestSeller),
    isOnOffer: false,
    active: true,
    soldCount: options?.isBestSeller ? 175 : 64,
  };
}

/**
 * Complete menu for عزت سندوتشات (مرسى مطروح)
 * 15 verified sandwiches across 2 sections: سندوتشات ساخنة (8) و سندوتشات باردة (7).
 */
export const EZZAT_SANDWICHES_MENU_PRODUCTS: SeedProductEntry[] = [
  // ── 1. سندوتشات ساخنة (8) ──
  ezzatItem(
    'kebab_halla',
    'كباب حلة',
    'سندوتشات ساخنة',
    30,
    '/assets/restaurants/ezzat-sandwiches/kebab_halla.webp',
    'سندوتش كباب حلة ساخن بقطع اللحم المتبلة وصوص البصل المكرمل.',
    { isBestSeller: true }
  ),
  ezzatItem(
    'pane',
    'بانيه',
    'سندوتشات ساخنة',
    30,
    '/assets/menus/pasta-ps/sub-basic-fried-chicken.webp',
    'سندوتش فراخ بانيه مقرمشة ذهبية ساخنة في عيش طازج.',
    { isBestSeller: true }
  ),
  ezzatItem(
    'liver',
    'كبدة',
    'سندوتشات ساخنة',
    25,
    '/assets/menus/abu-hamama/sub-liver.webp',
    'سندوتش كبدة إسكندراني ساخنة بالفلفل والثوم والتتبيلة الخاصة.',
    { isBestSeller: true }
  ),
  ezzatItem(
    'sausage',
    'سجق',
    'سندوتشات ساخنة',
    25,
    '/assets/menus/abu-hamama/sub-sausage.webp',
    'سندوتش سجق بلدي متبل ساخن بالفلفل والطماطم.',
    { isBestSeller: true }
  ),
  ezzatItem(
    'eggs_pastrami',
    'بيض بالبسطرمة',
    'سندوتشات ساخنة',
    25,
    '/assets/menus/abu-hamama/sub-eggs-pastrami.webp',
    'سندوتش بيض طازج بالبسطرمة البلدي ساخن.'
  ),
  ezzatItem(
    'beefy',
    'بيفي',
    'سندوتشات ساخنة',
    25,
    '/assets/restaurants/ezzat-sandwiches/kebab_halla.webp',
    'سندوتش بيفي ساخن غني ومتبل في عيش طازج.'
  ),
  ezzatItem(
    'fried_cheese',
    'جبنة مقلية',
    'سندوتشات ساخنة',
    25,
    '/assets/restaurants/ezzat-sandwiches/fried_cheese.webp',
    'سندوتش جبنة مقلية مقرمشة من الخارج وسايحة من الداخل.',
    { isBestSeller: true }
  ),
  ezzatItem(
    'french_fries',
    'بطاطس',
    'سندوتشات ساخنة',
    20,
    '/assets/menus/abu-hamama/sub-fries-fino.webp',
    'سندوتش بطاطس محمرة مقرمشة وساخنة.'
  ),

  // ── 2. سندوتشات باردة (7) ──
  ezzatItem(
    'roumy_cheese',
    'جبنة رومي',
    'سندوتشات باردة',
    20,
    '/assets/restaurants/ezzat-sandwiches/cold_cheese.webp',
    'سندوتش جبنة رومي قديمة طازجة في عيش فينو طري.'
  ),
  ezzatItem(
    'white_cheese',
    'جبنة بيضا',
    'سندوتشات باردة',
    20,
    '/assets/menus/abu-hamama/sub-cheese-tomato.webp',
    'سندوتش جبنة بيضاء طازجة وخفيفة للفطار أو العشاء.'
  ),
  ezzatItem(
    'triangle_cheese',
    'جبنة مثلثات',
    'سندوتشات باردة',
    20,
    '/assets/restaurants/ezzat-sandwiches/cold_cheese.webp',
    'سندوتش جبنة مثلثات كريمية ناعمة في عيش طازج.'
  ),
  ezzatItem(
    'honey_cream',
    'عسل بالكريمة',
    'سندوتشات باردة',
    20,
    '/assets/restaurants/ezzat-sandwiches/sakalance_cream.webp',
    'سندوتش عسل أبيض طبيعي مع الكريمة الطازجة.'
  ),
  ezzatItem(
    'halawa_cream',
    'حلاوة بالكريمة',
    'سندوتشات باردة',
    20,
    '/assets/restaurants/ezzat-sandwiches/sakalance_cream.webp',
    'سندوتش حلاوة طحينية بالكريمة الطازجة.'
  ),
  ezzatItem(
    'jam_cream',
    'مربى بالكريمة',
    'سندوتشات باردة',
    20,
    '/assets/restaurants/ezzat-sandwiches/sakalance_cream.webp',
    'سندوتش مربى فواكه مع الكريمة الطازجة.'
  ),
  ezzatItem(
    'sakalance',
    'سكلانس',
    'سندوتشات باردة',
    25,
    '/assets/restaurants/ezzat-sandwiches/sakalance_cream.webp',
    'سندوتش سكلانس أصلي: قشطة وكريمة مع حلاوة طحينية وعسل ومربى.',
    { isBestSeller: true }
  ),
];
