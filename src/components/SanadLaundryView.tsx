import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BellRing,
  Bike,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Clock,
  Download,
  Layers,
  MapPin,
  MessageCircle,
  Minus,
  PackageCheck,
  Phone,
  Plus,
  RotateCcw,
  Save,
  Search,
  ShieldCheck,
  Shirt,
  SlidersHorizontal,
  Sparkles,
  Star,
  Store,
  Trash2,
  Truck,
  XCircle,
  Zap,
} from 'lucide-react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  APARTMENT_AREAS_LIST,
  Courier,
  DEFAULT_LAUNDRY_PRICING_CONFIG,
  LAUNDRY_CATALOG_ITEMS,
  LAUNDRY_STATUS_META,
  LaundryOrderItem,
  LaundryPricingConfig,
  LaundryPricingFieldKey,
  LaundryProvider,
  LaundryProviderServiceType,
  LaundryRequest,
  LaundryServiceCategory,
  LaundryStatus,
  OCCASION_DELIVERY_SLOT_LABELS,
  OccasionDeliverySlot,
  PAYMENT_METHOD_LABELS,
  PaymentMethod,
  ServiceProviderApprovalStatus,
  UserProfile,
} from '../types';
import { formatEGP } from '../utils/pricing';
import { sendSanadNotification } from '../utils/sanadNotifications';
import { logAdminAction } from '../utils/adminAuditLog';
import { downloadArabicCsv } from '../utils/exportUtils';
import { ServicePaymentSelector } from './ServicePaymentSelector';
import { ServicePaymentStatusBadge } from './ServicePaymentStatusBadge';
import { ProviderCollectionBadge } from './ProviderCollectionBadge';
import {
  DEFAULT_SERVICE_TRANSFER_DRAFT,
  ServiceTransferDraft,
  finalizeServicePaymentAfterBooking,
  resolveSafeServicePaymentMethod,
} from '../utils/servicePayments';

export type SanadLaundryTab = 'order' | 'my_orders' | 'provider_portal' | 'supervisor';

const LAUNDRY_PROVIDER_STATUS_META: Record<
  ServiceProviderApprovalStatus,
  { labelAr: string; badgeClass: string; descAr: string }
> = {
  pending: {
    labelAr: 'قيد المراجعة من مشرف الخدمة',
    badgeClass: 'bg-amber-50 border-amber-300 text-amber-900',
    descAr: 'تم استلام طلب تسجيل مغسلتك بنجاح، وسيقوم مشرف سند دراي كلين وسجاد بمراجعته واعتماده قريباً.',
  },
  approved: {
    labelAr: 'مغسلة معتمدة ونشطة ✓',
    badgeClass: 'bg-emerald-50 border-emerald-300 text-emerald-900',
    descAr: 'مغسلتك معتمدة ضمن شبكة شركاء سند دراي كلين وسجاد، ويمكنك التحكم بحالة الجاهزية لاستقبال الطلبات.',
  },
  rejected: {
    labelAr: 'لم يتم الاعتماد حالياً',
    badgeClass: 'bg-rose-50 border-rose-300 text-rose-900',
    descAr: 'يرجى مراجعة ملاحظة المشرف أدناه وتحديث البيانات أو التواصل مع الإدارة.',
  },
  suspended: {
    labelAr: 'موقوفة مؤقتاً',
    badgeClass: 'bg-slate-100 border-slate-300 text-slate-700',
    descAr: 'تم إيقاف استقبال الطلبات مؤقتاً من قبل مشرف الخدمة. يرجى التواصل مع الإدارة للمراجعة.',
  },
};

interface SanadLaundryViewProps {
  userSignedIn: boolean;
  userUid: string | null;
  userProfile: UserProfile | null;
  isVerifiedEmployee: boolean;
  isSupervisor: boolean;
  supervisorDisplayName: string;
  initialTab?: SanadLaundryTab;
  onRequireAuth: () => void;
  onBackToStore: () => void;
}

const TIMELINE_STEPS: Array<{ status: LaundryStatus; label: string }> = [
  { status: 'pending_review', label: 'استلام الطلب' },
  { status: 'pickup_dispatched', label: 'الدليفري للاستلام' },
  { status: 'washing', label: 'جارٍ الغسيل' },
  { status: 'ready_for_return', label: 'تم الانتهاء' },
  { status: 'return_dispatched', label: 'في طريق الإرجاع' },
  { status: 'completed', label: 'تم التسليم' },
];

const SLOT_OPTIONS: OccasionDeliverySlot[] = ['morning', 'afternoon', 'evening', 'night'];

function toTimestampMs(val: unknown): number {
  if (!val) return 0;
  if (
    typeof val === 'object' &&
    val !== null &&
    'toMillis' in val &&
    typeof (val as { toMillis: unknown }).toMillis === 'function'
  ) {
    return (val as { toMillis: () => number }).toMillis();
  }
  if (
    typeof val === 'object' &&
    val !== null &&
    'seconds' in val &&
    typeof (val as { seconds: unknown }).seconds === 'number'
  ) {
    return (val as { seconds: number }).seconds * 1000;
  }
  return 0;
}

function formatArabicDate(val: unknown): string {
  const ms = toTimestampMs(val);
  if (!ms) return 'الآن';
  try {
    return new Intl.DateTimeFormat('ar-EG', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ms));
  } catch {
    return 'الآن';
  }
}

function toWhatsappHref(phone: string, text: string): string {
  const digits = phone.replace(/[^\d]/g, '');
  if (!digits) return '#';
  const normalized = digits.startsWith('20')
    ? digits
    : digits.startsWith('0')
      ? `2${digits}`
      : `20${digits}`;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(text)}`;
}

function getTodayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function generateLaundryNumber(): string {
  return `LND-${Math.floor(100000 + Math.random() * 900000)}`;
}

function clampMoney(v: number, min = 0, max = 50000): number {
  if (!Number.isFinite(v)) return min;
  return Math.max(min, Math.min(max, Math.round(v)));
}

function getCategoryLabelAr(cat: LaundryServiceCategory): string {
  if (cat === 'carpets') return 'غسيل سجاد وموكيت';
  if (cat === 'clothes') return 'دراي كلين وملابس';
  return 'سجاد + دراي كلين وملابس';
}

export function SanadLaundryView({
  userSignedIn,
  userUid,
  userProfile,
  isVerifiedEmployee,
  isSupervisor,
  supervisorDisplayName,
  initialTab = 'order',
  onRequireAuth,
  onBackToStore,
}: SanadLaundryViewProps) {
  const [activeTab, setActiveTab] = useState<SanadLaundryTab>(
    initialTab === 'supervisor' && !isSupervisor ? 'order' : initialTab
  );

  useEffect(() => {
    if (initialTab === 'supervisor' && !isSupervisor) return;
    setActiveTab(initialTab);
  }, [initialTab, isSupervisor]);

  // Live Supervisor-Controlled Pricing
  const [pricingConfig, setPricingConfig] = useState<LaundryPricingConfig>(
    DEFAULT_LAUNDRY_PRICING_CONFIG
  );
  const [pricingLoaded, setPricingLoaded] = useState(false);
  const [pricingDraft, setPricingDraft] = useState<LaundryPricingConfig>(
    DEFAULT_LAUNDRY_PRICING_CONFIG
  );
  const [savingPricing, setSavingPricing] = useState(false);
  const [pricingMsg, setPricingMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  // Customer order builder state
  const [catalogFilter, setCatalogFilter] = useState<'all' | 'carpets' | 'clothes'>('all');
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [isExpress, setIsExpress] = useState(false);
  const [customerName, setCustomerName] = useState(userProfile?.fullName || '');
  const [customerPhone, setCustomerPhone] = useState(userProfile?.phone || '');
  const [cityArea, setCityArea] = useState<string>(APARTMENT_AREAS_LIST[0] || 'وسط البلد');
  const [addressDetails, setAddressDetails] = useState(userProfile?.detailedAddress || '');
  const [pickupDate, setPickupDate] = useState(getTodayIso());
  const [pickupTimeSlot, setPickupTimeSlot] = useState<OccasionDeliverySlot>('afternoon');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cod');
  const [transferDraft, setTransferDraft] = useState<ServiceTransferDraft>(
    DEFAULT_SERVICE_TRANSFER_DRAFT
  );
  const [customerNotes, setCustomerNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState<string | null>(null);

  // Customer orders & rating state
  const [myRequests, setMyRequests] = useState<LaundryRequest[]>([]);
  const [ratingDrafts, setRatingDrafts] = useState<
    Record<string, { stars: number; note: string; saving: boolean }>
  >({});

  // Laundry Owner Partner Portal state
  const [myProvider, setMyProvider] = useState<LaundryProvider | null>(null);
  const [prvHydrated, setPrvHydrated] = useState(false);
  const [prvLaundryName, setPrvLaundryName] = useState('');
  const [prvOwnerName, setPrvOwnerName] = useState(userProfile?.fullName || '');
  const [prvPhone, setPrvPhone] = useState(userProfile?.phone || '');
  const [prvServices, setPrvServices] = useState<LaundryProviderServiceType[]>([
    'carpets',
    'clothes',
  ]);
  const [prvHasOwnDelivery, setPrvHasOwnDelivery] = useState(true);
  const [prvCoverageArea, setPrvCoverageArea] = useState<string>(
    APARTMENT_AREAS_LIST[0] || 'وسط البلد'
  );
  const [prvAddressDetails, setPrvAddressDetails] = useState('');
  const [prvBioNote, setPrvBioNote] = useState('');
  const [prvSaving, setPrvSaving] = useState(false);
  const [prvFeedback, setPrvFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [providerOrders, setProviderOrders] = useState<LaundryRequest[]>([]);
  const [prvUpdatingOrderId, setPrvUpdatingOrderId] = useState<string | null>(null);

  // Supervisor workspace state
  const [supSection, setSupSection] = useState<'orders' | 'providers' | 'pricing'>('orders');
  const [allRequests, setAllRequests] = useState<LaundryRequest[]>([]);
  const [allProviders, setAllProviders] = useState<LaundryProvider[]>([]);
  const [prvRejectDrafts, setPrvRejectDrafts] = useState<Record<string, string>>({});
  const [selectedOrderProvider, setSelectedOrderProvider] = useState<Record<string, string>>({});
  const [supStatusFilter, setSupStatusFilter] = useState<LaundryStatus | 'all'>('all');
  const [supOrderSearch, setSupOrderSearch] = useState('');
  const [prvAreaFilter, setPrvAreaFilter] = useState<string>('all');
  const [prvServiceFilter, setPrvServiceFilter] = useState<'all' | 'carpets' | 'clothes'>('all');
  const [activeCouriers, setActiveCouriers] = useState<Courier[]>([]);
  const [supDrafts, setSupDrafts] = useState<
    Record<
      string,
      {
        pickupCourierName: string;
        pickupCourierPhone: string;
        returnCourierName: string;
        returnCourierPhone: string;
        itemsSubtotalEgp: string;
        deliveryFeeEgp: string;
        supervisorNote: string;
      }
    >
  >({});
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);
  const [supFeedback, setSupFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    if (userProfile?.fullName && !customerName) setCustomerName(userProfile.fullName);
    if (userProfile?.phone && !customerPhone) setCustomerPhone(userProfile.phone);
    if (userProfile?.detailedAddress && !addressDetails) {
      setAddressDetails(userProfile.detailedAddress);
    }
    if (userProfile?.fullName && !prvOwnerName) setPrvOwnerName(userProfile.fullName);
    if (userProfile?.phone && !prvPhone) setPrvPhone(userProfile.phone);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userProfile]);

  // 1. Live Pricing Subscription (public read)
  useEffect(() => {
    const unsub = onSnapshot(
      doc(db, 'laundryPricing', 'default'),
      (snap) => {
        const merged: LaundryPricingConfig = snap.exists()
          ? {
              ...DEFAULT_LAUNDRY_PRICING_CONFIG,
              ...(snap.data() as Partial<LaundryPricingConfig>),
            }
          : DEFAULT_LAUNDRY_PRICING_CONFIG;
        setPricingConfig(merged);
        setPricingDraft((prev) => (!pricingLoaded ? merged : prev));
        setPricingLoaded(true);
      },
      (err) => {
        handleFirestoreError(err, OperationType.GET, 'laundryPricing/default');
        setPricingLoaded(true);
      }
    );
    return () => unsub();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 2. Customer Own Requests Subscription
  useEffect(() => {
    if (!userSignedIn || !userUid) {
      setMyRequests([]);
      return;
    }
    const qMine = query(
      collection(db, 'laundryRequests'),
      where('customerId', '==', userUid),
      limit(30)
    );
    const unsub = onSnapshot(
      qMine,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<LaundryRequest, 'id'>) }))
          .sort((a, b) => toTimestampMs(b.createdAt) - toTimestampMs(a.createdAt));
        setMyRequests(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'laundryRequests')
    );
    return () => unsub();
  }, [userSignedIn, userUid]);

  // 2B. Own Laundry Provider Registration Subscription
  useEffect(() => {
    if (!userSignedIn || !userUid) {
      setMyProvider(null);
      setPrvHydrated(false);
      return;
    }
    const unsub = onSnapshot(
      doc(db, 'laundryProviders', userUid),
      (snap) => {
        if (snap.exists()) {
          const data = {
            id: snap.id,
            ...(snap.data() as Omit<LaundryProvider, 'id'>),
          };
          setMyProvider(data);
          if (!prvHydrated) {
            setPrvLaundryName(data.laundryName || '');
            setPrvOwnerName(data.ownerName || '');
            setPrvPhone(data.phone || '');
            setPrvServices(
              Array.isArray(data.services) && data.services.length > 0
                ? data.services
                : ['carpets', 'clothes']
            );
            setPrvHasOwnDelivery(Boolean(data.hasOwnDelivery));
            setPrvCoverageArea(data.coverageArea || APARTMENT_AREAS_LIST[0] || 'وسط البلد');
            setPrvAddressDetails(data.addressDetails || '');
            setPrvBioNote(data.bioNote || '');
            setPrvHydrated(true);
          }
        } else {
          setMyProvider(null);
          setPrvHydrated(true);
        }
      },
      (err) => {
        handleFirestoreError(err, OperationType.GET, `laundryProviders/${userUid}`);
      }
    );
    return () => unsub();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userSignedIn, userUid]);

  // 2C. Assigned Orders Subscription for Approved Partner Laundry Owners
  useEffect(() => {
    if (!userSignedIn || !userUid || myProvider?.status !== 'approved') {
      setProviderOrders([]);
      return;
    }
    const qAssigned = query(
      collection(db, 'laundryRequests'),
      where('assignedProviderUid', '==', userUid),
      limit(40)
    );
    const unsub = onSnapshot(
      qAssigned,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<LaundryRequest, 'id'>) }))
          .sort((a, b) => toTimestampMs(b.createdAt) - toTimestampMs(a.createdAt));
        setProviderOrders(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'laundryRequests')
    );
    return () => unsub();
  }, [userSignedIn, userUid, myProvider?.status]);

  // 3. Supervisor All Requests, Registered Laundries & Active Couriers Subscriptions
  useEffect(() => {
    if (!isSupervisor) {
      setAllRequests([]);
      setAllProviders([]);
      setActiveCouriers([]);
      return;
    }
    const qAll = query(collection(db, 'laundryRequests'), limit(80));
    const unsubReqs = onSnapshot(
      qAll,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<LaundryRequest, 'id'>) }))
          .sort((a, b) => toTimestampMs(b.createdAt) - toTimestampMs(a.createdAt));
        setAllRequests(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'laundryRequests')
    );

    const qProviders = query(collection(db, 'laundryProviders'), limit(60));
    const unsubProviders = onSnapshot(
      qProviders,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<LaundryProvider, 'id'>) }))
          .sort((a, b) => toTimestampMs(b.createdAt) - toTimestampMs(a.createdAt));
        setAllProviders(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'laundryProviders')
    );

    const qCouriers = query(collection(db, 'couriers'), where('active', '==', true), limit(40));
    const unsubCouriers = onSnapshot(
      qCouriers,
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Courier, 'id'>),
        }));
        setActiveCouriers(list);
      },
      () => {
        // Non-blocking if supervisor doesn't have store_ops courier list permission
        setActiveCouriers([]);
      }
    );

    return () => {
      unsubReqs();
      unsubProviders();
      unsubCouriers();
    };
  }, [isSupervisor]);

  // Computed Customer Cart Breakdown
  const selectedItems = useMemo<LaundryOrderItem[]>(() => {
    const out: LaundryOrderItem[] = [];
    for (const meta of LAUNDRY_CATALOG_ITEMS) {
      const qty = Math.max(0, Math.min(500, Number(quantities[meta.itemKey] || 0)));
      if (qty > 0) {
        const unitPriceEgp = clampMoney(Number(pricingConfig[meta.priceField] ?? 0), 1, 50000);
        out.push({
          itemKey: meta.itemKey,
          labelAr: meta.labelAr,
          unitLabelAr: meta.unitLabelAr,
          quantity: qty,
          unitPriceEgp,
          lineTotalEgp: Math.round(qty * unitPriceEgp),
        });
      }
    }
    return out;
  }, [quantities, pricingConfig]);

  const serviceCategory = useMemo<LaundryServiceCategory>(() => {
    let hasCarpets = false;
    let hasClothes = false;
    for (const item of selectedItems) {
      const meta = LAUNDRY_CATALOG_ITEMS.find((m) => m.itemKey === item.itemKey);
      if (meta?.group === 'carpets') hasCarpets = true;
      if (meta?.group === 'clothes') hasClothes = true;
    }
    if (hasCarpets && hasClothes) return 'both';
    if (hasCarpets) return 'carpets';
    return 'clothes';
  }, [selectedItems]);

  const itemsSubtotalEgp = useMemo(
    () => selectedItems.reduce((sum, i) => sum + i.lineTotalEgp, 0),
    [selectedItems]
  );

  const expressFeeEgp = isExpress && itemsSubtotalEgp > 0 ? clampMoney(pricingConfig.expressSurchargeEgp, 0, 5000) : 0;

  const isFreeDelivery =
    itemsSubtotalEgp > 0 &&
    pricingConfig.freeDeliveryMinEgp > 0 &&
    itemsSubtotalEgp >= pricingConfig.freeDeliveryMinEgp;

  const deliveryFeeEgp =
    itemsSubtotalEgp === 0 || isFreeDelivery
      ? 0
      : clampMoney(pricingConfig.deliveryFeeEgp, 0, 5000);

  const customerTotalEgp = itemsSubtotalEgp + expressFeeEgp + deliveryFeeEgp;

  const visibleCatalogItems = useMemo(() => {
    if (catalogFilter === 'all') return LAUNDRY_CATALOG_ITEMS;
    return LAUNDRY_CATALOG_ITEMS.filter((item) => item.group === catalogFilter);
  }, [catalogFilter]);

  const readyForReturnCustomerOrders = useMemo(
    () =>
      myRequests.filter(
        (r) => r.status === 'ready_for_return' || r.status === 'return_dispatched'
      ),
    [myRequests]
  );

  const pendingSupCount = useMemo(
    () => allRequests.filter((r) => r.status === 'pending_review').length,
    [allRequests]
  );

  const pendingProvidersCount = useMemo(
    () => allProviders.filter((p) => p.status === 'pending').length,
    [allProviders]
  );

  const approvedProviders = useMemo(
    () => allProviders.filter((p) => p.status === 'approved'),
    [allProviders]
  );

  const activeProviderOrdersCount = useMemo(
    () =>
      providerOrders.filter(
        (r) =>
          r.status === 'pending_review' ||
          r.status === 'pickup_dispatched' ||
          r.status === 'washing'
      ).length,
    [providerOrders]
  );

  const totalSupPendingCount = pendingSupCount + pendingProvidersCount;

  const filteredSupRequests = useMemo(() => {
    const q = supOrderSearch.trim().toLowerCase();
    return allRequests.filter((r) => {
      if (supStatusFilter !== 'all' && r.status !== supStatusFilter) return false;
      if (!q) return true;
      return (
        (r.requestNumber || '').toLowerCase().includes(q) ||
        (r.customerName || '').toLowerCase().includes(q) ||
        (r.customerPhone || '').toLowerCase().includes(q) ||
        (r.cityArea || '').toLowerCase().includes(q) ||
        (r.assignedProviderName || '').toLowerCase().includes(q)
      );
    });
  }, [allRequests, supStatusFilter, supOrderSearch]);

  const providerAreasList = useMemo(() => {
    const set = new Set<string>();
    allProviders.forEach((p) => {
      if (p.coverageArea) set.add(p.coverageArea);
    });
    return Array.from(set);
  }, [allProviders]);

  const filteredAllProviders = useMemo(() => {
    return allProviders.filter((p) => {
      if (prvAreaFilter !== 'all' && p.coverageArea !== prvAreaFilter) return false;
      if (prvServiceFilter !== 'all' && !p.services?.includes(prvServiceFilter)) return false;
      return true;
    });
  }, [allProviders, prvAreaFilter, prvServiceFilter]);

  function setItemQty(itemKey: string, next: number) {
    const safe = Math.max(0, Math.min(500, Math.round(next)));
    setQuantities((prev) => ({ ...prev, [itemKey]: safe }));
  }

  function getSupDraft(req: LaundryRequest) {
    const existing = supDrafts[req.id];
    if (existing) return existing;
    return {
      pickupCourierName: req.pickupCourierName || '',
      pickupCourierPhone: req.pickupCourierPhone || '',
      returnCourierName: req.returnCourierName || req.pickupCourierName || '',
      returnCourierPhone: req.returnCourierPhone || req.pickupCourierPhone || '',
      itemsSubtotalEgp: String(req.itemsSubtotalEgp),
      deliveryFeeEgp: String(req.deliveryFeeEgp),
      supervisorNote: req.supervisorNote || '',
    };
  }

  function updateSupDraftField(
    req: LaundryRequest,
    field: keyof ReturnType<typeof getSupDraft>,
    value: string
  ) {
    const base = getSupDraft(req);
    setSupDrafts((prev) => ({
      ...prev,
      [req.id]: { ...base, [field]: value },
    }));
  }

  async function handleSubmitOrder(e: React.FormEvent) {
    e.preventDefault();
    setSubmitError(null);
    setSubmitSuccess(null);

    if (!userSignedIn || !userUid) {
      onRequireAuth();
      return;
    }
    if (selectedItems.length === 0 || itemsSubtotalEgp < 1) {
      setSubmitError('يرجى اختيار صنف واحد على الأقل (سجاد أو ملابس) قبل إرسال الطلب.');
      return;
    }
    const cleanName = customerName.trim().slice(0, 120);
    const cleanPhone = customerPhone.trim().slice(0, 25);
    const cleanArea = cityArea.trim().slice(0, 120);
    const cleanAddress = addressDetails.trim().slice(0, 400);
    if (cleanName.length < 2) {
      setSubmitError('يرجى كتابة الاسم الكامل.');
      return;
    }
    if (cleanPhone.length < 8) {
      setSubmitError('يرجى إدخال رقم موبايل صحيح للتواصل مع الدليفري.');
      return;
    }
    if (cleanAddress.length < 4) {
      setSubmitError('يرجى كتابة العنوان التفصيلي لاستلام وإرجاع الطلب.');
      return;
    }
    const effectivePayment: PaymentMethod = resolveSafeServicePaymentMethod(
      paymentMethod,
      isVerifiedEmployee
    );
    const companyName = (userProfile?.companyName || '').trim().slice(0, 120);

    if (
      (effectivePayment === 'salary' || effectivePayment === 'installment3') &&
      companyName.length < 2
    ) {
      setSubmitError('يرجى استكمال اسم الشركة في حسابك أو اختيار الدفع كاش أو إنستا باي أو فيزا.');
      return;
    }

    setSubmitting(true);
    try {
      const requestNumber = generateLaundryNumber();
      const docRef = await addDoc(collection(db, 'laundryRequests'), {
        requestNumber,
        customerId: userUid,
        customerName: cleanName,
        customerPhone: cleanPhone,
        serviceCategory,
        items: selectedItems,
        isExpress,
        itemsSubtotalEgp,
        expressFeeEgp,
        deliveryFeeEgp,
        customerTotalEgp,
        pickupDate: pickupDate || getTodayIso(),
        pickupTimeSlot,
        cityArea: cleanArea,
        addressDetails: cleanAddress,
        customerNotes: customerNotes.trim().slice(0, 500),
        paymentMethod: effectivePayment,
        companyName,
        pickupCourierName: '',
        pickupCourierPhone: '',
        returnCourierName: '',
        returnCourierPhone: '',
        assignedProviderUid: '',
        assignedProviderName: '',
        assignedProviderPhone: '',
        supervisorNote: '',
        handledByName: '',
        status: 'pending_review' as LaundryStatus,
        customerRating: 0,
        customerRatingNote: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const payOutcome = await finalizeServicePaymentAfterBooking({
        serviceType: 'laundry',
        requestId: docRef.id,
        requestNumber,
        customerId: userUid,
        customerName: cleanName,
        customerPhone: cleanPhone,
        customerEmail: userProfile?.email || '',
        customerAddress: `${cleanArea} - ${cleanAddress}`.slice(0, 240),
        paymentMethod: effectivePayment,
        amountEgp: customerTotalEgp,
        transferDraft,
      }).catch(() => ({} as { noticeAr?: string }));

      // Notify Laundry Supervisor immediately
      const itemsSummary = selectedItems
        .slice(0, 3)
        .map((i) => `${i.labelAr.split('(')[0].trim()} × ${i.quantity}`)
        .join('، ');
      await sendSanadNotification({
        recipientScope: 'sanad_laundry',
        senderUid: userUid,
        category: 'laundry',
        title: `طلب دراي كلين وسجاد جديد #${requestNumber}`,
        body: `العميل ${cleanName} (${cleanArea}) طلب: ${itemsSummary} — الإجمالي ${Math.round(customerTotalEgp)} ج.م. يرجى إرسال الدليفري للاستلام.`,
        targetPage: 'sanad_laundry',
        targetTab: 'supervisor',
        refId: docRef.id,
      });

      setQuantities({});
      setIsExpress(false);
      setCustomerNotes('');
      setTransferDraft(DEFAULT_SERVICE_TRANSFER_DRAFT);
      setSubmitSuccess(
        `تم إرسال طلبك بنجاح (#${requestNumber})${
          payOutcome.noticeAr
            ? ` — ${payOutcome.noticeAr}`
            : ' وتم تنبيه مشرف الدراي كلين والسجاد لإرسال الدليفري إليك.'
        }`
      );
      setActiveTab('my_orders');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'laundryRequests');
      setSubmitError('تعذر إرسال الطلب حالياً. يرجى المحاولة مرة أخرى.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCancelCustomerRequest(req: LaundryRequest) {
    if (req.status !== 'pending_review') return;
    setUpdatingId(req.id);
    try {
      await updateDoc(doc(db, 'laundryRequests', req.id), {
        status: 'cancelled' as LaundryStatus,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `laundryRequests/${req.id}`);
    } finally {
      setUpdatingId(null);
    }
  }

  async function handleSubmitCustomerRating(req: LaundryRequest) {
    const draft = ratingDrafts[req.id];
    const stars = draft?.stars || 5;
    setRatingDrafts((prev) => ({
      ...prev,
      [req.id]: { stars, note: draft?.note || '', saving: true },
    }));
    try {
      await updateDoc(doc(db, 'laundryRequests', req.id), {
        customerRating: stars,
        customerRatingNote: (draft?.note || '').trim().slice(0, 300),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `laundryRequests/${req.id}`);
    } finally {
      setRatingDrafts((prev) => ({
        ...prev,
        [req.id]: { stars, note: draft?.note || '', saving: false },
      }));
    }
  }

  async function handleSavePricing(e: React.FormEvent) {
    e.preventDefault();
    if (!isSupervisor) return;
    setSavingPricing(true);
    setPricingMsg(null);
    try {
      const payload: LaundryPricingConfig = {
        carpetPerSqmEgp: clampMoney(Number(pricingDraft.carpetPerSqmEgp), 1, 5000),
        silkCarpetPerSqmEgp: clampMoney(Number(pricingDraft.silkCarpetPerSqmEgp), 1, 5000),
        suitDryCleanEgp: clampMoney(Number(pricingDraft.suitDryCleanEgp), 1, 10000),
        coatDressEgp: clampMoney(Number(pricingDraft.coatDressEgp), 1, 10000),
        regularPieceEgp: clampMoney(Number(pricingDraft.regularPieceEgp), 1, 5000),
        abayaGalabeyaEgp: clampMoney(Number(pricingDraft.abayaGalabeyaEgp), 1, 5000),
        blanketDuvetEgp: clampMoney(Number(pricingDraft.blanketDuvetEgp), 1, 10000),
        beddingSetEgp: clampMoney(Number(pricingDraft.beddingSetEgp), 1, 10000),
        curtainPieceEgp: clampMoney(Number(pricingDraft.curtainPieceEgp), 1, 10000),
        deliveryFeeEgp: clampMoney(Number(pricingDraft.deliveryFeeEgp), 0, 5000),
        freeDeliveryMinEgp: clampMoney(Number(pricingDraft.freeDeliveryMinEgp), 0, 50000),
        expressSurchargeEgp: clampMoney(Number(pricingDraft.expressSurchargeEgp), 0, 5000),
        priceNote: (pricingDraft.priceNote || '').trim().slice(0, 300),
        updatedByName: supervisorDisplayName.trim().slice(0, 120),
        updatedAt: serverTimestamp(),
      };
      await setDoc(doc(db, 'laundryPricing', 'default'), payload, { merge: false });
      const actorUid = auth.currentUser?.uid || userUid || '';
      if (actorUid) {
        await logAdminAction({
          category: 'pricing',
          action: 'update_laundry_pricing',
          summary: `تحديث أسعار الدراي كلين والسجاد (متر السجاد ${payload.carpetPerSqmEgp} ج.م، القطعة ${payload.regularPieceEgp} ج.م، التوصيل ${payload.deliveryFeeEgp} ج.م)`,
          targetId: 'laundryPricing/default',
          targetLabel: 'تسعيرة سند دراي كلين وسجاد',
          actorUid,
          actorName: supervisorDisplayName,
          actorRole: 'supervisor',
        });
      }
      setPricingMsg({
        type: 'success',
        text: 'تم حفظ وتحديث جميع الأسعار بنجاح وتظهر الآن فوراً للمستخدمين.',
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'laundryPricing/default');
      setPricingMsg({
        type: 'error',
        text: 'تعذر حفظ الأسعار. يرجى التأكد من صلاحية مشرف دراي كلين وسجاد والمحاولة مجدداً.',
      });
    } finally {
      setSavingPricing(false);
    }
  }

  async function handleSupervisorTransition(
    req: LaundryRequest,
    nextStatus: LaundryStatus,
    customNotification?: { title: string; body: string }
  ) {
    if (!isSupervisor) return;
    const draft = getSupDraft(req);
    const subtotal = clampMoney(Number(draft.itemsSubtotalEgp), 1, 200000);
    const delivery = clampMoney(Number(draft.deliveryFeeEgp), 0, 5000);
    const express = clampMoney(Number(req.expressFeeEgp || 0), 0, 5000);
    const total = subtotal + express + delivery;

    if (nextStatus === 'pickup_dispatched' && draft.pickupCourierName.trim().length < 2) {
      setSupFeedback({
        type: 'error',
        text: 'يرجى تحديد أو كتابة اسم الدليفري المرسل للاستلام قبل تأكيد الإرسال.',
      });
      return;
    }
    if (nextStatus === 'return_dispatched' && draft.returnCourierName.trim().length < 2) {
      setSupFeedback({
        type: 'error',
        text: 'يرجى تحديد أو كتابة اسم الدليفري المرسل لإرجاع الطلب قبل التأكيد.',
      });
      return;
    }

    const pickedPrvId = selectedOrderProvider[req.id];
    const pickedPrv =
      pickedPrvId !== undefined
        ? approvedProviders.find((p) => p.uid === pickedPrvId || p.id === pickedPrvId) || null
        : null;
    const hasProviderSelectionChange =
      pickedPrvId !== undefined && (pickedPrv?.uid || '') !== (req.assignedProviderUid || '');

    setUpdatingId(req.id);
    setSupFeedback(null);
    try {
      const updatePayload: Record<string, unknown> = {
        status: nextStatus,
        pickupCourierName: draft.pickupCourierName.trim().slice(0, 120),
        pickupCourierPhone: draft.pickupCourierPhone.trim().slice(0, 25),
        returnCourierName: draft.returnCourierName.trim().slice(0, 120),
        returnCourierPhone: draft.returnCourierPhone.trim().slice(0, 25),
        itemsSubtotalEgp: subtotal,
        expressFeeEgp: express,
        deliveryFeeEgp: delivery,
        customerTotalEgp: total,
        supervisorNote: draft.supervisorNote.trim().slice(0, 400),
        handledByName: supervisorDisplayName.trim().slice(0, 120),
        updatedAt: serverTimestamp(),
      };
      if (hasProviderSelectionChange) {
        updatePayload.assignedProviderUid = pickedPrv ? pickedPrv.uid : '';
        updatePayload.assignedProviderName = pickedPrv
          ? pickedPrv.laundryName.trim().slice(0, 120)
          : '';
        updatePayload.assignedProviderPhone = pickedPrv
          ? pickedPrv.phone.trim().slice(0, 25)
          : '';
      }

      await updateDoc(doc(db, 'laundryRequests', req.id), updatePayload);

      const senderUid = auth.currentUser?.uid || userUid || '';
      if (hasProviderSelectionChange && pickedPrv && senderUid && pickedPrv.uid) {
        const itemsSummary = req.items
          .slice(0, 3)
          .map((i) => `${i.labelAr.split('(')[0].trim()} × ${i.quantity}`)
          .join('، ');
        await sendSanadNotification({
          recipientUid: pickedPrv.uid,
          senderUid,
          category: 'laundry',
          title: `تم إسناد طلب جديد لمغسلتك #${req.requestNumber}`,
          body: `أسند مشرف سند الطلب #${req.requestNumber} (${req.cityArea} — ${itemsSummary} · الإجمالي ${Math.round(total)} ج.م) لمغسلة ${pickedPrv.laundryName}.`,
          targetPage: 'sanad_laundry',
          targetTab: 'provider_portal',
          refId: req.id,
        });
      }

      if (senderUid && req.customerId) {
        let title = customNotification?.title || `تحديث طلب الدراي كلين #${req.requestNumber}`;
        let body =
          customNotification?.body || LAUNDRY_STATUS_META[nextStatus].shortDescAr;

        if (!customNotification) {
          if (nextStatus === 'pickup_dispatched') {
            title = `تم إرسال الدليفري لاستلام طلبك #${req.requestNumber}`;
            body = `المندوب ${draft.pickupCourierName.trim()}${
              draft.pickupCourierPhone.trim() ? ` (${draft.pickupCourierPhone.trim()})` : ''
            } في طريقه إليك الآن لاستلام السجاد والملابس.`;
          } else if (nextStatus === 'washing') {
            title = `بدء غسيل وتجهيز طلبك #${req.requestNumber}`;
            body =
              'تم استلام طلبك بنجاح بالمغسلة وجارٍ الآن الغسيل والدراي كلين والتعقيم، وسنرسل لك تنبيهاً فور الانتهاء.';
          } else if (nextStatus === 'ready_for_return') {
            title = `طلبك تم وانتهى ✓ جاهز للإرجاع (#${req.requestNumber})`;
            body = `تم الانتهاء من غسيل وتغليف طلبك بالكامل (${Math.round(total)} ج.م)، وسيتم إرجاعه إليك الآن مع الدليفري.`;
          } else if (nextStatus === 'return_dispatched') {
            title = `الدليفري في الطريق لإرجاع طلبك #${req.requestNumber}`;
            body = `طلبك انتهى والمندوب ${draft.returnCourierName.trim()}${
              draft.returnCourierPhone.trim() ? ` (${draft.returnCourierPhone.trim()})` : ''
            } في طريقه لإرجاع الطلب وتسليمه لك الآن.`;
          } else if (nextStatus === 'completed') {
            title = `تم إرجاع وتسليم طلبك بنجاح ✓ (#${req.requestNumber})`;
            body =
              'شكراً لاستخدامك سند دراي كلين وسجاد! يمكنك الآن تقييم جودة الغسيل والتوصيل من صفحة طلباتي.';
          } else if (nextStatus === 'cancelled') {
            title = `تم إلغاء طلب الدراي كلين #${req.requestNumber}`;
            body = draft.supervisorNote.trim()
              ? `تم إلغاء الطلب. ملاحظة المشرف: ${draft.supervisorNote.trim()}`
              : 'تم إلغاء طلب الدراي كلين والسجاد من قبل المشرف.';
          }
        }

        await sendSanadNotification({
          recipientUid: req.customerId,
          senderUid,
          category: 'laundry',
          title,
          body,
          targetPage: 'sanad_laundry',
          targetTab: 'my_orders',
          refId: req.id,
        });
      }

      setSupFeedback({
        type: 'success',
        text: hasProviderSelectionChange && pickedPrv
          ? `تم تحديث الطلب #${req.requestNumber} إلى «${LAUNDRY_STATUS_META[nextStatus].labelAr}» وإسناده تلقائياً لمغسلة «${pickedPrv.laundryName}» مع إشعار العميل والمغسلة.`
          : `تم تحديث الطلب #${req.requestNumber} إلى «${LAUNDRY_STATUS_META[nextStatus].labelAr}» وإرسال تنبيه فوري للعميل.`,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `laundryRequests/${req.id}`);
      setSupFeedback({
        type: 'error',
        text: 'تعذر تحديث حالة الطلب. يرجى المحاولة مجدداً.',
      });
    } finally {
      setUpdatingId(null);
    }
  }

  async function handleAssignLaundryProvider(
    req: LaundryRequest,
    prv: LaundryProvider | null
  ) {
    if (!isSupervisor) return;
    setUpdatingId(req.id);
    setSupFeedback(null);
    try {
      await updateDoc(doc(db, 'laundryRequests', req.id), {
        assignedProviderUid: prv ? prv.uid : '',
        assignedProviderName: prv ? prv.laundryName.trim().slice(0, 120) : '',
        assignedProviderPhone: prv ? prv.phone.trim().slice(0, 25) : '',
        handledByName: supervisorDisplayName.trim().slice(0, 120),
        updatedAt: serverTimestamp(),
      });

      const senderUid = auth.currentUser?.uid || userUid || '';
      if (prv && senderUid && prv.uid) {
        const itemsSummary = req.items
          .slice(0, 3)
          .map((i) => `${i.labelAr.split('(')[0].trim()} × ${i.quantity}`)
          .join('، ');
        await sendSanadNotification({
          recipientUid: prv.uid,
          senderUid,
          category: 'laundry',
          title: `تم إسناد طلب جديد لمغسلتك #${req.requestNumber}`,
          body: `أسند مشرف سند الطلب #${req.requestNumber} (${req.cityArea} — ${itemsSummary} · الإجمالي ${Math.round(req.customerTotalEgp)} ج.م) لمغسلة ${prv.laundryName}. افتح بوابة مغسلتك لمتابعة التنفيذ.`,
          targetPage: 'sanad_laundry',
          targetTab: 'provider_portal',
          refId: req.id,
        });
      }

      setSupFeedback({
        type: 'success',
        text: prv
          ? `تم حفظ وإسناد الطلب #${req.requestNumber} إلى مغسلة «${prv.laundryName}» وإرسال إشعار فوري لصاحب المغسلة.`
          : `تم إلغاء إسناد المغسلة للطلب #${req.requestNumber}.`,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `laundryRequests/${req.id}`);
      setSupFeedback({
        type: 'error',
        text: 'تعذر حفظ إسناد المغسلة حالياً. يرجى المحاولة مجدداً.',
      });
    } finally {
      setUpdatingId(null);
    }
  }

  async function handleProviderOrderProgress(
    req: LaundryRequest,
    nextStatus: 'washing' | 'ready_for_return'
  ) {
    if (!userUid || !myProvider || myProvider.status !== 'approved') return;
    if (req.assignedProviderUid !== userUid) return;
    setPrvUpdatingOrderId(req.id);
    setPrvFeedback(null);
    try {
      await updateDoc(doc(db, 'laundryRequests', req.id), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });

      const senderUid = auth.currentUser?.uid || userUid;
      if (req.customerId) {
        await sendSanadNotification({
          recipientUid: req.customerId,
          senderUid,
          category: 'laundry',
          title:
            nextStatus === 'washing'
              ? `بدأت المغسلة غسيل وتجهيز طلبك #${req.requestNumber}`
              : `طلبك جاهز للإرجاع ✓ (#${req.requestNumber})`,
          body:
            nextStatus === 'washing'
              ? `تؤكد مغسلة ${myProvider.laundryName} استلام طلبك وبدء الغسيل والتعقيم الآن.`
              : `انتهت مغسلة ${myProvider.laundryName} من غسيل وتغليف طلبك بالكامل وجارٍ تنسيق إرجاعه إليك عبر دليفري سند.`,
          targetPage: 'sanad_laundry',
          targetTab: 'my_orders',
          refId: req.id,
        });
      }

      await sendSanadNotification({
        recipientScope: 'sanad_laundry',
        senderUid,
        category: 'laundry',
        title:
          nextStatus === 'washing'
            ? `مغسلة ${myProvider.laundryName}: بدأ الغسيل (#${req.requestNumber})`
            : `مغسلة ${myProvider.laundryName}: الطلب جاهز للإرجاع (#${req.requestNumber})`,
        body:
          nextStatus === 'washing'
            ? `حدّثت مغسلة ${myProvider.laundryName} حالة الطلب #${req.requestNumber} إلى «جارٍ الغسيل».`
            : `أنهت مغسلة ${myProvider.laundryName} تجهيز الطلب #${req.requestNumber} وهو جاهز الآن لإرسال الدليفري وإرجاعه للعميل ${req.customerName}.`,
        targetPage: 'sanad_laundry',
        targetTab: 'supervisor',
        refId: req.id,
      });

      setPrvFeedback({
        type: 'success',
        text:
          nextStatus === 'washing'
            ? `تم تحديث الطلب #${req.requestNumber} إلى «جارٍ الغسيل» وإشعار العميل والمشرف.`
            : `تم تأكيد انتهاء الطلب #${req.requestNumber} وإشعار العميل ومشرف سند لإرسال الدليفري فوراً.`,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `laundryRequests/${req.id}`);
      setPrvFeedback({
        type: 'error',
        text: 'تعذر تحديث حالة الطلب حالياً. يرجى المحاولة مجدداً.',
      });
    } finally {
      setPrvUpdatingOrderId(null);
    }
  }

  function handleExportOrdersCsv() {
    if (filteredSupRequests.length === 0) return;
    const headers = [
      'رقم الطلب',
      'اسم العميل',
      'رقم الموبايل',
      'المنطقة',
      'العنوان',
      'الفئة',
      'مستعجل',
      'المغسلة المسندة',
      'إجمالي الأصناف (ج.م)',
      'التوصيل (ج.م)',
      'الإجمالي النهائي (ج.م)',
      'طريقة الدفع',
      'موعد الاستلام',
      'الحالة',
    ];
    const rows = filteredSupRequests.map((r) => [
      r.requestNumber,
      r.customerName,
      r.customerPhone,
      r.cityArea,
      r.addressDetails,
      r.serviceCategory === 'carpets'
        ? 'سجاد'
        : r.serviceCategory === 'clothes'
          ? 'ملابس'
          : 'سجاد وملابس',
      r.isExpress ? 'نعم' : 'لا',
      r.assignedProviderName || 'غير مسند',
      r.itemsSubtotalEgp,
      r.deliveryFeeEgp,
      r.customerTotalEgp,
      PAYMENT_METHOD_LABELS[r.paymentMethod]?.label || r.paymentMethod,
      r.pickupDate,
      LAUNDRY_STATUS_META[r.status]?.labelAr || r.status,
    ]);
    downloadArabicCsv(
      `sanad-laundry-orders-${getTodayIso()}.csv`,
      headers,
      rows
    );
  }

  async function handleDeleteRequest(req: LaundryRequest) {
    if (!isSupervisor) return;
    setUpdatingId(req.id);
    try {
      await deleteDoc(doc(db, 'laundryRequests', req.id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `laundryRequests/${req.id}`);
    } finally {
      setUpdatingId(null);
    }
  }

  function toggleProviderService(svc: LaundryProviderServiceType) {
    setPrvServices((prev) => {
      if (prev.includes(svc)) {
        return prev.length > 1 ? prev.filter((s) => s !== svc) : prev;
      }
      return [...prev, svc];
    });
  }

  async function handleSaveLaundryProvider(e: React.FormEvent) {
    e.preventDefault();
    setPrvFeedback(null);
    if (!userSignedIn || !userUid) {
      onRequireAuth();
      return;
    }
    const cleanLaundryName = prvLaundryName.trim().slice(0, 120);
    const cleanOwnerName = prvOwnerName.trim().slice(0, 120);
    const cleanPhone = prvPhone.trim().slice(0, 25);
    const cleanArea = prvCoverageArea.trim().slice(0, 120);
    const cleanAddress = prvAddressDetails.trim().slice(0, 300);
    const cleanBio = prvBioNote.trim().slice(0, 500);

    if (cleanLaundryName.length < 2) {
      setPrvFeedback({ type: 'error', text: 'يرجى كتابة اسم المغسلة (حرفان على الأقل).' });
      return;
    }
    if (cleanOwnerName.length < 2) {
      setPrvFeedback({ type: 'error', text: 'يرجى كتابة اسم صاحب المغسلة أو المدير المسؤول.' });
      return;
    }
    if (cleanPhone.length < 8) {
      setPrvFeedback({ type: 'error', text: 'يرجى إدخال رقم موبايل صحيح للتواصل.' });
      return;
    }
    if (prvServices.length === 0) {
      setPrvFeedback({
        type: 'error',
        text: 'يرجى اختيار خدمة واحدة على الأقل (غسيل سجاد أو دراي كلين ملابس).',
      });
      return;
    }

    setPrvSaving(true);
    try {
      const ref = doc(db, 'laundryProviders', userUid);
      if (!myProvider) {
        await setDoc(ref, {
          uid: userUid,
          laundryName: cleanLaundryName,
          ownerName: cleanOwnerName,
          phone: cleanPhone,
          services: prvServices,
          hasOwnDelivery: prvHasOwnDelivery,
          coverageArea: cleanArea,
          addressDetails: cleanAddress,
          bioNote: cleanBio,
          available: true,
          status: 'pending' as ServiceProviderApprovalStatus,
          rejectionReason: '',
          reviewedByName: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        await sendSanadNotification({
          recipientScope: 'sanad_laundry',
          senderUid: userUid,
          category: 'laundry',
          title: `طلب إضافة مغسلة جديدة: ${cleanLaundryName}`,
          body: `تقدّم ${cleanOwnerName} (${cleanArea}) لتسجيل مغسلة ${cleanLaundryName} ضمن شركاء سند دراي كلين وسجاد. يرجى مراجعة الطلب واعتماده.`,
          targetPage: 'sanad_laundry',
          targetTab: 'supervisor',
          refId: userUid,
        });

        setPrvFeedback({
          type: 'success',
          text: 'تم تسجيل مغسلتك بنجاح وإرسال تنبيه فوري لمشرف سند دراي كلين وسجاد لمراجعة الطلب واعتماده.',
        });
      } else {
        await updateDoc(ref, {
          laundryName: cleanLaundryName,
          ownerName: cleanOwnerName,
          phone: cleanPhone,
          services: prvServices,
          hasOwnDelivery: prvHasOwnDelivery,
          coverageArea: cleanArea,
          addressDetails: cleanAddress,
          bioNote: cleanBio,
          updatedAt: serverTimestamp(),
        });
        setPrvFeedback({
          type: 'success',
          text: 'تم تحديث بيانات مغسلتك بنجاح.',
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `laundryProviders/${userUid}`);
      setPrvFeedback({
        type: 'error',
        text: 'تعذر حفظ بيانات المغسلة حالياً. يرجى التأكد من صحة البيانات والمحاولة مجدداً.',
      });
    } finally {
      setPrvSaving(false);
    }
  }

  async function handleToggleMyProviderAvailability() {
    if (!userUid || !myProvider) return;
    setPrvSaving(true);
    setPrvFeedback(null);
    try {
      await updateDoc(doc(db, 'laundryProviders', userUid), {
        available: !myProvider.available,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `laundryProviders/${userUid}`);
    } finally {
      setPrvSaving(false);
    }
  }

  async function handleDeleteMyProvider() {
    if (!userUid || !myProvider) return;
    if (myProvider.status !== 'pending' && myProvider.status !== 'rejected') return;
    setPrvSaving(true);
    setPrvFeedback(null);
    try {
      await deleteDoc(doc(db, 'laundryProviders', userUid));
      setPrvLaundryName('');
      setPrvAddressDetails('');
      setPrvBioNote('');
      setPrvFeedback({
        type: 'success',
        text: 'تم حذف طلب تسجيل المغسلة. يمكنك التقديم مجدداً في أي وقت.',
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `laundryProviders/${userUid}`);
    } finally {
      setPrvSaving(false);
    }
  }

  async function handleSupervisorProviderStatus(
    prv: LaundryProvider,
    nextStatus: 'approved' | 'rejected' | 'suspended'
  ) {
    if (!isSupervisor) return;
    const reason = (prvRejectDrafts[prv.id] || '').trim().slice(0, 300);
    if (nextStatus === 'rejected' && reason.length < 3) {
      setSupFeedback({
        type: 'error',
        text: 'يرجى كتابة سبب واضح للرفض قبل رفض تسجيل المغسلة.',
      });
      return;
    }
    setUpdatingId(prv.id);
    setSupFeedback(null);
    try {
      await updateDoc(doc(db, 'laundryProviders', prv.id), {
        status: nextStatus,
        rejectionReason: nextStatus === 'rejected' ? reason : '',
        reviewedByName: supervisorDisplayName.trim().slice(0, 120),
        available: nextStatus === 'approved',
        updatedAt: serverTimestamp(),
      });

      const senderUid = auth.currentUser?.uid || userUid || '';
      if (senderUid && prv.uid) {
        const title =
          nextStatus === 'approved'
            ? `تم اعتماد مغسلتك «${prv.laundryName}» في سند ✓`
            : nextStatus === 'rejected'
              ? `بخصوص طلب تسجيل مغسلتك «${prv.laundryName}»`
              : `تم إيقاف مغسلتك «${prv.laundryName}» مؤقتاً`;
        const body =
          nextStatus === 'approved'
            ? 'مبروك! تم قبول واعتماد مغسلتك ضمن شركاء سند دراي كلين وسجاد، وسيتواصل معك مشرف الخدمة لتنسيق استقبال الطلبات.'
            : nextStatus === 'rejected'
              ? `لم يتم اعتماد الطلب حالياً. السبب: ${reason}`
              : 'تم إيقاف استقبال الطلبات لمغسلتك مؤقتاً من قبل المشرف. يرجى التواصل مع إدارة سند.';
        await sendSanadNotification({
          recipientUid: prv.uid,
          senderUid,
          category: 'laundry',
          title,
          body,
          targetPage: 'sanad_laundry',
          targetTab: 'provider_portal',
          refId: prv.id,
        });
      }

      setSupFeedback({
        type: 'success',
        text: `تم تحديث حالة مغسلة «${prv.laundryName}» إلى «${LAUNDRY_PROVIDER_STATUS_META[nextStatus].labelAr}» وإشعار صاحب المغسلة.`,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `laundryProviders/${prv.id}`);
      setSupFeedback({
        type: 'error',
        text: 'تعذر تحديث حالة المغسلة حالياً.',
      });
    } finally {
      setUpdatingId(null);
    }
  }

  async function handleSupervisorDeleteProvider(prv: LaundryProvider) {
    if (!isSupervisor) return;
    setUpdatingId(prv.id);
    try {
      await deleteDoc(doc(db, 'laundryProviders', prv.id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `laundryProviders/${prv.id}`);
    } finally {
      setUpdatingId(null);
    }
  }

  return (
    <div dir="rtl" className="max-w-6xl mx-auto px-3 sm:px-4 pb-24 pt-3 space-y-5">
      {/* Top Back Bar */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBackToStore}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 hover:text-[#13202C] hover:border-slate-300 text-xs font-bold transition-colors cursor-pointer"
        >
          <ChevronRight className="w-4 h-4" />
          <span>العودة للمتجر</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('provider_portal')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-extrabold transition-colors cursor-pointer ${
              activeTab === 'provider_portal'
                ? 'bg-[#C86D24] border-[#C86D24] text-white'
                : 'bg-amber-50 border-amber-200 text-[#9A4E12] hover:bg-amber-100'
            }`}
          >
            <Store className="w-3.5 h-3.5" />
            <span>{myProvider ? 'إدارة مغسلتك المسجّلة' : 'صاحب مغسلة؟ سجّل مغسلتك'}</span>
            {activeProviderOrdersCount > 0 && (
              <span className="font-mono-nums px-1.5 py-0.5 rounded-full bg-emerald-600 text-white text-[10px]">
                {activeProviderOrdersCount}
              </span>
            )}
          </button>

          {isSupervisor && (
            <button
              type="button"
              onClick={() => setActiveTab('supervisor')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-800 hover:bg-indigo-100 text-xs font-extrabold transition-colors cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>لوحة المشرف والأسعار</span>
              {totalSupPendingCount > 0 && (
                <span className="font-mono-nums px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px]">
                  {totalSupPendingCount}
                </span>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Editorial Hero Banner */}
      <section className="relative overflow-hidden rounded-2xl bg-[#13202C] text-white p-5 sm:p-7 border border-slate-800 shadow-sm">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -left-24 w-72 h-72 rounded-full bg-indigo-500/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -right-16 w-64 h-64 rounded-full bg-sky-500/15 blur-3xl"
        />
        <div className="relative flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          <div className="space-y-2.5 max-w-2xl">
            <div className="inline-flex items-center gap-2 text-xs font-bold text-indigo-300">
              <Shirt className="w-4 h-4" />
              <span>خدمة سند الجديدة في مرسى مطروح</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight leading-snug">
              سند دراي كلين وغسيل سجاد — استلام وإرجاع حتى باب بيتك
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              اطلب غسيل السجاد أو الدراي كلين والملابس والبطاطين بأسعار واضحة ومحددة مسبقاً. فور
              طلبك يصلك تنبيه وتخرج عربية أو مندوب الدليفري للاستلام، وعند الانتهاء يصلك إشعار فوري
              ويرجع لك طلبك مغسولاً ومغلفاً حتى باب المنزل.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2.5 shrink-0 lg:w-80">
            <div className="rounded-xl bg-white/8 border border-white/10 p-3 text-center">
              <div className="text-indigo-300 text-[11px] font-bold">متر السجاد</div>
              <div className="font-mono-nums text-lg font-extrabold mt-0.5">
                {pricingConfig.carpetPerSqmEgp} ج.م
              </div>
            </div>
            <div className="rounded-xl bg-white/8 border border-white/10 p-3 text-center">
              <div className="text-sky-300 text-[11px] font-bold">القطعة العادية</div>
              <div className="font-mono-nums text-lg font-extrabold mt-0.5">
                {pricingConfig.regularPieceEgp} ج.م
              </div>
            </div>
            <div className="rounded-xl bg-white/8 border border-white/10 p-3 text-center">
              <div className="text-emerald-300 text-[11px] font-bold">الدليفري ذهاب وعودة</div>
              <div className="font-mono-nums text-lg font-extrabold mt-0.5">
                {pricingConfig.deliveryFeeEgp === 0 ? 'مجاني' : `${pricingConfig.deliveryFeeEgp} ج.م`}
              </div>
            </div>
          </div>
        </div>

        {/* 4-Step Flow Strip */}
        <div className="relative mt-5 pt-4 border-t border-white/10 grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
          {[
            { num: '1', title: 'اختيار الأصناف', desc: 'سجاد بالمتر أو ملابس بالقطعة بسعر محدد' },
            { num: '2', title: 'إرسال الدليفري', desc: 'تنبيه فوري للمشرف وإرسال مندوب للاستلام' },
            { num: '3', title: 'غسيل وتعقيم', desc: 'دراي كلين وكي بخار وتغليف احترافي' },
            { num: '4', title: 'تنبيه الانتهاء والإرجاع', desc: 'إشعار فوري بانتهاء الطلب ورجوعه لباب بيتك' },
          ].map((s) => (
            <div key={s.num} className="flex items-start gap-2.5">
              <span className="w-6 h-6 rounded-lg bg-indigo-500/25 border border-indigo-400/40 text-indigo-200 font-mono-nums font-extrabold flex items-center justify-center shrink-0">
                {s.num}
              </span>
              <div className="min-w-0">
                <div className="font-bold text-white">{s.title}</div>
                <div className="text-[11px] text-slate-300/90 leading-snug">{s.desc}</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Urgent Customer Banner if any order is Ready for Return / Returning */}
      {readyForReturnCustomerOrders.length > 0 && activeTab !== 'my_orders' && (
        <div className="rounded-2xl bg-emerald-50 border border-emerald-300 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <BellRing className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-extrabold text-emerald-950">
                لديك {readyForReturnCustomerOrders.length} طلب تم وانتهى من الغسيل وجاهز للرجوع إليك!
              </div>
              <p className="text-xs text-emerald-800 mt-0.5">
                افتح تبويب «طلباتي» لمتابعة الدليفري العائد بطلبك المغسول والمغلف.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('my_orders')}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold transition-colors shrink-0 cursor-pointer"
          >
            عرض طلباتي الآن
          </button>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => setActiveTab('order')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-extrabold transition-all cursor-pointer ${
            activeTab === 'order'
              ? 'bg-[#13202C] text-white shadow-xs'
              : 'bg-white border border-slate-200 text-slate-700 hover:border-slate-300'
          }`}
        >
          <Sparkles className="w-4 h-4" />
          <span>طلب غسيل جديد</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('my_orders')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-extrabold transition-all cursor-pointer ${
            activeTab === 'my_orders'
              ? 'bg-[#13202C] text-white shadow-xs'
              : 'bg-white border border-slate-200 text-slate-700 hover:border-slate-300'
          }`}
        >
          <PackageCheck className="w-4 h-4" />
          <span>طلباتي والمتابعة</span>
          {myRequests.length > 0 && (
            <span
              className={`font-mono-nums px-1.5 py-0.5 rounded-md text-[11px] font-extrabold ${
                activeTab === 'my_orders'
                  ? 'bg-white/20 text-white'
                  : 'bg-indigo-50 text-indigo-700'
              }`}
            >
              {myRequests.length}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('provider_portal')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-extrabold transition-all cursor-pointer ${
            activeTab === 'provider_portal'
              ? 'bg-[#C86D24] text-white shadow-xs'
              : 'bg-amber-50/70 border border-amber-200 text-[#9A4E12] hover:bg-amber-100'
          }`}
        >
          <Store className="w-4 h-4" />
          <span>{myProvider ? 'بوابة مغسلتك' : 'أضف مغسلتك (لأصحاب المغاسل)'}</span>
          {myProvider && (
            <span
              className={`w-2 h-2 rounded-full ${
                myProvider.status === 'approved'
                  ? 'bg-emerald-400'
                  : myProvider.status === 'pending'
                    ? 'bg-amber-400'
                    : 'bg-rose-400'
              }`}
            />
          )}
        </button>

        {isSupervisor && (
          <button
            type="button"
            onClick={() => setActiveTab('supervisor')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-extrabold transition-all cursor-pointer ${
              activeTab === 'supervisor'
                ? 'bg-indigo-700 text-white shadow-xs'
                : 'bg-indigo-50 border border-indigo-200 text-indigo-800 hover:bg-indigo-100'
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            <span>بوابة مشرف الخدمة والتحكم في الأسعار</span>
            {totalSupPendingCount > 0 && (
              <span className="font-mono-nums px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[11px] font-extrabold">
                {totalSupPendingCount}
              </span>
            )}
          </button>
        )}
      </div>

      {/* ================================================================= */}
      {/* TAB 1: NEW LAUNDRY & CARPET ORDER                                 */}
      {/* ================================================================= */}
      {activeTab === 'order' && (
        <form onSubmit={handleSubmitOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Right Column (Catalog & Prices) */}
          <div className="lg:col-span-7 space-y-4">
            {/* Live Price Notice */}
            {pricingConfig.priceNote && (
              <div className="rounded-xl bg-indigo-50 border border-indigo-200 px-4 py-3 text-xs text-indigo-900 flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-indigo-700 shrink-0 mt-0.5" />
                <div>
                  <span className="font-extrabold">قائمة أسعار معتمدة من مشرف الخدمة: </span>
                  <span>{pricingConfig.priceNote}</span>
                </div>
              </div>
            )}

            {/* Category Filter */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {[
                  { id: 'all' as const, label: 'الكل (سجاد + ملابس)' },
                  { id: 'carpets' as const, label: 'غسيل السجاد والموكيت' },
                  { id: 'clothes' as const, label: 'الدراي كلين والملابس والمفروشات' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setCatalogFilter(tab.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition-colors cursor-pointer border ${
                      catalogFilter === tab.id
                        ? 'bg-indigo-700 text-white border-indigo-700'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-indigo-300'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
              {selectedItems.length > 0 && (
                <button
                  type="button"
                  onClick={() => setQuantities({})}
                  className="text-xs font-bold text-rose-600 hover:text-rose-700 cursor-pointer"
                >
                  تصفير الاختيارات
                </button>
              )}
            </div>

            {/* Catalog Items Grid */}
            <div className="space-y-2.5">
              {visibleCatalogItems.map((item) => {
                const unitPrice = clampMoney(Number(pricingConfig[item.priceField] ?? 0), 1, 50000);
                const qty = quantities[item.itemKey] || 0;
                const isSelected = qty > 0;
                return (
                  <div
                    key={item.itemKey}
                    className={`rounded-2xl border p-4 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      isSelected
                        ? 'bg-indigo-50/60 border-indigo-400 shadow-xs'
                        : 'bg-white border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                          item.group === 'carpets'
                            ? 'bg-amber-50 border-amber-200 text-amber-700'
                            : 'bg-indigo-50 border-indigo-200 text-indigo-700'
                        }`}
                      >
                        {item.group === 'carpets' ? (
                          <Layers className="w-5 h-5" />
                        ) : (
                          <Shirt className="w-5 h-5" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-extrabold text-[#13202C]">{item.labelAr}</div>
                        <p className="text-xs text-slate-500 mt-0.5">{item.descAr}</p>
                        <div className="mt-1.5 inline-flex items-center gap-2 text-xs">
                          <span className="font-mono-nums font-extrabold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded-md">
                            {formatEGP(unitPrice)} / {item.unitLabelAr}
                          </span>
                          {isSelected && (
                            <span className="font-mono-nums font-extrabold text-emerald-700">
                              الإجمالي: {formatEGP(qty * unitPrice)}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Quantity Stepper */}
                    <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                      <button
                        type="button"
                        onClick={() => setItemQty(item.itemKey, qty - item.step)}
                        disabled={qty === 0}
                        aria-label={`تقليل ${item.labelAr}`}
                        className="w-9 h-9 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 flex items-center justify-center cursor-pointer"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <div className="w-16 text-center">
                        <input
                          type="number"
                          min={0}
                          max={500}
                          value={qty}
                          onChange={(e) => setItemQty(item.itemKey, Number(e.target.value))}
                          aria-label={`الكمية لـ ${item.labelAr}`}
                          className="w-full h-9 rounded-lg border border-slate-300 bg-white text-center font-mono-nums text-sm font-extrabold text-[#13202C] focus:outline-none focus:border-indigo-500"
                        />
                        <div className="text-[10px] font-bold text-slate-500 mt-0.5">
                          {item.unitLabelAr}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setItemQty(item.itemKey, qty + item.step)}
                        aria-label={`زيادة ${item.labelAr}`}
                        className="w-9 h-9 rounded-lg bg-indigo-700 hover:bg-indigo-800 text-white flex items-center justify-center cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Express Option */}
            <label className="flex items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50/70 p-4 cursor-pointer">
              <div className="flex items-start gap-3">
                <input
                  type="checkbox"
                  checked={isExpress}
                  onChange={(e) => setIsExpress(e.target.checked)}
                  className="mt-1 w-4 h-4 accent-amber-600 rounded"
                />
                <div>
                  <div className="text-sm font-extrabold text-amber-950 flex items-center gap-1.5">
                    <Zap className="w-4 h-4 text-amber-600" />
                    <span>خدمة الغسيل السريع (أولوية التسليم خلال 24 ساعة)</span>
                  </div>
                  <p className="text-xs text-amber-800 mt-0.5">
                    أولوية قصوى في الغسيل والكي والإرجاع للمناسبات والملابس المستعجلة
                  </p>
                </div>
              </div>
              <span className="font-mono-nums text-xs font-extrabold text-amber-900 bg-white border border-amber-200 px-2.5 py-1 rounded-lg shrink-0">
                +{formatEGP(pricingConfig.expressSurchargeEgp)}
              </span>
            </label>
          </div>

          {/* Left Column (Order Summary + Address Form) */}
          <div className="lg:col-span-5 space-y-4">
            {/* Live Price Breakdown */}
            <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs space-y-3">
              <h2 className="text-base font-extrabold text-[#13202C] flex items-center gap-2">
                <PackageCheck className="w-5 h-5 text-indigo-700" />
                <span>ملخص الطلب والسعر المحدد</span>
              </h2>

              {selectedItems.length === 0 ? (
                <p className="text-xs text-slate-500 bg-slate-50 border border-dashed border-slate-200 rounded-xl p-4 text-center">
                  اختر عدد أمتار السجاد أو قطع الملابس من القائمة لحساب السعر النهائي فوراً.
                </p>
              ) : (
                <div className="space-y-2 text-xs">
                  {selectedItems.map((it) => (
                    <div
                      key={it.itemKey}
                      className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-100"
                    >
                      <span className="text-slate-700 font-bold">
                        {it.labelAr.split('(')[0].trim()}{' '}
                        <span className="font-mono-nums text-slate-500">
                          ({it.quantity} {it.unitLabelAr} × {it.unitPriceEgp})
                        </span>
                      </span>
                      <span className="font-mono-nums font-extrabold text-[#13202C] shrink-0">
                        {formatEGP(it.lineTotalEgp)}
                      </span>
                    </div>
                  ))}

                  <div className="pt-1 space-y-1.5">
                    <div className="flex items-center justify-between text-slate-600">
                      <span>إجمالي الغسيل والدراي كلين</span>
                      <span className="font-mono-nums font-bold">{formatEGP(itemsSubtotalEgp)}</span>
                    </div>
                    {expressFeeEgp > 0 && (
                      <div className="flex items-center justify-between text-amber-700">
                        <span>خدمة الغسيل السريع (24 ساعة)</span>
                        <span className="font-mono-nums font-bold">+{formatEGP(expressFeeEgp)}</span>
                      </div>
                    )}
                    <div className="flex items-center justify-between text-slate-600">
                      <span>الدليفري (استلام من البيت + إرجاع بعد الغسيل)</span>
                      <span className="font-mono-nums font-bold">
                        {isFreeDelivery ? (
                          <span className="text-emerald-700 font-extrabold">مجاني ✓</span>
                        ) : (
                          formatEGP(deliveryFeeEgp)
                        )}
                      </span>
                    </div>
                    {!isFreeDelivery && pricingConfig.freeDeliveryMinEgp > 0 && (
                      <div className="text-[11px] text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1.5">
                        أضف بقيمة{' '}
                        <span className="font-mono-nums font-extrabold">
                          {formatEGP(Math.max(0, pricingConfig.freeDeliveryMinEgp - itemsSubtotalEgp))}
                        </span>{' '}
                        للحصول على توصيل استلام وإرجاع مجاني!
                      </div>
                    )}
                    <div className="flex items-center justify-between pt-2.5 border-t border-slate-200 text-base font-extrabold text-[#13202C]">
                      <span>الإجمالي النهائي</span>
                      <span className="font-mono-nums text-indigo-700">
                        {formatEGP(customerTotalEgp)}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Pickup & Customer Details */}
            <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs space-y-3.5">
              <h3 className="text-sm font-extrabold text-[#13202C] flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[#C86D24]" />
                <span>بيانات استلام وإرجاع الدليفري</span>
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">الاسم الكامل</label>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="اكتب اسمك"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">رقم الموبايل</label>
                  <input
                    type="tel"
                    required
                    dir="ltr"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="01xxxxxxxxx"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm text-right font-mono-nums focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    المنطقة في مرسى مطروح
                  </label>
                  <select
                    value={cityArea}
                    onChange={(e) => setCityArea(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:border-indigo-500"
                  >
                    {APARTMENT_AREAS_LIST.map((area) => (
                      <option key={area} value={area}>
                        {area}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    تاريخ استلام الدليفري
                  </label>
                  <input
                    type="date"
                    min={getTodayIso()}
                    value={pickupDate}
                    onChange={(e) => setPickupDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono-nums focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  الفترة المفضلة لوصول الدليفري
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {SLOT_OPTIONS.map((slot) => (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => setPickupTimeSlot(slot)}
                      className={`px-3 py-2 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                        pickupTimeSlot === slot
                          ? 'bg-indigo-700 text-white border-indigo-700'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-indigo-300'
                      }`}
                    >
                      {OCCASION_DELIVERY_SLOT_LABELS[slot].ar}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  العنوان التفصيلي (الشارع، العمارة، الدور)
                </label>
                <input
                  type="text"
                  required
                  value={addressDetails}
                  onChange={(e) => setAddressDetails(e.target.value)}
                  placeholder="مثال: شارع الإسكندرية بجوار ... عمارة 5 الدور الثالث"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-indigo-500"
                />
              </div>

              <ServicePaymentSelector
                paymentMethod={paymentMethod}
                onChangePaymentMethod={setPaymentMethod}
                transferState={transferDraft}
                onChangeTransferState={setTransferDraft}
                amountEgp={customerTotalEgp}
                allowEmployeeCredit={true}
                isVerifiedEmployee={isVerifiedEmployee}
                label="طريقة الدفع"
              />

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  ملاحظات إضافية (اختياري)
                </label>
                <textarea
                  rows={2}
                  value={customerNotes}
                  onChange={(e) => setCustomerNotes(e.target.value)}
                  placeholder="مثال: عدد قطع السجاد، وجود بقع معينة، أو تفضيل كي بدون نشا..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-indigo-500"
                />
              </div>

              {submitError && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs font-bold text-rose-800 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{submitError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || selectedItems.length === 0}
                className="w-full py-3.5 rounded-xl bg-indigo-700 hover:bg-indigo-800 disabled:bg-slate-300 text-white text-sm font-extrabold shadow-sm transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <Bike className="w-4 h-4" />
                <span>
                  {!userSignedIn
                    ? 'سجّل الدخول لإرسال طلب الغسيل'
                    : submitting
                      ? 'جارٍ إرسال الطلب وتنبيه المشرف...'
                      : `تأكيد الطلب وإرسال تنبيه للمشرف (${formatEGP(customerTotalEgp)})`}
                </span>
              </button>
            </div>
          </div>
        </form>
      )}

      {/* ================================================================= */}
      {/* TAB 2: CUSTOMER ORDERS & LIVE TRACKING                            */}
      {/* ================================================================= */}
      {activeTab === 'my_orders' && (
        <div className="space-y-4">
          {submitSuccess && (
            <div className="rounded-2xl bg-emerald-50 border border-emerald-300 p-4 text-sm font-bold text-emerald-900 flex items-center gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              <span>{submitSuccess}</span>
            </div>
          )}

          {!userSignedIn ? (
            <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center space-y-3">
              <p className="text-sm font-bold text-slate-700">
                سجّل الدخول لمتابعة طلبات الدراي كلين والسجاد ومعرفة موعد وصول الدليفري.
              </p>
              <button
                type="button"
                onClick={onRequireAuth}
                className="px-5 py-2.5 rounded-xl bg-[#13202C] text-white text-xs font-extrabold cursor-pointer"
              >
                تسجيل الدخول
              </button>
            </div>
          ) : myRequests.length === 0 ? (
            <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center space-y-3">
              <Shirt className="w-10 h-10 text-slate-300 mx-auto" />
              <div className="text-base font-extrabold text-[#13202C]">
                لا توجد طلبات دراي كلين أو سجاد بعد
              </div>
              <p className="text-xs text-slate-500">
                اختر السجاد أو الملابس التي تريد غسلها وسيتحرك الدليفري لاستلامها وإرجاعها لك.
              </p>
              <button
                type="button"
                onClick={() => setActiveTab('order')}
                className="px-5 py-2.5 rounded-xl bg-indigo-700 text-white text-xs font-extrabold cursor-pointer"
              >
                اطلب غسيل الآن
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {myRequests.map((req) => {
                const meta = LAUNDRY_STATUS_META[req.status];
                const stepIdx = meta.stepIndex;
                const ratingDraft = ratingDrafts[req.id] || {
                  stars: 5,
                  note: '',
                  saving: false,
                };
                return (
                  <div
                    key={req.id}
                    className={`rounded-2xl bg-white border p-5 shadow-xs space-y-4 ${
                      req.status === 'ready_for_return' || req.status === 'return_dispatched'
                        ? 'border-emerald-400 ring-2 ring-emerald-100'
                        : 'border-slate-200'
                    }`}
                  >
                    {/* Header */}
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono-nums text-sm font-extrabold text-[#13202C]">
                            #{req.requestNumber}
                          </span>
                          <span
                            className={`px-2.5 py-0.5 rounded-lg border text-xs font-extrabold ${meta.bgClass} ${meta.textClass}`}
                          >
                            {meta.labelAr}
                          </span>
                          <span className="text-[11px] font-bold text-slate-500">
                            {getCategoryLabelAr(req.serviceCategory)}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 mt-1">{meta.shortDescAr}</p>
                        <div className="text-[11px] text-slate-500 mt-1 flex items-center gap-3 flex-wrap">
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="w-3.5 h-3.5" />
                            موعد الاستلام: {req.pickupDate} ·{' '}
                            {OCCASION_DELIVERY_SLOT_LABELS[req.pickupTimeSlot]?.ar}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5" />
                            {formatArabicDate(req.createdAt)}
                          </span>
                        </div>
                        <ServicePaymentStatusBadge
                          serviceType="laundry"
                          requestId={req.id}
                          requestNumber={req.requestNumber}
                          paymentMethod={req.paymentMethod}
                          amountEgp={req.customerTotalEgp}
                          customerId={req.customerId}
                          customerName={req.customerName}
                          customerPhone={req.customerPhone}
                          customerEmail={userProfile?.email || ''}
                          customerAddress={`${req.cityArea} - ${req.addressDetails}`}
                        />
                      </div>
                      <div className="text-left">
                        <div className="font-mono-nums text-lg font-extrabold text-indigo-700">
                          {formatEGP(req.customerTotalEgp)}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {req.deliveryFeeEgp === 0
                            ? 'توصيل مجاني'
                            : `شامل الدليفري (${req.deliveryFeeEgp} ج.م)`}
                        </div>
                      </div>
                    </div>

                    {/* Visual 6-Step Progress Bar */}
                    {req.status !== 'cancelled' && (
                      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 pt-2">
                        {TIMELINE_STEPS.map((st, idx) => {
                          const done = stepIdx >= idx;
                          const current = stepIdx === idx;
                          return (
                            <div
                              key={st.status}
                              className={`rounded-xl border px-2 py-2 text-center transition-colors ${
                                current
                                  ? 'bg-indigo-700 text-white border-indigo-700 shadow-xs'
                                  : done
                                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                    : 'bg-slate-50 text-slate-400 border-slate-200'
                              }`}
                            >
                              <div className="font-mono-nums text-[10px] font-extrabold">
                                {done && !current ? '✓' : idx + 1}
                              </div>
                              <div className="text-[10px] font-bold leading-tight mt-0.5">
                                {st.label}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Prominent Finished Notification Callout */}
                    {req.status === 'ready_for_return' && (
                      <div className="rounded-xl bg-emerald-50 border border-emerald-300 p-3.5 text-xs font-extrabold text-emerald-900 flex items-center gap-2.5">
                        <BellRing className="w-5 h-5 text-emerald-600 shrink-0" />
                        <span>
                          بشرى سارة! طلبك تم وانتهى من الغسيل والتغليف بالكامل، وسيتم إرسال
                          الدليفري لإرجاعه إليك قريباً.
                        </span>
                      </div>
                    )}

                    {/* Courier Info Cards */}
                    {(req.pickupCourierName || req.returnCourierName) && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {req.pickupCourierName && (
                          <div className="rounded-xl bg-sky-50 border border-sky-200 p-3 flex items-center justify-between gap-2">
                            <div className="text-xs">
                              <div className="font-bold text-sky-900 flex items-center gap-1.5">
                                <Bike className="w-4 h-4 text-sky-700" />
                                <span>دليفري الاستلام: {req.pickupCourierName}</span>
                              </div>
                              {req.pickupCourierPhone && (
                                <div className="font-mono-nums text-sky-700 mt-0.5">
                                  {req.pickupCourierPhone}
                                </div>
                              )}
                            </div>
                            {req.pickupCourierPhone && (
                              <div className="flex items-center gap-1.5">
                                <a
                                  href={`tel:${req.pickupCourierPhone}`}
                                  className="p-2 rounded-lg bg-white border border-sky-200 text-sky-800 hover:bg-sky-100"
                                  title="اتصال بالدليفري"
                                >
                                  <Phone className="w-3.5 h-3.5" />
                                </a>
                                <a
                                  href={toWhatsappHref(
                                    req.pickupCourierPhone,
                                    `مرحباً، بخصوص استلام طلب الدراي كلين #${req.requestNumber}`
                                  )}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="p-2 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700"
                                  title="واتساب"
                                >
                                  <MessageCircle className="w-3.5 h-3.5" />
                                </a>
                              </div>
                            )}
                          </div>
                        )}

                        {req.returnCourierName &&
                          (req.status === 'return_dispatched' || req.status === 'completed') && (
                            <div className="rounded-xl bg-teal-50 border border-teal-200 p-3 flex items-center justify-between gap-2">
                              <div className="text-xs">
                                <div className="font-bold text-teal-900 flex items-center gap-1.5">
                                  <Truck className="w-4 h-4 text-teal-700" />
                                  <span>دليفري الإرجاع: {req.returnCourierName}</span>
                                </div>
                                {req.returnCourierPhone && (
                                  <div className="font-mono-nums text-teal-700 mt-0.5">
                                    {req.returnCourierPhone}
                                  </div>
                                )}
                              </div>
                              {req.returnCourierPhone && (
                                <div className="flex items-center gap-1.5">
                                  <a
                                    href={`tel:${req.returnCourierPhone}`}
                                    className="p-2 rounded-lg bg-white border border-teal-200 text-teal-800 hover:bg-teal-100"
                                    title="اتصال بدليفري الإرجاع"
                                  >
                                    <Phone className="w-3.5 h-3.5" />
                                  </a>
                                  <a
                                    href={toWhatsappHref(
                                      req.returnCourierPhone,
                                      `مرحباً، بخصوص إرجاع طلب الدراي كلين #${req.requestNumber}`
                                    )}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="p-2 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700"
                                    title="واتساب"
                                  >
                                    <MessageCircle className="w-3.5 h-3.5" />
                                  </a>
                                </div>
                              )}
                            </div>
                          )}
                      </div>
                    )}

                    {/* Items Summary */}
                    <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-1.5 text-xs">
                      <div className="font-extrabold text-slate-700">الأصناف المطلوبة:</div>
                      <div className="flex flex-wrap gap-2">
                        {req.items.map((it, i) => (
                          <span
                            key={`${it.itemKey}-${i}`}
                            className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-slate-800 font-bold"
                          >
                            {it.labelAr.split('(')[0].trim()} · {it.quantity} {it.unitLabelAr} (
                            {formatEGP(it.lineTotalEgp)})
                          </span>
                        ))}
                      </div>
                      {req.supervisorNote && (
                        <div className="pt-1.5 text-indigo-800 font-bold">
                          ملاحظة المشرف: {req.supervisorNote}
                        </div>
                      )}
                    </div>

                    {/* Customer Cancel or Rating */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      {req.status === 'pending_review' && (
                        <button
                          type="button"
                          disabled={updatingId === req.id}
                          onClick={() => handleCancelCustomerRequest(req)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 text-xs font-bold cursor-pointer"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>إلغاء الطلب</span>
                        </button>
                      )}

                      {req.status === 'completed' && req.customerRating === 0 && (
                        <div className="w-full rounded-xl bg-amber-50 border border-amber-200 p-3 space-y-2">
                          <div className="text-xs font-extrabold text-amber-950">
                            قيّم تجربتك مع سند دراي كلين وسجاد:
                          </div>
                          <div className="flex items-center gap-1.5">
                            {[1, 2, 3, 4, 5].map((star) => (
                              <button
                                key={star}
                                type="button"
                                onClick={() =>
                                  setRatingDrafts((prev) => ({
                                    ...prev,
                                    [req.id]: { ...ratingDraft, stars: star },
                                  }))
                                }
                                className="p-1 cursor-pointer"
                              >
                                <Star
                                  className={`w-5 h-5 ${
                                    star <= ratingDraft.stars
                                      ? 'fill-amber-500 text-amber-500'
                                      : 'text-slate-300'
                                  }`}
                                />
                              </button>
                            ))}
                          </div>
                          <div className="flex gap-2">
                            <input
                              type="text"
                              value={ratingDraft.note}
                              onChange={(e) =>
                                setRatingDrafts((prev) => ({
                                  ...prev,
                                  [req.id]: { ...ratingDraft, note: e.target.value },
                                }))
                              }
                              placeholder="أضف تعليقاً اختيارياً عن جودة الغسيل والتوصيل..."
                              className="flex-1 px-3 py-1.5 rounded-lg border border-amber-300 bg-white text-xs"
                            />
                            <button
                              type="button"
                              disabled={ratingDraft.saving}
                              onClick={() => handleSubmitCustomerRating(req)}
                              className="px-4 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold cursor-pointer"
                            >
                              إرسال التقييم
                            </button>
                          </div>
                        </div>
                      )}

                      {req.customerRating > 0 && (
                        <div className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-700 bg-amber-50 border border-amber-200 px-3 py-1 rounded-lg">
                          <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                          <span>تقييمك: {req.customerRating}/5</span>
                          {req.customerRatingNote && (
                            <span className="text-slate-600">— {req.customerRatingNote}</span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 2B: LAUNDRY OWNER PARTNER PORTAL (أضف مغسلتك)                  */}
      {/* ================================================================= */}
      {activeTab === 'provider_portal' && (
        <div className="space-y-5">
          {/* Partner Banner */}
          <div className="rounded-2xl bg-gradient-to-l from-[#13202C] to-[#1E3346] text-white p-5 sm:p-6 border border-slate-700 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1.5 max-w-2xl">
              <div className="inline-flex items-center gap-2 text-xs font-extrabold text-amber-300">
                <Store className="w-4 h-4" />
                <span>بوابة أصحاب المغاسل وشركاء سند دراي كلين وسجاد</span>
              </div>
              <h2 className="font-display text-xl sm:text-2xl font-extrabold">
                هل لديك مغسلة ملابس، دراي كلين، أو مغسلة سجاد في مطروح؟
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                سجّل مغسلتك الآن مجاناً لتنضم لشبكة شركاء سند. يقوم مشرف الخدمة بمراجعة بياناتك
                واعتمادك، وتوجيه طلبات غسيل السجاد والدراي كلين إليك مع إمكانية الاستعانة بدليفري سند
                أو دليفري مغسلتك الخاص.
              </p>
            </div>
            {myProvider && (
              <div
                className={`rounded-xl border px-4 py-3 text-xs font-extrabold shrink-0 ${
                  LAUNDRY_PROVIDER_STATUS_META[myProvider.status].badgeClass
                }`}
              >
                <div>حالة المغسلة: {LAUNDRY_PROVIDER_STATUS_META[myProvider.status].labelAr}</div>
                {myProvider.reviewedByName && (
                  <div className="text-[11px] font-bold opacity-80 mt-0.5">
                    المراجع: {myProvider.reviewedByName}
                  </div>
                )}
              </div>
            )}
          </div>

          {!userSignedIn ? (
            <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center space-y-3">
              <Store className="w-10 h-10 text-[#C86D24] mx-auto" />
              <h3 className="text-base font-extrabold text-[#13202C]">
                سجّل دخولك أولاً لإضافة مغسلتك ومتابعة حالة الاعتماد
              </h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                يُربط ملف المغسلة بحسابك على سند حتى تصلك تنبيهات الموافقة وتتمكن من تحديث جاهزية
                مغسلتك في أي وقت.
              </p>
              <button
                type="button"
                onClick={onRequireAuth}
                className="px-5 py-2.5 rounded-xl bg-[#13202C] hover:bg-slate-800 text-white text-sm font-extrabold cursor-pointer"
              >
                تسجيل الدخول / إنشاء حساب
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Current Status Card if already registered */}
              {myProvider && (
                <div
                  className={`rounded-2xl border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                    LAUNDRY_PROVIDER_STATUS_META[myProvider.status].badgeClass
                  }`}
                >
                  <div className="space-y-1">
                    <div className="text-sm font-extrabold">
                      {myProvider.laundryName} —{' '}
                      {LAUNDRY_PROVIDER_STATUS_META[myProvider.status].labelAr}
                    </div>
                    <p className="text-xs leading-relaxed opacity-90">
                      {LAUNDRY_PROVIDER_STATUS_META[myProvider.status].descAr}
                    </p>
                    {myProvider.status === 'rejected' && myProvider.rejectionReason && (
                      <div className="text-xs font-extrabold text-rose-800 pt-1">
                        سبب الرفض: {myProvider.rejectionReason}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {myProvider.status === 'approved' && (
                      <button
                        type="button"
                        disabled={prvSaving}
                        onClick={handleToggleMyProviderAvailability}
                        className={`px-4 py-2 rounded-xl text-xs font-extrabold border transition-colors cursor-pointer ${
                          myProvider.available
                            ? 'bg-emerald-600 text-white border-emerald-600 hover:bg-emerald-700'
                            : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                        }`}
                      >
                        {myProvider.available
                          ? 'المغسلة متاحة لاستقبال الطلبات ✓'
                          : 'المغسلة مغلقة مؤقتاً (اضغط للتفعيل)'}
                      </button>
                    )}

                    {(myProvider.status === 'pending' || myProvider.status === 'rejected') && (
                      confirmDeleteKey === 'my_provider' ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={prvSaving}
                            onClick={() => {
                              setConfirmDeleteKey(null);
                              void handleDeleteMyProvider();
                            }}
                            className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>تأكيد الحذف</span>
                          </button>
                          <button
                            type="button"
                            disabled={prvSaving}
                            onClick={() => setConfirmDeleteKey(null)}
                            className="px-2.5 py-2 rounded-xl bg-white border border-slate-300 text-slate-700 text-xs font-bold cursor-pointer"
                          >
                            إلغاء
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={prvSaving}
                          onClick={() => setConfirmDeleteKey('my_provider')}
                          className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-white/80 hover:bg-white border border-rose-300 text-rose-700 text-xs font-bold cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>حذف الطلب</span>
                        </button>
                      )
                    )}
                  </div>
                </div>
              )}

              {/* Live Assigned Orders Dashboard for Approved Laundry Owners */}
              {myProvider?.status === 'approved' && (
                <div className="rounded-2xl bg-white border border-indigo-200 p-5 shadow-xs space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                    <div>
                      <h3 className="text-base font-extrabold text-[#13202C] flex items-center gap-2">
                        <PackageCheck className="w-5 h-5 text-indigo-700" />
                        <span>الطلبات المسندة لمغسلتك ({providerOrders.length})</span>
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        تظهر هنا فوراً كل الطلبات التي يُسندها مشرف سند لمغسلة {myProvider.laundryName}، ويمكنك تحديث حالة التجهيز ليصل تنبيه فوري للعميل والمشرف.
                      </p>
                    </div>
                    {activeProviderOrdersCount > 0 && (
                      <span className="px-2.5 py-1 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-800 text-xs font-extrabold">
                        {activeProviderOrdersCount} طلب قيد التنفيذ
                      </span>
                    )}
                  </div>

                  {providerOrders.length === 0 ? (
                    <div className="rounded-xl bg-slate-50 border border-slate-200 p-6 text-center text-xs font-bold text-slate-500">
                      لا توجد طلبات مسندة لمغسلتك حالياً. عند إسناد أي طلب جديد سيصلك إشعار فوري ويظهر هنا مباشرة.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {providerOrders.map((ord) => {
                        const stMeta = LAUNDRY_STATUS_META[ord.status];
                        const isBusyOrd = prvUpdatingOrderId === ord.id;
                        return (
                          <div
                            key={ord.id}
                            className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-3"
                          >
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div className="space-y-1">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="font-mono-nums text-sm font-extrabold text-[#13202C]">
                                    #{ord.requestNumber}
                                  </span>
                                  <span
                                    className={`px-2 py-0.5 rounded-lg border text-[11px] font-extrabold ${stMeta.bgClass} ${stMeta.textClass}`}
                                  >
                                    {stMeta.labelAr}
                                  </span>
                                  {ord.isExpress && (
                                    <span className="px-2 py-0.5 rounded-lg bg-amber-100 text-amber-900 text-[11px] font-extrabold">
                                      مستعجل 24 ساعة
                                    </span>
                                  )}
                                </div>
                                <div className="text-xs font-extrabold text-slate-800">
                                  العميل: {ord.customerName} —{' '}
                                  <a
                                    href={`tel:${ord.customerPhone}`}
                                    className="font-mono-nums text-indigo-700 hover:underline"
                                  >
                                    {ord.customerPhone}
                                  </a>
                                </div>
                                <div className="text-xs text-slate-600">
                                  <MapPin className="w-3.5 h-3.5 inline ml-1 text-[#C86D24]" />
                                  {ord.cityArea} — {ord.addressDetails}
                                </div>
                                <div className="text-[11px] text-slate-500">
                                  موعد الاستلام: {ord.pickupDate} ({OCCASION_DELIVERY_SLOT_LABELS[ord.pickupTimeSlot]?.ar}) · الإجمالي:{' '}
                                  <strong className="text-slate-900">{formatEGP(ord.customerTotalEgp)}</strong>
                                </div>
                              </div>

                              <a
                                href={toWhatsappHref(
                                  ord.customerPhone,
                                  `مرحباً ${ord.customerName}، معك مغسلة ${myProvider.laundryName} (شريك سند) بخصوص طلبك #${ord.requestNumber}`
                                )}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shrink-0"
                              >
                                <MessageCircle className="w-3.5 h-3.5" />
                                <span>واتساب العميل</span>
                              </a>
                            </div>

                            <div>
                              <ProviderCollectionBadge
                                paymentMethod={ord.paymentMethod}
                                amountEgp={ord.customerTotalEgp}
                                serviceType="laundry"
                                requestId={ord.id}
                              />
                            </div>

                            <div className="flex flex-wrap gap-1.5 text-[11px]">
                              {ord.items.map((it, idx) => (
                                <span
                                  key={`${it.itemKey}-${idx}`}
                                  className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 font-bold text-slate-800"
                                >
                                  {it.labelAr.split('(')[0].trim()}: {it.quantity} {it.unitLabelAr}
                                </span>
                              ))}
                            </div>

                            {ord.supervisorNote && (
                              <div className="text-[11px] font-bold text-indigo-900 bg-indigo-50 border border-indigo-200 rounded-lg px-3 py-1.5">
                                ملاحظة مشرف سند: {ord.supervisorNote}
                              </div>
                            )}

                            {(ord.status === 'pending_review' ||
                              ord.status === 'pickup_dispatched' ||
                              ord.status === 'washing') && (
                              <div className="flex flex-wrap items-center gap-2 pt-1">
                                {(ord.status === 'pending_review' ||
                                  ord.status === 'pickup_dispatched') && (
                                  <button
                                    type="button"
                                    disabled={isBusyOrd}
                                    onClick={() => handleProviderOrderProgress(ord, 'washing')}
                                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
                                  >
                                    <Sparkles className="w-3.5 h-3.5" />
                                    <span>
                                      {isBusyOrd ? 'جارٍ التحديث...' : 'تأكيد الاستلام وبدء الغسيل'}
                                    </span>
                                  </button>
                                )}

                                {ord.status === 'washing' && (
                                  <button
                                    type="button"
                                    disabled={isBusyOrd}
                                    onClick={() => handleProviderOrderProgress(ord, 'ready_for_return')}
                                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
                                  >
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    <span>
                                      {isBusyOrd
                                        ? 'جارٍ التحديث...'
                                        : 'تم الانتهاء ✓ جاهز للرجوع للعميل'}
                                    </span>
                                  </button>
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

              {/* Registration / Edit Form */}
              <form
                onSubmit={handleSaveLaundryProvider}
                className="rounded-2xl bg-white border border-slate-200 p-5 sm:p-6 shadow-xs space-y-5"
              >
                <div className="border-b border-slate-100 pb-3">
                  <h3 className="text-base font-extrabold text-[#13202C]">
                    {myProvider ? 'تحديث بيانات مغسلتك' : 'نموذج تسجيل مغسلة جديدة في سند'}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    تُحفظ بيانات التواصل بسرية تامة ولا تظهر إلا لصاحب المغسلة ومشرف خدمة سند دراي
                    كلين وسجاد.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-extrabold text-slate-700 mb-1">
                      اسم المغسلة التجاري *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={120}
                      value={prvLaundryName}
                      onChange={(e) => setPrvLaundryName(e.target.value)}
                      placeholder="مثال: مغسلة النور للدراي كلين وغسيل السجاد"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-extrabold text-slate-700 mb-1">
                      اسم صاحب المغسلة / المسؤول *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={120}
                      value={prvOwnerName}
                      onChange={(e) => setPrvOwnerName(e.target.value)}
                      placeholder="الاسم الثلاثي لصاحب المغسلة"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-extrabold text-slate-700 mb-1">
                      رقم الموبايل / واتساب للتشغيل *
                    </label>
                    <input
                      type="tel"
                      dir="ltr"
                      required
                      maxLength={25}
                      value={prvPhone}
                      onChange={(e) => setPrvPhone(e.target.value)}
                      placeholder="01xxxxxxxxx"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono-nums text-right focus:outline-none focus:border-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-extrabold text-slate-700 mb-1">
                      المنطقة الأساسية في مطروح *
                    </label>
                    <select
                      value={prvCoverageArea}
                      onChange={(e) => setPrvCoverageArea(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:border-indigo-500"
                    >
                      {APARTMENT_AREAS_LIST.map((area) => (
                        <option key={area} value={area}>
                          {area}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="md:col-span-2">
                    <label className="block text-xs font-extrabold text-slate-700 mb-1">
                      عنوان المغسلة بالتفصيل
                    </label>
                    <input
                      type="text"
                      maxLength={300}
                      value={prvAddressDetails}
                      onChange={(e) => setPrvAddressDetails(e.target.value)}
                      placeholder="الشارع، علامة مميزة، مواعيد العمل اليومية..."
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>

                {/* Services Offered */}
                <div className="space-y-2">
                  <label className="block text-xs font-extrabold text-slate-700">
                    التخصصات المتوفرة في مغسلتك (اختر خدمة واحدة أو الاثنتين) *
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => toggleProviderService('carpets')}
                      className={`p-3.5 rounded-xl border text-right flex items-center justify-between gap-3 transition-all cursor-pointer ${
                        prvServices.includes('carpets')
                          ? 'bg-amber-50 border-amber-400 text-amber-950'
                          : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <Layers className="w-5 h-5 text-amber-700 shrink-0" />
                        <div>
                          <div className="text-xs font-extrabold">غسيل سجاد وموكيت</div>
                          <div className="text-[11px] opacity-80">
                            سجاد عادي، حرير، موكيت، تجفيف وتغليف
                          </div>
                        </div>
                      </div>
                      <CheckCircle2
                        className={`w-5 h-5 shrink-0 ${
                          prvServices.includes('carpets') ? 'text-amber-600' : 'text-slate-300'
                        }`}
                      />
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleProviderService('clothes')}
                      className={`p-3.5 rounded-xl border text-right flex items-center justify-between gap-3 transition-all cursor-pointer ${
                        prvServices.includes('clothes')
                          ? 'bg-indigo-50 border-indigo-400 text-indigo-950'
                          : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <Shirt className="w-5 h-5 text-indigo-700 shrink-0" />
                        <div>
                          <div className="text-xs font-extrabold">دراي كلين وملابس ومفروشات</div>
                          <div className="text-[11px] opacity-80">
                            بدل، فساتين، ملابس، بطاطين، لحاف، ستائر
                          </div>
                        </div>
                      </div>
                      <CheckCircle2
                        className={`w-5 h-5 shrink-0 ${
                          prvServices.includes('clothes') ? 'text-indigo-600' : 'text-slate-300'
                        }`}
                      />
                    </button>
                  </div>
                </div>

                {/* Delivery Capability Toggle */}
                <label className="flex items-start gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={prvHasOwnDelivery}
                    onChange={(e) => setPrvHasOwnDelivery(e.target.checked)}
                    className="mt-0.5 w-4 h-4 accent-indigo-700"
                  />
                  <div>
                    <div className="text-xs font-extrabold text-[#13202C]">
                      لدينا دليفري / سيارة خاصة لاستلام وإرجاع السجاد والملابس
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      في حال عدم التحديد، يتولى مشرف سند تنسيق الاستلام والإرجاع عبر مناديب سند.
                    </div>
                  </div>
                </label>

                <div>
                  <label className="block text-xs font-extrabold text-slate-700 mb-1">
                    نبذة عن المغسلة والمعدات (اختياري)
                  </label>
                  <textarea
                    rows={3}
                    maxLength={500}
                    value={prvBioNote}
                    onChange={(e) => setPrvBioNote(e.target.value)}
                    placeholder="مثال: ماكينات غسيل سجاد أوتوماتيك، مكواة بخار إيطالي، تسليم خلال 24-48 ساعة..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-indigo-500"
                  />
                </div>

                {prvFeedback && (
                  <div
                    className={`rounded-xl border p-3.5 text-xs font-bold flex items-center gap-2 ${
                      prvFeedback.type === 'success'
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                        : 'bg-rose-50 border-rose-300 text-rose-800'
                    }`}
                  >
                    {prvFeedback.type === 'success' ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    ) : (
                      <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                    )}
                    <span>{prvFeedback.text}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={prvSaving}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-sm font-extrabold shadow-xs transition-colors cursor-pointer"
                >
                  <Store className="w-4 h-4" />
                  <span>
                    {prvSaving
                      ? 'جارٍ الحفظ...'
                      : myProvider
                        ? 'حفظ تعديلات بيانات المغسلة'
                        : 'إرسال طلب إضافة المغسلة في سند'}
                  </span>
                </button>
              </form>
            </div>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 3: DEDICATED SERVICE SUPERVISOR WORKSPACE                     */}
      {/* ================================================================= */}
      {activeTab === 'supervisor' && isSupervisor && (
        <div className="space-y-4">
          {/* Supervisor Sub-tabs */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSupSection('orders')}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-extrabold border transition-colors cursor-pointer ${
                supSection === 'orders'
                  ? 'bg-indigo-700 text-white border-indigo-700'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-indigo-300'
              }`}
            >
              <Bike className="w-4 h-4" />
              <span>إدارة الطلبات وإرسال الدليفري</span>
              {pendingSupCount > 0 && (
                <span className="font-mono-nums px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px]">
                  {pendingSupCount} جديد
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setSupSection('providers')}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-extrabold border transition-colors cursor-pointer ${
                supSection === 'providers'
                  ? 'bg-indigo-700 text-white border-indigo-700'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-indigo-300'
              }`}
            >
              <Store className="w-4 h-4" />
              <span>المغاسل المسجّلة وطلبات الانضمام</span>
              <span className="font-mono-nums px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-800 text-[10px]">
                {allProviders.length}
              </span>
              {pendingProvidersCount > 0 && (
                <span className="font-mono-nums px-1.5 py-0.5 rounded-full bg-amber-500 text-white text-[10px]">
                  {pendingProvidersCount} بانتظار الاعتماد
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setPricingDraft(pricingConfig);
                setSupSection('pricing');
              }}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-extrabold border transition-colors cursor-pointer ${
                supSection === 'pricing'
                  ? 'bg-indigo-700 text-white border-indigo-700'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-indigo-300'
              }`}
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span>التحكم الكامل في أسعار السجاد والملابس</span>
            </button>
          </div>

          {supFeedback && (
            <div
              className={`rounded-xl border p-3.5 text-xs font-bold flex items-center gap-2 ${
                supFeedback.type === 'success'
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                  : 'bg-rose-50 border-rose-300 text-rose-800'
              }`}
            >
              {supFeedback.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              )}
              <span>{supFeedback.text}</span>
            </div>
          )}

          {/* SUB-SECTION A: SUPERVISOR PRICING CONTROL PANEL */}
          {supSection === 'pricing' && (
            <form
              onSubmit={handleSavePricing}
              className="rounded-2xl bg-white border border-slate-200 p-5 sm:p-6 shadow-xs space-y-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <h2 className="text-base font-extrabold text-[#13202C]">
                    التحكم في أسعار خدمة الدراي كلين وغسيل السجاد
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    أي تعديل تحفظه هنا ينعكس فوراً في صفحة الطلب لجميع العملاء.
                    {pricingConfig.updatedByName && (
                      <span className="mr-2 text-indigo-700 font-bold">
                        آخر تحديث بواسطة: {pricingConfig.updatedByName} (
                        {formatArabicDate(pricingConfig.updatedAt)})
                      </span>
                    )}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPricingDraft(DEFAULT_LAUNDRY_PRICING_CONFIG)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>استعادة الافتراضي</span>
                </button>
              </div>

              {/* Price Inputs Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {LAUNDRY_CATALOG_ITEMS.map((item) => (
                  <div
                    key={item.priceField}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2"
                  >
                    <label className="block text-xs font-extrabold text-[#13202C]">
                      {item.labelAr}
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min={1}
                        max={10000}
                        value={pricingDraft[item.priceField]}
                        onChange={(e) =>
                          setPricingDraft((prev) => ({
                            ...prev,
                            [item.priceField]: Number(e.target.value),
                          }))
                        }
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-mono-nums text-sm font-extrabold text-indigo-800 focus:outline-none focus:border-indigo-500"
                      />
                      <span className="text-xs font-bold text-slate-500 shrink-0">
                        ج.م / {item.unitLabelAr}
                      </span>
                    </div>
                  </div>
                ))}

                {/* Delivery Fee */}
                <div className="rounded-xl border border-sky-200 bg-sky-50/60 p-3.5 space-y-2">
                  <label className="block text-xs font-extrabold text-sky-950">
                    رسوم الدليفري (استلام + إرجاع ذهاب وعودة)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={0}
                      max={5000}
                      value={pricingDraft.deliveryFeeEgp}
                      onChange={(e) =>
                        setPricingDraft((prev) => ({
                          ...prev,
                          deliveryFeeEgp: Number(e.target.value),
                        }))
                      }
                      className="w-full px-3 py-2 rounded-lg border border-sky-300 bg-white font-mono-nums text-sm font-extrabold text-sky-900"
                    />
                    <span className="text-xs font-bold text-sky-700 shrink-0">ج.م</span>
                  </div>
                </div>

                {/* Free Delivery Threshold */}
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5 space-y-2">
                  <label className="block text-xs font-extrabold text-emerald-950">
                    حد التوصيل المجاني (0 = بدون مجاني)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={0}
                      max={50000}
                      value={pricingDraft.freeDeliveryMinEgp}
                      onChange={(e) =>
                        setPricingDraft((prev) => ({
                          ...prev,
                          freeDeliveryMinEgp: Number(e.target.value),
                        }))
                      }
                      className="w-full px-3 py-2 rounded-lg border border-emerald-300 bg-white font-mono-nums text-sm font-extrabold text-emerald-900"
                    />
                    <span className="text-xs font-bold text-emerald-700 shrink-0">ج.م</span>
                  </div>
                </div>

                {/* Express Surcharge */}
                <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3.5 space-y-2">
                  <label className="block text-xs font-extrabold text-amber-950">
                    زيادة الغسيل السريع (24 ساعة)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={0}
                      max={5000}
                      value={pricingDraft.expressSurchargeEgp}
                      onChange={(e) =>
                        setPricingDraft((prev) => ({
                          ...prev,
                          expressSurchargeEgp: Number(e.target.value),
                        }))
                      }
                      className="w-full px-3 py-2 rounded-lg border border-amber-300 bg-white font-mono-nums text-sm font-extrabold text-amber-900"
                    />
                    <span className="text-xs font-bold text-amber-700 shrink-0">ج.م</span>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-extrabold text-slate-700 mb-1">
                  ملاحظة تسعيرية تظهر للعملاء أعلى قائمة الأسعار
                </label>
                <input
                  type="text"
                  maxLength={300}
                  value={pricingDraft.priceNote || ''}
                  onChange={(e) =>
                    setPricingDraft((prev) => ({ ...prev, priceNote: e.target.value }))
                  }
                  placeholder="مثال: الأسعار شاملة التعقيم والتغليف..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              {pricingMsg && (
                <div
                  className={`rounded-xl border p-3 text-xs font-bold ${
                    pricingMsg.type === 'success'
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                      : 'bg-rose-50 border-rose-300 text-rose-800'
                  }`}
                >
                  {pricingMsg.text}
                </div>
              )}

              <button
                type="submit"
                disabled={savingPricing}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white text-sm font-extrabold shadow-xs cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>{savingPricing ? 'جارٍ الحفظ...' : 'حفظ وتحديث الأسعار فوراً'}</span>
              </button>
            </form>
          )}

          {/* SUB-SECTION C: REGISTERED LAUNDRIES & PARTNER APPROVALS */}
          {supSection === 'providers' && (
            <div className="space-y-4">
              {allProviders.length > 0 && (
                <div className="rounded-2xl bg-white border border-slate-200 p-3.5 flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-2">
                    <label className="text-xs font-extrabold text-slate-700">المنطقة:</label>
                    <select
                      value={prvAreaFilter}
                      onChange={(e) => setPrvAreaFilter(e.target.value)}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-[#13202C]"
                    >
                      <option value="all">كل المناطق ({allProviders.length})</option>
                      {providerAreasList.map((area) => (
                        <option key={area} value={area}>
                          {area} ({allProviders.filter((p) => p.coverageArea === area).length})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap">
                    {(
                      [
                        { id: 'all', label: 'كل التخصصات' },
                        { id: 'carpets', label: 'غسيل سجاد' },
                        { id: 'clothes', label: 'دراي كلين وملابس' },
                      ] as const
                    ).map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setPrvServiceFilter(s.id)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-extrabold border transition-colors cursor-pointer ${
                          prvServiceFilter === s.id
                            ? 'bg-[#13202C] text-white border-[#13202C]'
                            : 'bg-slate-50 text-slate-600 border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>

                  <span className="mr-auto text-[11px] font-bold text-slate-500">
                    عرض {filteredAllProviders.length} من {allProviders.length} مغسلة
                  </span>
                </div>
              )}

              {allProviders.length === 0 ? (
                <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center space-y-2">
                  <Store className="w-9 h-9 text-slate-300 mx-auto" />
                  <div className="text-sm font-extrabold text-slate-600">
                    لا توجد مغاسل مسجّلة حتى الآن
                  </div>
                  <p className="text-xs text-slate-500">
                    عندما يقوم أي صاحب مغسلة بالتسجيل من تبويب «أضف مغسلتك» سيصل إليك تنبيه فوري
                    وتظهر مغسلته هنا للمراجعة والاعتماد.
                  </p>
                </div>
              ) : filteredAllProviders.length === 0 ? (
                <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center text-sm font-bold text-slate-500">
                  لا توجد مغاسل مطابقة للتصفية المختارة.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {filteredAllProviders.map((prv) => {
                    const stMeta = LAUNDRY_PROVIDER_STATUS_META[prv.status];
                    const isBusy = updatingId === prv.id;
                    return (
                      <div
                        key={prv.id}
                        className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs space-y-3.5"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="space-y-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h3 className="text-sm font-extrabold text-[#13202C]">
                                {prv.laundryName}
                              </h3>
                              <span
                                className={`px-2 py-0.5 rounded-lg border text-[11px] font-extrabold ${stMeta.badgeClass}`}
                              >
                                {stMeta.labelAr}
                              </span>
                            </div>
                            <div className="text-xs font-bold text-slate-700">
                              المسؤول: {prv.ownerName} —{' '}
                              <a
                                href={`tel:${prv.phone}`}
                                className="font-mono-nums text-indigo-700 hover:underline"
                              >
                                {prv.phone}
                              </a>
                            </div>
                            <div className="text-xs text-slate-600">
                              <MapPin className="w-3.5 h-3.5 inline ml-1 text-[#C86D24]" />
                              {prv.coverageArea}
                              {prv.addressDetails ? ` — ${prv.addressDetails}` : ''}
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <a
                              href={toWhatsappHref(
                                prv.phone,
                                `مرحباً ${prv.ownerName}، معك مشرف سند دراي كلين وسجاد بخصوص تسجيل مغسلة ${prv.laundryName}`
                              )}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="p-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white"
                              title="تواصل واتساب"
                            >
                              <MessageCircle className="w-4 h-4" />
                            </a>
                            {confirmDeleteKey === `prv:${prv.id}` ? (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => {
                                    setConfirmDeleteKey(null);
                                    void handleSupervisorDeleteProvider(prv);
                                  }}
                                  className="px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-extrabold cursor-pointer"
                                >
                                  تأكيد الحذف
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => setConfirmDeleteKey(null)}
                                  className="px-2 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-600 text-[11px] font-bold cursor-pointer"
                                >
                                  إلغاء
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => setConfirmDeleteKey(`prv:${prv.id}`)}
                                title="حذف المغسلة"
                                className="p-2 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-1.5 text-[11px] font-bold">
                          {prv.services.includes('carpets') && (
                            <span className="px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-900">
                              غسيل سجاد وموكيت
                            </span>
                          )}
                          {prv.services.includes('clothes') && (
                            <span className="px-2.5 py-1 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-900">
                              دراي كلين وملابس
                            </span>
                          )}
                          <span
                            className={`px-2.5 py-1 rounded-lg border ${
                              prv.hasOwnDelivery
                                ? 'bg-sky-50 border-sky-200 text-sky-900'
                                : 'bg-slate-50 border-slate-200 text-slate-600'
                            }`}
                          >
                            {prv.hasOwnDelivery ? 'لديهم دليفري خاص' : 'بدون دليفري (توصيل سند)'}
                          </span>
                          {prv.status === 'approved' && (
                            <span
                              className={`px-2.5 py-1 rounded-lg border ${
                                prv.available
                                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                                  : 'bg-slate-100 border-slate-200 text-slate-600'
                              }`}
                            >
                              {prv.available ? 'متاح حالياً ✓' : 'مغلق مؤقتاً'}
                            </span>
                          )}
                        </div>

                        {prv.bioNote && (
                          <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5 text-xs text-slate-700">
                            {prv.bioNote}
                          </div>
                        )}

                        {prv.rejectionReason && (
                          <div className="text-xs font-bold text-rose-700">
                            سبب الرفض المسجّل: {prv.rejectionReason}
                          </div>
                        )}

                        {/* Rejection reason input */}
                        {prv.status !== 'approved' && (
                          <input
                            type="text"
                            maxLength={300}
                            value={prvRejectDrafts[prv.id] || ''}
                            onChange={(e) =>
                              setPrvRejectDrafts((prev) => ({
                                ...prev,
                                [prv.id]: e.target.value,
                              }))
                            }
                            placeholder="سبب الرفض (مطلوب في حالة الرفض فقط)..."
                            className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs"
                          />
                        )}

                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          {prv.status !== 'approved' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleSupervisorProviderStatus(prv, 'approved')}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer"
                            >
                              <CheckCircle2 className="w-4 h-4" />
                              <span>اعتماد المغسلة ✓</span>
                            </button>
                          )}

                          {prv.status !== 'rejected' && prv.status !== 'approved' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleSupervisorProviderStatus(prv, 'rejected')}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-extrabold cursor-pointer"
                            >
                              <XCircle className="w-4 h-4" />
                              <span>رفض الطلب</span>
                            </button>
                          )}

                          {prv.status === 'approved' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleSupervisorProviderStatus(prv, 'suspended')}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-extrabold cursor-pointer"
                            >
                              <AlertCircle className="w-4 h-4" />
                              <span>إيقاف مؤقت</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* SUB-SECTION B: SUPERVISOR ORDERS & DISPATCH */}
          {supSection === 'orders' && (
            <div className="space-y-4">
              {/* Search & Export Toolbar */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-white border border-slate-200 rounded-2xl p-3">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={supOrderSearch}
                    onChange={(e) => setSupOrderSearch(e.target.value)}
                    placeholder="ابحث برقم الطلب، اسم أو موبايل العميل، المنطقة، أو اسم المغسلة..."
                    className="w-full pr-9 pl-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-indigo-500 text-xs font-bold text-[#13202C] outline-none"
                  />
                </div>
                <button
                  type="button"
                  disabled={filteredSupRequests.length === 0}
                  onClick={handleExportOrdersCsv}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-xs font-extrabold cursor-pointer shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>تصدير Excel / CSV ({filteredSupRequests.length})</span>
                </button>
              </div>

              {/* Filter Chips */}
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { id: 'all', label: `الكل (${allRequests.length})` },
                    {
                      id: 'pending_review',
                      label: `جديد (${allRequests.filter((r) => r.status === 'pending_review').length})`,
                    },
                    {
                      id: 'pickup_dispatched',
                      label: `دليفري الاستلام (${allRequests.filter((r) => r.status === 'pickup_dispatched').length})`,
                    },
                    {
                      id: 'washing',
                      label: `في الغسيل (${allRequests.filter((r) => r.status === 'washing').length})`,
                    },
                    {
                      id: 'ready_for_return',
                      label: `تم الانتهاء (${allRequests.filter((r) => r.status === 'ready_for_return').length})`,
                    },
                    {
                      id: 'return_dispatched',
                      label: `في طريق الإرجاع (${allRequests.filter((r) => r.status === 'return_dispatched').length})`,
                    },
                    {
                      id: 'completed',
                      label: `مكتمل (${allRequests.filter((r) => r.status === 'completed').length})`,
                    },
                  ] as Array<{ id: LaundryStatus | 'all'; label: string }>
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setSupStatusFilter(f.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-extrabold border transition-colors cursor-pointer ${
                      supStatusFilter === f.id
                        ? 'bg-[#13202C] text-white border-[#13202C]'
                        : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              {filteredSupRequests.length === 0 ? (
                <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center text-sm font-bold text-slate-500">
                  لا توجد طلبات ضمن هذا التصنيف حالياً.
                </div>
              ) : (
                <div className="space-y-4">
                  {filteredSupRequests.map((req) => {
                    const meta = LAUNDRY_STATUS_META[req.status];
                    const draft = getSupDraft(req);
                    const isBusy = updatingId === req.id;
                    return (
                      <div
                        key={req.id}
                        className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs space-y-4"
                      >
                        {/* Order Header */}
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-mono-nums text-sm font-extrabold text-[#13202C]">
                                #{req.requestNumber}
                              </span>
                              <span
                                className={`px-2.5 py-0.5 rounded-lg border text-xs font-extrabold ${meta.bgClass} ${meta.textClass}`}
                              >
                                {meta.labelAr}
                              </span>
                              {req.isExpress && (
                                <span className="px-2 py-0.5 rounded-lg bg-amber-100 text-amber-900 text-[11px] font-extrabold">
                                  مستعجل 24 ساعة
                                </span>
                              )}
                              {req.assignedProviderName && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-indigo-100 text-indigo-900 border border-indigo-200 text-[11px] font-extrabold">
                                  <Store className="w-3 h-3" />
                                  <span>المغسلة: {req.assignedProviderName}</span>
                                </span>
                              )}
                            </div>
                            <div className="text-sm font-extrabold text-slate-900">
                              {req.customerName} —{' '}
                              <a
                                href={`tel:${req.customerPhone}`}
                                className="font-mono-nums text-indigo-700 hover:underline"
                              >
                                {req.customerPhone}
                              </a>
                            </div>
                            <div className="text-xs text-slate-600">
                              <MapPin className="w-3.5 h-3.5 inline ml-1 text-[#C86D24]" />
                              {req.cityArea} — {req.addressDetails}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              الاستلام المفضل: {req.pickupDate} (
                              {OCCASION_DELIVERY_SLOT_LABELS[req.pickupTimeSlot]?.ar}) · الدفع:{' '}
                              {PAYMENT_METHOD_LABELS[req.paymentMethod]?.label || req.paymentMethod}
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            <a
                              href={toWhatsappHref(
                                req.customerPhone,
                                `مرحباً ${req.customerName}، معك مشرف سند دراي كلين وسجاد بخصوص طلبك #${req.requestNumber}`
                              )}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              <span>واتساب العميل</span>
                            </a>
                            {confirmDeleteKey === `req:${req.id}` ? (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => {
                                    setConfirmDeleteKey(null);
                                    void handleDeleteRequest(req);
                                  }}
                                  className="px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-extrabold cursor-pointer"
                                >
                                  تأكيد الحذف
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => setConfirmDeleteKey(null)}
                                  className="px-2 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-600 text-[11px] font-bold cursor-pointer"
                                >
                                  إلغاء
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => setConfirmDeleteKey(`req:${req.id}`)}
                                title="حذف الطلب"
                                className="p-2 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Items */}
                        <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 flex flex-wrap gap-2 text-xs">
                          {req.items.map((it, idx) => (
                            <span
                              key={`${it.itemKey}-${idx}`}
                              className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 font-bold text-slate-800"
                            >
                              {it.labelAr.split('(')[0].trim()}: {it.quantity} {it.unitLabelAr} ={' '}
                              {formatEGP(it.lineTotalEgp)}
                            </span>
                          ))}
                          {req.customerNotes && (
                            <div className="w-full text-amber-900 font-bold pt-1">
                              ملاحظة العميل: {req.customerNotes}
                            </div>
                          )}
                        </div>

                        {/* Supervisor Controls: Courier Assignment + Price Adjustment */}
                        {req.status !== 'completed' && req.status !== 'cancelled' && (
                          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 bg-indigo-50/40 border border-indigo-100 rounded-xl p-3.5">
                            {/* Quick assign & WhatsApp forward to an approved partner laundry */}
                            {approvedProviders.length > 0 && (() => {
                              const pickedPrvId =
                                selectedOrderProvider[req.id] ?? req.assignedProviderUid ?? '';
                              const pickedPrv = approvedProviders.find(
                                (p) => p.uid === pickedPrvId || p.id === pickedPrvId
                              );
                              const isAlreadyAssigned =
                                Boolean(pickedPrv) &&
                                req.assignedProviderUid === pickedPrv?.uid;
                              const itemsLine = req.items
                                .map((i) => `${i.labelAr.split('(')[0].trim()} × ${i.quantity} ${i.unitLabelAr}`)
                                .join('، ');
                              const forwardMsg = pickedPrv
                                ? `مرحباً ${pickedPrv.ownerName} (${pickedPrv.laundryName})، يوجد طلب جديد من سند دراي كلين وسجاد رقم #${req.requestNumber}\nالمنطقة: ${req.cityArea} — ${req.addressDetails}\nالأصناف: ${itemsLine}${req.isExpress ? '\n⚡ غسيل مستعجل 24 ساعة' : ''}\nموعد الاستلام المفضل: ${req.pickupDate} (${OCCASION_DELIVERY_SLOT_LABELS[req.pickupTimeSlot]?.ar})\nالإجمالي: ${Math.round(req.customerTotalEgp)} ج.م`
                                : '';
                              return (
                                <div className="md:col-span-2 lg:col-span-4 rounded-xl bg-amber-50/80 border border-amber-200 p-3 space-y-2">
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <label className="block text-[11px] font-extrabold text-amber-950">
                                      إسناد وتوجيه الطلب إلى مغسلة شريكة معتمدة في سند ({approvedProviders.length}):
                                    </label>
                                    {req.assignedProviderName && (
                                      <span className="text-[11px] font-extrabold text-emerald-800">
                                        ✓ مسند حالياً إلى: {req.assignedProviderName}
                                      </span>
                                    )}
                                  </div>
                                  <div className="flex flex-wrap items-center gap-2">
                                    <select
                                      value={pickedPrvId}
                                      onChange={(e) =>
                                        setSelectedOrderProvider((prev) => ({
                                          ...prev,
                                          [req.id]: e.target.value,
                                        }))
                                      }
                                      className="flex-1 min-w-[210px] px-3 py-1.5 rounded-lg border border-amber-300 bg-white text-xs font-bold text-[#13202C]"
                                    >
                                      <option value="">-- اختر مغسلة معتمدة لتنفيذ هذا الطلب --</option>
                                      {approvedProviders.map((p) => (
                                        <option key={p.id} value={p.uid}>
                                          {p.laundryName} — {p.coverageArea} (
                                          {p.available ? 'متاحة ✓' : 'مغلقة'})
                                          {p.hasOwnDelivery ? ' · دليفري خاص' : ''}
                                        </option>
                                      ))}
                                    </select>

                                    {pickedPrv && (
                                      <>
                                        <button
                                          type="button"
                                          disabled={isBusy || isAlreadyAssigned}
                                          onClick={() => handleAssignLaundryProvider(req, pickedPrv)}
                                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-700 hover:bg-indigo-800 disabled:bg-emerald-700 disabled:opacity-90 text-white text-xs font-extrabold cursor-pointer"
                                        >
                                          <CheckCircle2 className="w-3.5 h-3.5" />
                                          <span>
                                            {isAlreadyAssigned
                                              ? 'تم الإسناد والحفظ ✓'
                                              : 'حفظ وإسناد للمغسلة'}
                                          </span>
                                        </button>

                                        <a
                                          href={toWhatsappHref(pickedPrv.phone, forwardMsg)}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold"
                                        >
                                          <MessageCircle className="w-3.5 h-3.5" />
                                          <span>واتساب المغسلة</span>
                                        </a>
                                        {pickedPrv.hasOwnDelivery && (
                                          <button
                                            type="button"
                                            onClick={() => {
                                              const base = getSupDraft(req);
                                              setSupDrafts((prev) => ({
                                                ...prev,
                                                [req.id]: {
                                                  ...base,
                                                  pickupCourierName: `دليفري ${pickedPrv.laundryName}`,
                                                  pickupCourierPhone: pickedPrv.phone,
                                                  returnCourierName: `دليفري ${pickedPrv.laundryName}`,
                                                  returnCourierPhone: pickedPrv.phone,
                                                },
                                              }));
                                            }}
                                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-amber-300 hover:bg-amber-100 text-amber-950 text-xs font-extrabold cursor-pointer"
                                          >
                                            <Truck className="w-3.5 h-3.5" />
                                            <span>اعتماد دليفري المغسلة</span>
                                          </button>
                                        )}
                                      </>
                                    )}
                                  </div>
                                </div>
                              );
                            })()}

                            {/* Quick pick from registered couriers */}
                            {activeCouriers.length > 0 && (
                              <div className="md:col-span-2 lg:col-span-4">
                                <label className="block text-[11px] font-extrabold text-indigo-900 mb-1">
                                  اختيار سريع لمندوب دليفري من مناديب سند:
                                </label>
                                <select
                                  value=""
                                  onChange={(e) => {
                                    const picked = activeCouriers.find(
                                      (c) => c.id === e.target.value
                                    );
                                    if (!picked) return;
                                    const base = getSupDraft(req);
                                    const isReturnStage =
                                      req.status === 'ready_for_return' ||
                                      req.status === 'return_dispatched';
                                    setSupDrafts((prev) => ({
                                      ...prev,
                                      [req.id]: {
                                        ...base,
                                        ...(isReturnStage
                                          ? {
                                              returnCourierName: picked.name,
                                              returnCourierPhone: picked.phone,
                                            }
                                          : {
                                              pickupCourierName: picked.name,
                                              pickupCourierPhone: picked.phone,
                                              returnCourierName:
                                                base.returnCourierName || picked.name,
                                              returnCourierPhone:
                                                base.returnCourierPhone || picked.phone,
                                            }),
                                      },
                                    }));
                                  }}
                                  className="w-full sm:w-80 px-3 py-1.5 rounded-lg border border-indigo-200 bg-white text-xs font-bold"
                                >
                                  <option value="">-- اختر مندوباً مسجلاً لتعبئة بياناته --</option>
                                  {activeCouriers.map((c) => (
                                    <option key={c.id} value={c.id}>
                                      {c.name} ({c.phone})
                                    </option>
                                  ))}
                                </select>
                              </div>
                            )}

                            <div>
                              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                                اسم دليفري الاستلام
                              </label>
                              <input
                                type="text"
                                value={draft.pickupCourierName}
                                onChange={(e) =>
                                  updateSupDraftField(req, 'pickupCourierName', e.target.value)
                                }
                                placeholder="اسم المندوب"
                                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                                موبايل دليفري الاستلام
                              </label>
                              <input
                                type="tel"
                                dir="ltr"
                                value={draft.pickupCourierPhone}
                                onChange={(e) =>
                                  updateSupDraftField(req, 'pickupCourierPhone', e.target.value)
                                }
                                placeholder="01xxxxxxxxx"
                                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-mono-nums text-right"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                                اسم دليفري الإرجاع
                              </label>
                              <input
                                type="text"
                                value={draft.returnCourierName}
                                onChange={(e) =>
                                  updateSupDraftField(req, 'returnCourierName', e.target.value)
                                }
                                placeholder="اسم مندوب الإرجاع"
                                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                                موبايل دليفري الإرجاع
                              </label>
                              <input
                                type="tel"
                                dir="ltr"
                                value={draft.returnCourierPhone}
                                onChange={(e) =>
                                  updateSupDraftField(req, 'returnCourierPhone', e.target.value)
                                }
                                placeholder="01xxxxxxxxx"
                                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-mono-nums text-right"
                              />
                            </div>

                            <div>
                              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                                قيمة الغسيل (ج.م)
                              </label>
                              <input
                                type="number"
                                min={1}
                                value={draft.itemsSubtotalEgp}
                                onChange={(e) =>
                                  updateSupDraftField(req, 'itemsSubtotalEgp', e.target.value)
                                }
                                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-mono-nums font-bold"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                                رسوم الدليفري (ج.م)
                              </label>
                              <input
                                type="number"
                                min={0}
                                value={draft.deliveryFeeEgp}
                                onChange={(e) =>
                                  updateSupDraftField(req, 'deliveryFeeEgp', e.target.value)
                                }
                                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-mono-nums font-bold"
                              />
                            </div>
                            <div className="md:col-span-2">
                              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                                ملاحظة للعميل (اختياري)
                              </label>
                              <input
                                type="text"
                                value={draft.supervisorNote}
                                onChange={(e) =>
                                  updateSupDraftField(req, 'supervisorNote', e.target.value)
                                }
                                placeholder="مثال: تم قياس السجاد 14 متر² والتغليف جاهز..."
                                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                              />
                            </div>
                          </div>
                        )}

                        {/* Lifecycle Action Buttons */}
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          {req.status === 'pending_review' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleSupervisorTransition(req, 'pickup_dispatched')}
                              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-extrabold cursor-pointer"
                            >
                              <Bike className="w-4 h-4" />
                              <span>إرسال الدليفري لاستلام الطلب + تنبيه العميل</span>
                            </button>
                          )}

                          {req.status === 'pickup_dispatched' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleSupervisorTransition(req, 'washing')}
                              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-extrabold cursor-pointer"
                            >
                              <Sparkles className="w-4 h-4" />
                              <span>تأكيد الاستلام وبدء الغسيل والدراي كلين</span>
                            </button>
                          )}

                          {(req.status === 'washing' || req.status === 'pickup_dispatched') && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleSupervisorTransition(req, 'ready_for_return')}
                              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold shadow-xs cursor-pointer"
                            >
                              <BellRing className="w-4 h-4" />
                              <span>تم الانتهاء من الغسيل — إرسال تنبيه للعميل ✓</span>
                            </button>
                          )}

                          {req.status === 'ready_for_return' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleSupervisorTransition(req, 'return_dispatched')}
                              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-extrabold cursor-pointer"
                            >
                              <Truck className="w-4 h-4" />
                              <span>إرسال الدليفري لإرجاع الطلب للعميل</span>
                            </button>
                          )}

                          {(req.status === 'return_dispatched' ||
                            req.status === 'ready_for_return') && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleSupervisorTransition(req, 'completed')}
                              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#13202C] hover:bg-slate-800 text-white text-xs font-extrabold cursor-pointer"
                            >
                              <CheckCircle2 className="w-4 h-4" />
                              <span>تأكيد إرجاع وتسليم الطلب بنجاح</span>
                            </button>
                          )}

                          {req.status !== 'completed' && req.status !== 'cancelled' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleSupervisorTransition(req, 'cancelled')}
                              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 text-xs font-bold cursor-pointer"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              <span>إلغاء</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
