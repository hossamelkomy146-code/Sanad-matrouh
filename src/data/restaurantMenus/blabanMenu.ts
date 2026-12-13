import { SeedProductEntry } from '../baseSeedProducts';

const BLABAN_MERCHANT_ID = 'matrouh-halawany-blaban';
const BLABAN_MERCHANT_NAME = 'بـ لبن';

const IMG = (file: string) => `/assets/halawany/blaban/${file}.webp`;

function blabanItem(
  slug: string,
  name: string,
  menuCategory: string,
  menuPrice: number,
  imageFile: string,
  description: string,
  options?: {
    isBestSeller?: boolean;
    unitLabel?: string;
  }
): SeedProductEntry {
  const basePrice = Math.round(menuPrice * 1.1);
  return {
    id: `blaban_${slug}`,
    name,
    description,
    category: 'oriental_sweets',
    menuCategory,
    merchantId: BLABAN_MERCHANT_ID,
    merchantShopName: BLABAN_MERCHANT_NAME,
    basePrice,
    costPrice: menuPrice,
    stock: 90,
    unitLabel: options?.unitLabel ?? 'قطعة',
    imageUrl: IMG(imageFile),
    isBestSeller: Boolean(options?.isBestSeller),
    isOnOffer: false,
    active: true,
    soldCount: options?.isBestSeller ? 185 : 64,
  };
}

/**
 * Complete menu for بـ لبن (B.Laban)
 * 79 items across 6 sections.
 */
export const BLABAN_MENU_PRODUCTS: SeedProductEntry[] = [
  // ── 1. المتقشططة (أم علي وأرز بلبن) (12) ──
  blabanItem(
    'metqashtata_omali_lux_s',
    'المتقشططة أم علي لوكس صغير',
    'المتقشططة',
    120,
    'metqashtata',
    'طاجن المتقشططة أم علي بالسمن البلدي والقشطة الطازجة والمكسرات — حجم لوكس صغير.',
    { isBestSeller: true, unitLabel: 'طاجن' }
  ),
  blabanItem(
    'metqashtata_omali_lux_l',
    'المتقشططة أم علي لوكس كبير',
    'المتقشططة',
    155,
    'metqashtata',
    'طاجن المتقشططة أم علي بالسمن البلدي والقشطة الطازجة والمكسرات — حجم لوكس كبير.',
    { isBestSeller: true, unitLabel: 'طاجن' }
  ),
  blabanItem(
    'metqashtata_omali_super_s',
    'المتقشططة أم علي سوبر لوكس صغير',
    'المتقشططة',
    135,
    'metqashtata',
    'طاجن المتقشططة أم علي سوبر لوكس غني بالقشطة والفستق والمكسرات — حجم صغير.',
    { unitLabel: 'طاجن' }
  ),
  blabanItem(
    'metqashtata_omali_super_l',
    'المتقشططة أم علي سوبر لوكس كبير',
    'المتقشططة',
    170,
    'metqashtata',
    'طاجن المتقشططة أم علي سوبر لوكس غني بالقشطة والفستق والمكسرات — حجم كبير.',
    { unitLabel: 'طاجن' }
  ),
  blabanItem(
    'metqashtata_omali_supersuper_s',
    'المتقشططة أم علي سوبر سوبر لوكس صغير',
    'المتقشططة',
    145,
    'metqashtata',
    'طاجن المتقشططة أم علي سوبر سوبر لوكس بالقشطة المضاعفة والمكسرات الفاخرة — حجم صغير.',
    { unitLabel: 'طاجن' }
  ),
  blabanItem(
    'metqashtata_omali_supersuper_l',
    'المتقشططة أم علي سوبر سوبر لوكس كبير',
    'المتقشططة',
    180,
    'metqashtata',
    'طاجن المتقشططة أم علي سوبر سوبر لوكس بالقشطة المضاعفة والمكسرات الفاخرة — حجم كبير.',
    { isBestSeller: true, unitLabel: 'طاجن' }
  ),
  blabanItem(
    'metqashtata_roz_lux_s',
    'المتقشططة أرز بلبن لوكس صغير',
    'المتقشططة',
    100,
    'metqashtata',
    'طاجن المتقشططة أرز بلبن كريمي بالقشطة والمكسرات — حجم لوكس صغير.',
    { unitLabel: 'طاجن' }
  ),
  blabanItem(
    'metqashtata_roz_lux_l',
    'المتقشططة أرز بلبن لوكس كبير',
    'المتقشططة',
    145,
    'metqashtata',
    'طاجن المتقشططة أرز بلبن كريمي بالقشطة والمكسرات — حجم لوكس كبير.',
    { unitLabel: 'طاجن' }
  ),
  blabanItem(
    'metqashtata_roz_super_s',
    'المتقشططة أرز بلبن سوبر لوكس صغير',
    'المتقشططة',
    120,
    'metqashtata',
    'طاجن المتقشططة أرز بلبن سوبر لوكس بالقشطة الغنية والمكسرات — حجم صغير.',
    { unitLabel: 'طاجن' }
  ),
  blabanItem(
    'metqashtata_roz_super_l',
    'المتقشططة أرز بلبن سوبر لوكس كبير',
    'المتقشططة',
    160,
    'metqashtata',
    'طاجن المتقشططة أرز بلبن سوبر لوكس بالقشطة الغنية والمكسرات — حجم كبير.',
    { unitLabel: 'طاجن' }
  ),
  blabanItem(
    'metqashtata_roz_supersuper_s',
    'المتقشططة أرز بلبن سوبر سوبر لوكس صغير',
    'المتقشططة',
    130,
    'metqashtata',
    'طاجن المتقشططة أرز بلبن سوبر سوبر لوكس بالقشطة المضاعفة والفستق — حجم صغير.',
    { unitLabel: 'طاجن' }
  ),
  blabanItem(
    'metqashtata_roz_supersuper_l',
    'المتقشططة أرز بلبن سوبر سوبر لوكس كبير',
    'المتقشططة',
    170,
    'metqashtata',
    'طاجن المتقشططة أرز بلبن سوبر سوبر لوكس بالقشطة المضاعفة والفستق — حجم كبير.',
    { unitLabel: 'طاجن' }
  ),

  // ── 2. تريندات وإبداعات بـ لبن (25) ──
  blabanItem(
    'lokaco_torta',
    'لوكا كو تورتة (Lokaco Torta)',
    'تريندات بـ لبن',
    110,
    'lokaco',
    'تورتة لوكا كو الغنية بطبقات الشوكولاتة والكنافة المقرمشة والفستق من بـ لبن.',
    { isBestSeller: true, unitLabel: 'تورتة' }
  ),
  blabanItem(
    'bazabeezo_mango_m',
    'بظابيظو مانجو وسط',
    'تريندات بـ لبن',
    125,
    'bazabeezo',
    'بظابيظو بقطع المانجو الطازجة والكريمة الغنية والكيك الإسفنجي — حجم وسط.',
    { isBestSeller: true, unitLabel: 'علبة' }
  ),
  blabanItem(
    'bazabeezo_mango_l',
    'بظابيظو مانجو كبير',
    'تريندات بـ لبن',
    250,
    'bazabeezo',
    'بظابيظو بقطع المانجو الطازجة والكريمة الغنية والكيك الإسفنجي — حجم كبير عائلي.',
    { unitLabel: 'علبة' }
  ),
  blabanItem(
    'gorilla',
    'غوريلا (Gorilla)',
    'تريندات بـ لبن',
    150,
    'gorilla',
    'تحلية غوريلا الفاخرة بالشوكولاتة الغنية وصوص الكراميل المملح.',
    { isBestSeller: true, unitLabel: 'علبة' }
  ),
  blabanItem(
    'gorilla_sauce_jar',
    'برطمان صوص غوريلا',
    'تريندات بـ لبن',
    50,
    'gorilla',
    'برطمان صوص كينج كونج كراميل الغني لإضافة نكهة مضاعفة على الحلويات.',
    { unitLabel: 'برطمان' }
  ),
  blabanItem(
    'moadaba_nafar',
    'المؤدبة - نفر حلو',
    'تريندات بـ لبن',
    100,
    'moadaba',
    'المؤدبة بقطع المانجو الطازجة والكريمة والبسكويت المقرمش — نفر حلو.',
    { unitLabel: 'طبق' }
  ),
  blabanItem(
    'moadaba_special',
    'المؤدبة - سبيشيال',
    'تريندات بـ لبن',
    115,
    'moadaba',
    'المؤدبة سبيشيال بالمانجو الطازج والمكسرات والكريمة الغنية.',
    { unitLabel: 'طبق' }
  ),
  blabanItem(
    'moadaba_super_special',
    'المؤدبة - سوبر سبيشيال',
    'تريندات بـ لبن',
    130,
    'moadaba',
    'المؤدبة سوبر سبيشيال بأغنى إضافات المانجو والمكسرات والقشطة.',
    { isBestSeller: true, unitLabel: 'طبق' }
  ),
  blabanItem(
    'chookies_2pcs',
    'شوكيز 2 قطع (Chookies)',
    'تريندات بـ لبن',
    15,
    'chookies',
    'كوكيز شوكولاتة طرية محشوة بقطع الشوكولاتة الفاخرة — 2 قطع.',
    { unitLabel: '2 قطع' }
  ),
  blabanItem(
    'chookies_8pcs',
    'شوكيز 8 قطع (Chookies)',
    'تريندات بـ لبن',
    40,
    'chookies',
    'كوكيز شوكولاتة طرية محشوة بقطع الشوكولاتة الفاخرة — 8 قطع.',
    { unitLabel: '8 قطع' }
  ),
  blabanItem(
    'chookies_500g',
    'شوكيز 500 جرام (Chookies)',
    'تريندات بـ لبن',
    155,
    'chookies',
    'علبة كوكيز شوكولاتة طرية بقطع الشوكولاتة الغنية — 500 جرام.',
    { unitLabel: '500 جم' }
  ),
  blabanItem(
    'kashkha',
    'الكشخة',
    'تريندات بـ لبن',
    130,
    'kashkha',
    'تحلية الكشخة الفاخرة بصوص الشوكولاتة والكراميل والآيس كريم.',
    { isBestSeller: true, unitLabel: 'طبق' }
  ),
  blabanItem(
    'kashkha_box',
    'بوكس الكشخة',
    'تريندات بـ لبن',
    180,
    'kashkha',
    'بوكس الكشخة الكامل مع جميع الصوصات والإضافات المميزة.',
    { unitLabel: 'بوكس' }
  ),
  blabanItem(
    'khalty_matilda',
    'خالتي ماتيلدا',
    'تريندات بـ لبن',
    125,
    'matilda',
    'كيكة ماتيلدا الشوكولاتة الغنية بطبقات الجاناش الساخن اللامع.',
    { isBestSeller: true, unitLabel: 'قطعة' }
  ),
  blabanItem(
    'fazaa_choco',
    'الفزعة شيكولا',
    'تريندات بـ لبن',
    135,
    'fazaa',
    'الفزعة شيكولا بطبقات الكيك المقرمش والحليب والشوكولاتة والمكسرات.',
    { unitLabel: 'علبة' }
  ),
  blabanItem(
    'metkandara_s',
    'المتكندرة صغير (Almetkandara)',
    'تريندات بـ لبن',
    145,
    'metkandara',
    'بار المتكندرة الفاخر بكريمة البندق والحليب المغطى بالشوكولاتة — حجم صغير.',
    { isBestSeller: true, unitLabel: 'قطعة' }
  ),
  blabanItem(
    'metkandara_l',
    'المتكندرة كبير (Almetkandara)',
    'تريندات بـ لبن',
    375,
    'metkandara',
    'بار المتكندرة الجامبو بكريمة البندق والحليب والشوكولاتة البلجيكية — حجم كبير.',
    { unitLabel: 'علبة' }
  ),
  blabanItem(
    'dubai_chocolate',
    'شيكولاتة دبي (Dubai Chocolate)',
    'تريندات بـ لبن',
    215,
    'dubai_choco',
    'لوح شيكولاتة دبي الأصلي المحشو بالكنافة المقرمشة وكريمة الفستق الغنية.',
    { isBestSeller: true, unitLabel: 'قطعة' }
  ),
  blabanItem(
    'sankorita_large',
    'سنكوريتا كبيرة أوي (Sankorita)',
    'تريندات بـ لبن',
    115,
    'sankorita',
    'بار سنكوريتا بالكراميل والفول السوداني المحمص والشوكولاتة الغنية — كبيرة أوي.',
    { unitLabel: 'قطعة' }
  ),
  blabanItem(
    'sankorita_xlarge',
    'سنكوريتا كبيرة أوي أوي أوي (Sankorita)',
    'تريندات بـ لبن',
    200,
    'sankorita',
    'بار سنكوريتا العملاق بالكراميل والفول السوداني المحمص والشوكولاتة — كبيرة أوي أوي أوي.',
    { unitLabel: 'علبة' }
  ),
  blabanItem(
    'kabsa_blaban',
    'كبسة بـ لبن',
    'تريندات بـ لبن',
    85,
    'kabsa',
    'كبسة بـ لبن بطبقات الكيك والكريمة والمانجو وصوص الشوكولاتة.',
    { unitLabel: 'كوب' }
  ),
  blabanItem(
    'habba_dubai_kinder',
    'هبة دبي كيندر',
    'تريندات بـ لبن',
    95,
    'habba_dubai',
    'هبة دبي بالكنافة المقرمشة وصوص الكيندر الكريمي الفاخر.',
    { unitLabel: 'طبق' }
  ),
  blabanItem(
    'habba_dubai_choco',
    'هبة دبي شيكولاتة',
    'تريندات بـ لبن',
    95,
    'habba_dubai',
    'هبة دبي بالكنافة المقرمشة وصوص الشوكولاتة الغني.',
    { unitLabel: 'طبق' }
  ),
  blabanItem(
    'remontada',
    'ريمونتادا',
    'تريندات بـ لبن',
    115,
    'remontada',
    'تحلية ريمونتادا بطبقات الكريمة الغنية ومكعبات المانجو الطازجة.',
    { isBestSeller: true, unitLabel: 'طبق' }
  ),
  blabanItem(
    'creme_de_la_creme',
    'كريم دي لا كريم',
    'تريندات بـ لبن',
    150,
    'remontada',
    'كريم دي لا كريم الغنية بكريمة الحليب الفاخرة وقطع المانجو الطازجة.',
    { unitLabel: 'طبق' }
  ),

  // ── 3. كشري بـ لبن (14) ──
  blabanItem(
    'koshary_nutella',
    'كشري نوتيلا',
    'كشري بـ لبن',
    85,
    'koshary',
    'كشري بـ لبن الأصلي بالأرز بلبن والكنافة والجلاش المقرمش وصوص النوتيلا.',
    { isBestSeller: true, unitLabel: 'طبق' }
  ),
  blabanItem(
    'koshary_oreo_nutella',
    'كشري أوريو نوتيلا',
    'كشري بـ لبن',
    85,
    'koshary',
    'كشري بـ لبن بطبقات الأرز بلبن والكنافة وبسكويت الأوريو وصوص النوتيلا.',
    { unitLabel: 'طبق' }
  ),
  blabanItem(
    'koshary_kinder',
    'كشري كندر',
    'كشري بـ لبن',
    95,
    'koshary',
    'كشري بـ لبن الغني بصوص الكندر الكريمي والكنافة والجلاش المقرمش.',
    { unitLabel: 'طبق' }
  ),
  blabanItem(
    'koshary_lotus',
    'كشري لوتس',
    'كشري بـ لبن',
    95,
    'koshary',
    'كشري بـ لبن بصوص اللوتس البلجيكي وبسكويت اللوتس المقرمش.',
    { unitLabel: 'طبق' }
  ),
  blabanItem(
    'koshary_mango',
    'كشري مانجا',
    'كشري بـ لبن',
    90,
    'koshary',
    'كشري بـ لبن بقطع المانجو الطازجة والكريمة والأرز بلبن.',
    { isBestSeller: true, unitLabel: 'طبق' }
  ),
  blabanItem(
    'koshary_pistachio',
    'كشري بستاشيو',
    'كشري بـ لبن',
    100,
    'koshary',
    'كشري بـ لبن بصوص الفستق (بستاشيو) الفاخر والكنافة المقرمشة.',
    { isBestSeller: true, unitLabel: 'طبق' }
  ),
  blabanItem(
    'koshary_pistachio_lotus',
    'كشري بستاشيو لوتس',
    'كشري بـ لبن',
    100,
    'koshary',
    'كشري بـ لبن ميكس فاخر بين صوص البستاشيو وصوص اللوتس البلجيكي.',
    { unitLabel: 'طبق' }
  ),
  blabanItem(
    'koshary_nutella_s',
    'كشري نوتيلا صغير',
    'كشري بـ لبن',
    60,
    'koshary',
    'كشري بـ لبن بصوص النوتيلا — حجم صغير.',
    { unitLabel: 'طبق صغير' }
  ),
  blabanItem(
    'koshary_oreo_nutella_s',
    'كشري أوريو نوتيلا صغير',
    'كشري بـ لبن',
    60,
    'koshary',
    'كشري بـ لبن بالأوريو وصوص النوتيلا — حجم صغير.',
    { unitLabel: 'طبق صغير' }
  ),
  blabanItem(
    'koshary_kinder_s',
    'كشري كندر صغير',
    'كشري بـ لبن',
    65,
    'koshary',
    'كشري بـ لبن بصوص الكندر — حجم صغير.',
    { unitLabel: 'طبق صغير' }
  ),
  blabanItem(
    'koshary_lotus_s',
    'كشري لوتس صغير',
    'كشري بـ لبن',
    65,
    'koshary',
    'كشري بـ لبن بصوص اللوتس — حجم صغير.',
    { unitLabel: 'طبق صغير' }
  ),
  blabanItem(
    'koshary_mango_s',
    'كشري مانجا صغير',
    'كشري بـ لبن',
    60,
    'koshary',
    'كشري بـ لبن بقطع المانجو الطازجة — حجم صغير.',
    { unitLabel: 'طبق صغير' }
  ),
  blabanItem(
    'koshary_pistachio_s',
    'كشري بستاشيو صغير',
    'كشري بـ لبن',
    70,
    'koshary',
    'كشري بـ لبن بصوص البستاشيو — حجم صغير.',
    { unitLabel: 'طبق صغير' }
  ),
  blabanItem(
    'koshary_pistachio_lotus_s',
    'كشري بستاشيو لوتس صغير',
    'كشري بـ لبن',
    75,
    'koshary',
    'كشري بـ لبن ميكس بستاشيو ولوتس — حجم صغير.',
    { unitLabel: 'طبق صغير' }
  ),

  // ── 4. دنيا الرز (9) ──
  blabanItem(
    'roz_sada',
    'أرز بلبن سادة',
    'دنيا الرز',
    30,
    'roz',
    'أرز بلبن كريمي طازج بالحليب الطبيعي بنكهة بـ لبن الأصلية.',
    { isBestSeller: true, unitLabel: 'طبق' }
  ),
  blabanItem(
    'roz_nuts',
    'أرز بلبن + مكسرات',
    'دنيا الرز',
    60,
    'roz',
    'أرز بلبن كريمي مغطى بتشكيلة غنية من المكسرات المحمصة.',
    { unitLabel: 'طبق' }
  ),
  blabanItem(
    'roz_ice_milk',
    'أرز بلبن + أيس حليب',
    'دنيا الرز',
    45,
    'roz',
    'أرز بلبن كريمي مع بولة آيس كريم حليب طازج.',
    { unitLabel: 'طبق' }
  ),
  blabanItem(
    'roz_lotus',
    'أرز بلبن لوتس بلجيكي',
    'دنيا الرز',
    65,
    'roz',
    'أرز بلبن كريمي مغطى بصوص وبسكويت اللوتس البلجيكي.',
    { unitLabel: 'طبق' }
  ),
  blabanItem(
    'roz_qishta_nuts',
    'أرز بلبن + قشطة + مكسرات',
    'دنيا الرز',
    75,
    'roz',
    'أرز بلبن غني بطبقة القشطة البلدي وتشكيلة المكسرات الفاخرة.',
    { isBestSeller: true, unitLabel: 'طبق' }
  ),
  blabanItem(
    'roz_dopamine',
    'دوبامين (أرز بلبن + أيس + مكسرات)',
    'دنيا الرز',
    75,
    'roz',
    'أرز بلبن دوبامين بآيس كريم الحليب والمكسرات المحمصة.',
    { unitLabel: 'طبق' }
  ),
  blabanItem(
    'roz_serotonin',
    'سيرتونين (أرز بلبن + بسبوسة + أيس + مكسرات)',
    'دنيا الرز',
    75,
    'roz',
    'أرز بلبن سيرتونين مع بسبوسة طازجة وآيس كريم ومكسرات.',
    { unitLabel: 'طبق' }
  ),
  blabanItem(
    'roz_pistachio_ice',
    'أرز بلبن بيستاشيو بالأيس',
    'دنيا الرز',
    75,
    'roz',
    'أرز بلبن بصوص الفستق الفاخر وبولة الآيس كريم.',
    { unitLabel: 'طبق' }
  ),
  blabanItem(
    'roz_mango',
    'أرز بلبن + مانجا',
    'دنيا الرز',
    60,
    'roz',
    'أرز بلبن كريمي مع قطع المانجو الطازجة.',
    { unitLabel: 'طبق' }
  ),

  // ── 5. دنيا القشطوطة (10) ──
  blabanItem(
    'qashtouta_caramel',
    'قشطوطة كراميل',
    'دنيا القشطوطة',
    70,
    'qashtouta',
    'كيكة القشطوطة المسقية بالحليب الطازج مع طبقة صوص الكراميل الناعم.',
    { isBestSeller: true, unitLabel: 'طبق' }
  ),
  blabanItem(
    'qashtouta_mango',
    'قشطوطة مانجا',
    'دنيا القشطوطة',
    90,
    'qashtouta',
    'كيكة القشطوطة بالحليب مع مكعبات المانجو الطازجة والكريمة.',
    { isBestSeller: true, unitLabel: 'طبق' }
  ),
  blabanItem(
    'qashtouta_nuts',
    'قشطوطة مكسرات',
    'دنيا القشطوطة',
    100,
    'qashtouta',
    'كيكة القشطوطة بالحليب والكريمة مغطاة بالمكسرات المحمصة.',
    { unitLabel: 'طبق' }
  ),
  blabanItem(
    'qashtouta_lotus',
    'قشطوطة لوتس',
    'دنيا القشطوطة',
    100,
    'qashtouta',
    'كيكة القشطوطة بصوص وبسكويت اللوتس البلجيكي.',
    { unitLabel: 'طبق' }
  ),
  blabanItem(
    'qashtouta_qishta',
    'قشطوطة قشطة',
    'دنيا القشطوطة',
    70,
    'qashtouta',
    'كيكة القشطوطة الكلاسيكية بالحليب وطبقة القشطة البلدي الطازجة.',
    { unitLabel: 'طبق' }
  ),
  blabanItem(
    'qashtouta_roz_nuts',
    'قشطوطة رز بلبن مكسرات',
    'دنيا القشطوطة',
    100,
    'qashtouta',
    'قشطوطة بالحليب مع طبقة أرز بلبن كريمي ومكسرات فاخرة.',
    { unitLabel: 'طبق' }
  ),
  blabanItem(
    'qashtouta_roz_lotus',
    'قشطوطة رز بلبن لوتس',
    'دنيا القشطوطة',
    100,
    'qashtouta',
    'قشطوطة مع أرز بلبن وصوص اللوتس البلجيكي.',
    { unitLabel: 'طبق' }
  ),
  blabanItem(
    'qashtouta_roz_mango',
    'قشطوطة رز بلبن مانجا',
    'دنيا القشطوطة',
    90,
    'qashtouta',
    'قشطوطة مع أرز بلبن وقطع المانجو الطازجة.',
    { unitLabel: 'طبق' }
  ),
  blabanItem(
    'qashtouta_roz_cream',
    'قشطوطة رز بلبن كريمة',
    'دنيا القشطوطة',
    70,
    'qashtouta',
    'قشطوطة مع أرز بلبن وطبقة كريمة الحليب الغنية.',
    { unitLabel: 'طبق' }
  ),
  blabanItem(
    'qashtouta_super_lux',
    'قشطوطة سوبر لوكس',
    'دنيا القشطوطة',
    125,
    'qashtouta',
    'قشطوطة سوبر لوكس بمزيج فاخر من القشطة والمكسرات والصوصات المميزة.',
    { isBestSeller: true, unitLabel: 'طبق' }
  ),

  // ── 6. دنيا الآيس كريم والإضافات (9) ──
  blabanItem(
    'icecream_2',
    'آيس كريم 2 طعم',
    'دنيا الآيس كريم والإضافات',
    30,
    'icecream',
    'كوب آيس كريم بـ لبن الطبيعي باختيارك من طعمين طازجين.',
    { isBestSeller: true, unitLabel: 'كوب' }
  ),
  blabanItem(
    'icecream_4',
    'آيس كريم 4 طعم',
    'دنيا الآيس كريم والإضافات',
    45,
    'icecream',
    'كوب آيس كريم بـ لبن الطبيعي باختيارك من 4 أطعم طازجة.',
    { unitLabel: 'كوب' }
  ),
  blabanItem(
    'extra_honey',
    'إضافة عسل',
    'دنيا الآيس كريم والإضافات',
    10,
    'icecream',
    'إضافة عسل نحل طبيعي لأي طبق من بـ لبن.',
    { unitLabel: 'إضافة' }
  ),
  blabanItem(
    'extra_basbosa',
    'إضافة بسبوسة',
    'دنيا الآيس كريم والإضافات',
    10,
    'icecream',
    'إضافة قطعة بسبوسة طازجة على طلبك.',
    { unitLabel: 'إضافة' }
  ),
  blabanItem(
    'extra_cone',
    'إضافة كونو',
    'دنيا الآيس كريم والإضافات',
    10,
    'icecream',
    'إضافة بسكويت كونو مقرمش للآيس كريم.',
    { unitLabel: 'إضافة' }
  ),
  blabanItem(
    'extra_ice',
    'إضافة أيس كريم',
    'دنيا الآيس كريم والإضافات',
    15,
    'icecream',
    'إضافة بولة آيس كريم طازج لأي طبق.',
    { unitLabel: 'إضافة' }
  ),
  blabanItem(
    'extra_nutella',
    'إضافة نوتيلا',
    'دنيا الآيس كريم والإضافات',
    15,
    'icecream',
    'إضافة صوص نوتيلا غني على طلبك.',
    { unitLabel: 'إضافة' }
  ),
  blabanItem(
    'extra_nuts',
    'إضافة مكسرات',
    'دنيا الآيس كريم والإضافات',
    35,
    'icecream',
    'إضافة تشكيلة مكسرات فاخرة محمصة.',
    { unitLabel: 'إضافة' }
  ),
  blabanItem(
    'extra_qishta',
    'إضافة قشطة',
    'دنيا الآيس كريم والإضافات',
    25,
    'icecream',
    'إضافة قشطة بلدي طازجة على طلبك.',
    { unitLabel: 'إضافة' }
  ),
];
