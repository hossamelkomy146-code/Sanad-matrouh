import React, { Suspense, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  LayoutGrid,
  Search,
  ShoppingBag,
  Tag,
  X,
} from 'lucide-react';
import {
  GROCERY_SUBCATEGORY_META,
  GrocerySubcategoryId,
  PaymentMethod,
  Product,
  ProductRatingSummary,
} from '../types';
import { ProductCard } from './ProductCard';
import { lazyWithRetry } from '../utils/lazyWithRetry';
import { useLanguage } from '../i18n/LanguageContext';

const DairyEggsMarketView = lazyWithRetry(() =>
  import('./DairyEggsMarketView').then((m) => ({ default: m.DairyEggsMarketView }))
);
const ColdDrinksMarketView = lazyWithRetry(() =>
  import('./ColdDrinksMarketView').then((m) => ({ default: m.ColdDrinksMarketView }))
);
const HotDrinksMarketView = lazyWithRetry(() =>
  import('./HotDrinksMarketView').then((m) => ({ default: m.HotDrinksMarketView }))
);
const MilkMarketView = lazyWithRetry(() =>
  import('./MilkMarketView').then((m) => ({ default: m.MilkMarketView }))
);
const CannedFishMarketView = lazyWithRetry(() =>
  import('./CannedFishMarketView').then((m) => ({ default: m.CannedFishMarketView }))
);
const CookingMarketView = lazyWithRetry(() =>
  import('./CookingMarketView').then((m) => ({ default: m.CookingMarketView }))
);
const WaterMarketView = lazyWithRetry(() =>
  import('./WaterMarketView').then((m) => ({ default: m.WaterMarketView }))
);
const SnacksMarketView = lazyWithRetry(() =>
  import('./SnacksMarketView').then((m) => ({ default: m.SnacksMarketView }))
);
const SaucesMarketView = lazyWithRetry(() =>
  import('./SaucesMarketView').then((m) => ({ default: m.SaucesMarketView }))
);

interface GroceriesMarketViewProps {
  products: Product[];
  paymentMethod: PaymentMethod;
  wishlistIdSet: Set<string>;
  ratingsMap: Record<string, ProductRatingSummary>;
  initialSubcategory?: 'all' | GrocerySubcategoryId;
  onViewDetails: (product: Product, selectedWeightKg?: number) => void;
  onQuickAdd: (product: Product, selectedWeightKg?: number) => void;
  onToggleWishlist: (product: Product) => void;
  onSelectMerchant?: (merchantId: string) => void;
  onBackHome: () => void;
}

const SUB_EN_LABELS: Record<GrocerySubcategoryId, string> = {
  dairy_eggs: 'Dairy & Eggs',
  milk: 'Milk & Rayeb',
  cooking: 'Cooking Essentials',
  water: 'Water',
  cold_drinks: 'Cold Drinks',
  hot_drinks: 'Hot Drinks',
  canned_fish: 'Fish & Tuna',
  snacks: 'Chocolate & Snacks',
  sauces: 'Sauces & Condiments',
};

const PAGE_BATCH = 32;

const SubViewFallback: React.FC = () => (
  <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-xs font-bold text-slate-500">
    جاري تحميل القسم الفرعي...
  </div>
);

export const GroceriesMarketView: React.FC<GroceriesMarketViewProps> = ({
  products,
  paymentMethod,
  wishlistIdSet,
  ratingsMap,
  initialSubcategory = 'all',
  onViewDetails,
  onQuickAdd,
  onToggleWishlist,
  onSelectMerchant,
  onBackHome,
}) => {
  const { isEn } = useLanguage();
  const [activeSub, setActiveSub] = useState<'all' | GrocerySubcategoryId>(initialSubcategory);
  const [searchQuery, setSearchQuery] = useState('');
  const [onlyOffers, setOnlyOffers] = useState(false);
  const [sortBy, setSortBy] = useState<'featured' | 'price_asc' | 'price_desc'>('featured');
  const [visibleCount, setVisibleCount] = useState(PAGE_BATCH);
  const [brokenIcons, setBrokenIcons] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setActiveSub(initialSubcategory);
    setVisibleCount(PAGE_BATCH);
  }, [initialSubcategory]);

  const productsBySub = useMemo(() => {
    const map: Record<string, Product[]> = {};
    for (const p of products) {
      if (!map[p.category]) map[p.category] = [];
      map[p.category].push(p);
    }
    return map;
  }, [products]);

  const allFilteredProducts = useMemo(() => {
    if (activeSub !== 'all') return [];
    const q = searchQuery.trim().toLowerCase();
    let list = products;
    if (onlyOffers) {
      list = list.filter((p) => p.isOnOffer);
    }
    if (q) {
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (p.description || '').toLowerCase().includes(q) ||
          (p.menuCategory || '').toLowerCase().includes(q)
      );
    }
    if (sortBy === 'price_asc') {
      return [...list].sort((a, b) => a.basePrice - b.basePrice);
    }
    if (sortBy === 'price_desc') {
      return [...list].sort((a, b) => b.basePrice - a.basePrice);
    }
    return list;
  }, [products, activeSub, searchQuery, onlyOffers, sortBy]);

  const handleSelectSub = (subId: 'all' | GrocerySubcategoryId) => {
    setActiveSub(subId);
    setVisibleCount(PAGE_BATCH);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const renderSpecializedSubView = () => {
    if (activeSub === 'all') return null;
    const subProducts = productsBySub[activeSub] || [];
    const commonProps = {
      products: subProducts,
      paymentMethod,
      wishlistIdSet,
      ratingsMap,
      onViewDetails,
      onQuickAdd,
      onToggleWishlist,
      onBackHome: () => handleSelectSub('all'),
    };

    switch (activeSub) {
      case 'dairy_eggs':
        return <DairyEggsMarketView {...commonProps} />;
      case 'milk':
        return <MilkMarketView {...commonProps} />;
      case 'cooking':
        return <CookingMarketView {...commonProps} />;
      case 'water':
        return <WaterMarketView {...commonProps} />;
      case 'cold_drinks':
        return <ColdDrinksMarketView {...commonProps} />;
      case 'hot_drinks':
        return <HotDrinksMarketView {...commonProps} />;
      case 'canned_fish':
        return <CannedFishMarketView {...commonProps} />;
      case 'snacks':
        return <SnacksMarketView {...commonProps} />;
      case 'sauces':
        return <SaucesMarketView {...commonProps} />;
      default:
        return null;
    }
  };

  return (
    <section aria-labelledby="heading-groceries-unified" className="space-y-4">
      {/* Top Unified Groceries Header & Persistent Sub-Departments Switcher */}
      <div className="bg-white border border-slate-200/85 rounded-2xl p-3.5 sm:p-5 shadow-[0_2px_10px_-6px_rgba(15,23,42,0.08)] space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl sanad-cat-icon-surface border p-1.5 flex items-center justify-center shrink-0 overflow-hidden">
              <img
                src="/src/assets/images/cat_icon_groceries_1797065513066.jpg"
                alt={isEn ? 'Groceries' : 'البقالة'}
                className="w-full h-full object-contain mix-blend-multiply"
              />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <h2
                  id="heading-groceries-unified"
                  className="font-display text-xl sm:text-2xl font-extrabold text-[#13202C]"
                >
                  {isEn ? 'Groceries' : 'البقالة'}
                </h2>
                <span className="text-xs font-bold text-slate-500 font-mono-nums">
                  · {products.length.toLocaleString('en-US')} {isEn ? 'products' : 'منتج'}
                </span>
              </div>
              <p className="text-xs text-slate-500 line-clamp-1 mt-0.5">
                {isEn
                  ? 'Dairy & eggs, milk, cooking, water, cold & hot drinks, fish & tuna, chocolate, snacks & sauces'
                  : 'الألبان والبيض، الحليب، الطهي، المياه، المشروبات الباردة والساخنة، الأسماك والتونة، الشوكولاتة والسناكس، التوابل والصلصات'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-[#13202C] bg-[#F8F9FA] hover:bg-slate-100 border border-slate-200 hover:border-[#C86D24] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowRight className={`w-3.5 h-3.5 ${isEn ? 'rotate-180' : ''}`} />
            <span>{isEn ? 'Back Home' : 'العودة للرئيسية'}</span>
          </button>
        </div>

        {/* Horizontal Interactive Sub-Department Switcher */}
        <div className="flex items-start gap-2 sm:gap-2.5 overflow-x-auto pb-1 pt-0.5 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
          <button
            type="button"
            onClick={() => handleSelectSub('all')}
            aria-pressed={activeSub === 'all'}
            className={`group flex flex-col items-center gap-1.5 w-[74px] sm:w-[82px] shrink-0 cursor-pointer focus-visible:outline-none`}
          >
            <div
              className={`w-14 h-14 sm:w-15 sm:h-15 rounded-2xl border flex items-center justify-center transition-all duration-150 ${
                activeSub === 'all'
                  ? 'bg-[#13202C] text-white border-[#13202C] shadow-sm'
                  : 'bg-[#F8F9FA] text-[#13202C] border-slate-200 group-hover:border-[#C86D24]'
              }`}
            >
              <LayoutGrid className="w-5 h-5" />
            </div>
            <span
              className={`text-[11px] text-center leading-tight line-clamp-2 w-full ${
                activeSub === 'all'
                  ? 'font-extrabold text-[#C86D24]'
                  : 'font-bold text-[#13202C] group-hover:text-[#C86D24]'
              }`}
            >
              {isEn ? 'All Groceries' : 'كل البقالة'}
            </span>
          </button>

          {GROCERY_SUBCATEGORY_META.map((sub) => {
            const subId = sub.id as GrocerySubcategoryId;
            const isSelected = activeSub === subId;
            const count = (productsBySub[subId] || []).length;
            const label = isEn ? SUB_EN_LABELS[subId] || sub.nameAr : sub.nameAr;
            const isBroken = Boolean(brokenIcons[subId]);

            return (
              <button
                key={subId}
                type="button"
                onClick={() => handleSelectSub(subId)}
                aria-pressed={isSelected}
                className="group flex flex-col items-center gap-1.5 w-[76px] sm:w-[84px] shrink-0 cursor-pointer focus-visible:outline-none"
              >
                <div
                  className={`sanad-cat-icon-surface relative w-14 h-14 sm:w-15 sm:h-15 rounded-2xl border p-1.5 overflow-hidden flex items-center justify-center transition-all duration-150 group-hover:-translate-y-0.5 ${
                    isSelected
                      ? 'ring-2 ring-[#C86D24] ring-offset-1 border-[#C86D24] shadow-xs'
                      : 'group-hover:border-[#C86D24]'
                  }`}
                >
                  {!isBroken && sub.imageUrl ? (
                    <img
                      src={sub.imageUrl}
                      alt={label}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setBrokenIcons((prev) => ({ ...prev, [subId]: true }))
                      }
                      className="w-full h-full object-contain mix-blend-multiply transition-transform duration-200 group-hover:scale-108"
                    />
                  ) : (
                    <ShoppingBag className="w-5 h-5 text-[#C86D24]" />
                  )}
                </div>
                <span
                  className={`text-[11px] text-center leading-tight line-clamp-2 w-full transition-colors ${
                    isSelected
                      ? 'font-extrabold text-[#C86D24]'
                      : 'font-bold text-[#13202C] group-hover:text-[#C86D24]'
                  }`}
                >
                  {label}
                </span>
                <span className="text-[10px] font-semibold text-slate-400 font-mono-nums -mt-1">
                  ({count})
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Specialized Sub-Section View OR Unified All-Groceries Overview */}
      {activeSub !== 'all' ? (
        <Suspense fallback={<SubViewFallback />}>
          {renderSpecializedSubView()}
        </Suspense>
      ) : (
        <div className="space-y-5">
          {/* Quick Search & Sort Bar across all 9 grocery departments */}
          <div className="bg-white border border-slate-200/85 rounded-2xl p-3 flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setVisibleCount(PAGE_BATCH);
                }}
                placeholder={
                  isEn
                    ? 'Search all groceries: milk, cheese, oil, pasta, water, tuna, coffee...'
                    : 'ابحث في كل البقالة: جبنة، حليب، زيت، أرز، مياه، تونة، شاي، شوكولاتة...'
                }
                className="w-full pr-9 pl-8 py-2 text-xs sm:text-[13px] font-medium bg-[#F8F9FA] border border-slate-200 rounded-xl text-[#13202C] focus:outline-none focus:border-[#C86D24]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="مسح البحث"
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <button
              type="button"
              aria-pressed={onlyOffers}
              onClick={() => setOnlyOffers((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-xl border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                onlyOffers
                  ? 'bg-[#C86D24] text-white border-[#C86D24]'
                  : 'bg-[#F8F9FA] text-[#13202C] border-slate-200 hover:border-[#C86D24]'
              }`}
            >
              <Tag className="w-3.5 h-3.5 shrink-0" />
              <span>{isEn ? 'Offers Only' : 'عروض فقط'}</span>
            </button>

            <select
              aria-label={isEn ? 'Sort groceries' : 'ترتيب منتجات البقالة'}
              value={sortBy}
              onChange={(e) =>
                setSortBy(e.target.value as 'featured' | 'price_asc' | 'price_desc')
              }
              className="px-3 py-2 text-xs font-bold bg-[#F8F9FA] border border-slate-200 rounded-xl text-[#13202C] focus:outline-none focus:border-[#C86D24] cursor-pointer"
            >
              <option value="featured">{isEn ? 'Featured' : 'المميزة'}</option>
              <option value="price_asc">{isEn ? 'Lowest Price' : 'الأقل سعراً'}</option>
              <option value="price_desc">{isEn ? 'Highest Price' : 'الأعلى سعراً'}</option>
            </select>
          </div>

          {/* 9 Sub-Departments Directory Cards (shown when not searching) */}
          {!searchQuery.trim() && !onlyOffers && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between px-0.5">
                <h3 className="font-display text-base sm:text-lg font-extrabold text-[#13202C]">
                  {isEn ? 'Grocery Aisles' : 'أقسام البقالة'}
                </h3>
                <span className="text-xs font-semibold text-slate-500 font-mono-nums">
                  {GROCERY_SUBCATEGORY_META.length} {isEn ? 'aisles' : 'أقسام'}
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-3 gap-2.5 sm:gap-3">
                {GROCERY_SUBCATEGORY_META.map((sub) => {
                  const subId = sub.id as GrocerySubcategoryId;
                  const count = (productsBySub[subId] || []).length;
                  const label = isEn ? SUB_EN_LABELS[subId] || sub.nameAr : sub.nameAr;
                  const isBroken = Boolean(brokenIcons[subId]);
                  return (
                    <button
                      key={subId}
                      type="button"
                      onClick={() => handleSelectSub(subId)}
                      className="group bg-white border border-slate-200/90 hover:border-[#C86D24] rounded-2xl p-3 flex items-center gap-3 text-right transition-all duration-150 hover:-translate-y-0.5 shadow-[0_1px_3px_rgba(15,23,42,0.04)] hover:shadow-sm cursor-pointer"
                    >
                      <div className="sanad-cat-icon-surface w-12 h-12 sm:w-14 sm:h-14 rounded-xl border p-1.5 flex items-center justify-center shrink-0 overflow-hidden">
                        {!isBroken && sub.imageUrl ? (
                          <img
                            src={sub.imageUrl}
                            alt={label}
                            loading="lazy"
                            decoding="async"
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setBrokenIcons((prev) => ({ ...prev, [subId]: true }))
                            }
                            className="w-full h-full object-contain mix-blend-multiply transition-transform duration-200 group-hover:scale-108"
                          />
                        ) : (
                          <ShoppingBag className="w-5 h-5 text-[#C86D24]" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <p className="font-display text-xs sm:text-sm font-extrabold text-[#13202C] group-hover:text-[#C86D24] transition-colors line-clamp-1">
                          {label}
                        </p>
                        <p className="text-[11px] text-slate-500 font-mono-nums font-semibold">
                          {count.toLocaleString('en-US')} {isEn ? 'items' : 'منتج'}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Unified Groceries Product Grid */}
          <div className="space-y-3">
            <div className="flex items-center justify-between px-0.5">
              <h3 className="font-display text-base sm:text-lg font-extrabold text-[#13202C]">
                {searchQuery.trim()
                  ? isEn
                    ? `Results for "${searchQuery.trim()}"`
                    : `نتائج البحث عن "${searchQuery.trim()}"`
                  : isEn
                    ? 'All Grocery Products'
                    : 'جميع منتجات البقالة'}
              </h3>
              <span className="text-xs font-semibold text-slate-500 font-mono-nums">
                {allFilteredProducts.length.toLocaleString('en-US')}{' '}
                {isEn ? 'products' : 'منتج'}
              </span>
            </div>

            {allFilteredProducts.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-sm text-slate-500">
                {isEn
                  ? 'No grocery products match your search.'
                  : 'لا توجد منتجات مطابقة لبحثك داخل البقالة حالياً.'}
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4 lg:gap-5">
                  {allFilteredProducts.slice(0, visibleCount).map((product, idx) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      paymentMethod={paymentMethod}
                      onViewDetails={onViewDetails}
                      onQuickAdd={onQuickAdd}
                      isWishlisted={wishlistIdSet.has(product.id)}
                      onToggleWishlist={onToggleWishlist}
                      ratingSummary={ratingsMap[product.id]}
                      onSelectMerchant={onSelectMerchant}
                      revealIndex={idx}
                    />
                  ))}
                </div>
                {allFilteredProducts.length > visibleCount && (
                  <div className="flex justify-center pt-2">
                    <button
                      type="button"
                      onClick={() => setVisibleCount((prev) => prev + PAGE_BATCH)}
                      className="px-6 py-2.5 bg-white border border-slate-300 text-[#13202C] text-xs font-bold rounded-xl hover:border-[#C86D24] hover:text-[#C86D24] transition-colors cursor-pointer"
                    >
                      {isEn
                        ? `Load More (${allFilteredProducts.length - visibleCount} remaining)`
                        : `عرض المزيد من البقالة (${allFilteredProducts.length - visibleCount} منتج متبقٍ)`}
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
