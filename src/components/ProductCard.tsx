import { memo, useState } from 'react';
import { motion } from 'motion/react';
import { Check, Heart, Package, Plus, Scale, Share2, Star, Store } from 'lucide-react';
import {
  formatWeightLabel,
  getCategoryName,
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
import { OfferCountdownTimer } from './OfferCountdownTimer';
import { hasMealCustomizations } from '../utils/restaurantHelpers';
import { buildProductSharePayload, shareAppContent } from '../utils/appExperience';

interface ProductCardProps {
  product: Product;
  paymentMethod: PaymentMethod;
  onViewDetails: (product: Product, selectedWeightKg?: number) => void;
  onQuickAdd: (product: Product, selectedWeightKg?: number) => void;
  isWishlisted: boolean;
  onToggleWishlist: (product: Product) => void;
  ratingSummary?: ProductRatingSummary;
  onSelectMerchant?: (merchantId: string) => void;
  showOfferCountdown?: boolean;
  revealIndex?: number;
}

export const ProductCard = memo(function ProductCard({
  product,
  paymentMethod,
  onViewDetails,
  onQuickAdd,
  isWishlisted,
  onToggleWishlist,
  ratingSummary,
  onSelectMerchant,
  showOfferCountdown = true,
  revealIndex = 0,
}: ProductCardProps) {
  const [imgError, setImgError] = useState(false);
  const [selectedWeightKg, setSelectedWeightKg] = useState<number>(1);
  const [justAdded, setJustAdded] = useState(false);
  const [shareFeedback, setShareFeedback] = useState<'shared' | 'copied' | null>(null);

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

  const isUnpriced = !Number.isFinite(product.basePrice) || product.basePrice <= 0;
  const isOutOfStock = product.stock <= 0;
  const isOfferCard = !isUnpriced && product.isOnOffer && showOfferCountdown;
  const customizableMeal = hasMealCustomizations(product);

  const staggerDelay = (revealIndex % 2) * 0.065;

  return (
    <motion.article
      initial={{ opacity: 0, y: 20, scale: 0.96 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      viewport={{ once: true, amount: 0.08 }}
      whileHover={{ y: -5, scale: 1.015 }}
      whileTap={{ scale: 0.985 }}
      transition={{
        opacity: { duration: 0.28, delay: staggerDelay, ease: [0.16, 1, 0.3, 1] },
        y: { type: 'spring', stiffness: 320, damping: 24, delay: staggerDelay },
        scale: { type: 'spring', stiffness: 360, damping: 24 },
      }}
      className={`sanad-card-perf group bg-white rounded-xl sm:rounded-2xl overflow-hidden flex flex-col transition-shadow duration-200 min-w-0 border will-change-transform ${
        isOfferCard
          ? 'border-amber-200/90 hover:border-[#C86D24]/80 hover:shadow-[0_12px_28px_-10px_rgba(200,109,36,0.28)]'
          : 'border-slate-200/90 hover:border-[#C86D24]/45 hover:shadow-[0_12px_26px_-12px_rgba(19,32,44,0.2)]'
      }`}
    >
      {/* Uniform Product Image Container with Glint Sweep, Wishlist Action & Resilient Fallback */}
      <div
        className={`sanad-product-glint relative aspect-square sm:aspect-[4/3] w-full overflow-hidden ${
          product.id.startsWith('sanad_fv_') ||
          product.id.startsWith('sanad_dairy_') ||
          product.id.startsWith('sanad_cold_') ||
          product.id.startsWith('sanad_hot_') ||
          product.id.startsWith('sanad_milk_') ||
          product.id.startsWith('sanad_fish_') ||
          product.id.startsWith('sanad_cook_') ||
          product.id.startsWith('sanad_water_') ||
          product.id.startsWith('sanad_clean_') ||
          product.id.startsWith('sanad_tis_') ||
          product.id.startsWith('sanad_snk_') ||
          product.id.startsWith('sanad_sauce_') ||
          product.id.startsWith('sanad_mob_') ||
          product.id.startsWith('tp_') ||
          product.id.startsWith('negro_') ||
          (product.id.startsWith('split_') && !product.isOnOffer) ||
          (product.id.startsWith('fourte_') && !product.isOnOffer) ||
          (product.id.startsWith('donutsaya_') &&
            product.id !== 'donutsaya_box_best_seller' &&
            product.id !== 'donutsaya_box_el_lamma') ||
          (product.id.startsWith('saber_') && product.id !== 'saber_torta_heart') ||
          product.category === 'mobile_accessories'
            ? 'bg-white p-2.5'
            : 'bg-[#F1F3F5]'
        }`}
      >
        <button
          type="button"
          onClick={() => onViewDetails(product, weightBased ? selectedWeightKg : undefined)}
          aria-label={`عرض تفاصيل ${product.name}`}
          className="w-full h-full block text-right cursor-pointer"
        >
          {!imgError && product.imageUrl ? (
            <img
              src={product.imageUrl}
              alt={product.name}
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className={`w-full h-full transition-transform duration-300 ease-out group-hover:scale-[1.07] group-hover:-rotate-[0.8deg] ${
                product.id.startsWith('sanad_fv_') ||
                product.id.startsWith('sanad_dairy_') ||
                product.id.startsWith('sanad_cold_') ||
                product.id.startsWith('sanad_hot_') ||
                product.id.startsWith('sanad_milk_') ||
                product.id.startsWith('sanad_fish_') ||
                product.id.startsWith('sanad_cook_') ||
                product.id.startsWith('sanad_water_') ||
                product.id.startsWith('sanad_clean_') ||
                product.id.startsWith('sanad_tis_') ||
                product.id.startsWith('sanad_snk_') ||
                product.id.startsWith('sanad_sauce_') ||
                product.id.startsWith('sanad_mob_') ||
                product.id.startsWith('tp_') ||
                product.id.startsWith('negro_') ||
                (product.id.startsWith('split_') && !product.isOnOffer) ||
                (product.id.startsWith('fourte_') && !product.isOnOffer) ||
                (product.id.startsWith('donutsaya_') &&
                  product.id !== 'donutsaya_box_best_seller' &&
                  product.id !== 'donutsaya_box_el_lamma') ||
                (product.id.startsWith('saber_') && product.id !== 'saber_torta_heart') ||
                product.category === 'mobile_accessories'
                  ? 'object-contain'
                  : 'object-cover'
              }`}
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-100 to-slate-200 text-slate-500 p-2 sm:p-4">
              <Package className="w-6 h-6 sm:w-8 sm:h-8 mb-1 sm:mb-2 text-[#13202C]/60" />
              <span className="text-[10px] sm:text-xs font-medium text-center line-clamp-2">
                {product.name}
              </span>
            </div>
          )}
        </button>

        {/* Floating Quick Actions: Favorite & Web Share */}
        <div className="absolute top-1.5 left-1.5 sm:top-3 sm:left-3 z-10 flex flex-col gap-1 sm:gap-1.5">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleWishlist(product);
            }}
            aria-pressed={isWishlisted}
            aria-label={isWishlisted ? `إزالة ${product.name} من المفضلة` : `إضافة ${product.name} إلى المفضلة`}
            title={isWishlisted ? 'إزالة من المفضلة' : 'إضافة إلى المفضلة'}
            className={`w-7 h-7 sm:w-9 sm:h-9 rounded-full border flex items-center justify-center transition-all duration-150 active:scale-90 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C86D24] ${
              isWishlisted
                ? 'bg-white border-rose-200 text-rose-600 shadow-sm'
                : 'bg-white/95 border-slate-200/80 text-slate-600 hover:text-rose-600 hover:border-rose-200 shadow-xs'
            }`}
          >
            <Heart
              className={`w-3.5 h-3.5 sm:w-4 sm:h-4 transition-transform duration-150 ${
                isWishlisted ? 'fill-rose-600 text-rose-600 scale-105' : ''
              }`}
            />
          </button>

          <button
            type="button"
            onClick={async (e) => {
              e.stopPropagation();
              const payload = buildProductSharePayload(product, formatEGP(finalPrice));
              const outcome = await shareAppContent({
                title: payload.title,
                text: payload.text,
                url: payload.url,
              });
              if (outcome === 'shared' || outcome === 'copied') {
                setShareFeedback(outcome);
                window.setTimeout(() => setShareFeedback(null), 1800);
              }
            }}
            aria-label={`مشاركة ${product.name}`}
            title={
              shareFeedback === 'copied'
                ? 'تم نسخ رابط المنتج'
                : shareFeedback === 'shared'
                  ? 'تمت المشاركة'
                  : 'مشاركة رابط المنتج'
            }
            className={`w-7 h-7 sm:w-9 sm:h-9 rounded-full border flex items-center justify-center transition-all duration-150 active:scale-90 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C86D24] ${
              shareFeedback
                ? 'bg-emerald-600 border-emerald-600 text-white shadow-sm'
                : 'bg-white/95 border-slate-200/80 text-slate-600 hover:text-[#C86D24] hover:border-[#C86D24]/40 shadow-xs'
            }`}
          >
            {shareFeedback ? (
              <Check className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            ) : (
              <Share2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            )}
          </button>
        </div>
      </div>

      {/* Live Offer Expiration Countdown Strip on Offer Cards */}
      {isOfferCard && (
        <OfferCountdownTimer
          variant="card"
          product={product}
          savingsPercent={savingsPercent}
        />
      )}

      {/* Clean Unboxed Card Metadata, Weight Selector & Direct Final Price */}
      <div className="p-2.5 sm:p-3.5 lg:p-4 flex-1 flex flex-col min-w-0">
        <div className="flex flex-wrap items-center gap-1 sm:gap-1.5 text-[10.5px] sm:text-xs text-slate-500 mb-1 sm:mb-1.5 min-w-0">
          <span className="leading-snug break-words">{getCategoryName(product.category)}</span>
          <span aria-hidden="true" className="hidden sm:inline">·</span>
          <span className="hidden sm:inline shrink-0">
            {weightBased ? formatWeightLabel(selectedWeightKg) : product.unitLabel}
          </span>
          {ratingSummary && ratingSummary.count > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-0.5 font-mono-nums font-semibold text-[#13202C] shrink-0">
                <Star className="w-3 h-3 sm:w-3.5 sm:h-3.5 fill-amber-400 text-amber-400" />
                <span>{ratingSummary.average.toFixed(1)}</span>
                <span className="hidden sm:inline text-[11px] font-normal text-slate-400">
                  ({ratingSummary.count})
                </span>
              </span>
            </>
          )}
          {product.isOnOffer && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-[#C86D24] font-bold shrink-0">
                {savingsPercent ? `وفر ${savingsPercent}%` : 'عرض خاص'}
              </span>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => onViewDetails(product, weightBased ? selectedWeightKg : undefined)}
          className="text-right font-display text-xs sm:text-sm lg:text-base font-bold text-[#13202C] leading-snug line-clamp-2 hover:text-[#C86D24] transition-colors cursor-pointer"
        >
          {product.name}
        </button>

        {product.merchantId && product.merchantShopName && (
          <div className="mt-0.5 sm:mt-1 min-w-0">
            {onSelectMerchant ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectMerchant(product.merchantId!);
                }}
                className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold text-[#C86D24] hover:underline cursor-pointer max-w-full"
              >
                <Store className="w-2.5 h-2.5 sm:w-3 sm:h-3 shrink-0" />
                <span className="truncate">متجر: {product.merchantShopName}</span>
              </button>
            ) : (
              <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold text-[#C86D24] max-w-full">
                <Store className="w-2.5 h-2.5 sm:w-3 sm:h-3 shrink-0" />
                <span className="truncate">متجر: {product.merchantShopName}</span>
              </span>
            )}
          </div>
        )}

        <p className="hidden sm:line-clamp-2 mt-1.5 text-xs text-slate-500 leading-relaxed">
          {product.description}
        </p>

        {/* Weight Selection Controls for Fruits, Vegetables, Meats & Spices */}
        {weightBased && (
          <div className="mt-2 sm:mt-3 space-y-1 sm:space-y-1.5">
            <div className="hidden sm:flex items-center gap-1 text-[11px] font-semibold text-slate-500">
              <Scale className="w-3 h-3 text-[#C86D24]" />
              <span>اختر الوزن:</span>
            </div>
            <div
              role="group"
              aria-label={`اختر الوزن لـ ${product.name}`}
              className="grid grid-cols-2 sm:grid-cols-4 gap-0.5 sm:gap-1 p-0.5 sm:p-1 bg-slate-100 rounded-md sm:rounded-lg"
            >
              {WEIGHT_OPTIONS.map((opt) => {
                const active = selectedWeightKg === opt.kg;
                return (
                  <button
                    key={opt.kg}
                    type="button"
                    onClick={() => setSelectedWeightKg(opt.kg)}
                    aria-pressed={active}
                    className={`py-1 sm:py-1.5 px-0.5 sm:px-1 text-[9px] sm:text-[11px] font-semibold rounded sm:rounded-md transition-colors whitespace-nowrap truncate cursor-pointer ${
                      active
                        ? 'bg-[#13202C] text-white shadow-2xs'
                        : 'text-slate-600 hover:text-[#13202C] hover:bg-white/70'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="mt-auto pt-2.5 sm:pt-4 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
          <div className="min-w-0">
            {isUnpriced ? (
              <div>
                <span className="inline-block text-xs sm:text-sm font-bold text-slate-500">
                  السعر غير محدد بعد
                </span>
                <div className="text-[10px] sm:text-[11px] text-slate-400 mt-0.5">
                  سيتم التسعير قريباً
                </div>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-baseline gap-1.5 sm:gap-2">
                  <span className="font-mono-nums text-sm sm:text-base lg:text-lg font-extrabold text-[#13202C] tabular-nums">
                    {formatEGP(finalPrice)}
                  </span>
                  {compareFinalPrice && (
                    <span className="font-mono-nums text-[11px] sm:text-xs text-slate-400 line-through tabular-nums">
                      {formatEGP(compareFinalPrice)}
                    </span>
                  )}
                </div>
                {monthlyPrice ? (
                  <div className="text-[10px] sm:text-[11px] font-medium text-[#C86D24] tabular-nums mt-0.5 truncate">
                    {formatEGP(monthlyPrice)}/شهر × 3
                  </div>
                ) : isOutOfStock ? (
                  <div className="text-[10px] sm:text-[11px] text-rose-600 font-medium mt-0.5">
                    غير متوفر
                  </div>
                ) : (
                  <div className="hidden sm:block text-[11px] text-slate-500 mt-0.5 truncate">
                    {weightBased
                      ? `السعر لـ ${formatWeightLabel(selectedWeightKg)}`
                      : 'السعر النهائي الشامل'}
                  </div>
                )}
              </>
            )}
          </div>

          <button
            type="button"
            disabled={isOutOfStock || isUnpriced}
            onClick={() => {
              if (isUnpriced) return;
              onQuickAdd(product, weightBased ? selectedWeightKg : undefined);
              if (!customizableMeal) {
                setJustAdded(true);
                window.setTimeout(() => setJustAdded(false), 950);
              }
            }}
            className={`w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3.5 py-2 text-[11px] sm:text-xs font-bold text-white rounded-lg disabled:bg-slate-300 disabled:text-slate-600 disabled:cursor-not-allowed transition-all duration-200 active:scale-92 whitespace-nowrap shrink-0 cursor-pointer ${
              justAdded
                ? 'bg-emerald-600 scale-[1.03] shadow-sm'
                : 'bg-[#C86D24] hover:bg-[#AE5D1D] group-hover:shadow-sm'
            }`}
          >
            {justAdded ? (
              <Check className="w-3.5 h-3.5 shrink-0" />
            ) : !isUnpriced ? (
              <Plus className="w-3.5 h-3.5 shrink-0 transition-transform duration-200 group-hover:rotate-90" />
            ) : null}
            <span>
              {isUnpriced
                ? 'قريباً'
                : justAdded
                  ? 'تمت الإضافة'
                  : customizableMeal
                    ? 'اختر الإضافات'
                    : isOfferCard
                      ? 'اطلب العرض'
                      : 'أضف للسلة'}
            </span>
          </button>
        </div>
      </div>
    </motion.article>
  );
});
