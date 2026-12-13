import React, { useMemo, useRef, useState } from 'react';
import { doc, runTransaction, serverTimestamp } from 'firebase/firestore';
import {
  AlertTriangle,
  Building2,
  Calendar,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  MessageCircle,
  Printer,
  Search,
  Users,
  X,
} from 'lucide-react';
import { db } from '../lib/firebase';
import { isNativePlatform } from '../utils/nativeAndroid';
import {
  CompanyLimit,
  companyNameToId,
  DEFAULT_MONTHLY_CREDIT_LIMIT_EGP,
  GAMEYA_STATUS_META,
  GameyaSubscription,
  Order,
  ORDER_STATUS_META,
} from '../types';
import { buildNextPaidInstallments, computeInstallment3Split } from '../utils/creditLimit';
import { downloadArabicCsv, getOrderCreatedDate } from '../utils/exportUtils';
import { formatEGP } from '../utils/pricing';
import {
  buildInstallmentReminderWhatsAppMessage,
  buildWhatsAppUrl,
} from '../utils/whatsappMessages';

interface CompanyPayrollExportSectionProps {
  orders: Order[];
  gameyaSubscriptions?: GameyaSubscription[];
  companyLimits?: Record<string, CompanyLimit>;
  recorderUid?: string | null;
  headingTitle?: string;
  headingSubtitle?: string;
}

interface PayrollLineItem {
  id: string;
  orderId?: string;
  installmentNumber?: 1 | 2 | 3;
  isPaid?: boolean;
  monthKey: string;
  monthLabel: string;
  dueDate: Date;
  companyName: string;
  companyId: string;
  customerName: string;
  phone: string;
  email: string;
  orderNumber: string;
  orderDate: Date;
  orderStatusLabel: string;
  paymentMethod: 'salary' | 'installment3' | 'gameya';
  paymentMethodLabel: string;
  installmentLabel: string;
  amount: number;
}

function toMonthKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

function monthKeyToLabel(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return monthKey;
  return new Date(y, m - 1, 1).toLocaleDateString('ar-EG', {
    month: 'long',
    year: 'numeric',
  });
}

function formatDateAr(date: Date): string {
  return date.toLocaleDateString('ar-EG', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function CompanyPayrollExportSection({
  orders,
  gameyaSubscriptions = [],
  companyLimits,
  recorderUid = null,
  headingTitle = 'كشوفات خصم المرتبات والأقساط والجمعيات للشركات (HR / Excel / PDF)',
  headingSubtitle = 'تقرير شهري موحّد لكل شركة متعاقدة بأسماء الموظفين والمبالغ المستحقة للخصم من الراتب (طلبات المرتب + أقساط 3 شهور + اشتراك سند جمعية) جاهز للتصدير والطباعة وتأكيد سداد الأقساط لتجديد حد الموظف تلقائياً',
}: CompanyPayrollExportSectionProps) {
  const [busyItemId, setBusyItemId] = useState<string | null>(null);
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const inFlightKeysRef = useRef<Set<string>>(new Set());
  const isNativeAndroid = isNativePlatform();

  const defaultNextMonthKey = useMemo(() => {
    const now = new Date();
    return toMonthKey(new Date(now.getFullYear(), now.getMonth() + 1, 1));
  }, []);

  async function handleToggleInstallmentPaid(item: PayrollLineItem) {
    if (!recorderUid || !item.orderId || !item.installmentNumber) return;
    if (inFlightKeysRef.current.has(item.id)) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setActionError('لا يوجد اتصال بالإنترنت حالياً. يرجى التأكد من الاتصال قبل تسجيل السداد.');
      return;
    }
    const orderId = item.orderId;
    const slotNumber = item.installmentNumber;
    const targetPaid = !item.isPaid;

    inFlightKeysRef.current.add(item.id);
    setBusyItemId(item.id);
    setActionError(null);
    setActionFeedback(null);
    try {
      const orderRef = doc(db, 'orders', orderId);
      let updated = false;
      await runTransaction(db, async (tx) => {
        const snap = await tx.get(orderRef);
        if (!snap.exists()) return;
        const latestOrder = { id: snap.id, ...(snap.data() as Omit<Order, 'id'>) };
        if (
          latestOrder.status === 'cancelled' ||
          (latestOrder.paymentMethod !== 'salary' && latestOrder.paymentMethod !== 'installment3')
        ) {
          return;
        }
        const nextPaid = buildNextPaidInstallments(latestOrder, slotNumber, targetPaid);
        tx.update(orderRef, {
          paidInstallments: nextPaid,
          lastPaymentRecordedAt: serverTimestamp(),
          lastPaymentRecordedBy: recorderUid,
          updatedAt: serverTimestamp(),
        });
        updated = true;
      });
      if (updated) {
        setActionFeedback(
          targetPaid
            ? `تم تسجيل سداد ${item.installmentLabel} للطلب ${item.orderNumber} وإعادة ${formatEGP(item.amount)} لحد الموظف المتجدد ✓`
            : `تم التراجع عن تسجيل سداد ${item.installmentLabel} للطلب ${item.orderNumber}.`
        );
      } else {
        setActionError('لم يتم تعديل القسط لأن الطلب ملغى أو لم يعد قابلاً للتحصيل.');
      }
    } catch (error) {
      console.error('Failed to record installment repayment:', error);
      const code = (error as { code?: string })?.code;
      setActionError(
        code === 'permission-denied'
          ? 'ليس لديك صلاحية لتسجيل سداد هذا الطلب حالياً.'
          : 'تعذر حفظ حالة السداد حالياً. يرجى التحقق من الاتصال والمحاولة مرة أخرى.'
      );
    } finally {
      inFlightKeysRef.current.delete(item.id);
      setBusyItemId(null);
    }
  }

  // Build every monthly payroll deduction row from active salary, installment3 orders, and active Gameya subscriptions
  const allPayrollItems = useMemo<PayrollLineItem[]>(() => {
    const items: PayrollLineItem[] = [];

    for (const order of orders) {
      if (order.status === 'cancelled') continue;
      if (order.paymentMethod !== 'salary' && order.paymentMethod !== 'installment3') continue;

      const baseDate = getOrderCreatedDate(order);
      const companyName = order.companyName?.trim() || 'غير محدد';
      const companyId = companyNameToId(companyName);
      const statusLabel = ORDER_STATUS_META[order.status]?.label ?? order.status;
      const paidList = Array.isArray(order.paidInstallments) ? order.paidInstallments : [];

      if (order.paymentMethod === 'salary') {
        const dueDate = new Date(baseDate.getFullYear(), baseDate.getMonth() + 1, 1);
        const monthKey = toMonthKey(dueDate);
        items.push({
          id: `${order.id}_salary`,
          orderId: order.id,
          installmentNumber: 1,
          isPaid: paidList.includes(1),
          monthKey,
          monthLabel: monthKeyToLabel(monthKey),
          dueDate,
          companyName,
          companyId,
          customerName: order.customerName,
          phone: order.phone,
          email: order.email,
          orderNumber: order.orderNumber,
          orderDate: baseDate,
          orderStatusLabel: statusLabel,
          paymentMethod: 'salary',
          paymentMethodLabel: 'الدفع عند المرتب',
          installmentLabel: 'دفعة كاملة عند المرتب',
          amount: order.finalTotal,
        });
      } else {
        const labels = ['القسط 1 من 3', 'القسط 2 من 3', 'القسط 3 من 3'];
        const splitAmounts = computeInstallment3Split(order.finalTotal, order.monthlyInstallment);
        for (let m = 1; m <= 3; m++) {
          const slot = m as 1 | 2 | 3;
          const dueDate = new Date(baseDate.getFullYear(), baseDate.getMonth() + m, 1);
          const monthKey = toMonthKey(dueDate);
          const amount = splitAmounts[m - 1];
          items.push({
            id: `${order.id}_inst_${m}`,
            orderId: order.id,
            installmentNumber: slot,
            isPaid: paidList.includes(slot),
            monthKey,
            monthLabel: monthKeyToLabel(monthKey),
            dueDate,
            companyName,
            companyId,
            customerName: order.customerName,
            phone: order.phone,
            email: order.email,
            orderNumber: order.orderNumber,
            orderDate: baseDate,
            orderStatusLabel: statusLabel,
            paymentMethod: 'installment3',
            paymentMethodLabel: 'تقسيط 3 شهور',
            installmentLabel: labels[m - 1],
            amount,
          });
        }
      }
    }

    // Add active Sanad Gameya monthly shares (10 months schedule from creation date)
    for (const sub of gameyaSubscriptions) {
      if (sub.status !== 'approved' && sub.status !== 'paid_out') continue;
      const ts = sub.createdAt as { toDate?: () => Date } | undefined;
      const startDate = ts && typeof ts.toDate === 'function' ? ts.toDate() : new Date();
      const companyName = sub.companyName?.trim() || 'غير محدد';
      const companyId = companyNameToId(companyName);
      const statusLabel = GAMEYA_STATUS_META[sub.status]?.label ?? sub.status;
      const monthsCount = sub.durationMonths || 10;

      for (let m = 1; m <= monthsCount; m++) {
        const dueDate = new Date(startDate.getFullYear(), startDate.getMonth() + m, 1);
        const monthKey = toMonthKey(dueDate);
        items.push({
          id: `${sub.id}_gam_${m}`,
          monthKey,
          monthLabel: monthKeyToLabel(monthKey),
          dueDate,
          companyName,
          companyId,
          customerName: sub.fullName,
          phone: sub.phone,
          email: sub.email,
          orderNumber: sub.subscriptionNumber,
          orderDate: startDate,
          orderStatusLabel: statusLabel,
          paymentMethod: 'gameya',
          paymentMethodLabel: 'سند جمعية',
          installmentLabel: `اشتراك الشهر ${m} من ${monthsCount}${sub.gameyaGroupName ? ` (${sub.gameyaGroupName})` : ''}`,
          amount: sub.shareAmount,
        });
      }
    }

    return items.sort(
      (a, b) =>
        a.companyName.localeCompare(b.companyName, 'ar') ||
        a.customerName.localeCompare(b.customerName, 'ar') ||
        b.orderDate.getTime() - a.orderDate.getTime()
    );
  }, [orders, gameyaSubscriptions]);

  // Available months dropdown (always includes current month + next 3 months + any historical months in data)
  const availableMonths = useMemo(() => {
    const keys = new Set<string>();
    const now = new Date();
    for (let offset = 0; offset <= 3; offset++) {
      keys.add(toMonthKey(new Date(now.getFullYear(), now.getMonth() + offset, 1)));
    }
    allPayrollItems.forEach((item) => keys.add(item.monthKey));
    return Array.from(keys)
      .sort((a, b) => a.localeCompare(b))
      .map((key) => ({ key, label: monthKeyToLabel(key) }));
  }, [allPayrollItems]);

  const [selectedMonth, setSelectedMonth] = useState<string>(defaultNextMonthKey);
  const [selectedCompanyId, setSelectedCompanyId] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Available companies list
  const availableCompanies = useMemo(() => {
    const map = new Map<string, string>();
    if (companyLimits) {
      Object.values(companyLimits).forEach((cl) => {
        map.set(cl.id, cl.companyName);
      });
    }
    allPayrollItems.forEach((item) => {
      if (!map.has(item.companyId)) {
        map.set(item.companyId, item.companyName);
      }
    });
    return Array.from(map.entries())
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name, 'ar'));
  }, [allPayrollItems, companyLimits]);

  // Filtered payroll rows for selected month, company, and search
  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allPayrollItems.filter((item) => {
      if (selectedMonth !== 'all' && item.monthKey !== selectedMonth) return false;
      if (selectedCompanyId !== 'all' && item.companyId !== selectedCompanyId) return false;
      if (q) {
        const hay = `${item.customerName} ${item.companyName} ${item.phone} ${item.orderNumber}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allPayrollItems, selectedMonth, selectedCompanyId, searchQuery]);

  // Group filtered rows by company for HR summary cards & per-company export
  const companyGroups = useMemo(() => {
    const map = new Map<
      string,
      {
        companyId: string;
        companyName: string;
        creditLimit: number;
        employeeSet: Set<string>;
        salaryTotal: number;
        installmentTotal: number;
        gameyaTotal: number;
        grandTotal: number;
        items: PayrollLineItem[];
      }
    >();

    for (const item of filteredItems) {
      let group = map.get(item.companyId);
      if (!group) {
        group = {
          companyId: item.companyId,
          companyName: item.companyName,
          creditLimit:
            companyLimits?.[item.companyId]?.monthlyLimitEgp ?? DEFAULT_MONTHLY_CREDIT_LIMIT_EGP,
          employeeSet: new Set<string>(),
          salaryTotal: 0,
          installmentTotal: 0,
          gameyaTotal: 0,
          grandTotal: 0,
          items: [],
        };
        map.set(item.companyId, group);
      }
      group.employeeSet.add(`${item.customerName}__${item.phone}`);
      if (item.paymentMethod === 'salary') {
        group.salaryTotal += item.amount;
      } else if (item.paymentMethod === 'gameya') {
        group.gameyaTotal += item.amount;
      } else {
        group.installmentTotal += item.amount;
      }
      group.grandTotal += item.amount;
      group.items.push(item);
    }

    return Array.from(map.values()).sort((a, b) => b.grandTotal - a.grandTotal);
  }, [filteredItems, companyLimits]);

  // Aggregate KPI totals for current selection
  const summary = useMemo(() => {
    const uniqueEmployees = new Set<string>();
    let salaryTotal = 0;
    let installmentTotal = 0;
    let gameyaTotal = 0;

    for (const item of filteredItems) {
      uniqueEmployees.add(`${item.companyId}__${item.customerName}__${item.phone}`);
      if (item.paymentMethod === 'salary') salaryTotal += item.amount;
      else if (item.paymentMethod === 'gameya') gameyaTotal += item.amount;
      else installmentTotal += item.amount;
    }

    return {
      companyCount: companyGroups.length,
      employeeCount: uniqueEmployees.size,
      salaryTotal,
      installmentTotal,
      gameyaTotal,
      grandTotal: salaryTotal + installmentTotal + gameyaTotal,
    };
  }, [filteredItems, companyGroups]);

  function exportPayrollCsv(itemsToExport: PayrollLineItem[], filenamePrefix: string) {
    const headers = [
      'شهر الاستحقاق',
      'الشركة',
      'اسم الموظف',
      'رقم الهاتف',
      'البريد الإلكتروني',
      'رقم الطلب',
      'تاريخ الطلب',
      'طريقة السداد',
      'بيان القسط',
      'المبلغ المطلوب خصمه (ج.م)',
      'حالة الطلب',
    ];

    const rows = itemsToExport.map((item) => [
      item.monthLabel,
      item.companyName,
      item.customerName,
      item.phone,
      item.email,
      item.orderNumber,
      formatDateAr(item.orderDate),
      item.paymentMethodLabel,
      item.installmentLabel,
      Math.round(item.amount),
      item.isPaid ? 'تم السداد (عاد للحد)' : item.orderStatusLabel,
    ]);

    const totalAmount = itemsToExport.reduce((sum, i) => sum + Math.round(i.amount), 0);
    rows.push([
      'الإجمالي',
      '',
      `${itemsToExport.length} بند خصم`,
      '',
      '',
      '',
      '',
      '',
      '',
      totalAmount,
      '',
    ]);

    const monthSuffix = selectedMonth === 'all' ? 'all-months' : selectedMonth;
    downloadArabicCsv(`${filenamePrefix}-${monthSuffix}.csv`, headers, rows);
  }

  const selectedMonthDisplay =
    selectedMonth === 'all' ? 'جميع الأشهر' : monthKeyToLabel(selectedMonth);

  return (
    <section
      aria-labelledby="company-payroll-export-heading"
      className="bg-white border border-slate-200 rounded-xl overflow-hidden"
    >
      {/* Header & Global Export Action */}
      <div className="px-5 py-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-2.5">
          <FileSpreadsheet className="w-5 h-5 text-[#C86D24] shrink-0 mt-0.5" />
          <div>
            <h2
              id="company-payroll-export-heading"
              className="font-display text-base font-bold text-[#13202C]"
            >
              {headingTitle}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">{headingSubtitle}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0 print:hidden">
          {!isNativeAndroid && (
            <button
              type="button"
              disabled={filteredItems.length === 0}
              onClick={() => window.print()}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 bg-[#F8F9FA] border border-slate-200 hover:border-[#C86D24] text-[#13202C] text-xs font-semibold rounded-lg disabled:opacity-40 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Printer className="w-4 h-4 text-[#C86D24]" />
              <span>طباعة / PDF</span>
            </button>
          )}
          <button
            type="button"
            disabled={filteredItems.length === 0}
            onClick={() => exportPayrollCsv(filteredItems, 'sanad-hr-payroll')}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-[#13202C] text-white text-xs font-semibold rounded-lg hover:bg-[#C86D24] disabled:opacity-40 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>تصدير كشف المرتبات (Excel / CSV)</span>
          </button>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="px-5 py-3.5 bg-[#F8F9FA] border-b border-slate-200 grid grid-cols-1 md:grid-cols-3 gap-3">
        <label className="flex items-center gap-2 bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs">
          <Calendar className="w-4 h-4 text-[#C86D24] shrink-0" />
          <span className="text-slate-500 whitespace-nowrap">شهر الاستحقاق:</span>
          <select
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="flex-1 bg-transparent font-semibold text-[#13202C] focus:outline-none cursor-pointer"
          >
            <option value="all">جميع الأشهر</option>
            {availableMonths.map((m) => (
              <option key={m.key} value={m.key}>
                {m.label}
              </option>
            ))}
          </select>
        </label>

        <label className="flex items-center gap-2 bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs">
          <Building2 className="w-4 h-4 text-[#C86D24] shrink-0" />
          <span className="text-slate-500 whitespace-nowrap">الشركة:</span>
          <select
            value={selectedCompanyId}
            onChange={(e) => setSelectedCompanyId(e.target.value)}
            className="flex-1 bg-transparent font-semibold text-[#13202C] focus:outline-none cursor-pointer"
          >
            <option value="all">جميع الشركات ({availableCompanies.length})</option>
            {availableCompanies.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>

        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="بحث باسم الموظف، الشركة، الهاتف أو رقم الطلب..."
            className="w-full h-full text-xs pr-9 pl-3 py-2 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
          />
        </div>
      </div>

      {/* Action feedback / error banners */}
      {actionError && (
        <div
          role="alert"
          className="px-5 py-3 bg-rose-50 border-b border-rose-200 text-rose-800 text-xs font-bold flex items-center justify-between gap-2 print:hidden"
        >
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{actionError}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionError(null)}
            className="text-rose-600 hover:text-rose-800 p-0.5 cursor-pointer"
            aria-label="إغلاق التنبيه"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
      {actionFeedback && (
        <div className="px-5 py-3 bg-emerald-50 border-b border-emerald-200 text-emerald-800 text-xs font-bold flex items-center justify-between gap-2 print:hidden">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{actionFeedback}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionFeedback(null)}
            className="text-emerald-700 hover:text-emerald-900 p-0.5 cursor-pointer"
            aria-label="إغلاق الإشعار"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x sm:divide-x-reverse divide-slate-200 border-b border-slate-200">
        <div className="p-4">
          <div className="text-[11px] text-slate-500">إجمالي الخصم ({selectedMonthDisplay})</div>
          <div className="font-mono-nums text-lg font-extrabold text-[#C86D24] tabular-nums mt-1">
            {formatEGP(summary.grandTotal)}
          </div>
        </div>
        <div className="p-4">
          <div className="text-[11px] text-slate-500">إجمالي الدفع عند المرتب</div>
          <div className="font-mono-nums text-lg font-bold text-[#13202C] tabular-nums mt-1">
            {formatEGP(summary.salaryTotal)}
          </div>
        </div>
        <div className="p-4">
          <div className="text-[11px] text-slate-500">إجمالي أقساط الـ 3 شهور</div>
          <div className="font-mono-nums text-lg font-bold text-[#13202C] tabular-nums mt-1">
            {formatEGP(summary.installmentTotal)}
          </div>
        </div>
        <div className="p-4">
          <div className="text-[11px] text-slate-500">الشركات / الموظفون</div>
          <div className="font-mono-nums text-lg font-bold text-[#13202C] tabular-nums mt-1 flex items-center gap-1.5">
            <Users className="w-4 h-4 text-slate-400" />
            <span>
              {summary.companyCount} شركة · {summary.employeeCount} موظف
            </span>
          </div>
        </div>
      </div>

      {/* Company-by-Company Summary with Individual Excel Export */}
      {companyGroups.length === 0 ? (
        <div className="p-10 text-center space-y-1.5">
          <FileSpreadsheet className="w-8 h-8 text-slate-300 mx-auto" />
          <div className="text-sm font-bold text-[#13202C]">
            لا توجد استحقاقات خصم مرتبات في {selectedMonthDisplay}
          </div>
          <p className="text-xs text-slate-500">
            اختر شهراً آخر أو «جميع الأشهر» لاستعراض كشوفات الدفع عند المرتب وتقسيط 3 شهور.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-slate-200">
          {companyGroups.map((group) => (
            <div key={group.companyId} className="p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-display text-sm font-bold text-[#13202C]">
                      {group.companyName}
                    </h3>
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                    <span className="text-xs text-slate-500 font-mono-nums tabular-nums">
                      {group.employeeSet.size} موظف
                    </span>
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                    <span className="text-xs text-slate-500 font-mono-nums tabular-nums">
                      {group.items.length} بند
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 font-mono-nums tabular-nums">
                    <span>عند المرتب: {formatEGP(group.salaryTotal)}</span>
                    <span aria-hidden="true">·</span>
                    <span>أقساط 3 شهور: {formatEGP(group.installmentTotal)}</span>
                    {group.gameyaTotal > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>سند جمعية: {formatEGP(group.gameyaTotal)}</span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <strong className="text-[#C86D24]">
                      الإجمالي المستحق: {formatEGP(group.grandTotal)}
                    </strong>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    exportPayrollCsv(
                      group.items,
                      `sanad-hr-${group.companyId}`
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#F8F9FA] border border-slate-200 hover:border-[#C86D24] hover:text-[#C86D24] text-[#13202C] text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 self-start sm:self-center cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>تصدير كشف {group.companyName} (Excel)</span>
                </button>
              </div>

              {/* Itemized Employee Deductions Table */}
              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-right border-collapse min-w-[720px]">
                  <thead>
                    <tr className="bg-[#F8F9FA] border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                      <th className="py-2.5 px-3.5">اسم الموظف</th>
                      <th className="py-2.5 px-3">الهاتف</th>
                      <th className="py-2.5 px-3">رقم الطلب / المرجع</th>
                      <th className="py-2.5 px-3">شهر الاستحقاق</th>
                      <th className="py-2.5 px-3">بيان الخصم</th>
                      <th className="py-2.5 px-3">الحالة</th>
                      <th className="py-2.5 px-3.5">المبلغ المستحق</th>
                      <th className="py-2.5 px-3 text-left print:hidden">التحصيل والتذكير</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {group.items.map((item) => {
                      const waUrl = buildWhatsAppUrl(
                        item.phone,
                        buildInstallmentReminderWhatsAppMessage({
                          customerName: item.customerName,
                          companyName: item.companyName,
                          monthLabel: item.monthLabel,
                          amount: item.amount,
                          detailLabel: `${item.paymentMethodLabel} — ${item.installmentLabel}`,
                          referenceNumber: item.orderNumber,
                        })
                      );
                      const canRecordRepayment = Boolean(
                        recorderUid && item.orderId && item.installmentNumber
                      );
                      return (
                        <tr
                          key={item.id}
                          className={
                            item.isPaid
                              ? 'bg-emerald-50/40 hover:bg-emerald-50/70'
                              : 'hover:bg-slate-50/70'
                          }
                        >
                          <td className="py-2.5 px-3.5 font-semibold text-[#13202C]">
                            {item.customerName}
                          </td>
                          <td className="py-2.5 px-3 font-mono-nums text-slate-600 tabular-nums" dir="ltr">
                            {item.phone}
                          </td>
                          <td className="py-2.5 px-3 font-mono-nums font-semibold text-[#13202C]">
                            {item.orderNumber}
                          </td>
                          <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">
                            {item.monthLabel}
                          </td>
                          <td className="py-2.5 px-3 text-slate-700">
                            {item.paymentMethodLabel} · {item.installmentLabel}
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            {item.isPaid ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-100/80 border border-emerald-200 px-2 py-0.5 rounded-md">
                                <CheckCircle2 className="w-3 h-3" />
                                <span>تم السداد · عاد للحد ✓</span>
                              </span>
                            ) : (
                              <span className="text-slate-600">{item.orderStatusLabel}</span>
                            )}
                          </td>
                          <td className="py-2.5 px-3.5 font-mono-nums font-bold text-[#13202C] tabular-nums whitespace-nowrap">
                            {formatEGP(item.amount)}
                          </td>
                          <td className="py-2.5 px-3 text-left print:hidden">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              {canRecordRepayment && (
                                <button
                                  type="button"
                                  disabled={busyItemId === item.id}
                                  onClick={() => handleToggleInstallmentPaid(item)}
                                  title={
                                    item.isPaid
                                      ? 'التراجع عن تسجيل سداد هذا القسط'
                                      : 'تأكيد تحصيل القسط وإعادة قيمته لحد الموظف المتجدد'
                                  }
                                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md border text-[11px] font-bold transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50 ${
                                    item.isPaid
                                      ? 'bg-emerald-600 text-white border-emerald-600 hover:bg-emerald-700'
                                      : 'bg-[#13202C] text-white border-[#13202C] hover:bg-[#C86D24] hover:border-[#C86D24]'
                                  }`}
                                >
                                  <CheckCircle2 className="w-3 h-3" />
                                  <span>
                                    {busyItemId === item.id
                                      ? 'جاري...'
                                      : item.isPaid
                                        ? '✓ عاد للحد'
                                        : 'تأكيد السداد'}
                                  </span>
                                </button>
                              )}
                              <a
                                href={waUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-50 hover:bg-emerald-600 text-emerald-800 hover:text-white border border-emerald-200 text-[11px] font-bold transition-colors whitespace-nowrap"
                              >
                                <MessageCircle className="w-3 h-3" />
                                <span>واتساب</span>
                              </a>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
