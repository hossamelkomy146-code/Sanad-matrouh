import React, { useState } from 'react';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { CheckCircle2, Edit3, Send, Star, Truck } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { Order } from '../types';

interface CourierRatingWidgetProps {
  order: Order;
  canRate?: boolean;
}

const RATING_LABELS: Record<number, string> = {
  1: 'سيئ',
  2: 'مقبول',
  3: 'جيد',
  4: 'جيد جداً',
  5: 'ممتاز',
};

const QUICK_TAGS: string[] = [
  'التزام بالمواعيد',
  'تعامل راقٍ ومحترم',
  'حفاظ على سلامة الطلب',
  'سرعة في التوصيل',
];

export function CourierRatingWidget({ order, canRate = true }: CourierRatingWidgetProps) {
  const existingRating =
    typeof order.courierRating === 'number' && order.courierRating >= 1 && order.courierRating <= 5
      ? Math.round(order.courierRating)
      : 0;
  const existingComment = (order.courierRatingComment || '').trim();

  const [isEditing, setIsEditing] = useState(false);
  const [selectedStars, setSelectedStars] = useState<number>(existingRating || 5);
  const [hoveredStars, setHoveredStars] = useState<number>(0);
  const [comment, setComment] = useState<string>(existingComment);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [justSaved, setJustSaved] = useState(false);

  // Only show for delivered orders that have an assigned delivery courier
  if (order.status !== 'delivered' || !order.assignedCourierId) {
    return null;
  }

  // If viewer cannot rate (e.g., supervisor viewing another customer's order) and not rated yet, hide form
  if (!canRate && existingRating === 0) {
    return null;
  }

  const courierLabel = order.assignedCourierName || 'مندوب التوصيل';
  const displayStars = hoveredStars || selectedStars;

  function handleToggleQuickTag(tag: string) {
    setComment((prev) => {
      const current = prev.trim();
      if (current.includes(tag)) {
        return current
          .split('،')
          .map((part) => part.trim())
          .filter((part) => part && part !== tag)
          .join('، ');
      }
      const next = current ? `${current}، ${tag}` : tag;
      return next.slice(0, 300);
    });
  }

  async function handleSubmitRating(e: React.FormEvent) {
    e.preventDefault();
    const safeStars = Math.max(1, Math.min(5, Math.trunc(selectedStars)));
    if (safeStars < 1 || safeStars > 5) {
      setErrorMsg('يرجى اختيار عدد النجوم من 1 إلى 5 لتقييم المندوب.');
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    const cleanComment = comment.trim().slice(0, 300);
    const path = `orders/${order.id}`;

    try {
      await updateDoc(doc(db, 'orders', order.id), {
        courierRating: safeStars,
        courierRatingComment: cleanComment,
        courierRatedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setIsEditing(false);
      setJustSaved(true);
      window.setTimeout(() => setJustSaved(false), 4000);
    } catch (err) {
      setErrorMsg('تعذر حفظ تقييم المندوب حالياً، يرجى المحاولة مرة أخرى.');
      handleFirestoreError(err, OperationType.UPDATE, path);
    } finally {
      setSaving(false);
    }
  }

  // Submitted rating view
  if (existingRating > 0 && !isEditing) {
    return (
      <div className="rounded-xl bg-amber-50/70 border border-amber-200/90 p-4 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-amber-100 text-[#C86D24] flex items-center justify-center shrink-0">
              <Truck className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 text-xs font-extrabold text-[#13202C]">
                <span>تقييم مندوب التوصيل: {courierLabel}</span>
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md">
                  <CheckCircle2 className="w-3 h-3" />
                  <span>تم التقييم</span>
                </span>
              </div>
              <div className="flex items-center gap-1.5 mt-1">
                <div className="flex items-center gap-0.5" aria-label={`تقييم ${existingRating} من 5`}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Star
                      key={star}
                      className={`w-4 h-4 ${
                        star <= existingRating
                          ? 'text-amber-500 fill-amber-400'
                          : 'text-slate-300'
                      }`}
                    />
                  ))}
                </div>
                <span className="font-mono-nums text-xs font-extrabold text-[#13202C]">
                  {existingRating}/5
                </span>
                <span className="text-[11px] font-semibold text-[#9A4E12]">
                  · {RATING_LABELS[existingRating]}
                </span>
              </div>
            </div>
          </div>

          {canRate && (
            <button
              type="button"
              onClick={() => {
                setSelectedStars(existingRating);
                setComment(existingComment);
                setErrorMsg(null);
                setIsEditing(true);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-bold text-[#13202C] bg-white border border-amber-200 hover:border-[#C86D24] rounded-lg transition-colors cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5 text-[#C86D24]" />
              <span>تعديل التقييم</span>
            </button>
          )}
        </div>

        {existingComment && (
          <p className="text-xs text-slate-700 bg-white/90 border border-amber-200/60 rounded-lg px-3 py-2 leading-relaxed">
            «{existingComment}»
          </p>
        )}

        {justSaved && (
          <div className="text-[11px] font-bold text-emerald-700">
            شكراً لك! تم حفظ تقييمك للمندوب بنجاح لتحسين جودة التوصيل في سند ✓
          </div>
        )}
      </div>
    );
  }

  // Interactive Rating Form
  return (
    <form
      onSubmit={handleSubmitRating}
      className="rounded-xl bg-gradient-to-l from-amber-50/75 via-white to-slate-50/60 border border-amber-200 p-4 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-[#C86D24] text-white flex items-center justify-center shrink-0">
            <Star className="w-4 h-4 fill-white" />
          </div>
          <div>
            <div className="text-xs sm:text-sm font-extrabold text-[#13202C]">
              تقييم مندوب التوصيل: {courierLabel}
            </div>
            <div className="text-[11px] text-slate-500">
              كيف كانت تجربتك مع المندوب في استلام هذا الطلب؟
            </div>
          </div>
        </div>

        {isEditing && (
          <button
            type="button"
            onClick={() => setIsEditing(false)}
            className="text-[11px] font-semibold text-slate-500 hover:text-[#13202C] cursor-pointer"
          >
            إلغاء التعديل
          </button>
        )}
      </div>

      {/* Interactive 5-Star Selector */}
      <div className="flex flex-wrap items-center gap-3">
        <div
          className="flex items-center gap-1"
          onMouseLeave={() => setHoveredStars(0)}
          role="radiogroup"
          aria-label="تقييم مندوب التوصيل بالنجوم"
        >
          {[1, 2, 3, 4, 5].map((star) => {
            const active = star <= displayStars;
            return (
              <button
                key={star}
                type="button"
                role="radio"
                aria-checked={selectedStars === star}
                aria-label={`${star} نجوم — ${RATING_LABELS[star]}`}
                onMouseEnter={() => setHoveredStars(star)}
                onClick={() => setSelectedStars(star)}
                className="p-1 rounded-lg hover:bg-amber-100/70 transition-transform active:scale-95 cursor-pointer"
              >
                <Star
                  className={`w-6 h-6 transition-colors ${
                    active ? 'text-amber-500 fill-amber-400' : 'text-slate-300'
                  }`}
                />
              </button>
            );
          })}
        </div>

        <span className="text-xs font-extrabold text-[#9A4E12] bg-amber-100/80 border border-amber-200 px-2.5 py-1 rounded-lg">
          {displayStars}/5 · {RATING_LABELS[displayStars]}
        </span>
      </div>

      {/* Quick Positive Tags */}
      <div className="flex flex-wrap items-center gap-1.5">
        {QUICK_TAGS.map((tag) => {
          const active = comment.includes(tag);
          return (
            <button
              key={tag}
              type="button"
              onClick={() => handleToggleQuickTag(tag)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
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

      {/* Optional Review Comment */}
      <div className="space-y-1">
        <textarea
          rows={2}
          maxLength={300}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="اكتب ملاحظتك عن سرعة التوصيل وتعامل المندوب (اختياري)..."
          className="w-full text-xs px-3 py-2 bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-[#C86D24] resize-none"
        />
        <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
          <span>ملاحظتك تساعدنا على مكافأة أفضل المناديب وتحسين الخدمة</span>
          <span className="font-mono-nums">{comment.length}/300</span>
        </div>
      </div>

      {errorMsg && (
        <div className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
          {errorMsg}
        </div>
      )}

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-xs font-bold rounded-xl disabled:opacity-50 transition-colors cursor-pointer shadow-2xs"
        >
          <Send className="w-3.5 h-3.5" />
          <span>
            {saving
              ? 'جاري حفظ التقييم...'
              : isEditing
                ? 'حفظ تعديل التقييم'
                : 'إرسال تقييم المندوب'}
          </span>
        </button>
      </div>
    </form>
  );
}
