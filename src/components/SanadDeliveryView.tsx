import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Bike,
  CheckCircle2,
  Clock,
  MapPin,
  MessageCircle,
  Package,
  Phone,
  Send,
  ShieldCheck,
  Sparkles,
  Truck,
  User,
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
  ERRAND_APP_SERVICE_FEE_PERCENT,
  ERRAND_STATUS_META,
  ErrandDelivery,
  UserProfile,
} from '../types';
import { formatEGP } from '../utils/pricing';
import { buildWhatsAppUrl } from '../utils/whatsappMessages';
import { triggerHaptic } from '../utils/appExperience';
import type { PaymentMethod } from '../types';
import { ServicePaymentSelector } from './ServicePaymentSelector';
import { ServicePaymentStatusBadge } from './ServicePaymentStatusBadge';
import {
  DEFAULT_SERVICE_TRANSFER_DRAFT,
  ServiceTransferDraft,
  finalizeServicePaymentAfterBooking,
} from '../utils/servicePayments';

interface SanadDeliveryViewProps {
  userUid: string | null;
  userDisplayName: string | null;
  userProfile: UserProfile | null;
  onRequestAuth: () => void;
  onBackToStore: () => void;
  onOpenCourierPortal?: () => void;
  isCourier?: boolean;
  unreadCourierOrdersCount?: number;
}

function generateErrandNumber(): string {
  const randomPart = Math.floor(100000 + Math.random() * 900000);
  return `WSL-${randomPart}`;
}

function formatDateTimeAr(ts: unknown): string {
  const d =
    ts && typeof (ts as { toDate?: () => Date }).toDate === 'function'
      ? (ts as { toDate: () => Date }).toDate()
      : null;
  if (!d) return 'الآن';
  return d.toLocaleString('ar-EG', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

const PROGRESS_STEPS: { key: ErrandDelivery['status']; label: string }[] = [
  { key: 'pending_review', label: 'مراجعة الإشراف' },
  { key: 'assigned_to_courier', label: 'اختيار المندوب' },
  { key: 'courier_accepted', label: 'موافقة المندوب' },
  { key: 'in_transit', label: 'جاري التوصيل' },
  { key: 'delivered', label: 'تم التسليم' },
];

function getStepIndex(status: ErrandDelivery['status']): number {
  const idx = PROGRESS_STEPS.findIndex((s) => s.key === status);
  return idx;
}

export function SanadDeliveryView({
  userUid,
  userDisplayName,
  userProfile,
  onRequestAuth,
  onBackToStore,
  onOpenCourierPortal,
  isCourier = false,
  unreadCourierOrdersCount = 0,
}: SanadDeliveryViewProps) {
  const [itemNotes, setItemNotes] = useState('');
  const [recipientName, setRecipientName] = useState('');
  const [recipientPhone, setRecipientPhone] = useState('');
  const [recipientAddress, setRecipientAddress] = useState('');
  const [pickupAddress, setPickupAddress] = useState(userProfile?.detailedAddress || '');
  const [customerPhone, setCustomerPhone] = useState(userProfile?.phone || '');
  const [customerName, setCustomerName] = useState(
    userProfile?.fullName || userDisplayName || ''
  );

  const [submitting, setSubmitting] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cod');
  const [transferDraft, setTransferDraft] = useState<ServiceTransferDraft>(
    DEFAULT_SERVICE_TRANSFER_DRAFT
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

  const [myErrands, setMyErrands] = useState<ErrandDelivery[]>([]);
  const [errandsLoaded, setErrandsLoaded] = useState(false);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState('');

  // Keep pre-filled user fields synced when profile loads
  useEffect(() => {
    if (userProfile?.detailedAddress && !pickupAddress) {
      setPickupAddress(userProfile.detailedAddress);
    }
    if (userProfile?.phone && !customerPhone) {
      setCustomerPhone(userProfile.phone);
    }
    if ((userProfile?.fullName || userDisplayName) && !customerName) {
      setCustomerName(userProfile?.fullName || userDisplayName || '');
    }
  }, [userProfile, userDisplayName, pickupAddress, customerPhone, customerName]);

  // Real-time subscription to customer's own errand requests
  useEffect(() => {
    if (!userUid) {
      setMyErrands([]);
      setErrandsLoaded(true);
      return;
    }

    const q = query(
      collection(db, 'errandDeliveries'),
      where('customerId', '==', userUid)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: ErrandDelivery[] = snap.docs
          .map((d) => ({
            id: d.id,
            ...(d.data() as Omit<ErrandDelivery, 'id'>),
          }))
          .sort((a, b) => {
            const ta = (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            const tb = (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            return tb - ta;
          });
        setMyErrands(list);
        setErrandsLoaded(true);
      },
      (err) => {
        setErrandsLoaded(true);
        handleFirestoreError(err, OperationType.LIST, 'errandDeliveries');
      }
    );

    return () => unsub();
  }, [userUid]);

  // Automatically acknowledge unseen customer notifications when customer opens this page
  useEffect(() => {
    if (!userUid || myErrands.length === 0) return;
    const unacked = myErrands.filter(
      (e) =>
        e.customerNotified === false &&
        (e.status === 'courier_accepted' ||
          e.status === 'in_transit' ||
          e.status === 'delivered')
    );
    if (unacked.length === 0) return;
    for (const err of unacked) {
      updateDoc(doc(db, 'errandDeliveries', err.id), {
        customerNotified: true,
        updatedAt: serverTimestamp(),
      }).catch(() => {
        // Ignore silent ack failures
      });
    }
  }, [userUid, myErrands]);

  const activeErrandsCount = useMemo(
    () =>
      myErrands.filter(
        (e) => e.status !== 'delivered' && e.status !== 'cancelled'
      ).length,
    [myErrands]
  );

  async function handleSubmitErrand(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);

    if (!userUid) {
      onRequestAuth();
      return;
    }

    const cleanNotes = itemNotes.trim();
    const cleanRecName = recipientName.trim();
    const cleanRecPhone = recipientPhone.trim();
    const cleanRecAddress = recipientAddress.trim();
    const cleanPickup = pickupAddress.trim();
    const cleanCustPhone = customerPhone.trim();
    const cleanCustName = (customerName.trim() || userProfile?.fullName || userDisplayName || 'عميل سند').trim();

    if (cleanNotes.length < 3) {
      setFormError('يرجى كتابة تفاصيل الشيء المراد توصيله في الملاحظات (3 أحرف على الأقل).');
      return;
    }
    if (cleanRecName.length < 2) {
      setFormError('يرجى كتابة اسم الشخص أو الجهة المستلمة للطلب.');
      return;
    }
    if (cleanRecPhone.length < 7) {
      setFormError('يرجى كتابة رقم تليفون صحيح للمستلم.');
      return;
    }
    if (cleanRecAddress.length < 4) {
      setFormError('يرجى كتابة عنوان الشخص أو المكان المراد تسليمه بالتفصيل.');
      return;
    }
    if (cleanCustPhone.length < 7) {
      setFormError('يرجى كتابة رقم تليفونك ليتواصل معك المندوب عند الاستلام.');
      return;
    }

    setSubmitting(true);
    try {
      const ref = doc(collection(db, 'errandDeliveries'));
      const errandNumber = generateErrandNumber();

      await setDoc(ref, {
        errandNumber,
        customerId: userUid,
        customerName: cleanCustName.slice(0, 120),
        customerPhone: cleanCustPhone.slice(0, 25),
        paymentMethod,
        pickupAddress: cleanPickup.slice(0, 400),
        itemNotes: cleanNotes.slice(0, 1000),
        recipientName: cleanRecName.slice(0, 120),
        recipientPhone: cleanRecPhone.slice(0, 25),
        recipientAddress: cleanRecAddress.slice(0, 400),
        status: 'pending_review',
        deliveryFeeBase: 0,
        appServiceFeePercent: ERRAND_APP_SERVICE_FEE_PERCENT,
        appServiceFeeAmount: 0,
        finalCustomerFee: 0,
        assignedCourierId: '',
        assignedCourierName: '',
        assignedCourierPhone: '',
        assignedByUid: '',
        assignedByName: '',
        supervisorNote: '',
        cancellationReason: '',
        supervisorSeen: false,
        courierSeen: false,
        customerNotified: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const payOutcome = await finalizeServicePaymentAfterBooking({
        serviceType: 'errand',
        requestId: ref.id,
        requestNumber: errandNumber,
        customerId: userUid,
        customerName: cleanCustName.slice(0, 120),
        customerPhone: cleanCustPhone.slice(0, 25),
        customerEmail: userProfile?.email || '',
        customerAddress: cleanRecAddress.slice(0, 240),
        paymentMethod,
        amountEgp: 0,
        transferDraft,
      }).catch(() => ({} as { noticeAr?: string }));

      triggerHaptic('success');
      setTransferDraft(DEFAULT_SERVICE_TRANSFER_DRAFT);
      setFormSuccess(
        `تم إرسال طلب «سند وصلي طلب» بنجاح برقم ${errandNumber} — ${
          payOutcome.noticeAr || 'تم إشعار فريق الإشراف لاختيار أقرب مندوب وإبلاغك فوراً.'
        }`
      );
      setItemNotes('');
      setRecipientName('');
      setRecipientPhone('');
      setRecipientAddress('');
    } catch (err) {
      setFormError('تعذّر إرسال الطلب حالياً. تأكد من تسجيل الدخول وحاول مرة أخرى.');
      handleFirestoreError(err, OperationType.CREATE, 'errandDeliveries');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCancelErrand(errand: ErrandDelivery) {
    setCancellingId(errand.id);
    try {
      await updateDoc(doc(db, 'errandDeliveries', errand.id), {
        status: 'cancelled',
        cancellationReason: cancelReason.trim().slice(0, 250) || 'إلغاء بواسطة العميل',
        supervisorSeen: false,
        updatedAt: serverTimestamp(),
      });
      triggerHaptic('medium');
      setConfirmCancelId(null);
      setCancelReason('');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `errandDeliveries/${errand.id}`);
    } finally {
      setCancellingId(null);
    }
  }

  return (
    <div className="space-y-6 pb-8">
      {/* Top Breadcrumb / Back Action */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBackToStore}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-[#13202C] transition-colors cursor-pointer"
        >
          <ArrowRight className="w-4 h-4" />
          <span>العودة إلى المتجر</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          {activeErrandsCount > 0 && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-[#9A4E12] text-xs font-bold">
              <Truck className="w-3.5 h-3.5" />
              <span>لديك {activeErrandsCount} طلب توصيل قيد المتابعة</span>
            </span>
          )}
          {onOpenCourierPortal && (
            <button
              type="button"
              onClick={onOpenCourierPortal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#13202C] hover:bg-[#C86D24] text-white text-xs font-extrabold transition-colors cursor-pointer shadow-xs"
            >
              <Bike className="w-4 h-4 text-[#F59E0B]" />
              <span>{isCourier ? 'بوابة مندوب التوصيل' : 'انضم كمندوب توصيل'}</span>
              {isCourier && unreadCourierOrdersCount > 0 && (
                <span className="font-mono-nums text-[10px] font-extrabold px-1.5 py-0.5 rounded-full bg-rose-600 text-white leading-none">
                  {unreadCourierOrdersCount}
                </span>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Editorial Hero Header */}
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-l from-[#13202C] via-[#1B2F40] to-[#263C4E] text-white p-6 sm:p-8 border border-slate-800">
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-[#C86D24]/20 border border-[#C86D24]/40 text-[#FCD34D] text-xs font-extrabold">
              <Bike className="w-4 h-4" />
              <span>خدمة سند وصلي طلب · توصيل خاص خارج خدمات المتجر</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold leading-tight">
              وصّل أي طلب أو طرد لأي شخص أو مكان بكل أمان وسرعة
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              سواء أوراق مهمة، مفاتيح، أمانات، هدية أو طلب خاص خارج متجر سند — اكتب فقط تفاصيل الشيء المراد توصيله وبيانات المستلم، وسيقوم فريق الإشراف بتوجيه أقرب مندوب معتمد لتنفيذ المشوار فوراً.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2.5 shrink-0 lg:w-80">
            <div className="rounded-xl bg-white/10 border border-white/10 p-3 text-center">
              <Send className="w-4 h-4 text-[#F59E0B] mx-auto mb-1" />
              <div className="text-[11px] font-extrabold">1. اكتب الطلب</div>
              <div className="text-[10px] text-slate-300 mt-0.5">في أقل من دقيقة</div>
            </div>
            <div className="rounded-xl bg-white/10 border border-white/10 p-3 text-center">
              <ShieldCheck className="w-4 h-4 text-emerald-400 mx-auto mb-1" />
              <div className="text-[11px] font-extrabold">2. إشراف سند</div>
              <div className="text-[10px] text-slate-300 mt-0.5">يختار المندوب</div>
            </div>
            <div className="rounded-xl bg-white/10 border border-white/10 p-3 text-center">
              <Bike className="w-4 h-4 text-sky-300 mx-auto mb-1" />
              <div className="text-[11px] font-extrabold">3. توصيل آمن</div>
              <div className="text-[10px] text-slate-300 mt-0.5">متابعة لحظية</div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Split: Request Form + My Requests Live Tracker */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Request Form */}
        <section className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-xs space-y-5">
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 text-[#C86D24] flex items-center justify-center shrink-0">
                <Package className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-display text-base sm:text-lg font-extrabold text-[#13202C]">
                  طلب دليفري جديد (سند وصلي طلب)
                </h2>
                <p className="text-xs text-slate-500">
                  املأ تفاصيل الطلب وبيانات المستلم فقط وسنتواصل معك فوراً
                </p>
              </div>
            </div>
          </div>

          {!userUid ? (
            <div className="rounded-xl bg-amber-50/70 border border-amber-200 p-6 text-center space-y-3">
              <Sparkles className="w-8 h-8 text-[#C86D24] mx-auto" />
              <h3 className="font-display text-sm font-extrabold text-[#13202C]">
                سجّل دخولك لطلب دليفري عبر «سند وصلي طلب»
              </h3>
              <p className="text-xs text-slate-600 max-w-sm mx-auto">
                يلزم تسجيل الدخول بحسابك في سند لتأكيد بياناتك ومتابعة المندوب المكلف بتوصيل طلبك لحظة بلحظة.
              </p>
              <button
                type="button"
                onClick={onRequestAuth}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#13202C] hover:bg-[#C86D24] text-white text-xs font-extrabold transition-colors cursor-pointer"
              >
                <User className="w-4 h-4" />
                <span>تسجيل الدخول الآن</span>
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmitErrand} className="space-y-4">
              {/* Item / Notes */}
              <div>
                <label className="block text-xs font-extrabold text-[#13202C] mb-1.5">
                  الملاحظات — الشيء المراد توصيله *
                </label>
                <textarea
                  required
                  minLength={3}
                  maxLength={1000}
                  rows={3}
                  value={itemNotes}
                  onChange={(e) => setItemNotes(e.target.value)}
                  placeholder="مثال: ظرف أوراق مهم / شنطة أغراض / مفاتيح / طلب جاهز من محل كذا... اكتب أي تعليمات للمندوب"
                  className="w-full text-xs sm:text-sm px-3.5 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-xl focus:outline-none focus:border-[#C86D24] focus:bg-white transition-colors"
                />
              </div>

              {/* Recipient Details */}
              <div className="rounded-xl bg-[#F8F9FA] border border-slate-200/90 p-4 space-y-3.5">
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#13202C]">
                  <MapPin className="w-4 h-4 text-[#C86D24]" />
                  <span>بيانات الشخص أو المكان المراد تسليمه (إلى مين؟)</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      اسم المستلم / المكان *
                    </label>
                    <input
                      type="text"
                      required
                      minLength={2}
                      maxLength={120}
                      value={recipientName}
                      onChange={(e) => setRecipientName(e.target.value)}
                      placeholder="مثال: أ. محمد أحمد / مكتب الاستقبال"
                      className="w-full text-xs px-3 py-2.5 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      رقم تليفون المستلم *
                    </label>
                    <input
                      type="tel"
                      required
                      minLength={7}
                      maxLength={25}
                      dir="ltr"
                      value={recipientPhone}
                      onChange={(e) => setRecipientPhone(e.target.value)}
                      placeholder="01012345678"
                      className="w-full font-mono-nums text-xs text-right px-3 py-2.5 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    عنوان الشخص أو المكان المراد تسليمه بالتفصيل *
                  </label>
                  <input
                    type="text"
                    required
                    minLength={4}
                    maxLength={400}
                    value={recipientAddress}
                    onChange={(e) => setRecipientAddress(e.target.value)}
                    placeholder="المدينة / المنطقة / الشارع / رقم العمارة أو علامة مميزة"
                    className="w-full text-xs px-3 py-2.5 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
                  />
                </div>
              </div>

              {/* Sender / Pickup Contact */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    رقم تليفونك للتواصل *
                  </label>
                  <input
                    type="tel"
                    required
                    minLength={7}
                    maxLength={25}
                    dir="ltr"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="010XXXXXXXX"
                    className="w-full font-mono-nums text-xs text-right px-3 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    عنوان الاستلام منك (اختياري)
                  </label>
                  <input
                    type="text"
                    maxLength={400}
                    value={pickupAddress}
                    onChange={(e) => setPickupAddress(e.target.value)}
                    placeholder="مكان استلام الطلب منك"
                    className="w-full text-xs px-3 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
                  />
                </div>
              </div>

              <ServicePaymentSelector
                paymentMethod={paymentMethod}
                onChangePaymentMethod={setPaymentMethod}
                transferState={transferDraft}
                onChangeTransferState={setTransferDraft}
                amountEgp={0}
                label="طريقة دفع رسوم التوصيل"
              />

              {formError && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold px-3.5 py-2.5">
                  {formError}
                </div>
              )}

              {formSuccess && (
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold px-3.5 py-3 flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
                  <span>{formSuccess}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 py-3 px-5 rounded-xl bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-sm font-extrabold shadow-sm transition-colors disabled:opacity-50 cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span>{submitting ? 'جاري إرسال طلب الدليفري...' : 'إرسال طلب التوصيل للإشراف'}</span>
              </button>
            </form>
          )}
        </section>

        {/* Customer Errands Live Tracker */}
        <section className="lg:col-span-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base sm:text-lg font-extrabold text-[#13202C]">
                طلبات «وصلي طلب» الخاصة بك ({myErrands.length})
              </h2>
              <p className="text-xs text-slate-500">
                تحديث لحظي لحالة طلبك وبيانات المندوب فور تعيينه وموافقته
              </p>
            </div>
          </div>

          {!userUid ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-xs text-slate-500">
              سجّل دخولك لمتابعة طلبات التوصيل الخاصة بك هنا.
            </div>
          ) : !errandsLoaded ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-xs text-slate-500">
              جاري تحميل طلبات التوصيل الخاصة بك...
            </div>
          ) : myErrands.length === 0 ? (
            <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-8 text-center space-y-2">
              <Bike className="w-9 h-9 text-slate-300 mx-auto" />
              <div className="font-display text-sm font-bold text-[#13202C]">
                لا توجد طلبات توصيل خاصة حتى الآن
              </div>
              <p className="text-xs text-slate-500">
                املأ النموذج الجانبي لإرسال أول طلب توصيل خارجي عبر دليفري سند.
              </p>
            </div>
          ) : (
            <div className="space-y-3.5">
              {myErrands.map((errand) => {
                const meta = ERRAND_STATUS_META[errand.status] || ERRAND_STATUS_META.pending_review;
                const stepIdx = getStepIndex(errand.status);
                const canCancel =
                  errand.status === 'pending_review' ||
                  errand.status === 'assigned_to_courier';

                const courierWaUrl = errand.assignedCourierPhone
                  ? buildWhatsAppUrl(
                      errand.assignedCourierPhone,
                      `السلام عليكم كابتن ${errand.assignedCourierName}، بخصوص طلب سند وصلي طلب رقم ${errand.errandNumber}`
                    )
                  : '';

                return (
                  <div
                    key={errand.id}
                    className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-3.5 shadow-2xs"
                  >
                    {/* Header Row */}
                    <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono-nums text-sm font-extrabold text-[#13202C]">
                            {errand.errandNumber}
                          </span>
                          <span
                            className={`px-2.5 py-0.5 rounded-md text-[11px] font-bold border ${meta.bgClass} ${meta.textClass}`}
                          >
                            {meta.label}
                          </span>
                        </div>
                        <div className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                          <Clock className="w-3 h-3" />
                          <span>{formatDateTimeAr(errand.createdAt)}</span>
                        </div>
                        <ServicePaymentStatusBadge
                          serviceType="errand"
                          requestId={errand.id}
                          requestNumber={errand.errandNumber}
                          paymentMethod={errand.paymentMethod}
                          amountEgp={errand.finalCustomerFee}
                          customerId={errand.customerId}
                          customerName={errand.customerName}
                          customerPhone={errand.customerPhone}
                          customerEmail={userProfile?.email || ''}
                          customerAddress={errand.recipientAddress}
                        />
                      </div>

                      {/* ONLY show finalCustomerFee to the customer — 10% app fee stays completely invisible */}
                      {errand.finalCustomerFee > 0 ? (
                        <div className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-1.5 text-left shrink-0">
                          <div className="text-[10px] font-bold text-[#9A4E12]">
                            تكلفة التوصيل الإجمالية
                          </div>
                          <div className="font-mono-nums text-base font-extrabold text-[#C86D24]">
                            {formatEGP(errand.finalCustomerFee)}
                          </div>
                        </div>
                      ) : (
                        <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600 text-[11px] font-bold">
                          جاري تحديد تكلفة التوصيل
                        </span>
                      )}
                    </div>

                    {/* Progress Stepper (when not cancelled) */}
                    {errand.status !== 'cancelled' && (
                      <div className="grid grid-cols-5 gap-1">
                        {PROGRESS_STEPS.map((st, idx) => {
                          const done = idx <= stepIdx;
                          return (
                            <div key={st.key} className="space-y-1">
                              <div
                                className={`h-1.5 rounded-full transition-colors ${
                                  done ? 'bg-[#C86D24]' : 'bg-slate-200'
                                }`}
                              />
                              <div
                                className={`text-[10px] text-center leading-tight ${
                                  done ? 'font-bold text-[#13202C]' : 'text-slate-400'
                                }`}
                              >
                                {st.label}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Errand Details */}
                    <div className="rounded-xl bg-[#F8F9FA] border border-slate-200/70 p-3 space-y-2 text-xs">
                      <div>
                        <span className="font-bold text-[#13202C]">المراد توصيله: </span>
                        <span className="text-slate-700">{errand.itemNotes}</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-slate-600">
                        <span>
                          <strong className="text-[#13202C]">إلى:</strong> {errand.recipientName}
                        </span>
                        <span dir="ltr" className="font-mono-nums">
                          {errand.recipientPhone}
                        </span>
                      </div>
                      <div className="flex items-start gap-1.5 text-slate-600">
                        <MapPin className="w-3.5 h-3.5 text-[#C86D24] shrink-0 mt-0.5" />
                        <span>{errand.recipientAddress}</span>
                      </div>
                    </div>

                    {/* Assigned Courier Card */}
                    {errand.assignedCourierId && errand.assignedCourierName && (
                      <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 p-3 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-9 h-9 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
                            <Bike className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-[11px] font-bold text-emerald-800">
                              مندوب التوصيل المكلف
                            </div>
                            <div className="text-xs font-extrabold text-[#13202C] truncate">
                              {errand.assignedCourierName}
                            </div>
                          </div>
                        </div>

                        {errand.assignedCourierPhone && (
                          <div className="flex items-center gap-1.5 shrink-0">
                            <a
                              href={`tel:${errand.assignedCourierPhone}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#13202C] hover:bg-[#1E3142] text-white text-[11px] font-bold"
                            >
                              <Phone className="w-3.5 h-3.5 text-[#F59E0B]" />
                              <span>اتصال</span>
                            </a>
                            <a
                              href={courierWaUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              <span>واتساب</span>
                            </a>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Supervisor Note (if any) */}
                    {errand.supervisorNote && (
                      <div className="text-[11px] text-slate-600 bg-sky-50/70 border border-sky-200 rounded-lg px-3 py-2">
                        <strong className="text-sky-900">ملاحظة الإشراف: </strong>
                        {errand.supervisorNote}
                      </div>
                    )}

                    {errand.status === 'cancelled' && errand.cancellationReason && (
                      <div className="text-[11px] text-rose-800 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
                        <strong>سبب الإلغاء: </strong>
                        {errand.cancellationReason}
                      </div>
                    )}

                    {/* Customer Inline Cancel Flow */}
                    {canCancel && (
                      <div className="pt-1 border-t border-slate-100">
                        {confirmCancelId === errand.id ? (
                          <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 space-y-2.5">
                            <div className="text-xs font-bold text-rose-900">
                              هل تريد تأكيد إلغاء طلب التوصيل {errand.errandNumber}؟
                            </div>
                            <input
                              type="text"
                              maxLength={200}
                              value={cancelReason}
                              onChange={(e) => setCancelReason(e.target.value)}
                              placeholder="سبب الإلغاء (اختياري)..."
                              className="w-full text-xs px-3 py-2 bg-white border border-rose-200 rounded-lg focus:outline-none focus:border-rose-400"
                            />
                            <div className="flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setConfirmCancelId(null);
                                  setCancelReason('');
                                }}
                                className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                              >
                                تراجع
                              </button>
                              <button
                                type="button"
                                disabled={cancellingId === errand.id}
                                onClick={() => void handleCancelErrand(errand)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                                <span>
                                  {cancellingId === errand.id ? 'جاري الإلغاء...' : 'تأكيد الإلغاء'}
                                </span>
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex justify-end">
                            <button
                              type="button"
                              onClick={() => {
                                setConfirmCancelId(errand.id);
                                setCancelReason('');
                              }}
                              className="inline-flex items-center gap-1 text-xs font-bold text-rose-700 hover:text-rose-800 cursor-pointer"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              <span>إلغاء الطلب</span>
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
