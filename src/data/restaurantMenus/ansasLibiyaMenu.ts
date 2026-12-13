import { SeedProductEntry } from '../baseSeedProducts';

const ANSAS_MERCHANT_ID = 'matrouh-rest-ansas-libiya';
const ANSAS_MERCHANT_NAME = 'أنصاص ليبية';

function ansasItem(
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
    id: `ansas_libiya_${slug}`,
    name,
    description,
    category: 'restaurants_cafes',
    menuCategory,
    merchantId: ANSAS_MERCHANT_ID,
    merchantShopName: ANSAS_MERCHANT_NAME,
    basePrice,
    costPrice: Math.round(basePrice * 0.72),
    stock: 70,
    unitLabel: options?.unitLabel ?? 'نص سندوتش',
    imageUrl,
    isBestSeller: Boolean(options?.isBestSeller),
    isOnOffer: false,
    active: true,
    soldCount: options?.isBestSeller ? 168 : 54,
  };
}

/**
 * Complete active menu for مطعم أنصاص ليبية (مرسى مطروح)
 * 35 verified items across 4 sections: Libyan half-baguettes, Libyan desserts, and cold Libyan drinks.
 */
export const ANSAS_LIBIYA_MENU_PRODUCTS: SeedProductEntry[] = [
  // ── أنصاص لحوم وفراخ وكبدة (14) ──
  ansasItem(
    'mafroum',
    'نص مفروم',
    'أنصاص لحوم وفراخ وكبدة',
    35,
    '/assets/menus/ansas-libiya/libyan-sandwiches.webp',
    'نص رغيف ليبي محشو لحم بلدي مفروم متبل ساخن.',
    { isBestSeller: true }
  ),
  ansasItem(
    'mafroum_eggs_cheese',
    'نص مفروم بيض وجبنة',
    'أنصاص لحوم وفراخ وكبدة',
    45,
    '/assets/menus/ansas-libiya/libyan-sandwiches.webp',
    'نص لحم بلدي مفروم مع بيض وجبنة ذائبة وتوابل ليبية.',
    { isBestSeller: true }
  ),
  ansasItem(
    'haraimi_tuna',
    'نص حرايمي (تونة بالدمعة)',
    'أنصاص لحوم وفراخ وكبدة',
    40,
    '/assets/menus/ansas-libiya/libyan-sandwiches.webp',
    'نص حرايمي ليبي أصيل بتونة مطهوة في دمعة الطماطم الحارة والكمون والزيتون.',
    { isBestSeller: true }
  ),
  ansasItem(
    'qalaya_meat',
    'نص قلايا لحم',
    'أنصاص لحوم وفراخ وكبدة',
    50,
    '/assets/menus/ansas-libiya/libyan-sandwiches.webp',
    'نص قلايا لحم بلدي طازج محمر بالفلفل والتوابل الليبية الأصيلة.',
    { isBestSeller: true }
  ),
  ansasItem(
    'qalaya_chicken',
    'نص قلايا فراخ',
    'أنصاص لحوم وفراخ وكبدة',
    40,
    '/assets/menus/ansas-libiya/libyan-sandwiches.webp',
    'نص قلايا قطع فراخ متبلة ومشوحة مع الفلفل والتوابل.'
  ),
  ansasItem(
    'qalaya_lamb_liver',
    'نص قلايا كبد ضاني',
    'أنصاص لحوم وفراخ وكبدة',
    55,
    '/assets/menus/el-ahrar/sandwich-liver.webp',
    'نص قلايا كبد ضاني برقي طازج محمر بالثوم والفلفل والتوابل الليبية.',
    { isBestSeller: true }
  ),
  ansasItem(
    'kebda',
    'نص كبدة',
    'أنصاص لحوم وفراخ وكبدة',
    30,
    '/assets/menus/el-ahrar/sandwich-liver.webp',
    'نص كبدة بلدي متبلة بالفلفل الأخضر والليمون.'
  ),
  ansasItem(
    'chicken_liver',
    'نص كبدة فراخ',
    'أنصاص لحوم وفراخ وكبدة',
    30,
    '/assets/menus/abu-hamama/plate-liver.webp',
    'نص كبدة فراخ طازجة مشوحة بالبصل والفلفل والتوابل.'
  ),
  ansasItem(
    'sogoq_khalta',
    'نص سجق خلطة',
    'أنصاص لحوم وفراخ وكبدة',
    35,
    '/assets/menus/el-ahrar/sandwich-sausage.webp',
    'نص سجق بلدي بالخلطة الحارة والفلفل والطماطم.',
    { isBestSeller: true }
  ),
  ansasItem(
    'burger',
    'نص برجر',
    'أنصاص لحوم وفراخ وكبدة',
    45,
    '/assets/menus/savor/beef-classic.webp',
    'نص برجر لحم بلدي مشوي مع خضار وصوص طازج.'
  ),
  ansasItem(
    'burger_eggs_cheese',
    'نص برجر بيض وجبنة',
    'أنصاص لحوم وفراخ وكبدة',
    55,
    '/assets/menus/savor/beef-cheese.webp',
    'نص برجر لحم بلدي مع بيض مقلي وجبنة ذائبة.',
    { isBestSeller: true }
  ),
  ansasItem(
    'pane',
    'نص بانية',
    'أنصاص لحوم وفراخ وكبدة',
    40,
    '/assets/menus/deli/chicken-crispy-kaiser.webp',
    'نص صدور فراخ بانية مقرمشة مع سلطة وصوص.'
  ),
  ansasItem(
    'pane_cheese',
    'نص بانية جبنة',
    'أنصاص لحوم وفراخ وكبدة',
    50,
    '/assets/menus/savor/chicken-cheese.webp',
    'نص فراخ بانية مقرمشة مع شريحة جبنة ذائبة.'
  ),
  ansasItem(
    'eggs_pastrami',
    'نص بيض بسطرمة',
    'أنصاص لحوم وفراخ وكبدة',
    30,
    '/assets/menus/abu-hamama/plate-eggs-pastrami.webp',
    'نص بيض بلدي ساخن مع شرائح بسطرمة بالسمن.'
  ),

  // ── أنصاص بطاطس وجبن وحلو (10) ──
  ansasItem(
    'mbattana_potato',
    'نص بطاطس مبطنة',
    'أنصاص بطاطس وجبن وحلو',
    25,
    '/assets/menus/kabsa-barqa/mbatana-potato.webp',
    'نص بطاطس مبطنة ليبية مقرمشة محشوة لحم مفروم متبل ومقلية ذهبية.',
    { isBestSeller: true }
  ),
  ansasItem(
    'batates',
    'نص بطاطس',
    'أنصاص بطاطس وجبن وحلو',
    30,
    '/assets/menus/sandwiches-morsy/batates-fino.webp',
    'نص بطاطس صوابع محمرة مقرمشة ساخنة.'
  ),
  ansasItem(
    'batates_cheese',
    'نص بطاطس جبنة',
    'أنصاص بطاطس وجبن وحلو',
    35,
    '/assets/menus/abu-hamama/side-fries-cheese-packet.webp',
    'نص بطاطس محمرة مغطاة بالجبنة الذائبة.'
  ),
  ansasItem(
    'fasolia',
    'نص فاصوليا',
    'أنصاص بطاطس وجبن وحلو',
    30,
    '/assets/menus/el-ahrar/plate-beans.webp',
    'نص فاصوليا مطبوخة بالصلصة المتبلة على الطريقة الليبية.'
  ),
  ansasItem(
    'gebna_turky',
    'نص جبنة تركي',
    'أنصاص بطاطس وجبن وحلو',
    25,
    '/assets/menus/abu-hamama/side-cheese-tomato.webp',
    'نص جبنة تركي (رومي) قديمة ساخنة.'
  ),
  ansasItem(
    'gebna_neston',
    'نص جبنة نستون',
    'أنصاص بطاطس وجبن وحلو',
    25,
    '/assets/menus/abu-hamama/side-cheese-tomato.webp',
    'نص جبنة نستون كريمي طازجة.'
  ),
  ansasItem(
    'eggs_cheese',
    'نص بيض جبنة',
    'أنصاص بطاطس وجبن وحلو',
    25,
    '/assets/menus/abu-hamama/plate-omelette.webp',
    'نص أومليت بيض ساخن بالجبنة الذائبة.'
  ),
  ansasItem(
    'sakalans',
    'نص سكلانس',
    'أنصاص بطاطس وجبن وحلو',
    30,
    '/assets/menus/ansas-libiya/libyan-desserts.webp',
    'نص سكلانس غني بالقشطة والحلاوة والمربى والعسل.'
  ),
  ansasItem(
    'halawa_qeshta',
    'نص حلاوة بالقشطة',
    'أنصاص بطاطس وجبن وحلو',
    25,
    '/assets/menus/ansas-libiya/libyan-desserts.webp',
    'نص حلاوة طحينية طازجة مع قشطة بلدي.'
  ),
  ansasItem(
    'jam_qeshta',
    'نص مربى بالقشطة',
    'أنصاص بطاطس وجبن وحلو',
    25,
    '/assets/menus/ansas-libiya/libyan-desserts.webp',
    'نص مربى طبيعية مع قشطة بلدي طازجة.'
  ),

  // ── الحلو الليبي (5) ──
  ansasItem(
    'mafrouka',
    'مفروكة',
    'الحلو الليبي',
    70,
    '/assets/menus/kabsa-barqa/mafrouka.webp',
    'مفروكة ليبية أصيلة بالسمن البلدي والتمر والمكسرات.',
    { isBestSeller: true, unitLabel: 'طبق' }
  ),
  ansasItem(
    'mathrouda_honey',
    'مثرودة بالعسل',
    'الحلو الليبي',
    85,
    '/assets/menus/ansas-libiya/libyan-desserts.webp',
    'مثرودة ليبية دافئة بالسمن البلدي والعسل الطبيعي.',
    { unitLabel: 'طبق' }
  ),
  ansasItem(
    'mathrouda_honey_nuts',
    'مثرودة عسل مكسرات',
    'الحلو الليبي',
    95,
    '/assets/menus/ansas-libiya/libyan-desserts.webp',
    'مثرودة ليبية فاخرة بالعسل والسمن البلدي وتشكيلة مكسرات محمصة.',
    { isBestSeller: true, unitLabel: 'طبق' }
  ),
  ansasItem(
    'laban',
    'لبن',
    'الحلو الليبي',
    20,
    '/assets/menus/kabsa-barqa/ayran-glass.webp',
    'كوب لبن طازج بارد.',
    { unitLabel: 'كوب' }
  ),
  ansasItem(
    'aseeda',
    'عصيدة',
    'الحلو الليبي',
    105,
    '/assets/menus/kabsa-barqa/aseeda.webp',
    'عصيدة ليبية أصيلة ساخنة بالسمن البلدي والعسل الطبيعي أو الرب.',
    { isBestSeller: true, unitLabel: 'طبق' }
  ),

  // ── مشروبات ليبية ساقعة (6) ──
  ansasItem(
    'drink_shani',
    'شاني',
    'مشروبات ليبية ساقعة',
    40,
    '/assets/menus/ansas-libiya/libyan-drinks.webp',
    'مشروب شاني بنكهة الفواكه التوتية مثلج.',
    { isBestSeller: true, unitLabel: 'عبوة' }
  ),
  ansasItem(
    'drink_bitter',
    'بيتر',
    'مشروبات ليبية ساقعة',
    60,
    '/assets/menus/ansas-libiya/libyan-drinks.webp',
    'مشروب بيتر غازي منعش ومثلج.',
    { unitLabel: 'زجاجة' }
  ),
  ansasItem(
    'drink_suntop',
    'سان توب',
    'مشروبات ليبية ساقعة',
    15,
    '/assets/menus/ansas-libiya/libyan-drinks.webp',
    'عصير سان توب برتقال بارد.',
    { unitLabel: 'عبوة' }
  ),
  ansasItem(
    'drink_water',
    'مياه',
    'مشروبات ليبية ساقعة',
    10,
    '/assets/menus/shawarma-masri/water.webp',
    'زجاجة مياه معدنية باردة.',
    { unitLabel: 'زجاجة' }
  ),
  ansasItem(
    'drink_cola',
    'كولا',
    'مشروبات ليبية ساقعة',
    20,
    '/assets/menus/kabsa-barqa/cola.webp',
    'مشروب كولا غازي مثلج.',
    { unitLabel: 'عبوة' }
  ),
  ansasItem(
    'drink_big',
    'بيج',
    'مشروبات ليبية ساقعة',
    10,
    '/assets/menus/ansas-libiya/libyan-drinks.webp',
    'مشروب بيج غازي ساقع.',
    { unitLabel: 'عبوة' }
  ),
];
