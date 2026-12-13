import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Plus,
  RefreshCw,
  Send,
  ShoppingBag,
  Sparkles,
  AlertCircle,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { CartItem, getCategoryName, PaymentMethod, Product } from '../types';
import { calculateFinalUnitPrice, CartRewardStatus, formatEGP } from '../utils/pricing';
import { triggerHaptic } from '../utils/appExperience';
import { useLanguage } from '../i18n/LanguageContext';
import { auth } from '../lib/firebase';

interface CartSmartAssistantProps {
  open: boolean;
  items: CartItem[];
  products: Product[];
  paymentMethod: PaymentMethod;
  reward: CartRewardStatus;
  onAddProduct: (product: Product, qty?: number) => void;
}

type FocusMode = 'auto' | 'cleaning' | 'reward';

interface SmartSuggestionItem {
  productId: string;
  reason: string;
  pairingTag: string;
}

interface SmartAssistantResponse {
  headline: string;
  bundleTip: string;
  suggestions: SmartSuggestionItem[];
}

const COMPLEMENTARY_CATEGORY_MAP: Record<string, string[]> = {
  fruits_veg: ['cleaners', 'tissues', 'cooking', 'dairy_eggs', 'bakery'],
  meat_frozen: ['sauces', 'cleaners', 'fruits_veg', 'cooking', 'bakery'],
  cooking: ['cleaners', 'tissues', 'sauces', 'dairy_eggs', 'snacks'],
  dairy_eggs: ['milk', 'bakery', 'hot_drinks', 'snacks', 'tissues'],
  milk: ['dairy_eggs', 'hot_drinks', 'snacks', 'bakery'],
  cold_drinks: ['snacks', 'water', 'tissues', 'dairy_eggs'],
  hot_drinks: ['milk', 'snacks', 'bakery', 'water'],
  water: ['cold_drinks', 'hot_drinks', 'tissues', 'snacks'],
  snacks: ['cold_drinks', 'hot_drinks', 'tissues', 'dairy_eggs'],
  sauces: ['cooking', 'canned_fish', 'cleaners', 'tissues'],
  canned_fish: ['sauces', 'cooking', 'cleaners', 'tissues'],
  spices: ['cooking', 'sauces', 'fruits_veg', 'cleaners'],
  bakery: ['dairy_eggs', 'oriental_sweets', 'tissues', 'restaurants_cafes'],
  restaurants_cafes: ['cold_drinks', 'tissues', 'oriental_sweets', 'personal_care'],
  oriental_sweets: ['hot_drinks', 'tissues', 'gifts_occasions', 'bakery'],
  cleaners: ['tissues', 'personal_care', 'cooking', 'pharmacy', 'baby_care'],
  tissues: ['cleaners', 'personal_care', 'baby_care', 'snacks'],
  personal_care: ['cleaners', 'tissues', 'cosmetics', 'pharmacy'],
  pharmacy: ['personal_care', 'tissues', 'baby_care', 'cleaners'],
  cosmetics: ['personal_care', 'gifts_occasions', 'tissues'],
  baby_care: ['kids_supplies', 'tissues', 'personal_care', 'pharmacy'],
  kids_supplies: ['baby_care', 'kids_toys', 'tissues'],
  kids_toys: ['kids_supplies', 'school_supplies', 'gifts_occasions'],
  school_supplies: ['kids_toys', 'snacks', 'bakery'],
  gifts_occasions: ['oriental_sweets', 'cosmetics', 'personal_care'],
  pet_supplies: ['cleaners', 'tissues', 'personal_care'],
};

const FOOD_CATEGORIES = new Set([
  'fruits_veg',
  'meat_frozen',
  'spices',
  'cooking',
  'dairy_eggs',
  'milk',
  'canned_fish',
  'sauces',
  'snacks',
  'cold_drinks',
  'hot_drinks',
  'water',
  'bakery',
  'restaurants_cafes',
  'oriental_sweets',
]);

function selectSmartCandidates(
  allProducts: Product[],
  cartItems: CartItem[],
  focusMode: FocusMode,
  reward: CartRewardStatus
): Product[] {
  const cartProductIds = new Set(cartItems.map((i) => i.product.id));
  const cartCategories = new Set(cartItems.map((i) => i.product.category));
  const hasFoodInCart = Array.from(cartCategories).some((c) => FOOD_CATEGORIES.has(c));

  const available = allProducts.filter(
    (p) =>
      p.active !== false &&
      p.stock > 0 &&
      !cartProductIds.has(p.id) &&
      p.basePrice > 0 &&
      Boolean(p.name?.trim())
  );

  if (available.length === 0) return [];

  const priorityCategories: string[] = [];
  if (focusMode === 'cleaning') {
    priorityCategories.push('cleaners', 'tissues', 'personal_care', 'pharmacy');
  } else {
    if (hasFoodInCart && !cartCategories.has('cleaners')) {
      priorityCategories.push('cleaners', 'tissues');
    }
    for (const cat of cartCategories) {
      const comps = COMPLEMENTARY_CATEGORY_MAP[cat] || ['cleaners', 'tissues', 'cooking', 'personal_care'];
      for (const comp of comps) {
        if (!priorityCategories.includes(comp)) {
          priorityCategories.push(comp);
        }
      }
    }
    for (const fallback of ['cleaners', 'tissues', 'cooking', 'snacks', 'personal_care']) {
      if (!priorityCategories.includes(fallback)) {
        priorityCategories.push(fallback);
      }
    }
  }

  const targetPriceHint =
    focusMode === 'reward'
      ? !reward.freeShippingUnlocked
        ? reward.remainingForFreeShippingEgp
        : !reward.extraDiscountUnlocked
          ? reward.remainingForExtraDiscountEgp
          : 0
      : 0;

  const picked: Product[] = [];
  const pickedIds = new Set<string>();

  const addFromBucket = (bucket: Product[], limit: number) => {
    const sorted = [...bucket].sort((a, b) => {
      if (targetPriceHint > 0) {
        const diffA = Math.abs(a.basePrice - targetPriceHint);
        const diffB = Math.abs(b.basePrice - targetPriceHint);
        if (diffA !== diffB) return diffA - diffB;
      }
      const offerScore = (b.isOnOffer ? 1 : 0) - (a.isOnOffer ? 1 : 0);
      if (offerScore !== 0) return offerScore;
      return a.basePrice - b.basePrice;
    });

    let count = 0;
    for (const p of sorted) {
      if (pickedIds.has(p.id)) continue;
      picked.push(p);
      pickedIds.add(p.id);
      count++;
      if (count >= limit || picked.length >= 65) break;
    }
  };

  // Guarantee diverse coverage across complementary categories (e.g. detergents + pantry + care)
  const perCategoryLimit = focusMode === 'cleaning' ? 28 : 12;
  for (const catId of priorityCategories) {
    const catBucket = available.filter((p) => p.category === catId);
    if (catBucket.length > 0) {
      addFromBucket(catBucket, perCategoryLimit);
    }
    if (picked.length >= 65) break;
  }

  // Top up if catalog has fewer items in priority categories
  if (picked.length < 30) {
    addFromBucket(available, 65 - picked.length);
  }

  return picked.slice(0, 65);
}

export function CartSmartAssistant({
  open,
  items,
  products,
  paymentMethod,
  reward,
  onAddProduct,
}: CartSmartAssistantProps) {
  const { isEn } = useLanguage();
  const [expanded, setExpanded] = useState(true);
  const [focusMode, setFocusMode] = useState<FocusMode>('auto');
  const [customAsk, setCustomAsk] = useState('');
  const [activeCustomAsk, setActiveCustomAsk] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [data, setData] = useState<SmartAssistantResponse | null>(null);
  const [justAddedIds, setJustAddedIds] = useState<Set<string>>(new Set());

  const cacheRef = useRef<Map<string, SmartAssistantResponse>>(new Map());
  const abortRef = useRef<AbortController | null>(null);

  const productsById = useMemo(
    () => new Map(products.map((p) => [p.id, p])),
    [products]
  );

  const cartSignature = useMemo(
    () =>
      items
        .map((i) => i.product.id)
        .sort()
        .join('|'),
    [items]
  );

  const hasRewardTarget =
    !reward.freeShippingUnlocked || !reward.extraDiscountUnlocked;

  const fetchSuggestions = useCallback(
    async (forceRefresh = false, overrideAsk?: string) => {
      if (!open || items.length === 0 || products.length === 0) return;

      const askText = (overrideAsk !== undefined ? overrideAsk : activeCustomAsk).trim();
      const cacheKey = `${cartSignature}::${focusMode}::${askText}::${isEn ? 'en' : 'ar'}`;

      if (!forceRefresh && cacheRef.current.has(cacheKey)) {
        setData(cacheRef.current.get(cacheKey)!);
        setErrorText(null);
        setLoading(false);
        return;
      }

      const candidates = selectSmartCandidates(products, items, focusMode, reward);
      if (candidates.length === 0) {
        setData(null);
        return;
      }

      if (abortRef.current) {
        abortRef.current.abort();
      }
      const controller = new AbortController();
      abortRef.current = controller;

      setLoading(true);
      setErrorText(null);

      try {
        const idToken = await auth.currentUser?.getIdToken().catch(() => '');
        if (!idToken) {
          setData(null);
          setErrorText(
            isEn
              ? 'Sign in to your Sanad account to unlock Smart Cart suggestions.'
              : 'سجّل دخولك بحسابك في سند لتفعيل ترشيحات مساعد السلة الذكي.'
          );
          setLoading(false);
          return;
        }

        const res = await fetch('/api/smart-cart-assistant', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          signal: controller.signal,
          body: JSON.stringify({
            lang: isEn ? 'en' : 'ar',
            focusMode,
            customAsk: askText,
            rewardHint: {
              freeShippingUnlocked: reward.freeShippingUnlocked,
              extraDiscountUnlocked: reward.extraDiscountUnlocked,
              remainingForFreeShippingEgp: reward.remainingForFreeShippingEgp,
              remainingForFreeShippingUnits: reward.remainingForFreeShippingUnits,
              remainingForExtraDiscountEgp: reward.remainingForExtraDiscountEgp,
              remainingForExtraDiscountUnits: reward.remainingForExtraDiscountUnits,
            },
            cartItems: items.map((item) => ({
              id: item.product.id,
              name: item.product.name,
              category: item.product.category,
              categoryName: getCategoryName(item.product.category),
              unitLabel: item.selectedUnitLabel || item.product.unitLabel,
              priceEgp: calculateFinalUnitPrice(item.product.basePrice, paymentMethod),
              quantity: item.quantity,
            })),
            candidateProducts: candidates.map((p) => ({
              id: p.id,
              name: p.name,
              category: p.category,
              categoryName: getCategoryName(p.category),
              unitLabel: p.unitLabel,
              priceEgp: calculateFinalUnitPrice(p.basePrice, paymentMethod),
              isOffer: Boolean(p.isOnOffer),
            })),
          }),
        });

        const payload = (await res.json()) as Partial<SmartAssistantResponse> & {
          messageAr?: string;
          messageEn?: string;
          error?: string;
        };

        if (!res.ok) {
          throw new Error(
            (isEn ? payload.messageEn : payload.messageAr) ||
              (isEn
                ? 'Could not load smart suggestions right now.'
                : 'تعذر تحميل اقتراحات مساعد سند الذكي حالياً.')
          );
        }

        const result: SmartAssistantResponse = {
          headline: payload.headline || '',
          bundleTip: payload.bundleTip || '',
          suggestions: Array.isArray(payload.suggestions) ? payload.suggestions : [],
        };

        cacheRef.current.set(cacheKey, result);
        if (cacheRef.current.size > 24) {
          const oldestKey = cacheRef.current.keys().next().value;
          if (oldestKey) cacheRef.current.delete(oldestKey);
        }
        setData(result);
      } catch (err) {
        if ((err as { name?: string } | null)?.name === 'AbortError') return;
        const msg =
          err instanceof Error && err.message
            ? err.message
            : isEn
              ? 'Could not reach Sanad Smart Assistant.'
              : 'تعذر الاتصال بمساعد سند الذكي حالياً.';
        setErrorText(msg);
      } finally {
        if (abortRef.current === controller) {
          setLoading(false);
        }
      }
    },
    [
      open,
      items,
      products,
      cartSignature,
      focusMode,
      activeCustomAsk,
      isEn,
      reward,
      paymentMethod,
    ]
  );

  // Debounced auto-fetch when drawer opens or cart contents / focus mode change
  useEffect(() => {
    if (!open || items.length === 0 || !expanded) return;
    const timer = window.setTimeout(() => {
      void fetchSuggestions(false);
    }, 380);
    return () => {
      window.clearTimeout(timer);
    };
  }, [open, cartSignature, focusMode, activeCustomAsk, expanded, fetchSuggestions, items.length]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const resolvedSuggestions = useMemo(() => {
    if (!data?.suggestions) return [];
    const cartIds = new Set(items.map((i) => i.product.id));
    return data.suggestions
      .map((s) => {
        const product = productsById.get(s.productId);
        if (!product || product.active === false || product.stock <= 0) return null;
        return {
          ...s,
          product,
          alreadyInCart: cartIds.has(product.id),
          finalPrice: calculateFinalUnitPrice(product.basePrice, paymentMethod),
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [data, items, productsById, paymentMethod]);

  const unaddedSuggestions = useMemo(
    () => resolvedSuggestions.filter((s) => !s.alreadyInCart),
    [resolvedSuggestions]
  );

  const bundleAddTotal = useMemo(
    () => unaddedSuggestions.reduce((sum, s) => sum + s.finalPrice, 0),
    [unaddedSuggestions]
  );

  const handleQuickAdd = (product: Product) => {
    onAddProduct(product, 1);
    triggerHaptic('light');
    setJustAddedIds((prev) => {
      const next = new Set(prev);
      next.add(product.id);
      return next;
    });
  };

  const handleAddAllSuggestions = () => {
    if (unaddedSuggestions.length === 0) return;
    for (const s of unaddedSuggestions) {
      onAddProduct(s.product, 1);
    }
    triggerHaptic('success');
    setJustAddedIds((prev) => {
      const next = new Set(prev);
      for (const s of unaddedSuggestions) {
        next.add(s.product.id);
      }
      return next;
    });
  };

  const handleAskSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = customAsk.trim();
    setActiveCustomAsk(cleaned);
    void fetchSuggestions(true, cleaned);
  };

  if (items.length === 0) return null;

  return (
    <section
      aria-label={isEn ? 'Sanad Smart Cart Assistant' : 'مساعد سند الذكي لاقتراحات السلة'}
      className="rounded-2xl border border-amber-200/90 bg-gradient-to-b from-amber-50/65 to-white overflow-hidden"
    >
      {/* Header */}
      <div className="px-4 py-3 bg-[#13202C] text-white flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-[#C86D24] text-white flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h3 className="font-display text-xs font-extrabold truncate">
                {isEn ? 'Sanad Smart Assistant' : 'مساعد سند الذكي'}
              </h3>
              <span className="text-[10px] font-bold text-amber-300 shrink-0">
                {isEn ? 'Smart Picks' : 'مكملات سلتك'}
              </span>
            </div>
            <p className="text-[10px] text-slate-300 truncate">
              {isEn
                ? 'Tailored complementary items based on your cart'
                : 'يقترح لك مكملات ذكية بناءً على أصناف سلتك الحالية'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            disabled={loading}
            onClick={() => void fetchSuggestions(true)}
            title={isEn ? 'Refresh suggestions' : 'تحديث الاقتراحات'}
            aria-label={isEn ? 'Refresh suggestions' : 'تحديث الاقتراحات'}
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer disabled:opacity-40"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-label={expanded ? 'طي المساعد' : 'فتح المساعد'}
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="p-3.5 space-y-3">
          {/* Mode Quick Filters */}
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                {
                  id: 'auto' as FocusMode,
                  labelAr: 'مكملات تلقائية',
                  labelEn: 'Smart Pairings',
                },
                {
                  id: 'cleaning' as FocusMode,
                  labelAr: 'منظفات ومستلزمات البيت',
                  labelEn: 'Cleaning & Home',
                },
                ...(hasRewardTarget
                  ? [
                      {
                        id: 'reward' as FocusMode,
                        labelAr: !reward.freeShippingUnlocked
                          ? 'إكمال خصم 40 ج.م الفوري'
                          : 'تفعيل الخصم الإضافي 3%',
                        labelEn: !reward.freeShippingUnlocked
                          ? 'Unlock 40 EGP Discount'
                          : 'Unlock Extra 3% Discount',
                      },
                    ]
                  : []),
              ] as Array<{ id: FocusMode; labelAr: string; labelEn: string }>
            ).map((chip) => {
              const active = focusMode === chip.id && !activeCustomAsk;
              return (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => {
                    setFocusMode(chip.id);
                    setActiveCustomAsk('');
                    setCustomAsk('');
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#C86D24] text-white border-[#C86D24]'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-[#C86D24] hover:text-[#C86D24]'
                  }`}
                >
                  {isEn ? chip.labelEn : chip.labelAr}
                </button>
              );
            })}
          </div>

          {/* Ask Sanad Smart Assistant Input */}
          <form onSubmit={handleAskSubmit} className="flex items-center gap-1.5">
            <input
              type="text"
              maxLength={140}
              value={customAsk}
              onChange={(e) => setCustomAsk(e.target.value)}
              placeholder={
                isEn
                  ? 'Ask: e.g. what am I missing for dinner or cleaning?'
                  : 'اسأل مساعد سند: مثلاً ناقصني إيه للطبخ أو التنظيف؟'
              }
              className="flex-1 min-w-0 px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24] text-[#13202C] placeholder:text-slate-400"
            />
            <button
              type="submit"
              disabled={loading || customAsk.trim().length < 2}
              aria-label={isEn ? 'Ask assistant' : 'إرسال السؤال'}
              className="inline-flex items-center justify-center px-2.5 py-1.5 rounded-lg bg-[#13202C] hover:bg-[#1E3142] text-white text-xs font-bold disabled:opacity-40 transition-colors cursor-pointer shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>

          {/* Loading Skeleton */}
          {loading && (
            <div className="space-y-2" aria-busy="true">
              <div className="text-[11px] font-semibold text-[#9A4E12] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 animate-pulse" />
                <span>
                  {isEn
                    ? 'Analyzing your cart for smart complementary picks...'
                    : 'جاري تحليل أصناف سلتك لاقتراح أفضل المكملات...'}
                </span>
              </div>
              {[0, 1, 2].map((idx) => (
                <div
                  key={idx}
                  className="flex items-center gap-2.5 p-2.5 rounded-xl bg-white border border-slate-100 animate-pulse"
                >
                  <div className="w-12 h-12 rounded-lg bg-slate-200 shrink-0" />
                  <div className="flex-1 space-y-1.5">
                    <div className="h-3 bg-slate-200 rounded w-3/4" />
                    <div className="h-2.5 bg-slate-100 rounded w-full" />
                  </div>
                  <div className="w-16 h-7 bg-slate-200 rounded-lg shrink-0" />
                </div>
              ))}
            </div>
          )}

          {/* Error State */}
          {!loading && errorText && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 space-y-2">
              <div className="flex items-start gap-2 text-xs font-semibold leading-relaxed">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>{errorText}</span>
              </div>
              <button
                type="button"
                onClick={() => void fetchSuggestions(true)}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-white border border-rose-300 text-[11px] font-bold text-rose-800 hover:bg-rose-100 transition-colors cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
                <span>{isEn ? 'Retry' : 'إعادة المحاولة'}</span>
              </button>
            </div>
          )}

          {/* Results */}
          {!loading && !errorText && data && (
            <div className="space-y-2.5">
              {data.headline && (
                <p className="text-xs font-bold text-[#13202C] leading-relaxed">
                  {data.headline}
                </p>
              )}

              {resolvedSuggestions.length === 0 ? (
                <div className="p-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-600 text-center">
                  {isEn
                    ? 'Your cart already looks well-rounded! Tap refresh for more ideas.'
                    : 'سلتك متكاملة بالفعل! يمكنك الضغط على تحديث لاقتراحات إضافية.'}
                </div>
              ) : (
                <div className="space-y-2">
                  {resolvedSuggestions.map((item) => {
                    const isAdded = item.alreadyInCart || justAddedIds.has(item.product.id);
                    return (
                      <div
                        key={item.product.id}
                        className="flex items-center gap-2.5 p-2.5 rounded-xl bg-white border border-slate-200/90 hover:border-[#C86D24]/60 transition-colors"
                      >
                        <div className="w-12 h-12 rounded-lg overflow-hidden bg-slate-100 shrink-0">
                          <img
                            src={item.product.imageUrl}
                            alt={item.product.name}
                            loading="lazy"
                            decoding="async"
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-xs font-bold text-[#13202C] line-clamp-1">
                              {item.product.name}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-600 line-clamp-2 leading-snug mt-0.5">
                            {item.reason}
                          </p>
                          <div className="flex items-center gap-2 mt-1 flex-wrap">
                            <span className="font-mono-nums text-xs font-extrabold text-[#C86D24]">
                              {formatEGP(item.finalPrice)}
                            </span>
                            {item.pairingTag && (
                              <span className="text-[10px] font-semibold text-slate-500">
                                · {item.pairingTag}
                              </span>
                            )}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleQuickAdd(item.product)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            isAdded
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100'
                              : 'bg-[#13202C] hover:bg-[#C86D24] text-white'
                          }`}
                        >
                          {isAdded ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              <span>{isEn ? 'Added' : 'أُضيف'}</span>
                            </>
                          ) : (
                            <>
                              <Plus className="w-3.5 h-3.5" />
                              <span>{isEn ? 'Add' : 'أضف'}</span>
                            </>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Footer tip + One-tap Add All bundle button */}
              {(data.bundleTip || unaddedSuggestions.length >= 2) && (
                <div className="pt-1.5 border-t border-amber-200/70 flex flex-col gap-2">
                  {data.bundleTip && (
                    <p className="text-[11px] font-medium text-[#7C3F0E] leading-relaxed">
                      {data.bundleTip}
                    </p>
                  )}
                  {unaddedSuggestions.length >= 2 && (
                    <button
                      type="button"
                      onClick={handleAddAllSuggestions}
                      className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-xs font-extrabold transition-colors cursor-pointer"
                    >
                      <ShoppingBag className="w-3.5 h-3.5" />
                      <span>
                        {isEn
                          ? `Add all ${unaddedSuggestions.length} picks (${formatEGP(bundleAddTotal)})`
                          : `إضافة كل المكملات (${unaddedSuggestions.length} أصناف · ${formatEGP(bundleAddTotal)})`}
                      </span>
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
