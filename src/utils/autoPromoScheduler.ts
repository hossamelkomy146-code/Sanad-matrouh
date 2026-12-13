import { CategoryId, Product, PromotionNotification } from '../types';
import { formatEGP } from './pricing';

export const AUTO_PROMO_INTERVAL_MS = 6 * 60 * 60 * 1000; // Every 6 hours
export const AUTO_PROMO_FIRST_DELAY_MS = 35 * 1000; // 35s after entering store on very first visit
const AUTO_PROMO_STORAGE_KEY = 'sanad_auto_promo_6h_v1';
const MAX_HISTORY_ITEMS = 6;

export interface AutoPromoState {
  enabled: boolean;
  lastSentAtMs: number;
  rotationIndex: number;
  history: PromotionNotification[];
}

interface EncouragingOfferTemplate {
  discountLabel: string;
  title: string;
  message: string;
  category: CategoryId | 'all';
}

const ENCOURAGING_TEMPLATES: EncouragingOfferTemplate[] = [
  {
    discountLabel: 'عرض كل 6 ساعات 🔥',
    title: 'وفّر في مصروف الشهر مع عروض الطهي وأساسيات المطبخ!',
    message:
      'جهّز احتياجات بيتك دلوقتي بأفضل الأسعار في متجر سند، واختار الدفع عند الاستلام أو عند المرتب أو بالتقسيط على 3 شهور بدون أي رسوم خفية.',
    category: 'cooking',
  },
  {
    discountLabel: 'دلع نفسك 🍽️',
    title: 'وجبتك ومشروبك المفضل يوصلك لحد باب الشغل أو البيت!',
    message:
      'اطلب الآن من المطاعم والكافيهات المشاركة على سند واستمتع بتوصيل سريع وخيارات سداد مريحة تناسب ميزانيتك.',
    category: 'restaurants_cafes',
  },
  {
    discountLabel: 'فرصة توفير ✨',
    title: 'عروض مميزة على التوابل والصلصات والأجبان الطازجة!',
    message:
      'أكمل احتياجات مطبخك من أجود أنواع الصلصات والتوابل والمنتجات الغذائية — جودة مضمونة وسعر أوفر لموظفي الشركات.',
    category: 'sauces',
  },
  {
    discountLabel: 'عناية متكاملة 💛',
    title: 'اهتم بنفسك وبأسرتك بأعلى جودة وأقل تكلفة!',
    message:
      'تشكيلة منتجات العناية الشخصية والصيدلية ومستلزمات الأطفال متوفرة الآن بتوصيل مباشر وسداد ميسّر طبقاً لأحكام الشريعة.',
    category: 'personal_care',
  },
  {
    discountLabel: 'عروض التنظيف 🧼',
    title: 'مستلزمات البيت والمنظفات بأسعار الجملة للموظفين!',
    message:
      'جدّد مخزون بيتك من المساحيق والمنظفات والمناديل بضغطة زر — وخلّي الباقي على مناديب سند.',
    category: 'cleaners',
  },
  {
    discountLabel: 'هدايا وعطور 🎁',
    title: 'فرّح اللي بتحبهم بعطور أصلية وهدايا راقية!',
    message:
      'اكتشف قسم التجميل والعطور والهدايا والمناسبات الآن، واطلب بكل راحة مع إمكانية السداد عند المرتب أو على 3 شهور.',
    category: 'cosmetics',
  },
  {
    discountLabel: 'توفير ذكي 💡',
    title: 'تصفح أقوى عروض وخصومات سند المتجددة اليوم!',
    message:
      'منتجات جديدة وعروض حصرية بتنزل يومياً لموظفي الشركات المتعاقدة — افتح المتجر الآن واغتنم أفضل الأسعار قبل نفاد الكمية.',
    category: 'all',
  },
  {
    discountLabel: 'للأطفال والأسرة 🧸',
    title: 'مستلزمات البيبي كير ولعب الأطفال بأفضل سعر!',
    message:
      'كل ما يحتاجه طفلك من حفاضات ومستلزمات آمنة وألعاب تعليمية متاح الآن بتوصيل سريع حتى باب منزلك.',
    category: 'baby_care',
  },
];

export function loadAutoPromoState(): AutoPromoState {
  if (typeof window === 'undefined') {
    return { enabled: true, lastSentAtMs: 0, rotationIndex: 0, history: [] };
  }
  try {
    const raw = window.localStorage.getItem(AUTO_PROMO_STORAGE_KEY);
    if (!raw) {
      return { enabled: true, lastSentAtMs: 0, rotationIndex: 0, history: [] };
    }
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') {
      return { enabled: true, lastSentAtMs: 0, rotationIndex: 0, history: [] };
    }
    const obj = parsed as Record<string, unknown>;
    const enabled = typeof obj.enabled === 'boolean' ? obj.enabled : true;
    const lastSentAtMs = typeof obj.lastSentAtMs === 'number' ? obj.lastSentAtMs : 0;
    const rotationIndex = typeof obj.rotationIndex === 'number' ? obj.rotationIndex : 0;
    const history = Array.isArray(obj.history)
      ? (obj.history as PromotionNotification[])
          .filter(
            (item) =>
              item &&
              typeof item.id === 'string' &&
              typeof item.title === 'string' &&
              typeof item.message === 'string'
          )
          .slice(0, MAX_HISTORY_ITEMS)
      : [];
    return { enabled, lastSentAtMs, rotationIndex, history };
  } catch {
    return { enabled: true, lastSentAtMs: 0, rotationIndex: 0, history: [] };
  }
}

export function saveAutoPromoState(state: AutoPromoState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      AUTO_PROMO_STORAGE_KEY,
      JSON.stringify({
        ...state,
        history: state.history.slice(0, MAX_HISTORY_ITEMS),
      })
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function isAutoPromoDue(state: AutoPromoState, nowMs: number = Date.now()): boolean {
  if (!state.enabled) return false;
  if (state.lastSentAtMs <= 0) return false;
  return nowMs - state.lastSentAtMs >= AUTO_PROMO_INTERVAL_MS;
}

export function formatNextAutoPromoCountdown(
  state: AutoPromoState,
  nowMs: number = Date.now()
): string {
  if (!state.enabled) {
    return 'العروض التلقائية متوقفة مؤقتاً — يمكنك إعادة تفعيلها في أي وقت';
  }
  if (state.lastSentAtMs <= 0) {
    return 'سيصلك أول عرض ترويجي تلقائي خلال لحظات ثم كل 6 ساعات';
  }
  const elapsed = Math.max(0, nowMs - state.lastSentAtMs);
  if (elapsed >= AUTO_PROMO_INTERVAL_MS) {
    return 'جاري تجهيز العرض الترويجي التلقائي الآن...';
  }
  const remainingMs = AUTO_PROMO_INTERVAL_MS - elapsed;
  const totalMinutes = Math.max(1, Math.ceil(remainingMs / (60 * 1000)));
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;

  if (hours === 0) {
    return `العرض الترويجي القادم تلقائياً خلال ${mins} ${mins <= 10 ? 'دقائق' : 'دقيقة'}`;
  }
  if (mins === 0) {
    return `العرض الترويجي القادم تلقائياً خلال ${hours} ${hours === 1 ? 'ساعة' : hours <= 10 ? 'ساعات' : 'ساعة'}`;
  }
  return `العرض الترويجي القادم تلقائياً خلال ${hours} س و ${mins} د`;
}

/**
 * Generates an engaging, motivating promotional notification by alternating
 * between real discounted/best-seller products in the catalog, active owner offers,
 * and curated store-wide encouraging messages.
 */
export function buildNextEncouragingPromo(
  products: Product[],
  ownerPromotions: PromotionNotification[],
  rotationIndex: number,
  nowMs: number = Date.now()
): PromotionNotification {
  const id = `auto-6h-${nowMs}-${rotationIndex}`;

  const offerProducts = products.filter(
    (p) => p.active && (p.isOnOffer || (p.compareAtBasePrice && p.compareAtBasePrice > p.basePrice))
  );
  const bestSellers = products.filter((p) => p.active && p.isBestSeller);
  const spotlightPool = offerProducts.length > 0 ? offerProducts : bestSellers;

  // Every 2nd cycle (even index), spotlight a real live discounted/best-selling product if available
  if (rotationIndex % 2 === 0 && spotlightPool.length > 0) {
    const product = spotlightPool[Math.floor(rotationIndex / 2) % spotlightPool.length];
    const hasDiscount =
      typeof product.compareAtBasePrice === 'number' &&
      product.compareAtBasePrice > product.basePrice;
    const discountPct = hasDiscount
      ? Math.round(
          ((product.compareAtBasePrice! - product.basePrice) / product.compareAtBasePrice!) * 100
        )
      : 0;

    return {
      id,
      discountLabel:
        discountPct >= 5
          ? `خصم ${discountPct}% الآن 🔥`
          : product.isOnOffer
            ? 'عرض ساخن الآن 🔥'
            : 'الأكثر طلباً ⭐',
      title: `لا تفوّت عرض «${product.name}»!`,
      message: hasDiscount
        ? `الآن بسعر ${formatEGP(product.basePrice)} بدلاً من ${formatEGP(product.compareAtBasePrice!)} — اطلبه فوراً قبل نفاد الكمية واستفد من السداد عند المرتب أو على 3 شهور!`
        : `متوفر الآن بسعر ${formatEGP(product.basePrice)} — من أكثر منتجات سند طلباً بين موظفي الشركات! اطلبه الآن مع توصيل سريع حتى باب منزلك.`,
      category: product.category || 'all',
      productId: product.id,
      active: true,
      createdBy: 'sanad_auto_6h',
    };
  }

  // Every 4th cycle (index % 4 === 3), highlight an active owner-authored store promotion if present
  const activeOwnerPromos = ownerPromotions.filter((p) => p.active && !p.id.startsWith('auto-6h-'));
  if (rotationIndex % 4 === 3 && activeOwnerPromos.length > 0) {
    const picked = activeOwnerPromos[Math.floor(rotationIndex / 4) % activeOwnerPromos.length];
    return {
      id,
      discountLabel: picked.discountLabel || 'عرض سند الحصري ✨',
      title: `تذكير بعرض مميز: ${picked.title}`,
      message: `${picked.message} — لا تفوّت الفرصة وتصفح العرض الآن!`,
      category: picked.category || 'all',
      productId: picked.productId || '',
      active: true,
      createdBy: 'sanad_auto_6h',
    };
  }

  // Otherwise rotate through warm, motivating Arabic store-wide templates
  const template = ENCOURAGING_TEMPLATES[rotationIndex % ENCOURAGING_TEMPLATES.length];
  return {
    id,
    discountLabel: template.discountLabel,
    title: template.title,
    message: template.message,
    category: template.category,
    productId: '',
    active: true,
    createdBy: 'sanad_auto_6h',
  };
}
