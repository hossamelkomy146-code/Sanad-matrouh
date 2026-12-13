import { SeedProductEntry } from './baseSeedProducts';

export type MeatPoultrySubSection =
  | 'لحوم طازجة'
  | 'دجاج مجهز'
  | 'لحوم مجمدة مصنعة'
  | 'دجاج مجمد مصنع'
  | 'دجاج فريش'
  | 'دجاج مجمد'
  | 'كبد وقوانص'
  | 'حمام وسمان'
  | 'رومي';

export type MeatPoultryIconKey =
  | 'all'
  | 'fresh_meat'
  | 'prepared_chicken'
  | 'processed_meat'
  | 'frozen_processed_chicken'
  | 'fresh_chicken'
  | 'frozen_chicken'
  | 'liver_gizzards'
  | 'pigeon_quail'
  | 'turkey';

export interface MeatPoultrySubSectionMeta {
  id: MeatPoultrySubSection;
  label: string;
  tagline: string;
  iconKey: MeatPoultryIconKey;
}

export const MEAT_POULTRY_SUBSECTIONS: MeatPoultrySubSectionMeta[] = [
  {
    id: "لحوم طازجة",
    label: "لحوم طازجة",
    tagline: "لحم بقري صافي، مفروم، بفتيك، كبدة، ممبار، لحم ضاني وموزة بلدي طازجة بالوزن (ربع كيلو، نص كيلو، كيلو، 2 كيلو)",
    iconKey: "fresh_meat",
  },
  {
    id: "دجاج مجهز",
    label: "دجاج مجهز",
    tagline: "بانيه، ستربس، ناجتس، كريسبي، برجر وهوت دوج دجاج من أطياب، كوكي، حلواني والمراعي",
    iconKey: "prepared_chicken",
  },
  {
    id: "لحوم مجمدة مصنعة",
    label: "لحوم مجمدة مصنعة",
    tagline: "بيف برجر، كفتة، سجق شرقي، هوت دوج وفرانكفورتر من حلواني، أطياب، اللحيمي وأمريكانا",
    iconKey: "processed_meat",
  },
  {
    id: "دجاج مجمد مصنع",
    label: "دجاج مجمد مصنع",
    tagline: "أجنحة، دبابيس وبانيه دجاج متبل وجاهز للقلي والتحضير السريع",
    iconKey: "frozen_processed_chicken",
  },
  {
    id: "دجاج فريش",
    label: "دجاج فريش",
    tagline: "دجاج كامل طازج، صدور فيليه، أوراك ودبابيس فريش من الوطنية، شهد وأطياب",
    iconKey: "fresh_chicken",
  },
  {
    id: "دجاج مجمد",
    label: "دجاج مجمد",
    tagline: "دجاج مجمد كامل وأجزاء دجاج مجمدة مختارة بأوزان متنوعة",
    iconKey: "frozen_chicken",
  },
  {
    id: "كبد وقوانص",
    label: "كبد وقوانص",
    tagline: "كبد وقوانص دجاج طازجة ومجمدة معبأة بعناية من شهد والوطنية",
    iconKey: "liver_gizzards",
  },
  {
    id: "حمام وسمان",
    label: "حمام وسمان",
    tagline: "حمام وسمان طازج ومجمد جاهز للحشو والشوي",
    iconKey: "pigeon_quail",
  },
  {
    id: "رومي",
    label: "رومي",
    tagline: "صدور وأوراك ديك رومي طازجة ومجمدة عالية الجودة",
    iconKey: "turkey",
  },
];

interface RawMeatPoultryItem {
  id: string;
  name: string;
  menuCategory: MeatPoultrySubSection;
  basePrice: number;
  compareAtBasePrice?: number;
  unitLabel: string;
  isWeightBased?: boolean;
}

const RAW_MEAT_POULTRY_ITEMS: RawMeatPoultryItem[] = [
  { id: "mp_fresh_01", name: "لحم بقري صافي طازج", menuCategory: "لحوم طازجة", basePrice: 550, unitLabel: "بالوزن", isWeightBased: true },
  { id: "mp_fresh_02", name: "لحم مفروم طازج", menuCategory: "لحوم طازجة", basePrice: 550, unitLabel: "بالوزن", isWeightBased: true },
  { id: "mp_fresh_03", name: "بفتيك طازج", menuCategory: "لحوم طازجة", basePrice: 600, unitLabel: "بالوزن", isWeightBased: true },
  { id: "mp_fresh_04", name: "كبدة طازجة", menuCategory: "لحوم طازجة", basePrice: 600, unitLabel: "بالوزن", isWeightBased: true },
  { id: "mp_fresh_05", name: "ممبار طازج", menuCategory: "لحوم طازجة", basePrice: 550, unitLabel: "بالوزن", isWeightBased: true },
  { id: "mp_fresh_06", name: "لحم ضاني طازج", menuCategory: "لحوم طازجة", basePrice: 600, unitLabel: "بالوزن", isWeightBased: true },
  { id: "mp_fresh_07", name: "لحم موزة طازج", menuCategory: "لحوم طازجة", basePrice: 550, unitLabel: "بالوزن", isWeightBased: true },
  { id: "mp_001", name: "مفازا فرانكفورتر لحم بقرى مدخن 250 جرام", menuCategory: "لحوم مجمدة مصنعة", basePrice: 144, compareAtBasePrice: 162, unitLabel: "250 جرام" },
  { id: "mp_002", name: "حلوانى هوت دوج بقرى 340 جرام", menuCategory: "لحوم مجمدة مصنعة", basePrice: 175, compareAtBasePrice: 192, unitLabel: "340 جرام" },
  { id: "mp_003", name: "اللحيمى برجر بقرى 20 قطعة 1 كيلو", menuCategory: "لحوم مجمدة مصنعة", basePrice: 185, unitLabel: "1 كيلو" },
  { id: "mp_004", name: "جريت فودز فرانكفورتر بقرى 2 قطعة عليهم قطعة 150 جرام", menuCategory: "لحوم مجمدة مصنعة", basePrice: 135, unitLabel: "150 جرام" },
  { id: "mp_005", name: "اطياب بيف برجر 20 قطعة 1 كيلو", menuCategory: "لحوم مجمدة مصنعة", basePrice: 315, unitLabel: "1 كيلو" },
  { id: "mp_006", name: "جريت فودز هوت دوج 2 قطعة عليهم قطعة هدية 215 جرام", menuCategory: "لحوم مجمدة مصنعة", basePrice: 199, unitLabel: "215 جرام" },
  { id: "mp_007", name: "امريكانا برجر بقرى بالتوابل العربية 25 قطعة", menuCategory: "لحوم مجمدة مصنعة", basePrice: 149, compareAtBasePrice: 199, unitLabel: "25 قطعة" },
  { id: "mp_008", name: "اطياب بيف برجر 1 كيلو", menuCategory: "لحوم مجمدة مصنعة", basePrice: 249, unitLabel: "1 كيلو" },
  { id: "mp_009", name: "اطياب بيف برجر جامبو 1.5 كيلو", menuCategory: "لحوم مجمدة مصنعة", basePrice: 479, unitLabel: "1.5 كيلو" },
  { id: "mp_010", name: "حلوانى بيف برجر 8 قطع 400 جرام", menuCategory: "لحوم مجمدة مصنعة", basePrice: 155, compareAtBasePrice: 172, unitLabel: "400 جرام" },
  { id: "mp_011", name: "اطياب هوت دوج فرانكفورت 250 جرام", menuCategory: "لحوم مجمدة مصنعة", basePrice: 62.25, unitLabel: "250 جرام" },
  { id: "mp_012", name: "حلوانى ستيك برجر 4 قطع 150 جرام", menuCategory: "لحوم مجمدة مصنعة", basePrice: 325, compareAtBasePrice: 344, unitLabel: "150 جرام" },
  { id: "mp_013", name: "اشتهى كبيبة شامى 12 قطعة", menuCategory: "لحوم مجمدة مصنعة", basePrice: 135, unitLabel: "12 قطعة" },
  { id: "mp_014", name: "اللحيمى كفتة سيخ 850 جرام", menuCategory: "لحوم مجمدة مصنعة", basePrice: 185, unitLabel: "850 جرام" },
  { id: "mp_015", name: "اللحيمى برجر بقرى جامبو 1.5 كيلو", menuCategory: "لحوم مجمدة مصنعة", basePrice: 266, unitLabel: "1.5 كيلو" },
  { id: "mp_016", name: "اطياب هوت دوج بقرى 25 قطعة 950-1000 جرام", menuCategory: "لحوم مجمدة مصنعة", basePrice: 295, unitLabel: "950-1000 جرام" },
  { id: "mp_017", name: "اطياب بيف برجر 8 قطعة 400 جرام", menuCategory: "لحوم مجمدة مصنعة", basePrice: 179, unitLabel: "400 جرام" },
  { id: "mp_018", name: "حلوانى سجق شرقى 900 جرام", menuCategory: "لحوم مجمدة مصنعة", basePrice: 369, compareAtBasePrice: 375, unitLabel: "900 جرام" },
  { id: "mp_019", name: "حلوانى سوسيس كوكتيل بقرى 350 جرام", menuCategory: "لحوم مجمدة مصنعة", basePrice: 115, compareAtBasePrice: 126, unitLabel: "350 جرام" },
  { id: "mp_020", name: "اطياب هوت دوج بقرى 12 قطعة 950-1000 جرام", menuCategory: "لحوم مجمدة مصنعة", basePrice: 295, unitLabel: "950-1000 جرام" },
  { id: "mp_021", name: "حلوانى كفتة بقرى 350 جرام", menuCategory: "لحوم مجمدة مصنعة", basePrice: 134, compareAtBasePrice: 136, unitLabel: "350 جرام" },
  { id: "mp_022", name: "حلوانى لحم مفروم 350 جرام", menuCategory: "لحوم مجمدة مصنعة", basePrice: 199, compareAtBasePrice: 205, unitLabel: "350 جرام" },
  { id: "mp_023", name: "جريت فودز كفتة بقرى 25 قطعة 800 جرام", menuCategory: "لحوم مجمدة مصنعة", basePrice: 215, unitLabel: "800 جرام" },
  { id: "mp_024", name: "اللحيمى هوت دوج 900-1000 جرام", menuCategory: "لحوم مجمدة مصنعة", basePrice: 188, unitLabel: "900-1000 جرام" },
  { id: "mp_025", name: "اطياب كفتة بقرى 900 جرام", menuCategory: "لحوم مجمدة مصنعة", basePrice: 305, unitLabel: "900 جرام" },
  { id: "mp_026", name: "جريت فودز كفتة بقرى 8 قطع 260 جرام", menuCategory: "لحوم مجمدة مصنعة", basePrice: 72, unitLabel: "260 جرام" },
  { id: "mp_027", name: "اطياب سجق شرقى 900 جرام", menuCategory: "لحوم مجمدة مصنعة", basePrice: 315, unitLabel: "900 جرام" },
  { id: "mp_028", name: "اطياب كفتة بقرى 350 جرام", menuCategory: "لحوم مجمدة مصنعة", basePrice: 120, unitLabel: "350 جرام" },
  { id: "mp_029", name: "كوكى بيف هوت دوج 12 قطعة", menuCategory: "لحوم مجمدة مصنعة", basePrice: 208, compareAtBasePrice: 229, unitLabel: "12 قطعة" },
  { id: "mp_030", name: "كوكى جولد بيف برجر 6 قطع", menuCategory: "لحوم مجمدة مصنعة", basePrice: 267, compareAtBasePrice: 279, unitLabel: "6 قطع" },
  { id: "mp_031", name: "سجق برازيلى 500 جرام", menuCategory: "لحوم مجمدة مصنعة", basePrice: 137.5, compareAtBasePrice: 147.5, unitLabel: "500 جرام" },
  { id: "mp_032", name: "اطياب سجق شرقى 350 جرام", menuCategory: "لحوم مجمدة مصنعة", basePrice: 148, unitLabel: "350 جرام" },
  { id: "mp_033", name: "برجر مستورد مخصوص 500 جرام", menuCategory: "لحوم مجمدة مصنعة", basePrice: 125, unitLabel: "500 جرام" },
  { id: "mp_034", name: "كفتة مستورد 500 جرام", menuCategory: "لحوم مجمدة مصنعة", basePrice: 125, unitLabel: "500 جرام" },
  { id: "mp_035", name: "جريت فودز سجق شرقى 300 جرام", menuCategory: "لحوم مجمدة مصنعة", basePrice: 112, unitLabel: "300 جرام" },
  { id: "mp_036", name: "جريت فودز هوت دوج 12 قطعة 900 جرام", menuCategory: "لحوم مجمدة مصنعة", basePrice: 199, unitLabel: "900 جرام" },
  { id: "mp_037", name: "اطياب هوت دوج بقرى 1 كيلو", menuCategory: "لحوم مجمدة مصنعة", basePrice: 249, unitLabel: "1 كيلو" },
  { id: "mp_038", name: "دبوس دجاج فريش 1 كيلو جرام", menuCategory: "دجاج فريش", basePrice: 124.5, unitLabel: "1 كيلو" },
  { id: "mp_039", name: "وراك دجاج فريش 1 كيلو جرام", menuCategory: "دجاج فريش", basePrice: 96.75, unitLabel: "1 كيلو" },
  { id: "mp_040", name: "صدور دجاج فيليه فريش 1 كيلو جرام", menuCategory: "دجاج فريش", basePrice: 211, unitLabel: "1 كيلو" },
  { id: "mp_041", name: "شيش طاووق دجاج فريش 1 كيلو جرام", menuCategory: "دجاج فريش", basePrice: 184.75, unitLabel: "1 كيلو" },
  { id: "mp_042", name: "فخدة دجاج بدون دبوس فريش 1 كيلو جرام", menuCategory: "دجاج فريش", basePrice: 78.75, unitLabel: "1 كيلو" },
  { id: "mp_043", name: "صدور دجاج بالعظم فريش 1 كيلو جرام", menuCategory: "دجاج فريش", basePrice: 120.5, unitLabel: "1 كيلو" },
  { id: "mp_044", name: "شهد أوراك دجاج كاملة فريش 1 كيلو جرام", menuCategory: "دجاج فريش", basePrice: 98, unitLabel: "1 كيلو" },
  { id: "mp_045", name: "شهد كبد دجاج فريش 500 جرام", menuCategory: "كبد وقوانص", basePrice: 69, unitLabel: "500 جرام" },
  { id: "mp_046", name: "شهد كبد و قوانص دجاج فريش 500 جرام", menuCategory: "كبد وقوانص", basePrice: 59, unitLabel: "500 جرام" },
  { id: "mp_047", name: "كوكى كبد و قوانص مجمد 500 جرام", menuCategory: "كبد وقوانص", basePrice: 42, unitLabel: "500 جرام" },
  { id: "mp_048", name: "العابد وراك سمان مجمد 500 جرام", menuCategory: "حمام وسمان", basePrice: 54, unitLabel: "500 جرام" },
  { id: "mp_049", name: "الاكيل حمام كبير 2 قطعة", menuCategory: "حمام وسمان", basePrice: 190, unitLabel: "2 قطعة" },
  { id: "mp_050", name: "وراك ديك رومى فريش 1 كيلو جرام", menuCategory: "رومي", basePrice: 220, unitLabel: "1 كيلو" },
  { id: "mp_051", name: "صدور ديك رومى فريش 1 كيلو جرام", menuCategory: "رومي", basePrice: 630, unitLabel: "1 كيلو" },
  { id: "mp_052", name: "وادى فوود دجاج مجمد 1100-1200 جرام", menuCategory: "دجاج مجمد", basePrice: 172.5, unitLabel: "1100-1200 جرام" },
  { id: "mp_053", name: "وادى فوود دجاج مجمد 1200-1300 جرام", menuCategory: "دجاج مجمد", basePrice: 187.5, unitLabel: "1200-1300 جرام" },
  { id: "mp_054", name: "اطياب اوراك دجاج 1 كيلو", menuCategory: "دجاج مجمد", basePrice: 105, unitLabel: "1 كيلو" },
  { id: "mp_055", name: "وادى فوود دجاج مجمد 1300-1400 جرام", menuCategory: "دجاج مجمد", basePrice: 202.5, unitLabel: "1300-1400 جرام" },
  { id: "mp_056", name: "فرختنا دجاج مجمد 1000-1100 جرام", menuCategory: "دجاج مجمد", basePrice: 118, unitLabel: "1000-1100 جرام" },
  { id: "mp_057", name: "وادى فوود دجاج مجمد 1000-1100 جرام", menuCategory: "دجاج مجمد", basePrice: 157.5, unitLabel: "1000-1100 جرام" },
  { id: "mp_058", name: "مفازا فرانكفورتر دجاج مدخن 500 جرام", menuCategory: "دجاج مجمد مصنع", basePrice: 225, unitLabel: "500 جرام" },
  { id: "mp_059", name: "كوكى برجر دجاج توابل شرقية بارد 1 كيلو", menuCategory: "دجاج مجمد مصنع", basePrice: 195, compareAtBasePrice: 209, unitLabel: "1 كيلو" },
  { id: "mp_060", name: "اطياب بانيه برجر دجاج 6 قطع 450 جرام", menuCategory: "دجاج مجمد مصنع", basePrice: 129, compareAtBasePrice: 152, unitLabel: "450 جرام" },
  { id: "mp_061", name: "مفازا فرانكفورتر دجاج مدخن 250 جرام", menuCategory: "دجاج مجمد مصنع", basePrice: 119, compareAtBasePrice: 135, unitLabel: "250 جرام" },
  { id: "mp_062", name: "كوكى برجر دجاج 400 جرام", menuCategory: "دجاج مجمد مصنع", basePrice: 145, compareAtBasePrice: 179, unitLabel: "400 جرام" },
  { id: "mp_063", name: "اطياب برجر دجاج 1 كيلو", menuCategory: "دجاج مجمد مصنع", basePrice: 187, compareAtBasePrice: 239, unitLabel: "1 كيلو" },
  { id: "mp_064", name: "كوكى هيروز بوب كورن الدجاج 400 جرام", menuCategory: "دجاج مجمد مصنع", basePrice: 150, compareAtBasePrice: 177, unitLabel: "400 جرام" },
  { id: "mp_065", name: "اطياب بانيه برجر دجاج حار 1 كيلو", menuCategory: "دجاج مجمد مصنع", basePrice: 187, compareAtBasePrice: 239, unitLabel: "1 كيلو" },
  { id: "mp_066", name: "حلوانى كرانشى دجاج فيليه مقرمش حار 500 جرام", menuCategory: "دجاج مجهز", basePrice: 265, compareAtBasePrice: 328, unitLabel: "500 جرام" },
  { id: "mp_067", name: "حلوانى كرانشى دجاج فيليه مقرمش 500 جرام", menuCategory: "دجاج مجهز", basePrice: 265, compareAtBasePrice: 328, unitLabel: "500 جرام" },
  { id: "mp_068", name: "حلوانى لمة بانيه الدجاج الحار 1 كيلو", menuCategory: "دجاج مجهز", basePrice: 172, compareAtBasePrice: 249, unitLabel: "1 كيلو" },
  { id: "mp_069", name: "حلوانى لمة بانيه الدجاج 1 كيلو", menuCategory: "دجاج مجهز", basePrice: 172, compareAtBasePrice: 249, unitLabel: "1 كيلو" },
  { id: "mp_070", name: "كوكى جولد مكعبات دجاج فيليه مع صوص سويت اند ساور 600 جرام", menuCategory: "دجاج مجهز", basePrice: 249, unitLabel: "600 جرام" },
  { id: "mp_071", name: "كوكى برجر دجاج توابل شرقية بارد 1 كيلو", menuCategory: "دجاج مجهز", basePrice: 195, compareAtBasePrice: 209, unitLabel: "1 كيلو" },
  { id: "mp_072", name: "تشيكيتيتا دجاج مقلى حار 12 قطعة 950 جرام", menuCategory: "دجاج مجهز", basePrice: 185, compareAtBasePrice: 209, unitLabel: "950 جرام" },
  { id: "mp_073", name: "كوكى جولد مكعبات فيليه دجاج مشوى مع صوص ميكس زيتون 600 جرام", menuCategory: "دجاج مجهز", basePrice: 249, unitLabel: "600 جرام" },
  { id: "mp_074", name: "اطياب دجاج ستربس حار 1 كيلو", menuCategory: "دجاج مجهز", basePrice: 357, unitLabel: "1 كيلو" },
  { id: "mp_075", name: "اطياب دجاج ستربس 1 كيلو", menuCategory: "دجاج مجهز", basePrice: 357, unitLabel: "1 كيلو" },
  { id: "mp_076", name: "اطياب دجاج ستربس 400 جرام", menuCategory: "دجاج مجهز", basePrice: 155, unitLabel: "400 جرام" },
  { id: "mp_077", name: "كوكى تشيكن ستربس لحم صدور صافى 1 كيلو", menuCategory: "دجاج مجهز", basePrice: 324, compareAtBasePrice: 399, unitLabel: "1 كيلو" },
  { id: "mp_078", name: "اللحيمى دجاج ستربس 1 كيلو", menuCategory: "دجاج مجهز", basePrice: 355, unitLabel: "1 كيلو" },
  { id: "mp_079", name: "كوكى تشيكن ستربس حار 1 كيلو", menuCategory: "دجاج مجهز", basePrice: 324, compareAtBasePrice: 399, unitLabel: "1 كيلو" },
  { id: "mp_080", name: "اطياب دجاج ستربس حار 400 جرام", menuCategory: "دجاج مجهز", basePrice: 155, unitLabel: "400 جرام" },
  { id: "mp_081", name: "اطياب بانيه دجاج مقرمش 1 كيلو", menuCategory: "دجاج مجهز", basePrice: 299, compareAtBasePrice: 333, unitLabel: "1 كيلو" },
  { id: "mp_082", name: "اللحيمى دجاج بانيه 1 كيلو", menuCategory: "دجاج مجهز", basePrice: 188, unitLabel: "1 كيلو" },
  { id: "mp_083", name: "تشيكيتيتا بانيه دجاج 1 كيلو", menuCategory: "دجاج مجهز", basePrice: 269, compareAtBasePrice: 289, unitLabel: "1 كيلو" },
  { id: "mp_084", name: "كوكى التوابل الشرقية كرانشى بانيه 20 قطعة", menuCategory: "دجاج مجهز", basePrice: 169, compareAtBasePrice: 199, unitLabel: "20 قطعة" },
  { id: "mp_085", name: "اطياب دجاج ستربس 1 كيلو عرض خاص", menuCategory: "دجاج مجهز", basePrice: 325, compareAtBasePrice: 338, unitLabel: "1 كيلو" },
  { id: "mp_086", name: "كوكى وجبة دجاج كرانشى مع بطاطس هدية 12 قطعة", menuCategory: "دجاج مجهز", basePrice: 282, compareAtBasePrice: 329, unitLabel: "12 قطعة" },
  { id: "mp_087", name: "كوكى بانيه دجاج كرانشى 20 قطعة 1 كيلو", menuCategory: "دجاج مجهز", basePrice: 229, compareAtBasePrice: 269, unitLabel: "1 كيلو" },
  { id: "mp_088", name: "اللحيمى دجاج ناجتس 1 كيلو", menuCategory: "دجاج مجهز", basePrice: 188, unitLabel: "1 كيلو" },
  { id: "mp_089", name: "اطياب بانيه برجر دجاج 6 قطع 450 جرام", menuCategory: "دجاج مجهز", basePrice: 129, compareAtBasePrice: 152, unitLabel: "450 جرام" },
  { id: "mp_090", name: "اطياب ناجتس 1 كيلو", menuCategory: "دجاج مجهز", basePrice: 222, compareAtBasePrice: 259, unitLabel: "1 كيلو" },
  { id: "mp_091", name: "كوكى التوابل الشرقية كرانشى ناجتس دجاج 50 قطعة", menuCategory: "دجاج مجهز", basePrice: 179, compareAtBasePrice: 209, unitLabel: "50 قطعة" },
  { id: "mp_092", name: "كوكى وجبة دجاج كرانشى حار مع بطاطس هدية 12 قطعة", menuCategory: "دجاج مجهز", basePrice: 282, compareAtBasePrice: 329, unitLabel: "12 قطعة" },
  { id: "mp_093", name: "حلوانى ستربس دجاج 400 جرام", menuCategory: "دجاج مجهز", basePrice: 149, compareAtBasePrice: 169, unitLabel: "400 جرام" },
  { id: "mp_094", name: "حلوانى كوردون بلو دجاج تريكس 400 جرام", menuCategory: "دجاج مجهز", basePrice: 172, compareAtBasePrice: 179, unitLabel: "400 جرام" },
  { id: "mp_095", name: "حلوانى كرانشى ناجتس دجاج 50 قطعة 1 كيلو", menuCategory: "دجاج مجهز", basePrice: 255, compareAtBasePrice: 354, unitLabel: "1 كيلو" },
  { id: "mp_096", name: "شهد صدور دجاج بانيه بيتى 800 جرام", menuCategory: "دجاج مجهز", basePrice: 305, unitLabel: "800 جرام" },
  { id: "mp_097", name: "اطياب برجر دجاج 1 كيلو", menuCategory: "دجاج مجهز", basePrice: 187, compareAtBasePrice: 239, unitLabel: "1 كيلو" },
  { id: "mp_098", name: "اطياب بانيه دجاج 1 كيلو", menuCategory: "دجاج مجهز", basePrice: 199, compareAtBasePrice: 239, unitLabel: "1 كيلو" },
  { id: "mp_099", name: "اطياب ناجتس دجاج المرح 400 جرام", menuCategory: "دجاج مجهز", basePrice: 129, compareAtBasePrice: 139, unitLabel: "400 جرام" },
  { id: "mp_100", name: "اطياب بانيه دجاج مقرمش حار 1 كيلو", menuCategory: "دجاج مجهز", basePrice: 299, compareAtBasePrice: 333, unitLabel: "1 كيلو" },
  { id: "mp_101", name: "اطياب بانيه دجاج مقرمش 400 جرام", menuCategory: "دجاج مجهز", basePrice: 128, compareAtBasePrice: 139, unitLabel: "400 جرام" },
  { id: "mp_102", name: "كوكى تشيكن ستربس 400 جرام", menuCategory: "دجاج مجهز", basePrice: 165, compareAtBasePrice: 175, unitLabel: "400 جرام" },
  { id: "mp_103", name: "كوكى بانيه دجاج مقرمش حار 20 قطعة 1 كيلو", menuCategory: "دجاج مجهز", basePrice: 229, compareAtBasePrice: 269, unitLabel: "1 كيلو" },
  { id: "mp_104", name: "حلوانى كرانشى دجاج ناجتس 20 قطعة 400 جرام", menuCategory: "دجاج مجهز", basePrice: 145, compareAtBasePrice: 159, unitLabel: "400 جرام" },
  { id: "mp_105", name: "كوكى دبوس دجاج كرانشى 700 جرام", menuCategory: "دجاج مجهز", basePrice: 205, compareAtBasePrice: 219, unitLabel: "700 جرام" },
  { id: "mp_106", name: "حلوانى كرانشى ستربس دجاج حار 400 جرام", menuCategory: "دجاج مجهز", basePrice: 149, compareAtBasePrice: 169, unitLabel: "400 جرام" },
  { id: "mp_107", name: "اطياب بانيه برجر دجاج حار 6 قطع 450 جرام", menuCategory: "دجاج مجهز", basePrice: 129, compareAtBasePrice: 152, unitLabel: "450 جرام" },
  { id: "mp_108", name: "كوكى برجر دجاج 400 جرام", menuCategory: "دجاج مجهز", basePrice: 145, compareAtBasePrice: 179, unitLabel: "400 جرام" },
  { id: "mp_109", name: "حلوانى كرانشى وجبة دجاج 12 قطعة 1 كيلو", menuCategory: "دجاج مجهز", basePrice: 285, compareAtBasePrice: 332, unitLabel: "1 كيلو" },
  { id: "mp_110", name: "كوكى اجنحة دجاج كرانشى حار مع بطاطس 700 جرام", menuCategory: "دجاج مجهز", basePrice: 147, compareAtBasePrice: 159, unitLabel: "700 جرام" },
  { id: "mp_111", name: "كوكى تشيكن ستربس حار 400 جرام", menuCategory: "دجاج مجهز", basePrice: 165, compareAtBasePrice: 175, unitLabel: "400 جرام" },
  { id: "mp_112", name: "كوكى اجنحة الدجاج المقرمش 700 جرام", menuCategory: "دجاج مجهز", basePrice: 147, compareAtBasePrice: 159, unitLabel: "700 جرام" },
  { id: "mp_113", name: "حلوانى كرانشى اصابع دجاج 20 قطعة 400 جرام", menuCategory: "دجاج مجهز", basePrice: 142, unitLabel: "400 جرام" },
  { id: "mp_114", name: "كوكى دبوس دجاج كرانشى حار مع بطاطس 700 جرام", menuCategory: "دجاج مجهز", basePrice: 205, compareAtBasePrice: 219, unitLabel: "700 جرام" },
  { id: "mp_115", name: "اطياب بانيه دجاج مقرمش حار 400 جرام", menuCategory: "دجاج مجهز", basePrice: 128, compareAtBasePrice: 139, unitLabel: "400 جرام" },
  { id: "mp_116", name: "اطياب دجاج كاملة وعليهم بطاطس 12 قطعة", menuCategory: "دجاج مجهز", basePrice: 252, compareAtBasePrice: 285, unitLabel: "12 قطعة" },
  { id: "mp_117", name: "كوكى صدور دجاج بانيه كرانشى 8 قطع 400 جرام", menuCategory: "دجاج مجهز", basePrice: 135, compareAtBasePrice: 159, unitLabel: "400 جرام" },
  { id: "mp_118", name: "حلوانى كرانشى بانيه دجاج 8 قطع 400 جرام", menuCategory: "دجاج مجهز", basePrice: 129, compareAtBasePrice: 159, unitLabel: "400 جرام" },
  { id: "mp_119", name: "اطياب بانيه دجاج حار 1 كيلو", menuCategory: "دجاج مجهز", basePrice: 199, compareAtBasePrice: 239, unitLabel: "1 كيلو" },
  { id: "mp_120", name: "حلوانى دجاج مقلى حار 1 كيلو", menuCategory: "دجاج مجهز", basePrice: 285, compareAtBasePrice: 332, unitLabel: "1 كيلو" },
  { id: "mp_121", name: "اطياب فيليه الدجاج المشوى 500 جرام", menuCategory: "دجاج مجهز", basePrice: 289, unitLabel: "500 جرام" },
  { id: "mp_122", name: "كوكى جولد دجاج تندرز 400 جرام", menuCategory: "دجاج مجهز", basePrice: 182, compareAtBasePrice: 195, unitLabel: "400 جرام" },
  { id: "mp_123", name: "اطياب بانيه برجر دجاج حار 1 كيلو", menuCategory: "دجاج مجهز", basePrice: 187, compareAtBasePrice: 239, unitLabel: "1 كيلو" },
  { id: "mp_124", name: "اطياب ناجتس دجاج حار 1 كيلو", menuCategory: "دجاج مجهز", basePrice: 222, compareAtBasePrice: 259, unitLabel: "1 كيلو" },
  { id: "mp_125", name: "اطياب دجاج كاملة حار وعليهم بطاطس 12 قطعة", menuCategory: "دجاج مجهز", basePrice: 252, compareAtBasePrice: 285, unitLabel: "12 قطعة" },
  { id: "mp_126", name: "كوكى هيروز ناجتس الدجاج المرحة 400 جرام", menuCategory: "دجاج مجهز", basePrice: 145, compareAtBasePrice: 169, unitLabel: "400 جرام" },
  { id: "mp_127", name: "اطياب فيليه الدجاج المشوى حار 500 جرام", menuCategory: "دجاج مجهز", basePrice: 289, unitLabel: "500 جرام" },
  { id: "mp_128", name: "اطياب فيليه الدجاج المتبل حار 500 جرام", menuCategory: "دجاج مجهز", basePrice: 229, unitLabel: "500 جرام" },
  { id: "mp_129", name: "اطياب دجاج مقلى وعليهم بطاطس 12 قطعة", menuCategory: "دجاج مجهز", basePrice: 205, compareAtBasePrice: 232, unitLabel: "12 قطعة" },
  { id: "mp_130", name: "حلوانى كرانشى بانيه الدجاج الحار 8 قطع 400 جرام", menuCategory: "دجاج مجهز", basePrice: 129, compareAtBasePrice: 159, unitLabel: "400 جرام" },
  { id: "mp_131", name: "تشيكيتيتا بانيه دجاج حار 1 كيلو", menuCategory: "دجاج مجهز", basePrice: 137, compareAtBasePrice: 155, unitLabel: "1 كيلو" },
  { id: "mp_132", name: "كوكى كرانشى اوراك الدجاج وعليهم بطاطس هدية 8 قطع", menuCategory: "دجاج مجهز", basePrice: 262, compareAtBasePrice: 285, unitLabel: "8 قطع" },
  { id: "mp_133", name: "حلوانى تشيكن بيتزا 400 جرام", menuCategory: "دجاج مجهز", basePrice: 172, compareAtBasePrice: 179, unitLabel: "400 جرام" },
  { id: "mp_134", name: "كوكى كرانشى بانيه حار 8 قطع", menuCategory: "دجاج مجهز", basePrice: 135, compareAtBasePrice: 159, unitLabel: "8 قطع" },
  { id: "mp_135", name: "كوكى كرانشى ناجتس وعليهم بطاطس هدية 60 قطعة", menuCategory: "دجاج مجهز", basePrice: 322, compareAtBasePrice: 369, unitLabel: "60 قطعة" },
  { id: "mp_136", name: "كوكى ستربس دجاج توابل شرقية 900 جرام", menuCategory: "دجاج مجهز", basePrice: 248, compareAtBasePrice: 259, unitLabel: "900 جرام" },
  { id: "mp_137", name: "كوكى هيروز بوب كورن الدجاج 400 جرام", menuCategory: "دجاج مجهز", basePrice: 150, compareAtBasePrice: 177, unitLabel: "400 جرام" },
  { id: "mp_138", name: "تشيكيتيتا ستربس دجاج حار 1 كيلو", menuCategory: "دجاج مجهز", basePrice: 269, compareAtBasePrice: 289, unitLabel: "1 كيلو" },
  { id: "mp_139", name: "اطياب دجاج شانكس بطعم صوص البافلو 400 جرام", menuCategory: "دجاج مجهز", basePrice: 130, compareAtBasePrice: 159, unitLabel: "400 جرام" },
];

export const MEAT_POULTRY_PRODUCTS: SeedProductEntry[] = RAW_MEAT_POULTRY_ITEMS.map((item, index) => {
  const hasOffer =
    typeof item.compareAtBasePrice === 'number' && item.compareAtBasePrice > item.basePrice;
  return {
    id: item.id,
    name: item.name,
    category: 'meat_frozen' as const,
    menuCategory: item.menuCategory,
    basePrice: item.basePrice,
    costPrice: Math.round(item.basePrice * 0.85 * 100) / 100,
    unitLabel: item.unitLabel,
    isWeightBased: Boolean(item.isWeightBased),
    stock: 90,
    active: true,
    imageUrl: `/assets/meat_poultry/${item.id}.webp`,
    description: item.isWeightBased
      ? `${item.name} — جزارة طازجة يومياً بتقطيع نظيف، متاح بالوزن (ربع كيلو، نص كيلو، كيلو، 2 كيلو).`
      : `${item.name} — ${item.menuCategory} مختارة بجودة عالية وتغليف محكم.`,
    isOnOffer: hasOffer,
    ...(hasOffer ? { compareAtBasePrice: item.compareAtBasePrice } : {}),
    isBestSeller: index < 12,
    soldCount: 40 + ((index * 17) % 140),
  };
});
