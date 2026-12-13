import { SeedProductEntry } from '../baseSeedProducts';

const ABDO_MERCHANT_ID = 'matrouh-rest-abdo-kofta';
const ABDO_MERCHANT_NAME = 'عبده كفته';

function abdoItem(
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
    id: `abdo_kofta_${slug}`,
    name,
    description,
    category: 'restaurants_cafes',
    menuCategory,
    merchantId: ABDO_MERCHANT_ID,
    merchantShopName: ABDO_MERCHANT_NAME,
    basePrice,
    compareAtBasePrice: options?.compareAtBasePrice,
    costPrice: Math.round(basePrice * 0.74),
    stock: 50,
    unitLabel: options?.unitLabel ?? 'طبق',
    imageUrl: `/assets/menus/abdo-kofta/${imageFile}`,
    isBestSeller: Boolean(options?.isBestSeller),
    isOnOffer: Boolean(options?.isOnOffer),
    active: true,
    soldCount: options?.isBestSeller ? 124 : 46,
  };
}

/**
 * Complete menu for عبده كفته (شارع الجلاء، مرسى مطروح) — 71 items across 6 sections,
 * presented in Sanad's warm cream-stone editorial aesthetic with bespoke AI studio visuals
 * for promotional offers and signature sandwiches.
 */
export const ABDO_KOFTA_MENU_PRODUCTS: SeedProductEntry[] = [
  // ── العروض والصواني (7) ──
  abdoItem(
    'tray_two_friends',
    'صينية ال 2 صحاب',
    'العروض والصواني',
    500,
    'tray-two-friends.webp',
    'صينية مشويات فاخرة لشخصين تضم كفتة وشيش طاووق ونصف فرخة مشوية وممبار على أرز بسمتي مع طحينة وسلطة وعيش بلدي.',
    { isBestSeller: true, isOnOffer: true, unitLabel: 'صينية' }
  ),
  abdoItem(
    'offer_tuesday',
    'عرض التلات',
    'العروض والصواني',
    200,
    'offer-tuesday.webp',
    'عرض التوفير الأسبوعي من عبده كفتة: حواوشي على الفحم وكفتة مشوية مع أرز بسمتي وملوخية وطحينة وسلطة وعيش.',
    { isBestSeller: true, isOnOffer: true, compareAtBasePrice: 260, unitLabel: 'عرض' }
  ),
  abdoItem(
    'offer_sandwiches',
    'عرض الساندوتشات',
    'العروض والصواني',
    150,
    'offer-sandwiches.webp',
    'بوكس ساندوتشات عبده كفتة الموفر من الحواوشي والكفتة على الفحم مع بطاطس محمرة وطحينة ومخلل.',
    { isBestSeller: true, isOnOffer: true, compareAtBasePrice: 195, unitLabel: 'عرض' }
  ),
  abdoItem(
    'offer_tawfeer',
    'عرض التوفير',
    'العروض والصواني',
    650,
    'offer-tawfeer.webp',
    'صينية عرض التوفير بتشكيلة مشويات فحم من الكفتة والفراخ والمحشي مع خضار مشوي على أرز بسمتي.',
    { isBestSeller: true, isOnOffer: true, unitLabel: 'صينية' }
  ),
  abdoItem(
    'offer_sahab',
    'عرض الصحاب',
    'العروض والصواني',
    850,
    'offer-sahab.webp',
    'صينية الصحاب للجمعات بتشكيلة عامرة من الكفتة والكباب والشيش وورق العنب والممبار.',
    { isBestSeller: true, isOnOffer: true, unitLabel: 'صينية' }
  ),
  abdoItem(
    'offer_lamma',
    'عرض اللمة',
    'العروض والصواني',
    1100,
    'offer-lamma.webp',
    'صينية اللمة العائلية بتوليفة غنية من مشويات اللحوم البلدي والفراخ والكفتة والمحاشي والمقبلات.',
    { isBestSeller: true, isOnOffer: true, unitLabel: 'صينية' }
  ),
  abdoItem(
    'offer_eila',
    'عرض العيلة',
    'العروض والصواني',
    1300,
    'offer-eila.webp',
    'أضخم صينية عائلية من عبده كفتة تضم كل أنواع المشويات على الفحم والمحاشي والممبار للولائم.',
    { isBestSeller: true, isOnOffer: true, unitLabel: 'صينية' }
  ),

  // ── المشويات بالوزن (12) ──
  abdoItem(
    'kofta_weight',
    'كفته',
    'المشويات بالوزن',
    340,
    'kofta-weight.webp',
    'كفتة لحم بلدي متبلة ببهارات عبده كفتة الأصيلة ومشوية على الفحم.',
    { isBestSeller: true, unitLabel: 'طلب' }
  ),
  abdoItem(
    'tarb_weight',
    'طرب',
    'المشويات بالوزن',
    355,
    'tarb-weight.webp',
    'طرب ضاني بلدي مشوي على الفحم بحشوة كفتة متبلة غنية بالنكهة.',
    { isBestSeller: true, unitLabel: 'طلب' }
  ),
  abdoItem(
    'neefa',
    'نيفة',
    'المشويات بالوزن',
    355,
    'neefa.webp',
    'لحم نيفة بلدي طري مشوي على نار الفحم الهادئة بمذاق الحاتي الأصيل.',
    { unitLabel: 'طلب' }
  ),
  abdoItem(
    'kidneys_testicles',
    'كلاوى ومخاصى',
    'المشويات بالوزن',
    355,
    'kidneys-testicles.webp',
    'تشكيلة كلاوي ومخاصي بلدي متبلة ومشوية على الفحم تقدم ساخنة.',
    { unitLabel: 'طلب' }
  ),
  abdoItem(
    'liver_grilled',
    'كبدة',
    'المشويات بالوزن',
    375,
    'liver-grilled.webp',
    'شرائح كبدة بلدي طازجة مشوية على الفحم مع تتبيلة الثوم والكمون.',
    { unitLabel: 'طلب' }
  ),
  abdoItem(
    'mixed_grill_weight',
    'مشكل',
    'المشويات بالوزن',
    375,
    'mixed-grill-weight.webp',
    'طبق مشويات مشكل على الفحم يضم كباب وكفتة وطرب بلدي.',
    { isBestSeller: true, unitLabel: 'طلب' }
  ),
  abdoItem(
    'kebab_shambari',
    'كباب شمبرى',
    'المشويات بالوزن',
    395,
    'kebab-shambari.webp',
    'مكعبات كباب لحم شمبري بلدي طري متبلة ومشوية على الفحم.',
    { isBestSeller: true, unitLabel: 'طلب' }
  ),
  abdoItem(
    'kebab_lamb',
    'كباب ضانى',
    'المشويات بالوزن',
    395,
    'kebab-lamb.webp',
    'مكعبات كباب لحم ضاني بلدي فاخرة مشوية على الفحم بطعم لا يقاوم.',
    { isBestSeller: true, unitLabel: 'طلب' }
  ),
  abdoItem(
    'ribs_lamb',
    'ريش ضانى',
    'المشويات بالوزن',
    435,
    'ribs-lamb.webp',
    'ريش ضاني بلدي مشوية على الفحم بتتبيلة عبده كفتة المميزة.',
    { isBestSeller: true, unitLabel: 'طلب' }
  ),
  abdoItem(
    'kilo_lamb_rice',
    'كيلو لحمة ضانى (أرز بسمتى)',
    'المشويات بالوزن',
    1000,
    'kilo-lamb-rice.webp',
    'كيلو لحمة ضاني بلدي مطهية على أصولها وتقدم على أرز بسمتي مبهر.',
    { isBestSeller: true, unitLabel: 'كيلو' }
  ),
  abdoItem(
    'kilo_lamb_pasta',
    'كيلو لحمة ضانى (مبكبكة)',
    'المشويات بالوزن',
    1000,
    'kilo-lamb-pasta.webp',
    'كيلو لحمة ضاني بلدي مطروحي تقدم فوق مكرونة مبكبكة ساخنة بالصلصة المتبلة.',
    { unitLabel: 'كيلو' }
  ),
  abdoItem(
    'kilo_lamb_special',
    'كيلو لحمة ضانى مميز',
    'المشويات بالوزن',
    1050,
    'kilo-lamb-special.webp',
    'كيلو لحمة ضاني بلدي قطع مختارة على أرز بسمتي ذهبي مبهر بالمكسرات والتوابل.',
    { isBestSeller: true, unitLabel: 'كيلو' }
  ),

  // ── الوجبات والفتة واللحوم (15) ──
  abdoItem(
    'meal_quarter_chicken',
    'وجبة 1/4 فرخة كاملة',
    'الوجبات والفتة واللحوم',
    160,
    'meal-quarter-chicken.webp',
    'ربع فرخة مشوية على الفحم تقدم مع أرز أبيض وطاجن خضار ساخن.',
    { unitLabel: 'وجبة' }
  ),
  abdoItem(
    'meal_half_chicken',
    'وجبة 1/2 فرخة كاملة',
    'الوجبات والفتة واللحوم',
    230,
    'meal-half-chicken.webp',
    'نصف فرخة مشوية على الفحم تقدم مع أرز وطاجن خضار ساخن.',
    { isBestSeller: true, unitLabel: 'وجبة' }
  ),
  abdoItem(
    'meal_quarter_kofta',
    'وجبة 1/4 كفتة كاملة',
    'الوجبات والفتة واللحوم',
    300,
    'meal-quarter-kofta.webp',
    'ربع كيلو كفتة بلدي على الفحم تقدم مع أرز وطاجن خضار ساخن.',
    { isBestSeller: true, unitLabel: 'وجبة' }
  ),
  abdoItem(
    'meal_quarter_mix',
    'وجبة 1/4 مشكل',
    'الوجبات والفتة واللحوم',
    330,
    'meal-quarter-mix.webp',
    'ربع كيلو مشكل كباب وكفتة على الفحم يقدم مع أرز وطاجن خضار.',
    { isBestSeller: true, unitLabel: 'وجبة' }
  ),
  abdoItem(
    'chicken_pane_order',
    'طلب فراخ بانيه',
    'الوجبات والفتة واللحوم',
    230,
    'chicken-pane-order.webp',
    'صدور فراخ بانيه ذهبية مقرمشة متبلة ومقلية طازجاً مع شرائح الليمون.',
    { unitLabel: 'طلب' }
  ),
  abdoItem(
    'escalope_pane',
    'طلب اسكالوب بانيه',
    'الوجبات والفتة واللحوم',
    250,
    'escalope-pane.webp',
    'شرائح لحم بتلو اسكالوب بانيه مقرمشة ذهبية اللون بطعم شرقي رائع.',
    { unitLabel: 'طلب' }
  ),
  abdoItem(
    'fried_meat_order',
    'طلب لحمة محمرة',
    'الوجبات والفتة واللحوم',
    250,
    'fried-meat-order.webp',
    'مكعبات لحمة بلدي مسلوقة ومحمرة بالسمن البلدي والفلفل الأسود.',
    { unitLabel: 'طلب' }
  ),
  abdoItem(
    'lamb_alex_liver_order',
    'طلب كبدة ضانى + اسكندرانى',
    'الوجبات والفتة واللحوم',
    250,
    'lamb-alex-liver-order.webp',
    'طبق ساخن من الكبدة الضاني والإسكندراني بالفلفل الأخضر والثوم والكمون.',
    { unitLabel: 'طلب' }
  ),
  abdoItem(
    'waraet_lahma',
    'ورقة لحمة',
    'الوجبات والفتة واللحوم',
    300,
    'waraet-lahma.webp',
    'ورقة لحمة بلدي مطهية بالخضار والبطاطس والبهارات في الفرن تقدم مع شوربة.',
    { isBestSeller: true, unitLabel: 'طلب' }
  ),
  abdoItem(
    'steak_plate',
    'استيك',
    'الوجبات والفتة واللحوم',
    330,
    'steak-plate.webp',
    'شرائح استيك لحم طري مشوي يقدم مع أرز أبيض وطبق خضار.',
    { unitLabel: 'طلب' }
  ),
  abdoItem(
    'kaware_fattah',
    'كوارع بالفتة',
    'الوجبات والفتة واللحوم',
    350,
    'kaware-fattah.webp',
    'فتة مصرية أصيلة بالخل والثوم وصلصة الطماطم مع قطع كوارع مخلية ساخنة.',
    { isBestSeller: true, unitLabel: 'طبق' }
  ),
  abdoItem(
    'grilled_steak_order',
    'طلب استيك مشوى',
    'الوجبات والفتة واللحوم',
    400,
    'grilled-steak-order.webp',
    'قطعة استيك لحم بقري فاخر مشوي على الجريل بتتبيلة الأعشاب والزبدة.',
    { unitLabel: 'طلب' }
  ),
  abdoItem(
    'moza_lamb',
    'موزة',
    'الوجبات والفتة واللحوم',
    450,
    'moza-lamb.webp',
    'موزة ضاني بلدي محمرة وطريّة تذوب في الفم بتتبيلة عبده كفتة.',
    { isBestSeller: true, unitLabel: 'طبق' }
  ),
  abdoItem(
    'moza_mandi',
    'موزة مندى',
    'الوجبات والفتة واللحوم',
    450,
    'moza-mandi.webp',
    'موزة ضاني مندي مدخنة مطهية على نار هادئة فوق أرز بسمتي مبهر.',
    { isBestSeller: true, unitLabel: 'طبق' }
  ),
  abdoItem(
    'moza_fattah',
    'موزة فتة',
    'الوجبات والفتة واللحوم',
    500,
    'moza-fattah.webp',
    'موزة ضاني بلدي محمرة تقدم فوق فتة مصرية بالعيش المحمص والصلصة والخل والثوم.',
    { isBestSeller: true, unitLabel: 'طبق' }
  ),

  // ── الحمام والبط والأرانب والفراخ (7) ──
  abdoItem(
    'single_pigeon',
    'فرد حمام',
    'الحمام والبط والأرانب والفراخ',
    260,
    'single-pigeon.webp',
    'فرد حمام بلدي محشي بالخلطة ومحمر يقدم مع أرز بالخلطة وشوربة.',
    { unitLabel: 'فرد' }
  ),
  abdoItem(
    'pair_pigeon_grilled',
    'جوز حمام مشوى',
    'الحمام والبط والأرانب والفراخ',
    300,
    'pair-pigeon-grilled.webp',
    'جوز حمام بلدي متبل ومشوي على الفحم بلون ذهبي ومذاق مدخن.',
    { unitLabel: 'جوز' }
  ),
  abdoItem(
    'pair_pigeon_stuffed',
    'جوز حمام محشى',
    'الحمام والبط والأرانب والفراخ',
    350,
    'pair-pigeon-stuffed.webp',
    'جوز حمام بلدي محشي أرز أو فريك بالخلطة المصرية الأصيلة ومحمر بالسمن البلدي.',
    { isBestSeller: true, unitLabel: 'جوز' }
  ),
  abdoItem(
    'grilled_whole_chicken',
    'فرخة مشوية',
    'الحمام والبط والأرانب والفراخ',
    300,
    'grilled-whole-chicken.webp',
    'فرخة كاملة متبلة بخلطة الأعشاب والتوابل ومشوية على الفحم.',
    { isBestSeller: true, unitLabel: 'فرخة' }
  ),
  abdoItem(
    'half_rabbit',
    'نصف أرانب',
    'الحمام والبط والأرانب والفراخ',
    300,
    'half-rabbit.webp',
    'نصف أرنب بلدي طازج مسلوق ومحمر بالسمن البلدي — مثالي بجانب طاجن الملوخية.',
    { unitLabel: 'نصف' }
  ),
  abdoItem(
    'shish_whole_chicken',
    'فرخة شيش',
    'الحمام والبط والأرانب والفراخ',
    310,
    'shish-whole-chicken.webp',
    'فرخة كاملة مخلية ومقطعة شيش مشوية على الفحم بتتبيلة غنية.',
    { isBestSeller: true, unitLabel: 'فرخة' }
  ),
  abdoItem(
    'half_duck',
    'نصف بط',
    'الحمام والبط والأرانب والفراخ',
    350,
    'half-duck.webp',
    'نصف بط بلدي محمر مقرمش من الخارج وطري من الداخل على الطريقة المصرية.',
    { isBestSeller: true, unitLabel: 'نصف' }
  ),

  // ── الطواجن والمحاشي والشوربة (15) ──
  abdoItem(
    'soup_orzo',
    'شوربة لسان عصفور',
    'الطواجن والمحاشي والشوربة',
    30,
    'soup-orzo.webp',
    'شوربة لسان عصفور ساخنة مطهية بمرقة اللحمة البلدي.',
    { unitLabel: 'طبق' }
  ),
  abdoItem(
    'soup_maghrabi',
    'شوربة مغربى',
    'الطواجن والمحاشي والشوربة',
    35,
    'soup-maghrabi.webp',
    'شوربة مغربي (حريرة) دافئة غنية بالبقوليات والطماطم والتوابل الشرقية.',
    { unitLabel: 'طبق' }
  ),
  abdoItem(
    'soup_cream',
    'شوربة كريمة',
    'الطواجن والمحاشي والشوربة',
    50,
    'soup-cream.webp',
    'شوربة كريمة غنية وناعمة تقدم ساخنة مع رشة أعشاب.',
    { unitLabel: 'طبق' }
  ),
  abdoItem(
    'soup_pigeon',
    'شوربة حمام',
    'الطواجن والمحاشي والشوربة',
    50,
    'soup-pigeon.webp',
    'مرقة حمام بلدي دسمة ومغذية تقدم ساخنة مع شريحة ليمون.',
    { unitLabel: 'طبق' }
  ),
  abdoItem(
    'soup_kaware',
    'شوربة كوارع',
    'الطواجن والمحاشي والشوربة',
    60,
    'soup-kaware.webp',
    'شوربة كوارع بلدي أصيلة غنية بالطعم ومطهية على نار هادئة.',
    { isBestSeller: true, unitLabel: 'طبق' }
  ),
  abdoItem(
    'tagine_bamia',
    'طاجن بامية سادة',
    'الطواجن والمحاشي والشوربة',
    50,
    'tagine-bamia.webp',
    'طاجن بامية مصرية ساخنة بالصلصة المتسبكة والثوم في الفخار.',
    { unitLabel: 'طاجن' }
  ),
  abdoItem(
    'tagine_molokhia',
    'طاجن ملوخية',
    'الطواجن والمحاشي والشوربة',
    50,
    'tagine-molokhia.webp',
    'طاجن ملوخية خضراء بالطشة المصرية الأصيلة يقدم ساخناً في الفخار.',
    { isBestSeller: true, unitLabel: 'طاجن' }
  ),
  abdoItem(
    'mahashi_order',
    'طلب محشى',
    'الطواجن والمحاشي والشوربة',
    100,
    'mahashi-order.webp',
    'طلب محشي مشكل ساخن من ورق العنب والباذنجان والكوسة والفلفل.',
    { unitLabel: 'طلب' }
  ),
  abdoItem(
    'gollash_order',
    'طلب جلاش',
    'الطواجن والمحاشي والشوربة',
    100,
    'gollash-order.webp',
    'قطع جلاش باللحمة المفرومة مقرمش ذهبي اللون مخبوز بالسمن البلدي.',
    { unitLabel: 'طلب' }
  ),
  abdoItem(
    'mahashi_mix',
    'محاشى مشكل',
    'الطواجن والمحاشي والشوربة',
    250,
    'mahashi-mix.webp',
    'طبق عائلي مشبع من المحاشي المشكلة الساخنة بخلطة الأرز والخضرة.',
    { isBestSeller: true, unitLabel: 'طبق' }
  ),
  abdoItem(
    'tagine_veggies_meat',
    'طاجن خضار باللحمة',
    'الطواجن والمحاشي والشوربة',
    250,
    'tagine-veggies-meat.webp',
    'طاجن فخار خضار مشكل طازج بقطع اللحمة البلدي الطرية والصلصة المتسبكة.',
    { unitLabel: 'طاجن' }
  ),
  abdoItem(
    'mombar',
    'ممبار',
    'الطواجن والمحاشي والشوربة',
    300,
    'mombar.webp',
    'طلب ممبار بلدي محشي بخلطة الأرز والخضرة ومحمر مقرمش ساخناً.',
    { isBestSeller: true, unitLabel: 'طلب' }
  ),
  abdoItem(
    'tagine_akkawi',
    'طاجن عكاوى',
    'الطواجن والمحاشي والشوربة',
    300,
    'tagine-akkawi.webp',
    'طاجن عكاوي بلدي مطهي بالبصل المكرمل والتوابل الشرقية في الفخار.',
    { isBestSeller: true, unitLabel: 'طاجن' }
  ),
  abdoItem(
    'tagine_kaware',
    'طاجن كوارع',
    'الطواجن والمحاشي والشوربة',
    300,
    'tagine-kaware.webp',
    'طاجن كوارع بلدي مطهية بالصلصة والثوم في الفرن حتى تمام النضج.',
    { isBestSeller: true, unitLabel: 'طاجن' }
  ),
  abdoItem(
    'tagine_kaware_vine',
    'طاجن كوارع بورق العنب',
    'الطواجن والمحاشي والشوربة',
    350,
    'tagine-kaware-vine.webp',
    'طاجن فخار فاخر يجمع بين ورق العنب الحامض وقطع الكوارع المخلية الطرية.',
    { isBestSeller: true, unitLabel: 'طاجن' }
  ),

  // ── السندوتشات والأرز والمكرونات (15) ──
  abdoItem(
    'sandwich_kofta',
    'سندوتش كفتة',
    'السندوتشات والأرز والمكرونات',
    60,
    'sandwich-kofta.webp',
    'سندوتش كفتة بلدي مشوية على الفحم في عيش بلدي ساخن مع طحينة وبقدونس.',
    { isBestSeller: true, unitLabel: 'سندوتش' }
  ),
  abdoItem(
    'sandwich_tarb',
    'سندوتش طرب',
    'السندوتشات والأرز والمكرونات',
    65,
    'sandwich-tarb.webp',
    'سندوتش طرب ضاني مشوي على الفحم في عيش بلدي محمص مع طحينة وخضار.',
    { isBestSeller: true, unitLabel: 'سندوتش' }
  ),
  abdoItem(
    'hawawshi_coal',
    'حواوشى على الفحم',
    'السندوتشات والأرز والمكرونات',
    70,
    'hawawshi-coal.webp',
    'رغيف حواوشي لحمة بلدي مشوي على الفحم بمذاق مدخن وقرمشة ذهبية.',
    { isBestSeller: true, unitLabel: 'رغيف' }
  ),
  abdoItem(
    'sandwich_kebab',
    'سندوتش كباب',
    'السندوتشات والأرز والمكرونات',
    125,
    'sandwich-kebab.webp',
    'سندوتش كباب لحم بلدي مشوي على الفحم في عيش بلدي مع طحينة وخضار مشوي.',
    { isBestSeller: true, unitLabel: 'سندوتش' }
  ),
  abdoItem(
    'rice_plain',
    'أرز سادة',
    'السندوتشات والأرز والمكرونات',
    35,
    'rice-plain.webp',
    'طبق أرز أبيض مصري مفلفل مطهي بالسمن البلدي.',
    { unitLabel: 'طبق' }
  ),
  abdoItem(
    'rice_red_yellow',
    'أرز أحمر أو أصفر',
    'السندوتشات والأرز والمكرونات',
    35,
    'rice-red-yellow.webp',
    'طبق أرز متبل بالبهارات الشرقية أو الصلصة الحمراء حسب اختيارك.',
    { unitLabel: 'طبق' }
  ),
  abdoItem(
    'veggies_plain',
    'خضار سادة',
    'السندوتشات والأرز والمكرونات',
    35,
    'veggies-plain.webp',
    'طبق خضار مشكل مطبوخ (تورلي / بسلة وجزر وبطاطس) بالصلصة المنزلية.',
    { unitLabel: 'طبق' }
  ),
  abdoItem(
    'pasta_garia',
    'مكرونة جارية',
    'السندوتشات والأرز والمكرونات',
    50,
    'pasta-garia.webp',
    'طبق مكرونة جارية (مبكبكة) مطروحي ساخنة بالصلصة المتبلة.',
    { isBestSeller: true, unitLabel: 'طبق' }
  ),
  abdoItem(
    'pommes_frites',
    'طلب بوم فريت',
    'السندوتشات والأرز والمكرونات',
    50,
    'pommes-frites.webp',
    'طبق بطاطس بوم فريت مقرمشة وذهبية تقدم ساخنة.',
    { unitLabel: 'طلب' }
  ),
  abdoItem(
    'rice_basmati',
    'أرز بسمتى',
    'السندوتشات والأرز والمكرونات',
    60,
    'rice-basmati.webp',
    'طبق أرز بسمتي أصفر مبهر بالكركم والبهارات العربية.',
    { unitLabel: 'طبق' }
  ),
  abdoItem(
    'rice_khalta',
    'أرز خلطة',
    'السندوتشات والأرز والمكرونات',
    60,
    'rice-khalta.webp',
    'طبق أرز بالخلطة المصرية بالقرفة والكبد والمكسرات المحمصة.',
    { unitLabel: 'طبق' }
  ),
  abdoItem(
    'rice_minced_meat',
    'أرز باللحمة المفرومة',
    'السندوتشات والأرز والمكرونات',
    60,
    'rice-minced-meat.webp',
    'طبق أرز متبل مطهي مع اللحمة المفرومة المعصجة والتوابل الشرقية.',
    { unitLabel: 'طبق' }
  ),
  abdoItem(
    'rice_beram',
    'أرز برام',
    'السندوتشات والأرز والمكرونات',
    60,
    'rice-beram.webp',
    'برام أرز معمر فلاحي بالحليب والقشطة والسمن البلدي محمر في الفرن.',
    { isBestSeller: true, unitLabel: 'برام' }
  ),
  abdoItem(
    'pasta_spaghetti',
    'مكرونة اسباجتى',
    'السندوتشات والأرز والمكرونات',
    60,
    'pasta-spaghetti.webp',
    'طبق مكرونة اسباجتي ساخنة بصلصة الطماطم المتسبكة.',
    { unitLabel: 'طبق' }
  ),
  abdoItem(
    'pasta_oven',
    'مكرونة فرن',
    'السندوتشات والأرز والمكرونات',
    60,
    'pasta-oven.webp',
    'طاجن مكرونة قلم بالصلصة واللحمة محمر في الفرن.',
    { unitLabel: 'طبق' }
  ),
];
