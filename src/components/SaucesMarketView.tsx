import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  Heart,
  Percent,
  Plus,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { PaymentMethod, Product, ProductRatingSummary } from '../types';
import {
  calculateMonthlyAmount,
  calculateWeightedUnitPrice,
  formatEGP,
} from '../utils/pricing';
import { SAUCES_SUBSECTIONS, SaucesSubSection } from '../data/saucesProducts';

interface SaucesMarketViewProps {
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

const PAGE_BATCH_SIZE = 60;

export const SaucesMarketView: React.FC<SaucesMarketViewProps> = ({
  products,
  paymentMethod,
  wishlistIdSet,
  onViewDetails,
  onQuickAdd,
  onToggleWishlist,
  onBackHome,
}) => {
  const [activeSub, setActiveSub] = useState<'all' | SaucesSubSection>('all');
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
    () => products.filter((p) => Boolean(p.isOnOffer || p.compareAtBasePrice)).length,
    [products]
  );

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let list = products;
    if (activeSub !== 'all') {
      list = list.filter((p) => p.menuCategory === activeSub);
    }
    if (offersOnly) {
      list = list.filter((p) => Boolean(p.isOnOffer || p.compareAtBasePrice));
    }
    if (q) {
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (p.menuCategory || '').toLowerCase().includes(q) ||
          (p.unitLabel || '').toLowerCase().includes(q)
      );
    }
    if (sortBy === 'offers_first') {
      return [...list].sort(
        (a, b) =>
          Number(Boolean(b.compareAtBasePrice)) - Number(Boolean(a.compareAtBasePrice))
      );
    }
    if (sortBy === 'price_asc') {
      return [...list].sort((a, b) => a.basePrice - b.basePrice);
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
    () => SAUCES_SUBSECTIONS.find((s) => s.id === activeSub) || null,
    [activeSub]
  );

  const handleSelectSub = (sub: 'all' | SaucesSubSection) => {
    setActiveSub(sub);
    setVisibleCount(PAGE_BATCH_SIZE);
  };

  const handleAdd = (e: React.MouseEvent, product: Product) => {
    e.stopPropagation();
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
      className="bg-[#F7F6F1] -mx-3 sm:-mx-6 px-3 sm:px-6 py-4 sm:py-6 rounded-2xl border border-[#E4E1D4] space-y-6"
    >
      {/* Editorial Deep Olive & Paprika Pantry Header */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-l from-[#1B2B22] via-[#23372C] to-[#2F4738] text-white border border-[#3B5746]">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-7 p-5 sm:p-7 space-y-3 flex flex-col justify-center">
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={onBackHome}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#D5E3D8] hover:text-white transition-colors cursor-pointer"
              >
                <ArrowRight className="w-4 h-4" />
                <span>العودة إلى أقسام سند</span>
              </button>
              <span className="text-[11px] font-mono-nums text-[#F4B493] tracking-wide">
                {products.length} منتج متاح
              </span>
            </div>

            <div className="space-y-1.5">
              <p className="text-[11px] font-semibold tracking-wider text-[#F08C60]">
                مطبخ سند الأصلي · الصلصات والتوابل
              </p>
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-white leading-tight">
                التوابل والصلصات
              </h1>
              <p className="text-xs sm:text-sm text-[#D6E2D9] max-w-2xl leading-relaxed">
                صلصة الطماطم، الهريسة الحارة، الطحينة الفاخرة، والصوصات العالمية من كاتشب ومايونيز ودبس رمان وصويا صوص بنفس الأسعار الأصلية وبوضوح عالٍ.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 pt-1 text-xs text-[#E4EDE6] border-t border-white/10">
              <span>4 أقسام رئيسية</span>
              <span className="text-white/30">|</span>
              <span>{offersCount} عروض وتخفيضات فورية</span>
              <span className="text-white/30">|</span>
              <span>
                {paymentMethod === 'installment3'
                  ? 'التقسيط على 3 شهور مفعل'
                  : 'الدفع كاش أو بالتقسيط'}
              </span>
            </div>
          </div>

          <div className="hidden lg:block lg:col-span-5">
            <div className="h-full min-h-[195px] w-full overflow-hidden border-r border-white/10">
              <img
                src="/assets/sauces/category-cover.webp"
                alt="التوابل والصلصات سند"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Visual Aisle Selector Strip (All + 4 Subsections) */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm sm:text-base font-bold text-[#1B2B22]">
            تصفح أقسام الصلصات والتوابل
          </h2>
          {activeSubMeta && (
            <span className="text-xs text-[#59685D] truncate">
              {activeSubMeta.subtitle}
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={() => handleSelectSub('all')}
            className={`group flex flex-col items-center text-center rounded-xl p-2.5 transition-all cursor-pointer border ${
              activeSub === 'all'
                ? 'bg-[#1B2B22] text-white border-[#1B2B22] shadow-sm'
                : 'bg-white text-[#1B2B22] border-[#E0DDD0] hover:border-[#B93815]'
            }`}
          >
            <div className="w-full aspect-[16/10] rounded-lg overflow-hidden bg-white mb-2 border border-[#ECEAE0]">
              <img
                src="/assets/sauces/category-cover.webp"
                alt="كل منتجات التوابل والصلصات"
                className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
              />
            </div>
            <span className="text-xs font-bold leading-snug">كل المنتجات</span>
            <span
              className={`text-[10px] font-mono-nums mt-0.5 ${
                activeSub === 'all' ? 'text-[#F08C60]' : 'text-[#6A796E]'
              }`}
            >
              {subCounts.all || 0} صنف
            </span>
          </button>

          {SAUCES_SUBSECTIONS.map((sub) => {
            const isSelected = activeSub === sub.id;
            return (
              <button
                key={sub.id}
                type="button"
                onClick={() => handleSelectSub(sub.id)}
                className={`group flex flex-col items-center text-center rounded-xl p-2.5 transition-all cursor-pointer border ${
                  isSelected
                    ? 'bg-[#1B2B22] text-white border-[#1B2B22] shadow-sm'
                    : 'bg-white text-[#1B2B22] border-[#E0DDD0] hover:border-[#B93815]'
                }`}
              >
                <div className="w-full aspect-[16/10] rounded-lg overflow-hidden bg-white p-1.5 mb-2 border border-[#ECEAE0] flex items-center justify-center">
                  <img
                    src={sub.coverImage}
                    alt={sub.title}
                    loading="lazy"
                    className="w-full h-full object-contain group-hover:scale-[1.05] transition-transform duration-300"
                  />
                </div>
                <span className="text-xs font-bold leading-snug line-clamp-1">
                  {sub.title}
                </span>
                <span
                  className={`text-[10px] font-mono-nums mt-0.5 ${
                    isSelected ? 'text-[#F08C60]' : 'text-[#6A796E]'
                  }`}
                >
                  {subCounts[sub.id] || 0} صنف
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Search, Offers Filter & Sort Utility Bar */}
      <div className="bg-white rounded-xl border border-[#E0DDD0] p-3 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#6A796E] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setVisibleCount(PAGE_BATCH_SIZE);
            }}
            placeholder="ابحث عن صلصة طماطم، هريسة، طحينة، كاتشب، دبس رمان..."
            className="w-full pr-9 pl-8 py-2 text-xs sm:text-sm bg-[#F7F6F1] border border-[#E0DDD0] rounded-lg text-[#1B2B22] placeholder:text-[#869389] focus:outline-none focus:border-[#B93815]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="مسح البحث"
              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#6A796E] hover:text-[#1B2B22] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {offersCount > 0 && (
            <button
              type="button"
              onClick={() => {
                setOffersOnly((prev) => !prev);
                setVisibleCount(PAGE_BATCH_SIZE);
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                offersOnly
                  ? 'bg-[#B93815] text-white border-[#B93815]'
                  : 'bg-[#FFF5F0] text-[#B93815] border-[#F6C8B6] hover:bg-[#FEE8DE]'
              }`}
            >
              <Percent className="w-3.5 h-3.5" />
              <span>العروض ({offersCount})</span>
            </button>
          )}

          <div className="flex items-center gap-1.5 bg-[#F7F6F1] border border-[#E0DDD0] rounded-lg px-2.5 py-2 flex-1 sm:flex-none">
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#6A796E] shrink-0" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              aria-label="ترتيب المنتجات"
              className="bg-transparent text-xs font-semibold text-[#1B2B22] focus:outline-none cursor-pointer w-full"
            >
              <option value="featured">الترتيب الافتراضي</option>
              <option value="offers_first">العروض أولاً</option>
              <option value="price_asc">السعر: من الأقل للأعلى</option>
              <option value="price_desc">السعر: من الأعلى للأقل</option>
              <option value="name">الاسم: أ - ي</option>
            </select>
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                setActiveSub('all');
                setOffersOnly(false);
                setSearchQuery('');
                setSortBy('featured');
                setVisibleCount(PAGE_BATCH_SIZE);
              }}
              className="px-3 py-2 text-xs font-semibold text-[#B93815] bg-[#FFF5F0] hover:bg-[#FEE8DE] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              إعادة ضبط
            </button>
          )}
        </div>
      </div>

      {/* Result Count Line */}
      <div className="flex items-center justify-between text-xs text-[#59685D] px-0.5">
        <span>
          عرض{' '}
          <strong className="font-mono-nums text-[#1B2B22]">
            {displayedProducts.length}
          </strong>{' '}
          من أصل{' '}
          <strong className="font-mono-nums text-[#1B2B22]">
            {filteredProducts.length}
          </strong>{' '}
          منتج
          {activeSubMeta ? ` في قسم ${activeSubMeta.title}` : ''}
        </span>
      </div>

      {/* Pure White Stage Product Grid */}
      {displayedProducts.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#E0DDD0] p-10 text-center space-y-2">
          <p className="text-sm font-bold text-[#1B2B22]">
            لم يتم العثور على منتجات مطابقة لبحثك
          </p>
          <p className="text-xs text-[#59685D]">
            جرب البحث بكلمة أخرى أو تصفح كل أقسام التوابل والصلصات.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4">
          {displayedProducts.map((product) => {
            const displayPrice = calculateWeightedUnitPrice(
              product.basePrice,
              paymentMethod
            );
            const comparePrice = product.compareAtBasePrice
              ? calculateWeightedUnitPrice(product.compareAtBasePrice, paymentMethod)
              : null;
            const discountPct =
              product.compareAtBasePrice && product.compareAtBasePrice > product.basePrice
                ? Math.round(
                    ((product.compareAtBasePrice - product.basePrice) /
                      product.compareAtBasePrice) *
                      100
                  )
                : 0;
            const monthly =
              paymentMethod === 'installment3'
                ? calculateMonthlyAmount(product.basePrice, paymentMethod)
                : null;
            const isWishlisted = wishlistIdSet.has(product.id);
            const isJustAdded = justAddedId === product.id;

            return (
              <article
                key={product.id}
                onClick={() => onViewDetails(product)}
                className="group bg-white rounded-xl border border-[#E3E0D4] hover:border-[#B93815] hover:shadow-md transition-all duration-200 flex flex-col overflow-hidden cursor-pointer"
              >
                {/* Strict Pure #FFFFFF Product Photo Stage */}
                <div className="relative aspect-square w-full bg-white p-3 flex items-center justify-center overflow-hidden border-b border-[#F1EFE7]">
                  <img
                    src={product.imageUrl}
                    alt={product.name}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-contain group-hover:scale-[1.04] transition-transform duration-300"
                  />

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleWishlist(product);
                    }}
                    aria-label={isWishlisted ? 'إزالة من المفضلة' : 'إضافة إلى المفضلة'}
                    className={`absolute top-2 left-2 w-7 h-7 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                      isWishlisted
                        ? 'bg-[#FEF2F2] text-[#DC2626]'
                        : 'bg-white/90 text-[#869389] hover:text-[#DC2626] border border-[#E6E3D7]'
                    }`}
                  >
                    <Heart
                      className={`w-3.5 h-3.5 ${isWishlisted ? 'fill-current' : ''}`}
                    />
                  </button>
                </div>

                {/* Clean Unboxed Typographic Metadata & Action */}
                <div className="p-3 flex flex-col flex-1 justify-between gap-2.5 bg-white">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-[10px] text-[#647368]">
                      <span className="truncate font-medium">
                        {product.menuCategory}
                      </span>
                      {discountPct > 0 ? (
                        <span className="shrink-0 font-mono-nums font-bold text-[#B93815]">
                          وفر {discountPct}%
                        </span>
                      ) : product.unitLabel ? (
                        <span className="shrink-0 font-mono-nums text-[#7C8A7F]">
                          {product.unitLabel}
                        </span>
                      ) : null}
                    </div>
                    <h3 className="text-xs sm:text-[13px] font-bold text-[#1B2B22] leading-snug line-clamp-2 min-h-[2.3rem]">
                      {product.name}
                    </h3>
                  </div>

                  <div className="pt-2 border-t border-[#F1EFE7] flex items-end justify-between gap-2">
                    <div className="min-w-0">
                      {comparePrice !== null && (
                        <div className="font-mono-nums text-[10px] text-[#8E9A91] line-through leading-none mb-0.5">
                          {formatEGP(comparePrice)}
                        </div>
                      )}
                      <div className="flex items-baseline gap-1">
                        <span className="font-mono-nums text-sm sm:text-base font-extrabold text-[#1B2B22]">
                          {formatEGP(displayPrice)}
                        </span>
                      </div>
                      {monthly !== null && (
                        <p className="text-[10px] font-mono-nums text-[#B93815] leading-tight">
                          {formatEGP(monthly)}/شهر
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={(e) => handleAdd(e, product)}
                      aria-label={`إضافة ${product.name} للسلة`}
                      className={`shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                        isJustAdded
                          ? 'bg-[#15803D] text-white'
                          : 'bg-[#1B2B22] hover:bg-[#B93815] text-white'
                      }`}
                    >
                      {isJustAdded ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>أُضيف</span>
                        </>
                      ) : (
                        <>
                          <Plus className="w-3.5 h-3.5" />
                          <span>أضف</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Load More Trigger */}
      {displayedProducts.length < filteredProducts.length && (
        <div className="flex justify-center pt-2">
          <button
            type="button"
            onClick={() => setVisibleCount((c) => c + PAGE_BATCH_SIZE)}
            className="px-6 py-2.5 rounded-xl bg-[#1B2B22] hover:bg-[#B93815] text-white text-xs sm:text-sm font-bold transition-colors cursor-pointer"
          >
            عرض المزيد ({filteredProducts.length - displayedProducts.length} منتج متبقي)
          </button>
        </div>
      )}
    </section>
  );
};
