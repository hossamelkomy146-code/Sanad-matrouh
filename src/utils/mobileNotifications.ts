import {
  CLINIC_VISIT_TYPE_LABELS,
  ClinicBooking,
  EMPLOYEE_VERIFICATION_META,
  EmployeeVerification,
  EmployeeVerificationStatus,
  GAMEYA_STATUS_META,
  GameyaStatus,
  GameyaSubscription,
  Merchant,
  MerchantOrder,
  Order,
  ORDER_STATUS_META,
  OrderStatus,
  PromotionNotification,
  SupportThread,
  formatProximityDistanceAr,
  WaterTankerRequest,
} from '../types';
import { isNotificationCategoryEnabled } from './appExperience';
import { computeInstallment3Split } from './creditLimit';
import { isNativePlatform } from './nativeAndroid';

export type MobileNotificationPermission = NotificationPermission | 'unsupported';

interface ExtendedNotificationOptions extends NotificationOptions {
  vibrate?: number[];
  renotify?: boolean;
  timestamp?: number;
  actions?: Array<{ action: string; title: string }>;
}

interface NavigatorWithBadge extends Navigator {
  standalone?: boolean;
}

interface ServiceWorkerRegistrationWithSync extends ServiceWorkerRegistration {
  periodicSync?: {
    register: (tag: string, options?: { minInterval?: number }) => Promise<void>;
    getTags?: () => Promise<string[]>;
  };
  sync?: {
    register: (tag: string) => Promise<void>;
  };
}

export interface BackgroundNotificationSyncPayload {
  autoPromoEnabled: boolean;
  lastSentAtMs: number;
  rotationIndex: number;
  unreadCount: number;
  prefs: {
    orders: boolean;
    offers: boolean;
    restock: boolean;
    gameya: boolean;
    abandonedCart: boolean;
  };
  promoPool: Array<{
    id: string;
    discountLabel: string;
    title: string;
    message: string;
    category: string;
    productId?: string;
  }>;
  abandonedCart?: {
    dueAtMs: number;
    itemCount: number;
    firstProductName: string;
    totalFormatted: string;
    sent: boolean;
  } | null;
}

const DEFAULT_NOTIF_AUTO_PROMPTED_KEY = 'sanad_notif_auto_prompted_v1';
const INSTALLMENT_DUE_NOTIFIED_PREFIX = 'sanad_installment_due_notified_v1_';

/**
 * Resolves the active ServiceWorkerRegistration without ever hanging.
 * On native Android (Capacitor) or browsers without a registered SW, returns null immediately
 * so notifications fall through cleanly instead of stalling forever on navigator.serviceWorker.ready.
 */
async function getReadyServiceWorkerRegistration(
  timeoutMs = 1500
): Promise<ServiceWorkerRegistrationWithSync | null> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator) || isNativePlatform()) {
    return null;
  }
  try {
    const existing = await navigator.serviceWorker.getRegistration();
    if (!existing && !navigator.serviceWorker.controller) {
      return null;
    }
    if (existing?.active) {
      return existing as ServiceWorkerRegistrationWithSync;
    }
    let timerId: number | undefined;
    const reg = await Promise.race([
      navigator.serviceWorker.ready as Promise<ServiceWorkerRegistrationWithSync>,
      new Promise<null>((resolve) => {
        timerId = window.setTimeout(() => resolve(null), timeoutMs);
      }),
    ]);
    if (timerId !== undefined) {
      window.clearTimeout(timerId);
    }
    return reg;
  } catch {
    return null;
  }
}

/**
 * Dispatches a native OS / PWA notification via Service Worker when available,
 * falling back cleanly to window.Notification without blocking on unregistered SWs.
 */
async function dispatchBrowserNotification(
  title: string,
  options: ExtendedNotificationOptions,
  fallbackHash?: string
): Promise<boolean> {
  const registration = await getReadyServiceWorkerRegistration();
  if (registration && typeof registration.showNotification === 'function') {
    try {
      await registration.showNotification(title, options);
      return true;
    } catch {
      // Fall through to window.Notification fallback
    }
  }

  try {
    const n = new Notification(title, {
      body: options.body,
      icon: options.icon,
      dir: options.dir,
      lang: options.lang,
      tag: options.tag,
    });
    n.onclick = () => {
      window.focus();
      if (fallbackHash) {
        window.location.hash = fallbackHash;
      }
      n.close();
    };
    return true;
  } catch {
    return false;
  }
}

/**
 * Syncs live store offers, 6-hour schedule, abandoned cart deadline, preferences,
 * and unread badge count to the active Service Worker so notifications continue
 * appearing on the phone even when the app is completely closed.
 */
export async function syncBackgroundNotificationStateToSW(
  state: BackgroundNotificationSyncPayload
): Promise<boolean> {
  try {
    const registration = await getReadyServiceWorkerRegistration();
    const worker = registration?.active || navigator.serviceWorker?.controller;
    if (!worker) return false;
    worker.postMessage({
      type: 'SANAD_SYNC_BG_STATE',
      state,
    });
    return true;
  } catch {
    return false;
  }
}

/**
 * Registers Periodic Background Sync (6-hour closed-app mobile notifications on Android/Chromium PWAs)
 * and one-off Background Sync fallback when supported.
 */
export async function registerBackgroundNotificationSync(): Promise<{
  swReady: boolean;
  periodicSyncRegistered: boolean;
  backgroundSyncRegistered: boolean;
}> {
  let periodicSyncRegistered = false;
  let backgroundSyncRegistered = false;

  try {
    const registration = await getReadyServiceWorkerRegistration();
    if (!registration) {
      return {
        swReady: false,
        periodicSyncRegistered: false,
        backgroundSyncRegistered: false,
      };
    }

    if (registration.periodicSync && typeof registration.periodicSync.register === 'function') {
      try {
        let canUsePeriodic = true;
        if (navigator.permissions && typeof navigator.permissions.query === 'function') {
          try {
            const status = await navigator.permissions.query({
              name: 'periodic-background-sync' as PermissionName,
            });
            canUsePeriodic = status.state === 'granted';
          } catch {
            // Some browsers allow register without permissions.query support
          }
        }
        if (canUsePeriodic) {
          await registration.periodicSync.register('sanad-promo-periodic-sync', {
            minInterval: 6 * 60 * 60 * 1000, // 6 hours
          });
          periodicSyncRegistered = true;
        }
      } catch {
        // Periodic sync may require installed PWA on Android/Edge
      }
    }

    if (registration.sync && typeof registration.sync.register === 'function') {
      try {
        await registration.sync.register('sanad-bg-notif-check');
        backgroundSyncRegistered = true;
      } catch {
        // Ignore if background sync is unavailable
      }
    }

    return {
      swReady: true,
      periodicSyncRegistered,
      backgroundSyncRegistered,
    };
  } catch {
    return {
      swReady: false,
      periodicSyncRegistered: false,
      backgroundSyncRegistered: false,
    };
  }
}

/**
 * Activates external mobile/OS notifications automatically by default.
 * - If permission is already granted, immediately registers closed-app background sync.
 * - If permission is 'default', attempts silent activation and binds a one-time
 *   first-interaction capture listener so the user's very first tap triggers the
 *   native mobile «Allow Notifications» prompt seamlessly without hunting in settings.
 */
export function setupDefaultMobileNotifications(
  onStatusChange: (granted: boolean, statusText?: string) => void
): () => void {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return () => {};
  }

  if (Notification.permission === 'granted') {
    onStatusChange(true);
    void registerBackgroundNotificationSync();
    return () => {};
  }

  if (Notification.permission === 'denied') {
    onStatusChange(false);
    return () => {};
  }

  let cancelled = false;
  let requesting = false;

  const tryRequest = async () => {
    if (cancelled || requesting) return;
    if (Notification.permission !== 'default') {
      const granted = Notification.permission === 'granted';
      onStatusChange(granted);
      if (granted) {
        void registerBackgroundNotificationSync();
      }
      return;
    }

    // Avoid repeatedly nagging if user already responded in a previous session
    try {
      const alreadyPrompted = window.sessionStorage.getItem(DEFAULT_NOTIF_AUTO_PROMPTED_KEY);
      if (alreadyPrompted === '1') return;
    } catch {
      // Ignore storage errors
    }

    requesting = true;
    try {
      const perm = await Notification.requestPermission();
      if (cancelled) return;
      try {
        window.sessionStorage.setItem(DEFAULT_NOTIF_AUTO_PROMPTED_KEY, '1');
      } catch {
        // Ignore storage errors
      }
      if (perm === 'granted') {
        void registerBackgroundNotificationSync();
        onStatusChange(
          true,
          'تم تفعيل إشعارات الموبايل الخارجية تلقائياً — ستصلك التنبيهات والعروض حتى عند إغلاق التطبيق.'
        );
      } else {
        onStatusChange(false);
      }
    } catch {
      // Browsers requiring explicit gesture will succeed on the interaction listener below
    } finally {
      requesting = false;
    }
  };

  // 1. Try immediate activation (works on browsers that allow permission prompt on load)
  void tryRequest();

  // 2. Capture the user's very first tap/click anywhere in the app as a valid gesture
  const onFirstGesture = () => {
    window.removeEventListener('click', onFirstGesture, true);
    window.removeEventListener('touchend', onFirstGesture, true);
    if (!cancelled && Notification.permission === 'default') {
      void tryRequest();
    }
  };

  window.addEventListener('click', onFirstGesture, true);
  window.addEventListener('touchend', onFirstGesture, true);

  return () => {
    cancelled = true;
    window.removeEventListener('click', onFirstGesture, true);
    window.removeEventListener('touchend', onFirstGesture, true);
  };
}

export function isRunningAsInstalledPWA(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as NavigatorWithBadge;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: fullscreen)').matches ||
    nav.standalone === true
  );
}

export function isIOSDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return /iphone|ipad|ipod/i.test(window.navigator.userAgent);
}

export function getNotificationPermissionState(): MobileNotificationPermission {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

/**
 * Displays a native OS / mobile notification via the active PWA Service Worker
 * (required on Android Chrome & installed Home Screen PWAs), with safe desktop fallback.
 */
export async function showMobileOfferNotification(
  promo: Pick<PromotionNotification, 'id' | 'title' | 'message' | 'discountLabel' | 'category' | 'productId'>
): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return false;
  }
  if (Notification.permission !== 'granted') {
    return false;
  }
  const isTestOffer = promo.id.startsWith('test-') || promo.id.startsWith('welcome-');
  if (!isTestOffer && !isNotificationCategoryEnabled('offers')) {
    return false;
  }

  const title = `سند · ${promo.discountLabel} — ${promo.title}`;
  const targetUrl =
    promo.category && promo.category !== 'all' ? `/#/category/${promo.category}` : '/';

  const options: ExtendedNotificationOptions = {
    body: promo.message,
    icon: '/pwa-192x192-v2.png',
    badge: '/pwa-192x192-v2.png',
    dir: 'rtl',
    lang: 'ar',
    tag: `sanad-offer-${promo.id}`,
    renotify: true,
    silent: false,
    timestamp: Date.now(),
    vibrate: [200, 80, 200],
    actions: [
      { action: 'open', title: 'تصفح العرض' },
      { action: 'dismiss', title: 'إغلاق' },
    ],
    data: {
      promoId: promo.id,
      category: promo.category || 'all',
      productId: promo.productId || '',
      url: targetUrl,
    },
  };

  return dispatchBrowserNotification(title, options);
}

export async function sendTestMobileOfferNotification(
  samplePromo?: PromotionNotification
): Promise<boolean> {
  if (samplePromo) {
    return showMobileOfferNotification({
      ...samplePromo,
      id: `test-${Date.now()}`,
    });
  }
  return showMobileOfferNotification({
    id: `welcome-${Date.now()}`,
    discountLabel: 'عروض سند',
    title: 'تم تفعيل تنبيهات العروض والخصومات على هاتفك',
    message: 'ستصلك الآن إشعارات فورية على الموبايل فور نزول أي عرض أو خصم جديد في متجر سند.',
    category: 'all',
    productId: '',
  });
}

export async function requestMobileNotificationPermission(
  samplePromo?: PromotionNotification
): Promise<{ granted: boolean; statusText: string; permission: MobileNotificationPermission }> {
  if (typeof window === 'undefined') {
    return {
      granted: false,
      statusText: 'التنبيهات غير متاحة في هذه البيئة.',
      permission: 'unsupported',
    };
  }

  // iOS Safari requires adding the PWA to Home Screen first before Notification API becomes available
  if (isIOSDevice() && !isRunningAsInstalledPWA() && !('Notification' in window)) {
    return {
      granted: false,
      statusText:
        'على أجهزة الآيفون والآيباد: اضغط «مشاركة» ثم «إضافة إلى الشاشة الرئيسية» لتثبيت التطبيق، ثم افتحه من الشاشة الرئيسية وفعّل التنبيهات.',
      permission: 'unsupported',
    };
  }

  if (!('Notification' in window)) {
    return {
      granted: false,
      statusText:
        'المتصفح الحالي لا يدعم إشعارات الجهاز؛ يمكنك تثبيت التطبيق من متصفح Chrome أو Safari لتصلك التنبيهات على الموبايل.',
      permission: 'unsupported',
    };
  }

  try {
    const perm = await Notification.requestPermission();
    if (perm === 'granted') {
      await registerBackgroundNotificationSync();
      await sendTestMobileOfferNotification(samplePromo);
      return {
        granted: true,
        statusText:
          'تم تفعيل إشعارات الموبايل الخارجية والعمل في الخلفية بنجاح — ستصلك العروض والتنبيهات حتى عند إغلاق التطبيق، وتم إرسال إشعار تجريبي الآن.',
        permission: 'granted',
      };
    }

    if (perm === 'denied') {
      return {
        granted: false,
        statusText:
          'تم حظر الإشعارات من المتصفح. لتفعيلها: افتح إعدادات الموقع في المتصفح ← الإشعارات ← سماح (Allow).',
        permission: 'denied',
      };
    }

    return {
      granted: false,
      statusText: 'لم يتم تأكيد إذن الإشعارات بعد. اضغط «سماح» عند ظهور نافذة الموبايل.',
      permission: 'default',
    };
  } catch {
    return {
      granted: false,
      statusText:
        'تعذر طلب الإذن من نافذة المعاينة المدمجة — افتح الموقع في المتصفح أو التطبيق المثبّت لتفعيل إشعارات الموبايل.',
      permission: getNotificationPermissionState(),
    };
  }
}

/**
 * Displays a native OS / PWA push notification for a Smart Restock Reminder.
 */
export async function showRestockReminderNotification(reminder: {
  productId: string;
  productName: string;
  category: string;
  intervalDays: number;
  isTest?: boolean;
}): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return false;
  }
  if (Notification.permission !== 'granted') {
    return false;
  }
  if (!reminder.isTest && !isNotificationCategoryEnabled('restock')) {
    return false;
  }

  const title = reminder.isTest
    ? `سند · تجربة تذكير إعادة الطلب`
    : `سند · حان وقت إعادة طلب ${reminder.productName}`;

  const body = reminder.isTest
    ? `سيصلك هذا التنبيه تلقائياً بعد ${reminder.intervalDays} يوماً لتذكيرك بإعادة طلب «${reminder.productName}» قبل نفاده.`
    : `مرّت ${reminder.intervalDays} يوماً — قد يكون مخزونك من «${reminder.productName}» قارب على النفاد. اضغط لإعادة طلبه بسهولة.`;

  const options: ExtendedNotificationOptions = {
    body,
    icon: '/pwa-192x192-v2.png',
    badge: '/pwa-192x192-v2.png',
    dir: 'rtl',
    lang: 'ar',
    tag: reminder.isTest
      ? `sanad-restock-test-${reminder.productId}-${Date.now()}`
      : `sanad-restock-${reminder.productId}`,
    renotify: true,
    vibrate: [160, 70, 160],
    data: {
      notificationType: 'restock',
      productId: reminder.productId,
      category: reminder.category || 'all',
      url: `/#/product/${reminder.productId}`,
    },
  };

  return dispatchBrowserNotification(title, options, `#/product/${reminder.productId}`);
}

/**
 * Requests OS/browser notification permission specifically when enabling a Smart Restock Reminder.
 */
export async function requestRestockNotificationPermission(): Promise<{
  granted: boolean;
  statusText: string;
  permission: MobileNotificationPermission;
}> {
  if (typeof window === 'undefined') {
    return {
      granted: false,
      statusText: 'التنبيهات غير متاحة في هذه البيئة.',
      permission: 'unsupported',
    };
  }

  if (isIOSDevice() && !isRunningAsInstalledPWA() && !('Notification' in window)) {
    return {
      granted: false,
      statusText:
        'تم حفظ التذكير. لتلقي إشعارات الموبايل على الآيفون: أضف «سند» إلى الشاشة الرئيسية ثم افتحه وفعّل التنبيهات.',
      permission: 'unsupported',
    };
  }

  if (!('Notification' in window)) {
    return {
      granted: false,
      statusText:
        'تم حفظ جدول التذكير في حسابك، وسيظهر لك داخل التطبيق عند حلول موعده.',
      permission: 'unsupported',
    };
  }

  if (Notification.permission === 'granted') {
    return {
      granted: true,
      statusText: 'إشعارات الجهاز مفعّلة — سيصلك تنبيه فوري عند حلول الموعد.',
      permission: 'granted',
    };
  }

  if (Notification.permission === 'denied') {
    return {
      granted: false,
      statusText:
        'تم حفظ التذكير، لكن إشعارات المتصفح محظورة حالياً. يمكنك السماح بها من إعدادات الموقع في المتصفح.',
      permission: 'denied',
    };
  }

  try {
    const perm = await Notification.requestPermission();
    if (perm === 'granted') {
      return {
        granted: true,
        statusText: 'تم تفعيل إشعارات التذكير الذكي على جهازك بنجاح.',
        permission: 'granted',
      };
    }
    if (perm === 'denied') {
      return {
        granted: false,
        statusText:
          'تم حفظ التذكير داخل التطبيق. لتفعيل إشعارات الموبايل اسمح بالإشعارات من إعدادات المتصفح.',
        permission: 'denied',
      };
    }
    return {
      granted: false,
      statusText: 'تم حفظ التذكير. يمكنك تأكيد إذن الإشعارات لاحقاً لتصلك على الجهاز.',
      permission: 'default',
    };
  } catch {
    return {
      granted: false,
      statusText:
        'تم حفظ التذكير داخل حسابك — افتح المتجر في المتصفح أو التطبيق المثبّت لتفعيل إشعارات الجهاز.',
      permission: getNotificationPermissionState(),
    };
  }
}

const ORDER_STATUS_PUSH_MESSAGES: Record<OrderStatus, (orderNum: string) => { title: string; body: string }> = {
  pending: (orderNum) => ({
    title: `سند · طلبك ${orderNum} قيد المراجعة`,
    body: 'تم تسجيل طلبك وجاري مراجعته من قِبل فريق متجر سند.',
  }),
  confirmed: (orderNum) => ({
    title: `سند · تم استلام طلبك ${orderNum}`,
    body: 'تم تأكيد واستلام طلبك بنجاح وسيبدأ تجهيزه قريباً.',
  }),
  preparing: (orderNum) => ({
    title: `سند · جاري تجهيز طلبك ${orderNum}`,
    body: 'يعمل فريقنا الآن على تجهيز وتغليف منتجات طلبك بعناية.',
  }),
  out_for_delivery: (orderNum) => ({
    title: `سند · المندوب في الطريق — طلب ${orderNum}`,
    body: 'طلبك الآن مع مندوب التوصيل وفي طريقه إلى عنوانك. اضغط لتتبع الطلب.',
  }),
  delivered: (orderNum) => ({
    title: `سند · تم توصيل طلبك ${orderNum} بنجاح`,
    body: 'تم تسليم طلبك بنجاح. شكراً لتسوقك عبر متجر شركة سند!',
  }),
  cancelled: (orderNum) => ({
    title: `سند · تحديث حول الطلب ${orderNum}`,
    body: 'تم إلغاء الطلب. يمكنك مراجعة تفاصيل طلباتك أو التواصل مع خدمة العملاء.',
  }),
};

/**
 * Displays a native OS / PWA push notification when a customer's order status changes.
 */
export async function showOrderStatusNotification(
  order: Pick<Order, 'id' | 'orderNumber' | 'status'>
): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return false;
  }
  if (Notification.permission !== 'granted') {
    return false;
  }
  if (!isNotificationCategoryEnabled('orders')) {
    return false;
  }

  const copyBuilder = ORDER_STATUS_PUSH_MESSAGES[order.status];
  const { title, body } = copyBuilder
    ? copyBuilder(order.orderNumber)
    : {
        title: `سند · تحديث حالة الطلب ${order.orderNumber}`,
        body: `أصبحت حالة طلبك الآن: ${ORDER_STATUS_META[order.status]?.label ?? order.status}`,
      };

  const options: ExtendedNotificationOptions = {
    body,
    icon: '/pwa-192x192-v2.png',
    badge: '/pwa-192x192-v2.png',
    dir: 'rtl',
    lang: 'ar',
    tag: `sanad-order-${order.id}-${order.status}`,
    renotify: true,
    vibrate: [180, 70, 180],
    data: {
      notificationType: 'order_status',
      orderId: order.id,
      orderNumber: order.orderNumber,
      url: '/#/track',
    },
  };

  return dispatchBrowserNotification(title, options, '#/track');
}

/**
 * Displays a native OS / PWA push notification reminding the user to complete
 * their purchase when products have remained in the shopping cart for > 24 hours.
 */
export async function showAbandonedCartNotification(payload: {
  itemCount: number;
  firstProductName: string;
  totalFormatted: string;
  durationLabel?: string;
  isTest?: boolean;
}): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return false;
  }
  if (Notification.permission !== 'granted') {
    return false;
  }
  if (!payload.isTest && !isNotificationCategoryEnabled('abandonedCart')) {
    return false;
  }

  const itemsText =
    payload.itemCount === 1
      ? 'منتج واحد'
      : payload.itemCount === 2
        ? 'منتجين'
        : `${payload.itemCount} منتجات`;

  const title = payload.isTest
    ? 'سند · تجربة تذكير سلة التسوق (24 ساعة)'
    : 'سند · سلة التسوق بانتظارك!';

  const body = payload.isTest
    ? `لديك ${itemsText} في السلة (منها «${payload.firstProductName}» — الإجمالي ${payload.totalFormatted}). سيصلك هذا التذكير تلقائياً بعد مرور 24 ساعة لتشجيعك على إكمال الطلب.`
    : `تركت ${itemsText} في سلتك ${
        payload.durationLabel || 'لأكثر من 24 ساعة'
      } (منها «${payload.firstProductName}» — الإجمالي ${
        payload.totalFormatted
      }). اضغط لإكمال عملية الشراء بسهولة!`;

  const options: ExtendedNotificationOptions = {
    body,
    icon: '/pwa-192x192-v2.png',
    badge: '/pwa-192x192-v2.png',
    dir: 'rtl',
    lang: 'ar',
    tag: payload.isTest ? `sanad-abandoned-cart-test-${Date.now()}` : 'sanad-abandoned-cart-24h',
    renotify: true,
    vibrate: [180, 80, 180],
    data: {
      notificationType: 'abandoned_cart',
      url: '/#/cart',
    },
  };

  return dispatchBrowserNotification(title, options, '#/cart');
}

export interface SavedWelcomeNotification {
  uid: string;
  userName: string;
  message: string;
  sentAtMs: number;
  read: boolean;
  toastShown?: boolean;
}

export interface OrderStatusNotificationItem {
  id: string;
  orderId: string;
  orderNumber: string;
  status: OrderStatus;
  statusLabel: string;
  message: string;
  timestampMs: number;
  read: boolean;
}

const WELCOME_NOTIF_PREFIX = 'sanad_welcome_notified_v1_';
const ORDER_ALERTS_PREFIX = 'sanad_order_status_alerts_v1_';

export function buildWelcomeMessage(userName?: string | null): {
  cleanName: string;
  title: string;
  body: string;
} {
  const raw = (userName || '').trim();
  const cleanName = raw.length >= 2 ? raw : 'عزيزنا العميل';
  return {
    cleanName,
    title: 'سند · أهلاً بك في متجر سند',
    body: `مرحباً بك يا ${cleanName} في متجر سند.. سندك الحقيقي`,
  };
}

export function getSavedWelcomeNotification(uid: string | null): SavedWelcomeNotification | null {
  if (!uid || typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(`${WELCOME_NOTIF_PREFIX}${uid}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return null;
    const obj = parsed as Record<string, unknown>;
    if (typeof obj.userName !== 'string' || typeof obj.message !== 'string') return null;
    return {
      uid,
      userName: obj.userName,
      message: obj.message,
      sentAtMs: typeof obj.sentAtMs === 'number' ? obj.sentAtMs : Date.now(),
      read: Boolean(obj.read),
      toastShown: Boolean(obj.toastShown),
    };
  } catch {
    return null;
  }
}

export function hasReceivedWelcomeNotification(uid: string | null): boolean {
  return getSavedWelcomeNotification(uid) !== null;
}

export function saveWelcomeNotificationRecord(record: SavedWelcomeNotification): void {
  if (!record.uid || typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(`${WELCOME_NOTIF_PREFIX}${record.uid}`, JSON.stringify(record));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadOrderStatusAlerts(uid: string | null): OrderStatusNotificationItem[] {
  if (!uid || typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(`${ORDER_ALERTS_PREFIX}${uid}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is OrderStatusNotificationItem =>
          Boolean(item) &&
          typeof item === 'object' &&
          typeof (item as OrderStatusNotificationItem).id === 'string' &&
          typeof (item as OrderStatusNotificationItem).orderNumber === 'string'
      )
      .slice(0, 15);
  } catch {
    return [];
  }
}

export function saveOrderStatusAlerts(
  uid: string | null,
  alerts: OrderStatusNotificationItem[]
): void {
  if (!uid || typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(`${ORDER_ALERTS_PREFIX}${uid}`, JSON.stringify(alerts.slice(0, 15)));
  } catch {
    // Ignore storage quota errors
  }
}

export function buildOrderStatusAlertMessage(orderNumber: string, status: OrderStatus): string {
  const builder = ORDER_STATUS_PUSH_MESSAGES[status];
  if (builder) {
    return builder(orderNumber).body;
  }
  return `تغيّرت حالة طلبك #${orderNumber} الآن إلى: ${ORDER_STATUS_META[status]?.label ?? status}`;
}

/**
 * Sends a personalized native mobile/OS welcome notification on first-time login
 * or account creation: "مرحباً بك يا {الاسم} في متجر سند.. سندك الحقيقي".
 */
export async function showWelcomeAccountNotification(
  userName?: string | null,
  options?: { requestPermissionIfDefault?: boolean }
): Promise<{
  shownNative: boolean;
  cleanName: string;
  title: string;
  body: string;
  permission: MobileNotificationPermission;
}> {
  const { cleanName, title, body } = buildWelcomeMessage(userName);

  if (typeof window === 'undefined' || !('Notification' in window)) {
    return { shownNative: false, cleanName, title, body, permission: 'unsupported' };
  }

  let perm: NotificationPermission = Notification.permission;
  if (perm === 'default' && options?.requestPermissionIfDefault) {
    try {
      perm = await Notification.requestPermission();
    } catch {
      perm = Notification.permission;
    }
  }

  if (perm !== 'granted') {
    return { shownNative: false, cleanName, title, body, permission: perm };
  }

  const notifOptions: ExtendedNotificationOptions = {
    body,
    icon: '/pwa-192x192-v2.png',
    badge: '/pwa-192x192-v2.png',
    dir: 'rtl',
    lang: 'ar',
    tag: 'sanad-welcome-first-login',
    renotify: true,
    vibrate: [160, 70, 160],
    data: {
      notificationType: 'welcome',
      url: '/',
    },
  };

  const shownNative = await dispatchBrowserNotification(title, notifOptions);
  return { shownNative, cleanName, title, body, permission: perm };
}

/**
 * Requests OS/browser notification permission specifically for live order tracking updates.
 */
export async function requestOrderTrackingNotificationPermission(): Promise<{
  granted: boolean;
  statusText: string;
  permission: MobileNotificationPermission;
}> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return {
      granted: false,
      statusText:
        'إشعارات تتبع الطلب مفعّلة داخل التطبيق؛ يمكنك تثبيت التطبيق على الهاتف لتصلك أيضاً في شريط إشعارات الموبايل.',
      permission: 'unsupported',
    };
  }

  if (Notification.permission === 'granted') {
    return {
      granted: true,
      statusText: 'تنبيهات تغيّر حالة الطلب مفعّلة على موبايلك — سيصلك إشعار فوري بكل تحديث.',
      permission: 'granted',
    };
  }

  if (Notification.permission === 'denied') {
    return {
      granted: false,
      statusText:
        'إشعارات المتصفح محظورة حالياً. لتفعيلها افتح إعدادات الموقع في المتصفح ← الإشعارات ← سماح (Allow).',
      permission: 'denied',
    };
  }

  try {
    const perm = await Notification.requestPermission();
    if (perm === 'granted') {
      return {
        granted: true,
        statusText: 'تم تفعيل تنبيهات تغيّر حالة الطلب على موبايلك بنجاح!',
        permission: 'granted',
      };
    }
    return {
      granted: false,
      statusText: 'لم يتم تفعيل إشعارات الجهاز بعد، لكن ستصلك التحديثات دائماً داخل أيقونة التنبيهات.',
      permission: perm,
    };
  } catch {
    return {
      granted: false,
      statusText: 'افتح التطبيق في المتصفح لتفعيل إشعارات شاشة الموبايل لتتبع الطلبات.',
      permission: getNotificationPermissionState(),
    };
  }
}

export interface GameyaStatusNotificationItem {
  id: string;
  subscriptionId: string;
  subscriptionNumber: string;
  status: GameyaStatus;
  statusLabel: string;
  message: string;
  timestampMs: number;
  read: boolean;
}

const GAMEYA_ALERTS_PREFIX = 'sanad_gameya_status_alerts_v1_';

export function loadGameyaStatusAlerts(uid: string | null): GameyaStatusNotificationItem[] {
  if (!uid || typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(`${GAMEYA_ALERTS_PREFIX}${uid}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is GameyaStatusNotificationItem =>
          Boolean(item) &&
          typeof item === 'object' &&
          typeof (item as GameyaStatusNotificationItem).id === 'string' &&
          typeof (item as GameyaStatusNotificationItem).subscriptionNumber === 'string'
      )
      .slice(0, 15);
  } catch {
    return [];
  }
}

export function saveGameyaStatusAlerts(
  uid: string | null,
  alerts: GameyaStatusNotificationItem[]
): void {
  if (!uid || typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(`${GAMEYA_ALERTS_PREFIX}${uid}`, JSON.stringify(alerts.slice(0, 15)));
  } catch {
    // Ignore storage quota errors
  }
}

export function buildGameyaStatusAlertMessage(
  sub: Pick<
    GameyaSubscription,
    | 'fullName'
    | 'subscriptionNumber'
    | 'status'
    | 'shareAmount'
    | 'totalPayout'
    | 'payoutMonthLabel'
    | 'preferredPayoutDay'
    | 'vodafoneCashNumber'
    | 'gameyaGroupName'
  >
): string {
  const groupText = sub.gameyaGroupName?.trim()
    ? ` ضمن «${sub.gameyaGroupName.trim()}»`
    : '';
  if (sub.status === 'approved') {
    return `تهانينا يا ${sub.fullName}! تمت الموافقة على دخولك «سند جمعية»${groupText} (#${sub.subscriptionNumber}) بسهم ${sub.shareAmount.toLocaleString('ar-EG')} ج.م، وميعاد القبض ${sub.payoutMonthLabel} (يوم ${sub.preferredPayoutDay}).`;
  }
  if (sub.status === 'paid_out') {
    return `تم تحويل مبلغ الجمعية (${sub.totalPayout.toLocaleString('ar-EG')} ج.م) على محفظة فودافون كاش ${sub.vodafoneCashNumber} بنجاح.`;
  }
  if (sub.status === 'cancelled') {
    return `تم إلغاء أو عدم اعتماد طلب اشتراكك في «سند جمعية» (#${sub.subscriptionNumber}). يمكنك التواصل مع المشرفين لأي استفسار.`;
  }
  return `طلب اشتراكك في «سند جمعية» (#${sub.subscriptionNumber}) الآن: ${GAMEYA_STATUS_META[sub.status]?.label ?? sub.status}`;
}

/**
 * Displays a native OS / PWA push notification to Site Owner and Supervisors
 * whenever a customer submits a new Sanad Gameya subscription requiring approval.
 */
export async function showNewGameyaRequestNotification(
  sub: Pick<
    GameyaSubscription,
    | 'id'
    | 'subscriptionNumber'
    | 'fullName'
    | 'companyName'
    | 'shareAmount'
    | 'payoutMonthLabel'
    | 'preferredPayoutDay'
    | 'vodafoneCashNumber'
  >
): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return false;
  }
  if (Notification.permission !== 'granted') {
    return false;
  }

  const title = `سند جمعية · طلب اشتراك جديد (#${sub.subscriptionNumber})`;
  const body = `اشترك ${sub.fullName} (${sub.companyName}) بسهم ${sub.shareAmount.toLocaleString(
    'ar-EG'
  )} ج.م · القبض: ${sub.payoutMonthLabel} (يوم ${sub.preferredPayoutDay}) · فودافون كاش: ${
    sub.vodafoneCashNumber
  }. اضغط للمراجعة والموافقة.`;

  const options: ExtendedNotificationOptions = {
    body,
    icon: '/pwa-192x192-v2.png',
    badge: '/pwa-192x192-v2.png',
    dir: 'rtl',
    lang: 'ar',
    tag: `sanad-gameya-req-${sub.id}`,
    renotify: true,
    vibrate: [200, 80, 200],
    data: {
      notificationType: 'gameya_request',
      url: '/#/gameya',
    },
  };

  return dispatchBrowserNotification(title, options, '#/gameya');
}

/**
 * Displays a native OS / PWA push notification to a customer when the Site Owner
 * or a Supervisor approves or updates their Sanad Gameya subscription status.
 */
export async function showGameyaStatusUpdateNotification(
  sub: Pick<
    GameyaSubscription,
    | 'id'
    | 'subscriptionNumber'
    | 'fullName'
    | 'status'
    | 'shareAmount'
    | 'totalPayout'
    | 'payoutMonthLabel'
    | 'preferredPayoutDay'
    | 'vodafoneCashNumber'
  >
): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return false;
  }
  if (Notification.permission !== 'granted') {
    return false;
  }
  if (!isNotificationCategoryEnabled('gameya')) {
    return false;
  }

  const title =
    sub.status === 'approved'
      ? `سند جمعية · تمت الموافقة على دخولك الجمعية!`
      : sub.status === 'paid_out'
        ? `سند جمعية · تم تحويل مبلغ الجمعية على فودافون كاش`
        : `سند جمعية · تحديث حالة الاشتراك #${sub.subscriptionNumber}`;

  const body = buildGameyaStatusAlertMessage(sub);

  const options: ExtendedNotificationOptions = {
    body,
    icon: '/pwa-192x192-v2.png',
    badge: '/pwa-192x192-v2.png',
    dir: 'rtl',
    lang: 'ar',
    tag: `sanad-gameya-status-${sub.id}-${sub.status}`,
    renotify: true,
    vibrate: [180, 70, 180],
    data: {
      notificationType: 'gameya_status',
      url: '/#/gameya',
    },
  };

  return dispatchBrowserNotification(title, options, '#/gameya');
}

export interface VerificationStatusNotificationItem {
  id: string;
  userId: string;
  status: EmployeeVerificationStatus;
  statusLabel: string;
  message: string;
  timestampMs: number;
  read: boolean;
}

const VERIFICATION_ALERTS_PREFIX = 'sanad_verification_status_alerts_v1_';

export function loadVerificationStatusAlerts(
  uid: string | null
): VerificationStatusNotificationItem[] {
  if (!uid || typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(`${VERIFICATION_ALERTS_PREFIX}${uid}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is VerificationStatusNotificationItem =>
          Boolean(item) &&
          typeof item === 'object' &&
          typeof (item as VerificationStatusNotificationItem).id === 'string' &&
          typeof (item as VerificationStatusNotificationItem).message === 'string'
      )
      .slice(0, 10);
  } catch {
    return [];
  }
}

export function saveVerificationStatusAlerts(
  uid: string | null,
  alerts: VerificationStatusNotificationItem[]
): void {
  if (!uid || typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      `${VERIFICATION_ALERTS_PREFIX}${uid}`,
      JSON.stringify(alerts.slice(0, 10))
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function buildVerificationStatusAlertMessage(
  v: Pick<EmployeeVerification, 'fullName' | 'status' | 'rejectionReason'>
): string {
  if (v.status === 'verified') {
    return `تهانينا يا ${v.fullName}! تمت الموافقة وتنزيل الرصيد لحسابك في شركة سند، ويمكنك الآن الاستفادة من الدفع عند المرتب والتقسيط وسند جمعية.`;
  }
  if (v.status === 'rejected') {
    const reasonText = v.rejectionReason?.trim()
      ? ` السبب: ${v.rejectionReason.trim()}.`
      : '';
    return `لم يتم قبول طلب توثيق حسابك حالياً.${reasonText} يمكنك مراجعة الصور وإعادة التصوير من صفحة «حسابي».`;
  }
  if (v.status === 'suspended') {
    const reasonText = v.rejectionReason?.trim()
      ? ` (${v.rejectionReason.trim()})`
      : '';
    return `تم تعليق عملية توثيق وتنزيل الرصيد لحسابك مؤقتاً وإحالتها إلى صاحب الموقع للبتّ في أمرها${reasonText}. سيصلك إشعار فور صدور القرار النهائي.`;
  }
  return `حالة توثيق حسابك الآن: ${EMPLOYEE_VERIFICATION_META[v.status]?.label ?? v.status}`;
}

export async function showNewVerificationRequestNotification(
  v: Pick<EmployeeVerification, 'id' | 'fullName' | 'companyName' | 'employeeCode' | 'phone'>
): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return false;
  }
  if (Notification.permission !== 'granted') {
    return false;
  }

  const title = 'سند · طلب توثيق حساب موظف جديد';
  const body = `قدّم ${v.fullName} (${v.companyName} · كود ${v.employeeCode}) طلب توثيق بالبطاقة الشخصية وكارنيه العمل. اضغط للمراجعة والتفعيل.`;

  const options: ExtendedNotificationOptions = {
    body,
    icon: '/pwa-192x192-v2.png',
    badge: '/pwa-192x192-v2.png',
    dir: 'rtl',
    lang: 'ar',
    tag: `sanad-verify-req-${v.id}`,
    renotify: true,
    vibrate: [200, 80, 200],
    data: {
      notificationType: 'verification_request',
      url: '/#/supervisor',
    },
  };

  return dispatchBrowserNotification(title, options, '#/supervisor');
}

export async function showVerificationStatusUpdateNotification(
  v: Pick<EmployeeVerification, 'id' | 'fullName' | 'status' | 'rejectionReason'>
): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return false;
  }
  if (Notification.permission !== 'granted') {
    return false;
  }

  const title =
    v.status === 'verified'
      ? 'سند · تم توثيق حسابك بنجاح ✓'
      : v.status === 'rejected'
        ? 'سند · يرجى تحديث مستندات التوثيق'
        : 'سند · تحديث حالة توثيق الحساب';

  const body = buildVerificationStatusAlertMessage(v);

  const options: ExtendedNotificationOptions = {
    body,
    icon: '/pwa-192x192-v2.png',
    badge: '/pwa-192x192-v2.png',
    dir: 'rtl',
    lang: 'ar',
    tag: `sanad-verify-status-${v.id}-${v.status}`,
    renotify: true,
    vibrate: [180, 70, 180],
    data: {
      notificationType: 'verification_status',
      url: '/#/auth',
    },
  };

  return dispatchBrowserNotification(title, options, '#/auth');
}

export async function showEscalatedVerificationToOwnerNotification(
  v: Pick<EmployeeVerification, 'id' | 'fullName' | 'companyName' | 'rejectionReason'>
): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return false;
  }
  if (Notification.permission !== 'granted') {
    return false;
  }

  const title = 'سند · عملية عميل معلّقة محالة إليك للبتّ فيها';
  const reasonText = v.rejectionReason?.trim() ? ` · السبب: ${v.rejectionReason.trim()}` : '';
  const body = `قام أحد المشرفين بتعليق عملية العميل ${v.fullName} (${v.companyName})${reasonText}. اضغط للمراجعة واتخاذ القرار النهائي.`;

  const options: ExtendedNotificationOptions = {
    body,
    icon: '/pwa-192x192-v2.png',
    badge: '/pwa-192x192-v2.png',
    dir: 'rtl',
    lang: 'ar',
    tag: `sanad-verify-escalated-${v.id}`,
    renotify: true,
    vibrate: [220, 80, 220],
    data: {
      notificationType: 'verification_escalated_owner',
      url: '/#/owner',
    },
  };

  return dispatchBrowserNotification(title, options, '#/owner');
}

/**
 * Plays a gentle, crisp dual-tone chime for supervisors & site owner when a live operation arrives.
 * Safely no-ops if Web Audio API is unsupported or blocked by autoplay policy.
 */
export function playAdminAlertChime(): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const playTone = (freq: number, startOffset: number, duration: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + startOffset);
      gain.gain.setValueAtTime(0.0001, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(0.08, now + startOffset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + duration + 0.02);
    };

    playTone(784, 0, 0.16);
    playTone(1046.5, 0.14, 0.24);
    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 600);
  } catch {
    // Ignore autoplay restrictions
  }
}

export async function showNewOrderSupervisorNotification(
  order: Pick<Order, 'id' | 'orderNumber' | 'customerName' | 'companyName' | 'finalTotal' | 'items'>
): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return false;
  }
  if (Notification.permission !== 'granted') {
    return false;
  }

  const firstItem = order.items[0]?.name ?? 'منتجات';
  const extraCount = order.items.length > 1 ? ` و${order.items.length - 1} أصناف أخرى` : '';
  const totalFormatted = Math.round(order.finalTotal).toLocaleString('ar-EG');

  const title = `سند · طلب منتج جديد #${order.orderNumber}`;
  const body = `طلب العميل ${order.customerName} (${order.companyName}): ${firstItem}${extraCount} — الإجمالي ${totalFormatted} ج.م. اضغط لمتابعة الطلب.`;

  const options: ExtendedNotificationOptions = {
    body,
    icon: '/pwa-192x192-v2.png',
    badge: '/pwa-192x192-v2.png',
    dir: 'rtl',
    lang: 'ar',
    tag: `sanad-supervisor-order-${order.id}`,
    renotify: true,
    vibrate: [200, 80, 200],
    data: {
      notificationType: 'supervisor_new_order',
      url: '/#/supervisor',
    },
  };

  return dispatchBrowserNotification(title, options, '#/supervisor');
}

export async function showNewMerchantRequestNotification(
  merchant: Pick<Merchant, 'id' | 'shopName' | 'ownerName' | 'merchantType'>
): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return false;
  }
  if (Notification.permission !== 'granted') {
    return false;
  }

  const kindLabel =
    merchant.merchantType === 'restaurant'
      ? 'مطعم'
      : merchant.merchantType === 'cafe'
        ? 'كافيه'
        : 'تاجر / متجر';

  const title = `سند · طلب انضمام ${kindLabel} جديد`;
  const body = `قدّم «${merchant.shopName}» (${merchant.ownerName}) طلب اعتماد للانضمام إلى شركاء سند. اضغط للمراجعة والموافقة.`;

  const options: ExtendedNotificationOptions = {
    body,
    icon: '/pwa-192x192-v2.png',
    badge: '/pwa-192x192-v2.png',
    dir: 'rtl',
    lang: 'ar',
    tag: `sanad-supervisor-merchant-${merchant.id}`,
    renotify: true,
    vibrate: [180, 70, 180],
    data: {
      notificationType: 'supervisor_new_merchant',
      url: '/#/merchant',
    },
  };

  return dispatchBrowserNotification(title, options, '#/merchant');
}

export async function showNewSupportThreadNotification(
  thread: Pick<SupportThread, 'id' | 'customerName' | 'lastMessage'>
): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return false;
  }
  if (Notification.permission !== 'granted') {
    return false;
  }

  const title = `سند · رسالة جديدة من العميل ${thread.customerName}`;
  const body = thread.lastMessage?.trim()
    ? thread.lastMessage.trim().slice(0, 160)
    : 'أرسل العميل استفساراً جديداً في خدمة العملاء.';

  const options: ExtendedNotificationOptions = {
    body,
    icon: '/pwa-192x192-v2.png',
    badge: '/pwa-192x192-v2.png',
    dir: 'rtl',
    lang: 'ar',
    tag: `sanad-supervisor-support-${thread.id}`,
    renotify: true,
    vibrate: [160, 60, 160],
    data: {
      notificationType: 'supervisor_new_support',
      url: '/#/supervisor',
    },
  };

  return dispatchBrowserNotification(title, options, '#/supervisor');
}

/**
 * Syncs the native home-screen app icon badge count on installed PWAs (Android / iOS 16.4+ / Desktop).
 */
export function syncAppIconBadge(unreadCount: number): void {
  if (typeof navigator === 'undefined') return;
  const nav = navigator as NavigatorWithBadge;
  try {
    if (unreadCount > 0 && typeof nav.setAppBadge === 'function') {
      void nav.setAppBadge(unreadCount);
    } else if (unreadCount <= 0 && typeof nav.clearAppBadge === 'function') {
      void nav.clearAppBadge();
    }
  } catch {
    // Ignore unsupported badge environments
  }
}

/**
 * Triggers a native mobile/desktop push notification for an approved merchant
 * the instant a customer places an order containing one or more of their products.
 */
export async function showMerchantNewOrderNotification(
  merchantOrder: MerchantOrder
): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return false;
  }
  if (Notification.permission !== 'granted') {
    return false;
  }

  const formattedCost = `${Math.round(merchantOrder.merchantCostTotal).toLocaleString('ar-EG')} ج.م`;
  const firstItem = merchantOrder.items[0]?.name || 'منتج';
  const extraCount = merchantOrder.items.length > 1 ? ` و+${merchantOrder.items.length - 1} أصناف` : '';
  const title = `طلب جديد لمتجر ${merchantOrder.merchantShopName} — ${merchantOrder.orderNumber}`;
  const body = `تم سحب (${merchantOrder.totalUnits} قطعة): ${firstItem}${extraCount} · التكلفة المستحقة لك: ${formattedCost}`;

  const options: ExtendedNotificationOptions = {
    body,
    icon: '/pwa-192x192-v2.png',
    badge: '/pwa-192x192-v2.png',
    dir: 'rtl',
    lang: 'ar',
    tag: `sanad-merchant-order-${merchantOrder.id}`,
    renotify: true,
    vibrate: [220, 90, 220, 90, 260],
    data: {
      notificationType: 'merchant_new_order',
      merchantOrderId: merchantOrder.id,
      url: '/#/merchant',
    },
  };

  return dispatchBrowserNotification(title, options, '#/merchant');
}

/**
 * Triggers a native mobile/desktop push notification for an assigned delivery courier
 * with the order number, customer address, and exact merchant/store pickup names.
 */
export async function showCourierAssignedOrderNotification(
  order: Order,
  pickupMerchantsSummary: string
): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return false;
  }
  if (Notification.permission !== 'granted') {
    return false;
  }

  const codNote =
    order.paymentMethod === 'cod'
      ? `تحصيل كاش: ${Math.round(order.finalTotal).toLocaleString('ar-EG')} ج.م`
      : 'دفع آجل/مرتب (بدون كاش)';
  const title = `🚚 طلب توصيل جديد ${order.orderNumber} — سند`;
  const body = `الاستلام من: ${pickupMerchantsSummary} · العنوان: ${order.detailedAddress} · ${codNote}`;

  const options: ExtendedNotificationOptions = {
    body,
    icon: '/pwa-192x192-v2.png',
    badge: '/pwa-192x192-v2.png',
    dir: 'rtl',
    lang: 'ar',
    tag: `sanad-courier-order-${order.id}`,
    renotify: true,
    vibrate: [240, 80, 240, 80, 300],
    data: {
      notificationType: 'courier_assigned_order',
      orderId: order.id,
      url: '/#/courier',
    },
  };

  return dispatchBrowserNotification(title, options, '#/courier');
}

/**
 * Displays a native OS / PWA push notification to a clinic doctor when a user
 * submits a new appointment booking request for their clinic in Sanad Clinic.
 */
export async function showClinicBookingRequestNotification(
  booking: Pick<
    ClinicBooking,
    'id' | 'bookingNumber' | 'patientName' | 'patientPhone' | 'visitType' | 'preferredDate'
  >
): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return false;
  }
  if (Notification.permission !== 'granted') {
    return false;
  }

  const visitLabel = CLINIC_VISIT_TYPE_LABELS[booking.visitType]?.label ?? 'كشف';
  const title = `سند عيادة · طلب حجز جديد (#${booking.bookingNumber})`;
  const body = `المريض: ${booking.patientName} (${visitLabel}) · التاريخ المطلوب: ${booking.preferredDate} · يرجى تأكيد الحجز وتحديد ميعاد الزيارة.`;

  const options: ExtendedNotificationOptions = {
    body,
    icon: '/pwa-192x192-v2.png',
    badge: '/pwa-192x192-v2.png',
    dir: 'rtl',
    lang: 'ar',
    tag: `sanad-clinic-req-${booking.id}`,
    renotify: true,
    vibrate: [200, 80, 200],
    data: {
      notificationType: 'clinic_booking_request',
      bookingId: booking.id,
      url: '/#/sanad_clinic',
    },
  };

  return dispatchBrowserNotification(title, options, '#/sanad_clinic');
}

/**
 * Displays a native OS / PWA push notification to a patient when the doctor
 * confirms their Sanad Clinic booking and specifies the confirmed visit date & time.
 */
export async function showClinicBookingConfirmedNotification(
  booking: Pick<
    ClinicBooking,
    | 'id'
    | 'bookingNumber'
    | 'doctorName'
    | 'doctorSpecialty'
    | 'visitType'
    | 'preferredDate'
    | 'confirmedVisitDate'
    | 'confirmedVisitTime'
  >
): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return false;
  }
  if (Notification.permission !== 'granted') {
    return false;
  }

  const visitLabel = CLINIC_VISIT_TYPE_LABELS[booking.visitType]?.label ?? 'كشف';
  const dateText = booking.confirmedVisitDate || booking.preferredDate;
  const timeText = booking.confirmedVisitTime ? ` · الساعة: ${booking.confirmedVisitTime}` : '';
  const doctorTitle =
    booking.doctorName.startsWith('د.') || booking.doctorName.startsWith('د/')
      ? booking.doctorName
      : `د. ${booking.doctorName}`;

  const title = `سند عيادة · تم تأكيد حجزك مع ${doctorTitle} ✓`;
  const body = `رقم الحجز #${booking.bookingNumber} (${visitLabel}) · ميعاد الزيارة: ${dateText}${timeText}`;

  const options: ExtendedNotificationOptions = {
    body,
    icon: '/pwa-192x192-v2.png',
    badge: '/pwa-192x192-v2.png',
    dir: 'rtl',
    lang: 'ar',
    tag: `sanad-clinic-confirmed-${booking.id}`,
    renotify: true,
    vibrate: [180, 70, 220],
    data: {
      notificationType: 'clinic_booking_confirmed',
      bookingId: booking.id,
      url: '/#/sanad_clinic',
    },
  };

  return dispatchBrowserNotification(title, options, '#/sanad_clinic');
}

/**
 * Displays a native OS / PWA push reminder for upcoming monthly salary / installment dues.
 */
export async function showInstallmentDueNotification(payload: {
  monthKey: string;
  monthLabel: string;
  totalDueEgp: number;
  count: number;
}): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return false;
  }
  if (Notification.permission !== 'granted') {
    return false;
  }
  if (!isNotificationCategoryEnabled('orders')) {
    return false;
  }

  const formattedTotal = `${Math.round(payload.totalDueEgp).toLocaleString('ar-EG')} ج.م`;
  const title = `سند · تذكير بمستحقات شهر ${payload.monthLabel}`;
  const body = `لديك ${payload.count === 1 ? 'قسط مستحق واحد' : `${payload.count} أقساط مستحقة`} بإجمالي ${formattedTotal} لخصم المرتب. اضغط لمراجعة جدول الأقساط وتتبع رصيدك المتجدد.`;

  const options: ExtendedNotificationOptions = {
    body,
    icon: '/pwa-192x192-v2.png',
    badge: '/pwa-192x192-v2.png',
    dir: 'rtl',
    lang: 'ar',
    tag: `sanad-installment-due-${payload.monthKey}`,
    renotify: false,
    vibrate: [160, 70, 160],
    data: {
      notificationType: 'installment_due',
      url: '/#/track',
    },
  };

  return dispatchBrowserNotification(title, options, '#/track');
}

/**
 * Checks a customer's active salary/installment3 orders and fires a single monthly
 * dues reminder notification (deduplicated per user & month in localStorage).
 */
export async function checkAndNotifyDueInstallments(
  orders: Order[],
  uid: string | null
): Promise<boolean> {
  if (!uid || typeof window === 'undefined' || orders.length === 0) return false;
  if (getNotificationPermissionState() !== 'granted') return false;
  if (!isNotificationCategoryEnabled('orders')) return false;

  const now = new Date();
  const currentMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const storageKey = `${INSTALLMENT_DUE_NOTIFIED_PREFIX}${uid}`;

  try {
    if (window.localStorage.getItem(storageKey) === currentMonthKey) {
      return false;
    }
  } catch {
    // Ignore storage read errors
  }

  let totalDueEgp = 0;
  let dueCount = 0;

  for (const order of orders) {
    if (order.status === 'cancelled') continue;
    if (order.paymentMethod !== 'salary' && order.paymentMethod !== 'installment3') continue;

    const ts = order.createdAt as { toDate?: () => Date } | undefined;
    const baseDate = ts && typeof ts.toDate === 'function' ? ts.toDate() : null;
    if (!baseDate) continue;

    const paidList = Array.isArray(order.paidInstallments) ? order.paidInstallments : [];

    if (order.paymentMethod === 'salary') {
      if (paidList.includes(1)) continue;
      const dueDate = new Date(baseDate.getFullYear(), baseDate.getMonth() + 1, 1);
      const dueKey = `${dueDate.getFullYear()}-${String(dueDate.getMonth() + 1).padStart(2, '0')}`;
      if (dueKey === currentMonthKey) {
        totalDueEgp += order.finalTotal;
        dueCount += 1;
      }
    } else {
      const split = computeInstallment3Split(order.finalTotal, order.monthlyInstallment);
      for (let m = 1; m <= 3; m++) {
        if (paidList.includes(m)) continue;
        const dueDate = new Date(baseDate.getFullYear(), baseDate.getMonth() + m, 1);
        const dueKey = `${dueDate.getFullYear()}-${String(dueDate.getMonth() + 1).padStart(2, '0')}`;
        if (dueKey === currentMonthKey) {
          totalDueEgp += split[m - 1];
          dueCount += 1;
        }
      }
    }
  }

  if (dueCount === 0 || totalDueEgp <= 0) return false;

  const monthLabel = now.toLocaleDateString('ar-EG', { month: 'long', year: 'numeric' });
  const sent = await showInstallmentDueNotification({
    monthKey: currentMonthKey,
    monthLabel,
    totalDueEgp,
    count: dueCount,
  });

  if (sent) {
    try {
      window.localStorage.setItem(storageKey, currentMonthKey);
    } catch {
      // Ignore storage write errors
    }
  }

  return sent;
}

/**
 * Displays a native OS / PWA push notification to Supervisors & Site Owner
 * the instant a customer submits a new Sanad Water Tanker request.
 */
export async function showNewWaterTankerRequestNotification(
  req: Pick<
    WaterTankerRequest,
    'id' | 'requestNumber' | 'customerName' | 'capacityTons' | 'areaName' | 'customerPhone'
  >
): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;

  const title = `سند عربيات مياه · طلب جديد ${req.capacityTons} طن (#${req.requestNumber})`;
  const body = `طلب ${req.customerName} عربية مياه ${req.capacityTons} طن إلى ${req.areaName} (${req.customerPhone}). اضغط لتحديد السعر وإرساله لأصحاب العربيات المتاحين.`;

  const options: ExtendedNotificationOptions = {
    body,
    icon: '/pwa-192x192-v2.png',
    badge: '/pwa-192x192-v2.png',
    dir: 'rtl',
    lang: 'ar',
    tag: `sanad-water-sup-${req.id}`,
    renotify: true,
    vibrate: [220, 80, 220],
    data: {
      notificationType: 'water_tanker_supervisor',
      url: '/#/sanad-water',
    },
  };

  return dispatchBrowserNotification(title, options, '#/sanad-water');
}

/**
 * Displays a native OS / PWA push notification to approved Water Tanker Owners
 * when the Supervisor dispatches a priced order awaiting acceptance.
 */
export async function showWaterTankerDriverDispatchNotification(
  req: Pick<
    WaterTankerRequest,
    'id' | 'requestNumber' | 'capacityTons' | 'areaName' | 'finalPriceEgp' | 'driverNetEgp'
  >
): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;

  const title = `سند عربيات مياه · طلب متاح ${req.capacityTons} طن (#${req.requestNumber})`;
  const body = `منطقة ${req.areaName} · إجمالي ${req.finalPriceEgp.toLocaleString('ar-EG')} ج.م · صافيك (92%): ${req.driverNetEgp.toLocaleString('ar-EG')} ج.م. افتح بوابة صاحب العربية لقبول الطلب الآن.`;

  const options: ExtendedNotificationOptions = {
    body,
    icon: '/pwa-192x192-v2.png',
    badge: '/pwa-192x192-v2.png',
    dir: 'rtl',
    lang: 'ar',
    tag: `sanad-water-drv-${req.id}`,
    renotify: true,
    vibrate: [200, 70, 200],
    data: {
      notificationType: 'water_tanker_driver',
      url: '/#/sanad-water-driver',
    },
  };

  return dispatchBrowserNotification(title, options, '#/sanad-water-driver');
}

/**
 * Displays a native OS / PWA push notification to the Customer as soon as a
 * Water Tanker Driver accepts their order or starts heading to their GPS location.
 */
export async function showWaterTankerCustomerReadyNotification(
  req: Pick<
    WaterTankerRequest,
    | 'id'
    | 'requestNumber'
    | 'capacityTons'
    | 'status'
    | 'finalPriceEgp'
    | 'assignedDriverName'
    | 'assignedTruckPlate'
  >
): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;
  if (!isNotificationCategoryEnabled('orders')) return false;

  const isOnTheWay = req.status === 'on_the_way';
  const title = isOnTheWay
    ? `سند عربيات مياه · العربية في الطريق إليك الآن (#${req.requestNumber})`
    : `سند عربيات مياه · العربية جاهزة للوصول إليك (#${req.requestNumber})`;
  const driverText = req.assignedDriverName ? `السائق: ${req.assignedDriverName}` : 'تم تأكيد السائق';
  const plateText = req.assignedTruckPlate ? ` (${req.assignedTruckPlate})` : '';
  const body = `عربية مياه ${req.capacityTons} طن جاهزة للتوصيل · ${driverText}${plateText} · التكلفة النهائية: ${req.finalPriceEgp.toLocaleString('ar-EG')} ج.م.`;

  const options: ExtendedNotificationOptions = {
    body,
    icon: '/pwa-192x192-v2.png',
    badge: '/pwa-192x192-v2.png',
    dir: 'rtl',
    lang: 'ar',
    tag: `sanad-water-cust-${req.id}-${req.status}`,
    renotify: true,
    vibrate: [200, 80, 200],
    data: {
      notificationType: 'water_tanker_customer',
      url: '/#/sanad-water',
    },
  };

  return dispatchBrowserNotification(title, options, '#/sanad-water');
}

/**
 * Plays a gentle, clear two-tone Web Audio proximity chime when the water tanker
 * approaches within the customer's configured distance threshold.
 */
export function playWaterProximityAlertChime(): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const tones = [
      { freq: 659.25, start: 0, dur: 0.14 },
      { freq: 880, start: 0.16, dur: 0.22 },
    ];
    tones.forEach(({ freq, start, dur }) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + start);
      gain.gain.setValueAtTime(0.001, now + start);
      gain.gain.exponentialRampToValueAtTime(0.16, now + start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + start + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + start);
      osc.stop(now + start + dur + 0.02);
    });
    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 600);
  } catch {
    // Ignore Web Audio autoplay restrictions
  }
}

/**
 * Displays a high-priority OS / PWA push notification to the Customer the instant
 * the water tanker enters their configured proximity distance radius.
 */
export async function showWaterTankerApproachingNotification(
  req: Pick<
    WaterTankerRequest,
    | 'id'
    | 'requestNumber'
    | 'capacityTons'
    | 'assignedDriverName'
    | 'assignedTruckPlate'
    | 'areaName'
  >,
  distanceMeters: number,
  etaMin?: number | null
): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;
  if (!isNotificationCategoryEnabled('orders')) return false;

  const distLabel = formatProximityDistanceAr(distanceMeters);
  const etaText = etaMin && etaMin > 0 ? ` · الوصول خلال ~${etaMin} دقيقة` : '';
  const driverText = req.assignedDriverName ? `السائق: ${req.assignedDriverName}` : 'عربية المياه';
  const plateText = req.assignedTruckPlate ? ` (${req.assignedTruckPlate})` : '';

  const title = `عربية المياه اقتربت منك الآن! (${distLabel})`;
  const body = `عربية مياه ${req.capacityTons} طن (#${req.requestNumber}) على بُعد ${distLabel} من موقعك${etaText} · ${driverText}${plateText}. يرجى الاستعداد للاستقبال.`;

  const options: ExtendedNotificationOptions = {
    body,
    icon: '/pwa-192x192-v2.png',
    badge: '/pwa-192x192-v2.png',
    dir: 'rtl',
    lang: 'ar',
    tag: `sanad-water-prox-${req.id}`,
    renotify: true,
    vibrate: [240, 80, 240, 80, 300],
    data: {
      notificationType: 'water_tanker_proximity',
      url: '/#/sanad-water',
    },
  };

  return dispatchBrowserNotification(title, options, '#/sanad-water');
}

/**
 * Displays a native OS / PWA push notification to Supervisors when a seller
 * submits a new car listing for moderation on Sanad Sell Your Car.
 */
export async function showNewCarSaleListingNotification(listing: {
  id: string;
  listingNumber: string;
  brand: string;
  model: string;
  year: number;
  priceEgp: number;
  commissionEgp: number;
}): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;

  const title = `سند بيع عربيتك · سيارة جديدة للمراجعة (#${listing.listingNumber})`;
  const body = `${listing.brand} ${listing.model} ${listing.year} · السعر: ${listing.priceEgp.toLocaleString('ar-EG')} ج.م · عمولة المنصة: ${listing.commissionEgp.toLocaleString('ar-EG')} ج.م. افتح لوحة الوساطة للمراجعة والاعتماد.`;

  const options: ExtendedNotificationOptions = {
    body,
    icon: '/pwa-192x192-v2.png',
    badge: '/pwa-192x192-v2.png',
    dir: 'rtl',
    lang: 'ar',
    tag: `sanad-carsale-list-${listing.id}`,
    renotify: true,
    vibrate: [200, 80, 200],
    data: {
      notificationType: 'car_sale_listing_supervisor',
      url: '/#/sanad-car-sales',
    },
  };

  return dispatchBrowserNotification(title, options, '#/sanad-car-sales');
}

/**
 * Displays a native OS / PWA push notification to Supervisors when a buyer
 * requests mediated viewing/purchase of a listed car.
 */
export async function showNewCarSaleInquiryNotification(inq: {
  id: string;
  inquiryNumber: string;
  carSummary: string;
  buyerName: string;
  offeredPriceEgp: number;
  commissionEgp: number;
}): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;

  const title = `سند بيع عربيتك · طلب شراء/معاينة جديد (#${inq.inquiryNumber})`;
  const body = `المشتري ${inq.buyerName} طلب وساطة سند لسيارة ${inq.carSummary} (العرض: ${inq.offeredPriceEgp.toLocaleString('ar-EG')} ج.م · العمولة: ${inq.commissionEgp.toLocaleString('ar-EG')} ج.م).`;

  const options: ExtendedNotificationOptions = {
    body,
    icon: '/pwa-192x192-v2.png',
    badge: '/pwa-192x192-v2.png',
    dir: 'rtl',
    lang: 'ar',
    tag: `sanad-carsale-inq-${inq.id}`,
    renotify: true,
    vibrate: [220, 80, 220],
    data: {
      notificationType: 'car_sale_inquiry_supervisor',
      url: '/#/sanad-car-sales',
    },
  };

  return dispatchBrowserNotification(title, options, '#/sanad-car-sales');
}

/**
 * Displays a native OS / PWA push notification when someone submits a verified
 * handover/sighting claim on a user's Lost & Found Matrouh report (or requests Sanad handover).
 */
export async function showNewLostFoundClaimNotification(claim: {
  id: string;
  claimNumber: string;
  reportTitle: string;
  reportType: 'lost' | 'found';
  claimantName: string;
}): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;

  const isFoundPost = claim.reportType === 'found';
  const title = isFoundPost
    ? `سند مفقودات مطروح · طلب استلام أمانة (#${claim.claimNumber})`
    : `سند مفقودات مطروح · شخص لديه معلومة عن مفقودك (#${claim.claimNumber})`;
  const body = `${claim.claimantName} تواصل بخصوص «${claim.reportTitle}». افتح تبويب «بلاغاتي وتواصل التسليم» للمراجعة والتواصل الفوري.`;

  const options: ExtendedNotificationOptions = {
    body,
    icon: '/pwa-192x192-v2.png',
    badge: '/pwa-192x192-v2.png',
    dir: 'rtl',
    lang: 'ar',
    tag: `sanad-lostfound-claim-${claim.id}`,
    renotify: true,
    vibrate: [200, 80, 200],
    data: {
      notificationType: 'lost_found_claim',
      url: '/#/sanad-lost-found',
    },
  };

  return dispatchBrowserNotification(title, options, '#/sanad-lost-found');
}

/**
 * Plays a distinct two-tone security alert chime using Web Audio API when
 * an unrecognized device or new geographic location login is detected.
 */
export function playSecurityAlertChime(): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const tones = [
      { freq: 880, start: 0, dur: 0.14 },
      { freq: 660, start: 0.16, dur: 0.14 },
      { freq: 987.77, start: 0.34, dur: 0.22 },
    ];
    for (const t of tones) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(t.freq, now + t.start);
      gain.gain.setValueAtTime(0.001, now + t.start);
      gain.gain.exponentialRampToValueAtTime(0.14, now + t.start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + t.start + t.dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + t.start);
      osc.stop(now + t.start + t.dur + 0.02);
    }
    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 800);
  } catch {
    // Ignore autoplay / audio context restrictions
  }
}

/**
 * Displays a high-priority native OS / PWA push notification when a login is
 * detected from an unrecognized device or new geographic location.
 */
export async function showNewDeviceLoginNotification(alert: {
  id: string;
  deviceName: string;
  locationLabel: string;
  isNewDevice: boolean;
  isNewLocation: boolean;
}): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;

  const reasonText =
    alert.isNewDevice && alert.isNewLocation
      ? 'جهاز جديد وموقع جغرافي جديد'
      : alert.isNewLocation
        ? 'موقع جغرافي جديد'
        : 'جهاز جديد غير معروف مسبقاً';

  const title = `سند · تنبيه أمان: تسجيل دخول من ${reasonText}`;
  const body = `تم تسجيل الدخول إلى حسابك من «${alert.deviceName}» (${alert.locationLabel}). إذا لم تكن أنت، افتح سجل النشاط والأجهزة لتسجيل الخروج فوراً.`;

  const options: ExtendedNotificationOptions = {
    body,
    icon: '/pwa-192x192-v2.png',
    badge: '/pwa-192x192-v2.png',
    dir: 'rtl',
    lang: 'ar',
    tag: `sanad-security-login-${alert.id}`,
    renotify: true,
    vibrate: [240, 80, 240, 80, 320],
    data: {
      notificationType: 'security_unrecognized_login',
      url: '/#/activity-log',
    },
  };

  return dispatchBrowserNotification(title, options, '#/activity-log');
}

/**
 * Displays a native OS / PWA push notification for the Sanad Apartments Supervisor
 * when an apartment owner submits a new vacation/annual apartment listing awaiting approval.
 */
export async function showNewApartmentListingNotification(listing: {
  id: string;
  listingNumber: string;
  title: string;
  cityArea: string;
  rentalTypeLabel: string;
}): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;

  const title = `سند شقق · إعلان شقة جديد بانتظار المراجعة (#${listing.listingNumber})`;
  const body = `«${listing.title}» (${listing.cityArea} · ${listing.rentalTypeLabel}). افتح لوحة مشرف الشقق للمراجعة والاعتماد قبل النشر.`;

  const options: ExtendedNotificationOptions = {
    body,
    icon: '/pwa-192x192-v2.png',
    badge: '/pwa-192x192-v2.png',
    dir: 'rtl',
    lang: 'ar',
    tag: `sanad-apt-listing-${listing.id}`,
    renotify: true,
    vibrate: [200, 80, 200],
    data: {
      notificationType: 'apartment_listing_pending',
      url: '/#/sanad-apartments',
    },
  };

  return dispatchBrowserNotification(title, options, '#/sanad-apartments');
}

/**
 * Displays a high-priority native OS / PWA push notification for the Sanad Apartments Supervisor
 * when a customer selects an apartment and submits a booking request requiring owner confirmation.
 */
export async function showNewApartmentBookingNotification(booking: {
  id: string;
  bookingNumber: string;
  apartmentTitle: string;
  renterName: string;
  bookingType: 'daily' | 'monthly' | 'annual';
}): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;

  const modeLabel =
    booking.bookingType === 'daily'
      ? 'إيجار مصيفي (باليوم)'
      : booking.bookingType === 'monthly'
        ? 'إيجار شهري (بالشهر)'
        : 'إيجار سنوي';
  const title = `سند شقق · طلب حجز جديد يحتاج التواصل مع المالك (#${booking.bookingNumber})`;
  const body = `${booking.renterName} طلب حجز «${booking.apartmentTitle}» (${modeLabel}). تواصل مع صاحب الشقة لتأكيد الحجز.`;

  const options: ExtendedNotificationOptions = {
    body,
    icon: '/pwa-192x192-v2.png',
    badge: '/pwa-192x192-v2.png',
    dir: 'rtl',
    lang: 'ar',
    tag: `sanad-apt-booking-${booking.id}`,
    renotify: true,
    vibrate: [220, 80, 220, 80, 260],
    data: {
      notificationType: 'apartment_booking_pending',
      url: '/#/sanad-apartments',
    },
  };

  return dispatchBrowserNotification(title, options, '#/sanad-apartments');
}

/**
 * Displays a native OS / PWA push notification for the Sanad Apartments Supervisor
 * when a customer submits a new "Wanted for Rent" (مطلوب للإيجار) apartment request for moderation.
 */
export async function showNewApartmentWantedNotification(req: {
  id: string;
  requestNumber: string;
  title: string;
  cityArea: string;
  periodLabel: string;
}): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;

  const title = `سند شقق · طلب «مطلوب للإيجار» جديد للمراجعة (#${req.requestNumber})`;
  const body = `«${req.title}» (${req.cityArea} · ${req.periodLabel}). افتح لوحة مشرف الشقق للمراجعة والنشر في صفحة مطلوب للإيجار.`;

  const options: ExtendedNotificationOptions = {
    body,
    icon: '/pwa-192x192-v2.png',
    badge: '/pwa-192x192-v2.png',
    dir: 'rtl',
    lang: 'ar',
    tag: `sanad-apt-wanted-${req.id}`,
    renotify: true,
    vibrate: [200, 80, 200],
    data: {
      notificationType: 'apartment_wanted_pending',
      url: '/#/sanad-apartments',
    },
  };

  return dispatchBrowserNotification(title, options, '#/sanad-apartments');
}

/**
 * Displays a high-priority native OS / PWA push notification for the Sanad Apartments Supervisor
 * when an apartment owner approves a "Wanted for Rent" request and offers a matching apartment.
 */
export async function showNewApartmentWantedOfferNotification(offer: {
  id: string;
  offerNumber: string;
  wantedTitle: string;
  ownerName: string;
}): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;

  const title = `سند شقق · مالك وافق على طلب «مطلوب للإيجار» (#${offer.offerNumber})`;
  const body = `المالك ${offer.ownerName} لديه شقة متاحة لطلب «${offer.wantedTitle}». تواصل مع الطرفين لإتمام الإجراءات والاتفاق.`;

  const options: ExtendedNotificationOptions = {
    body,
    icon: '/pwa-192x192-v2.png',
    badge: '/pwa-192x192-v2.png',
    dir: 'rtl',
    lang: 'ar',
    tag: `sanad-apt-wanted-offer-${offer.id}`,
    renotify: true,
    vibrate: [220, 80, 220, 80, 260],
    data: {
      notificationType: 'apartment_wanted_offer',
      url: '/#/sanad-apartments',
    },
  };

  return dispatchBrowserNotification(title, options, '#/sanad-apartments');
}

/**
 * Displays a native OS / PWA push notification to the renter when the supervisor updates
 * or confirms their apartment booking after contacting the apartment owner.
 */
export async function showApartmentBookingStatusNotification(booking: {
  id: string;
  bookingNumber: string;
  apartmentTitle: string;
  statusLabel: string;
  supervisorNote?: string;
}): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;

  const title = `سند شقق · تحديث طلب حجزك (#${booking.bookingNumber})`;
  const notePart = booking.supervisorNote ? ` — ${booking.supervisorNote}` : '';
  const body = `«${booking.apartmentTitle}»: ${booking.statusLabel}${notePart}`;

  const options: ExtendedNotificationOptions = {
    body,
    icon: '/pwa-192x192-v2.png',
    badge: '/pwa-192x192-v2.png',
    dir: 'rtl',
    lang: 'ar',
    tag: `sanad-apt-booking-status-${booking.id}-${booking.statusLabel}`,
    renotify: true,
    vibrate: [180, 70, 180],
    data: {
      notificationType: 'apartment_booking_status',
      url: '/#/sanad-apartments',
    },
  };

  return dispatchBrowserNotification(title, options, '#/sanad-apartments');
}

export async function showNewHomeCareRequestNotification(req: {
  id: string;
  requestNumber: string;
  patientName: string;
  cityArea: string;
  urgency: string;
}): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;

  const urgencyTag = req.urgency === 'asap' ? 'عاجل الآن' : 'موعد مجدول';
  const title = `سند العلاج المنزلي · طلب تمريض جديد (#${req.requestNumber})`;
  const body = `طلب ${urgencyTag} للمريض ${req.patientName} في ${req.cityArea}. اضغط لتعيين ممرض وتأكيد الزيارة.`;

  const options: ExtendedNotificationOptions = {
    body,
    icon: '/pwa-192x192-v2.png',
    badge: '/pwa-192x192-v2.png',
    dir: 'rtl',
    lang: 'ar',
    tag: `sanad-homecare-req-${req.id}`,
    renotify: true,
    vibrate: [220, 80, 220],
    data: { notificationType: 'home_care_new', url: '/#/sanad-home-care' },
  };
  return dispatchBrowserNotification(title, options, '#/sanad-home-care');
}

export async function showHomeCareStatusNotification(req: {
  id: string;
  requestNumber: string;
  statusLabel: string;
  assignedNurseName?: string;
}): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;

  const title = `سند العلاج المنزلي · تحديث طلبك (#${req.requestNumber})`;
  const nursePart = req.assignedNurseName ? ` — الممرض/ة: ${req.assignedNurseName}` : '';
  const body = `${req.statusLabel}${nursePart}`;

  const options: ExtendedNotificationOptions = {
    body,
    icon: '/pwa-192x192-v2.png',
    badge: '/pwa-192x192-v2.png',
    dir: 'rtl',
    lang: 'ar',
    tag: `sanad-homecare-status-${req.id}-${req.statusLabel}`,
    renotify: true,
    vibrate: [180, 70, 180],
    data: { notificationType: 'home_care_status', url: '/#/sanad-home-care' },
  };
  return dispatchBrowserNotification(title, options, '#/sanad-home-care');
}

export async function showNewCleaningRequestNotification(req: {
  id: string;
  requestNumber: string;
  packageTitle: string;
  cityArea: string;
  customerName: string;
}): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;

  const title = `سند تنظيف منازل · حجز جديد (#${req.requestNumber})`;
  const body = `${req.customerName} طلب «${req.packageTitle}» في ${req.cityArea}. اضغط لتخصيص الفريق.`;

  const options: ExtendedNotificationOptions = {
    body,
    icon: '/pwa-192x192-v2.png',
    badge: '/pwa-192x192-v2.png',
    dir: 'rtl',
    lang: 'ar',
    tag: `sanad-cleaning-req-${req.id}`,
    renotify: true,
    vibrate: [200, 80, 200],
    data: { notificationType: 'cleaning_new', url: '/#/sanad-cleaning' },
  };
  return dispatchBrowserNotification(title, options, '#/sanad-cleaning');
}

export async function showCleaningStatusNotification(req: {
  id: string;
  requestNumber: string;
  statusLabel: string;
  hasPhotos?: boolean;
}): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;

  const title = `سند تنظيف منازل · تحديث حجزك (#${req.requestNumber})`;
  const body = req.hasPhotos
    ? `${req.statusLabel} — تم رفع صور توثيق الجاهزية بعد التنظيف، اضغط للمعاينة والتقييم.`
    : req.statusLabel;

  const options: ExtendedNotificationOptions = {
    body,
    icon: '/pwa-192x192-v2.png',
    badge: '/pwa-192x192-v2.png',
    dir: 'rtl',
    lang: 'ar',
    tag: `sanad-cleaning-status-${req.id}-${req.statusLabel}`,
    renotify: true,
    vibrate: [180, 70, 180],
    data: { notificationType: 'cleaning_status', url: '/#/sanad-cleaning' },
  };
  return dispatchBrowserNotification(title, options, '#/sanad-cleaning');
}

export async function showNewLaundryRequestNotification(req: {
  id: string;
  requestNumber: string;
  serviceLabel: string;
  cityArea: string;
  customerName: string;
  totalEgp: number;
}): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;

  const title = `سند دراي كلين وسجاد · طلب جديد (#${req.requestNumber})`;
  const body = `${req.customerName} طلب «${req.serviceLabel}» في ${req.cityArea} (${Math.round(req.totalEgp)} ج.م). اضغط لإرسال الدليفري للاستلام.`;

  const options: ExtendedNotificationOptions = {
    body,
    icon: '/pwa-192x192-v2.png',
    badge: '/pwa-192x192-v2.png',
    dir: 'rtl',
    lang: 'ar',
    tag: `sanad-laundry-req-${req.id}`,
    renotify: true,
    vibrate: [220, 80, 220],
    data: { notificationType: 'laundry_new', url: '/#/sanad-laundry' },
  };
  return dispatchBrowserNotification(title, options, '#/sanad-laundry');
}

export async function showLaundryStatusNotification(req: {
  id: string;
  requestNumber: string;
  status: string;
  statusLabel: string;
  courierName?: string;
}): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;

  const isFinished = req.status === 'ready_for_return';
  const isReturning = req.status === 'return_dispatched';
  const title = isFinished
    ? `سند دراي كلين وسجاد · طلبك تم وانتهى ✓ (#${req.requestNumber})`
    : `سند دراي كلين وسجاد · تحديث طلبك (#${req.requestNumber})`;

  let body = req.statusLabel;
  if (isFinished) {
    body = 'طلبك تم وانتهى من الغسيل والتغليف بالكامل، وجارٍ تجهيز الدليفري لإرجاعه إليك الآن.';
  } else if (isReturning && req.courierName) {
    body = `الدليفري (${req.courierName}) في طريقه إليك الآن لإرجاع طلبك بعد انتهاء الغسيل.`;
  } else if (req.status === 'pickup_dispatched' && req.courierName) {
    body = `تم إرسال الدليفري (${req.courierName}) لاستلام السجاد والملابس من عنوانك.`;
  }

  const options: ExtendedNotificationOptions = {
    body,
    icon: '/pwa-192x192-v2.png',
    badge: '/pwa-192x192-v2.png',
    dir: 'rtl',
    lang: 'ar',
    tag: `sanad-laundry-status-${req.id}-${req.status}`,
    renotify: true,
    vibrate: [200, 80, 200],
    data: { notificationType: 'laundry_status', url: '/#/sanad-laundry' },
  };
  return dispatchBrowserNotification(title, options, '#/sanad-laundry');
}









