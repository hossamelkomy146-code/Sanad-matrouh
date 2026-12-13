import { memo, useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  Heart,
  Leaf,
  Package,
  Plus,
  Scale,
  Search,
  Snowflake,
  Sparkles,
  Tag,
  X,
} from 'lucide-react';
import {
  isWeightBasedProduct,
  PaymentMethod,
  Product,
  ProductRatingSummary,
  WEIGHT_OPTIONS,
} from '../types';
import {
  calculateMonthlyAmount,
  calculateWeightedUnitPrice,
  formatEGP,
} from '../utils/pricing';
import { FRUITS_VEG_SUBSECTIONS, FruitsVegSubSection } from '../data/fruitsVegProducts';

interface FruitsVegMarketViewProps {
  products: Product[];
  paymentMethod: PaymentMethod;
  wishlistIdSet: Set<string>;
  ratingsMap: Record<string, ProductRatingSummary>;
  onViewDetails: (product: Product, selectedWeightKg?: number) => void;
  onQuickAdd: (product: Product, selectedWeightKg?: number) => void;
  onToggleWishlist: (product: Product) => void;
  onBackHome: () => void;
}

type SubFilterId = 'all' | FruitsVegSubSection;
type ProduceSort = 'featured' | 'price_asc' | 'price_desc' | 'offers_first';

function getSubsectionAccent(sub?: string): {
  text: string;
  bg: string;
  border: string;
  isFrozen?: boolean;
} {
  switch (sub) {
    case 'فواكه فريش':
      return {
        text: 'text-[#B45309]',
        bg: 'bg-amber-50',
        border: 'border-amber-200/80',
      };
    case 'خضراوات مجمدة':
      return {
        text: 'text-[#0E7490]',
        bg: 'bg-cyan-50',
        border: 'border-cyan-200/80',
        isFrozen: true,
      };
    case 'أعشاب فريش':
      return {
        text: 'text-[#15803D]',
        bg: 'bg-green-50',
        border: 'border-green-200/80',
      };
    default:
      return {
        text: 'text-[#0F766E]',
        bg: 'bg-teal-50',
        border: 'border-teal-200/80',
      };
  }
}

interface SanadWhiteProduceCardProps {
  product: Product;
  paymentMethod: PaymentMethod;
  isWishlisted: boolean;
  onViewDetails: (product: Product, selectedWeightKg?: number) => void;
  onQuickAdd: (product: Product, selectedWeightKg?: number) => void;
  onToggleWishlist: (product: Product) => void;
}

const SanadWhiteProduceCard = memo(function SanadWhiteProduceCard({
  product,
  paymentMethod,
  isWishlisted,
  onViewDetails,
  onQuickAdd,
  onToggleWishlist,
}: SanadWhiteProduceCardProps) {
  const [imgError, setImgError] = useState(false);
  const [selectedWeightKg, setSelectedWeightKg] = useState<number>(1);
  const [justAdded, setJustAdded] = useState(false);

  const weightBased = isWeightBasedProduct(product);
  const effectiveWeight = weightBased ? selectedWeightKg : 1;

  const finalPrice = calculateWeightedUnitPrice(product.basePrice, paymentMethod, effectiveWeight);
  const compareFinalPrice =
    product.isOnOffer &&
    product.compareAtBasePrice &&
    product.compareAtBasePrice > product.basePrice
      ? calculateWeightedUnitPrice(product.compareAtBasePrice, paymentMethod, effectiveWeight)
      : null;

  const savingsPercent =
    compareFinalPrice && compareFinalPrice > finalPrice
      ? Math.max(1, Math.round(((compareFinalPrice - finalPrice) / compareFinalPrice) * 100))
      : null;

  const monthlyPrice =
    paymentMethod === 'installment3' ? calculateMonthlyAmount(finalPrice, paymentMethod) : null;

  const isOutOfStock = product.stock <= 0;
  const accent = getSubsectionAccent(product.menuCategory);

  return (
    <article
      className={`sanad-card-perf group flex flex-col min-w-0 bg-white rounded-2xl overflow-hidden transition-all duration-200 hover:-translate-y-0.5 border ${
        savingsPercent
          ? 'border-teal-200/90 hover:border-[#0F766E] shadow-[0_3px_14px_-6px_rgba(15,118,110,0.18)] hover:shadow-[0_14px_30px_-14px_rgba(15,118,110,0.28)]'
          : 'border-slate-200/85 hover:border-[#13202C]/35 shadow-[0_2px_10px_-5px_rgba(19,32,44,0.08)] hover:shadow-[0_14px_28px_-14px_rgba(19,32,44,0.16)]'
      }`}
    >
      {/* Pure Crisp White Product Stage — exact video images without alteration */}
      <div className="relative aspect-square w-full bg-white overflow-hidden px-3 pt-9 pb-2">
        {/* Top Row: Sanad Offer Ribbon (Right) & Wishlist Button (Left) */}
        <div className="absolute top-2.5 right-2.5 left-2.5 z-10 flex items-center justify-between gap-1.5 pointer-events-none">
          <div className="flex items-center gap-1 pointer-events-auto">
            {savingsPercent ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#0F766E] text-white text-[10px] sm:text-[11px] font-bold shadow-xs">
                <Tag className="w-2.5 h-2.5 shrink-0" />
                وفر {savingsPercent}%
              </span>
            ) : product.menuCategory ? (
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[9.5px] sm:text-[10px] font-semibold ${accent.bg} ${accent.text} ${accent.border}`}
              >
                {accent.isFrozen ? (
                  <Snowflake className="w-2.5 h-2.5 shrink-0" />
                ) : (
                  <Leaf className="w-2.5 h-2.5 shrink-0" />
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
          onClick={() => onViewDetails(product, weightBased ? selectedWeightKg : undefined)}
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

      {/* Subtle Sanad Hairline Divider + Details */}
      <div className="flex-1 flex flex-col px-3 pb-3 pt-2.5 border-t border-slate-100 bg-white gap-2">
        <div className="space-y-1">
          <button
            type="button"
            onClick={() => onViewDetails(product, weightBased ? selectedWeightKg : undefined)}
            className="text-right cursor-pointer block w-full group/title"
          >
            <h3 className="text-xs sm:text-[13.5px] font-bold text-[#13202C] leading-snug line-clamp-2 min-h-[2.35rem] group-hover/title:text-[#0F766E] transition-colors">
              {product.name}
            </h3>
          </button>

          <div className="flex items-center justify-between gap-1.5">
            <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px] font-semibold">
              {product.unitLabel}
            </span>
            {savingsPercent && product.menuCategory && (
              <span className={`text-[10px] font-semibold truncate ${accent.text}`}>
                {product.menuCategory}
              </span>
            )}
          </div>
        </div>

        {/* Weight Selector ONLY for weighted loose items like قرع عسل */}
        {weightBased && (
          <div className="pt-0.5">
            <div className="flex items-center gap-1 text-[10px] font-semibold text-slate-500 mb-1">
              <Scale className="w-3 h-3 text-[#0F766E]" />
              <span>اختر الوزن:</span>
            </div>
            <div className="grid grid-cols-4 gap-1">
              {WEIGHT_OPTIONS.map((opt) => {
                const active = selectedWeightKg === opt.kg;
                return (
                  <button
                    key={opt.kg}
                    type="button"
                    onClick={() => setSelectedWeightKg(opt.kg)}
                    className={`py-1 rounded-md text-[9.5px] font-bold border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#13202C] text-white border-[#13202C]'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-[#13202C]/40'
                    }`}
                  >
                    {opt.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Sanad Pricing Footer & Navy-to-Amber Add Button */}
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
              onQuickAdd(product, weightBased ? selectedWeightKg : undefined);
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

export function FruitsVegMarketView({
  products,
  paymentMethod,
  wishlistIdSet,
  onViewDetails,
  onQuickAdd,
  onToggleWishlist,
  onBackHome,
}: FruitsVegMarketViewProps) {
  const [activeSub, setActiveSub] = useState<SubFilterId>('all');
  const [localQuery, setLocalQuery] = useState('');
  const [onlyOffersLocal, setOnlyOffersLocal] = useState(false);
  const [sortOrder, setSortOrder] = useState<ProduceSort>('featured');
  const [visibleLimit, setVisibleLimit] = useState<number>(36);

  // Exclude generic legacy bundle placeholders if the 84 real produce items are loaded
  const catalogProducts = useMemo(() => {
    const dedicated = products.filter((p) => p.id.startsWith('sanad_fv_'));
    return dedicated.length > 0 ? dedicated : products;
  }, [products]);

  const subCounts = useMemo(() => {
    const counts: Record<string, number> = { all: catalogProducts.length };
    for (const p of catalogProducts) {
      const key = p.menuCategory || 'خضروات فريش';
      counts[key] = (counts[key] || 0) + 1;
    }
    return counts;
  }, [catalogProducts]);

  const totalOffersCount = useMemo(
    () => catalogProducts.filter((p) => p.isOnOffer && (p.compareAtBasePrice ?? 0) > p.basePrice).length,
    [catalogProducts]
  );

  const filteredProducts = useMemo(() => {
    const q = localQuery.trim().toLowerCase();
    const list = catalogProducts.filter((p) => {
      if (activeSub !== 'all' && (p.menuCategory || 'خضروات فريش') !== activeSub) {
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
  }, [catalogProducts, activeSub, localQuery, onlyOffersLocal, sortOrder]);

  const handleSelectSub = (sub: SubFilterId) => {
    setActiveSub(sub);
    setVisibleLimit(36);
  };

  return (
    <section
      aria-label="سوق سند للخضروات والفواكه"
      className="space-y-5"
    >
      {/* Sanad Signature Navy & Teal Header Card (distinct from source app) */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-l from-[#13202C] via-[#172B3A] to-[#0F4C5C] text-white p-5 sm:p-6 border border-slate-800/40 shadow-[0_14px_34px_-20px_rgba(19,32,44,0.45)]">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 relative z-10">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-teal-200 bg-white/10 border border-white/15 px-2.5 py-0.5 rounded-md">
              <Leaf className="w-3.5 h-3.5 text-emerald-300" />
              بقالة سند الطازجة
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight">
              الخضروات والفواكه والمجمدات
            </h2>
            <p className="text-xs sm:text-sm text-slate-200/90 max-w-xl">
              اختيارات يومية طازجة ومجمدات جاهزة للطهي بأسعار واضحة وتوصيل سريع حتى باب منزلك.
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

      {/* Sanad Sub-Section Visual Cards (Pure White Thumbnails + Deep Navy Active State) */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
        <button
          type="button"
          onClick={() => handleSelectSub('all')}
          className={`flex items-center gap-2.5 p-2.5 rounded-2xl border text-right transition-all cursor-pointer ${
            activeSub === 'all'
              ? 'bg-[#13202C] text-white border-[#13202C] shadow-sm'
              : 'bg-white text-[#13202C] border-slate-200 hover:border-[#0F766E]/50'
          }`}
        >
          <div className="w-11 h-11 rounded-xl bg-white p-1 shrink-0 border border-slate-200/80 flex items-center justify-center">
            <img
              src="/assets/produce/veg_bell_peppers_250g.webp"
              alt="كل الأقسام"
              className="w-full h-full object-contain"
            />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-extrabold truncate">كل المنتجات</p>
            <p
              className={`text-[10.5px] font-mono-nums ${
                activeSub === 'all' ? 'text-teal-200' : 'text-slate-500'
              }`}
            >
              {subCounts.all ?? 0} منتج
            </p>
          </div>
        </button>

        {FRUITS_VEG_SUBSECTIONS.map((sub) => {
          const active = activeSub === sub.id;
          return (
            <button
              key={sub.id}
              type="button"
              onClick={() => handleSelectSub(sub.id)}
              className={`flex items-center gap-2.5 p-2.5 rounded-2xl border text-right transition-all cursor-pointer ${
                active
                  ? 'bg-[#13202C] text-white border-[#13202C] shadow-sm'
                  : 'bg-white text-[#13202C] border-slate-200 hover:border-[#0F766E]/50'
              }`}
            >
              <div className="w-11 h-11 rounded-xl bg-white p-1 shrink-0 border border-slate-200/80 flex items-center justify-center">
                <img
                  src={sub.imageUrl}
                  alt={sub.label}
                  loading="lazy"
                  className="w-full h-full object-contain"
                />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-extrabold truncate">{sub.label}</p>
                <p
                  className={`text-[10.5px] font-mono-nums ${
                    active ? 'text-teal-200' : 'text-slate-500'
                  }`}
                >
                  {subCounts[sub.id] ?? 0} منتج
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
            placeholder="ابحث في الخضروات والفواكه (طماطم، بطاطس، بسمة، جيفركس، تفاح، مافا...)"
            className="w-full pr-9 pl-8 py-2 text-xs sm:text-sm bg-slate-50 text-[#13202C] placeholder:text-slate-400 border border-slate-200 rounded-xl focus:outline-none focus:bg-white focus:border-[#0F766E]"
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
            onChange={(e) => setSortOrder(e.target.value as ProduceSort)}
            aria-label="ترتيب المنتجات"
            className="px-3 py-2 text-xs font-semibold bg-slate-50 text-[#13202C] border border-slate-200 rounded-xl focus:outline-none focus:border-[#0F766E] cursor-pointer"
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

      {/* Product Grid on Clean White-Backed Sanad Cards */}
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
            className="px-4 py-2 text-xs font-bold text-white bg-[#13202C] rounded-xl hover:bg-[#0F766E] transition-colors cursor-pointer"
          >
            عرض جميع منتجات الخضروات والفواكه
          </button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
            {filteredProducts.slice(0, visibleLimit).map((product) => (
              <SanadWhiteProduceCard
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
