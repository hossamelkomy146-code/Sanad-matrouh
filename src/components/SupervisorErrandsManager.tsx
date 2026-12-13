import { useEffect, useMemo, useState } from 'react';
import {
  Award,
  BellRing,
  Bike,
  CalendarDays,
  CheckCircle2,
  Clock,
  Coins,
  LocateFixed,
  MapPin,
  MessageCircle,
  Phone,
  Search,
  Send,
  Truck,
  User,
  UserPlus,
  XCircle,
} from 'lucide-react';
import { collection, doc, limit, onSnapshot, query, serverTimestamp, updateDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  Courier,
  CourierHrAdjustment,
  CourierLeaveRequest,
  ERRAND_APP_SERVICE_FEE_PERCENT,
  ERRAND_STATUS_META,
  ErrandDelivery,
  ErrandDeliveryStatus,
  Order,
  calculateErrandFeeBreakdown,
} from '../types';
import { formatEGP } from '../utils/pricing';
import { buildWhatsAppUrl } from '../utils/whatsappMessages';
import {
  DeliveryCourierApplicationsPanel,
  DeliveryCourierHrAdjustmentsPanel,
  DeliveryCourierLeavesPanel,
  DeliveryTrackingPanel,
  isCourierOnApprovedLeaveToday,
} from './DeliverySupervisorFleetPanels';

interface SupervisorErrandsManagerProps {
  operatorUid: string;
  operatorName: string;
  errands: ErrandDelivery[];
  couriers: Courier[];
  orders?: Order[];
}

function formatDateTimeAr(ts: unknown): string {
  const d =
    ts && typeof (ts as { toDate?: () => Date }).toDate === 'function'
      ? (ts as { toDate: () => Date }).toDate()
      : null;
  if (!d) return '—';
  return d.toLocaleString('ar-EG', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function SupervisorErrandsManager({
  operatorUid,
  operatorName,
  errands,
  couriers,
  orders = [],
}: SupervisorErrandsManagerProps) {
  const [subTab, setSubTab] = useState<
    'errands' | 'tracking' | 'applications' | 'leaves' | 'hr_adjustments'
  >('errands');
  const [statusFilter, setStatusFilter] = useState<
    'all' | 'pending_review' | 'assigned_to_courier' | 'active' | 'delivered' | 'cancelled'
  >('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Live Delivery Supervisor collections: Courier Leaves & HR Adjustments
  const [courierLeaves, setCourierLeaves] = useState<CourierLeaveRequest[]>([]);
  const [hrAdjustments, setHrAdjustments] = useState<CourierHrAdjustment[]>([]);

  useEffect(() => {
    const unsubLeaves = onSnapshot(
      query(collection(db, 'courierLeaveRequests'), limit(200)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<CourierLeaveRequest, 'id'>) }))
          .sort((a, b) => {
            const ta = (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            const tb = (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            return tb - ta;
          });
        setCourierLeaves(list);
      },
      () => {}
    );
    const unsubAdj = onSnapshot(
      query(collection(db, 'courierHrAdjustments'), limit(200)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<CourierHrAdjustment, 'id'>) }))
          .sort((a, b) => {
            const ta = (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            const tb = (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            return tb - ta;
          });
        setHrAdjustments(list);
      },
      () => {}
    );
    return () => {
      unsubLeaves();
      unsubAdj();
    };
  }, []);

  // Per-errand draft controls
  const [selectedCourierMap, setSelectedCourierMap] = useState<Record<string, string>>({});
  const [baseFeeDraftMap, setBaseFeeDraftMap] = useState<Record<string, string>>({});
  const [noteDraftMap, setNoteDraftMap] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);

  const activeCouriers = useMemo(
    () => couriers.filter((c) => c.active),
    [couriers]
  );
  const pendingCourierAppsCount = useMemo(
    () => couriers.filter((c) => c.status === 'pending').length,
    [couriers]
  );
  const pendingLeavesCount = useMemo(
    () => courierLeaves.filter((l) => l.status === 'pending').length,
    [courierLeaves]
  );
  const pendingHrCount = useMemo(
    () => hrAdjustments.filter((a) => a.status === 'pending_hr').length,
    [hrAdjustments]
  );

  const kpis = useMemo(() => {
    const pendingReview = errands.filter((e) => e.status === 'pending_review').length;
    const waitingCourier = errands.filter((e) => e.status === 'assigned_to_courier').length;
    const inProgress = errands.filter(
      (e) => e.status === 'courier_accepted' || e.status === 'in_transit'
    ).length;
    const delivered = errands.filter((e) => e.status === 'delivered');
    const deliveredAppFee = delivered.reduce(
      (sum, e) => sum + (Number(e.appServiceFeeAmount) || 0),
      0
    );
    const totalNonCancelledAppFee = errands
      .filter((e) => e.status !== 'cancelled')
      .reduce((sum, e) => sum + (Number(e.appServiceFeeAmount) || 0), 0);

    return {
      total: errands.length,
      pendingReview,
      waitingCourier,
      inProgress,
      deliveredCount: delivered.length,
      deliveredAppFee: Math.round(deliveredAppFee * 100) / 100,
      totalNonCancelledAppFee: Math.round(totalNonCancelledAppFee * 100) / 100,
    };
  }, [errands]);

  const filteredErrands = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return errands.filter((e) => {
      if (statusFilter === 'pending_review' && e.status !== 'pending_review') return false;
      if (statusFilter === 'assigned_to_courier' && e.status !== 'assigned_to_courier') return false;
      if (
        statusFilter === 'active' &&
        e.status !== 'courier_accepted' &&
        e.status !== 'in_transit'
      ) {
        return false;
      }
      if (statusFilter === 'delivered' && e.status !== 'delivered') return false;
      if (statusFilter === 'cancelled' && e.status !== 'cancelled') return false;

      if (!q) return true;
      return (
        e.errandNumber.toLowerCase().includes(q) ||
        e.customerName.toLowerCase().includes(q) ||
        e.customerPhone.includes(q) ||
        e.recipientName.toLowerCase().includes(q) ||
        e.recipientPhone.includes(q) ||
        e.recipientAddress.toLowerCase().includes(q) ||
        e.itemNotes.toLowerCase().includes(q) ||
        e.assignedCourierName.toLowerCase().includes(q)
      );
    });
  }, [errands, statusFilter, searchQuery]);

  async function handleAssignCourier(errand: ErrandDelivery) {
    setFeedback(null);
    setErrorMsg(null);

    const courierId = selectedCourierMap[errand.id] ?? errand.assignedCourierId ?? '';
    const courier = activeCouriers.find((c) => c.id === courierId);
    if (!courier) {
      setErrorMsg('يرجى اختيار مندوب نشط ومعتمد أولاً قبل إرسال التنبيه.');
      return;
    }

    const rawBase =
      baseFeeDraftMap[errand.id] !== undefined
        ? Number(baseFeeDraftMap[errand.id])
        : errand.deliveryFeeBase;

    if (!Number.isFinite(rawBase) || rawBase <= 0 || rawBase > 50000) {
      setErrorMsg('يرجى إدخال سعر التوصيل الأساسي بشكل صحيح (أكبر من 0 ج.م).');
      return;
    }

    const breakdown = calculateErrandFeeBreakdown(rawBase);
    const noteText =
      noteDraftMap[errand.id] !== undefined
        ? noteDraftMap[errand.id].trim()
        : errand.supervisorNote;

    setBusyId(errand.id);
    try {
      await updateDoc(doc(db, 'errandDeliveries', errand.id), {
        status: 'assigned_to_courier',
        deliveryFeeBase: breakdown.deliveryFeeBase,
        appServiceFeeAmount: breakdown.appServiceFeeAmount,
        finalCustomerFee: breakdown.finalCustomerFee,
        assignedCourierId: courier.id,
        assignedCourierName: courier.name.slice(0, 120),
        assignedCourierPhone: (courier.phone || '').slice(0, 25),
        assignedByUid: operatorUid,
        assignedByName: (operatorName || 'الإشراف').slice(0, 120),
        supervisorNote: noteText.slice(0, 400),
        supervisorSeen: true,
        courierSeen: false,
        customerNotified: false,
        assignedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      setFeedback(
        `تم تعيين المندوب «${courier.name}» للطلب ${errand.errandNumber} وإرسال تنبيه فوري له بالموافقة (سعر التوصيل ${formatEGP(
          breakdown.deliveryFeeBase
        )} + ${ERRAND_APP_SERVICE_FEE_PERCENT}% رسوم التطبيق الأوتوماتيك = ${formatEGP(
          breakdown.finalCustomerFee
        )} للعميل).`
      );
    } catch (err) {
      setErrorMsg('تعذر تعيين المندوب وتحديث الطلب.');
      handleFirestoreError(err, OperationType.UPDATE, `errandDeliveries/${errand.id}`);
    } finally {
      setBusyId(null);
    }
  }

  async function handleQuickStatus(
    errand: ErrandDelivery,
    nextStatus: ErrandDeliveryStatus,
    reason?: string
  ) {
    setFeedback(null);
    setErrorMsg(null);
    setBusyId(errand.id);
    try {
      const payload: Record<string, unknown> = {
        status: nextStatus,
        supervisorSeen: true,
        updatedAt: serverTimestamp(),
      };
      if (nextStatus === 'delivered') {
        payload.deliveredAt = serverTimestamp();
        payload.customerNotified = false;
      }
      if (nextStatus === 'cancelled') {
        payload.cancellationReason = (reason || 'ملغي من الإشراف').slice(0, 250);
      }
      await updateDoc(doc(db, 'errandDeliveries', errand.id), payload);
      setConfirmCancelId(null);
      setFeedback(`تم تحديث حالة الطلب ${errand.errandNumber} إلى «${ERRAND_STATUS_META[nextStatus].label}».`);
    } catch (err) {
      setErrorMsg('تعذر تحديث حالة الطلب.');
      handleFirestoreError(err, OperationType.UPDATE, `errandDeliveries/${errand.id}`);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="bg-gradient-to-l from-[#13202C] to-[#1E3346] text-white rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-xl bg-[#C86D24] text-white flex items-center justify-center shrink-0">
            <Bike className="w-6 h-6" />
          </div>
          <div>
            <h2 className="font-display text-lg font-extrabold">
              لوحة مشرف قسم الدليفري والتوصيل
            </h2>
            <p className="text-xs text-slate-300 mt-0.5">
              تتبع المناديب وبياناتهم المباشرة · توزيع المشاوير والطلبات · قبول المناديب الجدد · اعتماد إجازات الدليفري · ورفع الحوافز والخصومات للـ HR.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="px-3.5 py-2 rounded-xl bg-white/10 border border-white/15 text-xs">
            <div className="text-slate-300">المناديب النشطون</div>
            <div className="font-mono-nums text-lg font-extrabold text-[#FCD34D]">
              {activeCouriers.length} مندوب
            </div>
          </div>
          <div className="px-3.5 py-2 rounded-xl bg-white/10 border border-white/15 text-xs">
            <div className="text-slate-300">متصل الآن</div>
            <div className="font-mono-nums text-lg font-extrabold text-emerald-300">
              {activeCouriers.filter((c) => c.isOnline).length}
            </div>
          </div>
        </div>
      </div>

      {/* Department Sub-Tabs */}
      <div className="flex flex-wrap items-center gap-2 bg-white p-2 rounded-2xl border border-slate-200">
        <button
          type="button"
          onClick={() => {
            setSubTab('errands');
            setFeedback(null);
            setErrorMsg(null);
          }}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
            subTab === 'errands'
              ? 'bg-[#13202C] text-white'
              : 'text-slate-700 hover:bg-slate-100'
          }`}
        >
          <Bike className="w-3.5 h-3.5" />
          <span>توزيع المشاوير ({errands.length})</span>
          {kpis.pendingReview > 0 && (
            <span className="font-mono-nums px-1.5 py-0.5 rounded-full bg-[#C86D24] text-white text-[10px] leading-none">
              {kpis.pendingReview}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            setSubTab('tracking');
            setFeedback(null);
            setErrorMsg(null);
          }}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
            subTab === 'tracking'
              ? 'bg-[#13202C] text-white'
              : 'text-slate-700 hover:bg-slate-100'
          }`}
        >
          <LocateFixed className="w-3.5 h-3.5" />
          <span>تتبع وبيانات المناديب ({activeCouriers.length})</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setSubTab('applications');
            setFeedback(null);
            setErrorMsg(null);
          }}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
            subTab === 'applications'
              ? 'bg-[#13202C] text-white'
              : 'text-slate-700 hover:bg-slate-100'
          }`}
        >
          <UserPlus className="w-3.5 h-3.5" />
          <span>طلبات دليفري جديد</span>
          {pendingCourierAppsCount > 0 && (
            <span className="font-mono-nums px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px] leading-none">
              {pendingCourierAppsCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            setSubTab('leaves');
            setFeedback(null);
            setErrorMsg(null);
          }}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
            subTab === 'leaves'
              ? 'bg-[#13202C] text-white'
              : 'text-slate-700 hover:bg-slate-100'
          }`}
        >
          <CalendarDays className="w-3.5 h-3.5" />
          <span>إجازات المناديب</span>
          {pendingLeavesCount > 0 && (
            <span className="font-mono-nums px-1.5 py-0.5 rounded-full bg-amber-600 text-white text-[10px] leading-none">
              {pendingLeavesCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            setSubTab('hr_adjustments');
            setFeedback(null);
            setErrorMsg(null);
          }}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
            subTab === 'hr_adjustments'
              ? 'bg-[#13202C] text-white'
              : 'text-slate-700 hover:bg-slate-100'
          }`}
        >
          <Award className="w-3.5 h-3.5" />
          <span>الحوافز والخصومات (HR)</span>
          {pendingHrCount > 0 && (
            <span className="font-mono-nums px-1.5 py-0.5 rounded-full bg-indigo-600 text-white text-[10px] leading-none">
              {pendingHrCount}
            </span>
          )}
        </button>
      </div>

      {feedback && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold px-4 py-3">
          {feedback}
        </div>
      )}
      {errorMsg && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold px-4 py-3">
          {errorMsg}
        </div>
      )}

      {subTab === 'tracking' && (
        <DeliveryTrackingPanel
          couriers={couriers}
          orders={orders}
          errands={errands}
          leaves={courierLeaves}
          onFeedback={(msg) => {
            setErrorMsg(null);
            setFeedback(msg);
          }}
          onError={(msg) => {
            setFeedback(null);
            setErrorMsg(msg);
          }}
        />
      )}

      {subTab === 'applications' && (
        <DeliveryCourierApplicationsPanel
          operatorUid={operatorUid}
          couriers={couriers}
          onFeedback={(msg) => {
            setErrorMsg(null);
            setFeedback(msg);
          }}
          onError={(msg) => {
            setFeedback(null);
            setErrorMsg(msg);
          }}
        />
      )}

      {subTab === 'leaves' && (
        <DeliveryCourierLeavesPanel
          operatorUid={operatorUid}
          operatorName={operatorName}
          leaves={courierLeaves}
          onFeedback={(msg) => {
            setErrorMsg(null);
            setFeedback(msg);
          }}
          onError={(msg) => {
            setFeedback(null);
            setErrorMsg(msg);
          }}
        />
      )}

      {subTab === 'hr_adjustments' && (
        <DeliveryCourierHrAdjustmentsPanel
          operatorUid={operatorUid}
          operatorName={operatorName}
          couriers={couriers}
          adjustments={hrAdjustments}
          onFeedback={(msg) => {
            setErrorMsg(null);
            setFeedback(msg);
          }}
          onError={(msg) => {
            setFeedback(null);
            setErrorMsg(msg);
          }}
        />
      )}

      {subTab === 'errands' && (
        <>
      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="bg-white border border-slate-200 rounded-xl p-3.5">
          <div className="text-[11px] font-semibold text-slate-500">بانتظار مراجعة الإشراف</div>
          <div className="font-mono-nums text-2xl font-extrabold text-[#C86D24] mt-1">
            {kpis.pendingReview}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-3.5">
          <div className="text-[11px] font-semibold text-slate-500">بانتظار موافقة المندوب</div>
          <div className="font-mono-nums text-2xl font-extrabold text-indigo-700 mt-1">
            {kpis.waitingCourier}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-3.5">
          <div className="text-[11px] font-semibold text-slate-500">قيد التوصيل الآن</div>
          <div className="font-mono-nums text-2xl font-extrabold text-teal-700 mt-1">
            {kpis.inProgress}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-3.5">
          <div className="text-[11px] font-semibold text-slate-500">تم التسليم</div>
          <div className="font-mono-nums text-2xl font-extrabold text-emerald-700 mt-1">
            {kpis.deliveredCount}
          </div>
        </div>
        <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-3.5 col-span-2 lg:col-span-1">
          <div className="flex items-center justify-between text-[11px] font-bold text-[#9A4E12]">
            <span>رسوم التطبيق (10%)</span>
            <Coins className="w-3.5 h-3.5 text-[#C86D24]" />
          </div>
          <div className="font-mono-nums text-xl font-extrabold text-[#13202C] mt-1">
            {formatEGP(kpis.totalNonCancelledAppFee)}
          </div>
          <div className="text-[10px] text-slate-600">
            مُحقّق (مُسلّم): {formatEGP(kpis.deliveredAppFee)}
          </div>
        </div>
      </div>

      {/* Filters + Search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              ['all', `الكل (${errands.length})`],
              ['pending_review', `جديد للإشراف (${kpis.pendingReview})`],
              ['assigned_to_courier', `بانتظار المندوب (${kpis.waitingCourier})`],
              ['active', `قيد التنفيذ (${kpis.inProgress})`],
              ['delivered', `تم التسليم (${kpis.deliveredCount})`],
              ['cancelled', 'ملغي'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setStatusFilter(key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                statusFilter === key
                  ? 'bg-[#13202C] text-white border-[#13202C]'
                  : 'bg-white text-slate-600 border-slate-200 hover:border-[#C86D24]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="بحث برقم الطلب، العميل، المستلم، المندوب..."
            className="w-full text-xs pr-9 pl-3 py-2 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
          />
        </div>
      </div>

      {/* Errands List */}
      {filteredErrands.length === 0 ? (
        <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-10 text-center space-y-2">
          <Bike className="w-9 h-9 text-slate-300 mx-auto" />
          <div className="font-display text-sm font-bold text-[#13202C]">
            لا توجد طلبات في هذا التصنيف حالياً
          </div>
          <p className="text-xs text-slate-500">
            عندما يرسل أي عميل طلباً عبر «سند وصلي طلب» سيظهر هنا فوراً مع تنبيه صوتي.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredErrands.map((errand) => {
            const statusMeta =
              ERRAND_STATUS_META[errand.status] || ERRAND_STATUS_META.pending_review;
            const currentCourierId =
              selectedCourierMap[errand.id] ?? errand.assignedCourierId ?? '';
            const currentBaseFeeStr =
              baseFeeDraftMap[errand.id] ??
              (errand.deliveryFeeBase > 0 ? String(errand.deliveryFeeBase) : '');
            const currentNote = noteDraftMap[errand.id] ?? errand.supervisorNote ?? '';
            const previewBreakdown = calculateErrandFeeBreakdown(Number(currentBaseFeeStr) || 0);
            const isNewPending = errand.status === 'pending_review';
            const canAssignOrReassign =
              errand.status === 'pending_review' ||
              errand.status === 'assigned_to_courier';

            const assignedCourierWa =
              errand.assignedCourierPhone
                ? buildWhatsAppUrl(
                    errand.assignedCourierPhone,
                    `مرحباً كابتن ${errand.assignedCourierName} — لديك طلب جديد من خدمة (سند وصلي طلب) رقم ${errand.errandNumber}\nالمراد توصيله: ${errand.itemNotes}\nالمستلم: ${errand.recipientName} (${errand.recipientPhone})\nالعنوان: ${errand.recipientAddress}\nالمبلغ المطلوب تحصيله: ${formatEGP(errand.finalCustomerFee)}\nيرجى فتح حساب المندوب في سند للموافقة على الطلب.`
                  )
                : '';

            return (
              <div
                key={errand.id}
                className={`bg-white rounded-2xl border p-4 sm:p-5 space-y-4 ${
                  isNewPending
                    ? 'border-amber-400 ring-2 ring-amber-400/20'
                    : 'border-slate-200'
                }`}
              >
                {/* Top Strip */}
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono-nums text-base font-extrabold text-[#13202C]">
                        {errand.errandNumber}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-md text-[11px] font-bold border ${statusMeta.bgClass} ${statusMeta.textClass}`}
                      >
                        {statusMeta.label}
                      </span>
                      {isNewPending && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-600 text-white text-[10px] font-extrabold">
                          <BellRing className="w-3 h-3" />
                          <span>بانتظار اختيار مندوب</span>
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        <span>{formatDateTimeAr(errand.createdAt)}</span>
                      </span>
                      {errand.assignedCourierName && (
                        <span className="inline-flex items-center gap-1 text-emerald-800 font-bold">
                          <Truck className="w-3 h-3" />
                          <span>المندوب: {errand.assignedCourierName}</span>
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Fee Summary Box (Internal Admin View) */}
                  {errand.finalCustomerFee > 0 && (
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <div className="px-3 py-1.5 rounded-lg bg-[#F8F9FA] border border-slate-200">
                        <div className="text-[10px] text-slate-500">سعر التوصيل</div>
                        <div className="font-mono-nums font-bold text-[#13202C]">
                          {formatEGP(errand.deliveryFeeBase)}
                        </div>
                      </div>
                      <div className="px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200">
                        <div className="text-[10px] text-emerald-700 font-bold">
                          رسوم التطبيق 10% (مخفية)
                        </div>
                        <div className="font-mono-nums font-extrabold text-emerald-800">
                          +{formatEGP(errand.appServiceFeeAmount)}
                        </div>
                      </div>
                      <div className="px-3 py-1.5 rounded-lg bg-amber-50 border border-amber-200">
                        <div className="text-[10px] text-[#9A4E12] font-bold">
                          الإجمالي للعميل
                        </div>
                        <div className="font-mono-nums font-extrabold text-[#C86D24]">
                          {formatEGP(errand.finalCustomerFee)}
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Details Grid: Customer & Errand + Recipient */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5 text-xs">
                  <div className="rounded-xl bg-[#F8F9FA] border border-slate-200/80 p-3.5 space-y-2">
                    <div className="font-extrabold text-[#13202C] flex items-center gap-1.5">
                      <User className="w-4 h-4 text-[#C86D24]" />
                      <span>العميل وتفاصيل الملاحظات</span>
                    </div>
                    <div className="text-slate-700">
                      <strong>{errand.customerName}</strong> ·{' '}
                      <a
                        href={`tel:${errand.customerPhone}`}
                        dir="ltr"
                        className="font-mono-nums font-bold text-[#C86D24] hover:underline"
                      >
                        {errand.customerPhone}
                      </a>
                    </div>
                    {errand.pickupAddress && (
                      <div className="text-slate-600">
                        <strong className="text-[#13202C]">عنوان الاستلام: </strong>
                        {errand.pickupAddress}
                      </div>
                    )}
                    <div className="bg-white border border-slate-200 rounded-lg p-2.5 text-slate-800 leading-relaxed">
                      <div className="text-[10px] font-bold text-slate-400 mb-0.5">
                        الشيء المراد توصيله (ملاحظات العميل):
                      </div>
                      {errand.itemNotes}
                    </div>
                  </div>

                  <div className="rounded-xl bg-amber-50/40 border border-amber-200/80 p-3.5 space-y-2">
                    <div className="font-extrabold text-[#13202C] flex items-center gap-1.5">
                      <MapPin className="w-4 h-4 text-[#C86D24]" />
                      <span>المستلم ومكان التسليم</span>
                    </div>
                    <div className="text-slate-800">
                      <strong>إلى:</strong> {errand.recipientName}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <a
                        href={`tel:${errand.recipientPhone}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#13202C] text-white text-[11px] font-bold"
                      >
                        <Phone className="w-3 h-3 text-[#F59E0B]" />
                        <span dir="ltr" className="font-mono-nums">
                          {errand.recipientPhone}
                        </span>
                      </a>
                      <a
                        href={buildWhatsAppUrl(
                          errand.customerPhone,
                          `مرحباً ${errand.customerName}، معك إشراف سند بخصوص طلب (سند وصلي طلب) رقم ${errand.errandNumber}`
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold"
                      >
                        <MessageCircle className="w-3 h-3" />
                        <span>واتساب العميل</span>
                      </a>
                    </div>
                    <div className="bg-white border border-amber-200/70 rounded-lg p-2.5 text-slate-700 leading-relaxed">
                      {errand.recipientAddress}
                    </div>
                  </div>
                </div>

                {/* Supervisor Assignment & Automatic 10% Fee Panel */}
                {canAssignOrReassign && (
                  <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-3">
                    <div className="text-xs font-extrabold text-[#13202C]">
                      تسعير التوصيل واختيار المندوب (يُرسل تنبيه فوري للمندوب بالموافقة)
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">
                          اختيار الدليفري *
                        </label>
                        <select
                          value={currentCourierId}
                          onChange={(e) =>
                            setSelectedCourierMap((prev) => ({
                              ...prev,
                              [errand.id]: e.target.value,
                            }))
                          }
                          className="w-full text-xs px-3 py-2.5 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
                        >
                          <option value="">-- اختر مندوباً نشطاً --</option>
                          {activeCouriers.map((c) => {
                            const onLeave = isCourierOnApprovedLeaveToday(c.id, courierLeaves);
                            const statusBadge = onLeave
                              ? ' [في إجازة اليوم]'
                              : c.isOnline
                                ? ' [متصل الآن]'
                                : '';
                            return (
                              <option key={c.id} value={c.id}>
                                {c.name} {c.zone ? `(${c.zone})` : ''} — {c.phone}
                                {statusBadge}
                              </option>
                            );
                          })}
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">
                          سعر التوصيل الأساسي (ج.م) *
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={50000}
                          step="0.5"
                          value={currentBaseFeeStr}
                          onChange={(e) =>
                            setBaseFeeDraftMap((prev) => ({
                              ...prev,
                              [errand.id]: e.target.value,
                            }))
                          }
                          placeholder="مثال: 50"
                          className="w-full font-mono-nums text-xs px-3 py-2.5 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">
                          ملاحظة للمندوب / العميل (اختياري)
                        </label>
                        <input
                          type="text"
                          maxLength={400}
                          value={currentNote}
                          onChange={(e) =>
                            setNoteDraftMap((prev) => ({
                              ...prev,
                              [errand.id]: e.target.value,
                            }))
                          }
                          placeholder="أي تعليمات إضافية..."
                          className="w-full text-xs px-3 py-2.5 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
                        />
                      </div>
                    </div>

                    {/* Automatic 10% Breakdown Preview */}
                    {previewBreakdown.deliveryFeeBase > 0 && (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-emerald-50/80 border border-emerald-200 px-3.5 py-2 text-xs">
                        <div className="flex flex-wrap items-center gap-3">
                          <span className="text-slate-700">
                            سعر التوصيل:{' '}
                            <strong className="font-mono-nums text-[#13202C]">
                              {formatEGP(previewBreakdown.deliveryFeeBase)}
                            </strong>
                          </span>
                          <span className="text-emerald-800 font-bold">
                            + رسوم خدمة التطبيق 10% (أوتوماتيك وغير مرئية للعميل):{' '}
                            <strong className="font-mono-nums">
                              {formatEGP(previewBreakdown.appServiceFeeAmount)}
                            </strong>
                          </span>
                        </div>
                        <span className="font-extrabold text-[#C86D24]">
                          السعر النهائي للعميل:{' '}
                          <span className="font-mono-nums">
                            {formatEGP(previewBreakdown.finalCustomerFee)}
                          </span>
                        </span>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={busyId === errand.id}
                          onClick={() => void handleAssignCourier(errand)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-xs font-extrabold transition-colors disabled:opacity-50 cursor-pointer"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>
                            {busyId === errand.id
                              ? 'جاري التعيين...'
                              : errand.assignedCourierId
                                ? 'تحديث السعر / إعادة التعيين وإرسال تنبيه'
                                : 'تعيين المندوب وإرسال تنبيه بالموافقة'}
                          </span>
                        </button>

                        {assignedCourierWa && (
                          <a
                            href={assignedCourierWa}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span>إشعار المندوب واتساب</span>
                          </a>
                        )}
                      </div>

                      {confirmCancelId === errand.id ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setConfirmCancelId(null)}
                            className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-bold text-slate-600 cursor-pointer"
                          >
                            تراجع
                          </button>
                          <button
                            type="button"
                            disabled={busyId === errand.id}
                            onClick={() =>
                              void handleQuickStatus(errand, 'cancelled', 'ملغي بواسطة الإشراف')
                            }
                            className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
                          >
                            تأكيد الإلغاء
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmCancelId(errand.id)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-rose-700 hover:bg-rose-50 text-xs font-bold cursor-pointer"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>إلغاء الطلب</span>
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* Active errand quick finish button for supervisor */}
                {(errand.status === 'courier_accepted' || errand.status === 'in_transit') && (
                  <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-100">
                    {assignedCourierWa && (
                      <a
                        href={assignedCourierWa}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-bold"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>متابعة المندوب واتساب</span>
                      </a>
                    )}
                    <button
                      type="button"
                      disabled={busyId === errand.id}
                      onClick={() => void handleQuickStatus(errand, 'delivered')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>تأكيد التسليم (إشراف)</span>
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
        </>
      )}
    </div>
  );
}
