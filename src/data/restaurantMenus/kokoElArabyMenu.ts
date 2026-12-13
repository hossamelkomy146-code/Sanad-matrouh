import { MealSizeOption } from '../../types';
import { SeedProductEntry } from '../baseSeedProducts';

const KOKO_MERCHANT_ID = 'matrouh-rest-koko-el-araby';
const KOKO_MERCHANT_NAME = 'مطعم كوكو العربي للمشويات';

function kokoItem(
  slug: string,
  name: string,
  menuCategory: string,
  basePrice: number,
  imageUrl: string,
  description: string,
  options?: {
    isBestSeller?: boolean;
    isOnOffer?: boolean;
    unitLabel?: string;
    mealSizes?: MealSizeOption[];
  }
): SeedProductEntry {
  return {
    id: `koko_araby_${slug}`,
    name,
    description,
    category: 'restaurants_cafes',
    menuCategory,
    merchantId: KOKO_MERCHANT_ID,
    merchantShopName: KOKO_MERCHANT_NAME,
    basePrice,
    costPrice: Math.round(basePrice * 0.74),
    stock: 60,
    unitLabel: options?.unitLabel ?? 'طبق',
    imageUrl,
    isBestSeller: Boolean(options?.isBestSeller),
    isOnOffer: Boolean(options?.isOnOffer),
    mealSizes: options?.mealSizes,
    active: true,
    soldCount: options?.isBestSeller ? 158 : 52,
  };
}

function weightedGrill(
  slug: string,
  name: string,
  thirdKiloPrice: number,
  fullKiloPrice: number,
  imageUrl: string,
  description: string,
  isBestSeller = false
): SeedProductEntry {
  return kokoItem(
    slug,
    name,
    'المشويات',
    thirdKiloPrice,
    imageUrl,
    `${description} — اختر الوزن المناسب لك (1/3 كيلو أو كيلو كامل).`,
    {
      isBestSeller,
      unitLabel: 'بالوزن (1/3 كيلو / كيلو)',
      mealSizes: [
        { label: '1/3 كيلو', extraPrice: 0 },
        { label: 'كيلو كامل', extraPrice: fullKiloPrice - thirdKiloPrice },
      ],
    }
  );
}

/**
 * Complete active menu for مطعم كوكو العربي للمشويات والأكلات البدوية (أمام صيدلية ماهر الصريحي، مرسى مطروح)
 * 94 verified items across 11 sections, with interactive 1/3 kilo & full kilo selection on all 13 weighted grills.
 */
export const KOKO_EL_ARABY_MENU_PRODUCTS: SeedProductEntry[] = [
  // ── المشويات (14: 13 بالوزن + طلب موزة ضاني) ──
  weightedGrill(
    'moshakel',
    'مشكل',
    360,
    960,
    '/assets/menus/abdo-kofta/mixed-grill-weight.webp',
    'تشكيلة مشويات كوكو العربي على الفحم (كباب وكفتة وريش)',
    true
  ),
  weightedGrill(
    'kofta',
    'كفتة',
    330,
    880,
    '/assets/menus/abdo-kofta/kofta-weight.webp',
    'كفتة لحم بلدي متبلة ومشوية على الفحم بنكهة كوكو العربي',
    true
  ),
  weightedGrill(
    'kebab_dani',
    'كباب ضاني',
    390,
    1040,
    '/assets/menus/abdo-kofta/kebab-lamb.webp',
    'كباب لحم ضاني برقي طري مشوي على الفحم',
    true
  ),
  weightedGrill(
    'neefa',
    'نيفا',
    350,
    940,
    '/assets/menus/abdo-kofta/neefa.webp',
    'نيفا ضاني طرية مطهية ومحمرة على الطريقة الأصلية'
  ),
  weightedGrill(
    'tarb',
    'طرب',
    350,
    930,
    '/assets/menus/abdo-kofta/tarb-weight.webp',
    'طرب ضاني ملفوف بالمنديل ومشوي على نار الفحم الهادئة',
    true
  ),
  weightedGrill(
    'filetto_dani',
    'فلتو ضاني',
    410,
    1100,
    '/assets/menus/kamna/grills-kilo.webp',
    'قطع فلتو ضاني صافية طرية مشوية على الفحم'
  ),
  weightedGrill(
    'filetto_shambari',
    'فلتو شمبري',
    375,
    950,
    '/assets/menus/abdo-kofta/kebab-shambari.webp',
    'قطع فلتو شمبري بلدي متبلة ومشوية بعناية على الفحم'
  ),
  weightedGrill(
    'kebda_baqari',
    'كبدة بقري',
    320,
    850,
    '/assets/menus/abdo-kofta/liver-grilled.webp',
    'شرائح كبدة بقري طازجة مشوية على الفحم بالتوابل والليمون'
  ),
  weightedGrill(
    'kebda_dani',
    'كبدة ضاني',
    375,
    1000,
    '/assets/menus/abdo-kofta/liver-grilled.webp',
    'شرائح كبدة ضاني برقي طازجة مشوية على الفحم'
  ),
  weightedGrill(
    'kalawy_makhasi',
    'كلاوي ومخاصي',
    355,
    950,
    '/assets/menus/abdo-kofta/kidneys-testicles.webp',
    'كلاوي ومخاصي ضاني طازجة مشوية على الفحم بتتبيلة خاصة'
  ),
  weightedGrill(
    'reyash_dani',
    'ريش ضاني',
    430,
    1150,
    '/assets/menus/abdo-kofta/ribs-lamb.webp',
    'ريش ضاني برقي فاخرة مشوية على الفحم',
    true
  ),
  weightedGrill(
    'sogoq_dani',
    'سجق ضاني',
    335,
    900,
    '/assets/menus/kamna/grills-kilo.webp',
    'سجق ضاني بلدي متبل مشوي على الفحم'
  ),
  weightedGrill(
    'shish_tawook',
    'شيش طاووق',
    205,
    550,
    '/assets/menus/el-ahrar/shish-chicken.webp',
    'مكعبات شيش طاووق دجاج طرية مشوية على الفحم مع الخضار'
  ),
  kokoItem(
    'talab_moza_dani',
    'طلب موزة ضاني',
    'المشويات',
    440,
    '/assets/menus/abdo-kofta/moza-lamb.webp',
    'طلب موزة ضاني برقي طرية مطهية ومشوية بخلطة كوكو العربي مع عيش وسلطات.',
    { isBestSeller: true, unitLabel: 'طلب' }
  ),

  // ── وجبات كوكو المميزة (7) ──
  kokoItem(
    'meal_third_meat_full',
    'وجبة ثلث لحمة كاملة',
    'وجبات كوكو المميزة',
    330,
    '/assets/menus/el-ahrar/meal-bedouin-meat.webp',
    'وجبة متكاملة تحتوي على ثلث كيلو لحم مشوي أو بدوي مع أرز وشوربة وخضار وعيش وسلطات.',
    { isBestSeller: true, unitLabel: 'وجبة' }
  ),
  kokoItem(
    'meal_quarter_meat_full',
    'وجبة ربع لحمة كاملة',
    'وجبات كوكو المميزة',
    240,
    '/assets/menus/abdo-kofta/meal-quarter-mix.webp',
    'وجبة ربع كيلو لحمة كاملة مع أرز وشوربة وخضار وسلطات طازجة.',
    { unitLabel: 'وجبة' }
  ),
  kokoItem(
    'meal_half_chicken_full',
    'وجبة نصف فرخة كاملة',
    'وجبات كوكو المميزة',
    240,
    '/assets/menus/abdo-kofta/meal-half-chicken.webp',
    'نصف فرخة مشوية على الفحم مع أرز وخضار وشوربة وسلطات.',
    { isBestSeller: true, unitLabel: 'وجبة' }
  ),
  kokoItem(
    'meal_quarter_chicken_full',
    'وجبة ربع فرخة كاملة',
    'وجبات كوكو المميزة',
    150,
    '/assets/menus/abdo-kofta/meal-quarter-chicken.webp',
    'ربع فرخة مشوية على الفحم تُقدم مع أرز وشوربة وخضار وسلطات.',
    { unitLabel: 'وجبة' }
  ),
  kokoItem(
    'meal_half_mandi_chicken',
    'وجبة نصف مندي فراخ',
    'وجبات كوكو المميزة',
    250,
    '/assets/menus/el-ahrar/quarter-chicken-mandi.webp',
    'نصف فرخة مندي مدخن تُقدم على أرز بسمتي مبهر مع شوربة وسلطات.',
    { isBestSeller: true, unitLabel: 'وجبة' }
  ),
  kokoItem(
    'talab_mandi_lahma',
    'طلب مندي لحمة',
    'وجبات كوكو المميزة',
    490,
    '/assets/menus/kamna/mandi-feast.webp',
    'طلب لحم ضاني مندي مطهو ببطء فوق أرز بسمتي بالزعفران مع شوربة وسلطات.',
    { isBestSeller: true, unitLabel: 'طلب' }
  ),
  kokoItem(
    'meal_moza',
    'وجبة موزة',
    'وجبات كوكو المميزة',
    520,
    '/assets/menus/abdo-kofta/moza-mandi.webp',
    'موزة ضاني فاخرة كاملة مع أرز بسمتي مبهر وشوربة وخضار وسلطات.',
    { isBestSeller: true, unitLabel: 'وجبة' }
  ),

  // ── أكلات بدوية (9) ──
  kokoItem(
    'kebda_dani_qalaya',
    'كبدة ضاني محمرة قلاية',
    'أكلات بدوية',
    130,
    '/assets/menus/abdo-kofta/lamb-alex-liver-order.webp',
    'كبدة ضاني طازجة محمرة قلاية بالسمن البلدي والفلفل والتوابل البدوية.',
    { isBestSeller: true }
  ),
  kokoItem(
    'makarona_garia_spaghetti',
    'مكرونة جارية سباجتي',
    'أكلات بدوية',
    45,
    '/assets/menus/abdo-kofta/pasta-spaghetti.webp',
    'مكرونة سباجتي جارية مطهوة في الصلصة المتبلة على الطريقة البدوية.'
  ),
  kokoItem(
    'makarona_garia_mebakbaka',
    'مكرونة جارية مبكبكة',
    'أكلات بدوية',
    45,
    '/assets/menus/el-ahrar/pasta-garia.webp',
    'مكرونة مبكبكة مطروحية ساخنة بالصلصة والتوابل البدوية الأصيلة.',
    { isBestSeller: true }
  ),
  kokoItem(
    'couscous_khodar',
    'طبق كسكسي بالخضار',
    'أكلات بدوية',
    65,
    '/assets/menus/el-ahrar/couscous-veggies.webp',
    'كسكسي بدوي أصيل مطهو على البخار مع الخضار والمرق الساخن.'
  ),
  kokoItem(
    'kilo_lahma_dani_rice',
    'كيلو لحمة ضاني في أرز',
    'أكلات بدوية',
    950,
    '/assets/menus/abdo-kofta/kilo-lamb-rice.webp',
    'كيلو لحم ضاني برقي مطهي على الطريقة البدوية يُقدم مع أرز + شوربة + خضار.',
    { isBestSeller: true, unitLabel: 'كيلو' }
  ),
  kokoItem(
    'kilo_lahma_dani_pasta',
    'كيلو لحمة ضاني في مكرونة',
    'أكلات بدوية',
    950,
    '/assets/menus/abdo-kofta/kilo-lamb-pasta.webp',
    'كيلو لحم ضاني برقي أصيل يُقدم مع مكرونة جارية + شوربة + خضار.',
    { unitLabel: 'كيلو' }
  ),
  kokoItem(
    'kilo_lahma_dani_couscous',
    'كيلو لحمة ضاني في كسكسي',
    'أكلات بدوية',
    1000,
    '/assets/menus/el-ahrar/couscous-veggies.webp',
    'كيلو لحم ضاني برقي فاخر فوق كسكسي بدوي ساخن مع شوربة وخضار.',
    { isBestSeller: true, unitLabel: 'كيلو' }
  ),
  kokoItem(
    'kilo_lahma_dani_basmati',
    'كيلو لحمة ضاني في أرز بسمتي',
    'أكلات بدوية',
    1000,
    '/assets/menus/abdo-kofta/kilo-lamb-special.webp',
    'كيلو لحم ضاني برقي مطهي على أرز بسمتي مبهر بالمكسرات مع شوربة وخضار.',
    { isBestSeller: true, unitLabel: 'كيلو' }
  ),
  kokoItem(
    'deek_baladi_makhsoos',
    'ديك بلدي مخصوص في أرز أو شوربة',
    'أكلات بدوية',
    480,
    '/assets/menus/koko-el-araby/bedouin-rooster.webp',
    'ديك بلدي مخصوص محمر بالسمن البلدي يُقدم مع أرز أو شوربة حسب الاختيار.',
    {
      isBestSeller: true,
      unitLabel: 'ديك كامل',
      mealSizes: [
        { label: 'ديك وسط', extraPrice: 0 },
        { label: 'ديك كبير', extraPrice: 70 },
      ],
    }
  ),

  // ── الطيور (4) ──
  kokoItem(
    'goz_hamam_mahshy',
    'جوز حمام محشي',
    'الطيور',
    330,
    '/assets/menus/abdo-kofta/pair-pigeon-stuffed.webp',
    'جوز حمام بلدي محشي أرز بالكبد والقوانص ومحمر بالسمن البلدي.',
    { isBestSeller: true, unitLabel: 'جوز' }
  ),
  kokoItem(
    'goz_hamam_mashwy',
    'جوز حمام مشوي',
    'الطيور',
    280,
    '/assets/menus/abdo-kofta/pair-pigeon-grilled.webp',
    'جوز حمام بلدي متبل ومشوي على الفحم بخلطة كوكو العربي.',
    { unitLabel: 'جوز' }
  ),
  kokoItem(
    'farkha_mashwya',
    'فرخة مشوية',
    'الطيور',
    300,
    '/assets/menus/abdo-kofta/grilled-whole-chicken.webp',
    'فرخة كاملة متبلة ومشوية على الفحم تُقدم مع عيش وسلطات.',
    { isBestSeller: true, unitLabel: 'فرخة' }
  ),
  kokoItem(
    'farkha_shish',
    'فرخة شيش',
    'الطيور',
    300,
    '/assets/menus/abdo-kofta/shish-whole-chicken.webp',
    'فرخة شيش مقطعة ومتبلة بالبهارات الشرقية ومشوية على الفحم.',
    { unitLabel: 'فرخة' }
  ),

  // ── طواجن كوكو (5) ──
  kokoItem(
    'tagine_akkawi',
    'طاجن عكاوي',
    'طواجن كوكو',
    300,
    '/assets/menus/el-ahrar/tagine-akkawi.webp',
    'طاجن عكاوي مطهو ببطء في الفخار بالبصل المكرمل والتوابل.',
    { isBestSeller: true, unitLabel: 'طاجن' }
  ),
  kokoItem(
    'tagine_khodar_lahma',
    'طاجن خضار باللحمة',
    'طواجن كوكو',
    170,
    '/assets/menus/el-ahrar/tagine-veggies-meat.webp',
    'طاجن خضار مشكل بالصلصة الطازجة وقطع اللحم البلدي في الفرن.',
    { unitLabel: 'طاجن' }
  ),
  kokoItem(
    'tagine_kaware',
    'طاجن كوارع',
    'طواجن كوكو',
    180,
    '/assets/menus/el-ahrar/tagine-kaware.webp',
    'طاجن كوارع بلدي بالصلصة المتبلة والثوم مخبوز في الفخار.',
    { unitLabel: 'طاجن' }
  ),
  kokoItem(
    'tagine_bamia_lahma',
    'طاجن بامية باللحمة',
    'طواجن كوكو',
    170,
    '/assets/menus/abdo-kofta/tagine-bamia.webp',
    'طاجن بامية بلدي باللحم الضاني والتقلية في الفخار.',
    { unitLabel: 'طاجن' }
  ),
  kokoItem(
    'tagine_waraq_enab_kaware',
    'طاجن ورق عنب بالكوارع',
    'طواجن كوكو',
    260,
    '/assets/menus/el-ahrar/tagine-vine-kaware.webp',
    'طاجن ورق عنب فاخر مطهو مع قطع الكوارع المخلية في الفرن.',
    { isBestSeller: true, unitLabel: 'طاجن' }
  ),

  // ── المطبخ الشرقي (5) ──
  kokoItem(
    'fattet_kaware',
    'فتة كوارع',
    'المطبخ الشرقي',
    220,
    '/assets/menus/abdo-kofta/kaware-fattah.webp',
    'فتة مصرية بالعيش المحمص والأرز وصلصة الثوم والخل مع قطع كوارع طرية.'
  ),
  kokoItem(
    'ferakh_pane',
    'فراخ بانية',
    'المطبخ الشرقي',
    150,
    '/assets/menus/abdo-kofta/chicken-pane-order.webp',
    'شرائح صدور دجاج بانية ذهبية مقرمشة تُقدم ساخنة.'
  ),
  kokoItem(
    'waraq_lahma_batates',
    'ورق لحمة بالبطاطس',
    'المطبخ الشرقي',
    250,
    '/assets/menus/el-ahrar/waraet-lahma.webp',
    'ورقة لحمة بلدي مطهية ببطء مع شرائح البطاطس والبصل والخضار المتبل.',
    { isBestSeller: true }
  ),
  kokoItem(
    'moza_dani_fatta',
    'موزة ضاني + فتة',
    'المطبخ الشرقي',
    480,
    '/assets/menus/el-ahrar/fattah-moza-lamb.webp',
    'موزة ضاني برقي طرية فوق طبق فتة مصرية بالثوم والخل والسمن البلدي.',
    { isBestSeller: true }
  ),
  kokoItem(
    'escalope_pane',
    'سكلوب بانية',
    'المطبخ الشرقي',
    250,
    '/assets/menus/abdo-kofta/escalope-pane.webp',
    'شرائح لحم سكلوب بانية طرية محمرة ومقرمشة.'
  ),

  // ── المحاشي (3) ──
  kokoItem(
    'mahshy_waraq_enab',
    'محشي ورق عنب',
    'المحاشي',
    110,
    '/assets/menus/el-ahrar/vine-leaves-mombar.webp',
    'طبق محشي ورق عنب طري بخلطة الأرز والليمون ودبس الرمان.',
    { unitLabel: 'طلب' }
  ),
  kokoItem(
    'mahshy_mombar',
    'محشي ممبار',
    'المحاشي',
    120,
    '/assets/menus/abdo-kofta/mombar.webp',
    'ممبار بلدي محشي بالأرز والأعشاب ومحمر مقرمش.',
    { isBestSeller: true, unitLabel: 'طلب' }
  ),
  kokoItem(
    'mahshy_moshakel',
    'محشي مشكل',
    'المحاشي',
    90,
    '/assets/menus/abdo-kofta/mahashi-mix.webp',
    'تشكيلة محشي بيتي طازج (كوسة وباذنجان وفلفل) بالخلطة المصرية.',
    { unitLabel: 'طلب' }
  ),

  // ── المعجنات والأرز (11) ──
  kokoItem(
    'qasa_rice_or_pasta',
    'قصعة أرز أو مكرونة',
    'المعجنات والأرز',
    80,
    '/assets/menus/el-ahrar/rice-mixed-colors.webp',
    'قصعة بدوية كبيرة تكفي المشاركة — اختر أرز أو مكرونة حسب رغبتك.',
    {
      unitLabel: 'قصعة',
      mealSizes: [
        { label: 'قصعة أرز', extraPrice: 0 },
        { label: 'قصعة مكرونة', extraPrice: 5 },
      ],
    }
  ),
  kokoItem(
    'roz_ahmar',
    'أرز أحمر',
    'المعجنات والأرز',
    40,
    '/assets/menus/abdo-kofta/rice-red-yellow.webp',
    'أرز أحمر مطروحي مطهو بالصلصة والتوابل البدوية.'
  ),
  kokoItem(
    'roz_abyad_sharia',
    'أرز أبيض وشعرية',
    'المعجنات والأرز',
    35,
    '/assets/menus/el-ahrar/rice-vermicelli.webp',
    'طبق أرز أبيض مصري مفلفل بالشعرية المحمرة بالسمن البلدي.'
  ),
  kokoItem(
    'roz_khalta',
    'أرز خلطة',
    'المعجنات والأرز',
    60,
    '/assets/menus/abdo-kofta/rice-khalta.webp',
    'أرز بالخلطة الشرقية بالقرفة والزبيب والمكسرات المحمصة.'
  ),
  kokoItem(
    'roz_basmati_sada',
    'أرز بسمتي سادة',
    'المعجنات والأرز',
    50,
    '/assets/menus/el-ahrar/rice-basmati-plain.webp',
    'أرز بسمتي طويل الحبة مبهر بالزعفران والحبهان.'
  ),
  kokoItem(
    'roz_basmati_mokasarat',
    'أرز بسمتي مكسرات',
    'المعجنات والأرز',
    60,
    '/assets/menus/el-ahrar/rice-basmati-nuts.webp',
    'أرز بسمتي فاخر مزين باللوز والزبيب والمكسرات المحمصة.'
  ),
  kokoItem(
    'roz_or_spaghetti_mafroum',
    'أرز مفروم أو مكرونة اسباجتي مفروم',
    'المعجنات والأرز',
    75,
    '/assets/menus/el-ahrar/rice-minced-meat.webp',
    'طبق غني بالأرز أو المكرونة الاسباجتي مع اللحم المفروم المتبل.'
  ),
  kokoItem(
    'beram_roz_sada',
    'برام أرز سادة',
    'المعجنات والأرز',
    60,
    '/assets/menus/abdo-kofta/rice-beram.webp',
    'برام أرز معمر فخار بالحليب والقشطة والسمن البلدي في الفرن.',
    { unitLabel: 'برام' }
  ),
  kokoItem(
    'makarona_forn_bechamel',
    'مكرونة فرن بشاميل',
    'المعجنات والأرز',
    70,
    '/assets/menus/el-ahrar/pasta-oven.webp',
    'طاجن مكرونة بالبشاميل الكريمي واللحم المفروم محمر في الفرن.'
  ),
  kokoItem(
    'fatta_sada_salsa',
    'فتة سادة بالصلصة',
    'المعجنات والأرز',
    50,
    '/assets/menus/el-ahrar/fattah-plain-vinegar.webp',
    'فتة مصرية بالعيش المحمص والأرز وصلصة الثوم والخل.'
  ),
  kokoItem(
    'talab_pommes_frites',
    'طلب بطاطس مقلية بوم فريت',
    'المعجنات والأرز',
    45,
    '/assets/menus/el-ahrar/pommes-frites.webp',
    'بطاطس أصابع محمرة ذهبية مقرمشة تُقدم ساخنة.',
    { unitLabel: 'طلب' }
  ),

  // ── حساء كوكو (4) ──
  kokoItem(
    'soup_kaware',
    'شوربة كوارع',
    'حساء كوكو',
    120,
    '/assets/menus/el-ahrar/soup-kaware-pieces.webp',
    'شوربة كوارع بلدي دسمة بقطع الكوارع والليمون.',
    { unitLabel: 'بولة' }
  ),
  kokoItem(
    'soup_hamam',
    'شوربة حمام',
    'حساء كوكو',
    50,
    '/assets/menus/el-ahrar/soup-pigeon.webp',
    'مرقة حمام بلدي غنية متبلة بالمستكة والحبهان.',
    { unitLabel: 'بولة' }
  ),
  kokoItem(
    'soup_maghrabi',
    'شوربة مغربي',
    'حساء كوكو',
    35,
    '/assets/menus/el-ahrar/soup-maghrabi.webp',
    'شوربة مغربي بدوية أصيلة بالشعير والنعناع والتوابل المطروحية.',
    { isBestSeller: true, unitLabel: 'بولة' }
  ),
  kokoItem(
    'soup_lesan',
    'شوربة لسان عصفور',
    'حساء كوكو',
    25,
    '/assets/menus/el-ahrar/soup-orzo.webp',
    'شوربة لسان عصفور محمر في مرقة اللحم الضاني الساخنة.',
    { unitLabel: 'بولة' }
  ),

  // ── خضروات وسلطات (8) ──
  kokoItem(
    'plate_khodar_moshakel',
    'طبق خضار مشكل',
    'خضروات وسلطات',
    35,
    '/assets/menus/el-ahrar/plate-mixed-veggies.webp',
    'طبق خضار مشكل طازج مطبوخ بالصلصة.'
  ),
  kokoItem(
    'plate_besella',
    'طبق بسلة',
    'خضروات وسلطات',
    35,
    '/assets/menus/el-ahrar/plate-mixed-veggies.webp',
    'طبق بسلة بالجزر مطهوة بصلصة الطماطم الطازجة.'
  ),
  kokoItem(
    'plate_fasolia',
    'طبق فاصوليا',
    'خضروات وسلطات',
    35,
    '/assets/menus/el-ahrar/plate-beans.webp',
    'طبق فاصوليا بيضاء مطبوخة بالصلصة المتبلة.'
  ),
  kokoItem(
    'plate_molokhia',
    'طبق ملوخية',
    'خضروات وسلطات',
    35,
    '/assets/menus/el-ahrar/plate-molokhia.webp',
    'طبق ملوخية خضراء طازجة بطشة الثوم والكزبرة.'
  ),
  kokoItem(
    'tagine_besella',
    'طاجن بسلة',
    'خضروات وسلطات',
    45,
    '/assets/menus/abdo-kofta/veggies-plain.webp',
    'طاجن فخار بسلة بالجزر مخبوز في الفرن.',
    { unitLabel: 'طاجن' }
  ),
  kokoItem(
    'tagine_bamia',
    'طاجن بامية',
    'خضروات وسلطات',
    45,
    '/assets/menus/el-ahrar/plate-bamia.webp',
    'طاجن فخار بامية سادة بالتقلية والصلصة في الفرن.',
    { unitLabel: 'طاجن' }
  ),
  kokoItem(
    'tagine_molokhia',
    'طاجن ملوخية',
    'خضروات وسلطات',
    45,
    '/assets/menus/abdo-kofta/tagine-molokhia.webp',
    'طاجن ملوخية خضراء ساخنة بطشة الثوم بالسمن البلدي.',
    { unitLabel: 'طاجن' }
  ),
  kokoItem(
    'salad_plate_choice',
    'طبق سلطة (خضراء / طحينة / بابا غنوج / مخلل)',
    'خضروات وسلطات',
    10,
    '/assets/menus/el-ahrar/green-salad.webp',
    'أي طبق سلطة طازج بـ 10 جنيه — اختر النوع المفضل لديك.',
    {
      mealSizes: [
        { label: 'سلطة خضراء', extraPrice: 0 },
        { label: 'سلطة طحينة', extraPrice: 0 },
        { label: 'بابا غنوج', extraPrice: 0 },
        { label: 'مخلل مشكل', extraPrice: 0 },
      ],
    }
  ),

  // ── عصائر ومشروبات وحلو (24: 7 عصائر + 2 مشروبات + 8 ساخنة + 7 حلو) ──
  kokoItem(
    'juice_mango',
    'عصير مانجو',
    'عصائر ومشروبات وحلو',
    55,
    '/assets/menus/koko-el-araby/fresh-juices.webp',
    'عصير مانجو طبيعي فريش ومثلج.',
    { isBestSeller: true, unitLabel: 'كوب' }
  ),
  kokoItem(
    'juice_orange',
    'عصير برتقال',
    'عصائر ومشروبات وحلو',
    40,
    '/assets/menus/koko-el-araby/fresh-juices.webp',
    'عصير برتقال بلدي طازج ومعصور يومياً.',
    { unitLabel: 'كوب' }
  ),
  kokoItem(
    'juice_sunshine',
    'صن شاين',
    'عصائر ومشروبات وحلو',
    40,
    '/assets/menus/koko-el-araby/fresh-juices.webp',
    'كوكتيل صن شاين منعش ومثلج.',
    { unitLabel: 'كوب' }
  ),
  kokoItem(
    'juice_yogurt_honey',
    'زبادي بالعسل',
    'عصائر ومشروبات وحلو',
    40,
    '/assets/menus/koko-el-araby/fresh-juices.webp',
    'مشروب زبادي بلدي مثلج ومحلى بعسل النحل الطبيعي.',
    { unitLabel: 'كوب' }
  ),
  kokoItem(
    'juice_fruit_choice',
    'عصير فريش (تفاح / موز / فراولة / جوافة)',
    'عصائر ومشروبات وحلو',
    40,
    '/assets/menus/koko-el-araby/fresh-juices.webp',
    'عصير فواكه طبيعي طازج — اختر النكهة المفضلة لديك.',
    {
      unitLabel: 'كوب',
      mealSizes: [
        { label: 'تفاح', extraPrice: 0 },
        { label: 'موز', extraPrice: 0 },
        { label: 'فراولة', extraPrice: 0 },
        { label: 'جوافة', extraPrice: 0 },
      ],
    }
  ),
  kokoItem(
    'juice_lemon_mint',
    'ليمون نعناع',
    'عصائر ومشروبات وحلو',
    30,
    '/assets/menus/koko-el-araby/fresh-juices.webp',
    'عصير ليمون طازج بأوراق النعناع الفريش والثلج المجروش.',
    { unitLabel: 'كوب' }
  ),
  kokoItem(
    'juice_borio',
    'بوريو',
    'عصائر ومشروبات وحلو',
    40,
    '/assets/menus/koko-el-araby/fresh-juices.webp',
    'ميلك شيك بوريو مثلج وكريمي.',
    { unitLabel: 'كوب' }
  ),
  kokoItem(
    'drink_can_birell',
    'كانز - بيريل',
    'عصائر ومشروبات وحلو',
    25,
    '/assets/menus/koshary-el-zaeem/can-soda.webp',
    'عبوة مشروب غازي أو بيريل مثلجة.',
    { unitLabel: 'عبوة' }
  ),
  kokoItem(
    'drink_mineral_water',
    'مياه معدنية',
    'عصائر ومشروبات وحلو',
    10,
    '/assets/menus/shawarma-masri/water.webp',
    'زجاجة مياه معدنية باردة.',
    { unitLabel: 'زجاجة' }
  ),
  kokoItem(
    'hot_zarda_red',
    'براد شاي زردة (فرد) أحمر',
    'عصائر ومشروبات وحلو',
    10,
    '/assets/menus/koko-el-araby/hot-beverages.webp',
    'براد شاي زردة أحمر بدوي مطروحي على الجمر للفرد.',
    { isBestSeller: true, unitLabel: 'براد' }
  ),
  kokoItem(
    'hot_zarda_green',
    'براد شاي زردة (فرد) أخضر',
    'عصائر ومشروبات وحلو',
    10,
    '/assets/menus/koko-el-araby/hot-beverages.webp',
    'براد شاي زردة أخضر بدوي بالنعناع على الجمر للفرد.',
    { unitLabel: 'براد' }
  ),
  kokoItem(
    'hot_tea_bag',
    'شاي فتلة',
    'عصائر ومشروبات وحلو',
    20,
    '/assets/menus/koko-el-araby/hot-beverages.webp',
    'كوب شاي فتلة ساخن.',
    { unitLabel: 'كوب' }
  ),
  kokoItem(
    'hot_cappuccino',
    'كابتشينو',
    'عصائر ومشروبات وحلو',
    40,
    '/assets/menus/koko-el-araby/hot-beverages.webp',
    'كوب كابتشينو ساخن برغوة الحليب الغنية.',
    { unitLabel: 'كوب' }
  ),
  kokoItem(
    'hot_nescafe',
    'نسكافيه',
    'عصائر ومشروبات وحلو',
    40,
    '/assets/menus/koko-el-araby/hot-beverages.webp',
    'كوب نسكافيه ساخن بالحليب.',
    { unitLabel: 'كوب' }
  ),
  kokoItem(
    'hot_chocolate',
    'هوت شوكلت',
    'عصائر ومشروبات وحلو',
    40,
    '/assets/menus/koko-el-araby/hot-beverages.webp',
    'مشروب شوكولاتة ساخنة كريمي ودافئ.',
    { unitLabel: 'كوب' }
  ),
  kokoItem(
    'hot_coffee',
    'قهوة',
    'عصائر ومشروبات وحلو',
    30,
    '/assets/menus/koko-el-araby/hot-beverages.webp',
    'فنجان قهوة تركي محمصة طازجة.',
    { unitLabel: 'فنجان' }
  ),
  kokoItem(
    'hot_french_coffee',
    'قهوة فرنساوي بالحليب',
    'عصائر ومشروبات وحلو',
    45,
    '/assets/menus/koko-el-araby/hot-beverages.webp',
    'فنجان قهوة فرنساوي غنية بالحليب الساخن.',
    { unitLabel: 'فنجان' }
  ),
  kokoItem(
    'dessert_rice_pudding_plain',
    'أرز باللبن سادة',
    'عصائر ومشروبات وحلو',
    40,
    '/assets/menus/kamna/oriental-desserts.webp',
    'طبق أرز باللبن كريمي طازج بالقشطة.'
  ),
  kokoItem(
    'dessert_rice_pudding_nuts',
    'أرز باللبن والمكسرات',
    'عصائر ومشروبات وحلو',
    45,
    '/assets/menus/kamna/oriental-desserts.webp',
    'أرز باللبن كريمي مزين بالمكسرات المحمصة وجوز الهند والزبيب.'
  ),
  kokoItem(
    'dessert_om_ali',
    'أم علي',
    'عصائر ومشروبات وحلو',
    65,
    '/assets/menus/koko-el-araby/om-ali-dessert.webp',
    'طاجن أم علي ساخن بالرقاق والحليب والقشطة والمكسرات محمر في الفرن.',
    { isBestSeller: true, unitLabel: 'طاجن' }
  ),
  kokoItem(
    'dessert_couscous_nuts',
    'كسكسي مكسرات',
    'عصائر ومشروبات وحلو',
    70,
    '/assets/menus/koko-el-araby/om-ali-dessert.webp',
    'كسكسي حلو بالسمن البلدي والسكر البودرة والمكسرات والزبيب.'
  ),
  kokoItem(
    'dessert_jelly_fruits',
    'جيلي بالفواكة',
    'عصائر ومشروبات وحلو',
    35,
    '/assets/menus/koko-el-araby/om-ali-dessert.webp',
    'جيلي بارد بقطع الفواكه الطازجة — اختر الحجم المناسب.',
    {
      mealSizes: [
        { label: 'حجم عادي', extraPrice: 0 },
        { label: 'حجم كبير', extraPrice: 15 },
      ],
    }
  ),
  kokoItem(
    'dessert_creme_caramel',
    'كريم كراميل',
    'عصائر ومشروبات وحلو',
    45,
    '/assets/menus/kamna/oriental-desserts.webp',
    'كريم كراميل ناعم بصوص الكراميل الذهبي.'
  ),
  kokoItem(
    'dessert_fruit_salad',
    'فروت سلاط',
    'عصائر ومشروبات وحلو',
    50,
    '/assets/menus/koko-el-araby/om-ali-dessert.webp',
    'سلطة فواكه موسمية طازجة ومبردة بالعصير.'
  ),
];
