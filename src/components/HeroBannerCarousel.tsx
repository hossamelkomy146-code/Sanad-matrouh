import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Banknote,
  Boxes,
  Building2,
  CalendarClock,
  Car,
  CarFront,
  ChevronLeft,
  ChevronRight,
  Droplets,
  Gift,
  HeartPulse,
  Image as ImageIcon,
  KeyRound,
  Package,
  Pause,
  Play,
  Settings2,
  ShoppingBag,
  Sparkles,
  Stethoscope,
  Store,
  Truck,
  Users,
  Waves,
  Wrench,
} from 'lucide-react';
import { HERO_BANNERS } from '../data/catalogData';
import { HeroSlide, HeroSlideAction } from '../types';
import { useLanguage } from '../i18n/LanguageContext';
import { HERO_BANNERS_EN_MAP } from '../i18n/arToEnDictionary';

interface HeroBannerCarouselProps {
  slides?: HeroSlide[];
  onSelectService: (service: HeroSlideAction) => void;
  canManageSlides?: boolean;
  onManageSlides?: () => void;
}

const SLIDE_DURATION_MS = 5200;

/**
 * Slides whose source photography has no baked-in Arabic marketing headline
 * receive a clean editorial bottom-edge gradient overlay with title & CTA.
 */
const EDITORIAL_OVERLAY_SLIDE_IDS = new Set<string>([
  'featured-sanad-fast-shopping',
  'featured-nasr-roastery',
  'featured-sanad-beaches',
]);

function renderServiceIcon(action: HeroSlideAction, className = 'w-4 h-4') {
  switch (action) {
    case 'sanad_car':
      return <Car className={className} />;
    case 'sanad_beaches':
      return <Waves className={className} />;
    case 'sanad_roadside':
      return <Truck className={className} />;
    case 'sanad_craftsman':
      return <Wrench className={className} />;
    case 'sanad_delivery':
      return <Package className={className} />;
    case 'sanad_clinic':
      return <Stethoscope className={className} />;
    case 'sanad_occasions':
      return <Gift className={className} />;
    case 'sanad_moving':
      return <Boxes className={className} />;
    case 'sanad_water':
      return <Droplets className={className} />;
    case 'sanad_car_sales':
      return <CarFront className={className} />;
    case 'sanad_lost_found':
      return <KeyRound className={className} />;
    case 'sanad_apartments':
      return <Building2 className={className} />;
    case 'sanad_home_care':
      return <HeartPulse className={className} />;
    case 'sanad_cleaning':
      return <Sparkles className={className} />;
    case 'sanad_laundry':
      return <Sparkles className={className} />;
    case 'salary_installment':
      return <CalendarClock className={className} />;
    case 'matrouh_virginia':
    case 'matrouh_nasr':
    case 'halawany_sweets':
      return <Store className={className} />;
    case 'store':
      return <ShoppingBag className={className} />;
    case 'sanad_cash':
      return <Banknote className={className} />;
    case 'gameya':
      return <Users className={className} />;
    case 'none':
      return <ImageIcon className={className} />;
  }
}

export function HeroBannerCarousel({
  slides,
  onSelectService,
  canManageSlides = false,
  onManageSlides,
}: HeroBannerCarouselProps) {
  const { isEn } = useLanguage();
  const [activeIndex, setActiveIndex] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [userPaused, setUserPaused] = useState(false);
  const [isTouching, setIsTouching] = useState(false);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  const trackRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<Array<HTMLDivElement | null>>([]);
  const isProgrammaticScrollRef = useRef(false);
  const scrollResetTimerRef = useRef<number | null>(null);

  const effectiveSlides = useMemo<HeroSlide[]>(() => {
    if (slides !== undefined) {
      return slides;
    }
    return HERO_BANNERS.map((b, idx) => ({
      id: b.id,
      shortLabel: b.shortLabel,
      title: b.title,
      kicker: b.kicker,
      ctaLabel: b.ctaLabel,
      imageUrl: b.imageUrl,
      serviceAction: b.serviceAction,
      accentHex: b.accentHex,
      sortOrder: (idx + 1) * 10,
      active: true,
    }));
  }, [slides]);

  const total = effectiveSlides.length;
  const safeIndex = total > 0 ? activeIndex % total : 0;
  const isPaused = hovered || userPaused || isTouching || prefersReducedMotion || total <= 1;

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

  const scrollToSlide = useCallback(
    (index: number, behavior: ScrollBehavior = 'smooth') => {
      const track = trackRef.current;
      const card = cardRefs.current[index];
      if (!track || !card) return;

      isProgrammaticScrollRef.current = true;
      if (scrollResetTimerRef.current) {
        window.clearTimeout(scrollResetTimerRef.current);
      }

      // Compute exact horizontal target so the slide aligns cleanly at the leading edge (RTL right / LTR left)
      const trackRect = track.getBoundingClientRect();
      const cardRect = card.getBoundingClientRect();
      const delta = isEn
        ? cardRect.left - trackRect.left
        : cardRect.right - trackRect.right;

      track.scrollBy({ left: delta, behavior });
      setActiveIndex(index);

      scrollResetTimerRef.current = window.setTimeout(() => {
        isProgrammaticScrollRef.current = false;
      }, 480);
    },
    [isEn]
  );

  const handleNext = useCallback(() => {
    if (total <= 1) return;
    const nextIdx = (safeIndex + 1) % total;
    scrollToSlide(nextIdx, 'smooth');
  }, [safeIndex, total, scrollToSlide]);

  const handlePrev = useCallback(() => {
    if (total <= 1) return;
    const prevIdx = (safeIndex - 1 + total) % total;
    scrollToSlide(prevIdx, 'smooth');
  }, [safeIndex, total, scrollToSlide]);

  // Auto-advance horizontal sliding track
  useEffect(() => {
    if (isPaused) return;
    const timer = window.setInterval(() => {
      const nextIdx = (safeIndex + 1) % total;
      scrollToSlide(nextIdx, 'smooth');
    }, SLIDE_DURATION_MS);
    return () => window.clearInterval(timer);
  }, [isPaused, safeIndex, total, scrollToSlide]);

  // Sync activeIndex when user manually swipes/scrolls horizontally
  const handleTrackScroll = useCallback(() => {
    if (isProgrammaticScrollRef.current) return;
    const track = trackRef.current;
    if (!track || total <= 1) return;

    const trackRect = track.getBoundingClientRect();
    let closestIdx = safeIndex;
    let smallestDist = Number.POSITIVE_INFINITY;

    for (let i = 0; i < total; i++) {
      const card = cardRefs.current[i];
      if (!card) continue;
      const rect = card.getBoundingClientRect();
      const dist = isEn
        ? Math.abs(rect.left - trackRect.left)
        : Math.abs(rect.right - trackRect.right);
      if (dist < smallestDist) {
        smallestDist = dist;
        closestIdx = i;
      }
    }

    if (closestIdx !== safeIndex) {
      setActiveIndex(closestIdx);
    }
  }, [isEn, safeIndex, total]);

  useEffect(() => {
    return () => {
      if (scrollResetTimerRef.current) {
        window.clearTimeout(scrollResetTimerRef.current);
      }
    };
  }, []);

  function getLocalizedSlide(banner: HeroSlide) {
    const en = HERO_BANNERS_EN_MAP[banner.id];
    if (!isEn || !en) {
      return {
        shortLabel: banner.shortLabel,
        kicker: banner.kicker,
        title: banner.title,
        ctaLabel: banner.ctaLabel,
      };
    }
    return en;
  }

  if (total === 0) {
    if (canManageSlides && onManageSlides) {
      return (
        <section className="bg-white border border-dashed border-slate-300 rounded-2xl px-4 py-3 flex items-center justify-between gap-3">
          <span className="text-xs font-semibold text-slate-600">
            {isEn
              ? 'All external hero slides are currently hidden.'
              : 'جميع السلايدات الخارجية مخفية حالياً عن الصفحة الرئيسية.'}
          </span>
          <button
            type="button"
            onClick={onManageSlides}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-xs font-bold whitespace-nowrap cursor-pointer"
          >
            <Settings2 className="w-3.5 h-3.5" />
            <span>{isEn ? 'Manage Slides' : 'إدارة السلايدات'}</span>
          </button>
        </section>
      );
    }
    return null;
  }

  return (
    <section
      aria-label={isEn ? 'Sanad Featured Offers & Services' : 'العروض والخدمات المميزة في سند'}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className="relative group/carousel"
    >
      {/* Supervisor quick manage trigger (only visible to store ops supervisors) */}
      {canManageSlides && onManageSlides && (
        <div className="flex justify-end mb-1.5">
          <button
            type="button"
            onClick={onManageSlides}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-200 text-[#9A4E14] text-[11px] font-bold transition-colors whitespace-nowrap cursor-pointer"
          >
            <Settings2 className="w-3.5 h-3.5" />
            <span>{isEn ? 'Manage Slides' : 'إدارة السلايدات'}</span>
          </button>
        </div>
      )}

      {/* Video-style Horizontal Peek Carousel Track */}
      <div className="relative">
        <div
          ref={trackRef}
          onScroll={handleTrackScroll}
          onTouchStart={() => setIsTouching(true)}
          onTouchEnd={() => setIsTouching(false)}
          className="flex items-stretch gap-2.5 sm:gap-3.5 overflow-x-auto snap-x snap-mandatory scroll-smooth [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
        >
          {effectiveSlides.map((slide, idx) => {
            const slideCopy = getLocalizedSlide(slide);
            const isBroken = Boolean(failedImages[slide.id]);
            const accentHex = /^#[0-9a-fA-F]{6}$/.test(slide.accentHex)
              ? slide.accentHex
              : '#D9530F';
            const showEditorialOverlay = EDITORIAL_OVERLAY_SLIDE_IDS.has(slide.id);
            const isClickable = slide.serviceAction !== 'none';
            const isActive = idx === safeIndex;

            return (
              <div
                key={slide.id}
                ref={(el) => {
                  cardRefs.current[idx] = el;
                }}
                onClick={() => {
                  if (isClickable) {
                    onSelectService(slide.serviceAction);
                  }
                }}
                role={isClickable ? 'button' : undefined}
                tabIndex={isClickable ? 0 : undefined}
                onKeyDown={(e) => {
                  if (!isClickable) return;
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectService(slide.serviceAction);
                  }
                }}
                aria-label={slideCopy.title}
                className={`relative snap-start shrink-0 w-[86%] sm:w-[80%] md:w-[72%] lg:w-[66%] aspect-[16/9] sm:aspect-[2/1] max-h-[380px] rounded-2xl overflow-hidden bg-[#0D1A2B] border border-slate-200/80 shadow-xs transition-transform duration-200 ${
                  isClickable ? 'cursor-pointer active:scale-[0.995]' : ''
                }`}
              >
                {!isBroken ? (
                  <img
                    src={slide.imageUrl}
                    alt={slideCopy.title}
                    loading={idx <= 2 ? 'eager' : 'lazy'}
                    decoding={idx === 0 ? 'sync' : 'async'}
                    fetchPriority={idx === 0 ? 'high' : 'auto'}
                    referrerPolicy="no-referrer"
                    onError={() =>
                      setFailedImages((prev) => ({
                        ...prev,
                        [slide.id]: true,
                      }))
                    }
                    className="w-full h-full object-cover object-center"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-[#13202C] via-slate-800 to-slate-900 flex flex-col items-center justify-center gap-2.5 text-white p-6">
                    <div className="w-12 h-12 rounded-2xl bg-white/15 flex items-center justify-center">
                      {renderServiceIcon(slide.serviceAction, 'w-6 h-6 text-white')}
                    </div>
                    <span className="font-display text-lg font-extrabold text-center">
                      {slideCopy.shortLabel}
                    </span>
                  </div>
                )}

                {/* Editorial Overlay for Clean Photographic Slides (Fast Shopping & Nasr Roastery) */}
                {showEditorialOverlay && !isBroken && (
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0D1A2B]/90 via-[#0D1A2B]/30 to-transparent flex flex-col justify-end p-3.5 sm:p-5 lg:p-6">
                    <div className="max-w-[85%] sm:max-w-[72%] space-y-1 sm:space-y-1.5">
                      <h2 className="font-display text-sm sm:text-xl lg:text-2xl font-extrabold text-white leading-snug drop-shadow-xs">
                        {slideCopy.title}
                      </h2>
                      {slideCopy.kicker && (
                        <p className="text-[11px] sm:text-xs text-slate-200/95 line-clamp-2 leading-relaxed">
                          {slideCopy.kicker}
                        </p>
                      )}
                      {isClickable && (
                        <div className="pt-1">
                          <span
                            style={{ backgroundColor: accentHex }}
                            className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl text-white text-[11px] sm:text-xs font-extrabold shadow-sm"
                          >
                            <span>{slideCopy.ctaLabel}</span>
                            {isEn ? (
                              <ArrowRight className="w-3.5 h-3.5" />
                            ) : (
                              <ArrowLeft className="w-3.5 h-3.5" />
                            )}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Minimal Unobtrusive Action Button for Artwork Posters */}
                {!showEditorialOverlay && isClickable && (
                  <div
                    className={`absolute bottom-2.5 sm:bottom-3.5 ${
                      isEn ? 'left-2.5 sm:left-3.5' : 'right-2.5 sm:right-3.5'
                    } z-[3]`}
                  >
                    <span
                      style={{ backgroundColor: accentHex }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-white text-[11px] sm:text-xs font-extrabold shadow-md/60 ring-1 ring-white/25"
                    >
                      <span>{slideCopy.ctaLabel}</span>
                      {isEn ? (
                        <ArrowRight className="w-3.5 h-3.5" />
                      ) : (
                        <ArrowLeft className="w-3.5 h-3.5" />
                      )}
                    </span>
                  </div>
                )}

                {/* Video-Style Floating Circular Pause/Play Button at Bottom Corner of Active Slide */}
                {isActive && total > 1 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setUserPaused((prev) => !prev);
                    }}
                    aria-label={
                      userPaused
                        ? isEn
                          ? 'Resume slide auto-play'
                          : 'تشغيل تقليب السلايدات'
                        : isEn
                          ? 'Pause slide auto-play'
                          : 'إيقاف تقليب السلايدات'
                    }
                    className={`absolute bottom-2.5 sm:bottom-3.5 ${
                      isEn ? 'right-2.5 sm:right-3.5' : 'left-2.5 sm:left-3.5'
                    } z-[4] w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-black/65 hover:bg-black/80 text-white backdrop-blur-xs flex items-center justify-center shadow-md transition-colors cursor-pointer`}
                  >
                    {userPaused ? (
                      <Play className="w-3.5 h-3.5 fill-current" />
                    ) : (
                      <Pause className="w-3.5 h-3.5 fill-current" />
                    )}
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* Desktop Hover Side Arrows */}
        {total > 1 && (
          <>
            <button
              type="button"
              onClick={handlePrev}
              aria-label={isEn ? 'Previous slide' : 'الشريحة السابقة'}
              className="hidden md:flex items-center justify-center w-9 h-9 rounded-full bg-white/95 hover:bg-white text-[#13202C] border border-slate-200 shadow-md absolute right-2.5 top-1/2 -translate-y-1/2 opacity-0 group-hover/carousel:opacity-100 transition-opacity duration-200 cursor-pointer z-10"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={handleNext}
              aria-label={isEn ? 'Next slide' : 'الشريحة التالية'}
              className="hidden md:flex items-center justify-center w-9 h-9 rounded-full bg-white/95 hover:bg-white text-[#13202C] border border-slate-200 shadow-md absolute left-2.5 top-1/2 -translate-y-1/2 opacity-0 group-hover/carousel:opacity-100 transition-opacity duration-200 cursor-pointer z-10"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
          </>
        )}
      </div>

      {/* Sleek Minimal Dot Indicators */}
      {total > 1 && (
        <div
          role="tablist"
          aria-label={isEn ? 'Slide indicators' : 'مؤشرات السلايدات'}
          className="flex items-center justify-center gap-1.5 pt-2.5"
        >
          {effectiveSlides.map((slide, idx) => {
            const isSelected = idx === safeIndex;
            return (
              <button
                key={slide.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                aria-label={getLocalizedSlide(slide).shortLabel}
                onClick={() => scrollToSlide(idx, 'smooth')}
                className={`h-1.5 rounded-full transition-all duration-200 cursor-pointer ${
                  isSelected
                    ? 'w-5 bg-[#D9530F]'
                    : 'w-1.5 bg-slate-300 hover:bg-slate-400'
                }`}
              />
            );
          })}
        </div>
      )}
    </section>
  );
}
