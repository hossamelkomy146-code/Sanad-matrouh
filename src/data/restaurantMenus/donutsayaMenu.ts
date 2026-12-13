import { SeedProductEntry } from '../baseSeedProducts';

const DONUTSAYA_MERCHANT_ID = 'matrouh-cafe-donutsaya';
const DONUTSAYA_MERCHANT_NAME = 'دونتساية - Donutsaya';

const IMG = (file: string) => `/assets/cafes/donutsaya/${file}.webp`;

function donutsayaItem(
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
    id: `donutsaya_${slug}`,
    name,
    description,
    category: 'restaurants_cafes',
    menuCategory,
    merchantId: DONUTSAYA_MERCHANT_ID,
    merchantShopName: DONUTSAYA_MERCHANT_NAME,
    basePrice,
    compareAtBasePrice: options?.compareAtBasePrice,
    costPrice: Math.round(basePrice * 0.72),
    stock: 90,
    unitLabel: options?.unitLabel ?? 'قطعة',
    imageUrl: IMG(imageFile),
    isBestSeller: Boolean(options?.isBestSeller),
    isOnOffer: Boolean(options?.isOnOffer),
    active: true,
    soldCount: options?.isBestSeller ? 185 : 52,
  };
}

/**
 * Complete menu for دونتساية - Donutsaya (مرسى مطروح)
 * 48 verified items across 6 sections with exact prices and real studio photography.
 */
export const DONUTSAYA_MENU_PRODUCTS: SeedProductEntry[] = [
  // ── 1. بوكسات دونات (4) ──
  donutsayaItem(
    'box_el_lamma',
    'بوكس اللمة - تشكيلة دونات',
    'بوكسات دونات',
    261,
    'box_el_lamma',
    'تشكيلة دونات فاخرة مثالية للمة والتجمعات بخصم 10% (بدلاً من 290 جنيه).',
    { isBestSeller: true, isOnOffer: true, compareAtBasePrice: 290, unitLabel: 'بوكس' }
  ),
  donutsayaItem(
    'box_best_seller',
    'بوكس البيست سيلر',
    'بوكسات دونات',
    300,
    'box_best_seller',
    'بوكس أشهر وأكثر نكهات دونتساية طلباً بحشوات وتوبينج متنوع.',
    { isBestSeller: true, unitLabel: 'بوكس' }
  ),
  donutsayaItem(
    'box_happiness',
    'بوكس السعادة - تشكيلة دونات متنوعة',
    'بوكسات دونات',
    290,
    'box_happiness',
    'تشكيلة دونات طازجة متنوعة من النوتيلا واللوتس والبستاشيو والأوريو.',
    { unitLabel: 'بوكس' }
  ),
  donutsayaItem(
    'box_four_season',
    'بوكس فور سيزون',
    'بوكسات دونات',
    200,
    'box_four_season',
    'بوكس دونات مشكل من 4 نكهات مميزة لمحبي التنوع.',
    { unitLabel: 'بوكس' }
  ),

  // ── 2. دونات كلاسيك وبامبوليني (15) ──
  donutsayaItem('donut_red_velvet', 'دونات ريد فليفت', 'دونات كلاسيك وبامبوليني', 65, 'donut_red_velvet', 'دونات ريد فيلفت هشة مغطاة بالكريمة والشوكولاتة.', { isBestSeller: true }),
  donutsayaItem('trio_crush', 'تريو كراش', 'دونات كلاسيك وبامبوليني', 65, 'trio_crush', 'دونات تريو كراش بنكهة البستاشيو والشوكولاتة والمكسرات.'),
  donutsayaItem('donut_marshmallow', 'دونات مارشميلو - شيكولاتة ومارشميلو', 'دونات كلاسيك وبامبوليني', 45, 'donut_marshmallow', 'دونات طازجة بطبقة جليز وردي وقطع المارشميلو.'),
  donutsayaItem('donut_oreo', 'دونات أوريو - شوكولاتة وأوريو مقرمش', 'دونات كلاسيك وبامبوليني', 45, 'donut_oreo', 'دونات مغطاة بالشوكولاتة وقطع بسكويت الأوريو المقرمش.'),
  donutsayaItem('donut_nutella', 'دونات نوتيلا - صوص شوكولاتة البندق', 'دونات كلاسيك وبامبوليني', 45, 'donut_nutella', 'دونات طازجة مغطاة بصوص شوكولاتة البندق النوتيلا.', { isBestSeller: true }),
  donutsayaItem('donut_kinder', 'دونات كيندر - مغطاة بشوكولاتة كيندر', 'دونات كلاسيك وبامبوليني', 50, 'donut_kinder', 'دونات ناعمة مغطاة بشوكولاتة كيندر الكريمية.'),
  donutsayaItem('donut_pistachio', 'دونات بستاشيو - كريمة فستق', 'دونات كلاسيك وبامبوليني', 60, 'donut_pistachio', 'دونات فاخرة مغطاة بكريمة الفستق البستاشيو الأصلية.', { isBestSeller: true }),
  donutsayaItem('donut_lotus', 'دونات لوتس - صوص وبسكويت لوتس', 'دونات كلاسيك وبامبوليني', 45, 'donut_lotus', 'دونات بصوص زبدة اللوتس وبسكويت لوتس مقرمش.'),
  donutsayaItem('donut_blueberry_cheesecake', 'دونات بلو بيري تشيز كيك - كريمة وتوت', 'دونات كلاسيك وبامبوليني', 60, 'donut_blueberry_cheesecake', 'دونات بكريمة التشيز كيك وصوص التوت الأزرق.'),
  donutsayaItem('bambolini_nutella', 'بامبوليني نوتيلا - بحشوة نوتيلا', 'دونات كلاسيك وبامبوليني', 50, 'bambolini_nutella', 'بامبوليني إيطالي هش محشو بشوكولاتة النوتيلا الغنية.', { isBestSeller: true }),
  donutsayaItem('bambolini_kinder', 'بامبوليني كيندر - بحشوة كيندر كريمي', 'دونات كلاسيك وبامبوليني', 50, 'bambolini_kinder', 'بامبوليني طازج محشو بكريمة الكيندر اللذيذة.'),
  donutsayaItem('donut_strawberry_cheesecake', 'دونات فراولة تشيز كيك', 'دونات كلاسيك وبامبوليني', 50, 'donut_strawberry_cheesecake', 'دونات بكريمة التشيز كيك وصوص الفراولة الطبيعي.'),
  donutsayaItem('donut_stuffed_oreo', 'دونات ستافد أوريو', 'دونات كلاسيك وبامبوليني', 45, 'donut_stuffed_oreo', 'دونات محشوة بكريمة الأوريو اللذيذة.'),
  donutsayaItem('donut_tiramisu', 'دونات تيراميسو - كريمة وقهوة', 'دونات كلاسيك وبامبوليني', 60, 'donut_tiramisu', 'دونات بطعم التيراميسو الإيطالي والكريمة والكاكاو.'),
  donutsayaItem('donut_boston_cream', 'دونات بوستن كريم - بحشوة كاسترد وشوكولاتة', 'دونات كلاسيك وبامبوليني', 60, 'donut_boston_cream', 'دونات بوستن كريم محشوة كاسترد فانيليا ومغطاة شوكولاتة.'),

  // ── 3. القهوة المثلجة (6) ──
  donutsayaItem('iced_latte', 'أيس لاتيه', 'القهوة المثلجة', 90, 'iced_latte', 'آيس لاتيه بارد بطبقات الإسبريسو والحليب في عبوة دونتساية.', { unitLabel: 'كان' }),
  donutsayaItem('iced_cappuccino', 'أيس كابتشينو', 'القهوة المثلجة', 100, 'iced_cappuccino', 'آيس كابتشينو مثلج وغني بالقهوة وفوم الحليب.', { unitLabel: 'كان' }),
  donutsayaItem('iced_spanish_latte', 'أيس سبانش لاتيه', 'القهوة المثلجة', 120, 'iced_spanish_latte', 'آيس سبانش لاتيه بالحليب المكثف المحلى والإسبريسو.', { isBestSeller: true, unitLabel: 'كان' }),
  donutsayaItem('iced_caramel_macchiato', 'أيس كراميل ماكياتو', 'القهوة المثلجة', 130, 'iced_caramel_macchiato', 'آيس كراميل ماكياتو بصوص الكراميل والإسبريسو المثلج.', { unitLabel: 'كان' }),
  donutsayaItem('iced_white_mocha', 'أيس وايت موكا', 'القهوة المثلجة', 120, 'iced_white_mocha', 'آيس وايت موكا بالشوكولاتة البيضاء والقهوة المثلجة.', { unitLabel: 'كان' }),
  donutsayaItem('iced_salted_caramel', 'أيس سولتد كراميل', 'القهوة المثلجة', 120, 'iced_salted_caramel', 'آيس سولتد كراميل بمذاق الكراميل المملح والإسبريسو.', { unitLabel: 'كان' }),

  // ── 4. الميلك شيك (6) ──
  donutsayaItem('milkshake_blueberry', 'ميلك شيك بلوبيري', 'الميلك شيك', 130, 'milkshake_blueberry', 'ميلك شيك بلوبيري كريمي مثلج ومنعش.', { unitLabel: 'كان' }),
  donutsayaItem('milkshake_vanilla', 'ميلك شيك فانيليا', 'الميلك شيك', 90, 'milkshake_vanilla', 'ميلك شيك فانيليا كلاسيكي غني وكريمي.', { unitLabel: 'كان' }),
  donutsayaItem('milkshake_caramel', 'ميلك شيك كراميل', 'الميلك شيك', 100, 'milkshake_caramel', 'ميلك شيك كراميل ناعم بصوص الكراميل الغني.', { unitLabel: 'كان' }),
  donutsayaItem('milkshake_nutella', 'ميلك شيك نوتيلا', 'الميلك شيك', 120, 'milkshake_nutella', 'ميلك شيك نوتيلا غني بشوكولاتة البندق.', { isBestSeller: true, unitLabel: 'كان' }),
  donutsayaItem('milkshake_kinder', 'ميلك شيك كيندر', 'الميلك شيك', 120, 'milkshake_kinder', 'ميلك شيك كيندر كريمي بطعم شوكولاتة الكيندر.', { unitLabel: 'كان' }),
  donutsayaItem('milkshake_lotus', 'ميلك شيك لوتس', 'الميلك شيك', 110, 'milkshake_lotus', 'ميلك شيك لوتس بزبدة وبسكويت اللوتس.', { unitLabel: 'كان' }),

  // ── 5. الموهيتو والسموزي (9) ──
  donutsayaItem('mojito_classic', 'موهيتو كلاسيك', 'الموهيتو والسموزي', 80, 'mojito_classic', 'موهيتو كلاسيك منعش بالليمون والنعناع الطازج.', { unitLabel: 'كان' }),
  donutsayaItem('mojito_pink_lemon', 'موهيتو بينك ليمون', 'الموهيتو والسموزي', 110, 'mojito_pink_lemon', 'موهيتو بينك ليمون فوار ومثلج بطعم منعش.', { unitLabel: 'كان' }),
  donutsayaItem('mojito_blue_curacao', 'موهيتو بلو كروسو', 'الموهيتو والسموزي', 110, 'mojito_blue_curacao', 'موهيتو بلو كروسو أزرق مثلج ومنعش.', { unitLabel: 'كان' }),
  donutsayaItem('mojito_passion_fruit', 'موهيتو باشون فروت', 'الموهيتو والسموزي', 110, 'mojito_passion_fruit', 'موهيتو باشون فروت استوائي بالصودا والنعناع.', { unitLabel: 'كان' }),
  donutsayaItem('mojito_blueberry', 'موهيتو بلوبيري', 'الموهيتو والسموزي', 110, 'mojito_blueberry', 'موهيتو توت أزرق بلوبيري مثلج ومنعش.', { unitLabel: 'كان' }),
  donutsayaItem('smoothie_blueberry', 'سموزي بلوبيري', 'الموهيتو والسموزي', 110, 'smoothie_blueberry', 'سموزي بلوبيري مثلج وطازج.', { unitLabel: 'كان' }),
  donutsayaItem('smoothie_strawberry', 'سموزي فراولة', 'الموهيتو والسموزي', 100, 'smoothie_strawberry', 'سموزي فراولة طبيعي بارد ومنعش.', { unitLabel: 'كان' }),
  donutsayaItem('smoothie_passion', 'سموزي باشون', 'الموهيتو والسموزي', 110, 'smoothie_passion', 'سموزي باشون فروت استوائي مثلج.', { unitLabel: 'كان' }),
  donutsayaItem('smoothie_mango', 'سموزي مانجا', 'الموهيتو والسموزي', 130, 'smoothie_mango', 'سموزي مانجا طبيعي كثيف ومثلج.', { isBestSeller: true, unitLabel: 'كان' }),

  // ── 6. المشروبات الساخنة (8) ──
  donutsayaItem('turkish_coffee', 'قهوة تركي', 'المشروبات الساخنة', 45, 'turkish_coffee', 'قهوة تركي طازجة بوش غني على الطريقة الأصلية.', { unitLabel: 'كوب' }),
  donutsayaItem('french_coffee', 'قهوة فرنساوي', 'المشروبات الساخنة', 60, 'french_coffee', 'قهوة فرنساوي ساخنة بالحليب الكريمي.', { unitLabel: 'كوب' }),
  donutsayaItem('hot_chocolate', 'هوت شوكليت', 'المشروبات الساخنة', 80, 'hot_chocolate', 'هوت شوكليت غني مغطى بالكريمة وصوص الشوكولاتة.', { isBestSeller: true, unitLabel: 'كوب' }),
  donutsayaItem('espresso_single', 'إسبريسو سنجل', 'المشروبات الساخنة', 50, 'espresso_single', 'شوت إسبريسو إيطالي مركز.', { unitLabel: 'كوب' }),
  donutsayaItem('espresso_double', 'إسبريسو دبل', 'المشروبات الساخنة', 70, 'espresso_double', 'دبل شوت إسبريسو مركز بكريمة ذهبية.', { unitLabel: 'كوب' }),
  donutsayaItem('latte', 'لاتيه', 'المشروبات الساخنة', 80, 'latte', 'كافيه لاتيه ساخن بحليب مبخر ناعم.', { unitLabel: 'كوب' }),
  donutsayaItem('cappuccino', 'كابتشينو', 'المشروبات الساخنة', 80, 'cappuccino', 'كابتشينو ساخن متوازن بفوم الحليب الكثيف.', { unitLabel: 'كوب' }),
  donutsayaItem('flat_white', 'فلات وايت', 'المشروبات الساخنة', 95, 'flat_white', 'فلات وايت مزدوج الإسبريسو مع ميكروفوم حريري.', { unitLabel: 'كوب' }),
];
