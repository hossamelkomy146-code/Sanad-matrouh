import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  BellRing,
  Check,
  Clock,
  Copy,
  CreditCard,
  Heart,
  MessageSquare,
  Minus,
  Package,
  Plus,
  RotateCcw,
  Scale,
  Send,
  Share2,
  ShoppingBag,
  Shuffle,
  Smartphone,
  Star,
  Store,
  Trash2,
  Wallet,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { invalidatePublicCache } from '../utils/firestorePublicCache';
import {
  formatWeightLabel,
  getCategoryName,
  isWeightBasedProduct,
  PAYMENT_METHOD_LABELS,
  PaymentMethod,
  Product,
  ProductRatingSummary,
  ProductReview,
  RestockReminder,
  UserProfile,
  WEIGHT_OPTIONS,
} from '../types';
import {
  calculateMonthlyAmount,
  calculateWeightedUnitPrice,
  formatEGP,
} from '../utils/pricing';
import {
  getNotificationPermissionState,
  MobileNotificationPermission,
  requestRestockNotificationPermission,
  showRestockReminderNotification,
} from '../utils/mobileNotifications';
import {
  DAY_MS,
  estimateProductConsumption,
  formatNextReminderDate,
  formatRestockDaysLabel,
} from '../utils/restockReminders';
import { getRecommendedProducts } from '../utils/productDiscovery';
import {
  buildProductSharePayload,
  copyTextToClipboard,
  shareAppContent,
  supportsNativeWebShare,
  triggerHaptic,
} from '../utils/appExperience';
import { OfferCountdownTimer } from './OfferCountdownTimer';

interface ProductDetailModalProps {
  product: Product | null;
  initialWeightKg?: number;
  paymentMethod: PaymentMethod;
  allowDeferredPayment?: boolean;
  onChangePaymentMethod: (method: PaymentMethod) => void;
  onAddToCart: (product: Product, quantity: number, weightKg?: number) => void;
  onClose: () => void;
  userUid: string | null;
  userDisplayName: string | null;
  userProfile: UserProfile | null;
  isSupervisor: boolean;
  onGoToAuth: () => void;
  isWishlisted: boolean;
  onToggleWishlist: (product: Product) => void;
  onSelectMerchant?: (merchantId: string) => void;
  restockReminder?: RestockReminder | null;
  onSaveRestockReminder?: (product: Product, enabled: boolean, intervalDays: number) => Promise<void>;
  onNotificationPermissionChange?: (permission: MobileNotificationPermission) => void;
  allProducts?: Product[];
  ratingsMap?: Record<string, ProductRatingSummary>;
  onSelectProduct?: (product: Product) => void;
  onQuickAddProduct?: (product: Product, weightKg?: number) => void;
  onOpenReturnPolicy?: () => void;
}

const PAYMENT_OPTIONS: PaymentMethod[] = [
  'cod',
  'instapay_wallet',
  'visa',
  'salary',
  'installment3',
];

const RATING_LABELS: Record<number, string> = {
  1: 'ضعيف',
  2: 'مقبول',
  3: 'جيد',
  4: 'جيد جداً',
  5: 'ممتاز',
};

export function ProductDetailModal({
  product,
  initialWeightKg,
  paymentMethod,
  allowDeferredPayment,
  onChangePaymentMethod,
  onAddToCart,
  onClose,
  userUid,
  userDisplayName,
  userProfile,
  isSupervisor,
  onGoToAuth,
  isWishlisted,
  onToggleWishlist,
  onSelectMerchant,
  restockReminder,
  onSaveRestockReminder,
  onNotificationPermissionChange,
  allProducts = [],
  ratingsMap = {},
  onSelectProduct,
  onQuickAddProduct,
  onOpenReturnPolicy,
}: ProductDetailModalProps) {
  const [qty, setQty] = useState(1);
  const [selectedWeightKg, setSelectedWeightKg] = useState<number>(initialWeightKg ?? 1);
  const [imgError, setImgError] = useState(false);
  const modalScrollRef = useRef<HTMLDivElement | null>(null);
  const [recommendSeed, setRecommendSeed] = useState<number>(() =>
    Math.floor(Math.random() * 1_000_000)
  );
  const [quickAddedId, setQuickAddedId] = useState<string | null>(null);
  const [brokenSuggestionIds, setBrokenSuggestionIds] = useState<Record<string, boolean>>({});
  const [shareStatus, setShareStatus] = useState<string | null>(null);
  const [shareMenuOpen, setShareMenuOpen] = useState(false);

  // Interactive Image Zoom Lightbox state
  const [isZoomOpen, setIsZoomOpen] = useState(false);
  const [zoomLevel, setZoomLevel] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const zoomStageRef = useRef<HTMLDivElement | null>(null);
  const dragStartRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);
  const draggedDistanceRef = useRef(0);
  const pinchStartRef = useRef<{ distance: number; zoom: number } | null>(null);

  // Smart Restock Reminder state
  const consumptionEstimate = useMemo(
    () => (product ? estimateProductConsumption(product) : null),
    [product]
  );
  const [reminderDays, setReminderDays] = useState<number>(14);
  const [savingReminder, setSavingReminder] = useState(false);
  const [testingReminderPush, setTestingReminderPush] = useState(false);
  const [reminderFeedback, setReminderFeedback] = useState<string | null>(null);
  const [notifPerm, setNotifPerm] = useState<MobileNotificationPermission>(() =>
    getNotificationPermissionState()
  );

  // Reviews & Star Rating state
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [loadingReviews, setLoadingReviews] = useState(false);
  const [selectedRating, setSelectedRating] = useState<number>(5);
  const [hoveredRating, setHoveredRating] = useState<number>(0);
  const [commentText, setCommentText] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [deletingReviewId, setDeletingReviewId] = useState<string | null>(null);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [reviewSuccess, setReviewSuccess] = useState<string | null>(null);

  const clampPan = useCallback((x: number, y: number, scale: number) => {
    if (scale <= 1) return { x: 0, y: 0 };
    const stage = zoomStageRef.current;
    const maxOffsetX = stage ? (stage.clientWidth * (scale - 1)) / 2 : 300;
    const maxOffsetY = stage ? (stage.clientHeight * (scale - 1)) / 2 : 300;
    return {
      x: Math.max(-maxOffsetX, Math.min(maxOffsetX, x)),
      y: Math.max(-maxOffsetY, Math.min(maxOffsetY, y)),
    };
  }, []);

  const updateZoom = useCallback(
    (nextZoom: number) => {
      const clamped = Math.max(1, Math.min(4, Math.round(nextZoom * 100) / 100));
      setZoomLevel(clamped);
      setPan((prev) => clampPan(prev.x, prev.y, clamped));
    },
    [clampPan]
  );

  const resetZoom = useCallback(() => {
    setZoomLevel(1);
    setPan({ x: 0, y: 0 });
  }, []);

  const openZoomLightbox = useCallback(() => {
    setZoomLevel(1);
    setPan({ x: 0, y: 0 });
    setIsDragging(false);
    setIsZoomOpen(true);
  }, []);

  const closeZoomLightbox = useCallback(() => {
    setIsZoomOpen(false);
    setZoomLevel(1);
    setPan({ x: 0, y: 0 });
    setIsDragging(false);
  }, []);

  // Reset local modal state & scroll back to top whenever product changes
  useEffect(() => {
    setQty(1);
    setSelectedWeightKg(initialWeightKg && initialWeightKg > 0 ? initialWeightKg : 1);
    setImgError(false);
    setIsZoomOpen(false);
    setZoomLevel(1);
    setPan({ x: 0, y: 0 });
    setIsDragging(false);
    setReviewError(null);
    setReviewSuccess(null);
    setReminderFeedback(null);
    setQuickAddedId(null);
    setShareMenuOpen(false);
    setShareStatus(null);
    setNotifPerm(getNotificationPermissionState());
    if (product?.id) {
      modalScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [product?.id, initialWeightKg]);

  // Clear inline "تمت الإضافة" feedback badge after 1.6s
  useEffect(() => {
    if (!quickAddedId) return;
    const timer = window.setTimeout(() => setQuickAddedId(null), 1600);
    return () => window.clearTimeout(timer);
  }, [quickAddedId]);

  // Smart "منتجات قد تعجبك" suggestions (related + diverse other departments)
  const recommendedProducts = useMemo(() => {
    if (!product || allProducts.length <= 1) return [];
    return getRecommendedProducts(product, allProducts, {
      limit: 6,
      seed: recommendSeed,
    });
  }, [product, allProducts, recommendSeed]);

  // Sync Smart Restock Reminder interval days with saved reminder or smart estimate
  useEffect(() => {
    if (!product) return;
    if (restockReminder && restockReminder.intervalDays >= 1) {
      setReminderDays(restockReminder.intervalDays);
    } else if (consumptionEstimate) {
      setReminderDays(consumptionEstimate.recommendedDays);
    }
  }, [product?.id, restockReminder?.intervalDays, consumptionEstimate?.recommendedDays]);

  // Keyboard shortcuts when zoom lightbox is open (Esc, +, -, 0)
  useEffect(() => {
    if (!isZoomOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closeZoomLightbox();
      } else if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        updateZoom(zoomLevel + 0.5);
      } else if (e.key === '-' || e.key === '_') {
        e.preventDefault();
        updateZoom(zoomLevel - 0.5);
      } else if (e.key === '0') {
        e.preventDefault();
        resetZoom();
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [isZoomOpen, zoomLevel, closeZoomLightbox, updateZoom, resetZoom]);

  // Real-time Firestore listener for product reviews
  useEffect(() => {
    if (!product?.id) {
      setReviews([]);
      return;
    }

    setLoadingReviews(true);
    const q = query(
      collection(db, 'productReviews'),
      where('productId', '==', product.id),
      where('active', '==', true)
    );

    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: ProductReview[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<ProductReview, 'id'>) }))
          .sort((a, b) => {
            const ta = (a.updatedAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            const tb = (b.updatedAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            return tb - ta;
          });
        setReviews(list);
        setLoadingReviews(false);
      },
      (err) => {
        setLoadingReviews(false);
        handleFirestoreError(err, OperationType.LIST, 'productReviews');
      }
    );

    return () => unsub();
  }, [product?.id]);

  const existingUserReview = useMemo(
    () => (userUid ? reviews.find((r) => r.authorId === userUid) ?? null : null),
    [reviews, userUid]
  );

  // Sync form with user's existing review when editing
  useEffect(() => {
    if (existingUserReview) {
      setSelectedRating(existingUserReview.rating);
      setCommentText(existingUserReview.comment);
    } else {
      setSelectedRating(5);
      setCommentText('');
    }
  }, [existingUserReview?.id, product?.id]);

  const ratingStats = useMemo(() => {
    const count = reviews.length;
    if (count === 0) {
      return {
        average: 0,
        count: 0,
        distribution: [5, 4, 3, 2, 1].map((stars) => ({ stars, count: 0, percent: 0 })),
      };
    }
    const sum = reviews.reduce((acc, r) => acc + r.rating, 0);
    const average = sum / count;
    const distribution = [5, 4, 3, 2, 1].map((stars) => {
      const c = reviews.filter((r) => r.rating === stars).length;
      return { stars, count: c, percent: Math.round((c / count) * 100) };
    });
    return { average, count, distribution };
  }, [reviews]);

  if (!product) return null;

  const weightBased = isWeightBasedProduct(product);
  const isUnpriced = !Number.isFinite(product.basePrice) || product.basePrice <= 0;
  const isMobileAccessory =
    product.category === 'mobile_accessories' || product.id.startsWith('sanad_mob_');
  const effectiveWeight = weightBased ? selectedWeightKg : 1;
  const unitFinal = isUnpriced
    ? 0
    : calculateWeightedUnitPrice(product.basePrice, paymentMethod, effectiveWeight);
  const totalFinal = unitFinal * qty;
  const monthly = calculateMonthlyAmount(totalFinal, paymentMethod);
  const maxQty = Math.max(1, product.stock);
  const activeStarValue = hoveredRating || selectedRating;

  async function handleSubmitReview(e: React.FormEvent) {
    e.preventDefault();
    if (!product || !userUid) return;

    const cleanComment = commentText.trim();
    if (cleanComment.length < 2 || cleanComment.length > 600) {
      setReviewError('يرجى كتابة تعليق لا يقل عن حرفين ولا يزيد عن 600 حرف.');
      return;
    }
    if (selectedRating < 1 || selectedRating > 5) {
      setReviewError('يرجى اختيار تقييم من 1 إلى 5 نجوم.');
      return;
    }

    setSubmittingReview(true);
    setReviewError(null);
    setReviewSuccess(null);

    const reviewId = `${product.id}__${userUid}`;
    const path = `productReviews/${reviewId}`;
    const authorName = (
      userProfile?.fullName?.trim() ||
      userDisplayName?.trim() ||
      'عميل سند'
    ).slice(0, 120);
    const safeAuthorName = authorName.length >= 2 ? authorName : 'عميل سند';

    try {
      const reviewRef = doc(db, 'productReviews', reviewId);
      if (existingUserReview) {
        await updateDoc(reviewRef, {
          authorName: safeAuthorName,
          rating: selectedRating,
          comment: cleanComment,
          updatedAt: serverTimestamp(),
        });
        setReviewSuccess('تم تحديث تقييمك وتعليقك بنجاح.');
      } else {
        await setDoc(reviewRef, {
          productId: product.id,
          authorId: userUid,
          authorName: safeAuthorName,
          rating: selectedRating,
          comment: cleanComment,
          active: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setReviewSuccess('شكراً لمشاركتك! تم نشر تقييمك بنجاح.');
      }
      invalidatePublicCache(['productReviews']);
    } catch (err) {
      setReviewError('تعذر حفظ التقييم حالياً. تأكد من تسجيل الدخول وحاول مرة أخرى.');
      handleFirestoreError(
        err,
        existingUserReview ? OperationType.UPDATE : OperationType.CREATE,
        path
      );
    } finally {
      setSubmittingReview(false);
    }
  }

  async function handleDeleteReview(reviewId: string) {
    setDeletingReviewId(reviewId);
    setReviewError(null);
    setReviewSuccess(null);
    const path = `productReviews/${reviewId}`;
    try {
      await deleteDoc(doc(db, 'productReviews', reviewId));
      invalidatePublicCache(['productReviews']);
      if (existingUserReview?.id === reviewId) {
        setCommentText('');
        setSelectedRating(5);
      }
    } catch (err) {
      setReviewError('تعذر حذف التعليق حالياً.');
      handleFirestoreError(err, OperationType.DELETE, path);
    } finally {
      setDeletingReviewId(null);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#13202C]/60 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={product.name}
    >
      <div
        className="w-full max-w-3xl bg-white rounded-2xl border border-slate-200 overflow-hidden max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 shrink-0">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span>{getCategoryName(product.category)}</span>
            <span aria-hidden="true">·</span>
            <span>{product.unitLabel}</span>
            {product.merchantId && product.merchantShopName && (
              <>
                <span aria-hidden="true">·</span>
                {onSelectMerchant ? (
                  <button
                    type="button"
                    onClick={() => {
                      onSelectMerchant(product.merchantId!);
                      onClose();
                    }}
                    className="inline-flex items-center gap-1 font-semibold text-[#C86D24] hover:underline cursor-pointer"
                  >
                    <Store className="w-3.5 h-3.5" />
                    <span>متجر: {product.merchantShopName}</span>
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-1 font-semibold text-[#C86D24]">
                    <Store className="w-3.5 h-3.5" />
                    <span>متجر: {product.merchantShopName}</span>
                  </span>
                )}
              </>
            )}
            {ratingStats.count > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 font-semibold text-[#13202C] tabular-nums">
                  <Star className="w-3.5 h-3.5 fill-[#C86D24] text-[#C86D24]" />
                  <span>{ratingStats.average.toFixed(1)}</span>
                  <span className="text-slate-400 font-normal">({ratingStats.count})</span>
                </span>
              </>
            )}
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <div className="relative">
              <button
                type="button"
                onClick={async () => {
                  const payload = buildProductSharePayload(product, formatEGP(unitFinal));
                  if (supportsNativeWebShare()) {
                    const outcome = await shareAppContent({
                      title: payload.title,
                      text: payload.text,
                      url: payload.url,
                    });
                    if (outcome === 'shared') {
                      setShareStatus('تمت المشاركة ✓');
                      window.setTimeout(() => setShareStatus(null), 2200);
                    } else if (outcome === 'copied') {
                      setShareStatus('تم النسخ ✓');
                      window.setTimeout(() => setShareStatus(null), 2200);
                    }
                  } else {
                    setShareMenuOpen((prev) => !prev);
                  }
                }}
                aria-label="مشاركة المنتج"
                aria-expanded={shareMenuOpen}
                title="مشاركة رابط المنتج عبر وسائل التواصل الاجتماعي"
                className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg border bg-[#F8F9FA] border-slate-200 text-[#13202C] hover:border-[#C86D24] hover:text-[#C86D24] text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
              >
                {shareStatus ? (
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <Share2 className="w-3.5 h-3.5" />
                )}
                <span className="hidden sm:inline">{shareStatus || 'مشاركة'}</span>
                {shareStatus && <span className="sm:hidden">{shareStatus}</span>}
              </button>

              {shareMenuOpen && (() => {
                const payload = buildProductSharePayload(product, formatEGP(unitFinal));
                return (
                  <div className="absolute left-0 mt-2 w-52 rounded-xl bg-white border border-slate-200 shadow-lg p-2 z-30 space-y-1 text-xs">
                    <div className="px-2 py-1 text-[11px] font-bold text-slate-500 border-b border-slate-100">
                      مشاركة رابط المنتج عبر
                    </div>
                    <a
                      href={payload.socialLinks.whatsapp}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => setShareMenuOpen(false)}
                      className="flex items-center justify-between px-2.5 py-2 rounded-lg text-slate-700 hover:bg-emerald-50 hover:text-emerald-700 font-semibold transition-colors"
                    >
                      <span>واتساب (WhatsApp)</span>
                      <span className="text-[10px] text-emerald-600 font-bold">WA</span>
                    </a>
                    <a
                      href={payload.socialLinks.facebook}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => setShareMenuOpen(false)}
                      className="flex items-center justify-between px-2.5 py-2 rounded-lg text-slate-700 hover:bg-blue-50 hover:text-blue-700 font-semibold transition-colors"
                    >
                      <span>فيسبوك (Facebook)</span>
                      <span className="text-[10px] text-blue-600 font-bold">FB</span>
                    </a>
                    <a
                      href={payload.socialLinks.telegram}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => setShareMenuOpen(false)}
                      className="flex items-center justify-between px-2.5 py-2 rounded-lg text-slate-700 hover:bg-sky-50 hover:text-sky-700 font-semibold transition-colors"
                    >
                      <span>تيليجرام (Telegram)</span>
                      <span className="text-[10px] text-sky-600 font-bold">TG</span>
                    </a>
                    <a
                      href={payload.socialLinks.x}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => setShareMenuOpen(false)}
                      className="flex items-center justify-between px-2.5 py-2 rounded-lg text-slate-700 hover:bg-slate-100 hover:text-[#13202C] font-semibold transition-colors"
                    >
                      <span>إكس (X / Twitter)</span>
                      <span className="text-[10px] text-slate-600 font-bold">X</span>
                    </a>
                    <button
                      type="button"
                      onClick={async () => {
                        const copied = await copyTextToClipboard(payload.url);
                        if (copied) {
                          triggerHaptic('light');
                          setShareStatus('تم نسخ الرابط ✓');
                          window.setTimeout(() => setShareStatus(null), 2200);
                        }
                        setShareMenuOpen(false);
                      }}
                      className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-[#13202C] bg-slate-50 hover:bg-amber-50 hover:text-[#C86D24] font-semibold transition-colors cursor-pointer"
                    >
                      <span>نسخ رابط المنتج</span>
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })()}
            </div>
            <button
              type="button"
              onClick={() => onToggleWishlist(product)}
              aria-pressed={isWishlisted}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                isWishlisted
                  ? 'bg-rose-50 border-rose-200 text-rose-700 hover:bg-rose-100'
                  : 'bg-[#F8F9FA] border-slate-200 text-[#13202C] hover:border-rose-300 hover:text-rose-700'
              }`}
            >
              <Heart
                className={`w-3.5 h-3.5 ${isWishlisted ? 'fill-rose-600 text-rose-600' : ''}`}
              />
              <span>{isWishlisted ? 'في المفضلة' : 'إضافة للمفضلة'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق"
              className="p-1.5 text-slate-500 hover:text-[#13202C] rounded-lg cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div ref={modalScrollRef} className="overflow-y-auto p-6 space-y-8">
          {/* Product Details & Contiguous Purchase Module */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
            {/* Product Image with Click-to-Zoom */}
            <div
              className={`aspect-[4/3] rounded-xl overflow-hidden border border-slate-200/80 relative group ${
                isMobileAccessory ? 'bg-white' : 'bg-[#F1F3F5]'
              }`}
            >
              {!imgError && product.imageUrl ? (
                <button
                  type="button"
                  onClick={openZoomLightbox}
                  aria-label={`تكبير صورة ${product.name}`}
                  className="w-full h-full block relative cursor-zoom-in focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C86D24] focus-visible:ring-inset"
                >
                  <img
                    src={product.imageUrl}
                    alt={product.name}
                    referrerPolicy="no-referrer"
                    onError={() => setImgError(true)}
                    className={`w-full h-full transition-transform duration-200 ease-out group-hover:scale-[1.03] ${
                      isMobileAccessory ? 'object-contain p-3 bg-white' : 'object-cover'
                    }`}
                  />
                  <span className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#13202C]/80 text-white text-xs font-semibold backdrop-blur-sm shadow-sm transition-colors group-hover:bg-[#C86D24]">
                    <ZoomIn className="w-3.5 h-3.5" />
                    <span>اضغط للتكبير</span>
                  </span>
                </button>
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center text-slate-400">
                  <Package className="w-10 h-10 mb-2" />
                  <span className="text-xs">{product.name}</span>
                </div>
              )}
            </div>

            {/* Contiguous Purchase Module */}
            <div className="space-y-5">
              <div>
                <h2 className="font-display text-xl font-bold text-[#13202C] leading-snug">
                  {product.name}
                </h2>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">{product.description}</p>
              </div>

              {/* Weight Selector for Fruits, Vegetables & Meats */}
              {weightBased && (
                <div className="space-y-2.5 p-3.5 rounded-xl bg-[#F8F9FA] border border-slate-200/90">
                  <div className="flex items-center justify-between gap-2">
                    <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#13202C]">
                      <Scale className="w-3.5 h-3.5 text-[#C86D24]" />
                      <span>اختر الوزن المطلوب:</span>
                    </div>
                    <span className="text-xs font-semibold text-[#C86D24]">
                      {formatWeightLabel(selectedWeightKg)}
                    </span>
                  </div>

                  {/* 4 Quick Weight Presets: ربع كيلو · نص كيلو · كيلو · 2 كيلو */}
                  <div className="grid grid-cols-4 gap-1.5">
                    {WEIGHT_OPTIONS.map((opt) => {
                      const active = selectedWeightKg === opt.kg;
                      const optPrice = calculateWeightedUnitPrice(
                        product.basePrice,
                        paymentMethod,
                        opt.kg
                      );
                      return (
                        <button
                          key={opt.kg}
                          type="button"
                          onClick={() => setSelectedWeightKg(opt.kg)}
                          aria-pressed={active}
                          className={`py-2 px-1.5 rounded-lg border text-center transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#13202C] text-white border-[#13202C]'
                              : 'bg-white text-[#13202C] border-slate-200 hover:border-[#C86D24]'
                          }`}
                        >
                          <div className="text-xs font-bold whitespace-nowrap">{opt.label}</div>
                          <div
                            className={`font-mono-nums text-[10px] mt-0.5 whitespace-nowrap ${
                              active ? 'text-amber-300' : 'text-slate-500'
                            }`}
                          >
                            {formatEGP(optPrice)}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Free Custom Weight Stepper (± 0.25 kg up to 10 kg) */}
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/80">
                    <span className="text-[11px] text-slate-500">
                      أو حدد أي وزن بحرية (بزيادة ربع كيلو):
                    </span>
                    <div className="inline-flex items-center border border-slate-200 rounded-lg bg-white">
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedWeightKg((w) =>
                            Math.max(0.25, Math.round((w - 0.25) * 100) / 100)
                          )
                        }
                        aria-label="تقليل الوزن ربع كيلو"
                        className="p-1.5 text-slate-600 hover:text-[#13202C] cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="px-2.5 font-mono-nums text-xs font-bold text-[#13202C] whitespace-nowrap">
                        {selectedWeightKg} كجم
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedWeightKg((w) =>
                            Math.min(10, Math.round((w + 0.25) * 100) / 100)
                          )
                        }
                        aria-label="زيادة الوزن ربع كيلو"
                        className="p-1.5 text-slate-600 hover:text-[#13202C] cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Payment Method Selector — Hidden for unpriced items until priced by supervisor */}
              {isUnpriced ? (
                <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-right space-y-1">
                  <div className="text-sm font-extrabold text-amber-900">
                    السعر غير محدد بعد
                  </div>
                  <p className="text-xs text-amber-800/90 leading-relaxed">
                    هذا المنتج متاح في قسم إكسسوارات المحمول وسيتم تحديد سعره قريباً من قِبل مشرف القسم.
                  </p>
                </div>
              ) : (
              <div className="space-y-2">
                <div className="text-xs font-semibold text-[#13202C]">
                  {(allowDeferredPayment ??
                  Boolean(userProfile?.companyName && userProfile.companyName.trim().length >= 2))
                    ? 'اختر طريقة السداد (كاش · إنستا باي / محافظ · فيزا · مرتب · تقسيط):'
                    : 'اختر طريقة السداد (كاش · إنستا باي / محافظ إلكترونية · فيزا):'}
                </div>
                <div className="space-y-2">
                  {(
                    (allowDeferredPayment ??
                    Boolean(userProfile?.companyName && userProfile.companyName.trim().length >= 2))
                      ? PAYMENT_OPTIONS
                      : (['cod', 'instapay_wallet', 'visa'] as PaymentMethod[])
                  ).map((method) => {
                    const optionUnitPrice = calculateWeightedUnitPrice(
                      product.basePrice,
                      method,
                      effectiveWeight
                    );
                    const optionTotal = optionUnitPrice * qty;
                    const isSelected = paymentMethod === method;
                    return (
                      <button
                        key={method}
                        type="button"
                        onClick={() => onChangePaymentMethod(method)}
                        className={`w-full flex items-center justify-between gap-3 p-3 rounded-xl border text-right transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-[#13202C] text-white border-[#13202C]'
                            : 'bg-[#F8F9FA] text-[#13202C] border-slate-200 hover:border-[#C86D24]'
                        }`}
                      >
                        <div className="flex items-start gap-2.5 min-w-0">
                          <span
                            className={`mt-0.5 w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                              isSelected
                                ? 'border-[#C86D24] bg-[#C86D24] text-white'
                                : 'border-slate-300 bg-white'
                            }`}
                          >
                            {isSelected && <Check className="w-3 h-3" />}
                          </span>
                          <div className="min-w-0">
                            <div className="text-xs font-bold flex items-center gap-1.5 flex-wrap">
                              {method === 'instapay_wallet' && (
                                <Smartphone
                                  className={`w-3.5 h-3.5 shrink-0 ${
                                    isSelected ? 'text-indigo-300' : 'text-indigo-600'
                                  }`}
                                />
                              )}
                              {method === 'visa' && (
                                <CreditCard
                                  className={`w-3.5 h-3.5 shrink-0 ${
                                    isSelected ? 'text-emerald-300' : 'text-emerald-600'
                                  }`}
                                />
                              )}
                              {method === 'cod' && (
                                <Wallet
                                  className={`w-3.5 h-3.5 shrink-0 ${
                                    isSelected ? 'text-amber-300' : 'text-[#C86D24]'
                                  }`}
                                />
                              )}
                              <span>{PAYMENT_METHOD_LABELS[method].label}</span>
                            </div>
                            <div
                              className={`text-[11px] mt-0.5 ${
                                isSelected ? 'text-slate-300' : 'text-slate-500'
                              }`}
                            >
                              {method === 'installment3'
                                ? `${formatEGP(calculateMonthlyAmount(optionTotal, method))} شهرياً لمدة 3 شهور`
                                : method === 'instapay_wallet'
                                  ? 'إنستا باي · فودافون كاش · أورنج · اتصالات · WE (مع رفع صورة الإيصال)'
                                  : method === 'visa'
                                    ? 'فيزا / ماستركارد / ميزة عبر Paymob — دفع إلكتروني فوري وآمن'
                                    : PAYMENT_METHOD_LABELS[method].subtitle}
                            </div>
                          </div>
                        </div>
                        <div className="font-mono-nums text-sm font-bold whitespace-nowrap shrink-0">
                          {formatEGP(optionTotal)}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
              )}

              {/* Live Offer Expiration Countdown inside Product Detail Modal */}
              {product.isOnOffer && (
                <OfferCountdownTimer
                  variant="detail"
                  product={product}
                  savingsPercent={
                    product.compareAtBasePrice && product.compareAtBasePrice > product.basePrice
                      ? Math.max(
                          1,
                          Math.round(
                            ((product.compareAtBasePrice - product.basePrice) /
                              product.compareAtBasePrice) *
                              100
                          )
                        )
                      : null
                  }
                />
              )}

              {/* Quantity & Add to Cart */}
              <div className="pt-3 border-t border-slate-200 flex items-center justify-between gap-4">
                <div className="flex items-center border border-slate-200 rounded-lg bg-[#F8F9FA]">
                  <button
                    type="button"
                    onClick={() => setQty((q) => Math.max(1, q - 1))}
                    aria-label="تقليل الكمية"
                    className="p-2.5 text-slate-600 hover:text-[#13202C] cursor-pointer"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="px-3.5 font-mono-nums text-sm font-bold text-[#13202C]">
                    {qty}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQty((q) => Math.min(maxQty, q + 1))}
                    aria-label="زيادة الكمية"
                    className="p-2.5 text-slate-600 hover:text-[#13202C] cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>

                <button
                  type="button"
                  disabled={product.stock <= 0 || isUnpriced}
                  onClick={() => {
                    if (isUnpriced) return;
                    onAddToCart(product, qty, weightBased ? selectedWeightKg : undefined);
                    onClose();
                  }}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 bg-[#C86D24] text-white text-sm font-semibold rounded-xl hover:bg-[#AE5D1D] disabled:bg-slate-300 disabled:text-slate-600 disabled:cursor-not-allowed transition-colors cursor-pointer"
                >
                  <ShoppingBag className="w-4 h-4" />
                  <span>
                    {isUnpriced
                      ? 'السعر غير محدد بعد'
                      : `إضافة للسلة · ${formatEGP(totalFinal)}`}
                  </span>
                </button>
              </div>

              {!isUnpriced && paymentMethod === 'installment3' && (
                <p className="text-xs text-slate-500 text-center">
                  القسط الشهري: <strong className="text-[#13202C]">{formatEGP(monthly)}</strong> لمدة 3 شهور
                </p>
              )}

              {/* Social & Web Share Strip */}
              {(() => {
                const payload = buildProductSharePayload(product, formatEGP(unitFinal));
                return (
                  <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-slate-500 flex items-center gap-1.5">
                      <Share2 className="w-3.5 h-3.5 text-[#C86D24]" />
                      <span>مشاركة المنتج:</span>
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={async () => {
                          const outcome = await shareAppContent({
                            title: payload.title,
                            text: payload.text,
                            url: payload.url,
                          });
                          if (outcome === 'shared') {
                            setShareStatus('تمت المشاركة ✓');
                            window.setTimeout(() => setShareStatus(null), 2200);
                          } else if (outcome === 'copied') {
                            setShareStatus('تم نسخ الرابط ✓');
                            window.setTimeout(() => setShareStatus(null), 2200);
                          }
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#13202C] text-white hover:bg-[#C86D24] text-[11px] font-semibold transition-colors cursor-pointer"
                      >
                        <Share2 className="w-3 h-3" />
                        <span>{shareStatus || (supportsNativeWebShare() ? 'مشاركة مباشرة' : 'نسخ الرابط')}</span>
                      </button>
                      <a
                        href={payload.socialLinks.whatsapp}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center px-2.5 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 hover:bg-emerald-100 text-[11px] font-semibold transition-colors"
                      >
                        واتساب
                      </a>
                      <a
                        href={payload.socialLinks.facebook}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center px-2.5 py-1.5 rounded-lg bg-blue-50 border border-blue-200 text-blue-700 hover:bg-blue-100 text-[11px] font-semibold transition-colors"
                      >
                        فيسبوك
                      </a>
                      <a
                        href={payload.socialLinks.telegram}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center px-2.5 py-1.5 rounded-lg bg-sky-50 border border-sky-200 text-sky-700 hover:bg-sky-100 text-[11px] font-semibold transition-colors"
                      >
                        تيليجرام
                      </a>
                      <a
                        href={payload.socialLinks.x}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center px-2.5 py-1.5 rounded-lg bg-slate-100 border border-slate-200 text-slate-700 hover:bg-slate-200 text-[11px] font-semibold transition-colors"
                      >
                        X
                      </a>
                    </div>
                  </div>
                );
              })()}

              {/* Contextual Product Return Policy Guarantee Strip */}
              <div className="p-3 rounded-xl bg-emerald-50/60 border border-emerald-200/80 flex items-start justify-between gap-2.5">
                <div className="flex items-start gap-2 min-w-0">
                  <RotateCcw className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                  <div className="text-[11px] text-emerald-950/90 leading-relaxed">
                    <span className="font-bold text-emerald-900">سياسة الاسترجاع: </span>
                    {product.category === 'restaurants_cafes' ||
                    product.category === 'butchery' ||
                    product.category === 'fruits_veg'
                      ? 'معاينة فورية عند الاستلام مع استبدال أو استرداد فوري في حال أي ملاحظة على الجودة.'
                      : product.category === 'groceries' || product.category === 'detergents'
                      ? 'استرجاع أو استبدال خلال 3 أيام للعبوات المغلقة بحالتها الأصلية مع تسوية الأقساط.'
                      : 'استرجاع أو استبدال خلال 14 يوماً (و30 يوماً لعيوب الصناعة) مع تسوية فورية للأقساط.'}
                  </div>
                </div>
                {onOpenReturnPolicy && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenReturnPolicy();
                    }}
                    className="shrink-0 text-[11px] font-bold text-[#C86D24] hover:underline cursor-pointer whitespace-nowrap mt-0.5"
                  >
                    التفاصيل
                  </button>
                )}
              </div>

              {/* Smart Restock Reminder Toggle & Schedule */}
              {onSaveRestockReminder && consumptionEstimate && (
                <div className="pt-4 border-t border-slate-200">
                  <div className="p-3.5 rounded-xl bg-[#F8F9FA] border border-slate-200/90 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <div
                          className={`mt-0.5 w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                            restockReminder?.enabled
                              ? 'bg-[#C86D24] text-white'
                              : 'bg-white border border-slate-200 text-[#13202C]'
                          }`}
                        >
                          <BellRing className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[#13202C]">
                            تذكير إعادة الطلب الذكي
                          </div>
                          <p className="text-[11px] text-slate-500 leading-relaxed mt-0.5">
                            المعدل المعتاد:{' '}
                            <strong className="text-[#13202C] font-semibold">
                              كل {formatRestockDaysLabel(consumptionEstimate.recommendedDays)}
                            </strong>{' '}
                            · {consumptionEstimate.reason}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        role="switch"
                        dir="ltr"
                        disabled={savingReminder}
                        aria-checked={Boolean(restockReminder?.enabled)}
                        aria-label="تفعيل تذكير إعادة الطلب الذكي"
                        onClick={async () => {
                          if (!product) return;
                          const nextEnabled = !restockReminder?.enabled;
                          const daysToUse = Math.max(
                            1,
                            Math.min(180, reminderDays || consumptionEstimate.recommendedDays)
                          );
                          setSavingReminder(true);
                          setReminderFeedback(null);
                          try {
                            await onSaveRestockReminder(product, nextEnabled, daysToUse);
                            if (nextEnabled) {
                              const permRes = await requestRestockNotificationPermission();
                              setNotifPerm(permRes.permission);
                              onNotificationPermissionChange?.(permRes.permission);
                              setReminderFeedback(permRes.statusText);
                            } else {
                              setReminderFeedback('تم إيقاف تذكير إعادة الطلب لهذا المنتج.');
                            }
                          } catch {
                            setReminderFeedback('تعذر حفظ إعداد التذكير حالياً. حاول مرة أخرى.');
                          } finally {
                            setSavingReminder(false);
                          }
                        }}
                        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C86D24] focus-visible:ring-offset-2 ${
                          restockReminder?.enabled ? 'bg-[#C86D24]' : 'bg-slate-300'
                        }`}
                      >
                        <span
                          className={`inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform duration-200 ${
                            restockReminder?.enabled ? 'translate-x-5.5' : 'translate-x-0.5'
                          }`}
                        />
                      </button>
                    </div>

                    {restockReminder?.enabled && (
                      <div className="pt-3 border-t border-slate-200/80 space-y-3">
                        {/* Quick Consumption Interval Presets */}
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2 text-[11px]">
                            <span className="font-semibold text-[#13202C]">
                              أرسل لي إشعاراً بعد:
                            </span>
                            <span className="font-mono-nums font-bold text-[#C86D24] tabular-nums">
                              كل {formatRestockDaysLabel(reminderDays)}
                            </span>
                          </div>

                          <div className="grid grid-cols-4 gap-1.5">
                            {consumptionEstimate.quickOptions.map((daysOpt) => {
                              const active = reminderDays === daysOpt;
                              const isRecommended = daysOpt === consumptionEstimate.recommendedDays;
                              return (
                                <button
                                  key={daysOpt}
                                  type="button"
                                  disabled={savingReminder}
                                  onClick={async () => {
                                    setReminderDays(daysOpt);
                                    setSavingReminder(true);
                                    try {
                                      await onSaveRestockReminder(product, true, daysOpt);
                                      setReminderFeedback(
                                        `تم تحديث موعد التذكير إلى كل ${formatRestockDaysLabel(daysOpt)}.`
                                      );
                                    } finally {
                                      setSavingReminder(false);
                                    }
                                  }}
                                  className={`py-1.5 px-1 rounded-lg border text-center transition-colors cursor-pointer ${
                                    active
                                      ? 'bg-[#13202C] text-white border-[#13202C]'
                                      : 'bg-white text-[#13202C] border-slate-200 hover:border-[#C86D24]'
                                  }`}
                                >
                                  <div className="font-mono-nums text-xs font-bold whitespace-nowrap">
                                    {daysOpt} يوم
                                  </div>
                                  {isRecommended && (
                                    <div
                                      className={`text-[10px] leading-tight mt-0.5 ${
                                        active ? 'text-amber-300' : 'text-[#C86D24]'
                                      }`}
                                    >
                                      مقترح
                                    </div>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Custom Days Fine-Tuning Stepper */}
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] text-slate-500">
                            أو خصّص عدد الأيام (1 إلى 180 يوماً):
                          </span>
                          <div className="inline-flex items-center border border-slate-200 rounded-lg bg-white">
                            <button
                              type="button"
                              disabled={savingReminder || reminderDays <= 1}
                              onClick={async () => {
                                const next = Math.max(1, reminderDays - 1);
                                setReminderDays(next);
                                setSavingReminder(true);
                                try {
                                  await onSaveRestockReminder(product, true, next);
                                } finally {
                                  setSavingReminder(false);
                                }
                              }}
                              aria-label="تقليل عدد الأيام"
                              className="p-1.5 text-slate-600 hover:text-[#13202C] disabled:opacity-40 cursor-pointer"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="px-2.5 font-mono-nums text-xs font-bold text-[#13202C] tabular-nums whitespace-nowrap">
                              {reminderDays} يوم
                            </span>
                            <button
                              type="button"
                              disabled={savingReminder || reminderDays >= 180}
                              onClick={async () => {
                                const next = Math.min(180, reminderDays + 1);
                                setReminderDays(next);
                                setSavingReminder(true);
                                try {
                                  await onSaveRestockReminder(product, true, next);
                                } finally {
                                  setSavingReminder(false);
                                }
                              }}
                              aria-label="زيادة عدد الأيام"
                              className="p-1.5 text-slate-600 hover:text-[#13202C] disabled:opacity-40 cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {/* Next Reminder Date & Push Notification Actions */}
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/80 text-[11px]">
                          <div className="inline-flex items-center gap-1.5 text-slate-600">
                            <Clock className="w-3.5 h-3.5 text-[#C86D24] shrink-0" />
                            <span>
                              الموعد القادم:{' '}
                              <strong className="text-[#13202C] font-semibold">
                                {formatNextReminderDate(
                                  restockReminder.nextRemindAtMs ||
                                    Date.now() + reminderDays * DAY_MS
                                )}
                              </strong>
                            </span>
                          </div>

                          <div className="flex items-center gap-2">
                            {notifPerm !== 'granted' && notifPerm !== 'unsupported' && (
                              <button
                                type="button"
                                onClick={async () => {
                                  const permRes = await requestRestockNotificationPermission();
                                  setNotifPerm(permRes.permission);
                                  onNotificationPermissionChange?.(permRes.permission);
                                  setReminderFeedback(permRes.statusText);
                                }}
                                className="text-[11px] font-semibold text-[#C86D24] hover:underline whitespace-nowrap cursor-pointer"
                              >
                                تفعيل إشعارات الجهاز
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={testingReminderPush}
                              onClick={async () => {
                                setTestingReminderPush(true);
                                try {
                                  let perm = getNotificationPermissionState();
                                  if (perm !== 'granted') {
                                    const res = await requestRestockNotificationPermission();
                                    perm = res.permission;
                                    setNotifPerm(perm);
                                    onNotificationPermissionChange?.(perm);
                                    if (!res.granted) {
                                      setReminderFeedback(res.statusText);
                                      return;
                                    }
                                  }
                                  const sent = await showRestockReminderNotification({
                                    productId: product.id,
                                    productName: product.name,
                                    category: product.category,
                                    intervalDays: reminderDays,
                                    isTest: true,
                                  });
                                  setReminderFeedback(
                                    sent
                                      ? 'تم إرسال إشعار تجريبي لتذكير إعادة الطلب الآن.'
                                      : 'تعذر عرض إشعار الجهاز حالياً، لكن التذكير محفوظ داخل التطبيق.'
                                  );
                                } finally {
                                  setTestingReminderPush(false);
                                }
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-[#13202C] hover:border-[#C86D24] hover:text-[#C86D24] font-semibold text-[11px] transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
                            >
                              <Send className="w-3 h-3" />
                              <span>{testingReminderPush ? 'جاري الإرسال...' : 'تجربة التنبيه'}</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    )}

                    {reminderFeedback && (
                      <p className="text-[11px] text-slate-600 bg-white border border-slate-200/80 rounded-lg px-2.5 py-2 leading-relaxed">
                        {reminderFeedback}
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* You May Also Like / Related & Cross-Category Product Recommendations */}
          {recommendedProducts.length > 0 && (
            <section
              aria-labelledby="product-recommendations-heading"
              className="pt-6 border-t border-slate-200 space-y-4"
            >
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h3
                    id="product-recommendations-heading"
                    className="font-display text-lg font-bold text-[#13202C]"
                  >
                    منتجات قد تعجبك
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    اقتراحات مختارة من نفس القسم وأقسام أخرى متوفرة على سند
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setRecommendSeed((s) => s + 137)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F8F9FA] border border-slate-200 text-xs font-semibold text-[#13202C] hover:border-[#C86D24] hover:text-[#C86D24] transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Shuffle className="w-3.5 h-3.5" />
                  <span>اقتراحات أخرى</span>
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2 sm:gap-3.5">
                {recommendedProducts.map((rec) => {
                  const recWeightBased = isWeightBasedProduct(rec);
                  const recPrice = calculateWeightedUnitPrice(rec.basePrice, paymentMethod, 1);
                  const recRating = ratingsMap[rec.id];
                  const isAdded = quickAddedId === rec.id;
                  const imgFailed = brokenSuggestionIds[rec.id];

                  return (
                    <article
                      key={rec.id}
                      className="group bg-[#F8F9FA] border border-slate-200/90 rounded-lg sm:rounded-xl overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-0.5 hover:border-[#C86D24]/60 hover:bg-white hover:shadow-sm min-w-0"
                    >
                      <button
                        type="button"
                        onClick={() => onSelectProduct?.(rec)}
                        className="text-right flex-1 flex flex-col cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C86D24] focus-visible:ring-inset"
                      >
                        <div className="w-full aspect-square sm:aspect-[4/3] bg-[#F1F3F5] overflow-hidden relative">
                          {!imgFailed && rec.imageUrl ? (
                            <img
                              src={rec.imageUrl}
                              alt={rec.name}
                              loading="lazy"
                              referrerPolicy="no-referrer"
                              onError={() =>
                                setBrokenSuggestionIds((prev) => ({ ...prev, [rec.id]: true }))
                              }
                              className="w-full h-full object-cover transition-transform duration-200 ease-out group-hover:scale-[1.04]"
                            />
                          ) : (
                            <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 p-2 text-center">
                              <Package className="w-5 h-5 sm:w-6 sm:h-6 mb-1" />
                              <span className="text-[10px] line-clamp-1">{rec.name}</span>
                            </div>
                          )}
                        </div>

                        <div className="p-2 sm:p-3 flex-1 flex flex-col justify-between gap-1.5 sm:gap-2">
                          <div className="space-y-0.5 sm:space-y-1">
                            <div className="flex items-center gap-1 sm:gap-1.5 text-[9px] sm:text-[11px] text-slate-500 truncate">
                              <span className="truncate">{getCategoryName(rec.category)}</span>
                              {recRating && recRating.count > 0 && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="inline-flex items-center gap-0.5 font-semibold text-[#13202C] tabular-nums shrink-0">
                                    <Star className="w-2.5 h-2.5 sm:w-3 sm:h-3 fill-[#C86D24] text-[#C86D24]" />
                                    {recRating.average.toFixed(1)}
                                  </span>
                                </>
                              )}
                            </div>

                            <h4 className="text-[11px] sm:text-[13px] font-bold text-[#13202C] leading-snug line-clamp-2 group-hover:text-[#C86D24] transition-colors">
                              {rec.name}
                            </h4>
                          </div>

                          <div className="pt-0.5 sm:pt-1 flex flex-wrap items-baseline justify-between gap-1">
                            <span className="font-mono-nums text-xs sm:text-sm font-extrabold text-[#13202C] tabular-nums">
                              {formatEGP(recPrice)}
                            </span>
                            <span className="hidden sm:inline text-[10px] text-slate-500 truncate">
                              {recWeightBased ? 'للكيلو' : rec.unitLabel}
                            </span>
                          </div>
                        </div>
                      </button>

                      <div className="px-2 pb-2 sm:px-3 sm:pb-3 pt-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (onQuickAddProduct) {
                              onQuickAddProduct(rec, recWeightBased ? 1 : undefined);
                            } else {
                              onAddToCart(rec, 1, recWeightBased ? 1 : undefined);
                            }
                            setQuickAddedId(rec.id);
                          }}
                          className={`w-full inline-flex items-center justify-center gap-1 sm:gap-1.5 px-1.5 sm:px-2.5 py-1.5 sm:py-2 rounded-md sm:rounded-lg text-[10px] sm:text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                            isAdded
                              ? 'bg-emerald-600 text-white'
                              : 'bg-[#13202C] text-white hover:bg-[#C86D24]'
                          }`}
                        >
                          {isAdded ? (
                            <>
                              <Check className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                              <span>تمت الإضافة</span>
                            </>
                          ) : (
                            <>
                              <ShoppingBag className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                              <span>أضف للسلة</span>
                            </>
                          )}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          )}

          {/* Customer Star Ratings & Reviews Section */}
          <section
            aria-labelledby="product-reviews-heading"
            className="pt-6 border-t border-slate-200 space-y-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-[#C86D24]" />
                <h3
                  id="product-reviews-heading"
                  className="font-display text-lg font-bold text-[#13202C]"
                >
                  تقييمات وآراء العملاء
                </h3>
              </div>
              <span className="text-xs text-slate-500 tabular-nums">
                {ratingStats.count === 0
                  ? 'لا توجد تقييمات بعد'
                  : `${ratingStats.count} تقييم · متوسط ${ratingStats.average.toFixed(1)} من 5`}
              </span>
            </div>

            {/* Rating Summary & Distribution */}
            {ratingStats.count > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 p-4 rounded-xl bg-[#F8F9FA] border border-slate-200/80 items-center">
                <div className="text-center sm:border-l sm:border-slate-200 sm:pl-4 space-y-1.5">
                  <div className="font-mono-nums text-3xl font-extrabold text-[#13202C]">
                    {ratingStats.average.toFixed(1)}
                  </div>
                  <div className="flex items-center justify-center gap-0.5" aria-label={`متوسط التقييم ${ratingStats.average.toFixed(1)} من 5`}>
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star
                        key={star}
                        className={`w-4 h-4 ${
                          star <= Math.round(ratingStats.average)
                            ? 'fill-[#C86D24] text-[#C86D24]'
                            : 'text-slate-300'
                        }`}
                      />
                    ))}
                  </div>
                  <div className="text-xs text-slate-500 tabular-nums">
                    بناءً على {ratingStats.count} تقييم
                  </div>
                </div>

                <div className="sm:col-span-2 space-y-1.5">
                  {ratingStats.distribution.map((row) => (
                    <div key={row.stars} className="flex items-center gap-3 text-xs">
                      <span className="font-mono-nums text-slate-600 w-10 shrink-0 text-left">
                        {row.stars} ★
                      </span>
                      <div className="flex-1 h-2 bg-slate-200 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#C86D24] rounded-full transition-all duration-200"
                          style={{ width: `${row.percent}%` }}
                        />
                      </div>
                      <span className="font-mono-nums text-slate-500 w-8 text-left shrink-0">
                        {row.count}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Add / Edit Review Form */}
            <div className="p-4 sm:p-5 rounded-xl bg-[#F8F9FA] border border-slate-200/80">
              {!userUid ? (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="text-xs text-slate-600 leading-relaxed">
                    هل جربت هذا المنتج؟ سجّل دخولك لمشاركة تقييمك بالنجوم وتعليقك لمساعدة زملائك في الاختيار.
                  </div>
                  <button
                    type="button"
                    onClick={onGoToAuth}
                    className="px-4 py-2 bg-[#13202C] text-white text-xs font-semibold rounded-lg hover:bg-[#1E3142] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    تسجيل الدخول للتقييم
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmitReview} className="space-y-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#13202C]">
                      {existingUserReview ? 'تعديل تقييمك السابق لهذا المنتج' : 'أضف تقييمك وتعليقك'}
                    </span>
                    <div
                      className="flex items-center gap-2"
                      onMouseLeave={() => setHoveredRating(0)}
                    >
                      <div className="flex items-center gap-1" role="radiogroup" aria-label="اختر عدد النجوم">
                        {[1, 2, 3, 4, 5].map((star) => {
                          const filled = star <= activeStarValue;
                          return (
                            <button
                              key={star}
                              type="button"
                              role="radio"
                              aria-checked={selectedRating === star}
                              aria-label={`${star} ${star === 1 ? 'نجمة' : 'نجوم'} - ${RATING_LABELS[star]}`}
                              onMouseEnter={() => setHoveredRating(star)}
                              onClick={() => setSelectedRating(star)}
                              className="p-1 transition-transform hover:scale-110 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C86D24] rounded"
                            >
                              <Star
                                className={`w-5 h-5 transition-colors ${
                                  filled
                                    ? 'fill-[#C86D24] text-[#C86D24]'
                                    : 'text-slate-300 hover:text-[#C86D24]/60'
                                }`}
                              />
                            </button>
                          );
                        })}
                      </div>
                      <span className="text-xs font-semibold text-[#C86D24] min-w-[54px]">
                        {RATING_LABELS[activeStarValue]}
                      </span>
                    </div>
                  </div>

                  <div>
                    <textarea
                      rows={3}
                      required
                      minLength={2}
                      maxLength={600}
                      value={commentText}
                      onChange={(e) => setCommentText(e.target.value)}
                      placeholder="شاركنا رأيك في جودة المنتج وتجربتك مع التوصيل..."
                      className="w-full text-xs sm:text-sm px-3.5 py-2.5 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24] resize-none"
                    />
                    <div className="flex items-center justify-between mt-1.5 text-[11px] text-slate-400">
                      <span>سيظهر التعليق باسم: {userProfile?.fullName || userDisplayName || 'عميل سند'}</span>
                      <span className="font-mono-nums">{commentText.length} / 600</span>
                    </div>
                  </div>

                  {reviewError && (
                    <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-2.5">
                      {reviewError}
                    </p>
                  )}

                  {reviewSuccess && (
                    <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg p-2.5">
                      {reviewSuccess}
                    </p>
                  )}

                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="submit"
                      disabled={submittingReview || commentText.trim().length < 2}
                      className="px-5 py-2 bg-[#13202C] text-white text-xs font-semibold rounded-lg hover:bg-[#C86D24] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {submittingReview
                        ? 'جاري الحفظ...'
                        : existingUserReview
                        ? 'تحديث التقييم'
                        : 'نشر التقييم'}
                    </button>
                  </div>
                </form>
              )}
            </div>

            {/* Reviews List */}
            {loadingReviews ? (
              <div className="space-y-3">
                {[1, 2].map((i) => (
                  <div
                    key={i}
                    className="h-20 rounded-xl bg-slate-100 animate-pulse"
                  />
                ))}
              </div>
            ) : reviews.length === 0 ? (
              <div className="text-center py-6 text-xs text-slate-500">
                لا توجد تعليقات على هذا المنتج حتى الآن. كن أول من يشارك تجربته!
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {reviews.map((rev) => {
                  const canDelete = userUid === rev.authorId || isSupervisor;
                  const dateText =
                    (rev.updatedAt as { toDate?: () => Date })
                      ?.toDate?.()
                      ?.toLocaleDateString('ar-EG', {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                      }) ?? 'الآن';

                  return (
                    <article key={rev.id} className="py-4 first:pt-1 last:pb-0 space-y-2">
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="font-bold text-[#13202C]">{rev.authorName}</span>
                            {userUid === rev.authorId && (
                              <>
                                <span aria-hidden="true" className="text-slate-300">·</span>
                                <span className="text-[#C86D24] font-semibold">تقييمك</span>
                              </>
                            )}
                            <span aria-hidden="true" className="text-slate-300">·</span>
                            <span className="text-slate-400">{dateText}</span>
                          </div>

                          <div
                            className="flex items-center gap-0.5"
                            aria-label={`تقييم ${rev.rating} من 5 نجوم`}
                          >
                            {[1, 2, 3, 4, 5].map((star) => (
                              <Star
                                key={star}
                                className={`w-3.5 h-3.5 ${
                                  star <= rev.rating
                                    ? 'fill-[#C86D24] text-[#C86D24]'
                                    : 'text-slate-200'
                                }`}
                              />
                            ))}
                            <span className="text-[11px] text-slate-500 mr-1.5">
                              {RATING_LABELS[rev.rating]}
                            </span>
                          </div>
                        </div>

                        {canDelete && (
                          <button
                            type="button"
                            disabled={deletingReviewId === rev.id}
                            onClick={() => handleDeleteReview(rev.id)}
                            aria-label="حذف التقييم"
                            className="p-1.5 text-slate-400 hover:text-rose-600 disabled:opacity-40 transition-colors cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>

                      <p className="text-xs sm:text-sm text-slate-600 leading-relaxed whitespace-pre-line">
                        {rev.comment}
                      </p>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Full-Screen Interactive Product Image Zoom Lightbox */}
      {isZoomOpen && !imgError && product.imageUrl && (
        <div
          className="fixed inset-0 z-[70] flex flex-col bg-[#0B1219]/95 backdrop-blur-sm select-none"
          role="dialog"
          aria-modal="true"
          aria-label={`عرض مكبر لصورة ${product.name}`}
          onClick={(e) => {
            e.stopPropagation();
            if (e.target === e.currentTarget) {
              closeZoomLightbox();
            }
          }}
        >
          {/* Top Bar */}
          <div
            className="flex items-center justify-between gap-4 px-4 sm:px-6 py-3.5 border-b border-white/10 bg-[#0B1219]/80 shrink-0"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="min-w-0">
              <div className="text-sm sm:text-base font-bold text-white truncate">
                {product.name}
              </div>
              <div className="text-xs text-slate-300 truncate mt-0.5">
                {getCategoryName(product.category)} · {product.unitLabel}
              </div>
            </div>
            <button
              type="button"
              onClick={closeZoomLightbox}
              aria-label="إغلاق التكبير"
              className="w-11 h-11 inline-flex items-center justify-center rounded-xl bg-white/10 text-white hover:bg-white/20 transition-colors shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C86D24]"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Interactive Zoom & Pan Stage */}
          <div
            ref={zoomStageRef}
            className={`flex-1 relative overflow-hidden flex items-center justify-center p-4 sm:p-8 touch-none ${
              zoomLevel > 1
                ? isDragging
                  ? 'cursor-grabbing'
                  : 'cursor-grab'
                : 'cursor-zoom-in'
            }`}
            onClick={(e) => {
              e.stopPropagation();
              if (draggedDistanceRef.current > 6) {
                draggedDistanceRef.current = 0;
                return;
              }
              if (e.target === e.currentTarget && zoomLevel === 1) {
                closeZoomLightbox();
                return;
              }
              if (zoomLevel > 1) {
                resetZoom();
              } else {
                updateZoom(2.25);
              }
            }}
            onWheel={(e) => {
              e.preventDefault();
              e.stopPropagation();
              const delta = e.deltaY < 0 ? 0.35 : -0.35;
              updateZoom(zoomLevel + delta);
            }}
            onPointerDown={(e) => {
              if (e.pointerType === 'touch') return;
              if (zoomLevel <= 1) return;
              e.preventDefault();
              e.currentTarget.setPointerCapture(e.pointerId);
              setIsDragging(true);
              draggedDistanceRef.current = 0;
              dragStartRef.current = {
                x: e.clientX,
                y: e.clientY,
                panX: pan.x,
                panY: pan.y,
              };
            }}
            onPointerMove={(e) => {
              if (e.pointerType === 'touch') return;
              if (!isDragging || !dragStartRef.current) return;
              const dx = e.clientX - dragStartRef.current.x;
              const dy = e.clientY - dragStartRef.current.y;
              draggedDistanceRef.current = Math.max(
                draggedDistanceRef.current,
                Math.hypot(dx, dy)
              );
              setPan(
                clampPan(
                  dragStartRef.current.panX + dx,
                  dragStartRef.current.panY + dy,
                  zoomLevel
                )
              );
            }}
            onPointerUp={() => {
              setIsDragging(false);
              dragStartRef.current = null;
            }}
            onPointerCancel={() => {
              setIsDragging(false);
              dragStartRef.current = null;
            }}
            onTouchStart={(e) => {
              if (e.touches.length === 2) {
                const t1 = e.touches[0];
                const t2 = e.touches[1];
                pinchStartRef.current = {
                  distance: Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY),
                  zoom: zoomLevel,
                };
                dragStartRef.current = null;
                setIsDragging(false);
              } else if (e.touches.length === 1 && zoomLevel > 1) {
                const t = e.touches[0];
                setIsDragging(true);
                draggedDistanceRef.current = 0;
                dragStartRef.current = {
                  x: t.clientX,
                  y: t.clientY,
                  panX: pan.x,
                  panY: pan.y,
                };
              }
            }}
            onTouchMove={(e) => {
              if (e.touches.length === 2 && pinchStartRef.current) {
                const t1 = e.touches[0];
                const t2 = e.touches[1];
                const currentDist = Math.hypot(
                  t2.clientX - t1.clientX,
                  t2.clientY - t1.clientY
                );
                const ratio = currentDist / Math.max(1, pinchStartRef.current.distance);
                updateZoom(pinchStartRef.current.zoom * ratio);
              } else if (e.touches.length === 1 && dragStartRef.current && zoomLevel > 1) {
                const t = e.touches[0];
                const dx = t.clientX - dragStartRef.current.x;
                const dy = t.clientY - dragStartRef.current.y;
                draggedDistanceRef.current = Math.max(
                  draggedDistanceRef.current,
                  Math.hypot(dx, dy)
                );
                setPan(
                  clampPan(
                    dragStartRef.current.panX + dx,
                    dragStartRef.current.panY + dy,
                    zoomLevel
                  )
                );
              }
            }}
            onTouchEnd={(e) => {
              if (e.touches.length < 2) {
                pinchStartRef.current = null;
              }
              if (e.touches.length === 0) {
                setIsDragging(false);
                dragStartRef.current = null;
              }
            }}
          >
            <img
              src={product.imageUrl}
              alt={product.name}
              referrerPolicy="no-referrer"
              draggable={false}
              className={`max-w-full max-h-full object-contain rounded-xl shadow-2xl ${
                isDragging ? 'transition-none' : 'transition-transform duration-200 ease-out'
              }`}
              style={{
                transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoomLevel})`,
                willChange: 'transform',
              }}
            />
          </div>

          {/* Bottom Zoom Toolbar */}
          <div
            className="flex flex-col sm:flex-row items-center justify-center gap-3 px-4 py-3.5 border-t border-white/10 bg-[#0B1219]/85 shrink-0"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="inline-flex items-center gap-1.5 p-1 rounded-xl bg-white/10 border border-white/10">
              <button
                type="button"
                onClick={() => updateZoom(zoomLevel - 0.5)}
                disabled={zoomLevel <= 1}
                aria-label="تصغير الصورة"
                className="w-10 h-10 inline-flex items-center justify-center rounded-lg text-white hover:bg-white/15 disabled:opacity-40 disabled:hover:bg-transparent transition-colors cursor-pointer"
              >
                <ZoomOut className="w-4 h-4" />
              </button>

              <span className="min-w-[58px] text-center font-mono-nums text-xs font-bold text-white tabular-nums">
                {Math.round(zoomLevel * 100)}%
              </span>

              <button
                type="button"
                onClick={() => updateZoom(zoomLevel + 0.5)}
                disabled={zoomLevel >= 4}
                aria-label="تكبير الصورة"
                className="w-10 h-10 inline-flex items-center justify-center rounded-lg text-white hover:bg-white/15 disabled:opacity-40 disabled:hover:bg-transparent transition-colors cursor-pointer"
              >
                <ZoomIn className="w-4 h-4" />
              </button>

              <div className="w-px h-5 bg-white/15 mx-1" aria-hidden="true" />

              <button
                type="button"
                onClick={resetZoom}
                disabled={zoomLevel === 1 && pan.x === 0 && pan.y === 0}
                aria-label="إعادة الحجم الأصلي"
                className="h-10 px-3 inline-flex items-center gap-1.5 rounded-lg text-xs font-semibold text-white hover:bg-white/15 disabled:opacity-40 disabled:hover:bg-transparent transition-colors whitespace-nowrap cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>إعادة ضبط</span>
              </button>
            </div>

            <span className="text-[11px] text-slate-300 text-center">
              {zoomLevel > 1
                ? 'اسحب الصورة لتحريكها · اضغط مرة واحدة للعودة للحجم الأصلي'
                : 'اضغط على الصورة أو استخدم عجلة الماوس للتكبير'}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
