import { useEffect, useMemo, useRef, useState } from 'react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  AlertCircle,
  BellRing,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  CreditCard,
  ExternalLink,
  Eye,
  FileText,
  Image as ImageIcon,
  MapPin,
  Package,
  PackageCheck,
  Phone,
  RotateCcw,
  Search,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Truck,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  Order,
  ORDER_STATUS_META,
  OrderStatus,
  PAYMENT_METHOD_LABELS,
  Product,
  TRANSFER_CHANNEL_LABELS,
  TransferChannel,
} from '../types';
import { syncMerchantOrdersStatus } from '../utils/merchantOrdersSync';
import { formatEGP } from '../utils/pricing';
import { compressImageFileToDataUrl } from '../utils/imageUpload';
import {
  getNotificationPermissionState,
  requestOrderTrackingNotificationPermission,
  showOrderStatusNotification,
} from '../utils/mobileNotifications';
import { InvoiceModal } from './InvoiceModal';
import { CourierRatingWidget } from './CourierRatingWidget';
import {
  checkPaymobWebhookOrderStatus,
  createPaymobCheckoutIntention,
} from '../utils/paymob';
import { sendSanadNotification } from '../utils/sanadNotifications';

interface OrderTrackingViewProps {
  userUid: string | null;
  isSupervisor: boolean;
  products: Product[];
  onReorderOrder: (order: Order) => void;
  onGoToAuth: () => void;
  onGoToStore: () => void;
  onGoToOrdersStatement: () => void;
  onNotificationPermissionChange?: (granted: boolean) => void;
}

interface TrackingMilestone {
  status: Exclude<OrderStatus, 'cancelled'>;
  label: string;
  description: string;
  icon: typeof ClipboardCheck;
}

const TRACKING_MILESTONES: TrackingMilestone[] = [
  {
    status: 'pending',
    label: 'قيد المراجعة',
    description: 'تم تسجيل طلبك وجاري مراجعته من فريق متجر سند.',
    icon: ClipboardCheck,
  },
  {
    status: 'confirmed',
    label: 'تم الاستلام',
    description: 'تم استلام الطلب وتأكيده وإدراجه في جدول التجهيز.',
    icon: CheckCircle2,
  },
  {
    status: 'preparing',
    label: 'جاري التجهيز',
    description: 'يتم الآن اختيار وتغليف منتجات طلبك بعناية فائقة.',
    icon: Package,
  },
  {
    status: 'out_for_delivery',
    label: 'جاري التوصيل',
    description: 'طلبك مع المندوب الآن وفي طريقه إلى عنوانك المحدد.',
    icon: Truck,
  },
  {
    status: 'delivered',
    label: 'تم التوصيل',
    description: 'تم توصيل الطلب بنجاح — نشكرك على ثقتك في متجر سند.',
    icon: PackageCheck,
  },
];

const ALL_STATUS_FILTERS: Array<{ id: OrderStatus | 'all'; label: string }> = [
  { id: 'all', label: 'جميع الطلبات' },
  { id: 'pending', label: 'قيد المراجعة' },
  { id: 'confirmed', label: 'تم الاستلام' },
  { id: 'preparing', label: 'جاري التجهيز' },
  { id: 'out_for_delivery', label: 'جاري التوصيل' },
  { id: 'delivered', label: 'تم التوصيل' },
  { id: 'cancelled', label: 'ملغي' },
];

const SUPERVISOR_STAGE_ORDER: OrderStatus[] = [
  'pending',
  'confirmed',
  'preparing',
  'out_for_delivery',
  'delivered',
  'cancelled',
];

function formatTimestampAr(ts: unknown): string {
  const date = (ts as { toDate?: () => Date } | null | undefined)?.toDate?.();
  if (!date) return 'الآن';
  return date.toLocaleString('ar-EG', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function OrderTrackingView({
  userUid,
  isSupervisor,
  products,
  onReorderOrder,
  onGoToAuth,
  onGoToStore,
  onGoToOrdersStatement,
  onNotificationPermissionChange,
}: OrderTrackingViewProps) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<OrderStatus | 'all'>('all');
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const updatingOrderRef = useRef<string | null>(null);
  const checkedPaymobOrdersRef = useRef<Set<string>>(new Set());
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [retryingPaymobOrderId, setRetryingPaymobOrderId] = useState<string | null>(null);
  const [paymobRetryNotice, setPaymobRetryNotice] = useState<{
    orderId: string;
    text: string;
    checkoutUrl?: string;
  } | null>(null);
  const [receiptPreviewOrder, setReceiptPreviewOrder] = useState<Order | null>(null);
  const [reuploadOrderId, setReuploadOrderId] = useState<string | null>(null);
  const [reuploadChannel, setReuploadChannel] = useState<TransferChannel>('instapay');
  const [reuploadSender, setReuploadSender] = useState('');
  const [reuploadImg, setReuploadImg] = useState('');
  const [reuploadBusy, setReuploadBusy] = useState(false);
  const [reuploadError, setReuploadError] = useState<string | null>(null);
  const [invoiceOrder, setInvoiceOrder] = useState<Order | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [alertsGranted, setAlertsGranted] = useState<boolean>(
    () => getNotificationPermissionState() === 'granted'
  );
  const [alertsBusy, setAlertsBusy] = useState(false);
  const [alertsFeedback, setAlertsFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!userUid) {
      setOrders([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const q = isSupervisor
      ? query(collection(db, 'orders'), limit(120))
      : query(collection(db, 'orders'), where('customerId', '==', userUid), limit(60));

    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: Order[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Order, 'id'>) }))
          .sort((a, b) => {
            const ta = (a.updatedAt as { toMillis?: () => number })?.toMillis?.() ??
              (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            const tb = (b.updatedAt as { toMillis?: () => number })?.toMillis?.() ??
              (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            return tb - ta;
          });
        setOrders(list);
        setLoading(false);
      },
      (err) => {
        setLoading(false);
        handleFirestoreError(err, OperationType.LIST, 'orders');
      }
    );

    return () => unsub();
  }, [userUid, isSupervisor]);

  // Auto-reconcile pending Visa orders against durable server-side Paymob webhook receipts
  useEffect(() => {
    if (!userUid || orders.length === 0) return;
    const candidates = orders.filter(
      (o) =>
        o.paymentMethod === 'visa' &&
        o.status !== 'cancelled' &&
        o.onlinePaymentStatus !== 'paid' &&
        !checkedPaymobOrdersRef.current.has(o.id)
    );
    if (candidates.length === 0) return;

    let cancelled = false;
    (async () => {
      for (const order of candidates.slice(0, 5)) {
        checkedPaymobOrdersRef.current.add(order.id);
        const res = await checkPaymobWebhookOrderStatus(order.id, 'orders', order.finalTotal);
        if (cancelled || !res.ok || !res.found || !res.paid || res.amountMismatch) continue;
        try {
          const patch: Record<string, unknown> = {
            onlinePaymentStatus: 'paid',
            paidAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          if (res.transactionId) patch.paymobTransactionId = res.transactionId.slice(0, 64);
          if (res.cardBrand) patch.cardBrand = res.cardBrand.slice(0, 32);
          if (res.cardLast4) patch.cardLast4 = res.cardLast4.slice(0, 8);
          await updateDoc(doc(db, 'orders', order.id), patch);
          if (!cancelled) {
            setFeedbackMsg(`تم تأكيد السداد الإلكتروني للطلب ${order.orderNumber} تلقائياً من Paymob ✓`);
          }
        } catch {
          // Non-fatal; supervisor can still reconcile via inquiry
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [userUid, orders]);

  const statusCounts = useMemo(() => {
    const counts: Record<OrderStatus, number> = {
      pending: 0,
      confirmed: 0,
      preparing: 0,
      out_for_delivery: 0,
      delivered: 0,
      cancelled: 0,
    };
    for (const order of orders) {
      if (order.status in counts) {
        counts[order.status] += 1;
      }
    }
    return counts;
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return orders.filter((order) => {
      if (statusFilter !== 'all' && order.status !== statusFilter) return false;
      if (!q) return true;
      return (
        order.orderNumber.toLowerCase().includes(q) ||
        order.customerName.toLowerCase().includes(q) ||
        order.companyName.toLowerCase().includes(q) ||
        order.phone.toLowerCase().includes(q) ||
        order.items.some((item) => item.name.toLowerCase().includes(q))
      );
    });
  }, [orders, searchTerm, statusFilter]);

  async function handleUpdateStatus(orderId: string, nextStatus: OrderStatus) {
    if (updatingOrderRef.current) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setErrorMsg('لا يوجد اتصال بالإنترنت حالياً — يرجى التحقق من الشبكة والمحاولة مرة أخرى.');
      return;
    }
    updatingOrderRef.current = orderId;
    setUpdatingOrderId(orderId);
    setFeedbackMsg(null);
    setErrorMsg(null);
    const path = `orders/${orderId}`;
    try {
      await updateDoc(doc(db, 'orders', orderId), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      const targetOrder = orders.find((o) => o.id === orderId);
      if (targetOrder) {
        void syncMerchantOrdersStatus(orderId, targetOrder.items, nextStatus);
      }
      setConfirmCancelId(null);
      setFeedbackMsg(
        `تم تحديث حالة الطلب إلى «${ORDER_STATUS_META[nextStatus]?.label ?? nextStatus}» بنجاح.`
      );
      window.setTimeout(() => setFeedbackMsg(null), 3500);
    } catch (err) {
      console.error(`Firestore UPDATE failed at ${path}:`, err);
      const code = (err as { code?: string } | null)?.code;
      if (!isSupervisor && nextStatus === 'cancelled' && code === 'permission-denied') {
        setErrorMsg('تعذر إلغاء الطلب — ربما تم تأكيده وبدأ تجهيزه بالفعل من قِبل فريق سند.');
      } else {
        setErrorMsg('تعذر تحديث حالة الطلب حالياً. يرجى المحاولة مرة أخرى.');
      }
    } finally {
      updatingOrderRef.current = null;
      setUpdatingOrderId(null);
    }
  }

  function handleClickReorder(order: Order) {
    const availableCount = order.items.filter((item) =>
      products.some((p) => p.id === item.productId && p.stock > 0)
    ).length;

    if (availableCount === 0) {
      setFeedbackMsg('أصناف هذا الطلب غير متوفرة حالياً في المخزون.');
      window.setTimeout(() => setFeedbackMsg(null), 4000);
      return;
    }

    onReorderOrder(order);
  }

  async function handleEnableOrderMobileAlerts() {
    setAlertsBusy(true);
    setAlertsFeedback(null);
    try {
      const res = await requestOrderTrackingNotificationPermission();
      setAlertsGranted(res.granted);
      setAlertsFeedback(res.statusText);
      onNotificationPermissionChange?.(res.granted);
      if (res.granted) {
        const sample = orders[0] ?? {
          id: `sample-${Date.now()}`,
          orderNumber: 'SND-2027',
          status: 'out_for_delivery' as OrderStatus,
        };
        await showOrderStatusNotification(sample);
      }
    } finally {
      setAlertsBusy(false);
    }
  }

  async function handleTestOrderMobileAlert() {
    setAlertsBusy(true);
    setAlertsFeedback(null);
    try {
      let granted = getNotificationPermissionState() === 'granted';
      if (!granted) {
        const res = await requestOrderTrackingNotificationPermission();
        granted = res.granted;
        setAlertsGranted(res.granted);
        onNotificationPermissionChange?.(res.granted);
        if (!granted) {
          setAlertsFeedback(res.statusText);
          return;
        }
      }
      const sample = orders[0] ?? {
        id: `test-${Date.now()}`,
        orderNumber: 'SND-2027',
        status: 'out_for_delivery' as OrderStatus,
      };
      const sent = await showOrderStatusNotification({
        id: `${sample.id}-test-${Date.now()}`,
        orderNumber: sample.orderNumber,
        status: sample.status,
      });
      setAlertsFeedback(
        sent
          ? `تم إرسال إشعار تجريبي لحالة الطلب #${sample.orderNumber} (${ORDER_STATUS_META[sample.status].label}) إلى موبايلك بنجاح.`
          : 'تعذر إظهار إشعار الجهاز الآن — تأكد من السماح بالإشعارات في المتصفح.'
      );
    } finally {
      setAlertsBusy(false);
    }
  }

  if (!userUid) {
    return (
      <div className="max-w-lg mx-auto my-8 bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-4">
        <div className="w-12 h-12 mx-auto rounded-full bg-slate-100 flex items-center justify-center text-[#13202C]">
          <Truck className="w-6 h-6" />
        </div>
        <h1 className="font-display text-xl font-bold text-[#13202C]">تتبع طلباتك في متجر سند</h1>
        <p className="text-sm text-slate-600 leading-relaxed">
          يرجى تسجيل الدخول لمتابعة حالة طلباتك لحظة بلحظة من قيد المراجعة حتى التوصيل.
        </p>
        <button
          type="button"
          onClick={onGoToAuth}
          className="px-6 py-2.5 bg-[#13202C] text-white text-sm font-semibold rounded-xl hover:bg-[#1E3142] transition-colors cursor-pointer"
        >
          تسجيل دخول العميل
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C86D24] mb-1">
            <Truck className="w-4 h-4" />
            <span>متابعة حية ومباشرة لحالة الطلبات</span>
          </div>
          <h1 className="font-display text-2xl font-bold text-[#13202C]">
            {isSupervisor ? 'تتبع وإدارة حالات الطلبات' : 'تتبع الطلبات'}
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            تتغير حالة الطلب تلقائياً: قيد المراجعة ← تم الاستلام ← جاري التجهيز ← جاري التوصيل ←
            تم التوصيل أو الإلغاء
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-end">
          <button
            type="button"
            onClick={onGoToOrdersStatement}
            className="px-3.5 py-2 text-xs font-semibold text-[#13202C] bg-white border border-slate-200 rounded-lg hover:border-[#C86D24] transition-colors cursor-pointer"
          >
            كشف الحساب والأقساط
          </button>
          <button
            type="button"
            onClick={onGoToStore}
            className="px-3.5 py-2 text-xs font-semibold text-white bg-[#13202C] rounded-lg hover:bg-[#C86D24] transition-colors cursor-pointer"
          >
            العودة للتسوق
          </button>
        </div>
      </div>

      {/* Light-Toned Mobile Order Status Notifications Activation Bar */}
      <section
        aria-label="تفعيل تنبيهات تغيّر حالة الطلب على الموبايل"
        className="bg-gradient-to-l from-amber-50/80 via-white to-sky-50/60 border border-amber-200/80 rounded-2xl p-4 sm:px-5 flex flex-col md:flex-row md:items-center justify-between gap-3.5"
      >
        <div className="flex items-start gap-3 min-w-0">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
              alertsGranted
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-amber-100/80 text-[#C86D24] border-amber-200'
            }`}
          >
            <BellRing className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-sm font-bold text-[#13202C]">
                تنبيهات تغيّر حالة الطلب على الموبايل
              </h2>
              {alertsGranted && (
                <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md">
                  مفعّلة الآن
                </span>
              )}
            </div>
            <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
              {alertsGranted
                ? 'سيصلك إشعار فوري على موبايلك وداخل أيقونة التنبيهات بمجرد انتقال طلبك لأي مرحلة جديدة (تم الاستلام، جاري التجهيز، جاري التوصيل، تم التوصيل).'
                : 'فعّل إشعارات الموبايل ليصلك تنبيه فوري فور تغيّر حالة تتبع طلبك لتعرف موعد تجهيزه ووصول المندوب لحظة بلحظة.'}
            </p>
            {alertsFeedback && (
              <p className="mt-1.5 text-[11px] font-semibold text-[#C86D24]">{alertsFeedback}</p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0 self-start md:self-center">
          {!alertsGranted ? (
            <button
              type="button"
              disabled={alertsBusy}
              onClick={handleEnableOrderMobileAlerts}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-xs font-bold rounded-xl transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span>{alertsBusy ? 'جاري التفعيل...' : 'تفعيل تنبيهات حالة الطلب'}</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={alertsBusy}
              onClick={handleTestOrderMobileAlert}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-amber-50 border border-amber-200 text-[#13202C] text-xs font-bold rounded-xl transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
            >
              <BellRing className="w-3.5 h-3.5 text-[#C86D24]" />
              <span>{alertsBusy ? 'جاري الإرسال...' : 'تجربة تنبيه حالة الطلب'}</span>
            </button>
          )}
        </div>
      </section>

      {/* Live Status Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-2.5">
        {SUPERVISOR_STAGE_ORDER.map((status) => {
          const meta = ORDER_STATUS_META[status];
          const active = statusFilter === status;
          return (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(active ? 'all' : status)}
              className={`p-3 rounded-xl border text-right transition-all cursor-pointer ${
                active
                  ? 'bg-[#13202C] text-white border-[#13202C] shadow-xs'
                  : 'bg-white border-slate-200 hover:border-[#C86D24]'
              }`}
            >
              <div
                className={`text-[11px] font-semibold truncate ${
                  active ? 'text-amber-300' : 'text-slate-500'
                }`}
              >
                {meta.label}
              </div>
              <div
                className={`mt-1 font-mono-nums text-xl font-extrabold ${
                  active ? 'text-white' : 'text-[#13202C]'
                }`}
              >
                {statusCounts[status]}
              </div>
            </button>
          );
        })}
      </div>

      {/* Search & Status Filter Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder={
              isSupervisor
                ? 'ابحث برقم الطلب، اسم العميل، الشركة، رقم الهاتف، أو اسم المنتج...'
                : 'ابحث برقم الطلب (مثال: SND-...) أو اسم المنتج...'
            }
            className="w-full text-sm pr-10 pl-3.5 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24] focus:bg-white"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {ALL_STATUS_FILTERS.map((f) => {
            const active = statusFilter === f.id;
            const count = f.id === 'all' ? orders.length : statusCounts[f.id];
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setStatusFilter(f.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#C86D24] text-white border-[#C86D24]'
                    : 'bg-[#F8F9FA] text-slate-700 border-slate-200 hover:border-[#C86D24]'
                }`}
              >
                {f.label} <span className="font-mono-nums opacity-85">({count})</span>
              </button>
            );
          })}
        </div>
      </div>

      {errorMsg && (
        <div className="bg-rose-50 border border-rose-200 text-rose-900 rounded-xl px-4 py-3 text-xs font-semibold flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="text-rose-700 hover:text-rose-950 font-bold text-[11px] shrink-0 cursor-pointer"
          >
            إغلاق
          </button>
        </div>
      )}

      {feedbackMsg && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl px-4 py-3 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{feedbackMsg}</span>
        </div>
      )}

      {/* Orders Tracking Cards */}
      {loading ? (
        <div className="space-y-4">
          {[1, 2].map((n) => (
            <div
              key={n}
              className="h-56 rounded-2xl bg-white border border-slate-200 animate-pulse"
            />
          ))}
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-4">
          <ShoppingBag className="w-8 h-8 mx-auto text-slate-400" />
          <h2 className="font-display text-lg font-bold text-[#13202C]">
            {orders.length === 0
              ? 'لا توجد طلبات لتتبعها حالياً'
              : 'لا توجد طلبات مطابقة لنتيجة البحث'}
          </h2>
          <p className="text-sm text-slate-500">
            {orders.length === 0
              ? 'بمجرد إتمام طلبك الأول من متجر سند سيظهر هنا فوراً مع تتبع مباشر لكل مرحلة.'
              : 'جرّب مسح البحث أو اختيار «جميع الطلبات».'}
          </p>
          {orders.length === 0 ? (
            <button
              type="button"
              onClick={onGoToStore}
              className="px-5 py-2.5 bg-[#C86D24] text-white text-sm font-semibold rounded-lg hover:bg-[#AE5D1D] transition-colors cursor-pointer"
            >
              ابدأ التسوق الآن
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setSearchTerm('');
                setStatusFilter('all');
              }}
              className="px-5 py-2.5 bg-[#13202C] text-white text-xs font-semibold rounded-lg hover:bg-[#C86D24] transition-colors cursor-pointer"
            >
              عرض جميع الطلبات
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          {filteredOrders.map((order) => {
            const meta = ORDER_STATUS_META[order.status] ?? {
              label: order.status || 'قيد المراجعة',
              bgClass: 'bg-slate-100 border-slate-200',
              textClass: 'text-slate-700',
              stepIndex: 0,
            };
            const paymentLabel =
              PAYMENT_METHOD_LABELS[order.paymentMethod]?.label ?? order.paymentMethod;
            const isCancelled = order.status === 'cancelled';
            const currentMilestone = TRACKING_MILESTONES.find((m) => m.status === order.status);
            const isUpdating = updatingOrderId === order.id;

            return (
              <article
                key={order.id}
                className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xs"
              >
                {/* Card Top Header */}
                <div className="px-5 py-4 bg-[#F8F9FA] border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-mono-nums text-sm font-extrabold text-[#13202C]">
                        طلب رقم {order.orderNumber}
                      </span>
                      <span
                        className={`text-xs font-bold px-2.5 py-0.5 rounded-md border ${meta.bgClass} ${meta.textClass}`}
                      >
                        {meta.label}
                      </span>
                      {order.paymentMethod === 'instapay_wallet' && (
                        <span
                          className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-md border ${
                            order.transferVerificationStatus === 'verified'
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              : order.transferVerificationStatus === 'rejected'
                                ? 'bg-rose-50 text-rose-800 border-rose-200'
                                : 'bg-indigo-50 text-indigo-800 border-indigo-200'
                          }`}
                        >
                          {order.transferVerificationStatus === 'verified' ? (
                            <ShieldCheck className="w-3 h-3" />
                          ) : (
                            <Smartphone className="w-3 h-3" />
                          )}
                          <span>
                            {order.transferVerificationStatus === 'verified'
                              ? 'تم تأكيد التحويل ✓'
                              : order.transferVerificationStatus === 'rejected'
                                ? 'إيصال مرفوض — يرجى إعادة الرفع'
                                : 'بانتظار مراجعة إيصال التحويل'}
                          </span>
                        </span>
                      )}
                      {order.paymentMethod === 'visa' && (
                        <span
                          className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-md border ${
                            order.onlinePaymentStatus === 'paid'
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              : order.onlinePaymentStatus === 'failed'
                                ? 'bg-rose-50 text-rose-800 border-rose-200'
                                : 'bg-sky-50 text-sky-800 border-sky-200'
                          }`}
                        >
                          {order.onlinePaymentStatus === 'paid' ? (
                            <ShieldCheck className="w-3 h-3" />
                          ) : (
                            <CreditCard className="w-3 h-3" />
                          )}
                          <span>
                            {order.onlinePaymentStatus === 'paid'
                              ? `مدفوع بالفيزا ✓${order.cardLast4 ? ` (•••• ${order.cardLast4})` : ''}`
                              : order.onlinePaymentStatus === 'failed'
                                ? 'فشل الدفع — أعد المحاولة'
                                : 'بانتظار الدفع الإلكتروني (Paymob)'}
                          </span>
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                        <span>تاريخ الطلب: {formatTimestampAr(order.createdAt)}</span>
                      </span>
                      <span>·</span>
                      <span>آخر تحديث: {formatTimestampAr(order.updatedAt)}</span>
                      <span>·</span>
                      <span className="font-semibold text-slate-700">{paymentLabel}</span>
                      {order.paymobTransactionId && (
                        <>
                          <span>·</span>
                          <span className="font-mono-nums text-emerald-700 font-semibold">
                            مرجع Paymob: #{order.paymobTransactionId}
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {!isSupervisor &&
                      order.paymentMethod === 'visa' &&
                      !isCancelled &&
                      order.onlinePaymentStatus !== 'paid' && (
                        <button
                          type="button"
                          disabled={retryingPaymobOrderId === order.id}
                          onClick={async () => {
                            setRetryingPaymobOrderId(order.id);
                            setPaymobRetryNotice(null);
                            const res = await createPaymobCheckoutIntention({
                              orderId: order.id,
                              orderNumber: order.orderNumber,
                              amountEgp: order.finalTotal,
                              customerName: order.customerName,
                              email: order.email,
                              phone: order.phone,
                              address: order.detailedAddress,
                            });
                            setRetryingPaymobOrderId(null);
                            if (res.ok && res.checkoutUrl) {
                              if (res.intentionId) {
                                void updateDoc(doc(db, 'orders', order.id), {
                                  paymobIntentionId: res.intentionId.slice(0, 120),
                                  updatedAt: serverTimestamp(),
                                }).catch(() => {});
                              }
                              setPaymobRetryNotice({
                                orderId: order.id,
                                text: 'جاري تحويلك لبوابة Paymob الآمنة لإتمام الدفع...',
                                checkoutUrl: res.checkoutUrl,
                              });
                              window.location.assign(res.checkoutUrl);
                            } else {
                              setPaymobRetryNotice({
                                orderId: order.id,
                                text:
                                  res.messageAr ||
                                  'تعذر فتح بوابة الدفع الإلكتروني حالياً. يرجى المحاولة مرة أخرى.',
                              });
                            }
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
                        >
                          <CreditCard className="w-3.5 h-3.5" />
                          <span>
                            {retryingPaymobOrderId === order.id
                              ? 'جاري تجهيز Paymob...'
                              : 'إتمام الدفع عبر Paymob'}
                          </span>
                        </button>
                      )}
                    <button
                      type="button"
                      onClick={() => handleClickReorder(order)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#13202C] rounded-lg hover:bg-[#C86D24] transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>إعادة الطلب</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setInvoiceOrder(order)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#13202C] bg-white border border-slate-200 rounded-lg hover:border-[#C86D24] transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5 text-[#C86D24]" />
                      <span>الفاتورة</span>
                    </button>
                    {!isSupervisor && order.status === 'pending' && (
                      confirmCancelId === order.id ? (
                        <div className="inline-flex items-center gap-1.5 bg-rose-50 border border-rose-200 rounded-lg px-2.5 py-1">
                          <span className="text-[11px] font-bold text-rose-900">تأكيد الإلغاء؟</span>
                          <button
                            type="button"
                            disabled={isUpdating}
                            onClick={() => void handleUpdateStatus(order.id, 'cancelled')}
                            className="px-2.5 py-1 text-[11px] font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-md disabled:opacity-50 cursor-pointer"
                          >
                            {isUpdating ? 'جاري...' : 'نعم'}
                          </button>
                          <button
                            type="button"
                            disabled={isUpdating}
                            onClick={() => setConfirmCancelId(null)}
                            className="px-1.5 py-1 text-[11px] font-semibold text-slate-600 hover:text-[#13202C] cursor-pointer"
                          >
                            تراجع
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={isUpdating}
                          onClick={() => setConfirmCancelId(order.id)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-lg hover:bg-rose-100 transition-colors cursor-pointer disabled:opacity-50"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>إلغاء الطلب</span>
                        </button>
                      )
                    )}
                  </div>
                </div>
                {paymobRetryNotice && paymobRetryNotice.orderId === order.id && (
                  <div className="px-5 py-2.5 bg-amber-50 border-b border-amber-200 text-xs text-amber-950 flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold">{paymobRetryNotice.text}</span>
                    {paymobRetryNotice.checkoutUrl && (
                      <a
                        href={paymobRetryNotice.checkoutUrl}
                        target="_top"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#13202C] text-white text-[11px] font-bold rounded-md"
                      >
                        <ExternalLink className="w-3 h-3" />
                        <span>فتح Paymob</span>
                      </a>
                    )}
                  </div>
                )}

                {order.paymentMethod === 'instapay_wallet' && (
                  <div className="px-5 py-3 bg-indigo-50/60 border-b border-indigo-200/80 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2.5 text-xs">
                      <div className="flex flex-wrap items-center gap-2 text-indigo-950">
                        <Smartphone className="w-4 h-4 text-indigo-700 shrink-0" />
                        <span className="font-bold">
                          {order.transferChannel
                            ? TRANSFER_CHANNEL_LABELS[order.transferChannel]
                            : 'إنستا باي / محفظة إلكترونية'}
                        </span>
                        {order.transferReference && (
                          <span className="font-mono-nums bg-white border border-indigo-200 px-2 py-0.5 rounded-md text-[11px]">
                            مرجع التحويل: <strong dir="ltr">{order.transferReference}</strong>
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {order.transferReceiptDataUrl && (
                          <button
                            type="button"
                            onClick={() => setReceiptPreviewOrder(order)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold bg-white border border-indigo-200 text-indigo-900 hover:bg-indigo-100 rounded-lg cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>عرض صورة الإيصال</span>
                          </button>
                        )}
                        {!isSupervisor &&
                          !isCancelled &&
                          order.transferVerificationStatus === 'rejected' && (
                            <button
                              type="button"
                              onClick={() => {
                                setReuploadOrderId(reuploadOrderId === order.id ? null : order.id);
                                setReuploadChannel(order.transferChannel || 'instapay');
                                setReuploadSender(order.transferSenderInfo || '');
                                setReuploadImg('');
                                setReuploadError(null);
                              }}
                              className="inline-flex items-center gap-1 px-3 py-1 text-[11px] font-bold bg-rose-600 hover:bg-rose-700 text-white rounded-lg cursor-pointer"
                            >
                              <Upload className="w-3.5 h-3.5" />
                              <span>إعادة رفع إيصال التحويل</span>
                            </button>
                          )}
                      </div>
                    </div>

                    {order.transferReviewNote && (
                      <div
                        className={`text-[11px] rounded-lg px-3 py-1.5 border font-semibold ${
                          order.transferVerificationStatus === 'rejected'
                            ? 'bg-rose-50 border-rose-200 text-rose-900'
                            : 'bg-emerald-50 border-emerald-200 text-emerald-900'
                        }`}
                      >
                        ملاحظة المشرف: {order.transferReviewNote}
                      </div>
                    )}

                    {reuploadOrderId === order.id && (
                      <div className="bg-white border border-indigo-200 rounded-xl p-3.5 space-y-2.5">
                        <div className="text-xs font-bold text-[#13202C]">
                          إرسال إيصال تحويل جديد للمراجعة
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {(
                            [
                              'instapay',
                              'vodafone_cash',
                              'orange_cash',
                              'etisalat_cash',
                              'we_pay',
                            ] as TransferChannel[]
                          ).map((ch) => (
                            <button
                              key={ch}
                              type="button"
                              onClick={() => setReuploadChannel(ch)}
                              className={`px-2 py-1 text-[11px] font-bold rounded-md border cursor-pointer ${
                                reuploadChannel === ch
                                  ? 'bg-[#13202C] text-white border-[#13202C]'
                                  : 'bg-slate-50 text-slate-700 border-slate-200'
                              }`}
                            >
                              {TRANSFER_CHANNEL_LABELS[ch]}
                            </button>
                          ))}
                        </div>
                        <div>
                          <input
                            type="text"
                            dir="ltr"
                            value={reuploadSender}
                            onChange={(e) => setReuploadSender(e.target.value)}
                            maxLength={80}
                            placeholder="الرقم / الحساب المحوّل منه (اختياري)"
                            className="w-full px-3 py-2 text-xs bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-indigo-600"
                          />
                        </div>
                        <div className="flex flex-wrap items-center gap-3">
                          <label className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold bg-indigo-50 hover:bg-indigo-100 text-indigo-900 border border-indigo-200 rounded-lg cursor-pointer">
                            <ImageIcon className="w-3.5 h-3.5" />
                            <span>{reuploadImg ? 'تغيير صورة الإيصال' : 'اختر صورة الإيصال الجديدة *'}</span>
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={async (e) => {
                                const file = e.target.files?.[0];
                                e.target.value = '';
                                if (!file) return;
                                setReuploadError(null);
                                try {
                                  const { dataUrl } = await compressImageFileToDataUrl(file, 95000);
                                  setReuploadImg(dataUrl);
                                } catch (err) {
                                  setReuploadError(
                                    err instanceof Error ? err.message : 'تعذر ضغط الصورة.'
                                  );
                                }
                              }}
                            />
                          </label>
                          {reuploadImg && (
                            <img
                              src={reuploadImg}
                              alt="معاينة الإيصال الجديد"
                              className="w-12 h-12 rounded-lg object-cover border border-emerald-300"
                            />
                          )}
                        </div>
                        {reuploadError && (
                          <p className="text-[11px] font-semibold text-rose-700">{reuploadError}</p>
                        )}
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setReuploadOrderId(null)}
                            className="px-3 py-1.5 text-xs font-semibold text-slate-600 hover:text-[#13202C] cursor-pointer"
                          >
                            إلغاء
                          </button>
                          <button
                            type="button"
                            disabled={reuploadBusy}
                            onClick={async () => {
                              if (!reuploadImg) {
                                setReuploadError('يرجى إرفاق صورة واضحة لإيصال التحويل.');
                                return;
                              }
                              setReuploadBusy(true);
                              setReuploadError(null);
                              try {
                                await updateDoc(doc(db, 'orders', order.id), {
                                  transferChannel: reuploadChannel,
                                  transferReference: '',
                                  transferSenderInfo: reuploadSender.trim().slice(0, 80),
                                  transferReceiptDataUrl: reuploadImg,
                                  transferVerificationStatus: 'pending_review',
                                  updatedAt: serverTimestamp(),
                                });
                                if (userUid) {
                                  void sendSanadNotification({
                                    recipientScope: 'all_supervisors',
                                    senderUid: userUid,
                                    category: 'system',
                                    title: `إعادة رفع إيصال تحويل للطلب #${order.orderNumber}`,
                                    body: `قام العميل ${order.customerName} بإعادة رفع صورة إيصال التحويل (${TRANSFER_CHANNEL_LABELS[reuploadChannel]}) بقيمة ${formatEGP(order.finalTotal)} بانتظار المراجعة.`,
                                    targetPage: 'supervisor',
                                    refId: order.id,
                                  });
                                }
                                setReuploadOrderId(null);
                                setFeedbackMsg(
                                  `تم إرسال إيصال التحويل الجديد للطلب ${order.orderNumber} للمشرف بنجاح ✓`
                                );
                              } catch (err) {
                                console.error('Receipt re-upload failed:', err);
                                setReuploadError('تعذر إرسال الإيصال الجديد حالياً. حاول مرة أخرى.');
                              } finally {
                                setReuploadBusy(false);
                              }
                            }}
                            className="px-4 py-1.5 text-xs font-bold text-white bg-indigo-700 hover:bg-indigo-800 rounded-lg cursor-pointer disabled:opacity-60"
                          >
                            {reuploadBusy ? 'جاري الإرسال...' : 'إرسال للمراجعة'}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Live Visual Tracking Stepper */}
                <div className="p-5 sm:p-6 space-y-5">
                  {isCancelled ? (
                    <div className="rounded-xl bg-rose-50 border border-rose-200 p-4 flex items-start gap-3">
                      <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                        <XCircle className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="font-display text-sm font-bold text-rose-900">
                          تم إلغاء هذا الطلب
                        </div>
                        <p className="text-xs text-rose-800/90 mt-0.5 leading-relaxed">
                          لم يتم احتساب أي مبالغ على هذا الطلب. يمكنك إعادة طلبه في أي وقت بضغطة
                          واحدة.
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {/* Current Stage Highlight Box */}
                      {currentMilestone && (
                        <div className="rounded-xl bg-[#F8F9FA] border border-slate-200/80 px-4 py-3 flex items-center gap-3">
                          <div className="w-9 h-9 rounded-lg bg-[#C86D24]/15 text-[#C86D24] flex items-center justify-center shrink-0">
                            <currentMilestone.icon className="w-5 h-5" />
                          </div>
                          <div>
                            <div className="text-xs font-bold text-[#13202C]">
                              المرحلة الحالية: {currentMilestone.label}
                            </div>
                            <p className="text-xs text-slate-600 mt-0.5">
                              {currentMilestone.description}
                            </p>
                          </div>
                        </div>
                      )}

                      {/* 5-Stage Visual Stepper */}
                      <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
                        {TRACKING_MILESTONES.map((step, idx) => {
                          const Icon = step.icon;
                          const isCompleted = idx < meta.stepIndex;
                          const isCurrent = idx === meta.stepIndex;
                          const isReached = idx <= meta.stepIndex;

                          return (
                            <div
                              key={step.status}
                              className={`relative rounded-xl border p-3 flex sm:flex-col items-center sm:items-start gap-3 sm:gap-2 transition-colors ${
                                isCurrent
                                  ? 'bg-amber-50/70 border-[#C86D24] shadow-2xs'
                                  : isCompleted
                                  ? 'bg-emerald-50/50 border-emerald-200'
                                  : 'bg-slate-50/60 border-slate-200/70'
                              }`}
                            >
                              <div className="flex items-center justify-between w-auto sm:w-full gap-2">
                                <div
                                  className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                                    isCurrent
                                      ? 'bg-[#C86D24] text-white'
                                      : isCompleted
                                      ? 'bg-emerald-600 text-white'
                                      : 'bg-white border border-slate-200 text-slate-400'
                                  }`}
                                >
                                  <Icon className="w-4 h-4" />
                                </div>
                                <span
                                  className={`hidden sm:inline-block font-mono-nums text-[10px] font-bold ${
                                    isCurrent
                                      ? 'text-[#C86D24]'
                                      : isCompleted
                                      ? 'text-emerald-700'
                                      : 'text-slate-400'
                                  }`}
                                >
                                  0{idx + 1}
                                </span>
                              </div>

                              <div className="min-w-0 flex-1 sm:w-full">
                                <div
                                  className={`text-xs font-bold ${
                                    isReached ? 'text-[#13202C]' : 'text-slate-400'
                                  }`}
                                >
                                  {step.label}
                                </div>
                                <div
                                  className={`text-[11px] mt-0.5 ${
                                    isCurrent
                                      ? 'text-[#C86D24] font-semibold'
                                      : isCompleted
                                      ? 'text-emerald-700'
                                      : 'text-slate-400'
                                  }`}
                                >
                                  {isCurrent
                                    ? 'الحالة الآن'
                                    : isCompleted
                                    ? 'مكتملة'
                                    : 'المرحلة التالية'}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Supervisor Live Status Changer */}
                  {isSupervisor && (
                    <div className="pt-4 border-t border-slate-100 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#13202C]">
                          تحديث حالة الطلب مباشرة (صلاحية المشرف):
                        </span>
                        <span className="text-[11px] text-slate-500">
                          العميل: <strong className="text-[#13202C]">{order.customerName}</strong> —{' '}
                          {order.companyName?.trim() || 'عميل فردي (بدون شركة)'}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {SUPERVISOR_STAGE_ORDER.map((st) => {
                          const active = order.status === st;
                          const isCancelBtn = st === 'cancelled';
                          return (
                            <button
                              key={st}
                              type="button"
                              disabled={isUpdating || active}
                              onClick={() => handleUpdateStatus(order.id, st)}
                              className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer disabled:cursor-default ${
                                active
                                  ? isCancelBtn
                                    ? 'bg-rose-600 text-white border-rose-600'
                                    : 'bg-[#13202C] text-white border-[#13202C]'
                                  : isCancelBtn
                                  ? 'bg-white text-rose-700 border-rose-200 hover:bg-rose-50'
                                  : 'bg-white text-[#13202C] border-slate-200 hover:border-[#C86D24] hover:text-[#C86D24]'
                              }`}
                            >
                              {ORDER_STATUS_META[st].label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Items & Delivery Footer */}
                  <div className="pt-4 border-t border-slate-100 grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
                    <div className="lg:col-span-2 space-y-1.5">
                      <div className="text-xs font-bold text-slate-500 mb-1">
                        المنتجات داخل الطلب ({order.totalUnits} وحدة):
                      </div>
                      <div className="divide-y divide-slate-100 text-xs bg-[#F8F9FA] rounded-xl px-3.5 py-1.5 border border-slate-200/60">
                        {order.items.map((item, idx) => (
                          <div
                            key={`${item.productId}-${idx}`}
                            className="py-2 flex items-center justify-between gap-3"
                          >
                            <div className="text-slate-700 min-w-0">
                              <span className="font-semibold text-[#13202C]">{item.name}</span>
                              {item.unitLabel && (
                                <span className="text-slate-500 mr-1.5">({item.unitLabel})</span>
                              )}
                              <span className="text-slate-400 mx-1.5">×</span>
                              <span className="font-mono-nums">{item.quantity}</span>
                            </div>
                            <span className="font-mono-nums font-bold text-[#13202C] shrink-0">
                              {formatEGP(item.lineFinalTotal)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="bg-[#F8F9FA] border border-slate-200/70 rounded-xl p-4 space-y-2.5 text-xs">
                      <div className="flex items-start gap-2 text-slate-600">
                        <MapPin className="w-4 h-4 text-[#C86D24] shrink-0 mt-0.5" />
                        <span>
                          {order.companyName?.trim() ? (
                            <>
                              <strong className="text-[#13202C]">{order.companyName}</strong> —{' '}
                            </>
                          ) : null}
                          {order.detailedAddress}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-slate-600">
                        <Phone className="w-4 h-4 text-[#C86D24] shrink-0" />
                        <span className="font-mono-nums" dir="ltr">
                          {order.phone}
                        </span>
                      </div>
                      {order.assignedCourierName && (
                        <div className="flex items-center gap-2 text-slate-700">
                          <Truck className="w-4 h-4 text-[#C86D24] shrink-0" />
                          <span>
                            مندوب التوصيل:{' '}
                            <strong className="text-[#13202C]">{order.assignedCourierName}</strong>
                          </span>
                        </div>
                      )}
                      {(order.codShippingFee ?? 0) > 0 && (
                        <div className="pt-2 border-t border-slate-200/70 space-y-0.5 text-xs">
                          <div className="flex items-center justify-between">
                            <span className="font-semibold text-[#9A4E12]">
                              مصاريف الشحن والتوصيل
                            </span>
                            <span className="font-mono-nums font-bold text-[#9A4E12]">
                              + {formatEGP(order.codShippingFee ?? 0)}
                            </span>
                          </div>
                          {order.shippingFeeNote && (
                            <div className="text-[11px] text-slate-500">
                              ملاحظة الشحن: {order.shippingFeeNote}
                            </div>
                          )}
                        </div>
                      )}
                      <div className="pt-2.5 border-t border-slate-200 flex items-center justify-between">
                        <span className="font-semibold text-slate-600">الإجمالي النهائي</span>
                        <span className="font-mono-nums text-base font-extrabold text-[#13202C]">
                          {formatEGP(order.finalTotal)}
                        </span>
                      </div>
                      {order.paymentMethod === 'installment3' && (
                        <div className="text-[11px] font-semibold text-[#C86D24] text-left tabular-nums">
                          {formatEGP(order.monthlyInstallment)} شهرياً لمدة 3 شهور
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Delivery Courier Rating Widget (Shown for Delivered Orders) */}
                  <CourierRatingWidget
                    order={order}
                    canRate={Boolean(userUid && order.customerId === userUid)}
                  />
                </div>
              </article>
            );
          })}
        </div>
      )}

      <InvoiceModal order={invoiceOrder} onClose={() => setInvoiceOrder(null)} />

      {receiptPreviewOrder && receiptPreviewOrder.transferReceiptDataUrl && (
        <div
          className="fixed inset-0 z-[90] bg-[#13202C]/80 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setReceiptPreviewOrder(null)}
          role="dialog"
          aria-modal="true"
          aria-label="صورة إيصال التحويل"
        >
          <div
            className="bg-white rounded-2xl max-w-xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-sm font-bold text-[#13202C]">
                  إيصال تحويل طلب {receiptPreviewOrder.orderNumber}
                </div>
                {receiptPreviewOrder.transferReference && (
                  <div className="text-[11px] text-slate-600">
                    رقم التحويل المرجعي:{' '}
                    <strong className="font-mono-nums" dir="ltr">
                      {receiptPreviewOrder.transferReference}
                    </strong>
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => setReceiptPreviewOrder(null)}
                aria-label="إغلاق صورة الإيصال"
                className="p-1.5 rounded-lg text-slate-500 hover:text-[#13202C] hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 overflow-auto bg-slate-50 flex items-center justify-center">
              <img
                src={receiptPreviewOrder.transferReceiptDataUrl}
                alt={`صورة إيصال التحويل للطلب ${receiptPreviewOrder.orderNumber}`}
                className="max-w-full max-h-[70vh] object-contain rounded-xl border border-slate-200 bg-white"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
