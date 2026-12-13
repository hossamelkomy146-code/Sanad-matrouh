import { SeedProductEntry } from '../baseSeedProducts';

const SF_MERCHANT_ID = 'matrouh-rest-sofret-farha';
const SF_MERCHANT_NAME = 'Sofret Farha';

function sfItem(
  slug: string,
  name: string,
  menuCategory: string,
  basePrice: number,
  imageUrl: string,
  description: string,
  options?: {
    compareAtBasePrice?: number;
    isOnOffer?: boolean;
    isBestSeller?: boolean;
    unitLabel?: string;
  }
): SeedProductEntry {
  const isOnOffer = Boolean(options?.isOnOffer);
  return {
    id: `sf_${slug}`,
    name,
    description,
    category: 'restaurants_cafes',
    menuCategory,
    merchantId: SF_MERCHANT_ID,
    merchantShopName: SF_MERCHANT_NAME,
    basePrice,
    compareAtBasePrice: options?.compareAtBasePrice,
    costPrice: Math.round(basePrice * 0.76),
    stock: 40,
    unitLabel: options?.unitLabel ?? 'طاجن بيتي',
    imageUrl,
    isBestSeller: Boolean(options?.isBestSeller),
    isOnOffer,
    active: true,
    soldCount: isOnOffer ? 66 : options?.isBestSeller ? 42 : 21,
  };
}

/**
 * Complete menu for Sofret Farha / سفرة فرحة (أمام أحمد النساج — مرسى مطروح) — 6 items across 2 sections.
 */
export const SOFRET_FARHA_MENU_PRODUCTS: SeedProductEntry[] = [
  // ── عروض سفرة فرحة (Active Offers) ──
  sfItem(
    'offer_tawfeer',
    'عرض التوفير',
    'عروض سفرة فرحة',
    290,
    '/src/assets/images/sf_offer_tawfeer_1796502905336.jpg',
    'عرض التوفير من سفرة فرحة: طاجن نيجرسكو فراخ + طاجن مكرونة بشاميل لحمة مفرومة بخصم 40 ج.م.',
    { compareAtBasePrice: 330, isOnOffer: true, isBestSeller: true, unitLabel: 'عرض طاجنين' }
  ),
  sfItem(
    'offer_bechamel_farha',
    'بشاميل فرحة',
    'عروض سفرة فرحة',
    320,
    '/src/assets/images/sf_offer_bechamel_farha_1796502903690.jpg',
    'عرض اليوم من سفرة فرحة: اثنين طاجن مكرونة بالبشاميل بيتي (لحمة بلدي أو سجق بلدي) بسعر موفّر.',
    { compareAtBasePrice: 360, isOnOffer: true, isBestSeller: true, unitLabel: 'عرض طاجنين' }
  ),

  // ── طواجن البشاميل والنيجرسكو ──
  sfItem(
    'bechamel_seafood',
    'بشاميل سي فود',
    'طواجن البشاميل والنيجرسكو',
    230,
    '/src/assets/images/sf_bechamel_seafood_1796502904569.jpg',
    'طاجن مكرونة بشاميل سي فود غني بالجمبري والكاليماري وصوص البشاميل الكريمي والجبن المخبوز.',
    { isBestSeller: true, unitLabel: 'طاجن سي فود' }
  ),
  sfItem(
    'bechamel_beef',
    'بشاميل باللحمة المفرومة',
    'طواجن البشاميل والنيجرسكو',
    180,
    '/src/assets/images/sf_bechamel_beef_1796502905413.jpg',
    'طاجن مكرونة بالبشاميل البيتي بحشوة لحمة مفرومة بلدي متبلة ووش ذهبي مقرمش.',
    { isBestSeller: true, unitLabel: 'طاجن بشاميل' }
  ),
  sfItem(
    'negresco_sogoq',
    'نيجرسكو سجق',
    'طواجن البشاميل والنيجرسكو',
    180,
    '/src/assets/images/sf_negresco_sogoq_1796502906386.jpg',
    'طاجن مكرونة نيجرسكو بقطع السجق البلدي والفلفل الألوان والزيتون وصوص أبيض وموتزاريلا.',
    { unitLabel: 'طاجن نيجرسكو' }
  ),
  sfItem(
    'negresco_chicken',
    'نيجرسكو فراخ',
    'طواجن البشاميل والنيجرسكو',
    150,
    '/src/assets/images/sf_negresco_chicken_1796502906405.jpg',
    'طاجن مكرونة نيجرسكو بقطع الفراخ المتبلة والمشروم والزيتون وصوص الجبن الكريمي.',
    { isBestSeller: true, unitLabel: 'طاجن نيجرسكو' }
  ),
];
