import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Clock,
  Coffee,
  Heart,
  LayoutGrid,
  MapPin,
  Plus,
  Search,
  Share2,
  ShoppingBag,
  ShoppingCart,
  Star,
  Truck,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import {
  MerchantRatingSummary,
  PaymentMethod,
  Product,
  ProductRatingSummary,
  RestaurantProfile,
  sanitizeMenuCategories,
} from '../types';
import { matchesProductQuery } from '../utils/arabicSearch';
import { calculateFinalUnitPrice, formatEGP } from '../utils/pricing';
import { getRestaurantOpenStatus } from '../utils/restaurantHelpers';
import { shareAppContent } from '../utils/appExperience';
import { MerchantReviewsSection } from './MerchantReviewsSection';

interface RestaurantMenuViewProps {
  restaurant: RestaurantProfile;
  products: Product[];
  paymentMethod: PaymentMethod;
  wishlistIdSet: Set<string>;
  ratingsMap: Record<string, ProductRatingSummary>;
  merchantRating?: MerchantRatingSummary;
  userUid: string | null;
  userDisplayName?: string | null;
  isSupervisor?: boolean;
  hasOrderedFromMerchant?: boolean;
  onRequestAuth?: () => void;
  onBackToRestaurants: () => void;
  onBackHome: () => void;
  onViewDetails: (product: Product, selectedWeightKg?: number) => void;
  onQuickAdd: (product: Product, weightKg?: number) => void;
  onToggleWishlist: (product: Product) => void;
  onSelectMerchant: (merchantId: string) => void;
}

const DEFAULT_RESTAURANT_COVER = '/src/assets/images/cat_restaurants_cafes_1795184669133.jpg';
const OTHER_SECTION_KEY = '__other__';
const OTHER_SECTION_LABEL = 'أصناف أخرى';

interface MenuSectionGroup {
  key: string;
  label: string;
  items: Product[];
}

export function RestaurantMenuView({
  restaurant,
  products,
  paymentMethod,
  wishlistIdSet,
  ratingsMap,
  merchantRating,
  userUid,
  userDisplayName,
  isSupervisor = false,
  hasOrderedFromMerchant = false,
  onRequestAuth,
  onBackToRestaurants,
  onBackHome,
  onViewDetails,
  onQuickAdd,
  onToggleWishlist,
  onSelectMerchant,
}: RestaurantMenuViewProps) {
  const [selectedSection, setSelectedSection] = useState<string>('all');
  const [localSearch, setLocalSearch] = useState('');
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);

  // Reset filters whenever the customer switches to a different restaurant
  useEffect(() => {
    setSelectedSection('all');
    setLocalSearch('');
  }, [restaurant.id]);

  const trimmedSearch = localSearch.trim();

  // Filter products by optional local search query inside this restaurant
  const searchedProducts = useMemo(() => {
    if (!trimmedSearch) return products;
    return products.filter(
      (p) =>
        matchesProductQuery(p, trimmedSearch) ||
        (p.menuCategory || '').toLowerCase().includes(trimmedSearch.toLowerCase())
    );
  }, [products, trimmedSearch]);

  // Build ordered menu sections from RestaurantProfile.menuCategories + any extra product menuCategory values
  const menuSections = useMemo<MenuSectionGroup[]>(() => {
    const configured = sanitizeMenuCategories(restaurant.menuCategories);
    const orderedKeys: string[] = [...configured];
    const seenLower = new Set(configured.map((c) => c.toLowerCase()));

    // Discover any additional menuCategory present on products
    for (const p of products) {
      const cat = (p.menuCategory || '').trim();
      if (cat && !seenLower.has(cat.toLowerCase())) {
        seenLower.add(cat.toLowerCase());
        orderedKeys.push(cat);
      }
    }

    const buckets = new Map<string, Product[]>();
    for (const key of orderedKeys) {
      buckets.set(key.toLowerCase(), []);
    }
    const uncategorized: Product[] = [];

    for (const p of searchedProducts) {
      const cat = (p.menuCategory || '').trim();
      const lower = cat.toLowerCase();
      if (cat && buckets.has(lower)) {
        buckets.get(lower)!.push(p);
      } else {
        uncategorized.push(p);
      }
    }

    const groups: MenuSectionGroup[] = orderedKeys.map((label) => ({
      key: label,
      label,
      items: buckets.get(label.toLowerCase()) || [],
    }));

    if (uncategorized.length > 0) {
      groups.push({
        key: OTHER_SECTION_KEY,
        label: groups.length === 0 ? 'قائمة الأصناف' : OTHER_SECTION_LABEL,
        items: uncategorized,
      });
    }

    return groups;
  }, [restaurant.menuCategories, products, searchedProducts]);

  // Sections that have items (or all configured sections if restaurant has defined them)
  const navTabs = useMemo(() => {
    return menuSections.filter((s) => s.items.length > 0 || s.key !== OTHER_SECTION_KEY);
  }, [menuSections]);

  const visibleSections = useMemo(() => {
    if (selectedSection === 'all') {
      return menuSections.filter((s) => s.items.length > 0);
    }
    return menuSections.filter((s) => s.key === selectedSection);
  }, [menuSections, selectedSection]);

  const isCafe = restaurant.businessType === 'cafe';
  const openStatus = getRestaurantOpenStatus(restaurant);
  const deliveryLabel = restaurant.deliveryTimeText?.trim() || '30 - 45 دقيقة';
  const hasMinOrder =
    typeof restaurant.minOrderAmount === 'number' && restaurant.minOrderAmount > 0;
  const coverSrc = restaurant.imageUrl || DEFAULT_RESTAURANT_COVER;
  const logoSrc = restaurant.logoUrl || restaurant.imageUrl || DEFAULT_RESTAURANT_COVER;
  const displayRating =
    merchantRating && merchantRating.count > 0
      ? { average: merchantRating.average, count: merchantRating.count, isLive: true }
      : typeof restaurant.initialRating === 'number' && restaurant.initialRating > 0
      ? { average: restaurant.initialRating, count: 0, isLive: false }
      : null;

  return (
    <section className="space-y-5">
      {/* Restaurant / Cafe Header Card with Cover Banner & Anchored Brand Logo */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xs">
        <div className="relative h-32 sm:h-44 w-full bg-slate-900 overflow-hidden">
          <img
            src={coverSrc}
            alt={restaurant.name}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/20 to-transparent" />
        </div>

        <div className="px-4 sm:px-6 pb-5 pt-0 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="flex items-start sm:items-end gap-4 min-w-0 -mt-10 sm:-mt-12 relative z-10">
            <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-white p-1 shadow-md ring-2 ring-white overflow-hidden shrink-0">
              <img
                src={logoSrc}
                alt={`شعار ${restaurant.name}`}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover rounded-xl"
              />
            </div>

            <div className="min-w-0 pt-11 sm:pt-0 space-y-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                <span className="font-semibold text-[#C86D24]">
                  {restaurant.cuisineTag || (isCafe ? 'كافيه معتمد' : 'مطعم معتمد')}
                </span>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span
                  className={`font-bold ${
                    openStatus.isOpen ? 'text-emerald-700' : 'text-rose-700'
                  }`}
                >
                  {openStatus.label}
                </span>
                {displayRating && (
                  <>
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        document
                          .getElementById(`merchant-reviews-${restaurant.merchantId}`)
                          ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                      }}
                      className="inline-flex items-center gap-1 font-bold text-[#13202C] hover:text-[#C86D24] transition-colors cursor-pointer tabular-nums"
                    >
                      <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-400" />
                      <span>{displayRating.average.toFixed(1)}</span>
                      {displayRating.isLive && (
                        <span className="text-slate-400 font-normal">
                          ({displayRating.count} تقييم)
                        </span>
                      )}
                    </button>
                  </>
                )}
              </div>

              <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#13202C] truncate">
                {restaurant.name}
              </h2>

              {restaurant.description && (
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed max-w-2xl">
                  {restaurant.description}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-xs text-slate-500 tabular-nums">
                <span className="inline-flex items-center gap-1">
                  <Truck className="w-3.5 h-3.5 text-[#C86D24] shrink-0" />
                  <span>التوصيل: {deliveryLabel}</span>
                </span>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>{openStatus.hoursLabel}</span>
                </span>
                {hasMinOrder && (
                  <>
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                    <span className="inline-flex items-center gap-1 font-semibold text-[#13202C]">
                      <ShoppingBag className="w-3.5 h-3.5 text-[#C86D24] shrink-0" />
                      <span>حد أدنى: {formatEGP(restaurant.minOrderAmount!)}</span>
                    </span>
                  </>
                )}
                {restaurant.address && (
                  <>
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-[#C86D24] shrink-0" />
                      <span>{restaurant.address}</span>
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={async () => {
                const outcome = await shareAppContent({
                  title: `منيو ${restaurant.name} — متجر سند`,
                  text: `اطلب من ${restaurant.name} عبر تطبيق سند للموظفين (${products.length} صنف متاح).`,
                  url:
                    typeof window !== 'undefined'
                      ? `${window.location.origin}/#/category/restaurants_cafes`
                      : undefined,
                });
                if (outcome === 'shared') {
                  setShareFeedback('تمت المشاركة ✓');
                  window.setTimeout(() => setShareFeedback(null), 2000);
                } else if (outcome === 'copied') {
                  setShareFeedback('تم النسخ ✓');
                  window.setTimeout(() => setShareFeedback(null), 2000);
                }
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-[#C86D24] bg-amber-50 border border-amber-200 rounded-lg hover:bg-amber-100 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>{shareFeedback || 'مشاركة المنيو'}</span>
            </button>
            <button
              type="button"
              onClick={onBackToRestaurants}
              className="px-4 py-2 text-xs font-bold text-[#13202C] bg-white border border-amber-300 rounded-lg hover:bg-amber-50 hover:border-[#C86D24] transition-colors cursor-pointer whitespace-nowrap"
            >
              {restaurant.directorySection === 'oriental_sweets'
                ? 'العودة لقسم الحلواني'
                : 'العودة لقائمة المطاعم والكافيهات'}
            </button>
            <button
              type="button"
              onClick={onBackHome}
              className="px-3 py-2 text-xs font-semibold text-slate-600 bg-slate-50 border border-slate-200 rounded-lg hover:border-slate-300 transition-colors cursor-pointer whitespace-nowrap"
            >
              الرئيسية
            </button>
          </div>
        </div>

        {!openStatus.isOpen && (
          <div className="px-4 sm:px-6 py-2.5 bg-rose-50 border-t border-rose-200/80 flex items-center gap-2 text-xs font-semibold text-rose-800">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>
              {openStatus.detailText} — يمكنك تصفح المنيو وتجهيز سلتك الآن وسيتم تنفيذ الطلب فور بدء ساعات العمل.
            </span>
          </div>
        )}

        {/* Sticky-friendly Menu Category Tabs & In-Menu Search */}
        {products.length > 0 && (
          <div className="px-4 sm:px-6 py-3.5 bg-white border-t border-amber-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0">
              <button
                type="button"
                onClick={() => setSelectedSection('all')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedSection === 'all'
                    ? 'bg-[#13202C] text-white border-[#13202C]'
                    : 'bg-[#F8F9FA] text-slate-700 border-slate-200 hover:border-[#C86D24] hover:text-[#C86D24]'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>كل المنيو</span>
                <span className="font-mono-nums opacity-80">({searchedProducts.length})</span>
              </button>

              {navTabs.map((section) => {
                const isActive = selectedSection === section.key;
                return (
                  <button
                    key={section.key}
                    type="button"
                    onClick={() => setSelectedSection(section.key)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isActive
                        ? 'bg-[#C86D24] text-white border-[#C86D24]'
                        : 'bg-amber-50/60 text-[#13202C] border-amber-200/80 hover:border-[#C86D24] hover:bg-amber-50'
                    }`}
                  >
                    <span>{section.label}</span>
                    <span className="font-mono-nums opacity-85">({section.items.length})</span>
                  </button>
                );
              })}
            </div>

            <div className="relative lg:w-64 shrink-0">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={localSearch}
                onChange={(e) => setLocalSearch(e.target.value)}
                placeholder={`ابحث في منيو ${restaurant.name}...`}
                className="w-full text-xs pr-8 pl-7 py-2 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24] focus:bg-white"
              />
              {localSearch && (
                <button
                  type="button"
                  onClick={() => setLocalSearch('')}
                  aria-label="مسح البحث"
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Categorized Menu Product Sections */}
      {products.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-8 sm:p-10 text-center space-y-4">
          <div className="w-12 h-12 mx-auto rounded-xl bg-amber-50 text-[#C86D24] flex items-center justify-center">
            {isCafe ? <Coffee className="w-6 h-6" /> : <UtensilsCrossed className="w-6 h-6" />}
          </div>
          <div className="space-y-1.5 max-w-md mx-auto">
            <h3 className="font-display text-base sm:text-lg font-extrabold text-[#13202C]">
              جاري تجهيز منيو {restaurant.name}
            </h3>
            <p className="text-xs sm:text-sm text-slate-500 leading-relaxed">
              يتم الآن إضافة الأصناف والأسعار الخاصة بـ {restaurant.name} لتكون متاحة للطلب المباشر قريباً.
            </p>
          </div>
          {restaurant.menuCategories && restaurant.menuCategories.length > 0 && (
            <p className="text-xs text-slate-500">
              الأقسام القادمة:{' '}
              <span className="font-semibold text-[#13202C]">
                {restaurant.menuCategories.join(' · ')}
              </span>
            </p>
          )}
          <div className="pt-1">
            <button
              type="button"
              onClick={onBackToRestaurants}
              className="px-5 py-2.5 rounded-xl bg-[#13202C] hover:bg-[#1E3142] text-white text-xs font-bold transition-colors cursor-pointer"
            >
              تصفح باقي المطاعم
            </button>
          </div>
        </div>
      ) : visibleSections.length === 0 ||
        visibleSections.every((section) => section.items.length === 0) ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-3">
          <p className="text-sm font-semibold text-slate-600">
            {trimmedSearch
              ? `لا توجد أصناف مطابقة للبحث «${trimmedSearch}» في هذا التصنيف.`
              : 'لا توجد أصناف مضافة في هذا التصنيف حالياً.'}
          </p>
          <button
            type="button"
            onClick={() => {
              setSelectedSection('all');
              setLocalSearch('');
            }}
            className="px-4 py-2 bg-amber-50 border border-amber-300 text-[#9A4E12] text-xs font-bold rounded-lg hover:bg-amber-100 transition-colors cursor-pointer"
          >
            عرض جميع أقسام المنيو
          </button>
        </div>
      ) : (
        <div className="space-y-8">
          {visibleSections.map((section) => {
            if (section.items.length === 0) return null;
            const isOfferSection =
              section.label.includes('عرض') ||
              section.label.includes('عروض') ||
              section.items.every(
                (item) =>
                  item.isOnOffer ||
                  (typeof item.compareAtBasePrice === 'number' &&
                    item.compareAtBasePrice > item.basePrice)
              );

            return (
              <div key={section.key} className="space-y-4">
                <div className="flex items-baseline justify-between gap-3 border-b border-slate-200 pb-2.5">
                  <div className="flex items-baseline gap-2.5">
                    <h3 className="font-display text-lg sm:text-xl font-extrabold text-[#13202C]">
                      {section.label}
                    </h3>
                    <span className="text-xs font-semibold text-slate-400 tabular-nums">
                      · {section.items.length} صنف
                    </span>
                  </div>
                  {selectedSection !== 'all' && (
                    <button
                      type="button"
                      onClick={() => setSelectedSection('all')}
                      className="text-xs font-bold text-[#C86D24] hover:underline cursor-pointer"
                    >
                      عرض كل التصنيفات
                    </button>
                  )}
                </div>

                {isOfferSection ? (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {section.items.map((product) => {
                      const finalPrice = calculateFinalUnitPrice(product.basePrice, paymentMethod);
                      const comparePrice =
                        typeof product.compareAtBasePrice === 'number' &&
                        product.compareAtBasePrice > product.basePrice
                          ? calculateFinalUnitPrice(product.compareAtBasePrice, paymentMethod)
                          : null;
                      const savings =
                        comparePrice && comparePrice > finalPrice
                          ? Math.round(comparePrice - finalPrice)
                          : null;
                      const discountPct =
                        typeof product.compareAtBasePrice === 'number' &&
                        product.compareAtBasePrice > product.basePrice
                          ? Math.round(
                              ((product.compareAtBasePrice - product.basePrice) /
                                product.compareAtBasePrice) *
                                100
                            )
                          : null;

                      return (
                        <article
                          key={product.id}
                          className="group bg-[#13202C] text-white rounded-2xl overflow-hidden flex flex-col sm:flex-row transition-transform duration-200 hover:-translate-y-0.5"
                        >
                          <div
                            onClick={() => onViewDetails(product)}
                            className="sm:w-52 aspect-[16/10] sm:aspect-auto bg-[#1D2F3F] overflow-hidden shrink-0 cursor-pointer"
                          >
                            <img
                              src={product.imageUrl || DEFAULT_RESTAURANT_COVER}
                              alt={product.name}
                              loading="lazy"
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                            />
                          </div>

                          <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-3">
                            <div className="space-y-1.5">
                              {(savings || discountPct) && (
                                <p className="text-xs font-bold text-[#F59E0B] tabular-nums">
                                  {savings ? `وفّر ${savings} ج.م` : 'عرض خاص'}
                                  {discountPct ? ` · خصم ${discountPct}%` : ''}
                                </p>
                              )}
                              <h4
                                onClick={() => onViewDetails(product)}
                                className="font-display text-base sm:text-lg font-extrabold text-white group-hover:text-[#F59E0B] transition-colors cursor-pointer"
                              >
                                {product.name}
                              </h4>
                              {product.description && (
                                <p className="text-xs text-slate-300 line-clamp-2 leading-relaxed">
                                  {product.description}
                                </p>
                              )}
                            </div>

                            <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-2">
                              <div className="flex items-baseline gap-2 tabular-nums">
                                <span className="text-lg font-extrabold text-white">
                                  {formatEGP(finalPrice)}
                                </span>
                                {comparePrice && (
                                  <span className="text-xs text-slate-400 line-through">
                                    {formatEGP(comparePrice)}
                                  </span>
                                )}
                              </div>

                              <button
                                type="button"
                                onClick={() => onQuickAdd(product)}
                                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
                              >
                                <ShoppingCart className="w-3.5 h-3.5" />
                                <span>اطلب العرض</span>
                              </button>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
                    {section.items.map((product) => {
                      const finalPrice = calculateFinalUnitPrice(product.basePrice, paymentMethod);
                      const comparePrice =
                        typeof product.compareAtBasePrice === 'number' &&
                        product.compareAtBasePrice > product.basePrice
                          ? calculateFinalUnitPrice(product.compareAtBasePrice, paymentMethod)
                          : null;
                      const isWishlisted = wishlistIdSet.has(product.id);
                      const itemRating = ratingsMap[product.id];

                      return (
                        <article
                          key={product.id}
                          className="group bg-white border border-slate-200/90 hover:border-[#C86D24]/60 rounded-2xl overflow-hidden flex flex-row sm:flex-col transition-all duration-200 hover:-translate-y-0.5 hover:shadow-sm"
                        >
                          <div
                            onClick={() => onViewDetails(product)}
                            className={`relative w-28 sm:w-full sm:aspect-[4/3] overflow-hidden shrink-0 cursor-pointer ${
                              product.id.startsWith('tp_') ||
                              product.id.startsWith('negro_') ||
                              (product.id.startsWith('split_') && !product.isOnOffer) ||
                              (product.id.startsWith('fourte_') && !product.isOnOffer) ||
                              (product.id.startsWith('donutsaya_') &&
                                product.id !== 'donutsaya_box_best_seller' &&
                                product.id !== 'donutsaya_box_el_lamma') ||
                              (product.id.startsWith('saber_') &&
                                product.id !== 'saber_torta_heart')
                                ? 'bg-white p-2 border-b sm:border-b border-slate-100'
                                : 'bg-[#F7F2EA]'
                            }`}
                          >
                            <img
                              src={product.imageUrl || DEFAULT_RESTAURANT_COVER}
                              alt={product.name}
                              loading="lazy"
                              referrerPolicy="no-referrer"
                              className={`w-full h-full transition-transform duration-200 group-hover:scale-[1.03] ${
                                product.id.startsWith('tp_') ||
                                product.id.startsWith('negro_') ||
                                (product.id.startsWith('split_') && !product.isOnOffer) ||
                                (product.id.startsWith('fourte_') && !product.isOnOffer) ||
                                (product.id.startsWith('donutsaya_') &&
                                  product.id !== 'donutsaya_box_best_seller' &&
                                  product.id !== 'donutsaya_box_el_lamma') ||
                                (product.id.startsWith('saber_') &&
                                  product.id !== 'saber_torta_heart')
                                  ? 'object-contain'
                                  : 'object-cover'
                              }`}
                            />
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onToggleWishlist(product);
                              }}
                              aria-label={isWishlisted ? 'إزالة من المفضلة' : 'إضافة للمفضلة'}
                              className="absolute top-2 left-2 w-8 h-8 rounded-lg bg-white/90 hover:bg-white text-slate-600 flex items-center justify-center shadow-xs transition-colors cursor-pointer"
                            >
                              <Heart
                                className={`w-4 h-4 ${
                                  isWishlisted ? 'fill-rose-500 text-rose-500' : 'text-slate-500'
                                }`}
                              />
                            </button>
                          </div>

                          <div className="p-3.5 sm:p-4 flex-1 flex flex-col justify-between gap-2.5 min-w-0">
                            <div className="space-y-1">
                              <div className="flex items-start justify-between gap-2">
                                <h4
                                  onClick={() => onViewDetails(product)}
                                  className="font-display text-sm sm:text-base font-extrabold text-[#13202C] group-hover:text-[#C86D24] transition-colors line-clamp-1 cursor-pointer"
                                >
                                  {product.name}
                                </h4>
                                {itemRating && itemRating.count > 0 && (
                                  <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-[#13202C] tabular-nums shrink-0">
                                    <Star className="w-3 h-3 text-amber-500 fill-amber-400" />
                                    {itemRating.average.toFixed(1)}
                                  </span>
                                )}
                              </div>
                              {product.description && (
                                <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                                  {product.description}
                                </p>
                              )}
                            </div>

                            <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                              <div className="flex items-baseline gap-1.5 tabular-nums">
                                <span className="text-sm sm:text-base font-extrabold text-[#13202C]">
                                  {formatEGP(finalPrice)}
                                </span>
                                {comparePrice && (
                                  <span className="text-[11px] text-slate-400 line-through">
                                    {formatEGP(comparePrice)}
                                  </span>
                                )}
                              </div>

                              <button
                                type="button"
                                onClick={() => onQuickAdd(product)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#13202C] hover:bg-[#C86D24] text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                              >
                                <Plus className="w-3.5 h-3.5" />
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
            );
          })}
        </div>
      )}

      {/* Dedicated Restaurant / Cafe Customer Reviews (Separate from Product Quality) */}
      <MerchantReviewsSection
        merchantId={restaurant.merchantId}
        merchantName={restaurant.name}
        merchantType={restaurant.businessType}
        userUid={userUid}
        userDisplayName={userDisplayName}
        isSupervisor={isSupervisor}
        hasOrderedFromMerchant={hasOrderedFromMerchant}
        onRequestAuth={onRequestAuth}
      />
    </section>
  );
}
