import { useEffect, useState } from 'react';
import { doc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  AlertCircle,
  Banknote,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  ExternalLink,
  Smartphone,
  Upload,
  X,
} from 'lucide-react';
import { db } from '../lib/firebase';
import {
  PAYMENT_METHOD_LABELS,
  PaymentMethod,
  SERVICE_PAYMENT_LABELS,
  ServicePaymentRecord,
  ServicePaymentType,
  TRANSFER_CHANNEL_LABELS,
  TransferChannel,
} from '../types';
import { compressImageFileToDataUrl } from '../utils/imageUpload';
import { formatEGP } from '../utils/pricing';
import {
  buildServicePaymentDocId,
  launchServiceVisaPaymentFromCard,
  resolveSupervisorNotificationScope,
  syncServicePaymentStatusMirror,
  useStorePaymentAccounts,
} from '../utils/servicePayments';
import { sendSanadNotification } from '../utils/sanadNotifications';

interface ServicePaymentStatusBadgeProps {
  serviceType: ServicePaymentType;
  requestId: string;
  requestNumber: string;
  paymentMethod?: PaymentMethod;
  amountEgp?: number;
  customerId: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  customerAddress?: string;
  canCustomerPay?: boolean;
  isEn?: boolean;
}

const CHANNELS: TransferChannel[] = [
  'instapay',
  'vodafone_cash',
  'orange_cash',
  'etisalat_cash',
  'we_pay',
];

export function ServicePaymentStatusBadge({
  serviceType,
  requestId,
  requestNumber,
  paymentMethod = 'cod',
  amountEgp = 0,
  customerId,
  customerName,
  customerPhone,
  customerEmail,
  customerAddress,
  canCustomerPay = true,
  isEn = false,
}: ServicePaymentStatusBadgeProps) {
  const isElectronic = paymentMethod === 'instapay_wallet' || paymentMethod === 'visa';
  const [record, setRecord] = useState<ServicePaymentRecord | null>(null);
  const [showUploadForm, setShowUploadForm] = useState(false);
  const [channel, setChannel] = useState<TransferChannel>('instapay');
  const [receiptUrl, setReceiptUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [visaLoading, setVisaLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );
  const [copiedKey, setCopiedKey] = useState<'instapay' | 'wallet' | null>(null);
  const storeAccounts = useStorePaymentAccounts();

  useEffect(() => {
    if (!isElectronic || !requestId) return;
    const paymentDocId = buildServicePaymentDocId(serviceType, requestId);
    const unsub = onSnapshot(
      doc(db, 'servicePayments', paymentDocId),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as Omit<ServicePaymentRecord, 'id'>;
          setRecord({ id: snap.id, ...data });
          if (data.transferChannel) {
            setChannel(data.transferChannel as TransferChannel);
          }
        } else {
          setRecord(null);
        }
      },
      () => {
        // Silent fallback
      }
    );
    return () => unsub();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isElectronic, serviceType, requestId]);

  if (!isElectronic) {
    const label =
      PAYMENT_METHOD_LABELS[paymentMethod]?.label || (isEn ? 'Cash' : 'كاش عند الخدمة');
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
        <Banknote className="w-3 h-3 text-slate-500" />
        <span>{label}</span>
      </span>
    );
  }

  const effectiveAmount = Math.max(
    0,
    Math.round(Number(amountEgp || record?.amountEgp || 0))
  );
  const status =
    record?.paymentStatus ||
    (paymentMethod === 'visa' ? 'pending_visa' : 'pending_transfer');

  function handleCopy(val: string, key: 'instapay' | 'wallet') {
    navigator.clipboard?.writeText(val).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey((p) => (p === key ? null : p)), 1500);
  }

  async function handleFileSelect(file: File | null) {
    if (!file) return;
    setUploading(true);
    setFeedback(null);
    try {
      const { dataUrl } = await compressImageFileToDataUrl(file, 95000);
      setReceiptUrl(dataUrl);
    } catch {
      setFeedback({
        type: 'error',
        text: isEn ? 'Could not process image.' : 'تعذر معالجة صورة الإيصال، يرجى المحاولة بصورة أخرى.',
      });
    } finally {
      setUploading(false);
    }
  }

  async function handleSaveTransferReceipt() {
    if (!receiptUrl) {
      setFeedback({
        type: 'error',
        text: isEn ? 'Please attach the transfer screenshot first.' : 'يرجى إرفاق صورة إيصال التحويل أولاً.',
      });
      return;
    }
    if (!storeAccounts.isConfigured) {
      setFeedback({
        type: 'error',
        text: isEn
          ? 'Transfer accounts are not activated by management yet.'
          : 'حسابات التحويل الإلكتروني غير مفعّلة من مالك الموقع بعد.',
      });
      return;
    }
    setSaving(true);
    setFeedback(null);
    try {
      const paymentDocId = buildServicePaymentDocId(serviceType, requestId);
      if (record) {
        const updatePayload: Record<string, unknown> = {
          paymentStatus: 'pending_review',
          transferChannel: channel,
          transferReference: '',
          transferReceiptUrl: receiptUrl.slice(0, 125000),
          transferReviewNote: '',
          transferReviewedBy: '',
          updatedAt: serverTimestamp(),
        };
        if ((record.amountEgp || 0) <= 0 && effectiveAmount > 0) {
          updatePayload.amountEgp = effectiveAmount;
        }
        await setDoc(doc(db, 'servicePayments', paymentDocId), updatePayload, { merge: true });
      } else {
        const createPayload: Record<string, unknown> = {
          serviceType,
          serviceLabelAr: SERVICE_PAYMENT_LABELS[serviceType],
          requestId: requestId.slice(0, 96),
          requestNumber: (requestNumber || requestId).slice(0, 48),
          customerId,
          customerName: (customerName || 'عميل سند').slice(0, 120),
          customerPhone: (customerPhone || '01000000000').slice(0, 25),
          paymentMethod: 'instapay_wallet',
          amountEgp: effectiveAmount,
          paymentStatus: 'pending_review',
          transferChannel: channel,
          transferReference: '',
          transferReceiptUrl: receiptUrl.slice(0, 125000),
          transferReviewNote: '',
          transferReviewedBy: '',
          paymobIntentionId: '',
          paymobTransactionId: '',
          paymobCardBrand: '',
          paymobCardLast4: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        await setDoc(doc(db, 'servicePayments', paymentDocId), createPayload);
      }
      void syncServicePaymentStatusMirror({
        paymentDocId,
        customerId,
        paymentMethod: 'instapay_wallet',
        paymentStatus: 'pending_review',
      });
      if (customerId) {
        const target = resolveSupervisorNotificationScope(serviceType);
        const svcLabel = SERVICE_PAYMENT_LABELS[serviceType];
        const chLabel = TRANSFER_CHANNEL_LABELS[channel] || 'تحويل إلكتروني';
        const isReupload = status === 'rejected';
        void sendSanadNotification({
          recipientScope: target.scope,
          senderUid: customerId,
          category: target.category,
          title: isReupload
            ? `إعادة رفع إيصال — ${svcLabel} #${requestNumber || requestId}`
            : `إيصال تحويل جديد — ${svcLabel} #${requestNumber || requestId}`,
          body: `أرفق العميل ${(customerName || 'عميل سند').slice(0, 80)} صورة إيصال (${chLabel})${
            effectiveAmount > 0 ? ` بقيمة ${formatEGP(effectiveAmount)}` : ''
          } بانتظار المراجعة.`,
          targetPage: 'supervisor',
          refId: requestId,
        });
      }
      setShowUploadForm(false);
      setReceiptUrl('');
      setFeedback({
        type: 'success',
        text: isEn
          ? 'Transfer receipt submitted for supervisor review.'
          : 'تم إرسال صورة إيصال التحويل للمشرف للمراجعة والتأكيد.',
      });
    } catch {
      setFeedback({
        type: 'error',
        text: isEn
          ? 'Could not upload receipt right now. Please try again.'
          : 'تعذر رفع الإيصال حالياً. يرجى المحاولة مرة أخرى.',
      });
    } finally {
      setSaving(false);
    }
  }

  async function handlePayWithVisa() {
    setVisaLoading(true);
    setFeedback(null);
    try {
      const res = await launchServiceVisaPaymentFromCard({
        serviceType,
        requestId,
        requestNumber,
        customerId,
        customerName,
        customerPhone,
        customerEmail,
        customerAddress,
        amountEgp: effectiveAmount,
        existingRecord: record,
      });
      if (!res.ok && res.messageAr) {
        setFeedback({ type: 'error', text: res.messageAr });
      }
    } finally {
      setVisaLoading(false);
    }
  }

  return (
    <div className="space-y-2 mt-2">
      <div className="flex flex-wrap items-center gap-2">
        {/* Method Pill */}
        <span
          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold border ${
            paymentMethod === 'visa'
              ? 'bg-sky-50 text-sky-800 border-sky-200'
              : 'bg-indigo-50 text-indigo-800 border-indigo-200'
          }`}
        >
          {paymentMethod === 'visa' ? (
            <CreditCard className="w-3 h-3" />
          ) : (
            <Smartphone className="w-3 h-3" />
          )}
          <span>
            {paymentMethod === 'visa'
              ? isEn
                ? 'Visa / Card'
                : 'دفع بالفيزا'
              : isEn
              ? 'InstaPay / Wallet'
              : 'إنستا باي / محفظة'}
          </span>
        </span>

        {/* Live Verification / Payment Status Pill */}
        {status === 'paid' && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
            <CheckCircle2 className="w-3 h-3" />
            <span>{isEn ? 'Payment Confirmed' : 'تم تأكيد السداد ✓'}</span>
          </span>
        )}
        {status === 'pending_review' && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
            <Clock className="w-3 h-3" />
            <span>{isEn ? 'Receipt Under Review' : 'الإيصال قيد مراجعة المشرف'}</span>
          </span>
        )}
        {status === 'pending_transfer' && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-indigo-50 text-indigo-800 border border-indigo-200">
            <Clock className="w-3 h-3" />
            <span>{isEn ? 'Awaiting Transfer Receipt' : 'بانتظار رفع إيصال التحويل'}</span>
          </span>
        )}
        {status === 'rejected' && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-rose-50 text-rose-800 border border-rose-200">
            <AlertCircle className="w-3 h-3" />
            <span>{isEn ? 'Receipt Rejected' : 'تم رفض الإيصال — يرجى إعادة الرفع'}</span>
          </span>
        )}
        {status === 'pending_visa' && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-sky-50 text-sky-800 border border-sky-200">
            <Clock className="w-3 h-3" />
            <span>{isEn ? 'Awaiting Card Payment' : 'بانتظار السداد بالفيزا'}</span>
          </span>
        )}

        {/* Customer Action Buttons */}
        {canCustomerPay &&
          paymentMethod === 'instapay_wallet' &&
          (status === 'pending_transfer' || status === 'rejected') && (
            <button
              type="button"
              onClick={() => setShowUploadForm((v) => !v)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-indigo-600 text-white hover:bg-indigo-700 transition-colors cursor-pointer"
            >
              <Upload className="w-3 h-3" />
              <span>
                {status === 'rejected'
                  ? isEn
                    ? 'Re-upload Receipt'
                    : 'إعادة رفع الإيصال'
                  : isEn
                  ? 'Upload Transfer Receipt'
                  : 'رفع صورة إيصال التحويل'}
              </span>
            </button>
          )}

        {canCustomerPay &&
          paymentMethod === 'visa' &&
          status === 'pending_visa' &&
          effectiveAmount > 0 && (
            <button
              type="button"
              disabled={visaLoading}
              onClick={handlePayWithVisa}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-sky-600 text-white hover:bg-sky-700 transition-colors disabled:opacity-60 cursor-pointer"
            >
              <ExternalLink className="w-3 h-3" />
              <span>
                {visaLoading
                  ? isEn
                    ? 'Opening Paymob...'
                    : 'جاري فتح البوابة...'
                  : `${isEn ? 'Pay with Visa' : 'ادفع بالفيزا الآن'} (${formatEGP(
                      effectiveAmount
                    )})`}
              </span>
            </button>
          )}
      </div>

      {/* Rejection reason if rejected */}
      {status === 'rejected' && record?.transferReviewNote && (
        <div className="text-[11px] text-rose-800 bg-rose-50 border border-rose-200 rounded-lg px-2.5 py-1.5">
          <strong>{isEn ? 'Supervisor Note:' : 'ملاحظة المشرف:'}</strong> {record.transferReviewNote}
        </div>
      )}

      {feedback && (
        <div
          className={`text-[11px] font-semibold rounded-lg px-2.5 py-1.5 border ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Inline Transfer Receipt Uploader */}
      {showUploadForm && (
        <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-3 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-indigo-950">
              {isEn ? 'Upload Transfer Receipt' : 'رفع إيصال التحويل للتأكيد'}
              {effectiveAmount > 0 ? ` — ${formatEGP(effectiveAmount)}` : ''}
            </span>
            <button
              type="button"
              onClick={() => setShowUploadForm(false)}
              className="text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {!storeAccounts.isConfigured ? (
            <div className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-[11px] font-semibold text-amber-950">
              {isEn
                ? 'Official InstaPay / E-Wallet accounts are being activated by management. Please check back shortly.'
                : 'حسابات إنستا باي والمحفظة الإلكترونية قيد التفعيل من مالك الموقع — ستظهر الأرقام الرسمية هنا فور تفعيلها.'}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
              <div className="bg-white rounded-lg border border-indigo-200/70 px-2.5 py-1.5 flex items-center justify-between gap-2">
                <div className="truncate">
                  <span className="text-slate-500">إنستا باي: </span>
                  <strong className="font-mono-nums" dir="ltr">
                    {storeAccounts.instapayHandle}
                  </strong>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy(storeAccounts.instapayHandle, 'instapay')}
                  className="text-indigo-700 font-bold shrink-0 cursor-pointer"
                >
                  {copiedKey === 'instapay' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
              <div className="bg-white rounded-lg border border-indigo-200/70 px-2.5 py-1.5 flex items-center justify-between gap-2">
                <div className="truncate">
                  <span className="text-slate-500">محفظة: </span>
                  <strong className="font-mono-nums" dir="ltr">
                    {storeAccounts.walletNumber}
                  </strong>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy(storeAccounts.walletNumber, 'wallet')}
                  className="text-indigo-700 font-bold shrink-0 cursor-pointer"
                >
                  {copiedKey === 'wallet' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-1">
            {CHANNELS.map((ch) => (
              <button
                key={ch}
                type="button"
                onClick={() => setChannel(ch)}
                className={`px-2 py-1 rounded-md text-[11px] font-bold border cursor-pointer ${
                  channel === ch
                    ? 'bg-indigo-600 text-white border-indigo-600'
                    : 'bg-white text-slate-700 border-slate-200'
                }`}
              >
                {TRANSFER_CHANNEL_LABELS[ch]}
              </button>
            ))}
          </div>

          <label className="flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-bold text-indigo-800 bg-white border border-dashed border-indigo-300 rounded-lg hover:bg-indigo-50/70 transition-colors cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            <span>
              {uploading
                ? isEn
                  ? 'Processing...'
                  : 'جاري الضغط...'
                : receiptUrl
                ? isEn
                  ? 'Change Image'
                  : 'تم اختيار الصورة (تغيير)'
                : isEn
                ? 'Select Screenshot'
                : 'اختر صورة إيصال التحويل'}
            </span>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                handleFileSelect(e.target.files?.[0] || null);
                e.target.value = '';
              }}
            />
          </label>

          {receiptUrl && (
            <img
              src={receiptUrl}
              alt="معاينة الإيصال"
              className="w-24 h-24 object-cover rounded-lg border border-slate-200"
            />
          )}

          <button
            type="button"
            disabled={saving || !receiptUrl || !storeAccounts.isConfigured}
            onClick={handleSaveTransferReceipt}
            className="w-full py-2 rounded-lg text-xs font-bold bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
          >
            {saving
              ? isEn
                ? 'Sending...'
                : 'جاري الإرسال...'
              : isEn
              ? 'Submit Receipt for Verification'
              : 'إرسال الإيصال للمشرف للتأكيد'}
          </button>
        </div>
      )}
    </div>
  );
}
