import { CartItem } from '../types';

export const ABANDONED_CART_THRESHOLD_MS = 24 * 60 * 60 * 1000; // 24 hours
export const ABANDONED_CART_COOLDOWN_MS = 24 * 60 * 60 * 1000; // Re-notify at most once per 24 hours
const ABANDONED_CART_META_KEY = 'sanad_abandoned_cart_meta_v1';

export interface AbandonedCartMeta {
  cartSignature: string;
  lastUpdatedAtMs: number;
  lastNotifiedAtMs: number;
  enabled: boolean;
  dismissedSignature?: string;
}

export function buildCartSignature(items: CartItem[]): string {
  if (items.length === 0) return '';
  return [...items]
    .sort((a, b) => a.cartKey.localeCompare(b.cartKey))
    .map((item) => `${item.cartKey}:${item.quantity}`)
    .join('|');
}

export function loadAbandonedCartMeta(): AbandonedCartMeta | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(ABANDONED_CART_META_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return null;
    const obj = parsed as Record<string, unknown>;
    const lastUpdatedAtMs = typeof obj.lastUpdatedAtMs === 'number' ? obj.lastUpdatedAtMs : 0;
    const lastNotifiedAtMs = typeof obj.lastNotifiedAtMs === 'number' ? obj.lastNotifiedAtMs : 0;
    const cartSignature = typeof obj.cartSignature === 'string' ? obj.cartSignature : '';
    const enabled = typeof obj.enabled === 'boolean' ? obj.enabled : true;
    const dismissedSignature =
      typeof obj.dismissedSignature === 'string' ? obj.dismissedSignature : undefined;
    return {
      cartSignature,
      lastUpdatedAtMs,
      lastNotifiedAtMs,
      enabled,
      dismissedSignature,
    };
  } catch {
    return null;
  }
}

export function saveAbandonedCartMeta(meta: AbandonedCartMeta): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ABANDONED_CART_META_KEY, JSON.stringify(meta));
  } catch {
    // Ignore storage quota errors
  }
}

export function isCartAbandonedOver24h(
  meta: AbandonedCartMeta | null,
  nowMs: number = Date.now()
): boolean {
  if (!meta || !meta.cartSignature || meta.lastUpdatedAtMs <= 0) return false;
  return nowMs - meta.lastUpdatedAtMs >= ABANDONED_CART_THRESHOLD_MS;
}

export function shouldTriggerAbandonedCartNotification(
  meta: AbandonedCartMeta | null,
  nowMs: number = Date.now()
): boolean {
  if (!meta || !meta.enabled) return false;
  if (!isCartAbandonedOver24h(meta, nowMs)) return false;
  if (meta.lastNotifiedAtMs >= meta.lastUpdatedAtMs) {
    return nowMs - meta.lastNotifiedAtMs >= ABANDONED_CART_COOLDOWN_MS;
  }
  return true;
}

export function formatAbandonedDuration(elapsedMs: number): string {
  const hours = Math.max(1, Math.floor(elapsedMs / (60 * 60 * 1000)));
  if (hours < 24) {
    return `منذ ${hours} ${hours === 1 ? 'ساعة' : hours <= 10 ? 'ساعات' : 'ساعة'}`;
  }
  const days = Math.floor(hours / 24);
  if (days === 1) return 'منذ أكثر من 24 ساعة';
  if (days === 2) return 'منذ يومين';
  if (days <= 10) return `منذ ${days} أيام`;
  return `منذ ${days} يوماً`;
}

export function formatCartReminderCountdown(
  meta: AbandonedCartMeta | null,
  nowMs: number = Date.now()
): string {
  if (!meta || !meta.cartSignature || meta.lastUpdatedAtMs <= 0) {
    return 'سيتم تذكيرك تلقائياً بعد 24 ساعة من ترك المنتجات في السلة';
  }
  const elapsed = Math.max(0, nowMs - meta.lastUpdatedAtMs);
  if (elapsed >= ABANDONED_CART_THRESHOLD_MS) {
    return `منتجاتك في السلة ${formatAbandonedDuration(elapsed)} — جاهزة لإكمال الطلب الآن`;
  }
  const remainingMs = ABANDONED_CART_THRESHOLD_MS - elapsed;
  const remainingHours = Math.max(1, Math.ceil(remainingMs / (60 * 60 * 1000)));
  if (remainingHours === 1) {
    return 'سيصلك إشعار تذكير تلقائي خلال أقل من ساعة إذا لم تُكمل الطلب';
  }
  return `سيصلك إشعار تذكير تلقائي بعد ${remainingHours} ${
    remainingHours <= 10 ? 'ساعات' : 'ساعة'
  } إذا لم تُكمل الطلب`;
}
