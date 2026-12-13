import { MealAddonOption, MealSizeOption, Product, RestaurantProfile } from '../types';

export interface RestaurantOpenStatus {
  isOpen: boolean;
  label: string;
  hoursLabel: string;
  detailText: string;
}

function parseTimeToMinutes(hhmm?: string): number | null {
  if (!hhmm || typeof hhmm !== 'string') return null;
  const match = hhmm.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return null;
  const hours = Number(match[1]);
  const mins = Number(match[2]);
  if (hours < 0 || hours > 23 || mins < 0 || mins > 59) return null;
  return hours * 60 + mins;
}

export function formatArabicTime(hhmm?: string): string {
  const minsTotal = parseTimeToMinutes(hhmm);
  if (minsTotal === null) return '';
  const hours24 = Math.floor(minsTotal / 60);
  const mins = minsTotal % 60;
  const period = hours24 >= 12 ? 'م' : 'ص';
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  const paddedMins = String(mins).padStart(2, '0');
  return `${hours12}:${paddedMins} ${period}`;
}

/**
 * Evaluates whether a restaurant or cafe is currently open based on its manual
 * pause toggle and daily opening/closing times (supports overnight schedules like 11:00 -> 02:00).
 */
export function getRestaurantOpenStatus(
  restaurant: Pick<RestaurantProfile, 'openingTime' | 'closingTime' | 'isTemporarilyClosed'>,
  nowDate: Date = new Date()
): RestaurantOpenStatus {
  const openMins = parseTimeToMinutes(restaurant.openingTime);
  const closeMins = parseTimeToMinutes(restaurant.closingTime);
  const hasSchedule = openMins !== null && closeMins !== null;
  const hoursLabel = hasSchedule
    ? `${formatArabicTime(restaurant.openingTime)} — ${formatArabicTime(restaurant.closingTime)}`
    : 'متاح يومياً';

  if (restaurant.isTemporarilyClosed) {
    return {
      isOpen: false,
      label: 'مغلق مؤقتاً',
      hoursLabel,
      detailText: hasSchedule
        ? `مغلق مؤقتاً الآن · مواعيد العمل: ${hoursLabel}`
        : 'المكان مغلق مؤقتاً لاستقبال الطلبات الجديدة',
    };
  }

  if (!hasSchedule) {
    return {
      isOpen: true,
      label: 'مفتوح الآن',
      hoursLabel: 'مفتوح لاستقبال الطلبات',
      detailText: 'مفتوح الآن لاستقبال الطلبات',
    };
  }

  const currentMins = nowDate.getHours() * 60 + nowDate.getMinutes();
  let isOpen = false;
  if (openMins === closeMins) {
    // Same open and close time indicates 24-hour operation
    isOpen = true;
  } else if (closeMins > openMins) {
    isOpen = currentMins >= openMins && currentMins < closeMins;
  } else {
    // Overnight schedule (e.g., 12:00 PM to 02:00 AM)
    isOpen = currentMins >= openMins || currentMins < closeMins;
  }

  return {
    isOpen,
    label: isOpen ? 'مفتوح الآن' : 'مغلق حالياً',
    hoursLabel,
    detailText: isOpen
      ? `مفتوح الآن حتى ${formatArabicTime(restaurant.closingTime)}`
      : `مغلق حالياً · يفتح ${formatArabicTime(restaurant.openingTime)}`,
  };
}

export function hasMealCustomizations(
  product: Pick<Product, 'mealSizes' | 'mealAddons'>
): boolean {
  return (
    (Array.isArray(product.mealSizes) && product.mealSizes.length > 0) ||
    (Array.isArray(product.mealAddons) && product.mealAddons.length > 0)
  );
}

export function computeMealExtrasBasePrice(
  selectedSize?: MealSizeOption,
  selectedAddons?: MealAddonOption[]
): number {
  const sizeExtra =
    selectedSize && Number.isFinite(selectedSize.extraPrice) && selectedSize.extraPrice > 0
      ? selectedSize.extraPrice
      : 0;
  const addonsExtra = Array.isArray(selectedAddons)
    ? selectedAddons.reduce(
        (sum, addon) =>
          sum + (addon && Number.isFinite(addon.price) && addon.price > 0 ? addon.price : 0),
        0
      )
    : 0;
  return Math.round((sizeExtra + addonsExtra) * 100) / 100;
}

export function buildCustomizedCartKey(
  productId: string,
  weightKg?: number,
  selectedSize?: MealSizeOption,
  selectedAddons?: MealAddonOption[]
): string {
  const parts: string[] = [productId];
  if (typeof weightKg === 'number' && weightKg > 0) {
    parts.push(`w:${weightKg}`);
  }
  if (selectedSize?.label) {
    parts.push(`s:${selectedSize.label.trim().toLowerCase()}`);
  }
  if (selectedAddons && selectedAddons.length > 0) {
    const sortedLabels = selectedAddons
      .map((a) => a.label.trim().toLowerCase())
      .filter(Boolean)
      .sort()
      .join('|');
    if (sortedLabels) {
      parts.push(`a:${sortedLabels}`);
    }
  }
  return parts.join('__');
}

export function formatCustomizationSummary(
  selectedSize?: MealSizeOption,
  selectedAddons?: MealAddonOption[]
): string {
  const segments: string[] = [];
  if (selectedSize?.label) {
    segments.push(`الحجم: ${selectedSize.label}`);
  }
  if (selectedAddons && selectedAddons.length > 0) {
    segments.push(`إضافات: ${selectedAddons.map((a) => a.label).join('، ')}`);
  }
  return segments.join(' · ');
}
