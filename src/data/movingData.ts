import movingHeroImg from '../assets/images/moving_hero_furniture_1795685874971.jpg';
import movingCarpentryImg from '../assets/images/moving_carpentry_assembly_1795685883006.jpg';
import movingPackingWinchImg from '../assets/images/moving_packing_winch_1795685875846.jpg';
import { MovingServiceType, MovingVehicleSize } from '../types';

export const MOVING_VISUALS = {
  hero: movingHeroImg,
  carpentry: movingCarpentryImg,
  packingWinch: movingPackingWinchImg,
} as const;

export interface MovingSpotlightCard {
  id: string;
  image: string;
  kickerAr: string;
  kickerEn: string;
  titleAr: string;
  titleEn: string;
  descAr: string;
  descEn: string;
  startingPriceEgp: number;
  serviceType: MovingServiceType;
  vehicleSize: MovingVehicleSize;
  presetDisassembly: boolean;
  presetPacking: boolean;
  presetWinch: boolean;
}

export const MOVING_SPOTLIGHT_CARDS: readonly MovingSpotlightCard[] = [
  {
    id: 'carpentry_assembly',
    image: movingCarpentryImg,
    kickerAr: 'نجارون وفنيون متخصصون · بدون خدش',
    kickerEn: 'Master Carpenters · Zero-Scratch Care',
    titleAr: 'فك وتركيب غرف النوم والمطابخ والدواليب',
    titleEn: 'Bedroom, Wardrobe & Kitchen Assembly',
    descAr:
      'نجارون محترفون لفك وتركيب غرف النوم والأطفال والسفرة والنيش والمطابخ الألوميتال والخشب والستائر والنجف بمعدات دقيقة.',
    descEn:
      'Certified carpenters for careful disassembly and reassembly of bedrooms, wardrobes, kitchens, curtains, and light fixtures.',
    startingPriceEgp: 450,
    serviceType: 'disassembly_assembly',
    vehicleSize: 'carpentry_only',
    presetDisassembly: true,
    presetPacking: false,
    presetWinch: false,
  },
  {
    id: 'packing_winch',
    image: movingPackingWinchImg,
    kickerAr: 'ونش هيدروليك للأدوار العليا · تغليف بابلز واسترتش',
    kickerEn: 'Hydraulic Winch Lift · Full Bubble & Foam Packing',
    titleAr: 'تغليف شامل + ونش رفع عفش وسيارات مغلقة',
    titleEn: 'Full Packing + Hydraulic Lift & Closed Trucks',
    descAr:
      'تغليف كامل للأجهزة والزجاج والرخام بالكرتون المقوى والبابلز مع ونش هيدروليك للأدوار المرتفعة وسيارات صندوق مغلقة ضد الأتربة.',
    descEn:
      'Heavy-duty cartons, bubble wrap, quilted appliance pads, exterior hydraulic lift for high floors, and dust-sealed box trucks.',
    startingPriceEgp: 1450,
    serviceType: 'packing_move',
    vehicleSize: 'closed_medium',
    presetDisassembly: true,
    presetPacking: true,
    presetWinch: true,
  },
];

export const MOVING_ESTIMATE_RATES = {
  baseByVehicle: {
    pickup_quarter: 550,
    closed_medium: 1100,
    closed_large: 1650,
    carpentry_only: 350,
  } as Record<MovingVehicleSize, number>,
  perRoomEgp: 220,
  disassemblyPerRoomEgp: 180,
  packingPerRoomEgp: 160,
  winchFlatEgp: 650,
  acTechFlatEgp: 350,
  stairFeePerFloorNoElevatorEgp: 75,
  intercitySurchargeEgp: 1800,
} as const;

export function estimateMovingPriceEgp(params: {
  serviceType: MovingServiceType;
  vehicleSize: MovingVehicleSize;
  roomsCount: number;
  needDisassembly: boolean;
  needPacking: boolean;
  needWinch: boolean;
  needAcTech: boolean;
  fromFloor: number;
  fromHasElevator: boolean;
  toFloor: number;
  toHasElevator: boolean;
}): number {
  const rooms = Math.max(1, Math.min(15, Math.round(params.roomsCount)));
  const effectiveVehicle: MovingVehicleSize =
    params.serviceType === 'disassembly_assembly' ? 'carpentry_only' : params.vehicleSize;

  let total = MOVING_ESTIMATE_RATES.baseByVehicle[effectiveVehicle];
  if (effectiveVehicle !== 'carpentry_only') {
    total += Math.max(0, rooms - 1) * MOVING_ESTIMATE_RATES.perRoomEgp;
  }
  if (params.needDisassembly || params.serviceType === 'disassembly_assembly') {
    total += rooms * MOVING_ESTIMATE_RATES.disassemblyPerRoomEgp;
  }
  if (params.needPacking || params.serviceType === 'packing_move') {
    total += rooms * MOVING_ESTIMATE_RATES.packingPerRoomEgp;
  }
  if (params.needWinch && effectiveVehicle !== 'carpentry_only') {
    total += MOVING_ESTIMATE_RATES.winchFlatEgp;
  }
  if (params.needAcTech) {
    total += MOVING_ESTIMATE_RATES.acTechFlatEgp;
  }
  if (effectiveVehicle !== 'carpentry_only' && !params.needWinch) {
    if (!params.fromHasElevator && params.fromFloor > 1) {
      total += (params.fromFloor - 1) * MOVING_ESTIMATE_RATES.stairFeePerFloorNoElevatorEgp;
    }
    if (!params.toHasElevator && params.toFloor > 1) {
      total += (params.toFloor - 1) * MOVING_ESTIMATE_RATES.stairFeePerFloorNoElevatorEgp;
    }
  }
  if (params.serviceType === 'intercity_move') {
    total += MOVING_ESTIMATE_RATES.intercitySurchargeEgp;
  }
  return Math.round(total / 10) * 10;
}
