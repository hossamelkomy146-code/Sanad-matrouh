import React, { useEffect, useMemo, useRef, useState } from 'react';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { Camera, CheckCircle2, RefreshCw, RotateCcw, Trash2, X } from 'lucide-react';
import { db } from '../lib/firebase';
import {
  Order,
  PAYMENT_METHOD_LABELS,
  RETURN_REASON_LABELS,
  RETURN_RESOLUTION_LABELS,
  ReturnRequestReason,
  ReturnRequestType,
  ReturnResolutionType,
} from '../types';
import { compressImageFileToDataUrl } from '../utils/imageUpload';
import { formatEGP } from '../utils/pricing';
import { triggerHaptic } from '../utils/appExperience';

interface ReturnRequestModalProps {
  order: Order | null;
  userUid: string;
  onClose: () => void;
  onSubmitted?: (requestNumber: string) => void;
}

const REASON_OPTIONS: ReturnRequestReason[] = [
  'damaged',
  'wrong_item',
  'missing_item',
  'size_mismatch',
  'quality_issue',
  'other',
];

export function ReturnRequestModal({
  order,
  userUid,
  onClose,
  onSubmitted,
}: ReturnRequestModalProps) {
  const [requestType, setRequestType] = useState<ReturnRequestType>('return');
  const [reason, setReason] = useState<ReturnRequestReason>('damaged');
  const [selectedIndices, setSelectedIndices] = useState<number[]>(() =>
    order ? order.items.map((_, idx) => idx) : []
  );
  const [preferredResolution, setPreferredResolution] = useState<ReturnResolutionType>(() => {
    if (!order) return 'salary_adjustment';
    return order.paymentMethod === 'cod' ? 'cash_refund' : 'salary_adjustment';
  });
  const [details, setDetails] = useState('');
  const [evidenceImageUrl, setEvidenceImageUrl] = useState('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!order) return;
    setRequestType('return');
    setReason('damaged');
    setSelectedIndices(order.items.map((_, idx) => idx));
    setPreferredResolution(order.paymentMethod === 'cod' ? 'cash_refund' : 'salary_adjustment');
    setDetails('');
    setEvidenceImageUrl('');
    setErrorMsg(null);
  }, [order?.id]);

  const computedSummary = useMemo(() => {
    if (!order) {
      return { itemNamesSummary: '', refundAmount: 0, merchantId: '', merchantName: '' };
    }
    const chosen = order.items.filter((_, idx) => selectedIndices.includes(idx));
    const names = chosen
      .map((item) => `${item.name} (×${item.quantity})`)
      .join(' + ')
      .slice(0, 400);
    const total = Math.round(chosen.reduce((acc, item) => acc + item.lineFinalTotal, 0) * 100) / 100;
    const firstMerchantItem = chosen.find((item) => item.merchantId);
    return {
      itemNamesSummary: names,
      refundAmount: Math.min(order.finalTotal, Math.max(0, total)),
      merchantId: (firstMerchantItem?.merchantId || '').slice(0, 128),
      merchantName: (firstMerchantItem?.merchantShopName || '').slice(0, 140),
    };
  }, [order, selectedIndices]);

  if (!order) return null;

  function toggleItemIndex(idx: number) {
    setSelectedIndices((prev) =>
      prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx]
    );
  }

  async function handlePhotoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    setErrorMsg(null);
    try {
      const { dataUrl } = await compressImageFileToDataUrl(file, 88000);
      setEvidenceImageUrl(dataUrl);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذر تحميل الصورة، جرب صورة أخرى.');
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!order || submittingRef.current || submitting) return;

    if (order.status === 'cancelled') {
      setErrorMsg('لا يمكن تقديم طلب استبدال أو استرجاع لطلب ملغي بالفعل.');
      return;
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setErrorMsg('لا يوجد اتصال بالإنترنت حالياً. يرجى التحقق من الشبكة والمحاولة مرة أخرى.');
      return;
    }
    if (selectedIndices.length === 0) {
      setErrorMsg('يرجى اختيار منتج واحد على الأقل للاسترجاع أو الاستبدال.');
      return;
    }
    const cleanDetails = details.trim().slice(0, 800);
    if (cleanDetails.length < 5) {
      setErrorMsg('يرجى كتابة وصف مختصر للمشكلة أو سبب الطلب (5 أحرف على الأقل).');
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const requestNumber = `RET-${String(Date.now()).slice(-6)}`;
      const cleanCustomerName = (order.customerName || 'عميل سند').trim().slice(0, 120);
      const cleanPhone = (order.phone || '01000000000').trim().slice(0, 25);
      const cleanCompany = (order.companyName || 'عميل فردي').trim().slice(0, 140);

      await addDoc(collection(db, 'returnRequests'), {
        requestNumber,
        orderId: order.id,
        orderNumber: order.orderNumber.slice(0, 40),
        customerId: userUid,
        customerName: cleanCustomerName.length >= 2 ? cleanCustomerName : 'عميل سند',
        customerPhone: cleanPhone.length >= 8 ? cleanPhone : '01000000000',
        companyName: cleanCompany.length >= 2 ? cleanCompany : 'عميل فردي',
        paymentMethod: order.paymentMethod,
        requestType,
        reason,
        preferredResolution: requestType === 'exchange' ? 'replacement' : preferredResolution,
        itemNamesSummary:
          computedSummary.itemNamesSummary.length >= 2
            ? computedSummary.itemNamesSummary
            : `منتجات الطلب ${order.orderNumber}`,
        refundAmount: computedSummary.refundAmount,
        merchantId: computedSummary.merchantId,
        merchantName: computedSummary.merchantName,
        details: cleanDetails,
        evidenceImageUrl: evidenceImageUrl.slice(0, 100000),
        status: 'pending',
        supervisorNotes: '',
        handledByName: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      triggerHaptic('success');
      onSubmitted?.(requestNumber);
      onClose();
    } catch (err) {
      console.error('Firestore CREATE failed at returnRequests:', err);
      const code = (err as { code?: string } | null)?.code;
      setErrorMsg(
        code === 'permission-denied'
          ? 'تعذر إرسال الطلب — تأكد من توثيق حسابك وأن الطلب غير ملغي.'
          : 'تعذر إرسال طلب الاستبدال أو الاسترجاع الآن. يرجى التحقق من الاتصال والمحاولة مرة أخرى.'
      );
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#13202C]/60 backdrop-blur-[1px] p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="تقديم طلب استبدال أو استرجاع إلكتروني"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl max-h-[90dvh] overflow-y-auto bg-white border border-slate-200 rounded-2xl shadow-2xl p-5 sm:p-6 space-y-5"
      >
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 text-[#C86D24] flex items-center justify-center shrink-0">
              <RotateCcw className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-base sm:text-lg font-extrabold text-[#13202C]">
                طلب استبدال أو استرجاع إلكتروني
              </h2>
              <p className="text-xs text-slate-500">
                الطلب رقم <span className="font-mono-nums font-bold">{order.orderNumber}</span> ·{' '}
                {PAYMENT_METHOD_LABELS[order.paymentMethod]?.label ?? order.paymentMethod}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="p-1.5 text-slate-400 hover:text-[#13202C] rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Request Type */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-[#13202C]">نوع الطلب *</label>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setRequestType('return');
                  setPreferredResolution(
                    order.paymentMethod === 'cod' ? 'cash_refund' : 'salary_adjustment'
                  );
                }}
                className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                  requestType === 'return'
                    ? 'bg-[#13202C] text-white border-[#13202C]'
                    : 'bg-[#F8F9FA] text-[#13202C] border-slate-200 hover:border-[#C86D24]'
                }`}
              >
                <RotateCcw className="w-4 h-4" />
                <span>استرجاع وتسوية الرصيد</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setRequestType('exchange');
                  setPreferredResolution('replacement');
                }}
                className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                  requestType === 'exchange'
                    ? 'bg-[#C86D24] text-white border-[#C86D24]'
                    : 'bg-[#F8F9FA] text-[#13202C] border-slate-200 hover:border-[#C86D24]'
                }`}
              >
                <RefreshCw className="w-4 h-4" />
                <span>استبدال بمنتج آخر</span>
              </button>
            </div>
          </div>

          {/* Affected Items Picker */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-[#13202C]">
              اختر المنتجات المشمولة بالطلب *
            </label>
            <div className="space-y-1.5 max-h-40 overflow-y-auto p-2.5 rounded-xl bg-[#F8F9FA] border border-slate-200">
              {order.items.map((item, idx) => {
                const checked = selectedIndices.includes(idx);
                return (
                  <label
                    key={`${item.productId}-${idx}`}
                    className="flex items-center justify-between gap-2 p-2 rounded-lg bg-white border border-slate-200/80 cursor-pointer hover:border-[#C86D24]"
                  >
                    <span className="flex items-center gap-2 text-xs font-semibold text-[#13202C] min-w-0">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleItemIndex(idx)}
                        className="accent-[#C86D24] w-4 h-4 shrink-0"
                      />
                      <span className="truncate">
                        {item.name} × {item.quantity}
                      </span>
                    </span>
                    <span className="font-mono-nums text-xs font-bold text-[#C86D24] shrink-0">
                      {formatEGP(item.lineFinalTotal)}
                    </span>
                  </label>
                );
              })}
            </div>
            <div className="text-[11px] font-bold text-emerald-700">
              قيمة التسوية / الاسترداد التقديرية:{' '}
              <span className="font-mono-nums">{formatEGP(computedSummary.refundAmount)}</span>
            </div>
          </div>

          {/* Reason & Resolution */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#13202C] mb-1">سبب الطلب *</label>
              <select
                value={reason}
                onChange={(e) => setReason(e.target.value as ReturnRequestReason)}
                className="w-full px-3 py-2.5 text-xs bg-[#F8F9FA] border border-slate-200 rounded-xl focus:outline-none focus:border-[#C86D24]"
              >
                {REASON_OPTIONS.map((r) => (
                  <option key={r} value={r}>
                    {RETURN_REASON_LABELS[r]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#13202C] mb-1">
                طريقة التسوية المفضلة
              </label>
              <select
                value={requestType === 'exchange' ? 'replacement' : preferredResolution}
                disabled={requestType === 'exchange'}
                onChange={(e) => setPreferredResolution(e.target.value as ReturnResolutionType)}
                className="w-full px-3 py-2.5 text-xs bg-[#F8F9FA] border border-slate-200 rounded-xl focus:outline-none focus:border-[#C86D24] disabled:opacity-70"
              >
                <option value="salary_adjustment">
                  {RETURN_RESOLUTION_LABELS.salary_adjustment}
                </option>
                <option value="cash_refund">{RETURN_RESOLUTION_LABELS.cash_refund}</option>
                <option value="replacement">{RETURN_RESOLUTION_LABELS.replacement}</option>
              </select>
            </div>
          </div>

          {/* Details */}
          <div>
            <label className="block text-xs font-bold text-[#13202C] mb-1">
              تفاصيل المشكلة أو الملاحظات *
            </label>
            <textarea
              rows={3}
              required
              minLength={5}
              maxLength={800}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="اكتب توضيحاً مختصراً لحالة المنتج أو المنتج البديل المطلوب..."
              className="w-full px-3.5 py-2.5 text-xs bg-[#F8F9FA] border border-slate-200 rounded-xl focus:outline-none focus:border-[#C86D24]"
            />
          </div>

          {/* Optional Photo Upload */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-[#13202C]">
              إرفاق صورة للمنتج (اختياري — يُسرّع قبول الطلب)
            </label>
            {evidenceImageUrl ? (
              <div className="relative inline-block">
                <img
                  src={evidenceImageUrl}
                  alt="صورة المنتج المرفقة"
                  className="w-32 h-32 object-cover rounded-xl border border-slate-200"
                />
                <button
                  type="button"
                  onClick={() => setEvidenceImageUrl('')}
                  aria-label="حذف الصورة"
                  className="absolute -top-2 -left-2 p-1 rounded-full bg-rose-600 text-white shadow cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#F8F9FA] hover:bg-amber-50 border border-dashed border-slate-300 hover:border-[#C86D24] text-xs font-bold text-[#13202C] cursor-pointer transition-colors">
                <Camera className="w-4 h-4 text-[#C86D24]" />
                <span>{uploadingPhoto ? 'جاري ضغط الصورة...' : 'التقاط أو رفع صورة المنتج'}</span>
                <input
                  type="file"
                  accept="image/*"
                  disabled={uploadingPhoto}
                  onChange={handlePhotoChange}
                  className="hidden"
                />
              </label>
            )}
          </div>

          {order.status === 'cancelled' && (
            <div className="text-xs font-semibold text-amber-900 bg-amber-50 border border-amber-200 rounded-xl px-3.5 py-2">
              هذا الطلب ملغي بالفعل ولا يمكن تقديم طلب استبدال أو استرجاع عليه.
            </div>
          )}

          {errorMsg && (
            <div className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2">
              {errorMsg}
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-600 hover:text-[#13202C] cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={submitting || uploadingPhoto || order.status === 'cancelled'}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-xs font-extrabold transition-colors disabled:opacity-50 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{submitting ? 'جاري إرسال الطلب...' : 'إرسال طلب الاستبدال / الاسترجاع'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
