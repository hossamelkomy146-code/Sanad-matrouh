import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  Heart,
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
import { SNACKS_SUBSECTIONS, SnacksSubSection } from '../data/snacksProducts';

interface SnacksMarketViewProps {
  products: Product[];
  paymentMethod: PaymentMethod;
  wishlistIdSet: Set<string>;
  ratingsMap: Record<string, ProductRatingSummary>;
  onViewDetails: (product: Product, selectedWeightKg?: number) => void;
  onQuickAdd: (product: Product, selectedWeightKg?: number) => void;
  onToggleWishlist: (product: Product) => void;
  onBackHome: () => void;
}

type SortOption = 'featured' | 'price_asc' | 'price_desc' | 'name';

const PAGE_BATCH_SIZE = 60;

export const SnacksMarketView: React.FC<SnacksMarketViewProps> = ({
  products,
  paymentMethod,
  wishlistIdSet,
  onViewDetails,
  onQuickAdd,
  onToggleWishlist,
  onBackHome,
}) => {
  const [activeSub, setActiveSub] = useState<'all' | SnacksSubSection>('all');
  const [searchQuery, setSearchQuery] = useState('');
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

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let list = products;
    if (activeSub !== 'all') {
      list = list.filter((p) => p.menuCategory === activeSub);
    }
    if (q) {
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (p.menuCategory || '').toLowerCase().includes(q) ||
          (p.unitLabel || '').toLowerCase().includes(q)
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
  }, [products, activeSub, searchQuery, sortBy]);

  const displayedProducts = useMemo(
    () => filteredProducts.slice(0, visibleCount),
    [filteredProducts, visibleCount]
  );

  const activeSubMeta = useMemo(
    () => SNACKS_SUBSECTIONS.find((s) => s.id === activeSub) || null,
    [activeSub]
  );

  const handleSelectSub = (sub: 'all' | SnacksSubSection) => {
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

  const hasActiveFilters = activeSub !== 'all' || searchQuery.trim().length > 0 || sortBy !== 'featured';

  return (
    <section
      dir="rtl"
      className="bg-[#FAF6F1] -mx-3 sm:-mx-6 px-3 sm:px-6 py-4 sm:py-6 rounded-2xl border border-[#EAE0D5] space-y-6"
    >
      {/* Editorial Cocoa-Espresso Storefront Header */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-l from-[#241611] via-[#341E16] to-[#4A2B1D] text-white border border-[#5A3625]">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-center">
          <div className="lg:col-span-8 p-5 sm:p-7 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={onBackHome}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#F5DFC8] hover:text-white transition-colors cursor-pointer"
              >
                <ArrowRight className="w-4 h-4" />
                <span>العودة إلى أقسام سند</span>
              </button>
              <span className="text-[11px] font-mono-nums text-[#E9C396] tracking-wide">
                {products.length} منتج متاح
              </span>
            </div>

            <div className="space-y-1.5">
              <p className="text-[11px] font-semibold tracking-wider text-[#E5A952]">
                بقالة سند المختارة · السناكس والحلويات
              </p>
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-white leading-tight">
                شوكولاتة وسناكس
              </h1>
              <p className="text-xs sm:text-sm text-[#E8D8CA] max-w-2xl leading-relaxed">
                تشكيلة كاملة من الشوكولاتة الفاخرة، الشيبس والفشار، البسكويت والويفر، الكيك الطازج، والحلوى واللبان بنفس الأسعار الأصلية وبصور واضحة عالية الدقة.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 pt-1 text-xs text-[#F3DFC8] border-t border-white/10">
              <span>5 أقسام متخصصة</span>
              <span className="text-white/30">|</span>
              <span>تسليم سريع لباب المنزل</span>
              <span className="text-white/30">|</span>
              <span>
                {paymentMethod === 'installment3'
                  ? 'التقسيط على 3 شهور مفعل'
                  : 'الدفع كاش أو بالتقسيط'}
              </span>
            </div>
          </div>

          <div className="hidden lg:block lg:col-span-4 h-full">
            <div className="h-full min-h-[190px] w-full overflow-hidden border-r border-white/10">
              <img
                src="/assets/snacks/category-cover.webp"
                alt="شوكولاتة وسناكس سند"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Visual Aisle Selector Strip (5 Subsections + All) */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm sm:text-base font-bold text-[#241611]">
            تصفح حسب القسم
          </h2>
          {activeSubMeta && (
            <span className="text-xs text-[#7C5B47]">
              {activeSubMeta.subtitle}
            </span>
          )}
        </div>

        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 sm:gap-3">
          <button
            type="button"
            onClick={() => handleSelectSub('all')}
            className={`group flex flex-col items-center text-center rounded-xl p-2 sm:p-2.5 transition-all cursor-pointer border ${
              activeSub === 'all'
                ? 'bg-[#241611] text-white border-[#241611] shadow-sm'
                : 'bg-white text-[#241611] border-[#E6DACB] hover:border-[#B45309]'
            }`}
          >
            <div className="w-full aspect-[4/3] rounded-lg overflow-hidden bg-white mb-2 border border-[#F0E7DC]">
              <img
                src="/assets/snacks/category-cover.webp"
                alt="كل منتجات الشوكولاتة والسناكس"
                className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
              />
            </div>
            <span className="text-xs font-bold leading-snug">كل المنتجات</span>
            <span
              className={`text-[10px] font-mono-nums mt-0.5 ${
                activeSub === 'all' ? 'text-[#E5A952]' : 'text-[#8A6D5B]'
              }`}
            >
              {subCounts.all || 0} صنف
            </span>
          </button>

          {SNACKS_SUBSECTIONS.map((sub) => {
            const isSelected = activeSub === sub.id;
            return (
              <button
                key={sub.id}
                type="button"
                onClick={() => handleSelectSub(sub.id)}
                className={`group flex flex-col items-center text-center rounded-xl p-2 sm:p-2.5 transition-all cursor-pointer border ${
                  isSelected
                    ? 'bg-[#241611] text-white border-[#241611] shadow-sm'
                    : 'bg-white text-[#241611] border-[#E6DACB] hover:border-[#B45309]'
                }`}
              >
                <div className="w-full aspect-[4/3] rounded-lg overflow-hidden bg-white p-1.5 mb-2 border border-[#F0E7DC] flex items-center justify-center">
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
                    isSelected ? 'text-[#E5A952]' : 'text-[#8A6D5B]'
                  }`}
                >
                  {subCounts[sub.id] || 0} صنف
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Search & Sort Utility Bar */}
      <div className="bg-white rounded-xl border border-[#E6DACB] p-3 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#8A6D5B] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setVisibleCount(PAGE_BATCH_SIZE);
            }}
            placeholder="ابحث عن شوكولاتة، شيبس، بسكويت، كيك أو لبان..."
            className="w-full pr-9 pl-8 py-2 text-xs sm:text-sm bg-[#FAF6F1] border border-[#E6DACB] rounded-lg text-[#241611] placeholder:text-[#9A8070] focus:outline-none focus:border-[#B45309]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="مسح البحث"
              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#8A6D5B] hover:text-[#241611] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 bg-[#FAF6F1] border border-[#E6DACB] rounded-lg px-2.5 py-2 flex-1 sm:flex-none">
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#8A6D5B] shrink-0" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              aria-label="ترتيب المنتجات"
              className="bg-transparent text-xs font-semibold text-[#241611] focus:outline-none cursor-pointer w-full"
            >
              <option value="featured">الترتيب الافتراضي</option>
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
                setSearchQuery('');
                setSortBy('featured');
                setVisibleCount(PAGE_BATCH_SIZE);
              }}
              className="px-3 py-2 text-xs font-semibold text-[#9A3412] bg-[#FEF2E8] hover:bg-[#FDE6D2] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              إعادة ضبط
            </button>
          )}
        </div>
      </div>

      {/* Result Summary Line */}
      <div className="flex items-center justify-between text-xs text-[#6E5343] px-0.5">
        <span>
          عرض{' '}
          <strong className="font-mono-nums text-[#241611]">
            {displayedProducts.length}
          </strong>{' '}
          من أصل{' '}
          <strong className="font-mono-nums text-[#241611]">
            {filteredProducts.length}
          </strong>{' '}
          منتج
          {activeSubMeta ? ` في قسم ${activeSubMeta.title}` : ''}
        </span>
      </div>

      {/* Pure White Stage Product Grid */}
      {displayedProducts.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#E6DACB] p-10 text-center space-y-2">
          <p className="text-sm font-bold text-[#241611]">
            لم يتم العثور على منتجات مطابقة لبحثك
          </p>
          <p className="text-xs text-[#7C5B47]">
            جرب البحث بكلمة أخرى أو تصفح كل أقسام الشوكولاتة والسناكس.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4">
          {displayedProducts.map((product) => {
            const displayPrice = calculateWeightedUnitPrice(
              product.basePrice,
              paymentMethod
            );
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
                className="group bg-white rounded-xl border border-[#E8DFD3] hover:border-[#C2864B] hover:shadow-md transition-all duration-200 flex flex-col overflow-hidden cursor-pointer"
              >
                {/* Strict Pure #FFFFFF Product Photo Stage */}
                <div className="relative aspect-square w-full bg-white p-3 flex items-center justify-center overflow-hidden border-b border-[#F3ECE3]">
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
                        : 'bg-white/90 text-[#A89282] hover:text-[#DC2626] border border-[#EDE5DC]'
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
                    <div className="flex items-center justify-between gap-2 text-[10px] text-[#8B6D59]">
                      <span className="truncate font-medium">
                        {product.menuCategory}
                      </span>
                      {product.unitLabel && (
                        <span className="shrink-0 font-mono-nums text-[#9B7E6B]">
                          {product.unitLabel}
                        </span>
                      )}
                    </div>
                    <h3 className="text-xs sm:text-[13px] font-bold text-[#241611] leading-snug line-clamp-2 min-h-[2.3rem]">
                      {product.name}
                    </h3>
                  </div>

                  <div className="pt-2 border-t border-[#F4EDE5] flex items-end justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-baseline gap-1">
                        <span className="font-mono-nums text-sm sm:text-base font-extrabold text-[#241611]">
                          {formatEGP(displayPrice)}
                        </span>
                      </div>
                      {monthly !== null && (
                        <p className="text-[10px] font-mono-nums text-[#B45309] leading-tight">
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
                          : 'bg-[#241611] hover:bg-[#B45309] text-white'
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
            className="px-6 py-2.5 rounded-xl bg-[#241611] hover:bg-[#B45309] text-white text-xs sm:text-sm font-bold transition-colors cursor-pointer"
          >
            عرض المزيد ({filteredProducts.length - displayedProducts.length} منتج متبقي)
          </button>
        </div>
      )}
    </section>
  );
};
