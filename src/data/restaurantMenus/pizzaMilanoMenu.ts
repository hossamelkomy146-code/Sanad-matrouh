import { SeedProductEntry } from '../baseSeedProducts';

const PM_MERCHANT_ID = 'matrouh-rest-pizza-milano';
const PM_MERCHANT_NAME = 'بيتزا ميلانو';

function pmItem(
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
    id: `pm_${slug}`,
    name,
    description,
    category: 'restaurants_cafes',
    menuCategory,
    merchantId: PM_MERCHANT_ID,
    merchantShopName: PM_MERCHANT_NAME,
    basePrice,
    costPrice: Math.round(basePrice * 0.74),
    stock: 50,
    unitLabel: options?.unitLabel ?? 'طبق',
    imageUrl: `/assets/menus/pizza-milano/${imageFile}`,
    isBestSeller: Boolean(options?.isBestSeller),
    isOnOffer: false,
    active: true,
    soldCount: options?.isBestSeller ? 78 : 29,
  };
}

/**
 * Complete menu for بيتزا ميلانو (مرسى مطروح) — 32 items across 3 sections: باستا، باستا فورنو، بيتزا.
 */
export const PIZZA_MILANO_MENU_PRODUCTS: SeedProductEntry[] = [
  // ── باستا (9) ──
  pmItem(
    'pasta_marinara',
    'باستا مارينارا',
    'باستا',
    100,
    'pasta-marinara.webp',
    'باستا إسباجيتي بصوص الطماطم الإيطالي الطازج والريحان والثوم وزيت الزيتون.',
    { unitLabel: 'طبق باستا' }
  ),
  pmItem(
    'pasta_penne_arrabbiata',
    'باستا بنا أريباطا',
    'باستا',
    100,
    'pasta-penne-arrabbiata.webp',
    'مكرونة بينا بصوص الطماطم الحار بالفلفل الأحمر والثوم والأعشاب الإيطالية.',
    { isBestSeller: true, unitLabel: 'طبق باستا' }
  ),
  pmItem(
    'pasta_quattro_formaggi',
    'باستا كواترو فور مادجي',
    'باستا',
    140,
    'pasta-quattro-formaggi.webp',
    'باستا كريمية غنية بمزيج الأجبان الأربعة الإيطالية الذائبة والكريمة الطازجة.',
    { unitLabel: 'طبق باستا' }
  ),
  pmItem(
    'pasta_bolognese',
    'باستا بولينيزي',
    'باستا',
    150,
    'pasta-bolognese.webp',
    'باستا إسباجيتي بصوص البولونيز الكلاسيكي باللحم المفروم والطماطم الإيطالية والجبن المبشور.',
    { isBestSeller: true, unitLabel: 'طبق باستا' }
  ),
  pmItem(
    'pasta_mare_monte',
    'باستا ماري مونت',
    'باستا',
    150,
    'pasta-mare-monte.webp',
    'باستا إيطالية مميزة تجمع بين المشروم الطازج والصوص الكريمي الغني والأعشاب العطرية.',
    { unitLabel: 'طبق باستا' }
  ),
  pmItem(
    'pasta_carbonara',
    'باستا كاربونارا',
    'باستا',
    180,
    'pasta-carbonara.webp',
    'إسباجيتي كاربونارا بالصوص الكريمي الغني والجبن البارميزان والفلفل الأسود المجروش.',
    { unitLabel: 'طبق باستا' }
  ),
  pmItem(
    'pasta_frutti_di_mare',
    'باستا فروت ديماري',
    'باستا',
    200,
    'pasta-frutti-di-mare.webp',
    'باستا سي فود فاخرة بالجمبري والكاليماري وثمار البحر في صوص الطماطم الإيطالي بالثوم.',
    { isBestSeller: true, unitLabel: 'طبق باستا' }
  ),
  pmItem(
    'pasta_aglio_olio',
    'باستا أليو أليو',
    'باستا',
    130,
    'pasta-aglio-olio.webp',
    'إسباجيتي كلاسيكية مطهوة بزيت الزيتون البكر والثوم المحمص والبقدونس الطازج.',
    { unitLabel: 'طبق باستا' }
  ),
  pmItem(
    'pasta_contadina',
    'باستا كونتادينا',
    'باستا',
    150,
    'pasta-contadina.webp',
    'مكرونة بينا بالخضروات المشوية الطازجة والزيتون وزيت الزيتون والأعشاب الإيطالية.',
    { unitLabel: 'طبق باستا' }
  ),

  // ── باستا فورنو (6) ──
  pmItem(
    'forno_mix_cheese',
    'باستا فورنو ميكس تشيز',
    'باستا فورنو',
    150,
    'forno-mix-cheese.webp',
    'طاجن مكرونة فورنو في الفرن غارق بمزيج الجبن الموتزاريلا والشيدر الذائبة.',
    { isBestSeller: true, unitLabel: 'طاجن فرن' }
  ),
  pmItem(
    'forno_chicken',
    'باستا فورنو تشيكن',
    'باستا فورنو',
    170,
    'forno-chicken.webp',
    'طاجن مكرونة فرن بقطع الدجاج المتبلة والصوص الكريمي ووجه جبنة موتزاريلا ذهبية.',
    { isBestSeller: true, unitLabel: 'طاجن فرن' }
  ),
  pmItem(
    'forno_beef',
    'باستا فورنو بيف',
    'باستا فورنو',
    160,
    'forno-beef.webp',
    'طاجن باستا فورنو باللحم المفروم وصوص الطماطم الغني والأعشاب الإيطالية في الفرن.',
    { unitLabel: 'طاجن فرن' }
  ),
  pmItem(
    'forno_salami',
    'باستا فورنو سلامي',
    'باستا فورنو',
    170,
    'forno-salami.webp',
    'طاجن مكرونة بينا بشرائح السلامي المدخن والصلصة الإيطالية والجبنة الذائبة.',
    { unitLabel: 'طاجن فرن' }
  ),
  pmItem(
    'forno_pastrami',
    'باستا فورنو بسطرمة',
    'باستا فورنو',
    170,
    'forno-pastrami.webp',
    'طاجن باستا في الفرن بشرائح البسطرمة البلدي والكريمة والموتزاريلا الذائبة.',
    { unitLabel: 'طاجن فرن' }
  ),
  pmItem(
    'forno_sausage',
    'باستا فورنو سجق',
    'باستا فورنو',
    160,
    'forno-sausage.webp',
    'طاجن باستا فورنو بقطع السجق المتبل وصوص الطماطم والفلفل الألوان في الفرن.',
    { unitLabel: 'طاجن فرن' }
  ),

  // ── بيتزا (17) ──
  pmItem(
    'pizza_margherita',
    'بيتزا مارجريتا',
    'بيتزا',
    140,
    'pizza-margherita.webp',
    'بيتزا إيطالية أصلية بصلصة الطماطم وجبنة الموتزاريلا الذائبة وأوراق الريحان الطازج.',
    { isBestSeller: true, unitLabel: 'بيتزا' }
  ),
  pmItem(
    'pizza_polci',
    'بيتزا بولشي',
    'بيتزا',
    150,
    'pizza-polci.webp',
    'بيتزا إيطالية بالزيتون الأسود والطماطم الشيري والفلفل الأخضر والموتزاريلا.',
    { unitLabel: 'بيتزا' }
  ),
  pmItem(
    'pizza_napoli',
    'بيتزا نابولي',
    'بيتزا',
    180,
    'pizza-napoli.webp',
    'بيتزا نابولي الكلاسيكية بصلصة الطماطم والجبنة الموتزاريلا والطماطم الطازجة والأعشاب.',
    { unitLabel: 'بيتزا' }
  ),
  pmItem(
    'pizza_pugliese',
    'بيتزا بوليزي',
    'بيتزا',
    170,
    'pizza-pugliese.webp',
    'بيتزا بوليزي بشرائح البصل الأحمر والزيتون الأسود والطماطم وجبنة الموتزاريلا.',
    { unitLabel: 'بيتزا' }
  ),
  pmItem(
    'pizza_tuna',
    'بيتزا تونة',
    'بيتزا',
    200,
    'pizza-tuna.webp',
    'بيتزا التونة بقطع التونة الفاخرة وشرائح البصل والزيتون الأسود والموتزاريلا.',
    { unitLabel: 'بيتزا' }
  ),
  pmItem(
    'pizza_sausage',
    'بيتزا سجق',
    'بيتزا',
    200,
    'pizza-sausage.webp',
    'بيتزا السجق البلدي المتبل مع جبنة موتزاريلا غنية وصلصة الطماطم الإيطالية.',
    { isBestSeller: true, unitLabel: 'بيتزا' }
  ),
  pmItem(
    'pizza_mix_cheese',
    'بيتزا ميكس تشيز',
    'بيتزا',
    195,
    'pizza-mix-cheese.webp',
    'بيتزا محبي الجبن بتشكيلة غنية من الموتزاريلا والشيدر والرومي والبارميزان الذائبة.',
    { isBestSeller: true, unitLabel: 'بيتزا' }
  ),
  pmItem(
    'pizza_mix_cheese_bianca',
    'بيتزا ميكس تشيز بيانكا',
    'بيتزا',
    195,
    'pizza-mix-cheese-bianca.webp',
    'بيتزا بيانكا بدون صلصة حمراء بصوص الكريمة البيضاء ومزيج الأجبان الإيطالية.',
    { unitLabel: 'بيتزا' }
  ),
  pmItem(
    'pizza_minced_beef',
    'بيتزا مفروم',
    'بيتزا',
    200,
    'pizza-minced-beef.webp',
    'بيتزا اللحم المفروم المتبل مع الفلفل الأخضر والطماطم والموتزاريلا الذائبة.',
    { unitLabel: 'بيتزا' }
  ),
  pmItem(
    'pizza_chicken',
    'بيتزا تشيكن',
    'بيتزا',
    200,
    'pizza-chicken.webp',
    'بيتزا بقطع الدجاج المشوي المتبل مع الفلفل الألوان وجبنة الموتزاريلا.',
    { unitLabel: 'بيتزا' }
  ),
  pmItem(
    'pizza_chicken_bbq',
    'بيتزا تشيكن باربيكيو',
    'بيتزا',
    220,
    'pizza-chicken-bbq.webp',
    'بيتزا قطع الدجاج المشوي مع البصل وجبنة الموتزاريلا ولمسة صوص الباربيكيو المدخن.',
    { isBestSeller: true, unitLabel: 'بيتزا' }
  ),
  pmItem(
    'pizza_chicken_ranch',
    'بيتزا تشيكن رانش',
    'بيتزا',
    220,
    'pizza-chicken-ranch.webp',
    'بيتزا قطع الدجاج المتبل مع الموتزاريلا وخطوط صوص الرانش الكريمي الغني.',
    { isBestSeller: true, unitLabel: 'بيتزا' }
  ),
  pmItem(
    'pizza_rucola',
    'بيتزا روكولا',
    'بيتزا',
    195,
    'pizza-rucola.webp',
    'بيتزا إيطالية خفيفة بأوراق الجرجير الطازج والجبنة الموتزاريلا وصلصة الطماطم.',
    { unitLabel: 'بيتزا' }
  ),
  pmItem(
    'pizza_hotdog',
    'بيتزا سوسيس',
    'بيتزا',
    200,
    'pizza-hotdog.webp',
    'بيتزا شرائح السوسيس مع الفلفل الرومي والزيتون الأسود والموتزاريلا الذائبة.',
    { unitLabel: 'بيتزا' }
  ),
  pmItem(
    'pizza_fantasia',
    'بيتزا فانتازيا',
    'بيتزا',
    160,
    'pizza-fantasia.webp',
    'بيتزا فانتازيا بنكهة خاصة تجمع الخضار الطازج والزيتون والجبنة الموتزاريلا.',
    { unitLabel: 'بيتزا' }
  ),
  pmItem(
    'pizza_mix',
    'بيتزا ميكس',
    'بيتزا',
    200,
    'pizza-mix.webp',
    'بيتزا ميكس سوبريم بتشكيلة شهية من اللحوم والدجاج والسجق والفلفل والزيتون والمشروم.',
    { isBestSeller: true, unitLabel: 'بيتزا' }
  ),
  pmItem(
    'pizza_pastrami',
    'بيتزا بسطرمة',
    'بيتزا',
    200,
    'pizza-pastrami.webp',
    'بيتزا شرائح البسطرمة البلدي المتبلة مع الفلفل الأخضر والزيتون وجبنة الموتزاريلا.',
    { unitLabel: 'بيتزا' }
  ),
];
