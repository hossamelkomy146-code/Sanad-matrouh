import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  Heart,
  Percent,
  Plus,
  Search,
  SlidersHorizontal,
  Smartphone,
  X,
} from 'lucide-react';
import { PaymentMethod, Product, ProductRatingSummary } from '../types';
import {
  calculateMonthlyAmount,
  calculateWeightedUnitPrice,
  formatEGP,
} from '../utils/pricing';
import {
  MOBILE_ACCESSORIES_SUBSECTIONS,
  MobileAccessoriesSubSection,
} from '../data/mobileAccessoriesProducts';

interface MobileAccessoriesMarketViewProps {
  products: Product[];
  paymentMethod: PaymentMethod;
  wishlistIdSet: Set<string>;
  ratingsMap: Record<string, ProductRatingSummary>;
  onViewDetails: (product: Product, selectedWeightKg?: number) => void;
  onQuickAdd: (product: Product, selectedWeightKg?: number) => void;
  onToggleWishlist: (product: Product) => void;
  onBackHome: () => void;
}

type SortOption = 'featured' | 'offers_first' | 'price_asc' | 'price_desc' | 'name';

const PAGE_BATCH_SIZE = 48;

export const MobileAccessoriesMarketView: React.FC<MobileAccessoriesMarketViewProps> = ({
  products,
  paymentMethod,
  wishlistIdSet,
  onViewDetails,
  onQuickAdd,
  onToggleWishlist,
  onBackHome,
}) => {
  const [activeSub, setActiveSub] = useState<'all' | MobileAccessoriesSubSection>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [offersOnly, setOffersOnly] = useState(false);
  const [sortBy, setSortBy] = useState<SortOption>('featured');
  const [visibleCount, setVisibleCount] = useState(PAGE_BATCH_SIZE);
  const [justAddedId, setJustAddedId] = useState<string | null>(null);

  const subCounts = useMemo(() => {
    const counts: Record<string, number> = { all: products.length };
    for (const p of products) {
      const key = p.menuCategory || '';
      counts[key] = (counts[key] || 0) + 1;
    }
    return counts;
  }, [products]);

  const offersCount = useMemo(
    () =>
      products.filter((p) => p.basePrice > 0 && Boolean(p.isOnOffer || p.compareAtBasePrice))
        .length,
    [products]
  );

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let list = products;
    if (activeSub !== 'all') {
      list = list.filter((p) => p.menuCategory === activeSub);
    }
    if (offersOnly) {
      list = list.filter((p) => p.basePrice > 0 && Boolean(p.isOnOffer || p.compareAtBasePrice));
    }
    if (q) {
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (p.description || '').toLowerCase().includes(q) ||
          (p.menuCategory || '').toLowerCase().includes(q)
      );
    }
    if (sortBy === 'offers_first') {
      return [...list].sort(
        (a, b) =>
          Number(Boolean(b.compareAtBasePrice)) - Number(Boolean(a.compareAtBasePrice))
      );
    }
    if (sortBy === 'price_asc') {
      return [...list].sort((a, b) => {
        const pa = a.basePrice > 0 ? a.basePrice : Number.MAX_SAFE_INTEGER;
        const pb = b.basePrice > 0 ? b.basePrice : Number.MAX_SAFE_INTEGER;
        return pa - pb;
      });
    }
    if (sortBy === 'price_desc') {
      return [...list].sort((a, b) => b.basePrice - a.basePrice);
    }
    if (sortBy === 'name') {
      return [...list].sort((a, b) => a.name.localeCompare(b.name, 'ar'));
    }
    return list;
  }, [products, activeSub, offersOnly, searchQuery, sortBy]);

  const displayedProducts = useMemo(
    () => filteredProducts.slice(0, visibleCount),
    [filteredProducts, visibleCount]
  );

  const activeSubMeta = useMemo(
    () => MOBILE_ACCESSORIES_SUBSECTIONS.find((s) => s.id === activeSub) || null,
    [activeSub]
  );

  const handleSelectSub = (sub: 'all' | MobileAccessoriesSubSection) => {
    setActiveSub(sub);
    setVisibleCount(PAGE_BATCH_SIZE);
  };

  const handleAdd = (e: React.MouseEvent, product: Product) => {
    e.stopPropagation();
    if (!Number.isFinite(product.basePrice) || product.basePrice <= 0) return;
    onQuickAdd(product);
    setJustAddedId(product.id);
    window.setTimeout(() => {
      setJustAddedId((curr) => (curr === product.id ? null : curr));
    }, 900);
  };

  const hasActiveFilters =
    activeSub !== 'all' ||
    offersOnly ||
    searchQuery.trim().length > 0 ||
    sortBy !== 'featured';

  return (
    <section
      dir="rtl"
      className="bg-[#F6F7FA] -mx-3 sm:-mx-6 px-3 sm:px-6 py-4 sm:py-6 rounded-2xl border border-slate-200 space-y-6"
    >
      {/* Editorial Deep Slate & Copper Tech Header */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-l from-[#13202C] via-[#1B2D3E] to-[#243B52] text-white border border-slate-700">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-7 p-5 sm:p-7 space-y-3 flex flex-col justify-center">
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={onBackHome}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300 hover:text-white transition-colors cursor-pointer"
              >
                <ArrowRight className="w-4 h-4" />
                <span>العودة إلى أقسام سند</span>
              </button>
              <span className="text-[11px] font-mono-nums text-[#F5B076] tracking-wide">
                {products.length} منتج أصلي
              </span>
            </div>

            <div className="space-y-1.5">
              <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-[#F59E56]">
                <Smartphone className="w-3.5 h-3.5" />
                <span>سند تك · إكسسوارات المحمول والإلكترونيات</span>
              </p>
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-white leading-tight">
                إكسسوارات المحمول
              </h1>
              <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
                ساعات ذكية، سماعات بلوتوث وسلك، باور بانك أصلي، صبات RGB، مبردات ألعاب، شواحن وكابلات سريعة، ماكينات عناية وكشافات طوارئ — تصلك لباب البيت بتوصيل سند السريع.
              </p>
            </div>
          </div>

          <div className="lg:col-span-5 grid grid-cols-3 gap-2 p-4 sm:p-5 bg-white/5 border-t lg:border-t-0 lg:border-r border-white/10">
            {[
              '/assets/mobile_accessories/p_081.webp',
              '/assets/mobile_accessories/p_011.webp',
              '/assets/mobile_accessories/p_029.webp',
            ].map((img, i) => (
              <div
                key={i}
                className="bg-white rounded-xl p-2 flex items-center justify-center aspect-square overflow-hidden shadow-sm"
              >
                <img
                  src={img}
                  alt="إكسسوارات محمول"
                  className="w-full h-full object-contain"
                  loading="lazy"
                />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Sub-sections Visual Selector */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-sm sm:text-base font-extrabold text-[#13202C]">
            تصفّح حسب الفئة
          </h2>
          {activeSub !== 'all' && (
            <button
              type="button"
              onClick={() => handleSelectSub('all')}
              className="text-xs font-bold text-[#C86D24] hover:underline cursor-pointer"
            >
              عرض كل الإكسسوارات ({products.length})
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5">
          {MOBILE_ACCESSORIES_SUBSECTIONS.map((sub) => {
            const count = subCounts[sub.id] || 0;
            if (count === 0) return null;
            const isSelected = activeSub === sub.id;
            return (
              <button
                key={sub.id}
                type="button"
                onClick={() => handleSelectSub(isSelected ? 'all' : sub.id)}
                className={`group text-right rounded-xl p-2.5 border transition-all cursor-pointer flex items-center gap-2.5 ${
                  isSelected
                    ? 'bg-[#13202C] text-white border-[#13202C] shadow-md'
                    : 'bg-white text-[#13202C] border-slate-200 hover:border-[#C86D24]/60 hover:shadow-xs'
                }`}
              >
                <div className="w-11 h-11 rounded-lg bg-white p-1 shrink-0 border border-slate-100 flex items-center justify-center overflow-hidden">
                  <img
                    src={sub.coverImage}
                    alt={sub.title}
                    loading="lazy"
                    className="w-full h-full object-contain group-hover:scale-105 transition-transform"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold leading-snug truncate">{sub.title}</div>
                  <div
                    className={`text-[10.5px] font-mono-nums mt-0.5 ${
                      isSelected ? 'text-amber-300' : 'text-slate-500'
                    }`}
                  >
                    {count} منتج
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Search, Offers & Sort Toolbar */}
      <div className="bg-white rounded-xl border border-slate-200 p-3 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setVisibleCount(PAGE_BATCH_SIZE);
            }}
            placeholder="ابحث عن سماعة، ساعة، شاحن، كابل، باور بانك، Kemei..."
            className="w-full pr-9 pl-8 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="مسح البحث"
              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {offersCount > 0 && (
            <button
              type="button"
              onClick={() => setOffersOnly((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                offersOnly
                  ? 'bg-[#C86D24] text-white border-[#C86D24]'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-[#C86D24]/50'
              }`}
            >
              <Percent className="w-3.5 h-3.5" />
              <span>العروض ({offersCount})</span>
            </button>
          )}

          <div className="inline-flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5">
            <SlidersHorizontal className="w-3.5 h-3.5 text-slate-500" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="text-xs font-semibold text-[#13202C] bg-transparent focus:outline-none cursor-pointer"
            >
              <option value="featured">الترتيب الافتراضي</option>
              <option value="price_asc">السعر: الأقل أولاً</option>
              <option value="price_desc">السعر: الأعلى أولاً</option>
              <option value="offers_first">العروض أولاً</option>
              <option value="name">الاسم أ - ي</option>
            </select>
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                setActiveSub('all');
                setSearchQuery('');
                setOffersOnly(false);
                setSortBy('featured');
              }}
              className="text-xs font-bold text-rose-600 hover:underline px-2 cursor-pointer"
            >
              إعادة ضبط
            </button>
          )}
        </div>
      </div>

      {/* Active Sub-section Banner */}
      {activeSubMeta && (
        <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-white border border-slate-200">
          <div>
            <h3 className="font-display text-sm sm:text-base font-extrabold text-[#13202C]">
              {activeSubMeta.title}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">{activeSubMeta.subtitle}</p>
          </div>
          <span className="text-xs font-mono-nums font-bold text-[#C86D24] shrink-0">
            {filteredProducts.length} منتج
          </span>
        </div>
      )}

      {/* 2-Column Mobile / 4-Column Desktop Product Grid */}
      {displayedProducts.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-2">
          <p className="text-sm font-bold text-[#13202C]">لا توجد منتجات مطابقة لبحثك حالياً</p>
          <p className="text-xs text-slate-500">جرّب البحث بكلمة أخرى أو تصفّح جميع الفئات.</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-4">
          {displayedProducts.map((product) => {
            const isUnpriced = !Number.isFinite(product.basePrice) || product.basePrice <= 0;
            const finalPrice = isUnpriced
              ? 0
              : calculateWeightedUnitPrice(product.basePrice, paymentMethod, 1);
            const comparePrice =
              !isUnpriced &&
              product.compareAtBasePrice &&
              product.compareAtBasePrice > product.basePrice
                ? calculateWeightedUnitPrice(product.compareAtBasePrice, paymentMethod, 1)
                : null;
            const monthly =
              !isUnpriced && paymentMethod === 'installment3'
                ? calculateMonthlyAmount(finalPrice, paymentMethod)
                : null;
            const isWishlisted = wishlistIdSet.has(product.id);
            const isOutOfStock = product.stock <= 0;
            const justAdded = justAddedId === product.id;

            return (
              <article
                key={product.id}
                onClick={() => onViewDetails(product)}
                className="group bg-white rounded-xl sm:rounded-2xl border border-slate-200/90 hover:border-[#C86D24]/50 hover:shadow-md transition-all overflow-hidden flex flex-col cursor-pointer"
              >
                <div className="relative aspect-square bg-white p-3 flex items-center justify-center overflow-hidden border-b border-slate-100">
                  <img
                    src={product.imageUrl}
                    alt={product.name}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-300"
                  />
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleWishlist(product);
                    }}
                    aria-label="المفضلة"
                    className={`absolute top-2 left-2 w-8 h-8 rounded-full border flex items-center justify-center transition-all cursor-pointer ${
                      isWishlisted
                        ? 'bg-white border-rose-200 text-rose-600 shadow-xs'
                        : 'bg-white/95 border-slate-200 text-slate-500 hover:text-rose-600'
                    }`}
                  >
                    <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-rose-600' : ''}`} />
                  </button>
                  {comparePrice && (
                    <span className="absolute top-2 right-2 px-2 py-0.5 text-[10px] font-bold bg-[#C86D24] text-white rounded-md">
                      عرض خاص
                    </span>
                  )}
                </div>

                <div className="p-2.5 sm:p-3.5 flex-1 flex flex-col">
                  {product.menuCategory && (
                    <span className="text-[10px] sm:text-[11px] font-semibold text-slate-500 mb-1 truncate">
                      {product.menuCategory}
                    </span>
                  )}
                  <h3 className="font-display text-xs sm:text-sm font-bold text-[#13202C] leading-snug line-clamp-2 group-hover:text-[#C86D24] transition-colors">
                    {product.name}
                  </h3>

                  <div className="mt-auto pt-3 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
                    <div className="min-w-0">
                      {isUnpriced ? (
                        <span className="text-xs font-bold text-slate-500">
                          السعر غير محدد بعد
                        </span>
                      ) : (
                        <>
                          <div className="flex flex-wrap items-baseline gap-1.5">
                            <span className="font-mono-nums text-sm sm:text-base font-extrabold text-[#13202C]">
                              {formatEGP(finalPrice)}
                            </span>
                            {comparePrice && (
                              <span className="font-mono-nums text-[11px] text-slate-400 line-through">
                                {formatEGP(comparePrice)}
                              </span>
                            )}
                          </div>
                          {monthly && (
                            <div className="text-[10px] font-semibold text-[#C86D24] mt-0.5">
                              {formatEGP(monthly)}/شهر × 3
                            </div>
                          )}
                        </>
                      )}
                    </div>

                    <button
                      type="button"
                      disabled={isOutOfStock || isUnpriced}
                      onClick={(e) => handleAdd(e, product)}
                      className={`w-full sm:w-auto inline-flex items-center justify-center gap-1 px-2.5 py-1.5 text-[11px] sm:text-xs font-bold rounded-lg transition-all shrink-0 cursor-pointer disabled:bg-slate-200 disabled:text-slate-500 disabled:cursor-not-allowed ${
                        justAdded
                          ? 'bg-emerald-600 text-white'
                          : 'bg-[#C86D24] hover:bg-[#AE5D1D] text-white'
                      }`}
                    >
                      {justAdded ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : !isUnpriced ? (
                        <Plus className="w-3.5 h-3.5" />
                      ) : null}
                      <span>{isUnpriced ? 'قريباً' : justAdded ? 'تمت الإضافة' : 'أضف'}</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {visibleCount < filteredProducts.length && (
        <div className="text-center pt-2">
          <button
            type="button"
            onClick={() => setVisibleCount((prev) => prev + PAGE_BATCH_SIZE)}
            className="px-6 py-2.5 text-xs sm:text-sm font-bold text-white bg-[#13202C] hover:bg-[#1E3245] rounded-xl transition-colors cursor-pointer"
          >
            عرض المزيد ({filteredProducts.length - visibleCount} منتج متبقي)
          </button>
        </div>
      )}
    </section>
  );
};
