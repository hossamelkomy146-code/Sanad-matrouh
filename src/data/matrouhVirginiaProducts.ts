import { SeedProductEntry } from './baseSeedProducts';

export type VirginiaSubSection =
  | 'زيت زيتون'
  | 'زيت جوز الهند'
  | 'الصابون'
  | 'الطحينة والزيت الحار'
  | 'التمور والمكسرات'
  | 'العسل والدبس'
  | 'مستحضرات التجميل'
  | 'الزيتون المخلل'
  | 'بهارات'
  | 'زيوت طبيعية'
  | 'منتجات مطروح';

export interface VirginiaSubSectionMeta {
  id: VirginiaSubSection;
  title: string;
  subtitle: string;
  iconImage: string;
  coverImage: string;
}

export const VIRGINIA_BRAND_META = {
  id: 'virginia_matrouh',
  nameAr: 'فيرجينيا',
  nameEn: 'Virginia',
  tagline: 'فيرجينيا .. جودة تستحقها · من الطبيعة إلى مائدتكم',
  logoUrl: '/assets/virginia/logo.webp',
  heroBannerUrl: '/assets/virginia/hero-banner.webp',
  categoryCoverUrl: '/assets/virginia/category-cover.webp',
  branches: [
    'فرع مطروح: طريق القصر المؤدي إلى شاطئ الغرام وكليوباترا والأبيض',
    'فرع الساحل: سيدي عبد الرحمن أمام قرية أمواج بوابة 3 - أمام زهران ماركت',
  ],
};

export const VIRGINIA_SUBSECTIONS: VirginiaSubSectionMeta[] = [
  {
    id: 'زيت زيتون',
    title: 'زيت زيتون',
    subtitle: 'زيت زيتون بكر ممتاز اكسترا فيرجن وفيرجن معدن غذائي وزجاج وبلاستيك',
    iconImage: '/assets/virginia/icon_olive_oil.webp',
    coverImage: '/assets/virginia/v_oo_01.webp',
  },
  {
    id: 'زيت جوز الهند',
    title: 'زيت جوز الهند',
    subtitle: 'زيت جوز هند بكر طبيعي خام من فيرجينيا',
    iconImage: '/assets/virginia/icon_coconut_oil.webp',
    coverImage: '/assets/virginia/v_co_01.webp',
  },
  {
    id: 'الصابون',
    title: 'الصابون',
    subtitle: 'صابون طبيعي يدوي بلبان الدكر، العسل والكركم، الفحم، الروزماري، النعناع واللافندر',
    iconImage: '/assets/virginia/icon_soap.webp',
    coverImage: '/assets/virginia/v_sp_01.webp',
  },
  {
    id: 'الطحينة والزيت الحار',
    title: 'الطحينة والزيت الحار',
    subtitle: 'طحينة سمسم خام وزيت حار طبيعي وزبدة الفول السوداني',
    iconImage: '/assets/virginia/icon_tahini.webp',
    coverImage: '/assets/virginia/v_tf_01.webp',
  },
  {
    id: 'التمور والمكسرات',
    title: 'التمور والمكسرات',
    subtitle: 'تمر سبريد، تمر باللوز والشيكولاتة، شيكولاتة سبريد ومكسرات محمصة فاخرة',
    iconImage: '/assets/virginia/icon_dates.webp',
    coverImage: '/assets/virginia/v_dn_02.webp',
  },
  {
    id: 'العسل والدبس',
    title: 'العسل والدبس',
    subtitle: 'عسل سدر جبلي، عسل زهور الربيع، عسل الشمر، دبس التمر والرمان ومختوم فلسطيني',
    iconImage: '/assets/virginia/icon_honey.webp',
    coverImage: '/assets/virginia/v_hm_02.webp',
  },
  {
    id: 'مستحضرات التجميل',
    title: 'مستحضرات التجميل',
    subtitle: 'شامبو بالزيتون والروزماري والأرجان والجوجوبا، مخمريات، جل صبار وليفة مغربية',
    iconImage: '/assets/virginia/icon_cosmetics.webp',
    coverImage: '/assets/virginia/v_cm_02.webp',
  },
  {
    id: 'الزيتون المخلل',
    title: 'الزيتون المخلل',
    subtitle: 'زيتون مطروحي مخلل تفاحي، كالاماتا، بيكوال، دولسي أسود وأخضر وشرائح',
    iconImage: '/assets/virginia/icon_pickled_olives.webp',
    coverImage: '/assets/virginia/v_po_02.webp',
  },
  {
    id: 'بهارات',
    title: 'بهارات',
    subtitle: 'دقة زعتر مطروحي ملكي، سبع بهارات، فلفل أسود، كمون، كزبرة، روزماري وبابونج',
    iconImage: '/assets/virginia/icon_spices.webp',
    coverImage: '/assets/virginia/v_sp2_02.webp',
  },
  {
    id: 'زيوت طبيعية',
    title: 'زيوت طبيعية',
    subtitle: 'تركيبات الشعر والزيوت المعصورة على البارد: جوجوبا، روزماري، لوز، سمسم، لافندر ونعناع',
    iconImage: '/assets/virginia/icon_natural_oils.webp',
    coverImage: '/assets/virginia/v_no_01.webp',
  },
  {
    id: 'منتجات مطروح',
    title: 'منتجات مطروح',
    subtitle: 'شاي زردة بدوية، شاي أخضر، نعناع صحراوي، دقيق لوز حلو ودقيق جوز الهند',
    iconImage: '/assets/virginia/icon_matrouh.webp',
    coverImage: '/assets/virginia/v_mt_06.webp',
  },
];

interface RawVirginiaItem {
  cid: string;
  sub: VirginiaSubSection;
  name: string;
  price: number;
  outOfStock?: boolean;
}

const RAW_VIRGINIA_PRODUCTS: RawVirginiaItem[] = [
  // 1. زيت زيتون
  { cid: 'v_oo_01', sub: 'زيت زيتون', name: 'زيت زيتون اكسترا فيرجن 1 لتر معدن غذائي', price: 800 },
  { cid: 'v_oo_02', sub: 'زيت زيتون', name: 'زيت زيتون اكسترا فيرجن نصف لتر معدن غذائي', price: 400 },
  { cid: 'v_oo_03', sub: 'زيت زيتون', name: 'زيت زيتون فيرجن 1 لتر بلاستيك فيرجينيا', price: 700 },
  { cid: 'v_oo_04', sub: 'زيت زيتون', name: 'زيت زيتون اكسترا فيرجن ربع لتر زجاج', price: 200, outOfStock: true },
  { cid: 'v_oo_05', sub: 'زيت زيتون', name: 'زيت زيتون فيرجن نصف لتر بلاستيك فيرجينيا', price: 350 },
  { cid: 'v_oo_06', sub: 'زيت زيتون', name: 'فيرجينيا زيت زيتون قرنفل للشعر ربع لتر', price: 200 },
  { cid: 'v_oo_07', sub: 'زيت زيتون', name: 'زيت زيتون سوبر اكسترا فيرجين 800 مللي معدن غذائي', price: 1000, outOfStock: true },

  // 2. زيت جوز الهند
  { cid: 'v_co_01', sub: 'زيت جوز الهند', name: 'فيرجينيا زيت جوز هند ربع لتر', price: 220 },
  { cid: 'v_co_02', sub: 'زيت جوز الهند', name: 'زيت جوز الهند 125 ملي', price: 120 },

  // 3. الصابون
  { cid: 'v_sp_01', sub: 'الصابون', name: 'صابونه لبان دكر عادي', price: 80 },
  { cid: 'v_sp_03', sub: 'الصابون', name: 'صابونه العسل والكركم خليه', price: 80 },
  { cid: 'v_sp_04', sub: 'الصابون', name: 'صابونه الفحم النشط عادي', price: 80 },
  { cid: 'v_sp_05', sub: 'الصابون', name: 'صابونه جوز الهند عادي', price: 80 },
  { cid: 'v_sp_06', sub: 'الصابون', name: 'صابون العناية الشخصية فيرجينيا', price: 80 },
  { cid: 'v_sp_07', sub: 'الصابون', name: 'صابون زيت الزيتون والقرنفل فيرجينيا', price: 80, outOfStock: true },
  { cid: 'v_sp_08', sub: 'الصابون', name: 'صابونه الروزماري عادي', price: 80 },
  { cid: 'v_sp_09', sub: 'الصابون', name: 'صابونه النعناع عادي', price: 80 },
  { cid: 'v_sp_10', sub: 'الصابون', name: 'صابونة اللافندر فيرجينيا', price: 70 },
  { cid: 'v_sp_11', sub: 'الصابون', name: 'صابونة القهوة فيرجينيا', price: 70, outOfStock: true },
  { cid: 'v_sp_12', sub: 'الصابون', name: 'صابونة الورد فيرجينيا', price: 70, outOfStock: true },

  // 4. الطحينة والزيت الحار
  { cid: 'v_tf_01', sub: 'الطحينة والزيت الحار', name: 'طحينة سمسم خام 650 جرام', price: 200 },
  { cid: 'v_tf_02', sub: 'الطحينة والزيت الحار', name: 'طحينة سمسم خام 350 جرام', price: 100 },
  { cid: 'v_tf_03', sub: 'الطحينة والزيت الحار', name: 'زيت حار 250 مللي', price: 150, outOfStock: true },
  { cid: 'v_tf_04', sub: 'الطحينة والزيت الحار', name: 'زيت حار 125 مللى', price: 90, outOfStock: true },
  { cid: 'v_tf_05', sub: 'الطحينة والزيت الحار', name: 'زبدة الفول السوادني 280 جرام فيرجينيا', price: 110 },

  // 5. التمور والمكسرات
  { cid: 'v_dn_01', sub: 'التمور والمكسرات', name: 'تمر سبريد بالبندق 230 جرام فيرجينيا', price: 185, outOfStock: true },
  { cid: 'v_dn_02', sub: 'التمور والمكسرات', name: 'تمر باللوز وشيكولاتة المانجو 100 جرام فيرجينيا', price: 80 },
  { cid: 'v_dn_03', sub: 'التمور والمكسرات', name: 'تمر باللوز وشيكولاتة الفراولة 100 جرام فيرجينيا', price: 80 },
  { cid: 'v_dn_04', sub: 'التمور والمكسرات', name: 'تمر سبريد كلاسيك 230 جرام فيرجينيا', price: 150, outOfStock: true },
  { cid: 'v_dn_05', sub: 'التمور والمكسرات', name: 'تمر سبريد بالقرفة 230 جرام فيرجينيا', price: 150, outOfStock: true },
  { cid: 'v_dn_06', sub: 'التمور والمكسرات', name: 'تمر سبريد بالفانليا 230 جرام فيرجينيا', price: 150 },
  { cid: 'v_dn_07', sub: 'التمور والمكسرات', name: 'شيكولاتة سبريد بالبندق برطمان 300 جرام', price: 270 },
  { cid: 'v_dn_08', sub: 'التمور والمكسرات', name: 'مكسرات مشكل محمصه عبوة 150جم فيرجينيا', price: 240, outOfStock: true },
  { cid: 'v_dn_09', sub: 'التمور والمكسرات', name: 'كاجو محمص عبوة 150جم فيرجينيا', price: 225, outOfStock: true },
  { cid: 'v_dn_10', sub: 'التمور والمكسرات', name: 'فستق محمص عبوة 150جم فيرجينيا', price: 250, outOfStock: true },
  { cid: 'v_dn_11', sub: 'التمور والمكسرات', name: 'لوز محمص عبوة 180جم فيرجينيا', price: 225 },
  { cid: 'v_dn_12', sub: 'التمور والمكسرات', name: 'بندق محمص عبوة 150جم فيرجينيا', price: 320 },

  // 6. العسل والدبس
  { cid: 'v_hm_01', sub: 'العسل والدبس', name: 'دبس تمر عبوة بلاستيك 900 جرام فيرجينيا', price: 140 },
  { cid: 'v_hm_02', sub: 'العسل والدبس', name: 'عسل نحل زهور الربيع برطمان 800 جرام', price: 250 },
  { cid: 'v_hm_03', sub: 'العسل والدبس', name: 'عسل نحل زهور الربيع برطمان 400 جرام', price: 135 },
  { cid: 'v_hm_04', sub: 'العسل والدبس', name: 'عسل نحل سدر جبلي برطمان 400 جم فيرجينيا', price: 450 },
  { cid: 'v_hm_05', sub: 'العسل والدبس', name: 'دبس رمان 500 جرام فيرجينيا', price: 200 },
  { cid: 'v_hm_06', sub: 'العسل والدبس', name: 'دبس رمان 250 جرام فيرجينيا', price: 120 },
  { cid: 'v_hm_07', sub: 'العسل والدبس', name: 'صوص صويا 200 جرام فيرجينيا', price: 50 },
  { cid: 'v_hm_08', sub: 'العسل والدبس', name: 'صوص صويا 350 جرام فيرجينيا', price: 70, outOfStock: true },
  { cid: 'v_hm_09', sub: 'العسل والدبس', name: 'عسل الشمر برطمان بلاستيك 400 جم فيرجينيا', price: 360 },
  { cid: 'v_hm_10', sub: 'العسل والدبس', name: 'خل تفاح عبوة 250 مللى فيرجينيا', price: 120, outOfStock: true },
  { cid: 'v_hm_11', sub: 'العسل والدبس', name: 'مختوم فلسطيني برطمان بلاستيك 400 جرام فيرجينيا', price: 300 },

  // 7. مستحضرات التجميل
  { cid: 'v_cm_01', sub: 'مستحضرات التجميل', name: 'شامبو بزيت الزيتون 450 مل فيرجينيا', price: 250, outOfStock: true },
  { cid: 'v_cm_02', sub: 'مستحضرات التجميل', name: 'شامبو بزيت الروزماري 450 مللي فيرجينيا', price: 250 },
  { cid: 'v_cm_03', sub: 'مستحضرات التجميل', name: 'شامبو بزيت الارجان 450 مللي فيرجينيا', price: 270 },
  { cid: 'v_cm_04', sub: 'مستحضرات التجميل', name: 'ليفة مغربية فيرجينيا', price: 60 },
  { cid: 'v_cm_05', sub: 'مستحضرات التجميل', name: 'شامبو زيت زيتون بالقرنفل والنعناع 450 مللي فيرجينيا', price: 250, outOfStock: true },
  { cid: 'v_cm_06', sub: 'مستحضرات التجميل', name: 'شامبو بزيت الجوجوبا عبوة 450 مللى فيرجينيا', price: 250 },
  { cid: 'v_cm_07', sub: 'مستحضرات التجميل', name: 'مخمرية غلا فيرجينيا', price: 200 },
  { cid: 'v_cm_08', sub: 'مستحضرات التجميل', name: 'مخمرية هويام', price: 200 },
  { cid: 'v_cm_09', sub: 'مستحضرات التجميل', name: 'جل صبار عبوة بلاستيك بامب 150 جم فيرجينيا', price: 75 },
  { cid: 'v_cm_10', sub: 'مستحضرات التجميل', name: 'بودرة السدر 100 جرام', price: 55, outOfStock: true },

  // 8. الزيتون المخلل
  { cid: 'v_po_01', sub: 'الزيتون المخلل', name: 'مخلل زيتون تفاحي 750 جرام', price: 180, outOfStock: true },
  { cid: 'v_po_02', sub: 'الزيتون المخلل', name: 'مخلل زيتون كالاماتا 750 جرام', price: 250 },
  { cid: 'v_po_03', sub: 'الزيتون المخلل', name: 'مخلل زيتون بيكوال 750 جرام', price: 220 },
  { cid: 'v_po_04', sub: 'الزيتون المخلل', name: 'مخلل زيتون دولسي اسود 750 جرام', price: 150 },
  { cid: 'v_po_05', sub: 'الزيتون المخلل', name: 'مخلل زيتون دولسي اخضر 750 جرام عبوة سهلة الفتح', price: 150 },
  { cid: 'v_po_06', sub: 'الزيتون المخلل', name: 'زيتون شرائح 300 جرام', price: 100 },

  // 9. بهارات
  { cid: 'v_sp2_01', sub: 'بهارات', name: 'دقة زعتر ملكي عبوة 350 جم فيرجينيا', price: 90, outOfStock: true },
  { cid: 'v_sp2_02', sub: 'بهارات', name: 'دقة زعتر 250 جرام', price: 65 },
  { cid: 'v_sp2_03', sub: 'بهارات', name: 'خلطة سبع بهارات عبوة 70 جرام فيرجينيا', price: 50 },
  { cid: 'v_sp2_04', sub: 'بهارات', name: 'بهارات فراخ عبوة 80 جرام فيرجينيا', price: 35 },
  { cid: 'v_sp2_05', sub: 'بهارات', name: 'بهارات لحمه عبوة 80 جرام فيرجينيا', price: 40 },
  { cid: 'v_sp2_06', sub: 'بهارات', name: 'فلفل اسود ناعم عبوة 90 جرام فيرجينيا', price: 70 },
  { cid: 'v_sp2_07', sub: 'بهارات', name: 'كمون ناعم عبوة 90 جرام فيرجينيا', price: 70 },
  { cid: 'v_sp2_08', sub: 'بهارات', name: 'كزبره فيرجينيا 70 ملي', price: 35 },
  { cid: 'v_sp2_09', sub: 'بهارات', name: 'روزماري ورق 80 جرام فيرجينيا', price: 30, outOfStock: true },
  { cid: 'v_sp2_10', sub: 'بهارات', name: 'بابونج 50 جرام فيرجينيا', price: 40, outOfStock: true },
  { cid: 'v_sp2_11', sub: 'بهارات', name: 'بودرة السدر 100 جرام أعشاب فيرجينيا', price: 55, outOfStock: true },
  { cid: 'v_sp2_12', sub: 'بهارات', name: 'عرقسوس 150 جرام', price: 40 },

  // 10. زيوت طبيعية
  { cid: 'v_no_01', sub: 'زيوت طبيعية', name: 'تركيبه 7 زيوت للشعر 100 ملي', price: 260 },
  { cid: 'v_no_02', sub: 'زيوت طبيعية', name: 'تركيبه زيت النخاع وزيت الحيه', price: 140 },
  { cid: 'v_no_03', sub: 'زيوت طبيعية', name: 'زيت جوجوبا 30 ملي', price: 120, outOfStock: true },
  { cid: 'v_no_04', sub: 'زيوت طبيعية', name: 'زيت الروزماري زجاجة 30 ملي', price: 90 },
  { cid: 'v_no_05', sub: 'زيوت طبيعية', name: 'زيت لوز حلو 30 ملي', price: 120, outOfStock: true },
  { cid: 'v_no_06', sub: 'زيوت طبيعية', name: 'تركيبة انبات الشعر', price: 230, outOfStock: true },
  { cid: 'v_no_07', sub: 'زيوت طبيعية', name: 'زيت حبة البركة 30 ملى', price: 70, outOfStock: true },
  { cid: 'v_no_08', sub: 'زيوت طبيعية', name: 'زيت خروع 30 مللى عبوة زجاج غامق', price: 70, outOfStock: true },
  { cid: 'v_no_09', sub: 'زيوت طبيعية', name: 'تركيبه زيت النخاع والشاي الاخضر', price: 140 },
  { cid: 'v_no_10', sub: 'زيوت طبيعية', name: 'زيت السعد 30 مللى عبوة زجاج غامق', price: 150, outOfStock: true },
  { cid: 'v_no_11', sub: 'زيوت طبيعية', name: 'زيت جرجير 30 ملى', price: 90, outOfStock: true },
  { cid: 'v_no_12', sub: 'زيوت طبيعية', name: 'تركيبة اطالة الشعر 100 مللي فيرجينيا', price: 250 },
  { cid: 'v_no_13', sub: 'زيوت طبيعية', name: 'زيت نعناع 30 ملي', price: 140 },
  { cid: 'v_no_14', sub: 'زيوت طبيعية', name: 'زيت السمسم 125 مللى عبوة بلاستيك', price: 170 },
  { cid: 'v_no_15', sub: 'زيوت طبيعية', name: 'زيت لافندر 30 ملي', price: 170 },
  { cid: 'v_no_16', sub: 'زيوت طبيعية', name: 'تركيبة للشعر المجهد والمتساقط', price: 250, outOfStock: true },
  { cid: 'v_no_17', sub: 'زيوت طبيعية', name: 'زيت كافور 30 ملي', price: 90, outOfStock: true },
  { cid: 'v_no_18', sub: 'زيوت طبيعية', name: 'زيت السمسم 250 مللى عبوة بلاستيك', price: 260 },
  { cid: 'v_no_19', sub: 'زيوت طبيعية', name: 'زيت ريحان 30 ملى', price: 170, outOfStock: true },
  { cid: 'v_no_20', sub: 'زيوت طبيعية', name: 'زيت بقدونس 30 مللى عبوة زجاج غامق', price: 80 },
  { cid: 'v_no_21', sub: 'زيوت طبيعية', name: 'زيت الفجل 30 مللى عبوة زجاج غامق', price: 80 },
  { cid: 'v_no_22', sub: 'زيوت طبيعية', name: 'زيت كرفس 30 مللى عبوة زجاج غامق', price: 80 },
  { cid: 'v_no_23', sub: 'زيوت طبيعية', name: 'تركيبة للشعر الدهني', price: 230 },
  { cid: 'v_no_24', sub: 'زيوت طبيعية', name: 'زيت السمسم 30 مللى عبوة زجاج غامق', price: 65, outOfStock: true },

  // 11. منتجات مطروح
  { cid: 'v_mt_01', sub: 'منتجات مطروح', name: 'دقيق جوز الهند ناعم عبوة 250 جم فيرجينيا', price: 55, outOfStock: true },
  { cid: 'v_mt_02', sub: 'منتجات مطروح', name: 'دقيق جوز الهند ناعم عبوة 400 جم فيرجينيا', price: 85, outOfStock: true },
  { cid: 'v_mt_03', sub: 'منتجات مطروح', name: 'دقيق لوز حلو عبوة 250 جم فيرجينيا', price: 110 },
  { cid: 'v_mt_04', sub: 'منتجات مطروح', name: 'دقيق لوز حلو عبوة 400 جم فيرجينيا', price: 170, outOfStock: true },
  { cid: 'v_mt_05', sub: 'منتجات مطروح', name: 'شاي اخضر 225 جرام فيرجينيا', price: 100, outOfStock: true },
  { cid: 'v_mt_06', sub: 'منتجات مطروح', name: 'شاي زردة بدوية فيرجينيا', price: 150 },
  { cid: 'v_mt_07', sub: 'منتجات مطروح', name: 'نعناع صحراوي لفة 125 جم', price: 70, outOfStock: true },
];

function inferUnitLabel(name: string): string {
  const match = name.match(
    /(\d+(?:\.\d+)?\s*(?:جرام|جم|كجم|كيلو|مللي|مللى|ملي|ملى|مل|لتر)|ربع لتر|نصف لتر|لفة\s*\d+\s*جم)/
  );
  return match ? match[1].trim() : '1 عبوة';
}

export const NASR_ROASTERY_META = {
  id: 'nasr_roastery_matrouh',
  nameAr: 'محمصة نصر',
  ownerLine: 'إدارة نصر أسعد · مرسى مطروح',
  tagline: 'لب وتسالي ومكسرات مطروح المحمصة الطازجة · معبأ آلياً بجودة عالية',
  coverImage: '/assets/nasr/lob_abyad.webp',
  menuCategory: 'محمصة نصر' as const,
};

export const NASR_ROASTERY_WEIGHT_OPTIONS = [
  { kg: 0.25, label: 'ربع كيلو', gramsLabel: '250 جم' },
  { kg: 0.5, label: 'نصف كيلو', gramsLabel: '500 جم' },
  { kg: 1, label: 'كيلو', gramsLabel: '1000 جم' },
] as const;

interface RawNasrItem {
  cid: string;
  name: string;
  pricePerKg: number;
  imageFile: string;
  subtitle: string;
}

const RAW_NASR_ROASTERY_PRODUCTS: RawNasrItem[] = [
  {
    cid: 'lob_abyad',
    name: 'لب أبيض — محمصة نصر',
    pricePerKg: 360,
    imageFile: 'lob_abyad.webp',
    subtitle: 'لب أبيض مطروحي محمص طازج ومعبأ آلياً من محمصة نصر',
  },
  {
    cid: 'lob_super',
    name: 'لب سوبر — محمصة نصر',
    pricePerKg: 260,
    imageFile: 'lob_super.webp',
    subtitle: 'لب سوبر فاخر محمص يومياً ومعبأ آلياً من محمصة نصر',
  },
  {
    cid: 'lob_sory',
    name: 'لب عباد صيني (سوري) — محمصة نصر',
    pricePerKg: 180,
    imageFile: 'lob_sory.webp',
    subtitle: 'لب عباد صيني (سوري) مقرمش ومحمص طازج من محمصة نصر',
  },
  {
    cid: 'peanuts_peeled',
    name: 'سوداني مقشر — محمصة نصر',
    pricePerKg: 200,
    imageFile: 'peanuts_peeled.webp',
    subtitle: 'فول سوداني مقشر محمص طازج ومعبأ آلياً من محمصة نصر',
  },
  {
    cid: 'peanuts_shell',
    name: 'سوداني بقشره — محمصة نصر',
    pricePerKg: 160,
    imageFile: 'peanuts_shell.webp',
    subtitle: 'فول سوداني بقشره محمص على أصوله من محمصة نصر',
  },
  {
    cid: 'chickpeas_peeled',
    name: 'حمص مقشر — محمصة نصر',
    pricePerKg: 160,
    imageFile: 'chickpeas_peeled.webp',
    subtitle: 'حمص مقشر مقرمش محمص طازج ومعبأ آلياً من محمصة نصر',
  },
];

export const NASR_ROASTERY_PRODUCTS: SeedProductEntry[] = RAW_NASR_ROASTERY_PRODUCTS.map(
  (item, idx) => ({
    id: `sanad_nasr_${item.cid}`,
    name: item.name,
    description: `${item.subtitle} — سعر الكيلو ${item.pricePerKg} ج.م، متاح بالوزن: ربع كيلو، نصف كيلو، أو كيلو.`,
    category: 'matrouh_products',
    menuCategory: NASR_ROASTERY_META.menuCategory,
    basePrice: item.pricePerKg,
    costPrice: Number((item.pricePerKg * 0.82).toFixed(2)),
    stock: 90,
    unitLabel: 'سعر الكيلو',
    isWeightBased: true,
    imageUrl: `/assets/nasr/${item.imageFile}`,
    active: true,
    isOnOffer: false,
    isBestSeller: idx < 3,
    soldCount: 85 + idx * 14,
  })
);

export const MATROUH_VIRGINIA_PRODUCTS: SeedProductEntry[] = [
  ...RAW_VIRGINIA_PRODUCTS.map((item, idx) => ({
    id: `sanad_virginia_${item.cid}`,
    name: item.name,
    description: `${item.name} — من منتجات فيرجينيا الأصلية داخل قسم سوق منتجات مطروح في سند.`,
    category: 'matrouh_products' as const,
    menuCategory: item.sub,
    basePrice: item.price,
    costPrice: Number((item.price * 0.84).toFixed(2)),
    stock: item.outOfStock ? 0 : 60,
    unitLabel: inferUnitLabel(item.name),
    isWeightBased: false,
    imageUrl: `/assets/virginia/${item.cid}.webp`,
    active: true,
    isOnOffer: false,
    isBestSeller: !item.outOfStock && idx % 6 === 0,
    soldCount: item.outOfStock ? 95 : 42 + ((idx * 17) % 160),
  })),
  ...NASR_ROASTERY_PRODUCTS,
];
