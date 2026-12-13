import { memo, useMemo, useState } from 'react';
import {
  Anchor,
  ArrowRight,
  Check,
  Fish,
  Heart,
  Package,
  Plus,
  Search,
  Sparkles,
  Tag,
  Waves,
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
  CANNED_FISH_SUBSECTIONS,
  CannedFishSubSection,
} from '../data/cannedFishProducts';

interface CannedFishMarketViewProps {
  products: Product[];
  paymentMethod: PaymentMethod;
  wishlistIdSet: Set<string>;
  ratingsMap: Record<string, ProductRatingSummary>;
  onViewDetails: (product: Product, selectedWeightKg?: number) => void;
  onQuickAdd: (product: Product, selectedWeightKg?: number) => void;
  onToggleWishlist: (product: Product) => void;
  onBackHome: () => void;
}

type SubFilterId = 'all' | CannedFishSubSection;
type FishSort = 'featured' | 'price_asc' | 'price_desc' | 'offers_first';

function getFishSubStyle(sub?: string): {
  text: string;
  bg: string;
  border: string;
  icon?: 'fish' | 'waves' | 'anchor';
} {
  switch (sub) {
    case 'تونة':
      return {
        text: 'text-[#0F766E]',
        bg: 'bg-teal-50',
        border: 'border-teal-200/80',
        icon: 'fish',
      };
    case 'سردين وماكريل':
      return {
        text: 'text-[#0369A1]',
        bg: 'bg-sky-50',
        border: 'border-sky-200/80',
        icon: 'waves',
      };
    case 'سالمون ورنجة':
      return {
        text: 'text-[#B45309]',
        bg: 'bg-amber-50',
        border: 'border-amber-200/80',
        icon: 'fish',
      };
    case 'أنشوجة':
      return {
        text: 'text-[#334155]',
        bg: 'bg-slate-100',
        border: 'border-slate-300/80',
        icon: 'anchor',
      };
    default:
      return {
        text: 'text-[#13202C]',
        bg: 'bg-slate-100',
        border: 'border-slate-200',
      };
  }
}

interface SanadCannedFishCardProps {
  product: Product;
  paymentMethod: PaymentMethod;
  isWishlisted: boolean;
  onViewDetails: (product: Product, selectedWeightKg?: number) => void;
  onQuickAdd: (product: Product, selectedWeightKg?: number) => void;
  onToggleWishlist: (product: Product) => void;
}

const SanadCannedFishCard = memo(function SanadCannedFishCard({
  product,
  paymentMethod,
  isWishlisted,
  onViewDetails,
  onQuickAdd,
  onToggleWishlist,
}: SanadCannedFishCardProps) {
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

  const subStyle = getFishSubStyle(product.menuCategory);

  const handleAdd = () => {
    onQuickAdd(product);
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 950);
  };

  return (
    <article
      className={`group relative flex flex-col rounded-2xl border bg-white overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_14px_30px_-14px_rgba(12,29,44,0.24)] ${
        discountPct > 0
          ? 'border-teal-300/90 hover:border-[#0F766E]'
          : 'border-slate-200/85 hover:border-teal-300/80'
      }`}
    >
      {/* Pure White Product Stage (Strict #FFFFFF, zero tint/overlay on product photo) */}
      <div className="relative aspect-square w-full bg-white overflow-hidden border-b border-slate-100/90">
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

        {/* Sanad Offer Badge (Distinct emerald-teal styling, never source-app orange bar) */}
        {discountPct > 0 && (
          <div className="absolute top-2 right-2 pointer-events-none">
            <span className="inline-flex items-center gap-1 rounded-lg bg-[#0F766E] px-2 py-0.5 text-[10px] font-bold text-white shadow-sm">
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
          className={`absolute top-2 left-2 w-8 h-8 rounded-full flex items-center justify-center border transition-all cursor-pointer ${
            isWishlisted
              ? 'bg-rose-500 border-rose-500 text-white shadow-sm scale-105'
              : 'bg-white/95 border-slate-200/90 text-slate-500 hover:text-rose-500 hover:border-rose-200'
          }`}
        >
          <Heart className={`w-3.5 h-3.5 ${isWishlisted ? 'fill-current' : ''}`} />
        </button>
      </div>

      {/* Sanad Card Body */}
      <div className="flex flex-col flex-1 p-3 sm:p-3.5 bg-white">
        {/* Subsection + Unit Metadata Row */}
        <div className="flex items-center justify-between gap-1.5 mb-1.5">
          <span
            className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-bold truncate max-w-[66%] ${subStyle.bg} ${subStyle.text} ${subStyle.border}`}
          >
            {subStyle.icon === 'fish' && <Fish className="w-2.5 h-2.5 shrink-0" />}
            {subStyle.icon === 'waves' && <Waves className="w-2.5 h-2.5 shrink-0" />}
            {subStyle.icon === 'anchor' && <Anchor className="w-2.5 h-2.5 shrink-0" />}
            <span className="truncate">{product.menuCategory || 'أسماك وتونة'}</span>
          </span>
          {product.unitLabel && (
            <span className="text-[10px] font-semibold text-slate-500 bg-slate-50 border border-slate-200/70 rounded-md px-1.5 py-0.5 shrink-0">
              {product.unitLabel}
            </span>
          )}
        </div>

        {/* Exact Product Title */}
        <button
          type="button"
          onClick={() => onViewDetails(product)}
          className="text-right cursor-pointer mb-2.5"
        >
          <h3 className="text-[13px] sm:text-sm font-bold text-[#13202C] leading-snug line-clamp-2 min-h-[2.45rem] group-hover:text-[#0F766E] transition-colors">
            {product.name}
          </h3>
        </button>

        {/* Price & Sanad CTA Footer */}
        <div className="mt-auto pt-2 border-t border-slate-100 flex items-end justify-between gap-2">
          <div className="min-w-0">
            {compareFinalPrice && (
              <div className="text-[11px] text-slate-400 line-through font-mono-nums leading-none mb-0.5">
                {formatEGP(compareFinalPrice)}
              </div>
            )}
            <div className="font-mono-nums text-[15px] sm:text-base font-extrabold text-[#13202C] leading-tight">
              {formatEGP(finalPrice)}
            </div>
            {paymentMethod === 'installment3' && monthlyInstallment > 0 && (
              <div className="text-[10px] font-semibold text-[#0F766E] mt-0.5 truncate">
                {formatEGP(monthlyInstallment)} / شهر
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handleAdd}
            className={`shrink-0 inline-flex items-center justify-center gap-1 rounded-xl px-3 py-2 text-xs font-bold transition-all cursor-pointer shadow-xs ${
              justAdded
                ? 'bg-[#0F766E] text-white'
                : 'bg-[#13202C] text-white hover:bg-[#C86D24] active:scale-95'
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

export function CannedFishMarketView({
  products,
  paymentMethod,
  wishlistIdSet,
  onViewDetails,
  onQuickAdd,
  onToggleWishlist,
  onBackHome,
}: CannedFishMarketViewProps) {
  const [activeSub, setActiveSub] = useState<SubFilterId>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<FishSort>('featured');
  const [offersOnly, setOffersOnly] = useState(false);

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

  const activeSubMeta =
    activeSub === 'all'
      ? null
      : CANNED_FISH_SUBSECTIONS.find((s) => s.id === activeSub) || null;

  return (
    <section className="space-y-6 pb-8">
      {/* Sanad Deep Mediterranean Maritime Navy & Coastal Teal Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-l from-[#0C1D2C] via-[#103244] to-[#0D5360] text-white shadow-[0_20px_44px_-22px_rgba(12,29,44,0.55)]">
        {/* Subtle Coastal Ambient Glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -left-24 w-72 h-72 rounded-full bg-teal-400/15 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 right-1/3 w-72 h-72 rounded-full bg-amber-400/10 blur-3xl"
        />

        <div className="relative z-10 p-5 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-3 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onBackHome}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 px-3 py-1.5 text-xs font-bold text-white transition-colors cursor-pointer"
              >
                <ArrowRight className="w-3.5 h-3.5" />
                <span>العودة للأقسام</span>
              </button>
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-teal-400/15 border border-teal-300/30 px-3 py-1.5 text-[11px] font-bold text-teal-100">
                <Fish className="w-3.5 h-3.5 text-teal-300" />
                <span>بقالة سند · أسماك وتونة ومعلبات بحرية</span>
              </span>
            </div>

            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                أسماك وتونة
              </h1>
              <p className="text-xs sm:text-sm text-teal-100/85 mt-1.5 leading-relaxed">
                أوسع تشكيلة من التونة القطع والمفتتة والقطعة الواحدة، السردين المغربي والماكريل،
                فيليه السالمون والرنجة المدخنة والأنشوجة من أشهر الماركات بأسعارها الأصلية.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1 text-xs">
              <div className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 border border-white/15 px-3 py-1.5">
                <Fish className="w-3.5 h-3.5 text-teal-300" />
                <span className="font-mono-nums font-bold text-white">{products.length}</span>
                <span className="text-teal-100/80">منتج</span>
              </div>
              <div className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 border border-white/15 px-3 py-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                <span className="font-mono-nums font-bold text-white">
                  {CANNED_FISH_SUBSECTIONS.length}
                </span>
                <span className="text-teal-100/80">تصنيفات</span>
              </div>
              {totalOffers > 0 && (
                <button
                  type="button"
                  onClick={() => setOffersOnly((prev) => !prev)}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 font-bold transition-all cursor-pointer ${
                    offersOnly
                      ? 'bg-[#C86D24] border-amber-300/60 text-white shadow-sm'
                      : 'bg-emerald-500/20 border-emerald-300/35 text-emerald-100 hover:bg-emerald-500/30'
                  }`}
                >
                  <Tag className="w-3.5 h-3.5" />
                  <span className="font-mono-nums">{totalOffers}</span>
                  <span>عرض خاص</span>
                </button>
              )}
            </div>
          </div>

          {/* Crisp Framed Pure-White Showcase Cover */}
          <div className="hidden sm:block shrink-0 w-full lg:w-80">
            <div className="overflow-hidden rounded-2xl border border-white/25 bg-white shadow-lg">
              <img
                src="/assets/canned_fish/category-cover.webp"
                alt="أسماك وتونة"
                className="w-full h-36 lg:h-40 object-contain bg-white p-1"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Visual Sub-Filter Strip — Clean Pure-White Product Cutout Thumbnails */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm sm:text-base font-extrabold text-[#13202C]">
            تصفح حسب النوع
          </h2>
          {activeSub !== 'all' && (
            <button
              type="button"
              onClick={() => setActiveSub('all')}
              className="text-xs font-bold text-[#0F766E] hover:text-[#C86D24] transition-colors cursor-pointer"
            >
              عرض كل المنتجات ({products.length})
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {/* All Canned Fish Card */}
          <button
            type="button"
            onClick={() => setActiveSub('all')}
            className={`group flex items-center gap-3 text-right rounded-2xl border p-3 transition-all cursor-pointer ${
              activeSub === 'all'
                ? 'bg-[#13202C] border-[#13202C] text-white shadow-md'
                : 'bg-white border-slate-200/90 text-[#13202C] hover:border-teal-300 hover:shadow-sm'
            }`}
          >
            <div
              className={`w-14 h-14 shrink-0 rounded-xl flex items-center justify-center transition-colors ${
                activeSub === 'all'
                  ? 'bg-white/15 text-teal-200'
                  : 'bg-teal-50 text-[#0F766E] group-hover:bg-teal-100'
              }`}
            >
              <Fish className="w-7 h-7" />
            </div>
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-extrabold leading-tight">الكل</div>
              <div
                className={`text-[11px] font-mono-nums mt-0.5 ${
                  activeSub === 'all' ? 'text-teal-200' : 'text-slate-500'
                }`}
              >
                {products.length} منتج
              </div>
            </div>
          </button>

          {/* 4 Curated Fish & Tuna Types */}
          {CANNED_FISH_SUBSECTIONS.map((sub) => {
            const isActive = activeSub === sub.id;
            const count = subsectionCounts[sub.id] || 0;
            return (
              <button
                key={sub.id}
                type="button"
                onClick={() => setActiveSub(sub.id)}
                className={`group flex items-center gap-3 text-right rounded-2xl border p-3 transition-all cursor-pointer ${
                  isActive
                    ? 'bg-[#13202C] border-[#13202C] text-white shadow-md ring-2 ring-teal-400/45'
                    : 'bg-white border-slate-200/90 text-[#13202C] hover:border-teal-300 hover:shadow-sm'
                }`}
              >
                <div className="w-14 h-14 shrink-0 rounded-xl bg-white border border-slate-100 p-1.5 flex items-center justify-center overflow-hidden shadow-2xs">
                  <img
                    src={sub.imageUrl}
                    alt={sub.label}
                    loading="lazy"
                    className="w-full h-full object-contain transition-transform duration-200 group-hover:scale-105"
                  />
                </div>
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-extrabold leading-tight truncate">
                    {sub.label}
                  </div>
                  <div
                    className={`text-[11px] font-mono-nums mt-0.5 ${
                      isActive ? 'text-teal-200' : 'text-slate-500'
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
            placeholder="ابحث بالاسم أو الماركة (ثري ام، صن شاين، ريو ماري، هاينز، فيشرمان، سردين، سالمون، رنجة...)"
            className="w-full rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white pr-10 pl-9 py-2.5 text-xs sm:text-sm text-[#13202C] placeholder:text-slate-400 focus:outline-none focus:border-[#0F766E] focus:ring-2 focus:ring-teal-500/15 transition-all"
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
                  ? 'bg-[#0F766E] border-[#0F766E] text-white shadow-xs'
                  : 'bg-white border-slate-200 text-slate-700 hover:border-teal-300 hover:text-[#0F766E]'
              }`}
            >
              <Tag className="w-3.5 h-3.5" />
              <span>العروض فقط ({totalOffers})</span>
            </button>
          )}

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as FishSort)}
            aria-label="ترتيب الأسماك والتونة"
            className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs font-bold text-[#13202C] focus:outline-none focus:border-[#0F766E] cursor-pointer"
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
          <h2 className="text-base sm:text-lg font-extrabold text-[#13202C]">
            {activeSubMeta ? activeSubMeta.label : 'جميع منتجات الأسماك والتونة'}
          </h2>
          {activeSubMeta && (
            <p className="text-xs text-slate-500 mt-0.5">{activeSubMeta.tagline}</p>
          )}
        </div>
        <div className="text-xs font-semibold text-slate-500">
          عرض{' '}
          <span className="font-mono-nums font-extrabold text-[#13202C]">
            {filteredProducts.length}
          </span>{' '}
          من{' '}
          <span className="font-mono-nums font-bold text-slate-700">
            {products.length}
          </span>{' '}
          منتج
        </div>
      </div>

      {/* Product Grid */}
      {filteredProducts.length > 0 ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4">
          {filteredProducts.map((product) => (
            <SanadCannedFishCard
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
      ) : (
        <div className="rounded-3xl border border-slate-200/90 bg-white p-10 text-center space-y-3">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-teal-50 text-[#0F766E] flex items-center justify-center">
            <Fish className="w-6 h-6" />
          </div>
          <h3 className="text-base font-extrabold text-[#13202C]">
            لا توجد منتجات مطابقة لبحثك
          </h3>
          <p className="text-xs text-slate-500">
            جرّب مسح نص البحث أو عرض جميع أصناف الأسماك والتونة.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setActiveSub('all');
              setOffersOnly(false);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#13202C] hover:bg-[#C86D24] text-white px-4 py-2 text-xs font-bold transition-colors cursor-pointer"
          >
            إعادة ضبط التصفية
          </button>
        </div>
      )}
    </section>
  );
}
