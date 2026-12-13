import { SeedProductEntry } from '../baseSeedProducts';

const PP_MERCHANT_ID = 'matrouh-rest-pasta-ps';
const PP_MERCHANT_NAME = 'PASTA PS';

function ppItem(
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
    id: `pp_${slug}`,
    name,
    description,
    category: 'restaurants_cafes',
    menuCategory,
    merchantId: PP_MERCHANT_ID,
    merchantShopName: PP_MERCHANT_NAME,
    basePrice,
    ...(options?.compareAtBasePrice ? { compareAtBasePrice: options.compareAtBasePrice } : {}),
    costPrice: Math.round(basePrice * 0.74),
    stock: 50,
    unitLabel: options?.unitLabel ?? 'طبق',
    imageUrl: `/assets/menus/pasta-ps/${imageFile}`,
    isBestSeller: Boolean(options?.isBestSeller),
    isOnOffer: Boolean(options?.isOnOffer),
    active: true,
    soldCount: options?.isOnOffer ? 112 : options?.isBestSeller ? 78 : 26,
  };
}

/**
 * Complete menu for PASTA PS (مرسى مطروح) — 107 items across 11 sections,
 * including 4 active promotional offers redesigned cleanly for Sanad.
 */
export const PASTA_PS_MENU_PRODUCTS: SeedProductEntry[] = [
  // ── عروض باستا بي إس (4) ──
  ppItem(
    'offer_summer_chicken_box',
    'summer chicken box',
    'عروض باستا بي إس',
    190,
    'offer-summer-chicken-box.webp',
    'عرض الصيف المميز بخصم 30 جنيه: بوكس متكامل يضم صدور دجاج مشوية بالأعشاب مع مكرونة بصوص الشيدر وسلطة سيزر طازجة وصوصات.',
    { isBestSeller: true, isOnOffer: true, compareAtBasePrice: 220, unitLabel: 'بوكس عرض' }
  ),
  ppItem(
    'offer_sweet_sour_noodles',
    'سويت أند ساور تشيكن نودلز',
    'عروض باستا بي إس',
    190,
    'offer-sweet-sour-noodles.webp',
    'عرض خاص بخصم 30 جنيه: نودلز آسيوية مقلبة على النار مع قطع الدجاج المقرمش بصوص السويت أند ساور والفلفل الألوان والسمسم.',
    { isBestSeller: true, isOnOffer: true, compareAtBasePrice: 220, unitLabel: 'طبق عرض' }
  ),
  ppItem(
    'offer_garlic_chinese_noodles',
    'جارلك شاينيز تشيكن نودلز',
    'عروض باستا بي إس',
    190,
    'offer-garlic-chinese-noodles.webp',
    'عرض خاص بخصم 30 جنيه: نودلز صيني غنية بنكهة الثوم المشوي والصويا صوص مع شرائح الدجاج الطرية والبصل الأخضر والسمسم.',
    { isBestSeller: true, isOnOffer: true, compareAtBasePrice: 220, unitLabel: 'طبق عرض' }
  ),
  ppItem(
    'offer_meatball_pasta',
    'باستا كرات اللحم البلدي',
    'عروض باستا بي إس',
    170,
    'offer-meatball-pasta.webp',
    'عرض خاص بخصم 30 جنيه: مكرونة إيطالية بصوص الطماطم المارينارا الغني تعلوها كرات اللحم البلدي المتبلة ورشة جبنة بارميزان.',
    { isBestSeller: true, isOnOffer: true, compareAtBasePrice: 200, unitLabel: 'طبق عرض' }
  ),

  // ── باستا وايت صوص (10) ──
  ppItem(
    'pasta_alfredo_medium',
    'الفريدو باستا وسط',
    'باستا وايت صوص',
    90,
    'pasta-alfredo-medium.webp',
    'مكرونة فيتوتشيني إيطالية غارقة في صوص الألفريدو الكريمي الغني بالجبنة والزبدة - حجم وسط.'
  ),
  ppItem(
    'pasta_grilled_chicken_fettuccine',
    'جريلد تشيكن فيتوتشيني',
    'باستا وايت صوص',
    150,
    'pasta-grilled-chicken-fettuccine.webp',
    'فيتوتشيني بالوايت صوص الكريمي تعلوها شرائح الدجاج المشوي المتبل على الجريل.',
    { isBestSeller: true }
  ),
  ppItem(
    'pasta_chicken_alfredo_large',
    'تشيكن الفريدو باستا لارج',
    'باستا وايت صوص',
    170,
    'pasta-chicken-alfredo-large.webp',
    'حجم كبير من باستا الألفريدو الكريمية مع قطع الدجاج المشوي والمشروم والفلفل الألوان.'
  ),
  ppItem(
    'pasta_crispy_chicken_fettuccine',
    'كرسبي تشيكن فيتوتشيني باستا',
    'باستا وايت صوص',
    180,
    'pasta-crispy-chicken-fettuccine.webp',
    'باستا فيتوتشيني بصوص الألفريدو الغني مع قطع الدجاج الكرسبي الذهبي المقرمش.',
    { isBestSeller: true }
  ),
  ppItem(
    'pasta_extra_grilled_fettuccine',
    'اكسترا جريلد تشيكن فيتوتشيني',
    'باستا وايت صوص',
    180,
    'pasta-extra-grilled-fettuccine.webp',
    'فيتوتشيني وايت صوص مع كمية إضافية من صدور الدجاج المشوي المتبل.'
  ),
  ppItem(
    'pasta_mix_chicken_fettuccine',
    'ميكس تشيكن فيتوتشيني باستا',
    'باستا وايت صوص',
    200,
    'pasta-mix-chicken-fettuccine.webp',
    'توليفة مميزة من الدجاج المشوي والدجاج الكرسبي المقرمش فوق باستا فيتوتشيني بالوايت صوص.'
  ),
  ppItem(
    'pasta_double_extra_grilled_fettuccine',
    'دبل اكسترا جريلد تشيكن فيتوتشيني',
    'باستا وايت صوص',
    220,
    'pasta-double-extra-grilled-fettuccine.webp',
    'طبق مشبع من الفيتوتشيني بالوايت صوص مع دبل إكسترا صدور دجاج مشوية.'
  ),
  ppItem(
    'pasta_triple_extra_grilled_fettuccine',
    'تربيل اكسترا جريلد تشيكن فيتوتشيني',
    'باستا وايت صوص',
    250,
    'pasta-triple-extra-grilled-fettuccine.webp',
    'أضخم وجبة بروتين: فيتوتشيني وايت صوص مع تريبل إكسترا دجاج مشوي طازج.'
  ),
  ppItem(
    'pasta_double_extra_crispy_fettuccine',
    'دبل اكسترا كرسبي تشيكن فيتوتشيني',
    'باستا وايت صوص',
    250,
    'pasta-double-extra-crispy-fettuccine.webp',
    'فيتوتشيني بالوايت صوص الكريمي مغطاة بدبل إكسترا قطع الدجاج الكرسبي المقرمش.'
  ),
  ppItem(
    'pasta_double_extra_mix_fettuccine',
    'دبل اكسترا ميكس تشيكن فيتوتشيني',
    'باستا وايت صوص',
    300,
    'pasta-double-extra-mix-fettuccine.webp',
    'الوجبة العائلية الفاخرة: فيتوتشيني وايت صوص مع دبل إكسترا ميكس مشوي وكرسبي.'
  ),

  // ── ماك أند تشيز (13) ──
  ppItem(
    'mac_medium',
    'ماك أند تشيز وسط',
    'ماك أند تشيز',
    90,
    'mac-medium.webp',
    'مكرونة ماك أند تشيز كلاسيكية غنية بصوص الجبنة الشيدر السايحة - حجم وسط.'
  ),
  ppItem(
    'mac_mushroom',
    'ماك أند تشيز مشروم',
    'ماك أند تشيز',
    120,
    'mac-mushroom.webp',
    'ماك أند تشيز بصوص الجبنة الشيدر الكريمي مع شرائح المشروم الطازج السوتيه.'
  ),
  ppItem(
    'mac_large',
    'ماك أند تشيز لارج',
    'ماك أند تشيز',
    130,
    'mac-large.webp',
    'حجم كبير مشبع من مكرونة ماك أند تشيز بصوص الجبنة الشيدر الذائبة.'
  ),
  ppItem(
    'mac_chili_jalapeno',
    'ماك أند تشيز تشيلي هالبينو',
    'ماك أند تشيز',
    130,
    'mac-chili-jalapeno.webp',
    'ماك أند تشيز بصوص الجبنة مع شرائح الهالبينو الحار ونكهة التشيلي القوية.'
  ),
  ppItem(
    'mac_crispy_chicken',
    'ماك أند تشيز تشيكن كرسبي',
    'ماك أند تشيز',
    150,
    'mac-crispy-chicken.webp',
    'ماك أند تشيز بصوص الشيدر الغني مع قطع الدجاج الكرسبي المقرمشة.',
    { isBestSeller: true }
  ),
  ppItem(
    'mac_grilled_chicken',
    'ماك أند تشيز جريلد تشيكن',
    'ماك أند تشيز',
    150,
    'mac-grilled-chicken.webp',
    'ماك أند تشيز بالجبنة الشيدر السايحة مع صدور الدجاج المشوية على الجريل.'
  ),
  ppItem(
    'mac_chicken_fajita',
    'ماك أند تشيز تشيكن فاهيتا',
    'ماك أند تشيز',
    150,
    'mac-chicken-fajita.webp',
    'ماك أند تشيز مع شرائح فاهيتا الدجاج المتبلة والفلفل الألوان والبصل المكرمل.'
  ),
  ppItem(
    'mac_sausage_large',
    'ماك أند تشيز سوسيس لارج',
    'ماك أند تشيز',
    170,
    'mac-sausage-large.webp',
    'حجم لارج من ماك أند تشيز بصوص الجبنة الشيدر مغطى بشرائح السوسيس المشوح.',
    { isBestSeller: true }
  ),
  ppItem(
    'mac_extra_grilled_chicken',
    'ماك أند تشيز اكسترا جريلد تشيكن',
    'ماك أند تشيز',
    180,
    'mac-extra-grilled-chicken.webp',
    'ماك أند تشيز بالجبنة مع حصة إضافية من صدور الدجاج المشوية.'
  ),
  ppItem(
    'mac_double_extra_grilled',
    'ماك أند تشيز دبل اكسترا جريلد تشيكن',
    'ماك أند تشيز',
    220,
    'mac-double-extra-grilled.webp',
    'ماك أند تشيز غنية بالشيدر مع دبل إكسترا دجاج مشوي.'
  ),
  ppItem(
    'mac_triple_extra_grilled',
    'ماك أند تشيز تربيل اكسترا جريلد تشيكن',
    'ماك أند تشيز',
    250,
    'mac-triple-extra-grilled.webp',
    'وجبة ضخمة من ماك أند تشيز مع تريبل إكسترا صدور دجاج مشوية.'
  ),
  ppItem(
    'mac_double_extra_chicken_crispy',
    'ماك أند تشيز دبل اكسترا تشيكن كرسبي',
    'ماك أند تشيز',
    250,
    'mac-double-extra-chicken-crispy.webp',
    'ماك أند تشيز بالشيدر مع دبل إكسترا قطع الدجاج الكرسبي الذهبي.'
  ),
  ppItem(
    'mac_double_extra_chicken_mix',
    'ماك أند تشيز دبل اكسترا تشيكن ميكس',
    'ماك أند تشيز',
    300,
    'mac-double-extra-chicken-mix.webp',
    'أضخم طبق ماك أند تشيز مع دبل إكسترا ميكس دجاج مشوي ودجاج كرسبي.'
  ),

  // ── طواجن وباستا فرن (6) ──
  ppItem(
    'baked_chicken_negresco',
    'تشيكن نجرسكو',
    'طواجن وباستا فرن',
    150,
    'baked-chicken-negresco.webp',
    'طاجن نجرسكو دجاج بالبشاميل الكريمي والزيتون والفلفل الألوان والموتزاريلا الذهبية في الفرن.',
    { isBestSeller: true, unitLabel: 'طاجن' }
  ),
  ppItem(
    'baked_bechamel_minced',
    'بشاميل المفروم',
    'طواجن وباستا فرن',
    180,
    'baked-bechamel-minced.webp',
    'مكرونة بشاميل كلاسيكية محشوة لحمة مفرومة بلدي متبلة ومخبوزة بوجه ذهبي غني.',
    { unitLabel: 'طاجن' }
  ),
  ppItem(
    'baked_cannelloni_chicken',
    'كانيلوني الفراخ',
    'طواجن وباستا فرن',
    180,
    'baked-cannelloni-chicken.webp',
    'رقائق كانيلوني إيطالية محشوة دجاج متبل ومغطاة بصوص البشاميل والجبنة الذائبة في الفرن.',
    { unitLabel: 'طاجن' }
  ),
  ppItem(
    'baked_cannelloni_baladi',
    'كانيلوني المفروم البلدي',
    'طواجن وباستا فرن',
    180,
    'baked-cannelloni-baladi.webp',
    'كانيلوني محشو لحمة مفرومة بلدي بالصلصة والبشاميل الكريمي والموتزاريلا المحمرة.',
    { unitLabel: 'طاجن' }
  ),
  ppItem(
    'baked_lasagna_chicken',
    'لازانيا الفراخ',
    'طواجن وباستا فرن',
    200,
    'baked-lasagna-chicken.webp',
    'طبقات لازانيا غنية بحشو الدجاج والوايت صوص والجبنة الموتزاريلا المخبوزة في الفرن.',
    { unitLabel: 'طاجن' }
  ),
  ppItem(
    'baked_lasagna_baladi',
    'لازانيا المفروم البلدي',
    'طواجن وباستا فرن',
    200,
    'baked-lasagna-baladi.webp',
    'طبقات لازانيا إيطالية أصلية بعصاج اللحم المفروم البلدي وصلصة الطماطم والبشاميل والجبنة.',
    { isBestSeller: true, unitLabel: 'طاجن' }
  ),

  // ── باستا ريد صوص (10) ──
  ppItem(
    'red_spaghetti_neapolitan',
    'اسباجتي نابوليتان',
    'باستا ريد صوص',
    80,
    'red-spaghetti-neapolitan.webp',
    'مكرونة اسباجتي بصوص الطماطم النابوليتان الإيطالي الغني بالأعشاب والريحان.'
  ),
  ppItem(
    'red_veggie_pasta',
    'فيجي باستا',
    'باستا ريد صوص',
    100,
    'red-veggie-pasta.webp',
    'باستا خفيفة مع تشكيلة خضار طازج وفلفل ألوان وزيتون بصوص طماطم متبل.'
  ),
  ppItem(
    'red_bolognese',
    'باستا بولونيز',
    'باستا ريد صوص',
    120,
    'red-bolognese.webp',
    'اسباجتي بصوص البولونيز الإيطالي الكلاسيكي مع اللحم المفروم المتبل.'
  ),
  ppItem(
    'red_kielbasa_chicken',
    'كيلباسا الفراخ',
    'باستا ريد صوص',
    150,
    'red-kielbasa-chicken.webp',
    'باستا بالصلصة الحمراء الغنية مع قطع الدجاج المتبلة والتوابل الخاصة.'
  ),
  ppItem(
    'red_kielbasa_sausage',
    'كيلباسا السوسيس',
    'باستا ريد صوص',
    150,
    'red-kielbasa-sausage.webp',
    'باستا بالصلصة الحمراء الإيطالية مع شرائح السوسيس المتبل والفلفل الألوان.'
  ),
  ppItem(
    'red_chicken_fettuccine',
    'ريد تشيكن فيتوتشيني',
    'باستا ريد صوص',
    150,
    'red-chicken-fettuccine.webp',
    'مكرونة فيتوتشيني بصوص الطماطم الأحمر الغني مع قطع الدجاج المشوي.'
  ),
  ppItem(
    'red_extra_grilled_fettuccine',
    'اكسترا جريلد تشيكن ريد فيتوتشيني',
    'باستا ريد صوص',
    180,
    'red-extra-grilled-fettuccine.webp',
    'فيتوتشيني بالصوص الأحمر مع حصة إضافية من صدور الدجاج المشوية.'
  ),
  ppItem(
    'red_bolognese_baladi_large',
    'باستا بولونيز بلدي لارج',
    'باستا ريد صوص',
    200,
    'red-bolognese-baladi-large.webp',
    'حجم كبير من باستا البولونيز الغنية بعصاج اللحم المفروم البلدي والصلصة الإيطالية.'
  ),
  ppItem(
    'red_double_extra_grilled_fettuccine',
    'دبل اكسترا جريلد تشيكن ريد فيتوتشيني',
    'باستا ريد صوص',
    220,
    'red-double-extra-grilled-fettuccine.webp',
    'فيتوتشيني بالصوص الأحمر مع دبل إكسترا صدور دجاج مشوية على الجريل.'
  ),
  ppItem(
    'red_triple_extra_grilled_fettuccine',
    'تربيل اكسترا جريلد تشيكن ريد فيتوتشيني',
    'باستا ريد صوص',
    250,
    'red-triple-extra-grilled-fettuccine.webp',
    'أضخم طبق ريد فيتوتشيني مع تريبل إكسترا دجاج مشوي متبل.'
  ),

  // ── سيكو بووم تشيز (10) ──
  ppItem(
    'siko_boom_cheese',
    'سيكو بووم تشيز',
    'سيكو بووم تشيز',
    100,
    'siko-boom-cheese.webp',
    'ابتكار باستا بي إس الخاص: بولة غنية بالمكرونة وصوصات الجبنة الذائبة والكريمة.'
  ),
  ppItem(
    'siko_boom_chili_jalapeno',
    'سيكو بووم تشيز تشيلي هالبينو',
    'سيكو بووم تشيز',
    130,
    'siko-boom-chili-jalapeno.webp',
    'سيكو بووم تشيز بصوص الجبنة الغني مع شرائح الهالبينو الحار والتشيلي.'
  ),
  ppItem(
    'siko_boom_mushroom',
    'سيكو بووم تشيز مشروم',
    'سيكو بووم تشيز',
    130,
    'siko-boom-mushroom.webp',
    'سيكو بووم تشيز بالجبنة السايحة مع شرائح المشروم الطازج السوتيه.'
  ),
  ppItem(
    'siko_boom_crispy_chicken',
    'سيكو بووم تشيكن كرسبي تشيز',
    'سيكو بووم تشيز',
    150,
    'siko-boom-crispy-chicken.webp',
    'سيكو بووم تشيز تعلوها قطع الدجاج الكرسبي المقرمش وصوص الجبنة.',
    { isBestSeller: true }
  ),
  ppItem(
    'siko_boom_grilled_chicken',
    'سيكو بووم جريلد تشيكن تشيز',
    'سيكو بووم تشيز',
    150,
    'siko-boom-grilled-chicken.webp',
    'سيكو بووم تشيز بالجبنة السايحة مع شرائح الدجاج المشوي الطازج.'
  ),
  ppItem(
    'siko_boom_chicken_fajita',
    'سيكو بووم تشيكن فاهيتا تشيز',
    'سيكو بووم تشيز',
    150,
    'siko-boom-chicken-fajita.webp',
    'سيكو بووم تشيز مع فاهيتا الدجاج المتبلة والفلفل الألوان المشوح.'
  ),
  ppItem(
    'siko_boom_chicken_burger',
    'سيكو بووم تشيكن برجر تشيز',
    'سيكو بووم تشيز',
    150,
    'siko-boom-chicken-burger.webp',
    'سيكو بووم تشيز محملة بقطع تشيكن برجر وصوص الرانش والشيدر.'
  ),
  ppItem(
    'siko_boom_smash_burger',
    'سيكو بووم تشيز سماش برجر',
    'سيكو بووم تشيز',
    150,
    'siko-boom-smash-burger.webp',
    'سيكو بووم تشيز بالجبنة السايحة وقطع اللحم السماش برجر وصوص الباربيكيو.'
  ),
  ppItem(
    'siko_boom_mexican_sausage',
    'سيكو بووم ميكسيكان سوسيس تشيز',
    'سيكو بووم تشيز',
    150,
    'siko-boom-mexican-sausage.webp',
    'سيكو بووم تشيز مع سوسيس مكسيكي حار وصوص الجبنة الشيدر والباربيكيو.'
  ),
  ppItem(
    'siko_boom_chicken_mix',
    'سيكو بووم تشيز تشيكن ميكس',
    'سيكو بووم تشيز',
    170,
    'siko-boom-chicken-mix.webp',
    'ميكس غني من الدجاج الكرسبي والمشوي فوق بولة سيكو بووم تشيز بالجبنة السايحة.'
  ),

  // ── سماش وبرجر (12) ──
  ppItem(
    'burger_classic_smash_beef',
    'كلاسيك سماش بيف',
    'سماش وبرجر',
    90,
    'burger-classic-smash-beef.webp',
    'سماش برجر لحم بقري طازج مع الخس والطماطم والمخلل والصوص الكلاسيكي في خبز بريوش طري.',
    { unitLabel: 'سندوتش' }
  ),
  ppItem(
    'burger_classic_chicken',
    'كلاسيك تشيكن برجر',
    'سماش وبرجر',
    90,
    'burger-classic-chicken.webp',
    'برجر دجاج مقرمش مع الخس الطازج والمايونيز في خبز برجر بالسمسم.',
    { unitLabel: 'سندوتش' }
  ),
  ppItem(
    'burger_cheese_smash_beef',
    'تشيز سماش بيف',
    'سماش وبرجر',
    100,
    'burger-cheese-smash-beef.webp',
    'سماش برجر لحم بقري مع شريحة الجبنة الشيدر السايحة والصوص المميز.',
    { isBestSeller: true, unitLabel: 'سندوتش' }
  ),
  ppItem(
    'burger_cheese_chicken',
    'تشيز تشيكن برجر',
    'سماش وبرجر',
    100,
    'burger-cheese-chicken.webp',
    'برجر دجاج كرسبي ذهبي مع جبنة شيدر ذائبة وخس طازج وصوص خاص.',
    { unitLabel: 'سندوتش' }
  ),
  ppItem(
    'burger_ranch_chicken',
    'رانش تشيكن برجر',
    'سماش وبرجر',
    100,
    'burger-ranch-chicken.webp',
    'برجر دجاج مقرمش مغطى بصوص الرانش الكريمي والخس والطماطم.',
    { unitLabel: 'سندوتش' }
  ),
  ppItem(
    'burger_mushroom_cheese_smash',
    'مشروم تشيز سماش',
    'سماش وبرجر',
    120,
    'burger-mushroom-cheese-smash.webp',
    'سماش برجر لحم بقري مع صوص المشروم السوتيه والجبنة السايحة.',
    { unitLabel: 'سندوتش' }
  ),
  ppItem(
    'burger_chili_jalapeno_cheese_smash',
    'تشيلي هالبينو تشيز سماش',
    'سماش وبرجر',
    120,
    'burger-chili-jalapeno-cheese-smash.webp',
    'سماش برجر لحم مع الجبنة الشيدر وحلقات الهالبينو الحار وصوص التشيلي.',
    { unitLabel: 'سندوتش' }
  ),
  ppItem(
    'burger_mushroom_cheese_chicken',
    'مشروم تشيز تشيكن برجر',
    'سماش وبرجر',
    120,
    'burger-mushroom-cheese-chicken.webp',
    'تشيكن برجر مقرمش مع شرائح المشروم المشوح والجبنة الشيدر الذائبة.',
    { unitLabel: 'سندوتش' }
  ),
  ppItem(
    'burger_chili_jalapeno_chicken',
    'تشيلي هالبينو تشيكن برجر',
    'سماش وبرجر',
    120,
    'burger-chili-jalapeno-chicken.webp',
    'تشيكن برجر مقرمش لعشاق السبايسي مع الهالبينو وصوص التشيلي والجبنة.',
    { unitLabel: 'سندوتش' }
  ),
  ppItem(
    'burger_mozzarella_sticks_chicken',
    'موتزاريلا ستيكس تشيكن برجر',
    'سماش وبرجر',
    130,
    'burger-mozzarella-sticks-chicken.webp',
    'تشيكن برجر مقرمش تعلوه أصابع الموتزاريلا المقلية الذهبية مع صوص الشيدر.',
    { unitLabel: 'سندوتش' }
  ),
  ppItem(
    'burger_smoked_mix_cheese_smash',
    'سموكد ميكس تشيز سماش',
    'سماش وبرجر',
    150,
    'burger-smoked-mix-cheese-smash.webp',
    'سماش برجر لحم فاخر مع اللحم المدخن وميكس الأجبان السايحة وصوص الباربيكيو.',
    { unitLabel: 'سندوتش' }
  ),
  ppItem(
    'burger_cheese_lava_chicken',
    'تشيز لافا تشيكن برجر',
    'سماش وبرجر',
    150,
    'burger-cheese-lava-chicken.webp',
    'برجر دجاج مقرمش غارق في بركان صوص الجبنة الشيدر السايحة.',
    { isBestSeller: true, unitLabel: 'سندوتش' }
  ),

  // ── تشيز فرايز (9) ──
  ppItem(
    'fries_cheese',
    'تشيز فرايز',
    'تشيز فرايز',
    80,
    'fries-cheese.webp',
    'بطاطس فرايز مقرمشة مغطاة بصوص الجبنة الشيدر الذائبة الساخنة.'
  ),
  ppItem(
    'fries_chili_jalapeno_cheese',
    'تشيلي هالبينو تشيز فرايز',
    'تشيز فرايز',
    100,
    'fries-chili-jalapeno-cheese.webp',
    'بطاطس بالجبنة الشيدر السايحة مع حلقات الهالبينو الحار وصوص التشيلي.'
  ),
  ppItem(
    'fries_mushroom_cheese',
    'مشروم تشيز فرايز',
    'تشيز فرايز',
    100,
    'fries-mushroom-cheese.webp',
    'بطاطس مقرمشة مغطاة بصوص الشيدر الكريمي وشرائح المشروم السوتيه.'
  ),
  ppItem(
    'fries_crispy_chicken_cheese',
    'تشيكن كرسبي تشيز فرايز',
    'تشيز فرايز',
    120,
    'fries-crispy-chicken-cheese.webp',
    'بطاطس بالجبنة الشيدر مع قطع الدجاج الكرسبي المقرمش وصوص الرانش.',
    { isBestSeller: true }
  ),
  ppItem(
    'fries_grilled_chicken_cheese',
    'جريلد تشيكن تشيز فرايز',
    'تشيز فرايز',
    120,
    'fries-grilled-chicken-cheese.webp',
    'بطاطس بالجبنة الشيدر تعلوها شرائح الدجاج المشوي على الجريل.'
  ),
  ppItem(
    'fries_mexican_sausage_cheese',
    'ميكسيكان سوسيس تشيز فرايز',
    'تشيز فرايز',
    130,
    'fries-mexican-sausage-cheese.webp',
    'بطاطس بالجبنة الشيدر مع السوسيس المكسيكي المشوح والفلفل الألوان.'
  ),
  ppItem(
    'fries_chicken_fajita_cheese',
    'تشيكن فاهيتا تشيز فرايز',
    'تشيز فرايز',
    130,
    'fries-chicken-fajita-cheese.webp',
    'بطاطس بالجبنة السايحة مع شرائح فاهيتا الدجاج المتبلة والفلفل الألوان.'
  ),
  ppItem(
    'fries_smash_beef_cheese',
    'سماش برجر لحم تشيز فرايز',
    'تشيز فرايز',
    130,
    'fries-smash-beef-cheese.webp',
    'بطاطس بالجبنة الشيدر محملة بقطع السماش برجر البقري المشوي والصوص.'
  ),
  ppItem(
    'fries_chicken_mix_cheese',
    'تشيكن ميكس تشيز فرايز',
    'تشيز فرايز',
    160,
    'fries-chicken-mix-cheese.webp',
    'بطاطس مقرمشة غنية بصوص الشيدر وميكس الدجاج الكرسبي والمشوي والهالبينو وصوص الرانش.',
    { isBestSeller: true }
  ),

  // ── سندوتشات (12) ──
  ppItem(
    'sub_doner_beef',
    'دونر كباب لحم',
    'سندوتشات',
    90,
    'sub-doner-beef.webp',
    'شرائح دونر كباب لحم متبل على الطريقة التركية مع الخس والطماطم والصوص في خبز ساب طازج.',
    { unitLabel: 'سندوتش' }
  ),
  ppItem(
    'sub_doner_chicken',
    'تشيكن دونر',
    'سندوتشات',
    90,
    'sub-doner-chicken.webp',
    'شرائح دجاج دونر متبلة ومشوية مع الخضار الطازج والصوص في خبز ساب طري.',
    { unitLabel: 'سندوتش' }
  ),
  ppItem(
    'sub_ranch_grilled_chicken',
    'رانش جريلد تشيكن',
    'سندوتشات',
    90,
    'sub-ranch-grilled-chicken.webp',
    'سندوتش دجاج مشوي على الجريل مع صوص الرانش الكريمي والخس.',
    { unitLabel: 'سندوتش' }
  ),
  ppItem(
    'sub_bbq_mexican_sausage',
    'باربيكيو ميكسيكان سوسيس',
    'سندوتشات',
    90,
    'sub-bbq-mexican-sausage.webp',
    'سوسيس مكسيكي مشوح مع الفلفل الألوان وصوص الباربيكيو المدخن في خبز ساب.',
    { unitLabel: 'سندوتش' }
  ),
  ppItem(
    'sub_caesar_grilled_chicken',
    'سيزر جريلد تشيكن',
    'سندوتشات',
    90,
    'sub-caesar-grilled-chicken.webp',
    'صدور دجاج مشوية مع صوص السيزر الكريمي والجبنة البارميزان والخس.',
    { unitLabel: 'سندوتش' }
  ),
  ppItem(
    'sub_basic_fried_chicken',
    'بيزيك فرايد تشيكن',
    'سندوتشات',
    90,
    'sub-basic-fried-chicken.webp',
    'سندوتش دجاج مقرمش طازج مع الخس والمايونيز في خبز ساب بالسمسم.',
    { unitLabel: 'سندوتش' }
  ),
  ppItem(
    'sub_chicken_fajita',
    'تشيكن فاهيتا',
    'سندوتشات',
    100,
    'sub-chicken-fajita.webp',
    'شرائح دجاج فاهيتا متبلة مع الفلفل الألوان والبصل المكرمل في خبز ساب محمص.',
    { isBestSeller: true, unitLabel: 'سندوتش' }
  ),
  ppItem(
    'sub_cheese_fried_chicken',
    'تشيز فرايد تشيكن',
    'سندوتشات',
    100,
    'sub-cheese-fried-chicken.webp',
    'سندوتش دجاج فرايد مقرمش غني بصوص الجبنة الشيدر السايحة والخس.',
    { unitLabel: 'سندوتش' }
  ),
  ppItem(
    'sub_ranch_fried_chicken',
    'رانش فرايد تشيكن',
    'سندوتشات',
    100,
    'sub-ranch-fried-chicken.webp',
    'دجاج مقرمش مع صوص الرانش الكريمي الغني والخس الطازج.',
    { unitLabel: 'سندوتش' }
  ),
  ppItem(
    'sub_mushroom_cheese_fried_chicken',
    'مشروم تشيز فرايد تشيكن',
    'سندوتشات',
    120,
    'sub-mushroom-cheese-fried-chicken.webp',
    'سندوتش دجاج مقرمش محشو بشرائح المشروم السوتيه وصوص الجبنة الكريمي.',
    { unitLabel: 'سندوتش' }
  ),
  ppItem(
    'sub_jalapeno_cheese_fried_chicken',
    'هالبينو تشيز فرايد تشيكن',
    'سندوتشات',
    120,
    'sub-jalapeno-cheese-fried-chicken.webp',
    'دجاج مقرمش سبايسي مع صوص الجبنة الشيدر وحلقات الهالبينو الحار.',
    { unitLabel: 'سندوتش' }
  ),
  ppItem(
    'sub_cordon_bleu',
    'كوردن بلو سندوتش',
    'سندوتشات',
    150,
    'sub-cordon-bleu.webp',
    'سندوتش كوردن بلو مقرمش محشو تركي مدخن وجبنة سايحة مع صوص الشيدر والخس.',
    { isBestSeller: true, unitLabel: 'سندوتش' }
  ),

  // ── سلطات (12) ──
  ppItem(
    'salad_basic',
    'بيزيك سلاد',
    'سلطات',
    70,
    'salad-basic.webp',
    'سلطة خضراء طازجة من الخس والطماطم والخيار والفلفل الألوان والذرة الحلوة.'
  ),
  ppItem(
    'salad_caesar',
    'سيزر سلاد',
    'سلطات',
    80,
    'salad-caesar.webp',
    'خس روماني مقرمش مع خبز الكروتون المحمص وصوص السيزر الأصلي والجبنة البارميزان.'
  ),
  ppItem(
    'salad_pasta',
    'باستا سلاد',
    'سلطات',
    80,
    'salad-pasta.webp',
    'سلطة مكرونة باردة بالخضار الطازج والذرة والزيتون والدريسينج الكريمي.'
  ),
  ppItem(
    'salad_pasta_caesar',
    'باستا سيزر سلاد',
    'سلطات',
    90,
    'salad-pasta-caesar.webp',
    'مزيج شهي بين المكرونة وخس السيزر والكروتون وصوص السيزر الإيطالي.'
  ),
  ppItem(
    'salad_chicken_pasta_reg',
    'تشيكن باستا سلاد Regular Size',
    'سلطات',
    100,
    'salad-chicken-pasta-reg.webp',
    'سلطة مكرونة مع شرائح الدجاج المشوي والطماطم الشيري والخيار والذرة - حجم ريجولار.'
  ),
  ppItem(
    'salad_chicken_caesar_reg',
    'تشيكن سيزر سلاد',
    'سلطات',
    100,
    'salad-chicken-caesar-reg.webp',
    'سلطة سيزر كلاسيكية غنية بشرائح الدجاج المشوي والكروتون والبارميزان - حجم ريجولار.',
    { isBestSeller: true }
  ),
  ppItem(
    'salad_chicken_tata_reg',
    'تشيكن تاتا سلاد Regular Size',
    'سلطات',
    120,
    'salad-chicken-tata-reg.webp',
    'سلطة تشيكن تاتا الخاصة بصوصها المميز وقطع الدجاج والخضار الطازج - حجم ريجولار.'
  ),
  ppItem(
    'salad_chicken_pasta_caesar_reg',
    'تشيكن باستا سيزر سلاد Regular Size',
    'سلطات',
    130,
    'salad-chicken-pasta-caesar-reg.webp',
    'ميكس الدجاج المشوي والمكرونة وخس السيزر مع صوص السيزر والبارميزان - حجم ريجولار.'
  ),
  ppItem(
    'salad_chicken_caesar_combo',
    'تشيكن سيزر سلاد Combo Size',
    'سلطات',
    200,
    'salad-chicken-caesar-combo.webp',
    'حجم كومبو مشبع من سلطة التشيكن سيزر بالدجاج المشوي والكروتون وصوص السيزر الجانبي.'
  ),
  ppItem(
    'salad_chicken_pasta_combo',
    'تشيكن باستا سلاد Combo Size',
    'سلطات',
    200,
    'salad-chicken-pasta-combo.webp',
    'حجم كومبو كبير من سلطة التشيكن باستا بالدجاج المشوي والخضار الطازج والصوص.'
  ),
  ppItem(
    'salad_chicken_tata_combo',
    'تشيكن تاتا سلاد كومبو',
    'سلطات',
    220,
    'salad-chicken-tata-combo.webp',
    'حجم كومبو كبير من سلطة تشيكن تاتا المميزة مع الصوصات الجانبية.'
  ),
  ppItem(
    'salad_chicken_pasta_caesar_combo',
    'تشيكن باستا سيزر سلاد Combo Size',
    'سلطات',
    230,
    'salad-chicken-pasta-caesar-combo.webp',
    'أضخم حجم كومبو من تشيكن باستا سيزر سلاد مع الدجاج المشوي والبارميزان وصوص السيزر.'
  ),

  // ── مقبلات وإضافات (9) ──
  ppItem(
    'side_fries_small',
    'بطاطس فرايز صغير',
    'مقبلات وإضافات',
    30,
    'side-fries-small.webp',
    'بطاطس مقلية ذهبية ومقرمشة برشة ملح خفيفة - حجم صغير.',
    { unitLabel: 'علبة' }
  ),
  ppItem(
    'side_coleslaw_small',
    'كول سلو صغير',
    'مقبلات وإضافات',
    30,
    'side-coleslaw-small.webp',
    'سلطة كول سلو طازجة بالكرنب والجزر والدريسينج الكريمي الحلو - حجم صغير.',
    { unitLabel: 'علبة' }
  ),
  ppItem(
    'side_onion_rings_3',
    'حلقات البصل 3',
    'مقبلات وإضافات',
    30,
    'side-onion-rings-3.webp',
    'حلقات بصل مقرمشة ومقلية بلون ذهبي شهي (3 قطع).',
    { unitLabel: 'طبق' }
  ),
  ppItem(
    'side_fries_combo',
    'بطاطس فرايز كومبو',
    'مقبلات وإضافات',
    60,
    'side-fries-combo.webp',
    'بولة كبيرة من البطاطس المقلية الذهبية المقرمشة - حجم كومبو.',
    { unitLabel: 'طبق' }
  ),
  ppItem(
    'side_coleslaw_combo',
    'كول سلو كومبو',
    'مقبلات وإضافات',
    60,
    'side-coleslaw-combo.webp',
    'علبة كبيرة من سلطة الكول سلو الطازجة الكريمية - حجم كومبو.',
    { unitLabel: 'علبة' }
  ),
  ppItem(
    'side_mozzarella_sticks_3',
    'موتزاريلا ستيكس 3',
    'مقبلات وإضافات',
    60,
    'side-mozzarella-sticks-3.webp',
    '3 أصابع جبنة موتزاريلا مقلية مقرمشة من الخارج وسايحة من الداخل.',
    { unitLabel: 'طبق' }
  ),
  ppItem(
    'side_corn_dog',
    'كورن دوج',
    'مقبلات وإضافات',
    90,
    'side-corn-dog.webp',
    'كورن دوج مقرمش ذهبي مغطى بصوصات شهية ومقدم ساخن.',
    { unitLabel: 'طبق' }
  ),
  ppItem(
    'side_cordon_bleu',
    'كوردن بلو',
    'مقبلات وإضافات',
    130,
    'side-cordon-bleu.webp',
    'رول دجاج كوردن بلو مقرمش محشو تركي مدخن وجبنة موتزاريلا سايحة مع صوص جانبي.',
    { unitLabel: 'طبق' }
  ),
  ppItem(
    'side_batata_harra',
    'بطاطا حاره لبناني',
    'مقبلات وإضافات',
    130,
    'side-batata-harra.webp',
    'مكعبات بطاطا مقلية مقلبة بالثوم والكزبرة الطازجة والفلفل الحار على الطريقة اللبنانية.',
    { unitLabel: 'طبق' }
  ),
];
