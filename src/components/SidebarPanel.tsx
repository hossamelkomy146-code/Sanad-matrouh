import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Award,
  Building2,
  ChevronDown,
  ChevronLeft,
  Coffee,
  KeyRound,
  LogOut,
  MapPin,
  MessageSquare,
  PhoneCall,
  RotateCcw,
  ShieldCheck,
  Store,
  UserPlus,
  Users,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { UserProfile } from '../types';
import { ActivePage } from './StoreHeader';
import { PWAInstallButton } from './PWAInstallButton';
import { PartnerShowcaseItem } from './WebsiteSections';
import { LanguageToggleButton } from './LanguageToggleButton';
import { ThemeColorPicker } from './ThemeColorPicker';
import { useLanguage } from '../i18n/LanguageContext';

interface SidebarPanelProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
  userUid: string | null;
  userEmail: string | null;
  userDisplayName: string | null;
  userProfile: UserProfile | null;
  isSupervisor: boolean;
  isSiteOwner: boolean;
  isCeo?: boolean;
  isCfo?: boolean;
  isInternalHr?: boolean;
  isCustomerService?: boolean;
  canAccessCustomerService?: boolean;
  isApprovedMerchant?: boolean;
  isCourier?: boolean;
  isHrRep?: boolean;
  unreadMerchantOrdersCount?: number;
  unreadCourierOrdersCount?: number;
  activePage: ActivePage;
  onNavigate: (page: ActivePage) => void;
  onRequestAuth: () => void;
  onSignOut: () => void;
  wishlistCount: number;
  pendingGameyaCount?: number;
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
  onOpenCareersService?: () => void;
  onOpenCareersAdmin?: () => void;
  loyaltyPoints?: number;
  partners?: PartnerShowcaseItem[];
  onSelectPartner?: (partner: PartnerShowcaseItem) => void;
}

export function SidebarPanel({
  mobileOpen,
  onCloseMobile,
  userUid,
  isSupervisor,
  isSiteOwner,
  isCeo = false,
  isCfo = false,
  isInternalHr = false,
  isCustomerService = false,
  canAccessCustomerService = false,
  isHrRep = false,
  activePage,
  onNavigate,
  onSignOut,
  wishlistCount,
  onOpenCareersService,
  loyaltyPoints = 0,
  partners = [],
  onSelectPartner,
}: SidebarPanelProps) {
  const { dir, isEn } = useLanguage();
  const [partnersOpen, setPartnersOpen] = useState(false);
  const [partnerFilter, setPartnerFilter] = useState<'all' | 'shop' | 'food'>('all');

  const shopPartnersCount = partners.filter((p) => p.businessType === 'shop').length;
  const foodPartnersCount = partners.filter(
    (p) => p.businessType === 'restaurant' || p.businessType === 'cafe'
  ).length;
  const visiblePartners = partners.filter((p) => {
    if (partnerFilter === 'shop') return p.businessType === 'shop';
    if (partnerFilter === 'food')
      return p.businessType === 'restaurant' || p.businessType === 'cafe';
    return true;
  });

  useEffect(() => {
    if (!mobileOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [mobileOpen]);

  function openDedicatedPage(page: ActivePage) {
    onNavigate(page);
    onCloseMobile();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const sidebarContent = (
    <div className="flex flex-col w-full h-full bg-white border-l border-slate-200 overflow-hidden">
      {/* Mobile Header */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 lg:hidden">
        <span className="font-display text-lg font-bold text-[#13202C]">القائمة والمعلومات</span>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="إغلاق القائمة الجانبية"
          className="p-2 text-slate-500 hover:text-[#13202C] rounded-lg cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Scrollable Sidebar Body */}
      <div className="flex-1 overflow-y-auto divide-y divide-slate-200">
        {/* Collapsible Sanad Services Trigger: خدمات سند (Popups ONLY on click: المتجر · سند عيادة · سند جمعية · سند كاش) */}
        <div className="px-4 py-3.5 bg-[#F8F9FA]/80 space-y-2.5">
          <LanguageToggleButton variant="sidebar" />
          <ThemeColorPicker variant="sidebar" />
          {/* Quick Access: شركائنا */}
          <button
            type="button"
            onClick={() => setPartnersOpen((prev) => !prev)}
            aria-expanded={partnersOpen}
            className={`w-full inline-flex items-center justify-between gap-1.5 px-3 py-2.5 text-xs font-bold rounded-xl text-center transition-colors cursor-pointer border ${
              partnersOpen
                ? 'bg-[#13202C] text-white border-[#13202C] shadow-xs'
                : 'bg-white text-[#13202C] border-slate-200 hover:border-[#C86D24] hover:text-[#C86D24]'
            }`}
          >
            <span className="inline-flex items-center gap-2">
              <Store className="w-4 h-4 shrink-0" />
              <span>شركائنا</span>
              {partners.length > 0 && (
                <span
                  className={`font-mono-nums text-[10px] font-bold px-1.5 py-0.5 rounded-full leading-none ${
                    partnersOpen ? 'bg-[#C86D24] text-white' : 'bg-amber-100 text-[#9A4E12]'
                  }`}
                >
                  {partners.length}
                </span>
              )}
            </span>
            <ChevronDown
              className={`w-3.5 h-3.5 transition-transform ${partnersOpen ? 'rotate-180' : ''}`}
            />
          </button>

          {/* Group Office Order Shortcut */}
          <button
            type="button"
            onClick={() => openDedicatedPage('group_order')}
            className={`w-full inline-flex items-center justify-between gap-2 px-3 py-2.5 text-xs font-extrabold rounded-xl transition-colors cursor-pointer border ${
              activePage === 'group_order'
                ? 'bg-[#13202C] text-white border-[#13202C] shadow-xs'
                : 'bg-gradient-to-l from-amber-50 to-white text-[#13202C] border-amber-200 hover:border-[#C86D24]'
            }`}
          >
            <span className="inline-flex items-center gap-2">
              <Users
                className={`w-4 h-4 shrink-0 ${
                  activePage === 'group_order' ? 'text-[#F59E0B]' : 'text-[#C86D24]'
                }`}
              />
              <span>الطلب الجماعي لموظفي القسم</span>
            </span>
            <span
              className={`text-[10px] font-bold px-1.5 py-0.5 rounded leading-none ${
                activePage === 'group_order'
                  ? 'bg-[#C86D24] text-white'
                  : 'bg-amber-100 text-[#9A4E12]'
              }`}
            >
              جديد
            </span>
          </button>

          {/* Sanad Loyalty Points & Referral Rewards Shortcut */}
          <button
            type="button"
            onClick={() => openDedicatedPage('loyalty')}
            className={`w-full inline-flex items-center justify-between gap-2 px-3 py-2.5 text-xs font-extrabold rounded-xl transition-colors cursor-pointer border ${
              activePage === 'loyalty'
                ? 'bg-[#13202C] text-white border-[#13202C] shadow-xs'
                : 'bg-white text-[#13202C] border-slate-200 hover:border-[#C86D24] hover:text-[#C86D24]'
            }`}
          >
            <span className="inline-flex items-center gap-2 min-w-0">
              <Award
                className={`w-4 h-4 shrink-0 ${
                  activePage === 'loyalty' ? 'text-[#F59E0B]' : 'text-[#C86D24]'
                }`}
              />
              <span className="truncate">نقاط سند ومكافآت الإحالة</span>
            </span>
            {loyaltyPoints > 0 ? (
              <span
                className={`font-mono-nums text-[10px] font-extrabold px-1.5 py-0.5 rounded leading-none shrink-0 ${
                  activePage === 'loyalty'
                    ? 'bg-[#C86D24] text-white'
                    : 'bg-amber-100 text-[#9A4E12]'
                }`}
              >
                {loyaltyPoints}
              </span>
            ) : (
              <span
                className={`text-[10px] font-bold px-1.5 py-0.5 rounded leading-none shrink-0 ${
                  activePage === 'loyalty'
                    ? 'bg-[#C86D24] text-white'
                    : 'bg-emerald-50 text-emerald-700'
                }`}
              >
                +200
              </span>
            )}
          </button>
        </div>

        {/* Collapsible Partners Directory (Only Expanded When Clicked) */}
        {partnersOpen && (
          <div className="p-4 bg-[#FAFAF8] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Store className="w-4 h-4 text-[#C86D24]" />
                <span className="font-display text-sm font-bold text-[#13202C]">شركائنا</span>
              </div>
              <button
                type="button"
                onClick={() => setPartnersOpen(false)}
                className="text-[11px] font-semibold text-slate-500 hover:text-[#13202C] cursor-pointer"
              >
                إغلاق
              </button>
            </div>

            {partners.length > 0 && shopPartnersCount > 0 && foodPartnersCount > 0 && (
              <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200">
                <button
                  type="button"
                  onClick={() => setPartnerFilter('all')}
                  className={`px-2 py-1.5 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                    partnerFilter === 'all'
                      ? 'bg-white text-[#13202C] shadow-xs'
                      : 'text-slate-600 hover:text-[#13202C]'
                  }`}
                >
                  الكل ({partners.length})
                </button>
                <button
                  type="button"
                  onClick={() => setPartnerFilter('shop')}
                  className={`px-2 py-1.5 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                    partnerFilter === 'shop'
                      ? 'bg-white text-[#13202C] shadow-xs'
                      : 'text-slate-600 hover:text-[#13202C]'
                  }`}
                >
                  التجار ({shopPartnersCount})
                </button>
                <button
                  type="button"
                  onClick={() => setPartnerFilter('food')}
                  className={`px-2 py-1.5 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                    partnerFilter === 'food'
                      ? 'bg-white text-[#13202C] shadow-xs'
                      : 'text-slate-600 hover:text-[#13202C]'
                  }`}
                >
                  المطاعم ({foodPartnersCount})
                </button>
              </div>
            )}

            {visiblePartners.length === 0 ? (
              <div className="bg-white border border-dashed border-slate-200 rounded-xl p-4 text-center space-y-2.5">
                <p className="text-xs text-slate-600 leading-relaxed">
                  فور اعتماد أي تاجر أو مطعم أو كافيه يظهر تلقائياً هنا في قائمة شركائنا.
                </p>
                <button
                  type="button"
                  onClick={() => openDedicatedPage('merchant')}
                  className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-xs font-bold rounded-lg transition-colors cursor-pointer"
                >
                  <Store className="w-4 h-4" />
                  <span>انضم إلينا الآن</span>
                </button>
              </div>
            ) : (
              <div className="space-y-2 max-h-72 overflow-y-auto pl-0.5">
                {visiblePartners.map((partner) => {
                  const isRestaurant = partner.businessType === 'restaurant';
                  const isCafe = partner.businessType === 'cafe';
                  const typeLabel = isRestaurant ? 'مطعم' : isCafe ? 'كافيه' : 'تاجر';
                  const badgeClasses = isRestaurant
                    ? 'bg-orange-50 text-orange-800 border-orange-200'
                    : isCafe
                      ? 'bg-amber-50 text-amber-800 border-amber-200'
                      : 'bg-sky-50 text-sky-800 border-sky-200';

                  return (
                    <button
                      key={partner.merchantId}
                      type="button"
                      onClick={() => {
                        onSelectPartner?.(partner);
                        onCloseMobile();
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="w-full group text-right bg-white hover:bg-amber-50/40 border border-slate-200 hover:border-[#C86D24] rounded-xl p-2 flex items-center gap-2.5 transition-all cursor-pointer"
                    >
                      <div className="w-11 h-11 rounded-lg overflow-hidden bg-slate-100 border border-slate-200/80 flex items-center justify-center shrink-0">
                        {partner.imageUrl ? (
                          <img
                            src={partner.imageUrl}
                            alt={partner.name}
                            loading="lazy"
                            className="w-full h-full object-cover"
                          />
                        ) : isRestaurant ? (
                          <UtensilsCrossed className="w-5 h-5 text-orange-500/80" />
                        ) : isCafe ? (
                          <Coffee className="w-5 h-5 text-amber-600/80" />
                        ) : (
                          <Store className="w-5 h-5 text-sky-600/80" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0 space-y-0.5">
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="font-display text-xs font-extrabold text-[#13202C] group-hover:text-[#C86D24] truncate">
                            {partner.name}
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold border shrink-0 ${badgeClasses}`}
                          >
                            {typeLabel}
                          </span>
                        </div>
                        {partner.address && (
                          <div className="flex items-center gap-1 text-[10px] text-slate-500 truncate">
                            <MapPin className="w-3 h-3 shrink-0 text-slate-400" />
                            <span className="truncate">{partner.address}</span>
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Quick Mobile Page Navigation */}
        <div className="px-4 py-3.5 md:hidden">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => openDedicatedPage('store')}
              className={`px-3 py-2 text-xs font-semibold rounded-lg text-center cursor-pointer ${
                activePage === 'store'
                  ? 'bg-[#13202C] text-white'
                  : 'bg-slate-100 text-slate-700'
              }`}
            >
              المتجر الرئيسي
            </button>
            <button
              type="button"
              onClick={() => openDedicatedPage('wishlist')}
              className={`px-3 py-2 text-xs font-semibold rounded-lg text-center cursor-pointer ${
                activePage === 'wishlist'
                  ? 'bg-[#13202C] text-white'
                  : 'bg-slate-100 text-slate-700'
              }`}
            >
              المفضلة {wishlistCount > 0 ? `(${wishlistCount})` : ''}
            </button>
            <button
              type="button"
              onClick={() => openDedicatedPage('track')}
              className={`px-3 py-2 text-xs font-semibold rounded-lg text-center cursor-pointer ${
                activePage === 'track'
                  ? 'bg-[#C86D24] text-white'
                  : 'bg-amber-50 text-[#13202C] border border-amber-200'
              }`}
            >
              تتبع الطلبات
            </button>
            <button
              type="button"
              onClick={() => openDedicatedPage('orders')}
              className={`px-3 py-2 text-xs font-semibold rounded-lg text-center cursor-pointer ${
                activePage === 'orders'
                  ? 'bg-[#13202C] text-white'
                  : 'bg-slate-100 text-slate-700'
              }`}
            >
              طلباتي وكشف الحساب
            </button>
            {(isHrRep || isSiteOwner || isCeo) && (
              <button
                type="button"
                onClick={() => openDedicatedPage('hr')}
                className={`px-3 py-2 text-xs font-semibold rounded-lg text-center cursor-pointer ${
                  activePage === 'hr'
                    ? 'bg-[#C86D24] text-white'
                    : 'bg-sky-50 text-sky-900 border border-sky-200'
                }`}
              >
                بوابة HR الشركات
              </button>
            )}
            {(canAccessCustomerService || isCustomerService || isSiteOwner || isCeo) && (
              <button
                type="button"
                onClick={() => openDedicatedPage('customer_service')}
                className={`px-3 py-2 text-xs font-bold rounded-lg text-center cursor-pointer ${
                  activePage === 'customer_service'
                    ? 'bg-sky-700 text-white'
                    : 'bg-sky-50 text-sky-900 border border-sky-200'
                }`}
              >
                خدمة العملاء
              </button>
            )}
            {(isInternalHr || isSiteOwner || isCeo) && (
              <button
                type="button"
                onClick={() => openDedicatedPage('internal_hr')}
                className={`px-3 py-2 text-xs font-bold rounded-lg text-center cursor-pointer ${
                  activePage === 'internal_hr'
                    ? 'bg-teal-700 text-white'
                    : 'bg-teal-50 text-teal-900 border border-teal-200'
                }`}
              >
                HR الشركة
              </button>
            )}
            {isSupervisor && (
              <button
                type="button"
                onClick={() => openDedicatedPage('supervisor')}
                className={`px-3 py-2 text-xs font-semibold rounded-lg text-center cursor-pointer ${
                  activePage === 'supervisor'
                    ? 'bg-[#13202C] text-white'
                    : 'bg-slate-100 text-slate-700'
                }`}
              >
                لوحة المشرفين
              </button>
            )}
            {(isSiteOwner || isCeo) && (
              <button
                type="button"
                onClick={() => openDedicatedPage('owner')}
                className={`px-3 py-2 text-xs font-semibold rounded-lg text-center cursor-pointer ${
                  activePage === 'owner'
                    ? 'bg-[#13202C] text-white'
                    : 'bg-slate-100 text-slate-700'
                }`}
              >
                {isSiteOwner ? 'لوحة صاحب الموقع' : 'لوحة CEO'}
              </button>
            )}
            {(isSiteOwner || isCfo) && (
              <>
                <button
                  type="button"
                  onClick={() => openDedicatedPage('cfo')}
                  className={`px-3 py-2 text-xs font-bold rounded-lg text-center cursor-pointer ${
                    activePage === 'cfo'
                      ? 'bg-emerald-800 text-white'
                      : 'bg-emerald-50 text-emerald-900 border border-emerald-200'
                  }`}
                >
                  المدير المالي (CFO)
                </button>
                <button
                  type="button"
                  onClick={() => openDedicatedPage('app_profits')}
                  className={`px-3 py-2 text-xs font-bold rounded-lg text-center cursor-pointer ${
                    activePage === 'app_profits'
                      ? 'bg-emerald-700 text-white'
                      : 'bg-emerald-50 text-emerald-900 border border-emerald-200'
                  }`}
                >
                  أرباح التطبيق 5%
                </button>
              </>
            )}
          </div>
        </div>

        {/* Dedicated Page Links ONLY (No Inline Data): من نحن · تواصل معنا · سياسة الخصوصية */}
        <div className="p-4 space-y-2">
          <div className="text-[11px] font-bold text-slate-500 px-1">معلومات الشركة والدعم</div>

          <button
            type="button"
            onClick={() => openDedicatedPage('about')}
            className={`w-full flex items-center justify-between gap-3 px-3.5 py-3 rounded-xl border text-right transition-colors cursor-pointer ${
              activePage === 'about'
                ? 'bg-[#13202C] text-white border-[#13202C] shadow-xs'
                : 'bg-[#F8F9FA] text-[#13202C] border-slate-200/80 hover:border-[#C86D24] hover:bg-white'
            }`}
          >
            <span className="inline-flex items-center gap-2.5 text-xs font-bold">
              <Building2
                className={`w-4 h-4 shrink-0 ${
                  activePage === 'about' ? 'text-[#F59E0B]' : 'text-[#C86D24]'
                }`}
              />
              <span>من نحن</span>
            </span>
            <ChevronLeft
              className={`w-4 h-4 shrink-0 ${
                activePage === 'about' ? 'text-white/80' : 'text-slate-400'
              }`}
            />
          </button>

          <button
            type="button"
            onClick={() => openDedicatedPage('return_policy')}
            className={`w-full flex items-center justify-between gap-3 px-3.5 py-3 rounded-xl border text-right transition-colors cursor-pointer ${
              activePage === 'return_policy'
                ? 'bg-[#13202C] text-white border-[#13202C] shadow-xs'
                : 'bg-[#F8F9FA] text-[#13202C] border-slate-200/80 hover:border-[#C86D24] hover:bg-white'
            }`}
          >
            <span className="inline-flex items-center gap-2.5 text-xs font-bold">
              <RotateCcw
                className={`w-4 h-4 shrink-0 ${
                  activePage === 'return_policy' ? 'text-[#F59E0B]' : 'text-[#C86D24]'
                }`}
              />
              <span>سياسة الاسترجاع</span>
            </span>
            <ChevronLeft
              className={`w-4 h-4 shrink-0 ${
                activePage === 'return_policy' ? 'text-white/80' : 'text-slate-400'
              }`}
            />
          </button>

          {/* انضم لفريق سند — وظائف خدمات سند والوظائف الإدارية */}
          <button
            type="button"
            onClick={() => {
              onCloseMobile();
              if (onOpenCareersService) {
                onOpenCareersService();
              } else {
                openDedicatedPage('careers');
              }
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className={`w-full flex items-center justify-between gap-3 px-3.5 py-3 rounded-xl border text-right transition-colors cursor-pointer ${
              activePage === 'careers'
                ? 'bg-[#C86D24] text-white border-[#C86D24] shadow-xs'
                : 'bg-amber-50/70 text-[#13202C] border-amber-200 hover:border-[#C86D24] hover:bg-amber-50'
            }`}
          >
            <span className="inline-flex items-center gap-2.5 text-xs font-extrabold">
              <UserPlus
                className={`w-4 h-4 shrink-0 ${
                  activePage === 'careers' ? 'text-white' : 'text-[#C86D24]'
                }`}
              />
              <span>انضم لفريق سند (وظائف وخدمات)</span>
            </span>
            <ChevronLeft
              className={`w-4 h-4 shrink-0 ${
                activePage === 'careers' ? 'text-white/90' : 'text-[#C86D24]'
              }`}
            />
          </button>

          <button
            type="button"
            onClick={() => openDedicatedPage('contact')}
            className={`w-full flex items-center justify-between gap-3 px-3.5 py-3 rounded-xl border text-right transition-colors cursor-pointer ${
              activePage === 'contact'
                ? 'bg-[#13202C] text-white border-[#13202C] shadow-xs'
                : 'bg-[#F8F9FA] text-[#13202C] border-slate-200/80 hover:border-[#C86D24] hover:bg-white'
            }`}
          >
            <span className="inline-flex items-center gap-2.5 text-xs font-bold">
              <MessageSquare
                className={`w-4 h-4 shrink-0 ${
                  activePage === 'contact' ? 'text-[#F59E0B]' : 'text-[#C86D24]'
                }`}
              />
              <span>تواصل معنا</span>
            </span>
            <ChevronLeft
              className={`w-4 h-4 shrink-0 ${
                activePage === 'contact' ? 'text-white/80' : 'text-slate-400'
              }`}
            />
          </button>

          {userUid && (
            <button
              type="button"
              onClick={() => openDedicatedPage('activity_log')}
              className={`w-full flex items-center justify-between gap-3 px-3.5 py-3 rounded-xl border text-right transition-colors cursor-pointer ${
                activePage === 'activity_log'
                  ? 'bg-[#13202C] text-white border-[#13202C] shadow-xs'
                  : 'bg-[#F8F9FA] text-[#13202C] border-slate-200/80 hover:border-[#C86D24] hover:bg-white'
              }`}
            >
              <span className="inline-flex items-center gap-2.5 text-xs font-bold">
                <KeyRound
                  className={`w-4 h-4 shrink-0 ${
                    activePage === 'activity_log' ? 'text-[#F59E0B]' : 'text-[#C86D24]'
                  }`}
                />
                <span>سجل النشاط والأجهزة المرتبطة</span>
              </span>
              <ChevronLeft
                className={`w-4 h-4 shrink-0 ${
                  activePage === 'activity_log' ? 'text-white/80' : 'text-slate-400'
                }`}
              />
            </button>
          )}

          <button
            type="button"
            onClick={() => openDedicatedPage('privacy')}
            className={`w-full flex items-center justify-between gap-3 px-3.5 py-3 rounded-xl border text-right transition-colors cursor-pointer ${
              activePage === 'privacy'
                ? 'bg-[#13202C] text-white border-[#13202C] shadow-xs'
                : 'bg-[#F8F9FA] text-[#13202C] border-slate-200/80 hover:border-[#C86D24] hover:bg-white'
            }`}
          >
            <span className="inline-flex items-center gap-2.5 text-xs font-bold">
              <ShieldCheck
                className={`w-4 h-4 shrink-0 ${
                  activePage === 'privacy' ? 'text-[#F59E0B]' : 'text-[#C86D24]'
                }`}
              />
              <span>الأمان والخصوصية</span>
            </span>
            <ChevronLeft
              className={`w-4 h-4 shrink-0 ${
                activePage === 'privacy' ? 'text-white/80' : 'text-slate-400'
              }`}
            />
          </button>

          <button
            type="button"
            onClick={() => openDedicatedPage('important_numbers')}
            className={`w-full flex items-center justify-between gap-3 px-3.5 py-3 rounded-xl border text-right transition-colors cursor-pointer ${
              activePage === 'important_numbers'
                ? 'bg-[#13202C] text-white border-[#13202C] shadow-xs'
                : 'bg-[#F8F9FA] text-[#13202C] border-slate-200/80 hover:border-[#C86D24] hover:bg-white'
            }`}
          >
            <span className="inline-flex items-center gap-2.5 text-xs font-bold">
              <PhoneCall
                className={`w-4 h-4 shrink-0 ${
                  activePage === 'important_numbers' ? 'text-[#F59E0B]' : 'text-[#C86D24]'
                }`}
              />
              <span>أرقام تخصك</span>
            </span>
            <ChevronLeft
              className={`w-4 h-4 shrink-0 ${
                activePage === 'important_numbers' ? 'text-white/80' : 'text-slate-400'
              }`}
            />
          </button>
        </div>

        {/* PWA Install Action */}
        <div className="p-4">
          <PWAInstallButton variant="sidebar" />
        </div>
      </div>

      {/* Sidebar Footer Trust Line & Logout */}
      <div className="px-5 py-3.5 border-t border-slate-200 bg-[#F8F9FA] flex items-center justify-between gap-2 text-[11px] text-slate-500">
        <div className="min-w-0">
          <div className="font-semibold text-[#13202C] truncate">
            شركة سند للتوريدات · منذ 2022
          </div>
          <div className="mt-0.5 truncate">طبقاً لأحكام الشريعة الإسلامية</div>
        </div>
        {userUid && (
          <button
            type="button"
            onClick={() => {
              onCloseMobile();
              onSignOut();
            }}
            aria-label="تسجيل الخروج"
            title="تسجيل الخروج"
            className="inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-semibold text-rose-700 bg-white border border-rose-200 rounded-lg hover:bg-rose-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>خروج</span>
          </button>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Persistent Desktop Right Sidebar */}
      <aside className="hidden lg:block w-[320px] xl:w-[340px] shrink-0 sticky top-16 h-[calc(100vh-4rem)]">
        {sidebarContent}
      </aside>

      {/* Mobile Slide-Over Sidebar Drawer — Pinned Flush to Right Edge */}
      <AnimatePresence>
        {mobileOpen && (
          <div
            dir={dir}
            className="fixed inset-0 z-50 lg:hidden"
            role="dialog"
            aria-modal="true"
            aria-label={isEn ? 'Sidebar Menu' : 'القائمة الجانبية'}
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 bg-[#13202C]/55 backdrop-blur-[1px]"
              onClick={onCloseMobile}
              aria-hidden="true"
            />
            <motion.div
              initial={{ x: isEn ? '-100%' : '100%' }}
              animate={{ x: 0 }}
              exit={{ x: isEn ? '-100%' : '100%' }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              className={`fixed top-0 bottom-0 z-10 w-[86vw] max-w-[340px] h-[100dvh] shadow-2xl overflow-hidden ${
                isEn ? 'left-0' : 'right-0'
              }`}
            >
              {sidebarContent}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
