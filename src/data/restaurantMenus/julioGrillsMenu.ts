import { SeedProductEntry } from '../baseSeedProducts';

const JG_MERCHANT_ID = 'matrouh-rest-julio-grills';
const JG_MERCHANT_NAME = 'خوليو للمشويات';

function jgItem(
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
    id: `jg_${slug}`,
    name,
    description,
    category: 'restaurants_cafes',
    menuCategory,
    merchantId: JG_MERCHANT_ID,
    merchantShopName: JG_MERCHANT_NAME,
    basePrice,
    costPrice: Math.round(basePrice * 0.74),
    stock: 50,
    unitLabel: options?.unitLabel ?? 'سندوتش',
    imageUrl: `/assets/menus/julio-grills/${imageFile}`,
    isBestSeller: Boolean(options?.isBestSeller),
    isOnOffer: false,
    active: true,
    soldCount: options?.isBestSeller ? 72 : 26,
  };
}

/**
 * Complete menu for خوليو للمشويات (بجوار كافيه فوك، مرسى مطروح) — 13 items across 3 sections.
 */
export const JULIO_GRILLS_MENU_PRODUCTS: SeedProductEntry[] = [
  // ── مشويات ع الفحم (3) ──
  jgItem(
    'kofta_baladi',
    'كفتة بلدي',
    'مشويات ع الفحم',
    215,
    'kofta-baladi.webp',
    'أصابع كفتة لحم بلدي مشوية على الفحم بتتبيلة خوليو الأصلية، تقدم ساخنة مع فلفل مشوي.',
    { isBestSeller: true, unitLabel: 'وجبة مشويات' }
  ),
  jgItem(
    'tarb_grill',
    'طرب',
    'مشويات ع الفحم',
    235,
    'tarb-grill.webp',
    'قطع طرب مشوي على الفحم بمذاق غني وقرمشة خفيفة، يقدم ساخناً مع البقدونس الطازج.',
    { isBestSeller: true, unitLabel: 'وجبة مشويات' }
  ),
  jgItem(
    'kebab_grill',
    'كباب',
    'مشويات ع الفحم',
    235,
    'kebab-grill.webp',
    'مشويات كباب لحم متبل مشوي على نار الفحم الهادئة مع بصل بالسماق وبقدونس طازج.',
    { isBestSeller: true, unitLabel: 'وجبة مشويات' }
  ),

  // ── سندوتشات مشويات (6) ──
  jgItem(
    'hawawshi_charcoal',
    'حواوشي ع الفحم',
    'سندوتشات مشويات',
    60,
    'hawawshi-charcoal.webp',
    'رغيف حواوشي بلدي محشو لحم مفروم متبل وفلفل ومشوي على الفحم حتى القرمشة.',
    { isBestSeller: true, unitLabel: 'رغيف' }
  ),
  jgItem(
    'beef_burger',
    'برجر لحمه',
    'سندوتشات مشويات',
    100,
    'beef-burger.webp',
    'برجر لحم مشوي طازج مع جبنة شيدر ذائبة وخس وطماطم وبصل أحمر في خبز بالسمسم.',
    { unitLabel: 'سندوتش' }
  ),
  jgItem(
    'shish_tawook',
    'شيش طاووق',
    'سندوتشات مشويات',
    75,
    'shish-tawook.webp',
    'سندوتش قطع شيش طاووق دجاج مشوي متبل مع خس وفلفل ألوان وصوص كريمي في خبز بلدي.',
    { unitLabel: 'سندوتش' }
  ),
  jgItem(
    'kebab_sandwich',
    'سندوتش كباب',
    'سندوتشات مشويات',
    100,
    'kebab-sandwich.webp',
    'سندوتش كباب مشوي على الفحم مع سلطة خضراء وطحينة في خبز بلدي طازج.',
    { isBestSeller: true, unitLabel: 'سندوتش' }
  ),
  jgItem(
    'tarb_sandwich',
    'سندوتش طرب',
    'سندوتشات مشويات',
    100,
    'tarb-sandwich.webp',
    'سندوتش طرب مشوي ساخن على الفحم مع بقدونس وسلطة طحينة في خبز بلدي.',
    { unitLabel: 'سندوتش' }
  ),
  jgItem(
    'kofta_sandwich',
    'سندوتش كفتة بلدي',
    'سندوتشات مشويات',
    85,
    'kofta-sandwich.webp',
    'سندوتش كفتة بلدي مشوية على الفحم مع طحينة وسلطة طازجة في خبز بلدي ساخن.',
    { isBestSeller: true, unitLabel: 'سندوتش' }
  ),

  // ── سندوتشات شرقي وبطاطس (4) ──
  jgItem(
    'sojouk_baladi',
    'سدق بلدي',
    'سندوتشات شرقي وبطاطس',
    70,
    'sojouk-baladi.webp',
    'سندوتش سدق بلدي متشوح مع فلفل ألوان وطماطم وتوابل شرقية في خبز بلدي طازج.',
    { unitLabel: 'سندوتش' }
  ),
  jgItem(
    'liver_alexandrian',
    'سندوتش كبده اسكندراني',
    'سندوتشات شرقي وبطاطس',
    70,
    'liver-alexandrian.webp',
    'كبدة إسكندراني طازجة بالثوم والفلفل الأخضر والكمون في خبز بلدي ساخن.',
    { unitLabel: 'سندوتش' }
  ),
  jgItem(
    'fries_mozzarella',
    'سندوتش بطاطس موتزاريلا',
    'سندوتشات شرقي وبطاطس',
    35,
    'fries-mozzarella.webp',
    'رول بطاطس مقلية مقرمشة مغطاة بجبنة موتزاريلا سايحة داخل خبز سوري محمص.',
    { unitLabel: 'سندوتش' }
  ),
  jgItem(
    'fries_plain',
    'بطاطس ساده',
    'سندوتشات شرقي وبطاطس',
    25,
    'fries-plain.webp',
    'رول بطاطس مقلية ذهبية مع سلطة وخضار طازج داخل خبز سوري محمص.',
    { unitLabel: 'سندوتش' }
  ),
];
