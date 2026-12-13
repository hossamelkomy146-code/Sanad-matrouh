import { Suspense, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { onAuthStateChanged, signOut, User as FirebaseUser } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { ArrowUpDown, Ban, BellRing, Bike, Building2, CalendarCheck2, Car, CarFront, CheckCircle2, ChevronDown, Clock, Coins, CreditCard, Droplets, Eye, Flame, HeartPulse, KeyRound, Laptop, Lock, LogIn, Mail, MapPin, MessageSquare, Package, Phone, Search, ShieldAlert, ShieldCheck, ShoppingBag, SlidersHorizontal, Smartphone, Sparkles, Star, Stethoscope, Store, Tag, Truck, UserCheck, UtensilsCrossed, Volume2, VolumeX, Wrench, X } from 'lucide-react';
import { auth, db, handleFirestoreError, OperationType } from './lib/firebase';
import { DEFAULT_PROMOTIONS, mergeActiveHeroSlides, SANAD_LOGO_URL } from './data/catalogData';
import { useSeedCatalog } from './hooks/useSeedCatalog';
import { useDarkMode } from './hooks/useDarkMode';
import { useSanadRolePermissions } from './hooks/useSanadRolePermissions';
import { useUnifiedNotifications } from './hooks/useUnifiedNotifications';
import { useHomeServicesRealtime } from './hooks/useHomeServicesRealtime';
import { useAppHashRouting } from './hooks/useAppHashRouting';
import { usePartnerRoleProfiles } from './hooks/usePartnerRoleProfiles';
import { useStorefrontPublicFeed } from './hooks/useStorefrontPublicFeed';
import {
  dedupePublicFetch,
  getCachedPublicData,
  setCachedPublicData,
} from './utils/firestorePublicCache';
import {
  CART_STORAGE_KEY,
  GUEST_BROWSING_SESSION_KEY,
  GUEST_WISHLIST_KEY,
  hasSavedEnteredSession,
  LAST_ROUTE_STORAGE_KEY,
  loadSavedCart,
  parseHashRoute,
  PAYMENT_OPTIONS,
  setSavedEnteredSession,
  SPLASH_SEEN_SESSION_KEY,
  StoredCartEntry,
  VALID_ID_REGEX,
} from './utils/appRouting';
import { AppStatusBanners, GmpQuotaBanner, GuestLoginPromptModal } from './components/AppStatusBanners';
import { calculateCartFinancials, calculateFinalUnitPrice, formatEGP } from './utils/pricing';
import { FEATURE_FLAGS } from './utils/featureFlags';
import { useStoreShippingSettings } from './utils/storeShipping';
import { formatPickupSourcesShort } from './utils/orderPickupSources';
import { interleaveProductsRandomly } from './utils/productDiscovery';
import { matchesProductQuery } from './utils/arabicSearch';
import {
  extractPaymobCallbackParamsFromUrl,
  verifyPaymobCallbackParams,
} from './utils/paymob';
import {
  APARTMENT_BOOKING_PERIOD_LABELS,
  APARTMENT_BOOKING_STATUS_META,
  APARTMENT_RENTAL_TYPE_LABELS,
  ApartmentBooking,
  ApartmentBookingStatus,
  ApartmentListing,
  ApartmentWantedOffer,
  ApartmentWantedRequest,
  CarDriver,
  CarIntercityRequest,
  CarSaleInquiry,
  CarSaleListing,
  CartItem,
  CategoryId,
  CLEANING_PACKAGES_META,
  CLEANING_STATUS_META,
  CleaningRequest,
  CleaningStatus,
  CLINIC_VISIT_TYPE_LABELS,
  ClinicBooking,
  ClinicChat,
  ClinicDoctor,
  CRAFTSMAN_TRADE_META,
  CraftsmanProvider,
  CraftsmanRequest,
  emailToId,
  EMPLOYEE_VERIFICATION_META,
  EmployeeVerification,
  EmployeeVerificationStatus,
  ErrandDelivery,
  formatWeightLabel,
  GAMEYA_STATUS_META,
  GameyaStatus,
  GameyaSubscription,
  getCategoryName,
  GroupOrder,
  GroupOrderItem,
  hasSupervisorScope,
  HOME_CARE_SERVICES_META,
  HOME_CARE_STATUS_META,
  HomeCareRequest,
  HomeCareStatus,
  isActiveStaffProfile,
  isCeoProfile,
  isCfoProfile,
  isCustomerServiceProfile,
  isGeneralSupervisorProfile,
  isInternalHrProfile,
  isOperationalSupervisorProfile,
  isWeightBasedProduct,
  LAUNDRY_STATUS_META,
  LaundryRequest,
  LaundryStatus,
  LostFoundClaim,
  MealAddonOption,
  MealSizeOption,
  Merchant,
  MerchantOrder,
  MerchantRatingSummary,
  MerchantType,
  Order,
  ORDER_STATUS_META,
  OrderStatus,
  PAYMENT_METHOD_LABELS,
  PaymentMethod,
  Product,
  ProductRatingSummary,
  PromotionNotification,
  PublicPartner,
  RecurringShoppingList,
  RestaurantProfile,
  RestaurantPromoSlide,
  RestockReminder,
  ROADSIDE_SERVICE_META,
  RoadsideProvider,
  RoadsideRequest,
  SanadNotification,
  isGroceryProductCategory,
  isGrocerySubcategory,
  isSiteOwnerEmail,
  StandaloneSupervisorPage,
  STORE_CATEGORIES,
  StoreCategory,
  Supervisor,
  Courier,
  HeroSlide,
  HrRepresentative,
  SupportThread,
  syncDynamicCategories,
  UserActivityLog,
  UserProfile,
  DEFAULT_WATER_TANKER_PROXIMITY_METERS,
  formatProximityDistanceAr,
  WaterTankerDriver,
  WaterTankerRequest,
  WaterTankerRequestStatus,
  WEIGHT_BASED_CATEGORIES,
  JobApplicationTrack,
} from './types';
import { haversineDistanceKm } from './utils/matrouhGeo';
import { syncServicePaymentStatusMirror } from './utils/servicePayments';
import { ErrorBoundary } from './components/ErrorBoundary';
import { useLanguage } from './i18n/LanguageContext';
import { SplashIntro } from './components/SplashIntro';
import { ActivePage, StoreHeader } from './components/StoreHeader';
import { SidebarPanel } from './components/SidebarPanel';
import { HeroBannerCarousel } from './components/HeroBannerCarousel';
import { TopShoppingCategoriesStrip } from './components/TopShoppingCategoriesStrip';
import {
  HomePharmacyShowcase,
  HomeRestaurantsStrip,
} from './components/HomeRestaurantsAndPharmacyShowcase';
import type { PharmacyGroupId } from './data/pharmacyMedicinesProducts';
import { PriceBudgetFilter, SearchAutocompleteInput } from './components/SearchAutocompleteInput';
import { ProductCard } from './components/ProductCard';
import { OfferCountdownTimer } from './components/OfferCountdownTimer';
import type { SupervisorTab } from './components/SupervisorDashboard';
import type { OwnerSectionId } from './components/OwnerDashboard';
import type { MerchantWorkspaceTab } from './components/MerchantPortalView';
import type { ClinicSubTab } from './components/SanadClinicView';
import type { SanadCarTab } from './components/SanadCarView';
import type { SanadRoadsideTab } from './components/SanadRoadsideView';
import type { SanadWaterTab } from './components/SanadWaterTankerView';
import type { SanadCarSalesTab } from './components/SanadCarSalesView';
import type { SanadLostFoundTab } from './components/SanadLostFoundView';
import type { SanadApartmentsTab } from './components/SanadApartmentsView';
import type { SanadHomeCareTab } from './components/SanadHomeCareView';
import type { PrelinkedCleaningApartment, SanadCleaningTab } from './components/SanadCleaningView';
import type { SanadLaundryTab } from './components/SanadLaundryView';
import { MobileBottomNav } from './components/MobileBottomNav';
import { AppUpdateBanner } from './components/AppUpdateBanner';
import { RecentlyViewedStrip } from './components/RecentlyViewedStrip';
import {
  clearRecentlyViewedProducts,
  getNotificationPreferences,
  loadRecentlyViewedIds,
  recordRecentlyViewedProduct,
  triggerHaptic,
} from './utils/appExperience';
import {
  buildCustomizedCartKey,
  hasMealCustomizations,
} from './utils/restaurantHelpers';
import type { AbandonedCartAlertInfo } from './components/PromotionsCenter';
import {
  buildGameyaStatusAlertMessage,
  buildOrderStatusAlertMessage,
  buildVerificationStatusAlertMessage,
  buildWelcomeMessage,
  GameyaStatusNotificationItem,
  getNotificationPermissionState,
  getSavedWelcomeNotification,
  loadGameyaStatusAlerts,
  loadOrderStatusAlerts,
  loadVerificationStatusAlerts,
  checkAndNotifyDueInstallments,
  OrderStatusNotificationItem,
  playAdminAlertChime,
  playSecurityAlertChime,
  playWaterProximityAlertChime,
  registerBackgroundNotificationSync,
  requestMobileNotificationPermission,
  requestRestockNotificationPermission,
  SavedWelcomeNotification,
  saveGameyaStatusAlerts,
  saveOrderStatusAlerts,
  saveVerificationStatusAlerts,
  saveWelcomeNotificationRecord,
  sendTestMobileOfferNotification,
  setupDefaultMobileNotifications,
  showAbandonedCartNotification,
  showClinicBookingConfirmedNotification,
  showClinicBookingRequestNotification,
  showCourierAssignedOrderNotification,
  showEscalatedVerificationToOwnerNotification,
  showGameyaStatusUpdateNotification,
  showMerchantNewOrderNotification,
  showMobileOfferNotification,
  showApartmentBookingStatusNotification,
  showCleaningStatusNotification,
  showHomeCareStatusNotification,
  showLaundryStatusNotification,
  showNewApartmentBookingNotification,
  showNewApartmentListingNotification,
  showNewApartmentWantedNotification,
  showNewApartmentWantedOfferNotification,
  showNewCarSaleInquiryNotification,
  showNewCarSaleListingNotification,
  showNewCleaningRequestNotification,
  showNewDeviceLoginNotification,
  showNewGameyaRequestNotification,
  showNewHomeCareRequestNotification,
  showNewLaundryRequestNotification,
  showNewLostFoundClaimNotification,
  showNewMerchantRequestNotification,
  showNewOrderSupervisorNotification,
  showNewSupportThreadNotification,
  showNewVerificationRequestNotification,
  showNewWaterTankerRequestNotification,
  showOrderStatusNotification,
  showRestockReminderNotification,
  showVerificationStatusUpdateNotification,
  showWaterTankerApproachingNotification,
  showWaterTankerCustomerReadyNotification,
  showWaterTankerDriverDispatchNotification,
  showWelcomeAccountNotification,
  syncAppIconBadge,
  syncBackgroundNotificationStateToSW,
  VerificationStatusNotificationItem,
} from './utils/mobileNotifications';
import {
  AbandonedCartMeta,
  buildCartSignature,
  formatAbandonedDuration,
  formatCartReminderCountdown,
  isCartAbandonedOver24h,
  loadAbandonedCartMeta,
  saveAbandonedCartMeta,
  shouldTriggerAbandonedCartNotification,
} from './utils/abandonedCartReminder';
import {
  DAY_MS,
  formatRestockDaysLabel,
  GUEST_RESTOCK_REMINDERS_KEY,
  loadGuestRestockReminders,
  saveGuestRestockReminders,
} from './utils/restockReminders';
import {
  AUTO_PROMO_FIRST_DELAY_MS,
  AutoPromoState,
  buildNextEncouragingPromo,
  formatNextAutoPromoCountdown,
  isAutoPromoDue,
  loadAutoPromoState,
  saveAutoPromoState,
} from './utils/autoPromoScheduler';
import { OfflineIndicator } from './components/PWAInstallButton';
import type { PartnerShowcaseItem } from './components/WebsiteSections';
import {
  AddedCartToastInfo,
  CartFlyOverlay,
  FlyingCartItem,
} from './components/CartFlyOverlay';
import {
  getAutoLoginEnabled,
  getStoredBiometricCredential,
  isBiometricSessionUnlocked,
  saveLastAuthHint,
  setBiometricSessionUnlocked,
} from './utils/biometricAuth';

import {
  acknowledgeSecurityAlertLog,
  buildSecurityAlertMailtoHref,
  getOrCreateCurrentDeviceId,
  getSecurityAlertPreferences,
  markSecurityAlertEmailStatus,
  registerDeviceAndAuditLogin,
  resolveFirebaseLoginMethod,
} from './utils/accountSecurity';
import { useLoyaltyPoints } from './hooks/useLoyaltyPoints';
import { lazyWithRetry } from './utils/lazyWithRetry';

// Code-split secondary pages & heavy modals with automatic chunk-load recovery after PWA updates
const CustomerAuthView = lazyWithRetry(() =>
  import('./components/CustomerAuthView').then((m) => ({ default: m.CustomerAuthView }))
);
const AccountActivityLogView = lazyWithRetry(() =>
  import('./components/AccountActivityLogView').then((m) => ({ default: m.AccountActivityLogView }))
);
const LoyaltyRewardsView = lazyWithRetry(() =>
  import('./components/LoyaltyRewardsView').then((m) => ({ default: m.LoyaltyRewardsView }))
);
const MyOrdersView = lazyWithRetry(() =>
  import('./components/MyOrdersView').then((m) => ({ default: m.MyOrdersView }))
);
const SupervisorDashboard = lazyWithRetry(() =>
  import('./components/SupervisorDashboard').then((m) => ({ default: m.SupervisorDashboard }))
);
const CustomerServicePortalView = lazyWithRetry(() =>
  import('./components/CustomerServicePortalView').then((m) => ({
    default: m.CustomerServicePortalView,
  }))
);
const InternalHrPortalView = lazyWithRetry(() =>
  import('./components/InternalHrPortalView').then((m) => ({ default: m.InternalHrPortalView }))
);
const CfoDashboardView = lazyWithRetry(() =>
  import('./components/CfoDashboardView').then((m) => ({ default: m.CfoDashboardView }))
);
const OwnerDashboard = lazyWithRetry(() =>
  import('./components/OwnerDashboard').then((m) => ({ default: m.OwnerDashboard }))
);
const AppProfitsReportView = lazyWithRetry(() =>
  import('./components/AppProfitsReportView').then((m) => ({ default: m.AppProfitsReportView }))
);
const MerchantPortalView = lazyWithRetry(() =>
  import('./components/MerchantPortalView').then((m) => ({ default: m.MerchantPortalView }))
);
const CourierPortalView = lazyWithRetry(() =>
  import('./components/CourierPortalView').then((m) => ({ default: m.CourierPortalView }))
);
const HrPortalView = lazyWithRetry(() =>
  import('./components/HrPortalView').then((m) => ({ default: m.HrPortalView }))
);
const GroupOrderView = lazyWithRetry(() =>
  import('./components/GroupOrderView').then((m) => ({ default: m.GroupOrderView }))
);
const SanadGameyaView = lazyWithRetry(() =>
  import('./components/SanadGameyaView').then((m) => ({ default: m.SanadGameyaView }))
);
const FruitsVegMarketView = lazyWithRetry(() =>
  import('./components/FruitsVegMarketView').then((m) => ({ default: m.FruitsVegMarketView }))
);
const GroceriesMarketView = lazyWithRetry(() =>
  import('./components/GroceriesMarketView').then((m) => ({ default: m.GroceriesMarketView }))
);
const CleanersMarketView = lazyWithRetry(() =>
  import('./components/CleanersMarketView').then((m) => ({ default: m.CleanersMarketView }))
);
const TissuesMarketView = lazyWithRetry(() =>
  import('./components/TissuesMarketView').then((m) => ({ default: m.TissuesMarketView }))
);
const MeatPoultryMarketView = lazyWithRetry(() =>
  import('./components/MeatPoultryMarketView').then((m) => ({
    default: m.MeatPoultryMarketView,
  }))
);
const MatrouhVirginiaMarketView = lazyWithRetry(() =>
  import('./components/MatrouhVirginiaMarketView').then((m) => ({
    default: m.MatrouhVirginiaMarketView,
  }))
);
const MobileAccessoriesMarketView = lazyWithRetry(() =>
  import('./components/MobileAccessoriesMarketView').then((m) => ({
    default: m.MobileAccessoriesMarketView,
  }))
);
const PharmacyMarketView = lazyWithRetry(() =>
  import('./components/PharmacyMarketView').then((m) => ({
    default: m.PharmacyMarketView,
  }))
);
const HalawanyDirectoryView = lazyWithRetry(() =>
  import('./components/HalawanyDirectoryView').then((m) => ({
    default: m.HalawanyDirectoryView,
  }))
);
const SanadCashView = lazyWithRetry(() =>
  import('./components/SanadCashView').then((m) => ({ default: m.SanadCashView }))
);
const SanadClinicView = lazyWithRetry(() =>
  import('./components/SanadClinicView').then((m) => ({ default: m.SanadClinicView }))
);
const SanadDeliveryView = lazyWithRetry(() =>
  import('./components/SanadDeliveryView').then((m) => ({ default: m.SanadDeliveryView }))
);
const SanadCarView = lazyWithRetry(() =>
  import('./components/SanadCarView').then((m) => ({ default: m.SanadCarView }))
);
const SanadRoadsideView = lazyWithRetry(() =>
  import('./components/SanadRoadsideView').then((m) => ({ default: m.SanadRoadsideView }))
);
const SanadCraftsmanView = lazyWithRetry(() =>
  import('./components/SanadCraftsmanView').then((m) => ({ default: m.SanadCraftsmanView }))
);
const SanadOccasionsView = lazyWithRetry(() =>
  import('./components/SanadOccasionsView').then((m) => ({ default: m.SanadOccasionsView }))
);
const SanadMovingView = lazyWithRetry(() =>
  import('./components/SanadMovingView').then((m) => ({ default: m.SanadMovingView }))
);
const SanadWaterTankerView = lazyWithRetry(() =>
  import('./components/SanadWaterTankerView').then((m) => ({ default: m.SanadWaterTankerView }))
);
const SanadCarSalesView = lazyWithRetry(() =>
  import('./components/SanadCarSalesView').then((m) => ({ default: m.SanadCarSalesView }))
);
const SanadLostFoundView = lazyWithRetry(() =>
  import('./components/SanadLostFoundView').then((m) => ({ default: m.SanadLostFoundView }))
);
const SanadApartmentsView = lazyWithRetry(() =>
  import('./components/SanadApartmentsView').then((m) => ({ default: m.SanadApartmentsView }))
);
const SanadHomeCareView = lazyWithRetry(() =>
  import('./components/SanadHomeCareView').then((m) => ({ default: m.SanadHomeCareView }))
);
const SanadCleaningView = lazyWithRetry(() =>
  import('./components/SanadCleaningView').then((m) => ({ default: m.SanadCleaningView }))
);
const SanadLaundryView = lazyWithRetry(() =>
  import('./components/SanadLaundryView').then((m) => ({ default: m.SanadLaundryView }))
);
const OrderTrackingView = lazyWithRetry(() =>
  import('./components/OrderTrackingView').then((m) => ({ default: m.OrderTrackingView }))
);
const WishlistView = lazyWithRetry(() =>
  import('./components/WishlistView').then((m) => ({ default: m.WishlistView }))
);
const AboutUsView = lazyWithRetry(() =>
  import('./components/AboutUsView').then((m) => ({ default: m.AboutUsView }))
);
const ContactUsView = lazyWithRetry(() =>
  import('./components/ContactUsView').then((m) => ({ default: m.ContactUsView }))
);
const PrivacyPolicyView = lazyWithRetry(() =>
  import('./components/PrivacyPolicyView').then((m) => ({ default: m.PrivacyPolicyView }))
);
const ImportantNumbersView = lazyWithRetry(() =>
  import('./components/ImportantNumbersView').then((m) => ({ default: m.ImportantNumbersView }))
);
const ReturnPolicyView = lazyWithRetry(() =>
  import('./components/ReturnPolicyView').then((m) => ({ default: m.ReturnPolicyView }))
);
const SanadCareersView = lazyWithRetry(() =>
  import('./components/SanadCareersView').then((m) => ({ default: m.SanadCareersView }))
);
const OwnerPromotionsModal = lazyWithRetry(() =>
  import('./components/OwnerPromotionsModal').then((m) => ({ default: m.OwnerPromotionsModal }))
);
const BarcodeScannerModal = lazyWithRetry(() =>
  import('./components/BarcodeScannerModal').then((m) => ({ default: m.BarcodeScannerModal }))
);
const ProductDetailModal = lazyWithRetry(() =>
  import('./components/ProductDetailModal').then((m) => ({ default: m.ProductDetailModal }))
);
const CartCheckoutDrawer = lazyWithRetry(() =>
  import('./components/CartCheckoutDrawer').then((m) => ({ default: m.CartCheckoutDrawer }))
);
const MealCustomizeModal = lazyWithRetry(() =>
  import('./components/MealCustomizeModal').then((m) => ({ default: m.MealCustomizeModal }))
);
const RestaurantsDirectoryView = lazyWithRetry(() =>
  import('./components/RestaurantsDirectoryView').then((m) => ({
    default: m.RestaurantsDirectoryView,
  }))
);
const RestaurantMenuView = lazyWithRetry(() =>
  import('./components/RestaurantMenuView').then((m) => ({ default: m.RestaurantMenuView }))
);
const MerchantReviewsSection = lazyWithRetry(() =>
  import('./components/MerchantReviewsSection').then((m) => ({
    default: m.MerchantReviewsSection,
  }))
);
const LoginGateView = lazyWithRetry(() =>
  import('./components/LoginGateView').then((m) => ({ default: m.LoginGateView }))
);
const WelcomeFamilyBannerModal = lazyWithRetry(() =>
  import('./components/WelcomeFamilyBannerModal').then((m) => ({
    default: m.WelcomeFamilyBannerModal,
  }))
);
const PromotionsDrawer = lazyWithRetry(() =>
  import('./components/PromotionsCenter').then((m) => ({ default: m.PromotionsDrawer }))
);
const LiveOfferToast = lazyWithRetry(() =>
  import('./components/PromotionsCenter').then((m) => ({ default: m.LiveOfferToast }))
);
const SanadServicesHubModal = lazyWithRetry(() =>
  import('./components/SanadServicesHubModal').then((m) => ({ default: m.SanadServicesHubModal }))
);
const SanadServicesPage = lazyWithRetry(() =>
  import('./components/SanadServicesHubModal').then((m) => ({ default: m.SanadServicesPage }))
);
const WebsiteValueAndFaqSection = lazyWithRetry(() =>
  import('./components/WebsiteSections').then((m) => ({ default: m.WebsiteValueAndFaqSection }))
);
const WebsiteFooter = lazyWithRetry(() =>
  import('./components/WebsiteSections').then((m) => ({ default: m.WebsiteFooter }))
);
const StorePaymentMethodModal = lazyWithRetry(() =>
  import('./components/StorePaymentMethodModal').then((m) => ({
    default: m.StorePaymentMethodModal,
  }))
);

function PageSuspenseFallback() {
  return (
    <div className="max-w-3xl mx-auto my-10 bg-white border border-slate-200 rounded-2xl p-8 flex flex-col items-center justify-center gap-3 text-center shadow-xs">
      <div className="w-8 h-8 rounded-full border-2 border-slate-200 border-t-[#C86D24] animate-spin" />
      <p className="text-xs font-semibold text-slate-600">جاري تحميل الصفحة...</p>
    </div>
  );
}

function SanadStoreApp() {
  const { lang, isEn, dir } = useLanguage();
  const initialRoute = useMemo(() => parseHashRoute(true), []);
  const [showSplash, setShowSplash] = useState<boolean>(() => {
    try {
      // Skip splash on page reload inside an active tab or returning auto-login session
      if (window.sessionStorage.getItem(SPLASH_SEEN_SESSION_KEY) === '1') return false;
      if (hasSavedEnteredSession() && getAutoLoginEnabled()) return false;
    } catch {
      // Ignore storage access errors
    }
    return true;
  });
  const [showWelcomeFamilyBanner, setShowWelcomeFamilyBanner] = useState<boolean>(() => {
    try {
      return window.sessionStorage.getItem('sanad_welcome_family_banner_seen_v1') !== '1';
    } catch {
      return true;
    }
  });
  const handleCloseWelcomeFamilyBanner = () => {
    setShowWelcomeFamilyBanner(false);
    try {
      window.sessionStorage.setItem('sanad_welcome_family_banner_seen_v1', '1');
    } catch {
      // Ignore storage access errors
    }
  };
  const [activePage, setActivePage] = useState<ActivePage>(initialRoute.page);
  const [usedServices, setUsedServices] = useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem('sanad_used_services_v1');
      if (!raw) return [];
      const parsed = JSON.parse(raw) as unknown;
      return Array.isArray(parsed)
        ? parsed.filter((v): v is string => typeof v === 'string').slice(0, 20)
        : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    const trackableServices: readonly ActivePage[] = [
      'sanad_car',
      'sanad_roadside',
      'sanad_craftsman',
      'sanad_delivery',
      'gameya',
      'sanad_lost_found',
      'sanad_apartments',
      'sanad_home_care',
      'sanad_cleaning',
      'sanad_laundry',
      'sanad_water',
    ];
    if (!trackableServices.includes(activePage)) return;
    setUsedServices((prev) => {
      if (prev.includes(activePage)) return prev;
      const next = [...prev, activePage];
      try {
        window.localStorage.setItem('sanad_used_services_v1', JSON.stringify(next));
      } catch {
        // Ignore storage write errors
      }
      return next;
    });
  }, [activePage]);

  const watchCarService = activePage === 'sanad_car' || usedServices.includes('sanad_car');
  const watchRoadsideService =
    activePage === 'sanad_roadside' || usedServices.includes('sanad_roadside');
  const watchCraftsmanService =
    activePage === 'sanad_craftsman' || usedServices.includes('sanad_craftsman');
  const watchDeliveryService =
    activePage === 'sanad_delivery' || usedServices.includes('sanad_delivery');
  const watchGameyaService =
    FEATURE_FLAGS.sanadGameya && (activePage === 'gameya' || usedServices.includes('gameya'));
  const watchLostFoundService =
    activePage === 'sanad_lost_found' || usedServices.includes('sanad_lost_found');
  const watchApartmentsService =
    activePage === 'sanad_apartments' || usedServices.includes('sanad_apartments');
  const watchHomeCareService =
    activePage === 'sanad_home_care' || usedServices.includes('sanad_home_care');
  const watchCleaningService =
    activePage === 'sanad_cleaning' || usedServices.includes('sanad_cleaning');
  const watchLaundryService =
    activePage === 'sanad_laundry' || usedServices.includes('sanad_laundry');
  const watchWaterService = activePage === 'sanad_water' || usedServices.includes('sanad_water');
  const storeShipping = useStoreShippingSettings();
  const [initialGroupCode, setInitialGroupCode] = useState<string | null>(
    initialRoute.groupCode ?? null
  );
  const [selectedCategory, setSelectedCategory] = useState<CategoryId | 'all'>(initialRoute.category);
  const [matrouhInitialBrand, setMatrouhInitialBrand] = useState<'virginia' | 'nasr'>('virginia');
  const [pharmacyInitialGroup, setPharmacyInitialGroup] = useState<'all' | PharmacyGroupId>('all');
  const [selectedMerchantId, setSelectedMerchantId] = useState<string | 'all'>(initialRoute.merchantId);
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'default' | 'bestseller' | 'price_asc' | 'price_desc' | 'top_rated'>(
    'default'
  );
  const [onlyOffers, setOnlyOffers] = useState<boolean>(Boolean(initialRoute.onlyOffers));
  const [priceBudget, setPriceBudget] = useState<PriceBudgetFilter>('all');
  const { darkMode, toggleDarkMode: handleToggleDarkMode } = useDarkMode();
  const { seedProducts } = useSeedCatalog();
  const [barcodeScannerOpen, setBarcodeScannerOpen] = useState(false);
  const [recentlyViewedIds, setRecentlyViewedIds] = useState<string[]>(() =>
    loadRecentlyViewedIds()
  );
  const [visibleCount, setVisibleCount] = useState(24);
  const [bestSellersLimit, setBestSellersLimit] = useState(16);
  const [offersLimit, setOffersLimit] = useState(12);
  const [homeShuffleSeed] = useState<number>(() =>
    Math.floor(Math.random() * 1_000_000_000)
  );

  // Selected Payment Method (drives direct final prices across the entire storefront)
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cod');
  const [paymentPopupOpen, setPaymentPopupOpen] = useState(false);
  const [filtersExpanded, setFiltersExpanded] = useState(false);
  const [servicesHubOpen, setServicesHubOpen] = useState(false);
  const [careersInitialTrack, setCareersInitialTrack] =
    useState<JobApplicationTrack>('service_field');
  const [ownerInitialSection, setOwnerInitialSection] = useState<OwnerSectionId>('overview');

  useEffect(() => {
    if (!paymentPopupOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPaymentPopupOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [paymentPopupOpen]);

  // Auth & RBAC State
  const [authReady, setAuthReady] = useState(false);
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [supervisorChecked, setSupervisorChecked] = useState(false);
  const [loginGatePassed, setLoginGatePassed] = useState<boolean>(
    () => hasSavedEnteredSession() && getAutoLoginEnabled()
  );
  const [guestBrowsing, setGuestBrowsing] = useState<boolean>(() => {
    try {
      return window.sessionStorage.getItem(GUEST_BROWSING_SESSION_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [guestAuthPromptAction, setGuestAuthPromptAction] = useState<string | null>(null);
  const [biometricLocked, setBiometricLocked] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const hasCompanyAffiliation = Boolean(
    userProfile?.companyName && userProfile.companyName.trim().length >= 2
  );
  const availablePaymentOptions: PaymentMethod[] = hasCompanyAffiliation
    ? PAYMENT_OPTIONS
    : ['cod', 'instapay_wallet', 'visa'];

  useEffect(() => {
    if (
      !hasCompanyAffiliation &&
      paymentMethod !== 'cod' &&
      paymentMethod !== 'instapay_wallet' &&
      paymentMethod !== 'visa'
    ) {
      setPaymentMethod('cod');
    }
  }, [hasCompanyAffiliation, paymentMethod]);

  const [paymobCallbackBanner, setPaymobCallbackBanner] = useState<{
    type: 'success' | 'error';
    title: string;
    details: string;
  } | null>(null);
  const paymobCallbackProcessedRef = useRef(false);

  useEffect(() => {
    if (paymobCallbackProcessedRef.current) return;
    if (!firebaseUser?.uid) return;
    const params = extractPaymobCallbackParamsFromUrl();
    if (!params) return;

    paymobCallbackProcessedRef.current = true;
    let cancelled = false;

    const runVerification = async () => {
      const targetServicePaymentId = (params.sanad_service_payment_id || '').trim();
      const rawOrderId = (params.merchant_order_id || params.sanad_order_id || '').trim();
      let expectedAmountEgp: number | undefined;

      try {
        if (targetServicePaymentId && /^[a-zA-Z0-9_-]{4,120}$/.test(targetServicePaymentId)) {
          const snap = await getDoc(doc(db, 'servicePayments', targetServicePaymentId));
          if (snap.exists()) {
            const amt = Number(snap.data()?.amountEgp);
            if (Number.isFinite(amt) && amt > 0) expectedAmountEgp = amt;
          }
        } else if (rawOrderId && VALID_ID_REGEX.test(rawOrderId)) {
          const snap = await getDoc(doc(db, 'orders', rawOrderId));
          if (snap.exists()) {
            const amt = Number(snap.data()?.finalTotal);
            if (Number.isFinite(amt) && amt > 0) expectedAmountEgp = amt;
          }
        }
      } catch {
        // Proceed to HMAC verification even if pre-fetch fails
      }

      const result = await verifyPaymobCallbackParams(params, expectedAmountEgp);
      try {
        window.history.replaceState({}, '', window.location.pathname + window.location.hash);
      } catch {
        // ignore history restrictions
      }

      if (cancelled) return;

      if (!result.verified) {
        setPaymobCallbackBanner({
          type: 'error',
          title: 'تعذر التحقق من عملية الدفع الإلكتروني',
          details:
            result.messageAr ||
            'لم يتم التحقق من توقيع Paymob. يمكنك مراجعة حالة طلبك في صفحة تتبع الطلبات.',
        });
        setActivePage('track');
        return;
      }

      if (result.amountMismatch) {
        setPaymobCallbackBanner({
          type: 'error',
          title: 'عدم تطابق قيمة السداد مع قيمة الطلب',
          details:
            'المبلغ المدفوع عبر بوابة الدفع أقل من القيمة المطلوبة للطلب، يرجى التواصل مع المشرف لمراجعة العملية.',
        });
        return;
      }

      const targetOrderId = result.orderId || params.sanad_order_id || '';
      const nextStatus = result.paid ? 'paid' : 'failed';

      if (targetServicePaymentId && /^[a-zA-Z0-9_-]{4,120}$/.test(targetServicePaymentId)) {
        try {
          const svcUpdate: Record<string, unknown> = {
            paymentStatus: result.paid ? 'paid' : 'pending_visa',
            updatedAt: serverTimestamp(),
          };
          if (result.transactionId) {
            svcUpdate.paymobTransactionId = result.transactionId.slice(0, 64);
          }
          if (result.cardBrand) {
            svcUpdate.paymobCardBrand = result.cardBrand.slice(0, 32);
          }
          if (result.cardLast4) {
            svcUpdate.paymobCardLast4 = result.cardLast4.slice(0, 8);
          }
          await updateDoc(doc(db, 'servicePayments', targetServicePaymentId), svcUpdate);
          void syncServicePaymentStatusMirror({
            paymentDocId: targetServicePaymentId,
            customerId: firebaseUser.uid,
            paymentMethod: 'visa',
            paymentStatus: result.paid ? 'paid' : 'pending_visa',
          });
        } catch (err) {
          console.error('Failed to update Paymob service payment status in Firestore:', err);
        }

        if (result.paid) {
          triggerHaptic('success');
          setPaymobCallbackBanner({
            type: 'success',
            title: 'تم تأكيد سداد الخدمة بالبطاقة عبر Paymob بنجاح ✓',
            details: `${
              result.transactionId ? `رقم العملية: #${result.transactionId}` : 'تم اعتماد السداد الإلكتروني'
            }${result.cardLast4 ? ` · بطاقة تنتهي بـ ${result.cardLast4}` : ''}. تم تحديث حالة الدفع في طلبك.`,
          });
        } else {
          setPaymobCallbackBanner({
            type: 'error',
            title: 'لم تكتمل عملية الدفع بالبطاقة للخدمة',
            details:
              'لم يتم خصم المبلغ أو تم إلغاء العملية من بوابة Paymob. يمكنك إعادة المحاولة من بطاقة طلب الخدمة.',
          });
        }
        return;
      }

      if (targetOrderId && VALID_ID_REGEX.test(targetOrderId)) {
        try {
          const updatePayload: Record<string, unknown> = {
            onlinePaymentStatus: nextStatus,
            updatedAt: serverTimestamp(),
          };
          if (result.transactionId) {
            updatePayload.paymobTransactionId = result.transactionId.slice(0, 64);
          }
          if (result.cardBrand) {
            updatePayload.cardBrand = result.cardBrand.slice(0, 32);
          }
          if (result.cardLast4) {
            updatePayload.cardLast4 = result.cardLast4.slice(0, 8);
          }
          if (result.paid) {
            updatePayload.paidAt = serverTimestamp();
          }
          await updateDoc(doc(db, 'orders', targetOrderId), updatePayload);
        } catch (err) {
          console.error('Failed to update Paymob order payment status in Firestore:', err);
        }
      }

      if (result.paid) {
        triggerHaptic('success');
        setPaymobCallbackBanner({
          type: 'success',
          title: 'تم تأكيد الدفع بالبطاقة عبر Paymob بنجاح ✓',
          details: `${
            result.transactionId ? `رقم العملية: #${result.transactionId}` : 'تم اعتماد السداد الإلكتروني'
          }${result.cardLast4 ? ` · بطاقة تنتهي بـ ${result.cardLast4}` : ''}. طلبك الآن قيد التجهيز.`,
        });
      } else {
        setPaymobCallbackBanner({
          type: 'error',
          title: 'لم تكتمل عملية الدفع بالبطاقة',
          details:
            'لم يتم خصم المبلغ أو تم إلغاء العملية من بوابة Paymob. يمكنك إعادة المحاولة من صفحة تتبع الطلبات.',
        });
      }
      setActivePage('track');
    };

    runVerification().catch(() => {
      if (!cancelled) {
        setPaymobCallbackBanner({
          type: 'error',
          title: 'تعذر التحقق من حالة الدفع الإلكتروني',
          details: 'يرجى التحقق من حالة طلبك في صفحة تتبع الطلبات.',
        });
      }
    });

    return () => {
      cancelled = true;
    };
  }, [firebaseUser?.uid]);
  const [mySupervisorDoc, setMySupervisorDoc] = useState<Supervisor | null>(null);
  const {
    isSiteOwner,
    isStaffSuspended,
    isCeo,
    isCfo,
    isInternalHr,
    isCustomerService,
    isGeneralSupervisor,
    canAccessOwnerOps,
    canAccessFinancials,
    canAccessInternalHr,
    isSupervisor,
    canStoreOps,
    canUsersHr,
    canGameya,
    canClinic,
    canErrands,
    canCar,
    canRoadside,
    canCraftsman,
    canOccasions,
    canMoving,
    canWater,
    canCarSales,
    canLostFound,
    canApartments,
    canHomeCare,
    canCleaning,
    canLaundry,
    canMobileAccessories,
    canAccessCustomerService,
    isVerifiedCustomer,
  } = useSanadRolePermissions(firebaseUser, mySupervisorDoc);

  const {
    myMerchant,
    myMerchantLoaded,
    myCourier,
    myCourierLoaded,
    myHrRep,
    myHrRepLoaded,
    pendingCouriersCount,
  } = usePartnerRoleProfiles(firebaseUser, canStoreOps);

  const [pendingMerchantsCount, setPendingMerchantsCount] = useState(0);
  const [merchantInitialType, setMerchantInitialType] = useState<MerchantType | undefined>(undefined);
  const [merchantOrders, setMerchantOrders] = useState<MerchantOrder[]>([]);
  const [liveMerchantOrderToast, setLiveMerchantOrderToast] = useState<MerchantOrder | null>(null);
  const [merchantInitialTab, setMerchantInitialTab] = useState<MerchantWorkspaceTab>('orders');
  const knownMerchantOrderIdsRef = useRef<Set<string> | null>(null);

  // Delivery Courier Real-Time Assigned Orders & Live Dispatch Notifications
  const [courierAssignedOrders, setCourierAssignedOrders] = useState<Order[]>([]);
  const [liveCourierOrderToast, setLiveCourierOrderToast] = useState<Order | null>(null);
  const [courierInitialTab, setCourierInitialTab] = useState<'deliveries' | 'errands' | 'custody'>('deliveries');
  const [partnerAlertMuted, setPartnerAlertMuted] = useState(false);
  const knownCourierNotifKeysRef = useRef<Set<string> | null>(null);

  // Sanad Wassali Talab (سند وصلي طلب) Real-Time Alerts for Supervisor, Courier, and Customer
  const [liveErrandSupervisorToast, setLiveErrandSupervisorToast] = useState<ErrandDelivery | null>(null);
  const knownErrandSupIdsRef = useRef<Set<string> | null>(null);
  const [courierAssignedErrands, setCourierAssignedErrands] = useState<ErrandDelivery[]>([]);
  const [liveCourierErrandToast, setLiveCourierErrandToast] = useState<ErrandDelivery | null>(null);
  const knownCourierErrandIdsRef = useRef<Set<string> | null>(null);
  const [liveCustomerErrandToast, setLiveCustomerErrandToast] = useState<ErrandDelivery | null>(null);
  const knownCustomerErrandKeysRef = useRef<Set<string> | null>(null);

  // Sanad Car (سند كار) Real-Time Supervisor Alert for New Car Driver Applications & Intercity Requests + Google Maps Quota State
  const [sanadCarInitialTab, setSanadCarInitialTab] = useState<SanadCarTab>('book');
  const [liveCarDriverSupervisorToast, setLiveCarDriverSupervisorToast] = useState<CarDriver | null>(null);
  const knownCarDriverSupIdsRef = useRef<Set<string> | null>(null);
  const [liveCarIntercitySupervisorToast, setLiveCarIntercitySupervisorToast] = useState<CarIntercityRequest | null>(null);
  const knownCarIntercitySupKeysRef = useRef<Set<string> | null>(null);
  const [liveCustomerIntercityToast, setLiveCustomerIntercityToast] = useState<CarIntercityRequest | null>(null);
  const knownCustomerIntercityKeysRef = useRef<Set<string> | null>(null);

  // Sanad Roadside Assistance (سند إنقاذ طريق) Real-Time Alerts for Supervisors & Customers
  const [sanadRoadsideInitialTab, setSanadRoadsideInitialTab] = useState<SanadRoadsideTab>('request');
  const [liveRoadsideProviderSupervisorToast, setLiveRoadsideProviderSupervisorToast] =
    useState<RoadsideProvider | null>(null);
  const knownRoadsideProviderSupIdsRef = useRef<Set<string> | null>(null);
  const [liveRoadsideRequestSupervisorToast, setLiveRoadsideRequestSupervisorToast] =
    useState<RoadsideRequest | null>(null);
  const knownRoadsideRequestSupKeysRef = useRef<Set<string> | null>(null);
  const [liveCustomerRoadsideToast, setLiveCustomerRoadsideToast] = useState<RoadsideRequest | null>(null);
  const knownCustomerRoadsideKeysRef = useRef<Set<string> | null>(null);

  // Sanad Craftsman (سند صنايعي) Real-Time Alerts for Supervisors & Customers
  const [liveCraftsmanProviderSupervisorToast, setLiveCraftsmanProviderSupervisorToast] =
    useState<CraftsmanProvider | null>(null);
  const knownCraftsmanProviderSupIdsRef = useRef<Set<string> | null>(null);
  const [liveCraftsmanRequestSupervisorToast, setLiveCraftsmanRequestSupervisorToast] =
    useState<CraftsmanRequest | null>(null);
  const knownCraftsmanRequestSupKeysRef = useRef<Set<string> | null>(null);
  const [liveCustomerCraftsmanToast, setLiveCustomerCraftsmanToast] = useState<CraftsmanRequest | null>(null);
  const knownCustomerCraftsmanKeysRef = useRef<Set<string> | null>(null);

  // Sanad Water Tankers (سند عربيات مياه) Real-Time Alerts for Supervisors, Tanker Owners & Customers
  const [sanadWaterInitialTab, setSanadWaterInitialTab] = useState<SanadWaterTab>(
    initialRoute.openWaterDriverPortal ? 'driver_portal' : 'book'
  );
  const [pendingWaterRequestsCount, setPendingWaterRequestsCount] = useState(0);
  const [liveWaterSupervisorToast, setLiveWaterSupervisorToast] =
    useState<WaterTankerRequest | null>(null);
  const knownWaterSupIdsRef = useRef<Set<string> | null>(null);
  const [myWaterDriverProfile, setMyWaterDriverProfile] = useState<WaterTankerDriver | null>(null);
  const [liveWaterDriverToast, setLiveWaterDriverToast] =
    useState<WaterTankerRequest | null>(null);
  const knownWaterDriverJobIdsRef = useRef<Set<string> | null>(null);
  const [liveWaterCustomerToast, setLiveWaterCustomerToast] =
    useState<WaterTankerRequest | null>(null);
  const [liveWaterProximityToast, setLiveWaterProximityToast] = useState<{
    req: WaterTankerRequest;
    distanceMeters: number;
    etaMin: number | null;
  } | null>(null);
  const knownWaterCustStatusesRef = useRef<Map<string, WaterTankerRequestStatus> | null>(null);
  const firedWaterProximityKeysRef = useRef<Set<string>>(new Set());

  // Sanad Sell Your Car (سند بيع عربيتك) Real-Time Supervisor Alerts
  const [sanadCarSalesInitialTab, setSanadCarSalesInitialTab] =
    useState<SanadCarSalesTab>('browse');
  const [pendingCarSaleListingsCount, setPendingCarSaleListingsCount] = useState(0);
  const [pendingCarSaleInquiriesCount, setPendingCarSaleInquiriesCount] = useState(0);
  const pendingCarSalesCount = pendingCarSaleListingsCount + pendingCarSaleInquiriesCount;
  const [liveCarSaleSupervisorToast, setLiveCarSaleSupervisorToast] = useState<
    { kind: 'listing'; listing: CarSaleListing } | { kind: 'inquiry'; inquiry: CarSaleInquiry } | null
  >(null);
  const knownCarSaleListingSupIdsRef = useRef<Set<string> | null>(null);
  const knownCarSaleInquirySupIdsRef = useRef<Set<string> | null>(null);

  // Sanad Lost & Found Matrouh (سند مفقودات ومعثورات مطروح — خدمة مجتمعية مجانية)
  const [sanadLostFoundInitialTab, setSanadLostFoundInitialTab] =
    useState<SanadLostFoundTab>('board');
  const [unreadLostFoundCount, setUnreadLostFoundCount] = useState(0);
  const [liveLostFoundToast, setLiveLostFoundToast] = useState<LostFoundClaim | null>(null);
  const knownLostFoundClaimIdsRef = useRef<Set<string> | null>(null);

  // Sanad Vacation & Annual Apartments (سند شقق مصيفية وسنوية) Real-Time Alerts
  const [sanadApartmentsInitialTab, setSanadApartmentsInitialTab] =
    useState<SanadApartmentsTab>('browse');
  const [pendingAptListingsCount, setPendingAptListingsCount] = useState(0);
  const [pendingAptBookingsCount, setPendingAptBookingsCount] = useState(0);
  const [pendingAptWantedCount, setPendingAptWantedCount] = useState(0);
  const [pendingAptOffersCount, setPendingAptOffersCount] = useState(0);
  const pendingApartmentsCount =
    pendingAptListingsCount + pendingAptBookingsCount + pendingAptWantedCount + pendingAptOffersCount;
  const [liveApartmentSupervisorToast, setLiveApartmentSupervisorToast] = useState<
    | { kind: 'listing'; listing: ApartmentListing }
    | { kind: 'booking'; booking: ApartmentBooking }
    | { kind: 'wanted'; wanted: ApartmentWantedRequest }
    | { kind: 'wanted_offer'; offer: ApartmentWantedOffer }
    | null
  >(null);
  const [liveApartmentRenterToast, setLiveApartmentRenterToast] =
    useState<ApartmentBooking | null>(null);
  const knownAptListingSupIdsRef = useRef<Set<string> | null>(null);
  const knownAptBookingSupIdsRef = useRef<Set<string> | null>(null);
  const knownAptWantedSupIdsRef = useRef<Set<string> | null>(null);
  const knownAptOfferSupIdsRef = useRef<Set<string> | null>(null);
  const knownAptRenterStatusesRef = useRef<Map<string, ApartmentBookingStatus> | null>(null);

  // Sanad Home Care, Cleaning & Laundry Initial Tab State + Extracted Real-Time Alerts Hook
  const [sanadHomeCareInitialTab, setSanadHomeCareInitialTab] =
    useState<SanadHomeCareTab>('request');
  const [sanadCleaningInitialTab, setSanadCleaningInitialTab] =
    useState<SanadCleaningTab>('book');
  const [prelinkedCleaningApt, setPrelinkedCleaningApt] =
    useState<PrelinkedCleaningApartment | null>(null);
  const [sanadLaundryInitialTab, setSanadLaundryInitialTab] =
    useState<SanadLaundryTab>('order');

  const {
    pendingHomeCareCount,
    liveHomeCareSupToast,
    setLiveHomeCareSupToast,
    liveHomeCareCustomerToast,
    setLiveHomeCareCustomerToast,
    pendingCleaningCount,
    liveCleaningSupToast,
    setLiveCleaningSupToast,
    liveCleaningCustomerToast,
    setLiveCleaningCustomerToast,
    pendingLaundryCount,
    liveLaundrySupToast,
    setLiveLaundrySupToast,
    liveLaundryCustomerToast,
    setLiveLaundryCustomerToast,
  } = useHomeServicesRealtime({
    firebaseUser,
    isVerifiedCustomer,
    canHomeCare,
    canCleaning,
    canLaundry,
    watchHomeCareService,
    watchCleaningService,
    watchLaundryService,
  });

  // Unified Real-Time In-App Notification Center (sanadNotifications)
  const sanadNotifications = useUnifiedNotifications({
    firebaseUser,
    isVerifiedCustomer,
    isSupervisor,
    canApartments,
    canHomeCare,
    canCleaning,
    canLaundry,
    canMobileAccessories,
  });

  // Live Real-Time Toast for Mobile Accessories Supervisor Orders
  const [liveMobileAccSupToast, setLiveMobileAccSupToast] = useState<SanadNotification | null>(
    null
  );
  const knownMobileAccNotifIdsRef = useRef<Set<string> | null>(null);

  useEffect(() => {
    if (!canMobileAccessories) {
      knownMobileAccNotifIdsRef.current = null;
      setLiveMobileAccSupToast(null);
      return;
    }
    const mobNotifs = sanadNotifications.filter(
      (n) => n.category === 'mobile_accessories' && n.recipientScope === 'mobile_accessories'
    );
    if (knownMobileAccNotifIdsRef.current === null) {
      knownMobileAccNotifIdsRef.current = new Set(mobNotifs.map((n) => n.id));
      return;
    }
    const fresh = mobNotifs.find((n) => !n.read && !knownMobileAccNotifIdsRef.current?.has(n.id));
    for (const n of mobNotifs) knownMobileAccNotifIdsRef.current.add(n.id);
    if (fresh) {
      setLiveMobileAccSupToast(fresh);
      playAdminAlertChime();
    }
  }, [canMobileAccessories, sanadNotifications]);

  // Account Security: Real-Time Unrecognized Device/Location Alerts & Remote Sign-Out Notice
  const [liveSecurityLoginToast, setLiveSecurityLoginToast] = useState<{
    id: string;
    deviceName: string;
    locationLabel: string;
    isNewDevice: boolean;
    isNewLocation: boolean;
    detectedAtLabel: string;
  } | null>(null);
  const [remoteRevokedNotice, setRemoteRevokedNotice] = useState<string | null>(null);
  const knownSecurityAlertIdsRef = useRef<Set<string> | null>(null);
  const deviceRegisteredKeyRef = useRef<string>('');

  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);

  useEffect(() => {
    const onQuotaExceeded = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  // Catalog & Shopping State (public Firestore feeds via useStorefrontPublicFeed)
  const {
    firestoreProducts,
    productsLoaded,
    firestoreCategories,
    firestoreCategoryIds,
    allCategories,
    activeCategories,
    restaurants,
    publicPartners,
    ratingsMap,
    merchantRatingsMap,
    firestoreHeroSlides,
    heroSlidesLoaded,
    firestoreRestaurantPromoSlides,
    restaurantPromoSlidesLoaded,
    hiddenMobileProductIds,
  } = useStorefrontPublicFeed(authReady, canStoreOps, canMobileAccessories);
  const [detailProduct, setDetailProduct] = useState<Product | null>(null);
  const [detailWeightKg, setDetailWeightKg] = useState<number | undefined>(undefined);
  const [cart, setCart] = useState<CartItem[]>(() => loadSavedCart());
  const [cartOpen, setCartOpen] = useState<boolean>(Boolean(initialRoute.openCart));
  const [cartPulseTick, setCartPulseTick] = useState(0);
  const [lastAddedQty, setLastAddedQty] = useState(1);
  const [flyingCartItems, setFlyingCartItems] = useState<FlyingCartItem[]>([]);
  const [addedCartToast, setAddedCartToast] = useState<AddedCartToastInfo | null>(null);
  const lastPointerRef = useRef<{ x: number; y: number } | null>(null);
  const flyIdCounterRef = useRef(0);
  const cartToastTimerRef = useRef<number | null>(null);

  // Track latest click/tap coordinates so Add-to-Cart animation launches from the tapped button
  useEffect(() => {
    const capturePointer = (e: PointerEvent) => {
      lastPointerRef.current = { x: e.clientX, y: e.clientY };
    };
    window.addEventListener('pointerdown', capturePointer, { passive: true, capture: true });
    return () => window.removeEventListener('pointerdown', capturePointer, true);
  }, []);
  const [abandonedCartMeta, setAbandonedCartMeta] = useState<AbandonedCartMeta | null>(() =>
    loadAbandonedCartMeta()
  );
  const [abandonedCartToast, setAbandonedCartToast] = useState<AbandonedCartAlertInfo | null>(null);
  const [abandonedCheckTick, setAbandonedCheckTick] = useState(0);

  // Wishlist, Recurring Shopping Lists & Smart Restock Reminders State
  const [firestoreWishlistIds, setFirestoreWishlistIds] = useState<string[]>([]);
  const [recurringLists, setRecurringLists] = useState<RecurringShoppingList[]>([]);
  const [firestoreRestockReminders, setFirestoreRestockReminders] = useState<RestockReminder[]>([]);
  const [guestRestockReminders, setGuestRestockReminders] = useState<RestockReminder[]>(() =>
    loadGuestRestockReminders()
  );
  const [dueRestockToast, setDueRestockToast] = useState<RestockReminder | null>(null);
  const processedDueRemindersRef = useRef<Set<string>>(new Set());

  // Customer Orders, Welcome Greeting & Real-Time Status Change Push Alerts
  const [customerOrders, setCustomerOrders] = useState<Order[]>([]);
  const [liveOrderStatusToast, setLiveOrderStatusToast] = useState<Order | null>(null);
  const [orderStatusAlerts, setOrderStatusAlerts] = useState<OrderStatusNotificationItem[]>([]);
  const [welcomeNotification, setWelcomeNotification] = useState<SavedWelcomeNotification | null>(
    null
  );
  const [welcomeToast, setWelcomeToast] = useState<SavedWelcomeNotification | null>(null);
  const knownOrderStatusesRef = useRef<Map<string, OrderStatus> | null>(null);

  // Sanad Gameya Real-Time Requests (Owner/Supervisors) & Approval Alerts (Customers)
  const [pendingGameyaRequests, setPendingGameyaRequests] = useState<GameyaSubscription[]>([]);
  const [liveGameyaSupervisorToast, setLiveGameyaSupervisorToast] =
    useState<GameyaSubscription | null>(null);
  const [gameyaApprovalBusyId, setGameyaApprovalBusyId] = useState<string | null>(null);
  const [gameyaStatusAlerts, setGameyaStatusAlerts] = useState<GameyaStatusNotificationItem[]>([]);
  const [liveGameyaCustomerToast, setLiveGameyaCustomerToast] =
    useState<GameyaSubscription | null>(null);
  const [gameyaInitialTab, setGameyaInitialTab] = useState<'join' | 'my_subscriptions' | 'manage'>(
    'join'
  );
  const knownPendingGameyaIdsRef = useRef<Set<string> | null>(null);
  const knownMyGameyaStatusesRef = useRef<Map<string, GameyaStatus> | null>(null);

  // Employee Identity Verification State & Real-Time Alerts
  const [employeeVerification, setEmployeeVerification] = useState<EmployeeVerification | null>(
    null
  );
  const [pendingVerificationRequests, setPendingVerificationRequests] = useState<
    EmployeeVerification[]
  >([]);
  const [liveVerificationSupervisorToast, setLiveVerificationSupervisorToast] =
    useState<EmployeeVerification | null>(null);
  const [escalatedVerificationRequests, setEscalatedVerificationRequests] = useState<
    EmployeeVerification[]
  >([]);
  const [liveEscalatedOwnerToast, setLiveEscalatedOwnerToast] =
    useState<EmployeeVerification | null>(null);
  const [verificationStatusAlerts, setVerificationStatusAlerts] = useState<
    VerificationStatusNotificationItem[]
  >([]);
  const [liveVerificationCustomerToast, setLiveVerificationCustomerToast] =
    useState<EmployeeVerification | null>(null);
  const [supervisorInitialTab, setSupervisorInitialTab] = useState<SupervisorTab | undefined>(
    undefined
  );
  const [pendingUserSuspensionsForOwner, setPendingUserSuspensionsForOwner] = useState<
    UserProfile[]
  >([]);
  const [liveUserSuspensionOwnerToast, setLiveUserSuspensionOwnerToast] =
    useState<UserProfile | null>(null);
  const [reviewingSuspensionUid, setReviewingSuspensionUid] = useState<string | null>(null);
  const knownPendingSuspensionUidsRef = useRef<Set<string> | null>(null);
  const [liveClinicDoctorSupervisorToast, setLiveClinicDoctorSupervisorToast] =
    useState<ClinicDoctor | null>(null);
  const knownPendingClinicDoctorIdsRef = useRef<Set<string> | null>(null);
  const [clinicInitialSubTab, setClinicInitialSubTab] = useState<ClinicSubTab | undefined>(
    undefined
  );
  const [clinicFocusBookingId, setClinicFocusBookingId] = useState<string | null>(null);
  const [pendingDoctorClinicBookings, setPendingDoctorClinicBookings] = useState<ClinicBooking[]>(
    []
  );
  const [liveDoctorClinicBookingToast, setLiveDoctorClinicBookingToast] =
    useState<ClinicBooking | null>(null);
  const knownDoctorPendingBookingIdsRef = useRef<Set<string> | null>(null);
  const [unreadPatientClinicConfirmations, setUnreadPatientClinicConfirmations] = useState<
    ClinicBooking[]
  >([]);
  const [livePatientClinicConfirmedToast, setLivePatientClinicConfirmedToast] =
    useState<ClinicBooking | null>(null);
  const knownPatientConfirmedBookingKeysRef = useRef<Set<string> | null>(null);
  const [unreadClinicChatsAsPatient, setUnreadClinicChatsAsPatient] = useState(0);
  const [unreadClinicChatsAsDoctor, setUnreadClinicChatsAsDoctor] = useState(0);
  const prevClinicChatUnreadTotalRef = useRef<number | null>(null);
  const knownPendingVerificationIdsRef = useRef<Set<string> | null>(null);
  const knownEscalatedVerificationIdsRef = useRef<Set<string> | null>(null);
  const knownMyVerificationStatusRef = useRef<EmployeeVerificationStatus | null>(null);

  // Live Operations Notifications for Supervisors & Site Owner (Orders, Merchant/Restaurant Requests, Support)
  const [pendingOrdersForSupervisor, setPendingOrdersForSupervisor] = useState<Order[]>([]);
  const [liveNewOrderSupervisorToast, setLiveNewOrderSupervisorToast] = useState<Order | null>(
    null
  );
  const knownPendingOrderIdsRef = useRef<Set<string> | null>(null);

  const [pendingMerchantRequests, setPendingMerchantRequests] = useState<Merchant[]>([]);
  const [liveMerchantSupervisorToast, setLiveMerchantSupervisorToast] = useState<Merchant | null>(
    null
  );
  const knownPendingMerchantIdsRef = useRef<Set<string> | null>(null);

  const [unreadSupportThreads, setUnreadSupportThreads] = useState<SupportThread[]>([]);
  const [liveSupportSupervisorToast, setLiveSupportSupervisorToast] =
    useState<SupportThread | null>(null);
  const knownUnreadSupportKeysRef = useRef<Set<string> | null>(null);
  const [guestWishlistIds, setGuestWishlistIds] = useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem(GUEST_WISHLIST_KEY);
      const parsed = raw ? (JSON.parse(raw) as unknown) : [];
      return Array.isArray(parsed)
        ? parsed.filter((id): id is string => typeof id === 'string' && VALID_ID_REGEX.test(id))
        : [];
    } catch {
      return [];
    }
  });

  // Commercial Offers & Discounts Notifications State
  const [firestorePromotions, setFirestorePromotions] = useState<PromotionNotification[]>([]);
  const [promosOpen, setPromosOpen] = useState(false);
  const [ownerPromotionsOpen, setOwnerPromotionsOpen] = useState(false);
  const [liveToastPromo, setLiveToastPromo] = useState<PromotionNotification | null>(null);
  const [readPromoIds, setReadPromoIds] = useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem('sanad_read_promos');
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });
  const [browserAlertsEnabled, setBrowserAlertsEnabled] = useState<boolean>(
    () => getNotificationPermissionState() === 'granted'
  );
  const [browserAlertsStatus, setBrowserAlertsStatus] = useState<string | null>(null);
  const knownPromoIdsRef = useRef<Set<string> | null>(null);

  // Automatic 6-Hour Encouraging Promotional Offers Scheduler State
  const [autoPromoState, setAutoPromoState] = useState<AutoPromoState>(() => loadAutoPromoState());
  const [autoPromoTick, setAutoPromoTick] = useState(0);

  const {
    loyaltySummary,
    personalReferralCode,
    myReferralClaim,
    claimingReferral,
    claimReferralCode,
  } = useLoyaltyPoints({
    userUid: firebaseUser?.uid ?? null,
    isVerifiedUser: isVerifiedCustomer,
    userProfile,
    userDisplayName: firebaseUser?.displayName ?? null,
    customerOrders,
  });

  // 0. Bidirectional Website URL Hash Routing, Dynamic SEO Title & Scroll Position Restoration
  const { goBackOrNavigate } = useAppHashRouting({
    activePage,
    selectedCategory,
    selectedMerchantId,
    onlyOffers,
    initialGroupCode,
    lang,
    isEn,
    isApprovedMerchant: myMerchant?.status === 'approved',
    isCourierOrSupervisor: Boolean(myCourier?.active || isSupervisor),
    setActivePage,
    setSelectedCategory,
    setSelectedMerchantId,
    setOnlyOffers,
    setCartOpen,
    setInitialGroupCode,
    setSanadWaterInitialTab,
  });

  const handleBackHome = useCallback(() => {
    goBackOrNavigate('#/', () => {
      setSelectedMerchantId('all');
      setSelectedCategory('all');
      setOnlyOffers(false);
      setActivePage('store');
    });
  }, [goBackOrNavigate]);

  const handleBackToCategory = useCallback(
    (category: CategoryId) => {
      goBackOrNavigate(`#/category/${category}`, () => {
        setSelectedMerchantId('all');
        setSelectedCategory(category);
        setActivePage('store');
      });
    },
    [goBackOrNavigate]
  );

  const handleBackToAccount = useCallback(() => {
    goBackOrNavigate('#/auth', () => {
      setActivePage('auth');
    });
  }, [goBackOrNavigate]);

  const handleBackToOwner = useCallback(() => {
    const targetPage = isSiteOwner ? 'owner' : 'cfo';
    goBackOrNavigate(`#/${targetPage}`, () => {
      setActivePage(targetPage);
    });
  }, [goBackOrNavigate, isSiteOwner]);

  // 1. Firebase Auth & Role Resolution
  useEffect(() => {
    let unsubProfile: (() => void) | null = null;
    let unsubSupervisor: (() => void) | null = null;

    const unsubAuth = onAuthStateChanged(auth, async (user) => {
      if (unsubProfile) {
        unsubProfile();
        unsubProfile = null;
      }
      if (unsubSupervisor) {
        unsubSupervisor();
        unsubSupervisor = null;
      }

      setFirebaseUser(user);
      setAuthReady(true);

      if (!user) {
        setUserProfile(null);
        setProfileLoaded(true);
        setMySupervisorDoc(null);
        setSupervisorChecked(true);
        setLoginGatePassed(false);
        setBiometricLocked(false);
        setSavedEnteredSession(false);
        return;
      }

      // Signed-in user exits guest mode automatically
      setGuestBrowsing(false);
      setGuestAuthPromptAction(null);
      try {
        window.sessionStorage.removeItem(GUEST_BROWSING_SESSION_KEY);
      } catch {
        // Ignore storage errors
      }

      // Immediately restore active session on reload without flashing the login screen
      const storedBio = getStoredBiometricCredential();
      const requiresBiometric =
        !!storedBio && storedBio.uid === user.uid && !isBiometricSessionUnlocked();

      if (requiresBiometric) {
        setBiometricLocked(true);
        setLoginGatePassed(false);
      } else {
        setBiometricLocked(false);
        if (getAutoLoginEnabled() || hasSavedEnteredSession()) {
          setLoginGatePassed(true);
          setSavedEnteredSession(true);
          setBiometricSessionUnlocked(true);
        }
      }

      setProfileLoaded(false);
      setSupervisorChecked(false);

      // Listen to customer's own profile document
      const profileRef = doc(db, 'users', user.uid);
      unsubProfile = onSnapshot(
        profileRef,
        (snap) => {
          if (snap.exists()) {
            const prof = snap.data() as UserProfile;
            setUserProfile(prof);
            saveLastAuthHint({
              email: prof.email || user.email || undefined,
              phone: prof.phone || user.phoneNumber || undefined,
              displayName: prof.fullName || user.displayName || undefined,
            });
          } else {
            setUserProfile(null);
            saveLastAuthHint({
              email: user.email || undefined,
              phone: user.phoneNumber || undefined,
              displayName: user.displayName || undefined,
            });
          }
          setProfileLoaded(true);
        },
        (err) => {
          setProfileLoaded(true);
          if (err.code !== 'permission-denied') {
            handleFirestoreError(err, OperationType.GET, `users/${user.uid}`);
          }
        }
      );

      // Listen to supervisor allowlist doc in real time so Owner role/scope edits apply instantly
      if (user.email && user.emailVerified) {
        const supId = emailToId(user.email);
        unsubSupervisor = onSnapshot(
          doc(db, 'supervisors', supId),
          (supSnap) => {
            if (supSnap.exists()) {
              setMySupervisorDoc({
                id: supSnap.id,
                ...(supSnap.data() as Omit<Supervisor, 'id'>),
              });
            } else {
              setMySupervisorDoc(null);
            }
            setSupervisorChecked(true);
          },
          () => {
            setMySupervisorDoc(null);
            setSupervisorChecked(true);
          }
        );
      } else {
        setMySupervisorDoc(null);
        setSupervisorChecked(true);
      }
    });

    return () => {
      unsubAuth();
      if (unsubProfile) unsubProfile();
      if (unsubSupervisor) unsubSupervisor();
    };
  }, []);

  // 1a. Keep auto-login & biometric unlock synced once profile loads
  useEffect(() => {
    if (!authReady || !firebaseUser) return;

    const storedBio = getStoredBiometricCredential();
    const requiresBiometric =
      !!storedBio && storedBio.uid === firebaseUser.uid && !isBiometricSessionUnlocked();

    if (requiresBiometric) {
      setBiometricLocked(true);
      setLoginGatePassed(false);
      return;
    }

    setBiometricLocked(false);

    if (getAutoLoginEnabled() || hasSavedEnteredSession()) {
      setLoginGatePassed(true);
      setSavedEnteredSession(true);
    }
  }, [authReady, firebaseUser, profileLoaded, userProfile, isSupervisor]);

  // 1b. Account Security: Register Linked Device, Enforce Real-Time Remote Sign-Out, and Alert on Unrecognized Device/Location Login
  useEffect(() => {
    const uid = firebaseUser?.uid;
    const isVerifiedAccount = Boolean(
      firebaseUser &&
        (firebaseUser.emailVerified ||
          (firebaseUser.phoneNumber && firebaseUser.phoneNumber.length >= 8))
    );

    if (!authReady || !uid || !isVerifiedAccount) {
      knownSecurityAlertIdsRef.current = null;
      deviceRegisteredKeyRef.current = '';
      setLiveSecurityLoginToast(null);
      return;
    }

    let cancelled = false;
    let unsubDevice: (() => void) | null = null;
    let unsubAlerts: (() => void) | null = null;

    const currentDeviceId = getOrCreateCurrentDeviceId();
    const loginMethod = resolveFirebaseLoginMethod(firebaseUser?.providerData);

    const triggerAlertNotification = (alert: {
      id: string;
      deviceName: string;
      locationLabel: string;
      isNewDevice: boolean;
      isNewLocation: boolean;
    }) => {
      const prefs = getSecurityAlertPreferences(uid, userProfile?.email || firebaseUser?.email);
      const detectedAtLabel = new Date().toLocaleString('ar-EG', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });

      if (prefs.inAppEnabled) {
        setLiveSecurityLoginToast({
          ...alert,
          detectedAtLabel,
        });
        playSecurityAlertChime();
        triggerHaptic('warning');
      }

      if (prefs.pushEnabled) {
        void showNewDeviceLoginNotification(alert);
      }
    };

    const runRegistrationAndListeners = async () => {
      const regKey = `${uid}:${currentDeviceId}:${userProfile?.detailedAddress || ''}`;
      if (deviceRegisteredKeyRef.current !== regKey) {
        deviceRegisteredKeyRef.current = regKey;
        const result = await registerDeviceAndAuditLogin({
          uid,
          loginMethod,
          userProfile,
        });
        if (!cancelled && result?.isUnrecognizedAlert && result.logId) {
          if (!knownSecurityAlertIdsRef.current) {
            knownSecurityAlertIdsRef.current = new Set([result.logId]);
          } else {
            knownSecurityAlertIdsRef.current.add(result.logId);
          }
          triggerAlertNotification({
            id: result.logId,
            deviceName: result.deviceName,
            locationLabel: result.locationLabel,
            isNewDevice: result.isNewDevice,
            isNewLocation: result.isNewLocation,
          });
        }
      }

      if (cancelled) return;

      // Real-time listener on THIS device doc -> immediately sign out if revoked remotely from another device
      const deviceRef = doc(db, 'users', uid, 'devices', currentDeviceId);
      unsubDevice = onSnapshot(
        deviceRef,
        (snap) => {
          if (cancelled || !snap.exists()) return;
          const data = snap.data() as { revoked?: boolean };
          if (data?.revoked === true) {
            setBiometricSessionUnlocked(false);
            setBiometricLocked(false);
            setLoginGatePassed(false);
            setSavedEnteredSession(false);
            setRemoteRevokedNotice(
              'تم تسجيل خروجك من هذا الجهاز عن بُعد من إعدادات «الأجهزة المرتبطة» لحماية حسابك.'
            );
            void signOut(auth);
          }
        },
        () => {
          // Ignore silent listener errors on sign-out transition
        }
      );

      // Real-time cross-device listener for brand-new unrecognized device/location login alerts
      const alertsQuery = query(
        collection(db, 'users', uid, 'activityLogs'),
        where('isUnrecognizedAlert', '==', true),
        where('alertAcknowledged', '==', false),
        limit(25)
      );
      unsubAlerts = onSnapshot(
        alertsQuery,
        (snap) => {
          if (cancelled) return;
          if (!knownSecurityAlertIdsRef.current) {
            knownSecurityAlertIdsRef.current = new Set(snap.docs.map((d) => d.id));
            return;
          }
          for (const d of snap.docs) {
            if (!knownSecurityAlertIdsRef.current.has(d.id)) {
              knownSecurityAlertIdsRef.current.add(d.id);
              const log = d.data() as UserActivityLog;
              triggerAlertNotification({
                id: d.id,
                deviceName: log.deviceName || 'جهاز جديد',
                locationLabel: log.locationLabel || 'موقع جغرافي جديد',
                isNewDevice: log.actionType === 'new_device_login',
                isNewLocation: log.actionType === 'new_location_login',
              });
            }
          }
        },
        () => {
          // Ignore silent listener errors
        }
      );
    };

    void runRegistrationAndListeners();

    return () => {
      cancelled = true;
      if (unsubDevice) unsubDevice();
      if (unsubAlerts) unsubAlerts();
    };
  }, [authReady, firebaseUser, userProfile]);

  async function handleGlobalSignOut() {
    try {
      setBiometricSessionUnlocked(false);
      setBiometricLocked(false);
      setLoginGatePassed(false);
      setSavedEnteredSession(false);
      setGuestBrowsing(false);
      setGuestAuthPromptAction(null);
      try {
        window.localStorage.removeItem(LAST_ROUTE_STORAGE_KEY);
        window.sessionStorage.removeItem(GUEST_BROWSING_SESSION_KEY);
      } catch {
        // Ignore storage errors
      }
      setActivePage('store');
      await signOut(auth);
    } catch (err) {
      console.error('Sign out error:', err);
    }
  }

  function enterGuestMode() {
    try {
      window.sessionStorage.setItem(GUEST_BROWSING_SESSION_KEY, '1');
    } catch {
      // Ignore storage errors
    }
    setGuestBrowsing(true);
    setGuestAuthPromptAction(null);
    setActivePage('store');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function openLoginFromGuest() {
    try {
      window.sessionStorage.removeItem(GUEST_BROWSING_SESSION_KEY);
    } catch {
      // Ignore storage errors
    }
    setGuestAuthPromptAction(null);
    setDetailProduct(null);
    setCustomizeMealProduct(null);
    setCartOpen(false);
    setMobileSidebarOpen(false);
    setCategoriesOpen(false);
    setGuestBrowsing(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function requireLoginForAction(actionLabel: string): boolean {
    if (firebaseUser) return true;
    triggerHaptic('warning');
    setGuestAuthPromptAction(actionLabel);
    return false;
  }

  function handleAppNavigate(page: ActivePage) {
    if (
      (page === 'gameya' && !FEATURE_FLAGS.sanadGameya) ||
      (page === 'sanad_cash' && !FEATURE_FLAGS.sanadCash)
    ) {
      setActivePage('store');
      return;
    }
    if (!firebaseUser) {
      if (page === 'auth') {
        openLoginFromGuest();
        return;
      }
      if (page === 'wishlist') {
        requireLoginForAction('عرض وحفظ قائمة المفضلة');
        return;
      }
      if (page === 'track') {
        requireLoginForAction('تتبع الطلبات');
        return;
      }
      if (page === 'orders') {
        requireLoginForAction('عرض طلباتك وكشف الحساب');
        return;
      }
      if (page === 'merchant') {
        requireLoginForAction('الانضمام كتاجر أو مطعم على منصة سند');
        return;
      }
      if (page === 'courier') {
        requireLoginForAction('الانضمام كمندوب توصيل في منصة سند');
        return;
      }
    }
    setActivePage(page);
  }

  function handleOpenCartDrawer() {
    if (!requireLoginForAction('عرض سلة المشتريات وإتمام الطلب')) return;
    setCartOpen(true);
  }

  // 1b. Partner Role Profiles (Merchant / Courier / HR / Pending Couriers) handled by usePartnerRoleProfiles hook

  // 1b-2. Real-Time Incoming Orders & Monthly Account Statement for Approved Merchant
  useEffect(() => {
    if (!firebaseUser || !firebaseUser.emailVerified || !myMerchant || myMerchant.status !== 'approved') {
      setMerchantOrders([]);
      setLiveMerchantOrderToast(null);
      knownMerchantOrderIdsRef.current = null;
      return;
    }

    const merchantId = myMerchant.id;
    const seenKey = `sanad_seen_merchant_orders_v1_${merchantId}`;

    const readSeenIds = (): Set<string> => {
      try {
        const raw = window.localStorage.getItem(seenKey);
        if (!raw) return new Set();
        const parsed = JSON.parse(raw) as unknown;
        if (Array.isArray(parsed)) {
          return new Set(parsed.filter((id): id is string => typeof id === 'string'));
        }
      } catch {
        // Ignore storage errors
      }
      return new Set();
    };

    const persistSeenIds = (ids: Set<string>) => {
      try {
        window.localStorage.setItem(seenKey, JSON.stringify(Array.from(ids).slice(-200)));
      } catch {
        // Ignore storage errors
      }
    };

    const q = query(
      collection(db, 'merchantOrders'),
      where('merchantId', '==', merchantId),
      limit(120)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: MerchantOrder[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<MerchantOrder, 'id'>) }))
          .sort((a, b) => {
            const ta = (a.createdAt as { toMillis?: () => number } | null)?.toMillis?.() ?? 0;
            const tb = (b.createdAt as { toMillis?: () => number } | null)?.toMillis?.() ?? 0;
            return tb - ta;
          });
        setMerchantOrders(list);

        const nextSet = new Set(list.map((ord) => ord.id));
        const newlyArrived: MerchantOrder[] = [];

        if (knownMerchantOrderIdsRef.current !== null) {
          const prevSet = knownMerchantOrderIdsRef.current;
          for (const ord of list) {
            if (!prevSet.has(ord.id) && !ord.merchantSeen && ord.orderStatus !== 'cancelled') {
              newlyArrived.push(ord);
            }
          }
        } else {
          const seenStored = readSeenIds();
          for (const ord of list) {
            if (!seenStored.has(ord.id) && !ord.merchantSeen && ord.orderStatus !== 'cancelled') {
              newlyArrived.push(ord);
            }
          }
        }

        knownMerchantOrderIdsRef.current = nextSet;
        const mergedSeen = readSeenIds();
        list.forEach((ord) => mergedSeen.add(ord.id));
        persistSeenIds(mergedSeen);

        if (newlyArrived.length > 0) {
          setPartnerAlertMuted(false);
          setLiveMerchantOrderToast(newlyArrived[0]);
          triggerHaptic('success');
          playAdminAlertChime();
          if (getNotificationPermissionState() === 'granted') {
            newlyArrived.forEach((ord) => {
              void showMerchantNewOrderNotification(ord);
            });
          }
        }
      },
      (err) => {
        if (err.code !== 'permission-denied') {
          handleFirestoreError(err, OperationType.LIST, 'merchantOrders');
        }
      }
    );

    return () => unsub();
  }, [firebaseUser?.uid, firebaseUser?.emailVerified, myMerchant?.id, myMerchant?.status]);

  const unreadMerchantOrdersCount = useMemo(
    () => merchantOrders.filter((o) => !o.merchantSeen && o.orderStatus !== 'cancelled').length,
    [merchantOrders]
  );

  // Auto-clear merchant toast once the order is acknowledged/accepted
  useEffect(() => {
    if (!liveMerchantOrderToast) return;
    const latest = merchantOrders.find((o) => o.id === liveMerchantOrderToast.id);
    if (!latest || latest.merchantSeen || latest.orderStatus === 'cancelled') {
      setLiveMerchantOrderToast(null);
    }
  }, [liveMerchantOrderToast, merchantOrders]);

  // 1b-3. Real-Time Assigned Delivery Orders & Live Dispatch Alerts for Active Courier
  useEffect(() => {
    if (!firebaseUser || !firebaseUser.emailVerified || !myCourier || !myCourier.active) {
      setCourierAssignedOrders([]);
      setLiveCourierOrderToast(null);
      knownCourierNotifKeysRef.current = null;
      return;
    }

    const courierId = myCourier.id;
    const seenKey = `sanad_seen_courier_dispatches_v1_${courierId}`;

    const readSeenKeys = (): Set<string> => {
      try {
        const raw = window.localStorage.getItem(seenKey);
        if (!raw) return new Set();
        const parsed = JSON.parse(raw) as unknown;
        if (Array.isArray(parsed)) {
          return new Set(parsed.filter((k): k is string => typeof k === 'string'));
        }
      } catch {
        // Ignore storage errors
      }
      return new Set();
    };

    const persistSeenKeys = (keys: Set<string>) => {
      try {
        window.localStorage.setItem(seenKey, JSON.stringify(Array.from(keys).slice(-200)));
      } catch {
        // Ignore storage errors
      }
    };

    const q = query(collection(db, 'orders'), where('assignedCourierId', '==', courierId));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: Order[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Order, 'id'>) }))
          .sort((a, b) => {
            const ta =
              (a.courierNotifiedAt as { toMillis?: () => number } | null)?.toMillis?.() ??
              (a.updatedAt as { toMillis?: () => number } | null)?.toMillis?.() ??
              (a.createdAt as { toMillis?: () => number } | null)?.toMillis?.() ??
              0;
            const tb =
              (b.courierNotifiedAt as { toMillis?: () => number } | null)?.toMillis?.() ??
              (b.updatedAt as { toMillis?: () => number } | null)?.toMillis?.() ??
              (b.createdAt as { toMillis?: () => number } | null)?.toMillis?.() ??
              0;
            return tb - ta;
          });

        setCourierAssignedOrders(list);

        const notifKeyOf = (ord: Order) => {
          const notifTs =
            (ord.courierNotifiedAt as { toMillis?: () => number } | null)?.toMillis?.() ?? 0;
          return `${ord.id}_${notifTs}`;
        };

        const activeUnread = list.filter(
          (ord) =>
            ord.courierSeen === false &&
            ord.status !== 'delivered' &&
            ord.status !== 'cancelled'
        );

        const nextSet = new Set(list.map(notifKeyOf));
        const newlyArrived: Order[] = [];

        if (knownCourierNotifKeysRef.current !== null) {
          const prevSet = knownCourierNotifKeysRef.current;
          for (const ord of activeUnread) {
            if (!prevSet.has(notifKeyOf(ord))) {
              newlyArrived.push(ord);
            }
          }
        } else {
          const seenStored = readSeenKeys();
          for (const ord of activeUnread) {
            if (!seenStored.has(notifKeyOf(ord))) {
              newlyArrived.push(ord);
            }
          }
        }

        knownCourierNotifKeysRef.current = nextSet;
        const mergedSeen = readSeenKeys();
        list.forEach((ord) => mergedSeen.add(notifKeyOf(ord)));
        persistSeenKeys(mergedSeen);

        if (newlyArrived.length > 0) {
          setPartnerAlertMuted(false);
          setLiveCourierOrderToast(newlyArrived[0]);
          triggerHaptic('success');
          playAdminAlertChime();
          if (getNotificationPermissionState() === 'granted') {
            newlyArrived.forEach((ord) => {
              void showCourierAssignedOrderNotification(ord, formatPickupSourcesShort(ord));
            });
          }
        }
      },
      (err) => {
        if (err.code !== 'permission-denied') {
          handleFirestoreError(err, OperationType.LIST, 'orders');
        }
      }
    );

    return () => unsub();
  }, [firebaseUser?.uid, firebaseUser?.emailVerified, myCourier?.id, myCourier?.active]);

  // 1b-2. Real-Time Sanad Wassali Talab Errands (sanad_delivery scope)
  useEffect(() => {
    if (!firebaseUser?.uid || !firebaseUser.emailVerified || !canErrands) {
      setLiveErrandSupervisorToast(null);
      knownErrandSupIdsRef.current = null;
      return;
    }

    const q = query(
      collection(db, 'errandDeliveries'),
      where('status', '==', 'pending_review')
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: ErrandDelivery[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<ErrandDelivery, 'id'>) }))
          .sort((a, b) => {
            const ta = (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            const tb = (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            return tb - ta;
          });

        const nextSet = new Set(list.map((e) => e.id));
        if (knownErrandSupIdsRef.current !== null) {
          const prev = knownErrandSupIdsRef.current;
          const newlyAdded = list.find((e) => !prev.has(e.id));
          if (newlyAdded) {
            setLiveErrandSupervisorToast(newlyAdded);
            playAdminAlertChime();
            triggerHaptic('warning');
          }
        } else {
          const unseen = list.find((e) => e.supervisorSeen === false);
          if (unseen) {
            setLiveErrandSupervisorToast(unseen);
            playAdminAlertChime();
          }
        }
        knownErrandSupIdsRef.current = nextSet;
      },
      (err) => {
        if (err.code !== 'permission-denied') {
          handleFirestoreError(err, OperationType.LIST, 'errandDeliveries');
        }
      }
    );
    return () => unsub();
  }, [firebaseUser?.uid, firebaseUser?.emailVerified, canErrands]);

  // 1b-2b. Real-Time Sanad Car Driver Applications (sanad_car scope)
  useEffect(() => {
    if (!firebaseUser?.uid || !firebaseUser.emailVerified || !canCar) {
      setLiveCarDriverSupervisorToast(null);
      knownCarDriverSupIdsRef.current = null;
      return;
    }

    const q = query(
      collection(db, 'carDrivers'),
      where('status', '==', 'pending')
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: CarDriver[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<CarDriver, 'id'>) }))
          .sort((a, b) => {
            const ta = (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            const tb = (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            return tb - ta;
          });

        const nextSet = new Set(list.map((d) => d.id));
        if (knownCarDriverSupIdsRef.current !== null) {
          const prev = knownCarDriverSupIdsRef.current;
          const newlyAdded = list.find((d) => !prev.has(d.id));
          if (newlyAdded) {
            setLiveCarDriverSupervisorToast(newlyAdded);
            playAdminAlertChime();
            triggerHaptic('warning');
          }
        }
        knownCarDriverSupIdsRef.current = nextSet;
      },
      (err) => {
        if (err.code !== 'permission-denied') {
          handleFirestoreError(err, OperationType.LIST, 'carDrivers');
        }
      }
    );
    return () => unsub();
  }, [firebaseUser?.uid, firebaseUser?.emailVerified, canCar]);

  // 1b-2c. Real-Time Sanad Car Inter-Governorate Requests (sanad_car scope)
  useEffect(() => {
    if (!firebaseUser?.uid || !firebaseUser.emailVerified || !canCar) {
      setLiveCarIntercitySupervisorToast(null);
      knownCarIntercitySupKeysRef.current = null;
      return;
    }

    const q = query(
      collection(db, 'carIntercityRequests'),
      where('supervisorSeen', '==', false)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: CarIntercityRequest[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<CarIntercityRequest, 'id'>) }))
          .sort((a, b) => {
            const ta = (a.updatedAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            const tb = (b.updatedAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            return tb - ta;
          });

        const nextKeys = new Set(list.map((r) => `${r.id}:${r.status}`));
        if (knownCarIntercitySupKeysRef.current !== null) {
          const prev = knownCarIntercitySupKeysRef.current;
          const newlyAdded = list.find((r) => !prev.has(`${r.id}:${r.status}`));
          if (newlyAdded) {
            setLiveCarIntercitySupervisorToast(newlyAdded);
            playAdminAlertChime();
            triggerHaptic('warning');
          }
        } else if (list.length > 0 && list[0].status === 'pending_quote') {
          setLiveCarIntercitySupervisorToast(list[0]);
          playAdminAlertChime();
        }
        knownCarIntercitySupKeysRef.current = nextKeys;
      },
      (err) => {
        if (err.code !== 'permission-denied') {
          handleFirestoreError(err, OperationType.LIST, 'carIntercityRequests');
        }
      }
    );
    return () => unsub();
  }, [firebaseUser?.uid, firebaseUser?.emailVerified, canCar]);

  // 1b-2d. Real-Time Sanad Car Inter-Governorate Quote/Confirmation Alerts for Customer (ONLY shows customerTotalEgp)
  useEffect(() => {
    if (!firebaseUser?.uid || !firebaseUser.emailVerified || !watchCarService) {
      setLiveCustomerIntercityToast(null);
      knownCustomerIntercityKeysRef.current = null;
      return;
    }

    const q = query(
      collection(db, 'carIntercityRequests'),
      where('customerId', '==', firebaseUser.uid),
      limit(25)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: CarIntercityRequest[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<CarIntercityRequest, 'id'>) }))
          .filter((r) => r.customerNotified === false && (r.status === 'quoted' || r.status === 'confirmed' || r.status === 'completed'))
          .sort((a, b) => {
            const ta = (a.updatedAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            const tb = (b.updatedAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            return tb - ta;
          });

        const nextKeys = new Set(list.map((r) => `${r.id}:${r.status}:${r.customerTotalEgp}`));
        if (knownCustomerIntercityKeysRef.current !== null) {
          const prev = knownCustomerIntercityKeysRef.current;
          const newlyAdded = list.find((r) => !prev.has(`${r.id}:${r.status}:${r.customerTotalEgp}`));
          if (newlyAdded) {
            setLiveCustomerIntercityToast(newlyAdded);
            playAdminAlertChime();
            triggerHaptic('success');
          }
        } else if (list.length > 0) {
          setLiveCustomerIntercityToast(list[0]);
        }
        knownCustomerIntercityKeysRef.current = nextKeys;
      },
      (err) => {
        if (err.code !== 'permission-denied') {
          handleFirestoreError(err, OperationType.LIST, 'carIntercityRequests');
        }
      }
    );
    return () => unsub();
  }, [firebaseUser?.uid, firebaseUser?.emailVerified, watchCarService]);

  // 1b-2e. Real-Time Sanad Roadside Provider Applications & Breakdown Requests (sanad_roadside scope)
  useEffect(() => {
    if (!firebaseUser?.uid || !firebaseUser.emailVerified || !canRoadside) {
      setLiveRoadsideProviderSupervisorToast(null);
      setLiveRoadsideRequestSupervisorToast(null);
      knownRoadsideProviderSupIdsRef.current = null;
      knownRoadsideRequestSupKeysRef.current = null;
      return;
    }

    const qProv = query(collection(db, 'roadsideProviders'), where('status', '==', 'pending'));
    const unsubProv = onSnapshot(
      qProv,
      (snap) => {
        const list: RoadsideProvider[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<RoadsideProvider, 'id'>) }))
          .sort((a, b) => {
            const ta = (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            const tb = (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            return tb - ta;
          });
        const nextIds = new Set(list.map((p) => p.id));
        if (knownRoadsideProviderSupIdsRef.current !== null) {
          const prev = knownRoadsideProviderSupIdsRef.current;
          const newlyAdded = list.find((p) => !prev.has(p.id));
          if (newlyAdded) {
            setLiveRoadsideProviderSupervisorToast(newlyAdded);
            playAdminAlertChime();
            triggerHaptic('warning');
          }
        }
        knownRoadsideProviderSupIdsRef.current = nextIds;
      },
      (err) => {
        if (err.code !== 'permission-denied') {
          handleFirestoreError(err, OperationType.LIST, 'roadsideProviders');
        }
      }
    );

    const qReq = query(collection(db, 'roadsideRequests'), where('supervisorSeen', '==', false));
    const unsubReq = onSnapshot(
      qReq,
      (snap) => {
        const list: RoadsideRequest[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<RoadsideRequest, 'id'>) }))
          .sort((a, b) => {
            const ta = (a.updatedAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            const tb = (b.updatedAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            return tb - ta;
          });
        const nextKeys = new Set(list.map((r) => `${r.id}:${r.status}`));
        if (knownRoadsideRequestSupKeysRef.current !== null) {
          const prev = knownRoadsideRequestSupKeysRef.current;
          const newlyAdded = list.find((r) => !prev.has(`${r.id}:${r.status}`));
          if (newlyAdded) {
            setLiveRoadsideRequestSupervisorToast(newlyAdded);
            playAdminAlertChime();
            triggerHaptic('warning');
          }
        } else if (list.length > 0 && list[0].status === 'pending_dispatch') {
          setLiveRoadsideRequestSupervisorToast(list[0]);
          playAdminAlertChime();
        }
        knownRoadsideRequestSupKeysRef.current = nextKeys;
      },
      (err) => {
        if (err.code !== 'permission-denied') {
          handleFirestoreError(err, OperationType.LIST, 'roadsideRequests');
        }
      }
    );

    return () => {
      unsubProv();
      unsubReq();
    };
  }, [firebaseUser?.uid, firebaseUser?.emailVerified, canRoadside]);

  // 1b-2f. Real-Time Sanad Roadside Alerts for Customer (ONLY shows customerTotalEgp, zero mention of 10%)
  useEffect(() => {
    if (!firebaseUser?.uid || !firebaseUser.emailVerified || !watchRoadsideService) {
      setLiveCustomerRoadsideToast(null);
      knownCustomerRoadsideKeysRef.current = null;
      return;
    }

    const q = query(
      collection(db, 'roadsideRequests'),
      where('customerId', '==', firebaseUser.uid),
      limit(25)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: RoadsideRequest[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<RoadsideRequest, 'id'>) }))
          .filter(
            (r) =>
              r.customerNotified === false &&
              (r.status === 'quoted' ||
                r.status === 'dispatched' ||
                r.status === 'arrived' ||
                r.status === 'working' ||
                r.status === 'completed')
          )
          .sort((a, b) => {
            const ta = (a.updatedAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            const tb = (b.updatedAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            return tb - ta;
          });

        const nextKeys = new Set(list.map((r) => `${r.id}:${r.status}:${r.customerTotalEgp}`));
        if (knownCustomerRoadsideKeysRef.current !== null) {
          const prev = knownCustomerRoadsideKeysRef.current;
          const newlyAdded = list.find((r) => !prev.has(`${r.id}:${r.status}:${r.customerTotalEgp}`));
          if (newlyAdded) {
            setLiveCustomerRoadsideToast(newlyAdded);
            playAdminAlertChime();
            triggerHaptic('success');
          }
        } else if (list.length > 0) {
          setLiveCustomerRoadsideToast(list[0]);
        }
        knownCustomerRoadsideKeysRef.current = nextKeys;
      },
      (err) => {
        if (err.code !== 'permission-denied') {
          handleFirestoreError(err, OperationType.LIST, 'roadsideRequests');
        }
      }
    );
    return () => unsub();
  }, [firebaseUser?.uid, firebaseUser?.emailVerified, watchRoadsideService]);

  // 1b-2g. Real-Time Sanad Craftsman Provider Applications & Maintenance Requests (sanad_craftsman scope)
  useEffect(() => {
    if (!firebaseUser?.uid || !firebaseUser.emailVerified || !canCraftsman) {
      setLiveCraftsmanProviderSupervisorToast(null);
      setLiveCraftsmanRequestSupervisorToast(null);
      knownCraftsmanProviderSupIdsRef.current = null;
      knownCraftsmanRequestSupKeysRef.current = null;
      return;
    }

    const qProv = query(collection(db, 'craftsmanProviders'), where('status', '==', 'pending'));
    const unsubProv = onSnapshot(
      qProv,
      (snap) => {
        const list: CraftsmanProvider[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<CraftsmanProvider, 'id'>) }))
          .sort((a, b) => {
            const ta = (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            const tb = (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            return tb - ta;
          });
        const nextIds = new Set(list.map((p) => p.id));
        if (knownCraftsmanProviderSupIdsRef.current !== null) {
          const prev = knownCraftsmanProviderSupIdsRef.current;
          const newlyAdded = list.find((p) => !prev.has(p.id));
          if (newlyAdded) {
            setLiveCraftsmanProviderSupervisorToast(newlyAdded);
            playAdminAlertChime();
            triggerHaptic('warning');
          }
        }
        knownCraftsmanProviderSupIdsRef.current = nextIds;
      },
      (err) => {
        if (err.code !== 'permission-denied') {
          handleFirestoreError(err, OperationType.LIST, 'craftsmanProviders');
        }
      }
    );

    const qReq = query(collection(db, 'craftsmanRequests'), where('supervisorSeen', '==', false));
    const unsubReq = onSnapshot(
      qReq,
      (snap) => {
        const list: CraftsmanRequest[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<CraftsmanRequest, 'id'>) }))
          .sort((a, b) => {
            const ta = (a.updatedAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            const tb = (b.updatedAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            return tb - ta;
          });
        const nextKeys = new Set(list.map((r) => `${r.id}:${r.status}`));
        if (knownCraftsmanRequestSupKeysRef.current !== null) {
          const prev = knownCraftsmanRequestSupKeysRef.current;
          const newlyAdded = list.find((r) => !prev.has(`${r.id}:${r.status}`));
          if (newlyAdded) {
            setLiveCraftsmanRequestSupervisorToast(newlyAdded);
            playAdminAlertChime();
            triggerHaptic('warning');
          }
        } else if (list.length > 0 && list[0].status === 'pending_review') {
          setLiveCraftsmanRequestSupervisorToast(list[0]);
          playAdminAlertChime();
        }
        knownCraftsmanRequestSupKeysRef.current = nextKeys;
      },
      (err) => {
        if (err.code !== 'permission-denied') {
          handleFirestoreError(err, OperationType.LIST, 'craftsmanRequests');
        }
      }
    );

    return () => {
      unsubProv();
      unsubReq();
    };
  }, [firebaseUser?.uid, firebaseUser?.emailVerified, canCraftsman]);

  // 1b-2h. Real-Time Sanad Craftsman Alerts for Customer (ONLY shows customerTotalEgp, zero mention of 10%)
  useEffect(() => {
    if (!firebaseUser?.uid || !firebaseUser.emailVerified || !watchCraftsmanService) {
      setLiveCustomerCraftsmanToast(null);
      knownCustomerCraftsmanKeysRef.current = null;
      return;
    }

    const q = query(
      collection(db, 'craftsmanRequests'),
      where('customerId', '==', firebaseUser.uid),
      limit(25)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: CraftsmanRequest[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<CraftsmanRequest, 'id'>) }))
          .filter(
            (r) =>
              r.customerNotified === false &&
              (r.status === 'quoted' ||
                r.status === 'assigned' ||
                r.status === 'on_the_way' ||
                r.status === 'working' ||
                r.status === 'completed')
          )
          .sort((a, b) => {
            const ta = (a.updatedAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            const tb = (b.updatedAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            return tb - ta;
          });

        const nextKeys = new Set(list.map((r) => `${r.id}:${r.status}:${r.customerTotalEgp}`));
        if (knownCustomerCraftsmanKeysRef.current !== null) {
          const prev = knownCustomerCraftsmanKeysRef.current;
          const newlyAdded = list.find((r) => !prev.has(`${r.id}:${r.status}:${r.customerTotalEgp}`));
          if (newlyAdded) {
            setLiveCustomerCraftsmanToast(newlyAdded);
            playAdminAlertChime();
            triggerHaptic('success');
          }
        } else if (list.length > 0) {
          setLiveCustomerCraftsmanToast(list[0]);
        }
        knownCustomerCraftsmanKeysRef.current = nextKeys;
      },
      (err) => {
        if (err.code !== 'permission-denied') {
          handleFirestoreError(err, OperationType.LIST, 'craftsmanRequests');
        }
      }
    );
    return () => unsub();
  }, [firebaseUser?.uid, firebaseUser?.emailVerified, watchCraftsmanService]);

  // 1b-3. Real-Time Sanad Wassali Talab Errands Assigned to Active Courier
  useEffect(() => {
    if (!firebaseUser?.uid || !firebaseUser.emailVerified || !myCourier?.active || !myCourier.id) {
      setCourierAssignedErrands([]);
      setLiveCourierErrandToast(null);
      knownCourierErrandIdsRef.current = null;
      return;
    }

    const q = query(
      collection(db, 'errandDeliveries'),
      where('assignedCourierId', '==', myCourier.id)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: ErrandDelivery[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<ErrandDelivery, 'id'>) }))
          .sort((a, b) => {
            const ta = (a.updatedAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            const tb = (b.updatedAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            return tb - ta;
          });
        setCourierAssignedErrands(list);

        const awaiting = list.filter((e) => e.status === 'assigned_to_courier');
        const nextSet = new Set(awaiting.map((e) => e.id));
        if (knownCourierErrandIdsRef.current !== null) {
          const prev = knownCourierErrandIdsRef.current;
          const newlyAssigned = awaiting.find((e) => !prev.has(e.id));
          if (newlyAssigned) {
            setPartnerAlertMuted(false);
            setLiveCourierErrandToast(newlyAssigned);
            playAdminAlertChime();
            triggerHaptic('warning');
          }
        } else if (awaiting.length > 0) {
          setPartnerAlertMuted(false);
          setLiveCourierErrandToast(awaiting[0]);
          playAdminAlertChime();
        }
        knownCourierErrandIdsRef.current = nextSet;
      },
      (err) => {
        if (err.code !== 'permission-denied') {
          handleFirestoreError(err, OperationType.LIST, 'errandDeliveries');
        }
      }
    );
    return () => unsub();
  }, [firebaseUser?.uid, firebaseUser?.emailVerified, myCourier?.id, myCourier?.active]);

  // Auto-clear courier errand toast once courier approves/declines
  useEffect(() => {
    if (!liveCourierErrandToast) return;
    const latest = courierAssignedErrands.find((e) => e.id === liveCourierErrandToast.id);
    if (!latest || latest.status !== 'assigned_to_courier') {
      setLiveCourierErrandToast(null);
    }
  }, [liveCourierErrandToast, courierAssignedErrands]);

  // 1b-4. Real-Time Sanad Wassali Talab Status Alerts for Customer
  useEffect(() => {
    if (!firebaseUser?.uid || !firebaseUser.emailVerified || !watchDeliveryService) {
      setLiveCustomerErrandToast(null);
      knownCustomerErrandKeysRef.current = null;
      return;
    }

    const q = query(
      collection(db, 'errandDeliveries'),
      where('customerId', '==', firebaseUser.uid),
      limit(25)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: ErrandDelivery[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<ErrandDelivery, 'id'>) }))
          .sort((a, b) => {
            const ta = (a.updatedAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            const tb = (b.updatedAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            return tb - ta;
          });

        const keyOf = (e: ErrandDelivery) => `${e.id}:${e.status}`;
        const unnotified = list.filter(
          (e) =>
            e.customerNotified === false &&
            (e.status === 'courier_accepted' || e.status === 'delivered')
        );
        const nextSet = new Set(list.map(keyOf));
        if (knownCustomerErrandKeysRef.current !== null) {
          const prev = knownCustomerErrandKeysRef.current;
          const fresh = unnotified.find((e) => !prev.has(keyOf(e)));
          if (fresh) {
            setLiveCustomerErrandToast(fresh);
            triggerHaptic('success');
          }
        } else if (unnotified.length > 0) {
          setLiveCustomerErrandToast(unnotified[0]);
        }
        knownCustomerErrandKeysRef.current = nextSet;
      },
      (err) => {
        if (err.code !== 'permission-denied') {
          handleFirestoreError(err, OperationType.LIST, 'errandDeliveries');
        }
      }
    );
    return () => unsub();
  }, [firebaseUser?.uid, firebaseUser?.emailVerified, watchDeliveryService]);

  const unreadCourierErrandsCount = useMemo(
    () => courierAssignedErrands.filter((e) => e.status === 'assigned_to_courier').length,
    [courierAssignedErrands]
  );

  const unreadCourierOrdersCount = useMemo(
    () =>
      courierAssignedOrders.filter(
        (o) => o.courierSeen === false && o.status !== 'delivered' && o.status !== 'cancelled'
      ).length + unreadCourierErrandsCount,
    [courierAssignedOrders, unreadCourierErrandsCount]
  );

  // Auto-clear courier toast once the courier accepts/acknowledges the dispatch
  useEffect(() => {
    if (!liveCourierOrderToast) return;
    const latest = courierAssignedOrders.find((o) => o.id === liveCourierOrderToast.id);
    if (
      !latest ||
      latest.courierSeen !== false ||
      latest.status === 'delivered' ||
      latest.status === 'cancelled'
    ) {
      setLiveCourierOrderToast(null);
    }
  }, [liveCourierOrderToast, courierAssignedOrders]);

  // Recurring audible + haptic chime every 26s while any incoming merchant or courier order awaits acceptance
  const hasUnacceptedPartnerOrder =
    (myMerchant?.status === 'approved' && unreadMerchantOrdersCount > 0) ||
    (Boolean(myCourier?.active) && unreadCourierOrdersCount > 0);

  useEffect(() => {
    if (!hasUnacceptedPartnerOrder || partnerAlertMuted) return;
    const intervalId = window.setInterval(() => {
      playAdminAlertChime();
      triggerHaptic('warning');
    }, 26000);
    return () => window.clearInterval(intervalId);
  }, [hasUnacceptedPartnerOrder, partnerAlertMuted]);

  // 1c. Real-Time Pending Merchants & Restaurants Requests (store_ops scope)
  useEffect(() => {
    if (!firebaseUser || !canStoreOps) {
      setPendingMerchantRequests([]);
      setPendingMerchantsCount(0);
      setLiveMerchantSupervisorToast(null);
      knownPendingMerchantIdsRef.current = null;
      return;
    }

    const uid = firebaseUser.uid;
    const seenKey = `sanad_seen_pending_merchants_v1_${uid}`;

    const readSeenIds = (): Set<string> => {
      try {
        const raw = window.localStorage.getItem(seenKey);
        if (!raw) return new Set();
        const parsed = JSON.parse(raw) as unknown;
        if (Array.isArray(parsed)) {
          return new Set(parsed.filter((id): id is string => typeof id === 'string'));
        }
      } catch {
        // Ignore storage errors
      }
      return new Set();
    };

    const persistSeenIds = (ids: Set<string>) => {
      try {
        window.localStorage.setItem(seenKey, JSON.stringify(Array.from(ids).slice(-100)));
      } catch {
        // Ignore storage errors
      }
    };

    const q = query(collection(db, 'merchants'), where('status', '==', 'pending'));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: Merchant[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Merchant, 'id'>) }))
          .sort((a, b) => {
            const ta = (a.updatedAt as { toMillis?: () => number } | null)?.toMillis?.() ?? 0;
            const tb = (b.updatedAt as { toMillis?: () => number } | null)?.toMillis?.() ?? 0;
            return tb - ta;
          });
        setPendingMerchantRequests(list);
        setPendingMerchantsCount(list.length);

        const nextSet = new Set(list.map((m) => m.id));
        const newlyArrived: Merchant[] = [];

        if (knownPendingMerchantIdsRef.current !== null) {
          const prevSet = knownPendingMerchantIdsRef.current;
          for (const item of list) {
            if (!prevSet.has(item.id)) newlyArrived.push(item);
          }
        } else {
          const seenStored = readSeenIds();
          for (const item of list) {
            if (!seenStored.has(item.id)) newlyArrived.push(item);
          }
        }

        knownPendingMerchantIdsRef.current = nextSet;
        const mergedSeen = readSeenIds();
        list.forEach((item) => mergedSeen.add(item.id));
        persistSeenIds(mergedSeen);

        if (newlyArrived.length > 0) {
          setLiveMerchantSupervisorToast(newlyArrived[0]);
          playAdminAlertChime();
          if (getNotificationPermissionState() === 'granted') {
            newlyArrived.forEach((req) => {
              void showNewMerchantRequestNotification(req);
            });
          }
        }
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'merchants')
    );
    return () => unsub();
  }, [firebaseUser, canStoreOps]);

  // 1d. Real-Time New Customer Product/Meal Orders Alerts (store_ops scope)
  useEffect(() => {
    if (!firebaseUser || !canStoreOps) {
      setPendingOrdersForSupervisor([]);
      setLiveNewOrderSupervisorToast(null);
      knownPendingOrderIdsRef.current = null;
      return;
    }

    const uid = firebaseUser.uid;
    const seenKey = `sanad_seen_pending_orders_v1_${uid}`;

    const readSeenIds = (): Set<string> => {
      try {
        const raw = window.localStorage.getItem(seenKey);
        if (!raw) return new Set();
        const parsed = JSON.parse(raw) as unknown;
        if (Array.isArray(parsed)) {
          return new Set(parsed.filter((id): id is string => typeof id === 'string'));
        }
      } catch {
        // Ignore storage errors
      }
      return new Set();
    };

    const persistSeenIds = (ids: Set<string>) => {
      try {
        window.localStorage.setItem(seenKey, JSON.stringify(Array.from(ids).slice(-150)));
      } catch {
        // Ignore storage errors
      }
    };

    const q = query(collection(db, 'orders'), where('status', '==', 'pending'));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: Order[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Order, 'id'>) }))
          .sort((a, b) => {
            const ta = (a.createdAt as { toMillis?: () => number } | null)?.toMillis?.() ?? 0;
            const tb = (b.createdAt as { toMillis?: () => number } | null)?.toMillis?.() ?? 0;
            return tb - ta;
          });
        setPendingOrdersForSupervisor(list);

        const nextSet = new Set(list.map((ord) => ord.id));
        const newlyArrived: Order[] = [];

        if (knownPendingOrderIdsRef.current !== null) {
          const prevSet = knownPendingOrderIdsRef.current;
          for (const ord of list) {
            if (!prevSet.has(ord.id)) newlyArrived.push(ord);
          }
        } else {
          const seenStored = readSeenIds();
          for (const ord of list) {
            if (!seenStored.has(ord.id)) newlyArrived.push(ord);
          }
        }

        knownPendingOrderIdsRef.current = nextSet;
        const mergedSeen = readSeenIds();
        list.forEach((ord) => mergedSeen.add(ord.id));
        persistSeenIds(mergedSeen);

        if (newlyArrived.length > 0) {
          setLiveNewOrderSupervisorToast(newlyArrived[0]);
          playAdminAlertChime();
          if (getNotificationPermissionState() === 'granted') {
            newlyArrived.forEach((ord) => {
              void showNewOrderSupervisorNotification(ord);
            });
          }
        }
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'orders')
    );

    return () => unsub();
  }, [firebaseUser, canStoreOps]);

  // 1e. Real-Time Unread Customer Support Inquiries Alerts (Customer Service + users_hr scope)
  useEffect(() => {
    if (!firebaseUser || !canAccessCustomerService) {
      setUnreadSupportThreads([]);
      setLiveSupportSupervisorToast(null);
      knownUnreadSupportKeysRef.current = null;
      return;
    }

    const uid = firebaseUser.uid;
    const seenKey = `sanad_seen_unread_support_v1_${uid}`;

    const readSeenKeys = (): Set<string> => {
      try {
        const raw = window.localStorage.getItem(seenKey);
        if (!raw) return new Set();
        const parsed = JSON.parse(raw) as unknown;
        if (Array.isArray(parsed)) {
          return new Set(parsed.filter((k): k is string => typeof k === 'string'));
        }
      } catch {
        // Ignore storage errors
      }
      return new Set();
    };

    const persistSeenKeys = (keys: Set<string>) => {
      try {
        window.localStorage.setItem(seenKey, JSON.stringify(Array.from(keys).slice(-120)));
      } catch {
        // Ignore storage errors
      }
    };

    const q = query(collection(db, 'supportThreads'), where('unreadBySupervisor', '==', true));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: SupportThread[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<SupportThread, 'id'>) }))
          .sort((a, b) => {
            const ta = (a.updatedAt as { toMillis?: () => number } | null)?.toMillis?.() ?? 0;
            const tb = (b.updatedAt as { toMillis?: () => number } | null)?.toMillis?.() ?? 0;
            return tb - ta;
          });
        setUnreadSupportThreads(list);

        const keyOf = (t: SupportThread) => `${t.id}::${t.lastMessage || ''}`;
        const nextSet = new Set(list.map(keyOf));
        const newlyArrived: SupportThread[] = [];

        if (knownUnreadSupportKeysRef.current !== null) {
          const prevSet = knownUnreadSupportKeysRef.current;
          for (const item of list) {
            if (!prevSet.has(keyOf(item))) newlyArrived.push(item);
          }
        } else {
          const seenStored = readSeenKeys();
          for (const item of list) {
            if (!seenStored.has(keyOf(item))) newlyArrived.push(item);
          }
        }

        knownUnreadSupportKeysRef.current = nextSet;
        const mergedSeen = readSeenKeys();
        list.forEach((item) => mergedSeen.add(keyOf(item)));
        persistSeenKeys(mergedSeen);

        if (newlyArrived.length > 0) {
          setLiveSupportSupervisorToast(newlyArrived[0]);
          playAdminAlertChime();
          if (getNotificationPermissionState() === 'granted') {
            newlyArrived.forEach((thread) => {
              void showNewSupportThreadNotification(thread);
            });
          }
        }
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'supportThreads')
    );

    return () => unsub();
  }, [firebaseUser, canAccessCustomerService]);

  // 1f. Real-Time Owner & CEO Operational Alerts: User Account Suspensions Initiated by Supervisors
  useEffect(() => {
    if (!authReady || !firebaseUser || !canAccessOwnerOps) {
      setPendingUserSuspensionsForOwner([]);
      setLiveUserSuspensionOwnerToast(null);
      knownPendingSuspensionUidsRef.current = null;
      return;
    }

    const q = query(
      collection(db, 'users'),
      where('accountStatus', '==', 'pending_owner_confirmation')
    );

    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: UserProfile[] = snap.docs
          .map((d) => {
            const data = d.data() as UserProfile;
            return { ...data, uid: data.uid || d.id };
          })
          .sort((a, b) => {
            const ta = (a.suspendedAt as { toMillis?: () => number } | null)?.toMillis?.() ?? 0;
            const tb = (b.suspendedAt as { toMillis?: () => number } | null)?.toMillis?.() ?? 0;
            return tb - ta;
          });

        setPendingUserSuspensionsForOwner(list);

        const nextSet = new Set(list.map((u) => u.uid));
        const newlyArrived: UserProfile[] = [];

        if (knownPendingSuspensionUidsRef.current !== null) {
          const prevSet = knownPendingSuspensionUidsRef.current;
          for (const u of list) {
            if (!prevSet.has(u.uid)) newlyArrived.push(u);
          }
        } else if (list.length > 0) {
          // On initial load for Site Owner, immediately surface the latest pending supervisor suspension
          newlyArrived.push(list[0]);
        }

        knownPendingSuspensionUidsRef.current = nextSet;

        if (newlyArrived.length > 0) {
          setLiveUserSuspensionOwnerToast(newlyArrived[0]);
          playAdminAlertChime();
          triggerHaptic('warning');
        } else {
          setLiveUserSuspensionOwnerToast((prev) =>
            prev && !nextSet.has(prev.uid) ? null : prev
          );
        }
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'users')
    );

    return () => unsub();
  }, [authReady, firebaseUser, canAccessOwnerOps]);

  async function handleOwnerReviewUserSuspension(
    targetUser: UserProfile,
    decision: 'confirm' | 'lift'
  ) {
    if (!firebaseUser || !canAccessOwnerOps) return;
    setReviewingSuspensionUid(targetUser.uid);
    const path = `users/${targetUser.uid}`;
    try {
      await updateDoc(doc(db, 'users', targetUser.uid), {
        accountStatus: decision === 'confirm' ? 'suspended' : 'active',
        ...(decision === 'lift' ? { suspensionReason: '' } : {}),
        suspensionReviewedByUid: firebaseUser.uid,
        suspensionReviewedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      triggerHaptic(decision === 'confirm' ? 'medium' : 'success');
      setLiveUserSuspensionOwnerToast((prev) => (prev?.uid === targetUser.uid ? null : prev));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    } finally {
      setReviewingSuspensionUid(null);
    }
  }

  // 1g. Real-Time Pending Sanad Clinic Doctor Requests Alert (sanad_clinic scope)
  useEffect(() => {
    if (!authReady || !firebaseUser || !canClinic) {
      setLiveClinicDoctorSupervisorToast(null);
      knownPendingClinicDoctorIdsRef.current = null;
      return;
    }

    const q = query(collection(db, 'clinicDoctors'), where('status', '==', 'pending'));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: ClinicDoctor[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<ClinicDoctor, 'id'>) }))
          .sort((a, b) => {
            const ta = (a.createdAt as { toMillis?: () => number } | null)?.toMillis?.() ?? 0;
            const tb = (b.createdAt as { toMillis?: () => number } | null)?.toMillis?.() ?? 0;
            return tb - ta;
          });

        const nextSet = new Set(list.map((d) => d.id));
        const newlyArrived: ClinicDoctor[] = [];

        if (knownPendingClinicDoctorIdsRef.current !== null) {
          const prevSet = knownPendingClinicDoctorIdsRef.current;
          for (const d of list) {
            if (!prevSet.has(d.id)) newlyArrived.push(d);
          }
        }

        knownPendingClinicDoctorIdsRef.current = nextSet;

        if (newlyArrived.length > 0) {
          setLiveClinicDoctorSupervisorToast(newlyArrived[0]);
          playAdminAlertChime();
          triggerHaptic('medium');
        } else {
          setLiveClinicDoctorSupervisorToast((prev) =>
            prev && !nextSet.has(prev.id) ? null : prev
          );
        }
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'clinicDoctors')
    );

    return () => unsub();
  }, [authReady, firebaseUser, canClinic]);

  // 1h. Real-Time Incoming Sanad Clinic Booking Requests Alert (for the Clinic's Doctor)
  useEffect(() => {
    if (!authReady || !firebaseUser || !isVerifiedCustomer) {
      setPendingDoctorClinicBookings([]);
      setLiveDoctorClinicBookingToast(null);
      knownDoctorPendingBookingIdsRef.current = null;
      return;
    }

    const uid = firebaseUser.uid;
    const q = query(
      collection(db, 'clinicBookings'),
      where('doctorOwnerUid', '==', uid),
      limit(30)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const pendingList: ClinicBooking[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<ClinicBooking, 'id'>) }))
          .filter((b) => b.status === 'pending')
          .sort((a, b) => {
            const ta = (a.createdAt as { toMillis?: () => number } | null)?.toMillis?.() ?? 0;
            const tb = (b.createdAt as { toMillis?: () => number } | null)?.toMillis?.() ?? 0;
            return tb - ta;
          });

        setPendingDoctorClinicBookings(pendingList);

        const nextSet = new Set(pendingList.map((b) => b.id));
        const newlyArrived: ClinicBooking[] = [];

        if (knownDoctorPendingBookingIdsRef.current !== null) {
          const prevSet = knownDoctorPendingBookingIdsRef.current;
          for (const b of pendingList) {
            if (!prevSet.has(b.id)) newlyArrived.push(b);
          }
        } else {
          const unseenPending = pendingList.find((b) => b.doctorSeen !== true);
          if (unseenPending) {
            setLiveDoctorClinicBookingToast(unseenPending);
          }
        }

        knownDoctorPendingBookingIdsRef.current = nextSet;

        if (newlyArrived.length > 0) {
          setLiveDoctorClinicBookingToast(newlyArrived[0]);
          playAdminAlertChime();
          triggerHaptic('warning');
          if (getNotificationPermissionState() === 'granted') {
            newlyArrived.forEach((b) => {
              void showClinicBookingRequestNotification(b);
            });
          }
        } else {
          setLiveDoctorClinicBookingToast((prev) =>
            prev && !nextSet.has(prev.id) ? null : prev
          );
        }
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'clinicBookings')
    );

    return () => unsub();
  }, [authReady, firebaseUser, isVerifiedCustomer]);

  // 1i. Real-Time Sanad Clinic Appointment Confirmation Alert (for the Patient once Doctor confirms with Visit Time)
  useEffect(() => {
    if (!authReady || !firebaseUser || !isVerifiedCustomer) {
      setUnreadPatientClinicConfirmations([]);
      setLivePatientClinicConfirmedToast(null);
      knownPatientConfirmedBookingKeysRef.current = null;
      return;
    }

    const uid = firebaseUser.uid;
    const q = query(
      collection(db, 'clinicBookings'),
      where('patientId', '==', uid),
      limit(30)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const confirmedList: ClinicBooking[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<ClinicBooking, 'id'>) }))
          .filter((b) => b.status === 'confirmed')
          .sort((a, b) => {
            const ta = (a.updatedAt as { toMillis?: () => number } | null)?.toMillis?.() ?? 0;
            const tb = (b.updatedAt as { toMillis?: () => number } | null)?.toMillis?.() ?? 0;
            return tb - ta;
          });

        const unreadConfirmed = confirmedList.filter((b) => b.patientConfirmationSeen !== true);
        setUnreadPatientClinicConfirmations(unreadConfirmed);

        const buildConfirmKey = (b: ClinicBooking) =>
          `${b.id}__${b.confirmedVisitDate || ''}__${b.confirmedVisitTime || ''}__${b.statusNote || ''}`;

        const nextKeys = new Set(confirmedList.map(buildConfirmKey));
        const newlyConfirmed: ClinicBooking[] = [];

        if (knownPatientConfirmedBookingKeysRef.current !== null) {
          const prevKeys = knownPatientConfirmedBookingKeysRef.current;
          for (const b of confirmedList) {
            if (!prevKeys.has(buildConfirmKey(b))) {
              newlyConfirmed.push(b);
            }
          }
        } else if (unreadConfirmed.length > 0) {
          setLivePatientClinicConfirmedToast(unreadConfirmed[0]);
        }

        knownPatientConfirmedBookingKeysRef.current = nextKeys;

        if (newlyConfirmed.length > 0) {
          setLivePatientClinicConfirmedToast(newlyConfirmed[0]);
          playAdminAlertChime();
          triggerHaptic('success');
          if (getNotificationPermissionState() === 'granted') {
            newlyConfirmed.forEach((b) => {
              void showClinicBookingConfirmedNotification(b);
            });
          }
        } else {
          const unreadIds = new Set(unreadConfirmed.map((b) => b.id));
          setLivePatientClinicConfirmedToast((prev) =>
            prev && !unreadIds.has(prev.id) ? null : prev
          );
        }
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'clinicBookings')
    );

    return () => unsub();
  }, [authReady, firebaseUser, isVerifiedCustomer]);

  // 1j. Real-Time Unread Live Clinic Chat Counters (Patient & Clinic Doctor)
  useEffect(() => {
    if (!authReady || !firebaseUser || !isVerifiedCustomer) {
      setUnreadClinicChatsAsPatient(0);
      setUnreadClinicChatsAsDoctor(0);
      prevClinicChatUnreadTotalRef.current = null;
      return;
    }

    const uid = firebaseUser.uid;
    const qPatient = query(collection(db, 'clinicChats'), where('patientId', '==', uid), limit(30));
    const qDoctor = query(collection(db, 'clinicChats'), where('doctorOwnerUid', '==', uid), limit(30));

    const unsubPatient = onSnapshot(
      qPatient,
      (snap) => {
        const unread = snap.docs.reduce((sum, d) => {
          const data = d.data() as Omit<ClinicChat, 'id'>;
          return sum + (typeof data.unreadForPatient === 'number' && data.unreadForPatient > 0 ? data.unreadForPatient : 0);
        }, 0);
        setUnreadClinicChatsAsPatient(unread);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'clinicChats')
    );

    const unsubDoctor = onSnapshot(
      qDoctor,
      (snap) => {
        const unread = snap.docs.reduce((sum, d) => {
          const data = d.data() as Omit<ClinicChat, 'id'>;
          return sum + (typeof data.unreadForDoctor === 'number' && data.unreadForDoctor > 0 ? data.unreadForDoctor : 0);
        }, 0);
        setUnreadClinicChatsAsDoctor(unread);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'clinicChats')
    );

    return () => {
      unsubPatient();
      unsubDoctor();
    };
  }, [authReady, firebaseUser, isVerifiedCustomer]);

  useEffect(() => {
    const total = unreadClinicChatsAsPatient + unreadClinicChatsAsDoctor;
    if (prevClinicChatUnreadTotalRef.current !== null && total > prevClinicChatUnreadTotalRef.current) {
      playAdminAlertChime();
      triggerHaptic('light');
    }
    prevClinicChatUnreadTotalRef.current = total;
  }, [unreadClinicChatsAsPatient, unreadClinicChatsAsDoctor]);

  async function handleAcknowledgePatientClinicConfirmation(bookingId: string) {
    if (!firebaseUser) return;
    const path = `clinicBookings/${bookingId}`;
    try {
      await updateDoc(doc(db, 'clinicBookings', bookingId), {
        patientConfirmationSeen: true,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  }

  // 2. Public Storefront Catalog, Categories, Slides, Partners & Reviews handled by useStorefrontPublicFeed hook

  // Merchants the signed-in customer has ordered from (for Verified Buyer badge on store/restaurant reviews)
  const orderedMerchantIdsSet = useMemo(() => {
    const ids = new Set<string>();
    for (const order of customerOrders) {
      if (order.status === 'cancelled') continue;
      for (const item of order.items) {
        if (item.merchantId) {
          ids.add(item.merchantId);
        }
      }
    }
    return ids;
  }, [customerOrders]);

  // Track which product IDs are already persisted in Firestore
  const firestoreProductIds = useMemo(
    () => new Set(firestoreProducts.map((p) => p.id)),
    [firestoreProducts]
  );

  // Merge live Firestore products with any unsynced catalog items (loaded lazily from split chunks)
  const products: Product[] = useMemo(() => {
    const visibleFirestore = firestoreProducts.filter((p) => !hiddenMobileProductIds.has(p.id));
    const unsyncedSeed = seedProducts
      .filter((item) => !firestoreProductIds.has(item.id) && !hiddenMobileProductIds.has(item.id))
      .map(({ costPrice: _cost, ...rest }) => rest);
    return [...visibleFirestore, ...unsyncedSeed];
  }, [firestoreProducts, firestoreProductIds, seedProducts, hiddenMobileProductIds]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const p of products) {
      counts[p.category] = (counts[p.category] || 0) + 1;
      if (isGrocerySubcategory(p.category)) {
        counts.groceries = (counts.groceries || 0) + 1;
      }
    }
    return counts;
  }, [products]);

  // Participating Merchant Shops derived safely from public active products (zero PII)
  const merchantShops = useMemo(() => {
    const shopMap = new Map<string, { id: string; shopName: string; count: number }>();
    for (const p of products) {
      if (!p.merchantId || !p.merchantShopName) continue;
      const existing = shopMap.get(p.merchantId);
      if (existing) {
        existing.count += 1;
      } else {
        shopMap.set(p.merchantId, {
          id: p.merchantId,
          shopName: p.merchantShopName,
          count: 1,
        });
      }
    }
    return Array.from(shopMap.values()).sort((a, b) => b.count - a.count);
  }, [products]);

  // Unified Bottom «شركائنا» Partners Showcase (deduplicated merge of publicPartners + restaurants + merchantShops)
  const allOurPartners: PartnerShowcaseItem[] = useMemo(() => {
    const productCountByMerchant = new Map<string, number>();
    for (const p of products) {
      if (!p.merchantId) continue;
      productCountByMerchant.set(p.merchantId, (productCountByMerchant.get(p.merchantId) ?? 0) + 1);
    }

    const byMerchantId = new Map<string, PartnerShowcaseItem>();

    // 1. All approved partners from /publicPartners (shops, restaurants, cafes)
    for (const partner of publicPartners) {
      if (!partner.active) continue;
      byMerchantId.set(partner.merchantId, {
        id: partner.id,
        merchantId: partner.merchantId,
        name: partner.name,
        businessType: partner.businessType,
        imageUrl: partner.imageUrl || undefined,
        address: partner.address || undefined,
        productCount: productCountByMerchant.get(partner.merchantId) ?? 0,
      });
    }

    // 2. All approved restaurants & cafes from /restaurants (ensures legacy & rich restaurant cards appear)
    for (const rest of restaurants) {
      if (!rest.active) continue;
      const existing = byMerchantId.get(rest.merchantId);
      byMerchantId.set(rest.merchantId, {
        id: rest.id,
        merchantId: rest.merchantId,
        name: rest.name || existing?.name || 'مطعم مشارك',
        businessType: rest.businessType,
        imageUrl: rest.logoUrl || rest.imageUrl || existing?.imageUrl,
        address: rest.address || existing?.address,
        productCount: productCountByMerchant.get(rest.merchantId) ?? 0,
      });
    }

    // 3. Any participating merchant shops derived from active products (ensures legacy merchants appear too)
    for (const shop of merchantShops) {
      if (!byMerchantId.has(shop.id)) {
        const firstProductImg = products.find((p) => p.merchantId === shop.id)?.imageUrl;
        byMerchantId.set(shop.id, {
          id: shop.id,
          merchantId: shop.id,
          name: shop.shopName,
          businessType: 'shop',
          imageUrl: firstProductImg,
          productCount: shop.count,
        });
      }
    }

    return Array.from(byMerchantId.values()).sort(
      (a, b) => b.productCount - a.productCount || a.name.localeCompare(b.name, 'ar')
    );
  }, [publicPartners, restaurants, merchantShops, products]);

  // Keep saved cart items synchronized with live catalog prices/stock
  useEffect(() => {
    if (products.length === 0) return;
    const productMap = new Map(products.map((p) => [p.id, p]));
    setCart((prev) => {
      if (prev.length === 0) return prev;
      let changed = false;
      const next = prev.map((item) => {
        const fresh = productMap.get(item.product.id);
        if (fresh && fresh !== item.product) {
          changed = true;
          return { ...item, product: fresh };
        }
        return item;
      });
      return changed ? next : prev;
    });
  }, [products]);

  // Persist cart automatically to localStorage so refreshing or closing never loses items
  useEffect(() => {
    try {
      if (cart.length === 0) {
        window.localStorage.removeItem(CART_STORAGE_KEY);
        return;
      }
      const serializable: StoredCartEntry[] = cart.map((item) => {
        const {
          merchantOriginalPrice: _orig,
          appProfitPercent: _pct,
          appProfitAmount: _amt,
          supervisorPriceConfirmed: _conf,
          supervisorConfirmedBy: _by,
          supervisorConfirmedAt: _at,
          ...publicProduct
        } = item.product;
        return {
          cartKey: item.cartKey,
          productId: item.product.id,
          quantity: item.quantity,
          weightKg: item.weightKg,
          selectedUnitLabel: item.selectedUnitLabel,
          productSnapshot: {
            ...publicProduct,
            // Avoid storing huge base64 images inside localStorage quota; fresh Firestore products rehydrate it
            imageUrl: item.product.imageUrl.startsWith('data:image/')
              ? '/src/assets/images/banner_groceries_1795051454377.jpg'
              : item.product.imageUrl,
          },
        };
      });
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(serializable));
    } catch {
      // Ignore storage quota errors cleanly
    }
  }, [cart]);

  // Track cart activity timestamp so we accurately detect items left untouched for > 24 hours
  useEffect(() => {
    const signature = buildCartSignature(cart);
    setAbandonedCartMeta((prev) => {
      const enabled = prev?.enabled ?? true;
      if (!signature) {
        const cleared: AbandonedCartMeta = {
          cartSignature: '',
          lastUpdatedAtMs: 0,
          lastNotifiedAtMs: 0,
          enabled,
        };
        saveAbandonedCartMeta(cleared);
        return cleared;
      }
      // Preserve existing timestamp when cart contents didn't change (e.g. page reload)
      if (prev && prev.cartSignature === signature && prev.lastUpdatedAtMs > 0) {
        return prev;
      }
      const next: AbandonedCartMeta = {
        cartSignature: signature,
        lastUpdatedAtMs: Date.now(),
        lastNotifiedAtMs: 0,
        enabled,
      };
      saveAbandonedCartMeta(next);
      return next;
    });

    if (cart.length === 0) {
      setAbandonedCartToast(null);
    }
  }, [cart]);

  // 24-Hour Abandoned Cart Notification Scheduler (runs on open, tab resume, and every 60s)
  useEffect(() => {
    if (cart.length === 0 || !abandonedCartMeta?.enabled) return;

    const checkAbandonedCart = () => {
      const now = Date.now();
      setAbandonedCheckTick((t) => t + 1);
      if (!shouldTriggerAbandonedCartNotification(abandonedCartMeta, now)) return;

      const units = cart.reduce((acc, item) => acc + item.quantity, 0);
      const firstProductName = cart[0]?.product.name || 'منتجاتك المختارة';
      const totalFormatted = formatEGP(
        calculateCartFinancials(cart, paymentMethod, storeShipping.shippingFeeEgp).finalTotal
      );
      const durationLabel = formatAbandonedDuration(now - abandonedCartMeta.lastUpdatedAtMs);

      const alertInfo: AbandonedCartAlertInfo = {
        itemCount: units,
        firstProductName,
        totalFormatted,
        durationLabel,
      };

      // 1. Trigger native OS / PWA push notification if permission granted
      if (getNotificationPermissionState() === 'granted') {
        void showAbandonedCartNotification({
          itemCount: units,
          firstProductName,
          totalFormatted,
          durationLabel,
        });
      }

      // 2. Show in-app reminder toast encouraging checkout completion
      setAbandonedCartToast(alertInfo);

      // 3. Record last notification timestamp to prevent repetitive alerts within the same 24h cycle
      const updatedMeta: AbandonedCartMeta = {
        ...abandonedCartMeta,
        lastNotifiedAtMs: now,
      };
      saveAbandonedCartMeta(updatedMeta);
      setAbandonedCartMeta(updatedMeta);
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        checkAbandonedCart();
      }
    };

    checkAbandonedCart();
    const intervalId = window.setInterval(checkAbandonedCart, 60_000);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [cart, paymentMethod, abandonedCartMeta]);

  // Auto-dismiss abandoned cart toast after 12 seconds
  useEffect(() => {
    if (!abandonedCartToast) return;
    const timer = window.setTimeout(() => setAbandonedCartToast(null), 12000);
    return () => window.clearTimeout(timer);
  }, [abandonedCartToast]);

  // 2b. Real-Time Customer Wishlist, Recurring Shopping Lists & Smart Restock Reminders from Firestore
  useEffect(() => {
    if (!firebaseUser || !isVerifiedCustomer) {
      setFirestoreWishlistIds([]);
      setRecurringLists([]);
      setFirestoreRestockReminders([]);
      return;
    }

    const uid = firebaseUser.uid;
    const q = query(collection(db, 'wishlistItems'), where('userId', '==', uid), limit(150));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const orderedIds = snap.docs
          .map((d) => ({
            productId: (d.data() as { productId: string }).productId,
            ts:
              ((d.data() as { createdAt?: { toMillis?: () => number } }).createdAt?.toMillis?.() ??
                0),
          }))
          .sort((a, b) => b.ts - a.ts)
          .map((entry) => entry.productId);
        setFirestoreWishlistIds(orderedIds);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'wishlistItems')
    );

    const listsQuery = query(collection(db, 'shoppingLists'), where('userId', '==', uid), limit(30));
    const unsubLists = onSnapshot(
      listsQuery,
      (snap) => {
        const list: RecurringShoppingList[] = snap.docs
          .map((d) => ({
            id: d.id,
            ...(d.data() as Omit<RecurringShoppingList, 'id'>),
          }))
          .sort((a, b) => {
            const ta = (a.updatedAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            const tb = (b.updatedAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            return tb - ta;
          });
        setRecurringLists(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'shoppingLists')
    );

    const remindersQuery = query(
      collection(db, 'restockReminders'),
      where('userId', '==', uid),
      limit(50)
    );
    const unsubReminders = onSnapshot(
      remindersQuery,
      (snap) => {
        const list: RestockReminder[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<RestockReminder, 'id'>),
        }));
        setFirestoreRestockReminders(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'restockReminders')
    );

    // Merge any locally saved guest favorites into the signed-in account
    let pendingGuestIds: string[] = [];
    try {
      const raw = window.localStorage.getItem(GUEST_WISHLIST_KEY);
      const parsed = raw ? (JSON.parse(raw) as unknown) : [];
      if (Array.isArray(parsed)) {
        pendingGuestIds = parsed.filter(
          (id): id is string => typeof id === 'string' && VALID_ID_REGEX.test(id)
        );
      }
    } catch {
      pendingGuestIds = [];
    }

    if (pendingGuestIds.length > 0) {
      Promise.all(
        pendingGuestIds.map(async (productId) => {
          const itemId = `${uid}__${productId}`;
          const itemRef = doc(db, 'wishlistItems', itemId);
          const existingSnap = await getDoc(itemRef);
          if (!existingSnap.exists()) {
            await setDoc(itemRef, {
              userId: uid,
              productId,
              createdAt: serverTimestamp(),
            });
          }
        })
      )
        .then(() => {
          setGuestWishlistIds([]);
          try {
            window.localStorage.removeItem(GUEST_WISHLIST_KEY);
          } catch {
            // Ignore storage removal errors
          }
        })
        .catch((err) => handleFirestoreError(err, OperationType.WRITE, 'wishlistItems'));
    }

    // Merge any locally saved guest Smart Restock Reminders into the signed-in account
    const pendingGuestReminders = loadGuestRestockReminders().filter(
      (r) =>
        VALID_ID_REGEX.test(r.productId) &&
        VALID_ID_REGEX.test(r.category) &&
        r.intervalDays >= 1 &&
        r.intervalDays <= 180
    );

    if (pendingGuestReminders.length > 0) {
      Promise.all(
        pendingGuestReminders.map(async (rem) => {
          const reminderId = `${uid}__${rem.productId}`;
          const reminderRef = doc(db, 'restockReminders', reminderId);
          const existingSnap = await getDoc(reminderRef);
          if (!existingSnap.exists()) {
            const safeName = rem.productName.trim().slice(0, 140);
            if (safeName.length < 2) return;
            await setDoc(reminderRef, {
              userId: uid,
              productId: rem.productId,
              productName: safeName,
              category: rem.category,
              intervalDays: Math.round(rem.intervalDays),
              nextRemindAtMs: Math.max(1700000000000, Math.round(rem.nextRemindAtMs)),
              lastNotifiedAtMs: Math.max(0, Math.round(rem.lastNotifiedAtMs || 0)),
              enabled: Boolean(rem.enabled),
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        })
      )
        .then(() => {
          setGuestRestockReminders([]);
          try {
            window.localStorage.removeItem(GUEST_RESTOCK_REMINDERS_KEY);
          } catch {
            // Ignore storage errors
          }
        })
        .catch((err) => handleFirestoreError(err, OperationType.WRITE, 'restockReminders'));
    }

    return () => {
      unsub();
      unsubLists();
      unsubReminders();
    };
  }, [firebaseUser]);

  // Load persisted order, Gameya & verification status alerts when signed-in user changes
  useEffect(() => {
    if (!firebaseUser) {
      setOrderStatusAlerts([]);
      setGameyaStatusAlerts([]);
      setVerificationStatusAlerts([]);
      setEmployeeVerification(null);
      setPendingVerificationRequests([]);
      setLiveVerificationSupervisorToast(null);
      setEscalatedVerificationRequests([]);
      setLiveEscalatedOwnerToast(null);
      setLiveVerificationCustomerToast(null);
      setWelcomeNotification(null);
      setWelcomeToast(null);
      setPendingGameyaRequests([]);
      setLiveGameyaSupervisorToast(null);
      setLiveGameyaCustomerToast(null);
      knownPendingGameyaIdsRef.current = null;
      knownMyGameyaStatusesRef.current = null;
      knownPendingVerificationIdsRef.current = null;
      knownEscalatedVerificationIdsRef.current = null;
      knownMyVerificationStatusRef.current = null;
      return;
    }
    setOrderStatusAlerts(loadOrderStatusAlerts(firebaseUser.uid));
    setGameyaStatusAlerts(loadGameyaStatusAlerts(firebaseUser.uid));
    setVerificationStatusAlerts(loadVerificationStatusAlerts(firebaseUser.uid));
  }, [firebaseUser]);

  // First-Time Login / New Account Personalized Welcome Notification (Mobile Push + Toast + Bell Drawer)
  useEffect(() => {
    if (!authReady || !profileLoaded || !firebaseUser || !loginGatePassed || biometricLocked) {
      return;
    }

    const uid = firebaseUser.uid;
    const bestName =
      userProfile?.fullName?.trim() || firebaseUser.displayName?.trim() || 'عزيزنا العميل';
    const saved = getSavedWelcomeNotification(uid);

    if (!saved) {
      const { cleanName, body } = buildWelcomeMessage(bestName);
      const record: SavedWelcomeNotification = {
        uid,
        userName: cleanName,
        message: body,
        sentAtMs: Date.now(),
        read: false,
        toastShown: true,
      };
      saveWelcomeNotificationRecord(record);
      setWelcomeNotification(record);
      setWelcomeToast(record);

      if (getNotificationPermissionState() === 'granted') {
        void showWelcomeAccountNotification(cleanName);
      }
      return;
    }

    if (!saved.toastShown) {
      // Refresh name if profile has a fuller Arabic name than initial auth displayName
      const resolvedName =
        saved.userName === 'عزيزنا العميل' && bestName !== 'عزيزنا العميل'
          ? bestName
          : saved.userName;
      const { cleanName, body } = buildWelcomeMessage(resolvedName);
      const updated: SavedWelcomeNotification = {
        ...saved,
        userName: cleanName,
        message: body,
        toastShown: true,
      };
      saveWelcomeNotificationRecord(updated);
      setWelcomeNotification(updated);
      setWelcomeToast(updated);
      return;
    }

    if (!saved.read) {
      setWelcomeNotification(saved);
    }
  }, [authReady, profileLoaded, firebaseUser, userProfile, loginGatePassed, biometricLocked]);

  // Auto-dismiss welcome toast after 10 seconds
  useEffect(() => {
    if (!welcomeToast) return;
    const timer = window.setTimeout(() => {
      setWelcomeToast(null);
    }, 10000);
    return () => window.clearTimeout(timer);
  }, [welcomeToast]);

  // Real-Time Verified Customer Orders Listener (for Employee Credit Statement & Live Order Status Push Alerts)
  useEffect(() => {
    if (!firebaseUser || !isVerifiedCustomer) {
      setCustomerOrders([]);
      knownOrderStatusesRef.current = null;
      return;
    }

    const uid = firebaseUser.uid;
    const storageKey = `sanad_seen_order_statuses_v1_${uid}`;

    const readStoredStatuses = (): Record<string, OrderStatus> => {
      try {
        const raw = window.localStorage.getItem(storageKey);
        if (!raw) return {};
        const parsed = JSON.parse(raw) as unknown;
        if (parsed && typeof parsed === 'object') {
          return parsed as Record<string, OrderStatus>;
        }
      } catch {
        // Ignore storage read errors
      }
      return {};
    };

    const persistStatuses = (map: Map<string, OrderStatus>) => {
      try {
        const obj: Record<string, OrderStatus> = {};
        map.forEach((st, id) => {
          obj[id] = st;
        });
        window.localStorage.setItem(storageKey, JSON.stringify(obj));
      } catch {
        // Ignore storage write errors
      }
    };

    const ordersQuery = query(collection(db, 'orders'), where('customerId', '==', uid), limit(50));
    const unsubOrders = onSnapshot(
      ordersQuery,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Order, 'id'>) }))
          .sort((a, b) => {
            const ta =
              (a.createdAt as { toMillis?: () => number } | null)?.toMillis?.() ?? 0;
            const tb =
              (b.createdAt as { toMillis?: () => number } | null)?.toMillis?.() ?? 0;
            return tb - ta;
          });

        setCustomerOrders(list);

        const nextMap = new Map<string, OrderStatus>();
        list.forEach((ord) => nextMap.set(ord.id, ord.status));

        const changedOrders: Order[] = [];

        if (knownOrderStatusesRef.current !== null) {
          // Live update while session is open
          const prevMap = knownOrderStatusesRef.current;
          for (const ord of list) {
            const prevStatus = prevMap.get(ord.id);
            if (prevStatus && prevStatus !== ord.status) {
              changedOrders.push(ord);
            }
          }
        } else {
          // First snapshot in this session: check for status changes that happened while offline
          const stored = readStoredStatuses();
          for (const ord of list) {
            const storedStatus = stored[ord.id];
            if (storedStatus && storedStatus !== ord.status) {
              changedOrders.push(ord);
            }
          }
        }

        knownOrderStatusesRef.current = nextMap;
        persistStatuses(nextMap);

        if (changedOrders.length > 0) {
          const now = Date.now();
          const newAlertItems: OrderStatusNotificationItem[] = changedOrders.map((ord, idx) => ({
            id: `${ord.id}__${ord.status}__${now + idx}`,
            orderId: ord.id,
            orderNumber: ord.orderNumber,
            status: ord.status,
            statusLabel: ORDER_STATUS_META[ord.status]?.label ?? ord.status,
            message: buildOrderStatusAlertMessage(ord.orderNumber, ord.status),
            timestampMs: now,
            read: false,
          }));

          setOrderStatusAlerts((prev) => {
            const next = [...newAlertItems, ...prev].slice(0, 15);
            saveOrderStatusAlerts(uid, next);
            return next;
          });

          setLiveOrderStatusToast(changedOrders[0]);

          if (getNotificationPermissionState() === 'granted') {
            changedOrders.forEach((ord) => {
              void showOrderStatusNotification(ord);
            });
          }
        }
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'orders')
    );

    return () => unsubOrders();
  }, [firebaseUser, isVerifiedCustomer]);

  // Auto-dismiss live order status toast after 9 seconds
  useEffect(() => {
    if (!liveOrderStatusToast) return;
    const timer = window.setTimeout(() => {
      setLiveOrderStatusToast(null);
    }, 9000);
    return () => window.clearTimeout(timer);
  }, [liveOrderStatusToast]);

  // Monthly dues / installment reminder notification (deduplicated once per month per user)
  useEffect(() => {
    if (!firebaseUser || !isVerifiedCustomer || customerOrders.length === 0) return;
    void checkAndNotifyDueInstallments(customerOrders, firebaseUser.uid);
  }, [firebaseUser, isVerifiedCustomer, customerOrders]);

  // Real-Time Sanad Gameya Pending Subscription Alerts (gameya scope)
  useEffect(() => {
    if (!FEATURE_FLAGS.sanadGameya || !firebaseUser || !canGameya) {
      setPendingGameyaRequests([]);
      knownPendingGameyaIdsRef.current = null;
      return;
    }

    const uid = firebaseUser.uid;
    const seenKey = `sanad_seen_pending_gameya_v1_${uid}`;

    const readSeenIds = (): Set<string> => {
      try {
        const raw = window.localStorage.getItem(seenKey);
        if (!raw) return new Set();
        const parsed = JSON.parse(raw) as unknown;
        if (Array.isArray(parsed)) {
          return new Set(parsed.filter((id): id is string => typeof id === 'string'));
        }
      } catch {
        // Ignore storage read errors
      }
      return new Set();
    };

    const persistSeenIds = (ids: Set<string>) => {
      try {
        window.localStorage.setItem(seenKey, JSON.stringify(Array.from(ids).slice(-100)));
      } catch {
        // Ignore storage write errors
      }
    };

    const q = query(collection(db, 'gameyaSubscriptions'), where('status', '==', 'pending'));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: GameyaSubscription[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<GameyaSubscription, 'id'>) }))
          .sort((a, b) => {
            const ta = (a.createdAt as { toMillis?: () => number } | null)?.toMillis?.() ?? 0;
            const tb = (b.createdAt as { toMillis?: () => number } | null)?.toMillis?.() ?? 0;
            return tb - ta;
          });

        setPendingGameyaRequests(list);

        const nextSet = new Set(list.map((item) => item.id));
        const newlyArrived: GameyaSubscription[] = [];

        if (knownPendingGameyaIdsRef.current !== null) {
          const prevSet = knownPendingGameyaIdsRef.current;
          for (const item of list) {
            if (!prevSet.has(item.id)) {
              newlyArrived.push(item);
            }
          }
        } else {
          const seenStored = readSeenIds();
          for (const item of list) {
            if (!seenStored.has(item.id)) {
              newlyArrived.push(item);
            }
          }
        }

        knownPendingGameyaIdsRef.current = nextSet;
        const mergedSeen = readSeenIds();
        list.forEach((item) => mergedSeen.add(item.id));
        persistSeenIds(mergedSeen);

        if (newlyArrived.length > 0) {
          setLiveGameyaSupervisorToast(newlyArrived[0]);
          if (getNotificationPermissionState() === 'granted') {
            newlyArrived.forEach((req) => {
              void showNewGameyaRequestNotification(req);
            });
          }
        }
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'gameyaSubscriptions')
    );

    return () => unsub();
  }, [firebaseUser, canGameya]);

  // Auto-dismiss supervisor new Gameya request toast after 14 seconds
  useEffect(() => {
    if (!liveGameyaSupervisorToast) return;
    const timer = window.setTimeout(() => {
      setLiveGameyaSupervisorToast(null);
    }, 14000);
    return () => window.clearTimeout(timer);
  }, [liveGameyaSupervisorToast]);

  // Real-Time Customer Sanad Gameya Approval / Status Update Notifications
  useEffect(() => {
    if (!firebaseUser || !isVerifiedCustomer || !watchGameyaService) {
      knownMyGameyaStatusesRef.current = null;
      return;
    }

    const uid = firebaseUser.uid;
    const storageKey = `sanad_seen_gameya_statuses_v1_${uid}`;

    const readStored = (): Record<string, GameyaStatus> => {
      try {
        const raw = window.localStorage.getItem(storageKey);
        if (!raw) return {};
        const parsed = JSON.parse(raw) as unknown;
        if (parsed && typeof parsed === 'object') {
          return parsed as Record<string, GameyaStatus>;
        }
      } catch {
        // Ignore storage read errors
      }
      return {};
    };

    const persistStored = (map: Map<string, GameyaStatus>) => {
      try {
        const obj: Record<string, GameyaStatus> = {};
        map.forEach((st, id) => {
          obj[id] = st;
        });
        window.localStorage.setItem(storageKey, JSON.stringify(obj));
      } catch {
        // Ignore storage write errors
      }
    };

    const q = query(collection(db, 'gameyaSubscriptions'), where('userId', '==', uid), limit(25));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: GameyaSubscription[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<GameyaSubscription, 'id'>) }))
          .sort((a, b) => {
            const ta = (a.updatedAt as { toMillis?: () => number } | null)?.toMillis?.() ?? 0;
            const tb = (b.updatedAt as { toMillis?: () => number } | null)?.toMillis?.() ?? 0;
            return tb - ta;
          });

        const nextMap = new Map<string, GameyaStatus>();
        list.forEach((sub) => nextMap.set(sub.id, sub.status));

        const changedSubs: GameyaSubscription[] = [];

        if (knownMyGameyaStatusesRef.current !== null) {
          const prevMap = knownMyGameyaStatusesRef.current;
          for (const sub of list) {
            const prevStatus = prevMap.get(sub.id);
            if (prevStatus && prevStatus !== sub.status) {
              changedSubs.push(sub);
            }
          }
        } else {
          const stored = readStored();
          for (const sub of list) {
            const storedStatus = stored[sub.id];
            if (storedStatus && storedStatus !== sub.status) {
              changedSubs.push(sub);
            }
          }
        }

        knownMyGameyaStatusesRef.current = nextMap;
        persistStored(nextMap);

        if (changedSubs.length > 0) {
          const now = Date.now();
          const newAlerts: GameyaStatusNotificationItem[] = changedSubs.map((sub, idx) => ({
            id: `${sub.id}__${sub.status}__${now + idx}`,
            subscriptionId: sub.id,
            subscriptionNumber: sub.subscriptionNumber,
            status: sub.status,
            statusLabel: GAMEYA_STATUS_META[sub.status]?.label ?? sub.status,
            message: buildGameyaStatusAlertMessage(sub),
            timestampMs: now,
            read: false,
          }));

          setGameyaStatusAlerts((prev) => {
            const next = [...newAlerts, ...prev].slice(0, 15);
            saveGameyaStatusAlerts(uid, next);
            return next;
          });

          setLiveGameyaCustomerToast(changedSubs[0]);

          if (getNotificationPermissionState() === 'granted') {
            changedSubs.forEach((sub) => {
              void showGameyaStatusUpdateNotification(sub);
            });
          }
        }
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'gameyaSubscriptions')
    );

    return () => unsub();
  }, [firebaseUser, isVerifiedCustomer, watchGameyaService]);

  // Real-Time Sanad Water Tankers: Supervisor Pending Requests Notification Listener (sanad_water scope)
  useEffect(() => {
    if (!firebaseUser || !canWater) {
      setPendingWaterRequestsCount(0);
      knownWaterSupIdsRef.current = null;
      return;
    }
    const q = query(
      collection(db, 'waterTankerRequests'),
      where('status', '==', 'pending_supervisor')
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: WaterTankerRequest[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<WaterTankerRequest, 'id'>),
        }));
        setPendingWaterRequestsCount(list.length);
        const nextIds = new Set(list.map((r) => r.id));
        if (knownWaterSupIdsRef.current !== null) {
          const prevIds = knownWaterSupIdsRef.current;
          const newlyArrived = list.filter((r) => !prevIds.has(r.id));
          if (newlyArrived.length > 0) {
            setLiveWaterSupervisorToast(newlyArrived[0]);
            playAdminAlertChime();
            if (getNotificationPermissionState() === 'granted') {
              newlyArrived.forEach((req) => {
                void showNewWaterTankerRequestNotification(req);
              });
            }
          }
        }
        knownWaterSupIdsRef.current = nextIds;
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'waterTankerRequests')
    );
    return () => unsub();
  }, [firebaseUser, canWater]);

  useEffect(() => {
    if (!liveWaterSupervisorToast) return;
    const t = window.setTimeout(() => setLiveWaterSupervisorToast(null), 16000);
    return () => window.clearTimeout(t);
  }, [liveWaterSupervisorToast]);

  // Real-Time Sanad Sell Your Car (سند بيع عربيتك): Supervisor Pending Listings & Buyer Inquiries Listeners (sanad_car_sales scope)
  useEffect(() => {
    if (!firebaseUser || !canCarSales) {
      setPendingCarSaleListingsCount(0);
      setPendingCarSaleInquiriesCount(0);
      knownCarSaleListingSupIdsRef.current = null;
      knownCarSaleInquirySupIdsRef.current = null;
      return;
    }

    const qListings = query(
      collection(db, 'carSaleListings'),
      where('status', '==', 'pending_review')
    );
    const unsubListings = onSnapshot(
      qListings,
      (snap) => {
        const list: CarSaleListing[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<CarSaleListing, 'id'>),
        }));
        setPendingCarSaleListingsCount(list.length);
        const nextIds = new Set(list.map((r) => r.id));
        if (knownCarSaleListingSupIdsRef.current !== null) {
          const prevIds = knownCarSaleListingSupIdsRef.current;
          const newlyArrived = list.filter((r) => !prevIds.has(r.id));
          if (newlyArrived.length > 0) {
            setLiveCarSaleSupervisorToast({ kind: 'listing', listing: newlyArrived[0] });
            playAdminAlertChime();
            if (getNotificationPermissionState() === 'granted') {
              newlyArrived.forEach((item) => {
                void showNewCarSaleListingNotification(item);
              });
            }
          }
        }
        knownCarSaleListingSupIdsRef.current = nextIds;
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'carSaleListings')
    );

    const qInquiries = query(
      collection(db, 'carSaleInquiries'),
      where('status', '==', 'pending_supervisor')
    );
    const unsubInquiries = onSnapshot(
      qInquiries,
      (snap) => {
        const list: CarSaleInquiry[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<CarSaleInquiry, 'id'>),
        }));
        setPendingCarSaleInquiriesCount(list.length);
        const nextIds = new Set(list.map((r) => r.id));
        if (knownCarSaleInquirySupIdsRef.current !== null) {
          const prevIds = knownCarSaleInquirySupIdsRef.current;
          const newlyArrived = list.filter((r) => !prevIds.has(r.id));
          if (newlyArrived.length > 0) {
            setLiveCarSaleSupervisorToast({ kind: 'inquiry', inquiry: newlyArrived[0] });
            playAdminAlertChime();
            if (getNotificationPermissionState() === 'granted') {
              newlyArrived.forEach((inq) => {
                void showNewCarSaleInquiryNotification(inq);
              });
            }
          }
        }
        knownCarSaleInquirySupIdsRef.current = nextIds;
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'carSaleInquiries')
    );

    return () => {
      unsubListings();
      unsubInquiries();
    };
  }, [firebaseUser, canCarSales]);

  useEffect(() => {
    if (!liveCarSaleSupervisorToast) return;
    const t = window.setTimeout(() => setLiveCarSaleSupervisorToast(null), 16000);
    return () => window.clearTimeout(t);
  }, [liveCarSaleSupervisorToast]);

  // Real-Time Sanad Lost & Found Matrouh: Incoming Handover Claims for Report Authors
  useEffect(() => {
    if (!firebaseUser || !isVerifiedCustomer || !watchLostFoundService) {
      setUnreadLostFoundCount(0);
      knownLostFoundClaimIdsRef.current = null;
      return;
    }

    const qClaims = query(
      collection(db, 'lostFoundClaims'),
      where('reportAuthorId', '==', firebaseUser.uid),
      where('status', '==', 'pending'),
      limit(25)
    );
    const unsub = onSnapshot(
      qClaims,
      (snap) => {
        const list: LostFoundClaim[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<LostFoundClaim, 'id'>),
        }));
        setUnreadLostFoundCount(list.length);
        const nextIds = new Set(list.map((c) => c.id));
        if (knownLostFoundClaimIdsRef.current !== null) {
          const prevIds = knownLostFoundClaimIdsRef.current;
          const newlyArrived = list.filter((c) => !prevIds.has(c.id));
          if (newlyArrived.length > 0) {
            setLiveLostFoundToast(newlyArrived[0]);
            playAdminAlertChime();
            if (getNotificationPermissionState() === 'granted') {
              newlyArrived.forEach((claim) => {
                void showNewLostFoundClaimNotification(claim);
              });
            }
          }
        }
        knownLostFoundClaimIdsRef.current = nextIds;
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'lostFoundClaims')
    );

    return () => unsub();
  }, [firebaseUser, isVerifiedCustomer, watchLostFoundService]);

  useEffect(() => {
    if (!liveLostFoundToast) return;
    const t = window.setTimeout(() => setLiveLostFoundToast(null), 16000);
    return () => window.clearTimeout(t);
  }, [liveLostFoundToast]);

  // Real-Time Sanad Apartments: Supervisor Pending Listings, Bookings, Wanted Requests & Owner Offers
  useEffect(() => {
    if (!firebaseUser || !canApartments) {
      setPendingAptListingsCount(0);
      setPendingAptBookingsCount(0);
      setPendingAptWantedCount(0);
      setPendingAptOffersCount(0);
      knownAptListingSupIdsRef.current = null;
      knownAptBookingSupIdsRef.current = null;
      knownAptWantedSupIdsRef.current = null;
      knownAptOfferSupIdsRef.current = null;
      return;
    }

    const qListings = query(
      collection(db, 'apartmentListings'),
      where('status', '==', 'pending')
    );
    const unsubListings = onSnapshot(
      qListings,
      (snap) => {
        const list: ApartmentListing[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ApartmentListing, 'id'>),
        }));
        setPendingAptListingsCount(list.length);
        const nextIds = new Set(list.map((r) => r.id));
        if (knownAptListingSupIdsRef.current !== null) {
          const prevIds = knownAptListingSupIdsRef.current;
          const newlyArrived = list.filter((r) => !prevIds.has(r.id));
          if (newlyArrived.length > 0) {
            setLiveApartmentSupervisorToast({ kind: 'listing', listing: newlyArrived[0] });
            playAdminAlertChime();
            if (getNotificationPermissionState() === 'granted') {
              newlyArrived.forEach((item) => {
                void showNewApartmentListingNotification({
                  id: item.id,
                  listingNumber: item.listingNumber,
                  title: item.title,
                  cityArea: item.cityArea,
                  rentalTypeLabel: APARTMENT_RENTAL_TYPE_LABELS[item.rentalType],
                });
              });
            }
          }
        }
        knownAptListingSupIdsRef.current = nextIds;
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'apartmentListings')
    );

    const qBookings = query(
      collection(db, 'apartmentBookings'),
      where('status', '==', 'pending')
    );
    const unsubBookings = onSnapshot(
      qBookings,
      (snap) => {
        const list: ApartmentBooking[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ApartmentBooking, 'id'>),
        }));
        setPendingAptBookingsCount(list.length);
        const nextIds = new Set(list.map((r) => r.id));
        if (knownAptBookingSupIdsRef.current !== null) {
          const prevIds = knownAptBookingSupIdsRef.current;
          const newlyArrived = list.filter((r) => !prevIds.has(r.id));
          if (newlyArrived.length > 0) {
            setLiveApartmentSupervisorToast({ kind: 'booking', booking: newlyArrived[0] });
            playAdminAlertChime();
            if (getNotificationPermissionState() === 'granted') {
              newlyArrived.forEach((bk) => {
                void showNewApartmentBookingNotification({
                  id: bk.id,
                  bookingNumber: bk.bookingNumber,
                  apartmentTitle: bk.apartmentTitle,
                  renterName: bk.renterName,
                  bookingType: bk.bookingType,
                });
              });
            }
          }
        }
        knownAptBookingSupIdsRef.current = nextIds;
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'apartmentBookings')
    );

    const qWanted = query(
      collection(db, 'apartmentWantedRequests'),
      where('status', '==', 'pending')
    );
    const unsubWanted = onSnapshot(
      qWanted,
      (snap) => {
        const list: ApartmentWantedRequest[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ApartmentWantedRequest, 'id'>),
        }));
        setPendingAptWantedCount(list.length);
        const nextIds = new Set(list.map((r) => r.id));
        if (knownAptWantedSupIdsRef.current !== null) {
          const prevIds = knownAptWantedSupIdsRef.current;
          const newlyArrived = list.filter((r) => !prevIds.has(r.id));
          if (newlyArrived.length > 0) {
            setLiveApartmentSupervisorToast({ kind: 'wanted', wanted: newlyArrived[0] });
            playAdminAlertChime();
            if (getNotificationPermissionState() === 'granted') {
              newlyArrived.forEach((req) => {
                void showNewApartmentWantedNotification({
                  id: req.id,
                  requestNumber: req.requestNumber,
                  title: req.title,
                  cityArea: req.cityArea,
                  periodLabel: APARTMENT_BOOKING_PERIOD_LABELS[req.rentalPeriod],
                });
              });
            }
          }
        }
        knownAptWantedSupIdsRef.current = nextIds;
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'apartmentWantedRequests')
    );

    const qOffers = query(
      collection(db, 'apartmentWantedOffers'),
      where('status', '==', 'pending_supervisor')
    );
    const unsubOffers = onSnapshot(
      qOffers,
      (snap) => {
        const list: ApartmentWantedOffer[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ApartmentWantedOffer, 'id'>),
        }));
        setPendingAptOffersCount(list.length);
        const nextIds = new Set(list.map((r) => r.id));
        if (knownAptOfferSupIdsRef.current !== null) {
          const prevIds = knownAptOfferSupIdsRef.current;
          const newlyArrived = list.filter((r) => !prevIds.has(r.id));
          if (newlyArrived.length > 0) {
            setLiveApartmentSupervisorToast({ kind: 'wanted_offer', offer: newlyArrived[0] });
            playAdminAlertChime();
            if (getNotificationPermissionState() === 'granted') {
              newlyArrived.forEach((off) => {
                void showNewApartmentWantedOfferNotification({
                  id: off.id,
                  offerNumber: off.offerNumber,
                  wantedTitle: off.wantedTitle,
                  ownerName: off.ownerName,
                });
              });
            }
          }
        }
        knownAptOfferSupIdsRef.current = nextIds;
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'apartmentWantedOffers')
    );

    return () => {
      unsubListings();
      unsubBookings();
      unsubWanted();
      unsubOffers();
    };
  }, [firebaseUser, canApartments]);

  useEffect(() => {
    if (!liveApartmentSupervisorToast) return;
    const t = window.setTimeout(() => setLiveApartmentSupervisorToast(null), 16000);
    return () => window.clearTimeout(t);
  }, [liveApartmentSupervisorToast]);

  // Real-Time Sanad Apartments: Renter Booking Confirmation / Status Updates
  useEffect(() => {
    if (!firebaseUser || !isVerifiedCustomer || !watchApartmentsService) {
      knownAptRenterStatusesRef.current = null;
      return;
    }

    const qMyBookings = query(
      collection(db, 'apartmentBookings'),
      where('renterId', '==', firebaseUser.uid),
      limit(25)
    );
    const unsub = onSnapshot(
      qMyBookings,
      (snap) => {
        const list: ApartmentBooking[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ApartmentBooking, 'id'>),
        }));
        const nextMap = new Map<string, ApartmentBookingStatus>();
        list.forEach((b) => nextMap.set(b.id, b.status));

        if (knownAptRenterStatusesRef.current !== null) {
          const prevMap = knownAptRenterStatusesRef.current;
          const changed = list.filter((b) => {
            const prev = prevMap.get(b.id);
            return prev && prev !== b.status && b.status !== 'pending';
          });
          if (changed.length > 0) {
            const latest = changed[0];
            setLiveApartmentRenterToast(latest);
            playAdminAlertChime();
            if (getNotificationPermissionState() === 'granted') {
              void showApartmentBookingStatusNotification({
                id: latest.id,
                bookingNumber: latest.bookingNumber,
                apartmentTitle: latest.apartmentTitle,
                statusLabel: APARTMENT_BOOKING_STATUS_META[latest.status].labelAr,
                supervisorNote: latest.supervisorNote,
              });
            }
          }
        }
        knownAptRenterStatusesRef.current = nextMap;
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'apartmentBookings')
    );

    return () => unsub();
  }, [firebaseUser, isVerifiedCustomer, watchApartmentsService]);

  useEffect(() => {
    if (!liveApartmentRenterToast) return;
    const t = window.setTimeout(() => setLiveApartmentRenterToast(null), 16000);
    return () => window.clearTimeout(t);
  }, [liveApartmentRenterToast]);

  // Real-Time Sanad Home Care, Cleaning & Laundry listeners are managed by useHomeServicesRealtime()

  // Real-Time Sanad Water Tankers: Approved Driver Profile + Dispatched Jobs Listener
  useEffect(() => {
    if (!firebaseUser || !isVerifiedCustomer) {
      setMyWaterDriverProfile(null);
      return;
    }
    const unsub = onSnapshot(
      doc(db, 'waterTankerDrivers', firebaseUser.uid),
      (snap) => {
        if (snap.exists()) {
          setMyWaterDriverProfile({
            id: snap.id,
            ...(snap.data() as Omit<WaterTankerDriver, 'id'>),
          });
        } else {
          setMyWaterDriverProfile(null);
        }
      },
      () => {
        // Ignore if doc does not exist yet
      }
    );
    return () => unsub();
  }, [firebaseUser, isVerifiedCustomer]);

  const isApprovedActiveWaterDriver =
    Boolean(myWaterDriverProfile) &&
    myWaterDriverProfile?.status === 'approved' &&
    myWaterDriverProfile?.active === true;

  useEffect(() => {
    if (!firebaseUser || !isVerifiedCustomer || !isApprovedActiveWaterDriver || !myWaterDriverProfile) {
      knownWaterDriverJobIdsRef.current = null;
      return;
    }
    const uid = firebaseUser.uid;
    const myCaps = myWaterDriverProfile.capacities;
    const qBroadcast = query(
      collection(db, 'waterTankerRequests'),
      where('status', '==', 'dispatched_to_drivers'),
      where('targetDriverUid', '==', '')
    );
    const qTargeted = query(
      collection(db, 'waterTankerRequests'),
      where('status', '==', 'dispatched_to_drivers'),
      where('targetDriverUid', '==', uid)
    );

    let broadcastDocs: WaterTankerRequest[] = [];
    let targetedDocs: WaterTankerRequest[] = [];

    const checkIncoming = () => {
      const merged = new Map<string, WaterTankerRequest>();
      [...targetedDocs, ...broadcastDocs].forEach((r) => {
        if (r.assignedDriverUid === '' && myCaps.includes(r.capacityTons)) {
          merged.set(r.id, r);
        }
      });
      const list = Array.from(merged.values());
      const nextIds = new Set(list.map((r) => r.id));
      if (knownWaterDriverJobIdsRef.current !== null) {
        const prev = knownWaterDriverJobIdsRef.current;
        const fresh = list.filter((r) => !prev.has(r.id));
        if (fresh.length > 0) {
          setLiveWaterDriverToast(fresh[0]);
          playAdminAlertChime();
          if (getNotificationPermissionState() === 'granted') {
            fresh.forEach((req) => {
              void showWaterTankerDriverDispatchNotification(req);
            });
          }
        }
      }
      knownWaterDriverJobIdsRef.current = nextIds;
    };

    const u1 = onSnapshot(
      qBroadcast,
      (snap) => {
        broadcastDocs = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<WaterTankerRequest, 'id'>),
        }));
        checkIncoming();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'waterTankerRequests')
    );
    const u2 = onSnapshot(
      qTargeted,
      (snap) => {
        targetedDocs = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<WaterTankerRequest, 'id'>),
        }));
        checkIncoming();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'waterTankerRequests')
    );
    return () => {
      u1();
      u2();
    };
  }, [firebaseUser, isVerifiedCustomer, isApprovedActiveWaterDriver, myWaterDriverProfile]);

  useEffect(() => {
    if (!liveWaterDriverToast) return;
    const t = window.setTimeout(() => setLiveWaterDriverToast(null), 16000);
    return () => window.clearTimeout(t);
  }, [liveWaterDriverToast]);

  // Real-Time Sanad Water Tankers: Customer Ready / On-The-Way + Live Proximity Approaching Alert Listener
  useEffect(() => {
    if (!firebaseUser || !isVerifiedCustomer || !watchWaterService) {
      knownWaterCustStatusesRef.current = null;
      return;
    }
    const proxStorageKey = `sanad_water_prox_alerted_v1_${firebaseUser.uid}`;
    const readFiredProxKeys = (): Set<string> => {
      try {
        const raw = window.localStorage.getItem(proxStorageKey);
        if (!raw) return new Set();
        const arr = JSON.parse(raw) as unknown;
        if (!Array.isArray(arr)) return new Set();
        return new Set(arr.filter((v): v is string => typeof v === 'string').slice(-50));
      } catch {
        return new Set();
      }
    };
    const saveFiredProxKeys = (set: Set<string>) => {
      try {
        window.localStorage.setItem(proxStorageKey, JSON.stringify(Array.from(set).slice(-50)));
      } catch {
        // Ignore storage restrictions
      }
    };
    firedWaterProximityKeysRef.current = readFiredProxKeys();

    const getTsMs = (ts: unknown): number => {
      if (!ts || typeof ts !== 'object') return 0;
      if ('toMillis' in ts && typeof (ts as { toMillis?: () => number }).toMillis === 'function') {
        return (ts as { toMillis: () => number }).toMillis();
      }
      if ('seconds' in ts && typeof (ts as { seconds?: number }).seconds === 'number') {
        return (ts as { seconds: number }).seconds * 1000;
      }
      return 0;
    };

    const q = query(
      collection(db, 'waterTankerRequests'),
      where('customerId', '==', firebaseUser.uid),
      limit(25)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: WaterTankerRequest[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<WaterTankerRequest, 'id'>),
        }));
        const nextMap = new Map<string, WaterTankerRequestStatus>();
        list.forEach((r) => nextMap.set(r.id, r.status));

        // 1. Status transition alerts (driver_accepted / on_the_way)
        if (knownWaterCustStatusesRef.current !== null) {
          const prevMap = knownWaterCustStatusesRef.current;
          const readyAlerts = list.filter((r) => {
            const prevSt = prevMap.get(r.id);
            return (
              prevSt &&
              prevSt !== r.status &&
              (r.status === 'driver_accepted' || r.status === 'on_the_way')
            );
          });
          if (readyAlerts.length > 0) {
            setLiveWaterCustomerToast(readyAlerts[0]);
            if (getNotificationPermissionState() === 'granted') {
              readyAlerts.forEach((req) => {
                void showWaterTankerCustomerReadyNotification(req);
              });
            }
          }
        }
        knownWaterCustStatusesRef.current = nextMap;

        // 2. Real-time Proximity Approaching Alert (when tanker enters customer's configured distance or driver triggers approaching alert)
        const firedSet = firedWaterProximityKeysRef.current;
        let firedChanged = false;
        let latestApproaching: {
          req: WaterTankerRequest;
          distanceMeters: number;
          etaMin: number | null;
        } | null = null;

        for (const r of list) {
          if (r.status !== 'driver_accepted' && r.status !== 'on_the_way') continue;
          const thresholdMeters =
            typeof r.proximityAlertMeters === 'number'
              ? r.proximityAlertMeters
              : DEFAULT_WATER_TANKER_PROXIMITY_METERS;
          const hasCustCoords =
            Number.isFinite(r.locationLat) &&
            Number.isFinite(r.locationLng) &&
            (Math.abs(r.locationLat) > 0.001 || Math.abs(r.locationLng) > 0.001);
          const hasDrvCoords =
            typeof r.driverLat === 'number' &&
            typeof r.driverLng === 'number' &&
            (Math.abs(r.driverLat) > 0.001 || Math.abs(r.driverLng) > 0.001);

          const liveDistMeters =
            hasCustCoords && hasDrvCoords
              ? Math.round(
                  haversineDistanceKm(
                    { lat: r.driverLat!, lng: r.driverLng! },
                    { lat: r.locationLat, lng: r.locationLng }
                  ) * 1000
                )
              : null;

          const triggeredMs = getTsMs(r.proximityAlertTriggeredAt);
          const isWithinGpsRadius =
            thresholdMeters > 0 && liveDistMeters !== null && liveDistMeters <= thresholdMeters;

          // Case A: Driver triggered explicit/auto proximityAlertTriggeredAt timestamp
          if (triggeredMs > 0) {
            const eventKey = `drv:${r.id}:${triggeredMs}`;
            if (!firedSet.has(eventKey)) {
              firedSet.add(eventKey);
              firedChanged = true;
              const distMeters =
                liveDistMeters !== null
                  ? liveDistMeters
                  : typeof r.proximityAlertDistanceMeters === 'number'
                    ? r.proximityAlertDistanceMeters
                    : thresholdMeters > 0
                      ? thresholdMeters
                      : DEFAULT_WATER_TANKER_PROXIMITY_METERS;
              const roadKm = Math.max(0.1, (distMeters / 1000) * 1.25);
              const etaMin = Math.max(1, Math.round((roadKm / 26) * 60));
              latestApproaching = { req: r, distanceMeters: distMeters, etaMin };
              continue;
            }
          }

          // Case B: Live GPS entered customer's configured threshold radius
          if (isWithinGpsRadius && liveDistMeters !== null) {
            const radiusKey = `gps:${r.id}:${thresholdMeters}`;
            if (!firedSet.has(radiusKey)) {
              firedSet.add(radiusKey);
              firedChanged = true;
              const roadKm = Math.max(0.1, (liveDistMeters / 1000) * 1.25);
              const etaMin = Math.max(1, Math.round((roadKm / 26) * 60));
              latestApproaching = { req: r, distanceMeters: liveDistMeters, etaMin };
            }
          }
        }

        if (firedChanged) {
          saveFiredProxKeys(firedSet);
        }
        if (latestApproaching) {
          setLiveWaterProximityToast(latestApproaching);
          triggerHaptic('warning');
          playWaterProximityAlertChime();
          if (getNotificationPermissionState() === 'granted') {
            void showWaterTankerApproachingNotification(
              latestApproaching.req,
              latestApproaching.distanceMeters,
              latestApproaching.etaMin
            );
          }
        }
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'waterTankerRequests')
    );
    return () => unsub();
  }, [firebaseUser, isVerifiedCustomer, watchWaterService]);

  useEffect(() => {
    if (!liveWaterCustomerToast) return;
    const t = window.setTimeout(() => setLiveWaterCustomerToast(null), 18000);
    return () => window.clearTimeout(t);
  }, [liveWaterCustomerToast]);

  useEffect(() => {
    if (!liveWaterProximityToast) return;
    const t = window.setTimeout(() => setLiveWaterProximityToast(null), 24000);
    return () => window.clearTimeout(t);
  }, [liveWaterProximityToast]);

  // Real-Time Current User Employee Verification Listener + Status Change Notifications
  useEffect(() => {
    if (!firebaseUser || !isVerifiedCustomer) {
      setEmployeeVerification(null);
      knownMyVerificationStatusRef.current = null;
      return;
    }

    const uid = firebaseUser.uid;
    const storageKey = `sanad_seen_emp_verify_status_v1_${uid}`;

    const readStoredStatus = (): EmployeeVerificationStatus | null => {
      try {
        const raw = window.localStorage.getItem(storageKey);
        if (raw === 'pending' || raw === 'verified' || raw === 'rejected' || raw === 'suspended') {
          return raw;
        }
      } catch {
        // Ignore storage read errors
      }
      return null;
    };

    const persistStatus = (status: EmployeeVerificationStatus | null) => {
      try {
        if (status) {
          window.localStorage.setItem(storageKey, status);
        } else {
          window.localStorage.removeItem(storageKey);
        }
      } catch {
        // Ignore storage write errors
      }
    };

    const unsub = onSnapshot(
      doc(db, 'employeeVerifications', uid),
      (snap) => {
        if (!snap.exists()) {
          setEmployeeVerification(null);
          knownMyVerificationStatusRef.current = null;
          persistStatus(null);
          return;
        }
        const record: EmployeeVerification = {
          id: snap.id,
          ...(snap.data() as Omit<EmployeeVerification, 'id'>),
        };
        setEmployeeVerification(record);

        const prevStatus =
          knownMyVerificationStatusRef.current !== null
            ? knownMyVerificationStatusRef.current
            : readStoredStatus();

        knownMyVerificationStatusRef.current = record.status;
        persistStatus(record.status);

        if (prevStatus && prevStatus !== record.status && record.status !== 'pending') {
          const now = Date.now();
          const newAlert: VerificationStatusNotificationItem = {
            id: `${record.id}__${record.status}__${now}`,
            userId: uid,
            status: record.status,
            statusLabel: EMPLOYEE_VERIFICATION_META[record.status]?.label ?? record.status,
            message: buildVerificationStatusAlertMessage(record),
            timestampMs: now,
            read: false,
          };
          setVerificationStatusAlerts((prev) => {
            const next = [newAlert, ...prev].slice(0, 10);
            saveVerificationStatusAlerts(uid, next);
            return next;
          });
          setLiveVerificationCustomerToast(record);
          if (getNotificationPermissionState() === 'granted') {
            void showVerificationStatusUpdateNotification(record);
          }
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, `employeeVerifications/${uid}`)
    );

    return () => unsub();
  }, [firebaseUser, isVerifiedCustomer]);

  // Real-Time Pending Employee Verification Alerts (users_hr scope)
  useEffect(() => {
    if (!firebaseUser || !canUsersHr) {
      setPendingVerificationRequests([]);
      knownPendingVerificationIdsRef.current = null;
      return;
    }

    const uid = firebaseUser.uid;
    const seenKey = `sanad_seen_pending_verifications_v1_${uid}`;

    const readSeenIds = (): Set<string> => {
      try {
        const raw = window.localStorage.getItem(seenKey);
        if (!raw) return new Set();
        const parsed = JSON.parse(raw) as unknown;
        if (Array.isArray(parsed)) {
          return new Set(parsed.filter((id): id is string => typeof id === 'string'));
        }
      } catch {
        // Ignore storage errors
      }
      return new Set();
    };

    const persistSeenIds = (ids: Set<string>) => {
      try {
        window.localStorage.setItem(seenKey, JSON.stringify(Array.from(ids).slice(-100)));
      } catch {
        // Ignore storage errors
      }
    };

    const q = query(collection(db, 'employeeVerifications'), where('status', '==', 'pending'));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: EmployeeVerification[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<EmployeeVerification, 'id'>) }))
          .sort((a, b) => {
            const ta = (a.updatedAt as { toMillis?: () => number } | null)?.toMillis?.() ?? 0;
            const tb = (b.updatedAt as { toMillis?: () => number } | null)?.toMillis?.() ?? 0;
            return tb - ta;
          });
        setPendingVerificationRequests(list);

        const nextSet = new Set(list.map((item) => item.id));
        const newlyArrived: EmployeeVerification[] = [];

        if (knownPendingVerificationIdsRef.current !== null) {
          const prevSet = knownPendingVerificationIdsRef.current;
          for (const item of list) {
            if (!prevSet.has(item.id)) newlyArrived.push(item);
          }
        } else {
          const seenStored = readSeenIds();
          for (const item of list) {
            if (!seenStored.has(item.id)) newlyArrived.push(item);
          }
        }

        knownPendingVerificationIdsRef.current = nextSet;
        const mergedSeen = readSeenIds();
        list.forEach((item) => mergedSeen.add(item.id));
        persistSeenIds(mergedSeen);

        if (newlyArrived.length > 0) {
          setLiveVerificationSupervisorToast(newlyArrived[0]);
          playAdminAlertChime();
          if (getNotificationPermissionState() === 'granted') {
            newlyArrived.forEach((req) => {
              void showNewVerificationRequestNotification(req);
            });
          }
        }
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'employeeVerifications')
    );

    return () => unsub();
  }, [firebaseUser, canUsersHr]);

  // Real-time Owner & CEO Listener: Suspended / Escalated Customer Verifications from Supervisors
  useEffect(() => {
    if (!firebaseUser || !canAccessOwnerOps) {
      setEscalatedVerificationRequests([]);
      setLiveEscalatedOwnerToast(null);
      knownEscalatedVerificationIdsRef.current = null;
      return;
    }

    const seenKey = `sanad_seen_escalated_verifications_${firebaseUser.uid}`;
    const readSeenIds = (): Set<string> => {
      try {
        const raw = window.localStorage.getItem(seenKey);
        const parsed = raw ? (JSON.parse(raw) as unknown) : [];
        return new Set(Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : []);
      } catch {
        return new Set();
      }
    };

    const persistSeenIds = (ids: Set<string>) => {
      try {
        window.localStorage.setItem(seenKey, JSON.stringify(Array.from(ids).slice(-100)));
      } catch {
        // Ignore storage errors
      }
    };

    const q = query(collection(db, 'employeeVerifications'), where('escalatedToOwner', '==', true));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: EmployeeVerification[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<EmployeeVerification, 'id'>) }))
          .filter((item) => item.status === 'suspended')
          .sort((a, b) => {
            const ta = (a.updatedAt as { toMillis?: () => number } | null)?.toMillis?.() ?? 0;
            const tb = (b.updatedAt as { toMillis?: () => number } | null)?.toMillis?.() ?? 0;
            return tb - ta;
          });
        setEscalatedVerificationRequests(list);

        const nextSet = new Set(list.map((item) => item.id));
        const newlyArrived: EmployeeVerification[] = [];

        if (knownEscalatedVerificationIdsRef.current !== null) {
          const prevSet = knownEscalatedVerificationIdsRef.current;
          for (const item of list) {
            if (!prevSet.has(item.id)) newlyArrived.push(item);
          }
        } else {
          const seenStored = readSeenIds();
          for (const item of list) {
            if (!seenStored.has(item.id)) newlyArrived.push(item);
          }
        }

        knownEscalatedVerificationIdsRef.current = nextSet;
        const mergedSeen = readSeenIds();
        list.forEach((item) => mergedSeen.add(item.id));
        persistSeenIds(mergedSeen);

        if (newlyArrived.length > 0) {
          setLiveEscalatedOwnerToast(newlyArrived[0]);
          if (getNotificationPermissionState() === 'granted') {
            newlyArrived.forEach((req) => {
              void showEscalatedVerificationToOwnerNotification(req);
            });
          }
        }
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'employeeVerifications')
    );

    return () => unsub();
  }, [firebaseUser, canAccessOwnerOps]);

  useEffect(() => {
    if (!liveVerificationSupervisorToast) return;
    const timer = window.setTimeout(() => setLiveVerificationSupervisorToast(null), 14000);
    return () => window.clearTimeout(timer);
  }, [liveVerificationSupervisorToast]);

  useEffect(() => {
    if (!liveEscalatedOwnerToast) return;
    const timer = window.setTimeout(() => setLiveEscalatedOwnerToast(null), 16000);
    return () => window.clearTimeout(timer);
  }, [liveEscalatedOwnerToast]);

  useEffect(() => {
    if (!liveVerificationCustomerToast) return;
    const timer = window.setTimeout(() => setLiveVerificationCustomerToast(null), 12000);
    return () => window.clearTimeout(timer);
  }, [liveVerificationCustomerToast]);

  useEffect(() => {
    if (!liveNewOrderSupervisorToast) return;
    const timer = window.setTimeout(() => setLiveNewOrderSupervisorToast(null), 15000);
    return () => window.clearTimeout(timer);
  }, [liveNewOrderSupervisorToast]);

  useEffect(() => {
    if (!liveMerchantSupervisorToast) return;
    const timer = window.setTimeout(() => setLiveMerchantSupervisorToast(null), 15000);
    return () => window.clearTimeout(timer);
  }, [liveMerchantSupervisorToast]);

  useEffect(() => {
    if (!liveSupportSupervisorToast) return;
    const timer = window.setTimeout(() => setLiveSupportSupervisorToast(null), 14000);
    return () => window.clearTimeout(timer);
  }, [liveSupportSupervisorToast]);

  const isVerifiedEmployee = isSupervisor || employeeVerification?.status === 'verified';

  // Auto-dismiss customer Gameya approval toast after 11 seconds
  useEffect(() => {
    if (!liveGameyaCustomerToast) return;
    const timer = window.setTimeout(() => {
      setLiveGameyaCustomerToast(null);
    }, 11000);
    return () => window.clearTimeout(timer);
  }, [liveGameyaCustomerToast]);

  const activeRestockReminders = useMemo(() => {
    return isVerifiedCustomer
      ? firestoreRestockReminders
      : guestRestockReminders;
  }, [isVerifiedCustomer, firestoreRestockReminders, guestRestockReminders]);

  const restockReminderByProductId = useMemo(() => {
    const map = new Map<string, RestockReminder>();
    activeRestockReminders.forEach((rem) => map.set(rem.productId, rem));
    return map;
  }, [activeRestockReminders]);

  async function handleSaveRestockReminder(
    product: Product,
    enabled: boolean,
    intervalDays: number
  ): Promise<void> {
    if (!requireLoginForAction('تفعيل تنبيه إعادة الطلب الذكي')) return;
    const clampedDays = Math.max(1, Math.min(180, Math.round(intervalDays)));
    const nextRemindAtMs = Date.now() + clampedDays * DAY_MS;
    const safeName = product.name.trim().slice(0, 140);
    const validName = safeName.length >= 2 ? safeName : 'منتج سند';

    if (firebaseUser && isVerifiedCustomer) {
      const uid = firebaseUser.uid;
      const reminderId = `${uid}__${product.id}`;
      const path = `restockReminders/${reminderId}`;
      const reminderRef = doc(db, 'restockReminders', reminderId);
      const existing = restockReminderByProductId.get(product.id);

      try {
        if (existing) {
          await updateDoc(reminderRef, {
            productName: validName,
            category: product.category,
            intervalDays: clampedDays,
            nextRemindAtMs,
            lastNotifiedAtMs: existing.lastNotifiedAtMs ?? 0,
            enabled,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(reminderRef, {
            userId: uid,
            productId: product.id,
            productName: validName,
            category: product.category,
            intervalDays: clampedDays,
            nextRemindAtMs,
            lastNotifiedAtMs: 0,
            enabled,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, existing ? OperationType.UPDATE : OperationType.CREATE, path);
        throw err;
      }
      return;
    }

    // Guest fallback stored locally in browser
    setGuestRestockReminders((prev) => {
      const existing = prev.find((r) => r.productId === product.id);
      const updatedEntry: RestockReminder = {
        id: `guest__${product.id}`,
        userId: 'guest',
        productId: product.id,
        productName: validName,
        category: product.category,
        intervalDays: clampedDays,
        nextRemindAtMs,
        lastNotifiedAtMs: existing?.lastNotifiedAtMs ?? 0,
        enabled,
      };
      const nextList = existing
        ? prev.map((r) => (r.productId === product.id ? updatedEntry : r))
        : [updatedEntry, ...prev];
      saveGuestRestockReminders(nextList);
      return nextList;
    });
  }

  // 2c. Smart Restock Reminder Push Notification Scheduler (checks due reminders on open & every 60s)
  useEffect(() => {
    const enabledReminders = activeRestockReminders.filter((r) => r.enabled);
    if (enabledReminders.length === 0) return;

    const checkDueReminders = () => {
      const now = Date.now();
      enabledReminders.forEach((rem) => {
        if (rem.nextRemindAtMs > now) return;
        const cycleKey = `${rem.id}:${rem.nextRemindAtMs}`;
        if (processedDueRemindersRef.current.has(cycleKey)) return;
        processedDueRemindersRef.current.add(cycleKey);

        // 1. Trigger OS / PWA push notification if granted
        if (getNotificationPermissionState() === 'granted') {
          void showRestockReminderNotification({
            productId: rem.productId,
            productName: rem.productName,
            category: rem.category,
            intervalDays: rem.intervalDays,
          });
        }

        // 2. Show in-app Smart Restock Toast so customer can reorder with 1 click
        setDueRestockToast(rem);

        // 3. Advance next scheduled cycle automatically
        const nextDueMs = now + Math.max(1, rem.intervalDays) * DAY_MS;
        if (firebaseUser && isVerifiedCustomer && rem.userId === firebaseUser.uid) {
          const ref = doc(db, 'restockReminders', rem.id);
          void updateDoc(ref, {
            nextRemindAtMs: nextDueMs,
            lastNotifiedAtMs: now,
            updatedAt: serverTimestamp(),
          }).catch((err) =>
            handleFirestoreError(err, OperationType.UPDATE, `restockReminders/${rem.id}`)
          );
        } else {
          setGuestRestockReminders((prev) => {
            const updated = prev.map((entry) =>
              entry.productId === rem.productId
                ? { ...entry, nextRemindAtMs: nextDueMs, lastNotifiedAtMs: now }
                : entry
            );
            saveGuestRestockReminders(updated);
            return updated;
          });
        }
      });
    };

    checkDueReminders();
    const intervalId = window.setInterval(checkDueReminders, 60_000);
    return () => window.clearInterval(intervalId);
  }, [activeRestockReminders, firebaseUser, isVerifiedCustomer]);

  const wishlistIdSet = useMemo(() => {
    const activeIds =
      isVerifiedCustomer ? firestoreWishlistIds : guestWishlistIds;
    return new Set(activeIds);
  }, [isVerifiedCustomer, firestoreWishlistIds, guestWishlistIds]);

  const wishlistProducts = useMemo(() => {
    const activeIds =
      isVerifiedCustomer ? firestoreWishlistIds : guestWishlistIds;
    const productMap = new Map(products.map((p) => [p.id, p]));
    return activeIds
      .map((id) => productMap.get(id))
      .filter((p): p is Product => Boolean(p));
  }, [isVerifiedCustomer, firestoreWishlistIds, guestWishlistIds, products]);

  // 3. Real-Time Active Commercial Offer Notifications from Firestore + Native Mobile/PWA Notifications
  useEffect(() => {
    if (!authReady) return;
    const NOTIFIED_PROMOS_KEY = 'sanad_notified_mobile_promos';

    function loadNotifiedSet(): Set<string> {
      try {
        const raw = window.localStorage.getItem(NOTIFIED_PROMOS_KEY);
        const parsed = raw ? (JSON.parse(raw) as unknown) : [];
        return Array.isArray(parsed)
          ? new Set(parsed.filter((id): id is string => typeof id === 'string'))
          : new Set();
      } catch {
        return new Set();
      }
    }

    function saveNotifiedSet(set: Set<string>) {
      try {
        window.localStorage.setItem(NOTIFIED_PROMOS_KEY, JSON.stringify(Array.from(set).slice(-120)));
      } catch {
        // Ignore storage quota errors
      }
    }

    const handlePromotionsList = (list: PromotionNotification[]) => {
      const notifiedSet = loadNotifiedSet();
      const isFirstSnapshot = knownPromoIdsRef.current === null;

      if (!isFirstSnapshot) {
        // Live offer published while user is using the app or running in background
        const newlyAdded = list.find((p) => !knownPromoIdsRef.current!.has(p.id));
        if (newlyAdded) {
          setLiveToastPromo(newlyAdded);
          if (getNotificationPermissionState() === 'granted' && !notifiedSet.has(newlyAdded.id)) {
            notifiedSet.add(newlyAdded.id);
            saveNotifiedSet(notifiedSet);
            void showMobileOfferNotification(newlyAdded);
          }
        }
      } else if (list.length > 0 && getNotificationPermissionState() === 'granted') {
        // User opened the installed PWA / mobile app: notify them of the latest unseen offer added while away
        const unseenLatest = list.find((p) => !notifiedSet.has(p.id));
        if (unseenLatest) {
          list.forEach((p) => notifiedSet.add(p.id));
          saveNotifiedSet(notifiedSet);
          setLiveToastPromo(unseenLatest);
          void showMobileOfferNotification(unseenLatest);
        }
      } else if (list.length > 0 && notifiedSet.size === 0) {
        // Seed known IDs so enabling alerts later notifies cleanly without flooding old items
        list.forEach((p) => notifiedSet.add(p.id));
        saveNotifiedSet(notifiedSet);
      }

      knownPromoIdsRef.current = new Set(list.map((p) => p.id));
      setFirestorePromotions(list);
    };

    const mapPromotions = (docs: Array<{ id: string; data: () => unknown }>): PromotionNotification[] =>
      docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<PromotionNotification, 'id'>),
        }))
        .sort((a, b) => {
          const ta = (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
          const tb = (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
          return tb - ta;
        });

    const q = query(collection(db, 'promotions'), where('active', '==', true), limit(40));

    if (canStoreOps) {
      const unsub = onSnapshot(
        q,
        (snap) => {
          handlePromotionsList(mapPromotions(snap.docs));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'promotions')
      );
      return () => unsub();
    }

    let cancelled = false;
    const PROMOTIONS_TTL_MS = 10 * 60 * 1000;

    void (async () => {
      try {
        const cached = await getCachedPublicData<PromotionNotification[]>(
          'promotions',
          PROMOTIONS_TTL_MS
        );
        if (cancelled) return;
        if (cached) {
          handlePromotionsList(cached.data);
          if (cached.isFresh) return;
        }
        const list = await dedupePublicFetch('promotions', async () => {
          const snap = await getDocs(q);
          const mapped = mapPromotions(snap.docs);
          void setCachedPublicData('promotions', mapped);
          return mapped;
        });
        if (!cancelled) {
          handlePromotionsList(list);
        }
      } catch (err) {
        if (!cancelled) {
          handleFirestoreError(err, OperationType.LIST, 'promotions');
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [authReady, canStoreOps]);

  // Listen to Service Worker notification clicks on mobile/PWA so tapping an offer or restock alert opens it directly
  const productsRef = useRef<Product[]>(products);
  useEffect(() => {
    productsRef.current = products;
  }, [products]);

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
    function handleSwMessage(event: MessageEvent) {
      const payload = event.data as
        | {
            type?: string;
            notificationType?: string;
            promoId?: string;
            category?: CategoryId | 'all';
            productId?: string;
            orderId?: string;
            orderNumber?: string;
            lastSentAtMs?: number;
            rotationIndex?: number;
            promo?: {
              id: string;
              discountLabel: string;
              title: string;
              message: string;
              category?: CategoryId | 'all';
              productId?: string;
            };
          }
        | undefined;
      if (!payload) return;

      // Sync local 6-hour promo state when the Service Worker dispatched an external alert in the background
      if (payload.type === 'SANAD_BG_PROMO_SENT' && payload.promo && typeof payload.lastSentAtMs === 'number') {
        const latest = loadAutoPromoState();
        const bgPromo: PromotionNotification = {
          id: payload.promo.id,
          discountLabel: payload.promo.discountLabel || 'عرض كل 6 ساعات 🔥',
          title: payload.promo.title,
          message: payload.promo.message,
          category: (payload.promo.category as CategoryId | 'all') || 'all',
          productId: payload.promo.productId || '',
          active: true,
          createdBy: 'sanad_auto_6h',
        };
        const nextState: AutoPromoState = {
          enabled: latest.enabled,
          lastSentAtMs: Math.max(latest.lastSentAtMs, payload.lastSentAtMs),
          rotationIndex: Math.max(latest.rotationIndex, payload.rotationIndex ?? latest.rotationIndex + 1),
          history: [bgPromo, ...latest.history.filter((h) => h.id !== bgPromo.id)].slice(0, 6),
        };
        saveAutoPromoState(nextState);
        setAutoPromoState(nextState);
        return;
      }

      if (payload.type !== 'SANAD_NOTIFICATION_CLICK') return;
      if (payload.notificationType === 'abandoned_cart') {
        setActivePage('store');
        setCartOpen(true);
        return;
      }
      if (payload.notificationType === 'courier_assigned_order') {
        setActivePage('courier');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      if (payload.notificationType === 'merchant_new_order') {
        setActivePage('merchant');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      if (payload.notificationType === 'verification_escalated_owner') {
        setActivePage('owner');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      if (
        payload.notificationType === 'supervisor_new_order' ||
        payload.notificationType === 'supervisor_new_support' ||
        payload.notificationType === 'verification_request'
      ) {
        setActivePage('supervisor');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      if (payload.notificationType === 'supervisor_new_merchant') {
        setActivePage('merchant');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      if (payload.notificationType === 'verification_status') {
        setActivePage('auth');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      if (
        payload.notificationType === 'order_status' ||
        payload.notificationType === 'installment_due' ||
        payload.orderId
      ) {
        setActivePage('track');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      if (
        payload.notificationType === 'clinic_booking_request' ||
        payload.notificationType === 'clinic_booking_confirmed'
      ) {
        setActivePage('sanad_clinic');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      if (payload.notificationType === 'gameya_request') {
        setGameyaInitialTab('manage');
        setActivePage('gameya');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      if (payload.notificationType === 'gameya_status') {
        setGameyaInitialTab('my_subscriptions');
        setActivePage('gameya');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      if (payload.promoId) {
        markPromoRead(payload.promoId);
      }
      setActivePage('store');

      // Deep-link directly to the product modal for restock alerts (or promos targeting a specific product)
      if (payload.productId) {
        const matched = productsRef.current.find((p) => p.id === payload.productId);
        if (matched) {
          setDetailProduct(matched);
          return;
        }
      }

      if (payload.category && payload.category !== 'all') {
        setSelectedCategory(payload.category);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        setSelectedCategory('all');
        window.setTimeout(() => {
          document.getElementById('heading-offers')?.scrollIntoView({ behavior: 'smooth' });
        }, 80);
      }
    }
    navigator.serviceWorker.addEventListener('message', handleSwMessage);
    return () => navigator.serviceWorker.removeEventListener('message', handleSwMessage);
  }, []);

  // Open Cart Drawer automatically when launched via #/cart deep link (e.g. from 24h abandoned cart notification)
  useEffect(() => {
    const checkCartHash = () => {
      if (window.location.hash === '#/cart') {
        setActivePage('store');
        setCartOpen(true);
      }
    };
    checkCartHash();
    window.addEventListener('hashchange', checkCartHash);
    return () => window.removeEventListener('hashchange', checkCartHash);
  }, []);

  // Open product modal automatically if navigated via #/product/<id> deep link (e.g. from social share or restock notification)
  useEffect(() => {
    if (products.length === 0) return;
    const openFromProductHash = () => {
      const cleanHash = window.location.hash.split('?')[0];
      const match = cleanHash.match(/^#\/product\/([^/?#]{1,128})$/);
      if (!match) return;
      let targetId = match[1];
      try {
        targetId = decodeURIComponent(targetId);
      } catch {
        // Keep raw match if malformed encoding
      }
      const matched = products.find((p) => p.id === targetId);
      if (matched) {
        setDetailProduct(matched);
      }
    };
    openFromProductHash();
    window.addEventListener('hashchange', openFromProductHash);
    return () => window.removeEventListener('hashchange', openFromProductHash);
  }, [products]);

  // Auto-dismiss live promo toast after 10 seconds
  useEffect(() => {
    if (!liveToastPromo) return;
    const t = window.setTimeout(() => setLiveToastPromo(null), 10000);
    return () => window.clearTimeout(t);
  }, [liveToastPromo]);

  const basePromotions: PromotionNotification[] = useMemo(() => {
    if (firestorePromotions.length > 0) return firestorePromotions;
    return DEFAULT_PROMOTIONS;
  }, [firestorePromotions]);

  const activePromotions: PromotionNotification[] = useMemo(() => {
    const merged = [...autoPromoState.history, ...basePromotions];
    const seen = new Set<string>();
    return merged.filter((p) => {
      if (seen.has(p.id)) return false;
      seen.add(p.id);
      return true;
    });
  }, [autoPromoState.history, basePromotions]);

  const dispatchAutoPromoOffer = (force = false) => {
    const nowMs = Date.now();
    const current = loadAutoPromoState();
    if (!force && !current.enabled) return;

    const promo = buildNextEncouragingPromo(
      products,
      basePromotions,
      current.rotationIndex,
      nowMs
    );

    const nextState: AutoPromoState = {
      enabled: current.enabled,
      lastSentAtMs: nowMs,
      rotationIndex: current.rotationIndex + 1,
      history: [promo, ...current.history].slice(0, 6),
    };
    saveAutoPromoState(nextState);
    setAutoPromoState(nextState);
    setLiveToastPromo(promo);
    triggerHaptic('success');

    if (getNotificationPermissionState() === 'granted') {
      void showMobileOfferNotification(promo);
    }
  };

  // Periodic 60-second clock + tab-visibility wakeup for 6-hour automatic promotional offers
  useEffect(() => {
    const intervalId = window.setInterval(() => {
      setAutoPromoTick((t) => t + 1);
    }, 60 * 1000);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        setAutoPromoTick((t) => t + 1);
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  // Trigger first welcoming promotional alert shortly after entering store (if never sent),
  // then automatically fire a fresh encouraging offer every 6 hours!
  useEffect(() => {
    if (showSplash || !autoPromoState.enabled) return;
    if (!firebaseUser && !guestBrowsing) return;

    if (autoPromoState.lastSentAtMs === 0) {
      const firstTimer = window.setTimeout(() => {
        const latest = loadAutoPromoState();
        if (latest.enabled && latest.lastSentAtMs === 0) {
          dispatchAutoPromoOffer(false);
        }
      }, AUTO_PROMO_FIRST_DELAY_MS);
      return () => window.clearTimeout(firstTimer);
    }

    if (isAutoPromoDue(autoPromoState, Date.now())) {
      dispatchAutoPromoOffer(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showSplash, firebaseUser, guestBrowsing, autoPromoState.enabled, autoPromoState.lastSentAtMs, autoPromoTick]);

  const autoPromoCountdownText = useMemo(() => {
    void autoPromoTick;
    return formatNextAutoPromoCountdown(autoPromoState);
  }, [autoPromoState, autoPromoTick]);

  function handleToggleAutoPromo(enabled: boolean) {
    setAutoPromoState((prev) => {
      const next: AutoPromoState = {
        ...prev,
        enabled,
      };
      saveAutoPromoState(next);
      return next;
    });
  }

  const abandonedCartAlert: AbandonedCartAlertInfo | null = useMemo(() => {
    void abandonedCheckTick;
    if (cart.length === 0) return null;
    if (!abandonedCartMeta || !abandonedCartMeta.enabled) return null;
    if (!isCartAbandonedOver24h(abandonedCartMeta)) return null;
    if (abandonedCartMeta.dismissedSignature === abandonedCartMeta.cartSignature) return null;

    const units = cart.reduce((acc, item) => acc + item.quantity, 0);
    return {
      itemCount: units,
      firstProductName: cart[0]?.product.name || 'منتجاتك المختارة',
      totalFormatted: formatEGP(
        calculateCartFinancials(cart, paymentMethod, storeShipping.shippingFeeEgp).finalTotal
      ),
      durationLabel: formatAbandonedDuration(Date.now() - abandonedCartMeta.lastUpdatedAtMs),
    };
  }, [cart, paymentMethod, storeShipping.shippingFeeEgp, abandonedCartMeta, abandonedCheckTick]);

  const abandonedCartStatusText = useMemo(() => {
    void abandonedCheckTick;
    return formatCartReminderCountdown(abandonedCartMeta);
  }, [abandonedCartMeta, abandonedCheckTick]);

  function handleToggleAbandonedCartReminder(enabled: boolean) {
    setAbandonedCartMeta((prev) => {
      const next: AbandonedCartMeta = {
        cartSignature: prev?.cartSignature ?? buildCartSignature(cart),
        lastUpdatedAtMs: prev?.lastUpdatedAtMs || (cart.length > 0 ? Date.now() : 0),
        lastNotifiedAtMs: prev?.lastNotifiedAtMs ?? 0,
        enabled,
        dismissedSignature: enabled ? undefined : prev?.dismissedSignature,
      };
      saveAbandonedCartMeta(next);
      return next;
    });

    if (enabled && getNotificationPermissionState() === 'default') {
      void requestRestockNotificationPermission().then((res) => {
        setBrowserAlertsEnabled(res.granted);
      });
    }
    if (!enabled) {
      setAbandonedCartToast(null);
    }
  }

  function handleDismissAbandonedCartAlert() {
    setAbandonedCartToast(null);
    setAbandonedCartMeta((prev) => {
      if (!prev) return prev;
      const next: AbandonedCartMeta = {
        ...prev,
        dismissedSignature: prev.cartSignature,
      };
      saveAbandonedCartMeta(next);
      return next;
    });
  }

  async function handleTestAbandonedCartNotification(): Promise<string> {
    if (cart.length === 0) {
      return 'أضف منتجاً واحداً على الأقل للسلة لتجربة إشعار التذكير.';
    }
    const units = cart.reduce((acc, item) => acc + item.quantity, 0);
    const firstProductName = cart[0]?.product.name || 'منتجاتك المختارة';
    const totalFormatted = formatEGP(
      calculateCartFinancials(cart, paymentMethod, storeShipping.shippingFeeEgp).finalTotal
    );

    let perm = getNotificationPermissionState();
    if (perm !== 'granted' && perm !== 'unsupported') {
      const res = await requestRestockNotificationPermission();
      perm = res.permission;
      setBrowserAlertsEnabled(res.granted);
    }

    const alertInfo: AbandonedCartAlertInfo = {
      itemCount: units,
      firstProductName,
      totalFormatted,
      durationLabel: 'بعد 24 ساعة (معاينة)',
    };
    setAbandonedCartToast(alertInfo);

    if (perm === 'granted') {
      const sent = await showAbandonedCartNotification({
        itemCount: units,
        firstProductName,
        totalFormatted,
        durationLabel: 'لأكثر من 24 ساعة',
        isTest: true,
      });
      if (sent) {
        return 'تم إرسال إشعار تذكير السلة التجريبي إلى جهازك الآن بنجاح.';
      }
    }
    return 'تم عرض معاينة تذكير السلة داخل التطبيق — اسمح بإشعارات المتصفح ليصلك أيضاً على شاشة الهاتف.';
  }

  const unreadPromoCount = useMemo(
    () =>
      sanadNotifications.filter((n) => !n.read).length +
      activePromotions.filter((p) => !readPromoIds.includes(p.id)).length +
      orderStatusAlerts.filter((a) => !a.read).length +
      gameyaStatusAlerts.filter((a) => !a.read).length +
      verificationStatusAlerts.filter((a) => !a.read).length +
      (canGameya ? pendingGameyaRequests.length : 0) +
      (canUsersHr ? pendingVerificationRequests.length : 0) +
      (canStoreOps ? pendingOrdersForSupervisor.length : 0) +
      (canStoreOps ? pendingMerchantRequests.length : 0) +
      (canUsersHr ? unreadSupportThreads.length : 0) +
      (isSiteOwner ? escalatedVerificationRequests.length : 0) +
      (welcomeNotification && !welcomeNotification.read ? 1 : 0) +
      (abandonedCartAlert ? 1 : 0),
    [
      sanadNotifications,
      activePromotions,
      readPromoIds,
      orderStatusAlerts,
      gameyaStatusAlerts,
      verificationStatusAlerts,
      canGameya,
      canUsersHr,
      canStoreOps,
      isSiteOwner,
      pendingGameyaRequests.length,
      pendingVerificationRequests.length,
      pendingOrdersForSupervisor.length,
      pendingMerchantRequests.length,
      unreadSupportThreads.length,
      escalatedVerificationRequests.length,
      welcomeNotification,
      abandonedCartAlert,
    ]
  );

  // Auto-activate external mobile/OS notifications by default on entry & first tap
  useEffect(() => {
    if (showSplash) return;
    return setupDefaultMobileNotifications((granted, statusText) => {
      setBrowserAlertsEnabled(granted);
      if (statusText) {
        setBrowserAlertsStatus(statusText);
      }
    });
  }, [showSplash]);

  // Keep installed PWA home screen icon badge + Service Worker closed-app background state synced
  useEffect(() => {
    if (browserAlertsEnabled) {
      syncAppIconBadge(unreadPromoCount);
      void registerBackgroundNotificationSync();
    } else {
      syncAppIconBadge(0);
    }

    const promoPool = [
      ...basePromotions.slice(0, 4).map((p) => ({
        id: p.id,
        discountLabel: p.discountLabel,
        title: p.title,
        message: p.message,
        category: p.category || 'all',
        productId: p.productId || '',
      })),
      ...products
        .filter((p) => p.active && (p.isOnOffer || p.isBestSeller))
        .slice(0, 4)
        .map((p) => ({
          id: `bg-prod-${p.id}`,
          discountLabel: p.isOnOffer ? 'عرض ساخن الآن 🔥' : 'الأكثر طلباً ⭐',
          title: `لا تفوّت عرض «${p.name}»!`,
          message: `متوفر الآن بسعر ${formatEGP(p.basePrice)} في متجر سند — اطلبه الآن مع توصيل سريع وسداد ميسّر.`,
          category: p.category || 'all',
          productId: p.id,
        })),
    ];

    const abandonedPayload =
      cart.length > 0 && abandonedCartMeta && abandonedCartMeta.enabled && abandonedCartMeta.lastUpdatedAtMs > 0
        ? {
            dueAtMs: abandonedCartMeta.lastUpdatedAtMs + 24 * 60 * 60 * 1000,
            itemCount: cart.reduce((acc, item) => acc + item.quantity, 0),
            firstProductName: cart[0]?.product.name || 'منتجك المختار',
            totalFormatted: formatEGP(
              cart.reduce((acc, item) => acc + item.product.basePrice * item.quantity, 0)
            ),
            sent:
              abandonedCartMeta.lastNotifiedAtMs >= abandonedCartMeta.lastUpdatedAtMs &&
              Date.now() - abandonedCartMeta.lastNotifiedAtMs < 24 * 60 * 60 * 1000,
          }
        : null;

    void syncBackgroundNotificationStateToSW({
      autoPromoEnabled: autoPromoState.enabled,
      lastSentAtMs: autoPromoState.lastSentAtMs || Date.now(),
      rotationIndex: autoPromoState.rotationIndex,
      unreadCount: unreadPromoCount,
      prefs: getNotificationPreferences(),
      promoPool,
      abandonedCart: abandonedPayload,
    });
  }, [
    browserAlertsEnabled,
    unreadPromoCount,
    autoPromoState.enabled,
    autoPromoState.lastSentAtMs,
    autoPromoState.rotationIndex,
    basePromotions,
    products,
    cart,
    abandonedCartMeta,
  ]);

  function markPromoRead(promoId: string) {
    setReadPromoIds((prev) => {
      if (prev.includes(promoId)) return prev;
      const next = [...prev, promoId].slice(-100);
      try {
        window.localStorage.setItem('sanad_read_promos', JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
  }

  function handleMarkAllPromosRead() {
    const allIds = activePromotions.map((p) => p.id);
    setReadPromoIds(allIds);
    try {
      window.localStorage.setItem('sanad_read_promos', JSON.stringify(allIds));
    } catch {
      // Ignore storage quota errors
    }

    if (orderStatusAlerts.some((a) => !a.read)) {
      const markedAlerts = orderStatusAlerts.map((a) => ({ ...a, read: true }));
      setOrderStatusAlerts(markedAlerts);
      if (firebaseUser) {
        saveOrderStatusAlerts(firebaseUser.uid, markedAlerts);
      }
    }

    if (gameyaStatusAlerts.some((a) => !a.read)) {
      const markedGameya = gameyaStatusAlerts.map((a) => ({ ...a, read: true }));
      setGameyaStatusAlerts(markedGameya);
      if (firebaseUser) {
        saveGameyaStatusAlerts(firebaseUser.uid, markedGameya);
      }
    }

    if (verificationStatusAlerts.some((a) => !a.read)) {
      const markedVerify = verificationStatusAlerts.map((a) => ({ ...a, read: true }));
      setVerificationStatusAlerts(markedVerify);
      if (firebaseUser) {
        saveVerificationStatusAlerts(firebaseUser.uid, markedVerify);
      }
    }

    if (welcomeNotification && !welcomeNotification.read) {
      const readWelcome: SavedWelcomeNotification = {
        ...welcomeNotification,
        read: true,
        toastShown: true,
      };
      saveWelcomeNotificationRecord(readWelcome);
      setWelcomeNotification(readWelcome);
    }

    handleMarkAllSanadNotificationsRead();
  }

  function handleMarkAllSanadNotificationsRead() {
    const unread = sanadNotifications.filter((n) => !n.read);
    if (unread.length === 0) return;
    void Promise.allSettled(
      unread.map((n) => updateDoc(doc(db, 'sanadNotifications', n.id), { read: true }))
    );
  }

  function handleOpenSanadNotification(notif: SanadNotification) {
    if (!notif.read) {
      void updateDoc(doc(db, 'sanadNotifications', notif.id), { read: true }).catch(() => undefined);
    }
    setPromosOpen(false);
    const tab = (notif.targetTab || '').trim();
    if (notif.targetPage === 'sanad_apartments') {
      const validTabs: SanadApartmentsTab[] = [
        'browse',
        'wanted',
        'add',
        'my_activity',
        'remote_hub',
        'supervisor',
      ];
      if (validTabs.includes(tab as SanadApartmentsTab)) {
        setSanadApartmentsInitialTab(tab as SanadApartmentsTab);
      }
      setActivePage('sanad_apartments');
    } else if (notif.targetPage === 'sanad_home_care') {
      const validTabs: SanadHomeCareTab[] = [
        'request',
        'my_requests',
        'provider_portal',
        'supervisor',
      ];
      if (validTabs.includes(tab as SanadHomeCareTab)) {
        setSanadHomeCareInitialTab(tab as SanadHomeCareTab);
      }
      setActivePage('sanad_home_care');
    } else if (notif.targetPage === 'sanad_cleaning') {
      const validTabs: SanadCleaningTab[] = [
        'book',
        'my_bookings',
        'provider_portal',
        'supervisor',
      ];
      if (validTabs.includes(tab as SanadCleaningTab)) {
        setSanadCleaningInitialTab(tab as SanadCleaningTab);
      }
      setActivePage('sanad_cleaning');
    } else if (notif.targetPage === 'sanad_laundry') {
      const validTabs: SanadLaundryTab[] = ['order', 'my_orders', 'provider_portal', 'supervisor'];
      if (validTabs.includes(tab as SanadLaundryTab)) {
        setSanadLaundryInitialTab(tab as SanadLaundryTab);
      }
      setActivePage('sanad_laundry');
    } else if (notif.targetPage === 'supervisor') {
      if (tab === 'mobile_accessories') {
        setSupervisorInitialTab('mobile_accessories');
      }
      setActivePage('supervisor');
    } else if (notif.targetPage === 'careers') {
      setActivePage('careers');
    } else if (notif.targetPage === 'owner') {
      if (tab === 'careers') {
        setOwnerInitialSection('careers');
      }
      setActivePage('owner');
    } else if (
      notif.targetPage === 'track' ||
      notif.targetPage === 'sanad_car' ||
      notif.targetPage === 'sanad_roadside' ||
      notif.targetPage === 'sanad_craftsman' ||
      notif.targetPage === 'sanad_clinic' ||
      notif.targetPage === 'sanad_water' ||
      notif.targetPage === 'sanad_moving' ||
      notif.targetPage === 'sanad_occasions' ||
      notif.targetPage === 'sanad_delivery'
    ) {
      setActivePage(notif.targetPage);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleGoToVerify() {
    setActivePage('auth');
    window.setTimeout(() => {
      const el = document.getElementById('employee-verification-section');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }, 120);
  }

  function handleOpenVerificationReview() {
    setSupervisorInitialTab('verifications');
    setActivePage('supervisor');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleOpenOwnerEscalations() {
    setActivePage('owner');
    window.setTimeout(() => {
      const el = document.getElementById('owner-escalated-verifications');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }, 120);
  }

  function handleOpenVerificationAlert(alertId?: string) {
    if (alertId) {
      setVerificationStatusAlerts((prev) => {
        const next = prev.map((a) => (a.id === alertId ? { ...a, read: true } : a));
        if (firebaseUser) {
          saveVerificationStatusAlerts(firebaseUser.uid, next);
        }
        return next;
      });
    }
    handleGoToVerify();
  }

  async function handleApproveGameyaRequest(sub: GameyaSubscription) {
    setGameyaApprovalBusyId(sub.id);
    const path = `gameyaSubscriptions/${sub.id}`;
    try {
      await updateDoc(doc(db, 'gameyaSubscriptions', sub.id), {
        status: 'approved',
        updatedAt: serverTimestamp(),
      });
      if (liveGameyaSupervisorToast?.id === sub.id) {
        setLiveGameyaSupervisorToast(null);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    } finally {
      setGameyaApprovalBusyId(null);
    }
  }

  async function handleRejectGameyaRequest(sub: GameyaSubscription) {
    setGameyaApprovalBusyId(sub.id);
    const path = `gameyaSubscriptions/${sub.id}`;
    try {
      await updateDoc(doc(db, 'gameyaSubscriptions', sub.id), {
        status: 'cancelled',
        updatedAt: serverTimestamp(),
      });
      if (liveGameyaSupervisorToast?.id === sub.id) {
        setLiveGameyaSupervisorToast(null);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    } finally {
      setGameyaApprovalBusyId(null);
    }
  }

  function handleOpenGameyaManage() {
    setSupervisorInitialTab('gameya');
    setActivePage('supervisor');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleOpenSupervisorOrders() {
    setSupervisorInitialTab('orders');
    setActivePage('supervisor');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleOpenSupervisorSupport() {
    setSupervisorInitialTab('support');
    setActivePage('supervisor');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleOpenMerchantApprovals() {
    setActivePage('merchant');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleOpenGameyaAlert(alertId?: string) {
    setGameyaStatusAlerts((prev) => {
      const next = prev.map((a) => (!alertId || a.id === alertId ? { ...a, read: true } : a));
      if (firebaseUser) {
        saveGameyaStatusAlerts(firebaseUser.uid, next);
      }
      return next;
    });
    setGameyaInitialTab('my_subscriptions');
    setActivePage('gameya');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleDismissWelcomeNotification() {
    if (welcomeNotification) {
      saveWelcomeNotificationRecord({
        ...welcomeNotification,
        read: true,
        toastShown: true,
      });
    }
    setWelcomeNotification(null);
  }

  function handleOpenOrderTrackingAlert(alertId?: string) {
    setOrderStatusAlerts((prev) => {
      const next = prev.map((a) => (!alertId || a.id === alertId ? { ...a, read: true } : a));
      if (firebaseUser) {
        saveOrderStatusAlerts(firebaseUser.uid, next);
      }
      return next;
    });
    setActivePage('track');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleEnableBrowserAlerts() {
    const result = await requestMobileNotificationPermission(activePromotions[0]);
    setBrowserAlertsEnabled(result.granted);
    setBrowserAlertsStatus(result.statusText);
  }

  async function handleSendTestAlert() {
    const sent = await sendTestMobileOfferNotification(activePromotions[0]);
    if (sent) {
      setBrowserAlertsStatus('تم إرسال إشعار العرض التجريبي إلى شريط إشعارات موبايلك بنجاح.');
    } else {
      setBrowserAlertsStatus(
        'تعذر إظهار إشعار الجهاز الآن — تأكد من فتح تطبيق سند المثبّت والسماح بالإشعارات.'
      );
    }
  }

  function handleSelectPromotion(promo: PromotionNotification) {
    markPromoRead(promo.id);
    setActivePage('store');
    if (promo.productId) {
      const matched = products.find((p) => p.id === promo.productId);
      if (matched) {
        setDetailProduct(matched);
        return;
      }
    }
    setSelectedCategory(promo.category);
    if (promo.category === 'all') {
      window.setTimeout(() => {
        document.getElementById('heading-offers')?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  // Filtered & sorted views (deferred search keeps typing 60fps smooth across 940+ products)
  const deferredSearchQuery = useDeferredValue(searchQuery);
  const normalizedSearch = deferredSearchQuery.trim().toLowerCase();

  const sortProductList = useMemo(() => {
    return (list: Product[], defaultBestSellerSort = false) => {
      const copy = [...list];
      if (sortBy === 'price_asc') {
        return copy.sort((a, b) => a.basePrice - b.basePrice);
      }
      if (sortBy === 'price_desc') {
        return copy.sort((a, b) => b.basePrice - a.basePrice);
      }
      if (sortBy === 'top_rated') {
        return copy.sort((a, b) => {
          const ra = ratingsMap[a.id]?.average ?? 0;
          const rb = ratingsMap[b.id]?.average ?? 0;
          if (rb !== ra) return rb - ra;
          return (ratingsMap[b.id]?.count ?? 0) - (ratingsMap[a.id]?.count ?? 0);
        });
      }
      if (sortBy === 'bestseller' || defaultBestSellerSort) {
        return copy.sort((a, b) => (b.soldCount || 0) - (a.soldCount || 0));
      }
      return copy;
    };
  }, [sortBy, ratingsMap]);

  const matchesPriceBudget = useCallback(
    (product: Product) => {
      if (priceBudget === 'all') return true;
      const finalUnitPrice = calculateFinalUnitPrice(product.basePrice, paymentMethod);
      if (priceBudget === 'under_50') return finalUnitPrice <= 50;
      if (priceBudget === 'under_100') return finalUnitPrice <= 100;
      if (priceBudget === 'under_250') return finalUnitPrice <= 250;
      return finalUnitPrice > 250;
    },
    [priceBudget, paymentMethod]
  );

  const bestSellers = useMemo(() => {
    const filtered = products
      .filter((p) => (onlyOffers ? p.isOnOffer : true))
      .filter(matchesPriceBudget)
      .filter((p) => (normalizedSearch ? matchesProductQuery(p, normalizedSearch) : true));

    if (sortBy === 'default') {
      const ranked = [...filtered].sort((a, b) => {
        const bestDiff = Number(b.isBestSeller) - Number(a.isBestSeller);
        if (bestDiff !== 0) return bestDiff;
        const soldDiff = (b.soldCount || 0) - (a.soldCount || 0);
        if (soldDiff !== 0) return soldDiff;
        const ratingA = ratingsMap[a.id]?.average ?? 0;
        const ratingB = ratingsMap[b.id]?.average ?? 0;
        if (ratingB !== ratingA) return ratingB - ratingA;
        return (ratingsMap[b.id]?.count ?? 0) - (ratingsMap[a.id]?.count ?? 0);
      });

      // Group ranked products by category so every section gets fair representation
      const bucketsByCategory = new Map<string, Product[]>();
      for (const product of ranked) {
        const catKey = product.category || 'other';
        const existing = bucketsByCategory.get(catKey);
        if (existing) {
          existing.push(product);
        } else {
          bucketsByCategory.set(catKey, [product]);
        }
      }

      // Order buckets following store categories order, then any remaining categories
      const orderedCategoryKeys: string[] = [];
      const seenKeys = new Set<string>();
      for (const cat of allCategories) {
        if (bucketsByCategory.has(cat.id) && !seenKeys.has(cat.id)) {
          orderedCategoryKeys.push(cat.id);
          seenKeys.add(cat.id);
        }
      }
      for (const key of bucketsByCategory.keys()) {
        if (!seenKeys.has(key)) {
          orderedCategoryKeys.push(key);
          seenKeys.add(key);
        }
      }

      // Round-robin interleave: #1 top product from every category, then #2 from every category, etc.
      const diversified: Product[] = [];
      let round = 0;
      let addedInRound = true;
      while (addedInRound) {
        addedInRound = false;
        for (const catKey of orderedCategoryKeys) {
          const bucket = bucketsByCategory.get(catKey);
          if (bucket && round < bucket.length) {
            diversified.push(bucket[round]);
            addedInRound = true;
          }
        }
        round += 1;
      }

      return diversified;
    }
    return sortProductList(filtered, true);
  }, [products, allCategories, normalizedSearch, onlyOffers, matchesPriceBudget, sortBy, ratingsMap, sortProductList]);

  const offerProducts = useMemo(() => {
    const filtered = products
      .filter(
        (p) =>
          p.isOnOffer ||
          (typeof p.compareAtBasePrice === 'number' && p.compareAtBasePrice > p.basePrice)
      )
      .filter(matchesPriceBudget)
      .filter((p) => (normalizedSearch ? matchesProductQuery(p, normalizedSearch) : true));

    if (sortBy === 'default') {
      return [...filtered].sort((a, b) => {
        const discA =
          a.compareAtBasePrice && a.compareAtBasePrice > a.basePrice
            ? (a.compareAtBasePrice - a.basePrice) / a.compareAtBasePrice
            : 0;
        const discB =
          b.compareAtBasePrice && b.compareAtBasePrice > b.basePrice
            ? (b.compareAtBasePrice - b.basePrice) / b.compareAtBasePrice
            : 0;
        if (discB !== discA) return discB - discA;
        return (b.soldCount || 0) - (a.soldCount || 0);
      });
    }
    return sortProductList(filtered, false);
  }, [products, normalizedSearch, matchesPriceBudget, sortBy, sortProductList]);

  const selectedMerchantShop = useMemo(() => {
    if (selectedMerchantId === 'all') return null;
    const fromProducts = merchantShops.find((s) => s.id === selectedMerchantId);
    if (fromProducts) return fromProducts;
    const fromPartners = publicPartners.find((p) => p.merchantId === selectedMerchantId);
    if (fromPartners) {
      return { id: fromPartners.merchantId, shopName: fromPartners.name, count: 0 };
    }
    return null;
  }, [selectedMerchantId, merchantShops, publicPartners]);

  const selectedRestaurantProfile = useMemo(
    () =>
      selectedMerchantId === 'all'
        ? null
        : restaurants.find((r) => r.merchantId === selectedMerchantId) ?? null,
    [selectedMerchantId, restaurants]
  );

  const merchantFilteredProducts = useMemo(() => {
    if (selectedMerchantId === 'all') return [];
    return sortProductList(
      products
        .filter((p) => p.merchantId === selectedMerchantId)
        .filter((p) =>
          selectedCategory === 'all'
            ? true
            : selectedCategory === 'groceries'
              ? isGroceryProductCategory(p.category)
              : p.category === selectedCategory
        )
        .filter((p) => (onlyOffers ? p.isOnOffer : true))
        .filter(matchesPriceBudget)
        .filter((p) => (normalizedSearch ? matchesProductQuery(p, normalizedSearch) : true)),
      false
    );
  }, [products, selectedMerchantId, selectedCategory, normalizedSearch, onlyOffers, matchesPriceBudget, sortProductList]);

  const categoryProducts = useMemo(() => {
    if (selectedCategory === 'all') return [];
    const matchGroceries =
      selectedCategory === 'groceries' || isGrocerySubcategory(selectedCategory);
    return sortProductList(
      products
        .filter((p) =>
          matchGroceries ? isGroceryProductCategory(p.category) : p.category === selectedCategory
        )
        .filter((p) => (onlyOffers ? p.isOnOffer : true))
        .filter(matchesPriceBudget)
        .filter((p) => (normalizedSearch ? matchesProductQuery(p, normalizedSearch) : true)),
      false
    );
  }, [products, selectedCategory, normalizedSearch, onlyOffers, matchesPriceBudget, sortProductList]);

  const isGlobalFilterActive =
    selectedCategory === 'all' &&
    selectedMerchantId === 'all' &&
    (normalizedSearch.length > 0 || onlyOffers || priceBudget !== 'all' || sortBy !== 'default');

  const allSearchResults = useMemo(() => {
    if (!isGlobalFilterActive) return [];
    const filtered = products
      .filter((p) => (onlyOffers ? p.isOnOffer : true))
      .filter(matchesPriceBudget)
      .filter((p) => (normalizedSearch ? matchesProductQuery(p, normalizedSearch) : true));
    if (sortBy === 'default') {
      return interleaveProductsRandomly(filtered, homeShuffleSeed + 521);
    }
    return sortProductList(filtered, false);
  }, [products, isGlobalFilterActive, normalizedSearch, onlyOffers, matchesPriceBudget, sortBy, homeShuffleSeed, sortProductList]);

  // Reset pagination whenever filters, shop, or category change
  useEffect(() => {
    setVisibleCount(24);
    setBestSellersLimit(12);
    setOffersLimit(12);
  }, [selectedCategory, selectedMerchantId, normalizedSearch, onlyOffers, priceBudget, sortBy]);

  function handleSelectMerchantShop(merchantId: string) {
    setSelectedMerchantId(merchantId);
    setSelectedCategory('all');
    setActivePage('store');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleSelectRestaurant(restaurant: RestaurantProfile) {
    setSelectedMerchantId(restaurant.merchantId);
    setSelectedCategory('all');
    setActivePage('store');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleSelectOurPartner(partner: PartnerShowcaseItem) {
    setSelectedMerchantId(partner.merchantId);
    setSelectedCategory('all');
    setActivePage('store');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleJoinAsRestaurant() {
    if (!requireLoginForAction('الانضمام كمطعم أو كافيه على منصة سند')) return;
    setMerchantInitialType('restaurant');
    setActivePage('merchant');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const [customizeMealProduct, setCustomizeMealProduct] = useState<Product | null>(null);

  // Close topmost open modal/drawer on Android hardware back button while staying at current scroll position
  useEffect(() => {
    const onHardwareBack = (ev: Event) => {
      if (customizeMealProduct) {
        ev.preventDefault();
        setCustomizeMealProduct(null);
        return;
      }
      if (detailProduct) {
        ev.preventDefault();
        setDetailProduct(null);
        return;
      }
      if (paymentPopupOpen) {
        ev.preventDefault();
        setPaymentPopupOpen(false);
        return;
      }
      if (cartOpen) {
        ev.preventDefault();
        setCartOpen(false);
        return;
      }
      if (categoriesOpen) {
        ev.preventDefault();
        setCategoriesOpen(false);
      }
    };
    window.addEventListener('sanad:hardware-back', onHardwareBack);
    return () => window.removeEventListener('sanad:hardware-back', onHardwareBack);
  }, [customizeMealProduct, detailProduct, paymentPopupOpen, cartOpen, categoriesOpen]);

  const recentlyViewedProducts = useMemo(() => {
    if (recentlyViewedIds.length === 0 || products.length === 0) return [];
    const map = new Map(products.map((p) => [p.id, p]));
    return recentlyViewedIds
      .map((id) => map.get(id))
      .filter((p): p is Product => Boolean(p && p.active));
  }, [recentlyViewedIds, products]);

  const pharmacyProducts = useMemo(
    () => products.filter((p) => p.active && p.category === 'pharmacy'),
    [products]
  );

  function handleOpenProductDetail(product: Product, selectedWeightKg?: number) {
    setDetailProduct(product);
    setDetailWeightKg(selectedWeightKg);
    setRecentlyViewedIds(recordRecentlyViewedProduct(product.id));
  }

  // Cart Handlers
  function handleAddToCart(
    product: Product,
    quantity = 1,
    selectedWeightKg?: number,
    openDrawer = true,
    selectedSize?: MealSizeOption,
    selectedAddons?: MealAddonOption[]
  ) {
    if (!Number.isFinite(product.basePrice) || product.basePrice <= 0) return;
    if (!requireLoginForAction('إضافة المنتجات للسلة وإتمام الطلب')) return;

    // If this meal has configurable sizes or add-ons and none were chosen yet, open the customization modal
    if (
      hasMealCustomizations(product) &&
      selectedSize === undefined &&
      selectedAddons === undefined
    ) {
      setDetailProduct(null);
      setCustomizeMealProduct(product);
      return;
    }

    const weightBased = isWeightBasedProduct(product);
    const resolvedWeight = weightBased
      ? Math.round((selectedWeightKg && selectedWeightKg > 0 ? selectedWeightKg : 1) * 100) / 100
      : undefined;
    const cartKey = buildCustomizedCartKey(product.id, resolvedWeight, selectedSize, selectedAddons);
    const selectedUnitLabel =
      selectedSize?.label ||
      (weightBased && resolvedWeight ? formatWeightLabel(resolvedWeight) : product.unitLabel);

    setCart((prev) => {
      const existing = prev.find((item) => item.cartKey === cartKey);
      if (existing) {
        return prev.map((item) =>
          item.cartKey === cartKey
            ? { ...item, quantity: Math.min(product.stock || 99, item.quantity + quantity) }
            : item
        );
      }
      return [
        ...prev,
        {
          cartKey,
          product,
          quantity,
          weightKg: resolvedWeight,
          selectedUnitLabel,
          selectedSize,
          selectedAddons: selectedAddons && selectedAddons.length > 0 ? selectedAddons : undefined,
        },
      ];
    });
    triggerHaptic('medium');

    // Launch flying product thumbnail toward the visible Cart button + bounce Cart button + show toast
    const triggerCartAnimation = () => {
      const reducedMotion =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

      setLastAddedQty(quantity);

      if (!reducedMotion && typeof document !== 'undefined') {
        const mobileBtn = document.querySelector<HTMLElement>('[data-cart-target="mobile"]');
        const headerBtn = document.querySelector<HTMLElement>('[data-cart-target="header"]');
        const mobileRect = mobileBtn?.getBoundingClientRect();
        const headerRect = headerBtn?.getBoundingClientRect();
        const targetRect =
          mobileRect && mobileRect.width > 0 && mobileRect.height > 0
            ? mobileRect
            : headerRect && headerRect.width > 0 && headerRect.height > 0
              ? headerRect
              : null;

        if (targetRect) {
          const flyId = ++flyIdCounterRef.current;
          const startX = lastPointerRef.current?.x ?? window.innerWidth / 2;
          const startY = lastPointerRef.current?.y ?? window.innerHeight / 2;
          const endX = targetRect.left + targetRect.width / 2;
          const endY = targetRect.top + targetRect.height / 2;

          setFlyingCartItems((prev) => [
            ...prev.slice(-4),
            {
              id: flyId,
              imageUrl: product.imageUrl || '',
              productName: product.name,
              qty: quantity,
              startX,
              startY,
              endX,
              endY,
            },
          ]);

          window.setTimeout(() => {
            setFlyingCartItems((prev) => prev.filter((item) => item.id !== flyId));
          }, 560);
        }
      }

      // Trigger cart button spring bounce + floating +N right as thumbnail arrives
      window.setTimeout(
        () => {
          setCartPulseTick((t) => t + 1);
        },
        reducedMotion ? 0 : 220
      );

      // Show non-blocking confirmation toast when Cart Drawer isn't immediately opened
      if (!openDrawer) {
        const toastId = ++flyIdCounterRef.current;
        setAddedCartToast({
          id: toastId,
          productName: product.name,
          imageUrl: product.imageUrl || '',
          qty: quantity,
          unitLabel: selectedUnitLabel,
        });
        if (cartToastTimerRef.current) {
          window.clearTimeout(cartToastTimerRef.current);
        }
        cartToastTimerRef.current = window.setTimeout(() => {
          setAddedCartToast((curr) => (curr?.id === toastId ? null : curr));
        }, 3200);
      }
    };

    triggerCartAnimation();

    if (openDrawer) {
      setCartOpen(true);
    }
  }

  function handleUpdateCartQty(cartKey: string, qty: number) {
    if (qty <= 0) {
      setCart((prev) => prev.filter((item) => item.cartKey !== cartKey));
      return;
    }
    setCart((prev) =>
      prev.map((item) => (item.cartKey === cartKey ? { ...item, quantity: qty } : item))
    );
  }

  function handleRemoveFromCart(cartKey: string) {
    setCart((prev) => prev.filter((item) => item.cartKey !== cartKey));
  }

  function handleChangeCartItemWeight(cartKey: string, newWeightKg: number) {
    const cleanWeight = Math.round(Math.max(0.25, newWeightKg) * 100) / 100;
    setCart((prev) => {
      const target = prev.find((item) => item.cartKey === cartKey);
      if (!target) return prev;

      const newCartKey = `${target.product.id}__${cleanWeight}`;
      if (newCartKey === cartKey) return prev;

      const newLabel = formatWeightLabel(cleanWeight);
      const duplicate = prev.find((item) => item.cartKey === newCartKey);

      if (duplicate) {
        return prev
          .filter((item) => item.cartKey !== cartKey)
          .map((item) =>
            item.cartKey === newCartKey
              ? {
                  ...item,
                  quantity: Math.min(
                    target.product.stock || 99,
                    item.quantity + target.quantity
                  ),
                }
              : item
          );
      }

      return prev.map((item) =>
        item.cartKey === cartKey
          ? {
              ...item,
              cartKey: newCartKey,
              weightKg: cleanWeight,
              selectedUnitLabel: newLabel,
            }
          : item
      );
    });
  }

  function handleAddAllWishlistToCart(itemsToAdd: Product[]) {
    if (!requireLoginForAction('إضافة المنتجات للسلة وإتمام الطلب')) return;
    if (itemsToAdd.length === 0) return;
    setCart((prev) => {
      const next = [...prev];
      for (const product of itemsToAdd) {
        if (product.stock <= 0) continue;
        const weightBased = isWeightBasedProduct(product);
        const resolvedWeight = weightBased ? 1 : undefined;
        const cartKey = weightBased ? `${product.id}__1` : product.id;
        const selectedUnitLabel = weightBased ? formatWeightLabel(1) : product.unitLabel;
        const idx = next.findIndex((item) => item.cartKey === cartKey);
        if (idx >= 0) {
          next[idx] = {
            ...next[idx],
            quantity: Math.min(product.stock || 99, next[idx].quantity + 1),
          };
        } else {
          next.push({
            cartKey,
            product,
            quantity: 1,
            weightKg: resolvedWeight,
            selectedUnitLabel,
          });
        }
      }
      return next;
    });
    setCartOpen(true);
  }

  function inferWeightFromOrderItem(
    product: Product,
    orderBasePrice: number,
    unitLabel: string
  ): number {
    if (unitLabel.includes('ربع كيلو') || unitLabel.includes('250')) return 0.25;
    if (unitLabel.includes('نصف كيلو') || unitLabel.includes('نص كيلو') || unitLabel.includes('500'))
      return 0.5;
    if (unitLabel.includes('750')) return 0.75;
    if (unitLabel.includes('2 كيلو')) return 2;
    if (product.basePrice > 0 && orderBasePrice > 0) {
      const ratio = Math.round((orderBasePrice / product.basePrice) * 4) / 4;
      if (ratio >= 0.25 && ratio <= 10) return ratio;
    }
    return 1;
  }

  function handleReorderOrder(order: Order) {
    const productMap = new Map(products.map((p) => [p.id, p]));
    let addedAny = false;

    setCart((prev) => {
      const next = [...prev];
      for (const orderItem of order.items) {
        const product = productMap.get(orderItem.productId);
        if (!product || product.stock <= 0) continue;

        const weightBased = isWeightBasedProduct(product);
        const resolvedWeight = weightBased
          ? inferWeightFromOrderItem(product, orderItem.basePrice, orderItem.unitLabel || '')
          : undefined;
        const cartKey = weightBased ? `${product.id}__${resolvedWeight}` : product.id;
        const selectedUnitLabel =
          weightBased && resolvedWeight ? formatWeightLabel(resolvedWeight) : product.unitLabel;
        const qtyToAdd = Math.max(1, Math.min(product.stock || 99, orderItem.quantity));

        const idx = next.findIndex((item) => item.cartKey === cartKey);
        if (idx >= 0) {
          next[idx] = {
            ...next[idx],
            quantity: Math.min(product.stock || 99, next[idx].quantity + qtyToAdd),
          };
        } else {
          next.push({
            cartKey,
            product,
            quantity: qtyToAdd,
            weightKg: resolvedWeight,
            selectedUnitLabel,
          });
        }
        addedAny = true;
      }
      return next;
    });

    if (addedAny) {
      setPaymentMethod(hasCompanyAffiliation ? order.paymentMethod : 'cod');
      setCartOpen(true);
    }
  }

  function handleTransferGroupOrderToCart(
    group: GroupOrder,
    items: GroupOrderItem[],
    matchedProductsMap: Map<string, Product>
  ) {
    if (items.length === 0) return;

    setCart((prev) => {
      const next = [...prev];
      for (const item of items) {
        const matched = matchedProductsMap.get(item.productId);
        const productSnapshot: Product = matched ?? {
          id: item.productId,
          name: item.productName,
          category: 'restaurants_cafes',
          basePrice: item.unitPrice,
          stock: 99,
          unitLabel: item.unitLabel || 'قطعة',
          imageUrl: item.imageUrl || '/src/assets/images/cat_restaurants_cafes_1795184669133.jpg',
          description: `صنف ضمن الطلب الجماعي (${group.title})`,
          active: true,
          isBestSeller: false,
          isOnOffer: false,
          soldCount: 0,
          merchantId: item.merchantId || group.merchantId || undefined,
          merchantShopName: item.merchantName || group.merchantName || undefined,
        };
        const cartKey = `grp_${group.code}_${item.id}`;
        const labelParts = [`زميل: ${item.memberName}`];
        if (item.note) labelParts.push(item.note);
        const selectedUnitLabel = labelParts.join(' · ').slice(0, 40);
        const idx = next.findIndex((c) => c.cartKey === cartKey);
        if (idx >= 0) {
          next[idx] = {
            ...next[idx],
            quantity: Math.max(1, item.quantity),
            selectedUnitLabel,
          };
        } else {
          next.push({
            cartKey,
            product: productSnapshot,
            quantity: Math.max(1, item.quantity),
            selectedUnitLabel,
          });
        }
      }
      return next;
    });

    setActivePage('store');
    setCartOpen(true);
    triggerHaptic('success');
  }

  function handleApplyRecurringList(list: RecurringShoppingList): {
    addedCount: number;
    skippedCount: number;
  } {
    const productMap = new Map(products.map((p) => [p.id, p]));
    let addedCount = 0;
    let skippedCount = 0;

    setCart((prev) => {
      const next = [...prev];
      for (const savedItem of list.items) {
        const product = productMap.get(savedItem.productId);
        if (!product || product.stock <= 0) {
          skippedCount += 1;
          continue;
        }

        const weightBased = isWeightBasedProduct(product);
        const resolvedWeight = weightBased ? savedItem.weightKg ?? 1 : undefined;
        const cartKey = weightBased ? `${product.id}__${resolvedWeight}` : product.id;
        const selectedUnitLabel =
          weightBased && resolvedWeight ? formatWeightLabel(resolvedWeight) : product.unitLabel;
        const qtyToAdd = Math.max(1, Math.min(product.stock || 99, savedItem.quantity || 1));

        const idx = next.findIndex((item) => item.cartKey === cartKey);
        if (idx >= 0) {
          next[idx] = {
            ...next[idx],
            quantity: Math.min(product.stock || 99, next[idx].quantity + qtyToAdd),
          };
        } else {
          next.push({
            cartKey,
            product,
            quantity: qtyToAdd,
            weightKg: resolvedWeight,
            selectedUnitLabel,
          });
        }
        addedCount += 1;
      }
      return next;
    });

    return { addedCount, skippedCount };
  }

  async function handleToggleWishlist(product: Product) {
    if (!requireLoginForAction('حفظ المنتجات في قائمة المفضلة')) return;
    if (!VALID_ID_REGEX.test(product.id)) return;
    triggerHaptic('light');

    if (firebaseUser && isVerifiedCustomer) {
      const itemId = `${firebaseUser.uid}__${product.id}`;
      const path = `wishlistItems/${itemId}`;
      const isSaved = wishlistIdSet.has(product.id);
      try {
        if (isSaved) {
          await deleteDoc(doc(db, 'wishlistItems', itemId));
        } else {
          await setDoc(doc(db, 'wishlistItems', itemId), {
            userId: firebaseUser.uid,
            productId: product.id,
            createdAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(
          err,
          isSaved ? OperationType.DELETE : OperationType.CREATE,
          path
        );
      }
      return;
    }

    // Guest localStorage persistence
    setGuestWishlistIds((prev) => {
      const exists = prev.includes(product.id);
      const next = exists
        ? prev.filter((id) => id !== product.id)
        : [product.id, ...prev].slice(0, 100);
      try {
        window.localStorage.setItem(GUEST_WISHLIST_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
  }

  // Ref-backed stable callbacks so memoized ProductCard items never re-render from unrelated App updates
  const productCardHandlersRef = useRef({
    openDetail: handleOpenProductDetail,
    quickAdd: (p: Product, w?: number) => handleAddToCart(p, 1, w, false),
    toggleWishlist: handleToggleWishlist,
    selectMerchant: handleSelectMerchantShop,
  });
  productCardHandlersRef.current = {
    openDetail: handleOpenProductDetail,
    quickAdd: (p: Product, w?: number) => handleAddToCart(p, 1, w, false),
    toggleWishlist: handleToggleWishlist,
    selectMerchant: handleSelectMerchantShop,
  };

  const stableOpenProductDetail = useCallback(
    (product: Product, selectedWeightKg?: number) =>
      productCardHandlersRef.current.openDetail(product, selectedWeightKg),
    []
  );
  const stableQuickAddToCart = useCallback(
    (product: Product, selectedWeightKg?: number) =>
      productCardHandlersRef.current.quickAdd(product, selectedWeightKg),
    []
  );
  const stableToggleWishlist = useCallback(
    (product: Product) => {
      void productCardHandlersRef.current.toggleWishlist(product);
    },
    []
  );
  const stableSelectMerchantShop = useCallback(
    (merchantId: string) => productCardHandlersRef.current.selectMerchant(merchantId),
    []
  );

  async function handleClearWishlist() {
    if (firebaseUser && isVerifiedCustomer) {
      const idsToDelete = [...firestoreWishlistIds];
      try {
        await Promise.all(
          idsToDelete.map((productId) =>
            deleteDoc(doc(db, 'wishlistItems', `${firebaseUser.uid}__${productId}`))
          )
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, 'wishlistItems');
      }
      return;
    }

    setGuestWishlistIds([]);
    try {
      window.localStorage.removeItem(GUEST_WISHLIST_KEY);
    } catch {
      // Ignore storage removal errors
    }
  }

  const totalCartUnits = cart.reduce((acc, item) => acc + item.quantity, 0);
  const liveCartFinancials = useMemo(
    () => calculateCartFinancials(cart, paymentMethod, storeShipping.shippingFeeEgp),
    [cart, paymentMethod, storeShipping.shippingFeeEgp]
  );
  const showMobileCartBar = !!firebaseUser && cart.length > 0 && !cartOpen && activePage === 'store';

  const unreadClinicCount =
    pendingDoctorClinicBookings.length +
    unreadPatientClinicConfirmations.length +
    unreadClinicChatsAsPatient +
    unreadClinicChatsAsDoctor;

  // Single-slot floating toast priority queue — ensures at most ONE floating toast is ever visible at a time
  const activeToastSlot = useMemo(() => {
    if (liveSecurityLoginToast) return 'security_login' as const;
    if (addedCartToast) return 'cart_added' as const;
    if (isSiteOwner && liveUserSuspensionOwnerToast) return 'user_suspension_owner' as const;
    if (liveDoctorClinicBookingToast) return 'clinic_booking_doctor' as const;
    if (livePatientClinicConfirmedToast) return 'clinic_booking_patient' as const;
    if (myCourier?.active && liveCourierErrandToast) return 'courier_errand' as const;
    if (myCourier?.active && liveCourierOrderToast) return 'courier_order' as const;
    if (myMerchant?.status === 'approved' && liveMerchantOrderToast) return 'merchant_order' as const;
    if (canWater && liveWaterSupervisorToast) return 'water_sup' as const;
    if (canCarSales && liveCarSaleSupervisorToast) return 'car_sale_sup' as const;
    if (canApartments && liveApartmentSupervisorToast) return 'apartments_sup' as const;
    if (canHomeCare && liveHomeCareSupToast) return 'home_care_sup' as const;
    if (canCleaning && liveCleaningSupToast) return 'cleaning_sup' as const;
    if (canLaundry && liveLaundrySupToast) return 'laundry_sup' as const;
    if (canMobileAccessories && liveMobileAccSupToast) return 'mobile_acc_sup' as const;
    if (isApprovedActiveWaterDriver && liveWaterDriverToast) return 'water_driver' as const;
    if (canErrands && liveErrandSupervisorToast) return 'errand_sup' as const;
    if (canRoadside && liveRoadsideRequestSupervisorToast) return 'roadside_request_sup' as const;
    if (canRoadside && liveRoadsideProviderSupervisorToast) return 'roadside_provider_sup' as const;
    if (canCraftsman && liveCraftsmanRequestSupervisorToast) return 'craftsman_request_sup' as const;
    if (canCraftsman && liveCraftsmanProviderSupervisorToast) return 'craftsman_provider_sup' as const;
    if (canCar && liveCarIntercitySupervisorToast) return 'car_intercity_sup' as const;
    if (canCar && liveCarDriverSupervisorToast) return 'car_driver_sup' as const;
    if (canStoreOps && liveNewOrderSupervisorToast) return 'new_order_sup' as const;
    if (isSiteOwner && liveEscalatedOwnerToast) return 'escalated_ver_owner' as const;
    if (canUsersHr && liveVerificationSupervisorToast) return 'ver_sup' as const;
    if (canClinic && liveClinicDoctorSupervisorToast) return 'clinic_doctor_sup' as const;
    if (canGameya && liveGameyaSupervisorToast) return 'gameya_sup' as const;
    if (canStoreOps && liveMerchantSupervisorToast) return 'merchant_sup' as const;
    if (canUsersHr && liveSupportSupervisorToast) return 'support_sup' as const;
    if (liveWaterProximityToast) return 'water_proximity' as const;
    if (liveWaterCustomerToast) return 'water_customer' as const;
    if (liveCustomerRoadsideToast) return 'roadside_customer' as const;
    if (liveCustomerCraftsmanToast) return 'craftsman_customer' as const;
    if (liveCustomerIntercityToast) return 'car_intercity_customer' as const;
    if (liveCustomerErrandToast) return 'errand_customer' as const;
    if (liveLostFoundToast) return 'lost_found_claim' as const;
    if (liveApartmentRenterToast) return 'apartments_renter' as const;
    if (liveHomeCareCustomerToast) return 'home_care_customer' as const;
    if (liveCleaningCustomerToast) return 'cleaning_customer' as const;
    if (liveLaundryCustomerToast) return 'laundry_customer' as const;
    if (liveOrderStatusToast) return 'order_status' as const;
    if (liveVerificationCustomerToast) return 'ver_customer' as const;
    if (liveGameyaCustomerToast) return 'gameya_customer' as const;
    if (dueRestockToast) return 'restock' as const;
    if (abandonedCartToast && !cartOpen) return 'abandoned_cart' as const;
    if (liveToastPromo) return 'promo' as const;
    if (welcomeToast) return 'welcome' as const;
    return null;
  }, [
    liveSecurityLoginToast,
    addedCartToast,
    isSiteOwner,
    liveUserSuspensionOwnerToast,
    liveDoctorClinicBookingToast,
    livePatientClinicConfirmedToast,
    myCourier?.active,
    liveCourierErrandToast,
    liveCourierOrderToast,
    myMerchant?.status,
    liveMerchantOrderToast,
    canWater,
    canCarSales,
    canApartments,
    canHomeCare,
    canCleaning,
    canLaundry,
    canMobileAccessories,
    canErrands,
    canRoadside,
    canCraftsman,
    canCar,
    canStoreOps,
    canUsersHr,
    canClinic,
    canGameya,
    liveWaterSupervisorToast,
    liveCarSaleSupervisorToast,
    liveApartmentSupervisorToast,
    liveHomeCareSupToast,
    liveCleaningSupToast,
    liveLaundrySupToast,
    liveMobileAccSupToast,
    isApprovedActiveWaterDriver,
    liveWaterDriverToast,
    liveWaterProximityToast,
    liveWaterCustomerToast,
    liveErrandSupervisorToast,
    liveRoadsideRequestSupervisorToast,
    liveRoadsideProviderSupervisorToast,
    liveCraftsmanRequestSupervisorToast,
    liveCraftsmanProviderSupervisorToast,
    liveCarIntercitySupervisorToast,
    liveCarDriverSupervisorToast,
    liveNewOrderSupervisorToast,
    liveEscalatedOwnerToast,
    liveVerificationSupervisorToast,
    liveClinicDoctorSupervisorToast,
    liveGameyaSupervisorToast,
    liveMerchantSupervisorToast,
    liveSupportSupervisorToast,
    liveCustomerRoadsideToast,
    liveCustomerCraftsmanToast,
    liveCustomerIntercityToast,
    liveCustomerErrandToast,
    liveLostFoundToast,
    liveApartmentRenterToast,
    liveHomeCareCustomerToast,
    liveCleaningCustomerToast,
    liveLaundryCustomerToast,
    liveOrderStatusToast,
    liveVerificationCustomerToast,
    liveGameyaCustomerToast,
    dueRestockToast,
    abandonedCartToast,
    cartOpen,
    liveToastPromo,
    welcomeToast,
  ]);

  const waitingForAuthRestore = !authReady;
  const showLoginGate =
    authReady && !guestBrowsing && (!loginGatePassed || !firebaseUser || biometricLocked);

  if (showSplash || waitingForAuthRestore || showLoginGate) {
    return (
      <div dir={dir} className="min-h-[100dvh] w-full overflow-x-clip bg-[#F4F5F6] text-[#13202C]">
        <AnimatePresence>
          {showSplash && (
            <SplashIntro
              onComplete={() => {
                try {
                  window.sessionStorage.setItem(SPLASH_SEEN_SESSION_KEY, '1');
                } catch {
                  // Ignore storage errors
                }
                setShowSplash(false);
              }}
            />
          )}
        </AnimatePresence>

        {!showSplash && waitingForAuthRestore && (
          <div className="min-h-[100dvh] flex flex-col items-center justify-center gap-4 px-4 text-center">
            <div className="w-44 h-24 px-4 py-2.5 rounded-2xl bg-white sanad-light-surface border border-slate-200/80 shadow-xs flex items-center justify-center">
              <img
                src={SANAD_LOGO_URL}
                alt="شعار سند"
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain object-center"
              />
            </div>
            <div className="w-9 h-9 rounded-full border-2 border-slate-200 border-t-[#C86D24] animate-spin" />
            <p className="text-xs font-semibold text-slate-600">
              جاري استعادة صفحتك وجلستك المحفوظة...
            </p>
          </div>
        )}

        {!showSplash && !waitingForAuthRestore && showLoginGate && activePage === 'privacy' && (
          <div className="px-4 py-6">
            <Suspense fallback={<PageSuspenseFallback />}>
              <PrivacyPolicyView
                onBack={handleBackHome}
                userSignedIn={!!firebaseUser}
              />
            </Suspense>
          </div>
        )}

        {!showSplash && !waitingForAuthRestore && showLoginGate && activePage === 'return_policy' && (
          <div className="px-4 py-6">
            <Suspense fallback={<PageSuspenseFallback />}>
              <ReturnPolicyView
                onBack={handleBackHome}
                userSignedIn={!!firebaseUser}
              />
            </Suspense>
          </div>
        )}

        {!showSplash && !waitingForAuthRestore && showLoginGate && activePage === 'important_numbers' && (
          <div className="px-4 py-6">
            <Suspense fallback={<PageSuspenseFallback />}>
              <ImportantNumbersView onBack={handleBackHome} />
            </Suspense>
          </div>
        )}

        {!showSplash &&
          !waitingForAuthRestore &&
          showLoginGate &&
          activePage !== 'privacy' &&
          activePage !== 'return_policy' &&
          activePage !== 'important_numbers' && (
          <Suspense fallback={<PageSuspenseFallback />}>
            <LoginGateView
              authReady={authReady}
              profileLoaded={profileLoaded}
              userUid={firebaseUser?.uid ?? null}
              userEmail={firebaseUser?.email ?? null}
              userPhone={firebaseUser?.phoneNumber ?? null}
              userEmailVerified={!!firebaseUser?.emailVerified}
              userDisplayName={firebaseUser?.displayName ?? null}
              userProfile={userProfile}
              isSupervisor={isSupervisor}
              isSiteOwner={isSiteOwner}
              biometricLocked={biometricLocked}
              onBiometricUnlocked={() => {
                setBiometricSessionUnlocked(true);
                setBiometricLocked(false);
                setSavedEnteredSession(true);
                setLoginGatePassed(true);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onEnterSite={() => {
                setSavedEnteredSession(true);
                setBiometricSessionUnlocked(true);
                setLoginGatePassed(true);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onBrowseAsGuest={enterGuestMode}
              onOpenPrivacy={() => {
                setActivePage('privacy');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          </Suspense>
        )}
        <OfflineIndicator />
      </div>
    );
  }

  return (
    <div dir={dir} className="min-h-screen w-full overflow-x-clip bg-[#F7F8FA] text-[#13202C] flex flex-col">
      {/* Animated Post-Entry Family Welcome Banner with Top Close Button */}
      {showWelcomeFamilyBanner && (
        <Suspense fallback={null}>
          <WelcomeFamilyBannerModal
            open={showWelcomeFamilyBanner}
            onClose={handleCloseWelcomeFamilyBanner}
          />
        </Suspense>
      )}

      {/* Google Maps Platform Quota Exceeded Top Banner */}
      <GmpQuotaBanner exceeded={gmpQuotaExceeded} />

      {/* Top Navigation Bar + Top Popup Categories Menu */}
      <StoreHeader
        activePage={activePage}
        onNavigate={handleAppNavigate}
        categories={activeCategories}
        selectedCategory={selectedCategory}
        onSelectCategory={(cat) => {
          setSelectedMerchantId('all');
          setSelectedCategory(cat);
        }}
        categoriesOpen={categoriesOpen}
        onToggleCategories={setCategoriesOpen}
        cartCount={firebaseUser ? totalCartUnits : 0}
        cartPulseTick={cartPulseTick}
        lastAddedQty={lastAddedQty}
        onOpenCart={handleOpenCartDrawer}
        wishlistCount={firebaseUser ? wishlistProducts.length : 0}
        unreadPromoCount={unreadPromoCount}
        onOpenPromotions={() => setPromosOpen(true)}
        onOpenOwnerPromotions={() => setOwnerPromotionsOpen(true)}
        onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
        userSignedIn={!!firebaseUser}
        userProfile={userProfile}
        userDisplayName={firebaseUser?.displayName ?? null}
        isSupervisor={isSupervisor}
        isSiteOwner={isSiteOwner}
        isCeo={isCeo}
        isCfo={isCfo}
        isInternalHr={isInternalHr}
        isCustomerService={isCustomerService}
        canAccessCustomerService={canAccessCustomerService}
        isApprovedMerchant={myMerchant?.status === 'approved'}
        isCourier={Boolean(myCourier?.active)}
        isHrRep={Boolean(myHrRep?.active)}
        unreadMerchantOrdersCount={unreadMerchantOrdersCount}
        unreadCourierOrdersCount={unreadCourierOrdersCount}
        pendingMerchantsCount={pendingMerchantsCount}
        pendingCouriersCount={pendingCouriersCount}
        unreadClinicCount={unreadClinicCount}
        pendingWaterRequestsCount={pendingWaterRequestsCount}
        pendingCarSalesCount={pendingCarSalesCount}
        unreadLostFoundCount={unreadLostFoundCount}
        pendingApartmentsCount={pendingApartmentsCount}
        pendingHomeCareCount={pendingHomeCareCount}
        pendingCleaningCount={pendingCleaningCount}
        pendingLaundryCount={pendingLaundryCount}
        onOpenWaterDriverPortal={() => {
          setSanadWaterInitialTab('driver_portal');
          setActivePage('sanad_water');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onOpenLaundryProviderPortal={() => {
          setSanadLaundryInitialTab('provider_portal');
          setActivePage('sanad_laundry');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        darkMode={darkMode}
        onToggleDarkMode={handleToggleDarkMode}
        onSignOut={handleGlobalSignOut}
      />

      {/* Suspended Staff Notice Banner */}
      {isStaffSuspended && mySupervisorDoc && (
        <div className="max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 pt-3">
          <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-rose-900">
            <div className="font-bold">
              تنبيه إداري: تم إيقاف صلاحياتك الإدارية مؤقتاً —{' '}
              {mySupervisorDoc.suspensionReason || 'يرجى التواصل مع المشرف العام أو إدارة سند.'}
            </div>
          </div>
        </div>
      )}

      {/* Guest Mode, Owner Pending Suspensions, and Restricted Account Top Notices */}
      <AppStatusBanners
        guestBrowsing={guestBrowsing}
        userSignedIn={!!firebaseUser}
        isSiteOwner={canAccessOwnerOps}
        activePage={activePage}
        pendingSuspensionsCount={pendingUserSuspensionsForOwner.length}
        userProfile={userProfile}
        onOpenLoginFromGuest={openLoginFromGuest}
        onOpenSupervisorUsers={() => {
          setSupervisorInitialTab('users');
          setActivePage('supervisor');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onOpenContact={() => setActivePage('contact')}
      />

      {paymobCallbackBanner && (
        <div className="max-w-[1440px] w-full mx-auto px-4 pt-3">
          <div
            className={`rounded-xl border px-4 py-3 flex items-start justify-between gap-3 text-xs ${
              paymobCallbackBanner.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                : 'bg-rose-50 border-rose-200 text-rose-950'
            }`}
          >
            <div className="flex items-start gap-2.5">
              {paymobCallbackBanner.type === 'success' ? (
                <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
              ) : (
                <CreditCard className="w-4 h-4 text-rose-700 shrink-0 mt-0.5" />
              )}
              <div>
                <div className="font-bold">{paymobCallbackBanner.title}</div>
                <p className="mt-0.5 opacity-90 leading-relaxed">{paymobCallbackBanner.details}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setPaymobCallbackBanner(null)}
              aria-label="إغلاق إشعار الدفع"
              className="p-1 rounded-lg hover:bg-black/5 cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Main Workspace Frame: Right Sidebar (من نحن / تواصل معنا / الأمان والخصوصية) + Content Area */}
      <div className="max-w-[1440px] w-full mx-auto flex-1 flex items-start">
        <SidebarPanel
          mobileOpen={mobileSidebarOpen}
          onCloseMobile={() => setMobileSidebarOpen(false)}
          userUid={firebaseUser?.uid ?? null}
          userEmail={firebaseUser?.email ?? null}
          userDisplayName={firebaseUser?.displayName ?? null}
          userProfile={userProfile}
          isSupervisor={isSupervisor}
          isSiteOwner={isSiteOwner}
          isCeo={isCeo}
          isCfo={isCfo}
          isInternalHr={isInternalHr}
          isCustomerService={isCustomerService}
          canAccessCustomerService={canAccessCustomerService}
          isApprovedMerchant={myMerchant?.status === 'approved'}
          isCourier={Boolean(myCourier?.active)}
          isHrRep={Boolean(myHrRep?.active)}
          unreadMerchantOrdersCount={unreadMerchantOrdersCount}
          unreadCourierOrdersCount={unreadCourierOrdersCount}
          activePage={activePage}
          onNavigate={handleAppNavigate}
          onRequestAuth={() => {
            if (!firebaseUser) {
              requireLoginForAction('التواصل مع خدمة العملاء');
            } else {
              setActivePage('auth');
            }
          }}
          onSignOut={handleGlobalSignOut}
          wishlistCount={firebaseUser ? wishlistProducts.length : 0}
          pendingGameyaCount={pendingGameyaRequests.length}
          pendingCouriersCount={pendingCouriersCount}
          unreadClinicCount={unreadClinicCount}
          pendingWaterRequestsCount={pendingWaterRequestsCount}
          pendingCarSalesCount={pendingCarSalesCount}
          unreadLostFoundCount={unreadLostFoundCount}
          pendingApartmentsCount={pendingApartmentsCount}
          pendingHomeCareCount={pendingHomeCareCount}
          pendingCleaningCount={pendingCleaningCount}
          pendingLaundryCount={pendingLaundryCount}
          onOpenWaterDriverPortal={() => {
            setSanadWaterInitialTab('driver_portal');
            setActivePage('sanad_water');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onOpenLaundryProviderPortal={() => {
            setSanadLaundryInitialTab('provider_portal');
            setActivePage('sanad_laundry');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onOpenCareersService={() => {
            setCareersInitialTrack('service_field');
            setActivePage('careers');
          }}
          onOpenCareersAdmin={() => {
            setCareersInitialTrack('administrative');
            setActivePage('careers');
          }}
          loyaltyPoints={firebaseUser ? loyaltySummary.availablePoints : 0}
          partners={allOurPartners}
          onSelectPartner={handleSelectOurPartner}
        />

        <main
          className={`flex-1 min-w-0 px-3 sm:px-6 lg:px-8 ${
            activePage === 'store'
              ? 'py-2.5 sm:py-4 space-y-3 sm:space-y-4'
              : 'py-5 sm:py-6 space-y-6'
          } ${showMobileCartBar ? 'pb-44 md:pb-8' : 'pb-28 md:pb-8'}`}
        >
          {/* STOREFRONT PAGE */}
          {activePage === 'store' && (
            <>
              {/* 1. Compact Search, Payment & On-Demand Filter Bar */}
              <section
                id="store-payment-toolbar"
                aria-label="البحث واختيار طريقة السداد والفلترة"
                className="bg-white border border-slate-200 rounded-xl p-2 sm:p-2.5 scroll-mt-20"
              >
                <div className="flex flex-nowrap items-center gap-1.5 sm:gap-2">
                  <SearchAutocompleteInput
                    value={searchQuery}
                    onChange={setSearchQuery}
                    products={products}
                    categories={activeCategories}
                    paymentMethod={paymentMethod}
                    onSelectProduct={(product) => handleOpenProductDetail(product)}
                    onQuickAddProduct={(product) =>
                      handleAddToCart(
                        product,
                        1,
                        isWeightBasedProduct(product) ? 1 : undefined
                      )
                    }
                    onSelectCategory={(catId) => {
                      setSelectedMerchantId('all');
                      setSelectedCategory(catId);
                    }}
                    onOpenBarcodeScanner={() => setBarcodeScannerOpen(true)}
                    onVoiceBudgetDetected={(detected) => setPriceBudget(detected)}
                  />

                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      setPaymentPopupOpen(true);
                    }}
                    aria-haspopup="dialog"
                    aria-expanded={paymentPopupOpen}
                    title={`طريقة السداد: ${PAYMENT_METHOD_LABELS[paymentMethod].label}`}
                    className="inline-flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-2 text-[11px] sm:text-xs font-bold rounded-lg bg-[#13202C] text-white hover:bg-[#1E3346] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <CreditCard className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                    <span className="sm:hidden">
                      {paymentMethod === 'cod'
                        ? 'كاش'
                        : paymentMethod === 'instapay_wallet'
                          ? 'إنستا باي'
                          : paymentMethod === 'visa'
                            ? 'فيزا'
                            : paymentMethod === 'salary'
                              ? 'مرتب'
                              : '3 شهور'}
                    </span>
                    <span className="hidden sm:inline">
                      {PAYMENT_METHOD_LABELS[paymentMethod].label}
                    </span>
                    <ChevronDown className="w-3.5 h-3.5 opacity-80 shrink-0" />
                  </button>

                  {(() => {
                    const activeFiltersCount =
                      (sortBy !== 'default' ? 1 : 0) +
                      (onlyOffers ? 1 : 0) +
                      (priceBudget !== 'all' ? 1 : 0) +
                      (selectedCategory !== 'all' ? 1 : 0);
                    return (
                      <button
                        type="button"
                        aria-expanded={filtersExpanded}
                        aria-label={isEn ? 'Filters' : 'فلترة وترتيب'}
                        title={isEn ? 'Filters & Sort' : 'فلترة وترتيب'}
                        onClick={() => {
                          triggerHaptic('light');
                          setFiltersExpanded((prev) => !prev);
                        }}
                        className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 text-[11px] sm:text-xs font-bold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          filtersExpanded || activeFiltersCount > 0
                            ? 'bg-[#C86D24] text-white border-[#C86D24]'
                            : 'bg-[#F8F9FA] text-[#13202C] border-slate-200 hover:border-[#C86D24]'
                        }`}
                      >
                        <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
                        <span className="hidden sm:inline">{isEn ? 'Filters' : 'فلتر'}</span>
                        {activeFiltersCount > 0 && (
                          <span className="font-mono-nums text-[10px] font-extrabold bg-white/25 px-1.5 py-0.2 rounded">
                            {activeFiltersCount}
                          </span>
                        )}
                      </button>
                    );
                  })()}
                </div>

                {/* On-demand collapsible filters panel (hidden by default for zero clutter) */}
                {filtersExpanded && (
                  <div className="mt-2.5 pt-2.5 border-t border-slate-100 space-y-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="relative">
                        <ArrowUpDown className="w-3.5 h-3.5 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <select
                          aria-label="ترتيب المنتجات"
                          value={sortBy}
                          onChange={(e) =>
                            setSortBy(
                              e.target.value as
                                | 'default'
                                | 'bestseller'
                                | 'price_asc'
                                | 'price_desc'
                                | 'top_rated'
                            )
                          }
                          className="text-xs font-semibold pr-7 pl-2.5 py-1.5 bg-[#F8F9FA] border border-slate-200 rounded-lg text-[#13202C] focus:outline-none focus:border-[#C86D24] cursor-pointer"
                        >
                          <option value="default">الترتيب الافتراضي</option>
                          <option value="bestseller">الأكثر مبيعاً</option>
                          <option value="price_asc">الأقل سعراً</option>
                          <option value="price_desc">الأعلى سعراً</option>
                          <option value="top_rated">الأعلى تقييماً</option>
                        </select>
                      </div>

                      <button
                        type="button"
                        aria-pressed={onlyOffers}
                        onClick={() => setOnlyOffers((v) => !v)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                          onlyOffers
                            ? 'bg-[#C86D24] text-white border-[#C86D24]'
                            : 'bg-[#F8F9FA] text-[#13202C] border-slate-200 hover:border-[#C86D24]'
                        }`}
                      >
                        <Tag className="w-3.5 h-3.5 shrink-0" />
                        <span>عروض فقط</span>
                      </button>

                      {(sortBy !== 'default' ||
                        onlyOffers ||
                        priceBudget !== 'all' ||
                        selectedCategory !== 'all') && (
                        <button
                          type="button"
                          onClick={() => {
                            setSortBy('default');
                            setOnlyOffers(false);
                            setPriceBudget('all');
                            setSelectedCategory('all');
                          }}
                          className="text-xs font-semibold text-slate-500 hover:text-[#C86D24] px-2 py-1.5 cursor-pointer"
                        >
                          إعادة ضبط
                        </button>
                      )}
                    </div>

                    <div className="flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-0.5">
                      {(
                        [
                          { id: 'all', ar: 'كل الأسعار', en: 'All Prices' },
                          { id: 'under_50', ar: 'أقل من 50 ج.م', en: 'Under 50 EGP' },
                          { id: 'under_100', ar: 'أقل من 100 ج.م', en: 'Under 100 EGP' },
                          { id: 'under_250', ar: 'أقل من 250 ج.م', en: 'Under 250 EGP' },
                          { id: 'over_250', ar: '+250 ج.م', en: '250+ EGP' },
                        ] as const
                      ).map((opt) => {
                        const active = priceBudget === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            aria-pressed={active}
                            onClick={() => {
                              triggerHaptic('light');
                              setPriceBudget(opt.id);
                            }}
                            className={`px-2.5 py-1 text-[11px] font-bold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                              active
                                ? 'bg-[#C86D24] text-white border-[#C86D24]'
                                : 'bg-[#F8F9FA] text-slate-700 border-slate-200 hover:border-[#C86D24]'
                            }`}
                          >
                            {isEn ? opt.en : opt.ar}
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-0.5">
                      <button
                        type="button"
                        onClick={() => setSelectedCategory('all')}
                        className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          selectedCategory === 'all'
                            ? 'bg-[#13202C] text-white border-[#13202C]'
                            : 'bg-[#F8F9FA] text-slate-700 border-slate-200 hover:border-[#C86D24]'
                        }`}
                      >
                        كل الأقسام ({products.length})
                      </button>
                      {activeCategories.map((cat) => {
                        const active = selectedCategory === cat.id;
                        const count = categoryCounts[cat.id] || 0;
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => setSelectedCategory(cat.id)}
                            className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                              active
                                ? 'bg-[#C86D24] text-white border-[#C86D24]'
                                : 'bg-[#F8F9FA] text-slate-700 border-slate-200 hover:border-[#C86D24]'
                            }`}
                          >
                            {cat.nameAr} ({count})
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </section>

              {/* 2. Top Horizontal Shopping Categories Icon Strip (directly above Hero Slides) */}
              {selectedMerchantId === 'all' && (
                <TopShoppingCategoriesStrip
                  categories={activeCategories}
                  selectedCategory={selectedCategory}
                  onSelectCategory={(catId) => {
                    triggerHaptic('light');
                    setSelectedMerchantId('all');
                    if (catId === 'matrouh_products') {
                      setMatrouhInitialBrand('virginia');
                    }
                    if (catId === 'pharmacy') {
                      setPharmacyInitialGroup('all');
                    }
                    setSelectedCategory(catId);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                />
              )}

              {/* 3. Video-Style Horizontal Peek Hero Slides Carousel */}
              {selectedCategory === 'all' && selectedMerchantId === 'all' && (
                <HeroBannerCarousel
                  slides={mergeActiveHeroSlides(firestoreHeroSlides)}
                  canManageSlides={canStoreOps}
                  onManageSlides={() => {
                    setSupervisorInitialTab('slides');
                    setActivePage('supervisor');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  onSelectService={(service) => {
                    if (service === 'none') return;
                    if (service === 'matrouh_virginia' || service === 'matrouh_nasr') {
                      triggerHaptic('light');
                      setMatrouhInitialBrand(service === 'matrouh_nasr' ? 'nasr' : 'virginia');
                      setSelectedMerchantId('all');
                      setSelectedCategory('matrouh_products');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                      return;
                    }
                    if (service === 'halawany_sweets') {
                      triggerHaptic('light');
                      setSelectedMerchantId('all');
                      setSelectedCategory('oriental_sweets');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                      return;
                    }
                    if (service === 'sanad_beaches') {
                      triggerHaptic('light');
                      setSanadCarInitialTab('beaches');
                      handleAppNavigate('sanad_car');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                      return;
                    }
                    if (
                      service === 'sanad_car' ||
                      service === 'sanad_roadside' ||
                      service === 'sanad_craftsman' ||
                      service === 'sanad_delivery' ||
                      service === 'sanad_clinic' ||
                      service === 'sanad_occasions' ||
                      service === 'sanad_moving' ||
                      service === 'sanad_water' ||
                      service === 'sanad_car_sales' ||
                      service === 'sanad_lost_found' ||
                      service === 'sanad_apartments' ||
                      service === 'sanad_home_care' ||
                      service === 'sanad_cleaning' ||
                      service === 'sanad_laundry' ||
                      (FEATURE_FLAGS.sanadCash && service === 'sanad_cash') ||
                      (FEATURE_FLAGS.sanadGameya && service === 'gameya')
                    ) {
                      if (service === 'sanad_car') {
                        setSanadCarInitialTab('book');
                      }
                      if (service === 'sanad_water') {
                        setSanadWaterInitialTab('book');
                      }
                      if (service === 'sanad_car_sales') {
                        setSanadCarSalesInitialTab('browse');
                      }
                      if (service === 'sanad_lost_found') {
                        setSanadLostFoundInitialTab('board');
                      }
                      if (service === 'sanad_apartments') {
                        setSanadApartmentsInitialTab('browse');
                      }
                      if (service === 'sanad_home_care') {
                        setSanadHomeCareInitialTab('request');
                      }
                      if (service === 'sanad_cleaning') {
                        setSanadCleaningInitialTab('book');
                      }
                      if (service === 'sanad_laundry') {
                        setSanadLaundryInitialTab('order');
                      }
                      handleAppNavigate(service);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                      return;
                    }
                    if (service === 'salary_installment') {
                      setPaymentPopupOpen(true);
                      return;
                    }
                    // 'store' — scroll smoothly down to the shopping catalog
                    setSelectedMerchantId('all');
                    setSelectedCategory('all');
                    document
                      .getElementById('store-catalog-anchor')
                      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }}
                />
              )}

              {/* 3B. Animated Restaurants & Cafes Icon Strip + Chic Sanad Pharmacy Promo Showcase */}
              {selectedCategory === 'all' &&
                selectedMerchantId === 'all' &&
                !isGlobalFilterActive && (
                  <>
                    <HomeRestaurantsStrip
                      restaurants={restaurants}
                      onSelectRestaurant={(restaurant) => {
                        triggerHaptic('light');
                        handleSelectRestaurant(restaurant);
                      }}
                      onViewAllRestaurants={() => {
                        triggerHaptic('light');
                        setSelectedMerchantId('all');
                        setSelectedCategory('restaurants_cafes');
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                    />

                    <HomePharmacyShowcase
                      pharmacyProducts={pharmacyProducts}
                      paymentMethod={paymentMethod}
                      onOpenPharmacy={(groupId = 'all') => {
                        triggerHaptic('light');
                        setPharmacyInitialGroup(groupId);
                        setSelectedMerchantId('all');
                        setSelectedCategory('pharmacy');
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      onViewProduct={(product) => handleOpenProductDetail(product)}
                    />
                  </>
                )}

              <div id="store-catalog-anchor" className="scroll-mt-20" />

              {/* Payment Method Selection Popup Modal (lazy-loaded only when open) */}
              {paymentPopupOpen && (
                <Suspense fallback={null}>
                  <StorePaymentMethodModal
                    open={paymentPopupOpen}
                    paymentMethod={paymentMethod}
                    paymentOptions={PAYMENT_OPTIONS}
                    availablePaymentOptions={availablePaymentOptions}
                    hasCompanyAffiliation={hasCompanyAffiliation}
                    isSignedIn={Boolean(firebaseUser)}
                    onSelectMethod={(method) => setPaymentMethod(method)}
                    onClose={() => setPaymentPopupOpen(false)}
                    onOpenAccountOrLogin={() => {
                      setPaymentPopupOpen(false);
                      if (!firebaseUser) {
                        openLoginFromGuest();
                      } else {
                        setActivePage('auth');
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }
                    }}
                  />
                </Suspense>
              )}

              {/* Recently Viewed Products Strip */}
              {selectedCategory === 'all' &&
                selectedMerchantId === 'all' &&
                !isGlobalFilterActive &&
                recentlyViewedProducts.length > 0 && (
                  <RecentlyViewedStrip
                    products={recentlyViewedProducts}
                    paymentMethod={paymentMethod}
                    onViewProduct={(product) => handleOpenProductDetail(product)}
                    onQuickAdd={(product) =>
                      handleAddToCart(
                        product,
                        1,
                        isWeightBasedProduct(product) ? 1 : undefined
                      )
                    }
                    onClearHistory={() => {
                      clearRecentlyViewedProducts();
                      setRecentlyViewedIds([]);
                    }}
                  />
                )}

              {/* Participating Merchant / Restaurant Menu View OR Category View OR Global Search OR Homepage */}
              {selectedMerchantId !== 'all' && selectedRestaurantProfile ? (
                <Suspense fallback={<PageSuspenseFallback />}>
                  <RestaurantMenuView
                    restaurant={selectedRestaurantProfile}
                    products={merchantFilteredProducts}
                    paymentMethod={paymentMethod}
                    wishlistIdSet={wishlistIdSet}
                    ratingsMap={ratingsMap}
                    merchantRating={merchantRatingsMap[selectedRestaurantProfile.merchantId]}
                    userUid={firebaseUser?.uid ?? null}
                    userDisplayName={userProfile?.fullName || firebaseUser?.displayName || null}
                    isSupervisor={canStoreOps}
                    hasOrderedFromMerchant={orderedMerchantIdsSet.has(
                      selectedRestaurantProfile.merchantId
                    )}
                    onRequestAuth={() => {
                      if (!firebaseUser) {
                        requireLoginForAction('تقييم المطعم أو الكافيه');
                      } else {
                        setActivePage('auth');
                      }
                    }}
                    onBackToRestaurants={() => {
                      const targetCat =
                        selectedRestaurantProfile.directorySection === 'oriental_sweets'
                          ? 'oriental_sweets'
                          : 'restaurants_cafes';
                      handleBackToCategory(targetCat);
                    }}
                    onBackHome={handleBackHome}
                    onViewDetails={stableOpenProductDetail}
                    onQuickAdd={stableQuickAddToCart}
                    onToggleWishlist={stableToggleWishlist}
                    onSelectMerchant={stableSelectMerchantShop}
                  />
                </Suspense>
              ) : selectedMerchantId !== 'all' ? (
                <section className="space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-[#13202C] text-[#F59E0B] flex items-center justify-center shrink-0">
                        <Store className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="font-display text-2xl font-bold text-[#13202C]">
                            متجر: {selectedMerchantShop?.shopName || 'تاجر مشارك'}
                          </h2>
                          <button
                            type="button"
                            onClick={() => {
                              document
                                .getElementById(`merchant-reviews-${selectedMerchantId}`)
                                ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-100/90 hover:bg-amber-200/80 text-[#9A4E12] border border-amber-300 text-xs font-extrabold transition-colors cursor-pointer"
                          >
                            <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-400" />
                            {merchantRatingsMap[selectedMerchantId] &&
                            merchantRatingsMap[selectedMerchantId].count > 0 ? (
                              <span className="font-mono-nums">
                                {merchantRatingsMap[selectedMerchantId].average.toFixed(1)} (
                                {merchantRatingsMap[selectedMerchantId].count} تقييم)
                              </span>
                            ) : (
                              <span>قيّم المتجر</span>
                            )}
                          </button>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                          جميع منتجات هذا المتجر المعتمدة على منصة سند ·{' '}
                          <span className="font-mono-nums font-semibold">
                            {merchantFilteredProducts.length}
                          </span>{' '}
                          منتج
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleBackHome}
                      className="px-4 py-2 text-xs font-semibold text-[#13202C] bg-white border border-slate-200 rounded-lg hover:border-[#C86D24] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      العودة لكل المتاجر
                    </button>
                  </div>

                  {merchantFilteredProducts.length === 0 ? (
                    <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
                      لا توجد منتجات مطابقة لبحثك داخل هذا المتجر حالياً.
                    </div>
                  ) : (
                    <>
                      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4 lg:gap-5">
                        {merchantFilteredProducts.slice(0, visibleCount).map((product, idx) => (
                          <ProductCard
                            key={product.id}
                            product={product}
                            paymentMethod={paymentMethod}
                            onViewDetails={stableOpenProductDetail}
                            onQuickAdd={stableQuickAddToCart}
                            isWishlisted={wishlistIdSet.has(product.id)}
                            onToggleWishlist={stableToggleWishlist}
                            ratingSummary={ratingsMap[product.id]}
                            onSelectMerchant={stableSelectMerchantShop}
                            revealIndex={idx}
                          />
                        ))}
                      </div>
                      {merchantFilteredProducts.length > visibleCount && (
                        <div className="flex justify-center pt-2">
                          <button
                            type="button"
                            onClick={() => setVisibleCount((prev) => prev + 24)}
                            className="px-6 py-2.5 bg-white border border-slate-300 text-[#13202C] text-xs font-bold rounded-lg hover:border-[#C86D24] hover:text-[#C86D24] transition-colors cursor-pointer"
                          >
                            عرض المزيد ({merchantFilteredProducts.length - visibleCount} منتج متبقٍ)
                          </button>
                        </div>
                      )}
                    </>
                  )}

                  {/* Dedicated Store Experience Ratings & Reviews (Separate from Product Quality) */}
                  <Suspense fallback={null}>
                    <MerchantReviewsSection
                      merchantId={selectedMerchantId}
                      merchantName={selectedMerchantShop?.shopName || 'تاجر مشارك'}
                      merchantType="shop"
                      userUid={firebaseUser?.uid ?? null}
                      userDisplayName={userProfile?.fullName || firebaseUser?.displayName || null}
                      isSupervisor={canStoreOps}
                      hasOrderedFromMerchant={orderedMerchantIdsSet.has(selectedMerchantId)}
                      onRequestAuth={() => {
                        if (!firebaseUser) {
                          requireLoginForAction('تقييم المتجر');
                        } else {
                          setActivePage('auth');
                        }
                      }}
                    />
                  </Suspense>
                </section>
              ) : selectedCategory === 'restaurants_cafes' ? (
                <Suspense fallback={<PageSuspenseFallback />}>
                  <RestaurantsDirectoryView
                    restaurants={restaurants}
                    products={products}
                    promoSlides={
                      firestoreRestaurantPromoSlides.length > 0
                        ? firestoreRestaurantPromoSlides.filter((s) => s.active)
                        : undefined
                    }
                    canManageSlides={canStoreOps}
                    onManageSlides={() => {
                      setSupervisorInitialTab('restaurant_slides');
                      setActivePage('supervisor');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    searchQuery={deferredSearchQuery}
                    paymentMethod={paymentMethod}
                    wishlistIdSet={wishlistIdSet}
                    ratingsMap={ratingsMap}
                    merchantRatingsMap={merchantRatingsMap}
                    onSelectRestaurant={handleSelectRestaurant}
                    onJoinAsRestaurant={handleJoinAsRestaurant}
                    onBackHome={handleBackHome}
                    onViewDetails={stableOpenProductDetail}
                    onQuickAdd={stableQuickAddToCart}
                    onToggleWishlist={stableToggleWishlist}
                    onSelectMerchant={stableSelectMerchantShop}
                    onOpenGroupOrder={() => handleAppNavigate('group_order')}
                  />
                </Suspense>
              ) : selectedCategory === 'fruits_veg' ? (
                <Suspense fallback={<PageSuspenseFallback />}>
                  <FruitsVegMarketView
                    products={categoryProducts}
                    paymentMethod={paymentMethod}
                    wishlistIdSet={wishlistIdSet}
                    ratingsMap={ratingsMap}
                    onViewDetails={stableOpenProductDetail}
                    onQuickAdd={stableQuickAddToCart}
                    onToggleWishlist={stableToggleWishlist}
                    onBackHome={handleBackHome}
                  />
                </Suspense>
              ) : selectedCategory === 'groceries' || isGrocerySubcategory(selectedCategory) ? (
                <Suspense fallback={<PageSuspenseFallback />}>
                  <GroceriesMarketView
                    products={categoryProducts}
                    paymentMethod={paymentMethod}
                    wishlistIdSet={wishlistIdSet}
                    ratingsMap={ratingsMap}
                    initialSubcategory={
                      isGrocerySubcategory(selectedCategory) ? selectedCategory : 'all'
                    }
                    onViewDetails={stableOpenProductDetail}
                    onQuickAdd={stableQuickAddToCart}
                    onToggleWishlist={stableToggleWishlist}
                    onSelectMerchant={stableSelectMerchantShop}
                    onBackHome={handleBackHome}
                  />
                </Suspense>
              ) : selectedCategory === 'cleaners' ? (
                <Suspense fallback={<PageSuspenseFallback />}>
                  <CleanersMarketView
                    products={categoryProducts}
                    paymentMethod={paymentMethod}
                    wishlistIdSet={wishlistIdSet}
                    ratingsMap={ratingsMap}
                    onViewDetails={stableOpenProductDetail}
                    onQuickAdd={stableQuickAddToCart}
                    onToggleWishlist={stableToggleWishlist}
                    onBackHome={handleBackHome}
                  />
                </Suspense>
              ) : selectedCategory === 'tissues' ? (
                <Suspense fallback={<PageSuspenseFallback />}>
                  <TissuesMarketView
                    products={categoryProducts}
                    paymentMethod={paymentMethod}
                    wishlistIdSet={wishlistIdSet}
                    ratingsMap={ratingsMap}
                    onViewDetails={stableOpenProductDetail}
                    onQuickAdd={stableQuickAddToCart}
                    onToggleWishlist={stableToggleWishlist}
                    onBackHome={handleBackHome}
                  />
                </Suspense>
              ) : selectedCategory === 'meat_frozen' ? (
                <Suspense fallback={<PageSuspenseFallback />}>
                  <MeatPoultryMarketView
                    products={categoryProducts}
                    paymentMethod={paymentMethod}
                    wishlistIdSet={wishlistIdSet}
                    ratingsMap={ratingsMap}
                    onViewDetails={stableOpenProductDetail}
                    onQuickAdd={stableQuickAddToCart}
                    onToggleWishlist={stableToggleWishlist}
                    onBackHome={handleBackHome}
                  />
                </Suspense>
              ) : selectedCategory === 'matrouh_products' ? (
                <Suspense fallback={<PageSuspenseFallback />}>
                  <MatrouhVirginiaMarketView
                    products={categoryProducts}
                    paymentMethod={paymentMethod}
                    wishlistIdSet={wishlistIdSet}
                    ratingsMap={ratingsMap}
                    initialBrand={matrouhInitialBrand}
                    onViewDetails={stableOpenProductDetail}
                    onQuickAdd={stableQuickAddToCart}
                    onToggleWishlist={stableToggleWishlist}
                    onBackHome={handleBackHome}
                  />
                </Suspense>
              ) : selectedCategory === 'mobile_accessories' ? (
                <Suspense fallback={<PageSuspenseFallback />}>
                  <MobileAccessoriesMarketView
                    products={categoryProducts}
                    paymentMethod={paymentMethod}
                    wishlistIdSet={wishlistIdSet}
                    ratingsMap={ratingsMap}
                    onViewDetails={stableOpenProductDetail}
                    onQuickAdd={stableQuickAddToCart}
                    onToggleWishlist={stableToggleWishlist}
                    onBackHome={handleBackHome}
                  />
                </Suspense>
              ) : selectedCategory === 'pharmacy' ? (
                <Suspense fallback={<PageSuspenseFallback />}>
                  <PharmacyMarketView
                    products={categoryProducts}
                    paymentMethod={paymentMethod}
                    wishlistIdSet={wishlistIdSet}
                    ratingsMap={ratingsMap}
                    initialGroup={pharmacyInitialGroup}
                    onViewDetails={stableOpenProductDetail}
                    onQuickAdd={stableQuickAddToCart}
                    onToggleWishlist={stableToggleWishlist}
                    onBackHome={handleBackHome}
                  />
                </Suspense>
              ) : selectedCategory === 'oriental_sweets' ? (
                <Suspense fallback={<PageSuspenseFallback />}>
                  <HalawanyDirectoryView
                    shops={restaurants}
                    products={categoryProducts}
                    paymentMethod={paymentMethod}
                    wishlistIdSet={wishlistIdSet}
                    ratingsMap={ratingsMap}
                    merchantRatingsMap={merchantRatingsMap}
                    onSelectShop={handleSelectRestaurant}
                    onViewDetails={stableOpenProductDetail}
                    onQuickAdd={stableQuickAddToCart}
                    onToggleWishlist={stableToggleWishlist}
                    onSelectMerchant={stableSelectMerchantShop}
                    onBackHome={handleBackHome}
                  />
                </Suspense>
              ) : selectedCategory !== 'all' ? (
                <section className="space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
                    <div>
                      <h2 className="font-display text-2xl font-bold text-[#13202C]">
                        {getCategoryName(selectedCategory)}
                      </h2>
                      <p className="text-xs text-slate-500 mt-1">
                        {
                          allCategories.find((c) => c.id === selectedCategory)?.shortDesc
                        }{' '}
                        · <span className="font-mono-nums font-semibold">{categoryProducts.length}</span> منتج
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleBackHome}
                      className="px-4 py-2 text-xs font-semibold text-[#13202C] bg-white border border-slate-200 rounded-lg hover:border-[#C86D24] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      العودة للرئيسية
                    </button>
                  </div>

                  {categoryProducts.length === 0 ? (
                    <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
                      لا توجد منتجات مطابقة لبحثك في هذا القسم حالياً.
                    </div>
                  ) : (
                    <>
                      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4 lg:gap-5">
                        {categoryProducts.slice(0, visibleCount).map((product, idx) => (
                          <ProductCard
                            key={product.id}
                            product={product}
                            paymentMethod={paymentMethod}
                            onViewDetails={stableOpenProductDetail}
                            onQuickAdd={stableQuickAddToCart}
                            isWishlisted={wishlistIdSet.has(product.id)}
                            onToggleWishlist={stableToggleWishlist}
                            ratingSummary={ratingsMap[product.id]}
                            onSelectMerchant={stableSelectMerchantShop}
                            revealIndex={idx}
                          />
                        ))}
                      </div>
                      {categoryProducts.length > visibleCount && (
                        <div className="flex justify-center pt-2">
                          <button
                            type="button"
                            onClick={() => setVisibleCount((prev) => prev + 24)}
                            className="px-6 py-2.5 bg-white border border-slate-300 text-[#13202C] text-xs font-bold rounded-lg hover:border-[#C86D24] hover:text-[#C86D24] transition-colors cursor-pointer"
                          >
                            عرض المزيد ({categoryProducts.length - visibleCount} منتج متبقٍ)
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </section>
              ) : isGlobalFilterActive ? (
                <section aria-labelledby="heading-search-results" className="space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
                    <div>
                      <h2
                        id="heading-search-results"
                        className="font-display text-2xl font-bold text-[#13202C]"
                      >
                        {normalizedSearch
                          ? `نتائج البحث عن "${searchQuery.trim()}"`
                          : priceBudget !== 'all'
                            ? priceBudget === 'under_50'
                              ? 'منتجات أقل من 50 ج.م'
                              : priceBudget === 'under_100'
                                ? 'منتجات أقل من 100 ج.م'
                                : priceBudget === 'under_250'
                                  ? 'منتجات أقل من 250 ج.م'
                                  : 'منتجات أعلى من 250 ج.م'
                            : onlyOffers
                              ? 'جميع المنتجات التي عليها عروض'
                              : 'جميع منتجات المتجر'}
                      </h2>
                      <p className="text-xs text-slate-500 mt-1">
                        عرض النتائج من جميع أقسام متجر سند والسوبرماركت (
                        <span className="font-mono-nums font-semibold">{allSearchResults.length}</span> منتج)
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        setOnlyOffers(false);
                        setPriceBudget('all');
                        setSortBy('default');
                      }}
                      className="px-4 py-2 text-xs font-semibold text-[#13202C] bg-white border border-slate-200 rounded-lg hover:border-[#C86D24] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      مسح الفلاتر
                    </button>
                  </div>

                  {allSearchResults.length === 0 ? (
                    <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
                      لا توجد منتجات مطابقة لبحثك حالياً — جرّب كلمة بحث أخرى مثل: سكر، زيت، أرز، مناديل، أو بامبرز.
                    </div>
                  ) : (
                    <>
                      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4 lg:gap-5">
                        {allSearchResults.slice(0, visibleCount).map((product, idx) => (
                          <ProductCard
                            key={product.id}
                            product={product}
                            paymentMethod={paymentMethod}
                            onViewDetails={stableOpenProductDetail}
                            onQuickAdd={stableQuickAddToCart}
                            isWishlisted={wishlistIdSet.has(product.id)}
                            onToggleWishlist={stableToggleWishlist}
                            ratingSummary={ratingsMap[product.id]}
                            onSelectMerchant={stableSelectMerchantShop}
                            revealIndex={idx}
                          />
                        ))}
                      </div>
                      {allSearchResults.length > visibleCount && (
                        <div className="flex justify-center pt-2">
                          <button
                            type="button"
                            onClick={() => setVisibleCount((prev) => prev + 24)}
                            className="px-6 py-2.5 bg-white border border-slate-300 text-[#13202C] text-xs font-bold rounded-lg hover:border-[#C86D24] hover:text-[#C86D24] transition-colors cursor-pointer"
                          >
                            عرض المزيد ({allSearchResults.length - visibleCount} منتج متبقٍ)
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </section>
              ) : (
                <>
                  {/* 2. FIRST Homepage Product Section: المنتجات الأكثر رواجاً */}
                  <section aria-labelledby="heading-bestsellers" className="space-y-5">
                    <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-3.5">
                      <div className="space-y-1">
                        <div className="inline-flex items-center gap-1.5 text-xs text-[#C86D24] font-bold">
                          <Flame className="w-3.5 h-3.5" />
                          <span>الأكثر طلباً ومبيعاً في متجر سند</span>
                        </div>
                        <h2
                          id="heading-bestsellers"
                          className="font-display text-2xl font-bold text-[#13202C]"
                        >
                          المنتجات الأكثر رواجاً
                        </h2>
                        <p className="text-xs text-slate-500">
                          السلع الأكثر طلباً وتقييماً بين موظفي الشركات من مختلف أقسام سند
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-mono-nums text-xs font-semibold text-slate-500 whitespace-nowrap">
                          {bestSellers.length} منتج
                        </span>
                      </div>
                    </div>

                    {bestSellers.length === 0 ? (
                      <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
                        لا توجد منتجات مطابقة لبحثك حالياً.
                      </div>
                    ) : (
                      <>
                        <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4 lg:gap-5">
                          {bestSellers.slice(0, bestSellersLimit).map((product, idx) => (
                            <ProductCard
                              key={product.id}
                              product={product}
                              paymentMethod={paymentMethod}
                              onViewDetails={stableOpenProductDetail}
                              onQuickAdd={stableQuickAddToCart}
                              isWishlisted={wishlistIdSet.has(product.id)}
                              onToggleWishlist={stableToggleWishlist}
                              ratingSummary={ratingsMap[product.id]}
                              onSelectMerchant={stableSelectMerchantShop}
                              revealIndex={idx}
                            />
                          ))}
                        </div>
                        {bestSellers.length > bestSellersLimit && (
                          <div className="flex justify-center pt-1">
                            <button
                              type="button"
                              onClick={() => setBestSellersLimit((prev) => prev + 12)}
                              className="px-5 py-2 bg-white border border-slate-300 text-[#13202C] text-xs font-bold rounded-lg hover:border-[#C86D24] hover:text-[#C86D24] transition-colors cursor-pointer"
                            >
                              عرض المزيد من المنتجات الأكثر رواجاً ({bestSellers.length - bestSellersLimit})
                            </button>
                          </div>
                        )}
                      </>
                    )}
                  </section>

                  {/* 3. SECOND Homepage Product Section: المنتجات التي عليها خصم وعروض مع عداد تنازلي */}
                  <section
                    aria-labelledby="heading-offers"
                    className="bg-white border border-amber-200/80 rounded-2xl p-4 sm:p-6 space-y-5 shadow-2xs"
                  >
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-200/80 pb-4">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 text-xs text-[#C86D24] font-bold">
                          <span>تخفيضات لفترة محدودة</span>
                          <span aria-hidden="true" className="text-slate-300">
                            ·
                          </span>
                          <span className="font-mono-nums tabular-nums">
                            {offerProducts.length} منتج بخصم الآن
                          </span>
                        </div>
                        <h2
                          id="heading-offers"
                          className="font-display text-xl sm:text-2xl font-extrabold text-[#13202C] text-balance"
                        >
                          المنتجات التي عليها خصم وعروض
                        </h2>
                        <p className="text-xs text-slate-500">
                          أقوى الخصومات وباقات التوفير الحصرية لعملاء شركة سند مرتّبة من أعلى نسبة خصم — قبل انتهاء العداد التنازلي
                        </p>
                      </div>

                      {offerProducts.length > 0 && (
                        <div className="shrink-0">
                          <OfferCountdownTimer
                            variant="banner"
                            offerProducts={offerProducts}
                          />
                        </div>
                      )}
                    </div>

                    {offerProducts.length === 0 ? (
                      <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
                        لا توجد عروض مطابقة لبحثك حالياً.
                      </div>
                    ) : (
                      <>
                        <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4 lg:gap-5">
                          {offerProducts.slice(0, offersLimit).map((product, idx) => (
                            <ProductCard
                              key={product.id}
                              product={product}
                              paymentMethod={paymentMethod}
                              onViewDetails={stableOpenProductDetail}
                              onQuickAdd={stableQuickAddToCart}
                              isWishlisted={wishlistIdSet.has(product.id)}
                              onToggleWishlist={stableToggleWishlist}
                              ratingSummary={ratingsMap[product.id]}
                              onSelectMerchant={stableSelectMerchantShop}
                              revealIndex={idx}
                            />
                          ))}
                        </div>
                        {offerProducts.length > offersLimit && (
                          <div className="flex justify-center pt-1">
                            <button
                              type="button"
                              onClick={() => setOffersLimit((prev) => prev + 12)}
                              className="px-5 py-2 bg-white border border-slate-300 text-[#13202C] text-xs font-bold rounded-lg hover:border-[#C86D24] hover:text-[#C86D24] transition-colors cursor-pointer"
                            >
                              عرض المزيد من العروض ({offerProducts.length - offersLimit})
                            </button>
                          </div>
                        )}
                      </>
                    )}
                  </section>

                  {/* 4. Official Website Value Propositions, 3-Step Guide, FAQ & Merchant CTA */}
                  <Suspense fallback={null}>
                    <WebsiteValueAndFaqSection
                      totalProductsCount={products.length}
                      merchantShopsCount={merchantShops.length}
                      onNavigate={handleAppNavigate}
                    />
                  </Suspense>
                </>
              )}

              {/* Rich Multi-Column Official Website Footer */}
              <Suspense fallback={null}>
                <WebsiteFooter
                  categories={activeCategories}
                  onNavigate={handleAppNavigate}
                  onSelectCategory={(cat) => {
                    setSelectedMerchantId('all');
                    setSelectedCategory(cat);
                  }}
                  onOpenSupportSidebar={() => {
                    setActivePage('contact');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                />
              </Suspense>
            </>
          )}

          {/* Lazy-loaded secondary views isolated in a section ErrorBoundary + Suspense */}
          <ErrorBoundary
            variant="section"
            resetKey={activePage}
            onNavigateHome={() => {
              setActivePage('store');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          >
          <Suspense fallback={<PageSuspenseFallback />}>
            {/* SANAD LOYALTY POINTS & REFERRAL REWARDS PAGE */}
            {activePage === 'loyalty' && (
              <LoyaltyRewardsView
                userUid={firebaseUser?.uid ?? null}
                loyaltySummary={loyaltySummary}
                personalReferralCode={personalReferralCode}
                myReferralClaim={myReferralClaim}
                claimingReferral={claimingReferral}
                onClaimReferralCode={claimReferralCode}
                onGoToStore={() => {
                  setActivePage('store');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                onGoToAuth={() => {
                  setActivePage('auth');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              />
            )}

            {/* CUSTOMER LOGIN & PROFILE REGISTRATION PAGE */}
            {activePage === 'auth' && (
            <CustomerAuthView
              userUid={firebaseUser?.uid ?? null}
              userEmail={firebaseUser?.email ?? null}
              userDisplayName={firebaseUser?.displayName ?? null}
              userProfile={userProfile}
              employeeVerification={employeeVerification}
              isSupervisor={isSupervisor}
              isSiteOwner={isSiteOwner}
              customerOrders={customerOrders}
              onGoToTrackOrders={() => {
                setActivePage('track');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onOpenActivityLog={() => {
                setActivePage('activity_log');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onProfileSaved={() => {
                if (cart.length > 0) {
                  setActivePage('store');
                  setCartOpen(true);
                }
              }}
              onOpenPrivacy={() => {
                setActivePage('privacy');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              darkMode={darkMode}
              onToggleDarkMode={handleToggleDarkMode}
              loyaltySummary={loyaltySummary}
              personalReferralCode={personalReferralCode}
              myReferralClaim={myReferralClaim}
              claimingReferral={claimingReferral}
              onClaimReferralCode={claimReferralCode}
              onOpenLoyaltyPage={() => {
                setActivePage('loyalty');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          )}

          {/* ACCOUNT ACTIVITY LOG & LINKED DEVICES SECURITY PAGE */}
          {activePage === 'activity_log' && (
            <AccountActivityLogView
              userUid={firebaseUser?.uid ?? null}
              userEmail={firebaseUser?.email ?? null}
              userProfile={userProfile}
              employeeVerification={employeeVerification}
              customerOrders={customerOrders}
              isSupervisor={isSupervisor}
              isSiteOwner={isSiteOwner}
              onBackToAccount={handleBackToAccount}
              onGoToAuth={() => {
                setActivePage('auth');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          )}

          {/* ABOUT US PAGE (من نحن) */}
          {activePage === 'about' && (
            <AboutUsView
              isCourier={Boolean(myCourier?.active)}
              isSupervisor={isSupervisor}
              onNavigate={handleAppNavigate}
              onBack={handleBackHome}
            />
          )}

          {/* CONTACT US PAGE (تواصل معنا) */}
          {activePage === 'contact' && (
            <ContactUsView
              userUid={firebaseUser?.uid ?? null}
              userEmail={firebaseUser?.email ?? null}
              userDisplayName={firebaseUser?.displayName ?? null}
              userProfile={userProfile}
              onRequestAuth={() => {
                if (!firebaseUser) {
                  requireLoginForAction('التواصل مع خدمة العملاء');
                } else {
                  setActivePage('auth');
                }
              }}
              onBack={handleBackHome}
            />
          )}

          {/* PRIVACY POLICY & ACCOUNT DELETION PAGE (STORE COMPLIANCE) */}
          {activePage === 'privacy' && (
            <PrivacyPolicyView
              onBack={handleBackHome}
              onGoToAccount={() => {
                setActivePage('auth');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              userSignedIn={!!firebaseUser}
            />
          )}

          {/* IMPORTANT NUMBERS DIRECTORY PAGE (أرقام تخصك) */}
          {activePage === 'important_numbers' && (
            <ImportantNumbersView onBack={handleBackHome} />
          )}

          {/* PRODUCT RETURN & EXCHANGE POLICY PAGE */}
          {activePage === 'return_policy' && (
            <ReturnPolicyView
              onBack={handleBackHome}
              onOpenSupport={() => {
                setActivePage('contact');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onGoToOrders={() => {
                setActivePage('track');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              userSignedIn={!!firebaseUser}
            />
          )}

          {/* JOIN SANAD TEAM & ADMINISTRATIVE CAREERS PAGE */}
          {activePage === 'careers' && (
            <SanadCareersView
              initialTrack={careersInitialTrack}
              userUid={firebaseUser?.uid ?? null}
              userProfile={userProfile}
              onRequestLogin={(actionLabel) => requireLoginForAction(actionLabel)}
              onOpenLaundryProviderPortal={() => {
                setSanadLaundryInitialTab('provider_portal');
                setActivePage('sanad_laundry');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          )}

          {/* WISHLIST (قائمة الرغبات) PAGE */}
          {activePage === 'wishlist' && (
            <WishlistView
              items={wishlistProducts}
              paymentMethod={paymentMethod}
              allowDeferredPayment={hasCompanyAffiliation}
              onChangePaymentMethod={setPaymentMethod}
              onViewDetails={handleOpenProductDetail}
              onQuickAdd={(p, w) => handleAddToCart(p, 1, w, false)}
              onAddAllToCart={handleAddAllWishlistToCart}
              onToggleWishlist={handleToggleWishlist}
              onClearWishlist={handleClearWishlist}
              userSignedIn={!!firebaseUser}
              onGoToAuth={() => setActivePage('auth')}
              onGoToStore={() => {
                setSelectedCategory('all');
                setActivePage('store');
              }}
              ratingsMap={ratingsMap}
            />
          )}

          {/* DEDICATED LIVE ORDER TRACKING PAGE */}
          {activePage === 'track' && (
            <OrderTrackingView
              userUid={firebaseUser?.uid ?? null}
              isSupervisor={canStoreOps}
              products={products}
              onReorderOrder={handleReorderOrder}
              onGoToAuth={() => setActivePage('auth')}
              onGoToStore={() => {
                setSelectedCategory('all');
                setActivePage('store');
              }}
              onGoToOrdersStatement={() => setActivePage('orders')}
              onNotificationPermissionChange={(granted) => setBrowserAlertsEnabled(granted)}
            />
          )}

          {/* CUSTOMER ORDERS & ACCOUNT STATEMENT PAGE */}
          {activePage === 'orders' && (
            <MyOrdersView
              userUid={firebaseUser?.uid ?? null}
              userProfile={userProfile}
              employeeVerification={employeeVerification}
              products={products}
              onReorderOrder={handleReorderOrder}
              onGoToAuth={() => setActivePage('auth')}
              onGoToStore={() => {
                setSelectedCategory('all');
                setActivePage('store');
              }}
              onRateMerchant={(merchantId) => {
                setSelectedMerchantId(merchantId);
                setSelectedCategory('all');
                setActivePage('store');
                window.setTimeout(() => {
                  document
                    .getElementById(`merchant-reviews-${merchantId}`)
                    ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }, 250);
              }}
            />
          )}

          {/* GROUP OFFICE ORDER (الطلب الجماعي لموظفي القسم) PAGE */}
          {activePage === 'group_order' && (
            <GroupOrderView
              userUid={firebaseUser?.uid ?? null}
              userDisplayName={firebaseUser?.displayName ?? null}
              userProfile={userProfile}
              products={products}
              restaurants={restaurants}
              initialGroupCode={initialGroupCode}
              onGoToAuth={() => handleAppNavigate('auth')}
              onGoToStore={() => {
                setSelectedCategory('all');
                setActivePage('store');
              }}
              onTransferToCart={handleTransferGroupOrderToCart}
            />
          )}

          {/* SANAD GAMEYA (سند جمعية) PAGE */}
          {FEATURE_FLAGS.sanadGameya && activePage === 'gameya' && (
            <SanadGameyaView
              userUid={firebaseUser?.uid ?? null}
              userEmail={firebaseUser?.email ?? null}
              userDisplayName={firebaseUser?.displayName ?? null}
              userProfile={userProfile}
              isVerifiedCustomer={isVerifiedCustomer}
              isVerifiedEmployee={isVerifiedEmployee}
              employeeVerificationStatus={employeeVerification?.status ?? null}
              isSupervisor={canGameya}
              initialTab={gameyaInitialTab}
              onGoToAuth={() => handleAppNavigate('auth')}
              onGoToVerify={handleGoToVerify}
              onGoToStore={() => {
                setSelectedCategory('all');
                setActivePage('store');
              }}
            />
          )}

          {/* SANAD CASH (سند كاش — قريباً) PAGE */}
          {FEATURE_FLAGS.sanadCash && activePage === 'sanad_cash' && (
            <SanadCashView
              onGoToStore={() => {
                setSelectedCategory('all');
                setActivePage('store');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onGoToGameya={() => {
                setActivePage(FEATURE_FLAGS.sanadGameya ? 'gameya' : 'store');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          )}

          {/* SANAD CLINIC (سند عيادة — حجز دكاترة مجاني تماماً) PAGE */}
          {activePage === 'sanad_clinic' && (
            <SanadClinicView
              userUid={firebaseUser?.uid ?? null}
              userProfile={userProfile}
              isSupervisor={canClinic}
              initialSubTab={clinicInitialSubTab}
              focusBookingId={clinicFocusBookingId}
              onClearFocusBooking={() => setClinicFocusBookingId(null)}
              onRequestAuth={(actionLabel) => {
                if (!firebaseUser) {
                  requireLoginForAction(actionLabel || 'استخدام خدمة سند عيادة');
                } else {
                  setActivePage('auth');
                }
              }}
              onOpenPharmacy={() => {
                setSelectedMerchantId('all');
                setOnlyOffers(false);
                setSelectedCategory('pharmacy');
                setActivePage('store');
                window.setTimeout(() => {
                  const targetEl = document.getElementById('store-payment-toolbar');
                  if (targetEl) {
                    targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  } else {
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }
                }, 80);
              }}
              onBack={handleBackHome}
            />
          )}

          {/* DEDICATED SANAD SERVICES HUB PAGE (Promo Video on top + All Services below) */}
          {activePage === 'services_hub' && (
            <SanadServicesPage
              activePage={activePage}
              onSelectService={(page) => {
                if (page === 'store') {
                  setSelectedMerchantId('all');
                  setSelectedCategory('all');
                }
                if (page === 'sanad_water') setSanadWaterInitialTab('book');
                if (page === 'sanad_car_sales') setSanadCarSalesInitialTab('browse');
                if (page === 'sanad_lost_found') setSanadLostFoundInitialTab('board');
                if (page === 'sanad_apartments') setSanadApartmentsInitialTab('browse');
                if (page === 'sanad_home_care') setSanadHomeCareInitialTab('request');
                if (page === 'sanad_cleaning') setSanadCleaningInitialTab('book');
                if (page === 'sanad_laundry') setSanadLaundryInitialTab('order');
                handleAppNavigate(page);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onBackToStore={handleBackHome}
              onOpenCareers={() => {
                setCareersInitialTrack('service_field');
                handleAppNavigate('careers');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          )}

          {/* SANAD WASSALI TALAB (سند وصلي طلب — توصيل طلبات خاصة خارج سند) PAGE */}
          {activePage === 'sanad_delivery' && (
            <SanadDeliveryView
              userUid={firebaseUser?.uid ?? null}
              userDisplayName={firebaseUser?.displayName ?? null}
              userProfile={userProfile}
              onRequestAuth={() => {
                if (!firebaseUser) {
                  requireLoginForAction('طلب دليفري عبر سند وصلي طلب');
                } else {
                  setActivePage('auth');
                }
              }}
              onBackToStore={handleBackHome}
              onOpenCourierPortal={() => {
                setActivePage('courier');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              isCourier={Boolean(myCourier?.active)}
              unreadCourierOrdersCount={unreadCourierOrdersCount}
            />
          )}

          {/* SANAD CAR (سند كار — مشاوير داخل محافظة مطروح وانضمام أصحاب السيارات) PAGE */}
          {activePage === 'sanad_car' && (
            <SanadCarView
              userUid={firebaseUser?.uid ?? null}
              userEmail={firebaseUser?.email ?? null}
              userDisplayName={firebaseUser?.displayName ?? null}
              userProfile={userProfile}
              initialTab={sanadCarInitialTab}
              onRequestAuth={() => {
                if (!firebaseUser) {
                  requireLoginForAction('استخدام خدمة سند كار أو الانضمام كصاحب سيارة');
                } else {
                  setActivePage('auth');
                }
              }}
              onBackToStore={handleBackHome}
            />
          )}

          {/* SANAD ROADSIDE ASSISTANCE (سند إنقاذ طريق — أوناش وطوارئ طرق) PAGE */}
          {activePage === 'sanad_roadside' && (
            <SanadRoadsideView
              currentUserUid={firebaseUser?.uid ?? null}
              currentUserEmail={firebaseUser?.email ?? null}
              userProfile={userProfile}
              initialTab={sanadRoadsideInitialTab}
              onOpenAuth={() => {
                if (!firebaseUser) {
                  requireLoginForAction('استخدام خدمة سند إنقاذ طريق أو الانضمام كصاحب ونش');
                } else {
                  setActivePage('auth');
                }
              }}
              onBackToStore={handleBackHome}
            />
          )}

          {/* SANAD CRAFTSMAN (سند صنايعي — صيانة منزلية وفنيين معتمدين) PAGE */}
          {activePage === 'sanad_craftsman' && (
            <SanadCraftsmanView
              currentUser={
                firebaseUser
                  ? {
                      uid: firebaseUser.uid,
                      email: firebaseUser.email ?? '',
                      displayName: userProfile?.fullName || firebaseUser.displayName || '',
                    }
                  : null
              }
              userProfile={userProfile}
              onRequestSignIn={() => {
                if (!firebaseUser) {
                  requireLoginForAction('طلب صنايعي أو الانضمام كفني معتمد في سند صنايعي');
                } else {
                  setActivePage('auth');
                }
              }}
              onBackToStore={handleBackHome}
            />
          )}

          {/* SANAD OCCASIONS, GIFTS, FLOWERS & SEBOU' (سند مناسبات والسبوع) PAGE */}
          {activePage === 'sanad_occasions' && (
            <SanadOccasionsView
              userUid={firebaseUser?.uid ?? null}
              isVerifiedUser={isVerifiedCustomer}
              isVerifiedEmployee={isVerifiedEmployee}
              isSupervisor={canOccasions}
              userDisplayName={firebaseUser?.displayName ?? null}
              userProfile={userProfile}
              onRequestAuth={() => {
                if (!firebaseUser) {
                  requireLoginForAction('طلب مناسبة أو تجهيز سبوع في سند مناسبات والسبوع');
                } else {
                  setActivePage('auth');
                }
              }}
              onBackToStore={handleBackHome}
            />
          )}

          {/* SANAD FURNITURE MOVING, DISASSEMBLY & ASSEMBLY (سند نقل عفش وفك وتركيب) PAGE */}
          {activePage === 'sanad_moving' && (
            <SanadMovingView
              userUid={firebaseUser?.uid ?? null}
              isVerifiedUser={isVerifiedCustomer}
              isVerifiedEmployee={isVerifiedEmployee}
              isSupervisor={canMoving}
              userDisplayName={firebaseUser?.displayName ?? null}
              userProfile={userProfile}
              onRequestAuth={() => {
                if (!firebaseUser) {
                  requireLoginForAction('حجز نقل عفش وفك وتركيب أو تسجيل شركة نقل في سند');
                } else {
                  setActivePage('auth');
                }
              }}
              onBackToStore={handleBackHome}
            />
          )}

          {/* SANAD WATER TANKERS (سند عربيات مياه — 5 / 10 / 20 / 25 طن) PAGE */}
          {activePage === 'sanad_water' && (
            <SanadWaterTankerView
              userUid={firebaseUser?.uid ?? null}
              isVerifiedUser={isVerifiedCustomer}
              isVerifiedEmployee={isVerifiedEmployee}
              isSupervisor={canWater}
              userDisplayName={firebaseUser?.displayName ?? null}
              userProfile={userProfile}
              initialTab={sanadWaterInitialTab}
              onRequestAuth={() => {
                if (!firebaseUser) {
                  requireLoginForAction('طلب عربية مياه أو الانضمام كصاحب عربية مياه في سند');
                } else {
                  setActivePage('auth');
                }
              }}
              onBackToStore={handleBackHome}
            />
          )}

          {/* SANAD SELL YOUR CAR (سند بيع عربيتك — سوق السيارات المستعملة بوساطة سند) PAGE */}
          {activePage === 'sanad_car_sales' && (
            <SanadCarSalesView
              userUid={firebaseUser?.uid ?? null}
              isVerifiedUser={isVerifiedCustomer}
              isSupervisor={canCarSales}
              userDisplayName={firebaseUser?.displayName ?? null}
              userProfile={userProfile}
              initialTab={sanadCarSalesInitialTab}
              onRequestAuth={() => {
                if (!firebaseUser) {
                  requireLoginForAction('عرض سيارتك للبيع أو طلب معاينة بوساطة سند');
                } else {
                  setActivePage('auth');
                }
              }}
              onBackToStore={handleBackHome}
            />
          )}

          {/* SANAD LOST & FOUND MATROUH (سند مفقودات ومعثورات مطروح — خدمة مجتمعية مجانية) PAGE */}
          {activePage === 'sanad_lost_found' && (
            <SanadLostFoundView
              userUid={firebaseUser?.uid ?? null}
              isVerifiedUser={isVerifiedCustomer}
              isSupervisor={canLostFound}
              userDisplayName={firebaseUser?.displayName ?? null}
              userProfile={userProfile}
              initialTab={sanadLostFoundInitialTab}
              onRequestAuth={() => {
                if (!firebaseUser) {
                  requireLoginForAction('نشر بلاغ أو التواصل لاستلام أمانة في سند مفقودات مطروح');
                } else {
                  setActivePage('auth');
                }
              }}
              onBackToStore={handleBackHome}
            />
          )}

          {/* SANAD VACATION & ANNUAL APARTMENTS (سند شقق مصيفية وسنوية) PAGE */}
          {activePage === 'sanad_apartments' && (
            <SanadApartmentsView
              userSignedIn={isVerifiedCustomer}
              userUid={firebaseUser?.uid ?? null}
              userProfile={userProfile}
              isSupervisor={canApartments}
              supervisorDisplayName={userProfile?.fullName || firebaseUser?.displayName || 'مشرف سند شقق'}
              initialTab={sanadApartmentsInitialTab}
              onRequireAuth={() => {
                if (!firebaseUser) {
                  requireLoginForAction('عرض شقتك للإيجار أو طلب حجز شقة عبر مشرف سند');
                } else {
                  setActivePage('auth');
                }
              }}
              onBackToStore={handleBackHome}
              onBookCleaningForApartment={(apt) => {
                setPrelinkedCleaningApt(apt);
                setSanadCleaningInitialTab('book');
                setActivePage('sanad_cleaning');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onNavigateToService={(targetPage) => {
                setActivePage(targetPage);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          )}

          {/* SANAD HOME CARE NURSING (سند العلاج المنزلي) PAGE */}
          {activePage === 'sanad_home_care' && (
            <SanadHomeCareView
              userSignedIn={isVerifiedCustomer}
              userUid={firebaseUser?.uid ?? null}
              userProfile={userProfile}
              isVerifiedEmployee={isVerifiedEmployee}
              isSupervisor={canHomeCare}
              supervisorDisplayName={userProfile?.fullName || firebaseUser?.displayName || 'مشرف العلاج المنزلي'}
              initialTab={sanadHomeCareInitialTab}
              onRequireAuth={() => {
                if (!firebaseUser) {
                  requireLoginForAction('طلب ممرض أو ممرضة للعلاج المنزلي عبر سند');
                } else {
                  setActivePage('auth');
                }
              }}
              onBackToStore={handleBackHome}
            />
          )}

          {/* SANAD HOME & APARTMENT CLEANING (سند تنظيف منازل وشقق) PAGE */}
          {activePage === 'sanad_cleaning' && (
            <SanadCleaningView
              userSignedIn={isVerifiedCustomer}
              userUid={firebaseUser?.uid ?? null}
              userProfile={userProfile}
              isVerifiedEmployee={isVerifiedEmployee}
              isSupervisor={canCleaning}
              supervisorDisplayName={userProfile?.fullName || firebaseUser?.displayName || 'مشرف سند تنظيف'}
              initialTab={sanadCleaningInitialTab}
              prelinkedApartment={prelinkedCleaningApt}
              onClearPrelinkedApartment={() => setPrelinkedCleaningApt(null)}
              onRequireAuth={() => {
                if (!firebaseUser) {
                  requireLoginForAction('حجز خدمة تنظيف منازل أو تجهيز الشقق عبر سند');
                } else {
                  setActivePage('auth');
                }
              }}
              onBackToStore={handleBackHome}
            />
          )}

          {/* SANAD DRY CLEAN & CARPET WASHING (سند دراي كلين وسجاد) PAGE */}
          {activePage === 'sanad_laundry' && (
            <SanadLaundryView
              userSignedIn={isVerifiedCustomer}
              userUid={firebaseUser?.uid ?? null}
              userProfile={userProfile}
              isVerifiedEmployee={isVerifiedEmployee}
              isSupervisor={canLaundry}
              supervisorDisplayName={userProfile?.fullName || firebaseUser?.displayName || 'مشرف دراي كلين وسجاد'}
              initialTab={sanadLaundryInitialTab}
              onRequireAuth={() => {
                if (!firebaseUser) {
                  requireLoginForAction('طلب خدمة الدراي كلين وغسيل السجاد عبر سند');
                } else {
                  setActivePage('auth');
                }
              }}
              onBackToStore={handleBackHome}
            />
          )}

          {/* JOIN AS MERCHANT / MERCHANT PRODUCT PORTAL PAGE */}
          {activePage === 'merchant' && (
            <MerchantPortalView
              userUid={firebaseUser?.uid ?? null}
              userEmail={firebaseUser?.email ?? null}
              userEmailVerified={!!firebaseUser?.emailVerified}
              userDisplayName={firebaseUser?.displayName ?? null}
              userProfile={userProfile}
              isSiteOwner={isSiteOwner}
              myMerchant={myMerchant}
              myMerchantLoaded={myMerchantLoaded}
              firestoreProducts={firestoreProducts}
              categories={activeCategories}
              initialMerchantType={merchantInitialType}
              merchantOrders={merchantOrders}
              unreadMerchantOrdersCount={unreadMerchantOrdersCount}
              initialMerchantTab={merchantInitialTab}
              merchantRating={myMerchant ? merchantRatingsMap[myMerchant.id] : undefined}
            />
          )}

          {/* DELIVERY COURIER PORTAL & JOIN AS COURIER PAGE */}
          {activePage === 'courier' && (
            <CourierPortalView
              userUid={firebaseUser?.uid ?? null}
              userEmail={firebaseUser?.email ?? null}
              userDisplayName={firebaseUser?.displayName ?? null}
              userProfile={userProfile}
              isSupervisor={canStoreOps}
              myCourier={myCourier}
              myCourierLoaded={myCourierLoaded}
              initialTab={courierInitialTab}
              onRequestAuth={() => {
                if (!firebaseUser) {
                  openLoginFromGuest();
                } else {
                  setActivePage('auth');
                }
              }}
              onBack={handleBackHome}
            />
          )}

          {/* PARTNER COMPANY HR PORTAL PAGE */}
          {activePage === 'hr' && (
            <HrPortalView
              userUid={firebaseUser?.uid ?? null}
              isSiteOwner={canAccessOwnerOps}
              myHrRep={myHrRep}
              myHrRepLoaded={myHrRepLoaded}
              onBack={handleBackHome}
            />
          )}

          {/* CUSTOMER SERVICE PORTAL */}
          {activePage === 'customer_service' &&
            (!supervisorChecked ? (
              <div className="max-w-md mx-auto my-12 bg-white border border-slate-200 rounded-xl p-8 flex flex-col items-center justify-center gap-3 text-center">
                <div className="w-8 h-8 rounded-full border-2 border-slate-200 border-t-[#C86D24] animate-spin" />
                <p className="text-xs font-semibold text-slate-600">
                  جاري التحقق من صلاحية خدمة العملاء...
                </p>
              </div>
            ) : canAccessCustomerService && firebaseUser ? (
              <CustomerServicePortalView
                userUid={firebaseUser.uid}
                userEmail={firebaseUser.email || ''}
                userDisplayName={userProfile?.fullName || firebaseUser.displayName || 'موظف خدمة العملاء'}
                isSiteOwner={isSiteOwner}
                staffProfile={mySupervisorDoc}
                onBackToStore={handleBackHome}
              />
            ) : (
              <div className="max-w-md mx-auto my-12 bg-white border border-slate-200 rounded-xl p-8 text-center space-y-3">
                <h2 className="font-display text-lg font-bold text-[#13202C]">
                  صلاحية مقيدة بفريق خدمة العملاء
                </h2>
                <p className="text-xs text-slate-600 leading-relaxed">
                  هذه البوابة مخصصة لموظفي خدمة العملاء المعتمدين والمشرفين المخوّلين فقط.
                </p>
                <button
                  type="button"
                  onClick={() => setActivePage('store')}
                  className="px-5 py-2 bg-[#13202C] text-white text-xs font-semibold rounded-lg cursor-pointer"
                >
                  العودة للمتجر
                </button>
              </div>
            ))}

          {/* INTERNAL COMPANY HR PORTAL */}
          {activePage === 'internal_hr' &&
            (!supervisorChecked ? (
              <div className="max-w-md mx-auto my-12 bg-white border border-slate-200 rounded-xl p-8 flex flex-col items-center justify-center gap-3 text-center">
                <div className="w-8 h-8 rounded-full border-2 border-slate-200 border-t-[#C86D24] animate-spin" />
                <p className="text-xs font-semibold text-slate-600">
                  جاري التحقق من صلاحية الموارد البشرية...
                </p>
              </div>
            ) : canAccessInternalHr && firebaseUser ? (
              <InternalHrPortalView
                userUid={firebaseUser.uid}
                userEmail={firebaseUser.email || ''}
                userDisplayName={userProfile?.fullName || firebaseUser.displayName || 'مسؤول الموارد البشرية'}
                isSiteOwner={isSiteOwner}
                isCeo={isCeo}
                staffProfile={mySupervisorDoc}
                onBackToStore={handleBackHome}
              />
            ) : (
              <div className="max-w-md mx-auto my-12 bg-white border border-slate-200 rounded-xl p-8 text-center space-y-3">
                <h2 className="font-display text-lg font-bold text-[#13202C]">
                  صلاحية مقيدة بالموارد البشرية (HR الشركة)
                </h2>
                <p className="text-xs text-slate-600 leading-relaxed">
                  هذه البوابة مخصصة لقسم الموارد البشرية الداخلي والإدارة التنفيذية فقط.
                </p>
                <button
                  type="button"
                  onClick={() => setActivePage('store')}
                  className="px-5 py-2 bg-[#13202C] text-white text-xs font-semibold rounded-lg cursor-pointer"
                >
                  العودة للمتجر
                </button>
              </div>
            ))}

          {/* FINANCIAL DIRECTOR (CFO) DASHBOARD — STRICTLY OWNER & CFO ONLY */}
          {activePage === 'cfo' &&
            (!supervisorChecked ? (
              <div className="max-w-md mx-auto my-12 bg-white border border-slate-200 rounded-xl p-8 flex flex-col items-center justify-center gap-3 text-center">
                <div className="w-8 h-8 rounded-full border-2 border-slate-200 border-t-[#C86D24] animate-spin" />
                <p className="text-xs font-semibold text-slate-600">
                  جاري التحقق من الصلاحية المالية...
                </p>
              </div>
            ) : canAccessFinancials && firebaseUser ? (
              <CfoDashboardView
                userUid={firebaseUser.uid}
                userEmail={firebaseUser.email || ''}
                userDisplayName={userProfile?.fullName || firebaseUser.displayName || 'المدير المالي'}
                isSiteOwner={isSiteOwner}
                staffProfile={mySupervisorDoc}
                onOpenAppProfits={() => setActivePage('app_profits')}
                onBackToStore={handleBackHome}
              />
            ) : (
              <div className="max-w-md mx-auto my-12 bg-white border border-slate-200 rounded-xl p-8 text-center space-y-3">
                <h2 className="font-display text-lg font-bold text-[#13202C]">
                  صلاحية مالية حصرية (المالك والمدير المالي فقط)
                </h2>
                <p className="text-xs text-slate-600 leading-relaxed">
                  القوائم المالية وتقارير الأرباح والخسائر والتسويات مقيدة بصاحب الموقع والمدير المالي (CFO) فقط.
                </p>
                <button
                  type="button"
                  onClick={() => setActivePage('store')}
                  className="px-5 py-2 bg-[#13202C] text-white text-xs font-semibold rounded-lg cursor-pointer"
                >
                  العودة للمتجر
                </button>
              </div>
            ))}

          {/* SUPERVISOR DASHBOARD */}
          {activePage === 'supervisor' &&
            (!supervisorChecked ? (
              <div className="max-w-md mx-auto my-12 bg-white border border-slate-200 rounded-xl p-8 flex flex-col items-center justify-center gap-3 text-center">
                <div className="w-8 h-8 rounded-full border-2 border-slate-200 border-t-[#C86D24] animate-spin" />
                <p className="text-xs font-semibold text-slate-600">جاري التحقق من صلاحية المشرف...</p>
              </div>
            ) : isSupervisor && firebaseUser ? (
              <SupervisorDashboard
                userUid={firebaseUser.uid}
                userEmail={firebaseUser.email || ''}
                userDisplayName={userProfile?.fullName || firebaseUser.displayName || 'مشرف سند'}
                isSiteOwner={isSiteOwner}
                supervisorProfile={mySupervisorDoc}
                onOpenStandaloneService={(page: StandaloneSupervisorPage) => {
                  if (page === 'sanad_water') setSanadWaterInitialTab('supervisor');
                  if (page === 'sanad_car_sales') setSanadCarSalesInitialTab('supervisor');
                  if (page === 'sanad_lost_found') setSanadLostFoundInitialTab('supervisor');
                  if (page === 'sanad_apartments') setSanadApartmentsInitialTab('supervisor');
                  if (page === 'sanad_home_care') setSanadHomeCareInitialTab('supervisor');
                  if (page === 'sanad_cleaning') setSanadCleaningInitialTab('supervisor');
                  if (page === 'sanad_laundry') setSanadLaundryInitialTab('supervisor');
                  setActivePage(page);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                products={products}
                syncedProductIds={firestoreProductIds}
                productsLoaded={productsLoaded}
                categories={allCategories}
                syncedCategoryIds={firestoreCategoryIds}
                heroSlides={firestoreHeroSlides}
                heroSlidesLoaded={heroSlidesLoaded}
                restaurantPromoSlides={firestoreRestaurantPromoSlides}
                restaurantPromoSlidesLoaded={restaurantPromoSlidesLoaded}
                restaurants={restaurants}
                initialTab={supervisorInitialTab}
                hiddenMobileProductIds={hiddenMobileProductIds}
              />
            ) : (
              <div className="max-w-md mx-auto my-12 bg-white border border-slate-200 rounded-xl p-8 text-center space-y-3">
                <h2 className="font-display text-lg font-bold text-[#13202C]">
                  صلاحية مقيدة بالمشرفين
                </h2>
                <p className="text-xs text-slate-600 leading-relaxed">
                  هذه الصفحة مخصصة للمشرفين المعتمدين من صاحب الموقع فقط.
                </p>
                <button
                  type="button"
                  onClick={() => setActivePage('store')}
                  className="px-5 py-2 bg-[#13202C] text-white text-xs font-semibold rounded-lg cursor-pointer"
                >
                  العودة للمتجر
                </button>
              </div>
            ))}

          {/* SITE OWNER / CEO EXECUTIVE OPERATIONS DASHBOARD */}
          {activePage === 'owner' &&
            (canAccessOwnerOps && firebaseUser ? (
              <OwnerDashboard
                ownerUid={firebaseUser.uid}
                viewerRole={isSiteOwner ? 'owner' : 'ceo'}
                staffProfile={mySupervisorDoc}
                userEmail={firebaseUser.email || ''}
                userDisplayName={userProfile?.fullName || firebaseUser.displayName || (isSiteOwner ? 'صاحب الموقع' : 'المدير التنفيذي')}
                initialSection={ownerInitialSection}
                onOpenAppProfits={isSiteOwner ? () => setActivePage('app_profits') : undefined}
                onOpenCfoDashboard={isSiteOwner ? () => setActivePage('cfo') : undefined}
                onOpenUsersDirectory={() => {
                  setSupervisorInitialTab('users');
                  setActivePage('supervisor');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                onOpenSlidesManager={() => {
                  setSupervisorInitialTab('slides');
                  setActivePage('supervisor');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                pendingUserSuspensionsCount={pendingUserSuspensionsForOwner.length}
              />
            ) : (
              <div className="max-w-md mx-auto my-12 bg-white border border-slate-200 rounded-xl p-8 text-center space-y-3">
                <h2 className="font-display text-lg font-bold text-[#13202C]">
                  صلاحية مقيدة بصاحب الموقع والمدير التنفيذي
                </h2>
                <p className="text-xs text-slate-600 leading-relaxed">
                  هذه اللوحة التنفيذية متاحة لحساب صاحب الموقع والمدير التنفيذي (CEO) فقط.
                </p>
                <button
                  type="button"
                  onClick={() => setActivePage('store')}
                  className="px-5 py-2 bg-[#13202C] text-white text-xs font-semibold rounded-lg cursor-pointer"
                >
                  العودة للمتجر
                </button>
              </div>
            ))}

          {/* DEDICATED MONTHLY 5% APP PROFITS PAGE — STRICTLY OWNER & CFO ONLY */}
          {activePage === 'app_profits' &&
            (canAccessFinancials && firebaseUser ? (
              <AppProfitsReportView
                onBackToOwner={handleBackToOwner}
              />
            ) : (
              <div className="max-w-md mx-auto my-12 bg-white border border-slate-200 rounded-xl p-8 text-center space-y-3">
                <h2 className="font-display text-lg font-bold text-[#13202C]">
                  صلاحية مقيدة بصاحب الموقع والمدير المالي (CFO)
                </h2>
                <p className="text-xs text-slate-600 leading-relaxed">
                  صفحة أرباح التطبيق الشهرية متاحة لحساب صاحب الموقع والمدير المالي (CFO) فقط ولا تظهر على المتجر أو للمدير التنفيذي.
                </p>
                <button
                  type="button"
                  onClick={() => setActivePage('store')}
                  className="px-5 py-2 bg-[#13202C] text-white text-xs font-semibold rounded-lg cursor-pointer"
                >
                  العودة للمتجر
                </button>
              </div>
            ))}
          </Suspense>
          </ErrorBoundary>

          {/* Global Copyright Footer (visible at the bottom of the site and every service page) */}
          <footer className="mt-10 border-t border-slate-200 bg-white/85 px-4 pt-5 pb-24 md:pb-6 text-center">
            <p className="text-xs sm:text-sm font-bold text-[#13202C]">
              جميع الحقوق محفوظة لشركة سند © 2027
            </p>
          </footer>
        </main>
      </div>

      {/* Product Detail & Payment Plan Modal (lazy-loaded & mounted only when open) */}
      {detailProduct && (
        <Suspense fallback={null}>
          <ProductDetailModal
            product={detailProduct}
            initialWeightKg={detailWeightKg}
            paymentMethod={paymentMethod}
            allowDeferredPayment={hasCompanyAffiliation}
            onChangePaymentMethod={setPaymentMethod}
            onAddToCart={handleAddToCart}
            onClose={() => {
              setDetailProduct(null);
              setDetailWeightKg(undefined);
              if (window.location.hash.startsWith('#/product/')) {
                window.history.replaceState(null, '', '#/');
              }
            }}
            userUid={firebaseUser?.uid ?? null}
            userDisplayName={firebaseUser?.displayName ?? null}
            userProfile={userProfile}
            isSupervisor={canStoreOps}
            onGoToAuth={() => {
              setDetailProduct(null);
              setDetailWeightKg(undefined);
              handleAppNavigate('auth');
            }}
            isWishlisted={detailProduct ? wishlistIdSet.has(detailProduct.id) : false}
            onToggleWishlist={handleToggleWishlist}
            onSelectMerchant={handleSelectMerchantShop}
            restockReminder={detailProduct ? restockReminderByProductId.get(detailProduct.id) ?? null : null}
            onSaveRestockReminder={handleSaveRestockReminder}
            onNotificationPermissionChange={(perm) => setBrowserAlertsEnabled(perm === 'granted')}
            allProducts={products}
            ratingsMap={ratingsMap}
            onSelectProduct={(nextProduct) => handleOpenProductDetail(nextProduct)}
            onQuickAddProduct={(recProduct, weightKg) => handleAddToCart(recProduct, 1, weightKg, false)}
            onOpenReturnPolicy={() => {
              setActivePage('return_policy');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        </Suspense>
      )}

      {/* Meal Sizes & Optional Add-ons Customization Modal */}
      {customizeMealProduct && (
        <Suspense fallback={null}>
          <MealCustomizeModal
            product={customizeMealProduct}
            paymentMethod={paymentMethod}
            onClose={() => setCustomizeMealProduct(null)}
            onConfirmAdd={(mealProduct, qty, chosenSize, chosenAddons) =>
              handleAddToCart(mealProduct, qty, undefined, true, chosenSize, chosenAddons)
            }
          />
        </Suspense>
      )}

      {/* Cart & Checkout Slide-Over Drawer (lazy-loaded & mounted only when open) */}
      {cartOpen && (
        <Suspense fallback={null}>
          <CartCheckoutDrawer
            open={cartOpen}
            onClose={() => setCartOpen(false)}
            items={cart}
            products={products}
            publicPartners={publicPartners}
            restaurants={restaurants}
            wishlistProducts={wishlistProducts}
            recurringLists={recurringLists}
            onApplyRecurringList={handleApplyRecurringList}
            paymentMethod={paymentMethod}
            onChangePaymentMethod={setPaymentMethod}
            onUpdateQty={handleUpdateCartQty}
            onRemoveItem={handleRemoveFromCart}
            onChangeItemWeight={handleChangeCartItemWeight}
            onAddToCart={(product, qty = 1) => handleAddToCart(product, qty)}
            onClearCart={() => setCart([])}
            userUid={firebaseUser?.uid ?? null}
            userProfile={userProfile}
            customerOrders={customerOrders}
            employeeVerification={employeeVerification}
            isVerifiedEmployee={isVerifiedEmployee}
            employeeVerificationStatus={employeeVerification?.status ?? null}
            onGoToAuth={() => setActivePage('auth')}
            onGoToVerify={handleGoToVerify}
            onGoToOrders={() => setActivePage('track')}
            abandonedCartReminderEnabled={abandonedCartMeta?.enabled ?? true}
            abandonedCartStatusText={abandonedCartStatusText}
            onToggleAbandonedCartReminder={handleToggleAbandonedCartReminder}
            onTestAbandonedCartNotification={handleTestAbandonedCartNotification}
            onOpenReturnPolicy={() => {
              setActivePage('return_policy');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            loyaltyAvailablePoints={firebaseUser ? loyaltySummary.availablePoints : 0}
            onGoToLoyalty={() => {
              setCartOpen(false);
              setActivePage('loyalty');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        </Suspense>
      )}

      {/* Commercial Offers & Discounts Notifications Center Drawer (lazy-loaded when opened) */}
      {promosOpen && (
        <Suspense fallback={null}>
          <PromotionsDrawer
            open={promosOpen}
            onClose={() => setPromosOpen(false)}
            promotions={activePromotions}
            readIds={readPromoIds}
            onMarkAllRead={handleMarkAllPromosRead}
            onSelectPromotion={handleSelectPromotion}
            browserAlertsEnabled={browserAlertsEnabled}
            onEnableBrowserAlerts={handleEnableBrowserAlerts}
            onSendTestAlert={handleSendTestAlert}
            browserAlertsStatus={browserAlertsStatus}
            abandonedCartAlert={abandonedCartAlert}
            onOpenAbandonedCart={() => {
              setActivePage('store');
              setCartOpen(true);
            }}
            onDismissAbandonedCart={handleDismissAbandonedCartAlert}
            welcomeNotification={welcomeNotification}
            onDismissWelcomeNotification={handleDismissWelcomeNotification}
            orderStatusAlerts={orderStatusAlerts}
            onOpenOrderTrackingAlert={handleOpenOrderTrackingAlert}
            pendingGameyaRequests={canGameya ? pendingGameyaRequests : []}
            onApproveGameyaRequest={canGameya ? handleApproveGameyaRequest : undefined}
            onRejectGameyaRequest={canGameya ? handleRejectGameyaRequest : undefined}
            onOpenGameyaManage={canGameya ? handleOpenGameyaManage : undefined}
            gameyaStatusAlerts={gameyaStatusAlerts}
            onOpenGameyaAlert={handleOpenGameyaAlert}
            pendingVerificationRequests={canUsersHr ? pendingVerificationRequests : []}
            onOpenVerificationReview={canUsersHr ? handleOpenVerificationReview : undefined}
            escalatedVerificationRequests={canAccessOwnerOps ? escalatedVerificationRequests : []}
            onOpenOwnerEscalations={canAccessOwnerOps ? handleOpenOwnerEscalations : undefined}
            verificationStatusAlerts={verificationStatusAlerts}
            onOpenVerificationAlert={handleOpenVerificationAlert}
            isSupervisor={isSupervisor}
            isSiteOwner={canAccessOwnerOps}
            pendingOrdersForSupervisor={canStoreOps ? pendingOrdersForSupervisor : []}
            onOpenSupervisorOrders={canStoreOps ? handleOpenSupervisorOrders : undefined}
            pendingMerchantRequests={canStoreOps ? pendingMerchantRequests : []}
            onOpenMerchantApprovals={canStoreOps ? handleOpenMerchantApprovals : undefined}
            unreadSupportThreads={canAccessCustomerService ? unreadSupportThreads : []}
            onOpenSupervisorSupport={
              canAccessCustomerService
                ? () => {
                    setPromosOpen(false);
                    if (isCustomerService && !isSupervisor) {
                      setActivePage('customer_service');
                    } else {
                      handleOpenSupervisorSupport();
                    }
                  }
                : undefined
            }
            autoPromoEnabled={autoPromoState.enabled}
            autoPromoCountdownText={autoPromoCountdownText}
            onToggleAutoPromo={handleToggleAutoPromo}
            onTriggerAutoPromoNow={() => {
              setPromosOpen(false);
              dispatchAutoPromoOffer(true);
            }}
            sanadNotifications={sanadNotifications}
            onOpenSanadNotification={handleOpenSanadNotification}
            onMarkAllSanadNotificationsRead={handleMarkAllSanadNotificationsRead}
          />
        </Suspense>
      )}

      {/* Owner & CEO Notifications & Offers Composer Modal */}
      {canAccessOwnerOps && firebaseUser && ownerPromotionsOpen && (
        <Suspense fallback={null}>
          <OwnerPromotionsModal
            open={ownerPromotionsOpen}
            onClose={() => setOwnerPromotionsOpen(false)}
            ownerUid={firebaseUser.uid}
            products={products}
            categories={allCategories}
          />
        </Suspense>
      )}

      {/* Live Real-Time Commercial Offer Toast (lazy-loaded when active) */}
      {activeToastSlot === 'promo' && liveToastPromo && (
        <Suspense fallback={null}>
          <LiveOfferToast
            promotion={liveToastPromo}
            onDismiss={() => setLiveToastPromo(null)}
            onOpenPromotion={handleSelectPromotion}
          />
        </Suspense>
      )}

      {/* Smart Restock Reminder Due Toast Banner */}
      {activeToastSlot === 'restock' && dueRestockToast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed left-4 right-4 sm:right-auto sm:w-96 z-40 rounded-xl bg-[#13202C] text-white border border-slate-700 shadow-2xl p-4 space-y-3 ${
            showMobileCartBar ? 'bottom-24 md:bottom-6' : 'bottom-5 sm:bottom-6'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-[#C86D24] text-white flex items-center justify-center shrink-0">
                <BellRing className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-amber-300">
                  حان وقت إعادة الطلب · تذكير ذكي
                </div>
                <div className="text-sm font-bold text-white truncate mt-0.5">
                  {dueRestockToast.productName}
                </div>
                <p className="text-[11px] text-slate-300 mt-0.5 leading-relaxed">
                  مرّت {formatRestockDaysLabel(dueRestockToast.intervalDays)} منذ آخر تذكير — قد يكون
                  المنتج قارب على النفاد لديك.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setDueRestockToast(null)}
              aria-label="إغلاق التذكير"
              className="p-1 text-slate-400 hover:text-white rounded cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const matched = products.find((p) => p.id === dueRestockToast.productId);
                setDueRestockToast(null);
                if (matched) {
                  setActivePage('store');
                  setDetailProduct(matched);
                }
              }}
              className="flex-1 px-3 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
            >
              عرض المنتج
            </button>
            <button
              type="button"
              onClick={() => {
                const matched = products.find((p) => p.id === dueRestockToast.productId);
                setDueRestockToast(null);
                if (matched && matched.stock > 0) {
                  handleAddToCart(matched, 1, isWeightBasedProduct(matched) ? 1 : undefined);
                  setCartOpen(true);
                }
              }}
              className="flex-1 px-3 py-2 rounded-lg bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-xs font-bold transition-colors whitespace-nowrap cursor-pointer"
            >
              إضافة للسلة الآن
            </button>
          </div>
        </div>
      )}

      {/* First-Time Login / New Account Personalized Welcome Toast */}
      {activeToastSlot === 'welcome' && welcomeToast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed left-4 right-4 sm:right-auto sm:w-96 z-40 rounded-2xl bg-gradient-to-l from-amber-50 via-white to-orange-50/70 text-[#13202C] border border-amber-300 shadow-2xl p-4 space-y-3 ${
            showMobileCartBar ? 'bottom-24 md:bottom-6' : 'bottom-5 sm:bottom-6'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-amber-100 text-[#C86D24] border border-amber-200 flex items-center justify-center shrink-0">
                <Sparkles className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-bold text-[#C86D24]">
                  أهلاً بك في متجر سند
                </div>
                <div className="font-display text-sm font-extrabold text-[#13202C] mt-0.5 leading-snug">
                  {welcomeToast.message}
                </div>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  يسعدنا انضمامك إلينا — استمتع بالتسوق وتابع طلباتك لحظة بلحظة.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setWelcomeToast(null)}
              aria-label="إغلاق إشعار الترحيب"
              className="p-1 text-slate-400 hover:text-[#13202C] rounded cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          {!browserAlertsEnabled && (
            <button
              type="button"
              onClick={async () => {
                const res = await showWelcomeAccountNotification(welcomeToast.userName, {
                  requestPermissionIfDefault: true,
                });
                if (res.permission === 'granted') {
                  setBrowserAlertsEnabled(true);
                }
                setWelcomeToast(null);
              }}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-xs font-bold transition-colors cursor-pointer"
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span>تفعيل تنبيهات الموبايل والترحيب وتتبع الطلبات</span>
            </button>
          )}
        </div>
      )}

      {/* Live Supervisor Toast: New Sanad Water Tanker Request */}
      {activeToastSlot === 'water_sup' && isSupervisor && liveWaterSupervisorToast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed left-4 right-4 sm:right-auto sm:w-[410px] z-40 rounded-2xl bg-white text-[#13202C] border border-sky-300 shadow-2xl p-4 space-y-3 ${
            showMobileCartBar ? 'bottom-24 md:bottom-6' : 'bottom-5 sm:bottom-6'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-sky-100 text-[#0369A1] border border-sky-200 flex items-center justify-center shrink-0">
                <Droplets className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-bold text-[#0369A1]">
                  إشعار فوري للمشرف · سند عربيات مياه
                </div>
                <div className="font-display text-sm font-extrabold text-[#13202C] mt-0.5">
                  طلب جديد عربية {liveWaterSupervisorToast.capacityTons} طن (#
                  {liveWaterSupervisorToast.requestNumber})
                </div>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  العميل: <strong>{liveWaterSupervisorToast.customerName}</strong> · المنطقة:{' '}
                  <strong>{liveWaterSupervisorToast.areaName}</strong> ·{' '}
                  <span className="font-mono-nums">{liveWaterSupervisorToast.customerPhone}</span>
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setLiveWaterSupervisorToast(null)}
              aria-label="إغلاق الإشعار"
              className="p-1 text-slate-400 hover:text-[#13202C] rounded cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              setLiveWaterSupervisorToast(null);
              setSanadWaterInitialTab('supervisor');
              setActivePage('sanad_water');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="w-full py-2.5 px-4 rounded-xl bg-[#0369A1] hover:bg-[#075985] text-white text-xs font-extrabold transition-colors cursor-pointer"
          >
            فتح الطلب لتحديد السعر وإرساله لأصحاب العربيات
          </button>
        </div>
      )}

      {/* Live Supervisor Toast: New Sanad Sell Your Car Listing or Buyer Mediation Inquiry */}
      {activeToastSlot === 'car_sale_sup' && isSupervisor && liveCarSaleSupervisorToast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed left-4 right-4 sm:right-auto sm:w-[410px] z-40 rounded-2xl bg-white text-[#13202C] border border-amber-300 shadow-2xl p-4 space-y-3 ${
            showMobileCartBar ? 'bottom-24 md:bottom-6' : 'bottom-5 sm:bottom-6'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[#13202C] text-[#F59E0B] flex items-center justify-center shrink-0">
                <CarFront className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-bold text-[#C86D24]">
                  {liveCarSaleSupervisorToast.kind === 'listing'
                    ? 'إشعار مراجعة للمشرف · سند بيع عربيتك'
                    : 'طلب وساطة جديد · سند بيع عربيتك'}
                </div>
                <div className="font-display text-sm font-extrabold text-[#13202C] mt-0.5 truncate">
                  {liveCarSaleSupervisorToast.kind === 'listing'
                    ? `سيارة جديدة بانتظار المراجعة: ${liveCarSaleSupervisorToast.listing.brand} ${liveCarSaleSupervisorToast.listing.model} ${liveCarSaleSupervisorToast.listing.year}`
                    : `مشتري يطلب وساطة: ${liveCarSaleSupervisorToast.inquiry.carSummary}`}
                </div>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed font-mono-nums">
                  {liveCarSaleSupervisorToast.kind === 'listing'
                    ? `السعر: ${liveCarSaleSupervisorToast.listing.priceEgp.toLocaleString('en-US')} ج.م · العمولة: ${liveCarSaleSupervisorToast.listing.commissionEgp.toLocaleString('en-US')} ج.م`
                    : `المشتري: ${liveCarSaleSupervisorToast.inquiry.buyerName} · ${liveCarSaleSupervisorToast.inquiry.buyerPhone}`}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setLiveCarSaleSupervisorToast(null)}
              aria-label="إغلاق الإشعار"
              className="p-1 text-slate-400 hover:text-[#13202C] rounded cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              setLiveCarSaleSupervisorToast(null);
              setSanadCarSalesInitialTab('supervisor');
              setActivePage('sanad_car_sales');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="w-full py-2.5 px-4 rounded-xl bg-[#13202C] hover:bg-[#1E3142] text-white text-xs font-extrabold transition-colors cursor-pointer"
          >
            فتح لوحة مراجعة ووساطة سند بيع عربيتك
          </button>
        </div>
      )}

      {/* Live Lost & Found Matrouh Toast: New Incoming Handover Claim on User's Report */}
      {activeToastSlot === 'lost_found_claim' && liveLostFoundToast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed left-4 right-4 sm:right-auto sm:w-[410px] z-40 rounded-2xl bg-white text-[#13202C] border border-teal-300 shadow-2xl p-4 space-y-3 ${
            showMobileCartBar ? 'bottom-24 md:bottom-6' : 'bottom-5 sm:bottom-6'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[#0F766E] text-white flex items-center justify-center shrink-0">
                <KeyRound className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-bold text-[#0F766E]">
                  إشعار فوري · سند مفقودات ومعثورات مطروح
                </div>
                <div className="font-display text-sm font-extrabold text-[#13202C] mt-0.5 truncate">
                  {liveLostFoundToast.reportType === 'found'
                    ? `شخص يطلب استلام: ${liveLostFoundToast.reportTitle}`
                    : `بشرى سارة! شخص تواصل بخصوص: ${liveLostFoundToast.reportTitle}`}
                </div>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  الاسم: <strong>{liveLostFoundToast.claimantName}</strong> · رقم الطلب{' '}
                  <span className="font-mono-nums">#{liveLostFoundToast.claimNumber}</span>
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setLiveLostFoundToast(null)}
              aria-label="إغلاق الإشعار"
              className="p-1 text-slate-400 hover:text-[#13202C] rounded cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              setLiveLostFoundToast(null);
              setSanadLostFoundInitialTab('my_activity');
              setActivePage('sanad_lost_found');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="w-full py-2.5 px-4 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-extrabold transition-colors cursor-pointer"
          >
            فتح بلاغاتي وطلبات التسليم للتواصل الآن
          </button>
        </div>
      )}

      {/* Live Sanad Apartments Supervisor Toast: New Listing Awaiting Review or New Booking Request */}
      {activeToastSlot === 'apartments_sup' && canApartments && liveApartmentSupervisorToast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed left-4 right-4 sm:right-auto sm:w-[415px] z-40 rounded-2xl bg-white text-[#13202C] border border-sky-300 shadow-2xl p-4 space-y-3 ${
            showMobileCartBar ? 'bottom-24 md:bottom-6' : 'bottom-5 sm:bottom-6'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[#0369A1] text-white flex items-center justify-center shrink-0">
                <Building2 className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-bold text-[#0369A1]">
                  تنبيه فوري · مشرف سند شقق مصيفية وسنوية
                </div>
                <div className="font-display text-sm font-extrabold text-[#13202C] mt-0.5 truncate">
                  {liveApartmentSupervisorToast.kind === 'listing'
                    ? `شقة جديدة بانتظار المراجعة: ${liveApartmentSupervisorToast.listing.title}`
                    : liveApartmentSupervisorToast.kind === 'booking'
                      ? `طلب حجز جديد: ${liveApartmentSupervisorToast.booking.apartmentTitle}`
                      : liveApartmentSupervisorToast.kind === 'wanted'
                        ? `طلب جديد لصفحة «مطلوب للإيجار»: ${liveApartmentSupervisorToast.wanted.title}`
                        : `مالك وافق على طلب «مطلوب للإيجار»: ${liveApartmentSupervisorToast.offer.wantedTitle}`}
                </div>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  {liveApartmentSupervisorToast.kind === 'listing'
                    ? `${liveApartmentSupervisorToast.listing.cityArea} · ${APARTMENT_RENTAL_TYPE_LABELS[liveApartmentSupervisorToast.listing.rentalType]}`
                    : liveApartmentSupervisorToast.kind === 'booking'
                      ? `المستأجر: ${liveApartmentSupervisorToast.booking.renterName} · تواصل مع صاحب الشقة لتأكيد الحجز`
                      : liveApartmentSupervisorToast.kind === 'wanted'
                        ? `${liveApartmentSupervisorToast.wanted.cityArea} · ${APARTMENT_BOOKING_PERIOD_LABELS[liveApartmentSupervisorToast.wanted.rentalPeriod]} · راجع الطلب لنشره`
                        : `المالك: ${liveApartmentSupervisorToast.offer.ownerName} · تواصل مع الطرفين لاستكمال الإجراءات والاتفاق`}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setLiveApartmentSupervisorToast(null)}
              aria-label="إغلاق الإشعار"
              className="p-1 text-slate-400 hover:text-[#13202C] rounded cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              setLiveApartmentSupervisorToast(null);
              setSanadApartmentsInitialTab('supervisor');
              setActivePage('sanad_apartments');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="w-full py-2.5 px-4 rounded-xl bg-[#0369A1] hover:bg-[#075985] text-white text-xs font-extrabold transition-colors cursor-pointer"
          >
            فتح لوحة مراجعة وتأكيد حجوزات الشقق
          </button>
        </div>
      )}

      {/* Live Sanad Apartments Renter Toast: Supervisor Updated / Confirmed Booking */}
      {activeToastSlot === 'apartments_renter' && liveApartmentRenterToast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed left-4 right-4 sm:right-auto sm:w-[415px] z-40 rounded-2xl bg-white text-[#13202C] border border-emerald-300 shadow-2xl p-4 space-y-3 ${
            showMobileCartBar ? 'bottom-24 md:bottom-6' : 'bottom-5 sm:bottom-6'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-bold text-emerald-700">
                  تحديث حجز شقتك · سند شقق مصيفية وسنوية
                </div>
                <div className="font-display text-sm font-extrabold text-[#13202C] mt-0.5 truncate">
                  {liveApartmentRenterToast.apartmentTitle}
                </div>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  الحالة: <strong>{APARTMENT_BOOKING_STATUS_META[liveApartmentRenterToast.status].labelAr}</strong>
                  {liveApartmentRenterToast.supervisorNote ? ` — ${liveApartmentRenterToast.supervisorNote}` : ''}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setLiveApartmentRenterToast(null)}
              aria-label="إغلاق الإشعار"
              className="p-1 text-slate-400 hover:text-[#13202C] rounded cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              setLiveApartmentRenterToast(null);
              setSanadApartmentsInitialTab('my_activity');
              setActivePage('sanad_apartments');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold transition-colors cursor-pointer"
          >
            عرض تفاصيل وتأكيد الحجز
          </button>
        </div>
      )}

      {/* Live Sanad Home Care Supervisor Toast */}
      {activeToastSlot === 'home_care_sup' && canHomeCare && liveHomeCareSupToast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed left-4 right-4 sm:right-auto sm:w-[415px] z-40 rounded-2xl bg-white text-[#13202C] border border-teal-300 shadow-2xl p-4 space-y-3 ${
            showMobileCartBar ? 'bottom-24 md:bottom-6' : 'bottom-5 sm:bottom-6'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[#0F766E] text-white flex items-center justify-center shrink-0">
                <HeartPulse className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-bold text-[#0F766E]">
                  تنبيه فوري · مشرف سند العلاج المنزلي
                </div>
                <div className="font-display text-sm font-extrabold text-[#13202C] mt-0.5 truncate">
                  {liveHomeCareSupToast.urgency === 'asap' ? 'طلب عاجل: ' : 'طلب تمريض: '}
                  {liveHomeCareSupToast.patientName} (#{liveHomeCareSupToast.requestNumber})
                </div>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed truncate">
                  {liveHomeCareSupToast.serviceTypes
                    .map((id) => HOME_CARE_SERVICES_META.find((s) => s.id === id)?.labelAr || id)
                    .join(' · ')}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setLiveHomeCareSupToast(null)}
              aria-label="إغلاق الإشعار"
              className="p-1 text-slate-400 hover:text-[#13202C] rounded cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              setLiveHomeCareSupToast(null);
              setSanadHomeCareInitialTab('supervisor');
              setActivePage('sanad_home_care');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="w-full py-2.5 px-4 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-extrabold transition-colors cursor-pointer"
          >
            فتح لوحة توجيه ممرضين العلاج المنزلي
          </button>
        </div>
      )}

      {/* Live Sanad Home Care Customer Toast */}
      {activeToastSlot === 'home_care_customer' && liveHomeCareCustomerToast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed left-4 right-4 sm:right-auto sm:w-[415px] z-40 rounded-2xl bg-white text-[#13202C] border border-emerald-300 shadow-2xl p-4 space-y-3 ${
            showMobileCartBar ? 'bottom-24 md:bottom-6' : 'bottom-5 sm:bottom-6'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                <HeartPulse className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-bold text-emerald-700">
                  تحديث طلبك · سند العلاج المنزلي
                </div>
                <div className="font-display text-sm font-extrabold text-[#13202C] mt-0.5 truncate">
                  طلب #{liveHomeCareCustomerToast.requestNumber}
                </div>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  الحالة: <strong>{HOME_CARE_STATUS_META[liveHomeCareCustomerToast.status].labelAr}</strong>
                  {liveHomeCareCustomerToast.assignedNurseName
                    ? ` · الممرض/ة: ${liveHomeCareCustomerToast.assignedNurseName}`
                    : ''}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setLiveHomeCareCustomerToast(null)}
              aria-label="إغلاق الإشعار"
              className="p-1 text-slate-400 hover:text-[#13202C] rounded cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              setLiveHomeCareCustomerToast(null);
              setSanadHomeCareInitialTab('my_requests');
              setActivePage('sanad_home_care');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold transition-colors cursor-pointer"
          >
            متابعة تفاصيل الزيارة التمريضية
          </button>
        </div>
      )}

      {/* Live Sanad Cleaning Supervisor Toast */}
      {activeToastSlot === 'cleaning_sup' && canCleaning && liveCleaningSupToast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed left-4 right-4 sm:right-auto sm:w-[415px] z-40 rounded-2xl bg-white text-[#13202C] border border-sky-300 shadow-2xl p-4 space-y-3 ${
            showMobileCartBar ? 'bottom-24 md:bottom-6' : 'bottom-5 sm:bottom-6'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[#0369A1] text-white flex items-center justify-center shrink-0">
                <Sparkles className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-bold text-[#0369A1]">
                  تنبيه فوري · مشرف سند تنظيف منازل وشقق
                </div>
                <div className="font-display text-sm font-extrabold text-[#13202C] mt-0.5 truncate">
                  {(CLEANING_PACKAGES_META.find((p) => p.id === liveCleaningSupToast.packageType)
                    ?.titleAr || 'خدمة تنظيف')}{' '}
                  (#{liveCleaningSupToast.requestNumber})
                </div>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed truncate">
                  العميل: {liveCleaningSupToast.customerName} · {liveCleaningSupToast.cityArea}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setLiveCleaningSupToast(null)}
              aria-label="إغلاق الإشعار"
              className="p-1 text-slate-400 hover:text-[#13202C] rounded cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              setLiveCleaningSupToast(null);
              setSanadCleaningInitialTab('supervisor');
              setActivePage('sanad_cleaning');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="w-full py-2.5 px-4 rounded-xl bg-[#0369A1] hover:bg-[#075985] text-white text-xs font-extrabold transition-colors cursor-pointer"
          >
            فتح لوحة توجيه فرق التنظيف وتوثيق الاستلام
          </button>
        </div>
      )}

      {/* Live Sanad Cleaning Customer Toast */}
      {activeToastSlot === 'cleaning_customer' && liveCleaningCustomerToast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed left-4 right-4 sm:right-auto sm:w-[415px] z-40 rounded-2xl bg-white text-[#13202C] border border-sky-300 shadow-2xl p-4 space-y-3 ${
            showMobileCartBar ? 'bottom-24 md:bottom-6' : 'bottom-5 sm:bottom-6'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[#0369A1] text-white flex items-center justify-center shrink-0">
                <Sparkles className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-bold text-[#0369A1]">
                  تحديث طلبك · سند تنظيف منازل وشقق
                </div>
                <div className="font-display text-sm font-extrabold text-[#13202C] mt-0.5 truncate">
                  {(CLEANING_PACKAGES_META.find((p) => p.id === liveCleaningCustomerToast.packageType)
                    ?.titleAr || 'خدمة تنظيف')}{' '}
                  (#{liveCleaningCustomerToast.requestNumber})
                </div>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  الحالة: <strong>{CLEANING_STATUS_META[liveCleaningCustomerToast.status].labelAr}</strong>
                  {(liveCleaningCustomerToast.completionPhotoUrls?.length || 0) > 0
                    ? ' · تم إرفاق صور توثيق الجاهزية'
                    : ''}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setLiveCleaningCustomerToast(null)}
              aria-label="إغلاق الإشعار"
              className="p-1 text-slate-400 hover:text-[#13202C] rounded cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              setLiveCleaningCustomerToast(null);
              setSanadCleaningInitialTab('my_bookings');
              setActivePage('sanad_cleaning');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="w-full py-2.5 px-4 rounded-xl bg-[#0369A1] hover:bg-[#075985] text-white text-xs font-extrabold transition-colors cursor-pointer"
          >
            عرض حالة التنظيف وصور الاستلام
          </button>
        </div>
      )}

      {/* Live Sanad Laundry & Carpets Supervisor Toast */}
      {activeToastSlot === 'laundry_sup' && canLaundry && liveLaundrySupToast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed left-4 right-4 sm:right-auto sm:w-[415px] z-40 rounded-2xl bg-white text-[#13202C] border border-indigo-300 shadow-2xl p-4 space-y-3 ${
            showMobileCartBar ? 'bottom-24 md:bottom-6' : 'bottom-5 sm:bottom-6'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-indigo-700 text-white flex items-center justify-center shrink-0">
                <BellRing className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-bold text-indigo-700">
                  طلب جديد · سند دراي كلين وسجاد
                </div>
                <div className="font-display text-sm font-extrabold text-[#13202C] mt-0.5 truncate">
                  {liveLaundrySupToast.customerName} (#{liveLaundrySupToast.requestNumber})
                </div>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  {liveLaundrySupToast.cityArea} — الإجمالي:{' '}
                  <strong>{formatEGP(liveLaundrySupToast.customerTotalEgp)}</strong>. يرجى إرسال
                  الدليفري للاستلام.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setLiveLaundrySupToast(null)}
              aria-label="إغلاق الإشعار"
              className="p-1 text-slate-400 hover:text-[#13202C] rounded cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              setLiveLaundrySupToast(null);
              setSanadLaundryInitialTab('supervisor');
              setActivePage('sanad_laundry');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="w-full py-2.5 px-4 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-extrabold transition-colors cursor-pointer"
          >
            فتح لوحة المشرف لإرسال الدليفري
          </button>
        </div>
      )}

      {/* Live Mobile Accessories Supervisor Real-Time Order Toast */}
      {activeToastSlot === 'mobile_acc_sup' && canMobileAccessories && liveMobileAccSupToast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed left-4 right-4 sm:right-auto sm:w-[415px] z-40 rounded-2xl bg-white text-[#13202C] border border-[#C86D24]/40 shadow-2xl p-4 space-y-3 ${
            showMobileCartBar ? 'bottom-24 md:bottom-6' : 'bottom-5 sm:bottom-6'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[#C86D24] text-white flex items-center justify-center shrink-0">
                <BellRing className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-bold text-[#C86D24]">
                  تنبيه فوري · قسم إكسسوارات المحمول
                </div>
                <div className="font-display text-sm font-extrabold text-[#13202C] mt-0.5 truncate">
                  {liveMobileAccSupToast.title}
                </div>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  {liveMobileAccSupToast.body}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setLiveMobileAccSupToast(null)}
              aria-label="إغلاق الإشعار"
              className="p-1 text-slate-400 hover:text-[#13202C] rounded cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              const toastId = liveMobileAccSupToast.id;
              setLiveMobileAccSupToast(null);
              void updateDoc(doc(db, 'sanadNotifications', toastId), { read: true }).catch(
                () => undefined
              );
              setSupervisorInitialTab('mobile_accessories');
              setActivePage('supervisor');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="w-full py-2.5 px-4 rounded-xl bg-[#13202C] hover:bg-[#1E3142] text-white text-xs font-extrabold transition-colors cursor-pointer"
          >
            فتح طلبات إكسسوارات المحمول والتنسيق مع الدليفري
          </button>
        </div>
      )}

      {/* Live Sanad Laundry & Carpets Customer Toast */}
      {activeToastSlot === 'laundry_customer' && liveLaundryCustomerToast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed left-4 right-4 sm:right-auto sm:w-[415px] z-40 rounded-2xl bg-white text-[#13202C] border border-emerald-400 shadow-2xl p-4 space-y-3 ${
            showMobileCartBar ? 'bottom-24 md:bottom-6' : 'bottom-5 sm:bottom-6'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-bold text-emerald-700">
                  تحديث طلبك · سند دراي كلين وسجاد
                </div>
                <div className="font-display text-sm font-extrabold text-[#13202C] mt-0.5 truncate">
                  طلب رقم #{liveLaundryCustomerToast.requestNumber}
                </div>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  <strong>{LAUNDRY_STATUS_META[liveLaundryCustomerToast.status].labelAr}</strong> —{' '}
                  {LAUNDRY_STATUS_META[liveLaundryCustomerToast.status].shortDescAr}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setLiveLaundryCustomerToast(null)}
              aria-label="إغلاق الإشعار"
              className="p-1 text-slate-400 hover:text-[#13202C] rounded cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              setLiveLaundryCustomerToast(null);
              setSanadLaundryInitialTab('my_orders');
              setActivePage('sanad_laundry');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold transition-colors cursor-pointer"
          >
            متابعة طلب الدراي كلين والسجاد
          </button>
        </div>
      )}

      {/* Live Water Tanker Driver Toast: New Dispatched Job Awaiting Acceptance */}
      {activeToastSlot === 'water_driver' &&
        isApprovedActiveWaterDriver &&
        liveWaterDriverToast && (
          <div
            role="status"
            aria-live="polite"
            className={`fixed left-4 right-4 sm:right-auto sm:w-[410px] z-40 rounded-2xl bg-white text-[#13202C] border border-emerald-300 shadow-2xl p-4 space-y-3 ${
              showMobileCartBar ? 'bottom-24 md:bottom-6' : 'bottom-5 sm:bottom-6'
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 border border-emerald-200 flex items-center justify-center shrink-0">
                  <Truck className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] font-bold text-emerald-700">
                    طلب توصيل مياه جديد من المشرف
                  </div>
                  <div className="font-display text-sm font-extrabold text-[#13202C] mt-0.5">
                    عربية {liveWaterDriverToast.capacityTons} طن — {liveWaterDriverToast.areaName}
                  </div>
                  <p className="text-xs text-slate-600 mt-1 font-mono-nums">
                    إجمالي {liveWaterDriverToast.finalPriceEgp.toLocaleString('ar-EG')} ج.م · صافيك
                    (92%):{' '}
                    <strong className="text-emerald-700">
                      {liveWaterDriverToast.driverNetEgp.toLocaleString('ar-EG')} ج.م
                    </strong>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setLiveWaterDriverToast(null)}
                aria-label="إغلاق الإشعار"
                className="p-1 text-slate-400 hover:text-[#13202C] rounded cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                setLiveWaterDriverToast(null);
                setSanadWaterInitialTab('driver_portal');
                setActivePage('sanad_water');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold transition-colors cursor-pointer"
            >
              عرض التفاصيل وقبول الطلب الآن
            </button>
          </div>
        )}

      {/* Live Account Security Alert Toast: Unrecognized Device or Geographic Location Login */}
      {activeToastSlot === 'security_login' && liveSecurityLoginToast && (
        <div
          role="alert"
          aria-live="assertive"
          className={`fixed left-4 right-4 sm:right-auto sm:w-[440px] z-50 rounded-2xl bg-rose-50 text-[#13202C] border border-rose-300 shadow-2xl p-4 space-y-3 ${
            showMobileCartBar ? 'bottom-24 md:bottom-6' : 'bottom-5 sm:bottom-6'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-rose-600 text-white flex items-center justify-center shrink-0">
                <ShieldAlert className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-extrabold text-rose-800">
                  تنبيه أمان فوري ·{' '}
                  {liveSecurityLoginToast.isNewDevice && liveSecurityLoginToast.isNewLocation
                    ? 'جهاز وموقع جغرافي جديد'
                    : liveSecurityLoginToast.isNewLocation
                      ? 'موقع جغرافي جديد'
                      : 'جهاز غير معروف مسبقاً'}
                </div>
                <div className="font-display text-sm font-extrabold text-[#13202C] mt-0.5">
                  تم تسجيل الدخول إلى حسابك من جهاز جديد
                </div>
                <p className="text-xs text-rose-950/90 mt-1 leading-relaxed">
                  <strong>{liveSecurityLoginToast.deviceName}</strong> ·{' '}
                  {liveSecurityLoginToast.locationLabel}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setLiveSecurityLoginToast(null)}
              aria-label="إغلاق تنبيه الأمان"
              className="p-1 text-rose-800/70 hover:text-[#13202C] rounded cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => {
                const uid = firebaseUser?.uid;
                const alertId = liveSecurityLoginToast.id;
                setLiveSecurityLoginToast(null);
                if (uid && alertId) {
                  void acknowledgeSecurityAlertLog(uid, alertId);
                }
              }}
              className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>هذا أنا (تأكيد)</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setLiveSecurityLoginToast(null);
                setActivePage('activity_log');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap"
            >
              <Laptop className="w-3.5 h-3.5" />
              <span>مراجعة الأجهزة وإخراجها</span>
            </button>
            {(userProfile?.email || firebaseUser?.email) && (
              <button
                type="button"
                onClick={() => {
                  const uid = firebaseUser?.uid ?? null;
                  const prefs = getSecurityAlertPreferences(
                    uid,
                    userProfile?.email || firebaseUser?.email
                  );
                  const recipient = (prefs.alertEmail || userProfile?.email || firebaseUser?.email || '').trim();
                  if (recipient) {
                    window.location.href = buildSecurityAlertMailtoHref({
                      recipientEmail: recipient,
                      deviceName: liveSecurityLoginToast.deviceName,
                      locationLabel: liveSecurityLoginToast.locationLabel,
                      detectedAtLabel: liveSecurityLoginToast.detectedAtLabel,
                      isNewDevice: liveSecurityLoginToast.isNewDevice,
                      isNewLocation: liveSecurityLoginToast.isNewLocation,
                    });
                    if (uid && liveSecurityLoginToast.id) {
                      void markSecurityAlertEmailStatus(uid, liveSecurityLoginToast.id, 'sent');
                    }
                  }
                }}
                className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-white hover:bg-rose-100 text-rose-900 border border-rose-300 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>تنبيه للبريد</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Remote Sign-Out Notice Banner (shown if this device was remotely revoked) */}
      {remoteRevokedNotice && (
        <div
          role="alert"
          className="fixed top-20 left-4 right-4 sm:left-auto sm:right-6 sm:w-[420px] z-50 rounded-2xl bg-[#13202C] text-white border border-rose-400/40 shadow-2xl p-4 flex items-start justify-between gap-3"
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <ShieldAlert className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
            <div className="text-xs leading-relaxed">
              <div className="font-display font-extrabold text-sm text-white">
                تم إنهاء الجلسة عن بُعد
              </div>
              <p className="text-slate-200 mt-1">{remoteRevokedNotice}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setRemoteRevokedNotice(null)}
            aria-label="إغلاق الإشعار"
            className="p-1 text-slate-300 hover:text-white cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Live Customer Proximity Alert Toast: Water Tanker Approaching Within Configured Distance */}
      {activeToastSlot === 'water_proximity' && liveWaterProximityToast && (
        <div
          role="alert"
          aria-live="assertive"
          className={`fixed left-4 right-4 sm:right-auto sm:w-[420px] z-40 rounded-2xl bg-amber-50 text-[#13202C] border border-amber-400 shadow-2xl p-4 space-y-3 ${
            showMobileCartBar ? 'bottom-24 md:bottom-6' : 'bottom-5 sm:bottom-6'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[#D97706] text-white flex items-center justify-center shrink-0">
                <BellRing className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-extrabold text-amber-800">
                  سند عربيات مياه · تنبيه اقتراب لحظي
                </div>
                <div className="font-display text-sm font-extrabold text-[#13202C] mt-0.5">
                  عربية المياه ({liveWaterProximityToast.req.capacityTons} طن) اقتربت منك الآن!
                </div>
                <p className="text-xs text-amber-950 mt-1 leading-relaxed font-mono-nums">
                  المسافة الحالية:{' '}
                  <strong>{formatProximityDistanceAr(liveWaterProximityToast.distanceMeters)}</strong>
                  {liveWaterProximityToast.etaMin
                    ? ` · الوصول خلال ~${liveWaterProximityToast.etaMin} دقيقة`
                    : ''}
                  {liveWaterProximityToast.req.assignedDriverName
                    ? ` · السائق: ${liveWaterProximityToast.req.assignedDriverName}`
                    : ''}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setLiveWaterProximityToast(null)}
              aria-label="إغلاق تنبيه الاقتراب"
              className="p-1 text-amber-800/70 hover:text-[#13202C] rounded cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setLiveWaterProximityToast(null);
                setSanadWaterInitialTab('my_requests');
                setActivePage('sanad_water');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="flex-1 py-2.5 px-3 rounded-xl bg-[#0369A1] hover:bg-[#075985] text-white text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap"
            >
              متابعة على الخريطة
            </button>
            {liveWaterProximityToast.req.assignedDriverPhone && (
              <a
                href={`tel:${liveWaterProximityToast.req.assignedDriverPhone}`}
                className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3.5 rounded-xl bg-[#13202C] hover:bg-[#1E3142] text-white text-xs font-extrabold transition-colors whitespace-nowrap shrink-0"
              >
                <Phone className="w-3.5 h-3.5" />
                <span>اتصال بالسائق</span>
              </a>
            )}
          </div>
        </div>
      )}

      {/* Live Customer Toast: Water Tanker Ready & Final Cost */}
      {activeToastSlot === 'water_customer' && liveWaterCustomerToast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed left-4 right-4 sm:right-auto sm:w-[410px] z-40 rounded-2xl bg-white text-[#13202C] border border-emerald-300 shadow-2xl p-4 space-y-3 ${
            showMobileCartBar ? 'bottom-24 md:bottom-6' : 'bottom-5 sm:bottom-6'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-sky-100 text-[#0369A1] border border-sky-200 flex items-center justify-center shrink-0">
                <Droplets className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-bold text-emerald-700">
                  سند عربيات مياه · تنبيه فوري
                </div>
                <div className="font-display text-sm font-extrabold text-[#13202C] mt-0.5">
                  {liveWaterCustomerToast.status === 'on_the_way'
                    ? `عربية المياه (${liveWaterCustomerToast.capacityTons} طن) في الطريق إليك الآن!`
                    : `عربية المياه (${liveWaterCustomerToast.capacityTons} طن) جاهزة للوصول إليك!`}
                </div>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  السائق: <strong>{liveWaterCustomerToast.assignedDriverName}</strong> · التكلفة
                  النهائية:{' '}
                  <strong className="font-mono-nums text-[#0369A1]">
                    {liveWaterCustomerToast.finalPriceEgp.toLocaleString('ar-EG')} ج.م
                  </strong>
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setLiveWaterCustomerToast(null)}
              aria-label="إغلاق الإشعار"
              className="p-1 text-slate-400 hover:text-[#13202C] rounded cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              setLiveWaterCustomerToast(null);
              setSanadWaterInitialTab('my_requests');
              setActivePage('sanad_water');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="w-full py-2.5 px-4 rounded-xl bg-[#0369A1] hover:bg-[#075985] text-white text-xs font-extrabold transition-colors cursor-pointer"
          >
            متابعة العربية والتواصل مع السائق
          </button>
        </div>
      )}

      {/* Live Site Owner & Supervisor Toast: New Sanad Gameya Subscription Request */}
      {activeToastSlot === 'gameya_sup' && isSupervisor && liveGameyaSupervisorToast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed left-4 right-4 sm:right-auto sm:w-[400px] z-40 rounded-2xl bg-gradient-to-l from-amber-50 via-white to-emerald-50/70 text-[#13202C] border border-amber-300 shadow-2xl p-4 space-y-3 ${
            showMobileCartBar ? 'bottom-24 md:bottom-6' : 'bottom-5 sm:bottom-6'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-amber-100 text-[#B45309] border border-amber-200 flex items-center justify-center shrink-0">
                <Coins className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-bold text-[#B45309]">
                  إشعار جديد للمالك والمشرفين · سند جمعية
                </div>
                <div className="font-display text-sm font-extrabold text-[#13202C] mt-0.5">
                  طلب انضمام من {liveGameyaSupervisorToast.fullName}
                </div>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  الشركة: <strong className="text-[#13202C]">{liveGameyaSupervisorToast.companyName}</strong>{' '}
                  · سهم{' '}
                  <strong className="font-mono-nums text-[#C86D24]">
                    {liveGameyaSupervisorToast.shareAmount.toLocaleString('ar-EG')} ج.م
                  </strong>{' '}
                  · قبض{' '}
                  <strong className="text-[#13202C]">
                    {liveGameyaSupervisorToast.payoutMonthLabel} (يوم {liveGameyaSupervisorToast.preferredPayoutDay})
                  </strong>
                  <br />
                  فودافون كاش:{' '}
                  <strong className="font-mono-nums text-rose-700" dir="ltr">
                    {liveGameyaSupervisorToast.vodafoneCashNumber}
                  </strong>
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setLiveGameyaSupervisorToast(null)}
              aria-label="إغلاق إشعار طلب الجمعية"
              className="p-1 text-slate-400 hover:text-[#13202C] rounded cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={gameyaApprovalBusyId === liveGameyaSupervisorToast.id}
              onClick={() => handleApproveGameyaRequest(liveGameyaSupervisorToast)}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>
                {gameyaApprovalBusyId === liveGameyaSupervisorToast.id
                  ? 'جاري الاعتماد...'
                  : 'موافقة على دخول العميل'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                setLiveGameyaSupervisorToast(null);
                handleOpenGameyaManage();
              }}
              className="px-3 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-[#13202C] text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
            >
              مراجعة
            </button>
          </div>
        </div>
      )}

      {/* Live Customer Toast: Sanad Gameya Approval / Status Update */}
      {activeToastSlot === 'gameya_customer' && liveGameyaCustomerToast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed left-4 right-4 sm:right-auto sm:w-96 z-40 rounded-2xl bg-gradient-to-l from-emerald-50 via-white to-amber-50/60 text-[#13202C] border border-emerald-300 shadow-2xl p-4 space-y-3 ${
            showMobileCartBar ? 'bottom-24 md:bottom-6' : 'bottom-5 sm:bottom-6'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 border border-emerald-200 flex items-center justify-center shrink-0">
                <Coins className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-bold text-emerald-700">
                  تحديث اشتراكك في سند جمعية · #{liveGameyaCustomerToast.subscriptionNumber}
                </div>
                <div className="font-display text-sm font-extrabold text-[#13202C] mt-0.5">
                  {GAMEYA_STATUS_META[liveGameyaCustomerToast.status].label}
                </div>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  {buildGameyaStatusAlertMessage(liveGameyaCustomerToast)}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setLiveGameyaCustomerToast(null)}
              aria-label="إغلاق إشعار سند جمعية"
              className="p-1 text-slate-400 hover:text-[#13202C] rounded cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              setLiveGameyaCustomerToast(null);
              handleOpenGameyaAlert();
            }}
            className="w-full px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors whitespace-nowrap cursor-pointer"
          >
            عرض اشتراكي في سند جمعية
          </button>
        </div>
      )}

      {/* Live Site Owner & Supervisor Toast: New Employee Verification Request */}
      {activeToastSlot === 'ver_sup' && isSupervisor && liveVerificationSupervisorToast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed left-4 right-4 sm:right-auto sm:w-[400px] z-40 rounded-2xl bg-gradient-to-l from-sky-50 via-white to-amber-50/70 text-[#13202C] border border-sky-300 shadow-2xl p-4 space-y-3 ${
            showMobileCartBar ? 'bottom-24 md:bottom-6' : 'bottom-5 sm:bottom-6'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-sky-100 text-sky-700 border border-sky-200 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-bold text-sky-800">
                  طلب توثيق حساب موظف جديد
                </div>
                <div className="font-display text-sm font-extrabold text-[#13202C] mt-0.5">
                  {liveVerificationSupervisorToast.fullName}
                </div>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  الشركة:{' '}
                  <strong className="text-[#13202C]">
                    {liveVerificationSupervisorToast.companyName}
                  </strong>
                  {liveVerificationSupervisorToast.employeeCode && (
                    <>
                      {' '}
                      · الكود الوظيفي:{' '}
                      <strong className="font-mono-nums">
                        {liveVerificationSupervisorToast.employeeCode}
                      </strong>
                    </>
                  )}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setLiveVerificationSupervisorToast(null)}
              aria-label="إغلاق إشعار التوثيق"
              className="p-1 text-slate-400 hover:text-[#13202C] rounded cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              setLiveVerificationSupervisorToast(null);
              handleOpenVerificationReview();
            }}
            className="w-full px-3 py-2 rounded-xl bg-[#13202C] hover:bg-[#C86D24] text-white text-xs font-bold transition-colors whitespace-nowrap cursor-pointer"
          >
            مراجعة الوجه والبطاقة والموافقة على الرصيد
          </button>
        </div>
      )}

      {/* Live Site Owner Exclusive Toast: User Account Suspended by Supervisor (Awaiting Confirmation or Lift) */}
      {activeToastSlot === 'user_suspension_owner' &&
        isSiteOwner &&
        liveUserSuspensionOwnerToast && (
          <div
            role="alert"
            aria-live="assertive"
            className={`fixed left-4 right-4 sm:right-auto sm:w-[420px] z-40 rounded-2xl bg-gradient-to-l from-rose-50 via-white to-amber-50/70 text-[#13202C] border-2 border-rose-400 shadow-2xl p-4 space-y-3 ${
              showMobileCartBar ? 'bottom-24 md:bottom-6' : 'bottom-5 sm:bottom-6'
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-700 border border-rose-300 flex items-center justify-center shrink-0">
                  <Ban className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] font-bold text-rose-800">
                    تنبيه للمالك · إيقاف حساب مستخدم بواسطة مشرف
                  </div>
                  <div className="font-display text-sm font-extrabold text-[#13202C] mt-0.5 truncate">
                    {liveUserSuspensionOwnerToast.fullName || liveUserSuspensionOwnerToast.email}
                  </div>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    المشرف:{' '}
                    <strong className="text-[#13202C]">
                      {liveUserSuspensionOwnerToast.suspendedByName || 'مشرف سند'}
                    </strong>
                    {liveUserSuspensionOwnerToast.suspensionReason && (
                      <>
                        <br />
                        السبب:{' '}
                        <strong className="text-rose-900">
                          {liveUserSuspensionOwnerToast.suspensionReason}
                        </strong>
                      </>
                    )}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setLiveUserSuspensionOwnerToast(null)}
                aria-label="إغلاق تنبيه تعليق الحساب"
                className="p-1 text-slate-400 hover:text-[#13202C] rounded cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={reviewingSuspensionUid === liveUserSuspensionOwnerToast.uid}
                onClick={() =>
                  void handleOwnerReviewUserSuspension(liveUserSuspensionOwnerToast, 'confirm')
                }
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold disabled:opacity-50 transition-colors cursor-pointer"
              >
                <Ban className="w-3.5 h-3.5" />
                <span>تأكيد الإيقاف</span>
              </button>
              <button
                type="button"
                disabled={reviewingSuspensionUid === liveUserSuspensionOwnerToast.uid}
                onClick={() =>
                  void handleOwnerReviewUserSuspension(liveUserSuspensionOwnerToast, 'lift')
                }
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-50 transition-colors cursor-pointer"
              >
                <UserCheck className="w-3.5 h-3.5" />
                <span>إلغاء التقييد</span>
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                setLiveUserSuspensionOwnerToast(null);
                setSupervisorInitialTab('users');
                setActivePage('supervisor');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="w-full px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#13202C] text-[11px] font-bold transition-colors cursor-pointer"
            >
              مراجعة كامل نشاط وملف المستخدم
            </button>
          </div>
        )}

      {/* Live Site Owner Exclusive Toast: Suspended / Escalated Customer Case from Supervisor */}
      {activeToastSlot === 'escalated_ver_owner' && isSiteOwner && liveEscalatedOwnerToast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed left-4 right-4 sm:right-auto sm:w-[400px] z-40 rounded-2xl bg-gradient-to-l from-orange-50 via-white to-amber-50/80 text-[#13202C] border border-orange-300 shadow-2xl p-4 space-y-3 ${
            showMobileCartBar ? 'bottom-24 md:bottom-6' : 'bottom-5 sm:bottom-6'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-orange-100 text-orange-700 border border-orange-300 flex items-center justify-center shrink-0">
                <ShieldAlert className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-bold text-orange-800">
                  إحالة عاجلة لصاحب الموقع · عملية عميل معلّقة
                </div>
                <div className="font-display text-sm font-extrabold text-[#13202C] mt-0.5">
                  {liveEscalatedOwnerToast.fullName}
                </div>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  الشركة:{' '}
                  <strong className="text-[#13202C]">{liveEscalatedOwnerToast.companyName}</strong>
                  {liveEscalatedOwnerToast.rejectionReason && (
                    <>
                      <br />
                      سبب التعليق:{' '}
                      <strong className="text-orange-900">
                        {liveEscalatedOwnerToast.rejectionReason}
                      </strong>
                    </>
                  )}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setLiveEscalatedOwnerToast(null)}
              aria-label="إغلاق إشعار الإحالة"
              className="p-1 text-slate-400 hover:text-[#13202C] rounded cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              setLiveEscalatedOwnerToast(null);
              handleOpenOwnerEscalations();
            }}
            className="w-full px-3 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold transition-colors whitespace-nowrap cursor-pointer"
          >
            فتح لوحة صاحب الموقع للبتّ النهائي
          </button>
        </div>
      )}

      {/* Live Supervisor / Site Owner Toast: New Sanad Clinic Doctor Registration Request */}
      {activeToastSlot === 'clinic_doctor_sup' &&
        isSupervisor &&
        liveClinicDoctorSupervisorToast && (
          <div
            role="status"
            aria-live="polite"
            className={`fixed left-4 right-4 sm:right-auto sm:w-96 z-40 rounded-2xl bg-gradient-to-l from-emerald-50 via-white to-teal-50/70 text-[#13202C] border-2 border-emerald-400 shadow-2xl p-4 space-y-3 ${
              showMobileCartBar ? 'bottom-24 md:bottom-6' : 'bottom-5 sm:bottom-6'
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 border border-emerald-300 flex items-center justify-center shrink-0">
                  <Stethoscope className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] font-bold text-emerald-800">
                    طلب إضافة دكتور جديد في سند عيادة
                  </div>
                  <div className="font-display text-sm font-extrabold text-[#13202C] mt-0.5 truncate">
                    {liveClinicDoctorSupervisorToast.doctorName}
                  </div>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    التخصص:{' '}
                    <strong className="text-[#13202C]">
                      {liveClinicDoctorSupervisorToast.specialty}
                    </strong>{' '}
                    · العيادة:{' '}
                    <strong className="font-mono-nums" dir="ltr">
                      {liveClinicDoctorSupervisorToast.clinicPhone}
                    </strong>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setLiveClinicDoctorSupervisorToast(null)}
                aria-label="إغلاق إشعار سند عيادة"
                className="p-1 text-slate-400 hover:text-[#13202C] rounded cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                setLiveClinicDoctorSupervisorToast(null);
                setSupervisorInitialTab('clinic');
                setActivePage('supervisor');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="w-full px-3 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold transition-colors whitespace-nowrap cursor-pointer"
            >
              مراجعة واعتماد الدكتور الآن
            </button>
          </div>
        )}

      {/* Live Clinic Doctor Toast: New Patient Booking Request Requiring Confirmation & Visit Time */}
      {activeToastSlot === 'clinic_booking_doctor' && liveDoctorClinicBookingToast && (
        <div
          role="status"
          aria-live="assertive"
          className={`fixed left-4 right-4 sm:right-auto sm:w-96 z-40 rounded-2xl bg-gradient-to-l from-amber-50 via-white to-emerald-50/70 text-[#13202C] border-2 border-emerald-500 shadow-2xl p-4 space-y-3 ${
            showMobileCartBar ? 'bottom-24 md:bottom-6' : 'bottom-5 sm:bottom-6'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                <BellRing className="w-5 h-5 animate-bounce" />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-extrabold text-emerald-800">
                  سند عيادة · طلب حجز جديد في عيادتك!
                </div>
                <div className="font-display text-sm font-extrabold text-[#13202C] mt-0.5 truncate">
                  المريض: {liveDoctorClinicBookingToast.patientName}
                </div>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  النوع:{' '}
                  <strong className="text-[#13202C]">
                    {CLINIC_VISIT_TYPE_LABELS[liveDoctorClinicBookingToast.visitType].label}
                  </strong>{' '}
                  · التاريخ المطلوب:{' '}
                  <strong className="font-mono-nums text-[#C86D24]">
                    {liveDoctorClinicBookingToast.preferredDate}
                  </strong>
                  <br />
                  الهاتف:{' '}
                  <strong className="font-mono-nums" dir="ltr">
                    {liveDoctorClinicBookingToast.patientPhone}
                  </strong>
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setLiveDoctorClinicBookingToast(null)}
              aria-label="إغلاق تنبيه الحجز الجديد"
              className="p-1 text-slate-400 hover:text-[#13202C] rounded cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              const targetBookingId = liveDoctorClinicBookingToast.id;
              setLiveDoctorClinicBookingToast(null);
              setClinicInitialSubTab('my_bookings');
              setClinicFocusBookingId(targetBookingId);
              setActivePage('sanad_clinic');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="w-full px-3 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold transition-colors whitespace-nowrap cursor-pointer"
          >
            تأكيد الحجز وتحديد ميعاد الزيارة للمريض
          </button>
        </div>
      )}

      {/* Live Patient Toast: Doctor Confirmed Appointment with Confirmed Visit Date & Time */}
      {activeToastSlot === 'clinic_booking_patient' && livePatientClinicConfirmedToast && (
        <div
          role="status"
          aria-live="assertive"
          className={`fixed left-4 right-4 sm:right-auto sm:w-96 z-40 rounded-2xl bg-gradient-to-l from-emerald-50 via-white to-teal-50/80 text-[#13202C] border-2 border-emerald-500 shadow-2xl p-4 space-y-3 ${
            showMobileCartBar ? 'bottom-24 md:bottom-6' : 'bottom-5 sm:bottom-6'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 border border-emerald-300 flex items-center justify-center shrink-0">
                <CalendarCheck2 className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-extrabold text-emerald-800">
                  سند عيادة · تم تأكيد حجزك من الدكتور ✓
                </div>
                <div className="font-display text-sm font-extrabold text-[#13202C] mt-0.5 truncate">
                  {livePatientClinicConfirmedToast.doctorName.startsWith('د.') ||
                  livePatientClinicConfirmedToast.doctorName.startsWith('د/')
                    ? livePatientClinicConfirmedToast.doctorName
                    : `د. ${livePatientClinicConfirmedToast.doctorName}`}{' '}
                  ({livePatientClinicConfirmedToast.doctorSpecialty})
                </div>
                <div className="mt-1.5 rounded-lg bg-emerald-600 text-white px-2.5 py-1.5 text-xs font-extrabold flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-amber-200 shrink-0" />
                    <span>ميعاد الزيارة:</span>
                  </span>
                  <span className="font-mono-nums">
                    {livePatientClinicConfirmedToast.confirmedVisitDate ||
                      livePatientClinicConfirmedToast.preferredDate}
                  </span>
                  {livePatientClinicConfirmedToast.confirmedVisitTime && (
                    <span className="text-amber-200">
                      · {livePatientClinicConfirmedToast.confirmedVisitTime}
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-600 mt-1.5 leading-relaxed">
                  رقم الحجز:{' '}
                  <strong className="font-mono-nums text-[#C86D24]">
                    {livePatientClinicConfirmedToast.bookingNumber}
                  </strong>{' '}
                  · {CLINIC_VISIT_TYPE_LABELS[livePatientClinicConfirmedToast.visitType].label}
                  {livePatientClinicConfirmedToast.statusNote ? (
                    <>
                      <br />
                      {livePatientClinicConfirmedToast.statusNote}
                    </>
                  ) : null}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                const targetId = livePatientClinicConfirmedToast.id;
                setLivePatientClinicConfirmedToast(null);
                void handleAcknowledgePatientClinicConfirmation(targetId);
              }}
              aria-label="إغلاق إشعار تأكيد الحجز"
              className="p-1 text-slate-400 hover:text-[#13202C] rounded cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const targetId = livePatientClinicConfirmedToast.id;
                setLivePatientClinicConfirmedToast(null);
                void handleAcknowledgePatientClinicConfirmation(targetId);
                setClinicInitialSubTab('my_bookings');
                setActivePage('sanad_clinic');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="flex-1 px-3 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold transition-colors whitespace-nowrap cursor-pointer"
            >
              عرض تفاصيل الحجز والميعاد
            </button>
            <button
              type="button"
              onClick={() => {
                const targetId = livePatientClinicConfirmedToast.id;
                setLivePatientClinicConfirmedToast(null);
                void handleAcknowledgePatientClinicConfirmation(targetId);
              }}
              className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold whitespace-nowrap cursor-pointer"
            >
              تم الاطلاع
            </button>
          </div>
        </div>
      )}

      {/* Live Supervisor / Site Owner Toast: New Customer Product or Meal Order */}
      {activeToastSlot === 'new_order_sup' && isSupervisor && liveNewOrderSupervisorToast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed left-4 right-4 sm:right-auto sm:w-96 z-40 rounded-2xl bg-gradient-to-l from-emerald-50 via-white to-teal-50/70 text-[#13202C] border-2 border-emerald-400 shadow-2xl p-4 space-y-3 ${
            showMobileCartBar ? 'bottom-24 md:bottom-6' : 'bottom-5 sm:bottom-6'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 border border-emerald-300 flex items-center justify-center shrink-0">
                <Package className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[11px] font-bold text-emerald-800">
                    طلب منتج جديد من عميل
                  </span>
                  <span className="text-[10px] font-mono-nums font-bold px-1.5 py-0.5 rounded bg-white border border-emerald-200 text-emerald-900">
                    #{liveNewOrderSupervisorToast.orderNumber}
                  </span>
                </div>
                <div className="font-display text-sm font-extrabold text-[#13202C] mt-0.5 truncate">
                  {liveNewOrderSupervisorToast.customerName}
                </div>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  الشركة:{' '}
                  <strong className="text-[#13202C]">
                    {liveNewOrderSupervisorToast.companyName}
                  </strong>{' '}
                  · {liveNewOrderSupervisorToast.items[0]?.name ?? 'منتجات'}
                  {liveNewOrderSupervisorToast.items.length > 1
                    ? ` + ${liveNewOrderSupervisorToast.items.length - 1} أصناف`
                    : ''}{' '}
                  — الإجمالي{' '}
                  <strong className="font-mono-nums text-emerald-800">
                    {formatEGP(liveNewOrderSupervisorToast.finalTotal)}
                  </strong>
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setLiveNewOrderSupervisorToast(null)}
              aria-label="إغلاق إشعار الطلب الجديد"
              className="p-1 text-slate-400 hover:text-[#13202C] rounded cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              setLiveNewOrderSupervisorToast(null);
              handleOpenSupervisorOrders();
            }}
            className="w-full px-3 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold transition-colors whitespace-nowrap cursor-pointer"
          >
            فتح وإدارة الطلب الآن
          </button>
        </div>
      )}

      {/* Live Merchant Toast: New Customer Order on Merchant's Products (Recurring Alert until Accepted) */}
      {activeToastSlot === 'merchant_order' && myMerchant?.status === 'approved' && liveMerchantOrderToast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed left-4 right-4 sm:right-auto sm:w-96 z-50 rounded-2xl bg-gradient-to-l from-amber-50 via-white to-emerald-50/60 text-[#13202C] border-2 border-[#C86D24] shadow-2xl p-4 space-y-3 ${
            showMobileCartBar ? 'bottom-24 md:bottom-6' : 'bottom-5 sm:bottom-6'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[#13202C] text-[#F59E0B] flex items-center justify-center shrink-0 animate-pulse">
                <BellRing className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[11px] font-bold text-[#C86D24]">
                    طلب جديد بانتظار قبولك!
                  </span>
                  <span className="text-[10px] font-mono-nums font-bold px-1.5 py-0.5 rounded bg-white border border-amber-200 text-[#13202C]">
                    #{liveMerchantOrderToast.orderNumber}
                  </span>
                </div>
                <div className="font-display text-sm font-extrabold text-[#13202C] mt-0.5 truncate">
                  {liveMerchantOrderToast.items[0]?.name ?? 'منتجات متجرك'}
                  {liveMerchantOrderToast.items.length > 1
                    ? ` + ${liveMerchantOrderToast.items.length - 1} أصناف`
                    : ''}
                </div>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  إجمالي القطع:{' '}
                  <strong className="font-mono-nums text-[#13202C]">
                    {liveMerchantOrderToast.totalUnits}
                  </strong>{' '}
                  — التكلفة المستحقة لك:{' '}
                  <strong className="font-mono-nums text-emerald-800">
                    {formatEGP(liveMerchantOrderToast.merchantCostTotal)}
                  </strong>
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setPartnerAlertMuted((prev) => !prev)}
                title={partnerAlertMuted ? 'تشغيل صوت التنبيه المتكرر' : 'كتم صوت التنبيه المتكرر'}
                aria-label={partnerAlertMuted ? 'تشغيل صوت التنبيه' : 'كتم صوت التنبيه'}
                className={`p-1.5 rounded-lg border cursor-pointer transition-colors ${
                  partnerAlertMuted
                    ? 'bg-slate-100 border-slate-200 text-slate-500'
                    : 'bg-amber-100 border-amber-200 text-[#9A4E12]'
                }`}
              >
                {partnerAlertMuted ? (
                  <VolumeX className="w-3.5 h-3.5" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setLiveMerchantOrderToast(null)}
                aria-label="إغلاق إشعار الطلب الوارد"
                className="p-1 text-slate-400 hover:text-[#13202C] rounded cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                const targetId = liveMerchantOrderToast.id;
                setLiveMerchantOrderToast(null);
                setMerchantInitialTab('orders');
                setActivePage('merchant');
                window.scrollTo({ top: 0, behavior: 'smooth' });
                void updateDoc(doc(db, 'merchantOrders', targetId), {
                  merchantSeen: true,
                  updatedAt: serverTimestamp(),
                }).catch(() => {});
              }}
              className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold transition-colors whitespace-nowrap cursor-pointer"
            >
              قبول وبدء التجهيز ✓
            </button>
            <button
              type="button"
              onClick={() => {
                setLiveMerchantOrderToast(null);
                setMerchantInitialTab('orders');
                setActivePage('merchant');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="px-3 py-2 rounded-xl bg-[#13202C] hover:bg-[#1E3142] text-white text-xs font-bold transition-colors whitespace-nowrap cursor-pointer"
            >
              عرض التفاصيل
            </button>
          </div>
        </div>
      )}

      {/* Live Delivery Courier Toast: New Assigned Order (Recurring Alert until Accepted) */}
      {activeToastSlot === 'courier_order' && myCourier?.active && liveCourierOrderToast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed left-4 right-4 sm:right-auto sm:w-[420px] z-50 rounded-2xl bg-gradient-to-l from-amber-50 via-white to-sky-50/70 text-[#13202C] border-2 border-[#C86D24] shadow-2xl p-4 space-y-3 ${
            showMobileCartBar ? 'bottom-24 md:bottom-6' : 'bottom-5 sm:bottom-6'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[#C86D24] text-white flex items-center justify-center shrink-0 shadow-xs animate-pulse">
                <Bike className="w-5 h-5" />
              </div>
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[11px] font-extrabold text-[#C86D24]">
                    طلبية توصيل جديدة — اقبل خلال 90 ثانية!
                  </span>
                  <span className="text-[10px] font-mono-nums font-bold px-1.5 py-0.5 rounded bg-white border border-amber-200 text-[#13202C]">
                    #{liveCourierOrderToast.orderNumber}
                  </span>
                </div>
                <div className="font-display text-sm font-extrabold text-[#13202C] truncate">
                  {liveCourierOrderToast.customerName} · {liveCourierOrderToast.totalUnits} قطعة
                </div>
                <div className="flex items-start gap-1 text-xs text-slate-700 leading-snug">
                  <Store className="w-3.5 h-3.5 text-[#C86D24] shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-[#13202C]">الاستلام من:</strong>{' '}
                    {formatPickupSourcesShort(liveCourierOrderToast)}
                  </span>
                </div>
                <div className="flex items-start gap-1 text-xs text-slate-600 leading-snug">
                  <MapPin className="w-3.5 h-3.5 text-sky-600 shrink-0 mt-0.5" />
                  <span className="line-clamp-2">
                    <strong className="text-[#13202C]">العنوان:</strong>{' '}
                    {liveCourierOrderToast.detailedAddress}
                  </span>
                </div>
                <div className="text-[11px] font-bold text-emerald-800">
                  {liveCourierOrderToast.paymentMethod === 'cod'
                    ? `💵 مطلوب تحصيل كاش: ${formatEGP(liveCourierOrderToast.finalTotal)}`
                    : liveCourierOrderToast.paymentMethod === 'instapay_wallet'
                      ? `📱 تحويل إنستا باي / محفظة إلكترونية (لا يُحصّل كاش)`
                      : liveCourierOrderToast.paymentMethod === 'visa'
                        ? `💳 دفع إلكتروني بالبطاقة (Paymob — لا يُحصّل كاش)`
                        : `💳 دفع آجل / تقسيط (لا يُحصّل كاش)`}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setPartnerAlertMuted((prev) => !prev)}
                title={partnerAlertMuted ? 'تشغيل صوت التنبيه المتكرر' : 'كتم صوت التنبيه المتكرر'}
                aria-label={partnerAlertMuted ? 'تشغيل صوت التنبيه' : 'كتم صوت التنبيه'}
                className={`p-1.5 rounded-lg border cursor-pointer transition-colors ${
                  partnerAlertMuted
                    ? 'bg-slate-100 border-slate-200 text-slate-500'
                    : 'bg-amber-100 border-amber-200 text-[#9A4E12]'
                }`}
              >
                {partnerAlertMuted ? (
                  <VolumeX className="w-3.5 h-3.5" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setLiveCourierOrderToast(null)}
                aria-label="إغلاق إشعار الطلبية الجديدة"
                className="p-1 text-slate-400 hover:text-[#13202C] rounded cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                const targetId = liveCourierOrderToast.id;
                setLiveCourierOrderToast(null);
                setActivePage('courier');
                window.scrollTo({ top: 0, behavior: 'smooth' });
                void updateDoc(doc(db, 'orders', targetId), {
                  courierSeen: true,
                  updatedAt: serverTimestamp(),
                }).catch(() => {});
              }}
              className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold transition-colors whitespace-nowrap cursor-pointer"
            >
              قبول وفتح الطلبية ✓
            </button>
            <button
              type="button"
              onClick={() => {
                const targetId = liveCourierOrderToast.id;
                setLiveCourierOrderToast(null);
                void updateDoc(doc(db, 'orders', targetId), {
                  courierSeen: true,
                  updatedAt: serverTimestamp(),
                }).catch(() => {});
              }}
              className="px-3 py-2 rounded-xl bg-[#13202C] hover:bg-[#1E3142] text-white text-xs font-bold transition-colors whitespace-nowrap cursor-pointer"
            >
              تأكيد الاستلام ✓
            </button>
          </div>
        </div>
      )}

      {/* Live Courier Toast: New Sanad Wassali Talab Errand Awaiting Approval */}
      {activeToastSlot === 'courier_errand' && myCourier?.active && liveCourierErrandToast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed left-4 right-4 sm:right-auto sm:w-[420px] z-50 rounded-2xl bg-gradient-to-l from-orange-50 via-white to-amber-50/70 text-[#13202C] border-2 border-[#C86D24] shadow-2xl p-4 space-y-3 ${
            showMobileCartBar ? 'bottom-24 md:bottom-6' : 'bottom-5 sm:bottom-6'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[#C86D24] text-white flex items-center justify-center shrink-0 shadow-xs animate-pulse">
                <Bike className="w-5 h-5" />
              </div>
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[11px] font-extrabold text-[#C86D24]">
                    طلب «سند وصلي طلب» جديد — بانتظار موافقتك!
                  </span>
                  <span className="text-[10px] font-mono-nums font-bold px-1.5 py-0.5 rounded bg-white border border-amber-200 text-[#13202C]">
                    #{liveCourierErrandToast.errandNumber}
                  </span>
                </div>
                <div className="font-display text-sm font-extrabold text-[#13202C] line-clamp-1">
                  {liveCourierErrandToast.itemNotes}
                </div>
                <div className="text-xs text-slate-600 line-clamp-2">
                  <strong className="text-[#13202C]">إلى:</strong> {liveCourierErrandToast.recipientName} — {liveCourierErrandToast.recipientAddress}
                </div>
                <div className="text-[11px] font-extrabold text-emerald-800">
                  التحصيل: {formatEGP(liveCourierErrandToast.finalCustomerFee)} · أجر التوصيل: {formatEGP(liveCourierErrandToast.deliveryFeeBase)}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setLiveCourierErrandToast(null)}
              aria-label="إغلاق إشعار سند وصلي طلب"
              className="p-1 text-slate-400 hover:text-[#13202C] rounded cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                const targetId = liveCourierErrandToast.id;
                setLiveCourierErrandToast(null);
                setCourierInitialTab('errands');
                setActivePage('courier');
                window.scrollTo({ top: 0, behavior: 'smooth' });
                void updateDoc(doc(db, 'errandDeliveries', targetId), {
                  status: 'courier_accepted',
                  courierSeen: true,
                  customerNotified: false,
                  courierAcceptedAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
                }).catch(() => {});
              }}
              className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold transition-colors whitespace-nowrap cursor-pointer"
            >
              الموافقة على الطلب ✓
            </button>
            <button
              type="button"
              onClick={() => {
                setLiveCourierErrandToast(null);
                setCourierInitialTab('errands');
                setActivePage('courier');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="px-3 py-2 rounded-xl bg-[#13202C] hover:bg-[#1E3142] text-white text-xs font-bold transition-colors whitespace-nowrap cursor-pointer"
            >
              فتح تفاصيل الطلب
            </button>
          </div>
        </div>
      )}

      {/* Live Supervisor / Owner Toast: New Sanad Wassali Talab Errand Request */}
      {activeToastSlot === 'errand_sup' && isSupervisor && liveErrandSupervisorToast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed left-4 right-4 sm:right-auto sm:w-[410px] z-50 rounded-2xl bg-[#13202C] text-white border-2 border-[#C86D24] shadow-2xl p-4 space-y-3 ${
            showMobileCartBar ? 'bottom-24 md:bottom-6' : 'bottom-5 sm:bottom-6'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[#C86D24] text-white flex items-center justify-center shrink-0">
                <Bike className="w-5 h-5" />
              </div>
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[11px] font-extrabold text-[#FCD34D]">
                    طلب «سند وصلي طلب» جديد للإشراف
                  </span>
                  <span className="text-[10px] font-mono-nums font-bold px-1.5 py-0.5 rounded bg-white/15 text-white">
                    #{liveErrandSupervisorToast.errandNumber}
                  </span>
                </div>
                <div className="font-display text-sm font-extrabold truncate">
                  {liveErrandSupervisorToast.customerName} ← {liveErrandSupervisorToast.recipientName}
                </div>
                <p className="text-xs text-slate-300 line-clamp-2">
                  {liveErrandSupervisorToast.itemNotes}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setLiveErrandSupervisorToast(null)}
              aria-label="إغلاق إشعار وصلي طلب"
              className="p-1 text-slate-400 hover:text-white rounded cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              const targetId = liveErrandSupervisorToast.id;
              setLiveErrandSupervisorToast(null);
              setSupervisorInitialTab('errands');
              setActivePage('supervisor');
              window.scrollTo({ top: 0, behavior: 'smooth' });
              void updateDoc(doc(db, 'errandDeliveries', targetId), {
                supervisorSeen: true,
                updatedAt: serverTimestamp(),
              }).catch(() => {});
            }}
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-xs font-extrabold transition-colors cursor-pointer"
          >
            اختيار الدليفري وتسعير التوصيل الآن ←
          </button>
        </div>
      )}

      {/* Live Supervisor / Owner Toast: New Sanad Car Driver Application */}
      {activeToastSlot === 'car_driver_sup' && isSupervisor && liveCarDriverSupervisorToast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed left-4 right-4 sm:right-auto sm:w-[410px] z-50 rounded-2xl bg-[#13202C] text-white border-2 border-sky-400 shadow-2xl p-4 space-y-3 ${
            showMobileCartBar ? 'bottom-24 md:bottom-6' : 'bottom-5 sm:bottom-6'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-sky-600 text-white flex items-center justify-center shrink-0">
                <Car className="w-5 h-5" />
              </div>
              <div className="min-w-0 space-y-1">
                <div className="text-[11px] font-extrabold text-sky-300">
                  طلب انضمام صاحب سيارة جديد — «سند كار»
                </div>
                <div className="font-display text-sm font-extrabold truncate">
                  {liveCarDriverSupervisorToast.driverName}
                </div>
                <p className="text-xs text-slate-300 truncate">
                  {liveCarDriverSupervisorToast.carBrandModel} · لوحة: {liveCarDriverSupervisorToast.plateNumber}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setLiveCarDriverSupervisorToast(null)}
              aria-label="إغلاق إشعار سند كار"
              className="p-1 text-slate-400 hover:text-white rounded cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setLiveCarDriverSupervisorToast(null);
              setSupervisorInitialTab('sanad_car');
              setActivePage('supervisor');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="w-full px-3.5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-extrabold transition-colors cursor-pointer"
          >
            مراجعة الطلب والموافقة الآن ←
          </button>
        </div>
      )}

      {/* Live Supervisor / Owner Toast: New Sanad Car Inter-Governorate Trip Request or Customer Confirmation */}
      {activeToastSlot === 'car_intercity_sup' && isSupervisor && liveCarIntercitySupervisorToast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed left-4 right-4 sm:right-auto sm:w-[415px] z-50 rounded-2xl bg-[#13202C] text-white border-2 border-sky-400 shadow-2xl p-4 space-y-3 ${
            showMobileCartBar ? 'bottom-24 md:bottom-6' : 'bottom-5 sm:bottom-6'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-sky-600 text-white flex items-center justify-center shrink-0">
                <Car className="w-5 h-5" />
              </div>
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[11px] font-extrabold text-sky-300">
                    {liveCarIntercitySupervisorToast.status === 'confirmed'
                      ? 'العميل أكّد حجز توصيل المحافظات!'
                      : liveCarIntercitySupervisorToast.status === 'cancelled'
                        ? 'تم إلغاء حجز توصيل المحافظات'
                        : 'طلب توصيل للمحافظات (ملاكي) جديد'}
                  </span>
                  <span className="text-[10px] font-mono-nums font-bold px-1.5 py-0.5 rounded bg-white/15 text-white">
                    #{liveCarIntercitySupervisorToast.requestNumber}
                  </span>
                </div>
                <div className="font-display text-sm font-extrabold truncate">
                  {liveCarIntercitySupervisorToast.customerName} ← {liveCarIntercitySupervisorToast.destinationGovernorate}
                </div>
                <p className="text-xs text-slate-300 font-mono-nums">
                  {liveCarIntercitySupervisorToast.travelDate} • الساعة {liveCarIntercitySupervisorToast.travelTime}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setLiveCarIntercitySupervisorToast(null)}
              aria-label="إغلاق إشعار توصيل المحافظات"
              className="p-1 text-slate-400 hover:text-white rounded cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              const targetId = liveCarIntercitySupervisorToast.id;
              setLiveCarIntercitySupervisorToast(null);
              setSupervisorInitialTab('sanad_car');
              setActivePage('supervisor');
              window.scrollTo({ top: 0, behavior: 'smooth' });
              void updateDoc(doc(db, 'carIntercityRequests', targetId), {
                supervisorSeen: true,
                updatedAt: serverTimestamp(),
              }).catch(() => {});
            }}
            className="w-full px-3.5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-extrabold transition-colors cursor-pointer"
          >
            الرد بالتسعيرة الفورية وإدارة الحجز ←
          </button>
        </div>
      )}

      {/* Live Customer Toast: Sanad Car Inter-Governorate Instant Quote or Confirmation (Shows ONLY customerTotalEgp) */}
      {activeToastSlot === 'car_intercity_customer' && liveCustomerIntercityToast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed left-4 right-4 sm:right-auto sm:w-[405px] z-50 rounded-2xl bg-white text-[#13202C] border-2 border-sky-500 shadow-2xl p-4 space-y-3 ${
            showMobileCartBar ? 'bottom-24 md:bottom-6' : 'bottom-5 sm:bottom-6'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-sky-600 text-white flex items-center justify-center shrink-0">
                <Car className="w-5 h-5" />
              </div>
              <div className="min-w-0 space-y-1">
                <div className="text-[11px] font-extrabold text-sky-700">
                  {liveCustomerIntercityToast.status === 'confirmed'
                    ? 'تم تأكيد حجز توصيل المحافظات!'
                    : liveCustomerIntercityToast.status === 'completed'
                      ? 'تمت رحلة المحافظات بنجاح!'
                      : 'وصلتك التسعيرة الفورية لرحلة المحافظات!'}
                </div>
                <div className="text-xs font-bold text-[#13202C]">
                  إلى {liveCustomerIntercityToast.destinationGovernorate} ({liveCustomerIntercityToast.travelDate})
                </div>
                {liveCustomerIntercityToast.customerTotalEgp > 0 && (
                  <div className="text-xs font-extrabold text-[#C86D24]">
                    إجمالي المطلوب دفعه: {formatEGP(liveCustomerIntercityToast.customerTotalEgp)}
                  </div>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                const targetId = liveCustomerIntercityToast.id;
                setLiveCustomerIntercityToast(null);
                void updateDoc(doc(db, 'carIntercityRequests', targetId), {
                  customerNotified: true,
                  updatedAt: serverTimestamp(),
                }).catch(() => {});
              }}
              aria-label="إغلاق إشعار رحلة المحافظات"
              className="p-1 text-slate-400 hover:text-[#13202C] rounded cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              const targetId = liveCustomerIntercityToast.id;
              setLiveCustomerIntercityToast(null);
              setSanadCarInitialTab('intercity');
              setActivePage('sanad_car');
              window.scrollTo({ top: 0, behavior: 'smooth' });
              void updateDoc(doc(db, 'carIntercityRequests', targetId), {
                customerNotified: true,
                updatedAt: serverTimestamp(),
              }).catch(() => {});
            }}
            className="w-full px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-extrabold transition-colors cursor-pointer"
          >
            {liveCustomerIntercityToast.status === 'quoted'
              ? 'مراجعة السعر وتأكيد الحجز الآن ←'
              : 'عرض تفاصيل الحجز ←'}
          </button>
        </div>
      )}

      {/* Live Supervisor Toast: New Sanad Roadside Breakdown Request */}
      {activeToastSlot === 'roadside_request_sup' && isSupervisor && liveRoadsideRequestSupervisorToast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed left-4 right-4 sm:right-auto sm:w-[415px] z-50 rounded-2xl bg-[#13202C] text-white border-2 border-[#C86D24] shadow-2xl p-4 space-y-3 ${
            showMobileCartBar ? 'bottom-24 md:bottom-6' : 'bottom-5 sm:bottom-6'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[#C86D24] text-white flex items-center justify-center shrink-0">
                <Truck className="w-5 h-5" />
              </div>
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[11px] font-extrabold text-amber-300">
                    {liveRoadsideRequestSupervisorToast.status === 'dispatched'
                      ? 'العميل أكّد طلب الإنقاذ — انطلاق فوري!'
                      : 'بلاغ «سند إنقاذ طريق» جديد الآن!'}
                  </span>
                  <span className="text-[10px] font-mono-nums font-bold px-1.5 py-0.5 rounded bg-white/15 text-white">
                    {liveRoadsideRequestSupervisorToast.requestNumber}
                  </span>
                </div>
                <div className="font-display text-sm font-extrabold truncate">
                  {ROADSIDE_SERVICE_META[liveRoadsideRequestSupervisorToast.serviceType]?.shortLabel} ·{' '}
                  {liveRoadsideRequestSupervisorToast.customerName}
                </div>
                <p className="text-xs text-slate-300 truncate">
                  {liveRoadsideRequestSupervisorToast.corridorLabel}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setLiveRoadsideRequestSupervisorToast(null)}
              aria-label="إغلاق إشعار إنقاذ الطريق"
              className="p-1 text-slate-400 hover:text-white rounded cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              const targetId = liveRoadsideRequestSupervisorToast.id;
              setLiveRoadsideRequestSupervisorToast(null);
              setSupervisorInitialTab('sanad_roadside');
              setActivePage('supervisor');
              window.scrollTo({ top: 0, behavior: 'smooth' });
              void updateDoc(doc(db, 'roadsideRequests', targetId), {
                supervisorSeen: true,
                updatedAt: serverTimestamp(),
              }).catch(() => {});
            }}
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#C86D24] hover:bg-[#b05c1c] text-white text-xs font-extrabold transition-colors cursor-pointer"
          >
            فتح غرفة العمليات وتوجيه أقرب ونش ←
          </button>
        </div>
      )}

      {/* Live Supervisor Toast: New Roadside Winch/Technician Provider Application */}
      {activeToastSlot === 'roadside_provider_sup' && isSupervisor && liveRoadsideProviderSupervisorToast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed left-4 right-4 sm:right-auto sm:w-[415px] z-50 rounded-2xl bg-[#13202C] text-white border-2 border-amber-400 shadow-2xl p-4 space-y-3 ${
            showMobileCartBar ? 'bottom-24 md:bottom-6' : 'bottom-5 sm:bottom-6'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-amber-600 text-white flex items-center justify-center shrink-0">
                <Truck className="w-5 h-5" />
              </div>
              <div className="min-w-0 space-y-1">
                <div className="text-[11px] font-extrabold text-amber-300">
                  طلب انضمام صاحب ونش / فني إنقاذ جديد
                </div>
                <div className="font-display text-sm font-extrabold truncate">
                  {liveRoadsideProviderSupervisorToast.providerName}
                </div>
                <p className="text-xs text-slate-300 truncate">
                  {liveRoadsideProviderSupervisorToast.vehicleModel} ({liveRoadsideProviderSupervisorToast.plateNumber})
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setLiveRoadsideProviderSupervisorToast(null)}
              aria-label="إغلاق إشعار انضمام وحدة الإنقاذ"
              className="p-1 text-slate-400 hover:text-white rounded cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              setLiveRoadsideProviderSupervisorToast(null);
              setSupervisorInitialTab('sanad_roadside');
              setActivePage('supervisor');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="w-full px-3.5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold transition-colors cursor-pointer"
          >
            مراجعة واعتماد وحدة الإنقاذ الآن ←
          </button>
        </div>
      )}

      {/* Live Customer Toast: Sanad Roadside Live Updates (ONLY shows customerTotalEgp, zero mention of 10%) */}
      {activeToastSlot === 'roadside_customer' && liveCustomerRoadsideToast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed left-4 right-4 sm:right-auto sm:w-[405px] z-50 rounded-2xl bg-white text-[#13202C] border-2 border-[#C86D24] shadow-2xl p-4 space-y-3 ${
            showMobileCartBar ? 'bottom-24 md:bottom-6' : 'bottom-5 sm:bottom-6'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[#C86D24] text-white flex items-center justify-center shrink-0">
                <Truck className="w-5 h-5" />
              </div>
              <div className="min-w-0 space-y-1">
                <div className="text-[11px] font-extrabold text-[#C86D24]">
                  {liveCustomerRoadsideToast.status === 'quoted'
                    ? 'وصلت التسعيرة الفورية لبلاغ الإنقاذ!'
                    : liveCustomerRoadsideToast.status === 'dispatched'
                      ? 'وحدة الإنقاذ في الطريق إليك الآن!'
                      : liveCustomerRoadsideToast.status === 'arrived'
                        ? 'وصلت وحدة الإنقاذ إلى موقع سيارتك!'
                        : liveCustomerRoadsideToast.status === 'working'
                          ? 'جاري تنفيذ الإنقاذ / السحب الآن'
                          : 'تم إنقاذ سيارتك بنجاح!'}
                </div>
                <div className="text-xs font-bold text-[#13202C]">
                  {ROADSIDE_SERVICE_META[liveCustomerRoadsideToast.serviceType]?.shortLabel} ·{' '}
                  {liveCustomerRoadsideToast.requestNumber}
                </div>
                {liveCustomerRoadsideToast.customerTotalEgp > 0 && (
                  <div className="text-xs font-extrabold text-emerald-700">
                    الإجمالي المطلوب: {formatEGP(liveCustomerRoadsideToast.customerTotalEgp)}
                  </div>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                const targetId = liveCustomerRoadsideToast.id;
                setLiveCustomerRoadsideToast(null);
                void updateDoc(doc(db, 'roadsideRequests', targetId), {
                  customerNotified: true,
                  updatedAt: serverTimestamp(),
                }).catch(() => {});
              }}
              aria-label="إغلاق إشعار إنقاذ الطريق"
              className="p-1 text-slate-400 hover:text-[#13202C] rounded cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              const targetId = liveCustomerRoadsideToast.id;
              setLiveCustomerRoadsideToast(null);
              setSanadRoadsideInitialTab('request');
              setActivePage('sanad_roadside');
              window.scrollTo({ top: 0, behavior: 'smooth' });
              void updateDoc(doc(db, 'roadsideRequests', targetId), {
                customerNotified: true,
                updatedAt: serverTimestamp(),
              }).catch(() => {});
            }}
            className="w-full px-3.5 py-2 rounded-xl bg-[#C86D24] hover:bg-[#b05c1c] text-white text-xs font-extrabold transition-colors cursor-pointer"
          >
            {liveCustomerRoadsideToast.status === 'quoted'
              ? 'مراجعة السعر وتأكيد انطلاق الوحدة ←'
              : 'متابعة حالة الإنقاذ مباشرة ←'}
          </button>
        </div>
      )}

      {/* Live Supervisor Toast: New Sanad Craftsman Maintenance Request */}
      {activeToastSlot === 'craftsman_request_sup' && isSupervisor && liveCraftsmanRequestSupervisorToast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed left-4 right-4 sm:right-auto sm:w-[415px] z-50 rounded-2xl bg-[#13202C] text-white border-2 border-emerald-500 shadow-2xl p-4 space-y-3 ${
            showMobileCartBar ? 'bottom-24 md:bottom-6' : 'bottom-5 sm:bottom-6'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                <Wrench className="w-5 h-5" />
              </div>
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[11px] font-extrabold text-emerald-300">
                    {liveCraftsmanRequestSupervisorToast.status === 'assigned'
                      ? 'العميل أكّد طلب الصيانة — جاهز للتنفيذ!'
                      : 'طلب «سند صنايعي» جديد الآن!'}
                  </span>
                  <span className="text-[10px] font-mono-nums font-bold px-1.5 py-0.5 rounded bg-white/15 text-white">
                    {liveCraftsmanRequestSupervisorToast.requestNumber}
                  </span>
                </div>
                <div className="font-display text-sm font-extrabold truncate">
                  {CRAFTSMAN_TRADE_META[liveCraftsmanRequestSupervisorToast.trade]?.shortLabel} ·{' '}
                  {liveCraftsmanRequestSupervisorToast.customerName}
                </div>
                <p className="text-xs text-slate-300 truncate">
                  {liveCraftsmanRequestSupervisorToast.areaLabel} — {liveCraftsmanRequestSupervisorToast.problemDescription}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setLiveCraftsmanRequestSupervisorToast(null)}
              aria-label="إغلاق إشعار سند صنايعي"
              className="p-1 text-slate-400 hover:text-white rounded cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              const targetId = liveCraftsmanRequestSupervisorToast.id;
              setLiveCraftsmanRequestSupervisorToast(null);
              setSupervisorInitialTab('sanad_craftsman');
              setActivePage('supervisor');
              window.scrollTo({ top: 0, behavior: 'smooth' });
              void updateDoc(doc(db, 'craftsmanRequests', targetId), {
                supervisorSeen: true,
                updatedAt: serverTimestamp(),
              }).catch(() => {});
            }}
            className="w-full px-3.5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold transition-colors cursor-pointer"
          >
            فتح إدارة «سند صنايعي» وتسعير الطلب ←
          </button>
        </div>
      )}

      {/* Live Supervisor Toast: New Sanad Craftsman Technician Application */}
      {activeToastSlot === 'craftsman_provider_sup' && isSupervisor && liveCraftsmanProviderSupervisorToast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed left-4 right-4 sm:right-auto sm:w-[415px] z-50 rounded-2xl bg-[#13202C] text-white border-2 border-emerald-400 shadow-2xl p-4 space-y-3 ${
            showMobileCartBar ? 'bottom-24 md:bottom-6' : 'bottom-5 sm:bottom-6'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                <Wrench className="w-5 h-5" />
              </div>
              <div className="min-w-0 space-y-1">
                <div className="text-[11px] font-extrabold text-emerald-300">
                  طلب انضمام صنايعي / فني جديد
                </div>
                <div className="font-display text-sm font-extrabold truncate">
                  {liveCraftsmanProviderSupervisorToast.craftsmanName}
                </div>
                <p className="text-xs text-slate-300 truncate">
                  {CRAFTSMAN_TRADE_META[liveCraftsmanProviderSupervisorToast.primaryTrade]?.shortLabel} · خبرة{' '}
                  {liveCraftsmanProviderSupervisorToast.yearsExperience} سنوات
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setLiveCraftsmanProviderSupervisorToast(null)}
              aria-label="إغلاق إشعار انضمام الصنايعي"
              className="p-1 text-slate-400 hover:text-white rounded cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              setLiveCraftsmanProviderSupervisorToast(null);
              setSupervisorInitialTab('sanad_craftsman');
              setActivePage('supervisor');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="w-full px-3.5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold transition-colors cursor-pointer"
          >
            مراجعة واعتماد الصنايعي الآن ←
          </button>
        </div>
      )}

      {/* Live Customer Toast: Sanad Craftsman Live Updates (ONLY shows customerTotalEgp, zero mention of 10%) */}
      {activeToastSlot === 'craftsman_customer' && liveCustomerCraftsmanToast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed left-4 right-4 sm:right-auto sm:w-[405px] z-50 rounded-2xl bg-white text-[#13202C] border-2 border-emerald-600 shadow-2xl p-4 space-y-3 ${
            showMobileCartBar ? 'bottom-24 md:bottom-6' : 'bottom-5 sm:bottom-6'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-emerald-700 text-white flex items-center justify-center shrink-0">
                <Wrench className="w-5 h-5" />
              </div>
              <div className="min-w-0 space-y-1">
                <div className="text-[11px] font-extrabold text-emerald-700">
                  {liveCustomerCraftsmanToast.status === 'quoted'
                    ? 'وصلت التسعيرة لطلب الصيانة!'
                    : liveCustomerCraftsmanToast.status === 'assigned'
                      ? 'تم تكليف صنايعي معتمد لطلبك!'
                      : liveCustomerCraftsmanToast.status === 'on_the_way'
                        ? 'الصنايعي في الطريق إليك الآن!'
                        : liveCustomerCraftsmanToast.status === 'working'
                          ? 'بدأ الصنايعي تنفيذ أعمال الصيانة الآن'
                          : 'تم إنجاز طلب الصيانة بنجاح!'}
                </div>
                <div className="text-xs font-bold text-[#13202C]">
                  {CRAFTSMAN_TRADE_META[liveCustomerCraftsmanToast.trade]?.shortLabel} ·{' '}
                  {liveCustomerCraftsmanToast.requestNumber}
                </div>
                {liveCustomerCraftsmanToast.customerTotalEgp > 0 && (
                  <div className="text-xs font-extrabold text-emerald-700">
                    الإجمالي المطلوب: {formatEGP(liveCustomerCraftsmanToast.customerTotalEgp)}
                  </div>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                const targetId = liveCustomerCraftsmanToast.id;
                setLiveCustomerCraftsmanToast(null);
                void updateDoc(doc(db, 'craftsmanRequests', targetId), {
                  customerNotified: true,
                  updatedAt: serverTimestamp(),
                }).catch(() => {});
              }}
              aria-label="إغلاق إشعار سند صنايعي"
              className="p-1 text-slate-400 hover:text-[#13202C] rounded cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              const targetId = liveCustomerCraftsmanToast.id;
              setLiveCustomerCraftsmanToast(null);
              setActivePage('sanad_craftsman');
              window.scrollTo({ top: 0, behavior: 'smooth' });
              void updateDoc(doc(db, 'craftsmanRequests', targetId), {
                customerNotified: true,
                updatedAt: serverTimestamp(),
              }).catch(() => {});
            }}
            className="w-full px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold transition-colors cursor-pointer"
          >
            {liveCustomerCraftsmanToast.status === 'quoted'
              ? 'مراجعة السعر وتأكيد الموعد ←'
              : 'متابعة حالة طلب الصيانة ←'}
          </button>
        </div>
      )}

      {/* Live Customer Toast: Sanad Wassali Talab Courier Accepted or Delivered (Shows ONLY finalCustomerFee) */}
      {activeToastSlot === 'errand_customer' && liveCustomerErrandToast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed left-4 right-4 sm:right-auto sm:w-[400px] z-50 rounded-2xl bg-white text-[#13202C] border-2 border-emerald-500 shadow-2xl p-4 space-y-3 ${
            showMobileCartBar ? 'bottom-24 md:bottom-6' : 'bottom-5 sm:bottom-6'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div className="min-w-0 space-y-1">
                <div className="text-[11px] font-extrabold text-emerald-700">
                  {liveCustomerErrandToast.status === 'delivered'
                    ? 'تم تسليم طلب «سند وصلي طلب» بنجاح!'
                    : 'وافق المندوب على طلب «سند وصلي طلب»!'}
                </div>
                <div className="text-xs font-bold text-[#13202C]">
                  طلب رقم {liveCustomerErrandToast.errandNumber} · المندوب: {liveCustomerErrandToast.assignedCourierName}
                </div>
                {liveCustomerErrandToast.finalCustomerFee > 0 && (
                  <div className="text-xs font-extrabold text-[#C86D24]">
                    تكلفة التوصيل: {formatEGP(liveCustomerErrandToast.finalCustomerFee)}
                  </div>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                const targetId = liveCustomerErrandToast.id;
                setLiveCustomerErrandToast(null);
                void updateDoc(doc(db, 'errandDeliveries', targetId), {
                  customerNotified: true,
                  updatedAt: serverTimestamp(),
                }).catch(() => {});
              }}
              aria-label="إغلاق إشعار التوصيل"
              className="p-1 text-slate-400 hover:text-[#13202C] rounded cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              const targetId = liveCustomerErrandToast.id;
              setLiveCustomerErrandToast(null);
              setActivePage('sanad_delivery');
              window.scrollTo({ top: 0, behavior: 'smooth' });
              void updateDoc(doc(db, 'errandDeliveries', targetId), {
                customerNotified: true,
                updatedAt: serverTimestamp(),
              }).catch(() => {});
            }}
            className="w-full px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold transition-colors cursor-pointer"
          >
            متابعة حالة الطلب ←
          </button>
        </div>
      )}

      {/* Compact Persistent Unaccepted Order Alert Strip (when toast is minimized but orders still await acceptance) */}
      {hasUnacceptedPartnerOrder &&
        activeToastSlot !== 'merchant_order' &&
        activeToastSlot !== 'courier_order' &&
        activeToastSlot !== 'courier_errand' && (
          <div
            role="status"
            aria-live="polite"
            className={`fixed left-4 right-4 sm:right-auto sm:w-auto sm:max-w-md z-40 rounded-2xl bg-[#13202C] text-white border-2 border-[#C86D24] shadow-xl px-4 py-2.5 flex items-center justify-between gap-3 ${
              showMobileCartBar ? 'bottom-24 md:bottom-6' : 'bottom-5 sm:bottom-6'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <BellRing className="w-4 h-4 text-[#F59E0B] shrink-0 animate-pulse" />
              <span className="text-xs font-bold truncate">
                {myCourier?.active && unreadCourierOrdersCount > 0
                  ? `${unreadCourierOrdersCount} طلبية توصيل بانتظار قبولك السريع`
                  : `${unreadMerchantOrdersCount} طلب وارد بانتظار تأكيد متجرك`}
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setPartnerAlertMuted((prev) => !prev)}
                title={partnerAlertMuted ? 'تشغيل صوت التنبيه' : 'كتم صوت التنبيه'}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-amber-300 cursor-pointer"
              >
                {partnerAlertMuted ? (
                  <VolumeX className="w-3.5 h-3.5" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5" />
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (myCourier?.active && unreadCourierOrdersCount > 0) {
                    setActivePage('courier');
                  } else {
                    setMerchantInitialTab('orders');
                    setActivePage('merchant');
                  }
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="px-3 py-1.5 rounded-lg bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-[11px] font-extrabold whitespace-nowrap cursor-pointer"
              >
                قبول الآن
              </button>
            </div>
          </div>
        )}

      {/* Live Supervisor / Site Owner Toast: New Merchant / Restaurant / Cafe Approval Request */}
      {activeToastSlot === 'merchant_sup' && isSupervisor && liveMerchantSupervisorToast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed left-4 right-4 sm:right-auto sm:w-96 z-40 rounded-2xl bg-gradient-to-l from-amber-50 via-white to-orange-50/70 text-[#13202C] border-2 border-amber-400 shadow-2xl p-4 space-y-3 ${
            showMobileCartBar ? 'bottom-24 md:bottom-6' : 'bottom-5 sm:bottom-6'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-amber-100 text-[#C86D24] border border-amber-300 flex items-center justify-center shrink-0">
                {liveMerchantSupervisorToast.merchantType === 'restaurant' ||
                liveMerchantSupervisorToast.merchantType === 'cafe' ? (
                  <UtensilsCrossed className="w-5 h-5" />
                ) : (
                  <Store className="w-5 h-5" />
                )}
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-bold text-[#C86D24]">
                  {liveMerchantSupervisorToast.merchantType === 'restaurant'
                    ? 'طلب انضمام مطعم جديد بانتظار الموافقة'
                    : liveMerchantSupervisorToast.merchantType === 'cafe'
                      ? 'طلب انضمام كافيه جديد بانتظار الموافقة'
                      : 'طلب اعتماد حساب تاجر جديد'}
                </div>
                <div className="font-display text-sm font-extrabold text-[#13202C] mt-0.5 truncate">
                  {liveMerchantSupervisorToast.shopName}
                </div>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  المسؤول:{' '}
                  <strong className="text-[#13202C]">
                    {liveMerchantSupervisorToast.ownerName}
                  </strong>{' '}
                  · هاتف:{' '}
                  <strong className="font-mono-nums" dir="ltr">
                    {liveMerchantSupervisorToast.phone}
                  </strong>
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setLiveMerchantSupervisorToast(null)}
              aria-label="إغلاق إشعار طلب الانضمام"
              className="p-1 text-slate-400 hover:text-[#13202C] rounded cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              setLiveMerchantSupervisorToast(null);
              handleOpenMerchantApprovals();
            }}
            className="w-full px-3 py-2 rounded-xl bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-xs font-bold transition-colors whitespace-nowrap cursor-pointer"
          >
            مراجعة واعتماد الحساب الآن
          </button>
        </div>
      )}

      {/* Live Customer Service / Supervisor / Owner Toast: New Unread Customer Support Inquiry */}
      {activeToastSlot === 'support_sup' && canAccessCustomerService && liveSupportSupervisorToast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed left-4 right-4 sm:right-auto sm:w-96 z-40 rounded-2xl bg-gradient-to-l from-rose-50 via-white to-amber-50/50 text-[#13202C] border-2 border-rose-300 shadow-2xl p-4 space-y-3 ${
            showMobileCartBar ? 'bottom-24 md:bottom-6' : 'bottom-5 sm:bottom-6'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-700 border border-rose-200 flex items-center justify-center shrink-0">
                <MessageSquare className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-bold text-rose-700">
                  رسالة جديدة من عميل في خدمة العملاء
                </div>
                <div className="font-display text-sm font-extrabold text-[#13202C] mt-0.5 truncate">
                  {liveSupportSupervisorToast.customerName}
                </div>
                <p className="text-xs text-slate-600 mt-1 line-clamp-2 leading-relaxed">
                  {liveSupportSupervisorToast.lastMessage || 'أرسل العميل استفساراً جديداً.'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setLiveSupportSupervisorToast(null)}
              aria-label="إغلاق إشعار رسالة العميل"
              className="p-1 text-slate-400 hover:text-[#13202C] rounded cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              setLiveSupportSupervisorToast(null);
              handleOpenSupervisorSupport();
            }}
            className="w-full px-3 py-2 rounded-xl bg-[#13202C] hover:bg-[#C86D24] text-white text-xs font-bold transition-colors whitespace-nowrap cursor-pointer"
          >
            فتح المحادثة والرد على العميل
          </button>
        </div>
      )}

      {/* Live Customer Toast: Employee Verification Status Update */}
      {activeToastSlot === 'ver_customer' && liveVerificationCustomerToast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed left-4 right-4 sm:right-auto sm:w-96 z-40 rounded-2xl bg-gradient-to-l from-emerald-50 via-white to-sky-50/60 text-[#13202C] border border-emerald-300 shadow-2xl p-4 space-y-3 ${
            showMobileCartBar ? 'bottom-24 md:bottom-6' : 'bottom-5 sm:bottom-6'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 border border-emerald-200 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-bold text-emerald-800">
                  تحديث حالة توثيق الحساب
                </div>
                <div className="font-display text-sm font-extrabold text-[#13202C] mt-0.5">
                  {EMPLOYEE_VERIFICATION_META[liveVerificationCustomerToast.status].label}
                </div>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  {buildVerificationStatusAlertMessage(liveVerificationCustomerToast)}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setLiveVerificationCustomerToast(null)}
              aria-label="إغلاق إشعار التوثيق"
              className="p-1 text-slate-400 hover:text-[#13202C] rounded cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              setLiveVerificationCustomerToast(null);
              handleGoToVerify();
            }}
            className="w-full px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors whitespace-nowrap cursor-pointer"
          >
            عرض حالة توثيق حسابي
          </button>
        </div>
      )}

      {/* Live Order Status Update Toast Banner */}
      {activeToastSlot === 'order_status' && liveOrderStatusToast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed left-4 right-4 sm:right-auto sm:w-96 z-40 rounded-2xl bg-white text-[#13202C] border border-sky-200 shadow-2xl p-4 space-y-3 ${
            showMobileCartBar ? 'bottom-24 md:bottom-6' : 'bottom-5 sm:bottom-6'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-sky-100 text-sky-700 border border-sky-200 flex items-center justify-center shrink-0">
                <Truck className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-bold text-sky-700">
                  تحديث فوري لحالة طلبك
                </div>
                <div className="text-sm font-bold text-[#13202C] mt-0.5 flex items-center gap-1.5 flex-wrap">
                  <span>طلب</span>
                  <span className="font-mono-nums text-[#C86D24]">
                    #{liveOrderStatusToast.orderNumber}
                  </span>
                </div>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  أصبحت الحالة الآن:{' '}
                  <strong className="text-[#13202C]">
                    {ORDER_STATUS_META[liveOrderStatusToast.status].label}
                  </strong>
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setLiveOrderStatusToast(null)}
              aria-label="إغلاق إشعار حالة الطلب"
              className="p-1 text-slate-400 hover:text-[#13202C] rounded cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setLiveOrderStatusToast(null);
                handleOpenOrderTrackingAlert();
              }}
              className="w-full px-3 py-2 rounded-xl bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-xs font-bold transition-colors whitespace-nowrap cursor-pointer"
            >
              تتبع الطلب الآن
            </button>
          </div>
        </div>
      )}

      {/* 24-Hour Abandoned Cart Reminder Toast */}
      {activeToastSlot === 'abandoned_cart' && abandonedCartToast && !cartOpen && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed left-4 right-4 sm:right-auto sm:w-96 z-40 rounded-2xl bg-white text-[#13202C] border border-amber-300 shadow-2xl p-4 space-y-3 ${
            showMobileCartBar ? 'bottom-24 md:bottom-6' : 'bottom-5 sm:bottom-6'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-amber-100 text-[#C86D24] flex items-center justify-center shrink-0">
                <ShoppingBag className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-bold text-[#C86D24]">
                  سلة التسوق بانتظارك · {abandonedCartToast.durationLabel}
                </div>
                <div className="text-sm font-bold text-[#13202C] mt-0.5 truncate">
                  لديك {abandonedCartToast.itemCount}{' '}
                  {abandonedCartToast.itemCount === 1 ? 'منتج' : 'منتجات'} في السلة
                </div>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  منها «{abandonedCartToast.firstProductName}» بإجمالي{' '}
                  <strong className="font-mono-nums text-[#13202C]">
                    {abandonedCartToast.totalFormatted}
                  </strong>
                  . أكمل عملية الشراء الآن قبل نفاد المخزون!
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setAbandonedCartToast(null)}
              aria-label="إغلاق تذكير السلة"
              className="p-1 text-slate-400 hover:text-[#13202C] rounded cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setAbandonedCartToast(null);
                setActivePage('store');
                setCartOpen(true);
              }}
              className="flex-1 px-3 py-2 rounded-xl bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-xs font-bold transition-colors whitespace-nowrap cursor-pointer"
            >
              إكمال الشراء الآن
            </button>
            <button
              type="button"
              onClick={handleDismissAbandonedCartAlert}
              className="px-3 py-2 rounded-xl bg-[#F8F9FA] hover:bg-slate-100 border border-slate-200 text-slate-600 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
            >
              لاحقاً
            </button>
          </div>
        </div>
      )}

      {/* Floating Mobile Quick-Checkout Cart Bar (positioned neatly above MobileBottomNav) */}
      {showMobileCartBar && (
        <div
          role="region"
          aria-label="ملخص السلة السريع"
          className="md:hidden fixed bottom-16 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200 px-4 py-2.5 shadow-[0_-6px_20px_rgba(19,32,44,0.08)]"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-[#13202C] text-white flex items-center justify-center relative shrink-0">
                <ShoppingBag className="w-4 h-4 text-[#F59E0B]" />
                <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#C86D24] text-white font-mono-nums text-[10px] font-bold flex items-center justify-center">
                  {totalCartUnits}
                </span>
              </div>
              <div className="min-w-0">
                <div className="text-[11px] text-slate-500 font-medium truncate">
                  إجمالي السلة ({PAYMENT_METHOD_LABELS[paymentMethod].label})
                </div>
                <div className="font-mono-nums text-sm font-extrabold text-[#13202C]">
                  {formatEGP(liveCartFinancials.finalTotal)}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                triggerHaptic('medium');
                setCartOpen(true);
              }}
              className="px-3.5 py-2 bg-[#C86D24] text-white text-xs font-bold rounded-lg hover:bg-[#AE5D1D] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              إتمام الطلب
            </button>
          </div>
        </div>
      )}

      {/* Fixed Mobile Bottom Navigation Bar */}
      <MobileBottomNav
        activePage={activePage}
        selectedCategory={selectedCategory}
        categoriesOpen={categoriesOpen}
        servicesHubOpen={servicesHubOpen}
        cartCount={firebaseUser ? totalCartUnits : 0}
        cartPulseTick={cartPulseTick}
        lastAddedQty={lastAddedQty}
        userSignedIn={!!firebaseUser}
        onGoHome={() => {
          setServicesHubOpen(false);
          setCategoriesOpen(false);
          setSelectedMerchantId('all');
          setSelectedCategory('all');
          setActivePage('store');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onToggleCategories={() => {
          setServicesHubOpen(false);
          setActivePage('store');
          setCategoriesOpen((prev) => !prev);
        }}
        onOpenServicesHub={() => {
          setCategoriesOpen(false);
          setServicesHubOpen(false);
          handleAppNavigate('services_hub');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onGoRestaurants={() => {
          setServicesHubOpen(false);
          setCategoriesOpen(false);
          setSelectedMerchantId('all');
          setSelectedCategory('restaurants_cafes');
          setActivePage('store');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onOpenCart={() => {
          setServicesHubOpen(false);
          setCategoriesOpen(false);
          handleOpenCartDrawer();
        }}
        onGoAccount={() => {
          setServicesHubOpen(false);
          setCategoriesOpen(false);
          handleAppNavigate('auth');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />

      {/* Animated All-Services Hub Sheet (lazy-loaded only when open) */}
      {servicesHubOpen && (
        <Suspense fallback={null}>
          <SanadServicesHubModal
            open={servicesHubOpen}
            activePage={activePage}
            onClose={() => setServicesHubOpen(false)}
            onSelectService={(page) => {
              if (page === 'store') {
                setSelectedMerchantId('all');
                setSelectedCategory('all');
              }
              if (page === 'sanad_water') setSanadWaterInitialTab('book');
              if (page === 'sanad_car_sales') setSanadCarSalesInitialTab('browse');
              if (page === 'sanad_lost_found') setSanadLostFoundInitialTab('board');
              if (page === 'sanad_apartments') setSanadApartmentsInitialTab('browse');
              if (page === 'sanad_home_care') setSanadHomeCareInitialTab('request');
              if (page === 'sanad_cleaning') setSanadCleaningInitialTab('book');
              if (page === 'sanad_laundry') setSanadLaundryInitialTab('order');
              handleAppNavigate(page);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        </Suspense>
      )}

      {/* Add-to-Cart Flying Thumbnail & Confirmation Toast Overlay */}
      <CartFlyOverlay
        flyingItems={flyingCartItems}
        toast={activeToastSlot === 'cart_added' ? addedCartToast : null}
        cartCount={firebaseUser ? totalCartUnits : 0}
        onDismissToast={() => setAddedCartToast(null)}
        onOpenCart={handleOpenCartDrawer}
      />

      {/* Guest Action Login Required Modal */}
      <GuestLoginPromptModal
        dir={dir}
        actionLabel={guestAuthPromptAction}
        userSignedIn={!!firebaseUser}
        onDismiss={() => setGuestAuthPromptAction(null)}
        onOpenLogin={openLoginFromGuest}
      />

      {/* Camera Barcode Scanner Modal */}
      {barcodeScannerOpen && (
        <Suspense fallback={null}>
          <BarcodeScannerModal
            open={barcodeScannerOpen}
            onClose={() => setBarcodeScannerOpen(false)}
            products={products}
            paymentMethod={paymentMethod}
            onSelectProduct={(product) => handleOpenProductDetail(product)}
            onQuickAddProduct={(product) =>
              handleAddToCart(product, 1, isWeightBasedProduct(product) ? 1 : undefined, false)
            }
            onApplySearchQuery={(queryText) => {
              setActivePage('store');
              setSelectedCategory('all');
              setSelectedMerchantId('all');
              setSearchQuery(queryText);
            }}
          />
        </Suspense>
      )}

      {/* PWA App Update Ready Banner */}
      <AppUpdateBanner />

      {/* PWA Offline Connectivity Indicator */}
      <OfflineIndicator />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <SanadStoreApp />
    </ErrorBoundary>
  );
}
