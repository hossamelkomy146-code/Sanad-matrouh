import { memo, useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  Heart,
  Package,
  Plus,
  Scale,
  Search,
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
import {
  MEAT_POULTRY_SUBSECTIONS,
  MeatPoultryIconKey,
  MeatPoultrySubSection,
} from '../data/meatPoultryProducts';

interface MeatPoultryMarketViewProps {
  products: Product[];
  paymentMethod: PaymentMethod;
  wishlistIdSet: Set<string>;
  ratingsMap: Record<string, ProductRatingSummary>;
  onViewDetails: (product: Product, selectedWeightKg?: number) => void;
  onQuickAdd: (product: Product, selectedWeightKg?: number) => void;
  onToggleWishlist: (product: Product) => void;
  onBackHome: () => void;
}

type SubFilterId = 'all' | MeatPoultrySubSection;
type MeatSort = 'featured' | 'price_asc' | 'price_desc' | 'offers_first';

interface SubBadgeTheme {
  text: string;
  bg: string;
  border: string;
  tileBg: string;
  tileRing: string;
}

function getMeatSubStyle(sub?: string): SubBadgeTheme {
  switch (sub) {
    case 'لحوم طازجة':
      return {
        text: 'text-[#9F1239]',
        bg: 'bg-rose-50',
        border: 'border-rose-300/90',
        tileBg: 'bg-rose-50',
        tileRing: 'ring-rose-400/70',
      };
    case 'دجاج مجهز':
      return {
        text: 'text-[#9A3412]',
        bg: 'bg-orange-50',
        border: 'border-orange-200/80',
        tileBg: 'bg-orange-50',
        tileRing: 'ring-orange-300/60',
      };
    case 'لحوم مجمدة مصنعة':
      return {
        text: 'text-[#881337]',
        bg: 'bg-rose-50',
        border: 'border-rose-200/80',
        tileBg: 'bg-rose-50',
        tileRing: 'ring-rose-300/60',
      };
    case 'دجاج مجمد مصنع':
      return {
        text: 'text-[#0369A1]',
        bg: 'bg-sky-50',
        border: 'border-sky-200/80',
        tileBg: 'bg-sky-50',
        tileRing: 'ring-sky-300/60',
      };
    case 'دجاج فريش':
      return {
        text: 'text-[#047857]',
        bg: 'bg-emerald-50',
        border: 'border-emerald-200/80',
        tileBg: 'bg-emerald-50',
        tileRing: 'ring-emerald-300/60',
      };
    case 'دجاج مجمد':
      return {
        text: 'text-[#1D4ED8]',
        bg: 'bg-blue-50',
        border: 'border-blue-200/80',
        tileBg: 'bg-blue-50',
        tileRing: 'ring-blue-300/60',
      };
    case 'كبد وقوانص':
      return {
        text: 'text-[#7F1D1D]',
        bg: 'bg-red-50',
        border: 'border-red-200/80',
        tileBg: 'bg-red-50',
        tileRing: 'ring-red-300/60',
      };
    case 'حمام وسمان':
      return {
        text: 'text-[#B45309]',
        bg: 'bg-amber-50',
        border: 'border-amber-200/80',
        tileBg: 'bg-amber-50',
        tileRing: 'ring-amber-300/60',
      };
    case 'رومي':
      return {
        text: 'text-[#6D28D9]',
        bg: 'bg-violet-50',
        border: 'border-violet-200/80',
        tileBg: 'bg-violet-50',
        tileRing: 'ring-violet-300/60',
      };
    default:
      return {
        text: 'text-[#13202C]',
        bg: 'bg-slate-100',
        border: 'border-slate-200',
        tileBg: 'bg-slate-100',
        tileRing: 'ring-slate-300/60',
      };
  }
}

/**
 * Brand-new original Sanad vector SVG icons for every Meat & Poultry category tile.
 * Designed from scratch so no outer icon resembles any external app.
 */
function MeatPoultryVectorIcon({
  iconKey,
  className = 'w-9 h-9',
}: {
  iconKey: MeatPoultryIconKey;
  className?: string;
}) {
  switch (iconKey) {
    case 'all':
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <rect x="4" y="4" width="40" height="40" rx="12" fill="#881337" fillOpacity="0.12" />
          {/* Stylized roast drumstick + butcher cleaver emblem */}
          <path
            d="M15 28c0-6.5 5.2-12 11.5-12 4.8 0 8.5 3.4 8.5 7.8 0 5.4-5.1 9.7-11.8 9.7-4.5 0-8.2-2.2-8.2-5.5Z"
            fill="#9F1239"
          />
          <path
            d="M21 20.5c2.2-1.2 5.2-1.2 7.4.3"
            stroke="#FDA4AF"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path
            d="M16 30.5l-5.2 4.3a2.2 2.2 0 1 1-2.8-3.4l5.2-4.2"
            stroke="#78350F"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          <circle cx="35.5" cy="13.5" r="3.5" fill="#F59E0B" />
          <path d="M35.5 11.5v4M33.5 13.5h4" stroke="#FFFBEB" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );

    case 'fresh_meat':
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          {/* Prime marbled butcher steak cut + emerald freshness leaf */}
          <path
            d="M11 26.5c0-7.2 5.4-13 13.2-13 7.6 0 13.8 4.4 13.8 11.2 0 6.5-5.6 11.8-13.5 11.8-7.8 0-13.5-3.6-13.5-10Z"
            fill="#BE123C"
            stroke="#881337"
            strokeWidth="2"
          />
          <path
            d="M14.5 26c0-4.8 3.7-8.8 9.4-8.8 5.4 0 9.6 2.8 9.6 7.4 0 4.2-3.9 7.8-9.5 7.8-5.6 0-9.5-2.3-9.5-6.4Z"
            fill="#E11D48"
            stroke="#FECDD3"
            strokeWidth="1.8"
          />
          {/* Marbling & bone highlight */}
          <ellipse cx="21" cy="24.5" rx="3.2" ry="2.2" fill="#FFF1F2" stroke="#FDA4AF" strokeWidth="1.2" />
          <path
            d="M27.5 22.5c1.8.8 3 2.4 2.8 4.2"
            stroke="#FFE4E6"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          {/* Freshness badge leaf */}
          <path
            d="M29.5 15.5c1.2-4.6 5.6-7 9.8-6.4-.4 4.4-3 8-7.8 8.3-1 .1-1.7-.6-2-1.9Z"
            fill="#10B981"
            stroke="#047857"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'prepared_chicken':
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          {/* Golden crispy chicken strips & breaded tender basket */}
          <path d="M12 24h24l-2.6 13.2A3 3 0 0 1 30.5 39.5h-13a3 3 0 0 1-2.9-2.3L12 24Z" fill="#EA580C" />
          <path d="M10.5 24h27" stroke="#9A3412" strokeWidth="2.6" strokeLinecap="round" />
          <rect x="14.5" y="13.5" width="6.5" height="12" rx="3.2" transform="rotate(-14 14.5 13.5)" fill="#F59E0B" stroke="#B45309" strokeWidth="1.5" />
          <rect x="21" y="11" width="6.8" height="14" rx="3.4" fill="#FBBF24" stroke="#B45309" strokeWidth="1.5" />
          <rect x="27.5" y="13.5" width="6.5" height="12" rx="3.2" transform="rotate(14 27.5 13.5)" fill="#F59E0B" stroke="#B45309" strokeWidth="1.5" />
          <path d="M18 30h12M19.5 34.5h9" stroke="#FFEDD5" strokeWidth="2" strokeLinecap="round" />
          <circle cx="24" cy="16" r="1" fill="#92400E" />
          <circle cx="25.5" cy="19.5" r="1" fill="#92400E" />
        </svg>
      );

    case 'processed_meat':
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          {/* Gourmet seared burger patty & butcher grill marks */}
          <ellipse cx="24" cy="31" rx="15" ry="6.5" fill="#7F1D1D" />
          <ellipse cx="24" cy="27" rx="15" ry="6.5" fill="#B91C1C" />
          <ellipse cx="24" cy="25.5" rx="13" ry="4.8" fill="#DC2626" />
          {/* Grill sear stripes */}
          <path d="M15 24.5l4 3M21 23l4.5 4M27.5 23l4.5 3.5" stroke="#450A0A" strokeWidth="2.1" strokeLinecap="round" />
          {/* Sizzling aroma lines */}
          <path d="M17 15c0-2 2-2 2-4M24 14c0-2 2-2 2-4M31 15c0-2 2-2 2-4" stroke="#F59E0B" strokeWidth="2" strokeLinecap="round" />
          <circle cx="36" cy="34" r="3" fill="#F97316" />
          <circle cx="12" cy="34" r="2.2" fill="#FB923C" />
        </svg>
      );

    case 'frozen_processed_chicken':
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          {/* Crispy breaded drumstick + crisp ice crystal */}
          <path
            d="M17.5 26.5c-2.5-3.2-1.8-8.2 1.8-11.2 3.8-3.2 9.4-2.8 12.2.8 2.6 3.3 1.7 8.4-2.1 11.4-2.8 2.2-7.2 2.4-10.3.6l-6.3 5.2a2.4 2.4 0 1 1-3.1-3.6l6.1-5.1"
            fill="#F59E0B"
            stroke="#9A3412"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <circle cx="24" cy="18.5" r="1.3" fill="#FFFBEB" />
          <circle cx="28" cy="21" r="1.1" fill="#FFFBEB" />
          <circle cx="22" cy="22.5" r="1.1" fill="#FFFBEB" />
          {/* Frost badge */}
          <circle cx="35.5" cy="33.5" r="7.5" fill="#E0F2FE" stroke="#0284C7" strokeWidth="1.8" />
          <path
            d="M35.5 28.5v10M30.5 33.5h10M32 30l7 7M39 30l-7 7"
            stroke="#0369A1"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </svg>
      );

    case 'fresh_chicken':
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          {/* Fresh farm chicken silhouette + crisp green leaf */}
          <path
            d="M12 29c0-6.8 5.2-11.5 12-11.5 5.4 0 9.2 2.6 10.6 6.8.7 2.2 2.4 3.4 4.2 3.4-1.3 4.6-6.2 8.3-13.8 8.3-7.6 0-13-2.6-13-7Z"
            fill="#FEF3C7"
            stroke="#B45309"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path d="M18 27.5c2.2 2 6.8 2 9.4-.4" stroke="#D97706" strokeWidth="1.9" strokeLinecap="round" />
          <circle cx="17.5" cy="23" r="1.4" fill="#92400E" />
          {/* Freshness emerald leaf */}
          <path
            d="M27 17.5c1.2-5.4 6.4-8.2 11.2-7.5-.4 5-3.4 9.2-8.8 9.6-1.1.1-2-.7-2.4-2.1Z"
            fill="#10B981"
            stroke="#047857"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path d="M28.5 17.5l6.8-5.2" stroke="#ECFDF5" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );

    case 'frozen_chicken':
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          {/* Chilled icy shield with snowflake & poultry badge */}
          <rect x="8" y="9" width="32" height="30" rx="10" fill="#DBEAFE" stroke="#2563EB" strokeWidth="2" />
          <path
            d="M24 14v20M14 24h20M16.9 16.9l14.2 14.2M31.1 16.9L16.9 31.1"
            stroke="#1D4ED8"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <circle cx="24" cy="24" r="4.5" fill="#EFF6FF" stroke="#1D4ED8" strokeWidth="2" />
          <circle cx="24" cy="24" r="1.6" fill="#2563EB" />
        </svg>
      );

    case 'liver_gizzards':
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          {/* Butcher tray with giblets & fresh herb */}
          <rect x="7" y="17" width="34" height="20" rx="7" fill="#FEE2E2" stroke="#991B1B" strokeWidth="2" />
          <path
            d="M15.5 29.5c-2.2-2.2-2-5.8.4-7.5 2.1-1.5 5.1-.8 6.4 1.3 1.4-2.1 4.5-2.6 6.5-1 2.2 1.8 2.3 5.2.1 7.3-2.4 2.2-5.2 3.1-6.7 3.7-1.5-.6-4.4-1.6-6.7-3.8Z"
            fill="#991B1B"
          />
          <path d="M17.5 24.5c1-1 2.4-1.1 3.4-.3" stroke="#FCA5A5" strokeWidth="1.5" strokeLinecap="round" />
          {/* Fresh herb sprig */}
          <path d="M31.5 19c1.2-4 4.4-6.4 8-6.2-.5 3.6-2.8 6.4-6.4 7" fill="#10B981" stroke="#065F46" strokeWidth="1.5" />
        </svg>
      );

    case 'pigeon_quail':
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          {/* Graceful stylized pigeon/quail bird silhouette */}
          <path
            d="M11 33c2.5-4.5 6.8-6.4 9.5-10.2 1.8-2.5 1.8-6.4 4.2-8.8 2.2-2.2 5.6-2.2 7.5-.4 1.2 1.1 1.6 2.8 1.2 4.3l3.6 1.2-3.4 2.1c-.4 6.6-5.4 13.8-13.2 14.8-3.8.5-7.4-.4-9.4-3Z"
            fill="#FDE68A"
            stroke="#B45309"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path d="M18.5 28c3.6-1 6.8-3.6 8.5-7.4" stroke="#D97706" strokeWidth="2" strokeLinecap="round" />
          <circle cx="29.5" cy="17.2" r="1.4" fill="#78350F" />
          <path d="M22 36v4M27 35.5v4.5" stroke="#B45309" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );

    case 'turkey':
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          {/* Regal turkey crest with fan tail feathers */}
          <path d="M12 29c-2.5-6.5 1.5-15.5 12-16.5 10.5 1 14.5 10 12 16.5" fill="#DDD6FE" stroke="#6D28D9" strokeWidth="2" />
          <path d="M24 12.5v13M16.5 16l5.5 10M31.5 16l-5.5 10" stroke="#7C3AED" strokeWidth="1.6" strokeLinecap="round" />
          <ellipse cx="24" cy="30.5" rx="9.5" ry="7" fill="#7C3AED" stroke="#4C1D95" strokeWidth="1.8" />
          <circle cx="24" cy="24" r="4.2" fill="#A78BFA" stroke="#4C1D95" strokeWidth="1.6" />
          <path d="M24 25.5l1.5 2.5h-3l1.5-2.5Z" fill="#F59E0B" />
          <path d="M26 26.5c.8 1.2.6 2.8-.4 3.4" stroke="#E11D48" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
  }
}

interface SanadMeatPoultryCardProps {
  product: Product;
  paymentMethod: PaymentMethod;
  isWishlisted: boolean;
  onViewDetails: (product: Product, selectedWeightKg?: number) => void;
  onQuickAdd: (product: Product, selectedWeightKg?: number) => void;
  onToggleWishlist: (product: Product) => void;
}

const SanadMeatPoultryCard = memo(function SanadMeatPoultryCard({
  product,
  paymentMethod,
  isWishlisted,
  onViewDetails,
  onQuickAdd,
  onToggleWishlist,
}: SanadMeatPoultryCardProps) {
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

  const discountPct =
    compareFinalPrice && compareFinalPrice > finalPrice
      ? Math.round(((compareFinalPrice - finalPrice) / compareFinalPrice) * 100)
      : 0;

  const monthlyInstallment =
    paymentMethod === 'installment3'
      ? calculateMonthlyAmount(finalPrice, paymentMethod)
      : 0;

  const subStyle = getMeatSubStyle(product.menuCategory);
  const activeWeightOpt = WEIGHT_OPTIONS.find((opt) => opt.kg === selectedWeightKg) ?? WEIGHT_OPTIONS[2];

  const handleAdd = () => {
    onQuickAdd(product, weightBased ? selectedWeightKg : undefined);
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 950);
  };

  return (
    <article
      className={`group relative flex flex-col rounded-2xl border bg-white overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_14px_30px_-14px_rgba(68,18,28,0.24)] ${
        discountPct > 0
          ? 'border-rose-300/90 hover:border-[#881337]'
          : 'border-slate-200/85 hover:border-rose-300/80'
      }`}
    >
      {/* Pure White Product Stage (#FFFFFF with crisp product photo preserved as-is) */}
      <div className="relative aspect-square w-full bg-white overflow-hidden border-b border-slate-100/90">
        <button
          type="button"
          onClick={() => onViewDetails(product, weightBased ? selectedWeightKg : undefined)}
          aria-label={`عرض تفاصيل ${product.name}`}
          className="w-full h-full flex items-center justify-center p-2.5 sm:p-3 bg-white cursor-pointer"
        >
          {!imgError && product.imageUrl ? (
            <img
              src={product.imageUrl}
              alt={product.name}
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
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

        {/* Sanad Crimson Offer Badge */}
        {discountPct > 0 && (
          <div className="absolute top-2 right-2 pointer-events-none">
            <span className="inline-flex items-center gap-1 rounded-lg bg-[#9F1239] px-2 py-0.5 text-[10px] font-bold text-white shadow-sm">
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
              ? 'bg-rose-600 border-rose-600 text-white shadow-sm scale-105'
              : 'bg-white/95 border-slate-200/90 text-slate-500 hover:text-rose-600 hover:border-rose-200'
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
            <span className="truncate">{product.menuCategory || 'الدواجن واللحوم'}</span>
          </span>
          {weightBased ? (
            <span className="text-[10px] font-bold text-[#9F1239] bg-rose-50 border border-rose-200/80 rounded-md px-1.5 py-0.5 shrink-0">
              {activeWeightOpt.label}
            </span>
          ) : (
            product.unitLabel && (
              <span className="text-[10px] font-semibold text-slate-500 bg-slate-50 border border-slate-200/70 rounded-md px-1.5 py-0.5 shrink-0">
                {product.unitLabel}
              </span>
            )
          )}
        </div>

        {/* Exact Product Title */}
        <button
          type="button"
          onClick={() => onViewDetails(product, weightBased ? selectedWeightKg : undefined)}
          className="text-right cursor-pointer mb-2"
        >
          <h3 className="text-[13px] sm:text-sm font-bold text-[#13202C] leading-snug line-clamp-2 min-h-[2.45rem] group-hover:text-[#9F1239] transition-colors">
            {product.name}
          </h3>
        </button>

        {/* Weight Selector for Fresh Meats (ربع كيلو · نص كيلو · كيلو · 2 كيلو) */}
        {weightBased && (
          <div className="mb-2.5 pt-0.5">
            <div className="flex items-center justify-between gap-1 text-[10px] font-semibold text-slate-500 mb-1.5">
              <span className="inline-flex items-center gap-1">
                <Scale className="w-3 h-3 text-[#9F1239]" />
                <span>اختر الوزن:</span>
              </span>
              <span className="font-mono-nums text-[10px] text-slate-400">
                {formatEGP(calculateWeightedUnitPrice(product.basePrice, paymentMethod, 1))} / كيلو
              </span>
            </div>
            <div className="grid grid-cols-4 gap-1">
              {WEIGHT_OPTIONS.map((opt) => {
                const active = selectedWeightKg === opt.kg;
                return (
                  <button
                    key={opt.kg}
                    type="button"
                    onClick={() => setSelectedWeightKg(opt.kg)}
                    className={`py-1 rounded-lg text-[9.5px] font-bold border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#9F1239] text-white border-[#9F1239] shadow-2xs'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-rose-300 hover:text-[#9F1239]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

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
              <div className="text-[10px] font-semibold text-[#9F1239] mt-0.5 truncate">
                {formatEGP(monthlyInstallment)} / شهر
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handleAdd}
            className={`shrink-0 inline-flex items-center justify-center gap-1 rounded-xl px-3 py-2 text-xs font-bold transition-all cursor-pointer shadow-xs ${
              justAdded
                ? 'bg-emerald-600 text-white'
                : 'bg-[#13202C] text-white hover:bg-[#9F1239] active:scale-95'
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

export function MeatPoultryMarketView({
  products,
  paymentMethod,
  wishlistIdSet,
  onViewDetails,
  onQuickAdd,
  onToggleWishlist,
  onBackHome,
}: MeatPoultryMarketViewProps) {
  const [activeSub, setActiveSub] = useState<SubFilterId>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<MeatSort>('featured');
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
      : MEAT_POULTRY_SUBSECTIONS.find((s) => s.id === activeSub) || null;

  return (
    <section className="space-y-6 pb-8">
      {/* Sanad Deep Butcher Crimson & Smoked Charcoal Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-l from-[#1E1015] via-[#451320] to-[#7F1D2C] text-white shadow-[0_20px_44px_-22px_rgba(68,18,28,0.58)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -left-24 w-72 h-72 rounded-full bg-rose-400/15 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 right-1/3 w-72 h-72 rounded-full bg-amber-400/12 blur-3xl"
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
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400/15 border border-amber-300/30 px-3 py-1.5 text-[11px] font-bold text-amber-100">
                <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                <span>سوق سند · الدواجن واللحوم والمجمدات</span>
              </span>
            </div>

            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                الدواجن واللحوم
              </h1>
              <p className="text-xs sm:text-sm text-rose-100/85 mt-1.5 leading-relaxed">
                لحوم بلدي طازجة بالوزن (بقري صافي، مفروم، بفتيك، كبدة، ممبار، ضاني وموزة) مع تشكيلة
                كاملة من الدجاج الفريش والمجمد والمجهز واللحوم المصنعة من أشهر العلامات.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1 text-xs">
              <div className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 border border-white/15 px-3 py-1.5">
                <span className="font-mono-nums font-bold text-white">{products.length}</span>
                <span className="text-rose-100/80">منتج</span>
              </div>
              <div className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 border border-white/15 px-3 py-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                <span className="font-mono-nums font-bold text-white">
                  {MEAT_POULTRY_SUBSECTIONS.length}
                </span>
                <span className="text-rose-100/80">أقسام فرعية</span>
              </div>
              {totalOffers > 0 && (
                <button
                  type="button"
                  onClick={() => setOffersOnly((prev) => !prev)}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 font-bold transition-all cursor-pointer ${
                    offersOnly
                      ? 'bg-amber-500 border-amber-300 text-slate-950 shadow-sm'
                      : 'bg-rose-500/25 border-rose-300/35 text-rose-100 hover:bg-rose-500/35'
                  }`}
                >
                  <Tag className="w-3.5 h-3.5" />
                  <span className="font-mono-nums">{totalOffers}</span>
                  <span>عرض خاص</span>
                </button>
              )}
            </div>
          </div>

          {/* Original Custom Sanad Vector Showcase Crest (distinct from source app) */}
          <div className="hidden sm:flex shrink-0 items-center justify-center">
            <div className="rounded-2xl border border-white/15 bg-white/10 backdrop-blur-sm px-5 py-4 flex items-center gap-4 shadow-lg">
              <div className="grid grid-cols-2 gap-2">
                <div className="w-12 h-12 rounded-xl bg-white/95 flex items-center justify-center shadow-xs">
                  <MeatPoultryVectorIcon iconKey="fresh_meat" className="w-9 h-9" />
                </div>
                <div className="w-12 h-12 rounded-xl bg-white/95 flex items-center justify-center shadow-xs">
                  <MeatPoultryVectorIcon iconKey="fresh_chicken" className="w-9 h-9" />
                </div>
                <div className="w-12 h-12 rounded-xl bg-white/95 flex items-center justify-center shadow-xs">
                  <MeatPoultryVectorIcon iconKey="processed_meat" className="w-9 h-9" />
                </div>
                <div className="w-12 h-12 rounded-xl bg-white/95 flex items-center justify-center shadow-xs">
                  <MeatPoultryVectorIcon iconKey="prepared_chicken" className="w-9 h-9" />
                </div>
              </div>
              <div className="text-right space-y-1 max-w-[130px]">
                <div className="text-xs font-extrabold text-amber-200">جودة وتبريد مضمون</div>
                <p className="text-[11px] text-rose-100/80 leading-snug">
                  فريش ومجمد ومجهز من أشهر العلامات التجارية
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Original Vector Sub-Filter Strip */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm sm:text-base font-extrabold text-[#13202C]">
            تصفح حسب القسم
          </h2>
          {activeSub !== 'all' && (
            <button
              type="button"
              onClick={() => setActiveSub('all')}
              className="text-xs font-bold text-[#9F1239] hover:text-[#C86D24] transition-colors cursor-pointer"
            >
              عرض كل المنتجات ({products.length})
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 sm:gap-3">
          {/* All Meat & Poultry Card */}
          <button
            type="button"
            onClick={() => setActiveSub('all')}
            className={`group flex items-center gap-3 text-right rounded-2xl border p-2.5 sm:p-3 transition-all cursor-pointer ${
              activeSub === 'all'
                ? 'bg-[#2B1218] border-[#2B1218] text-white shadow-md ring-2 ring-rose-400/40'
                : 'bg-white border-slate-200/90 text-[#13202C] hover:border-rose-300 hover:shadow-sm'
            }`}
          >
            <div
              className={`w-12 h-12 shrink-0 rounded-xl flex items-center justify-center transition-colors ${
                activeSub === 'all' ? 'bg-white/95 shadow-2xs' : 'bg-rose-50 group-hover:bg-rose-100/70'
              }`}
            >
              <MeatPoultryVectorIcon iconKey="all" className="w-9 h-9" />
            </div>
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-extrabold leading-tight">الكل</div>
              <div
                className={`text-[11px] font-mono-nums mt-0.5 ${
                  activeSub === 'all' ? 'text-rose-200' : 'text-slate-500'
                }`}
              >
                {products.length} منتج
              </div>
            </div>
          </button>

          {/* 8 Subcategories with Brand-New Original Vector Icons */}
          {MEAT_POULTRY_SUBSECTIONS.map((sub) => {
            const isActive = activeSub === sub.id;
            const count = subsectionCounts[sub.id] || 0;
            const theme = getMeatSubStyle(sub.id);
            return (
              <button
                key={sub.id}
                type="button"
                onClick={() => setActiveSub(sub.id)}
                className={`group flex items-center gap-3 text-right rounded-2xl border p-2.5 sm:p-3 transition-all cursor-pointer ${
                  isActive
                    ? `bg-[#2B1218] border-[#2B1218] text-white shadow-md ring-2 ${theme.tileRing}`
                    : 'bg-white border-slate-200/90 text-[#13202C] hover:border-rose-300 hover:shadow-sm'
                }`}
              >
                <div
                  className={`w-12 h-12 shrink-0 rounded-xl flex items-center justify-center border transition-transform duration-200 group-hover:scale-105 ${
                    isActive
                      ? 'bg-white border-white/40 shadow-2xs'
                      : `${theme.tileBg} ${theme.border}`
                  }`}
                >
                  <MeatPoultryVectorIcon iconKey={sub.iconKey} className="w-9 h-9" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-extrabold leading-tight truncate">
                    {sub.label}
                  </div>
                  <div
                    className={`text-[11px] font-mono-nums mt-0.5 ${
                      isActive ? 'text-rose-200' : 'text-slate-500'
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
            placeholder="ابحث بالاسم أو الماركة (بقري صافي، مفروم، بفتيك، كبدة، ممبار، ضاني، موزة، أطياب، حلواني، كوكي...)"
            className="w-full rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white pr-10 pl-9 py-2.5 text-xs sm:text-sm text-[#13202C] placeholder:text-slate-400 focus:outline-none focus:border-[#9F1239] focus:ring-2 focus:ring-rose-500/15 transition-all"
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
                  ? 'bg-[#9F1239] border-[#9F1239] text-white shadow-xs'
                  : 'bg-white border-slate-200 text-slate-700 hover:border-rose-300 hover:text-[#9F1239]'
              }`}
            >
              <Tag className="w-3.5 h-3.5" />
              <span>العروض فقط ({totalOffers})</span>
            </button>
          )}

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as MeatSort)}
            aria-label="ترتيب الدواجن واللحوم"
            className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs font-bold text-[#13202C] focus:outline-none focus:border-[#9F1239] cursor-pointer"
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
            {activeSubMeta ? activeSubMeta.label : 'جميع منتجات الدواجن واللحوم'}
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
            <SanadMeatPoultryCard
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
          <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-50 flex items-center justify-center">
            <MeatPoultryVectorIcon iconKey="all" className="w-10 h-10" />
          </div>
          <h3 className="text-base font-extrabold text-[#13202C]">
            لا توجد منتجات مطابقة لبحثك
          </h3>
          <p className="text-xs text-slate-500">
            جرّب مسح نص البحث أو عرض جميع أصناف الدواجن واللحوم.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setActiveSub('all');
              setOffersOnly(false);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#2B1218] hover:bg-[#9F1239] text-white px-4 py-2 text-xs font-bold transition-colors cursor-pointer"
          >
            إعادة ضبط التصفية
          </button>
        </div>
      )}
    </section>
  );
}
