import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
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
import {
  AlertTriangle,
  Award,
  Banknote,
  BellRing,
  Bike,
  Calendar,
  CalendarDays,
  CheckCircle2,
  Clock,
  LocateFixed,
  MapPin,
  MessageCircle,
  Navigation,
  Package,
  Phone,
  Printer,
  Send,
  ShieldAlert,
  Star,
  Store,
  Trash2,
  Truck,
  UserCheck,
  Wallet,
  XCircle,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  COURIER_LEAVE_TYPE_LABELS,
  COURIER_VEHICLE_LABELS,
  Courier,
  CourierHrAdjustment,
  CourierLeaveRequest,
  CourierLeaveType,
  CourierVehicleType,
  emailToId,
  ERRAND_STATUS_META,
  ErrandDelivery,
  Order,
  ORDER_STATUS_META,
  PAYMENT_METHOD_LABELS,
  UserProfile,
} from '../types';
import { formatEGP } from '../utils/pricing';
import { syncMerchantOrdersStatus } from '../utils/merchantOrdersSync';
import { getOrderPickupGroups } from '../utils/orderPickupSources';
import {
  formatCountdownMmSs,
  getCourierAcceptanceStatus,
} from '../utils/deliverySla';
import {
  buildCourierCustodyWhatsAppMessage,
  buildCourierToCustomerWhatsAppMessage,
  buildGoogleMapsSearchUrl,
  buildWhatsAppUrl,
} from '../utils/whatsappMessages';
import { ProviderCollectionBadge } from './ProviderCollectionBadge';

interface CourierPortalViewProps {
  userUid: string | null;
  userEmail?: string | null;
  userDisplayName?: string | null;
  userProfile?: UserProfile | null;
  isSupervisor: boolean;
  myCourier: Courier | null;
  myCourierLoaded: boolean;
  initialTab?: 'deliveries' | 'errands' | 'custody';
  onRequestAuth?: () => void;
  onBack: () => void;
}

const VEHICLE_OPTIONS: CourierVehicleType[] = ['motorcycle', 'car', 'bicycle', 'van', 'other'];

function toLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getTimestampDate(ts: unknown): Date | null {
  try {
    if (ts && typeof (ts as { toDate?: () => Date }).toDate === 'function') {
      return (ts as { toDate: () => Date }).toDate();
    }
    if (ts && typeof (ts as { toMillis?: () => number }).toMillis === 'function') {
      return new Date((ts as { toMillis: () => number }).toMillis());
    }
    return null;
  } catch {
    return null;
  }
}

function formatTimeAr(ts: unknown): string {
  const d = getTimestampDate(ts);
  if (!d) return 'الآن';
  return d.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
}

function formatDateHeadingAr(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!y || !m || !d) return dateKey;
  return new Date(y, m - 1, d).toLocaleDateString('ar-EG', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export function CourierPortalView({
  userUid,
  userEmail,
  userDisplayName,
  userProfile,
  isSupervisor,
  myCourier,
  myCourierLoaded,
  initialTab,
  onRequestAuth,
  onBack,
}: CourierPortalViewProps) {
  const [activeTab, setActiveTab] = useState<'deliveries' | 'errands' | 'custody' | 'hr_leave'>(
    initialTab ?? 'deliveries'
  );
  const [deliveryFilter, setDeliveryFilter] = useState<'active' | 'delivered' | 'all'>('active');
  const [selectedDateKey, setSelectedDateKey] = useState<string>(() => toLocalDateKey(new Date()));
  const [allCouriers, setAllCouriers] = useState<Courier[]>([]);
  const [previewCourierId, setPreviewCourierId] = useState<string>('');
  const [orders, setOrders] = useState<Order[]>([]);
  const [ordersLoaded, setOrdersLoaded] = useState(false);
  const [errandDeliveries, setErrandDeliveries] = useState<ErrandDelivery[]>([]);
  const [errandsLoaded, setErrandsLoaded] = useState(false);
  const [busyErrandId, setBusyErrandId] = useState<string | null>(null);
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [busyCourierReviewId, setBusyCourierReviewId] = useState<string | null>(null);
  const [confirmDeliverOrderId, setConfirmDeliverOrderId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Live GPS tracking & Courier Leaves + Approved HR Adjustments
  const [updatingTracking, setUpdatingTracking] = useState(false);
  const [myLeaves, setMyLeaves] = useState<CourierLeaveRequest[]>([]);
  const [myHrAdjustments, setMyHrAdjustments] = useState<CourierHrAdjustment[]>([]);
  const [leaveType, setLeaveType] = useState<CourierLeaveType>('annual');
  const [leaveStartDate, setLeaveStartDate] = useState(() => toLocalDateKey(new Date()));
  const [leaveDays, setLeaveDays] = useState('1');
  const [leaveReason, setLeaveReason] = useState('');
  const [submittingLeave, setSubmittingLeave] = useState(false);

  const busyErrandRef = useRef(false);
  const busyOrderRef = useRef(false);
  const busyReviewRef = useRef(false);
  const submittingAppRef = useRef(false);

  function formatCourierActionError(err: unknown, fallback: string): string {
    const code = (err as { code?: string })?.code;
    if (code === 'permission-denied') {
      return 'تعذر تنفيذ العملية لأن الطلب تم تحديثه أو تغيّرت صلاحية إسناده. يرجى تحديث الصفحة.';
    }
    if (code === 'unavailable' || code === 'deadline-exceeded') {
      return 'الاتصال ضعيف حالياً. يرجى المحاولة مرة أخرى خلال لحظات.';
    }
    return fallback;
  }

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  // Join-as-courier application form state
  const [applyName, setApplyName] = useState(
    () => myCourier?.name || userProfile?.fullName || userDisplayName || ''
  );
  const [applyPhone, setApplyPhone] = useState(
    () => myCourier?.phone || userProfile?.phone || ''
  );
  const [applyZone, setApplyZone] = useState(() => myCourier?.zone || '');
  const [applyVehicle, setApplyVehicle] = useState<CourierVehicleType>(
    () => myCourier?.vehicleType || 'motorcycle'
  );
  const [applyNotes, setApplyNotes] = useState(() => myCourier?.notes || '');
  const [submittingApp, setSubmittingApp] = useState(false);
  const [applyError, setApplyError] = useState<string | null>(null);
  const [applySuccess, setApplySuccess] = useState<string | null>(null);
  const [resubmitMode, setResubmitMode] = useState(false);

  // Sync defaults when userProfile or myCourier finishes loading
  useEffect(() => {
    if (!applyName && (myCourier?.name || userProfile?.fullName || userDisplayName)) {
      setApplyName(myCourier?.name || userProfile?.fullName || userDisplayName || '');
    }
    if (!applyPhone && (myCourier?.phone || userProfile?.phone)) {
      setApplyPhone(myCourier?.phone || userProfile?.phone || '');
    }
  }, [myCourier?.name, myCourier?.phone, userProfile?.fullName, userProfile?.phone, userDisplayName, applyName, applyPhone]);

  // If Supervisor/Owner opens Courier Portal, allow previewing any registered courier's queue & reviewing pending requests
  useEffect(() => {
    if (!isSupervisor) {
      setAllCouriers([]);
      return;
    }
    const unsub = onSnapshot(
      collection(db, 'couriers'),
      (snap) => {
        const list: Courier[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Courier, 'id'>) }))
          .sort((a, b) => a.name.localeCompare(b.name, 'ar'));
        setAllCouriers(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'couriers')
    );
    return () => unsub();
  }, [isSupervisor]);

  const pendingCourierRequests = useMemo(
    () => allCouriers.filter((c) => c.status === 'pending'),
    [allCouriers]
  );

  const approvedCouriers = useMemo(
    () => allCouriers.filter((c) => c.status !== 'pending' && c.status !== 'rejected'),
    [allCouriers]
  );

  useEffect(() => {
    if (!isSupervisor) return;
    if (previewCourierId && approvedCouriers.some((c) => c.id === previewCourierId)) return;
    if (myCourier?.active) {
      setPreviewCourierId(myCourier.id);
    } else if (approvedCouriers.length > 0) {
      setPreviewCourierId(approvedCouriers[0].id);
    } else {
      setPreviewCourierId('');
    }
  }, [isSupervisor, approvedCouriers, previewCourierId, myCourier]);

  const activeCourier: Courier | null = useMemo(() => {
    if (myCourier?.active && !isSupervisor) return myCourier;
    if (isSupervisor) {
      const found = approvedCouriers.find((c) => c.id === previewCourierId);
      return found ?? (myCourier?.active ? myCourier : null);
    }
    return null;
  }, [myCourier, isSupervisor, approvedCouriers, previewCourierId]);

  // Subscribe to courier's own leave requests and HR-approved adjustments
  useEffect(() => {
    if (!activeCourier?.id) {
      setMyLeaves([]);
      setMyHrAdjustments([]);
      return;
    }
    const unsubLeaves = onSnapshot(
      query(collection(db, 'courierLeaveRequests'), where('courierId', '==', activeCourier.id)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<CourierLeaveRequest, 'id'>) }))
          .sort((a, b) => {
            const ta = (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            const tb = (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            return tb - ta;
          });
        setMyLeaves(list);
      },
      () => {}
    );
    const unsubAdj = onSnapshot(
      query(
        collection(db, 'courierHrAdjustments'),
        where('courierId', '==', activeCourier.id),
        where('status', '==', 'approved')
      ),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<CourierHrAdjustment, 'id'>) }))
          .sort((a, b) => {
            const ta = (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            const tb = (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            return tb - ta;
          });
        setMyHrAdjustments(list);
      },
      () => {}
    );
    return () => {
      unsubLeaves();
      unsubAdj();
    };
  }, [activeCourier?.id]);

  // Subscribe to orders assigned to the active courier
  useEffect(() => {
    if (!activeCourier?.id) {
      setOrders([]);
      setOrdersLoaded(true);
      return;
    }
    setOrdersLoaded(false);
    const q = query(
      collection(db, 'orders'),
      where('assignedCourierId', '==', activeCourier.id)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: Order[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Order, 'id'>) }))
          .sort((a, b) => {
            const ta = getTimestampDate(a.createdAt)?.getTime() ?? 0;
            const tb = getTimestampDate(b.createdAt)?.getTime() ?? 0;
            return tb - ta;
          });
        setOrders(list);
        setOrdersLoaded(true);
      },
      (err) => {
        setOrdersLoaded(true);
        handleFirestoreError(err, OperationType.LIST, 'orders');
      }
    );
    return () => unsub();
  }, [activeCourier?.id]);

  // Subscribe to Sanad Wassali Talab errands assigned to this active courier
  useEffect(() => {
    if (!activeCourier?.id) {
      setErrandDeliveries([]);
      setErrandsLoaded(true);
      return;
    }
    setErrandsLoaded(false);
    const q = query(
      collection(db, 'errandDeliveries'),
      where('assignedCourierId', '==', activeCourier.id)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: ErrandDelivery[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<ErrandDelivery, 'id'>) }))
          .sort((a, b) => {
            if (a.status === 'assigned_to_courier' && b.status !== 'assigned_to_courier') return -1;
            if (b.status === 'assigned_to_courier' && a.status !== 'assigned_to_courier') return 1;
            const ta = getTimestampDate(a.createdAt)?.getTime() ?? 0;
            const tb = getTimestampDate(b.createdAt)?.getTime() ?? 0;
            return tb - ta;
          });
        setErrandDeliveries(list);
        setErrandsLoaded(true);
      },
      (err) => {
        setErrandsLoaded(true);
        handleFirestoreError(err, OperationType.LIST, 'errandDeliveries');
      }
    );
    return () => unsub();
  }, [activeCourier?.id]);

  const pendingApprovalErrands = useMemo(
    () => errandDeliveries.filter((e) => e.status === 'assigned_to_courier'),
    [errandDeliveries]
  );

  const activeErrands = useMemo(
    () =>
      errandDeliveries.filter(
        (e) =>
          e.status === 'assigned_to_courier' ||
          e.status === 'courier_accepted' ||
          e.status === 'in_transit'
      ),
    [errandDeliveries]
  );

  async function handleApproveErrand(errand: ErrandDelivery) {
    if (busyErrandRef.current) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setErrorMsg('لا يوجد اتصال بالإنترنت حالياً. يرجى التحقق من الشبكة والمحاولة مرة أخرى.');
      return;
    }
    busyErrandRef.current = true;
    setBusyErrandId(errand.id);
    setFeedback(null);
    setErrorMsg(null);
    try {
      await updateDoc(doc(db, 'errandDeliveries', errand.id), {
        status: 'courier_accepted',
        courierSeen: true,
        customerNotified: false,
        courierAcceptedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setFeedback(`تمت موافقتك على طلب «وصلي طلب» رقم ${errand.errandNumber} بنجاح — تم إشعار العميل.`);
    } catch (err) {
      console.error('Failed to approve errand:', err);
      setErrorMsg(formatCourierActionError(err, 'تعذر قبول الطلب حالياً. يرجى المحاولة مرة أخرى.'));
    } finally {
      busyErrandRef.current = false;
      setBusyErrandId(null);
    }
  }

  async function handleDeclineErrand(errand: ErrandDelivery) {
    if (busyErrandRef.current) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setErrorMsg('لا يوجد اتصال بالإنترنت حالياً. يرجى التحقق من الشبكة والمحاولة مرة أخرى.');
      return;
    }
    busyErrandRef.current = true;
    setBusyErrandId(errand.id);
    setFeedback(null);
    setErrorMsg(null);
    try {
      await updateDoc(doc(db, 'errandDeliveries', errand.id), {
        status: 'pending_review',
        assignedCourierId: '',
        assignedCourierName: '',
        assignedCourierPhone: '',
        supervisorSeen: false,
        courierSeen: false,
        supervisorNote: `اعتذر المندوب (${activeCourier?.name || 'مندوب'}) — يرجى تعيين مندوب آخر`,
        updatedAt: serverTimestamp(),
      });
      setFeedback(`تم إرجاع الطلب ${errand.errandNumber} للإشراف لاختيار مندوب آخر.`);
    } catch (err) {
      console.error('Failed to decline errand:', err);
      setErrorMsg(formatCourierActionError(err, 'تعذر إرجاع الطلب حالياً. يرجى المحاولة مرة أخرى.'));
    } finally {
      busyErrandRef.current = false;
      setBusyErrandId(null);
    }
  }

  async function handleStartErrand(errand: ErrandDelivery) {
    if (busyErrandRef.current) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setErrorMsg('لا يوجد اتصال بالإنترنت حالياً. يرجى التحقق من الشبكة والمحاولة مرة أخرى.');
      return;
    }
    busyErrandRef.current = true;
    setBusyErrandId(errand.id);
    setFeedback(null);
    setErrorMsg(null);
    try {
      await updateDoc(doc(db, 'errandDeliveries', errand.id), {
        status: 'in_transit',
        courierSeen: true,
        customerNotified: false,
        updatedAt: serverTimestamp(),
      });
      setFeedback(`الطلب ${errand.errandNumber} الآن في حالة «جاري التوصيل».`);
    } catch (err) {
      console.error('Failed to start errand:', err);
      setErrorMsg(formatCourierActionError(err, 'تعذر تحديث حالة الطلب حالياً. يرجى المحاولة مرة أخرى.'));
    } finally {
      busyErrandRef.current = false;
      setBusyErrandId(null);
    }
  }

  async function handleDeliverErrand(errand: ErrandDelivery) {
    if (busyErrandRef.current) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setErrorMsg('لا يوجد اتصال بالإنترنت حالياً. يرجى التحقق من الشبكة والمحاولة مرة أخرى.');
      return;
    }
    busyErrandRef.current = true;
    setBusyErrandId(errand.id);
    setFeedback(null);
    setErrorMsg(null);
    try {
      await updateDoc(doc(db, 'errandDeliveries', errand.id), {
        status: 'delivered',
        courierSeen: true,
        customerNotified: false,
        deliveredAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setFeedback(`تم تأكيد تسليم طلب «وصلي طلب» رقم ${errand.errandNumber} بنجاح.`);
    } catch (err) {
      console.error('Failed to deliver errand:', err);
      setErrorMsg(formatCourierActionError(err, 'تعذر تأكيد تسليم الطلب حالياً. يرجى المحاولة مرة أخرى.'));
    } finally {
      busyErrandRef.current = false;
      setBusyErrandId(null);
    }
  }

  const activeDeliveries = useMemo(
    () =>
      orders.filter(
        (o) =>
          o.status === 'confirmed' ||
          o.status === 'preparing' ||
          o.status === 'out_for_delivery' ||
          o.status === 'pending'
      ),
    [orders]
  );

  const deliveredOrders = useMemo(
    () => orders.filter((o) => o.status === 'delivered'),
    [orders]
  );

  const ratingStats = useMemo(() => {
    const rated = orders.filter(
      (o) => typeof o.courierRating === 'number' && o.courierRating >= 1 && o.courierRating <= 5
    );
    if (rated.length === 0) return { avg: 0, count: 0 };
    const total = rated.reduce((sum, o) => sum + (o.courierRating ?? 0), 0);
    return {
      avg: Math.round((total / rated.length) * 10) / 10,
      count: rated.length,
    };
  }, [orders]);

  const visibleOrders = useMemo(() => {
    if (deliveryFilter === 'active') return activeDeliveries;
    if (deliveryFilter === 'delivered') return deliveredOrders;
    return orders;
  }, [deliveryFilter, activeDeliveries, deliveredOrders, orders]);

  // Daily COD Cash Custody calculations for selectedDateKey
  const dailyCustody = useMemo(() => {
    const dayDelivered = deliveredOrders.filter((order) => {
      const refDate =
        getTimestampDate(order.deliveredAt) ??
        getTimestampDate(order.updatedAt) ??
        getTimestampDate(order.createdAt);
      if (!refDate) return false;
      return toLocalDateKey(refDate) === selectedDateKey;
    });

    const codOrders = dayDelivered.filter((o) => o.paymentMethod === 'cod');
    const deferredOrders = dayDelivered.filter((o) => o.paymentMethod !== 'cod');
    const codTotalCollected =
      Math.round(codOrders.reduce((sum, o) => sum + o.finalTotal, 0) * 100) / 100;
    const deferredTotal =
      Math.round(deferredOrders.reduce((sum, o) => sum + o.finalTotal, 0) * 100) / 100;

    return {
      dayDelivered,
      codOrders,
      deferredOrders,
      codTotalCollected,
      deferredTotal,
    };
  }, [deliveredOrders, selectedDateKey]);

  async function handleSubmitCourierApplication(e: React.FormEvent) {
    e.preventDefault();
    if (submittingAppRef.current) return;
    if (!userUid || !userEmail) {
      onRequestAuth?.();
      return;
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setApplyError('لا يوجد اتصال بالإنترنت حالياً. يرجى التحقق من الشبكة والمحاولة مرة أخرى.');
      return;
    }

    const cleanName = applyName.trim().slice(0, 120);
    const cleanPhone = applyPhone.trim().slice(0, 25);
    const cleanZone = applyZone.trim().slice(0, 120);
    const cleanNotes = applyNotes.trim().slice(0, 400);
    const cleanEmail = userEmail.trim().toLowerCase().slice(0, 160);

    if (cleanName.length < 2) {
      setApplyError('يرجى إدخال اسمك الكامل بشكل صحيح.');
      return;
    }
    if (cleanPhone.length < 8) {
      setApplyError('يرجى إدخال رقم هاتف / واتساب صحيح للتواصل.');
      return;
    }
    if (cleanZone.length < 2) {
      setApplyError('يرجى تحديد المنطقة أو النطاق الجغرافي الذي تعمل به.');
      return;
    }

    submittingAppRef.current = true;
    setSubmittingApp(true);
    setApplyError(null);
    setApplySuccess(null);

    const courierId = emailToId(cleanEmail);

    try {
      if (myCourier && myCourier.status === 'rejected') {
        await updateDoc(doc(db, 'couriers', courierId), {
          name: cleanName,
          phone: cleanPhone,
          zone: cleanZone,
          vehicleType: applyVehicle,
          notes: cleanNotes,
          status: 'pending',
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(doc(db, 'couriers', courierId), {
          email: cleanEmail,
          name: cleanName,
          phone: cleanPhone,
          zone: cleanZone,
          vehicleType: applyVehicle,
          notes: cleanNotes,
          status: 'pending',
          active: false,
          addedBy: userUid,
          submittedByUid: userUid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      setResubmitMode(false);
      setApplySuccess('تم إرسال طلبك للانضمام كمندوب توصيل بنجاح! سيتم مراجعته والتواصل معك قريباً.');
    } catch (err) {
      console.error('Failed to submit courier application:', err);
      setApplyError('تعذر إرسال الطلب حالياً. تأكد من توثيق بريدك الإلكتروني والاتصال بالإنترنت وحاول مرة أخرى.');
    } finally {
      submittingAppRef.current = false;
      setSubmittingApp(false);
    }
  }

  async function handleReviewCourierRequest(courier: Courier, approve: boolean) {
    if (busyReviewRef.current) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setErrorMsg('لا يوجد اتصال بالإنترنت حالياً. يرجى التحقق من الشبكة والمحاولة مرة أخرى.');
      return;
    }
    busyReviewRef.current = true;
    setBusyCourierReviewId(courier.id);
    setErrorMsg(null);
    try {
      await updateDoc(doc(db, 'couriers', courier.id), {
        status: approve ? 'approved' : 'rejected',
        active: approve,
        updatedAt: serverTimestamp(),
      });
      setFeedback(
        approve
          ? `تم قبول وتفعيل المندوب «${courier.name}» بنجاح ✓`
          : `تم رفض طلب انضمام «${courier.name}».`
      );
      window.setTimeout(() => setFeedback(null), 4000);
    } catch (err) {
      console.error('Failed to review courier request:', err);
      setErrorMsg(formatCourierActionError(err, 'تعذر حفظ قرار المراجعة حالياً.'));
    } finally {
      busyReviewRef.current = false;
      setBusyCourierReviewId(null);
    }
  }

  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const hasUnreadAssignedOrders = useMemo(
    () =>
      orders.some(
        (o) => o.courierSeen === false && o.status !== 'delivered' && o.status !== 'cancelled'
      ),
    [orders]
  );

  useEffect(() => {
    if (!hasUnreadAssignedOrders) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [hasUnreadAssignedOrders]);

  async function handleAcknowledgeOrder(order: Order) {
    if (!userUid || busyOrderRef.current) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setErrorMsg('لا يوجد اتصال بالإنترنت حالياً. يرجى التحقق من الشبكة والمحاولة مرة أخرى.');
      return;
    }
    busyOrderRef.current = true;
    setBusyOrderId(order.id);
    setErrorMsg(null);
    try {
      await updateDoc(doc(db, 'orders', order.id), {
        courierSeen: true,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      console.error('Failed to acknowledge courier order:', err);
      setErrorMsg(formatCourierActionError(err, 'تعذر تأكيد استلام المهمة حالياً.'));
    } finally {
      busyOrderRef.current = false;
      setBusyOrderId(null);
    }
  }

  async function handleStartDelivery(order: Order) {
    if (!userUid || busyOrderRef.current) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setErrorMsg('لا يوجد اتصال بالإنترنت حالياً. يرجى التحقق من الشبكة والمحاولة مرة أخرى.');
      return;
    }
    busyOrderRef.current = true;
    setBusyOrderId(order.id);
    setErrorMsg(null);
    try {
      await updateDoc(doc(db, 'orders', order.id), {
        status: 'out_for_delivery',
        courierSeen: true,
        updatedAt: serverTimestamp(),
      });
      void syncMerchantOrdersStatus(order.id, order.items, 'out_for_delivery');
      setFeedback(`تم تحديث الطلب ${order.orderNumber} إلى «جاري التوصيل».`);
      window.setTimeout(() => setFeedback(null), 3500);
    } catch (err) {
      console.error('Failed to start delivery:', err);
      setErrorMsg(formatCourierActionError(err, 'تعذر بدء التوصيل حالياً. يرجى المحاولة مرة أخرى.'));
    } finally {
      busyOrderRef.current = false;
      setBusyOrderId(null);
    }
  }

  async function handleConfirmDelivered(order: Order) {
    if (!userUid || busyOrderRef.current) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setErrorMsg('لا يوجد اتصال بالإنترنت حالياً. يرجى التحقق من الشبكة والمحاولة مرة أخرى.');
      return;
    }
    busyOrderRef.current = true;
    setBusyOrderId(order.id);
    setErrorMsg(null);
    try {
      const isCod = order.paymentMethod === 'cod';
      await updateDoc(doc(db, 'orders', order.id), {
        status: 'delivered',
        deliveredAt: serverTimestamp(),
        codCollected: isCod,
        courierSeen: true,
        updatedAt: serverTimestamp(),
      });
      void syncMerchantOrdersStatus(order.id, order.items, 'delivered');
      setConfirmDeliverOrderId(null);
      setFeedback(
        isCod
          ? `تم تأكيد تسليم الطلب ${order.orderNumber} وإضافة ${formatEGP(order.finalTotal)} إلى كشف العهدة اليومي ✓`
          : `تم تأكيد تسليم الطلب ${order.orderNumber} بنجاح ✓`
      );
      window.setTimeout(() => setFeedback(null), 4500);
    } catch (err) {
      console.error('Failed to confirm delivered:', err);
      setErrorMsg(formatCourierActionError(err, 'تعذر تأكيد التسليم حالياً. يرجى المحاولة مرة أخرى.'));
    } finally {
      busyOrderRef.current = false;
      setBusyOrderId(null);
    }
  }

  async function handleToggleOnlineStatus() {
    if (!myCourier?.active) return;
    setUpdatingTracking(true);
    setErrorMsg(null);
    try {
      const nextOnline = !myCourier.isOnline;
      await updateDoc(doc(db, 'couriers', myCourier.id), {
        isOnline: nextOnline,
        updatedAt: serverTimestamp(),
      });
      setFeedback(
        nextOnline
          ? 'تم تفعيل وضع «متصل ومتاح للتوصيل» — يظهر الآن لمشرف الدليفري ✓'
          : 'تم تحويل حالتك إلى «غير متصل».'
      );
      window.setTimeout(() => setFeedback(null), 3500);
    } catch (err) {
      setErrorMsg('تعذر تحديث حالة الاتصال حالياً.');
      handleFirestoreError(err, OperationType.UPDATE, `couriers/${myCourier.id}`);
    } finally {
      setUpdatingTracking(false);
    }
  }

  async function handleShareLiveGps() {
    if (!myCourier?.active) return;
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setErrorMsg('المتصفح لا يدعم تحديد الموقع الجغرافي GPS.');
      return;
    }
    setUpdatingTracking(true);
    setErrorMsg(null);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          await updateDoc(doc(db, 'couriers', myCourier.id), {
            lastLat: Number(pos.coords.latitude.toFixed(6)),
            lastLng: Number(pos.coords.longitude.toFixed(6)),
            lastLocationAt: serverTimestamp(),
            isOnline: true,
            updatedAt: serverTimestamp(),
          });
          setFeedback('تم إرسال موقعك المباشر (GPS) لمشرف قسم الدليفري بنجاح ✓');
          window.setTimeout(() => setFeedback(null), 4000);
        } catch (err) {
          setErrorMsg('تعذر حفظ موقعك المباشر.');
          handleFirestoreError(err, OperationType.UPDATE, `couriers/${myCourier.id}`);
        } finally {
          setUpdatingTracking(false);
        }
      },
      () => {
        setErrorMsg('يرجى السماح بالوصول إلى الموقع الجغرافي من إعدادات الجهاز.');
        setUpdatingTracking(false);
      },
      { enableHighAccuracy: true, timeout: 12000 }
    );
  }

  async function handleSubmitLeaveRequest(e: React.FormEvent) {
    e.preventDefault();
    if (!userUid || !myCourier?.active) return;
    const daysNum = Math.floor(Number(leaveDays));
    if (!leaveStartDate || !Number.isFinite(daysNum) || daysNum < 1 || daysNum > 60) {
      setErrorMsg('يرجى تحديد تاريخ البدء وعدد أيام الإجازة بشكل صحيح (1 إلى 60 يوم).');
      return;
    }
    const id = `clv_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    setSubmittingLeave(true);
    setErrorMsg(null);
    try {
      await setDoc(doc(db, 'courierLeaveRequests', id), {
        courierId: myCourier.id,
        courierUid: userUid,
        courierName: myCourier.name.slice(0, 120),
        courierEmail: myCourier.email.slice(0, 160),
        courierPhone: myCourier.phone.slice(0, 25),
        leaveType,
        startDate: leaveStartDate,
        durationDays: daysNum,
        reason: leaveReason.trim().slice(0, 600),
        status: 'pending',
        decisionNote: '',
        reviewedByUid: '',
        reviewedByName: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setLeaveReason('');
      setLeaveDays('1');
      setFeedback('تم رفع طلب الإجازة لمشرف قسم الدليفري بنجاح — سيصلك الرد هنا فور مراجعته ✓');
      window.setTimeout(() => setFeedback(null), 4500);
    } catch (err) {
      setErrorMsg('تعذر رفع طلب الإجازة حالياً.');
      handleFirestoreError(err, OperationType.CREATE, `courierLeaveRequests/${id}`);
    } finally {
      setSubmittingLeave(false);
    }
  }

  if (!myCourierLoaded && !isSupervisor) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-sm text-slate-500">
        جاري تحميل بيانات حساب المندوب...
      </div>
    );
  }

  // Reusable Pending Courier Requests Card for Supervisors / Site Owner
  const supervisorPendingRequestsCard = isSupervisor && pendingCourierRequests.length > 0 && (
    <div className="bg-amber-50/80 border border-amber-300 rounded-2xl p-5 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-[#C86D24] text-white flex items-center justify-center shrink-0">
            <Bike className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display text-base font-bold text-[#13202C]">
              طلبات الانضمام الجديدة لمناديب التوصيل ({pendingCourierRequests.length})
            </h2>
            <p className="text-xs text-slate-600">
              راجع بيانات المتقدمين واضغط «قبول وتفعيل» لفتح حساب المندوب لهم فوراً
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {pendingCourierRequests.map((req) => (
          <div
            key={req.id}
            className="bg-white border border-amber-200 rounded-xl p-4 flex flex-col justify-between gap-3"
          >
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-sm font-extrabold text-[#13202C]">
                  {req.name}
                </span>
                {req.vehicleType && (
                  <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-amber-50 text-[#9A4E12] border border-amber-200">
                    {COURIER_VEHICLE_LABELS[req.vehicleType] || req.vehicleType}
                  </span>
                )}
              </div>
              <div className="text-xs text-slate-600 flex flex-wrap items-center gap-x-3 gap-y-1">
                <a
                  href={`tel:${req.phone}`}
                  dir="ltr"
                  className="font-mono-nums font-bold text-[#13202C] hover:text-[#C86D24]"
                >
                  {req.phone}
                </a>
                <span dir="ltr" className="text-[11px] text-slate-500">
                  {req.email}
                </span>
              </div>
              {req.zone && (
                <div className="text-xs text-slate-700">
                  <strong>نطاق العمل:</strong> {req.zone}
                </div>
              )}
              {req.notes && (
                <p className="text-[11px] text-slate-500 bg-slate-50 rounded-lg p-2">
                  {req.notes}
                </p>
              )}
            </div>

            <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                disabled={busyCourierReviewId === req.id}
                onClick={() => handleReviewCourierRequest(req, true)}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-50 transition-colors cursor-pointer"
              >
                <UserCheck className="w-3.5 h-3.5" />
                <span>قبول وتفعيل</span>
              </button>
              <button
                type="button"
                disabled={busyCourierReviewId === req.id}
                onClick={() => handleReviewCourierRequest(req, false)}
                className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold disabled:opacity-50 transition-colors cursor-pointer"
              >
                <XCircle className="w-3.5 h-3.5" />
                <span>رفض</span>
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  // NON-ACTIVE COURIER VIEWS: Join-As-Courier Form, Pending Status, Rejected Status, Paused Status, or Supervisor Empty State
  if (!activeCourier) {
    // Supervisor with no approved couriers yet
    if (isSupervisor) {
      return (
        <div className="space-y-6">
          {errorMsg && (
            <div
              role="alert"
              className="bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold rounded-xl px-4 py-3 flex items-center justify-between gap-2"
            >
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>{errorMsg}</span>
              </div>
              <button
                type="button"
                onClick={() => setErrorMsg(null)}
                className="text-rose-600 hover:text-rose-800 text-xs font-bold cursor-pointer"
              >
                إغلاق
              </button>
            </div>
          )}
          {feedback && (
            <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold rounded-xl px-4 py-3">
              {feedback}
            </div>
          )}
          {supervisorPendingRequestsCard}
          <div className="max-w-xl mx-auto bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-4">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-50 border border-amber-200 text-[#C86D24] flex items-center justify-center">
              <Bike className="w-7 h-7" />
            </div>
            <h1 className="font-display text-xl font-bold text-[#13202C]">
              حساب مندوب التوصيل
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              لا يوجد مناديب توصيل مفعّلون حالياً. يمكنك قبول طلبات الانضمام أعلاه أو إضافة مناديب التوصيل مباشرة من لوحة صاحب الموقع.
            </p>
            <button
              type="button"
              onClick={onBack}
              className="px-5 py-2.5 bg-[#13202C] text-white text-xs font-bold rounded-lg hover:bg-[#C86D24] transition-colors cursor-pointer"
            >
              العودة للمتجر
            </button>
          </div>
        </div>
      );
    }

    // Regular user: Pending Application Status
    if (myCourier?.status === 'pending') {
      return (
        <div className="max-w-2xl mx-auto bg-white border border-amber-200 rounded-2xl p-6 sm:p-8 space-y-5">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-amber-50 border border-amber-200 text-[#C86D24] flex items-center justify-center shrink-0">
              <Clock className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h1 className="font-display text-xl font-extrabold text-[#13202C]">
                طلب انضمامك كمندوب توصيل قيد المراجعة ✓
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                استلمت إدارة شركة سند طلبك بنجاح. بمجرد الموافقة وتفعيل الحساب سيظهر لك «حساب المندوب» تلقائياً هنا لاستلام الطلبات اليومية.
              </p>
            </div>
          </div>

          <div className="bg-[#F8F9FA] border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <span className="text-slate-500">الاسم:</span>{' '}
              <strong className="text-[#13202C]">{myCourier.name}</strong>
            </div>
            <div>
              <span className="text-slate-500">رقم الهاتف:</span>{' '}
              <strong className="font-mono-nums text-[#13202C]" dir="ltr">
                {myCourier.phone}
              </strong>
            </div>
            <div>
              <span className="text-slate-500">نطاق التوصيل:</span>{' '}
              <strong className="text-[#13202C]">{myCourier.zone || 'غير محدد'}</strong>
            </div>
            <div>
              <span className="text-slate-500">وسيلة التوصيل:</span>{' '}
              <strong className="text-[#13202C]">
                {myCourier.vehicleType ? COURIER_VEHICLE_LABELS[myCourier.vehicleType] : 'غير محدد'}
              </strong>
            </div>
          </div>

          <div className="flex items-center justify-end">
            <button
              type="button"
              onClick={onBack}
              className="px-5 py-2.5 bg-[#13202C] text-white text-xs font-bold rounded-lg hover:bg-[#C86D24] transition-colors cursor-pointer"
            >
              العودة للمتجر
            </button>
          </div>
        </div>
      );
    }

    // Regular user: Temporarily Paused Courier Account
    if (myCourier && !myCourier.active && (!myCourier.status || myCourier.status === 'approved')) {
      return (
        <div className="max-w-xl mx-auto bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-4">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-50 border border-amber-200 text-[#C86D24] flex items-center justify-center">
            <ShieldAlert className="w-7 h-7" />
          </div>
          <h1 className="font-display text-xl font-bold text-[#13202C]">
            حساب المندوب موقوف مؤقتاً
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            تم إيقاف حساب المندوب الخاص بك مؤقتاً من قِبل الإدارة. يرجى التواصل مع مشرفي شركة سند لإعادة التفعيل.
          </p>
          <button
            type="button"
            onClick={onBack}
            className="px-5 py-2.5 bg-[#13202C] text-white text-xs font-bold rounded-lg hover:bg-[#C86D24] transition-colors cursor-pointer"
          >
            العودة للمتجر
          </button>
        </div>
      );
    }

    // Regular user: Rejected Application Notice (with option to edit & resubmit)
    if (myCourier?.status === 'rejected' && !resubmitMode) {
      return (
        <div className="max-w-xl mx-auto bg-white border border-rose-200 rounded-2xl p-8 text-center space-y-4">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center">
            <XCircle className="w-7 h-7" />
          </div>
          <h1 className="font-display text-xl font-bold text-[#13202C]">
            لم يتم قبول طلب الانضمام السابق
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            يمكنك تحديث بياناتك (رقم الهاتف أو نطاق العمل أو وسيلة التوصيل) وإعادة إرسال الطلب للمراجعة مرة أخرى.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                setApplyName(myCourier.name || '');
                setApplyPhone(myCourier.phone || '');
                setApplyZone(myCourier.zone || '');
                setApplyVehicle(myCourier.vehicleType || 'motorcycle');
                setApplyNotes(myCourier.notes || '');
                setResubmitMode(true);
              }}
              className="px-5 py-2.5 bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-xs font-bold rounded-lg transition-colors cursor-pointer"
            >
              تعديل البيانات وإعادة التقديم
            </button>
            <button
              type="button"
              onClick={onBack}
              className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-[#13202C] text-xs font-bold rounded-lg transition-colors cursor-pointer"
            >
              العودة للمتجر
            </button>
          </div>
        </div>
      );
    }

    // Join as Delivery Courier Onboarding & Application Form
    return (
      <div className="max-w-3xl mx-auto space-y-6">
        {/* Hero Banner */}
        <div className="bg-gradient-to-l from-[#13202C] to-[#1D3244] text-white rounded-2xl p-6 sm:p-7 space-y-4">
          <div className="flex items-start gap-4">
            <div className="w-13 h-13 rounded-2xl bg-[#C86D24] text-white flex items-center justify-center shrink-0 shadow-sm">
              <Bike className="w-7 h-7" />
            </div>
            <div className="space-y-1.5">
              <h1 className="font-display text-xl sm:text-2xl font-extrabold">
                انضم كمندوب توصيل في منصة سند
              </h1>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                انضم لفريق توصيل شركة سند وابدأ بتوصيل طلبات موظفي الشركات المتعاقدة مع متابعة فورية للعناوين على خرائط جوجل وكشف عهدة يومي واضح ومنظم.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
            <div className="bg-white/10 border border-white/10 rounded-xl p-3 space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#FCD34D]">
                <Truck className="w-4 h-4" />
                <span>طلبات مستمرة يومياً</span>
              </div>
              <p className="text-[11px] text-slate-300 leading-relaxed">
                استلم الطلبات المسندة إليك مباشرة بتفاصيل العميل والمنتجات.
              </p>
            </div>
            <div className="bg-white/10 border border-white/10 rounded-xl p-3 space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#FCD34D]">
                <Navigation className="w-4 h-4" />
                <span>خرائط وواتساب بضغطة زر</span>
              </div>
              <p className="text-[11px] text-slate-300 leading-relaxed">
                افتح عنوان التوصيل على خرائط جوجل وتواصل مع العميل فوراً.
              </p>
            </div>
            <div className="bg-white/10 border border-white/10 rounded-xl p-3 space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#FCD34D]">
                <Wallet className="w-4 h-4" />
                <span>كشف عهدة يومي دقيق</span>
              </div>
              <p className="text-[11px] text-slate-300 leading-relaxed">
                حساب تلقائي للنقدية المحصّلة عند الاستلام وتفريق واضح للطلبات الآجلة.
              </p>
            </div>
          </div>
        </div>

        {/* Application Card */}
        {!userUid || !userEmail ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 text-center space-y-4">
            <h2 className="font-display text-lg font-bold text-[#13202C]">
              سجّل دخولك أولاً لتقديم طلب الانضمام كمندوب توصيل
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
              نستخدم حساب جوجل الموثّق الخاص بك لربط حساب المندوب ومتابعة حالة طلبك وتفعيله فور موافقة الإدارة.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => onRequestAuth?.()}
                className="px-6 py-2.5 bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-xs sm:text-sm font-bold rounded-xl transition-colors cursor-pointer"
              >
                تسجيل الدخول والتقديم الآن
              </button>
              <button
                type="button"
                onClick={onBack}
                className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-[#13202C] text-xs sm:text-sm font-bold rounded-xl transition-colors cursor-pointer"
              >
                العودة للمتجر
              </button>
            </div>
          </div>
        ) : (
          <form
            onSubmit={handleSubmitCourierApplication}
            className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4"
          >
            <div>
              <h2 className="font-display text-base sm:text-lg font-bold text-[#13202C]">
                بيانات طلب الانضمام كمندوب توصيل
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                أكمل البيانات التالية وسيتواصل معك فريق تشغيل سند لتفعيل حسابك.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  الاسم الكامل *
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={120}
                  value={applyName}
                  onChange={(e) => setApplyName(e.target.value)}
                  placeholder="مثال: كريم سامي محمد"
                  className="w-full text-sm px-3.5 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-xl focus:outline-none focus:border-[#C86D24]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  رقم الهاتف / الواتساب *
                </label>
                <input
                  type="tel"
                  required
                  minLength={8}
                  maxLength={25}
                  value={applyPhone}
                  onChange={(e) => setApplyPhone(e.target.value)}
                  placeholder="01012345678"
                  dir="ltr"
                  className="w-full text-sm text-right px-3.5 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-xl focus:outline-none focus:border-[#C86D24]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  البريد الإلكتروني (مربوط بحسابك)
                </label>
                <input
                  type="email"
                  readOnly
                  value={userEmail}
                  dir="ltr"
                  className="w-full text-sm text-right px-3.5 py-2.5 bg-slate-100 border border-slate-200 rounded-xl text-slate-500 cursor-not-allowed"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  وسيلة التوصيل *
                </label>
                <select
                  value={applyVehicle}
                  onChange={(e) => setApplyVehicle(e.target.value as CourierVehicleType)}
                  className="w-full text-sm px-3.5 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-xl focus:outline-none focus:border-[#C86D24] cursor-pointer"
                >
                  {VEHICLE_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {COURIER_VEHICLE_LABELS[opt]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  نطاق / مناطق التوصيل المفضلة *
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={120}
                  value={applyZone}
                  onChange={(e) => setApplyZone(e.target.value)}
                  placeholder="مثال: مدينة نصر، مصر الجديدة، التجمع الخامس، المعادي..."
                  className="w-full text-sm px-3.5 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-xl focus:outline-none focus:border-[#C86D24]"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  ملاحظات إضافية أو خبرة سابقة (اختياري)
                </label>
                <textarea
                  rows={3}
                  maxLength={400}
                  value={applyNotes}
                  onChange={(e) => setApplyNotes(e.target.value)}
                  placeholder="اكتب أوقات التفرغ المتاحة أو أي ملاحظات تود مشاركتها مع الإدارة..."
                  className="w-full text-sm px-3.5 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-xl focus:outline-none focus:border-[#C86D24] resize-none"
                />
              </div>
            </div>

            {applyError && (
              <div className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-4 py-3">
                {applyError}
              </div>
            )}
            {applySuccess && (
              <div className="text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3">
                {applySuccess}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={onBack}
                className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-[#13202C] text-xs font-bold rounded-xl transition-colors cursor-pointer"
              >
                العودة للمتجر
              </button>
              <button
                type="submit"
                disabled={submittingApp}
                className="inline-flex items-center gap-2 px-6 py-2.5 bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-xs sm:text-sm font-bold rounded-xl disabled:opacity-50 transition-colors cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span>{submittingApp ? 'جاري إرسال الطلب...' : 'إرسال طلب الانضمام كمندوب توصيل'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    );
  }

  const todayKey = toLocalDateKey(new Date());
  const custodyWaUrl = buildWhatsAppUrl(
    '',
    buildCourierCustodyWhatsAppMessage({
      courierName: activeCourier.name,
      dateLabel: formatDateHeadingAr(selectedDateKey),
      deliveredCount: dailyCustody.dayDelivered.length,
      codOrdersCount: dailyCustody.codOrders.length,
      codTotalCollected: dailyCustody.codTotalCollected,
      deferredOrdersCount: dailyCustody.deferredOrders.length,
      activeCount: activeDeliveries.length,
    })
  );

  return (
    <div className="space-y-6">
      {/* Supervisor Pending Applications Banner (if any) */}
      {supervisorPendingRequestsCard}

      {/* Header Banner */}
      <div className="bg-gradient-to-l from-[#13202C] to-[#1D3244] text-white rounded-2xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-12 h-12 rounded-xl bg-[#C86D24] text-white flex items-center justify-center shrink-0 shadow-sm">
            <Truck className="w-6 h-6" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-xl sm:text-2xl font-extrabold">
                حساب مندوب التوصيل — {activeCourier.name}
              </h1>
              {activeCourier.zone && (
                <span className="px-2.5 py-0.5 rounded-md bg-white/15 text-[#FCD34D] text-[11px] font-bold">
                  نطاق: {activeCourier.zone}
                </span>
              )}
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-amber-400/20 border border-amber-300/40 text-[#FCD34D] text-[11px] font-bold">
                <Star className="w-3.5 h-3.5 fill-[#FCD34D] text-[#FCD34D]" />
                {ratingStats.count > 0 ? (
                  <span className="font-mono-nums">
                    {ratingStats.avg.toFixed(1)} ({ratingStats.count} تقييم)
                  </span>
                ) : (
                  <span>لا توجد تقييمات بعد</span>
                )}
              </span>
            </div>
            <p className="text-xs text-slate-300 mt-1">
              استعرض الطلبات المُسندة إليك، تواصل مع العميل عبر واتساب أو الهاتف، وحدّث حالة التسليم مع كشف العهدة اليومي تلقائياً.
            </p>
          </div>
        </div>

        {/* Supervisor/Owner Courier Preview Switcher */}
        {isSupervisor && approvedCouriers.length > 0 && (
          <div className="flex items-center gap-2 bg-white/10 border border-white/15 rounded-xl px-3 py-2 shrink-0">
            <span className="text-[11px] text-slate-200 whitespace-nowrap">معاينة مندوب:</span>
            <select
              value={previewCourierId}
              onChange={(e) => setPreviewCourierId(e.target.value)}
              className="bg-transparent text-xs font-bold text-white focus:outline-none cursor-pointer"
            >
              {approvedCouriers.map((c) => (
                <option key={c.id} value={c.id} className="text-[#13202C] bg-white">
                  {c.name} {c.zone ? `(${c.zone})` : ''} {!c.active ? '[موقوف]' : ''}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Courier Live Tracking & Availability Bar */}
      {myCourier?.active && activeCourier.id === myCourier.id && (
        <div className="bg-white border border-slate-200 rounded-2xl p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs">
            <span
              className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                myCourier.isOnline ? 'bg-emerald-500' : 'bg-slate-400'
              }`}
            />
            <div>
              <div className="font-bold text-[#13202C]">
                {myCourier.isOnline ? 'أنت متصل الآن ومتاح لاستقبال الطلبات' : 'حالتك غير متصل حالياً'}
              </div>
              <div className="text-[11px] text-slate-500">
                {typeof myCourier.lastLat === 'number'
                  ? `آخر تحديث موقع GPS: ${formatTimeAr(myCourier.lastLocationAt)}`
                  : 'شارك موقعك المباشر ليتمكن مشرف قسم الدليفري من توجيه أقرب المشاوير إليك'}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={updatingTracking}
              onClick={() => void handleToggleOnlineStatus()}
              className={`px-3 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer disabled:opacity-50 ${
                myCourier.isOnline
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                  : 'bg-[#13202C] text-white border-[#13202C] hover:bg-[#C86D24]'
              }`}
            >
              {myCourier.isOnline ? 'تحويل لغير متصل' : 'تفعيل وضع متصل'}
            </button>
            <button
              type="button"
              disabled={updatingTracking}
              onClick={() => void handleShareLiveGps()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
            >
              <LocateFixed className={`w-3.5 h-3.5 ${updatingTracking ? 'animate-spin' : ''}`} />
              <span>تحديث موقعي للمشرف (GPS)</span>
            </button>
          </div>
        </div>
      )}

      {/* Quick KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>طلبات قيد التوصيل</span>
            <Truck className="w-4 h-4 text-[#C86D24]" />
          </div>
          <div className="font-mono-nums text-2xl font-extrabold text-[#13202C] mt-1">
            {activeDeliveries.length}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">بانتظار التسليم للعملاء</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>مُسلّمة اليوم</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="font-mono-nums text-2xl font-extrabold text-emerald-700 mt-1">
            {dailyCustody.dayDelivered.length}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {selectedDateKey === todayKey ? 'خلال اليوم' : selectedDateKey}
          </div>
        </div>

        <div className="bg-gradient-to-br from-[#13202C] to-[#1D3143] text-white rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-300">
            <span>عهدة الكاش للتوريد</span>
            <Wallet className="w-4 h-4 text-[#F59E0B]" />
          </div>
          <div className="font-mono-nums text-2xl font-extrabold text-[#F59E0B] mt-1">
            {formatEGP(dailyCustody.codTotalCollected)}
          </div>
          <div className="text-[11px] text-slate-300 mt-0.5">
            من {dailyCustody.codOrders.length} طلب دفع عند الاستلام
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>طلبات آجل / تقسيط</span>
            <Banknote className="w-4 h-4 text-sky-600" />
          </div>
          <div className="font-mono-nums text-2xl font-extrabold text-[#13202C] mt-1">
            {dailyCustody.deferredOrders.length}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            بقيمة {formatEGP(dailyCustody.deferredTotal)} (بدون كاش)
          </div>
        </div>

        <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-4 col-span-2 lg:col-span-1">
          <div className="flex items-center justify-between text-xs text-[#9A4E12] font-semibold">
            <span>تقييم العملاء</span>
            <Star className="w-4 h-4 text-amber-500 fill-amber-400" />
          </div>
          <div className="font-mono-nums text-2xl font-extrabold text-[#13202C] mt-1">
            {ratingStats.count > 0 ? `${ratingStats.avg.toFixed(1)} / 5` : '—'}
          </div>
          <div className="text-[11px] text-slate-600 mt-0.5">
            {ratingStats.count > 0
              ? `من إجمالي ${ratingStats.count} تقييم عميل`
              : 'سيظهر فور تقييم العملاء'}
          </div>
        </div>
      </div>

      {/* Mode Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3 print:hidden">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('deliveries')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
              activeTab === 'deliveries'
                ? 'bg-[#13202C] text-white shadow-xs'
                : 'bg-white border border-slate-200 text-slate-700 hover:border-[#C86D24]'
            }`}
          >
            <Package className="w-4 h-4 text-[#F59E0B]" />
            <span>الطلبات المسندة للتوصيل ({activeDeliveries.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('errands')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
              activeTab === 'errands'
                ? 'bg-[#C86D24] text-white shadow-xs'
                : pendingApprovalErrands.length > 0
                  ? 'bg-rose-50 border border-rose-300 text-rose-800 hover:bg-rose-100'
                  : 'bg-white border border-slate-200 text-slate-700 hover:border-[#C86D24]'
            }`}
          >
            <Bike className="w-4 h-4" />
            <span>سند وصلي طلب ({activeErrands.length})</span>
            {pendingApprovalErrands.length > 0 && (
              <span className="font-mono-nums px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-extrabold leading-none">
                {pendingApprovalErrands.length} جديد
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('custody')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
              activeTab === 'custody'
                ? 'bg-[#13202C] text-white shadow-xs'
                : 'bg-white border border-slate-200 text-slate-700 hover:border-[#C86D24]'
            }`}
          >
            <Wallet className="w-4 h-4" />
            <span>كشف العهدة اليومي</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('hr_leave')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
              activeTab === 'hr_leave'
                ? 'bg-[#13202C] text-white shadow-xs'
                : 'bg-white border border-slate-200 text-slate-700 hover:border-[#C86D24]'
            }`}
          >
            <CalendarDays className="w-4 h-4" />
            <span>إجازاتي والحوافز</span>
            {myLeaves.filter((l) => l.status === 'pending').length > 0 && (
              <span className="font-mono-nums px-1.5 py-0.5 rounded-full bg-amber-600 text-white text-[10px] leading-none">
                {myLeaves.filter((l) => l.status === 'pending').length}
              </span>
            )}
          </button>
        </div>

        {activeTab === 'deliveries' && (
          <div className="flex items-center gap-1.5">
            {(
              [
                ['active', `نشطة (${activeDeliveries.length})`],
                ['delivered', `مُسلّمة (${deliveredOrders.length})`],
                ['all', `الكل (${orders.length})`],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setDeliveryFilter(key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                  deliveryFilter === key
                    ? 'bg-amber-50 border-[#C86D24] text-[#9A4E12]'
                    : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold rounded-xl px-4 py-3 flex items-center justify-between gap-2"
        >
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="text-rose-600 hover:text-rose-800 text-xs font-bold cursor-pointer"
          >
            إغلاق
          </button>
        </div>
      )}

      {feedback && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold rounded-xl px-4 py-3">
          {feedback}
        </div>
      )}

      {/* TAB 1: ASSIGNED DELIVERIES */}
      {activeTab === 'deliveries' && (
        <>
          {!ordersLoaded ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-xs text-slate-500">
              جاري تحميل قائمة الطلبات المسندة إليك...
            </div>
          ) : visibleOrders.length === 0 ? (
            <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-10 text-center space-y-2">
              <Truck className="w-8 h-8 text-slate-300 mx-auto" />
              <h3 className="font-display text-sm font-bold text-[#13202C]">
                لا توجد طلبات في هذا القسم حالياً
              </h3>
              <p className="text-xs text-slate-500">
                فور إسناد أي طلب جديد إليك من المشرف أو صاحب الموقع سيظهر هنا مباشرة بكامل تفاصيل العنوان والعميل.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {visibleOrders.map((order) => {
                const statusMeta = ORDER_STATUS_META[order.status] || ORDER_STATUS_META.pending;
                const isCod = order.paymentMethod === 'cod';
                const isUnreadDispatch =
                  order.courierSeen === false &&
                  order.status !== 'delivered' &&
                  order.status !== 'cancelled';
                const pickupGroups = getOrderPickupGroups(order);
                const canStart =
                  order.status === 'pending' ||
                  order.status === 'confirmed' ||
                  order.status === 'preparing';
                const canDeliver =
                  order.status === 'pending' ||
                  order.status === 'confirmed' ||
                  order.status === 'preparing' ||
                  order.status === 'out_for_delivery';

                const waOnWayUrl = buildWhatsAppUrl(
                  order.phone,
                  buildCourierToCustomerWhatsAppMessage(order, activeCourier.name, 'on_the_way')
                );
                const waArrivedUrl = buildWhatsAppUrl(
                  order.phone,
                  buildCourierToCustomerWhatsAppMessage(order, activeCourier.name, 'arrived')
                );
                const mapsUrl = buildGoogleMapsSearchUrl(order.detailedAddress);

                return (
                  <div
                    key={order.id}
                    className={`bg-white rounded-2xl border p-4 sm:p-5 space-y-4 ${
                      isUnreadDispatch
                        ? 'border-rose-400 ring-2 ring-rose-500/20'
                        : order.status === 'out_for_delivery'
                          ? 'border-[#C86D24] ring-1 ring-[#C86D24]/20'
                          : 'border-slate-200'
                    }`}
                  >
                    {/* Top row */}
                    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono-nums text-base font-extrabold text-[#13202C]">
                            {order.orderNumber}
                          </span>
                          <span
                            className={`px-2.5 py-0.5 rounded-md text-[11px] font-bold border ${statusMeta.bgClass} ${statusMeta.textClass}`}
                          >
                            {statusMeta.label}
                          </span>
                          {isUnreadDispatch && (() => {
                            const ackStatus = getCourierAcceptanceStatus(order, nowMs);
                            return (
                              <>
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-600 text-white text-[11px] font-bold">
                                  <BellRing className="w-3 h-3" />
                                  <span>
                                    {ackStatus.isTimedOut
                                      ? 'انتهت مهلة الـ 90 ث — اقبل فوراً'
                                      : `قبول سريع خلال ${formatCountdownMmSs(ackStatus.remainingSeconds)}`}
                                  </span>
                                </span>
                                <button
                                  type="button"
                                  disabled={busyOrderId === order.id}
                                  onClick={() => void handleAcknowledgeOrder(order)}
                                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-extrabold transition-colors cursor-pointer disabled:opacity-50"
                                >
                                  <CheckCircle2 className="w-3 h-3" />
                                  <span>قبول واستلام المهمة ✓</span>
                                </button>
                              </>
                            );
                          })()}
                        </div>
                        <div className="text-xs text-slate-600">
                          العميل: <strong className="text-[#13202C]">{order.customerName}</strong> ·{' '}
                          الشركة: <strong>{order.companyName}</strong>
                        </div>
                      </div>

                      {/* COD vs Deferred / Online Payment Highlight Box */}
                      <div className="flex flex-col items-end gap-1.5 shrink-0">
                        <ProviderCollectionBadge
                          paymentMethod={order.paymentMethod}
                          amountEgp={order.finalTotal}
                          onlinePaymentStatus={order.onlinePaymentStatus}
                          transferVerificationStatus={order.transferVerificationStatus}
                        />
                        {!isCod && (
                          <span className="text-[11px] font-bold text-emerald-700 font-mono-nums">
                            0 ج.م نقداً من العميل (قيمة الطلب: {formatEGP(order.finalTotal)})
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-[#9A4E12] text-[11px] font-bold font-mono-nums">
                          <Truck className="w-3 h-3 shrink-0" />
                          <span>
                            {(order.codShippingFee ?? 0) > 0
                              ? `مصاريف الشحن: ${formatEGP(order.codShippingFee ?? 0)}`
                              : 'مصاريف الشحن: مجاناً (0 ج.م)'}
                          </span>
                        </span>
                        {order.shippingFeeNote && (
                          <span className="text-[11px] font-semibold text-[#9A4E12] bg-amber-50/80 border border-amber-200 rounded-md px-2 py-0.5 max-w-xs text-right">
                            تعديل شحن من المشرف: {order.shippingFeeNote}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Customer Address & Contact Actions */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                      <div className="space-y-2.5 text-xs">
                        <div className="flex items-start gap-2 bg-[#F8F9FA] border border-slate-200/80 rounded-xl p-3">
                          <MapPin className="w-4 h-4 text-[#C86D24] shrink-0 mt-0.5" />
                          <div className="space-y-1">
                            <div className="font-bold text-[#13202C]">عنوان التوصيل</div>
                            <p className="text-slate-700 leading-relaxed">{order.detailedAddress}</p>
                            {order.notes && (
                              <p className="text-[11px] text-[#9A4E12] font-semibold">
                                ملاحظة العميل: {order.notes}
                              </p>
                            )}
                          </div>
                        </div>

                        {/* One-Tap Contact & Maps Links */}
                        <div className="flex flex-wrap items-center gap-2">
                          <a
                            href={`tel:${order.phone}`}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#13202C] hover:bg-[#1E3142] text-white text-xs font-bold transition-colors"
                          >
                            <Phone className="w-3.5 h-3.5 text-[#F59E0B]" />
                            <span dir="ltr" className="font-mono-nums">
                              {order.phone}
                            </span>
                          </a>

                          <a
                            href={mapsUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-sky-50 hover:bg-sky-600 text-sky-800 hover:text-white border border-sky-200 text-xs font-bold transition-colors"
                          >
                            <Navigation className="w-3.5 h-3.5" />
                            <span>فتح الموقع (Maps)</span>
                          </a>

                          <a
                            href={waOnWayUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span>واتساب: أنا في الطريق</span>
                          </a>

                          <a
                            href={waArrivedUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-50 hover:bg-emerald-600 text-emerald-800 hover:text-white border border-emerald-200 text-xs font-bold transition-colors"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span>واتساب: وصلت الآن</span>
                          </a>
                        </div>
                      </div>

                      {/* Pickup Merchants & Order Items Summary */}
                      <div className="bg-amber-50/50 border border-amber-200 rounded-xl p-3 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#13202C]">
                            <Store className="w-4 h-4 text-[#C86D24]" />
                            <span>التجار وأماكن استلام البضاعة</span>
                          </div>
                          <span className="text-[11px] font-mono-nums font-bold text-[#9A4E12]">
                            {order.totalUnits} قطعة
                          </span>
                        </div>

                        <div className="space-y-2">
                          {pickupGroups.map((group, gIdx) => (
                            <div
                              key={`${order.id}-grp-${gIdx}`}
                              className="bg-white border border-amber-200/80 rounded-lg p-2.5 space-y-1"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-1 border-b border-slate-100 pb-1">
                                <span className="text-xs font-extrabold text-[#13202C]">
                                  {group.shopName}
                                </span>
                                {group.address && (
                                  <span className="text-[11px] text-slate-500">
                                    📍 {group.address}
                                  </span>
                                )}
                              </div>
                              {group.items.map((item, idx) => (
                                <div
                                  key={`${order.id}-${gIdx}-${idx}`}
                                  className="flex items-center justify-between gap-2 text-xs py-0.5"
                                >
                                  <span className="text-slate-700 font-medium">
                                    {item.name}
                                    {item.unitLabel ? ` (${item.unitLabel})` : ''} ×{' '}
                                    <strong className="font-mono-nums text-[#13202C]">
                                      {item.quantity}
                                    </strong>
                                  </span>
                                  <span className="font-mono-nums text-slate-500 shrink-0">
                                    {formatEGP(item.lineFinalTotal)}
                                  </span>
                                </div>
                              ))}
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Customer Rating & Review Feedback on Delivered Order */}
                    {typeof order.courierRating === 'number' && order.courierRating >= 1 && (
                      <div className="rounded-xl bg-amber-50/75 border border-amber-200 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-[#13202C]">تقييم العميل لك:</span>
                          <div className="flex items-center gap-0.5">
                            {[1, 2, 3, 4, 5].map((star) => (
                              <Star
                                key={star}
                                className={`w-3.5 h-3.5 ${
                                  star <= (order.courierRating ?? 0)
                                    ? 'text-amber-500 fill-amber-400'
                                    : 'text-slate-300'
                                }`}
                              />
                            ))}
                          </div>
                          <span className="font-mono-nums font-extrabold text-[#9A4E12]">
                            {order.courierRating}/5
                          </span>
                        </div>
                        {order.courierRatingComment && (
                          <p className="text-slate-700 font-medium">
                            «{order.courierRatingComment}»
                          </p>
                        )}
                      </div>
                    )}

                    {/* Courier Status Action Buttons */}
                    {(isUnreadDispatch || canStart || canDeliver) && (
                      <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
                        {isUnreadDispatch && (
                          <button
                            type="button"
                            disabled={busyOrderId === order.id}
                            onClick={() => void handleAcknowledgeOrder(order)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-[#9A4E12] border border-amber-300 text-xs font-bold transition-colors disabled:opacity-50 cursor-pointer"
                          >
                            <BellRing className="w-4 h-4" />
                            <span>تأكيد الاطلاع على التكليف</span>
                          </button>
                        )}
                        {canStart && (
                          <button
                            type="button"
                            disabled={busyOrderId === order.id}
                            onClick={() => handleStartDelivery(order)}
                            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-xs font-bold transition-colors disabled:opacity-50 cursor-pointer"
                          >
                            <Truck className="w-4 h-4" />
                            <span>بدء التوصيل (جاري التوصيل)</span>
                          </button>
                        )}
                        {canDeliver &&
                          (confirmDeliverOrderId === order.id ? (
                            <div className="inline-flex flex-wrap items-center gap-1.5 bg-emerald-50 border border-emerald-300 rounded-xl px-3 py-1.5">
                              <span className="text-[11px] font-bold text-emerald-900">
                                {isCod
                                  ? `هل استلمت ${formatEGP(order.finalTotal)} نقداً وسلّمت الطلب؟`
                                  : 'تأكيد تسليم الطلب للعميل نهائياً؟'}
                              </span>
                              <button
                                type="button"
                                disabled={busyOrderId === order.id}
                                onClick={() => void handleConfirmDelivered(order)}
                                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold disabled:opacity-50 cursor-pointer"
                              >
                                {busyOrderId === order.id ? 'جاري التأكيد...' : 'نعم، تأكيد التسليم'}
                              </button>
                              <button
                                type="button"
                                disabled={busyOrderId === order.id}
                                onClick={() => setConfirmDeliverOrderId(null)}
                                className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-600 text-[11px] font-semibold cursor-pointer"
                              >
                                تراجع
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              disabled={busyOrderId === order.id}
                              onClick={() => setConfirmDeliverOrderId(order.id)}
                              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors disabled:opacity-50 cursor-pointer"
                            >
                              <CheckCircle2 className="w-4 h-4" />
                              <span>
                                {isCod
                                  ? `تأكيد التسليم وتحصيل ${formatEGP(order.finalTotal)}`
                                  : 'تأكيد التسليم للعميل'}
                              </span>
                            </button>
                          ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* TAB 1B: SANAD WASSALI TALAB ERRANDS (سند وصلي طلب) */}
      {activeTab === 'errands' && (
        <div className="space-y-4">
          {!errandsLoaded ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-xs text-slate-500">
              جاري تحميل طلبات «سند وصلي طلب» المسندة إليك...
            </div>
          ) : errandDeliveries.length === 0 ? (
            <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-10 text-center space-y-2">
              <Bike className="w-8 h-8 text-slate-300 mx-auto" />
              <h3 className="font-display text-sm font-bold text-[#13202C]">
                لا توجد طلبات «سند وصلي طلب» مسندة إليك حالياً
              </h3>
              <p className="text-xs text-slate-500">
                عندما يختارك الإشراف لتوصيل طلب خاص عبر «سند وصلي طلب» سيصلك تنبيه فوري هنا للموافقة عليه.
              </p>
            </div>
          ) : (
            errandDeliveries.map((errand) => {
              const meta = ERRAND_STATUS_META[errand.status] || ERRAND_STATUS_META.assigned_to_courier;
              const isAwaitingApproval = errand.status === 'assigned_to_courier';
              const mapsUrl = buildGoogleMapsSearchUrl(errand.recipientAddress);
              const waCustomerUrl = buildWhatsAppUrl(
                errand.customerPhone,
                `السلام عليكم ${errand.customerName}، أنا ${activeCourier.name} مندوب سند المكلف بطلب «وصلي طلب» رقم ${errand.errandNumber}`
              );
              const waRecipientUrl = buildWhatsAppUrl(
                errand.recipientPhone,
                `السلام عليكم ${errand.recipientName}، أنا ${activeCourier.name} مندوب سند لتسليم طلب من ${errand.customerName} (رقم ${errand.errandNumber})`
              );

              return (
                <div
                  key={errand.id}
                  className={`bg-white rounded-2xl border p-4 sm:p-5 space-y-4 ${
                    isAwaitingApproval
                      ? 'border-rose-400 ring-2 ring-rose-500/20'
                      : errand.status === 'in_transit'
                        ? 'border-[#C86D24] ring-1 ring-[#C86D24]/20'
                        : 'border-slate-200'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono-nums text-base font-extrabold text-[#13202C]">
                          {errand.errandNumber}
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-md text-[11px] font-bold border ${meta.bgClass} ${meta.textClass}`}
                        >
                          {meta.label}
                        </span>
                        {isAwaitingApproval && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-600 text-white text-[11px] font-extrabold">
                            <BellRing className="w-3 h-3" />
                            <span>بانتظار موافقتك الآن</span>
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-600">
                        العميل المرسل: <strong className="text-[#13202C]">{errand.customerName}</strong>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <ProviderCollectionBadge
                        paymentMethod={errand.paymentMethod}
                        amountEgp={errand.finalCustomerFee}
                        serviceType="errand"
                        requestId={errand.id}
                      />
                      {errand.deliveryFeeBase > 0 && (
                        <div className="rounded-xl px-3 py-2 bg-slate-50 border border-slate-200 text-left">
                          <div className="text-[10px] font-bold text-slate-500">أجر التوصيل</div>
                          <div className="font-mono-nums text-sm font-extrabold text-[#13202C]">
                            {formatEGP(errand.deliveryFeeBase)}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Errand Notes + Pickup + Recipient */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5 text-xs">
                    <div className="rounded-xl bg-[#F8F9FA] border border-slate-200/80 p-3.5 space-y-2">
                      <div className="font-extrabold text-[#13202C]">المراد توصيله (الملاحظات)</div>
                      <p className="text-slate-800 leading-relaxed bg-white border border-slate-200 rounded-lg p-2.5">
                        {errand.itemNotes}
                      </p>
                      {errand.pickupAddress && (
                        <div className="text-slate-600">
                          <strong className="text-[#13202C]">عنوان الاستلام: </strong>
                          {errand.pickupAddress}
                        </div>
                      )}
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <a
                          href={`tel:${errand.customerPhone}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#13202C] text-white text-[11px] font-bold"
                        >
                          <Phone className="w-3 h-3 text-[#F59E0B]" />
                          <span>اتصال بالعميل</span>
                        </a>
                        <a
                          href={waCustomerUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-[11px] font-bold"
                        >
                          <MessageCircle className="w-3 h-3" />
                          <span>واتساب العميل</span>
                        </a>
                      </div>
                    </div>

                    <div className="rounded-xl bg-amber-50/50 border border-amber-200 p-3.5 space-y-2">
                      <div className="font-extrabold text-[#13202C] flex items-center gap-1.5">
                        <MapPin className="w-4 h-4 text-[#C86D24]" />
                        <span>المستلم ومكان التسليم</span>
                      </div>
                      <div className="text-slate-800">
                        <strong>{errand.recipientName}</strong> ·{' '}
                        <span dir="ltr" className="font-mono-nums font-bold">
                          {errand.recipientPhone}
                        </span>
                      </div>
                      <p className="text-slate-700 leading-relaxed">{errand.recipientAddress}</p>
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <a
                          href={`tel:${errand.recipientPhone}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#13202C] text-white text-[11px] font-bold"
                        >
                          <Phone className="w-3 h-3 text-[#F59E0B]" />
                          <span>اتصال بالمستلم</span>
                        </a>
                        <a
                          href={waRecipientUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-[11px] font-bold"
                        >
                          <MessageCircle className="w-3 h-3" />
                          <span>واتساب المستلم</span>
                        </a>
                        <a
                          href={mapsUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-50 hover:bg-sky-600 text-sky-800 hover:text-white border border-sky-200 text-[11px] font-bold transition-colors"
                        >
                          <Navigation className="w-3 h-3" />
                          <span>Maps</span>
                        </a>
                      </div>
                    </div>
                  </div>

                  {errand.supervisorNote && (
                    <div className="text-xs bg-sky-50 border border-sky-200 text-sky-900 rounded-lg px-3 py-2">
                      <strong>ملاحظة الإشراف: </strong>
                      {errand.supervisorNote}
                    </div>
                  )}

                  {/* Courier Action Buttons */}
                  {(errand.status === 'assigned_to_courier' ||
                    errand.status === 'courier_accepted' ||
                    errand.status === 'in_transit') && (
                    <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-100">
                      {errand.status === 'assigned_to_courier' && (
                        <>
                          <button
                            type="button"
                            disabled={busyErrandId === errand.id}
                            onClick={() => void handleDeclineErrand(errand)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 text-xs font-bold transition-colors disabled:opacity-50 cursor-pointer"
                          >
                            <XCircle className="w-4 h-4" />
                            <span>اعتذار / إرجاع للإشراف</span>
                          </button>
                          <button
                            type="button"
                            disabled={busyErrandId === errand.id}
                            onClick={() => void handleApproveErrand(errand)}
                            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold transition-colors disabled:opacity-50 cursor-pointer"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                            <span>الموافقة على الطلب ✓</span>
                          </button>
                        </>
                      )}

                      {errand.status === 'courier_accepted' && (
                        <button
                          type="button"
                          disabled={busyErrandId === errand.id}
                          onClick={() => void handleStartErrand(errand)}
                          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-xs font-bold transition-colors disabled:opacity-50 cursor-pointer"
                        >
                          <Truck className="w-4 h-4" />
                          <span>بدء التوصيل الآن</span>
                        </button>
                      )}

                      {(errand.status === 'courier_accepted' || errand.status === 'in_transit') && (
                        <button
                          type="button"
                          disabled={busyErrandId === errand.id}
                          onClick={() => void handleDeliverErrand(errand)}
                          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors disabled:opacity-50 cursor-pointer"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          <span>تم التسليم بنجاح ✓ ({formatEGP(errand.finalCustomerFee)})</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB 2: DAILY CASH CUSTODY REPORT (كشف العهدة اليومي) */}
      {activeTab === 'custody' && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="p-5 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-base sm:text-lg font-bold text-[#13202C]">
                كشف العهدة اليومي — {activeCourier.name}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {formatDateHeadingAr(selectedDateKey)} · تفصيل المبالغ النقدية المُحصّلة من العملاء للتوريد لخزينة سند
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 print:hidden">
              <label className="inline-flex items-center gap-1.5 bg-[#F8F9FA] border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs">
                <Calendar className="w-4 h-4 text-[#C86D24]" />
                <input
                  type="date"
                  value={selectedDateKey}
                  onChange={(e) => setSelectedDateKey(e.target.value)}
                  className="bg-transparent font-mono-nums font-bold text-[#13202C] focus:outline-none cursor-pointer"
                />
              </label>

              {selectedDateKey !== todayKey && (
                <button
                  type="button"
                  onClick={() => setSelectedDateKey(todayKey)}
                  className="px-3 py-2 rounded-lg bg-amber-50 border border-amber-200 text-[#9A4E12] text-xs font-bold cursor-pointer"
                >
                  اليوم
                </button>
              )}

              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-[#13202C] text-xs font-bold cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5 text-[#C86D24]" />
                <span>طباعة الكشف</span>
              </button>

              <a
                href={custodyWaUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>إرسال العهدة عبر واتساب</span>
              </a>
            </div>
          </div>

          {dailyCustody.dayDelivered.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <Clock className="w-8 h-8 text-slate-300 mx-auto" />
              <div className="text-sm font-bold text-[#13202C]">
                لا توجد تسليمات مسجلة في تاريخ {selectedDateKey}
              </div>
              <p className="text-xs text-slate-500">
                بمجرد ضغط «تأكيد التسليم» على أي طلب، سيُضاف تلقائياً إلى كشف العهدة اليومي هنا.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-right border-collapse min-w-[660px]">
                <thead>
                  <tr className="bg-[#F8F9FA] border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">رقم الطلب</th>
                    <th className="py-3 px-3">وقت التسليم</th>
                    <th className="py-3 px-3">العميل والشركة</th>
                    <th className="py-3 px-3">طريقة الدفع</th>
                    <th className="py-3 px-3">إجمالي الطلب</th>
                    <th className="py-3 px-4 text-left">الكاش المُحصّل (العهدة)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {dailyCustody.dayDelivered.map((order) => {
                    const isCod = order.paymentMethod === 'cod';
                    return (
                      <tr key={order.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 font-mono-nums font-bold text-[#13202C]">
                          {order.orderNumber}
                        </td>
                        <td className="py-3 px-3 font-mono-nums text-slate-600">
                          {formatTimeAr(order.deliveredAt ?? order.updatedAt)}
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-semibold text-[#13202C]">{order.customerName}</div>
                          <div className="text-[11px] text-slate-500">{order.companyName}</div>
                        </td>
                        <td className="py-3 px-3">
                          <span
                            className={`inline-block px-2 py-0.5 rounded text-[11px] font-bold ${
                              isCod
                                ? 'bg-amber-50 text-[#9A4E12] border border-amber-200'
                                : 'bg-sky-50 text-sky-800 border border-sky-200'
                            }`}
                          >
                            {PAYMENT_METHOD_LABELS[order.paymentMethod]?.label}
                          </span>
                        </td>
                        <td className="py-3 px-3 font-mono-nums text-slate-700">
                          {formatEGP(order.finalTotal)}
                        </td>
                        <td className="py-3 px-4 text-left font-mono-nums font-extrabold">
                          {isCod ? (
                            <span className="text-[#C86D24]">{formatEGP(order.finalTotal)}</span>
                          ) : (
                            <span className="text-slate-400">0 ج.م</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-slate-200 bg-[#F8F9FA] text-xs font-extrabold text-[#13202C]">
                    <td colSpan={4} className="py-3.5 px-4">
                      إجمالي العهدة النقدية المطلوب توريدها ({dailyCustody.codOrders.length} طلب كاش من أصل{' '}
                      {dailyCustody.dayDelivered.length} طلب مُسلّم)
                    </td>
                    <td className="py-3.5 px-3 font-mono-nums text-slate-600">
                      {formatEGP(dailyCustody.codTotalCollected + dailyCustody.deferredTotal)}
                    </td>
                    <td className="py-3.5 px-4 text-left font-mono-nums text-base text-[#C86D24]">
                      {formatEGP(dailyCustody.codTotalCollected)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: COURIER LEAVE REQUESTS & HR-APPROVED INCENTIVES / DEDUCTIONS */}
      {activeTab === 'hr_leave' && (
        <div className="space-y-5">
          {myCourier?.active && activeCourier.id === myCourier.id && (
            <form
              onSubmit={handleSubmitLeaveRequest}
              className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4"
            >
              <div>
                <h2 className="font-display text-base font-extrabold text-[#13202C]">
                  رفع طلب إجازة لمشرف قسم الدليفري
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  يصل الطلب مباشرة لمشرف الدليفري لمراجعته والموافقة عليه وتنسيق جدول التوصيل.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-700">نوع الإجازة</label>
                  <select
                    value={leaveType}
                    onChange={(e) => setLeaveType(e.target.value as CourierLeaveType)}
                    className="w-full text-xs px-3 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg"
                  >
                    {(Object.keys(COURIER_LEAVE_TYPE_LABELS) as CourierLeaveType[]).map((t) => (
                      <option key={t} value={t}>
                        {COURIER_LEAVE_TYPE_LABELS[t]}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-700">تاريخ البدء *</label>
                  <input
                    type="date"
                    required
                    value={leaveStartDate}
                    onChange={(e) => setLeaveStartDate(e.target.value)}
                    className="w-full text-xs px-3 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg font-mono-nums"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-700">عدد الأيام *</label>
                  <input
                    type="number"
                    min={1}
                    max={60}
                    required
                    value={leaveDays}
                    onChange={(e) => setLeaveDays(e.target.value)}
                    className="w-full text-xs px-3 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg font-mono-nums"
                  />
                </div>
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-700">السبب / ملاحظات</label>
                <textarea
                  rows={2}
                  maxLength={600}
                  value={leaveReason}
                  onChange={(e) => setLeaveReason(e.target.value)}
                  placeholder="اكتب سبب الإجازة باختصار..."
                  className="w-full text-xs px-3 py-2 bg-[#F8F9FA] border border-slate-200 rounded-lg"
                />
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={submittingLeave}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{submittingLeave ? 'جاري الإرسال...' : 'إرسال طلب الإجازة للمشرف'}</span>
                </button>
              </div>
            </form>
          )}

          {/* Leave Requests History */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
            <h3 className="font-display text-sm font-extrabold text-[#13202C]">
              سجل طلبات الإجازة ({myLeaves.length})
            </h3>
            {myLeaves.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">
                لم تقم برفع أي طلبات إجازة حتى الآن.
              </p>
            ) : (
              <div className="space-y-2.5">
                {myLeaves.map((lv) => (
                  <div
                    key={lv.id}
                    className="p-3.5 rounded-xl border border-slate-200 bg-[#FAFAF8] flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold text-[#13202C]">
                          {COURIER_LEAVE_TYPE_LABELS[lv.leaveType] || lv.leaveType}
                        </span>
                        <span className="font-mono-nums text-xs text-slate-600">
                          {lv.startDate} ({lv.durationDays} يوم)
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                            lv.status === 'approved'
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              : lv.status === 'rejected'
                                ? 'bg-rose-50 text-rose-800 border-rose-200'
                                : 'bg-amber-50 text-amber-800 border-amber-200'
                          }`}
                        >
                          {lv.status === 'approved'
                            ? 'تمت الموافقة ✓'
                            : lv.status === 'rejected'
                              ? 'مرفوضة'
                              : 'بانتظار مشرف الدليفري'}
                        </span>
                      </div>
                      {lv.reason && <p className="text-[11px] text-slate-600">{lv.reason}</p>}
                      {lv.decisionNote && (
                        <p className="text-[11px] text-indigo-800">
                          <strong>رد المشرف:</strong> {lv.decisionNote}
                        </p>
                      )}
                    </div>
                    {lv.status === 'pending' && lv.courierUid === userUid && (
                      <button
                        type="button"
                        onClick={() => void deleteDoc(doc(db, 'courierLeaveRequests', lv.id))}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-rose-700 hover:bg-rose-50 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>إلغاء</span>
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* HR-Approved Incentives & Deductions */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Award className="w-4 h-4 text-[#C86D24]" />
              <h3 className="font-display text-sm font-extrabold text-[#13202C]">
                الحوافز والخصومات المعتمدة من الموارد البشرية (HR) ({myHrAdjustments.length})
              </h3>
            </div>
            {myHrAdjustments.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">
                لا توجد حوافز أو خصومات معتمدة مسجلة حالياً.
              </p>
            ) : (
              <div className="space-y-2.5">
                {myHrAdjustments.map((adj) => (
                  <div
                    key={adj.id}
                    className="p-3.5 rounded-xl border border-slate-200 bg-[#FAFAF8] flex flex-wrap items-center justify-between gap-2"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                            adj.type === 'incentive'
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              : 'bg-rose-50 text-rose-800 border-rose-200'
                          }`}
                        >
                          {adj.type === 'incentive' ? 'حافز / مكافأة' : 'خصم'}
                        </span>
                        <span className="font-mono-nums text-sm font-extrabold text-[#13202C]">
                          {adj.type === 'incentive' ? '+' : '-'} {formatEGP(adj.amountEgp)}
                        </span>
                        {adj.periodLabel && (
                          <span className="text-[11px] text-slate-500">{adj.periodLabel}</span>
                        )}
                      </div>
                      <p className="text-xs text-slate-700">{adj.reason}</p>
                    </div>
                    <span className="text-[10px] font-bold text-emerald-700">معتمد من HR ✓</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
