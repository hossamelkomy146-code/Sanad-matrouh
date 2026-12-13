import { SeedProductEntry } from '../baseSeedProducts';

const FAHMA_MERCHANT_ID = 'matrouh-rest-fahma';
const FAHMA_MERCHANT_NAME = 'فحمة - Fahma';

function fahmaItem(
  slug: string,
  name: string,
  menuCategory: string,
  basePrice: number,
  imageFile: string,
  description: string,
  options?: {
    isBestSeller?: boolean;
    isOnOffer?: boolean;
    compareAtBasePrice?: number;
    unitLabel?: string;
  }
): SeedProductEntry {
  return {
    id: `fahma_${slug}`,
    name,
    description,
    category: 'restaurants_cafes',
    menuCategory,
    merchantId: FAHMA_MERCHANT_ID,
    merchantShopName: FAHMA_MERCHANT_NAME,
    basePrice,
    compareAtBasePrice: options?.compareAtBasePrice,
    costPrice: Math.round(basePrice * 0.74),
    stock: 50,
    unitLabel: options?.unitLabel ?? 'وجبة',
    imageUrl: `/assets/menus/fahma/${imageFile}`,
    isBestSeller: Boolean(options?.isBestSeller),
    isOnOffer: Boolean(options?.isOnOffer),
    active: true,
    soldCount: options?.isBestSeller ? 118 : 42,
  };
}

/**
 * Complete menu for فحمة - Fahma (مرسى مطروح — شارع عمر المختار) — 30 items across 5 sections,
 * featuring studio-styled grill photography and bespoke offer visuals tailored for Sanad.
 */
export const FAHMA_MENU_PRODUCTS: SeedProductEntry[] = [
  // ── عروض فحمة (7) ──
  fahmaItem(
    'offer_tikka',
    'فرخة كاملة تيكا',
    'عروض فحمة',
    325,
    'offer-tikka.webp',
    'فرخة كاملة متبلة تيكا ومشوية على الفحم مع أرز بسمتي مبهر وعيش بلدي وسلطة بلدي وطحينة بعرض خاص.',
    { isBestSeller: true, isOnOffer: true, compareAtBasePrice: 380, unitLabel: 'عرض' }
  ),
  fahmaItem(
    'offer_fahmaya',
    'وجبة فحماية (أكثر مبيعاً)',
    'عروض فحمة',
    290,
    'offer-fahmaya.webp',
    'تشكيلة مشويات فحمة الأكثر طلباً من الكفتة والسجق والشيش مع الأرز المبهر والبطاطس والعيش والطحينة.',
    { isBestSeller: true, isOnOffer: true, compareAtBasePrice: 330, unitLabel: 'عرض' }
  ),
  fahmaItem(
    'offer_hawawshi_sausage',
    'عرض حواوشي + سجق بلدي',
    'عروض فحمة',
    175,
    'offer-hawawshi-sausage.webp',
    'رغيف حواوشي لحمة بلدي مقرمش على الفحم مع سندوتش سجق بلدي مشوي وبطاطس محمرة وطحينة ومخلل.',
    { isBestSeller: true, isOnOffer: true, unitLabel: 'عرض' }
  ),
  fahmaItem(
    'offer_fahma_150',
    'عرض فحمة بـ 150',
    'عروض فحمة',
    150,
    'offer-sandwiches-box.webp',
    'بوكس التوفير من فحمة: ثنائي سندوتشات مشويات على الفحم مع بطاطس مقرمشة وطحينة ومخلل.',
    { isOnOffer: true, unitLabel: 'عرض' }
  ),
  fahmaItem(
    'offer_fahma_170',
    'عرض فحمة بـ 170',
    'عروض فحمة',
    170,
    'offer-sandwiches-box.webp',
    'عرض فحمة الاقتصادي بسندوتشين مشويات مختارة على الفحم مع بطاطس محمرة وصوص طحينة ومخلل بلدي.',
    { isOnOffer: true, unitLabel: 'عرض' }
  ),
  fahmaItem(
    'offer_fahma_180',
    'عرض فحمة بـ 180',
    'عروض فحمة',
    180,
    'offer-sandwiches-box.webp',
    'ثنائي سندوتشات كفتة ومشويات فحم مع حصة بطاطس مقرمشة وطحينة كريمية ومخلل.',
    { isOnOffer: true, unitLabel: 'عرض' }
  ),
  fahmaItem(
    'offer_fahma_200',
    'عرض فحمة بـ 200',
    'عروض فحمة',
    200,
    'offer-sandwiches-box.webp',
    'بوكس فحمة المميز بسندوتشين مشويات لحوم بلدي على الفحم مع بطاطس محمرة وطحينة ومخلل.',
    { isOnOffer: true, unitLabel: 'عرض' }
  ),

  // ── الوجبات (8) ──
  fahmaItem(
    'meal_quarter_chicken',
    'وجبة ربع فراخ (ورك)',
    'الوجبات',
    115,
    'meal-quarter-chicken.webp',
    'ربع فرخة (ورك) مشوي على الفحم بتتبيلة فحمة مع أرز وبطاطس محمرة وعيش بلدي وطحينة ومخلل.',
    { unitLabel: 'وجبة' }
  ),
  fahmaItem(
    'meal_quarter_chicken_kofta',
    'وجبة ربع فراخ (ورك) + 1/8 كفتة',
    'الوجبات',
    195,
    'meal-quarter-chicken-kofta.webp',
    'ربع فرخة (ورك) مشوي مع ثمن كيلو كفتة بلدي على الفحم، تقدم مع أرز وبطاطس وعيش وطحينة ومخلل.',
    { unitLabel: 'وجبة' }
  ),
  fahmaItem(
    'meal_quarter_mix',
    'وجبة ربع مشكل (كفتة وسجق)',
    'الوجبات',
    200,
    'meal-quarter-mix.webp',
    'ربع كيلو مشويات مشكل كفتة بلدي وسجق مشوي على الفحم مع أرز وبطاطس محمرة وعيش وطحينة ومخلل.',
    { unitLabel: 'وجبة' }
  ),
  fahmaItem(
    'meal_kofta_osool',
    'وجبة كفتة على الأصول',
    'الوجبات',
    200,
    'meal-kofta-osool.webp',
    'أصابع كفتة لحمة بلدي مشوية على الفحم على أرز مبهر مع بطاطس محمرة وعيش بلدي وطحينة وسلطة.',
    { isBestSeller: true, unitLabel: 'وجبة' }
  ),
  fahmaItem(
    'meal_third_mix',
    'وجبة تلت مشكل',
    'الوجبات',
    325,
    'meal-third-mix.webp',
    'تلت كيلو مشكل فاخر من الطرب والكفتة والسجق البلدي على الفحم مع أرز وبطاطس وعيش وطحينة ومخلل.',
    { unitLabel: 'وجبة' }
  ),
  fahmaItem(
    'whole_chicken',
    'فرخة كاملة',
    'الوجبات',
    380,
    'whole-chicken.webp',
    'فرخة كاملة مشوية على الفحم بتتبيلة فحمة الشرقية تقدم مع بطاطس محمرة وعيش بلدي وطحينة ومخلل.',
    { isBestSeller: true, unitLabel: 'وجبة' }
  ),
  fahmaItem(
    'meal_fahma',
    'وجبة فحمة',
    'الوجبات',
    425,
    'meal-fahma.webp',
    'صينية وجبة فحمة الغنية بمشويات الكفتة والفراخ على أرز مبهر مع بطاطس محمرة وعيش بلدي وسلطات.',
    { isBestSeller: true, unitLabel: 'وجبة' }
  ),
  fahmaItem(
    'half_kofta',
    'نص كفتة',
    'الوجبات',
    425,
    'half-kofta.webp',
    'نصف كيلو كفتة لحم بلدي مشوية على الفحم تقدم مع أرز مبهر وبطاطس محمرة وعيش بلدي وطحينة وسلطة.',
    { isBestSeller: true, unitLabel: 'وجبة' }
  ),

  // ── مشويات بالكيلو والعزومات (5) ──
  fahmaItem(
    'farhet_eleila',
    'فرحة العيلة',
    'مشويات بالكيلو والعزومات',
    777,
    'farhet-eleila.webp',
    'صينية عائلية متكاملة تضم تشكيلة مشويات الكفتة والفراخ على الفحم مع بطاطس محمرة وعيش وسلطات وطحينة.',
    { isBestSeller: true, unitLabel: 'صينية' }
  ),
  fahmaItem(
    'kilo_kofta',
    'كيلو كفتة',
    'مشويات بالكيلو والعزومات',
    850,
    'kilo-kofta.webp',
    'كيلو كفتة لحم بلدي صافي مشوية على الفحم بتتبيلة فحمة الأصيلة مع عيش بلدي وطحينة وسلطة.',
    { isBestSeller: true, unitLabel: 'كيلو' }
  ),
  fahmaItem(
    'kilo_sausage',
    'كيلو سجق بلدي مشوي',
    'مشويات بالكيلو والعزومات',
    850,
    'kilo-sausage.webp',
    'كيلو سجق بلدي طازج مشوي على الفحم ببهارات فحمة الخاصة يقدم مع عيش بلدي وسلطات.',
    { unitLabel: 'كيلو' }
  ),
  fahmaItem(
    'kilo_mixed_meat',
    'كيلو مشكل (لحوم)',
    'مشويات بالكيلو والعزومات',
    1100,
    'kilo-mixed-meat.webp',
    'كيلو مشويات لحوم بلدي مشكل من الكفتة والطرب والكباب والريش مشوي على الفحم مع عيش وسلطات.',
    { isBestSeller: true, unitLabel: 'كيلو' }
  ),
  fahmaItem(
    'azouma_malakeya',
    'العزومة الملكية',
    'مشويات بالكيلو والعزومات',
    1550,
    'azouma-malakeya.webp',
    'أضخم صينية عزومات من فحمة بتشكيلة فاخرة من مشويات اللحوم والفراخ والكفتة مع الأرز والبطاطس والسلطات.',
    { isBestSeller: true, unitLabel: 'صينية' }
  ),

  // ── الحواوشي والسندوتشات (7) ──
  fahmaItem(
    'hawawshi_classic',
    'حواوشي',
    'الحواوشي والسندوتشات',
    75,
    'hawawshi-classic.webp',
    'رغيف حواوشي لحمة بلدي متبل بخلطة فحمة الشرقية ومشوي حتى القرمشة.',
    { isBestSeller: true, unitLabel: 'رغيف' }
  ),
  fahmaItem(
    'hawawshi_primo',
    'حواوشي بريمو',
    'الحواوشي والسندوتشات',
    95,
    'hawawshi-primo.webp',
    'رغيف حواوشي بريمو بحشوة لحمة بلدي مضاعفة وتتبيلة فحم غنية.',
    { isBestSeller: true, unitLabel: 'رغيف' }
  ),
  fahmaItem(
    'sandwich_kofta',
    'كفتة',
    'الحواوشي والسندوتشات',
    80,
    'sandwich-kofta.webp',
    'سندوتش كفتة لحمة بلدي مشوية على الفحم مع طحينة ومخلل.',
    { unitLabel: 'سندوتش' }
  ),
  fahmaItem(
    'sandwich_pane',
    'بانية مشوي',
    'الحواوشي والسندوتشات',
    80,
    'sandwich-pane.webp',
    'سندوتش صدور فراخ بانية مشوية على الفحم مع طحينة ومخلل.',
    { unitLabel: 'سندوتش' }
  ),
  fahmaItem(
    'sandwich_shish',
    'شيش طاووق',
    'الحواوشي والسندوتشات',
    90,
    'sandwich-shish.webp',
    'سندوتش شيش طاووق فراخ متبلة ومشوية على الفحم مع طحينة ومخلل.',
    { unitLabel: 'سندوتش' }
  ),
  fahmaItem(
    'sandwich_kofta_osool',
    'كفتة على الأصول',
    'الحواوشي والسندوتشات',
    95,
    'sandwich-kofta-osool.webp',
    'سندوتش كفتة فحمة على الأصول بحشوة وفيرة وصوص طحينة ومخلل بلدي.',
    { isBestSeller: true, unitLabel: 'سندوتش' }
  ),
  fahmaItem(
    'sandwich_tarb',
    'طرب',
    'الحواوشي والسندوتشات',
    120,
    'sandwich-tarb.webp',
    'سندوتش طرب بلدي مشوي على الفحم غني بالنكهة مع طحينة ومخلل.',
    { isBestSeller: true, unitLabel: 'سندوتش' }
  ),

  // ── السلطات والمقبلات (3) ──
  fahmaItem(
    'baladi_salad',
    'سلطة بلدي',
    'السلطات والمقبلات',
    10,
    'baladi-salad.webp',
    'سلطة خضراء بلدي طازجة من الطماطم والخيار والخس والبقدونس بتتبيلة الليمون والكمون.',
    { unitLabel: 'علبة' }
  ),
  fahmaItem(
    'torshi',
    'طرشي',
    'السلطات والمقبلات',
    10,
    'torshi.webp',
    'مخلل طرشي بلدي مشكل مقرمش يفتح الشهية بجانب المشويات والحواوشي.',
    { unitLabel: 'علبة' }
  ),
  fahmaItem(
    'salad_water',
    'مياه سلطة',
    'السلطات والمقبلات',
    15,
    'salad-water.webp',
    'كوب مياه سلطة بلدي مبهرة بالكمون والشطة والليمون — الرفيق الأصيل للمشويات.',
    { unitLabel: 'كوب' }
  ),
];
