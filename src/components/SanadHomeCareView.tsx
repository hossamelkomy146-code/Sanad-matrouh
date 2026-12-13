import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Clock,
  HeartPulse,
  MapPin,
  MessageCircle,
  Phone,
  ShieldCheck,
  SlidersHorizontal,
  Star,
  Stethoscope,
  Syringe,
  UserCheck,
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
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  APARTMENT_AREAS_LIST,
  DEFAULT_HOME_CARE_PRICING_CONFIG,
  HOME_CARE_GENDER_LABELS,
  HOME_CARE_SERVICES_META,
  HOME_CARE_STATUS_META,
  HomeCareNurseGender,
  HomeCareNurseProvider,
  HomeCarePricingConfig,
  HomeCareRequest,
  HomeCareServiceType,
  HomeCareStatus,
  HomeCareUrgency,
  PaymentMethod,
  UserProfile,
} from '../types';
import { calculateHomeCarePricing } from '../utils/sanadFees';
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
import { HomeCarePricingControlPanel } from './HomeCarePricingControlPanel';
import {
  HomeCareNursePortalPanel,
  SupervisorNursesApprovalPanel,
} from './HomeCareNursePortalPanel';
import homeCareHeroImg from '../assets/images/sanad_home_care_hero_1795786629551.jpg';

export type SanadHomeCareTab = 'request' | 'my_requests' | 'provider_portal' | 'supervisor';

interface SanadHomeCareViewProps {
  userSignedIn: boolean;
  userUid: string | null;
  userProfile: UserProfile | null;
  isVerifiedEmployee: boolean;
  isSupervisor: boolean;
  supervisorDisplayName: string;
  initialTab?: SanadHomeCareTab;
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

function generateHomeCareNumber(): string {
  return `HC-${Math.floor(100000 + Math.random() * 900000)}`;
}

function getTodayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

const SERVICE_LABEL_MAP: Record<HomeCareServiceType, string> = Object.fromEntries(
  HOME_CARE_SERVICES_META.map((s) => [s.id, s.labelAr])
) as Record<HomeCareServiceType, string>;

export function SanadHomeCareView({
  userSignedIn,
  userUid,
  userProfile,
  isVerifiedEmployee,
  isSupervisor,
  supervisorDisplayName,
  initialTab = 'request',
  onRequireAuth,
  onBackToStore,
}: SanadHomeCareViewProps) {
  const [activeTab, setActiveTab] = useState<SanadHomeCareTab>(
    initialTab === 'supervisor' && !isSupervisor ? 'request' : initialTab
  );
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  // Customer request form
  const [selectedServices, setSelectedServices] = useState<HomeCareServiceType[]>(['injection']);
  const [preferredGender, setPreferredGender] = useState<HomeCareNurseGender>('female');
  const [urgency, setUrgency] = useState<HomeCareUrgency>('asap');
  const [scheduledDate, setScheduledDate] = useState(getTodayIso());
  const [scheduledTime, setScheduledTime] = useState('18:00');
  const [patientName, setPatientName] = useState(userProfile?.fullName || '');
  const [patientAge, setPatientAge] = useState('35');
  const [customerPhone, setCustomerPhone] = useState(userProfile?.phone || '');
  const [cityArea, setCityArea] = useState<string>(APARTMENT_AREAS_LIST[7] || 'وسط البلد وشارع الإسكندرية');
  const [addressDetails, setAddressDetails] = useState<string>(userProfile?.detailedAddress || '');
  const [medicalNotes, setMedicalNotes] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cod');
  const [transferDraft, setTransferDraft] = useState<ServiceTransferDraft>(
    DEFAULT_SERVICE_TRANSFER_DRAFT
  );
  const [submitting, setSubmitting] = useState(false);
  const [formFeedback, setFormFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Firestore data
  const [myRequests, setMyRequests] = useState<HomeCareRequest[]>([]);
  const [allRequests, setAllRequests] = useState<HomeCareRequest[]>([]);
  const [allNurses, setAllNurses] = useState<HomeCareNurseProvider[]>([]);
  const [loadingMy, setLoadingMy] = useState(false);
  const [loadingSup, setLoadingSup] = useState(false);

  // Customer rating state
  const [ratingDrafts, setRatingDrafts] = useState<Record<string, { stars: number; note: string }>>({});
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);

  // Supervisor filter & drafts
  const [supSubTab, setSupSubTab] = useState<'requests' | 'nurses'>('requests');
  const [supStatusFilter, setSupStatusFilter] = useState<HomeCareStatus | 'all'>('all');
  const [supDrafts, setSupDrafts] = useState<
    Record<
      string,
      {
        nurseNetPriceEgp: string;
        assignedNurseUid: string;
        assignedNurseName: string;
        assignedNursePhone: string;
        supervisorNote: string;
      }
    >
  >({});

  // Live Supervisor Dynamic Pricing (homeCarePricing/default)
  const [pricingConfig, setPricingConfig] = useState<HomeCarePricingConfig>(
    DEFAULT_HOME_CARE_PRICING_CONFIG
  );
  const [pricingPanelOpen, setPricingPanelOpen] = useState(true);

  useEffect(() => {
    if (initialTab === 'supervisor' && isSupervisor) {
      setActiveTab('supervisor');
    } else if (initialTab && initialTab !== 'supervisor') {
      setActiveTab(initialTab);
    }
  }, [initialTab, isSupervisor]);

  useEffect(() => {
    if (userProfile) {
      setPatientName((prev) => prev || userProfile.fullName || '');
      setCustomerPhone((prev) => prev || userProfile.phone || '');
      setAddressDetails((prev) => prev || userProfile.detailedAddress || '');
    }
  }, [userProfile]);

  // Subscribe to customer's own home care requests
  useEffect(() => {
    if (!userSignedIn || !userUid) {
      setMyRequests([]);
      return;
    }
    setLoadingMy(true);
    const q = query(collection(db, 'homeCareRequests'), where('customerId', '==', userUid));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<HomeCareRequest, 'id'>) }))
          .sort((a, b) => toTimestampMs(b.createdAt) - toTimestampMs(a.createdAt));
        setMyRequests(list);
        setLoadingMy(false);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'homeCareRequests');
        setLoadingMy(false);
      }
    );
    return () => unsub();
  }, [userSignedIn, userUid]);

  // Subscribe to all requests & registered nurses for authorized supervisor
  useEffect(() => {
    if (!isSupervisor || !userSignedIn) {
      setAllRequests([]);
      setAllNurses([]);
      return;
    }
    setLoadingSup(true);
    const unsubReq = onSnapshot(
      collection(db, 'homeCareRequests'),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<HomeCareRequest, 'id'>) }))
          .sort((a, b) => toTimestampMs(b.createdAt) - toTimestampMs(a.createdAt));
        setAllRequests(list);
        setLoadingSup(false);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'homeCareRequests');
        setLoadingSup(false);
      }
    );
    const unsubNurses = onSnapshot(
      collection(db, 'homeCareNurses'),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<HomeCareNurseProvider, 'id'>) }))
          .sort((a, b) => toTimestampMs(b.createdAt) - toTimestampMs(a.createdAt));
        setAllNurses(list);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'homeCareNurses');
      }
    );
    return () => {
      unsubReq();
      unsubNurses();
    };
  }, [isSupervisor, userSignedIn]);

  // Subscribe to live supervisor home-care pricing table (homeCarePricing/default)
  useEffect(() => {
    const unsub = onSnapshot(
      doc(db, 'homeCarePricing', 'default'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as Partial<HomeCarePricingConfig>;
          setPricingConfig({
            ...DEFAULT_HOME_CARE_PRICING_CONFIG,
            ...data,
          });
        } else {
          setPricingConfig(DEFAULT_HOME_CARE_PRICING_CONFIG);
        }
      },
      () => {
        setPricingConfig(DEFAULT_HOME_CARE_PRICING_CONFIG);
      }
    );
    return () => unsub();
  }, []);

  const serviceNetPriceMap = useMemo<Record<HomeCareServiceType, number>>(
    () => ({
      injection: Number(pricingConfig.injectionNetEgp) || DEFAULT_HOME_CARE_PRICING_CONFIG.injectionNetEgp,
      iv_drip: Number(pricingConfig.ivDripNetEgp) || DEFAULT_HOME_CARE_PRICING_CONFIG.ivDripNetEgp,
      vitals_check: Number(pricingConfig.vitalsCheckNetEgp) || DEFAULT_HOME_CARE_PRICING_CONFIG.vitalsCheckNetEgp,
      wound_dressing: Number(pricingConfig.woundDressingNetEgp) || DEFAULT_HOME_CARE_PRICING_CONFIG.woundDressingNetEgp,
      catheter_elderly: Number(pricingConfig.catheterElderlyNetEgp) || DEFAULT_HOME_CARE_PRICING_CONFIG.catheterElderlyNetEgp,
      custom_nursing: Number(pricingConfig.customNursingNetEgp) || DEFAULT_HOME_CARE_PRICING_CONFIG.customNursingNetEgp,
    }),
    [pricingConfig]
  );

  // Upfront automatic calculation (5% hidden fee included seamlessly in customerTotalEgp)
  const estimatedPricing = useMemo(() => {
    if (selectedServices.length === 0) {
      return calculateHomeCarePricing(0);
    }
    const netPrices = selectedServices.map((id) => serviceNetPriceMap[id] ?? 120);
    const extraRatio = Math.max(10, Math.min(100, Number(pricingConfig.extraServicePercent) || 65)) / 100;
    const sorted = [...netPrices].sort((a, b) => b - a);
    const combinedNet = sorted.reduce(
      (sum, price, idx) => sum + (idx === 0 ? price : Math.round(price * extraRatio)),
      0
    );
    const urgencySurcharge =
      urgency === 'asap' ? Math.max(0, Math.round(Number(pricingConfig.urgentSurchargeNetEgp) || 0)) : 0;
    return calculateHomeCarePricing(combinedNet + urgencySurcharge);
  }, [selectedServices, urgency, serviceNetPriceMap, pricingConfig.extraServicePercent, pricingConfig.urgentSurchargeNetEgp]);

  const toggleService = (id: HomeCareServiceType) => {
    setSelectedServices((prev) => {
      if (prev.includes(id)) {
        return prev.length === 1 ? prev : prev.filter((item) => item !== id);
      }
      if (prev.length >= 6) return prev;
      return [...prev, id];
    });
  };

  const canUseSalaryOrInstallment =
    isSupervisor || (isVerifiedEmployee && Boolean(userProfile?.companyName?.trim()));

  const handleSubmitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userSignedIn || !userUid) {
      onRequireAuth();
      return;
    }
    setFormFeedback(null);

    const cleanPatient = patientName.trim();
    const cleanPhone = customerPhone.trim();
    const cleanAddress = addressDetails.trim();
    const cleanNotes = medicalNotes.trim();
    const ageNum = Math.max(1, Math.min(120, Math.round(Number(patientAge) || 35)));

    if (selectedServices.length === 0) {
      setFormFeedback({ type: 'error', text: 'يرجى اختيار خدمة تمريضية واحدة على الأقل.' });
      return;
    }
    if (cleanPatient.length < 2) {
      setFormFeedback({ type: 'error', text: 'يرجى إدخال اسم المريض بشكل صحيح.' });
      return;
    }
    if (cleanPhone.length < 8) {
      setFormFeedback({ type: 'error', text: 'يرجى إدخال رقم هاتف صحيح للتواصل السريع.' });
      return;
    }
    if (cleanAddress.length < 5) {
      setFormFeedback({ type: 'error', text: 'يرجى كتابة العنوان التفصيلي في مطروح لتسهيل وصول الممرض.' });
      return;
    }

    const effectivePayment: PaymentMethod = resolveSafeServicePaymentMethod(
      paymentMethod,
      canUseSalaryOrInstallment
    );

    setSubmitting(true);
    try {
      const requestNumber = generateHomeCareNumber();
      const createdRef = await addDoc(collection(db, 'homeCareRequests'), {
        requestNumber,
        customerId: userUid,
        customerName: (userProfile?.fullName || cleanPatient).slice(0, 120),
        customerPhone: cleanPhone.slice(0, 25),
        patientName: cleanPatient.slice(0, 120),
        patientAge: ageNum,
        preferredGender,
        serviceTypes: selectedServices,
        urgency,
        scheduledDate: urgency === 'asap' ? getTodayIso() : scheduledDate || getTodayIso(),
        scheduledTime: urgency === 'asap' ? 'فوري الآن' : scheduledTime.slice(0, 30),
        cityArea: cityArea.slice(0, 80),
        addressDetails: cleanAddress.slice(0, 400),
        medicalNotes: cleanNotes.slice(0, 600),
        paymentMethod: effectivePayment,
        companyName: (userProfile?.companyName || '').slice(0, 120),
        nurseNetPriceEgp: estimatedPricing.providerNetPriceEgp,
        appFeePercent: estimatedPricing.appFeePercent,
        appFeeAmountEgp: estimatedPricing.appFeeAmountEgp,
        customerTotalEgp: estimatedPricing.customerTotalEgp,
        assignedNurseUid: '',
        assignedNurseName: '',
        assignedNursePhone: '',
        supervisorNote: '',
        handledByName: '',
        status: 'pending_review',
        customerRating: 0,
        customerRatingNote: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const payOutcome = await finalizeServicePaymentAfterBooking({
        serviceType: 'home_care',
        requestId: createdRef.id,
        requestNumber,
        customerId: userUid,
        customerName: (userProfile?.fullName || cleanPatient).slice(0, 120),
        customerPhone: cleanPhone.slice(0, 25),
        customerEmail: userProfile?.email || '',
        customerAddress: `${cityArea} - ${cleanAddress}`.slice(0, 240),
        paymentMethod: effectivePayment,
        amountEgp: estimatedPricing.customerTotalEgp,
        transferDraft,
      }).catch(() => ({} as { noticeAr?: string }));

      void sendSanadNotification({
        recipientScope: 'sanad_home_care',
        senderUid: userUid,
        category: 'home_care',
        title: `طلب علاج منزلي جديد #${requestNumber}`,
        body: `طلب تمريض منزلي (${selectedServices.map((s) => SERVICE_LABEL_MAP[s] || s).join(' + ')}) في ${cityArea} — ${urgency === 'asap' ? 'زيارة عاجلة' : scheduledDate}.`,
        targetPage: 'sanad_home_care',
        targetTab: 'supervisor',
        refId: createdRef.id,
      });

      setFormFeedback({
        type: 'success',
        text: `تم إرسال طلب العلاج المنزلي رقم #${requestNumber} بنجاح!${
          payOutcome.noticeAr ? ` ${payOutcome.noticeAr}` : ' سيتواصل معك المشرف المختص فوراً لتأكيد وصول الممرض.'
        }`,
      });
      setMedicalNotes('');
      setTransferDraft(DEFAULT_SERVICE_TRANSFER_DRAFT);
      setActiveTab('my_requests');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'homeCareRequests');
      setFormFeedback({
        type: 'error',
        text: 'تعذر إرسال الطلب حالياً. يرجى المحاولة مرة أخرى.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelRequest = async (req: HomeCareRequest) => {
    setActionBusyId(req.id);
    try {
      await updateDoc(doc(db, 'homeCareRequests', req.id), {
        status: 'cancelled',
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `homeCareRequests/${req.id}`);
    } finally {
      setActionBusyId(null);
    }
  };

  const handleSubmitRating = async (req: HomeCareRequest) => {
    const draft = ratingDrafts[req.id] || { stars: 5, note: '' };
    setActionBusyId(req.id);
    try {
      await updateDoc(doc(db, 'homeCareRequests', req.id), {
        customerRating: Math.max(1, Math.min(5, Math.round(draft.stars))),
        customerRatingNote: draft.note.trim().slice(0, 300),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `homeCareRequests/${req.id}`);
    } finally {
      setActionBusyId(null);
    }
  };

  const getSupDraft = (req: HomeCareRequest) =>
    supDrafts[req.id] ?? {
      nurseNetPriceEgp: String(req.nurseNetPriceEgp || 0),
      assignedNurseUid: req.assignedNurseUid || '',
      assignedNurseName: req.assignedNurseName || '',
      assignedNursePhone: req.assignedNursePhone || '',
      supervisorNote: req.supervisorNote || '',
    };

  const handleSupervisorUpdate = async (req: HomeCareRequest, nextStatus: HomeCareStatus) => {
    const draft = getSupDraft(req);
    const parsedNet = Math.max(20, Math.min(50000, Math.round(Number(draft.nurseNetPriceEgp) || req.nurseNetPriceEgp)));
    const recalculated = calculateHomeCarePricing(parsedNet);
    const assignedNurseUid = draft.assignedNurseUid.trim().slice(0, 128);
    const assignedNurseName = draft.assignedNurseName.trim().slice(0, 120);
    const assignedNursePhone = draft.assignedNursePhone.trim().slice(0, 25);

    setActionBusyId(req.id);
    try {
      await updateDoc(doc(db, 'homeCareRequests', req.id), {
        status: nextStatus,
        nurseNetPriceEgp: recalculated.providerNetPriceEgp,
        appFeePercent: recalculated.appFeePercent,
        appFeeAmountEgp: recalculated.appFeeAmountEgp,
        customerTotalEgp: recalculated.customerTotalEgp,
        assignedNurseUid,
        assignedNurseName,
        assignedNursePhone,
        supervisorNote: draft.supervisorNote.trim().slice(0, 400),
        handledByName: supervisorDisplayName.slice(0, 120),
        updatedAt: serverTimestamp(),
      });

      if (userUid) {
        const statusLabel = HOME_CARE_STATUS_META[nextStatus]?.labelAr || nextStatus;
        void sendSanadNotification({
          recipientUid: req.customerId,
          senderUid: userUid,
          category: 'home_care',
          title: `تحديث طلب التمريض #${req.requestNumber}: ${statusLabel}`,
          body: assignedNurseName
            ? `الممرض المعيّن: ${assignedNurseName}.${draft.supervisorNote.trim() ? ` ${draft.supervisorNote.trim()}` : ''}`
            : `تم تحديث حالة طلب العلاج المنزلي الخاص بك إلى «${statusLabel}».`,
          targetPage: 'sanad_home_care',
          targetTab: 'my_requests',
          refId: req.id,
        });

        if (assignedNurseUid && nextStatus !== 'cancelled') {
          void sendSanadNotification({
            recipientUid: assignedNurseUid,
            senderUid: userUid,
            category: 'home_care',
            title: `تم إسناد زيارة تمريض #${req.requestNumber} إليك`,
            body: `المريض: ${req.patientName} في ${req.cityArea} (${req.urgency === 'asap' ? 'عاجل الآن' : `${req.scheduledDate} ${req.scheduledTime}`}). افتح بوابة الممرضين للتحديث المباشر.`,
            targetPage: 'sanad_home_care',
            targetTab: 'provider_portal',
            refId: req.id,
          });
        }
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `homeCareRequests/${req.id}`);
    } finally {
      setActionBusyId(null);
    }
  };

  const handleSupervisorDelete = async (reqId: string) => {
    setActionBusyId(reqId);
    try {
      await deleteDoc(doc(db, 'homeCareRequests', reqId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `homeCareRequests/${reqId}`);
    } finally {
      setActionBusyId(null);
    }
  };

  const pendingSupCount = useMemo(
    () => allRequests.filter((r) => r.status === 'pending_review').length,
    [allRequests]
  );

  const pendingNursesCount = useMemo(
    () => allNurses.filter((n) => n.status === 'pending').length,
    [allNurses]
  );

  const approvedNurses = useMemo(
    () => allNurses.filter((n) => n.status === 'approved'),
    [allNurses]
  );

  const filteredSupRequests = useMemo(
    () =>
      supStatusFilter === 'all'
        ? allRequests
        : allRequests.filter((r) => r.status === supStatusFilter),
    [allRequests, supStatusFilter]
  );

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6" dir="rtl">
      {/* Top Breadcrumb Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBackToStore}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-[#0F766E] transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <ChevronRight className="w-4 h-4" />
          العودة للمتجر
        </button>
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <span>سند للرعاية الصحية</span>
          <span aria-hidden="true">·</span>
          <span>مرسى مطروح</span>
          <span aria-hidden="true">·</span>
          <span>تمريض منزلي مرخّص</span>
        </div>
      </div>

      {/* Editorial 16:9 Hero Banner */}
      <section className="relative rounded-2xl overflow-hidden bg-slate-900 border border-slate-200/70">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-6 p-6 sm:p-8 lg:p-10 flex flex-col justify-between bg-gradient-to-bl from-[#0F766E] via-[#115E59] to-[#13202C] text-white">
            <div className="space-y-4">
              <p className="text-xs font-semibold text-teal-200 tracking-wide">
                خدمة سند العلاج المنزلي · رعاية طبية آمنة داخل منزلك
              </p>
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold leading-tight text-balance">
                اطلب ممرضاً أو ممرضة لمنزلك في مطروح بكل أمان وخصوصية
              </h1>
              <p className="text-sm sm:text-base text-teal-50/90 leading-relaxed max-w-xl">
                إعطاء الحقن، تركيب المحاليل الوريدية، قياس السكر والضغط، والغيار الطبي على الجروح
                بإشراف مباشر من فريق سند وعلى يد طاقم تمريض معتمد يصلك حتى باب المنزل.
              </p>
            </div>

            <div className="mt-6 pt-5 border-t border-white/15 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-teal-100">
              <span>اختيار ممرض أو ممرضة</span>
              <span aria-hidden="true">·</span>
              <span>زيارات عاجلة أو مجدولة</span>
              <span aria-hidden="true">·</span>
              <span>السعر الإجمالي واضح مسبقاً</span>
            </div>
          </div>

          <div className="lg:col-span-6 relative min-h-[220px] sm:min-h-[280px] lg:min-h-full bg-teal-950">
            {!heroImgFailed ? (
              <img
                src={homeCareHeroImg}
                alt="سند العلاج المنزلي — أدوات تمريض منزلية معقمة لقياس الضغط والسكر وإعطاء الحقن"
                referrerPolicy="no-referrer"
                onError={() => setHeroImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-8 text-teal-100 bg-gradient-to-br from-teal-800 to-slate-900">
                <Stethoscope className="w-12 h-12 mb-3 opacity-80" />
                <span className="text-sm font-bold">سند العلاج المنزلي</span>
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/35 via-transparent to-transparent pointer-events-none" />
          </div>
        </div>
      </section>

      {/* Segmented Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-slate-100 rounded-xl border border-slate-200">
        <button
          type="button"
          onClick={() => setActiveTab('request')}
          className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            activeTab === 'request'
              ? 'bg-white text-[#0F766E] shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Syringe className="w-4 h-4" />
          طلب ممرض للمنزل
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('my_requests')}
          className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            activeTab === 'my_requests'
              ? 'bg-white text-[#0F766E] shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <HeartPulse className="w-4 h-4" />
          طلباتي ({myRequests.length})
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
          <Stethoscope className="w-4 h-4" />
          بوابة الممرضين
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
            بوابة المشرف
            {pendingSupCount + pendingNursesCount > 0 && (
              <span className="font-mono tabular-nums px-1.5 py-0.5 rounded bg-rose-600 text-white text-[11px]">
                {pendingSupCount + pendingNursesCount}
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

      {/* TAB 1: REQUEST HOME NURSING */}
      {activeTab === 'request' && (
        <form onSubmit={handleSubmitRequest} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Main Configuration Form */}
          <div className="lg:col-span-8 space-y-6 bg-white rounded-2xl border border-slate-200 p-5 sm:p-6">
            {/* 1. Service Selection */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base sm:text-lg font-extrabold text-[#13202C]">
                  1. اختر الخدمات التمريضية المطلوبة
                </h2>
                <span className="text-xs text-slate-500">يمكنك اختيار أكثر من خدمة في نفس الزيارة</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {HOME_CARE_SERVICES_META.map((srv) => {
                  const selected = selectedServices.includes(srv.id);
                  const liveNet = serviceNetPriceMap[srv.id] ?? srv.baseNetEgp;
                  const displayPrice = calculateHomeCarePricing(liveNet).customerTotalEgp;
                  return (
                    <button
                      key={srv.id}
                      type="button"
                      onClick={() => toggleService(srv.id)}
                      className={`text-start p-4 rounded-xl border transition-all cursor-pointer ${
                        selected
                          ? 'bg-teal-50/70 border-[#0F766E] ring-1 ring-[#0F766E]'
                          : 'bg-white border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-sm font-bold text-[#13202C]">{srv.labelAr}</span>
                        <span className="text-xs font-extrabold text-[#0F766E] tabular-nums whitespace-nowrap shrink-0">
                          {formatEGP(displayPrice)}
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">{srv.descAr}</p>
                    </button>
                  );
                })}
              </div>
              {pricingConfig.priceNote && (
                <div className="rounded-xl border border-teal-200 bg-teal-50/60 px-3.5 py-2.5 text-xs text-teal-900">
                  {pricingConfig.priceNote}
                </div>
              )}
            </div>

            <hr className="border-slate-100" />

            {/* 2. Nurse Gender & Timing */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div className="space-y-2">
                <label className="block text-sm font-bold text-[#13202C]">
                  2. تفضيل مقدم الرعاية
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(['female', 'male', 'any'] as HomeCareNurseGender[]).map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setPreferredGender(g)}
                      className={`px-3 py-2.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                        preferredGender === g
                          ? 'bg-[#0F766E] text-white border-[#0F766E]'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {g === 'female' ? 'ممرضة' : g === 'male' ? 'ممرض' : 'أي متاح'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-sm font-bold text-[#13202C]">
                  3. توقيت الزيارة المنزلية
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setUrgency('asap')}
                    className={`px-3 py-2.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                      urgency === 'asap'
                        ? 'bg-[#13202C] text-white border-[#13202C]'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    زيارة عاجلة الآن
                  </button>
                  <button
                    type="button"
                    onClick={() => setUrgency('scheduled')}
                    className={`px-3 py-2.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                      urgency === 'scheduled'
                        ? 'bg-[#13202C] text-white border-[#13202C]'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    حجز موعد محدد
                  </button>
                </div>
              </div>
            </div>

            {urgency === 'scheduled' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-xl bg-slate-50 border border-slate-200">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">تاريخ الزيارة</label>
                  <input
                    type="date"
                    value={scheduledDate}
                    min={getTodayIso()}
                    onChange={(e) => setScheduledDate(e.target.value)}
                    required
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">الوقت المفضل</label>
                  <input
                    type="time"
                    value={scheduledTime}
                    onChange={(e) => setScheduledTime(e.target.value)}
                    required
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm"
                  />
                </div>
              </div>
            )}

            <hr className="border-slate-100" />

            {/* 3. Patient & Address Details */}
            <div className="space-y-4">
              <h2 className="text-base font-extrabold text-[#13202C]">4. بيانات المريض والعنوان</h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">اسم المريض</label>
                  <input
                    type="text"
                    value={patientName}
                    onChange={(e) => setPatientName(e.target.value)}
                    placeholder="الاسم الثلاثي للمريض"
                    maxLength={120}
                    required
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:border-[#0F766E] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">عمر المريض (سنة)</label>
                  <input
                    type="number"
                    min={1}
                    max={120}
                    value={patientAge}
                    onChange={(e) => setPatientAge(e.target.value)}
                    required
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm tabular-nums focus:border-[#0F766E] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">رقم الهاتف للتواصل</label>
                  <input
                    type="tel"
                    dir="ltr"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="01XXXXXXXXX"
                    maxLength={25}
                    required
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-left tabular-nums focus:border-[#0F766E] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">المنطقة في مطروح</label>
                  <select
                    value={cityArea}
                    onChange={(e) => setCityArea(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:border-[#0F766E] focus:outline-none"
                  >
                    {APARTMENT_AREAS_LIST.map((area) => (
                      <option key={area} value={area}>
                        {area}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">العنوان التفصيلي (الشارع، العمارة، الدور، علامة مميزة)</label>
                <input
                  type="text"
                  value={addressDetails}
                  onChange={(e) => setAddressDetails(e.target.value)}
                  placeholder="مثال: شارع علم الروم، عمارة 12، الدور الثالث، بجوار صيدلية..."
                  maxLength={400}
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:border-[#0F766E] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  ملاحظات طبية أو تعليمات الروشتة (اختياري)
                </label>
                <textarea
                  rows={3}
                  value={medicalNotes}
                  onChange={(e) => setMedicalNotes(e.target.value)}
                  placeholder="اذكر نوع الحقنة أو المحلول وهل العلاج والمستلزمات متوفرة بالمنزل..."
                  maxLength={600}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:border-[#0F766E] focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Sticky Summary & Total Checkout Card (NO commission breakdown shown to customer!) */}
          <aside className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-5 lg:sticky lg:top-24">
            <div className="space-y-1">
              <h3 className="text-base font-extrabold text-[#13202C]">ملخص طلب التمريض المنزلي</h3>
              <p className="text-xs text-slate-500">
                يتم احتساب المبلغ الإجمالي تلقائياً وشاملاً كل بنود الخدمة
              </p>
            </div>

            <div className="space-y-2 text-sm border-y border-slate-100 py-4">
              <div className="flex items-center justify-between text-slate-600">
                <span>عدد الخدمات المختارة</span>
                <span className="font-bold text-[#13202C] tabular-nums">{selectedServices.length}</span>
              </div>
              <div className="flex items-center justify-between text-slate-600">
                <span>مقدم الخدمة</span>
                <span className="font-bold text-[#13202C]">{HOME_CARE_GENDER_LABELS[preferredGender]}</span>
              </div>
              <div className="flex items-center justify-between text-slate-600">
                <span>موعد الزيارة</span>
                <span className="font-bold text-[#13202C]">
                  {urgency === 'asap' ? 'عاجل الآن' : `${scheduledDate} · ${scheduledTime}`}
                </span>
              </div>
            </div>

            {/* Payment Method: Cash / InstaPay / Visa / Employee Credit */}
            <ServicePaymentSelector
              paymentMethod={paymentMethod}
              onChangePaymentMethod={setPaymentMethod}
              transferState={transferDraft}
              onChangeTransferState={setTransferDraft}
              amountEgp={estimatedPricing.customerTotalEgp}
              allowEmployeeCredit={canUseSalaryOrInstallment}
              isVerifiedEmployee={canUseSalaryOrInstallment}
              label="طريقة السداد"
            />

            {/* Automatic Customer Total */}
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
              <div>
                <div className="text-xs font-semibold text-slate-600">المبلغ الإجمالي التقديري</div>
                <div className="text-[11px] text-slate-500 mt-0.5">شامل جميع الرسوم والتنسيق</div>
              </div>
              <div className="text-2xl font-extrabold text-[#0F766E] tabular-nums">
                {formatEGP(estimatedPricing.customerTotalEgp)}
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 px-4 rounded-xl bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-50 text-white text-sm font-extrabold transition-colors cursor-pointer flex items-center justify-center gap-2"
            >
              <UserCheck className="w-4 h-4" />
              {submitting
                ? 'جاري إرسال الطلب...'
                : userSignedIn
                  ? 'تأكيد طلب الممرض للمنزل'
                  : 'سجّل دخولك لتأكيد الطلب'}
            </button>
          </aside>
        </form>
      )}

      {/* TAB 2: MY REQUESTS */}
      {activeTab === 'my_requests' && (
        <section className="space-y-4">
          {!userSignedIn ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-3">
              <HeartPulse className="w-10 h-10 text-[#0F766E] mx-auto" />
              <p className="text-sm font-bold text-[#13202C]">سجّل دخولك لمتابعة طلبات العلاج المنزلي الخاصة بك</p>
              <button
                type="button"
                onClick={onRequireAuth}
                className="px-5 py-2.5 rounded-xl bg-[#0F766E] text-white text-xs font-bold cursor-pointer"
              >
                تسجيل الدخول
              </button>
            </div>
          ) : loadingMy ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
              جاري تحميل طلباتك...
            </div>
          ) : myRequests.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-3">
              <Activity className="w-10 h-10 text-slate-400 mx-auto" />
              <p className="text-sm font-bold text-[#13202C]">لا توجد طلبات علاج منزلي حتى الآن</p>
              <button
                type="button"
                onClick={() => setActiveTab('request')}
                className="px-5 py-2.5 rounded-xl bg-[#0F766E] text-white text-xs font-bold cursor-pointer"
              >
                اطلب ممرضاً الآن
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {myRequests.map((req) => {
                const statusMeta = HOME_CARE_STATUS_META[req.status];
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
                          <span className={`font-bold ${statusMeta.textClass}`}>{statusMeta.labelAr}</span>
                        </div>
                        <h3 className="text-base font-extrabold text-[#13202C]">
                          {req.serviceTypes.map((s) => SERVICE_LABEL_MAP[s] || s).join(' + ')}
                        </h3>
                        <p className="text-xs text-slate-600">
                          المريض: {req.patientName} ({req.patientAge} سنة) · {req.cityArea} · {req.addressDetails}
                        </p>
                      </div>
                      <div className="text-left">
                        <div className="text-xs text-slate-500">الإجمالي</div>
                        <div className="text-lg font-extrabold text-[#0F766E] tabular-nums">
                          {formatEGP(req.customerTotalEgp)}
                        </div>
                      </div>
                    </div>

                    <ServicePaymentStatusBadge
                      serviceType="home_care"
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

                    {req.assignedNurseName && (
                      <div className="p-3.5 rounded-xl bg-teal-50/70 border border-teal-200 flex flex-wrap items-center justify-between gap-3 text-xs">
                        <div>
                          <span className="font-bold text-teal-950">الممرض المعيّن: {req.assignedNurseName}</span>
                          {req.supervisorNote && (
                            <p className="text-teal-800 mt-0.5">{req.supervisorNote}</p>
                          )}
                        </div>
                        {req.assignedNursePhone && (
                          <a
                            href={`tel:${req.assignedNursePhone}`}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F766E] text-white font-bold"
                          >
                            <Phone className="w-3.5 h-3.5" />
                            اتصال بالممرض
                          </a>
                        )}
                      </div>
                    )}

                    {/* Cancel if pending */}
                    {req.status === 'pending_review' && (
                      <div className="flex justify-end">
                        <button
                          type="button"
                          disabled={actionBusyId === req.id}
                          onClick={() => handleCancelRequest(req)}
                          className="px-3.5 py-2 rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-bold cursor-pointer"
                        >
                          إلغاء الطلب
                        </button>
                      </div>
                    )}

                    {/* Rate after completion */}
                    {req.status === 'completed' && req.customerRating === 0 && (
                      <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                        <div className="text-xs font-bold text-[#13202C]">قيّم جودة خدمة التمريض المنزلي</div>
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
                            placeholder="ملاحظة سريعة عن الالتزام والنظافة (اختياري)"
                            maxLength={300}
                            className="flex-1 px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                          />
                          <button
                            type="button"
                            disabled={actionBusyId === req.id}
                            onClick={() => handleSubmitRating(req)}
                            className="px-4 py-2 rounded-lg bg-[#0F766E] text-white text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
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

      {/* TAB 3: NURSE PROVIDER PORTAL */}
      {activeTab === 'provider_portal' && (
        <HomeCareNursePortalPanel
          userSignedIn={userSignedIn}
          userUid={userUid}
          userProfile={userProfile}
          onRequireAuth={onRequireAuth}
        />
      )}

      {/* TAB 4: SUPERVISOR PORTAL */}
      {activeTab === 'supervisor' && isSupervisor && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-extrabold text-[#13202C]">بوابة مشرف سند العلاج المنزلي</h2>
              <p className="text-xs text-slate-500">
                اعتماد الممرضين المسجلين، إسناد الزيارات إليهم مباشرة، والتحكم الفوري في الأسعار (مع عمولة 5% المخفية تلقائياً)
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200">
                <button
                  type="button"
                  onClick={() => setSupSubTab('requests')}
                  className={`px-3 py-1.5 rounded-md text-xs font-bold cursor-pointer whitespace-nowrap ${
                    supSubTab === 'requests'
                      ? 'bg-white text-[#13202C] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  طلبات التمريض ({allRequests.length})
                </button>
                <button
                  type="button"
                  onClick={() => setSupSubTab('nurses')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-bold cursor-pointer whitespace-nowrap ${
                    supSubTab === 'nurses'
                      ? 'bg-white text-[#0F766E] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <span>اعتماد الممرضين ({allNurses.length})</span>
                  {pendingNursesCount > 0 && (
                    <span className="font-mono tabular-nums px-1.5 py-0.5 rounded bg-rose-600 text-white text-[10px]">
                      {pendingNursesCount}
                    </span>
                  )}
                </button>
              </div>
              {supSubTab === 'requests' && (
                <button
                  type="button"
                  onClick={() => setPricingPanelOpen((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold border transition-colors cursor-pointer whitespace-nowrap ${
                    pricingPanelOpen
                      ? 'bg-[#0F766E] text-white border-[#0F766E]'
                      : 'bg-white text-[#13202C] border-slate-300 hover:border-[#0F766E]'
                  }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>{pricingPanelOpen ? 'إخفاء لوحة التسعير' : 'التحكم الفوري في الأسعار'}</span>
                </button>
              )}
            </div>
          </div>

          {supSubTab === 'nurses' ? (
            <SupervisorNursesApprovalPanel
              nurses={allNurses}
              supervisorUid={userUid}
              supervisorName={supervisorDisplayName || 'مشرف العلاج المنزلي'}
            />
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
                {(['all', 'pending_review', 'assigned', 'on_the_way', 'arrived', 'completed'] as const).map((st) => (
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
                    {st === 'all' ? 'الكل' : HOME_CARE_STATUS_META[st].labelAr}
                  </button>
                ))}
              </div>

              {/* Live Supervisor Dynamic Pricing Panel (homeCarePricing/default) */}
              {pricingPanelOpen && (
                <HomeCarePricingControlPanel
                  supervisorDisplayName={supervisorDisplayName || 'مشرف العلاج المنزلي'}
                />
              )}

              {loadingSup ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
              جاري تحميل طلبات التمريض...
            </div>
          ) : filteredSupRequests.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
              لا توجد طلبات ضمن هذه الحالة حالياً.
            </div>
          ) : (
            <div className="space-y-4">
              {filteredSupRequests.map((req) => {
                const draft = getSupDraft(req);
                const previewNet = Math.max(0, Math.round(Number(draft.nurseNetPriceEgp) || 0));
                const previewPricing = calculateHomeCarePricing(previewNet);
                const stMeta = HOME_CARE_STATUS_META[req.status];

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
                          <span>{req.urgency === 'asap' ? 'عاجل الآن' : `${req.scheduledDate} ${req.scheduledTime}`}</span>
                        </div>
                        <h3 className="text-base font-extrabold text-[#13202C]">
                          {req.serviceTypes.map((s) => SERVICE_LABEL_MAP[s] || s).join(' + ')}
                        </h3>
                        <p className="text-xs text-slate-600">
                          المريض: {req.patientName} ({req.patientAge} سنة) · التفضيل: {HOME_CARE_GENDER_LABELS[req.preferredGender]}
                        </p>
                        <p className="text-xs text-slate-600 flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          {req.cityArea} — {req.addressDetails}
                        </p>
                        {req.medicalNotes && (
                          <p className="text-xs text-slate-700 bg-slate-50 px-3 py-2 rounded-lg border border-slate-200">
                            ملاحظات طبية: {req.medicalNotes}
                          </p>
                        )}
                      </div>

                      {/* Quick Call / WhatsApp to Customer */}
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
                            `مرحباً ${req.patientName}، معك مشرف خدمة سند العلاج المنزلي بخصوص طلبك رقم #${req.requestNumber}.`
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

                    {/* Internal Financial Summary (Visible ONLY to Supervisor) */}
                    <div className="grid grid-cols-3 gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-center">
                      <div>
                        <div className="text-[11px] text-slate-500">صافي الممرض/ة</div>
                        <div className="text-sm font-extrabold text-[#13202C] tabular-nums">
                          {formatEGP(previewPricing.providerNetPriceEgp)}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-slate-500">عمولة سند (5% مخفية)</div>
                        <div className="text-sm font-extrabold text-amber-700 tabular-nums">
                          {formatEGP(previewPricing.appFeeAmountEgp)}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-slate-500">إجمالي العميل</div>
                        <div className="text-sm font-extrabold text-[#0F766E] tabular-nums">
                          {formatEGP(previewPricing.customerTotalEgp)}
                        </div>
                      </div>
                    </div>

                    {/* Approved Nurse Direct Dispatch Selector */}
                    {approvedNurses.length > 0 && (
                      <div className="p-3 rounded-xl bg-teal-50/70 border border-teal-200 flex flex-col sm:flex-row sm:items-center gap-2">
                        <label className="text-xs font-bold text-teal-950 whitespace-nowrap">
                          إسناد لممرض معتمد من البوابة:
                        </label>
                        <select
                          value={draft.assignedNurseUid}
                          onChange={(e) => {
                            const selectedUid = e.target.value;
                            const found = approvedNurses.find((n) => n.uid === selectedUid);
                            setSupDrafts((prev) => ({
                              ...prev,
                              [req.id]: {
                                ...draft,
                                assignedNurseUid: selectedUid,
                                assignedNurseName: found ? found.fullName : draft.assignedNurseName,
                                assignedNursePhone: found ? found.phone : draft.assignedNursePhone,
                              },
                            }));
                          }}
                          className="flex-1 px-3 py-2 rounded-lg border border-teal-300 bg-white text-xs font-bold text-[#13202C]"
                        >
                          <option value="">— اختر ممرضاً معتمداً لإسناد الزيارة مباشرة —</option>
                          {approvedNurses.map((nurse) => (
                            <option key={nurse.id} value={nurse.uid}>
                              {nurse.fullName} ({nurse.gender === 'female' ? 'ممرضة' : 'ممرض'} · {nurse.coverageArea})
                              {nurse.available ? ' · متاح الآن' : ' · غير متاح'}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    {/* Supervisor Controls */}
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">صافي الممرض (ج.م)</label>
                        <input
                          type="number"
                          min={20}
                          max={50000}
                          value={draft.nurseNetPriceEgp}
                          onChange={(e) =>
                            setSupDrafts((prev) => ({
                              ...prev,
                              [req.id]: { ...draft, nurseNetPriceEgp: e.target.value },
                            }))
                          }
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">اسم الممرض/ة المعيّن</label>
                        <input
                          type="text"
                          value={draft.assignedNurseName}
                          onChange={(e) =>
                            setSupDrafts((prev) => ({
                              ...prev,
                              [req.id]: { ...draft, assignedNurseName: e.target.value },
                            }))
                          }
                          placeholder="أ/ ..."
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">هاتف الممرض/ة</label>
                        <input
                          type="tel"
                          dir="ltr"
                          value={draft.assignedNursePhone}
                          onChange={(e) =>
                            setSupDrafts((prev) => ({
                              ...prev,
                              [req.id]: { ...draft, assignedNursePhone: e.target.value },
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
                          placeholder="موعد الوصول أو التعليمات"
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={actionBusyId === req.id}
                          onClick={() => handleSupervisorUpdate(req, 'assigned')}
                          className="px-3 py-2 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold cursor-pointer"
                        >
                          تعيين وتأكيد
                        </button>
                        <button
                          type="button"
                          disabled={actionBusyId === req.id}
                          onClick={() => handleSupervisorUpdate(req, 'on_the_way')}
                          className="px-3 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
                        >
                          الممرض في الطريق
                        </button>
                        <button
                          type="button"
                          disabled={actionBusyId === req.id}
                          onClick={() => handleSupervisorUpdate(req, 'arrived')}
                          className="px-3 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold cursor-pointer"
                        >
                          وصل للمنزل
                        </button>
                        <button
                          type="button"
                          disabled={actionBusyId === req.id}
                          onClick={() => handleSupervisorUpdate(req, 'completed')}
                          className="px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                        >
                          إتمام الزيارة
                        </button>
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
                        onClick={() => handleSupervisorDelete(req.id)}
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
    </div>
  );
}
