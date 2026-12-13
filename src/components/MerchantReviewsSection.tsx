import React, { useEffect, useMemo, useState } from 'react';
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
  BadgeCheck,
  CheckCircle2,
  Clock,
  Coffee,
  Edit3,
  MessageSquare,
  Package,
  Send,
  Sparkles,
  Star,
  Store,
  Trash2,
  UtensilsCrossed,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { invalidatePublicCache } from '../utils/firestorePublicCache';
import { MerchantReview, MerchantType } from '../types';

interface MerchantReviewsSectionProps {
  merchantId: string;
  merchantName: string;
  merchantType: MerchantType;
  userUid: string | null;
  userDisplayName?: string | null;
  isSupervisor?: boolean;
  hasOrderedFromMerchant?: boolean;
  readOnly?: boolean;
  onRequestAuth?: () => void;
}

const RATING_LABELS: Record<number, string> = {
  1: 'سيئ',
  2: 'مقبول',
  3: 'جيد',
  4: 'جيد جداً',
  5: 'ممتاز',
};

const SHOP_TAGS: string[] = [
  'تعامل راقٍ ومحترم',
  'تغليف ممتاز',
  'سرعة في التجهيز',
  'دقة في الطلب',
  'الالتزام بالمواصفات',
];

const FOOD_TAGS: string[] = [
  'طعام طازج وساخن',
  'تغليف محكم ونظيف',
  'سرعة في التحضير',
  'دقة في الطلب والإضافات',
  'تعامل راقٍ ومحترم',
];

function formatReviewDateAr(ts: unknown): string {
  try {
    const d = (ts as { toDate?: () => Date } | null | undefined)?.toDate?.();
    if (!d) return 'الآن';
    return d.toLocaleDateString('ar-EG', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return 'الآن';
  }
}

function MiniStarPicker({
  label,
  value,
  onChange,
  icon,
}: {
  label: string;
  value: number;
  onChange: (next: number) => void;
  icon: React.ReactNode;
}) {
  return (
    <div className="bg-[#F8F9FA] border border-slate-200/80 rounded-xl p-3 flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2 text-xs font-bold text-[#13202C]">
        <span className="inline-flex items-center gap-1.5">
          {icon}
          <span>{label}</span>
        </span>
        <span className="font-mono-nums text-[#C86D24]">{value}/5</span>
      </div>
      <div className="flex items-center gap-1" role="radiogroup" aria-label={label}>
        {[1, 2, 3, 4, 5].map((star) => (
          <button
            key={star}
            type="button"
            role="radio"
            aria-checked={value === star}
            aria-label={`${label}: ${star} من 5`}
            onClick={() => onChange(star)}
            className="p-0.5 rounded hover:bg-amber-100/70 transition-transform active:scale-95 cursor-pointer"
          >
            <Star
              className={`w-4 h-4 ${
                star <= value ? 'text-amber-500 fill-amber-400' : 'text-slate-300'
              }`}
            />
          </button>
        ))}
      </div>
    </div>
  );
}

export function MerchantReviewsSection({
  merchantId,
  merchantName,
  merchantType,
  userUid,
  userDisplayName,
  isSupervisor = false,
  hasOrderedFromMerchant = false,
  readOnly = false,
  onRequestAuth,
}: MerchantReviewsSectionProps) {
  const [reviews, setReviews] = useState<MerchantReview[]>([]);
  const [loading, setLoading] = useState(true);

  const [showComposer, setShowComposer] = useState(false);
  const [rating, setRating] = useState<number>(5);
  const [hoveredRating, setHoveredRating] = useState<number>(0);
  const [serviceRating, setServiceRating] = useState<number>(5);
  const [packagingRating, setPackagingRating] = useState<number>(5);
  const [speedRating, setSpeedRating] = useState<number>(5);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [comment, setComment] = useState<string>('');
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const isFood = merchantType === 'restaurant' || merchantType === 'cafe';
  const entityLabel =
    merchantType === 'cafe' ? 'الكافيه' : merchantType === 'restaurant' ? 'المطعم' : 'المتجر';
  const availableTags = isFood ? FOOD_TAGS : SHOP_TAGS;

  useEffect(() => {
    if (!merchantId) {
      setReviews([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    const q = query(
      collection(db, 'merchantReviews'),
      where('merchantId', '==', merchantId),
      where('active', '==', true)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: MerchantReview[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<MerchantReview, 'id'>) }))
          .sort((a, b) => {
            const ta =
              (a.updatedAt as { toMillis?: () => number })?.toMillis?.() ??
              (a.createdAt as { toMillis?: () => number })?.toMillis?.() ??
              0;
            const tb =
              (b.updatedAt as { toMillis?: () => number })?.toMillis?.() ??
              (b.createdAt as { toMillis?: () => number })?.toMillis?.() ??
              0;
            return tb - ta;
          });
        setReviews(list);
        setLoading(false);
      },
      (err) => {
        setLoading(false);
        handleFirestoreError(err, OperationType.LIST, 'merchantReviews');
      }
    );
    return () => unsub();
  }, [merchantId]);

  const myReview = useMemo(
    () => (userUid ? reviews.find((r) => r.authorId === userUid) ?? null : null),
    [reviews, userUid]
  );

  const stats = useMemo(() => {
    if (reviews.length === 0) {
      return { average: 0, count: 0, serviceAvg: 0, packagingAvg: 0, speedAvg: 0 };
    }
    let sum = 0;
    let serviceSum = 0;
    let packagingSum = 0;
    let speedSum = 0;
    for (const r of reviews) {
      sum += r.rating;
      serviceSum += r.serviceRating || r.rating;
      packagingSum += r.packagingRating || r.rating;
      speedSum += r.speedRating || r.rating;
    }
    const n = reviews.length;
    return {
      average: Math.round((sum / n) * 10) / 10,
      count: n,
      serviceAvg: Math.round((serviceSum / n) * 10) / 10,
      packagingAvg: Math.round((packagingSum / n) * 10) / 10,
      speedAvg: Math.round((speedSum / n) * 10) / 10,
    };
  }, [reviews]);

  function openComposerForCreateOrEdit() {
    if (!userUid) {
      onRequestAuth?.();
      return;
    }
    if (myReview) {
      setRating(myReview.rating);
      setServiceRating(myReview.serviceRating || myReview.rating);
      setPackagingRating(myReview.packagingRating || myReview.rating);
      setSpeedRating(myReview.speedRating || myReview.rating);
      setSelectedTags(Array.isArray(myReview.tags) ? myReview.tags.slice(0, 5) : []);
      setComment(myReview.comment || '');
    } else {
      setRating(5);
      setServiceRating(5);
      setPackagingRating(5);
      setSpeedRating(5);
      setSelectedTags([]);
      setComment('');
    }
    setErrorMsg(null);
    setSuccessMsg(null);
    setShowComposer(true);
  }

  function handleToggleTag(tag: string) {
    setSelectedTags((prev) => {
      if (prev.includes(tag)) {
        return prev.filter((t) => t !== tag);
      }
      if (prev.length >= 5) return prev;
      return [...prev, tag];
    });
  }

  async function handleSubmitReview(e: React.FormEvent) {
    e.preventDefault();
    if (!userUid) {
      onRequestAuth?.();
      return;
    }

    const safeRating = Math.max(1, Math.min(5, Math.trunc(rating)));
    const safeService = Math.max(1, Math.min(5, Math.trunc(serviceRating)));
    const safePackaging = Math.max(1, Math.min(5, Math.trunc(packagingRating)));
    const safeSpeed = Math.max(1, Math.min(5, Math.trunc(speedRating)));
    const cleanComment = comment.trim().slice(0, 600);
    const cleanTags = selectedTags
      .map((t) => t.trim().slice(0, 40))
      .filter((t) => t.length >= 2)
      .slice(0, 5);
    const safeAuthorName = (userDisplayName?.trim() || 'عميل سند').slice(0, 120);
    const safeMerchantName = (merchantName?.trim() || 'تاجر مشارك').slice(0, 140);
    const resolvedAuthorName = safeAuthorName.length >= 2 ? safeAuthorName : 'عميل سند';
    const resolvedMerchantName = safeMerchantName.length >= 2 ? safeMerchantName : 'تاجر مشارك';

    const reviewId = `${merchantId}__${userUid}`;
    const path = `merchantReviews/${reviewId}`;
    const reviewRef = doc(db, 'merchantReviews', reviewId);

    setSaving(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      if (myReview) {
        await updateDoc(reviewRef, {
          merchantName: resolvedMerchantName,
          merchantType,
          authorName: resolvedAuthorName,
          rating: safeRating,
          serviceRating: safeService,
          packagingRating: safePackaging,
          speedRating: safeSpeed,
          comment: cleanComment,
          tags: cleanTags,
          verifiedOrder: Boolean(myReview.verifiedOrder || hasOrderedFromMerchant),
          updatedAt: serverTimestamp(),
        });
        setSuccessMsg(`تم تحديث تقييمك لـ ${entityLabel} بنجاح ✓`);
      } else {
        await setDoc(reviewRef, {
          merchantId,
          merchantName: resolvedMerchantName,
          merchantType,
          authorId: userUid,
          authorName: resolvedAuthorName,
          rating: safeRating,
          serviceRating: safeService,
          packagingRating: safePackaging,
          speedRating: safeSpeed,
          comment: cleanComment,
          tags: cleanTags,
          verifiedOrder: Boolean(hasOrderedFromMerchant),
          active: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setSuccessMsg(`شكراً لك! تم نشر تقييمك لتجربتك مع ${entityLabel} بنجاح ✓`);
      }
      invalidatePublicCache(['merchantReviews']);
      setShowComposer(false);
      window.setTimeout(() => setSuccessMsg(null), 4500);
    } catch (err) {
      setErrorMsg('تعذر حفظ التقييم حالياً. تأكد من تسجيل الدخول وحاول مرة أخرى.');
      handleFirestoreError(err, OperationType.WRITE, path);
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteReview(review: MerchantReview) {
    setDeletingId(review.id);
    const path = `merchantReviews/${review.id}`;
    try {
      await deleteDoc(doc(db, 'merchantReviews', review.id));
      invalidatePublicCache(['merchantReviews']);
      if (review.authorId === userUid) {
        setShowComposer(false);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    } finally {
      setDeletingId(null);
    }
  }

  const displayOverallStars = hoveredRating || rating;

  return (
    <section
      id={`merchant-reviews-${merchantId}`}
      aria-label={`تقييمات العملاء لـ ${merchantName}`}
      className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xs"
    >
      {/* Header & Overall Score Breakdown */}
      <div className="p-5 sm:p-6 bg-gradient-to-l from-amber-50/70 via-white to-slate-50/50 border-b border-slate-200/80 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-xl bg-[#13202C] text-[#F59E0B] flex items-center justify-center shrink-0">
              {merchantType === 'cafe' ? (
                <Coffee className="w-5 h-5" />
              ) : merchantType === 'restaurant' ? (
                <UtensilsCrossed className="w-5 h-5" />
              ) : (
                <Store className="w-5 h-5" />
              )}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-display text-base sm:text-lg font-extrabold text-[#13202C]">
                  تقييمات تجربة العملاء مع {entityLabel}
                </h3>
                <span className="px-2 py-0.5 rounded-md bg-amber-100/90 text-[#9A4E12] border border-amber-200 text-[11px] font-bold">
                  منفصل عن تقييم المنتجات
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                آراء العملاء حول التعامل، جودة التغليف والتحضير، وسرعة تجهيز الطلبات لدى «{merchantName}»
              </p>
            </div>
          </div>

          {!readOnly && (
            <button
              type="button"
              onClick={openComposerForCreateOrEdit}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
            >
              {myReview ? <Edit3 className="w-4 h-4" /> : <Star className="w-4 h-4 fill-white" />}
              <span>
                {!userUid
                  ? `سجّل دخولك لتقييم ${entityLabel}`
                  : myReview
                    ? `تعديل تقييمك لـ ${entityLabel}`
                    : `قيّم تجربتك مع ${entityLabel}`}
              </span>
            </button>
          )}
        </div>

        {/* Summary Score & 3 Sub-Criteria Bars */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
          <div className="lg:col-span-4 bg-white border border-amber-200/80 rounded-xl p-4 flex items-center gap-4">
            <div className="text-center shrink-0">
              <div className="font-mono-nums text-3xl sm:text-4xl font-extrabold text-[#13202C] leading-none">
                {stats.count > 0 ? stats.average.toFixed(1) : '—'}
              </div>
              <div className="text-[11px] font-semibold text-slate-500 mt-1">من 5 نجوم</div>
            </div>
            <div className="space-y-1.5 min-w-0">
              <div className="flex items-center gap-0.5">
                {[1, 2, 3, 4, 5].map((star) => (
                  <Star
                    key={star}
                    className={`w-4 h-4 ${
                      star <= Math.round(stats.average)
                        ? 'text-amber-500 fill-amber-400'
                        : 'text-slate-200'
                    }`}
                  />
                ))}
              </div>
              <div className="text-xs font-bold text-[#13202C]">
                {stats.count > 0
                  ? `${stats.count} ${stats.count === 1 ? 'تقييم عميل' : 'تقييمات عملاء'}`
                  : `لا توجد تقييمات لهذا ${entityLabel} بعد`}
              </div>
              <div className="text-[11px] text-slate-500">
                {stats.count > 0
                  ? 'تقييم مباشر للتعامل والتجهيز والتغليف'
                  : `كن أول من يقيّم تجربته مع ${merchantName}`}
              </div>
            </div>
          </div>

          <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[
              {
                label: 'التعامل والخدمة',
                avg: stats.serviceAvg,
                icon: <Sparkles className="w-3.5 h-3.5 text-[#C86D24]" />,
              },
              {
                label: isFood ? 'التغليف والتحضير' : 'التغليف والترتيب',
                avg: stats.packagingAvg,
                icon: <Package className="w-3.5 h-3.5 text-[#C86D24]" />,
              },
              {
                label: 'سرعة التجهيز',
                avg: stats.speedAvg,
                icon: <Clock className="w-3.5 h-3.5 text-[#C86D24]" />,
              },
            ].map((metric) => {
              const pct = stats.count > 0 ? Math.min(100, (metric.avg / 5) * 100) : 0;
              return (
                <div
                  key={metric.label}
                  className="bg-white border border-slate-200/80 rounded-xl p-3.5 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-bold text-[#13202C]">
                      {metric.icon}
                      <span>{metric.label}</span>
                    </span>
                    <span className="font-mono-nums font-extrabold text-[#C86D24]">
                      {stats.count > 0 ? metric.avg.toFixed(1) : '—'}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-l from-[#C86D24] to-amber-400 transition-all duration-300"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Feedback Banner */}
      {successMsg && (
        <div className="mx-5 mt-4 rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs font-bold text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Interactive Review Composer */}
      {!readOnly && showComposer && userUid && (
        <form
          onSubmit={handleSubmitReview}
          className="p-5 sm:p-6 bg-amber-50/40 border-b border-amber-200/80 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="font-display text-sm sm:text-base font-extrabold text-[#13202C]">
                {myReview ? `تعديل تقييمك لـ ${merchantName}` : `شارك تجربتك مع ${merchantName}`}
              </h4>
              <p className="text-[11px] text-slate-600 mt-0.5">
                هذا التقييم خاص بالتعامل والتجهيز والتغليف لدى {entityLabel} بشكل منفصل عن تقييم المنتجات
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowComposer(false)}
              className="text-xs font-semibold text-slate-500 hover:text-[#13202C] cursor-pointer"
            >
              إغلاق النموذج
            </button>
          </div>

          {/* Overall Star Selector */}
          <div className="bg-white border border-amber-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="text-xs font-extrabold text-[#13202C]">التقييم العام لتجربتك مع {entityLabel}</div>
              <div
                className="flex items-center gap-1"
                onMouseLeave={() => setHoveredRating(0)}
                role="radiogroup"
                aria-label={`التقييم العام لـ ${merchantName}`}
              >
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    role="radio"
                    aria-checked={rating === star}
                    aria-label={`${star} نجوم — ${RATING_LABELS[star]}`}
                    onMouseEnter={() => setHoveredRating(star)}
                    onClick={() => setRating(star)}
                    className="p-1 rounded-lg hover:bg-amber-100/70 transition-transform active:scale-95 cursor-pointer"
                  >
                    <Star
                      className={`w-7 h-7 transition-colors ${
                        star <= displayOverallStars
                          ? 'text-amber-500 fill-amber-400'
                          : 'text-slate-300'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>
            <span className="px-3 py-1.5 rounded-lg bg-amber-100/80 border border-amber-200 text-xs font-extrabold text-[#9A4E12]">
              {displayOverallStars}/5 · {RATING_LABELS[displayOverallStars]}
            </span>
          </div>

          {/* 3 Experience Sub-Ratings */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <MiniStarPicker
              label="التعامل والخدمة"
              value={serviceRating}
              onChange={setServiceRating}
              icon={<Sparkles className="w-3.5 h-3.5 text-[#C86D24]" />}
            />
            <MiniStarPicker
              label={isFood ? 'التغليف والتحضير' : 'التغليف والترتيب'}
              value={packagingRating}
              onChange={setPackagingRating}
              icon={<Package className="w-3.5 h-3.5 text-[#C86D24]" />}
            />
            <MiniStarPicker
              label="سرعة التجهيز"
              value={speedRating}
              onChange={setSpeedRating}
              icon={<Clock className="w-3.5 h-3.5 text-[#C86D24]" />}
            />
          </div>

          {/* Experience Quick Tags */}
          <div className="space-y-1.5">
            <div className="text-xs font-bold text-slate-700">أبرز ما أعجبك (اختياري):</div>
            <div className="flex flex-wrap items-center gap-1.5">
              {availableTags.map((tag) => {
                const active = selectedTags.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => handleToggleTag(tag)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#13202C] text-white border-[#13202C]'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-[#C86D24] hover:text-[#9A4E12]'
                    }`}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Optional Written Comment */}
          <div className="space-y-1">
            <label className="block text-xs font-bold text-slate-700">
              رأيك وتفاصيل تجربتك مع {entityLabel} (اختياري)
            </label>
            <textarea
              rows={3}
              maxLength={600}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder={`اكتب ملاحظتك حول التعامل أو التغليف أو سرعة التجهيز لدى ${merchantName}...`}
              className="w-full text-xs sm:text-sm px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-[#C86D24] resize-none"
            />
            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <span>
                {hasOrderedFromMerchant
                  ? 'سيظهر تقييمك بشارة «عميل موثّق الطلب ✓»'
                  : 'تقييمك يساعد باقي الموظفين على اختيار أفضل المتاجر والمطاعم'}
              </span>
              <span className="font-mono-nums">{comment.length}/600</span>
            </div>
          </div>

          {errorMsg && (
            <div className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2.5">
              {errorMsg}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowComposer(false)}
              className="px-4 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-bold hover:bg-slate-50 cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-xs font-bold disabled:opacity-50 transition-colors cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>
                {saving
                  ? 'جاري حفظ التقييم...'
                  : myReview
                    ? 'حفظ تعديل التقييم'
                    : `نشر تقييم ${entityLabel}`}
              </span>
            </button>
          </div>
        </form>
      )}

      {/* Reviews List */}
      <div className="p-5 sm:p-6">
        {loading ? (
          <div className="space-y-3">
            {[1, 2].map((n) => (
              <div key={n} className="h-24 rounded-xl bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : reviews.length === 0 ? (
          <div className="text-center py-8 space-y-2.5">
            <MessageSquare className="w-8 h-8 text-slate-300 mx-auto" />
            <div className="text-sm font-bold text-[#13202C]">
              لا توجد تقييمات لـ {merchantName} حتى الآن
            </div>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              {readOnly
                ? 'بمجرد أن يقيّم العملاء تجربتهم مع متجرك أو مطعمك ستظهر جميع التقييمات والتفاصيل هنا مباشرة.'
                : `هل جربت الطلب من ${merchantName}؟ شارك تقييمك للخدمة والتغليف وسرعة التجهيز الآن.`}
            </p>
          </div>
        ) : (
          <div className="space-y-3.5">
            {reviews.map((rev) => {
              const isAuthor = Boolean(userUid && rev.authorId === userUid);
              const canDelete = isAuthor || isSupervisor;
              return (
                <article
                  key={rev.id}
                  className={`rounded-xl border p-4 space-y-2.5 ${
                    isAuthor
                      ? 'bg-amber-50/40 border-amber-200'
                      : 'bg-[#F8F9FA] border-slate-200/80'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs sm:text-sm font-extrabold text-[#13202C]">
                          {rev.authorName}
                        </span>
                        {rev.verifiedOrder && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-bold">
                            <BadgeCheck className="w-3 h-3 text-emerald-600" />
                            <span>عميل موثّق الطلب</span>
                          </span>
                        )}
                        {isAuthor && (
                          <span className="px-2 py-0.5 rounded-md bg-amber-100 text-[#9A4E12] text-[10px] font-bold">
                            تقييمك
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                        <div className="flex items-center gap-0.5">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <Star
                              key={star}
                              className={`w-3.5 h-3.5 ${
                                star <= rev.rating
                                  ? 'text-amber-500 fill-amber-400'
                                  : 'text-slate-300'
                              }`}
                            />
                          ))}
                        </div>
                        <span className="font-mono-nums font-bold text-[#13202C]">
                          {rev.rating}/5
                        </span>
                        <span>·</span>
                        <span>{formatReviewDateAr(rev.updatedAt ?? rev.createdAt)}</span>
                      </div>
                    </div>

                    {!readOnly && (isAuthor || canDelete) && (
                      <div className="flex items-center gap-1.5 shrink-0">
                        {isAuthor && (
                          <button
                            type="button"
                            onClick={openComposerForCreateOrEdit}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:border-[#C86D24] text-[11px] font-bold text-[#13202C] cursor-pointer"
                          >
                            <Edit3 className="w-3 h-3 text-[#C86D24]" />
                            <span>تعديل</span>
                          </button>
                        )}
                        {canDelete && (
                          <button
                            type="button"
                            disabled={deletingId === rev.id}
                            onClick={() => void handleDeleteReview(rev)}
                            aria-label="حذف التقييم"
                            className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-400 hover:text-rose-600 hover:border-rose-200 disabled:opacity-50 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Experience Sub-Criteria Mini Summary */}
                  <div className="flex flex-wrap items-center gap-2 text-[11px]">
                    <span className="px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-700 font-semibold">
                      التعامل:{' '}
                      <strong className="font-mono-nums text-[#C86D24]">
                        {rev.serviceRating || rev.rating}/5
                      </strong>
                    </span>
                    <span className="px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-700 font-semibold">
                      التغليف:{' '}
                      <strong className="font-mono-nums text-[#C86D24]">
                        {rev.packagingRating || rev.rating}/5
                      </strong>
                    </span>
                    <span className="px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-700 font-semibold">
                      سرعة التجهيز:{' '}
                      <strong className="font-mono-nums text-[#C86D24]">
                        {rev.speedRating || rev.rating}/5
                      </strong>
                    </span>
                  </div>

                  {/* Tags */}
                  {Array.isArray(rev.tags) && rev.tags.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {rev.tags.map((tag) => (
                        <span
                          key={tag}
                          className="px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200/80 text-[#9A4E12] text-[10px] font-bold"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}

                  {rev.comment && (
                    <p className="text-xs sm:text-sm text-slate-700 leading-relaxed bg-white border border-slate-200/70 rounded-lg px-3.5 py-2.5">
                      {rev.comment}
                    </p>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
