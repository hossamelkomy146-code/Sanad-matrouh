import { memo, useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  Droplet,
  Droplets,
  GlassWater,
  Heart,
  Package,
  Plus,
  Search,
  Sparkles,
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
  WATER_SUBSECTIONS,
  WaterSubSection,
} from '../data/waterProducts';

interface WaterMarketViewProps {
  products: Product[];
  paymentMethod: PaymentMethod;
  wishlistIdSet: Set<string>;
  ratingsMap: Record<string, ProductRatingSummary>;
  onViewDetails: (product: Product, selectedWeightKg?: number) => void;
  onQuickAdd: (product: Product, selectedWeightKg?: number) => void;
  onToggleWishlist: (product: Product) => void;
  onBackHome: () => void;
}

type SubFilterId = 'all' | WaterSubSection;
type WaterSort = 'featured' | 'price_asc' | 'price_desc';

function getWaterSubStyle(sub?: string): {
  text: string;
  bg: string;
  border: string;
  icon: 'droplet' | 'gallons';
} {
  if (sub === 'جالونات المياه') {
    return {
      text: 'text-[#0369A1]',
      bg: 'bg-sky-50',
      border: 'border-sky-200/90',
      icon: 'gallons',
    };
  }
  return {
    text: 'text-[#0284C7]',
    bg: 'bg-cyan-50',
    border: 'border-cyan-200/90',
    icon: 'droplet',
  };
}

interface SanadWaterCardProps {
  product: Product;
  paymentMethod: PaymentMethod;
  isWishlisted: boolean;
  onViewDetails: (product: Product, selectedWeightKg?: number) => void;
  onQuickAdd: (product: Product, selectedWeightKg?: number) => void;
  onToggleWishlist: (product: Product) => void;
}

const SanadWaterCard = memo(function SanadWaterCard({
  product,
  paymentMethod,
  isWishlisted,
  onViewDetails,
  onQuickAdd,
  onToggleWishlist,
}: SanadWaterCardProps) {
  const [imgError, setImgError] = useState(false);
  const [justAdded, setJustAdded] = useState(false);

  const finalPrice = calculateWeightedUnitPrice(product.basePrice, paymentMethod, 1);
  const monthlyInstallment =
    paymentMethod === 'installment3'
      ? calculateMonthlyAmount(finalPrice, paymentMethod)
      : 0;

  const subStyle = getWaterSubStyle(product.menuCategory);

  const handleAdd = () => {
    onQuickAdd(product);
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 950);
  };

  return (
    <article className="group relative flex flex-col rounded-2xl border border-sky-100/95 bg-white overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:border-sky-300 hover:shadow-[0_14px_30px_-14px_rgba(11,30,54,0.22)]">
      {/* Pure White Product Stage (Strict #FFFFFF, zero tint/overlay on product photo) */}
      <div className="relative aspect-square w-full bg-white overflow-hidden border-b border-sky-50">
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
              : 'bg-white/95 border-sky-100 text-slate-500 hover:text-rose-500 hover:border-rose-200'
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
            className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-bold truncate max-w-[60%] ${subStyle.bg} ${subStyle.text} ${subStyle.border}`}
          >
            {subStyle.icon === 'gallons' ? (
              <Droplets className="w-2.5 h-2.5 shrink-0" />
            ) : (
              <Droplet className="w-2.5 h-2.5 shrink-0" />
            )}
            <span className="truncate">{product.menuCategory || 'المياه'}</span>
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
          <h3 className="text-[13px] sm:text-sm font-bold text-[#0B1E36] leading-snug line-clamp-2 min-h-[2.45rem] group-hover:text-[#0284C7] transition-colors">
            {product.name}
          </h3>
        </button>

        {/* Price & Sanad CTA Footer */}
        <div className="mt-auto pt-2 border-t border-slate-100 flex items-end justify-between gap-2">
          <div className="min-w-0">
            <div className="font-mono-nums text-[15px] sm:text-base font-extrabold text-[#0B1E36] leading-tight">
              {formatEGP(finalPrice)}
            </div>
            {paymentMethod === 'installment3' && monthlyInstallment > 0 && (
              <div className="text-[10px] font-semibold text-[#0284C7] mt-0.5 truncate">
                {formatEGP(monthlyInstallment)} / شهر
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handleAdd}
            className={`shrink-0 inline-flex items-center justify-center gap-1 rounded-xl px-3 py-2 text-xs font-bold transition-all cursor-pointer shadow-xs ${
              justAdded
                ? 'bg-[#0284C7] text-white'
                : 'bg-[#0B1E36] text-white hover:bg-[#0284C7] active:scale-95'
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

export function WaterMarketView({
  products,
  paymentMethod,
  wishlistIdSet,
  onViewDetails,
  onQuickAdd,
  onToggleWishlist,
  onBackHome,
}: WaterMarketViewProps) {
  const [activeSub, setActiveSub] = useState<SubFilterId>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<WaterSort>('featured');

  const subsectionCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const p of products) {
      const key = p.menuCategory || '';
      counts[key] = (counts[key] || 0) + 1;
    }
    return counts;
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = products.filter((p) => {
      if (activeSub !== 'all' && p.menuCategory !== activeSub) return false;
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
    return list;
  }, [products, activeSub, searchQuery, sortBy]);

  const activeSubMeta =
    activeSub === 'all'
      ? null
      : WATER_SUBSECTIONS.find((s) => s.id === activeSub) || null;

  return (
    <section className="space-y-6 pb-8">
      {/* Sanad Glacial Sapphire & Crystal Spring Header Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-l from-[#0B1E36] via-[#0F3557] to-[#0E648C] text-white shadow-[0_20px_44px_-22px_rgba(11,30,54,0.55)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -left-24 w-72 h-72 rounded-full bg-sky-300/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 right-1/3 w-72 h-72 rounded-full bg-cyan-300/15 blur-3xl"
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
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-sky-300/15 border border-sky-200/30 px-3 py-1.5 text-[11px] font-bold text-sky-100">
                <GlassWater className="w-3.5 h-3.5 text-sky-200" />
                <span>بقالة سند · مياه معدنية نقية وجالونات</span>
              </span>
            </div>

            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                المياه
              </h1>
              <p className="text-xs sm:text-sm text-sky-100/90 mt-1.5 leading-relaxed">
                مياه طبيعية نقية من نستله بيور لايف، حياة، ايفانو واكوافينا — زجاجات فردية
                وكراتين عائلية وجالونات 18.9 لتر للمنازل والمكاتب بأسعارها الأصلية.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1 text-xs">
              <div className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 border border-white/15 px-3 py-1.5">
                <Droplets className="w-3.5 h-3.5 text-sky-300" />
                <span className="font-mono-nums font-bold text-white">{products.length}</span>
                <span className="text-sky-100/85">منتج</span>
              </div>
              <div className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 border border-white/15 px-3 py-1.5">
                <Sparkles className="w-3.5 h-3.5 text-cyan-200" />
                <span className="font-mono-nums font-bold text-white">
                  {WATER_SUBSECTIONS.length}
                </span>
                <span className="text-sky-100/85">تصنيفات</span>
              </div>
            </div>
          </div>

          {/* Crisp Framed Showcase Cover */}
          <div className="hidden sm:block shrink-0 w-full lg:w-80">
            <div className="overflow-hidden rounded-2xl border border-white/25 bg-white shadow-lg">
              <img
                src="/assets/water/category-cover.webp"
                alt="المياه"
                className="w-full h-36 lg:h-40 object-cover bg-white"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Visual Sub-Filter Strip — Pure-White Cutout Thumbnails */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm sm:text-base font-extrabold text-[#0B1E36]">
            تصفح حسب النوع
          </h2>
          {activeSub !== 'all' && (
            <button
              type="button"
              onClick={() => setActiveSub('all')}
              className="text-xs font-bold text-[#0284C7] hover:text-[#0B1E36] transition-colors cursor-pointer"
            >
              عرض كل المنتجات ({products.length})
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {/* All Water Card */}
          <button
            type="button"
            onClick={() => setActiveSub('all')}
            className={`group flex items-center gap-3 text-right rounded-2xl border p-3 transition-all cursor-pointer ${
              activeSub === 'all'
                ? 'bg-[#0B1E36] border-[#0B1E36] text-white shadow-md'
                : 'bg-white border-sky-100 text-[#0B1E36] hover:border-sky-300 hover:shadow-sm'
            }`}
          >
            <div
              className={`w-14 h-14 shrink-0 rounded-xl flex items-center justify-center transition-colors ${
                activeSub === 'all'
                  ? 'bg-white/15 text-sky-200'
                  : 'bg-sky-50 text-[#0284C7] group-hover:bg-sky-100'
              }`}
            >
              <Droplets className="w-7 h-7" />
            </div>
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-extrabold leading-tight">الكل</div>
              <div
                className={`text-[11px] font-mono-nums mt-0.5 ${
                  activeSub === 'all' ? 'text-sky-200' : 'text-slate-500'
                }`}
              >
                {products.length} منتج
              </div>
            </div>
          </button>

          {WATER_SUBSECTIONS.map((sub) => {
            const isActive = activeSub === sub.id;
            const count = subsectionCounts[sub.id] || 0;
            return (
              <button
                key={sub.id}
                type="button"
                onClick={() => setActiveSub(sub.id)}
                className={`group flex items-center gap-3 text-right rounded-2xl border p-3 transition-all cursor-pointer ${
                  isActive
                    ? 'bg-[#0B1E36] border-[#0B1E36] text-white shadow-md ring-2 ring-sky-400/50'
                    : 'bg-white border-sky-100 text-[#0B1E36] hover:border-sky-300 hover:shadow-sm'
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

      {/* Sanad Search & Sort Bar */}
      <div className="rounded-2xl border border-sky-100/90 bg-white p-3 sm:p-4 shadow-2xs flex flex-col md:flex-row items-stretch md:items-center gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ابحث بالاسم أو الماركة (نستله، حياة، ايفانو، اكوافينا، جالون، كرتونة...)"
            className="w-full rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white pr-10 pl-9 py-2.5 text-xs sm:text-sm text-[#0B1E36] placeholder:text-slate-400 focus:outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-sky-500/15 transition-all"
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

        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as WaterSort)}
          aria-label="ترتيب منتجات المياه"
          className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs font-bold text-[#0B1E36] focus:outline-none focus:border-[#0284C7] cursor-pointer"
        >
          <option value="featured">الترتيب الافتراضي</option>
          <option value="price_asc">السعر: من الأقل للأعلى</option>
          <option value="price_desc">السعر: من الأعلى للأقل</option>
        </select>
      </div>

      {/* Active Subsection Heading & Result Summary */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <div>
          <h2 className="text-base sm:text-lg font-extrabold text-[#0B1E36]">
            {activeSubMeta ? activeSubMeta.label : 'جميع منتجات المياه'}
          </h2>
          {activeSubMeta && (
            <p className="text-xs text-slate-500 mt-0.5">{activeSubMeta.tagline}</p>
          )}
        </div>
        <div className="text-xs font-semibold text-slate-500">
          عرض{' '}
          <span className="font-mono-nums font-extrabold text-[#0B1E36]">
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
            <SanadWaterCard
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
        <div className="rounded-3xl border border-sky-100 bg-white p-10 text-center space-y-3">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-sky-50 text-[#0284C7] flex items-center justify-center">
            <Droplets className="w-6 h-6" />
          </div>
          <h3 className="text-base font-extrabold text-[#0B1E36]">
            لا توجد منتجات مطابقة لبحثك
          </h3>
          <p className="text-xs text-slate-500">
            جرّب مسح نص البحث أو عرض جميع أصناف المياه.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setActiveSub('all');
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B1E36] hover:bg-[#0284C7] text-white px-4 py-2 text-xs font-bold transition-colors cursor-pointer"
          >
            إعادة ضبط التصفية
          </button>
        </div>
      )}
    </section>
  );
}
