import { Product, RestockReminder } from '../types';

export const DAY_MS = 24 * 60 * 60 * 1000;
export const GUEST_RESTOCK_REMINDERS_KEY = 'sanad_guest_restock_reminders_v1';

export interface ConsumptionEstimate {
  recommendedDays: number;
  reason: string;
  quickOptions: number[];
}

function buildQuickOptions(recommendedDays: number): number[] {
  const candidates = new Set<number>([
    Math.max(2, Math.round(recommendedDays * 0.5)),
    recommendedDays,
    Math.min(180, Math.round(recommendedDays * 1.5)),
    Math.min(180, recommendedDays * 2),
  ]);

  // Ensure sensible spacing and 4 clean presets
  if (recommendedDays <= 7) {
    candidates.clear();
    [3, recommendedDays, 10, 14].forEach((d) => candidates.add(d));
  } else if (recommendedDays <= 15) {
    candidates.clear();
    [7, recommendedDays, 21, 30].forEach((d) => candidates.add(d));
  } else if (recommendedDays <= 35) {
    candidates.clear();
    [14, recommendedDays, 45, 60].forEach((d) => candidates.add(d));
  } else {
    candidates.clear();
    [30, recommendedDays, Math.min(180, recommendedDays + 15), Math.min(180, recommendedDays + 30)].forEach(
      (d) => candidates.add(d)
    );
  }

  return Array.from(candidates)
    .filter((d) => d >= 1 && d <= 180)
    .sort((a, b) => a - b)
    .slice(0, 4);
}

/**
 * Estimates a realistic household consumption cycle (in days) for a product
 * using its category, Arabic/English product keywords, and package size cues.
 */
export function estimateProductConsumption(
  product: Pick<Product, 'category' | 'name' | 'unitLabel' | 'description'>
): ConsumptionEstimate {
  const haystack = `${product.name} ${product.unitLabel} ${product.description}`.toLowerCase();
  const isLargePack =
    /(\b[2-9]\s*(كيلو|كجم|لتر|kg|l)\b|عبوة عائلية|حجم عائلي|جامبو|jumbo|اقتصادي|كرتونة|دستة|12\s*قطعة)/i.test(
      haystack
    );

  let recommendedDays = 14;
  let reason = 'معدل الاستهلاك المعتاد للأسرة';

  switch (product.category) {
    case 'fruits_veg': {
      if (/(بطاطس|بصل|ثوم|توم|بطاطا|جزر)/.test(haystack)) {
        recommendedDays = 10;
        reason = 'خضروات أساسية تحفظ لأكثر من أسبوع';
      } else {
        recommendedDays = 5;
        reason = 'خضار وفواكه طازجة يُفضّل تجديدها أسبوعياً';
      }
      break;
    }

    case 'meat_frozen': {
      if (/(مجمد|ناجتس|برجر|سجق|كفتة|استربس|بانيه|بطاطس مجمدة|خضار مجمد)/.test(haystack)) {
        recommendedDays = 14;
        reason = 'معدل استهلاك المجمدات كل أسبوعين';
      } else {
        recommendedDays = 7;
        reason = 'اللحوم والدواجن الطازجة تُجدد أسبوعياً';
      }
      break;
    }

    case 'spices': {
      if (/(كركديه|يانسون|نعناع|بابونج|أعشاب|اعشاب|ينسون|حلبة)/.test(haystack)) {
        recommendedDays = 30;
        reason = 'الأعشاب والمشروبات الطبيعية تُجدد شهرياً';
      } else {
        recommendedDays = 45;
        reason = 'التوابل والبهارات الطازجة تكفي نحو 6 أسابيع';
      }
      break;
    }

    case 'groceries': {
      if (/(لبن|حليب|زبادي|رايب|جبن|جبنة|بيض|عيش|خبز|توست|قشطة)/.test(haystack)) {
        recommendedDays = 7;
        reason = 'الألبان والمنتجات اليومية تُستهلك خلال أسبوع';
      } else if (/(مياه|ماء|عصير|بيبسي|كولا|مشروب|نسكافيه|قهوة|شاي)/.test(haystack)) {
        recommendedDays = isLargePack ? 21 : 12;
        reason = 'المشروبات اليومية تحتاج إعادة تعبئة منتظمة';
      } else if (/(زيت|سمن|سمنة|سكر|أرز|ارز|دقيق|مكرونة|صلصة|عسل|مربى|تونة|فول)/.test(haystack)) {
        recommendedDays = isLargePack ? 30 : 21;
        reason = 'أساسيات التموين والمطبخ الشهرية';
      } else {
        recommendedDays = isLargePack ? 25 : 14;
        reason = 'معدل استهلاك البقالة المعتاد';
      }
      break;
    }

    case 'detergents': {
      if (/(مناديل|ورق|رول|فويل|أكياس|اكياس|سفنج)/.test(haystack)) {
        recommendedDays = isLargePack ? 21 : 14;
        reason = 'الورقيات والمناديل تُجدد كل أسبوعين تقريباً';
      } else {
        recommendedDays = isLargePack ? 40 : 30;
        reason = 'مساحيق ومنظفات المنزل الشهرية';
      }
      break;
    }

    case 'personal_care': {
      if (/(معجون|أسنان|اسنان|صابون|مزيل|ديودرنت|شفرات|حلاقة)/.test(haystack)) {
        recommendedDays = 30;
        reason = 'مستلزمات العناية اليومية تُجدد شهرياً';
      } else {
        recommendedDays = 45;
        reason = 'الشامبو ومنتجات العناية تكفي نحو 6 أسابيع';
      }
      break;
    }

    case 'pharmacy': {
      recommendedDays = 30;
      reason = 'الفيتامينات والمستلزمات الصحية بدورة شهرية';
      break;
    }

    case 'baby_care': {
      if (/(حفاض|بامبرز|مولفيكس|بيبي جوي|مناديل مبللة|لبن أطفال|حليب أطفال)/.test(haystack)) {
        recommendedDays = isLargePack ? 21 : 14;
        reason = 'احتياجات الطفل الأساسية تُجدد كل أسبوعين';
      } else {
        recommendedDays = 25;
        reason = 'منتجات العناية بالطفل';
      }
      break;
    }

    case 'kids_supplies': {
      recommendedDays = 30;
      reason = 'معدل التجديد المعتاد لمستلزمات الأطفال';
      break;
    }

    case 'kids_toys': {
      recommendedDays = 60;
      reason = 'مناسبة لتجديد الهدايا والألعاب التعليمية حسب عمر الطفل';
      break;
    }

    case 'cosmetics': {
      recommendedDays = 60;
      reason = 'منتجات التجميل والعطور تُجدد كل شهرين تقريباً';
      break;
    }

    case 'school_supplies': {
      recommendedDays = 60;
      reason = 'معدل استهلاك الأدوات والقرطاسية الدراسية';
      break;
    }

    case 'gifts_occasions': {
      recommendedDays = 30;
      reason = 'تذكير شهري لمناسباتك القادمة';
      break;
    }

    default: {
      recommendedDays = isLargePack ? 30 : 14;
      reason = 'معدل الاستهلاك التقديري لهذا المنتج';
      break;
    }
  }

  return {
    recommendedDays,
    reason,
    quickOptions: buildQuickOptions(recommendedDays),
  };
}

export function formatRestockDaysLabel(days: number): string {
  if (days === 1) return 'يوم واحد';
  if (days === 2) return 'يومين';
  if (days >= 3 && days <= 10) return `${days} أيام`;
  return `${days} يوماً`;
}

export function formatNextReminderDate(epochMs: number): string {
  try {
    return new Date(epochMs).toLocaleDateString('ar-EG', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  } catch {
    return '';
  }
}

export function loadGuestRestockReminders(): RestockReminder[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(GUEST_RESTOCK_REMINDERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is RestockReminder =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as RestockReminder).productId === 'string' &&
        typeof (item as RestockReminder).intervalDays === 'number' &&
        typeof (item as RestockReminder).nextRemindAtMs === 'number'
    );
  } catch {
    return [];
  }
}

export function saveGuestRestockReminders(reminders: RestockReminder[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(GUEST_RESTOCK_REMINDERS_KEY, JSON.stringify(reminders));
  } catch {
    // Ignore storage quota errors
  }
}
