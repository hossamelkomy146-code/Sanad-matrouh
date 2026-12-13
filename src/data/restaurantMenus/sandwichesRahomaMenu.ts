import { SeedProductEntry } from '../baseSeedProducts';

const SR_MERCHANT_ID = 'matrouh-rest-sandwiches-rahoma';
const SR_MERCHANT_NAME = 'سندوتشات رحومة';

function srItem(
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
    id: `sr_${slug}`,
    name,
    description,
    category: 'restaurants_cafes',
    menuCategory,
    merchantId: SR_MERCHANT_ID,
    merchantShopName: SR_MERCHANT_NAME,
    basePrice,
    costPrice: Math.round(basePrice * 0.7),
    stock: 70,
    unitLabel: options?.unitLabel ?? 'نصين فينو',
    imageUrl: `/assets/menus/sandwiches-rahoma/${imageFile}`,
    isBestSeller: Boolean(options?.isBestSeller),
    isOnOffer: false,
    active: true,
    soldCount: options?.isBestSeller ? 82 : 45,
  };
}

/**
 * Complete menu for سندوتشات رحومة (بجوار ماركت المدهش، مرسى مطروح) — 2 items across 2 sections.
 */
export const SANDWICHES_RAHOMA_MENU_PRODUCTS: SeedProductEntry[] = [
  srItem(
    'falafel_fino',
    'نصين فلافل',
    'فلافل',
    5,
    'falafel-fino.webp',
    'نصين عيش فينو طازج محشو فلافل ساخنة مقرمشة مع شرائح الطماطم الطازجة.',
    { isBestSeller: true }
  ),
  srItem(
    'foul_fino',
    'نصين فول',
    'فول',
    5,
    'foul-fino.webp',
    'نصين عيش فينو طازج محشو فول مدمس ساخن متبل على طريقة رحومة.',
    { isBestSeller: true }
  ),
];
