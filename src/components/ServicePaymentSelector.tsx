import { useEffect, useState } from 'react';
import {
  Banknote,
  Building2,
  Check,
  Copy,
  CreditCard,
  Image as ImageIcon,
  ShieldCheck,
  Smartphone,
  Upload,
  Wallet,
  X,
} from 'lucide-react';
import {
  PaymentMethod,
  TRANSFER_CHANNEL_LABELS,
  TransferChannel,
} from '../types';
import { compressImageFileToDataUrl } from '../utils/imageUpload';
import { fetchPaymobGatewayStatus } from '../utils/paymob';
import { formatEGP } from '../utils/pricing';
import {
  ServiceTransferDraft,
  useStorePaymentAccounts,
} from '../utils/servicePayments';

interface ServicePaymentSelectorProps {
  paymentMethod: PaymentMethod;
  onChangePaymentMethod: (method: PaymentMethod) => void;
  transferState: ServiceTransferDraft;
  onChangeTransferState: (next: ServiceTransferDraft) => void;
  amountEgp?: number;
  allowEmployeeCredit?: boolean;
  isVerifiedEmployee?: boolean;
  isEn?: boolean;
  label?: string;
}

const TRANSFER_CHANNELS: TransferChannel[] = [
  'instapay',
  'vodafone_cash',
  'orange_cash',
  'etisalat_cash',
  'we_pay',
];

export function ServicePaymentSelector({
  paymentMethod,
  onChangePaymentMethod,
  transferState,
  onChangeTransferState,
  amountEgp = 0,
  allowEmployeeCredit = false,
  isVerifiedEmployee = false,
  isEn = false,
  label,
}: ServicePaymentSelectorProps) {
  const storeAccounts = useStorePaymentAccounts();
  const [copiedKey, setCopiedKey] = useState<'instapay' | 'wallet' | null>(null);
  const [uploadingReceipt, setUploadingReceipt] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [paymobConfigured, setPaymobConfigured] = useState<boolean | null>(null);

  useEffect(() => {
    if (paymentMethod !== 'visa') return;
    let active = true;
    fetchPaymobGatewayStatus().then((res) => {
      if (active) setPaymobConfigured(res.configured);
    });
    return () => {
      active = false;
    };
  }, [paymentMethod]);

  function handleCopy(value: string, key: 'instapay' | 'wallet') {
    if (!value) return;
    navigator.clipboard?.writeText(value).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 1800);
  }

  async function handleReceiptFileChange(file: File | null) {
    if (!file) return;
    setUploadError('');
    setUploadingReceipt(true);
    try {
      const { dataUrl } = await compressImageFileToDataUrl(file, 95000);
      onChangeTransferState({
        ...transferState,
        receiptUrl: dataUrl,
      });
    } catch {
      setUploadError(
        isEn
          ? 'Could not process image. Please choose a clear PNG or JPG screenshot.'
          : 'تعذر معالجة الصورة. يرجى اختيار صورة واضحة بصيغة JPG أو PNG.'
      );
    } finally {
      setUploadingReceipt(false);
    }
  }

  const canUseSalary = allowEmployeeCredit && isVerifiedEmployee;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <label className="block text-xs font-bold text-slate-700">
          {label || (isEn ? 'Payment Method' : 'طريقة الدفع')}
        </label>
        {amountEgp > 0 && (
          <span className="text-[11px] font-bold text-[#13202C] font-mono-nums">
            {isEn ? 'Total:' : 'المبلغ:'} {formatEGP(amountEgp)}
          </span>
        )}
      </div>

      {/* Primary 3 Payment Methods: Cash, InstaPay/Wallet, Visa */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <button
          type="button"
          onClick={() => onChangePaymentMethod('cod')}
          className={`flex items-center gap-2.5 p-3 rounded-xl border text-right transition-all cursor-pointer ${
            paymentMethod === 'cod'
              ? 'border-[#C86D24] bg-[#FEF8F2] text-[#13202C] ring-1 ring-[#C86D24]/30'
              : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
          }`}
        >
          <div
            className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
              paymentMethod === 'cod'
                ? 'bg-[#C86D24] text-white'
                : 'bg-slate-100 text-slate-500'
            }`}
          >
            <Banknote className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold leading-tight">
              {isEn ? 'Cash' : 'كاش عند الخدمة'}
            </div>
            <div className="text-[10px] text-slate-500 mt-0.5 truncate">
              {isEn ? 'Pay in cash directly' : 'الدفع نقداً عند الاستلام'}
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onChangePaymentMethod('instapay_wallet')}
          className={`flex items-center gap-2.5 p-3 rounded-xl border text-right transition-all cursor-pointer ${
            paymentMethod === 'instapay_wallet'
              ? 'border-indigo-600 bg-indigo-50/70 text-[#13202C] ring-1 ring-indigo-500/30'
              : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
          }`}
        >
          <div
            className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
              paymentMethod === 'instapay_wallet'
                ? 'bg-indigo-600 text-white'
                : 'bg-slate-100 text-slate-500'
            }`}
          >
            <Smartphone className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold leading-tight">
              {isEn ? 'InstaPay / Wallet' : 'إنستا باي / محفظة'}
            </div>
            <div className="text-[10px] text-slate-500 mt-0.5 truncate">
              {isEn ? 'Instant transfer + receipt' : 'فودافون كاش أو إنستا باي'}
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onChangePaymentMethod('visa')}
          className={`flex items-center gap-2.5 p-3 rounded-xl border text-right transition-all cursor-pointer ${
            paymentMethod === 'visa'
              ? 'border-sky-600 bg-sky-50/70 text-[#13202C] ring-1 ring-sky-500/30'
              : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
          }`}
        >
          <div
            className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
              paymentMethod === 'visa'
                ? 'bg-sky-600 text-white'
                : 'bg-slate-100 text-slate-500'
            }`}
          >
            <CreditCard className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold leading-tight">
              {isEn ? 'Visa / MasterCard' : 'فيزا / ماستركارد'}
            </div>
            <div className="text-[10px] text-slate-500 mt-0.5 truncate">
              {isEn ? 'Secure card via Paymob' : 'دفع بالبطاقة عبر Paymob'}
            </div>
          </div>
        </button>
      </div>

      {/* Optional Employee Salary / 3-Month Installments (where supported) */}
      {allowEmployeeCredit && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <button
            type="button"
            disabled={!canUseSalary}
            onClick={() => canUseSalary && onChangePaymentMethod('salary')}
            className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-right transition-all ${
              !canUseSalary
                ? 'border-slate-200 bg-slate-50 text-slate-400 cursor-not-allowed'
                : paymentMethod === 'salary'
                ? 'border-emerald-600 bg-emerald-50 text-[#13202C] cursor-pointer'
                : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 cursor-pointer'
            }`}
          >
            <Building2 className="w-4 h-4 shrink-0 text-emerald-600" />
            <div className="min-w-0">
              <div className="text-xs font-bold">
                {isEn ? 'Salary Deduction' : 'خصم من الراتب (للموظفين)'}
              </div>
              {!canUseSalary && (
                <div className="text-[10px] text-slate-400">
                  {isEn ? 'Verified employees only' : 'متاح لموظفي الشركات الموثّقين'}
                </div>
              )}
            </div>
          </button>

          <button
            type="button"
            disabled={!canUseSalary}
            onClick={() => canUseSalary && onChangePaymentMethod('installment3')}
            className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-right transition-all ${
              !canUseSalary
                ? 'border-slate-200 bg-slate-50 text-slate-400 cursor-not-allowed'
                : paymentMethod === 'installment3'
                ? 'border-emerald-600 bg-emerald-50 text-[#13202C] cursor-pointer'
                : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 cursor-pointer'
            }`}
          >
            <Wallet className="w-4 h-4 shrink-0 text-emerald-600" />
            <div className="min-w-0">
              <div className="text-xs font-bold">
                {isEn ? '3-Month Installments' : 'تقسيط 3 شهور من المرتب'}
              </div>
              {!canUseSalary && (
                <div className="text-[10px] text-slate-400">
                  {isEn ? 'Verified employees only' : 'متاح لموظفي الشركات الموثّقين'}
                </div>
              )}
            </div>
          </button>
        </div>
      )}

      {/* InstaPay / E-Wallet Transfer Instructions + Receipt Upload */}
      {paymentMethod === 'instapay_wallet' && (
        <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-bold text-indigo-950 flex items-center gap-1.5">
              <Smartphone className="w-4 h-4 text-indigo-600" />
              <span>
                {isEn
                  ? 'Official Sanad Transfer Accounts'
                  : 'بيانات التحويل الرسمية (إنستا باي / محفظة إلكترونية)'}
              </span>
            </div>
            {amountEgp > 0 ? (
              <span className="text-xs font-extrabold text-indigo-900 bg-white px-2.5 py-0.5 rounded-lg border border-indigo-200 font-mono-nums">
                {formatEGP(amountEgp)}
              </span>
            ) : (
              <span className="text-[11px] font-semibold text-indigo-800 bg-white px-2 py-0.5 rounded-lg border border-indigo-200">
                {isEn ? 'Price confirmed after review' : 'يمكنك التحويل الآن أو بعد تأكيد السعر'}
              </span>
            )}
          </div>

          {!storeAccounts.isConfigured ? (
            <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950 space-y-1">
              <div className="font-bold">
                {isEn
                  ? 'Electronic Transfer Accounts Pending Setup'
                  : 'حسابات التحويل الإلكتروني قيد التفعيل من الإدارة'}
              </div>
              <p className="text-[11px] text-amber-900/90 leading-relaxed">
                {isEn
                  ? 'Management has not published official InstaPay/E-Wallet receiving numbers yet. You can still submit your request and upload the receipt once accounts are activated, or choose Cash / Visa.'
                  : 'لم يتم إدخال أرقام إنستا باي والمحفظة الرسمية من مالك الموقع بعد — حفاظاً على أموالك لا نعرض أرقاماً افتراضية. يمكنك اختيار «كاش» أو إرسال الطلب ورفع الإيصال فور التفعيل.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div className="bg-white border border-indigo-200/80 rounded-lg p-2.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[10px] font-semibold text-slate-500">
                    {isEn ? 'InstaPay Handle' : 'عنوان إنستا باي'}
                  </div>
                  <div className="text-xs font-bold text-[#13202C] font-mono-nums truncate" dir="ltr">
                    {storeAccounts.instapayHandle}
                  </div>
                  <div className="text-[10px] text-slate-500 truncate">
                    {storeAccounts.instapayAccountName}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy(storeAccounts.instapayHandle, 'instapay')}
                  className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-bold rounded-md bg-indigo-50 text-indigo-800 hover:bg-indigo-100 shrink-0 cursor-pointer"
                >
                  {copiedKey === 'instapay' ? (
                    <>
                      <Check className="w-3 h-3" />
                      <span>{isEn ? 'Copied' : 'نُسخ'}</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      <span>{isEn ? 'Copy' : 'نسخ'}</span>
                    </>
                  )}
                </button>
              </div>

              <div className="bg-white border border-indigo-200/80 rounded-lg p-2.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[10px] font-semibold text-slate-500">
                    {isEn ? 'E-Wallet Number' : 'رقم المحفظة الإلكترونية'}
                  </div>
                  <div className="text-xs font-bold text-[#13202C] font-mono-nums truncate" dir="ltr">
                    {storeAccounts.walletNumber}
                  </div>
                  <div className="text-[10px] text-slate-500 truncate">
                    {storeAccounts.walletProviderLabel}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy(storeAccounts.walletNumber, 'wallet')}
                  className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-bold rounded-md bg-indigo-50 text-indigo-800 hover:bg-indigo-100 shrink-0 cursor-pointer"
                >
                  {copiedKey === 'wallet' ? (
                    <>
                      <Check className="w-3 h-3" />
                      <span>{isEn ? 'Copied' : 'نُسخ'}</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      <span>{isEn ? 'Copy' : 'نسخ'}</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* Transfer Channel */}
          <div>
            <div className="text-[11px] font-bold text-slate-700 mb-1.5">
              {isEn ? 'Transfer Channel' : 'وسيلة التحويل'}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {TRANSFER_CHANNELS.map((ch) => (
                <button
                  key={ch}
                  type="button"
                  onClick={() => onChangeTransferState({ ...transferState, channel: ch })}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                    transferState.channel === ch
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-indigo-300'
                  }`}
                >
                  {TRANSFER_CHANNEL_LABELS[ch]}
                </button>
              ))}
            </div>
          </div>

          {/* Receipt Screenshot Upload Only */}
          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">
              {isEn ? 'Transfer Receipt Screenshot' : 'صورة إيصال التحويل (للمراجعة)'}
            </label>
            {transferState.receiptUrl ? (
              <div className="flex items-center gap-2 bg-white border border-emerald-300 rounded-lg p-1.5">
                <img
                  src={transferState.receiptUrl}
                  alt="إيصال التحويل"
                  className="w-10 h-10 object-cover rounded border border-slate-200 shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] font-bold text-emerald-700 truncate">
                    {isEn ? 'Receipt attached' : 'تم إرفاق صورة الإيصال'}
                  </div>
                  <div className="text-[10px] text-slate-500">
                    {isEn ? 'Will be reviewed by supervisor' : 'سيراجعها المشرف للتأكيد'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onChangeTransferState({ ...transferState, receiptUrl: '' })
                  }
                  className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                  title={isEn ? 'Remove image' : 'إزالة الصورة'}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <label className="flex items-center justify-center gap-2 px-3 py-2.5 text-xs font-bold text-indigo-800 bg-white border border-dashed border-indigo-300 rounded-lg hover:bg-indigo-50/70 transition-colors cursor-pointer">
                {uploadingReceipt ? (
                  <span>{isEn ? 'Compressing...' : 'جاري تجهيز الصورة...'}</span>
                ) : (
                  <>
                    <Upload className="w-3.5 h-3.5" />
                    <span>{isEn ? 'Upload receipt screenshot' : 'ارفع صورة إيصال التحويل'}</span>
                  </>
                )}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  disabled={uploadingReceipt}
                  onChange={(e) => {
                    const f = e.target.files?.[0] || null;
                    handleReceiptFileChange(f);
                    e.target.value = '';
                  }}
                />
              </label>
            )}
          </div>

          {uploadError && (
            <div className="text-[11px] font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-2.5 py-1.5">
              {uploadError}
            </div>
          )}

          <div className="flex items-start gap-1.5 text-[11px] text-indigo-900/80">
            <ImageIcon className="w-3.5 h-3.5 mt-0.5 shrink-0 text-indigo-600" />
            <span>
              {amountEgp > 0
                ? isEn
                  ? 'You can attach the transfer screenshot now or upload it right after booking from your order card for supervisor verification.'
                  : 'يمكنك إرفاق صورة التحويل الآن ليتم تأكيد السداد فوراً من المشرف، أو رفعها لاحقاً من بطاقة طلبك.'
                : isEn
                ? 'Submit your request now, and once the final price is confirmed you can upload the transfer receipt directly from your booking card.'
                : 'يمكنك إرسال الطلب الآن، وبعد تأكيد السعر النهائي يمكنك التحويل ورفع صورة الإيصال مباشرة من بطاقة طلبك.'}
            </span>
          </div>
        </div>
      )}

      {/* Visa / Paymob Info */}
      {paymentMethod === 'visa' && (
        <div className="rounded-xl border border-sky-200 bg-sky-50/60 p-3 flex items-start gap-2.5 text-xs text-sky-950">
          <ShieldCheck className="w-4 h-4 text-sky-700 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <div className="font-bold">
              {isEn ? 'Secure Card Payment (Visa / MasterCard / Meeza)' : 'دفع إلكتروني آمن بالبطاقة (فيزا / ماستركارد / ميزة)'}
            </div>
            <p className="text-[11px] text-sky-900/80 leading-relaxed">
              {amountEgp <= 0
                ? isEn
                  ? 'Your request will be submitted now. Once the price is confirmed, a "Pay with Visa" button will appear on your booking card.'
                  : 'سيتم تسجيل طلبك الآن، وبمجرد تأكيد السعر النهائي سيظهر لك زر «ادفع الآن بالفيزا» مباشرة في بطاقة طلبك.'
                : paymobConfigured === false
                ? isEn
                  ? 'Your booking will be saved with Visa selected. Online Paymob checkout will unlock immediately once gateway keys are activated.'
                  : 'سيتم تسجيل طلبك بطريقة الدفع بالفيزا الآن، وسيتاح إتمام السداد عبر بوابة Paymob مباشرة من بطاقة طلبك فور تفعيل البوابة.'
                : isEn
                ? 'After confirming your booking, you will be redirected securely to Paymob Unified Checkout to complete card payment.'
                : 'بعد تأكيد الطلب سيتم تحويلك مباشرة إلى بوابة Paymob المؤمّنة لإتمام الدفع بالبطاقة بكل أمان.'}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
