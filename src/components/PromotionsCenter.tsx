import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Bell,
  BellRing,
  Building2,
  CheckCheck,
  CheckCircle2,
  ChevronLeft,
  Coins,
  Handshake,
  HeartPulse,
  Megaphone,
  MessageSquare,
  Package,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Store,
  Tag,
  Truck,
  UtensilsCrossed,
  X,
  XCircle,
} from 'lucide-react';
import { FEATURE_FLAGS } from '../utils/featureFlags';
import {
  EMPLOYEE_VERIFICATION_META,
  EmployeeVerification,
  GAMEYA_STATUS_META,
  GameyaSubscription,
  getCategoryName,
  Merchant,
  Order,
  ORDER_STATUS_META,
  PAYMENT_METHOD_LABELS,
  PromotionNotification,
  SanadNotification,
  SupportThread,
} from '../types';
import { formatRelativeNotificationTime } from '../utils/sanadNotifications';
import {
  GameyaStatusNotificationItem,
  isIOSDevice,
  isRunningAsInstalledPWA,
  OrderStatusNotificationItem,
  SavedWelcomeNotification,
  VerificationStatusNotificationItem,
} from '../utils/mobileNotifications';

interface PromoAnnouncementStripProps {
  promotions: PromotionNotification[];
  onSelectPromotion: (promo: PromotionNotification) => void;
}

/**
 * Slim, dismissible top commercial offer strip (<= 40px height).
 */
export function PromoAnnouncementStrip({
  promotions,
  onSelectPromotion,
}: PromoAnnouncementStripProps) {
  const [dismissed, setDismissed] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);

  useEffect(() => {
    if (promotions.length <= 1) return;
    const timer = window.setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % promotions.length);
    }, 5500);
    return () => window.clearInterval(timer);
  }, [promotions.length]);

  if (dismissed || promotions.length === 0) return null;

  const current = promotions[activeIdx % promotions.length];

  return (
    <div className="bg-[#13202C] text-white border-b border-white/10">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-9 flex items-center justify-between gap-3 text-xs">
        <button
          type="button"
          onClick={() => onSelectPromotion(current)}
          className="flex items-center gap-2 min-w-0 text-right hover:text-amber-200 transition-colors cursor-pointer"
        >
          <Megaphone className="w-3.5 h-3.5 text-[#C86D24] shrink-0" />
          <span className="font-semibold text-amber-300 whitespace-nowrap shrink-0">
            {current.discountLabel}
          </span>
          <span aria-hidden="true" className="text-slate-500 shrink-0">
            ·
          </span>
          <span className="truncate">{current.title}</span>
          <span className="hidden sm:inline-flex items-center gap-0.5 text-amber-300 font-semibold whitespace-nowrap shrink-0 mr-1">
            <span>تصفح العرض</span>
            <ChevronLeft className="w-3.5 h-3.5" />
          </span>
        </button>

        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="إخفاء شريط العروض"
          className="p-1 text-slate-400 hover:text-white transition-colors shrink-0 cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}

export interface AbandonedCartAlertInfo {
  itemCount: number;
  firstProductName: string;
  totalFormatted: string;
  durationLabel: string;
}

interface PromotionsDrawerProps {
  open: boolean;
  onClose: () => void;
  promotions: PromotionNotification[];
  readIds: string[];
  onMarkAllRead: () => void;
  onSelectPromotion: (promo: PromotionNotification) => void;
  browserAlertsEnabled: boolean;
  onEnableBrowserAlerts: () => Promise<void>;
  onSendTestAlert: () => Promise<void>;
  browserAlertsStatus: string | null;
  abandonedCartAlert?: AbandonedCartAlertInfo | null;
  onOpenAbandonedCart?: () => void;
  onDismissAbandonedCart?: () => void;
  welcomeNotification?: SavedWelcomeNotification | null;
  onDismissWelcomeNotification?: () => void;
  orderStatusAlerts?: OrderStatusNotificationItem[];
  onOpenOrderTrackingAlert?: (alertId?: string) => void;
  pendingGameyaRequests?: GameyaSubscription[];
  onApproveGameyaRequest?: (sub: GameyaSubscription) => Promise<void>;
  onRejectGameyaRequest?: (sub: GameyaSubscription) => Promise<void>;
  onOpenGameyaManage?: () => void;
  gameyaStatusAlerts?: GameyaStatusNotificationItem[];
  onOpenGameyaAlert?: (alertId?: string) => void;
  pendingVerificationRequests?: EmployeeVerification[];
  onOpenVerificationReview?: () => void;
  escalatedVerificationRequests?: EmployeeVerification[];
  onOpenOwnerEscalations?: () => void;
  verificationStatusAlerts?: VerificationStatusNotificationItem[];
  onOpenVerificationAlert?: (alertId?: string) => void;
  isSupervisor?: boolean;
  isSiteOwner?: boolean;
  pendingOrdersForSupervisor?: Order[];
  onOpenSupervisorOrders?: () => void;
  pendingMerchantRequests?: Merchant[];
  onOpenMerchantApprovals?: () => void;
  unreadSupportThreads?: SupportThread[];
  onOpenSupervisorSupport?: () => void;
  autoPromoEnabled?: boolean;
  autoPromoCountdownText?: string;
  onToggleAutoPromo?: (enabled: boolean) => void;
  onTriggerAutoPromoNow?: () => void;
  sanadNotifications?: SanadNotification[];
  onOpenSanadNotification?: (notif: SanadNotification) => void;
  onMarkAllSanadNotificationsRead?: () => void;
}

export function PromotionsDrawer({
  open,
  onClose,
  promotions,
  readIds,
  onMarkAllRead,
  onSelectPromotion,
  browserAlertsEnabled,
  onEnableBrowserAlerts,
  onSendTestAlert,
  browserAlertsStatus,
  abandonedCartAlert,
  onOpenAbandonedCart,
  onDismissAbandonedCart,
  welcomeNotification,
  onDismissWelcomeNotification,
  orderStatusAlerts = [],
  onOpenOrderTrackingAlert,
  pendingGameyaRequests = [],
  onApproveGameyaRequest,
  onRejectGameyaRequest,
  onOpenGameyaManage,
  gameyaStatusAlerts = [],
  onOpenGameyaAlert,
  pendingVerificationRequests = [],
  onOpenVerificationReview,
  escalatedVerificationRequests = [],
  onOpenOwnerEscalations,
  verificationStatusAlerts = [],
  onOpenVerificationAlert,
  isSupervisor = false,
  isSiteOwner = false,
  pendingOrdersForSupervisor = [],
  onOpenSupervisorOrders,
  pendingMerchantRequests = [],
  onOpenMerchantApprovals,
  unreadSupportThreads = [],
  onOpenSupervisorSupport,
  autoPromoEnabled = true,
  autoPromoCountdownText,
  onToggleAutoPromo,
  onTriggerAutoPromoNow,
  sanadNotifications = [],
  onOpenSanadNotification,
  onMarkAllSanadNotificationsRead,
}: PromotionsDrawerProps) {
  const [testingAlert, setTestingAlert] = useState(false);
  const [busyGameyaId, setBusyGameyaId] = useState<string | null>(null);
  const [activeFilter, setActiveFilter] = useState<'all' | 'services' | 'promos'>('all');

  if (!open) return null;

  const isIOSBrowserOnly = isIOSDevice() && !isRunningAsInstalledPWA();
  const isInstalledApp = isRunningAsInstalledPWA();

  const unreadSanadCount = sanadNotifications.filter((n) => !n.read).length;

  const totalLiveOpsCount =
    pendingOrdersForSupervisor.length +
    pendingVerificationRequests.length +
    escalatedVerificationRequests.length +
    pendingMerchantRequests.length +
    pendingGameyaRequests.length +
    unreadSupportThreads.length;

  const unreadCount =
    unreadSanadCount +
    promotions.filter((p) => !readIds.includes(p.id)).length +
    orderStatusAlerts.filter((a) => !a.read).length +
    gameyaStatusAlerts.filter((a) => !a.read).length +
    verificationStatusAlerts.filter((a) => !a.read).length +
    pendingGameyaRequests.length +
    pendingVerificationRequests.length +
    escalatedVerificationRequests.length +
    pendingOrdersForSupervisor.length +
    pendingMerchantRequests.length +
    unreadSupportThreads.length +
    (welcomeNotification && !welcomeNotification.read ? 1 : 0) +
    (abandonedCartAlert ? 1 : 0);

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-50"
      role="dialog"
      aria-modal="true"
      aria-label="الإشعارات التجارية والعروض"
    >
      <div
        className="fixed inset-0 bg-[#13202C]/55 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="fixed top-0 right-0 bottom-0 z-10 w-[92vw] max-w-md bg-white h-[100dvh] flex flex-col border-l border-slate-200 shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Bell className="w-5 h-5 text-[#C86D24]" />
            <div>
              <h2 className="font-display text-lg font-bold text-[#13202C]">
                مركز الإشعارات والتنبيهات
              </h2>
              <p className="text-[11px] text-slate-500">
                تحديثات حالة الطلبات، الترحيب، وأحدث العروض لعملاء سند
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق الإشعارات"
            className="p-2 text-slate-500 hover:text-[#13202C] rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-6 py-4 bg-[#F8F9FA] border-b border-slate-200 space-y-2.5">
          <div className="flex items-start gap-2.5 text-xs text-slate-600">
            <Smartphone className="w-4 h-4 text-[#C86D24] shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              {browserAlertsEnabled
                ? 'إشعارات الموبايل الخارجية مفعّلة افتراضياً وتعمل في الخلفية عبر التطبيق لتصلك العروض والطلبات على شاشة الهاتف حتى عند إغلاق التطبيق.'
                : isInstalledApp
                  ? 'أنت تستخدم تطبيق سند المثبّت — اضغط «سماح» لتصلك الإشعارات خارج التطبيق على شاشة موبايلك حتى لو كان مغلقاً.'
                  : 'التنبيهات مفعّلة افتراضياً — اسمح بإشعارات الموبايل وثبّت التطبيق لتصلك العروض وتحديثات الطلبات على شاشة هاتفك حتى عند إغلاق التطبيق.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onEnableBrowserAlerts}
                disabled={browserAlertsEnabled}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  browserAlertsEnabled
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 cursor-default'
                    : 'bg-[#13202C] text-white hover:bg-[#C86D24]'
                }`}
              >
                <BellRing className="w-3.5 h-3.5" />
                <span>
                  {browserAlertsEnabled
                    ? 'إشعارات الموبايل الخارجية مفعّلة ✓'
                    : 'تفعيل إشعارات الموبايل خارج التطبيق'}
                </span>
              </button>

              {browserAlertsEnabled && (
                <button
                  type="button"
                  disabled={testingAlert}
                  onClick={async () => {
                    setTestingAlert(true);
                    try {
                      await onSendTestAlert();
                    } finally {
                      setTestingAlert(false);
                    }
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-white border border-slate-200 text-[#13202C] hover:border-[#C86D24] hover:text-[#C86D24] transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Bell className="w-3.5 h-3.5 text-[#C86D24]" />
                  <span>{testingAlert ? 'جاري الإرسال...' : 'تجربة إشعار الآن'}</span>
                </button>
              )}
            </div>

            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  onMarkAllRead();
                  onMarkAllSanadNotificationsRead?.();
                }}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#C86D24] hover:underline whitespace-nowrap cursor-pointer"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span>تحديد الكل كمقروء</span>
              </button>
            )}
          </div>

          {/* Unified Notification Center Filter Tabs */}
          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-200/70">
            <button
              type="button"
              onClick={() => setActiveFilter('all')}
              className={`py-1.5 px-2 rounded-lg text-[11px] font-extrabold transition-colors cursor-pointer ${
                activeFilter === 'all'
                  ? 'bg-white text-[#13202C] shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              الكل
            </button>
            <button
              type="button"
              onClick={() => setActiveFilter('services')}
              className={`py-1.5 px-2 rounded-lg text-[11px] font-extrabold transition-colors cursor-pointer inline-flex items-center justify-center gap-1 ${
                activeFilter === 'services'
                  ? 'bg-white text-[#0369A1] shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span>تحديثات الخدمات</span>
              {unreadSanadCount > 0 && (
                <span className="font-mono-nums px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px] leading-none">
                  {unreadSanadCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setActiveFilter('promos')}
              className={`py-1.5 px-2 rounded-lg text-[11px] font-extrabold transition-colors cursor-pointer ${
                activeFilter === 'promos'
                  ? 'bg-white text-[#C86D24] shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              العروض والمتجر
            </button>
          </div>

          {isIOSBrowserOnly && !browserAlertsEnabled && (
            <p className="text-[11px] text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 leading-relaxed">
              لمستخدمي الآيفون: لتصلك إشعارات العروض على الموبايل، اضغط زر <strong>المشاركة</strong>{' '}
              ثم <strong>«إضافة إلى الشاشة الرئيسية»</strong> وافتح تطبيق سند من الشاشة الرئيسية.
            </p>
          )}

          {browserAlertsStatus && (
            <p className="text-[11px] text-slate-700 bg-white border border-slate-200 rounded-lg px-3 py-2 leading-relaxed">
              {browserAlertsStatus}
            </p>
          )}

          {/* Automatic 6-Hour Encouraging Promotional Alerts Control */}
          {onToggleAutoPromo && (
            <div className="bg-gradient-to-l from-amber-50 via-white to-orange-50/70 border border-amber-200 rounded-xl p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Sparkles className="w-4 h-4 text-[#C86D24] shrink-0" />
                  <span className="text-xs font-extrabold text-[#13202C] truncate">
                    تنبيهات العروض التلقائية كل 6 ساعات
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onToggleAutoPromo(!autoPromoEnabled)}
                  aria-pressed={autoPromoEnabled}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    autoPromoEnabled
                      ? 'bg-emerald-600 text-white border-emerald-600 hover:bg-emerald-700'
                      : 'bg-white text-slate-600 border-slate-300 hover:border-[#C86D24]'
                  }`}
                >
                  {autoPromoEnabled ? 'مفعّلة ✓' : 'متوقفة'}
                </button>
              </div>
              {autoPromoCountdownText && (
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  {autoPromoCountdownText}
                </p>
              )}
              {onTriggerAutoPromoNow && (
                <button
                  type="button"
                  onClick={onTriggerAutoPromoNow}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-[11px] font-bold transition-colors cursor-pointer"
                >
                  <Megaphone className="w-3.5 h-3.5" />
                  <span>عرض إشعار ترويجي تشجيعي الآن</span>
                </button>
              )}
            </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
          {/* Unified Real-Time Sanad Service Notifications (Apartments, Wanted, Home Care, Cleaning) */}
          {activeFilter !== 'promos' && sanadNotifications.length > 0 && (
            <div className="divide-y divide-slate-100 border-b border-slate-200">
              <div className="px-5 py-2.5 bg-sky-50/70 flex items-center justify-between gap-2">
                <span className="text-[11px] font-extrabold text-[#0369A1]">
                  تنبيهات خدمات سند اللحظية ({sanadNotifications.length})
                </span>
                {unreadSanadCount > 0 && (
                  <span className="text-[10px] font-bold text-rose-700 font-mono-nums">
                    {unreadSanadCount} غير مقروء
                  </span>
                )}
              </div>
              {sanadNotifications.slice(0, 30).map((notif) => {
                const catStyle =
                  notif.category === 'apartments'
                    ? {
                        label: 'سند شقق',
                        icon: <Building2 className="w-4 h-4" />,
                        boxClass: 'bg-sky-100 text-[#0369A1] border-sky-200',
                        labelClass: 'text-[#0369A1]',
                      }
                    : notif.category === 'wanted_apartment'
                      ? {
                          label: 'مطلوب للإيجار',
                          icon: <Handshake className="w-4 h-4" />,
                          boxClass: 'bg-amber-100 text-amber-800 border-amber-200',
                          labelClass: 'text-amber-800',
                        }
                      : notif.category === 'home_care'
                        ? {
                            label: 'العلاج المنزلي',
                            icon: <HeartPulse className="w-4 h-4" />,
                            boxClass: 'bg-emerald-100 text-emerald-700 border-emerald-200',
                            labelClass: 'text-emerald-700',
                          }
                        : notif.category === 'cleaning'
                          ? {
                              label: 'سند تنظيف',
                              icon: <Sparkles className="w-4 h-4" />,
                              boxClass: 'bg-teal-100 text-[#0F766E] border-teal-200',
                              labelClass: 'text-[#0F766E]',
                            }
                          : notif.category === 'mobile_accessories'
                            ? {
                                label: 'إكسسوارات المحمول',
                                icon: <Smartphone className="w-4 h-4" />,
                                boxClass: 'bg-amber-100 text-[#C86D24] border-amber-200',
                                labelClass: 'text-[#C86D24]',
                              }
                            : {
                                label: 'إشعار سند',
                                icon: <Bell className="w-4 h-4" />,
                                boxClass: 'bg-slate-100 text-slate-700 border-slate-200',
                                labelClass: 'text-slate-700',
                              };

                return (
                  <button
                    key={notif.id}
                    type="button"
                    onClick={() => {
                      onOpenSanadNotification?.(notif);
                      onClose();
                    }}
                    className={`w-full text-right p-4 transition-colors hover:bg-slate-50 cursor-pointer flex items-start gap-3 ${
                      notif.read ? 'bg-white' : 'bg-sky-50/45'
                    }`}
                  >
                    <div
                      className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 mt-0.5 ${catStyle.boxClass}`}
                    >
                      {catStyle.icon}
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className={`font-extrabold inline-flex items-center gap-1.5 ${catStyle.labelClass}`}>
                          {!notif.read && (
                            <span className="w-2 h-2 rounded-full bg-rose-500 inline-block shrink-0" />
                          )}
                          <span>{catStyle.label}</span>
                        </span>
                        <span className="text-slate-400 whitespace-nowrap">
                          {formatRelativeNotificationTime(notif.createdAt)}
                        </span>
                      </div>
                      <div className="font-display text-xs sm:text-sm font-extrabold text-[#13202C] leading-snug">
                        {notif.title}
                      </div>
                      <p className="text-xs text-slate-600 leading-relaxed">{notif.body}</p>
                      <div className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0369A1] pt-0.5">
                        <span>فتح التحديث الآن</span>
                        <ChevronLeft className="w-3.5 h-3.5" />
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {activeFilter === 'services' && sanadNotifications.length === 0 && (
            <div className="p-10 text-center space-y-2">
              <Bell className="w-8 h-8 mx-auto text-slate-300" />
              <div className="font-display text-sm font-bold text-[#13202C]">
                لا توجد إشعارات خدمات حتى الآن
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">
                ستصلك هنا فوراً تحديثات حجوزات الشقق، موافقات الملاك في «مطلوب للإيجار»، تعيين الممرضين، ووصول فرق التنظيف وصور استلام الشقق.
              </p>
            </div>
          )}

          {/* Live Operations Command Strip for Supervisors & Site Owner */}
          {activeFilter !== 'services' && isSupervisor && (
            <div className="p-4 bg-gradient-to-l from-amber-50/90 via-white to-sky-50/70 border-b border-amber-200/80 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="relative flex h-2.5 w-2.5">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
                  </span>
                  <h3 className="font-display text-xs font-extrabold text-[#13202C]">
                    {isSiteOwner
                      ? 'رادار العمليات الحية — صاحب الموقع'
                      : 'رادار العمليات الحية — المشرف'}
                  </h3>
                </div>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#13202C] text-white font-mono-nums">
                  {totalLiveOpsCount} عملية بانتظار المتابعة
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onOpenSupervisorOrders?.();
                    onClose();
                  }}
                  className={`flex items-center justify-between px-3 py-2 rounded-xl border text-right transition-colors cursor-pointer ${
                    pendingOrdersForSupervisor.length > 0
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-950 hover:bg-emerald-100'
                      : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold">
                    <Package className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>طلبات منتجات</span>
                  </span>
                  <span className="font-mono-nums text-xs font-extrabold px-1.5 py-0.5 rounded-md bg-white border border-slate-200 text-[#13202C]">
                    {pendingOrdersForSupervisor.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onOpenVerificationReview?.();
                    onClose();
                  }}
                  className={`flex items-center justify-between px-3 py-2 rounded-xl border text-right transition-colors cursor-pointer ${
                    pendingVerificationRequests.length > 0
                      ? 'bg-sky-50 border-sky-300 text-sky-950 hover:bg-sky-100'
                      : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold">
                    <ShieldCheck className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                    <span>توثيق حسابات</span>
                  </span>
                  <span className="font-mono-nums text-xs font-extrabold px-1.5 py-0.5 rounded-md bg-white border border-slate-200 text-[#13202C]">
                    {pendingVerificationRequests.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onOpenMerchantApprovals?.();
                    onClose();
                  }}
                  className={`flex items-center justify-between px-3 py-2 rounded-xl border text-right transition-colors cursor-pointer ${
                    pendingMerchantRequests.length > 0
                      ? 'bg-amber-50 border-amber-300 text-amber-950 hover:bg-amber-100'
                      : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold">
                    <Store className="w-3.5 h-3.5 text-[#C86D24] shrink-0" />
                    <span>تجار ومطاعم</span>
                  </span>
                  <span className="font-mono-nums text-xs font-extrabold px-1.5 py-0.5 rounded-md bg-white border border-slate-200 text-[#13202C]">
                    {pendingMerchantRequests.length}
                  </span>
                </button>

                {FEATURE_FLAGS.sanadGameya && (
                  <button
                    type="button"
                    onClick={() => {
                      onOpenGameyaManage?.();
                      onClose();
                    }}
                    className={`flex items-center justify-between px-3 py-2 rounded-xl border text-right transition-colors cursor-pointer ${
                      pendingGameyaRequests.length > 0
                        ? 'bg-violet-50 border-violet-300 text-violet-950 hover:bg-violet-100'
                        : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold">
                      <Coins className="w-3.5 h-3.5 text-violet-600 shrink-0" />
                      <span>سند جمعية</span>
                    </span>
                    <span className="font-mono-nums text-xs font-extrabold px-1.5 py-0.5 rounded-md bg-white border border-slate-200 text-[#13202C]">
                      {pendingGameyaRequests.length}
                    </span>
                  </button>
                )}

                {unreadSupportThreads.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      onOpenSupervisorSupport?.();
                      onClose();
                    }}
                    className="col-span-2 flex items-center justify-between px-3 py-2 rounded-xl border bg-rose-50 border-rose-300 text-rose-950 hover:bg-rose-100 text-right transition-colors cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold">
                      <MessageSquare className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                      <span>رسائل واستفسارات عملاء جديدة</span>
                    </span>
                    <span className="font-mono-nums text-xs font-extrabold px-1.5 py-0.5 rounded-md bg-white border border-rose-200 text-rose-800">
                      {unreadSupportThreads.length}
                    </span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Site Owner & Supervisors: Pending Customer Product/Meal Orders */}
          {pendingOrdersForSupervisor.length > 0 && (
            <div className="divide-y divide-emerald-200/80 border-b border-emerald-200">
              {pendingOrdersForSupervisor.slice(0, 8).map((ord) => {
                const firstProduct = ord.items[0]?.name ?? 'منتجات';
                const extraItems = ord.items.length > 1 ? ` + ${ord.items.length - 1} أصناف أخرى` : '';
                return (
                  <div
                    key={ord.id}
                    className="p-5 bg-gradient-to-l from-emerald-50/90 via-white to-teal-50/40 space-y-3"
                  >
                    <div className="flex items-start gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 border border-emerald-300 flex items-center justify-center shrink-0">
                        <Package className="w-4 h-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-bold text-emerald-800">
                            طلب منتج جديد بانتظار التأكيد
                          </span>
                          <span className="text-[10px] font-mono-nums font-bold px-2 py-0.5 rounded-md bg-white border border-emerald-200 text-emerald-900">
                            #{ord.orderNumber}
                          </span>
                        </div>
                        <div className="font-display text-sm font-bold text-[#13202C] mt-0.5">
                          {ord.customerName}
                        </div>
                        <div className="text-xs text-slate-600 mt-1 space-y-0.5">
                          <div>
                            الشركة: <strong className="text-[#13202C]">{ord.companyName}</strong>
                          </div>
                          <div className="truncate">
                            الطلب: <strong className="text-[#13202C]">{firstProduct}</strong>
                            {extraItems}
                          </div>
                          <div className="flex flex-wrap items-center gap-2 pt-0.5">
                            <span className="font-mono-nums font-extrabold text-emerald-800">
                              {Math.round(ord.finalTotal).toLocaleString('ar-EG')} ج.م
                            </span>
                            <span className="text-[11px] text-slate-500">
                              · {PAYMENT_METHOD_LABELS[ord.paymentMethod].label}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                    {onOpenSupervisorOrders && (
                      <button
                        type="button"
                        onClick={() => {
                          onOpenSupervisorOrders();
                          onClose();
                        }}
                        className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer"
                      >
                        <span>فتح وإدارة طلبات العملاء</span>
                        <ChevronLeft className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Site Owner & Supervisors: Pending Merchant / Restaurant / Cafe Account Requests */}
          {pendingMerchantRequests.length > 0 && (
            <div className="divide-y divide-amber-200/80 border-b border-amber-200">
              {pendingMerchantRequests.map((m) => {
                const isFood = m.merchantType === 'restaurant' || m.merchantType === 'cafe';
                const kindLabel =
                  m.merchantType === 'restaurant'
                    ? 'طلب انضمام مطعم جديد'
                    : m.merchantType === 'cafe'
                      ? 'طلب انضمام كافيه جديد'
                      : 'طلب اعتماد حساب تاجر جديد';
                return (
                  <div
                    key={m.id}
                    className="p-5 bg-gradient-to-l from-amber-50/90 via-white to-orange-50/40 space-y-3"
                  >
                    <div className="flex items-start gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-amber-100 text-[#C86D24] border border-amber-300 flex items-center justify-center shrink-0">
                        {isFood ? (
                          <UtensilsCrossed className="w-4 h-4" />
                        ) : (
                          <Store className="w-4 h-4" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-[11px] font-bold text-[#C86D24]">{kindLabel}</div>
                        <div className="font-display text-sm font-bold text-[#13202C] mt-0.5">
                          {m.shopName}
                        </div>
                        <div className="text-xs text-slate-600 mt-1 space-y-0.5">
                          <div>
                            المسؤول: <strong className="text-[#13202C]">{m.ownerName}</strong>
                          </div>
                          <div>
                            الهاتف:{' '}
                            <strong className="font-mono-nums" dir="ltr">
                              {m.phone}
                            </strong>
                          </div>
                        </div>
                      </div>
                    </div>
                    {onOpenMerchantApprovals && (
                      <button
                        type="button"
                        onClick={() => {
                          onOpenMerchantApprovals();
                          onClose();
                        }}
                        className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-[#C86D24] hover:bg-[#b55e1c] text-white text-xs font-bold rounded-xl transition-colors cursor-pointer"
                      >
                        <span>
                          {isSiteOwner ? 'مراجعة واعتماد الحساب' : 'عرض طلبات التجار والمطاعم'}
                        </span>
                        <ChevronLeft className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Site Owner & Supervisors: Unread Customer Support Messages */}
          {unreadSupportThreads.length > 0 && (
            <div className="divide-y divide-rose-200/70 border-b border-rose-200">
              {unreadSupportThreads.slice(0, 5).map((thread) => (
                <div
                  key={thread.id}
                  className="p-5 bg-gradient-to-l from-rose-50/80 via-white to-amber-50/30 space-y-3"
                >
                  <div className="flex items-start gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-rose-100 text-rose-700 border border-rose-200 flex items-center justify-center shrink-0">
                      <MessageSquare className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] font-bold text-rose-700">
                        رسالة جديدة من عميل بانتظار الرد
                      </div>
                      <div className="font-display text-sm font-bold text-[#13202C] mt-0.5">
                        {thread.customerName}
                      </div>
                      {thread.lastMessage && (
                        <p className="text-xs text-slate-600 mt-1 line-clamp-2">
                          {thread.lastMessage}
                        </p>
                      )}
                    </div>
                  </div>
                  {onOpenSupervisorSupport && (
                    <button
                      type="button"
                      onClick={() => {
                        onOpenSupervisorSupport();
                        onClose();
                      }}
                      className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-[#13202C] hover:bg-[#C86D24] text-white text-xs font-bold rounded-xl transition-colors cursor-pointer"
                    >
                      <span>فتح المحادثة والرد على العميل</span>
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Site Owner Exclusive: Escalated / Suspended Customer Cases from Supervisors */}
          {escalatedVerificationRequests.length > 0 && (
            <div className="divide-y divide-orange-200/80 border-b border-orange-300">
              {escalatedVerificationRequests.map((req) => (
                <div
                  key={req.id}
                  className="p-5 bg-gradient-to-l from-orange-50 via-white to-amber-50/50 space-y-3"
                >
                  <div className="flex items-start gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-orange-100 text-orange-700 border border-orange-300 flex items-center justify-center shrink-0">
                      <ShieldAlert className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] font-bold text-orange-800">
                        عملية عميل معلّقة محالة لصاحب الموقع للبتّ فيها
                      </div>
                      <div className="font-display text-sm font-bold text-[#13202C] mt-0.5">
                        {req.fullName}
                      </div>
                      <div className="text-xs text-slate-600 mt-1 space-y-0.5">
                        <div>
                          الشركة: <strong className="text-[#13202C]">{req.companyName}</strong>
                        </div>
                        {req.rejectionReason && (
                          <div className="text-orange-900">
                            السبب: <strong>{req.rejectionReason}</strong>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                  {onOpenOwnerEscalations && (
                    <button
                      type="button"
                      onClick={() => {
                        onOpenOwnerEscalations();
                        onClose();
                      }}
                      className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer"
                    >
                      <span>فتح لوحة صاحب الموقع للبتّ النهائي</span>
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Site Owner & Supervisors: Pending Employee Identity Verification Requests */}
          {pendingVerificationRequests.length > 0 && (
            <div className="divide-y divide-sky-200/70 border-b border-sky-200">
              {pendingVerificationRequests.map((req) => (
                <div
                  key={req.id}
                  className="p-5 bg-gradient-to-l from-sky-50 via-white to-amber-50/40 space-y-3"
                >
                  <div className="flex items-start gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-sky-100 text-sky-700 border border-sky-200 flex items-center justify-center shrink-0">
                      <ShieldCheck className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] font-bold text-sky-800">
                        طلب توثيق حساب موظف جديد
                      </div>
                      <div className="font-display text-sm font-bold text-[#13202C] mt-0.5">
                        {req.fullName}
                      </div>
                      <div className="text-xs text-slate-600 mt-1 space-y-0.5">
                        <div>
                          الشركة: <strong className="text-[#13202C]">{req.companyName}</strong>
                          {req.employeeCode && (
                            <>
                              {' '}
                              · كود <strong className="font-mono-nums">{req.employeeCode}</strong>
                            </>
                          )}
                        </div>
                        <div>
                          الهاتف:{' '}
                          <strong className="font-mono-nums" dir="ltr">
                            {req.phone}
                          </strong>
                        </div>
                      </div>
                    </div>
                  </div>
                  {onOpenVerificationReview && (
                    <button
                      type="button"
                      onClick={() => {
                        onOpenVerificationReview();
                        onClose();
                      }}
                      className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-[#13202C] hover:bg-[#C86D24] text-white text-xs font-bold rounded-xl transition-colors cursor-pointer"
                    >
                      <span>مراجعة الوجه والبطاقة والموافقة على الرصيد</span>
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Customer: Employee Verification Status Updates */}
          {verificationStatusAlerts.length > 0 && (
            <div className="divide-y divide-slate-100 border-b border-emerald-200/70">
              {verificationStatusAlerts.map((alert) => {
                const statusMeta = EMPLOYEE_VERIFICATION_META[alert.status];
                const timeLabel = new Date(alert.timestampMs).toLocaleString('ar-EG', {
                  month: 'short',
                  day: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                });
                return (
                  <div
                    key={alert.id}
                    className={`p-5 space-y-2.5 transition-colors ${
                      alert.read ? 'bg-white' : 'bg-emerald-50/50'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 border border-emerald-200 flex items-center justify-center shrink-0">
                        <ShieldCheck className="w-4 h-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="font-bold text-emerald-800">تحديث توثيق الحساب</span>
                          <span className="text-slate-400 whitespace-nowrap">
                            {!alert.read ? 'جديد · ' : ''}
                            {timeLabel}
                          </span>
                        </div>
                        <div className="mt-1">
                          <span
                            className={`text-[11px] font-bold px-2 py-0.5 rounded-md border ${
                              statusMeta
                                ? `${statusMeta.bgClass} ${statusMeta.textClass}`
                                : 'bg-slate-100 text-slate-700 border-slate-200'
                            }`}
                          >
                            {alert.statusLabel}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                          {alert.message}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onOpenVerificationAlert?.(alert.id);
                        onClose();
                      }}
                      className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-white hover:bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold rounded-xl transition-colors cursor-pointer"
                    >
                      <span>عرض حالة توثيق حسابي</span>
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {/* Site Owner & Supervisors: Pending Sanad Gameya Approval Requests */}
          {pendingGameyaRequests.length > 0 && (
            <div className="divide-y divide-amber-200/70 border-b border-amber-200">
              {pendingGameyaRequests.map((req) => {
                const isBusy = busyGameyaId === req.id;
                return (
                  <div
                    key={req.id}
                    className="p-5 bg-gradient-to-l from-amber-50 via-white to-emerald-50/50 space-y-3"
                  >
                    <div className="flex items-start gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-amber-100 text-[#B45309] border border-amber-200 flex items-center justify-center shrink-0">
                        <Coins className="w-4 h-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="font-bold text-[#B45309]">
                            طلب اشتراك جديد · سند جمعية
                          </span>
                          <span className="font-mono-nums text-slate-500">
                            #{req.subscriptionNumber}
                          </span>
                        </div>
                        <div className="font-display text-sm font-bold text-[#13202C] mt-0.5">
                          {req.fullName}{' '}
                          <span className="text-xs font-semibold text-slate-500">
                            ({req.companyName})
                          </span>
                        </div>
                        <div className="text-xs text-slate-600 mt-1 space-y-0.5 leading-relaxed">
                          <div>
                            السهم:{' '}
                            <strong className="text-[#13202C] font-mono-nums">
                              {req.shareAmount.toLocaleString('ar-EG')} ج.م
                            </strong>{' '}
                            (قبض{' '}
                            <strong className="text-emerald-700 font-mono-nums">
                              {req.totalPayout.toLocaleString('ar-EG')} ج.م
                            </strong>
                            )
                          </div>
                          <div>
                            ميعاد القبض: <strong className="text-[#13202C]">{req.payoutMonthLabel}</strong>{' '}
                            — يوم <strong className="font-mono-nums">{req.preferredPayoutDay}</strong>
                          </div>
                          <div>
                            فودافون كاش:{' '}
                            <strong className="font-mono-nums text-rose-700" dir="ltr">
                              {req.vodafoneCashNumber}
                            </strong>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {onApproveGameyaRequest && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={async () => {
                            setBusyGameyaId(req.id);
                            try {
                              await onApproveGameyaRequest(req);
                            } finally {
                              setBusyGameyaId(null);
                            }
                          }}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>{isBusy ? 'جاري الاعتماد...' : 'موافقة على الدخول'}</span>
                        </button>
                      )}
                      {onRejectGameyaRequest && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={async () => {
                            setBusyGameyaId(req.id);
                            try {
                              await onRejectGameyaRequest(req);
                            } finally {
                              setBusyGameyaId(null);
                            }
                          }}
                          className="inline-flex items-center justify-center gap-1 px-3 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold rounded-xl transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>رفض</span>
                        </button>
                      )}
                      {onOpenGameyaManage && (
                        <button
                          type="button"
                          onClick={() => {
                            onOpenGameyaManage();
                            onClose();
                          }}
                          className="inline-flex items-center justify-center gap-0.5 px-2.5 py-2 bg-white hover:bg-slate-50 border border-slate-200 text-[#13202C] text-xs font-semibold rounded-xl transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <span>التفاصيل</span>
                          <ChevronLeft className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Customer: Sanad Gameya Approval / Status Updates */}
          {gameyaStatusAlerts.length > 0 && (
            <div className="divide-y divide-slate-100 border-b border-emerald-200/70">
              {gameyaStatusAlerts.map((alert) => {
                const statusMeta = GAMEYA_STATUS_META[alert.status];
                const timeLabel = new Date(alert.timestampMs).toLocaleString('ar-EG', {
                  month: 'short',
                  day: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                });
                return (
                  <div
                    key={alert.id}
                    className={`p-5 space-y-2.5 transition-colors ${
                      alert.read ? 'bg-white' : 'bg-emerald-50/55'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 border border-emerald-200 flex items-center justify-center shrink-0">
                        <Coins className="w-4 h-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="font-bold text-emerald-800">
                            سند جمعية · #{alert.subscriptionNumber}
                          </span>
                          <span className="text-slate-400 whitespace-nowrap">
                            {!alert.read ? 'جديد · ' : ''}
                            {timeLabel}
                          </span>
                        </div>
                        <div className="mt-1">
                          <span
                            className={`text-[11px] font-bold px-2 py-0.5 rounded-md border ${
                              statusMeta
                                ? `${statusMeta.bgClass} ${statusMeta.textClass}`
                                : 'bg-slate-100 text-slate-700 border-slate-200'
                            }`}
                          >
                            {alert.statusLabel}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                          {alert.message}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onOpenGameyaAlert?.(alert.id);
                        onClose();
                      }}
                      className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-white hover:bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold rounded-xl transition-colors cursor-pointer"
                    >
                      <span>عرض اشتراكي في سند جمعية</span>
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {welcomeNotification && (
            <div
              className={`p-5 border-b border-amber-200/70 space-y-2 ${
                welcomeNotification.read
                  ? 'bg-amber-50/30'
                  : 'bg-gradient-to-l from-amber-50 via-orange-50/40 to-white'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-amber-100 text-[#C86D24] border border-amber-200 flex items-center justify-center shrink-0">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#C86D24]">
                      <span>أهلاً بك في متجر سند</span>
                      {!welcomeNotification.read && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>جديد</span>
                        </>
                      )}
                    </div>
                    <div className="font-display text-sm font-bold text-[#13202C] mt-0.5 leading-snug">
                      {welcomeNotification.message}
                    </div>
                    <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
                      سعداء بانضمامك إلينا — يمكنك التسوق الآن وتتبع جميع طلباتك بسهولة مع تنبيهات فورية على الموبايل.
                    </p>
                  </div>
                </div>
                {onDismissWelcomeNotification && (
                  <button
                    type="button"
                    onClick={onDismissWelcomeNotification}
                    aria-label="إغلاق رسالة الترحيب"
                    className="p-1 text-slate-400 hover:text-[#13202C] rounded cursor-pointer shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          )}

          {orderStatusAlerts.length > 0 && (
            <div className="divide-y divide-slate-100 border-b border-slate-200/80">
              {orderStatusAlerts.map((alert) => {
                const statusMeta = ORDER_STATUS_META[alert.status];
                const timeLabel = new Date(alert.timestampMs).toLocaleString('ar-EG', {
                  month: 'short',
                  day: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                });
                return (
                  <div
                    key={alert.id}
                    className={`p-5 space-y-2.5 transition-colors ${
                      alert.read ? 'bg-white' : 'bg-sky-50/55'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-sky-100 text-sky-700 border border-sky-200 flex items-center justify-center shrink-0">
                        <Truck className="w-4 h-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="font-bold text-sky-800">
                            تحديث حالة الطلب #{alert.orderNumber}
                          </span>
                          <span className="text-slate-400 whitespace-nowrap">
                            {!alert.read ? 'جديد · ' : ''}
                            {timeLabel}
                          </span>
                        </div>
                        <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                          <span
                            className={`text-[11px] font-bold px-2 py-0.5 rounded-md border ${
                              statusMeta
                                ? `${statusMeta.bgClass} ${statusMeta.textClass}`
                                : 'bg-slate-100 text-slate-700 border-slate-200'
                            }`}
                          >
                            {alert.statusLabel}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                          {alert.message}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        onOpenOrderTrackingAlert?.(alert.id);
                        onClose();
                      }}
                      className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-white hover:bg-sky-50 border border-sky-200 text-sky-900 text-xs font-bold rounded-xl transition-colors cursor-pointer"
                    >
                      <span>تتبع الطلب الآن</span>
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {abandonedCartAlert && (
            <div className="p-5 bg-amber-50/75 border-b border-amber-200/80 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-[#C86D24] text-white flex items-center justify-center shrink-0">
                    <ShoppingBag className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-amber-800 font-semibold">
                      <span>تذكير سلة التسوق</span>
                      <span aria-hidden="true">·</span>
                      <span>{abandonedCartAlert.durationLabel}</span>
                    </div>
                    <div className="font-display text-sm font-bold text-[#13202C] mt-0.5">
                      منتجاتك ما زالت بانتظارك في السلة!
                    </div>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                      لديك{' '}
                      <strong className="text-[#13202C] font-mono-nums">
                        {abandonedCartAlert.itemCount}
                      </strong>{' '}
                      {abandonedCartAlert.itemCount === 1 ? 'منتج' : 'منتجات'} (منها «
                      {abandonedCartAlert.firstProductName}») بإجمالي{' '}
                      <strong className="text-[#13202C] font-mono-nums">
                        {abandonedCartAlert.totalFormatted}
                      </strong>
                      . أكمل طلبك الآن بسهولة بخيارات السداد المرنة.
                    </p>
                  </div>
                </div>
                {onDismissAbandonedCart && (
                  <button
                    type="button"
                    onClick={onDismissAbandonedCart}
                    aria-label="تجاهل تذكير السلة"
                    className="p-1 text-slate-400 hover:text-[#13202C] rounded cursor-pointer shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAbandonedCart?.();
                }}
                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-xs font-bold rounded-xl transition-colors cursor-pointer"
              >
                <span>إكمال الشراء الآن</span>
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {activeFilter !== 'services' &&
          promotions.length === 0 &&
          sanadNotifications.length === 0 &&
          orderStatusAlerts.length === 0 &&
          pendingGameyaRequests.length === 0 &&
          gameyaStatusAlerts.length === 0 &&
          pendingVerificationRequests.length === 0 &&
          escalatedVerificationRequests.length === 0 &&
          verificationStatusAlerts.length === 0 &&
          !abandonedCartAlert &&
          !welcomeNotification ? (
            <div className="p-10 text-center space-y-2">
              <Tag className="w-8 h-8 mx-auto text-slate-300" />
              <div className="font-display text-base font-bold text-[#13202C]">
                لا توجد إشعارات حالياً
              </div>
              <p className="text-xs text-slate-500">
                ستظهر هنا تحديثات حالة طلباتك وأحدث العروض والخصومات فور صدورها.
              </p>
            </div>
          ) : activeFilter !== 'services' ? (
            promotions.map((promo) => {
              const isUnread = !readIds.includes(promo.id);
              const dateLabel =
                (promo.createdAt as { toDate?: () => Date })
                  ?.toDate?.()
                  ?.toLocaleDateString('ar-EG', {
                    month: 'short',
                    day: 'numeric',
                  }) ?? 'عرض نشط';

              return (
                <button
                  key={promo.id}
                  type="button"
                  onClick={() => {
                    onSelectPromotion(promo);
                    onClose();
                  }}
                  className={`w-full text-right p-5 transition-colors hover:bg-slate-50 cursor-pointer block ${
                    isUnread ? 'bg-amber-50/40' : 'bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] mb-1.5">
                    <div className="flex items-center gap-1.5 text-slate-500">
                      <span className="font-bold text-[#C86D24]">{promo.discountLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {promo.category === 'all'
                          ? 'جميع الأقسام'
                          : getCategoryName(promo.category)}
                      </span>
                    </div>
                    <span className="text-slate-400 whitespace-nowrap">
                      {isUnread ? 'جديد · ' : ''}
                      {dateLabel}
                    </span>
                  </div>

                  <div className="font-display text-sm font-bold text-[#13202C] leading-snug">
                    {promo.title}
                  </div>
                  <p className="mt-1 text-xs text-slate-600 leading-relaxed">{promo.message}</p>

                  <div className="mt-2.5 inline-flex items-center gap-1 text-xs font-semibold text-[#13202C]">
                    <span>{promo.productId ? 'معاينة المنتج المشمول بالعرض' : 'تصفح القسم الآن'}</span>
                    <ChevronLeft className="w-3.5 h-3.5 text-[#C86D24]" />
                  </div>
                </button>
              );
            })
          ) : null}
        </div>

        <div className="px-6 py-3.5 border-t border-slate-200 bg-[#F8F9FA] text-[11px] text-slate-500 text-center">
          كافة العروض متاحة بخيارات السداد عند الاستلام أو المرتب أو التقسيط على 3 شهور
        </div>
      </div>
    </div>
  );
}

interface LiveOfferToastProps {
  promotion: PromotionNotification | null;
  onDismiss: () => void;
  onOpenPromotion: (promo: PromotionNotification) => void;
}

export function LiveOfferToast({
  promotion,
  onDismiss,
  onOpenPromotion,
}: LiveOfferToastProps) {
  return (
    <AnimatePresence>
      {promotion && (
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 12 }}
          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          role="status"
          aria-live="polite"
          className="fixed bottom-24 md:bottom-5 left-4 right-4 sm:right-auto sm:left-5 z-40 max-w-sm sm:w-96 bg-[#13202C] text-white rounded-xl border border-amber-400/40 shadow-2xl p-4"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-[#C86D24] text-white flex items-center justify-center shrink-0 mt-0.5 shadow-xs">
                <Tag className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-bold text-amber-300">
                  {promotion.id.startsWith('auto-6h-')
                    ? `عرض سند التلقائي · ${promotion.discountLabel}`
                    : `إشعار عرض جديد · ${promotion.discountLabel}`}
                </div>
                <div className="font-display text-sm font-bold leading-snug mt-0.5">
                  {promotion.title}
                </div>
                <p className="text-xs text-slate-300 mt-1 line-clamp-2 leading-relaxed">
                  {promotion.message}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    onOpenPromotion(promotion);
                    onDismiss();
                  }}
                  className="mt-2.5 inline-flex items-center gap-1 text-xs font-bold text-amber-300 hover:text-amber-200 cursor-pointer"
                >
                  <span>عرض تفاصيل الخصم</span>
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={onDismiss}
              aria-label="إغلاق الإشعار"
              className="p-1 text-slate-400 hover:text-white cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

interface MobileAlertsOptInBannerProps {
  alertsEnabled: boolean;
  statusMessage: string | null;
  onEnableAlerts: () => Promise<void>;
}

const OPTIN_DISMISSED_KEY = 'sanad_mobile_alerts_banner_dismissed';

export function MobileAlertsOptInBanner({
  alertsEnabled,
  statusMessage,
  onEnableAlerts,
}: MobileAlertsOptInBannerProps) {
  const [dismissed, setDismissed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(OPTIN_DISMISSED_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [requesting, setRequesting] = useState(false);

  if (alertsEnabled || dismissed) return null;

  function handleDismiss() {
    setDismissed(true);
    try {
      window.localStorage.setItem(OPTIN_DISMISSED_KEY, '1');
    } catch {
      // Ignore storage errors
    }
  }

  async function handleEnable() {
    setRequesting(true);
    try {
      await onEnableAlerts();
    } finally {
      setRequesting(false);
    }
  }

  return (
    <section
      aria-label="تفعيل تنبيهات العروض على الموبايل"
      className="bg-gradient-to-l from-[#13202C] to-[#1E3142] text-white rounded-xl border border-slate-700/60 p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5"
    >
      <div className="flex items-start gap-3 min-w-0">
        <div className="w-10 h-10 rounded-xl bg-[#C86D24] text-white flex items-center justify-center shrink-0">
          <BellRing className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <h2 className="font-display text-sm font-bold text-white">
            استقبل العروض والخصومات كتنبيهات فورية على موبايلك
          </h2>
          <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">
            فعّل إشعارات تطبيق سند ليصلك كل خصم وعرض جديد مباشرة على شاشة الهاتف فور نزوله.
          </p>
          {statusMessage && (
            <p className="mt-1.5 text-[11px] font-semibold text-amber-300">{statusMessage}</p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
        <button
          type="button"
          disabled={requesting}
          onClick={handleEnable}
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-xs font-bold rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
        >
          <Smartphone className="w-3.5 h-3.5" />
          <span>{requesting ? 'جاري التفعيل...' : 'تفعيل تنبيهات الموبايل'}</span>
        </button>
        <button
          type="button"
          onClick={handleDismiss}
          aria-label="إخفاء شريط تفعيل التنبيهات"
          className="p-2 text-slate-400 hover:text-white rounded-lg cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </section>
  );
}
