import { SeedProductEntry } from '../baseSeedProducts';

const KONAFA_MERCHANT_ID = 'matrouh-halawany-konafa-basbosa';
const KONAFA_MERCHANT_NAME = 'كنافة وبسبوسة';

const IMG = (file: string) => `/assets/halawany/konafa_basbosa/${file}.webp`;

function konafaItem(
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
    id: `konafa_basbosa_${slug}`,
    name,
    description,
    category: 'oriental_sweets',
    menuCategory,
    merchantId: KONAFA_MERCHANT_ID,
    merchantShopName: KONAFA_MERCHANT_NAME,
    basePrice,
    costPrice: menuPrice,
    stock: 90,
    unitLabel: options?.unitLabel ?? 'طبق',
    imageUrl: IMG(imageFile),
    isBestSeller: Boolean(options?.isBestSeller),
    isOnOffer: false,
    active: true,
    soldCount: options?.isBestSeller ? 165 : 58,
  };
}

/**
 * Complete menu for كنافة وبسبوسة (Konafa w Basbosa)
 * 26 items across 3 sections: نصف كيلو، عروض كنافة وبسبوسة الجبارة، الإضافات.
 */
export const KONAFA_BASBOSA_MENU_PRODUCTS: SeedProductEntry[] = [
  // ── 1. نصف كيلو (12) ──
  konafaItem(
    'half_kunafa_cream',
    'كنافة كريمة (نصف كيلو)',
    'نصف كيلو',
    70,
    'kunafa_cream',
    'نصف كيلو كنافة ذهبية مقرمشة محشوة بالكريمة الطازجة من كنافة وبسبوسة.',
    { isBestSeller: true, unitLabel: 'نصف كيلو' }
  ),
  konafaItem(
    'half_kunafa_choco',
    'كنافة شوكولاتة (نصف كيلو)',
    'نصف كيلو',
    105,
    'kunafa_choco',
    'نصف كيلو كنافة مقرمشة غنية بصوص الشوكولاتة الفاخر.',
    { isBestSeller: true, unitLabel: 'نصف كيلو' }
  ),
  konafaItem(
    'half_kunafa_nabulsia',
    'كنافة نابلسية (نصف كيلو)',
    'نصف كيلو',
    140,
    'kunafa_cream',
    'نصف كيلو كنافة نابلسية أصيلة بالجبن العكاوي الساخن والشربات الخفيف.',
    { isBestSeller: true, unitLabel: 'نصف كيلو' }
  ),
  konafaItem(
    'half_basbosa_sada',
    'بسبوسة سادة (نصف كيلو)',
    'نصف كيلو',
    70,
    'basbosa_cream',
    'نصف كيلو بسبوسة سادة طازجة مرملة بالسمن البلدي.',
    { unitLabel: 'نصف كيلو' }
  ),
  konafaItem(
    'half_basbosa_nuts',
    'بسبوسة مكسرات (نصف كيلو)',
    'نصف كيلو',
    95,
    'kunafa_choco',
    'نصف كيلو بسبوسة بالسمن البلدي مغطاة بتشكيلة المكسرات المحمصة.',
    { isBestSeller: true, unitLabel: 'نصف كيلو' }
  ),
  konafaItem(
    'half_basbosa_sada_qishta',
    'بسبوسة سادة قشطة (نصف كيلو)',
    'نصف كيلو',
    105,
    'basbosa_cream',
    'نصف كيلو بسبوسة طازجة محشوة بطبقة غنية من القشطة البلدي.',
    { unitLabel: 'نصف كيلو' }
  ),
  konafaItem(
    'half_basbosa_nuts_qishta',
    'بسبوسة مكسرات قشطة (نصف كيلو)',
    'نصف كيلو',
    120,
    'basbosa_cream',
    'نصف كيلو بسبوسة بالمكسرات المحمصة والقشطة البلدي الطازجة.',
    { unitLabel: 'نصف كيلو' }
  ),
  konafaItem(
    'half_metdalaa',
    'متدلعة (نصف كيلو)',
    'نصف كيلو',
    75,
    'metdalaa_tray',
    'نصف كيلو متدلعة بطبقات البسبوسة والكنافة والكريمة والكراميل.',
    { isBestSeller: true, unitLabel: 'نصف كيلو' }
  ),
  konafaItem(
    'half_metdalaa_mango',
    'متدلعة مانجو (نصف كيلو)',
    'نصف كيلو',
    75,
    'metdalaa_tray',
    'نصف كيلو متدلعة بالكريمة وطبقة المانجو الطازجة.',
    { unitLabel: 'نصف كيلو' }
  ),
  konafaItem(
    'half_goulash_cream',
    'جلاش كريمة (نصف كيلو)',
    'نصف كيلو',
    70,
    'kunafa_cream',
    'نصف كيلو جلاش مورق مقرمش محشو بالكريمة الطازجة.',
    { unitLabel: 'نصف كيلو' }
  ),
  konafaItem(
    'giant_kunafa',
    'عملاق الكنافة',
    'نصف كيلو',
    295,
    'metdalaa_tray',
    'صينية عملاق الكنافة العائلية من كنافة وبسبوسة للمناسبات والتجمعات.',
    { isBestSeller: true, unitLabel: 'صينية' }
  ),
  konafaItem(
    'el_mangooga',
    'المنجوجة',
    'نصف كيلو',
    100,
    'basbosa_cream',
    'تحلية المنجوجة المميزة بالكنافة والكريمة والمانجو الطازج.',
    { isBestSeller: true, unitLabel: 'علبة' }
  ),

  // ── 2. عروض كنافة وبسبوسة الجبارة (7) ──
  konafaItem(
    'offer_plate_kunafa_cream',
    'طبق كنافة كريمة',
    'عروض كنافة وبسبوسة الجبارة',
    35,
    'kunafa_cream',
    'طبق كنافة مقرمشة محشوة بالكريمة الطازجة.',
    { isBestSeller: true, unitLabel: 'طبق' }
  ),
  konafaItem(
    'offer_plate_goulash_cream',
    'طبق جلاش كريمة',
    'عروض كنافة وبسبوسة الجبارة',
    35,
    'kunafa_cream',
    'طبق جلاش ذهبي مورق محشو بالكريمة الطازجة.',
    { unitLabel: 'طبق' }
  ),
  konafaItem(
    'offer_plate_basbosa_sada',
    'طبق بسبوسة سادة',
    'عروض كنافة وبسبوسة الجبارة',
    35,
    'basbosa_cream',
    'طبق بسبوسة سادة طازجة بالسمن البلدي.',
    { unitLabel: 'طبق' }
  ),
  konafaItem(
    'offer_plate_kunafa_choco',
    'طبق كنافة شوكولاتة',
    'عروض كنافة وبسبوسة الجبارة',
    50,
    'kunafa_choco',
    'طبق كنافة مقرمشة غنية بصوص الشوكولاتة.',
    { isBestSeller: true, unitLabel: 'طبق' }
  ),
  konafaItem(
    'offer_plate_kunafa_nabulsia',
    'طبق كنافة نابلسية',
    'عروض كنافة وبسبوسة الجبارة',
    75,
    'kunafa_cream',
    'طبق كنافة نابلسية ساخنة بالجبن العكاوي.',
    { unitLabel: 'طبق' }
  ),
  konafaItem(
    'offer_plate_basbosa_nuts',
    'طبق بسبوسة مكسرات',
    'عروض كنافة وبسبوسة الجبارة',
    50,
    'kunafa_choco',
    'طبق بسبوسة بالسمن البلدي والمكسرات المحمصة.',
    { unitLabel: 'طبق' }
  ),
  konafaItem(
    'offer_plate_metdalaa',
    'طبق متدلعة',
    'عروض كنافة وبسبوسة الجبارة',
    40,
    'metdalaa_tray',
    'طبق متدلعة بطبقات الكنافة والبسبوسة والكريمة والكراميل.',
    { isBestSeller: true, unitLabel: 'طبق' }
  ),

  // ── 3. الإضافات (7) ──
  konafaItem(
    'extra_lotus_sauce',
    'صوص لوتس',
    'الإضافات',
    25,
    'metdalaa_tray',
    'إضافة صوص لوتس بلجيكي غني على طبقك.',
    { unitLabel: 'إضافة' }
  ),
  konafaItem(
    'extra_pistachio_sauce',
    'صوص بيستاشيو',
    'الإضافات',
    30,
    'kunafa_cream',
    'إضافة صوص بيستاشيو (فستق) فاخر على طبقك.',
    { unitLabel: 'إضافة' }
  ),
  konafaItem(
    'extra_kinder_sauce',
    'صوص كيندر',
    'الإضافات',
    20,
    'kunafa_choco',
    'إضافة صوص كيندر كريمي على طبقك.',
    { unitLabel: 'إضافة' }
  ),
  konafaItem(
    'extra_nutella_sauce',
    'صوص نوتيلا',
    'الإضافات',
    20,
    'kunafa_choco',
    'إضافة صوص نوتيلا شوكولاتة بالبندق على طبقك.',
    { unitLabel: 'إضافة' }
  ),
  konafaItem(
    'extra_lotus_powder',
    'باودر لوتس',
    'الإضافات',
    20,
    'metdalaa_tray',
    'إضافة بسكويت لوتس مطحون مقرمش على طبقك.',
    { unitLabel: 'إضافة' }
  ),
  konafaItem(
    'extra_qishta',
    'قشطة',
    'الإضافات',
    25,
    'basbosa_cream',
    'إضافة قشطة بلدي طازجة على طبقك.',
    { unitLabel: 'إضافة' }
  ),
  konafaItem(
    'extra_honey',
    'عسل',
    'الإضافات',
    10,
    'kunafa_cream',
    'إضافة عسل طبيعي على طبقك.',
    { unitLabel: 'إضافة' }
  ),
];
