import { SeedProductEntry } from '../baseSeedProducts';

const AT_MERCHANT_ID = 'matrouh-rest-ahmed-el-temsah';
const AT_MERCHANT_NAME = 'أسماك أحمد التمساح';

function atItem(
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
    id: `at_${slug}`,
    name,
    description,
    category: 'restaurants_cafes',
    menuCategory,
    merchantId: AT_MERCHANT_ID,
    merchantShopName: AT_MERCHANT_NAME,
    basePrice,
    ...(options?.compareAtBasePrice ? { compareAtBasePrice: options.compareAtBasePrice } : {}),
    costPrice: Math.round(basePrice * 0.74),
    stock: 40,
    unitLabel: options?.unitLabel ?? 'طبق',
    imageUrl: `/assets/menus/ahmed-el-temsah/${imageFile}`,
    isBestSeller: Boolean(options?.isBestSeller),
    isOnOffer: Boolean(options?.isOnOffer),
    active: true,
    soldCount: options?.isOnOffer ? 118 : options?.isBestSeller ? 82 : 28,
  };
}

/**
 * Complete menu for أسماك أحمد التمساح (شارع 6 أكتوبر، مرسى مطروح) — 32 items across 6 sections,
 * including 5 active promotional seafood offers redesigned cleanly for Sanad.
 */
export const AHMED_EL_TEMSAH_MENU_PRODUCTS: SeedProductEntry[] = [
  // ── عروض وصواني التمساح (5) ──
  atItem(
    'offer_tandoori',
    'عرض التندوري',
    'عروض وصواني التمساح',
    150,
    'offer-tandoori.webp',
    'عرض مميز بخصم 100 جنيه: سمك مشوي بتتبيلة التندوري الساخنة يقدم على طاسة سيزلينج مع سلطة خضراء وسلطة طحينة.',
    { isBestSeller: true, isOnOffer: true, compareAtBasePrice: 250, unitLabel: 'عرض خاص' }
  ),
  atItem(
    'offer_saving_meal',
    'وجبة التوفير',
    'عروض وصواني التمساح',
    200,
    'offer-saving-meal.webp',
    'عرض التوفير بخصم 100 جنيه: وجبة أسماك مشوية طازجة بالتتبيلة المطروحية مع أرز وسلطة خضراء وطحينة.',
    { isBestSeller: true, isOnOffer: true, compareAtBasePrice: 300, unitLabel: 'وجبة عرض' }
  ),
  atItem(
    'offer_mmart_man',
    'عرض M Mart man',
    'عروض وصواني التمساح',
    350,
    'offer-mmart-man.webp',
    'عرض خاص بخصم 150 جنيه: صينية سنجاري مشوي مع أسياخ جمبري وقطع سمك مقرمشة وعدد 2 شوربة سي فود وسلطة خضراء.',
    { isBestSeller: true, isOnOffer: true, compareAtBasePrice: 500, unitLabel: 'صينية عرض' }
  ),
  atItem(
    'offer_tahrir_tray',
    'صينية شارع التحرير',
    'عروض وصواني التمساح',
    400,
    'offer-tahrir-tray.webp',
    'عرض عائلي بخصم 200 جنيه: صينية أسماك سنجاري مشوية مع جمبري متبل وأرز صيادية وطحينة وشوربة بحريات.',
    { isBestSeller: true, isOnOffer: true, compareAtBasePrice: 600, unitLabel: 'صينية عرض' }
  ),
  atItem(
    'offer_alexandria_tray',
    'صينية شارع الإسكندرية',
    'عروض وصواني التمساح',
    650,
    'offer-alexandria-tray.webp',
    'الوليمة البحرية الكبرى بخصم 250 جنيه: جمبري جامبو بترفلاي، سمك بحر مشوي، سبيط مقرمش، طاجن مكرونة سي فود، أرز صيادية وسلطات.',
    { isBestSeller: true, isOnOffer: true, compareAtBasePrice: 900, unitLabel: 'صينية عائلية' }
  ),

  // ── الأسماك والمأكولات البحرية (9) ──
  atItem(
    'fish_mussels',
    'بلح البحر',
    'الأسماك والمأكولات البحرية',
    150,
    'fish-mussels.webp',
    'بلح بحر طازج مطهو بالثوم والكمون والليمون والشبت على الطريقة الساحلية.'
  ),
  atItem(
    'fish_bolti',
    'بلطي',
    'الأسماك والمأكولات البحرية',
    170,
    'fish-bolti.webp',
    'سمك بلطي طازج مشوي أو سنجاري بالخلطة السحرية والليمون والشبت.',
    { isBestSeller: true, unitLabel: 'كيلو' }
  ),
  atItem(
    'fish_squid_baladi',
    'سبيط بلدي',
    'الأسماك والمأكولات البحرية',
    275,
    'fish-squid-baladi.webp',
    'سبيط بلدي طازج متبل ومطهو بالصلصة أو مقلي ذهبي مقرمش.'
  ),
  atItem(
    'fish_shrimp',
    'جمبري',
    'الأسماك والمأكولات البحرية',
    300,
    'fish-shrimp.webp',
    'جمبري بحر طازج مشوي على الجريل بالزبدة والثوم والتوابل البحرية.',
    { isBestSeller: true }
  ),
  atItem(
    'fish_bouri',
    'بوري',
    'الأسماك والمأكولات البحرية',
    400,
    'fish-bouri.webp',
    'سمك بوري مطروحي طازج مشوي زيت وليمون أو سنجاري مع أرز صيادية وسلطة.',
    { isBestSeller: true, unitLabel: 'كيلو' }
  ),
  atItem(
    'fish_fillet_imported',
    'فيليه (مستورد)',
    'الأسماك والمأكولات البحرية',
    600,
    'fish-fillet-imported.webp',
    'شرائح سمك فيليه مستورد مقلي مقرمش بلون ذهبي شهي مع الليمون وصوص التارتار.',
    { unitLabel: 'كيلو' }
  ),
  atItem(
    'fish_loot',
    'سمكة لوت',
    'الأسماك والمأكولات البحرية',
    600,
    'fish-loot.webp',
    'سمكة لوت بحر طازجة مشوية سنجاري في الفرن بتتبيلة الخضار والبهارات البحرية.',
    { unitLabel: 'كيلو' }
  ),
  atItem(
    'fish_fillet_baladi',
    'فيليه (بلدي)',
    'الأسماك والمأكولات البحرية',
    800,
    'fish-fillet-baladi.webp',
    'فيليه سمك بلدي طازج مقلي مقرمش ومصفى يقدم مع شرائح الليمون والخضار.',
    { isBestSeller: true, unitLabel: 'كيلو' }
  ),
  atItem(
    'fish_barbon',
    'سمكة بربون',
    'الأسماك والمأكولات البحرية',
    850,
    'fish-barbon.webp',
    'سمك بربون مطروحي فاخر مقلي ذهبي مقرمش ومقرمش مع الليمون والجرجير.',
    { unitLabel: 'كيلو' }
  ),

  // ── طواجن بحريات (3) ──
  atItem(
    'casserole_shrimp',
    'طاجن جمبري',
    'طواجن بحريات',
    300,
    'casserole-shrimp.webp',
    'طاجن جمبري طازج بالصلصة الحمراء المتبلة والفلفل الألوان في الفرن.',
    { isBestSeller: true, unitLabel: 'طاجن' }
  ),
  atItem(
    'casserole_seafood',
    'طاجن سي فود',
    'طواجن بحريات',
    450,
    'casserole-seafood.webp',
    'طاجن سي فود فخار غني بالجمبري والسبيط والفيليه بالوايت أو الريد صوص في الفرن.',
    { isBestSeller: true, unitLabel: 'طاجن' }
  ),
  atItem(
    'casserole_happiness',
    'طاجن السعادة',
    'طواجن بحريات',
    500,
    'casserole-happiness.webp',
    'طاجن الفسفور الفاخر بتوليفة التمساح الخاصة من الجمبري والكالاماري وبلح البحر والموتزاريلا.',
    { isBestSeller: true, unitLabel: 'طاجن' }
  ),

  // ── أرز ومكرونة بحريات (8) ──
  atItem(
    'rice_sayadeya_plain',
    'أرز صيادية سادة',
    'أرز ومكرونة بحريات',
    40,
    'rice-sayadeya-plain.webp',
    'أرز صيادية مصري مفلفل بالبصل المكرمل والتوابل الساحلية.'
  ),
  atItem(
    'rice_fillet',
    'أرز فيليه',
    'أرز ومكرونة بحريات',
    150,
    'rice-fillet.webp',
    'أرز متبل بالبهارات والكمون تعلوه شرائح السمك الفيليه الطرية.'
  ),
  atItem(
    'rice_shrimp',
    'أرز جمبري',
    'أرز ومكرونة بحريات',
    150,
    'rice-shrimp.webp',
    'أرز أصفر متبل بالجمبري الطازج المشوح بالزبدة والثوم.',
    { isBestSeller: true }
  ),
  atItem(
    'rice_calamari',
    'أرز كالاماري',
    'أرز ومكرونة بحريات',
    150,
    'rice-calamari.webp',
    'أرز صيادية غني بقطع الكالاماري الطازجة والتوابل البحرية.'
  ),
  atItem(
    'rice_seafood',
    'أرز سي فود',
    'أرز ومكرونة بحريات',
    175,
    'rice-seafood.webp',
    'أرز سي فود مشبع بميكس الجمبري والسبيط والفيليه والخضار المتبل.'
  ),
  atItem(
    'pasta_shrimp',
    'مكرونة بالجمبري',
    'أرز ومكرونة بحريات',
    240,
    'pasta-shrimp.webp',
    'مكرونة بالصلصة الإيطالية الحمراء الغنية بقطع الجمبري الطازج.'
  ),
  atItem(
    'pasta_seafood',
    'مكرونة سي فود',
    'أرز ومكرونة بحريات',
    285,
    'pasta-seafood.webp',
    'مكرونة بالوايت صوص الكريمي وتشكيلة المأكولات البحرية الطازجة.'
  ),
  atItem(
    'pasta_seafood_extra',
    'مكرونة سي فود اكسترا',
    'أرز ومكرونة بحريات',
    350,
    'pasta-seafood-extra.webp',
    'طبق مكرونة سي فود إكسترا محمل بجمبري وسبيط وبلح بحر بالصوص الغني.'
  ),

  // ── الشوربة والملوخية (3) ──
  atItem(
    'soup_shrimp',
    'شوربة جمبري',
    'الشوربة والملوخية',
    120,
    'soup-shrimp.webp',
    'شوربة جمبري ساخنة غنية بقطع الجمبري والبهارات والليمون.'
  ),
  atItem(
    'soup_molokhia',
    'ملوخية بالجمبري',
    'الشوربة والملوخية',
    150,
    'soup-molokhia.webp',
    'طاجن ملوخية خضراء بالطشة المصرية الأصيلة مع قطع الجمبري الطازج.',
    { isBestSeller: true }
  ),
  atItem(
    'soup_seafood',
    'شوربة سي فود',
    'الشوربة والملوخية',
    170,
    'soup-seafood.webp',
    'شوربة سي فود بالكريمة الغنية بالجمبري والكالاماري والسمك الفيليه.',
    { isBestSeller: true }
  ),

  // ── السلطات (4) ──
  atItem(
    'salad_green',
    'سلطة خضراء',
    'السلطات',
    20,
    'salad-green.webp',
    'سلطة خضراء بلدي طازجة من الطماطم والخيار والخس والفلفل والليمون.',
    { unitLabel: 'علبة' }
  ),
  atItem(
    'salad_baba_ghanoush',
    'بابا غنوج',
    'السلطات',
    20,
    'salad-baba-ghanoush.webp',
    'سلطة بابا غنوج باذنجان مشوي بالطحينة والثوم وزيت الزيتون.',
    { unitLabel: 'علبة' }
  ),
  atItem(
    'salad_tahini',
    'سلطة طحينة',
    'السلطات',
    20,
    'salad-tahini.webp',
    'سلطة طحينة بيضاء كريمية بالكمون والليمون والبقدونس وزيت الزيتون.',
    { unitLabel: 'علبة' }
  ),
  atItem(
    'salad_turkish_tomato',
    'طماطم تركي',
    'السلطات',
    20,
    'salad-turkish-tomato.webp',
    'طماطم متبلة على الطريقة التركية بالثوم والكمون والشطة والخل.',
    { unitLabel: 'علبة' }
  ),
];
