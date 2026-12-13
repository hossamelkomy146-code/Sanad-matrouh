import { SeedProductEntry } from '../baseSeedProducts';

const REZK_MERCHANT_ID = 'matrouh-rest-rezk-abdo-kofta';
const REZK_MERCHANT_NAME = 'رزق عبده كفته';

function rezkItem(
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
    id: `rezk_kofta_${slug}`,
    name,
    description,
    category: 'restaurants_cafes',
    menuCategory,
    merchantId: REZK_MERCHANT_ID,
    merchantShopName: REZK_MERCHANT_NAME,
    basePrice,
    compareAtBasePrice: options?.compareAtBasePrice,
    costPrice: Math.round(basePrice * 0.74),
    stock: 50,
    unitLabel: options?.unitLabel ?? 'طبق',
    imageUrl: `/assets/menus/rezk-abdo-kofta/${imageFile}`,
    isBestSeller: Boolean(options?.isBestSeller),
    isOnOffer: Boolean(options?.isOnOffer),
    active: true,
    soldCount: options?.isBestSeller ? 116 : 44,
  };
}

/**
 * Complete menu for رزق عبده كفته (شارع التحرير بجوار بنك مصر، مرسى مطروح) — 30 items across 5 sections,
 * restyled in Sanad's warm artisanal cream-stone studio aesthetic with bespoke AI visuals for offers and signature sandwiches.
 */
export const REZK_ABDO_KOFTA_MENU_PRODUCTS: SeedProductEntry[] = [
  // ── العروض والميكسات (5) ──
  rezkItem(
    'mix_saada',
    'ميكس السعادة',
    'العروض والميكسات',
    300,
    'mix-saada.webp',
    'تشكيلة مشويات فاخرة على الفحم من الكفتة والكباب والفراخ المشوية مع أرز بسمتي وعيش بلدي وطحينة بعرض خاص.',
    { isBestSeller: true, isOnOffer: true, compareAtBasePrice: 350, unitLabel: 'عرض' }
  ),
  rezkItem(
    'mix_rezk',
    'ميكس رزق',
    'العروض والميكسات',
    200,
    'mix-rezk.webp',
    'وجبة ميكس رزق الاقتصادية بمشويات الكفتة والشيش طاووق على الفحم مع أرز بسمتي مبهر وبطاطس وطحينة.',
    { isBestSeller: true, isOnOffer: true, compareAtBasePrice: 250, unitLabel: 'عرض' }
  ),
  rezkItem(
    'tray_moallem',
    'صنية المعلم',
    'العروض والميكسات',
    776,
    'tray-moallem.webp',
    'صنية عزومات المعلم بعرض مميز تضم تشكيلة مشويات الكفتة والكباب والطرب والفراخ والمحشي على أرز بسمتي مع السلطات.',
    { isBestSeller: true, isOnOffer: true, compareAtBasePrice: 850, unitLabel: 'صينية' }
  ),
  rezkItem(
    'mix_200',
    'ميكس 200',
    'العروض والميكسات',
    200,
    'mix-200.webp',
    'صينية ميكس مشويات فحم ساخنة تضم كفتة وفراخ مشوية وشيش طاووق على أرز بسمتي مبهر وخضار مشوي.',
    { unitLabel: 'وجبة' }
  ),
  rezkItem(
    'mix_300',
    'ميكس 300',
    'العروض والميكسات',
    300,
    'mix-300.webp',
    'صينية ميكس مشويات لحوم وفراخ مشبعة من الكفتة والسجق والشيش على أرز بسمتي مبهر وفلفل مشوي.',
    { isBestSeller: true, unitLabel: 'وجبة' }
  ),

  // ── الصواني والعزومات (4) ──
  rezkItem(
    'tray_mazag',
    'صنية المزاج',
    'الصواني والعزومات',
    1100,
    'tray-mazag.webp',
    'صنية عائلية عامرة بمشويات الكفتة والكباب والطرب والمحاشي المتنوعة على أرز بسمتي مع السلطات والعيش.',
    { isBestSeller: true, unitLabel: 'صينية' }
  ),
  rezkItem(
    'tray_kabeer',
    'صنية الكبير',
    'الصواني والعزومات',
    1350,
    'tray-kabeer.webp',
    'صنية الكبير الغنية بتشكيلة مشويات اللحوم البلدي والفراخ والكفتة على أرز بسمتي مبهر لتكفي العائلة.',
    { isBestSeller: true, unitLabel: 'صينية' }
  ),
  rezkItem(
    'tray_sahab',
    'صنية الصحاب',
    'الصواني والعزومات',
    1400,
    'tray-sahab.webp',
    'صنية الصحاب للجمعات بتشكيلة كاملة من الكفتة والريش والشيش والمحاشي المشكلة على أرز بسمتي.',
    { isBestSeller: true, unitLabel: 'صينية' }
  ),
  rezkItem(
    'tray_eila',
    'صنية العيله',
    'الصواني والعزومات',
    1950,
    'tray-eila.webp',
    'أضخم صنية عزومات من رزق عبده كفتة بتوليفة ملكية من كل المشويات والمحاشي والأرز البسمتي للولائم.',
    { isBestSeller: true, unitLabel: 'صينية' }
  ),

  // ── المشويات والحمام (8) ──
  rezkItem(
    'quarter_chicken',
    'ربع فراخ',
    'المشويات والحمام',
    75,
    'quarter-chicken.webp',
    'ربع فرخة مشوية على الفحم بتتبيلة رزق عبده كفتة الشرقية الأصيلة.',
    { unitLabel: 'قطعة' }
  ),
  rezkItem(
    'half_shish_chicken',
    '1/2 فراخ شيش',
    'المشويات والحمام',
    155,
    'half-shish-chicken.webp',
    'نصف فرخة شيش مخلية متبلة ومشوية على الفحم حتى النضج المثالي.',
    { unitLabel: 'نصف فرخة' }
  ),
  rezkItem(
    'single_pigeon',
    'فرد حمام',
    'المشويات والحمام',
    200,
    'single-pigeon.webp',
    'فرد حمام بلدي محشي فريك أو أرز بالخلطة ومحمر ساخناً بتتبيلة مميزة.',
    { isBestSeller: true, unitLabel: 'فرد' }
  ),
  rezkItem(
    'quarter_kofta',
    '1/4 كفته',
    'المشويات والحمام',
    240,
    'quarter-kofta.webp',
    'ربع كيلو كفتة لحم بلدي ضاني وبتلو مشوية على الفحم على أصولها.',
    { isBestSeller: true, unitLabel: 'ربع كيلو' }
  ),
  rezkItem(
    'quarter_tarb',
    '1/4 طرب',
    'المشويات والحمام',
    250,
    'quarter-tarb.webp',
    'ربع كيلو طرب بلدي مشوي على الفحم غني بالنكهة مع خضار مشوي.',
    { isBestSeller: true, unitLabel: 'ربع كيلو' }
  ),
  rezkItem(
    'quarter_kebab',
    '1/4 كباب',
    'المشويات والحمام',
    290,
    'quarter-kebab.webp',
    'ربع كيلو كباب لحم بلدي طري متبل ومشوي على الفحم.',
    { isBestSeller: true, unitLabel: 'ربع كيلو' }
  ),
  rezkItem(
    'pair_pigeon',
    'جوز حمام',
    'المشويات والحمام',
    400,
    'pair-pigeon.webp',
    'جوز حمام بلدي محشي بالخلطة المصرية الأصيلة ومحمر ذهبياً يقدم ساخناً.',
    { isBestSeller: true, unitLabel: 'جوز' }
  ),
  rezkItem(
    'third_ribs',
    '1/3 ريش',
    'المشويات والحمام',
    485,
    'third-ribs.webp',
    'تلت كيلو ريش ضاني بلدي مشوية على الفحم بتتبيلة الحاتي المميزة.',
    { isBestSeller: true, unitLabel: 'تلت كيلو' }
  ),

  // ── الوجبات (3) ──
  rezkItem(
    'meal_quarter_chicken',
    'وجبة ربع فراخ + أرز + خضار + شوربة',
    'الوجبات',
    165,
    'meal-quarter-chicken.webp',
    'وجبة متكاملة تضم ربع فرخة مشوية على الفحم مع أرز بالشعرية وطاجن خضار وشوربة لسان عصفور ساخنة.',
    { unitLabel: 'وجبة' }
  ),
  rezkItem(
    'meal_single_pigeon',
    'وجبة فرد حمام + خضار + شوربة',
    'الوجبات',
    270,
    'meal-single-pigeon.webp',
    'فرد حمام محشي بالخلطة يقدم مع طاجن خضار مطبوخ وشوربة ساخنة.',
    { unitLabel: 'وجبة' }
  ),
  rezkItem(
    'meal_quarter_kofta',
    'وجبة ربع كفتة + أرز + خضار + شوربة',
    'الوجبات',
    330,
    'meal-quarter-kofta.webp',
    'ربع كيلو كفتة بلدي مشوية على الفحم تقدم مع أرز وطاجن خضار وشوربة ساخنة.',
    { isBestSeller: true, unitLabel: 'وجبة' }
  ),

  // ── السندوتشات والأطباق الجانبية (10) ──
  rezkItem(
    'sandwich_kofta',
    'سندوتش كفتة',
    'السندوتشات والأطباق الجانبية',
    55,
    'sandwich-kofta.webp',
    'سندوتش كفتة بلدي مشوية على الفحم في عيش بلدي ساخن مع بقدونس وطماطم وطحينة.',
    { isBestSeller: true, unitLabel: 'سندوتش' }
  ),
  rezkItem(
    'sandwich_tarb',
    'سندوتش طرب',
    'السندوتشات والأطباق الجانبية',
    65,
    'sandwich-tarb.webp',
    'سندوتش طرب بلدي مشوي على الفحم في عيش بلدي محمص مع طحينة وخضار طازج.',
    { isBestSeller: true, unitLabel: 'سندوتش' }
  ),
  rezkItem(
    'hawawshi',
    'حواوشي',
    'السندوتشات والأطباق الجانبية',
    70,
    'hawawshi.webp',
    'رغيف حواوشي لحمة بلدي متبل بخلطة رزق عبده كفتة ومشوي على الفحم حتى القرمشة.',
    { isBestSeller: true, unitLabel: 'رغيف' }
  ),
  rezkItem(
    'sandwich_kebab',
    'سندوتش كباب',
    'السندوتشات والأطباق الجانبية',
    90,
    'sandwich-kebab.webp',
    'سندوتش كباب لحم بلدي مشوي على الفحم في عيش بلدي ساخن مع خضار وطحينة.',
    { unitLabel: 'سندوتش' }
  ),
  rezkItem(
    'vermicelli_rice',
    'أرز شعرية',
    'السندوتشات والأطباق الجانبية',
    30,
    'vermicelli-rice.webp',
    'طبق أرز مصري مفلفل بالشعرية المحمرة والسمن البلدي.',
    { unitLabel: 'طبق' }
  ),
  rezkItem(
    'molokhia',
    'ملوخية',
    'السندوتشات والأطباق الجانبية',
    40,
    'molokhia.webp',
    'طاجن ملوخية خضراء مصرية بالطشة والكزبرة والثوم تقدم ساخنة.',
    { unitLabel: 'طاجن' }
  ),
  rezkItem(
    'basmati_rice',
    'أرز بسمتي',
    'السندوتشات والأطباق الجانبية',
    60,
    'basmati-rice.webp',
    'طبق أرز بسمتي ذهبي مبهر بالتوابل الشرقية — الرفيق المثالي للمشويات.',
    { unitLabel: 'طبق' }
  ),
  rezkItem(
    'pasta_spaghetti',
    'مكرونة اسباجيتي',
    'السندوتشات والأطباق الجانبية',
    60,
    'pasta-spaghetti.webp',
    'طبق مكرونة اسباجيتي ساخنة بالصلصة الحمراء المتسبكة والفلفل الأخضر.',
    { unitLabel: 'طبق' }
  ),
  rezkItem(
    'pasta_mebakbaka',
    'مكرونة مبكبكة',
    'السندوتشات والأطباق الجانبية',
    60,
    'pasta-mebakbaka.webp',
    'طاجن مكرونة مبكبكة مطروحي ساخنة بالصلصة المتبلة الغنية.',
    { isBestSeller: true, unitLabel: 'طاجن' }
  ),
  rezkItem(
    'half_mahashi',
    '1/2 محاشي',
    'السندوتشات والأطباق الجانبية',
    150,
    'half-mahashi.webp',
    'نصف كيلو محاشي مشكلة ساخنة من ورق العنب والكرنب والفلفل والكوسة والباذنجان.',
    { isBestSeller: true, unitLabel: 'نصف كيلو' }
  ),
];
