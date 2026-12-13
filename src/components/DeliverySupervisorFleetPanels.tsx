import React, { useMemo, useState } from 'react';
import {
  Award,
  Bike,
  CalendarDays,
  CheckCircle2,
  ExternalLink,
  LocateFixed,
  MapPin,
  MessageCircle,
  MinusCircle,
  Phone,
  Search,
  Send,
  Star,
  Trash2,
  UserCheck,
  UserPlus,
  XCircle,
} from 'lucide-react';
import {
  deleteDoc,
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  COURIER_LEAVE_TYPE_LABELS,
  COURIER_VEHICLE_LABELS,
  Courier,
  CourierHrAdjustment,
  CourierHrAdjustmentType,
  CourierLeaveRequest,
  CourierVehicleType,
  emailToId,
  ErrandDelivery,
  Order,
} from '../types';
import { formatEGP } from '../utils/pricing';
import { buildWhatsAppUrl } from '../utils/whatsappMessages';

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

function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isCourierOnApprovedLeaveToday(
  courierId: string,
  leaves: CourierLeaveRequest[]
): boolean {
  const today = getTodayDateKey();
  return leaves.some((l) => {
    if (l.courierId !== courierId || l.status !== 'approved' || !l.startDate) return false;
    const start = new Date(`${l.startDate}T00:00:00`);
    if (Number.isNaN(start.getTime())) return false;
    const end = new Date(start);
    end.setDate(end.getDate() + Math.max(1, l.durationDays) - 1);
    const todayDate = new Date(`${today}T00:00:00`);
    return todayDate >= start && todayDate <= end;
  });
}

/* ============================================================================
 * 1. COURIER LIVE TRACKING, PROFILES & WORKLOAD PANEL
 * ========================================================================== */
interface TrackingPanelProps {
  couriers: Courier[];
  orders: Order[];
  errands: ErrandDelivery[];
  leaves: CourierLeaveRequest[];
  onFeedback: (msg: string) => void;
  onError: (msg: string) => void;
}

export function DeliveryTrackingPanel({
  couriers,
  orders,
  errands,
  leaves,
  onFeedback,
  onError,
}: TrackingPanelProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'online' | 'active' | 'suspended'>('all');
  const [busyId, setBusyId] = useState<string | null>(null);

  const approvedCouriers = useMemo(
    () => couriers.filter((c) => c.status !== 'pending' && c.status !== 'rejected'),
    [couriers]
  );

  const courierMetrics = useMemo(() => {
    const map = new Map<
      string,
      {
        activeOrders: number;
        deliveredOrders: number;
        activeErrands: number;
        deliveredErrands: number;
        ratingSum: number;
        ratingCount: number;
      }
    >();

    const ensure = (id: string) => {
      let entry = map.get(id);
      if (!entry) {
        entry = {
          activeOrders: 0,
          deliveredOrders: 0,
          activeErrands: 0,
          deliveredErrands: 0,
          ratingSum: 0,
          ratingCount: 0,
        };
        map.set(id, entry);
      }
      return entry;
    };

    orders.forEach((o) => {
      if (!o.assignedCourierId) return;
      const m = ensure(o.assignedCourierId);
      if (o.status === 'delivered') {
        m.deliveredOrders += 1;
        if (typeof o.courierRating === 'number' && o.courierRating >= 1) {
          m.ratingSum += o.courierRating;
          m.ratingCount += 1;
        }
      } else if (o.status !== 'cancelled') {
        m.activeOrders += 1;
      }
    });

    errands.forEach((e) => {
      if (!e.assignedCourierId) return;
      const m = ensure(e.assignedCourierId);
      if (e.status === 'delivered') {
        m.deliveredErrands += 1;
      } else if (e.status !== 'cancelled') {
        m.activeErrands += 1;
      }
    });

    return map;
  }, [orders, errands]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return approvedCouriers.filter((c) => {
      if (statusFilter === 'online' && (!c.active || !c.isOnline)) return false;
      if (statusFilter === 'active' && !c.active) return false;
      if (statusFilter === 'suspended' && c.active) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.phone.includes(q) ||
        c.email.toLowerCase().includes(q) ||
        (c.zone || '').toLowerCase().includes(q)
      );
    });
  }, [approvedCouriers, search, statusFilter]);

  async function toggleCourierActive(c: Courier) {
    setBusyId(c.id);
    try {
      await updateDoc(doc(db, 'couriers', c.id), {
        active: !c.active,
        status: 'approved',
        updatedAt: serverTimestamp(),
      });
      onFeedback(
        !c.active
          ? `تم إعادة تفعيل حساب المندوب «${c.name}» بنجاح.`
          : `تم إيقاف حساب المندوب «${c.name}» مؤقتاً.`
      );
    } catch (err) {
      onError('تعذر تحديث حالة المندوب حالياً.');
      handleFirestoreError(err, OperationType.UPDATE, `couriers/${c.id}`);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="bg-white border border-slate-200 rounded-xl p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'all', label: `الكل (${approvedCouriers.length})` },
              {
                id: 'online',
                label: `متصل الآن (${approvedCouriers.filter((c) => c.active && c.isOnline).length})`,
              },
              {
                id: 'active',
                label: `نشط (${approvedCouriers.filter((c) => c.active).length})`,
              },
              {
                id: 'suspended',
                label: `موقوف (${approvedCouriers.filter((c) => !c.active).length})`,
              },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setStatusFilter(f.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                statusFilter === f.id
                  ? 'bg-[#13202C] text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="بحث بالاسم أو الهاتف أو المنطقة..."
            className="w-full pr-9 pl-3 py-2 text-xs bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-2">
          <Bike className="w-10 h-10 text-slate-300 mx-auto" />
          <div className="font-display text-sm font-bold text-[#13202C]">
            لا يوجد مناديب مطابقون للبحث
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filtered.map((courier) => {
            const m = courierMetrics.get(courier.id) ?? {
              activeOrders: 0,
              deliveredOrders: 0,
              activeErrands: 0,
              deliveredErrands: 0,
              ratingSum: 0,
              ratingCount: 0,
            };
            const onLeave = isCourierOnApprovedLeaveToday(courier.id, leaves);
            const hasGps =
              typeof courier.lastLat === 'number' && typeof courier.lastLng === 'number';
            const mapsUrl = hasGps
              ? `https://www.google.com/maps?q=${courier.lastLat},${courier.lastLng}`
              : null;
            const waUrl = buildWhatsAppUrl(
              courier.phone,
              `مرحباً ${courier.name}، معك مشرف قسم الدليفري بشركة سند للتنسيق بخصوص التوصيلات.`
            );

            return (
              <div
                key={courier.id}
                className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-display text-sm font-extrabold text-[#13202C]">
                        {courier.name}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                          !courier.active
                            ? 'bg-rose-50 text-rose-800 border-rose-200'
                            : onLeave
                              ? 'bg-amber-50 text-amber-800 border-amber-200'
                              : courier.isOnline
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                : 'bg-slate-100 text-slate-600 border-slate-200'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            !courier.active
                              ? 'bg-rose-600'
                              : onLeave
                                ? 'bg-amber-500'
                                : courier.isOnline
                                  ? 'bg-emerald-500'
                                  : 'bg-slate-400'
                          }`}
                        />
                        {!courier.active
                          ? 'موقوف'
                          : onLeave
                            ? 'في إجازة معتمدة اليوم'
                            : courier.isOnline
                              ? 'متصل الآن'
                              : 'غير متصل'}
                      </span>
                      {courier.vehicleType && (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-slate-100 text-slate-700">
                          {COURIER_VEHICLE_LABELS[courier.vehicleType] || courier.vehicleType}
                        </span>
                      )}
                    </div>

                    <div className="text-xs text-slate-600 flex flex-wrap items-center gap-x-3 gap-y-1">
                      <a
                        href={`tel:${courier.phone}`}
                        dir="ltr"
                        className="inline-flex items-center gap-1 font-mono-nums font-bold text-[#13202C] hover:text-[#C86D24]"
                      >
                        <Phone className="w-3 h-3 text-[#C86D24]" />
                        {courier.phone}
                      </a>
                      <span dir="ltr" className="text-[11px] text-slate-500">
                        {courier.email}
                      </span>
                    </div>
                    {courier.zone && (
                      <div className="text-[11px] text-slate-600 flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                        <span>نطاق التغطية: {courier.zone}</span>
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={busyId === courier.id}
                    onClick={() => void toggleCourierActive(courier)}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition-colors shrink-0 cursor-pointer disabled:opacity-50 ${
                      courier.active
                        ? 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
                        : 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                    }`}
                  >
                    {courier.active ? 'إيقاف مؤقت' : 'تفعيل الحساب'}
                  </button>
                </div>

                {/* Live Workload & Performance Stats */}
                <div className="grid grid-cols-4 gap-2 text-center bg-[#F8F9FA] border border-slate-200/80 rounded-xl p-2.5">
                  <div>
                    <div className="text-[10px] text-slate-500">طلبات جارية</div>
                    <div className="font-mono-nums text-sm font-extrabold text-[#C86D24]">
                      {m.activeOrders}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-500">مشاوير جارية</div>
                    <div className="font-mono-nums text-sm font-extrabold text-sky-700">
                      {m.activeErrands}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-500">إجمالي مُسلّم</div>
                    <div className="font-mono-nums text-sm font-extrabold text-emerald-700">
                      {m.deliveredOrders + m.deliveredErrands}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-500">التقييم</div>
                    <div className="font-mono-nums text-sm font-extrabold text-[#13202C] inline-flex items-center justify-center gap-0.5">
                      {m.ratingCount > 0 ? (
                        <>
                          <Star className="w-3 h-3 text-amber-500 fill-amber-400" />
                          <span>{(m.ratingSum / m.ratingCount).toFixed(1)}</span>
                        </>
                      ) : (
                        '—'
                      )}
                    </div>
                  </div>
                </div>

                {/* Live GPS Tracking Bar + WhatsApp */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs">
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-600 min-w-0">
                    <LocateFixed
                      className={`w-3.5 h-3.5 shrink-0 ${
                        hasGps ? 'text-emerald-600' : 'text-slate-400'
                      }`}
                    />
                    {hasGps ? (
                      <span className="truncate">
                        آخر موقع GPS: {formatDateTimeAr(courier.lastLocationAt)}
                      </span>
                    ) : (
                      <span className="text-slate-400">لم يُشارك المندوب موقع GPS بعد</span>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {mapsUrl && (
                      <a
                        href={mapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#13202C] hover:bg-[#C86D24] text-white text-[11px] font-bold transition-colors"
                      >
                        <ExternalLink className="w-3 h-3" />
                        <span>تتبع على الخريطة</span>
                      </a>
                    )}
                    {waUrl && (
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-[11px] font-bold"
                      >
                        <MessageCircle className="w-3 h-3" />
                        <span>واتساب</span>
                      </a>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ============================================================================
 * 2. NEW COURIER APPLICATIONS APPROVAL + DIRECT REGISTRATION
 * ========================================================================== */
interface ApplicationsPanelProps {
  operatorUid: string;
  couriers: Courier[];
  onFeedback: (msg: string) => void;
  onError: (msg: string) => void;
}

export function DeliveryCourierApplicationsPanel({
  operatorUid,
  couriers,
  onFeedback,
  onError,
}: ApplicationsPanelProps) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newZone, setNewZone] = useState('');
  const [newVehicle, setNewVehicle] = useState<CourierVehicleType>('motorcycle');
  const [adding, setAdding] = useState(false);

  const pendingApps = useMemo(
    () => couriers.filter((c) => c.status === 'pending'),
    [couriers]
  );

  async function handleReview(c: Courier, decision: 'approved' | 'rejected') {
    setBusyId(c.id);
    try {
      await updateDoc(doc(db, 'couriers', c.id), {
        status: decision,
        active: decision === 'approved',
        updatedAt: serverTimestamp(),
      });
      onFeedback(
        decision === 'approved'
          ? `تم قبول وتفعيل المندوب «${c.name}» بنجاح — يمكنه الآن استلام التوصيلات فوراً.`
          : `تم رفض طلب انضمام «${c.name}».`
      );
    } catch (err) {
      onError('تعذر تنفيذ قرار المراجعة حالياً.');
      handleFirestoreError(err, OperationType.UPDATE, `couriers/${c.id}`);
    } finally {
      setBusyId(null);
    }
  }

  async function handleAddDirectCourier(e: React.FormEvent) {
    e.preventDefault();
    const cleanEmail = newEmail.trim().toLowerCase();
    const cleanName = newName.trim();
    const cleanPhone = newPhone.trim();
    if (!cleanEmail.includes('@') || cleanName.length < 2 || cleanPhone.length < 8) {
      onError('يرجى إدخال الاسم، البريد الإلكتروني الصحيح، ورقم الهاتف.');
      return;
    }
    const id = emailToId(cleanEmail);
    setAdding(true);
    try {
      await setDoc(doc(db, 'couriers', id), {
        email: cleanEmail,
        name: cleanName.slice(0, 120),
        phone: cleanPhone.slice(0, 25),
        zone: (newZone.trim() || 'مرسى مطروح').slice(0, 160),
        vehicleType: newVehicle,
        notes: 'مُضاف مباشرة من مشرف قسم الدليفري',
        status: 'approved',
        active: true,
        addedBy: operatorUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setNewName('');
      setNewEmail('');
      setNewPhone('');
      setNewZone('');
      onFeedback(`تم تسجيل وتفعيل المندوب «${cleanName}» بنجاح ✓`);
    } catch (err) {
      onError('تعذر إضافة المندوب. تأكد من عدم تكرار البريد الإلكتروني وصحة البيانات.');
      handleFirestoreError(err, OperationType.CREATE, `couriers/${id}`);
    } finally {
      setAdding(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Pending Applications */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <UserCheck className="w-5 h-5 text-[#C86D24]" />
            <h3 className="font-display text-base font-extrabold text-[#13202C]">
              طلبات التحاق مناديب التوصيل الجدد ({pendingApps.length})
            </h3>
          </div>
        </div>

        {pendingApps.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-500">
            لا توجد طلبات انضمام دليفري جديدة بانتظار الموافقة حالياً.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {pendingApps.map((req) => (
              <div
                key={req.id}
                className="p-4 rounded-xl border border-amber-200 bg-amber-50/40 flex flex-col justify-between gap-3"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-sm font-extrabold text-[#13202C]">
                      {req.name}
                    </span>
                    {req.vehicleType && (
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-white text-[#9A4E12] border border-amber-200">
                        {COURIER_VEHICLE_LABELS[req.vehicleType] || req.vehicleType}
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-slate-700 flex flex-wrap gap-x-3 gap-y-1">
                    <a href={`tel:${req.phone}`} dir="ltr" className="font-mono-nums font-bold">
                      {req.phone}
                    </a>
                    <span dir="ltr" className="text-[11px] text-slate-500">
                      {req.email}
                    </span>
                  </div>
                  {req.zone && (
                    <div className="text-xs text-slate-600">
                      <strong>نطاق التوصيل:</strong> {req.zone}
                    </div>
                  )}
                  {req.notes && (
                    <p className="text-[11px] text-slate-600 bg-white rounded-lg p-2 border border-slate-200/70">
                      {req.notes}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-amber-200/60">
                  <button
                    type="button"
                    disabled={busyId === req.id}
                    onClick={() => void handleReview(req, 'approved')}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>قبول وتفعيل</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyId === req.id}
                    onClick={() => void handleReview(req, 'rejected')}
                    className="inline-flex items-center justify-center gap-1 py-2 px-3 rounded-lg bg-white hover:bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold cursor-pointer disabled:opacity-50"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    <span>رفض</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Direct Add Courier Form */}
      <form
        onSubmit={handleAddDirectCourier}
        className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4"
      >
        <div className="flex items-center gap-2">
          <UserPlus className="w-5 h-5 text-[#13202C]" />
          <h3 className="font-display text-sm font-extrabold text-[#13202C]">
            تسجيل مندوب توصيل جديد مباشرة
          </h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <input
            type="text"
            required
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="الاسم الكامل *"
            className="text-xs px-3 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
          />
          <input
            type="email"
            required
            dir="ltr"
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
            placeholder="courier@email.com *"
            className="text-xs px-3 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24] text-right"
          />
          <input
            type="tel"
            required
            dir="ltr"
            value={newPhone}
            onChange={(e) => setNewPhone(e.target.value)}
            placeholder="010xxxxxxxx *"
            className="text-xs px-3 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24] text-right"
          />
          <input
            type="text"
            value={newZone}
            onChange={(e) => setNewZone(e.target.value)}
            placeholder="نطاق العمل (مثال: علم الروم)"
            className="text-xs px-3 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
          />
          <select
            value={newVehicle}
            onChange={(e) => setNewVehicle(e.target.value as CourierVehicleType)}
            className="text-xs px-3 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
          >
            {(Object.keys(COURIER_VEHICLE_LABELS) as CourierVehicleType[]).map((v) => (
              <option key={v} value={v}>
                {COURIER_VEHICLE_LABELS[v]}
              </option>
            ))}
          </select>
        </div>
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={adding}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#13202C] hover:bg-[#C86D24] text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
          >
            <UserPlus className="w-4 h-4" />
            <span>{adding ? 'جاري التسجيل...' : 'تسجيل وتفعيل المندوب'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}

/* ============================================================================
 * 3. COURIER LEAVE REQUESTS APPROVAL PANEL
 * ========================================================================== */
interface LeavesPanelProps {
  operatorUid: string;
  operatorName: string;
  leaves: CourierLeaveRequest[];
  onFeedback: (msg: string) => void;
  onError: (msg: string) => void;
}

export function DeliveryCourierLeavesPanel({
  operatorUid,
  operatorName,
  leaves,
  onFeedback,
  onError,
}: LeavesPanelProps) {
  const [filter, setFilter] = useState<'pending' | 'all'>('pending');
  const [notesMap, setNotesMap] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  const visibleLeaves = useMemo(
    () => (filter === 'pending' ? leaves.filter((l) => l.status === 'pending') : leaves),
    [leaves, filter]
  );

  const pendingCount = leaves.filter((l) => l.status === 'pending').length;

  async function decideLeave(leave: CourierLeaveRequest, status: 'approved' | 'rejected') {
    setBusyId(leave.id);
    try {
      await updateDoc(doc(db, 'courierLeaveRequests', leave.id), {
        status,
        decisionNote: (notesMap[leave.id] || '').trim().slice(0, 400),
        reviewedByUid: operatorUid,
        reviewedByName: (operatorName || 'مشرف الدليفري').slice(0, 120),
        reviewedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      onFeedback(
        status === 'approved'
          ? `تمت الموافقة على إجازة المندوب «${leave.courierName}» (${leave.startDate} — ${leave.durationDays} يوم) ✓`
          : `تم رفض طلب إجازة المندوب «${leave.courierName}».`
      );
    } catch (err) {
      onError('تعذر حفظ قرار الإجازة حالياً.');
      handleFirestoreError(err, OperationType.UPDATE, `courierLeaveRequests/${leave.id}`);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <CalendarDays className="w-5 h-5 text-[#C86D24]" />
          <h3 className="font-display text-base font-extrabold text-[#13202C]">
            طلبات إجازات مناديب التوصيل
          </h3>
        </div>
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg text-xs font-bold">
          <button
            type="button"
            onClick={() => setFilter('pending')}
            className={`px-3 py-1.5 rounded-md cursor-pointer ${
              filter === 'pending' ? 'bg-white text-[#13202C] shadow-xs' : 'text-slate-600'
            }`}
          >
            قيد المراجعة ({pendingCount})
          </button>
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`px-3 py-1.5 rounded-md cursor-pointer ${
              filter === 'all' ? 'bg-white text-[#13202C] shadow-xs' : 'text-slate-600'
            }`}
          >
            الكل ({leaves.length})
          </button>
        </div>
      </div>

      {visibleLeaves.length === 0 ? (
        <div className="py-10 text-center text-xs text-slate-500">
          لا توجد طلبات إجازات من المناديب في هذا القسم حالياً.
        </div>
      ) : (
        <div className="space-y-3">
          {visibleLeaves.map((leave) => (
            <div
              key={leave.id}
              className="p-4 rounded-xl border border-slate-200 bg-[#FAFAF8] space-y-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display text-sm font-extrabold text-[#13202C]">
                      {leave.courierName}
                    </span>
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-sky-50 text-sky-800 border border-sky-200">
                      {COURIER_LEAVE_TYPE_LABELS[leave.leaveType] || leave.leaveType}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                        leave.status === 'approved'
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          : leave.status === 'rejected'
                            ? 'bg-rose-50 text-rose-800 border-rose-200'
                            : 'bg-amber-50 text-amber-800 border-amber-200'
                      }`}
                    >
                      {leave.status === 'approved'
                        ? 'معتمدة ✓'
                        : leave.status === 'rejected'
                          ? 'مرفوضة'
                          : 'بانتظار موافقة مشرف الدليفري'}
                    </span>
                  </div>
                  <div className="text-xs text-slate-600 flex flex-wrap gap-x-4 gap-y-1">
                    <span>
                      تاريخ البدء: <strong className="font-mono-nums">{leave.startDate}</strong>
                    </span>
                    <span>
                      المدة: <strong className="font-mono-nums">{leave.durationDays} يوم</strong>
                    </span>
                    <a href={`tel:${leave.courierPhone}`} dir="ltr" className="font-mono-nums font-bold">
                      {leave.courierPhone}
                    </a>
                  </div>
                </div>
                <span className="text-[11px] text-slate-400">
                  {formatDateTimeAr(leave.createdAt)}
                </span>
              </div>

              {leave.reason && (
                <p className="text-xs text-slate-700 bg-white border border-slate-200/80 rounded-lg p-2.5 leading-relaxed">
                  <strong>السبب:</strong> {leave.reason}
                </p>
              )}

              {leave.status === 'pending' ? (
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-2 border-t border-slate-200">
                  <input
                    type="text"
                    value={notesMap[leave.id] ?? ''}
                    onChange={(e) =>
                      setNotesMap((prev) => ({ ...prev, [leave.id]: e.target.value }))
                    }
                    maxLength={400}
                    placeholder="ملاحظة المشرف (اختياري)..."
                    className="flex-1 text-xs px-3 py-2 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
                  />
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={busyId === leave.id}
                      onClick={() => void decideLeave(leave, 'approved')}
                      className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>اعتماد الإجازة</span>
                    </button>
                    <button
                      type="button"
                      disabled={busyId === leave.id}
                      onClick={() => void decideLeave(leave, 'rejected')}
                      className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold cursor-pointer disabled:opacity-50"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>رفض</span>
                    </button>
                  </div>
                </div>
              ) : (
                leave.decisionNote && (
                  <div className="text-[11px] text-slate-600">
                    <strong>قرار {leave.reviewedByName}:</strong> {leave.decisionNote}
                  </div>
                )
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ============================================================================
 * 4. COURIER INCENTIVES & DEDUCTIONS (SUBMITTED TO HR FOR APPROVAL)
 * ========================================================================== */
interface HrAdjustmentsPanelProps {
  operatorUid: string;
  operatorName: string;
  couriers: Courier[];
  adjustments: CourierHrAdjustment[];
  onFeedback: (msg: string) => void;
  onError: (msg: string) => void;
}

export function DeliveryCourierHrAdjustmentsPanel({
  operatorUid,
  operatorName,
  couriers,
  adjustments,
  onFeedback,
  onError,
}: HrAdjustmentsPanelProps) {
  const [selectedCourierId, setSelectedCourierId] = useState('');
  const [adjType, setAdjType] = useState<CourierHrAdjustmentType>('incentive');
  const [amountEgp, setAmountEgp] = useState('');
  const [periodLabel, setPeriodLabel] = useState(() =>
    new Date().toLocaleDateString('ar-EG', { month: 'long', year: 'numeric' })
  );
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const approvedCouriers = useMemo(
    () => couriers.filter((c) => c.status !== 'pending' && c.status !== 'rejected'),
    [couriers]
  );

  async function handleSubmitAdjustment(e: React.FormEvent) {
    e.preventDefault();
    const courier = approvedCouriers.find((c) => c.id === selectedCourierId);
    const amount = Number(amountEgp);
    if (!courier) {
      onError('يرجى اختيار المندوب أولاً.');
      return;
    }
    if (!Number.isFinite(amount) || amount < 1 || amount > 50000) {
      onError('يرجى إدخال مبلغ صحيح بين 1 و 50,000 ج.م.');
      return;
    }
    if (reason.trim().length < 3) {
      onError('يرجى كتابة سبب واضح للحافز أو الخصم ليراجعه قسم الموارد البشرية (HR).');
      return;
    }

    const id = `cadj_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    setSubmitting(true);
    try {
      await setDoc(doc(db, 'courierHrAdjustments', id), {
        courierId: courier.id,
        courierName: courier.name.slice(0, 120),
        courierEmail: courier.email.slice(0, 160),
        courierPhone: courier.phone.slice(0, 25),
        type: adjType,
        amountEgp: Math.round(amount * 100) / 100,
        reason: reason.trim().slice(0, 600),
        periodLabel: periodLabel.trim().slice(0, 80),
        status: 'pending_hr',
        submittedByUid: operatorUid,
        submittedByName: (operatorName || 'مشرف الدليفري').slice(0, 120),
        hrDecisionNote: '',
        hrReviewedByUid: '',
        hrReviewedByName: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setAmountEgp('');
      setReason('');
      onFeedback(
        `تم رفع طلب ${adjType === 'incentive' ? 'حافز' : 'خصم'} بقيمة ${formatEGP(amount)} للمندوب «${courier.name}» إلى إدارة الموارد البشرية (HR) للموافقة ✓`
      );
    } catch (err) {
      onError('تعذر إرسال الطلب إلى HR حالياً.');
      handleFirestoreError(err, OperationType.CREATE, `courierHrAdjustments/${id}`);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleWithdrawPending(adj: CourierHrAdjustment) {
    try {
      await deleteDoc(doc(db, 'courierHrAdjustments', adj.id));
      onFeedback('تم سحب الطلب المعلّق بنجاح.');
    } catch (err) {
      onError('تعذر سحب الطلب.');
      handleFirestoreError(err, OperationType.DELETE, `courierHrAdjustments/${adj.id}`);
    }
  }

  return (
    <div className="space-y-5">
      {/* Submission Form */}
      <form
        onSubmit={handleSubmitAdjustment}
        className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-extrabold text-[#13202C]">
              رفع حوافز أو خصومات المناديب للموارد البشرية (HR)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              يُرسل الطلب مباشرةً إلى بوابة الموارد البشرية (HR) لمراجعته واعتماده رسمياً.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-slate-700">اختر المندوب *</label>
            <select
              required
              value={selectedCourierId}
              onChange={(e) => setSelectedCourierId(e.target.value)}
              className="w-full text-xs px-3 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
            >
              <option value="">-- اختر مندوب التوصيل --</option>
              {approvedCouriers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} — {c.phone}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-bold text-slate-700">نوع الإجراء *</label>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setAdjType('incentive')}
                className={`inline-flex items-center justify-center gap-1 py-2.5 px-2 rounded-lg text-xs font-bold border cursor-pointer ${
                  adjType === 'incentive'
                    ? 'bg-emerald-700 text-white border-emerald-700'
                    : 'bg-[#F8F9FA] text-slate-700 border-slate-200'
                }`}
              >
                <Award className="w-3.5 h-3.5" />
                <span>حافز / مكافأة</span>
              </button>
              <button
                type="button"
                onClick={() => setAdjType('deduction')}
                className={`inline-flex items-center justify-center gap-1 py-2.5 px-2 rounded-lg text-xs font-bold border cursor-pointer ${
                  adjType === 'deduction'
                    ? 'bg-rose-700 text-white border-rose-700'
                    : 'bg-[#F8F9FA] text-slate-700 border-slate-200'
                }`}
              >
                <MinusCircle className="w-3.5 h-3.5" />
                <span>خصم</span>
              </button>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-bold text-slate-700">المبلغ (ج.م) *</label>
            <input
              type="number"
              min={1}
              max={50000}
              step="1"
              required
              value={amountEgp}
              onChange={(e) => setAmountEgp(e.target.value)}
              placeholder="مثال: 200"
              className="w-full font-mono-nums text-xs px-3 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
            />
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-bold text-slate-700">عن شهر / فترة</label>
            <input
              type="text"
              maxLength={80}
              value={periodLabel}
              onChange={(e) => setPeriodLabel(e.target.value)}
              placeholder="مثال: ديسمبر 2026"
              className="w-full text-xs px-3 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
            />
          </div>
        </div>

        <div className="space-y-1">
          <label className="text-[11px] font-bold text-slate-700">
            سبب الحافز أو الخصم (يظهر لإدارة HR) *
          </label>
          <textarea
            required
            rows={2}
            maxLength={600}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="مثال: التزام ممتاز بمواعيد التوصيل وتقييم 5/5 من العملاء طوال الأسبوع..."
            className="w-full text-xs px-3 py-2 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
          />
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{submitting ? 'جاري الرفع للـ HR...' : 'رفع للـ HR للموافقة'}</span>
          </button>
        </div>
      </form>

      {/* Submitted Adjustments History */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
        <h3 className="font-display text-sm font-extrabold text-[#13202C]">
          سجل الحوافز والخصومات المرفوعة للـ HR ({adjustments.length})
        </h3>

        {adjustments.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-500">
            لم يتم رفع أي حوافز أو خصومات للمناديب حتى الآن.
          </div>
        ) : (
          <div className="space-y-2.5">
            {adjustments.map((adj) => (
              <div
                key={adj.id}
                className="p-3.5 rounded-xl border border-slate-200 bg-[#FAFAF8] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display text-xs font-extrabold text-[#13202C]">
                      {adj.courierName}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                        adj.type === 'incentive'
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          : 'bg-rose-50 text-rose-800 border-rose-200'
                      }`}
                    >
                      {adj.type === 'incentive' ? 'حافز' : 'خصم'}:{' '}
                      <span className="font-mono-nums">{formatEGP(adj.amountEgp)}</span>
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                        adj.status === 'approved'
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : adj.status === 'rejected'
                            ? 'bg-rose-600 text-white border-rose-600'
                            : 'bg-amber-50 text-amber-800 border-amber-200'
                      }`}
                    >
                      {adj.status === 'approved'
                        ? 'معتمد من HR ✓'
                        : adj.status === 'rejected'
                          ? 'مرفوض من HR'
                          : 'بانتظار اعتماد HR'}
                    </span>
                    {adj.periodLabel && (
                      <span className="text-[10px] text-slate-500">{adj.periodLabel}</span>
                    )}
                  </div>
                  <p className="text-xs text-slate-700 leading-relaxed">{adj.reason}</p>
                  {adj.hrDecisionNote && (
                    <p className="text-[11px] text-indigo-800">
                      <strong>ملاحظة HR ({adj.hrReviewedByName}):</strong> {adj.hrDecisionNote}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[10px] text-slate-400">
                    {formatDateTimeAr(adj.createdAt)}
                  </span>
                  {adj.status === 'pending_hr' && adj.submittedByUid === operatorUid && (
                    <button
                      type="button"
                      onClick={() => void handleWithdrawPending(adj)}
                      title="سحب الطلب"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
