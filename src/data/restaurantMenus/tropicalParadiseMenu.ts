import { SeedProductEntry } from '../baseSeedProducts';

const TP_MERCHANT_ID = 'matrouh-cafe-tropical-paradise';
const TP_MERCHANT_NAME = 'تروبيكال باراديس - Tropical Paradise';

const IMG = (file: string) => `/assets/cafes/tropical-paradise/${file}.webp`;

function tpItem(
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
    id: `tp_${slug}`,
    name,
    description,
    category: 'restaurants_cafes',
    menuCategory,
    merchantId: TP_MERCHANT_ID,
    merchantShopName: TP_MERCHANT_NAME,
    basePrice,
    costPrice: Math.round(basePrice * 0.72),
    stock: 90,
    unitLabel: options?.unitLabel ?? 'كوب',
    imageUrl: IMG(imageFile),
    isBestSeller: Boolean(options?.isBestSeller),
    isOnOffer: false,
    active: true,
    soldCount: options?.isBestSeller ? 174 : 52,
  };
}

/**
 * Complete menu for تروبيكال باراديس - Tropical Paradise (شارع عمر المختار بجوار ماركت المدهش، مرسى مطروح)
 * 141 verified items across 13 café & fresh juice sections with exact prices and white-background studio photos.
 */
export const TROPICAL_PARADISE_MENU_PRODUCTS: SeedProductEntry[] = [
  // ── 1. الفواكه الطازجة والمستوردة (10) ──
  tpItem('syrian_cherry', 'كرز سوري سكري', 'الفواكه الطازجة والمستوردة', 450, 'syrian_cherry', 'كرز سوري سكري طازج وفاخر معبأ بعناية.', { unitLabel: 'عبوة' }),
  tpItem('wild_blueberry', 'توت ازرق بري', 'الفواكه الطازجة والمستوردة', 150, 'wild_blueberry', 'توت أزرق بري طازج غني بمضادات الأكسدة.', { unitLabel: 'عبوة' }),
  tpItem('banana_local', 'موز', 'الفواكه الطازجة والمستوردة', 13, 'banana_local', 'موز بلدي طازج وحلو المذاق.', { unitLabel: 'قطعة' }),
  tpItem('banana_imported', 'موز مستورد', 'الفواكه الطازجة والمستوردة', 38, 'banana_imported', 'موز مستورد فاخر طازج.', { unitLabel: 'عبوة' }),
  tpItem('african_pear', 'كمثري افريقي', 'الفواكه الطازجة والمستوردة', 75, 'african_pear', 'كمثرى أفريقي مستوردة طازجة وعصيرية.', { unitLabel: 'عبوة' }),
  tpItem('kiwi_fruit', 'كيوي', 'الفواكه الطازجة والمستوردة', 75, 'kiwi_fruit', 'كيوي أخضر طازج وغني بفيتامين سي.', { unitLabel: 'عبوة' }),
  tpItem('avocado_fruit', 'افوكادو', 'الفواكه الطازجة والمستوردة', 70, 'avocado_fruit', 'أفوكادو طازج ناضج وجاهز للتناول أو العصائر.', { unitLabel: 'قطعة' }),
  tpItem('sugarcane_bag', 'كيس قصب جاهز علي الأكل', 'الفواكه الطازجة والمستوردة', 40, 'sugarcane_bag', 'كيس قطع قصب مقشّر طازج ونظيف جاهز للأكل فوراً.', { isBestSeller: true, unitLabel: 'كيس' }),
  tpItem('pineapple_tree', 'اناناس شجر', 'الفواكه الطازجة والمستوردة', 350, 'pineapple_tree', 'ثمرة أناناس شجر استوائي طازجة وسكرية.', { unitLabel: 'ثمرة' }),
  tpItem('red_grapes', 'عنب احمر', 'الفواكه الطازجة والمستوردة', 20, 'red_grapes', 'عنب أحمر طازج ومغسول.', { unitLabel: 'عبوة' }),

  // ── 2. مشروبات الغابة والمكسرات (8) ──
  tpItem('pink_panther', 'النمر الوردي', 'مشروبات الغابة والمكسرات', 70, 'pink_panther', 'ميكس فراولة كريمي غني بالمكسرات والآيس كريم.', { isBestSeller: true }),
  tpItem('lion_drink', 'الاسد', 'مشروبات الغابة والمكسرات', 70, 'lion_drink', 'مشروب مانجو ومكسرات ثقيل وطاقة عالية.', { isBestSeller: true }),
  tpItem('elephant_drink', 'الفيل', 'مشروبات الغابة والمكسرات', 70, 'elephant_drink', 'ميكس شوكولاتة وبندق وكريمة غنية.'),
  tpItem('monkey_drink', 'القرد', 'مشروبات الغابة والمكسرات', 70, 'monkey_drink', 'مشروب موز ومكسرات وزبدة فول سوداني.'),
  tpItem('cheetah_drink', 'الفهد', 'مشروبات الغابة والمكسرات', 70, 'cheetah_drink', 'ميكس جوافة وفراولة ومكسرات فريش.'),
  tpItem('peanut_vanilla', 'سوداني فانيليا', 'مشروبات الغابة والمكسرات', 70, 'peanut_vanilla', 'سموزي فول سوداني كريمي مع الفانيليا.'),
  tpItem('peanut_chocolate', 'سوداني شوكولاتة', 'مشروبات الغابة والمكسرات', 70, 'peanut_chocolate', 'مشروب فول سوداني مع شوكولاتة ومكسرات.'),
  tpItem('cashew_vanilla', 'كاجو فانيليا', 'مشروبات الغابة والمكسرات', 100, 'cashew_vanilla', 'مشروب كاجو محمص فاخر مع الفانيليا والكريم.', { isBestSeller: true }),

  // ── 3. المخيتو (9) ──
  tpItem('mojito_mint', 'مخيتو نعناع', 'المخيتو', 65, 'mojito_mint', 'مخيتو ليمون ونعناع فريش مثلج ومنعش.'),
  tpItem('mojito_raspberry', 'مخيتو راس بيري', 'المخيتو', 70, 'mojito_raspberry', 'مخيتو توت راس بيري أحمر بالصودا والنعناع.'),
  tpItem('mojito_blueberry', 'مخيتو بلو بيري', 'المخيتو', 70, 'mojito_blueberry', 'مخيتو بلوبيري مثلج منعش بالصودا.'),
  tpItem('mojito_mix_berry', 'مخيتو مكس بيري', 'المخيتو', 70, 'mojito_mix_berry', 'مخيتو ميكس بيري وتوت مشكل مثلج.'),
  tpItem('mojito_kiwi', 'مخيتو كيوي', 'المخيتو', 80, 'mojito_kiwi', 'مخيتو قطع كيوي فريش مع الصودا والنعناع.'),
  tpItem('mojito_coconut', 'مخيتو جوز هند', 'المخيتو', 80, 'mojito_coconut', 'مخيتو جوز هند استوائي منعش بالثلج والنعناع.'),
  tpItem('mojito_passion_fruit', 'مخيتو باشون فروت', 'المخيتو', 70, 'mojito_passion_fruit', 'مخيتو باشن فروت طبيعي منعش.'),
  tpItem('mojito_mix_tropical', 'مخيتو مكس تروبيكال برادايس', 'المخيتو', 90, 'mojito_mix_tropical', 'مخيتو فواكه استوائية مشكلة بخلطة تروبيكال باراديس.', { isBestSeller: true }),
  tpItem('mojito_pineapple_passion', 'مخيتو أناناس باشون فروت', 'المخيتو', 90, 'mojito_pineapple_passion', 'مخيتو قطع أناناس وباشن فروت مثلج ومنعش.'),

  // ── 4. ركن المانجو (5) ──
  tpItem('mango_fresh', 'مانجو فريش', 'ركن المانجو', 45, 'mango_fresh', 'عصير مانجو طبيعي فريش 100% مع قطع المانجو.', { isBestSeller: true }),
  tpItem('mango_banana', 'مانجو موز', 'ركن المانجو', 50, 'mango_banana', 'مانجو فريش مخلوط بالموز الطازج.'),
  tpItem('mango_special', 'مانجو أسبيشيال', 'ركن المانجو', 50, 'mango_special', 'مانجو فريش مع باشن فروت وصوص خاص.'),
  tpItem('mango_ice_cream', 'مانجو أيس كريم', 'ركن المانجو', 60, 'mango_ice_cream', 'عصير مانجو فريش تعلوه بولة آيس كريم فانيليا.'),
  tpItem('mango_tropical_paradise', 'مانجو تروبيكال برادايس', 'ركن المانجو', 70, 'mango_tropical_paradise', 'مانجو فريش بقطع الفواكه الاستوائية المميزة.', { isBestSeller: true }),

  // ── 5. السموزي (11) ──
  tpItem('smoothie_blueberry', 'سموزي بلو بيري', 'السموزي', 70, 'smoothie_blueberry', 'سموزي بلوبيري مثلج ومنعش.'),
  tpItem('smoothie_raspberry', 'سموزي راس بيري', 'السموزي', 70, 'smoothie_raspberry', 'سموزي راس بيري توت أحمر مثلج.'),
  tpItem('smoothie_mix_berry', 'سموزي مكس بيري', 'السموزي', 70, 'smoothie_mix_berry', 'سموزي توت مشكل فريش ومثلج.'),
  tpItem('smoothie_mango', 'سموزي مانجو', 'السموزي', 70, 'smoothie_mango', 'سموزي مانجو طبيعي بارد ومنعش.', { isBestSeller: true }),
  tpItem('smoothie_watermelon', 'سموزي بطيخ', 'السموزي', 70, 'smoothie_watermelon', 'سموزي بطيخ طبيعي صيفي مثلج.'),
  tpItem('smoothie_strawberry', 'سموزي فراولة', 'السموزي', 70, 'smoothie_strawberry', 'سموزي فراولة طبيعية مثلجة.'),
  tpItem('smoothie_lemon', 'سموزي ليمون', 'السموزي', 70, 'smoothie_lemon', 'سموزي ليمون فريش مثلج ومنعش.'),
  tpItem('smoothie_cantaloupe', 'سموزي كانتالوب', 'السموزي', 70, 'smoothie_cantaloupe', 'سموزي كانتالوب طبيعي مثلج.'),
  tpItem('smoothie_pineapple', 'سموزي أناناس', 'السموزي', 70, 'smoothie_pineapple', 'سموزي أناناس استوائي مثلج.'),
  tpItem('smoothie_kiwi', 'سموزي كيوي', 'السموزي', 70, 'smoothie_kiwi', 'سموزي كيوي أخضر طبيعي مثلج.'),
  tpItem('smoothie_tropical_paradise', 'سموزي تروبيكال برادايس', 'السموزي', 70, 'smoothie_tropical_paradise', 'سموزي تروبيكال باراديس بقطع الفواكه الاستوائية.', { isBestSeller: true }),

  // ── 6. الزبادي (5) ──
  tpItem('yogurt_plain', 'زبادي سادة', 'الزبادي', 50, 'yogurt_plain', 'زبادي طبيعي بارد وناعم.'),
  tpItem('yogurt_honey', 'زبادي عسل', 'الزبادي', 60, 'yogurt_honey', 'زبادي طبيعي مخفوق مع عسل النحل الصافي.'),
  tpItem('yogurt_dates', 'زبادي بلح', 'الزبادي', 80, 'yogurt_dates', 'زبادي طبيعي مع قطع البلح والعسل.'),
  tpItem('yogurt_fruit_pieces', 'زبادي فواكه قطع', 'الزبادي', 70, 'yogurt_fruit_pieces', 'زبادي طبيعي مغطى بقطع الفواكه الطازجة.'),
  tpItem('yogurt_fruit_juice', 'زبادي فواكه عصير', 'الزبادي', 60, 'yogurt_fruit_juice', 'زباضو زبادي مخلوط بعصير الفواكه والتوت الطبيعي.'),

  // ── 7. أرز باللبن وكب كيك (14) ──
  tpItem('rice_pudding_plain', 'أرز باللبن سادة', 'أرز باللبن وكب كيك', 35, 'rice_pudding_plain', 'أرز باللبن كريمي طازج برشة فستق.', { unitLabel: 'طبق' }),
  tpItem('rice_pudding_lotus', 'أرز باللبن لوتس', 'أرز باللبن وكب كيك', 40, 'rice_pudding_lotus', 'أرز باللبن كريمي بصوص وبسكويت اللوتس.', { unitLabel: 'طبق' }),
  tpItem('rice_pudding_nutella', 'أرز باللبن نوتيلا', 'أرز باللبن وكب كيك', 40, 'rice_pudding_nutella', 'أرز باللبن مغطى بشوكولاتة النوتيلا.', { unitLabel: 'طبق' }),
  tpItem('rice_pudding_fruits', 'أرز باللبن فواكه', 'أرز باللبن وكب كيك', 50, 'rice_pudding_fruits', 'أرز باللبن مزين بقطع الفواكه الطازجة.', { unitLabel: 'طبق' }),
  tpItem('rice_pudding_nuts', 'أرز باللبن مكسرات', 'أرز باللبن وكب كيك', 60, 'rice_pudding_nuts', 'أرز باللبن غني بتشكيلة المكسرات المحمصة.', { isBestSeller: true, unitLabel: 'طبق' }),
  tpItem('rice_pudding_oven', 'أرز باللبن فرن', 'أرز باللبن وكب كيك', 40, 'rice_pudding_oven', 'طاجن أرز باللبن فرن بوش ذهبي محمر.', { unitLabel: 'طاجن' }),
  tpItem('cupcake_chocolate', 'كب كيك شوكولاتة', 'أرز باللبن وكب كيك', 40, 'cupcake_chocolate', 'كب كيك شوكولاتة غني بكريمة الشوكولاتة.', { unitLabel: 'قطعة' }),
  tpItem('cupcake_lotus', 'كب كيك لوتس', 'أرز باللبن وكب كيك', 40, 'cupcake_lotus', 'كب كيك طازج بكريمة وبسكويت اللوتس.', { unitLabel: 'قطعة' }),
  tpItem('cupcake_caramel', 'كب كيك كاراميل', 'أرز باللبن وكب كيك', 40, 'cupcake_caramel', 'كب كيك فانيليا بصوص الكراميل الذهبي.', { unitLabel: 'قطعة' }),
  tpItem('cupcake_twinkies', 'كب كيك توينكز', 'أرز باللبن وكب كيك', 40, 'cupcake_twinkies', 'كب كيك شوكولاتة مع قطع التوينكز والكريمة.', { unitLabel: 'قطعة' }),
  tpItem('cupcake_hohos', 'كب كيك هوهوز', 'أرز باللبن وكب كيك', 40, 'cupcake_hohos', 'كب كيك شوكولاتة بقطع الهوهوز.', { unitLabel: 'قطعة' }),
  tpItem('cupcake_oreo_cream', 'كب كيك أوريو كريمة', 'أرز باللبن وكب كيك', 40, 'cupcake_oreo_cream', 'كب كيك شوكولاتة بكريمة الأوريو وبسكويت أوريو.', { unitLabel: 'قطعة' }),
  tpItem('cupcake_lotus_cream', 'كب كيك لوتس كريمة', 'أرز باللبن وكب كيك', 40, 'cupcake_lotus_cream', 'كب كيك بكريمة اللوتس الناعمة.', { unitLabel: 'قطعة' }),
  tpItem('cupcake_berry_cream', 'كب كيك توت كريمة', 'أرز باللبن وكب كيك', 40, 'cupcake_berry_cream', 'كب كيك بكريمة التوت الوردي وحبات التوت الطازجة.', { unitLabel: 'قطعة' }),

  // ── 8. العصائر الطبيعية الفريش (14) ──
  tpItem('juice_strawberry', 'عصير فراولة', 'العصائر الطبيعية الفريش', 40, 'juice_strawberry', 'عصير فراولة طبيعي فريش 100%.'),
  tpItem('juice_guava', 'عصير جوافة', 'العصائر الطبيعية الفريش', 40, 'juice_guava', 'عصير جوافة حمراء/بيضاء طازجة.'),
  tpItem('juice_dates_milk', 'عصير بلح لبن', 'العصائر الطبيعية الفريش', 60, 'juice_dates_milk', 'عصير بلح طبيعي بالحليب الطازج.'),
  tpItem('juice_banana_milk', 'عصير موز باللبن', 'العصائر الطبيعية الفريش', 40, 'juice_banana_milk', 'عصير موز طازج بالحليب البارد.'),
  tpItem('juice_cantaloupe_milk', 'عصير كانتالوب / لبن', 'العصائر الطبيعية الفريش', 40, 'juice_cantaloupe_milk', 'عصير كانتالوب طبيعي بالحليب.'),
  tpItem('juice_avocado_honey', 'عصير أفوكادو عسل', 'العصائر الطبيعية الفريش', 90, 'juice_avocado_honey', 'عصير أفوكادو طبيعي غني محلى بعسل النحل.', { isBestSeller: true }),
  tpItem('juice_grape', 'عصير عنب', 'العصائر الطبيعية الفريش', 40, 'juice_grape', 'عصير عنب أحمر طبيعي فريش.'),
  tpItem('juice_pomegranate', 'عصير رمان عصير', 'العصائر الطبيعية الفريش', 40, 'juice_pomegranate', 'عصير رمان طبيعي معصور طازجاً.'),
  tpItem('juice_pomegranate_seeds', 'عصير رمان حب', 'العصائر الطبيعية الفريش', 40, 'juice_pomegranate_seeds', 'رمان مفصص حب فريش بالعصير.'),
  tpItem('juice_kiwi', 'عصير كيوي', 'العصائر الطبيعية الفريش', 90, 'juice_kiwi', 'عصير كيوي طبيعي فريش 100%.'),
  tpItem('juice_orange', 'عصير برتقال', 'العصائر الطبيعية الفريش', 40, 'juice_orange', 'عصير برتقال طبيعي معصور طازجاً.'),
  tpItem('lemon_plain', 'ليمون سادة', 'العصائر الطبيعية الفريش', 30, 'lemon_plain', 'عصير ليمون فريش مثلج ومنعش.'),
  tpItem('lemon_mint', 'ليمون نعناع', 'العصائر الطبيعية الفريش', 40, 'lemon_mint', 'عصير ليمون مع أوراق النعناع الطازجة.'),
  tpItem('lemon_french', 'ليمون فرنساوي', 'العصائر الطبيعية الفريش', 40, 'lemon_french', 'عصير ليمون فريش مخفوق بالحليب البارد.'),

  // ── 9. الميلك شيك (13) ──
  tpItem('milkshake_chocolate', 'ميلك شيك شوكولاتة', 'الميلك شيك', 70, 'milkshake_chocolate', 'ميلك شيك شوكولاتة غني بالكريمة المخفوقة.'),
  tpItem('milkshake_caramel', 'ميلك شيك كراميل', 'الميلك شيك', 70, 'milkshake_caramel', 'ميلك شيك كريمي بصوص الكراميل الذهبي.'),
  tpItem('milkshake_lotus', 'ميلك شيك لوتس', 'الميلك شيك', 70, 'milkshake_lotus', 'ميلك شيك زبدة وبسكويت اللوتس.', { isBestSeller: true }),
  tpItem('milkshake_kitkat', 'ميلك شيك كيت كات', 'الميلك شيك', 70, 'milkshake_kitkat', 'ميلك شيك شوكولاتة مع أصابع الكيت كات المقرمشة.'),
  tpItem('milkshake_mango', 'ميلك شيك مانجو', 'الميلك شيك', 70, 'milkshake_mango', 'ميلك شيك مانجو طبيعي بالآيس كريم.'),
  tpItem('milkshake_strawberry', 'ميلك شيك فراولة', 'الميلك شيك', 70, 'milkshake_strawberry', 'ميلك شيك فراولة طبيعية بالكريمة.'),
  tpItem('milkshake_banana', 'ميلك شيك موز', 'الميلك شيك', 70, 'milkshake_banana', 'ميلك شيك موز طازج بالآيس كريم.'),
  tpItem('milkshake_blueberry', 'ميلك شيك بلو بيري', 'الميلك شيك', 70, 'milkshake_blueberry', 'ميلك شيك بلوبيري كريمي غني.'),
  tpItem('milkshake_raspberry', 'ميلك شيك راس بيري', 'الميلك شيك', 70, 'milkshake_raspberry', 'ميلك شيك توت راس بيري أحمر.'),
  tpItem('milkshake_mix_berry', 'ميلك شيك مكس بيري', 'الميلك شيك', 70, 'milkshake_mix_berry', 'ميلك شيك توت مشكل كريمي.'),
  tpItem('milkshake_oreo', 'ميلك شيك أوريو', 'الميلك شيك', 70, 'milkshake_oreo', 'ميلك شيك آيس كريم وبسكويت أوريو.', { isBestSeller: true }),
  tpItem('milkshake_ice_coffee', 'ميلك شيك أيس كوفي', 'الميلك شيك', 70, 'milkshake_ice_coffee', 'ميلك شيك قهوة مثلجة كريمي.'),
  tpItem('milkshake_tropical_paradise', 'ميلك شيك تروبيكال برادايس', 'الميلك شيك', 70, 'milkshake_tropical_paradise', 'ميلك شيك تروبيكال باراديس بقطع الفواكه الاستوائية.'),

  // ── 10. ركن الدايت (10) ──
  tpItem('diet_regime', 'ريجيم', 'ركن الدايت', 60, 'diet_regime', 'مشروب دايت طبيعي بالبنجر والفراولة بدون سكر.'),
  tpItem('diet_orange_carrot', 'برتقال جزر', 'ركن الدايت', 60, 'diet_orange_carrot', 'عصير برتقال وجزر طبيعي غني بالفيتامينات.'),
  tpItem('diet_gym', 'جيم', 'ركن الدايت', 100, 'diet_gym', 'مشروب طاقة وبروتين صحي بالأفوكادو والموز للرياضيين.', { isBestSeller: true }),
  tpItem('diet_beetroot_orange', 'بانجر برتقال', 'ركن الدايت', 60, 'diet_beetroot_orange', 'عصير بنجر وبرتقال فريش لتنشيط الدورة الدموية.'),
  tpItem('diet_men_el_akher', 'من الأخر', 'ركن الدايت', 80, 'diet_men_el_akher', 'مشروب ديتوكس أخضر بالكيوي والليمون.'),
  tpItem('diet_grapefruit', 'جريب فروت', 'ركن الدايت', 60, 'diet_grapefruit', 'عصير جريب فروت أحمر طبيعي لحرق الدهون.'),
  tpItem('diet_el_reef', 'عصير الريف', 'ركن الدايت', 45, 'diet_el_reef', 'مشروب ديتوكس طبيعي بالخضار والفواكه المنعشة.'),
  tpItem('diet_half_mix', 'هاف مكس', 'ركن الدايت', 80, 'diet_half_mix', 'ميكس كيوي وتفاح أخضر صحي ومنعش.'),
  tpItem('diet_kota', 'كوته', 'ركن الدايت', 60, 'diet_kota', 'مشروب جزر وبرتقال وزنجبيل طبيعي.'),
  tpItem('diet_mix_tropical', 'مكس دايت تروبيكال برادايس', 'ركن الدايت', 80, 'diet_mix_tropical', 'ميكس دايت صحي بالموز والقهوة بدون سكر مضاف.'),

  // ── 11. الكوكتيلات وسلطة الفواكه (23) ──
  tpItem('cocktail_ice_cream', 'كوكتيل أيس كريم', 'الكوكتيلات وسلطة الفواكه', 70, 'cocktail_ice_cream', 'كوكتيل فواكه فريش مع بولة آيس كريم.', { unitLabel: 'كأس' }),
  tpItem('cocktail_frutina', 'فروتينا', 'الكوكتيلات وسلطة الفواكه', 70, 'cocktail_frutina', 'كوكتيل فروتينا بقطع الفراولة والمانجو والفواكه.', { unitLabel: 'كأس' }),
  tpItem('cocktail_vitamin_c', 'فيتامين سي', 'الكوكتيلات وسلطة الفواكه', 70, 'cocktail_vitamin_c', 'كوكتيل حمضيات وفواكه غني بفيتامين سي.', { unitLabel: 'كأس' }),
  tpItem('cocktail_smart', 'سمارت كوكتيل', 'الكوكتيلات وسلطة الفواكه', 70, 'cocktail_smart', 'سمارت كوكتيل بقطع الفواكه وعصير البرتقال.', { unitLabel: 'كأس' }),
  tpItem('cocktail_kunafa', 'كنافة', 'الكوكتيلات وسلطة الفواكه', 70, 'cocktail_kunafa', 'كوكتيل مانجو مع كنافة مقرمشة وآيس كريم.', { isBestSeller: true, unitLabel: 'كأس' }),
  tpItem('cocktail_batout', 'بطوط', 'الكوكتيلات وسلطة الفواكه', 70, 'cocktail_batout', 'كوكتيل بطوط بالشوكولاتة والفراولة والموز والآيس كريم.', { unitLabel: 'كأس' }),
  tpItem('cocktail_dabdoub', 'دبدوب', 'الكوكتيلات وسلطة الفواكه', 70, 'cocktail_dabdoub', 'كوكتيل دبدوب شوكولاتة بالرمان والموز والآيس كريم.', { unitLabel: 'كأس' }),
  tpItem('cocktail_shiko', 'شيكو', 'الكوكتيلات وسلطة الفواكه', 70, 'cocktail_shiko', 'كوكتيل شيكو بالفراولة والموز والآيس كريم وصوص الشوكولاتة.', { unitLabel: 'كأس' }),
  tpItem('cocktail_asefa', 'عاصفة', 'الكوكتيلات وسلطة الفواكه', 70, 'cocktail_asefa', 'كوكتيل عاصفة مانجو وفراولة وموز وآيس كريم.', { unitLabel: 'كأس' }),
  tpItem('cocktail_simba', 'سيمبا', 'الكوكتيلات وسلطة الفواكه', 70, 'cocktail_simba', 'كوكتيل سيمبا شوكولاتة ومالتيزرز وآيس كريم.', { unitLabel: 'كأس' }),
  tpItem('cocktail_fankoush', 'فانكوش', 'الكوكتيلات وسلطة الفواكه', 70, 'cocktail_fankoush', 'كوكتيل فانكوش مانجو ومكسرات وآيس كريم.', { unitLabel: 'كأس' }),
  tpItem('cocktail_pina_colada', 'بينا كولدا', 'الكوكتيلات وسلطة الفواكه', 70, 'cocktail_pina_colada', 'كوكتيل بينا كولادا أناناس وموز وجوز هند.', { unitLabel: 'كأس' }),
  tpItem('cocktail_dynamite', 'ديناميت', 'الكوكتيلات وسلطة الفواكه', 70, 'cocktail_dynamite', 'كوكتيل ديناميت شوكولاتة وكرات شوكولاتة وآيس كريم.', { unitLabel: 'كأس' }),
  tpItem('cocktail_antaka', 'انتكا', 'الكوكتيلات وسلطة الفواكه', 70, 'cocktail_antaka', 'كوكتيل أنتكا أفوكادو ومانجو وكيوي وآيس كريم.', { unitLabel: 'كأس' }),
  tpItem('cocktail_grapefruit_mix', 'جريب فروت مكس', 'الكوكتيلات وسلطة الفواكه', 70, 'cocktail_grapefruit_mix', 'كوكتيل جريب فروت مع فراولة وبرتقال ومانجو.', { unitLabel: 'كأس' }),
  tpItem('cocktail_rawaa', 'روعة', 'الكوكتيلات وسلطة الفواكه', 70, 'cocktail_rawaa', 'كوكتيل روعة بقطع المانجو والكيوي والبرتقال.', { unitLabel: 'كأس' }),
  tpItem('cocktail_rani', 'راني', 'الكوكتيلات وسلطة الفواكه', 70, 'cocktail_rani', 'كوكتيل راني بقطع الموز والبرتقال والخوخ.', { unitLabel: 'كأس' }),
  tpItem('cocktail_agab', 'عجب', 'الكوكتيلات وسلطة الفواكه', 70, 'cocktail_agab', 'كوكتيل عجب مانجو وكيوي وآيس كريم.', { unitLabel: 'كأس' }),
  tpItem('cocktail_eshta', 'قشطة', 'الكوكتيلات وسلطة الفواكه', 70, 'cocktail_eshta', 'كوكتيل قشطة مانجو وفواكه مع قشطة بلدي وآيس كريم.', { unitLabel: 'كأس' }),
  tpItem('cocktail_asfahany', 'اصفهاني', 'الكوكتيلات وسلطة الفواكه', 70, 'cocktail_asfahany', 'كوكتيل أصفهاني فراولة وموز وتوت وآيس كريم.', { unitLabel: 'كأس' }),
  tpItem('cocktail_slim_paradise', 'سليم برادايس', 'الكوكتيلات وسلطة الفواكه', 70, 'cocktail_slim_paradise', 'كوكتيل سليم باراديس رمان وموز وآيس كريم.', { unitLabel: 'كأس' }),
  tpItem('cocktail_mix_tropical_mixat', 'مكس تروبيكال برادايس مكسات', 'الكوكتيلات وسلطة الفواكه', 70, 'cocktail_mix_tropical_mixat', 'مكس تروبيكال باراديس بالفواكه والمكسرات والآيس كريم.', { unitLabel: 'كأس' }),
  tpItem('cocktail_fruit_pieces', 'كوكتيل قطع', 'الكوكتيلات وسلطة الفواكه', 35, 'cocktail_fruit_pieces', 'كوب قطع فواكه طازجة مشكلة يومياً.', { isBestSeller: true, unitLabel: 'كوب' }),
  tpItem('salad_tropical_paradise', 'سلطة تروبيكال برادايس', 'الكوكتيلات وسلطة الفواكه', 70, 'salad_tropical_paradise', 'سلطة فواكه تروبيكال باراديس الغنية بالتشكيلة الكاملة.', { unitLabel: 'طبق' }),
  tpItem('bomb_tropical_paradise', 'القنبلة تروبيكال برادايس', 'الكوكتيلات وسلطة الفواكه', 100, 'bomb_tropical_paradise', 'قنبلة تروبيكال باراديس بالكنافة والقشطة والمكسرات والفواكه والعسل.', { isBestSeller: true, unitLabel: 'كأس' }),

  // ── 12. ركن الباور (10) ──
  tpItem('power_king', 'كينج', 'ركن الباور', 100, 'power_king', 'مشروب باور كينج أفوكادو وكيوي وعسل ومكسرات.'),
  tpItem('power_tiger', 'تايجر', 'ركن الباور', 80, 'power_tiger', 'مشروب باور تايجر مانجو ومكسرات وعسل.'),
  tpItem('power_hamdy_el_wazir', 'حمدي الوزير', 'ركن الباور', 100, 'power_hamdy_el_wazir', 'مشروب باور حمدي الوزير بالبلح والمكسرات والعسل.'),
  tpItem('power_leilat_el_omr', 'الليلة العمر', 'ركن الباور', 100, 'power_leilat_el_omr', 'مشروب باور أفوكادو وجرجير ومكسرات وعسل.'),
  tpItem('power_el_hag_metwally', 'الحاج متولي', 'ركن الباور', 130, 'power_el_hag_metwally', 'مشروب الباور الفاخر الحاج متولي بمكسرات كاملة وعسل وآيس كريم.', { isBestSeller: true }),
  tpItem('power_el_emprator', 'الإمبراطور', 'ركن الباور', 100, 'power_el_emprator', 'مشروب باور الإمبراطور بالحليب والمكسرات والآيس كريم.'),
  tpItem('power_el_amer', 'العامر', 'ركن الباور', 100, 'power_el_amer', 'مشروب باور العامر أفوكادو وفستق وعسل.'),
  tpItem('power_super_viagra', 'سوبر فيجرا', 'ركن الباور', 110, 'power_super_viagra', 'مشروب باور سوبر فيجرا أفوكادو ومكسرات وآيس كريم.'),
  tpItem('power_el_saroukh', 'الصاروخ', 'ركن الباور', 100, 'power_el_saroukh', 'مشروب باور الصاروخ مانجو ومكسرات وآيس كريم.'),
  tpItem('power_mix_tropical', 'مكس تروبيكال برادايس', 'ركن الباور', 120, 'power_mix_tropical', 'مشروب الباور المميز مكس تروبيكال باراديس بالمكسرات والآيس كريم.', { isBestSeller: true }),

  // ── 13. الريد بول (7) ──
  tpItem('redbull_pineapple', 'ريدبول أناناس', 'الريد بول', 80, 'redbull_pineapple', 'ريد بول مثلج مع قطع ونكهة الأناناس.'),
  tpItem('redbull_passion', 'ريدبول باشن', 'الريد بول', 80, 'redbull_passion', 'ريد بول مثلج مع باشن فروت فريش.'),
  tpItem('redbull_mix', 'ريدبول مكس', 'الريد بول', 80, 'redbull_mix', 'ريد بول مثلج بميكس الفواكه الاستوائية.', { isBestSeller: true }),
  tpItem('redbull_blueberry', 'ريدبول بلو بيري', 'الريد بول', 80, 'redbull_blueberry', 'ريد بول مثلج بنكهة وحبات البلوبيري.'),
  tpItem('redbull_raspberry', 'ريدبول راس بيري', 'الريد بول', 80, 'redbull_raspberry', 'ريد بول مثلج بنكهة توت الراس بيري.'),
  tpItem('redbull_peach', 'ريدبول خوخ', 'الريد بول', 80, 'redbull_peach', 'ريد بول مثلج بنكهة وقطع الخوخ المنعش.'),
  tpItem('redbull_coconut', 'ريدبول جوز هند', 'الريد بول', 80, 'redbull_coconut', 'ريد بول مثلج بنكهة جوز الهند الاستوائية.'),
];
