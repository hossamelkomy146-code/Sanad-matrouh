import { SeedProductEntry } from '../baseSeedProducts';

const AH_MERCHANT_ID = 'matrouh-rest-abu-hamama';
const AH_MERCHANT_NAME = 'أبو حمامة';

function ahItem(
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
    id: `ah_${slug}`,
    name,
    description,
    category: 'restaurants_cafes',
    menuCategory,
    merchantId: AH_MERCHANT_ID,
    merchantShopName: AH_MERCHANT_NAME,
    basePrice,
    costPrice: Math.round(basePrice * 0.72),
    stock: 80,
    unitLabel: options?.unitLabel ?? 'سندوتش',
    imageUrl: `/assets/menus/abu-hamama/${imageFile}`,
    isBestSeller: Boolean(options?.isBestSeller),
    isOnOffer: false,
    active: true,
    soldCount: options?.isBestSeller ? 92 : 30,
  };
}

/**
 * Complete menu for أبو حمامة (شارع مسجد السنترال، مرسى مطروح) — 64 items across 6 sections.
 */
export const ABU_HAMAMA_MENU_PRODUCTS: SeedProductEntry[] = [
  // ── سندوتشات طعمية (12) ──
  ahItem(
    'sub_taameya_plain',
    'سندوتش طعمية',
    'سندوتشات طعمية',
    10,
    'sub-taameya-plain.webp',
    'طعمية مصرية ساخنة مقرمشة مع سلطة خضراء وطحينة في عيش بلدي طازج.',
    { isBestSeller: true }
  ),
  ahItem(
    'sub_taameya_stuffed',
    'سندوتش طعمية محشية',
    'سندوتشات طعمية',
    15,
    'sub-taameya-stuffed.webp',
    'سندوتش طعمية محشية بالخلطة الحارة والشطة والطماطم والطحينة.'
  ),
  ahItem(
    'sub_taameya_mix',
    'سندوتش طعمية ميكس',
    'سندوتشات طعمية',
    20,
    'sub-taameya-mix.webp',
    'توليفة مشبعة من الطعمية المقرمشة والبطاطس الصوابع والجبنة والسلطة والطحينة.',
    { isBestSeller: true }
  ),
  ahItem(
    'sub_taameya_kiri',
    'سندوتش طعمية كيري',
    'سندوتشات طعمية',
    20,
    'sub-taameya-kiri.webp',
    'طعمية محشوة جبنة كيري كريمي سايحة مع خس وطماطم ومخلل في عيش بلدي.'
  ),
  ahItem(
    'sub_taameya_eggs',
    'سندوتش طعمية بالبيض',
    'سندوتشات طعمية',
    25,
    'sub-taameya-eggs.webp',
    'سندوتش طعمية محشية بالبيض المسلوق المتبل مع سلطة خضراء وطحينة.'
  ),
  ahItem(
    'sub_taameya_cheddar',
    'سندوتش طعمية بالشيدر',
    'سندوتشات طعمية',
    25,
    'sub-taameya-cheddar.webp',
    'طعمية ساخنة محشوة جبنة شيدر ذائبة مع سلطة طازجة وطحينة.'
  ),
  ahItem(
    'sub_taameya_roumi',
    'سندوتش طعمية بالرومي',
    'سندوتشات طعمية',
    25,
    'sub-taameya-roumi.webp',
    'طعمية مقرمشة محشوة جبنة رومي قديمة سايحة مع خضار طازج.'
  ),
  ahItem(
    'sub_taameya_mix_cheese',
    'سندوتش طعمية مشكل جبن',
    'سندوتشات طعمية',
    30,
    'sub-taameya-mix-cheese.webp',
    'طعمية محشوة بميكس شيدر وموتزاريلا وكيري ورومي سايحة في عيش بلدي ساخن.',
    { isBestSeller: true }
  ),
  ahItem(
    'sub_taameya_mozzarella',
    'سندوتش طعمية بالموتزريلا',
    'سندوتشات طعمية',
    30,
    'sub-taameya-mozzarella.webp',
    'طعمية مقرمشة بحشوة جبنة موتزاريلا مطاطية سايحة مع خضار وطحينة.'
  ),
  ahItem(
    'sub_taameya_pastrami',
    'سندوتش طعمية بسطرمة',
    'سندوتشات طعمية',
    30,
    'sub-taameya-pastrami.webp',
    'سندوتش طعمية محشوة شرائح بسطرمة بلدي مع خضار طازج وطحينة.'
  ),
  ahItem(
    'sub_taameya_kiri_pastrami',
    'سندوتش طعمية كيري بسطرمة',
    'سندوتشات طعمية',
    35,
    'sub-taameya-kiri-pastrami.webp',
    'أفخم سندوتش طعمية محشوة جبنة كيري وبسطرمة بلدي مع الخس والطماطم.'
  ),
  ahItem(
    'sub_taameya_sausage',
    'سندوتش طعمية سجق',
    'سندوتشات طعمية',
    35,
    'sub-taameya-sausage.webp',
    'سندوتش طعمية مقرمشة مع قطع السجق البلدي المتبل والسلطة والطحينة.',
    { isBestSeller: true }
  ),

  // ── سندوتشات فول وبطاطس (11) ──
  ahItem(
    'sub_foul_plain',
    'سندوتش فول',
    'سندوتشات فول وبطاطس',
    10,
    'sub-foul-plain.webp',
    'فول مدمس ساخن بالتتبيلة المصرية والكمون والليمون في عيش بلدي طازج.',
    { isBestSeller: true }
  ),
  ahItem(
    'sub_foul_flax_oil',
    'سندوتش فول بالزيت الحار',
    'سندوتشات فول وبطاطس',
    15,
    'sub-foul-flax-oil.webp',
    'فول مدمس أصلي بالزيت الحار والطحينة والليمون والكمون.'
  ),
  ahItem(
    'sub_foul_butter',
    'سندوتش فول بالزبدة',
    'سندوتشات فول وبطاطس',
    15,
    'sub-foul-butter.webp',
    'فول مدمس ساخن مخدوم بالزبدة البلدي الفلاحي والتوابل.'
  ),
  ahItem(
    'sub_foul_eggs',
    'سندوتش فول بالبيض',
    'سندوتشات فول وبطاطس',
    20,
    'sub-foul-eggs.webp',
    'سندوتش فول مدمس غني بالبيض المسلوق والكمون والطحينة.'
  ),
  ahItem(
    'sub_foul_sausage',
    'سندوتش فول سجق',
    'سندوتشات فول وبطاطس',
    35,
    'sub-foul-sausage.webp',
    'فول مدمس بالصلصة وقطع السجق الشرقي المشوح في عيش بلدي ساخن.'
  ),
  ahItem(
    'sub_fries_baladi',
    'سندوتش بطاطس صوابع',
    'سندوتشات فول وبطاطس',
    17,
    'sub-fries-baladi.webp',
    'بطاطس محمرة مقرمشة مع سلطة خضراء وطحينة في عيش بلدي طازج.'
  ),
  ahItem(
    'sub_fries_fino',
    'سندوتش بطاطس صوابع فينو',
    'سندوتشات فول وبطاطس',
    20,
    'sub-fries-fino.webp',
    'بطاطس صوابع ذهبية مقرمشة مع خضار طازج وصوص في خبز فينو طري.'
  ),
  ahItem(
    'sub_fries_ketchup_mayo',
    'بطاطس كاتشب ومايونيز',
    'سندوتشات فول وبطاطس',
    20,
    'sub-fries-ketchup-mayo.webp',
    'سندوتش بطاطس مقرمشة غارقة في الكاتشب والمايونيز والخضار الطازج.'
  ),
  ahItem(
    'sub_fries_baba_ghanoush',
    'سندوتش بطاطس بابا غنوج',
    'سندوتشات فول وبطاطس',
    25,
    'sub-fries-baba-ghanoush.webp',
    'بطاطس صوابع ساخنة مع سلطة بابا غنوج المدخنة والخضار الطازج.',
    { isBestSeller: true }
  ),
  ahItem(
    'sub_fries_moussaka',
    'سندوتش بطاطس مسقعة',
    'سندوتشات فول وبطاطس',
    25,
    'sub-fries-moussaka.webp',
    'ميكس شعبي أصيل: بطاطس محمرة مقرمشة مع مسقعة بالباذنجان والصلصة.'
  ),
  ahItem(
    'sub_fries_cheese',
    'سندوتش بطاطس جبنة',
    'سندوتشات فول وبطاطس',
    30,
    'sub-fries-cheese.webp',
    'بطاطس صوابع ذهبية مغطاة بصوص الجبنة الشيدر السايحة والخضار.'
  ),

  // ── سندوتشات بيض وكبدة وسجق (8) ──
  ahItem(
    'sub_boiled_eggs',
    'سندوتش بيض مسلوق',
    'سندوتشات بيض وكبدة وسجق',
    15,
    'sub-boiled-eggs.webp',
    'شرائح بيض مسلوق طازج برشة ملح وفلفل وكمون في عيش بلدي.'
  ),
  ahItem(
    'sub_cheese_tomato',
    'سندوتش جبنة طماطم',
    'سندوتشات بيض وكبدة وسجق',
    15,
    'sub-cheese-tomato.webp',
    'جبنة بيضاء كريمي مخلوطة بقطع الطماطم والفلفل والزيت في عيش بلدي.'
  ),
  ahItem(
    'sub_fried_eggs',
    'سندوتش بيض مدحرج',
    'سندوتشات بيض وكبدة وسجق',
    17,
    'sub-fried-eggs.webp',
    'بيض مقلي بالسمنة البلدي في عيش بلدي ساخن.'
  ),
  ahItem(
    'sub_omelette',
    'سندوتش بيض امليت',
    'سندوتشات بيض وكبدة وسجق',
    20,
    'sub-omelette.webp',
    'قرص بيض أومليت هش وساخن متبل بالملح والفلفل الأسود في عيش بلدي.'
  ),
  ahItem(
    'sub_shakshuka',
    'سندوتش بيض شكشوكة',
    'سندوتشات بيض وكبدة وسجق',
    20,
    'sub-shakshuka.webp',
    'بيض شكشوكة بالطماطم والفلفل والبصل والتوابل المصرية.'
  ),
  ahItem(
    'sub_eggs_pastrami',
    'سندوتش بيض بسطرمة',
    'سندوتشات بيض وكبدة وسجق',
    30,
    'sub-eggs-pastrami.webp',
    'بيض مقلي بالسمنة البلدي مع شرائح البسطرمة البلدي الفاخرة.',
    { isBestSeller: true }
  ),
  ahItem(
    'sub_liver',
    'سندوتش كبدة',
    'سندوتشات بيض وكبدة وسجق',
    40,
    'sub-liver.webp',
    'كبدة إسكندراني طازجة بالثوم والفلفل والكمون والليمون في عيش فينو ساخن.',
    { isBestSeller: true }
  ),
  ahItem(
    'sub_sausage',
    'سندوتش سجق',
    'سندوتشات بيض وكبدة وسجق',
    40,
    'sub-sausage.webp',
    'سجق بلدي مشوح بالخلطة والطماطم والفلفل في خبز فينو طازج.',
    { isBestSeller: true }
  ),

  // ── طعمية بالقطعة ومحشية (11) ──
  ahItem(
    'taameya_small',
    'طعمية صغيرة',
    'طعمية بالقطعة ومحشية',
    2,
    'taameya-small.webp',
    'قرص طعمية مصري صغير مقلي ساخن ومقرمش.',
    { unitLabel: 'قرص' }
  ),
  ahItem(
    'taameya_large_sesame',
    'طعمية كبيرة بالسمسم',
    'طعمية بالقطعة ومحشية',
    5,
    'taameya-large-sesame.webp',
    'قرص طعمية كبير مغطى بالسمسم المحمص والكزبرة.',
    { isBestSeller: true, unitLabel: 'قرص' }
  ),
  ahItem(
    'taameya_large_stuffed',
    'طعمية كبيرة محشية',
    'طعمية بالقطعة ومحشية',
    7,
    'taameya-large-stuffed.webp',
    'قرص طعمية كبير بالسمسم محشو بخلطة الشطة والطماطم والبصل الحارة.',
    { unitLabel: 'قرص' }
  ),
  ahItem(
    'taameya_kiri',
    'طعمية كيري',
    'طعمية بالقطعة ومحشية',
    15,
    'taameya-kiri.webp',
    'قرص طعمية كبير بالسمسم محشو جبنة كيري كريمي سايحة.',
    { unitLabel: 'قرص' }
  ),
  ahItem(
    'taameya_cheddar',
    'طعمية شيدر',
    'طعمية بالقطعة ومحشية',
    15,
    'taameya-cheddar.webp',
    'طعمية مقرمشة بالسمسم محشوة جبنة شيدر ذائبة.',
    { unitLabel: 'قرص' }
  ),
  ahItem(
    'taameya_mozzarella',
    'طعمية موتزريلا',
    'طعمية بالقطعة ومحشية',
    15,
    'taameya-mozzarella.webp',
    'طعمية كبيرة بالسمسم محشوة جبنة موتزاريلا سايحة ومطاطية.',
    { unitLabel: 'قرص' }
  ),
  ahItem(
    'taameya_roumi',
    'طعمية رومي',
    'طعمية بالقطعة ومحشية',
    15,
    'taameya-roumi.webp',
    'طعمية كبيرة بالسمسم محشوة جبنة رومي قديمة سايحة.',
    { unitLabel: 'قرص' }
  ),
  ahItem(
    'taameya_eggs',
    'طعمية بالبيض',
    'طعمية بالقطعة ومحشية',
    15,
    'taameya-eggs.webp',
    'قرص طعمية كبير بالسمسم محشو بيض متبل ساخن.',
    { unitLabel: 'قرص' }
  ),
  ahItem(
    'taameya_pastrami',
    'طعمية بسطرمة',
    'طعمية بالقطعة ومحشية',
    15,
    'taameya-pastrami.webp',
    'طعمية مقرمشة بالسمسم محشوة قطع بسطرمة بلدي.',
    { unitLabel: 'قرص' }
  ),
  ahItem(
    'taameya_mix_cheese',
    'طعمية مشكل جبن',
    'طعمية بالقطعة ومحشية',
    20,
    'taameya-mix-cheese.webp',
    'قرص طعمية فاخر بالسمسم محشو بميكس الشيدر والموتزاريلا والكيري السايحة.',
    { isBestSeller: true, unitLabel: 'قرص' }
  ),
  ahItem(
    'taameya_kiri_pastrami',
    'طعمية كيري بسطرمة',
    'طعمية بالقطعة ومحشية',
    20,
    'taameya-kiri-pastrami.webp',
    'قرص طعمية كبير محشو جبنة كيري كريمي وبسطرمة بلدي.',
    { unitLabel: 'قرص' }
  ),

  // ── أطباق فول وبيض وكبدة (10) ──
  ahItem(
    'plate_foul_flax_tahini',
    'طبق فول زيت حار وطحينة',
    'أطباق فول وبيض وكبدة',
    25,
    'plate-foul-flax-tahini.webp',
    'طبق فول مدمس ساخن بالزيت الحار والطحينة والكمون والليمون.',
    { isBestSeller: true, unitLabel: 'طبق' }
  ),
  ahItem(
    'plate_foul_tomato_sauce',
    'طبق فول بالصلصة',
    'أطباق فول وبيض وكبدة',
    30,
    'plate-foul-tomato-sauce.webp',
    'طبق فول مدمس مطهو بصلصة الطماطم المتبلة والثوم والكمون.',
    { unitLabel: 'طبق' }
  ),
  ahItem(
    'plate_foul_eggs',
    'طبق فول بالبيض',
    'أطباق فول وبيض وكبدة',
    30,
    'plate-foul-eggs.webp',
    'طبق فول مدمس غني بشرائح البيض المسلوق والتوابل.',
    { unitLabel: 'طبق' }
  ),
  ahItem(
    'plate_omelette',
    'بيض امليت',
    'أطباق فول وبيض وكبدة',
    30,
    'plate-omelette.webp',
    'طبق بيض أومليت ساخن ومخفوق بالسمنة والتوابل.',
    { unitLabel: 'طبق' }
  ),
  ahItem(
    'plate_shakshuka',
    'شكشوكة',
    'أطباق فول وبيض وكبدة',
    30,
    'plate-shakshuka.webp',
    'طبق شكشوكة مصري بالبيض العيون وصلصة الطماطم والفلفل الحار.',
    { isBestSeller: true, unitLabel: 'طبق' }
  ),
  ahItem(
    'plate_foul_baladi_ghee',
    'طبق فول بالسمنة البلدي',
    'أطباق فول وبيض وكبدة',
    35,
    'plate-foul-baladi-ghee.webp',
    'طبق فول مدمس مخدوم بالسمنة البلدي الفلاحي والكمون.',
    { isBestSeller: true, unitLabel: 'طبق' }
  ),
  ahItem(
    'plate_foul_sausage',
    'طبق فول بالسجق',
    'أطباق فول وبيض وكبدة',
    50,
    'plate-foul-sausage.webp',
    'طبق فول مدمس غني بقطع السجق البلدي المتبل والصلصة.',
    { unitLabel: 'طبق' }
  ),
  ahItem(
    'plate_eggs_pastrami',
    'بيض بسطرمة',
    'أطباق فول وبيض وكبدة',
    50,
    'plate-eggs-pastrami.webp',
    'طبق بيض بالسمنة البلدي مع شرائح البسطرمة البلدي الفاخرة.',
    { isBestSeller: true, unitLabel: 'طبق' }
  ),
  ahItem(
    'plate_liver',
    'كبدة',
    'أطباق فول وبيض وكبدة',
    80,
    'plate-liver.webp',
    'طبق كبدة إسكندراني ساخنة بالثوم والفلفل الأخضر والكمون.',
    { unitLabel: 'طبق' }
  ),
  ahItem(
    'plate_sausage_khalta',
    'سجق خلطة',
    'أطباق فول وبيض وكبدة',
    80,
    'plate-sausage-khalta.webp',
    'طبق سجق بلدي مطهو بخلطة الطماطم والفلفل والبصل والتوابل.',
    { unitLabel: 'طبق' }
  ),

  // ── سلطات ومقبلات ومشروبات (12) ──
  ahItem(
    'drink_water_small',
    'مياة صغيرة',
    'سلطات ومقبلات ومشروبات',
    10,
    'drink-water-small.webp',
    'زجاجة مياه معدنية طبيعية باردة حجم صغير.',
    { unitLabel: 'زجاجة' }
  ),
  ahItem(
    'side_halal_whiskey',
    'ويسكي حلال',
    'سلطات ومقبلات ومشروبات',
    15,
    'side-halal-whiskey.webp',
    'ماء السلطة البلدي المتبلة بالكمون والليمون والشطة والخضار الطازج.',
    { unitLabel: 'كوب' }
  ),
  ahItem(
    'side_salad',
    'سلطة',
    'سلطات ومقبلات ومشروبات',
    15,
    'side-salad.webp',
    'سلطة خضراء بلدي طازجة من الطماطم والخيار والخس والفلفل.',
    { unitLabel: 'علبة' }
  ),
  ahItem(
    'side_tahini',
    'طحينة',
    'سلطات ومقبلات ومشروبات',
    15,
    'side-tahini.webp',
    'علبة سلطة طحينة بيضاء كريمي بالخل والثوم والكمون.',
    { unitLabel: 'علبة' }
  ),
  ahItem(
    'side_pickles',
    'مخلل',
    'سلطات ومقبلات ومشروبات',
    15,
    'side-pickles.webp',
    'مخلل مشكل بلدي طازج (لفت، خيار، جزر، فلفل).',
    { unitLabel: 'علبة' }
  ),
  ahItem(
    'side_cheese_tomato',
    'جبنة بالطماطم',
    'سلطات ومقبلات ومشروبات',
    25,
    'side-cheese-tomato.webp',
    'طبق جبنة بيضاء بلدي بالطماطم المقطعة والفلفل وزيت الزيتون.',
    { unitLabel: 'طبق' }
  ),
  ahItem(
    'side_baba_ghanoush',
    'بابا غنوج',
    'سلطات ومقبلات ومشروبات',
    25,
    'side-baba-ghanoush.webp',
    'طبق بابا غنوج باذنجان مشوي بالطحينة والليمون والزيت.',
    { unitLabel: 'طبق' }
  ),
  ahItem(
    'side_eggplant',
    'بتنجان',
    'سلطات ومقبلات ومشروبات',
    25,
    'side-eggplant.webp',
    'طبق باذنجان مقلي متبل بالدقة والثوم والخل والفلفل الحار.',
    { unitLabel: 'طبق' }
  ),
  ahItem(
    'drink_can',
    'كنز',
    'سلطات ومقبلات ومشروبات',
    25,
    'drink-can.webp',
    'مشروب غازي كانز مثلج ومنعش.',
    { unitLabel: 'كانز' }
  ),
  ahItem(
    'side_moussaka',
    'مسقعة',
    'سلطات ومقبلات ومشروبات',
    30,
    'side-moussaka.webp',
    'طبق مسقعة بلدي بالباذنجان والفلفل والبطاطس وصلصة الطماطم المتبلة.',
    { isBestSeller: true, unitLabel: 'طبق' }
  ),
  ahItem(
    'side_fries_packet',
    'باكيت بطاطس',
    'سلطات ومقبلات ومشروبات',
    30,
    'side-fries-packet.webp',
    'باكيت بطاطس صوابع مقلية ذهبية ومقرمشة ساخنة.',
    { unitLabel: 'باكيت' }
  ),
  ahItem(
    'side_fries_cheese_packet',
    'باكيت بطاطس جبنة',
    'سلطات ومقبلات ومشروبات',
    50,
    'side-fries-cheese-packet.webp',
    'باكيت بطاطس مقرمشة مغطاة بصوص الجبنة الشيدر السايحة.',
    { unitLabel: 'باكيت' }
  ),
];
