import { memo, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  Droplets,
  Heart,
  Layers,
  Package,
  Plus,
  Search,
  Sparkles,
  Tag,
  Wind,
  X,
} from 'lucide-react';
import {
  PaymentMethod,
  Product,
  ProductRatingSummary,
} from '../types';
import {
  calculateMonthlyAmount,
  calculateWeightedUnitPrice,
  formatEGP,
} from '../utils/pricing';
import {
  TISSUES_SUBSECTIONS,
  TissuesSubSection,
} from '../data/tissuesProducts';

interface TissuesMarketViewProps {
  products: Product[];
  paymentMethod: PaymentMethod;
  wishlistIdSet: Set<string>;
  ratingsMap: Record<string, ProductRatingSummary>;
  onViewDetails: (product: Product, selectedWeightKg?: number) => void;
  onQuickAdd: (product: Product, selectedWeightKg?: number) => void;
  onToggleWishlist: (product: Product) => void;
  onBackHome: () => void;
}

type SubFilterId = 'all' | TissuesSubSection;
type TissuesSort = 'featured' | 'price_asc' | 'price_desc' | 'offers_first';

const PAGE_BATCH_SIZE = 60;

function getTissueSubAccent(sub?: string): string {
  switch (sub) {
    case 'مناديل مبللة':
      return 'text-[#0369A1]';
    case 'رولات مناديل الحمام':
      return 'text-[#4338CA]';
    case 'مناديل ورقية':
      return 'text-[#1D4ED8]';
    case 'رولات مناديل المطبخ':
      return 'text-[#0F766E]';
    default:
      return 'text-[#162338]';
  }
}

interface SanadTissueCardProps {
  product: Product;
  paymentMethod: PaymentMethod;
  isWishlisted: boolean;
  onViewDetails: (product: Product, selectedWeightKg?: number) => void;
  onQuickAdd: (product: Product, selectedWeightKg?: number) => void;
  onToggleWishlist: (product: Product) => void;
}

const SanadTissueCard = memo(function SanadTissueCard({
  product,
  paymentMethod,
  isWishlisted,
  onViewDetails,
  onQuickAdd,
  onToggleWishlist,
}: SanadTissueCardProps) {
  const [imgError, setImgError] = useState(false);
  const [justAdded, setJustAdded] = useState(false);

  const finalPrice = calculateWeightedUnitPrice(product.basePrice, paymentMethod, 1);
  const compareFinalPrice =
    product.isOnOffer &&
    product.compareAtBasePrice &&
    product.compareAtBasePrice > product.basePrice
      ? calculateWeightedUnitPrice(product.compareAtBasePrice, paymentMethod, 1)
      : null;

  const discountPct =
    compareFinalPrice && compareFinalPrice > finalPrice
      ? Math.round(((compareFinalPrice - finalPrice) / compareFinalPrice) * 100)
      : 0;

  const monthlyInstallment =
    paymentMethod === 'installment3'
      ? calculateMonthlyAmount(finalPrice, paymentMethod)
      : 0;

  const subAccent = getTissueSubAccent(product.menuCategory);

  const handleAdd = () => {
    onQuickAdd(product);
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 950);
  };

  return (
    <article
      className={`group relative flex flex-col rounded-2xl border bg-white overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_14px_28px_-14px_rgba(22,35,56,0.2)] ${
        discountPct > 0
          ? 'border-blue-300/90 hover:border-[#1D4ED8]'
          : 'border-slate-200/85 hover:border-sky-300'
      }`}
    >
      {/* Pure White Product Stage (Strict #FFFFFF, zero tint/overlay over product photo) */}
      <div className="relative aspect-square w-full bg-white overflow-hidden border-b border-slate-100">
        <button
          type="button"
          onClick={() => onViewDetails(product)}
          aria-label={`عرض تفاصيل ${product.name}`}
          className="w-full h-full flex items-center justify-center p-2.5 sm:p-3 bg-white cursor-pointer"
        >
          {!imgError && product.imageUrl ? (
            <img
              src={product.imageUrl}
              alt={product.name}
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="w-full h-full object-contain transition-transform duration-300 ease-out group-hover:scale-[1.06]"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center bg-white text-slate-400 p-2">
              <Package className="w-7 h-7 mb-1 text-slate-300" />
              <span className="text-[11px] font-medium text-center line-clamp-2">
                {product.name}
              </span>
            </div>
          )}
        </button>

        {/* Subtle Offer Ribbon only when discounted */}
        {discountPct > 0 && (
          <div className="absolute top-2.5 right-2.5 pointer-events-none">
            <span className="inline-flex items-center gap-1 rounded-md bg-[#1D4ED8] px-2 py-0.5 text-[10px] font-bold text-white shadow-xs">
              <Tag className="w-2.5 h-2.5" />
              وفر {discountPct}%
            </span>
          </div>
        )}

        {/* Crisp Circular Wishlist Button */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleWishlist(product);
          }}
          aria-label={isWishlisted ? 'إزالة من المفضلة' : 'إضافة إلى المفضلة'}
          className={`absolute top-2.5 left-2.5 w-8 h-8 rounded-full flex items-center justify-center border transition-all cursor-pointer ${
            isWishlisted
              ? 'bg-rose-500 border-rose-500 text-white shadow-sm scale-105'
              : 'bg-white/95 border-slate-200/90 text-slate-500 hover:text-rose-500 hover:border-rose-200'
          }`}
        >
          <Heart className={`w-3.5 h-3.5 ${isWishlisted ? 'fill-current' : ''}`} />
        </button>
      </div>

      {/* Sanad Soft-Cotton Card Body — Clean Unboxed Typographic Metadata */}
      <div className="flex flex-col flex-1 p-3 sm:p-3.5 bg-white">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 mb-1.5 min-w-0">
          <span className={`truncate ${subAccent}`}>
            {product.menuCategory || 'المناديل الورقية والمبللة'}
          </span>
          {product.unitLabel && (
            <>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <span className="text-slate-500 shrink-0">{product.unitLabel}</span>
            </>
          )}
        </div>

        {/* Exact Product Title */}
        <button
          type="button"
          onClick={() => onViewDetails(product)}
          className="text-right cursor-pointer mb-2.5"
        >
          <h3 className="text-[13px] sm:text-sm font-bold text-[#162338] leading-snug line-clamp-2 min-h-[2.45rem] group-hover:text-[#1D4ED8] transition-colors">
            {product.name}
          </h3>
        </button>

        {/* Price & Sanad CTA Footer */}
        <div className="mt-auto pt-2.5 border-t border-slate-100 flex items-end justify-between gap-2">
          <div className="min-w-0">
            {compareFinalPrice && (
              <div className="text-[11px] text-slate-400 line-through font-mono-nums tabular-nums leading-none mb-0.5">
                {formatEGP(compareFinalPrice)}
              </div>
            )}
            <div className="font-mono-nums tabular-nums text-[15px] sm:text-base font-extrabold text-[#162338] leading-tight">
              {formatEGP(finalPrice)}
            </div>
            {paymentMethod === 'installment3' && monthlyInstallment > 0 && (
              <div className="text-[10px] font-semibold text-[#1D4ED8] mt-0.5 truncate tabular-nums">
                {formatEGP(monthlyInstallment)} / شهر
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handleAdd}
            className={`shrink-0 inline-flex items-center justify-center gap-1 rounded-xl px-3.5 py-2 text-xs font-bold transition-all cursor-pointer shadow-xs ${
              justAdded
                ? 'bg-[#0F766E] text-white'
                : 'bg-[#162338] text-white hover:bg-[#1D4ED8] active:scale-95'
            }`}
          >
            {justAdded ? (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>تم</span>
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
});

export function TissuesMarketView({
  products,
  paymentMethod,
  wishlistIdSet,
  onViewDetails,
  onQuickAdd,
  onToggleWishlist,
  onBackHome,
}: TissuesMarketViewProps) {
  const [activeSub, setActiveSub] = useState<SubFilterId>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<TissuesSort>('featured');
  const [offersOnly, setOffersOnly] = useState(false);
  const [visibleCount, setVisibleCount] = useState(PAGE_BATCH_SIZE);

  useEffect(() => {
    setVisibleCount(PAGE_BATCH_SIZE);
  }, [activeSub, searchQuery, sortBy, offersOnly]);

  const subsectionCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const p of products) {
      const key = p.menuCategory || '';
      counts[key] = (counts[key] || 0) + 1;
    }
    return counts;
  }, [products]);

  const totalOffers = useMemo(
    () =>
      products.filter(
        (p) =>
          p.isOnOffer &&
          typeof p.compareAtBasePrice === 'number' &&
          p.compareAtBasePrice > p.basePrice
      ).length,
    [products]
  );

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = products.filter((p) => {
      if (activeSub !== 'all' && p.menuCategory !== activeSub) return false;
      if (
        offersOnly &&
        !(
          p.isOnOffer &&
          typeof p.compareAtBasePrice === 'number' &&
          p.compareAtBasePrice > p.basePrice
        )
      ) {
        return false;
      }
      if (q) {
        const hay = `${p.name} ${p.menuCategory || ''} ${p.unitLabel || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === 'price_asc') {
      return [...list].sort((a, b) => a.basePrice - b.basePrice);
    }
    if (sortBy === 'price_desc') {
      return [...list].sort((a, b) => b.basePrice - a.basePrice);
    }
    if (sortBy === 'offers_first') {
      return [...list].sort((a, b) => {
        const ao = a.isOnOffer ? 1 : 0;
        const bo = b.isOnOffer ? 1 : 0;
        if (bo !== ao) return bo - ao;
        return (b.soldCount || 0) - (a.soldCount || 0);
      });
    }
    return list;
  }, [products, activeSub, searchQuery, sortBy, offersOnly]);

  const visibleProducts = useMemo(
    () => filteredProducts.slice(0, visibleCount),
    [filteredProducts, visibleCount]
  );

  const remainingCount = Math.max(0, filteredProducts.length - visibleProducts.length);

  const activeSubMeta =
    activeSub === 'all'
      ? null
      : TISSUES_SUBSECTIONS.find((s) => s.id === activeSub) || null;

  return (
    <section className="space-y-6 pb-8">
      {/* Sanad Airy Soft-Cotton & Deep Cobalt-Slate Hero Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-l from-[#162338] via-[#1E3A5F] to-[#25548A] text-white shadow-[0_20px_44px_-22px_rgba(22,35,56,0.52)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -left-24 w-72 h-72 rounded-full bg-sky-300/18 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 right-1/3 w-72 h-72 rounded-full bg-indigo-300/15 blur-3xl"
        />

        <div className="relative z-10 p-5 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-3 max-w-2xl">
            <div className="flex flex-wrap items-center gap-3 text-xs text-sky-100/90">
              <button
                type="button"
                onClick={onBackHome}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white/12 hover:bg-white/22 border border-white/15 px-3 py-1.5 text-xs font-bold text-white transition-colors cursor-pointer"
              >
                <ArrowRight className="w-3.5 h-3.5" />
                <span>العودة للأقسام</span>
              </button>
              <span className="font-semibold">بقالة سند · الورقيات والمناديل اليومية</span>
            </div>

            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                المناديل الورقية والمبللة
              </h1>
              <p className="text-xs sm:text-sm text-sky-50/85 mt-1.5 leading-relaxed">
                كل احتياجات البيت من المناديل الفائقة النعومة: مناديل مبللة للأطفال والكبار،
                رولات تواليت مضغوطة، مناديل سحب وجيب وسفرة، ورولات مطبخ عالية الامتصاص بأسعارها الأصلية.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-sky-100">
              <span className="inline-flex items-center gap-1.5 font-semibold">
                <Layers className="w-3.5 h-3.5 text-sky-300" />
                <span className="font-mono-nums font-bold text-white tabular-nums">
                  {products.length}
                </span>
                <span>منتج متوفر</span>
              </span>
              <span aria-hidden="true" className="text-white/30">
                ·
              </span>
              <span className="inline-flex items-center gap-1.5 font-semibold">
                <Wind className="w-3.5 h-3.5 text-sky-300" />
                <span className="font-mono-nums font-bold text-white tabular-nums">
                  {TISSUES_SUBSECTIONS.length}
                </span>
                <span>أقسام فرعية</span>
              </span>
              {totalOffers > 0 && (
                <>
                  <span aria-hidden="true" className="text-white/30">
                    ·
                  </span>
                  <button
                    type="button"
                    onClick={() => setOffersOnly((prev) => !prev)}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1 font-bold transition-all cursor-pointer ${
                      offersOnly
                        ? 'bg-white text-[#162338] border-white shadow-xs'
                        : 'bg-white/12 border-white/25 text-white hover:bg-white/20'
                    }`}
                  >
                    <Tag className="w-3.5 h-3.5" />
                    <span className="font-mono-nums tabular-nums">{totalOffers}</span>
                    <span>عرض خاص</span>
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Crisp Framed Tissues Showcase Cover */}
          <div className="hidden sm:block shrink-0 w-full lg:w-80">
            <div className="overflow-hidden rounded-2xl border border-white/25 bg-white shadow-lg">
              <img
                src="/assets/tissues/category-cover.webp"
                alt="المناديل الورقية والمبللة"
                referrerPolicy="no-referrer"
                className="w-full h-36 lg:h-40 object-cover bg-white"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Visual Sub-Filter Strip — 4+1 Pure-White Cutout Thumbnails */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm sm:text-base font-extrabold text-[#162338]">
            تصفح حسب النوع
          </h2>
          {activeSub !== 'all' && (
            <button
              type="button"
              onClick={() => setActiveSub('all')}
              className="text-xs font-bold text-[#1D4ED8] hover:text-[#162338] transition-colors cursor-pointer"
            >
              عرض كل المنتجات ({products.length})
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 sm:gap-3">
          {/* All Tissues Card */}
          <button
            type="button"
            onClick={() => setActiveSub('all')}
            className={`group flex items-center gap-2.5 text-right rounded-2xl border p-2.5 sm:p-3 transition-all cursor-pointer ${
              activeSub === 'all'
                ? 'bg-[#162338] border-[#162338] text-white shadow-md'
                : 'bg-white border-slate-200/90 text-[#162338] hover:border-sky-300 hover:shadow-sm'
            }`}
          >
            <div
              className={`w-12 h-12 sm:w-14 sm:h-14 shrink-0 rounded-xl flex items-center justify-center transition-colors ${
                activeSub === 'all'
                  ? 'bg-white/15 text-sky-200'
                  : 'bg-sky-50 text-[#1D4ED8] group-hover:bg-sky-100'
              }`}
            >
              <Droplets className="w-6 h-6 sm:w-7 sm:h-7" />
            </div>
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-extrabold leading-tight">الكل</div>
              <div
                className={`text-[11px] font-mono-nums tabular-nums mt-0.5 ${
                  activeSub === 'all' ? 'text-sky-200' : 'text-slate-500'
                }`}
              >
                {products.length} منتج
              </div>
            </div>
          </button>

          {/* 4 Curated Tissue Subsections */}
          {TISSUES_SUBSECTIONS.map((sub) => {
            const isActive = activeSub === sub.id;
            const count = subsectionCounts[sub.id] || 0;
            return (
              <button
                key={sub.id}
                type="button"
                onClick={() => setActiveSub(sub.id)}
                className={`group flex items-center gap-2.5 text-right rounded-2xl border p-2.5 sm:p-3 transition-all cursor-pointer ${
                  isActive
                    ? 'bg-[#162338] border-[#162338] text-white shadow-md ring-2 ring-sky-400/50'
                    : 'bg-white border-slate-200/90 text-[#162338] hover:border-sky-300 hover:shadow-sm'
                }`}
              >
                <div className="w-12 h-12 sm:w-14 sm:h-14 shrink-0 rounded-xl bg-white border border-slate-100 p-1 flex items-center justify-center overflow-hidden shadow-2xs">
                  <img
                    src={sub.imageUrl}
                    alt={sub.label}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain transition-transform duration-200 group-hover:scale-105"
                  />
                </div>
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-extrabold leading-tight truncate">
                    {sub.label}
                  </div>
                  <div
                    className={`text-[11px] font-mono-nums tabular-nums mt-0.5 ${
                      isActive ? 'text-sky-200' : 'text-slate-500'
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

      {/* Sanad Search, Offers Toggle & Sort Bar */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-3 sm:p-4 shadow-2xs flex flex-col md:flex-row items-stretch md:items-center gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ابحث بالاسم أو الماركة (فاين، زينة، بابيا، فاميليا، وايت، بامبرز، هايجين، ديتول، سانيتا، تمارا...)"
            className="w-full rounded-xl border border-slate-200 bg-[#F4F7FB] focus:bg-white pr-10 pl-9 py-2.5 text-xs sm:text-sm text-[#162338] placeholder:text-slate-400 focus:outline-none focus:border-[#1D4ED8] focus:ring-2 focus:ring-blue-500/15 transition-all"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="مسح البحث"
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {totalOffers > 0 && (
            <button
              type="button"
              onClick={() => setOffersOnly((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition-all cursor-pointer ${
                offersOnly
                  ? 'bg-[#1D4ED8] border-[#1D4ED8] text-white shadow-xs'
                  : 'bg-white border-slate-200 text-slate-700 hover:border-sky-300 hover:text-[#1D4ED8]'
              }`}
            >
              <Tag className="w-3.5 h-3.5" />
              <span>العروض فقط ({totalOffers})</span>
            </button>
          )}

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as TissuesSort)}
            aria-label="ترتيب المناديل الورقية والمبللة"
            className="rounded-xl border border-slate-200 bg-[#F4F7FB] px-3 py-2 text-xs font-bold text-[#162338] focus:outline-none focus:border-[#1D4ED8] cursor-pointer"
          >
            <option value="featured">الترتيب الافتراضي</option>
            <option value="offers_first">العروض أولاً</option>
            <option value="price_asc">السعر: من الأقل للأعلى</option>
            <option value="price_desc">السعر: من الأعلى للأقل</option>
          </select>
        </div>
      </div>

      {/* Active Subsection Heading & Result Summary */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <div>
          <h2 className="text-base sm:text-lg font-extrabold text-[#162338]">
            {activeSubMeta ? activeSubMeta.label : 'جميع منتجات المناديل الورقية والمبللة'}
          </h2>
          {activeSubMeta && (
            <p className="text-xs text-slate-500 mt-0.5">{activeSubMeta.tagline}</p>
          )}
        </div>
        <div className="text-xs font-semibold text-slate-500">
          عرض{' '}
          <span className="font-mono-nums font-extrabold text-[#162338] tabular-nums">
            {visibleProducts.length}
          </span>{' '}
          من{' '}
          <span className="font-mono-nums font-bold text-slate-700 tabular-nums">
            {filteredProducts.length}
          </span>{' '}
          منتج
        </div>
      </div>

      {/* Product Grid */}
      {visibleProducts.length > 0 ? (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4">
            {visibleProducts.map((product) => (
              <SanadTissueCard
                key={product.id}
                product={product}
                paymentMethod={paymentMethod}
                isWishlisted={wishlistIdSet.has(product.id)}
                onViewDetails={onViewDetails}
                onQuickAdd={onQuickAdd}
                onToggleWishlist={onToggleWishlist}
              />
            ))}
          </div>

          {remainingCount > 0 && (
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setVisibleCount((prev) => prev + PAGE_BATCH_SIZE)}
                className="inline-flex items-center gap-2 rounded-2xl bg-[#162338] hover:bg-[#1D4ED8] text-white px-6 py-3 text-xs sm:text-sm font-bold shadow-sm transition-colors cursor-pointer"
              >
                <span>عرض {Math.min(PAGE_BATCH_SIZE, remainingCount)} منتج إضافي</span>
                <span className="font-mono-nums text-sky-200 tabular-nums">
                  ({remainingCount} متبقي)
                </span>
              </button>
              <button
                type="button"
                onClick={() => setVisibleCount(filteredProducts.length)}
                className="inline-flex items-center gap-1.5 rounded-2xl border border-slate-300 bg-white hover:border-[#1D4ED8] hover:text-[#1D4ED8] text-[#162338] px-4 py-3 text-xs sm:text-sm font-bold transition-colors cursor-pointer"
              >
                عرض الكل ({filteredProducts.length})
              </button>
            </div>
          )}
        </>
      ) : (
        <div className="rounded-3xl border border-slate-200/90 bg-white p-10 text-center space-y-3">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-sky-50 text-[#1D4ED8] flex items-center justify-center">
            <Sparkles className="w-6 h-6" />
          </div>
          <h3 className="text-base font-extrabold text-[#162338]">
            لا توجد منتجات مطابقة لبحثك
          </h3>
          <p className="text-xs text-slate-500">
            جرّب مسح نص البحث أو عرض جميع منتجات المناديل الورقية والمبللة.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setActiveSub('all');
              setOffersOnly(false);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#162338] hover:bg-[#1D4ED8] text-white px-4 py-2 text-xs font-bold transition-colors cursor-pointer"
          >
            إعادة ضبط التصفية
          </button>
        </div>
      )}
    </section>
  );
}
