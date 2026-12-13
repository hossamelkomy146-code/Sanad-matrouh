import { SeedProductEntry } from '../baseSeedProducts';

const SABER_MERCHANT_ID = 'matrouh-halawany-saber';
const SABER_MERCHANT_NAME = 'حلواني صابر';

const IMG = (file: string) => `/assets/halawany/saber/${file}.webp`;

function saberItem(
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
    id: `saber_${slug}`,
    name,
    description,
    category: 'oriental_sweets',
    menuCategory,
    merchantId: SABER_MERCHANT_ID,
    merchantShopName: SABER_MERCHANT_NAME,
    basePrice,
    costPrice: Math.round(basePrice * 0.72),
    stock: 60,
    unitLabel: options?.unitLabel ?? 'قطعة',
    imageUrl: IMG(imageFile),
    isBestSeller: Boolean(options?.isBestSeller),
    isOnOffer: false,
    active: true,
    soldCount: options?.isBestSeller ? 148 : 42,
  };
}

/**
 * Complete menu for حلواني صابر (مرسى مطروح)
 * 9 verified items across 3 sections: التورتات، الجاتوة والبسكويت، الحلويات الشرقية.
 */
export const HALAWANY_SABER_MENU_PRODUCTS: SeedProductEntry[] = [
  // ── 1. التورتات (6) ──
  saberItem(
    'torta_mini',
    'تورته ميني',
    'التورتات',
    80,
    'torta_mini',
    'تورتة شوكولاتة ميني طازجة مزينة بالكريمة وورود الشوكولاتة من حلواني صابر.',
    { isBestSeller: true, unitLabel: 'تورتة' }
  ),
  saberItem(
    'torta_heart',
    'تورته قلب',
    'التورتات',
    400,
    'torta_heart',
    'تورتة على شكل قلب نصف فواكه طازجة ونصف شوكولاتة غنية للمناسبات السعيدة.',
    { isBestSeller: true, unitLabel: 'تورتة' }
  ),
  saberItem(
    'torta_half_half',
    'تورته دائري نص ونص',
    'التورتات',
    450,
    'torta_half_half',
    'تورتة دائرية نص شوكولاتة بالكريسبي ونص مانجو وفواكه طازجة.',
    { isBestSeller: true, unitLabel: 'تورتة' }
  ),
  saberItem(
    'torta_red_velvet',
    'تورته ريد فيلفيت',
    'التورتات',
    550,
    'torta_red_velvet',
    'تورتة ريد فيلفيت مخملية بكريمة الجبن والكريمة البيضاء مزينة بقلب أحمر.',
    { unitLabel: 'تورتة' }
  ),
  saberItem(
    'torta_fudge',
    'تورته فادج',
    'التورتات',
    550,
    'torta_fudge',
    'تورتة فادج شوكولاتة غنية بطبقة جاناش لامعة وأصابع شوكولاتة مقرمشة.',
    { isBestSeller: true, unitLabel: 'تورتة' }
  ),
  saberItem(
    'torta_half_sag',
    'تورته نص صاج',
    'التورتات',
    700,
    'torta_half_sag',
    'تورتة نص صاج حجم عائلي كبيرة للحفلات والمناسبات مزينة بكريمة وورود ناعمة.',
    { unitLabel: 'تورتة' }
  ),

  // ── 2. الجاتوة والبسكويت (2) ──
  saberItem(
    'gateau_labany',
    'جاتوة لباني',
    'الجاتوة والبسكويت',
    20,
    'gateau_labany',
    'قطعة جاتوة لباني طازج بطبقات الكيك الإسفنجي وكريمة الحليب الناعمة.',
    { unitLabel: 'قطعة' }
  ),
  saberItem(
    'gateau_eclair',
    'جاتوة اكلير اسبيشيال',
    'الجاتوة والبسكويت',
    25,
    'gateau_eclair',
    'إكلير اسبيشيال طازج محشو بكريمة الكاسترد ومغطى بالشوكولاتة الفاخرة.',
    { unitLabel: 'قطعة' }
  ),

  // ── 3. الحلويات الشرقية (1) ──
  saberItem(
    'basbousa_nuts',
    'بسبوسة مكسرات',
    'الحلويات الشرقية',
    200,
    'basbousa_nuts',
    'صينية بسبوسة بالسمن البلدي غنية بالمكسرات الفاخرة (بندق ولوز وفستق) من حلواني صابر.',
    { isBestSeller: true, unitLabel: 'علبة' }
  ),
];
