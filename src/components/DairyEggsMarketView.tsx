import { memo, useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  Heart,
  Milk,
  Package,
  Plus,
  Search,
  Snowflake,
  Sparkles,
  Tag,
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
import { DAIRY_EGGS_SUBSECTIONS, DairyEggsSubSection } from '../data/dairyEggsProducts';

interface DairyEggsMarketViewProps {
  products: Product[];
  paymentMethod: PaymentMethod;
  wishlistIdSet: Set<string>;
  ratingsMap: Record<string, ProductRatingSummary>;
  onViewDetails: (product: Product, selectedWeightKg?: number) => void;
  onQuickAdd: (product: Product, selectedWeightKg?: number) => void;
  onToggleWishlist: (product: Product) => void;
  onBackHome: () => void;
}

type SubFilterId = 'all' | DairyEggsSubSection;
type DairySort = 'featured' | 'price_asc' | 'price_desc' | 'offers_first';

function getDairySubStyle(sub?: string): {
  text: string;
  bg: string;
  border: string;
  isFrozen?: boolean;
} {
  switch (sub) {
    case 'أجبان مجمدة':
      return {
        text: 'text-[#0E7490]',
        bg: 'bg-cyan-50',
        border: 'border-cyan-200/80',
        isFrozen: true,
      };
    case 'كريمي وسبريد':
      return {
        text: 'text-[#1D4ED8]',
        bg: 'bg-blue-50',
        border: 'border-blue-200/80',
      };
    case 'كريمة وقشطة':
      return {
        text: 'text-[#9A3412]',
        bg: 'bg-orange-50',
        border: 'border-orange-200/80',
      };
    case 'زبادي':
      return {
        text: 'text-[#0F766E]',
        bg: 'bg-teal-50',
        border: 'border-teal-200/80',
      };
    case 'حلويات':
      return {
        text: 'text-[#7E22CE]',
        bg: 'bg-purple-50',
        border: 'border-purple-200/80',
      };
    case 'أجبان':
      return {
        text: 'text-[#B45309]',
        bg: 'bg-amber-50',
        border: 'border-amber-200/80',
      };
    default:
      return {
        text: 'text-[#1E3A5F]',
        bg: 'bg-slate-100',
        border: 'border-slate-200',
      };
  }
}

interface SanadWhiteDairyCardProps {
  product: Product;
  paymentMethod: PaymentMethod;
  isWishlisted: boolean;
  onViewDetails: (product: Product, selectedWeightKg?: number) => void;
  onQuickAdd: (product: Product, selectedWeightKg?: number) => void;
  onToggleWishlist: (product: Product) => void;
}

const SanadWhiteDairyCard = memo(function SanadWhiteDairyCard({
  product,
  paymentMethod,
  isWishlisted,
  onViewDetails,
  onQuickAdd,
  onToggleWishlist,
}: SanadWhiteDairyCardProps) {
  const [imgError, setImgError] = useState(false);
  const [justAdded, setJustAdded] = useState(false);

  const finalPrice = calculateWeightedUnitPrice(product.basePrice, paymentMethod, 1);
  const compareFinalPrice =
    product.isOnOffer &&
    product.compareAtBasePrice &&
    product.compareAtBasePrice > product.basePrice
      ? calculateWeightedUnitPrice(product.compareAtBasePrice, paymentMethod, 1)
      : null;

  const savingsPercent =
    compareFinalPrice && compareFinalPrice > finalPrice
      ? Math.max(1, Math.round(((compareFinalPrice - finalPrice) / compareFinalPrice) * 100))
      : null;

  const monthlyPrice =
    paymentMethod === 'installment3' ? calculateMonthlyAmount(finalPrice, paymentMethod) : null;

  const isOutOfStock = product.stock <= 0;
  const subStyle = getDairySubStyle(product.menuCategory);

  return (
    <article
      className={`sanad-card-perf group flex flex-col min-w-0 bg-white rounded-2xl overflow-hidden transition-all duration-200 hover:-translate-y-0.5 border ${
        savingsPercent
          ? 'border-[#0F766E]/40 hover:border-[#0F766E] shadow-[0_3px_14px_-6px_rgba(15,118,110,0.18)] hover:shadow-[0_14px_30px_-14px_rgba(15,118,110,0.28)]'
          : 'border-slate-200/85 hover:border-[#13202C]/35 shadow-[0_2px_10px_-5px_rgba(19,32,44,0.08)] hover:shadow-[0_14px_28px_-14px_rgba(19,32,44,0.16)]'
      }`}
    >
      {/* Pure Crisp White Product Stage — exact video images on pure white */}
      <div className="relative aspect-square w-full bg-white overflow-hidden px-3 pt-9 pb-2">
        <div className="absolute top-2.5 right-2.5 left-2.5 z-10 flex items-center justify-between gap-1.5 pointer-events-none">
          <div className="flex items-center gap-1 pointer-events-auto">
            {savingsPercent ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#0F766E] text-white text-[10px] sm:text-[11px] font-bold shadow-xs">
                <Tag className="w-2.5 h-2.5 shrink-0" />
                وفر {savingsPercent}%
              </span>
            ) : product.menuCategory ? (
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[9.5px] sm:text-[10px] font-semibold ${subStyle.bg} ${subStyle.text} ${subStyle.border}`}
              >
                {subStyle.isFrozen ? (
                  <Snowflake className="w-2.5 h-2.5 shrink-0" />
                ) : (
                  <Milk className="w-2.5 h-2.5 shrink-0" />
                )}
                {product.menuCategory}
              </span>
            ) : null}
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleWishlist(product);
            }}
            aria-pressed={isWishlisted}
            aria-label={isWishlisted ? `إزالة ${product.name} من المفضلة` : `إضافة ${product.name} إلى المفضلة`}
            className={`pointer-events-auto w-7 h-7 sm:w-8 sm:h-8 rounded-full border flex items-center justify-center transition-all duration-150 active:scale-90 cursor-pointer ${
              isWishlisted
                ? 'bg-rose-50 border-rose-200 text-rose-600'
                : 'bg-white border-slate-200 text-slate-500 hover:text-rose-600 hover:border-rose-200'
            }`}
          >
            <Heart className={`w-3.5 h-3.5 ${isWishlisted ? 'fill-rose-600 text-rose-600' : ''}`} />
          </button>
        </div>

        <button
          type="button"
          onClick={() => onViewDetails(product)}
          aria-label={`عرض تفاصيل ${product.name}`}
          className="w-full h-full flex items-center justify-center bg-white cursor-pointer"
        >
          {!imgError && product.imageUrl ? (
            <img
              src={product.imageUrl}
              alt={product.name}
              loading="lazy"
              decoding="async"
              onError={() => setImgError(true)}
              className="w-full h-full object-contain transition-transform duration-300 group-hover:scale-[1.05]"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center bg-white text-slate-400 p-3">
              <Package className="w-7 h-7 mb-1.5 opacity-60" />
              <span className="text-[11px] font-medium text-center line-clamp-2">{product.name}</span>
            </div>
          )}
        </button>
      </div>

      {/* Product Title, Pack Size & Sanad Pricing Footer */}
      <div className="flex-1 flex flex-col px-3 pb-3 pt-2.5 border-t border-slate-100 bg-white gap-2">
        <div className="space-y-1">
          <button
            type="button"
            onClick={() => onViewDetails(product)}
            className="text-right cursor-pointer block w-full group/title"
          >
            <h3 className="text-xs sm:text-[13.5px] font-bold text-[#13202C] leading-snug line-clamp-2 min-h-[2.35rem] group-hover/title:text-[#1D4ED8] transition-colors">
              {product.name}
            </h3>
          </button>

          <div className="flex items-center justify-between gap-1.5">
            <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px] font-semibold">
              {product.unitLabel}
            </span>
            {savingsPercent && product.menuCategory && (
              <span className={`text-[10px] font-semibold truncate ${subStyle.text}`}>
                {product.menuCategory}
              </span>
            )}
          </div>
        </div>

        <div className="mt-auto pt-2.5 border-t border-slate-100 flex items-end justify-between gap-2">
          <div className="min-w-0">
            {compareFinalPrice && (
              <div className="font-mono-nums text-[10.5px] sm:text-xs text-slate-400 line-through leading-none mb-0.5">
                {formatEGP(compareFinalPrice)}
              </div>
            )}
            <div className="font-mono-nums text-sm sm:text-base font-extrabold text-[#13202C] leading-tight">
              {formatEGP(finalPrice)}
            </div>
            {monthlyPrice && (
              <p className="text-[10px] font-semibold text-[#0F766E] mt-0.5">
                أو {formatEGP(monthlyPrice)} / شهر
              </p>
            )}
          </div>

          <button
            type="button"
            disabled={isOutOfStock}
            onClick={() => {
              if (isOutOfStock) return;
              onQuickAdd(product);
              setJustAdded(true);
              window.setTimeout(() => setJustAdded(false), 1100);
            }}
            aria-label={`إضافة ${product.name} إلى السلة`}
            className={`shrink-0 h-8 sm:h-9 px-3 sm:px-3.5 rounded-xl text-[11px] sm:text-xs font-bold inline-flex items-center gap-1 transition-all duration-150 active:scale-95 cursor-pointer ${
              isOutOfStock
                ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
                : justAdded
                  ? 'bg-[#0F766E] text-white shadow-xs'
                  : 'bg-[#13202C] hover:bg-[#C86D24] text-white shadow-xs'
            }`}
          >
            {justAdded ? (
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
});

export function DairyEggsMarketView({
  products,
  paymentMethod,
  wishlistIdSet,
  onViewDetails,
  onQuickAdd,
  onToggleWishlist,
  onBackHome,
}: DairyEggsMarketViewProps) {
  const [activeSub, setActiveSub] = useState<SubFilterId>('all');
  const [localQuery, setLocalQuery] = useState('');
  const [onlyOffersLocal, setOnlyOffersLocal] = useState(false);
  const [sortOrder, setSortOrder] = useState<DairySort>('featured');
  const [visibleLimit, setVisibleLimit] = useState<number>(36);

  const subCounts = useMemo(() => {
    const counts: Record<string, number> = { all: products.length };
    for (const p of products) {
      const key = p.menuCategory || 'أجبان معبأة';
      counts[key] = (counts[key] || 0) + 1;
    }
    return counts;
  }, [products]);

  const totalOffersCount = useMemo(
    () => products.filter((p) => p.isOnOffer && (p.compareAtBasePrice ?? 0) > p.basePrice).length,
    [products]
  );

  const filteredProducts = useMemo(() => {
    const q = localQuery.trim().toLowerCase();
    const list = products.filter((p) => {
      if (activeSub !== 'all' && (p.menuCategory || 'أجبان معبأة') !== activeSub) {
        return false;
      }
      if (onlyOffersLocal && !(p.isOnOffer && (p.compareAtBasePrice ?? 0) > p.basePrice)) {
        return false;
      }
      if (q) {
        const hay = `${p.name} ${p.description} ${p.menuCategory ?? ''} ${p.unitLabel}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortOrder === 'price_asc') {
      return [...list].sort((a, b) => a.basePrice - b.basePrice);
    }
    if (sortOrder === 'price_desc') {
      return [...list].sort((a, b) => b.basePrice - a.basePrice);
    }
    if (sortOrder === 'offers_first') {
      return [...list].sort(
        (a, b) => Number(b.isOnOffer) - Number(a.isOnOffer) || b.soldCount - a.soldCount
      );
    }
    return list;
  }, [products, activeSub, localQuery, onlyOffersLocal, sortOrder]);

  const handleSelectSub = (sub: SubFilterId) => {
    setActiveSub(sub);
    setVisibleLimit(36);
  };

  return (
    <section aria-label="سوق سند لمنتجات الألبان والبيض" className="space-y-5">
      {/* Sanad Signature Cool Sapphire-Navy Header Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-l from-[#13202C] via-[#1B334B] to-[#1E4B6E] text-white p-5 sm:p-6 border border-slate-800/40 shadow-[0_14px_34px_-20px_rgba(19,32,44,0.45)]">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 relative z-10">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-sky-200 bg-white/10 border border-white/15 px-2.5 py-0.5 rounded-md">
              <Milk className="w-3.5 h-3.5 text-amber-300" />
              ركن الألبان والأجبان من سند
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight">
              منتجات الألبان والأجبان والحلويات المبردة
            </h2>
            <p className="text-xs sm:text-sm text-slate-200/90 max-w-xl">
              تشكيلة واسعة من الأجبان المعبأة والطازجة والمجمدة والسبريد والكريمة والزبادي والحلويات بحفظ مبرد وتوصيل سريع.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setOnlyOffersLocal((prev) => !prev);
                setVisibleLimit(36);
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                onlyOffersLocal
                  ? 'bg-[#C86D24] border-[#E08A45] text-white shadow-sm'
                  : 'bg-white/10 border-white/20 text-white hover:bg-white/20'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              <span>العروض فقط ({totalOffersCount})</span>
            </button>

            <button
              type="button"
              onClick={onBackHome}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-white text-[#13202C] hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <ArrowRight className="w-3.5 h-3.5" />
              العودة للرئيسية
            </button>
          </div>
        </div>
      </div>

      {/* Sanad 7+1 Visual Sub-Section Cards (Pure White Thumbnails) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
        <button
          type="button"
          onClick={() => handleSelectSub('all')}
          className={`flex items-center gap-2 p-2 rounded-2xl border text-right transition-all cursor-pointer ${
            activeSub === 'all'
              ? 'bg-[#13202C] text-white border-[#13202C] shadow-sm'
              : 'bg-white text-[#13202C] border-slate-200 hover:border-[#1E4B6E]/50'
          }`}
        >
          <div className="w-10 h-10 rounded-xl bg-white p-1 shrink-0 border border-slate-200/80 flex items-center justify-center">
            <img
              src="/assets/dairy/pc_rhodes_gold_feta_500g.webp"
              alt="كل المنتجات"
              className="w-full h-full object-contain"
            />
          </div>
          <div className="min-w-0">
            <p className="text-[11.5px] font-extrabold truncate">الكل</p>
            <p
              className={`text-[10px] font-mono-nums ${
                activeSub === 'all' ? 'text-sky-200' : 'text-slate-500'
              }`}
            >
              {subCounts.all ?? 0}
            </p>
          </div>
        </button>

        {DAIRY_EGGS_SUBSECTIONS.map((sub) => {
          const active = activeSub === sub.id;
          return (
            <button
              key={sub.id}
              type="button"
              onClick={() => handleSelectSub(sub.id)}
              className={`flex items-center gap-2 p-2 rounded-2xl border text-right transition-all cursor-pointer ${
                active
                  ? 'bg-[#13202C] text-white border-[#13202C] shadow-sm'
                  : 'bg-white text-[#13202C] border-slate-200 hover:border-[#1E4B6E]/50'
              }`}
            >
              <div className="w-10 h-10 rounded-xl bg-white p-1 shrink-0 border border-slate-200/80 flex items-center justify-center">
                <img
                  src={sub.imageUrl}
                  alt={sub.label}
                  loading="lazy"
                  className="w-full h-full object-contain"
                />
              </div>
              <div className="min-w-0">
                <p className="text-[11.5px] font-extrabold truncate">{sub.label}</p>
                <p
                  className={`text-[10px] font-mono-nums ${
                    active ? 'text-sky-200' : 'text-slate-500'
                  }`}
                >
                  {subCounts[sub.id] ?? 0}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Clean White Sanad Search & Sort Toolbar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 bg-white border border-slate-200/90 rounded-2xl p-2.5 sm:p-3 shadow-[0_2px_10px_-6px_rgba(19,32,44,0.08)]">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={localQuery}
            onChange={(e) => {
              setLocalQuery(e.target.value);
              setVisibleLimit(36);
            }}
            placeholder="ابحث في الألبان والأجبان (دومتي، رودس، المراعي، جهينة، كيري، موزاريلا، زبادي، دانيت...)"
            className="w-full pr-9 pl-8 py-2 text-xs sm:text-sm bg-slate-50 text-[#13202C] placeholder:text-slate-400 border border-slate-200 rounded-xl focus:outline-none focus:bg-white focus:border-[#1E4B6E]"
          />
          {localQuery && (
            <button
              type="button"
              onClick={() => setLocalQuery('')}
              aria-label="مسح البحث"
              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#13202C] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value as DairySort)}
            aria-label="ترتيب منتجات الألبان والأجبان"
            className="px-3 py-2 text-xs font-semibold bg-slate-50 text-[#13202C] border border-slate-200 rounded-xl focus:outline-none focus:border-[#1E4B6E] cursor-pointer"
          >
            <option value="featured">الترتيب الافتراضي</option>
            <option value="offers_first">العروض والخصومات أولاً</option>
            <option value="price_asc">السعر: من الأقل للأعلى</option>
            <option value="price_desc">السعر: من الأعلى للأقل</option>
          </select>

          <span className="text-[11px] font-semibold text-slate-500 px-2">
            <span className="font-mono-nums font-bold text-[#13202C]">{filteredProducts.length}</span> منتج
          </span>
        </div>
      </div>

      {/* Product Grid on Clean Pure-White Sanad Cards */}
      {filteredProducts.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-2.5">
          <p className="text-sm font-bold text-[#13202C]">لا توجد منتجات مطابقة لبحثك حالياً</p>
          <button
            type="button"
            onClick={() => {
              setActiveSub('all');
              setLocalQuery('');
              setOnlyOffersLocal(false);
            }}
            className="px-4 py-2 text-xs font-bold text-white bg-[#13202C] rounded-xl hover:bg-[#1E4B6E] transition-colors cursor-pointer"
          >
            عرض جميع منتجات الألبان والأجبان
          </button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
            {filteredProducts.slice(0, visibleLimit).map((product) => (
              <SanadWhiteDairyCard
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

          {filteredProducts.length > visibleLimit && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={() => setVisibleLimit((prev) => prev + 36)}
                className="px-6 py-2.5 bg-white border border-slate-300 text-[#13202C] text-xs font-bold rounded-xl hover:border-[#13202C] hover:bg-[#13202C] hover:text-white transition-colors cursor-pointer shadow-xs"
              >
                عرض المزيد ({filteredProducts.length - visibleLimit} منتج متبقٍ)
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
