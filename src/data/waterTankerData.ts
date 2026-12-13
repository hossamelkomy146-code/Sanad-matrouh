import heroTankerImg from '../assets/images/water_tanker_hero_1795686827999.jpg';
import fleetSizesImg from '../assets/images/water_tanker_fleet_sizes_1795686828869.jpg';
import homeFillImg from '../assets/images/water_tanker_home_fill_1795686830407.jpg';
import {
  WATER_TANKER_APP_COMMISSION_PERCENT,
  WaterTankerCapacity,
  WaterTankerPricingConfig,
} from '../types';

export const WATER_TANKER_VISUALS = {
  hero: heroTankerImg,
  fleet: fleetSizesImg,
  homeFill: homeFillImg,
} as const;

export const DEFAULT_WATER_TANKER_PRICING: WaterTankerPricingConfig = {
  price5TonEgp: 0,
  price10TonEgp: 0,
  price20TonEgp: 0,
  price25TonEgp: 0,
  appCommissionPercent: WATER_TANKER_APP_COMMISSION_PERCENT,
  priceNote: 'الأسعار يتم تحديثها يومياً بواسطة المشرف حسب سعر المحطة والمنطقة داخل مطروح.',
  updatedByName: '',
};

export const MATROUH_WATER_AREAS: readonly string[] = [
  'وسط مدينة مرسى مطروح',
  'علم الروم',
  'باب البحر / الكورنيش',
  'الليدو / البوسيت',
  'العوام / شارع الإسكندرية',
  'زاهر جلال / الكيلو 2',
  'الكيلو 4 / الكيلو 7',
  'الطريق الدولي / الريفية',
  'القصير / عجيبة / أم الرخم',
  'رأس الحكمة / سيدي حنيش',
  'منطقة أخرى (تُكتب في العنوان)',
] as const;

export interface WaterTankerSpotlightCard {
  id: string;
  image: string;
  titleAr: string;
  titleEn: string;
  descAr: string;
  descEn: string;
  capacityHint: WaterTankerCapacity;
}

export const WATER_TANKER_SPOTLIGHT_CARDS: WaterTankerSpotlightCard[] = [
  {
    id: 'fleet_capacities',
    image: fleetSizesImg,
    titleAr: 'سعات 5 و10 و20 و25 طن جاهزة يومياً',
    titleEn: '5, 10, 20 & 25-Ton Tankers Daily',
    descAr:
      'شبكة من أصحاب عربيات المياه المعتمدين بمختلف الأحجام لملء خزانات الشقق والعمارات والفيلات بسرعة وأمان.',
    descEn:
      'Verified local water tanker owners across all capacities ready for apartments, buildings, and villas.',
    capacityHint: 10,
  },
  {
    id: 'home_pump_fill',
    image: homeFillImg,
    titleAr: 'توصيل باللوكيشن وخراطيم طويلة ومواتير رفع',
    titleEn: 'GPS Location Delivery & Pressure Pumps',
    descAr:
      'أرسل موقع بيتك بضغطة زر ليصل إليك السائق مباشرة بدون تعب وصف، مع تنبيه فوري فور قبول العربية وتأكيد السعر النهائي.',
    descEn:
      'Share your GPS pin in one tap so the driver reaches your exact gate with instant dispatch & price alerts.',
    capacityHint: 20,
  },
];

export function getPriceForCapacity(
  pricing: WaterTankerPricingConfig,
  capacity: WaterTankerCapacity
): number {
  switch (capacity) {
    case 5:
      return Math.max(0, Math.round(pricing.price5TonEgp || 0));
    case 10:
      return Math.max(0, Math.round(pricing.price10TonEgp || 0));
    case 20:
      return Math.max(0, Math.round(pricing.price20TonEgp || 0));
    case 25:
      return Math.max(0, Math.round(pricing.price25TonEgp || 0));
    default:
      return 0;
  }
}

export function calculateWaterTankerCommission(totalPriceEgp: number): {
  finalPriceEgp: number;
  appCommissionPercent: number;
  appFeeEgp: number;
  driverNetEgp: number;
} {
  const safeTotal = Math.max(0, Math.round(totalPriceEgp));
  const appCommissionPercent = WATER_TANKER_APP_COMMISSION_PERCENT;
  const appFeeEgp = safeTotal > 0 ? Math.round((safeTotal * appCommissionPercent) / 100) : 0;
  const driverNetEgp = Math.max(0, safeTotal - appFeeEgp);
  return {
    finalPriceEgp: safeTotal,
    appCommissionPercent,
    appFeeEgp,
    driverNetEgp,
  };
}

export function buildGoogleMapsLink(lat: number, lng: number): string {
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0)) {
    return '';
  }
  return `https://www.google.com/maps?q=${lat.toFixed(6)},${lng.toFixed(6)}`;
}
