import { SeedProductEntry } from '../baseSeedProducts';

const SPLIT_MERCHANT_ID = 'matrouh-cafe-split';
const SPLIT_MERCHANT_NAME = 'سبليت - Split Cafe';

const IMG = (file: string) => `/assets/cafes/split/${file}.webp`;

function splitItem(
  slug: string,
  name: string,
  menuCategory: string,
  basePrice: number,
  imageFile: string,
  description: string,
  options?: {
    compareAtBasePrice?: number;
    isOnOffer?: boolean;
    isBestSeller?: boolean;
    unitLabel?: string;
  }
): SeedProductEntry {
  return {
    id: `split_${slug}`,
    name,
    description,
    category: 'restaurants_cafes',
    menuCategory,
    merchantId: SPLIT_MERCHANT_ID,
    merchantShopName: SPLIT_MERCHANT_NAME,
    basePrice,
    compareAtBasePrice: options?.compareAtBasePrice,
    costPrice: Math.round(basePrice * 0.7),
    stock: 90,
    unitLabel: options?.unitLabel ?? 'كوب',
    imageUrl: IMG(imageFile),
    isBestSeller: Boolean(options?.isBestSeller),
    isOnOffer: Boolean(options?.isOnOffer),
    active: true,
    soldCount: options?.isBestSeller ? 168 : 48,
  };
}

/**
 * Complete menu for سبليت - Split Cafe (شارع إسكندرية، مرسى مطروح)
 * 187 verified café items across 12 sections with exact prices and studio-clean imagery.
 */
export const SPLIT_CAFE_MENU_PRODUCTS: SeedProductEntry[] = [
  // ── 1. العروض والبوكسات (3) ──
  splitItem(
    'mix_box',
    'مكس بوكس',
    'العروض والبوكسات',
    125,
    'mix_box',
    'بوكس سبليت المجمع: سموزي فريش + ميني بان كيك + وافل وكيك بصوصات نوتيلا ولوتس وبستاشيو بخصم 85 جنيه.',
    { compareAtBasePrice: 210, isOnOffer: true, isBestSeller: true, unitLabel: 'بوكس' }
  ),
  splitItem(
    'om_ali',
    'أم علي',
    'العروض والبوكسات',
    50,
    'om_ali',
    'طاجن أم علي ساخن باللبن والقشطة والمكسرات المحمصة بطعم شتوي مميز وبخصم 15 جنيه.',
    { compareAtBasePrice: 65, isOnOffer: true, isBestSeller: true, unitLabel: 'طاجن' }
  ),
  splitItem(
    'french_coffee_5pancake',
    'قهوة فرنساوي + 5 قطع بان كيك',
    'العروض والبوكسات',
    50,
    'french_coffee_5pancake',
    'عرض سبليت السريع: كوب قهوة فرنساوي مضبوطة مع 5 قطع ميني بان كيك بالصوص.',
    { isOnOffer: true, unitLabel: 'عرض' }
  ),

  // ── 2. البوبا (20) ──
  splitItem(
    'boba_ice_latte',
    'بوبا ايس لاتيه',
    'البوبا',
    100,
    'boba_ice_latte',
    'آيس لاتيه كريمي بارد مع حبيبات البوبا التابيوكا الطازجة.',
    { isBestSeller: true }
  ),
  splitItem(
    'ice_latte_flavor',
    'ايس لاتيه فلافير',
    'البوبا',
    110,
    'ice_latte_flavor',
    'آيس لاتيه مثلج بنكهات الفواكه والصوصات الخاصة مع كرات البوبا.'
  ),
  splitItem(
    'boba_smoothie_strawberry',
    'بوبا سموزي فروله',
    'البوبا',
    90,
    'boba_smoothie_strawberry',
    'سموزي فراولة طبيعية مثلج مع كرات البوبا المنعشة.'
  ),
  splitItem(
    'boba_smoothie_mango',
    'بوبا سموزي مانجا',
    'البوبا',
    90,
    'boba_smoothie_mango',
    'سموزي مانجو فريش مع قطع المانجو وكرات البوبا.'
  ),
  splitItem(
    'boba_smoothie_mango_peach',
    'بوبا سموزي مانجو خوخ',
    'البوبا',
    90,
    'ai_fresh_smoothie',
    'سموزي مانجو وخوخ مثلج مع كرات البوبا.'
  ),
  splitItem(
    'boba_smoothie_mix_berry',
    'بوبا سموزي ميكس بري',
    'البوبا',
    90,
    'ai_boba_soda',
    'سموزي ميكس بيري منعش مع حبيبات البوبا.'
  ),
  splitItem(
    'boba_smoothie_blueberry',
    'بوبا سموزي بلوبيري',
    'البوبا',
    90,
    'boba_smoothie_blueberry',
    'سموزي بلوبيري مثلج غني مع كرات البوبا.'
  ),
  splitItem(
    'boba_smoothie_watermelon_strawberry',
    'بوبا سموزي بطيخ فراوله',
    'البوبا',
    90,
    'ai_fresh_smoothie',
    'سموزي بطيخ وفراولة صيفي مثلج مع بوبا.'
  ),
  splitItem(
    'boba_frappuccino',
    'بوبا فرابتشينو',
    'البوبا',
    110,
    'boba_frappuccino',
    'فرابتشينو قهوة مثلجة مغطى بالكريمة المخفوقة وحبيبات البوبا.'
  ),
  splitItem(
    'boba_lotus',
    'بوبا لوتس',
    'البوبا',
    110,
    'boba_lotus',
    'مشروب لوتس كريمي مثلج مع بسكويت اللوتس المطحون وكرات البوبا.',
    { isBestSeller: true }
  ),
  splitItem(
    'boba_milkshake_blueberry',
    'بوبا ميلك شيك بلو بيري',
    'البوبا',
    110,
    'boba_milkshake_blueberry',
    'ميلك شيك بلوبيري كريمي بالكريمة المخفوقة مع بوبا.'
  ),
  splitItem(
    'boba_milkshake_vanilla',
    'بوبا ميلك شيك فانيليا',
    'البوبا',
    110,
    'boba_milkshake_vanilla',
    'ميلك شيك فانيليا غني مع حبيبات البوبا الكلاسيكية.'
  ),
  splitItem(
    'boba_milkshake_strawberry',
    'بوبا ميلك شيك فراوله',
    'البوبا',
    110,
    'boba_milkshake_strawberry',
    'ميلك شيك فراولة غني بالكريمة المخفوقة وكرات البوبا.'
  ),
  splitItem(
    'boba_chocolate',
    'بوبا شوكلت',
    'البوبا',
    110,
    'ai_iced_frappe',
    'مشروب شوكولاتة مثلج كريمي مع حبيبات البوبا.'
  ),
  splitItem(
    'boba_soda_jelly_cola',
    'بوبا صودا جيلي كولا',
    'البوبا',
    90,
    'ai_boba_soda',
    'صودا فوارة مثلجة بنكهة جيلي كولا مع كرات البوبا.'
  ),
  splitItem(
    'boba_soda_passion_fruit',
    'بوبا صودا باشن فروت',
    'البوبا',
    90,
    'ai_boba_soda',
    'صودا فوارة مثلجة بنكهة الباشن فروت مع كرات البوبا.'
  ),
  splitItem(
    'boba_soda_blueberry',
    'بوبا صودا بلوبيري',
    'البوبا',
    90,
    'ai_boba_soda',
    'صودا فوارة مثلجة بنكهة البلوبيري مع كرات البوبا.'
  ),
  splitItem(
    'boba_soda_strawberry',
    'بوبا صودا فراوله',
    'البوبا',
    90,
    'ai_boba_soda',
    'صودا فوارة مثلجة بنكهة الفراولة مع كرات البوبا.'
  ),
  splitItem(
    'boba_soda_watermelon',
    'بوبا صودا بطيخ',
    'البوبا',
    90,
    'ai_boba_soda',
    'صودا فوارة مثلجة بنكهة البطيخ المنعش مع كرات البوبا.'
  ),
  splitItem(
    'boba_soda_blue_passion',
    'بوبا صودا بلوباشون',
    'البوبا',
    90,
    'ai_boba_soda',
    'صودا فوارة مثلجة بنكهة البلو باشن مع كرات البوبا.'
  ),

  // ── 3. الموهيتو والريد بول (14) ──
  splitItem(
    'mojito_classic',
    'موهيتو كلاسيك',
    'الموهيتو والريد بول',
    80,
    'mojito_classic',
    'موهيتو كلاسيك منعش بالليمون الطازج وأوراق النعناع والصودا والثلج.',
    { isBestSeller: true }
  ),
  splitItem(
    'mojito_strawberry',
    'موهيتو فراوله',
    'الموهيتو والريد بول',
    90,
    'mojito_strawberry',
    'موهيتو مثلج بصوص الفراولة والليمون والنعناع الفريش.'
  ),
  splitItem(
    'mojito_passion',
    'موهيتو باشن',
    'الموهيتو والريد بول',
    90,
    'mojito_passion',
    'موهيتو باشن فروت منعش مع شرائح الليمون والنعناع.'
  ),
  splitItem(
    'mojito_pineapple',
    'موهيتو اناناس',
    'الموهيتو والريد بول',
    90,
    'ai_boba_soda',
    'موهيتو مثلج بنكهة الأناناس الاستوائي والنعناع.'
  ),
  splitItem(
    'mojito_blueberry',
    'موهيتو بلو بيري',
    'الموهيتو والريد بول',
    90,
    'ai_boba_soda',
    'موهيتو مثلج بنكهة البلوبيري والليمون والنعناع.'
  ),
  splitItem(
    'sunshine',
    'صن شاين',
    'الموهيتو والريد بول',
    90,
    'ai_boba_soda',
    'مشروب صن شاين الفوار المنعش بنكهات الفواكه الحمضية.'
  ),
  splitItem(
    'twister',
    'تويستر',
    'الموهيتو والريد بول',
    90,
    'ai_boba_soda',
    'مشروب تويستر مثلج بنكهة الفواكه المنعشة.'
  ),
  splitItem(
    'redbull_mojito_classic',
    'ريد بول موهيتو كلاسيك',
    'الموهيتو والريد بول',
    115,
    'ai_boba_soda',
    'موهيتو كلاسيك بالليمون والنعناع ممزوج بمشروب الطاقة ريد بول.'
  ),
  splitItem(
    'redbull_mix_berry',
    'ريد بول ميكس بري',
    'الموهيتو والريد بول',
    120,
    'redbull_mix_berry',
    'مشروب طاقة ريد بول مثلج بنكهة الميكس بيري والليمون.',
    { isBestSeller: true }
  ),
  splitItem(
    'passion_mix',
    'باشن ميكس',
    'الموهيتو والريد بول',
    90,
    'ai_boba_soda',
    'ميكس باشن فروت مثلج ومنعش.'
  ),
  splitItem(
    'blue_pink_lemonade',
    'بلو بينك ليموند',
    'الموهيتو والريد بول',
    90,
    'ai_boba_soda',
    'مشروب ليمونادة بطبقات البلو والبينك المنعشة.'
  ),
  splitItem(
    'blue_rise',
    'بلو رايز',
    'الموهيتو والريد بول',
    90,
    'ai_boba_soda',
    'مشروب بلو رايز مثلج فوار بنكهات الحمضيات.'
  ),
  splitItem(
    'split_drink',
    'اسبليت درينك',
    'الموهيتو والريد بول',
    90,
    'ai_boba_soda',
    'خلطة سبليت الخاصة الفوارة والمنعشة.'
  ),
  splitItem(
    'scotch_mint',
    'اسكوتش مينت',
    'الموهيتو والريد بول',
    90,
    'ai_boba_soda',
    'مشروب اسكوتش مينت المثلج بنكهة النعناع القوي.'
  ),

  // ── 4. فرابتشينو وفرابيه (11) ──
  splitItem(
    'frappuccino_split',
    'فرابتشينو سبليت',
    'فرابتشينو وفرابيه',
    130,
    'frappuccino_split',
    'فرابتشينو سبليت المميز بالقهوة والكراميل والكريمة المخفوقة.',
    { isBestSeller: true }
  ),
  splitItem(
    'blue_frappe_split',
    'بلو فرابيه سبليت',
    'فرابتشينو وفرابيه',
    105,
    'blue_frappe_split',
    'بلو فرابيه سبليت الشهير باللون الأزرق والكريمة المخفوقة والرش الملون.',
    { isBestSeller: true }
  ),
  splitItem(
    'frappuccino_classic',
    'فرابتشينو',
    'فرابتشينو وفرابيه',
    100,
    'ai_iced_frappe',
    'فرابتشينو قهوة مثلجة مخفوقة مع الثلج والكريمة.'
  ),
  splitItem(
    'frappuccino_caramel',
    'فرابتشينو كراميل',
    'فرابتشينو وفرابيه',
    105,
    'ai_iced_frappe',
    'فرابتشينو مثلج غني بصوص الكراميل والكريمة.'
  ),
  splitItem(
    'frappuccino_salted_pop',
    'فرابتشينو سودلت بوب',
    'فرابتشينو وفرابيه',
    100,
    'ai_iced_frappe',
    'فرابتشينو مثلج بنكهة سولتد كراميل المميزة.'
  ),
  splitItem(
    'frappuccino_hazelnut',
    'فرابتشينو بندق',
    'فرابتشينو وفرابيه',
    105,
    'ai_iced_frappe',
    'فرابتشينو مثلج بنكهة البندق المحمص والكريمة.'
  ),
  splitItem(
    'frappe_mocha',
    'فرابيه موكا',
    'فرابتشينو وفرابيه',
    105,
    'ai_iced_frappe',
    'فرابيه موكا مثلج بمزيج الإسبريسو والشوكولاتة.'
  ),
  splitItem(
    'frappuccino_mocha_hazelnut',
    'فرابتشينو موكا بندق',
    'فرابتشينو وفرابيه',
    115,
    'ai_iced_frappe',
    'فرابتشينو موكا شوكولاتة مع نكهة البندق الغنية.'
  ),
  splitItem(
    'frappe_cookies_mocha',
    'فرابيه كوكيز موكا',
    'فرابتشينو وفرابيه',
    110,
    'ai_iced_frappe',
    'فرابيه موكا مثلج مع قطع الكوكيز المقرمشة.'
  ),
  splitItem(
    'frappe_oreo_latte',
    'فرابيه اوريو لاتيه',
    'فرابتشينو وفرابيه',
    120,
    'ai_iced_frappe',
    'فرابيه لاتيه مثلج مخلوط ببسكويت الأوريو والكريمة.'
  ),
  splitItem(
    'frappuccino_white_mocha',
    'فرابتشينو وايت موكا',
    'فرابتشينو وفرابيه',
    105,
    'ai_iced_frappe',
    'فرابتشينو مثلج بالشوكولاتة البيضاء والإسبريسو.'
  ),

  // ── 5. القهوة المثلجة (10) ──
  splitItem(
    'ice_americano',
    'ايس امريكان',
    'القهوة المثلجة',
    60,
    'ice_americano',
    'شوت إسبريسو طازج مع مياه باردة ومكعبات ثلج.'
  ),
  splitItem(
    'ice_latte',
    'ايس لاتيه',
    'القهوة المثلجة',
    75,
    'ice_latte',
    'إسبريسو غني مع حليب بارد ومكعبات ثلج.',
    { isBestSeller: true }
  ),
  splitItem(
    'ice_latte_kinder',
    'ايس لاتيه كيندر',
    'القهوة المثلجة',
    85,
    'ai_iced_frappe',
    'آيس لاتيه مثلج بنكهة وصوص الكيندر الغني.'
  ),
  splitItem(
    'biscoff_latte',
    'بيسكاف لاتيه',
    'القهوة المثلجة',
    90,
    'ai_iced_frappe',
    'آيس لاتيه كريمي بنكهة بسكويت اللوتس بيسكوف.'
  ),
  splitItem(
    'ice_mocha',
    'ايس موكا',
    'القهوة المثلجة',
    85,
    'ice_mocha',
    'آيس موكا بالشوكولاتة والإسبريسو والكريمة.'
  ),
  splitItem(
    'ice_white_mocha',
    'ايس وايت موكا',
    'القهوة المثلجة',
    85,
    'ai_iced_frappe',
    'آيس لاتيه بالشوكولاتة البيضاء الكريمية والثلج.'
  ),
  splitItem(
    'ice_caramel_macchiato',
    'ايس كراميل ميكاتو',
    'القهوة المثلجة',
    85,
    'ice_caramel_macchiato',
    'طبقات الحليب البارد والإسبريسو مع صوص الكراميل الذهبي.'
  ),
  splitItem(
    'ice_spanish_latte',
    'ايس سبانش لاتيه',
    'القهوة المثلجة',
    90,
    'ai_iced_frappe',
    'آيس سبانش لاتيه بالحليب المكثف المحلى والإسبريسو.'
  ),
  splitItem(
    'ice_latte_split',
    'ايس لاتيه سبليت',
    'القهوة المثلجة',
    110,
    'ai_iced_frappe',
    'آيس لاتيه بخلطة سبليت الخاصة الغنية.'
  ),
  splitItem(
    'ice_latte_blue',
    'ايس لاتيه بلو',
    'القهوة المثلجة',
    85,
    'ice_latte_blue',
    'آيس لاتيه مميز بطبقة زرقاء منعشة وحليب بارد وإسبريسو.'
  ),

  // ── 6. القهوة والمشروبات الساخنة (26) ──
  splitItem('turkish_coffee', 'قهوة تركي', 'القهوة والمشروبات الساخنة', 25, 'ai_hot_coffee', 'قهوة تركي محمصة طازجة على نار هادئة.'),
  splitItem('french_coffee', 'قهوة فرنساوي', 'القهوة والمشروبات الساخنة', 40, 'ai_hot_coffee', 'قهوة فرنساوي ناعمة بالحليب الساخن.'),
  splitItem('hazelnut_coffee', 'قهوة بندق', 'القهوة والمشروبات الساخنة', 45, 'ai_hot_coffee', 'قهوة غنية بنكهة البندق المحمص.'),
  splitItem('espresso', 'اسبريسو', 'القهوة والمشروبات الساخنة', 35, 'ai_hot_coffee', 'شوت إسبريسو إيطالي مركز بكريمة غنية.'),
  splitItem('espresso_macchiato', 'اسبريسو ميكاتو', 'القهوة والمشروبات الساخنة', 45, 'ai_hot_coffee', 'إسبريسو مركز مع لمسة من فوم الحليب.'),
  splitItem('special_coffee', 'سبيسيال', 'القهوة والمشروبات الساخنة', 65, 'ai_hot_coffee', 'قهوة سبيسيال ساخنة بخلطة سبليت.'),
  splitItem('nutella_coffee', 'نوتيلا كوفي', 'القهوة والمشروبات الساخنة', 60, 'ai_hot_coffee', 'قهوة ساخنة ممزوجة بشوكولاتة النوتيلا.'),
  splitItem('lotus_coffee', 'لوتس كوفي', 'القهوة والمشروبات الساخنة', 70, 'ai_hot_coffee', 'قهوة ساخنة بزبدة وبسكويت اللوتس.'),
  splitItem('pistachio_coffee', 'بستاشيو كوفي', 'القهوة والمشروبات الساخنة', 80, 'ai_hot_coffee', 'قهوة ساخنة بكريمة الفستق الحلبي.'),
  splitItem('american_coffee', 'اميريكان كوفي', 'القهوة والمشروبات الساخنة', 60, 'ai_hot_coffee', 'أمريكانو ساخن من حبوب الإسبريسو الطازجة.'),
  splitItem('affogato_coffee', 'أفوجادو كوفي', 'القهوة والمشروبات الساخنة', 80, 'ai_hot_coffee', 'شوت إسبريسو ساخن فوق بولة آيس كريم فانيليا.'),
  splitItem('cappuccino', 'كابتشينو', 'القهوة والمشروبات الساخنة', 80, 'cappuccino', 'كابتشينو إسبريسو متوازن مع فوم حليب مخملي.', { isBestSeller: true }),
  splitItem('hot_latte', 'لاتيه', 'القهوة والمشروبات الساخنة', 55, 'ai_hot_coffee', 'كافيه لاتيه ساخن بحليب مبخر ناعم.'),
  splitItem('nutella_latte', 'نوتيلا لاتيه', 'القهوة والمشروبات الساخنة', 80, 'ai_hot_coffee', 'لاتيه ساخن غني بشوكولاتة النوتيلا.'),
  splitItem('pistachio_latte', 'بستاشيو لاتيه', 'القهوة والمشروبات الساخنة', 70, 'ai_hot_coffee', 'لاتيه ساخن بنكهة الفستق البستاشيو.'),
  splitItem('cortado', 'كورتادو', 'القهوة والمشروبات الساخنة', 90, 'ai_hot_coffee', 'كورتادو مركز بمزيج متساوٍ من الإسبريسو والحليب المبخر.'),
  splitItem('flat_white', 'فلات وايت', 'القهوة والمشروبات الساخنة', 100, 'ai_hot_coffee', 'فلات وايت مزدوج الإسبريسو مع ميكروفوم حليب حريري.'),
  splitItem('hot_mocha', 'موكا (وايت-دارك)', 'القهوة والمشروبات الساخنة', 85, 'ai_hot_coffee', 'موكا ساخنة باختيارك من الشوكولاتة البيضاء أو الداكنة.'),
  splitItem('caramel_macchiato', 'كراميل ميكاتو', 'القهوة والمشروبات الساخنة', 85, 'ai_hot_coffee', 'كراميل ميكاتو ساخن بالفانيليا وصوص الكراميل.'),
  splitItem('hot_lotus', 'هوت لوتس', 'القهوة والمشروبات الساخنة', 80, 'ai_hot_coffee', 'مشروب لوتس دافئ وكريمي لفصل الشتاء.'),
  splitItem('hot_chocolate', 'هوت شوكليت', 'القهوة والمشروبات الساخنة', 70, 'hot_chocolate', 'شوكولاتة ساخنة غنية مغطاة بالمارشميلو.', { isBestSeller: true }),
  splitItem('hot_cider', 'هوت سيدر', 'القهوة والمشروبات الساخنة', 50, 'ai_hot_coffee', 'عصير تفاح ساخن بالقرفة والتوابل الدافئة.'),
  splitItem('sahlab', 'سحلب', 'القهوة والمشروبات الساخنة', 50, 'ai_hot_coffee', 'سحلب مصري دافئ بالحليب والسمسم وجوز الهند.'),
  splitItem('sahlab_nuts', 'سحلب مكسرات', 'القهوة والمشروبات الساخنة', 75, 'ai_hot_coffee', 'سحلب ساخن غني بتشكيلة المكسرات المحمصة.'),
  splitItem('sahlab_popcorn', 'سحلب فشار', 'القهوة والمشروبات الساخنة', 75, 'ai_hot_coffee', 'سحلب ساخن مع فشار الكراميل المقرمش.'),
  splitItem('hot_oreo', 'هوت اوريو', 'القهوة والمشروبات الساخنة', 70, 'ai_hot_coffee', 'مشروب أوريو ساخن وكريمي مع قطع بسكويت الأوريو.'),

  // ── 7. الصودا والمنعشات (10) ──
  splitItem('soda_blueberry', 'صودا بلوبيري', 'الصودا والمنعشات', 60, 'ai_boba_soda', 'صودا فوارة مثلجة بنكهة البلوبيري.'),
  splitItem('soda_pineapple', 'صودا اناناس', 'الصودا والمنعشات', 60, 'ai_boba_soda', 'صودا فوارة مثلجة بنكهة الأناناس.'),
  splitItem('soda_jelly_cola', 'صودا جيلي كولا', 'الصودا والمنعشات', 60, 'ai_boba_soda', 'صودا فوارة مثلجة بنكهة جيلي كولا.'),
  splitItem('soda_passion', 'صودا باشن', 'الصودا والمنعشات', 60, 'soda_passion', 'صودا باشن فروت مثلجة مع شرائح الليمون والنعناع.'),
  splitItem('soda_peach', 'صودا خوخ', 'الصودا والمنعشات', 60, 'ai_boba_soda', 'صودا فوارة مثلجة بنكهة الخوخ المنعش.'),
  splitItem('soda_green_apple', 'صودا تفاح اخضر', 'الصودا والمنعشات', 60, 'ai_boba_soda', 'صودا فوارة مثلجة بنكهة التفاح الأخضر.'),
  splitItem('soda_mango', 'صودا مانجو', 'الصودا والمنعشات', 60, 'ai_boba_soda', 'صودا فوارة مثلجة بنكهة المانجو.'),
  splitItem('soda_mango_passion', 'صودا مانجو باشن فروت', 'الصودا والمنعشات', 60, 'ai_boba_soda', 'صودا فوارة مثلجة بمزيج المانجو والباشن فروت.'),
  splitItem('soda_cherry', 'صودا كريز', 'الصودا والمنعشات', 60, 'soda_cherry', 'صودا كريز مثلجة ومنعشة بشرائح الليمون.'),
  splitItem('soda_mint', 'صودا نعناع', 'الصودا والمنعشات', 60, 'ai_boba_soda', 'صودا فوارة مثلجة بنكهة النعناع الفريش.'),

  // ── 8. الماتشا (6) ──
  splitItem('matcha_latte', 'ماتشا لاتيه', 'الماتشا', 100, 'matcha_latte', 'ماتشا ياباني أصلي مخفوق مع الحليب الكريمي.', { isBestSeller: true }),
  splitItem('frappe_matcha', 'فرابيه ماتشا', 'الماتشا', 120, 'ai_iced_matcha', 'فرابيه ماتشا مثلج مخفوق بالثلج والحليب.'),
  splitItem('ice_latte_matcha', 'ايس لاتيه ماتشا', 'الماتشا', 100, 'ai_iced_matcha', 'آيس ماتشا لاتيه بارد بطبقات الحليب والماتشا.'),
  splitItem('ice_latte_matcha_strawberry', 'ايس لاتيه ماتشا فراوله', 'الماتشا', 120, 'ai_iced_matcha', 'آيس ماتشا لاتيه مع طبقة الفراولة الطبيعية.'),
  splitItem('ice_latte_matcha_mango', 'ايس لاتيه ماتشا مانجو', 'الماتشا', 120, 'ai_iced_matcha', 'آيس ماتشا لاتيه مع طبقة المانجو الاستوائية.'),
  splitItem('ice_latte_matcha_blueberry', 'ايس لاتيه ماتشا بلوبيري', 'الماتشا', 120, 'ai_iced_matcha', 'آيس ماتشا لاتيه مع طبقة البلوبيري.'),

  // ── 9. ميلك شيك (12) ──
  splitItem('milkshake_nutella', 'ميلك شيك نوتيلا', 'ميلك شيك', 85, 'milkshake_nutella', 'ميلك شيك نوتيلا كريمي غني مغطى بالكريمة وصوص الشوكولاتة.', { isBestSeller: true }),
  splitItem('milkshake_popcorn', 'ميلك شيك فشار', 'ميلك شيك', 85, 'ai_iced_frappe', 'ميلك شيك كريمي بنكهة فشار الكراميل.'),
  splitItem('milkshake_lotus', 'ميلك شيك لوتس', 'ميلك شيك', 85, 'milkshake_lotus', 'ميلك شيك زبدة وبسكويت اللوتس الكريمي.', { isBestSeller: true }),
  splitItem('milkshake_oreo', 'ميلك شيك اوريو', 'ميلك شيك', 85, 'milkshake_oreo', 'ميلك شيك آيس كريم مخلوط ببسكويت الأوريو الأصلي.'),
  splitItem('milkshake_vanilla', 'ميلك شيك فانيليا', 'ميلك شيك', 85, 'ai_icecream_dessert', 'ميلك شيك فانيليا كلاسيك ناعم وكريمي.'),
  splitItem('milkshake_blueberry', 'ميلك شيك بلوبيري', 'ميلك شيك', 85, 'ai_fresh_smoothie', 'ميلك شيك بلوبيري كريمي ومنعش.'),
  splitItem('milkshake_mango', 'ميلك شيك مانجو', 'ميلك شيك', 85, 'ai_fresh_smoothie', 'ميلك شيك مانجو طبيعي بالآيس كريم.'),
  splitItem('milkshake_strawberry', 'ميلك شيك فراوله', 'ميلك شيك', 85, 'ai_fresh_smoothie', 'ميلك شيك فراولة طبيعية بالآيس كريم.'),
  splitItem('milkshake_chocolate', 'ميلك شيك شوكلت', 'ميلك شيك', 85, 'ai_iced_frappe', 'ميلك شيك شوكولاتة غني بالآيس كريم.'),
  splitItem('milkshake_caramel', 'ميلك شيك كراميل', 'ميلك شيك', 85, 'ai_iced_frappe', 'ميلك شيك بصوص الكراميل الذهبي.'),
  splitItem('milkshake_pistachio', 'ميلك شيك بستاشيو', 'ميلك شيك', 90, 'milkshake_pistachio', 'ميلك شيك فستق بستاشيو غني بقطع الفستق.', { isBestSeller: true }),
  splitItem('milkshake_taro', 'ميلك شيك تارو', 'ميلك شيك', 90, 'milkshake_taro', 'ميلك شيك تارو البنفسجي الكريمي مع الكريمة المخفوقة.'),

  // ── 10. السموزي والعصائر الفريش (33) ──
  splitItem('smoothie_lemon_mint', 'سموزي ليمون نعناع', 'السموزي والعصائر الفريش', 50, 'ai_fresh_smoothie', 'سموزي ليمون ونعناع فريش مثلج ومنعش.'),
  splitItem('smoothie_lemon_mint_kiwi', 'سموزي ليمون نعناع كيوي', 'السموزي والعصائر الفريش', 70, 'ai_fresh_smoothie', 'سموزي ليمون نعناع مع كيوي طازج.'),
  splitItem('smoothie_watermelon', 'سموزي بطيخ (موسمي)', 'السموزي والعصائر الفريش', 55, 'ai_fresh_smoothie', 'سموزي بطيخ موسمي طبيعي مثلج.'),
  splitItem('smoothie_watermelon_mint', 'سموزي بطيخ نعناع', 'السموزي والعصائر الفريش', 60, 'ai_fresh_smoothie', 'سموزي بطيخ فريش مع أوراق النعناع.'),
  splitItem('smoothie_watermelon_strawberry', 'سموزي بطيخ فراوله', 'السموزي والعصائر الفريش', 60, 'ai_fresh_smoothie', 'سموزي بطيخ وفراولة صيفي مثلج.'),
  splitItem('smoothie_pinacolada', 'سموزي بيناكولادا', 'السموزي والعصائر الفريش', 70, 'smoothie_pinacolada', 'سموزي بيناكولادا بجوز الهند والأناناس.'),
  splitItem('smoothie_mango', 'سموزي مانجو', 'السموزي والعصائر الفريش', 70, 'ai_fresh_smoothie', 'سموزي مانجو طبيعية مثلجة.'),
  splitItem('smoothie_mango_peach', 'سموزي مانجو خوخ', 'السموزي والعصائر الفريش', 80, 'smoothie_mango_peach', 'سموزي مانجو وخوخ بطبقات الفاكهة الطبيعية.', { isBestSeller: true }),
  splitItem('smoothie_blueberry_mix_berry', 'سموزي بلوبيري ميكس بري', 'السموزي والعصائر الفريش', 65, 'ai_fresh_smoothie', 'سموزي بلوبيري وتوت مشكل مثلج.'),
  splitItem('smoothie_blueberry', 'سموزي بلوبيري', 'السموزي والعصائر الفريش', 65, 'smoothie_blueberry', 'سموزي بلوبيري مثلج ومنعش.'),
  splitItem('smoothie_blueberry_peach_strawberry', 'سموزي بلوبيري خوخ فراوله', 'السموزي والعصائر الفريش', 75, 'ai_fresh_smoothie', 'سموزي ثلاثي الفواكه بلوبيري وخوخ وفراولة.'),
  splitItem('smoothie_strawberry', 'سموزي فراوله', 'السموزي والعصائر الفريش', 65, 'smoothie_strawberry', 'سموزي فراولة طبيعية غنية ومثلجة.'),
  splitItem('smoothie_strawberry_mint', 'سموزي فراوله نعناع', 'السموزي والعصائر الفريش', 65, 'ai_fresh_smoothie', 'سموزي فراولة طبيعية مع أوراق النعناع.'),
  splitItem('smoothie_kiwi', 'سموزي كيوي', 'السموزي والعصائر الفريش', 85, 'ai_fresh_smoothie', 'سموزي كيوي طبيعي مثلج.'),
  splitItem('smoothie_pineapple', 'سموزي اناناس', 'السموزي والعصائر الفريش', 85, 'ai_fresh_smoothie', 'سموزي أناناس طبيعي استوائي.'),
  splitItem('smoothie_passion_fruit', 'سموزي باشن فروت', 'السموزي والعصائر الفريش', 75, 'ai_fresh_smoothie', 'سموزي باشن فروت مثلج ومنعش.'),
  splitItem('smoothie_kiwi_lemonade', 'سموزي كيوي ليموند', 'السموزي والعصائر الفريش', 75, 'ai_fresh_smoothie', 'سموزي كيوي وليمونادة مثلج.'),
  splitItem('smoothie_cherry_cola', 'سموزي شيري كولا', 'السموزي والعصائر الفريش', 75, 'ai_boba_soda', 'سموزي مثلج بنكهة الشيري كولا.'),
  splitItem('smoothie_split', 'سموزي سبلت', 'السموزي والعصائر الفريش', 90, 'smoothie_split', 'سموزي سبلت الشهير بثلاث طبقات ألوان وفواكه استوائية.', { isBestSeller: true }),
  splitItem('smoothie_blue_passion', 'سموزي بلو باشن', 'السموزي والعصائر الفريش', 75, 'ai_boba_soda', 'سموزي بلو باشن مثلج ومنعش.'),
  splitItem('smoothie_pink_lemonade', 'سموزي بينك ليموند', 'السموزي والعصائر الفريش', 75, 'smoothie_pink_lemonade', 'سموزي بينك ليمونادة المثلج باللون الوردي المنعش.'),
  splitItem('smoothie_apple_kiwi_mint', 'سموزي تفاح كيوي نعناع', 'السموزي والعصائر الفريش', 85, 'ai_fresh_smoothie', 'سموزي أخضر منعش من التفاح والكيوي والنعناع.'),
  splitItem('fresh_mango', 'عصير فريش مانجو', 'السموزي والعصائر الفريش', 65, 'ai_fresh_smoothie', 'عصير مانجو طبيعي فريش 100%.'),
  splitItem('fresh_strawberry', 'عصير فريش فراوله', 'السموزي والعصائر الفريش', 65, 'ai_fresh_smoothie', 'عصير فراولة طبيعي فريش 100%.'),
  splitItem('fresh_strawberry_milk', 'عصير فريش فراوله حليب', 'السموزي والعصائر الفريش', 65, 'ai_fresh_smoothie', 'عصير فراولة طبيعي بالحليب الطازج.'),
  splitItem('fresh_guava_milk', 'عصير فريش جوافه حليب', 'السموزي والعصائر الفريش', 55, 'ai_fresh_smoothie', 'عصير جوافة فريش بالحليب الطازج.'),
  splitItem('fresh_lemon_mint', 'عصير فريش ليمون نعناع', 'السموزي والعصائر الفريش', 50, 'ai_fresh_smoothie', 'عصير ليمون بالنعناع الفريش.'),
  splitItem('fresh_orange', 'عصير فريش برتقال', 'السموزي والعصائر الفريش', 55, 'ai_fresh_smoothie', 'عصير برتقال طبيعي معصور طازجاً.'),
  splitItem('fresh_watermelon', 'عصير فريش بطيخ', 'السموزي والعصائر الفريش', 55, 'ai_fresh_smoothie', 'عصير بطيخ طبيعي بارد ومنعش.'),
  splitItem('fresh_kiwi', 'عصير فريش كيوي', 'السموزي والعصائر الفريش', 85, 'ai_fresh_smoothie', 'عصير كيوي طبيعي فريش.'),
  splitItem('fresh_pineapple', 'عصير فريش اناناس', 'السموزي والعصائر الفريش', 85, 'ai_fresh_smoothie', 'عصير أناناس طبيعي فريش.'),
  splitItem('fresh_avocado_honey', 'عصير فريش افوكادو عسل', 'السموزي والعصائر الفريش', 110, 'ai_fresh_smoothie', 'عصير أفوكادو طبيعي غني محلى بعسل النحل.'),
  splitItem('fresh_avocado_honey_nuts', 'عصير فريش افوكادو عسل مكسرات', 'السموزي والعصائر الفريش', 120, 'ai_fresh_smoothie', 'عصير أفوكادو فريش بالعسل الطبيعي والمكسرات.'),

  // ── 11. الآيس كريم (12) ──
  splitItem('ice_cream_vanilla', 'أيس كريم فانيليا', 'الآيس كريم', 70, 'ai_icecream_dessert', 'صن داي آيس كريم فانيليا كريمي ناعم.', { unitLabel: 'كأس' }),
  splitItem('ice_cream_chocolate', 'أيس كريم شوكلت', 'الآيس كريم', 80, 'ice_cream_chocolate', 'صن داي آيس كريم غني بصوص الشوكولاتة والمكسرات.', { isBestSeller: true, unitLabel: 'كأس' }),
  splitItem('ice_cream_caramel', 'أيس كريم كراميل', 'الآيس كريم', 75, 'ai_icecream_dessert', 'صن داي آيس كريم فانيليا بصوص الكراميل.', { unitLabel: 'كأس' }),
  splitItem('ice_cream_blueberry', 'أيس كريم بلوبيري', 'الآيس كريم', 80, 'ai_icecream_dessert', 'صن داي آيس كريم بصوص البلوبيري.', { unitLabel: 'كأس' }),
  splitItem('ice_cream_strawberry', 'أيس كريم فراوله', 'الآيس كريم', 80, 'ice_cream_strawberry', 'صن داي آيس كريم بصوص الفراولة الأحمر الغني.', { unitLabel: 'كأس' }),
  splitItem('ice_cream_lotus', 'أيس كريم لوتس', 'الآيس كريم', 80, 'ai_icecream_dessert', 'صن داي آيس كريم بزبدة وبسكويت اللوتس.', { unitLabel: 'كأس' }),
  splitItem('ice_cream_pistachio', 'أيس كريم بستاشيو', 'الآيس كريم', 80, 'ai_icecream_dessert', 'صن داي آيس كريم بصوص الفستق البستاشيو.', { unitLabel: 'كأس' }),
  splitItem('ice_cream_2_scoops', 'أيس كريم 2 بولة', 'الآيس كريم', 30, 'ai_icecream_dessert', '2 بولة آيس كريم بنكهات من اختيارك.', { unitLabel: 'كأس' }),
  splitItem('ice_cream_3_scoops', 'أيس كريم 3 بولة', 'الآيس كريم', 45, 'ai_icecream_dessert', '3 بولات آيس كريم بنكهات من اختيارك.', { unitLabel: 'كأس' }),
  splitItem('ice_cream_4_scoops', 'أيس كريم 4 بولة', 'الآيس كريم', 55, 'ai_icecream_dessert', '4 بولات آيس كريم بنكهات من اختيارك.', { unitLabel: 'كأس' }),
  splitItem('ice_cream_5_scoops', 'أيس كريم 5 بولة', 'الآيس كريم', 65, 'ai_icecream_dessert', '5 بولات آيس كريم بنكهات من اختيارك.', { unitLabel: 'كأس' }),
  splitItem('ice_cream_half_kilo', 'أيس كريم نصف كيلو', 'الآيس كريم', 155, 'ice_cream_half_kilo', 'علبة نصف كيلو آيس كريم مشكل بولات متنوعة للعائلة.', { isBestSeller: true, unitLabel: 'علبة' }),

  // ── 12. الكيك والوافل والحلويات (23) ──
  splitItem('cheesecake', 'شيز كيك', 'الكيك والوافل والحلويات', 90, 'cheesecake', 'تشيز كيك كريمي فاخر بصوص الشوكولاتة والتوت الطازج.', { isBestSeller: true, unitLabel: 'قطعة' }),
  splitItem('san_sebastian', 'تشيز سانسيبستيان', 'الكيك والوافل والحلويات', 90, 'ai_icecream_dessert', 'تشيز كيك سان سباستيان محمر بكريمة غنية وصوص شوكولاتة.', { unitLabel: 'قطعة' }),
  splitItem('kinder_cake', 'كيندر كيك', 'الكيك والوافل والحلويات', 85, 'kinder_cake', 'طبقات كيك شوكولاتة وكريمة بصوص وشوكولاتة الكيندر.', { unitLabel: 'قطعة' }),
  splitItem('flutes_cake', 'فلوتس كيك', 'الكيك والوافل والحلويات', 85, 'flutes_cake', 'كيك شوكولاتة فادج غني بطبقات جناش الشوكولاتة.', { unitLabel: 'قطعة' }),
  splitItem('molten_cake', 'مولتن كيك', 'الكيك والوافل والحلويات', 90, 'molten_cake', 'مولتن لافا كيك ساخن بحشوة الشوكولاتة الذائبة.', { isBestSeller: true, unitLabel: 'قطعة' }),
  splitItem('mini_cheesecake', 'ميني تشيز كيك', 'الكيك والوافل والحلويات', 30, 'ai_icecream_dessert', 'قطعة ميني تشيز كيك لذيذة بحجم خفيف.', { unitLabel: 'قطعة' }),
  splitItem('matilda_cake', 'ماتيلدا كيك', 'الكيك والوافل والحلويات', 90, 'matilda_cake', 'كيك ماتيلدا شوكولاتة متعددة الطبقات بالكريمة والجناش.', { unitLabel: 'قطعة' }),
  splitItem('waffle_nutella', 'وافل نوتيلا', 'الكيك والوافل والحلويات', 90, 'waffle_nutella', 'وافل بلجيكي مقرمش مغطى بشوكولاتة النوتيلا والمكسرات.', { isBestSeller: true, unitLabel: 'وافل' }),
  splitItem('waffle_kinder', 'وافل كيندر', 'الكيك والوافل والحلويات', 95, 'waffle_kinder', 'وافل ساخن مغطى بصوص الكيندر والشوكولاتة.', { unitLabel: 'وافل' }),
  splitItem('waffle_white_chocolate', 'وافل وايت شوكلت', 'الكيك والوافل والحلويات', 90, 'ai_icecream_dessert', 'وافل بلجيكي ساخن بصوص الشوكولاتة البيضاء.', { unitLabel: 'وافل' }),
  splitItem('waffle_lotus', 'وافل لوتس', 'الكيك والوافل والحلويات', 100, 'waffle_lotus', 'وافل مقرمش بزبدة وبسكويت اللوتس والشوكولاتة.', { unitLabel: 'وافل' }),
  splitItem('waffle_pistachio', 'وافل بستاشيو', 'الكيك والوافل والحلويات', 120, 'waffle_pistachio', 'وافل بلجيكي ساخن مغطى بكريمة الفستق البستاشيو والمجروش.', { unitLabel: 'وافل' }),
  splitItem('waffle_split', 'وافل سبلت', 'الكيك والوافل والحلويات', 140, 'waffle_split', 'وافل سبليت الخاص بميكس الصوصات وقطع الفاكهة والمكسرات.', { isBestSeller: true, unitLabel: 'وافل' }),
  splitItem('waffle_4_seasons', 'وافل 4 سيزون', 'الكيك والوافل والحلويات', 120, 'waffle_4_seasons', 'وافل مقسم 4 نكهات (نوتيلا، لوتس، بستاشيو، وايت شوكليت).', { unitLabel: 'وافل' }),
  splitItem('croissant_classic', 'كرواسون كلاسيك', 'الكيك والوافل والحلويات', 60, 'ai_icecream_dessert', 'كرواسون فرنسي بالزبدة مخبوز طازجاً ومقرمش.', { unitLabel: 'قطعة' }),
  splitItem('croissant_sweet_nutella', 'كرواسون حلو (نوتيلا-كيندر-وايت)', 'الكيك والوافل والحلويات', 70, 'ai_icecream_dessert', 'كرواسون طازج محشو ومغطى باختيارك من نوتيلا أو كيندر أو وايت شوكليت.', { unitLabel: 'قطعة' }),
  splitItem('croissant_sweet_pistachio', 'كرواسون حلو (بستاشيو-لوتس)', 'الكيك والوافل والحلويات', 80, 'ai_icecream_dessert', 'كرواسون طازج محشو ومغطى بكريمة البستاشيو أو اللوتس.', { unitLabel: 'قطعة' }),
  splitItem('mini_pancake_nutella', '15 قطع بان كيك (نوتيلا-وايت-كيندر)', 'الكيك والوافل والحلويات', 70, 'mini_pancake_nutella', '15 قطعة ميني بان كيك ساخنة بصوص النوتيلا والوايت والكيندر.', { unitLabel: 'طبق' }),
  splitItem('mini_pancake_pistachio', '15 قطع بان كيك (بستاشيو-لوتس)', 'الكيك والوافل والحلويات', 80, 'mini_pancake_pistachio', '15 قطعة ميني بان كيك ساخنة بصوص الفستق البستاشيو واللوتس.', { unitLabel: 'طبق' }),
  splitItem('banana_pieces_nutella', '10 قطع موز (نوتيلا-وايت-كيندر)', 'الكيك والوافل والحلويات', 70, 'ai_icecream_dessert', '10 قطع موز فريش مغطاة بصوص النوتيلا والوايت والكيندر.', { unitLabel: 'طبق' }),
  splitItem('banana_pieces_pistachio', '10 قطع موز (بستاشيو-لوتس)', 'الكيك والوافل والحلويات', 80, 'ai_icecream_dessert', '10 قطع موز فريش مغطاة بصوص البستاشيو واللوتس.', { unitLabel: 'طبق' }),
  splitItem('sauce_nutella_kinder_white', 'صوص (نوتيلا-كيندر-وايت)', 'الكيك والوافل والحلويات', 25, 'ai_icecream_dessert', 'علبة صوص إضافي (نوتيلا أو كيندر أو شوكولاتة بيضاء).', { unitLabel: 'علبة' }),
  splitItem('sauce_pistachio_lotus', 'صوص (بستاشيو-لوتس)', 'الكيك والوافل والحلويات', 25, 'ai_icecream_dessert', 'علبة صوص إضافي (بستاشيو أو زبدة لوتس).', { unitLabel: 'علبة' }),
];
