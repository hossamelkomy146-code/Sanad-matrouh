import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Banknote,
  Bell,
  Bike,
  Boxes,
  Building2,
  Car,
  CarFront,
  ChevronDown,
  Coins,
  Crown,
  Droplets,
  Gift,
  Headphones,
  Heart,
  HeartPulse,
  KeyRound,
  Landmark,
  LayoutGrid,
  LogOut,
  Megaphone,
  Menu,
  Moon,
  ShieldCheck,
  Shirt,
  ShoppingBag,
  Sparkles,
  Stethoscope,
  Store,
  Sun,
  Truck,
  User,
  UserCheck,
  Wrench,
} from 'lucide-react';
import { CategoryId, StoreCategory, UserProfile } from '../types';
import { triggerHaptic } from '../utils/appExperience';
import { PWAInstallButton } from './PWAInstallButton';
import { LanguageToggleButton } from './LanguageToggleButton';
import { ThemeColorPicker } from './ThemeColorPicker';
import { useLanguage } from '../i18n/LanguageContext';
import { CATEGORY_EN_MAP } from '../i18n/arToEnDictionary';
import { SANAD_LOGO_URL } from '../data/catalogData';
import { FEATURE_FLAGS } from '../utils/featureFlags';

export type ActivePage =
  | 'store'
  | 'services_hub'
  | 'loyalty'
  | 'wishlist'
  | 'track'
  | 'orders'
  | 'group_order'
  | 'gameya'
  | 'sanad_cash'
  | 'sanad_clinic'
  | 'sanad_delivery'
  | 'sanad_car'
  | 'sanad_roadside'
  | 'sanad_craftsman'
  | 'sanad_occasions'
  | 'sanad_moving'
  | 'sanad_water'
  | 'sanad_car_sales'
  | 'sanad_lost_found'
  | 'sanad_apartments'
  | 'sanad_home_care'
  | 'sanad_cleaning'
  | 'sanad_laundry'
  | 'merchant'
  | 'courier'
  | 'hr'
  | 'auth'
  | 'activity_log'
  | 'about'
  | 'contact'
  | 'privacy'
  | 'important_numbers'
  | 'return_policy'
  | 'careers'
  | 'supervisor'
  | 'customer_service'
  | 'internal_hr'
  | 'cfo'
  | 'owner'
  | 'app_profits';

interface StoreHeaderProps {
  activePage: ActivePage;
  onNavigate: (page: ActivePage) => void;
  categories: StoreCategory[];
  selectedCategory: CategoryId | 'all';
  onSelectCategory: (cat: CategoryId | 'all') => void;
  categoriesOpen: boolean;
  onToggleCategories: (open: boolean) => void;
  cartCount: number;
  cartPulseTick?: number;
  lastAddedQty?: number;
  onOpenCart: () => void;
  wishlistCount: number;
  unreadPromoCount: number;
  onOpenPromotions: () => void;
  onOpenOwnerPromotions: () => void;
  onOpenMobileSidebar: () => void;
  userSignedIn: boolean;
  userProfile: UserProfile | null;
  userDisplayName: string | null;
  isSupervisor: boolean;
  isSiteOwner: boolean;
  isCeo?: boolean;
  isCfo?: boolean;
  isInternalHr?: boolean;
  isCustomerService?: boolean;
  canAccessCustomerService?: boolean;
  isApprovedMerchant: boolean;
  isCourier?: boolean;
  isHrRep?: boolean;
  unreadMerchantOrdersCount?: number;
  unreadCourierOrdersCount?: number;
  pendingMerchantsCount: number;
  pendingCouriersCount?: number;
  unreadClinicCount?: number;
  pendingWaterRequestsCount?: number;
  pendingCarSalesCount?: number;
  unreadLostFoundCount?: number;
  pendingApartmentsCount?: number;
  pendingHomeCareCount?: number;
  pendingCleaningCount?: number;
  pendingLaundryCount?: number;
  onOpenWaterDriverPortal?: () => void;
  onOpenLaundryProviderPortal?: () => void;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onSignOut: () => void;
}

export function StoreHeader({
  activePage,
  onNavigate,
  categories,
  selectedCategory,
  onSelectCategory,
  categoriesOpen,
  onToggleCategories,
  cartCount,
  cartPulseTick = 0,
  lastAddedQty = 1,
  onOpenCart,
  wishlistCount,
  unreadPromoCount,
  onOpenPromotions,
  onOpenOwnerPromotions,
  onOpenMobileSidebar,
  userSignedIn,
  userProfile,
  userDisplayName,
  isSupervisor,
  isSiteOwner,
  isCeo = false,
  isCfo = false,
  isInternalHr = false,
  isCustomerService = false,
  canAccessCustomerService = false,
  isApprovedMerchant,
  isCourier = false,
  isHrRep = false,
  unreadMerchantOrdersCount = 0,
  unreadCourierOrdersCount = 0,
  pendingMerchantsCount,
  pendingCouriersCount = 0,
  unreadClinicCount = 0,
  pendingWaterRequestsCount = 0,
  pendingCarSalesCount = 0,
  unreadLostFoundCount = 0,
  pendingApartmentsCount = 0,
  pendingHomeCareCount = 0,
  pendingCleaningCount = 0,
  pendingLaundryCount = 0,
  darkMode,
  onToggleDarkMode,
  onSignOut,
}: StoreHeaderProps) {
  const popoverRef = useRef<HTMLDivElement>(null);
  const { isEn } = useLanguage();
  const [cartHighlighting, setCartHighlighting] = useState(false);
  const [servicesOpen, setServicesOpen] = useState(false);
  const [mobileToolsOpen, setMobileToolsOpen] = useState(false);
  const lastScrollYRef = useRef(0);

  const isServicePageActive =
    activePage === 'gameya' ||
    activePage === 'sanad_cash' ||
    activePage === 'sanad_clinic' ||
    activePage === 'sanad_delivery' ||
    activePage === 'sanad_car' ||
    activePage === 'sanad_roadside' ||
    activePage === 'sanad_craftsman' ||
    activePage === 'sanad_occasions' ||
    activePage === 'sanad_moving' ||
    activePage === 'sanad_water' ||
    activePage === 'sanad_car_sales' ||
    activePage === 'sanad_lost_found' ||
    activePage === 'sanad_apartments' ||
    activePage === 'sanad_home_care' ||
    activePage === 'sanad_cleaning' ||
    activePage === 'sanad_laundry';

  const canOpenOpsOwner = isSiteOwner || isCeo;

  // Single personalized role-specific dashboard/account action for the current user
  type RoleActionTone = 'owner' | 'emerald' | 'teal' | 'navy' | 'sky' | 'accent' | 'neutral';
  const primaryRoleAction: {
    page: ActivePage;
    mobileLabel: string;
    desktopLabel: string;
    icon: typeof User;
    badge: number;
    tone: RoleActionTone;
  } = (() => {
    if (isSiteOwner) {
      return {
        page: 'owner',
        mobileLabel: isEn ? 'Owner' : 'لوحة المالك',
        desktopLabel: isEn ? 'Owner Dashboard' : 'لوحة تحكم المالك',
        icon: Crown,
        badge: pendingMerchantsCount,
        tone: 'owner',
      };
    }
    if (isCeo) {
      return {
        page: 'owner',
        mobileLabel: isEn ? 'CEO' : 'لوحة المدير',
        desktopLabel: isEn ? 'CEO Dashboard' : 'لوحة المدير التنفيذي',
        icon: Crown,
        badge: pendingMerchantsCount,
        tone: 'owner',
      };
    }
    if (isCfo) {
      return {
        page: 'cfo',
        mobileLabel: isEn ? 'Finance' : 'لوحة المالية',
        desktopLabel: isEn ? 'CFO Dashboard' : 'لوحة تحكم المالية',
        icon: Landmark,
        badge: 0,
        tone: 'emerald',
      };
    }
    if (isInternalHr) {
      return {
        page: 'internal_hr',
        mobileLabel: isEn ? 'HR' : 'لوحة HR',
        desktopLabel: isEn ? 'HR Dashboard' : 'لوحة تحكم HR',
        icon: UserCheck,
        badge: 0,
        tone: 'teal',
      };
    }
    if (isHrRep) {
      return {
        page: 'hr',
        mobileLabel: isEn ? 'HR' : 'لوحة HR',
        desktopLabel: isEn ? 'HR Dashboard' : 'لوحة تحكم HR',
        icon: Building2,
        badge: 0,
        tone: 'teal',
      };
    }
    if (isSupervisor) {
      return {
        page: 'supervisor',
        mobileLabel: isEn ? 'Supervisor' : 'لوحة المشرف',
        desktopLabel: isEn ? 'Supervisor Dashboard' : 'لوحة تحكم المشرف',
        icon: ShieldCheck,
        badge: pendingCouriersCount,
        tone: 'navy',
      };
    }
    if (isCustomerService || canAccessCustomerService) {
      return {
        page: 'customer_service',
        mobileLabel: isEn ? 'Support' : 'خدمة العملاء',
        desktopLabel: isEn ? 'Customer Support' : 'لوحة خدمة العملاء',
        icon: Headphones,
        badge: 0,
        tone: 'sky',
      };
    }
    if (isApprovedMerchant) {
      return {
        page: 'merchant',
        mobileLabel: isEn ? 'Merchant' : 'لوحة التاجر',
        desktopLabel: isEn ? 'Merchant Dashboard' : 'لوحة تحكم التاجر',
        icon: Store,
        badge: unreadMerchantOrdersCount,
        tone: 'accent',
      };
    }
    if (isCourier) {
      return {
        page: 'courier',
        mobileLabel: isEn ? 'Courier' : 'لوحة المندوب',
        desktopLabel: isEn ? 'Courier Dashboard' : 'لوحة تحكم المندوب',
        icon: Bike,
        badge: unreadCourierOrdersCount,
        tone: 'sky',
      };
    }
    return {
      page: 'auth',
      mobileLabel: isEn ? 'User' : 'مستخدم',
      desktopLabel: isEn ? 'User' : 'مستخدم',
      icon: User,
      badge: 0,
      tone: 'neutral',
    };
  })();

  const PrimaryRoleIcon = primaryRoleAction.icon;
  const isPrimaryRoleActive = activePage === primaryRoleAction.page;

  const getRoleButtonClasses = (variant: 'mobile' | 'desktop') => {
    const active = isPrimaryRoleActive;
    switch (primaryRoleAction.tone) {
      case 'owner':
        return active
          ? 'bg-[#13202C] text-[#F59E0B] border-[#13202C] ring-2 ring-amber-400/50'
          : 'bg-[#13202C] text-[#F59E0B] border-[#13202C] hover:bg-[#1E3142]';
      case 'emerald':
        return active
          ? 'bg-emerald-800 text-white border-emerald-800'
          : 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100';
      case 'teal':
        return active
          ? 'bg-teal-700 text-white border-teal-700'
          : 'bg-teal-50 text-teal-800 border-teal-200 hover:bg-teal-100';
      case 'navy':
        return active
          ? 'bg-[#13202C] text-white border-[#13202C]'
          : 'bg-slate-100 text-[#13202C] border-slate-300 hover:bg-slate-200/70';
      case 'sky':
        return active
          ? 'bg-[#0369A1] text-white border-[#0369A1]'
          : 'bg-sky-50 text-[#0369A1] border-sky-200 hover:bg-sky-100';
      case 'accent':
        return active
          ? 'bg-[#C86D24] text-white border-[#C86D24]'
          : 'bg-amber-50 text-[#9A4E12] border-amber-300 hover:bg-amber-100/80';
      default:
        return active
          ? 'bg-[#13202C] text-white border-[#13202C]'
          : variant === 'mobile'
            ? 'bg-white text-[#13202C] border-slate-200 hover:bg-slate-50'
            : 'bg-slate-50/80 text-[#13202C] border-slate-200 hover:bg-amber-50/60 hover:border-amber-300 hover:text-[#9A4E12]';
    }
  };

  useEffect(() => {
    if (cartPulseTick <= 0) return;
    setCartHighlighting(true);
    const timer = window.setTimeout(() => setCartHighlighting(false), 900);
    return () => window.clearTimeout(timer);
  }, [cartPulseTick]);

  useEffect(() => {
    if (categoriesOpen) {
      setServicesOpen(false);
      setMobileToolsOpen(false);
    }
  }, [categoriesOpen]);

  // Auto-collapse mobile 2nd icon row as soon as the user scrolls down
  useEffect(() => {
    if (!mobileToolsOpen) return;
    lastScrollYRef.current = window.scrollY;
    function handleScroll() {
      const currentY = window.scrollY;
      if (currentY > lastScrollYRef.current + 6) {
        setMobileToolsOpen(false);
      } else if (currentY < lastScrollYRef.current) {
        lastScrollYRef.current = currentY;
      }
    }
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [mobileToolsOpen]);

  useEffect(() => {
    if (!categoriesOpen && !servicesOpen && !mobileToolsOpen) return;
    function handleClickOutside(e: MouseEvent) {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        onToggleCategories(false);
        setServicesOpen(false);
        setMobileToolsOpen(false);
      }
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        onToggleCategories(false);
        setServicesOpen(false);
        setMobileToolsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [categoriesOpen, servicesOpen, mobileToolsOpen, onToggleCategories]);

  function navigateFromHeader(page: ActivePage) {
    onNavigate(page);
    onToggleCategories(false);
    setServicesOpen(false);
    setMobileToolsOpen(false);
  }

  const accountLabel = userSignedIn
    ? userProfile?.fullName?.split(' ')[0] || userDisplayName?.split(' ')[0] || (isEn ? 'Account' : 'حسابي')
    : isEn
      ? 'Sign In'
      : 'دخول العميل';

  return (
    <div ref={popoverRef} className="sticky top-0 z-30 w-full bg-white border-t-[3px] border-t-[#C86D24] border-b border-slate-200">
      <header className="max-w-[1600px] w-full mx-auto px-2 sm:px-5 lg:px-4 xl:px-6 2xl:px-8 h-14 lg:h-16 flex items-center justify-between gap-1.5 sm:gap-2 lg:gap-4 xl:gap-6">
        {/* Zone 1: Brand Wordmark */}
        <div className="flex items-center gap-0.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            aria-label="فتح القائمة الجانبية"
            className="lg:hidden inline-flex items-center justify-center h-8 w-8 sm:h-9 sm:w-9 text-[#13202C] hover:bg-slate-100 rounded-lg transition-colors cursor-pointer shrink-0"
          >
            <Menu className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => {
              onSelectCategory('all');
              onNavigate('store');
              onToggleCategories(false);
            }}
            aria-label={isEn ? 'Sanad Home' : 'سند — الصفحة الرئيسية'}
            className={`inline-flex items-center justify-center h-9 sm:h-11 w-[64px] sm:w-[90px] xl:w-[104px] 2xl:w-28 px-0.5 sm:px-1.5 py-0.5 sm:py-1 rounded-xl overflow-hidden hover:scale-105 active:scale-95 transition-transform shrink-0 cursor-pointer ${
              activePage === 'store' && selectedCategory === 'all' ? 'sanad-header-logo-wrap' : ''
            } ${
              darkMode ? 'bg-white sanad-light-surface shadow-xs' : ''
            }`}
          >
            <img
              src={SANAD_LOGO_URL}
              alt={isEn ? 'Sanad Logo' : 'شعار سند'}
              referrerPolicy="no-referrer"
              className={`w-full h-full object-contain object-center ${
                activePage === 'store' && selectedCategory === 'all' ? 'sanad-header-logo-motion' : ''
              }`}
            />
          </button>
        </div>

        {/* Zone 2: Clean Single-Line Navigation Links — guaranteed non-overlapping across 1024px–1920px+ */}
        <nav
          aria-label="التنقل الرئيسي"
          className="hidden lg:flex flex-1 min-w-0 items-center justify-start gap-1.5 xl:gap-2 2xl:gap-3 text-xs xl:text-[13px] 2xl:text-sm font-medium text-slate-600"
        >
          <button
            type="button"
            onClick={() => {
              onSelectCategory('all');
              navigateFromHeader('store');
            }}
            className={`inline-flex items-center h-9 px-2 xl:px-2.5 rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              activePage === 'store' && selectedCategory === 'all'
                ? 'text-[#9A4E12] font-bold bg-amber-50/80'
                : 'hover:text-[#13202C] hover:bg-slate-100/70'
            }`}
          >
            الرئيسية
          </button>

          <button
            type="button"
            onClick={() => {
              setServicesOpen(false);
              onToggleCategories(!categoriesOpen);
            }}
            aria-expanded={categoriesOpen}
            className={`inline-flex items-center gap-1 h-9 px-2 xl:px-2.5 rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              categoriesOpen || (activePage === 'store' && selectedCategory !== 'all')
                ? 'text-[#C86D24] bg-amber-50/80 font-bold'
                : 'hover:text-[#13202C] hover:bg-slate-100/70'
            }`}
          >
            <span>أقسام المتجر</span>
            <ChevronDown
              className={`w-3.5 h-3.5 shrink-0 transition-transform duration-150 ${
                categoriesOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {/* Sanad Services Dropdown */}
          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() => {
                onToggleCategories(false);
                setServicesOpen((prev) => !prev);
              }}
              aria-expanded={servicesOpen}
              aria-haspopup="menu"
              className={`inline-flex items-center gap-1.5 h-9 px-2 xl:px-2.5 rounded-lg whitespace-nowrap transition-colors cursor-pointer ${
                servicesOpen || isServicePageActive
                  ? 'text-emerald-800 bg-emerald-50 font-bold'
                  : 'text-[#13202C] hover:bg-slate-100/80 hover:text-[#C86D24]'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>خدمات سند</span>
              {unreadClinicCount > 0 && (
                <span className="font-mono-nums text-[10px] font-extrabold px-1.5 py-0.5 rounded-full bg-rose-600 text-white leading-none">
                  {unreadClinicCount > 99 ? '99+' : unreadClinicCount}
                </span>
              )}
              <ChevronDown
                className={`w-3.5 h-3.5 shrink-0 transition-transform duration-150 ${
                  servicesOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            <AnimatePresence>
              {servicesOpen && (
                <motion.div
                  role="menu"
                  initial={{ opacity: 0, y: -6, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6, scale: 0.98 }}
                  transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                  className="absolute top-full mt-2 start-0 w-72 max-h-[calc(100dvh-5.5rem)] overflow-y-auto overscroll-contain rounded-xl bg-white border border-slate-200 shadow-xl p-2 z-50 space-y-1"
                >
                  <div className="px-2.5 py-1.5 text-[11px] font-bold text-slate-400">
                    قسم خدمات سند
                  </div>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      onSelectCategory('all');
                      navigateFromHeader('store');
                    }}
                    className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-lg text-start transition-colors cursor-pointer ${
                      activePage === 'store'
                        ? 'bg-amber-50 text-[#C86D24]'
                        : 'text-[#13202C] hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-amber-50 border border-amber-200 text-[#C86D24] flex items-center justify-center shrink-0">
                        <ShoppingBag className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold truncate">المتجر (متجر سند)</div>
                        <div className="text-[11px] text-slate-500 truncate">
                          تسوق المنتجات والمطاعم والمقاضي
                        </div>
                      </div>
                    </div>
                    <span className="px-1.5 py-0.5 rounded bg-amber-100 text-[#9A4E12] text-[10px] font-extrabold shrink-0">
                      تسوّق
                    </span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => navigateFromHeader('sanad_clinic')}
                    className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-lg text-start transition-colors cursor-pointer ${
                      activePage === 'sanad_clinic'
                        ? 'bg-emerald-50 text-emerald-800'
                        : 'text-[#13202C] hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
                        <Stethoscope className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold truncate">سند عيادة</div>
                        <div className="text-[11px] text-slate-500 truncate">
                          حجز كشف واستشارة · مجانية تماماً
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {unreadClinicCount > 0 && (
                        <span className="font-mono-nums px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-extrabold">
                          {unreadClinicCount}
                        </span>
                      )}
                      <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-extrabold">
                        مجانية
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => navigateFromHeader('sanad_delivery')}
                    className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-lg text-start transition-colors cursor-pointer ${
                      activePage === 'sanad_delivery'
                        ? 'bg-amber-50 text-[#C86D24]'
                        : 'text-[#13202C] hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-orange-50 border border-orange-200 text-[#C86D24] flex items-center justify-center shrink-0">
                        <Bike className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold truncate">سند وصلي طلب</div>
                        <div className="text-[11px] text-slate-500 truncate">
                          دليفري لتوصيل أي طلب خاص خارج سند
                        </div>
                      </div>
                    </div>
                    <span className="px-1.5 py-0.5 rounded bg-orange-100 text-[#9A4E12] text-[10px] font-extrabold shrink-0">
                      جديد
                    </span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => navigateFromHeader('sanad_car')}
                    className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-lg text-start transition-colors cursor-pointer ${
                      activePage === 'sanad_car'
                        ? 'bg-sky-50 text-[#13202C]'
                        : 'text-[#13202C] hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-[#13202C] text-[#F59E0B] flex items-center justify-center shrink-0">
                        <Car className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold truncate">سند كار</div>
                        <div className="text-[11px] text-slate-500 truncate">
                          اطلب سيارة داخل مطروح أو انضم ككابتن
                        </div>
                      </div>
                    </div>
                    <span className="px-1.5 py-0.5 rounded bg-sky-100 text-sky-900 text-[10px] font-extrabold shrink-0">
                      مطروح
                    </span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => navigateFromHeader('sanad_roadside')}
                    className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-lg text-start transition-colors cursor-pointer ${
                      activePage === 'sanad_roadside'
                        ? 'bg-orange-50 text-[#C86D24]'
                        : 'text-[#13202C] hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-[#C86D24] text-white flex items-center justify-center shrink-0">
                        <Truck className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold truncate">سند إنقاذ طريق</div>
                        <div className="text-[11px] text-slate-500 truncate">
                          أوناش إنقاذ، كاوتش، بطارية، وبنزين طوارئ
                        </div>
                      </div>
                    </div>
                    <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 text-[10px] font-extrabold shrink-0">
                      24/7
                    </span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => navigateFromHeader('sanad_craftsman')}
                    className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-lg text-start transition-colors cursor-pointer ${
                      activePage === 'sanad_craftsman'
                        ? 'bg-amber-50 text-[#C86D24]'
                        : 'text-[#13202C] hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-[#13202C] text-amber-300 flex items-center justify-center shrink-0">
                        <Wrench className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold truncate">سند صنايعي</div>
                        <div className="text-[11px] text-slate-500 truncate">
                          سباك، كهربائي، تكييف، نجار وصيانة منزلية
                        </div>
                      </div>
                    </div>
                    <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-extrabold shrink-0">
                      جديد
                    </span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => navigateFromHeader('sanad_occasions')}
                    className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-lg text-start transition-colors cursor-pointer ${
                      activePage === 'sanad_occasions'
                        ? 'bg-rose-50 text-[#9F1239]'
                        : 'text-[#13202C] hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-[#9F1239] text-white flex items-center justify-center shrink-0">
                        <Gift className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold truncate">سند مناسبات والسبوع</div>
                        <div className="text-[11px] text-slate-500 truncate">
                          تجهيز السبوع، بوكيهات ورد، تورت وهدايا فورية
                        </div>
                      </div>
                    </div>
                    <span className="px-1.5 py-0.5 rounded bg-rose-100 text-[#9F1239] text-[10px] font-extrabold shrink-0">
                      جديد
                    </span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => navigateFromHeader('sanad_moving')}
                    className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-lg text-start transition-colors cursor-pointer ${
                      activePage === 'sanad_moving'
                        ? 'bg-amber-50 text-[#C86D24]'
                        : 'text-[#13202C] hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-[#C86D24] text-white flex items-center justify-center shrink-0">
                        <Boxes className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold truncate">سند نقل عفش وفك وتركيب</div>
                        <div className="text-[11px] text-slate-500 truncate">
                          سيارات مغلقة، ونش رفع، وتغليف ونجارين
                        </div>
                      </div>
                    </div>
                    <span className="px-1.5 py-0.5 rounded bg-amber-100 text-[#9A4E12] text-[10px] font-extrabold shrink-0">
                      جديد
                    </span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => navigateFromHeader('sanad_water')}
                    className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-lg text-start transition-colors cursor-pointer ${
                      activePage === 'sanad_water'
                        ? 'bg-sky-50 text-[#0369A1]'
                        : 'text-[#13202C] hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-[#0369A1] text-white flex items-center justify-center shrink-0">
                        <Droplets className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold truncate">سند عربيات مياه</div>
                        <div className="text-[11px] text-slate-500 truncate">
                          توصيل مياه للمنازل 5، 10، 20، 25 طن باللوكيشن
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {isSupervisor && pendingWaterRequestsCount > 0 && (
                        <span className="font-mono-nums px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-extrabold">
                          {pendingWaterRequestsCount}
                        </span>
                      )}
                      <span className="px-1.5 py-0.5 rounded bg-sky-100 text-[#0369A1] text-[10px] font-extrabold">
                        جديد
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => navigateFromHeader('sanad_car_sales')}
                    className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-lg text-start transition-colors cursor-pointer ${
                      activePage === 'sanad_car_sales'
                        ? 'bg-amber-50 text-[#13202C]'
                        : 'text-[#13202C] hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-[#13202C] text-[#F59E0B] flex items-center justify-center shrink-0">
                        <CarFront className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold truncate">سند بيع عربيتك</div>
                        <div className="text-[11px] text-slate-500 truncate">
                          اعرض سيارتك بوساطة سند الحصرية بدون أرقام اتصال
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {isSupervisor && pendingCarSalesCount > 0 && (
                        <span className="font-mono-nums px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-extrabold">
                          {pendingCarSalesCount}
                        </span>
                      )}
                      <span className="px-1.5 py-0.5 rounded bg-amber-100 text-[#9A4E12] text-[10px] font-extrabold">
                        جديد
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => navigateFromHeader('sanad_lost_found')}
                    className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-lg text-start transition-colors cursor-pointer ${
                      activePage === 'sanad_lost_found'
                        ? 'bg-teal-50 text-[#0F766E]'
                        : 'text-[#13202C] hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-teal-50 border border-teal-200 text-[#0F766E] flex items-center justify-center shrink-0">
                        <KeyRound className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold truncate">سند مفقودات ومعثورات مطروح</div>
                        <div className="text-[11px] text-slate-500 truncate">
                          بطاقات، محافظ ومفاتيح — خدمة مجتمعية مجانية
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {unreadLostFoundCount > 0 && (
                        <span className="font-mono-nums px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-extrabold">
                          {unreadLostFoundCount}
                        </span>
                      )}
                      <span className="px-1.5 py-0.5 rounded bg-teal-100 text-[#0F766E] text-[10px] font-extrabold">
                        مجاني
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => navigateFromHeader('sanad_apartments')}
                    className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-lg text-start transition-colors cursor-pointer ${
                      activePage === 'sanad_apartments'
                        ? 'bg-sky-50 text-[#0369A1]'
                        : 'text-[#13202C] hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-sky-50 border border-sky-200 text-[#0369A1] flex items-center justify-center shrink-0">
                        <Building2 className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold truncate">سند شقق مصيفية وسنوية</div>
                        <div className="text-[11px] text-slate-500 truncate">
                          إيجار يومي وسنوي بوساطة المشرف بدون كشف الأرقام
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {isSupervisor && pendingApartmentsCount > 0 && (
                        <span className="font-mono-nums px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-extrabold">
                          {pendingApartmentsCount}
                        </span>
                      )}
                      <span className="px-1.5 py-0.5 rounded bg-sky-100 text-[#0369A1] text-[10px] font-extrabold">
                        جديد
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => navigateFromHeader('sanad_home_care')}
                    className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-lg text-start transition-colors cursor-pointer ${
                      activePage === 'sanad_home_care'
                        ? 'bg-teal-50 text-[#0F766E]'
                        : 'text-[#13202C] hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-teal-50 border border-teal-200 text-[#0F766E] flex items-center justify-center shrink-0">
                        <HeartPulse className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold truncate">سند العلاج المنزلي</div>
                        <div className="text-[11px] text-slate-500 truncate">
                          ممرض أو ممرضة للمنزل — حقن، محاليل، سكر وضغط
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {isSupervisor && pendingHomeCareCount > 0 && (
                        <span className="font-mono-nums px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-extrabold">
                          {pendingHomeCareCount}
                        </span>
                      )}
                      <span className="px-1.5 py-0.5 rounded bg-teal-100 text-[#0F766E] text-[10px] font-extrabold">
                        جديد
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => navigateFromHeader('sanad_cleaning')}
                    className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-lg text-start transition-colors cursor-pointer ${
                      activePage === 'sanad_cleaning'
                        ? 'bg-sky-50 text-[#0369A1]'
                        : 'text-[#13202C] hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-sky-50 border border-sky-200 text-[#0369A1] flex items-center justify-center shrink-0">
                        <Sparkles className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold truncate">سند تنظيف منازل وشقق</div>
                        <div className="text-[11px] text-slate-500 truncate">
                          تجهيز بين النزلاء، دوري بالساعة، عميق وبعد التشطيب
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {isSupervisor && pendingCleaningCount > 0 && (
                        <span className="font-mono-nums px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-extrabold">
                          {pendingCleaningCount}
                        </span>
                      )}
                      <span className="px-1.5 py-0.5 rounded bg-sky-100 text-[#0369A1] text-[10px] font-extrabold">
                        جديد
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => navigateFromHeader('sanad_laundry')}
                    className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-lg text-start transition-colors cursor-pointer ${
                      activePage === 'sanad_laundry'
                        ? 'bg-indigo-50 text-indigo-800'
                        : 'text-[#13202C] hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-700 flex items-center justify-center shrink-0">
                        <Shirt className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold truncate">سند دراي كلين وسجاد</div>
                        <div className="text-[11px] text-slate-500 truncate">
                          غسيل سجاد وملابس بسعر محدد مع استلام وإرجاع بالدليفري
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {isSupervisor && pendingLaundryCount > 0 && (
                        <span className="font-mono-nums px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-extrabold">
                          {pendingLaundryCount}
                        </span>
                      )}
                      <span className="px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-800 text-[10px] font-extrabold">
                        جديد
                      </span>
                    </div>
                  </button>

                  {FEATURE_FLAGS.sanadGameya && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => navigateFromHeader('gameya')}
                      className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-lg text-start transition-colors cursor-pointer ${
                        activePage === 'gameya'
                          ? 'bg-amber-50 text-[#C86D24]'
                          : 'text-[#13202C] hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-8 h-8 rounded-lg bg-amber-50 border border-amber-200 text-[#C86D24] flex items-center justify-center shrink-0">
                          <Coins className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold truncate">سند جمعية</div>
                          <div className="text-[11px] text-slate-500 truncate">
                            جمعية تقبضها في اليوم اللي تختاره
                          </div>
                        </div>
                      </div>
                      <span className="px-1.5 py-0.5 rounded bg-amber-100 text-[#B45309] text-[10px] font-extrabold shrink-0">
                        قريباً
                      </span>
                    </button>
                  )}

                  {FEATURE_FLAGS.sanadCash && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => navigateFromHeader('sanad_cash')}
                      className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-lg text-start transition-colors cursor-pointer ${
                        activePage === 'sanad_cash'
                          ? 'bg-emerald-50 text-emerald-800'
                          : 'text-[#13202C] hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-8 h-8 rounded-lg bg-teal-50 border border-teal-200 text-teal-700 flex items-center justify-center shrink-0">
                          <Banknote className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold truncate">سند كاش</div>
                          <div className="text-[11px] text-slate-500 truncate">
                            تحويل الرصيد المتبقي لكاش فوري
                          </div>
                        </div>
                      </div>
                      <span className="px-1.5 py-0.5 rounded bg-amber-100 text-[#B45309] text-[10px] font-extrabold shrink-0">
                        قريباً
                      </span>
                    </button>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <button
            type="button"
            onClick={() => navigateFromHeader('orders')}
            className={`hidden xl:inline-flex items-center h-9 px-2.5 rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              activePage === 'orders'
                ? 'text-[#9A4E12] font-bold bg-amber-50/80'
                : 'hover:text-[#13202C] hover:bg-slate-100/70'
            }`}
          >
            طلباتي
          </button>

          <button
            type="button"
            onClick={() => navigateFromHeader('track')}
            className={`hidden 2xl:inline-flex items-center gap-1 h-9 px-2.5 rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              activePage === 'track'
                ? 'text-[#9A4E12] font-bold bg-amber-50/80'
                : 'hover:text-[#13202C] hover:bg-slate-100/70'
            }`}
          >
            <Truck className="w-3.5 h-3.5 text-[#C86D24] shrink-0" />
            <span>تتبع الطلبات</span>
          </button>

          {/* Single Personalized Role-Specific Dashboard / Account Button */}
          <div className="relative shrink-0 ms-1">
            <motion.button
              type="button"
              whileHover={{ y: -1, scale: 1.02 }}
              whileTap={{ scale: 0.96 }}
              onClick={() => {
                triggerHaptic('light');
                navigateFromHeader(primaryRoleAction.page);
              }}
              aria-label={primaryRoleAction.desktopLabel}
              title={primaryRoleAction.desktopLabel}
              className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border font-bold whitespace-nowrap transition-colors cursor-pointer shadow-2xs ${getRoleButtonClasses('desktop')}`}
            >
              <PrimaryRoleIcon className="w-3.5 h-3.5 shrink-0" />
              <span>{primaryRoleAction.desktopLabel}</span>
              {primaryRoleAction.badge > 0 && (
                <span className="font-mono-nums text-[10px] font-extrabold px-1.5 py-0.5 rounded-full bg-rose-600 text-white leading-none">
                  {primaryRoleAction.badge > 99 ? '99+' : primaryRoleAction.badge}
                </span>
              )}
            </motion.button>
          </div>
        </nav>

        {/* Zone 3: Uniform-Height Utility Icons & Primary Cart / Account Actions */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          {/* Desktop-only PWA & Owner Announcement buttons */}
          <div className="hidden lg:flex items-center gap-1 shrink-0">
            <PWAInstallButton variant="header" />

            {canOpenOpsOwner && (
              <button
                type="button"
                onClick={() => {
                  onToggleCategories(false);
                  onOpenOwnerPromotions();
                }}
                aria-label="إرسال تنبيهات وعروض للمستخدمين"
                title="كتابة وإرسال التنبيهات والعروض والخصومات"
                className="inline-flex items-center justify-center h-9 w-9 text-xs font-bold text-white bg-[#C86D24] rounded-lg hover:bg-[#AE5D1D] transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
              >
                <Megaphone className="w-4 h-4 shrink-0" />
              </button>
            )}
          </div>

          {/* Always-Visible Top Bar Controls: Language + Theme Color + Dark Mode */}
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            <LanguageToggleButton variant="header" />

            <ThemeColorPicker variant="header" />

            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                onToggleDarkMode();
              }}
              aria-label={darkMode ? 'التبديل للوضع النهاري' : 'التبديل للوضع الليلي'}
              title={darkMode ? 'الوضع النهاري' : 'الوضع الليلي'}
              className="inline-flex items-center justify-center h-8 w-8 sm:h-9 sm:w-9 text-[#13202C] border border-slate-200 rounded-lg hover:bg-slate-50 hover:border-[#C86D24]/60 transition-colors shrink-0 cursor-pointer"
            >
              {darkMode ? (
                <Sun className="w-4 h-4 text-[#F59E0B]" />
              ) : (
                <Moon className="w-4 h-4 text-[#13202C]" />
              )}
            </button>
          </div>

          {/* Notifications Bell — Always visible in Row 1 on both Mobile & Desktop */}
          <button
            type="button"
            onClick={() => {
              onToggleCategories(false);
              onOpenPromotions();
            }}
            aria-label={
              unreadPromoCount > 0
                ? `التنبيهات والإشعارات (${unreadPromoCount} غير مقروءة)`
                : 'التنبيهات والإشعارات'
            }
            title="التنبيهات والعروض"
            className="relative inline-flex items-center justify-center h-8 w-8 sm:h-9 sm:w-9 text-xs font-medium text-[#13202C] border border-slate-200 rounded-lg hover:bg-slate-50 hover:border-[#C86D24]/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Bell className="w-4 h-4 text-[#C86D24]" />
            {unreadPromoCount > 0 && (
              <span className="absolute -top-1 -end-1 min-w-[15px] h-[15px] sm:min-w-[17px] sm:h-[17px] px-0.5 rounded-full bg-[#C86D24] text-white font-mono-nums text-[9px] sm:text-[10px] font-bold flex items-center justify-center shadow-xs ring-1 ring-white">
                {unreadPromoCount > 9 ? '9+' : unreadPromoCount}
              </span>
            )}
          </button>

          {/* Mobile Quick-Icons Drawer Toggle (Favorites, Role Dashboard, Announcement, Logout) */}
          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              onToggleCategories(false);
              setMobileToolsOpen((prev) => !prev);
            }}
            aria-expanded={mobileToolsOpen}
            aria-label={
              mobileToolsOpen ? 'إخفاء شريط الأدوات السريع' : 'إظهار باقي الأيقونات والأدوات'
            }
            title="الأدوات والاختصارات"
            className={`relative lg:hidden inline-flex items-center justify-center gap-0.5 h-8 w-8 sm:h-9 sm:w-auto sm:px-2 text-xs font-bold border rounded-lg transition-colors shrink-0 cursor-pointer ${
              mobileToolsOpen
                ? 'bg-amber-50 text-[#C86D24] border-[#C86D24]'
                : 'text-[#13202C] border-slate-200 hover:bg-slate-50 hover:border-[#C86D24]/60'
            }`}
          >
            <LayoutGrid className="w-4 h-4 text-[#C86D24] shrink-0" />
            <ChevronDown
              className={`hidden sm:block w-3 h-3 shrink-0 transition-transform duration-150 ${
                mobileToolsOpen ? 'rotate-180' : ''
              }`}
            />
            {!mobileToolsOpen && primaryRoleAction.badge > 0 && (
              <span className="absolute -top-1 -end-1 w-2.5 h-2.5 rounded-full bg-rose-600 ring-2 ring-white" />
            )}
          </button>

          <span aria-hidden="true" className="hidden lg:block h-5 w-px bg-slate-200 mx-0.5 shrink-0" />

          {/* Primary Actions Group: Tablet/Desktop Cart (hidden on mobile where MobileBottomNav has Cart) + Account + Desktop Sign Out */}
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            <motion.button
              type="button"
              data-cart-target="header"
              onClick={onOpenCart}
              aria-label="سلة المشتريات"
              animate={
                cartHighlighting
                  ? { scale: [1, 1.15, 0.95, 1.05, 1] }
                  : { scale: 1 }
              }
              transition={{ duration: 0.52, ease: [0.22, 1, 0.36, 1] }}
              className={`hidden md:inline-flex relative items-center justify-center gap-1 sm:gap-1.5 h-8 sm:h-9 px-2 sm:px-2.5 text-xs sm:text-[13px] font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
                cartHighlighting
                  ? 'bg-amber-50 text-[#9A4E12] border-[#C86D24] ring-2 ring-[#C86D24]/45 shadow-sm'
                  : 'text-[#13202C] border-slate-200 hover:bg-slate-50'
              }`}
            >
              <motion.span
                key={`bag-icon-${cartPulseTick}`}
                animate={
                  cartPulseTick > 0
                    ? { rotate: [0, -18, 15, -8, 0], scale: [1, 1.2, 1] }
                    : { rotate: 0, scale: 1 }
                }
                transition={{ duration: 0.48 }}
                className="inline-flex items-center justify-center"
              >
                <ShoppingBag className="w-4 h-4 text-[#C86D24]" />
              </motion.span>
              <span className="hidden xl:inline">السلة</span>
              <motion.span
                key={`cart-cnt-${cartCount}-${cartPulseTick}`}
                initial={cartPulseTick > 0 ? { scale: 1.35, color: '#C86D24' } : false}
                animate={{ scale: 1, color: '#13202C' }}
                transition={{ duration: 0.35 }}
                className="font-mono-nums text-[11px] sm:text-xs font-bold text-[#13202C]"
              >
                ({cartCount})
              </motion.span>

              {/* Floating +N confirmation pop above the Cart button */}
              <AnimatePresence>
                {cartHighlighting && cartPulseTick > 0 && (
                  <motion.span
                    key={`cart-pop-${cartPulseTick}`}
                    initial={{ opacity: 0, y: 4, scale: 0.6 }}
                    animate={{ opacity: [0, 1, 1, 0], y: [-2, -20, -26, -32], scale: [0.7, 1.12, 1, 0.9] }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.85, ease: 'easeOut' }}
                    className="pointer-events-none absolute -top-2 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded-full bg-emerald-600 text-white font-mono-nums text-[10px] font-extrabold shadow-md whitespace-nowrap"
                  >
                    +{lastAddedQty}
                  </motion.span>
                )}
              </AnimatePresence>
            </motion.button>

            <button
              type="button"
              onClick={() => {
                onNavigate('auth');
                onToggleCategories(false);
              }}
              aria-label={accountLabel}
              className="inline-flex items-center justify-center gap-1.5 h-8 w-8 sm:h-9 sm:w-auto sm:px-2.5 text-xs sm:text-[13px] font-semibold text-white bg-[#13202C] rounded-lg hover:bg-[#1E3142] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <User className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline max-w-[78px] truncate">
                {accountLabel}
              </span>
            </button>

            {userSignedIn && (
              <button
                type="button"
                onClick={() => {
                  onToggleCategories(false);
                  onSignOut();
                }}
                aria-label="تسجيل الخروج"
                title="تسجيل الخروج"
                className="hidden lg:inline-flex items-center justify-center h-9 w-9 text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 transition-colors shrink-0 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Mobile & Tablet Collapsible Quick-Icons Bar — Secondary Shortcuts (Language/Colors/DarkMode now live directly in Row 1) */}
      <AnimatePresence initial={false}>
        {mobileToolsOpen && (
          <motion.div
            key="mobile-quick-tools-bar"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            aria-label="أدوات واختصارات سريعة"
            className="lg:hidden border-t border-slate-100 bg-slate-50/95 overflow-hidden"
          >
            <div className="max-w-[1600px] mx-auto px-2.5 sm:px-5 py-2.5 flex flex-wrap items-center justify-center sm:justify-start gap-2">
              <PWAInstallButton variant="header" />

              {canOpenOpsOwner && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileToolsOpen(false);
                    onToggleCategories(false);
                    onOpenOwnerPromotions();
                  }}
                  aria-label="إرسال تنبيهات وعروض للمستخدمين"
                  title="كتابة وإرسال التنبيهات والعروض والخصومات"
                  className="inline-flex flex-col items-center justify-center gap-0.5 min-w-[52px] h-11 px-2 text-white bg-[#C86D24] rounded-xl hover:bg-[#AE5D1D] transition-colors shrink-0 cursor-pointer shadow-xs"
                >
                  <Megaphone className="w-4 h-4 shrink-0" />
                  <span className="text-[10px] font-bold leading-none">إعلان</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => navigateFromHeader('wishlist')}
                aria-label="قائمة الرغبات والمفضلة"
                title="قائمة الرغبات والمفضلة"
                className={`relative inline-flex flex-col items-center justify-center gap-0.5 min-w-[52px] h-11 px-2 border rounded-xl transition-colors shrink-0 cursor-pointer ${
                  activePage === 'wishlist'
                    ? 'bg-rose-50 text-rose-700 border-rose-200'
                    : 'bg-white text-[#13202C] border-slate-200 hover:bg-slate-50'
                }`}
              >
                <Heart
                  className={`w-4 h-4 ${
                    wishlistCount > 0 ? 'fill-rose-600 text-rose-600' : 'text-slate-600'
                  }`}
                />
                <span className="text-[10px] font-bold leading-none">المفضلة</span>
                {wishlistCount > 0 && (
                  <span className="absolute -top-1 -end-1 font-mono-nums text-[9px] font-extrabold px-1 py-0.5 rounded-full bg-rose-600 text-white leading-none">
                    {wishlistCount}
                  </span>
                )}
              </button>

              {/* Single Personalized Role-Specific Button (no redundant portal clutter) */}
              <motion.button
                type="button"
                whileTap={{ scale: 0.94 }}
                onClick={() => {
                  triggerHaptic('light');
                  navigateFromHeader(primaryRoleAction.page);
                }}
                aria-label={primaryRoleAction.desktopLabel}
                title={primaryRoleAction.desktopLabel}
                className={`relative inline-flex flex-col items-center justify-center gap-0.5 min-w-[68px] h-11 px-2.5 border rounded-xl transition-colors shrink-0 cursor-pointer shadow-2xs ${getRoleButtonClasses('mobile')}`}
              >
                <PrimaryRoleIcon className="w-4 h-4 shrink-0" />
                <span className="text-[10px] font-bold leading-none whitespace-nowrap">
                  {primaryRoleAction.mobileLabel}
                </span>
                {primaryRoleAction.badge > 0 && (
                  <span className="absolute -top-1 -end-1 font-mono-nums text-[9px] font-extrabold px-1.5 py-0.5 rounded-full bg-rose-600 text-white leading-none shadow-xs">
                    {primaryRoleAction.badge > 99 ? '99+' : primaryRoleAction.badge}
                  </span>
                )}
              </motion.button>

              {userSignedIn && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileToolsOpen(false);
                    onToggleCategories(false);
                    onSignOut();
                  }}
                  aria-label="تسجيل الخروج"
                  title="تسجيل الخروج"
                  className="inline-flex flex-col items-center justify-center gap-0.5 min-w-[52px] h-11 px-2 text-rose-700 bg-white border border-rose-200 rounded-xl hover:bg-rose-50 transition-colors shrink-0 cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span className="text-[10px] font-bold leading-none">خروج</span>
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Top Popup Store Categories Bar (شريط المنبثق في الأعلى لأقسام المتجر) */}
      <AnimatePresence>
        {categoriesOpen && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="absolute right-0 left-0 top-full w-full max-h-[calc(100dvh-9.5rem-env(safe-area-inset-bottom))] md:max-h-[calc(100dvh-4.5rem)] overflow-y-auto overflow-x-hidden overscroll-contain bg-white border-b border-slate-200 shadow-lg z-40"
          >
            <div className="max-w-[1440px] w-full mx-auto px-4 sm:px-6 pt-5 pb-10 md:py-5">
              <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
                <div>
                  <h2 className="font-display text-base font-bold text-[#13202C]">
                    أقسام متجر سند
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    اختر القسم لتصفح المنتجات المتاحة مباشرة
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onSelectCategory('all');
                    onNavigate('store');
                    onToggleCategories(false);
                  }}
                  className="text-xs font-semibold text-[#C86D24] hover:underline whitespace-nowrap cursor-pointer"
                >
                  عرض جميع الأقسام
                </button>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-3">
                {categories.map((cat) => {
                  const isActive = activePage === 'store' && selectedCategory === cat.id;
                  const displayName = isEn
                    ? CATEGORY_EN_MAP[cat.id]?.name || cat.nameAr
                    : cat.nameAr;
                  const displayDesc = isEn
                    ? CATEGORY_EN_MAP[cat.id]?.shortDesc || cat.shortDesc
                    : cat.shortDesc;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        onSelectCategory(cat.id);
                        onNavigate('store');
                        onToggleCategories(false);
                      }}
                      className={`group flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 p-2 sm:p-3 rounded-xl border text-start transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-[#13202C] text-white border-[#13202C]'
                          : 'bg-white text-[#13202C] border-slate-200/80 hover:border-[#C86D24] hover:shadow-xs'
                      }`}
                    >
                      <div className="sanad-cat-icon-surface w-full h-26 sm:w-16 sm:h-16 rounded-xl border p-2 overflow-hidden shrink-0 flex items-center justify-center">
                        <img
                          src={cat.imageUrl}
                          alt={displayName}
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-contain mix-blend-multiply group-hover:scale-110 transition-transform duration-300"
                        />
                      </div>
                      <div className="min-w-0 flex-1 w-full">
                        <div className="text-[13px] sm:text-sm font-bold leading-snug whitespace-normal break-words">
                          {displayName}
                        </div>
                        <div
                          className={`text-[11px] sm:text-xs leading-relaxed line-clamp-2 mt-1 ${
                            isActive ? 'text-slate-300' : 'text-slate-500'
                          }`}
                        >
                          {displayDesc}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
