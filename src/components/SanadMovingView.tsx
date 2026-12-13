import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Building2,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Hammer,
  MapPin,
  Minus,
  Package,
  Phone,
  Plus,
  ShieldCheck,
  Star,
  Truck,
  Users,
  Wind,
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
import { triggerHaptic } from '../utils/appExperience';
import { useLanguage } from '../i18n/LanguageContext';
import {
  MOVING_PROVIDER_SPECIALTY_LABELS,
  MOVING_SERVICE_LABELS,
  MOVING_STATUS_META,
  MOVING_VEHICLE_LABELS,
  MovingProvider,
  MovingRequest,
  MovingRequestStatus,
  MovingServiceType,
  MovingVehicleSize,
  OCCASION_DELIVERY_SLOT_LABELS,
  OccasionDeliverySlot,
  PaymentMethod,
  UserProfile,
} from '../types';
import {
  estimateMovingPriceEgp,
  MOVING_SPOTLIGHT_CARDS,
  MOVING_VISUALS,
} from '../data/movingData';
import { ServicePaymentSelector } from './ServicePaymentSelector';
import { ServicePaymentStatusBadge } from './ServicePaymentStatusBadge';
import {
  DEFAULT_SERVICE_TRANSFER_DRAFT,
  ServiceTransferDraft,
  finalizeServicePaymentAfterBooking,
  resolveSafeServicePaymentMethod,
} from '../utils/servicePayments';
import { MovingProviderPortalPanel } from './MovingProviderPortalPanel';

interface SanadMovingViewProps {
  userUid: string | null;
  isVerifiedUser: boolean;
  isVerifiedEmployee: boolean;
  isSupervisor: boolean;
  userDisplayName: string | null;
  userProfile: UserProfile | null;
  onRequestAuth: () => void;
  onBackToStore: () => void;
}

type MovingTab = 'book' | 'my_requests' | 'partners' | 'supervisor';

const SERVICE_OPTIONS: MovingServiceType[] = [
  'full_move',
  'disassembly_assembly',
  'packing_move',
  'single_items',
  'intercity_move',
];

const VEHICLE_OPTIONS: MovingVehicleSize[] = [
  'closed_medium',
  'closed_large',
  'pickup_quarter',
  'carpentry_only',
];

const SLOT_OPTIONS: OccasionDeliverySlot[] = ['morning', 'afternoon', 'evening', 'night'];

const PROGRESS_STAGES: MovingRequestStatus[] = [
  'pending_review',
  'quoted',
  'confirmed',
  'in_progress',
  'completed',
];

function getTodayIso(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getTimestampMillis(ts: unknown): number {
  if (!ts) return 0;
  if (typeof ts === 'object' && ts !== null && 'toMillis' in ts) {
    const fn = (ts as { toMillis?: () => number }).toMillis;
    if (typeof fn === 'function') return fn();
  }
  if (typeof ts === 'object' && ts !== null && 'seconds' in ts) {
    const secs = (ts as { seconds?: number }).seconds;
    if (typeof secs === 'number') return secs * 1000;
  }
  return 0;
}

export function SanadMovingView({
  userUid,
  isVerifiedUser,
  isVerifiedEmployee,
  isSupervisor,
  userDisplayName,
  userProfile,
  onRequestAuth,
  onBackToStore,
}: SanadMovingViewProps) {
  const { isEn } = useLanguage();
  const bookingFormRef = useRef<HTMLDivElement>(null);

  const [activeTab, setActiveTab] = useState<MovingTab>('book');
  const [heroImgBroken, setHeroImgBroken] = useState(false);
  const [brokenCardImgs, setBrokenCardImgs] = useState<Record<string, boolean>>({});

  // Live Firestore state
  const [approvedProviders, setApprovedProviders] = useState<MovingProvider[]>([]);
  const [myProviders, setMyProviders] = useState<MovingProvider[]>([]);
  const [allProviders, setAllProviders] = useState<MovingProvider[]>([]);
  const [myRequests, setMyRequests] = useState<MovingRequest[]>([]);
  const [allRequests, setAllRequests] = useState<MovingRequest[]>([]);

  // Booking form state
  const [serviceType, setServiceType] = useState<MovingServiceType>('full_move');
  const [vehicleSize, setVehicleSize] = useState<MovingVehicleSize>('closed_medium');
  const [roomsCount, setRoomsCount] = useState<number>(3);
  const [needDisassembly, setNeedDisassembly] = useState<boolean>(true);
  const [needPacking, setNeedPacking] = useState<boolean>(false);
  const [needWinch, setNeedWinch] = useState<boolean>(false);
  const [needAcTech, setNeedAcTech] = useState<boolean>(false);

  const [fromAddress, setFromAddress] = useState(userProfile?.detailedAddress || '');
  const [fromFloor, setFromFloor] = useState<number>(2);
  const [fromHasElevator, setFromHasElevator] = useState<boolean>(false);

  const [toAddress, setToAddress] = useState('');
  const [toFloor, setToFloor] = useState<number>(2);
  const [toHasElevator, setToHasElevator] = useState<boolean>(false);

  const [preferredProviderId, setPreferredProviderId] = useState<string>('');
  const [moveDate, setMoveDate] = useState<string>(getTodayIso);
  const [moveSlot, setMoveSlot] = useState<OccasionDeliverySlot>('morning');
  const [customerName, setCustomerName] = useState(userProfile?.fullName || userDisplayName || '');
  const [customerPhone, setCustomerPhone] = useState(userProfile?.phone || '');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cod');
  const [transferDraft, setTransferDraft] = useState<ServiceTransferDraft>(
    DEFAULT_SERVICE_TRANSFER_DRAFT
  );
  const [notes, setNotes] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

  // Per-request action state
  const [updatingReqId, setUpdatingReqId] = useState<string | null>(null);
  const [ratingDrafts, setRatingDrafts] = useState<Record<string, { stars: number; note: string }>>(
    {}
  );
  const [supDrafts, setSupDrafts] = useState<
    Record<string, { finalPrice: string; teamName: string; note: string }>
  >({});

  const canUseSalaryCredit =
    (isVerifiedEmployee || isSupervisor) && Boolean(userProfile?.companyName?.trim());

  // Sync user profile defaults into form if empty
  useEffect(() => {
    if (!customerName && (userProfile?.fullName || userDisplayName)) {
      setCustomerName(userProfile?.fullName || userDisplayName || '');
    }
    if (!customerPhone && userProfile?.phone) {
      setCustomerPhone(userProfile.phone);
    }
    if (!fromAddress && userProfile?.detailedAddress) {
      setFromAddress(userProfile.detailedAddress);
    }
  }, [userProfile, userDisplayName, customerName, customerPhone, fromAddress]);

  // Public approved & active moving providers listener
  useEffect(() => {
    const q = query(
      collection(db, 'movingProviders'),
      where('status', '==', 'approved'),
      where('active', '==', true)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<MovingProvider, 'id'>) }))
          .sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt));
        setApprovedProviders(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'movingProviders')
    );
    return () => unsub();
  }, []);

  // Verified customer's own moving requests & partner applications
  useEffect(() => {
    if (!userUid || !isVerifiedUser) {
      setMyRequests([]);
      setMyProviders([]);
      return;
    }
    const qReq = query(collection(db, 'movingRequests'), where('customerId', '==', userUid));
    const unsubReq = onSnapshot(
      qReq,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<MovingRequest, 'id'>) }))
          .sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt));
        setMyRequests(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'movingRequests')
    );

    const qProv = query(collection(db, 'movingProviders'), where('ownerUid', '==', userUid));
    const unsubProv = onSnapshot(
      qProv,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<MovingProvider, 'id'>) }))
          .sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt));
        setMyProviders(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'movingProviders')
    );

    return () => {
      unsubReq();
      unsubProv();
    };
  }, [userUid, isVerifiedUser]);

  // Supervisor listeners for all moving requests & all providers
  useEffect(() => {
    if (!isSupervisor) {
      setAllRequests([]);
      setAllProviders([]);
      return;
    }
    const unsubReqs = onSnapshot(
      collection(db, 'movingRequests'),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<MovingRequest, 'id'>) }))
          .sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt));
        setAllRequests(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'movingRequests')
    );

    const unsubProvs = onSnapshot(
      collection(db, 'movingProviders'),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<MovingProvider, 'id'>) }))
          .sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt));
        setAllProviders(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'movingProviders')
    );

    return () => {
      unsubReqs();
      unsubProvs();
    };
  }, [isSupervisor]);

  const isCarpentryOnly = serviceType === 'disassembly_assembly' || vehicleSize === 'carpentry_only';

  const estimatedPriceEgp = useMemo(
    () =>
      estimateMovingPriceEgp({
        serviceType,
        vehicleSize: isCarpentryOnly ? 'carpentry_only' : vehicleSize,
        roomsCount,
        needDisassembly: needDisassembly || serviceType === 'disassembly_assembly',
        needPacking: needPacking || serviceType === 'packing_move',
        needWinch: isCarpentryOnly ? false : needWinch,
        needAcTech,
        fromFloor,
        fromHasElevator,
        toFloor: isCarpentryOnly ? fromFloor : toFloor,
        toHasElevator: isCarpentryOnly ? fromHasElevator : toHasElevator,
      }),
    [
      serviceType,
      vehicleSize,
      isCarpentryOnly,
      roomsCount,
      needDisassembly,
      needPacking,
      needWinch,
      needAcTech,
      fromFloor,
      fromHasElevator,
      toFloor,
      toHasElevator,
    ]
  );

  const pendingSupOrdersCount = useMemo(
    () => allRequests.filter((r) => r.status === 'pending_review' || r.status === 'quoted').length,
    [allRequests]
  );

  const pendingProvidersCount = useMemo(
    () => allProviders.filter((p) => p.status === 'pending').length,
    [allProviders]
  );

  function applySpotlightPreset(card: (typeof MOVING_SPOTLIGHT_CARDS)[number]) {
    setServiceType(card.serviceType);
    setVehicleSize(card.vehicleSize);
    setNeedDisassembly(card.presetDisassembly);
    setNeedPacking(card.presetPacking);
    setNeedWinch(card.presetWinch);
    setActiveTab('book');
    triggerHaptic('light');
    window.setTimeout(() => {
      bookingFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  }

  function handleServiceTypeChange(next: MovingServiceType) {
    setServiceType(next);
    if (next === 'disassembly_assembly') {
      setVehicleSize('carpentry_only');
      setNeedDisassembly(true);
      setNeedWinch(false);
    } else {
      if (vehicleSize === 'carpentry_only') {
        setVehicleSize(next === 'single_items' ? 'pickup_quarter' : 'closed_medium');
      }
      if (next === 'packing_move') {
        setNeedPacking(true);
        setNeedDisassembly(true);
      }
      if (next === 'intercity_move') {
        setVehicleSize('closed_large');
      }
    }
  }

  async function handleSubmitBooking(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);

    if (!userUid || !isVerifiedUser) {
      onRequestAuth();
      return;
    }

    const cleanName = customerName.trim().slice(0, 120);
    const cleanPhone = customerPhone.trim().slice(0, 25);
    const cleanFrom = fromAddress.trim().slice(0, 350);
    const cleanTo = (isCarpentryOnly ? toAddress.trim() || cleanFrom : toAddress.trim()).slice(
      0,
      350
    );

    if (cleanName.length < 2) {
      setFormError(isEn ? 'Please enter your full name.' : 'يرجى كتابة الاسم الكامل.');
      return;
    }
    if (cleanPhone.length < 8) {
      setFormError(isEn ? 'Please enter a valid phone number.' : 'يرجى إدخال رقم موبايل صحيح.');
      return;
    }
    if (cleanFrom.length < 5) {
      setFormError(
        isEn
          ? 'Please enter the pickup/current address in detail.'
          : 'يرجى كتابة عنوان التحميل / المكان الحالي بالتفصيل (5 أحرف على الأقل).'
      );
      return;
    }
    if (!isCarpentryOnly && cleanTo.length < 3) {
      setFormError(
        isEn
          ? 'Please enter the destination address.'
          : 'يرجى كتابة عنوان التوصيل / الشقة الجديدة.'
      );
      return;
    }
    if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(moveDate)) {
      setFormError(isEn ? 'Please select a valid moving date.' : 'يرجى اختيار تاريخ صحيح للموعد.');
      return;
    }

    const safePayment: PaymentMethod = resolveSafeServicePaymentMethod(
      paymentMethod,
      canUseSalaryCredit
    );

    const chosenProvider = approvedProviders.find((p) => p.id === preferredProviderId) || null;
    const requestId = `mov_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const requestNumber = `MOV-${Math.floor(100000 + Math.random() * 900000)}`;
    const effectiveVehicle: MovingVehicleSize = isCarpentryOnly ? 'carpentry_only' : vehicleSize;

    setSubmitting(true);
    try {
      await setDoc(doc(db, 'movingRequests', requestId), {
        requestNumber,
        customerId: userUid,
        customerName: cleanName,
        customerPhone: cleanPhone,
        companyName: (userProfile?.companyName?.trim() || '').slice(0, 140),
        serviceType,
        vehicleSize: effectiveVehicle,
        roomsCount: Math.max(1, Math.min(15, Math.round(roomsCount))),
        needDisassembly: needDisassembly || serviceType === 'disassembly_assembly',
        needPacking: needPacking || serviceType === 'packing_move',
        needWinch: isCarpentryOnly ? false : needWinch,
        needAcTech,
        fromAddress: cleanFrom,
        fromFloor: Math.max(0, Math.min(30, Math.round(fromFloor))),
        fromHasElevator,
        toAddress: cleanTo,
        toFloor: Math.max(0, Math.min(30, Math.round(isCarpentryOnly ? fromFloor : toFloor))),
        toHasElevator: isCarpentryOnly ? fromHasElevator : toHasElevator,
        preferredProviderId: chosenProvider ? chosenProvider.id.slice(0, 128) : '',
        preferredProviderName: chosenProvider ? chosenProvider.companyName.slice(0, 120) : '',
        moveDate,
        moveSlot,
        paymentMethod: safePayment,
        notes: notes.trim().slice(0, 600),
        estimatedPriceEgp,
        finalPriceEgp: 0,
        assignedTeamName: '',
        supervisorNote: '',
        handledByName: '',
        status: 'pending_review',
        customerRating: 0,
        customerRatingNote: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const payOutcome = await finalizeServicePaymentAfterBooking({
        serviceType: 'moving',
        requestId,
        requestNumber,
        customerId: userUid,
        customerName: cleanName,
        customerPhone: cleanPhone,
        customerEmail: userProfile?.email || '',
        customerAddress: `${cleanFrom} → ${cleanTo}`.slice(0, 240),
        paymentMethod: safePayment,
        amountEgp: estimatedPriceEgp,
        transferDraft,
      }).catch(() => ({} as { noticeAr?: string }));

      triggerHaptic('success');
      setFormSuccess(
        isEn
          ? `Booking ${requestNumber} submitted! Our coordinator will confirm your final price and crew shortly.`
          : `تم تسجيل طلب نقل العفش بنجاح برقم ${requestNumber}!${
              payOutcome.noticeAr
                ? ` ${payOutcome.noticeAr}`
                : ' سيتواصل معك فريق سند لتأكيد السعر النهائي وتخصيص السيارة وطاقم النجارين.'
            }`
      );
      setNotes('');
      setTransferDraft(DEFAULT_SERVICE_TRANSFER_DRAFT);
      setActiveTab('my_requests');
    } catch (err) {
      const code = (err as { code?: string } | null)?.code;
      if (code === 'permission-denied') {
        setFormError(
          isEn
            ? 'Unable to submit booking. Verify your account or switch to Cash on Delivery.'
            : 'تعذر إرسال الطلب — تأكد من توثيق حسابك (أو اختر الدفع كاش إن لم يكن حسابك موظفاً موثّقاً).'
        );
      } else {
        handleFirestoreError(err, OperationType.CREATE, `movingRequests/${requestId}`);
        setFormError(
          isEn ? 'Failed to submit booking. Please try again.' : 'حدث خطأ أثناء إرسال الطلب. حاول مرة أخرى.'
        );
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleApproveQuote(req: MovingRequest) {
    if (!userUid) return;
    setUpdatingReqId(req.id);
    try {
      await updateDoc(doc(db, 'movingRequests', req.id), {
        status: 'confirmed',
        updatedAt: serverTimestamp(),
      });
      triggerHaptic('success');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `movingRequests/${req.id}`);
    } finally {
      setUpdatingReqId(null);
    }
  }

  async function handleCancelRequest(req: MovingRequest) {
    if (!userUid) return;
    setUpdatingReqId(req.id);
    try {
      await updateDoc(doc(db, 'movingRequests', req.id), {
        status: 'cancelled',
        updatedAt: serverTimestamp(),
      });
      triggerHaptic('success');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `movingRequests/${req.id}`);
    } finally {
      setUpdatingReqId(null);
    }
  }

  async function handleSubmitRating(req: MovingRequest) {
    const draft = ratingDrafts[req.id];
    if (!draft || draft.stars < 1 || draft.stars > 5) return;
    setUpdatingReqId(req.id);
    try {
      await updateDoc(doc(db, 'movingRequests', req.id), {
        customerRating: draft.stars,
        customerRatingNote: draft.note.trim().slice(0, 300),
        updatedAt: serverTimestamp(),
      });
      triggerHaptic('success');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `movingRequests/${req.id}`);
    } finally {
      setUpdatingReqId(null);
    }
  }

  async function handleSupervisorUpdate(req: MovingRequest, nextStatus: MovingRequestStatus) {
    if (!isSupervisor) return;
    const draft = supDrafts[req.id];
    const parsedPrice = draft?.finalPrice !== undefined ? Number(draft.finalPrice) : req.finalPriceEgp;
    const finalPriceVal =
      Number.isFinite(parsedPrice) && parsedPrice >= 0
        ? Math.min(250000, Math.round(parsedPrice))
        : req.finalPriceEgp;
    const teamVal = (draft?.teamName ?? req.assignedTeamName ?? req.preferredProviderName ?? '')
      .trim()
      .slice(0, 120);
    const noteVal = (draft?.note ?? req.supervisorNote ?? '').trim().slice(0, 500);
    const handlerName = (userProfile?.fullName || userDisplayName || 'إشراف سند').slice(0, 120);

    setUpdatingReqId(req.id);
    try {
      await updateDoc(doc(db, 'movingRequests', req.id), {
        status: nextStatus,
        finalPriceEgp: finalPriceVal,
        assignedTeamName: teamVal,
        supervisorNote: noteVal,
        handledByName: handlerName,
        updatedAt: serverTimestamp(),
      });
      triggerHaptic('success');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `movingRequests/${req.id}`);
    } finally {
      setUpdatingReqId(null);
    }
  }

  return (
    <div className="max-w-[1280px] mx-auto px-3 sm:px-6 lg:px-8 py-5 sm:py-8 space-y-8">
      {/* Top Breadcrumb & Back Action */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBackToStore}
          className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-600 hover:text-[#13202C] transition-colors cursor-pointer"
        >
          <ArrowRight className="w-4 h-4" />
          <span>{isEn ? 'Back to Sanad Store' : 'العودة إلى متجر سند'}</span>
        </button>

        <div className="text-xs text-slate-500 flex items-center gap-2">
          <span>{isEn ? 'Matrouh & Intercity' : 'داخل مطروح وبين المحافظات'}</span>
          <span aria-hidden="true">·</span>
          <span>{isEn ? 'Closed Box Trucks · Carpenters · Winch' : 'سيارات مغلقة · نجارون · ونش رفع'}</span>
        </div>
      </div>

      {/* Editorial 16:9 Split Hero Banner */}
      <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-6 p-6 sm:p-8 lg:p-10 flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <div className="text-xs font-semibold text-[#C86D24]">
                <span>{isEn ? 'Sanad Moving & Assembly' : 'خدمة سند نقل عفش وفك وتركيب'}</span>
                <span aria-hidden="true" className="mx-1.5 text-slate-300">·</span>
                <span className="text-slate-500">
                  {isEn ? 'Cash or 3-Month Salary Installment' : 'كاش أو تقسيط 3 شهور من المرتب للموظفين'}
                </span>
              </div>

              <h1 className="font-display text-2xl sm:text-3xl lg:text-4xl font-extrabold text-[#13202C] leading-tight text-balance">
                {isEn
                  ? 'Safe Furniture Moving, Packing & Precision Reassembly'
                  : 'انقل عفشك بأمان تام مع نجارين محترفين وونش رفع وسيارات مغلقة'}
              </h1>

              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                {isEn
                  ? 'Whether moving a full apartment, relocating employee staff housing, or needing master carpenters to disassemble and reassemble bedrooms and kitchens — book with transparent pricing and verified teams.'
                  : 'سواء بتنقل شقة كاملة، أو بتنقل سكن موظفين، أو محتاج نجارين لفك وتركيب غرف النوم والمطابخ بدون خدش — احجز موعدك الآن بتسعير شفاف وطواقم معتمدة تحت إشراف سند.'}
              </p>
            </div>

            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('book');
                    bookingFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-sm font-bold transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Truck className="w-4 h-4" />
                  <span>{isEn ? 'Book Moving / Assembly' : 'احجز نقل عفش أو فك وتركيب'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('partners')}
                  className="inline-flex items-center gap-2 px-4 py-3 rounded-xl border border-slate-200 hover:border-[#13202C] text-[#13202C] text-sm font-bold transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Users className="w-4 h-4" />
                  <span>{isEn ? 'Join as Moving Partner' : 'انضم كشركة نقل أو طاقم نجارين'}</span>
                </button>
              </div>

              {/* Clean Unboxed Key Facts Strip */}
              <div className="pt-4 border-t border-slate-100 grid grid-cols-3 gap-3 text-xs">
                <div>
                  <div className="font-mono-nums text-base sm:text-lg font-extrabold text-[#13202C]">
                    {approvedProviders.length > 0 ? approvedProviders.length : '24/7'}
                  </div>
                  <div className="text-slate-500">
                    {approvedProviders.length > 0
                      ? isEn
                        ? 'Approved crews'
                        : 'فريق نقل معتمد'
                      : isEn
                        ? 'Scheduled booking'
                        : 'حجز مواعيد يومياً'}
                  </div>
                </div>
                <div>
                  <div className="font-mono-nums text-base sm:text-lg font-extrabold text-[#13202C]">
                    100%
                  </div>
                  <div className="text-slate-500">
                    {isEn ? 'Protected & wrapped' : 'حماية وتغليف كامل'}
                  </div>
                </div>
                <div>
                  <div className="font-mono-nums text-base sm:text-lg font-extrabold text-[#13202C]">
                    3x
                  </div>
                  <div className="text-slate-500">
                    {isEn ? 'Salary installments' : 'تقسيط من المرتب'}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 relative min-h-[240px] sm:min-h-[320px] bg-[#13202C]">
            {!heroImgBroken ? (
              <img
                src={MOVING_VISUALS.hero}
                alt={isEn ? 'Sanad Furniture Moving Crew and Closed Box Truck' : 'طاقم سند نقل عفش وسيارة مغلقة مجهزة'}
                referrerPolicy="no-referrer"
                onError={() => setHeroImgBroken(true)}
                className="w-full h-full object-cover object-center"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-[#13202C] via-slate-800 to-[#C86D24]/80 flex flex-col items-center justify-center gap-3 p-8 text-white">
                <Truck className="w-12 h-12 text-amber-300" />
                <span className="font-display text-xl font-extrabold">
                  {isEn ? 'Sanad Moving & Assembly' : 'سند نقل عفش وفك وتركيب'}
                </span>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Primary Workspace Navigation Tabs */}
      <div
        role="tablist"
        aria-label={isEn ? 'Sanad Moving Sections' : 'أقسام خدمة نقل العفش'}
        className="flex items-center gap-1.5 p-1.5 bg-slate-100 rounded-xl overflow-x-auto"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'book'}
          onClick={() => setActiveTab('book')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
            activeTab === 'book'
              ? 'bg-white text-[#13202C] shadow-xs'
              : 'text-slate-600 hover:text-[#13202C]'
          }`}
        >
          <Truck className="w-4 h-4 text-[#C86D24]" />
          <span>{isEn ? 'Book a Move' : 'حجز نقل وفك وتركيب'}</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'my_requests'}
          onClick={() => setActiveTab('my_requests')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
            activeTab === 'my_requests'
              ? 'bg-white text-[#13202C] shadow-xs'
              : 'text-slate-600 hover:text-[#13202C]'
          }`}
        >
          <ClipboardList className="w-4 h-4 text-[#C86D24]" />
          <span>{isEn ? 'My Moving Requests' : 'طلباتي ومتابعة النقلة'}</span>
          {myRequests.length > 0 && (
            <span className="font-mono-nums text-xs text-[#C86D24]">({myRequests.length})</span>
          )}
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'partners'}
          onClick={() => setActiveTab('partners')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
            activeTab === 'partners'
              ? 'bg-white text-[#13202C] shadow-xs'
              : 'text-slate-600 hover:text-[#13202C]'
          }`}
        >
          <Hammer className="w-4 h-4 text-[#C86D24]" />
          <span>{isEn ? 'Partner Crews & Winches' : 'بوابة شركات النقل والنجارين'}</span>
          {isSupervisor && pendingProvidersCount > 0 && (
            <span className="font-mono-nums text-xs text-rose-600">({pendingProvidersCount})</span>
          )}
        </button>

        {isSupervisor && (
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'supervisor'}
            onClick={() => setActiveTab('supervisor')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              activeTab === 'supervisor'
                ? 'bg-[#13202C] text-white shadow-xs'
                : 'text-slate-600 hover:text-[#13202C]'
            }`}
          >
            <ShieldCheck className="w-4 h-4 text-amber-400" />
            <span>{isEn ? 'Supervisor Dispatch' : 'إدارة وتسعير الطلبات'}</span>
            {pendingSupOrdersCount > 0 && (
              <span className="font-mono-nums text-xs text-amber-400">
                ({pendingSupOrdersCount})
              </span>
            )}
          </button>
        )}
      </div>

      {/* TAB 1: BOOKING & SPOTLIGHT PACKAGES */}
      {activeTab === 'book' && (
        <div className="space-y-8">
          {/* Two 4:3 Spotlight Service Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {MOVING_SPOTLIGHT_CARDS.map((card) => (
              <article
                key={card.id}
                className="bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col justify-between"
              >
                <div className="aspect-[4/3] w-full bg-slate-100 overflow-hidden">
                  {!brokenCardImgs[card.id] ? (
                    <img
                      src={card.image}
                      alt={isEn ? card.titleEn : card.titleAr}
                      referrerPolicy="no-referrer"
                      onError={() => setBrokenCardImgs((p) => ({ ...p, [card.id]: true }))}
                      className="w-full h-full object-cover object-center"
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-slate-800 to-slate-900 flex items-center justify-center text-white">
                      <Package className="w-10 h-10 text-amber-300" />
                    </div>
                  )}
                </div>
                <div className="p-5 sm:p-6 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-slate-500">
                      {isEn ? card.kickerEn : card.kickerAr}
                    </div>
                    <h2 className="font-display text-lg font-extrabold text-[#13202C]">
                      {isEn ? card.titleEn : card.titleAr}
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                      {isEn ? card.descEn : card.descAr}
                    </p>
                  </div>
                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                    <div className="text-xs text-slate-500">
                      <span>{isEn ? 'Starts from ' : 'يبدأ تقديرياً من '}</span>
                      <span className="font-mono-nums text-base font-extrabold text-[#13202C]">
                        {card.startingPriceEgp.toLocaleString('en-US')} {isEn ? 'EGP' : 'ج.م'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => applySpotlightPreset(card)}
                      className="px-4 py-2 rounded-xl bg-[#13202C] hover:bg-slate-800 text-white text-xs font-bold whitespace-nowrap cursor-pointer"
                    >
                      {isEn ? 'Select Package' : 'اختيار هذه الباقة'}
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>

          {/* Interactive Booking Form & Live Quote Summary */}
          <div ref={bookingFormRef} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <form
              onSubmit={handleSubmitBooking}
              className="lg:col-span-8 bg-white border border-slate-200 rounded-2xl p-5 sm:p-7 space-y-6"
            >
              <div className="space-y-1 pb-4 border-b border-slate-100">
                <h2 className="font-display text-xl font-extrabold text-[#13202C]">
                  {isEn ? 'Configure Your Moving & Assembly Request' : 'تفاصيل طلب نقل العفش أو الفك والتركيب'}
                </h2>
                <p className="text-xs sm:text-sm text-slate-500">
                  {isEn
                    ? 'Fill in your rooms, floors, and options to get an immediate estimate — our team confirms the exact final quote before dispatch.'
                    : 'حدد نوع الخدمة وعدد الغرف والأدوار والخدمات المطلوبة لحساب التقدير المبدئي فوراً، ويقوم مشرف سند بتأكيد السعر النهائي قبل التحرك.'}
                </p>
              </div>

              {formError && (
                <div className="rounded-xl px-4 py-3 bg-rose-50 border border-rose-200 text-rose-900 text-xs sm:text-sm font-semibold">
                  {formError}
                </div>
              )}
              {formSuccess && (
                <div className="rounded-xl px-4 py-3 bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs sm:text-sm font-semibold">
                  {formSuccess}
                </div>
              )}

              {/* 1. Service Type */}
              <div className="space-y-2.5">
                <label className="block text-xs font-extrabold text-[#13202C]">
                  {isEn ? '1. Service Type' : '1. نوع الخدمة المطلوبة'}
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {SERVICE_OPTIONS.map((st) => {
                    const selected = serviceType === st;
                    return (
                      <button
                        key={st}
                        type="button"
                        onClick={() => handleServiceTypeChange(st)}
                        className={`px-3.5 py-3 rounded-xl border text-start text-xs font-bold transition-colors cursor-pointer ${
                          selected
                            ? 'bg-[#13202C] text-white border-[#13202C]'
                            : 'bg-white text-[#13202C] border-slate-200 hover:border-[#C86D24]'
                        }`}
                      >
                        {isEn ? MOVING_SERVICE_LABELS[st].en : MOVING_SERVICE_LABELS[st].ar}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2. Vehicle Size & Rooms Stepper */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                <div className="md:col-span-8 space-y-2">
                  <label className="block text-xs font-extrabold text-[#13202C]">
                    {isEn ? '2. Truck / Crew Size' : '2. حجم السيارة أو الطاقم'}
                  </label>
                  <select
                    value={isCarpentryOnly ? 'carpentry_only' : vehicleSize}
                    disabled={serviceType === 'disassembly_assembly'}
                    onChange={(e) => setVehicleSize(e.target.value as MovingVehicleSize)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-[#13202C] focus:outline-none focus:border-[#C86D24] disabled:bg-slate-50"
                  >
                    {VEHICLE_OPTIONS.map((v) => (
                      <option key={v} value={v}>
                        {isEn ? MOVING_VEHICLE_LABELS[v].en : MOVING_VEHICLE_LABELS[v].ar}
                      </option>
                    ))}
                  </select>
                  <p className="text-[11px] text-slate-500">
                    {MOVING_VEHICLE_LABELS[isCarpentryOnly ? 'carpentry_only' : vehicleSize].descAr}
                  </p>
                </div>

                <div className="md:col-span-4 space-y-2">
                  <label className="block text-xs font-extrabold text-[#13202C]">
                    {isEn ? 'Rooms / Major Pieces' : 'عدد الغرف / الوحدات'}
                  </label>
                  <div className="flex items-center justify-between border border-slate-200 rounded-xl px-2 py-1.5 bg-white">
                    <button
                      type="button"
                      onClick={() => setRoomsCount((c) => Math.max(1, c - 1))}
                      aria-label={isEn ? 'Decrease rooms' : 'تقليل عدد الغرف'}
                      className="w-8 h-8 rounded-lg hover:bg-slate-100 flex items-center justify-center text-[#13202C] cursor-pointer"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="font-mono-nums text-base font-extrabold text-[#13202C]">
                      {roomsCount}
                    </span>
                    <button
                      type="button"
                      onClick={() => setRoomsCount((c) => Math.min(15, c + 1))}
                      aria-label={isEn ? 'Increase rooms' : 'زيادة عدد الغرف'}
                      className="w-8 h-8 rounded-lg hover:bg-slate-100 flex items-center justify-center text-[#13202C] cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>

              {/* 3. Add-on Options */}
              <div className="space-y-2.5">
                <label className="block text-xs font-extrabold text-[#13202C]">
                  {isEn ? '3. Disassembly, Packing & Technical Add-ons' : '3. خدمات الفك والتركيب والتغليف والونش'}
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <label className="flex items-center gap-3 p-3 rounded-xl border border-slate-200 hover:border-[#C86D24] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={needDisassembly || serviceType === 'disassembly_assembly'}
                      disabled={serviceType === 'disassembly_assembly'}
                      onChange={(e) => setNeedDisassembly(e.target.checked)}
                      className="w-4 h-4 accent-[#C86D24]"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#13202C]">
                        {isEn ? 'Furniture Disassembly & Assembly' : 'نجار فك وتركيب غرف ومطابخ'}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {isEn ? 'Wardrobes, beds, dining & cabinets' : 'فك وترقيم وتركيب الغرف والستائر'}
                      </div>
                    </div>
                  </label>

                  <label className="flex items-center gap-3 p-3 rounded-xl border border-slate-200 hover:border-[#C86D24] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={needPacking || serviceType === 'packing_move'}
                      disabled={serviceType === 'packing_move'}
                      onChange={(e) => setNeedPacking(e.target.checked)}
                      className="w-4 h-4 accent-[#C86D24]"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#13202C]">
                        {isEn ? 'Full Bubble Wrap & Cartons' : 'تغليف شامل بابلز واسترتش وكراتين'}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {isEn ? 'Protection for glass, screens & appliances' : 'حماية الزجاج والشاشات والأجهزة والخشب'}
                      </div>
                    </div>
                  </label>

                  <label
                    className={`flex items-center gap-3 p-3 rounded-xl border border-slate-200 ${
                      isCarpentryOnly ? 'opacity-50' : 'hover:border-[#C86D24] cursor-pointer'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={!isCarpentryOnly && needWinch}
                      disabled={isCarpentryOnly}
                      onChange={(e) => setNeedWinch(e.target.checked)}
                      className="w-4 h-4 accent-[#C86D24]"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#13202C]">
                        {isEn ? 'Hydraulic Exterior Lift Winch' : 'ونش رفع أثاث هيدروليك'}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {isEn ? 'Ideal for high floors or narrow stairs' : 'للأدوار المرتفعة والسلالم الضيقة'}
                      </div>
                    </div>
                  </label>

                  <label className="flex items-center gap-3 p-3 rounded-xl border border-slate-200 hover:border-[#C86D24] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={needAcTech}
                      onChange={(e) => setNeedAcTech(e.target.checked)}
                      className="w-4 h-4 accent-[#C86D24]"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#13202C] inline-flex items-center gap-1.5">
                        <Wind className="w-3.5 h-3.5 text-[#C86D24]" />
                        <span>{isEn ? 'A/C & Appliances Technician' : 'فني فك وتركيب تكييف وسخان'}</span>
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {isEn ? 'Safe gas lock & wall remounting' : 'حبس فريون وفك وتركيب التكييفات'}
                      </div>
                    </div>
                  </label>
                </div>
              </div>

              {/* 4. Origin & Destination Addresses + Floors */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-extrabold text-[#13202C]">
                      {isCarpentryOnly
                        ? isEn
                          ? 'Service Address *'
                          : 'عنوان الشقة / المكان *'
                        : isEn
                          ? 'Pickup Address (From) *'
                          : 'عنوان التحميل (من) *'}
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={350}
                      value={fromAddress}
                      onChange={(e) => setFromAddress(e.target.value)}
                      placeholder={
                        isEn
                          ? 'District, street, building...'
                          : 'مثال: علم الروم، شارع الإذاعة، عمارة 12'
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-[#13202C] focus:outline-none focus:border-[#C86D24]"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
                      <span>{isEn ? 'Floor:' : 'الدور:'}</span>
                      <input
                        type="number"
                        min={0}
                        max={30}
                        value={fromFloor}
                        onChange={(e) => setFromFloor(Math.max(0, Math.min(30, Number(e.target.value) || 0)))}
                        className="w-16 px-2.5 py-1.5 rounded-lg border border-slate-200 font-mono-nums text-center text-xs font-bold text-[#13202C]"
                      />
                    </div>
                    <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={fromHasElevator}
                        onChange={(e) => setFromHasElevator(e.target.checked)}
                        className="w-4 h-4 accent-[#C86D24]"
                      />
                      <span>{isEn ? 'Has Elevator' : 'يوجد أسانسير'}</span>
                    </label>
                  </div>
                </div>

                {!isCarpentryOnly && (
                  <div className="space-y-3">
                    <div className="space-y-1.5">
                      <label className="block text-xs font-extrabold text-[#13202C]">
                        {isEn ? 'Destination Address (To) *' : 'عنوان التوصيل (إلى) *'}
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={350}
                        value={toAddress}
                        onChange={(e) => setToAddress(e.target.value)}
                        placeholder={
                          isEn
                            ? 'New apartment / city address...'
                            : 'مثال: الكورنيش أو سكن الموظفين أو الإسكندرية'
                        }
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-[#13202C] focus:outline-none focus:border-[#C86D24]"
                      />
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
                        <span>{isEn ? 'Floor:' : 'الدور:'}</span>
                        <input
                          type="number"
                          min={0}
                          max={30}
                          value={toFloor}
                          onChange={(e) => setToFloor(Math.max(0, Math.min(30, Number(e.target.value) || 0)))}
                          className="w-16 px-2.5 py-1.5 rounded-lg border border-slate-200 font-mono-nums text-center text-xs font-bold text-[#13202C]"
                        />
                      </div>
                      <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={toHasElevator}
                          onChange={(e) => setToHasElevator(e.target.checked)}
                          className="w-4 h-4 accent-[#C86D24]"
                        />
                        <span>{isEn ? 'Has Elevator' : 'يوجد أسانسير'}</span>
                      </label>
                    </div>
                  </div>
                )}
              </div>

              {/* 5. Preferred Partner Team (if approved partners exist) */}
              {approvedProviders.length > 0 && (
                <div className="space-y-1.5">
                  <label className="block text-xs font-extrabold text-[#13202C]">
                    {isEn ? 'Preferred Partner Team (Optional)' : 'اختيار شركة نقل أو طاقم مفضل (اختياري)'}
                  </label>
                  <select
                    value={preferredProviderId}
                    onChange={(e) => setPreferredProviderId(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-[#13202C] focus:outline-none focus:border-[#C86D24]"
                  >
                    <option value="">
                      {isEn
                        ? 'Assign best available team via Sanad'
                        : 'ترشيح أفضل فريق متاح عبر إشراف سند'}
                    </option>
                    {approvedProviders.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.companyName} —{' '}
                        {isEn
                          ? MOVING_PROVIDER_SPECIALTY_LABELS[p.specialty].en
                          : MOVING_PROVIDER_SPECIALTY_LABELS[p.specialty].ar}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* 6. Date, Slot, Customer Info & Payment */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
                <div className="space-y-1.5">
                  <label className="block text-xs font-extrabold text-[#13202C]">
                    {isEn ? 'Preferred Date *' : 'التاريخ المطلوب *'}
                  </label>
                  <input
                    type="date"
                    required
                    min={getTodayIso()}
                    value={moveDate}
                    onChange={(e) => setMoveDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-mono-nums text-[#13202C] focus:outline-none focus:border-[#C86D24]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-extrabold text-[#13202C]">
                    {isEn ? 'Arrival Window *' : 'الفترة الزمنية المناسبة *'}
                  </label>
                  <select
                    value={moveSlot}
                    onChange={(e) => setMoveSlot(e.target.value as OccasionDeliverySlot)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-[#13202C] focus:outline-none focus:border-[#C86D24]"
                  >
                    {SLOT_OPTIONS.map((sl) => (
                      <option key={sl} value={sl}>
                        {isEn ? OCCASION_DELIVERY_SLOT_LABELS[sl].en : OCCASION_DELIVERY_SLOT_LABELS[sl].ar}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-extrabold text-[#13202C]">
                    {isEn ? 'Customer Name *' : 'اسم العميل *'}
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={120}
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-[#13202C] focus:outline-none focus:border-[#C86D24]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-extrabold text-[#13202C]">
                    {isEn ? 'Phone Number *' : 'رقم الموبايل *'}
                  </label>
                  <input
                    type="tel"
                    required
                    maxLength={25}
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="01xxxxxxxxx"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-mono-nums text-[#13202C] focus:outline-none focus:border-[#C86D24]"
                  />
                </div>
              </div>

              {/* Payment Method */}
              <ServicePaymentSelector
                paymentMethod={paymentMethod}
                onChangePaymentMethod={setPaymentMethod}
                transferState={transferDraft}
                onChangeTransferState={setTransferDraft}
                amountEgp={estimatedPriceEgp}
                allowEmployeeCredit={true}
                isVerifiedEmployee={canUseSalaryCredit}
                isEn={isEn}
                label={isEn ? 'Payment Method' : 'طريقة السداد'}
              />

              {/* Notes */}
              <div className="space-y-1.5">
                <label className="block text-xs font-extrabold text-[#13202C]">
                  {isEn ? 'Inventory Notes (Optional)' : 'تفاصيل إضافية عن القطع أو الأجهزة (اختياري)'}
                </label>
                <textarea
                  rows={3}
                  maxLength={600}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={
                    isEn
                      ? 'e.g. 1 master bedroom, 1 kitchen cabinet, 2 split A/Cs, large fridge...'
                      : 'مثال: غرفة نوم كبيرة، غرفة أطفال، مطبخ ألوميتال، ثلاجة وديب فريزر وتكييفين...'
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-[#13202C] focus:outline-none focus:border-[#C86D24]"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-[#C86D24] hover:bg-[#AE5D1D] disabled:opacity-50 text-white text-sm font-extrabold transition-colors cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  {submitting
                    ? isEn
                      ? 'Submitting Request...'
                      : 'جاري تسجيل الطلب...'
                    : !userUid || !isVerifiedUser
                      ? isEn
                        ? 'Sign In to Confirm Booking'
                        : 'سجّل الدخول لتأكيد حجز النقل'
                      : isEn
                        ? 'Confirm Moving & Assembly Request'
                        : 'تأكيد طلب نقل العفش والفك والتركيب'}
                </span>
              </button>
            </form>

            {/* Right Sticky Estimate Summary */}
            <aside className="lg:col-span-4 lg:sticky lg:top-20 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
              <div className="space-y-1 pb-3 border-b border-slate-100">
                <div className="text-xs font-semibold text-slate-500">
                  {isEn ? 'Instant Estimate' : 'ملخص التقدير المبدئي'}
                </div>
                <div className="font-mono-nums text-3xl font-extrabold text-[#13202C]">
                  {estimatedPriceEgp.toLocaleString('en-US')}{' '}
                  <span className="text-sm font-bold text-slate-500">{isEn ? 'EGP' : 'ج.م'}</span>
                </div>
                {paymentMethod === 'installment3' && (
                  <div className="text-xs font-bold text-[#C86D24] font-mono-nums">
                    {isEn
                      ? `≈ ${Math.round(estimatedPriceEgp / 3).toLocaleString('en-US')} EGP / month for 3 months`
                      : `≈ ${Math.round(estimatedPriceEgp / 3).toLocaleString('en-US')} ج.م شهرياً لمدة 3 شهور`}
                  </div>
                )}
              </div>

              <dl className="space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-slate-500">{isEn ? 'Service' : 'الخدمة'}</dt>
                  <dd className="font-bold text-[#13202C] text-end">
                    {isEn
                      ? MOVING_SERVICE_LABELS[serviceType].en
                      : MOVING_SERVICE_LABELS[serviceType].shortAr}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-slate-500">{isEn ? 'Truck / Crew' : 'السيارة / الطاقم'}</dt>
                  <dd className="font-bold text-[#13202C] text-end">
                    {isEn
                      ? MOVING_VEHICLE_LABELS[isCarpentryOnly ? 'carpentry_only' : vehicleSize].en
                      : MOVING_VEHICLE_LABELS[isCarpentryOnly ? 'carpentry_only' : vehicleSize].ar}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-slate-500">{isEn ? 'Rooms / Units' : 'عدد الغرف'}</dt>
                  <dd className="font-mono-nums font-bold text-[#13202C]">{roomsCount}</dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-slate-500">{isEn ? 'Included' : 'الخدمات المضافة'}</dt>
                  <dd className="font-bold text-[#13202C] text-end">
                    {[
                      needDisassembly || serviceType === 'disassembly_assembly'
                        ? isEn
                          ? 'Carpentry'
                          : 'فك وتركيب'
                        : null,
                      needPacking || serviceType === 'packing_move'
                        ? isEn
                          ? 'Packing'
                          : 'تغليف'
                        : null,
                      !isCarpentryOnly && needWinch ? (isEn ? 'Winch' : 'ونش رفع') : null,
                      needAcTech ? (isEn ? 'A/C Tech' : 'فني تكييف') : null,
                    ]
                      .filter(Boolean)
                      .join(' · ') || (isEn ? 'Loading & transport' : 'تحميل ونقل')}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-slate-500">{isEn ? 'Date' : 'الموعد'}</dt>
                  <dd className="font-mono-nums font-bold text-[#13202C]">{moveDate}</dd>
                </div>
              </dl>

              <div className="pt-4 border-t border-slate-100 text-xs text-slate-500 leading-relaxed">
                {isEn
                  ? 'No hidden fees: Sanad supervision reviews your floor & inventory details and sends the exact final price for your confirmation before dispatch.'
                  : 'بدون أي رسوم مفاجئة: يراجع مشرف سند تفاصيل الأدوار والعفش ويرسل لك السعر النهائي للموافقة عليه داخل التطبيق قبل تحرك السيارة.'}
              </div>
            </aside>
          </div>
        </div>
      )}

      {/* TAB 2: MY REQUESTS & 5-STAGE TRACKING */}
      {activeTab === 'my_requests' && (
        <div className="space-y-4">
          {!userUid || !isVerifiedUser ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-3">
              <Truck className="w-9 h-9 text-[#C86D24] mx-auto" />
              <h3 className="font-display text-lg font-extrabold text-[#13202C]">
                {isEn ? 'Sign in to track your moving requests' : 'سجّل الدخول لمتابعة طلبات نقل العفش'}
              </h3>
              <button
                type="button"
                onClick={onRequestAuth}
                className="px-5 py-2.5 rounded-xl bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-sm font-bold cursor-pointer"
              >
                {isEn ? 'Sign In' : 'تسجيل الدخول'}
              </button>
            </div>
          ) : myRequests.length === 0 ? (
            <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-8 text-center space-y-3">
              <ClipboardList className="w-9 h-9 text-slate-400 mx-auto" />
              <p className="text-sm font-bold text-[#13202C]">
                {isEn ? 'You have no moving bookings yet.' : 'لا توجد لديك طلبات نقل عفش حتى الآن.'}
              </p>
              <button
                type="button"
                onClick={() => setActiveTab('book')}
                className="px-4 py-2 rounded-xl bg-[#13202C] text-white text-xs font-bold cursor-pointer"
              >
                {isEn ? 'Book Your First Move' : 'احجز أول طلب نقل عفش'}
              </button>
            </div>
          ) : (
            myRequests.map((req) => {
              const statusMeta = MOVING_STATUS_META[req.status];
              const stageIdx = PROGRESS_STAGES.indexOf(req.status);
              const draftRating = ratingDrafts[req.id] || { stars: req.customerRating || 5, note: '' };
              const busy = updatingReqId === req.id;

              return (
                <article
                  key={req.id}
                  className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-100">
                    <div>
                      <div className="text-xs text-slate-500 flex flex-wrap items-center gap-1.5">
                        <span className="font-mono-nums font-extrabold text-[#13202C]">
                          {req.requestNumber}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {isEn
                            ? MOVING_SERVICE_LABELS[req.serviceType].en
                            : MOVING_SERVICE_LABELS[req.serviceType].ar}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-nums">{req.moveDate}</span>
                      </div>
                      <div className={`text-xs sm:text-sm font-extrabold mt-1 ${statusMeta.textClass}`}>
                        {isEn ? statusMeta.labelEn : statusMeta.labelAr}
                      </div>
                    </div>

                    <div className="text-end">
                      <div className="text-[11px] text-slate-500">
                        {req.finalPriceEgp > 0
                          ? isEn
                            ? 'Confirmed Final Price'
                            : 'السعر النهائي المعتمد'
                          : isEn
                            ? 'Estimated Price'
                            : 'التقدير المبدئي'}
                      </div>
                      <div className="font-mono-nums text-lg font-extrabold text-[#13202C]">
                        {(req.finalPriceEgp > 0 ? req.finalPriceEgp : req.estimatedPriceEgp).toLocaleString(
                          'en-US'
                        )}{' '}
                        {isEn ? 'EGP' : 'ج.م'}
                      </div>
                    </div>
                  </div>

                  <ServicePaymentStatusBadge
                    serviceType="moving"
                    requestId={req.id}
                    requestNumber={req.requestNumber}
                    paymentMethod={req.paymentMethod}
                    amountEgp={req.finalPriceEgp > 0 ? req.finalPriceEgp : req.estimatedPriceEgp}
                    customerId={req.customerId}
                    customerName={req.customerName}
                    customerPhone={req.customerPhone}
                    customerEmail={userProfile?.email || ''}
                    customerAddress={req.fromAddress}
                    isEn={isEn}
                  />

                  {/* 5-Stage Progress Bar */}
                  {req.status !== 'cancelled' && (
                    <div className="grid grid-cols-5 gap-1.5">
                      {PROGRESS_STAGES.map((st, idx) => {
                        const done = stageIdx >= idx;
                        return (
                          <div key={st} className="space-y-1">
                            <div
                              className={`h-1.5 rounded-full ${
                                done ? 'bg-[#C86D24]' : 'bg-slate-200'
                              }`}
                            />
                            <div
                              className={`text-[10px] sm:text-[11px] truncate ${
                                done ? 'font-bold text-[#13202C]' : 'text-slate-400'
                              }`}
                            >
                              {idx === 0
                                ? isEn
                                  ? 'Review'
                                  : 'مراجعة'
                                : idx === 1
                                  ? isEn
                                    ? 'Quoted'
                                    : 'تسعير'
                                  : idx === 2
                                    ? isEn
                                      ? 'Confirmed'
                                      : 'مؤكد'
                                    : idx === 3
                                      ? isEn
                                        ? 'Moving'
                                        : 'جاري النقل'
                                      : isEn
                                        ? 'Completed'
                                        : 'تم التسليم'}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Route & Specifications */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-600">
                    <div className="space-y-1">
                      <div className="font-bold text-[#13202C] inline-flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-[#C86D24]" />
                        <span>{isEn ? 'From:' : 'من:'}</span>
                      </div>
                      <p>
                        {req.fromAddress} ·{' '}
                        {isEn ? `Floor ${req.fromFloor}` : `الدور ${req.fromFloor}`} ·{' '}
                        {req.fromHasElevator
                          ? isEn
                            ? 'Elevator'
                            : 'يوجد أسانسير'
                          : isEn
                            ? 'No elevator'
                            : 'بدون أسانسير'}
                      </p>
                    </div>
                    <div className="space-y-1">
                      <div className="font-bold text-[#13202C] inline-flex items-center gap-1.5">
                        <Building2 className="w-3.5 h-3.5 text-[#C86D24]" />
                        <span>{isEn ? 'To:' : 'إلى:'}</span>
                      </div>
                      <p>
                        {req.toAddress} · {isEn ? `Floor ${req.toFloor}` : `الدور ${req.toFloor}`} ·{' '}
                        {req.toHasElevator
                          ? isEn
                            ? 'Elevator'
                            : 'يوجد أسانسير'
                          : isEn
                            ? 'No elevator'
                            : 'بدون أسانسير'}
                      </p>
                    </div>
                  </div>

                  {req.assignedTeamName && (
                    <div className="text-xs text-slate-700 font-semibold">
                      {isEn ? 'Assigned Team: ' : 'الفريق المخصص: '}
                      <span className="text-[#13202C] font-extrabold">{req.assignedTeamName}</span>
                    </div>
                  )}
                  {req.supervisorNote && (
                    <div className="rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5 text-xs text-slate-700">
                      <span className="font-bold text-[#13202C]">
                        {isEn ? 'Coordinator Note: ' : 'ملاحظة مشرف سند: '}
                      </span>
                      {req.supervisorNote}
                    </div>
                  )}

                  {/* Customer Action Buttons */}
                  <div className="flex flex-wrap items-center gap-2.5 pt-2">
                    {req.status === 'quoted' && req.finalPriceEgp > 0 && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleApproveQuote(req)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>
                          {isEn ? 'Approve Quote & Confirm Move' : 'الموافقة على السعر وتأكيد الحجز'}
                        </span>
                      </button>
                    )}

                    {(req.status === 'pending_review' || req.status === 'quoted') && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleCancelRequest(req)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-200 text-rose-700 hover:bg-rose-50 disabled:opacity-50 text-xs font-bold cursor-pointer"
                      >
                        <XCircle className="w-4 h-4" />
                        <span>{isEn ? 'Cancel Request' : 'إلغاء الطلب'}</span>
                      </button>
                    )}
                  </div>

                  {/* Rating after completion */}
                  {req.status === 'completed' && (
                    <div className="pt-3 border-t border-slate-100 space-y-2.5">
                      {req.customerRating > 0 ? (
                        <div className="flex items-center gap-2 text-xs font-bold text-emerald-800">
                          <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                          <span className="font-mono-nums">{req.customerRating}/5</span>
                          {req.customerRatingNote && (
                            <span className="font-normal text-slate-600">
                              · {req.customerRatingNote}
                            </span>
                          )}
                        </div>
                      ) : (
                        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                          <div className="flex items-center gap-1">
                            {[1, 2, 3, 4, 5].map((st) => (
                              <button
                                key={st}
                                type="button"
                                onClick={() =>
                                  setRatingDrafts((prev) => ({
                                    ...prev,
                                    [req.id]: { stars: st, note: draftRating.note },
                                  }))
                                }
                                className="p-1 cursor-pointer"
                                aria-label={`${st} stars`}
                              >
                                <Star
                                  className={`w-5 h-5 ${
                                    st <= draftRating.stars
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
                            value={draftRating.note}
                            onChange={(e) =>
                              setRatingDrafts((prev) => ({
                                ...prev,
                                [req.id]: { stars: draftRating.stars, note: e.target.value },
                              }))
                            }
                            placeholder={
                              isEn ? 'Write a short review of the crew...' : 'اكتب تقييمك لطاقم النقل والنجارين...'
                            }
                            className="flex-1 px-3 py-1.5 rounded-lg border border-slate-200 text-xs text-[#13202C]"
                          />
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleSubmitRating(req)}
                            className="px-4 py-1.5 rounded-lg bg-[#13202C] text-white text-xs font-bold whitespace-nowrap cursor-pointer"
                          >
                            {isEn ? 'Submit Rating' : 'إرسال التقييم'}
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>
      )}

      {/* TAB 3: PARTNER CREWS & WINCHES PORTAL */}
      {activeTab === 'partners' && (
        <MovingProviderPortalPanel
          userUid={userUid}
          isVerifiedUser={isVerifiedUser}
          isSupervisor={isSupervisor}
          userDisplayName={userDisplayName}
          userProfile={userProfile}
          providers={allProviders}
          myProviders={myProviders}
          onRequestAuth={onRequestAuth}
        />
      )}

      {/* TAB 4: SUPERVISOR DISPATCH & PRICING CONSOLE */}
      {activeTab === 'supervisor' && isSupervisor && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-extrabold text-[#13202C]">
                {isEn ? 'Supervisor Moving Dispatch Console' : 'لوحة إشراف وتسعير طلبات نقل العفش'}
              </h2>
              <p className="text-xs text-slate-500">
                {isEn
                  ? `${allRequests.length} total requests · ${pendingSupOrdersCount} awaiting quote or confirmation`
                  : `${allRequests.length} إجمالي الطلبات · ${pendingSupOrdersCount} بانتظار التسعير أو التأكيد`}
              </p>
            </div>
          </div>

          {allRequests.length === 0 ? (
            <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-8 text-center text-sm text-slate-500">
              {isEn ? 'No moving requests received yet.' : 'لا توجد طلبات نقل عفش حتى الآن.'}
            </div>
          ) : (
            allRequests.map((req) => {
              const draft = supDrafts[req.id] || {
                finalPrice: String(req.finalPriceEgp || req.estimatedPriceEgp),
                teamName: req.assignedTeamName || req.preferredProviderName || '',
                note: req.supervisorNote || '',
              };
              const busy = updatingReqId === req.id;
              const statusMeta = MOVING_STATUS_META[req.status];

              return (
                <div
                  key={req.id}
                  className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-100">
                    <div className="space-y-1">
                      <div className="text-xs text-slate-500 flex flex-wrap items-center gap-1.5">
                        <span className="font-mono-nums font-extrabold text-[#13202C]">
                          {req.requestNumber}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className={`font-bold ${statusMeta.textClass}`}>
                          {isEn ? statusMeta.labelEn : statusMeta.labelAr}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {req.paymentMethod === 'cod'
                            ? 'كاش'
                            : req.paymentMethod === 'salary'
                              ? `مرتب (${req.companyName})`
                              : `تقسيط 3 شهور (${req.companyName})`}
                        </span>
                      </div>
                      <div className="text-sm font-extrabold text-[#13202C] flex flex-wrap items-center gap-2">
                        <span>{req.customerName}</span>
                        <span aria-hidden="true" className="text-slate-300">·</span>
                        <span className="font-mono-nums text-xs text-slate-600 inline-flex items-center gap-1">
                          <Phone className="w-3.5 h-3.5" />
                          {req.customerPhone}
                        </span>
                      </div>
                      <div className="text-xs text-slate-600 flex flex-wrap items-center gap-2">
                        <CalendarDays className="w-3.5 h-3.5 text-[#C86D24]" />
                        <span className="font-mono-nums">{req.moveDate}</span>
                        <span>· {OCCASION_DELIVERY_SLOT_LABELS[req.moveSlot].ar}</span>
                        <span>· {MOVING_SERVICE_LABELS[req.serviceType].ar}</span>
                        <span>· {req.roomsCount} غرف</span>
                      </div>
                    </div>

                    <div className="text-end text-xs">
                      <div className="text-slate-500">التقدير المبدئي</div>
                      <div className="font-mono-nums text-base font-extrabold text-[#13202C]">
                        {req.estimatedPriceEgp.toLocaleString('en-US')} ج.م
                      </div>
                    </div>
                  </div>

                  <div className="text-xs text-slate-600 space-y-1">
                    <div>
                      <strong>من:</strong> {req.fromAddress} (الدور {req.fromFloor} ·{' '}
                      {req.fromHasElevator ? 'أسانسير' : 'بدون أسانسير'})
                    </div>
                    <div>
                      <strong>إلى:</strong> {req.toAddress} (الدور {req.toFloor} ·{' '}
                      {req.toHasElevator ? 'أسانسير' : 'بدون أسانسير'})
                    </div>
                    <div>
                      <strong>الإضافات:</strong>{' '}
                      {[
                        req.needDisassembly ? 'نجار فك وتركيب' : null,
                        req.needPacking ? 'تغليف شامل' : null,
                        req.needWinch ? 'ونش رفع هيدروليك' : null,
                        req.needAcTech ? 'فني تكييف' : null,
                      ]
                        .filter(Boolean)
                        .join(' · ') || 'نقل وتحميل فقط'}
                    </div>
                    {req.notes && (
                      <div>
                        <strong>ملاحظات العميل:</strong> {req.notes}
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 border-t border-slate-100">
                    <div className="space-y-1">
                      <label className="block text-[11px] font-bold text-slate-600">
                        السعر النهائي (ج.م)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={250000}
                        value={draft.finalPrice}
                        onChange={(e) =>
                          setSupDrafts((prev) => ({
                            ...prev,
                            [req.id]: { ...draft, finalPrice: e.target.value },
                          }))
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono-nums text-xs font-bold text-[#13202C]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-[11px] font-bold text-slate-600">
                        الفريق / الشركة المخصصة
                      </label>
                      <input
                        type="text"
                        maxLength={120}
                        value={draft.teamName}
                        onChange={(e) =>
                          setSupDrafts((prev) => ({
                            ...prev,
                            [req.id]: { ...draft, teamName: e.target.value },
                          }))
                        }
                        placeholder="اسم شركة النقل أو طاقم النجارين"
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-[#13202C]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-[11px] font-bold text-slate-600">
                        ملاحظة للعميل
                      </label>
                      <input
                        type="text"
                        maxLength={500}
                        value={draft.note}
                        onChange={(e) =>
                          setSupDrafts((prev) => ({
                            ...prev,
                            [req.id]: { ...draft, note: e.target.value },
                          }))
                        }
                        placeholder="تفاصيل الموعد أو المعاينة..."
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-[#13202C]"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleSupervisorUpdate(req, 'quoted')}
                      className="px-3.5 py-2 rounded-lg bg-sky-700 hover:bg-sky-800 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
                    >
                      إرسال السعر للعميل
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleSupervisorUpdate(req, 'confirmed')}
                      className="px-3.5 py-2 rounded-lg bg-indigo-700 hover:bg-indigo-800 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
                    >
                      تأكيد الحجز
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleSupervisorUpdate(req, 'in_progress')}
                      className="px-3.5 py-2 rounded-lg bg-[#C86D24] hover:bg-[#AE5D1D] disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
                    >
                      بدء الفك والنقل
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleSupervisorUpdate(req, 'completed')}
                      className="px-3.5 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
                    >
                      تم النقل والتركيب
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleSupervisorUpdate(req, 'cancelled')}
                      className="px-3 py-2 rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50 disabled:opacity-50 text-xs font-bold ms-auto cursor-pointer"
                    >
                      إلغاء
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
