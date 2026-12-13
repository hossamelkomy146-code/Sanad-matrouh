import { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Clock,
  Coffee,
  Flame,
  MapPin,
  Plus,
  Search,
  ShoppingBag,
  ShoppingCart,
  Star,
  Store,
  Users,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import {
  MerchantRatingSummary,
  PaymentMethod,
  Product,
  ProductRatingSummary,
  RestaurantProfile,
  RestaurantPromoSlide,
} from '../types';
import {
  RESTAURANT_CUISINE_FILTERS,
  RestaurantCuisineFilter,
} from '../data/matrouhRestaurants';
import { calculateFinalUnitPrice, formatEGP } from '../utils/pricing';
import { getRestaurantOpenStatus } from '../utils/restaurantHelpers';
import { ProductCard } from './ProductCard';
import { RestaurantPromoCarousel } from './RestaurantPromoCarousel';

interface RestaurantsDirectoryViewProps {
  restaurants: RestaurantProfile[];
  products: Product[];
  promoSlides?: RestaurantPromoSlide[];
  canManageSlides?: boolean;
  onManageSlides?: () => void;
  searchQuery: string;
  paymentMethod: PaymentMethod;
  wishlistIdSet: Set<string>;
  ratingsMap: Record<string, ProductRatingSummary>;
  merchantRatingsMap?: Record<string, MerchantRatingSummary>;
  onSelectRestaurant: (restaurant: RestaurantProfile) => void;
  onJoinAsRestaurant: () => void;
  onBackHome: () => void;
  onViewDetails: (product: Product, selectedWeightKg?: number) => void;
  onQuickAdd: (product: Product, weightKg?: number) => void;
  onToggleWishlist: (product: Product) => void;
  onSelectMerchant: (merchantId: string) => void;
  onOpenGroupOrder?: () => void;
}

const DEFAULT_RESTAURANT_COVER = '/src/assets/images/cat_restaurants_cafes_1795184669133.jpg';

function isRestaurantOfferProduct(p: Product): boolean {
  return (
    Boolean(p.isOnOffer) ||
    (typeof p.compareAtBasePrice === 'number' && p.compareAtBasePrice > p.basePrice)
  );
}

function getEffectiveRating(
  restaurant: RestaurantProfile,
  merchantRatingsMap: Record<string, MerchantRatingSummary>
): { average: number; count: number; isLive: boolean } | null {
  const live = merchantRatingsMap[restaurant.merchantId];
  if (live && live.count > 0) {
    return { average: live.average, count: live.count, isLive: true };
  }
  if (typeof restaurant.initialRating === 'number' && restaurant.initialRating > 0) {
    return { average: restaurant.initialRating, count: 0, isLive: false };
  }
  return null;
}

export function RestaurantsDirectoryView({
  restaurants,
  products,
  promoSlides,
  canManageSlides = false,
  onManageSlides,
  searchQuery,
  paymentMethod,
  wishlistIdSet,
  ratingsMap,
  merchantRatingsMap = {},
  onSelectRestaurant,
  onJoinAsRestaurant,
  onBackHome,
  onViewDetails,
  onQuickAdd,
  onToggleWishlist,
  onSelectMerchant,
  onOpenGroupOrder,
}: RestaurantsDirectoryViewProps) {
  const [typeFilter, setTypeFilter] = useState<'all' | 'restaurant' | 'cafe'>('all');
  const [cuisineFilter, setCuisineFilter] = useState<RestaurantCuisineFilter>('الكل');
  const [openOnly, setOpenOnly] = useState(false);
  const [offersOnlyRestaurants, setOffersOnlyRestaurants] = useState(false);
  const [sortByRating, setSortByRating] = useState(false);
  const [localSearch, setLocalSearch] = useState('');
  const [selectedOfferMerchantId, setSelectedOfferMerchantId] = useState<string>('all');
  const offersScrollRef = useRef<HTMLDivElement | null>(null);

  function scrollOffersBy(direction: 'next' | 'prev') {
    const el = offersScrollRef.current;
    if (!el) return;
    // In RTL, scrolling forward (left visually) uses negative offset
    const amount = Math.max(280, Math.round(el.clientWidth * 0.72));
    el.scrollBy({
      left: direction === 'next' ? -amount : amount,
      behavior: 'smooth',
    });
  }

  // Count active products per restaurant/merchantId
  const menuCountByMerchant = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const p of products) {
      if (p.merchantId) {
        counts[p.merchantId] = (counts[p.merchantId] || 0) + 1;
      }
    }
    return counts;
  }, [products]);

  // Combine directory with any merchants that have products in restaurants_cafes
  const allRestaurants = useMemo(() => {
    const map = new Map<string, RestaurantProfile>();
    for (const r of restaurants) {
      if (r.active && r.directorySection !== 'oriental_sweets') {
        map.set(r.merchantId, r);
      }
    }
    for (const p of products) {
      if (p.category === 'restaurants_cafes' && p.merchantId && !map.has(p.merchantId)) {
        map.set(p.merchantId, {
          id: p.merchantId,
          merchantId: p.merchantId,
          name: p.merchantShopName || 'مطعم مشارك',
          businessType: 'restaurant',
          imageUrl: p.imageUrl || DEFAULT_RESTAURANT_COVER,
          description: 'وجبات ومأكولات متاحة للطلب المباشر عبر منصة سند',
          address: 'مرسى مطروح',
          active: true,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => {
      const countDiff = (menuCountByMerchant[b.merchantId] || 0) - (menuCountByMerchant[a.merchantId] || 0);
      if (countDiff !== 0) return countDiff;
      return 0;
    });
  }, [restaurants, products, menuCountByMerchant]);

  const restaurantByMerchantId = useMemo(() => {
    const map = new Map<string, RestaurantProfile>();
    for (const r of allRestaurants) {
      map.set(r.merchantId, r);
    }
    return map;
  }, [allRestaurants]);

  const effectiveQuery = (localSearch.trim() || searchQuery.trim()).toLowerCase();

  // Active offers from any participating restaurant or cafe
  const allRestaurantOffers = useMemo(() => {
    return products
      .filter((p) => {
        if (p.active === false) return false;
        const belongsToRestaurants =
          p.category === 'restaurants_cafes' ||
          (Boolean(p.merchantId) && restaurantByMerchantId.has(p.merchantId!));
        if (!belongsToRestaurants) return false;
        return isRestaurantOfferProduct(p);
      })
      .sort((a, b) => {
        const discA =
          a.compareAtBasePrice && a.compareAtBasePrice > a.basePrice
            ? (a.compareAtBasePrice - a.basePrice) / a.compareAtBasePrice
            : 0;
        const discB =
          b.compareAtBasePrice && b.compareAtBasePrice > b.basePrice
            ? (b.compareAtBasePrice - b.basePrice) / b.compareAtBasePrice
            : 0;
        return discB - discA;
      });
  }, [products, restaurantByMerchantId]);

  const offerCountByMerchant = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const p of allRestaurantOffers) {
      if (p.merchantId) {
        counts[p.merchantId] = (counts[p.merchantId] || 0) + 1;
      }
    }
    return counts;
  }, [allRestaurantOffers]);

  const restaurantsWithOffers = useMemo(() => {
    const seen = new Map<string, { merchantId: string; name: string; count: number }>();
    for (const p of allRestaurantOffers) {
      const mId = p.merchantId || '__general__';
      const rest = p.merchantId ? restaurantByMerchantId.get(p.merchantId) : undefined;
      const name = rest?.name || p.merchantShopName || 'عروض المطاعم';
      const existing = seen.get(mId);
      if (existing) {
        existing.count += 1;
      } else {
        seen.set(mId, { merchantId: mId, name, count: 1 });
      }
    }
    return Array.from(seen.values());
  }, [allRestaurantOffers, restaurantByMerchantId]);

  const visibleOffers = useMemo(() => {
    return allRestaurantOffers.filter((p) => {
      if (
        selectedOfferMerchantId !== 'all' &&
        (p.merchantId || '__general__') !== selectedOfferMerchantId
      ) {
        return false;
      }
      if (!effectiveQuery) return true;
      const restName =
        (p.merchantId ? restaurantByMerchantId.get(p.merchantId)?.name : '') ||
        p.merchantShopName ||
        '';
      return (
        p.name.toLowerCase().includes(effectiveQuery) ||
        (p.description || '').toLowerCase().includes(effectiveQuery) ||
        restName.toLowerCase().includes(effectiveQuery)
      );
    });
  }, [allRestaurantOffers, selectedOfferMerchantId, effectiveQuery, restaurantByMerchantId]);

  const cuisineCounts = useMemo(() => {
    const counts: Record<string, number> = { الكل: allRestaurants.length };
    for (const r of allRestaurants) {
      if (r.cuisineTag) {
        counts[r.cuisineTag] = (counts[r.cuisineTag] || 0) + 1;
      }
    }
    return counts;
  }, [allRestaurants]);

  const filteredRestaurants = useMemo(() => {
    const list = allRestaurants.filter((r) => {
      if (typeFilter !== 'all' && r.businessType !== typeFilter) return false;
      if (cuisineFilter !== 'الكل' && r.cuisineTag !== cuisineFilter) return false;
      if (openOnly && !getRestaurantOpenStatus(r).isOpen) return false;
      if (offersOnlyRestaurants && !(offerCountByMerchant[r.merchantId] > 0)) return false;
      if (!effectiveQuery) return true;
      const matchesMeta =
        r.name.toLowerCase().includes(effectiveQuery) ||
        (r.description || '').toLowerCase().includes(effectiveQuery) ||
        (r.address || '').toLowerCase().includes(effectiveQuery) ||
        (r.cuisineTag || '').toLowerCase().includes(effectiveQuery) ||
        (r.menuCategories || []).some((cat) => cat.toLowerCase().includes(effectiveQuery));
      if (matchesMeta) return true;
      return products.some(
        (p) =>
          p.merchantId === r.merchantId &&
          (p.name.toLowerCase().includes(effectiveQuery) ||
            (p.description || '').toLowerCase().includes(effectiveQuery))
      );
    });
    if (sortByRating) {
      return [...list].sort((a, b) => {
        const ra = getEffectiveRating(a, merchantRatingsMap);
        const rb = getEffectiveRating(b, merchantRatingsMap);
        const avgDiff = (rb?.average ?? 0) - (ra?.average ?? 0);
        if (avgDiff !== 0) return avgDiff;
        return (rb?.count ?? 0) - (ra?.count ?? 0);
      });
    }
    return list;
  }, [
    allRestaurants,
    typeFilter,
    cuisineFilter,
    openOnly,
    offersOnlyRestaurants,
    offerCountByMerchant,
    sortByRating,
    merchantRatingsMap,
    effectiveQuery,
    products,
  ]);

  // Any general items in restaurants_cafes not tied to a specific merchant profile
  const standaloneMenuItems = useMemo(() => {
    const listedMerchantIds = new Set(allRestaurants.map((r) => r.merchantId));
    return products.filter(
      (p) =>
        p.category === 'restaurants_cafes' &&
        (!p.merchantId || !listedMerchantIds.has(p.merchantId)) &&
        (!effectiveQuery ||
          p.name.toLowerCase().includes(effectiveQuery) ||
          (p.description || '').toLowerCase().includes(effectiveQuery))
    );
  }, [products, allRestaurants, effectiveQuery]);

  const restaurantCount = allRestaurants.filter((r) => r.businessType === 'restaurant').length;
  const cafeCount = allRestaurants.filter((r) => r.businessType === 'cafe').length;
  const restaurantsWithOffersCount = allRestaurants.filter(
    (r) => (offerCountByMerchant[r.merchantId] || 0) > 0
  ).length;
  const hasActiveFilters =
    Boolean(localSearch) ||
    cuisineFilter !== 'الكل' ||
    typeFilter !== 'all' ||
    openOnly ||
    offersOnlyRestaurants ||
    sortByRating;

  function resetAllFilters() {
    setLocalSearch('');
    setCuisineFilter('الكل');
    setTypeFilter('all');
    setOpenOnly(false);
    setOffersOnlyRestaurants(false);
    setSortByRating(false);
  }

  function scrollToOffersSection() {
    const el =
      document.getElementById('restaurant-offers-section') ||
      document.getElementById('restaurants-directory-list');
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  return (
    <section className="space-y-6">
      {/* 1. Promotional Carousel */}
      <RestaurantPromoCarousel
        slides={promoSlides}
        restaurants={allRestaurants}
        onJumpToOffers={scrollToOffersSection}
        onSelectRestaurant={onSelectRestaurant}
        onOpenGroupOrder={onOpenGroupOrder}
        onJoinAsRestaurant={onJoinAsRestaurant}
        canManageSlides={canManageSlides}
        onManageSlides={onManageSlides}
      />

      {/* 2. Section Header & Primary Actions */}
      <div className="bg-white border border-slate-200 rounded-2xl px-4 py-4 sm:px-6 sm:py-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <h1 className="font-display text-xl sm:text-2xl font-extrabold text-[#13202C] tracking-tight">
              دليل مطاعم مرسى مطروح
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-slate-600 flex flex-wrap items-center gap-2">
            <span className="tabular-nums font-semibold text-[#13202C]">
              {allRestaurants.length} مطعم{cafeCount > 0 ? ' وكافيه' : ''}
            </span>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span>توصيل مباشر داخل مرسى مطروح</span>
            {allRestaurantOffers.length > 0 && (
              <>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span className="tabular-nums font-semibold text-[#C86D24]">
                  {allRestaurantOffers.length} عرض نشط
                </span>
              </>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onOpenGroupOrder && (
            <button
              type="button"
              onClick={onOpenGroupOrder}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#13202C] hover:bg-[#1E3142] text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Users className="w-3.5 h-3.5 text-[#F59E0B]" />
              <span>طلب جماعي للموظفين</span>
            </button>
          )}
          <button
            type="button"
            onClick={onJoinAsRestaurant}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>انضم كمطعم أو كافيه</span>
          </button>
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-[#13202C] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <span>الرئيسية</span>
            <ArrowLeft className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* 3. Active Restaurant Offers — Compact Horizontal Editorial Strip */}
      {allRestaurantOffers.length > 0 && (
        <div
          id="restaurant-offers-section"
          className="scroll-mt-24 bg-[#13202C] rounded-2xl p-4 sm:p-5 space-y-3.5 text-white"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b border-white/10 pb-3">
            <div className="flex items-center justify-between gap-3">
              <div className="space-y-0.5">
                <p className="text-[11px] font-semibold text-[#F59E0B] tracking-wide">
                  مختارات سند الموفرة · {allRestaurantOffers.length} عرض متاح اليوم
                </p>
                <h2 className="font-display text-lg sm:text-xl font-extrabold text-white tracking-tight">
                  عروض المطاعم الحصرية
                </h2>
              </div>

              <div className="hidden sm:flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => scrollOffersBy('prev')}
                  aria-label="العروض السابقة"
                  className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollOffersBy('next')}
                  aria-label="العروض التالية"
                  className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
              </div>
            </div>

            {restaurantsWithOffers.length > 1 && (
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-none">
                <button
                  type="button"
                  onClick={() => setSelectedOfferMerchantId('all')}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] sm:text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    selectedOfferMerchantId === 'all'
                      ? 'bg-[#C86D24] text-white'
                      : 'bg-white/10 text-slate-200 hover:bg-white/15'
                  }`}
                >
                  الكل ({allRestaurantOffers.length})
                </button>
                {restaurantsWithOffers.map((item) => (
                  <button
                    key={item.merchantId}
                    type="button"
                    onClick={() => setSelectedOfferMerchantId(item.merchantId)}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] sm:text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      selectedOfferMerchantId === item.merchantId
                        ? 'bg-[#C86D24] text-white'
                        : 'bg-white/10 text-slate-200 hover:bg-white/15'
                    }`}
                  >
                    {item.name} ({item.count})
                  </button>
                ))}
              </div>
            )}
          </div>

          {visibleOffers.length > 0 && (
            <div
              ref={offersScrollRef}
              className="flex items-stretch gap-3 overflow-x-auto snap-x snap-mandatory pb-1 -mx-1 px-1 scrollbar-none"
            >
              {visibleOffers.map((offer) => {
                const parentRestaurant = offer.merchantId
                  ? restaurantByMerchantId.get(offer.merchantId)
                  : undefined;
                const restaurantName =
                  parentRestaurant?.name || offer.merchantShopName || 'مطعم مشارك';
                const restaurantLogo =
                  parentRestaurant?.logoUrl || parentRestaurant?.imageUrl;
                const finalPrice = calculateFinalUnitPrice(offer.basePrice, paymentMethod);
                const compareFinalPrice =
                  typeof offer.compareAtBasePrice === 'number' &&
                  offer.compareAtBasePrice > offer.basePrice
                    ? calculateFinalUnitPrice(offer.compareAtBasePrice, paymentMethod)
                    : null;
                const savingsAmount =
                  compareFinalPrice && compareFinalPrice > finalPrice
                    ? Math.round(compareFinalPrice - finalPrice)
                    : null;
                const discountPct =
                  typeof offer.compareAtBasePrice === 'number' &&
                  offer.compareAtBasePrice > offer.basePrice
                    ? Math.round(
                        ((offer.compareAtBasePrice - offer.basePrice) /
                          offer.compareAtBasePrice) *
                          100
                      )
                    : null;

                return (
                  <article
                    key={offer.id}
                    className="group w-[300px] sm:w-[348px] shrink-0 snap-start bg-[#FAF6F0] text-[#13202C] rounded-xl overflow-hidden flex flex-row transition-transform duration-200 hover:-translate-y-0.5"
                  >
                    <div
                      onClick={() => onViewDetails(offer)}
                      className="relative w-28 sm:w-32 bg-[#EFE6D8] overflow-hidden shrink-0 cursor-pointer"
                    >
                      <img
                        src={offer.imageUrl || parentRestaurant?.imageUrl || DEFAULT_RESTAURANT_COVER}
                        alt={offer.name}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-[1.04]"
                      />
                    </div>

                    <div className="p-3 flex-1 min-w-0 flex flex-col justify-between gap-2">
                      <div className="space-y-1">
                        <button
                          type="button"
                          onClick={() => {
                            if (parentRestaurant) {
                              onSelectRestaurant(parentRestaurant);
                            } else if (offer.merchantId) {
                              onSelectMerchant(offer.merchantId);
                            }
                          }}
                          className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-600 hover:text-[#C86D24] transition-colors max-w-full cursor-pointer"
                        >
                          {restaurantLogo ? (
                            <img
                              src={restaurantLogo}
                              alt={restaurantName}
                              referrerPolicy="no-referrer"
                              className="w-4 h-4 rounded object-cover shrink-0 ring-1 ring-black/10"
                            />
                          ) : (
                            <Store className="w-3 h-3 text-[#C86D24] shrink-0" />
                          )}
                          <span className="truncate">{restaurantName}</span>
                        </button>

                        <h3
                          onClick={() => onViewDetails(offer)}
                          className="font-display text-sm font-extrabold text-[#13202C] hover:text-[#C86D24] transition-colors line-clamp-1 cursor-pointer"
                        >
                          {offer.name}
                        </h3>

                        {(savingsAmount || discountPct) && (
                          <p className="text-[11px] font-bold text-[#B45309] tabular-nums">
                            {savingsAmount ? `وفّر ${savingsAmount} ج.م` : 'عرض خاص'}
                            {discountPct ? ` · خصم ${discountPct}%` : ''}
                          </p>
                        )}
                      </div>

                      <div className="pt-2 border-t border-[#E5DAC8] flex items-center justify-between gap-2">
                        <div className="flex flex-col leading-tight tabular-nums">
                          <span className="text-sm sm:text-base font-extrabold text-[#13202C]">
                            {formatEGP(finalPrice)}
                          </span>
                          {compareFinalPrice && (
                            <span className="text-[11px] text-slate-400 line-through">
                              {formatEGP(compareFinalPrice)}
                            </span>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => onQuickAdd(offer)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-[11px] font-bold cursor-pointer whitespace-nowrap shrink-0"
                        >
                          <ShoppingCart className="w-3 h-3" />
                          <span>أضف</span>
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 4. Filter Bar & Cuisine Navigation */}
      <div id="restaurants-directory-list" className="space-y-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-3.5 sm:p-4 space-y-3.5">
          {/* Search + Utility Controls */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-lg">
              <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={localSearch}
                onChange={(e) => setLocalSearch(e.target.value)}
                placeholder="ابحث باسم المطعم أو نوع الأكل (مشويات، أسماك، برجر، بيتزا...)"
                className="w-full text-xs sm:text-sm pr-10 pl-9 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-xl text-[#13202C] placeholder:text-slate-400 focus:outline-none focus:border-[#C86D24] focus:bg-white transition-colors"
              />
              {localSearch && (
                <button
                  type="button"
                  onClick={() => setLocalSearch('')}
                  aria-label="مسح البحث"
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {cafeCount > 0 && (
                <div className="inline-flex items-center p-1 bg-slate-100 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setTypeFilter('all')}
                    className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                      typeFilter === 'all'
                        ? 'bg-white text-[#13202C] shadow-xs'
                        : 'text-slate-600 hover:text-[#13202C]'
                    }`}
                  >
                    الكل ({allRestaurants.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setTypeFilter('restaurant')}
                    className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                      typeFilter === 'restaurant'
                        ? 'bg-white text-[#13202C] shadow-xs'
                        : 'text-slate-600 hover:text-[#13202C]'
                    }`}
                  >
                    <UtensilsCrossed className="w-3.5 h-3.5" />
                    <span>مطاعم ({restaurantCount})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setTypeFilter('cafe')}
                    className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                      typeFilter === 'cafe'
                        ? 'bg-white text-[#13202C] shadow-xs'
                        : 'text-slate-600 hover:text-[#13202C]'
                    }`}
                  >
                    <Coffee className="w-3.5 h-3.5" />
                    <span>كافيهات ({cafeCount})</span>
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={() => setSortByRating((v) => !v)}
                aria-pressed={sortByRating}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  sortByRating
                    ? 'bg-[#13202C] text-white border-[#13202C]'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-[#C86D24]'
                }`}
              >
                <Star
                  className={`w-3.5 h-3.5 ${
                    sortByRating ? 'fill-amber-400 text-amber-400' : 'text-amber-500'
                  }`}
                />
                <span>الأعلى تقييماً</span>
              </button>

              <button
                type="button"
                onClick={() => setOpenOnly((v) => !v)}
                aria-pressed={openOnly}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  openOnly
                    ? 'bg-emerald-700 text-white border-emerald-700'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-emerald-600'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                <span>مفتوح الآن</span>
              </button>

              {restaurantsWithOffersCount > 0 && (
                <button
                  type="button"
                  onClick={() => setOffersOnlyRestaurants((v) => !v)}
                  aria-pressed={offersOnlyRestaurants}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    offersOnlyRestaurants
                      ? 'bg-[#C86D24] text-white border-[#C86D24]'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-[#C86D24]'
                  }`}
                >
                  <Flame className="w-3.5 h-3.5" />
                  <span>بها عروض ({restaurantsWithOffersCount})</span>
                </button>
              )}
            </div>
          </div>

          {/* Horizontal Cuisine Segmented Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 -mx-1 px-1 scrollbar-none">
            {RESTAURANT_CUISINE_FILTERS.map((cuisine) => {
              const count = cuisineCounts[cuisine] || 0;
              if (cuisine !== 'الكل' && count === 0) return null;
              const active = cuisineFilter === cuisine;
              return (
                <button
                  key={cuisine}
                  type="button"
                  onClick={() => setCuisineFilter(cuisine)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#C86D24] text-white'
                      : 'bg-[#F8F9FA] text-slate-700 hover:bg-slate-100 hover:text-[#13202C]'
                  }`}
                >
                  <span>{cuisine}</span>
                  <span
                    className={`tabular-nums text-[11px] ${
                      active ? 'text-white/85' : 'text-slate-400'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Results Count Line */}
        <div className="flex items-center justify-between gap-2 px-1">
          <p className="text-xs sm:text-sm font-bold text-[#13202C]">
            {cuisineFilter === 'الكل' ? 'جميع المطاعم' : cuisineFilter}{' '}
            <span className="tabular-nums text-slate-500 font-semibold">
              ({filteredRestaurants.length})
            </span>
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetAllFilters}
              className="text-xs font-bold text-[#C86D24] hover:underline cursor-pointer whitespace-nowrap"
            >
              إعادة ضبط الفلاتر
            </button>
          )}
        </div>

        {/* 5. Restaurants Grid (2-col crisp mobile, 3-col balanced desktop) */}
        {filteredRestaurants.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-8 sm:p-12 text-center space-y-4">
            <div className="w-12 h-12 mx-auto rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center">
              <UtensilsCrossed className="w-6 h-6" />
            </div>
            <div className="space-y-1 max-w-md mx-auto">
              <h3 className="font-display text-lg font-extrabold text-[#13202C]">
                لا توجد مطاعم مطابقة لبحثك حالياً
              </h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                جرّب تغيير كلمة البحث أو اختيار تصنيف آخر لعرض جميع مطاعم مرسى مطروح المتاحة.
              </p>
            </div>
            <button
              type="button"
              onClick={resetAllFilters}
              className="px-5 py-2.5 rounded-xl bg-[#13202C] hover:bg-[#1E3142] text-white text-xs font-bold transition-colors cursor-pointer"
            >
              عرض جميع المطاعم ({allRestaurants.length})
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-5">
            {filteredRestaurants.map((restaurant) => {
              const count = menuCountByMerchant[restaurant.merchantId] || 0;
              const activeOffersCount = offerCountByMerchant[restaurant.merchantId] || 0;
              const rating = getEffectiveRating(restaurant, merchantRatingsMap);
              const openStatus = getRestaurantOpenStatus(restaurant);
              const deliveryLabel = restaurant.deliveryTimeText?.trim() || '35 - 50 دقيقة';
              const hasMinOrder =
                typeof restaurant.minOrderAmount === 'number' && restaurant.minOrderAmount > 0;
              const showSpecificAddress =
                Boolean(restaurant.address) && restaurant.address.trim() !== 'مرسى مطروح';
              const logoSrc = restaurant.logoUrl || restaurant.imageUrl || DEFAULT_RESTAURANT_COVER;

              return (
                <button
                  key={restaurant.id}
                  type="button"
                  onClick={() => onSelectRestaurant(restaurant)}
                  className="group text-right bg-white border border-slate-200/90 hover:border-[#C86D24]/70 rounded-2xl overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C86D24] flex flex-col cursor-pointer"
                >
                  {/* Wide Brand Cover Banner */}
                  <div className="relative aspect-[16/9] w-full bg-slate-900/5 overflow-hidden">
                    <img
                      src={restaurant.imageUrl || DEFAULT_RESTAURANT_COVER}
                      alt={restaurant.name}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className={`w-full h-full object-cover transition-transform duration-200 group-hover:scale-[1.03] ${
                        !openStatus.isOpen ? 'grayscale-[25%] opacity-90' : ''
                      }`}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-black/10 to-transparent pointer-events-none" />

                    {activeOffersCount > 0 && (
                      <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-rose-600 text-white text-[10px] sm:text-[11px] font-bold shadow-xs">
                        {activeOffersCount} عرض
                      </span>
                    )}
                  </div>

                  {/* Card Body with Anchored Brand Logo */}
                  <div className="px-3 sm:px-4 pb-3 sm:pb-4 flex-1 flex flex-col">
                    {/* Overlapping Logo + Rating Baseline */}
                    <div className="flex items-end justify-between gap-2 -mt-7 sm:-mt-8 mb-2.5 relative z-10">
                      <div className="w-12 h-12 sm:w-15 sm:h-15 rounded-xl bg-white p-0.5 shadow-md ring-2 ring-white overflow-hidden shrink-0">
                        <img
                          src={logoSrc}
                          alt={`شعار ${restaurant.name}`}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover rounded-[10px]"
                        />
                      </div>

                      {rating && (
                        <div className="inline-flex items-center gap-1 pb-0.5 text-xs font-bold text-[#13202C] tabular-nums">
                          <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-400 shrink-0" />
                          <span>{rating.average.toFixed(1)}</span>
                          {rating.isLive && rating.count > 0 && (
                            <span className="text-[11px] font-normal text-slate-400">
                              ({rating.count})
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Restaurant Title & Clean Unboxed Metadata */}
                    <div className="space-y-1 flex-1">
                      <h3 className="font-display text-sm sm:text-base font-extrabold text-[#13202C] group-hover:text-[#C86D24] transition-colors line-clamp-1">
                        {restaurant.name}
                      </h3>

                      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] sm:text-xs text-slate-500">
                        <span className="truncate max-w-[130px] sm:max-w-none">
                          {restaurant.cuisineTag ||
                            (restaurant.businessType === 'cafe' ? 'كافيه' : 'مطعم')}
                        </span>
                        <span aria-hidden="true" className="text-slate-300">
                          ·
                        </span>
                        <span
                          className={`font-semibold ${
                            openStatus.isOpen ? 'text-emerald-700' : 'text-rose-700'
                          }`}
                        >
                          {openStatus.label}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500 tabular-nums pt-0.5">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3 text-slate-400 shrink-0" />
                          <span>{deliveryLabel}</span>
                        </span>
                        {hasMinOrder && (
                          <>
                            <span aria-hidden="true" className="text-slate-300">
                              ·
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <ShoppingBag className="w-3 h-3 text-slate-400 shrink-0" />
                              <span>أدنى {formatEGP(restaurant.minOrderAmount!)}</span>
                            </span>
                          </>
                        )}
                      </div>

                      {restaurant.description && (
                        <p className="hidden sm:line-clamp-2 text-xs text-slate-500 leading-relaxed pt-1">
                          {restaurant.description}
                        </p>
                      )}

                      {showSpecificAddress && (
                        <div className="hidden sm:flex items-center gap-1 text-[11px] text-slate-400 pt-0.5">
                          <MapPin className="w-3 h-3 text-[#C86D24] shrink-0" />
                          <span className="truncate">{restaurant.address}</span>
                        </div>
                      )}
                    </div>

                    {/* Footer Action Line */}
                    <div className="pt-2.5 mt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                      <span className="text-[11px] font-medium text-slate-500 tabular-nums truncate">
                        {count > 0 ? `${count} صنف في المنيو` : 'المنيو قريباً'}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[11px] sm:text-xs font-bold text-[#C86D24] whitespace-nowrap shrink-0">
                        <span>المنيو</span>
                        <ArrowLeft className="w-3.5 h-3.5 transition-transform duration-200 group-hover:-translate-x-0.5" />
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Standalone menu items not linked to a named restaurant */}
      {standaloneMenuItems.length > 0 && (
        <div className="space-y-4 pt-2 border-t border-slate-200">
          <h2 className="font-display text-lg font-bold text-[#13202C]">
            أصناف ووجبات إضافية ({standaloneMenuItems.length})
          </h2>
          <div className="grid grid-cols-3 gap-2.5 sm:gap-4 lg:gap-6">
            {standaloneMenuItems.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                paymentMethod={paymentMethod}
                onViewDetails={onViewDetails}
                onQuickAdd={onQuickAdd}
                isWishlisted={wishlistIdSet.has(product.id)}
                onToggleWishlist={onToggleWishlist}
                ratingSummary={ratingsMap[product.id]}
                onSelectMerchant={onSelectMerchant}
              />
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
