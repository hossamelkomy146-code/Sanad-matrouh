import { SeedProductEntry } from '../baseSeedProducts';

const PT_MERCHANT_ID = 'matrouh-rest-pizza-el-tekia';
const PT_MERCHANT_NAME = 'بيتزا التكية';

function ptItem(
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
    id: `pt_${slug}`,
    name,
    description,
    category: 'restaurants_cafes',
    menuCategory,
    merchantId: PT_MERCHANT_ID,
    merchantShopName: PT_MERCHANT_NAME,
    basePrice,
    costPrice: Math.round(basePrice * 0.74),
    stock: 50,
    unitLabel: options?.unitLabel ?? 'قطعة',
    imageUrl: `/assets/menus/pizza-el-tekia/${imageFile}`,
    isBestSeller: Boolean(options?.isBestSeller),
    isOnOffer: false,
    active: true,
    soldCount: options?.isBestSeller ? 82 : 28,
  };
}

/**
 * Complete menu for بيتزا التكية (شارع التحرير برج الزيتون، مرسى مطروح) — 121 items across 8 sections.
 */
export const PIZZA_EL_TEKIA_MENU_PRODUCTS: SeedProductEntry[] = [
  // ── فطير حادق (18) ──
  ptItem('fateer_sausage', 'فطيرة سجق', 'فطير حادق', 170, 'fateer-meats.webp', 'فطيرة شرقي مورقة محشوة سجق بلدي متبل مع فلفل وزيتون وجبنة موتزاريلا.', { isBestSeller: true, unitLabel: 'فطيرة' }),
  ptItem('fateer_minced', 'فطيرة مفروم', 'فطير حادق', 170, 'fateer-meats.webp', 'فطيرة شرقي ساخنة محشوة لحم مفروم متبل وفلفل ألوان وطماطم وجبنة موتزاريلا.', { unitLabel: 'فطيرة' }),
  ptItem('fateer_hotdog', 'فطيرة سوسيس', 'فطير حادق', 170, 'fateer-meats.webp', 'فطيرة شرقي مقرمشة بشرائح السوسيس والخضار والجبنة الذائبة.', { unitLabel: 'فطيرة' }),
  ptItem('fateer_mushroom', 'فطيرة مشروم', 'فطير حادق', 170, 'fateer-cheese.webp', 'فطيرة شرقي محشوة مشروم طازج مع فلفل ألوان وزيتون وموتزاريلا.', { unitLabel: 'فطيرة' }),
  ptItem('fateer_mix_cheese', 'فطيرة مكس جبن', 'فطير حادق', 180, 'fateer-cheese.webp', 'فطيرة شرقي غنية بمزيج جبنة موتزاريلا وشيدر ورومي وكيري ذائبة.', { isBestSeller: true, unitLabel: 'فطيرة' }),
  ptItem('fateer_kiri', 'فطيرة كيري', 'فطير حادق', 170, 'fateer-cheese.webp', 'فطيرة شرقي هشة بحشوة جبنة كيري الكريمية والزيتون والفلفل.', { unitLabel: 'فطيرة' }),
  ptItem('fateer_tuna', 'فطيرة تونة', 'فطير حادق', 190, 'fateer-seafood.webp', 'فطيرة شرقي محشوة قطع تونة فاخرة مع بصل وفلفل وزيتون وموتزاريلا.', { unitLabel: 'فطيرة' }),
  ptItem('fateer_chicken', 'فطيرة فراخ', 'فطير حادق', 190, 'fateer-chicken.webp', 'فطيرة شرقي بقطع الدجاج المتبل والفلفل الألوان والجبنة الموتزاريلا.', { isBestSeller: true, unitLabel: 'فطيرة' }),
  ptItem('fateer_pastrami', 'فطيرة بسطرمة', 'فطير حادق', 190, 'fateer-meats.webp', 'فطيرة شرقي محشوة شرائح بسطرمة بلدي مع فلفل وزيتون وموتزاريلا.', { unitLabel: 'فطيرة' }),
  ptItem('fateer_two_meats', 'فطيرة صنفين لحوم', 'فطير حادق', 190, 'fateer-meats.webp', 'فطيرة شرقي محشوة بصنفين من اللحوم المختارة مع الخضار والجبنة.', { unitLabel: 'فطيرة' }),
  ptItem('fateer_super_supreme', 'فطيرة سوبر سوبريم', 'فطير حادق', 190, 'fateer-meats.webp', 'فطيرة سوبر سوبريم بتشكيلة لحوم وخضار طازج ومشروم وموتزاريلا.', { unitLabel: 'فطيرة' }),
  ptItem('fateer_mix_meats', 'فطيرة مكس لحوم', 'فطير حادق', 200, 'fateer-meats.webp', 'فطيرة مكس لحوم غنية بالسجق والمفروم والبسطرمة والجبنة الموتزاريلا.', { isBestSeller: true, unitLabel: 'فطيرة' }),
  ptItem('fateer_mix_chicken', 'فطيرة مكس فراخ', 'فطير حادق', 200, 'fateer-chicken.webp', 'فطيرة مكس فراخ بقطع الدجاج المشوي والاستربس مع الخضار والموتزاريلا.', { unitLabel: 'فطيرة' }),
  ptItem('fateer_salami', 'فطيرة سلامي', 'فطير حادق', 200, 'fateer-meats.webp', 'فطيرة شرقي بشرائح السلامي المدخن والجبنة الموتزاريلا والزيتون.', { unitLabel: 'فطيرة' }),
  ptItem('fateer_tekia_savory', 'فطيرة التكية', 'فطير حادق', 220, 'fateer-meats.webp', 'فطيرة التكية الخاصة بخلطة لحوم ودجاج ومكس جبن غني على طريقة التكية.', { isBestSeller: true, unitLabel: 'فطيرة' }),
  ptItem('fateer_calamari', 'فطيرة سبيط', 'فطير حادق', 260, 'fateer-seafood.webp', 'فطيرة شرقي فاخرة محشوة قطع سبيط متبل مع فلفل وجبنة موتزاريلا.', { unitLabel: 'فطيرة' }),
  ptItem('fateer_shrimp', 'فطيرة جمبري', 'فطير حادق', 300, 'fateer-seafood.webp', 'فطيرة شرقي محشوة جمبري طازج متبل مع خضار وموتزاريلا سايحة.', { unitLabel: 'فطيرة' }),
  ptItem('fateer_seafood', 'فطيرة فواكه بحر', 'فطير حادق', 300, 'fateer-seafood.webp', 'فطيرة سي فود فاخرة بالجمبري والسبيط وفواكه البحر والجبنة الذائبة.', { unitLabel: 'فطيرة' }),

  // ── فطير حلو (12) ──
  ptItem('sweet_sugar', 'فطيرة سكر', 'فطير حلو', 50, 'fateer-sweet-classic.webp', 'فطيرة شرقي ساخنة ومورقة مغطاة بالسكر البودرة واللبن الدافئ.', { unitLabel: 'فطيرة' }),
  ptItem('sweet_custard', 'فطيرة كاستر', 'فطير حلو', 50, 'fateer-sweet-classic.webp', 'فطيرة حلو محشوة كاسترد كريمي ناعم وسكر بودرة.', { isBestSeller: true, unitLabel: 'فطيرة' }),
  ptItem('sweet_bughasha', 'فطيرة بغاشة', 'فطير حلو', 85, 'fateer-sweet-classic.webp', 'فطيرة بغاشة مقرمشة ومورقة محشوة كاسترد ومغطاة بالسكر والعسل.', { unitLabel: 'فطيرة' }),
  ptItem('sweet_raisins_coconut', 'فطيرة زبيب وجوز هند', 'فطير حلو', 90, 'fateer-sweet-classic.webp', 'فطيرة حلو بالزبيب الذهبي وجوز الهند المبشور والسكر البودرة.', { unitLabel: 'فطيرة' }),
  ptItem('sweet_eshta_honey', 'فطيرة قشطة وعسل', 'فطير حلو', 120, 'fateer-sweet-classic.webp', 'فطيرة شرقي ساخنة مغطاة بقشطة بلدي طازجة وعسل نحل طبيعي.', { isBestSeller: true, unitLabel: 'فطيرة' }),
  ptItem('sweet_chocolate', 'فطيرة شيكولاته', 'فطير حلو', 120, 'fateer-sweet-choco.webp', 'فطيرة حلو غارقة بصوص الشيكولاتة الكريمي الغني.', { unitLabel: 'فطيرة' }),
  ptItem('sweet_basbousa', 'فطيرة بسبوسة', 'فطير حلو', 130, 'fateer-sweet-classic.webp', 'فطيرة شرقي محشوة بسبوسة طرية بالقشطة والسكر.', { unitLabel: 'فطيرة' }),
  ptItem('sweet_fruits', 'فطيرة فواكه', 'فطير حلو', 140, 'fateer-sweet-choco.webp', 'فطيرة حلو مزينة بشرائح الفواكه الطازجة والكاسترد والقشطة.', { unitLabel: 'فطيرة' }),
  ptItem('sweet_nuts', 'فطيرة مكسرات', 'فطير حلو', 150, 'fateer-sweet-choco.webp', 'فطيرة حلو فاخرة بتشكيلة مكسرات محمصة وقشطة وعسل.', { unitLabel: 'فطيرة' }),
  ptItem('sweet_hohos', 'فطيرة هوهوز', 'فطير حلو', 160, 'fateer-sweet-choco.webp', 'فطيرة حلو بقطع كيك هوهوز وصوص الشيكولاتة الكريمي.', { unitLabel: 'فطيرة' }),
  ptItem('sweet_pistachio', 'فطيرة بستاشيو', 'فطير حلو', 170, 'fateer-sweet-choco.webp', 'فطيرة حلو فاخرة بصوص البستاشيو الكريمي والفستق المجروش.', { isBestSeller: true, unitLabel: 'فطيرة' }),
  ptItem('sweet_tekia', 'فطيرة التكية حلو', 'فطير حلو', 180, 'fateer-sweet-choco.webp', 'فطيرة التكية الحلو المميزة بالقشطة والمكسرات والشيكولاتة والفواكه.', { isBestSeller: true, unitLabel: 'فطيرة' }),

  // ── رول (18) ──
  ptItem('roll_sausage', 'رول سجق', 'رول', 150, 'roll-savory.webp', 'رول فطير مخبوز محشو سجق بلدي وفلفل وزيتون وموتزاريلا.', { unitLabel: 'رول' }),
  ptItem('roll_minced', 'رول مفروم', 'رول', 150, 'roll-savory.webp', 'رول فطير ذهبي محشو لحم مفروم متبل وخضار وجبنة ذائبة.', { unitLabel: 'رول' }),
  ptItem('roll_hotdog', 'رول سوسيس', 'رول', 150, 'roll-savory.webp', 'رول فطير مقرمش محشو سوسيس وفلفل ألوان وموتزاريلا.', { unitLabel: 'رول' }),
  ptItem('roll_mushroom', 'رول مشروم', 'رول', 150, 'roll-savory.webp', 'رول فطير محشو مشروم طازج وزيتون وموتزاريلا سايحة.', { unitLabel: 'رول' }),
  ptItem('roll_mix_cheese', 'رول مكس جبن', 'رول', 160, 'roll-savory.webp', 'رول فطير ساخن بحشوة مكس أجبان موتزاريلا وشيدر ورومي.', { unitLabel: 'رول' }),
  ptItem('roll_kiri', 'رول كيري', 'رول', 150, 'roll-savory.webp', 'رول فطير هش محشو جبنة كيري كريمي وزيتون وفلفل.', { unitLabel: 'رول' }),
  ptItem('roll_tuna', 'رول تونة', 'رول', 170, 'roll-seafood.webp', 'رول فطير محشو قطع تونة متبلة وبصل وفلفل وجبنة.', { unitLabel: 'رول' }),
  ptItem('roll_chicken', 'رول فراخ', 'رول', 170, 'roll-savory.webp', 'رول فطير محشو قطع دجاج متبل وفلفل ألوان وموتزاريلا.', { isBestSeller: true, unitLabel: 'رول' }),
  ptItem('roll_pastrami', 'رول بسطرمة', 'رول', 170, 'roll-savory.webp', 'رول فطير مقرمش محشو بسطرمة بلدي وخضار وموتزاريلا.', { unitLabel: 'رول' }),
  ptItem('roll_two_meats', 'رول صنفين لحوم', 'رول', 170, 'roll-savory.webp', 'رول فطير محشو بصنفين لحوم من اختيارك مع الجبنة الذائبة.', { unitLabel: 'رول' }),
  ptItem('roll_beefy', 'رول بيفي', 'رول', 170, 'roll-savory.webp', 'رول فطير بيفي غني باللحوم المدخنة والخضار والجبنة.', { unitLabel: 'رول' }),
  ptItem('roll_mix_meats', 'رول مكس لحوم', 'رول', 180, 'roll-savory.webp', 'رول مكس لحوم فاخر بالسجق والمفروم والبسطرمة والموتزاريلا.', { isBestSeller: true, unitLabel: 'رول' }),
  ptItem('roll_mix_chicken', 'رول مكس فراخ', 'رول', 180, 'roll-savory.webp', 'رول مكس فراخ بقطع دجاج مشوي واستربس مع الجبنة الذائبة.', { unitLabel: 'رول' }),
  ptItem('roll_salami', 'رول سلامي', 'رول', 180, 'roll-savory.webp', 'رول فطير محشو شرائح سلامي مدخن وموتزاريلا وزيتون.', { unitLabel: 'رول' }),
  ptItem('roll_tekia', 'رول التكية', 'رول', 200, 'roll-savory.webp', 'رول التكية الخاص بتوليفة لحوم ودجاج وأجبان ذائبة.', { isBestSeller: true, unitLabel: 'رول' }),
  ptItem('roll_calamari', 'رول سبيط', 'رول', 240, 'roll-seafood.webp', 'رول فطير محشو قطع سبيط متبل وفلفل وجبنة موتزاريلا.', { unitLabel: 'رول' }),
  ptItem('roll_shrimp', 'رول جمبري', 'رول', 280, 'roll-seafood.webp', 'رول فطير فاخر محشو جمبري طازج متبل وجبنة ذائبة.', { unitLabel: 'رول' }),
  ptItem('roll_seafood', 'رول فواكه بحر', 'رول', 280, 'roll-seafood.webp', 'رول سي فود بالجمبري والسبيط وفواكه البحر والموتزاريلا.', { unitLabel: 'رول' }),

  // ── سندوتشات وبرجر (16) ──
  ptItem('sand_fries_syrian', 'سندوتش بطاطس سوري', 'سندوتشات وبرجر', 35, 'syrian-fries.webp', 'سندوتش بطاطس مقلية مقرمشة بالثومية والخيار المخلل في خبز سوري محمص.', { isBestSeller: true, unitLabel: 'سندوتش' }),
  ptItem('sand_fries_french', 'سندوتش بطاطس فرنساوي', 'سندوتشات وبرجر', 50, 'french-sandwich.webp', 'سندوتش بطاطس مقلية بالجبنة والصوصات في خبز فينو فرنساوي ساخن.', { unitLabel: 'سندوتش' }),
  ptItem('sand_liver_syrian', 'سندوتش كبدة سوري', 'سندوتشات وبرجر', 45, 'syrian-meat.webp', 'سندوتش كبدة إسكندراني بالثوم والفلفل الأخضر في خبز سوري محمص.', { unitLabel: 'سندوتش' }),
  ptItem('sand_liver_french', 'سندوتش كبدة فرنساوي', 'سندوتشات وبرجر', 45, 'french-sandwich.webp', 'سندوتش كبدة متبلة بالفلفل والطحينة في خبز فرنساوي طازج.', { unitLabel: 'سندوتش' }),
  ptItem('sand_sausage_syrian', 'سندوتش سجق سوري', 'سندوتشات وبرجر', 50, 'syrian-meat.webp', 'سندوتش سجق شرقي متشوح بالفلفل في خبز سوري محمص.', { unitLabel: 'سندوتش' }),
  ptItem('sand_sausage_french', 'سندوتش سجق فرنساوي', 'سندوتشات وبرجر', 70, 'french-sandwich.webp', 'سندوتش سجق بلدي متبل مع خضار وصوصات في خبز فرنساوي.', { unitLabel: 'سندوتش' }),
  ptItem('sand_hotdog_syrian', 'سندوتش سوسيس سوري', 'سندوتشات وبرجر', 50, 'syrian-meat.webp', 'سندوتش سوسيس متبل بالخضار والصوص في خبز سوري محمص.', { unitLabel: 'سندوتش' }),
  ptItem('sand_hotdog_french', 'سندوتش سوسيس فرنساوي', 'سندوتشات وبرجر', 70, 'french-sandwich.webp', 'سندوتش سوسيس ساخن مع خس وصوصات في خبز فرنساوي.', { unitLabel: 'سندوتش' }),
  ptItem('sand_strips_syrian', 'سندوتش استربس سوري', 'سندوتشات وبرجر', 80, 'syrian-meat.webp', 'سندوتش قطع دجاج استربس كرسبي مع ثومية وخس في خبز سوري محمص.', { isBestSeller: true, unitLabel: 'سندوتش' }),
  ptItem('sand_strips_french', 'سندوتش استربس فرنساوي', 'سندوتشات وبرجر', 100, 'french-sandwich.webp', 'سندوتش دجاج استربس مقرمش مع جبنة شيدر وصوص في خبز فرنساوي.', { unitLabel: 'سندوتش' }),
  ptItem('sand_kofta_syrian', 'سندوتش كفتة سوري', 'سندوتشات وبرجر', 80, 'syrian-meat.webp', 'سندوتش كفتة مشوية مع طحينة وسلطة في خبز سوري محمص.', { unitLabel: 'سندوتش' }),
  ptItem('sand_kofta_french', 'سندوتش كفتة فرنساوي', 'سندوتشات وبرجر', 80, 'french-sandwich.webp', 'سندوتش كفتة مشوية متبلة مع طحينة وخضار في خبز فرنساوي.', { unitLabel: 'سندوتش' }),
  ptItem('beef_burger', 'برجر لحمة', 'سندوتشات وبرجر', 90, 'burger.webp', 'سندوتش برجر لحم مشوي مع جبنة شيدر وخس وطماطم وصوص خاص.', { isBestSeller: true, unitLabel: 'سندوتش' }),
  ptItem('chicken_burger', 'برجر فراخ', 'سندوتشات وبرجر', 90, 'burger.webp', 'سندوتش برجر دجاج مقرمش مع جبنة شيدر وخس ومايونيز.', { unitLabel: 'سندوتش' }),
  ptItem('fries_packet', 'باكيت بطاطس', 'سندوتشات وبرجر', 40, 'cheese-fries.webp', 'باكيت بطاطس مقلية ذهبية ومقرمشة.', { unitLabel: 'باكيت' }),
  ptItem('fries_cheese_packet', 'باكيت بطاطس بالجبنة', 'سندوتشات وبرجر', 60, 'cheese-fries.webp', 'باكيت بطاطس مقلية مقرمشة غارقة بصوص الجبنة الشيدر الساخن.', { isBestSeller: true, unitLabel: 'باكيت' }),

  // ── مكرونات (10) ──
  ptItem('pasta_mix_cheese', 'مكرونة مكس جبن', 'مكرونات', 100, 'pasta-bake.webp', 'طاجن مكرونة فرن غارق بمزيج الجبن الموتزاريلا والشيدر الذائبة.', { unitLabel: 'طاجن' }),
  ptItem('pasta_minced', 'مكرونة مفروم', 'مكرونات', 100, 'pasta-bake.webp', 'طاجن مكرونة باللحم المفروم المتبل والصلصة ووجه جبنة محمر.', { isBestSeller: true, unitLabel: 'طاجن' }),
  ptItem('pasta_sausage', 'مكرونة سجق', 'مكرونات', 100, 'pasta-bake.webp', 'طاجن مكرونة بالسجق البلدي والصلصة الغنية في الفرن.', { unitLabel: 'طاجن' }),
  ptItem('pasta_hotdog', 'مكرونة سوسيس', 'مكرونات', 100, 'pasta-bake.webp', 'طاجن مكرونة بشرائح السوسيس والصوص الأحمر والموتزاريلا.', { unitLabel: 'طاجن' }),
  ptItem('pasta_chicken', 'مكرونة فراخ', 'مكرونات', 120, 'pasta-bake.webp', 'طاجن مكرونة بقطع الدجاج المتبلة ووجه جبنة موتزاريلا ذهبية.', { isBestSeller: true, unitLabel: 'طاجن' }),
  ptItem('pasta_pastrami', 'مكرونة بسطرمة', 'مكرونات', 120, 'pasta-bake.webp', 'طاجن مكرونة فرن بشرائح البسطرمة البلدي والجبنة الذائبة.', { unitLabel: 'طاجن' }),
  ptItem('pasta_mix_meats', 'مكرونة مكس لحوم', 'مكرونات', 130, 'pasta-bake.webp', 'طاجن مكرونة مكس لحوم غني بالسجق والمفروم والبسطرمة والجبنة.', { unitLabel: 'طاجن' }),
  ptItem('pasta_tuna', 'مكرونة تونة', 'مكرونات', 130, 'pasta-seafood.webp', 'طاجن مكرونة بقطع التونة الفاخرة والفلفل والزيتون والجبنة.', { unitLabel: 'طاجن' }),
  ptItem('pasta_shrimp', 'مكرونة جمبري', 'مكرونات', 200, 'pasta-seafood.webp', 'طاجن مكرونة جمبري بالصوص الكريمي الغني والموتزاريلا.', { unitLabel: 'طاجن' }),
  ptItem('pasta_seafood', 'مكرونة سي فود', 'مكرونات', 200, 'pasta-seafood.webp', 'طاجن مكرونة سي فود بالجمبري والسبيط والصوص الأبيض والجبنة.', { isBestSeller: true, unitLabel: 'طاجن' }),

  // ── بيتزا (20) ──
  ptItem('pizza_margherita', 'بيتزا مرجريتا', 'بيتزا', 90, 'pizza-margherita.webp', 'بيتزا مارجريتا كلاسيكية بصلصة الطماطم وجبنة الموتزاريلا والزعتر.', { isBestSeller: true, unitLabel: 'بيتزا' }),
  ptItem('pizza_mix_cheese', 'بيتزا مكس جبن', 'بيتزا', 110, 'pizza-mix-cheese.webp', 'بيتزا غنية بمزيج الموتزاريلا والشيدر والرومي والكيري.', { isBestSeller: true, unitLabel: 'بيتزا' }),
  ptItem('pizza_minced', 'بيتزا مفروم', 'بيتزا', 110, 'pizza-minced-beef.webp', 'بيتزا باللحم المفروم المتبل والفلفل الألوان والزيتون والموتزاريلا.', { unitLabel: 'بيتزا' }),
  ptItem('pizza_sausage', 'بيتزا سجق', 'بيتزا', 110, 'pizza-sausage.webp', 'بيتزا السجق البلدي المتبل مع الفلفل والطماطم والموتزاريلا.', { isBestSeller: true, unitLabel: 'بيتزا' }),
  ptItem('pizza_hotdog', 'بيتزا سوسيس', 'بيتزا', 110, 'pizza-hotdog.webp', 'بيتزا شرائح السوسيس مع الفلفل والزيتون وجبنة الموتزاريلا.', { unitLabel: 'بيتزا' }),
  ptItem('pizza_mushroom', 'بيتزا مشروم', 'بيتزا', 110, 'pizza-mushroom.webp', 'بيتزا مشروم طازج مع فلفل ألوان وزيتون أسود وموتزاريلا.', { unitLabel: 'بيتزا' }),
  ptItem('pizza_tuna', 'بيتزا تونة', 'بيتزا', 120, 'pizza-seafood.webp', 'بيتزا التونة بقطع التونة والبصل والزيتون والموتزاريلا.', { unitLabel: 'بيتزا' }),
  ptItem('pizza_chicken', 'بيتزا فراخ', 'بيتزا', 120, 'pizza-chicken.webp', 'بيتزا قطع الدجاج المتبل مع الفلفل الألوان والزيتون والموتزاريلا.', { isBestSeller: true, unitLabel: 'بيتزا' }),
  ptItem('pizza_smoked_turkey', 'بيتزا رومي مدخن', 'بيتزا', 120, 'pizza-meats.webp', 'بيتزا شرائح الرومي المدخن مع الموتزاريلا والفلفل والزيتون.', { unitLabel: 'بيتزا' }),
  ptItem('pizza_strips', 'بيتزا استربس', 'بيتزا', 120, 'pizza-meats.webp', 'بيتزا قطع دجاج الاستربس الكرسبي مع الموتزاريلا والصوص.', { unitLabel: 'بيتزا' }),
  ptItem('pizza_mix_chicken', 'بيتزا مكس فراخ', 'بيتزا', 130, 'pizza-chicken.webp', 'بيتزا مكس فراخ بتشكيلة دجاج مشوي واستربس وموتزاريلا غنية.', { unitLabel: 'بيتزا' }),
  ptItem('pizza_pastrami', 'بيتزا بسطرمة', 'بيتزا', 130, 'pizza-meats.webp', 'بيتزا شرائح البسطرمة البلدي مع الفلفل والزيتون والموتزاريلا.', { unitLabel: 'بيتزا' }),
  ptItem('pizza_two_meats', 'بيتزا صنفين لحوم', 'بيتزا', 130, 'pizza-meats.webp', 'بيتزا محضرة بصنفين من اللحوم المختارة مع الجبنة الذائبة.', { unitLabel: 'بيتزا' }),
  ptItem('pizza_mix_meats', 'بيتزا مكس لحوم', 'بيتزا', 130, 'pizza-meats.webp', 'بيتزا مكس لحوم غنية بالسجق والمفروم والبسطرمة والسلامي.', { isBestSeller: true, unitLabel: 'بيتزا' }),
  ptItem('pizza_super_supreme', 'بيتزا سوبر سوبريم', 'بيتزا', 130, 'pizza-meats.webp', 'بيتزا سوبر سوبريم بتشكيلة لحوم وخضار ومشروم وموتزاريلا.', { unitLabel: 'بيتزا' }),
  ptItem('pizza_salami', 'بيتزا سلامي', 'بيتزا', 130, 'pizza-meats.webp', 'بيتزا شرائح السلامي المدخن مع صلصة الطماطم والموتزاريلا.', { unitLabel: 'بيتزا' }),
  ptItem('pizza_tekia', 'بيتزا التكية', 'بيتزا', 140, 'pizza-meats.webp', 'بيتزا التكية المميزة بمزيج لحوم ودجاج وأجبان خاصة.', { isBestSeller: true, unitLabel: 'بيتزا' }),
  ptItem('pizza_calamari', 'بيتزا سبيط', 'بيتزا', 190, 'pizza-seafood.webp', 'بيتزا قطع السبيط الطازج المتبل مع الفلفل والموتزاريلا.', { unitLabel: 'بيتزا' }),
  ptItem('pizza_shrimp', 'بيتزا جمبري', 'بيتزا', 200, 'pizza-seafood.webp', 'بيتزا جمبري فاخرة بقطع الجمبري المتبل والموتزاريلا.', { unitLabel: 'بيتزا' }),
  ptItem('pizza_seafood', 'بيتزا فواكه البحر', 'بيتزا', 200, 'pizza-seafood.webp', 'بيتزا فواكه البحر بالجمبري والسبيط والزيتون والأعشاب.', { unitLabel: 'بيتزا' }),

  // ── كريب (19) ──
  ptItem('crepe_mozzarella', 'كريب موزاريلا', 'كريب', 75, 'crepe-mozzarella.webp', 'كريب ساخن مقرمش بحشوة جبنة موتزاريلا ذائبة وزيتون وفلفل.', { unitLabel: 'كريب' }),
  ptItem('crepe_fries', 'كريب بطاطس', 'كريب', 85, 'crepe-fries.webp', 'كريب بطاطس مقلية مقرمشة مع كاتشب ومايونيز وجبنة موتزاريلا.', { unitLabel: 'كريب' }),
  ptItem('crepe_mix_cheese', 'كريب مكس جبن', 'كريب', 110, 'crepe-mix-cheese.webp', 'كريب غني بمزيج جبنة موتزاريلا وشيدر ورومي ذائبة.', { isBestSeller: true, unitLabel: 'كريب' }),
  ptItem('crepe_sausage', 'كريب سجق', 'كريب', 110, 'crepe-sausage.webp', 'كريب سجق بلدي متبل مع بطاطس وخضار وجبنة موتزاريلا.', { unitLabel: 'كريب' }),
  ptItem('crepe_minced', 'كريب مفروم', 'كريب', 110, 'crepe-meats.webp', 'كريب لحم مفروم متبل مع فلفل وزيتون وموتزاريلا.', { unitLabel: 'كريب' }),
  ptItem('crepe_hotdog', 'كريب سوسيس', 'كريب', 110, 'crepe-hotdog.webp', 'كريب شرائح السوسيس مع بطاطس وصوصات وموتزاريلا.', { unitLabel: 'كريب' }),
  ptItem('crepe_burger', 'كريب برجر', 'كريب', 120, 'crepe-burger.webp', 'كريب قطع برجر مشوي مع جبنة شيدر وخس وصوص خاص.', { unitLabel: 'كريب' }),
  ptItem('crepe_chicken', 'كريب فراخ', 'كريب', 130, 'crepe-chicken.webp', 'كريب قطع دجاج مشوي متبل مع بطاطس وجبنة موتزاريلا.', { isBestSeller: true, unitLabel: 'كريب' }),
  ptItem('crepe_strips', 'كريب ستريس', 'كريب', 140, 'crepe-meats.webp', 'كريب قطع دجاج استربس كرسبي مقرمشة مع بطاطس وموتزاريلا وصوص.', { isBestSeller: true, unitLabel: 'كريب' }),
  ptItem('crepe_pastrami', 'كريب بسطرمة', 'كريب', 140, 'crepe-pastrami.webp', 'كريب شرائح بسطرمة بلدي مع فلفل وزيتون وموتزاريلا سايحة.', { unitLabel: 'كريب' }),
  ptItem('crepe_zinger', 'كريب زنجر', 'كريب', 140, 'crepe-zinger.webp', 'كريب دجاج زنجر كرسبي حار مع جبنة ذائبة وبطاطس وصوص.', { isBestSeller: true, unitLabel: 'كريب' }),
  ptItem('crepe_kofta', 'كريب كفتة', 'كريب', 140, 'crepe-meats.webp', 'كريب كفتة مشوية متبلة مع بطاطس وطحينة وجبنة موتزاريلا.', { unitLabel: 'كريب' }),
  ptItem('crepe_mix_meats', 'كريب مكس لحوم', 'كريب', 140, 'crepe-meats.webp', 'كريب مكس لحوم بالسجق والمفروم والبسطرمة والجبنة الذائبة.', { unitLabel: 'كريب' }),
  ptItem('crepe_mix_chicken', 'كريب مكس فراخ', 'كريب', 140, 'crepe-chicken.webp', 'كريب مكس فراخ يجمع الدجاج المشوي والاستربس والزنجر والموتزاريلا.', { unitLabel: 'كريب' }),
  ptItem('crepe_tuna', 'كريب تونة', 'كريب', 140, 'crepe-meats.webp', 'كريب قطع تونة فاخرة مع بصل وفلفل وزيتون وموتزاريلا.', { unitLabel: 'كريب' }),
  ptItem('crepe_shrimp', 'كريب جمبري', 'كريب', 200, 'roll-seafood.webp', 'كريب جمبري طازج متبل مع بطاطس وصوص وموتزاريلا.', { unitLabel: 'كريب' }),
  ptItem('crepe_calamari', 'كريب سبيط', 'كريب', 190, 'roll-seafood.webp', 'كريب قطع سبيط مقرمشة متبلة مع خضار وموتزاريلا.', { unitLabel: 'كريب' }),
  ptItem('crepe_seafood', 'كريب فواكه بحر', 'كريب', 200, 'roll-seafood.webp', 'كريب فواكه بحر فاخر بالجمبري والسبيط والجبنة السايحة.', { unitLabel: 'كريب' }),
  ptItem('crepe_chocolate', 'كريب شيكولاته', 'كريب', 90, 'crepe-choco.webp', 'كريب حلو محشو شيكولاتة نوتيلا كريمي غنية.', { isBestSeller: true, unitLabel: 'كريب' }),

  // ── إضافات (8) ──
  ptItem('extra_cheese', 'جبن - إضافة', 'إضافات', 40, 'extras-dips.webp', 'إضافة جبنة موتزاريلا ومكس أجبان على الفطير أو البيتزا أو الكريب.', { unitLabel: 'إضافة' }),
  ptItem('extra_mushroom', 'مشروم - إضافة', 'إضافات', 25, 'extras-dips.webp', 'إضافة شرائح مشروم طازج على أي طلب.', { unitLabel: 'إضافة' }),
  ptItem('extra_kiri', 'كيري - إضافة', 'إضافات', 30, 'extras-dips.webp', 'إضافة جبنة كيري كريمي غنية.', { unitLabel: 'إضافة' }),
  ptItem('extra_stuffing', 'حشو - إضافة', 'إضافات', 50, 'extras-dips.webp', 'إضافة حشو إضافي غني حسب اختيارك.', { unitLabel: 'إضافة' }),
  ptItem('extra_ranch', 'رانش - إضافة', 'إضافات', 25, 'extras-dips.webp', 'علبة صوص رانش كريمي بالأعشاب.', { unitLabel: 'علبة صوص' }),
  ptItem('extra_bbq', 'باربكيو - إضافة', 'إضافات', 20, 'extras-dips.webp', 'علبة صوص باربكيو مدخن.', { unitLabel: 'علبة صوص' }),
  ptItem('extra_cheese_sauce', 'صوص جبنة - إضافة', 'إضافات', 30, 'extras-dips.webp', 'علبة صوص جبنة شيدر دافئ وكريمي.', { unitLabel: 'علبة صوص' }),
  ptItem('extra_crepe_nuts', 'إضافة مكسرات كريب', 'إضافات', 50, 'fateer-sweet-choco.webp', 'إضافة مكسرات محمصة فاخرة لكريب الشيكولاتة أو الفطير الحلو.', { unitLabel: 'إضافة' }),
];
