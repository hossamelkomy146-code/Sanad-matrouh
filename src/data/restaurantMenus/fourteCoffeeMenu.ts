import { SeedProductEntry } from '../baseSeedProducts';

const FOURTE_MERCHANT_ID = 'matrouh-cafe-fourte';
const FOURTE_MERCHANT_NAME = 'فورتي كوفي - Fourté Coffee';

const IMG = (file: string) => `/assets/cafes/fourte/${file}.webp`;

function fourteItem(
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
    id: `fourte_${slug}`,
    name,
    description,
    category: 'restaurants_cafes',
    menuCategory,
    merchantId: FOURTE_MERCHANT_ID,
    merchantShopName: FOURTE_MERCHANT_NAME,
    basePrice,
    compareAtBasePrice: options?.compareAtBasePrice,
    costPrice: Math.round(basePrice * 0.72),
    stock: 90,
    unitLabel: options?.unitLabel ?? 'كوب',
    imageUrl: IMG(imageFile),
    isBestSeller: Boolean(options?.isBestSeller),
    isOnOffer: Boolean(options?.isOnOffer),
    active: true,
    soldCount: options?.isBestSeller ? 174 : 49,
  };
}

/**
 * Complete menu for فورتي كوفي - Fourté Coffee (مرسى مطروح)
 * 92 verified items across 10 sections with exact prices, offers, and studio photography.
 */
export const FOURTE_COFFEE_MENU_PRODUCTS: SeedProductEntry[] = [
  // ── 1. العروض (3) ──
  fourteItem(
    'offer_spanish_croissant',
    'ايس سبانيش لاتيه + كرواسون',
    'العروض',
    180,
    'offer_spanish_croissant',
    'عرض فورتي المميز: آيس سبانيش لاتيه مع كرواسون طازج بخصم 60 جنيه (بدلاً من 240 جنيه).',
    { isBestSeller: true, isOnOffer: true, compareAtBasePrice: 240, unitLabel: 'عرض' }
  ),
  fourteItem(
    'offer_2_croissant',
    'عرض 2 كرواسون',
    'العروض',
    200,
    'offer_2_croissant',
    'عرض 2 كرواسون محشو طازج بخصم 60 جنيه (بدلاً من 260 جنيه).',
    { isBestSeller: true, isOnOffer: true, compareAtBasePrice: 260, unitLabel: 'عرض' }
  ),
  fourteItem(
    'offer_4_croissant',
    'عرض 4 كرواسون',
    'العروض',
    400,
    'offer_4_croissant',
    'عرض 4 كرواسون محشو طازج للتجمعات بخصم 120 جنيه (بدلاً من 520 جنيه).',
    { isOnOffer: true, compareAtBasePrice: 520, unitLabel: 'عرض' }
  ),

  // ── 2. السندوتشات والكرواسون الحادق (9) ──
  fourteItem('bagel_mix_cheese', 'بيجل مكس جبن', 'السندوتشات والكرواسون الحادق', 110, 'bagel_mix_cheese', 'خبز بيجل طازج بالسمسم محشو بميكس أجبان وخضار طازج.', { unitLabel: 'سندوتش' }),
  fourteItem('bagel_turkey', 'بيجل تركي', 'السندوتشات والكرواسون الحادق', 110, 'bagel_turkey', 'خبز بيجل طازج محشو بشرائح التركي المدخن والخضار.', { unitLabel: 'سندوتش' }),
  fourteItem('sandwich_mix_cheese', 'ساندوتش مكس جبن', 'السندوتشات والكرواسون الحادق', 100, 'sandwich_mix_cheese', 'ساندوتش مخبوز طازج بميكس جبن غني.', { unitLabel: 'سندوتش' }),
  fourteItem('sandwich_smoked_turkey', 'ساندوتش تركي مدخن', 'السندوتشات والكرواسون الحادق', 100, 'sandwich_smoked_turkey', 'ساندوتش تركي مدخن وخس طازج.', { unitLabel: 'سندوتش' }),
  fourteItem('sandwich_turkey_mix', 'ساندوتش تركي & مكس', 'السندوتشات والكرواسون الحادق', 120, 'sandwich_turkey_mix', 'ساندوتش تركي مدخن مع ميكس أجبان سايحة.', { isBestSeller: true, unitLabel: 'سندوتش' }),
  fourteItem('croissant_classic', 'كرواسون كلاسيك', 'السندوتشات والكرواسون الحادق', 80, 'croissant_classic', 'كرواسون زبدة فرنسي هش ومخبوز طازجاً.', { unitLabel: 'قطعة' }),
  fourteItem('croissant_mix_cheese', 'كرواسون مكس جبن', 'السندوتشات والكرواسون الحادق', 130, 'croissant_mix_cheese', 'كرواسون فرنسي طازج محشو بميكس أجبان.', { unitLabel: 'قطعة' }),
  fourteItem('croissant_smoked_turkey', 'كرواسون تركي مدخن', 'السندوتشات والكرواسون الحادق', 130, 'croissant_smoked_turkey', 'كرواسون طازج محشو بشرائح التركي المدخن.', { isBestSeller: true, unitLabel: 'قطعة' }),
  fourteItem('croissant_mix_turkey', 'كرواسون مكس & تركي', 'السندوتشات والكرواسون الحادق', 155, 'croissant_mix_turkey', 'كرواسون فاخر محشو بالتركي المدخن وميكس الأجبان.', { unitLabel: 'قطعة' }),

  // ── 3. القهوة المثلجة (11) ──
  fourteItem('iced_spanish_latte', 'ايس اسبانش لاتيه', 'القهوة المثلجة', 110, 'iced_spanish_latte', 'آيس سبانيش لاتيه مميز بالحليب المكثف وإسبريسو فورتي المختص.', { isBestSeller: true }),
  fourteItem('iced_latte', 'ايس لاتيه', 'القهوة المثلجة', 100, 'iced_latte', 'آيس لاتيه بارد بطبقات الإسبريسو والحليب والثلج.'),
  fourteItem('iced_caramel_macchiato', 'ايس كراميل مكياتو', 'القهوة المثلجة', 120, 'iced_caramel_macchiato', 'آيس كراميل مكياتو بصوص الكراميل الغني والقهوة المثلجة.', { isBestSeller: true }),
  fourteItem('iced_mocha', 'ايس موكا', 'القهوة المثلجة', 110, 'iced_mocha', 'آيس موكا بالشوكولاتة الغنية والإسبريسو المثلج.'),
  fourteItem('iced_americano', 'امريكانو مثلج', 'القهوة المثلجة', 90, 'iced_americano', 'آيس أمريكانو منعش من بن فورتي المختص.'),
  fourteItem('iced_matcha', 'ايس ماتشا', 'القهوة المثلجة', 100, 'iced_matcha', 'آيس ماتشا لاتيه ياباني أصلي بالحليب البارد والثلج.'),
  fourteItem('iced_matcha_flavor', 'ايس ماتشا فلفر', 'القهوة المثلجة', 130, 'iced_matcha_flavor', 'آيس ماتشا لاتيه بنكهات الفواكه والفانيليا المنعشة.'),
  fourteItem('iced_kinder', 'ايس كيندر', 'القهوة المثلجة', 130, 'iced_kinder', 'آيس كوفي بنكهة شوكولاتة الكيندر الكريمية.'),
  fourteItem('iced_cinnabon', 'ايس سينابون', 'القهوة المثلجة', 130, 'iced_cinnabon', 'قهوة مثلجة بنكهة السينابون والقرفة والكراميل.'),
  fourteItem('frappuccino_classic', 'فرابتشينو كلاسيك', 'القهوة المثلجة', 120, 'frappuccino_classic', 'فرابتشينو قهوة مثلجة مخفوقة بالكريمة.'),
  fourteItem('frappuccino_extra', 'فرابتشينو اكسترا', 'القهوة المثلجة', 130, 'frappuccino_extra', 'فرابتشينو اكسترا غني بالقهوة والكريمة وصوص الشوكولاتة.'),

  // ── 4. المشروبات الساخنة (22) ──
  fourteItem('turkish_coffee', 'قهوه تركي', 'المشروبات الساخنة', 45, 'turkish_coffee', 'قهوة تركي ساخنة بوش غني.'),
  fourteItem('french_coffee', 'قهوه فرنساوي', 'المشروبات الساخنة', 60, 'french_coffee', 'قهوة فرنساوي كريمية بالحليب الساخن.'),
  fourteItem('hazelnut_coffee', 'قهوه بندق', 'المشروبات الساخنة', 70, 'hazelnut_coffee', 'قهوة ساخنة بنكهة البندق المحمص.'),
  fourteItem('nutella_coffee', 'قهوه نوتيلا', 'المشروبات الساخنة', 70, 'nutella_coffee', 'قهوة ساخنة ممزوجة بشوكولاتة النوتيلا.'),
  fourteItem('espresso', 'اسبريسو', 'المشروبات الساخنة', 50, 'espresso', 'شوت إسبريسو مختص بكريمة ذهبية.'),
  fourteItem('macchiato', 'ميكاتو', 'المشروبات الساخنة', 50, 'macchiato', 'إسبريسو ميكاتو بلمسة فوم حليب ناعم.'),
  fourteItem('hot_americano', 'امريكانو', 'المشروبات الساخنة', 70, 'hot_americano', 'أمريكانو ساخن من القهوة المختصة.'),
  fourteItem('special_coffee', 'اسبيسيال', 'المشروبات الساخنة', 70, 'special_coffee', 'قهوة اسبيسيال ساخنة بمذاق فورتي الخاص.'),
  fourteItem('nescafe', 'نسكافيه', 'المشروبات الساخنة', 80, 'nescafe', 'نسكافيه ساخن برغوة غنية بالحليب.'),
  fourteItem('latte', 'لاتيه', 'المشروبات الساخنة', 80, 'latte', 'كافيه لاتيه ساخن بحليب مبخر ناعم ولاتيه آرت.', { isBestSeller: true }),
  fourteItem('latte_flavor', 'لاتيه فلفر', 'المشروبات الساخنة', 100, 'latte_flavor', 'كافيه لاتيه ساخن بنكهة الكراميل أو الفانيليا أو البندق.'),
  fourteItem('cappuccino', 'كابتشينو', 'المشروبات الساخنة', 90, 'cappuccino', 'كابتشينو ساخن بفوم الحليب الكثيف.', { isBestSeller: true }),
  fourteItem('flat_white', 'فلات وايت', 'المشروبات الساخنة', 90, 'flat_white', 'فلات وايت مزدوج الإسبريسو مع ميكروفوم حريري.'),
  fourteItem('cortado', 'كورتادو', 'المشروبات الساخنة', 90, 'cortado', 'كورتادو إسباني متوازن بين الإسبريسو والحليب الدافئ.'),
  fourteItem('spanish_latte', 'اسبانش لاتيه', 'المشروبات الساخنة', 90, 'spanish_latte', 'سبانيش لاتيه ساخن بالحليب المكثف المحلى.'),
  fourteItem('mocha', 'موكا', 'المشروبات الساخنة', 90, 'mocha', 'موكا ساخنة بمزيج الشوكولاتة والإسبريسو.'),
  fourteItem('caramel_macchiato', 'كراميل مكاتو', 'المشروبات الساخنة', 100, 'caramel_macchiato', 'كراميل ماكياتو ساخن بصوص الكراميل الذهبي.'),
  fourteItem('matcha_latte', 'ماتشا لاتيه', 'المشروبات الساخنة', 80, 'matcha_latte', 'ماتشا لاتيه ساخن بالشاي الأخضر الياباني والحليب.'),
  fourteItem('pistachio_latte', 'بستاشيو لاتيه', 'المشروبات الساخنة', 110, 'pistachio_latte', 'لاتيه ساخن فاخر بكريمة الفستق البستاشيو.'),
  fourteItem('hot_chocolate', 'هوت شوكلت', 'المشروبات الساخنة', 90, 'hot_chocolate', 'شوكولاتة ساخنة غنية وكريمية.'),
  fourteItem('hot_cider', 'هوت سيدر', 'المشروبات الساخنة', 60, 'hot_cider', 'عصير تفاح ساخن بالقرفة والتوابل الدافئة.'),
  fourteItem('herbs', 'اعشاب', 'المشروبات الساخنة', 40, 'herbs', 'مشروب أعشاب طبيعية ساخنة ومهدئة.'),

  // ── 5. الحلويات والكرواسون الحلو (14) ──
  fourteItem('croissant_nutella', 'كرواسون نوتيلا', 'الحلويات والكرواسون الحلو', 130, 'croissant_nutella', 'كرواسون فرنسي هش محشو ومغطى بشوكولاتة النوتيلا.', { isBestSeller: true, unitLabel: 'قطعة' }),
  fourteItem('croissant_lotus', 'كرواسون لوتس', 'الحلويات والكرواسون الحلو', 140, 'croissant_lotus', 'كرواسون طازج بصوص زبدة اللوتس والبسكويت.', { unitLabel: 'قطعة' }),
  fourteItem('croissant_pistachio', 'كرواسون بستاشيو', 'الحلويات والكرواسون الحلو', 150, 'croissant_pistachio', 'كرواسون فاخر محشو بكريمة الفستق البستاشيو.', { isBestSeller: true, unitLabel: 'قطعة' }),
  fourteItem('tiramisu', 'ترامسيو', 'الحلويات والكرواسون الحلو', 130, 'tiramisu', 'تيراميسو إيطالي أصيل بطبقات الماسكربوني والقهوة.', { unitLabel: 'قطعة' }),
  fourteItem('mini_torte', 'ميني تورته', 'الحلويات والكرواسون الحلو', 120, 'mini_torte', 'ميني تورتة شوكولاتة غنية بالجاناش.', { unitLabel: 'قطعة' }),
  fourteItem('san_sebastian', 'سان سبستيان', 'الحلويات والكرواسون الحلو', 130, 'san_sebastian', 'تشيز كيك سان سيباستيان كريمي محمر على الطريقة الإسبانية.', { isBestSeller: true, unitLabel: 'قطعة' }),
  fourteItem('kinder_cake', 'كيندر كيك', 'الحلويات والكرواسون الحلو', 120, 'kinder_cake', 'كيكة شوكولاتة طبقات بحشوة كريمة الكيندر.', { unitLabel: 'قطعة' }),
  fourteItem('nutella_cake', 'نوتيلا كيك', 'الحلويات والكرواسون الحلو', 120, 'nutella_cake', 'كيك شوكولاتة ناعم مغطى بصوص النوتيلا.', { unitLabel: 'قطعة' }),
  fourteItem('cheesecake', 'تشيز كيك', 'الحلويات والكرواسون الحلو', 110, 'cheesecake', 'تشيز كيك كريمي بصوص الكراميل وقاعدة البسكويت.', { unitLabel: 'قطعة' }),
  fourteItem('molten_cake', 'مولتن كيك', 'الحلويات والكرواسون الحلو', 125, 'molten_cake', 'مولتن كيك شوكولاتة دافئ بقلب شوكولاتة سايحة.', { unitLabel: 'قطعة' }),
  fourteItem('chocolate_cake', 'شوكلت كيك', 'الحلويات والكرواسون الحلو', 115, 'chocolate_cake', 'كيك شوكولاتة كلاسيكي غني بصوص الفادج.', { unitLabel: 'قطعة' }),
  fourteItem('cinnabon', 'سينابون', 'الحلويات والكرواسون الحلو', 110, 'cinnabon', 'رول سينابون طازج بالقرفة وصوص الجبنة الكريمي.', { unitLabel: 'قطعة' }),
  fourteItem('cookies', 'كوكيز', 'الحلويات والكرواسون الحلو', 65, 'cookies', 'كوكيز طازج بقطع الشوكولاتة الداكنة.', { unitLabel: 'قطعة' }),
  fourteItem('brownies', 'براونيز', 'الحلويات والكرواسون الحلو', 105, 'brownies', 'براونيز شوكولاتة غني وناعم.', { unitLabel: 'قطعة' }),

  // ── 6. الوافل (5) ──
  fourteItem('waffle_nutella', 'وافل نوتيلا', 'الوافل', 110, 'waffle_nutella', 'وافل بلجيكي مقرمش مغطى بشوكولاتة النوتيلا.', { unitLabel: 'قطعة' }),
  fourteItem('waffle_lotus', 'وافل لوتس', 'الوافل', 110, 'waffle_lotus', 'وافل بلجيكي بصوص وبسكويت اللوتس.', { unitLabel: 'قطعة' }),
  fourteItem('waffle_kinder', 'وافل كيندر', 'الوافل', 120, 'waffle_kinder', 'وافل بلجيكي مغطى بشوكولاتة الكيندر الكريمية.', { unitLabel: 'قطعة' }),
  fourteItem('waffle_pistachio', 'وافل بستاشيو', 'الوافل', 130, 'waffle_pistachio', 'وافل بلجيكي مقرمش بكريمة الفستق البستاشيو.', { unitLabel: 'قطعة' }),
  fourteItem('waffle_mix', 'وافل مكس', 'الوافل', 140, 'waffle_mix', 'وافل بلجيكي 4 نكهات مشكل (نوتيلا، بستاشيو، لوتس، كيندر).', { isBestSeller: true, unitLabel: 'قطعة' }),

  // ── 7. الفرابيه والموهيتو (6) ──
  fourteItem('frappe_classic', 'فرابيه كلاسيك', 'الفرابيه والموهيتو', 100, 'frappe_classic', 'فرابيه كلاسيك مثلج بالكريمة المخفوقة.'),
  fourteItem('frappe_caramel', 'فرابيه كراميل', 'الفرابيه والموهيتو', 120, 'frappe_caramel', 'فرابيه مثلج بصوص الكراميل والكريمة المخفوقة.'),
  fourteItem('frappe_extra', 'فرابيه اكسترا', 'الفرابيه والموهيتو', 120, 'frappe_extra', 'فرابيه قهوة مثلجة اكسترا بالكريمة وصوص الكراميل والشوكولاتة.'),
  fourteItem('frappe_espresso', 'فرابيه اسبريسو', 'الفرابيه والموهيتو', 140, 'frappe_espresso', 'فرابيه إسبريسو مركز بالكريمة وصوص القهوة.', { isBestSeller: true }),
  fourteItem('mojito_classic', 'موهيتو كلاسيك', 'الفرابيه والموهيتو', 90, 'mojito_classic', 'موهيتو كلاسيك منعش بشرائح الليمون والنعناع والثلج.'),
  fourteItem('mojito_flavor', 'موهيتو فلفر', 'الفرابيه والموهيتو', 110, 'mojito_flavor', 'موهيتو بنكهات الفواكه الاستوائية والتوت والنعناع الطازج.'),

  // ── 8. الميلك شيك (10) ──
  fourteItem('milkshake_kinder', 'ميلك شيك كيندر', 'الميلك شيك', 130, 'milkshake_kinder', 'ميلك شيك كيندر كريمي بالكريمة المخفوقة.'),
  fourteItem('milkshake_lotus', 'ميلك شيك لوتس', 'الميلك شيك', 130, 'milkshake_lotus', 'ميلك شيك لوتس بقطع بسكويت اللوتس والكريمة.'),
  fourteItem('milkshake_pistachio', 'ميلك شيك بستاشيو', 'الميلك شيك', 140, 'milkshake_pistachio', 'ميلك شيك بستاشيو فاخر بكريمة الفستق.', { isBestSeller: true }),
  fourteItem('milkshake_nutella', 'ميلك شيك نوتيلا', 'الميلك شيك', 120, 'milkshake_nutella', 'ميلك شيك نوتيلا غني بشوكولاتة البندق والكريمة.'),
  fourteItem('milkshake_oreo', 'ميلك شيك اوريو', 'الميلك شيك', 120, 'milkshake_oreo', 'ميلك شيك أوريو بقطع بسكويت الأوريو والكريمة.'),
  fourteItem('milkshake_chocolate', 'ميلك شيك شوكولاتة', 'الميلك شيك', 110, 'milkshake_chocolate', 'ميلك شيك شوكولاتة كلاسيكي كريمي.'),
  fourteItem('milkshake_berry', 'ميلك شيك توت', 'الميلك شيك', 110, 'milkshake_berry', 'ميلك شيك توت بري كريمي ومنعش.'),
  fourteItem('milkshake_mango', 'ميلك شيك مانجو', 'الميلك شيك', 110, 'milkshake_mango', 'ميلك شيك مانجو طبيعي كريمي ومثلج.'),
  fourteItem('milkshake_strawberry', 'ميلك شيك فراوله', 'الميلك شيك', 110, 'milkshake_strawberry', 'ميلك شيك فراولة طبيعي بالكريمة المخفوقة.'),
  fourteItem('milkshake_vanilla', 'ميلك شيك فانيليا', 'الميلك شيك', 110, 'milkshake_vanilla', 'ميلك شيك فانيليا ناعم بالكريمة المخفوقة.'),

  // ── 9. السموزي والعصائر الفريش (9) ──
  fourteItem('smoothie_berry', 'سموزي توت', 'السموزي والعصائر الفريش', 100, 'smoothie_berry', 'سموزي توت بري مثلج ومنعش.'),
  fourteItem('smoothie_passion_fruit', 'سموزي باشن فروت', 'السموزي والعصائر الفريش', 100, 'smoothie_passion_fruit', 'سموزي باشن فروت استوائي مثلج.'),
  fourteItem('smoothie_kiwi', 'سموزي كيوي', 'السموزي والعصائر الفريش', 100, 'smoothie_kiwi', 'سموزي كيوي طبيعي مثلج.'),
  fourteItem('smoothie_mango', 'سموزي مانجو', 'السموزي والعصائر الفريش', 100, 'smoothie_mango', 'سموزي مانجو مثلج وطازج.'),
  fourteItem('smoothie_strawberry', 'سموزي فراوله', 'السموزي والعصائر الفريش', 100, 'smoothie_strawberry', 'سموزي فراولة طبيعي مثلج.'),
  fourteItem('juice_orange', 'عصير برتقال', 'السموزي والعصائر الفريش', 80, 'juice_orange', 'عصير برتقال طبيعي فريش 100%.'),
  fourteItem('juice_lemon_mint', 'عصير لمون نعناع', 'السموزي والعصائر الفريش', 80, 'juice_lemon_mint', 'عصير ليمون بالنعناع الأخضر الطازج.'),
  fourteItem('juice_mango', 'عصير مانجو', 'السموزي والعصائر الفريش', 80, 'juice_mango', 'عصير مانجو فريش طبيعي.'),
  fourteItem('juice_strawberry', 'عصير فراوله', 'السموزي والعصائر الفريش', 80, 'juice_strawberry', 'عصير فراولة فريش طبيعي.'),

  // ── 10. المياه والمشروبات الغازية (3) ──
  fourteItem('water', 'مياه', 'المياه والمشروبات الغازية', 10, 'water', 'زجاجة مياه معدنية باردة.', { unitLabel: 'زجاجة' }),
  fourteItem('cola', 'كولا', 'المياه والمشروبات الغازية', 50, 'cola', 'كان كوكاكولا بارد ومنعش.', { unitLabel: 'كان' }),
  fourteItem('redbull', 'ريدبول', 'المياه والمشروبات الغازية', 120, 'redbull', 'مشروب طاقة ريد بول بارد.', { unitLabel: 'كان' }),
];
