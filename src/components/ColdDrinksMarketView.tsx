import { memo, useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  Coffee,
  CupSoda,
  Droplets,
  Heart,
  Package,
  Plus,
  Search,
  Sparkles,
  Tag,
  X,
  Zap,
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
  COLD_DRINKS_SUBSECTIONS,
  ColdDrinksSubSection,
} from '../data/coldDrinksProducts';

interface ColdDrinksMarketViewProps {
  products: Product[];
  paymentMethod: PaymentMethod;
  wishlistIdSet: Set<string>;
  ratingsMap: Record<string, ProductRatingSummary>;
  onViewDetails: (product: Product, selectedWeightKg?: number) => void;
  onQuickAdd: (product: Product, selectedWeightKg?: number) => void;
  onToggleWishlist: (product: Product) => void;
  onBackHome: () => void;
}

type SubFilterId = 'all' | ColdDrinksSubSection;
type ColdSort = 'featured' | 'price_asc' | 'price_desc' | 'offers_first';

function getColdSubStyle(sub?: string): {
  text: string;
  bg: string;
  border: string;
  icon?: 'energy' | 'coffee' | 'soda';
} {
  switch (sub) {
    case 'مشروبات غازية':
      return {
        text: 'text-[#0369A1]',
        bg: 'bg-sky-50',
        border: 'border-sky-200/80',
        icon: 'soda',
      };
    case 'مشروبات شعير':
      return {
        text: 'text-[#B45309]',
        bg: 'bg-amber-50',
        border: 'border-amber-200/80',
      };
    case 'مشروبات طاقة و رياضة':
      return {
        text: 'text-[#1D4ED8]',
        bg: 'bg-blue-50',
        border: 'border-blue-200/80',
        icon: 'energy',
      };
    case 'عصائر معلبة':
      return {
        text: 'text-[#0F766E]',
        bg: 'bg-teal-50',
        border: 'border-teal-200/80',
      };
    case 'شاي و قهوة مثلجة':
      return {
        text: 'text-[#7C2D12]',
        bg: 'bg-orange-50',
        border: 'border-orange-200/80',
        icon: 'coffee',
      };
    case 'عصائر بودرة':
      return {
        text: 'text-[#7E22CE]',
        bg: 'bg-purple-50',
        border: 'border-purple-200/80',
      };
    default:
      return {
        text: 'text-[#13202C]',
        bg: 'bg-slate-100',
        border: 'border-slate-200',
      };
  }
}

interface SanadColdDrinkCardProps {
  product: Product;
  paymentMethod: PaymentMethod;
  isWishlisted: boolean;
  onViewDetails: (product: Product, selectedWeightKg?: number) => void;
  onQuickAdd: (product: Product, selectedWeightKg?: number) => void;
  onToggleWishlist: (product: Product) => void;
}

const SanadColdDrinkCard = memo(function SanadColdDrinkCard({
  product,
  paymentMethod,
  isWishlisted,
  onViewDetails,
  onQuickAdd,
  onToggleWishlist,
}: SanadColdDrinkCardProps) {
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

  const subStyle = getColdSubStyle(product.menuCategory);

  const handleAdd = () => {
    onQuickAdd(product);
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 950);
  };

  return (
    <article
      className={`group relative flex flex-col rounded-2xl border bg-white overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_14px_30px_-14px_rgba(14,30,45,0.22)] ${
        discountPct > 0
          ? 'border-teal-300/90 hover:border-teal-500/80'
          : 'border-slate-200/85 hover:border-sky-300/90'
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

        {/* Sanad Offer Badge (Distinct teal-emerald styling, never source-app orange bar) */}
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
            className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-bold truncate max-w-[68%] ${subStyle.bg} ${subStyle.text} ${subStyle.border}`}
          >
            {subStyle.icon === 'energy' && <Zap className="w-2.5 h-2.5 shrink-0" />}
            {subStyle.icon === 'coffee' && <Coffee className="w-2.5 h-2.5 shrink-0" />}
            {subStyle.icon === 'soda' && <CupSoda className="w-2.5 h-2.5 shrink-0" />}
            <span className="truncate">{product.menuCategory || 'مشروبات باردة'}</span>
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
          <h3 className="text-[13px] sm:text-sm font-bold text-[#13202C] leading-snug line-clamp-2 min-h-[2.45rem] group-hover:text-[#0C4A6E] transition-colors">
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

export function ColdDrinksMarketView({
  products,
  paymentMethod,
  wishlistIdSet,
  onViewDetails,
  onQuickAdd,
  onToggleWishlist,
  onBackHome,
}: ColdDrinksMarketViewProps) {
  const [activeSub, setActiveSub] = useState<SubFilterId>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<ColdSort>('featured');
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
      : COLD_DRINKS_SUBSECTIONS.find((s) => s.id === activeSub) || null;

  return (
    <section className="space-y-6 pb-8">
      {/* Sanad Chilled Beverage Banner — Distinct Deep Ocean-Navy & Frost Identity */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-l from-[#0E1E2D] via-[#13354F] to-[#0B556D] text-white shadow-[0_20px_44px_-22px_rgba(14,30,45,0.5)]">
        {/* Subtle Decorative Glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -left-24 w-72 h-72 rounded-full bg-cyan-400/15 blur-3xl"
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
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-400/15 border border-cyan-300/25 px-3 py-1.5 text-[11px] font-bold text-cyan-100">
                <Droplets className="w-3.5 h-3.5 text-cyan-300" />
                <span>بقالة سند · توصيل مبرد وسريع</span>
              </span>
            </div>

            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                مشروبات باردة
              </h1>
              <p className="text-xs sm:text-sm text-sky-100/85 mt-1.5 leading-relaxed">
                أكبر تشكيلة من المشروبات الغازية، مشروبات الشعير، مشروبات الطاقة والرياضة،
                العصائر المعلبة، القهوة والشاي المثلج، والعصائر البودرة بأسعارها الأصلية.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1 text-xs">
              <div className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 border border-white/15 px-3 py-1.5">
                <CupSoda className="w-3.5 h-3.5 text-cyan-300" />
                <span className="font-mono-nums font-bold text-white">{products.length}</span>
                <span className="text-sky-100/80">منتج</span>
              </div>
              <div className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 border border-white/15 px-3 py-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                <span className="font-mono-nums font-bold text-white">
                  {COLD_DRINKS_SUBSECTIONS.length}
                </span>
                <span className="text-sky-100/80">أقسام فرعية</span>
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

          {/* Crisp Framed Category Cover Preview */}
          <div className="hidden sm:block shrink-0 w-full lg:w-80">
            <div className="overflow-hidden rounded-2xl border border-white/20 bg-black/30 shadow-lg">
              <img
                src="/assets/cold_drinks/category-cover.webp"
                alt="مشروبات باردة"
                className="w-full h-36 lg:h-40 object-cover"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Visual Subsection Strip — Clean Pure-White Product Cutout Thumbnails */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm sm:text-base font-extrabold text-[#13202C]">
            تصفح حسب النوع
          </h2>
          {activeSub !== 'all' && (
            <button
              type="button"
              onClick={() => setActiveSub('all')}
              className="text-xs font-bold text-[#0C4A6E] hover:text-[#C86D24] transition-colors cursor-pointer"
            >
              عرض كل المشروبات ({products.length})
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
          {/* All Cold Drinks Card */}
          <button
            type="button"
            onClick={() => setActiveSub('all')}
            className={`group flex flex-col items-center text-center rounded-2xl border p-2.5 transition-all cursor-pointer ${
              activeSub === 'all'
                ? 'bg-[#13202C] border-[#13202C] text-white shadow-md'
                : 'bg-white border-slate-200/90 text-[#13202C] hover:border-sky-300 hover:shadow-sm'
            }`}
          >
            <div
              className={`w-14 h-14 rounded-xl flex items-center justify-center mb-2 transition-colors ${
                activeSub === 'all'
                  ? 'bg-white/15 text-cyan-200'
                  : 'bg-sky-50 text-[#0C4A6E] group-hover:bg-sky-100'
              }`}
            >
              <CupSoda className="w-7 h-7" />
            </div>
            <span className="text-xs font-extrabold leading-tight">الكل</span>
            <span
              className={`text-[10px] font-mono-nums mt-0.5 ${
                activeSub === 'all' ? 'text-cyan-200' : 'text-slate-500'
              }`}
            >
              {products.length} منتج
            </span>
          </button>

          {/* 6 Cold Drink Subsections */}
          {COLD_DRINKS_SUBSECTIONS.map((sub) => {
            const isActive = activeSub === sub.id;
            const count = subsectionCounts[sub.id] || 0;
            return (
              <button
                key={sub.id}
                type="button"
                onClick={() => setActiveSub(sub.id)}
                className={`group flex flex-col items-center text-center rounded-2xl border p-2.5 transition-all cursor-pointer ${
                  isActive
                    ? 'bg-[#13202C] border-[#13202C] text-white shadow-md ring-2 ring-cyan-400/40'
                    : 'bg-white border-slate-200/90 text-[#13202C] hover:border-sky-300 hover:shadow-sm'
                }`}
              >
                <div className="w-14 h-14 rounded-xl bg-white border border-slate-100 p-1.5 mb-2 flex items-center justify-center overflow-hidden shadow-2xs">
                  <img
                    src={sub.imageUrl}
                    alt={sub.label}
                    loading="lazy"
                    className="w-full h-full object-contain transition-transform duration-200 group-hover:scale-105"
                  />
                </div>
                <span className="text-[11px] sm:text-xs font-extrabold leading-tight line-clamp-1">
                  {sub.label}
                </span>
                <span
                  className={`text-[10px] font-mono-nums mt-0.5 ${
                    isActive ? 'text-cyan-200' : 'text-slate-500'
                  }`}
                >
                  {count} منتج
                </span>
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
            placeholder="ابحث باسم المشروب أو الماركة (كوكاكولا، جهينة، ريد بول، نسكافيه، تانج...)"
            className="w-full rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white pr-10 pl-9 py-2.5 text-xs sm:text-sm text-[#13202C] placeholder:text-slate-400 focus:outline-none focus:border-[#0C4A6E] focus:ring-2 focus:ring-sky-500/15 transition-all"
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
            onChange={(e) => setSortBy(e.target.value as ColdSort)}
            aria-label="ترتيب المشروبات"
            className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs font-bold text-[#13202C] focus:outline-none focus:border-[#0C4A6E] cursor-pointer"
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
            {activeSubMeta ? activeSubMeta.label : 'جميع المشروبات الباردة'}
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
            <SanadColdDrinkCard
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
          <div className="w-12 h-12 mx-auto rounded-2xl bg-sky-50 text-[#0C4A6E] flex items-center justify-center">
            <CupSoda className="w-6 h-6" />
          </div>
          <h3 className="text-base font-extrabold text-[#13202C]">
            لا توجد مشروبات مطابقة لبحثك
          </h3>
          <p className="text-xs text-slate-500">
            جرّب مسح نص البحث أو عرض جميع أقسام المشروبات الباردة.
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
