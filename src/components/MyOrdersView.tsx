import { useEffect, useMemo, useRef, useState } from 'react';
import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  CalendarClock,
  CheckCircle2,
  FileText,
  PackageCheck,
  RefreshCw,
  RotateCcw,
  ShoppingBag,
  Star,
  Store,
  Truck,
  Wallet,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  CompanyLimit,
  companyNameToId,
  DEFAULT_MONTHLY_CREDIT_LIMIT_EGP,
  EmployeeVerification,
  Order,
  ORDER_STATUS_META,
  PAYMENT_METHOD_LABELS,
  Product,
  RETURN_REASON_LABELS,
  RETURN_RESOLUTION_LABELS,
  RETURN_STATUS_META,
  ReturnRequest,
  UserProfile,
} from '../types';
import { formatEGP } from '../utils/pricing';
import { checkPaymobWebhookOrderStatus } from '../utils/paymob';
import { buildInstallmentSchedule } from '../utils/exportUtils';
import {
  calculateRevolvingCreditSummary,
  resolveEffectiveCreditLimit,
} from '../utils/creditLimit';
import { syncMerchantOrdersStatus } from '../utils/merchantOrdersSync';
import { InvoiceModal } from './InvoiceModal';
import { CourierRatingWidget } from './CourierRatingWidget';
import { ReturnRequestModal } from './ReturnRequestModal';

interface MyOrdersViewProps {
  userUid: string | null;
  userProfile: UserProfile | null;
  employeeVerification?: EmployeeVerification | null;
  products: Product[];
  onReorderOrder: (order: Order) => void;
  onGoToAuth: () => void;
  onGoToStore: () => void;
  onRateMerchant?: (merchantId: string) => void;
}

const PROGRESS_STEPS = [
  'قيد المراجعة',
  'تم الاستلام',
  'جاري التجهيز',
  'جاري التوصيل',
  'تم التوصيل',
];

type OrdersTab = 'orders' | 'statement' | 'returns';

export function MyOrdersView({
  userUid,
  userProfile,
  employeeVerification = null,
  products,
  onReorderOrder,
  onGoToAuth,
  onGoToStore,
  onRateMerchant,
}: MyOrdersViewProps) {
  const [activeTab, setActiveTab] = useState<OrdersTab>('orders');
  const [orders, setOrders] = useState<Order[]>([]);
  const [returnRequests, setReturnRequests] = useState<ReturnRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [invoiceOrder, setInvoiceOrder] = useState<Order | null>(null);
  const [returnModalOrder, setReturnModalOrder] = useState<Order | null>(null);
  const [returnSuccessNotice, setReturnSuccessNotice] = useState<string | null>(null);
  const [companyLimitEgp, setCompanyLimitEgp] = useState<number>(DEFAULT_MONTHLY_CREDIT_LIMIT_EGP);
  const [reorderNotice, setReorderNotice] = useState<string | null>(null);
  const checkedPaymobOrdersRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!userUid) {
      setOrders([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const q = query(collection(db, 'orders'), where('customerId', '==', userUid), limit(80));

    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: Order[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Order, 'id'>) }))
          .sort((a, b) => {
            const ta = (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            const tb = (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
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
  }, [userUid]);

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
        } catch {
          // Non-fatal
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [userUid, orders]);

  // Listen to customer's own electronic Return & Exchange requests
  useEffect(() => {
    if (!userUid) {
      setReturnRequests([]);
      return;
    }
    const q = query(
      collection(db, 'returnRequests'),
      where('customerId', '==', userUid),
      limit(50)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: ReturnRequest[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<ReturnRequest, 'id'>) }))
          .sort((a, b) => {
            const ta = (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            const tb = (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            return tb - ta;
          });
        setReturnRequests(list);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'returnRequests');
      }
    );
    return () => unsub();
  }, [userUid]);

  const latestReturnByOrderId = useMemo(() => {
    const map = new Map<string, ReturnRequest>();
    for (const req of returnRequests) {
      if (!map.has(req.orderId)) {
        map.set(req.orderId, req);
      }
    }
    return map;
  }, [returnRequests]);

  // Fetch company monthly credit limit configured by Site Owner (graceful fallback to 5,000 EGP)
  useEffect(() => {
    const companyName = userProfile?.companyName?.trim() || orders[0]?.companyName?.trim() || '';
    if (!userUid || !companyName) {
      setCompanyLimitEgp(DEFAULT_MONTHLY_CREDIT_LIMIT_EGP);
      return;
    }

    let cancelled = false;
    const compId = companyNameToId(companyName);
    getDoc(doc(db, 'companyLimits', compId))
      .then((snap) => {
        if (cancelled) return;
        if (snap.exists()) {
          const data = snap.data() as Omit<CompanyLimit, 'id'>;
          if (typeof data.monthlyLimitEgp === 'number' && data.monthlyLimitEgp >= 500) {
            setCompanyLimitEgp(data.monthlyLimitEgp);
            return;
          }
        }
        setCompanyLimitEgp(DEFAULT_MONTHLY_CREDIT_LIMIT_EGP);
      })
      .catch(() => {
        if (!cancelled) setCompanyLimitEgp(DEFAULT_MONTHLY_CREDIT_LIMIT_EGP);
      });

    return () => {
      cancelled = true;
    };
  }, [userUid, userProfile?.companyName, orders]);

  const resolvedLimit = resolveEffectiveCreditLimit(
    employeeVerification,
    companyLimitEgp,
    userProfile
  );

  const statement = useMemo(() => {
    const activeOrders = orders.filter((o) => o.status !== 'cancelled');
    const schedule = buildInstallmentSchedule(activeOrders);
    const credit = calculateRevolvingCreditSummary(activeOrders, resolvedLimit.totalLimit);

    let salaryTotal = 0;
    let installmentTotal = 0;
    let currentMonthDue = 0;

    for (const row of schedule) {
      if (row.status === 'paid') continue;
      if (row.paymentMethod === 'salary') {
        salaryTotal += row.amount;
      } else {
        installmentTotal += row.amount;
      }
      if (row.status === 'due_soon') {
        currentMonthDue += row.amount;
      }
    }

    const hasCompany = Boolean(userProfile?.companyName && userProfile.companyName.trim().length >= 2);
    const hasCreditEligibility = hasCompany || schedule.length > 0;

    return {
      schedule,
      salaryTotal,
      installmentTotal,
      currentMonthDue,
      hasCreditEligibility,
      totalLimit: hasCreditEligibility ? credit.totalLimit : 0,
      usedCredit: credit.usedCredit,
      remainingCredit: hasCreditEligibility ? credit.availableCredit : 0,
      restoredCredit: credit.restoredCredit,
      creditPercent: hasCreditEligibility ? credit.usagePercent : 0,
    };
  }, [orders, resolvedLimit.totalLimit, userProfile?.companyName]);

  useEffect(() => {
    if (!statement.hasCreditEligibility && activeTab === 'statement') {
      setActiveTab('orders');
    }
  }, [statement.hasCreditEligibility, activeTab]);

  async function handleCancelOrder(orderId: string) {
    setCancellingId(orderId);
    const path = `orders/${orderId}`;
    try {
      await updateDoc(doc(db, 'orders', orderId), {
        status: 'cancelled',
        updatedAt: serverTimestamp(),
      });
      const targetOrder = orders.find((o) => o.id === orderId);
      if (targetOrder) {
        void syncMerchantOrdersStatus(orderId, targetOrder.items, 'cancelled');
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    } finally {
      setCancellingId(null);
    }
  }

  function handleClickReorder(order: Order) {
    const availableCount = order.items.filter((item) =>
      products.some((p) => p.id === item.productId && p.stock > 0)
    ).length;

    if (availableCount === 0) {
      setReorderNotice('أصناف هذا الطلب غير متوفرة حالياً في المخزون.');
      window.setTimeout(() => setReorderNotice(null), 4000);
      return;
    }

    onReorderOrder(order);
  }

  if (!userUid) {
    return (
      <div className="max-w-lg mx-auto my-8 bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-4">
        <div className="w-12 h-12 mx-auto rounded-full bg-slate-100 flex items-center justify-center text-[#13202C]">
          <PackageCheck className="w-6 h-6" />
        </div>
        <h1 className="font-display text-xl font-bold text-[#13202C]">تتبع طلباتك وكشف حسابك في سند</h1>
        <p className="text-sm text-slate-600 leading-relaxed">
          يرجى تسجيل الدخول بحساب العميل لعرض سجل طلباتك، جدول الأقساط الشهرية، الحد الائتماني، والفواتير.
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
      {/* Header & Two-Tab Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#13202C]">
            {statement.hasCreditEligibility ? 'طلباتي وكشف الحساب الشهري' : 'طلباتي'}
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {statement.hasCreditEligibility
              ? 'تتبع الطلبات، إعادة الطلب السريع، الفواتير الرسمية، وجدول الأقساط والحد الائتماني'
              : 'تتبع طلباتك، إعادة الطلب السريع، والفواتير الرسمية (كاش · إنستا باي / محافظ · فيزا)'}
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
          <button
            type="button"
            onClick={() => setActiveTab('orders')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'orders'
                ? 'bg-white text-[#13202C] shadow-xs'
                : 'text-slate-600 hover:text-[#13202C]'
            }`}
          >
            <PackageCheck className="w-3.5 h-3.5" />
            <span>تتبع الطلبات ({orders.length})</span>
          </button>
          {statement.hasCreditEligibility && (
            <button
              type="button"
              onClick={() => setActiveTab('statement')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'statement'
                  ? 'bg-white text-[#13202C] shadow-xs'
                  : 'text-slate-600 hover:text-[#13202C]'
              }`}
            >
              <Wallet className="w-3.5 h-3.5" />
              <span>كشف الحساب والأقساط</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setActiveTab('returns')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'returns'
                ? 'bg-white text-[#13202C] shadow-xs'
                : 'text-slate-600 hover:text-[#13202C]'
            }`}
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>الاستبدال والاسترجاع ({returnRequests.length})</span>
          </button>
        </div>
      </div>

      {reorderNotice && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 text-xs font-semibold text-amber-900">
          {reorderNotice}
        </div>
      )}

      {returnSuccessNotice && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3 text-xs font-semibold text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{returnSuccessNotice}</span>
        </div>
      )}

      {loading ? (
        <div className="space-y-4">
          {[1, 2].map((n) => (
            <div
              key={n}
              className="h-44 rounded-2xl bg-white border border-slate-200 animate-pulse"
            />
          ))}
        </div>
      ) : activeTab === 'statement' ? (
        /* TAB 2: EMPLOYEE ACCOUNT STATEMENT, CREDIT LIMIT & MONTHLY INSTALLMENT SCHEDULE */
        <div className="space-y-6">
          {/* 4 Summary Financial Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="text-xs font-medium text-slate-500">المستحق عند المرتب القادم</div>
              <div className="mt-2 font-mono-nums text-2xl font-extrabold text-[#13202C]">
                {formatEGP(statement.currentMonthDue)}
              </div>
              <div className="mt-1 text-[11px] text-slate-400">دفعات المرتب وأقساط الشهر القادم</div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="text-xs font-medium text-slate-500">إجمالي رصيد الدفع عند المرتب</div>
              <div className="mt-2 font-mono-nums text-2xl font-extrabold text-[#13202C]">
                {formatEGP(statement.salaryTotal)}
              </div>
              <div className="mt-1 text-[11px] text-slate-400">طلبات السداد عند صرف الراتب</div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="text-xs font-medium text-slate-500">إجمالي رصيد التقسيط (3 شهور)</div>
              <div className="mt-2 font-mono-nums text-2xl font-extrabold text-[#C86D24]">
                {formatEGP(statement.installmentTotal)}
              </div>
              <div className="mt-1 text-[11px] text-slate-400">الأقساط المتبقية غير المسددة</div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="text-xs font-medium text-slate-500">الرصيد الائتماني المتاح الآن</div>
              <div className="mt-2 font-mono-nums text-2xl font-extrabold text-emerald-700">
                {formatEGP(statement.remainingCredit)}
              </div>
              <div className="mt-1 text-[11px] text-slate-400 font-mono-nums">
                {statement.hasCreditEligibility ? (
                  <>
                    من إجمالي {resolvedLimit.source === 'employee' ? 'حدك المخصص' : 'حد الشركة'}{' '}
                    {formatEGP(statement.totalLimit)}
                  </>
                ) : (
                  'حساب فردي بدون شركة (كاش · إنستا باي / محافظ · فيزا)'
                )}
              </div>
            </div>
          </div>

          {/* Revolving Credit Limit Progress Card */}
          {statement.hasCreditEligibility ? (
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-base font-bold text-[#13202C] flex items-center gap-2">
                    <span>
                      الحد الائتماني المتجدد — {userProfile?.companyName || 'حسابك الوظيفي'}
                    </span>
                    {statement.restoredCredit > 0 && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-bold font-mono-nums">
                        عاد للحد +{formatEGP(statement.restoredCredit)} ✓
                      </span>
                    )}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    ينزل الحد عند الشراء الآجل ويعود إليك تلقائياً مع سداد كل قسط (الأول ثم الثاني ثم
                    الثالث) حتى يعود كاملاً.
                  </p>
                </div>
                <span className="font-mono-nums text-xs font-bold text-[#13202C]">
                  المستخدم: {formatEGP(statement.usedCredit)} / {formatEGP(statement.totalLimit)} (
                  {statement.creditPercent}%)
                </span>
              </div>

              <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    statement.creditPercent >= 90
                      ? 'bg-rose-600'
                      : statement.creditPercent >= 70
                      ? 'bg-[#C86D24]'
                      : 'bg-emerald-600'
                  }`}
                  style={{ width: `${statement.creditPercent}%` }}
                />
              </div>
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1.5">
              <h2 className="font-display text-sm font-bold text-[#13202C]">
                حساب فردي بدون شركة — متاح الدفع كاش وإنستا باي / المحافظ والفيزا
              </h2>
              <p className="text-xs text-slate-500 leading-relaxed">
                يمكنك التسوق وطلب جميع المنتجات بحرية بـ الدفع عند الاستلام أو إنستا باي / المحافظ
                الإلكترونية أو الفيزا. وإذا كنت موظفاً في شركة متعاقدة وترغب في الحصول على حد
                ائتماني متجدد (الدفع عند المرتب / تقسيط 3 شهور)، أضف اسم شركتك من صفحة «حسابي» ثم
                وثّق حسابك.
              </p>
            </div>
          )}

          {/* Monthly Installment Schedule Table */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <CalendarClock className="w-4 h-4 text-[#C86D24]" />
                <div>
                  <h2 className="font-display text-base font-bold text-[#13202C]">
                    جدول الأقساط والاستحقاقات الشهرية
                  </h2>
                  <p className="text-xs text-slate-500">
                    تفصيل مواعيد الاستحقاق الشهرية لكل طلب بنظام المرتب أو التقسيط
                  </p>
                </div>
              </div>
              <span className="font-mono-nums text-xs text-slate-500">
                {statement.schedule.length} استحقاق
              </span>
            </div>

            {statement.schedule.length === 0 ? (
              <div className="p-10 text-center space-y-3">
                <p className="text-sm text-slate-500">
                  لا توجد أقساط أو مستحقات مؤجلة مسجلة على حسابك حالياً.
                </p>
                <button
                  type="button"
                  onClick={onGoToStore}
                  className="px-4 py-2 bg-[#13202C] text-white text-xs font-semibold rounded-lg hover:bg-[#C86D24] transition-colors cursor-pointer"
                >
                  تصفح المتجر
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-right border-collapse min-w-[640px]">
                  <thead>
                    <tr className="border-b border-slate-200 bg-[#F8F9FA] text-xs font-semibold text-slate-600">
                      <th className="py-3 px-4">موعد الاستحقاق</th>
                      <th className="py-3 px-3">رقم الطلب</th>
                      <th className="py-3 px-3">بيان القسط</th>
                      <th className="py-3 px-3">نظام السداد</th>
                      <th className="py-3 px-3">المبلغ المستحق</th>
                      <th className="py-3 px-4">الحالة</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {statement.schedule.map((row) => {
                      const dueLabel = row.dueDate.toLocaleDateString('ar-EG', {
                        year: 'numeric',
                        month: 'long',
                        day: 'numeric',
                      });
                      return (
                        <tr key={row.id} className="hover:bg-slate-50/70">
                          <td className="py-3 px-4 font-semibold text-[#13202C] whitespace-nowrap">
                            {dueLabel}
                          </td>
                          <td className="py-3 px-3 font-mono-nums font-bold text-[#13202C]">
                            {row.orderNumber}
                          </td>
                          <td className="py-3 px-3 text-slate-700">{row.label}</td>
                          <td className="py-3 px-3 text-slate-600">
                            {PAYMENT_METHOD_LABELS[row.paymentMethod].label}
                          </td>
                          <td className="py-3 px-3 font-mono-nums font-bold text-[#13202C]">
                            {formatEGP(row.amount)}
                          </td>
                          <td className="py-3 px-4">
                            <span
                              className={`inline-block text-[11px] font-semibold px-2.5 py-0.5 rounded border ${
                                row.status === 'paid'
                                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                                  : row.status === 'due_soon'
                                  ? 'bg-amber-50 border-amber-200 text-amber-800'
                                  : 'bg-slate-50 border-slate-200 text-slate-700'
                              }`}
                            >
                              {row.status === 'paid'
                                ? 'تم السداد'
                                : row.status === 'due_soon'
                                ? 'مستحق الشهر القادم'
                                : 'قسط قادم'}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : activeTab === 'returns' ? (
        /* TAB 3: ELECTRONIC RETURN & EXCHANGE REQUESTS */
        <div className="space-y-4">
          {returnRequests.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-3">
              <RefreshCw className="w-8 h-8 mx-auto text-slate-400" />
              <h2 className="font-display text-lg font-bold text-[#13202C]">
                لا توجد طلبات استبدال أو استرجاع حالياً
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto leading-relaxed">
                لأي طلب تم توصيله، يمكنك تقديم طلب استبدال أو استرجاع إلكتروني مباشرة من تبويب
                «تتبع الطلبات» وإرفاق صورة للمنتج ومتابعة الرد والتسوية الفورية من هنا.
              </p>
              <button
                type="button"
                onClick={() => setActiveTab('orders')}
                className="px-5 py-2.5 bg-[#13202C] text-white text-xs font-semibold rounded-xl hover:bg-[#C86D24] transition-colors cursor-pointer"
              >
                عرض طلباتي
              </button>
            </div>
          ) : (
            returnRequests.map((req) => {
              const st = RETURN_STATUS_META[req.status];
              const dateStr =
                (req.createdAt as { toDate?: () => Date })?.toDate?.()?.toLocaleDateString('ar-EG', {
                  year: 'numeric',
                  month: 'short',
                  day: 'numeric',
                }) ?? 'اليوم';
              return (
                <div
                  key={req.id}
                  className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-mono-nums font-extrabold text-[#13202C]">
                        {req.requestNumber}
                      </span>
                      <span className="text-slate-300">|</span>
                      <span className="font-mono-nums text-slate-600">
                        طلب أصلي: {req.orderNumber}
                      </span>
                      <span className="text-slate-300">|</span>
                      <span className="font-bold text-[#C86D24]">
                        {req.requestType === 'exchange' ? 'طلب استبدال' : 'طلب استرجاع'}
                      </span>
                      <span className="text-slate-300">|</span>
                      <span className="text-slate-500">{dateStr}</span>
                    </div>
                    <span
                      className={`text-xs font-bold px-2.5 py-1 rounded-md border ${st.bgClass} ${st.textClass}`}
                    >
                      {st.label}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="bg-[#F8F9FA] rounded-xl p-3 border border-slate-100 space-y-1">
                      <div className="text-slate-500 font-semibold">الأصناف المشمولة:</div>
                      <div className="font-bold text-[#13202C]">{req.itemNamesSummary}</div>
                      <div className="text-slate-500">
                        السبب:{' '}
                        <strong className="text-[#13202C]">{RETURN_REASON_LABELS[req.reason]}</strong>
                      </div>
                    </div>
                    <div className="bg-[#F8F9FA] rounded-xl p-3 border border-slate-100 space-y-1">
                      <div className="text-slate-500 font-semibold">التسوية المطلوبة:</div>
                      <div className="font-bold text-[#13202C]">
                        {RETURN_RESOLUTION_LABELS[req.preferredResolution]}
                      </div>
                      <div className="font-mono-nums text-[#C86D24] font-extrabold">
                        قيمة التسوية التقديرية: {formatEGP(req.refundAmount)}
                      </div>
                    </div>
                  </div>

                  <div className="text-xs text-slate-700 leading-relaxed bg-slate-50 rounded-xl p-3 border border-slate-100">
                    <span className="font-bold text-[#13202C]">تفاصيلك: </span>
                    {req.details}
                  </div>

                  {req.evidenceImageUrl && (
                    <div className="flex items-center gap-3">
                      <img
                        src={req.evidenceImageUrl}
                        alt="صورة مرفقة لطلب الاسترجاع"
                        className="w-20 h-20 object-cover rounded-xl border border-slate-200"
                      />
                      <span className="text-[11px] text-slate-500">صورة إثبات الحالة المرفقة</span>
                    </div>
                  )}

                  {req.supervisorNotes && (
                    <div className="rounded-xl bg-amber-50 border border-amber-200 p-3.5 text-xs space-y-1">
                      <div className="font-bold text-[#9A4E12]">
                        رد إدارة خدمة العملاء / المشرف
                        {req.handledByName ? ` (${req.handledByName})` : ''}:
                      </div>
                      <p className="text-amber-950 leading-relaxed">{req.supervisorNotes}</p>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      ) : orders.length === 0 ? (
        /* EMPTY ORDERS STATE */
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-4">
          <ShoppingBag className="w-8 h-8 mx-auto text-slate-400" />
          <h2 className="font-display text-lg font-bold text-[#13202C]">لا توجد طلبات حتى الآن</h2>
          <p className="text-sm text-slate-500">
            ابدأ بالتسوق من أقسام متجر سند واختر خطة السداد المريحة لك.
          </p>
          <button
            type="button"
            onClick={onGoToStore}
            className="px-5 py-2.5 bg-[#C86D24] text-white text-sm font-semibold rounded-lg hover:bg-[#AE5D1D] transition-colors cursor-pointer"
          >
            تصفح المتجر
          </button>
        </div>
      ) : (
        /* TAB 1: ORDERS TRACKING LIST + ONE-CLICK REORDER + PRINTABLE INVOICE */
        <div className="space-y-4">
          {orders.map((order) => {
            const meta = ORDER_STATUS_META[order.status];
            const dateStr =
              (order.createdAt as { toDate?: () => Date })?.toDate?.()?.toLocaleDateString('ar-EG', {
                year: 'numeric',
                month: 'short',
                day: 'numeric',
              }) ?? 'اليوم';

            return (
              <div
                key={order.id}
                className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
                  <div className="flex flex-wrap items-center gap-3 text-sm">
                    <span className="font-mono-nums font-bold text-[#13202C]">
                      {order.orderNumber}
                    </span>
                    <span className="text-slate-300">|</span>
                    <span className="text-xs text-slate-500">{dateStr}</span>
                    <span className="text-slate-300">|</span>
                    <span className="text-xs font-medium text-slate-700">
                      {PAYMENT_METHOD_LABELS[order.paymentMethod].label}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <span
                      className={`text-xs font-bold px-2.5 py-1 rounded-md border ${meta.bgClass} ${meta.textClass}`}
                    >
                      {meta.label}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleClickReorder(order)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#13202C] rounded-lg hover:bg-[#C86D24] transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>إعادة نفس الطلب</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setInvoiceOrder(order)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#13202C] bg-[#F8F9FA] border border-slate-200 rounded-lg hover:border-[#C86D24] transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5 text-[#C86D24]" />
                      <span>الفاتورة</span>
                    </button>
                    {order.status === 'pending' && (
                      <button
                        type="button"
                        disabled={cancellingId === order.id}
                        onClick={() => handleCancelOrder(order.id)}
                        className="text-xs font-semibold text-rose-700 hover:underline cursor-pointer disabled:opacity-50"
                      >
                        {cancellingId === order.id ? 'جاري الإلغاء...' : 'إلغاء الطلب'}
                      </button>
                    )}
                  </div>
                </div>

                {/* 5-Stage Progress Bar */}
                {order.status !== 'cancelled' && (
                  <div className="grid grid-cols-5 gap-2">
                    {PROGRESS_STEPS.map((label, idx) => {
                      const reached = idx <= meta.stepIndex;
                      return (
                        <div key={label} className="space-y-1.5">
                          <div
                            className={`h-1.5 rounded-full ${
                              reached ? 'bg-[#C86D24]' : 'bg-slate-200'
                            }`}
                          />
                          <div
                            className={`text-[11px] truncate ${
                              reached ? 'font-semibold text-[#13202C]' : 'text-slate-400'
                            }`}
                          >
                            {label}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Items & Final Total Only (No hidden cost breakdown) */}
                <div className="divide-y divide-slate-100 text-xs">
                  {order.items.map((item, idx) => (
                    <div
                      key={`${item.productId}-${idx}`}
                      className="py-2 flex items-center justify-between gap-4"
                    >
                      <div className="text-slate-700">
                        <span className="font-semibold text-[#13202C]">{item.name}</span>
                        {item.unitLabel && (
                          <span className="text-slate-500 mr-1.5">({item.unitLabel})</span>
                        )}
                        <span className="text-slate-400 mx-1.5">×</span>
                        <span className="font-mono-nums">{item.quantity}</span>
                      </div>
                      <span className="font-mono-nums font-semibold text-[#13202C]">
                        {formatEGP(item.lineFinalTotal)}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-1 text-xs text-slate-500">
                    <div>
                      التوصيل إلى:{' '}
                      {order.companyName?.trim() ? `${order.companyName} — ` : ''}
                      {order.detailedAddress}
                    </div>
                    {order.assignedCourierName && (
                      <div className="inline-flex items-center gap-1.5 text-[#13202C] font-semibold">
                        <Truck className="w-3.5 h-3.5 text-[#C86D24]" />
                        <span>مندوب التوصيل: {order.assignedCourierName}</span>
                      </div>
                    )}
                    {order.promoCode && (order.promoDiscount ?? 0) > 0 && (
                      <div className="text-emerald-700 font-semibold">
                        تم تطبيق كوبون الخصم ({order.promoCode}): توفير{' '}
                        <span className="font-mono-nums">{formatEGP(order.promoDiscount ?? 0)}</span>
                      </div>
                    )}
                    {(order.loyaltyPointsUsed ?? 0) > 0 && (order.loyaltyDiscount ?? 0) > 0 && (
                      <div className="text-[#C86D24] font-semibold">
                        استبدال نقاط سند ({order.loyaltyPointsUsed} نقطة): خصم فوري{' '}
                        <span className="font-mono-nums">{formatEGP(order.loyaltyDiscount ?? 0)}</span>
                      </div>
                    )}
                    {order.status === 'delivered' && Math.floor(order.finalTotal / 10) > 0 && (
                      <div className="text-emerald-700 font-semibold">
                        مكافأة نقاط سند: +
                        <span className="font-mono-nums">{Math.floor(order.finalTotal / 10)}</span>{' '}
                        نقطة مضافة لرصيدك
                      </div>
                    )}
                  </div>
                  <div className="text-left">
                    <div className="font-mono-nums text-base font-extrabold text-[#13202C]">
                      الإجمالي: {formatEGP(order.finalTotal)}
                    </div>
                    {(order.codShippingFee ?? 0) > 0 && (
                      <div className="text-[11px] font-semibold text-[#C86D24] tabular-nums">
                        شامل مصاريف الشحن والتوصيل: {formatEGP(order.codShippingFee ?? 0)}
                      </div>
                    )}
                    {order.paymentMethod === 'installment3' && (
                      <div className="text-[11px] font-semibold text-[#C86D24] tabular-nums">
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

                {/* Quick Store / Restaurant Rating Prompt (Separate from Product Quality) */}
                {order.status === 'delivered' &&
                  onRateMerchant &&
                  (() => {
                    const merchantMap = new Map<string, string>();
                    for (const item of order.items) {
                      if (item.merchantId && !merchantMap.has(item.merchantId)) {
                        merchantMap.set(
                          item.merchantId,
                          item.merchantShopName || 'المتجر / المطعم'
                        );
                      }
                    }
                    const orderMerchants = Array.from(merchantMap.entries());
                    if (orderMerchants.length === 0) return null;
                    return (
                      <div className="rounded-xl bg-[#F8F9FA] border border-slate-200 p-3.5 flex flex-wrap items-center justify-between gap-2.5">
                        <div className="flex items-center gap-2 text-xs">
                          <Store className="w-4 h-4 text-[#C86D24] shrink-0" />
                          <span className="font-bold text-[#13202C]">
                            قيّم تجربتك مع التاجر / المطعم في هذا الطلب:
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {orderMerchants.map(([mId, mName]) => (
                            <button
                              key={mId}
                              type="button"
                              onClick={() => onRateMerchant(mId)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-amber-50 border border-amber-300 text-[#9A4E12] text-xs font-bold transition-colors cursor-pointer"
                            >
                              <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-400" />
                              <span>قيّم {mName}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })()}
                {/* Electronic Return / Exchange Trigger & Live Status Banner (Delivered Orders) */}
                {order.status === 'delivered' &&
                  (() => {
                    const existingReturn = latestReturnByOrderId.get(order.id);
                    if (existingReturn) {
                      const st = RETURN_STATUS_META[existingReturn.status];
                      return (
                        <div className="rounded-xl bg-[#F8F9FA] border border-slate-200 p-3.5 flex flex-wrap items-center justify-between gap-2.5">
                          <div className="space-y-1 text-xs">
                            <div className="flex flex-wrap items-center gap-2">
                              <RefreshCw className="w-4 h-4 text-[#C86D24]" />
                              <span className="font-bold text-[#13202C]">
                                {existingReturn.requestType === 'exchange'
                                  ? 'طلب استبدال إلكتروني'
                                  : 'طلب استرجاع إلكتروني'}{' '}
                                ({existingReturn.requestNumber})
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded border text-[11px] font-bold ${st.bgClass} ${st.textClass}`}
                              >
                                {st.label}
                              </span>
                            </div>
                            {existingReturn.supervisorNotes && (
                              <div className="text-slate-600">
                                رد المشرف: {existingReturn.supervisorNotes}
                              </div>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => setActiveTab('returns')}
                            className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:border-[#C86D24] text-xs font-bold text-[#13202C] cursor-pointer"
                          >
                            متابعة التفاصيل
                          </button>
                        </div>
                      );
                    }
                    return (
                      <div className="rounded-xl bg-amber-50/60 border border-amber-200/80 p-3.5 flex flex-wrap items-center justify-between gap-2.5">
                        <div className="flex items-center gap-2 text-xs text-[#13202C]">
                          <RefreshCw className="w-4 h-4 text-[#C86D24] shrink-0" />
                          <span>
                            هل يوجد تلف أو منتج غير مطابق في هذا الطلب؟ يمكنك تقديم طلب استبدال أو
                            استرجاع إلكتروني بضغطة زر.
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setReturnModalOrder(order)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#13202C] hover:bg-[#C86D24] text-white text-xs font-bold transition-colors cursor-pointer shrink-0"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          <span>طلب استبدال / استرجاع</span>
                        </button>
                      </div>
                    );
                  })()}
              </div>
            );
          })}
        </div>
      )}

      {/* Printable Formal Invoice Modal */}
      <InvoiceModal order={invoiceOrder} onClose={() => setInvoiceOrder(null)} />

      {/* Electronic Return / Exchange Composer Modal */}
      {returnModalOrder && userUid && (
        <ReturnRequestModal
          order={returnModalOrder}
          userUid={userUid}
          onClose={() => setReturnModalOrder(null)}
          onSubmitted={(reqNum) => {
            setReturnModalOrder(null);
            setReturnSuccessNotice(
              `تم تسجيل طلب الاستبدال/الاسترجاع بنجاح برقم (${reqNum}) — سيراجعه المشرف ويتواصل معك فوراً.`
            );
            setActiveTab('returns');
            window.setTimeout(() => setReturnSuccessNotice(null), 6500);
          }}
        />
      )}
    </div>
  );
}
