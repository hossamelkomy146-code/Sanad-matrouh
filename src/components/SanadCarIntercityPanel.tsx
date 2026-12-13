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
  CheckCircle2,
  Clock,
  Compass,
  Loader2,
  MapPin,
  MessageCircle,
  Phone,
  Radio,
  Send,
  Share2,
  ShieldCheck,
  Users,
  XCircle,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  canCustomerCancelIntercityFree,
  CAR_INTERCITY_STATUS_META,
  CarIntercityRequest,
  CarIntercityTripType,
  EGYPT_DESTINATION_GOVERNORATES,
  UserProfile,
} from '../types';
import { formatEGP } from '../utils/pricing';
import { buildWhatsAppUrl } from '../utils/whatsappMessages';
import { playAdminAlertChime } from '../utils/mobileNotifications';
import type { PaymentMethod } from '../types';
import { ServicePaymentSelector } from './ServicePaymentSelector';
import { ServicePaymentStatusBadge } from './ServicePaymentStatusBadge';
import {
  DEFAULT_SERVICE_TRANSFER_DRAFT,
  ServiceTransferDraft,
  finalizeServicePaymentAfterBooking,
} from '../utils/servicePayments';
import { SanadCarTripStatusIndicator } from './SanadCarTripStatusIndicator';
import { LiveVehicleTrackerMap } from './LiveVehicleTrackerMap';

interface SanadCarIntercityPanelProps {
  userUid: string | null;
  userDisplayName: string | null;
  userProfile: UserProfile | null;
  onRequestAuth: () => void;
}

const POPULAR_GOVERNORATES = [
  'الإسكندرية',
  'القاهرة',
  'الجيزة',
  'العلمين والساحل الشمالي',
  'البحيرة (دمنهور)',
  'الغربية (طنطا)',
];

function getTomorrowDateStr(): string {
  const d = new Date(Date.now() + 26 * 60 * 60 * 1000);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getTodayDateStr(): string {
  const d = new Date();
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

export function SanadCarIntercityPanel({
  userUid,
  userDisplayName,
  userProfile,
  onRequestAuth,
}: SanadCarIntercityPanelProps) {
  const [requests, setRequests] = useState<CarIntercityRequest[]>([]);
  const [loadingRequests, setLoadingRequests] = useState(false);

  // Booking form fields
  const [destinationGovernorate, setDestinationGovernorate] = useState('الإسكندرية');
  const [destinationDetails, setDestinationDetails] = useState('');
  const [pickupLocation, setPickupLocation] = useState(
    userProfile?.detailedAddress?.trim() || 'مرسى مطروح'
  );
  const [tripType, setTripType] = useState<CarIntercityTripType>('one_way');
  const [travelDate, setTravelDate] = useState<string>(() => getTomorrowDateStr());
  const [travelTime, setTravelTime] = useState<string>('08:00');
  const [passengersCount, setPassengersCount] = useState<number>(2);
  const [customerPhone, setCustomerPhone] = useState<string>(userProfile?.phone || '');
  const [notes, setNotes] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cod');
  const [transferDraft, setTransferDraft] = useState<ServiceTransferDraft>(
    DEFAULT_SERVICE_TRANSFER_DRAFT
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

  // Actions state
  const [busyId, setBusyId] = useState<string | null>(null);
  const [cancelConfirmId, setCancelConfirmId] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [toggledMapIds, setToggledMapIds] = useState<Record<string, boolean>>({});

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

  // Listen to customer's own intercity requests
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
          .filter((item) => item.serviceKind !== 'beaches')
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
                setActionFeedback(`تحديث مباشر للرحلة #${item.requestNumber}: الكابتن في الطريق إليك الآن!`);
              } else if (currStage === 'driver_arrived') {
                setActionFeedback(`تحديث مباشر للرحلة #${item.requestNumber}: وصل الكابتن إلى نقطة الالتقاء.`);
              } else if (currStage === 'in_progress') {
                setActionFeedback(`تحديث مباشر للرحلة #${item.requestNumber}: بدأت الرحلة إلى ${item.destinationGovernorate} بالسلامة!`);
              } else if (currStage === 'arrived') {
                setActionFeedback(`تحديث مباشر للرحلة #${item.requestNumber}: تم الوصول بنجاح — الحمد لله على السلامة!`);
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

  async function handleSubmitRequest(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);

    if (!userUid) {
      onRequestAuth();
      return;
    }

    const cleanPickup = pickupLocation.trim();
    const cleanGov = destinationGovernorate.trim();
    const cleanPhone = customerPhone.trim();
    const cleanName = (userProfile?.fullName || userDisplayName || 'عميل سند').trim();

    if (cleanPickup.length < 2) {
      setFormError('يرجى كتابة مكان التحرك داخل محافظة مطروح.');
      return;
    }
    if (cleanGov.length < 2) {
      setFormError('يرجى اختيار المحافظة المراد التوصيل إليها.');
      return;
    }
    if (cleanPhone.length < 7) {
      setFormError('يرجى إدخال رقم هاتف صحيح للتواصل الفوري معك.');
      return;
    }
    if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(travelDate)) {
      setFormError('يرجى اختيار تاريخ السفر بشكل صحيح.');
      return;
    }
    if (!/^[0-9]{2}:[0-9]{2}$/.test(travelTime)) {
      setFormError('يرجى اختيار وقت التحرك بشكل صحيح.');
      return;
    }

    const travelDt = new Date(`${travelDate}T${travelTime}:00`);
    const travelTimestampMs = travelDt.getTime();
    if (!Number.isFinite(travelTimestampMs) || travelTimestampMs < Date.now() - 5 * 60 * 1000) {
      setFormError('يرجى اختيار تاريخ ووقت سفر مستقبلي.');
      return;
    }

    setSubmitting(true);
    try {
      const requestNumber = `SCG-${Date.now().toString().slice(-6)}`;
      const createdRef = await addDoc(collection(db, 'carIntercityRequests'), {
        requestNumber,
        customerId: userUid,
        customerName: cleanName.slice(0, 120),
        customerPhone: cleanPhone.slice(0, 25),
        paymentMethod,
        pickupLocation: cleanPickup.slice(0, 300),
        destinationGovernorate: cleanGov.slice(0, 80),
        destinationDetails: destinationDetails.trim().slice(0, 300),
        tripType,
        travelDate,
        travelTime,
        travelTimestampMs: Math.round(travelTimestampMs),
        passengersCount: Math.min(4, Math.max(1, Math.round(passengersCount))),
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

      setDestinationDetails('');
      setNotes('');
      setTransferDraft(DEFAULT_SERVICE_TRANSFER_DRAFT);
      setFormSuccess(
        `تم إرسال طلبك رقم ${requestNumber} للمشرفين بنجاح! ${
          payOutcome.noticeAr || 'سيتم الرد عليك فوراً بالتسعيرة المحددة لتأكيد الحجز.'
        }`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'carIntercityRequests');
      setFormError('تعذر إرسال الطلب الآن. يرجى التأكد من تفعيل حسابك والمحاولة مرة أخرى.');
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
        `تم تأكيد حجز رحلتك إلى ${req.destinationGovernorate} بنجاح! يمكنك إلغاء الحجز مجاناً قبل الموعد بـ 24 ساعة.`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `carIntercityRequests/${req.id}`);
    } finally {
      setBusyId(null);
    }
  }

  async function handleCancelBooking(req: CarIntercityRequest) {
    if (!userUid) return;
    const cancelCheck = canCustomerCancelIntercityFree(req, Date.now());
    if (!cancelCheck.allowed) {
      setActionFeedback(
        'انتهت مهلة الإلغاء المجاني (قبل الموعد بـ 24 ساعة). يرجى التواصل مع الإشراف للمساعدة.'
      );
      setCancelConfirmId(null);
      return;
    }

    setBusyId(req.id);
    setActionFeedback(null);
    try {
      await updateDoc(doc(db, 'carIntercityRequests', req.id), {
        status: 'cancelled',
        cancellationReason:
          cancelReason.trim().slice(0, 250) || 'تم الإلغاء المجاني بواسطة العميل',
        cancelledByRole: 'customer',
        cancelledFreeWithin24hPolicy: true,
        supervisorSeen: false,
        customerNotified: true,
        cancelledAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setCancelConfirmId(null);
      setCancelReason('');
      setActionFeedback(`تم إلغاء الحجز رقم ${req.requestNumber} مجاناً بنجاح.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `carIntercityRequests/${req.id}`);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left/Main Column: Intercity Booking Request Form */}
      <div className="lg:col-span-6 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs space-y-5">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-sky-50 border border-sky-200 text-sky-900 text-[11px] font-extrabold">
            <Compass className="w-3.5 h-3.5 text-sky-700" />
            <span>سيارة ملاكي خاصة ومكيّفة إلى جميع محافظات مصر</span>
          </div>
          <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#13202C]">
            طلب توصيل إلى المحافظات بسيارة ملاكي
          </h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            اختر المحافظة وتاريخ ووقت السفر، وسيصل طلبك فوراً للمشرفين للرد عليك بالتسعيرة
            المحددة وتأكيد الحجز.
          </p>
        </div>

        {/* Free Cancellation Guarantee Strip */}
        <div className="p-3.5 rounded-xl bg-emerald-50/80 border border-emerald-200 flex items-start gap-2.5">
          <ShieldCheck className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
          <div className="text-xs text-emerald-950 space-y-0.5">
            <div className="font-extrabold">إلغاء مجاني مرن قبل الموعد بـ 24 ساعة</div>
            <p className="text-emerald-800 leading-relaxed">
              تقدر تطلب التسعيرة وتؤكد الحجز بكل راحة، مع إمكانية إلغاء الحجز مجاناً بالكامل قبل
              موعد التحرك بـ 24 ساعة على الأقل.
            </p>
          </div>
        </div>

        {formError && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{formError}</span>
          </div>
        )}

        {formSuccess && (
          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <span>{formSuccess}</span>
          </div>
        )}

        <form onSubmit={handleSubmitRequest} className="space-y-4">
          {/* Popular Governorates Quick Select */}
          <div className="space-y-2">
            <label className="block text-xs font-extrabold text-[#13202C]">
              المحافظة المراد التوصيل إليها *
            </label>
            <div className="flex flex-wrap gap-1.5">
              {POPULAR_GOVERNORATES.map((gov) => (
                <button
                  key={gov}
                  type="button"
                  onClick={() => setDestinationGovernorate(gov)}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                    destinationGovernorate === gov
                      ? 'bg-[#13202C] text-white border-[#13202C]'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-[#C86D24]'
                  }`}
                >
                  {gov}
                </button>
              ))}
            </div>
            <select
              value={destinationGovernorate}
              onChange={(e) => setDestinationGovernorate(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-bold text-[#13202C] focus:outline-none focus:border-[#C86D24]"
            >
              {EGYPT_DESTINATION_GOVERNORATES.map((gov) => (
                <option key={gov} value={gov}>
                  {gov}
                </option>
              ))}
            </select>
          </div>

          {/* Trip Type */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setTripType('one_way')}
              className={`px-3 py-2.5 rounded-xl border text-xs font-extrabold transition-colors cursor-pointer ${
                tripType === 'one_way'
                  ? 'bg-[#C86D24] text-white border-[#C86D24]'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-slate-300'
              }`}
            >
              ذهاب فقط (توصيل للمحافظة)
            </button>
            <button
              type="button"
              onClick={() => setTripType('round_trip')}
              className={`px-3 py-2.5 rounded-xl border text-xs font-extrabold transition-colors cursor-pointer ${
                tripType === 'round_trip'
                  ? 'bg-[#C86D24] text-white border-[#C86D24]'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-slate-300'
              }`}
            >
              ذهاب وعودة
            </button>
          </div>

          {/* Date & Time */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="flex items-center gap-1.5 text-xs font-extrabold text-[#13202C]">
                <Calendar className="w-3.5 h-3.5 text-[#C86D24]" />
                <span>تاريخ السفر *</span>
              </label>
              <input
                type="date"
                required
                min={getTodayDateStr()}
                value={travelDate}
                onChange={(e) => setTravelDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono-nums focus:outline-none focus:border-[#C86D24]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="flex items-center gap-1.5 text-xs font-extrabold text-[#13202C]">
                <Clock className="w-3.5 h-3.5 text-[#C86D24]" />
                <span>وقت التحرك *</span>
              </label>
              <input
                type="time"
                required
                value={travelTime}
                onChange={(e) => setTravelTime(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono-nums focus:outline-none focus:border-[#C86D24]"
              />
            </div>
          </div>

          {/* Pickup & Destination Details */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="flex items-center gap-1.5 text-xs font-extrabold text-[#13202C]">
                <MapPin className="w-3.5 h-3.5 text-emerald-600" />
                <span>مكان التحرك في مطروح *</span>
              </label>
              <input
                type="text"
                required
                maxLength={300}
                value={pickupLocation}
                onChange={(e) => setPickupLocation(e.target.value)}
                placeholder="مثال: مرسى مطروح - شارع إسكندرية"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm focus:outline-none focus:border-[#C86D24]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="flex items-center gap-1.5 text-xs font-extrabold text-[#13202C]">
                <MapPin className="w-3.5 h-3.5 text-[#C86D24]" />
                <span>العنوان أو المنطقة بالمحافظة</span>
              </label>
              <input
                type="text"
                maxLength={300}
                value={destinationDetails}
                onChange={(e) => setDestinationDetails(e.target.value)}
                placeholder="مثال: محطة مصر / مدينة نصر / المطار"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm focus:outline-none focus:border-[#C86D24]"
              />
            </div>
          </div>

          {/* Passengers & Phone */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="flex items-center gap-1.5 text-xs font-extrabold text-[#13202C]">
                <Users className="w-3.5 h-3.5 text-[#13202C]" />
                <span>عدد الركاب (سيارة ملاكي حتى 4)</span>
              </label>
              <div className="grid grid-cols-4 gap-1.5">
                {[1, 2, 3, 4].map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setPassengersCount(num)}
                    className={`py-2 rounded-xl border font-mono-nums text-xs font-extrabold cursor-pointer transition-colors ${
                      passengersCount === num
                        ? 'bg-[#13202C] text-white border-[#13202C]'
                        : 'bg-white text-slate-700 border-slate-300 hover:border-[#C86D24]'
                    }`}
                  >
                    {num}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="flex items-center gap-1.5 text-xs font-extrabold text-[#13202C]">
                <Phone className="w-3.5 h-3.5 text-emerald-600" />
                <span>رقم الهاتف للتواصل *</span>
              </label>
              <input
                type="tel"
                required
                dir="ltr"
                maxLength={25}
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="01xxxxxxxxx"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono-nums text-right focus:outline-none focus:border-[#C86D24]"
              />
            </div>
          </div>

          {/* Notes */}
          <div className="space-y-1.5">
            <label className="block text-xs font-extrabold text-[#13202C]">
              ملاحظات إضافية (اختياري)
            </label>
            <textarea
              rows={2}
              maxLength={500}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="مثال: يوجد 3 شنط سفر / نفضل سيارة واسعة ومكيّفة / موعد العودة في نفس اليوم..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm focus:outline-none focus:border-[#C86D24]"
            />
          </div>

          <ServicePaymentSelector
            paymentMethod={paymentMethod}
            onChangePaymentMethod={setPaymentMethod}
            transferState={transferDraft}
            onChangeTransferState={setTransferDraft}
            amountEgp={0}
            label="طريقة الدفع المفضلة للرحلة"
          />

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3.5 px-4 rounded-xl bg-[#13202C] hover:bg-[#C86D24] text-white text-sm font-extrabold transition-colors shadow-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>جاري إرسال الطلب للمشرفين...</span>
              </>
            ) : (
              <>
                <Send className="w-4 h-4" />
                <span>
                  {userUid
                    ? 'إرسال الطلب للمشرفين للتسعير الفوري'
                    : 'سجّل الدخول لإرسال طلب التوصيل للمحافظات'}
                </span>
              </>
            )}
          </button>
        </form>
      </div>

      {/* Right Column: Customer's Intercity Requests & Live Quotes / Bookings */}
      <div className="lg:col-span-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display text-base sm:text-lg font-extrabold text-[#13202C] flex items-center gap-2">
            <Car className="w-5 h-5 text-[#C86D24]" />
            <span>حجوزاتي وطلبات السفر للمحافظات</span>
          </h3>
          {quotedCount > 0 && (
            <span className="px-2.5 py-1 rounded-full bg-sky-600 text-white text-[11px] font-extrabold animate-pulse">
              {quotedCount} تسعيرة جاهزة لتأكيدك!
            </span>
          )}
        </div>

        {actionFeedback && (
          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <span>{actionFeedback}</span>
          </div>
        )}

        {!userUid ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center space-y-3">
            <p className="text-sm font-bold text-[#13202C]">
              سجّل الدخول لمتابعة تسعيراتك وحجوزات السفر للمحافظات
            </p>
            <button
              type="button"
              onClick={onRequestAuth}
              className="px-5 py-2.5 rounded-xl bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-xs font-extrabold cursor-pointer"
            >
              تسجيل الدخول الآن
            </button>
          </div>
        ) : loadingRequests ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-[#C86D24]" />
            <span>جاري تحميل طلبات التوصيل للمحافظات...</span>
          </div>
        ) : requests.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center space-y-2">
            <Compass className="w-8 h-8 text-slate-300 mx-auto" />
            <div className="text-sm font-bold text-slate-700">
              لا توجد طلبات توصيل للمحافظات بعد
            </div>
            <p className="text-xs text-slate-500">
              املأ بيانات رحلتك في النموذج المجاور وسيصلك رد المشرفين بالتسعيرة فوراً هنا.
            </p>
          </div>
        ) : (
          <div className="space-y-3.5">
            {requests.map((req) => {
              const statusMeta = CAR_INTERCITY_STATUS_META[req.status];
              const cancelPolicy = canCustomerCancelIntercityFree(req, nowMs);
              const isBusy = busyId === req.id;

              return (
                <div
                  key={req.id}
                  className={`rounded-2xl border bg-white p-4 sm:p-5 shadow-xs space-y-3.5 ${
                    req.status === 'quoted'
                      ? 'border-sky-400 ring-1 ring-sky-200'
                      : req.status === 'confirmed'
                        ? 'border-emerald-300'
                        : 'border-slate-200'
                  }`}
                >
                  {/* Top Row: Number + Status */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono-nums text-xs font-extrabold text-[#13202C] px-2 py-0.5 rounded bg-slate-100">
                        #{req.requestNumber}
                      </span>
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-amber-50 text-[#9A4E12] border border-amber-200">
                        {req.tripType === 'round_trip' ? 'ذهاب وعودة' : 'ذهاب فقط'}
                      </span>
                    </div>
                    <span
                      className={`text-[11px] font-extrabold px-2.5 py-1 rounded-lg border ${statusMeta.bgClass} ${statusMeta.textClass}`}
                    >
                      {statusMeta.label}
                    </span>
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

                  {/* Route & Schedule */}
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 space-y-2 text-xs">
                    <div className="flex flex-wrap items-center gap-2 font-extrabold text-sm text-[#13202C]">
                      <span className="text-emerald-700">{req.pickupLocation}</span>
                      <span className="text-slate-400">←</span>
                      <span className="text-[#C86D24]">{req.destinationGovernorate}</span>
                    </div>
                    {req.destinationDetails && (
                      <div className="text-slate-600">
                        الوجهة بالتفصيل: <strong>{req.destinationDetails}</strong>
                      </div>
                    )}
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-slate-600 pt-1">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-[#C86D24]" />
                        <strong>{formatArabicDateLabel(req.travelDate)}</strong>
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono-nums">
                        <Clock className="w-3.5 h-3.5 text-[#C86D24]" />
                        <strong>{req.travelTime}</strong>
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Users className="w-3.5 h-3.5 text-slate-500" />
                        <span>{req.passengersCount} راكب (ملاكي)</span>
                      </span>
                    </div>
                  </div>

                  {/* Live Trip Status Indicator once booking is confirmed or completed */}
                  {(req.status === 'confirmed' || req.status === 'completed') && (
                    <SanadCarTripStatusIndicator
                      mode="intercity"
                      viewerRole="customer"
                      intercityTrip={req}
                    />
                  )}

                  {/* Live GPS Safety Tracking Map for Confirmed Intercity Trips */}
                  {req.status === 'confirmed' && (() => {
                    const isActiveStage =
                      req.liveTripStage === 'on_the_way' ||
                      req.liveTripStage === 'driver_arrived' ||
                      req.liveTripStage === 'in_progress';
                    const hasDriverCoords =
                      typeof req.driverLat === 'number' &&
                      typeof req.driverLng === 'number' &&
                      (Math.abs(req.driverLat) > 0.01 || Math.abs(req.driverLng) > 0.01);
                    const mapOpen =
                      toggledMapIds[req.id] !== undefined
                        ? toggledMapIds[req.id]
                        : isActiveStage || hasDriverCoords;
                    const stageLabel =
                      req.liveTripStage === 'in_progress'
                        ? `الرحلة جارية إلى ${req.destinationGovernorate}`
                        : req.liveTripStage === 'driver_arrived'
                          ? 'الكابتن وصل لموقع الالتقاء'
                          : req.liveTripStage === 'on_the_way'
                            ? 'الكابتن في الطريق إليك'
                            : 'بانتظار بدء التحرك';

                    return (
                      <div className="space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#13202C] text-white px-3.5 py-2.5">
                          <div className="flex items-center gap-2 text-xs font-extrabold">
                            <Radio className="w-4 h-4 text-emerald-400 animate-pulse shrink-0" />
                            <span>تتبع السيارة المباشر للأمان</span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                setToggledMapIds((prev) => ({ ...prev, [req.id]: !mapOpen }))
                              }
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#13202C] text-[11px] font-extrabold cursor-pointer transition-colors"
                            >
                              <MapPin className="w-3.5 h-3.5" />
                              <span>{mapOpen ? 'إخفاء الخريطة' : 'تتبع على الخريطة'}</span>
                            </button>
                            <a
                              href={`https://wa.me/?text=${encodeURIComponent(
                                [
                                  `🛡️ أمان رحلة المحافظات على سند كار (#${req.requestNumber})`,
                                  `المسار: ${req.pickupLocation} ← ${req.destinationGovernorate}`,
                                  req.assignedDriverName
                                    ? `الكابتن: ${req.assignedDriverName} (${req.assignedDriverPhone || ''})`
                                    : '',
                                  req.assignedCarInfo ? `السيارة: ${req.assignedCarInfo}` : '',
                                  hasDriverCoords
                                    ? `موقع السيارة المباشر الآن: https://www.google.com/maps?q=${req.driverLat},${req.driverLng}`
                                    : '',
                                ]
                                  .filter(Boolean)
                                  .join('\n')
                              )}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-[11px] font-bold transition-colors"
                            >
                              <Share2 className="w-3.5 h-3.5" />
                              <span>مشاركة للأمان</span>
                            </a>
                          </div>
                        </div>

                        {mapOpen && (
                          <LiveVehicleTrackerMap
                            variant="intercity_car"
                            driverLocation={
                              hasDriverCoords
                                ? { lat: req.driverLat!, lng: req.driverLng! }
                                : null
                            }
                            driverName={
                              req.assignedDriverName
                                ? `كابتن ${req.assignedDriverName}`
                                : 'كابتن سند كار'
                            }
                            vehicleLabel={req.assignedCarInfo || ''}
                            statusLabel={stageLabel}
                            updatedAtMs={getTimestampMillis(
                              req.driverLastLocationAt ?? req.updatedAt
                            )}
                            heightClassName="h-[260px] sm:h-[300px]"
                          />
                        )}
                      </div>
                    );
                  })()}

                  {/* Quoted or Confirmed Total Price — ONLY shows customerTotalEgp (ZERO mention of 10% fee) */}
                  {req.customerTotalEgp > 0 && req.status !== 'cancelled' && (
                    <div className="p-3.5 rounded-xl bg-gradient-to-l from-[#13202C] to-[#1E3346] text-white flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="text-[11px] text-amber-300 font-bold">
                          إجمالي المطلوب دفعه للرحلة
                        </div>
                        <div className="font-mono-nums text-2xl font-extrabold mt-0.5">
                          {formatEGP(req.customerTotalEgp)}
                        </div>
                      </div>
                      <div className="text-[11px] text-slate-200 text-end">
                        <div>سيارة ملاكي خاصة ومكيّفة</div>
                        <div>شامل الرحلة بالكامل</div>
                      </div>
                    </div>
                  )}

                  {/* Supervisor Note */}
                  {req.supervisorNote && (
                    <div className="p-2.5 rounded-xl bg-sky-50 border border-sky-200 text-xs text-sky-950">
                      <strong className="text-sky-800">ملاحظة الإشراف:</strong> {req.supervisorNote}
                    </div>
                  )}

                  {/* Assigned Car & Captain Details */}
                  {req.assignedDriverName && (
                    <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="space-y-0.5">
                        <div className="text-[11px] font-bold text-emerald-800">
                          الكابتن والسيارة المخصصة
                        </div>
                        <div className="font-extrabold text-[#13202C]">
                          {req.assignedDriverName}
                          {req.assignedCarInfo ? ` — ${req.assignedCarInfo}` : ''}
                        </div>
                      </div>
                      {req.assignedDriverPhone && req.status === 'confirmed' && (
                        <div className="flex items-center gap-1.5">
                          <a
                            href={`tel:${req.assignedDriverPhone}`}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                          >
                            <Phone className="w-3.5 h-3.5" />
                            <span>اتصال</span>
                          </a>
                          <a
                            href={buildWhatsAppUrl(
                              req.assignedDriverPhone,
                              `مرحباً كابتن ${req.assignedDriverName}، بخصوص حجز سند كار للمحافظات رقم #${req.requestNumber} بتاريخ ${req.travelDate} الساعة ${req.travelTime} إلى ${req.destinationGovernorate}.`
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#25D366] hover:bg-[#1FB857] text-white font-bold"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span>واتساب</span>
                          </a>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Action Buttons for Quoted Status */}
                  {req.status === 'quoted' && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleConfirmBooking(req)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-60"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>تأكيد الحجز الآن</span>
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          setCancelConfirmId(cancelConfirmId === req.id ? null : req.id);
                          setCancelReason('');
                        }}
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold cursor-pointer"
                      >
                        <XCircle className="w-4 h-4" />
                        <span>إلغاء مجاني</span>
                      </button>
                    </div>
                  )}

                  {/* Action / 24h Policy for Pending or Confirmed */}
                  {req.status === 'pending_quote' && (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                      <span className="text-amber-800 font-semibold inline-flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5" />
                        تم إرسال طلبك للمشرفين — التسعيرة تصلك فوراً هنا
                      </span>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          setCancelConfirmId(cancelConfirmId === req.id ? null : req.id);
                          setCancelReason('');
                        }}
                        className="px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold cursor-pointer"
                      >
                        إلغاء الطلب
                      </button>
                    </div>
                  )}

                  {req.status === 'confirmed' && (!req.liveTripStage || req.liveTripStage === 'scheduled') && (
                    <div className="pt-1 space-y-2">
                      {cancelPolicy.allowed ? (
                        <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs">
                          <span className="text-emerald-900 font-bold">
                            إلغاء مجاني متاح (متبقي {cancelPolicy.hoursRemaining} ساعة على الموعد —
                            الحد المجاني 24 ساعة)
                          </span>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => {
                              setCancelConfirmId(cancelConfirmId === req.id ? null : req.id);
                              setCancelReason('');
                            }}
                            className="px-3 py-1.5 rounded-lg bg-white hover:bg-rose-50 text-rose-700 border border-rose-200 font-extrabold cursor-pointer"
                          >
                            إلغاء الحجز مجاناً
                          </button>
                        </div>
                      ) : (
                        <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900 font-semibold">
                          تبقّى أقل من 24 ساعة على موعد الرحلة — انتهت مهلة الإلغاء المجاني الذاتي،
                          لأي تعديل طارئ يرجى التواصل مع إشراف سند.
                        </div>
                      )}
                    </div>
                  )}

                  {/* Inline Cancellation Confirmation Box */}
                  {cancelConfirmId === req.id && (
                    <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 space-y-2">
                      <div className="text-xs font-extrabold text-rose-900">
                        تأكيد الإلغاء المجاني للحجز #{req.requestNumber}
                      </div>
                      <input
                        type="text"
                        maxLength={250}
                        value={cancelReason}
                        onChange={(e) => setCancelReason(e.target.value)}
                        placeholder="سبب الإلغاء (اختياري)..."
                        className="w-full px-3 py-2 rounded-lg border border-rose-200 bg-white text-xs"
                      />
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleCancelBooking(req)}
                          className="px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-60"
                        >
                          نعم، إلغاء الحجز مجاناً
                        </button>
                        <button
                          type="button"
                          onClick={() => setCancelConfirmId(null)}
                          className="px-3 py-2 rounded-lg bg-white text-slate-700 border border-slate-200 text-xs font-bold cursor-pointer"
                        >
                          تراجع
                        </button>
                      </div>
                    </div>
                  )}

                  {req.status === 'cancelled' && (
                    <div className="text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
                      {req.cancelledFreeWithin24hPolicy
                        ? 'تم الإلغاء مجاناً ضمن سياسة الـ 24 ساعة.'
                        : 'تم إلغاء الطلب.'}{' '}
                      {req.cancellationReason && <span>({req.cancellationReason})</span>}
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
