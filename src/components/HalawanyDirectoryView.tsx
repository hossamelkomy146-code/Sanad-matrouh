import { useMemo, useState } from 'react';
import { ArrowLeft, CakeSlice, ChevronLeft, Clock, MapPin, Search, Star, Truck } from 'lucide-react';
import {
  MerchantRatingSummary,
  PaymentMethod,
  Product,
  ProductRatingSummary,
  RestaurantProfile,
} from '../types';
import { getRestaurantOpenStatus } from '../utils/restaurantHelpers';
import { ProductCard } from './ProductCard';

interface HalawanyDirectoryViewProps {
  shops: RestaurantProfile[];
  products: Product[];
  paymentMethod: PaymentMethod;
  wishlistIdSet: Set<string>;
  ratingsMap: Record<string, ProductRatingSummary>;
  merchantRatingsMap: Record<string, MerchantRatingSummary>;
  onSelectShop: (shop: RestaurantProfile) => void;
  onViewDetails: (product: Product, selectedWeightKg?: number) => void;
  onQuickAdd: (product: Product, selectedWeightKg?: number) => void;
  onToggleWishlist: (product: Product) => void;
  onSelectMerchant?: (merchantId: string) => void;
  onBackHome: () => void;
}

export function HalawanyDirectoryView({
  shops,
  products,
  paymentMethod,
  wishlistIdSet,
  ratingsMap,
  merchantRatingsMap,
  onSelectShop,
  onViewDetails,
  onQuickAdd,
  onToggleWishlist,
  onSelectMerchant,
  onBackHome,
}: HalawanyDirectoryViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSection, setSelectedSection] = useState<string>('الكل');

  const halawanyShops = useMemo(
    () => shops.filter((s) => s.active && s.directorySection === 'oriental_sweets'),
    [shops]
  );

  const sectionTabs = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = ['الكل'];
    for (const p of products) {
      const cat = p.menuCategory?.trim();
      if (cat && !seen.has(cat)) {
        seen.add(cat);
        list.push(cat);
      }
    }
    return list;
  }, [products]);

  const queryLower = searchQuery.trim().toLowerCase();

  const filteredShops = useMemo(() => {
    if (!queryLower) return halawanyShops;
    return halawanyShops.filter(
      (shop) =>
        shop.name.toLowerCase().includes(queryLower) ||
        shop.description.toLowerCase().includes(queryLower) ||
        (shop.menuCategories || []).some((c) => c.toLowerCase().includes(queryLower)) ||
        products.some(
          (p) => p.merchantId === shop.merchantId && p.name.toLowerCase().includes(queryLower)
        )
    );
  }, [halawanyShops, queryLower, products]);

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      if (selectedSection !== 'الكل' && p.menuCategory !== selectedSection) return false;
      if (!queryLower) return true;
      return (
        p.name.toLowerCase().includes(queryLower) ||
        (p.description || '').toLowerCase().includes(queryLower) ||
        (p.merchantShopName || '').toLowerCase().includes(queryLower)
      );
    });
  }, [products, selectedSection, queryLower]);

  return (
    <section className="space-y-6">
      {/* Section Header */}
      <div className="bg-white border border-slate-200 rounded-2xl px-4 py-4 sm:px-6 sm:py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200 text-[#C86D24] flex items-center justify-center shrink-0">
              <CakeSlice className="w-5 h-5" />
            </span>
            <h1 className="font-display text-xl sm:text-2xl font-extrabold text-[#13202C] tracking-tight">
              قسم الحلواني والحلويات الشرقية
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-slate-600 flex flex-wrap items-center gap-2">
            <span className="font-semibold text-[#13202C] tabular-nums">
              {halawanyShops.length} حلواني معتمد
            </span>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span className="tabular-nums">{products.length} صنف طازج</span>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span>تورتات، جاتوهات، وحلويات شرقية في مرسى مطروح</span>
          </p>
        </div>

        <button
          type="button"
          onClick={onBackHome}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-[#13202C] text-xs font-bold transition-colors cursor-pointer whitespace-nowrap self-start sm:self-auto"
        >
          <span>العودة للرئيسية</span>
          <ArrowLeft className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Participating Confectioneries / Halawany Shops */}
      {filteredShops.length > 0 && (
        <div className="space-y-3.5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-extrabold text-[#13202C]">
              محلات الحلواني المشاركة
            </h2>
            <span className="text-xs font-semibold text-slate-500 tabular-nums">
              {filteredShops.length} محل
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredShops.map((shop) => {
              const openStatus = getRestaurantOpenStatus(shop);
              const liveRating = merchantRatingsMap[shop.merchantId];
              const ratingValue =
                liveRating && liveRating.count > 0
                  ? liveRating.average
                  : shop.initialRating ?? 0;
              const itemCount = products.filter((p) => p.merchantId === shop.merchantId).length;

              return (
                <article
                  key={shop.id}
                  onClick={() => onSelectShop(shop)}
                  className="group bg-white border border-slate-200/90 hover:border-[#C86D24]/70 rounded-2xl overflow-hidden shadow-2xs hover:shadow-md transition-all duration-200 cursor-pointer flex flex-col"
                >
                  <div className="relative h-36 w-full bg-[#13202C] overflow-hidden">
                    <img
                      src={shop.imageUrl}
                      alt={shop.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/15 to-transparent" />
                    <div className="absolute top-3 right-3 flex items-center gap-1.5">
                      <span
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                          openStatus.isOpen
                            ? 'bg-emerald-600 text-white'
                            : 'bg-rose-600 text-white'
                        }`}
                      >
                        {openStatus.label}
                      </span>
                    </div>
                    {ratingValue > 0 && (
                      <div className="absolute top-3 left-3 inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/95 text-[#13202C] text-xs font-extrabold tabular-nums shadow-xs">
                        <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-400" />
                        <span>{ratingValue.toFixed(1)}</span>
                      </div>
                    )}
                  </div>

                  <div className="p-4 pt-0 flex-1 flex flex-col justify-between gap-3">
                    <div>
                      <div className="flex items-end gap-3 -mt-8 relative z-10 mb-2.5">
                        <div className="w-16 h-16 rounded-xl bg-white p-0.5 shadow-md ring-2 ring-white overflow-hidden shrink-0">
                          <img
                            src={shop.logoUrl || shop.imageUrl}
                            alt={`شعار ${shop.name}`}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover rounded-[10px]"
                          />
                        </div>
                        <div className="min-w-0 pt-8">
                          <h3 className="font-display text-lg font-extrabold text-[#13202C] group-hover:text-[#C86D24] transition-colors truncate">
                            {shop.name}
                          </h3>
                          <p className="text-[11px] font-semibold text-[#C86D24]">
                            {shop.cuisineTag || 'حلواني وحلويات شرقية'}
                          </p>
                        </div>
                      </div>

                      <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                        {shop.description}
                      </p>

                      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          <Truck className="w-3.5 h-3.5 text-[#C86D24]" />
                          <span>{shop.deliveryTimeText || '20 - 60 دقيقة'}</span>
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 text-slate-400" />
                          <span>{openStatus.hoursLabel}</span>
                        </span>
                        {shop.address && (
                          <span className="inline-flex items-center gap-1 truncate max-w-full">
                            <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span className="truncate">{shop.address}</span>
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-600 tabular-nums">
                        {itemCount} صنف متاح
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs font-extrabold text-[#C86D24] group-hover:translate-x-[-2px] transition-transform">
                        <span>تصفح المنيو</span>
                        <ChevronLeft className="w-4 h-4" />
                      </span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* Filter Bar & Direct Products Grid */}
      <div className="space-y-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث عن تورتة، جاتوة، بسبوسة، أو اسم الحلواني..."
              className="w-full pr-9 pl-3 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-[#C86D24] focus:bg-white transition-colors"
            />
          </div>

          {sectionTabs.length > 1 && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-none">
              {sectionTabs.map((tab) => {
                const active = selectedSection === tab;
                return (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setSelectedSection(tab)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[#C86D24] text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200/80'
                    }`}
                  >
                    {tab}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {filteredProducts.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-sm text-slate-500">
            لا توجد منتجات مطابقة لبحثك في قسم الحلواني حالياً.
          </div>
        ) : (
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4 lg:gap-5">
            {filteredProducts.map((product, idx) => (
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
        )}
      </div>
    </section>
  );
}
