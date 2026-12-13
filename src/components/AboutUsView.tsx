import {
  ArrowRight,
  Bike,
  Building2,
  CheckCircle2,
  CreditCard,
  Headphones,
  RotateCcw,
  ShieldCheck,
  Store,
  Truck,
} from 'lucide-react';
import { ActivePage } from './StoreHeader';
import { PWAInstallButton } from './PWAInstallButton';
import { SANAD_LOGO_URL } from '../data/catalogData';

interface AboutUsViewProps {
  isCourier?: boolean;
  isSupervisor?: boolean;
  onNavigate: (page: ActivePage) => void;
  onBack: () => void;
}

export function AboutUsView({
  isCourier = false,
  isSupervisor = false,
  onNavigate,
  onBack,
}: AboutUsViewProps) {
  return (
    <div className="max-w-3xl mx-auto py-2 sm:py-4 space-y-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-l from-[#13202C] to-[#1D3244] text-white rounded-2xl p-6 sm:p-8 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white/10 hover:bg-white/20 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
          >
            <ArrowRight className="w-4 h-4" />
            <span>العودة للمتجر</span>
          </button>
          <span className="px-3 py-1 rounded-lg bg-[#C86D24]/25 border border-[#C86D24]/40 text-[#FCD34D] text-xs font-bold">
            تأسست عام 2022
          </span>
        </div>

        <div className="flex items-center gap-4 pt-1">
          <div className="w-20 h-14 rounded-xl bg-white sanad-light-surface px-2 py-1.5 overflow-hidden flex items-center justify-center shrink-0 shadow-sm">
            <img
              src={SANAD_LOGO_URL}
              alt="شعار سند"
              referrerPolicy="no-referrer"
              className="w-full h-full object-contain object-center"
            />
          </div>
          <div>
            <h1 className="font-display text-xl sm:text-2xl font-extrabold">
              من نحن — شركة سند للتوريدات والتجارة الإلكترونية
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 mt-1">
              منصة سند المتكاملة لتسوق موظفي الشركات والهيئات · طبقاً لأحكام الشريعة الإسلامية
            </p>
          </div>
        </div>
      </div>

      {/* Main About Content */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="space-y-3 text-sm text-slate-600 leading-relaxed">
          <p>
            تأسست <strong className="text-[#13202C]">شركة سند للتوريدات والتجارة الإلكترونية</strong>{' '}
            عام 2022 لتقديم تجربة تسوق متكاملة وموثوقة لموظفي الشركات والهيئات عبر منصة{' '}
            <strong className="text-[#13202C]">سند</strong>.
          </p>
          <p>
            نلتزم بتوفير السلع الغذائية والاحتياجات المنزلية والصحية ووجبات المطاعم والكافيهات
            بأعلى جودة وبخيارات سداد مرنة تتوافق بالكامل{' '}
            <strong className="text-[#13202C]">طبقاً لأحكام الشريعة الإسلامية</strong>، مع توصيل
            مباشر إلى عنوان العميل أو مقر العمل.
          </p>
        </div>

        {/* Key Facts Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-2 border-t border-slate-100">
          <div className="bg-[#F8F9FA] border border-slate-200/80 rounded-xl p-4 space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#C86D24]">
              <CheckCircle2 className="w-4 h-4" />
              <span>سنة التأسيس</span>
            </div>
            <div className="font-mono-nums text-lg font-extrabold text-[#13202C]">2022</div>
            <p className="text-[11px] text-slate-500">خبرة مستمرة في توريدات الشركات والموظفين</p>
          </div>

          <div className="bg-[#F8F9FA] border border-slate-200/80 rounded-xl p-4 space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-700">
              <ShieldCheck className="w-4 h-4" />
              <span>الضوابط الشرعية</span>
            </div>
            <div className="text-sm font-extrabold text-[#13202C]">طبقاً لأحكام الشريعة الإسلامية</div>
            <p className="text-[11px] text-slate-500">أسعار نهائية واضحة بدون رسوم خفية</p>
          </div>

          <div className="bg-[#F8F9FA] border border-slate-200/80 rounded-xl p-4 space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-bold text-sky-700">
              <CreditCard className="w-4 h-4" />
              <span>خيارات السداد</span>
            </div>
            <div className="text-sm font-extrabold text-[#13202C]">
              عند الاستلام · المرتب · 3 شهور
            </div>
            <p className="text-[11px] text-slate-500">مرونة كاملة تناسب ميزانية كل موظف</p>
          </div>
        </div>

        {/* Service Highlights */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100">
          <div className="flex items-start gap-3 p-3.5 rounded-xl bg-amber-50/60 border border-amber-200/70">
            <Truck className="w-5 h-5 text-[#C86D24] shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <div className="text-xs font-extrabold text-[#13202C]">توصيل سريع ومنظم</div>
              <p className="text-[11px] text-slate-600 leading-relaxed">
                شبكة مناديب توصيل معتمدين لتسليم طلباتك حتى باب المنزل أو مقر الشركة مع تتبع مباشر.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
            <Store className="w-5 h-5 text-[#13202C] shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <div className="text-xs font-extrabold text-[#13202C]">شركاء وتجار معتمدون</div>
              <p className="text-[11px] text-slate-600 leading-relaxed">
                تعاون مباشر مع أفضل التجار والمطاعم والكافيهات لضمان الجودة والأسعار التنافسية.
              </p>
            </div>
          </div>
        </div>

        {/* Join & Related Pages Actions */}
        <div className="pt-4 border-t border-slate-100 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                onNavigate('merchant');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-[#13202C] text-white text-xs font-bold rounded-xl hover:bg-[#C86D24] transition-colors cursor-pointer"
            >
              <Store className="w-4 h-4 text-[#F59E0B]" />
              <span>انضم كتاجر واعرض منتجاتك</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onNavigate('courier');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-amber-50 text-[#9A4E12] border border-amber-200 text-xs font-bold rounded-xl hover:bg-[#C86D24] hover:text-white hover:border-[#C86D24] transition-colors cursor-pointer"
            >
              <Bike className="w-4 h-4" />
              <span>{isCourier || isSupervisor ? 'حساب مندوب التوصيل' : 'انضم كمندوب توصيل'}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                onNavigate('contact');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#F8F9FA] hover:bg-slate-100 border border-slate-200 text-xs font-semibold text-[#13202C] cursor-pointer"
            >
              <Headphones className="w-3.5 h-3.5 text-[#C86D24]" />
              <span>تواصل معنا</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onNavigate('privacy');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#F8F9FA] hover:bg-slate-100 border border-slate-200 text-xs font-semibold text-[#13202C] cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-[#C86D24]" />
              <span>الأمان والخصوصية</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onNavigate('return_policy');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#F8F9FA] hover:bg-slate-100 border border-slate-200 text-xs font-semibold text-[#13202C] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[#C86D24]" />
              <span>سياسة الاسترجاع</span>
            </button>
          </div>

          <div className="pt-1">
            <PWAInstallButton variant="sidebar" />
          </div>
        </div>
      </div>
    </div>
  );
}
