import { SeedProductEntry } from '../baseSeedProducts';

const PZ_MERCHANT_ID = 'matrouh-rest-potato-zalabya';
const PZ_MERCHANT_NAME = 'Potato & Zalabya';

function pzItem(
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
    id: `pz_${slug}`,
    name,
    description,
    category: 'restaurants_cafes',
    menuCategory,
    merchantId: PZ_MERCHANT_ID,
    merchantShopName: PZ_MERCHANT_NAME,
    basePrice,
    ...(options?.compareAtBasePrice ? { compareAtBasePrice: options.compareAtBasePrice } : {}),
    costPrice: Math.round(basePrice * 0.74),
    stock: 50,
    unitLabel: options?.unitLabel ?? 'قطعة',
    imageUrl: `/assets/menus/potato-zalabya/${imageFile}`,
    isBestSeller: Boolean(options?.isBestSeller),
    isOnOffer: Boolean(options?.isOnOffer),
    active: true,
    soldCount: options?.isOnOffer ? 132 : options?.isBestSeller ? 84 : 31,
  };
}

/**
 * Complete menu for Potato & Zalabya (مرسى مطروح) — 28 items across 5 sections,
 * including 4 redesigned Winter Offers and Sanad studio-restyled photos.
 */
export const POTATO_ZALABYA_MENU_PRODUCTS: SeedProductEntry[] = [
  // ── عروض الشتاء (4) ──
  pzItem(
    'offer_mix',
    'عرض الميكس',
    'عروض الشتاء',
    100,
    'offer-mix.webp',
    'عرض التوفير بخصم 50 جنيه: علبة زلابية نوتيلا مقرمشة وطازجة مع وافل نوتيلا ساخن غني بالشوكولاتة والبندق.',
    { isBestSeller: true, isOnOffer: true, compareAtBasePrice: 150, unitLabel: 'عرض' }
  ),
  pzItem(
    'offer_lamet_elsheta',
    'لمة الشتاء',
    'عروض الشتاء',
    250,
    'offer-lamet-elsheta.webp',
    'بوكس العيلة والصحاب بخصم 90 جنيه: 2 ساندوتش تورتيلا ستريبس محمص مع علبة زلابية نوتيلا وعلبة زلابية بستاشيو.',
    { isBestSeller: true, isOnOffer: true, compareAtBasePrice: 340, unitLabel: 'بوكس عرض' }
  ),
  pzItem(
    'offer_dalaa_elsheta',
    'دلع الشتاء',
    'عروض الشتاء',
    130,
    'offer-dalaa-elsheta.webp',
    'عرض السندوتشات بخصم 40 جنيه: 2 ساندوتش تورتيلا محمص بحشوة ستريبس مقرمش وجبنة شيدر سايحة وصوص مميز.',
    { isBestSeller: true, isOnOffer: true, compareAtBasePrice: 170, unitLabel: 'عرض' }
  ),
  pzItem(
    'offer_layali_elsheta',
    'ليالي الشتاء',
    'عروض الشتاء',
    150,
    'offer-layali-elsheta.webp',
    'سهرة الحلويات بخصم 50 جنيه: وافل نوتيلا بصوص الشوكولاتة البيضاء مع علبة زلابية غارقة في صوص الشوكولاتة.',
    { isBestSeller: true, isOnOffer: true, compareAtBasePrice: 200, unitLabel: 'عرض' }
  ),

  // ── بطاطس وفرايز (3) ──
  pzItem(
    'fries_packet',
    'باكت بطاطس',
    'بطاطس وفرايز',
    50,
    'fries-packet.webp',
    'بطاطس محمرة ذهبية مقرمشة وساخنة متبلة بتوابل خفيفة.',
    { unitLabel: 'باكت' }
  ),
  pzItem(
    'cheese_fries',
    'بطاطس جبنة',
    'بطاطس وفرايز',
    60,
    'cheese-fries.webp',
    'بطاطس فرايز مقرمشة مغطاة بطبقة غنية من صوص الجبنة الشيدر السايحة والجبنة المبشورة.',
    { isBestSeller: true, unitLabel: 'طبق' }
  ),
  pzItem(
    'chicken_fries',
    'تشيكن فرايز',
    'بطاطس وفرايز',
    100,
    'chicken-fries.webp',
    'باكت بطاطس محمرة محملة بقطع الفراخ الكرسبي المقرمشة وصوص الجبنة الشيدر والهالبينو.',
    { isBestSeller: true, unitLabel: 'طبق' }
  ),

  // ── سندوتشات (4) ──
  pzItem(
    'strips_regular',
    'ساندوتش ستريبس عادي',
    'سندوتشات',
    100,
    'strips-regular.webp',
    'ساندوتش تورتيلا محمص محشي بقطع تشيكن ستريبس مقرمشة مع صوص الجبنة الكريمي.',
    { isBestSeller: true, unitLabel: 'ساندوتش' }
  ),
  pzItem(
    'strips_spicy',
    'ساندوتش ستريبس حار',
    'سندوتشات',
    100,
    'strips-spicy.webp',
    'ساندوتش تورتيلا محمص بحشوة تشيكن ستريبس متبل بالصوص الحار لمحبي الطعم السبايسي.',
    { unitLabel: 'ساندوتش' }
  ),
  pzItem(
    'egg_dog_sandwich',
    'ساندوتش بيض دوج',
    'سندوتشات',
    70,
    'egg-dog-sandwich.webp',
    'ساندوتش تورتيلا محمص محشي بخليط البيض الساخن وقطع الهوت دوج والجبنة السايحة.',
    { unitLabel: 'ساندوتش' }
  ),
  pzItem(
    'cheese_fries_sandwich',
    'ساندوتش بطاطس بالجبنة',
    'سندوتشات',
    50,
    'cheese-fries-sandwich.webp',
    'ساندوتش تورتيلا محمص محشي ببطاطس مقرمشة غارقة في صوص الجبنة الشيدر.',
    { unitLabel: 'ساندوتش' }
  ),

  // ── وافل (7) ──
  pzItem(
    'waffle_nutella',
    'وافل نوتيلا',
    'وافل',
    80,
    'waffle-nutella.webp',
    'وافل بلجيكي طازج وهش مغطى بطبقة غنية من شوكولاتة النوتيلا السايحة.',
    { isBestSeller: true, unitLabel: 'وافل' }
  ),
  pzItem(
    'waffle_white_choc',
    'وافل شيكولاتة بيضاء',
    'وافل',
    80,
    'waffle-white-choc.webp',
    'وافل ساخن ومقرمش مغطى بصوص الشوكولاتة البيضاء الكريمية وقطع الشوكولاتة البيضاء.',
    { unitLabel: 'وافل' }
  ),
  pzItem(
    'waffle_lotus',
    'وافل لوتس',
    'وافل',
    90,
    'waffle-lotus.webp',
    'وافل ذهبي مقرمش مغطى بزبدة اللوتس بيسكوف الغنية مع قطعة بسكويت لوتس.',
    { isBestSeller: true, unitLabel: 'وافل' }
  ),
  pzItem(
    'waffle_kinder',
    'وافل كندر',
    'وافل',
    90,
    'waffle-kinder.webp',
    'وافل ساخن مغطى بصوص كندر الكريمي ومزين بقطع شوكولاتة كندر الغنية.',
    { unitLabel: 'وافل' }
  ),
  pzItem(
    'waffle_nutella_banana',
    'وافل نوتيلا وموز',
    'وافل',
    80,
    'waffle-nutella-banana.webp',
    'وافل بلجيكي طازج بطبقة نوتيلا غنية وشرائح موز طازجة.',
    { unitLabel: 'وافل' }
  ),
  pzItem(
    'waffle_nutella_nuts',
    'وافل نوتيلا ومكسرات',
    'وافل',
    100,
    'waffle-nutella-nuts.webp',
    'وافل مقرمش بشوكولاتة النوتيلا السايحة ورشة وفيرة من المكسرات المحمصة المقرمشة.',
    { unitLabel: 'وافل' }
  ),
  pzItem(
    'waffle_pistachio',
    'وافل بستاشيو',
    'وافل',
    120,
    'waffle-pistachio.webp',
    'وافل فاخر مغطى بصوص زبدة الفستق الكريمي ورشة غنية من الفستق المجروش.',
    { isBestSeller: true, unitLabel: 'وافل' }
  ),

  // ── زلابية وبوكسات (10) ──
  pzItem(
    'zalabya_honey',
    'زلابية عسل',
    'زلابية وبوكسات',
    40,
    'zalabya-honey.webp',
    'كرات زلابية ذهبية مقرمشة من الخارج وطرية من الداخل مسقية بالشربات والعسل.',
    { unitLabel: 'علبة' }
  ),
  pzItem(
    'zalabya_sugar',
    'زلابية سكر',
    'زلابية وبوكسات',
    40,
    'zalabya-sugar.webp',
    'زلابية طازجة وساخنة مرشوشة بالسكر البودرة الناعم.',
    { unitLabel: 'علبة' }
  ),
  pzItem(
    'zalabya_nutella',
    'زلابية نوتيلا',
    'زلابية وبوكسات',
    50,
    'zalabya-nutella.webp',
    'زلابية مقرمشة غارقة في صوص شوكولاتة النوتيلا الغني.',
    { isBestSeller: true, unitLabel: 'علبة' }
  ),
  pzItem(
    'zalabya_white_choc',
    'زلابية شوكولاتة بيضاء',
    'زلابية وبوكسات',
    50,
    'zalabya-white-choc.webp',
    'زلابية ذهبية مقرمشة مغطاة بصوص الشوكولاتة البيضاء الناعمة.',
    { unitLabel: 'علبة' }
  ),
  pzItem(
    'zalabya_lotus',
    'زلابية لوتس',
    'زلابية وبوكسات',
    50,
    'zalabya-lotus.webp',
    'زلابية طازجة مغطاة بصوص زبدة اللوتس الكراميل وبسكويت اللوتس المطحون.',
    { unitLabel: 'علبة' }
  ),
  pzItem(
    'zalabya_kinder',
    'زلابية كندر',
    'زلابية وبوكسات',
    50,
    'zalabya-kinder.webp',
    'زلابية مقرمشة غارقة في صوص شوكولاتة كندر الكريمي المميز.',
    { unitLabel: 'علبة' }
  ),
  pzItem(
    'zalabya_pistachio',
    'زلابية بستاشيو',
    'زلابية وبوكسات',
    60,
    'zalabya-pistachio.webp',
    'زلابية طازجة مغطاة بصوص البستاشيو الفاخر ورشة فستق مجروش.',
    { isBestSeller: true, unitLabel: 'علبة' }
  ),
  pzItem(
    'zalabya_dopamine',
    'زلابية دوبامين',
    'زلابية وبوكسات',
    80,
    'zalabya-dopamine.webp',
    'بوكس مشاركة لعشاق الشوكولاتة يجمع زلابية بالنوتيلا والشوكولاتة البيضاء وبسكويت الكوكيز المقرمش.',
    { isBestSeller: true, unitLabel: 'بوكس' }
  ),
  pzItem(
    'mix_saada',
    'مكس السعادة',
    'زلابية وبوكسات',
    80,
    'mix-saada.webp',
    'بوكس زلابية مشكل بأشهى الصوصات (نوتيلا، شوكولاتة بيضاء، كراميل ولوتس، وعسل) في علبة واحدة.',
    { isBestSeller: true, unitLabel: 'بوكس' }
  ),
  pzItem(
    'ultra_pistachio',
    'ألترا بستاشيو',
    'زلابية وبوكسات',
    100,
    'ultra-pistachio.webp',
    'بوكس زلابية ألترا بستاشيو كبير لعشاق الفستق، غني بصوص البستاشيو الكريمي والشوكولاتة البيضاء.',
    { isBestSeller: true, unitLabel: 'بوكس' }
  ),
];
