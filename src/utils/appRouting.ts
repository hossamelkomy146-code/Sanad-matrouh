import { ActivePage } from '../components/StoreHeader';
import { FEATURE_FLAGS } from './featureFlags';
import {
  CartItem,
  CategoryId,
  getCategoryName,
  PaymentMethod,
  Product,
} from '../types';

export const PAYMENT_OPTIONS: PaymentMethod[] = [
  'cod',
  'instapay_wallet',
  'visa',
  'salary',
  'installment3',
];
export const GUEST_WISHLIST_KEY = 'sanad_guest_wishlist';
export const GUEST_BROWSING_SESSION_KEY = 'sanad_guest_browsing_v1';
export const CART_STORAGE_KEY = 'sanad_cart_v1';
export const LAST_ROUTE_STORAGE_KEY = 'sanad_last_route_v1';
export const SESSION_ENTERED_KEY = 'sanad_session_entered_v1';
export const SPLASH_SEEN_SESSION_KEY = 'sanad_splash_seen_v2';
export const VALID_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

export const VALID_PAGES: readonly ActivePage[] = [
  'store',
  'services_hub',
  'loyalty',
  'wishlist',
  'track',
  'orders',
  'group_order',
  'gameya',
  'sanad_cash',
  'sanad_clinic',
  'sanad_delivery',
  'sanad_car',
  'sanad_roadside',
  'sanad_craftsman',
  'sanad_occasions',
  'sanad_moving',
  'sanad_water',
  'sanad_car_sales',
  'sanad_lost_found',
  'sanad_apartments',
  'sanad_home_care',
  'sanad_cleaning',
  'sanad_laundry',
  'merchant',
  'courier',
  'hr',
  'auth',
  'activity_log',
  'about',
  'contact',
  'privacy',
  'important_numbers',
  'return_policy',
  'careers',
  'supervisor',
  'customer_service',
  'internal_hr',
  'cfo',
  'owner',
  'app_profits',
];

export interface ParsedRoute {
  page: ActivePage;
  category: CategoryId | 'all';
  merchantId: string | 'all';
  onlyOffers?: boolean;
  openCart?: boolean;
  groupCode?: string;
  openWaterDriverPortal?: boolean;
}

export const PRIVILEGED_PAGES: ReadonlySet<ActivePage> = new Set([
  'owner',
  'app_profits',
  'cfo',
  'supervisor',
  'customer_service',
  'internal_hr',
  'hr',
]);

export function loadSavedLastRoute(): ParsedRoute | null {
  try {
    const raw = window.localStorage.getItem(LAST_ROUTE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return null;
    const obj = parsed as Record<string, unknown>;
    const page =
      typeof obj.page === 'string' &&
      (VALID_PAGES as readonly string[]).includes(obj.page) &&
      !PRIVILEGED_PAGES.has(obj.page as ActivePage)
        ? (obj.page as ActivePage)
        : null;
    if (!page) return null;
    const category =
      obj.category === 'all' ||
      (typeof obj.category === 'string' && VALID_ID_REGEX.test(obj.category))
        ? (obj.category as CategoryId | 'all')
        : 'all';
    const merchantId =
      obj.merchantId === 'all' ||
      (typeof obj.merchantId === 'string' && VALID_ID_REGEX.test(obj.merchantId))
        ? (obj.merchantId as string | 'all')
        : 'all';
    return { page, category, merchantId };
  } catch {
    return null;
  }
}

export function saveLastRoute(route: ParsedRoute): void {
  try {
    if (PRIVILEGED_PAGES.has(route.page)) return;
    window.localStorage.setItem(LAST_ROUTE_STORAGE_KEY, JSON.stringify(route));
  } catch {
    // Ignore storage errors
  }
}

export function hasSavedEnteredSession(): boolean {
  try {
    return window.localStorage.getItem(SESSION_ENTERED_KEY) === '1';
  } catch {
    return false;
  }
}

export function setSavedEnteredSession(entered: boolean): void {
  try {
    if (entered) {
      window.localStorage.setItem(SESSION_ENTERED_KEY, '1');
    } else {
      window.localStorage.removeItem(SESSION_ENTERED_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export function parseHashRoute(allowSavedFallback = false): ParsedRoute {
  if (typeof window === 'undefined') {
    return { page: 'store', category: 'all', merchantId: 'all' };
  }
  const hashClean = window.location.hash
    .replace(/^#\/?/, '')
    .split('?')[0]
    .replace(/\/+$/, '')
    .trim();
  const pathClean = !hashClean
    ? window.location.pathname
        .replace(/^\/+/, '')
        .replace(/\/+$/, '')
        .trim()
    : '';
  const raw = hashClean || (pathClean && !pathClean.includes('.') ? pathClean : '');

  if (!raw) {
    if (allowSavedFallback) {
      const saved = loadSavedLastRoute();
      if (saved) return saved;
    }
    return { page: 'store', category: 'all', merchantId: 'all' };
  }
  const normalized = raw.toLowerCase();
  if (normalized === 'store' || normalized === 'home') {
    return { page: 'store', category: 'all', merchantId: 'all' };
  }
  if (normalized === 'offers') {
    return { page: 'store', category: 'all', merchantId: 'all', onlyOffers: true };
  }
  if (normalized === 'cart') {
    return { page: 'store', category: 'all', merchantId: 'all', openCart: true };
  }
  if (normalized === 'services' || normalized === 'services_hub' || normalized === 'sanad-services') {
    return { page: 'services_hub', category: 'all', merchantId: 'all' };
  }
  if (normalized === 'gameya' && !FEATURE_FLAGS.sanadGameya) {
    return { page: 'store', category: 'all', merchantId: 'all' };
  }
  if (normalized === 'sanad_cash' && !FEATURE_FLAGS.sanadCash) {
    return { page: 'store', category: 'all', merchantId: 'all' };
  }
  if (
    normalized === 'wishlist' ||
    normalized === 'track' ||
    normalized === 'orders' ||
    normalized === 'gameya' ||
    normalized === 'sanad_cash' ||
    normalized === 'sanad_clinic' ||
    normalized === 'sanad_delivery' ||
    normalized === 'sanad_car' ||
    normalized === 'sanad_roadside' ||
    normalized === 'sanad_craftsman' ||
    normalized === 'sanad_occasions' ||
    normalized === 'sanad_moving' ||
    normalized === 'sanad_water' ||
    normalized === 'sanad_car_sales' ||
    normalized === 'sanad_lost_found' ||
    normalized === 'sanad_apartments' ||
    normalized === 'sanad_home_care' ||
    normalized === 'sanad_cleaning' ||
    normalized === 'sanad_laundry' ||
    normalized === 'merchant' ||
    normalized === 'courier' ||
    normalized === 'hr' ||
    normalized === 'auth' ||
    normalized === 'activity_log' ||
    normalized === 'about' ||
    normalized === 'contact' ||
    normalized === 'privacy' ||
    normalized === 'important_numbers' ||
    normalized === 'return_policy' ||
    normalized === 'careers' ||
    normalized === 'supervisor' ||
    normalized === 'customer_service' ||
    normalized === 'internal_hr' ||
    normalized === 'cfo' ||
    normalized === 'owner' ||
    normalized === 'app_profits'
  ) {
    return { page: normalized, category: 'all', merchantId: 'all' };
  }
  if (
    normalized === 'important-numbers' ||
    normalized === 'numbers' ||
    normalized === 'directory'
  ) {
    return { page: 'important_numbers', category: 'all', merchantId: 'all' };
  }
  if (
    normalized === 'activity-log' ||
    normalized === 'activity' ||
    normalized === 'security' ||
    normalized === 'devices'
  ) {
    return { page: 'activity_log', category: 'all', merchantId: 'all' };
  }
  if (normalized === 'clinic') {
    return { page: 'sanad_clinic', category: 'all', merchantId: 'all' };
  }
  if (normalized === 'sanad-delivery' || normalized === 'wassali') {
    return { page: 'sanad_delivery', category: 'all', merchantId: 'all' };
  }
  if (normalized === 'sanad-car' || normalized === 'car') {
    return { page: 'sanad_car', category: 'all', merchantId: 'all' };
  }
  if (normalized === 'sanad-roadside' || normalized === 'roadside' || normalized === 'winch') {
    return { page: 'sanad_roadside', category: 'all', merchantId: 'all' };
  }
  if (normalized === 'sanad-craftsman' || normalized === 'craftsman' || normalized === 'sanay3y') {
    return { page: 'sanad_craftsman', category: 'all', merchantId: 'all' };
  }
  if (
    normalized === 'sanad-occasions' ||
    normalized === 'occasions' ||
    normalized === 'sebou' ||
    normalized === 'gifts'
  ) {
    return { page: 'sanad_occasions', category: 'all', merchantId: 'all' };
  }
  if (
    normalized === 'sanad-moving' ||
    normalized === 'moving' ||
    normalized === 'naql' ||
    normalized === 'furniture'
  ) {
    return { page: 'sanad_moving', category: 'all', merchantId: 'all' };
  }
  if (
    normalized === 'sanad-water' ||
    normalized === 'water' ||
    normalized === 'water-tanker' ||
    normalized === 'arabiyat-mayah'
  ) {
    return { page: 'sanad_water', category: 'all', merchantId: 'all' };
  }
  if (normalized === 'sanad-water-driver' || normalized === 'water-driver') {
    return {
      page: 'sanad_water',
      category: 'all',
      merchantId: 'all',
      openWaterDriverPortal: true,
    };
  }
  if (
    normalized === 'sanad-car-sales' ||
    normalized === 'car-sales' ||
    normalized === 'sell-car' ||
    normalized === 'bea-3arabeytak'
  ) {
    return { page: 'sanad_car_sales', category: 'all', merchantId: 'all' };
  }
  if (
    normalized === 'sanad-lost-found' ||
    normalized === 'lost-found' ||
    normalized === 'mafqudat' ||
    normalized === 'amanat'
  ) {
    return { page: 'sanad_lost_found', category: 'all', merchantId: 'all' };
  }
  if (
    normalized === 'sanad-apartments' ||
    normalized === 'apartments' ||
    normalized === 'shoaq' ||
    normalized === 'masyaf'
  ) {
    return { page: 'sanad_apartments', category: 'all', merchantId: 'all' };
  }
  if (
    normalized === 'sanad-home-care' ||
    normalized === 'home-care' ||
    normalized === 'nursing' ||
    normalized === 'tamreed'
  ) {
    return { page: 'sanad_home_care', category: 'all', merchantId: 'all' };
  }
  if (
    normalized === 'sanad-cleaning' ||
    normalized === 'cleaning' ||
    normalized === 'tanzeef'
  ) {
    return { page: 'sanad_cleaning', category: 'all', merchantId: 'all' };
  }
  if (
    normalized === 'sanad-laundry' ||
    normalized === 'laundry' ||
    normalized === 'dryclean' ||
    normalized === 'dry-clean' ||
    normalized === 'carpets'
  ) {
    return { page: 'sanad_laundry', category: 'all', merchantId: 'all' };
  }
  if (normalized.startsWith('category/')) {
    const cat = raw.slice('category/'.length);
    if (VALID_ID_REGEX.test(cat) && cat.length >= 2 && cat.length <= 64) {
      return { page: 'store', category: cat as CategoryId, merchantId: 'all' };
    }
  }
  if (normalized === 'group' || normalized === 'group_order') {
    return { page: 'group_order', category: 'all', merchantId: 'all' };
  }
  if (normalized.startsWith('group/')) {
    const code = raw
      .slice('group/'.length)
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '');
    if (code.length >= 6 && code.length <= 12) {
      return { page: 'group_order', category: 'all', merchantId: 'all', groupCode: code };
    }
    return { page: 'group_order', category: 'all', merchantId: 'all' };
  }
  if (normalized.startsWith('shop/')) {
    const shopId = raw.slice('shop/'.length);
    if (VALID_ID_REGEX.test(shopId)) {
      return { page: 'store', category: 'all', merchantId: shopId };
    }
  }
  return { page: 'store', category: 'all', merchantId: 'all' };
}

export interface StoredCartEntry {
  cartKey: string;
  productId: string;
  quantity: number;
  weightKg?: number;
  selectedUnitLabel?: string;
  productSnapshot: Product;
}

export function loadSavedCart(): CartItem[] {
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (entry): entry is StoredCartEntry =>
          Boolean(entry) &&
          typeof entry === 'object' &&
          typeof (entry as StoredCartEntry).cartKey === 'string' &&
          typeof (entry as StoredCartEntry).productId === 'string' &&
          typeof (entry as StoredCartEntry).quantity === 'number' &&
          (entry as StoredCartEntry).quantity > 0 &&
          Boolean((entry as StoredCartEntry).productSnapshot?.id)
      )
      .slice(0, 50)
      .map((entry) => ({
        cartKey: entry.cartKey,
        product: entry.productSnapshot,
        quantity: Math.max(1, Math.floor(entry.quantity)),
        weightKg: typeof entry.weightKg === 'number' ? entry.weightKg : undefined,
        selectedUnitLabel:
          typeof entry.selectedUnitLabel === 'string' ? entry.selectedUnitLabel : undefined,
      }));
  } catch {
    return [];
  }
}

export interface RouteMetaParams {
  activePage: ActivePage;
  selectedCategory: CategoryId | 'all';
  selectedMerchantId: string | 'all';
  onlyOffers: boolean;
  initialGroupCode: string | null;
  currentHash: string;
  isApprovedMerchant: boolean;
  isCourierOrSupervisor: boolean;
  isEn: boolean;
}

export function resolveRouteHashAndTitle({
  activePage,
  selectedCategory,
  selectedMerchantId,
  onlyOffers,
  initialGroupCode,
  currentHash,
  isApprovedMerchant,
  isCourierOrSupervisor,
  isEn,
}: RouteMetaParams): { targetHash: string; title: string } {
  let targetHash = '';
  let arTitle = 'شركة سند للتوريدات والتجارة الإلكترونية';
  let enTitle = 'SANAD Supplies & E-Commerce Co.';

  switch (activePage) {
    case 'services_hub':
      targetHash = '#/services';
      arTitle = 'خدمات سند الشاملة — سند';
      enTitle = 'All Sanad Services — SANAD';
      break;
    case 'merchant':
      targetHash = '#/merchant';
      arTitle = isApprovedMerchant
        ? 'حساب التاجر وكشف الحساب — سند'
        : 'انضم كتاجر — موقع وتطبيق سند';
      enTitle = isApprovedMerchant
        ? 'Merchant Account & Statement — SANAD'
        : 'Join as Merchant — SANAD';
      break;
    case 'track':
      targetHash = '#/track';
      arTitle = 'تتبع الطلبات — سند';
      enTitle = 'Track Orders — SANAD';
      break;
    case 'orders':
      targetHash = '#/orders';
      arTitle = 'طلباتي وكشف الأقساط — سند';
      enTitle = 'My Orders & Installments — SANAD';
      break;
    case 'group_order':
      targetHash = currentHash.startsWith('#/group/')
        ? currentHash
        : initialGroupCode
          ? `#/group/${initialGroupCode}`
          : '#/group';
      arTitle = 'الطلب الجماعي لموظفي القسم — سند';
      enTitle = 'Group Office Order — SANAD';
      break;
    case 'gameya':
      targetHash = '#/gameya';
      arTitle = 'سند جمعية (قريباً) — سند';
      enTitle = 'Sanad Gameya — SANAD';
      break;
    case 'sanad_cash':
      targetHash = '#/sanad_cash';
      arTitle = 'سند كاش (قريباً) — سند';
      enTitle = 'Sanad Cash (Coming Soon) — SANAD';
      break;
    case 'sanad_clinic':
      targetHash = '#/sanad_clinic';
      arTitle = 'سند عيادة (حجز دكاترة مجاناً) — سند';
      enTitle = 'Sanad Clinic (Free Doctor Booking) — SANAD';
      break;
    case 'sanad_delivery':
      targetHash = '#/sanad-delivery';
      arTitle = 'سند وصلي طلب (توصيل دليفري خاص) — سند';
      enTitle = 'Sanad Wassali Talab (Custom Delivery) — SANAD';
      break;
    case 'sanad_car':
      targetHash = '#/sanad-car';
      arTitle = 'سند كار (مشاوير مطروح) — سند';
      enTitle = 'Sanad Car (Matrouh Rides) — SANAD';
      break;
    case 'sanad_roadside':
      targetHash = '#/sanad-roadside';
      arTitle = 'سند إنقاذ طريق (أوناش وطوارئ طرق) — سند';
      enTitle = 'Sanad Roadside Assistance — SANAD';
      break;
    case 'sanad_craftsman':
      targetHash = '#/sanad-craftsman';
      arTitle = 'سند صنايعي (صيانة منزلية وفنيين معتمدين) — سند';
      enTitle = 'Sanad Craftsman (Home Maintenance) — SANAD';
      break;
    case 'sanad_occasions':
      targetHash = '#/sanad-occasions';
      arTitle = 'سند مناسبات والسبوع (هدايا وزهور وتورت وسبوع) — سند';
      enTitle = "Sanad Occasions, Gifts, Flowers & Sebou' — SANAD";
      break;
    case 'sanad_moving':
      targetHash = '#/sanad-moving';
      arTitle = 'سند نقل عفش وفك وتركيب (سيارات مغلقة وونش رفع ونجارين) — سند';
      enTitle = 'Sanad Furniture Moving, Disassembly & Assembly — SANAD';
      break;
    case 'sanad_water':
      targetHash = '#/sanad-water';
      arTitle = 'سند عربيات مياه (توصيل مياه للمنازل 5 / 10 / 20 / 25 طن) — سند';
      enTitle = 'Sanad Water Tankers (Home Water Delivery) — SANAD';
      break;
    case 'sanad_car_sales':
      targetHash = '#/sanad-car-sales';
      arTitle = 'سند بيع عربيتك (سوق السيارات المستعملة بوساطة سند) — سند';
      enTitle = 'Sanad Sell Your Car (Mediated Used Car Marketplace) — SANAD';
      break;
    case 'sanad_lost_found':
      targetHash = '#/sanad-lost-found';
      arTitle = 'سند مفقودات ومعثورات مطروح (خدمة مجتمعية مجانية) — سند';
      enTitle = 'Sanad Lost & Found Matrouh (Free Community Service) — SANAD';
      break;
    case 'sanad_apartments':
      targetHash = '#/sanad-apartments';
      arTitle = 'سند شقق مصيفية وسنوية (إيجار يومي وسنوي بوساطة سند) — سند';
      enTitle = 'Sanad Vacation & Annual Apartments — SANAD';
      break;
    case 'sanad_home_care':
      targetHash = '#/sanad-home-care';
      arTitle = 'سند العلاج المنزلي (ممرض أو ممرضة للمنزل) — سند';
      enTitle = 'Sanad Home Care Nursing — SANAD';
      break;
    case 'sanad_cleaning':
      targetHash = '#/sanad-cleaning';
      arTitle = 'سند تنظيف منازل وتجهيز الشقق بين النزلاء — سند';
      enTitle = 'Sanad Home & Apartment Cleaning — SANAD';
      break;
    case 'sanad_laundry':
      targetHash = '#/sanad-laundry';
      arTitle = 'سند دراي كلين وسجاد (غسيل سجاد وملابس مع الاستلام والإرجاع) — سند';
      enTitle = 'Sanad Dry Clean & Carpet Washing — SANAD';
      break;
    case 'loyalty':
      targetHash = '#/loyalty';
      arTitle = 'نقاط سند ومكافآت الإحالة — سند';
      enTitle = 'SANAD Loyalty Points & Referrals — SANAD';
      break;
    case 'wishlist':
      targetHash = '#/wishlist';
      arTitle = 'المفضلة وقائمة الرغبات — سند';
      enTitle = 'Wishlist — SANAD';
      break;
    case 'auth':
      targetHash = '#/auth';
      arTitle = 'دخول العميل — سند';
      enTitle = 'Customer Account — SANAD';
      break;
    case 'activity_log':
      targetHash = '#/activity-log';
      arTitle = 'سجل النشاط والأجهزة المرتبطة — سند';
      enTitle = 'Activity Log & Linked Devices — SANAD';
      break;
    case 'about':
      targetHash = '#/about';
      arTitle = 'من نحن — شركة سند للتوريدات والتجارة الإلكترونية';
      enTitle = 'About Us — SANAD';
      break;
    case 'contact':
      targetHash = '#/contact';
      arTitle = 'تواصل معنا — خدمة عملاء سند';
      enTitle = 'Contact Us — SANAD';
      break;
    case 'privacy':
      targetHash = '#/privacy';
      arTitle = 'سياسة الخصوصية وحذف الحساب — سند';
      enTitle = 'Privacy Policy — SANAD';
      break;
    case 'important_numbers':
      targetHash = '#/important-numbers';
      arTitle = 'أرقام تخصك — دليل أرقام وخدمات مطروح — سند';
      enTitle = 'Important Numbers — Matrouh Directory — SANAD';
      break;
    case 'return_policy':
      targetHash = '#/return_policy';
      arTitle = 'سياسة استرجاع واستبدال المنتجات — سند';
      enTitle = 'Return & Exchange Policy — SANAD';
      break;
    case 'careers':
      targetHash = '#/careers';
      arTitle = 'انضم إلى فريق سند والوظائف الإدارية — سند';
      enTitle = 'Join SANAD Team & Careers — SANAD';
      break;
    case 'courier':
      targetHash = '#/courier';
      arTitle = isCourierOrSupervisor
        ? 'حساب مندوب التوصيل — سند'
        : 'انضم كمندوب توصيل — موقع وتطبيق سند';
      enTitle = isCourierOrSupervisor
        ? 'Delivery Courier Account — SANAD'
        : 'Join as Delivery Courier — SANAD';
      break;
    case 'hr':
      targetHash = '#/hr';
      arTitle = 'بوابة الـ HR للشركات المتعاقدة — سند';
      enTitle = 'Partner Company HR Portal — SANAD';
      break;
    case 'supervisor':
      targetHash = '#/supervisor';
      arTitle = 'لوحة المشرفين — سند';
      enTitle = 'Supervisor Panel — SANAD';
      break;
    case 'customer_service':
      targetHash = '#/customer_service';
      arTitle = 'بوابة خدمة العملاء — سند';
      enTitle = 'Customer Service Portal — SANAD';
      break;
    case 'internal_hr':
      targetHash = '#/internal_hr';
      arTitle = 'بوابة الموارد البشرية (HR الشركة) — سند';
      enTitle = 'Internal HR Portal — SANAD';
      break;
    case 'cfo':
      targetHash = '#/cfo';
      arTitle = 'لوحة المدير المالي (CFO) — سند';
      enTitle = 'CFO Financial Dashboard — SANAD';
      break;
    case 'owner':
      targetHash = '#/owner';
      arTitle = 'لوحة صاحب الموقع — سند';
      enTitle = 'Owner Panel — SANAD';
      break;
    case 'app_profits':
      targetHash = '#/app_profits';
      arTitle = 'أرباح التطبيق (5%) الشهرية — سند';
      enTitle = 'Monthly 5% App Profits — SANAD';
      break;
    default:
      if (selectedMerchantId !== 'all') {
        targetHash = `#/shop/${selectedMerchantId}`;
        arTitle = 'المتاجر المشاركة — موقع وتطبيق سند';
      } else if (selectedCategory !== 'all') {
        targetHash = `#/category/${selectedCategory}`;
        arTitle = `${getCategoryName(selectedCategory)} — متجر سند`;
        enTitle = `${getCategoryName(selectedCategory)} — SANAD Store`;
      } else if (onlyOffers) {
        targetHash = '#/offers';
        arTitle = 'عروض اليوم والخصومات — متجر سند';
      }
      break;
  }

  return { targetHash, title: isEn ? enTitle : arTitle };
}
