import { SeedProductEntry } from '../baseSeedProducts';

const BM_MERCHANT_ID = 'matrouh-rest-burger-makkah';
const BM_MERCHANT_NAME = 'برجر مكة';

function bmItem(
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
    id: `bm_${slug}`,
    name,
    description,
    category: 'restaurants_cafes',
    menuCategory,
    merchantId: BM_MERCHANT_ID,
    merchantShopName: BM_MERCHANT_NAME,
    basePrice,
    ...(options?.compareAtBasePrice ? { compareAtBasePrice: options.compareAtBasePrice } : {}),
    costPrice: Math.round(basePrice * 0.74),
    stock: 50,
    unitLabel: options?.unitLabel ?? 'سندوتش',
    imageUrl: `/assets/menus/burger-makkah/${imageFile}`,
    isBestSeller: Boolean(options?.isBestSeller),
    isOnOffer: Boolean(options?.isOnOffer),
    active: true,
    soldCount: options?.isOnOffer ? 104 : options?.isBestSeller ? 76 : 28,
  };
}

/**
 * Complete menu for برجر مكة (شارع إسكندرية أمام قسم أول، مرسى مطروح) — 94 items across 8 sections.
 */
export const BURGER_MAKKAH_MENU_PRODUCTS: SeedProductEntry[] = [
  // ── عروض مكة (4) ──
  bmItem(
    'offer_double_crispy',
    'عرض الدبل كريسبي',
    'عروض مكة',
    230,
    'offer-double-crispy.webp',
    'عرض مزدوج لعشاق القرمشة: عدد 2 سندوتش دبل كريسبي بالجبنة الشيدر والصوص مع بطاطس ومشروب غازي.',
    { isBestSeller: true, isOnOffer: true, compareAtBasePrice: 275, unitLabel: 'عرض كومبو' }
  ),
  bmItem(
    'offer_box_makka',
    'بوكس مكة',
    'عروض مكة',
    230,
    'offer-box.webp',
    'بوكس التوفير الشامل من برجر مكة: برجر سماش مقرمش مع استربس وبطاطس بالجبنة وحلقات بصل وصوصات.',
    { isBestSeller: true, isOnOffer: true, compareAtBasePrice: 270, unitLabel: 'بوكس عرض' }
  ),
  bmItem(
    'offer_burger_makka',
    'عرض برجر مكه',
    'عروض مكة',
    250,
    'offer-burger.webp',
    'العرض الأقوى بخصم 45 جنيه: عدد 2 برجر سماش بالجبنة السايحة مع باستا وايت صوص كريمي وبطاطس.',
    { isBestSeller: true, isOnOffer: true, compareAtBasePrice: 295, unitLabel: 'عرض خاص' }
  ),
  bmItem(
    'offer_twins',
    'التوينز',
    'عروض مكة',
    190,
    'offer-twins.webp',
    'عرض التوينز الاقتصادي: عدد 2 سندوتش برجر مشكل (سماش لحم + كرسبي تشيكن) مع بطاطس ذهبية.',
    { isBestSeller: true, isOnOffer: true, compareAtBasePrice: 230, unitLabel: 'عرض مزدوج' }
  ),

  // ── سماش برجر (12) ──
  bmItem('classic_smash', 'كلاسيك سماش', 'سماش برجر', 115, 'classic-smash.webp', 'سماش برجر لحم بلدي مشوي مع جبنة شيدر ذائبة وخيار مخلل وصوص كلاسيك في خبز بريوش.', { isBestSeller: true, unitLabel: 'برجر' }),
  bmItem('mushroom_smash', 'مشروم سماش', 'سماش برجر', 125, 'mushroom-smash.webp', 'سماش برجر لحم طازج مع صوص المشروم الكريمي وجبنة ذائبة وبصل مكرمل.', { isBestSeller: true, unitLabel: 'برجر' }),
  bmItem('extra_cheese_smash', 'اكسترا تشيز سماش', 'سماش برجر', 125, 'extra-cheese-smash.webp', 'سماش برجر غارق بطبقات مضاعفة من صوص الجبنة الشيدر الساخنة.', { unitLabel: 'برجر' }),
  bmItem('texas_smash', 'تكساس سماش', 'سماش برجر', 120, 'texas-smash.webp', 'سماش برجر مع لحم مقدد مقرمش وجبنة شيدر وصوص تكساس المدخن.', { unitLabel: 'برجر' }),
  bmItem('mozzarella_smash', 'موتزريلا ستكس سماش', 'سماش برجر', 120, 'mozzarella-smash.webp', 'سماش برجر لحم مع أصابع جبنة موتزاريلا ستكس مقرمشة وصوص خاص.', { unitLabel: 'برجر' }),
  bmItem('bacon_smash', 'بيكون سماش', 'سماش برجر', 130, 'bacon-smash.webp', 'دبل سماش برجر مع شرائح بيكون بقري مدخن وجبنة شيدر وصوص مدخن.', { unitLabel: 'برجر' }),
  bmItem('jalapeno_smash', 'هالبينو سماش', 'سماش برجر', 125, 'jalapeno-smash.webp', 'سماش برجر حار بشرائح فلفل الهالبينو والجبنة الشيدر وصوص سبايسي.', { unitLabel: 'برجر' }),
  bmItem('makka_smash', 'سماش مكه', 'سماش برجر', 150, 'makka-smash.webp', 'سماش مكة المميز بحجم كبير مع بيكون مدخن وطبقات جبنة غنية وصوص مكة السري.', { isBestSeller: true, unitLabel: 'برجر' }),
  bmItem('bbq_smash', 'سماش باربيكيو', 'سماش برجر', 120, 'bbq-smash.webp', 'سماش برجر بطبقات اللحم والجبنة الشيدر وصوص الباربيكيو المدخن.', { unitLabel: 'برجر' }),
  bmItem('cheesy_smash', 'تشيزي سماش', 'سماش برجر', 125, 'cheesy-smash.webp', 'سماش برجر لحم مع شرائح جبنة شيدر سايحة وصوص الجبنة الكريمي.', { unitLabel: 'برجر' }),
  bmItem('fire_smash', 'سماش فاير', 'سماش برجر', 120, 'fire-smash.webp', 'سماش برجر لعشاق الحار مع صوص الفاير السبايسي وجبنة شيدر.', { unitLabel: 'برجر' }),
  bmItem('lamb_smash', 'سماش ضاني', 'سماش برجر', 250, 'lamb-smash.webp', 'سماش برجر من لحم الضاني البلدي الفاخر مع جبنة شيدر وخس وطماطم.', { unitLabel: 'برجر' }),

  // ── كرسبي تشيكن (11) ──
  bmItem('crispy_classic', 'كرسبي كلاسيك', 'كرسبي تشيكن', 110, 'crispy-classic.webp', 'صدر دجاج كرسبي مقرمش مع جبنة شيدر وسلطة كول سلو وصوص كلاسيك.', { isBestSeller: true, unitLabel: 'برجر' }),
  bmItem('crispy_ranch', 'كرسبي رانش', 'كرسبي تشيكن', 120, 'crispy-ranch.webp', 'دجاج كرسبي ذهبي مغطى بصوص الرانش الكريمي والجبنة الشيدر الذائبة.', { unitLabel: 'برجر' }),
  bmItem('crispy_bbq', 'كرسبي باربيكيو', 'كرسبي تشيكن', 120, 'crispy-bbq.webp', 'دجاج كرسبي مقرمش مع صوص الباربيكيو المدخن وجبنة شيدر.', { unitLabel: 'برجر' }),
  bmItem('crispy_extra_cheese', 'كرسبي اكسترا تشيز', 'كرسبي تشيكن', 140, 'crispy-extra-cheese.webp', 'دجاج كرسبي غارق بصوص الجبنة الشيدر الذائبة مع خس طازج.', { unitLabel: 'برجر' }),
  bmItem('crispy_smoked_turkey', 'كرسبي تركي مدخن', 'كرسبي تشيكن', 130, 'crispy-smoked-turkey.webp', 'دجاج كرسبي مقرمش مع شرائح تركي مدخن وخس طازج وصوص كريمي.', { unitLabel: 'برجر' }),
  bmItem('crispy_cheesy', 'كرسبي تشيزي', 'كرسبي تشيكن', 125, 'crispy-cheesy.webp', 'سندوتش دجاج كرسبي مع شريحة جبنة شيدر وخس طازج وصوص.', { unitLabel: 'برجر' }),
  bmItem('crispy_makka', 'كرسبي مكه', 'كرسبي تشيكن', 150, 'crispy-makka.webp', 'سندوتش كرسبي مكة الخاص المغطى بالجبنة السايحة وصوص مكة الغني.', { isBestSeller: true, unitLabel: 'برجر' }),
  bmItem('crispy_zinger', 'كرسبي زنجر', 'كرسبي تشيكن', 130, 'crispy-zinger.webp', 'دجاج زنجر كرسبي حار مع جبنة ذائبة وصوص سبايسي وخس مقرمش.', { isBestSeller: true, unitLabel: 'برجر' }),
  bmItem('crispy_sticks', 'كرسبي ستكس', 'كرسبي تشيكن', 125, 'crispy-sticks.webp', 'دجاج كرسبي مقرمش مع أصابع موتزاريلا ستكس وصوص خاص.', { unitLabel: 'برجر' }),
  bmItem('crispy_fire', 'كرسبي فاير', 'كرسبي تشيكن', 135, 'crispy-fire.webp', 'دبل كرسبي سبايسي بصوص الفاير الحار والجبنة الذائبة.', { unitLabel: 'برجر' }),
  bmItem('crispy_mushroom', 'كرسبي مشروم', 'كرسبي تشيكن', 135, 'crispy-mushroom.webp', 'دجاج كرسبي مقرمش مع صوص مشروم كريمي وخس وطماطم.', { unitLabel: 'برجر' }),

  // ── برجر لحم وفراخ (20) ──
  bmItem('burger_classic', 'برجر كلاسيك', 'برجر لحم وفراخ', 130, 'burger-classic.webp', 'برجر لحم مشوي على اللهب مع خس وطماطم وجبنة وصوص كلاسيك.', { unitLabel: 'برجر' }),
  bmItem('burger_makka', 'برجر مكه', 'برجر لحم وفراخ', 150, 'burger-makka.webp', 'برجر مكة الفاخر بقطعة لحم سميكة مشوية وصوص الجبنة الذائبة.', { isBestSeller: true, unitLabel: 'برجر' }),
  bmItem('burger_cheese', 'برجر جبنه', 'برجر لحم وفراخ', 130, 'burger-cheese.webp', 'برجر لحم مشوي بطبقات جبنة شيدر ذائبة وخس وطماطم ومخلل.', { unitLabel: 'برجر' }),
  bmItem('burger_jalapeno_cheese', 'برجر جبنه هالبينو', 'برجر لحم وفراخ', 140, 'burger-jalapeno-cheese.webp', 'برجر لحم مشوي بالجبنة الشيدر وشرائح فلفل الهالبينو الحار.', { unitLabel: 'برجر' }),
  bmItem('burger_smoked', 'برجر مدخن', 'برجر لحم وفراخ', 140, 'burger-smoked.webp', 'برجر لحم مشوي بنكهة التدخين مع جبنة شيدر وخس وطماطم.', { unitLabel: 'برجر' }),
  bmItem('stuffed_cheese_patty', 'قطعة لحم محشي جبن', 'برجر لحم وفراخ', 85, 'stuffed-cheese-patty.webp', 'قطعة برجر لحم مشوي محشوة من الداخل بجبنة شيدر سايحة.', { unitLabel: 'برجر' }),
  bmItem('cheese_patty', 'اتشيز باتي', 'برجر لحم وفراخ', 120, 'cheese-patty.webp', 'دبل برجر لحم مع جبنة شيدر سايحة وبصل مكرمل ومخلل.', { unitLabel: 'برجر' }),
  bmItem('juicy_burger', 'جوسي برجر', 'برجر لحم وفراخ', 130, 'juicy-burger.webp', 'جوسي برجر لحم سميك محشو جبنة موتزاريلا ذائبة مع خس وطماطم.', { isBestSeller: true, unitLabel: 'برجر' }),
  bmItem('mushroom_lover', 'ماشروم لفر', 'برجر لحم وفراخ', 135, 'mushroom-lover.webp', 'برجر لحم غني بالمشروم المشوح والصوص الكريمي في خبز الكايزر.', { unitLabel: 'برجر' }),
  bmItem('beef_maestro', 'بيف مايسترو', 'برجر لحم وفراخ', 140, 'beef-maestro.webp', 'برجر بيف مايسترو باللحم المشوي والجبنة والخضار الطازج والصوص الخاص.', { unitLabel: 'برجر' }),
  bmItem('chicken_classic', 'تشيكن كلاسيك', 'برجر لحم وفراخ', 80, 'chicken-classic.webp', 'سندوتش تشيكن برجر كلاسيك مقرمش مع خس ومايونيز في خبز طري.', { unitLabel: 'برجر' }),
  bmItem('chicken_ranch', 'تشيكن رانش', 'برجر لحم وفراخ', 90, 'chicken-ranch.webp', 'تشيكن برجر مقرمش مع صوص الرانش الكريمي والجبنة والخس.', { unitLabel: 'برجر' }),
  bmItem('chicken_bbq', 'تشيكن باربيكيو', 'برجر لحم وفراخ', 90, 'chicken-bbq.webp', 'تشيكن برجر مع جبنة شيدر ذائبة وصوص الباربيكيو المدخن.', { unitLabel: 'برجر' }),
  bmItem('chicken_mozzarella_sticks', 'موتزريلا ستيكس تشيكن', 'برجر لحم وفراخ', 95, 'chicken-mozzarella-sticks.webp', 'تشيكن برجر مقرمش مع أصابع جبنة موتزاريلا ستكس وصوص خاص.', { unitLabel: 'برجر' }),
  bmItem('chicken_mushroom', 'تشيكن مشروم', 'برجر لحم وفراخ', 95, 'chicken-mushroom.webp', 'تشيكن برجر مع صوص المشروم الكريمي والجبنة الذائبة.', { unitLabel: 'برجر' }),
  bmItem('chicken_extra_cheese', 'اكسترا تشيز تشيكن', 'برجر لحم وفراخ', 100, 'chicken-extra-cheese.webp', 'تشيكن برجر غارق بصوص الجبنة الشيدر المضاعف.', { unitLabel: 'برجر' }),
  bmItem('chicken_texas', 'تشيكن تكساس', 'برجر لحم وفراخ', 80, 'chicken-texas.webp', 'تشيكن برجر مع صوص تكساس وجبنة شيدر وخس طازج.', { unitLabel: 'برجر' }),
  bmItem('chicken_fire', 'تشيكن فاير', 'برجر لحم وفراخ', 75, 'chicken-fire.webp', 'تشيكن برجر سبايسي بصوص الفاير الحار وخس طازج.', { unitLabel: 'برجر' }),
  bmItem('chicken_makka', 'تشيكن مكه', 'برجر لحم وفراخ', 110, 'chicken-makka.webp', 'تشيكن مكة الفاخر مع جبنة شيدر سايحة وصوص مكة المميز.', { isBestSeller: true, unitLabel: 'برجر' }),
  bmItem('chicken_cheesy', 'تشيكن تشيزي', 'برجر لحم وفراخ', 90, 'chicken-cheesy.webp', 'تشيكن برجر مقرمش مغطى بالجبنة الشيدر السايحة والهالبينو.', { unitLabel: 'برجر' }),

  // ── تورتيلا (13) ──
  bmItem('tortilla_crispy', 'تورتيلا كرسبي', 'تورتيلا', 110, 'tortilla-crispy.webp', 'رول تورتيلا محمص بقطع دجاج كرسبي مقرمش وخس وصوص خاص.', { unitLabel: 'تورتيلا' }),
  bmItem('tortilla_zinger', 'تورتيلا زنجر', 'تورتيلا', 130, 'tortilla-zinger.webp', 'رول تورتيلا بقطع دجاج زنجر حار وجبنة شيدر وخس طازج.', { isBestSeller: true, unitLabel: 'تورتيلا' }),
  bmItem('tortilla_cheese', 'تورتيلا تشيز', 'تورتيلا', 125, 'tortilla-cheese.webp', 'رول تورتيلا دجاج كرسبي غارق بصوص الجبنة الشيدر السايحة.', { unitLabel: 'تورتيلا' }),
  bmItem('tortilla_ranch', 'تورتيلا رانش', 'تورتيلا', 120, 'tortilla-ranch.webp', 'رول تورتيلا مشوي على الجريل بالدجاج المقرمش وصوص الرانش.', { unitLabel: 'تورتيلا' }),
  bmItem('tortilla_bbq', 'تورتيلا باربيكيو', 'تورتيلا', 120, 'tortilla-bbq.webp', 'رول تورتيلا دجاج مع صوص الباربيكيو المدخن وخس وجبنة.', { unitLabel: 'تورتيلا' }),
  bmItem('tortilla_turkey', 'تورتيلا تركي', 'تورتيلا', 125, 'tortilla-turkey.webp', 'رول تورتيلا بشرائح التركي المدخن والدجاج والخس والمايونيز.', { unitLabel: 'تورتيلا' }),
  bmItem('tortilla_jalapeno', 'تورتيلا هالبينو', 'تورتيلا', 130, 'tortilla-jalapeno.webp', 'رول تورتيلا سبايسي بالدجاج وشرائح فلفل الهالبينو والجبنة.', { unitLabel: 'تورتيلا' }),
  bmItem('tortilla_makka', 'تورتيلا مكه', 'تورتيلا', 140, 'tortilla-makka.webp', 'رول تورتيلا مكة الخاص بالدجاج الكرسبي والجبن الذائب والهالبينو وصوص مكة.', { isBestSeller: true, unitLabel: 'تورتيلا' }),
  bmItem('tortilla_fajita', 'تورتيلا فاهيتا', 'تورتيلا', 135, 'tortilla-fajita.webp', 'رول تورتيلا بقطع دجاج فاهيتا مشوي مع فلفل ألوان وجبنة.', { unitLabel: 'تورتيلا' }),
  bmItem('tortilla_fries', 'تورتيلا فرايز', 'تورتيلا', 45, 'tortilla-fries.webp', 'رول تورتيلا بطاطس مقلية مقرمشة مع كاتشب ومايونيز.', { unitLabel: 'تورتيلا' }),
  bmItem('fries_cheese_tortilla', 'فرايز تشيز تورتيلا', 'تورتيلا', 70, 'fries-cheese-tortilla.webp', 'رول تورتيلا بطاطس مقلية مع صوص الجبنة الشيدر الساخن.', { unitLabel: 'تورتيلا' }),
  bmItem('fries_jalapeno_tortilla', 'فرايز هالبينو تورتيلا', 'تورتيلا', 75, 'fries-jalapeno-tortilla.webp', 'رول تورتيلا بطاطس مقلية مع هالبينو حار وصوص جبنة.', { unitLabel: 'تورتيلا' }),
  bmItem('chicken_fries_tortilla', 'تشيكن فرايز تورتيلا', 'تورتيلا', 85, 'chicken-fries-tortilla.webp', 'رول تورتيلا يجمع قطع الدجاج المقرمش والبطاطس الذهبية والصوص.', { unitLabel: 'تورتيلا' }),

  // ── باستا وايت صوص (4) ──
  bmItem('pasta_white_plain', 'وايت صوص ساده', 'باستا وايت صوص', 75, 'pasta-white-plain.webp', 'باستا كريمية بصوص الجبنة الأبيض الغني والأعشاب الإيطالية.', { unitLabel: 'طبق باستا' }),
  bmItem('pasta_white_fajita', 'وايت صوص فاهيتا', 'باستا وايت صوص', 130, 'pasta-white-fajita.webp', 'باستا وايت صوص كريمي مع قطع دجاج فاهيتا مشوي وفلفل ألوان.', { unitLabel: 'طبق باستا' }),
  bmItem('pasta_white_crispy', 'وايت صوص كرسبي', 'باستا وايت صوص', 140, 'pasta-white-crispy.webp', 'باستا وايت صوص كريمي مغطاة بقطع دجاج كرسبي ذهبي مقرمش.', { isBestSeller: true, unitLabel: 'طبق باستا' }),
  bmItem('pasta_crispy_ranch', 'كرسبي رانش باستا', 'باستا وايت صوص', 150, 'pasta-crispy-ranch.webp', 'باستا وايت صوص مع قطع دجاج كرسبي وصوص رانش وباربكيو.', { isBestSeller: true, unitLabel: 'طبق باستا' }),

  // ── فرايز وإضافات (22) ──
  bmItem('fries_beef', 'فرايز بيف', 'فرايز وإضافات', 95, 'fries-beef.webp', 'بطاطس مقلية مقرمشة مغطاة بلحم بيف متبل وصوص جبنة شيدر.', { isBestSeller: true, unitLabel: 'طبق' }),
  bmItem('fries_plain_med', 'فرايز ساده وسط', 'فرايز وإضافات', 30, 'fries-plain-med.webp', 'باكت بطاطس مقلية ذهبية حجم وسط.', { unitLabel: 'باكت' }),
  bmItem('fries_plain_large', 'فرايز ساده كبير', 'فرايز وإضافات', 50, 'fries-plain-large.webp', 'باكت بطاطس مقلية ذهبية حجم كبير.', { unitLabel: 'باكت' }),
  bmItem('fries_crispy', 'فرايز كرسبي', 'فرايز وإضافات', 85, 'fries-crispy.webp', 'بطاطس مقلية مع قطع دجاج كرسبي وصوص الجبنة الشيدر الساخن.', { isBestSeller: true, unitLabel: 'طبق' }),
  bmItem('fries_cheese', 'فرايز تشيز', 'فرايز وإضافات', 70, 'fries-cheese.webp', 'بطاطس مقلية مقرمشة غارقة بصوص الجبنة الشيدر الساخن.', { unitLabel: 'طبق' }),
  bmItem('fries_mozzarella', 'فرايز موتزريلا', 'فرايز وإضافات', 85, 'fries-mozzarella.webp', 'بطاطس مقلية مغطاة بطبقة غنية من جبنة الموتزاريلا السايحة.', { unitLabel: 'طبق' }),
  bmItem('fries_jalapeno', 'فرايز هالبينو', 'فرايز وإضافات', 80, 'fries-jalapeno.webp', 'بطاطس مقلية بصوص الجبنة الشيدر وشرائح فلفل الهالبينو.', { unitLabel: 'طبق' }),
  bmItem('sauce_ranch', 'صوص رانش', 'فرايز وإضافات', 20, 'sauce-ranch.webp', 'علبة صوص رانش كريمي بالأعشاب.', { unitLabel: 'علبة صوص' }),
  bmItem('sauce_bbq', 'صوص باربيكيو', 'فرايز وإضافات', 20, 'sauce-bbq.webp', 'علبة صوص باربيكيو مدخن.', { unitLabel: 'علبة صوص' }),
  bmItem('sauce_cheddar', 'صوص شيدر', 'فرايز وإضافات', 20, 'sauce-cheddar.webp', 'علبة صوص جبنة شيدر ساخن وكريمي.', { unitLabel: 'علبة صوص' }),
  bmItem('sauce_texas', 'صوص تكساس', 'فرايز وإضافات', 20, 'sauce-texas.webp', 'علبة صوص تكساس الكريمي المميز.', { unitLabel: 'علبة صوص' }),
  bmItem('sauce_fire', 'صوص فاير', 'فرايز وإضافات', 20, 'sauce-fire.webp', 'علبة صوص فاير حار لعشاق السبايسي.', { unitLabel: 'علبة صوص' }),
  bmItem('sauce_ketchup', 'صوص كاتشب', 'فرايز وإضافات', 20, 'sauce-ketchup.webp', 'علبة صوص كاتشب طماطم.', { unitLabel: 'علبة صوص' }),
  bmItem('sauce_mayo', 'صوص مايونيز', 'فرايز وإضافات', 20, 'sauce-mayo.webp', 'علبة صوص مايونيز كريمي.', { unitLabel: 'علبة صوص' }),
  bmItem('sauce_chili', 'صوص شيلي', 'فرايز وإضافات', 20, 'sauce-chili.webp', 'علبة صوص سويت شيلي حار حلو.', { unitLabel: 'علبة صوص' }),
  bmItem('sauce_makka', 'صوص مكه', 'فرايز وإضافات', 20, 'sauce-makka.webp', 'علبة صوص برجر مكة السري الكريمي المدخن.', { unitLabel: 'علبة صوص' }),
  bmItem('extra_mozzarella_sticks', 'موتزريلا ستيكس اضافة', 'فرايز وإضافات', 50, 'extra-mozzarella-sticks.webp', 'أصابع جبنة موتزاريلا مقرمشة تقدم ساخنة.', { unitLabel: 'طبق' }),
  bmItem('onion_rings', 'حلقات بصل', 'فرايز وإضافات', 65, 'onion-rings.webp', 'حلقات بصل ذهبية مقرمشة.', { unitLabel: 'طبق' }),
  bmItem('extra_jalapeno_turkey', 'هالبينو/تركي مدخن', 'فرايز وإضافات', 15, 'extra-jalapeno-turkey.webp', 'إضافة شرائح هالبينو أو تركي مدخن للسندوتش.', { unitLabel: 'إضافة' }),
  bmItem('extra_smoked_bacon', 'بيكون مدخن', 'فرايز وإضافات', 20, 'extra-smoked-bacon.webp', 'إضافة شرائح بيكون بقري مدخن.', { unitLabel: 'إضافة' }),
  bmItem('extra_beef_smash', 'سماش لحمه', 'فرايز وإضافات', 60, 'extra-beef-smash.webp', 'إضافة قطعة برجر سماش لحم مشوي.', { unitLabel: 'قطعة' }),
  bmItem('extra_chicken_smash', 'سماش فراخ', 'فرايز وإضافات', 40, 'extra-chicken-smash.webp', 'إضافة قطعة سماش دجاج مشوي.', { unitLabel: 'قطعة' }),

  // ── مشروبات (8) ──
  bmItem('drink_pepsi', 'بيبسي', 'مشروبات', 40, 'drink-pepsi.webp', 'كانز بيبسي مثلج ومنعش.', { unitLabel: 'كانز' }),
  bmItem('drink_7up', 'سفن اب', 'مشروبات', 40, 'drink-7up.webp', 'كانز سفن أب بارد ومنعش.', { unitLabel: 'كانز' }),
  bmItem('drink_vcola', 'في كولا', 'مشروبات', 40, 'drink-vcola.webp', 'كانز في كولا مثلج.', { unitLabel: 'كانز' }),
  bmItem('drink_fayrouz', 'فيروز', 'مشروبات', 40, 'drink-fayrouz.webp', 'كانز فيروز أناناس بارد.', { unitLabel: 'كانز' }),
  bmItem('drink_schweppes', 'شويبس', 'مشروبات', 40, 'drink-schweppes.webp', 'كانز شويبس رمان مثلج.', { unitLabel: 'كانز' }),
  bmItem('drink_redbull', 'ريد بول', 'مشروبات', 80, 'drink-redbull.webp', 'مشروب طاقة ريد بول مثلج.', { unitLabel: 'كانز' }),
  bmItem('drink_fury', 'فيوري', 'مشروبات', 45, 'drink-fury.webp', 'مشروب طاقة فيوري بارد.', { unitLabel: 'زجاجة' }),
  bmItem('drink_water', 'مياه', 'مشروبات', 10, 'drink-water.webp', 'زجاجة مياه معدنية باردة.', { unitLabel: 'زجاجة' }),
];
