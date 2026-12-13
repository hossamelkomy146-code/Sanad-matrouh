import { SeedProductEntry } from '../baseSeedProducts';

const KB_MERCHANT_ID = 'matrouh-rest-kabsa-barqa';
const KB_MERCHANT_NAME = 'كبسة برقه';

function kbItem(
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
    id: `kb_${slug}`,
    name,
    description,
    category: 'restaurants_cafes',
    menuCategory,
    merchantId: KB_MERCHANT_ID,
    merchantShopName: KB_MERCHANT_NAME,
    basePrice,
    costPrice: Math.round(basePrice * 0.77),
    stock: 45,
    unitLabel: options?.unitLabel ?? 'طبق',
    imageUrl,
    isBestSeller: Boolean(options?.isBestSeller),
    isOnOffer: false,
    active: true,
    soldCount: options?.isBestSeller ? 58 : 19,
  };
}

const IMG = (file: string) => `/assets/menus/kabsa-barqa/${file}`;

/**
 * Complete menu for كبسة برقه (مرسى مطروح) — 27 authentic Bedouin & Gulf dishes across 4 sections.
 */
export const KABSA_BARQA_MENU_PRODUCTS: SeedProductEntry[] = [
  // ── الأطباق الرئيسية ──
  kbItem(
    'rice_with_milk',
    'رز على لبن',
    'الأطباق الرئيسية',
    335,
    IMG('rice-with-milk.webp'),
    'طبق رز على لبن بدوي أصيل بالسمن البلدي واللحم الطري على طريقة برقة ومطروح.',
    { isBestSeller: true, unitLabel: 'طبق رئيسي' }
  ),
  kbItem(
    'rice_bil_khalta',
    'رز بالخلطة',
    'الأطباق الرئيسية',
    330,
    IMG('rice-bil-khalta.webp'),
    'أرز بالخلطة الشرقية المتبلة مع اللحم والكبدة والمكسرات المحمصة.',
    { unitLabel: 'طبق رئيسي' }
  ),
  kbItem(
    'couscous',
    'كسكسي',
    'الأطباق الرئيسية',
    320,
    IMG('couscous.webp'),
    'كسكسي بدوي مطروحي أصيل مطهو على البخار بالسمن البلدي والمرق.',
    { isBestSeller: true, unitLabel: 'طبق رئيسي' }
  ),
  kbItem(
    'maqlouba',
    'مقلوبة',
    'الأطباق الرئيسية',
    310,
    IMG('maqlouba.webp'),
    'مقلوبة أرز مبهر بالخضار المقلية واللحم المتبل والمكسرات المحمصة.',
    { isBestSeller: true, unitLabel: 'طبق رئيسي' }
  ),
  kbItem(
    'mbakbaka_pasta',
    'مكرونة مبكبكة',
    'الأطباق الرئيسية',
    275,
    IMG('mbakbaka-pasta.webp'),
    'مكرونة مبكبكة بدوية أصيلة في صلصة الطماطم المبهرة مع قطع اللحم الطرية.',
    { isBestSeller: true, unitLabel: 'طاجن مبكبكة' }
  ),
  kbItem(
    'kabsa',
    'كبسة',
    'الأطباق الرئيسية',
    225,
    IMG('kabsa.webp'),
    'كبسة برقة بالأرز البسمتي المتبل بالبهارات الخليجية والزبيب والفلفل الملون.',
    { isBestSeller: true, unitLabel: 'طبق كبسة' }
  ),
  kbItem(
    'aseeda_dates',
    'عصيدة بالتمر',
    'الأطباق الرئيسية',
    180,
    IMG('aseeda-dates.webp'),
    'عصيدة بدوية ساخنة محضّرة بالتمر الفاخر والسمن البلدي.',
    { unitLabel: 'طبق عصيدة' }
  ),
  kbItem(
    'aseeda',
    'عصيدة',
    'الأطباق الرئيسية',
    150,
    IMG('aseeda.webp'),
    'عصيدة بدوية تقليدية ناعمة وساخنة تُقدّم مع العسل أو السمن البلدي.',
    { unitLabel: 'طبق عصيدة' }
  ),
  kbItem(
    'mathrouda_laban',
    'مثرودة ولبن',
    'الأطباق الرئيسية',
    130,
    IMG('mathrouda-laban.webp'),
    'مثرودة بدوية أصيلة تُقدّم طازجة مع اللبن الرايب البارد.',
    { unitLabel: 'وجبة' }
  ),
  kbItem(
    'mafrouka',
    'مفروكة',
    'الأطباق الرئيسية',
    100,
    IMG('mafrouka.webp'),
    'مفروكة بدوية ساخنة من الخبز المفتت بالسمن البلدي والعسل والتمر.',
    { unitLabel: 'طبق' }
  ),

  // ── اللحوم والدواجن ──
  kbItem(
    'lamb_meat',
    'لحم ضاني',
    'اللحوم والدواجن',
    380,
    IMG('lamb-meat.webp'),
    'لحم ضاني برقي طازج مطهو ببطء بتتبيلة بدوية حتى الذوبان.',
    { isBestSeller: true, unitLabel: 'طبق لحم ضاني' }
  ),
  kbItem(
    'meat_piece',
    'قطعة لحمة',
    'اللحوم والدواجن',
    125,
    IMG('meat-piece.webp'),
    'قطعة لحمة بلدي محمرة وطريّة متبلة بالتوابل الشرقية.',
    { unitLabel: 'قطعة' }
  ),
  kbItem(
    'quarter_chicken',
    'ربع فرخة',
    'اللحوم والدواجن',
    100,
    IMG('quarter-chicken.webp'),
    'ربع فرخة مشوية ومحمرة بتتبيلة كبسة برقة الخاصة.',
    { unitLabel: 'ربع فرخة' }
  ),
  kbItem(
    'mombar',
    'ممبار',
    'اللحوم والدواجن',
    100,
    IMG('mombar.webp'),
    'ممبار بلدي محشو أرز بالخلطة والخضرة ومحمر حتى القرمشة.',
    { isBestSeller: true, unitLabel: 'طبق ممبار' }
  ),

  // ── الشوربة والمقبلات ──
  kbItem(
    'mbatana_potato',
    'بطاطس مبطنة',
    'الشوربة والمقبلات',
    100,
    IMG('mbatana-potato.webp'),
    'بطاطس مبطنة على الطريقة البرقاوية محشوة لحم مفروم متبل ومقلية مقرمشة.',
    { unitLabel: 'طبق مقبلات' }
  ),
  kbItem(
    'maghrebi_soup',
    'شوربة مغربي',
    'الشوربة والمقبلات',
    50,
    IMG('maghrebi-soup.webp'),
    'شوربة عربية مغربي ساخنة بلسان العصفور وصلصة الطماطم والأعشاب والتوابل.',
    { isBestSeller: true, unitLabel: 'بولة شوربة' }
  ),
  kbItem(
    'daqqous_salad',
    'سلطة دقوس',
    'الشوربة والمقبلات',
    20,
    IMG('daqqous-salad.webp'),
    'سلطة دقوس طازجة بالطماطم والفلفل الحار والثوم والكزبرة والزيت.',
    { unitLabel: 'علبة' }
  ),
  kbItem(
    'green_salad',
    'سلطة خضراء',
    'الشوربة والمقبلات',
    20,
    IMG('green-salad.webp'),
    'سلطة خضراء بلدي طازجة بالليمون وزيت الزيتون.',
    { unitLabel: 'علبة' }
  ),
  kbItem(
    'yogurt_salad',
    'سلطة زبادي',
    'الشوربة والمقبلات',
    20,
    IMG('yogurt-salad.webp'),
    'سلطة زبادي كريمي بالخيار والنعناع ورشة زيت زيتون.',
    { unitLabel: 'علبة' }
  ),
  kbItem(
    'pickles',
    'مخلل',
    'الشوربة والمقبلات',
    15,
    IMG('pickles.webp'),
    'طبق مخلل مشكل طازج.',
    { unitLabel: 'علبة' }
  ),

  // ── الألبان والإضافات والمشروبات ──
  kbItem(
    'butter',
    'زبدة',
    'الألبان والإضافات والمشروبات',
    35,
    IMG('butter-dish.webp'),
    'إضافة زبدة بلدي طبيعية طازجة لتقديمها مع العصيدة والمفروكة.',
    { unitLabel: 'إضافة' }
  ),
  kbItem(
    'honey',
    'عسل',
    'الألبان والإضافات والمشروبات',
    30,
    IMG('honey-bowl.webp'),
    'إضافة عسل طبيعي صافي للتقديم مع العصيدة والفطائر البدوية.',
    { unitLabel: 'إضافة' }
  ),
  kbItem(
    'cola',
    'كولا',
    'الألبان والإضافات والمشروبات',
    25,
    IMG('cola.webp'),
    'مشروب كولا غازي بارد ومنعش.',
    { unitLabel: 'عبوة' }
  ),
  kbItem(
    'rayeb',
    'رايب',
    'الألبان والإضافات والمشروبات',
    25,
    IMG('ayran-glass.webp'),
    'لبن رايب طبيعي بارد ومنعش مثالي مع الكبسة والأكل البدوي.',
    { unitLabel: 'كوب' }
  ),
  kbItem(
    'zabado_rayeb',
    'زبادو ورايب',
    'الألبان والإضافات والمشروبات',
    25,
    IMG('ayran-glass.webp'),
    'مشروب زبادو ورايب بارد ومنعش.',
    { unitLabel: 'عبوة' }
  ),
  kbItem(
    'laban_ayran',
    'لبن عيران',
    'الألبان والإضافات والمشروبات',
    20,
    IMG('ayran-glass.webp'),
    'لبن عيران بارد وخفيف مع رشة نعناع.',
    { unitLabel: 'كوب' }
  ),
  kbItem(
    'yogurt_plain',
    'زبادي',
    'الألبان والإضافات والمشروبات',
    15,
    IMG('yogurt-salad.webp'),
    'كوب زبادي بلدي طازج.',
    { unitLabel: 'كوب' }
  ),
];
