import { SeedProductEntry } from '../baseSeedProducts';

const NS_MERCHANT_ID = 'matrouh-rest-new-samakmak';
const NS_MERCHANT_NAME = 'نيو سمكمك';

function nsItem(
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
    id: `ns_${slug}`,
    name,
    description,
    category: 'restaurants_cafes',
    menuCategory,
    merchantId: NS_MERCHANT_ID,
    merchantShopName: NS_MERCHANT_NAME,
    basePrice,
    costPrice: Math.round(basePrice * 0.78),
    stock: 40,
    unitLabel: options?.unitLabel ?? 'صنف بحري',
    imageUrl,
    isBestSeller: Boolean(options?.isBestSeller),
    isOnOffer: false,
    active: true,
    soldCount: options?.isBestSeller ? 56 : 18,
  };
}

const IMG = (file: string) => `/assets/menus/new-samakmak/${file}`;
const AI_BOIL = '/src/assets/images/ns_seafood_boil_bag_1796503780218.jpg';
const AI_FISH = '/src/assets/images/ns_grilled_whole_fish_1796503778654.jpg';
const AI_MBAKBAKA = '/src/assets/images/ns_seafood_mbakbaka_1796503778287.jpg';
const AI_FEAST = '/src/assets/images/ns_grand_seafood_feast_1796503779453.jpg';
const AI_MEAL = '/src/assets/images/ns_seafood_single_meal_1796503778106.jpg';
const AI_SOUP = '/src/assets/images/ns_power_soup_bowl_1796503780865.jpg';

/**
 * Complete menu for نيو سمكمك (الكورنيش النورس — مرسى مطروح) — 87 seafood items across 9 sections.
 */
export const NEW_SAMAKMAK_MENU_PRODUCTS: SeedProductEntry[] = [
  // ── صواني وولائم ──
  nsItem(
    'shillet_el_atawla',
    'شلة العتاولة',
    'صواني وولائم',
    3999,
    AI_FEAST,
    'وليمة عائلية كبرى من نيو سمكمك تضم تشكيلة أسماك مشوية وجمبري جامبو وسبيط وكابوريا وأرز وسلطات (تستغرق نصف ساعة إضافية).',
    { isBestSeller: true, unitLabel: 'وليمة كبرى' }
  ),
  nsItem(
    'el_waleema_el_molouky',
    'الوليمة الملوكي',
    'صواني وولائم',
    3599,
    AI_FEAST,
    'الوليمة الملوكي الفاخرة لمحبي الفسفور — تشكيلة كاملة من البحريات المشوية والمقلية مع الأرز والسلطات والشوربة.',
    { isBestSeller: true, unitLabel: 'وليمة ملوكي' }
  ),
  nsItem(
    'gardal_new_samakmak',
    'جردل نيو سمكمك',
    'صواني وولائم',
    3500,
    AI_BOIL,
    'جردل نيو سمكمك العائلي مليء بالجمبري والكابوريا وبلح البحر والسبيط والذرة بصوص الكاجون والزبدة الساخن.',
    { isBestSeller: true, unitLabel: 'جردل عائلي' }
  ),
  nsItem(
    'markeb_el_mazag',
    'مركب المزاج',
    'صواني وولائم',
    2999,
    AI_FEAST,
    'مركب المزاج البحري بتشكيلة فاخرة من الجمبري والفيليه والسبيط والأسماك الطازجة مع الأرز والطحينة والسلطات.',
    { unitLabel: 'صينية فاخرة' }
  ),
  nsItem(
    'seneyet_el_arees',
    'صينية العريس',
    'صواني وولائم',
    2999,
    AI_FEAST,
    'صينية العريس المميزة بفسفور متكامل من الجمبري المشوي والكابوريا والفيليه والسبيط مع الشوربة والأرز والسلطات.',
    { unitLabel: 'صينية VIP' }
  ),
  nsItem(
    'genan_el_sohab',
    'جنان الصحاب',
    'صواني وولائم',
    2799,
    AI_FEAST,
    'صينية جنان الصحاب للمّة الأصدقاء — تشكيلة متنوعة من المقليات والمشويات البحرية مع الأرز والسلطات.',
    { unitLabel: 'صينية للصحبة' }
  ),
  nsItem(
    'nos_gardal',
    'نص جردل',
    'صواني وولائم',
    1850,
    AI_BOIL,
    'نصف جردل سي فود ساخن بالجمبري والكابوريا والذرة بصوص نيو سمكمك الخاص.',
    { unitLabel: 'نص جردل' }
  ),
  nsItem(
    'mix_grill_new_samakmak',
    'ميكس جريل نيو سمكمك',
    'صواني وولائم',
    1799,
    AI_FISH,
    'تشكيلة مشويات بحرية على الجريل (جمبري، سبيط، أسماك بحر طازجة، وكابوريا) مع الأرز والسلطات.',
    { unitLabel: 'صينية مشويات' }
  ),
  nsItem(
    'fried_new_samakmak',
    'فرايد نيو سمكمك',
    'صواني وولائم',
    1799,
    AI_MEAL,
    'صينية مقليات بحرية مقرمشة (جمبري، سبيط، فيليه، وفيش فينجرز) مع أرز صيادية وسلطات وطحينة.',
    { unitLabel: 'صينية مقليات' }
  ),
  nsItem(
    'el_ameed',
    'العميد',
    'صواني وولائم',
    1200,
    IMG('el-ameed.webp'),
    'صينية العميد المتكاملة بأسماك مشوية وجمبري وسبيط مع 6 شوربة سي فود وأرز وسلطات وطحينة.',
    { isBestSeller: true, unitLabel: 'صينية عائلة' }
  ),
  nsItem(
    'sandooq_el_kanz',
    'صندوق الكنز',
    'صواني وولائم',
    1199,
    AI_BOIL,
    'صندوق الكنز البحري المحشو بتشكيلة جمبري وكابوريا وسبيط وفيليه مع الأرز والصوصات.',
    { unitLabel: 'بوكس بحري' }
  ),
  nsItem(
    'el_mix',
    'المكس',
    'صواني وولائم',
    999,
    IMG('el-mix.webp'),
    'صينية المكس المشكلة من المشويات والمقليات البحرية مع 4 شوربة وأرز صيادية وسلطات.',
    { isBestSeller: true, unitLabel: 'صينية مكس' }
  ),
  nsItem(
    'seafood_thermal_bag',
    'كيس سي فود حراري',
    'صواني وولائم',
    999,
    AI_BOIL,
    'كيس سي فود حراري مطهو على البخار بصوص الزبدة والثوم والكاجون مع الجمبري والكابوريا والذرة.',
    { isBestSeller: true, unitLabel: 'كيس حراري' }
  ),
  nsItem(
    'el_akeela',
    'الأكيلة',
    'صواني وولائم',
    850,
    IMG('el-akeela.webp'),
    'صينية الأكيلة الفاخرة بالجمبري والكابوريا والسمك المشوي مع 4 شوربة وسلطات وطحينة.',
    { isBestSeller: true, unitLabel: 'صينية' }
  ),
  nsItem(
    'el_couples',
    'الكابلز',
    'صواني وولائم',
    700,
    IMG('el-couples.webp'),
    'صينية الكابلز لفردين بتشكيلة سمك وجمبري وسبيط مع 2 شوربة سي فود وسلطات وطحينة.',
    { isBestSeller: true, unitLabel: 'صينية لفردين' }
  ),
  nsItem(
    'el_qarmasha',
    'القرمشة',
    'صواني وولائم',
    650,
    IMG('el-qarmasha.webp'),
    'صينية القرمشة للمقليات البحرية الذهبية (جمبري، سبيط، فيليه) مع 2 شوربة وسلطات وطحينة.',
    { unitLabel: 'صينية' }
  ),
  nsItem(
    'el_twins',
    'التونز',
    'صواني وولائم',
    450,
    IMG('el-twins.webp'),
    'صينية التونز الاقتصادية بتشكيلة أسماك وجمبري وسبيط مع 2 شوربة وسلطة وطحينة.',
    { unitLabel: 'صينية' }
  ),

  // ── أطباق VIP والأسماك ──
  nsItem(
    'mbakbaka_seafood',
    'مبكبكة سي فود',
    'أطباق VIP والأسماك',
    950,
    AI_MBAKBAKA,
    'مبكبكة سي فود مطروحية غنية بالجمبري والسبيط وبلح البحر والمكرونة في صلصة متبلة.',
    { isBestSeller: true, unitLabel: 'طاجن مبكبكة' }
  ),
  nsItem(
    'ostoret_el_moheet',
    'أسطورة المحيط',
    'أطباق VIP والأسماك',
    850,
    AI_FISH,
    'طبق أسطورة المحيط من أجود أسماك البحر المتوسط الطازجة بالتتبيلة الخاصة والخضار المشوي.',
    { isBestSeller: true, unitLabel: 'طبق VIP' }
  ),
  nsItem(
    'mbakbaka_shrimp',
    'مبكبكة جمبري',
    'أطباق VIP والأسماك',
    700,
    AI_MBAKBAKA,
    'مبكبكة جمبري ساخنة على الطريقة المطروحية بصلصة الطماطم المبهرة والجمبري الطازج.',
    { unitLabel: 'طاجن مبكبكة' }
  ),
  nsItem(
    'el_denis_el_wanees',
    'الدنيس الونيس',
    'أطباق VIP والأسماك',
    650,
    AI_FISH,
    'سمك دنيس بحر طازج مشوي زيت وليمون أو سنجاري بالخلطة السرية.',
    { unitLabel: 'طبق VIP' }
  ),
  nsItem(
    'el_waqar_nar',
    'الوقار اللي بيضرب نار',
    'أطباق VIP والأسماك',
    650,
    AI_FISH,
    'سمك وقار طازج محضّر بالفرن مع الخضار والتوابل البحرية الخاصة.',
    { unitLabel: 'طبق VIP' }
  ),
  nsItem(
    'el_qaroosa_el_aroosa',
    'القاروصة العروسة',
    'أطباق VIP والأسماك',
    650,
    AI_FISH,
    'سمكة قاروص بحر طازجة مشوية على الفحم أو سنجاري مع الليمون والأعشاب.',
    { unitLabel: 'طبق VIP' }
  ),

  // ── الوجبات الفردية ──
  nsItem(
    'meal_el_sahel',
    'وجبة الساحل',
    'الوجبات الفردية',
    450,
    IMG('meal-el-sahel.webp'),
    'وجبة الساحل الغنية بجمبري مقلي وسبيط وأرز صيادية وشوربة سي فود وسلطات وطحينة.',
    { isBestSeller: true, unitLabel: 'وجبة كاملة' }
  ),
  nsItem(
    'meal_el_arees',
    'وجبة العريس',
    'الوجبات الفردية',
    400,
    IMG('meal-el-arees.webp'),
    'وجبة العريس بسمك مشوي وجمبري وسبيط وأرز صيادية وشوربة سي فود وسلطات.',
    { isBestSeller: true, unitLabel: 'وجبة كاملة' }
  ),
  nsItem(
    'meal_el_qaed',
    'وجبة القائد',
    'الوجبات الفردية',
    350,
    IMG('meal-el-qaed.webp'),
    'وجبة القائد بتشكيلة سمك وجمبري مقلي وأرز صيادية مع شوربة وسلطة وطحينة.',
    { unitLabel: 'وجبة كاملة' }
  ),
  nsItem(
    'meal_el_trend',
    'وجبة التريند',
    'الوجبات الفردية',
    350,
    IMG('meal-el-trend.webp'),
    'وجبة التريند بأسماك مشوية ومقليات بحرية مع شوربة سي فود وأرز وسلطات.',
    { isBestSeller: true, unitLabel: 'وجبة كاملة' }
  ),
  nsItem(
    'meal_shrimp',
    'وجبة جمبري',
    'الوجبات الفردية',
    350,
    AI_MEAL,
    'وجبة جمبري مقلي أو مشوي مع أرز صيادية وطحينة وسلطة خضراء.',
    { unitLabel: 'وجبة' }
  ),
  nsItem(
    'meal_calamari',
    'وجبة سبيط',
    'الوجبات الفردية',
    350,
    AI_MEAL,
    'وجبة سبيط مقرمش طازج مع أرز صيادية وطحينة وسلطة خضراء.',
    { unitLabel: 'وجبة' }
  ),
  nsItem(
    'meal_four_season',
    'وجبة فور سيزون',
    'الوجبات الفردية',
    300,
    IMG('meal-four-season.webp'),
    'وجبة فور سيزون بتشكيلة جمبري وكابوريا وسبيط وأرز صيادية وشوربة وسلطة.',
    { unitLabel: 'وجبة كاملة' }
  ),
  nsItem(
    'meal_fillet',
    'وجبة فيليه',
    'الوجبات الفردية',
    300,
    AI_MEAL,
    'وجبة سمك فيليه مقرمش ذهبي مع أرز صيادية وطحينة وسلطة خضراء.',
    { unitLabel: 'وجبة' }
  ),
  nsItem(
    'meal_single',
    'وجبة سنجل',
    'الوجبات الفردية',
    285,
    IMG('meal-single.webp'),
    'وجبة سنجل مشبعة بسمك وجمبري وأرز صيادية مع شوربة وطحينة وسلطة.',
    { unitLabel: 'وجبة' }
  ),
  nsItem(
    'meal_el_alami',
    'وجبة العالمي',
    'الوجبات الفردية',
    250,
    IMG('meal-el-alami.webp'),
    'وجبة العالمي بالجمبري المشوي وأرز الصيادية والطحينة والسلطة.',
    { unitLabel: 'وجبة' }
  ),
  nsItem(
    'meal_el_rawaqan',
    'وجبة الروقان',
    'الوجبات الفردية',
    250,
    IMG('meal-el-rawaqan.webp'),
    'وجبة الروقان بسمك مشوي ومقليات بحرية مع شوربة وأرز وسلطات.',
    { unitLabel: 'وجبة' }
  ),
  nsItem(
    'meal_el_hareef',
    'وجبة الحريف',
    'الوجبات الفردية',
    250,
    IMG('meal-el-hareef.webp'),
    'وجبة الحريف بفيليه مقرمش وأرز صيادية مع شوربة سي فود وسلطة وطحينة.',
    { unitLabel: 'وجبة' }
  ),
  nsItem(
    'meal_al_hadi',
    'وجبة عالهادي',
    'الوجبات الفردية',
    190,
    IMG('meal-al-hadi.webp'),
    'وجبة عالهادي الاقتصادية بسمك طازج وأرز صيادية وشوربة وسلطة وطحينة.',
    { isBestSeller: true, unitLabel: 'وجبة' }
  ),

  // ── السندوتشات والحواوشي ──
  nsItem(
    'hawawshi_seafood',
    'حواوشي سي فود',
    'السندوتشات والحواوشي',
    220,
    IMG('hawawshi-seafood.webp'),
    'رغيف حواوشي محمص بحشوة غنية من الجمبري والسبيط والفيليه والتوابل البحرية.',
    { isBestSeller: true, unitLabel: 'رغيف حواوشي' }
  ),
  nsItem(
    'sandwich_kofta_shrimp',
    'سندوتش كفتة جمبري',
    'السندوتشات والحواوشي',
    150,
    IMG('sandwich-kofta-shrimp.webp'),
    'سندوتش أصابع كفتة جمبري متبلة ومقلية مع صوص طحينة وجرجير في خبز طازج.',
    { unitLabel: 'سندوتش' }
  ),
  nsItem(
    'sandwich_shrimp',
    'سندوتش جمبري',
    'السندوتشات والحواوشي',
    140,
    IMG('sandwich-shrimp.webp'),
    'سندوتش جمبري مقرمش ساخن مع صوص التارتار والجرجير والطحينة.',
    { isBestSeller: true, unitLabel: 'سندوتش' }
  ),
  nsItem(
    'sandwich_calamari',
    'سندوتش سبيط',
    'السندوتشات والحواوشي',
    140,
    IMG('sandwich-calamari.webp'),
    'سندوتش حلقات سبيط مقلية مقرمشة مع طحينة وخس في خبز فينو طازج.',
    { unitLabel: 'سندوتش' }
  ),
  nsItem(
    'sandwich_mix_seafood',
    'سندوتش مكس سي فود',
    'السندوتشات والحواوشي',
    140,
    IMG('sandwich-mix-seafood.webp'),
    'سندوتش مكس جمبري وسبيط وفيليه مقرمش بصوص الطحينة والجرجير.',
    { isBestSeller: true, unitLabel: 'سندوتش' }
  ),
  nsItem(
    'sandwich_fish_fingers',
    'سندوتش فيش فينجرز',
    'السندوتشات والحواوشي',
    140,
    IMG('sandwich-fish-fingers.webp'),
    'سندوتش أصابع سمك فيليه مقرمشة مع الصوص والجرجير.',
    { unitLabel: 'سندوتش' }
  ),

  // ── الطواجن ──
  nsItem(
    'tajine_power',
    'طاجن نيو سمكمك باور',
    'الطواجن',
    550,
    AI_SOUP,
    'طاجن نيو سمكمك باور الملكي بالجمبري والسبيط والفيليه والبطارخ بصوص غني بالفرن.',
    { isBestSeller: true, unitLabel: 'طاجن فخار' }
  ),
  nsItem(
    'tajine_caviar',
    'طاجن كافيار',
    'الطواجن',
    450,
    IMG('tajine-caviar.webp'),
    'طاجن فخار غني بالكافيار والبطارخ البحرية والصوص المتبل المخبوز بالفرن.',
    { unitLabel: 'طاجن فخار' }
  ),
  nsItem(
    'tajine_seafood',
    'طاجن سي فود',
    'الطواجن',
    325,
    IMG('tajine-seafood.webp'),
    'طاجن سي فود مشكل (جمبري، سبيط، فيليه، وكابوريا) مطهو بالفرن بالصلصة المتبلة.',
    { isBestSeller: true, unitLabel: 'طاجن فخار' }
  ),
  nsItem(
    'tajine_kofta_shrimp',
    'طاجن كفتة جمبري',
    'الطواجن',
    325,
    IMG('tajine-kofta-shrimp.webp'),
    'طاجن كرات كفتة الجمبري المطبوخة في صلصة الطماطم المتسبكة بالفرن.',
    { unitLabel: 'طاجن فخار' }
  ),
  nsItem(
    'tajine_shrimp',
    'طاجن جمبري',
    'الطواجن',
    300,
    IMG('tajine-shrimp.webp'),
    'طاجن جمبري طازج بالصلصة الحمراء والفلفل والتوابل البحرية في الفخار.',
    { isBestSeller: true, unitLabel: 'طاجن فخار' }
  ),
  nsItem(
    'tajine_calamari',
    'طاجن سبيط',
    'الطواجن',
    300,
    IMG('tajine-calamari.webp'),
    'طاجن حلقات سبيط بلدي طري بالصلصة المتبلة والفلفل في الفخار.',
    { unitLabel: 'طاجن فخار' }
  ),
  nsItem(
    'tajine_fillet',
    'طاجن فيليه',
    'الطواجن',
    250,
    IMG('tajine-fillet.webp'),
    'طاجن قطع سمك فيليه طرية بالخضار والصلصة المتبلة بالفرن.',
    { unitLabel: 'طاجن فخار' }
  ),

  // ── الشوربة والملوخية ──
  nsItem(
    'soup_power',
    'شوربة نيو سمكمك باور',
    'الشوربة والملوخية',
    420,
    AI_SOUP,
    'شوربة نيو سمكمك باور الفاخرة بالجمبري والبطارخ والكابوريا والسبيط والكريمة.',
    { isBestSeller: true, unitLabel: 'بولة شوربة' }
  ),
  nsItem(
    'soup_new_samakmak',
    'شوربة نيو سمكمك',
    'الشوربة والملوخية',
    320,
    AI_SOUP,
    'شوربة نيو سمكمك الخاصة الغنية بقطع البحريات الطازجة والكريمة.',
    { unitLabel: 'بولة شوربة' }
  ),
  nsItem(
    'soup_shrimp_roe',
    'شوربة جمبري بطارخ',
    'الشوربة والملوخية',
    250,
    AI_SOUP,
    'شوربة جمبري كريمية ساخنة غنية ببطارخ البحر الفاخرة.',
    { unitLabel: 'بولة شوربة' }
  ),
  nsItem(
    'soup_seafood',
    'شوربة سي فود',
    'الشوربة والملوخية',
    225,
    IMG('soup-seafood.webp'),
    'شوربة سي فود مشكل (جمبري، سبيط، كابوريا، وبلح البحر) ساخنة.',
    { isBestSeller: true, unitLabel: 'بولة شوربة' }
  ),
  nsItem(
    'soup_shrimp',
    'شوربة جمبري',
    'الشوربة والملوخية',
    200,
    IMG('soup-shrimp.webp'),
    'شوربة جمبري متبلة غنية بالجمبري الطازج والتوابل البحرية.',
    { unitLabel: 'بولة شوربة' }
  ),
  nsItem(
    'molokhia_shrimp',
    'ملوخية بالجمبري',
    'الشوربة والملوخية',
    200,
    IMG('molokhia-shrimp.webp'),
    'طاجن ملوخية خضراء بالطشة المصرية محضّرة بالجمبري الطازج.',
    { isBestSeller: true, unitLabel: 'بولة ملوخية' }
  ),
  nsItem(
    'soup_clams',
    'شوربة جندوفلي',
    'الشوربة والملوخية',
    150,
    IMG('soup-clams.webp'),
    'شوربة جندوفلي كريمي بالثوم والكمون والليمون.',
    { unitLabel: 'بولة شوربة' }
  ),
  nsItem(
    'soup_sayadeya',
    'شوربة صيادية',
    'الشوربة والملوخية',
    150,
    IMG('soup-sayadeya.webp'),
    'شوربة صيادية إسكندراني أصلية بمرق السمك البني والتوابل.',
    { unitLabel: 'بولة شوربة' }
  ),

  // ── الأرز ──
  nsItem(
    'rice_power_large',
    'أرز نيو سمكمك باور (كبير)',
    'الأرز',
    400,
    AI_SOUP,
    'أرز نيو سمكمك باور المميز الغني بالجمبري والبطارخ والسبيط — حجم كبير.',
    { unitLabel: 'طبق أرز كبير' }
  ),
  nsItem(
    'rice_kasbira_seafood',
    'أرز كسبيرة سي فود',
    'الأرز',
    250,
    IMG('rice-kasbira-seafood.webp'),
    'أرز كسبيرة بالجمبري والسبيط والمكسرات والتوابل البحرية الخاصة.',
    { isBestSeller: true, unitLabel: 'طبق أرز' }
  ),
  nsItem(
    'rice_seafood_curry',
    'أرز سي فود كاري',
    'الأرز',
    220,
    IMG('rice-seafood-curry.webp'),
    'أرز بسمتي بالكاري مع الجمبري وحلقات السبيط الطازج.',
    { unitLabel: 'طبق أرز' }
  ),
  nsItem(
    'rice_power_regular',
    'أرز نيو سمكمك باور',
    'الأرز',
    220,
    IMG('rice-kasbira-seafood.webp'),
    'أرز نيو سمكمك باور بالسي فود المتبل — حجم فردي.',
    { unitLabel: 'طبق أرز' }
  ),
  nsItem(
    'rice_shrimp_sayadeya',
    'أرز جمبري صيادية',
    'الأرز',
    200,
    IMG('rice-shrimp-sayadeya.webp'),
    'أرز صيادية بني متبل مغطى بجمبري طازج ساخن.',
    { isBestSeller: true, unitLabel: 'طبق أرز' }
  ),
  nsItem(
    'rice_sayadeya',
    'أرز صيادية',
    'الأرز',
    50,
    IMG('rice-sayadeya.webp'),
    'طبق أرز صيادية إسكندراني بني بالبصل المكرمل والتوابل.',
    { unitLabel: 'طبق أرز' }
  ),
  nsItem(
    'rice_white',
    'أرز أبيض',
    'الأرز',
    50,
    IMG('rice-white.webp'),
    'طبق أرز أبيض مصري مفلفل ساخن.',
    { unitLabel: 'طبق أرز' }
  ),

  // ── الباستا والمكرونة ──
  nsItem(
    'makarona_new_samakmak',
    'مكرونة نيو سمكمك',
    'الباستا والمكرونة',
    350,
    IMG('pasta-seafood.webp'),
    'مكرونة نيو سمكمك الخاصة بالجمبري والسبيط وصوص الكريمة والجبن.',
    { unitLabel: 'طاجن باستا' }
  ),
  nsItem(
    'pasta_seafood',
    'باستا سي فود',
    'الباستا والمكرونة',
    300,
    IMG('pasta-seafood.webp'),
    'باستا بصوص أبيض كريمي غني بالجمبري والسبيط وبلح البحر والموتزاريلا.',
    { isBestSeller: true, unitLabel: 'طاجن باستا' }
  ),
  nsItem(
    'pasta_alfredo_mix',
    'باستا ألفريدو مكس',
    'الباستا والمكرونة',
    300,
    IMG('pasta-alfredo-mix.webp'),
    'باستا ألفريدو كريمي بمكس سي فود وجبن ذائب محمّر بالفرن.',
    { unitLabel: 'طاجن باستا' }
  ),
  nsItem(
    'pasta_shrimp',
    'باستا جمبري',
    'الباستا والمكرونة',
    250,
    IMG('pasta-shrimp.webp'),
    'باستا بصوص الكريمة الأبيض وقطع الجمبري الطازج والجبن.',
    { isBestSeller: true, unitLabel: 'طاجن باستا' }
  ),
  nsItem(
    'pasta_crispy_shrimp',
    'باستا جمبري كرسبي',
    'الباستا والمكرونة',
    250,
    IMG('pasta-crispy-shrimp.webp'),
    'باستا بالصوص الكريمي مغطاة بجمبري كرسبي ذهبي مقرمش.',
    { unitLabel: 'طاجن باستا' }
  ),
  nsItem(
    'makarona_seafood',
    'مكرونة سي فود',
    'الباستا والمكرونة',
    250,
    IMG('makarona-seafood.webp'),
    'مكرونة بالصوص الأبيض وحلقات السبيط والجمبري وبلح البحر.',
    { unitLabel: 'طبق مكرونة' }
  ),
  nsItem(
    'makarona_shrimp',
    'مكرونة جمبري (صوص أحمر)',
    'الباستا والمكرونة',
    230,
    IMG('makarona-shrimp.webp'),
    'مكرونة بصلصة الطماطم المتبلة وقطع الجمبري الطازج.',
    { unitLabel: 'طبق مكرونة' }
  ),

  // ── السلطات والمقبلات ──
  nsItem(
    'salad_shrimp',
    'سلطة جمبري',
    'السلطات والمقبلات',
    110,
    IMG('salad-shrimp.webp'),
    'سلطة خضراء طازجة غنية بقطع الجمبري المسلوق والمتبل بالليمون.',
    { unitLabel: 'طبق سلطة' }
  ),
  nsItem(
    'salad_seafood',
    'سلطة سي فود',
    'السلطات والمقبلات',
    100,
    IMG('salad-seafood.webp'),
    'سلطة سي فود متبلة بالجمبري وحلقات السبيط والخضروات الطازجة.',
    { unitLabel: 'طبق سلطة' }
  ),
  nsItem(
    'salad_ringa_pieces',
    'سلطة رنجة قطع',
    'السلطات والمقبلات',
    80,
    IMG('salad-ringa-pieces.webp'),
    'قطع رنجة فيليه مدخنة بالزيت والليمون.',
    { unitLabel: 'طبق' }
  ),
  nsItem(
    'salad_caviar',
    'سلطة كافيار',
    'السلطات والمقبلات',
    70,
    IMG('salad-caviar.webp'),
    'طبق كافيار أسود فاخر للتقديم مع المأكولات البحرية.',
    { unitLabel: 'طبق' }
  ),
  nsItem(
    'salad_ringa_tahini',
    'سلطة رنجة بالطحينة',
    'السلطات والمقبلات',
    55,
    IMG('salad-ringa-tahini.webp'),
    'سلطة رنجة مخليّة بالطحينة والفلفل والبصل والليمون.',
    { unitLabel: 'طبق' }
  ),
  nsItem(
    'salad_toum',
    'ثومية',
    'السلطات والمقبلات',
    35,
    IMG('salad-toum.webp'),
    'سلطة ثومية كريمي طازجة.',
    { unitLabel: 'علبة' }
  ),
  nsItem(
    'salad_coleslaw',
    'كول سلو',
    'السلطات والمقبلات',
    35,
    IMG('salad-coleslaw.webp'),
    'سلطة كول سلو بالكرنب والجزر وصوص المايونيز الكريمي.',
    { unitLabel: 'علبة' }
  ),
  nsItem(
    'salad_potato_mayo',
    'بطاطس مايونيز',
    'السلطات والمقبلات',
    35,
    IMG('salad-potato-mayo.webp'),
    'سلطة مكعبات بطاطس بالمايونيز والأعشاب.',
    { unitLabel: 'علبة' }
  ),
  nsItem(
    'salad_moussaka',
    'مسقعة',
    'السلطات والمقبلات',
    30,
    IMG('salad-moussaka.webp'),
    'مسقعة بلدي بالباذنجان والفلفل والصلصة.',
    { unitLabel: 'علبة' }
  ),
  nsItem(
    'salad_beetroot',
    'سلطة بنجر',
    'السلطات والمقبلات',
    30,
    IMG('salad-beetroot.webp'),
    'سلطة بنجر طازج متبل بالكمون والليمون.',
    { unitLabel: 'علبة' }
  ),
  nsItem(
    'salad_turkish_spicy',
    'تركي حار',
    'السلطات والمقبلات',
    30,
    IMG('salad-turkish-spicy.webp'),
    'سلطة تركي حار بالفلفل والطماطم والتوابل.',
    { unitLabel: 'علبة' }
  ),
  nsItem(
    'salad_raheb',
    'سلطة راهب (فرنسي/سوري)',
    'السلطات والمقبلات',
    30,
    IMG('salad-raheb.webp'),
    'سلطة راهب بالباذنجان المشوي والفلفل الألوان ودبس الرمان.',
    { unitLabel: 'علبة' }
  ),
  nsItem(
    'salad_green',
    'سلطة خضراء',
    'السلطات والمقبلات',
    25,
    IMG('salad-green.webp'),
    'سلطة خضراء بلدي طازجة بالليمون والكمون.',
    { unitLabel: 'علبة' }
  ),
  nsItem(
    'salad_sliced_veg',
    'شرائح خضراء',
    'السلطات والمقبلات',
    25,
    IMG('salad-sliced-veg.webp'),
    'طبق شرائح خضار وجرجير وخيار طازج.',
    { unitLabel: 'علبة' }
  ),
  nsItem(
    'salad_tahini',
    'طحينة',
    'السلطات والمقبلات',
    25,
    IMG('salad-tahini.webp'),
    'سلطة طحينة بيضاء بالكمون والليمون والزيت.',
    { unitLabel: 'علبة' }
  ),
  nsItem(
    'salad_baba_ghanoush',
    'بابا غنوج',
    'السلطات والمقبلات',
    25,
    IMG('salad-baba-ghanoush.webp'),
    'بابا غنوج باذنجان مشوي بالطحينة والثوم والزيت.',
    { unitLabel: 'علبة' }
  ),
  nsItem(
    'salad_spiced_tomato',
    'طماطم متبلة',
    'السلطات والمقبلات',
    25,
    IMG('salad-spiced-tomato.webp'),
    'شرائح طماطم متبلة بالدقة والثوم والكمون والخل.',
    { unitLabel: 'علبة' }
  ),
  nsItem(
    'salad_pickled_cucumber',
    'خيار مخلل',
    'السلطات والمقبلات',
    25,
    IMG('salad-pickled-cucumber.webp'),
    'طبق شرائح خيار مخلل مقرمش.',
    { unitLabel: 'علبة' }
  ),
  nsItem(
    'salad_pickled_eggplant',
    'باذنجان مخلل',
    'السلطات والمقبلات',
    25,
    IMG('salad-pickled-eggplant.webp'),
    'باذنجان مخلل محشو بدقة الثوم والفلفل والليمون.',
    { unitLabel: 'علبة' }
  ),
];
