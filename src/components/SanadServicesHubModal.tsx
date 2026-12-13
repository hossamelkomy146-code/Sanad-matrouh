import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  Banknote,
  Bike,
  Boxes,
  Building2,
  Car,
  CarFront,
  ChevronLeft,
  Droplets,
  Gift,
  HeartPulse,
  SearchCheck,
  Shirt,
  Sparkles,
  Stethoscope,
  Store,
  Truck,
  UserPlus,
  Users,
  VolumeX,
  Wrench,
  X,
} from 'lucide-react';
import { ActivePage } from './StoreHeader';
import { FEATURE_FLAGS } from '../utils/featureFlags';
import { triggerHaptic } from '../utils/appExperience';

export const SANAD_PROMO_VIDEO_SRC = '/assets/aistudio/sanad_services_promo_lite.mp4';
export const SANAD_PROMO_VIDEO_POSTER = '/assets/aistudio/sanad_services_promo_poster.jpg';

interface SanadPromoVideoBannerProps {
  variant?: 'compact' | 'modal';
  onExploreServices?: () => void;
}

/**
 * Ultra-lightweight muted looping promo banner (392 KB faststart MP4 + 17 KB poster).
 * Automatically pauses when scrolled out of the viewport to keep scrolling silky smooth.
 */
export function SanadPromoVideoBanner({
  variant = 'compact',
  onExploreServices,
}: SanadPromoVideoBannerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [videoReady, setVideoReady] = useState(false);

  useEffect(() => {
    const videoEl = videoRef.current;
    const containerEl = containerRef.current;
    if (!videoEl || !containerEl) return;

    videoEl.muted = true;
    videoEl.defaultMuted = true;

    const tryPlay = () => {
      const p = videoEl.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {
          // Autoplay may be deferred on low-power mode; poster remains crisp
        });
      }
    };

    if (typeof IntersectionObserver === 'undefined') {
      tryPlay();
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const isVisible = entries.some((entry) => entry.isIntersecting);
        if (isVisible) {
          tryPlay();
        } else {
          videoEl.pause();
        }
      },
      { threshold: 0.2 }
    );

    observer.observe(containerEl);
    return () => {
      observer.disconnect();
      videoEl.pause();
    };
  }, []);

  const isModal = variant === 'modal';

  return (
    <div
      ref={containerRef}
      className={`relative overflow-hidden bg-[#0F1B26] border border-slate-200/80 shadow-sm ${
        isModal ? 'rounded-2xl' : 'rounded-2xl'
      }`}
    >
      <div
        className={`relative w-full overflow-hidden ${
          isModal ? 'aspect-[16/8.6] sm:aspect-[16/7.5]' : 'aspect-[16/8.2] sm:aspect-[21/7.2] max-h-[235px]'
        }`}
      >
        <video
          ref={videoRef}
          src={SANAD_PROMO_VIDEO_SRC}
          poster={SANAD_PROMO_VIDEO_POSTER}
          autoPlay
          muted
          loop
          playsInline
          preload={isModal ? 'auto' : 'metadata'}
          disablePictureInPicture
          onLoadedData={() => setVideoReady(true)}
          className={`w-full h-full object-cover transition-opacity duration-300 ${
            videoReady ? 'opacity-100' : 'opacity-95'
          }`}
        />

        {/* Subtle editorial scrim for crisp readability */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0F1B26]/85 via-[#0F1B26]/15 to-transparent"
        />

        {/* Silent playback subtle badge */}
        <div className="pointer-events-none absolute top-2.5 left-2.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-black/45 backdrop-blur-xs text-[10px] font-bold text-white/90">
          <VolumeX className="w-3 h-3 text-amber-300" />
          <span>عرض ترويجي صامت</span>
        </div>

        {/* Bottom bar */}
        <div className="absolute inset-x-0 bottom-0 p-3 sm:p-4 flex items-end justify-between gap-3">
          <div className="min-w-0 text-right">
            <div className="font-display text-sm sm:text-base font-extrabold text-white leading-tight drop-shadow-xs">
              جميع خدمات سند في مكان واحد — مرسى مطروح
            </div>
            <p className="text-[11px] sm:text-xs text-slate-200/95 truncate mt-0.5">
              تسوق، مشاوير، عيادة مجانية، علاج منزلي، شقق، تنظيف، صنايعي والمزيد
            </p>
          </div>
          {!isModal && onExploreServices && (
            <button
              type="button"
              onClick={() => {
                triggerHaptic('medium');
                onExploreServices();
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#C86D24] hover:bg-[#B45F1D] active:scale-95 text-white text-xs font-extrabold shadow-md transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-200" />
              <span>كل الخدمات</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

interface ServiceItemConfig {
  page: ActivePage;
  title: string;
  subtitle: string;
  badge?: string;
  badgeTone?: 'free' | 'amber' | 'teal' | 'sky';
  icon: typeof Store;
  iconBg: string;
  iconColor: string;
}

const SERVICE_GROUPS: Array<{ id: string; title: string; items: ServiceItemConfig[] }> = [
  {
    id: 'medical_home',
    title: 'الخدمات الطبية والمنزلية والعقارات',
    items: [
      {
        page: 'sanad_clinic',
        title: 'سند عيادة',
        subtitle: 'حجز دكاترة وعيادات مطروح',
        badge: 'مجانية',
        badgeTone: 'free',
        icon: Stethoscope,
        iconBg: 'bg-teal-50 border-teal-200',
        iconColor: 'text-teal-700',
      },
      {
        page: 'sanad_home_care',
        title: 'سند العلاج المنزلي',
        subtitle: 'ممرض أو ممرضة للمنزل',
        icon: HeartPulse,
        iconBg: 'bg-rose-50 border-rose-200',
        iconColor: 'text-rose-700',
      },
      {
        page: 'sanad_cleaning',
        title: 'سند تنظيف منازل وشقق',
        subtitle: 'تجهيز بين النزلاء وتنظيف عميق',
        icon: Sparkles,
        iconBg: 'bg-cyan-50 border-cyan-200',
        iconColor: 'text-cyan-700',
      },
      {
        page: 'sanad_laundry',
        title: 'سند دراي كلين وسجاد',
        subtitle: 'غسيل سجاد وملابس باستلام وإرجاع للمنزل',
        badge: 'جديد',
        badgeTone: 'sky',
        icon: Shirt,
        iconBg: 'bg-indigo-50 border-indigo-200',
        iconColor: 'text-indigo-700',
      },
      {
        page: 'sanad_apartments',
        title: 'سند شقق مصيفية وسنوية',
        subtitle: 'إيجار يومي وشهري وسنوي موثّق',
        icon: Building2,
        iconBg: 'bg-sky-50 border-sky-200',
        iconColor: 'text-sky-700',
      },
      {
        page: 'sanad_craftsman',
        title: 'سند صنايعي',
        subtitle: 'سباك، كهربائي، نقاش، تكييف',
        icon: Wrench,
        iconBg: 'bg-amber-50 border-amber-200',
        iconColor: 'text-amber-700',
      },
      {
        page: 'sanad_water',
        title: 'سند عربيات مياه',
        subtitle: 'توصيل 5 / 10 / 20 / 25 طن',
        badge: 'فوري',
        badgeTone: 'sky',
        icon: Droplets,
        iconBg: 'bg-blue-50 border-blue-200',
        iconColor: 'text-blue-700',
      },
    ],
  },
  {
    id: 'mobility_logistics',
    title: 'المشاوير والتوصيل والإنقاذ ونقل العفش',
    items: [
      {
        page: 'sanad_delivery',
        title: 'سند وصلي طلب',
        subtitle: 'دليفري خاص لأي مشوار أو غرض',
        icon: Bike,
        iconBg: 'bg-orange-50 border-orange-200',
        iconColor: 'text-[#C86D24]',
      },
      {
        page: 'sanad_car',
        title: 'سند كار',
        subtitle: 'مشاوير مطروح وسفر المحافظات',
        icon: Car,
        iconBg: 'bg-indigo-50 border-indigo-200',
        iconColor: 'text-indigo-700',
      },
      {
        page: 'sanad_roadside',
        title: 'سند إنقاذ طريق',
        subtitle: 'أوناش وطوارئ سيارات 24 ساعة',
        badge: 'طوارئ',
        badgeTone: 'amber',
        icon: Truck,
        iconBg: 'bg-red-50 border-red-200',
        iconColor: 'text-red-700',
      },
      {
        page: 'sanad_moving',
        title: 'سند نقل عفش وفك وتركيب',
        subtitle: 'سيارات مغلقة وونش رفع ونجارين',
        icon: Boxes,
        iconBg: 'bg-stone-100 border-stone-200',
        iconColor: 'text-stone-700',
      },
      {
        page: 'sanad_car_sales',
        title: 'سند بيع عربيتك',
        subtitle: 'سوق السيارات المستعملة بوساطة آمنة',
        icon: CarFront,
        iconBg: 'bg-slate-100 border-slate-200',
        iconColor: 'text-slate-800',
      },
    ],
  },
  {
    id: 'store_community',
    title: 'المتجر والمناسبات والخدمات المجتمعية',
    items: [
      {
        page: 'store',
        title: 'متجر سند الرئيسي',
        subtitle: 'بقالة، مطاعم، صيدلية ومنتجات يومية',
        icon: Store,
        iconBg: 'bg-amber-50 border-amber-200',
        iconColor: 'text-[#C86D24]',
      },
      {
        page: 'sanad_occasions',
        title: 'سند مناسبات والسبوع',
        subtitle: 'تورت، هدايا، زهور وعلب سبوع',
        icon: Gift,
        iconBg: 'bg-pink-50 border-pink-200',
        iconColor: 'text-pink-700',
      },
      {
        page: 'sanad_lost_found',
        title: 'سند مفقودات ومعثورات',
        subtitle: 'إعلانات المفقودات والأمانات بمطروح',
        badge: 'مجانية',
        badgeTone: 'free',
        icon: SearchCheck,
        iconBg: 'bg-emerald-50 border-emerald-200',
        iconColor: 'text-emerald-700',
      },
      ...(FEATURE_FLAGS.sanadGameya
        ? [
            {
              page: 'gameya' as ActivePage,
              title: 'سند جمعية',
              subtitle: 'نظام الجمعيات الشهرية الموثّق',
              icon: Users,
              iconBg: 'bg-violet-50 border-violet-200',
              iconColor: 'text-violet-700',
            },
          ]
        : []),
      ...(FEATURE_FLAGS.sanadCash
        ? [
            {
              page: 'sanad_cash' as ActivePage,
              title: 'سند كاش',
              subtitle: 'خدمات مالية رقمية (قريباً)',
              icon: Banknote,
              iconBg: 'bg-emerald-50 border-emerald-200',
              iconColor: 'text-emerald-700',
            },
          ]
        : []),
    ],
  },
];

interface AnimatedServiceCardProps {
  item: ServiceItemConfig;
  isActive: boolean;
  staggerIndex: number;
  revealMode: 'mount' | 'inView';
  compact?: boolean;
  onClick: () => void;
}

function AnimatedServiceCard({
  item,
  isActive,
  staggerIndex,
  revealMode,
  compact = false,
  onClick,
}: AnimatedServiceCardProps) {
  const Icon = item.icon;
  const [hovered, setHovered] = useState(false);
  const [pressed, setPressed] = useState(false);

  const badgeClasses =
    item.badgeTone === 'free'
      ? 'bg-emerald-600 text-white'
      : item.badgeTone === 'sky'
        ? 'bg-sky-600 text-white'
        : 'bg-[#C86D24] text-white';

  const revealDelay = Math.min(0.32, (staggerIndex % 8) * 0.04);

  return (
    <motion.button
      type="button"
      initial={{ opacity: 0, y: 18, scale: 0.95 }}
      animate={revealMode === 'mount' ? { opacity: 1, y: 0, scale: 1 } : undefined}
      whileInView={revealMode === 'inView' ? { opacity: 1, y: 0, scale: 1 } : undefined}
      viewport={revealMode === 'inView' ? { once: true, amount: 0.12 } : undefined}
      transition={{
        type: 'spring',
        stiffness: 340,
        damping: 26,
        delay: revealDelay,
      }}
      whileHover={{ y: -5, scale: 1.02 }}
      whileTap={{ scale: 0.96 }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => {
        setHovered(false);
        setPressed(false);
      }}
      onFocus={() => setHovered(true)}
      onBlur={() => {
        setHovered(false);
        setPressed(false);
      }}
      onPointerDown={() => setPressed(true)}
      onPointerUp={() => setPressed(false)}
      onPointerCancel={() => setPressed(false)}
      onClick={onClick}
      className={`group relative overflow-hidden text-right rounded-2xl border flex flex-col justify-between transition-colors duration-200 cursor-pointer will-change-transform ${
        compact ? 'p-3 gap-2.5 min-h-[106px]' : 'p-3.5 gap-3 min-h-[116px]'
      } ${
        isActive
          ? 'bg-[#13202C] text-white border-[#13202C] shadow-md ring-2 ring-amber-400/50'
          : 'bg-white hover:bg-amber-50/45 text-[#13202C] border-slate-200/90 hover:border-[#C86D24]/75 hover:shadow-[0_12px_24px_-12px_rgba(19,32,44,0.22)]'
      }`}
    >
      {/* Subtle hover shimmer glint */}
      <span aria-hidden="true" className="sanad-product-glint" />

      <div className="relative z-10 flex items-start justify-between gap-2">
        {/* Animated Service Icon Container */}
        <div className="relative shrink-0">
          {/* Dynamic expanding halo glow on hover/press */}
          <motion.span
            aria-hidden="true"
            animate={{
              scale: pressed ? 1.38 : hovered ? 1.26 : 0.82,
              opacity: pressed ? 0.55 : hovered ? 0.35 : 0,
            }}
            transition={{ type: 'spring', stiffness: 320, damping: 20 }}
            className={`pointer-events-none absolute inset-0 rounded-xl blur-[6px] ${
              isActive ? 'bg-amber-400' : 'bg-[#C86D24]/70'
            }`}
          />

          <motion.div
            animate={{
              scale: pressed ? 0.88 : hovered ? 1.15 : 1,
              y: pressed ? 1 : hovered ? -3 : 0,
              rotate: pressed ? -10 : hovered ? [0, -12, 10, -4, 0] : 0,
            }}
            transition={
              hovered && !pressed
                ? { duration: 0.52, ease: [0.22, 1, 0.36, 1] }
                : { type: 'spring', stiffness: 420, damping: 20 }
            }
            className={`relative w-11 h-11 rounded-xl border flex items-center justify-center shadow-xs transition-shadow ${
              hovered ? 'shadow-md' : ''
            } ${
              isActive
                ? 'bg-white/15 border-white/25 text-[#F59E0B]'
                : `${item.iconBg} ${item.iconColor}`
            }`}
          >
            <motion.span
              animate={{
                scale: pressed ? 1.16 : hovered ? 1.12 : 1,
              }}
              transition={{ type: 'spring', stiffness: 440, damping: 18 }}
              style={{ animationDelay: `${(staggerIndex * 0.28) % 2.4}s` }}
              className="sanad-service-icon-idle inline-flex items-center justify-center"
            >
              <Icon className="w-5 h-5" />
            </motion.span>
          </motion.div>
        </div>

        {item.badge ? (
          <motion.span
            animate={hovered ? { scale: 1.06, y: -1 } : { scale: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 400, damping: 22 }}
            className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold leading-tight shadow-2xs ${badgeClasses}`}
          >
            {item.badge}
          </motion.span>
        ) : (
          <motion.span
            animate={{ x: hovered ? -3 : 0 }}
            transition={{ type: 'spring', stiffness: 380, damping: 22 }}
            className="mt-1 inline-flex"
          >
            <ChevronLeft
              className={`w-4 h-4 transition-colors ${
                isActive ? 'text-amber-300' : 'text-slate-300 group-hover:text-[#C86D24]'
              }`}
            />
          </motion.span>
        )}
      </div>

      <div className="relative z-10 space-y-0.5">
        <div
          className={`font-display ${
            compact ? 'text-xs sm:text-[13px]' : 'text-xs sm:text-sm'
          } font-extrabold leading-snug transition-colors ${
            isActive ? 'text-white' : 'text-[#13202C] group-hover:text-[#9A4E12]'
          }`}
        >
          {item.title}
        </div>
        <div
          className={`text-[11px] leading-snug line-clamp-2 ${
            isActive ? 'text-slate-300' : 'text-slate-500'
          }`}
        >
          {item.subtitle}
        </div>
      </div>
    </motion.button>
  );
}

interface SanadServicesHubModalProps {
  open: boolean;
  activePage: ActivePage;
  onClose: () => void;
  onSelectService: (page: ActivePage) => void;
}

export function SanadServicesHubModal({
  open,
  activePage,
  onClose,
  onSelectService,
}: SanadServicesHubModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div
          dir="rtl"
          role="dialog"
          aria-modal="true"
          aria-label="دليل جميع خدمات سند"
          className="fixed inset-0 z-50 flex items-end md:items-center justify-center"
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#0F1B26]/65 backdrop-blur-[2px]"
            aria-hidden="true"
          />

          {/* Animated Bottom Sheet on Mobile / Centered Panel on Desktop */}
          <motion.div
            initial={{ y: '100%', opacity: 0.6, scale: 0.98 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: '100%', opacity: 0.4, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 360, damping: 32, mass: 0.85 }}
            className="relative z-10 w-full md:max-w-3xl max-h-[90dvh] bg-white rounded-t-3xl md:rounded-3xl shadow-2xl border border-slate-200/80 flex flex-col overflow-hidden"
          >
            {/* Mobile Drag Handle */}
            <div className="md:hidden pt-2.5 pb-1 flex justify-center shrink-0">
              <div className="w-11 h-1.5 rounded-full bg-slate-300" />
            </div>

            {/* Header */}
            <div className="px-4 sm:px-6 py-3 border-b border-slate-100 flex items-center justify-between gap-3 shrink-0 bg-gradient-to-l from-amber-50/70 via-white to-white">
              <div className="flex items-center gap-2.5 min-w-0">
                <motion.div
                  initial={{ rotate: -18, scale: 0.85 }}
                  animate={{ rotate: 0, scale: 1 }}
                  transition={{ type: 'spring', stiffness: 400, damping: 20, delay: 0.06 }}
                  className="w-10 h-10 rounded-2xl bg-[#13202C] text-[#F59E0B] flex items-center justify-center shadow-sm shrink-0"
                >
                  <Sparkles className="w-5 h-5 sanad-service-icon-idle" />
                </motion.div>
                <div className="min-w-0">
                  <h2 className="font-display text-base sm:text-lg font-extrabold text-[#13202C] truncate">
                    جميع خدمات سند
                  </h2>
                  <p className="text-[11px] sm:text-xs text-slate-500 truncate">
                    اختر الخدمة التي تحتاجها في مرسى مطروح بضغطة واحدة
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="إغلاق قائمة الخدمات"
                className="w-10 h-10 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 space-y-5 pb-8">
              {/* Lightweight Muted Promo Video Banner */}
              <SanadPromoVideoBanner variant="modal" />

              {/* All Sanad Services Grouped with Staggered Spring Reveal & Animated Icons */}
              {SERVICE_GROUPS.map((group, groupIdx) => (
                <div key={group.id} className="space-y-2.5">
                  <div className="flex items-center justify-between px-0.5">
                    <h3 className="font-display text-xs sm:text-sm font-extrabold text-[#13202C]">
                      {group.title}
                    </h3>
                    <span className="text-[11px] font-bold text-slate-400 font-mono-nums">
                      {group.items.length} خدمات
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {group.items.map((item, idx) => (
                      <AnimatedServiceCard
                        key={item.page}
                        item={item}
                        isActive={activePage === item.page}
                        staggerIndex={groupIdx * 4 + idx}
                        revealMode="mount"
                        compact
                        onClick={() => {
                          triggerHaptic('medium');
                          onClose();
                          onSelectService(item.page);
                        }}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

interface SanadServicesPageProps {
  activePage: ActivePage;
  onSelectService: (page: ActivePage) => void;
  onBackToStore: () => void;
  onOpenCareers?: () => void;
}

/**
 * Dedicated Full-Page Sanad Services Hub:
 * Displays the Sanad Services promo video at the top and all categorized services underneath.
 */
export function SanadServicesPage({
  activePage,
  onSelectService,
  onBackToStore,
  onOpenCareers,
}: SanadServicesPageProps) {
  return (
    <div dir="rtl" className="space-y-6 pb-8">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-[#13202C] text-[#F59E0B] flex items-center justify-center shrink-0 shadow-xs">
            <Sparkles className="w-5 h-5 sanad-service-icon-idle" />
          </div>
          <div className="min-w-0">
            <h1 className="font-display text-lg sm:text-2xl font-extrabold text-[#13202C] truncate">
              خدمات سند الشاملة
            </h1>
            <p className="text-xs text-slate-500 truncate">
              اختر الخدمة التي تحتاجها في مرسى مطروح — التقديم متاح داخل كل خدمة
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            triggerHaptic('light');
            onBackToStore();
          }}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:border-[#C86D24] text-xs font-bold text-[#13202C] transition-colors cursor-pointer"
        >
          <ArrowRight className="w-4 h-4" />
          <span>العودة للتسوق</span>
        </button>
      </div>

      {/* Promo Video Banner at the top of the Services Page */}
      <SanadPromoVideoBanner variant="modal" />

      {/* Categorized Services Grid underneath */}
      <div className="space-y-6">
        {SERVICE_GROUPS.map((group, groupIdx) => (
          <section key={group.id} className="space-y-3">
            <div className="flex items-center justify-between px-0.5">
              <h2 className="font-display text-sm sm:text-base font-extrabold text-[#13202C]">
                {group.title}
              </h2>
              <span className="text-xs font-bold text-slate-400 font-mono-nums">
                {group.items.length} خدمات
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {group.items.map((item, idx) => (
                <AnimatedServiceCard
                  key={item.page}
                  item={item}
                  isActive={activePage === item.page}
                  staggerIndex={groupIdx * 4 + idx}
                  revealMode="inView"
                  onClick={() => {
                    triggerHaptic('medium');
                    onSelectService(item.page);
                  }}
                />
              ))}
            </div>
          </section>
        ))}
      </div>

      {/* Unified Join Sanad Team CTA */}
      {onOpenCareers && (
        <div className="rounded-2xl bg-[#13202C] text-white p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border border-slate-800">
          <div className="space-y-0.5">
            <div className="font-display text-sm sm:text-base font-extrabold">
              هل ترغب في الانضمام لفريق سند أو تقديم خدماتك؟
            </div>
            <div className="text-xs text-slate-300">
              يمكنك التقديم من داخل أي خدمة أعلاه أو عبر بوابة التوظيف والخدمات الموحدة.
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              triggerHaptic('medium');
              onOpenCareers();
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-xs font-extrabold transition-colors shrink-0 cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>انضم لفريق سند</span>
          </button>
        </div>
      )}
    </div>
  );
}

