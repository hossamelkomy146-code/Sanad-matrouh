import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Flame,
  Pause,
  Play,
  Plus,
  Settings2,
  Sparkles,
  Store,
  Users,
  UtensilsCrossed,
} from 'lucide-react';
import { DEFAULT_RESTAURANT_PROMO_SLIDES } from '../data/catalogData';
import { RestaurantProfile, RestaurantPromoSlide } from '../types';

interface RestaurantPromoCarouselProps {
  slides?: RestaurantPromoSlide[];
  restaurants: RestaurantProfile[];
  onJumpToOffers: () => void;
  onSelectRestaurant: (restaurant: RestaurantProfile) => void;
  onOpenGroupOrder?: () => void;
  onJoinAsRestaurant: () => void;
  canManageSlides?: boolean;
  onManageSlides?: () => void;
}

const SLIDE_DURATION_MS = 5200;

function renderActionIcon(action: RestaurantPromoSlide['actionType'], className = 'w-4 h-4') {
  switch (action) {
    case 'offers':
      return <Flame className={className} />;
    case 'restaurant':
      return <Store className={className} />;
    case 'group_order':
      return <Users className={className} />;
    case 'join_restaurant':
      return <Plus className={className} />;
    case 'none':
      return <Sparkles className={className} />;
  }
}

export function RestaurantPromoCarousel({
  slides,
  restaurants,
  onJumpToOffers,
  onSelectRestaurant,
  onOpenGroupOrder,
  onJoinAsRestaurant,
  canManageSlides = false,
  onManageSlides,
}: RestaurantPromoCarouselProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [userPaused, setUserPaused] = useState(false);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [loadedImages, setLoadedImages] = useState<Record<string, boolean>>({});
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const touchStartXRef = useRef<number | null>(null);
  const preloadedUrlsRef = useRef<Set<string>>(new Set());

  const effectiveSlides = useMemo<RestaurantPromoSlide[]>(() => {
    if (slides !== undefined) {
      return slides;
    }
    return DEFAULT_RESTAURANT_PROMO_SLIDES;
  }, [slides]);

  const total = effectiveSlides.length;
  const safeIndex = total > 0 ? activeIndex % total : 0;
  const isPaused = hovered || userPaused || prefersReducedMotion || total <= 1;

  useEffect(() => {
    if (activeIndex >= total && total > 0) {
      setActiveIndex(0);
    }
  }, [activeIndex, total]);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(mq.matches);
    const handler = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mq.addEventListener?.('change', handler);
    return () => mq.removeEventListener?.('change', handler);
  }, []);

  const handleNext = useCallback(() => {
    if (total <= 1) return;
    setActiveIndex((prev) => (prev + 1) % total);
  }, [total]);

  const handlePrev = useCallback(() => {
    if (total <= 1) return;
    setActiveIndex((prev) => (prev - 1 + total) % total);
  }, [total]);

  const preloadSlide = useCallback((slide: RestaurantPromoSlide | undefined) => {
    if (!slide || !slide.imageUrl || typeof window === 'undefined') return;
    if (preloadedUrlsRef.current.has(slide.imageUrl)) return;
    preloadedUrlsRef.current.add(slide.imageUrl);

    const img = new window.Image();
    img.referrerPolicy = 'no-referrer';
    img.decoding = 'async';
    img.onload = () => {
      if (typeof img.decode === 'function') {
        img
          .decode()
          .catch(() => undefined)
          .finally(() => {
            setLoadedImages((prev) => (prev[slide.id] ? prev : { ...prev, [slide.id]: true }));
          });
      } else {
        setLoadedImages((prev) => (prev[slide.id] ? prev : { ...prev, [slide.id]: true }));
      }
    };
    img.src = slide.imageUrl;
  }, []);

  useEffect(() => {
    if (total === 0) return;
    preloadSlide(effectiveSlides[safeIndex]);
    if (total > 1) {
      preloadSlide(effectiveSlides[(safeIndex + 1) % total]);
      preloadSlide(effectiveSlides[(safeIndex - 1 + total) % total]);
    }
    const timer = window.setTimeout(() => {
      effectiveSlides.forEach((s) => preloadSlide(s));
    }, 250);
    return () => window.clearTimeout(timer);
  }, [effectiveSlides, safeIndex, total, preloadSlide]);

  useEffect(() => {
    if (isPaused) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % total);
    }, SLIDE_DURATION_MS);
    return () => window.clearInterval(timer);
  }, [isPaused, total]);

  function handleTouchStart(e: React.TouchEvent) {
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
  }

  function handleTouchEnd(e: React.TouchEvent) {
    if (touchStartXRef.current === null || total <= 1) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
    const deltaX = endX - touchStartXRef.current;
    touchStartXRef.current = null;
    if (Math.abs(deltaX) < 42) return;
    if (deltaX > 0) handleNext();
    else handlePrev();
  }

  if (total === 0) {
    if (canManageSlides && onManageSlides) {
      return (
        <div className="bg-white border border-dashed border-slate-300 rounded-2xl px-4 py-3 flex items-center justify-between gap-3">
          <span className="text-xs font-semibold text-slate-600">
            جميع السلايدات الدعائية لقسم المطاعم مخفية حالياً.
          </span>
          <button
            type="button"
            onClick={onManageSlides}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-xs font-bold whitespace-nowrap cursor-pointer"
          >
            <Settings2 className="w-3.5 h-3.5" />
            <span>إدارة سلايدات المطاعم</span>
          </button>
        </div>
      );
    }
    return null;
  }

  const active = effectiveSlides[safeIndex] ?? effectiveSlides[0];
  const accentHex = /^#[0-9a-fA-F]{6}$/.test(active.accentHex) ? active.accentHex : '#C86D24';
  const activeBroken = Boolean(failedImages[active.id]);
  const activeLoaded = Boolean(loadedImages[active.id]);
  const formattedIndex = String(safeIndex + 1).padStart(2, '0');
  const formattedTotal = String(total).padStart(2, '0');

  const linkedRestaurant =
    active.actionType === 'restaurant' && active.targetRestaurantId
      ? restaurants.find(
          (r) => r.merchantId === active.targetRestaurantId || r.id === active.targetRestaurantId
        )
      : undefined;

  function handleSlideTrigger() {
    if (active.actionType === 'none') return;
    if (active.actionType === 'offers') {
      onJumpToOffers();
      return;
    }
    if (active.actionType === 'restaurant') {
      if (linkedRestaurant) {
        onSelectRestaurant(linkedRestaurant);
      } else {
        onJumpToOffers();
      }
      return;
    }
    if (active.actionType === 'group_order') {
      if (onOpenGroupOrder) {
        onOpenGroupOrder();
      } else {
        onJumpToOffers();
      }
      return;
    }
    if (active.actionType === 'join_restaurant') {
      onJoinAsRestaurant();
    }
  }

  return (
    <section
      aria-label="السلايدات الدعائية لقسم المطاعم والكافيهات"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-xs"
    >
      {/* Top Editorial Control Bar */}
      <div className="flex items-center justify-between gap-2 sm:gap-3 px-4 sm:px-6 py-2.5 border-b border-slate-100 bg-white">
        <div className="flex items-center gap-2 text-xs text-slate-500 min-w-0">
          <span
            className="font-mono-nums font-extrabold tabular-nums"
            style={{ color: accentHex }}
          >
            {formattedIndex}
          </span>
          <span aria-hidden="true" className="text-slate-300">
            /
          </span>
          <span className="font-mono-nums tabular-nums text-slate-400">{formattedTotal}</span>
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <UtensilsCrossed className="w-3.5 h-3.5 text-[#C86D24] shrink-0" />
          <span className="font-bold text-[#13202C] truncate">عروض ودعاية المطاعم والكافيهات</span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {canManageSlides && onManageSlides && (
            <button
              type="button"
              onClick={onManageSlides}
              className="inline-flex items-center gap-1.5 px-2.5 h-8 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-200 text-[#9A4E14] text-[11px] font-bold transition-colors whitespace-nowrap cursor-pointer"
            >
              <Settings2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">إدارة سلايدات المطاعم</span>
              <span className="sm:hidden">تعديل</span>
            </button>
          )}
          {total > 1 && (
            <>
              <button
                type="button"
                onClick={() => setUserPaused((p) => !p)}
                aria-label={userPaused ? 'تشغيل العرض التلقائي' : 'إيقاف العرض التلقائي'}
                className="w-8 h-8 rounded-lg bg-[#F7F8FA] border border-slate-200 hover:border-slate-400 text-[#13202C] flex items-center justify-center transition-colors cursor-pointer"
              >
                {userPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={handlePrev}
                aria-label="السلايد السابق"
                className="w-8 h-8 rounded-lg bg-[#F7F8FA] border border-slate-200 hover:border-slate-400 text-[#13202C] flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleNext}
                aria-label="السلايد التالي"
                className="w-8 h-8 rounded-lg bg-[#F7F8FA] border border-slate-200 hover:border-slate-400 text-[#13202C] flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            </>
          )}
        </div>
      </div>

      {/* Animated Wide Promotional Stage */}
      <div
        onClick={handleSlideTrigger}
        role={active.actionType === 'none' ? undefined : 'button'}
        tabIndex={active.actionType === 'none' ? undefined : 0}
        onKeyDown={(e) => {
          if (active.actionType === 'none') return;
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleSlideTrigger();
          }
        }}
        className={`relative w-full aspect-[16/9] sm:aspect-[21/9] min-h-[240px] max-h-[420px] overflow-hidden bg-[#13202C] group ${
          active.actionType === 'none' ? '' : 'cursor-pointer'
        }`}
      >
        {!activeLoaded && !activeBroken && (
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#13202C] via-[#1E3346] to-[#13202C] animate-pulse"
          />
        )}

        {/* Zero-Flash Layered Background Images */}
        {effectiveSlides.map((slide, idx) => {
          const isActive = idx === safeIndex;
          const slideBroken = Boolean(failedImages[slide.id]);
          return (
            <div
              key={slide.id}
              aria-hidden={!isActive}
              className={`absolute inset-0 w-full h-full ${
                prefersReducedMotion ? '' : 'transition-opacity duration-350 ease-out'
              } ${isActive ? 'opacity-100 z-[2]' : 'opacity-0 z-[1] pointer-events-none'}`}
            >
              {!slideBroken ? (
                <img
                  src={slide.imageUrl}
                  alt={slide.title}
                  loading="eager"
                  decoding={isActive || idx === 0 ? 'sync' : 'async'}
                  fetchPriority={isActive || idx === 0 ? 'high' : 'low'}
                  referrerPolicy="no-referrer"
                  onLoad={() =>
                    setLoadedImages((prev) => (prev[slide.id] ? prev : { ...prev, [slide.id]: true }))
                  }
                  onError={() =>
                    setFailedImages((prev) => ({
                      ...prev,
                      [slide.id]: true,
                    }))
                  }
                  className={`w-full h-full object-cover object-center transition-transform duration-700 ease-out ${
                    !prefersReducedMotion && isActive ? 'scale-[1.03]' : 'scale-100'
                  }`}
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-bl from-[#13202C] via-[#1F3346] to-[#B45309]" />
              )}
            </div>
          );
        })}

        {/* Directional Editorial Scrim for Crisp Arabic Typography */}
        <div
          aria-hidden="true"
          className="absolute inset-0 z-[3] bg-gradient-to-l from-[#0F1924]/92 via-[#0F1924]/65 to-[#0F1924]/20 pointer-events-none"
        />

        {/* Promotional Copy & CTA */}
        <div className="absolute inset-0 z-[4] flex flex-col justify-end sm:justify-center p-5 sm:p-8 lg:p-10 max-w-2xl">
          <div className="space-y-2.5 sm:space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span
                style={{ backgroundColor: accentHex }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-white text-[11px] font-extrabold shadow-xs"
              >
                {renderActionIcon(active.actionType, 'w-3.5 h-3.5')}
                <span>{active.badgeLabel}</span>
              </span>
              {linkedRestaurant && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/15 backdrop-blur-xs border border-white/20 text-white text-[11px] font-bold">
                  <Store className="w-3 h-3 text-amber-300" />
                  <span>{linkedRestaurant.name}</span>
                </span>
              )}
            </div>

            <h2 className="font-display text-lg sm:text-2xl lg:text-3xl font-extrabold text-white leading-snug drop-shadow-xs">
              {active.title}
            </h2>

            {active.subtitle && (
              <p className="text-xs sm:text-sm text-slate-200 leading-relaxed line-clamp-2 max-w-xl">
                {active.subtitle}
              </p>
            )}

            {active.actionType !== 'none' && (
              <div className="pt-1">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleSlideTrigger();
                  }}
                  style={{ backgroundColor: accentHex }}
                  className="group/cta inline-flex items-center gap-2 px-4 sm:px-5 py-2 sm:py-2.5 rounded-xl text-white text-xs sm:text-sm font-extrabold shadow-md hover:brightness-110 transition-all cursor-pointer"
                >
                  <span>{active.ctaLabel}</span>
                  <ArrowLeft className="w-4 h-4 transition-transform duration-150 group-hover/cta:-translate-x-0.5" />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Subtle Progress Line Along Bottom of Stage */}
        {total > 1 && (
          <div className="absolute bottom-0 inset-x-0 h-1 bg-white/20 z-10">
            <motion.div
              key={`rest-prog-${active.id}-${isPaused ? 'paused' : 'play'}`}
              initial={{ scaleX: 0 }}
              animate={{ scaleX: isPaused ? 0.35 : 1 }}
              transition={
                isPaused
                  ? { duration: 0.2 }
                  : { duration: SLIDE_DURATION_MS / 1000, ease: 'linear' }
              }
              style={{ transformOrigin: 'right center', backgroundColor: accentHex }}
              className="h-full w-full"
            />
          </div>
        )}
      </div>

      {/* Bottom Quick-Switch Slide Tabs */}
      {total > 1 && (
        <div
          role="tablist"
          aria-label="اختر سلايد دعائي للمطاعم"
          className="flex items-stretch overflow-x-auto border-t border-slate-100 bg-[#FAFBFC] divide-x divide-x-reverse divide-slate-100"
        >
          {effectiveSlides.map((slide, idx) => {
            const isSelected = idx === safeIndex;
            const tabAccent = /^#[0-9a-fA-F]{6}$/.test(slide.accentHex)
              ? slide.accentHex
              : '#C86D24';
            return (
              <button
                key={slide.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onMouseEnter={() => preloadSlide(slide)}
                onFocus={() => preloadSlide(slide)}
                onClick={() => setActiveIndex(idx)}
                style={
                  isSelected
                    ? { borderBottomColor: tabAccent, color: tabAccent }
                    : undefined
                }
                className={`flex-1 min-w-[130px] inline-flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-bold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                  isSelected
                    ? 'bg-white'
                    : 'border-transparent text-slate-500 hover:text-[#13202C] hover:bg-white/70'
                }`}
              >
                {renderActionIcon(slide.actionType, 'w-3.5 h-3.5 shrink-0')}
                <span className="truncate">{slide.badgeLabel}</span>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
