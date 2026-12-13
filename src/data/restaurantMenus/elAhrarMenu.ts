import { SeedProductEntry } from '../baseSeedProducts';

const AHRAR_MERCHANT_ID = 'matrouh-rest-el-ahrar';
const AHRAR_MERCHANT_NAME = 'مطعم الأحرار';

function ahrarItem(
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
    id: `el_ahrar_${slug}`,
    name,
    description,
    category: 'restaurants_cafes',
    menuCategory,
    merchantId: AHRAR_MERCHANT_ID,
    merchantShopName: AHRAR_MERCHANT_NAME,
    basePrice,
    costPrice: Math.round(basePrice * 0.74),
    stock: 50,
    unitLabel: options?.unitLabel ?? 'طبق',
    imageUrl: `/assets/menus/el-ahrar/${imageFile}`,
    isBestSeller: Boolean(options?.isBestSeller),
    isOnOffer: false,
    active: true,
    soldCount: options?.isBestSeller ? 128 : 48,
  };
}

/**
 * Complete active menu for مطعم الأحرار (شارع شكري القوتلي المتفرع، مرسى مطروح) — 72 items across 6 sections,
 * featuring Sanad warm studio-restyled Bedouin platters, clay pot tagines, charcoal grills, and AI visuals for missing items.
 */
export const EL_AHRAR_MENU_PRODUCTS: SeedProductEntry[] = [
  // ── المشويات على الفحم (8) ──
  ahrarItem(
    'whole_grilled_chicken',
    'فرخة مشوية كاملة',
    'المشويات على الفحم',
    145,
    'whole-grilled-chicken.webp',
    'فرخة كاملة متبلة بخلطة الأحرار الشرقية ومشوية على الفحم مع أرز وعيش وسلطات.',
    { isBestSeller: true, unitLabel: 'فرخة' }
  ),
  ahrarItem(
    'shish_chicken',
    'فراخ شيش',
    'المشويات على الفحم',
    150,
    'shish-chicken.webp',
    'قطع فراخ شيش متبلة ومشوية على الفحم مع خضار مشوي وتوابل شرقية.',
    { unitLabel: 'طلب' }
  ),
  ahrarItem(
    'kofta_grilled',
    'كفتة مشوية',
    'المشويات على الفحم',
    225,
    'kofta-grilled.webp',
    'أصابع كفتة لحم بلدي متبلة ومشوية على الفحم بطعم الحاتي الأصيل.',
    { isBestSeller: true, unitLabel: 'طلب' }
  ),
  ahrarItem(
    'mixed_kebab_kofta',
    'مشكل كباب وكفتة',
    'المشويات على الفحم',
    240,
    'mixed-kebab-kofta.webp',
    'تشكيلة فاخرة من الكباب الضاني والكفتة البلدي المشوية على الفحم.',
    { isBestSeller: true, unitLabel: 'طلب' }
  ),
  ahrarItem(
    'tarb',
    'طرب',
    'المشويات على الفحم',
    240,
    'tarb.webp',
    'أصابع طرب بلدي مشوي على الفحم غنية بالنكهة ومقدمة ساخنة.',
    { isBestSeller: true, unitLabel: 'طلب' }
  ),
  ahrarItem(
    'kebab',
    'كباب',
    'المشويات على الفحم',
    250,
    'kebab.webp',
    'مكعبات كباب لحم بلدي طري مشوي على الفحم مع خضار مشوي.',
    { isBestSeller: true, unitLabel: 'طلب' }
  ),
  ahrarItem(
    'ribs_lamb',
    'ريش ضاني',
    'المشويات على الفحم',
    275,
    'ribs-lamb.webp',
    'ريش ضاني برقي مطروحي مشوية على الفحم بتتبيلة مطعم الأحرار الخاصة.',
    { isBestSeller: true, unitLabel: 'طلب' }
  ),
  ahrarItem(
    'boneless_grilled_chicken',
    'مشوية مخلية',
    'المشويات على الفحم',
    320,
    'boneless-grilled-chicken.webp',
    'فراخ مشوية مخلية على الفحم مقطعة ومقدمة ساخنة في عبوة فاخرة.',
    { unitLabel: 'طلب' }
  ),

  // ── المطبخ البدوي والفتة والطيور (16) ──
  ahrarItem(
    'fattah_plain_vinegar',
    'فتة سادة خل وتوم',
    'المطبخ البدوي والفتة والطيور',
    60,
    'fattah-plain-vinegar.webp',
    'فتة مصرية أصيلة بالعيش المحمص والأرز الأبيض وصلصة الطماطم بالخل والثوم.',
    { unitLabel: 'طبق' }
  ),
  ahrarItem(
    'meal_quarter_bedouin_chicken',
    'وجبة 1/4 فراخ بدوي',
    'المطبخ البدوي والفتة والطيور',
    150,
    'meal-quarter-bedouin-chicken.webp',
    'ربع فرخة مطهية على الطريقة البدوية المطروحية مع أرز أحمر وشوربة وخضار.',
    { unitLabel: 'وجبة' }
  ),
  ahrarItem(
    'quarter_chicken_mandi',
    '1/4 فراخ مندي',
    'المطبخ البدوي والفتة والطيور',
    200,
    'quarter-chicken-mandi.webp',
    'ربع فرخة مندي مدخنة فوق أرز بسمتي مبهر تقدم مع العيش والسلطات والشوربة.',
    { isBestSeller: true, unitLabel: 'وجبة' }
  ),
  ahrarItem(
    'meal_half_lamb_head',
    'وجبة 1/2 رأس ضاني',
    'المطبخ البدوي والفتة والطيور',
    220,
    'meal-half-lamb-head.webp',
    'نصف رأس ضاني برقي مطهي على الطريقة البدوية الأصيلة يقدم مع أرز وشوربة وخضار.',
    { unitLabel: 'وجبة' }
  ),
  ahrarItem(
    'meal_bedouin_meat',
    'وجبة لحمة بدوي',
    'المطبخ البدوي والفتة والطيور',
    290,
    'meal-bedouin-meat.webp',
    'قطع لحمة ضاني بدوي مطهية بالسمن والتوابل على أرز أحمر بدوي مع شوربة وخضار.',
    { isBestSeller: true, unitLabel: 'وجبة' }
  ),
  ahrarItem(
    'waraet_lahma',
    'ورقة لحمة الأحرار',
    'المطبخ البدوي والفتة والطيور',
    300,
    'waraet-lahma.webp',
    'ورقة لحمة بلدي بالخضار والبهارات مخبوزة في الفرن تقدم مع العيش والسلطات.',
    { isBestSeller: true, unitLabel: 'طلب' }
  ),
  ahrarItem(
    'quarter_meat_mandi',
    '1/4 لحم مندي',
    'المطبخ البدوي والفتة والطيور',
    350,
    'quarter-meat-mandi.webp',
    'ربع كيلو لحم ضاني مندي مدخن طري فوق أرز بسمتي مبهر مع عيش وسلطات.',
    { isBestSeller: true, unitLabel: 'وجبة' }
  ),
  ahrarItem(
    'fattah_lamb_meat',
    'فتة لحمة ضاني',
    'المطبخ البدوي والفتة والطيور',
    350,
    'fattah-lamb-meat.webp',
    'فتة بالخل والثوم وصلصة الطماطم تعلوها قطع لحم ضاني برقي محمرة.',
    { isBestSeller: true, unitLabel: 'طبق' }
  ),
  ahrarItem(
    'fattah_kaware_boneless',
    'فتة كوارع مخلية',
    'المطبخ البدوي والفتة والطيور',
    350,
    'fattah-kaware-boneless.webp',
    'فتة مصرية بالعيش المحمص والأرز والصلصة مع قطع كوارع مخلية طرية.',
    { isBestSeller: true, unitLabel: 'طبق' }
  ),
  ahrarItem(
    'half_baladi_chicken',
    '1/2 فراخ بلدي',
    'المطبخ البدوي والفتة والطيور',
    350,
    'half-baladi-chicken.webp',
    'نصف فرخة بلدي محمرة بالسمن البلدي تقدم على أرز بدوي مع شوربة وخضار.',
    { unitLabel: 'طلب' }
  ),
  ahrarItem(
    'quarter_duck',
    '1/4 بطة',
    'المطبخ البدوي والفتة والطيور',
    400,
    'quarter-duck.webp',
    'ربع بطة بلدي محمرة مقرمشة تقدم على الطريقة البدوية مع شوربة وخضار.',
    { isBestSeller: true, unitLabel: 'طلب' }
  ),
  ahrarItem(
    'half_rabbit',
    '1/2 أرنب',
    'المطبخ البدوي والفتة والطيور',
    400,
    'half-rabbit.webp',
    'نصف أرنب بلدي محمر بالسمن البلدي يقدم مع أرز وشوربة وخضار.',
    { unitLabel: 'طلب' }
  ),
  ahrarItem(
    'fattah_moza_lamb',
    'فتة موزة ضاني',
    'المطبخ البدوي والفتة والطيور',
    600,
    'fattah-moza-lamb.webp',
    'موزة ضاني برقي كاملة محمرة تقدم فوق فتة بالخل والثوم وصلصة الطماطم.',
    { isBestSeller: true, unitLabel: 'طبق' }
  ),
  ahrarItem(
    'ahrar_plate_duck',
    'طبق الأحرار (1/4 بطة)',
    'المطبخ البدوي والفتة والطيور',
    650,
    'ahrar-plate-duck.webp',
    'طبق الأحرار البدوي المميز يضم ربع بطة محمرة مع لحم ضاني وأرز بسمتي بالمكسرات وملوخية وخضار.',
    { isBestSeller: true, unitLabel: 'صينية' }
  ),
  ahrarItem(
    'ahrar_plate_pigeon',
    'طبق الأحرار (فرد حمام)',
    'المطبخ البدوي والفتة والطيور',
    650,
    'ahrar-plate-pigeon.webp',
    'طبق الأحرار الخاص بفرد حمام محشي فريك مع لحم ضاني بدوي وأرز بالمكسرات وملوخية وطحينة.',
    { isBestSeller: true, unitLabel: 'صينية' }
  ),
  ahrarItem(
    'ahrar_plate_chicken',
    'طبق الأحرار (1/4 فرخة)',
    'المطبخ البدوي والفتة والطيور',
    650,
    'ahrar-plate-chicken.webp',
    'طبق الأحرار الفاخر بربع فرخة بلدي محمرة ولحم ضاني بدوي وأرز بسمتي بالمكسرات وشوربة وخضار.',
    { isBestSeller: true, unitLabel: 'صينية' }
  ),

  // ── الوجبات المشوية (5) ──
  ahrarItem(
    'quarter_grilled_chicken',
    '1/4 فراخ مشوي',
    'الوجبات المشوية',
    160,
    'quarter-grilled-chicken.webp',
    'ربع فرخة مشوية على الفحم تقدم مع أرز بدوي وشوربة وخضار.',
    { unitLabel: 'وجبة' }
  ),
  ahrarItem(
    'meal_chicken_pane',
    'وجبة فراخ بانيه',
    'الوجبات المشوية',
    200,
    'meal-chicken-pane.webp',
    'وجبة صدور فراخ بانيه ذهبية مقرمشة مع أرز بسمتي وبطاطس محمرة وسلطة وطحينة.',
    { unitLabel: 'وجبة' }
  ),
  ahrarItem(
    'half_grilled_chicken',
    '1/2 فراخ مشوي',
    'الوجبات المشوية',
    250,
    'half-grilled-chicken.webp',
    'نصف فرخة مشوية على الفحم تقدم مع أرز وعيش بلدي وسلطات ومقبلات.',
    { isBestSeller: true, unitLabel: 'وجبة' }
  ),
  ahrarItem(
    'meal_grilled_kofta',
    'وجبة كفتة مشوية',
    'الوجبات المشوية',
    300,
    'meal-grilled-kofta.webp',
    'وجبة كفتة بلدي مشوية على الفحم مع أرز وعيش بلدي وسلطة وطحينة.',
    { isBestSeller: true, unitLabel: 'وجبة' }
  ),
  ahrarItem(
    'meal_quarter_mix',
    'وجبة 1/4 مشكل',
    'الوجبات المشوية',
    320,
    'meal-quarter-mix.webp',
    'ربع كيلو مشويات مشكل كباب وكفتة على الفحم مع أرز وعيش بلدي وسلطات.',
    { isBestSeller: true, unitLabel: 'وجبة' }
  ),

  // ── الطواجن والخضار والشوربة (15) ──
  ahrarItem(
    'soup_maghrabi',
    'شوربة مغربي',
    'الطواجن والخضار والشوربة',
    40,
    'soup-maghrabi.webp',
    'شوربة مغربي مطروحي ساخنة متبلة بالكمون والأعشاب والطماطم.',
    { isBestSeller: true, unitLabel: 'طبق' }
  ),
  ahrarItem(
    'soup_orzo',
    'شوربة لسان عصفور',
    'الطواجن والخضار والشوربة',
    40,
    'soup-orzo.webp',
    'شوربة لسان عصفور ساخنة مطهية بمرقة اللحم الضاني البلدي.',
    { unitLabel: 'طبق' }
  ),
  ahrarItem(
    'soup_kaware_plain',
    'شوربة كوارع سادة',
    'الطواجن والخضار والشوربة',
    50,
    'soup-kaware-plain.webp',
    'مرقة كوارع بلدي دسمة ومغذية مطهية على نار هادئة.',
    { unitLabel: 'طبق' }
  ),
  ahrarItem(
    'soup_pigeon',
    'شوربة حمام',
    'الطواجن والخضار والشوربة',
    90,
    'soup-pigeon.webp',
    'شوربة حمام بلدي ساخنة غنية بالطعم والفائدة.',
    { unitLabel: 'طبق' }
  ),
  ahrarItem(
    'soup_kaware_pieces',
    'شوربة كوارع قطع',
    'الطواجن والخضار والشوربة',
    120,
    'soup-kaware-pieces.webp',
    'طبق شوربة كوارع ساخن غني بقطع الكوارع البلدي المخلية.',
    { isBestSeller: true, unitLabel: 'طبق' }
  ),
  ahrarItem(
    'plate_beans',
    'طبق فاصوليا',
    'الطواجن والخضار والشوربة',
    50,
    'plate-beans.webp',
    'طاجن فاصوليا بيضاء بالصلصة المصرية المتسبكة.',
    { unitLabel: 'طبق' }
  ),
  ahrarItem(
    'plate_mixed_veggies',
    'طبق خضار مشكل',
    'الطواجن والخضار والشوربة',
    50,
    'plate-mixed-veggies.webp',
    'طاجن خضار مشكل طازج بالصلصة البيتية (بسلة وجزر وبطاطس وكوسة).',
    { unitLabel: 'طبق' }
  ),
  ahrarItem(
    'plate_bamia',
    'طبق بامية',
    'الطواجن والخضار والشوربة',
    60,
    'plate-bamia.webp',
    'طاجن بامية مصرية بالصلصة والثوم والفلفل تقدم ساخنة.',
    { unitLabel: 'طبق' }
  ),
  ahrarItem(
    'plate_molokhia',
    'طبق ملوخية',
    'الطواجن والخضار والشوربة',
    60,
    'plate-molokhia.webp',
    'طاجن ملوخية خضراء بالطشة المصرية والكزبرة والثوم.',
    { isBestSeller: true, unitLabel: 'طبق' }
  ),
  ahrarItem(
    'tagine_moammar_meat',
    'طاجن أرز معمر باللحم',
    'الطواجن والخضار والشوربة',
    280,
    'tagine-moammar-meat.webp',
    'طاجن أرز معمر فلاحي بالحليب والقشطة والسمن البلدي مع قطع لحم ضاني.',
    { isBestSeller: true, unitLabel: 'طاجن' }
  ),
  ahrarItem(
    'tagine_orzo_meat',
    'طاجن لسان عصفور باللحم',
    'الطواجن والخضار والشوربة',
    280,
    'tagine-orzo-meat.webp',
    'طاجن فخار لسان عصفور محمر بالصلصة وقطع اللحمة البلدي الطرية في الفرن.',
    { unitLabel: 'طاجن' }
  ),
  ahrarItem(
    'tagine_veggies_meat',
    'طاجن خضار باللحمة',
    'الطواجن والخضار والشوربة',
    300,
    'tagine-veggies-meat.webp',
    'طاجن تورلي خضار مشكل بقطع اللحم البلدي مخبوز في الفخار.',
    { unitLabel: 'طاجن' }
  ),
  ahrarItem(
    'tagine_akkawi',
    'طاجن عكاوي',
    'الطواجن والخضار والشوربة',
    350,
    'tagine-akkawi.webp',
    'طاجن عكاوي بلدي بالبصل المكرمل والتوابل مطهي ببطء في الفخار.',
    { isBestSeller: true, unitLabel: 'طاجن' }
  ),
  ahrarItem(
    'tagine_kaware',
    'طاجن كوارع',
    'الطواجن والخضار والشوربة',
    350,
    'tagine-kaware.webp',
    'طاجن كوارع بلدي بالصلصة والثوم مخبوز ساخناً في الفخار.',
    { isBestSeller: true, unitLabel: 'طاجن' }
  ),
  ahrarItem(
    'tagine_vine_kaware',
    'طاجن ورق عنب كوارع',
    'الطواجن والخضار والشوربة',
    350,
    'tagine-vine-kaware.webp',
    'طاجن ورق عنب ملفوف بقطع الكوارع البلدي الطرية ونكهة الليمون ودبس الرمان.',
    { isBestSeller: true, unitLabel: 'طاجن' }
  ),

  // ── الأرز والمكرونات والكسكسي (11) ──
  ahrarItem(
    'rice_mixed_colors',
    'أرز أبيض / أحمر / أصفر',
    'الأرز والمكرونات والكسكسي',
    50,
    'rice-mixed-colors.webp',
    'طبق أرز مطروحي مفلفل متاح أبيض أو أحمر بدوي أو أصفر حسب اختيارك.',
    { unitLabel: 'طبق' }
  ),
  ahrarItem(
    'rice_vermicelli',
    'أرز بشعرية',
    'الأرز والمكرونات والكسكسي',
    50,
    'rice-vermicelli.webp',
    'طبق أرز مصري بالشعرية المحمرة والسمن البلدي.',
    { unitLabel: 'طبق' }
  ),
  ahrarItem(
    'pasta_garia',
    'مكرونة جارية',
    'الأرز والمكرونات والكسكسي',
    50,
    'pasta-garia.webp',
    'مكرونة جارية (مبكبكة) مطروحي أصلية بالصلصة المتبلة تقدم ساخنة.',
    { isBestSeller: true, unitLabel: 'طبق' }
  ),
  ahrarItem(
    'rice_nuts',
    'أرز بالمكسرات',
    'الأرز والمكرونات والكسكسي',
    70,
    'rice-nuts.webp',
    'أرز بالخلطة المصرية الأصيلة مغطى بالمكسرات المحمصة والزبيب.',
    { unitLabel: 'طبق' }
  ),
  ahrarItem(
    'rice_moammar_ghee',
    'برام أرز معمر بالسمنة',
    'الأرز والمكرونات والكسكسي',
    80,
    'rice-moammar-ghee.webp',
    'برام أرز معمر فلاحي بالحليب والقشطة والسمنة البلدي بوش محمر.',
    { isBestSeller: true, unitLabel: 'برام' }
  ),
  ahrarItem(
    'rice_basmati_plain',
    'أرز بسمتي سادة',
    'الأرز والمكرونات والكسكسي',
    80,
    'rice-basmati-plain.webp',
    'طبق أرز بسمتي ذهبي مفلفل بالتوابل العربية والزعفران.',
    { unitLabel: 'طبق' }
  ),
  ahrarItem(
    'rice_minced_meat',
    'أرز باللحمة المفرومة',
    'الأرز والمكرونات والكسكسي',
    100,
    'rice-minced-meat.webp',
    'طبق أرز متبل باللحمة المفرومة المعصجة والتوابل الشرقية.',
    { unitLabel: 'طبق' }
  ),
  ahrarItem(
    'rice_basmati_nuts',
    'أرز بسمتي مكسرات',
    'الأرز والمكرونات والكسكسي',
    100,
    'rice-basmati-nuts.webp',
    'أرز بسمتي أصفر فاخر مزين باللوز والزبيب والمكسرات المحمصة.',
    { isBestSeller: true, unitLabel: 'طبق' }
  ),
  ahrarItem(
    'pasta_oven',
    'مكرونة فرن',
    'الأرز والمكرونات والكسكسي',
    100,
    'pasta-oven.webp',
    'طاجن مكرونة بالبشاميل واللحمة المفرومة محمر ذهبياً في الفرن.',
    { unitLabel: 'طبق' }
  ),
  ahrarItem(
    'pasta_bolognese',
    'مكرونة اسباجتي بولونيز',
    'الأرز والمكرونات والكسكسي',
    100,
    'pasta-bolognese.webp',
    'مكرونة اسباجتي ساخنة بصوص الطماطم البولونيز واللحمة المفرومة.',
    { unitLabel: 'طبق' }
  ),
  ahrarItem(
    'couscous_veggies',
    'كسكسي بالخضار',
    'الأرز والمكرونات والكسكسي',
    100,
    'couscous-veggies.webp',
    'كسكسي مطروحي أصيل مطهو على البخار مع الخضار المتبل والمرقة البدوية.',
    { isBestSeller: true, unitLabel: 'طبق' }
  ),

  // ── السندوتشات والمقبلات والسلطات (17) ──
  ahrarItem(
    'hawawshi_ahrar',
    'حواوشي الأحرار',
    'السندوتشات والمقبلات والسلطات',
    80,
    'hawawshi-ahrar.webp',
    'رغيف حواوشي الأحرار بلحمة بلدي متبلة ومخبوز مقرمشاً.',
    { isBestSeller: true, unitLabel: 'رغيف' }
  ),
  ahrarItem(
    'sandwich_kofta',
    'ساندوتش كفتة',
    'السندوتشات والمقبلات والسلطات',
    90,
    'sandwich-kofta.webp',
    'ساندوتش كفتة بلدي مشوية على الفحم مع خضار وطحينة.',
    { isBestSeller: true, unitLabel: 'سندوتش' }
  ),
  ahrarItem(
    'sandwich_tarb',
    'ساندوتش طرب',
    'السندوتشات والمقبلات والسلطات',
    100,
    'sandwich-tarb.webp',
    'ساندوتش طرب ضاني مشوي على الفحم ساخن وغني بالنكهة.',
    { unitLabel: 'سندوتش' }
  ),
  ahrarItem(
    'sandwich_sausage',
    'ساندوتش سجق',
    'السندوتشات والمقبلات والسلطات',
    100,
    'sandwich-sausage.webp',
    'ساندوتش سجق بلدي مشوي ومبهر بالفلفل والتوابل الشرقية.',
    { unitLabel: 'سندوتش' }
  ),
  ahrarItem(
    'sandwich_liver',
    'ساندوتش كبدة',
    'السندوتشات والمقبلات والسلطات',
    100,
    'sandwich-liver.webp',
    'ساندوتش كبدة إسكندراني بلدي بالفلفل الأخضر والثوم والكمون.',
    { unitLabel: 'سندوتش' }
  ),
  ahrarItem(
    'sandwich_makhasi',
    'ساندوتش مخاصي',
    'السندوتشات والمقبلات والسلطات',
    110,
    'sandwich-makhasi.webp',
    'ساندوتش مخاصي بلدي متبلة ومشوية على الفحم ساخنة.',
    { unitLabel: 'سندوتش' }
  ),
  ahrarItem(
    'sandwich_kebab',
    'ساندوتش كباب',
    'السندوتشات والمقبلات والسلطات',
    115,
    'sandwich-kebab.webp',
    'ساندوتش كباب لحم بلدي مشوي على الفحم مع طحينة وبقدونس.',
    { isBestSeller: true, unitLabel: 'سندوتش' }
  ),
  ahrarItem(
    'pommes_frites',
    'بطاطس بوم فريت',
    'السندوتشات والمقبلات والسلطات',
    50,
    'pommes-frites.webp',
    'طبق بطاطس محمرة ذهبية ومقرمشة تقدم ساخنة.',
    { unitLabel: 'طبق' }
  ),
  ahrarItem(
    'mahashi_zucchini_eggplant',
    'كوسة / باذنجان / فلفل',
    'السندوتشات والمقبلات والسلطات',
    100,
    'mahashi-zucchini-eggplant.webp',
    'طبق محشي ساخن مشكل من الكوسة والباذنجان والفلفل الأخضر بخلطة الأرز.',
    { unitLabel: 'طبق' }
  ),
  ahrarItem(
    'sambousek',
    'سمبوسك',
    'السندوتشات والمقبلات والسلطات',
    100,
    'sambousek.webp',
    'طبق سمبوسك مقرمشة ذهبية محشوة ساخنة ومقلية طازجاً.',
    { unitLabel: 'طبق' }
  ),
  ahrarItem(
    'vine_leaves_mombar',
    'ورق عنب / ممبار',
    'السندوتشات والمقبلات والسلطات',
    150,
    'vine-leaves-mombar.webp',
    'طبق مقبلات مشكل من ورق العنب والممبار البلدي المحمر.',
    { isBestSeller: true, unitLabel: 'طبق' }
  ),
  ahrarItem(
    'green_salad',
    'سلطة خضراء',
    'السندوتشات والمقبلات والسلطات',
    15,
    'green-salad.webp',
    'علبة سلطة خضراء بلدي طازجة من الطماطم والخيار والخس والفلفل.',
    { unitLabel: 'علبة' }
  ),
  ahrarItem(
    'tahini',
    'طحينة',
    'السندوتشات والمقبلات والسلطات',
    15,
    'tahini.webp',
    'علبة سلطة طحينة كريمية بالكمون والليمون والزيت.',
    { unitLabel: 'علبة' }
  ),
  ahrarItem(
    'baba_ghanoush',
    'بابا غنوج',
    'السندوتشات والمقبلات والسلطات',
    15,
    'baba-ghanoush.webp',
    'علبة بابا غنوج باذنجان مشوي بالطحينة والثوم وزيت الزيتون.',
    { unitLabel: 'علبة' }
  ),
  ahrarItem(
    'toumeya',
    'تومية',
    'السندوتشات والمقبلات والسلطات',
    15,
    'toumeya.webp',
    'علبة صوص ثومية كريمي غني يناسب المشويات والفراخ.',
    { unitLabel: 'علبة' }
  ),
  ahrarItem(
    'beetroot_salad',
    'بنجر',
    'السندوتشات والمقبلات والسلطات',
    15,
    'beetroot-salad.webp',
    'علبة سلطة بنجر طازج متبل بالكمون والليمون وزيت الزيتون.',
    { unitLabel: 'علبة' }
  ),
  ahrarItem(
    'pickles',
    'مخلل',
    'السندوتشات والمقبلات والسلطات',
    15,
    'pickles.webp',
    'علبة مخلل بلدي مشكل مقرمش (جزر وخيار ولفت وزيتون).',
    { unitLabel: 'علبة' }
  ),
];
