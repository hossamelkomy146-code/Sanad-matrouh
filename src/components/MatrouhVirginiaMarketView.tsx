import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  Heart,
  MapPin,
  Minus,
  Plus,
  Scale,
  Search,
  ShoppingBag,
  SlidersHorizontal,
  Store,
  X,
} from 'lucide-react';
import { PaymentMethod, Product, ProductRatingSummary } from '../types';
import {
  calculateMonthlyAmount,
  calculateWeightedUnitPrice,
  formatEGP,
} from '../utils/pricing';
import {
  NASR_ROASTERY_META,
  NASR_ROASTERY_WEIGHT_OPTIONS,
  VIRGINIA_BRAND_META,
  VIRGINIA_SUBSECTIONS,
  VirginiaSubSection,
} from '../data/matrouhVirginiaProducts';

interface MatrouhVirginiaMarketViewProps {
  products: Product[];
  paymentMethod: PaymentMethod;
  wishlistIdSet: Set<string>;
  ratingsMap: Record<string, ProductRatingSummary>;
  initialBrand?: 'virginia' | 'nasr';
  onViewDetails: (product: Product, selectedWeightKg?: number) => void;
  onQuickAdd: (product: Product, selectedWeightKg?: number) => void;
  onToggleWishlist: (product: Product) => void;
  onBackHome: () => void;
}

type MatrouhBrandKey = 'virginia' | 'nasr';
type SortOption = 'featured' | 'available_first' | 'price_asc' | 'price_desc' | 'name';

const PAGE_BATCH_SIZE = 48;

export const MatrouhVirginiaMarketView: React.FC<MatrouhVirginiaMarketViewProps> = ({
  products,
  paymentMethod,
  wishlistIdSet,
  initialBrand = 'virginia',
  onViewDetails,
  onQuickAdd,
  onToggleWishlist,
  onBackHome,
}) => {
  const [activeBrand, setActiveBrand] = useState<MatrouhBrandKey>(initialBrand);
  const [activeSub, setActiveSub] = useState<'all' | VirginiaSubSection>('زيت زيتون');
  const [searchQuery, setSearchQuery] = useState('');
  const [availableOnly, setAvailableOnly] = useState(false);
  const [sortBy, setSortBy] = useState<SortOption>('featured');
  const [visibleCount, setVisibleCount] = useState(PAGE_BATCH_SIZE);
  const [qtyMap, setQtyMap] = useState<Record<string, number>>({});
  const [weightMap, setWeightMap] = useState<Record<string, number>>({});
  const [justAddedId, setJustAddedId] = useState<string | null>(null);
  const gridTopRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setActiveBrand(initialBrand);
  }, [initialBrand]);

  const virginiaProducts = useMemo(
    () =>
      products.filter(
        (p) =>
          p.menuCategory !== NASR_ROASTERY_META.menuCategory &&
          !p.id.startsWith('sanad_nasr_')
      ),
    [products]
  );

  const nasrProducts = useMemo(
    () =>
      products.filter(
        (p) =>
          p.menuCategory === NASR_ROASTERY_META.menuCategory ||
          p.id.startsWith('sanad_nasr_')
      ),
    [products]
  );

  const subCounts = useMemo(() => {
    const counts: Record<string, number> = { all: virginiaProducts.length };
    for (const p of virginiaProducts) {
      const key = p.menuCategory || '';
      counts[key] = (counts[key] || 0) + 1;
    }
    return counts;
  }, [virginiaProducts]);

  const virginiaAvailableCount = useMemo(
    () => virginiaProducts.filter((p) => p.stock > 0).length,
    [virginiaProducts]
  );

  const filteredVirginiaProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let list = virginiaProducts;
    if (activeSub !== 'all') {
      list = list.filter((p) => p.menuCategory === activeSub);
    }
    if (availableOnly) {
      list = list.filter((p) => p.stock > 0);
    }
    if (q) {
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (p.menuCategory || '').toLowerCase().includes(q) ||
          (p.unitLabel || '').toLowerCase().includes(q)
      );
    }
    if (sortBy === 'available_first') {
      return [...list].sort((a, b) => Number(b.stock > 0) - Number(a.stock > 0));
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
  }, [virginiaProducts, activeSub, availableOnly, searchQuery, sortBy]);

  const displayedVirginiaProducts = useMemo(
    () => filteredVirginiaProducts.slice(0, visibleCount),
    [filteredVirginiaProducts, visibleCount]
  );

  const activeSubMeta = useMemo(
    () => VIRGINIA_SUBSECTIONS.find((s) => s.id === activeSub) || null,
    [activeSub]
  );

  const otherSubSections = useMemo(
    () => VIRGINIA_SUBSECTIONS.filter((s) => s.id !== activeSub).slice(0, 6),
    [activeSub]
  );

  const handleSelectSub = (sub: 'all' | VirginiaSubSection, shouldScroll = false) => {
    setActiveSub(sub);
    setVisibleCount(PAGE_BATCH_SIZE);
    if (shouldScroll && gridTopRef.current) {
      gridTopRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const getQty = (id: string) => qtyMap[id] ?? 1;
  const getWeightKg = (id: string) => weightMap[id] ?? 1;

  const adjustQty = (e: React.MouseEvent, id: string, delta: number, maxStock: number) => {
    e.stopPropagation();
    setQtyMap((prev) => {
      const current = prev[id] ?? 1;
      const next = Math.max(1, Math.min(Math.max(1, maxStock), current + delta));
      return { ...prev, [id]: next };
    });
  };

  const handleAddVirginia = (e: React.MouseEvent, product: Product) => {
    e.stopPropagation();
    if (product.stock <= 0) return;
    const qty = getQty(product.id);
    for (let i = 0; i < qty; i += 1) {
      onQuickAdd(product);
    }
    setJustAddedId(product.id);
    window.setTimeout(() => {
      setJustAddedId((curr) => (curr === product.id ? null : curr));
    }, 1000);
  };

  const handleAddNasr = (e: React.MouseEvent, product: Product) => {
    e.stopPropagation();
    if (product.stock <= 0) return;
    const selectedKg = getWeightKg(product.id);
    onQuickAdd(product, selectedKg);
    setJustAddedId(product.id);
    window.setTimeout(() => {
      setJustAddedId((curr) => (curr === product.id ? null : curr));
    }, 1000);
  };

  const hasActiveFilters =
    availableOnly || searchQuery.trim().length > 0 || sortBy !== 'featured';

  return (
    <section
      dir="rtl"
      className="bg-[#FAFBF7] -mx-3 sm:-mx-6 px-3 sm:px-6 py-4 sm:py-6 rounded-2xl border border-[#DCE5C8] space-y-6"
    >
      {/* Top Department Breadcrumb & Matrouh Stores Switcher */}
      <div className="bg-white rounded-2xl border border-[#DFE7CE] overflow-hidden shadow-xs">
        <div className="px-4 sm:px-6 py-3.5 bg-[#F4F7ED] border-b border-[#E3EAD3] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBackHome}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#3A5218] hover:text-[#23330E] transition-colors cursor-pointer"
            >
              <ArrowRight className="w-4 h-4" />
              <span>العودة إلى التسوق</span>
            </button>
            <span className="text-slate-300" aria-hidden="true">
              /
            </span>
            <span className="text-xs font-extrabold text-[#1E2B11]">
              سوق منتجات مطروح
            </span>
          </div>

          <div className="flex items-center gap-3 text-xs text-[#4C6226]">
            <span className="font-bold">2 متاجر معتمدة من مطروح</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-nums font-bold">{products.length} منتج</span>
          </div>
        </div>

        {/* Matrouh Featured Brands Directory Bar (Virginia + Nasr Roastery) */}
        <div className="p-3.5 sm:p-5 bg-white border-b border-[#EDF2E2] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Store className="w-4 h-4 text-[#6E9423]" />
              <h2 className="font-display text-sm sm:text-base font-extrabold text-[#1E2B11]">
                متاجر سوق منتجات مطروح
              </h2>
            </div>
            <span className="text-[11px] text-slate-500">
              اختر المتجر لتصفح منتجاته الأصلية
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Virginia Brand Card Button */}
            <button
              type="button"
              onClick={() => setActiveBrand('virginia')}
              className={`flex items-center gap-3.5 p-3 rounded-2xl border-2 text-right transition-all cursor-pointer ${
                activeBrand === 'virginia'
                  ? 'bg-[#F5F9EC] border-[#6E9423] shadow-xs'
                  : 'bg-white border-slate-200 hover:border-[#A8C46A]'
              }`}
            >
              <div className="w-16 h-16 rounded-xl bg-white border border-[#E4ECD4] p-1.5 flex items-center justify-center shrink-0 overflow-hidden">
                <img
                  src={VIRGINIA_BRAND_META.logoUrl}
                  alt="فيرجينيا"
                  className="w-full h-full object-contain"
                />
              </div>
              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-sm sm:text-base font-extrabold text-[#1D2B10]">
                    فيرجينيا — Virginia
                  </span>
                  <span className="text-[11px] font-mono-nums font-bold text-[#5E8220]">
                    {virginiaProducts.length} منتج
                  </span>
                </div>
                <p className="text-xs text-slate-500 line-clamp-1">
                  زيت زيتون بكر، عسل، تمور، صابون طبيعي، زيتون مخلل وزيوت طبيعية
                </p>
              </div>
            </button>

            {/* Nasr Roastery Brand Card Button */}
            <button
              type="button"
              onClick={() => setActiveBrand('nasr')}
              className={`flex items-center gap-3.5 p-3 rounded-2xl border-2 text-right transition-all cursor-pointer ${
                activeBrand === 'nasr'
                  ? 'bg-[#FFF8EF] border-[#D96B1F] shadow-xs'
                  : 'bg-white border-slate-200 hover:border-[#E8A972]'
              }`}
            >
              <div className="w-16 h-16 rounded-xl bg-white border border-[#F2DFCA] p-1 flex items-center justify-center shrink-0 overflow-hidden">
                <img
                  src={NASR_ROASTERY_META.coverImage}
                  alt="محمصة نصر"
                  className="w-full h-full object-contain"
                />
              </div>
              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-sm sm:text-base font-extrabold text-[#2A1B10]">
                    محمصة نصر — مرسى مطروح
                  </span>
                  <span className="text-[11px] font-mono-nums font-bold text-[#C85A17]">
                    {nasrProducts.length} منتجات بالوزن
                  </span>
                </div>
                <p className="text-xs text-slate-500 line-clamp-1">
                  لب أبيض، لب سوبر، لب سوري، سوداني وحمص · ربع / نصف / كيلو
                </p>
              </div>
            </button>
          </div>
        </div>

        {/* Active Brand Hero Header */}
        {activeBrand === 'virginia' ? (
          <>
            <div className="px-4 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white">
              <div className="flex items-center gap-4">
                <div className="w-24 sm:w-28 h-14 bg-white rounded-xl border border-[#E4ECD4] flex items-center justify-center p-1.5 shrink-0">
                  <img
                    src={VIRGINIA_BRAND_META.logoUrl}
                    alt="فيرجينيا - منتجات مطروح"
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="space-y-1 min-w-0">
                  <h1 className="font-display text-xl sm:text-2xl font-extrabold text-[#1D2B10]">
                    متجر فيرجينيا — سوق منتجات مطروح
                  </h1>
                  <p className="text-xs sm:text-sm text-[#566643]">
                    {VIRGINIA_BRAND_META.tagline}
                  </p>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500 pt-0.5">
                    {VIRGINIA_BRAND_META.branches.map((branch) => (
                      <span key={branch} className="inline-flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-[#6E9423] shrink-0" />
                        <span>{branch}</span>
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleSelectSub('all', false)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition-colors cursor-pointer ${
                    activeSub === 'all'
                      ? 'bg-[#6E9423] text-white'
                      : 'bg-[#F2F6E9] text-[#354E14] hover:bg-[#E7EFD7]'
                  }`}
                >
                  عرض كل منتجات فيرجينيا ({virginiaProducts.length})
                </button>
              </div>
            </div>

            <div className="w-full bg-white border-t border-[#EDF2E2]">
              <img
                src={VIRGINIA_BRAND_META.heroBannerUrl}
                alt="فيرجينيا جودة تستحقها - منتجات مطروح الأصلية"
                className="w-full max-h-[260px] sm:max-h-[340px] object-cover object-center"
              />
            </div>
          </>
        ) : (
          <div className="px-4 sm:px-6 py-5 bg-gradient-to-l from-[#FFF8EE] via-white to-[#FFFDF9]">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="w-20 h-24 rounded-2xl bg-white border-2 border-[#F0D3B4] p-1.5 flex items-center justify-center shrink-0 shadow-xs">
                  <img
                    src={NASR_ROASTERY_META.coverImage}
                    alt="عبوة محمصة نصر"
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="space-y-1">
                  <div className="text-xs font-bold text-[#C85A17]">
                    {NASR_ROASTERY_META.ownerLine} · معبأ آلياً
                  </div>
                  <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#26160B]">
                    محمصة نصر
                  </h1>
                  <p className="text-xs sm:text-sm text-[#634935] max-w-xl">
                    {NASR_ROASTERY_META.tagline}
                  </p>
                </div>
              </div>

              <div className="flex flex-col sm:items-end gap-1.5 text-xs text-[#6B431E] bg-[#FFF2E1] border border-[#F1D2B1] rounded-xl px-4 py-3 shrink-0">
                <div className="inline-flex items-center gap-1.5 font-extrabold text-[#B84C10]">
                  <Scale className="w-4 h-4" />
                  <span>الأسعار المعلنة لسعر الكيلو</span>
                </div>
                <span className="text-[11px] text-[#6B431E]">
                  اختر الوزن المطلوب لكل منتج: ربع كيلو · نصف كيلو · كيلو
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ==================== NASR ROASTERY STOREFRONT ==================== */}
      {activeBrand === 'nasr' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {nasrProducts.map((product) => {
              const isWishlisted = wishlistIdSet.has(product.id);
              const selectedKg = getWeightKg(product.id);
              const kiloDisplayPrice = calculateWeightedUnitPrice(
                product.basePrice,
                paymentMethod
              );
              const selectedWeightPrice = Math.round(kiloDisplayPrice * selectedKg * 100) / 100;
              const monthlyAmount = calculateMonthlyAmount(selectedWeightPrice, paymentMethod);
              const justAdded = justAddedId === product.id;
              const selectedWeightMeta =
                NASR_ROASTERY_WEIGHT_OPTIONS.find((w) => w.kg === selectedKg) ??
                NASR_ROASTERY_WEIGHT_OPTIONS[2];
              const cleanTitle = product.name.replace(/\s*—\s*محمصة نصر$/, '');

              return (
                <article
                  key={product.id}
                  onClick={() => onViewDetails(product, selectedKg)}
                  className="group bg-white rounded-2xl border border-[#EEDAC5] hover:border-[#D96B1F] hover:shadow-md transition-all flex flex-col overflow-hidden cursor-pointer"
                >
                  {/* Pure-White Packaging Image Container */}
                  <div className="relative p-3 bg-white">
                    <div className="relative aspect-[4/4.2] w-full bg-white rounded-xl border border-[#F5E7D7] overflow-hidden flex items-center justify-center p-2">
                      <img
                        src={product.imageUrl}
                        alt={product.name}
                        loading="lazy"
                        className="w-full h-full object-contain transition-transform duration-300 group-hover:scale-[1.03]"
                      />

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleWishlist(product);
                        }}
                        aria-label={isWishlisted ? 'إزالة من المفضلة' : 'إضافة للمفضلة'}
                        className={`absolute top-2.5 right-2.5 w-8 h-8 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                          isWishlisted
                            ? 'bg-rose-50 text-rose-600'
                            : 'bg-white/95 text-slate-400 hover:text-rose-500 shadow-xs'
                        }`}
                      >
                        <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-current' : ''}`} />
                      </button>
                    </div>
                  </div>

                  {/* Product Info + Weight Selector */}
                  <div className="px-4 pb-4 pt-1 flex-1 flex flex-col justify-between gap-3">
                    <div className="text-center space-y-1">
                      <h3 className="font-display text-base sm:text-lg font-extrabold text-[#26160B]">
                        {cleanTitle}
                      </h3>
                      <div className="text-xs text-slate-500">
                        سعر الكيلو:{' '}
                        <span className="font-mono-nums font-bold text-[#7A5230]">
                          {formatEGP(kiloDisplayPrice)}
                        </span>
                      </div>

                      <div className="pt-1 flex items-baseline justify-center gap-2">
                        <span className="font-mono-nums text-xl font-extrabold text-[#C85A17]">
                          {formatEGP(selectedWeightPrice)}
                        </span>
                        <span className="text-xs font-bold text-[#5C4634]">
                          / {selectedWeightMeta.label} ({selectedWeightMeta.gramsLabel})
                        </span>
                      </div>

                      {monthlyAmount !== null && (
                        <div className="text-[11px] text-[#7D6617] font-semibold">
                          أو {formatEGP(monthlyAmount)} / شهرياً
                        </div>
                      )}
                    </div>

                    {/* Interactive Weight Selector: ربع / نصف / كيلو */}
                    <div
                      className="space-y-2.5"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="grid grid-cols-3 gap-1.5 bg-[#FAF4EC] p-1 rounded-xl border border-[#F0DEC9]">
                        {NASR_ROASTERY_WEIGHT_OPTIONS.map((opt) => {
                          const isSelected = selectedKg === opt.kg;
                          const optPrice = Math.round(kiloDisplayPrice * opt.kg * 100) / 100;
                          return (
                            <button
                              key={opt.kg}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setWeightMap((prev) => ({ ...prev, [product.id]: opt.kg }));
                              }}
                              className={`py-2 px-1 rounded-lg text-center transition-all cursor-pointer ${
                                isSelected
                                  ? 'bg-[#C85A17] text-white shadow-xs'
                                  : 'bg-white text-[#3B2616] hover:bg-[#FFF5E8]'
                              }`}
                            >
                              <div className="text-xs font-extrabold leading-tight">
                                {opt.label}
                              </div>
                              <div
                                className={`font-mono-nums text-[10px] font-bold mt-0.5 ${
                                  isSelected ? 'text-amber-100' : 'text-[#8C5B32]'
                                }`}
                              >
                                {formatEGP(optPrice)}
                              </div>
                            </button>
                          );
                        })}
                      </div>

                      <button
                        type="button"
                        onClick={(e) => handleAddNasr(e, product)}
                        className={`w-full py-2.5 rounded-xl text-xs sm:text-sm font-extrabold text-white transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                          justAdded
                            ? 'bg-emerald-700'
                            : 'bg-[#B93822] hover:bg-[#9E2E1B] active:scale-[0.98]'
                        }`}
                      >
                        {justAdded ? (
                          <>
                            <Check className="w-4 h-4" />
                            <span>تمت الإضافة ({selectedWeightMeta.label})</span>
                          </>
                        ) : (
                          <span>
                            أضف إلى السلة — {selectedWeightMeta.label} ({formatEGP(selectedWeightPrice)})
                          </span>
                        )}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* ==================== VIRGINIA STOREFRONT ==================== */}
      {activeBrand === 'virginia' && (
        <>
          {/* Authentic 12-Icon Virginia Category Grid (4 cols mobile / 6 cols desktop) */}
          <div className="bg-white rounded-2xl border border-[#E2EAD1] p-3.5 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-sm sm:text-base font-extrabold text-[#1E2B11]">
                أقسام فيرجينيا
              </h2>
              <span className="text-[11px] text-slate-500">
                {virginiaAvailableCount} متوفر من {virginiaProducts.length} منتج
              </span>
            </div>

            <div className="grid grid-cols-4 sm:grid-cols-6 gap-2 sm:gap-3">
              {/* "All" tile */}
              <button
                type="button"
                onClick={() => handleSelectSub('all', true)}
                className={`group flex flex-col items-center justify-start gap-1.5 p-2 sm:p-2.5 rounded-xl border transition-all cursor-pointer text-center ${
                  activeSub === 'all'
                    ? 'bg-[#F2F7E6] border-[#6E9423] ring-1 ring-[#6E9423]/40'
                    : 'bg-white border-transparent hover:bg-[#F8FAF3] hover:border-[#DDE7C7]'
                }`}
              >
                <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-[#F4F8EC] flex items-center justify-center">
                  <ShoppingBag className="w-6 h-6 text-[#6E9423]" />
                </div>
                <span
                  className={`text-[11px] sm:text-xs font-bold leading-snug line-clamp-2 ${
                    activeSub === 'all' ? 'text-[#4C6E14]' : 'text-[#2D3A1F]'
                  }`}
                >
                  كل المنتجات
                </span>
              </button>

              {VIRGINIA_SUBSECTIONS.map((sub) => {
                const isSelected = activeSub === sub.id;
                const count = subCounts[sub.id] || 0;
                return (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => handleSelectSub(sub.id, true)}
                    className={`group flex flex-col items-center justify-start gap-1.5 p-2 sm:p-2.5 rounded-xl border transition-all cursor-pointer text-center ${
                      isSelected
                        ? 'bg-[#F2F7E6] border-[#6E9423] ring-1 ring-[#6E9423]/40'
                        : 'bg-white border-transparent hover:bg-[#F8FAF3] hover:border-[#DDE7C7]'
                    }`}
                  >
                    <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-white flex items-center justify-center overflow-hidden">
                      <img
                        src={sub.iconImage}
                        alt={sub.title}
                        loading="lazy"
                        className="w-10 h-10 sm:w-11 sm:h-11 object-contain group-hover:scale-105 transition-transform"
                      />
                    </div>
                    <span
                      className={`text-[11px] sm:text-xs font-bold leading-snug line-clamp-2 ${
                        isSelected ? 'text-[#4C6E14]' : 'text-[#2D3A1F]'
                      }`}
                    >
                      {sub.title}
                    </span>
                    <span className="text-[10px] font-mono-nums text-slate-400">
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Filter, Search & Sort Bar */}
          <div
            ref={gridTopRef}
            className="bg-white rounded-2xl border border-[#E2EAD1] p-3.5 sm:p-4 space-y-3 scroll-mt-24"
          >
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="space-y-0.5">
                <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#1E2B11]">
                  {activeSubMeta ? activeSubMeta.title : 'جميع منتجات فيرجينيا'}
                </h2>
                <p className="text-xs text-slate-500">
                  {activeSubMeta
                    ? activeSubMeta.subtitle
                    : 'تصفح جميع منتجات فيرجينيا الأصلية من مطروح بجودة مضمونة وتوصيل سريع'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 min-w-[200px] sm:w-64">
                  <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setVisibleCount(PAGE_BATCH_SIZE);
                    }}
                    placeholder="ابحث داخل فيرجينيا..."
                    className="w-full pr-9 pl-8 py-2 text-xs bg-[#FAFBF7] border border-[#DCE5C8] rounded-xl text-[#1E2B11] placeholder:text-slate-400 focus:outline-none focus:border-[#6E9423]"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                      aria-label="مسح البحث"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setAvailableOnly((prev) => !prev);
                    setVisibleCount(PAGE_BATCH_SIZE);
                  }}
                  className={`px-3 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                    availableOnly
                      ? 'bg-[#6E9423] text-white border-[#6E9423]'
                      : 'bg-white text-[#354E14] border-[#DCE5C8] hover:border-[#6E9423]'
                  }`}
                >
                  المتوفر فقط
                </button>

                <div className="inline-flex items-center gap-1.5 bg-[#FAFBF7] border border-[#DCE5C8] rounded-xl px-2.5 py-1.5">
                  <SlidersHorizontal className="w-3.5 h-3.5 text-[#5D7C20]" />
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as SortOption)}
                    className="bg-transparent text-xs font-bold text-[#2D3A1F] focus:outline-none cursor-pointer"
                  >
                    <option value="featured">ترتيب فيرجينيا</option>
                    <option value="available_first">المتوفر أولاً</option>
                    <option value="price_asc">السعر: من الأقل للأعلى</option>
                    <option value="price_desc">السعر: من الأعلى للأقل</option>
                    <option value="name">الاسم أ - ي</option>
                  </select>
                </div>
              </div>
            </div>

            {hasActiveFilters && (
              <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-100">
                <span className="text-slate-500">
                  عرض{' '}
                  <strong className="font-mono-nums text-[#1E2B11]">
                    {filteredVirginiaProducts.length}
                  </strong>{' '}
                  منتج
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setAvailableOnly(false);
                    setSearchQuery('');
                    setSortBy('featured');
                  }}
                  className="text-xs font-bold text-[#6E9423] hover:underline cursor-pointer"
                >
                  إعادة ضبط الفلاتر
                </button>
              </div>
            )}
          </div>

          {/* Product Grid — Faithful Pure-White Virginia Cards with Olive Accent Frame */}
          {displayedVirginiaProducts.length === 0 ? (
            <div className="bg-white border border-dashed border-[#CBD8B0] rounded-2xl p-10 text-center space-y-2">
              <p className="font-display text-base font-bold text-[#1E2B11]">
                لا توجد منتجات مطابقة لبحثك
              </p>
              <p className="text-xs text-slate-500">
                جرّب اختيار قسم آخر من أقسام فيرجينيا أو إزالة كلمة البحث.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
              {displayedVirginiaProducts.map((product) => {
                const isOutOfStock = product.stock <= 0;
                const isWishlisted = wishlistIdSet.has(product.id);
                const displayPrice = calculateWeightedUnitPrice(product.basePrice, paymentMethod);
                const monthlyAmount = calculateMonthlyAmount(displayPrice, paymentMethod);
                const qty = getQty(product.id);
                const justAdded = justAddedId === product.id;

                return (
                  <article
                    key={product.id}
                    onClick={() => onViewDetails(product)}
                    className="group bg-white rounded-2xl border border-[#E5ECD7] hover:border-[#7EA123] hover:shadow-md transition-all flex flex-col overflow-hidden cursor-pointer"
                  >
                    <div className="relative p-2.5 sm:p-3 bg-white">
                      <div className="relative aspect-square w-full bg-white rounded-xl border-2 border-[#82A827]/70 overflow-hidden flex items-center justify-center">
                        <img
                          src={product.imageUrl}
                          alt={product.name}
                          loading="lazy"
                          className={`w-full h-full object-contain transition-transform duration-300 group-hover:scale-[1.03] ${
                            isOutOfStock ? 'opacity-80' : ''
                          }`}
                        />

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleWishlist(product);
                          }}
                          aria-label={isWishlisted ? 'إزالة من المفضلة' : 'إضافة للمفضلة'}
                          className={`absolute top-2 right-2 w-8 h-8 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                            isWishlisted
                              ? 'bg-rose-50 text-rose-600'
                              : 'bg-white/90 text-slate-400 hover:text-rose-500 shadow-xs'
                          }`}
                        >
                          <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-current' : ''}`} />
                        </button>
                      </div>
                    </div>

                    <div className="px-3 pb-3.5 pt-1 flex-1 flex flex-col justify-between gap-2.5 text-center">
                      <div className="space-y-1.5">
                        <h3 className="text-xs sm:text-[13px] font-bold text-[#5E8220] leading-snug line-clamp-2 min-h-[2.3rem]">
                          {product.name}
                        </h3>

                        <div className="font-mono-nums text-sm sm:text-base font-extrabold text-[#1E2B11]">
                          {formatEGP(displayPrice)}
                        </div>

                        {monthlyAmount !== null && (
                          <div className="text-[10px] text-[#7D6617] font-semibold">
                            أو {formatEGP(monthlyAmount)} / شهرياً
                          </div>
                        )}
                      </div>

                      {isOutOfStock ? (
                        <div className="pt-1">
                          <button
                            type="button"
                            disabled
                            onClick={(e) => e.stopPropagation()}
                            className="w-full py-2.5 rounded-xl bg-[#4A4E4B] text-white text-xs font-extrabold cursor-not-allowed"
                          >
                            نفذت الكمية
                          </button>
                        </div>
                      ) : (
                        <div className="space-y-2 pt-1" onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center justify-between border border-slate-200 rounded-xl bg-[#FAFBF8] px-1.5 py-1">
                            <button
                              type="button"
                              onClick={(e) => adjustQty(e, product.id, 1, product.stock)}
                              aria-label="زيادة الكمية"
                              className="w-7 h-7 rounded-lg flex items-center justify-center text-[#1E2B11] hover:bg-slate-200/70 transition-colors cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                            <span className="font-mono-nums text-xs font-extrabold text-[#1E2B11] min-w-[24px] text-center">
                              {qty}
                            </span>
                            <button
                              type="button"
                              onClick={(e) => adjustQty(e, product.id, -1, product.stock)}
                              aria-label="تقليل الكمية"
                              className="w-7 h-7 rounded-lg flex items-center justify-center text-[#1E2B11] hover:bg-slate-200/70 transition-colors cursor-pointer"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={(e) => handleAddVirginia(e, product)}
                            className={`w-full py-2.5 rounded-xl text-xs font-extrabold text-white transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                              justAdded
                                ? 'bg-emerald-700'
                                : 'bg-[#7EA123] hover:bg-[#6A8A1C] active:scale-[0.98]'
                            }`}
                          >
                            {justAdded ? (
                              <>
                                <Check className="w-4 h-4" />
                                <span>تمت الإضافة ({qty})</span>
                              </>
                            ) : (
                              <span>أضف إلى السلة</span>
                            )}
                          </button>
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {filteredVirginiaProducts.length > visibleCount && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={() => setVisibleCount((prev) => prev + PAGE_BATCH_SIZE)}
                className="px-6 py-2.5 bg-white border border-[#7EA123] text-[#4C6E14] text-xs font-extrabold rounded-xl hover:bg-[#F2F7E6] transition-colors cursor-pointer"
              >
                عرض المزيد ({filteredVirginiaProducts.length - visibleCount} منتج متبقٍ)
              </button>
            </div>
          )}

          {/* Bottom "الأقسام الأخرى" Visual Quick-Jump Grid */}
          <div className="bg-white rounded-2xl border border-[#E2EAD1] p-4 sm:p-5 space-y-3">
            <div className="text-center space-y-0.5">
              <h3 className="font-display text-base sm:text-lg font-extrabold text-[#1E2B11]">
                الأقسام الأخرى في فيرجينيا
              </h3>
              <p className="text-xs text-slate-500">تصفح باقي منتجات مطروح الأصلية</p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              {otherSubSections.map((sub) => (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => handleSelectSub(sub.id, true)}
                  className="group rounded-xl border border-[#E4ECD4] overflow-hidden bg-white hover:border-[#7EA123] transition-all text-center cursor-pointer flex flex-col"
                >
                  <div className="aspect-square w-full bg-white p-2 flex items-center justify-center overflow-hidden">
                    <img
                      src={sub.coverImage}
                      alt={sub.title}
                      loading="lazy"
                      className="w-full h-full object-contain group-hover:scale-105 transition-transform"
                    />
                  </div>
                  <div className="bg-[#7D6617] group-hover:bg-[#6E9423] transition-colors text-white text-xs font-extrabold py-2 px-2">
                    {sub.title}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </>
      )}
    </section>
  );
};
