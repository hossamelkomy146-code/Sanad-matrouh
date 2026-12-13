import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FEATURE_FLAGS } from '../utils/featureFlags';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  limit,
  limitToLast,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  BadgeCheck,
  BellRing,
  Bike,
  Car,
  Check,
  CheckCircle2,
  ChevronLeft,
  Clock,
  Coins,
  Copy,
  Database,
  Edit3,
  Eye,
  EyeOff,
  FileSpreadsheet,
  FileText,
  Flame,
  HeartPulse,
  Image as ImageIcon,
  Layers,
  LayoutGrid,
  MapPin,
  Megaphone,
  MessageCircle,
  MessageSquare,
  Package,
  Phone,
  Plus,
  RefreshCw,
  RotateCcw,
  Scale,
  Search,
  Send,
  ShieldCheck,
  ShoppingCart,
  Smartphone,
  Star,
  Stethoscope,
  Store,
  Trash2,
  Truck,
  Users,
  UtensilsCrossed,
  Wallet,
  Wrench,
  X,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { loadInitialSeedProducts } from '../data/seedCatalogLoader';
import { useSeedCatalog } from '../hooks/useSeedCatalog';
import { syncMerchantOrdersStatus } from '../utils/merchantOrdersSync';
import { SupervisorSupportTab } from './supervisor/SupervisorSupportTab';
import { SupervisorPromotionsTab } from './supervisor/SupervisorPromotionsTab';
import { SupervisorCategoriesTab } from './supervisor/SupervisorCategoriesTab';
import { SupervisorCourierDispatchModal } from './supervisor/SupervisorCourierDispatchModal';
import {
  SupervisorOrderTransferReviewBox,
  SupervisorPaymentAccountsBar,
  SupervisorServiceTransfersPanel,
} from './supervisor/SupervisorTransferReviewPanel';
import { SupervisorShippingFeeBar } from './supervisor/SupervisorShippingFeeBar';
import { MobileAccessoriesSupervisorPanel } from './supervisor/MobileAccessoriesSupervisorPanel';
import { logAdminAction } from '../utils/adminAuditLog';
import { StaffOperationsHubPanel } from './StaffOperationsHubPanel';
import { StaffShiftStatusBar } from './StaffShiftStatusBar';
import {
  CarDriver,
  CarIntercityRequest,
  CarRide,
  CategoryId,
  ClinicBooking,
  ClinicDoctor,
  COURIER_VEHICLE_LABELS,
  Courier,
  CraftsmanProvider,
  CraftsmanRequest,
  DEFAULT_CATEGORY_IDS,
  EmployeeVerification,
  ErrandDelivery,
  GameyaSubscription,
  getCategoryName,
  getSupervisorScopeLabel,
  getSupervisorScopes,
  hasSupervisorScope,
  HeroSlide,
  isGeneralSupervisorProfile,
  isWeightBasedProduct,
  Merchant,
  Order,
  ORDER_STATUS_META,
  OrderStatus,
  PAYMENT_METHOD_LABELS,
  Product,
  ProductCost,
  PromotionNotification,
  RestaurantProfile,
  RestaurantPromoSlide,
  ReturnRequest,
  RoadsideProvider,
  RoadsideRequest,
  ServicePaymentType,
  StandaloneSupervisorPage,
  STORE_CATEGORIES,
  StoreCategory,
  Supervisor,
  SUPERVISOR_SCOPES_META,
  SupportMessage,
  SupportThread,
  UserProfile,
  WEIGHT_BASED_CATEGORIES,
} from '../types';
import {
  calculateFinalUnitPrice,
  calculateMerchantAppProfit,
  calculateMonthlyAmount,
  formatEGP,
  MERCHANT_APP_PROFIT_PERCENT,
} from '../utils/pricing';
import { sendSanadNotification } from '../utils/sanadNotifications';
import {
  buildNextPaidInstallments,
  getOrderInstallmentSlots,
} from '../utils/creditLimit';
import { buildPickupMerchantsList, getOrderPickupGroups } from '../utils/orderPickupSources';
import {
  formatCountdownMmSs,
  formatMinutesAr,
  getCourierAcceptanceStatus,
  getOrderSlaStatus,
  pickNextAvailableCourier,
  rankCouriersForOrder,
} from '../utils/deliverySla';
import {
  buildCourierAssignmentWhatsAppMessage,
  buildOrderStatusWhatsAppMessage,
  buildWhatsAppUrl,
} from '../utils/whatsappMessages';
import { InvoiceModal } from './InvoiceModal';
import { ProductImagePicker } from './ProductImagePicker';
import { CompanyPayrollExportSection } from './CompanyPayrollExportSection';
import { EmployeeVerificationsManager } from './EmployeeVerificationsManager';
import { SupervisorGameyaManager } from './SupervisorGameyaManager';
import { MerchantSettlementsSection } from './MerchantSettlementsSection';
import { SupervisorReturnsManager } from './SupervisorReturnsManager';
import { UsersActivityManager } from './UsersActivityManager';
import { SupervisorClinicManager } from './SupervisorClinicManager';
import { SupervisorHeroSlidesManager } from './SupervisorHeroSlidesManager';
import { SupervisorRestaurantSlidesManager } from './SupervisorRestaurantSlidesManager';
import { SupervisorErrandsManager } from './SupervisorErrandsManager';
import { SupervisorCarManager } from './SupervisorCarManager';
import { SupervisorRoadsideManager } from './SupervisorRoadsideManager';
import { SupervisorCraftsmanManager } from './SupervisorCraftsmanManager';
import { GeneralSupervisorTeamManager } from './GeneralSupervisorTeamManager';
import { SupervisorEscalatedTicketsPanel } from './SupervisorEscalatedTicketsPanel';
import { StaffLeaveRequestModal } from './StaffLeaveRequestModal';
import { MonthlySettlementReportModal } from './MonthlySettlementReportModal';
import { HomeCarePricingControlPanel } from './HomeCarePricingControlPanel';
import { CalendarDays } from 'lucide-react';
import { STAFF_SHIFT_LABELS } from '../types';

interface SupervisorDashboardProps {
  userUid: string;
  userEmail?: string;
  userDisplayName: string;
  isSiteOwner: boolean;
  supervisorProfile: Supervisor | null;
  onOpenStandaloneService?: (page: StandaloneSupervisorPage) => void;
  products: Product[];
  syncedProductIds: Set<string>;
  productsLoaded: boolean;
  categories: StoreCategory[];
  syncedCategoryIds: Set<string>;
  heroSlides: HeroSlide[];
  heroSlidesLoaded: boolean;
  restaurantPromoSlides: RestaurantPromoSlide[];
  restaurantPromoSlidesLoaded: boolean;
  restaurants: RestaurantProfile[];
  initialTab?: SupervisorTab;
  hiddenMobileProductIds?: Set<string>;
}

export type SupervisorTab =
  | 'team_ops'
  | 'team_tasks_notices'
  | 'service_payments'
  | 'mobile_accessories'
  | 'products'
  | 'categories'
  | 'slides'
  | 'restaurant_slides'
  | 'orders'
  | 'users'
  | 'clinic'
  | 'errands'
  | 'sanad_car'
  | 'sanad_roadside'
  | 'sanad_craftsman'
  | 'home_care_pricing'
  | 'returns'
  | 'verifications'
  | 'gameya'
  | 'payroll'
  | 'settlements'
  | 'support'
  | 'promotions';

const STATUS_OPTIONS: OrderStatus[] = [
  'pending',
  'confirmed',
  'preparing',
  'out_for_delivery',
  'delivered',
  'cancelled',
];

export function SupervisorDashboard({
  userUid,
  userEmail = '',
  userDisplayName,
  isSiteOwner,
  supervisorProfile,
  onOpenStandaloneService,
  products,
  syncedProductIds,
  productsLoaded,
  categories,
  syncedCategoryIds,
  heroSlides,
  heroSlidesLoaded,
  restaurantPromoSlides,
  restaurantPromoSlidesLoaded,
  restaurants,
  initialTab,
  hiddenMobileProductIds = new Set<string>(),
}: SupervisorDashboardProps) {
  const [leaveModalOpen, setLeaveModalOpen] = useState(false);
  const [sectionsPopupOpen, setSectionsPopupOpen] = useState(false);
  const [sectionsPopupQuery, setSectionsPopupQuery] = useState('');
  const isGeneralSupervisor = isSiteOwner || isGeneralSupervisorProfile(supervisorProfile);

  useEffect(() => {
    if (!sectionsPopupOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSectionsPopupOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [sectionsPopupOpen]);
  const canStoreOps = hasSupervisorScope(isSiteOwner, supervisorProfile, 'store_ops');
  const canMobileAccessories = hasSupervisorScope(
    isSiteOwner,
    supervisorProfile,
    'mobile_accessories'
  );
  const canUsersHr = hasSupervisorScope(isSiteOwner, supervisorProfile, 'users_hr');
  const canGameya =
    FEATURE_FLAGS.sanadGameya && hasSupervisorScope(isSiteOwner, supervisorProfile, 'gameya');
  const canClinic = hasSupervisorScope(isSiteOwner, supervisorProfile, 'sanad_clinic');
  const canErrands = hasSupervisorScope(isSiteOwner, supervisorProfile, 'sanad_delivery');
  const canCar = hasSupervisorScope(isSiteOwner, supervisorProfile, 'sanad_car');
  const canRoadside = hasSupervisorScope(isSiteOwner, supervisorProfile, 'sanad_roadside');
  const canCraftsman = hasSupervisorScope(isSiteOwner, supervisorProfile, 'sanad_craftsman');
  const canHomeCare = hasSupervisorScope(isSiteOwner, supervisorProfile, 'sanad_home_care');

  const assignedScopes = useMemo(
    () => getSupervisorScopes(isSiteOwner, supervisorProfile),
    [isSiteOwner, supervisorProfile]
  );

  const assignedStandaloneMeta = useMemo(
    () =>
      SUPERVISOR_SCOPES_META.filter(
        (m) => Boolean(m.standalonePage) && assignedScopes.includes(m.id)
      ),
    [assignedScopes]
  );

  const allowedServicePaymentTypes = useMemo<ServicePaymentType[] | null>(() => {
    if (isSiteOwner || isGeneralSupervisor || canUsersHr) return null;
    const mapped = new Set<ServicePaymentType>();
    for (const sc of assignedScopes) {
      if (sc === 'sanad_clinic') mapped.add('clinic');
      else if (sc === 'sanad_car') {
        mapped.add('car_ride');
        mapped.add('car_intercity');
      } else if (sc === 'sanad_delivery' || sc === 'store_ops') mapped.add('errand');
      else if (sc === 'sanad_roadside') mapped.add('roadside');
      else if (sc === 'sanad_craftsman') mapped.add('craftsman');
      else if (sc === 'sanad_apartments') mapped.add('apartment');
      else if (sc === 'sanad_cleaning') mapped.add('cleaning');
      else if (sc === 'sanad_home_care') mapped.add('home_care');
      else if (sc === 'sanad_laundry') mapped.add('laundry');
      else if (sc === 'sanad_moving') mapped.add('moving');
      else if (sc === 'sanad_occasions') mapped.add('occasions');
      else if (sc === 'sanad_water') mapped.add('water_tanker');
    }
    return Array.from(mapped);
  }, [isSiteOwner, isGeneralSupervisor, canUsersHr, assignedScopes]);

  const canReviewServicePayments =
    allowedServicePaymentTypes === null || allowedServicePaymentTypes.length > 0;

  const [pendingServicePaymentsCount, setPendingServicePaymentsCount] = useState(0);

  useEffect(() => {
    if (!canReviewServicePayments) {
      setPendingServicePaymentsCount(0);
      return;
    }
    const q = query(
      collection(db, 'servicePayments'),
      where('paymentStatus', '==', 'pending_review'),
      limit(80)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        if (allowedServicePaymentTypes === null) {
          setPendingServicePaymentsCount(snap.size);
          return;
        }
        const allowedSet = new Set(allowedServicePaymentTypes);
        let count = 0;
        snap.forEach((d) => {
          const st = d.data()?.serviceType as ServicePaymentType | undefined;
          if (st && allowedSet.has(st)) count += 1;
        });
        setPendingServicePaymentsCount(count);
      },
      () => {
        setPendingServicePaymentsCount(0);
      }
    );
    return () => unsub();
  }, [canReviewServicePayments, allowedServicePaymentTypes]);

  const allowedTabs = useMemo<SupervisorTab[]>(() => {
    const list: SupervisorTab[] = [];
    if (canMobileAccessories && !isGeneralSupervisor && !canStoreOps) {
      list.push('mobile_accessories');
    }
    if (isGeneralSupervisor) list.push('team_ops');
    list.push('team_tasks_notices');
    if (canReviewServicePayments) list.push('service_payments');
    if (canMobileAccessories && !list.includes('mobile_accessories')) {
      list.push('mobile_accessories');
    }
    if (canStoreOps) {
      list.push('products', 'categories', 'slides', 'restaurant_slides', 'orders');
    }
    if (canUsersHr) list.push('users');
    if (canClinic) list.push('clinic');
    if (canErrands) list.push('errands');
    if (canCar) list.push('sanad_car');
    if (canRoadside) list.push('sanad_roadside');
    if (canCraftsman) list.push('sanad_craftsman');
    if (canHomeCare) list.push('home_care_pricing');
    if (canStoreOps) list.push('returns');
    if (canUsersHr) list.push('verifications');
    if (canGameya) list.push('gameya');
    if (canUsersHr) list.push('payroll');
    if (isSiteOwner) list.push('settlements');
    if (canUsersHr) list.push('support');
    if (isSiteOwner) list.push('promotions');
    return list;
  }, [
    isGeneralSupervisor,
    canReviewServicePayments,
    canMobileAccessories,
    canStoreOps,
    canUsersHr,
    canClinic,
    canErrands,
    canCar,
    canRoadside,
    canCraftsman,
    canHomeCare,
    canGameya,
    isSiteOwner,
  ]);

  const [activeTab, setActiveTab] = useState<SupervisorTab>(() => {
    if (initialTab && allowedTabs.includes(initialTab)) return initialTab;
    return allowedTabs[0] ?? 'products';
  });
  const [visitedTabs, setVisitedTabs] = useState<SupervisorTab[]>([activeTab]);
  const [recordCap, setRecordCap] = useState<number>(200);
  const { seedProducts } = useSeedCatalog();

  useEffect(() => {
    if (initialTab && allowedTabs.includes(initialTab)) {
      setActiveTab(initialTab);
    } else if (allowedTabs.length > 0 && !allowedTabs.includes(activeTab)) {
      setActiveTab(allowedTabs[0]);
    }
  }, [initialTab, allowedTabs, activeTab]);

  useEffect(() => {
    setVisitedTabs((prev) => (prev.includes(activeTab) ? prev : [...prev, activeTab]));
  }, [activeTab]);

  // Product costs map (private collection readable by supervisors/owner)
  const [monthlySettlementOpen, setMonthlySettlementOpen] = useState(false);
  const [costsMap, setCostsMap] = useState<Record<string, number>>({});
  const [orders, setOrders] = useState<Order[]>([]);
  const [orderStatusFilter, setOrderStatusFilter] = useState<
    OrderStatus | 'all' | 'overdue' | 'pending_transfer'
  >('all');
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [reassigningOrderId, setReassigningOrderId] = useState<string | null>(null);
  const [reassignFeedback, setReassignFeedback] = useState<string | null>(null);
  const [copiedWaOrderId, setCopiedWaOrderId] = useState<string | null>(null);
  const [editingShippingOrderId, setEditingShippingOrderId] = useState<string | null>(null);
  const [orderShippingFeeDraft, setOrderShippingFeeDraft] = useState<string>('30');
  const [orderShippingNoteDraft, setOrderShippingNoteDraft] = useState<string>('');
  const [savingOrderShippingId, setSavingOrderShippingId] = useState<string | null>(null);
  const [merchants, setMerchants] = useState<Merchant[]>([]);
  const [couriers, setCouriers] = useState<Courier[]>([]);
  const [employeeVerifications, setEmployeeVerifications] = useState<EmployeeVerification[]>([]);
  const [gameyaSubscriptions, setGameyaSubscriptions] = useState<GameyaSubscription[]>([]);
  const [returnRequests, setReturnRequests] = useState<ReturnRequest[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [supervisors, setSupervisors] = useState<Supervisor[]>([]);
  const [clinicDoctors, setClinicDoctors] = useState<ClinicDoctor[]>([]);
  const [clinicBookings, setClinicBookings] = useState<ClinicBooking[]>([]);
  const [errandDeliveries, setErrandDeliveries] = useState<ErrandDelivery[]>([]);
  const [carDrivers, setCarDrivers] = useState<CarDriver[]>([]);
  const [carRides, setCarRides] = useState<CarRide[]>([]);
  const [carIntercityRequests, setCarIntercityRequests] = useState<CarIntercityRequest[]>([]);
  const [roadsideProviders, setRoadsideProviders] = useState<RoadsideProvider[]>([]);
  const [roadsideRequests, setRoadsideRequests] = useState<RoadsideRequest[]>([]);
  const [craftsmanProviders, setCraftsmanProviders] = useState<CraftsmanProvider[]>([]);
  const [craftsmanRequests, setCraftsmanRequests] = useState<CraftsmanRequest[]>([]);

  // Support inbox state
  const [threads, setThreads] = useState<SupportThread[]>([]);
  const [selectedThreadId, setSelectedThreadId] = useState<string | null>(null);
  const [threadMessages, setThreadMessages] = useState<SupportMessage[]>([]);

  // Add Product Form state
  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState<CategoryId>('groceries');
  const [newBasePrice, setNewBasePrice] = useState('250');
  const [newCostPrice, setNewCostPrice] = useState('190');
  const [newComparePrice, setNewComparePrice] = useState('');
  const [newStock, setNewStock] = useState('30');
  const [newUnitLabel, setNewUnitLabel] = useState('عبوة 1 كجم');
  const [newDesc, setNewDesc] = useState('');
  const [newImageUrl, setNewImageUrl] = useState('');
  const [newBestSeller, setNewBestSeller] = useState(false);
  const [newOnOffer, setNewOnOffer] = useState(false);
  const [newOfferEndsAt, setNewOfferEndsAt] = useState('');
  const [savingProduct, setSavingProduct] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [seedingProgress, setSeedingProgress] = useState<{ done: number; total: number } | null>(
    null
  );

  // Admin Product Table Search, Category Filter & Pagination
  const [productSearch, setProductSearch] = useState('');
  const [productCategoryFilter, setProductCategoryFilter] = useState<CategoryId | 'all'>('all');
  const [onlyMerchantProducts, setOnlyMerchantProducts] = useState(false);
  const [productVisibleLimit, setProductVisibleLimit] = useState(30);

  // Inline price edits per product
  const [priceDrafts, setPriceDrafts] = useState<Record<string, { base: string; cost: string }>>({});
  const [savedProductId, setSavedProductId] = useState<string | null>(null);
  const [confirmingMerchantId, setConfirmingMerchantId] = useState<string | null>(null);
  const [confirmingProductId, setConfirmingProductId] = useState<string | null>(null);
  const [priceConfirmFeedback, setPriceConfirmFeedback] = useState<string | null>(null);

  // Commercial offer notifications management state
  const [promotions, setPromotions] = useState<PromotionNotification[]>([]);

  // Printable Invoice preview state
  const [invoiceOrder, setInvoiceOrder] = useState<Order | null>(null);

  // Supervisor Courier Dispatch & Notification Modal state
  const [dispatchModalOrder, setDispatchModalOrder] = useState<Order | null>(null);
  const [selectedDispatchCourierId, setSelectedDispatchCourierId] = useState<string>('');
  const [dispatchingCourier, setDispatchingCourier] = useState(false);
  const [dispatchSuccessMsg, setDispatchSuccessMsg] = useState<string | null>(null);

  // Active-tab listener gating: keep subscriptions open ONLY for the currently active tab
  // (previous tab data stays in React state for instant UI switching without holding 15+ live streams).
  const needCostsTab = activeTab === 'products' || activeTab === 'orders';
  const needOrdersTab =
    activeTab === 'orders' ||
    activeTab === 'errands' ||
    activeTab === 'settlements' ||
    activeTab === 'payroll' ||
    activeTab === 'users' ||
    activeTab === 'returns' ||
    activeTab === 'team_ops';
  const needCouriersTab =
    activeTab === 'orders' || activeTab === 'errands' || activeTab === 'team_ops';
  const needVerificationsTab =
    activeTab === 'verifications' ||
    activeTab === 'users' ||
    activeTab === 'payroll' ||
    activeTab === 'gameya' ||
    activeTab === 'team_ops';
  const needGameyaTab =
    activeTab === 'gameya' || activeTab === 'payroll' || activeTab === 'team_ops';
  const needReturnsTab =
    activeTab === 'returns' || activeTab === 'orders' || activeTab === 'team_ops';
  const needMerchantsTab =
    activeTab === 'settlements' || activeTab === 'orders' || activeTab === 'products';
  const needUsersTab =
    activeTab === 'users' ||
    activeTab === 'verifications' ||
    activeTab === 'payroll' ||
    activeTab === 'team_ops' ||
    activeTab === 'team_tasks_notices';
  const needErrandsTab = activeTab === 'errands' || activeTab === 'team_ops';
  const needCarTab = activeTab === 'sanad_car' || activeTab === 'team_ops';
  const needRoadsideTab = activeTab === 'sanad_roadside' || activeTab === 'team_ops';
  const needCraftsmanTab = activeTab === 'sanad_craftsman' || activeTab === 'team_ops';
  const needClinicTab = activeTab === 'clinic' || activeTab === 'team_ops';
  const needSupportTab = activeTab === 'support' || activeTab === 'team_ops';
  const needPromotionsTab = activeTab === 'promotions';

  // Listen to private productCosts (Site Owner only — deferred until products/orders tab is used)
  useEffect(() => {
    if (!isSiteOwner || !needCostsTab) {
      if (!isSiteOwner) setCostsMap({});
      return;
    }
    const unsub = onSnapshot(
      query(collection(db, 'productCosts'), limit(2500)),
      (snap) => {
        const next: Record<string, number> = {};
        snap.docs.forEach((d) => {
          const data = d.data() as ProductCost;
          next[d.id] = data.costPrice;
        });
        setCostsMap(next);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'productCosts')
    );
    return () => unsub();
  }, [isSiteOwner, needCostsTab]);

  // Listen to Orders (store_ops, users_hr, or sanad_delivery — active-tab gated & bounded to newest recordCap)
  useEffect(() => {
    if ((!canStoreOps && !canUsersHr && !canErrands) || !needOrdersTab) {
      if (!canStoreOps && !canUsersHr && !canErrands) setOrders([]);
      return;
    }
    const unsub = onSnapshot(
      query(collection(db, 'orders'), orderBy('createdAt', 'desc'), limit(recordCap)),
      (snap) => {
        const list: Order[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Order, 'id'>) }))
          .sort((a, b) => {
            const ta = (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            const tb = (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            return tb - ta;
          });
        setOrders(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'orders')
    );
    return () => unsub();
  }, [canStoreOps, canUsersHr, canErrands, needOrdersTab, recordCap]);

  // Listen to registered Delivery Couriers (active-tab gated for orders/errands dispatch)
  useEffect(() => {
    if ((!canStoreOps && !canErrands) || !needCouriersTab) {
      if (!canStoreOps && !canErrands) setCouriers([]);
      return;
    }
    const unsub = onSnapshot(
      query(collection(db, 'couriers'), limit(300)),
      (snap) => {
        const list: Courier[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Courier, 'id'>) }))
          .sort((a, b) => a.name.localeCompare(b.name, 'ar'));
        setCouriers(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'couriers')
    );
    return () => unsub();
  }, [canStoreOps, canErrands, needCouriersTab]);

  // Listen to Employee Identity Verifications (active-tab gated & bounded)
  useEffect(() => {
    if ((!canUsersHr && !canGameya) || !needVerificationsTab) {
      if (!canUsersHr && !canGameya) setEmployeeVerifications([]);
      return;
    }
    const unsub = onSnapshot(
      query(collection(db, 'employeeVerifications'), limit(recordCap)),
      (snap) => {
        const list: EmployeeVerification[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<EmployeeVerification, 'id'>) }))
          .sort((a, b) => {
            if (a.status === 'pending' && b.status !== 'pending') return -1;
            if (b.status === 'pending' && a.status !== 'pending') return 1;
            const ta = (a.updatedAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            const tb = (b.updatedAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            return tb - ta;
          });
        setEmployeeVerifications(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'employeeVerifications')
    );
    return () => unsub();
  }, [canUsersHr, canGameya, needVerificationsTab, recordCap]);

  const verificationByUserId = useMemo(() => {
    const map = new Map<string, EmployeeVerification>();
    employeeVerifications.forEach((v) => map.set(v.userId, v));
    return map;
  }, [employeeVerifications]);

  const pendingVerificationsCount = useMemo(
    () => employeeVerifications.filter((v) => v.status === 'pending').length,
    [employeeVerifications]
  );

  const verifiedEmployees = useMemo(
    () => employeeVerifications.filter((v) => v.status === 'verified'),
    [employeeVerifications]
  );

  // Listen to Sanad Gameya Subscriptions (active-tab gated & bounded)
  useEffect(() => {
    if ((!canGameya && !canUsersHr) || !needGameyaTab) {
      if (!canGameya && !canUsersHr) setGameyaSubscriptions([]);
      return;
    }
    const unsub = onSnapshot(
      query(collection(db, 'gameyaSubscriptions'), orderBy('createdAt', 'desc'), limit(recordCap)),
      (snap) => {
        const list: GameyaSubscription[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<GameyaSubscription, 'id'>) }))
          .sort((a, b) => {
            if (a.status === 'pending' && b.status !== 'pending') return -1;
            if (b.status === 'pending' && a.status !== 'pending') return 1;
            const ta = (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            const tb = (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            return tb - ta;
          });
        setGameyaSubscriptions(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'gameyaSubscriptions')
    );
    return () => unsub();
  }, [canGameya, canUsersHr, needGameyaTab, recordCap]);

  const pendingGameyaCount = useMemo(
    () => gameyaSubscriptions.filter((g) => g.status === 'pending').length,
    [gameyaSubscriptions]
  );

  // Listen to Electronic Return & Exchange Requests (active-tab gated & bounded)
  useEffect(() => {
    if ((!canStoreOps && !canUsersHr) || !needReturnsTab) {
      if (!canStoreOps && !canUsersHr) setReturnRequests([]);
      return;
    }
    const unsub = onSnapshot(
      query(collection(db, 'returnRequests'), orderBy('createdAt', 'desc'), limit(recordCap)),
      (snap) => {
        const list: ReturnRequest[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ReturnRequest, 'id'>),
        }));
        setReturnRequests(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'returnRequests')
    );
    return () => unsub();
  }, [canStoreOps, canUsersHr, needReturnsTab, recordCap]);

  const pendingReturnsCount = useMemo(
    () =>
      returnRequests.filter((r) => r.status === 'pending' || r.status === 'under_review').length,
    [returnRequests]
  );

  // Listen to Merchants / Restaurants (deferred until settlements/orders/products tab is used)
  useEffect(() => {
    if (!canStoreOps || !needMerchantsTab) {
      if (!canStoreOps) setMerchants([]);
      return;
    }
    const unsub = onSnapshot(
      query(collection(db, 'merchants'), limit(300)),
      (snap) => {
        const list: Merchant[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Merchant, 'id'>),
        }));
        setMerchants(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'merchants')
    );
    return () => unsub();
  }, [canStoreOps, needMerchantsTab]);

  // Listen to Registered Users for Directory, Activity, Credit Limit & Suspension Control (active-tab gated & bounded)
  useEffect(() => {
    if (!canUsersHr || !needUsersTab) {
      if (!canUsersHr) setUsers([]);
      return;
    }
    const unsub = onSnapshot(
      query(collection(db, 'users'), limit(500)),
      (snap) => {
        const list: UserProfile[] = snap.docs.map((d) => {
          const data = d.data() as UserProfile;
          return { ...data, uid: data.uid || d.id };
        });
        setUsers(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'users')
    );
    return () => unsub();
  }, [canUsersHr, needUsersTab]);

  // Listen to Supervisors roster (active-tab gated & bounded)
  useEffect(() => {
    if (!canUsersHr || !needUsersTab) {
      if (!canUsersHr) setSupervisors([]);
      return;
    }
    const unsub = onSnapshot(
      query(collection(db, 'supervisors'), limit(300)),
      (snap) => {
        const list: Supervisor[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Supervisor, 'id'>),
        }));
        setSupervisors(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'supervisors')
    );
    return () => unsub();
  }, [canUsersHr, needUsersTab]);

  const pendingUserSuspensionsCount = useMemo(
    () => users.filter((u) => u.accountStatus === 'pending_owner_confirmation').length,
    [users]
  );

  // Listen to Sanad Wassali Talab (active-tab gated & bounded)
  useEffect(() => {
    if (!canErrands || !needErrandsTab) {
      if (!canErrands) setErrandDeliveries([]);
      return;
    }
    const unsub = onSnapshot(
      query(collection(db, 'errandDeliveries'), orderBy('createdAt', 'desc'), limit(recordCap)),
      (snap) => {
        const list: ErrandDelivery[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<ErrandDelivery, 'id'>) }))
          .sort((a, b) => {
            if (a.status === 'pending_review' && b.status !== 'pending_review') return -1;
            if (b.status === 'pending_review' && a.status !== 'pending_review') return 1;
            const ta = (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            const tb = (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            return tb - ta;
          });
        setErrandDeliveries(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'errandDeliveries')
    );
    return () => unsub();
  }, [canErrands, needErrandsTab, recordCap]);

  const pendingErrandsCount = useMemo(
    () => errandDeliveries.filter((e) => e.status === 'pending_review').length,
    [errandDeliveries]
  );

  // Listen to Sanad Car Drivers (active-tab gated & bounded)
  useEffect(() => {
    if (!canCar || !needCarTab) {
      if (!canCar) setCarDrivers([]);
      return;
    }
    const unsub = onSnapshot(
      query(collection(db, 'carDrivers'), limit(recordCap)),
      (snap) => {
        const list: CarDriver[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<CarDriver, 'id'>) }))
          .sort((a, b) => {
            if (a.status === 'pending' && b.status !== 'pending') return -1;
            if (b.status === 'pending' && a.status !== 'pending') return 1;
            const ta = (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            const tb = (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            return tb - ta;
          });
        setCarDrivers(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'carDrivers')
    );
    return () => unsub();
  }, [canCar, needCarTab, recordCap]);

  // Listen to Sanad Car Rides (deferred until Sanad Car tab is opened — bounded)
  useEffect(() => {
    if (!canCar || !needCarTab) {
      if (!canCar) setCarRides([]);
      return;
    }
    const unsub = onSnapshot(
      query(collection(db, 'carRides'), orderBy('createdAt', 'desc'), limit(recordCap)),
      (snap) => {
        const list: CarRide[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<CarRide, 'id'>) }))
          .sort((a, b) => {
            const ta = (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            const tb = (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            return tb - ta;
          });
        setCarRides(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'carRides')
    );
    return () => unsub();
  }, [canCar, needCarTab, recordCap]);

  const pendingCarDriversCount = useMemo(
    () => carDrivers.filter((d) => d.status === 'pending').length,
    [carDrivers]
  );

  // Listen to Sanad Car Inter-Governorate Private Sedan Requests (active-tab gated & bounded)
  useEffect(() => {
    if (!canCar || !needCarTab) {
      if (!canCar) setCarIntercityRequests([]);
      return;
    }
    const unsub = onSnapshot(
      query(collection(db, 'carIntercityRequests'), orderBy('createdAt', 'desc'), limit(recordCap)),
      (snap) => {
        const list: CarIntercityRequest[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<CarIntercityRequest, 'id'>) }))
          .sort((a, b) => {
            if (a.status === 'pending_quote' && b.status !== 'pending_quote') return -1;
            if (b.status === 'pending_quote' && a.status !== 'pending_quote') return 1;
            const ta = (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            const tb = (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            return tb - ta;
          });
        setCarIntercityRequests(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'carIntercityRequests')
    );
    return () => unsub();
  }, [canCar, needCarTab, recordCap]);

  const pendingCarIntercityCount = useMemo(
    () => carIntercityRequests.filter((r) => r.status === 'pending_quote').length,
    [carIntercityRequests]
  );
  const totalPendingSanadCarCount = pendingCarDriversCount + pendingCarIntercityCount;

  // Listen to Sanad Roadside Assistance Providers & Requests (active-tab gated & bounded)
  useEffect(() => {
    if (!canRoadside || !needRoadsideTab) {
      if (!canRoadside) {
        setRoadsideProviders([]);
        setRoadsideRequests([]);
      }
      return;
    }
    const unsubProviders = onSnapshot(
      query(collection(db, 'roadsideProviders'), limit(recordCap)),
      (snap) => {
        const list: RoadsideProvider[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<RoadsideProvider, 'id'>) }))
          .sort((a, b) => {
            if (a.status === 'pending' && b.status !== 'pending') return -1;
            if (b.status === 'pending' && a.status !== 'pending') return 1;
            const ta = (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            const tb = (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            return tb - ta;
          });
        setRoadsideProviders(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'roadsideProviders')
    );

    const unsubRequests = onSnapshot(
      query(collection(db, 'roadsideRequests'), orderBy('createdAt', 'desc'), limit(recordCap)),
      (snap) => {
        const list: RoadsideRequest[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<RoadsideRequest, 'id'>) }))
          .sort((a, b) => {
            if (a.status === 'pending_dispatch' && b.status !== 'pending_dispatch') return -1;
            if (b.status === 'pending_dispatch' && a.status !== 'pending_dispatch') return 1;
            const ta = (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            const tb = (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            return tb - ta;
          });
        setRoadsideRequests(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'roadsideRequests')
    );

    return () => {
      unsubProviders();
      unsubRequests();
    };
  }, [canRoadside, needRoadsideTab, recordCap]);

  const totalPendingRoadsideCount = useMemo(
    () =>
      roadsideProviders.filter((p) => p.status === 'pending').length +
      roadsideRequests.filter((r) => r.status === 'pending_dispatch').length,
    [roadsideProviders, roadsideRequests]
  );

  // Listen to Sanad Craftsman Providers & Requests (active-tab gated & bounded)
  useEffect(() => {
    if (!canCraftsman || !needCraftsmanTab) {
      if (!canCraftsman) {
        setCraftsmanProviders([]);
        setCraftsmanRequests([]);
      }
      return;
    }
    const unsubProviders = onSnapshot(
      query(collection(db, 'craftsmanProviders'), limit(recordCap)),
      (snap) => {
        const list: CraftsmanProvider[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<CraftsmanProvider, 'id'>) }))
          .sort((a, b) => {
            if (a.status === 'pending' && b.status !== 'pending') return -1;
            if (b.status === 'pending' && a.status !== 'pending') return 1;
            const ta = (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            const tb = (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            return tb - ta;
          });
        setCraftsmanProviders(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'craftsmanProviders')
    );

    const unsubRequests = onSnapshot(
      query(collection(db, 'craftsmanRequests'), orderBy('createdAt', 'desc'), limit(recordCap)),
      (snap) => {
        const list: CraftsmanRequest[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<CraftsmanRequest, 'id'>) }))
          .sort((a, b) => {
            if (a.status === 'pending_review' && b.status !== 'pending_review') return -1;
            if (b.status === 'pending_review' && a.status !== 'pending_review') return 1;
            const ta = (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            const tb = (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            return tb - ta;
          });
        setCraftsmanRequests(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'craftsmanRequests')
    );

    return () => {
      unsubProviders();
      unsubRequests();
    };
  }, [canCraftsman, needCraftsmanTab, recordCap]);

  const totalPendingCraftsmanCount = useMemo(
    () =>
      craftsmanProviders.filter((p) => p.status === 'pending').length +
      craftsmanRequests.filter((r) => r.status === 'pending_review').length,
    [craftsmanProviders, craftsmanRequests]
  );

  // Listen to Sanad Clinic Doctor Applications & Approved Clinics (active-tab gated & bounded)
  useEffect(() => {
    if (!canClinic || !needClinicTab) {
      if (!canClinic) setClinicDoctors([]);
      return;
    }
    const unsub = onSnapshot(
      query(collection(db, 'clinicDoctors'), limit(recordCap)),
      (snap) => {
        const list: ClinicDoctor[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<ClinicDoctor, 'id'>) }))
          .sort((a, b) => {
            if (a.status === 'pending' && b.status !== 'pending') return -1;
            if (b.status === 'pending' && a.status !== 'pending') return 1;
            const ta = (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            const tb = (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            return tb - ta;
          });
        setClinicDoctors(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'clinicDoctors')
    );
    return () => unsub();
  }, [canClinic, needClinicTab, recordCap]);

  // Listen to Sanad Clinic Patient Bookings (active-tab gated & bounded)
  useEffect(() => {
    if (!canClinic || !needClinicTab) {
      if (!canClinic) setClinicBookings([]);
      return;
    }
    const unsub = onSnapshot(
      query(collection(db, 'clinicBookings'), orderBy('createdAt', 'desc'), limit(recordCap)),
      (snap) => {
        const list: ClinicBooking[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<ClinicBooking, 'id'>) }))
          .sort((a, b) => {
            const ta = (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            const tb = (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            return tb - ta;
          });
        setClinicBookings(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'clinicBookings')
    );
    return () => unsub();
  }, [canClinic, needClinicTab, recordCap]);

  const pendingClinicDoctorsCount = useMemo(
    () => clinicDoctors.filter((d) => d.status === 'pending').length,
    [clinicDoctors]
  );

  // Listen to Support Threads (active-tab gated & bounded)
  useEffect(() => {
    if (!canUsersHr || !needSupportTab) {
      if (!canUsersHr) {
        setThreads([]);
        setSelectedThreadId(null);
      }
      return;
    }
    const unsub = onSnapshot(
      query(collection(db, 'supportThreads'), limit(recordCap)),
      (snap) => {
        const list: SupportThread[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<SupportThread, 'id'>) }))
          .sort((a, b) => {
            const ta = (a.updatedAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            const tb = (b.updatedAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            return tb - ta;
          });
        setThreads(list);
        if (!selectedThreadId && list.length > 0) {
          setSelectedThreadId(list[0].id);
        }
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'supportThreads')
    );
    return () => unsub();
  }, [canUsersHr, needSupportTab, selectedThreadId, recordCap]);

  // Listen to messages of active selected support thread (active-tab gated & bounded to latest 150 messages)
  useEffect(() => {
    if (!canUsersHr || !needSupportTab || !selectedThreadId) {
      if (!canUsersHr || !selectedThreadId) setThreadMessages([]);
      return;
    }
    const path = `supportThreads/${selectedThreadId}/messages`;
    const q = query(collection(db, path), orderBy('createdAt', 'asc'), limitToLast(150));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: SupportMessage[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<SupportMessage, 'id'>),
        }));
        setThreadMessages(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, path)
    );
    return () => unsub();
  }, [canUsersHr, needSupportTab, selectedThreadId]);

  // Listen to Commercial Offer Notifications (Site Owner only — deferred until Promotions tab opened)
  useEffect(() => {
    if (!isSiteOwner || !needPromotionsTab) {
      if (!isSiteOwner) setPromotions([]);
      return;
    }
    const unsub = onSnapshot(
      query(collection(db, 'promotions'), orderBy('createdAt', 'desc'), limit(recordCap)),
      (snap) => {
        const list: PromotionNotification[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<PromotionNotification, 'id'>) }))
          .sort((a, b) => {
            const ta = (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            const tb = (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            return tb - ta;
          });
        setPromotions(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'promotions')
    );
    return () => unsub();
  }, [isSiteOwner, needPromotionsTab, recordCap]);

  const anySupervisorListAtCap =
    orders.length >= recordCap ||
    errandDeliveries.length >= recordCap ||
    carRides.length >= recordCap ||
    carIntercityRequests.length >= recordCap ||
    roadsideRequests.length >= recordCap ||
    craftsmanRequests.length >= recordCap ||
    clinicBookings.length >= recordCap ||
    returnRequests.length >= recordCap ||
    gameyaSubscriptions.length >= recordCap;

  const unsyncedSeedProducts = useMemo(
    () =>
      seedProducts.filter(
        (item) => !syncedProductIds.has(item.id) && !hiddenMobileProductIds.has(item.id)
      ),
    [seedProducts, syncedProductIds, hiddenMobileProductIds]
  );

  const mobileAccessoriesProductsCount = useMemo(
    () => products.filter((p) => p.category === 'mobile_accessories').length,
    [products]
  );

  const merchantPriceListsSummary = useMemo(() => {
    const groups = new Map<
      string,
      {
        merchantId: string;
        shopName: string;
        pendingProducts: Product[];
        confirmedProducts: Product[];
        pendingBaseSum: number;
        pendingEstimated5Pct: number;
      }
    >();

    for (const p of products) {
      if (!p.merchantId) continue;
      let entry = groups.get(p.merchantId);
      if (!entry) {
        entry = {
          merchantId: p.merchantId,
          shopName: p.merchantShopName || 'تاجر شريك',
          pendingProducts: [],
          confirmedProducts: [],
          pendingBaseSum: 0,
          pendingEstimated5Pct: 0,
        };
        groups.set(p.merchantId, entry);
      }
      if (p.supervisorPriceConfirmed === true) {
        entry.confirmedProducts.push(p);
      } else {
        entry.pendingProducts.push(p);
        const orig =
          typeof p.merchantOriginalPrice === 'number' && p.merchantOriginalPrice > 0
            ? p.merchantOriginalPrice
            : p.basePrice;
        const calc = calculateMerchantAppProfit(orig, MERCHANT_APP_PROFIT_PERCENT);
        entry.pendingBaseSum = Math.round((entry.pendingBaseSum + calc.originalPrice) * 100) / 100;
        entry.pendingEstimated5Pct =
          Math.round((entry.pendingEstimated5Pct + calc.appProfitAmount) * 100) / 100;
      }
    }

    return Array.from(groups.values()).sort(
      (a, b) =>
        b.pendingProducts.length - a.pendingProducts.length ||
        a.shopName.localeCompare(b.shopName, 'ar')
    );
  }, [products]);

  const totalPendingMerchantProducts = useMemo(
    () => merchantPriceListsSummary.reduce((sum, g) => sum + g.pendingProducts.length, 0),
    [merchantPriceListsSummary]
  );

  const filteredAdminProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    return products.filter((p) => {
      if (onlyMerchantProducts && !p.merchantId) {
        return false;
      }
      if (productCategoryFilter !== 'all' && p.category !== productCategoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        (p.merchantShopName && p.merchantShopName.toLowerCase().includes(q)) ||
        getCategoryName(p.category).toLowerCase().includes(q)
      );
    });
  }, [products, productSearch, productCategoryFilter, onlyMerchantProducts]);

  useEffect(() => {
    setProductVisibleLimit(30);
  }, [productSearch, productCategoryFilter, onlyMerchantProducts]);

  async function handleSeedDefaultCatalog() {
    setSeeding(true);
    try {
      const fullSeedCatalog = await loadInitialSeedProducts();
      const pendingTargets = fullSeedCatalog.filter((item) => !syncedProductIds.has(item.id));
      const targets = pendingTargets.length > 0 ? pendingTargets : fullSeedCatalog;
      setSeedingProgress({ done: 0, total: targets.length });
      const CHUNK_SIZE = 50; // 50 products * 2 docs = 100 writes per batch (Firestore limit is 500)
      for (let i = 0; i < targets.length; i += CHUNK_SIZE) {
        const chunk = targets.slice(i, i + CHUNK_SIZE);
        const batch = writeBatch(db);
        for (const item of chunk) {
          const { costPrice, id, compareAtBasePrice, ...productFields } = item;
          const productPayload: Record<string, unknown> = {
            ...productFields,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          if (typeof compareAtBasePrice === 'number' && compareAtBasePrice > 0) {
            productPayload.compareAtBasePrice = compareAtBasePrice;
          }
          batch.set(doc(db, 'products', id), productPayload);
          if (isSiteOwner) {
            batch.set(doc(db, 'productCosts', id), {
              productId: id,
              costPrice,
              updatedAt: serverTimestamp(),
            });
          }
        }
        await batch.commit();
        setSeedingProgress({
          done: Math.min(targets.length, i + chunk.length),
          total: targets.length,
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'products');
    } finally {
      setSeeding(false);
      setSeedingProgress(null);
    }
  }

  async function handleAddProduct(e: React.FormEvent) {
    e.preventDefault();
    const baseVal = Number(newBasePrice);
    const costVal = Number(newCostPrice);
    const stockVal = Math.max(0, Math.floor(Number(newStock)));
    const compareVal = newComparePrice.trim() ? Number(newComparePrice) : undefined;

    if (!newName.trim() || !Number.isFinite(baseVal) || baseVal <= 0) return;

    setSavingProduct(true);
    const productId = `prod_${Date.now()}`;
    const catMeta = categories.find((c) => c.id === newCategory);

    try {
      const payload: Record<string, unknown> = {
        name: newName.trim().slice(0, 140),
        description: (newDesc.trim() || 'منتج مضمون من متجر شركة سند للتوريدات').slice(0, 600),
        category: newCategory,
        basePrice: baseVal,
        stock: stockVal,
        unitLabel: (newUnitLabel.trim() || 'قطعة').slice(0, 40),
        imageUrl:
          (newImageUrl.trim().length >= 5 ? newImageUrl.trim() : '') ||
          catMeta?.imageUrl ||
          '/src/assets/images/banner_groceries_1795051454377.jpg',
        isBestSeller: newBestSeller,
        isOnOffer: newOnOffer,
        active: true,
        soldCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (compareVal && Number.isFinite(compareVal) && compareVal > baseVal) {
        payload.compareAtBasePrice = compareVal;
      }
      if (newOnOffer && newOfferEndsAt.trim()) {
        const parsedEnd = Date.parse(newOfferEndsAt);
        if (Number.isFinite(parsedEnd)) {
          payload.offerEndsAt = new Date(parsedEnd).toISOString().slice(0, 40);
        }
      }

      await setDoc(doc(db, 'products', productId), payload);
      if (isSiteOwner) {
        await setDoc(doc(db, 'productCosts', productId), {
          productId,
          costPrice: Number.isFinite(costVal) && costVal >= 0 ? costVal : Math.round(baseVal * 0.78),
          updatedAt: serverTimestamp(),
        });
      }

      setNewName('');
      setNewDesc('');
      setNewComparePrice('');
      setNewImageUrl('');
      setNewOfferEndsAt('');
      setShowAddForm(false);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `products/${productId}`);
    } finally {
      setSavingProduct(false);
    }
  }

  async function upsertProductDoc(
    product: Product,
    updates: Partial<Pick<Product, 'basePrice' | 'stock' | 'isBestSeller' | 'isOnOffer'>>
  ) {
    if (syncedProductIds.has(product.id)) {
      await updateDoc(doc(db, 'products', product.id), {
        ...updates,
        updatedAt: serverTimestamp(),
      });
      return;
    }

    const payload: Record<string, unknown> = {
      name: product.name,
      description: product.description,
      category: product.category,
      basePrice: updates.basePrice ?? product.basePrice,
      stock: updates.stock ?? product.stock,
      unitLabel: product.unitLabel,
      imageUrl: product.imageUrl,
      isBestSeller: updates.isBestSeller ?? product.isBestSeller,
      isOnOffer: updates.isOnOffer ?? product.isOnOffer,
      active: true,
      soldCount: product.soldCount ?? 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (typeof product.compareAtBasePrice === 'number' && product.compareAtBasePrice > 0) {
      payload.compareAtBasePrice = product.compareAtBasePrice;
    }
    if (typeof product.offerEndsAt === 'string' && product.offerEndsAt.trim()) {
      payload.offerEndsAt = product.offerEndsAt.trim().slice(0, 40);
    }
    await setDoc(doc(db, 'products', product.id), payload);
  }

  async function handleConfirmMerchantProductsBatch(
    targets: Product[],
    label: string,
    busyMerchantKey: string
  ) {
    const eligible = targets.filter((p) => p.merchantId && p.supervisorPriceConfirmed !== true);
    if (eligible.length === 0) return;

    setConfirmingMerchantId(busyMerchantKey);
    setPriceConfirmFeedback(null);
    try {
      const CHUNK_SIZE = 200; // 200 * 2 writes = 400 writes (< 500 Firestore batch limit)
      for (let i = 0; i < eligible.length; i += CHUNK_SIZE) {
        const chunk = eligible.slice(i, i + CHUNK_SIZE);
        const batch = writeBatch(db);
        for (const p of chunk) {
          const draft = priceDrafts[p.id];
          const draftBase = draft ? Number(draft.base) : NaN;
          const origPrice =
            Number.isFinite(draftBase) && draftBase > 0
              ? draftBase
              : typeof p.merchantOriginalPrice === 'number' && p.merchantOriginalPrice > 0
              ? p.merchantOriginalPrice
              : p.basePrice;
          const calc = calculateMerchantAppProfit(origPrice, MERCHANT_APP_PROFIT_PERCENT);

          batch.update(doc(db, 'products', p.id), {
            basePrice: calc.markedUpBasePrice,
            merchantOriginalPrice: calc.originalPrice,
            appProfitPercent: calc.appProfitPercent,
            appProfitAmount: calc.appProfitAmount,
            supervisorPriceConfirmed: true,
            supervisorConfirmedBy: userUid,
            supervisorConfirmedAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          if (isSiteOwner) {
            batch.set(doc(db, 'productCosts', p.id), {
              productId: p.id,
              costPrice: calc.originalPrice,
              updatedAt: serverTimestamp(),
            });
          }
        }
        await batch.commit();
      }
      setPriceConfirmFeedback(
        `تم تأكيد قائمة أسعار ومنتجات «${label}» (${eligible.length} منتج) وإضافة 5% تلقائياً لأرباح التطبيق بشكل مخفي عن الموقع ✓`
      );
      window.setTimeout(() => setPriceConfirmFeedback(null), 6000);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, 'products');
    } finally {
      setConfirmingMerchantId(null);
    }
  }

  async function handleConfirmSingleMerchantProduct(product: Product) {
    if (!product.merchantId || product.supervisorPriceConfirmed === true) return;
    setConfirmingProductId(product.id);
    setPriceConfirmFeedback(null);
    try {
      const draft = priceDrafts[product.id];
      const draftBase = draft ? Number(draft.base) : NaN;
      const origPrice =
        Number.isFinite(draftBase) && draftBase > 0
          ? draftBase
          : typeof product.merchantOriginalPrice === 'number' && product.merchantOriginalPrice > 0
          ? product.merchantOriginalPrice
          : product.basePrice;
      const calc = calculateMerchantAppProfit(origPrice, MERCHANT_APP_PROFIT_PERCENT);

      const batch = writeBatch(db);
      batch.update(doc(db, 'products', product.id), {
        basePrice: calc.markedUpBasePrice,
        merchantOriginalPrice: calc.originalPrice,
        appProfitPercent: calc.appProfitPercent,
        appProfitAmount: calc.appProfitAmount,
        supervisorPriceConfirmed: true,
        supervisorConfirmedBy: userUid,
        supervisorConfirmedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      if (isSiteOwner) {
        batch.set(doc(db, 'productCosts', product.id), {
          productId: product.id,
          costPrice: calc.originalPrice,
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();

      setPriceDrafts((prev) => {
        const next = { ...prev };
        delete next[product.id];
        return next;
      });
      setPriceConfirmFeedback(
        `تم تأكيد منتج «${product.name}» وإضافة 5% (${formatEGP(calc.appProfitAmount)}) تلقائياً لأرباح التطبيق ✓`
      );
      window.setTimeout(() => setPriceConfirmFeedback(null), 5000);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `products/${product.id}`);
    } finally {
      setConfirmingProductId(null);
    }
  }

  async function handleSaveProductPricing(product: Product) {
    const draft = priceDrafts[product.id];
    const nextBase = draft ? Number(draft.base) : product.basePrice;
    const currentCost = costsMap[product.id] ?? Math.round(product.basePrice * 0.78);
    const nextCost = draft ? Number(draft.cost) : currentCost;

    if (!Number.isFinite(nextBase) || nextBase <= 0) return;

    try {
      await upsertProductDoc(product, { basePrice: nextBase });
      if (isSiteOwner) {
        await setDoc(doc(db, 'productCosts', product.id), {
          productId: product.id,
          costPrice: Number.isFinite(nextCost) && nextCost >= 0 ? nextCost : currentCost,
          updatedAt: serverTimestamp(),
        });
      }
      setSavedProductId(product.id);
      window.setTimeout(() => setSavedProductId(null), 1600);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `products/${product.id}`);
    }
  }

  async function handleAdjustStock(product: Product, delta: number) {
    const nextStock = Math.max(0, product.stock + delta);
    try {
      await upsertProductDoc(product, { stock: nextStock });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `products/${product.id}`);
    }
  }

  async function handleToggleFlag(product: Product, field: 'isBestSeller' | 'isOnOffer') {
    try {
      await upsertProductDoc(product, { [field]: !product[field] });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `products/${product.id}`);
    }
  }

  async function handleDeleteProduct(productId: string) {
    if (!syncedProductIds.has(productId)) return;
    try {
      await deleteDoc(doc(db, 'products', productId));
      if (isSiteOwner) {
        await deleteDoc(doc(db, 'productCosts', productId));
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `products/${productId}`);
    }
  }

  const [busyInstallmentKey, setBusyInstallmentKey] = useState<string | null>(null);

  async function handleUpdateOrderStatus(orderId: string, status: OrderStatus) {
    try {
      await updateDoc(doc(db, 'orders', orderId), {
        status,
        updatedAt: serverTimestamp(),
      });
      const targetOrder = orders.find((o) => o.id === orderId);
      if (targetOrder) {
        void syncMerchantOrdersStatus(orderId, targetOrder.items, status);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
    }
  }

  async function handleSaveOrderShippingFee(order: Order) {
    if (!canStoreOps) return;
    if (order.status === 'delivered' || order.status === 'cancelled') return;
    if (order.onlinePaymentStatus === 'paid') return;
    if (order.transferVerificationStatus === 'verified') return;

    const parsedFee = Number(orderShippingFeeDraft);
    if (!Number.isFinite(parsedFee) || parsedFee < 0 || parsedFee > 1000) {
      setReassignFeedback('يرجى إدخال قيمة صحيحة لمصاريف الشحن بين 0 و 1000 ج.م.');
      return;
    }

    const newShippingFee = Math.round(parsedFee);
    const prevShippingFee =
      typeof order.codShippingFee === 'number' && Number.isFinite(order.codShippingFee)
        ? order.codShippingFee
        : 0;
    const feeDiff = newShippingFee - prevShippingFee;
    const newFinalTotal = Math.max(1, Math.round((order.finalTotal + feeDiff) * 100) / 100);
    const newShippingTotal = Math.max(0, Math.round((order.shippingTotal + feeDiff) * 100) / 100);
    const newMonthlyInstallment = calculateMonthlyAmount(newFinalTotal, order.paymentMethod);
    const safeNote = orderShippingNoteDraft.trim().slice(0, 240);
    const adjustedBy = (userDisplayName || userEmail || 'مشرف المتجر').trim().slice(0, 120);

    setSavingOrderShippingId(order.id);
    try {
      await updateDoc(doc(db, 'orders', order.id), {
        codShippingFee: newShippingFee,
        shippingTotal: newShippingTotal,
        finalTotal: newFinalTotal,
        monthlyInstallment: newMonthlyInstallment,
        shippingFeeNote: safeNote,
        shippingFeeAdjustedBy: adjustedBy,
        updatedAt: serverTimestamp(),
      });

      void logAdminAction({
        category: 'pricing',
        action: 'تعديل مصاريف شحن طلب',
        summary: `تعديل شحن الطلب ${order.orderNumber} من ${formatEGP(prevShippingFee)} إلى ${formatEGP(newShippingFee)} (الإجمالي: ${formatEGP(order.finalTotal)} ← ${formatEGP(newFinalTotal)})${safeNote ? ` — السبب: ${safeNote}` : ''}`,
        targetId: order.id,
        targetLabel: order.orderNumber,
        actorUid: userUid,
        actorName: adjustedBy,
        actorRole: isSiteOwner
          ? 'صاحب الموقع'
          : supervisorProfile?.role === 'scoped'
            ? 'مشرف قسم المتجر'
            : 'مشرف عام',
      });

      if (feeDiff !== 0 && order.customerId) {
        void sendSanadNotification({
          recipientUid: order.customerId,
          senderUid: userUid,
          category: 'system',
          title: `تحديث مصاريف الشحن للطلب ${order.orderNumber}`,
          body: `قام مشرف المتجر بتعديل مصاريف الشحن إلى ${formatEGP(newShippingFee)} ليصبح الإجمالي النهائي ${formatEGP(newFinalTotal)}${safeNote ? ` (${safeNote})` : ''}.`,
          targetPage: 'track',
          refId: order.id,
        });
      }

      setEditingShippingOrderId(null);
      setReassignFeedback(
        `تم تعديل مصاريف شحن الطلب ${order.orderNumber} إلى ${formatEGP(newShippingFee)} (الإجمالي الجديد: ${formatEGP(newFinalTotal)}).`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${order.id}`);
    } finally {
      setSavingOrderShippingId(null);
    }
  }

  const inFlightInstallmentsRef = useRef<Set<string>>(new Set());

  async function handleToggleOrderInstallmentPaid(
    order: Order,
    installmentNumber: 1 | 2 | 3,
    markPaid: boolean
  ) {
    if (order.status === 'cancelled') return;
    if (order.paymentMethod !== 'salary' && order.paymentMethod !== 'installment3') return;
    const key = `${order.id}_${installmentNumber}`;
    if (inFlightInstallmentsRef.current.has(key)) return;
    inFlightInstallmentsRef.current.add(key);
    setBusyInstallmentKey(key);
    try {
      const orderRef = doc(db, 'orders', order.id);
      await runTransaction(db, async (tx) => {
        const snap = await tx.get(orderRef);
        if (!snap.exists()) return;
        const latestOrder = { id: snap.id, ...(snap.data() as Omit<Order, 'id'>) };
        if (
          latestOrder.status === 'cancelled' ||
          (latestOrder.paymentMethod !== 'salary' && latestOrder.paymentMethod !== 'installment3')
        ) {
          return;
        }
        const nextPaid = buildNextPaidInstallments(latestOrder, installmentNumber, markPaid);
        tx.update(orderRef, {
          paidInstallments: nextPaid,
          lastPaymentRecordedAt: serverTimestamp(),
          lastPaymentRecordedBy: userUid,
          updatedAt: serverTimestamp(),
        });
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${order.id}`);
    } finally {
      inFlightInstallmentsRef.current.delete(key);
      setBusyInstallmentKey(null);
    }
  }

  async function handleAssignCourier(order: Order, courierId: string): Promise<boolean> {
    try {
      if (!courierId) {
        await updateDoc(doc(db, 'orders', order.id), {
          assignedCourierId: '',
          assignedCourierName: '',
          assignedCourierPhone: '',
          pickupMerchants: [],
          courierSeen: true,
          updatedAt: serverTimestamp(),
        });
        return true;
      }
      const chosen = couriers.find((c) => c.id === courierId);
      if (!chosen) return false;
      const pickupMerchants = buildPickupMerchantsList(order, merchants);
      await updateDoc(doc(db, 'orders', order.id), {
        assignedCourierId: chosen.id,
        assignedCourierName: chosen.name,
        assignedCourierPhone: chosen.phone,
        pickupMerchants,
        courierNotifiedAt: serverTimestamp(),
        courierSeen: false,
        updatedAt: serverTimestamp(),
      });
      return true;
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${order.id}`);
      return false;
    }
  }

  async function handleReassignNextCourier(order: Order) {
    const nextOption = pickNextAvailableCourier(couriers, orders, order);
    if (!nextOption) {
      setReassignFeedback('لا يوجد مندوب متاح آخر غير المندوب الحالي حالياً.');
      window.setTimeout(() => setReassignFeedback(null), 4000);
      return;
    }
    setReassigningOrderId(order.id);
    const ok = await handleAssignCourier(order, nextOption.courier.id);
    setReassigningOrderId(null);
    if (ok) {
      setReassignFeedback(
        `تم تحويل الطلب ${order.orderNumber} فوراً إلى المندوب «${nextOption.courier.name}» (${
          nextOption.activeOrderCount === 0
            ? 'متاح الآن'
            : `${nextOption.activeOrderCount} طلب نشط`
        }) وإرسال إشعار جديد ✓`
      );
      window.setTimeout(() => setReassignFeedback(null), 5000);
    }
  }

  function openDispatchModal(order: Order) {
    setDispatchModalOrder(order);
    const ranked = rankCouriersForOrder(couriers, orders, order);
    setSelectedDispatchCourierId(order.assignedCourierId || ranked[0]?.courier.id || '');
    setDispatchSuccessMsg(null);
  }

  async function handleConfirmDispatchModal() {
    if (!dispatchModalOrder || !selectedDispatchCourierId) return;
    setDispatchingCourier(true);
    setDispatchSuccessMsg(null);
    const chosen = couriers.find((c) => c.id === selectedDispatchCourierId);
    const ok = await handleAssignCourier(dispatchModalOrder, selectedDispatchCourierId);
    setDispatchingCourier(false);
    if (ok && chosen) {
      const pickupMerchants = buildPickupMerchantsList(dispatchModalOrder, merchants);
      setDispatchModalOrder((prev) =>
        prev
          ? {
              ...prev,
              assignedCourierId: chosen.id,
              assignedCourierName: chosen.name,
              assignedCourierPhone: chosen.phone,
              pickupMerchants,
              courierSeen: false,
            }
          : null
      );
      setDispatchSuccessMsg(
        `تم إسناد الطلب وإرسال إشعار فوري للمندوب «${chosen.name}» بتفاصيل الطلبية وعنوان العميل وأسماء التجار ✓`
      );
    }
  }

  // Support replies, commercial promotions CRUD, and dynamic categories CRUD are handled inside
  // their dedicated sub-components under ./supervisor/.

  const courierRatingsMap = useMemo(() => {
    const acc: Record<string, { sum: number; count: number }> = {};
    for (const o of orders) {
      if (
        o.assignedCourierId &&
        typeof o.courierRating === 'number' &&
        o.courierRating >= 1 &&
        o.courierRating <= 5
      ) {
        const entry = acc[o.assignedCourierId] ?? { sum: 0, count: 0 };
        entry.sum += o.courierRating;
        entry.count += 1;
        acc[o.assignedCourierId] = entry;
      }
    }
    const result: Record<string, { avg: number; count: number }> = {};
    for (const [id, data] of Object.entries(acc)) {
      result[id] = {
        avg: Math.round((data.sum / data.count) * 10) / 10,
        count: data.count,
      };
    }
    return result;
  }, [orders]);

  // Live clock for SLA overdue radar & 90-second courier acceptance countdown
  useEffect(() => {
    const intervalMs = activeTab === 'orders' ? 1000 : 15000;
    const id = window.setInterval(() => setNowMs(Date.now()), intervalMs);
    return () => window.clearInterval(id);
  }, [activeTab]);

  const slaSummary = useMemo(() => {
    let overduePending = 0;
    let overduePrep = 0;
    let overdueDelivery = 0;
    let timedOutCourierCount = 0;
    let warningCount = 0;
    let activeOrdersCount = 0;
    const urgentIds = new Set<string>();

    for (const o of orders) {
      if (o.status === 'delivered' || o.status === 'cancelled') continue;
      activeOrdersCount += 1;
      const sla = getOrderSlaStatus(o, nowMs);
      const ack = getCourierAcceptanceStatus(o, nowMs);

      if (sla.isOverdue) {
        urgentIds.add(o.id);
        if (o.status === 'pending') overduePending += 1;
        else if (o.status === 'confirmed' || o.status === 'preparing') overduePrep += 1;
        else if (o.status === 'out_for_delivery') overdueDelivery += 1;
      } else if (sla.isWarning) {
        warningCount += 1;
      }

      if (ack.isTimedOut) {
        timedOutCourierCount += 1;
        urgentIds.add(o.id);
      }
    }

    return {
      overduePending,
      overduePrep,
      overdueDelivery,
      timedOutCourierCount,
      warningCount,
      activeOrdersCount,
      urgentIds,
      totalUrgentCount: urgentIds.size,
    };
  }, [orders, nowMs]);

  const pendingTransferOrdersCount = useMemo(
    () =>
      orders.filter(
        (o) =>
          o.paymentMethod === 'instapay_wallet' &&
          o.status !== 'cancelled' &&
          (o.transferVerificationStatus || 'pending_review') === 'pending_review'
      ).length,
    [orders]
  );

  const filteredOrders = useMemo(() => {
    if (orderStatusFilter === 'all') return orders;
    if (orderStatusFilter === 'overdue') {
      return orders.filter((o) => slaSummary.urgentIds.has(o.id));
    }
    if (orderStatusFilter === 'pending_transfer') {
      return orders.filter(
        (o) =>
          o.paymentMethod === 'instapay_wallet' &&
          o.status !== 'cancelled' &&
          (o.transferVerificationStatus || 'pending_review') === 'pending_review'
      );
    }
    return orders.filter((o) => o.status === orderStatusFilter);
  }, [orders, orderStatusFilter, slaSummary.urgentIds]);

  const unreadThreadsCount = threads.filter((t) => t.unreadBySupervisor).length;
  const activeThread = threads.find((t) => t.id === selectedThreadId) || null;

  const totalSupervisorPendingAlerts =
    (canStoreOps ? slaSummary.totalUrgentCount + pendingReturnsCount : 0) +
    (canUsersHr ? pendingUserSuspensionsCount + pendingVerificationsCount + unreadThreadsCount : 0) +
    (canClinic ? pendingClinicDoctorsCount : 0) +
    (canErrands ? pendingErrandsCount : 0) +
    (canCar ? totalPendingSanadCarCount : 0) +
    (canRoadside ? totalPendingRoadsideCount : 0) +
    (canCraftsman ? totalPendingCraftsmanCount : 0) +
    (canGameya ? pendingGameyaCount : 0) +
    (canReviewServicePayments ? pendingServicePaymentsCount : 0);

  const supervisorTabLabels: Record<SupervisorTab, string> = {
    team_ops: 'إدارة المشرفين والشيفتات',
    team_tasks_notices: 'المهام الداخلية والتعميمات',
    service_payments:
      pendingServicePaymentsCount > 0
        ? `تحويلات الخدمات (${pendingServicePaymentsCount})`
        : 'تحويلات الخدمات',
    mobile_accessories: `إكسسوارات المحمول (${mobileAccessoriesProductsCount})`,
    products: `المنتجات والأسعار (${products.length})`,
    categories: `الأقسام والفئات (${categories.length})`,
    slides: 'السلايدات والبانرات',
    restaurant_slides: 'سلايدات المطاعم',
    orders: `الطلبات (${orders.length})`,
    users: `المستخدمون والنشاط (${users.length})`,
    clinic: `سند عيادة (${clinicDoctors.length})`,
    errands: `سند وصلي طلب (${errandDeliveries.length})`,
    sanad_car: `سند كار (${carDrivers.length + carIntercityRequests.length})`,
    sanad_roadside: `سند إنقاذ طريق (${roadsideRequests.length + roadsideProviders.length})`,
    sanad_craftsman: `سند صنايعي (${craftsmanRequests.length + craftsmanProviders.length})`,
    home_care_pricing: 'تسعير العلاج المنزلي',
    returns: `الاستبدال والاسترجاع (${returnRequests.length})`,
    verifications: `موافقات الرصيد والتوثيق (${employeeVerifications.length})`,
    gameya: `سند جمعية والربط (${gameyaSubscriptions.length})`,
    payroll: 'كشوفات المرتبات (HR)',
    settlements: 'حسابات التجار والمطاعم',
    support: `رسائل العملاء (${threads.length})`,
    promotions: `التنبيهات والعروض (${promotions.length})`,
  };

  function openSupervisorTab(tab: SupervisorTab) {
    setActiveTab(tab);
    setSectionsPopupOpen(false);
    setSectionsPopupQuery('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const supervisorPopupGroups = (() => {
    const q = sectionsPopupQuery.trim().toLowerCase();
    type PopupItem = {
      id: string;
      title: string;
      description: string;
      icon: React.ReactNode;
      active?: boolean;
      countLabel?: string;
      urgentCount?: number;
      onClick: () => void;
    };

    const groups: Array<{ id: string; title: string; items: PopupItem[] }> = [];

    groups.push({
      id: 'team',
      title: 'الإدارة والمهام والتعميمات',
      items: [
        ...(isGeneralSupervisor
          ? [
              {
                id: 'team_ops',
                title: 'إدارة المشرفين والشيفتات',
                description: 'توزيع الصلاحيات بين المشرفين وتنظيم فترات العمل والشيفتات',
                icon: <Users className="w-4.5 h-4.5" />,
                active: activeTab === 'team_ops',
                onClick: () => openSupervisorTab('team_ops'),
              },
            ]
          : []),
        {
          id: 'team_tasks_notices',
          title: 'المهام الداخلية والتعميمات',
          description: 'متابعة المهام المُسندة وتعميمات الإدارة مع تأكيد القراءة',
          icon: <Megaphone className="w-4.5 h-4.5" />,
          active: activeTab === 'team_tasks_notices',
          onClick: () => openSupervisorTab('team_tasks_notices'),
        },
        ...(canReviewServicePayments
          ? [
              {
                id: 'service_payments',
                title: 'تحويلات ومدفوعات الخدمات',
                description:
                  'مراجعة إيصالات إنستا باي والمحافظ والتحقق الفوري من معاملات فيزا لجميع خدماتك',
                icon: <Smartphone className="w-4.5 h-4.5" />,
                active: activeTab === 'service_payments',
                countLabel:
                  pendingServicePaymentsCount > 0
                    ? `${pendingServicePaymentsCount} بانتظار المراجعة`
                    : 'جميع الخدمات',
                urgentCount: pendingServicePaymentsCount,
                onClick: () => openSupervisorTab('service_payments'),
              },
            ]
          : []),
      ],
    });

    const storeItems: PopupItem[] = [];
    if (canMobileAccessories) {
      storeItems.push({
        id: 'mobile_accessories',
        title: 'إشراف قسم إكسسوارات المحمول',
        description:
          'متابعة طلبات إكسسوارات المحمول والتنسيق الفوري مع الدليفري وتعديل الأسعار وإضافة أو إزالة المنتجات',
        icon: <Smartphone className="w-4.5 h-4.5" />,
        active: activeTab === 'mobile_accessories',
        countLabel: `${mobileAccessoriesProductsCount} منتج`,
        onClick: () => openSupervisorTab('mobile_accessories'),
      });
    }
    if (canStoreOps) {
      storeItems.push(
        {
          id: 'orders',
          title: 'الطلبات وتوزيع المناديب',
          description: 'متابعة الطلبات الجارية وتوزيعها على المناديب ومراقبة التأخيرات',
          icon: <ShoppingCart className="w-4.5 h-4.5" />,
          active: activeTab === 'orders',
          countLabel: `${orders.length} طلب`,
          urgentCount: slaSummary.totalUrgentCount,
          onClick: () => openSupervisorTab('orders'),
        },
        {
          id: 'products',
          title: 'المنتجات والأسعار والمخزون',
          description: 'إضافة وتعديل المنتجات والأسعار والموافقة على منتجات التجار',
          icon: <Package className="w-4.5 h-4.5" />,
          active: activeTab === 'products',
          countLabel: `${products.length} منتج`,
          onClick: () => openSupervisorTab('products'),
        },
        {
          id: 'categories',
          title: 'الأقسام والفئات',
          description: 'تنظيم أقسام وفئات المتجر الرئيسية والفرعية',
          icon: <Layers className="w-4.5 h-4.5" />,
          active: activeTab === 'categories',
          countLabel: `${categories.length} قسم`,
          onClick: () => openSupervisorTab('categories'),
        },
        {
          id: 'slides',
          title: 'السلايدات والبانرات الرئيسية',
          description: 'إدارة صور السلايدات والبانرات المعروضة في واجهة المتجر الرئيسية',
          icon: <ImageIcon className="w-4.5 h-4.5" />,
          active: activeTab === 'slides',
          countLabel: `${heroSlides.length || 14} شريحة`,
          onClick: () => openSupervisorTab('slides'),
        },
        {
          id: 'restaurant_slides',
          title: 'سلايدات المطاعم والكافيهات',
          description: 'إدارة سلايدات عروض المطاعم والكافيهات الشريكة',
          icon: <UtensilsCrossed className="w-4.5 h-4.5" />,
          active: activeTab === 'restaurant_slides',
          countLabel: `${restaurantPromoSlides.length || 3} شريحة`,
          onClick: () => openSupervisorTab('restaurant_slides'),
        },
        {
          id: 'returns',
          title: 'الاستبدال والاسترجاع',
          description: 'فحص طلبات المرتجع والاستبدال واعتمادها للعملاء',
          icon: <RotateCcw className="w-4.5 h-4.5" />,
          active: activeTab === 'returns',
          countLabel: `${returnRequests.length} طلب`,
          urgentCount: pendingReturnsCount,
          onClick: () => openSupervisorTab('returns'),
        }
      );
    }
    if (isSiteOwner) {
      storeItems.push(
        {
          id: 'settlements',
          title: 'حسابات التجار والمطاعم',
          description: 'مراجعة مستحقات المتاجر والمطاعم الشريكة',
          icon: <Wallet className="w-4.5 h-4.5" />,
          active: activeTab === 'settlements',
          onClick: () => openSupervisorTab('settlements'),
        },
        {
          id: 'promotions',
          title: 'التنبيهات والعروض',
          description: 'إرسال تنبيهات العروض والخصومات لعملاء التطبيق',
          icon: <Megaphone className="w-4.5 h-4.5" />,
          active: activeTab === 'promotions',
          countLabel: `${promotions.length} عرض`,
          onClick: () => openSupervisorTab('promotions'),
        }
      );
    }
    if (storeItems.length > 0) {
      groups.push({ id: 'store', title: 'المتجر والطلبات والعروض', items: storeItems });
    }

    const serviceItems: PopupItem[] = [];
    if (canCar) {
      serviceItems.push({
        id: 'sanad_car',
        title: 'سند كار (داخل مطروح والمحافظات)',
        description: 'اعتماد الكباتن وتسعير رحلات المحافظات ومتابعة المشاوير',
        icon: <Car className="w-4.5 h-4.5" />,
        active: activeTab === 'sanad_car',
        countLabel: `${carDrivers.length + carIntercityRequests.length}`,
        urgentCount: totalPendingSanadCarCount,
        onClick: () => openSupervisorTab('sanad_car'),
      });
    }
    if (canErrands) {
      serviceItems.push({
        id: 'errands',
        title: 'مشرف قسم الدليفري والتوصيل',
        description: 'تتبع المناديب، توزيع المشاوير، قبول المناديب الجدد، الإجازات، ورفع الحوافز والخصومات للـ HR',
        icon: <Bike className="w-4.5 h-4.5" />,
        active: activeTab === 'errands',
        countLabel: `${couriers.filter((c) => c.active).length} مندوب · ${errandDeliveries.length} مشوار`,
        urgentCount: pendingErrandsCount + couriers.filter((c) => c.status === 'pending').length,
        onClick: () => openSupervisorTab('errands'),
      });
    }
    if (canClinic) {
      serviceItems.push({
        id: 'clinic',
        title: 'سند عيادة',
        description: 'مراجعة طلبات الأطباء وإدارة حجوزات العيادات',
        icon: <Stethoscope className="w-4.5 h-4.5" />,
        active: activeTab === 'clinic',
        countLabel: `${clinicDoctors.length} طبيب`,
        urgentCount: pendingClinicDoctorsCount,
        onClick: () => openSupervisorTab('clinic'),
      });
    }
    if (canRoadside) {
      serviceItems.push({
        id: 'sanad_roadside',
        title: 'سند إنقاذ طريق',
        description: 'متابعة بلاغات الأوناش الطارئة واعتماد وحدات الإنقاذ',
        icon: <Truck className="w-4.5 h-4.5" />,
        active: activeTab === 'sanad_roadside',
        countLabel: `${roadsideRequests.length + roadsideProviders.length}`,
        urgentCount: totalPendingRoadsideCount,
        onClick: () => openSupervisorTab('sanad_roadside'),
      });
    }
    if (canCraftsman) {
      serviceItems.push({
        id: 'sanad_craftsman',
        title: 'سند صنايعي',
        description: 'تسعير وإسناد طلبات الصيانة المنزلية واعتماد الصنايعية',
        icon: <Wrench className="w-4.5 h-4.5" />,
        active: activeTab === 'sanad_craftsman',
        countLabel: `${craftsmanRequests.length + craftsmanProviders.length}`,
        urgentCount: totalPendingCraftsmanCount,
        onClick: () => openSupervisorTab('sanad_craftsman'),
      });
    }
    if (canHomeCare) {
      serviceItems.push({
        id: 'home_care_pricing',
        title: 'تسعير سند العلاج المنزلي',
        description: 'تعديل أسعار الحقن والمحاليل والغيار على الجروح مع حساب عمولة 5% المخفية تلقائياً',
        icon: <HeartPulse className="w-4.5 h-4.5" />,
        active: activeTab === 'home_care_pricing',
        countLabel: '6 خدمات · 5% تلقائي',
        onClick: () => openSupervisorTab('home_care_pricing'),
      });
    }
    if (canGameya) {
      serviceItems.push({
        id: 'gameya',
        title: 'سند جمعية والربط',
        description: 'مراجعة اشتراكات الجمعيات الشهرية واعتمادها',
        icon: <Coins className="w-4.5 h-4.5" />,
        active: activeTab === 'gameya',
        countLabel: `${gameyaSubscriptions.length} اشتراك`,
        urgentCount: pendingGameyaCount,
        onClick: () => openSupervisorTab('gameya'),
      });
    }
    if (onOpenStandaloneService) {
      for (const svc of assignedStandaloneMeta) {
        if (!svc.standalonePage) continue;
        const targetPage = svc.standalonePage;
        serviceItems.push({
          id: `standalone_${svc.id}`,
          title: `إشراف: ${svc.labelAr}`,
          description: 'فتح مكتب الإشراف المباشر لهذه الخدمة',
          icon: <ShieldCheck className="w-4.5 h-4.5" />,
          onClick: () => {
            setSectionsPopupOpen(false);
            onOpenStandaloneService(targetPage);
          },
        });
      }
    }
    if (serviceItems.length > 0) {
      groups.push({ id: 'services', title: 'خدمات سند المباشرة', items: serviceItems });
    }

    const usersItems: PopupItem[] = [];
    if (canUsersHr) {
      usersItems.push(
        {
          id: 'verifications',
          title: 'موافقات الرصيد والتوثيق',
          description: 'مراجعة بطاقات الموظفين والموافقة على تفعيل الرصيد الشهري',
          icon: <ShieldCheck className="w-4.5 h-4.5" />,
          active: activeTab === 'verifications',
          countLabel: `${employeeVerifications.length} طلب`,
          urgentCount: pendingVerificationsCount,
          onClick: () => openSupervisorTab('verifications'),
        },
        {
          id: 'users',
          title: 'المستخدمون والنشاط',
          description: 'متابعة حسابات العملاء وسجل النشاط وطلبات الإيقاف',
          icon: <Users className="w-4.5 h-4.5" />,
          active: activeTab === 'users',
          countLabel: `${users.length} عميل`,
          urgentCount: pendingUserSuspensionsCount,
          onClick: () => openSupervisorTab('users'),
        },
        {
          id: 'support',
          title: 'رسائل العملاء والدعم',
          description: 'الرد المباشر على محادثات واستفسارات المستخدمين',
          icon: <MessageSquare className="w-4.5 h-4.5" />,
          active: activeTab === 'support',
          countLabel: `${threads.length} محادثة`,
          urgentCount: unreadThreadsCount,
          onClick: () => openSupervisorTab('support'),
        },
        {
          id: 'payroll',
          title: 'كشوفات المرتبات (HR)',
          description: 'متابعة وتصدير كشوف خصومات الرواتب للشركات المتعاقدة',
          icon: <FileSpreadsheet className="w-4.5 h-4.5" />,
          active: activeTab === 'payroll',
          onClick: () => openSupervisorTab('payroll'),
        }
      );
    }
    if (usersItems.length > 0) {
      groups.push({ id: 'users_hr', title: 'العملاء والتوثيق والموارد البشرية', items: usersItems });
    }

    if (!q) return groups;
    return groups
      .map((g) => ({
        ...g,
        items: g.items.filter(
          (item) =>
            item.title.toLowerCase().includes(q) ||
            item.description.toLowerCase().includes(q) ||
            g.title.toLowerCase().includes(q)
        ),
      }))
      .filter((g) => g.items.length > 0);
  })();

  const quickStripTabs = useMemo<SupervisorTab[]>(() => {
    const base = [...allowedTabs.slice(0, 5)];
    if (
      canMobileAccessories &&
      allowedTabs.includes('mobile_accessories') &&
      !base.includes('mobile_accessories')
    ) {
      base.push('mobile_accessories');
    }
    if (canHomeCare && allowedTabs.includes('home_care_pricing') && !base.includes('home_care_pricing')) {
      base.push('home_care_pricing');
    }
    return base;
  }, [allowedTabs, canHomeCare, canMobileAccessories]);

  return (
    <div className="space-y-6">
      {/* Live Shift Check-In & Handover Bar */}
      <StaffShiftStatusBar
        userUid={userUid}
        userEmail={userEmail}
        userDisplayName={userDisplayName}
        staffProfile={supervisorProfile}
        isSiteOwner={isSiteOwner}
      />

      {/* Header & Operational Tabs */}
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span className="font-semibold">لوحة تحكم المشرفين</span>
              <span aria-hidden="true">/</span>
              <span className="font-bold text-[#C86D24] truncate">
                {supervisorTabLabels[activeTab]}
              </span>
              {supervisorProfile?.shiftType && (
                <span className="inline-flex items-center gap-1 text-emerald-800 font-semibold">
                  · <Clock className="w-3.5 h-3.5" /> {STAFF_SHIFT_LABELS[supervisorProfile.shiftType]}
                  {supervisorProfile.shiftHours ? ` (${supervisorProfile.shiftHours})` : ''}
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2 mt-1">
              <h1 className="font-display text-lg sm:text-xl font-bold text-[#13202C]">
                {supervisorTabLabels[activeTab]}
              </h1>
              <span className="text-[11px] font-semibold text-slate-500">
                ·{' '}
                {isSiteOwner
                  ? 'صاحب الموقع (صلاحية كاملة)'
                  : isGeneralSupervisor
                    ? 'مشرف عام (كافة الأقسام)'
                    : `مشرف مخصص (${assignedScopes.length} ${assignedScopes.length === 1 ? 'خدمة' : 'خدمات'})`}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <button
              type="button"
              onClick={() => setMonthlySettlementOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 shrink-0" />
              <span>تقارير التسوية الشهرية</span>
            </button>

            {supervisorProfile && !isSiteOwner && (
              <button
                type="button"
                onClick={() => setLeaveModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <CalendarDays className="w-3.5 h-3.5" />
                <span>{isGeneralSupervisor ? 'طلب إجازة للمالك' : 'طلب إجازة'}</span>
              </button>
            )}

            {(allowedTabs.length > 0 || assignedStandaloneMeta.length > 0) && (
              <button
                type="button"
                onClick={() => setSectionsPopupOpen(true)}
                aria-haspopup="dialog"
                aria-expanded={sectionsPopupOpen}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#13202C] hover:bg-[#1E3142] text-white text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LayoutGrid className="w-4 h-4 text-amber-300 shrink-0" />
                <span>قائمة الأقسام والخدمات</span>
                {totalSupervisorPendingAlerts > 0 && (
                  <span className="px-1.5 py-0.5 rounded bg-rose-600 text-white font-mono-nums text-[10px] font-extrabold leading-none">
                    {totalSupervisorPendingAlerts}
                  </span>
                )}
              </button>
            )}
          </div>
        </div>

        {/* Escalated Support Tickets from Customer Service for this Supervisor's Service(s) */}
        <SupervisorEscalatedTicketsPanel
          assignedScopes={assignedScopes}
          isGeneral={isGeneralSupervisor}
          supervisorName={supervisorProfile?.name || userDisplayName}
        />

        {/* Compact Single-Row Quick Switch Strip + Popup Launcher */}
        {allowedTabs.length > 0 || assignedStandaloneMeta.length > 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-2 flex flex-nowrap items-center gap-1.5 overflow-x-auto">
            {quickStripTabs.map((tab) => {
              const active =
                activeTab === tab || (tab === 'slides' && activeTab === 'restaurant_slides');
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => openSupervisorTab(tab)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#13202C] text-white'
                      : 'bg-[#F8F9FA] text-slate-700 border border-slate-200 hover:border-[#C86D24]'
                  }`}
                >
                  {supervisorTabLabels[tab]}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setSectionsPopupOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg bg-[#C86D24] hover:bg-[#AE5D1D] text-white whitespace-nowrap shrink-0 cursor-pointer mr-auto"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>كل الأقسام ({allowedTabs.length + assignedStandaloneMeta.length})</span>
            </button>
          </div>
        ) : (
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-5 text-center text-xs text-amber-950">
            لم يتم تخصيص خدمات إشراف لحسابك بعد. يرجى التواصل مع صاحب الموقع لتفعيل خدمات الإشراف المخصصة لك.
          </div>
        )}

        {anySupervisorListAtCap && recordCap < 500 && (
          <div className="bg-sky-50/70 border border-sky-200 rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-sky-900">
              لضمان سرعة اللوحة يتم عرض أحدث <span className="font-mono-nums font-bold">{recordCap}</span> سجل في كل قسم.
            </span>
            <button
              type="button"
              onClick={() => setRecordCap(500)}
              className="px-3 py-1.5 rounded-lg bg-[#13202C] text-white font-bold hover:bg-[#1E3142] transition-colors cursor-pointer"
            >
              عرض سجلات أقدم (حتى 500)
            </button>
          </div>
        )}
      </div>

      {/* All Supervisor Sections & Services Popup Screen */}
      {sectionsPopupOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="supervisor-sections-popup-title"
          onClick={() => setSectionsPopupOpen(false)}
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-4xl max-h-[88vh] bg-white rounded-2xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="px-5 py-4 bg-[#13202C] text-white flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-white/10 flex items-center justify-center shrink-0">
                  <LayoutGrid className="w-4.5 h-4.5 text-amber-300" />
                </div>
                <div className="min-w-0">
                  <h2
                    id="supervisor-sections-popup-title"
                    className="font-display text-base font-bold leading-snug"
                  >
                    جميع أقسام وخدمات الإشراف
                  </h2>
                  <p className="text-[11px] text-slate-300 truncate">
                    اختر القسم أو الخدمة للانتقال المباشر مع عرض عدادات الطلبات المعلّقة
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSectionsPopupOpen(false)}
                aria-label="إغلاق قائمة أقسام المشرف"
                className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
              >
                <X className="w-4.5 h-4.5" />
              </button>
            </div>

            <div className="px-5 py-3 border-b border-slate-200 bg-[#F8F9FA] shrink-0">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={sectionsPopupQuery}
                  onChange={(e) => setSectionsPopupQuery(e.target.value)}
                  placeholder="ابحث عن قسم أو خدمة (مثال: طلبات، سند كار، توثيق، عيادة، مياه)..."
                  className="w-full text-xs sm:text-sm pr-9 pl-9 py-2 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
                />
                {sectionsPopupQuery && (
                  <button
                    type="button"
                    onClick={() => setSectionsPopupQuery('')}
                    aria-label="مسح البحث"
                    className="p-1 text-slate-400 hover:text-[#13202C] absolute left-2 top-1/2 -translate-y-1/2 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            <div className="p-4 sm:p-5 overflow-y-auto space-y-5 flex-1">
              {supervisorPopupGroups.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-500">
                  لا يوجد قسم مطابق لبحثك «{sectionsPopupQuery}»
                </div>
              ) : (
                supervisorPopupGroups.map((group) => (
                  <div key={group.id} className="space-y-2.5">
                    <h3 className="text-xs font-bold text-slate-500 px-0.5">{group.title}</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                      {group.items.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={item.onClick}
                          className={`text-right p-3.5 rounded-xl border transition-all flex items-start gap-3 cursor-pointer ${
                            item.active
                              ? 'bg-amber-50/80 border-[#C86D24] ring-1 ring-[#C86D24]/30'
                              : item.urgentCount && item.urgentCount > 0
                                ? 'bg-rose-50/40 border-rose-200 hover:border-rose-400'
                                : 'bg-white border-slate-200 hover:border-[#13202C] hover:bg-slate-50/70'
                          }`}
                        >
                          <div
                            className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                              item.active
                                ? 'bg-[#13202C] text-amber-300'
                                : item.urgentCount && item.urgentCount > 0
                                  ? 'bg-rose-600 text-white'
                                  : 'bg-slate-100 text-[#13202C]'
                            }`}
                          >
                            {item.icon}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold text-[#13202C] leading-snug">
                                {item.title}
                              </span>
                              <ChevronLeft className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            </div>
                            <p className="text-[11px] text-slate-500 mt-1 leading-relaxed line-clamp-2">
                              {item.description}
                            </p>
                            {(item.countLabel || (item.urgentCount && item.urgentCount > 0)) && (
                              <div className="mt-1.5 flex items-center gap-2 text-[11px] font-mono-nums font-bold">
                                {item.countLabel && (
                                  <span className="text-slate-600">{item.countLabel}</span>
                                )}
                                {item.urgentCount && item.urgentCount > 0 ? (
                                  <span className="text-rose-700">
                                    · {item.urgentCount} بانتظار المراجعة
                                  </span>
                                ) : null}
                              </div>
                            )}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 1: PRODUCTS, PRICING & INVENTORY */}
      {canStoreOps && activeTab === 'products' && (
        <div className="space-y-5">
          {productsLoaded && unsyncedSeedProducts.length > 0 && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-xs text-amber-950 leading-relaxed">
                <strong>
                  يوجد {unsyncedSeedProducts.length} منتج من الكتالوج الجديد بانتظار المزامنة في قاعدة البيانات:
                </strong>{' '}
                تظهر المنتجات حالياً للعملاء بشكل فوري ويمكنك تعديل أي منتج مباشرة، أو النقر لمزامنتها بالكامل دفعة واحدة.
              </div>
              <button
                type="button"
                disabled={seeding}
                onClick={handleSeedDefaultCatalog}
                className="inline-flex items-center gap-2 px-4 py-2 bg-[#13202C] text-white text-xs font-semibold rounded-lg hover:bg-[#1E3142] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Database className="w-4 h-4" />
                <span>
                  {seeding
                    ? seedingProgress
                      ? `جاري الحفظ (${seedingProgress.done}/${seedingProgress.total})...`
                      : 'جاري المزامنة...'
                    : `مزامنة وحفظ الكتالوج (${unsyncedSeedProducts.length} منتج)`}
                </span>
              </button>
            </div>
          )}

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="text-xs text-slate-600">
              ملاحظة التسعير الداخلي: يُضاف تلقائياً 30 ج.م توصيل + (0% عند الاستلام / 5% عند المرتب
              / 10% تقسيط 3 شهور) ولا يظهر التفصيل للعميل.
            </div>
            <button
              type="button"
              onClick={() => setShowAddForm((v) => !v)}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#C86D24] text-white text-xs font-semibold rounded-lg hover:bg-[#AE5D1D] transition-colors whitespace-nowrap shrink-0 self-start cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{showAddForm ? 'إغلاق النموذج' : 'إضافة منتج جديد'}</span>
            </button>
          </div>

          {/* Merchant Price Lists Confirmation Panel (+5% Hidden App Profit on Confirmation) */}
          {merchantPriceListsSummary.length > 0 && (
            <section className="bg-gradient-to-l from-amber-50/80 via-white to-emerald-50/40 border border-amber-200 rounded-xl p-4 sm:p-5 space-y-3.5">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <div className="w-9 h-9 rounded-lg bg-[#13202C] text-[#F59E0B] flex items-center justify-center shrink-0 mt-0.5">
                    <Store className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="font-display text-sm sm:text-base font-bold text-[#13202C]">
                      تأكيد قوائم أسعار ومنتجات التجار (+5% أرباح للتطبيق تلقائياً)
                    </h2>
                    <p className="text-[11px] text-slate-600 mt-0.5 leading-relaxed">
                      بمجرد تأكيد قائمة أسعار ومنتجات التاجر هنا، يُضاف تلقائياً{' '}
                      <strong className="text-[#C86D24]">5% مباشرًة</strong> على سعر كل منتج كأرباح
                      خاصة بالتطبيق دون ظهورها للعميل أو التاجر على الموقع إطلاقاً.
                    </p>
                  </div>
                </div>

                {totalPendingMerchantProducts > 0 && (
                  <button
                    type="button"
                    disabled={confirmingMerchantId !== null}
                    onClick={() => {
                      const allPending = merchantPriceListsSummary.flatMap(
                        (g) => g.pendingProducts
                      );
                      void handleConfirmMerchantProductsBatch(
                        allPending,
                        'جميع التجار',
                        '__ALL__'
                      );
                    }}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold rounded-lg disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>
                      {confirmingMerchantId === '__ALL__'
                        ? 'جاري التأكيد...'
                        : `تأكيد جميع القوائم المعلقة (${totalPendingMerchantProducts} منتج)`}
                    </span>
                  </button>
                )}
              </div>

              {priceConfirmFeedback && (
                <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-900">
                  {priceConfirmFeedback}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                {merchantPriceListsSummary.map((group) => {
                  const hasPending = group.pendingProducts.length > 0;
                  const isBusy = confirmingMerchantId === group.merchantId;
                  return (
                    <div
                      key={group.merchantId}
                      className={`rounded-xl border p-3.5 flex flex-col justify-between gap-3 ${
                        hasPending
                          ? 'bg-white border-amber-300 shadow-2xs'
                          : 'bg-white/80 border-emerald-200'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-bold text-xs text-[#13202C] truncate">
                            {group.shopName}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5 font-mono-nums">
                            {group.confirmedProducts.length} مؤكد (+5%) ·{' '}
                            <span
                              className={
                                hasPending ? 'text-[#C86D24] font-bold' : 'text-emerald-700'
                              }
                            >
                              {group.pendingProducts.length} بانتظار التأكيد
                            </span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setOnlyMerchantProducts(true);
                            setProductSearch(group.shopName);
                          }}
                          className="text-[11px] font-semibold text-[#C86D24] hover:underline shrink-0 cursor-pointer"
                        >
                          عرض المنتجات
                        </button>
                      </div>

                      {hasPending ? (
                        <button
                          type="button"
                          disabled={confirmingMerchantId !== null}
                          onClick={() =>
                            handleConfirmMerchantProductsBatch(
                              group.pendingProducts,
                              group.shopName,
                              group.merchantId
                            )
                          }
                          className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 bg-[#13202C] hover:bg-[#C86D24] text-white text-xs font-bold rounded-lg disabled:opacity-50 transition-colors cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#F59E0B]" />
                          <span>
                            {isBusy
                              ? 'جاري تأكيد القائمة...'
                              : `تأكيد قائمة الأسعار والمنتجات (${group.pendingProducts.length})`}
                          </span>
                        </button>
                      ) : (
                        <div className="inline-flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>تم تأكيد جميع الأسعار (+5% مفعّلة) ✓</span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Search & Category Filter for Products Table */}
          <div className="bg-white border border-slate-200 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={productSearch}
                onChange={(e) => setProductSearch(e.target.value)}
                placeholder="ابحث باسم المنتج في جدول الأسعار والمخزون..."
                className="w-full text-xs pr-9 pl-3 py-2 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                aria-pressed={onlyMerchantProducts}
                onClick={() => setOnlyMerchantProducts((v) => !v)}
                className={`px-3 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                  onlyMerchantProducts
                    ? 'bg-[#C86D24] text-white border-[#C86D24]'
                    : 'bg-[#F8F9FA] text-[#13202C] border-slate-200 hover:border-[#C86D24]'
                }`}
              >
                منتجات التجار فقط
              </button>
              <select
                value={productCategoryFilter}
                onChange={(e) => setProductCategoryFilter(e.target.value as CategoryId | 'all')}
                className="text-xs font-semibold px-3 py-2 bg-[#F8F9FA] border border-slate-200 rounded-lg text-[#13202C] focus:outline-none focus:border-[#C86D24] cursor-pointer"
              >
                <option value="all">كل الأقسام ({products.length})</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nameAr}
                  </option>
                ))}
              </select>
              <span className="font-mono-nums text-xs text-slate-500 whitespace-nowrap">
                {filteredAdminProducts.length} نتيجة
              </span>
            </div>
          </div>

          {/* Add New Product Form */}
          {showAddForm && (
            <form
              onSubmit={handleAddProduct}
              className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
            >
              <h2 className="font-display text-base font-bold text-[#13202C]">إضافة منتج جديد للمتجر</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">اسم المنتج</label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={140}
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="مثال: أرز بسمتي هندي فاخر"
                    className="w-full text-xs px-3 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">القسم</label>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value as CategoryId)}
                    className="w-full text-xs px-3 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nameAr}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">الوحدة</label>
                  <input
                    type="text"
                    required
                    maxLength={40}
                    value={newUnitLabel}
                    onChange={(e) => setNewUnitLabel(e.target.value)}
                    placeholder="1 كجم / عبوة"
                    className="w-full text-xs px-3 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {isWeightBasedProduct({ category: newCategory })
                      ? 'السعر الرئيسي للكيلو الواحد (ج.م)'
                      : 'السعر الرئيسي (ج.م)'}
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    max={500000}
                    value={newBasePrice}
                    onChange={(e) => setNewBasePrice(e.target.value)}
                    className="w-full font-mono-nums text-xs px-3 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    سعر التكلفة / الجملة (ج.م)
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    max={500000}
                    value={newCostPrice}
                    onChange={(e) => setNewCostPrice(e.target.value)}
                    className="w-full font-mono-nums text-xs px-3 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    السعر قبل العرض (اختياري)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={500000}
                    value={newComparePrice}
                    onChange={(e) => setNewComparePrice(e.target.value)}
                    placeholder="اختياري"
                    className="w-full font-mono-nums text-xs px-3 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    الكمية بالمخزون
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    max={100000}
                    value={newStock}
                    onChange={(e) => setNewStock(e.target.value)}
                    className="w-full font-mono-nums text-xs px-3 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
                  />
                </div>

                <div className="sm:col-span-2 lg:col-span-4">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">وصف المنتج</label>
                  <input
                    type="text"
                    required
                    maxLength={600}
                    value={newDesc}
                    onChange={(e) => setNewDesc(e.target.value)}
                    placeholder="وصف مختصر وواضح لمواصفات المنتج"
                    className="w-full text-xs px-3 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
                  />
                </div>

                <div className="sm:col-span-2 lg:col-span-4">
                  <ProductImagePicker value={newImageUrl} onChange={setNewImageUrl} />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-slate-100">
                <div className="flex items-center gap-5 text-xs">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newBestSeller}
                      onChange={(e) => setNewBestSeller(e.target.checked)}
                      className="rounded border-slate-300"
                    />
                    <span>عرض ضمن الأكثر مبيعاً</span>
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newOnOffer}
                      onChange={(e) => setNewOnOffer(e.target.checked)}
                      className="rounded border-slate-300"
                    />
                    <span>عرض ضمن العروض</span>
                  </label>

                  {newOnOffer && (
                    <div className="inline-flex items-center gap-2">
                      <label
                        htmlFor="new-offer-ends-at"
                        className="text-xs font-semibold text-slate-700 whitespace-nowrap"
                      >
                        انتهاء العرض (اختياري):
                      </label>
                      <input
                        id="new-offer-ends-at"
                        type="datetime-local"
                        value={newOfferEndsAt}
                        onChange={(e) => setNewOfferEndsAt(e.target.value)}
                        className="font-mono-nums text-xs px-2.5 py-1.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
                      />
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={savingProduct}
                  className="px-5 py-2.5 bg-[#13202C] text-white text-xs font-semibold rounded-lg hover:bg-[#1E3142] disabled:opacity-50 cursor-pointer"
                >
                  {savingProduct ? 'جاري الإضافة...' : 'حفظ وإضافة المنتج'}
                </button>
              </div>
            </form>
          )}

          {/* Products Data Table */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
            <table className="w-full text-right border-collapse min-w-[820px]">
              <thead>
                <tr className="border-b border-slate-200 bg-[#F8F9FA] text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">المنتج</th>
                  <th className="py-3 px-3">السعر الرئيسي</th>
                  <th className="py-3 px-3">سعر التكلفة</th>
                  <th className="py-3 px-3">السعر النهائي للعميل</th>
                  <th className="py-3 px-3">المخزون</th>
                  <th className="py-3 px-3">التصنيف بالرئيسية</th>
                  <th className="py-3 px-4 text-left">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredAdminProducts.slice(0, productVisibleLimit).map((p) => {
                  const isSynced = syncedProductIds.has(p.id);
                  const currentCost = costsMap[p.id] ?? Math.round(p.basePrice * 0.78);
                  const draft = priceDrafts[p.id] ?? {
                    base: String(p.basePrice),
                    cost: String(currentCost),
                  };
                  const previewBase = Number(draft.base) || p.basePrice;

                  return (
                    <tr key={p.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <img
                            src={p.imageUrl}
                            alt={p.name}
                            referrerPolicy="no-referrer"
                            className="w-10 h-10 rounded-md object-cover bg-slate-100 shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="font-semibold text-[#13202C] truncate max-w-[200px]">
                              {p.name}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {getCategoryName(p.category)} · {p.unitLabel}
                            </div>
                            {p.merchantShopName && (
                              <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                                <span className="text-[10px] font-semibold text-[#C86D24]">
                                  تاجر: {p.merchantShopName}
                                </span>
                                {p.supervisorPriceConfirmed ? (
                                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800">
                                    ✓ مؤكد (+5% ربح)
                                  </span>
                                ) : (
                                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-800">
                                    بانتظار تأكيد المشرف
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-3">
                        <input
                          type="number"
                          min={1}
                          value={draft.base}
                          onChange={(e) =>
                            setPriceDrafts((prev) => ({
                              ...prev,
                              [p.id]: { base: e.target.value, cost: draft.cost },
                            }))
                          }
                          className="w-20 font-mono-nums px-2 py-1.5 bg-[#F8F9FA] border border-slate-200 rounded-md text-xs"
                        />
                        {p.merchantId && p.supervisorPriceConfirmed && (
                          <div className="text-[10px] text-emerald-700 font-mono-nums mt-1 leading-tight">
                            التاجر: {formatEGP(p.merchantOriginalPrice ?? p.basePrice)} · +5%:{' '}
                            {formatEGP(p.appProfitAmount ?? 0)}
                          </div>
                        )}
                      </td>

                      <td className="py-3 px-3">
                        <input
                          type="number"
                          min={0}
                          value={draft.cost}
                          onChange={(e) =>
                            setPriceDrafts((prev) => ({
                              ...prev,
                              [p.id]: { base: draft.base, cost: e.target.value },
                            }))
                          }
                          className="w-20 font-mono-nums px-2 py-1.5 bg-[#F8F9FA] border border-slate-200 rounded-md text-xs"
                        />
                      </td>

                      <td className="py-3 px-3 font-mono-nums text-[11px] text-slate-600 space-y-0.5">
                        <div>استلام: {formatEGP(calculateFinalUnitPrice(previewBase, 'cod'))}</div>
                        <div>مرتب: {formatEGP(calculateFinalUnitPrice(previewBase, 'salary'))}</div>
                        <div>3 شهور: {formatEGP(calculateFinalUnitPrice(previewBase, 'installment3'))}</div>
                      </td>

                      <td className="py-3 px-3">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleAdjustStock(p, -1)}
                            className="w-6 h-6 rounded border border-slate-200 hover:bg-slate-100 font-bold cursor-pointer"
                          >
                            -
                          </button>
                          <span className="font-mono-nums font-bold text-[#13202C] min-w-[28px] text-center">
                            {p.stock}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleAdjustStock(p, 5)}
                            className="px-1.5 h-6 rounded border border-slate-200 hover:bg-slate-100 font-semibold cursor-pointer"
                          >
                            +5
                          </button>
                        </div>
                      </td>

                      <td className="py-3 px-3">
                        <div className="flex flex-col gap-1">
                          <button
                            type="button"
                            onClick={() => handleToggleFlag(p, 'isBestSeller')}
                            className={`text-right text-[11px] font-semibold cursor-pointer ${
                              p.isBestSeller ? 'text-[#C86D24]' : 'text-slate-400 hover:text-slate-700'
                            }`}
                          >
                            {p.isBestSeller ? '✓ الأكثر مبيعاً' : '+ الأكثر مبيعاً'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleFlag(p, 'isOnOffer')}
                            className={`text-right text-[11px] font-semibold cursor-pointer ${
                              p.isOnOffer ? 'text-emerald-700' : 'text-slate-400 hover:text-slate-700'
                            }`}
                          >
                            {p.isOnOffer ? '✓ ضمن العروض' : '+ ضمن العروض'}
                          </button>
                        </div>
                      </td>

                      <td className="py-3 px-4 text-left">
                        <div className="inline-flex items-center gap-1.5">
                          {p.merchantId && !p.supervisorPriceConfirmed && (
                            <button
                              type="button"
                              disabled={confirmingProductId === p.id}
                              onClick={() => handleConfirmSingleMerchantProduct(p)}
                              title="تأكيد سعر التاجر وإضافة 5% تلقائياً لأرباح التطبيق (مخفي عن الموقع)"
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-emerald-700 text-white rounded-md hover:bg-emerald-800 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>
                                {confirmingProductId === p.id ? 'جاري...' : 'تأكيد (+5%)'}
                              </span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleSaveProductPricing(p)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#13202C] text-white rounded-md hover:bg-[#C86D24] transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>{savedProductId === p.id ? 'تم الحفظ' : 'حفظ السعر'}</span>
                          </button>
                          <button
                            type="button"
                            disabled={!isSynced}
                            onClick={() => handleDeleteProduct(p.id)}
                            aria-label="إزالة المنتج"
                            title={isSynced ? 'إزالة المنتج' : 'تتم الإزالة بعد المزامنة في قاعدة البيانات'}
                            className="p-1.5 text-slate-400 hover:text-rose-600 disabled:opacity-35 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {filteredAdminProducts.length > productVisibleLimit && (
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => setProductVisibleLimit((prev) => prev + 30)}
                className="px-5 py-2 bg-white border border-slate-300 text-[#13202C] text-xs font-bold rounded-lg hover:border-[#C86D24] hover:text-[#C86D24] transition-colors cursor-pointer"
              >
                عرض المزيد ({filteredAdminProducts.length - productVisibleLimit} منتج متبقٍ)
              </button>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: ORDERS TRACKING & MANAGEMENT */}
      {canStoreOps && activeTab === 'orders' && (
        <div className="space-y-4">
          {/* Store InstaPay & E-Wallet Receiving Accounts (Editable by Site Owner Only) */}
          <SupervisorPaymentAccountsBar
            reviewerLabel={userDisplayName || userEmail || 'مشرف المتجر'}
            canEdit={isSiteOwner}
          />

          {/* Store Delivery Shipping Fee Control (Editable by Store Ops Supervisor & Owner) */}
          <SupervisorShippingFeeBar
            reviewerLabel={userDisplayName || userEmail || 'مشرف المتجر'}
            canEdit={canStoreOps}
            actorUid={userUid}
            actorRole={
              isSiteOwner
                ? 'صاحب الموقع'
                : supervisorProfile?.role === 'scoped'
                  ? 'مشرف قسم المتجر'
                  : 'مشرف عام'
            }
          />

          {/* All Services InstaPay / E-Wallet / Visa Payment Review Queue */}
          <SupervisorServiceTransfersPanel
            reviewerLabel={userDisplayName || userEmail || 'مشرف الخدمات'}
            allowedServiceTypes={allowedServicePaymentTypes}
          />

          {/* SLA Overdue Radar & Courier 90s Timeout Monitor */}
          {slaSummary.totalUrgentCount > 0 || slaSummary.warningCount > 0 ? (
            <div
              className={`rounded-xl border p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 ${
                slaSummary.totalUrgentCount > 0
                  ? 'bg-rose-50 border-rose-300 text-rose-950'
                  : 'bg-amber-50 border-amber-300 text-amber-950'
              }`}
            >
              <div className="flex items-start gap-3">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                    slaSummary.totalUrgentCount > 0
                      ? 'bg-rose-600 text-white'
                      : 'bg-amber-500 text-white'
                  }`}
                >
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <div className="font-display text-sm font-extrabold flex flex-wrap items-center gap-2">
                    <span>رادار الطلبات المتأخرة ومهلة القبول</span>
                    {slaSummary.totalUrgentCount > 0 && (
                      <span className="px-2 py-0.5 rounded-md bg-rose-600 text-white font-mono-nums text-[11px] font-bold">
                        {slaSummary.totalUrgentCount} يتطلب تدخل فوري
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                    {slaSummary.overduePending > 0 && (
                      <span>
                        • بانتظار التأكيد (+5 د):{' '}
                        <strong className="font-mono-nums text-rose-800">
                          {slaSummary.overduePending}
                        </strong>
                      </span>
                    )}
                    {slaSummary.overduePrep > 0 && (
                      <span>
                        • تأخر بالتحضير (+20 د):{' '}
                        <strong className="font-mono-nums text-rose-800">
                          {slaSummary.overduePrep}
                        </strong>
                      </span>
                    )}
                    {slaSummary.overdueDelivery > 0 && (
                      <span>
                        • تأخر بالتوصيل (+35 د):{' '}
                        <strong className="font-mono-nums text-rose-800">
                          {slaSummary.overdueDelivery}
                        </strong>
                      </span>
                    )}
                    {slaSummary.timedOutCourierCount > 0 && (
                      <span>
                        • مندوب لم يقبل خلال 90 ث:{' '}
                        <strong className="font-mono-nums text-rose-800">
                          {slaSummary.timedOutCourierCount}
                        </strong>
                      </span>
                    )}
                    {slaSummary.warningCount > 0 && (
                      <span>
                        • تقترب من الحد الزمني:{' '}
                        <strong className="font-mono-nums text-amber-800">
                          {slaSummary.warningCount}
                        </strong>
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {slaSummary.totalUrgentCount > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    setOrderStatusFilter((prev) => (prev === 'overdue' ? 'all' : 'overdue'))
                  }
                  className={`px-3.5 py-2 rounded-lg text-xs font-bold whitespace-nowrap transition-colors cursor-pointer self-start lg:self-center ${
                    orderStatusFilter === 'overdue'
                      ? 'bg-[#13202C] text-white'
                      : 'bg-rose-600 hover:bg-rose-700 text-white'
                  }`}
                >
                  {orderStatusFilter === 'overdue'
                    ? 'عرض جميع الطلبات'
                    : `عرض المتأخرة فقط (${slaSummary.totalUrgentCount})`}
                </button>
              )}
            </div>
          ) : slaSummary.activeOrdersCount > 0 ? (
            <div className="rounded-xl bg-emerald-50/80 border border-emerald-200 px-4 py-2.5 flex items-center justify-between gap-2 text-xs text-emerald-900">
              <div className="flex items-center gap-2 font-semibold">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>
                  رادار الالتزام بالوقت: جميع الطلبات النشطة ({slaSummary.activeOrdersCount}) ضمن الوقت المستهدف حالياً ✓
                </span>
              </div>
            </div>
          ) : null}

          {reassignFeedback && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-300 px-4 py-3 text-xs font-bold text-emerald-900 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{reassignFeedback}</span>
              </div>
              <button
                type="button"
                onClick={() => setReassignFeedback(null)}
                className="p-1 text-emerald-700 hover:text-emerald-950 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-lg w-fit">
            <button
              type="button"
              onClick={() => setOrderStatusFilter('all')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                orderStatusFilter === 'all' ? 'bg-white text-[#13202C] shadow-xs' : 'text-slate-600'
              }`}
            >
              الكل ({orders.length})
            </button>
            <button
              type="button"
              onClick={() => setOrderStatusFilter('overdue')}
              className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold rounded-md cursor-pointer ${
                orderStatusFilter === 'overdue'
                  ? 'bg-rose-600 text-white shadow-xs'
                  : slaSummary.totalUrgentCount > 0
                    ? 'bg-rose-100 text-rose-800 hover:bg-rose-200'
                    : 'text-slate-500'
              }`}
            >
              <Flame className="w-3.5 h-3.5" />
              <span>متأخرة / طارئة ({slaSummary.totalUrgentCount})</span>
            </button>
            <button
              type="button"
              onClick={() => setOrderStatusFilter('pending_transfer')}
              className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold rounded-md cursor-pointer ${
                orderStatusFilter === 'pending_transfer'
                  ? 'bg-indigo-700 text-white shadow-xs'
                  : pendingTransferOrdersCount > 0
                    ? 'bg-indigo-100 text-indigo-900 hover:bg-indigo-200'
                    : 'text-slate-500'
              }`}
            >
              <Wallet className="w-3.5 h-3.5" />
              <span>تحويلات للمراجعة ({pendingTransferOrdersCount})</span>
            </button>
            {STATUS_OPTIONS.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setOrderStatusFilter(st)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                  orderStatusFilter === st ? 'bg-white text-[#13202C] shadow-xs' : 'text-slate-600'
                }`}
              >
                {ORDER_STATUS_META[st].label}
              </button>
            ))}
          </div>

          {filteredOrders.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
              {orderStatusFilter === 'overdue'
                ? 'ممتاز! لا توجد طلبات متأخرة أو مناديب متأخرون عن القبول حالياً.'
                : orderStatusFilter === 'pending_transfer'
                  ? 'لا توجد إيصالات تحويل إنستا باي أو محافظ بانتظار المراجعة حالياً.'
                  : 'لا توجد طلبات ضمن هذه الحالة حالياً.'}
            </div>
          ) : (
            <div className="space-y-3">
              {filteredOrders.map((order) => {
                const meta = ORDER_STATUS_META[order.status];
                const sla = getOrderSlaStatus(order, nowMs);
                const courierAck = getCourierAcceptanceStatus(order, nowMs);
                const rankedCouriers = rankCouriersForOrder(couriers, orders, order);
                const nextFallbackCourier = courierAck.isPendingAck
                  ? pickNextAvailableCourier(couriers, orders, order)
                  : null;
                const isCardUrgent = sla.isOverdue || courierAck.isTimedOut;

                return (
                  <div
                    key={order.id}
                    className={`bg-white border rounded-xl p-5 space-y-4 ${
                      isCardUrgent
                        ? 'border-rose-400 ring-1 ring-rose-200'
                        : sla.isWarning
                          ? 'border-amber-300'
                          : 'border-slate-200'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-4 pb-3 border-b border-slate-100">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono-nums text-sm font-bold text-[#13202C]">
                            {order.orderNumber}
                          </span>
                          <span className="text-xs text-slate-500">
                            {PAYMENT_METHOD_LABELS[order.paymentMethod].label}
                          </span>
                          {order.status !== 'delivered' && order.status !== 'cancelled' && (
                            <span
                              title={`الحد المستهدف لهذه المرحلة: ${sla.thresholdMinutes} دقيقة | إجمالي عمر الطلب: ${sla.totalElapsedMinutes} دقيقة`}
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold border ${
                                sla.isOverdue
                                  ? 'bg-rose-50 text-rose-800 border-rose-300'
                                  : sla.isWarning
                                    ? 'bg-amber-50 text-amber-800 border-amber-300'
                                    : 'bg-slate-50 text-slate-600 border-slate-200'
                              }`}
                            >
                              <Clock className="w-3 h-3 shrink-0" />
                              <span>
                                {sla.isOverdue
                                  ? `متأخر · ${formatMinutesAr(sla.elapsedMinutes)} (الحد ${sla.thresholdMinutes} د)`
                                  : sla.isWarning
                                    ? `يقترب من الحد · ${formatMinutesAr(sla.elapsedMinutes)}`
                                    : `منذ ${formatMinutesAr(sla.elapsedMinutes)}`}
                              </span>
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-600 flex flex-wrap items-center gap-1.5">
                          <span>
                            العميل: <strong>{order.customerName}</strong> · الشركة:{' '}
                            <strong>{order.companyName}</strong>
                          </span>
                          {(() => {
                            const ver = verificationByUserId.get(order.customerId);
                            if (ver?.status === 'verified') {
                              return (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-bold">
                                  <BadgeCheck className="w-3 h-3" />
                                  <span>موظف موثّق ✓</span>
                                </span>
                              );
                            }
                            if (ver?.status === 'pending') {
                              return (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-bold">
                                  <span>توثيق قيد المراجعة</span>
                                </span>
                              );
                            }
                            return (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-slate-600 text-[10px] font-semibold">
                                <span>غير موثّق</span>
                              </span>
                            );
                          })()}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono-nums text-sm font-bold text-[#13202C]">
                          {formatEGP(order.finalTotal)}
                        </span>
                        <span
                          title={order.shippingFeeNote || undefined}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-[#9A4E12] text-[11px] font-bold font-mono-nums"
                        >
                          <Truck className="w-3 h-3 shrink-0" />
                          <span>شحن: {formatEGP(order.codShippingFee ?? 0)}</span>
                        </span>
                        {canStoreOps &&
                          order.status !== 'delivered' &&
                          order.status !== 'cancelled' &&
                          order.onlinePaymentStatus !== 'paid' &&
                          order.transferVerificationStatus !== 'verified' && (
                            <button
                              type="button"
                              onClick={() => {
                                if (editingShippingOrderId === order.id) {
                                  setEditingShippingOrderId(null);
                                } else {
                                  setEditingShippingOrderId(order.id);
                                  setOrderShippingFeeDraft(String(order.codShippingFee ?? 30));
                                  setOrderShippingNoteDraft(order.shippingFeeNote || '');
                                }
                              }}
                              title="تعديل مصاريف الشحن لهذا الطلب في الحالات الخاصة"
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-bold text-[#9A4E12] bg-amber-50 hover:bg-amber-100 border border-amber-300 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                            >
                              <Edit3 className="w-3 h-3" />
                              <span>تعديل الشحن</span>
                            </button>
                          )}
                        {(() => {
                          const waMessage = buildOrderStatusWhatsAppMessage(order);
                          const waUrl = buildWhatsAppUrl(order.phone, waMessage);
                          return (
                            <>
                              <a
                                href={waUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                title="إرسال تحديث حالة الطلب عبر واتساب للعميل"
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors whitespace-nowrap"
                              >
                                <MessageCircle className="w-3.5 h-3.5" />
                                <span>واتساب العميل</span>
                              </a>
                              <button
                                type="button"
                                onClick={async () => {
                                  try {
                                    await navigator.clipboard.writeText(waMessage);
                                    setCopiedWaOrderId(order.id);
                                    window.setTimeout(() => setCopiedWaOrderId(null), 1800);
                                  } catch {
                                    // Clipboard unavailable
                                  }
                                }}
                                title="نسخ نص رسالة التحديث"
                                className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-semibold text-slate-700 bg-[#F8F9FA] border border-slate-200 rounded-lg hover:border-emerald-500 transition-colors whitespace-nowrap cursor-pointer"
                              >
                                {copiedWaOrderId === order.id ? (
                                  <>
                                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                                    <span className="text-emerald-700">نُسخت</span>
                                  </>
                                ) : (
                                  <Copy className="w-3.5 h-3.5 text-slate-500" />
                                )}
                              </button>
                            </>
                          );
                        })()}
                        <button
                          type="button"
                          onClick={() => openDispatchModal(order)}
                          title="اختيار مندوب التوصيل وإرسال إشعار فوري له بالطلبية والعنوان وأسماء التجار"
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-bold rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                            order.assignedCourierId
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100'
                              : 'bg-[#C86D24] text-white border-[#C86D24] hover:bg-[#AE5D1D] shadow-xs'
                          }`}
                        >
                          <Bike className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            {order.assignedCourierName
                              ? `المندوب: ${order.assignedCourierName}`
                              : 'اختيار وإشعار مندوب'}
                          </span>
                          <BellRing className="w-3 h-3 shrink-0" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setInvoiceOrder(order)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#13202C] bg-[#F8F9FA] border border-slate-200 rounded-lg hover:border-[#C86D24] transition-colors whitespace-nowrap cursor-pointer"
                        >
                          <FileText className="w-3.5 h-3.5 text-[#C86D24]" />
                          <span>فاتورة</span>
                        </button>
                        <select
                          value={order.status}
                          onChange={(e) =>
                            handleUpdateOrderStatus(order.id, e.target.value as OrderStatus)
                          }
                          className={`text-xs font-semibold px-3 py-1.5 rounded-lg border cursor-pointer ${meta.bgClass} ${meta.textClass}`}
                        >
                          {STATUS_OPTIONS.map((st) => (
                            <option key={st} value={st} className="bg-white text-[#13202C]">
                              {ORDER_STATUS_META[st].label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {editingShippingOrderId === order.id && (
                      <div className="p-3.5 rounded-xl bg-amber-50/80 border border-amber-300 space-y-2.5">
                        <div className="flex items-center justify-between gap-2 text-xs font-bold text-[#9A4E12]">
                          <span className="inline-flex items-center gap-1.5">
                            <Truck className="w-4 h-4 text-[#C86D24]" />
                            <span>تعديل مصاريف الشحن للطلب {order.orderNumber}</span>
                          </span>
                          <button
                            type="button"
                            onClick={() => setEditingShippingOrderId(null)}
                            className="p-1 text-amber-800 hover:text-amber-950 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        {order.paymentMethod === 'instapay_wallet' &&
                          Boolean(order.transferReceiptDataUrl) && (
                            <div className="flex items-start gap-2 p-2.5 rounded-lg bg-indigo-50 border border-indigo-200 text-[11px] text-indigo-950 leading-relaxed">
                              <AlertTriangle className="w-4 h-4 text-indigo-700 shrink-0 mt-0.5" />
                              <span>
                                <strong>تنبيه مهم:</strong> العميل قام بالفعل برفع إيصال تحويل
                                إنستا باي / محفظة على الإجمالي السابق (
                                <strong className="font-mono-nums">
                                  {formatEGP(order.finalTotal)}
                                </strong>
                                ). في حال تعديل مصاريف الشحن يُرجى التنسيق مع العميل لتحصيل/تسوية
                                الفرق أو رفض الإيصال ليقوم برفع إيصال محدّث.
                              </span>
                            </div>
                          )}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                          <div>
                            <label className="block text-[11px] font-bold text-[#13202C] mb-1">
                              مصاريف الشحن الجديدة (ج.م)
                            </label>
                            <input
                              type="number"
                              min={0}
                              max={1000}
                              step={1}
                              dir="ltr"
                              value={orderShippingFeeDraft}
                              onChange={(e) => setOrderShippingFeeDraft(e.target.value)}
                              className="w-full text-xs font-mono-nums font-bold px-3 py-2 bg-white border border-amber-300 rounded-lg focus:outline-none focus:border-[#C86D24]"
                            />
                          </div>
                          <div className="sm:col-span-2">
                            <label className="block text-[11px] font-bold text-[#13202C] mb-1">
                              سبب التعديل (اختياري — يظهر للعميل في الإشعار)
                            </label>
                            <input
                              type="text"
                              maxLength={240}
                              value={orderShippingNoteDraft}
                              onChange={(e) => setOrderShippingNoteDraft(e.target.value)}
                              placeholder="مثال: منطقة بعيدة، طلب كبير، أو إعفاء من الشحن..."
                              className="w-full text-xs px-3 py-2 bg-white border border-amber-300 rounded-lg focus:outline-none focus:border-[#C86D24]"
                            />
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {[0, 20, 30, 40, 50, 75].map((val) => (
                              <button
                                key={val}
                                type="button"
                                onClick={() => setOrderShippingFeeDraft(String(val))}
                                className="px-2 py-0.5 text-[11px] font-bold rounded-md bg-white border border-amber-200 text-[#9A4E12] hover:bg-amber-100 cursor-pointer"
                              >
                                {val === 0 ? 'مجاني (0)' : `${val} ج.م`}
                              </button>
                            ))}
                          </div>
                          <button
                            type="button"
                            disabled={savingOrderShippingId === order.id}
                            onClick={() => handleSaveOrderShippingFee(order)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold text-white bg-[#C86D24] hover:bg-[#AE5D1D] rounded-lg transition-colors disabled:opacity-60 cursor-pointer"
                          >
                            {savingOrderShippingId === order.id ? (
                              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            )}
                            <span>حفظ التعديل وتحديث الإجمالي</span>
                          </button>
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                      <div className="space-y-1 text-slate-600">
                        <div>
                          <span className="text-slate-400">العنوان:</span> {order.detailedAddress}
                        </div>
                        <div>
                          <span className="text-slate-400">الهاتف:</span>{' '}
                          <span dir="ltr" className="font-mono-nums font-medium text-[#13202C]">
                            {order.phone}
                          </span>{' '}
                          · <span className="text-slate-400">الإيميل:</span> {order.email}
                        </div>
                        {(() => {
                          const groups = getOrderPickupGroups(order, merchants);
                          if (groups.length === 0) return null;
                          return (
                            <div className="flex flex-wrap items-center gap-1.5 pt-1">
                              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#9A4E12]">
                                <Store className="w-3.5 h-3.5 text-[#C86D24]" />
                                <span>الاستلام من:</span>
                              </span>
                              {groups.map((g, idx) => (
                                <span
                                  key={`${order.id}-src-${idx}`}
                                  className="px-2 py-0.5 rounded-md bg-amber-50 text-[#9A4E12] border border-amber-200 text-[11px] font-bold"
                                >
                                  {g.shopName}
                                </span>
                              ))}
                            </div>
                          );
                        })()}
                        {order.notes && (
                          <div>
                            <span className="text-slate-400">ملاحظات:</span> {order.notes}
                          </div>
                        )}

                        {/* Courier 90-second Acceptance Countdown / Timeout Alert */}
                        {courierAck.isPendingAck && (
                          <div
                            className={`mt-2 rounded-lg border px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px] ${
                              courierAck.isTimedOut
                                ? 'bg-rose-50 border-rose-300 text-rose-900'
                                : 'bg-amber-50 border-amber-200 text-amber-900'
                            }`}
                          >
                            <div className="flex items-center gap-1.5 font-bold">
                              <Clock className="w-3.5 h-3.5 shrink-0" />
                              {courierAck.isTimedOut ? (
                                <span>
                                  انتهت مهلة القبول (90 ث) دون استجابة من {order.assignedCourierName || 'المندوب'}!
                                </span>
                              ) : (
                                <span>
                                  بانتظار قبول المندوب ({order.assignedCourierName}) — متبقي{' '}
                                  <span className="font-mono-nums">
                                    {formatCountdownMmSs(courierAck.remainingSeconds)}
                                  </span>
                                </span>
                              )}
                            </div>

                            {nextFallbackCourier ? (
                              <button
                                type="button"
                                disabled={reassigningOrderId === order.id}
                                onClick={() => void handleReassignNextCourier(order)}
                                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-bold transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50 ${
                                  courierAck.isTimedOut
                                    ? 'bg-rose-600 hover:bg-rose-700 text-white'
                                    : 'bg-white border border-amber-300 text-amber-900 hover:bg-amber-100'
                                }`}
                              >
                                <RefreshCw
                                  className={`w-3 h-3 ${reassigningOrderId === order.id ? 'animate-spin' : ''}`}
                                />
                                <span>
                                  تحويل فوري إلى {nextFallbackCourier.courier.name} (
                                  {nextFallbackCourier.activeOrderCount === 0
                                    ? 'متاح'
                                    : `${nextFallbackCourier.activeOrderCount} نشط`}
                                  )
                                </span>
                              </button>
                            ) : (
                              <span className="text-[10px] opacity-80">
                                لا يوجد مندوب متاح آخر حالياً
                              </span>
                            )}
                          </div>
                        )}

                        {/* Courier Assignment + Quick WhatsApp to Courier & Partner Merchants */}
                        <div className="pt-2 mt-2 border-t border-slate-100 flex flex-wrap items-center gap-2">
                          <label className="inline-flex items-center gap-1.5 bg-[#F8F9FA] border border-slate-200 rounded-lg px-2.5 py-1.5 text-[11px]">
                            <Truck className="w-3.5 h-3.5 text-[#C86D24] shrink-0" />
                            <span className="text-slate-500 whitespace-nowrap">المندوب (مرتّب بالتوافر):</span>
                            <select
                              value={order.assignedCourierId || ''}
                              onChange={(e) => void handleAssignCourier(order, e.target.value)}
                              className="bg-transparent font-bold text-[#13202C] focus:outline-none cursor-pointer"
                            >
                              <option value="">غير مسند</option>
                              {rankedCouriers.map(({ courier: c, activeOrderCount, zoneMatched }) => (
                                <option key={c.id} value={c.id}>
                                  {zoneMatched ? '★ ' : ''}
                                  {c.name}
                                  {c.zone ? ` (${c.zone})` : ''} —{' '}
                                  {activeOrderCount === 0
                                    ? 'متاح · 0 طلبات'
                                    : `${activeOrderCount} طلب نشط`}
                                </option>
                              ))}
                            </select>
                          </label>

                          {order.assignedCourierId && order.assignedCourierPhone && (
                            <a
                              href={buildWhatsAppUrl(
                                order.assignedCourierPhone,
                                buildCourierAssignmentWhatsAppMessage(order, merchants)
                              )}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-[#C86D24] text-[#9A4E12] hover:text-white border border-amber-200 text-[11px] font-bold transition-colors whitespace-nowrap"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              <span>واتساب المندوب</span>
                            </a>
                          )}

                          {(() => {
                            const uniqueMerchantIds = Array.from(
                              new Set(
                                order.items
                                  .map((it) => it.merchantId)
                                  .filter((id): id is string => Boolean(id))
                              )
                            );
                            return uniqueMerchantIds.map((mId) => {
                              const mDoc = merchants.find((m) => m.id === mId);
                              if (!mDoc?.phone) return null;
                              const mItems = order.items.filter((it) => it.merchantId === mId);
                              const mCost = mItems.reduce(
                                (sum, it) =>
                                  sum +
                                  (it.basePrice + (it.extrasBasePrice || 0)) * it.quantity,
                                0
                              );
                              const msg = [
                                `🔔 *تنبيه طلب جديد من سند — ${mDoc.shopName}*`,
                                `🧾 *رقم الطلب:* ${order.orderNumber}`,
                                `📦 *الأصناف المطلوبة:*`,
                                ...mItems.map(
                                  (it) => `• ${it.name} (${it.unitLabel || 'قطعة'}) × ${it.quantity}`
                                ),
                                `💰 *التكلفة المستحقة لك:* ${formatEGP(Math.round(mCost * 100) / 100)}`,
                                'يرجى التجهيز لتسليم المندوب.',
                              ].join('\n');
                              return (
                                <a
                                  key={mId}
                                  href={buildWhatsAppUrl(mDoc.phone, msg)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-50 hover:bg-sky-600 text-sky-800 hover:text-white border border-sky-200 text-[11px] font-bold transition-colors whitespace-nowrap"
                                >
                                  <MessageCircle className="w-3.5 h-3.5" />
                                  <span>واتساب التاجر ({mDoc.shopName})</span>
                                </a>
                              );
                            });
                          })()}
                        </div>
                      </div>

                      <div className="bg-[#F8F9FA] rounded-lg p-3 space-y-1.5">
                        {order.items.map((it, i) => (
                          <div key={i} className="space-y-0.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-slate-700">
                                {it.name}
                                {it.unitLabel ? ` (${it.unitLabel})` : ''} ×{' '}
                                <strong className="font-mono-nums">{it.quantity}</strong>
                              </span>
                              <span className="font-mono-nums font-semibold text-[#13202C]">
                                {formatEGP(it.lineFinalTotal)}
                              </span>
                            </div>
                            {(it.selectedSizeLabel ||
                              (it.selectedAddons && it.selectedAddons.length > 0)) && (
                              <div className="text-[11px] text-[#9A4E12] font-medium">
                                {it.selectedSizeLabel ? `الحجم: ${it.selectedSizeLabel}` : ''}
                                {it.selectedSizeLabel &&
                                it.selectedAddons &&
                                it.selectedAddons.length > 0
                                  ? ' · '
                                  : ''}
                                {it.selectedAddons && it.selectedAddons.length > 0
                                  ? `إضافات: ${it.selectedAddons.join('، ')}`
                                  : ''}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* InstaPay / E-Wallet Transfer Receipt Verification Box */}
                    <SupervisorOrderTransferReviewBox
                      order={order}
                      reviewerLabel={userDisplayName || userEmail || 'مشرف المتجر'}
                      onFeedback={(msg) => {
                        setReassignFeedback(msg);
                        window.setTimeout(() => setReassignFeedback(null), 5000);
                      }}
                    />

                    {/* Revolving Credit Installment Repayment Controls (Salary / 3-Month Installments) */}
                    {order.status !== 'cancelled' &&
                      (order.paymentMethod === 'salary' || order.paymentMethod === 'installment3') &&
                      (() => {
                        const slots = getOrderInstallmentSlots(order);
                        if (slots.length === 0) return null;
                        const paidSlots = slots.filter((s) => s.isPaid);
                        const restoredTotal = paidSlots.reduce((sum, s) => sum + s.amount, 0);
                        return (
                          <div className="rounded-xl bg-emerald-50/55 border border-emerald-200/90 p-3.5 space-y-2.5">
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                              <div className="inline-flex items-center gap-1.5 font-bold text-[#13202C]">
                                <Wallet className="w-4 h-4 text-emerald-700" />
                                <span>تحصيل الأقساط وتجديد الحد الائتماني للموظف</span>
                              </div>
                              <span className="font-mono-nums text-[11px] font-bold text-emerald-800 bg-white border border-emerald-200 px-2.5 py-0.5 rounded-full">
                                مسدّد {paidSlots.length}/{slots.length}
                                {restoredTotal > 0 ? ` · عاد للحد +${formatEGP(restoredTotal)}` : ''}
                              </span>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              {slots.map((slot) => {
                                const key = `${order.id}_${slot.number}`;
                                const isUpdating = busyInstallmentKey === key;
                                return (
                                  <button
                                    key={key}
                                    type="button"
                                    disabled={isUpdating}
                                    onClick={() =>
                                      void handleToggleOrderInstallmentPaid(
                                        order,
                                        slot.number,
                                        !slot.isPaid
                                      )
                                    }
                                    title={
                                      slot.isPaid
                                        ? 'اضغط للتراجع عن تسجيل سداد هذا القسط'
                                        : 'اضغط لتأكيد سداد هذا القسط وإعادة قيمته لحد الموظف فوراً'
                                    }
                                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors disabled:opacity-50 cursor-pointer ${
                                      slot.isPaid
                                        ? 'bg-emerald-600 text-white border-emerald-600 hover:bg-emerald-700'
                                        : 'bg-white text-[#13202C] border-slate-300 hover:border-emerald-600 hover:text-emerald-800'
                                    }`}
                                  >
                                    <CheckCircle2
                                      className={`w-3.5 h-3.5 ${
                                        slot.isPaid ? 'text-white' : 'text-slate-400'
                                      }`}
                                    />
                                    <span>{slot.shortLabel}</span>
                                    <span className="font-mono-nums">({formatEGP(slot.amount)})</span>
                                    <span className="text-[10px] opacity-90">
                                      {isUpdating
                                        ? '...'
                                        : slot.isPaid
                                          ? '✓ عاد للحد'
                                          : 'تأكيد السداد'}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })()}

                    {/* Customer Rating of Delivery Courier (if submitted) */}
                    {typeof order.courierRating === 'number' && order.courierRating >= 1 && (
                      <div className="rounded-xl bg-amber-50/75 border border-amber-200 px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-[#13202C]">
                            تقييم العميل للمندوب{order.assignedCourierName ? ` (${order.assignedCourierName})` : ''}:
                          </span>
                          <div className="flex items-center gap-0.5">
                            {[1, 2, 3, 4, 5].map((star) => (
                              <Star
                                key={star}
                                className={`w-3.5 h-3.5 ${
                                  star <= (order.courierRating ?? 0)
                                    ? 'text-amber-500 fill-amber-400'
                                    : 'text-slate-300'
                                }`}
                              />
                            ))}
                          </div>
                          <span className="font-mono-nums font-extrabold text-[#9A4E12]">
                            {order.courierRating}/5
                          </span>
                        </div>
                        {order.courierRatingComment && (
                          <span className="text-slate-700 font-medium">
                            «{order.courierRatingComment}»
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB: EMPLOYEE IDENTITY VERIFICATIONS & CREDIT APPROVALS */}
      {canUsersHr && activeTab === 'verifications' && (
        <EmployeeVerificationsManager
          reviewerUid={userUid}
          isSiteOwner={isSiteOwner}
          verifications={employeeVerifications}
        />
      )}

      {/* TAB: SANAD GAMEYA APPROVALS & GROUP LINKING */}
      {canGameya && activeTab === 'gameya' && (
        <SupervisorGameyaManager
          supervisorUid={userUid}
          subscriptions={gameyaSubscriptions}
          verifiedEmployees={verifiedEmployees}
        />
      )}

      {/* TAB 3: CUSTOMER SUPPORT CHAT & INQUIRIES */}
      {canUsersHr && activeTab === 'support' && (
        <SupervisorSupportTab
          threads={threads}
          selectedThreadId={selectedThreadId}
          onSelectThread={setSelectedThreadId}
          activeThread={activeThread}
          threadMessages={threadMessages}
          userUid={userUid}
          userDisplayName={userDisplayName}
          isSiteOwner={isSiteOwner}
        />
      )}

      {/* TAB 4: COMMERCIAL OFFER & DISCOUNT NOTIFICATIONS */}
      {activeTab === 'promotions' && isSiteOwner && (
        <SupervisorPromotionsTab
          promotions={promotions}
          categories={categories}
          products={products}
          userUid={userUid}
        />
      )}

      {/* TAB: DYNAMIC STORE CATEGORIES & DEPARTMENTS MANAGEMENT */}
      {canStoreOps && activeTab === 'categories' && (
        <SupervisorCategoriesTab
          categories={categories}
          syncedCategoryIds={syncedCategoryIds}
          products={products}
        />
      )}

      {/* TAB: HR COMPANY PAYROLL DEDUCTIONS & EXCEL/PDF EXPORT */}
      {canUsersHr && activeTab === 'payroll' && (
        <CompanyPayrollExportSection
          orders={orders}
          gameyaSubscriptions={gameyaSubscriptions}
          recorderUid={userUid}
        />
      )}

      {/* TAB: MERCHANT & RESTAURANT FINANCIAL SETTLEMENTS LEDGER */}
      {canStoreOps && activeTab === 'settlements' && (
        <MerchantSettlementsSection
          orders={orders}
          merchants={merchants}
          products={products}
        />
      )}

      {/* TAB: USERS DIRECTORY, ACTIVITY MONITORING, CREDIT LIMIT & SUSPENSION */}
      {canUsersHr && activeTab === 'users' && (
        <UsersActivityManager
          operatorUid={userUid}
          operatorName={userDisplayName}
          isSiteOwner={isSiteOwner}
          users={users}
          supervisors={supervisors}
          orders={orders}
          employeeVerifications={employeeVerifications}
          returnRequests={returnRequests}
          gameyaSubscriptions={gameyaSubscriptions}
          supportThreads={threads}
        />
      )}

      {/* TAB: SANAD CLINIC DOCTORS APPROVAL & BOOKINGS */}
      {canClinic && activeTab === 'clinic' && (
        <SupervisorClinicManager
          supervisorUid={userUid}
          supervisorName={userDisplayName}
          doctors={clinicDoctors}
          bookings={clinicBookings}
        />
      )}

      {/* TAB: DELIVERY DEPARTMENT SUPERVISOR HUB (ERRANDS, FLEET TRACKING, APPLICATIONS, LEAVES, HR) */}
      {canErrands && activeTab === 'errands' && (
        <SupervisorErrandsManager
          operatorUid={userUid}
          operatorName={userDisplayName}
          errands={errandDeliveries}
          couriers={couriers}
          orders={orders}
        />
      )}

      {/* TAB: SANAD CAR (MATROUH DRIVERS APPROVAL, INTERCITY QUOTES & RIDES MONITORING) */}
      {canCar && activeTab === 'sanad_car' && (
        <SupervisorCarManager
          userUid={userUid}
          userDisplayName={userDisplayName}
          drivers={carDrivers}
          rides={carRides}
          intercityRequests={carIntercityRequests}
        />
      )}

      {/* TAB: SANAD ROADSIDE ASSISTANCE (WINCH & BREAKDOWN DISPATCH + PROVIDERS APPROVAL) */}
      {canRoadside && activeTab === 'sanad_roadside' && (
        <SupervisorRoadsideManager
          providers={roadsideProviders}
          requests={roadsideRequests}
          currentSupervisorUid={userUid}
          currentSupervisorName={userDisplayName}
        />
      )}

      {/* TAB: SANAD CRAFTSMAN (HOME & OFFICE MAINTENANCE + CRAFTSMEN APPROVAL) */}
      {canCraftsman && activeTab === 'sanad_craftsman' && (
        <SupervisorCraftsmanManager
          currentUser={{ uid: userUid, email: '', displayName: userDisplayName }}
          providers={craftsmanProviders}
          requests={craftsmanRequests}
        />
      )}

      {/* TAB: MOBILE ACCESSORIES SUPERVISOR (ORDERS + COURIER DISPATCH + CATALOG PRICING/ADD/REMOVE) */}
      {canMobileAccessories && activeTab === 'mobile_accessories' && (
        <MobileAccessoriesSupervisorPanel
          userUid={userUid}
          userDisplayName={supervisorProfile?.name || userDisplayName}
          allProducts={products}
          syncedProductIds={syncedProductIds}
          hiddenMobileProductIds={hiddenMobileProductIds}
        />
      )}

      {/* TAB: SANAD HOME CARE LIVE PRICING CONTROL PANEL (HIDDEN 5% AUTO-CALC) */}
      {canHomeCare && activeTab === 'home_care_pricing' && (
        <HomeCarePricingControlPanel
          supervisorDisplayName={supervisorProfile?.name || userDisplayName}
          onOpenHomeCareRequests={
            onOpenStandaloneService
              ? () => onOpenStandaloneService('sanad_home_care')
              : undefined
          }
        />
      )}

      {/* TAB: EXTERNAL HERO SLIDES & RESTAURANTS PROMO SLIDES CONTROL */}
      {canStoreOps && (activeTab === 'slides' || activeTab === 'restaurant_slides') && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-1.5 inline-flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setActiveTab('slides')}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                activeTab === 'slides'
                  ? 'bg-[#13202C] text-white shadow-xs'
                  : 'text-slate-600 hover:text-[#13202C] hover:bg-slate-50'
              }`}
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span>سلايدات الصفحة الرئيسية ({heroSlides.length || 14})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('restaurant_slides')}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                activeTab === 'restaurant_slides'
                  ? 'bg-[#C86D24] text-white shadow-xs'
                  : 'text-slate-600 hover:text-[#13202C] hover:bg-slate-50'
              }`}
            >
              <UtensilsCrossed className="w-3.5 h-3.5" />
              <span>سلايدات قسم المطاعم ({restaurantPromoSlides.length || 3})</span>
            </button>
          </div>

          {activeTab === 'slides' ? (
            <SupervisorHeroSlidesManager
              operatorUid={userUid}
              operatorName={userDisplayName}
              firestoreSlides={heroSlides}
              slidesLoaded={heroSlidesLoaded}
            />
          ) : (
            <SupervisorRestaurantSlidesManager
              operatorUid={userUid}
              operatorName={userDisplayName}
              firestoreSlides={restaurantPromoSlides}
              slidesLoaded={restaurantPromoSlidesLoaded}
              restaurants={restaurants}
            />
          )}
        </div>
      )}

      {/* TAB: GENERAL SUPERVISOR TEAM & SHIFTS MANAGEMENT */}
      {isGeneralSupervisor && activeTab === 'team_ops' && (
        <GeneralSupervisorTeamManager
          currentUserUid={userUid}
          currentUserName={supervisorProfile?.name || userDisplayName}
        />
      )}

      {/* TAB: INTERNAL TASKS & STAFF ANNOUNCEMENTS */}
      {activeTab === 'team_tasks_notices' && (
        <StaffOperationsHubPanel
          userUid={userUid}
          userEmail={userEmail}
          userDisplayName={userDisplayName}
          staffProfile={supervisorProfile}
          isSiteOwner={isSiteOwner}
          canManage={isGeneralSupervisor}
        />
      )}

      {/* TAB: DEDICATED SERVICE TRANSFERS & PAYMOB VERIFICATION (SCOPED BY SUPERVISOR PERMISSIONS) */}
      {canReviewServicePayments && activeTab === 'service_payments' && (
        <div className="space-y-4">
          <SupervisorPaymentAccountsBar
            reviewerLabel={supervisorProfile?.name || userDisplayName || userEmail || 'مشرف الخدمات'}
            canEdit={isSiteOwner}
          />
          <SupervisorServiceTransfersPanel
            reviewerLabel={supervisorProfile?.name || userDisplayName || userEmail || 'مشرف الخدمات'}
            allowedServiceTypes={allowedServicePaymentTypes}
            alwaysExpanded
          />
        </div>
      )}

      {/* TAB: ELECTRONIC RETURNS & EXCHANGES MANAGEMENT */}
      {canStoreOps && activeTab === 'returns' && (
        <SupervisorReturnsManager supervisorName={userDisplayName} />
      )}

      {/* Printable Invoice Modal */}
      <InvoiceModal order={invoiceOrder} onClose={() => setInvoiceOrder(null)} />

      {/* Staff Leave Request & Shift Modal */}
      {supervisorProfile && !isSiteOwner && (
        <StaffLeaveRequestModal
          userUid={userUid}
          userEmail={userEmail}
          userDisplayName={userDisplayName}
          staffProfile={supervisorProfile}
          open={leaveModalOpen}
          onClose={() => setLeaveModalOpen(false)}
        />
      )}

      {/* Printable & Exportable Monthly Settlement Report Modal */}
      <MonthlySettlementReportModal
        isOpen={monthlySettlementOpen}
        onClose={() => setMonthlySettlementOpen(false)}
        isSiteOwner={isSiteOwner}
        supervisorProfile={supervisorProfile}
        operatorName={supervisorProfile?.name || userDisplayName}
        roleLabel={
          isSiteOwner
            ? 'صاحب الموقع'
            : isGeneralSupervisor
              ? 'مشرف عام'
              : 'مشرف مخصص'
        }
      />

      {/* Supervisor Courier Dispatch & Instant Notification Modal */}
      <SupervisorCourierDispatchModal
        order={dispatchModalOrder}
        couriers={couriers}
        orders={orders}
        merchants={merchants}
        courierRatingsMap={courierRatingsMap}
        selectedCourierId={selectedDispatchCourierId}
        onSelectCourier={(id) => {
          setSelectedDispatchCourierId(id);
          setDispatchSuccessMsg(null);
        }}
        dispatchingCourier={dispatchingCourier}
        dispatchSuccessMsg={dispatchSuccessMsg}
        onConfirmDispatch={handleConfirmDispatchModal}
        onClose={() => setDispatchModalOrder(null)}
      />
    </div>
  );
}
