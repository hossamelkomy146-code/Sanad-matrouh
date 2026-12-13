export type HapticKind = 'light' | 'medium' | 'success' | 'warning';

export function triggerHaptic(kind: HapticKind = 'light'): void {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  try {
    switch (kind) {
      case 'light':
        navigator.vibrate(12);
        break;
      case 'medium':
        navigator.vibrate(24);
        break;
      case 'success':
        navigator.vibrate([18, 35, 28]);
        break;
      case 'warning':
        navigator.vibrate([30, 40, 30]);
        break;
    }
  } catch {
    // Ignore vibration restrictions on unsupported devices
  }
}

// --- Site Dominant Theme Color Persistence & Application ---
export type SiteThemeColor = 'orange' | 'red' | 'green' | 'blue' | 'pink';

export interface SiteThemeOption {
  id: SiteThemeColor;
  labelAr: string;
  labelEn: string;
  swatchHex: string;
  hoverHex: string;
  softHex: string;
  isDefault?: boolean;
}

export const SITE_THEME_OPTIONS: readonly SiteThemeOption[] = [
  {
    id: 'orange',
    labelAr: 'أورنج',
    labelEn: 'Orange',
    swatchHex: '#D9530F',
    hoverHex: '#B84208',
    softHex: '#FFF7ED',
    isDefault: true,
  },
  {
    id: 'red',
    labelAr: 'أحمر',
    labelEn: 'Red',
    swatchHex: '#DC2626',
    hoverHex: '#B91C1C',
    softHex: '#FEF2F2',
  },
  {
    id: 'green',
    labelAr: 'أخضر',
    labelEn: 'Green',
    swatchHex: '#059669',
    hoverHex: '#047857',
    softHex: '#ECFDF5',
  },
  {
    id: 'blue',
    labelAr: 'أزرق',
    labelEn: 'Blue',
    swatchHex: '#2563EB',
    hoverHex: '#1D4ED8',
    softHex: '#EFF6FF',
  },
  {
    id: 'pink',
    labelAr: 'بينك',
    labelEn: 'Pink',
    swatchHex: '#DB2777',
    hoverHex: '#BE185D',
    softHex: '#FDF2F8',
  },
] as const;

const SITE_THEME_STORAGE_KEY = 'sanad_site_theme_v1';
export const SITE_THEME_EVENT = 'sanad-site-theme-change';

function isValidSiteTheme(value: string | null): value is SiteThemeColor {
  return (
    value === 'orange' ||
    value === 'red' ||
    value === 'green' ||
    value === 'blue' ||
    value === 'pink'
  );
}

export function getSiteThemeOption(theme: SiteThemeColor): SiteThemeOption {
  return SITE_THEME_OPTIONS.find((opt) => opt.id === theme) ?? SITE_THEME_OPTIONS[0];
}

export function getStoredSiteTheme(): SiteThemeColor {
  if (typeof window === 'undefined') return 'orange';
  try {
    const raw = window.localStorage.getItem(SITE_THEME_STORAGE_KEY);
    return isValidSiteTheme(raw) ? raw : 'orange';
  } catch {
    return 'orange';
  }
}

export function applySiteTheme(theme: SiteThemeColor): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.setAttribute('data-site-theme', theme);
  const opt = getSiteThemeOption(theme);
  const themeMeta = document.querySelector('meta[name="theme-color"]');
  if (themeMeta && !root.classList.contains('dark-mode')) {
    themeMeta.setAttribute('content', opt.swatchHex);
  }
  try {
    window.localStorage.setItem(SITE_THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore storage restrictions
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent<SiteThemeColor>(SITE_THEME_EVENT, { detail: theme }));
  }
}

// --- Dark Mode Persistence & Application ---
const DARK_MODE_STORAGE_KEY = 'sanad_dark_mode_v1';

export function getStoredDarkMode(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(DARK_MODE_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function applyDarkMode(enabled: boolean): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (enabled) {
    root.classList.add('dark-mode');
  } else {
    root.classList.remove('dark-mode');
  }
  const themeMeta = document.querySelector('meta[name="theme-color"]');
  if (themeMeta) {
    const activeTheme = getSiteThemeOption(getStoredSiteTheme());
    themeMeta.setAttribute('content', enabled ? '#0B1219' : activeTheme.swatchHex);
  }
  try {
    window.localStorage.setItem(DARK_MODE_STORAGE_KEY, enabled ? '1' : '0');
  } catch {
    // Ignore storage restrictions
  }
}

// --- Native Web Share with Clipboard Fallback & Social Share Links ---
export type ShareOutcome = 'shared' | 'copied' | 'cancelled' | 'failed';

export function supportsNativeWebShare(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.share === 'function';
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to legacy textarea fallback
    }
  }
  if (typeof document !== 'undefined') {
    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      textarea.style.pointerEvents = 'none';
      document.body.appendChild(textarea);
      textarea.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(textarea);
      return ok;
    } catch {
      return false;
    }
  }
  return false;
}

export interface ProductSharePayload {
  title: string;
  text: string;
  url: string;
  socialLinks: {
    whatsapp: string;
    facebook: string;
    telegram: string;
    x: string;
  };
}

export function buildProductSharePayload(
  product: { id: string; name: string; merchantShopName?: string },
  formattedPrice: string
): ProductSharePayload {
  const safeId = encodeURIComponent(product.id);
  const url =
    typeof window !== 'undefined'
      ? `${window.location.origin}/#/product/${safeId}`
      : '';
  const shopSegment = product.merchantShopName ? ` من متجر ${product.merchantShopName}` : '';
  const title = `${product.name} — متجر سند`;
  const text = `تصفح ${product.name}${shopSegment} بسعر ${formattedPrice} في متجر سند`;
  const combinedMessage = url ? `${text}\n${url}` : text;

  return {
    title,
    text,
    url,
    socialLinks: {
      whatsapp: `https://wa.me/?text=${encodeURIComponent(combinedMessage)}`,
      facebook: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}&quote=${encodeURIComponent(text)}`,
      telegram: `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`,
      x: `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`,
    },
  };
}

export async function shareAppContent(payload: {
  title: string;
  text: string;
  url?: string;
}): Promise<ShareOutcome> {
  const shareUrl =
    payload.url || (typeof window !== 'undefined' ? window.location.href : '');
  const fullText = `${payload.title}\n${payload.text}${shareUrl ? `\n${shareUrl}` : ''}`;

  if (supportsNativeWebShare()) {
    try {
      await navigator.share({
        title: payload.title,
        text: payload.text,
        url: shareUrl || undefined,
      });
      triggerHaptic('success');
      return 'shared';
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') {
        return 'cancelled';
      }
      // Fall through to clipboard fallback
    }
  }

  const copied = await copyTextToClipboard(shareUrl || fullText);
  if (copied) {
    triggerHaptic('light');
    return 'copied';
  }
  return 'failed';
}

// --- GPS Location Capture for Delivery Address ---
export interface GpsCaptureResult {
  lat: number;
  lng: number;
  accuracyMeters: number;
  mapsUrl: string;
  formattedSnippet: string;
}

export function captureCurrentGpsLocation(): Promise<GpsCaptureResult> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      reject(new Error('المتصفح الحالي لا يدعم تحديد الموقع الجغرافي (GPS).'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = Number(position.coords.latitude.toFixed(6));
        const lng = Number(position.coords.longitude.toFixed(6));
        const accuracyMeters = Math.round(position.coords.accuracy || 0);
        const mapsUrl = `https://maps.google.com/?q=${lat},${lng}`;
        const formattedSnippet = `📍 موقع GPS: ${mapsUrl}`;
        triggerHaptic('success');
        resolve({ lat, lng, accuracyMeters, mapsUrl, formattedSnippet });
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          reject(
            new Error('تم رفض إذن الموقع. يرجى السماح لتطبيق سند بالوصول للموقع من إعدادات المتصفح.')
          );
        } else if (err.code === err.TIMEOUT) {
          reject(new Error('انتهت مهلة تحديد الموقع. يرجى المحاولة في مكان بإشارة أوضح.'));
        } else {
          reject(new Error('تعذر تحديد موقعك الحالي. تأكد من تفعيل خدمة الموقع (GPS) في الهاتف.'));
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 12000,
        maximumAge: 60000,
      }
    );
  });
}

// --- Granular App Notification Preferences ---
export interface NotificationPreferences {
  orders: boolean;
  offers: boolean;
  restock: boolean;
  gameya: boolean;
  abandonedCart: boolean;
}

export type NotificationPreferenceKey = keyof NotificationPreferences;

const NOTIF_PREFS_STORAGE_KEY = 'sanad_notification_prefs_v1';

export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferences = {
  orders: true,
  offers: true,
  restock: true,
  gameya: true,
  abandonedCart: true,
};

export function getNotificationPreferences(): NotificationPreferences {
  if (typeof window === 'undefined') return { ...DEFAULT_NOTIFICATION_PREFERENCES };
  try {
    const raw = window.localStorage.getItem(NOTIF_PREFS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_NOTIFICATION_PREFERENCES };
    const parsed = JSON.parse(raw) as Partial<NotificationPreferences>;
    return {
      orders: parsed.orders !== false,
      offers: parsed.offers !== false,
      restock: parsed.restock !== false,
      gameya: parsed.gameya !== false,
      abandonedCart: parsed.abandonedCart !== false,
    };
  } catch {
    return { ...DEFAULT_NOTIFICATION_PREFERENCES };
  }
}

export function saveNotificationPreferences(prefs: NotificationPreferences): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(NOTIF_PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage restrictions
  }
}

export function isNotificationCategoryEnabled(key: NotificationPreferenceKey): boolean {
  return getNotificationPreferences()[key];
}

// --- Recently Viewed Products ---
const RECENTLY_VIEWED_KEY = 'sanad_recently_viewed_v1';
const MAX_RECENTLY_VIEWED = 10;

export function loadRecentlyViewedIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(RECENTLY_VIEWED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
      .slice(0, MAX_RECENTLY_VIEWED);
  } catch {
    return [];
  }
}

export function recordRecentlyViewedProduct(productId: string): string[] {
  const cleanId = productId.trim();
  if (!cleanId) return loadRecentlyViewedIds();
  const prev = loadRecentlyViewedIds().filter((id) => id !== cleanId);
  const next = [cleanId, ...prev].slice(0, MAX_RECENTLY_VIEWED);
  try {
    window.localStorage.setItem(RECENTLY_VIEWED_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage restrictions
  }
  return next;
}

export function clearRecentlyViewedProducts(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(RECENTLY_VIEWED_KEY);
  } catch {
    // Ignore storage restrictions
  }
}
