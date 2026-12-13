import {
  CartItem,
  Courier,
  Order,
  OrderStatus,
  PublicPartner,
  RestaurantProfile,
} from '../types';

export const COURIER_ACCEPT_TIMEOUT_SECONDS = 90;
export const DEFAULT_BUSY_EXTRA_MINUTES = 15;
export const PREP_TIME_PRESETS = [10, 15, 20, 30, 45, 60] as const;

export const ORDER_STAGE_SLA_MINUTES: Record<
  Exclude<OrderStatus, 'delivered' | 'cancelled'>,
  { warn: number; critical: number; stageLabel: string }
> = {
  pending: { warn: 4, critical: 5, stageLabel: 'انتظار التأكيد' },
  confirmed: { warn: 15, critical: 20, stageLabel: 'تأكيد وتجهيز' },
  preparing: { warn: 15, critical: 20, stageLabel: 'جاري التحضير' },
  out_for_delivery: { warn: 28, critical: 35, stageLabel: 'جاري التوصيل' },
};

export function timestampToMillis(ts: unknown): number {
  if (!ts) return 0;
  if (typeof ts === 'number' && Number.isFinite(ts)) return ts;
  if (ts instanceof Date) return ts.getTime();
  if (typeof (ts as { toMillis?: () => number }).toMillis === 'function') {
    try {
      return (ts as { toMillis: () => number }).toMillis();
    } catch {
      return 0;
    }
  }
  const secs = (ts as { seconds?: number }).seconds;
  if (typeof secs === 'number' && Number.isFinite(secs)) {
    return secs * 1000;
  }
  return 0;
}

export interface OrderSlaStatus {
  level: 'ok' | 'warning' | 'overdue';
  elapsedMinutes: number;
  totalElapsedMinutes: number;
  thresholdMinutes: number;
  stageLabel: string;
  isWarning: boolean;
  isOverdue: boolean;
}

export function getOrderSlaStatus(order: Order, nowMs: number): OrderSlaStatus {
  if (order.status === 'delivered' || order.status === 'cancelled') {
    return {
      level: 'ok',
      elapsedMinutes: 0,
      totalElapsedMinutes: 0,
      thresholdMinutes: 0,
      stageLabel: '',
      isWarning: false,
      isOverdue: false,
    };
  }

  const rule = ORDER_STAGE_SLA_MINUTES[order.status];
  const createdMs = timestampToMillis(order.createdAt);
  const updatedMs = timestampToMillis(order.updatedAt);

  const stageStartMs =
    order.status === 'pending'
      ? createdMs || updatedMs || nowMs
      : updatedMs || createdMs || nowMs;

  const elapsedMinutes = Math.max(0, Math.floor((nowMs - stageStartMs) / 60000));
  const totalElapsedMinutes = createdMs
    ? Math.max(0, Math.floor((nowMs - createdMs) / 60000))
    : elapsedMinutes;

  // Also flag overall age delays (e.g. order stuck across updates > 45m before out_for_delivery or > 65m total)
  const totalAgeCritical =
    (order.status !== 'out_for_delivery' && totalElapsedMinutes >= 45) ||
    totalElapsedMinutes >= 65;

  const isOverdue = elapsedMinutes >= rule.critical || totalAgeCritical;
  const isWarning = !isOverdue && elapsedMinutes >= rule.warn;

  return {
    level: isOverdue ? 'overdue' : isWarning ? 'warning' : 'ok',
    elapsedMinutes,
    totalElapsedMinutes,
    thresholdMinutes: rule.critical,
    stageLabel: rule.stageLabel,
    isWarning,
    isOverdue,
  };
}

export interface CourierAcceptanceStatus {
  isPendingAck: boolean;
  elapsedSeconds: number;
  remainingSeconds: number;
  isTimedOut: boolean;
}

export function getCourierAcceptanceStatus(
  order: Order,
  nowMs: number
): CourierAcceptanceStatus {
  if (
    !order.assignedCourierId ||
    order.courierSeen !== false ||
    order.status === 'delivered' ||
    order.status === 'cancelled'
  ) {
    return {
      isPendingAck: false,
      elapsedSeconds: 0,
      remainingSeconds: COURIER_ACCEPT_TIMEOUT_SECONDS,
      isTimedOut: false,
    };
  }

  const notifiedMs =
    timestampToMillis(order.courierNotifiedAt) ||
    timestampToMillis(order.updatedAt) ||
    nowMs;
  const elapsedSeconds = Math.max(0, Math.floor((nowMs - notifiedMs) / 1000));
  const remainingSeconds = Math.max(0, COURIER_ACCEPT_TIMEOUT_SECONDS - elapsedSeconds);

  return {
    isPendingAck: true,
    elapsedSeconds,
    remainingSeconds,
    isTimedOut: elapsedSeconds >= COURIER_ACCEPT_TIMEOUT_SECONDS,
  };
}

export function formatMinutesAr(minutes: number): string {
  if (minutes < 1) return 'أقل من دقيقة';
  if (minutes === 1) return 'دقيقة واحدة';
  if (minutes === 2) return 'دقيقتان';
  if (minutes >= 3 && minutes <= 10) return `${minutes} دقائق`;
  if (minutes >= 60) {
    const hrs = Math.floor(minutes / 60);
    const rem = minutes % 60;
    if (rem === 0) return hrs === 1 ? 'ساعة' : `${hrs} ساعة`;
    return `${hrs} س ${rem} د`;
  }
  return `${minutes} دقيقة`;
}

export function formatCountdownMmSs(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function normalizeArabicText(input: string): string {
  return input
    .toLowerCase()
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[^\u0600-\u06FFa-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export interface RankedCourierOption {
  courier: Courier;
  activeOrderCount: number;
  zoneMatched: boolean;
  isCurrentlyAssigned: boolean;
}

export function rankCouriersForOrder(
  couriers: Courier[],
  allOrders: Order[],
  targetOrder: Order,
  includeInactiveAssigned = true
): RankedCourierOption[] {
  const activeCountByCourier = new Map<string, number>();
  for (const ord of allOrders) {
    if (
      ord.assignedCourierId &&
      ord.status !== 'delivered' &&
      ord.status !== 'cancelled'
    ) {
      activeCountByCourier.set(
        ord.assignedCourierId,
        (activeCountByCourier.get(ord.assignedCourierId) ?? 0) + 1
      );
    }
  }

  const orderLocationHaystack = normalizeArabicText(
    [
      targetOrder.detailedAddress || '',
      targetOrder.companyName || '',
      ...(targetOrder.pickupMerchants || []),
    ].join(' ')
  );

  const candidates = couriers.filter(
    (c) => c.active || (includeInactiveAssigned && c.id === targetOrder.assignedCourierId)
  );

  const ranked: RankedCourierOption[] = candidates.map((courier) => {
    const normalizedZone = normalizeArabicText(courier.zone || '');
    const zoneTokens = normalizedZone
      .split(' ')
      .filter((t) => t.length >= 3 && t !== 'منطقه' && t !== 'مدينه' && t !== 'شارع');
    const zoneMatched =
      zoneTokens.length > 0 &&
      orderLocationHaystack.length > 0 &&
      zoneTokens.some((tok) => orderLocationHaystack.includes(tok));

    return {
      courier,
      activeOrderCount: activeCountByCourier.get(courier.id) ?? 0,
      zoneMatched,
      isCurrentlyAssigned: courier.id === targetOrder.assignedCourierId,
    };
  });

  ranked.sort((a, b) => {
    if (a.courier.active !== b.courier.active) {
      return a.courier.active ? -1 : 1;
    }
    if (a.zoneMatched !== b.zoneMatched) {
      return a.zoneMatched ? -1 : 1;
    }
    if (a.activeOrderCount !== b.activeOrderCount) {
      return a.activeOrderCount - b.activeOrderCount;
    }
    return a.courier.name.localeCompare(b.courier.name, 'ar');
  });

  return ranked;
}

export function pickNextAvailableCourier(
  couriers: Courier[],
  allOrders: Order[],
  targetOrder: Order
): RankedCourierOption | null {
  const ranked = rankCouriersForOrder(couriers, allOrders, targetOrder, false);
  const next = ranked.find(
    (opt) => opt.courier.active && opt.courier.id !== targetOrder.assignedCourierId
  );
  return next ?? null;
}

export function formatPrepAndDeliveryLabel(
  prepTimeMinutes: number,
  busyMode: boolean,
  busyExtraMinutes = DEFAULT_BUSY_EXTRA_MINUTES
): string {
  const safePrep = Math.max(5, Math.min(120, Math.round(prepTimeMinutes || 15)));
  const extra = busyMode
    ? Math.max(5, Math.min(60, Math.round(busyExtraMinutes || DEFAULT_BUSY_EXTRA_MINUTES)))
    : 0;
  const minMins = safePrep + extra + 15;
  const maxMins = safePrep + extra + 25;
  return busyMode ? `${minMins} - ${maxMins} دقيقة (ذروة)` : `${minMins} - ${maxMins} دقيقة`;
}

export interface CartDeliveryEta {
  minMinutes: number;
  maxMinutes: number;
  prepMinutes: number;
  busyExtraMinutes: number;
  hasBusyStore: boolean;
  busyStoreNames: string[];
  storeCount: number;
  labelAr: string;
  labelEn: string;
}

export function calculateCartDeliveryEta(
  items: CartItem[],
  publicPartners: PublicPartner[],
  restaurants: RestaurantProfile[]
): CartDeliveryEta {
  const partnersById = new Map<string, PublicPartner>();
  for (const p of publicPartners) {
    partnersById.set(p.merchantId || p.id, p);
    partnersById.set(p.id, p);
  }

  const restaurantsById = new Map<string, RestaurantProfile>();
  for (const r of restaurants) {
    restaurantsById.set(r.merchantId || r.id, r);
    restaurantsById.set(r.id, r);
  }

  const distinctStores = new Set<string>();
  let maxPrep = 0;
  let maxBusyExtra = 0;
  const busyStoreNamesSet = new Set<string>();

  for (const item of items) {
    const mId = item.product.merchantId?.trim() || '__sanad_direct__';
    distinctStores.add(mId);

    if (mId === '__sanad_direct__') {
      maxPrep = Math.max(maxPrep, 10);
      continue;
    }

    const rest = restaurantsById.get(mId);
    const partner = partnersById.get(mId);
    const isFood =
      Boolean(rest) ||
      partner?.businessType === 'restaurant' ||
      partner?.businessType === 'cafe' ||
      item.product.category === 'restaurants_cafes';

    const storePrep =
      typeof rest?.prepTimeMinutes === 'number' && rest.prepTimeMinutes >= 5
        ? rest.prepTimeMinutes
        : typeof partner?.prepTimeMinutes === 'number' && partner.prepTimeMinutes >= 5
          ? partner.prepTimeMinutes
          : isFood
            ? 20
            : 10;

    maxPrep = Math.max(maxPrep, storePrep);

    const isBusy = Boolean(rest?.busyMode || partner?.busyMode);
    if (isBusy) {
      const extra =
        typeof rest?.busyExtraMinutes === 'number' && rest.busyExtraMinutes >= 5
          ? rest.busyExtraMinutes
          : typeof partner?.busyExtraMinutes === 'number' && partner.busyExtraMinutes >= 5
            ? partner.busyExtraMinutes
            : DEFAULT_BUSY_EXTRA_MINUTES;
      maxBusyExtra = Math.max(maxBusyExtra, extra);
      const storeName =
        rest?.name || partner?.name || item.product.merchantShopName || 'المتجر';
      busyStoreNamesSet.add(storeName);
    }
  }

  const storeCount = Math.max(1, distinctStores.size);
  const prepMinutes = maxPrep || 15;
  const multiStopExtra = storeCount > 1 ? Math.min(20, (storeCount - 1) * 8) : 0;

  // Transit window: 15–25 mins base
  const minMinutes = prepMinutes + maxBusyExtra + multiStopExtra + 15;
  const maxMinutes = prepMinutes + maxBusyExtra + multiStopExtra + 25;

  return {
    minMinutes,
    maxMinutes,
    prepMinutes,
    busyExtraMinutes: maxBusyExtra,
    hasBusyStore: busyStoreNamesSet.size > 0,
    busyStoreNames: Array.from(busyStoreNamesSet),
    storeCount,
    labelAr: `${minMinutes} - ${maxMinutes} دقيقة`,
    labelEn: `${minMinutes} - ${maxMinutes} mins`,
  };
}
