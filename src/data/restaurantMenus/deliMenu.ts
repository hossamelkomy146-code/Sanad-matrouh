import { SeedProductEntry } from '../baseSeedProducts';

const DELI_MERCHANT_ID = 'matrouh-rest-deli-burger';
const DELI_MERCHANT_NAME = 'Deli';

function deliItem(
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
    id: `deli_${slug}`,
    name,
    description,
    category: 'restaurants_cafes',
    menuCategory,
    merchantId: DELI_MERCHANT_ID,
    merchantShopName: DELI_MERCHANT_NAME,
    basePrice,
    costPrice: Math.round(basePrice * 0.74),
    stock: 50,
    unitLabel: options?.unitLabel ?? 'سندوتش',
    imageUrl: `/assets/menus/deli/${imageFile}`,
    isBestSeller: Boolean(options?.isBestSeller),
    isOnOffer: false,
    active: true,
    soldCount: options?.isBestSeller ? 92 : 34,
  };
}

/**
 * Complete menu for Deli (ديلي برجر — مرسى مطروح) — 34 items across 4 sections,
 * with AI-generated studio loaded fries and Sanad warm studio-restyled photography.
 */
export const DELI_MENU_PRODUCTS: SeedProductEntry[] = [
  // ── برجر لحم (8) ──
  deliItem(
    'beef_cheese_burger',
    'برجر جبنة',
    'برجر لحم',
    140,
    'beef-cheese-burger.webp',
    'برجر لحم بقري طازج مشوي على الجريل مع طبقة جبنة شيدر سايحة وخس وطماطم وصوص ديلي الخاص.',
    { isBestSeller: true }
  ),
  deliItem(
    'beef_smoked_burger',
    'برجر مدخن',
    'برجر لحم',
    145,
    'beef-smoked-burger.webp',
    'برجر لحم عصاري مع شرائح اللحم المدخن والجبنة الشيدر وصوص الباربيكيو المدخن الغني.',
    { isBestSeller: true }
  ),
  deliItem(
    'beef_bacon_burger',
    'باكون برجر',
    'برجر لحم',
    145,
    'beef-bacon-burger.webp',
    'برجر لحم مشوي محمل بشرائح البيف باكون المقرمش والجبنة الشيدر الذائبة وصوص الشواء.'
  ),
  deliItem(
    'beef_mushroom_burger',
    'مشروم برجر',
    'برجر لحم',
    145,
    'beef-mushroom-burger.webp',
    'برجر لحم بقري طازج غارق في صوص المشروم السوتيه الكريمي وشريحة جبنة سايحة.',
    { isBestSeller: true }
  ),
  deliItem(
    'beef_blue_cheese_burger',
    'بلو تشيز برجر',
    'برجر لحم',
    145,
    'beef-blue-cheese-burger.webp',
    'برجر لحم مشوي بصوص البلو تشيز الفاخر مع خس وطماطم ومخلل في خبز كايزر بالسمسم.'
  ),
  deliItem(
    'beef_gladiator_burger',
    'جلادياتور برجر',
    'برجر لحم',
    185,
    'beef-gladiator-burger.webp',
    'برجر جلادياتور القوي بقطعة لحم مشوية غنية مع بيف باكون وجبنة شيدر مضاعفة وخضروات طازجة وصوص خاص.',
    { isBestSeller: true }
  ),
  deliItem(
    'beef_onion_rings_burger',
    'برجر حلقات البصل',
    'برجر لحم',
    190,
    'beef-onion-rings-burger.webp',
    'برجر لحم مشوي مع حلقات البصل الذهبية المقرمشة وجبنة شيدر سايحة وصوص باربيكيو.'
  ),
  deliItem(
    'beef_pizza_burger',
    'بيتزا برجر',
    'برجر لحم',
    190,
    'beef-pizza-burger.webp',
    'ابتكار ديلي المميز: برجر لحم مشوي تعلوه طبقة بيتزا بالجبنة الموتزاريلا السايحة والبيبروني والزيتون.'
  ),

  // ── برجر فراخ (18) ──
  deliItem(
    'chicken_burger',
    'برجر فراخ',
    'برجر فراخ',
    90,
    'chicken-burger.webp',
    'برجر فراخ ذهبي مقرمش مع الجبنة الشيدر والخس الطازج وصوص المايونيز الكريمي.',
    { isBestSeller: true }
  ),
  deliItem(
    'chicken_mushroom_burger',
    'فراخ مشروم',
    'برجر فراخ',
    110,
    'chicken-mushroom-burger.webp',
    'برجر فراخ مقرمش مغطى بصوص المشروم الطازج والجبنة السايحة مع خس طازج.'
  ),
  deliItem(
    'chicken_smoked_burger',
    'فراخ مدخن',
    'برجر فراخ',
    110,
    'chicken-smoked-burger.webp',
    'برجر فراخ كرسبي مع شرائح التركي والبيف المدخن وصوص الباربيكيو والجبنة الشيدر.'
  ),
  deliItem(
    'chicken_crispy_kaiser',
    'كرسبي كايزر',
    'برجر فراخ',
    120,
    'chicken-crispy-kaiser.webp',
    'قطعة دجاج كرسبي ذهبية مقرمشة في خبز كايزر طري بالسمسم مع خس وصوص الجبنة الشيدر.',
    { isBestSeller: true }
  ),
  deliItem(
    'chicken_zinger_kaiser',
    'زنجر كايزر',
    'برجر فراخ',
    125,
    'chicken-zinger-kaiser.webp',
    'فيليه دجاج زنجر حار ومقرمش مع الخس والجبنة والصوص السبايسي في خبز كايزر طازج.',
    { isBestSeller: true }
  ),
  deliItem(
    'chicken_jalapeno_burger',
    'تشيكن هالبينو',
    'برجر فراخ',
    135,
    'chicken-jalapeno-burger.webp',
    'برجر فراخ مقرمش محمل بشرائح فلفل الهالبينو الحار والجبنة الشيدر الذائبة.'
  ),
  deliItem(
    'chicken_onion_rings_burger',
    'برجر فراخ حلقات بصل',
    'برجر فراخ',
    135,
    'chicken-onion-rings-burger.webp',
    'برجر دجاج مقرمش مع حلقات البصل الذهبية وصوص الجبنة والباربيكيو.'
  ),
  deliItem(
    'chicken_blue_burger',
    'تشيكن بلو',
    'برجر فراخ',
    135,
    'chicken-blue-burger.webp',
    'دجاج كرسبي متبل مع صوص البلو تشيز الكريمي والبيف باكون والخضروات الطازجة.'
  ),
  deliItem(
    'chicken_pizza_burger',
    'بيتزا برجر فراخ',
    'برجر فراخ',
    140,
    'chicken-pizza-burger.webp',
    'برجر فراخ كرسبي بطبقة بيتزا غنية من الموتزاريلا السايحة والبيبروني والزيتون.'
  ),
  deliItem(
    'chicken_master_cheese',
    'ماستر تشيز',
    'برجر فراخ',
    140,
    'chicken-master-cheese.webp',
    'دجاج مقرمش غارق بالكامل في شلال من صوص الجبنة الشيدر السايحة والجبنة الكريمية.',
    { isBestSeller: true }
  ),
  deliItem(
    'chicken_crispy_mushroom',
    'تشيكن كرسبي مشروم',
    'برجر فراخ',
    155,
    'chicken-crispy-mushroom.webp',
    'فيليه دجاج كرسبي سميك مغطى بالمشروم السوتيه وصوص الجبنة الشيدر في خبز بريوش بالسمسم.'
  ),
  deliItem(
    'chicken_crispy_smoked',
    'تشيكن كرسبي مدخن',
    'برجر فراخ',
    155,
    'chicken-crispy-smoked.webp',
    'فيليه دجاج كرسبي مقرمش مع شرائح اللحم المدخن وجبنة شيدر ذائبة وصوص مدخن.'
  ),
  deliItem(
    'chicken_crunchy_pizza',
    'كرانشي بيتزا',
    'برجر فراخ',
    155,
    'chicken-crunchy-pizza.webp',
    'فيليه كرانشي مقرمش بطبقة بيتزا ساخنة من الموتزاريلا والبيبروني والزيتون وصوص البيتزا.'
  ),
  deliItem(
    'chicken_double_crispy',
    'دبل كرسبي',
    'برجر فراخ',
    185,
    'chicken-double-crispy.webp',
    'قطعتان من الدجاج الكرسبي المقرمش مع طبقتين جبنة شيدر وخس وصوص ديلي الخاص.',
    { isBestSeller: true }
  ),
  deliItem(
    'chicken_grand',
    'جراند تشيكن',
    'برجر فراخ',
    190,
    'chicken-grand.webp',
    'فيليه دجاج جراند ضخم ومقرمش مع تركي مدخن وجبنة سايحة وخس وطماطم وصوص غني.'
  ),
  deliItem(
    'chicken_double_zinger',
    'دبل زنجر',
    'برجر فراخ',
    190,
    'chicken-double-zinger.webp',
    'طبقتان من فيليه الزنجر الحار والمقرمش مع جبنة شيدر مضاعفة وصوص حار لعشاق السبايسي.'
  ),
  deliItem(
    'chicken_super_deli',
    'سوبر تشيكن ديلي',
    'برجر فراخ',
    260,
    'chicken-super-deli.webp',
    'السندوتش الأضخم من ديلي بحشوة دجاج كرسبي فاخرة وجبنة شيدر وتركي مدخن وصوصات مميزة.',
    { isBestSeller: true }
  ),
  deliItem(
    'chicken_tower',
    'تشيكن تاور',
    'برجر فراخ',
    260,
    'chicken-tower.webp',
    'برج الدجاج الثلاثي العملاق بثلاث طبقات من الكرسبي والجبنة الشيدر السايحة والصوصات.',
    { isBestSeller: true }
  ),

  // ── بوكسات وسندوتشات (2) ──
  deliItem(
    'cordon_bleu_sandwich',
    'كوردن بلو',
    'بوكسات وسندوتشات',
    180,
    'cordon-bleu-sandwich.webp',
    'سندوتش باجيت طويل محشي بقطع دجاج كوردن بلو محشوة جبنة وتركي مدخن مع صوص الجبنة الكريمي.',
    { isBestSeller: true }
  ),
  deliItem(
    'gold_box',
    'بوكس الدهب',
    'بوكسات وسندوتشات',
    265,
    'gold-box.webp',
    'بوكس الدهب المشبع من ديلي: دبل برجر مع قطع ستريبس ذهبية مقرمشة وبطاطس محمرة وصوصات.',
    { isBestSeller: true, unitLabel: 'بوكس' }
  ),

  // ── أطباق بطاطس (6) ──
  deliItem(
    'fries_cheese',
    'بطاطس بالجبنة',
    'أطباق بطاطس',
    70,
    'fries-cheese.webp',
    'طبق بطاطس محمرة ذهبية مقرمشة غارقة في صوص الجبنة الشيدر السايحة الساخنة.',
    { isBestSeller: true, unitLabel: 'طبق' }
  ),
  deliItem(
    'fries_chicken',
    'تشيكن فرايز',
    'أطباق بطاطس',
    90,
    'fries-chicken.webp',
    'طبق بطاطس محمرة مقرمشة محملة بقطع الفراخ الكرسبي وصوص الجبنة الشيدر اللذيذ.',
    { isBestSeller: true, unitLabel: 'طبق' }
  ),
  deliItem(
    'fries_jalapeno',
    'هالبينو فرايز',
    'أطباق بطاطس',
    90,
    'fries-jalapeno.webp',
    'بطاطس فرايز مقرمشة بصوص الجبنة الشيدر السايحة وشرائح فلفل الهالبينو الحار.',
    { unitLabel: 'طبق' }
  ),
  deliItem(
    'fries_mushroom',
    'مشروم فرايز',
    'أطباق بطاطس',
    90,
    'fries-mushroom.webp',
    'بطاطس فرايز مقرمشة مغطاة بصوص المشروم السوتيه الكريمي والجبنة الذائبة.',
    { unitLabel: 'طبق' }
  ),
  deliItem(
    'fries_bacon',
    'باكون فرايز',
    'أطباق بطاطس',
    90,
    'fries-bacon.webp',
    'بطاطس فرايز ذهبية مغطاة بصوص الجبنة الشيدر وقطع البيف باكون المدخن المقرمش.',
    { unitLabel: 'طبق' }
  ),
  deliItem(
    'fries_deli',
    'ديلي فرايز',
    'أطباق بطاطس',
    90,
    'fries-deli.webp',
    'طبق ديلي سيجنتشر فرايز: بطاطس مقرمشة مع صوص الشيدر وقطع الفراخ والبيف المدخن وصوصات ديلي الخاصة.',
    { isBestSeller: true, unitLabel: 'طبق' }
  ),
];
