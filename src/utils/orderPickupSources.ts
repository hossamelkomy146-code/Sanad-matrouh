import { Merchant, Order, OrderItem } from '../types';

export interface OrderPickupGroup {
  merchantId: string | null;
  shopName: string;
  address?: string;
  phone?: string;
  items: OrderItem[];
  totalUnits: number;
}

const DEFAULT_SANAD_STORE_NAME = 'مخزن شركة سند الرئيسي';

/**
 * Groups an order's line items by the exact merchant / store from which
 * the delivery courier must pick up the goods (or SANAD's main warehouse).
 */
export function getOrderPickupGroups(
  order: Pick<Order, 'items' | 'pickupMerchants'>,
  merchants?: Merchant[]
): OrderPickupGroup[] {
  const merchantById = new Map<string, Merchant>();
  if (merchants) {
    for (const m of merchants) {
      merchantById.set(m.id, m);
    }
  }

  const groupMap = new Map<string, OrderPickupGroup>();

  for (const item of order.items || []) {
    const key = item.merchantId ? `m:${item.merchantId}` : 'sanad_main';
    const existing = groupMap.get(key);

    if (existing) {
      existing.items.push(item);
      existing.totalUnits += Math.max(1, item.quantity || 1);
      continue;
    }

    const mDoc = item.merchantId ? merchantById.get(item.merchantId) : undefined;
    const shopName = item.merchantId
      ? item.merchantShopName?.trim() || mDoc?.shopName?.trim() || 'تاجر مشارك'
      : DEFAULT_SANAD_STORE_NAME;

    groupMap.set(key, {
      merchantId: item.merchantId ?? null,
      shopName,
      address: mDoc?.shopAddress?.trim() || undefined,
      phone: mDoc?.phone?.trim() || undefined,
      items: [item],
      totalUnits: Math.max(1, item.quantity || 1),
    });
  }

  // Enrich with saved pickupMerchants labels (e.g., "اسم التاجر — العنوان") when courier does not have access to /merchants
  const groups = Array.from(groupMap.values());
  if ((!merchants || merchants.length === 0) && Array.isArray(order.pickupMerchants)) {
    for (const g of groups) {
      if (g.address) continue;
      const match = order.pickupMerchants.find(
        (label) => label.startsWith(`${g.shopName} — `) || label.startsWith(`${g.shopName} (`)
      );
      if (match) {
        const dashIdx = match.indexOf(' — ');
        if (dashIdx !== -1) {
          g.address = match.slice(dashIdx + 3).trim();
        }
      }
    }
  }

  return groups;
}

/**
 * Builds the bounded string[] saved on Order.pickupMerchants (max 15 items, <= 160 chars each)
 * so couriers always see both merchant names and store addresses without needing /merchants read access.
 */
export function buildPickupMerchantsList(order: Pick<Order, 'items'>, merchants?: Merchant[]): string[] {
  const groups = getOrderPickupGroups(order, merchants);
  return groups
    .slice(0, 15)
    .map((g) => {
      const base = g.address ? `${g.shopName} — ${g.address}` : g.shopName;
      return base.trim().slice(0, 160);
    })
    .filter((label) => label.length >= 2);
}

/**
 * Returns a concise human-readable summary of merchant/store pickup names for notifications.
 */
export function formatPickupSourcesShort(
  order: Pick<Order, 'items' | 'pickupMerchants'>,
  merchants?: Merchant[]
): string {
  if (Array.isArray(order.pickupMerchants) && order.pickupMerchants.length > 0) {
    return order.pickupMerchants
      .map((s) => s.split(' — ')[0].trim())
      .filter(Boolean)
      .join('، ');
  }
  const groups = getOrderPickupGroups(order, merchants);
  if (groups.length === 0) return DEFAULT_SANAD_STORE_NAME;
  return groups.map((g) => g.shopName).join('، ');
}
