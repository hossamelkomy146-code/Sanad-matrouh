import { memo, useState } from 'react';
import {
  Bike,
  Building2,
  Check,
  ChevronDown,
  CreditCard,
  Headphones,
  Link2,
  PackageCheck,
  Scale,
  ShieldCheck,
  Smartphone,
  Store,
  Truck,
  Wallet,
} from 'lucide-react';
import { CategoryId, MerchantType, STORE_CATEGORIES, StoreCategory } from '../types';
import { ActivePage } from './StoreHeader';
import { PWAInstallButton } from './PWAInstallButton';
import { SANAD_LOGO_URL } from '../data/catalogData';
import { FEATURE_FLAGS } from '../utils/featureFlags';

export interface PartnerShowcaseItem {
  id: string;
  merchantId: string;
  name: string;
  businessType: MerchantType;
  imageUrl?: string;
  address?: string;
  productCount: number;
}

interface WebsiteSectionsProps {
  totalProductsCount: number;
  merchantShopsCount: number;
  categories?: StoreCategory[];
  partners?: PartnerShowcaseItem[];
  onSelectPartner?: (partner: PartnerShowcaseItem) => void;
  onNavigate: (page: ActivePage) => void;
  onSelectCategory: (cat: CategoryId | 'all') => void;
  onOpenSupportSidebar: () => void;
}

const FAQ_ITEMS = [
  {
    q: 'ما هي طرق السداد المتاحة على موقع وتطبيق سند؟',
    a: 'يمكنك الاختيار بكل شفافية بين الدفع عند الاستلام (كاش)، أو إنستا باي والمحافظ الإلكترونية (فودافون كاش، أورنج، اتصالات، WE)، أو البطاقات البنكية (فيزا / ماستركارد / ميزة عبر Paymob)، بالإضافة إلى السداد عند المرتب أو التقسيط الميسر على 3 شهور لموظفي الشركات المتعاقدة — وجميع التعاملات تتم طبقاً لأحكام الشريعة الإسلامية.',
  },
  {
    q: 'كيف أشتري الفواكه والخضار واللحوم بالوزن المناسب؟',
    a: 'داخل بطاقة كل منتج من منتجات الفواكه والخضار واللحوم يمكنك اختيار الوزن المطلوب مباشرة (ربع كيلو، نصف كيلو، كيلو، أو 2 كيلو) وسيتحدث السعر النهائي فوراً قبل الإضافة للسلة.',
  },
  {
    q: 'هل يمكن لأصحاب المحلات والتجار عرض منتجاتهم على سند؟',
    a: 'نعم، اضغط على «انضم كتاجر» في القائمة العلوية وسجّل اسم المحل ورقم التليفون للتواصل. فور موافقة المالك تُفتح لك لوحة التاجر لإضافة منتجاتك وتحديد أسعارها ثم تسليمها لإدارة المشرفين.',
  },
  {
    q: 'هل يعمل الموقع على الكمبيوتر والموبايل معاً؟',
    a: 'نعم، موقع سند الإلكتروني متوافق بالكامل مع أجهزة الكمبيوتر والهواتف المحمولة، كما يمكنك تثبيته كتطبيق على شاشة هاتفك بضغطة واحدة لسرعة الدخول والتسوق.',
  },
];

export const WebsiteValueAndFaqSection = memo(function WebsiteValueAndFaqSection({
  totalProductsCount,
  merchantShopsCount,
  onNavigate,
}: Pick<WebsiteSectionsProps, 'totalProductsCount' | 'merchantShopsCount' | 'onNavigate'>) {
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [copiedUrl, setCopiedUrl] = useState(false);

  async function handleCopyWebsiteLink() {
    try {
      await navigator.clipboard.writeText(window.location.origin);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 2200);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  }

  return (
    <div className="space-y-8 pt-4">
      {/* 1. Core Website Value Propositions */}
      <section
        aria-label="مميزات موقع وتطبيق سند"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
      >
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2.5">
          <div className="w-10 h-10 rounded-lg bg-[#13202C] text-[#F59E0B] flex items-center justify-center">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <h3 className="font-display text-sm font-bold text-[#13202C]">
            طبقاً لأحكام الشريعة الإسلامية
          </h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            تعاملات واضحة وسعر نهائي معلن مسبقاً على كل منتج دون أي رسوم مفاجئة عند الدفع.
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2.5">
          <div className="w-10 h-10 rounded-lg bg-[#13202C] text-[#F59E0B] flex items-center justify-center">
            <CreditCard className="w-5 h-5" />
          </div>
          <h3 className="font-display text-sm font-bold text-[#13202C]">
            طرق دفع متنوعة وآمنة للجميع
          </h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            كاش عند الاستلام، إنستا باي والمحافظ الإلكترونية (فودافون / أورنج / اتصالات / WE)، فيزا وماستركارد وميزة (Paymob)، أو الدفع عند المرتب والتقسيط على 3 شهور لموظفي الشركات.
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2.5">
          <div className="w-10 h-10 rounded-lg bg-[#13202C] text-[#F59E0B] flex items-center justify-center">
            <Scale className="w-5 h-5" />
          </div>
          <h3 className="font-display text-sm font-bold text-[#13202C]">
            كتالوج ضخم وشراء بالوزن
          </h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            أكثر من <span className="font-mono-nums font-bold text-[#13202C]">{totalProductsCount}</span>{' '}
            منتجاً من السوبرماركت والعناية والأطفال مع اختيار الوزن الدقيق للخضار واللحوم.
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2.5">
          <div className="w-10 h-10 rounded-lg bg-[#13202C] text-[#F59E0B] flex items-center justify-center">
            <Truck className="w-5 h-5" />
          </div>
          <h3 className="font-display text-sm font-bold text-[#13202C]">
            توصيل مباشر لمقر العمل أو المنزل
          </h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            متابعة حية لحالة الطلب من المراجعة حتى التسليم مع فاتورة إلكترونية جاهزة للطباعة.
          </p>
        </div>
      </section>

      {/* 2. How Sanad Works (3 Simple Steps) */}
      <section
        aria-labelledby="heading-how-it-works"
        className="bg-white border border-slate-200 rounded-xl p-6 space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <h2
              id="heading-how-it-works"
              className="font-display text-xl font-bold text-[#13202C]"
            >
              كيف تتسوق من موقع سند في 3 خطوات؟
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              تجربة تسوق متكاملة بنفس السهولة على الموقع الإلكتروني وتطبيق الهاتف
            </p>
          </div>
          <button
            type="button"
            onClick={handleCopyWebsiteLink}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#13202C] bg-[#F8F9FA] border border-slate-200 rounded-lg hover:border-[#C86D24] transition-colors whitespace-nowrap self-start sm:self-auto cursor-pointer"
          >
            {copiedUrl ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                <span className="text-emerald-700">تم نسخ رابط الموقع</span>
              </>
            ) : (
              <>
                <Link2 className="w-3.5 h-3.5 text-[#C86D24]" />
                <span>نسخ رابط الموقع للمشاركة</span>
              </>
            )}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-[#F8F9FA] border border-slate-200/80 rounded-xl p-4 space-y-2">
            <div className="font-mono-nums text-xs font-extrabold text-[#C86D24]">الخطوة 01</div>
            <h3 className="font-display text-sm font-bold text-[#13202C]">
              اختر طريقة السداد وتصفّح الأقسام
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              حدد طريقة السداد المناسبة في أعلى الصفحة ليظهر لك السعر النهائي مباشرة، وأضف احتياجاتك للسلة.
            </p>
          </div>

          <div className="bg-[#F8F9FA] border border-slate-200/80 rounded-xl p-4 space-y-2">
            <div className="font-mono-nums text-xs font-extrabold text-[#C86D24]">الخطوة 02</div>
            <h3 className="font-display text-sm font-bold text-[#13202C]">
              أكمل بياناتك الوظيفية مرة واحدة
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              سجّل دخولك وأدخل اسم الشركة وعنوان التوصيل ورقم الهاتف، وستُحفظ بياناتك تلقائياً لطلباتك القادمة.
            </p>
          </div>

          <div className="bg-[#F8F9FA] border border-slate-200/80 rounded-xl p-4 space-y-2">
            <div className="font-mono-nums text-xs font-extrabold text-[#C86D24]">الخطوة 03</div>
            <h3 className="font-display text-sm font-bold text-[#13202C]">
              استلم طلبك وتابع كشف حسابك
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              تصل طلباتك إلى باب منزلك أو مقر عملك مع إمكانية إعادة الطلب بضغطة واحدة ومتابعة الأقساط.
            </p>
          </div>
        </div>
      </section>

      {/* 3. FAQ + Partner Merchant CTA Split */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 items-start">
        <section
          aria-labelledby="heading-faq"
          className="lg:col-span-3 bg-white border border-slate-200 rounded-xl overflow-hidden"
        >
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 id="heading-faq" className="font-display text-lg font-bold text-[#13202C]">
              الأسئلة الشائعة حول موقع سند
            </h2>
          </div>
          <div className="divide-y divide-slate-100">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaqIdx === idx;
              return (
                <div key={item.q}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                    className="w-full px-5 py-4 text-right flex items-center justify-between gap-3 hover:bg-slate-50/80 transition-colors cursor-pointer"
                  >
                    <span className="font-semibold text-xs sm:text-sm text-[#13202C]">
                      {item.q}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-slate-500 shrink-0 transition-transform duration-150 ${
                        isOpen ? 'rotate-180 text-[#C86D24]' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-4 text-xs text-slate-600 leading-relaxed">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        <section className="lg:col-span-2 bg-[#13202C] text-white rounded-xl p-6 space-y-4">
          <div className="w-11 h-11 rounded-xl bg-white/10 text-[#F59E0B] flex items-center justify-center">
            <Store className="w-5 h-5" />
          </div>
          <div className="space-y-2">
            <h2 className="font-display text-lg font-bold">
              هل لديك محل أو نشاط تجاري؟ انضم لشبكة تجار سند
            </h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              اعرض منتجات محلك لآلاف الموظفين في الشركات المتعاقدة مع شركة سند، مع لوحة تحكم مخصصة
              لإضافة منتجاتك وتحديد أسعارها وتسوية شهرية واضحة.
              {merchantShopsCount > 0 && (
                <>
                  {' '}
                  يوجد حالياً <strong className="text-[#F59E0B]">{merchantShopsCount}</strong> متجر
                  مشارك على المنصة.
                </>
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => {
                onNavigate('merchant');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#C86D24] text-white text-xs font-bold rounded-lg hover:bg-[#AE5D1D] transition-colors cursor-pointer"
            >
              <Store className="w-4 h-4" />
              <span>سجّل محلك الآن كتاجر</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onNavigate('courier');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-white/15 text-[#FCD34D] text-xs font-bold rounded-lg hover:bg-[#C86D24] hover:text-white transition-colors cursor-pointer"
            >
              <Bike className="w-4 h-4" />
              <span>انضم كمندوب توصيل</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onNavigate('auth');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-white/10 text-white text-xs font-semibold rounded-lg hover:bg-white/20 transition-colors cursor-pointer"
            >
              <PackageCheck className="w-4 h-4" />
              <span>دخول الموظفين</span>
            </button>
          </div>
        </section>
      </div>
    </div>
  );
});

export const WebsiteFooter = memo(function WebsiteFooter({
  categories,
  onNavigate,
  onSelectCategory,
  onOpenSupportSidebar,
}: Omit<
  WebsiteSectionsProps,
  'totalProductsCount' | 'merchantShopsCount' | 'partners' | 'onSelectPartner'
>) {
  const footerCategories = categories && categories.length > 0 ? categories : STORE_CATEGORIES;

  return (
    <footer className="mt-10">
      <div className="bg-[#13202C] text-slate-200 rounded-2xl overflow-hidden">
      <div className="p-6 sm:p-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
        {/* Column 1: Brand Identity & PWA App Install */}
        <div className="space-y-3.5">
          <div className="flex items-center gap-2.5">
            <div className="h-12 w-24 rounded-xl bg-white sanad-light-surface px-2 py-1.5 overflow-hidden flex items-center justify-center shadow-xs shrink-0">
              <img
                src={SANAD_LOGO_URL}
                alt="شعار سند"
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain object-center"
              />
            </div>
            <span className="text-[11px] font-semibold text-slate-300">شركة سند</span>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">
            الموقع والتطبيق الرسمي لمنصة <strong className="text-white">سند</strong> التابعة لشركة
            سند للتوريدات والتجارة الإلكترونية (تأسست عام 2022) لتلبية احتياجات الموظفين
            والشركات طبقاً لأحكام الشريعة الإسلامية.
          </p>
          <div className="pt-1">
            <PWAInstallButton variant="sidebar" />
          </div>
        </div>

        {/* Column 2: Store Departments */}
        <div className="space-y-3">
          <h3 className="font-display text-sm font-bold text-white">أقسام المتجر</h3>
          <ul className="grid grid-cols-2 gap-x-3 gap-y-2 text-xs text-slate-300">
            {footerCategories.map((cat) => (
              <li key={cat.id}>
                <button
                  type="button"
                  onClick={() => {
                    onSelectCategory(cat.id);
                    onNavigate('store');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="hover:text-[#F59E0B] transition-colors text-start leading-snug cursor-pointer"
                >
                  {cat.nameAr}
                </button>
              </li>
            ))}
          </ul>
        </div>

        {/* Column 3: Quick Website Links */}
        <div className="space-y-3">
          <h3 className="font-display text-sm font-bold text-white">روابط سريعة</h3>
          <ul className="space-y-2 text-xs text-slate-300">
            <li>
              <button
                type="button"
                onClick={() => {
                  onSelectCategory('all');
                  onNavigate('store');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="hover:text-[#F59E0B] transition-colors cursor-pointer"
              >
                الصفحة الرئيسية للموقع
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => {
                  onNavigate('track');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="hover:text-[#F59E0B] transition-colors cursor-pointer"
              >
                تتبع الطلبات لحظياً
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => {
                  onNavigate('orders');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="hover:text-[#F59E0B] transition-colors cursor-pointer"
              >
                متابعة طلباتي وكشف الأقساط
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => {
                  onNavigate('wishlist');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="hover:text-[#F59E0B] transition-colors cursor-pointer"
              >
                المفضلة وقائمة الرغبات
              </button>
            </li>
            {FEATURE_FLAGS.sanadGameya && (
              <li>
                <button
                  type="button"
                  onClick={() => {
                    onNavigate('gameya');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="inline-flex items-center gap-1.5 hover:text-[#F59E0B] transition-colors cursor-pointer"
                >
                  <span>سند جمعية (1000 / 2000 ج.م)</span>
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-400/20 text-[#F59E0B]">
                    قريباً
                  </span>
                </button>
              </li>
            )}
            {FEATURE_FLAGS.sanadCash && (
              <li>
                <button
                  type="button"
                  onClick={() => {
                    onNavigate('sanad_cash');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="inline-flex items-center gap-1.5 hover:text-[#F59E0B] transition-colors cursor-pointer"
                >
                  <span>سند كاش (تحويل الرصيد لفودافون كاش)</span>
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-400/20 text-[#F59E0B]">
                    قريباً
                  </span>
                </button>
              </li>
            )}
            <li>
              <button
                type="button"
                onClick={() => {
                  onNavigate('merchant');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="hover:text-[#F59E0B] transition-colors cursor-pointer"
              >
                انضم كتاجر واعرض منتجاتك
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => {
                  onNavigate('courier');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="inline-flex items-center gap-1.5 hover:text-[#F59E0B] transition-colors cursor-pointer"
              >
                <Bike className="w-3.5 h-3.5 text-[#F59E0B]" />
                <span>انضم كمندوب توصيل في سند</span>
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => {
                  onNavigate('auth');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="hover:text-[#F59E0B] transition-colors cursor-pointer"
              >
                حساب العميل والبيانات الوظيفية
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => {
                  onNavigate('return_policy');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="hover:text-[#F59E0B] transition-colors cursor-pointer"
              >
                سياسة استرجاع واستبدال المنتجات
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => {
                  onNavigate('privacy');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="hover:text-[#F59E0B] transition-colors cursor-pointer"
              >
                سياسة الخصوصية وحذف الحساب
              </button>
            </li>
          </ul>
        </div>

        {/* Column 4: Company & Customer Service */}
        <div className="space-y-3">
          <h3 className="font-display text-sm font-bold text-white">خدمة العملاء والتواصل</h3>
          <div className="space-y-2 text-xs text-slate-300">
            <div className="flex items-start gap-2">
              <Building2 className="w-4 h-4 text-[#F59E0B] shrink-0 mt-0.5" />
              <span>شركة سند للتوريدات والتجارة الإلكترونية (تأسست 2022)</span>
            </div>
            <div className="flex items-start gap-2">
              <Headphones className="w-4 h-4 text-[#F59E0B] shrink-0 mt-0.5" />
              <span>دعم فوري عبر الدردشة السريعة والبريد الإلكتروني طوال أيام الأسبوع</span>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenSupportSidebar}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white/10 hover:bg-[#C86D24] text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
          >
            <Headphones className="w-3.5 h-3.5" />
            <span>تواصل مع خدمة العملاء</span>
          </button>
        </div>
      </div>

      {/* Accepted Store Payment Methods Strip */}
      <div className="px-6 sm:px-8 py-4 border-t border-white/10 bg-white/[0.03] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-bold text-slate-200 shrink-0">
          <CreditCard className="w-4 h-4 text-[#F59E0B] shrink-0" />
          <span>طرق الدفع المتاحة في المتجر الإلكتروني:</span>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-400/30 text-emerald-200">
            <CreditCard className="w-3.5 h-3.5 text-emerald-300" />
            <span>فيزا / ماستركارد / ميزة (Paymob)</span>
          </span>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-500/15 border border-indigo-400/30 text-indigo-200">
            <Smartphone className="w-3.5 h-3.5 text-indigo-300" />
            <span>إنستا باي (InstaPay)</span>
          </span>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-sky-500/15 border border-sky-400/30 text-sky-200">
            <Wallet className="w-3.5 h-3.5 text-sky-300" />
            <span>محافظ إلكترونية (فودافون · أورنج · اتصالات · WE)</span>
          </span>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-400/30 text-amber-200">
            <Truck className="w-3.5 h-3.5 text-[#F59E0B]" />
            <span>الدفع عند الاستلام (كاش)</span>
          </span>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/10 border border-white/15 text-slate-200">
            <Building2 className="w-3.5 h-3.5 text-slate-300" />
            <span>عند المرتب / تقسيط 3 شهور</span>
          </span>
        </div>
      </div>

      {/* Bottom Legal Bar */}
      <div className="px-6 sm:px-8 py-4 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-slate-400">
        <div>شركة سند للتوريدات والتجارة الإلكترونية · مرسى مطروح</div>
        <div className="font-semibold text-[#F59E0B]">طبقاً لأحكام الشريعة الإسلامية</div>
      </div>
      </div>
    </footer>
  );
});
