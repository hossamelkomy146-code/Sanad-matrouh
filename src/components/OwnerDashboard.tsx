import React, { useEffect, useMemo, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { SimpleBarChart } from './SimpleBarChart';
import {
  ArrowRight,
  Ban,
  BarChart3,
  Bike,
  Briefcase,
  Building2,
  CalendarDays,
  Car,
  CarFront,
  Check,
  ChevronLeft,
  ClipboardList,
  Clock,
  Coins,
  Compass,
  Copy,
  Download,
  Droplets,
  Edit3,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  Landmark,
  LayoutGrid,
  MessageCircle,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Star,
  Store,
  Tag,
  Trash2,
  Truck,
  UserCheck,
  UserPlus,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  dedupePublicFetch,
  getCachedPublicData,
  setCachedPublicData,
} from '../utils/firestorePublicCache';
import { useSeedCatalog } from '../hooks/useSeedCatalog';
import { OwnerDailyPulseSection } from './OwnerDailyPulseSection';
import {
  ALL_SUPERVISOR_SCOPES,
  CAR_INTERCITY_STATUS_META,
  CAR_SALE_LISTING_STATUS_META,
  CarIntercityRequest,
  CarSaleListing,
  COURIER_VEHICLE_LABELS,
  CompanyLimit,
  companyNameToId,
  Courier,
  CRAFTSMAN_APP_FEE_PERCENT,
  CRAFTSMAN_STATUS_META,
  CRAFTSMAN_TRADE_META,
  CraftsmanRequest,
  DEFAULT_MONTHLY_CREDIT_LIMIT_EGP,
  emailToId,
  EmployeeVerification,
  ERRAND_APP_SERVICE_FEE_PERCENT,
  ERRAND_STATUS_META,
  ErrandDelivery,
  GameyaSubscription,
  getEffectiveStaffRole,
  getStaffRoleLabel,
  getSupervisorScopeLabel,
  HrRepresentative,
  INTERCITY_APP_FEE_PERCENT,
  Merchant,
  Order,
  ORDER_STATUS_META,
  PAYMENT_METHOD_LABELS,
  Product,
  ProductCost,
  PromoCode,
  ROADSIDE_APP_FEE_PERCENT,
  ROADSIDE_SERVICE_META,
  ROADSIDE_STATUS_META,
  RoadsideRequest,
  STAFF_ROLE_META,
  STAFF_SHIFT_LABELS,
  StaffShiftType,
  Supervisor,
  SUPERVISOR_SCOPES_META,
  SupervisorRole,
  SupervisorScope,
  WATER_TANKER_CAPACITY_META,
  WATER_TANKER_STATUS_META,
  WaterTankerRequest,
} from '../types';
import { formatEGP } from '../utils/pricing';
import { downloadArabicCsv, getOrderCreatedDate } from '../utils/exportUtils';
import { buildOrderStatusWhatsAppMessage, buildWhatsAppUrl } from '../utils/whatsappMessages';
import { InvoiceModal } from './InvoiceModal';
import { CompanyPayrollExportSection } from './CompanyPayrollExportSection';
import { EmployeeVerificationsManager } from './EmployeeVerificationsManager';
import { MerchantSettlementsSection } from './MerchantSettlementsSection';
import { OwnerLeaveApprovalsSection } from './OwnerLeaveApprovalsSection';
import { OwnerCareersReviewPanel } from './OwnerCareersReviewPanel';
import { StaffLeaveRequestModal } from './StaffLeaveRequestModal';
import { MonthlySettlementReportModal } from './MonthlySettlementReportModal';
import { StaffOperationsHubPanel } from './StaffOperationsHubPanel';
import { AdminAuditAndKpisPanel } from './AdminAuditAndKpisPanel';
import { SupervisorPaymentAccountsBar } from './supervisor/SupervisorTransferReviewPanel';

interface OwnerDashboardProps {
  ownerUid: string;
  viewerRole?: 'owner' | 'ceo';
  staffProfile?: Supervisor | null;
  userEmail?: string;
  userDisplayName?: string;
  initialSection?: OwnerSectionId;
  onOpenAppProfits?: () => void;
  onOpenCfoDashboard?: () => void;
  onOpenUsersDirectory?: () => void;
  onOpenSlidesManager?: () => void;
  pendingUserSuspensionsCount?: number;
}

export type OwnerSectionId =
  | 'overview'
  | 'approvals'
  | 'careers'
  | 'ops_hub'
  | 'audit_kpis'
  | 'staff'
  | 'couriers_hr'
  | 'companies_payroll'
  | 'merchants_settlements'
  | 'promos'
  | 'transactions'
  | 'service_profits';

type ServiceProfitReportTab =
  | 'all'
  | 'errands'
  | 'intercity'
  | 'roadside'
  | 'craftsman'
  | 'water_tankers'
  | 'car_sales';

export function OwnerDashboard({
  ownerUid,
  viewerRole = 'owner',
  staffProfile = null,
  userEmail = '',
  userDisplayName = 'المالك',
  initialSection = 'overview',
  onOpenAppProfits,
  onOpenCfoDashboard,
  onOpenUsersDirectory,
  onOpenSlidesManager,
  pendingUserSuspensionsCount = 0,
}: OwnerDashboardProps) {
  const isFinancialOwner = viewerRole === 'owner';
  const [activeSection, setActiveSection] = useState<OwnerSectionId>(initialSection);
  const [visitedSections, setVisitedSections] = useState<OwnerSectionId[]>([initialSection]);
  const [recordCap, setRecordCap] = useState<number>(250);
  const [pendingJobAppsCount, setPendingJobAppsCount] = useState(0);

  useEffect(() => {
    if (initialSection) {
      setActiveSection(initialSection);
    }
  }, [initialSection]);

  useEffect(() => {
    setVisitedSections((prev) => (prev.includes(activeSection) ? prev : [...prev, activeSection]));
  }, [activeSection]);
  const [serviceProfitTab, setServiceProfitTab] = useState<ServiceProfitReportTab>('all');
  const [servicesMenuOpen, setServicesMenuOpen] = useState(false);
  const [servicesMenuQuery, setServicesMenuQuery] = useState('');
  const [ceoLeaveModalOpen, setCeoLeaveModalOpen] = useState(false);
  const [monthlySettlementOpen, setMonthlySettlementOpen] = useState(false);
  const [orders, setOrders] = useState<Order[]>([]);

  useEffect(() => {
    if (!servicesMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setServicesMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [servicesMenuOpen]);

  function openOwnerSection(
    section: OwnerSectionId,
    profitSubTab?: ServiceProfitReportTab
  ) {
    setActiveSection(section);
    if (profitSubTab) {
      setServiceProfitTab(profitSubTab);
    }
    setServicesMenuOpen(false);
    setServicesMenuQuery('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  const [costsMap, setCostsMap] = useState<Record<string, number>>({});
  const [supervisors, setSupervisors] = useState<Supervisor[]>([]);
  const [merchants, setMerchants] = useState<Merchant[]>([]);
  const [catalogProducts, setCatalogProducts] = useState<Product[]>([]);
  const [employeeVerifications, setEmployeeVerifications] = useState<EmployeeVerification[]>([]);
  const [gameyaSubscriptions, setGameyaSubscriptions] = useState<GameyaSubscription[]>([]);
  const [errandDeliveries, setErrandDeliveries] = useState<ErrandDelivery[]>([]);
  const [carIntercityRequests, setCarIntercityRequests] = useState<CarIntercityRequest[]>([]);
  const [roadsideRequests, setRoadsideRequests] = useState<RoadsideRequest[]>([]);
  const [craftsmanRequests, setCraftsmanRequests] = useState<CraftsmanRequest[]>([]);
  const [waterTankerRequests, setWaterTankerRequests] = useState<WaterTankerRequest[]>([]);
  const [carSaleListings, setCarSaleListings] = useState<CarSaleListing[]>([]);
  const [companyLimits, setCompanyLimits] = useState<Record<string, CompanyLimit>>({});
  const [loading, setLoading] = useState(true);
  const [invoiceOrder, setInvoiceOrder] = useState<Order | null>(null);

  // Add & Edit Staff/Supervisors form state (CEO, CFO, Internal HR, General, Scoped, Customer Service)
  const [supName, setSupName] = useState('');
  const [supEmail, setSupEmail] = useState('');
  const [supRole, setSupRole] = useState<SupervisorRole>('scoped');
  const [supScopes, setSupScopes] = useState<SupervisorScope[]>([]);
  const [supShiftType, setSupShiftType] = useState<StaffShiftType>('morning');
  const [supShiftHours, setSupShiftHours] = useState('09:00 ص - 05:00 م');
  const [addingSup, setAddingSup] = useState(false);
  const [supError, setSupError] = useState<string | null>(null);
  const [supSuccess, setSupSuccess] = useState<string | null>(null);
  const [editingSupId, setEditingSupId] = useState<string | null>(null);
  const [editSupName, setEditSupName] = useState('');
  const [editSupRole, setEditSupRole] = useState<SupervisorRole>('general');
  const [editSupScopes, setEditSupScopes] = useState<SupervisorScope[]>([]);
  const [editSupShiftType, setEditSupShiftType] = useState<StaffShiftType>('morning');
  const [editSupShiftHours, setEditSupShiftHours] = useState('09:00 ص - 05:00 م');
  const [savingSupEdit, setSavingSupEdit] = useState(false);

  // Delivery Couriers management state
  const [couriers, setCouriers] = useState<Courier[]>([]);
  const [courierName, setCourierName] = useState('');
  const [courierEmail, setCourierEmail] = useState('');
  const [courierPhone, setCourierPhone] = useState('');
  const [courierZone, setCourierZone] = useState('');
  const [addingCourier, setAddingCourier] = useState(false);
  const [courierError, setCourierError] = useState<string | null>(null);
  const [courierSuccess, setCourierSuccess] = useState<string | null>(null);

  // Partner Company HR Representatives management state
  const [hrReps, setHrReps] = useState<HrRepresentative[]>([]);
  const [hrName, setHrName] = useState('');
  const [hrEmail, setHrEmail] = useState('');
  const [hrPhone, setHrPhone] = useState('');
  const [hrCompany, setHrCompany] = useState('');
  const [addingHr, setAddingHr] = useState(false);
  const [hrError, setHrError] = useState<string | null>(null);
  const [hrSuccess, setHrSuccess] = useState<string | null>(null);

  // Company Monthly Credit Limit editor state
  const [limitCompanyInput, setLimitCompanyInput] = useState('');
  const [limitAmountInput, setLimitAmountInput] = useState(String(DEFAULT_MONTHLY_CREDIT_LIMIT_EGP));
  const [savingLimit, setSavingLimit] = useState(false);
  const [limitDrafts, setLimitDrafts] = useState<Record<string, string>>({});
  const [savedLimitCompanyId, setSavedLimitCompanyId] = useState<string | null>(null);

  // Exclusive Owner Promo Codes / Corporate Coupons state
  const [promoCodes, setPromoCodes] = useState<PromoCode[]>([]);
  const [couponCode, setCouponCode] = useState('');
  const [couponType, setCouponType] = useState<'percent' | 'fixed'>('percent');
  const [couponValue, setCouponValue] = useState('10');
  const [couponCompany, setCouponCompany] = useState('');
  const [couponMinOrder, setCouponMinOrder] = useState('200');
  const [couponExpiresAt, setCouponExpiresAt] = useState('2027-12-31');
  const [savingCoupon, setSavingCoupon] = useState(false);
  const [seedingCoupons, setSeedingCoupons] = useState(false);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const needPromosData = activeSection === 'promos';
  const needCouriersHrData =
    activeSection === 'couriers_hr' || activeSection === 'companies_payroll';
  const needCatalogProductsData =
    activeSection === 'overview' ||
    activeSection === 'merchants_settlements' ||
    activeSection === 'transactions';
  const needServiceProfitsData =
    activeSection === 'overview' || activeSection === 'service_profits';

  // Core executive & financial listeners (strictly bounded with safe caps)
  useEffect(() => {
    const unsubOrders = onSnapshot(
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
        setLoading(false);
      },
      (err) => {
        setLoading(false);
        handleFirestoreError(err, OperationType.LIST, 'orders');
      }
    );

    let costsCancelled = false;
    if (isFinancialOwner) {
      void getDocs(query(collection(db, 'productCosts'), limit(2500)))
        .then((snap) => {
          if (costsCancelled) return;
          const map: Record<string, number> = {};
          snap.docs.forEach((d) => {
            map[d.id] = (d.data() as ProductCost).costPrice;
          });
          setCostsMap(map);
        })
        .catch((err) => {
          if (!costsCancelled) {
            handleFirestoreError(err, OperationType.LIST, 'productCosts');
          }
        });
    }
    const unsubCosts = () => {
      costsCancelled = true;
    };

    const unsubSups = onSnapshot(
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

    const unsubLimits = onSnapshot(
      query(collection(db, 'companyLimits'), limit(300)),
      (snap) => {
        const map: Record<string, CompanyLimit> = {};
        snap.docs.forEach((d) => {
          map[d.id] = { id: d.id, ...(d.data() as Omit<CompanyLimit, 'id'>) };
        });
        setCompanyLimits(map);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'companyLimits')
    );

    const unsubMerchants = onSnapshot(
      query(collection(db, 'merchants'), limit(300)),
      (snap) => {
        const list: Merchant[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Merchant, 'id'>) }))
          .sort((a, b) => {
            const ta = (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            const tb = (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            return tb - ta;
          });
        setMerchants(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'merchants')
    );

    const unsubVerifications = onSnapshot(
      query(collection(db, 'employeeVerifications'), limit(recordCap)),
      (snap) => {
        const list: EmployeeVerification[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<EmployeeVerification, 'id'>) }))
          .sort((a, b) => {
            const ta = (a.updatedAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            const tb = (b.updatedAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            return tb - ta;
          });
        setEmployeeVerifications(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'employeeVerifications')
    );

    const unsubGameya = onSnapshot(
      query(collection(db, 'gameyaSubscriptions'), orderBy('createdAt', 'desc'), limit(recordCap)),
      (snap) => {
        const list: GameyaSubscription[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<GameyaSubscription, 'id'>),
        }));
        setGameyaSubscriptions(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'gameyaSubscriptions')
    );

    return () => {
      unsubOrders();
      unsubCosts();
      unsubSups();
      unsubLimits();
      unsubMerchants();
      unsubVerifications();
      unsubGameya();
    };
  }, [isFinancialOwner, recordCap]);

  // Section-gated listener: Promo Codes (loads only when Promos section is opened)
  useEffect(() => {
    if (!needPromosData) return;
    const unsubCoupons = onSnapshot(
      query(collection(db, 'promoCodes'), orderBy('createdAt', 'desc'), limit(recordCap)),
      (snap) => {
        const list: PromoCode[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<PromoCode, 'id'>) }))
          .sort((a, b) => {
            const ta = (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            const tb = (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            return tb - ta;
          });
        setPromoCodes(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'promoCodes')
    );
    return () => unsubCoupons();
  }, [needPromosData, recordCap]);

  // Section-gated cached one-shot read: Catalog products (avoids holding a 2,500-doc realtime stream)
  useEffect(() => {
    if (!needCatalogProductsData) return;
    let cancelled = false;
    const OWNER_PRODUCTS_TTL_MS = 5 * 60 * 1000;

    void (async () => {
      try {
        const cached = await getCachedPublicData<Product[]>(
          'owner_catalog_products',
          OWNER_PRODUCTS_TTL_MS
        );
        if (cancelled) return;
        if (cached) {
          setCatalogProducts(cached.data);
          if (cached.isFresh) return;
        }
        const list = await dedupePublicFetch('owner_catalog_products', async () => {
          const snap = await getDocs(query(collection(db, 'products'), limit(2500)));
          const mapped: Product[] = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<Product, 'id'>),
          }));
          void setCachedPublicData('owner_catalog_products', mapped);
          return mapped;
        });
        if (!cancelled) {
          setCatalogProducts(list);
        }
      } catch (err) {
        if (!cancelled) {
          handleFirestoreError(err, OperationType.LIST, 'products');
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [needCatalogProductsData]);

  // Section-gated listeners: Couriers & HR Representatives
  useEffect(() => {
    if (!needCouriersHrData) return;
    const unsubCouriers = onSnapshot(
      query(collection(db, 'couriers'), limit(300)),
      (snap) => {
        const list: Courier[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Courier, 'id'>) }))
          .sort((a, b) => a.name.localeCompare(b.name, 'ar'));
        setCouriers(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'couriers')
    );

    const unsubHrReps = onSnapshot(
      query(collection(db, 'hrRepresentatives'), limit(300)),
      (snap) => {
        const list: HrRepresentative[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<HrRepresentative, 'id'>) }))
          .sort((a, b) => a.companyName.localeCompare(b.companyName, 'ar'));
        setHrReps(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'hrRepresentatives')
    );

    return () => {
      unsubCouriers();
      unsubHrReps();
    };
  }, [needCouriersHrData]);

  // Section-gated listeners: Service Profit Reports (strictly bounded by recordCap)
  useEffect(() => {
    if (!needServiceProfitsData) return;

    const unsubErrands = onSnapshot(
      query(collection(db, 'errandDeliveries'), orderBy('createdAt', 'desc'), limit(recordCap)),
      (snap) => {
        const list: ErrandDelivery[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<ErrandDelivery, 'id'>) }))
          .sort((a, b) => {
            const ta = (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            const tb = (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            return tb - ta;
          });
        setErrandDeliveries(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'errandDeliveries')
    );

    const unsubIntercity = onSnapshot(
      query(collection(db, 'carIntercityRequests'), orderBy('createdAt', 'desc'), limit(recordCap)),
      (snap) => {
        const list: CarIntercityRequest[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<CarIntercityRequest, 'id'>) }))
          .sort((a, b) => {
            const ta = (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            const tb = (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            return tb - ta;
          });
        setCarIntercityRequests(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'carIntercityRequests')
    );

    const unsubRoadside = onSnapshot(
      query(collection(db, 'roadsideRequests'), orderBy('createdAt', 'desc'), limit(recordCap)),
      (snap) => {
        const list: RoadsideRequest[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<RoadsideRequest, 'id'>) }))
          .sort((a, b) => {
            const ta = (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            const tb = (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            return tb - ta;
          });
        setRoadsideRequests(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'roadsideRequests')
    );

    const unsubCraftsman = onSnapshot(
      query(collection(db, 'craftsmanRequests'), orderBy('createdAt', 'desc'), limit(recordCap)),
      (snap) => {
        const list: CraftsmanRequest[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<CraftsmanRequest, 'id'>) }))
          .sort((a, b) => {
            const ta = (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            const tb = (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            return tb - ta;
          });
        setCraftsmanRequests(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'craftsmanRequests')
    );

    const unsubWaterTankers = isFinancialOwner
      ? onSnapshot(
          query(collection(db, 'waterTankerRequests'), orderBy('createdAt', 'desc'), limit(recordCap)),
          (snap) => {
            const list: WaterTankerRequest[] = snap.docs
              .map((d) => ({ id: d.id, ...(d.data() as Omit<WaterTankerRequest, 'id'>) }))
              .sort((a, b) => {
                const ta = (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
                const tb = (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
                return tb - ta;
              });
            setWaterTankerRequests(list);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'waterTankerRequests')
        )
      : () => {};

    const unsubCarSales = isFinancialOwner
      ? onSnapshot(
          query(collection(db, 'carSaleListings'), orderBy('createdAt', 'desc'), limit(recordCap)),
          (snap) => {
            const list: CarSaleListing[] = snap.docs
              .map((d) => ({ id: d.id, ...(d.data() as Omit<CarSaleListing, 'id'>) }))
              .sort((a, b) => {
                const ta = (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
                const tb = (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
                return tb - ta;
              });
            setCarSaleListings(list);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'carSaleListings')
        )
      : () => {};

    return () => {
      unsubErrands();
      unsubIntercity();
      unsubRoadside();
      unsubCraftsman();
      unsubWaterTankers();
      unsubCarSales();
    };
  }, [needServiceProfitsData, isFinancialOwner, recordCap]);

  const anyCollectionAtCap =
    orders.length >= recordCap ||
    errandDeliveries.length >= recordCap ||
    carIntercityRequests.length >= recordCap ||
    roadsideRequests.length >= recordCap ||
    craftsmanRequests.length >= recordCap ||
    waterTankerRequests.length >= recordCap ||
    carSaleListings.length >= recordCap ||
    gameyaSubscriptions.length >= recordCap;

  const errandsReport = useMemo(() => {
    const nonCancelled = errandDeliveries.filter((e) => e.status !== 'cancelled');
    const delivered = errandDeliveries.filter((e) => e.status === 'delivered');
    const sumField = (arr: ErrandDelivery[], key: 'deliveryFeeBase' | 'appServiceFeeAmount' | 'finalCustomerFee') =>
      Math.round(arr.reduce((s, item) => s + (Number(item[key]) || 0), 0) * 100) / 100;

    return {
      totalCount: errandDeliveries.length,
      nonCancelledCount: nonCancelled.length,
      deliveredCount: delivered.length,
      totalBaseFees: sumField(nonCancelled, 'deliveryFeeBase'),
      totalAppFee10: sumField(nonCancelled, 'appServiceFeeAmount'),
      deliveredAppFee10: sumField(delivered, 'appServiceFeeAmount'),
      totalCustomerFees: sumField(nonCancelled, 'finalCustomerFee'),
    };
  }, [errandDeliveries]);

  const intercityReport = useMemo(() => {
    const active = carIntercityRequests.filter((r) => r.status !== 'cancelled' && r.customerTotalEgp > 0);
    const confirmedOrDone = active.filter((r) => r.status === 'confirmed' || r.status === 'completed');
    const sumField = (arr: CarIntercityRequest[], key: 'driverNetPriceEgp' | 'appFeeAmountEgp' | 'customerTotalEgp') =>
      Math.round(arr.reduce((s, item) => s + (Number(item[key]) || 0), 0) * 100) / 100;

    return {
      totalCount: carIntercityRequests.length,
      confirmedOrDoneCount: confirmedOrDone.length,
      totalDriverNet: sumField(confirmedOrDone, 'driverNetPriceEgp'),
      totalAppFee10: sumField(confirmedOrDone, 'appFeeAmountEgp'),
      allQuotedAppFee10: sumField(active, 'appFeeAmountEgp'),
      totalCustomerPaid: sumField(confirmedOrDone, 'customerTotalEgp'),
    };
  }, [carIntercityRequests]);

  function handleExportIntercityCsv() {
    const headers = [
      'رقم الطلب',
      'الحالة',
      'العميل',
      'هاتف العميل',
      'المحافظة',
      'التاريخ والوقت',
      'الكابتن',
      'صافي أجر صاحب السيارة (ج.م)',
      `رسوم التطبيق المخفية ${INTERCITY_APP_FEE_PERCENT}% (ج.م)`,
      'إجمالي العميل (ج.م)',
    ];
    const rows = carIntercityRequests.map((r) => [
      r.requestNumber,
      CAR_INTERCITY_STATUS_META[r.status]?.label || r.status,
      r.customerName,
      r.customerPhone,
      r.destinationGovernorate,
      `${r.travelDate} ${r.travelTime}`,
      r.assignedDriverName || 'غير معيّن',
      r.driverNetPriceEgp,
      r.status === 'cancelled' ? 0 : r.appFeeAmountEgp,
      r.customerTotalEgp,
    ]);
    downloadArabicCsv('sanad-car-intercity-10pct-fees-report.csv', headers, rows);
  }

  const roadsideReport = useMemo(() => {
    const active = roadsideRequests.filter((r) => r.status !== 'cancelled' && r.customerTotalEgp > 0);
    const dispatchedOrDone = active.filter(
      (r) =>
        r.status === 'dispatched' ||
        r.status === 'arrived' ||
        r.status === 'working' ||
        r.status === 'completed'
    );
    const sumField = (
      arr: RoadsideRequest[],
      key: 'providerNetPriceEgp' | 'appFeeAmountEgp' | 'customerTotalEgp'
    ) => Math.round(arr.reduce((s, item) => s + (Number(item[key]) || 0), 0) * 100) / 100;

    return {
      totalCount: roadsideRequests.length,
      dispatchedOrDoneCount: dispatchedOrDone.length,
      totalProviderNet: sumField(dispatchedOrDone, 'providerNetPriceEgp'),
      totalAppFee10: sumField(dispatchedOrDone, 'appFeeAmountEgp'),
      allQuotedAppFee10: sumField(active, 'appFeeAmountEgp'),
      totalCustomerPaid: sumField(dispatchedOrDone, 'customerTotalEgp'),
    };
  }, [roadsideRequests]);

  function handleExportRoadsideCsv() {
    const headers = [
      'رقم البلاغ',
      'الحالة',
      'الخدمة',
      'العميل',
      'هاتف العميل',
      'الطريق / النطاق',
      'وحدة الإنقاذ',
      'صافي مستحق الونش/الفني (ج.م)',
      `رسوم التطبيق المخفية ${ROADSIDE_APP_FEE_PERCENT}% (ج.م)`,
      'إجمالي العميل (ج.م)',
    ];
    const rows = roadsideRequests.map((r) => [
      r.requestNumber,
      ROADSIDE_STATUS_META[r.status]?.label || r.status,
      ROADSIDE_SERVICE_META[r.serviceType]?.shortLabel || r.serviceType,
      r.customerName,
      r.customerPhone,
      r.corridorLabel,
      r.assignedProviderName || 'غير معيّن',
      r.providerNetPriceEgp,
      r.status === 'cancelled' ? 0 : r.appFeeAmountEgp,
      r.customerTotalEgp,
    ]);
    downloadArabicCsv('sanad-roadside-10pct-fees-report.csv', headers, rows);
  }

  const craftsmanReport = useMemo(() => {
    const active = craftsmanRequests.filter((r) => r.status !== 'cancelled' && r.customerTotalEgp > 0);
    const assignedOrDone = active.filter(
      (r) =>
        r.status === 'assigned' ||
        r.status === 'on_the_way' ||
        r.status === 'working' ||
        r.status === 'completed'
    );
    const sumField = (
      arr: CraftsmanRequest[],
      key: 'craftsmanNetPriceEgp' | 'appFeeAmountEgp' | 'customerTotalEgp'
    ) => Math.round(arr.reduce((s, item) => s + (Number(item[key]) || 0), 0) * 100) / 100;

    return {
      totalCount: craftsmanRequests.length,
      assignedOrDoneCount: assignedOrDone.length,
      totalCraftsmanNet: sumField(assignedOrDone, 'craftsmanNetPriceEgp'),
      totalAppFee10: sumField(assignedOrDone, 'appFeeAmountEgp'),
      allQuotedAppFee10: sumField(active, 'appFeeAmountEgp'),
      totalCustomerPaid: sumField(assignedOrDone, 'customerTotalEgp'),
    };
  }, [craftsmanRequests]);

  const waterTankerReport = useMemo(() => {
    const priced = waterTankerRequests.filter(
      (r) => r.status !== 'cancelled' && Number(r.finalPriceEgp) > 0
    );
    const acceptedOrDone = priced.filter(
      (r) => r.status === 'driver_accepted' || r.status === 'on_the_way' || r.status === 'completed'
    );
    const completed = priced.filter((r) => r.status === 'completed');
    const sumField = (
      arr: WaterTankerRequest[],
      key: 'driverNetEgp' | 'appFeeEgp' | 'finalPriceEgp'
    ) => Math.round(arr.reduce((s, item) => s + (Number(item[key]) || 0), 0) * 100) / 100;

    return {
      totalCount: waterTankerRequests.length,
      acceptedOrDoneCount: acceptedOrDone.length,
      completedCount: completed.length,
      totalDriverNet: sumField(acceptedOrDone, 'driverNetEgp'),
      totalAppFee8: sumField(acceptedOrDone, 'appFeeEgp'),
      completedAppFee8: sumField(completed, 'appFeeEgp'),
      allPricedAppFee8: sumField(priced, 'appFeeEgp'),
      totalCustomerPaid: sumField(acceptedOrDone, 'finalPriceEgp'),
    };
  }, [waterTankerRequests]);

  function handleExportWaterTankersCsv() {
    const headers = [
      'رقم الطلب',
      'الحالة',
      'العميل',
      'هاتف العميل',
      'المنطقة',
      'الحمولة',
      'السائق / السيارة',
      'صافي السائق 92% (ج.م)',
      'عمولة التطبيق 8% (ج.م)',
      'إجمالي العميل (ج.م)',
    ];
    const rows = waterTankerRequests.map((r) => [
      r.requestNumber,
      WATER_TANKER_STATUS_META[r.status]?.labelAr || r.status,
      r.customerName,
      r.customerPhone,
      r.areaName || r.address,
      `${r.capacityTons} طن`,
      r.assignedDriverName
        ? `${r.assignedDriverName} (${r.assignedTruckPlate || ''})`
        : 'غير معيّن',
      r.driverNetEgp,
      r.status === 'cancelled' ? 0 : r.appFeeEgp,
      r.finalPriceEgp,
    ]);
    downloadArabicCsv('sanad-water-tankers-8pct-fees-report.csv', headers, rows);
  }

  const carSalesReport = useMemo(() => {
    const sold = carSaleListings.filter((c) => c.status === 'sold');
    const reserved = carSaleListings.filter((c) => c.status === 'reserved');
    const live = carSaleListings.filter((c) => c.status === 'approved');
    const sumNum = (arr: CarSaleListing[], key: 'commissionEgp' | 'priceEgp') =>
      Math.round(arr.reduce((s, item) => s + (Number(item[key]) || 0), 0) * 100) / 100;

    return {
      totalCount: carSaleListings.length,
      liveCount: live.length,
      reservedCount: reserved.length,
      soldCount: sold.length,
      totalSoldCommission: sumNum(sold, 'commissionEgp'),
      reservedCommission: sumNum(reserved, 'commissionEgp'),
      totalSoldVolume: sumNum(sold, 'priceEgp'),
    };
  }, [carSaleListings]);

  function handleExportCarSalesCsv() {
    const headers = [
      'رقم الإعلان',
      'الحالة',
      'السيارة',
      'الموديل / السنة',
      'المنطقة',
      'السعر المطلوب (ج.م)',
      'عمولة سند المقررة (ج.م)',
      'اسم البائع (مخفي الهوية)',
    ];
    const rows = carSaleListings.map((c) => [
      c.listingNumber,
      CAR_SALE_LISTING_STATUS_META[c.status]?.labelAr || c.status,
      c.title,
      `${c.brand} ${c.model} ${c.year}`,
      c.cityArea,
      c.priceEgp,
      c.status === 'sold' || c.status === 'reserved' ? c.commissionEgp : 0,
      c.sellerDisplayLabel,
    ]);
    downloadArabicCsv('sanad-car-sales-commissions-report.csv', headers, rows);
  }

  const unifiedAllServicesProfit = useMemo(() => {
    let storeMerchant5Pct = 0;
    const prodMap = new Map<string, Product>();
    for (const p of catalogProducts) prodMap.set(p.id, p);

    for (const order of orders) {
      if (order.status === 'cancelled') continue;
      for (const item of order.items || []) {
        if (typeof item.appProfitLineTotal === 'number' && item.appProfitLineTotal > 0) {
          storeMerchant5Pct += item.appProfitLineTotal;
        } else {
          const liveProd = prodMap.get(item.productId);
          if (liveProd?.merchantId && liveProd.supervisorPriceConfirmed) {
            const unitProfit =
              typeof liveProd.appProfitAmount === 'number' && liveProd.appProfitAmount > 0
                ? liveProd.appProfitAmount
                : Math.round(((liveProd.basePrice / 1.05) * 0.05) * 100) / 100;
            storeMerchant5Pct += unitProfit * Math.max(1, item.quantity || 1);
          }
        }
      }
    }
    storeMerchant5Pct = Math.round(storeMerchant5Pct * 100) / 100;

    const total =
      Math.round(
        (storeMerchant5Pct +
          errandsReport.totalAppFee10 +
          intercityReport.totalAppFee10 +
          roadsideReport.totalAppFee10 +
          craftsmanReport.totalAppFee10 +
          waterTankerReport.totalAppFee8 +
          carSalesReport.totalSoldCommission) *
          100
      ) / 100;

    return {
      storeMerchant5Pct,
      errands10Pct: errandsReport.totalAppFee10,
      intercity10Pct: intercityReport.totalAppFee10,
      roadside10Pct: roadsideReport.totalAppFee10,
      craftsman10Pct: craftsmanReport.totalAppFee10,
      waterTankers8Pct: waterTankerReport.totalAppFee8,
      carSalesCommission: carSalesReport.totalSoldCommission,
      total,
    };
  }, [
    orders,
    catalogProducts,
    errandsReport,
    intercityReport,
    roadsideReport,
    craftsmanReport,
    waterTankerReport,
    carSalesReport,
  ]);

  function handleExportCraftsmanCsv() {
    const headers = [
      'رقم الطلب',
      'الحالة',
      'التخصص',
      'العميل',
      'هاتف العميل',
      'المنطقة',
      'الصنايعي المكلّف',
      'صافي أجر الصنايعي (ج.م)',
      `عمولة التطبيق المخفية ${CRAFTSMAN_APP_FEE_PERCENT}% (ج.م)`,
      'إجمالي العميل (ج.م)',
    ];
    const rows = craftsmanRequests.map((r) => [
      r.requestNumber,
      CRAFTSMAN_STATUS_META[r.status]?.label || r.status,
      CRAFTSMAN_TRADE_META[r.trade]?.shortLabel || r.trade,
      r.customerName,
      r.customerPhone,
      r.areaLabel,
      r.assignedCraftsmanName || 'غير معيّن',
      r.craftsmanNetPriceEgp,
      r.status === 'cancelled' ? 0 : r.appFeeAmountEgp,
      r.customerTotalEgp,
    ]);
    downloadArabicCsv('sanad-craftsman-10pct-fees-report.csv', headers, rows);
  }

  function handleExportErrandsCsv() {
    const headers = [
      'رقم الطلب',
      'الحالة',
      'العميل',
      'هاتف العميل',
      'المستلم',
      'عنوان التسليم',
      'المندوب',
      'سعر التوصيل الأساسي (ج.م)',
      `رسوم خدمة التطبيق ${ERRAND_APP_SERVICE_FEE_PERCENT}% (ج.م)`,
      'الإجمالي للعميل (ج.م)',
    ];
    const rows = errandDeliveries.map((e) => [
      e.errandNumber,
      ERRAND_STATUS_META[e.status]?.label || e.status,
      e.customerName,
      e.customerPhone,
      e.recipientName,
      e.recipientAddress,
      e.assignedCourierName || 'غير معيّن',
      e.deliveryFeeBase,
      e.appServiceFeeAmount,
      e.finalCustomerFee,
    ]);
    downloadArabicCsv('sanad-wassali-10pct-fees-report.csv', headers, rows);
  }

  const escalatedVerificationsCount = useMemo(
    () =>
      employeeVerifications.filter((v) => v.status === 'suspended' || v.escalatedToOwner === true)
        .length,
    [employeeVerifications]
  );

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

  const { seedProducts } = useSeedCatalog();

  // Build fallback wholesale cost lookup from seed products
  const seedCostLookup = useMemo(() => {
    const map: Record<string, number> = {};
    seedProducts.forEach((p) => {
      map[p.id] = p.costPrice;
    });
    return map;
  }, [seedProducts]);

  // Merchant Sales & Monthly Settlement Analytics
  const merchantSettlements = useMemo(() => {
    const productMerchantMap = new Map<string, { merchantId: string; shopName: string }>();
    const productCountByMerchant = new Map<string, number>();

    for (const p of catalogProducts) {
      if (p.merchantId) {
        productMerchantMap.set(p.id, {
          merchantId: p.merchantId,
          shopName: p.merchantShopName || 'تاجر شريك',
        });
        productCountByMerchant.set(
          p.merchantId,
          (productCountByMerchant.get(p.merchantId) || 0) + 1
        );
      }
    }

    type MerchantLineItem = {
      orderNumber: string;
      dateStr: string;
      customerName: string;
      productName: string;
      unitLabel: string;
      quantity: number;
      basePrice: number;
      baseLineTotal: number;
      customerLineTotal: number;
      statusLabel: string;
    };

    type MerchantSettlementRow = {
      merchantId: string;
      shopName: string;
      ownerName: string;
      phone: string;
      email: string;
      status: Merchant['status'];
      catalogSubmitted: boolean;
      productCount: number;
      orderIds: Set<string>;
      unitsSold: number;
      totalBasePayable: number;
      deliveredPayable: number;
      pendingPayable: number;
      customerSalesTotal: number;
      lineItems: MerchantLineItem[];
    };

    const map = new Map<string, MerchantSettlementRow>();

    for (const m of merchants) {
      if (m.status === 'rejected') continue;
      map.set(m.id, {
        merchantId: m.id,
        shopName: m.shopName,
        ownerName: m.ownerName,
        phone: m.phone,
        email: m.email,
        status: m.status,
        catalogSubmitted: m.catalogSubmitted,
        productCount: productCountByMerchant.get(m.id) || 0,
        orderIds: new Set<string>(),
        unitsSold: 0,
        totalBasePayable: 0,
        deliveredPayable: 0,
        pendingPayable: 0,
        customerSalesTotal: 0,
        lineItems: [],
      });
    }

    for (const order of orders) {
      if (order.status === 'cancelled') continue;
      const createdDate = getOrderCreatedDate(order);
      const dateStr = createdDate
        ? createdDate.toLocaleDateString('ar-EG', {
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
          })
        : '—';
      const statusLabel = ORDER_STATUS_META[order.status].label;

      for (const item of order.items) {
        const mapped = productMerchantMap.get(item.productId);
        const mId = item.merchantId || mapped?.merchantId;
        if (!mId) continue;

        const mShop = item.merchantShopName || mapped?.shopName || 'تاجر شريك';
        let entry = map.get(mId);
        if (!entry) {
          entry = {
            merchantId: mId,
            shopName: mShop,
            ownerName: '—',
            phone: '—',
            email: '—',
            status: 'approved',
            catalogSubmitted: true,
            productCount: productCountByMerchant.get(mId) || 0,
            orderIds: new Set<string>(),
            unitsSold: 0,
            totalBasePayable: 0,
            deliveredPayable: 0,
            pendingPayable: 0,
            customerSalesTotal: 0,
            lineItems: [],
          };
          map.set(mId, entry);
        }

        const merchantUnitPrice = item.merchantOriginalPrice ?? item.basePrice;
        const baseLineTotal = Math.round(merchantUnitPrice * item.quantity);
        entry.orderIds.add(order.id);
        entry.unitsSold += item.quantity;
        entry.totalBasePayable += baseLineTotal;
        entry.customerSalesTotal += item.lineFinalTotal;
        if (order.status === 'delivered') {
          entry.deliveredPayable += baseLineTotal;
        } else {
          entry.pendingPayable += baseLineTotal;
        }
        entry.lineItems.push({
          orderNumber: order.orderNumber,
          dateStr,
          customerName: order.customerName,
          productName: item.name,
          unitLabel: item.unitLabel,
          quantity: item.quantity,
          basePrice: merchantUnitPrice,
          baseLineTotal,
          customerLineTotal: item.lineFinalTotal,
          statusLabel,
        });
      }
    }

    const rows = Array.from(map.values()).sort(
      (a, b) => b.totalBasePayable - a.totalBasePayable || b.productCount - a.productCount
    );

    const approvedCount = merchants.filter((m) => m.status === 'approved').length;
    const totalMerchantProducts = Array.from(productCountByMerchant.values()).reduce(
      (acc, n) => acc + n,
      0
    );
    const totalAllBasePayable = rows.reduce((acc, r) => acc + r.totalBasePayable, 0);
    const totalAllDeliveredPayable = rows.reduce((acc, r) => acc + r.deliveredPayable, 0);

    return {
      rows,
      approvedCount,
      totalMerchantProducts,
      totalAllBasePayable,
      totalAllDeliveredPayable,
    };
  }, [merchants, catalogProducts, orders]);

  function handleExportAllMerchantsCsv() {
    const headers = [
      'اسم المحل',
      'صاحب المحل',
      'رقم التليفون',
      'البريد الإلكتروني',
      'حالة الكتالوج',
      'عدد المنتجات',
      'عدد الطلبات',
      'الوحدات المباعة',
      'إجمالي المبيعات الأساسي (ج.م)',
      'مستحق جاهز للتسوية - المُسلّم (ج.م)',
      'قيد التوصيل والتجهيز (ج.م)',
    ];

    const csvRows = merchantSettlements.rows.map((r) => [
      r.shopName,
      r.ownerName,
      r.phone,
      r.email,
      r.catalogSubmitted ? 'مُسلّم للمشرفين' : 'مفتوح للتاجر',
      r.productCount,
      r.orderIds.size,
      r.unitsSold,
      r.totalBasePayable,
      r.deliveredPayable,
      r.pendingPayable,
    ]);

    const today = new Date().toISOString().slice(0, 10);
    downloadArabicCsv(`sanad-merchants-settlement-${today}.csv`, headers, csvRows);
  }

  function handleExportSingleMerchantCsv(row: (typeof merchantSettlements.rows)[number]) {
    const headers = [
      'رقم الطلب',
      'التاريخ',
      'العميل',
      'المنتج',
      'الوحدة',
      'الكمية',
      'سعر الوحدة الأساسي (ج.م)',
      'مستحق التاجر (ج.م)',
      'حالة الطلب',
    ];

    const csvRows = row.lineItems.map((li) => [
      li.orderNumber,
      li.dateStr,
      li.customerName,
      li.productName,
      li.unitLabel,
      li.quantity,
      li.basePrice,
      li.baseLineTotal,
      li.statusLabel,
    ]);

    const today = new Date().toISOString().slice(0, 10);
    const safeSlug = row.merchantId.slice(0, 32);
    downloadArabicCsv(`sanad-merchant-${safeSlug}-${today}.csv`, headers, csvRows);
  }

  const analytics = useMemo(() => {
    const activeOrders = orders.filter((o) => o.status !== 'cancelled');
    let totalUnitsSold = 0;
    let totalSales = 0;
    let totalShipping = 0;
    let totalWholesaleCost = 0;

    const byPayment: Record<
      'cod' | 'instapay_wallet' | 'visa' | 'salary' | 'installment3',
      { name: string; sales: number; profit: number; shipping: number; count: number }
    > = {
      cod: { name: 'عند الاستلام', sales: 0, profit: 0, shipping: 0, count: 0 },
      instapay_wallet: { name: 'إنستا باي / محفظة', sales: 0, profit: 0, shipping: 0, count: 0 },
      visa: { name: 'فيزا (Paymob)', sales: 0, profit: 0, shipping: 0, count: 0 },
      salary: { name: 'عند المرتب', sales: 0, profit: 0, shipping: 0, count: 0 },
      installment3: { name: 'تقسيط 3 شهور', sales: 0, profit: 0, shipping: 0, count: 0 },
    };

    const companyMap = new Map<
      string,
      {
        companyId: string;
        companyName: string;
        orderCount: number;
        codTotal: number;
        electronicTotal: number;
        salaryTotal: number;
        installmentTotal: number;
        monthlyDueTotal: number;
        creditLimit: number;
      }
    >();

    // Seed map with any explicitly configured companyLimits first
    Object.values(companyLimits).forEach((cl) => {
      companyMap.set(cl.id, {
        companyId: cl.id,
        companyName: cl.companyName,
        orderCount: 0,
        codTotal: 0,
        electronicTotal: 0,
        salaryTotal: 0,
        installmentTotal: 0,
        monthlyDueTotal: 0,
        creditLimit: cl.monthlyLimitEgp,
      });
    });

    const orderFinancialRows = orders.map((order) => {
      let orderWholesale = 0;
      order.items.forEach((item) => {
        const unitCost =
          costsMap[item.productId] ??
          seedCostLookup[item.productId] ??
          Math.round(item.basePrice * 0.78);
        orderWholesale += unitCost * item.quantity;
      });
      const orderNetProfit = order.finalTotal - orderWholesale - order.shippingTotal;

      if (order.status !== 'cancelled') {
        totalUnitsSold += order.totalUnits;
        totalSales += order.finalTotal;
        totalShipping += order.shippingTotal;
        totalWholesaleCost += orderWholesale;

        const bucket = byPayment[order.paymentMethod];
        if (bucket) {
          bucket.sales += order.finalTotal;
          bucket.profit += orderNetProfit;
          bucket.shipping += order.shippingTotal;
          bucket.count += 1;
        }

        const compName = (order.companyName || 'غير محدد').trim();
        const compId = companyNameToId(compName);
        const existingComp = companyMap.get(compId) ?? {
          companyId: compId,
          companyName: compName,
          orderCount: 0,
          codTotal: 0,
          electronicTotal: 0,
          salaryTotal: 0,
          installmentTotal: 0,
          monthlyDueTotal: 0,
          creditLimit: companyLimits[compId]?.monthlyLimitEgp ?? DEFAULT_MONTHLY_CREDIT_LIMIT_EGP,
        };
        existingComp.orderCount += 1;
        if (order.paymentMethod === 'cod') {
          existingComp.codTotal += order.finalTotal;
        } else if (order.paymentMethod === 'instapay_wallet' || order.paymentMethod === 'visa') {
          existingComp.electronicTotal += order.finalTotal;
        } else if (order.paymentMethod === 'salary') {
          existingComp.salaryTotal += order.finalTotal;
          existingComp.monthlyDueTotal += order.finalTotal;
        } else if (order.paymentMethod === 'installment3') {
          existingComp.installmentTotal += order.finalTotal;
          existingComp.monthlyDueTotal += order.monthlyInstallment;
        }
        companyMap.set(compId, existingComp);
      }

      return {
        order,
        orderWholesale,
        orderNetProfit,
      };
    });

    const netProfit = totalSales - totalWholesaleCost - totalShipping;
    const companySummaryRows = Array.from(companyMap.values()).sort(
      (a, b) => b.monthlyDueTotal - a.monthlyDueTotal || b.orderCount - a.orderCount
    );

    return {
      totalUnitsSold,
      totalTransactions: activeOrders.length,
      totalSales,
      netProfit,
      totalShipping,
      chartData: [byPayment.cod, byPayment.salary, byPayment.installment3],
      orderFinancialRows,
      companySummaryRows,
    };
  }, [orders, costsMap, seedCostLookup, companyLimits]);

  function toggleNewSupScope(scope: SupervisorScope) {
    setSupScopes((prev) =>
      prev.includes(scope) ? prev.filter((s) => s !== scope) : [...prev, scope]
    );
  }

  function toggleEditSupScope(scope: SupervisorScope) {
    setEditSupScopes((prev) =>
      prev.includes(scope) ? prev.filter((s) => s !== scope) : [...prev, scope]
    );
  }

  function handleStartEditSupervisor(sup: Supervisor) {
    const effRole = getEffectiveStaffRole(sup);
    setEditingSupId(sup.id);
    setEditSupName(sup.name);
    setEditSupRole(effRole);
    setEditSupScopes(
      effRole === 'scoped'
        ? (sup.scopes ?? []).filter((s): s is SupervisorScope => ALL_SUPERVISOR_SCOPES.includes(s))
        : []
    );
    setEditSupShiftType(sup.shiftType ?? 'morning');
    setEditSupShiftHours(sup.shiftHours ?? '09:00 ص - 05:00 م');
    setSupError(null);
    setSupSuccess(null);
  }

  async function handleSaveEditSupervisor(sup: Supervisor) {
    const cleanName = editSupName.trim();
    if (cleanName.length < 2 || cleanName.length > 120) {
      setSupError('يرجى إدخال اسم صحيح للعضو (حرفان على الأقل).');
      return;
    }
    if (!isFinancialOwner && (editSupRole === 'ceo' || editSupRole === 'cfo')) {
      setSupError('تعيين المدير التنفيذي أو المدير المالي صلاحية حصرية للمالك فقط.');
      return;
    }
    if (editSupRole === 'scoped' && editSupScopes.length === 0) {
      setSupError('يرجى اختيار خدمة واحدة على الأقل للمشرف المخصص.');
      return;
    }

    setSavingSupEdit(true);
    setSupError(null);
    setSupSuccess(null);
    const path = `supervisors/${sup.id}`;
    try {
      await updateDoc(doc(db, 'supervisors', sup.id), {
        name: cleanName,
        role: editSupRole,
        scopes: editSupRole === 'scoped' ? editSupScopes : [],
        shiftType: editSupShiftType,
        shiftHours: editSupShiftHours.trim().slice(0, 80),
        updatedAt: serverTimestamp(),
      });
      setEditingSupId(null);
      setSupSuccess(
        `تم تحديث دور وصلاحيات ${cleanName} إلى «${getStaffRoleLabel(editSupRole)}» بنجاح.`
      );
    } catch (err) {
      setSupError('تعذر حفظ تعديل الصلاحيات حالياً.');
      handleFirestoreError(err, OperationType.UPDATE, path);
    } finally {
      setSavingSupEdit(false);
    }
  }

  async function handleToggleSuspendStaff(sup: Supervisor) {
    const nextActive = sup.active === false;
    const path = `supervisors/${sup.id}`;
    try {
      await updateDoc(doc(db, 'supervisors', sup.id), {
        active: nextActive,
        suspensionReason: nextActive ? '' : 'إيقاف مؤقت من الإدارة',
        suspendedBy: nextActive ? '' : userDisplayName.slice(0, 120),
        updatedAt: serverTimestamp(),
      });
      setSupSuccess(
        nextActive
          ? `تمت إعادة تفعيل حساب ${sup.name} بنجاح.`
          : `تم إيقاف حساب ${sup.name} مؤقتاً.`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  }

  async function handleAddSupervisor(e: React.FormEvent) {
    e.preventDefault();
    const cleanName = supName.trim();
    const cleanEmail = supEmail.trim().toLowerCase();

    if (cleanName.length < 2 || cleanName.length > 120) {
      setSupError('يرجى إدخال الاسم (حرفان على الأقل).');
      return;
    }
    if (!cleanEmail.includes('@') || cleanEmail.length < 5 || cleanEmail.length > 160) {
      setSupError('يرجى إدخال بريد إلكتروني صحيح.');
      return;
    }
    if (!isFinancialOwner && (supRole === 'ceo' || supRole === 'cfo')) {
      setSupError('تعيين المدير التنفيذي (CEO) أو المدير المالي (CFO) حصري للمالك فقط.');
      return;
    }
    if (supRole === 'scoped' && supScopes.length === 0) {
      setSupError('يرجى اختيار خدمة واحدة على الأقل للمشرف المخصص.');
      return;
    }

    setAddingSup(true);
    setSupError(null);
    setSupSuccess(null);
    const supId = emailToId(cleanEmail);
    const path = `supervisors/${supId}`;

    try {
      const cleanScopes = supRole === 'scoped' ? supScopes : [];
      await setDoc(doc(db, 'supervisors', supId), {
        name: cleanName,
        email: cleanEmail,
        role: supRole,
        scopes: cleanScopes,
        active: true,
        shiftType: supShiftType,
        shiftHours: supShiftHours.trim().slice(0, 80),
        shiftDays: 'السبت - الخميس',
        addedBy: ownerUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setSupName('');
      setSupEmail('');
      setSupScopes([]);
      setSupSuccess(
        `تم تعيين ${cleanName} بدور «${getStaffRoleLabel(supRole)}» بنجاح.`
      );
    } catch (err) {
      setSupError('تعذر إضافة العضو حالياً.');
      handleFirestoreError(err, OperationType.CREATE, path);
    } finally {
      setAddingSup(false);
    }
  }

  async function handleRemoveSupervisor(supId: string) {
    const path = `supervisors/${supId}`;
    try {
      await deleteDoc(doc(db, 'supervisors', supId));
      if (editingSupId === supId) {
        setEditingSupId(null);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  }

  async function handleAddCourier(e: React.FormEvent) {
    e.preventDefault();
    const cleanName = courierName.trim().slice(0, 120);
    const cleanEmail = courierEmail.trim().toLowerCase().slice(0, 160);
    const cleanPhone = courierPhone.trim().slice(0, 25);
    const cleanZone = courierZone.trim().slice(0, 120);

    if (cleanName.length < 2) {
      setCourierError('يرجى إدخال اسم المندوب.');
      return;
    }
    if (!cleanEmail.includes('@') || cleanEmail.length < 5) {
      setCourierError('يرجى إدخال بريد إلكتروني صحيح للمندوب.');
      return;
    }
    if (cleanPhone.length < 8) {
      setCourierError('يرجى إدخال رقم هاتف صحيح للمندوب.');
      return;
    }

    setAddingCourier(true);
    setCourierError(null);
    setCourierSuccess(null);
    const cId = emailToId(cleanEmail);
    const path = `couriers/${cId}`;
    try {
      await setDoc(doc(db, 'couriers', cId), {
        email: cleanEmail,
        name: cleanName,
        phone: cleanPhone,
        zone: cleanZone,
        status: 'approved',
        active: true,
        addedBy: ownerUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setCourierName('');
      setCourierEmail('');
      setCourierPhone('');
      setCourierZone('');
      setCourierSuccess(`تمت إضافة المندوب «${cleanName}» وتفعيل حساب المندوب له فوراً.`);
    } catch (err) {
      setCourierError('تعذر إضافة المندوب حالياً.');
      handleFirestoreError(err, OperationType.CREATE, path);
    } finally {
      setAddingCourier(false);
    }
  }

  async function handleToggleCourierActive(courier: Courier) {
    try {
      await updateDoc(doc(db, 'couriers', courier.id), {
        status: 'approved',
        active: !courier.active,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `couriers/${courier.id}`);
    }
  }

  async function handleReviewCourier(courier: Courier, approve: boolean) {
    try {
      await updateDoc(doc(db, 'couriers', courier.id), {
        status: approve ? 'approved' : 'rejected',
        active: approve,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `couriers/${courier.id}`);
    }
  }

  async function handleRemoveCourier(courierId: string) {
    try {
      await deleteDoc(doc(db, 'couriers', courierId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `couriers/${courierId}`);
    }
  }

  async function handleAddHrRep(e: React.FormEvent) {
    e.preventDefault();
    const cleanName = hrName.trim().slice(0, 120);
    const cleanEmail = hrEmail.trim().toLowerCase().slice(0, 160);
    const cleanPhone = hrPhone.trim().slice(0, 25);
    const cleanCompany = hrCompany.trim().slice(0, 140);

    if (cleanName.length < 2) {
      setHrError('يرجى إدخال اسم مسؤول الـ HR.');
      return;
    }
    if (!cleanEmail.includes('@') || cleanEmail.length < 5) {
      setHrError('يرجى إدخال بريد إلكتروني صحيح لمسؤول الـ HR.');
      return;
    }
    if (cleanCompany.length < 2) {
      setHrError('يرجى إدخال اسم الشركة المتعاقدة بدقة (كما يسجلها الموظفون).');
      return;
    }

    setAddingHr(true);
    setHrError(null);
    setHrSuccess(null);
    const hrId = emailToId(cleanEmail);
    const path = `hrRepresentatives/${hrId}`;
    try {
      await setDoc(doc(db, 'hrRepresentatives', hrId), {
        email: cleanEmail,
        name: cleanName,
        phone: cleanPhone,
        companyName: cleanCompany,
        companyId: companyNameToId(cleanCompany),
        active: true,
        addedBy: ownerUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setHrName('');
      setHrEmail('');
      setHrPhone('');
      setHrCompany('');
      setHrSuccess(`تم تفعيل بوابة الـ HR لشركة «${cleanCompany}» بنجاح.`);
    } catch (err) {
      setHrError('تعذر إضافة مسؤول الـ HR حالياً.');
      handleFirestoreError(err, OperationType.CREATE, path);
    } finally {
      setAddingHr(false);
    }
  }

  async function handleToggleHrActive(hr: HrRepresentative) {
    try {
      await updateDoc(doc(db, 'hrRepresentatives', hr.id), {
        active: !hr.active,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `hrRepresentatives/${hr.id}`);
    }
  }

  async function handleRemoveHrRep(hrId: string) {
    try {
      await deleteDoc(doc(db, 'hrRepresentatives', hrId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `hrRepresentatives/${hrId}`);
    }
  }

  async function handleSaveCompanyLimit(companyName: string, limitAmount: number) {
    const cleanName = companyName.trim().slice(0, 140);
    const safeAmount = Math.round(limitAmount);
    if (cleanName.length < 2 || !Number.isFinite(safeAmount) || safeAmount < 500 || safeAmount > 500000) {
      return;
    }

    const compId = companyNameToId(cleanName);
    const path = `companyLimits/${compId}`;
    try {
      await setDoc(doc(db, 'companyLimits', compId), {
        companyName: cleanName,
        monthlyLimitEgp: safeAmount,
        updatedBy: ownerUid,
        updatedAt: serverTimestamp(),
      });
      setSavedLimitCompanyId(compId);
      window.setTimeout(() => setSavedLimitCompanyId(null), 1600);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  }

  async function handleAddCompanyLimitForm(e: React.FormEvent) {
    e.preventDefault();
    const amount = Number(limitAmountInput);
    if (limitCompanyInput.trim().length < 2 || !Number.isFinite(amount) || amount < 500) return;
    setSavingLimit(true);
    try {
      await handleSaveCompanyLimit(limitCompanyInput, amount);
      setLimitCompanyInput('');
      setLimitAmountInput(String(DEFAULT_MONTHLY_CREDIT_LIMIT_EGP));
    } finally {
      setSavingLimit(false);
    }
  }

  function handleGenerateRandomCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let suffix = '';
    for (let i = 0; i < 5; i++) {
      suffix += chars[Math.floor(Math.random() * chars.length)];
    }
    setCouponCode(`SND-${suffix}`);
    setCouponError(null);
  }

  async function handleAddCoupon(e: React.FormEvent) {
    e.preventDefault();
    const cleanCode = couponCode.trim().toUpperCase().replace(/\s+/g, '');
    const val = Number(couponValue);
    const minVal = Math.max(0, Number(couponMinOrder) || 0);

    if (!/^[A-Z0-9_-]{3,24}$/.test(cleanCode)) {
      setCouponError('كود الخصم يجب أن يتكون من 3 إلى 24 حرفاً إنجليزياً أو أرقاماً بدون مسافات.');
      return;
    }
    if (!Number.isFinite(val) || val <= 0) {
      setCouponError('يرجى إدخال قيمة خصم صحيحة.');
      return;
    }
    if (couponType === 'percent' && val > 50) {
      setCouponError('أقصى نسبة خصم مسموح بها هي 50%.');
      return;
    }
    if (couponType === 'fixed' && val > 5000) {
      setCouponError('أقصى قيمة خصم ثابتة مسموح بها هي 5,000 ج.م.');
      return;
    }

    setSavingCoupon(true);
    setCouponError(null);
    const path = `promoCodes/${cleanCode}`;
    try {
      await setDoc(doc(db, 'promoCodes', cleanCode), {
        code: cleanCode,
        discountType: couponType,
        discountValue: val,
        companyRestriction: couponCompany.trim().slice(0, 140),
        minOrderAmount: Math.min(500000, minVal),
        expiresAt: couponExpiresAt.trim().slice(0, 20),
        active: true,
        createdBy: ownerUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setCouponCode('');
      setCouponCompany('');
    } catch (err) {
      setCouponError('تعذر حفظ كود الخصم حالياً (تأكد أن الكود غير مكرر).');
      handleFirestoreError(err, OperationType.CREATE, path);
    } finally {
      setSavingCoupon(false);
    }
  }

  async function handleSeedStarterCoupons() {
    setSeedingCoupons(true);
    const starters = [
      {
        code: 'SANAD10',
        discountType: 'percent' as const,
        discountValue: 10,
        companyRestriction: '',
        minOrderAmount: 200,
        expiresAt: '2027-12-31',
      },
      {
        code: 'WELCOME50',
        discountType: 'fixed' as const,
        discountValue: 50,
        companyRestriction: '',
        minOrderAmount: 400,
        expiresAt: '2027-12-31',
      },
    ];
    try {
      for (const item of starters) {
        if (promoCodes.some((c) => c.code === item.code)) continue;
        await setDoc(doc(db, 'promoCodes', item.code), {
          ...item,
          active: true,
          createdBy: ownerUid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'promoCodes');
    } finally {
      setSeedingCoupons(false);
    }
  }

  async function handleToggleCouponActive(coupon: PromoCode) {
    try {
      await updateDoc(doc(db, 'promoCodes', coupon.id), {
        active: !coupon.active,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `promoCodes/${coupon.id}`);
    }
  }

  async function handleDeleteCoupon(couponId: string) {
    try {
      await deleteDoc(doc(db, 'promoCodes', couponId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `promoCodes/${couponId}`);
    }
  }

  async function handleCopyCouponCode(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      window.setTimeout(() => setCopiedCode(null), 1600);
    } catch {
      // Clipboard API may be unavailable in restricted contexts
    }
  }

  function handleExportTransactionsCsv() {
    const today = new Date().toISOString().slice(0, 10);
    const headers = [
      'رقم الحركة',
      'التاريخ',
      'اسم العميل',
      'الشركة',
      'الهاتف',
      'طريقة السداد',
      'عدد الوحدات',
      'كود الخصم',
      'قيمة خصم الكوبون (ج.م)',
      'إجمالي البيع (ج.م)',
      'تكلفة الجملة (ج.م)',
      'مصاريف الشحن (ج.م)',
      'صافي الربح (ج.م)',
      'الحالة',
    ];
    const rows = analytics.orderFinancialRows.map(({ order, orderWholesale, orderNetProfit }) => [
      order.orderNumber,
      getOrderCreatedDate(order).toLocaleDateString('ar-EG'),
      order.customerName,
      order.companyName,
      order.phone,
      PAYMENT_METHOD_LABELS[order.paymentMethod].label,
      order.totalUnits,
      order.promoCode || '',
      order.promoDiscount ?? 0,
      order.finalTotal,
      Math.round(orderWholesale),
      order.shippingTotal,
      order.status === 'cancelled' ? 0 : Math.round(orderNetProfit),
      ORDER_STATUS_META[order.status].label,
    ]);
    downloadArabicCsv(`sanad-transactions-${today}.csv`, headers, rows);
  }

  function handleExportHrCompaniesCsv() {
    const today = new Date().toISOString().slice(0, 10);
    const headers = [
      'اسم الشركة',
      'عدد الطلبات الفعالة',
      'الدفع عند المرتب (ج.م)',
      'إجمالي التقسيط 3 شهور (ج.م)',
      'المستحق الشهري للخصم من المرتبات (ج.م)',
      'الدفع الإلكتروني (فيزا / إنستا باي) (ج.م)',
      'الدفع عند الاستلام (ج.م)',
      'الحد الائتماني الشهري للموظف (ج.م)',
    ];
    const rows = analytics.companySummaryRows.map((c) => [
      c.companyName,
      c.orderCount,
      Math.round(c.salaryTotal),
      Math.round(c.installmentTotal),
      Math.round(c.monthlyDueTotal),
      Math.round(c.electronicTotal),
      Math.round(c.codTotal),
      c.creditLimit,
    ]);
    downloadArabicCsv(`sanad-hr-payroll-summary-${today}.csv`, headers, rows);
  }

  const sectionMeta: Record<OwnerSectionId, { title: string; subtitle: string }> = {
    overview: {
      title: 'الملخص التنفيذي والمؤشرات',
      subtitle: 'نظرة سريعة على الأداء اليومي وأهم المؤشرات والتقارير',
    },
    approvals: {
      title: 'القرارات العاجلة وإجازات القيادات',
      subtitle: 'اعتماد إجازات المديرين والبتّ النهائي في عمليات العملاء المعلّقة',
    },
    careers: {
      title: 'طلبات التوظيف والانضمام لفريق سند',
      subtitle: 'مراجعة طلبات وظائف الخدمات (بالبطاقة) والوظائف الإدارية (بالسيرة الذاتية) والتعيين الفوري في الفريق',
    },
    ops_hub: {
      title: 'المهام الداخلية والتعميمات الإدارية',
      subtitle: 'إسناد المهام للمشرفين وخدمة العملاء ونشر التعميمات الرسمية مع متابعة تأكيد القراءة',
    },
    audit_kpis: {
      title: 'سجل الرقابة الإدارية ومؤشرات أداء الفريق',
      subtitle: 'توثيق القرارات الحساسة تلقائياً وبطاقة قياس الأداء والحضور لكل عضو في الفريق',
    },
    staff: {
      title: 'فريق العمل والقيادات والصلاحيات',
      subtitle: 'تعيين القيادات والمشرفين وخدمة العملاء وتنظيم الشيفتات والصلاحيات',
    },
    couriers_hr: {
      title: 'مناديب التوصيل وممثلو الشركات (HR)',
      subtitle: 'إدارة حسابات مناديب التوصيل وممثلي الموارد البشرية للشركات الشريكة',
    },
    companies_payroll: {
      title: 'مستحقات الشركات (HR) وكشوف المرتبات',
      subtitle: 'الحدود الائتمانية الشهرية وتصدير كشوف الخصم من الراتب (Excel / PDF)',
    },
    merchants_settlements: {
      title: 'تسويات ومبيعات التجار والمطاعم',
      subtitle: 'متابعة مبيعات التجار الشركاء واحتساب المستحقات الشهرية للصرف',
    },
    promos: {
      title: 'أكواد الخصم والكوبونات',
      subtitle: 'توليد وإدارة كوبونات الخصم للموظفين والشركات',
    },
    transactions: {
      title: 'سجل الحركات المالية التفصيلي',
      subtitle: 'تفاصيل الطلبات والتكاليف وصافي الربح ومعاينة الفواتير وتصدير Excel',
    },
    service_profits: {
      title: 'تقارير أرباح الخدمات (10% و 5%)',
      subtitle: 'تفاصيل عمولات سند وصلي طلب وسند كار محافظات وإنقاذ طريق وسند صنايعي',
    },
  };

  const totalUrgentAttentionCount = escalatedVerificationsCount + pendingUserSuspensionsCount;

  const popupGroups = useMemo(() => {
    const q = servicesMenuQuery.trim().toLowerCase();
    const groups: Array<{
      id: string;
      title: string;
      items: Array<{
        id: string;
        title: string;
        description: string;
        icon: React.ReactNode;
        active?: boolean;
        badge?: string;
        badgeTone?: 'urgent' | 'metric' | 'neutral';
        onClick: () => void;
      }>;
    }> = [
      {
        id: 'executive',
        title: 'المتابعة والقرارات العاجلة',
        items: [
          {
            id: 'overview',
            title: 'الملخص التنفيذي والمؤشرات',
            description: 'المؤشرات الأساسية والرسوم البيانية وملخص أرباح الخدمات',
            icon: <BarChart3 className="w-4.5 h-4.5" />,
            active: activeSection === 'overview',
            onClick: () => openOwnerSection('overview'),
          },
          {
            id: 'approvals',
            title: 'القرارات المعلّقة وإجازات القيادات',
            description: isFinancialOwner
              ? 'اعتماد إجازات المديرين والبتّ في توثيقات العملاء المعلّقة'
              : 'مراجعة عمليات العملاء المعلّقة من المشرفين للبتّ النهائي',
            icon: <ShieldAlert className="w-4.5 h-4.5" />,
            active: activeSection === 'approvals',
            badge:
              escalatedVerificationsCount > 0
                ? `${escalatedVerificationsCount} معلّقة`
                : undefined,
            badgeTone: 'urgent',
            onClick: () => openOwnerSection('approvals'),
          },
          ...(isFinancialOwner
            ? [
                {
                  id: 'careers',
                  title: 'طلبات التوظيف والانضمام لفريق سند',
                  description: 'مراجعة صور البطاقة والسير الذاتية والرد على المتقدمين للخدمات والإدارة',
                  icon: <Briefcase className="w-4.5 h-4.5" />,
                  active: activeSection === 'careers',
                  badge:
                    pendingJobAppsCount > 0 ? `${pendingJobAppsCount} بانتظار الرد` : undefined,
                  badgeTone: 'urgent' as const,
                  onClick: () => openOwnerSection('careers'),
                },
              ]
            : []),
        ],
      },
      {
        id: 'operations',
        title: 'الإدارة وفريق العمل والعمليات',
        items: [
          {
            id: 'staff',
            title: 'فريق العمل والقيادات والصلاحيات',
            description: 'تعيين وإدارة القيادات والمشرفين وخدمة العملاء والشيفتات',
            icon: <Users className="w-4.5 h-4.5" />,
            active: activeSection === 'staff',
            badge: `${supervisors.length} عضو`,
            badgeTone: 'neutral',
            onClick: () => openOwnerSection('staff'),
          },
          {
            id: 'ops_hub',
            title: 'المهام الداخلية والتعميمات الإدارية',
            description: 'توجيه مهام محددة للفريق ونشر التعميمات الرسمية مع متابعة الاطلاع',
            icon: <ClipboardList className="w-4.5 h-4.5" />,
            active: activeSection === 'ops_hub',
            onClick: () => openOwnerSection('ops_hub'),
          },
          {
            id: 'audit_kpis',
            title: 'سجل الرقابة الإدارية ومؤشرات الأداء (KPIs)',
            description: 'سجل تدقيق تلقائي للقرارات الحساسة ومؤشرات حضور وإنجاز الموظفين',
            icon: <ShieldCheck className="w-4.5 h-4.5" />,
            active: activeSection === 'audit_kpis',
            onClick: () => openOwnerSection('audit_kpis'),
          },
          {
            id: 'couriers_hr',
            title: 'مناديب التوصيل وممثلو الشركات (HR)',
            description: 'إضافة ومتابعة مناديب التوصيل وممثلي الموارد البشرية',
            icon: <Truck className="w-4.5 h-4.5" />,
            active: activeSection === 'couriers_hr',
            badge: `${couriers.length + hrReps.length}`,
            badgeTone: 'neutral',
            onClick: () => openOwnerSection('couriers_hr'),
          },
          {
            id: 'promos',
            title: 'أكواد الخصم والكوبونات',
            description: 'توليد وإدارة أكواد الخصم الحصرية للموظفين والشركات',
            icon: <Tag className="w-4.5 h-4.5" />,
            active: activeSection === 'promos',
            badge: `${promoCodes.length} كود`,
            badgeTone: 'neutral',
            onClick: () => openOwnerSection('promos'),
          },
          ...(onOpenUsersDirectory
            ? [
                {
                  id: 'users_directory',
                  title: 'المستخدمون والنشاط وترقية المشرفين',
                  description: 'دليل العملاء وسجل النشاط وطلبات إيقاف الحسابات والترقيات',
                  icon: <UserCheck className="w-4.5 h-4.5" />,
                  badge:
                    pendingUserSuspensionsCount > 0
                      ? `${pendingUserSuspensionsCount} تأكيد`
                      : undefined,
                  badgeTone: 'urgent' as const,
                  onClick: () => {
                    setServicesMenuOpen(false);
                    onOpenUsersDirectory();
                  },
                },
              ]
            : []),
          ...(onOpenSlidesManager
            ? [
                {
                  id: 'slides_manager',
                  title: 'إدارة السلايدات والبانرات الخارجية',
                  description: 'رفع وترتيب شرائح العرض الترويجية في الصفحة الرئيسية',
                  icon: <ImageIcon className="w-4.5 h-4.5" />,
                  onClick: () => {
                    setServicesMenuOpen(false);
                    onOpenSlidesManager();
                  },
                },
              ]
            : []),
        ],
      },
      {
        id: 'settlements',
        title: 'الشركات والتجار والسجلات',
        items: [
          {
            id: 'companies_payroll',
            title: 'مستحقات الشركات (HR) وكشوف المرتبات',
            description: 'الحد الائتماني الشهري لكل شركة وتصدير خصومات الرواتب Excel/PDF',
            icon: <Building2 className="w-4.5 h-4.5" />,
            active: activeSection === 'companies_payroll',
            badge: `${analytics.companySummaryRows.length} شركة`,
            badgeTone: 'neutral',
            onClick: () => openOwnerSection('companies_payroll'),
          },
          ...(isFinancialOwner
            ? [
                {
                  id: 'merchants_settlements',
                  title: 'تسويات ومبيعات التجار والمطاعم',
                  description: 'كشوف التسوية الشهرية لمستحقات المتاجر والمطاعم الشريكة',
                  icon: <Store className="w-4.5 h-4.5" />,
                  active: activeSection === 'merchants_settlements',
                  badge: `${merchantSettlements.rows.length} تاجر`,
                  badgeTone: 'neutral' as const,
                  onClick: () => openOwnerSection('merchants_settlements'),
                },
                {
                  id: 'transactions',
                  title: 'سجل الحركات المالية التفصيلي',
                  description: 'تفاصيل كل طلب وصافي الربح ومعاينة الفواتير وتصدير Excel',
                  icon: <FileSpreadsheet className="w-4.5 h-4.5" />,
                  active: activeSection === 'transactions',
                  badge: `${orders.length} حركة`,
                  badgeTone: 'neutral' as const,
                  onClick: () => openOwnerSection('transactions'),
                },
              ]
            : []),
        ],
      },
      ...(isFinancialOwner
        ? [
            {
              id: 'profits_finance',
              title: 'تقارير أرباح الخدمات والقوائم المالية',
              items: [
                {
                  id: 'service_profits_all',
                  title: 'ملخص أرباح جميع الخدمات الموحّد',
                  description: 'مقارنة شاملة لأرباح المتجر وخدمات سند الـ 10%',
                  icon: <Coins className="w-4.5 h-4.5" />,
                  active: activeSection === 'service_profits' && serviceProfitTab === 'all',
                  badge: formatEGP(unifiedAllServicesProfit.total),
                  badgeTone: 'metric' as const,
                  onClick: () => openOwnerSection('service_profits', 'all'),
                },
                {
                  id: 'service_profits_errands',
                  title: 'أرباح «سند وصلي طلب» (10%)',
                  description: 'تفاصيل رسوم خدمة التوصيل التلقائية 10% لكل طلب',
                  icon: <Bike className="w-4.5 h-4.5" />,
                  active: activeSection === 'service_profits' && serviceProfitTab === 'errands',
                  badge: formatEGP(unifiedAllServicesProfit.errands10Pct),
                  badgeTone: 'metric' as const,
                  onClick: () => openOwnerSection('service_profits', 'errands'),
                },
                {
                  id: 'service_profits_intercity',
                  title: 'أرباح «سند كار محافظات» (10%)',
                  description: 'تقرير رسوم رحلات السفر بين المحافظات المخفية 10%',
                  icon: <Compass className="w-4.5 h-4.5" />,
                  active: activeSection === 'service_profits' && serviceProfitTab === 'intercity',
                  badge: formatEGP(unifiedAllServicesProfit.intercity10Pct),
                  badgeTone: 'metric' as const,
                  onClick: () => openOwnerSection('service_profits', 'intercity'),
                },
                {
                  id: 'service_profits_roadside',
                  title: 'أرباح «سند إنقاذ طريق» (10%)',
                  description: 'تقرير عمولات ونش الإنقاذ والخدمات الطارئة على الطريق',
                  icon: <Car className="w-4.5 h-4.5" />,
                  active: activeSection === 'service_profits' && serviceProfitTab === 'roadside',
                  badge: formatEGP(unifiedAllServicesProfit.roadside10Pct),
                  badgeTone: 'metric' as const,
                  onClick: () => openOwnerSection('service_profits', 'roadside'),
                },
                {
                  id: 'service_profits_craftsman',
                  title: 'أرباح «سند صنايعي» (10%)',
                  description: 'تقرير عمولات الصيانة المنزلية والحرفيين 10%',
                  icon: <Wrench className="w-4.5 h-4.5" />,
                  active: activeSection === 'service_profits' && serviceProfitTab === 'craftsman',
                  badge: formatEGP(unifiedAllServicesProfit.craftsman10Pct),
                  badgeTone: 'metric' as const,
                  onClick: () => openOwnerSection('service_profits', 'craftsman'),
                },
                {
                  id: 'service_profits_water_tankers',
                  title: 'أرباح «عربيات المياه» (8%)',
                  description: 'تقرير عمولة 8% من طلبات توصيل عربيات المياه المسعّرة والمكتملة',
                  icon: <Droplets className="w-4.5 h-4.5" />,
                  active: activeSection === 'service_profits' && serviceProfitTab === 'water_tankers',
                  badge: formatEGP(unifiedAllServicesProfit.waterTankers8Pct),
                  badgeTone: 'metric' as const,
                  onClick: () => openOwnerSection('service_profits', 'water_tankers'),
                },
                {
                  id: 'service_profits_car_sales',
                  title: 'عمولات «سند بيع عربيتك»',
                  description: 'عمولة الوساطة 3,000 / 5,000 ج.م على السيارات المباعة والمحجوزة',
                  icon: <CarFront className="w-4.5 h-4.5" />,
                  active: activeSection === 'service_profits' && serviceProfitTab === 'car_sales',
                  badge: formatEGP(unifiedAllServicesProfit.carSalesCommission),
                  badgeTone: 'metric' as const,
                  onClick: () => openOwnerSection('service_profits', 'car_sales'),
                },
                ...(onOpenCfoDashboard
                  ? [
                      {
                        id: 'cfo_dashboard',
                        title: 'القوائم المالية والمصروفات (CFO)',
                        description: 'المصروفات التشغيلية والميزانية والتقارير المالية للمدير المالي',
                        icon: <Landmark className="w-4.5 h-4.5" />,
                        onClick: () => {
                          setServicesMenuOpen(false);
                          onOpenCfoDashboard();
                        },
                      },
                    ]
                  : []),
                ...(onOpenAppProfits
                  ? [
                      {
                        id: 'app_profits_5pct',
                        title: 'تقرير أرباح التطبيق 5% الشهري',
                        description: 'الرسم البياني المقارن وتفاصيل عمولة المتجر 5% شهرياً',
                        icon: <Sparkles className="w-4.5 h-4.5" />,
                        onClick: () => {
                          setServicesMenuOpen(false);
                          onOpenAppProfits();
                        },
                      },
                    ]
                  : []),
              ],
            },
          ]
        : []),
    ];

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
  }, [
    servicesMenuQuery,
    activeSection,
    serviceProfitTab,
    isFinancialOwner,
    escalatedVerificationsCount,
    pendingJobAppsCount,
    supervisors.length,
    couriers.length,
    hrReps.length,
    promoCodes.length,
    pendingUserSuspensionsCount,
    analytics.companySummaryRows.length,
    merchantSettlements.rows.length,
    orders.length,
    unifiedAllServicesProfit,
    onOpenUsersDirectory,
    onOpenSlidesManager,
    onOpenCfoDashboard,
    onOpenAppProfits,
  ]);

  return (
    <div className="space-y-4">
      {/* Compact Executive Top Bar with Primary All-Services Popup Launcher */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <span>{isFinancialOwner ? 'لوحة صاحب الموقع' : 'لوحة المدير التنفيذي (CEO)'}</span>
            <span aria-hidden="true">/</span>
            <span className="text-[#C86D24] font-bold truncate">
              {sectionMeta[activeSection].title}
            </span>
          </div>
          <h1 className="font-display text-lg sm:text-xl font-bold text-[#13202C] mt-0.5 truncate">
            {sectionMeta[activeSection].title}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5 truncate">
            {sectionMeta[activeSection].subtitle}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          {activeSection !== 'overview' && (
            <button
              type="button"
              onClick={() => openOwnerSection('overview')}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#13202C] bg-[#F8F9FA] border border-slate-200 rounded-lg hover:border-[#C86D24] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowRight className="w-3.5 h-3.5" />
              <span>الملخص</span>
            </button>
          )}

          {!isFinancialOwner && staffProfile && (
            <button
              type="button"
              onClick={() => setCeoLeaveModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-white bg-indigo-700 hover:bg-indigo-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <CalendarDays className="w-3.5 h-3.5" />
              <span>طلب إجازة</span>
            </button>
          )}

          {isFinancialOwner && (
            <button
              type="button"
              onClick={() => openOwnerSection('careers')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeSection === 'careers'
                  ? 'bg-[#C86D24] text-white'
                  : 'bg-amber-50 text-[#9A4E12] border border-amber-300 hover:bg-amber-100'
              }`}
            >
              <Briefcase className="w-4 h-4 shrink-0" />
              <span>طلبات التوظيف</span>
              {pendingJobAppsCount > 0 && (
                <span className="px-1.5 py-0.5 rounded bg-rose-600 text-white font-mono-nums text-[10px] font-extrabold leading-none">
                  {pendingJobAppsCount}
                </span>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={() => setMonthlySettlementOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4 shrink-0" />
            <span>تقارير التسوية الشهرية</span>
          </button>

          <button
            type="button"
            onClick={() => setServicesMenuOpen(true)}
            aria-haspopup="dialog"
            aria-expanded={servicesMenuOpen}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold text-white bg-[#13202C] hover:bg-[#1E3142] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <LayoutGrid className="w-4 h-4 text-amber-300 shrink-0" />
            <span>قائمة الخدمات والأقسام</span>
            {totalUrgentAttentionCount > 0 && (
              <span className="px-1.5 py-0.5 rounded bg-rose-600 text-white font-mono-nums text-[10px] font-extrabold leading-none">
                {totalUrgentAttentionCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Smart history cap notice (only appears when a collection reaches the default fast cap) */}
      {anyCollectionAtCap && recordCap < 600 && (
        <div className="bg-sky-50/70 border border-sky-200 rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-sky-900">
            لضمان سرعة اللوحة يتم عرض أحدث <span className="font-mono-nums font-bold">{recordCap}</span> سجل لكل قسم.
          </span>
          <button
            type="button"
            onClick={() => setRecordCap(600)}
            className="px-3 py-1.5 rounded-lg bg-[#13202C] text-white font-bold hover:bg-[#1E3142] transition-colors cursor-pointer"
          >
            عرض سجلات أقدم (حتى 600)
          </button>
        </div>
      )}

      {/* Concise Urgent Action Strip (Only when there are pending items on Overview) */}
      {activeSection === 'overview' && totalUrgentAttentionCount > 0 && (
        <div className="bg-amber-50 border border-amber-300 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs font-bold text-[#13202C]">
            <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0" />
            <span>
              توجد قرارات بانتظار المراجعة:
              {escalatedVerificationsCount > 0 &&
                ` ${escalatedVerificationsCount} توثيق عميل معلّق`}
              {escalatedVerificationsCount > 0 && pendingUserSuspensionsCount > 0 && ' · '}
              {pendingUserSuspensionsCount > 0 &&
                ` ${pendingUserSuspensionsCount} طلب إيقاف حساب`}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {escalatedVerificationsCount > 0 && (
              <button
                type="button"
                onClick={() => openOwnerSection('approvals')}
                className="px-3 py-1.5 rounded-lg bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-xs font-bold whitespace-nowrap cursor-pointer"
              >
                مراجعة التوثيقات
              </button>
            )}
            {pendingUserSuspensionsCount > 0 && onOpenUsersDirectory && (
              <button
                type="button"
                onClick={onOpenUsersDirectory}
                className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold whitespace-nowrap cursor-pointer"
              >
                طلبات الإيقاف
              </button>
            )}
          </div>
        </div>
      )}

      {/* SECTION: CAREERS (Exclusive Site Owner Review & Reply to Job Applications) */}
      {isFinancialOwner && activeSection === 'careers' && (
        <OwnerCareersReviewPanel
          ownerUid={ownerUid}
          ownerName={userDisplayName}
          onPendingCountChange={setPendingJobAppsCount}
        />
      )}

      {/* SECTION: INTERNAL TASKS & STAFF ANNOUNCEMENTS */}
      {activeSection === 'ops_hub' && (
        <StaffOperationsHubPanel
          userUid={ownerUid}
          userEmail={userEmail}
          userDisplayName={userDisplayName}
          staffProfile={staffProfile ?? null}
          isSiteOwner={isFinancialOwner}
          canManage={true}
        />
      )}

      {/* SECTION: ADMIN AUDIT LOG & STAFF KPIS */}
      {activeSection === 'audit_kpis' && <AdminAuditAndKpisPanel mode="both" />}

      {/* SECTION: APPROVALS (Leave Approvals + Escalated Customer Verifications) */}
      {activeSection === 'approvals' && (
        <div className="space-y-4">
          {/* Exclusive Site Owner Direct Leave Approvals (General Supervisor, Internal HR, CEO, CFO) */}
          {isFinancialOwner && (
            <OwnerLeaveApprovalsSection ownerUid={ownerUid} ownerName={userDisplayName} />
          )}

          {/* Escalated Customer Verification / Credit Decisions from Supervisors */}
          <section
            id="owner-escalated-verifications"
            className={`rounded-xl border overflow-hidden ${
              escalatedVerificationsCount > 0
                ? 'bg-orange-50/40 border-orange-300'
                : 'bg-white border-slate-200'
            }`}
          >
            <div className="px-5 py-4 border-b border-slate-200/80 flex flex-wrap items-center justify-between gap-3 bg-gradient-to-l from-orange-50 via-white to-amber-50/50">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-orange-100 border border-orange-200 text-orange-700 flex items-center justify-center shrink-0">
                  <ShieldAlert className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-display text-base font-bold text-[#13202C]">
                    عمليات عملاء معلّقة من المشرفين للبتّ النهائي
                  </h2>
                  <p className="text-xs text-slate-600 mt-0.5">
                    أي عملية توثيق أو نزول رصيد يقوم المشرف بتعليقها تُحال إليك هنا فوراً لمراجعة
                    الصورة الحيّة والبطاقة (وش وظهر) واتخاذ القرار النهائي.
                  </p>
                </div>
              </div>

              <span
                className={`px-3 py-1 rounded-lg text-xs font-bold border ${
                  escalatedVerificationsCount > 0
                    ? 'bg-orange-600 text-white border-orange-600'
                    : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                }`}
              >
                {escalatedVerificationsCount > 0
                  ? `${escalatedVerificationsCount} عملية بانتظار قرارك`
                  : 'لا توجد عمليات معلّقة حالياً ✓'}
              </span>
            </div>

            <div className="p-5">
              <EmployeeVerificationsManager
                reviewerUid={ownerUid}
                isSiteOwner={true}
                verifications={employeeVerifications}
                ownerEscalatedOnly
              />
            </div>
          </section>
        </div>
      )}

      {/* SECTION: OVERVIEW (Compact Executive Dashboard — Fits Cleanly Without Endless Scroll) */}
      {activeSection === 'overview' && (
        <div className="space-y-4">
          {/* Core Executive KPI Cards */}
          <div className={`grid grid-cols-2 ${isFinancialOwner ? 'lg:grid-cols-5' : 'lg:grid-cols-3'} gap-3`}>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">عدد المنتجات المباعة</div>
          <div className="mt-2 font-mono-nums text-2xl font-extrabold text-[#13202C]">
            {loading ? '—' : analytics.totalUnitsSold.toLocaleString('ar-EG')}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">إجمالي القطع المباعة</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">عدد الحركات التشغيلية</div>
          <div className="mt-2 font-mono-nums text-2xl font-extrabold text-[#13202C]">
            {loading ? '—' : analytics.totalTransactions.toLocaleString('ar-EG')}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">طلبات فعّالة (غير ملغاة)</div>
        </div>

        {!isFinancialOwner && (
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="text-xs font-medium text-slate-500">أعضاء الفريق والقيادات</div>
            <div className="mt-2 font-mono-nums text-2xl font-extrabold text-[#13202C]">
              {supervisors.length.toLocaleString('ar-EG')}
            </div>
            <div className="mt-1 text-[11px] text-slate-400">مشرفون · خدمة عملاء · موارد بشرية</div>
          </div>
        )}

        {isFinancialOwner && (
          <>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="text-xs font-medium text-slate-500">إجمالي المبيعات</div>
              <div className="mt-2 font-mono-nums text-2xl font-extrabold text-[#13202C]">
                {loading ? '—' : formatEGP(analytics.totalSales)}
              </div>
              <div className="mt-1 text-[11px] text-slate-400">إجمالي التحصيل النهائي</div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="text-xs font-medium text-slate-500">صافي الربح</div>
              <div className="mt-2 font-mono-nums text-2xl font-extrabold text-emerald-700">
                {loading ? '—' : formatEGP(analytics.netProfit)}
              </div>
              <div className="mt-1 text-[11px] text-slate-400">بعد خصم التكلفة والشحن</div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="text-xs font-medium text-slate-500">إجمالي مصاريف الشحن</div>
              <div className="mt-2 font-mono-nums text-2xl font-extrabold text-[#C86D24]">
                {loading ? '—' : formatEGP(analytics.totalShipping)}
              </div>
              <div className="mt-1 text-[11px] text-slate-400">30 ج.م × عدد المنتجات</div>
            </div>
          </>
        )}
      </div>

          {/* Daily Executive Pulse: Today vs Yesterday, Top 5 Weekly Products/Services & Low-Stock Alerts */}
          <OwnerDailyPulseSection
            orders={orders}
            catalogProducts={catalogProducts}
            errandDeliveries={errandDeliveries}
            carIntercityRequests={carIntercityRequests}
            roadsideRequests={roadsideRequests}
            craftsmanRequests={craftsmanRequests}
            waterTankerRequests={waterTankerRequests}
            loading={loading}
            isFinancialOwner={isFinancialOwner}
            onOpenTransactions={() => openOwnerSection('transactions')}
            onOpenServiceProfits={() => openOwnerSection('service_profits')}
          />

          {/* Quick Single-Row Shortcuts + Open Full Services Popup */}
          <div className="bg-white border border-slate-200 rounded-xl p-3 flex flex-nowrap items-center gap-2 overflow-x-auto">
            <button
              type="button"
              onClick={() => openOwnerSection('approvals')}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-[#F8F9FA] text-[#13202C] border border-slate-200 hover:border-[#C86D24] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShieldAlert className="w-3.5 h-3.5 text-[#C86D24]" />
              <span>القرارات والإجازات</span>
            </button>
            <button
              type="button"
              onClick={() => openOwnerSection('staff')}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-[#F8F9FA] text-[#13202C] border border-slate-200 hover:border-[#C86D24] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Users className="w-3.5 h-3.5 text-[#C86D24]" />
              <span>فريق العمل ({supervisors.length})</span>
            </button>
            <button
              type="button"
              onClick={() => openOwnerSection('companies_payroll')}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-[#F8F9FA] text-[#13202C] border border-slate-200 hover:border-[#C86D24] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Building2 className="w-3.5 h-3.5 text-[#C86D24]" />
              <span>مستحقات الشركات HR</span>
            </button>
            {isFinancialOwner && (
              <>
                <button
                  type="button"
                  onClick={() => openOwnerSection('merchants_settlements')}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-[#F8F9FA] text-[#13202C] border border-slate-200 hover:border-[#C86D24] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Store className="w-3.5 h-3.5 text-[#C86D24]" />
                  <span>تسويات التجار</span>
                </button>
                <button
                  type="button"
                  onClick={() => openOwnerSection('service_profits', 'all')}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-[#F8F9FA] text-[#13202C] border border-slate-200 hover:border-[#C86D24] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Coins className="w-3.5 h-3.5 text-emerald-700" />
                  <span>أرباح الخدمات</span>
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => setServicesMenuOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-lg bg-[#C86D24] hover:bg-[#AE5D1D] text-white whitespace-nowrap shrink-0 cursor-pointer mr-auto"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>كل الخدمات</span>
            </button>
          </div>

          {/* Analytics Chart + Unified All-Services Profit Summary (Owner) OR Executive Quick Grid (CEO) */}
          {isFinancialOwner ? (
            <div className="grid grid-cols-1 xl:grid-cols-5 gap-4 items-stretch">
              <div className="xl:col-span-3 bg-white border border-slate-200 rounded-xl p-5 flex flex-col">
                <div className="mb-3">
                  <h2 className="font-display text-base font-bold text-[#13202C]">
                    تحليل المبيعات وصافي الربح حسب طريقة السداد
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    مقارنة إجمالي المبيعات وصافي الربح ومصاريف الشحن لكل خطة سداد (بالجنيه المصري)
                  </p>
                </div>

                <div className="flex-1 min-h-[250px] w-full">
                  <SimpleBarChart
                    height={250}
                    data={analytics.chartData.map((row) => ({
                      label: row.name,
                      sales: row.sales,
                      profit: row.profit,
                      shipping: row.shipping,
                    }))}
                    series={[
                      { key: 'sales', name: 'إجمالي المبيعات', color: '#13202C' },
                      { key: 'profit', name: 'صافي الربح', color: '#15803D' },
                      { key: 'shipping', name: 'مصاريف الشحن', color: '#C86D24' },
                    ]}
                    formatValue={(val) => formatEGP(val)}
                  />
                </div>
              </div>

              <div className="xl:col-span-2 bg-[#13202C] text-white rounded-xl p-5 border border-slate-800 flex flex-col justify-between gap-4">
                <div>
                  <div className="text-xs font-semibold text-emerald-300">
                    صافي أرباح التطبيق الموحّد (جميع الخدمات)
                  </div>
                  <div className="font-mono-nums text-3xl font-black text-white mt-1 tabular-nums">
                    {formatEGP(unifiedAllServicesProfit.total)}
                  </div>
                  <p className="text-[11px] text-slate-300 mt-1">
                    اضغط على أي خدمة لعرض تقريرها التفصيلي مباشرة
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => (onOpenAppProfits ? onOpenAppProfits() : openOwnerSection('service_profits', 'all'))}
                    className="text-right rounded-lg bg-white/10 hover:bg-white/15 border border-white/10 p-2.5 transition-colors cursor-pointer"
                  >
                    <div className="text-[11px] text-slate-300">المتجر (5%)</div>
                    <div className="font-mono-nums text-sm font-extrabold text-emerald-300 mt-0.5 tabular-nums">
                      {formatEGP(unifiedAllServicesProfit.storeMerchant5Pct)}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => openOwnerSection('service_profits', 'errands')}
                    className="text-right rounded-lg bg-white/10 hover:bg-white/15 border border-white/10 p-2.5 transition-colors cursor-pointer"
                  >
                    <div className="text-[11px] text-slate-300">وصلي طلب (10%)</div>
                    <div className="font-mono-nums text-sm font-extrabold text-amber-300 mt-0.5 tabular-nums">
                      {formatEGP(unifiedAllServicesProfit.errands10Pct)}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => openOwnerSection('service_profits', 'intercity')}
                    className="text-right rounded-lg bg-white/10 hover:bg-white/15 border border-white/10 p-2.5 transition-colors cursor-pointer"
                  >
                    <div className="text-[11px] text-slate-300">سند كار محافظات</div>
                    <div className="font-mono-nums text-sm font-extrabold text-sky-300 mt-0.5 tabular-nums">
                      {formatEGP(unifiedAllServicesProfit.intercity10Pct)}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => openOwnerSection('service_profits', 'roadside')}
                    className="text-right rounded-lg bg-white/10 hover:bg-white/15 border border-white/10 p-2.5 transition-colors cursor-pointer"
                  >
                    <div className="text-[11px] text-slate-300">إنقاذ طريق (10%)</div>
                    <div className="font-mono-nums text-sm font-extrabold text-orange-300 mt-0.5 tabular-nums">
                      {formatEGP(unifiedAllServicesProfit.roadside10Pct)}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => openOwnerSection('service_profits', 'craftsman')}
                    className="text-right rounded-lg bg-white/10 hover:bg-white/15 border border-white/10 p-2.5 transition-colors cursor-pointer"
                  >
                    <div className="text-[11px] text-slate-300">سند صنايعي (10%)</div>
                    <div className="font-mono-nums text-sm font-extrabold text-teal-300 mt-0.5 tabular-nums">
                      {formatEGP(unifiedAllServicesProfit.craftsman10Pct)}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => openOwnerSection('service_profits', 'water_tankers')}
                    className="text-right rounded-lg bg-white/10 hover:bg-white/15 border border-white/10 p-2.5 transition-colors cursor-pointer"
                  >
                    <div className="text-[11px] text-slate-300">عربيات المياه (8%)</div>
                    <div className="font-mono-nums text-sm font-extrabold text-cyan-300 mt-0.5 tabular-nums">
                      {formatEGP(unifiedAllServicesProfit.waterTankers8Pct)}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => openOwnerSection('service_profits', 'car_sales')}
                    className="col-span-2 text-right rounded-lg bg-white/10 hover:bg-white/15 border border-white/10 p-2.5 flex items-center justify-between transition-colors cursor-pointer"
                  >
                    <span className="text-[11px] text-slate-300">عمولات بيع عربيتك (3000 / 5000 ج.م)</span>
                    <span className="font-mono-nums text-sm font-extrabold text-violet-300 tabular-nums">
                      {formatEGP(unifiedAllServicesProfit.carSalesCommission)}
                    </span>
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openOwnerSection('service_profits', 'all')}
                    className="flex-1 px-3 py-2 rounded-lg bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-xs font-bold transition-colors cursor-pointer"
                  >
                    فتح تقارير الخدمات
                  </button>
                  {onOpenCfoDashboard && (
                    <button
                      type="button"
                      onClick={onOpenCfoDashboard}
                      className="px-3 py-2 rounded-lg bg-amber-400 hover:bg-amber-500 text-slate-950 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer"
                    >
                      قوائم CFO
                    </button>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <button
                type="button"
                onClick={() => openOwnerSection('staff')}
                className="text-right bg-white border border-slate-200 hover:border-[#C86D24] rounded-xl p-4 transition-colors cursor-pointer"
              >
                <Users className="w-5 h-5 text-[#C86D24]" />
                <div className="text-sm font-bold text-[#13202C] mt-2">فريق العمل والصلاحيات</div>
                <div className="text-xs text-slate-500 mt-0.5">{supervisors.length} عضو مسجّل</div>
              </button>
              <button
                type="button"
                onClick={() => openOwnerSection('couriers_hr')}
                className="text-right bg-white border border-slate-200 hover:border-[#C86D24] rounded-xl p-4 transition-colors cursor-pointer"
              >
                <Truck className="w-5 h-5 text-[#C86D24]" />
                <div className="text-sm font-bold text-[#13202C] mt-2">المناديب وممثلو HR</div>
                <div className="text-xs text-slate-500 mt-0.5">{couriers.length} مندوب · {hrReps.length} ممثل</div>
              </button>
              <button
                type="button"
                onClick={() => openOwnerSection('companies_payroll')}
                className="text-right bg-white border border-slate-200 hover:border-[#C86D24] rounded-xl p-4 transition-colors cursor-pointer"
              >
                <Building2 className="w-5 h-5 text-[#C86D24]" />
                <div className="text-sm font-bold text-[#13202C] mt-2">مستحقات الشركات HR</div>
                <div className="text-xs text-slate-500 mt-0.5">{analytics.companySummaryRows.length} شركة نشطة</div>
              </button>
              <button
                type="button"
                onClick={() => openOwnerSection('promos')}
                className="text-right bg-white border border-slate-200 hover:border-[#C86D24] rounded-xl p-4 transition-colors cursor-pointer"
              >
                <Tag className="w-5 h-5 text-[#C86D24]" />
                <div className="text-sm font-bold text-[#13202C] mt-2">أكواد الخصم والكوبونات</div>
                <div className="text-xs text-slate-500 mt-0.5">{promoCodes.length} كوبون</div>
              </button>
            </div>
          )}
        </div>
      )}

      {/* SECTION: STAFF & ROLES MANAGEMENT */}
      {activeSection === 'staff' && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col">
          <div className="flex items-center gap-2 mb-4">
            <Users className="w-5 h-5 text-[#C86D24]" />
            <div>
              <h2 className="font-display text-base font-bold text-[#13202C]">
                إدارة فريق العمل والقيادات والصلاحيات
              </h2>
              <p className="text-xs text-slate-500">
                {isFinancialOwner
                  ? 'عيّن المدير التنفيذي (CEO)، المدير المالي (CFO)، الموارد البشرية (HR)، المشرف العام، مشرفي الخدمات، وخدمة العملاء'
                  : 'عيّن الموارد البشرية (HR)، المشرف العام، مشرفي الخدمات، وفريق خدمة العملاء'}
              </p>
            </div>
          </div>

          <form onSubmit={handleAddSupervisor} className="space-y-3 pb-4 border-b border-slate-100">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">الاسم الكامل</label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={120}
                  value={supName}
                  onChange={(e) => setSupName(e.target.value)}
                  placeholder="مثال: أحمد محمود"
                  className="w-full text-xs px-3 py-2 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  البريد الإلكتروني (حساب Google)
                </label>
                <input
                  type="email"
                  required
                  minLength={5}
                  maxLength={160}
                  value={supEmail}
                  onChange={(e) => setSupEmail(e.target.value)}
                  placeholder="staff@gmail.com"
                  dir="ltr"
                  className="w-full text-xs text-right px-3 py-2 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
                />
              </div>
            </div>

            {/* Role Selector (All 6 Roles for Owner; Operational 4 Roles for CEO) */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                الوظيفة والصلاحية
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  (isFinancialOwner
                    ? ['scoped', 'general', 'customer_service', 'internal_hr', 'ceo', 'cfo']
                    : ['scoped', 'general', 'customer_service', 'internal_hr']) as SupervisorRole[]
                ).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => {
                      setSupRole(r);
                      setSupError(null);
                    }}
                    className={`flex items-center justify-center gap-1 px-2.5 py-2 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                      supRole === r
                        ? 'bg-[#13202C] text-white border-[#13202C]'
                        : 'bg-[#F8F9FA] text-slate-700 border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <Check className={`w-3 h-3 shrink-0 ${supRole === r ? 'opacity-100' : 'opacity-25'}`} />
                    <span className="truncate">{STAFF_ROLE_META[r].labelAr}</span>
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-slate-600 mt-1.5 bg-slate-50 border border-slate-200/80 rounded-lg px-2.5 py-1.5">
                {STAFF_ROLE_META[supRole].shortDescAr}
              </p>
            </div>

            {/* Shift selector */}
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">الشيفت</label>
                <select
                  value={supShiftType}
                  onChange={(e) => setSupShiftType(e.target.value as StaffShiftType)}
                  className="w-full text-xs px-2.5 py-2 bg-[#F8F9FA] border border-slate-200 rounded-lg"
                >
                  {(Object.keys(STAFF_SHIFT_LABELS) as StaffShiftType[]).map((k) => (
                    <option key={k} value={k}>
                      {STAFF_SHIFT_LABELS[k]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">ساعات العمل</label>
                <input
                  type="text"
                  value={supShiftHours}
                  onChange={(e) => setSupShiftHours(e.target.value)}
                  className="w-full text-xs px-2.5 py-2 bg-[#F8F9FA] border border-slate-200 rounded-lg"
                />
              </div>
            </div>

            {/* Multi-Service Scope Picker (when Scoped Supervisor is selected) */}
            {supRole === 'scoped' && (
              <div className="bg-[#F8F9FA] border border-slate-200 rounded-lg p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-[#13202C]">
                    اختر الخدمات المسموح له بإدارتها ({supScopes.length} / {SUPERVISOR_SCOPES_META.length})
                  </span>
                  <div className="flex items-center gap-2 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setSupScopes([...ALL_SUPERVISOR_SCOPES])}
                      className="text-[#C86D24] font-semibold hover:underline cursor-pointer"
                    >
                      تحديد الكل
                    </button>
                    {supScopes.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setSupScopes([])}
                        className="text-slate-500 hover:text-rose-600 cursor-pointer"
                      >
                        مسح
                      </button>
                    )}
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-40 overflow-y-auto pl-1">
                  {SUPERVISOR_SCOPES_META.map((item) => {
                    const checked = supScopes.includes(item.id);
                    return (
                      <label
                        key={item.id}
                        className={`flex items-start gap-2 p-2 rounded-md border text-[11px] cursor-pointer transition-colors ${
                          checked
                            ? 'bg-amber-50/90 border-[#C86D24]/60 text-[#13202C]'
                            : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleNewSupScope(item.id)}
                          className="mt-0.5 accent-[#C86D24] shrink-0"
                        />
                        <span className="font-semibold leading-tight">{item.labelAr}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            {supError && <p className="text-xs text-rose-700 font-semibold">{supError}</p>}
            {supSuccess && <p className="text-xs text-emerald-700 font-semibold">{supSuccess}</p>}

            <button
              type="submit"
              disabled={addingSup}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-4 bg-[#13202C] text-white text-xs font-semibold rounded-lg hover:bg-[#1E3142] disabled:opacity-50 transition-colors cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              <span>{addingSup ? 'جاري التعيين...' : `تعيين (${STAFF_ROLE_META[supRole].labelAr})`}</span>
            </button>
          </form>

          {/* Active Staff Roster with Role, Shift, Suspension & Inline Editor */}
          <div className="mt-4 flex-1 overflow-y-auto space-y-2.5 max-h-96">
            <div className="text-xs font-semibold text-slate-500">
              فريق العمل والقيادات الحاليون ({supervisors.length})
            </div>

            {supervisors.length === 0 ? (
              <p className="text-xs text-slate-400 py-4 text-center">
                لم يتم تعيين أعضاء فريق بعد.
              </p>
            ) : (
              supervisors.map((sup) => {
                const effRole = getEffectiveStaffRole(sup);
                const isProtectedExec = effRole === 'ceo' || effRole === 'cfo';
                const canManageThis = isFinancialOwner || !isProtectedExec;
                const assignedScopes = (sup.scopes ?? []).filter((s): s is SupervisorScope =>
                  ALL_SUPERVISOR_SCOPES.includes(s)
                );
                const isEditing = editingSupId === sup.id;
                const isSuspended = sup.active === false;

                return (
                  <div
                    key={sup.id}
                    className={`p-3 rounded-lg border space-y-2 ${
                      isSuspended
                        ? 'bg-rose-50/50 border-rose-200'
                        : 'bg-[#F8F9FA] border-slate-200/90'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-xs font-bold text-[#13202C] truncate">
                            {sup.name}
                          </span>
                          <span className="text-[11px] font-bold text-[#9A4E12]">
                            · {getStaffRoleLabel(effRole)}
                          </span>
                          {isSuspended && (
                            <span className="text-[11px] font-bold text-rose-700">· موقوف</span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate mt-0.5 flex flex-wrap items-center gap-1.5">
                          <span dir="ltr">{sup.email}</span>
                          {sup.shiftType && (
                            <>
                              <span>·</span>
                              <span className="inline-flex items-center gap-0.5">
                                <Clock className="w-3 h-3" /> {STAFF_SHIFT_LABELS[sup.shiftType]}
                              </span>
                            </>
                          )}
                        </div>
                      </div>

                      {canManageThis && (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              isEditing ? setEditingSupId(null) : handleStartEditSupervisor(sup)
                            }
                            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-[#13202C] bg-white border border-slate-300 rounded-md hover:border-[#C86D24] cursor-pointer"
                          >
                            {isEditing ? <X className="w-3 h-3" /> : <Edit3 className="w-3 h-3" />}
                            <span>{isEditing ? 'إغلاق' : 'تعديل'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleSuspendStaff(sup)}
                            title={isSuspended ? 'إعادة تفعيل' : 'إيقاف مؤقت'}
                            className={`p-1.5 rounded-md border cursor-pointer ${
                              isSuspended
                                ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                                : 'bg-amber-50 border-amber-200 text-amber-800'
                            }`}
                          >
                            {isSuspended ? <UserCheck className="w-3.5 h-3.5" /> : <Ban className="w-3.5 h-3.5" />}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveSupervisor(sup.id)}
                            title="حذف نهائي"
                            className="p-1.5 text-rose-700 bg-rose-50 border border-rose-200 rounded-md hover:bg-rose-100 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>

                    {!isEditing && effRole === 'scoped' && (
                      <div className="text-[10px] text-slate-600 pt-1 border-t border-slate-200/70">
                        {assignedScopes.length > 0
                          ? assignedScopes.map((sc) => getSupervisorScopeLabel(sc)).join(' · ')
                          : 'لا توجد خدمات مخصصة'}
                      </div>
                    )}

                    {/* Inline Role, Shift & Scopes Editor */}
                    {isEditing && (
                      <div className="pt-2.5 border-t border-slate-200 space-y-2.5 bg-white rounded-md p-2.5">
                        <input
                          type="text"
                          value={editSupName}
                          onChange={(e) => setEditSupName(e.target.value)}
                          className="w-full text-xs px-2.5 py-1.5 bg-[#F8F9FA] border border-slate-200 rounded-md"
                        />

                        <select
                          value={editSupRole}
                          onChange={(e) => setEditSupRole(e.target.value as SupervisorRole)}
                          className="w-full text-xs px-2.5 py-1.5 bg-[#F8F9FA] border border-slate-200 rounded-md font-semibold"
                        >
                          {(
                            (isFinancialOwner
                              ? ['scoped', 'general', 'customer_service', 'internal_hr', 'ceo', 'cfo']
                              : ['scoped', 'general', 'customer_service', 'internal_hr']) as SupervisorRole[]
                          ).map((r) => (
                            <option key={r} value={r}>
                              {STAFF_ROLE_META[r].labelAr}
                            </option>
                          ))}
                        </select>

                        <div className="grid grid-cols-2 gap-1.5">
                          <select
                            value={editSupShiftType}
                            onChange={(e) => setEditSupShiftType(e.target.value as StaffShiftType)}
                            className="text-xs px-2 py-1.5 bg-[#F8F9FA] border border-slate-200 rounded-md"
                          >
                            {(Object.keys(STAFF_SHIFT_LABELS) as StaffShiftType[]).map((k) => (
                              <option key={k} value={k}>
                                {STAFF_SHIFT_LABELS[k]}
                              </option>
                            ))}
                          </select>
                          <input
                            type="text"
                            value={editSupShiftHours}
                            onChange={(e) => setEditSupShiftHours(e.target.value)}
                            className="text-xs px-2 py-1.5 bg-[#F8F9FA] border border-slate-200 rounded-md"
                          />
                        </div>

                        {editSupRole === 'scoped' && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 max-h-40 overflow-y-auto">
                            {SUPERVISOR_SCOPES_META.map((item) => {
                              const checked = editSupScopes.includes(item.id);
                              return (
                                <label
                                  key={item.id}
                                  className={`flex items-start gap-1.5 p-1.5 rounded border text-[11px] cursor-pointer ${
                                    checked
                                      ? 'bg-amber-50 border-[#C86D24]/60 text-[#13202C]'
                                      : 'bg-[#F8F9FA] border-slate-200 text-slate-600'
                                  }`}
                                >
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() => toggleEditSupScope(item.id)}
                                    className="mt-0.5 accent-[#C86D24] shrink-0"
                                  />
                                  <span className="font-semibold leading-tight">
                                    {item.labelAr}
                                  </span>
                                </label>
                              );
                            })}
                          </div>
                        )}

                        <div className="flex items-center justify-end gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => setEditingSupId(null)}
                            className="px-3 py-1.5 text-[11px] font-semibold text-slate-600 bg-slate-100 rounded-md hover:bg-slate-200 cursor-pointer"
                          >
                            إلغاء
                          </button>
                          <button
                            type="button"
                            disabled={savingSupEdit}
                            onClick={() => void handleSaveEditSupervisor(sup)}
                            className="px-3.5 py-1.5 text-[11px] font-bold text-white bg-[#C86D24] rounded-md hover:bg-[#B25E1B] disabled:opacity-50 cursor-pointer"
                          >
                            {savingSupEdit ? 'جاري الحفظ...' : 'حفظ التعديلات'}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* SECTION: DELIVERY COURIERS & PARTNER COMPANY HR REPRESENTATIVES */}
      {activeSection === 'couriers_hr' && (
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Delivery Couriers Management */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col">
          <div className="flex items-center gap-2.5 mb-4">
            <Truck className="w-5 h-5 text-[#C86D24]" />
            <div>
              <h2 className="font-display text-base font-bold text-[#13202C]">
                إدارة مناديب التوصيل ({couriers.length})
              </h2>
              <p className="text-xs text-slate-500">
                أضف مناديب التوصيل لتفعيل «حساب المندوب» وإسناد الطلبات ومتابعة العهدة اليومية
              </p>
            </div>
          </div>

          <form onSubmit={handleAddCourier} className="space-y-3 pb-4 border-b border-slate-100">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">اسم المندوب *</label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={120}
                  value={courierName}
                  onChange={(e) => setCourierName(e.target.value)}
                  placeholder="مثال: كريم سامي"
                  className="w-full text-xs px-3 py-2 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">رقم الهاتف *</label>
                <input
                  type="tel"
                  required
                  minLength={8}
                  maxLength={25}
                  value={courierPhone}
                  onChange={(e) => setCourierPhone(e.target.value)}
                  placeholder="01012345678"
                  dir="ltr"
                  className="w-full text-xs text-right px-3 py-2 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  البريد الإلكتروني (Google) *
                </label>
                <input
                  type="email"
                  required
                  minLength={5}
                  maxLength={160}
                  value={courierEmail}
                  onChange={(e) => setCourierEmail(e.target.value)}
                  placeholder="courier@gmail.com"
                  dir="ltr"
                  className="w-full text-xs text-right px-3 py-2 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  نطاق / منطقة التوصيل
                </label>
                <input
                  type="text"
                  maxLength={120}
                  value={courierZone}
                  onChange={(e) => setCourierZone(e.target.value)}
                  placeholder="مثال: مدينة نصر ومصر الجديدة"
                  className="w-full text-xs px-3 py-2 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
                />
              </div>
            </div>

            {courierError && <p className="text-xs text-rose-700">{courierError}</p>}
            {courierSuccess && <p className="text-xs text-emerald-700">{courierSuccess}</p>}

            <button
              type="submit"
              disabled={addingCourier}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-4 bg-[#13202C] hover:bg-[#C86D24] text-white text-xs font-bold rounded-lg disabled:opacity-50 transition-colors cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              <span>{addingCourier ? 'جاري الإضافة...' : 'إضافة مندوب توصيل جديد'}</span>
            </button>
          </form>

          <div className="mt-4 space-y-2 max-h-72 overflow-y-auto">
            {couriers.length === 0 ? (
              <p className="text-xs text-slate-400 py-4 text-center">
                لم يتم تسجيل مناديب توصيل بعد.
              </p>
            ) : (
              [...couriers]
                .sort((a, b) => {
                  const aPending = a.status === 'pending' ? 0 : 1;
                  const bPending = b.status === 'pending' ? 0 : 1;
                  if (aPending !== bPending) return aPending - bPending;
                  return a.name.localeCompare(b.name, 'ar');
                })
                .map((c) => {
                  const isPending = c.status === 'pending';
                  const isRejected = c.status === 'rejected';
                  const cRating = courierRatingsMap[c.id];
                  return (
                    <div
                      key={c.id}
                      className={`flex flex-wrap items-center justify-between gap-2 p-3 rounded-lg border ${
                        isPending
                          ? 'bg-amber-50/70 border-amber-300'
                          : 'bg-[#F8F9FA] border-slate-200/80'
                      }`}
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-xs font-bold text-[#13202C] truncate">{c.name}</span>
                          {cRating && (
                            <span className="inline-flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-[#9A4E12] border border-amber-200 font-mono-nums font-extrabold">
                              <Star className="w-3 h-3 text-amber-500 fill-amber-400" />
                              <span>{cRating.avg.toFixed(1)}</span>
                              <span className="font-sans opacity-80">({cRating.count} تقييم)</span>
                            </span>
                          )}
                          {isPending && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#C86D24] text-white font-bold">
                              طلب انضمام جديد
                            </span>
                          )}
                          {isRejected && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 font-bold">
                              مرفوض
                            </span>
                          )}
                          {c.vehicleType && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-sky-50 text-sky-800 border border-sky-200 font-semibold">
                              {COURIER_VEHICLE_LABELS[c.vehicleType] || c.vehicleType}
                            </span>
                          )}
                          {c.zone && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-50 text-[#9A4E12] border border-amber-200 font-semibold">
                              {c.zone}
                            </span>
                          )}
                          {!isPending && !isRejected && !c.active && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-200 text-slate-600 font-bold">
                              موقوف
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono-nums truncate" dir="ltr">
                          {c.phone} · {c.email}
                        </div>
                        {c.notes && (
                          <div className="text-[11px] text-slate-600 truncate max-w-xs">
                            {c.notes}
                          </div>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {isPending ? (
                          <>
                            <button
                              type="button"
                              onClick={() => handleReviewCourier(c, true)}
                              className="px-2.5 py-1.5 text-[11px] font-bold rounded-md bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                            >
                              قبول وتفعيل
                            </button>
                            <button
                              type="button"
                              onClick={() => handleReviewCourier(c, false)}
                              className="px-2.5 py-1.5 text-[11px] font-bold rounded-md bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 cursor-pointer"
                            >
                              رفض
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleToggleCourierActive(c)}
                            className={`px-2.5 py-1.5 text-[11px] font-bold rounded-md border cursor-pointer ${
                              c.active
                                ? 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                                : 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                            }`}
                          >
                            {c.active ? 'إيقاف' : 'تفعيل'}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleRemoveCourier(c.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-md hover:bg-rose-100 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>إزالة</span>
                        </button>
                      </div>
                    </div>
                  );
                })
            )}
          </div>
        </div>

        {/* Partner Company HR Representatives Management */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col">
          <div className="flex items-center gap-2.5 mb-4">
            <Building2 className="w-5 h-5 text-[#C86D24]" />
            <div>
              <h2 className="font-display text-base font-bold text-[#13202C]">
                إدارة مسؤولي الـ HR للشركات المتعاقدة ({hrReps.length})
              </h2>
              <p className="text-xs text-slate-500">
                امنح مسؤول الـ HR بوابة مخصصة لشركته فقط لتوثيق موظفيه وتصدير كشف الاستقطاعات
              </p>
            </div>
          </div>

          <form onSubmit={handleAddHrRep} className="space-y-3 pb-4 border-b border-slate-100">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  اسم الشركة المتعاقدة *
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={140}
                  value={hrCompany}
                  onChange={(e) => setHrCompany(e.target.value)}
                  placeholder="مثال: شركة النيل للصناعات"
                  className="w-full text-xs px-3 py-2 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  اسم مسؤول الـ HR *
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={120}
                  value={hrName}
                  onChange={(e) => setHrName(e.target.value)}
                  placeholder="مثال: أ/ سارة علي"
                  className="w-full text-xs px-3 py-2 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  البريد الإلكتروني (Google) *
                </label>
                <input
                  type="email"
                  required
                  minLength={5}
                  maxLength={160}
                  value={hrEmail}
                  onChange={(e) => setHrEmail(e.target.value)}
                  placeholder="hr@company.com"
                  dir="ltr"
                  className="w-full text-xs text-right px-3 py-2 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  رقم الهاتف (اختياري)
                </label>
                <input
                  type="tel"
                  maxLength={25}
                  value={hrPhone}
                  onChange={(e) => setHrPhone(e.target.value)}
                  placeholder="01012345678"
                  dir="ltr"
                  className="w-full text-xs text-right px-3 py-2 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
                />
              </div>
            </div>

            {hrError && <p className="text-xs text-rose-700">{hrError}</p>}
            {hrSuccess && <p className="text-xs text-emerald-700">{hrSuccess}</p>}

            <button
              type="submit"
              disabled={addingHr}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-4 bg-[#13202C] hover:bg-[#C86D24] text-white text-xs font-bold rounded-lg disabled:opacity-50 transition-colors cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              <span>{addingHr ? 'جاري الإضافة...' : 'إضافة مسؤول HR لشركة متعاقدة'}</span>
            </button>
          </form>

          <div className="mt-4 space-y-2 max-h-60 overflow-y-auto">
            {hrReps.length === 0 ? (
              <p className="text-xs text-slate-400 py-4 text-center">
                لم يتم تسجيل مسؤولي HR للشركات بعد.
              </p>
            ) : (
              hrReps.map((hr) => (
                <div
                  key={hr.id}
                  className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-lg bg-[#F8F9FA] border border-slate-200/80"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-[#13202C] truncate">
                        {hr.companyName}
                      </span>
                      <span className="text-[11px] text-slate-600">({hr.name})</span>
                      {!hr.active && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-200 text-slate-600 font-bold">
                          موقوف
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-500 font-mono-nums truncate" dir="ltr">
                      {hr.email}
                      {hr.phone ? ` · ${hr.phone}` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleToggleHrActive(hr)}
                      className={`px-2.5 py-1.5 text-[11px] font-bold rounded-md border cursor-pointer ${
                        hr.active
                          ? 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                          : 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                      }`}
                    >
                      {hr.active ? 'إيقاف' : 'تفعيل'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemoveHrRep(hr.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-md hover:bg-rose-100 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>إزالة</span>
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
      )}

      {/* SECTION: HR PARTNER COMPANIES PAYROLL SETTLEMENT & CREDIT LIMITS */}
      {activeSection === 'companies_payroll' && (
      <div className="space-y-4">
      <div className="flex justify-end">
        <button
          type="button"
          onClick={handleExportHrCompaniesCsv}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#13202C] bg-white border border-slate-200 rounded-lg hover:border-[#C86D24] transition-colors whitespace-nowrap cursor-pointer"
        >
          <FileSpreadsheet className="w-3.5 h-3.5 text-[#C86D24]" />
          <span>تصدير مستحقات الشركات HR (Excel)</span>
        </button>
      </div>
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Building2 className="w-5 h-5 text-[#C86D24] shrink-0" />
            <div>
              <h2 className="font-display text-base font-bold text-[#13202C]">
                مستحقات الشركات (HR) والحد الائتماني الشهري
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                حصر إجمالي خصومات المرتب والأقساط لكل شركة مع ضبط الحد الائتماني الشهري لموظفيها
              </p>
            </div>
          </div>

          {/* Quick Form to Configure Credit Limit for Any Company */}
          <form
            onSubmit={handleAddCompanyLimitForm}
            className="flex flex-wrap items-center gap-2"
          >
            <input
              type="text"
              required
              minLength={2}
              maxLength={140}
              value={limitCompanyInput}
              onChange={(e) => setLimitCompanyInput(e.target.value)}
              placeholder="اسم الشركة..."
              className="text-xs px-3 py-2 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24] w-44"
            />
            <input
              type="number"
              required
              min={500}
              max={500000}
              value={limitAmountInput}
              onChange={(e) => setLimitAmountInput(e.target.value)}
              placeholder="الحد (ج.م)"
              className="font-mono-nums text-xs px-3 py-2 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24] w-28"
            />
            <button
              type="submit"
              disabled={savingLimit}
              className="px-3.5 py-2 bg-[#C86D24] text-white text-xs font-semibold rounded-lg hover:bg-[#AE5D1D] disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
            >
              {savingLimit ? 'جاري...' : 'تعيين حد ائتماني'}
            </button>
          </form>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse min-w-[920px]">
            <thead>
              <tr className="border-b border-slate-200 bg-[#F8F9FA] text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">الشركة</th>
                <th className="py-3 px-3">الطلبات</th>
                <th className="py-3 px-3">عند المرتب</th>
                <th className="py-3 px-3">تقسيط 3 شهور</th>
                <th className="py-3 px-3">دفع إلكتروني (فيزا / إنستا باي)</th>
                <th className="py-3 px-3">المستحق الشهري (HR)</th>
                <th className="py-3 px-4">الحد الائتماني الشهري للموظف</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {analytics.companySummaryRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400">
                    لم تُسجل طلبات لشركات بعد. يمكنك تعيين حد ائتماني مسبق لأي شركة من النموذج أعلاه.
                  </td>
                </tr>
              ) : (
                analytics.companySummaryRows.map((row) => {
                  const draftVal = limitDrafts[row.companyId] ?? String(row.creditLimit);
                  return (
                    <tr key={row.companyId} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-bold text-[#13202C]">{row.companyName}</td>
                      <td className="py-3 px-3 font-mono-nums">{row.orderCount}</td>
                      <td className="py-3 px-3 font-mono-nums text-slate-700">
                        {formatEGP(row.salaryTotal)}
                      </td>
                      <td className="py-3 px-3 font-mono-nums text-slate-700">
                        {formatEGP(row.installmentTotal)}
                      </td>
                      <td className="py-3 px-3 font-mono-nums font-semibold text-indigo-700">
                        {formatEGP(row.electronicTotal)}
                      </td>
                      <td className="py-3 px-3 font-mono-nums font-bold text-[#C86D24]">
                        {formatEGP(row.monthlyDueTotal)}
                      </td>
                      <td className="py-3 px-4">
                        <div className="inline-flex items-center gap-2">
                          <input
                            type="number"
                            min={500}
                            max={500000}
                            value={draftVal}
                            onChange={(e) =>
                              setLimitDrafts((prev) => ({
                                ...prev,
                                [row.companyId]: e.target.value,
                              }))
                            }
                            className="w-24 font-mono-nums px-2.5 py-1.5 bg-[#F8F9FA] border border-slate-200 rounded-md text-xs"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              handleSaveCompanyLimit(row.companyName, Number(draftVal))
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#13202C] text-white text-[11px] font-semibold rounded-md hover:bg-[#C86D24] transition-colors whitespace-nowrap cursor-pointer"
                          >
                            <Check className="w-3 h-3" />
                            <span>{savedLimitCompanyId === row.companyId ? 'تم الحفظ' : 'حفظ الحد'}</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Monthly Company HR Payroll Deductions & Installments Export (Excel / PDF) */}
      <CompanyPayrollExportSection
        orders={orders}
        gameyaSubscriptions={gameyaSubscriptions}
        companyLimits={companyLimits}
        recorderUid={ownerUid}
      />
      </div>
      )}

      {/* SECTION: PROMO CODES & CORPORATE COUPONS GENERATION */}
      {activeSection === 'promos' && (
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Tag className="w-5 h-5 text-[#C86D24] shrink-0" />
            <div>
              <h2 className="font-display text-base font-bold text-[#13202C]">
                توليد وإدارة أكواد الخصم (حصري لصاحب الموقع)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                إنشاء وتوليد كوبونات خصم للموظفين أو لشركة محددة — الصلاحية مقيدة بحساب المالك فقط
              </p>
            </div>
          </div>

          {promoCodes.length === 0 && (
            <button
              type="button"
              disabled={seedingCoupons}
              onClick={handleSeedStarterCoupons}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#13202C] text-white text-xs font-semibold rounded-lg hover:bg-[#1E3142] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{seedingCoupons ? 'جاري التفعيل...' : 'تفعيل الأكواد الافتراضية'}</span>
            </button>
          )}
        </div>

        <form onSubmit={handleAddCoupon} className="p-5 border-b border-slate-100 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                كود الخصم (حروف إنجليزية وأرقام)
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={24}
                  dir="ltr"
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                  placeholder="مثال: SANAD15"
                  className="flex-1 min-w-0 font-mono-nums text-xs text-right uppercase px-3 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
                />
                <button
                  type="button"
                  onClick={handleGenerateRandomCode}
                  title="توليد كود عشوائي تلقائياً"
                  className="inline-flex items-center gap-1 px-2.5 py-2.5 bg-[#F8F9FA] border border-slate-200 text-xs font-semibold text-[#13202C] rounded-lg hover:border-[#C86D24] hover:text-[#C86D24] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>توليد</span>
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">نوع الخصم</label>
              <select
                value={couponType}
                onChange={(e) => setCouponType(e.target.value as 'percent' | 'fixed')}
                className="w-full text-xs px-3 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
              >
                <option value="percent">نسبة مئوية (%)</option>
                <option value="fixed">مبلغ ثابت (ج.م)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {couponType === 'percent' ? 'نسبة الخصم (1 - 50%)' : 'قيمة الخصم (ج.م)'}
              </label>
              <input
                type="number"
                required
                min={1}
                max={couponType === 'percent' ? 50 : 5000}
                value={couponValue}
                onChange={(e) => setCouponValue(e.target.value)}
                className="w-full font-mono-nums text-xs px-3 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                تخصيص لشركة محددة (اختياري)
              </label>
              <input
                type="text"
                maxLength={140}
                value={couponCompany}
                onChange={(e) => setCouponCompany(e.target.value)}
                placeholder="اتركه فارغاً لجميع الشركات"
                className="w-full text-xs px-3 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                الحد الأدنى للطلب (ج.م)
              </label>
              <input
                type="number"
                min={0}
                max={500000}
                value={couponMinOrder}
                onChange={(e) => setCouponMinOrder(e.target.value)}
                className="w-full font-mono-nums text-xs px-3 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                تاريخ الانتهاء
              </label>
              <input
                type="date"
                value={couponExpiresAt}
                onChange={(e) => setCouponExpiresAt(e.target.value)}
                className="w-full font-mono-nums text-xs px-3 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
              />
            </div>
          </div>

          {couponError && <p className="text-xs text-rose-700">{couponError}</p>}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingCoupon}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-[#C86D24] text-white text-xs font-semibold rounded-lg hover:bg-[#AE5D1D] disabled:opacity-50 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{savingCoupon ? 'جاري التوليد...' : 'توليد وتفعيل كود الخصم'}</span>
            </button>
          </div>
        </form>

        <div className="divide-y divide-slate-100">
          {promoCodes.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-400">
              لا توجد أكواد خصم مولّدة حتى الآن. استخدم النموذج أعلاه لتوليد أول كود خصم.
            </div>
          ) : (
            promoCodes.map((coupon) => (
              <div
                key={coupon.id}
                className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono-nums text-sm font-extrabold text-[#13202C] tracking-wide">
                      {coupon.code}
                    </span>
                    <span className="text-xs font-bold text-[#C86D24]">
                      {coupon.discountType === 'percent'
                        ? `خصم ${coupon.discountValue}%`
                        : `خصم ${formatEGP(coupon.discountValue)}`}
                    </span>
                    <span className="text-slate-300">·</span>
                    <span
                      className={`text-[11px] font-semibold ${
                        coupon.active ? 'text-emerald-700' : 'text-slate-400'
                      }`}
                    >
                      {coupon.active ? 'نشط' : 'متوقف'}
                    </span>
                  </div>
                  <div className="text-xs text-slate-500 flex flex-wrap items-center gap-2">
                    <span>
                      الشركة: {coupon.companyRestriction ? coupon.companyRestriction : 'جميع الشركات'}
                    </span>
                    <span>·</span>
                    <span className="font-mono-nums">
                      الحد الأدنى: {formatEGP(coupon.minOrderAmount)}
                    </span>
                    {coupon.expiresAt && (
                      <>
                        <span>·</span>
                        <span className="font-mono-nums">ينتهي في: {coupon.expiresAt}</span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleCopyCouponCode(coupon.code)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#13202C] bg-[#F8F9FA] border border-slate-200 rounded-lg hover:border-[#C86D24] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Copy className="w-3.5 h-3.5 text-slate-500" />
                    <span>{copiedCode === coupon.code ? 'تم النسخ' : 'نسخ'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleCouponActive(coupon)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                      coupon.active
                        ? 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                        : 'bg-[#13202C] text-white border-[#13202C]'
                    }`}
                  >
                    {coupon.active ? 'إيقاف مؤقت' : 'تفعيل'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteCoupon(coupon.id)}
                    aria-label="حذف الكوبون"
                    className="p-2 text-slate-400 hover:text-rose-600 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
      )}

      {/* SECTION: PARTNER MERCHANTS & RESTAURANTS SETTLEMENTS (Owner Only) */}
      {isFinancialOwner && activeSection === 'merchants_settlements' && (
      <div className="space-y-4">
      <MerchantSettlementsSection
        orders={orders}
        merchants={merchants}
        products={catalogProducts}
      />
      {/* Merchant Sales & Monthly Settlements Report */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <Store className="w-5 h-5 text-[#C86D24] mt-0.5 shrink-0" />
            <div>
              <h2 className="font-display text-base font-bold text-[#13202C]">
                تقرير مبيعات ومستحقات التجار (التسوية الشهرية)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                متابعة مبيعات كل محل شريك واحتساب المستحقات الجاهزة للصرف عن الطلبات المُسلّمة وتصدير كشوف التسوية
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={merchantSettlements.rows.length === 0}
            onClick={handleExportAllMerchantsCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#13202C] text-white text-xs font-semibold rounded-lg hover:bg-[#1E3142] disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-[#F59E0B]" />
            <span>تصدير تسوية جميع التجار (Excel)</span>
          </button>
        </div>

        {/* Summary Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-slate-200 border-b border-slate-200">
          <div className="bg-[#F8F9FA] p-4">
            <div className="text-[11px] font-semibold text-slate-500">التجار المعتمدون</div>
            <div className="font-mono-nums text-xl font-bold text-[#13202C] mt-1">
              {merchantSettlements.approvedCount}
            </div>
          </div>
          <div className="bg-[#F8F9FA] p-4">
            <div className="text-[11px] font-semibold text-slate-500">إجمالي منتجات التجار</div>
            <div className="font-mono-nums text-xl font-bold text-[#13202C] mt-1">
              {merchantSettlements.totalMerchantProducts}
            </div>
          </div>
          <div className="bg-[#F8F9FA] p-4">
            <div className="text-[11px] font-semibold text-slate-500">إجمالي مبيعات التجار (أساسي)</div>
            <div className="font-mono-nums text-xl font-bold text-[#C86D24] mt-1">
              {formatEGP(merchantSettlements.totalAllBasePayable)}
            </div>
          </div>
          <div className="bg-[#F8F9FA] p-4">
            <div className="text-[11px] font-semibold text-slate-500">مستحق جاهز للتسوية (مُسلّم)</div>
            <div className="font-mono-nums text-xl font-bold text-emerald-700 mt-1">
              {formatEGP(merchantSettlements.totalAllDeliveredPayable)}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse min-w-[820px]">
            <thead>
              <tr className="border-b border-slate-200 bg-[#F8F9FA] text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">المحل والتاجر</th>
                <th className="py-3 px-3">حالة الكتالوج</th>
                <th className="py-3 px-3">المنتجات</th>
                <th className="py-3 px-3">الطلبات / الوحدات</th>
                <th className="py-3 px-3">إجمالي المبيعات</th>
                <th className="py-3 px-3">قيد التنفيذ</th>
                <th className="py-3 px-3">مستحق التسوية (مُسلّم)</th>
                <th className="py-3 px-4 text-left">كشف التسوية</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {merchantSettlements.rows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-400">
                    لا يوجد تجار معتمدون أو مبيعات تجار مسجلة بعد. يمكنك إضافة التجار من صفحة «انضم كتاجر».
                  </td>
                </tr>
              ) : (
                merchantSettlements.rows.map((row) => (
                  <tr key={row.merchantId} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <div className="font-bold text-[#13202C]">{row.shopName}</div>
                      <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-1.5 mt-0.5">
                        <span>{row.ownerName}</span>
                        <span>·</span>
                        <span className="font-mono-nums" dir="ltr">
                          {row.phone}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className={`inline-block text-[11px] font-semibold px-2 py-0.5 rounded border ${
                          row.catalogSubmitted
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : 'bg-amber-50 text-amber-800 border-amber-200'
                        }`}
                      >
                        {row.catalogSubmitted ? 'مُسلّم للمشرفين' : 'مفتوح للتاجر'}
                      </span>
                    </td>
                    <td className="py-3 px-3 font-mono-nums font-semibold text-[#13202C]">
                      {row.productCount}
                    </td>
                    <td className="py-3 px-3 font-mono-nums text-slate-600">
                      {row.orderIds.size} طلب · {row.unitsSold} وحدة
                    </td>
                    <td className="py-3 px-3 font-mono-nums font-semibold text-[#13202C]">
                      {formatEGP(row.totalBasePayable)}
                    </td>
                    <td className="py-3 px-3 font-mono-nums text-amber-700">
                      {formatEGP(row.pendingPayable)}
                    </td>
                    <td className="py-3 px-3 font-mono-nums font-bold text-emerald-700">
                      {formatEGP(row.deliveredPayable)}
                    </td>
                    <td className="py-3 px-4 text-left">
                      <button
                        type="button"
                        disabled={row.lineItems.length === 0}
                        onClick={() => handleExportSingleMerchantCsv(row)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-[#13202C] bg-[#F8F9FA] border border-slate-200 rounded-md hover:border-[#C86D24] disabled:opacity-40 transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5 text-[#C86D24]" />
                        <span>كشف المحل</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
      </div>
      )}

      {/* SECTION: DETAILED FINANCIAL TRANSACTIONS LEDGER (Owner Only) */}
      {isFinancialOwner && activeSection === 'transactions' && (
      <div className="space-y-4">
        <SupervisorPaymentAccountsBar
          reviewerLabel={userDisplayName || userEmail || 'المالك'}
          canEdit={true}
        />
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-bold text-[#13202C]">سجل الحركات المالية التفصيلي</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              تفاصيل كل طلب مع التكلفة ومصاريف الشحن وصافي الربح ومعاينة الفاتورة
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span className="font-mono-nums text-xs text-slate-500">
              إجمالي السجلات: {orders.length}
            </span>
            <button
              type="button"
              onClick={handleExportTransactionsCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#13202C] rounded-lg hover:bg-[#1E3142] transition-colors whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>تصدير Excel</span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse min-w-[880px]">
            <thead>
              <tr className="border-b border-slate-200 bg-[#F8F9FA] text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">رقم الحركة</th>
                <th className="py-3 px-3">العميل والشركة</th>
                <th className="py-3 px-3">المنتجات</th>
                <th className="py-3 px-3">طريقة السداد</th>
                <th className="py-3 px-3">إجمالي البيع</th>
                <th className="py-3 px-3">التكلفة</th>
                <th className="py-3 px-3">الشحن</th>
                <th className="py-3 px-3">صافي الربح</th>
                <th className="py-3 px-3">الحالة</th>
                <th className="py-3 px-4 text-left">فاتورة</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {analytics.orderFinancialRows.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-10 text-center text-slate-400">
                    لا توجد حركات مبيعات مسجلة حتى الآن. بمجرد إتمام أول طلب سيظهر التحليل المالي هنا
                    تلقائياً.
                  </td>
                </tr>
              ) : (
                analytics.orderFinancialRows.map(({ order, orderWholesale, orderNetProfit }) => {
                  const meta = ORDER_STATUS_META[order.status];
                  return (
                    <tr key={order.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <div className="font-mono-nums font-bold text-[#13202C]">
                          {order.orderNumber}
                        </div>
                        {order.promoCode && (
                          <div className="text-[10px] font-semibold text-emerald-700">
                            كوبون: {order.promoCode}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-semibold text-[#13202C]">{order.customerName}</div>
                        <div className="text-[11px] text-slate-500">{order.companyName}</div>
                      </td>
                      <td className="py-3 px-3 font-mono-nums">{order.totalUnits}</td>
                      <td className="py-3 px-3 text-slate-600">
                        {PAYMENT_METHOD_LABELS[order.paymentMethod].label}
                      </td>
                      <td className="py-3 px-3 font-mono-nums font-semibold text-[#13202C]">
                        {formatEGP(order.finalTotal)}
                      </td>
                      <td className="py-3 px-3 font-mono-nums text-slate-600">
                        {formatEGP(orderWholesale)}
                      </td>
                      <td className="py-3 px-3 font-mono-nums text-[#C86D24]">
                        {formatEGP(order.shippingTotal)}
                      </td>
                      <td className="py-3 px-3 font-mono-nums font-bold text-emerald-700">
                        {order.status === 'cancelled' ? '0 ج.م' : formatEGP(orderNetProfit)}
                      </td>
                      <td className="py-3 px-3">
                        <span
                          className={`inline-block text-[11px] font-semibold px-2 py-0.5 rounded border ${meta.bgClass} ${meta.textClass}`}
                        >
                          {meta.label}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-left">
                        <div className="inline-flex items-center gap-1.5">
                          <a
                            href={buildWhatsAppUrl(
                              order.phone,
                              buildOrderStatusWhatsAppMessage(order)
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="إرسال تحديث حالة الطلب عبر واتساب"
                            className="inline-flex items-center gap-1 px-2 py-1.5 text-[11px] font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-md transition-colors whitespace-nowrap"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span>واتساب</span>
                          </a>
                          <button
                            type="button"
                            onClick={() => setInvoiceOrder(order)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-[#13202C] bg-[#F8F9FA] border border-slate-200 rounded-md hover:border-[#C86D24] transition-colors whitespace-nowrap cursor-pointer"
                          >
                            <FileText className="w-3.5 h-3.5 text-[#C86D24]" />
                            <span>فاتورة</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        </div>
      </div>
      )}

      {/* SECTION: ALL-SERVICES APP PROFITS REPORTS (Owner Only — Tabbed to Prevent Endless Scroll) */}
      {isFinancialOwner && activeSection === 'service_profits' && (
      <div className="space-y-4">
        {/* Clean Segmented Service Switcher */}
        <div className="bg-white border border-slate-200 rounded-xl p-2 flex flex-nowrap items-center gap-1.5 overflow-x-auto">
          {(
            [
              { id: 'all', label: 'الملخص الموحّد' },
              { id: 'errands', label: 'وصلي طلب (10%)' },
              { id: 'intercity', label: 'كار محافظات (10%)' },
              { id: 'roadside', label: 'إنقاذ طريق (10%)' },
              { id: 'craftsman', label: 'صنايعي (10%)' },
              { id: 'water_tankers', label: 'عربيات المياه (8%)' },
              { id: 'car_sales', label: 'بيع عربيتك (عمولة)' },
            ] as Array<{ id: ServiceProfitReportTab; label: string }>
          ).map((tab) => {
            const active = serviceProfitTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setServiceProfitTab(tab.id)}
                className={`px-3.5 py-2 text-xs font-bold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#13202C] text-white'
                    : 'text-slate-600 hover:text-[#13202C] hover:bg-slate-100'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

      {/* Unified All-Services App Profits Overview (Store 5% + Water 8% + Car Sales + All 10% Services) */}
      {serviceProfitTab === 'all' && (
      <div className="bg-gradient-to-l from-[#13202C] via-[#1B2D3E] to-[#13202C] text-white rounded-2xl p-5 sm:p-6 border border-slate-800 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-extrabold text-emerald-300">
              ملخص صافي أرباح التطبيق الموحّد (جميع الخدمات السبع في رقم واحد)
            </div>
            <div className="font-mono-nums text-3xl font-black text-white mt-1 tabular-nums">
              {formatEGP(unifiedAllServicesProfit.total)}
            </div>
          </div>
          {onOpenAppProfits && (
            <button
              type="button"
              onClick={onOpenAppProfits}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-xs font-extrabold transition cursor-pointer shrink-0"
            >
              <Coins className="w-4 h-4" />
              <span>فتح الرسم البياني المقارن والتفاصيل الشهرية ←</span>
            </button>
          )}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 text-xs">
          <div className="rounded-xl bg-white/10 border border-white/10 p-3">
            <div className="text-[11px] text-slate-300">المتجر (5%)</div>
            <div className="font-mono-nums text-sm font-extrabold text-emerald-300 mt-0.5 tabular-nums">
              {formatEGP(unifiedAllServicesProfit.storeMerchant5Pct)}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setServiceProfitTab('errands')}
            className="text-right rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 p-3 transition-colors cursor-pointer"
          >
            <div className="text-[11px] text-slate-300">وصلي طلب (10%)</div>
            <div className="font-mono-nums text-sm font-extrabold text-amber-300 mt-0.5 tabular-nums">
              {formatEGP(unifiedAllServicesProfit.errands10Pct)}
            </div>
          </button>
          <button
            type="button"
            onClick={() => setServiceProfitTab('intercity')}
            className="text-right rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 p-3 transition-colors cursor-pointer"
          >
            <div className="text-[11px] text-slate-300">سند كار محافظات (10%)</div>
            <div className="font-mono-nums text-sm font-extrabold text-sky-300 mt-0.5 tabular-nums">
              {formatEGP(unifiedAllServicesProfit.intercity10Pct)}
            </div>
          </button>
          <button
            type="button"
            onClick={() => setServiceProfitTab('roadside')}
            className="text-right rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 p-3 transition-colors cursor-pointer"
          >
            <div className="text-[11px] text-slate-300">إنقاذ طريق (10%)</div>
            <div className="font-mono-nums text-sm font-extrabold text-orange-300 mt-0.5 tabular-nums">
              {formatEGP(unifiedAllServicesProfit.roadside10Pct)}
            </div>
          </button>
          <button
            type="button"
            onClick={() => setServiceProfitTab('craftsman')}
            className="text-right rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 p-3 transition-colors cursor-pointer"
          >
            <div className="text-[11px] text-slate-300">سند صنايعي (10%)</div>
            <div className="font-mono-nums text-sm font-extrabold text-teal-300 mt-0.5 tabular-nums">
              {formatEGP(unifiedAllServicesProfit.craftsman10Pct)}
            </div>
          </button>
          <button
            type="button"
            onClick={() => setServiceProfitTab('water_tankers')}
            className="text-right rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 p-3 transition-colors cursor-pointer"
          >
            <div className="text-[11px] text-slate-300">عربيات المياه (8%)</div>
            <div className="font-mono-nums text-sm font-extrabold text-cyan-300 mt-0.5 tabular-nums">
              {formatEGP(unifiedAllServicesProfit.waterTankers8Pct)}
            </div>
          </button>
          <button
            type="button"
            onClick={() => setServiceProfitTab('car_sales')}
            className="text-right rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 p-3 col-span-2 transition-colors cursor-pointer"
          >
            <div className="text-[11px] text-slate-300">عمولات بيع عربيتك (3,000 / 5,000 ج.م)</div>
            <div className="font-mono-nums text-sm font-extrabold text-violet-300 mt-0.5 tabular-nums">
              {formatEGP(unifiedAllServicesProfit.carSalesCommission)}
            </div>
          </button>
        </div>
      </div>
      )}

      {/* Dedicated Owner Financial Report: Sanad Wassali Talab (10% Automatic App Service Fee) */}
      {serviceProfitTab === 'errands' && (
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-orange-50 border border-orange-200 text-[#C86D24] flex items-center justify-center shrink-0">
              <Bike className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-[#13202C]">
                تقرير رسوم خدمة «سند وصلي طلب» ({ERRAND_APP_SERVICE_FEE_PERCENT}% أوتوماتيك للتطبيق)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                رصد حصري لصاحب الموقع لجميع رسوم الخدمة التلقائية (10%) المضافة على أسعار توصيل «سند وصلي طلب» وغير المرئية للعميل
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleExportErrandsCsv}
            disabled={errandDeliveries.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#13202C] hover:bg-[#C86D24] text-white text-xs font-semibold rounded-lg transition-colors disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>تصدير تقرير 10% (CSV)</span>
          </button>
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 p-4 bg-[#F8F9FA] border-b border-slate-200">
          <div className="bg-white border border-slate-200 rounded-xl p-3.5">
            <div className="text-[11px] font-semibold text-slate-500">إجمالي طلبات وصلي طلب</div>
            <div className="font-mono-nums text-xl font-extrabold text-[#13202C] mt-1">
              {errandsReport.totalCount}
            </div>
            <div className="text-[11px] text-slate-500">
              تم تسليم {errandsReport.deliveredCount} طلب
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-3.5">
            <div className="text-[11px] font-semibold text-slate-500">إجمالي أسعار التوصيل الأساسية</div>
            <div className="font-mono-nums text-xl font-extrabold text-[#13202C] mt-1">
              {formatEGP(errandsReport.totalBaseFees)}
            </div>
            <div className="text-[11px] text-slate-500">أجور المناديب قبل رسوم التطبيق</div>
          </div>

          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3.5">
            <div className="text-[11px] font-bold text-emerald-800">
              إجمالي رسوم خدمة التطبيق (10%)
            </div>
            <div className="font-mono-nums text-xl font-extrabold text-emerald-700 mt-1">
              {formatEGP(errandsReport.totalAppFee10)}
            </div>
            <div className="text-[11px] text-emerald-800 font-semibold">
              مُحقّق (مُسلّم): {formatEGP(errandsReport.deliveredAppFee10)}
            </div>
          </div>

          <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-3.5">
            <div className="text-[11px] font-bold text-[#9A4E12]">
              إجمالي المدفوع من العملاء
            </div>
            <div className="font-mono-nums text-xl font-extrabold text-[#C86D24] mt-1">
              {formatEGP(errandsReport.totalCustomerFees)}
            </div>
            <div className="text-[11px] text-slate-600">سعر التوصيل + 10% مدمجة</div>
          </div>
        </div>

        {/* Itemized Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse min-w-[820px]">
            <thead>
              <tr className="border-b border-slate-200 bg-white text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">رقم الطلب</th>
                <th className="py-3 px-3">العميل / المستلم</th>
                <th className="py-3 px-3">المندوب</th>
                <th className="py-3 px-3">سعر التوصيل</th>
                <th className="py-3 px-3">رسوم التطبيق 10%</th>
                <th className="py-3 px-3">الإجمالي للعميل</th>
                <th className="py-3 px-4">الحالة</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {errandDeliveries.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400">
                    لا توجد طلبات مسجلة في خدمة «سند وصلي طلب» حتى الآن.
                  </td>
                </tr>
              ) : (
                errandDeliveries.slice(0, 50).map((e) => {
                  const stMeta = ERRAND_STATUS_META[e.status] || ERRAND_STATUS_META.pending_review;
                  return (
                    <tr key={e.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono-nums font-bold text-[#13202C]">
                        {e.errandNumber}
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-semibold text-[#13202C]">{e.customerName}</div>
                        <div className="text-[11px] text-slate-500">
                          إلى: {e.recipientName} — {e.recipientAddress.slice(0, 45)}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-slate-700 font-medium">
                        {e.assignedCourierName || 'بانتظار التعيين'}
                      </td>
                      <td className="py-3 px-3 font-mono-nums text-slate-700">
                        {formatEGP(e.deliveryFeeBase)}
                      </td>
                      <td className="py-3 px-3 font-mono-nums font-extrabold text-emerald-700">
                        {e.status === 'cancelled' ? '0 ج.م' : `+ ${formatEGP(e.appServiceFeeAmount)}`}
                      </td>
                      <td className="py-3 px-3 font-mono-nums font-bold text-[#C86D24]">
                        {formatEGP(e.finalCustomerFee)}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-block text-[11px] font-semibold px-2 py-0.5 rounded border ${stMeta.bgClass} ${stMeta.textClass}`}
                        >
                          {stMeta.label}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
      )}

      {/* Dedicated Owner Financial Report: Sanad Car Inter-Governorate (Hidden 10% Customer App Fee) */}
      {serviceProfitTab === 'intercity' && (
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-sky-50 border border-sky-200 text-sky-800 flex items-center justify-center shrink-0">
              <Compass className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-[#13202C]">
                تقرير رسوم «سند كار — توصيل المحافظات» ({INTERCITY_APP_FEE_PERCENT}% مخفية على العميل)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                رصد حصري لصاحب الموقع لنسبة الـ 10% المخفية المضافة على العميل (بدون أي خصم من صاحب السيارة)
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleExportIntercityCsv}
            disabled={carIntercityRequests.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#13202C] hover:bg-sky-700 text-white text-xs font-semibold rounded-lg transition-colors disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>تصدير تقرير المحافظات (CSV)</span>
          </button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 p-4 bg-[#F8F9FA] border-b border-slate-200">
          <div className="bg-white border border-slate-200 rounded-xl p-3.5">
            <div className="text-[11px] font-semibold text-slate-500">إجمالي طلبات المحافظات</div>
            <div className="font-mono-nums text-xl font-extrabold text-[#13202C] mt-1">
              {intercityReport.totalCount}
            </div>
            <div className="text-[11px] text-slate-500">
              مؤكد / مكتمل: {intercityReport.confirmedOrDoneCount}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-3.5">
            <div className="text-[11px] font-semibold text-slate-500">صافي أجور أصحاب السيارات</div>
            <div className="font-mono-nums text-xl font-extrabold text-[#13202C] mt-1">
              {formatEGP(intercityReport.totalDriverNet)}
            </div>
            <div className="text-[11px] text-slate-500">100% لأصحاب السيارات بدون خصم</div>
          </div>

          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3.5">
            <div className="text-[11px] font-bold text-emerald-800">
              أرباح التطبيق المخفية (10%)
            </div>
            <div className="font-mono-nums text-xl font-extrabold text-emerald-700 mt-1">
              {formatEGP(intercityReport.totalAppFee10)}
            </div>
            <div className="text-[11px] text-emerald-800 font-semibold">
              شامل التسعيرات المعلّقة: {formatEGP(intercityReport.allQuotedAppFee10)}
            </div>
          </div>

          <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-3.5">
            <div className="text-[11px] font-bold text-[#9A4E12]">إجمالي المدفوع من العملاء</div>
            <div className="font-mono-nums text-xl font-extrabold text-[#C86D24] mt-1">
              {formatEGP(intercityReport.totalCustomerPaid)}
            </div>
            <div className="text-[11px] text-slate-600">سعر السيارة + 10% مدمجة</div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse min-w-[820px]">
            <thead>
              <tr className="border-b border-slate-200 bg-white text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">رقم الطلب</th>
                <th className="py-3 px-3">العميل / المحافظة</th>
                <th className="py-3 px-3">التاريخ والوقت</th>
                <th className="py-3 px-3">صافي صاحب السيارة</th>
                <th className="py-3 px-3">رسوم التطبيق 10%</th>
                <th className="py-3 px-3">الإجمالي للعميل</th>
                <th className="py-3 px-4">الحالة</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {carIntercityRequests.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400">
                    لا توجد طلبات توصيل إلى المحافظات في «سند كار» حتى الآن.
                  </td>
                </tr>
              ) : (
                carIntercityRequests.slice(0, 50).map((r) => {
                  const stMeta = CAR_INTERCITY_STATUS_META[r.status] || CAR_INTERCITY_STATUS_META.pending_quote;
                  return (
                    <tr key={r.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono-nums font-bold text-[#13202C]">
                        {r.requestNumber}
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-semibold text-[#13202C]">{r.customerName}</div>
                        <div className="text-[11px] text-slate-500">
                          إلى: {r.destinationGovernorate}
                        </div>
                      </td>
                      <td className="py-3 px-3 font-mono-nums text-slate-700">
                        {r.travelDate} • {r.travelTime}
                      </td>
                      <td className="py-3 px-3 font-mono-nums text-slate-700">
                        {formatEGP(r.driverNetPriceEgp)}
                      </td>
                      <td className="py-3 px-3 font-mono-nums font-extrabold text-emerald-700">
                        {r.status === 'cancelled' ? '0 ج.م' : `+ ${formatEGP(r.appFeeAmountEgp)}`}
                      </td>
                      <td className="py-3 px-3 font-mono-nums font-bold text-[#C86D24]">
                        {formatEGP(r.customerTotalEgp)}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-block text-[11px] font-semibold px-2 py-0.5 rounded border ${stMeta.bgClass} ${stMeta.textClass}`}
                        >
                          {stMeta.label}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
      )}

      {/* Sanad Roadside Assistance Hidden 10% App Fee Report (Owner Exclusive) */}
      {serviceProfitTab === 'roadside' && (
      <div className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#C86D24] text-white flex items-center justify-center shrink-0">
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-[#13202C]">
                تقرير رسوم «سند إنقاذ طريق» ({ROADSIDE_APP_FEE_PERCENT}% مخفية على العميل)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                رصد حصري لصاحب الموقع لنسبة الـ 10% المخفية المضافة على العميل (100% لصاحب الونش/الفني بدون خصم)
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleExportRoadsideCsv}
            disabled={roadsideRequests.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#13202C] hover:bg-[#C86D24] text-white text-xs font-semibold rounded-lg transition-colors disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>تصدير تقرير إنقاذ الطريق (CSV)</span>
          </button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 p-4 bg-[#F8F9FA] border-b border-slate-200">
          <div className="bg-white border border-slate-200 rounded-xl p-3.5">
            <div className="text-[11px] font-semibold text-slate-500">إجمالي بلاغات إنقاذ الطريق</div>
            <div className="font-mono-nums text-xl font-extrabold text-[#13202C] mt-1">
              {roadsideReport.totalCount}
            </div>
            <div className="text-[11px] text-slate-500">
              موجّه / مكتمل: {roadsideReport.dispatchedOrDoneCount}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-3.5">
            <div className="text-[11px] font-semibold text-slate-500">صافي مستحقات الأوناش والفنيين</div>
            <div className="font-mono-nums text-xl font-extrabold text-[#13202C] mt-1">
              {formatEGP(roadsideReport.totalProviderNet)}
            </div>
            <div className="text-[11px] text-slate-500">100% للوحدات بدون خصم</div>
          </div>

          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3.5">
            <div className="text-[11px] font-bold text-emerald-800">
              أرباح التطبيق المخفية (10%)
            </div>
            <div className="font-mono-nums text-xl font-extrabold text-emerald-700 mt-1">
              {formatEGP(roadsideReport.totalAppFee10)}
            </div>
            <div className="text-[11px] text-emerald-800 font-semibold">
              شامل التسعيرات المعلّقة: {formatEGP(roadsideReport.allQuotedAppFee10)}
            </div>
          </div>

          <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-3.5">
            <div className="text-[11px] font-bold text-[#9A4E12]">إجمالي المدفوع من العملاء</div>
            <div className="font-mono-nums text-xl font-extrabold text-[#C86D24] mt-1">
              {formatEGP(roadsideReport.totalCustomerPaid)}
            </div>
            <div className="text-[11px] text-slate-600">سعر الوحدة + 10% مدمجة</div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse min-w-[820px]">
            <thead>
              <tr className="border-b border-slate-200 bg-white text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">رقم البلاغ</th>
                <th className="py-3 px-3">العميل / الخدمة</th>
                <th className="py-3 px-3">الطريق / الوحدة</th>
                <th className="py-3 px-3">صافي الونش/الفني</th>
                <th className="py-3 px-3">رسوم التطبيق 10%</th>
                <th className="py-3 px-3">الإجمالي للعميل</th>
                <th className="py-3 px-4">الحالة</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {roadsideRequests.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400">
                    لا توجد بلاغات في «سند إنقاذ طريق» حتى الآن.
                  </td>
                </tr>
              ) : (
                roadsideRequests.slice(0, 50).map((r) => {
                  const stMeta = ROADSIDE_STATUS_META[r.status] || ROADSIDE_STATUS_META.pending_dispatch;
                  return (
                    <tr key={r.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono-nums font-bold text-[#13202C]">
                        {r.requestNumber}
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-semibold text-[#13202C]">{r.customerName}</div>
                        <div className="text-[11px] text-slate-500">
                          {ROADSIDE_SERVICE_META[r.serviceType]?.shortLabel}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="text-slate-700 truncate max-w-[180px]">{r.corridorLabel}</div>
                        <div className="text-[11px] text-slate-500">
                          {r.assignedProviderName || 'بانتظار التعيين'}
                        </div>
                      </td>
                      <td className="py-3 px-3 font-mono-nums text-slate-700">
                        {formatEGP(r.providerNetPriceEgp)}
                      </td>
                      <td className="py-3 px-3 font-mono-nums font-extrabold text-emerald-700">
                        {r.status === 'cancelled' ? '0 ج.م' : `+ ${formatEGP(r.appFeeAmountEgp)}`}
                      </td>
                      <td className="py-3 px-3 font-mono-nums font-bold text-[#C86D24]">
                        {formatEGP(r.customerTotalEgp)}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-block text-[11px] font-semibold px-2 py-0.5 rounded border ${stMeta.bgClass} ${stMeta.textClass}`}
                        >
                          {stMeta.label}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
      )}

      {/* Sanad Craftsman Hidden 10% App Commission Report (Owner Exclusive) */}
      {serviceProfitTab === 'craftsman' && (
      <div className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-700 text-white flex items-center justify-center shrink-0">
              <Wrench className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-[#13202C]">
                تقرير أرباح «سند صنايعي» ({CRAFTSMAN_APP_FEE_PERCENT}% مخفية على العميل)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                رصد حصري لصاحب الموقع لعمولة الـ 10% المخفية المضافة على العميل (100% للصنايعي بدون خصم)
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleExportCraftsmanCsv}
            disabled={craftsmanRequests.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#13202C] hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg transition-colors disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>تصدير تقرير سند صنايعي (CSV)</span>
          </button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 p-4 bg-[#F8F9FA] border-b border-slate-200">
          <div className="bg-white border border-slate-200 rounded-xl p-3.5">
            <div className="text-[11px] font-semibold text-slate-500">إجمالي طلبات الصيانة</div>
            <div className="font-mono-nums text-xl font-extrabold text-[#13202C] mt-1">
              {craftsmanReport.totalCount}
            </div>
            <div className="text-[11px] text-slate-500">
              مكلّف / مكتمل: {craftsmanReport.assignedOrDoneCount}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-3.5">
            <div className="text-[11px] font-semibold text-slate-500">صافي مستحقات الصنايعية</div>
            <div className="font-mono-nums text-xl font-extrabold text-[#13202C] mt-1">
              {formatEGP(craftsmanReport.totalCraftsmanNet)}
            </div>
            <div className="text-[11px] text-slate-500">100% للصنايعية بدون خصم</div>
          </div>

          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3.5">
            <div className="text-[11px] font-bold text-emerald-800">
              عمولة التطبيق المخفية (10%)
            </div>
            <div className="font-mono-nums text-xl font-extrabold text-emerald-700 mt-1">
              {formatEGP(craftsmanReport.totalAppFee10)}
            </div>
            <div className="text-[11px] text-emerald-800 font-semibold">
              شامل التسعيرات المعلّقة: {formatEGP(craftsmanReport.allQuotedAppFee10)}
            </div>
          </div>

          <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-3.5">
            <div className="text-[11px] font-bold text-[#9A4E12]">إجمالي المدفوع من العملاء</div>
            <div className="font-mono-nums text-xl font-extrabold text-[#C86D24] mt-1">
              {formatEGP(craftsmanReport.totalCustomerPaid)}
            </div>
            <div className="text-[11px] text-slate-600">أجر الصنايعي + 10% مدمجة</div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse min-w-[820px]">
            <thead>
              <tr className="border-b border-slate-200 bg-white text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">رقم الطلب</th>
                <th className="py-3 px-3">العميل / التخصص</th>
                <th className="py-3 px-3">المنطقة / الصنايعي</th>
                <th className="py-3 px-3">صافي الصنايعي</th>
                <th className="py-3 px-3">عمولة التطبيق 10%</th>
                <th className="py-3 px-3">الإجمالي للعميل</th>
                <th className="py-3 px-4">الحالة</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {craftsmanRequests.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400">
                    لا توجد طلبات في «سند صنايعي» حتى الآن.
                  </td>
                </tr>
              ) : (
                craftsmanRequests.slice(0, 50).map((r) => {
                  const stMeta = CRAFTSMAN_STATUS_META[r.status] || CRAFTSMAN_STATUS_META.pending_review;
                  return (
                    <tr key={r.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono-nums font-bold text-[#13202C]">
                        {r.requestNumber}
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-semibold text-[#13202C]">{r.customerName}</div>
                        <div className="text-[11px] text-slate-500">
                          {CRAFTSMAN_TRADE_META[r.trade]?.shortLabel}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="text-slate-700 truncate max-w-[180px]">{r.areaLabel}</div>
                        <div className="text-[11px] text-slate-500">
                          {r.assignedCraftsmanName || 'بانتظار التعيين'}
                        </div>
                      </td>
                      <td className="py-3 px-3 font-mono-nums text-slate-700">
                        {formatEGP(r.craftsmanNetPriceEgp)}
                      </td>
                      <td className="py-3 px-3 font-mono-nums font-extrabold text-emerald-700">
                        {r.status === 'cancelled' ? '0 ج.م' : `+ ${formatEGP(r.appFeeAmountEgp)}`}
                      </td>
                      <td className="py-3 px-3 font-mono-nums font-bold text-[#C86D24]">
                        {formatEGP(r.customerTotalEgp)}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-block text-[11px] font-semibold px-2 py-0.5 rounded border ${stMeta.bgClass} ${stMeta.textClass}`}
                        >
                          {stMeta.label}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
      )}

      {/* Sanad Water Tankers 8% Commission Report (Owner Exclusive) */}
      {serviceProfitTab === 'water_tankers' && (
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-cyan-700 text-white flex items-center justify-center shrink-0">
              <Droplets className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-[#13202C]">
                تقرير أرباح «سند عربيات المياه» (عمولة 8% للتطبيق · 92% للسائق)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                رصد حصري لصاحب الموقع لجميع طلبات توصيل عربيات المياه المسعّرة والمكتملة وعمولة التطبيق منها
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleExportWaterTankersCsv}
            disabled={waterTankerRequests.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#13202C] hover:bg-cyan-700 text-white text-xs font-semibold rounded-lg transition-colors disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>تصدير تقرير عربيات المياه (CSV)</span>
          </button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 p-4 bg-[#F8F9FA] border-b border-slate-200">
          <div className="bg-white border border-slate-200 rounded-xl p-3.5">
            <div className="text-[11px] font-semibold text-slate-500">إجمالي طلبات المياه</div>
            <div className="font-mono-nums text-xl font-extrabold text-[#13202C] mt-1 tabular-nums">
              {waterTankerReport.totalCount}
            </div>
            <div className="text-[11px] text-slate-500">
              مقبول/مكتمل: {waterTankerReport.acceptedOrDoneCount} ({waterTankerReport.completedCount} مكتمل)
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-3.5">
            <div className="text-[11px] font-semibold text-slate-500">صافي مستحقات السائقين (92%)</div>
            <div className="font-mono-nums text-xl font-extrabold text-[#13202C] mt-1 tabular-nums">
              {formatEGP(waterTankerReport.totalDriverNet)}
            </div>
            <div className="text-[11px] text-slate-500">لأصحاب عربيات المياه</div>
          </div>

          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3.5">
            <div className="text-[11px] font-bold text-emerald-800">عمولة التطبيق (8%)</div>
            <div className="font-mono-nums text-xl font-extrabold text-emerald-700 mt-1 tabular-nums">
              {formatEGP(waterTankerReport.totalAppFee8)}
            </div>
            <div className="text-[11px] text-emerald-800 font-semibold">
              مكتمل فعلياً: {formatEGP(waterTankerReport.completedAppFee8)}
            </div>
          </div>

          <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-3.5">
            <div className="text-[11px] font-bold text-[#9A4E12]">إجمالي المدفوع من العملاء</div>
            <div className="font-mono-nums text-xl font-extrabold text-[#C86D24] mt-1 tabular-nums">
              {formatEGP(waterTankerReport.totalCustomerPaid)}
            </div>
            <div className="text-[11px] text-slate-600">
              شامل قيد القبول: {formatEGP(waterTankerReport.allPricedAppFee8)} عمولة
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse min-w-[820px]">
            <thead>
              <tr className="border-b border-slate-200 bg-white text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">رقم الطلب</th>
                <th className="py-3 px-3">العميل / الحمولة</th>
                <th className="py-3 px-3">المنطقة / السائق</th>
                <th className="py-3 px-3">صافي السائق (92%)</th>
                <th className="py-3 px-3">عمولة التطبيق (8%)</th>
                <th className="py-3 px-3">الإجمالي للعميل</th>
                <th className="py-3 px-4">الحالة</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {waterTankerRequests.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400">
                    لا توجد طلبات في «سند عربيات المياه» حتى الآن.
                  </td>
                </tr>
              ) : (
                waterTankerRequests.slice(0, 50).map((r) => {
                  const stMeta =
                    WATER_TANKER_STATUS_META[r.status] || WATER_TANKER_STATUS_META.pending_supervisor;
                  return (
                    <tr key={r.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono-nums font-bold text-[#13202C]">
                        {r.requestNumber}
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-semibold text-[#13202C]">{r.customerName}</div>
                        <div className="text-[11px] text-slate-500">
                          {WATER_TANKER_CAPACITY_META[r.capacityTons]?.ar || `${r.capacityTons} طن`}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="text-slate-700 truncate max-w-[180px]">
                          {r.areaName || r.address}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {r.assignedDriverName
                            ? `${r.assignedDriverName}${r.assignedTruckPlate ? ` · ${r.assignedTruckPlate}` : ''}`
                            : 'بانتظار السائق'}
                        </div>
                      </td>
                      <td className="py-3 px-3 font-mono-nums text-slate-700 tabular-nums">
                        {formatEGP(r.driverNetEgp)}
                      </td>
                      <td className="py-3 px-3 font-mono-nums font-extrabold text-emerald-700 tabular-nums">
                        {r.status === 'cancelled' ? '0 ج.م' : `+ ${formatEGP(r.appFeeEgp)}`}
                      </td>
                      <td className="py-3 px-3 font-mono-nums font-bold text-[#C86D24] tabular-nums">
                        {formatEGP(r.finalPriceEgp)}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-block text-[11px] font-semibold px-2 py-0.5 rounded border ${stMeta.bgClass} ${stMeta.textClass}`}
                        >
                          {stMeta.labelAr}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
      )}

      {/* Sanad Sell Your Car Brokerage Commission Report (3,000 EGP < 1M / 5,000 EGP >= 1M) */}
      {serviceProfitTab === 'car_sales' && (
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-violet-700 text-white flex items-center justify-center shrink-0">
              <CarFront className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-[#13202C]">
                تقرير عمولات «سند بيع عربيتك» (3,000 ج.م أقل من مليون · 5,000 ج.م لمليون فأكثر)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                رصد حصري للسيارات المباعة والمحجوزة للمعاينة والعمولات المحققة والمتوقعة بوساطة سند
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleExportCarSalesCsv}
            disabled={carSaleListings.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#13202C] hover:bg-violet-700 text-white text-xs font-semibold rounded-lg transition-colors disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>تصدير تقرير بيع السيارات (CSV)</span>
          </button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 p-4 bg-[#F8F9FA] border-b border-slate-200">
          <div className="bg-white border border-slate-200 rounded-xl p-3.5">
            <div className="text-[11px] font-semibold text-slate-500">إجمالي إعلانات السيارات</div>
            <div className="font-mono-nums text-xl font-extrabold text-[#13202C] mt-1 tabular-nums">
              {carSalesReport.totalCount}
            </div>
            <div className="text-[11px] text-slate-500">
              معروض الآن: {carSalesReport.liveCount} · محجوز: {carSalesReport.reservedCount}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-3.5">
            <div className="text-[11px] font-semibold text-slate-500">الصفقات المُغلقة (تم البيع)</div>
            <div className="font-mono-nums text-xl font-extrabold text-[#13202C] mt-1 tabular-nums">
              {carSalesReport.soldCount}
            </div>
            <div className="text-[11px] text-slate-500">
              حجم المبيعات: {formatEGP(carSalesReport.totalSoldVolume)}
            </div>
          </div>

          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3.5">
            <div className="text-[11px] font-bold text-emerald-800">العمولات المحققة (مباع)</div>
            <div className="font-mono-nums text-xl font-extrabold text-emerald-700 mt-1 tabular-nums">
              {formatEGP(carSalesReport.totalSoldCommission)}
            </div>
            <div className="text-[11px] text-emerald-800 font-semibold">
              مُضافة لإجمالي أرباح التطبيق
            </div>
          </div>

          <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-3.5">
            <div className="text-[11px] font-bold text-indigo-800">عمولات قيد الإتمام (محجوزة)</div>
            <div className="font-mono-nums text-xl font-extrabold text-indigo-700 mt-1 tabular-nums">
              {formatEGP(carSalesReport.reservedCommission)}
            </div>
            <div className="text-[11px] text-indigo-700">سيارات تحت المعاينة حالياً</div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse min-w-[820px]">
            <thead>
              <tr className="border-b border-slate-200 bg-white text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">رقم الإعلان</th>
                <th className="py-3 px-3">السيارة والموديل</th>
                <th className="py-3 px-3">البائع / المنطقة</th>
                <th className="py-3 px-3">سعر السيارة</th>
                <th className="py-3 px-3">عمولة سند</th>
                <th className="py-3 px-4">الحالة</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {carSaleListings.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-400">
                    لا توجد سيارات مسجلة في «سند بيع عربيتك» حتى الآن.
                  </td>
                </tr>
              ) : (
                carSaleListings.slice(0, 50).map((c) => {
                  const stMeta =
                    CAR_SALE_LISTING_STATUS_META[c.status] ||
                    CAR_SALE_LISTING_STATUS_META.pending_review;
                  return (
                    <tr key={c.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono-nums font-bold text-[#13202C]">
                        {c.listingNumber}
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-semibold text-[#13202C] truncate max-w-[220px]">
                          {c.title}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {c.brand} {c.model} · {c.year}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="text-slate-700">{c.sellerDisplayLabel}</div>
                        <div className="text-[11px] text-slate-500">{c.cityArea}</div>
                      </td>
                      <td className="py-3 px-3 font-mono-nums font-bold text-[#13202C] tabular-nums">
                        {formatEGP(c.priceEgp)}
                      </td>
                      <td className="py-3 px-3 font-mono-nums font-extrabold text-emerald-700 tabular-nums">
                        {c.status === 'sold'
                          ? `+ ${formatEGP(c.commissionEgp)}`
                          : c.status === 'reserved'
                            ? `${formatEGP(c.commissionEgp)} (متوقعة)`
                            : formatEGP(c.commissionEgp)}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-block text-[11px] font-semibold px-2 py-0.5 rounded border ${stMeta.bgClass} ${stMeta.textClass}`}
                        >
                          {stMeta.labelAr}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
      )}
      </div>
      )}

      {/* All-Services & Sections Popup Modal for Fast Owner Navigation */}
      {servicesMenuOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="owner-services-popup-title"
          onClick={() => setServicesMenuOpen(false)}
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-4xl max-h-[88vh] bg-white rounded-2xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Popup Header */}
            <div className="px-5 py-4 bg-[#13202C] text-white flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-white/10 flex items-center justify-center shrink-0">
                  <LayoutGrid className="w-4.5 h-4.5 text-amber-300" />
                </div>
                <div className="min-w-0">
                  <h2
                    id="owner-services-popup-title"
                    className="font-display text-base font-bold leading-snug"
                  >
                    {isFinancialOwner
                      ? 'جميع خدمات وأقسام لوحة المالك'
                      : 'جميع خدمات وأقسام المدير التنفيذي (CEO)'}
                  </h2>
                  <p className="text-[11px] text-slate-300 truncate">
                    اختر أي خدمة أو تقرير للانتقال إليه مباشرة بدون تمرير طويل
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setServicesMenuOpen(false)}
                aria-label="إغلاق قائمة الخدمات"
                className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
              >
                <X className="w-4.5 h-4.5" />
              </button>
            </div>

            {/* Instant Filter Input inside Popup */}
            <div className="px-5 py-3 border-b border-slate-200 bg-[#F8F9FA] shrink-0">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={servicesMenuQuery}
                  onChange={(e) => setServicesMenuQuery(e.target.value)}
                  placeholder="ابحث عن خدمة أو قسم أو تقرير (مثال: تجار، مشرفين، صنايعي، HR)..."
                  className="w-full text-xs sm:text-sm pr-9 pl-9 py-2 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
                />
                {servicesMenuQuery && (
                  <button
                    type="button"
                    onClick={() => setServicesMenuQuery('')}
                    aria-label="مسح البحث"
                    className="p-1 text-slate-400 hover:text-[#13202C] absolute left-2 top-1/2 -translate-y-1/2 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Grouped Services Grid */}
            <div className="p-4 sm:p-5 overflow-y-auto space-y-5 flex-1">
              {popupGroups.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-500">
                  لا توجد خدمة مطابقة لبحثك «{servicesMenuQuery}»
                </div>
              ) : (
                popupGroups.map((group) => (
                  <div key={group.id} className="space-y-2.5">
                    <h3 className="text-xs font-bold text-slate-500 px-0.5">
                      {group.title}
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                      {group.items.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={item.onClick}
                          className={`text-right p-3.5 rounded-xl border transition-all flex items-start gap-3 cursor-pointer ${
                            item.active
                              ? 'bg-amber-50/80 border-[#C86D24] ring-1 ring-[#C86D24]/30'
                              : 'bg-white border-slate-200 hover:border-[#13202C] hover:bg-slate-50/70'
                          }`}
                        >
                          <div
                            className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                              item.active
                                ? 'bg-[#13202C] text-amber-300'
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
                            {item.badge && (
                              <div
                                className={`mt-1.5 font-mono-nums text-[11px] font-bold tabular-nums ${
                                  item.badgeTone === 'urgent'
                                    ? 'text-rose-700'
                                    : item.badgeTone === 'metric'
                                      ? 'text-emerald-700'
                                      : 'text-slate-600'
                                }`}
                              >
                                {item.badge}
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

      {/* Printable Invoice Modal */}
      <InvoiceModal order={invoiceOrder} onClose={() => setInvoiceOrder(null)} />

      {/* Printable & Exportable Monthly Settlement Report Modal */}
      <MonthlySettlementReportModal
        isOpen={monthlySettlementOpen}
        onClose={() => setMonthlySettlementOpen(false)}
        isSiteOwner={isFinancialOwner}
        supervisorProfile={staffProfile}
        operatorName={userDisplayName}
        roleLabel={isFinancialOwner ? 'صاحب الموقع' : 'المدير التنفيذي'}
      />

      {/* CEO Leave Request Modal (Direct to Site Owner) */}
      {!isFinancialOwner && staffProfile && (
        <StaffLeaveRequestModal
          userUid={ownerUid}
          userEmail={userEmail}
          userDisplayName={userDisplayName}
          staffProfile={staffProfile}
          open={ceoLeaveModalOpen}
          onClose={() => setCeoLeaveModalOpen(false)}
        />
      )}
    </div>
  );
}
