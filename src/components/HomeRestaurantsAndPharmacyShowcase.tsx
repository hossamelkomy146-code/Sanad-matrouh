import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Baby,
  ChevronLeft,
  ChevronRight,
  HeartPulse,
  Pill,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  UtensilsCrossed,
} from 'lucide-react';
import { PaymentMethod, Product, RestaurantProfile } from '../types';
import {
  PHARMACY_GROUPS,
  PHARMACY_SUB_TO_GROUP,
  PharmacyGroupId,
} from '../data/pharmacyMedicinesProducts';
import { calculateFinalUnitPrice, formatEGP } from '../utils/pricing';
import { useLanguage } from '../i18n/LanguageContext';

interface HomeRestaurantsStripProps {
  restaurants: RestaurantProfile[];
  onSelectRestaurant: (restaurant: RestaurantProfile) => void;
  onViewAllRestaurants: () => void;
}

/**
 * Animated horizontal restaurants & cafes icon strip on the homepage,
 * mirroring the visual language of TopShoppingCategoriesStrip with smooth
 * continuous glide + gentle staggered floating icons + full manual swipe/arrows.
 */
export function HomeRestaurantsStrip({
  restaurants,
  onSelectRestaurant,
  onViewAllRestaurants,
}: HomeRestaurantsStripProps) {
  const { isEn } = useLanguage();
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const pausedUntilRef = useRef<number>(0);
  const isHoveredRef = useRef<boolean>(false);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  const visibleRestaurants = useMemo(() => {
    const active = restaurants.filter(
      (r) => r.active && r.directorySection !== 'oriental_sweets'
    );
    // Prioritize entries that have a dedicated logoUrl so the icon strip looks super crisp
    return [...active].sort((a, b) => {
      const aLogo = a.logoUrl ? 1 : 0;
      const bLogo = b.logoUrl ? 1 : 0;
      if (aLogo !== bLogo) return bLogo - aLogo;
      return (b.initialRating || 0) - (a.initialRating || 0);
    });
  }, [restaurants]);

  const shouldAutoLoop = visibleRestaurants.length >= 6;
  const loopItems = useMemo(
    () =>
      shouldAutoLoop
        ? [...visibleRestaurants, ...visibleRestaurants]
        : visibleRestaurants,
    [visibleRestaurants, shouldAutoLoop]
  );

  useEffect(() => {
    const el = scrollRef.current;
    if (!el || !shouldAutoLoop) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    let rafId = 0;
    let lastTs = 0;
    let carry = 0;
    const SPEED_PX_PER_SEC = 34;

    const tick = (ts: number) => {
      if (!lastTs) lastTs = ts;
      const dt = Math.min(48, ts - lastTs);
      lastTs = ts;

      const now = Date.now();
      if (!isHoveredRef.current && now >= pausedUntilRef.current) {
        const halfWidth = el.scrollWidth / 2;
        if (halfWidth > el.clientWidth + 20) {
          carry += (SPEED_PX_PER_SEC * dt) / 1000;
          if (carry >= 1) {
            const step = Math.floor(carry);
            carry -= step;
            el.scrollLeft += step;
            if (el.scrollLeft >= halfWidth) {
              el.scrollLeft -= halfWidth;
            }
          }
        }
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [shouldAutoLoop, visibleRestaurants.length]);

  if (visibleRestaurants.length === 0) return null;

  const pauseBriefly = (ms = 2600) => {
    pausedUntilRef.current = Date.now() + ms;
  };

  function scrollByOffset(direction: 'prev' | 'next') {
    const el = scrollRef.current;
    if (!el) return;
    pauseBriefly(3200);
    const step = Math.max(220, Math.round(el.clientWidth * 0.6));
    const delta = direction === 'next' ? step : -step;
    el.scrollBy({ left: delta, behavior: 'smooth' });
  }

  return (
    <section
      aria-label={isEn ? 'Restaurants & Cafes' : 'المطاعم والكافيهات'}
      className="relative bg-white border border-slate-200/80 rounded-2xl px-2.5 sm:px-4 py-3 shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
    >
      {/* Clean Header Row */}
      <div className="flex items-center justify-between gap-3 px-0.5 mb-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-xl bg-[#C86D24]/10 text-[#C86D24] flex items-center justify-center shrink-0">
            <UtensilsCrossed className="w-4 h-4" />
          </div>
          <div className="flex items-baseline gap-1.5 min-w-0">
            <h2 className="font-display text-sm sm:text-base font-extrabold text-[#13202C] truncate">
              {isEn ? 'Restaurants & Cafes' : 'المطاعم والكافيهات'}
            </h2>
            <span className="hidden sm:inline text-[11px] font-semibold text-slate-500 whitespace-nowrap font-mono-nums">
              · {visibleRestaurants.length} {isEn ? 'places' : 'مطعم وكافيه'}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onViewAllRestaurants}
          className="inline-flex items-center gap-1 text-xs font-extrabold text-[#C86D24] hover:text-[#9A4E12] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span>{isEn ? 'View All' : 'عرض الكل'}</span>
          <ChevronLeft className={`w-3.5 h-3.5 ${isEn ? 'rotate-180' : ''}`} />
        </button>
      </div>

      {/* Scrollable Auto-Gliding Track (dir="ltr" guarantees consistent scrollLeft across all browsers) */}
      <div
        className="relative"
        onMouseEnter={() => {
          isHoveredRef.current = true;
        }}
        onMouseLeave={() => {
          isHoveredRef.current = false;
        }}
      >
        <button
          type="button"
          onClick={() => scrollByOffset('prev')}
          aria-label={isEn ? 'Previous restaurants' : 'المطاعم السابقة'}
          className="hidden md:flex items-center justify-center w-7 h-7 rounded-full bg-white/95 hover:bg-slate-50 border border-slate-200 text-[#13202C] shadow-xs absolute right-0.5 top-[36%] -translate-y-1/2 z-10 cursor-pointer"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => scrollByOffset('next')}
          aria-label={isEn ? 'Next restaurants' : 'المطاعم التالية'}
          className="hidden md:flex items-center justify-center w-7 h-7 rounded-full bg-white/95 hover:bg-slate-50 border border-slate-200 text-[#13202C] shadow-xs absolute left-0.5 top-[36%] -translate-y-1/2 z-10 cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        <div
          ref={scrollRef}
          dir="ltr"
          onTouchStart={() => pauseBriefly(3800)}
          onPointerDown={() => pauseBriefly(3400)}
          onWheel={() => pauseBriefly(2800)}
          className="flex items-start gap-2.5 sm:gap-3.5 overflow-x-auto px-0.5 md:px-7 pt-1 pb-0.5 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
        >
          {loopItems.map((restaurant, index) => {
            const imgSrc = restaurant.logoUrl || restaurant.imageUrl;
            const isBroken = Boolean(brokenImages[restaurant.id]);
            const animDelayMs = (index % 7) * 260;

            return (
              <button
                key={`${restaurant.id}-${index}`}
                type="button"
                dir={isEn ? 'ltr' : 'rtl'}
                onClick={() => onSelectRestaurant(restaurant)}
                title={restaurant.name}
                className="group flex flex-col items-center gap-1.5 w-[74px] sm:w-[84px] shrink-0 cursor-pointer focus-visible:outline-none"
              >
                <div
                  style={{ animationDelay: `${animDelayMs}ms` }}
                  className="sanad-restaurant-icon-float sanad-light-surface w-15 h-15 sm:w-[68px] sm:h-[68px] rounded-2xl border border-slate-200/90 p-1.5 overflow-hidden flex items-center justify-center shadow-[0_2px_8px_rgba(15,23,42,0.05)] transition-all duration-200 group-hover:-translate-y-1 group-hover:border-[#C86D24] group-hover:shadow-[0_6px_16px_rgba(200,109,36,0.16)]"
                >
                  {!isBroken && imgSrc ? (
                    <img
                      src={imgSrc}
                      alt={restaurant.name}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setBrokenImages((prev) => ({
                          ...prev,
                          [restaurant.id]: true,
                        }))
                      }
                      className="w-full h-full object-contain rounded-xl transition-transform duration-200 group-hover:scale-108"
                    />
                  ) : (
                    <UtensilsCrossed className="w-6 h-6 text-[#C86D24]" />
                  )}
                </div>
                <span className="text-[11px] sm:text-[11.5px] font-bold text-[#13202C] group-hover:text-[#C86D24] text-center leading-tight line-clamp-2 w-full transition-colors">
                  {restaurant.name}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}

interface HomePharmacyShowcaseProps {
  pharmacyProducts: Product[];
  paymentMethod: PaymentMethod;
  onOpenPharmacy: (groupId?: 'all' | PharmacyGroupId) => void;
  onViewProduct: (product: Product) => void;
}

const PHARMACY_QUICK_GROUPS: Array<{
  id: PharmacyGroupId;
  labelAr: string;
  labelEn: string;
  Icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'shop_by_symptoms',
    labelAr: 'حسب الأعراض',
    labelEn: 'By Symptoms',
    Icon: Stethoscope,
  },
  {
    id: 'vitamins_supplements',
    labelAr: 'فيتامينات ومكملات',
    labelEn: 'Vitamins',
    Icon: Sparkles,
  },
  {
    id: 'daily_care',
    labelAr: 'العناية اليومية',
    labelEn: 'Daily Care',
    Icon: ShieldCheck,
  },
  {
    id: 'mother_baby',
    labelAr: 'الأم والطفل',
    labelEn: 'Mom & Baby',
    Icon: Baby,
  },
  {
    id: 'painkillers',
    labelAr: 'مسكنات وعلاجات',
    labelEn: 'Pain Relief',
    Icon: Pill,
  },
  {
    id: 'hair_care',
    labelAr: 'العناية بالشعر',
    labelEn: 'Hair Care',
    Icon: HeartPulse,
  },
];

/**
 * Chic medical-luxury promotional showcase for Sanad Pharmacy directly below
 * the restaurants strip on the homepage, highlighting full catalog coverage,
 * direct department shortcuts, and real featured pharmacy products.
 */
export function HomePharmacyShowcase({
  pharmacyProducts,
  paymentMethod,
  onOpenPharmacy,
  onViewProduct,
}: HomePharmacyShowcaseProps) {
  const { isEn } = useLanguage();
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  const featuredProducts = useMemo(() => {
    const withImages = pharmacyProducts.filter(
      (p) => p.active && p.basePrice > 0 && Boolean(p.imageUrl)
    );
    if (withImages.length === 0) return [];

    // Pick 4 diverse, recognizable items across different pharmacy groups
    const preferredGroups: PharmacyGroupId[] = [
      'vitamins_supplements',
      'daily_care',
      'hair_care',
      'mother_baby',
      'cold_flu',
      'painkillers',
    ];
    const chosen: Product[] = [];
    const seenIds = new Set<string>();

    for (const groupId of preferredGroups) {
      if (chosen.length >= 4) break;
      const match =
        withImages.find(
          (p) =>
            !seenIds.has(p.id) &&
            p.isBestSeller &&
            p.menuCategory &&
            PHARMACY_SUB_TO_GROUP[p.menuCategory] === groupId
        ) ||
        withImages.find(
          (p) =>
            !seenIds.has(p.id) &&
            p.menuCategory &&
            PHARMACY_SUB_TO_GROUP[p.menuCategory] === groupId
        );
      if (match) {
        chosen.push(match);
        seenIds.add(match.id);
      }
    }

    for (const p of withImages) {
      if (chosen.length >= 4) break;
      if (!seenIds.has(p.id)) {
        chosen.push(p);
        seenIds.add(p.id);
      }
    }
    return chosen;
  }, [pharmacyProducts]);

  const totalCount = pharmacyProducts.length;
  const totalGroups = PHARMACY_GROUPS.length;

  return (
    <section
      aria-labelledby="heading-home-pharmacy-promo"
      className="sanad-pharmacy-shell relative overflow-hidden rounded-2xl border border-teal-200/85 bg-white shadow-[0_10px_30px_-16px_rgba(15,118,110,0.22)]"
    >
      {/* Subtle architectural top hairline accent */}
      <div
        aria-hidden="true"
        className="h-1 w-full bg-gradient-to-l from-[#0F766E] via-[#14B8A6] to-[#0D5F59]"
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
        {/* Editorial Content & Quick Department Shortcuts */}
        <div className="lg:col-span-7 p-4 sm:p-6 flex flex-col justify-between gap-4">
          <div className="space-y-2.5">
            {/* Clean unboxed eyebrow with crisp dot separators */}
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-extrabold text-[#0F766E]">
              <span className="inline-flex items-center gap-1.5">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  className="w-4 h-4 shrink-0"
                  aria-hidden="true"
                >
                  <rect
                    x="3"
                    y="3"
                    width="18"
                    height="18"
                    rx="5"
                    fill="currentColor"
                    opacity="0.14"
                  />
                  <path
                    d="M12 7.5V16.5M7.5 12H16.5"
                    stroke="currentColor"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                  />
                </svg>
                <span>{isEn ? 'Sanad Pharmacy' : 'صيدلية سند المعتمدة'}</span>
              </span>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <span className="font-mono-nums text-slate-600 font-bold">
                {totalCount > 0
                  ? isEn
                    ? `${totalCount.toLocaleString('en-US')}+ products ready`
                    : `${totalCount.toLocaleString('en-US')}+ دواء ومنتج عناية`
                  : isEn
                    ? 'Full Pharmacy Catalog'
                    : 'كتالوج صيدلية متكامل'}
              </span>
            </div>

            <h2
              id="heading-home-pharmacy-promo"
              className="font-display text-xl sm:text-2xl lg:text-[25px] font-extrabold text-[#13202C] leading-snug text-balance"
            >
              {isEn
                ? 'Your Complete Pharmacy Inside Sanad — Delivered to Your Door'
                : 'صيدلية سند بكل منتجاتها معاك — أدوية، فيتامينات وعناية يومية لباب البيت'}
            </h2>

            <p className="text-xs sm:text-[13px] text-slate-600 leading-relaxed max-w-xl">
              {isEn
                ? 'Browse genuine medicines, vitamins, skincare, hair care, mother & baby essentials, and medical devices across all pharmacy departments.'
                : `تسوّق من أكثر من ${totalGroups} قسماً طبياً متكاملاً يشمل الأدوية المعتمدة، الفيتامينات والمكملات، العناية بالبشرة والشعر، ومستلزمات الأم والطفل بنفس أسعار الصيدلية الرسمية.`}
            </p>
          </div>

          {/* Interactive Department Jump Buttons */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {PHARMACY_QUICK_GROUPS.map(({ id, labelAr, labelEn, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => onOpenPharmacy(id)}
                className="sanad-pharmacy-chip group flex items-center gap-2 px-2.5 py-2 rounded-xl bg-[#F4FBF9] hover:bg-[#E6F7F3] border border-teal-200/70 hover:border-[#0F766E] text-right transition-all duration-150 cursor-pointer"
              >
                <span className="w-7 h-7 rounded-lg bg-white text-[#0F766E] border border-teal-100 flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:scale-105">
                  <Icon className="w-3.5 h-3.5" />
                </span>
                <span className="text-[11.5px] font-bold text-[#13202C] group-hover:text-[#0F766E] truncate">
                  {isEn ? labelEn : labelAr}
                </span>
              </button>
            ))}
          </div>

          {/* Primary CTA & Trust Line */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <button
              type="button"
              onClick={() => onOpenPharmacy('all')}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#0B5D57] text-white text-xs sm:text-[13px] font-extrabold shadow-[0_6px_16px_-6px_rgba(15,118,110,0.55)] transition-all duration-150 hover:-translate-y-0.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>
                {isEn ? 'Explore Sanad Pharmacy' : 'ادخل صيدلية سند بالكامل'}
              </span>
              <ArrowLeft
                className={`w-4 h-4 shrink-0 ${isEn ? 'rotate-180' : ''}`}
              />
            </button>

            <div className="flex items-center gap-2 text-[11px] font-semibold text-slate-500">
              <span>{isEn ? '100% Authentic' : 'منتجات أصلية 100%'}</span>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <span>{isEn ? 'Fast Delivery' : 'توصيل سريع بمرسى مطروح'}</span>
            </div>
          </div>
        </div>

        {/* Light Translucent Frosted Showcase Stage with Real Live Pharmacy Products */}
        <div className="sanad-pharmacy-stage lg:col-span-5 relative bg-gradient-to-br from-[#F0FDFA]/70 via-white/80 to-[#CCFBF1]/45 backdrop-blur-sm border-t lg:border-t-0 lg:border-r border-teal-200/70 p-4 sm:p-5 flex flex-col justify-between gap-3.5 overflow-hidden">
          {/* Ultra-soft airy light tint glows */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-16 -left-16 w-48 h-48 rounded-full bg-teal-300/15 blur-2xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-16 -right-12 w-44 h-44 rounded-full bg-emerald-200/15 blur-2xl"
          />

          <div className="relative z-10 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[11px] font-bold text-[#0F766E]">
                {isEn ? 'Available Now in Pharmacy' : 'متوفر الآن في صيدلية سند'}
              </p>
              <p className="font-display text-sm font-extrabold tracking-tight text-[#13202C] truncate">
                {isEn ? 'Selected Essentials' : 'مختارات من أقسام الصيدلية'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onOpenPharmacy('all')}
              className="text-[11px] font-extrabold text-[#0F766E] hover:text-[#0B5D57] underline-offset-4 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isEn ? 'See all' : 'عرض الكل'}
            </button>
          </div>

          {featuredProducts.length > 0 ? (
            <div className="relative z-10 grid grid-cols-2 gap-2.5">
              {featuredProducts.map((product, idx) => {
                const isBroken = Boolean(brokenImages[product.id]);
                const displayPrice = calculateFinalUnitPrice(
                  product.basePrice,
                  paymentMethod
                );
                return (
                  <button
                    key={product.id}
                    type="button"
                    onClick={() => onViewProduct(product)}
                    style={{ animationDelay: `${idx * 420}ms` }}
                    className="sanad-pharmacy-card-float sanad-pharmacy-mini-card group rounded-xl bg-white/95 p-2 text-right border border-teal-200/75 hover:border-[#0F766E] shadow-[0_4px_14px_-6px_rgba(15,118,110,0.16)] transition-all duration-200 hover:-translate-y-1 cursor-pointer flex flex-col gap-1.5"
                  >
                    <div className="sanad-light-surface w-full h-20 sm:h-24 rounded-lg bg-[#F8FAFC] p-1.5 flex items-center justify-center overflow-hidden border border-slate-100">
                      {!isBroken && product.imageUrl ? (
                        <img
                          src={product.imageUrl}
                          alt={product.name}
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setBrokenImages((prev) => ({
                              ...prev,
                              [product.id]: true,
                            }))
                          }
                          className="w-full h-full object-contain transition-transform duration-200 group-hover:scale-106"
                        />
                      ) : (
                        <Pill className="w-7 h-7 text-[#0F766E]" />
                      )}
                    </div>
                    <div className="min-w-0 space-y-0.5 px-0.5">
                      <p className="text-[11.5px] font-bold text-[#13202C] leading-snug line-clamp-1">
                        {product.name}
                      </p>
                      <p className="sanad-pharmacy-price text-[12px] font-extrabold text-[#0F766E] font-mono-nums">
                        {formatEGP(displayPrice)}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="relative z-10 flex-1 flex flex-col items-center justify-center py-6 text-center text-[#13202C] gap-2">
              <div className="w-12 h-12 rounded-2xl bg-[#0F766E]/10 flex items-center justify-center">
                <Stethoscope className="w-6 h-6 text-[#0F766E]" />
              </div>
              <p className="text-xs font-bold">
                {isEn
                  ? 'All medicines & personal care ready to order'
                  : 'جميع الأدوية ومستحضرات العناية جاهزة للطلب'}
              </p>
            </div>
          )}

          {/* Bottom Summary Bar inside Showcase */}
          <div className="relative z-10 flex items-center justify-between gap-2 pt-2 border-t border-teal-200/70 text-[11px] text-slate-600">
            <span className="truncate font-semibold">
              {isEn
                ? `${totalGroups} Specialized Medical Sections`
                : `${totalGroups} قسماً طبياً وعلاجياً متكاملاً`}
            </span>
            <span className="sanad-pharmacy-price font-mono-nums font-extrabold text-[#0F766E] whitespace-nowrap shrink-0">
              {isEn ? 'Official Prices' : 'بأسعار الصيدلية'}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
