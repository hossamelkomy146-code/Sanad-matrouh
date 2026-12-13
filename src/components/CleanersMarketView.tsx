import { memo, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  Droplets,
  Heart,
  Package,
  Plus,
  Search,
  ShieldCheck,
  Shirt,
  Sparkles,
  SprayCan,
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
  CLEANERS_SUBSECTIONS,
  CleanersSubSection,
} from '../data/cleanersProducts';

interface CleanersMarketViewProps {
  products: Product[];
  paymentMethod: PaymentMethod;
  wishlistIdSet: Set<string>;
  ratingsMap: Record<string, ProductRatingSummary>;
  onViewDetails: (product: Product, selectedWeightKg?: number) => void;
  onQuickAdd: (product: Product, selectedWeightKg?: number) => void;
  onToggleWishlist: (product: Product) => void;
  onBackHome: () => void;
}

type SubFilterId = 'all' | CleanersSubSection;
type CleanersSort = 'featured' | 'price_asc' | 'price_desc' | 'offers_first';

const PAGE_BATCH_SIZE = 60;

function getCleanersSubStyle(sub?: string): {
  text: string;
  bg: string;
  border: string;
  icon: 'shirt' | 'droplets' | 'waves' | 'spray' | 'shield';
} {
  switch (sub) {
    case 'منظفات ملابس':
      return {
        text: 'text-[#1E3A8A]',
        bg: 'bg-indigo-50',
        border: 'border-indigo-200/85',
        icon: 'shirt',
      };
    case 'مزيلات البقع':
      return {
        text: 'text-[#86198F]',
        bg: 'bg-fuchsia-50',
        border: 'border-fuchsia-200/85',
        icon: 'droplets',
      };
    case 'صابون الأطباق والأقراص':
      return {
        text: 'text-[#047857]',
        bg: 'bg-emerald-50',
        border: 'border-emerald-200/85',
        icon: 'waves',
      };
    case 'العناية بالمطبخ':
      return {
        text: 'text-[#0F766E]',
        bg: 'bg-teal-50',
        border: 'border-teal-200/85',
        icon: 'spray',
      };
    case 'مبيدات حشرية':
      return {
        text: 'text-[#92400E]',
        bg: 'bg-amber-50',
        border: 'border-amber-200/85',
        icon: 'shield',
      };
    default:
      return {
        text: 'text-[#0F1D2E]',
        bg: 'bg-slate-100',
        border: 'border-slate-200',
        icon: 'spray',
      };
  }
}

interface SanadCleanerCardProps {
  product: Product;
  paymentMethod: PaymentMethod;
  isWishlisted: boolean;
  onViewDetails: (product: Product, selectedWeightKg?: number) => void;
  onQuickAdd: (product: Product, selectedWeightKg?: number) => void;
  onToggleWishlist: (product: Product) => void;
}

const SanadCleanerCard = memo(function SanadCleanerCard({
  product,
  paymentMethod,
  isWishlisted,
  onViewDetails,
  onQuickAdd,
  onToggleWishlist,
}: SanadCleanerCardProps) {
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

  const subStyle = getCleanersSubStyle(product.menuCategory);

  const handleAdd = () => {
    onQuickAdd(product);
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 950);
  };

  return (
    <article
      className={`group relative flex flex-col rounded-2xl border bg-white overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_14px_30px_-14px_rgba(15,29,46,0.22)] ${
        discountPct > 0
          ? 'border-emerald-300/90 hover:border-[#047857]'
          : 'border-slate-200/85 hover:border-teal-300/90'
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

        {/* Distinct Sanad Fresh-Emerald Savings Badge */}
        {discountPct > 0 && (
          <div className="absolute top-2 right-2 pointer-events-none">
            <span className="inline-flex items-center gap-1 rounded-lg bg-[#047857] px-2 py-0.5 text-[10px] font-bold text-white shadow-sm">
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
            {subStyle.icon === 'shirt' && <Shirt className="w-2.5 h-2.5 shrink-0" />}
            {subStyle.icon === 'droplets' && <Droplets className="w-2.5 h-2.5 shrink-0" />}
            {subStyle.icon === 'waves' && <Waves className="w-2.5 h-2.5 shrink-0" />}
            {subStyle.icon === 'spray' && <SprayCan className="w-2.5 h-2.5 shrink-0" />}
            {subStyle.icon === 'shield' && <ShieldCheck className="w-2.5 h-2.5 shrink-0" />}
            <span className="truncate">{product.menuCategory || 'منظفات'}</span>
          </span>
          {product.unitLabel && (
            <span className="text-[10px] font-semibold text-slate-600 bg-slate-50 border border-slate-200/80 rounded-md px-1.5 py-0.5 shrink-0">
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
          <h3 className="text-[13px] sm:text-sm font-bold text-[#0F1D2E] leading-snug line-clamp-2 min-h-[2.45rem] group-hover:text-[#047857] transition-colors">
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
            <div className="font-mono-nums text-[15px] sm:text-base font-extrabold text-[#0F1D2E] leading-tight">
              {formatEGP(finalPrice)}
            </div>
            {paymentMethod === 'installment3' && monthlyInstallment > 0 && (
              <div className="text-[10px] font-semibold text-[#047857] mt-0.5 truncate">
                {formatEGP(monthlyInstallment)} / شهر
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handleAdd}
            className={`shrink-0 inline-flex items-center justify-center gap-1 rounded-xl px-3 py-2 text-xs font-bold transition-all cursor-pointer shadow-xs ${
              justAdded
                ? 'bg-[#047857] text-white'
                : 'bg-[#0F1D2E] text-white hover:bg-[#047857] active:scale-95'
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

export function CleanersMarketView({
  products,
  paymentMethod,
  wishlistIdSet,
  onViewDetails,
  onQuickAdd,
  onToggleWishlist,
  onBackHome,
}: CleanersMarketViewProps) {
  const [activeSub, setActiveSub] = useState<SubFilterId>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<CleanersSort>('featured');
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
      : CLEANERS_SUBSECTIONS.find((s) => s.id === activeSub) || null;

  return (
    <section className="space-y-6 pb-8">
      {/* Sanad Fresh Hygiene Deep-Indigo & Emerald-Mint Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-l from-[#0F1D2E] via-[#123344] to-[#0B5D51] text-white shadow-[0_20px_44px_-22px_rgba(15,29,46,0.58)]">
        {/* Sparkling Home-Care Ambient Glows */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -left-24 w-72 h-72 rounded-full bg-emerald-300/18 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 right-1/3 w-72 h-72 rounded-full bg-sky-300/14 blur-3xl"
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
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-400/15 border border-emerald-300/30 px-3 py-1.5 text-[11px] font-bold text-emerald-100">
                <Sparkles className="w-3.5 h-3.5 text-emerald-300" />
                <span>بقالة سند · النظافة المنزلية والعناية اليومية</span>
              </span>
            </div>

            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                منظفات
              </h1>
              <p className="text-xs sm:text-sm text-teal-50/85 mt-1.5 leading-relaxed">
                تشكيلة شاملة للعناية بالبيت والملابس والمطبخ: مساحيق وجل الغسيل، مزيلات البقع
                والمبيضات، سوائل وأقراص غسالات الأطباق، مزيلات الدهون والمبيدات الحشرية بأسعارها الأصلية.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1 text-xs">
              <div className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 border border-white/15 px-3 py-1.5">
                <SprayCan className="w-3.5 h-3.5 text-emerald-300" />
                <span className="font-mono-nums font-bold text-white">{products.length}</span>
                <span className="text-teal-100/85">منتج</span>
              </div>
              <div className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 border border-white/15 px-3 py-1.5">
                <Sparkles className="w-3.5 h-3.5 text-sky-300" />
                <span className="font-mono-nums font-bold text-white">
                  {CLEANERS_SUBSECTIONS.length}
                </span>
                <span className="text-teal-100/85">أقسام نظافة</span>
              </div>
              {totalOffers > 0 && (
                <button
                  type="button"
                  onClick={() => setOffersOnly((prev) => !prev)}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 font-bold transition-all cursor-pointer ${
                    offersOnly
                      ? 'bg-[#047857] border-emerald-300/60 text-white shadow-sm'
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

          {/* Crisp Framed Cleaners Cover Showcase */}
          <div className="hidden sm:block shrink-0 w-full lg:w-80">
            <div className="overflow-hidden rounded-2xl border border-white/25 bg-white shadow-lg">
              <img
                src="/assets/cleaners/category-cover.webp"
                alt="منظفات"
                className="w-full h-36 lg:h-40 object-cover bg-white"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Visual Sub-Filter Strip — 5+1 Pure-White Cutout Thumbnails */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm sm:text-base font-extrabold text-[#0F1D2E]">
            تصفح حسب القسم الفرعي
          </h2>
          {activeSub !== 'all' && (
            <button
              type="button"
              onClick={() => setActiveSub('all')}
              className="text-xs font-bold text-[#047857] hover:text-[#0F1D2E] transition-colors cursor-pointer"
            >
              عرض كل المنتجات ({products.length})
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 sm:gap-3">
          {/* All Cleaners Card */}
          <button
            type="button"
            onClick={() => setActiveSub('all')}
            className={`group flex items-center gap-2.5 text-right rounded-2xl border p-2.5 sm:p-3 transition-all cursor-pointer ${
              activeSub === 'all'
                ? 'bg-[#0F1D2E] border-[#0F1D2E] text-white shadow-md'
                : 'bg-white border-slate-200/90 text-[#0F1D2E] hover:border-emerald-300 hover:shadow-sm'
            }`}
          >
            <div
              className={`w-12 h-12 sm:w-14 sm:h-14 shrink-0 rounded-xl flex items-center justify-center transition-colors ${
                activeSub === 'all'
                  ? 'bg-white/15 text-emerald-200'
                  : 'bg-emerald-50 text-[#047857] group-hover:bg-emerald-100'
              }`}
            >
              <Sparkles className="w-6 h-6 sm:w-7 sm:h-7" />
            </div>
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-extrabold leading-tight">الكل</div>
              <div
                className={`text-[11px] font-mono-nums mt-0.5 ${
                  activeSub === 'all' ? 'text-emerald-200' : 'text-slate-500'
                }`}
              >
                {products.length} منتج
              </div>
            </div>
          </button>

          {/* 5 Curated Cleaners Subsections */}
          {CLEANERS_SUBSECTIONS.map((sub) => {
            const isActive = activeSub === sub.id;
            const count = subsectionCounts[sub.id] || 0;
            return (
              <button
                key={sub.id}
                type="button"
                onClick={() => setActiveSub(sub.id)}
                className={`group flex items-center gap-2.5 text-right rounded-2xl border p-2.5 sm:p-3 transition-all cursor-pointer ${
                  isActive
                    ? 'bg-[#0F1D2E] border-[#0F1D2E] text-white shadow-md ring-2 ring-emerald-400/50'
                    : 'bg-white border-slate-200/90 text-[#0F1D2E] hover:border-emerald-300 hover:shadow-sm'
                }`}
              >
                <div className="w-12 h-12 sm:w-14 sm:h-14 shrink-0 rounded-xl bg-white border border-slate-100 p-1 flex items-center justify-center overflow-hidden shadow-2xs">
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
                      isActive ? 'text-emerald-200' : 'text-slate-500'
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
            placeholder="ابحث بالاسم أو الماركة (برسيل، أريال، تايد، أوكسي، فانيش، كلوركس، فيري، بريل، فينش، ريد...)"
            className="w-full rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white pr-10 pl-9 py-2.5 text-xs sm:text-sm text-[#0F1D2E] placeholder:text-slate-400 focus:outline-none focus:border-[#047857] focus:ring-2 focus:ring-emerald-500/15 transition-all"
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
                  ? 'bg-[#047857] border-[#047857] text-white shadow-xs'
                  : 'bg-white border-slate-200 text-slate-700 hover:border-emerald-300 hover:text-[#047857]'
              }`}
            >
              <Tag className="w-3.5 h-3.5" />
              <span>العروض فقط ({totalOffers})</span>
            </button>
          )}

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as CleanersSort)}
            aria-label="ترتيب المنظفات"
            className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs font-bold text-[#0F1D2E] focus:outline-none focus:border-[#047857] cursor-pointer"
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
          <h2 className="text-base sm:text-lg font-extrabold text-[#0F1D2E]">
            {activeSubMeta ? activeSubMeta.label : 'جميع منتجات المنظفات'}
          </h2>
          {activeSubMeta && (
            <p className="text-xs text-slate-500 mt-0.5">{activeSubMeta.tagline}</p>
          )}
        </div>
        <div className="text-xs font-semibold text-slate-500">
          عرض{' '}
          <span className="font-mono-nums font-extrabold text-[#0F1D2E]">
            {visibleProducts.length}
          </span>{' '}
          من{' '}
          <span className="font-mono-nums font-bold text-slate-700">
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
              <SanadCleanerCard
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
                className="inline-flex items-center gap-2 rounded-2xl bg-[#0F1D2E] hover:bg-[#047857] text-white px-6 py-3 text-xs sm:text-sm font-bold shadow-sm transition-colors cursor-pointer"
              >
                <span>عرض {Math.min(PAGE_BATCH_SIZE, remainingCount)} منتج إضافي</span>
                <span className="font-mono-nums text-emerald-200">({remainingCount} متبقي)</span>
              </button>
              <button
                type="button"
                onClick={() => setVisibleCount(filteredProducts.length)}
                className="inline-flex items-center gap-1.5 rounded-2xl border border-slate-300 bg-white hover:border-[#047857] hover:text-[#047857] text-[#0F1D2E] px-4 py-3 text-xs sm:text-sm font-bold transition-colors cursor-pointer"
              >
                عرض الكل ({filteredProducts.length})
              </button>
            </div>
          )}
        </>
      ) : (
        <div className="rounded-3xl border border-slate-200/90 bg-white p-10 text-center space-y-3">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-emerald-50 text-[#047857] flex items-center justify-center">
            <Sparkles className="w-6 h-6" />
          </div>
          <h3 className="text-base font-extrabold text-[#0F1D2E]">
            لا توجد منتجات مطابقة لبحثك
          </h3>
          <p className="text-xs text-slate-500">
            جرّب مسح نص البحث أو عرض جميع منتجات المنظفات.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setActiveSub('all');
              setOffersOnly(false);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F1D2E] hover:bg-[#047857] text-white px-4 py-2 text-xs font-bold transition-colors cursor-pointer"
          >
            إعادة ضبط التصفية
          </button>
        </div>
      )}
    </section>
  );
}
