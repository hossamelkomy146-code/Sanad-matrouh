import { MealAddonOption } from '../../types';
import { SeedProductEntry } from '../baseSeedProducts';

const MOFTAH_MERCHANT_ID = 'matrouh-rest-moftah-el-sayed';
const MOFTAH_MERCHANT_NAME = 'مطعم مفتاح السيد';

const HAWAWSHI_CHEESE_ADDON: MealAddonOption[] = [{ label: 'إضافة جبنة', price: 20 }];

function moftahItem(
  slug: string,
  name: string,
  menuCategory: string,
  basePrice: number,
  imageUrl: string,
  description: string,
  options?: {
    isBestSeller?: boolean;
    unitLabel?: string;
    mealAddons?: MealAddonOption[];
  }
): SeedProductEntry {
  return {
    id: `moftah_el_sayed_${slug}`,
    name,
    description,
    category: 'restaurants_cafes',
    menuCategory,
    merchantId: MOFTAH_MERCHANT_ID,
    merchantShopName: MOFTAH_MERCHANT_NAME,
    basePrice,
    costPrice: Math.round(basePrice * 0.74),
    stock: 60,
    unitLabel: options?.unitLabel ?? 'طبق',
    imageUrl,
    isBestSeller: Boolean(options?.isBestSeller),
    isOnOffer: false,
    mealAddons: options?.mealAddons,
    active: true,
    soldCount: options?.isBestSeller ? 148 : 49,
  };
}

/**
 * Complete active menu for مطعم مفتاح السيد (شارع إسكندرية أمام صبحي العطار، مرسى مطروح)
 * 46 verified items across 7 sections, including +20 EGP cheese add-on option on all hawawshi items.
 */
export const MOFTAH_EL_SAYED_MENU_PRODUCTS: SeedProductEntry[] = [
  // ── الحواوشي (9) ──
  moftahItem(
    'hawawshi_ady',
    'حواوشي عادي',
    'الحواوشي',
    45,
    '/assets/menus/fahma/hawawshi-classic.webp',
    'رغيف حواوشي بلدي محشو لحم مفروم متبل ومخبوز مقرمش — متاح إضافة جبنة (+20 ج.م).',
    { isBestSeller: true, unitLabel: 'رغيف', mealAddons: HAWAWSHI_CHEESE_ADDON }
  ),
  moftahItem(
    'hawawshi_makhsoos_small',
    'حواوشي مخصوص صغير',
    'الحواوشي',
    80,
    '/assets/menus/fahma/hawawshi-primo.webp',
    'حواوشي مخصوص بحشو لحم بلدي إضافي وتوابل مفتاح السيد (حجم صغير) — متاح إضافة جبنة (+20 ج.م).',
    { unitLabel: 'رغيف', mealAddons: HAWAWSHI_CHEESE_ADDON }
  ),
  moftahItem(
    'hawawshi_makhsoos_large',
    'حواوشي مخصوص كبير',
    'الحواوشي',
    95,
    '/assets/menus/fahma/hawawshi-primo.webp',
    'حواوشي مخصوص بحشو لحم بلدي وفير ومقرمش (حجم كبير) — متاح إضافة جبنة (+20 ج.م).',
    { isBestSeller: true, unitLabel: 'رغيف', mealAddons: HAWAWSHI_CHEESE_ADDON }
  ),
  moftahItem(
    'hawawshi_sogoq_makhsoos_small',
    'حواوشي سجق مخصوص صغير',
    'الحواوشي',
    80,
    '/assets/menus/el-ahrar/hawawshi-ahrar.webp',
    'حواوشي سجق بلدي مخصوص بالتوابل والفلفل (حجم صغير) — متاح إضافة جبنة (+20 ج.م).',
    { unitLabel: 'رغيف', mealAddons: HAWAWSHI_CHEESE_ADDON }
  ),
  moftahItem(
    'hawawshi_sogoq_makhsoos_large',
    'حواوشي سجق مخصوص كبير',
    'الحواوشي',
    95,
    '/assets/menus/el-ahrar/hawawshi-ahrar.webp',
    'حواوشي سجق بلدي مخصوص بحشو وفير (حجم كبير) — متاح إضافة جبنة (+20 ج.م).',
    { unitLabel: 'رغيف', mealAddons: HAWAWSHI_CHEESE_ADDON }
  ),
  moftahItem(
    'hawawshi_wesh_pizza_small',
    'حواوشي وش بيتزا صغير',
    'الحواوشي',
    100,
    '/assets/menus/moftah-el-sayed/hawawshi-pizza.webp',
    'حواوشي لحم متبل مغطى بجبنة موتزاريلا ذائبة وزيتون وفلفل ألوان (حجم صغير) — متاح إضافة جبنة (+20 ج.م).',
    { isBestSeller: true, unitLabel: 'رغيف', mealAddons: HAWAWSHI_CHEESE_ADDON }
  ),
  moftahItem(
    'hawawshi_wesh_pizza_large',
    'حواوشي وش بيتزا كبير',
    'الحواوشي',
    140,
    '/assets/menus/moftah-el-sayed/hawawshi-pizza.webp',
    'حواوشي وش بيتزا عائلي مقرمش بجبنة موتزاريلا غنية وخضار وزيتون (حجم كبير) — متاح إضافة جبنة (+20 ج.م).',
    { isBestSeller: true, unitLabel: 'رغيف', mealAddons: HAWAWSHI_CHEESE_ADDON }
  ),
  moftahItem(
    'hawawshi_mix_small',
    'حواوشي مكس صغير',
    'الحواوشي',
    90,
    '/assets/menus/abdo-kofta/hawawshi-coal.webp',
    'حواوشي مكس لحمة وسجق بلدي متبل ومخبوز ساخن (حجم صغير) — متاح إضافة جبنة (+20 ج.م).',
    { unitLabel: 'رغيف', mealAddons: HAWAWSHI_CHEESE_ADDON }
  ),
  moftahItem(
    'hawawshi_mix_large',
    'حواوشي مكس كبير',
    'الحواوشي',
    115,
    '/assets/menus/abdo-kofta/hawawshi-coal.webp',
    'حواوشي مكس لحمة وسجق بلدي بحشو غني (حجم كبير) — متاح إضافة جبنة (+20 ج.م).',
    { unitLabel: 'رغيف', mealAddons: HAWAWSHI_CHEESE_ADDON }
  ),

  // ── المشويات (6) ──
  moftahItem(
    'kilo_kebab',
    'كيلو كباب',
    'المشويات',
    800,
    '/assets/menus/abdo-kofta/kebab-lamb.webp',
    'كيلو كباب لحم بلدي متبل ومشوي على الفحم مع عيش وسلطات.',
    { isBestSeller: true, unitLabel: 'كيلو' }
  ),
  moftahItem(
    'kilo_kofta',
    'كيلو كفتة',
    'المشويات',
    700,
    '/assets/menus/abdo-kofta/kofta-weight.webp',
    'كيلو كفتة لحم بلدي مشوية على الفحم بخلطة مفتاح السيد.',
    { isBestSeller: true, unitLabel: 'كيلو' }
  ),
  moftahItem(
    'kilo_reyash_dani',
    'كيلو ريش ضاني',
    'المشويات',
    950,
    '/assets/menus/abdo-kofta/ribs-lamb.webp',
    'كيلو ريش ضاني برقي طرية مشوية على الفحم.',
    { isBestSeller: true, unitLabel: 'كيلو' }
  ),
  moftahItem(
    'kilo_moshakel',
    'كيلو مشكل',
    'المشويات',
    750,
    '/assets/menus/abdo-kofta/mixed-grill-weight.webp',
    'كيلو مشويات مشكل (كباب وكفتة) مشوي طازج على الفحم.',
    { isBestSeller: true, unitLabel: 'كيلو' }
  ),
  moftahItem(
    'kilo_tarb',
    'كيلو طرب',
    'المشويات',
    800,
    '/assets/menus/abdo-kofta/tarb-weight.webp',
    'كيلو طرب ضاني ملفوف بالمنديل ومشوي على نار الفحم الهادئة.',
    { unitLabel: 'كيلو' }
  ),
  moftahItem(
    'kilo_sogoq',
    'كيلو سجق',
    'المشويات',
    700,
    '/assets/menus/fahma/kilo-sausage.webp',
    'كيلو سجق بلدي متبل ومشوي على الفحم.',
    { unitLabel: 'كيلو' }
  ),

  // ── الشاورما (8) ──
  moftahItem(
    'shawarma_meat_kaiser',
    'شاورما لحمة كيزر',
    'الشاورما',
    65,
    '/assets/menus/shawarma-masri/beef-kaiser.webp',
    'سندوتش شاورما لحمة طازجة في خبز كيزر طري مع طحينة وبقدونس.',
    { isBestSeller: true, unitLabel: 'سندوتش' }
  ),
  moftahItem(
    'shawarma_meat_souri',
    'شاورما لحمة سوري',
    'الشاورما',
    75,
    '/assets/menus/moftah-el-sayed/shawarma-mix.webp',
    'رول شاورما لحمة في عيش صاج سوري محمص مع مخلل وطحينة.',
    { isBestSeller: true, unitLabel: 'سندوتش' }
  ),
  moftahItem(
    'shawarma_meat_petit_pain',
    'شاورما لحمة بيتي بان',
    'الشاورما',
    75,
    '/assets/menus/shawarma-masri/beef-french.webp',
    'سندوتش شاورما لحمة متبلة في خبز بيتي بان طازج مع صوص طحينة.',
    { unitLabel: 'سندوتش' }
  ),
  moftahItem(
    'shawarma_chicken_kaiser',
    'شاورما فراخ كيزر',
    'الشاورما',
    45,
    '/assets/menus/shawarma-masri/tandoori-kaiser.webp',
    'سندوتش شاورما فراخ في خبز كيزر مع تومية ومخلل خيار.',
    { unitLabel: 'سندوتش' }
  ),
  moftahItem(
    'shawarma_chicken_souri',
    'شاورما فراخ سوري',
    'الشاورما',
    60,
    '/assets/menus/moftah-el-sayed/shawarma-mix.webp',
    'رول شاورما فراخ في عيش صاج سوري محمص بالتومية والمخلل.',
    { isBestSeller: true, unitLabel: 'سندوتش' }
  ),
  moftahItem(
    'shawarma_chicken_petit_pain',
    'شاورما فراخ بيتي بان',
    'الشاورما',
    60,
    '/assets/menus/shawarma-masri/tandoori-french.webp',
    'سندوتش شاورما فراخ ساخن في خبز بيتي بان مع تومية ومخلل.',
    { unitLabel: 'سندوتش' }
  ),
  moftahItem(
    'kilo_shawarma_meat',
    'كيلو شاورما لحمة',
    'الشاورما',
    800,
    '/assets/menus/moftah-el-sayed/shawarma-mix.webp',
    'كيلو شاورما لحمة مشوية على السيخ تُقدم مع عيش وطحينة ومخلل.',
    { unitLabel: 'كيلو' }
  ),
  moftahItem(
    'kilo_shawarma_chicken',
    'كيلو شاورما فراخ',
    'الشاورما',
    500,
    '/assets/menus/moftah-el-sayed/shawarma-mix.webp',
    'كيلو شاورما فراخ متبلة تُقدم مع عيش وتومية ومخلل.',
    { unitLabel: 'كيلو' }
  ),

  // ── سندوتشات (10) ──
  moftahItem(
    'sand_kofta',
    'ساندوتش كفتة',
    'سندوتشات',
    75,
    '/assets/menus/el-ahrar/sandwich-kofta.webp',
    'ساندوتش كفتة مشوية على الفحم بالطحينة والسلطة.',
    { isBestSeller: true, unitLabel: 'سندوتش' }
  ),
  moftahItem(
    'sand_kebab',
    'ساندوتش كباب',
    'سندوتشات',
    85,
    '/assets/menus/el-ahrar/sandwich-kebab.webp',
    'ساندوتش كباب مشوي على الفحم مع طحينة وبقدونس.',
    { isBestSeller: true, unitLabel: 'سندوتش' }
  ),
  moftahItem(
    'sand_tarb',
    'ساندوتش طرب',
    'سندوتشات',
    85,
    '/assets/menus/el-ahrar/sandwich-tarb.webp',
    'ساندوتش طرب ضاني مشوي ساخن مع طحينة ومخلل.',
    { unitLabel: 'سندوتش' }
  ),
  moftahItem(
    'sand_kebda_eskandarani_grill',
    'ساندوتش كبدة اسكندراني جريل',
    'سندوتشات',
    75,
    '/assets/menus/el-ahrar/sandwich-liver.webp',
    'ساندوتش كبدة إسكندراني متبلة بالثوم والفلفل على الجريل.',
    { isBestSeller: true, unitLabel: 'سندوتش' }
  ),
  moftahItem(
    'sand_cheese_burger',
    'ساندوتش برجر بالجبنة',
    'سندوتشات',
    70,
    '/assets/menus/burger-makkah/burger-cheese.webp',
    'ساندوتش برجر لحم مشوي مع شريحة جبنة ذائبة وصوصات طازجة.',
    { unitLabel: 'سندوتش' }
  ),
  moftahItem(
    'sand_kalawy',
    'ساندوتش كلاوي',
    'سندوتشات',
    65,
    '/assets/menus/el-ahrar/sandwich-makhasi.webp',
    'ساندوتش كلاوي طازجة مشوية ومتبلة بالليمون والبهارات.',
    { unitLabel: 'سندوتش' }
  ),
  moftahItem(
    'sand_makhasi_grill',
    'ساندوتش مخاصي جريل',
    'سندوتشات',
    60,
    '/assets/menus/el-ahrar/sandwich-makhasi.webp',
    'ساندوتش مخاصي طازجة مطهوة على الجريل بالفلفل والتوابل.',
    { unitLabel: 'سندوتش' }
  ),
  moftahItem(
    'sand_makhasi_mashwy',
    'ساندوتش مخاصي مشوي',
    'سندوتشات',
    65,
    '/assets/menus/el-ahrar/sandwich-makhasi.webp',
    'ساندوتش مخاصي مشوية على الفحم بالطحينة والليمون.',
    { unitLabel: 'سندوتش' }
  ),
  moftahItem(
    'sand_sogoq_grill',
    'ساندوتش سجق جريل',
    'سندوتشات',
    70,
    '/assets/menus/el-ahrar/sandwich-sausage.webp',
    'ساندوتش سجق بلدي مطهو على الجريل بالفلفل والطماطم والتوابل.',
    { unitLabel: 'سندوتش' }
  ),
  moftahItem(
    'sand_sogoq_mashwy',
    'ساندوتش سجق مشوي',
    'سندوتشات',
    75,
    '/assets/menus/el-ahrar/sandwich-sausage.webp',
    'ساندوتش سجق بلدي مشوي على الفحم مع صوص طحينة.',
    { unitLabel: 'سندوتش' }
  ),

  // ── الطيور (2) ──
  moftahItem(
    'farkha_mashwya',
    'فرخة مشوية',
    'الطيور',
    280,
    '/assets/menus/abdo-kofta/grilled-whole-chicken.webp',
    'فرخة كاملة متبلة ومشوية على الفحم مع عيش وسلطات.',
    { isBestSeller: true, unitLabel: 'فرخة' }
  ),
  moftahItem(
    'farkha_shish',
    'فرخة شيش',
    'الطيور',
    280,
    '/assets/menus/abdo-kofta/shish-whole-chicken.webp',
    'فرخة شيش مقطعة ومتبلة بالتوابل الشرقية ومشوية على الفحم.',
    { unitLabel: 'فرخة' }
  ),

  // ── طواجن (3) ──
  moftahItem(
    'tagine_kilo_meat_veggies',
    'طاجن 1 كيلو لحمة بالخضار',
    'طواجن',
    750,
    '/assets/menus/el-ahrar/tagine-veggies-meat.webp',
    'طاجن فخار عائلي يحتوي على كيلو لحم بلدي مطهو مع الخضار الطازج والصلصة في الفرن.',
    { isBestSeller: true, unitLabel: 'طاجن' }
  ),
  moftahItem(
    'tagine_half_kilo_meat',
    'طاجن نص كيلو لحمة',
    'طواجن',
    450,
    '/assets/menus/el-ahrar/tagine-veggies-meat.webp',
    'طاجن فخار نصف كيلو لحم بلدي مطهو ببطء في الفرن بالصلصة والتوابل.',
    { unitLabel: 'طاجن' }
  ),
  moftahItem(
    'tagine_kilo_meat_bamia',
    'طاجن كيلو لحمة بالبامية',
    'طواجن',
    750,
    '/assets/menus/abdo-kofta/tagine-bamia.webp',
    'طاجن فخار كيلو لحم بلدي مع البامية الطازجة والتقلية في الفرن.',
    { isBestSeller: true, unitLabel: 'طاجن' }
  ),

  // ── المطبخ (8) ──
  moftahItem(
    'makarona_forn',
    'مكرونة فرن',
    'المطبخ',
    50,
    '/assets/menus/el-ahrar/pasta-oven.webp',
    'طاجن مكرونة فرن باللحمة المفرومة والصلصة محمر ساخن.'
  ),
  moftahItem(
    'makarona_spaghetti',
    'مكرونة إسباجتي',
    'المطبخ',
    50,
    '/assets/menus/abdo-kofta/pasta-spaghetti.webp',
    'طبق مكرونة إسباجتي بالصلصة الحمراء الغنية.'
  ),
  moftahItem(
    'makarona_garia',
    'مكرونة جارية',
    'المطبخ',
    50,
    '/assets/menus/el-ahrar/pasta-garia.webp',
    'مكرونة مبكبكة مطروحية ساخنة بالصلصة والتوابل.'
  ),
  moftahItem(
    'roz_sada',
    'أرز سادة',
    'المطبخ',
    35,
    '/assets/menus/abdo-kofta/rice-plain.webp',
    'طبق أرز أبيض مصري مفلفل بالسمن البلدي.'
  ),
  moftahItem(
    'roz_basmati',
    'أرز بسمتي',
    'المطبخ',
    60,
    '/assets/menus/el-ahrar/rice-basmati-plain.webp',
    'طبق أرز بسمتي طويل الحبة مبهر بالزعفران والحبهان.'
  ),
  moftahItem(
    'khodar_sada',
    'خضار سادة',
    'المطبخ',
    40,
    '/assets/menus/el-ahrar/plate-mixed-veggies.webp',
    'طبق خضار طازج مطبوخ بالصلصة.'
  ),
  moftahItem(
    'soup_lesan_asfour',
    'شوربة لسان عصفور',
    'المطبخ',
    30,
    '/assets/menus/el-ahrar/soup-orzo.webp',
    'بولة شوربة لسان عصفور ساخنة في مرقة اللحم.',
    { unitLabel: 'بولة' }
  ),
  moftahItem(
    'soup_sada',
    'شوربة سادة',
    'المطبخ',
    35,
    '/assets/menus/el-ahrar/soup-kaware-plain.webp',
    'بولة مرقة لحم ساخنة صافية بالبهارات.',
    { unitLabel: 'بولة' }
  ),
];
