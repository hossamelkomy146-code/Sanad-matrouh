import { ArrowRight, ExternalLink, Lock, ShieldCheck, Trash2 } from 'lucide-react';
import { SANAD_LOGO_URL } from '../data/catalogData';

interface PrivacyPolicyViewProps {
  onBack: () => void;
  onGoToAccount?: () => void;
  userSignedIn: boolean;
}

export function PrivacyPolicyView({
  onBack,
  onGoToAccount,
  userSignedIn,
}: PrivacyPolicyViewProps) {
  const standaloneUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/privacy.html` : '/privacy.html';

  return (
    <div dir="rtl" className="max-w-3xl mx-auto py-4 space-y-6">
      {/* Header Banner */}
      <div className="bg-[#13202C] text-white rounded-2xl p-6 sm:p-8 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white/10 hover:bg-white/20 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
          >
            <ArrowRight className="w-4 h-4" />
            <span>العودة</span>
          </button>

          <a
            href="/privacy.html"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-xs font-semibold rounded-lg transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>فتح الرابط المستقل للمتاجر</span>
          </a>
        </div>

        <div className="flex items-center gap-4 pt-1">
          <div className="w-12 h-12 rounded-xl bg-white/10 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-6 h-6 text-[#F59E0B]" />
          </div>
          <div>
            <h1 className="font-display text-xl sm:text-2xl font-bold">
              سياسة الخصوصية وحذف الحساب — منصة سند
            </h1>
            <p className="text-xs text-slate-300 mt-1">
              شركة سند للتوريدات والتجارة الإلكترونية (تأسست عام 2022) · طبقاً لأحكام الشريعة
              الإسلامية
            </p>
          </div>
        </div>
      </div>

      {/* Policy Sections */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-6 text-xs sm:text-sm text-slate-600 leading-relaxed">
        <section className="space-y-2">
          <h2 className="font-display text-base font-bold text-[#13202C] border-r-4 border-[#C86D24] pr-3">
            1. البيانات التي نقوم بجمعها
          </h2>
          <p>
            نجمع فقط البيانات الضرورية لتسجيل حساب الموظف وتوصيل الطلبات وإدارة خطط السداد الميسر:
          </p>
          <ul className="list-disc pr-5 space-y-1">
            <li>الاسم الكامل والبريد الإلكتروني الموثق عند تسجيل الدخول.</li>
            <li>اسم الشركة أو جهة العمل التابع لها الموظف.</li>
            <li>العنوان التفصيلي ورقم التليفون لتسليم الطلبات بدقة.</li>
            <li>سجل الطلبات، قائمة المفضلة، وتقييمات المنتجات ومحادثات الدعم الفني.</li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-base font-bold text-[#13202C] border-r-4 border-[#C86D24] pr-3">
            2. كيف نحمي بياناتك ونستخدمها
          </h2>
          <ul className="list-disc pr-5 space-y-1">
            <li>تُحفظ كافة البيانات بشكل مشفر وآمن عبر بنية Google Firebase مع صلاحيات وصول مقيدة.</li>
            <li>
              لا تقوم شركة سند ببيع أو تأجير أو مشاركة بياناتك الشخصية مع أي طرف تسويقي أو
              إعلاني خارجي مطلقاً.
            </li>
            <li>
              تُستخدم التنبيهات (عند موافقتك فقط) لإرسال العروض والخصومات وتحديثات حالة طلباتك.
            </li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-base font-bold text-[#13202C] border-r-4 border-[#C86D24] pr-3">
            3. الأذونات الاختيارية في التطبيق
          </h2>
          <ul className="list-disc pr-5 space-y-1">
            <li>
              <strong>التنبيهات (Notifications):</strong> اختيارية بالكامل لإشعارك بالعروض والخصومات
              الحصرية على هاتفك.
            </li>
            <li>
              <strong>الكاميرا ومعرض الصور:</strong> تُستخدم فقط من قِبل المشرفين والتجار المعتمدين
              عند رفع صور المنتجات والأقسام.
            </li>
          </ul>
        </section>

        <section className="space-y-3 bg-rose-50/60 border border-rose-200/80 rounded-xl p-4 sm:p-5">
          <div className="flex items-center gap-2 text-rose-900">
            <Trash2 className="w-4 h-4 text-rose-600 shrink-0" />
            <h2 className="font-display text-base font-bold">
              4. حقك في حذف الحساب والبيانات نهائياً
            </h2>
          </div>
          <p className="text-xs text-rose-950/90 leading-relaxed">
            تماشياً مع سياسات حماية الخصوصية ومتطلبات متجري Google Play وApple App Store، يمكنك حذف
            حسابك وملفك الشخصي وقائمة المفضلة نهائياً في أي وقت من صفحة <strong>حسابي</strong>.
            تُحتفظ فقط بسجلات الفواتير أو الأقساط القائمة بالقدر اللازم قانونياً ومحاسبياً.
          </p>
          {userSignedIn && onGoToAccount && (
            <button
              type="button"
              onClick={onGoToAccount}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold rounded-lg transition-colors cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>الانتقال إلى صفحة حسابي لإدارة أو حذف الحساب</span>
            </button>
          )}
        </section>

        <section className="space-y-2 pt-2 border-t border-slate-100">
          <h2 className="font-display text-base font-bold text-[#13202C] border-r-4 border-[#C86D24] pr-3">
            5. الرابط العام لسياسة الخصوصية (للنشر على المتاجر)
          </h2>
          <p className="text-xs text-slate-600">
            يمكن نسخ هذا الرابط ولصقه مباشرة في حقل <strong>Privacy Policy URL</strong> داخل Google
            Play Console وApp Store Connect بعد نشر الموقع على الدومين الرسمي:
          </p>
          <div
            dir="ltr"
            className="font-mono text-xs bg-[#F8F9FA] border border-slate-200 rounded-lg px-3.5 py-2.5 text-[#13202C] select-all overflow-x-auto"
          >
            {standaloneUrl}
          </div>
        </section>

        <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
          <div className="flex items-center gap-2.5">
            <div className="w-16 h-10 px-1.5 py-1 rounded-lg bg-white sanad-light-surface border border-slate-200/70 overflow-hidden flex items-center justify-center shrink-0">
              <img
                src={SANAD_LOGO_URL}
                alt="شعار سند"
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain object-center"
              />
            </div>
            <span>شركة سند للتوريدات والتجارة الإلكترونية · support@sanad-store.com</span>
          </div>
        </div>
      </div>
    </div>
  );
}
