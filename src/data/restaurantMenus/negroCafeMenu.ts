import { SeedProductEntry } from '../baseSeedProducts';

const NEGRO_MERCHANT_ID = 'matrouh-cafe-negro';
const NEGRO_MERCHANT_NAME = 'نيجرو كافيه - Negro Cafe';

const IMG = (file: string) => `/assets/cafes/negro/${file}.webp`;

function negroItem(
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
    id: `negro_${slug}`,
    name,
    description,
    category: 'restaurants_cafes',
    menuCategory,
    merchantId: NEGRO_MERCHANT_ID,
    merchantShopName: NEGRO_MERCHANT_NAME,
    basePrice,
    costPrice: Math.round(basePrice * 0.72),
    stock: 90,
    unitLabel: options?.unitLabel ?? 'كوب',
    imageUrl: IMG(imageFile),
    isBestSeller: Boolean(options?.isBestSeller),
    isOnOffer: false,
    active: true,
    soldCount: options?.isBestSeller ? 162 : 46,
  };
}

/**
 * Complete menu for نيجرو كافيه - Negro Cafe (مرسى مطروح)
 * 56 verified items across 7 café sections with exact prices and pure-white studio photography.
 */
export const NEGRO_CAFE_MENU_PRODUCTS: SeedProductEntry[] = [
  // ── 1. القهوة والمشروبات الساخنة (15) ──
  negroItem('turkish_coffee', 'قهوة تركي', 'القهوة والمشروبات الساخنة', 40, 'turkish_coffee', 'قهوة تركي طازجة بوش غني على الطريقة الأصلية.', { isBestSeller: true }),
  negroItem('turkish_coffee_double', 'قهوة تركي دبل', 'القهوة والمشروبات الساخنة', 60, 'turkish_coffee_double', 'قهوة تركي دبل مركزة بوش ثقيل.'),
  negroItem('french_coffee', 'قهوة فرنساوي', 'القهوة والمشروبات الساخنة', 60, 'french_coffee', 'قهوة فرنساوي كريمية بالحليب الساخن والفوم الناعم.', { isBestSeller: true }),
  negroItem('hazelnut_coffee', 'قهوة بندق', 'القهوة والمشروبات الساخنة', 60, 'hazelnut_coffee', 'قهوة غنية بنكهة البندق المحمص.'),
  negroItem('nutella_coffee', 'قهوة نوتيلا', 'القهوة والمشروبات الساخنة', 70, 'nutella_coffee', 'قهوة ساخنة ممزوجة بشوكولاتة النوتيلا الغنية.'),
  negroItem('espresso', 'اسبريسو', 'القهوة والمشروبات الساخنة', 50, 'espresso', 'شوت إسبريسو إيطالي مركز بكريمة ذهبية.'),
  negroItem('espresso_double', 'اسبريسو دبل', 'القهوة والمشروبات الساخنة', 80, 'espresso_double', 'دبل شوت إسبريسو قوي ومنعش.'),
  negroItem('macchiato', 'ميكاتو', 'القهوة والمشروبات الساخنة', 55, 'macchiato', 'إسبريسو مركز مع لمسة من فوم الحليب المخملي.'),
  negroItem('macchiato_double', 'ميكاتو دبل', 'القهوة والمشروبات الساخنة', 85, 'macchiato_double', 'دبل شوت إسبريسو ميكاتو بفوم الحليب.'),
  negroItem('cappuccino', 'كابتشينو', 'القهوة والمشروبات الساخنة', 90, 'cappuccino', 'كابتشينو متوازن من الإسبريسو وفوم الحليب الكثيف.', { isBestSeller: true }),
  negroItem('latte', 'لاتيه', 'القهوة والمشروبات الساخنة', 80, 'latte', 'كافيه لاتيه ساخن بحليب مبخر ناعم ولاتيه آرت.'),
  negroItem('mocha', 'موكا', 'القهوة والمشروبات الساخنة', 90, 'mocha', 'موكا ساخنة بمزيج الإسبريسو والشوكولاتة والكاكاو.'),
  negroItem('americano', 'أمريكانو', 'القهوة والمشروبات الساخنة', 50, 'americano', 'أمريكانو ساخن من حبوب القهوة المحمصة الطازجة.'),
  negroItem('flat_white', 'فلات وايت', 'القهوة والمشروبات الساخنة', 90, 'flat_white', 'فلات وايت مزدوج الإسبريسو مع ميكروفوم حليب حريري.'),
  negroItem('nescafe', 'نسكافيه', 'القهوة والمشروبات الساخنة', 50, 'nescafe', 'نسكافيه ساخن برغوة غنية بالحليب.'),

  // ── 2. الشاي والأعشاب والمشروبات الدافئة (11) ──
  negroItem('tea', 'شاي', 'الشاي والأعشاب والمشروبات الدافئة', 20, 'tea', 'شاي أحمر ساخن مضبوط.'),
  negroItem('green_tea', 'شاي أخضر', 'الشاي والأعشاب والمشروبات الدافئة', 20, 'green_tea', 'شاي أخضر طبيعي صحي ومهدئ.'),
  negroItem('flavored_tea', 'شاي نكهات', 'الشاي والأعشاب والمشروبات الدافئة', 25, 'ai_flavored_tea', 'شاي ساخن بنكهات الفواكه العطرية.'),
  negroItem('hot_lemon', 'ليمون', 'الشاي والأعشاب والمشروبات الدافئة', 20, 'hot_lemon', 'مشروب ليمون ساخن دافئ بأوراق النعناع.'),
  negroItem('anise', 'ينسون', 'الشاي والأعشاب والمشروبات الدافئة', 20, 'anise', 'ينسون دافئ طبيعي ومريح.'),
  negroItem('mint_tea', 'نعناع', 'الشاي والأعشاب والمشروبات الدافئة', 20, 'mint_tea', 'أوراق نعناع طازجة مغلية ومنعشة.'),
  negroItem('cinnamon', 'قرفة', 'الشاي والأعشاب والمشروبات الدافئة', 20, 'cinnamon', 'قرفة ساخنة دافئة بطعم غني.'),
  negroItem('ginger', 'زنجبيل', 'الشاي والأعشاب والمشروبات الدافئة', 20, 'ginger', 'زنجبيل ساخن طبيعي ومنشط.'),
  negroItem('hibiscus', 'كركديه', 'الشاي والأعشاب والمشروبات الدافئة', 20, 'hibiscus', 'كركديه أسواني طبيعي.'),
  negroItem('hot_cider', 'هوت سيدر', 'الشاي والأعشاب والمشروبات الدافئة', 40, 'hot_cider', 'عصير تفاح ساخن بالقرفة والتوابل الدافئة.'),
  negroItem('hot_chocolate', 'هوت شوكليت', 'الشاي والأعشاب والمشروبات الدافئة', 50, 'ai_hot_chocolate', 'شوكولاتة ساخنة غنية وكريمية.', { isBestSeller: true }),

  // ── 3. القهوة المثلجة (5) ──
  negroItem('ice_nescafe', 'أيس نسكافيه', 'القهوة المثلجة', 60, 'ai_iced_latte', 'آيس نسكافيه بارد بالحليب والثلج.'),
  negroItem('ice_mocha', 'أيس موكا', 'القهوة المثلجة', 95, 'ai_iced_frappe', 'آيس موكا بالشوكولاتة والإسبريسو والكريمة.', { isBestSeller: true }),
  negroItem('ice_latte', 'أيس لاتيه', 'القهوة المثلجة', 85, 'ai_iced_latte', 'آيس لاتيه بارد بطبقات الإسبريسو والحليب والثلج.', { isBestSeller: true }),
  negroItem('ice_cappuccino', 'أيس كابتشينو', 'القهوة المثلجة', 95, 'ai_iced_latte', 'آيس كابتشينو مثلج بفوم الحليب البارد.'),
  negroItem('frappe', 'فرابيه', 'القهوة المثلجة', 80, 'ai_iced_frappe', 'فرابيه قهوة مثلجة مخفوقة بالكريمة وصوص الشوكولاتة.'),

  // ── 4. عصائر فريش (8) ──
  negroItem('juice_mango', 'مانجو', 'عصائر فريش', 70, 'ai_mango_juice', 'عصير مانجو طبيعي فريش 100%.', { isBestSeller: true }),
  negroItem('juice_strawberry', 'فراولة', 'عصائر فريش', 60, 'juice_strawberry', 'عصير فراولة طبيعي فريش ومثلج.'),
  negroItem('juice_guava', 'جوافة', 'عصائر فريش', 60, 'juice_guava', 'عصير جوافة طبيعي طازج.'),
  negroItem('juice_kiwi', 'كيوي', 'عصائر فريش', 100, 'juice_kiwi', 'عصير كيوي أخضر فريش 100%.'),
  negroItem('juice_lemon', 'ليمون', 'عصائر فريش', 40, 'juice_lemon', 'عصير ليمون فريش بارد ومنعش.'),
  negroItem('juice_lemon_mint', 'ليمون نعناع', 'عصائر فريش', 50, 'juice_lemon_mint', 'عصير ليمون بالنعناع الأخضر الطازج.', { isBestSeller: true }),
  negroItem('juice_orange', 'برتقال', 'عصائر فريش', 60, 'juice_orange', 'عصير برتقال طبيعي معصور طازجاً.'),
  negroItem('juice_watermelon', 'بطيخ', 'عصائر فريش', 60, 'juice_watermelon', 'عصير بطيخ طبيعي بارد ومنعش.'),

  // ── 5. الصودا والموخيتو (10) ──
  negroItem('cherry_cola', 'شيري كولا', 'الصودا والموخيتو', 60, 'cherry_cola', 'مشروب شيري كولا مثلج بحبات الكريز.'),
  negroItem('blue_sky', 'بلو سكاي', 'الصودا والموخيتو', 60, 'blue_sky', 'مشروب بلو سكاي الأزرق المثلج المنعش.'),
  negroItem('sunshine', 'صن شاين', 'الصودا والموخيتو', 60, 'sunshine', 'مشروب صن شاين الفوار بشرائح الحمضيات والنعناع.'),
  negroItem('mojito_blueberry', 'موخيتو بلو بيري', 'الصودا والموخيتو', 80, 'mojito_blueberry', 'موخيتو بلوبيري مثلج بالصودا والنعناع.'),
  negroItem('mojito_kiwi', 'موخيتو كيوي', 'الصودا والموخيتو', 80, 'mojito_kiwi', 'موخيتو قطع كيوي فريش مع الصودا والنعناع.'),
  negroItem('mojito_passion_fruit', 'موخيتو باشن فروت', 'الصودا والموخيتو', 80, 'mojito_passion_fruit', 'موخيتو باشن فروت استوائي منعش.'),
  negroItem('mojito_pineapple', 'موخيتو أناناس', 'الصودا والموخيتو', 80, 'mojito_pineapple', 'موخيتو أناناس فريش بالصودا والنعناع.'),
  negroItem('mojito_peach', 'موخيتو خوخ', 'الصودا والموخيتو', 80, 'mojito_peach', 'موخيتو قطع خوخ منعش ومثلج.'),
  negroItem('mojito_classic', 'موخيتو كلاسيك', 'الصودا والموخيتو', 60, 'mojito_classic', 'موخيتو كلاسيك بالليمون والنعناع الفريش والصودا.', { isBestSeller: true }),
  negroItem('mojito_redbull', 'موخيتو ريدبول', 'الصودا والموخيتو', 120, 'mojito_redbull', 'موخيتو كلاسيك مع مشروب الطاقة ريد بول.', { isBestSeller: true }),

  // ── 6. السموزي (6) ──
  negroItem('smoothie_mango', 'سموزي مانجو', 'السموزي', 80, 'smoothie_mango', 'سموزي مانجو طبيعي مثلج ومنعش.', { isBestSeller: true }),
  negroItem('smoothie_strawberry', 'سموزي فراولة', 'السموزي', 80, 'smoothie_strawberry', 'سموزي فراولة طبيعية مثلجة.'),
  negroItem('smoothie_kiwi', 'سموزي كيوي', 'السموزي', 95, 'smoothie_kiwi', 'سموزي كيوي أخضر مثلج ومنعش.'),
  negroItem('smoothie_watermelon', 'سموزي بطيخ', 'السموزي', 80, 'smoothie_watermelon', 'سموزي بطيخ صيفي مثلج.'),
  negroItem('smoothie_pineapple', 'سموزي أناناس', 'السموزي', 80, 'smoothie_pineapple', 'سموزي أناناس استوائي بارد.'),
  negroItem('smoothie_lemon_mint', 'سموزي ليمون نعناع', 'السموزي', 70, 'smoothie_lemon_mint', 'سموزي ليمون ونعناع فريش مثلج.'),

  // ── 7. الحلويات (1) ──
  negroItem('english_cake', 'انجلش كيك', 'الحلويات', 40, 'ai_english_cake', 'قطعة انجلش كيك طازجة هشة وغنية بالزبدة بجانب قهوتك.', { unitLabel: 'قطعة' }),
];
