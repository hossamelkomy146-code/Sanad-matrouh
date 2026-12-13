import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import {
  buildMerchantOrderId,
  getMonthKeyFromDate,
  MerchantOrderItem,
  OrderItem,
  OrderStatus,
} from '../types';

const VALID_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

/**
 * Seeded Marsa Matrouh directory restaurants (id prefix `matrouh-rest-`) do not have
 * registered portal documents under `/merchants/{id}`, so they must not generate
 * `/merchantOrders` writes (which Firestore rules validate via `exists(/merchants/{id})`).
 */
export function isSeededNonMerchantId(merchantId?: string | null): boolean {
  const clean = merchantId?.trim() || '';
  return clean.startsWith('matrouh-rest-');
}

export interface BuiltMerchantOrderEntry {
  merchantOrderId: string;
  merchantId: string;
  payload: Record<string, unknown>;
}

/**
 * Groups customer order items by participating merchantId and constructs
 * PII-isolated MerchantOrder payloads matching Firestore security rules.
 */
export function buildMerchantOrderEntries(params: {
  orderId: string;
  orderNumber: string;
  customerId: string;
  orderItems: OrderItem[];
  date?: Date;
}): BuiltMerchantOrderEntry[] {
  const { orderId, orderNumber, customerId, orderItems, date = new Date() } = params;
  const monthKey = getMonthKeyFromDate(date);

  const grouped = new Map<
    string,
    { shopName: string; items: MerchantOrderItem[]; totalUnits: number; costTotal: number }
  >();

  for (const item of orderItems) {
    const rawMerchantId = item.merchantId?.trim();
    if (!rawMerchantId || !VALID_ID_REGEX.test(rawMerchantId) || isSeededNonMerchantId(rawMerchantId)) {
      continue;
    }

    const qty = Math.max(1, Math.floor(item.quantity));
    const rawMerchantPrice =
      typeof item.merchantOriginalPrice === 'number' && item.merchantOriginalPrice > 0
        ? item.merchantOriginalPrice
        : item.basePrice;
    const safeUnitBase =
      Number.isFinite(rawMerchantPrice) && rawMerchantPrice > 0
        ? Math.round(rawMerchantPrice * 100) / 100
        : 0;
    const lineCostTotal = Math.round(safeUnitBase * qty * 100) / 100;
    if (lineCostTotal <= 0) continue;

    const mItem: MerchantOrderItem = {
      productId: item.productId,
      name: item.name.trim().slice(0, 140) || 'منتج',
      quantity: qty,
      unitLabel: (item.unitLabel || 'قطعة').trim().slice(0, 40),
      basePrice: safeUnitBase,
      lineCostTotal,
    };
    if (item.selectedSizeLabel) {
      mItem.selectedSizeLabel = item.selectedSizeLabel.slice(0, 40);
    }
    if (item.selectedAddons && item.selectedAddons.length > 0) {
      mItem.selectedAddons = item.selectedAddons.slice(0, 15).map((a) => a.slice(0, 40));
    }
    if (typeof item.extrasBasePrice === 'number' && item.extrasBasePrice > 0) {
      mItem.extrasBasePrice = Math.round(item.extrasBasePrice * 100) / 100;
    }

    const existing = grouped.get(rawMerchantId);
    if (existing) {
      existing.items.push(mItem);
      existing.totalUnits += qty;
      existing.costTotal = Math.round((existing.costTotal + lineCostTotal) * 100) / 100;
    } else {
      const shopName = (item.merchantShopName || 'تاجر سند').trim().slice(0, 140);
      grouped.set(rawMerchantId, {
        shopName: shopName.length >= 2 ? shopName : 'تاجر سند',
        items: [mItem],
        totalUnits: qty,
        costTotal: lineCostTotal,
      });
    }
  }

  const entries: BuiltMerchantOrderEntry[] = [];
  for (const [merchantId, group] of grouped.entries()) {
    if (group.items.length === 0 || group.costTotal <= 0) continue;
    const merchantOrderId = buildMerchantOrderId(orderId, merchantId);
    entries.push({
      merchantOrderId,
      merchantId,
      payload: {
        orderId,
        orderNumber: orderNumber.slice(0, 32),
        customerId,
        merchantId,
        merchantShopName: group.shopName,
        monthKey,
        items: group.items.slice(0, 30),
        totalUnits: Math.min(500, group.totalUnits),
        merchantCostTotal: Math.min(5000000, group.costTotal),
        orderStatus: 'pending',
        payoutStatus: 'unpaid',
        merchantSeen: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
    });
  }

  return entries;
}

/**
 * Best-effort mirrors parent order status changes (e.g., supervisor progress or customer cancellation)
 * onto each participating merchant's MerchantOrder record so monthly statements stay accurate.
 */
export async function syncMerchantOrdersStatus(
  orderId: string,
  items: OrderItem[],
  nextStatus: OrderStatus
): Promise<void> {
  const merchantIds = Array.from(
    new Set(
      items
        .map((i) => i.merchantId?.trim())
        .filter(
          (id): id is string =>
            Boolean(id && VALID_ID_REGEX.test(id) && !isSeededNonMerchantId(id))
        )
    )
  );
  if (merchantIds.length === 0) return;

  await Promise.all(
    merchantIds.map(async (merchantId) => {
      const merchantOrderId = buildMerchantOrderId(orderId, merchantId);
      try {
        await updateDoc(doc(db, 'merchantOrders', merchantOrderId), {
          orderStatus: nextStatus,
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Legacy orders created prior to merchantOrders tracking may not have a doc; safely ignore.
      }
    })
  );
}
