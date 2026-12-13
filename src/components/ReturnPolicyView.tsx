import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  CreditCard,
  Headphones,
  PackageCheck,
  RotateCcw,
  ShieldCheck,
  Truck,
  XCircle,
} from 'lucide-react';
import { SANAD_LOGO_URL } from '../data/catalogData';

interface ReturnPolicyViewProps {
  onBack: () => void;
  onOpenSupport?: () => void;
  onGoToOrders?: () => void;
  userSignedIn: boolean;
}

export function ReturnPolicyView({
  onBack,
  onOpenSupport,
  onGoToOrders,
  userSignedIn,
}: ReturnPolicyViewProps) {
  return (
    <div dir="rtl" className="max-w-4xl mx-auto py-4 space-y-6">
      {/* Header Banner */}
      <div className="bg-[#13202C] text-white rounded-2xl p-6 sm:p-8 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white/10 hover:bg-white/20 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
          >
            <ArrowRight className="w-4 h-4" />
            <span>العودة للمتجر</span>
          </button>

          {onOpenSupport && (
            <button
              type="button"
              onClick={onOpenSupport}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-xs font-bold rounded-lg transition-colors cursor-pointer"
            >
              <Headphones className="w-3.5 h-3.5" />
              <span>تقديم طلب استرجاع عبر خدمة العملاء</span>
            </button>
          )}
        </div>

        <div className="flex items-start sm:items-center gap-4 pt-1">
          <div className="w-12 h-12 rounded-xl bg-white/10 flex items-center justify-center shrink-0">
            <RotateCcw className="w-6 h-6 text-[#F59E0B]" />
          </div>
          <div>
            <h1 className="font-display text-xl sm:text-2xl font-bold">
              سياسة استرجاع واستبدال المنتجات — منصة سند
            </h1>
            <p className="text-xs text-slate-300 mt-1 leading-relaxed">
              شركة سند للتوريدات والتجارة الإلكترونية (تأسست عام 2022) · وفق أحكام قانون حماية
              المستهلك المصري وأحكام الشريعة الإسلامية
            </p>
          </div>
        </div>

        {/* 4 Key Guarantees Summary Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
          <div className="bg-white/8 border border-white/10 rounded-xl p-3.5 space-y-1">
            <div className="flex items-center gap-2 text-[#F59E0B]">
              <Clock className="w-4 h-4 shrink-0" />
              <span className="font-display text-xs font-bold">14 يوماً للاسترجاع</span>
            </div>
            <p className="text-[11px] text-slate-300 leading-relaxed">
              للمنتجات غير الغذائية بحالتها الأصلية وعبوتها المغلقة.
            </p>
          </div>

          <div className="bg-white/8 border border-white/10 rounded-xl p-3.5 space-y-1">
            <div className="flex items-center gap-2 text-[#F59E0B]">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span className="font-display text-xs font-bold">30 يوماً لعيوب الصناعة</span>
            </div>
            <p className="text-[11px] text-slate-300 leading-relaxed">
              استبدال فوري أو استرداد كامل دون أي مصاريف شحن.
            </p>
          </div>

          <div className="bg-white/8 border border-white/10 rounded-xl p-3.5 space-y-1">
            <div className="flex items-center gap-2 text-[#F59E0B]">
              <PackageCheck className="w-4 h-4 shrink-0" />
              <span className="font-display text-xs font-bold">معاينة عند الاستلام</span>
            </div>
            <p className="text-[11px] text-slate-300 leading-relaxed">
              فحص فوري للسلع الطازجة والوجبات لضمان الجودة 100%.
            </p>
          </div>

          <div className="bg-white/8 border border-white/10 rounded-xl p-3.5 space-y-1">
            <div className="flex items-center gap-2 text-[#F59E0B]">
              <CreditCard className="w-4 h-4 shrink-0" />
              <span className="font-display text-xs font-bold">تسوية فورية للأقساط</span>
            </div>
            <p className="text-[11px] text-slate-300 leading-relaxed">
              تعديل كشف استقطاع المرتب أو الأقساط تلقائياً فور الاسترجاع.
            </p>
          </div>
        </div>
      </div>

      {/* Main Policy Document */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-7 text-xs sm:text-sm text-slate-600 leading-relaxed">
        {/* Section 1 */}
        <section className="space-y-2.5">
          <h2 className="font-display text-base font-bold text-[#13202C] border-r-4 border-[#C86D24] pr-3">
            1. المهلة الزمنية للاسترجاع والاستبدال
          </h2>
          <ul className="list-disc pr-5 space-y-1.5">
            <li>
              <strong>الاسترجاع أو الاستبدال خلال 14 يوماً:</strong> يحق للعميل طلب استرجاع أو
              استبدال المنتج خلال <strong className="text-[#13202C]">14 يوماً</strong> من تاريخ
              الاستلام الفعلي، بشرط أن يكون المنتج سليماً وغير مستخدم وبكامل ملحقاته وتغليفه الأصلي.
            </li>
            <li>
              <strong>عيوب الصناعة أو عدم المطابقة خلال 30 يوماً:</strong> في حالة اكتشاف عيب صناعة
              أو تلف أو عدم مطابقة المنتج للمواصفات المعروضة، تمتد فترة الاسترجاع أو الاستبدال
              المجاني إلى <strong className="text-[#13202C]">30 يوماً</strong> من تاريخ الاستلام.
            </li>
          </ul>
        </section>

        {/* Section 2: Category Matrix */}
        <section className="space-y-3">
          <h2 className="font-display text-base font-bold text-[#13202C] border-r-4 border-[#C86D24] pr-3">
            2. قواعد الاسترجاع حسب نوع القسم والمنتج
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <div className="p-4 rounded-xl bg-emerald-50/60 border border-emerald-200/80 space-y-1.5">
              <div className="flex items-center gap-2 text-emerald-900 font-bold text-xs sm:text-sm">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>المنتجات القابلة للاسترجاع خلال 14 يوماً</span>
              </div>
              <p className="text-xs text-emerald-950/85 leading-relaxed">
                الأجهزة الكهربائية والإلكترونيات، الملابس والأحذية، الأدوات المنزلية والمفروشات، لعب
                الأطفال، والأدوات المكتبية والمدرسية — بشرط عدم الاستخدام وسلامة العبوة الأصلية
                وجميع الملحقات وبطاقة الضمان.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-amber-50/60 border border-amber-200/80 space-y-1.5">
              <div className="flex items-center gap-2 text-amber-950 font-bold text-xs sm:text-sm">
                <Clock className="w-4 h-4 text-[#C86D24] shrink-0" />
                <span>السلع التموينية والمنظفات (خلال 3 أيام)</span>
              </div>
              <p className="text-xs text-amber-950/85 leading-relaxed">
                السلع الغذائية الجافة، المشروبات المعبأة، والمنظفات المنزلية قابلة للاسترجاع أو
                الاستبدال خلال <strong className="text-[#13202C]">3 أيام</strong> من الاستلام بشرط
                بقاء العبوة مغلقة وسليمة تماماً وعدم تعرضها لسوء تخزين.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-sky-50/60 border border-sky-200/80 space-y-1.5">
              <div className="flex items-center gap-2 text-sky-950 font-bold text-xs sm:text-sm">
                <PackageCheck className="w-4 h-4 text-sky-600 shrink-0" />
                <span>الطازج والمطاعم والكافيهات (معاينة فورية)</span>
              </div>
              <p className="text-xs text-sky-950/85 leading-relaxed">
                اللحوم والدواجن والخضروات والفاكهة الطازجة ووجبات المطاعم والكافيهات تخضع للمعاينة
                الفورية عند الاستلام حفاظاً على سلامة الغذاء؛ وفي حال وجود خطأ في الطلب أو ملاحظة
                جودة يتم الاستبدال الفوري أو الإلغاء الكامل مجاناً.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-rose-50/60 border border-rose-200/80 space-y-1.5">
              <div className="flex items-center gap-2 text-rose-950 font-bold text-xs sm:text-sm">
                <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>الحالات المستثناة من الاسترجاع</span>
              </div>
              <p className="text-xs text-rose-950/85 leading-relaxed">
                مستحضرات التجميل ومنتجات العناية الشخصية المفتوحة، والملابس الداخلية بعد فتح الغلاف
                (حفاظاً على الصحة العامة)، أو المنتجات التي تعرضت لسوء استخدام أو كسر بعد الاستلام
                — ما لم يكن بها عيب صناعة ثابت عند التسليم.
              </p>
            </div>
          </div>
        </section>

        {/* Section 3: Conditions */}
        <section className="space-y-2.5">
          <h2 className="font-display text-base font-bold text-[#13202C] border-r-4 border-[#C86D24] pr-3">
            3. الشروط العامة لقبول المرتجع
          </h2>
          <ul className="list-disc pr-5 space-y-1.5">
            <li>تقديم رقم الطلب أو الفاتورة الإلكترونية المسجلة بحساب العميل على منصة سند.</li>
            <li>أن يكون المنتج في حالته الأصلية كما استُلم، مع كامل العبوة والملصقات والملحقات.</li>
            <li>
              بالنسبة للأجهزة الكهربائية والإلكترونيات: يُشترط عدم فك ختم الأمان أو التشغيل، إلا في
              حال وجود عيب صناعة، حيث يُفحص الجهاز عبر مركز الصيانة أو الضمان المعتمد.
            </li>
            <li>
              بالنسبة للملابس والأحذية: يُسمح بالقياس والتجربة فقط مع الحفاظ على بطاقة السعر
              (التيكيت) والعبوة دون استخدام فعلي أو غسيل.
            </li>
          </ul>
        </section>

        {/* Section 4: Refund & Installments Settlement */}
        <section className="space-y-3">
          <h2 className="font-display text-base font-bold text-[#13202C] border-r-4 border-[#C86D24] pr-3">
            4. آلية استرداد الأموال وتسوية الأقساط والمرتب
          </h2>
          <p>
            تلتزم شركة سند بسرعة تسوية قيمة المنتجات المرتجعة بنفس وسيلة الدفع الأصلية المستخدمة في
            الطلب دون أي رسوم خفية:
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-xl bg-[#F8F9FA] border border-slate-200 space-y-1">
              <div className="font-bold text-xs text-[#13202C]">الدفع عند الاستلام (كاش)</div>
              <p className="text-xs text-slate-600 leading-relaxed">
                يُرد المبلغ نقداً مع مندوب الاستلام أو عبر محفظة إلكترونية / تحويل فوري (إنستاباي)
                خلال 2 إلى 5 أيام عمل كحد أقصى من فحص المرتجع.
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-indigo-50/60 border border-indigo-200/80 space-y-1">
              <div className="font-bold text-xs text-[#13202C]">
                الفيزا (Paymob) وإنستا باي والمحافظ الإلكترونية
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                يُرد المبلغ تلقائياً إلى نفس بطاقة الفيزا / ماستركارد / ميزة أو نفس حساب إنستا باي
                أو المحفظة الإلكترونية خلال 2 إلى 7 أيام عمل وفقاً لسياسة البنك المصدر.
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-[#F8F9FA] border border-slate-200 space-y-1">
              <div className="font-bold text-xs text-[#13202C]">الدفع عند المرتب (آجل 30 يوماً)</div>
              <p className="text-xs text-slate-600 leading-relaxed">
                يُلغى مبلغ المنتج المرتجع تلقائياً من كشف استقطاع راتب الشهر القادم، ويُحدّث كشف
                حسابك في صفحة «طلباتي» فوراً.
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-[#F8F9FA] border border-slate-200 space-y-1">
              <div className="font-bold text-xs text-[#13202C]">التقسيط على 3 شهور</div>
              <p className="text-xs text-slate-600 leading-relaxed">
                يُلغى قسط المنتج المرتجع بالكامل وتُعاد جدولة المتبقي من الطلب (إن وُجد)، وفي حال
                سداد قسط مسبقاً يُرد للعميل أو يُخصم من الأقساط القادمة حسب رغبته.
              </p>
            </div>
          </div>
        </section>

        {/* Section 5: Shipping Cost */}
        <section className="space-y-2.5">
          <h2 className="font-display text-base font-bold text-[#13202C] border-r-4 border-[#C86D24] pr-3">
            5. مصاريف الشحن عند الاسترجاع أو الاستبدال
          </h2>
          <div className="flex items-start gap-3 p-4 rounded-xl bg-slate-50 border border-slate-200">
            <Truck className="w-5 h-5 text-[#C86D24] shrink-0 mt-0.5" />
            <div className="space-y-1.5 text-xs text-slate-700 leading-relaxed">
              <p>
                <strong className="text-[#13202C]">مجاناً بالكامل (0 ج.م):</strong> تتحمل شركة سند
                كامل مصاريف الشحن والاستبدال إذا كان السبب عيب صناعة، أو تلفاً أثناء التوصيل، أو
                خطأ في الصنف أو المقاس أو الكمية.
              </p>
              <p>
                <strong className="text-[#13202C]">عند الاسترجاع برغبة العميل دون عيب:</strong> لا
                توجد أي غرامات إدارية، وتُحتسب فقط رسوم شحن المندوب الفعلية لاستلام المرتجع (إن
                وُجدت).
              </p>
            </div>
          </div>
        </section>

        {/* Section 6: 3-Step Return Process */}
        <section className="space-y-3">
          <h2 className="font-display text-base font-bold text-[#13202C] border-r-4 border-[#C86D24] pr-3">
            6. خطوات طلب الاسترجاع أو الاستبدال
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-1.5">
              <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-[#13202C] text-white font-mono-nums text-xs font-bold">
                1
              </span>
              <div className="font-bold text-xs text-[#13202C]">إبلاغ خدمة العملاء</div>
              <p className="text-xs text-slate-600 leading-relaxed">
                افتح الدردشة السريعة مع خدمة العملاء وأرسل رقم الطلب واسم المنتج وسبب الاسترجاع (مع
                صورة واضحة في حال وجود عيب).
              </p>
            </div>
            <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-1.5">
              <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-[#C86D24] text-white font-mono-nums text-xs font-bold">
                2
              </span>
              <div className="font-bold text-xs text-[#13202C]">تأكيد وموعد المندوب</div>
              <p className="text-xs text-slate-600 leading-relaxed">
                يراجع مشرف سند طلبك خلال 24 ساعة ويتواصل معك لتحديد موعد مناسب لاستلام المنتج من
                عنوانك أو مقر شركتك.
              </p>
            </div>
            <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-1.5">
              <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-emerald-700 text-white font-mono-nums text-xs font-bold">
                3
              </span>
              <div className="font-bold text-xs text-[#13202C]">الفحص والاسترداد الفوري</div>
              <p className="text-xs text-slate-600 leading-relaxed">
                بعد التأكد من حالة المنتج يتم تسليم البديل أو رد المبلغ / تسوية كشف الأقساط وإرسال
                إشعار تأكيد لك مباشرة.
              </p>
            </div>
          </div>
        </section>

        {/* Bottom Support Callout */}
        <section className="p-4 sm:p-5 rounded-xl bg-amber-50/70 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-5 h-5 text-[#C86D24] shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <div className="font-display text-sm font-bold text-[#13202C]">
                لديك استفسار أو ترغب في استرجاع منتج الآن؟
              </div>
              <p className="text-xs text-slate-600">
                فريق خدمة عملاء سند جاهز لمساعدتك فوراً ومراجعة طلبك بأقصى سرعة.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {onOpenSupport && (
              <button
                type="button"
                onClick={onOpenSupport}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#13202C] hover:bg-[#C86D24] text-white text-xs font-bold rounded-lg transition-colors cursor-pointer"
              >
                <Headphones className="w-3.5 h-3.5" />
                <span>تواصل مع خدمة العملاء</span>
              </button>
            )}
            {userSignedIn && onGoToOrders && (
              <button
                type="button"
                onClick={onGoToOrders}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-white hover:bg-slate-50 border border-slate-300 text-[#13202C] text-xs font-bold rounded-lg transition-colors cursor-pointer"
              >
                <span>عرض طلباتي</span>
              </button>
            )}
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
          <span className="font-semibold text-[#C86D24]">طبقاً لأحكام الشريعة الإسلامية</span>
        </div>
      </div>
    </div>
  );
}
