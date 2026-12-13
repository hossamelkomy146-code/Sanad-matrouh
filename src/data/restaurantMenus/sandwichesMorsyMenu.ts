import { SeedProductEntry } from '../baseSeedProducts';

const SM_MERCHANT_ID = 'matrouh-rest-sandwiches-morsy';
const SM_MERCHANT_NAME = 'سندوتشات مرسي';

function smItem(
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
    id: `sm_${slug}`,
    name,
    description,
    category: 'restaurants_cafes',
    menuCategory,
    merchantId: SM_MERCHANT_ID,
    merchantShopName: SM_MERCHANT_NAME,
    basePrice,
    costPrice: Math.round(basePrice * 0.72),
    stock: 60,
    unitLabel: options?.unitLabel ?? 'سندوتش',
    imageUrl: `/assets/menus/sandwiches-morsy/${imageFile}`,
    isBestSeller: Boolean(options?.isBestSeller),
    isOnOffer: false,
    active: true,
    soldCount: options?.isBestSeller ? 74 : 31,
  };
}

/**
 * Complete menu for سندوتشات مرسي (خلف مستشفى الأطفال، مرسى مطروح) — 7 items across 3 sections.
 */
export const SANDWICHES_MORSY_MENU_PRODUCTS: SeedProductEntry[] = [
  // ── انصاص فينو ──
  smItem(
    'foul_fino',
    'نصين فول',
    'انصاص فينو',
    5,
    'foul-fino.webp',
    'نصين فينو طازج محشو فول مدمس متبل بالزيت والليمون وشرائح البصل الأحمر.',
    { isBestSeller: true, unitLabel: 'نصين فينو' }
  ),
  smItem(
    'batates_fino',
    'نصين بطاطس',
    'انصاص فينو',
    8,
    'batates-fino.webp',
    'نصين فينو طازج محشو بطاطس محمرة مقرمشة بتتبيلة مرسي الخاصة.',
    { isBestSeller: true, unitLabel: 'نصين فينو' }
  ),
  smItem(
    'betengan_fino',
    'نصين بتنجان',
    'انصاص فينو',
    8,
    'betengan-fino.webp',
    'نصين فينو محشو بتنجان مقلي متبل بالدقة والطماطم والفلفل الأخضر.',
    { unitLabel: 'نصين فينو' }
  ),
  smItem(
    'taameya_fino',
    'نصين طعميه',
    'انصاص فينو',
    5,
    'taameya-fino.webp',
    'نصين فينو محشو طعمية ساخنة مقرمشة مع شرائح الطماطم والخيار المخلل.',
    { isBestSeller: true, unitLabel: 'نصين فينو' }
  ),

  // ── شامي ──
  smItem(
    'shami_falafel',
    'رغيف شامي فلافل فقط',
    'شامي',
    10,
    'shami-falafel.webp',
    'رغيف عيش شامي طازج محشو فلافل ساخنة مع السلطة الخضراء والبصل والمخلل.',
    { isBestSeller: true, unitLabel: 'رغيف شامي' }
  ),
  smItem(
    'shami_falafel_batates_mix',
    'رغيف شامي فلافل و بطاطس ميكس',
    'شامي',
    15,
    'shami-falafel-batates-mix.webp',
    'رغيف عيش شامي غني بميكس الفلافل الساخنة والبطاطس المقرمشة مع السلطة.',
    { isBestSeller: true, unitLabel: 'رغيف شامي' }
  ),

  // ── سلطات ──
  smItem(
    'salad_duqqa_onion',
    'طبق سلطه بالدقه و البصل',
    'سلطات',
    10,
    'salad-duqqa-onion.webp',
    'طبق سلطة بلدي متبلة بالدقة الحمراء وشرائح البصل والفلفل والخيار الطازج.',
    { unitLabel: 'طبق سلطة' }
  ),
];
