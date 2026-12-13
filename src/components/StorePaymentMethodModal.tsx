import {
  Building2,
  CalendarCheck2,
  CheckCircle2,
  Coins,
  CreditCard,
  Lock,
  ShieldCheck,
  Smartphone,
  X,
} from 'lucide-react';
import { PaymentMethod, PAYMENT_METHOD_LABELS } from '../types';
import { triggerHaptic } from '../utils/appExperience';

interface StorePaymentMethodModalProps {
  open: boolean;
  paymentMethod: PaymentMethod;
  paymentOptions: readonly PaymentMethod[];
  availablePaymentOptions: readonly PaymentMethod[];
  hasCompanyAffiliation: boolean;
  isSignedIn: boolean;
  onSelectMethod: (method: PaymentMethod) => void;
  onClose: () => void;
  onOpenAccountOrLogin: () => void;
}

export function StorePaymentMethodModal({
  open,
  paymentMethod,
  paymentOptions,
  availablePaymentOptions,
  hasCompanyAffiliation,
  isSignedIn,
  onSelectMethod,
  onClose,
  onOpenAccountOrLogin,
}: StorePaymentMethodModalProps) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="payment-method-modal-title"
      onClick={onClose}
      className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-[2px] flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
      >
        <div className="flex items-center justify-between gap-3 px-4 py-3.5 bg-[#13202C] text-white shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-white/10 flex items-center justify-center shrink-0">
              <CreditCard className="w-4.5 h-4.5 text-amber-300" />
            </div>
            <div className="min-w-0">
              <h3
                id="payment-method-modal-title"
                className="text-sm font-bold leading-snug"
              >
                اختر طريقة السداد في المتجر
              </h3>
              <p className="text-[11px] text-slate-300 truncate">
                كاش · إنستا باي والمحافظ الإلكترونية · فيزا (Paymob) · مرتب وتقسيط
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق قائمة طرق السداد"
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-2.5 overflow-y-auto">
          {paymentOptions.map((method) => {
            const isAvailable = availablePaymentOptions.includes(method);
            const active = paymentMethod === method;
            const meta = PAYMENT_METHOD_LABELS[method];
            const iconBoxClass =
              method === 'visa'
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : method === 'instapay_wallet'
                  ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                  : method === 'cod'
                    ? 'bg-amber-50 text-[#C86D24] border-amber-200'
                    : 'bg-slate-100 text-[#13202C] border-slate-200';
            return (
              <button
                key={method}
                type="button"
                disabled={!isAvailable}
                onClick={() => {
                  if (!isAvailable) return;
                  triggerHaptic('light');
                  onSelectMethod(method);
                  onClose();
                }}
                className={`w-full text-right p-3.5 rounded-xl border-2 transition-all flex items-start justify-between gap-3 ${
                  !isAvailable
                    ? 'bg-slate-50 border-slate-200 opacity-70 cursor-not-allowed'
                    : active
                      ? method === 'visa'
                        ? 'bg-emerald-50/70 border-emerald-600 shadow-xs cursor-pointer'
                        : method === 'instapay_wallet'
                          ? 'bg-indigo-50/70 border-indigo-600 shadow-xs cursor-pointer'
                          : 'bg-amber-50/70 border-[#C86D24] shadow-xs cursor-pointer'
                      : 'bg-white border-slate-200 hover:border-[#13202C] hover:bg-slate-50 cursor-pointer'
                }`}
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <div
                    className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 mt-0.5 ${iconBoxClass}`}
                  >
                    {method === 'instapay_wallet' ? (
                      <Smartphone className="w-4 h-4" />
                    ) : method === 'visa' ? (
                      <CreditCard className="w-4 h-4" />
                    ) : method === 'cod' ? (
                      <Coins className="w-4 h-4" />
                    ) : method === 'salary' ? (
                      <Building2 className="w-4 h-4" />
                    ) : (
                      <CalendarCheck2 className="w-4 h-4" />
                    )}
                  </div>
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-sm font-bold text-[#13202C]">
                        {meta.label}
                      </span>
                      {method === 'instapay_wallet' && (
                        <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-indigo-100 text-indigo-800 text-[10px] font-bold">
                          InstaPay · محافظ
                        </span>
                      )}
                      {method === 'visa' && (
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                          <ShieldCheck className="w-3 h-3" />
                          Paymob
                        </span>
                      )}
                      {active && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#13202C] text-white text-[10px] font-bold">
                          <CheckCircle2 className="w-3 h-3 text-amber-300" />
                          المختارة حالياً
                        </span>
                      )}
                      {!isAvailable && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-200 text-slate-700 text-[10px] font-bold">
                          <Lock className="w-3 h-3" />
                          لموظفي الشركات
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {method === 'instapay_wallet'
                        ? 'تحويل عبر إنستا باي أو المحافظ الإلكترونية (فودافون كاش، أورنج، اتصالات، WE) مع رفع صورة الإيصال.'
                        : method === 'visa'
                          ? 'دفع إلكتروني فوري وآمن ببطاقات فيزا وماستركارد وميزة عبر بوابة Paymob.'
                          : meta.subtitle}
                    </p>
                  </div>
                </div>
                <div
                  className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 mt-0.5 ${
                    active
                      ? 'border-[#C86D24] bg-[#C86D24] text-white'
                      : isAvailable
                        ? 'border-slate-300 bg-white'
                        : 'border-slate-300 bg-slate-100'
                  }`}
                >
                  {active && <span className="w-2 h-2 rounded-full bg-white" />}
                </div>
              </button>
            );
          })}

          {!hasCompanyAffiliation && (
            <div className="pt-1.5 border-t border-slate-100 flex items-center justify-between gap-2 text-xs text-slate-600">
              <span className="leading-relaxed">
                {isSignedIn
                  ? 'لتفعيل الدفع عند المرتب والتقسيط على 3 شهور أضف جهة عملك من حسابك.'
                  : 'سجّل دخولك بحساب موظف لتفعيل الدفع عند المرتب والتقسيط على 3 شهور.'}
              </span>
              <button
                type="button"
                onClick={onOpenAccountOrLogin}
                className="px-3 py-1.5 rounded-lg bg-[#C86D24] hover:bg-[#B05C1B] text-white text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                {isSignedIn ? 'تحديث الحساب' : 'تسجيل الدخول'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
