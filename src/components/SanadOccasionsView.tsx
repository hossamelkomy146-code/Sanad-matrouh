import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Baby,
  Cake,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Flower2,
  Gift,
  Heart,
  MapPin,
  MessageCircle,
  PartyPopper,
  Phone,
  Send,
  ShieldCheck,
  Star,
  Store,
  User,
  X,
  XCircle,
} from 'lucide-react';
import {
  collection,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  OCCASION_DELIVERY_SLOT_LABELS,
  OCCASION_SHOP_SPECIALTY_LABELS,
  OCCASION_STATUS_META,
  OCCASION_TYPE_LABELS,
  OccasionDeliverySlot,
  OccasionPackage,
  OccasionProduct,
  OccasionRequest,
  OccasionShop,
  OccasionStatus,
  OccasionType,
  PAYMENT_METHOD_LABELS,
  PaymentMethod,
  SEBOU_EXTRAS_CATALOG,
  SebouBabyGender,
  UserProfile,
} from '../types';
import {
  CURATED_OCCASION_PACKAGES,
  OCCASIONS_VISUALS,
  SEBOU_BOX_UNIT_PRICE_EGP,
} from '../data/occasionsData';
import { formatEGP } from '../utils/pricing';
import { triggerHaptic } from '../utils/appExperience';
import { buildWhatsAppUrl } from '../utils/whatsappMessages';
import { useLanguage } from '../i18n/LanguageContext';
import { ServicePaymentSelector } from './ServicePaymentSelector';
import { ServicePaymentStatusBadge } from './ServicePaymentStatusBadge';
import {
  DEFAULT_SERVICE_TRANSFER_DRAFT,
  ServiceTransferDraft,
  finalizeServicePaymentAfterBooking,
  resolveSafeServicePaymentMethod,
} from '../utils/servicePayments';
import { OccasionShopPortalPanel } from './OccasionShopPortalPanel';

interface SanadOccasionsViewProps {
  userUid: string | null;
  isVerifiedUser: boolean;
  isVerifiedEmployee: boolean;
  isSupervisor: boolean;
  userDisplayName: string | null;
  userProfile: UserProfile | null;
  onRequestAuth: () => void;
  onBackToStore: () => void;
}

const PROGRESS_STEPS: { key: OccasionStatus; ar: string; en: string }[] = [
  { key: 'pending_review', ar: 'مراجعة وتسعير', en: 'Review' },
  { key: 'quoted', ar: 'السعر النهائي', en: 'Quoted' },
  { key: 'confirmed', ar: 'تأكيد التنفيذ', en: 'Confirmed' },
  { key: 'preparing', ar: 'التجهيز والتغليف', en: 'Preparing' },
  { key: 'out_for_delivery', ar: 'في الطريق', en: 'Delivering' },
  { key: 'delivered', ar: 'تم التسليم', en: 'Delivered' },
];

const SEBOU_BOX_PRESETS = [20, 30, 40, 60, 100];

const DEFAULT_BASE_PRICE_BY_TYPE: Record<OccasionType, number> = {
  sebou: 0,
  flowers: 480,
  cakes: 750,
  gifts: 650,
  celebration: 1350,
};

function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getTomorrowIsoDate(): string {
  const tomorrow = new Date(Date.now() + 86_400_000);
  const y = tomorrow.getFullYear();
  const m = String(tomorrow.getMonth() + 1).padStart(2, '0');
  const d = String(tomorrow.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function extractTsMillis(ts: unknown): number {
  if (!ts) return 0;
  if (typeof ts === 'number' && Number.isFinite(ts)) return ts;
  if (typeof ts === 'object' && ts !== null) {
    const obj = ts as { toMillis?: () => number; seconds?: number };
    if (typeof obj.toMillis === 'function') {
      try {
        return obj.toMillis();
      } catch {
        return 0;
      }
    }
    if (typeof obj.seconds === 'number') return obj.seconds * 1000;
  }
  return 0;
}

function renderOccasionIcon(type: OccasionType, className = 'w-4 h-4') {
  switch (type) {
    case 'sebou':
      return <Baby className={className} />;
    case 'flowers':
      return <Flower2 className={className} />;
    case 'cakes':
      return <Cake className={className} />;
    case 'gifts':
      return <Gift className={className} />;
    case 'celebration':
      return <PartyPopper className={className} />;
  }
}

export function SanadOccasionsView({
  userUid,
  isVerifiedUser,
  isVerifiedEmployee,
  isSupervisor,
  userDisplayName,
  userProfile,
  onRequestAuth,
  onBackToStore,
}: SanadOccasionsViewProps) {
  const { isEn, dir } = useLanguage();
  const formSectionRef = useRef<HTMLElement>(null);

  // View Tab: Customer Showcase/Booking vs Partner Shop Portal vs Supervisor Console
  const [activeTab, setActiveTab] = useState<'customer' | 'shop_portal' | 'supervisor'>('customer');
  const [supervisorSubTab, setSupervisorSubTab] = useState<'requests' | 'shops'>('requests');
  const [filterType, setFilterType] = useState<OccasionType | 'all'>('all');
  const [selectedShopFilterId, setSelectedShopFilterId] = useState<string>('all');
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  // Order Builder State
  const [occasionType, setOccasionType] = useState<OccasionType>('sebou');
  const [selectedPackageId, setSelectedPackageId] = useState<string>('sebou_royal');
  const [packageTitle, setPackageTitle] = useState<string>('باقة السبوع الملكي المتكاملة');
  const [selectedOrderShopId, setSelectedOrderShopId] = useState<string>('');
  const [selectedOrderShopName, setSelectedOrderShopName] = useState<string>('');
  const [selectedPartnerPriceEgp, setSelectedPartnerPriceEgp] = useState<number | null>(null);
  const [eventDate, setEventDate] = useState<string>(() => getTomorrowIsoDate());
  const [deliverySlot, setDeliverySlot] = useState<OccasionDeliverySlot>('evening');

  // Sebou' Customizer Fields
  const [sebouBabyGender, setSebouBabyGender] = useState<SebouBabyGender>('boy');
  const [sebouBabyName, setSebouBabyName] = useState<string>('');
  const [sebouBoxesCount, setSebouBoxesCount] = useState<number>(40);
  const [sebouExtras, setSebouExtras] = useState<string[]>([
    'ghorbal_hawn',
    'candles_incense',
    'sebou_cake',
    'mom_bouquet',
  ]);

  // Recipient & Gift Card
  const [isSurprise, setIsSurprise] = useState<boolean>(false);
  const [recipientName, setRecipientName] = useState<string>(
    userProfile?.fullName || userDisplayName || ''
  );
  const [recipientPhone, setRecipientPhone] = useState<string>(userProfile?.phone || '');
  const [deliveryAddress, setDeliveryAddress] = useState<string>(
    userProfile?.detailedAddress || ''
  );
  const [giftCardMessage, setGiftCardMessage] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cod');
  const [transferDraft, setTransferDraft] = useState<ServiceTransferDraft>(
    DEFAULT_SERVICE_TRANSFER_DRAFT
  );

  // Submission Feedback
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

  // Customer Real-time Orders
  const [myRequests, setMyRequests] = useState<OccasionRequest[]>([]);
  const [myRequestsLoaded, setMyRequestsLoaded] = useState<boolean>(false);
  const [updatingReqId, setUpdatingReqId] = useState<string | null>(null);
  const [ratingDrafts, setRatingDrafts] = useState<Record<string, { stars: number; note: string }>>(
    {}
  );

  // Partner Gift & Sebou' Shops + Products
  const [publicShops, setPublicShops] = useState<OccasionShop[]>([]);
  const [myShops, setMyShops] = useState<OccasionShop[]>([]);
  const [allShops, setAllShops] = useState<OccasionShop[]>([]);
  const [publicProducts, setPublicProducts] = useState<OccasionProduct[]>([]);
  const [myProducts, setMyProducts] = useState<OccasionProduct[]>([]);
  const [allProducts, setAllProducts] = useState<OccasionProduct[]>([]);

  // Supervisor Real-time All Requests
  const [allRequests, setAllRequests] = useState<OccasionRequest[]>([]);
  const [supervisorFilter, setSupervisorFilter] = useState<OccasionStatus | 'all'>('all');
  const [quoteDrafts, setQuoteDrafts] = useState<Record<string, { price: string; note: string }>>(
    {}
  );

  const hasCompanyAffiliation = Boolean(
    userProfile?.companyName && userProfile.companyName.trim().length >= 2
  );
  const canUseSalaryPayment = hasCompanyAffiliation && (isVerifiedEmployee || isSupervisor);

  // Sync default recipient fields when profile loads and not sending as surprise
  useEffect(() => {
    if (isSurprise) return;
    if (userProfile?.fullName && !recipientName) setRecipientName(userProfile.fullName);
    if (userProfile?.phone && !recipientPhone) setRecipientPhone(userProfile.phone);
    if (userProfile?.detailedAddress && !deliveryAddress) {
      setDeliveryAddress(userProfile.detailedAddress);
    }
  }, [userProfile, isSurprise, recipientName, recipientPhone, deliveryAddress]);

  // Ensure payment method stays valid
  useEffect(() => {
    if (
      !canUseSalaryPayment &&
      (paymentMethod === 'salary' || paymentMethod === 'installment3')
    ) {
      setPaymentMethod('cod');
    }
  }, [canUseSalaryPayment, paymentMethod]);

  // Customer real-time listener
  useEffect(() => {
    if (!userUid || !isVerifiedUser) {
      setMyRequests([]);
      setMyRequestsLoaded(true);
      return;
    }

    const q = query(collection(db, 'occasionRequests'), where('customerId', '==', userUid));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: OccasionRequest[] = snap.docs
          .map((d) => ({
            id: d.id,
            ...(d.data() as Omit<OccasionRequest, 'id'>),
          }))
          .sort((a, b) => extractTsMillis(b.createdAt) - extractTsMillis(a.createdAt));
        setMyRequests(list);
        setMyRequestsLoaded(true);
      },
      (err) => {
        setMyRequestsLoaded(true);
        if (err.code !== 'permission-denied') {
          handleFirestoreError(err, OperationType.LIST, 'occasionRequests');
        }
      }
    );
    return () => unsub();
  }, [userUid, isVerifiedUser]);

  // Supervisor real-time listener
  useEffect(() => {
    if (!userUid || !isSupervisor) {
      setAllRequests([]);
      return;
    }
    const unsub = onSnapshot(
      collection(db, 'occasionRequests'),
      (snap) => {
        const list: OccasionRequest[] = snap.docs
          .map((d) => ({
            id: d.id,
            ...(d.data() as Omit<OccasionRequest, 'id'>),
          }))
          .sort((a, b) => extractTsMillis(b.createdAt) - extractTsMillis(a.createdAt));
        setAllRequests(list);
      },
      (err) => {
        if (err.code !== 'permission-denied') {
          handleFirestoreError(err, OperationType.LIST, 'occasionRequests');
        }
      }
    );
    return () => unsub();
  }, [userUid, isSupervisor]);

  // Public approved active Gift & Sebou' Shops listener
  useEffect(() => {
    const q = query(
      collection(db, 'occasionShops'),
      where('status', '==', 'approved'),
      where('active', '==', true)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: OccasionShop[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<OccasionShop, 'id'>) }))
          .sort((a, b) => extractTsMillis(b.createdAt) - extractTsMillis(a.createdAt));
        setPublicShops(list);
      },
      (err) => {
        if (err.code !== 'permission-denied') {
          handleFirestoreError(err, OperationType.LIST, 'occasionShops');
        }
      }
    );
    return () => unsub();
  }, []);

  // Public active Partner Products listener
  useEffect(() => {
    const q = query(collection(db, 'occasionProducts'), where('active', '==', true));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: OccasionProduct[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<OccasionProduct, 'id'>) }))
          .sort((a, b) => extractTsMillis(b.createdAt) - extractTsMillis(a.createdAt));
        setPublicProducts(list);
      },
      (err) => {
        if (err.code !== 'permission-denied') {
          handleFirestoreError(err, OperationType.LIST, 'occasionProducts');
        }
      }
    );
    return () => unsub();
  }, []);

  // Current user's own shops & products listeners (Partner Portal)
  useEffect(() => {
    if (!userUid || !isVerifiedUser) {
      setMyShops([]);
      setMyProducts([]);
      return;
    }
    const unsubShops = onSnapshot(
      query(collection(db, 'occasionShops'), where('ownerUid', '==', userUid)),
      (snap) => {
        const list: OccasionShop[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<OccasionShop, 'id'>) }))
          .sort((a, b) => extractTsMillis(b.createdAt) - extractTsMillis(a.createdAt));
        setMyShops(list);
      },
      (err) => {
        if (err.code !== 'permission-denied') {
          handleFirestoreError(err, OperationType.LIST, 'occasionShops');
        }
      }
    );
    const unsubProds = onSnapshot(
      query(collection(db, 'occasionProducts'), where('ownerUid', '==', userUid)),
      (snap) => {
        const list: OccasionProduct[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<OccasionProduct, 'id'>) }))
          .sort((a, b) => extractTsMillis(b.createdAt) - extractTsMillis(a.createdAt));
        setMyProducts(list);
      },
      (err) => {
        if (err.code !== 'permission-denied') {
          handleFirestoreError(err, OperationType.LIST, 'occasionProducts');
        }
      }
    );
    return () => {
      unsubShops();
      unsubProds();
    };
  }, [userUid, isVerifiedUser]);

  // Supervisor all shops & all products listeners
  useEffect(() => {
    if (!userUid || !isSupervisor) {
      setAllShops([]);
      setAllProducts([]);
      return;
    }
    const unsubShops = onSnapshot(
      collection(db, 'occasionShops'),
      (snap) => {
        const list: OccasionShop[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<OccasionShop, 'id'>) }))
          .sort((a, b) => extractTsMillis(b.createdAt) - extractTsMillis(a.createdAt));
        setAllShops(list);
      },
      (err) => {
        if (err.code !== 'permission-denied') {
          handleFirestoreError(err, OperationType.LIST, 'occasionShops');
        }
      }
    );
    const unsubProds = onSnapshot(
      collection(db, 'occasionProducts'),
      (snap) => {
        const list: OccasionProduct[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<OccasionProduct, 'id'>) }))
          .sort((a, b) => extractTsMillis(b.createdAt) - extractTsMillis(a.createdAt));
        setAllProducts(list);
      },
      (err) => {
        if (err.code !== 'permission-denied') {
          handleFirestoreError(err, OperationType.LIST, 'occasionProducts');
        }
      }
    );
    return () => {
      unsubShops();
      unsubProds();
    };
  }, [userUid, isSupervisor]);

  const approvedActiveShopIds = useMemo(
    () => new Set(publicShops.map((s) => s.id)),
    [publicShops]
  );

  const visiblePartnerProducts = useMemo(() => {
    return publicProducts.filter((prod) => {
      if (!approvedActiveShopIds.has(prod.shopId)) return false;
      if (filterType !== 'all' && prod.occasionType !== filterType) return false;
      if (selectedShopFilterId !== 'all' && prod.shopId !== selectedShopFilterId) return false;
      return true;
    });
  }, [publicProducts, approvedActiveShopIds, filterType, selectedShopFilterId]);

  const filteredPackages = useMemo(() => {
    if (selectedShopFilterId !== 'all') return [];
    if (filterType === 'all') return CURATED_OCCASION_PACKAGES;
    return CURATED_OCCASION_PACKAGES.filter((p) => p.occasionType === filterType);
  }, [filterType, selectedShopFilterId]);

  const estimatedPriceEgp = useMemo(() => {
    if (selectedPartnerPriceEgp !== null && selectedPartnerPriceEgp > 0) {
      return selectedPartnerPriceEgp;
    }
    if (occasionType === 'sebou') {
      const boxesCost = Math.max(0, Math.min(500, Math.floor(sebouBoxesCount))) * SEBOU_BOX_UNIT_PRICE_EGP;
      const extrasCost = sebouExtras.reduce((sum, id) => {
        const item = SEBOU_EXTRAS_CATALOG.find((e) => e.id === id);
        return sum + (item ? item.priceEgp : 0);
      }, 0);
      return Math.max(250, boxesCost + extrasCost);
    }
    const matched = CURATED_OCCASION_PACKAGES.find((p) => p.id === selectedPackageId);
    if (matched && matched.occasionType === occasionType) {
      return matched.startingPriceEgp;
    }
    return DEFAULT_BASE_PRICE_BY_TYPE[occasionType];
  }, [occasionType, selectedPackageId, sebouBoxesCount, sebouExtras, selectedPartnerPriceEgp]);

  const pendingShopsCount = useMemo(
    () => allShops.filter((s) => s.status === 'pending').length,
    [allShops]
  );

  const pendingSupervisorCount = useMemo(
    () =>
      allRequests.filter((r) => r.status === 'pending_review' || r.status === 'confirmed').length +
      pendingShopsCount,
    [allRequests, pendingShopsCount]
  );

  const visibleSupervisorRequests = useMemo(() => {
    if (supervisorFilter === 'all') return allRequests;
    return allRequests.filter((r) => r.status === supervisorFilter);
  }, [allRequests, supervisorFilter]);

  function handleSelectPackage(pkg: OccasionPackage) {
    triggerHaptic('light');
    setOccasionType(pkg.occasionType);
    setSelectedPackageId(pkg.id);
    setPackageTitle(isEn ? pkg.titleEn : pkg.titleAr);
    setSelectedOrderShopId('');
    setSelectedOrderShopName('');
    setSelectedPartnerPriceEgp(null);
    if (pkg.occasionType === 'sebou') {
      setSebouBoxesCount(pkg.defaultSebouBoxes ?? 30);
      setSebouExtras(pkg.defaultSebouExtras ?? ['ghorbal_hawn', 'candles_incense']);
    }
    setFormError(null);
    setFormSuccess(null);
    formSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function handleSelectPartnerProduct(prod: OccasionProduct) {
    triggerHaptic('light');
    setOccasionType(prod.occasionType);
    setSelectedPackageId(prod.id);
    setPackageTitle(prod.title);
    setSelectedOrderShopId(prod.shopId);
    setSelectedOrderShopName(prod.shopName);
    setSelectedPartnerPriceEgp(prod.priceEgp);
    setFormError(null);
    setFormSuccess(null);
    formSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function handleSwitchOccasionType(nextType: OccasionType) {
    triggerHaptic('light');
    setOccasionType(nextType);
    setSelectedOrderShopId('');
    setSelectedOrderShopName('');
    setSelectedPartnerPriceEgp(null);
    const defaultPkg = CURATED_OCCASION_PACKAGES.find((p) => p.occasionType === nextType);
    if (defaultPkg) {
      setSelectedPackageId(defaultPkg.id);
      setPackageTitle(isEn ? defaultPkg.titleEn : defaultPkg.titleAr);
      if (nextType === 'sebou') {
        setSebouBoxesCount(defaultPkg.defaultSebouBoxes ?? 40);
        setSebouExtras(defaultPkg.defaultSebouExtras ?? ['ghorbal_hawn', 'candles_incense']);
      }
    } else {
      setSelectedPackageId('custom');
      setPackageTitle(isEn ? OCCASION_TYPE_LABELS[nextType].en : OCCASION_TYPE_LABELS[nextType].ar);
    }
  }

  function toggleSebouExtra(extraId: string) {
    triggerHaptic('light');
    setSebouExtras((prev) =>
      prev.includes(extraId)
        ? prev.filter((id) => id !== extraId)
        : prev.length < 10
          ? [...prev, extraId]
          : prev
    );
  }

  function handleToggleSurprise(surprise: boolean) {
    setIsSurprise(surprise);
    if (!surprise) {
      setRecipientName(userProfile?.fullName || userDisplayName || '');
      setRecipientPhone(userProfile?.phone || '');
      setDeliveryAddress(userProfile?.detailedAddress || '');
    } else {
      setRecipientName('');
      setRecipientPhone('');
      setDeliveryAddress('');
    }
  }

  async function handleSubmitRequest(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);

    if (!userUid || !isVerifiedUser) {
      onRequestAuth();
      return;
    }

    const cleanCustomerName = (userProfile?.fullName?.trim() || userDisplayName?.trim() || '').slice(
      0,
      120
    );
    const cleanCustomerPhone = (userProfile?.phone?.trim() || recipientPhone.trim()).slice(0, 25);
    const cleanRecipientName = recipientName.trim().slice(0, 120);
    const cleanRecipientPhone = recipientPhone.trim().slice(0, 25);
    const cleanAddress = deliveryAddress.trim().slice(0, 400);

    if (cleanCustomerName.length < 2) {
      setFormError(
        isEn
          ? 'Please complete your profile name first.'
          : 'يرجى استكمال اسمك في صفحة الحساب أولاً قبل إرسال الطلب.'
      );
      return;
    }
    if (cleanRecipientName.length < 2) {
      setFormError(
        isEn ? 'Please enter the recipient name.' : 'يرجى إدخال اسم المستلم (حرفان على الأقل).'
      );
      return;
    }
    if (cleanRecipientPhone.length < 8 || cleanCustomerPhone.length < 8) {
      setFormError(
        isEn
          ? 'Please enter a valid phone number (at least 8 digits).'
          : 'يرجى إدخال رقم تليفون صحيح (8 أرقام على الأقل).'
      );
      return;
    }
    if (cleanAddress.length < 5) {
      setFormError(
        isEn
          ? 'Please enter the full delivery address.'
          : 'يرجى إدخال عنوان التوصيل بالتفصيل (5 أحرف على الأقل).'
      );
      return;
    }
    if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(eventDate)) {
      setFormError(isEn ? 'Please pick a valid occasion date.' : 'يرجى اختيار تاريخ صحيح للمناسبة.');
      return;
    }

    const safePayment: PaymentMethod = resolveSafeServicePaymentMethod(
      paymentMethod,
      canUseSalaryPayment
    );
    const requestId = `occ_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const requestNumber = `OCC-${Math.floor(100000 + Math.random() * 900000)}`;

    setSubmitting(true);
    try {
      await setDoc(doc(db, 'occasionRequests', requestId), {
        requestNumber,
        customerId: userUid,
        customerName: cleanCustomerName,
        customerPhone: cleanCustomerPhone,
        companyName: (userProfile?.companyName?.trim() || '').slice(0, 140),
        occasionType,
        packageId: selectedPackageId.slice(0, 64),
        packageTitle: (packageTitle.trim() || OCCASION_TYPE_LABELS[occasionType].ar).slice(0, 140),
        shopId: selectedOrderShopId.slice(0, 128),
        shopName: selectedOrderShopName.slice(0, 120),
        eventDate,
        deliverySlot,
        recipientName: cleanRecipientName,
        recipientPhone: cleanRecipientPhone,
        deliveryAddress: cleanAddress,
        isSurprise,
        giftCardMessage: giftCardMessage.trim().slice(0, 300),
        sebouBabyGender: occasionType === 'sebou' ? sebouBabyGender : '',
        sebouBabyName: occasionType === 'sebou' ? sebouBabyName.trim().slice(0, 80) : '',
        sebouBoxesCount:
          occasionType === 'sebou' ? Math.max(0, Math.min(500, Math.floor(sebouBoxesCount))) : 0,
        sebouExtras: occasionType === 'sebou' ? sebouExtras.slice(0, 10) : [],
        paymentMethod: safePayment,
        notes: notes.trim().slice(0, 600),
        estimatedPriceEgp: Math.max(0, Math.min(200000, Math.round(estimatedPriceEgp))),
        finalPriceEgp: 0,
        supervisorNote: '',
        handledByName: '',
        status: 'pending_review',
        customerRating: 0,
        customerRatingNote: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const payOutcome = await finalizeServicePaymentAfterBooking({
        serviceType: 'occasions',
        requestId,
        requestNumber,
        customerId: userUid,
        customerName: cleanCustomerName,
        customerPhone: cleanCustomerPhone,
        customerEmail: userProfile?.email || '',
        customerAddress: cleanAddress,
        paymentMethod: safePayment,
        amountEgp: Math.max(0, Math.round(estimatedPriceEgp)),
        transferDraft,
      }).catch(() => ({} as { noticeAr?: string }));

      triggerHaptic('success');
      setFormSuccess(
        isEn
          ? `Your request (${requestNumber}) has been received! Our supervisor will confirm the final price and schedule shortly.`
          : `تم تسجيل طلبك بنجاح برقم ${requestNumber}!${
              payOutcome.noticeAr
                ? ` ${payOutcome.noticeAr}`
                : ' سيقوم فريق سند بمراجعة التفاصيل وإرسال السعر النهائي وتأكيد موعد التوصيل خلال دقائق.'
            }`
      );
      setGiftCardMessage('');
      setNotes('');
      setTransferDraft(DEFAULT_SERVICE_TRANSFER_DRAFT);
    } catch (err) {
      const code = (err as { code?: string } | null)?.code;
      if (code === 'permission-denied') {
        setFormError(
          isEn
            ? 'Unable to submit request. Make sure your account is verified.'
            : 'تعذر إرسال الطلب — تأكد من توثيق حسابك (أو اختر الدفع كاش إن لم يكن حسابك موظفاً موثّقاً).'
        );
      } else {
        handleFirestoreError(err, OperationType.CREATE, `occasionRequests/${requestId}`);
        setFormError(
          isEn ? 'Failed to send request. Please try again.' : 'حدث خطأ أثناء إرسال الطلب. يرجى المحاولة مرة أخرى.'
        );
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCustomerAction(req: OccasionRequest, nextStatus: 'confirmed' | 'cancelled') {
    if (!userUid) return;
    setUpdatingReqId(req.id);
    try {
      await updateDoc(doc(db, 'occasionRequests', req.id), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      triggerHaptic('success');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `occasionRequests/${req.id}`);
    } finally {
      setUpdatingReqId(null);
    }
  }

  async function handleSubmitRating(req: OccasionRequest) {
    const draft = ratingDrafts[req.id];
    if (!draft || draft.stars < 1 || draft.stars > 5) return;
    setUpdatingReqId(req.id);
    try {
      await updateDoc(doc(db, 'occasionRequests', req.id), {
        customerRating: draft.stars,
        customerRatingNote: draft.note.trim().slice(0, 300),
        updatedAt: serverTimestamp(),
      });
      triggerHaptic('success');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `occasionRequests/${req.id}`);
    } finally {
      setUpdatingReqId(null);
    }
  }

  async function handleSupervisorUpdate(
    req: OccasionRequest,
    nextStatus: OccasionStatus,
    overridePrice?: number,
    overrideNote?: string
  ) {
    if (!isSupervisor) return;
    setUpdatingReqId(req.id);
    try {
      const priceVal =
        typeof overridePrice === 'number' && Number.isFinite(overridePrice) && overridePrice >= 0
          ? Math.min(200000, Math.round(overridePrice))
          : req.finalPriceEgp;
      const noteVal = (overrideNote ?? req.supervisorNote ?? '').trim().slice(0, 500);
      const handlerName = (userProfile?.fullName || userDisplayName || 'إشراف سند').slice(0, 120);

      await updateDoc(doc(db, 'occasionRequests', req.id), {
        status: nextStatus,
        finalPriceEgp: priceVal,
        supervisorNote: noteVal,
        handledByName: handlerName,
        updatedAt: serverTimestamp(),
      });
      triggerHaptic('success');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `occasionRequests/${req.id}`);
    } finally {
      setUpdatingReqId(null);
    }
  }

  return (
    <div dir={dir} className="space-y-8 max-w-6xl mx-auto">
      {/* Top Bar Back & Role View Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBackToStore}
          className="inline-flex items-center gap-2 text-xs font-bold text-slate-600 hover:text-[#13202C] transition-colors cursor-pointer"
        >
          <ArrowRight className={`w-4 h-4 ${isEn ? 'rotate-180' : ''}`} />
          <span>{isEn ? 'Back to Storefront' : 'العودة إلى المتجر'}</span>
        </button>

        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl border border-slate-200 overflow-x-auto max-w-full">
          <button
            type="button"
            onClick={() => setActiveTab('customer')}
            className={`px-3.5 py-2 text-xs font-bold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'customer'
                ? 'bg-white text-[#13202C] shadow-xs'
                : 'text-slate-600 hover:text-[#13202C]'
            }`}
          >
            {isEn ? 'Packages & Shops' : 'الباقات والمحلات'}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('shop_portal')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'shop_portal'
                ? 'bg-white text-[#13202C] shadow-xs'
                : 'text-slate-600 hover:text-[#13202C]'
            }`}
          >
            <Store className="w-3.5 h-3.5 text-[#C86D24]" />
            <span>{isEn ? "Gift & Sebou' Shops Portal" : 'بوابة محلات الهدايا والسبوع'}</span>
          </button>
          {isSupervisor && (
            <button
              type="button"
              onClick={() => setActiveTab('supervisor')}
              className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'supervisor'
                  ? 'bg-[#13202C] text-white shadow-xs'
                  : 'text-slate-600 hover:text-[#13202C]'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5 text-[#F59E0B]" />
              <span>{isEn ? 'Supervisor Desk' : 'إدارة الإشراف والمحلات'}</span>
              {pendingSupervisorCount > 0 && (
                <span className="font-mono-nums text-[11px] font-extrabold text-[#F59E0B]">
                  ({pendingSupervisorCount})
                </span>
              )}
            </button>
          )}
        </div>
      </div>

      {/* PARTNER GIFT & SEBOU SHOPS PORTAL */}
      {activeTab === 'shop_portal' ? (
        <OccasionShopPortalPanel
          mode="partner"
          userUid={userUid}
          isVerifiedUser={isVerifiedUser}
          isSupervisor={isSupervisor}
          userDisplayName={userDisplayName}
          userProfile={userProfile}
          shops={myShops}
          products={myProducts}
          onRequestAuth={onRequestAuth}
        />
      ) : isSupervisor && activeTab === 'supervisor' ? (
        <section className="space-y-5">
          {/* Supervisor Sub-tabs: Requests vs Partner Shops */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSupervisorSubTab('requests')}
              className={`px-4 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                supervisorSubTab === 'requests'
                  ? 'bg-[#13202C] text-white border-[#13202C]'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-[#C86D24]'
              }`}
            >
              {isEn ? `Occasion Orders (${allRequests.length})` : `طلبات المناسبات والسبوع (${allRequests.length})`}
            </button>
            <button
              type="button"
              onClick={() => setSupervisorSubTab('shops')}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                supervisorSubTab === 'shops'
                  ? 'bg-[#13202C] text-white border-[#13202C]'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-[#C86D24]'
              }`}
            >
              <Store className="w-3.5 h-3.5 text-[#F59E0B]" />
              <span>
                {isEn
                  ? `Partner Gift & Sebou' Shops (${allShops.length})`
                  : `محلات الهدايا والسبوع ومنتجاتها (${allShops.length})`}
              </span>
              {pendingShopsCount > 0 && (
                <span className="font-mono-nums text-[11px] font-extrabold text-[#F59E0B]">
                  ({pendingShopsCount} جديد)
                </span>
              )}
            </button>
          </div>

          {supervisorSubTab === 'shops' ? (
            <OccasionShopPortalPanel
              mode="supervisor"
              userUid={userUid}
              isVerifiedUser={isVerifiedUser}
              isSupervisor={isSupervisor}
              userDisplayName={userDisplayName}
              userProfile={userProfile}
              shops={allShops}
              products={allProducts}
              onRequestAuth={onRequestAuth}
            />
          ) : (
            <>
              <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h1 className="font-display text-xl font-extrabold text-[#13202C]">
                    {isEn
                      ? "Sanad Occasions & Sebou' — Supervisor Desk"
                      : 'إدارة طلبات سند مناسبات والسبوع'}
                  </h1>
                  <p className="text-xs text-slate-600 mt-1">
                    {isEn
                      ? 'Review incoming Sebou, flower, cake, and gift requests, quote final pricing, and advance fulfillment stages.'
                      : 'مراجعة تفاصيل طلبات السبوع والورد والتورت والهدايا، إرسال السعر النهائي للعميل، ومتابعة التجهيز والتوصيل في الموعد.'}
                  </p>
                </div>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  'all',
                  'pending_review',
                  'quoted',
                  'confirmed',
                  'preparing',
                  'out_for_delivery',
                  'delivered',
                ] as const
              ).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setSupervisorFilter(st)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                    supervisorFilter === st
                      ? 'bg-[#13202C] text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {st === 'all'
                    ? isEn
                      ? `All (${allRequests.length})`
                      : `الكل (${allRequests.length})`
                    : isEn
                      ? OCCASION_STATUS_META[st].labelEn
                      : OCCASION_STATUS_META[st].labelAr.split('—')[0].trim()}
                </button>
              ))}
            </div>
          </div>

          {visibleSupervisorRequests.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-sm text-slate-500">
              {isEn
                ? 'No occasion requests match this filter yet.'
                : 'لا توجد طلبات مناسبات أو سبوع في هذه الحالة حالياً.'}
            </div>
          ) : (
            <div className="space-y-4">
              {visibleSupervisorRequests.map((req) => {
                const draft = quoteDrafts[req.id] ?? {
                  price: String(req.finalPriceEgp > 0 ? req.finalPriceEgp : req.estimatedPriceEgp),
                  note: req.supervisorNote || '',
                };
                const statusMeta = OCCASION_STATUS_META[req.status];
                const isBusy = updatingReqId === req.id;

                return (
                  <div
                    key={req.id}
                    className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span className="font-mono-nums font-bold text-[#13202C]">
                            {req.requestNumber}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{OCCASION_TYPE_LABELS[req.occasionType].ar}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-nums">{req.eventDate}</span>
                          <span aria-hidden="true">·</span>
                          <span>{OCCASION_DELIVERY_SLOT_LABELS[req.deliverySlot].ar}</span>
                        </div>
                        <h3 className="font-display text-base font-bold text-[#13202C]">
                          {req.packageTitle}
                        </h3>
                        {req.shopName && (
                          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#9F1239]">
                            <Store className="w-3.5 h-3.5" />
                            <span>المحل المختار: {req.shopName}</span>
                          </div>
                        )}
                        <p className="text-xs text-slate-600">
                          العميل: <strong>{req.customerName}</strong> ({req.customerPhone})
                          {req.companyName ? ` · ${req.companyName}` : ''} · الدفع:{' '}
                          <strong>{PAYMENT_METHOD_LABELS[req.paymentMethod].label}</strong>
                        </p>
                      </div>
                      <span
                        className={`text-xs font-bold px-3 py-1 rounded-lg border ${statusMeta.bgClass} ${statusMeta.textClass}`}
                      >
                        {statusMeta.labelAr}
                      </span>
                    </div>

                    {/* Sebou & Delivery Details */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 bg-[#F8F9FA] rounded-xl p-3.5 text-xs text-slate-700">
                      <div className="space-y-1">
                        <div className="font-bold text-[#13202C]">
                          المستلم: {req.recipientName} {req.isSurprise ? '(توصيل كمفاجأة)' : ''}
                        </div>
                        <div>هاتف المستلم: {req.recipientPhone}</div>
                        <div>العنوان: {req.deliveryAddress}</div>
                        {req.giftCardMessage && (
                          <div className="text-[#9F1239] font-medium">
                            رسالة البطاقة: «{req.giftCardMessage}»
                          </div>
                        )}
                      </div>
                      <div className="space-y-1">
                        {req.occasionType === 'sebou' && (
                          <>
                            <div className="font-bold text-[#13202C]">
                              تفاصيل السبوع:{' '}
                              {req.sebouBabyGender === 'boy'
                                ? 'مولود ولد'
                                : req.sebouBabyGender === 'girl'
                                  ? 'مولودة بنت'
                                  : 'محايد'}{' '}
                              {req.sebouBabyName ? `· الاسم: ${req.sebouBabyName}` : ''}
                            </div>
                            <div className="font-mono-nums">
                              عدد علب التوزيعات: <strong>{req.sebouBoxesCount}</strong> علبة
                            </div>
                            {req.sebouExtras.length > 0 && (
                              <div>
                                الإضافات:{' '}
                                {req.sebouExtras
                                  .map(
                                    (id) =>
                                      SEBOU_EXTRAS_CATALOG.find((x) => x.id === id)?.labelAr || id
                                  )
                                  .join('، ')}
                              </div>
                            )}
                          </>
                        )}
                        <div>
                          السعر التقديري:{' '}
                          <strong className="font-mono-nums">
                            {formatEGP(req.estimatedPriceEgp)}
                          </strong>
                          {req.finalPriceEgp > 0 && (
                            <>
                              {' '}
                              · السعر المعتمد:{' '}
                              <strong className="font-mono-nums text-emerald-700">
                                {formatEGP(req.finalPriceEgp)}
                              </strong>
                            </>
                          )}
                        </div>
                        {req.notes && <div>ملاحظات العميل: {req.notes}</div>}
                      </div>
                    </div>

                    {/* Supervisor Pricing & Action Controls */}
                    {req.status !== 'delivered' && req.status !== 'cancelled' && (
                      <div className="flex flex-col lg:flex-row lg:items-end gap-3 pt-2 border-t border-slate-100">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 flex-1">
                          <div>
                            <label className="block text-[11px] font-bold text-slate-600 mb-1">
                              السعر النهائي المعتمد (ج.م)
                            </label>
                            <input
                              type="number"
                              min={1}
                              max={200000}
                              value={draft.price}
                              onChange={(e) =>
                                setQuoteDrafts((prev) => ({
                                  ...prev,
                                  [req.id]: { ...draft, price: e.target.value },
                                }))
                              }
                              className="w-full font-mono-nums text-xs px-3 py-2 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-bold text-slate-600 mb-1">
                              ملاحظة الإشراف للعميل
                            </label>
                            <input
                              type="text"
                              maxLength={500}
                              value={draft.note}
                              onChange={(e) =>
                                setQuoteDrafts((prev) => ({
                                  ...prev,
                                  [req.id]: { ...draft, note: e.target.value },
                                }))
                              }
                              placeholder="تفاصيل التنسيق أو موعد التسليم المؤكد"
                              className="w-full text-xs px-3 py-2 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
                            />
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {(req.status === 'pending_review' || req.status === 'quoted') && (
                            <button
                              type="button"
                              disabled={isBusy || Number(draft.price) <= 0}
                              onClick={() =>
                                handleSupervisorUpdate(
                                  req,
                                  'quoted',
                                  Number(draft.price),
                                  draft.note
                                )
                              }
                              className="px-3.5 py-2 rounded-lg bg-[#13202C] hover:bg-[#C86D24] text-white text-xs font-bold transition-colors disabled:opacity-50 cursor-pointer"
                            >
                              إرسال التسعير للعميل
                            </button>
                          )}
                          {req.status === 'confirmed' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                handleSupervisorUpdate(
                                  req,
                                  'preparing',
                                  Number(draft.price) || req.finalPriceEgp,
                                  draft.note
                                )
                              }
                              className="px-3.5 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold transition-colors disabled:opacity-50 cursor-pointer"
                            >
                              بدء التجهيز والتغليف
                            </button>
                          )}
                          {req.status === 'preparing' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                handleSupervisorUpdate(
                                  req,
                                  'out_for_delivery',
                                  Number(draft.price) || req.finalPriceEgp,
                                  draft.note
                                )
                              }
                              className="px-3.5 py-2 rounded-lg bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-xs font-bold transition-colors disabled:opacity-50 cursor-pointer"
                            >
                              خروج للتوصيل
                            </button>
                          )}
                          {req.status === 'out_for_delivery' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                handleSupervisorUpdate(
                                  req,
                                  'delivered',
                                  Number(draft.price) || req.finalPriceEgp,
                                  draft.note
                                )
                              }
                              className="px-3.5 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold transition-colors disabled:opacity-50 cursor-pointer"
                            >
                              تأكيد التسليم
                            </button>
                          )}
                          <a
                            href={buildWhatsAppUrl(
                              req.customerPhone,
                              `أهلاً ${req.customerName}، معك فريق سند مناسبات بخصوص طلبك رقم ${req.requestNumber} (${req.packageTitle}).`
                            )}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100 text-xs font-bold"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span>واتساب</span>
                          </a>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              handleSupervisorUpdate(
                                req,
                                'cancelled',
                                req.finalPriceEgp,
                                draft.note
                              )
                            }
                            className="px-3 py-2 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 text-xs font-bold cursor-pointer"
                          >
                            إلغاء
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
            </>
          )}
        </section>
      ) : (
        <>
          {/* 1. EDITORIAL HERO SECTION */}
          <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
            <div className="lg:col-span-6 p-6 sm:p-8 lg:p-10 flex flex-col justify-center space-y-5">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#9F1239]">
                <span>{isEn ? "Sanad Occasions & Sebou'" : 'سند مناسبات والسبوع'}</span>
                <span aria-hidden="true">·</span>
                <span className="text-slate-500">
                  {isEn ? 'Matrouh Scheduled Delivery' : 'توصيل مجدول داخل مطروح'}
                </span>
              </div>

              <h1 className="font-display text-2xl sm:text-3xl lg:text-4xl font-extrabold text-[#13202C] leading-tight [text-wrap:balance]">
                {isEn
                  ? "Newborn Sebou', Fresh Bouquets, Custom Cakes & Instant Gifts"
                  : 'تجهيز السبوع، بوكيهات الورد، التورت المصممة، والهدايا الفورية'}
              </h1>

              <p className="text-sm text-slate-600 leading-relaxed max-w-xl">
                {isEn
                  ? "Plan an authentic Egyptian Sebou' with personalized favor boxes and decorated ghorbal, or send fresh roses, artisan cakes, and surprise gift boxes on your exact chosen date—with cash or employee salary payment."
                  : 'جهّز سبوع مولودك بكل تفاصيله الأصلية (علب التوزيعات بالاسم، الغربال والهون، الشموع، البالونات، والتورتة) أو أرسل بوكيه ورد طبيعي أو بوكس هدية مفاجأة في الموعد الذي تحدده — كاش أو بخصم الراتب للموظفين.'}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    handleSwitchOccasionType('sebou');
                    formSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }}
                  className="px-5 py-3 bg-[#13202C] hover:bg-[#C86D24] text-white text-sm font-bold rounded-xl transition-colors whitespace-nowrap cursor-pointer"
                >
                  {isEn ? "Customize Sebou' & Occasion" : 'جهّز السبوع أو المناسبة الآن'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    document
                      .getElementById('occasions-packages-grid')
                      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }}
                  className="px-5 py-3 bg-white hover:bg-slate-50 text-[#13202C] border border-slate-200 text-sm font-bold rounded-xl transition-colors whitespace-nowrap cursor-pointer"
                >
                  {isEn ? 'Browse Packages & Shops' : 'استعرض الباقات والمحلات'}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('shop_portal')}
                  className="inline-flex items-center gap-1.5 px-4 py-3 text-[#9F1239] hover:text-[#13202C] text-xs font-bold transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Store className="w-4 h-4" />
                  <span>{isEn ? 'List Your Gift / Sebou Shop' : 'أضف محل الهدايا أو السبوع الخاص بك'}</span>
                </button>
              </div>

              <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                <span>{isEn ? 'Personalized baby-name printing' : 'طباعة اسم المولود على التوزيعات'}</span>
                <span aria-hidden="true">·</span>
                <span>{isEn ? 'Free printed gift card' : 'بطاقة إهداء مطبوعة مجاناً'}</span>
                <span aria-hidden="true">·</span>
                <span>{isEn ? 'Cash or salary installment' : 'كاش أو خصم من الراتب'}</span>
              </div>
            </div>

            <div className="lg:col-span-6 relative min-h-[240px] sm:min-h-[300px] lg:min-h-full bg-slate-100">
              {!failedImages.hero ? (
                <img
                  src={OCCASIONS_VISUALS.hero}
                  alt={
                    isEn
                      ? "Egyptian newborn Sebou' celebration table with roses and cake"
                      : 'طاولة تجهيز سبوع مولود مع بوكيه ورد وتورتة مناسبات'
                  }
                  referrerPolicy="no-referrer"
                  onError={() => setFailedImages((p) => ({ ...p, hero: true }))}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-[#13202C] to-[#2B3D4F] text-white">
                  <Gift className="w-12 h-12 text-[#F59E0B] mb-3" />
                  <span className="font-display font-bold text-lg">سند مناسبات والسبوع</span>
                </div>
              )}
            </div>
          </section>

          {/* 2. CURATED PACKAGES COLLECTION GRID */}
          <section id="occasions-packages-grid" className="space-y-5">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div>
                <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#13202C]">
                  {isEn ? 'Curated Packages & Sebou Sets' : 'باقات السبوع والهدايا والورد الجاهزة'}
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 mt-1">
                  {isEn
                    ? 'Pick a ready-made package and customize every detail below.'
                    : 'اختر الباقة المناسبة واضغط للتخصيص الفوري باسم المولود أو رسالة الإهداء وموعد التوصيل.'}
                </p>
              </div>

              {/* Interactive Filter Tabs */}
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl overflow-x-auto max-w-full">
                {(
                  [
                    { id: 'all', labelAr: 'الكل', labelEn: 'All' },
                    { id: 'sebou', labelAr: 'السبوع والمواليد', labelEn: "Sebou'" },
                    { id: 'flowers', labelAr: 'الورد الطبيعي', labelEn: 'Flowers' },
                    { id: 'cakes', labelAr: 'التورت', labelEn: 'Cakes' },
                    { id: 'gifts', labelAr: 'بوكسات الهدايا', labelEn: 'Gifts' },
                    { id: 'celebration', labelAr: 'الحفلات', labelEn: 'Events' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilterType(tab.id)}
                    className={`px-3 py-2 text-xs font-bold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      filterType === tab.id
                        ? 'bg-white text-[#13202C] shadow-xs'
                        : 'text-slate-600 hover:text-[#13202C]'
                    }`}
                  >
                    {isEn ? tab.labelEn : tab.labelAr}
                  </button>
                ))}
              </div>
            </div>

            {/* Partner Gift & Sebou' Shops Directory Strip */}
            {publicShops.length > 0 && (
              <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Store className="w-4 h-4 text-[#C86D24]" />
                    <h3 className="font-display text-sm font-extrabold text-[#13202C]">
                      {isEn
                        ? "Partner Gift & Sebou' Shops in Matrouh"
                        : 'محلات الهدايا والسبوع المشاركة في مطروح'}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('shop_portal')}
                    className="text-xs font-bold text-[#C86D24] hover:text-[#13202C] transition-colors cursor-pointer"
                  >
                    {isEn ? '+ Add Your Shop' : '+ أضف محلك ومنتجاتك'}
                  </button>
                </div>

                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  <button
                    type="button"
                    onClick={() => setSelectedShopFilterId('all')}
                    className={`px-3.5 py-2 rounded-xl border text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      selectedShopFilterId === 'all'
                        ? 'bg-[#13202C] text-white border-[#13202C]'
                        : 'bg-[#F8F9FA] text-[#13202C] border-slate-200 hover:border-[#C86D24]'
                    }`}
                  >
                    {isEn ? 'All Shops & Sanad Packages' : 'كل المحلات وباقات سند'}
                  </button>
                  {publicShops.map((shop) => {
                    const count = publicProducts.filter((p) => p.shopId === shop.id).length;
                    const active = selectedShopFilterId === shop.id;
                    return (
                      <button
                        key={shop.id}
                        type="button"
                        onClick={() => setSelectedShopFilterId(shop.id)}
                        className={`inline-flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#C86D24] text-white border-[#C86D24]'
                            : 'bg-[#F8F9FA] text-[#13202C] border-slate-200 hover:border-[#C86D24]'
                        }`}
                      >
                        {shop.logoUrl ? (
                          <img
                            src={shop.logoUrl}
                            alt={shop.shopName}
                            referrerPolicy="no-referrer"
                            className="w-5 h-5 rounded-md object-cover shrink-0"
                          />
                        ) : (
                          <Store className="w-3.5 h-3.5 shrink-0" />
                        )}
                        <span>{shop.shopName}</span>
                        <span
                          className={`font-mono-nums text-[11px] ${
                            active ? 'text-white/90' : 'text-slate-500'
                          }`}
                        >
                          ({count})
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Partner Shop Published Products Grid */}
            {visiblePartnerProducts.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-base font-extrabold text-[#13202C]">
                    {selectedShopFilterId === 'all'
                      ? isEn
                        ? "Products from Partner Gift & Sebou' Shops"
                        : 'منتجات محلات الهدايا والسبوع المشاركة'
                      : publicShops.find((s) => s.id === selectedShopFilterId)?.shopName}
                  </h3>
                  <span className="font-mono-nums text-xs text-slate-500">
                    {visiblePartnerProducts.length} {isEn ? 'items' : 'منتج'}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {visiblePartnerProducts.map((prod) => {
                    const isSelected = selectedPackageId === prod.id && selectedOrderShopId === prod.shopId;
                    const shopMeta = publicShops.find((s) => s.id === prod.shopId);
                    return (
                      <article
                        key={prod.id}
                        className={`bg-white rounded-2xl border overflow-hidden flex flex-col transition-all duration-150 hover:-translate-y-0.5 ${
                          isSelected
                            ? 'border-[#C86D24] ring-1 ring-[#C86D24]/30'
                            : 'border-slate-200'
                        }`}
                      >
                        <div className="aspect-[4/3] w-full bg-slate-100 overflow-hidden">
                          {prod.imageUrl && !failedImages[prod.id] ? (
                            <img
                              src={prod.imageUrl}
                              alt={prod.title}
                              referrerPolicy="no-referrer"
                              onError={() => setFailedImages((p) => ({ ...p, [prod.id]: true }))}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center bg-slate-100 text-slate-400">
                              {renderOccasionIcon(prod.occasionType, 'w-10 h-10')}
                            </div>
                          )}
                        </div>

                        <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                          <div className="space-y-2">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                              <span className="font-bold text-[#9F1239]">{prod.shopName}</span>
                              <span aria-hidden="true">·</span>
                              <span>
                                {isEn
                                  ? OCCASION_TYPE_LABELS[prod.occasionType].en
                                  : OCCASION_TYPE_LABELS[prod.occasionType].shortAr}
                              </span>
                              {shopMeta && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="truncate">
                                    {isEn
                                      ? OCCASION_SHOP_SPECIALTY_LABELS[shopMeta.specialty].en
                                      : OCCASION_SHOP_SPECIALTY_LABELS[shopMeta.specialty].ar}
                                  </span>
                                </>
                              )}
                            </div>

                            <h3 className="font-display text-base font-bold text-[#13202C] leading-snug">
                              {prod.title}
                            </h3>

                            {prod.description && (
                              <p className="text-xs text-slate-600 leading-relaxed">
                                {prod.description}
                              </p>
                            )}

                            {prod.highlights && prod.highlights.length > 0 && (
                              <ul className="pt-2 space-y-1.5 text-xs text-slate-700 border-t border-slate-100">
                                {prod.highlights.map((line, idx) => (
                                  <li key={idx} className="flex items-start gap-2">
                                    <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                                    <span>{line}</span>
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>

                          <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                            <div>
                              <div className="text-[11px] text-slate-500">
                                {isEn ? 'Shop Price' : 'سعر المحل'}
                              </div>
                              <div className="font-mono-nums text-base font-extrabold text-[#13202C]">
                                {formatEGP(prod.priceEgp)}
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => handleSelectPartnerProduct(prod)}
                              className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                                isSelected
                                  ? 'bg-[#C86D24] text-white'
                                  : 'bg-[#13202C] hover:bg-[#C86D24] text-white'
                              }`}
                            >
                              {isSelected
                                ? isEn
                                  ? 'Selected ✓'
                                  : 'تم الاختيار ✓'
                                : isEn
                                  ? 'Order from Shop'
                                  : 'اطلب من هذا المحل'}
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>
            )}

            {selectedShopFilterId !== 'all' && visiblePartnerProducts.length === 0 && (
              <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-xs text-slate-500">
                {isEn
                  ? 'No active products published by this shop in the selected category yet.'
                  : 'لم يقم هذا المحل بنشر منتجات في هذا التصنيف بعد.'}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredPackages.map((pkg) => {
                const isSelected = selectedPackageId === pkg.id && occasionType === pkg.occasionType;
                return (
                  <article
                    key={pkg.id}
                    className={`bg-white rounded-2xl border overflow-hidden flex flex-col transition-all duration-150 hover:-translate-y-0.5 ${
                      isSelected ? 'border-[#C86D24] ring-1 ring-[#C86D24]/30' : 'border-slate-200'
                    }`}
                  >
                    <div className="aspect-[4/3] w-full bg-slate-100 overflow-hidden">
                      {!failedImages[pkg.id] ? (
                        <img
                          src={pkg.imageUrl}
                          alt={isEn ? pkg.titleEn : pkg.titleAr}
                          referrerPolicy="no-referrer"
                          onError={() => setFailedImages((p) => ({ ...p, [pkg.id]: true }))}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center bg-slate-100 text-slate-400">
                          {renderOccasionIcon(pkg.occasionType, 'w-10 h-10')}
                        </div>
                      )}
                    </div>

                    <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                          <span>
                            {isEn
                              ? OCCASION_TYPE_LABELS[pkg.occasionType].en
                              : OCCASION_TYPE_LABELS[pkg.occasionType].ar}
                          </span>
                          {pkg.featured && (
                            <span className="font-semibold text-[#9F1239]">
                              {isEn ? 'Most Requested' : 'الأكثر طلباً'}
                            </span>
                          )}
                        </div>

                        <h3 className="font-display text-base font-bold text-[#13202C] leading-snug">
                          {isEn ? pkg.titleEn : pkg.titleAr}
                        </h3>

                        <p className="text-xs text-slate-600 leading-relaxed">
                          {isEn ? pkg.subtitleEn : pkg.subtitleAr}
                        </p>

                        <ul className="pt-2 space-y-1.5 text-xs text-slate-700 border-t border-slate-100">
                          {(isEn ? pkg.highlightsEn : pkg.highlightsAr).map((line, idx) => (
                            <li key={idx} className="flex items-start gap-2">
                              <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                              <span>{line}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                        <div>
                          <div className="text-[11px] text-slate-500">
                            {isEn ? 'Starts from' : 'تبدأ من'}
                          </div>
                          <div className="font-mono-nums text-base font-extrabold text-[#13202C]">
                            {formatEGP(pkg.startingPriceEgp)}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleSelectPackage(pkg)}
                          className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                            isSelected
                              ? 'bg-[#C86D24] text-white'
                              : 'bg-[#13202C] hover:bg-[#C86D24] text-white'
                          }`}
                        >
                          {isSelected
                            ? isEn
                              ? 'Selected ✓'
                              : 'تم الاختيار ✓'
                            : isEn
                              ? 'Customize & Book'
                              : 'اختر وخصّص الباقة'}
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>

          {/* 3. CUSTOMIZER & SCHEDULED BOOKING FORM */}
          <section
            ref={formSectionRef}
            className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-6"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
              <div>
                <h2 className="font-display text-xl font-extrabold text-[#13202C]">
                  {isEn ? "Customize Your Occasion or Sebou' Order" : 'خصّص طلب المناسبة أو السبوع'}
                </h2>
                <p className="text-xs text-slate-600 mt-1">
                  {isEn
                    ? 'Fill in your preferred date, Sebou options or gift card message, and our team will confirm immediately.'
                    : 'حدد تفاصيل السبوع أو الهدية وموعد التسليم المفضل، وسيؤكد معك الإشراف السعر النهائي والتنفيذ في موعدك.'}
                </p>
              </div>
              <div className="text-start sm:text-end">
                <div className="text-[11px] text-slate-500">
                  {isEn ? 'Estimated Total' : 'التقدير المبدئي'}
                </div>
                <div className="font-mono-nums text-2xl font-extrabold text-[#13202C]">
                  {formatEGP(estimatedPriceEgp)}
                </div>
              </div>
            </div>

            {!userUid && (
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-amber-950 font-medium">
                  {isEn
                    ? 'Sign in to submit your scheduled occasion or Sebou order and track its preparation live.'
                    : 'سجّل دخولك أولاً لتثبيت طلب السبوع أو الهدية ومتابعة مراحل التجهيز والتوصيل لحظة بلحظة.'}
                </p>
                <button
                  type="button"
                  onClick={onRequestAuth}
                  className="px-4 py-2 rounded-lg bg-[#13202C] hover:bg-[#C86D24] text-white text-xs font-bold whitespace-nowrap cursor-pointer"
                >
                  {isEn ? 'Sign In' : 'تسجيل الدخول'}
                </button>
              </div>
            )}

            <form onSubmit={handleSubmitRequest} className="space-y-6">
              {selectedOrderShopName && (
                <div className="rounded-xl bg-[#FDF2F4] border border-[#FBCFE8] px-4 py-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#9F1239]">
                    <Store className="w-4 h-4 shrink-0" />
                    <span>
                      {isEn
                        ? `Ordering from partner shop: ${selectedOrderShopName}`
                        : `الطلب من المحل المشارك: ${selectedOrderShopName}`}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedOrderShopId('');
                      setSelectedOrderShopName('');
                      setSelectedPartnerPriceEgp(null);
                    }}
                    className="inline-flex items-center gap-1 text-xs font-bold text-slate-600 hover:text-[#13202C] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>{isEn ? 'Clear shop' : 'إلغاء المحل'}</span>
                  </button>
                </div>
              )}

              {/* Step 1: Occasion Type */}
              <div className="space-y-2.5">
                <label className="block text-xs font-bold text-[#13202C]">
                  {isEn ? '1. Occasion Type' : '1. نوع المناسبة'}
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
                  {(['sebou', 'flowers', 'cakes', 'gifts', 'celebration'] as OccasionType[]).map(
                    (type) => {
                      const active = occasionType === type;
                      return (
                        <button
                          key={type}
                          type="button"
                          onClick={() => handleSwitchOccasionType(type)}
                          className={`flex items-center justify-center gap-2 px-3 py-3 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#13202C] text-white border-[#13202C]'
                              : 'bg-[#F8F9FA] text-[#13202C] border-slate-200 hover:border-[#C86D24]'
                          }`}
                        >
                          {renderOccasionIcon(type, 'w-4 h-4 shrink-0')}
                          <span className="truncate">
                            {isEn ? OCCASION_TYPE_LABELS[type].en : OCCASION_TYPE_LABELS[type].shortAr}
                          </span>
                        </button>
                      );
                    }
                  )}
                </div>
              </div>

              {/* Dedicated Sebou' Customizer Block */}
              {occasionType === 'sebou' && (
                <div className="rounded-2xl bg-[#F8F9FA] border border-slate-200 p-5 space-y-5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm font-extrabold text-[#13202C]">
                      <Baby className="w-4 h-4 text-[#9F1239]" />
                      <span>{isEn ? "Sebou' & Newborn Customization" : 'تخصيص مستلزمات السبوع والمولود'}</span>
                    </div>
                    <span className="font-mono-nums text-xs text-slate-600">
                      {isEn
                        ? `${SEBOU_BOX_UNIT_PRICE_EGP} EGP / favor box`
                        : `${SEBOU_BOX_UNIT_PRICE_EGP} ج.م / علبة توزيعات`}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="block text-xs font-bold text-slate-700">
                        {isEn ? 'Baby Theme / Gender' : 'تصميم وألوان السبوع'}
                      </label>
                      <div className="grid grid-cols-3 gap-2">
                        {(
                          [
                            { id: 'boy', ar: 'مولود ولد', en: 'Baby Boy' },
                            { id: 'girl', ar: 'مولودة بنت', en: 'Baby Girl' },
                            { id: 'neutral', ar: 'ذهبي محايد', en: 'Gold Neutral' },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setSebouBabyGender(opt.id)}
                            className={`py-2.5 px-2 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                              sebouBabyGender === opt.id
                                ? 'bg-[#13202C] text-white border-[#13202C]'
                                : 'bg-white text-slate-700 border-slate-200 hover:border-[#C86D24]'
                            }`}
                          >
                            {isEn ? opt.en : opt.ar}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <label className="block text-xs font-bold text-slate-700">
                        {isEn ? 'Baby Name (for Boxes & Cake)' : 'اسم المولود (للطباعة على العلب واللافتة)'}
                      </label>
                      <input
                        type="text"
                        maxLength={80}
                        value={sebouBabyName}
                        onChange={(e) => setSebouBabyName(e.target.value)}
                        placeholder={isEn ? 'e.g. Adam / Laila' : 'مثال: آدم / ليلى / يوسف'}
                        className="w-full text-sm px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-[#C86D24]"
                      />
                    </div>
                  </div>

                  {/* Boxes Quantity Selector */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-xs font-bold text-slate-700">
                        {isEn ? "Number of Sebou' Favor Boxes" : 'عدد علب وتوزيعات السبوع'}
                      </label>
                      <span className="font-mono-nums text-xs font-extrabold text-[#13202C]">
                        {sebouBoxesCount} {isEn ? 'boxes' : 'علبة'} (
                        {formatEGP(sebouBoxesCount * SEBOU_BOX_UNIT_PRICE_EGP)})
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {SEBOU_BOX_PRESETS.map((qty) => (
                        <button
                          key={qty}
                          type="button"
                          onClick={() => setSebouBoxesCount(qty)}
                          className={`font-mono-nums px-3.5 py-2 rounded-lg border text-xs font-bold transition-colors cursor-pointer ${
                            sebouBoxesCount === qty
                              ? 'bg-[#C86D24] text-white border-[#C86D24]'
                              : 'bg-white text-[#13202C] border-slate-200 hover:border-[#C86D24]'
                          }`}
                        >
                          {qty} {isEn ? 'boxes' : 'علبة'}
                        </button>
                      ))}
                      <input
                        type="number"
                        min={0}
                        max={500}
                        value={sebouBoxesCount}
                        onChange={(e) =>
                          setSebouBoxesCount(
                            Math.max(0, Math.min(500, parseInt(e.target.value || '0', 10) || 0))
                          )
                        }
                        aria-label={isEn ? 'Custom box count' : 'عدد مخصص'}
                        className="w-24 font-mono-nums text-xs px-3 py-2 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
                      />
                    </div>
                  </div>

                  {/* Sebou' Essentials Checklist */}
                  <div className="space-y-2">
                    <label className="block text-xs font-bold text-slate-700">
                      {isEn ? "Add Sebou' Essentials" : 'مستلزمات السبوع الإضافية'}
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                      {SEBOU_EXTRAS_CATALOG.map((extra) => {
                        const checked = sebouExtras.includes(extra.id);
                        return (
                          <button
                            key={extra.id}
                            type="button"
                            onClick={() => toggleSebouExtra(extra.id)}
                            className={`flex items-start justify-between gap-2 p-3 rounded-xl border text-start transition-colors cursor-pointer ${
                              checked
                                ? 'bg-white border-[#C86D24] text-[#13202C]'
                                : 'bg-white/70 border-slate-200 text-slate-600 hover:border-slate-300'
                            }`}
                          >
                            <div className="flex items-start gap-2 min-w-0">
                              <span
                                className={`w-4 h-4 rounded mt-0.5 flex items-center justify-center shrink-0 border ${
                                  checked
                                    ? 'bg-[#C86D24] border-[#C86D24] text-white'
                                    : 'border-slate-300 bg-white'
                                }`}
                              >
                                {checked && <Check className="w-3 h-3" />}
                              </span>
                              <span className="text-xs font-semibold leading-snug">
                                {isEn ? extra.labelEn : extra.labelAr}
                              </span>
                            </div>
                            <span className="font-mono-nums text-[11px] font-bold text-[#9A4E12] whitespace-nowrap shrink-0">
                              +{extra.priceEgp}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* Step 2: Date, Time Slot & Package Title */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                    <Gift className="w-3.5 h-3.5 text-slate-400" />
                    <span>{isEn ? 'Order / Package Title' : 'اسم الطلب أو الباقة'}</span>
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={140}
                    value={packageTitle}
                    onChange={(e) => setPackageTitle(e.target.value)}
                    placeholder={isEn ? 'e.g. Newborn Sebou Setup' : 'مثال: باقة السبوع الملكي أو بوكيه جوري'}
                    className="w-full text-sm px-3.5 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-xl focus:outline-none focus:border-[#C86D24] focus:bg-white"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                    <Calendar className="w-3.5 h-3.5 text-slate-400" />
                    <span>{isEn ? 'Scheduled Delivery Date' : 'تاريخ المناسبة / التوصيل'}</span>
                  </label>
                  <input
                    type="date"
                    required
                    min={getTodayIsoDate()}
                    value={eventDate}
                    onChange={(e) => setEventDate(e.target.value)}
                    className="w-full font-mono-nums text-sm px-3.5 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-xl focus:outline-none focus:border-[#C86D24] focus:bg-white"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                    <Clock className="w-3.5 h-3.5 text-slate-400" />
                    <span>{isEn ? 'Preferred Time Window' : 'الفترة المفضلة للتسليم'}</span>
                  </label>
                  <select
                    value={deliverySlot}
                    onChange={(e) => setDeliverySlot(e.target.value as OccasionDeliverySlot)}
                    className="w-full text-sm px-3.5 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-xl focus:outline-none focus:border-[#C86D24] focus:bg-white"
                  >
                    {(['morning', 'afternoon', 'evening', 'night'] as OccasionDeliverySlot[]).map(
                      (slot) => (
                        <option key={slot} value={slot}>
                          {isEn
                            ? OCCASION_DELIVERY_SLOT_LABELS[slot].en
                            : OCCASION_DELIVERY_SLOT_LABELS[slot].ar}
                        </option>
                      )
                    )}
                  </select>
                </div>
              </div>

              {/* Step 3: Recipient & Surprise Delivery Mode */}
              <div className="space-y-3 pt-2 border-t border-slate-100">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#13202C]">
                    {isEn ? '2. Delivery Recipient' : '2. بيانات المستلم والعنوان'}
                  </span>
                  <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                    <button
                      type="button"
                      onClick={() => handleToggleSurprise(false)}
                      className={`px-3 py-1.5 text-xs font-bold rounded-md transition-colors cursor-pointer ${
                        !isSurprise ? 'bg-white text-[#13202C] shadow-xs' : 'text-slate-600'
                      }`}
                    >
                      {isEn ? 'Deliver to Me' : 'استلام على عنواني'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleSurprise(true)}
                      className={`px-3 py-1.5 text-xs font-bold rounded-md transition-colors cursor-pointer ${
                        isSurprise ? 'bg-[#9F1239] text-white shadow-xs' : 'text-slate-600'
                      }`}
                    >
                      {isEn ? 'Send as a Surprise' : 'إرسال كمفاجأة لشخص آخر'}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-1.5">
                    <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                      <User className="w-3.5 h-3.5 text-slate-400" />
                      <span>{isEn ? 'Recipient Name' : 'اسم المستلم'}</span>
                    </label>
                    <input
                      type="text"
                      required
                      minLength={2}
                      maxLength={120}
                      value={recipientName}
                      onChange={(e) => setRecipientName(e.target.value)}
                      placeholder={isEn ? 'Full name' : 'الاسم بالكامل'}
                      className="w-full text-sm px-3.5 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-xl focus:outline-none focus:border-[#C86D24] focus:bg-white"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                      <Phone className="w-3.5 h-3.5 text-slate-400" />
                      <span>{isEn ? 'Recipient Phone' : 'رقم تليفون المستلم'}</span>
                    </label>
                    <input
                      type="tel"
                      required
                      minLength={8}
                      maxLength={25}
                      dir="ltr"
                      value={recipientPhone}
                      onChange={(e) => setRecipientPhone(e.target.value)}
                      placeholder="01XXXXXXXXX"
                      className="w-full font-mono-nums text-sm text-right px-3.5 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-xl focus:outline-none focus:border-[#C86D24] focus:bg-white"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                      <MapPin className="w-3.5 h-3.5 text-slate-400" />
                      <span>{isEn ? 'Delivery Address (Matrouh)' : 'عنوان التوصيل بالتفصيل'}</span>
                    </label>
                    <input
                      type="text"
                      required
                      minLength={5}
                      maxLength={400}
                      value={deliveryAddress}
                      onChange={(e) => setDeliveryAddress(e.target.value)}
                      placeholder={isEn ? 'Street, building, landmark' : 'المنطقة، الشارع، العمارة وأقرب علامة مميزة'}
                      className="w-full text-sm px-3.5 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-xl focus:outline-none focus:border-[#C86D24] focus:bg-white"
                    />
                  </div>
                </div>
              </div>

              {/* Step 4: Gift Card Message, Notes & Payment Method */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
                <div className="space-y-1.5">
                  <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                    <Heart className="w-3.5 h-3.5 text-[#9F1239]" />
                    <span>
                      {isEn
                        ? 'Printed Gift Card Message (Optional)'
                        : 'رسالة بطاقة الإهداء المطبوعة (اختياري — مجاناً)'}
                    </span>
                  </label>
                  <textarea
                    rows={3}
                    maxLength={300}
                    value={giftCardMessage}
                    onChange={(e) => setGiftCardMessage(e.target.value)}
                    placeholder={
                      isEn
                        ? 'Write your warm message to be printed on an ivory greeting card...'
                        : 'مثال: ألف مبروك المولود الجديد، جعله الله قرة عين لكما — أو عبارة التهنئة التي تود طباعتها على الكارت...'
                    }
                    className="w-full text-sm px-3.5 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-xl focus:outline-none focus:border-[#C86D24] focus:bg-white resize-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-slate-700">
                    {isEn
                      ? 'Extra Colors, Cake Flavor, or Coordination Notes'
                      : 'تفاصيل إضافية (نكهة التورتة، ألوان الورد أو البالونات، ملاحظات)'}
                  </label>
                  <textarea
                    rows={3}
                    maxLength={600}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder={
                      isEn
                        ? 'Any preferred colors, cake flavors, or special timing instructions...'
                        : 'مثال: تورتة شوكولاتة وفانيليا، ألوان بالونات بيج وذهبي، الاتصال قبل الوصول بنصف ساعة...'
                    }
                    className="w-full text-sm px-3.5 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-xl focus:outline-none focus:border-[#C86D24] focus:bg-white resize-none"
                  />
                </div>
              </div>

              {/* Payment Method Selection: Cash / InstaPay / Visa / Employee Credit */}
              <div className="pt-2 border-t border-slate-100">
                <ServicePaymentSelector
                  paymentMethod={paymentMethod}
                  onChangePaymentMethod={setPaymentMethod}
                  transferState={transferDraft}
                  onChangeTransferState={setTransferDraft}
                  amountEgp={Math.max(0, Math.round(estimatedPriceEgp))}
                  allowEmployeeCredit={true}
                  isVerifiedEmployee={canUseSalaryPayment}
                  isEn={isEn}
                  label={isEn ? '3. Preferred Payment Method' : '3. طريقة السداد المفضلة'}
                />
              </div>

              {formError && (
                <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-800">
                  {formError}
                </div>
              )}

              {formSuccess && (
                <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-900 flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-700" />
                  <span>{formSuccess}</span>
                </div>
              )}

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-3 border-t border-slate-100">
                <div className="text-xs text-slate-600">
                  {isEn
                    ? 'Estimated total is confirmed by our team before any preparation begins.'
                    : 'السعر التقديري للمراجعة المبدئية — لا يبدأ التنفيذ إلا بعد موافقتك على السعر النهائي.'}
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-sm font-bold transition-colors disabled:opacity-50 whitespace-nowrap cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  <span>
                    {submitting
                      ? isEn
                        ? 'Submitting...'
                        : 'جاري إرسال الطلب...'
                      : isEn
                        ? 'Confirm Occasion Request'
                        : 'إرسال طلب المناسبة والسبوع'}
                  </span>
                </button>
              </div>
            </form>
          </section>

          {/* 4. CUSTOMER REAL-TIME OCCASION REQUESTS */}
          {userUid && (
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-extrabold text-[#13202C]">
                  {isEn ? "My Occasions & Sebou' Orders" : 'طلباتي للمناسبات والسبوع'}
                </h2>
                <span className="font-mono-nums text-xs text-slate-500">
                  {myRequests.length} {isEn ? 'requests' : 'طلب'}
                </span>
              </div>

              {!myRequestsLoaded ? (
                <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-xs text-slate-500">
                  {isEn ? 'Loading your requests...' : 'جاري تحميل طلباتك...'}
                </div>
              ) : myRequests.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-xs text-slate-500">
                  {isEn
                    ? 'You have not booked any occasion or Sebou orders yet.'
                    : 'لم تقم بإرسال أي طلبات مناسبات أو سبوع بعد — اختر باقة من الأعلى للبدء.'}
                </div>
              ) : (
                <div className="space-y-4">
                  {myRequests.map((req) => {
                    const statusMeta = OCCASION_STATUS_META[req.status];
                    const stepIdx = PROGRESS_STEPS.findIndex((s) => s.key === req.status);
                    const isBusy = updatingReqId === req.id;
                    const ratingDraft = ratingDrafts[req.id] ?? { stars: 5, note: '' };

                    return (
                      <div
                        key={req.id}
                        className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                              <span className="font-mono-nums font-bold text-[#13202C]">
                                {req.requestNumber}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>
                                {isEn
                                  ? OCCASION_TYPE_LABELS[req.occasionType].en
                                  : OCCASION_TYPE_LABELS[req.occasionType].ar}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono-nums">{req.eventDate}</span>
                              <span aria-hidden="true">·</span>
                              <span>
                                {isEn
                                  ? OCCASION_DELIVERY_SLOT_LABELS[req.deliverySlot].en
                                  : OCCASION_DELIVERY_SLOT_LABELS[req.deliverySlot].ar}
                              </span>
                            </div>
                            <h3 className="font-display text-base font-bold text-[#13202C]">
                              {req.packageTitle}
                            </h3>
                            {req.shopName && (
                              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#9F1239]">
                                <Store className="w-3.5 h-3.5" />
                                <span>
                                  {isEn ? `Shop: ${req.shopName}` : `المحل: ${req.shopName}`}
                                </span>
                              </div>
                            )}
                            <ServicePaymentStatusBadge
                              serviceType="occasions"
                              requestId={req.id}
                              requestNumber={req.requestNumber}
                              paymentMethod={req.paymentMethod}
                              amountEgp={
                                req.finalPriceEgp > 0 ? req.finalPriceEgp : req.estimatedPriceEgp
                              }
                              customerId={req.customerId}
                              customerName={req.customerName}
                              customerPhone={req.customerPhone}
                              customerEmail={userProfile?.email || ''}
                              customerAddress={req.deliveryAddress}
                              isEn={isEn}
                            />
                          </div>

                          <span
                            className={`text-xs font-bold px-3 py-1 rounded-lg border ${statusMeta.bgClass} ${statusMeta.textClass}`}
                          >
                            {isEn ? statusMeta.labelEn : statusMeta.labelAr}
                          </span>
                        </div>

                        {/* Progress Track */}
                        {req.status !== 'cancelled' && (
                          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                            {PROGRESS_STEPS.map((st, idx) => {
                              const done = idx <= stepIdx;
                              return (
                                <div key={st.key} className="space-y-1">
                                  <div
                                    className={`h-1.5 rounded-full ${
                                      done ? 'bg-[#C86D24]' : 'bg-slate-200'
                                    }`}
                                  />
                                  <div
                                    className={`text-[11px] font-semibold truncate ${
                                      done ? 'text-[#13202C]' : 'text-slate-400'
                                    }`}
                                  >
                                    {isEn ? st.en : st.ar}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs text-slate-600 bg-[#F8F9FA] rounded-xl p-3.5">
                          <div className="space-y-1">
                            <div>
                              {isEn ? 'Recipient:' : 'المستلم:'}{' '}
                              <strong className="text-[#13202C]">{req.recipientName}</strong> (
                              {req.recipientPhone})
                            </div>
                            <div>
                              {isEn ? 'Address:' : 'العنوان:'} {req.deliveryAddress}
                            </div>
                            {req.giftCardMessage && (
                              <div className="text-[#9F1239]">
                                {isEn ? 'Gift Card:' : 'بطاقة الإهداء:'} «{req.giftCardMessage}»
                              </div>
                            )}
                          </div>
                          <div className="space-y-1">
                            {req.occasionType === 'sebou' && (
                              <div>
                                {isEn ? "Sebou' details:" : 'السبوع:'}{' '}
                                <strong className="font-mono-nums">{req.sebouBoxesCount}</strong>{' '}
                                {isEn ? 'boxes' : 'علبة'}
                                {req.sebouBabyName ? ` · ${req.sebouBabyName}` : ''}
                              </div>
                            )}
                            <div>
                              {req.finalPriceEgp > 0 ? (
                                <>
                                  {isEn ? 'Final Quoted Price:' : 'السعر النهائي المعتمد:'}{' '}
                                  <strong className="font-mono-nums text-emerald-700 text-sm">
                                    {formatEGP(req.finalPriceEgp)}
                                  </strong>
                                </>
                              ) : (
                                <>
                                  {isEn ? 'Estimated Price:' : 'التقدير المبدئي:'}{' '}
                                  <strong className="font-mono-nums text-[#13202C]">
                                    {formatEGP(req.estimatedPriceEgp)}
                                  </strong>
                                </>
                              )}
                            </div>
                            {req.supervisorNote && (
                              <div className="text-indigo-900 font-medium">
                                {isEn ? 'Team note:' : 'ملاحظة سند:'} {req.supervisorNote}
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Customer Actions: Confirm Quote or Cancel */}
                        {(req.status === 'pending_review' || req.status === 'quoted') && (
                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            {req.status === 'quoted' && req.finalPriceEgp > 0 && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleCustomerAction(req, 'confirmed')}
                                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold transition-colors disabled:opacity-50 cursor-pointer"
                              >
                                <CheckCircle2 className="w-4 h-4" />
                                <span>
                                  {isEn
                                    ? `Approve Quote (${formatEGP(req.finalPriceEgp)})`
                                    : `موافقة وتأكيد التنفيذ (${formatEGP(req.finalPriceEgp)})`}
                                </span>
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleCustomerAction(req, 'cancelled')}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold transition-colors disabled:opacity-50 cursor-pointer"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              <span>{isEn ? 'Cancel Request' : 'إلغاء الطلب'}</span>
                            </button>
                          </div>
                        )}

                        {/* Rating after delivery */}
                        {req.status === 'delivered' && req.customerRating === 0 && (
                          <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center gap-3">
                            <div className="flex items-center gap-1">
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
                                  aria-label={`${star} stars`}
                                >
                                  <Star
                                    className={`w-5 h-5 ${
                                      star <= ratingDraft.stars
                                        ? 'fill-amber-400 text-amber-400'
                                        : 'text-slate-300'
                                    }`}
                                  />
                                </button>
                              ))}
                            </div>
                            <input
                              type="text"
                              maxLength={300}
                              value={ratingDraft.note}
                              onChange={(e) =>
                                setRatingDrafts((prev) => ({
                                  ...prev,
                                  [req.id]: { ...ratingDraft, note: e.target.value },
                                }))
                              }
                              placeholder={
                                isEn
                                  ? 'How was the quality & timing?'
                                  : 'شاركنا رأيك في التجهيز والتوقيت (اختياري)'
                              }
                              className="flex-1 text-xs px-3 py-2 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
                            />
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleSubmitRating(req)}
                              className="px-4 py-2 rounded-lg bg-[#13202C] hover:bg-[#C86D24] text-white text-xs font-bold whitespace-nowrap cursor-pointer"
                            >
                              {isEn ? 'Submit Rating' : 'إرسال التقييم'}
                            </button>
                          </div>
                        )}

                        {req.customerRating > 0 && (
                          <div className="flex items-center gap-2 text-xs text-amber-700 font-semibold">
                            <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                            <span className="font-mono-nums">{req.customerRating}/5</span>
                            {req.customerRatingNote && (
                              <span className="text-slate-600 font-normal">
                                · {req.customerRatingNote}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
}
