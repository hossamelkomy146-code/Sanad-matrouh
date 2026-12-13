import { useEffect, useState } from 'react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Edit3,
  Eye,
  Image as ImageIcon,
  Save,
  ShieldCheck,
  Smartphone,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import { auth, db } from '../../lib/firebase';
import {
  DEFAULT_STORE_PAYMENT_ACCOUNTS,
  Order,
  SanadNotificationCategory,
  SanadNotificationTargetPage,
  SERVICE_PAYMENT_LABELS,
  ServicePaymentRecord,
  ServicePaymentType,
  StorePaymentAccounts,
  TRANSFER_CHANNEL_LABELS,
  TransferChannel,
} from '../../types';
import { formatEGP } from '../../utils/pricing';
import { syncMerchantOrdersStatus } from '../../utils/merchantOrdersSync';
import { inquirePaymobTransaction } from '../../utils/paymob';
import { sendSanadNotification } from '../../utils/sanadNotifications';
import {
  syncServicePaymentStatusMirror,
  useStorePaymentAccounts,
} from '../../utils/servicePayments';

function resolveServiceNotificationTarget(serviceType: ServicePaymentType): {
  category: SanadNotificationCategory;
  targetPage: SanadNotificationTargetPage;
  targetTab: string;
} {
  if (serviceType === 'cleaning') {
    return { category: 'cleaning', targetPage: 'sanad_cleaning', targetTab: 'my_bookings' };
  }
  if (serviceType === 'home_care') {
    return { category: 'home_care', targetPage: 'sanad_home_care', targetTab: 'my_requests' };
  }
  if (serviceType === 'laundry') {
    return { category: 'laundry', targetPage: 'sanad_laundry', targetTab: 'my_orders' };
  }
  if (serviceType === 'apartment') {
    return { category: 'apartments', targetPage: 'sanad_apartments', targetTab: 'my_activity' };
  }
  if (serviceType === 'car_ride' || serviceType === 'car_intercity') {
    return { category: 'system', targetPage: 'sanad_car', targetTab: '' };
  }
  if (serviceType === 'roadside') {
    return { category: 'system', targetPage: 'sanad_roadside', targetTab: '' };
  }
  if (serviceType === 'craftsman') {
    return { category: 'system', targetPage: 'sanad_craftsman', targetTab: '' };
  }
  if (serviceType === 'clinic') {
    return { category: 'system', targetPage: 'sanad_clinic', targetTab: '' };
  }
  if (serviceType === 'water_tanker') {
    return { category: 'system', targetPage: 'sanad_water', targetTab: '' };
  }
  if (serviceType === 'moving') {
    return { category: 'system', targetPage: 'sanad_moving', targetTab: '' };
  }
  if (serviceType === 'occasions') {
    return { category: 'system', targetPage: 'sanad_occasions', targetTab: '' };
  }
  if (serviceType === 'errand') {
    return { category: 'system', targetPage: 'sanad_delivery', targetTab: '' };
  }
  return { category: 'system', targetPage: 'track', targetTab: '' };
}

interface SupervisorPaymentAccountsBarProps {
  reviewerLabel: string;
  canEdit: boolean;
}

export function SupervisorPaymentAccountsBar({
  reviewerLabel,
  canEdit,
}: SupervisorPaymentAccountsBarProps) {
  const accounts = useStorePaymentAccounts();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<StorePaymentAccounts>(DEFAULT_STORE_PAYMENT_ACCOUNTS);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  useEffect(() => {
    setDraft({
      instapayHandle: accounts.instapayHandle,
      instapayAccountName: accounts.instapayAccountName,
      walletNumber: accounts.walletNumber,
      walletProviderLabel: accounts.walletProviderLabel,
      notes: accounts.notes,
      updatedBy: accounts.updatedBy,
      updatedAt: accounts.updatedAt,
    });
  }, [
    accounts.instapayHandle,
    accounts.instapayAccountName,
    accounts.walletNumber,
    accounts.walletProviderLabel,
    accounts.notes,
    accounts.updatedBy,
    accounts.updatedAt,
  ]);

  async function handleSave() {
    if (!canEdit) {
      setFeedback({ type: 'error', text: 'تعديل أرقام إنستا باي والمحافظ الإلكترونية مسموح لصاحب الموقع فقط.' });
      return;
    }
    const instapayHandle = draft.instapayHandle.trim().slice(0, 120);
    const instapayAccountName = draft.instapayAccountName.trim().slice(0, 120);
    const walletNumber = draft.walletNumber.trim().slice(0, 25);
    const walletProviderLabel = draft.walletProviderLabel.trim().slice(0, 140);
    const notes = (draft.notes || '').trim().slice(0, 400);

    if (instapayHandle.length < 3 || instapayAccountName.length < 2) {
      setFeedback({ type: 'error', text: 'يرجى إدخال عنوان إنستا باي واسم الحساب بشكل صحيح.' });
      return;
    }
    if (walletNumber.length < 8) {
      setFeedback({ type: 'error', text: 'يرجى إدخال رقم محفظة إلكترونية صحيح (11 رقماً).' });
      return;
    }

    setSaving(true);
    setFeedback(null);
    try {
      await setDoc(doc(db, 'storeSettings', 'payment_accounts'), {
        instapayHandle,
        instapayAccountName,
        walletNumber,
        walletProviderLabel:
          walletProviderLabel || DEFAULT_STORE_PAYMENT_ACCOUNTS.walletProviderLabel,
        notes,
        updatedBy: reviewerLabel.slice(0, 120),
        updatedAt: serverTimestamp(),
      });
      setEditing(false);
      setFeedback({
        type: 'success',
        text: 'تم حفظ حسابات إنستا باي والمحفظة الإلكترونية بنجاح — ستظهر فوراً للعملاء في السلة.',
      });
    } catch (err) {
      console.error('Failed saving payment accounts:', err);
      setFeedback({
        type: 'error',
        text: 'تعذر حفظ بيانات التحويل. تأكد من صلاحية مشرف المتجر والمحاولة مرة أخرى.',
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="bg-white border border-indigo-200/90 rounded-xl p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-700 flex items-center justify-center shrink-0">
            <Smartphone className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold text-[#13202C] flex flex-wrap items-center gap-2">
              <span>حسابات استلام التحويلات (إنستا باي والمحافظ الإلكترونية)</span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-800 border border-indigo-200">
                تظهر للعملاء عند الدفع
              </span>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-600">
              <span>
                إنستا باي:{' '}
                <strong className="font-mono-nums text-[#13202C]" dir="ltr">
                  {accounts.instapayHandle}
                </strong>{' '}
                ({accounts.instapayAccountName})
              </span>
              <span>
                محفظة إلكترونية:{' '}
                <strong className="font-mono-nums text-[#13202C]" dir="ltr">
                  {accounts.walletNumber}
                </strong>
              </span>
            </div>
          </div>
        </div>

        {canEdit ? (
          <button
            type="button"
            onClick={() => {
              setEditing((v) => !v);
              setFeedback(null);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg border border-indigo-200 bg-indigo-50/70 text-indigo-900 hover:bg-indigo-100 transition-colors cursor-pointer"
          >
            {editing ? <X className="w-3.5 h-3.5" /> : <Edit3 className="w-3.5 h-3.5" />}
            <span>{editing ? 'إغلاق التعديل' : 'تعديل أرقام التحويل'}</span>
          </button>
        ) : (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold rounded-lg bg-slate-100 text-slate-600 border border-slate-200">
            <ShieldCheck className="w-3.5 h-3.5 text-slate-500" />
            <span>التعديل لصاحب الموقع فقط</span>
          </span>
        )}
      </div>

      {!accounts.isLoading && !accounts.isConfigured && (
        <div className="text-xs rounded-lg px-3 py-2 border font-semibold bg-amber-50 border-amber-300 text-amber-950">
          تنبيه مهم: الأرقام الظاهرة حالياً افتراضية (غير مفعّلة) ومخفية تلقائياً عن العملاء لحمايتهم.{' '}
          {canEdit
            ? 'اضغط «تعديل أرقام التحويل» لإدخال رقم محفظتك وعنوان إنستا باي الحقيقيين لتفعيل الدفع الإلكتروني فوراً.'
            : 'يُرجى إبلاغ مالك الموقع لإدخال أرقام الاستلام الرسمية.'}
        </div>
      )}

      {feedback && (
        <div
          className={`text-xs rounded-lg px-3 py-2 border font-semibold ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {canEdit && editing && (
        <div className="pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">
              عنوان إنستا باي (InstaPay Address) *
            </label>
            <input
              type="text"
              dir="ltr"
              value={draft.instapayHandle}
              onChange={(e) => setDraft((p) => ({ ...p, instapayHandle: e.target.value }))}
              placeholder="name@instapay"
              className="w-full px-3 py-2 text-xs bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-indigo-500"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">
              اسم صاحب حساب إنستا باي *
            </label>
            <input
              type="text"
              value={draft.instapayAccountName}
              onChange={(e) => setDraft((p) => ({ ...p, instapayAccountName: e.target.value }))}
              placeholder="متجر سند — Sanad Store"
              className="w-full px-3 py-2 text-xs bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-indigo-500"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">
              رقم المحفظة الإلكترونية (فودافون / أورنج / اتصالات / WE) *
            </label>
            <input
              type="text"
              dir="ltr"
              value={draft.walletNumber}
              onChange={(e) => setDraft((p) => ({ ...p, walletNumber: e.target.value }))}
              placeholder="01012345678"
              className="w-full px-3 py-2 text-xs font-mono-nums bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-indigo-500"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">
              وصف المحافظ المدعومة
            </label>
            <input
              type="text"
              value={draft.walletProviderLabel}
              onChange={(e) => setDraft((p) => ({ ...p, walletProviderLabel: e.target.value }))}
              placeholder="فودافون كاش / أورنج كاش / اتصالات كاش / WE Pay"
              className="w-full px-3 py-2 text-xs bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-indigo-500"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-[11px] font-bold text-slate-700 mb-1">
              ملاحظة إضافية للعملاء (اختياري)
            </label>
            <input
              type="text"
              value={draft.notes || ''}
              onChange={(e) => setDraft((p) => ({ ...p, notes: e.target.value }))}
              placeholder="يرجى إرفاق صورة واضحة لإيصال التحويل ورقم العملية المرجعي..."
              className="w-full px-3 py-2 text-xs bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-indigo-500"
            />
          </div>
          <div className="sm:col-span-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="px-3.5 py-2 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave()}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-indigo-700 hover:bg-indigo-800 rounded-lg cursor-pointer disabled:opacity-60"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? 'جاري الحفظ...' : 'حفظ بيانات التحويل'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

interface SupervisorOrderTransferReviewBoxProps {
  order: Order;
  reviewerLabel: string;
  onFeedback?: (msg: string) => void;
}

export function SupervisorOrderTransferReviewBox({
  order,
  reviewerLabel,
  onFeedback,
}: SupervisorOrderTransferReviewBoxProps) {
  const [reviewNote, setReviewNote] = useState(order.transferReviewNote || '');
  const [busyAction, setBusyAction] = useState<'verify' | 'reject' | 'visa_inquire' | 'visa_confirm' | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [copiedRef, setCopiedRef] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [visaInquiry, setVisaInquiry] = useState<{
    ok: boolean;
    paid?: boolean;
    transactionId?: string;
    cardBrand?: string;
    cardLast4?: string;
    text: string;
  } | null>(null);

  if (order.paymentMethod !== 'instapay_wallet' && order.paymentMethod !== 'visa') return null;

  if (order.paymentMethod === 'visa') {
    const visaStatus = order.onlinePaymentStatus || 'pending_payment';

    async function handleOrderPaymobInquiry() {
      setBusyAction('visa_inquire');
      setLocalError(null);
      try {
        const res = await inquirePaymobTransaction(order.id, order.paymobTransactionId || '');
        setVisaInquiry({
          ok: Boolean(res.ok && res.paid),
          paid: Boolean(res.paid),
          transactionId: res.transactionId,
          cardBrand: res.cardBrand,
          cardLast4: res.cardLast4,
          text:
            res.messageAr ||
            (res.ok ? 'تم التحقق من العملية لدى Paymob.' : 'تعذر التحقق من العملية حالياً.'),
        });
      } finally {
        setBusyAction(null);
      }
    }

    async function handleConfirmOrderVisaPaid() {
      setBusyAction('visa_confirm');
      setLocalError(null);
      try {
        const nextOrderStatus = order.status === 'pending' ? 'confirmed' : order.status;
        const patch: Record<string, unknown> = {
          status: nextOrderStatus,
          onlinePaymentStatus: 'paid',
          paidAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        const txId = (visaInquiry?.transactionId || order.paymobTransactionId || '').trim();
        if (txId) patch.paymobTransactionId = txId.slice(0, 64);
        if (visaInquiry?.cardBrand) patch.cardBrand = visaInquiry.cardBrand.slice(0, 32);
        if (visaInquiry?.cardLast4) patch.cardLast4 = visaInquiry.cardLast4.slice(0, 8);

        await updateDoc(doc(db, 'orders', order.id), patch);
        if (nextOrderStatus !== order.status) {
          void syncMerchantOrdersStatus(order.id, order.items, nextOrderStatus).catch(() => {});
        }
        const senderUid = auth.currentUser?.uid || '';
        if (senderUid && order.customerId) {
          void sendSanadNotification({
            recipientUid: order.customerId,
            senderUid,
            category: 'system',
            title: 'تم تأكيد الدفع بالفيزا واعتماد طلبك ✓',
            body: `تم التحقق من سداد طلب المتجر #${order.orderNumber} بقيمة ${formatEGP(order.finalTotal)} عبر Paymob وجاري تجهيزه.`,
            targetPage: 'track',
            refId: order.id,
          });
        }
        onFeedback?.(`تم تحديث حالة الدفع بالفيزا للطلب ${order.orderNumber} إلى مدفوع ✓`);
      } catch (err) {
        console.error('Failed confirming Visa order payment:', err);
        setLocalError('تعذر تحديث حالة الدفع بالفيزا حالياً. يرجى المحاولة مرة أخرى.');
      } finally {
        setBusyAction(null);
      }
    }

    return (
      <div
        className={`rounded-xl border p-3.5 space-y-2.5 ${
          visaStatus === 'paid'
            ? 'bg-emerald-50/70 border-emerald-200'
            : visaStatus === 'failed'
              ? 'bg-rose-50/70 border-rose-200'
              : 'bg-sky-50/70 border-sky-200'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#13202C]">
            <CreditCard className="w-4 h-4 text-sky-700" />
            <span>متابعة الدفع بالفيزا (Paymob)</span>
          </div>
          <span
            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
              visaStatus === 'paid'
                ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                : visaStatus === 'failed'
                  ? 'bg-rose-100 text-rose-900 border-rose-300'
                  : 'bg-sky-100 text-sky-900 border-sky-300'
            }`}
          >
            {visaStatus === 'paid' ? (
              <>
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>تم السداد بالفيزا ✓</span>
              </>
            ) : visaStatus === 'failed' ? (
              <>
                <XCircle className="w-3.5 h-3.5" />
                <span>عملية دفع غير مكتملة</span>
              </>
            ) : (
              <>
                <CreditCard className="w-3.5 h-3.5" />
                <span>بانتظار تأكيد Paymob</span>
              </>
            )}
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-slate-700">
            <span>
              المبلغ: <strong className="font-mono-nums text-[#13202C]">{formatEGP(order.finalTotal)}</strong>
            </span>
            {order.paymobTransactionId && (
              <span>
                رقم العملية:{' '}
                <strong className="font-mono-nums text-[#13202C]" dir="ltr">
                  #{order.paymobTransactionId}
                </strong>
              </span>
            )}
            {(order.cardBrand || order.cardLast4) && (
              <span dir="ltr" className="font-mono-nums text-slate-600">
                {[order.cardBrand, order.cardLast4 ? `•••• ${order.cardLast4}` : ''].filter(Boolean).join(' ')}
              </span>
            )}
          </div>

          <button
            type="button"
            disabled={busyAction !== null}
            onClick={() => void handleOrderPaymobInquiry()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-white border border-sky-300 text-sky-900 hover:bg-sky-100 transition-colors cursor-pointer disabled:opacity-60"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{busyAction === 'visa_inquire' ? 'جاري التحقق...' : 'تحقق من Paymob'}</span>
          </button>
        </div>

        {visaInquiry && (
          <div
            className={`text-[11px] font-semibold px-3 py-2 rounded-lg border flex flex-wrap items-center justify-between gap-2 ${
              visaInquiry.ok
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-amber-50 border-amber-200 text-amber-900'
            }`}
          >
            <span>{visaInquiry.text}</span>
            {visaInquiry.paid && visaStatus !== 'paid' && order.status !== 'cancelled' && (
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => void handleConfirmOrderVisaPaid()}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-emerald-700 hover:bg-emerald-800 text-white cursor-pointer disabled:opacity-60"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>
                  {busyAction === 'visa_confirm' ? 'جاري التحديث...' : 'اعتماد السداد وتحديث الطلب ✓'}
                </span>
              </button>
            )}
          </div>
        )}

        {localError && <p className="text-[11px] font-semibold text-rose-700">{localError}</p>}
      </div>
    );
  }

  const status = order.transferVerificationStatus || 'pending_review';
  const channelLabel = order.transferChannel
    ? TRANSFER_CHANNEL_LABELS[order.transferChannel] || order.transferChannel
    : 'إنستا باي / محفظة إلكترونية';

  async function handleReviewDecision(decision: 'verified' | 'rejected') {
    if (decision === 'rejected' && reviewNote.trim().length < 3) {
      setLocalError('يرجى كتابة سبب رفض الإيصال (مثال: الرقم المرجعي غير واضح أو المبلغ ناقص) ليراه العميل.');
      return;
    }

    setBusyAction(decision === 'verified' ? 'verify' : 'reject');
    setLocalError(null);

    try {
      const cleanNote = reviewNote.trim().slice(0, 300);
      const nextOrderStatus =
        decision === 'verified' && order.status === 'pending' ? 'confirmed' : order.status;
      await updateDoc(doc(db, 'orders', order.id), {
        status: nextOrderStatus,
        transferVerificationStatus: decision,
        transferReviewedBy: reviewerLabel.slice(0, 120),
        transferReviewedAt: serverTimestamp(),
        transferReviewNote: cleanNote,
        updatedAt: serverTimestamp(),
      });

      if (nextOrderStatus !== order.status) {
        void syncMerchantOrdersStatus(order.id, order.items, nextOrderStatus).catch(() => {});
      }

      const senderUid = auth.currentUser?.uid || '';
      if (senderUid && order.customerId) {
        void sendSanadNotification({
          recipientUid: order.customerId,
          senderUid,
          category: 'system',
          title:
            decision === 'verified'
              ? 'تم تأكيد تحويل طلبك واعتماده ✓'
              : 'مطلوب إعادة رفع إيصال التحويل',
          body:
            decision === 'verified'
              ? `تمت مطابقة تحويل ${channelLabel} للطلب #${order.orderNumber} بقيمة ${formatEGP(order.finalTotal)} بنجاح.${cleanNote ? ` ملاحظة: ${cleanNote}` : ''}`
              : `لم يتم اعتماد إيصال التحويل للطلب #${order.orderNumber}. السبب: ${cleanNote} — يرجى فتح صفحة تتبع الطلبات وإعادة رفع صورة الإيصال.`,
          targetPage: 'track',
          refId: order.id,
        });
      }

      onFeedback?.(
        decision === 'verified'
          ? `تم تأكيد سداد التحويل واعتماد الطلب ${order.orderNumber} وإشعار العميل ✓`
          : `تم رفض إيصال التحويل للطلب ${order.orderNumber} وإشعار العميل لإعادة الرفع.`
      );
    } catch (err) {
      console.error('Transfer verification update failed:', err);
      setLocalError('تعذر حفظ قرار مراجعة التحويل حالياً. يرجى المحاولة مرة أخرى.');
    } finally {
      setBusyAction(null);
    }
  }

  return (
    <>
      <div
        className={`rounded-xl border p-3.5 space-y-3 ${
          status === 'verified'
            ? 'bg-emerald-50/70 border-emerald-200'
            : status === 'rejected'
              ? 'bg-rose-50/70 border-rose-200'
              : 'bg-indigo-50/70 border-indigo-200'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#13202C]">
            <Wallet className="w-4 h-4 text-indigo-700" />
            <span>مراجعة تحويل {channelLabel}</span>
          </div>
          <span
            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
              status === 'verified'
                ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                : status === 'rejected'
                  ? 'bg-rose-100 text-rose-900 border-rose-300'
                  : 'bg-amber-100 text-amber-950 border-amber-300'
            }`}
          >
            {status === 'verified' ? (
              <>
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>تم تأكيد السداد ✓</span>
              </>
            ) : status === 'rejected' ? (
              <>
                <XCircle className="w-3.5 h-3.5" />
                <span>إيصال مرفوض — بانتظار إعادة الرفع</span>
              </>
            ) : (
              <>
                <ImageIcon className="w-3.5 h-3.5" />
                <span>بانتظار مراجعة المشرف</span>
              </>
            )}
          </span>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 items-start">
          {/* Receipt Image Thumbnail */}
          {order.transferReceiptDataUrl ? (
            <button
              type="button"
              onClick={() => setPreviewOpen(true)}
              className="group relative w-28 h-28 rounded-xl overflow-hidden border-2 border-indigo-200 bg-white shrink-0 cursor-pointer hover:border-indigo-500 transition-colors"
              title="اضغط لتكبير صورة إيصال التحويل"
            >
              <img
                src={order.transferReceiptDataUrl}
                alt={`إيصال تحويل الطلب ${order.orderNumber}`}
                className="w-full h-full object-cover"
              />
              <span className="absolute inset-x-0 bottom-0 bg-[#13202C]/75 text-white text-[10px] font-bold py-1 flex items-center justify-center gap-1">
                <Eye className="w-3 h-3" />
                <span>تكبير الإيصال</span>
              </span>
            </button>
          ) : (
            <div className="w-28 h-28 rounded-xl border border-dashed border-slate-300 bg-white flex flex-col items-center justify-center text-[11px] text-slate-400 shrink-0">
              <ImageIcon className="w-5 h-5 mb-1" />
              <span>لا توجد صورة</span>
            </div>
          )}

          {/* Transfer Details & Controls */}
          <div className="flex-1 min-w-0 space-y-2 w-full">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              {order.transferReference && (
                <div className="bg-white/90 border border-slate-200/80 rounded-lg px-2.5 py-1.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-[10px] text-slate-500 block">رقم التحويل المرجعي</span>
                    <strong className="font-mono-nums text-[#13202C] truncate block" dir="ltr">
                      {order.transferReference}
                    </strong>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(order.transferReference || '');
                        setCopiedRef(true);
                        window.setTimeout(() => setCopiedRef(false), 1600);
                      } catch {
                        // ignore clipboard restrictions
                      }
                    }}
                    className="p-1 text-slate-500 hover:text-indigo-700 cursor-pointer shrink-0"
                    title="نسخ رقم التحويل"
                  >
                    {copiedRef ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              )}

              <div className="bg-white/90 border border-slate-200/80 rounded-lg px-2.5 py-1.5">
                <span className="text-[10px] text-slate-500 block">المبلغ المطلوب مراجعته</span>
                <strong className="font-mono-nums text-emerald-800">
                  {formatEGP(order.finalTotal)}
                </strong>
                {order.transferSenderInfo && (
                  <span className="text-[10px] text-slate-500 block truncate" dir="ltr">
                    من: {order.transferSenderInfo}
                  </span>
                )}
              </div>
            </div>

            {order.transferReviewedBy && (
              <div className="text-[11px] text-slate-600">
                آخر مراجعة بواسطة: <strong>{order.transferReviewedBy}</strong>
                {order.transferReviewNote ? ` — «${order.transferReviewNote}»` : ''}
              </div>
            )}

            {order.status !== 'cancelled' && (
              <div className="space-y-2 pt-1">
                <input
                  type="text"
                  value={reviewNote}
                  onChange={(e) => setReviewNote(e.target.value)}
                  placeholder="ملاحظة المراجعة (مطلوبة عند الرفض — اختيارية عند التأكيد)..."
                  maxLength={300}
                  className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-indigo-500"
                />
                {localError && (
                  <p className="text-[11px] font-semibold text-rose-700">{localError}</p>
                )}
                <div className="flex flex-wrap items-center gap-2">
                  {status !== 'verified' && (
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() => void handleReviewDecision('verified')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors cursor-pointer disabled:opacity-60"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>
                        {busyAction === 'verify'
                          ? 'جاري التأكيد...'
                          : 'تأكيد السداد واعتماد الطلب ✓'}
                      </span>
                    </button>
                  )}
                  {status !== 'rejected' && (
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() => void handleReviewDecision('rejected')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-rose-800 bg-white border border-rose-300 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer disabled:opacity-60"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>
                        {busyAction === 'reject' ? 'جاري الرفض...' : 'رفض الإيصال (إعادة رفع)'}
                      </span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Full-Size Receipt Lightbox Modal */}
      {previewOpen && order.transferReceiptDataUrl && (
        <div
          className="fixed inset-0 z-[90] bg-[#13202C]/80 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setPreviewOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="صورة إيصال التحويل"
        >
          <div
            className="bg-white rounded-2xl max-w-xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-sm font-bold text-[#13202C]">
                  إيصال تحويل طلب {order.orderNumber}
                </div>
                <div className="text-[11px] text-slate-600">
                  {channelLabel} · المرجع:{' '}
                  <strong className="font-mono-nums" dir="ltr">
                    {order.transferReference}
                  </strong>{' '}
                  · المبلغ: <strong className="font-mono-nums">{formatEGP(order.finalTotal)}</strong>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPreviewOpen(false)}
                aria-label="إغلاق معاينة الإيصال"
                className="p-1.5 rounded-lg text-slate-500 hover:text-[#13202C] hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 overflow-auto bg-slate-50 flex items-center justify-center">
              <img
                src={order.transferReceiptDataUrl}
                alt={`صورة إيصال التحويل للطلب ${order.orderNumber}`}
                className="max-w-full max-h-[70vh] object-contain rounded-xl border border-slate-200 bg-white"
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
}

interface SupervisorServiceTransfersPanelProps {
  reviewerLabel: string;
  allowedServiceTypes?: ServicePaymentType[] | null;
  alwaysExpanded?: boolean;
}

export function SupervisorServiceTransfersPanel({
  reviewerLabel,
  allowedServiceTypes = null,
  alwaysExpanded = false,
}: SupervisorServiceTransfersPanelProps) {
  const [records, setRecords] = useState<ServicePaymentRecord[]>([]);
  const [filter, setFilter] = useState<'pending_review' | 'all' | 'paid' | 'rejected'>(
    'pending_review'
  );
  const [serviceFilter, setServiceFilter] = useState<ServicePaymentType | 'all'>('all');
  const [expanded, setExpanded] = useState(alwaysExpanded);
  const [previewRecord, setPreviewRecord] = useState<ServicePaymentRecord | null>(null);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectNote, setRejectNote] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [inquiryFeedback, setInquiryFeedback] = useState<
    Record<
      string,
      {
        ok: boolean;
        paid?: boolean;
        transactionId?: string;
        cardBrand?: string;
        cardLast4?: string;
        text: string;
      }
    >
  >({});

  useEffect(() => {
    const q = query(
      collection(db, 'servicePayments'),
      orderBy('updatedAt', 'desc'),
      limit(150)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: ServicePaymentRecord[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ServicePaymentRecord, 'id'>),
        }));
        setRecords(list);
      },
      () => {
        // Silent fallback if rules or index unavailable
      }
    );
    return () => unsub();
  }, []);

  const scopedRecords = allowedServiceTypes
    ? records.filter((r) => allowedServiceTypes.includes(r.serviceType))
    : records;

  const availableServiceTypes = Array.from(
    new Set(scopedRecords.map((r) => r.serviceType))
  ) as ServicePaymentType[];

  const serviceScoped =
    serviceFilter === 'all'
      ? scopedRecords
      : scopedRecords.filter((r) => r.serviceType === serviceFilter);

  const pendingCount = serviceScoped.filter((r) => r.paymentStatus === 'pending_review').length;
  const filtered = serviceScoped.filter((r) => {
    if (filter === 'all') return true;
    return r.paymentStatus === filter;
  });

  async function handleApprove(rec: ServicePaymentRecord) {
    setBusyId(rec.id);
    try {
      await updateDoc(doc(db, 'servicePayments', rec.id), {
        paymentStatus: 'paid',
        transferReviewNote: '',
        transferReviewedBy: reviewerLabel.slice(0, 120),
        transferReviewedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      void syncServicePaymentStatusMirror({
        paymentDocId: rec.id,
        customerId: rec.customerId,
        paymentMethod: rec.paymentMethod,
        paymentStatus: 'paid',
      });
      const senderUid = auth.currentUser?.uid || '';
      if (senderUid && rec.customerId) {
        const target = resolveServiceNotificationTarget(rec.serviceType);
        const svcLabel = rec.serviceLabelAr || SERVICE_PAYMENT_LABELS[rec.serviceType];
        void sendSanadNotification({
          recipientUid: rec.customerId,
          senderUid,
          category: target.category,
          title: `تم تأكيد سداد ${svcLabel} ✓`,
          body: `تم اعتماد إيصال التحويل لطلب ${svcLabel} #${rec.requestNumber}${
            rec.amountEgp > 0 ? ` بقيمة ${formatEGP(rec.amountEgp)}` : ''
          } بنجاح.`,
          targetPage: target.targetPage,
          targetTab: target.targetTab,
          refId: rec.requestId,
        });
      }
    } catch (err) {
      console.error('Failed approving service payment:', err);
    } finally {
      setBusyId(null);
    }
  }

  async function handleReject(rec: ServicePaymentRecord) {
    const note = rejectNote.trim().slice(0, 300) || 'صورة الإيصال غير واضحة أو لم يصل التحويل بعد.';
    setBusyId(rec.id);
    try {
      await updateDoc(doc(db, 'servicePayments', rec.id), {
        paymentStatus: 'rejected',
        transferReviewNote: note,
        transferReviewedBy: reviewerLabel.slice(0, 120),
        transferReviewedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      void syncServicePaymentStatusMirror({
        paymentDocId: rec.id,
        customerId: rec.customerId,
        paymentMethod: rec.paymentMethod,
        paymentStatus: 'rejected',
      });
      const senderUid = auth.currentUser?.uid || '';
      if (senderUid && rec.customerId) {
        const target = resolveServiceNotificationTarget(rec.serviceType);
        const svcLabel = rec.serviceLabelAr || SERVICE_PAYMENT_LABELS[rec.serviceType];
        void sendSanadNotification({
          recipientUid: rec.customerId,
          senderUid,
          category: target.category,
          title: `مطلوب إعادة رفع إيصال ${svcLabel}`,
          body: `تم رفض إيصال التحويل لطلب ${svcLabel} #${rec.requestNumber}. السبب: ${note} — يرجى إعادة رفع صورة الإيصال من بطاقة طلبك.`,
          targetPage: target.targetPage,
          targetTab: target.targetTab,
          refId: rec.requestId,
        });
      }
      setRejectingId(null);
      setRejectNote('');
    } catch (err) {
      console.error('Failed rejecting service payment:', err);
    } finally {
      setBusyId(null);
    }
  }

  async function handlePaymobInquiry(rec: ServicePaymentRecord) {
    setBusyId(rec.id);
    try {
      const res = await inquirePaymobTransaction(rec.id, rec.paymobTransactionId || '');
      setInquiryFeedback((prev) => ({
        ...prev,
        [rec.id]: {
          ok: Boolean(res.ok && res.paid),
          paid: Boolean(res.paid),
          transactionId: res.transactionId,
          cardBrand: res.cardBrand,
          cardLast4: res.cardLast4,
          text:
            res.messageAr ||
            (res.ok ? 'تم التحقق من العملية لدى Paymob.' : 'تعذر التحقق من العملية حالياً.'),
        },
      }));
    } finally {
      setBusyId(null);
    }
  }

  async function handleConfirmServiceVisaPaid(rec: ServicePaymentRecord) {
    const inq = inquiryFeedback[rec.id];
    setBusyId(rec.id);
    try {
      const patch: Record<string, unknown> = {
        paymentStatus: 'paid',
        transferReviewNote: '',
        transferReviewedBy: reviewerLabel.slice(0, 120),
        transferReviewedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (inq?.transactionId) patch.paymobTransactionId = inq.transactionId.slice(0, 64);
      if (inq?.cardBrand) patch.paymobCardBrand = inq.cardBrand.slice(0, 32);
      if (inq?.cardLast4) patch.paymobCardLast4 = inq.cardLast4.slice(0, 8);

      await updateDoc(doc(db, 'servicePayments', rec.id), patch);
      void syncServicePaymentStatusMirror({
        paymentDocId: rec.id,
        customerId: rec.customerId,
        paymentMethod: 'visa',
        paymentStatus: 'paid',
      });
      const senderUid = auth.currentUser?.uid || '';
      if (senderUid && rec.customerId) {
        const target = resolveServiceNotificationTarget(rec.serviceType);
        const svcLabel = rec.serviceLabelAr || SERVICE_PAYMENT_LABELS[rec.serviceType];
        void sendSanadNotification({
          recipientUid: rec.customerId,
          senderUid,
          category: target.category,
          title: `تم تأكيد الدفع بالفيزا لـ ${svcLabel} ✓`,
          body: `تم التحقق من سداد طلب ${svcLabel} #${rec.requestNumber} بالبطاقة عبر Paymob بنجاح.`,
          targetPage: target.targetPage,
          targetTab: target.targetTab,
          refId: rec.requestId,
        });
      }
    } catch (err) {
      console.error('Failed confirming service Visa payment:', err);
    } finally {
      setBusyId(null);
    }
  }

  if (!alwaysExpanded && scopedRecords.length === 0) return null;

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-700 flex items-center justify-center shrink-0">
            <Wallet className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs font-bold text-[#13202C] flex flex-wrap items-center gap-2">
              <span>مراجعة مدفوعات وتحويلات الخدمات (إنستا باي / محافظ / فيزا)</span>
              {pendingCount > 0 && (
                <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-extrabold font-mono-nums">
                  {pendingCount} إيصال بانتظار المراجعة
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5">
              إيصالات تحويلات جميع خدمات سند ضمن صلاحياتك (العيادة، سند كار، التنظيف، الشقق، الصنايعي، الونش، المياه، النقل، المشاوير...)
            </p>
          </div>
        </div>

        {!alwaysExpanded && (
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="px-3 py-1.5 rounded-lg text-xs font-bold border border-indigo-200 bg-indigo-50 text-indigo-900 hover:bg-indigo-100 transition-colors cursor-pointer"
          >
            {expanded ? 'إخفاء القائمة' : `عرض السجلات (${scopedRecords.length})`}
          </button>
        )}
      </div>

      {(alwaysExpanded || expanded || pendingCount > 0) && (
        <div className="space-y-3 pt-2 border-t border-slate-100">
          {/* Status + Service Type Filters */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  ['pending_review', `قيد المراجعة (${pendingCount})`],
                  ['paid', 'تم الاعتماد'],
                  ['rejected', 'مرفوض'],
                  ['all', `الكل (${serviceScoped.length})`],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFilter(key)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                    filter === key
                      ? 'bg-[#13202C] text-white border-[#13202C]'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {availableServiceTypes.length > 1 && (
              <select
                value={serviceFilter}
                onChange={(e) => setServiceFilter(e.target.value as ServicePaymentType | 'all')}
                className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-[#F8F9FA] border border-slate-200 text-[#13202C] focus:outline-none focus:border-indigo-500"
              >
                <option value="all">جميع الخدمات ({scopedRecords.length})</option>
                {availableServiceTypes.map((st) => (
                  <option key={st} value={st}>
                    {SERVICE_PAYMENT_LABELS[st]} (
                    {scopedRecords.filter((r) => r.serviceType === st).length})
                  </option>
                ))}
              </select>
            )}
          </div>

          {filtered.length === 0 ? (
            <div className="text-xs text-slate-500 text-center py-6 bg-slate-50 rounded-lg border border-slate-100">
              لا توجد مدفوعات خدمات في هذا التصنيف حالياً.
            </div>
          ) : (
            <div
              className={`space-y-2.5 ${
                alwaysExpanded ? '' : 'max-h-[420px] overflow-y-auto pr-0.5'
              }`}
            >
              {filtered.map((rec) => {
                const channelLabel = rec.transferChannel
                  ? TRANSFER_CHANNEL_LABELS[rec.transferChannel as TransferChannel] ||
                    rec.transferChannel
                  : rec.paymentMethod === 'visa'
                  ? 'فيزا / Paymob'
                  : 'تحويل إلكتروني';
                const inq = inquiryFeedback[rec.id];

                return (
                  <div
                    key={rec.id}
                    className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 flex flex-col gap-2.5"
                  >
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="px-2 py-0.5 rounded-md bg-indigo-100 text-indigo-900 text-[10px] font-bold">
                            {rec.serviceLabelAr || SERVICE_PAYMENT_LABELS[rec.serviceType]}
                          </span>
                          <span className="font-mono-nums text-xs font-bold text-[#13202C]">
                            #{rec.requestNumber}
                          </span>
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-white border border-slate-200 text-slate-700">
                            {rec.paymentMethod === 'visa' ? (
                              <CreditCard className="w-3 h-3 text-sky-600" />
                            ) : (
                              <Smartphone className="w-3 h-3 text-indigo-600" />
                            )}
                            <span>{channelLabel}</span>
                          </span>
                          {rec.paymentStatus === 'paid' && (
                            <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                              تم تأكيد السداد ✓
                            </span>
                          )}
                          {rec.paymentStatus === 'pending_review' && (
                            <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 text-[10px] font-bold">
                              بانتظار المراجعة
                            </span>
                          )}
                          {rec.paymentStatus === 'rejected' && (
                            <span className="px-2 py-0.5 rounded-md bg-rose-100 text-rose-800 text-[10px] font-bold">
                              مرفوض
                            </span>
                          )}
                        </div>

                        <div className="text-xs text-slate-700 flex flex-wrap items-center gap-x-3 gap-y-0.5">
                          <span>
                            العميل: <strong>{rec.customerName}</strong> ({rec.customerPhone})
                          </span>
                          {rec.amountEgp > 0 && (
                            <span className="font-mono-nums font-bold text-[#13202C]">
                              المبلغ: {formatEGP(rec.amountEgp)}
                            </span>
                          )}
                          {rec.transferReference && (
                            <span>
                              المرجع:{' '}
                              <strong className="font-mono-nums" dir="ltr">
                                {rec.transferReference}
                              </strong>
                            </span>
                          )}
                          {rec.paymobTransactionId && (
                            <span>
                              Paymob:{' '}
                              <strong className="font-mono-nums" dir="ltr">
                                #{rec.paymobTransactionId}
                              </strong>
                            </span>
                          )}
                        </div>

                        {rec.transferReviewNote && (
                          <div className="text-[11px] text-rose-700">
                            سبب الرفض: {rec.transferReviewNote}
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {rec.transferReceiptUrl && (
                          <button
                            type="button"
                            onClick={() => setPreviewRecord(rec)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-white border border-indigo-200 text-indigo-800 hover:bg-indigo-50 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>معاينة الإيصال</span>
                          </button>
                        )}

                        {rec.paymentMethod === 'visa' && (
                          <button
                            type="button"
                            disabled={busyId === rec.id}
                            onClick={() => void handlePaymobInquiry(rec)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-sky-50 border border-sky-200 text-sky-900 hover:bg-sky-100 disabled:opacity-50 cursor-pointer"
                          >
                            <ShieldCheck className="w-3.5 h-3.5" />
                            <span>{busyId === rec.id ? 'جاري التحقق...' : 'تحقق من Paymob'}</span>
                          </button>
                        )}

                        {rec.paymentMethod === 'instapay_wallet' &&
                          rec.paymentStatus !== 'paid' && (
                            <>
                              <button
                                type="button"
                                disabled={busyId === rec.id}
                                onClick={() => handleApprove(rec)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>اعتماد السداد</span>
                              </button>
                              <button
                                type="button"
                                disabled={busyId === rec.id}
                                onClick={() => {
                                  setRejectingId(rejectingId === rec.id ? null : rec.id);
                                  setRejectNote('');
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-rose-50 border border-rose-200 text-rose-800 hover:bg-rose-100 disabled:opacity-50 cursor-pointer"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                                <span>رفض</span>
                              </button>
                            </>
                          )}
                      </div>
                    </div>

                    {inq && (
                      <div
                        className={`text-[11px] font-semibold px-2.5 py-1.5 rounded-lg border flex flex-wrap items-center justify-between gap-2 ${
                          inq.ok
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                            : 'bg-amber-50 border-amber-200 text-amber-900'
                        }`}
                      >
                        <span>{inq.text}</span>
                        {rec.paymentMethod === 'visa' && inq.paid && rec.paymentStatus !== 'paid' && (
                          <button
                            type="button"
                            disabled={busyId === rec.id}
                            onClick={() => void handleConfirmServiceVisaPaid(rec)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-emerald-700 hover:bg-emerald-800 text-white cursor-pointer disabled:opacity-60"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>تحديث الحالة إلى مدفوع ✓</span>
                          </button>
                        )}
                      </div>
                    )}

                    {rejectingId === rec.id && (
                      <div className="w-full flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200">
                        <input
                          type="text"
                          value={rejectNote}
                          onChange={(e) => setRejectNote(e.target.value.slice(0, 300))}
                          placeholder="اكتب سبب الرفض (مثال: صورة الإيصال غير واضحة أو المبلغ ناقص)..."
                          className="flex-1 min-w-[200px] px-3 py-1.5 text-xs bg-white border border-rose-300 rounded-lg"
                        />
                        <button
                          type="button"
                          disabled={busyId === rec.id}
                          onClick={() => handleReject(rec)}
                          className="px-3 py-1.5 rounded-lg text-xs font-bold bg-rose-600 text-white hover:bg-rose-700 cursor-pointer"
                        >
                          تأكيد الرفض
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {previewRecord && previewRecord.transferReceiptUrl && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setPreviewRecord(null)}
          role="dialog"
          aria-modal="true"
          aria-label="صورة إيصال تحويل الخدمة"
        >
          <div
            className="bg-white rounded-2xl max-w-xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-sm font-bold text-[#13202C]">
                  إيصال {previewRecord.serviceLabelAr} #{previewRecord.requestNumber}
                </div>
                <div className="text-[11px] text-slate-600">
                  {previewRecord.customerName} · المرجع:{' '}
                  <strong className="font-mono-nums" dir="ltr">
                    {previewRecord.transferReference || '—'}
                  </strong>
                  {previewRecord.amountEgp > 0
                    ? ` · المبلغ: ${formatEGP(previewRecord.amountEgp)}`
                    : ''}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPreviewRecord(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:text-[#13202C] hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 overflow-auto bg-slate-50 flex items-center justify-center">
              <img
                src={previewRecord.transferReceiptUrl}
                alt="صورة إيصال تحويل الخدمة"
                className="max-w-full max-h-[70vh] object-contain rounded-xl border border-slate-200 bg-white"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
