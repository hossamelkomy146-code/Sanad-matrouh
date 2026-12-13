import { useMemo, useRef, useState } from 'react';
import { deleteField, doc, runTransaction, serverTimestamp, updateDoc, writeBatch } from 'firebase/firestore';
import {
  Bell,
  BellRing,
  Calendar,
  CheckCheck,
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  MessageCircle,
  Package,
  Printer,
  Receipt,
  Wallet,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  getMonthKeyFromDate,
  MerchantOrder,
  ORDER_STATUS_META,
} from '../types';
import { formatEGP } from '../utils/pricing';
import {
  getNotificationPermissionState,
  requestMobileNotificationPermission,
} from '../utils/mobileNotifications';
import {
  buildMerchantOrderWhatsAppMessage,
  buildMerchantStatementWhatsAppMessage,
  buildWhatsAppUrl,
} from '../utils/whatsappMessages';

const ARABIC_MONTHS = [
  'يناير',
  'فبراير',
  'مارس',
  'أبريل',
  'مايو',
  'يونيو',
  'يوليو',
  'أغسطس',
  'سبتمبر',
  'أكتوبر',
  'نوفمبر',
  'ديسمبر',
];

function formatMonthKeyArabic(monthKey: string): string {
  if (monthKey === 'all') return 'جميع الشهور';
  const [yearStr, monthStr] = monthKey.split('-');
  const mIdx = Number(monthStr) - 1;
  if (!Number.isFinite(mIdx) || mIdx < 0 || mIdx > 11) return monthKey;
  return `${ARABIC_MONTHS[mIdx]} ${yearStr}`;
}

function formatTimestampAr(ts: unknown): string {
  try {
    const ms =
      typeof (ts as { toMillis?: () => number })?.toMillis === 'function'
        ? (ts as { toMillis: () => number }).toMillis()
        : 0;
    if (!ms) return 'الآن';
    return new Date(ms).toLocaleString('ar-EG', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return 'الآن';
  }
}

interface MerchantAccountStatementPanelProps {
  merchantShopName: string;
  merchantPhone?: string;
  merchantOrders: MerchantOrder[];
  mode: 'orders' | 'statement';
  /** Enables Site Owner / Supervisor payout settlement actions */
  canManagePayouts?: boolean;
  operatorUid?: string | null;
}

export function MerchantAccountStatementPanel({
  merchantShopName,
  merchantPhone = '',
  merchantOrders,
  mode,
  canManagePayouts = false,
  operatorUid = null,
}: MerchantAccountStatementPanelProps) {
  const currentMonthKey = useMemo(() => getMonthKeyFromDate(new Date()), []);
  const [selectedMonth, setSelectedMonth] = useState<string>(currentMonthKey);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [notifPerm, setNotifPerm] = useState(() => getNotificationPermissionState());

  // Sorted newest first
  const sortedOrders = useMemo(() => {
    return [...merchantOrders].sort((a, b) => {
      const ta = (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
      const tb = (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
      return tb - ta;
    });
  }, [merchantOrders]);

  const availableMonths = useMemo(() => {
    const set = new Set<string>([currentMonthKey]);
    for (const o of sortedOrders) {
      if (o.monthKey) set.add(o.monthKey);
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [sortedOrders, currentMonthKey]);

  const monthOrders = useMemo(() => {
    if (selectedMonth === 'all') return sortedOrders;
    return sortedOrders.filter((o) => o.monthKey === selectedMonth);
  }, [sortedOrders, selectedMonth]);

  const unreadOrders = useMemo(
    () => sortedOrders.filter((o) => !o.merchantSeen && o.orderStatus !== 'cancelled'),
    [sortedOrders]
  );

  // Financial statement summary for selected month
  const statementStats = useMemo(() => {
    let totalDrawnCost = 0;
    let unpaidDueCost = 0;
    let paidSettledCost = 0;
    let activeOrderCount = 0;
    let cancelledOrderCount = 0;
    let totalUnits = 0;

    const productSummaryMap = new Map<
      string,
      {
        productId: string;
        name: string;
        unitLabel: string;
        totalQty: number;
        totalCost: number;
        ordersCount: number;
      }
    >();

    for (const order of monthOrders) {
      if (order.orderStatus === 'cancelled') {
        cancelledOrderCount += 1;
        continue;
      }

      activeOrderCount += 1;
      totalDrawnCost += order.merchantCostTotal;
      totalUnits += order.totalUnits;

      if (order.payoutStatus === 'paid') {
        paidSettledCost += order.merchantCostTotal;
      } else {
        unpaidDueCost += order.merchantCostTotal;
      }

      for (const item of order.items) {
        const key = `${item.productId}__${item.unitLabel}`;
        const existing = productSummaryMap.get(key);
        if (existing) {
          existing.totalQty += item.quantity;
          existing.totalCost = Math.round((existing.totalCost + item.lineCostTotal) * 100) / 100;
          existing.ordersCount += 1;
        } else {
          productSummaryMap.set(key, {
            productId: item.productId,
            name: item.name,
            unitLabel: item.unitLabel,
            totalQty: item.quantity,
            totalCost: item.lineCostTotal,
            ordersCount: 1,
          });
        }
      }
    }

    const productBreakdown = Array.from(productSummaryMap.values()).sort(
      (a, b) => b.totalCost - a.totalCost
    );

    return {
      totalDrawnCost: Math.round(totalDrawnCost * 100) / 100,
      unpaidDueCost: Math.round(unpaidDueCost * 100) / 100,
      paidSettledCost: Math.round(paidSettledCost * 100) / 100,
      activeOrderCount,
      cancelledOrderCount,
      totalUnits,
      productBreakdown,
    };
  }, [monthOrders]);

  async function handleEnablePushAlerts() {
    const res = await requestMobileNotificationPermission();
    setNotifPerm(res.permission);
    setFeedback(res.statusText);
    window.setTimeout(() => setFeedback(null), 5000);
  }

  async function handleMarkSeen(order: MerchantOrder) {
    if (order.merchantSeen) return;
    setBusyId(order.id);
    try {
      await updateDoc(doc(db, 'merchantOrders', order.id), {
        merchantSeen: true,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `merchantOrders/${order.id}`);
    } finally {
      setBusyId(null);
    }
  }

  async function handleMarkAllSeen() {
    if (unreadOrders.length === 0) return;
    setBulkBusy(true);
    try {
      const batch = writeBatch(db);
      unreadOrders.slice(0, 40).forEach((o) => {
        batch.update(doc(db, 'merchantOrders', o.id), {
          merchantSeen: true,
          updatedAt: serverTimestamp(),
        });
      });
      await batch.commit();
      setFeedback('تم تأكيد قراءة جميع إشعارات الطلبات الواردة.');
      window.setTimeout(() => setFeedback(null), 3500);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, 'merchantOrders');
    } finally {
      setBulkBusy(false);
    }
  }

  const inFlightPayoutsRef = useRef<Set<string>>(new Set());

  async function handleTogglePayoutStatus(order: MerchantOrder, nextStatus: 'paid' | 'unpaid') {
    if (!canManagePayouts || !operatorUid) return;
    if (nextStatus === 'paid' && order.orderStatus === 'cancelled') {
      setFeedback('لا يمكن تسوية طلب ملغي كمستحق مدفوع.');
      window.setTimeout(() => setFeedback(null), 3500);
      return;
    }
    if (inFlightPayoutsRef.current.has(order.id)) return;
    inFlightPayoutsRef.current.add(order.id);
    setBusyId(order.id);
    try {
      const orderRef = doc(db, 'merchantOrders', order.id);
      let applied = false;
      await runTransaction(db, async (tx) => {
        const snap = await tx.get(orderRef);
        if (!snap.exists()) return;
        const latest = snap.data() as Omit<MerchantOrder, 'id'>;
        if (nextStatus === 'paid') {
          if (latest.orderStatus === 'cancelled' || latest.payoutStatus === 'paid') return;
          tx.update(orderRef, {
            payoutStatus: 'paid',
            paidAt: serverTimestamp(),
            paidBy: operatorUid,
            updatedAt: serverTimestamp(),
          });
          applied = true;
        } else {
          if (latest.payoutStatus === 'unpaid') return;
          tx.update(orderRef, {
            payoutStatus: 'unpaid',
            paidAt: deleteField(),
            paidBy: deleteField(),
            updatedAt: serverTimestamp(),
          });
          applied = true;
        }
      });
      if (applied) {
        setFeedback(
          nextStatus === 'paid'
            ? `تمت تسوية الطلب ${order.orderNumber} كمستحق مدفوع بنجاح.`
            : `تمت إعادة الطلب ${order.orderNumber} إلى حالة «مستحق للدفع».`
        );
        window.setTimeout(() => setFeedback(null), 3500);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `merchantOrders/${order.id}`);
    } finally {
      inFlightPayoutsRef.current.delete(order.id);
      setBusyId(null);
    }
  }

  async function handleSettleWholeMonth() {
    if (!canManagePayouts || !operatorUid || bulkBusy) return;
    const unpaidInMonth = monthOrders.filter(
      (o) => o.orderStatus !== 'cancelled' && o.payoutStatus === 'unpaid'
    );
    if (unpaidInMonth.length === 0) return;

    const batchTargets = unpaidInMonth.slice(0, 40);
    const settledAmount =
      Math.round(batchTargets.reduce((acc, o) => acc + (Number(o.merchantCostTotal) || 0), 0) * 100) /
      100;
    const remainingCount = unpaidInMonth.length - batchTargets.length;

    setBulkBusy(true);
    try {
      const batch = writeBatch(db);
      batchTargets.forEach((o) => {
        batch.update(doc(db, 'merchantOrders', o.id), {
          payoutStatus: 'paid',
          paidAt: serverTimestamp(),
          paidBy: operatorUid,
          updatedAt: serverTimestamp(),
        });
      });
      await batch.commit();
      setFeedback(
        remainingCount > 0
          ? `تمت تسوية ${batchTargets.length} طلب بإجمالي ${formatEGP(settledAmount)} لمتجر ${merchantShopName} (يتبقى ${remainingCount} طلب يمكنك تسويتها بالضغط مرة أخرى).`
          : `تمت تسوية ${batchTargets.length} طلب بإجمالي ${formatEGP(settledAmount)} لمتجر ${merchantShopName}.`
      );
      window.setTimeout(() => setFeedback(null), 4500);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, 'merchantOrders');
    } finally {
      setBulkBusy(false);
    }
  }

  // =========================================================================
  // MODE A: INCOMING ORDER NOTIFICATIONS FEED
  // =========================================================================
  if (mode === 'orders') {
    return (
      <div className="space-y-4">
        {/* Top Action & Push Alerts Bar */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 text-[#C86D24] flex items-center justify-center shrink-0">
              <BellRing className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-[#13202C]">
                إشعارات الطلبات الواردة لمتجر {merchantShopName}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                يصلك إشعار فوري فور طلب أي عميل لمنتج من منتجاتك مع تفاصيل الكميات والتكلفة المستحقة لك.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {!canManagePayouts && notifPerm !== 'granted' && notifPerm !== 'unsupported' && (
              <button
                type="button"
                onClick={handleEnablePushAlerts}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#13202C] hover:bg-[#1E3142] text-white text-xs font-bold transition-colors cursor-pointer"
              >
                <Bell className="w-3.5 h-3.5 text-[#F59E0B]" />
                <span>تفعيل إشعارات الموبايل</span>
              </button>
            )}
            {!canManagePayouts && unreadOrders.length > 0 && (
              <button
                type="button"
                disabled={bulkBusy}
                onClick={handleMarkAllSeen}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-200 text-[#9A4E12] text-xs font-bold transition-colors disabled:opacity-50 cursor-pointer"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span>تمييز الكل كمقروء ({unreadOrders.length})</span>
              </button>
            )}
          </div>
        </div>

        {feedback && (
          <div className="text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3">
            {feedback}
          </div>
        )}

        {sortedOrders.length === 0 ? (
          <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-10 text-center space-y-2.5">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center">
              <Package className="w-6 h-6" />
            </div>
            <h3 className="font-display text-sm font-bold text-[#13202C]">
              لا توجد طلبات مسحوبة من متجرك حتى الآن
            </h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
              بمجرد أن يطلب أي عميل منتجاً من منتجاتك، سيظهر الأوردر هنا فوراً مع إشعار مباشر وتكلفته
              المستحقة لك تلقائياً.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {sortedOrders.map((order) => {
              const statusMeta = ORDER_STATUS_META[order.orderStatus] || ORDER_STATUS_META.pending;
              const isCancelled = order.orderStatus === 'cancelled';
              const isUnseen = !order.merchantSeen && !isCancelled;

              return (
                <div
                  key={order.id}
                  className={`bg-white rounded-xl border p-4 sm:p-5 space-y-3.5 transition-all ${
                    isUnseen
                      ? 'border-[#C86D24] ring-1 ring-[#C86D24]/20 shadow-xs'
                      : 'border-slate-200'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {isUnseen && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#C86D24] text-white text-[10px] font-bold">
                            <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                            طلب جديد
                          </span>
                        )}
                        <span className="font-mono-nums text-sm font-extrabold text-[#13202C]">
                          {order.orderNumber}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-md text-[11px] font-bold border ${
                            isCancelled
                              ? 'bg-rose-50 text-rose-700 border-rose-200'
                              : order.orderStatus === 'delivered'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-sky-50 text-sky-800 border-sky-200'
                          }`}
                        >
                          {statusMeta.label}
                        </span>
                        {!isCancelled && (
                          <span
                            className={`px-2 py-0.5 rounded-md text-[11px] font-bold border ${
                              order.payoutStatus === 'paid'
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                : 'bg-amber-50 text-[#9A4E12] border-amber-200'
                            }`}
                          >
                            {order.payoutStatus === 'paid' ? 'تمت التسوية ✓' : 'مستحق لك'}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 text-[11px] text-slate-500">
                        <Clock className="w-3.5 h-3.5" />
                        <span>{formatTimestampAr(order.createdAt)}</span>
                        <span>·</span>
                        <span>شهر {formatMonthKeyArabic(order.monthKey)}</span>
                      </div>
                    </div>

                    <div className="text-left bg-[#F8F9FA] border border-slate-200 rounded-xl px-3.5 py-2 shrink-0">
                      <div className="text-[10px] font-semibold text-slate-500">
                        {isCancelled ? 'قيمة الطلب الملغي' : 'التكلفة المستحقة لك'}
                      </div>
                      <div
                        className={`font-mono-nums text-base font-extrabold ${
                          isCancelled
                            ? 'text-slate-400 line-through'
                            : order.payoutStatus === 'paid'
                              ? 'text-emerald-700'
                              : 'text-[#C86D24]'
                        }`}
                      >
                        {formatEGP(order.merchantCostTotal)}
                      </div>
                    </div>
                  </div>

                  {/* Merchant's specific items pulled in this order */}
                  <div className="space-y-1.5">
                    {order.items.map((item, idx) => (
                      <div
                        key={`${order.id}-${item.productId}-${idx}`}
                        className="flex items-center justify-between gap-2 text-xs bg-[#F8F9FA]/80 border border-slate-100 rounded-lg px-3 py-2"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-[#13202C] truncate">
                            {item.name}{' '}
                            <span className="text-slate-500 font-normal">({item.unitLabel})</span>
                          </div>
                          {(item.selectedSizeLabel || (item.selectedAddons && item.selectedAddons.length > 0)) && (
                            <div className="text-[11px] text-slate-500 mt-0.5">
                              {item.selectedSizeLabel ? `الحجم: ${item.selectedSizeLabel}` : ''}
                              {item.selectedSizeLabel && item.selectedAddons?.length ? ' · ' : ''}
                              {item.selectedAddons?.length
                                ? `إضافات: ${item.selectedAddons.join('، ')}`
                                : ''}
                            </div>
                          )}
                        </div>
                        <div className="flex items-center gap-3 shrink-0 font-mono-nums">
                          <span className="text-slate-600">
                            {item.quantity} × {formatEGP(item.basePrice)}
                          </span>
                          <span className="font-bold text-[#13202C] min-w-[68px] text-left">
                            {formatEGP(item.lineCostTotal)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Action row */}
                  <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                    <a
                      href={buildWhatsAppUrl(
                        canManagePayouts ? merchantPhone : '',
                        buildMerchantOrderWhatsAppMessage(order)
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-600 text-emerald-800 hover:text-white border border-emerald-200 text-xs font-bold transition-colors"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>{canManagePayouts ? 'إشعار التاجر واتساب' : 'مشاركة تفاصيل الطلب واتساب'}</span>
                    </a>
                    {!canManagePayouts && isUnseen && (
                      <button
                        type="button"
                        disabled={busyId === order.id}
                        onClick={() => handleMarkSeen(order)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#13202C] hover:bg-[#C86D24] text-white text-xs font-bold transition-colors disabled:opacity-50 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>تم استلام الإشعار</span>
                      </button>
                    )}
                    {canManagePayouts && !isCancelled && (
                      <button
                        type="button"
                        disabled={busyId === order.id}
                        onClick={() =>
                          handleTogglePayoutStatus(
                            order,
                            order.payoutStatus === 'paid' ? 'unpaid' : 'paid'
                          )
                        }
                        className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors disabled:opacity-50 cursor-pointer ${
                          order.payoutStatus === 'paid'
                            ? 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                            : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                        }`}
                      >
                        <Wallet className="w-3.5 h-3.5" />
                        <span>
                          {order.payoutStatus === 'paid'
                            ? 'إلغاء التسوية'
                            : 'تأكيد سداد مستحق هذا الطلب'}
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // MODE B: MONTHLY ACCOUNT STATEMENT & AMOUNT DUE
  // =========================================================================
  return (
    <div className="space-y-5">
      {/* Statement Header + Month Selector + Print / Settle Controls */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#13202C] text-[#F59E0B] flex items-center justify-center shrink-0">
            <FileSpreadsheet className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display text-base sm:text-lg font-bold text-[#13202C]">
              كشف الحساب الشهري — {merchantShopName}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              تفصيل جميع المنتجات المسحوبة خلال الشهر والمبالغ المستحقة والمسوّاة بدقة تامة.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0 print:hidden">
          <div className="inline-flex items-center gap-1.5 bg-[#F8F9FA] border border-slate-200 rounded-lg px-2.5 py-1.5">
            <Calendar className="w-4 h-4 text-[#C86D24]" />
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              aria-label="اختيار الشهر"
              className="bg-transparent text-xs font-bold text-[#13202C] focus:outline-none cursor-pointer"
            >
              {availableMonths.map((mk) => (
                <option key={mk} value={mk}>
                  {formatMonthKeyArabic(mk)}
                  {mk === currentMonthKey ? ' (الشهر الحالي)' : ''}
                </option>
              ))}
              <option value="all">كل الشهور (كشف إجمالي)</option>
            </select>
          </div>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-[#13202C] text-xs font-bold transition-colors cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5 text-[#C86D24]" />
            <span>طباعة الكشف</span>
          </button>

          <a
            href={buildWhatsAppUrl(
              canManagePayouts ? merchantPhone : '',
              buildMerchantStatementWhatsAppMessage({
                shopName: merchantShopName,
                periodLabel: formatMonthKeyArabic(selectedMonth),
                activeOrderCount: statementStats.activeOrderCount,
                totalUnits: statementStats.totalUnits,
                totalDrawnCost: statementStats.totalDrawnCost,
                unpaidDueCost: statementStats.unpaidDueCost,
                paidSettledCost: statementStats.paidSettledCost,
              })
            )}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            <span>{canManagePayouts ? 'إرسال الكشف للتاجر واتساب' : 'مشاركة الكشف واتساب'}</span>
          </a>

          {canManagePayouts && statementStats.unpaidDueCost > 0 && (
            <button
              type="button"
              disabled={bulkBusy}
              onClick={handleSettleWholeMonth}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors disabled:opacity-50 cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>
                {bulkBusy
                  ? 'جاري التسوية...'
                  : `تسوية مستحقات الفترة (${formatEGP(statementStats.unpaidDueCost)})`}
              </span>
            </button>
          )}
        </div>
      </div>

      {feedback && (
        <div className="text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3">
          {feedback}
        </div>
      )}

      {/* 4 Financial KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-gradient-to-br from-[#13202C] to-[#1D3143] text-white rounded-xl p-4 space-y-1.5 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-300">
            <span>المبلغ المستحق لك الآن</span>
            <Wallet className="w-4 h-4 text-[#F59E0B]" />
          </div>
          <div className="font-mono-nums text-2xl font-extrabold text-[#F59E0B]">
            {formatEGP(statementStats.unpaidDueCost)}
          </div>
          <div className="text-[11px] text-slate-300">
            مستحقات غير مسوّاة عن {formatMonthKeyArabic(selectedMonth)}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>إجمالي المسحوب خلال الفترة</span>
            <Receipt className="w-4 h-4 text-[#C86D24]" />
          </div>
          <div className="font-mono-nums text-2xl font-extrabold text-[#13202C]">
            {formatEGP(statementStats.totalDrawnCost)}
          </div>
          <div className="text-[11px] text-slate-500">بعد استبعاد الطلبات الملغاة</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>المبلغ المُسوّى / المدفوع</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="font-mono-nums text-2xl font-extrabold text-emerald-700">
            {formatEGP(statementStats.paidSettledCost)}
          </div>
          <div className="text-[11px] text-slate-500">تم استلامه أو تسويته</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>حجم السحب (طلبات وقطع)</span>
            <Package className="w-4 h-4 text-sky-600" />
          </div>
          <div className="font-mono-nums text-2xl font-extrabold text-[#13202C]">
            {statementStats.totalUnits}{' '}
            <span className="text-xs font-bold text-slate-500">قطعة</span>
          </div>
          <div className="text-[11px] text-slate-500">
            في {statementStats.activeOrderCount} طلب نشط
            {statementStats.cancelledOrderCount > 0
              ? ` · (${statementStats.cancelledOrderCount} ملغي)`
              : ''}
          </div>
        </div>
      </div>

      {/* Product-by-Product Monthly Withdrawal Summary */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 bg-[#F8F9FA] flex items-center justify-between">
          <h3 className="font-display text-sm font-bold text-[#13202C]">
            ملخص الأصناف المسحوبة خلال {formatMonthKeyArabic(selectedMonth)}
          </h3>
          <span className="text-xs text-slate-500 font-mono-nums">
            {statementStats.productBreakdown.length} صنف
          </span>
        </div>

        {statementStats.productBreakdown.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            لا توجد مسحوبات نشطة مسجلة خلال {formatMonthKeyArabic(selectedMonth)}.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse min-w-[540px]">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-slate-600 bg-slate-50/70">
                  <th className="py-2.5 px-4">المنتج</th>
                  <th className="py-2.5 px-3">الوحدة</th>
                  <th className="py-2.5 px-3">عدد الطلبات</th>
                  <th className="py-2.5 px-3">الكمية المسحوبة</th>
                  <th className="py-2.5 px-4 text-left">إجمالي التكلفة المستحقة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {statementStats.productBreakdown.map((row) => (
                  <tr key={`${row.productId}-${row.unitLabel}`}>
                    <td className="py-3 px-4 font-semibold text-[#13202C]">{row.name}</td>
                    <td className="py-3 px-3 text-slate-500">{row.unitLabel}</td>
                    <td className="py-3 px-3 font-mono-nums text-slate-600">{row.ordersCount}</td>
                    <td className="py-3 px-3 font-mono-nums font-bold text-[#13202C]">
                      {row.totalQty}
                    </td>
                    <td className="py-3 px-4 text-left font-mono-nums font-extrabold text-[#C86D24]">
                      {formatEGP(row.totalCost)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-slate-200 bg-[#F8F9FA] text-xs font-extrabold text-[#13202C]">
                  <td colSpan={3} className="py-3 px-4">
                    الإجمالي الكلي للفترة
                  </td>
                  <td className="py-3 px-3 font-mono-nums">{statementStats.totalUnits}</td>
                  <td className="py-3 px-4 text-left font-mono-nums text-sm text-[#C86D24]">
                    {formatEGP(statementStats.totalDrawnCost)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>

      {/* Detailed Ledger of Every Order in Selected Month */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 bg-[#F8F9FA] flex items-center justify-between">
          <h3 className="font-display text-sm font-bold text-[#13202C]">
            سجل حركة الطلبات التفصيلي — {formatMonthKeyArabic(selectedMonth)}
          </h3>
          <span className="text-xs text-slate-500 font-mono-nums">{monthOrders.length} طلب</span>
        </div>

        {monthOrders.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            لا توجد طلبات مسجلة في هذه الفترة.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse min-w-[680px]">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-slate-600 bg-slate-50/70">
                  <th className="py-2.5 px-4">رقم الطلب والتاريخ</th>
                  <th className="py-2.5 px-3">الأصناف المسحوبة</th>
                  <th className="py-2.5 px-3">الكمية</th>
                  <th className="py-2.5 px-3">حالة الطلب</th>
                  <th className="py-2.5 px-3">التسوية</th>
                  <th className="py-2.5 px-4 text-left">المبلغ المستحق</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {monthOrders.map((order) => {
                  const isCancelled = order.orderStatus === 'cancelled';
                  const statusMeta =
                    ORDER_STATUS_META[order.orderStatus] || ORDER_STATUS_META.pending;
                  return (
                    <tr key={order.id} className={isCancelled ? 'bg-slate-50/60 opacity-75' : ''}>
                      <td className="py-3 px-4">
                        <div className="font-mono-nums font-bold text-[#13202C]">
                          {order.orderNumber}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {formatTimestampAr(order.createdAt)}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="space-y-0.5">
                          {order.items.map((it, i) => (
                            <div key={`${order.id}-row-${i}`} className="text-slate-700">
                              <span className="font-semibold">{it.name}</span>{' '}
                              <span className="text-slate-500">
                                ({it.quantity} × {it.unitLabel})
                              </span>
                            </div>
                          ))}
                        </div>
                      </td>
                      <td className="py-3 px-3 font-mono-nums font-semibold">
                        {order.totalUnits}
                      </td>
                      <td className="py-3 px-3">
                        <span
                          className={`inline-block px-2 py-0.5 rounded text-[11px] font-bold ${
                            isCancelled
                              ? 'bg-rose-50 text-rose-700'
                              : order.orderStatus === 'delivered'
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-sky-50 text-sky-800'
                          }`}
                        >
                          {statusMeta.label}
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        {isCancelled ? (
                          <span className="text-[11px] text-slate-400">—</span>
                        ) : canManagePayouts ? (
                          <button
                            type="button"
                            disabled={busyId === order.id}
                            onClick={() =>
                              handleTogglePayoutStatus(
                                order,
                                order.payoutStatus === 'paid' ? 'unpaid' : 'paid'
                              )
                            }
                            className={`px-2.5 py-1 rounded-md text-[11px] font-bold cursor-pointer transition-colors ${
                              order.payoutStatus === 'paid'
                                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100'
                                : 'bg-amber-50 text-[#9A4E12] border border-amber-200 hover:bg-emerald-600 hover:text-white hover:border-emerald-600'
                            }`}
                          >
                            {order.payoutStatus === 'paid' ? 'مدفوع ✓' : 'تسوية الآن'}
                          </button>
                        ) : (
                          <span
                            className={`inline-block px-2 py-0.5 rounded text-[11px] font-bold ${
                              order.payoutStatus === 'paid'
                                ? 'bg-emerald-50 text-emerald-800'
                                : 'bg-amber-50 text-[#9A4E12]'
                            }`}
                          >
                            {order.payoutStatus === 'paid' ? 'تمت التسوية ✓' : 'مستحق'}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-left font-mono-nums font-extrabold">
                        <span
                          className={
                            isCancelled
                              ? 'text-slate-400 line-through'
                              : order.payoutStatus === 'paid'
                                ? 'text-emerald-700'
                                : 'text-[#C86D24]'
                          }
                        >
                          {formatEGP(order.merchantCostTotal)}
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
  );
}
