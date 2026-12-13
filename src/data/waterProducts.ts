import { SeedProductEntry } from './baseSeedProducts';

export type WaterSubSection =
  | 'مياه معدنية'
  | 'جالونات المياه';

export const WATER_SUBSECTIONS: {
  id: WaterSubSection;
  label: string;
  tagline: string;
  imageUrl: string;
}[] = [
  {
    id: 'مياه معدنية',
    label: 'مياه معدنية',
    tagline: 'نستله بيور لايف، حياة، ايفانو واكوافينا — زجاجات فردية وكراتين عائلية',
    imageUrl: '/assets/water/water_nestle_purelife_600x20.webp',
  },
  {
    id: 'جالونات المياه',
    label: 'جالونات المياه',
    tagline: 'جالونات مياه طبيعية 18.9 لتر من نستله وايفانو للمنازل والمكاتب',
    imageUrl: '/assets/water/water_nestle_gallon_18_9l.webp',
  },
];

function waterItem(
  slug: string,
  name: string,
  menuCategory: WaterSubSection,
  basePrice: number,
  unitLabel: string,
  description: string,
  opts?: {
    isBestSeller?: boolean;
    soldCount?: number;
  }
): SeedProductEntry {
  return {
    id: `sanad_water_${slug}`,
    name,
    category: 'water',
    menuCategory,
    basePrice,
    costPrice: Math.round(basePrice * 0.85 * 100) / 100,
    unitLabel,
    isWeightBased: false,
    stock: 120,
    active: true,
    imageUrl: `/assets/water/${slug}.webp`,
    description,
    isOnOffer: false,
    isBestSeller: Boolean(opts?.isBestSeller),
    soldCount: opts?.soldCount ?? 95,
  };
}

export const WATER_PRODUCTS: SeedProductEntry[] = [
  waterItem('water_nestle_purelife_600x20', 'نستله بيور لايف مياه طبيعية 600 ميللى - 20 زجاجة', 'مياه معدنية', 122.0, '20 × 600 ميللى', 'مياه طبيعية نقية ومعبأة بأعلى معايير الجودة من قسم المياه بمتجر سند.', { isBestSeller: true, soldCount: 220 }),
  waterItem('water_nestle_purelife_1_5lx12', 'نستله بيور لايف مياه طبيعية 1.5 لتر - 12 زجاجة', 'مياه معدنية', 122.0, '12 × 1.5 لتر', 'مياه طبيعية نقية ومعبأة بأعلى معايير الجودة من قسم المياه بمتجر سند.', { isBestSeller: true, soldCount: 234 }),
  waterItem('water_hayat_600x9', 'حياة مياه معدنية 9 قطع 600 ميللى', 'مياه معدنية', 67.0, '9 × 600 ميللى', 'مياه طبيعية نقية ومعبأة بأعلى معايير الجودة من قسم المياه بمتجر سند.', { isBestSeller: true, soldCount: 248 }),
  waterItem('water_nestle_purelife_330x20', 'نستله بيور لايف مياه طبيعية 330 ميللى - 20 زجاجة', 'مياه معدنية', 95.0, '20 × 330 ميللى', 'مياه طبيعية نقية ومعبأة بأعلى معايير الجودة من قسم المياه بمتجر سند.'),
  waterItem('water_nestle_600ml', 'نستله مياه طبيعية 600 ميللى', 'مياه معدنية', 6.5, '600 ميللى', 'مياه طبيعية نقية ومعبأة بأعلى معايير الجودة من قسم المياه بمتجر سند.'),
  waterItem('water_nestle_1_5l', 'نستله مياه طبيعية 1.5 لتر', 'مياه معدنية', 11.0, '1.5 لتر', 'مياه طبيعية نقية ومعبأة بأعلى معايير الجودة من قسم المياه بمتجر سند.'),
  waterItem('water_nestle_330ml', 'نستله مياه طبيعية 330 ميللى', 'مياه معدنية', 5.0, '330 ميللى', 'مياه طبيعية نقية ومعبأة بأعلى معايير الجودة من قسم المياه بمتجر سند.'),
  waterItem('water_hayat_600ml', 'حياة مياه معدنية 600 ميللى', 'مياه معدنية', 7.75, '600 ميللى', 'مياه طبيعية نقية ومعبأة بأعلى معايير الجودة من قسم المياه بمتجر سند.'),
  waterItem('water_evano_600ml', 'ايفانو مياه طبيعية 600 ميللى', 'مياه معدنية', 6.5, '600 ميللى', 'مياه طبيعية نقية ومعبأة بأعلى معايير الجودة من قسم المياه بمتجر سند.'),
  waterItem('water_hayat_1_5l', 'حياة مياه معدنية 1.5 لتر', 'مياه معدنية', 13.5, '1.5 لتر', 'مياه طبيعية نقية ومعبأة بأعلى معايير الجودة من قسم المياه بمتجر سند.'),
  waterItem('water_aquafina_1_5l', 'اكوافينا مياه طبيعية 1.5 لتر', 'مياه معدنية', 10.0, '1.5 لتر', 'مياه طبيعية نقية ومعبأة بأعلى معايير الجودة من قسم المياه بمتجر سند.'),
  waterItem('water_evano_1_5l', 'ايفانو مياه طبيعية 1.5 لتر', 'مياه معدنية', 10.5, '1.5 لتر', 'مياه طبيعية نقية ومعبأة بأعلى معايير الجودة من قسم المياه بمتجر سند.'),
  waterItem('water_evano_gallon_18_9l', 'ايفانو مياه طبيعية جالون 18.9 لتر', 'جالونات المياه', 115.0, 'جالون 18.9 لتر', 'جالون مياه طبيعية نقي 18.9 لتر مثالي للمنازل والمكاتب من قسم المياه بمتجر سند.', { isBestSeller: true, soldCount: 388 }),
  waterItem('water_nestle_gallon_18_9l', 'نستله مياه طبيعية جالون 18.9 لتر', 'جالونات المياه', 235.0, 'جالون 18.9 لتر', 'جالون مياه طبيعية نقي 18.9 لتر مثالي للمنازل والمكاتب من قسم المياه بمتجر سند.', { isBestSeller: true, soldCount: 402 }),
];
