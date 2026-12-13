import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Calendar,
  Camera,
  CheckCircle2,
  ChevronRight,
  Clock,
  LocateFixed,
  Lock,
  MapPin,
  MessageCircle,
  Phone,
  RotateCcw,
  Save,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Star,
  Trash2,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import {
  addDoc,
  collection,
  deleteDoc,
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
  APARTMENT_AREAS_LIST,
  ApartmentListing,
  CLEANING_PACKAGES_META,
  CLEANING_STATUS_META,
  CleaningPackageType,
  CleaningPricingConfig,
  CleaningRequest,
  CleaningStatus,
  CleaningTeamProvider,
  DEFAULT_CLEANING_PRICING_CONFIG,
  PaymentMethod,
  UserProfile,
} from '../types';
import { calculateCleaningPricing } from '../utils/sanadFees';
import { compressImageFileToDataUrl } from '../utils/imageUpload';
import { formatEGP } from '../utils/pricing';
import { sendSanadNotification } from '../utils/sanadNotifications';
import { ServicePaymentSelector } from './ServicePaymentSelector';
import { ServicePaymentStatusBadge } from './ServicePaymentStatusBadge';
import {
  DEFAULT_SERVICE_TRANSFER_DRAFT,
  ServiceTransferDraft,
  finalizeServicePaymentAfterBooking,
  resolveSafeServicePaymentMethod,
} from '../utils/servicePayments';
import {
  CleaningTeamPortalPanel,
  SupervisorCleaningTeamsApprovalPanel,
} from './CleaningTeamPortalPanel';
import cleaningHeroImg from '../assets/images/sanad_cleaning_hero_1795786630569.jpg';

export type SanadCleaningTab = 'book' | 'my_bookings' | 'provider_portal' | 'supervisor';

export interface PrelinkedCleaningApartment {
  id: string;
  title: string;
  cityArea: string;
  bedrooms: number;
  areaSqm: number;
}

interface SanadCleaningViewProps {
  userSignedIn: boolean;
  userUid: string | null;
  userProfile: UserProfile | null;
  isVerifiedEmployee: boolean;
  isSupervisor: boolean;
  supervisorDisplayName: string;
  initialTab?: SanadCleaningTab;
  prelinkedApartment?: PrelinkedCleaningApartment | null;
  onClearPrelinkedApartment?: () => void;
  onRequireAuth: () => void;
  onBackToStore: () => void;
}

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

function generateCleaningNumber(): string {
  return `CLN-${Math.floor(100000 + Math.random() * 900000)}`;
}

const PACKAGE_MAP = Object.fromEntries(
  CLEANING_PACKAGES_META.map((p) => [p.id, p])
) as Record<CleaningPackageType, (typeof CLEANING_PACKAGES_META)[number]>;

const WORKFLOW_STEPS = [
  {
    num: '01',
    title: 'إعداد الوحدة',
    desc: 'اختيار نوع التنظيف وعدد الغرف أو المساحة وتوفير مواد التنظيف من الفريق أم لا.',
  },
  {
    num: '02',
    title: 'الموعد والموقع',
    desc: 'تحديد التاريخ والوقت وموقع الشقة على الخريطة مع إمكانية الربط بموعد خروج النزيل.',
  },
  {
    num: '03',
    title: 'تسعير مسبق وحجز حصري',
    desc: 'يظهر السعر النهائي شاملاً كل البنود قبل التأكيد ويتم الحجز حصرياً داخل التطبيق.',
  },
  {
    num: '04',
    title: 'التنفيذ وتوثيق الصور',
    desc: 'يتوجه الفريق بالموعد المحدد ويلتقط صوراً للوحدة بعد الانتهاء لتأكيد الجاهزية.',
  },
  {
    num: '05',
    title: 'التقييم والتسوية',
    desc: 'يقيّم العميل جودة الخدمة وتُسوّى مستحقات فريق التنظيف بأمان عبر المنصة.',
  },
] as const;

export function SanadCleaningView({
  userSignedIn,
  userUid,
  userProfile,
  isVerifiedEmployee,
  isSupervisor,
  supervisorDisplayName,
  initialTab = 'book',
  prelinkedApartment = null,
  onClearPrelinkedApartment,
  onRequireAuth,
  onBackToStore,
}: SanadCleaningViewProps) {
  const [activeTab, setActiveTab] = useState<SanadCleaningTab>(
    initialTab === 'supervisor' && !isSupervisor ? 'book' : initialTab
  );
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  // Step 1: Unit & Package Setup
  const [packageType, setPackageType] = useState<CleaningPackageType>('checkout');
  const [roomsCount, setRoomsCount] = useState<number>(2);
  const [areaSqm, setAreaSqm] = useState<number>(110);
  const [hoursCount, setHoursCount] = useState<number>(4);
  const [includeSupplies, setIncludeSupplies] = useState<boolean>(true);

  // Step 2: Schedule, Location & Linked Apartment
  const [scheduledDate, setScheduledDate] = useState(getTodayIso());
  const [scheduledTime, setScheduledTime] = useState('12:00');
  const [cityArea, setCityArea] = useState<string>(APARTMENT_AREAS_LIST[0] || 'شاطئ روميل');
  const [addressDetails, setAddressDetails] = useState<string>(userProfile?.detailedAddress || '');
  const [mapLat, setMapLat] = useState<number | undefined>(undefined);
  const [mapLng, setMapLng] = useState<number | undefined>(undefined);
  const [locatingGps, setLocatingGps] = useState(false);
  const [linkedApartmentId, setLinkedApartmentId] = useState<string>('');
  const [customerPhone, setCustomerPhone] = useState(userProfile?.phone || '');
  const [customerNotes, setCustomerNotes] = useState('');

  // Step 3: Payment & Exclusive In-App Booking Agreement
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cod');
  const [transferDraft, setTransferDraft] = useState<ServiceTransferDraft>(
    DEFAULT_SERVICE_TRANSFER_DRAFT
  );
  const [acceptedExclusiveTerms, setAcceptedExclusiveTerms] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formFeedback, setFormFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Firestore lists
  const [myApartments, setMyApartments] = useState<ApartmentListing[]>([]);
  const [myBookings, setMyBookings] = useState<CleaningRequest[]>([]);
  const [allBookings, setAllBookings] = useState<CleaningRequest[]>([]);
  const [loadingMy, setLoadingMy] = useState(false);
  const [loadingSup, setLoadingSup] = useState(false);

  // Lightbox for completion handover photos
  const [lightboxPhoto, setLightboxPhoto] = useState<string | null>(null);

  // Customer rating state
  const [ratingDrafts, setRatingDrafts] = useState<Record<string, { stars: number; note: string }>>({});
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);

  // Supervisor controls
  const [supSubTab, setSupSubTab] = useState<'bookings' | 'teams'>('bookings');
  const [allTeams, setAllTeams] = useState<CleaningTeamProvider[]>([]);
  const [supStatusFilter, setSupStatusFilter] = useState<CleaningStatus | 'all'>('all');
  const [uploadingPhotosForId, setUploadingPhotosForId] = useState<string | null>(null);
  const [supDrafts, setSupDrafts] = useState<
    Record<
      string,
      {
        providerNetPriceEgp: string;
        assignedProviderUid: string;
        assignedTeamName: string;
        assignedTeamPhone: string;
        supervisorNote: string;
      }
    >
  >({});

  // Live Supervisor-Controlled Pricing Config (Firestore: cleaningPricing/default)
  const [pricingConfig, setPricingConfig] = useState<CleaningPricingConfig>(
    DEFAULT_CLEANING_PRICING_CONFIG
  );
  const [pricingDraft, setPricingDraft] = useState<CleaningPricingConfig>(
    DEFAULT_CLEANING_PRICING_CONFIG
  );
  const [pricingPanelOpen, setPricingPanelOpen] = useState(false);
  const [savingPricing, setSavingPricing] = useState(false);
  const [pricingFeedback, setPricingFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    if (initialTab === 'supervisor' && isSupervisor) {
      setActiveTab('supervisor');
    } else if (initialTab && initialTab !== 'supervisor') {
      setActiveTab(initialTab);
    }
  }, [initialTab, isSupervisor]);

  useEffect(() => {
    if (userProfile) {
      setCustomerPhone((prev) => prev || userProfile.phone || '');
      setAddressDetails((prev) => prev || userProfile.detailedAddress || '');
    }
  }, [userProfile]);

  // Apply prelinked apartment when jumped from Sanad Apartments
  useEffect(() => {
    if (prelinkedApartment) {
      setActiveTab('book');
      setPackageType('checkout');
      setLinkedApartmentId(prelinkedApartment.id);
      setCityArea(prelinkedApartment.cityArea || APARTMENT_AREAS_LIST[0]);
      setRoomsCount(Math.max(1, Math.min(8, prelinkedApartment.bedrooms || 2)));
      setAreaSqm(Math.max(30, Math.min(600, prelinkedApartment.areaSqm || 110)));
      onClearPrelinkedApartment?.();
    }
  }, [prelinkedApartment, onClearPrelinkedApartment]);

  // Fetch user's own apartments so they can link Check-out cleaning automatically
  useEffect(() => {
    if (!userSignedIn || !userUid) {
      setMyApartments([]);
      return;
    }
    const q = query(collection(db, 'apartmentListings'), where('ownerId', '==', userUid));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ApartmentListing, 'id'>),
        }));
        setMyApartments(list);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'apartmentListings');
      }
    );
    return () => unsub();
  }, [userSignedIn, userUid]);

  // Subscribe to customer's own cleaning requests
  useEffect(() => {
    if (!userSignedIn || !userUid) {
      setMyBookings([]);
      return;
    }
    setLoadingMy(true);
    const q = query(collection(db, 'cleaningRequests'), where('customerId', '==', userUid));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<CleaningRequest, 'id'>) }))
          .sort((a, b) => toTimestampMs(b.createdAt) - toTimestampMs(a.createdAt));
        setMyBookings(list);
        setLoadingMy(false);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'cleaningRequests');
        setLoadingMy(false);
      }
    );
    return () => unsub();
  }, [userSignedIn, userUid]);

  // Subscribe to all cleaning requests for supervisor
  useEffect(() => {
    if (!isSupervisor || !userSignedIn) {
      setAllBookings([]);
      return;
    }
    setLoadingSup(true);
    const unsub = onSnapshot(
      collection(db, 'cleaningRequests'),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<CleaningRequest, 'id'>) }))
          .sort((a, b) => toTimestampMs(b.createdAt) - toTimestampMs(a.createdAt));
        setAllBookings(list);
        setLoadingSup(false);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'cleaningRequests');
        setLoadingSup(false);
      }
    );
    return () => unsub();
  }, [isSupervisor, userSignedIn]);

  // Subscribe to registered cleaning teams for supervisor approval & assignment
  useEffect(() => {
    if (!isSupervisor || !userSignedIn) {
      setAllTeams([]);
      return;
    }
    const unsub = onSnapshot(
      collection(db, 'cleaningProviders'),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<CleaningTeamProvider, 'id'>) }))
          .sort((a, b) => toTimestampMs(b.createdAt) - toTimestampMs(a.createdAt));
        setAllTeams(list);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'cleaningProviders');
      }
    );
    return () => unsub();
  }, [isSupervisor, userSignedIn]);

  // Subscribe live to supervisor-controlled cleaning pricing table (public catalog read)
  useEffect(() => {
    const unsub = onSnapshot(
      doc(db, 'cleaningPricing', 'default'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as Partial<CleaningPricingConfig>;
          const merged: CleaningPricingConfig = {
            checkoutBaseNetEgp:
              typeof data.checkoutBaseNetEgp === 'number'
                ? data.checkoutBaseNetEgp
                : DEFAULT_CLEANING_PRICING_CONFIG.checkoutBaseNetEgp,
            checkoutPerRoomNetEgp:
              typeof data.checkoutPerRoomNetEgp === 'number'
                ? data.checkoutPerRoomNetEgp
                : DEFAULT_CLEANING_PRICING_CONFIG.checkoutPerRoomNetEgp,
            checkoutSuppliesNetEgp:
              typeof data.checkoutSuppliesNetEgp === 'number'
                ? data.checkoutSuppliesNetEgp
                : DEFAULT_CLEANING_PRICING_CONFIG.checkoutSuppliesNetEgp,
            hourlyPerHourNetEgp:
              typeof data.hourlyPerHourNetEgp === 'number'
                ? data.hourlyPerHourNetEgp
                : DEFAULT_CLEANING_PRICING_CONFIG.hourlyPerHourNetEgp,
            hourlySuppliesNetEgp:
              typeof data.hourlySuppliesNetEgp === 'number'
                ? data.hourlySuppliesNetEgp
                : DEFAULT_CLEANING_PRICING_CONFIG.hourlySuppliesNetEgp,
            deepBaseNetEgp:
              typeof data.deepBaseNetEgp === 'number'
                ? data.deepBaseNetEgp
                : DEFAULT_CLEANING_PRICING_CONFIG.deepBaseNetEgp,
            deepPerRoomNetEgp:
              typeof data.deepPerRoomNetEgp === 'number'
                ? data.deepPerRoomNetEgp
                : DEFAULT_CLEANING_PRICING_CONFIG.deepPerRoomNetEgp,
            deepSuppliesNetEgp:
              typeof data.deepSuppliesNetEgp === 'number'
                ? data.deepSuppliesNetEgp
                : DEFAULT_CLEANING_PRICING_CONFIG.deepSuppliesNetEgp,
            postFinishingBaseNetEgp:
              typeof data.postFinishingBaseNetEgp === 'number'
                ? data.postFinishingBaseNetEgp
                : DEFAULT_CLEANING_PRICING_CONFIG.postFinishingBaseNetEgp,
            postFinishingPerRoomNetEgp:
              typeof data.postFinishingPerRoomNetEgp === 'number'
                ? data.postFinishingPerRoomNetEgp
                : DEFAULT_CLEANING_PRICING_CONFIG.postFinishingPerRoomNetEgp,
            postFinishingSuppliesNetEgp:
              typeof data.postFinishingSuppliesNetEgp === 'number'
                ? data.postFinishingSuppliesNetEgp
                : DEFAULT_CLEANING_PRICING_CONFIG.postFinishingSuppliesNetEgp,
            extraAreaPerSqmNetEgp:
              typeof data.extraAreaPerSqmNetEgp === 'number'
                ? data.extraAreaPerSqmNetEgp
                : DEFAULT_CLEANING_PRICING_CONFIG.extraAreaPerSqmNetEgp,
            priceNote: typeof data.priceNote === 'string' ? data.priceNote : '',
            updatedByName: typeof data.updatedByName === 'string' ? data.updatedByName : '',
            updatedAt: data.updatedAt,
          };
          setPricingConfig(merged);
          setPricingDraft(merged);
        }
      },
      (err) => {
        handleFirestoreError(err, OperationType.GET, 'cleaningPricing/default');
      }
    );
    return () => unsub();
  }, []);

  // Resolve live rates for any package from Firestore config
  const getLivePackageRates = (pkgId: CleaningPackageType, cfg: CleaningPricingConfig) => {
    switch (pkgId) {
      case 'checkout':
        return {
          baseNetEgp: cfg.checkoutBaseNetEgp,
          perRoomNetEgp: cfg.checkoutPerRoomNetEgp,
          perHourNetEgp: 0,
          suppliesExtraNetEgp: cfg.checkoutSuppliesNetEgp,
        };
      case 'hourly':
        return {
          baseNetEgp: 0,
          perRoomNetEgp: 0,
          perHourNetEgp: cfg.hourlyPerHourNetEgp,
          suppliesExtraNetEgp: cfg.hourlySuppliesNetEgp,
        };
      case 'deep':
        return {
          baseNetEgp: cfg.deepBaseNetEgp,
          perRoomNetEgp: cfg.deepPerRoomNetEgp,
          perHourNetEgp: 0,
          suppliesExtraNetEgp: cfg.deepSuppliesNetEgp,
        };
      case 'post_finishing':
        return {
          baseNetEgp: cfg.postFinishingBaseNetEgp,
          perRoomNetEgp: cfg.postFinishingPerRoomNetEgp,
          perHourNetEgp: 0,
          suppliesExtraNetEgp: cfg.postFinishingSuppliesNetEgp,
        };
    }
  };

  // Automatic upfront pricing (10% hidden commission calculated automatically into customerTotalEgp!)
  const pricing = useMemo(() => {
    const rates = getLivePackageRates(packageType, pricingConfig);
    let netEgp = 0;
    if (packageType === 'hourly') {
      netEgp = rates.perHourNetEgp * Math.max(2, Math.min(12, hoursCount));
    } else {
      const areaSurcharge =
        areaSqm > 140 ? Math.round((areaSqm - 140) * pricingConfig.extraAreaPerSqmNetEgp) : 0;
      netEgp = rates.baseNetEgp + rates.perRoomNetEgp * Math.max(1, roomsCount) + areaSurcharge;
    }
    if (includeSupplies) {
      netEgp += rates.suppliesExtraNetEgp;
    }
    return calculateCleaningPricing(Math.max(50, netEgp));
  }, [packageType, roomsCount, areaSqm, hoursCount, includeSupplies, pricingConfig]);

  const handleSaveCleaningPricing = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSupervisor) return;
    setSavingPricing(true);
    setPricingFeedback(null);
    const clampNum = (val: number, max: number) =>
      Math.max(0, Math.min(max, Math.round((Number(val) || 0) * 100) / 100));
    try {
      await setDoc(doc(db, 'cleaningPricing', 'default'), {
        checkoutBaseNetEgp: clampNum(pricingDraft.checkoutBaseNetEgp, 50000),
        checkoutPerRoomNetEgp: clampNum(pricingDraft.checkoutPerRoomNetEgp, 20000),
        checkoutSuppliesNetEgp: clampNum(pricingDraft.checkoutSuppliesNetEgp, 10000),
        hourlyPerHourNetEgp: clampNum(pricingDraft.hourlyPerHourNetEgp, 10000),
        hourlySuppliesNetEgp: clampNum(pricingDraft.hourlySuppliesNetEgp, 10000),
        deepBaseNetEgp: clampNum(pricingDraft.deepBaseNetEgp, 50000),
        deepPerRoomNetEgp: clampNum(pricingDraft.deepPerRoomNetEgp, 20000),
        deepSuppliesNetEgp: clampNum(pricingDraft.deepSuppliesNetEgp, 10000),
        postFinishingBaseNetEgp: clampNum(pricingDraft.postFinishingBaseNetEgp, 50000),
        postFinishingPerRoomNetEgp: clampNum(pricingDraft.postFinishingPerRoomNetEgp, 20000),
        postFinishingSuppliesNetEgp: clampNum(pricingDraft.postFinishingSuppliesNetEgp, 10000),
        extraAreaPerSqmNetEgp: clampNum(pricingDraft.extraAreaPerSqmNetEgp, 500),
        priceNote: pricingDraft.priceNote.trim().slice(0, 300),
        updatedByName: (supervisorDisplayName || 'مشرف سند تنظيف').slice(0, 120),
        updatedAt: serverTimestamp(),
      });
      setPricingFeedback({
        type: 'success',
        text: 'تم حفظ الأسعار الجديدة وتطبيقها فوراً على جميع العملاء في سند تنظيف منازل.',
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'cleaningPricing/default');
      setPricingFeedback({
        type: 'error',
        text: 'تعذر حفظ الأسعار الجديدة. تأكد من صلاحية المشرف وحاول مجدداً.',
      });
    } finally {
      setSavingPricing(false);
    }
  };

  const handleLinkApartmentChange = (aptId: string) => {
    setLinkedApartmentId(aptId);
    const found = myApartments.find((a) => a.id === aptId);
    if (found) {
      setCityArea(found.cityArea);
      setRoomsCount(Math.max(1, Math.min(8, found.bedrooms)));
      setAreaSqm(Math.max(30, Math.min(600, found.areaSqm)));
    }
  };

  const handleCaptureGps = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setFormFeedback({
        type: 'error',
        text: 'متصفحك لا يدعم تحديد الموقع التلقائي، يمكنك كتابة العنوان التفصيلي مباشرة.',
      });
      return;
    }
    setLocatingGps(true);
    setFormFeedback(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setMapLat(Number(pos.coords.latitude.toFixed(6)));
        setMapLng(Number(pos.coords.longitude.toFixed(6)));
        setLocatingGps(false);
      },
      () => {
        setFormFeedback({
          type: 'error',
          text: 'تعذر الوصول إلى GPS. تأكد من تفعيل الموقع أو اكتب العنوان بالتفصيل.',
        });
        setLocatingGps(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const canUseSalaryOrInstallment =
    isSupervisor || (isVerifiedEmployee && Boolean(userProfile?.companyName?.trim()));

  const handleSubmitBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userSignedIn || !userUid) {
      onRequireAuth();
      return;
    }
    setFormFeedback(null);

    const cleanPhone = customerPhone.trim();
    const cleanAddress = addressDetails.trim();
    const cleanNotes = customerNotes.trim();
    const linkedApt = myApartments.find((a) => a.id === linkedApartmentId);

    if (cleanPhone.length < 8) {
      setFormFeedback({ type: 'error', text: 'يرجى إدخال رقم هاتف صحيح للتواصل وتأكيد الموعد.' });
      return;
    }
    if (cleanAddress.length < 5) {
      setFormFeedback({ type: 'error', text: 'يرجى إدخال عنوان الشقة أو الشاليه بالتفصيل.' });
      return;
    }
    if (!acceptedExclusiveTerms) {
      setFormFeedback({
        type: 'error',
        text: 'يرجى الموافقة على شرط الحجز والدفع الحصري عبر التطبيق لضمان حق الطرفين.',
      });
      return;
    }

    const effectivePayment: PaymentMethod = resolveSafeServicePaymentMethod(
      paymentMethod,
      canUseSalaryOrInstallment
    );

    setSubmitting(true);
    try {
      const requestNumber = generateCleaningNumber();
      const payload: Record<string, unknown> = {
        requestNumber,
        customerId: userUid,
        customerName: (userProfile?.fullName || 'عميل سند').slice(0, 120),
        customerPhone: cleanPhone.slice(0, 25),
        packageType,
        roomsCount: Math.max(1, Math.min(12, Math.round(roomsCount))),
        areaSqm: Math.max(20, Math.min(1000, Math.round(areaSqm))),
        hoursCount: packageType === 'hourly' ? Math.max(2, Math.min(12, Math.round(hoursCount))) : 0,
        includeSupplies,
        scheduledDate: scheduledDate || getTodayIso(),
        scheduledTime: scheduledTime.slice(0, 30),
        cityArea: cityArea.slice(0, 80),
        addressDetails: cleanAddress.slice(0, 400),
        linkedApartmentId: linkedApt ? linkedApt.id : '',
        linkedApartmentTitle: linkedApt ? linkedApt.title.slice(0, 140) : '',
        customerNotes: cleanNotes.slice(0, 600),
        paymentMethod: effectivePayment,
        companyName: (userProfile?.companyName || '').slice(0, 120),
        acceptedExclusiveTerms: true,
        providerNetPriceEgp: pricing.providerNetPriceEgp,
        appFeePercent: pricing.appFeePercent,
        appFeeAmountEgp: pricing.appFeeAmountEgp,
        customerTotalEgp: pricing.customerTotalEgp,
        assignedProviderUid: '',
        assignedTeamName: '',
        assignedTeamPhone: '',
        completionPhotoUrls: [],
        settlementStatus: 'unsettled',
        supervisorNote: '',
        handledByName: '',
        status: 'pending_review',
        customerRating: 0,
        customerRatingNote: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (typeof mapLat === 'number' && typeof mapLng === 'number') {
        payload.mapLat = mapLat;
        payload.mapLng = mapLng;
      }

      const createdRef = await addDoc(collection(db, 'cleaningRequests'), payload);

      const payOutcome = await finalizeServicePaymentAfterBooking({
        serviceType: 'cleaning',
        requestId: createdRef.id,
        requestNumber,
        customerId: userUid,
        customerName: (userProfile?.fullName || 'عميل سند').slice(0, 120),
        customerPhone: cleanPhone.slice(0, 25),
        customerEmail: userProfile?.email || '',
        customerAddress: `${cityArea} - ${cleanAddress}`.slice(0, 240),
        paymentMethod: effectivePayment,
        amountEgp: pricing.customerTotalEgp,
        transferDraft,
      }).catch(() => ({} as { noticeAr?: string }));

      void sendSanadNotification({
        recipientScope: 'sanad_cleaning',
        senderUid: userUid,
        category: 'cleaning',
        title: `حجز تنظيف جديد #${requestNumber}`,
        body: `${PACKAGE_MAP[packageType]?.titleAr || 'تنظيف شقة'} في ${cityArea} بتاريخ ${scheduledDate || getTodayIso()}`,
        targetPage: 'sanad_cleaning',
        targetTab: 'supervisor',
        refId: requestNumber,
      });

      setFormFeedback({
        type: 'success',
        text: `تم تأكيد حجز التنظيف رقم #${requestNumber} بنجاح!${
          payOutcome.noticeAr ? ` ${payOutcome.noticeAr}` : ' سيتواصل معك المشرف لتأكيد وصول الفريق وتوثيق الاستلام بالصور.'
        }`,
      });
      setCustomerNotes('');
      setTransferDraft(DEFAULT_SERVICE_TRANSFER_DRAFT);
      setActiveTab('my_bookings');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'cleaningRequests');
      setFormFeedback({
        type: 'error',
        text: 'تعذر إرسال حجز التنظيف حالياً. يرجى المحاولة مرة أخرى.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelBooking = async (req: CleaningRequest) => {
    setActionBusyId(req.id);
    try {
      await updateDoc(doc(db, 'cleaningRequests', req.id), {
        status: 'cancelled',
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `cleaningRequests/${req.id}`);
    } finally {
      setActionBusyId(null);
    }
  };

  const handleSubmitRating = async (req: CleaningRequest) => {
    const draft = ratingDrafts[req.id] || { stars: 5, note: '' };
    setActionBusyId(req.id);
    try {
      await updateDoc(doc(db, 'cleaningRequests', req.id), {
        customerRating: Math.max(1, Math.min(5, Math.round(draft.stars))),
        customerRatingNote: draft.note.trim().slice(0, 300),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `cleaningRequests/${req.id}`);
    } finally {
      setActionBusyId(null);
    }
  };

  const getSupDraft = (req: CleaningRequest) =>
    supDrafts[req.id] ?? {
      providerNetPriceEgp: String(req.providerNetPriceEgp || 0),
      assignedProviderUid: req.assignedProviderUid || '',
      assignedTeamName: req.assignedTeamName || '',
      assignedTeamPhone: req.assignedTeamPhone || '',
      supervisorNote: req.supervisorNote || '',
    };

  const handleSupervisorUpdate = async (
    req: CleaningRequest,
    nextStatus: CleaningStatus,
    nextSettlement?: 'unsettled' | 'settled'
  ) => {
    const draft = getSupDraft(req);
    const parsedNet = Math.max(
      50,
      Math.min(100000, Math.round(Number(draft.providerNetPriceEgp) || req.providerNetPriceEgp))
    );
    const recalculated = calculateCleaningPricing(parsedNet);
    const cleanTeamName = draft.assignedTeamName.trim().slice(0, 120);
    const cleanTeamPhone = draft.assignedTeamPhone.trim().slice(0, 25);
    const cleanProviderUid = (draft.assignedProviderUid || '').trim();

    setActionBusyId(req.id);
    try {
      await updateDoc(doc(db, 'cleaningRequests', req.id), {
        status: nextStatus,
        providerNetPriceEgp: recalculated.providerNetPriceEgp,
        appFeePercent: recalculated.appFeePercent,
        appFeeAmountEgp: recalculated.appFeeAmountEgp,
        customerTotalEgp: recalculated.customerTotalEgp,
        assignedProviderUid: cleanProviderUid,
        assignedTeamName: cleanTeamName,
        assignedTeamPhone: cleanTeamPhone,
        supervisorNote: draft.supervisorNote.trim().slice(0, 400),
        handledByName: supervisorDisplayName.slice(0, 120),
        settlementStatus: nextSettlement ?? req.settlementStatus,
        updatedAt: serverTimestamp(),
      });

      const statusLabel = CLEANING_STATUS_META[nextStatus]?.labelAr || nextStatus;
      if (userUid) {
        void sendSanadNotification({
          recipientUid: req.customerId,
          senderUid: userUid,
          category: 'cleaning',
          title: `تحديث حجز التنظيف #${req.requestNumber}: ${statusLabel}`,
          body: cleanTeamName
            ? `تم تحديث حالة التنظيف (${cleanTeamName})${req.linkedApartmentTitle ? ` — ${req.linkedApartmentTitle}` : ''}.`
            : `تم تحديث حالة حجز التنظيف الخاص بك إلى «${statusLabel}».`,
          targetPage: req.linkedApartmentId ? 'sanad_apartments' : 'sanad_cleaning',
          targetTab: req.linkedApartmentId ? 'remote_hub' : 'my_bookings',
          refId: req.requestNumber,
        });

        if (cleanProviderUid && nextStatus !== 'cancelled') {
          void sendSanadNotification({
            recipientUid: cleanProviderUid,
            senderUid: userUid,
            category: 'cleaning',
            title: `مهمة تنظيف مسندة إليك #${req.requestNumber}`,
            body: `${PACKAGE_MAP[req.packageType]?.titleAr || 'تنظيف'} · ${req.cityArea} بتاريخ ${req.scheduledDate} (${statusLabel})`,
            targetPage: 'sanad_cleaning',
            targetTab: 'provider_portal',
            refId: req.requestNumber,
          });
        }
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `cleaningRequests/${req.id}`);
    } finally {
      setActionBusyId(null);
    }
  };

  const handleUploadCompletionPhotos = async (
    req: CleaningRequest,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;
    const remaining = Math.max(0, 4 - (req.completionPhotoUrls?.length || 0));
    if (remaining <= 0) return;

    setUploadingPhotosForId(req.id);
    try {
      const uploaded: string[] = [];
      for (const file of files.slice(0, remaining)) {
        const { dataUrl } = await compressImageFileToDataUrl(file, 88000);
        uploaded.push(dataUrl);
      }
      const nextPhotos = [...(req.completionPhotoUrls || []), ...uploaded].slice(0, 4);
      await updateDoc(doc(db, 'cleaningRequests', req.id), {
        completionPhotoUrls: nextPhotos,
        updatedAt: serverTimestamp(),
      });

      if (userUid) {
        void sendSanadNotification({
          recipientUid: req.customerId,
          senderUid: userUid,
          category: 'cleaning',
          title: `تم رفع صور توثيق استلام الشقة (#${req.requestNumber})`,
          body: req.linkedApartmentTitle
            ? `أصبحت صور الجاهزية (${nextPhotos.length}) متاحة الآن في ملف إدارة الشقة عن بُعد لـ «${req.linkedApartmentTitle}».`
            : `تم رفع ${nextPhotos.length} صور لتوثيق جاهزية الوحدة بعد التنظيف.`,
          targetPage: req.linkedApartmentId ? 'sanad_apartments' : 'sanad_cleaning',
          targetTab: req.linkedApartmentId ? 'remote_hub' : 'my_bookings',
          refId: req.requestNumber,
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `cleaningRequests/${req.id}`);
    } finally {
      setUploadingPhotosForId(null);
    }
  };

  const handleRemoveCompletionPhoto = async (req: CleaningRequest, idx: number) => {
    setActionBusyId(req.id);
    try {
      const nextPhotos = (req.completionPhotoUrls || []).filter((_, i) => i !== idx);
      await updateDoc(doc(db, 'cleaningRequests', req.id), {
        completionPhotoUrls: nextPhotos,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `cleaningRequests/${req.id}`);
    } finally {
      setActionBusyId(null);
    }
  };

  const handleDeleteBooking = async (reqId: string) => {
    setActionBusyId(reqId);
    try {
      await deleteDoc(doc(db, 'cleaningRequests', reqId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `cleaningRequests/${reqId}`);
    } finally {
      setActionBusyId(null);
    }
  };

  const pendingSupCount = useMemo(
    () => allBookings.filter((r) => r.status === 'pending_review').length,
    [allBookings]
  );

  const approvedTeams = useMemo(
    () => allTeams.filter((t) => t.status === 'approved'),
    [allTeams]
  );

  const pendingTeamsCount = useMemo(
    () => allTeams.filter((t) => t.status === 'pending').length,
    [allTeams]
  );

  const filteredSupBookings = useMemo(
    () =>
      supStatusFilter === 'all'
        ? allBookings
        : allBookings.filter((r) => r.status === supStatusFilter),
    [allBookings, supStatusFilter]
  );

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6" dir="rtl">
      {/* Top Breadcrumb Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBackToStore}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-[#0369A1] transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <ChevronRight className="w-4 h-4" />
          العودة للمتجر
        </button>
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <span>سند لإدارة وتنظيف الوحدات</span>
          <span aria-hidden="true">·</span>
          <span>مرسى مطروح</span>
          <span aria-hidden="true">·</span>
          <span>توثيق الاستلام بالصور</span>
        </div>
      </div>

      {/* Editorial 16:9 Hero Banner */}
      <section className="relative rounded-2xl overflow-hidden bg-slate-900 border border-slate-200/70">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-6 p-6 sm:p-8 lg:p-10 flex flex-col justify-between bg-gradient-to-bl from-[#0369A1] via-[#075985] to-[#13202C] text-white">
            <div className="space-y-4">
              <p className="text-xs font-semibold text-sky-200 tracking-wide">
                خدمة سند تنظيف منازل وشقق مطروح · تجهيز فندقي وتوثيق مصوّر
              </p>
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold leading-tight text-balance">
                تجهيز الشقق بين النزلاء، التنظيف بالساعة، العميق وما بعد التشطيب
              </h1>
              <p className="text-sm sm:text-base text-sky-50/90 leading-relaxed max-w-xl">
                احجز فريق تنظيف محترف بسعر مسبق وواضح، مع ربط مباشر بشققك المعروضة على سند وتوثيق
                كامل بالصور بعد الانتهاء لضمان جاهزية الوحدة حتى لو كنت خارج مطروح.
              </p>
            </div>

            <div className="mt-6 pt-5 border-t border-white/15 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-sky-100">
              <span>4 باقات متخصصة</span>
              <span aria-hidden="true">·</span>
              <span>حجز ودفع حصري داخل التطبيق</span>
              <span aria-hidden="true">·</span>
              <span>صور استلام فورية للمالك</span>
            </div>
          </div>

          <div className="lg:col-span-6 relative min-h-[220px] sm:min-h-[280px] lg:min-h-full bg-sky-950">
            {!heroImgFailed ? (
              <img
                src={cleaningHeroImg}
                alt="سند تنظيف منازل — شقة مصيفية مجهزة بالكامل ومطلة على بحر مرسى مطروح"
                referrerPolicy="no-referrer"
                onError={() => setHeroImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-8 text-sky-100 bg-gradient-to-br from-sky-800 to-slate-900">
                <Sparkles className="w-12 h-12 mb-3 opacity-80" />
                <span className="text-sm font-bold">سند تنظيف منازل</span>
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/30 via-transparent to-transparent pointer-events-none" />
          </div>
        </div>
      </section>

      {/* 5-Step Service Workflow Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {WORKFLOW_STEPS.map((st) => (
          <div
            key={st.num}
            className="bg-white rounded-xl border border-slate-200 p-4 space-y-1.5"
          >
            <div className="text-xs font-mono font-extrabold text-[#0369A1]">{st.num}</div>
            <h3 className="text-sm font-extrabold text-[#13202C]">{st.title}</h3>
            <p className="text-xs text-slate-600 leading-relaxed">{st.desc}</p>
          </div>
        ))}
      </section>

      {/* Segmented Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-slate-100 rounded-xl border border-slate-200">
        <button
          type="button"
          onClick={() => setActiveTab('book')}
          className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            activeTab === 'book'
              ? 'bg-white text-[#0369A1] shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Sparkles className="w-4 h-4" />
          احجز تنظيف الآن
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('my_bookings')}
          className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            activeTab === 'my_bookings'
              ? 'bg-white text-[#0369A1] shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Camera className="w-4 h-4" />
          حجوزاتي وتوثيق الصور ({myBookings.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('provider_portal')}
          className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            activeTab === 'provider_portal'
              ? 'bg-white text-[#0F766E] shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Users className="w-4 h-4" />
          بوابة فرق التنظيف
        </button>
        {isSupervisor && (
          <button
            type="button"
            onClick={() => setActiveTab('supervisor')}
            className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'supervisor'
                ? 'bg-[#13202C] text-white shadow-xs'
                : 'text-slate-700 hover:text-slate-950'
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            بوابة المشرف والفرق
            {pendingSupCount + pendingTeamsCount > 0 && (
              <span className="font-mono tabular-nums px-1.5 py-0.5 rounded bg-rose-600 text-white text-[11px]">
                {pendingSupCount + pendingTeamsCount}
              </span>
            )}
          </button>
        )}
      </div>

      {formFeedback && (
        <div
          className={`rounded-xl px-4 py-3 text-sm font-semibold border flex items-center gap-2.5 ${
            formFeedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-rose-50 border-rose-200 text-rose-900'
          }`}
        >
          {formFeedback.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          ) : (
            <XCircle className="w-5 h-5 text-rose-600 shrink-0" />
          )}
          <span>{formFeedback.text}</span>
        </div>
      )}

      {/* TAB 1: BOOK CLEANING */}
      {activeTab === 'book' && (
        <form onSubmit={handleSubmitBooking} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 space-y-6 bg-white rounded-2xl border border-slate-200 p-5 sm:p-6">
            {/* Step 1: Package & Unit Configuration */}
            <div className="space-y-4">
              <div>
                <h2 className="text-base sm:text-lg font-extrabold text-[#13202C]">
                  الخطوة 1: إعداد الوحدة واختيار الباقة
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  اختر الباقة المناسبة وحدد عدد الغرف أو المساحة وخيار توفير مواد التنظيف
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {CLEANING_PACKAGES_META.map((pkg) => {
                  const selected = packageType === pkg.id;
                  const liveRates = getLivePackageRates(pkg.id, pricingConfig);
                  const startPrice =
                    pkg.id === 'hourly'
                      ? calculateCleaningPricing(Math.max(50, liveRates.perHourNetEgp * 2)).customerTotalEgp
                      : calculateCleaningPricing(
                          Math.max(50, liveRates.baseNetEgp + liveRates.perRoomNetEgp)
                        ).customerTotalEgp;
                  return (
                    <button
                      key={pkg.id}
                      type="button"
                      onClick={() => setPackageType(pkg.id)}
                      className={`text-start p-4 rounded-xl border transition-all cursor-pointer flex flex-col justify-between gap-2 ${
                        selected
                          ? 'bg-sky-50/70 border-[#0369A1] ring-1 ring-[#0369A1]'
                          : 'bg-white border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-sm font-extrabold text-[#13202C]">{pkg.titleAr}</span>
                          <span className="text-xs font-extrabold text-[#0369A1] tabular-nums whitespace-nowrap shrink-0">
                            تبدأ من {formatEGP(startPrice)}
                          </span>
                        </div>
                        <div className="text-[11px] font-medium text-slate-400">{pkg.subtitleEn}</div>
                      </div>
                      <p className="text-xs text-slate-600 leading-relaxed">{pkg.descAr}</p>
                    </button>
                  );
                })}
              </div>

              {/* Rooms / Area / Hours / Supplies */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                {packageType === 'hourly' ? (
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      عدد الساعات المطلوبة (2 – 12 ساعة)
                    </label>
                    <input
                      type="number"
                      min={2}
                      max={12}
                      value={hoursCount}
                      onChange={(e) => setHoursCount(Math.max(2, Math.min(12, Number(e.target.value) || 2)))}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm tabular-nums"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      عدد الغرف (1 – 8 غرف)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={8}
                      value={roomsCount}
                      onChange={(e) => setRoomsCount(Math.max(1, Math.min(8, Number(e.target.value) || 1)))}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm tabular-nums"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    المساحة التقريبية (م²)
                  </label>
                  <input
                    type="number"
                    min={25}
                    max={800}
                    value={areaSqm}
                    onChange={(e) => setAreaSqm(Math.max(25, Math.min(800, Number(e.target.value) || 90)))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm tabular-nums"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    أدوات ومواد التنظيف
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setIncludeSupplies(true)}
                      className={`py-2.5 px-2 rounded-xl text-xs font-bold border cursor-pointer ${
                        includeSupplies
                          ? 'bg-[#0369A1] text-white border-[#0369A1]'
                          : 'bg-slate-50 text-slate-700 border-slate-200'
                      }`}
                    >
                      توفير من الفريق
                    </button>
                    <button
                      type="button"
                      onClick={() => setIncludeSupplies(false)}
                      className={`py-2.5 px-2 rounded-xl text-xs font-bold border cursor-pointer ${
                        !includeSupplies
                          ? 'bg-[#0369A1] text-white border-[#0369A1]'
                          : 'bg-slate-50 text-slate-700 border-slate-200'
                      }`}
                    >
                      أدوات المنزل
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <hr className="border-slate-100" />

            {/* Step 2: Schedule, Map Location & Apartment Link */}
            <div className="space-y-4">
              <div>
                <h2 className="text-base sm:text-lg font-extrabold text-[#13202C]">
                  الخطوة 2: اختيار الموعد والموقع والربط بإدارة الشقق
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  حدّد الموعد المناسب وموقع الوحدة على الخريطة، أو اربط الطلب تلقائياً بشقتك المسجلة على سند
                </p>
              </div>

              {myApartments.length > 0 && (
                <div className="p-4 rounded-xl bg-sky-50/70 border border-sky-200 space-y-2">
                  <label className="flex items-center gap-1.5 text-xs font-extrabold text-sky-950">
                    <Building2 className="w-4 h-4 text-[#0369A1]" />
                    ربط الطلب بشقة مسجلة في «سند شقق مصيفية وسنوية» (لموعد خروج المستأجر)
                  </label>
                  <select
                    value={linkedApartmentId}
                    onChange={(e) => handleLinkApartmentChange(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-sky-200 bg-white text-sm"
                  >
                    <option value="">بدون ربط بشقة مسجلة (عنوان مستقل)</option>
                    {myApartments.map((apt) => (
                      <option key={apt.id} value={apt.id}>
                        {apt.title} — {apt.cityArea} (#{apt.listingNumber})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">تاريخ التنفيذ / خروج النزيل</label>
                  <input
                    type="date"
                    value={scheduledDate}
                    min={getTodayIso()}
                    onChange={(e) => setScheduledDate(e.target.value)}
                    required
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">الوقت المناسب</label>
                  <input
                    type="time"
                    value={scheduledTime}
                    onChange={(e) => setScheduledTime(e.target.value)}
                    required
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">رقم التواصل</label>
                  <input
                    type="tel"
                    dir="ltr"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="01XXXXXXXXX"
                    maxLength={25}
                    required
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-left tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">المنطقة / الشاطئ في مطروح</label>
                  <select
                    value={cityArea}
                    onChange={(e) => setCityArea(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    {APARTMENT_AREAS_LIST.map((area) => (
                      <option key={area} value={area}>
                        {area}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex flex-col justify-end">
                  <button
                    type="button"
                    onClick={handleCaptureGps}
                    disabled={locatingGps}
                    className="w-full py-2.5 px-4 rounded-xl border border-sky-300 bg-sky-50 hover:bg-sky-100 text-[#0369A1] text-xs font-extrabold transition-colors cursor-pointer inline-flex items-center justify-center gap-2"
                  >
                    <LocateFixed className="w-4 h-4" />
                    {locatingGps
                      ? 'جاري تحديد الإحداثيات...'
                      : mapLat !== undefined && mapLng !== undefined
                        ? `تم تحديد الموقع (${mapLat}, ${mapLng})`
                        : 'تحديد موقع الشقة / الشاليه على الخريطة'}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  العنوان التفصيلي (القرية / البرج / رقم الشقة / تعليمات استلام المفتاح)
                </label>
                <input
                  type="text"
                  value={addressDetails}
                  onChange={(e) => setAddressDetails(e.target.value)}
                  placeholder="مثال: شاطئ روميل، برج الفيروز، شقة 402 — المفتاح مع حارس العقار"
                  maxLength={400}
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  ملاحظات إضافية لفريق التنظيف (اختياري)
                </label>
                <textarea
                  rows={2}
                  value={customerNotes}
                  onChange={(e) => setCustomerNotes(e.target.value)}
                  placeholder="تغيير مفروشات 3 سراير، التركيز على المطبخ والبلكونة، تصوير كل الغرف بعد الانتهاء..."
                  maxLength={600}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>
            </div>
          </div>

          {/* Step 3: Upfront Automatic Pricing & Exclusive In-App Booking */}
          <aside className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-5 lg:sticky lg:top-24">
            <div className="space-y-1">
              <h3 className="text-base font-extrabold text-[#13202C]">
                الخطوة 3: التسعير المسبق والحجز الحصري
              </h3>
              <p className="text-xs text-slate-500">
                السعر النهائي واضح مسبقاً وشامل كل البنود دون أي مفاجآت عند التنفيذ
              </p>
            </div>

            <div className="space-y-2 text-xs sm:text-sm border-y border-slate-100 py-4">
              <div className="flex items-center justify-between text-slate-600">
                <span>الباقة المختارة</span>
                <span className="font-bold text-[#13202C]">{PACKAGE_MAP[packageType].titleAr}</span>
              </div>
              <div className="flex items-center justify-between text-slate-600">
                <span>تفاصيل الوحدة</span>
                <span className="font-bold text-[#13202C] tabular-nums">
                  {packageType === 'hourly'
                    ? `${hoursCount} ساعات · ${areaSqm} م²`
                    : `${roomsCount} غرف · ${areaSqm} م²`}
                </span>
              </div>
              <div className="flex items-center justify-between text-slate-600">
                <span>أدوات ومواد التنظيف</span>
                <span className="font-bold text-[#13202C]">
                  {includeSupplies ? 'يوفرها الفريق' : 'أدوات المنزل'}
                </span>
              </div>
              <div className="flex items-center justify-between text-slate-600">
                <span>توثيق الاستلام بالصور</span>
                <span className="font-bold text-emerald-700">مشمول بالخدمة</span>
              </div>
            </div>

            {/* Payment Method: Cash / InstaPay / Visa / Employee Credit */}
            <ServicePaymentSelector
              paymentMethod={paymentMethod}
              onChangePaymentMethod={setPaymentMethod}
              transferState={transferDraft}
              onChangeTransferState={setTransferDraft}
              amountEgp={pricing.customerTotalEgp}
              allowEmployeeCredit={canUseSalaryOrInstallment}
              isVerifiedEmployee={canUseSalaryOrInstallment}
              label="طريقة الدفع داخل المنصة"
            />

            {/* Customer Final Automatic Total (NO separate commission line shown!) */}
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
              <div>
                <div className="text-xs font-semibold text-slate-600">السعر الإجمالي النهائي</div>
                <div className="text-[11px] text-slate-500 mt-0.5">شامل كل بنود الخدمة والتوثيق</div>
              </div>
              <div className="text-2xl font-extrabold text-[#0369A1] tabular-nums">
                {formatEGP(pricing.customerTotalEgp)}
              </div>
            </div>

            {/* Mandatory Exclusive Booking Protection Checkbox */}
            <label className="flex items-start gap-2.5 p-3 rounded-xl bg-amber-50/70 border border-amber-200 cursor-pointer">
              <input
                type="checkbox"
                checked={acceptedExclusiveTerms}
                onChange={(e) => setAcceptedExclusiveTerms(e.target.checked)}
                className="mt-0.5 rounded border-amber-400 text-[#0369A1]"
              />
              <span className="text-xs text-amber-950 leading-relaxed">
                أوافق على إتمام الحجز والدفع حصرياً عبر تطبيق سند لضمان حقوق الطرفين، جودة التنفيذ
                وتوثيق الاستلام، ومنع أي اتفاقات جانبية خارج المنصة.
              </span>
            </label>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 px-4 rounded-xl bg-[#0369A1] hover:bg-[#075985] disabled:opacity-50 text-white text-sm font-extrabold transition-colors cursor-pointer flex items-center justify-center gap-2"
            >
              <Lock className="w-4 h-4" />
              {submitting
                ? 'جاري تأكيد الحجز...'
                : userSignedIn
                  ? 'تأكيد الحجز الحصري عبر سند'
                  : 'سجّل دخولك لتأكيد الحجز'}
            </button>
          </aside>
        </form>
      )}

      {/* TAB 2: MY BOOKINGS & HANDOVER VERIFICATION PHOTOS */}
      {activeTab === 'my_bookings' && (
        <section className="space-y-4">
          {!userSignedIn ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-3">
              <Sparkles className="w-10 h-10 text-[#0369A1] mx-auto" />
              <p className="text-sm font-bold text-[#13202C]">سجّل دخولك لمتابعة حجوزات التنظيف وصور توثيق الجاهزية</p>
              <button
                type="button"
                onClick={onRequireAuth}
                className="px-5 py-2.5 rounded-xl bg-[#0369A1] text-white text-xs font-bold cursor-pointer"
              >
                تسجيل الدخول
              </button>
            </div>
          ) : loadingMy ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
              جاري تحميل حجوزاتك...
            </div>
          ) : myBookings.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-3">
              <Sparkles className="w-10 h-10 text-slate-400 mx-auto" />
              <p className="text-sm font-bold text-[#13202C]">لا توجد حجوزات تنظيف حتى الآن</p>
              <button
                type="button"
                onClick={() => setActiveTab('book')}
                className="px-5 py-2.5 rounded-xl bg-[#0369A1] text-white text-xs font-bold cursor-pointer"
              >
                احجز أول تنظيف الآن
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {myBookings.map((req) => {
                const stMeta = CLEANING_STATUS_META[req.status];
                const pkg = PACKAGE_MAP[req.packageType];
                const rDraft = ratingDrafts[req.id] || { stars: 5, note: '' };
                return (
                  <article
                    key={req.id}
                    className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span className="font-mono font-bold text-[#13202C]">#{req.requestNumber}</span>
                          <span aria-hidden="true">·</span>
                          <span>{formatArabicDate(req.createdAt)}</span>
                          <span aria-hidden="true">·</span>
                          <span className={`font-bold ${stMeta.textClass}`}>{stMeta.labelAr}</span>
                        </div>
                        <h3 className="text-base font-extrabold text-[#13202C]">{pkg?.titleAr}</h3>
                        <p className="text-xs text-slate-600">
                          الموعد: {req.scheduledDate} · {req.scheduledTime} · {req.cityArea} — {req.addressDetails}
                        </p>
                        {req.linkedApartmentTitle && (
                          <p className="text-xs font-semibold text-[#0369A1]">
                            مرتبطة بالشقة: {req.linkedApartmentTitle}
                          </p>
                        )}
                      </div>
                      <div className="text-left">
                        <div className="text-xs text-slate-500">الإجمالي</div>
                        <div className="text-lg font-extrabold text-[#0369A1] tabular-nums">
                          {formatEGP(req.customerTotalEgp)}
                        </div>
                      </div>
                    </div>

                    <ServicePaymentStatusBadge
                      serviceType="cleaning"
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

                    {req.assignedTeamName && (
                      <div className="p-3.5 rounded-xl bg-sky-50/70 border border-sky-200 flex flex-wrap items-center justify-between gap-3 text-xs">
                        <div>
                          <span className="font-bold text-sky-950">فريق التنظيف المخصص: {req.assignedTeamName}</span>
                          {req.supervisorNote && <p className="text-sky-800 mt-0.5">{req.supervisorNote}</p>}
                        </div>
                        {req.assignedTeamPhone && (
                          <a
                            href={`tel:${req.assignedTeamPhone}`}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0369A1] text-white font-bold"
                          >
                            <Phone className="w-3.5 h-3.5" />
                            اتصال بالفريق
                          </a>
                        )}
                      </div>
                    )}

                    {/* Step 4: Completion Handover Photos Gallery */}
                    {req.completionPhotoUrls && req.completionPhotoUrls.length > 0 && (
                      <div className="space-y-2 pt-2 border-t border-slate-100">
                        <div className="text-xs font-extrabold text-emerald-800 flex items-center gap-1.5">
                          <Camera className="w-4 h-4" />
                          صور توثيق الجاهزية بعد التنظيف ({req.completionPhotoUrls.length} صور)
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                          {req.completionPhotoUrls.map((url, idx) => (
                            <button
                              key={idx}
                              type="button"
                              onClick={() => setLightboxPhoto(url)}
                              className="aspect-[4/3] rounded-xl overflow-hidden border border-slate-200 hover:border-[#0369A1] transition-colors cursor-pointer"
                            >
                              <img
                                src={url}
                                alt={`توثيق جاهزية الوحدة ${idx + 1}`}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Cancel if pending */}
                    {req.status === 'pending_review' && (
                      <div className="flex justify-end">
                        <button
                          type="button"
                          disabled={actionBusyId === req.id}
                          onClick={() => handleCancelBooking(req)}
                          className="px-3.5 py-2 rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-bold cursor-pointer"
                        >
                          إلغاء الحجز
                        </button>
                      </div>
                    )}

                    {/* Step 5: Customer Quality Rating */}
                    {req.status === 'completed' && req.customerRating === 0 && (
                      <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                        <div className="text-xs font-bold text-[#13202C]">
                          الخطوة 5: قيّم جودة التنظيف وتأكيد الجاهزية
                        </div>
                        <div className="flex items-center gap-1">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <button
                              key={star}
                              type="button"
                              onClick={() =>
                                setRatingDrafts((prev) => ({
                                  ...prev,
                                  [req.id]: { ...rDraft, stars: star },
                                }))
                              }
                              className="p-1 cursor-pointer"
                            >
                              <Star
                                className={`w-5 h-5 ${
                                  star <= rDraft.stars
                                    ? 'fill-amber-400 text-amber-400'
                                    : 'text-slate-300'
                                }`}
                              />
                            </button>
                          ))}
                        </div>
                        <div className="flex flex-col sm:flex-row gap-2">
                          <input
                            type="text"
                            value={rDraft.note}
                            onChange={(e) =>
                              setRatingDrafts((prev) => ({
                                ...prev,
                                [req.id]: { ...rDraft, note: e.target.value },
                              }))
                            }
                            placeholder="رأيك في نظافة الوحدة والالتزام بالموعد..."
                            maxLength={300}
                            className="flex-1 px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                          />
                          <button
                            type="button"
                            disabled={actionBusyId === req.id}
                            onClick={() => handleSubmitRating(req)}
                            className="px-4 py-2 rounded-lg bg-[#0369A1] text-white text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
                          >
                            إرسال التقييم
                          </button>
                        </div>
                      </div>
                    )}

                    {req.customerRating > 0 && (
                      <div className="text-xs text-slate-600 flex items-center gap-2">
                        <span className="font-bold text-amber-600 tabular-nums">
                          تقييمك: {req.customerRating} / 5
                        </span>
                        {req.customerRatingNote && <span>· {req.customerRatingNote}</span>}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* TAB 2B: CLEANING TEAM PROVIDER PORTAL */}
      {activeTab === 'provider_portal' && (
        <CleaningTeamPortalPanel
          userSignedIn={userSignedIn}
          userUid={userUid}
          userProfile={userProfile}
          onRequireAuth={onRequireAuth}
        />
      )}

      {/* TAB 3: SUPERVISOR PORTAL (TEAM DISPATCH, HANDOVER PHOTOS & 10% SETTLEMENT) */}
      {activeTab === 'supervisor' && isSupervisor && (
        <section className="space-y-4">
          {/* Supervisor Sub-Tabs: Bookings vs Team Approvals */}
          <div className="flex flex-wrap items-center gap-2 bg-white rounded-2xl border border-slate-200 p-2.5">
            <button
              type="button"
              onClick={() => setSupSubTab('bookings')}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-extrabold cursor-pointer ${
                supSubTab === 'bookings'
                  ? 'bg-[#13202C] text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <Sparkles className="w-4 h-4" />
              <span>حجوزات التنظيف ({allBookings.length})</span>
              {pendingSupCount > 0 && (
                <span className="font-mono tabular-nums px-1.5 py-0.5 rounded bg-rose-600 text-white text-[10px]">
                  {pendingSupCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setSupSubTab('teams')}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-extrabold cursor-pointer ${
                supSubTab === 'teams'
                  ? 'bg-[#0F766E] text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <Users className="w-4 h-4" />
              <span>اعتماد فرق التنظيف ({allTeams.length})</span>
              {pendingTeamsCount > 0 && (
                <span className="font-mono tabular-nums px-1.5 py-0.5 rounded bg-amber-500 text-white text-[10px]">
                  {pendingTeamsCount}
                </span>
              )}
            </button>
          </div>

          {supSubTab === 'teams' ? (
            <SupervisorCleaningTeamsApprovalPanel
              teams={allTeams}
              supervisorUid={userUid}
              supervisorName={supervisorDisplayName}
            />
          ) : (
            <>
          {/* Supervisor Live Dynamic Pricing Controller */}
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 bg-slate-50/80 border-b border-slate-200">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#0369A1]/10 text-[#0369A1] flex items-center justify-center shrink-0">
                  <SlidersHorizontal className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-extrabold text-[#13202C]">
                    التحكم الفوري في أسعار باقات سند تنظيف منازل
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    عدّل أسعار صافي الفريق لكل باقة في أي وقت؛ وتُحسب العمولة المخفية (10%) تلقائياً في السعر الظاهر للعميل.
                    {pricingConfig.updatedByName && (
                      <span className="text-slate-600 font-semibold">
                        {' '}
                        · آخر تحديث بواسطة {pricingConfig.updatedByName} ({formatArabicDate(pricingConfig.updatedAt)})
                      </span>
                    )}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setPricingPanelOpen((v) => !v);
                  setPricingFeedback(null);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0369A1] hover:bg-[#075985] text-white text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                {pricingPanelOpen ? 'إغلاق لوحة الأسعار' : 'تعديل أسعار الباقات'}
              </button>
            </div>

            {pricingPanelOpen && (
              <form onSubmit={handleSaveCleaningPricing} className="p-4 sm:p-5 space-y-4">
                {pricingFeedback && (
                  <div
                    className={`rounded-xl px-4 py-2.5 text-xs font-bold border flex items-center gap-2 ${
                      pricingFeedback.type === 'success'
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                        : 'bg-rose-50 border-rose-200 text-rose-900'
                    }`}
                  >
                    {pricingFeedback.type === 'success' ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    ) : (
                      <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
                    )}
                    <span>{pricingFeedback.text}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* 1. Check-out Cleaning */}
                  <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-[#13202C]">
                        1. باقة تجهيز الشقق بين النزلاء
                      </span>
                      <span className="text-[11px] font-bold text-[#0369A1] tabular-nums">
                        يبدأ للعميل من{' '}
                        {formatEGP(
                          calculateCleaningPricing(
                            Math.max(
                              50,
                              (Number(pricingDraft.checkoutBaseNetEgp) || 0) +
                                (Number(pricingDraft.checkoutPerRoomNetEgp) || 0)
                            )
                          ).customerTotalEgp
                        )}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">
                          أساسي (صافي)
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={50000}
                          value={pricingDraft.checkoutBaseNetEgp}
                          onChange={(e) =>
                            setPricingDraft((p) => ({
                              ...p,
                              checkoutBaseNetEgp: Math.max(0, Number(e.target.value) || 0),
                            }))
                          }
                          className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-bold tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">
                          لكل غرفة
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={20000}
                          value={pricingDraft.checkoutPerRoomNetEgp}
                          onChange={(e) =>
                            setPricingDraft((p) => ({
                              ...p,
                              checkoutPerRoomNetEgp: Math.max(0, Number(e.target.value) || 0),
                            }))
                          }
                          className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-bold tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">
                          مواد الفريق
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={10000}
                          value={pricingDraft.checkoutSuppliesNetEgp}
                          onChange={(e) =>
                            setPricingDraft((p) => ({
                              ...p,
                              checkoutSuppliesNetEgp: Math.max(0, Number(e.target.value) || 0),
                            }))
                          }
                          className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-bold tabular-nums"
                        />
                      </div>
                    </div>
                  </div>

                  {/* 2. Hourly Cleaning */}
                  <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-[#13202C]">
                        2. التنظيف الدوري بالساعة
                      </span>
                      <span className="text-[11px] font-bold text-[#0369A1] tabular-nums">
                        يبدأ (ساعتين) للعميل من{' '}
                        {formatEGP(
                          calculateCleaningPricing(
                            Math.max(50, (Number(pricingDraft.hourlyPerHourNetEgp) || 0) * 2)
                          ).customerTotalEgp
                        )}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">
                          سعر الساعة (صافي)
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={10000}
                          value={pricingDraft.hourlyPerHourNetEgp}
                          onChange={(e) =>
                            setPricingDraft((p) => ({
                              ...p,
                              hourlyPerHourNetEgp: Math.max(0, Number(e.target.value) || 0),
                            }))
                          }
                          className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-bold tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">
                          مواد وأدوات الفريق
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={10000}
                          value={pricingDraft.hourlySuppliesNetEgp}
                          onChange={(e) =>
                            setPricingDraft((p) => ({
                              ...p,
                              hourlySuppliesNetEgp: Math.max(0, Number(e.target.value) || 0),
                            }))
                          }
                          className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-bold tabular-nums"
                        />
                      </div>
                    </div>
                  </div>

                  {/* 3. Deep Cleaning */}
                  <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-[#13202C]">
                        3. التنظيف العميق (Deep Cleaning)
                      </span>
                      <span className="text-[11px] font-bold text-[#0369A1] tabular-nums">
                        يبدأ للعميل من{' '}
                        {formatEGP(
                          calculateCleaningPricing(
                            Math.max(
                              50,
                              (Number(pricingDraft.deepBaseNetEgp) || 0) +
                                (Number(pricingDraft.deepPerRoomNetEgp) || 0)
                            )
                          ).customerTotalEgp
                        )}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">
                          أساسي (صافي)
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={50000}
                          value={pricingDraft.deepBaseNetEgp}
                          onChange={(e) =>
                            setPricingDraft((p) => ({
                              ...p,
                              deepBaseNetEgp: Math.max(0, Number(e.target.value) || 0),
                            }))
                          }
                          className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-bold tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">
                          لكل غرفة
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={20000}
                          value={pricingDraft.deepPerRoomNetEgp}
                          onChange={(e) =>
                            setPricingDraft((p) => ({
                              ...p,
                              deepPerRoomNetEgp: Math.max(0, Number(e.target.value) || 0),
                            }))
                          }
                          className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-bold tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">
                          مواد الفريق
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={10000}
                          value={pricingDraft.deepSuppliesNetEgp}
                          onChange={(e) =>
                            setPricingDraft((p) => ({
                              ...p,
                              deepSuppliesNetEgp: Math.max(0, Number(e.target.value) || 0),
                            }))
                          }
                          className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-bold tabular-nums"
                        />
                      </div>
                    </div>
                  </div>

                  {/* 4. Post-Finishing Cleaning */}
                  <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-[#13202C]">
                        4. التنظيف بعد التشطيب أو الصيانة
                      </span>
                      <span className="text-[11px] font-bold text-[#0369A1] tabular-nums">
                        يبدأ للعميل من{' '}
                        {formatEGP(
                          calculateCleaningPricing(
                            Math.max(
                              50,
                              (Number(pricingDraft.postFinishingBaseNetEgp) || 0) +
                                (Number(pricingDraft.postFinishingPerRoomNetEgp) || 0)
                            )
                          ).customerTotalEgp
                        )}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">
                          أساسي (صافي)
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={50000}
                          value={pricingDraft.postFinishingBaseNetEgp}
                          onChange={(e) =>
                            setPricingDraft((p) => ({
                              ...p,
                              postFinishingBaseNetEgp: Math.max(0, Number(e.target.value) || 0),
                            }))
                          }
                          className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-bold tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">
                          لكل غرفة
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={20000}
                          value={pricingDraft.postFinishingPerRoomNetEgp}
                          onChange={(e) =>
                            setPricingDraft((p) => ({
                              ...p,
                              postFinishingPerRoomNetEgp: Math.max(0, Number(e.target.value) || 0),
                            }))
                          }
                          className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-bold tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">
                          مواد الفريق
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={10000}
                          value={pricingDraft.postFinishingSuppliesNetEgp}
                          onChange={(e) =>
                            setPricingDraft((p) => ({
                              ...p,
                              postFinishingSuppliesNetEgp: Math.max(0, Number(e.target.value) || 0),
                            }))
                          }
                          className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-bold tabular-nums"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Extra Area Rate & Optional Note */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      زيادة لكل متر مربع فوق 140 م² (ج.م)
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      min={0}
                      max={500}
                      value={pricingDraft.extraAreaPerSqmNetEgp}
                      onChange={(e) =>
                        setPricingDraft((p) => ({
                          ...p,
                          extraAreaPerSqmNetEgp: Math.max(0, Number(e.target.value) || 0),
                        }))
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-bold tabular-nums"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      ملاحظة إدارية عن تعديل الأسعار (اختياري)
                    </label>
                    <input
                      type="text"
                      maxLength={300}
                      value={pricingDraft.priceNote}
                      onChange={(e) =>
                        setPricingDraft((p) => ({ ...p, priceNote: e.target.value }))
                      }
                      placeholder="مثال: أسعار موسم صيف مطروح أو عرض تجهيز الشقق..."
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setPricingDraft(DEFAULT_CLEANING_PRICING_CONFIG)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 text-xs font-bold cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    استعادة الافتراضي
                  </button>
                  <button
                    type="submit"
                    disabled={savingPricing}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-extrabold cursor-pointer"
                  >
                    <Save className="w-4 h-4" />
                    {savingPricing ? 'جاري الحفظ...' : 'حفظ الأسعار وتطبيقها فوراً'}
                  </button>
                </div>
              </form>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-extrabold text-[#13202C]">بوابة مشرف سند تنظيف منازل</h2>
              <p className="text-xs text-slate-500">
                تخصيص فرق التنظيف، رفع صور توثيق الجاهزية للعميل، وتسوية مستحقات الفريق بعد خصم عمولة التطبيق (10% مخفية تلقائياً)
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(['all', 'pending_review', 'confirmed', 'on_the_way', 'arrived', 'in_progress', 'completed'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setSupStatusFilter(st)}
                  className={`px-3 py-1.5 rounded-md text-xs font-bold cursor-pointer whitespace-nowrap ${
                    supStatusFilter === st
                      ? 'bg-white text-[#13202C] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {st === 'all' ? 'الكل' : CLEANING_STATUS_META[st].labelAr}
                </button>
              ))}
            </div>
          </div>

          {loadingSup ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
              جاري تحميل حجوزات التنظيف...
            </div>
          ) : filteredSupBookings.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
              لا توجد حجوزات ضمن هذه الحالة حالياً.
            </div>
          ) : (
            <div className="space-y-4">
              {filteredSupBookings.map((req) => {
                const draft = getSupDraft(req);
                const previewNet = Math.max(0, Math.round(Number(draft.providerNetPriceEgp) || 0));
                const previewPricing = calculateCleaningPricing(previewNet);
                const stMeta = CLEANING_STATUS_META[req.status];
                const pkg = PACKAGE_MAP[req.packageType];

                return (
                  <article
                    key={req.id}
                    className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span className="font-mono font-bold text-[#13202C]">#{req.requestNumber}</span>
                          <span aria-hidden="true">·</span>
                          <span className={`font-bold ${stMeta.textClass}`}>{stMeta.labelAr}</span>
                          <span aria-hidden="true">·</span>
                          <span>{req.scheduledDate} · {req.scheduledTime}</span>
                        </div>
                        <h3 className="text-base font-extrabold text-[#13202C]">{pkg?.titleAr}</h3>
                        <p className="text-xs text-slate-600">
                          العميل: {req.customerName} · {req.packageType === 'hourly' ? `${req.hoursCount} ساعات` : `${req.roomsCount} غرف`} · {req.areaSqm} م² ·{' '}
                          {req.includeSupplies ? 'بأدوات ومواد الفريق' : 'بأدوات المنزل'}
                        </p>
                        <p className="text-xs text-slate-600 flex flex-wrap items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span>{req.cityArea} — {req.addressDetails}</span>
                          {typeof req.mapLat === 'number' && typeof req.mapLng === 'number' && (
                            <a
                              href={`https://maps.google.com/?q=${req.mapLat},${req.mapLng}`}
                              target="_blank"
                              rel="noreferrer"
                              className="text-[#0369A1] font-bold underline"
                            >
                              فتح الموقع على الخريطة
                            </a>
                          )}
                        </p>
                        {req.linkedApartmentTitle && (
                          <p className="text-xs font-bold text-[#0369A1]">
                            مرتبطة بشقة في سند: {req.linkedApartmentTitle}
                          </p>
                        )}
                        {req.customerNotes && (
                          <p className="text-xs text-slate-700 bg-slate-50 px-3 py-2 rounded-lg border border-slate-200">
                            ملاحظات العميل: {req.customerNotes}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <a
                          href={`tel:${req.customerPhone}`}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#13202C] text-white text-xs font-bold"
                        >
                          <Phone className="w-3.5 h-3.5" />
                          اتصال
                        </a>
                        <a
                          href={toWhatsappHref(
                            req.customerPhone,
                            `مرحباً ${req.customerName}، معك مشرف سند تنظيف منازل بخصوص حجزك رقم #${req.requestNumber}.`
                          )}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 text-white text-xs font-bold"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          واتساب
                        </a>
                      </div>
                    </div>

                    {/* Internal Financial & 10% Commission Settlement Box (Supervisor ONLY) */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-center">
                      <div>
                        <div className="text-[11px] text-slate-500">مستحقات فريق التنظيف</div>
                        <div className="text-sm font-extrabold text-[#13202C] tabular-nums">
                          {formatEGP(previewPricing.providerNetPriceEgp)}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-slate-500">عمولة سند (10% مخفية)</div>
                        <div className="text-sm font-extrabold text-amber-700 tabular-nums">
                          {formatEGP(previewPricing.appFeeAmountEgp)}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-slate-500">إجمالي العميل</div>
                        <div className="text-sm font-extrabold text-[#0369A1] tabular-nums">
                          {formatEGP(previewPricing.customerTotalEgp)}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-slate-500">تسوية مستحقات الفريق</div>
                        <div
                          className={`text-xs font-extrabold mt-0.5 ${
                            req.settlementStatus === 'settled' ? 'text-emerald-700' : 'text-amber-700'
                          }`}
                        >
                          {req.settlementStatus === 'settled' ? 'تم التحويل والتسوية' : 'بانتظار التسوية'}
                        </div>
                      </div>
                    </div>

                    {/* Completion Handover Photos Uploader (Step 4) */}
                    <div className="p-3.5 rounded-xl border border-slate-200 bg-white space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-[#13202C] flex items-center gap-1.5">
                          <Camera className="w-4 h-4 text-[#0369A1]" />
                          توثيق الاستلام بالصور بعد التنظيف ({req.completionPhotoUrls?.length || 0} / 4)
                        </span>
                        {(req.completionPhotoUrls?.length || 0) < 4 && (
                          <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-50 border border-sky-200 text-[#0369A1] text-xs font-bold cursor-pointer hover:bg-sky-100">
                            <Camera className="w-3.5 h-3.5" />
                            {uploadingPhotosForId === req.id ? 'جاري رفع الصور...' : 'رفع صور الجاهزية'}
                            <input
                              type="file"
                              accept="image/*"
                              multiple
                              disabled={uploadingPhotosForId === req.id}
                              onChange={(e) => handleUploadCompletionPhotos(req, e)}
                              className="hidden"
                            />
                          </label>
                        )}
                      </div>
                      {req.completionPhotoUrls && req.completionPhotoUrls.length > 0 && (
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          {req.completionPhotoUrls.map((url, idx) => (
                            <div key={idx} className="relative aspect-[4/3] rounded-lg overflow-hidden border border-slate-200">
                              <img
                                src={url}
                                alt={`توثيق ${idx + 1}`}
                                referrerPolicy="no-referrer"
                                onClick={() => setLightboxPhoto(url)}
                                className="w-full h-full object-cover cursor-pointer"
                              />
                              <button
                                type="button"
                                onClick={() => handleRemoveCompletionPhoto(req, idx)}
                                className="absolute top-1.5 left-1.5 p-1 rounded-md bg-slate-900/75 text-white hover:bg-rose-600 cursor-pointer"
                                title="حذف الصورة"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Assign Registered Approved Cleaning Team */}
                    {approvedTeams.length > 0 && (
                      <div className="p-3 rounded-xl bg-teal-50/70 border border-teal-200 flex flex-col sm:flex-row sm:items-center gap-2.5">
                        <label className="text-xs font-extrabold text-teal-950 whitespace-nowrap">
                          إسناد لفريق تنظيف معتمد:
                        </label>
                        <select
                          value={draft.assignedProviderUid}
                          onChange={(e) => {
                            const selectedUid = e.target.value;
                            const found = approvedTeams.find((t) => t.uid === selectedUid);
                            setSupDrafts((prev) => ({
                              ...prev,
                              [req.id]: {
                                ...draft,
                                assignedProviderUid: selectedUid,
                                assignedTeamName: found ? found.teamName : draft.assignedTeamName,
                                assignedTeamPhone: found ? found.phone : draft.assignedTeamPhone,
                              },
                            }));
                          }}
                          className="flex-1 px-3 py-2 rounded-lg border border-teal-300 bg-white text-xs font-bold text-[#13202C]"
                        >
                          <option value="">— اختيار فريق معتمد لتظهر المهمة في بوابته تلقائياً —</option>
                          {approvedTeams.map((team) => (
                            <option key={team.uid} value={team.uid}>
                              {team.teamName} ({team.leadName}) · {team.available ? 'متاح الآن' : 'مشغول'} · {team.teamSize} أفراد
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    {/* Supervisor Assignment Fields */}
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">صافي الفريق (ج.م)</label>
                        <input
                          type="number"
                          min={50}
                          max={100000}
                          value={draft.providerNetPriceEgp}
                          onChange={(e) =>
                            setSupDrafts((prev) => ({
                              ...prev,
                              [req.id]: { ...draft, providerNetPriceEgp: e.target.value },
                            }))
                          }
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">اسم الفريق / المشرفة</label>
                        <input
                          type="text"
                          value={draft.assignedTeamName}
                          onChange={(e) =>
                            setSupDrafts((prev) => ({
                              ...prev,
                              [req.id]: { ...draft, assignedTeamName: e.target.value },
                            }))
                          }
                          placeholder="فريق سند للتنظيف..."
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">هاتف مسؤول الفريق</label>
                        <input
                          type="tel"
                          dir="ltr"
                          value={draft.assignedTeamPhone}
                          onChange={(e) =>
                            setSupDrafts((prev) => ({
                              ...prev,
                              [req.id]: { ...draft, assignedTeamPhone: e.target.value },
                            }))
                          }
                          placeholder="01XXXXXXXXX"
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs text-left tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">ملاحظة للعميل</label>
                        <input
                          type="text"
                          value={draft.supervisorNote}
                          onChange={(e) =>
                            setSupDrafts((prev) => ({
                              ...prev,
                              [req.id]: { ...draft, supervisorNote: e.target.value },
                            }))
                          }
                          placeholder="تم التنظيف وتبديل المفروشات بالكامل"
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
                        />
                      </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={actionBusyId === req.id}
                          onClick={() => handleSupervisorUpdate(req, 'confirmed')}
                          className="px-3 py-2 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold cursor-pointer"
                        >
                          تأكيد وتخصيص الفريق
                        </button>
                        <button
                          type="button"
                          disabled={actionBusyId === req.id}
                          onClick={() => handleSupervisorUpdate(req, 'on_the_way')}
                          className="px-3 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-bold cursor-pointer"
                        >
                          الفريق في الطريق
                        </button>
                        <button
                          type="button"
                          disabled={actionBusyId === req.id}
                          onClick={() => handleSupervisorUpdate(req, 'arrived')}
                          className="px-3 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold cursor-pointer"
                        >
                          وصل للموقع
                        </button>
                        <button
                          type="button"
                          disabled={actionBusyId === req.id}
                          onClick={() => handleSupervisorUpdate(req, 'in_progress')}
                          className="px-3 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
                        >
                          بدء التنظيف
                        </button>
                        <button
                          type="button"
                          disabled={actionBusyId === req.id}
                          onClick={() => handleSupervisorUpdate(req, 'completed')}
                          className="px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                        >
                          إتمام التنظيف
                        </button>
                        {req.status === 'completed' && req.settlementStatus !== 'settled' && (
                          <button
                            type="button"
                            disabled={actionBusyId === req.id}
                            onClick={() => handleSupervisorUpdate(req, 'completed', 'settled')}
                            className="px-3 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer"
                          >
                            تسوية مستحقات الفريق
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={actionBusyId === req.id}
                          onClick={() => handleSupervisorUpdate(req, 'cancelled')}
                          className="px-3 py-2 rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-bold cursor-pointer"
                        >
                          إلغاء
                        </button>
                      </div>
                      <button
                        type="button"
                        disabled={actionBusyId === req.id}
                        onClick={() => handleDeleteBooking(req.id)}
                        className="text-xs font-semibold text-slate-400 hover:text-rose-600 cursor-pointer"
                      >
                        حذف السجل
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
            </>
          )}
        </section>
      )}

      {/* Photo Lightbox Modal */}
      {lightboxPhoto && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/85 flex items-center justify-center p-4"
          onClick={() => setLightboxPhoto(null)}
        >
          <div className="relative max-w-3xl w-full" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setLightboxPhoto(null)}
              className="absolute -top-10 left-0 p-2 rounded-lg bg-white/15 text-white hover:bg-white/25 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={lightboxPhoto}
              alt="معاينة صورة توثيق الجاهزية"
              referrerPolicy="no-referrer"
              className="w-full max-h-[82vh] object-contain rounded-xl bg-black"
            />
          </div>
        </div>
      )}
    </div>
  );
}
