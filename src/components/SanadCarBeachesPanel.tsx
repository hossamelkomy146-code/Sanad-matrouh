import React, { useEffect, useMemo, useState } from 'react';
import {
  addDoc,
  collection,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  AlertCircle,
  Calendar,
  Car,
  CarFront,
  CheckCircle2,
  Clock,
  Loader2,
  MapPin,
  MessageCircle,
  Phone,
  Radio,
  Search,
  Send,
  Share2,
  ShieldCheck,
  Sparkles,
  Sun,
  Truck,
  Users,
  Waves,
  XCircle,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  canCustomerCancelIntercityFree,
  CAR_INTERCITY_STATUS_META,
  CarIntercityRequest,
  CarIntercityTripType,
  MATROUH_BEACH_DESTINATIONS,
  PaymentMethod,
  SANAD_BEACH_VEHICLE_META,
  SanadBeachVehicleType,
  UserProfile,
} from '../types';
import { formatEGP } from '../utils/pricing';
import { buildWhatsAppUrl } from '../utils/whatsappMessages';
import { playAdminAlertChime } from '../utils/mobileNotifications';
import { ServicePaymentSelector } from './ServicePaymentSelector';
import { ServicePaymentStatusBadge } from './ServicePaymentStatusBadge';
import {
  DEFAULT_SERVICE_TRANSFER_DRAFT,
  ServiceTransferDraft,
  finalizeServicePaymentAfterBooking,
} from '../utils/servicePayments';
import { SanadCarTripStatusIndicator } from './SanadCarTripStatusIndicator';
import { LiveVehicleTrackerMap } from './LiveVehicleTrackerMap';

interface SanadCarBeachesPanelProps {
  userUid: string | null;
  userDisplayName: string | null;
  userProfile: UserProfile | null;
  onRequestAuth: () => void;
}

const VEHICLE_LIST: SanadBeachVehicleType[] = ['sedan', 'suzuki', 'microbus'];

function getTodayDateStr(): string {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getTomorrowDateStr(): string {
  const d = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getTimestampMillis(ts: unknown): number {
  if (!ts) return 0;
  if (typeof ts === 'object' && ts !== null && 'toMillis' in ts) {
    const fn = (ts as { toMillis?: () => number }).toMillis;
    if (typeof fn === 'function') return fn();
  }
  return 0;
}

function formatArabicDateLabel(dateStr: string): string {
  if (!dateStr) return '';
  try {
    const [y, m, d] = dateStr.split('-').map(Number);
    if (!y || !m || !d) return dateStr;
    return new Intl.DateTimeFormat('ar-EG', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    }).format(new Date(y, m - 1, d));
  } catch {
    return dateStr;
  }
}

export function SanadCarBeachesPanel({
  userUid,
  userDisplayName,
  userProfile,
  onRequestAuth,
}: SanadCarBeachesPanelProps) {
  const [requests, setRequests] = useState<CarIntercityRequest[]>([]);
  const [loadingRequests, setLoadingRequests] = useState(false);

  // Destination & vehicle selection
  const [destTab, setDestTab] = useState<'beach' | 'aqua_park'>('beach');
  const [destSearch, setDestSearch] = useState('');
  const [selectedDestId, setSelectedDestId] = useState<string>(MATROUH_BEACH_DESTINATIONS[0].id);
  const [vehicleCategory, setVehicleCategory] = useState<SanadBeachVehicleType>('sedan');

  // Booking form fields (defaults to round-trip by reservation as requested)
  const [tripType, setTripType] = useState<CarIntercityTripType>('round_trip');
  const [pickupLocation, setPickupLocation] = useState(
    userProfile?.detailedAddress?.trim() || 'مرسى مطروح'
  );
  const [travelDate, setTravelDate] = useState<string>(() => getTomorrowDateStr());
  const [travelTime, setTravelTime] = useState<string>('09:00');
  const [returnTime, setReturnTime] = useState<string>('17:00');
  const [passengersCount, setPassengersCount] = useState<number>(4);
  const [customerPhone, setCustomerPhone] = useState<string>(userProfile?.phone || '');
  const [notes, setNotes] = useState('');

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cod');
  const [transferDraft, setTransferDraft] = useState<ServiceTransferDraft>(
    DEFAULT_SERVICE_TRANSFER_DRAFT
  );
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

  // Customer live actions
  const [busyId, setBusyId] = useState<string | null>(null);
  const [cancelConfirmId, setCancelConfirmId] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [toggledMapIds, setToggledMapIds] = useState<Record<string, boolean>>({});

  const selectedDestination = useMemo(
    () =>
      MATROUH_BEACH_DESTINATIONS.find((d) => d.id === selectedDestId) ||
      MATROUH_BEACH_DESTINATIONS[0],
    [selectedDestId]
  );

  const selectedVehicleMeta = SANAD_BEACH_VEHICLE_META[vehicleCategory];

  const beachesCount = useMemo(
    () => MATROUH_BEACH_DESTINATIONS.filter((d) => d.category === 'beach').length,
    []
  );
  const aquaCount = useMemo(
    () => MATROUH_BEACH_DESTINATIONS.filter((d) => d.category === 'aqua_park').length,
    []
  );

  const filteredDestinations = useMemo(() => {
    const q = destSearch.trim().toLowerCase();
    return MATROUH_BEACH_DESTINATIONS.filter((d) => {
      if (q) {
        return d.nameAr.toLowerCase().includes(q) || d.areaHintAr.toLowerCase().includes(q);
      }
      return d.category === destTab;
    });
  }, [destTab, destSearch]);

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 60000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (userProfile?.phone && !customerPhone) {
      setCustomerPhone(userProfile.phone);
    }
    if (userProfile?.detailedAddress && pickupLocation === 'مرسى مطروح') {
      setPickupLocation(userProfile.detailedAddress);
    }
  }, [userProfile, customerPhone, pickupLocation]);

  // Clamp passenger count when vehicle category changes
  const handleSelectVehicle = (nextVehicle: SanadBeachVehicleType) => {
    setVehicleCategory(nextVehicle);
    const maxCap = SANAD_BEACH_VEHICLE_META[nextVehicle].maxPassengers;
    setPassengersCount((prev) => {
      if (prev > maxCap) return maxCap;
      if (nextVehicle === 'suzuki' && prev <= 4) return 6;
      if (nextVehicle === 'microbus' && prev <= 7) return 10;
      return Math.max(1, prev);
    });
  };

  // Listen to customer's own Sanad Beaches requests
  useEffect(() => {
    if (!userUid) {
      setRequests([]);
      setLoadingRequests(false);
      return;
    }
    setLoadingRequests(true);
    let initialized = false;
    const prevStatusMap = new Map<string, string>();
    const prevLiveStageMap = new Map<string, string>();

    const q = query(
      collection(db, 'carIntercityRequests'),
      where('customerId', '==', userUid)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: CarIntercityRequest[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<CarIntercityRequest, 'id'>) }))
          .filter((item) => item.serviceKind === 'beaches')
          .sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt));

        if (initialized) {
          for (const item of list) {
            const prev = prevStatusMap.get(item.id);
            const prevStage = prevLiveStageMap.get(item.id) || 'scheduled';
            const currStage = item.liveTripStage || 'scheduled';
            if (prev && prev !== item.status && item.status === 'quoted') {
              playAdminAlertChime();
            } else if (prev && prevStage !== currStage) {
              playAdminAlertChime();
              if (currStage === 'on_the_way') {
                setActionFeedback(`تحديث مباشر لرحلة الشاطئ #${item.requestNumber}: الكابتن في الطريق إليك الآن!`);
              } else if (currStage === 'driver_arrived') {
                setActionFeedback(`تحديث مباشر لرحلة الشاطئ #${item.requestNumber}: وصل الكابتن إلى نقطة التجمع.`);
              } else if (currStage === 'in_progress') {
                setActionFeedback(`تحديث مباشر لرحلة الشاطئ #${item.requestNumber}: انطلقت الرحلة إلى ${item.destinationGovernorate} بالسلامة!`);
              } else if (currStage === 'arrived') {
                setActionFeedback(`تحديث مباشر لرحلة الشاطئ #${item.requestNumber}: تم الوصول بنجاح — نتمنى لكم يوماً ممتعاً!`);
              }
            }
          }
        }
        prevStatusMap.clear();
        prevLiveStageMap.clear();
        for (const item of list) {
          prevStatusMap.set(item.id, item.status);
          prevLiveStageMap.set(item.id, item.liveTripStage || 'scheduled');
        }
        initialized = true;
        setRequests(list);
        setLoadingRequests(false);
      },
      (err) => {
        setLoadingRequests(false);
        if (err.code !== 'permission-denied') {
          handleFirestoreError(err, OperationType.LIST, 'carIntercityRequests');
        }
      }
    );
    return () => unsub();
  }, [userUid]);

  const quotedCount = useMemo(
    () => requests.filter((r) => r.status === 'quoted').length,
    [requests]
  );

  async function handleSubmitBooking(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);

    if (!userUid) {
      onRequestAuth();
      return;
    }

    const cleanPickup = pickupLocation.trim();
    const cleanPhone = customerPhone.trim();
    const cleanName = (userProfile?.fullName || userDisplayName || 'عميل سند').trim();

    if (cleanPickup.length < 2) {
      setFormError('يرجى كتابة عنوان التحرك (المنزل أو الفندق) داخل مرسى مطروح.');
      return;
    }
    if (cleanPhone.length < 7) {
      setFormError('يرجى إدخال رقم هاتف صحيح للتواصل الفوري وتأكيد الحجز.');
      return;
    }
    if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(travelDate)) {
      setFormError('يرجى اختيار تاريخ الرحلة بشكل صحيح.');
      return;
    }
    if (!/^[0-9]{2}:[0-9]{2}$/.test(travelTime)) {
      setFormError('يرجى اختيار وقت الذهاب بشكل صحيح.');
      return;
    }
    if (tripType === 'round_trip' && !/^[0-9]{2}:[0-9]{2}$/.test(returnTime)) {
      setFormError('يرجى اختيار وقت العودة من الشاطئ.');
      return;
    }

    const travelDt = new Date(`${travelDate}T${travelTime}:00`);
    const travelTimestampMs = travelDt.getTime();
    if (!Number.isFinite(travelTimestampMs) || travelTimestampMs < Date.now() - 5 * 60 * 1000) {
      setFormError('يرجى اختيار تاريخ ووقت رحلة مستقبلي.');
      return;
    }

    const destLabel =
      selectedDestination.category === 'aqua_park'
        ? `ملاهي ${selectedDestination.nameAr} المائية`
        : selectedDestination.nameAr;

    const detailsSummary =
      tripType === 'round_trip'
        ? `سند شواطئ · ${selectedVehicleMeta.labelAr} · ذهاب ${travelTime} وعودة ${returnTime}`
        : `سند شواطئ · ${selectedVehicleMeta.labelAr} · ذهاب فقط الساعة ${travelTime}`;

    setSubmitting(true);
    try {
      const requestNumber = `SCB-${Date.now().toString().slice(-6)}`;
      const clampedPassengers = Math.min(
        selectedVehicleMeta.maxPassengers,
        Math.max(1, Math.round(passengersCount))
      );

      const createdRef = await addDoc(collection(db, 'carIntercityRequests'), {
        requestNumber,
        serviceKind: 'beaches',
        vehicleCategory,
        customerId: userUid,
        customerName: cleanName.slice(0, 120),
        customerPhone: cleanPhone.slice(0, 25),
        paymentMethod,
        pickupLocation: cleanPickup.slice(0, 300),
        destinationGovernorate: destLabel.slice(0, 80),
        destinationDetails: detailsSummary.slice(0, 300),
        tripType,
        travelDate,
        travelTime,
        returnTime: tripType === 'round_trip' ? returnTime : '',
        travelTimestampMs: Math.round(travelTimestampMs),
        passengersCount: clampedPassengers,
        notes: notes.trim().slice(0, 500),
        status: 'pending_quote',
        driverNetPriceEgp: 0,
        appFeePercent: 10,
        appFeeAmountEgp: 0,
        customerTotalEgp: 0,
        assignedDriverId: '',
        assignedDriverName: '',
        assignedDriverPhone: '',
        assignedCarInfo: '',
        quotedByUid: '',
        quotedByName: '',
        supervisorNote: '',
        supervisorSeen: false,
        customerNotified: true,
        cancellationReason: '',
        cancelledByRole: '',
        cancelledFreeWithin24hPolicy: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const payOutcome = await finalizeServicePaymentAfterBooking({
        serviceType: 'car_intercity',
        requestId: createdRef.id,
        requestNumber,
        customerId: userUid,
        customerName: cleanName.slice(0, 120),
        customerPhone: cleanPhone.slice(0, 25),
        customerEmail: userProfile?.email || '',
        customerAddress: cleanPickup.slice(0, 240),
        paymentMethod,
        amountEgp: 0,
        transferDraft,
      }).catch(() => ({} as { noticeAr?: string }));

      setNotes('');
      setTransferDraft(DEFAULT_SERVICE_TRANSFER_DRAFT);
      setFormSuccess(
        `تم إرسال حجز سند شواطئ رقم ${requestNumber} إلى ${destLabel} (${selectedVehicleMeta.labelAr}) بنجاح! ${
          payOutcome.noticeAr || 'سيصلك رد المشرف بالتسعيرة فوراً لتأكيد الحجز.'
        }`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'carIntercityRequests');
      setFormError('تعذر إرسال الحجز الآن. يرجى التأكد من تفعيل حسابك والمحاولة مرة أخرى.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleConfirmBooking(req: CarIntercityRequest) {
    if (!userUid) return;
    setBusyId(req.id);
    setActionFeedback(null);
    try {
      await updateDoc(doc(db, 'carIntercityRequests', req.id), {
        status: 'confirmed',
        supervisorSeen: false,
        customerNotified: true,
        confirmedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setActionFeedback(
        `تم تأكيد حجز رحلتك إلى ${req.destinationGovernorate} بنجاح! نتمنى لكم يوماً سعيداً على شواطئ مطروح.`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `carIntercityRequests/${req.id}`);
    } finally {
      setBusyId(null);
    }
  }

  async function handleCancelBooking(req: CarIntercityRequest) {
    if (!userUid) return;
    setBusyId(req.id);
    setActionFeedback(null);
    try {
      await updateDoc(doc(db, 'carIntercityRequests', req.id), {
        status: 'cancelled',
        cancellationReason:
          cancelReason.trim().slice(0, 300) || 'إلغاء من العميل قبل موعد الرحلة',
        cancelledByRole: 'customer',
        cancelledFreeWithin24hPolicy: true,
        supervisorSeen: false,
        customerNotified: true,
        cancelledAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setCancelConfirmId(null);
      setCancelReason('');
      setActionFeedback(`تم إلغاء حجز #${req.requestNumber} مجاناً بنجاح.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `carIntercityRequests/${req.id}`);
    } finally {
      setBusyId(null);
    }
  }

  const renderVehicleIcon = (v: SanadBeachVehicleType, className = 'w-5 h-5') => {
    if (v === 'sedan') return <Car className={className} />;
    if (v === 'suzuki') return <CarFront className={className} />;
    return <Truck className={className} />;
  };

  return (
    <div className="space-y-5">
      {/* Coastal Editorial Hero Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-l from-[#0C4A6E] via-[#0E7490] to-[#0F766E] text-white p-5 sm:p-6 shadow-sm">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-14 -left-14 w-52 h-52 rounded-full bg-cyan-300/15 blur-2xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-16 -right-12 w-48 h-48 rounded-full bg-amber-300/10 blur-2xl"
        />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-extrabold text-cyan-100">
              <span className="inline-flex items-center gap-1.5">
                <Waves className="w-4 h-4 text-amber-300" />
                <span>سند شواطئ · خدمة التوصيل للشواطئ والملاهي المائية</span>
              </span>
              <span aria-hidden="true" className="text-white/35">
                ·
              </span>
              <span>ذهاب وعودة بالحجز</span>
            </div>
            <h2 className="font-display text-xl sm:text-2xl font-extrabold leading-snug text-balance">
              احجز سيارتك إلى أجمل شواطئ مطروح والملاهي المائية ذهاب وعودة
            </h2>
            <p className="text-xs sm:text-[13px] text-cyan-50/90 leading-relaxed">
              اختر السيارة المناسبة لعائلتك أو مجموعتك (ملاكي · سوزوكي · ميكروباص)، حدّد الشاطئ أو
              الأكوا بارك وموعد الذهاب والعودة، وسيتم تأكيد التسعيرة وتخصيص الكابتن لك فوراً.
            </p>
          </div>

          <div className="flex flex-wrap lg:flex-col items-start lg:items-end gap-2 text-xs font-bold text-cyan-50 shrink-0">
            <div className="flex items-center gap-2">
              <Sun className="w-4 h-4 text-amber-300 shrink-0" />
              <span className="font-mono-nums">{beachesCount} شاطئاً</span>
              <span aria-hidden="true" className="text-white/35">
                ·
              </span>
              <span className="font-mono-nums">{aquaCount} ملاهي مائية</span>
            </div>
            <div className="flex items-center gap-2 text-cyan-100/90">
              <ShieldCheck className="w-4 h-4 text-emerald-300 shrink-0" />
              <span>ملاكي · سوزوكي · ميكروباص</span>
            </div>
          </div>
        </div>
      </div>

      {/* Quoted notification banner */}
      {quotedCount > 0 && (
        <div className="rounded-xl bg-amber-50 border border-amber-300 p-3.5 text-xs sm:text-sm text-amber-950 font-bold flex items-center gap-2.5">
          <Sparkles className="w-5 h-5 text-[#C86D24] shrink-0" />
          <span>
            لديك <span className="font-mono-nums">{quotedCount}</span> حجز في سند شواطئ تم تسعيره
            وبانتظار تأكيدك أسفل الصفحة!
          </span>
        </div>
      )}

      {actionFeedback && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3.5 text-xs sm:text-sm text-emerald-950 font-bold flex items-center gap-2">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          <span>{actionFeedback}</span>
        </div>
      )}

      {/* Main 2-Column Booking Form + Live Summary */}
      <form onSubmit={handleSubmitBooking} className="space-y-5">
        {/* STEP 1: Choose Vehicle Category (ملاكي / سوزوكي / ميكروباص) */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-3.5 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-extrabold text-[#13202C]">
                1. اختر نوع السيارة المناسبة لرحلتك
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                ملاكي للعائلات الصغيرة، سوزوكي للمجموعات المتوسطة، أو ميكروباص للرحلات الجماعية
              </p>
            </div>
            <span className="text-xs font-extrabold text-[#0E7490] font-mono-nums">
              الاختيار: {selectedVehicleMeta.labelAr}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {VEHICLE_LIST.map((vId) => {
              const meta = SANAD_BEACH_VEHICLE_META[vId];
              const isSelected = vehicleCategory === vId;
              return (
                <button
                  key={vId}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => handleSelectVehicle(vId)}
                  className={`group rounded-2xl border p-3.5 text-right transition-all duration-150 cursor-pointer flex items-start gap-3 ${
                    isSelected
                      ? 'border-[#0E7490] bg-cyan-50/75 ring-2 ring-[#0E7490]/25 shadow-xs'
                      : 'border-slate-200 bg-[#F8FAFC] hover:border-[#0E7490]/60 hover:bg-white'
                  }`}
                >
                  <div
                    className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                      isSelected
                        ? 'bg-[#0E7490] text-white'
                        : 'bg-white text-[#0E7490] border border-slate-200'
                    }`}
                  >
                    {renderVehicleIcon(vId, 'w-5 h-5')}
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-sm font-extrabold text-[#13202C]">
                        {meta.labelAr}
                      </span>
                      <span className="text-[11px] font-mono-nums font-extrabold text-[#0E7490] whitespace-nowrap">
                        حتى {meta.maxPassengers} ركاب
                      </span>
                    </div>
                    <p className="text-[11.5px] text-slate-600 leading-relaxed">
                      {meta.subtitleAr}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* STEP 2: Choose Matrouh Beach OR Aqua Park */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4 shadow-2xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-base font-extrabold text-[#13202C]">
                2. اختر الشاطئ أو الملاهي المائية
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                جميع شواطئ مرسى مطروح الشهيرة والملاهي المائية متاحة للحجز ذهاب وعودة
              </p>
            </div>

            <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl shrink-0">
              <button
                type="button"
                onClick={() => {
                  setDestTab('beach');
                  setDestSearch('');
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition-colors whitespace-nowrap cursor-pointer ${
                  destTab === 'beach' && !destSearch
                    ? 'bg-[#0E7490] text-white shadow-xs'
                    : 'text-slate-600 hover:text-[#13202C]'
                }`}
              >
                الشواطئ ({beachesCount})
              </button>
              <button
                type="button"
                onClick={() => {
                  setDestTab('aqua_park');
                  setDestSearch('');
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition-colors whitespace-nowrap cursor-pointer ${
                  destTab === 'aqua_park' && !destSearch
                    ? 'bg-[#C86D24] text-white shadow-xs'
                    : 'text-slate-600 hover:text-[#13202C]'
                }`}
              >
                الملاهي المائية ({aquaCount})
              </button>
            </div>
          </div>

          {/* Quick Destination Search */}
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={destSearch}
              onChange={(e) => setDestSearch(e.target.value)}
              placeholder="ابحث باسم الشاطئ أو الملاهي (مثال: عجيبة، الأبيض، روميل، واوا لاند، مارسيليا)..."
              className="w-full pr-9 pl-3 py-2 text-xs sm:text-[13px] bg-[#F8FAFC] border border-slate-200 rounded-xl text-[#13202C] focus:outline-none focus:border-[#0E7490]"
            />
          </div>

          {/* Destinations Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
            {filteredDestinations.map((dest) => {
              const isSelected = selectedDestId === dest.id;
              const isAqua = dest.category === 'aqua_park';
              return (
                <button
                  key={dest.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setSelectedDestId(dest.id)}
                  className={`group rounded-xl border p-3 text-right transition-all duration-150 cursor-pointer flex flex-col justify-between gap-1.5 ${
                    isSelected
                      ? isAqua
                        ? 'border-[#C86D24] bg-amber-50/90 ring-2 ring-[#C86D24]/25 shadow-xs'
                        : 'border-[#0E7490] bg-cyan-50/90 ring-2 ring-[#0E7490]/25 shadow-xs'
                      : 'border-slate-200 bg-white hover:border-[#0E7490]/60 hover:bg-slate-50/70'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span
                      className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                        isSelected
                          ? isAqua
                            ? 'bg-[#C86D24] text-white'
                            : 'bg-[#0E7490] text-white'
                          : isAqua
                            ? 'bg-amber-50 text-[#C86D24]'
                            : 'bg-cyan-50 text-[#0E7490]'
                      }`}
                    >
                      {isAqua ? <Sparkles className="w-3.5 h-3.5" /> : <Waves className="w-3.5 h-3.5" />}
                    </span>
                    {isSelected && (
                      <CheckCircle2
                        className={`w-4 h-4 shrink-0 ${
                          isAqua ? 'text-[#C86D24]' : 'text-[#0E7490]'
                        }`}
                      />
                    )}
                  </div>
                  <div className="space-y-0.5 min-w-0">
                    <p className="font-display text-xs sm:text-[13px] font-extrabold text-[#13202C] leading-snug line-clamp-1">
                      {dest.nameAr}
                    </p>
                    <p className="text-[10.5px] text-slate-500 line-clamp-1">{dest.areaHintAr}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* STEP 3: Trip Timing, Pickup, Contact & Payment */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h3 className="font-display text-base font-extrabold text-[#13202C]">
                3. تفاصيل الحجز ومواعيد الذهاب والعودة
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                الوجهة المختارة:{' '}
                <strong className="text-[#0E7490]">
                  {selectedDestination.category === 'aqua_park'
                    ? `ملاهي ${selectedDestination.nameAr} المائية`
                    : selectedDestination.nameAr}
                </strong>{' '}
                · <strong className="text-[#13202C]">{selectedVehicleMeta.labelAr}</strong>
              </p>
            </div>

            {/* Round Trip vs One Way Toggle */}
            <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setTripType('round_trip')}
                className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition-colors whitespace-nowrap cursor-pointer ${
                  tripType === 'round_trip'
                    ? 'bg-[#0E7490] text-white shadow-xs'
                    : 'text-slate-600 hover:text-[#13202C]'
                }`}
              >
                ذهاب وعودة (بالحجز)
              </button>
              <button
                type="button"
                onClick={() => setTripType('one_way')}
                className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition-colors whitespace-nowrap cursor-pointer ${
                  tripType === 'one_way'
                    ? 'bg-[#13202C] text-white shadow-xs'
                    : 'text-slate-600 hover:text-[#13202C]'
                }`}
              >
                ذهاب فقط
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {/* Pickup Location */}
            <div className="sm:col-span-2 lg:col-span-1">
              <label className="block text-xs font-extrabold text-[#13202C] mb-1.5">
                نقطة التحرك داخل مطروح *
              </label>
              <div className="relative">
                <MapPin className="w-4 h-4 text-[#0E7490] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  required
                  value={pickupLocation}
                  onChange={(e) => setPickupLocation(e.target.value)}
                  placeholder="مثال: شارع إسكندرية، علم الروم، فندق..."
                  className="w-full pr-9 pl-3 py-2.5 text-xs sm:text-sm bg-[#F8FAFC] border border-slate-200 rounded-xl text-[#13202C] focus:outline-none focus:border-[#0E7490]"
                />
              </div>
            </div>

            {/* Travel Date */}
            <div>
              <label className="block text-xs font-extrabold text-[#13202C] mb-1.5">
                تاريخ الرحلة *
              </label>
              <div className="relative">
                <Calendar className="w-4 h-4 text-[#0E7490] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="date"
                  required
                  min={getTodayDateStr()}
                  value={travelDate}
                  onChange={(e) => setTravelDate(e.target.value)}
                  className="w-full pr-9 pl-3 py-2.5 text-xs sm:text-sm bg-[#F8FAFC] border border-slate-200 rounded-xl text-[#13202C] font-mono-nums focus:outline-none focus:border-[#0E7490]"
                />
              </div>
            </div>

            {/* Going Time */}
            <div>
              <label className="block text-xs font-extrabold text-[#13202C] mb-1.5">
                وقت التحرك (الذهاب) *
              </label>
              <div className="relative">
                <Clock className="w-4 h-4 text-[#0E7490] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="time"
                  required
                  value={travelTime}
                  onChange={(e) => setTravelTime(e.target.value)}
                  className="w-full pr-9 pl-3 py-2.5 text-xs sm:text-sm bg-[#F8FAFC] border border-slate-200 rounded-xl text-[#13202C] font-mono-nums focus:outline-none focus:border-[#0E7490]"
                />
              </div>
            </div>

            {/* Return Time (for round_trip) */}
            {tripType === 'round_trip' && (
              <div>
                <label className="block text-xs font-extrabold text-[#13202C] mb-1.5">
                  وقت العودة من الشاطئ *
                </label>
                <div className="relative">
                  <Clock className="w-4 h-4 text-[#C86D24] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="time"
                    required
                    value={returnTime}
                    onChange={(e) => setReturnTime(e.target.value)}
                    className="w-full pr-9 pl-3 py-2.5 text-xs sm:text-sm bg-[#F8FAFC] border border-slate-200 rounded-xl text-[#13202C] font-mono-nums focus:outline-none focus:border-[#C86D24]"
                  />
                </div>
              </div>
            )}

            {/* Passengers Count */}
            <div>
              <label className="block text-xs font-extrabold text-[#13202C] mb-1.5">
                عدد الركاب (حتى {selectedVehicleMeta.maxPassengers}) *
              </label>
              <div className="flex items-center gap-2 bg-[#F8FAFC] border border-slate-200 rounded-xl p-1.5">
                <button
                  type="button"
                  onClick={() => setPassengersCount((c) => Math.max(1, c - 1))}
                  className="w-8 h-8 rounded-lg bg-white border border-slate-200 text-[#13202C] font-extrabold hover:border-[#0E7490] cursor-pointer"
                >
                  −
                </button>
                <div className="flex-1 text-center text-xs sm:text-sm font-extrabold text-[#13202C] font-mono-nums inline-flex items-center justify-center gap-1.5">
                  <Users className="w-4 h-4 text-[#0E7490]" />
                  <span>{passengersCount} راكب</span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setPassengersCount((c) => Math.min(selectedVehicleMeta.maxPassengers, c + 1))
                  }
                  className="w-8 h-8 rounded-lg bg-white border border-slate-200 text-[#13202C] font-extrabold hover:border-[#0E7490] cursor-pointer"
                >
                  +
                </button>
              </div>
            </div>

            {/* Phone Number */}
            <div>
              <label className="block text-xs font-extrabold text-[#13202C] mb-1.5">
                رقم الهاتف للتواصل *
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-[#0E7490] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="tel"
                  required
                  dir="ltr"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="010xxxxxxxx"
                  className="w-full pr-9 pl-3 py-2.5 text-xs sm:text-sm bg-[#F8FAFC] border border-slate-200 rounded-xl text-[#13202C] text-right font-mono-nums focus:outline-none focus:border-[#0E7490]"
                />
              </div>
            </div>
          </div>

          {/* Optional Notes */}
          <div>
            <label className="block text-xs font-extrabold text-[#13202C] mb-1.5">
              ملاحظات إضافية (اختياري)
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={450}
              placeholder="مثال: معنا شماسي وكراسي بحر، أو نقطة التقاء محددة أمام البوابة..."
              className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-[#F8FAFC] border border-slate-200 rounded-xl text-[#13202C] focus:outline-none focus:border-[#0E7490]"
            />
          </div>

          {/* Payment Method Selector */}
          <ServicePaymentSelector
            paymentMethod={paymentMethod}
            onChangePaymentMethod={setPaymentMethod}
            transferState={transferDraft}
            onChangeTransferState={setTransferDraft}
            amountEgp={0}
            label="طريقة الدفع المفضلة لحجز سند شواطئ"
          />

          {formError && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs font-bold text-rose-800 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          {formSuccess && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3.5 text-xs sm:text-sm font-bold text-emerald-900 flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              <span>{formSuccess}</span>
            </div>
          )}

          {/* Submit Row */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <div className="text-xs text-slate-600 space-y-0.5">
              <p className="font-bold text-[#13202C]">
                ملخص الحجز: {selectedDestination.nameAr} · {selectedVehicleMeta.labelAr} ·{' '}
                {tripType === 'round_trip' ? `ذهاب ${travelTime} وعودة ${returnTime}` : `ذهاب ${travelTime}`}
              </p>
              <p className="text-[11px] text-slate-500">
                سيتم مراجعة الحجز وإرسال السعر النهائي لك فوراً لتأكيده بضغطة واحدة.
              </p>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#0E7490] hover:bg-[#0C5E75] disabled:opacity-60 text-white text-xs sm:text-sm font-extrabold shadow-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>جاري إرسال الحجز...</span>
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  <span>{userUid ? 'إرسال حجز سند شواطئ الآن' : 'سجّل الدخول لإتمام الحجز'}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </form>

      {/* Customer's Beach Bookings List */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4 shadow-2xs">
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <Waves className="w-5 h-5 text-[#0E7490]" />
            <h3 className="font-display text-base font-extrabold text-[#13202C]">
              حجوزاتك في سند شواطئ ({requests.length})
            </h3>
          </div>
          {loadingRequests && <Loader2 className="w-4 h-4 animate-spin text-[#0E7490]" />}
        </div>

        {!userUid ? (
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-6 text-center space-y-3">
            <p className="text-xs sm:text-sm text-slate-600 font-semibold">
              سجّل دخولك لمتابعة حجوزات الشواطئ والملاهي المائية وتلقي التسعيرة وتأكيد الرحلة.
            </p>
            <button
              type="button"
              onClick={onRequestAuth}
              className="px-5 py-2.5 rounded-xl bg-[#13202C] text-white text-xs font-extrabold cursor-pointer"
            >
              تسجيل الدخول
            </button>
          </div>
        ) : requests.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-xs sm:text-sm text-slate-500">
            لا توجد حجوزات في سند شواطئ حتى الآن — اختر شاطئك المفضل ونوع السيارة بالأعلى لإرسال أول
            حجز!
          </div>
        ) : (
          <div className="space-y-3.5">
            {requests.map((req) => {
              const st = CAR_INTERCITY_STATUS_META[req.status];
              const vMeta =
                SANAD_BEACH_VEHICLE_META[req.vehicleCategory || 'sedan'] ||
                SANAD_BEACH_VEHICLE_META.sedan;
              const canFreeCancel =
                req.status === 'pending_quote' ||
                req.status === 'quoted' ||
                (req.status === 'confirmed' && canCustomerCancelIntercityFree(req, nowMs));
              const isBusy = busyId === req.id;
              const isTrackingOpen = Boolean(toggledMapIds[req.id]);
              const showLiveMap =
                req.status === 'confirmed' &&
                Boolean(req.assignedDriverId) &&
                Boolean(req.driverLat && req.driverLng);

              return (
                <div
                  key={req.id}
                  className={`rounded-2xl border p-4 space-y-3 ${
                    req.status === 'quoted'
                      ? 'border-amber-300 bg-amber-50/40'
                      : 'border-slate-200 bg-white'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-mono-nums font-extrabold text-[#13202C]">
                          #{req.requestNumber}
                        </span>
                        <span
                          className={`text-[11px] font-bold px-2 py-0.5 rounded-md border ${st.bgClass} ${st.textClass}`}
                        >
                          {st.label}
                        </span>
                        <span className="text-[11px] font-bold text-[#0E7490]">
                          {vMeta.labelAr} · {req.passengersCount} راكب
                        </span>
                      </div>
                      <div className="font-display text-sm sm:text-base font-extrabold text-[#13202C]">
                        {req.pickupLocation} ← {req.destinationGovernorate}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                        <span className="inline-flex items-center gap-1 font-mono-nums font-semibold">
                          <Calendar className="w-3.5 h-3.5 text-[#0E7490]" />
                          {formatArabicDateLabel(req.travelDate)}
                        </span>
                        <span className="inline-flex items-center gap-1 font-mono-nums font-semibold">
                          <Clock className="w-3.5 h-3.5 text-[#0E7490]" />
                          ذهاب {req.travelTime}
                          {req.tripType === 'round_trip' && req.returnTime
                            ? ` · عودة ${req.returnTime}`
                            : req.tripType === 'round_trip'
                              ? ' · ذهاب وعودة'
                              : ' · ذهاب فقط'}
                        </span>
                      </div>
                    </div>

                    {req.customerTotalEgp > 0 && (
                      <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2 text-center shrink-0">
                        <p className="text-[10px] font-bold text-emerald-800">الإجمالي النهائي</p>
                        <p className="text-base font-extrabold text-emerald-900 font-mono-nums">
                          {formatEGP(req.customerTotalEgp)}
                        </p>
                      </div>
                    )}
                  </div>

                  <ServicePaymentStatusBadge
                    serviceType="car_intercity"
                    requestId={req.id}
                    requestNumber={req.requestNumber}
                    paymentMethod={req.paymentMethod}
                    amountEgp={req.customerTotalEgp}
                    customerId={req.customerId}
                    customerName={req.customerName}
                    customerPhone={req.customerPhone}
                    customerEmail={userProfile?.email || ''}
                    customerAddress={req.pickupLocation}
                  />

                  {req.supervisorNote && (
                    <div className="rounded-xl bg-sky-50 border border-sky-200 px-3 py-2 text-xs text-sky-950">
                      <strong>ملاحظة المشرف:</strong> {req.supervisorNote}
                    </div>
                  )}

                  {req.assignedDriverName && (
                    <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="space-y-0.5">
                        <p className="font-extrabold text-[#13202C]">
                          الكابتن: {req.assignedDriverName}
                        </p>
                        {req.assignedCarInfo && (
                          <p className="text-slate-600">{req.assignedCarInfo}</p>
                        )}
                      </div>
                      {req.assignedDriverPhone && (
                        <div className="flex items-center gap-2">
                          <a
                            href={`tel:${req.assignedDriverPhone}`}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#13202C] text-white font-bold"
                          >
                            <Phone className="w-3.5 h-3.5" />
                            <span>اتصال</span>
                          </a>
                          <a
                            href={buildWhatsAppUrl(
                              req.assignedDriverPhone,
                              `مرحباً كابتن ${req.assignedDriverName}، بخصوص رحلة سند شواطئ #${req.requestNumber} إلى ${req.destinationGovernorate} بتاريخ ${req.travelDate} الساعة ${req.travelTime}.`
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#16A34A] text-white font-bold"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span>واتساب</span>
                          </a>
                        </div>
                      )}
                    </div>
                  )}

                  {(req.status === 'confirmed' || req.status === 'completed') && (
                    <SanadCarTripStatusIndicator
                      mode="intercity"
                      viewerRole="customer"
                      intercityTrip={req}
                    />
                  )}

                  {showLiveMap && (
                    <div className="space-y-2">
                      <button
                        type="button"
                        onClick={() =>
                          setToggledMapIds((prev) => ({ ...prev, [req.id]: !prev[req.id] }))
                        }
                        className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#0E7490] hover:underline cursor-pointer"
                      >
                        <Radio className="w-3.5 h-3.5" />
                        <span>
                          {isTrackingOpen ? 'إخفاء خريطة تتبع السيارة' : 'تتبع موقع السيارة الآن'}
                        </span>
                      </button>
                      {isTrackingOpen && req.driverLat && req.driverLng && (
                        <LiveVehicleTrackerMap
                          variant="intercity_car"
                          driverLocation={{ lat: req.driverLat, lng: req.driverLng }}
                          destinationLabel={req.destinationGovernorate}
                          driverName={req.assignedDriverName}
                          vehicleLabel={req.assignedCarInfo || vMeta.labelAr}
                          statusLabel={st.label}
                          updatedAtMs={getTimestampMillis(
                            req.driverLastLocationAt ?? req.updatedAt
                          )}
                        />
                      )}
                    </div>
                  )}

                  {/* Actions Row */}
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {req.status === 'quoted' && req.customerTotalEgp > 0 && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleConfirmBooking(req)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-60"
                      >
                        {isBusy ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        )}
                        <span>تأكيد الحجز ({formatEGP(req.customerTotalEgp)})</span>
                      </button>
                    )}

                    {canFreeCancel && cancelConfirmId !== req.id && (
                      <button
                        type="button"
                        onClick={() => setCancelConfirmId(req.id)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-bold cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>إلغاء الحجز</span>
                      </button>
                    )}

                    <a
                      href={buildWhatsAppUrl(
                        '',
                        `حجز سند شواطئ #${req.requestNumber}\nالوجهة: ${req.destinationGovernorate}\nالسيارة: ${vMeta.labelAr} (${req.passengersCount} راكب)\nالتاريخ: ${req.travelDate} — الذهاب ${req.travelTime}${req.returnTime ? ` — العودة ${req.returnTime}` : ''}\nالتحرك من: ${req.pickupLocation}`
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 text-slate-700 hover:border-[#0E7490] text-xs font-bold"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      <span>مشاركة تفاصيل الرحلة</span>
                    </a>
                  </div>

                  {cancelConfirmId === req.id && (
                    <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 space-y-2.5">
                      <p className="text-xs font-bold text-rose-900">
                        تأكيد إلغاء حجز #{req.requestNumber} مجاناً:
                      </p>
                      <input
                        type="text"
                        value={cancelReason}
                        onChange={(e) => setCancelReason(e.target.value)}
                        placeholder="سبب الإلغاء (اختياري)..."
                        className="w-full px-3 py-2 text-xs bg-white border border-rose-200 rounded-lg text-[#13202C]"
                      />
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleCancelBooking(req)}
                          className="px-3.5 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-extrabold cursor-pointer"
                        >
                          {isBusy ? 'جاري الإلغاء...' : 'تأكيد الإلغاء'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setCancelConfirmId(null);
                            setCancelReason('');
                          }}
                          className="px-3.5 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                        >
                          تراجع
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
