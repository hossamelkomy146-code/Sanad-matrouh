import { SeedProductEntry } from '../baseSeedProducts';

const NZ_MERCHANT_ID = 'matrouh-rest-nodelzaya';
const NZ_MERCHANT_NAME = 'Nodelzaya - نودل زايا';

function nzItem(
  slug: string,
  name: string,
  menuCategory: string,
  basePrice: number,
  imageUrl: string,
  description: string,
  options?: {
    isBestSeller?: boolean;
    unitLabel?: string;
  }
): SeedProductEntry {
  return {
    id: `nz_${slug}`,
    name,
    description,
    category: 'restaurants_cafes',
    menuCategory,
    merchantId: NZ_MERCHANT_ID,
    merchantShopName: NZ_MERCHANT_NAME,
    basePrice,
    costPrice: Math.round(basePrice * 0.76),
    stock: 60,
    unitLabel: options?.unitLabel ?? 'طبق',
    imageUrl,
    isBestSeller: Boolean(options?.isBestSeller),
    isOnOffer: false,
    active: true,
    soldCount: options?.isBestSeller ? 64 : 24,
  };
}

/**
 * Complete menu for Nodelzaya - نودل زايا (البوابة الخلفية للمعهد الديني — مرسى مطروح) — 5 items across 2 sections.
 */
export const NODELZAYA_MENU_PRODUCTS: SeedProductEntry[] = [
  // ── نودلز ──
  nzItem(
    'beef_noodles',
    'نودلز بيف',
    'نودلز',
    180,
    '/src/assets/images/nz_beef_noodles_1796503288556.jpg',
    'نودلز آسيوي مقلي على النار مع شرائح اللحم المتبل والفلفل الألوان وصوص الصويا والترياكي والسمسم.',
    { isBestSeller: true, unitLabel: 'طبق نودلز' }
  ),
  nzItem(
    'chicken_noodles',
    'نودلز دجاج',
    'نودلز',
    150,
    '/src/assets/images/nz_chicken_noodles_1796503290051.jpg',
    'نودلز آسيوي بشرائح الدجاج المشوي والخضار الطازج وصوص نودل زايا المميز — الأكثر طلباً.',
    { isBestSeller: true, unitLabel: 'طبق نودلز' }
  ),
  nzItem(
    'sausage_noodles',
    'نودلز سوسيس',
    'نودلز',
    120,
    '/src/assets/images/nz_sausage_noodles_1796503291168.jpg',
    'نودلز ساخن مع شرائح السوسيس المحمر والخضار الملون وصوص آسيوي غني.',
    { unitLabel: 'طبق نودلز' }
  ),

  // ── مقبلات وإضافات ──
  nzItem(
    'chicken_wings',
    'تشيكن وينجز',
    'مقبلات وإضافات',
    55,
    '/src/assets/images/nz_chicken_wings_1796503291424.jpg',
    'أجنحة دجاج مقرمشة مغلفة بصوص الباربكيو والترياكي اللامع ورشة سمسم وبصل أخضر.',
    { isBestSeller: true, unitLabel: 'طبق وينجز' }
  ),
  nzItem(
    'extra_sauce',
    'إضافة صوص إكسترا',
    'مقبلات وإضافات',
    25,
    '/src/assets/images/nz_extra_sauces_1796503290859.jpg',
    'إضافة صوص إكسترا حسب اختيارك (ترياكي، باربكيو، رانش، أو هاني ماسترد).',
    { unitLabel: 'إضافة صوص' }
  ),
];
