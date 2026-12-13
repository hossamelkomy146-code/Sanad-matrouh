import { useState } from 'react';
import {
  ArrowLeft,
  Banknote,
  CheckCircle2,
  Clock,
  Coins,
  FileText,
  Lock,
  ScrollText,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Wallet,
  X,
} from 'lucide-react';
import { SANAD_CASH_TRANSFER_FEE_PERCENT } from '../utils/sanadFees';

interface SanadCashViewProps {
  onGoToStore: () => void;
  onGoToGameya: () => void;
}

export function SanadCashView({ onGoToStore, onGoToGameya }: SanadCashViewProps) {
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [showTermsModal, setShowTermsModal] = useState(false);

  return (
    <div className="space-y-6 pb-8">
      {/* Bright Light-Toned Hero Banner */}
      <section className="relative overflow-hidden rounded-2xl border border-emerald-200/80 bg-gradient-to-bl from-emerald-50 via-white to-amber-50/70 p-6 sm:p-8 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-4 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-extrabold">
                <Clock className="w-3.5 h-3.5" />
                <span>قريباً على منصة سند</span>
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold">
                <Smartphone className="w-3.5 h-3.5" />
                <span>تحويل عبر محفظة فودافون كاش</span>
              </span>
            </div>

            <div className="flex items-center gap-3.5">
              <div className="w-13 h-13 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shadow-sm shrink-0">
                <Banknote className="w-7 h-7" />
              </div>
              <div>
                <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#13202C] tracking-tight">
                  سند كاش
                </h1>
                <p className="text-xs sm:text-sm font-semibold text-emerald-700 mt-0.5">
                  حوّل رصيدك المتبقي إلى فلوس نقدية مباشرة على محفظة فودافون كاش
                </p>
              </div>
            </div>

            <p className="text-sm sm:text-[15px] text-slate-700 leading-relaxed">
              خدمة <strong className="text-[#13202C]">سند كاش</strong> هي خدمة جديدة قريباً تتيح لكل
              عميل <strong className="text-emerald-800">تحويل الرصيد المتبقي له إلى فلوس نقدية</strong>{' '}
              تُرسل إليه مباشرة عن طريق <strong className="text-rose-700">محفظة فودافون كاش</strong>،
              وذلك بعد إرسال طلب تحويل من داخل التطبيق ومراجعته والموافقة عليه من قِبل المشرفين.
            </p>
          </div>

          {/* Coming Soon Status Card */}
          <div className="lg:w-72 shrink-0 rounded-2xl bg-white/95 border border-emerald-200 p-5 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-500">حالة الخدمة</span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-amber-100 text-[#B45309] text-xs font-extrabold">
                <Sparkles className="w-3.5 h-3.5" />
                <span>قريباً</span>
              </span>
            </div>
            <div className="h-px bg-slate-100" />
            <div className="space-y-2 text-xs text-slate-600">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>تحويل الرصيد المتبقي لنقدية</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>استلام فوري عبر فودافون كاش</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>مراجعة وموافقة معتمدة من المشرفين</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How Sanad Cash Will Work (3 Steps) */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-extrabold text-[#13202C]">
              كيف ستعمل خدمة سند كاش؟
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              ثلاث خطوات بسيطة وواضحة لتحويل رصيدك المتبقي إلى نقدية فور إطلاق الخدمة
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-xl bg-white border border-slate-200 p-5 space-y-3 shadow-2xs">
            <div className="flex items-center justify-between">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center">
                <Wallet className="w-5 h-5" />
              </div>
              <span className="font-mono-nums text-xs font-extrabold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-md">
                الخطوة 1
              </span>
            </div>
            <h3 className="font-display text-sm font-bold text-[#13202C]">
              تحديد المبلغ من رصيدك المتبقي
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              يعرض لك التطبيق رصيدك المتبقي المتاح للتحويل، وتختار منه المبلغ الذي ترغب في تحويله
              إلى فلوس نقدية.
            </p>
          </div>

          <div className="rounded-xl bg-white border border-slate-200 p-5 space-y-3 shadow-2xs">
            <div className="flex items-center justify-between">
              <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 flex items-center justify-center">
                <Smartphone className="w-5 h-5" />
              </div>
              <span className="font-mono-nums text-xs font-extrabold text-rose-700 bg-rose-50 px-2.5 py-1 rounded-md">
                الخطوة 2
              </span>
            </div>
            <h3 className="font-display text-sm font-bold text-[#13202C]">
              إرسال الطلب برقم فودافون كاش
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              تقوم بإدخال رقم الهاتف المسجل عليه محفظة فودافون كاش الخاصة بك وإرسال طلب التحويل
              مباشرة إلى إدارة سند.
            </p>
          </div>

          <div className="rounded-xl bg-white border border-slate-200 p-5 space-y-3 shadow-2xs">
            <div className="flex items-center justify-between">
              <div className="w-10 h-10 rounded-xl bg-amber-50 text-[#B45309] border border-amber-200 flex items-center justify-center">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <span className="font-mono-nums text-xs font-extrabold text-[#B45309] bg-amber-50 px-2.5 py-1 rounded-md">
                الخطوة 3
              </span>
            </div>
            <h3 className="font-display text-sm font-bold text-[#13202C]">
              موافقة المشرفين وإرسال الفلوس
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              يراجع المشرفون طلبك ويوافقون عليه، وفور الاعتماد يتم تحويل المبلغ النقدي مباشرة إلى
              محفظة فودافون كاش الخاصة بك مع إشعار فوري.
            </p>
          </div>
        </div>
      </section>

      {/* Locked / Coming-Soon Preview Card */}
      <section className="rounded-2xl bg-white border border-slate-200 p-6 sm:p-7 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-500 flex items-center justify-center shrink-0">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-[#13202C]">
                نموذج طلب تحويل سند كاش
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                سيتم تفعيل إرسال الطلبات قريباً فور استكمال التجهيزات النهائية للخدمة
              </p>
            </div>
          </div>
          <span className="self-start sm:self-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-50 text-[#B45309] border border-amber-200 text-xs font-extrabold">
            <Clock className="w-3.5 h-3.5" />
            <span>قريباً</span>
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 opacity-65 select-none pointer-events-none">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-600">
              المبلغ المراد تحويله من الرصيد المتبقي (ج.م)
            </label>
            <input
              type="text"
              disabled
              value=""
              placeholder="مثال: 500 ج.م"
              className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-400"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-600">
              رقم محفظة فودافون كاش
            </label>
            <input
              type="text"
              disabled
              value=""
              dir="ltr"
              placeholder="010XXXXXXXX"
              className="w-full px-3.5 py-2.5 text-sm text-right bg-slate-50 border border-slate-200 rounded-xl text-slate-400"
            />
          </div>
        </div>

        {/* Mandatory Terms & Rules Agreement Box (Fees Disclosed Exclusively Inside Rules Modal) */}
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2 text-xs font-bold text-[#13202C]">
              <ScrollText className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>قواعد وشروط تحويل المبلغ النقدي عبر «سند كاش» *</span>
            </div>
            <button
              type="button"
              onClick={() => setShowTermsModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs font-bold transition-colors cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>قراءة قواعد وشروط سند كاش</span>
            </button>
          </div>

          <label className="flex items-start gap-2.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={termsAccepted}
              onChange={(e) => setTermsAccepted(e.target.checked)}
              className="mt-0.5 w-4 h-4 accent-emerald-600 rounded cursor-pointer shrink-0"
            />
            <span className="text-xs font-semibold text-[#13202C] leading-relaxed">
              أقر بأنني قرأت وأوافق على جميع{' '}
              <button
                type="button"
                onClick={() => setShowTermsModal(true)}
                className="text-emerald-700 underline font-bold hover:text-emerald-900 cursor-pointer"
              >
                قواعد وشروط خدمة سند كاش
              </button>{' '}
              المعتمدة من شركة سند، كشرط أساسي لتنفيذ وتحويل المبلغ النقدي.
            </span>
          </label>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2">
          <button
            type="button"
            disabled
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-slate-100 text-slate-500 border border-slate-200 text-sm font-bold cursor-not-allowed"
          >
            <Clock className="w-4 h-4" />
            <span>قريباً — جاري تجهيز خدمة سند كاش للإطلاق</span>
          </button>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onGoToGameya}
              className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-50 text-[#B45309] border border-amber-200 hover:border-[#C86D24] text-xs font-bold transition-colors cursor-pointer"
            >
              <Coins className="w-4 h-4 text-[#C86D24]" />
              <span>تعرّف على سند جمعية (قريباً)</span>
            </button>
            <button
              type="button"
              onClick={onGoToStore}
              className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#13202C] hover:bg-[#1E3142] text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              <span>العودة للمتجر</span>
              <ArrowLeft className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </section>

      {/* Terms & Conditions Modal for Sanad Cash (Discloses 12% Transfer & Admin Fee) */}
      {showTermsModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="sanad-cash-terms-title"
          onClick={() => setShowTermsModal(false)}
        >
          <div
            className="w-full max-w-xl bg-white border border-slate-200 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[88vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 bg-gradient-to-l from-emerald-50 via-white to-amber-50/60 border-b border-slate-200 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 border border-emerald-200 flex items-center justify-center shrink-0">
                  <ScrollText className="w-5 h-5" />
                </div>
                <div>
                  <h2
                    id="sanad-cash-terms-title"
                    className="font-display text-base font-extrabold text-[#13202C]"
                  >
                    قواعد وشروط خدمة «سند كاش»
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    شركة سند للتوريدات والتجارة الإلكترونية
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowTermsModal(false)}
                aria-label="إغلاق الشروط والقواعد"
                className="p-1.5 text-slate-400 hover:text-[#13202C] rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 text-xs text-slate-700 leading-relaxed">
              <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-4 space-y-2.5">
                <div className="font-display text-sm font-bold text-[#13202C]">
                  أولاً: مصاريف التحويل والمصاريف الإدارية للسحب النقدي
                </div>
                <div className="flex items-start gap-2.5 bg-white border border-emerald-200 rounded-lg p-3">
                  <span className="font-mono-nums font-extrabold text-emerald-800 bg-emerald-100 px-2.5 py-0.5 rounded shrink-0">
                    {SANAD_CASH_TRANSFER_FEE_PERCENT}%
                  </span>
                  <span>
                    في حالة رغبة العميل في <strong>سحب المبلغ نقدياً</strong> من رصيده المتبقي عبر
                    خدمة «سند كاش»، يتم خصم{' '}
                    <strong>{SANAD_CASH_TRANSFER_FEE_PERCENT}% مصاريف تحويل ومصاريف إدارية</strong>{' '}
                    من قيمة المبلغ المطلوب سحبه، ويتم تحويل <strong>صافي المبلغ بعد الخصم</strong>{' '}
                    مباشرةً على محفظة فودافون كاش المسجلة.
                  </span>
                </div>
              </div>

              <div className="space-y-2">
                <div className="font-display text-sm font-bold text-[#13202C]">
                  ثانياً: ضوابط تنفيذ التحويل
                </div>
                <ol className="list-decimal pr-4 space-y-1.5 text-slate-700">
                  <li>
                    يُشترط موافقة العميل الصريحة على هذه القواعد والشروط قبل إرسال طلب السحب حتى يتم
                    تحويل المبلغ.
                  </li>
                  <li>
                    يجب أن يكون المبلغ المطلوب سحبه ضمن حدود الرصيد المتبقي المتاح لحساب الموظف
                    الموثّق لدى شركة سند.
                  </li>
                  <li>
                    يلتزم العميل بإدخال رقم هاتف عليه <strong>محفظة فودافون كاش مفعّلة</strong>{' '}
                    ويتحمل مسؤولية دقة الرقم المدخل.
                  </li>
                  <li>
                    يخضع كل طلب سحب نقدي لمراجعة واعتماد المشرفين قبل تنفيذ التحويل على المحفظة.
                  </li>
                </ol>
              </div>
            </div>

            <div className="px-5 py-3.5 bg-[#F8F9FA] border-t border-slate-200 flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowTermsModal(false)}
                className="px-4 py-2 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
              >
                إغلاق
              </button>
              <button
                type="button"
                onClick={() => {
                  setTermsAccepted(true);
                  setShowTermsModal(false);
                }}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>أوافق على القواعد والشروط</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
