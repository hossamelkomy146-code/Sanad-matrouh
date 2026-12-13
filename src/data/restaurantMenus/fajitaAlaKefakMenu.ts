import { SeedProductEntry } from '../baseSeedProducts';

const FK_MERCHANT_ID = 'matrouh-rest-fajita-ala-kefak';
const FK_MERCHANT_NAME = 'فاهيتا على كيفك';

function fkItem(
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
    id: `fk_${slug}`,
    name,
    description,
    category: 'restaurants_cafes',
    menuCategory,
    merchantId: FK_MERCHANT_ID,
    merchantShopName: FK_MERCHANT_NAME,
    basePrice,
    costPrice: Math.round(basePrice * 0.76),
    stock: 60,
    unitLabel: options?.unitLabel ?? 'وجبة / صنف',
    imageUrl,
    isBestSeller: Boolean(options?.isBestSeller),
    isOnOffer: false,
    active: true,
    soldCount: options?.isBestSeller ? 54 : 16,
  };
}

const IMG = (file: string) => `/assets/menus/fajita-ala-kefak/${file}`;

/**
 * Complete menu for فاهيتا على كيفك (علم الروم - مرسى مطروح) — 17 items across 5 sections.
 */
export const FAJITA_ALA_KEFAK_MENU_PRODUCTS: SeedProductEntry[] = [
  // ── الفتة ──
  fkItem(
    'fatta_fajita',
    'فتة فاهيتا',
    'الفتة',
    110,
    IMG('fatta-fajita.webp'),
    'طبق فتة فاهيتا دجاج بالفلفل الألوان والأرز البسمتي المبهر وصوص الثومية والعيش المحمص.',
    { isBestSeller: true, unitLabel: 'طبق فتة' }
  ),
  fkItem(
    'fatta_crispy',
    'فتة كرسبي',
    'الفتة',
    110,
    '/src/assets/images/fk_fatta_crispy_1796501397577.jpg',
    'فتة دجاج كرسبي مقرمش فوق الأرز البسمتي الأصفر مع العيش المحمص والثومية.',
    { isBestSeller: true, unitLabel: 'طبق فتة' }
  ),
  fkItem(
    'fatta_zinger',
    'فتة زنجر',
    'الفتة',
    110,
    IMG('fatta-zinger.webp'),
    'فتة دجاج زنجر سبايسي مقرمش مع الأرز الأصفر والصوصات والخبز المحمص.',
    { unitLabel: 'طبق فتة' }
  ),

  // ── السندوتشات ──
  fkItem(
    'fajita_sandwich',
    'سندوتش فاهيتا',
    'السندوتشات',
    70,
    IMG('fajita-sandwich.webp'),
    'سندوتش فاهيتا دجاج متبل بالفلفل والبصل المكرمل والجبن في خبز صاج محمص.',
    { isBestSeller: true, unitLabel: 'سندوتش' }
  ),
  fkItem(
    'crispy_sandwich',
    'سندوتش كرسبي',
    'السندوتشات',
    70,
    IMG('crispy-sandwich.webp'),
    'سندوتش دجاج كرسبي مقرمش مع صوص الثومية والمخلل في خبز سوري محمص.',
    { isBestSeller: true, unitLabel: 'سندوتش' }
  ),
  fkItem(
    'zinger_sandwich',
    'سندوتش زنجر',
    'السندوتشات',
    70,
    IMG('zinger-sandwich.webp'),
    'سندوتش دجاج زنجر سبايسي مقرمش بالخس والصوص الحار في خبز صاج.',
    { unitLabel: 'سندوتش' }
  ),
  fkItem(
    'fries_jumbo_half',
    'سندوتش بطاطس جامبو نص متر',
    'السندوتشات',
    50,
    IMG('fries-jumbo-half.webp'),
    'سندوتش بطاطس سوري جامبو نصف متر محشو بطاطس مقرمشة وثومية ومخلل.',
    { isBestSeller: true, unitLabel: 'سندوتش جامبو' }
  ),
  fkItem(
    'fries_saroukh_large',
    'سندوتش بطاطس صاروخ كبير',
    'السندوتشات',
    35,
    '/src/assets/images/fk_fries_saroukh_1796501398194.jpg',
    'سندوتش بطاطس صاروخ كبير في خبز سوري محمص مع الثومية والخيار المخلل.',
    { unitLabel: 'سندوتش كبير' }
  ),
  fkItem(
    'fries_medium',
    'سندوتش بطاطس وسط',
    'السندوتشات',
    25,
    IMG('fries-medium.webp'),
    'سندوتش بطاطس سوري وسط مقرمش مع صوص الثومية والمخلل.',
    { unitLabel: 'سندوتش وسط' }
  ),

  // ── الوجبات العربي ──
  fkItem(
    'fajita_arabi_meal',
    'وجبة فاهيتا عربي',
    'الوجبات العربي',
    110,
    IMG('fajita-arabi-meal.webp'),
    'قطع سوري فاهيتا عربي مشوية مع بطاطس محمرة وعلبتين ثومية وصوص ومخلل.',
    { isBestSeller: true, unitLabel: 'وجبة عربي' }
  ),
  fkItem(
    'crispy_arabi_meal',
    'وجبة كرسبي عربي',
    'الوجبات العربي',
    110,
    IMG('crispy-arabi-meal.webp'),
    'قطع سوري كرسبي عربي مقرمشة مع بطاطس محمرة وثومية وصوص ومخلل.',
    { unitLabel: 'وجبة عربي' }
  ),
  fkItem(
    'zinger_arabi_meal',
    'وجبة زنجر عربي',
    'الوجبات العربي',
    110,
    '/src/assets/images/fk_zinger_arabi_1796501399615.jpg',
    'قطع سوري زنجر سبايسي عربي مع بطاطس محمرة وثومية وصوص حار.',
    { unitLabel: 'وجبة عربي' }
  ),

  // ── الوجبات ──
  fkItem(
    'fajita_meal',
    'وجبة فاهيتا',
    'الوجبات',
    130,
    IMG('fajita-meal.webp'),
    'وجبة فاهيتا دجاج كاملة مع أرز بسمتي أصفر وبطاطس محمرة وخبز وثومية.',
    { isBestSeller: true, unitLabel: 'وجبة كاملة' }
  ),
  fkItem(
    'crispy_meal',
    'وجبة كرسبي',
    'الوجبات',
    130,
    '/src/assets/images/fk_crispy_meal_1796501402018.jpg',
    'وجبة دجاج كرسبي كاملة مع أرز بسمتي وبطاطس مقرمشة وخبز وثومية وصلصة.',
    { unitLabel: 'وجبة كاملة' }
  ),
  fkItem(
    'zinger_meal',
    'وجبة زنجر',
    'الوجبات',
    130,
    IMG('zinger-meal.webp'),
    'وجبة دجاج زنجر سبايسي كاملة مع أرز بسمتي وبطاطس محمرة وخبز وصوصات.',
    { unitLabel: 'وجبة كاملة' }
  ),

  // ── الإضافات ──
  fkItem(
    'fries_packet_small',
    'باكت بطاطس صغير',
    'الإضافات',
    30,
    IMG('fries-small.webp'),
    'باكت بطاطس محمرة ذهبية مقرمشة حجم صغير.',
    { unitLabel: 'باكت صغير' }
  ),
  fkItem(
    'fries_packet_large',
    'باكت بطاطس كبير',
    'الإضافات',
    50,
    IMG('fries-large.webp'),
    'باكت بطاطس محمرة ذهبية مقرمشة حجم كبير عائلي.',
    { unitLabel: 'باكت كبير' }
  ),
];
