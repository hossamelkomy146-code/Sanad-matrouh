import { MealSizeOption } from '../../types';
import { SeedProductEntry } from '../baseSeedProducts';

const KAMNA_MERCHANT_ID = 'matrouh-rest-kamna';
const KAMNA_MERCHANT_NAME = 'قرية كمنة للمشويات';

function kamnaItem(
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
    id: `kamna_${slug}`,
    name,
    description,
    category: 'restaurants_cafes',
    menuCategory,
    merchantId: KAMNA_MERCHANT_ID,
    merchantShopName: KAMNA_MERCHANT_NAME,
    basePrice,
    costPrice: Math.round(basePrice * 0.74),
    stock: 60,
    unitLabel: options?.unitLabel ?? 'طبق',
    imageUrl,
    isBestSeller: Boolean(options?.isBestSeller),
    isOnOffer: Boolean(options?.isOnOffer),
    mealSizes: options?.mealSizes,
    active: true,
    soldCount: options?.isBestSeller ? 165 : 54,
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
  return kamnaItem(
    slug,
    name,
    'مشويات كمنه',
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
 * Complete active menu for قرية كمنة للمشويات والأكلات البدوية (تأسس عام 1929 — شارع إسكندرية، مرسى مطروح)
 * 105 verified items across 10 sections, with interactive 1/3 kilo & full kilo selection on all 13 weighted grills.
 */
export const KAMNA_MENU_PRODUCTS: SeedProductEntry[] = [
  // ── مشويات كمنه (15) ──
  kamnaItem(
    'moza_dani',
    'موزة ضاني',
    'مشويات كمنه',
    450,
    '/assets/menus/abdo-kofta/moza-lamb.webp',
    'موزة ضاني برقي طرية مطهية ومشوية بخلطة كمنة الأصيلة مع عيش وسلطات.',
    { isBestSeller: true, unitLabel: 'طبق' }
  ),
  kamnaItem(
    'tabaq_kamna',
    'طبق كمنه',
    'مشويات كمنه',
    500,
    '/assets/menus/kamna/grills-kilo.webp',
    'تشكيلة كمنة المميزة من أجود قطع المشويات البرقي المشوية على الفحم.',
    { isBestSeller: true, unitLabel: 'طبق' }
  ),
  weightedGrill(
    'kofta',
    'كفتة',
    315,
    840,
    '/assets/menus/abdo-kofta/kofta-weight.webp',
    'كفتة لحم بلدي برقي مشوية على الفحم بتتبيلة كمنة السرية',
    true
  ),
  weightedGrill(
    'sogoq_mashwy',
    'سجق مشوي',
    315,
    840,
    '/assets/menus/kamna/grills-kilo.webp',
    'سجق بلدي متبل مشوي على الفحم بنكهة التوابل الشرقية'
  ),
  weightedGrill(
    'neefa',
    'نيفا',
    345,
    940,
    '/assets/menus/abdo-kofta/neefa.webp',
    'نيفا ضاني طرية محمرة ومشوية على الطريقة الأصلية'
  ),
  weightedGrill(
    'tarb',
    'طرب',
    345,
    940,
    '/assets/menus/abdo-kofta/tarb-weight.webp',
    'طرب ضاني ملفوف بمنديل طازج ومشوي على نار الفحم الهادئة',
    true
  ),
  weightedGrill(
    'moshakel_kebab_kofta',
    'مشكل (كباب + كفتة)',
    345,
    920,
    '/assets/menus/abdo-kofta/mixed-grill-weight.webp',
    'تشكيلة فاخرة من الكباب المشوي والكفتة البلدي على الفحم',
    true
  ),
  weightedGrill(
    'kebab_shambari',
    'كباب شمبري',
    350,
    940,
    '/assets/menus/abdo-kofta/kebab-shambari.webp',
    'قطع كباب شمبري بلدي طرية متبلة ومشوية على الفحم'
  ),
  weightedGrill(
    'kebab_betello',
    'كباب بتلو',
    350,
    940,
    '/assets/menus/el-ahrar/kebab.webp',
    'كباب بتلو فاخر طري مشوي على الفحم بتتبيلة خفيفة أصيلة'
  ),
  weightedGrill(
    'kebab_dani',
    'كباب ضاني',
    375,
    1000,
    '/assets/menus/abdo-kofta/kebab-lamb.webp',
    'كباب لحم ضاني برقي أصيل مشوي على الفحم',
    true
  ),
  weightedGrill(
    'kebda_dani',
    'كبدة ضاني',
    375,
    1000,
    '/assets/menus/abdo-kofta/liver-grilled.webp',
    'شرائح كبدة ضاني طازجة مشوية على الفحم بالليمون والتوابل'
  ),
  weightedGrill(
    'kalawy_makhasi',
    'كلاوي ومخاصي',
    375,
    1000,
    '/assets/menus/abdo-kofta/kidneys-testicles.webp',
    'كلاوي ومخاصي ضاني طازجة مشوية على الفحم بتتبيلة كمنة'
  ),
  weightedGrill(
    'reyash_betello',
    'ريش بتلو',
    375,
    1000,
    '/assets/menus/el-ahrar/ribs-lamb.webp',
    'ريش بتلو طرية متبلة ومشوية بعناية على الفحم'
  ),
  weightedGrill(
    'reyash_dani',
    'ريش ضاني',
    410,
    1100,
    '/assets/menus/abdo-kofta/ribs-lamb.webp',
    'ريش ضاني برقي فاخرة مشوية على الفحم بطعم مطروح الأصيل',
    true
  ),
  weightedGrill(
    'filetto_dani',
    'فليتو ضاني',
    410,
    1100,
    '/assets/menus/kamna/grills-kilo.webp',
    'قطع فليتو ضاني صافية طرية مشوية على الفحم'
  ),

  // ── مندي وصواني كمنه (5) ──
  kamnaItem(
    'moza_mandi',
    'موزة مندي',
    'مندي وصواني كمنه',
    550,
    '/assets/menus/abdo-kofta/moza-mandi.webp',
    'موزة ضاني مندي مدخنة تُقدم مع أرز بسمتي + شوربة + خضار.',
    { isBestSeller: true, unitLabel: 'وجبة' }
  ),
  kamnaItem(
    'seneyet_el_tawfeer',
    'صينية التوفير',
    'مندي وصواني كمنه',
    850,
    '/assets/menus/kamna/mandi-feast.webp',
    '1/2 ميكس جريل + 1/2 فرخة مندي + أرز بسمتي + 1/2 محشي مشكل.',
    { isBestSeller: true, isOnOffer: true, unitLabel: 'صينية' }
  ),
  kamnaItem(
    'seneyet_el_sahab',
    'صينية الصحاب',
    'مندي وصواني كمنه',
    1700,
    '/assets/menus/abdo-kofta/offer-sahab.webp',
    'كيلو ميكس جريل + فرخة مندي + أرز بسمتي + 2 محشي مشكل.',
    { isBestSeller: true, isOnOffer: true, unitLabel: 'صينية' }
  ),
  kamnaItem(
    'seneyet_el_molouk',
    'صينية الملوك',
    'مندي وصواني كمنه',
    1800,
    '/assets/menus/kamna/mandi-feast.webp',
    'كيلو لحمة مندي + فرخة مندي + أرز بسمتي + 2 محشي مشكل.',
    { isBestSeller: true, isOnOffer: true, unitLabel: 'صينية' }
  ),
  kamnaItem(
    'waleemet_kamna',
    'وليمة كمنه',
    'مندي وصواني كمنه',
    2300,
    '/assets/menus/abdo-kofta/offer-lamma.webp',
    'كيلو ميكس جريل + فرخة شيش + 4 حمام محشي + 2 محشي مشكل + 2 شوربة + 2 خضار + أرز بسمتي.',
    { isBestSeller: true, isOnOffer: true, unitLabel: 'وليمة' }
  ),

  // ── أكلات كمنه العربية (3) ──
  kamnaItem(
    'kilo_dani_rice_or_pasta',
    'كيلو لحمة ضاني أرز أو مكرونة',
    'أكلات كمنه العربية',
    1000,
    '/assets/menus/abdo-kofta/kilo-lamb-rice.webp',
    'كيلو لحم ضاني برقي مطهي على الطريقة البدوية مع أرز أو مكرونة + 2 شوربة مغربي + 2 خضار.',
    { isBestSeller: true, unitLabel: 'كيلو' }
  ),
  kamnaItem(
    'kilo_dani_couscous',
    'كيلو لحمة ضاني بالكسكسي',
    'أكلات كمنه العربية',
    1000,
    '/assets/menus/el-ahrar/couscous-veggies.webp',
    'كيلو لحم ضاني برقي أصيل مع كسكسي بدوي فاخر + 2 شوربة مغربي + 2 خضار.',
    { isBestSeller: true, unitLabel: 'كيلو' }
  ),
  kamnaItem(
    'kilo_dani_basmati',
    'كيلو لحمة ضاني أرز بسمتي',
    'أكلات كمنه العربية',
    1100,
    '/assets/menus/abdo-kofta/kilo-lamb-special.webp',
    'كيلو لحم ضاني برقي فاخر على أرز بسمتي مبهر + 2 شوربة مغربي + 2 خضار.',
    { isBestSeller: true, unitLabel: 'كيلو' }
  ),

  // ── طيور كمنه (6) ──
  kamnaItem(
    'goz_hamam_mashwy',
    'جوز حمام مشوي',
    'طيور كمنه',
    280,
    '/assets/menus/abdo-kofta/pair-pigeon-grilled.webp',
    'جوز حمام بلدي طازج متبل ومشوي على الفحم بخلطة كمنة.',
    { unitLabel: 'جوز' }
  ),
  kamnaItem(
    'goz_hamam_mahshy',
    'جوز حمام محشي أرز',
    'طيور كمنه',
    340,
    '/assets/menus/abdo-kofta/pair-pigeon-stuffed.webp',
    'جوز حمام بلدي محشي أرز بالكبد والقوانص ومحمر بالسمن البلدي.',
    { isBestSeller: true, unitLabel: 'جوز' }
  ),
  kamnaItem(
    'farkha_mashwya_makhleya',
    'فرخة مشوية مخلية',
    'طيور كمنه',
    280,
    '/assets/menus/el-ahrar/boneless-grilled-chicken.webp',
    'فرخة كاملة مخلية من العظم متبلة ومشوية على الفحم.',
    { unitLabel: 'فرخة' }
  ),
  kamnaItem(
    'farkha_shish',
    'فرخة شيش',
    'طيور كمنه',
    280,
    '/assets/menus/abdo-kofta/shish-whole-chicken.webp',
    'فرخة شيش مقطعة ومتبلة بالبهارات الشرقية ومشوية على الفحم.',
    { unitLabel: 'فرخة' }
  ),
  kamnaItem(
    'kilo_shish_tawook',
    'كيلو شيش طاووق',
    'طيور كمنه',
    400,
    '/assets/menus/el-ahrar/shish-chicken.webp',
    'كيلو مكعبات شيش طاووق دجاج طرية مشوية على الفحم مع الفلفل والبصل.',
    { unitLabel: 'كيلو' }
  ),
  kamnaItem(
    'farkha_mandi',
    'فرخة مندي',
    'طيور كمنه',
    400,
    '/assets/menus/el-ahrar/quarter-chicken-mandi.webp',
    'فرخة كاملة مطهية على طريقة المندي المدخن بتوابل كمنة العربية.',
    { isBestSeller: true, unitLabel: 'فرخة' }
  ),

  // ── طلبات كمنه (12) ──
  kamnaItem(
    'talab_mahshy_moshakel',
    'طلب محشي مشكل',
    'طلبات كمنه',
    180,
    '/assets/menus/abdo-kofta/mahashi-mix.webp',
    'تشكيلة محشي بيتي طازج (كوسة وباذنجان وفلفل وورق عنب) بخلطة الأرز والأعشاب.',
    { unitLabel: 'طلب' }
  ),
  kamnaItem(
    'talab_waraq_enab',
    'طلب ورق عنب',
    'طلبات كمنه',
    180,
    '/assets/menus/el-ahrar/vine-leaves-mombar.webp',
    'طلب محشي ورق عنب طري بالليمون ودبس الرمان.',
    { unitLabel: 'طلب' }
  ),
  kamnaItem(
    'talab_mombar',
    'طلب ممبار',
    'طلبات كمنه',
    200,
    '/assets/menus/abdo-kofta/mombar.webp',
    'ممبار بلدي محشي بالأرز والخلطة المصرية ومحمر مقرمش.',
    { isBestSeller: true, unitLabel: 'طلب' }
  ),
  kamnaItem(
    'talab_ferakh_pane',
    'طلب فراخ بانيه',
    'طلبات كمنه',
    200,
    '/assets/menus/abdo-kofta/chicken-pane-order.webp',
    'شرائح صدور دجاج بانيه مقرمشة ذهبية تُقدم ساخنة.',
    { unitLabel: 'طلب' }
  ),
  kamnaItem(
    'talab_fattet_kaware',
    'طلب فتة كوارع',
    'طلبات كمنه',
    250,
    '/assets/menus/abdo-kofta/kaware-fattah.webp',
    'فتة مصرية أصيلة بالعيش المحمص والأرز وصلصة الثوم والخل مع قطع كوارع طرية.',
    { unitLabel: 'طلب' }
  ),
  kamnaItem(
    'talab_roba_sogoq_mohammar',
    'طلب ربع سجق محمر',
    'طلبات كمنه',
    210,
    '/assets/menus/abdo-kofta/fried-meat-order.webp',
    'ربع كيلو سجق بلدي محمر مع الفلفل والتوابل الشرقية.',
    { unitLabel: 'طلب' }
  ),
  kamnaItem(
    'talab_roba_kebda_mohammara',
    'طلب ربع كبدة محمرة',
    'طلبات كمنه',
    250,
    '/assets/menus/abdo-kofta/lamb-alex-liver-order.webp',
    'ربع كيلو كبدة بلدي محمرة بالسمن البلدي والفلفل والليمون.',
    { unitLabel: 'طلب' }
  ),
  kamnaItem(
    'talab_roba_lahma_rice',
    'طلب ربع لحمة محمرة بالأرز',
    'طلبات كمنه',
    250,
    '/assets/menus/abdo-kofta/fried-meat-order.webp',
    'ربع كيلو قطع لحم بلدي محمرة بالسمن البلدي تُقدم مع طبق أرز.',
    { unitLabel: 'طلب' }
  ),
  kamnaItem(
    'talab_waraq_enab_kaware',
    'طلب ورق عنب بالكوارع',
    'طلبات كمنه',
    300,
    '/assets/menus/el-ahrar/tagine-vine-kaware.webp',
    'طاجن ورق عنب فاخر مطهو مع قطع الكوارع المخلية في الفرن.',
    { isBestSeller: true, unitLabel: 'طلب' }
  ),
  kamnaItem(
    'talab_waraq_enab_reyash',
    'طلب ورق عنب بالريش',
    'طلبات كمنه',
    350,
    '/assets/menus/abdo-kofta/tagine-kaware-vine.webp',
    'ورق عنب مطهو على نار هادئة مع ريش ضاني برقي طرية.',
    { isBestSeller: true, unitLabel: 'طلب' }
  ),
  kamnaItem(
    'talab_sambousek',
    'طلب سمبوسك',
    'طلبات كمنه',
    180,
    '/assets/menus/el-ahrar/sambousek.webp',
    'رقائق سمبوسك ذهبية مقرمشة محشوة باللحم المفروم المتبل.',
    { unitLabel: 'طلب' }
  ),
  kamnaItem(
    'talab_gollash_lahma',
    'طلب جلاش باللحمة المفرومة',
    'طلبات كمنه',
    200,
    '/assets/menus/abdo-kofta/gollash-order.webp',
    'صينية جلاش مورق بالسمن البلدي ومحشو باللحمة المفرومة المتبلة.',
    { unitLabel: 'طلب' }
  ),

  // ── طواجن كمنه (5) ──
  kamnaItem(
    'tagine_roz_moammar',
    'طاجن أرز معمر',
    'طواجن كمنه',
    60,
    '/assets/menus/el-ahrar/rice-moammar-ghee.webp',
    'طاجن فخار أرز معمر بالحليب والقشطة والسمن البلدي محمر في الفرن.',
    { unitLabel: 'طاجن' }
  ),
  kamnaItem(
    'tagine_khodar_lahma',
    'طاجن خضار باللحمة',
    'طواجن كمنه',
    200,
    '/assets/menus/el-ahrar/tagine-veggies-meat.webp',
    'طاجن خضار مشكل بالصلصة الطازجة وقطع اللحم البلدي في الفخار.',
    { unitLabel: 'طاجن' }
  ),
  kamnaItem(
    'tagine_kaware',
    'طاجن كوارع',
    'طواجن كمنه',
    300,
    '/assets/menus/el-ahrar/tagine-kaware.webp',
    'طاجن كوارع مخلية بالصلصة المتبلة والثوم مخبوز في الفرن.',
    { unitLabel: 'طاجن' }
  ),
  kamnaItem(
    'tagine_akkawi',
    'طاجن عكاوي',
    'طواجن كمنه',
    300,
    '/assets/menus/el-ahrar/tagine-akkawi.webp',
    'طاجن عكاوي بالبصل المكرمل والبهارات الشرقية في الفخار.',
    { isBestSeller: true, unitLabel: 'طاجن' }
  ),
  kamnaItem(
    'tagine_lesan_asfour_lahma',
    'طاجن لسان عصفور باللحمة',
    'طواجن كمنه',
    200,
    '/assets/menus/el-ahrar/tagine-orzo-meat.webp',
    'طاجن لسان عصفور بالصلصة وقطع اللحم البلدي في الفرن.',
    { unitLabel: 'طاجن' }
  ),

  // ── مطبخ كمنه (17) ──
  kamnaItem(
    'pommes_frites',
    'طبق بوم فريت',
    'مطبخ كمنه',
    40,
    '/assets/menus/el-ahrar/pommes-frites.webp',
    'بطاطس أصابع محمرة ذهبية مقرمشة تُقدم ساخنة.'
  ),
  kamnaItem(
    'roz_sada',
    'أرز سادة',
    'مطبخ كمنه',
    30,
    '/assets/menus/abdo-kofta/rice-plain.webp',
    'طبق أرز أبيض مصري مفلفل بالسمن البلدي.'
  ),
  kamnaItem(
    'roz_ahmar',
    'أرز أحمر',
    'مطبخ كمنه',
    40,
    '/assets/menus/abdo-kofta/rice-red-yellow.webp',
    'أرز مطبوخ بالصلصة والتوابل البدوية المطروحية.'
  ),
  kamnaItem(
    'roz_basmati',
    'أرز بسمتي',
    'مطبخ كمنه',
    50,
    '/assets/menus/el-ahrar/rice-basmati-plain.webp',
    'أرز بسمتي طويل الحبة مبهر بالزعفران والحبهان.'
  ),
  kamnaItem(
    'roz_mokasarat',
    'أرز بالمكسرات',
    'مطبخ كمنه',
    60,
    '/assets/menus/el-ahrar/rice-basmati-nuts.webp',
    'أرز بالخلطة الفاخرة مزين بالمكسرات المحمصة والزبيب.'
  ),
  kamnaItem(
    'roz_mafroum',
    'أرز بالمفروم',
    'مطبخ كمنه',
    70,
    '/assets/menus/el-ahrar/rice-minced-meat.webp',
    'أرز بالخلطة الغنية باللحم المفروم المتبل والتوابل.'
  ),
  kamnaItem(
    'fatta_sada',
    'فتة سادة',
    'مطبخ كمنه',
    60,
    '/assets/menus/el-ahrar/fattah-plain-vinegar.webp',
    'فتة مصرية بالعيش المحمص والأرز وصلصة الثوم والخل.'
  ),
  kamnaItem(
    'couscous_khodar',
    'كسكسي بالخضار',
    'مطبخ كمنه',
    70,
    '/assets/menus/el-ahrar/couscous-veggies.webp',
    'كسكسي مطروحي أصيل مطهو على البخار مع الخضار والمرق.'
  ),
  kamnaItem(
    'khodar_sada',
    'خضار سادة',
    'مطبخ كمنه',
    50,
    '/assets/menus/el-ahrar/plate-mixed-veggies.webp',
    'طبق خضار سوتيه ومطبوخ بالصلصة الطازجة.'
  ),
  kamnaItem(
    'bamia',
    'بامية',
    'مطبخ كمنه',
    50,
    '/assets/menus/el-ahrar/plate-bamia.webp',
    'طبق بامية بلدي مطهية بالطماطم والتقلية.'
  ),
  kamnaItem(
    'makarona_garia',
    'مكرونة جارية',
    'مطبخ كمنه',
    40,
    '/assets/menus/el-ahrar/pasta-garia.webp',
    'مكرونة مبكبكة بدوية بالصلصة الساخنة والتوابل المطروحية.'
  ),
  kamnaItem(
    'makarona_forn',
    'مكرونة فرن',
    'مطبخ كمنه',
    75,
    '/assets/menus/el-ahrar/pasta-oven.webp',
    'مكرونة بشاميل باللحمة المفرومة محمرة في الفرن.'
  ),
  kamnaItem(
    'makarona_spaghetti',
    'مكرونة اسباجتي',
    'مطبخ كمنه',
    75,
    '/assets/menus/abdo-kofta/pasta-spaghetti.webp',
    'مكرونة اسباجتي بالصلصة الحمراء الغنية.'
  ),
  kamnaItem(
    'makarona_penne_arrabbiata',
    'مكرونة بنا أربياتا',
    'مطبخ كمنه',
    150,
    '/assets/menus/el-ahrar/pasta-bolognese.webp',
    'مكرونة بيني بصوص الأربياتا الإيطالي المتبل بالطماطم والثوم والفلفل.'
  ),
  kamnaItem(
    'tangaret_lahma',
    'طنجرة لحمة (ورقة لحمة)',
    'مطبخ كمنه',
    300,
    '/assets/menus/el-ahrar/waraet-lahma.webp',
    'قطع لحم بلدي مطهية ببطء مع الخضار والبطاطس والبصل المتبل في ورق الفويل.',
    { isBestSeller: true }
  ),
  kamnaItem(
    'moza_dani_fatta',
    'موزة ضاني بالفتة',
    'مطبخ كمنه',
    550,
    '/assets/menus/el-ahrar/fattah-moza-lamb.webp',
    'موزة ضاني برقي طرية تُقدم فوق فتة مصرية بالخل والثوم والسمن البلدي.',
    { isBestSeller: true }
  ),
  kamnaItem(
    'moza_betello_basmati',
    'موزة بتلو على أرز بسمتي',
    'مطبخ كمنه',
    500,
    '/assets/menus/abdo-kofta/moza-lamb.webp',
    'موزة بتلو فاخرة مطهية بعناية تُقدم على أرز بسمتي مبهر بالمكسرات.'
  ),

  // ── سندوتشات كمنه (10) ──
  kamnaItem(
    'sand_hawawshi',
    'حواوشي',
    'سندوتشات كمنه',
    90,
    '/assets/menus/el-ahrar/hawawshi-ahrar.webp',
    'رغيف حواوشي بلدي محشو لحم مفروم متبل ومخبوز مقرمش على الفحم.',
    { isBestSeller: true, unitLabel: 'سندوتش' }
  ),
  kamnaItem(
    'sand_shish_tawook',
    'شيش طاووق',
    'سندوتشات كمنه',
    100,
    '/assets/menus/el-ahrar/shish-chicken.webp',
    'سندوتش شيش طاووق دجاج مشوي على الفحم مع خضار وصوص طحينة.',
    { unitLabel: 'سندوتش' }
  ),
  kamnaItem(
    'sand_kofta',
    'كفتة',
    'سندوتشات كمنه',
    105,
    '/assets/menus/el-ahrar/sandwich-kofta.webp',
    'سندوتش كفتة مشوية على الفحم بالطحينة والبقدونس.',
    { isBestSeller: true, unitLabel: 'سندوتش' }
  ),
  kamnaItem(
    'sand_tarb',
    'طرب',
    'سندوتشات كمنه',
    115,
    '/assets/menus/el-ahrar/sandwich-tarb.webp',
    'سندوتش طرب ضاني مشوي ساخن مع طحينة ومخلل.',
    { unitLabel: 'سندوتش' }
  ),
  kamnaItem(
    'sand_sogoq',
    'سجق',
    'سندوتشات كمنه',
    105,
    '/assets/menus/el-ahrar/sandwich-sausage.webp',
    'سندوتش سجق بلدي مشوي متبل بالطحينة والسلطة.',
    { unitLabel: 'سندوتش' }
  ),
  kamnaItem(
    'sand_kebda',
    'كبدة',
    'سندوتشات كمنه',
    125,
    '/assets/menus/el-ahrar/sandwich-liver.webp',
    'سندوتش كبدة ضاني مشوية على الفحم بالليمون والطحينة.',
    { unitLabel: 'سندوتش' }
  ),
  kamnaItem(
    'sand_kalawy',
    'كلاوي',
    'سندوتشات كمنه',
    125,
    '/assets/menus/el-ahrar/sandwich-makhasi.webp',
    'سندوتش كلاوي ضاني مشوية طازجة بتتبيلة كمنة.',
    { unitLabel: 'سندوتش' }
  ),
  kamnaItem(
    'sand_makhasi',
    'مخاصي',
    'سندوتشات كمنه',
    125,
    '/assets/menus/el-ahrar/sandwich-makhasi.webp',
    'سندوتش مخاصي ضاني مشوية على الفحم مع سلطة وطحينة.',
    { unitLabel: 'سندوتش' }
  ),
  kamnaItem(
    'sand_shambari',
    'شمبري',
    'سندوتشات كمنه',
    120,
    '/assets/menus/el-ahrar/sandwich-kebab.webp',
    'سندوتش كباب شمبري مشوي على الفحم مع طحينة وخضار.',
    { unitLabel: 'سندوتش' }
  ),
  kamnaItem(
    'sand_kebab',
    'كباب',
    'سندوتشات كمنه',
    125,
    '/assets/menus/abdo-kofta/sandwich-kebab.webp',
    'سندوتش كباب ضاني مشوي على الفحم بالبقدونس والطحينة.',
    { isBestSeller: true, unitLabel: 'سندوتش' }
  ),

  // ── حساء كمنه (6) ──
  kamnaItem(
    'soup_dani_sada',
    'شوربة ضاني سادة',
    'حساء كمنه',
    20,
    '/assets/menus/el-ahrar/soup-kaware-plain.webp',
    'مرقة لحم ضاني برقي ساخنة صافية بالبهارات العربية.',
    { unitLabel: 'بولة' }
  ),
  kamnaItem(
    'soup_lesan_asfour',
    'شوربة لسان عصفور',
    'حساء كمنه',
    25,
    '/assets/menus/el-ahrar/soup-orzo.webp',
    'شوربة لسان عصفور محمر في مرقة اللحم الضاني الساخنة.',
    { unitLabel: 'بولة' }
  ),
  kamnaItem(
    'soup_maghrabi',
    'شوربة مغربي',
    'حساء كمنه',
    35,
    '/assets/menus/el-ahrar/soup-maghrabi.webp',
    'شوربة مغربي بدوية أصيلة بالشعير والنعناع والتوابل المطروحية.',
    { isBestSeller: true, unitLabel: 'بولة' }
  ),
  kamnaItem(
    'soup_cream',
    'شوربة كريمة',
    'حساء كمنه',
    50,
    '/assets/menus/abdo-kofta/soup-cream.webp',
    'شوربة كريمة دجاج غنية دافئة.',
    { unitLabel: 'بولة' }
  ),
  kamnaItem(
    'soup_hamam',
    'شوربة حمام',
    'حساء كمنه',
    60,
    '/assets/menus/el-ahrar/soup-pigeon.webp',
    'مرقة حمام بلدي غنية متبلة بالمستكة والحبهان.',
    { unitLabel: 'بولة' }
  ),
  kamnaItem(
    'soup_kaware',
    'شوربة كوارع',
    'حساء كمنه',
    110,
    '/assets/menus/el-ahrar/soup-kaware-pieces.webp',
    'شوربة كوارع بلدي دسمة بقطع الكوارع والليمون.',
    { unitLabel: 'بولة' }
  ),

  // ── سلطات ومشروبات وحلو (26: 14 سلطة + 8 مشروبات + 4 حلو) ──
  kamnaItem(
    'salad_green',
    'سلطة خضراء',
    'سلطات ومشروبات وحلو',
    10,
    '/assets/menus/el-ahrar/green-salad.webp',
    'سلطة بلدي طازجة من الطماطم والخيار والخس والبقدونس والليمون.'
  ),
  kamnaItem(
    'salad_tahini',
    'طحينة',
    'سلطات ومشروبات وحلو',
    10,
    '/assets/menus/el-ahrar/tahini.webp',
    'سلطة طحينة سمسم بلدي بالكمون والليمون وزيت الزيتون.'
  ),
  kamnaItem(
    'salad_baba_ghanoush',
    'بابا غنوج',
    'سلطات ومشروبات وحلو',
    10,
    '/assets/menus/el-ahrar/baba-ghanoush.webp',
    'باذنجان مشوي مهروس مع الطحينة والثوم والليمون.'
  ),
  kamnaItem(
    'salad_yogurt',
    'سلطة زبادي',
    'سلطات ومشروبات وحلو',
    10,
    '/assets/menus/el-ahrar/toumeya.webp',
    'زبادي طازج مع الخيار المبشور والنعناع.'
  ),
  kamnaItem(
    'salad_mayo',
    'مايونيز',
    'سلطات ومشروبات وحلو',
    10,
    '/assets/menus/shawarma-masri/toumeya.webp',
    'طبق صوص مايونيز كريمي جانبي.'
  ),
  kamnaItem(
    'salad_toumeya',
    'تومية',
    'سلطات ومشروبات وحلو',
    10,
    '/assets/menus/el-ahrar/toumeya.webp',
    'تومية كريمي غنية تُقدم مع المشويات.'
  ),
  kamnaItem(
    'salad_gebna_adima',
    'جبنة قديمة',
    'سلطات ومشروبات وحلو',
    10,
    '/assets/menus/el-ahrar/tahini.webp',
    'جبنة قديمة بلدي بالطماطم والطحينة وزيت الذرة.'
  ),
  kamnaItem(
    'salad_moussaka',
    'مسقعة',
    'سلطات ومشروبات وحلو',
    10,
    '/assets/menus/el-ahrar/plate-mixed-veggies.webp',
    'مسقعة باذنجان بالصلصة المتبلة والفلفل.'
  ),
  kamnaItem(
    'salad_mashed_potato',
    'بطاطس مهروسة',
    'سلطات ومشروبات وحلو',
    10,
    '/assets/menus/el-ahrar/baba-ghanoush.webp',
    'بطاطس مهروسة بالكمون والثوم والزيت.'
  ),
  kamnaItem(
    'salad_beetroot',
    'بنجر',
    'سلطات ومشروبات وحلو',
    10,
    '/assets/menus/el-ahrar/beetroot-salad.webp',
    'سلطة بنجر طازج متبلة بالخل والليمون والبقدونس.'
  ),
  kamnaItem(
    'salad_cucumber_pickles',
    'مخلل خيار',
    'سلطات ومشروبات وحلو',
    10,
    '/assets/menus/shawarma-masri/cucumber-pickles.webp',
    'مخلل خيار بلدي مقرمش.'
  ),
  kamnaItem(
    'salad_spiced_tomato',
    'طماطم متبلة',
    'سلطات ومشروبات وحلو',
    10,
    '/assets/menus/el-ahrar/green-salad.webp',
    'شرائح طماطم طازجة بالدقة والثوم والكمون والخل.'
  ),
  kamnaItem(
    'salad_coleslaw',
    'كلوسلو',
    'سلطات ومشروبات وحلو',
    10,
    '/assets/menus/el-ahrar/green-salad.webp',
    'سلطة كول سلو كرنب وجزر بصوص المايونيز.'
  ),
  kamnaItem(
    'salad_eggplant',
    'باذنجان',
    'سلطات ومشروبات وحلو',
    10,
    '/assets/menus/el-ahrar/pickles.webp',
    'باذنجان مخلل بالدقة الحارة والثوم والليمون.'
  ),
  kamnaItem(
    'drink_water',
    'مياه معدنية',
    'سلطات ومشروبات وحلو',
    10,
    '/assets/menus/shawarma-masri/water.webp',
    'زجاجة مياه معدنية باردة.',
    { unitLabel: 'زجاجة' }
  ),
  kamnaItem(
    'drink_zarda_tea',
    'شاي زردة للفرد',
    'سلطات ومشروبات وحلو',
    10,
    '/assets/menus/kamna/zarda-drinks.webp',
    'شاي زردة بدوي مطروحي أصيل محضر على الجمر.',
    { isBestSeller: true, unitLabel: 'كوب' }
  ),
  kamnaItem(
    'drink_lipton_tea',
    'شاي ليبتون',
    'سلطات ومشروبات وحلو',
    20,
    '/assets/menus/kamna/zarda-drinks.webp',
    'كوب شاي ليبتون ساخن مع النعناع الطازج حسب الرغبة.',
    { unitLabel: 'كوب' }
  ),
  kamnaItem(
    'drink_can_pepsi_seven',
    'كانز (بيبسي - سفن)',
    'سلطات ومشروبات وحلو',
    25,
    '/assets/menus/koshary-el-zaeem/can-soda.webp',
    'عبوة مشروب غازي مثلجة (بيبسي أو سفن أب).',
    { unitLabel: 'عبوة' }
  ),
  kamnaItem(
    'drink_can_fayrouz_birell',
    'كانز (فيروز - بريل)',
    'سلطات ومشروبات وحلو',
    30,
    '/assets/menus/koshary-el-zaeem/can-soda.webp',
    'عبوة مشروب شعير مثلجة (فيروز أو بريل).',
    { unitLabel: 'عبوة' }
  ),
  kamnaItem(
    'drink_coffee',
    'قهوة',
    'سلطات ومشروبات وحلو',
    40,
    '/assets/menus/kamna/zarda-drinks.webp',
    'فنجان قهوة تركي مظبوطة محمصة طازجة.',
    { unitLabel: 'فنجان' }
  ),
  kamnaItem(
    'drink_fresh_juice',
    'عصير فريش',
    'سلطات ومشروبات وحلو',
    50,
    '/assets/menus/kamna/zarda-drinks.webp',
    'كوب عصير فواكه طبيعي طازج ومثلج.',
    { unitLabel: 'كوب' }
  ),
  kamnaItem(
    'drink_mango_strawberry',
    'مانجو - فراولة',
    'سلطات ومشروبات وحلو',
    70,
    '/assets/menus/kamna/zarda-drinks.webp',
    'عصير مانجو أو فراولة فريش طبيعي 100% مثلج.',
    { unitLabel: 'كوب' }
  ),
  kamnaItem(
    'dessert_rice_pudding',
    'أرز باللبن',
    'سلطات ومشروبات وحلو',
    40,
    '/assets/menus/kamna/oriental-desserts.webp',
    'طاجن أرز باللبن كريمي بالقشطة والقرفة والمكسرات.',
    { unitLabel: 'طبق' }
  ),
  kamnaItem(
    'dessert_mahalabia',
    'مهلبية',
    'سلطات ومشروبات وحلو',
    40,
    '/assets/menus/kamna/oriental-desserts.webp',
    'مهلبية كريمية باردة بالفستق وجوز الهند.',
    { unitLabel: 'طبق' }
  ),
  kamnaItem(
    'dessert_creme_caramel',
    'كريم كراميل',
    'سلطات ومشروبات وحلو',
    40,
    '/assets/menus/kamna/oriental-desserts.webp',
    'كريم كراميل ناعم بصوص الكراميل الذهبي.',
    { unitLabel: 'طبق' }
  ),
  kamnaItem(
    'dessert_seasonal_fruit_platter',
    'طبق فاكهة الموسم',
    'سلطات ومشروبات وحلو',
    200,
    '/assets/menus/kamna/oriental-desserts.webp',
    'تشكيلة غنية من فواكه الموسم الطازجة المقطعة والمبردة.',
    { unitLabel: 'طبق' }
  ),
];
