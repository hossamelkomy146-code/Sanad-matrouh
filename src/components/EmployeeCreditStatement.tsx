import React, { useEffect, useMemo, useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import {
  Building2,
  Calendar,
  CheckCircle2,
  CreditCard,
  Download,
  Receipt,
  RefreshCw,
  Wallet,
} from 'lucide-react';
import { db } from '../lib/firebase';
import {
  CompanyLimit,
  companyNameToId,
  DEFAULT_MONTHLY_CREDIT_LIMIT_EGP,
  EmployeeVerification,
  Order,
  UserProfile,
} from '../types';
import {
  buildInstallmentSchedule,
  downloadArabicCsv,
  InstallmentRow,
} from '../utils/exportUtils';
import {
  calculateRevolvingCreditSummary,
  resolveEffectiveCreditLimit,
} from '../utils/creditLimit';
import { formatEGP } from '../utils/pricing';

interface EmployeeCreditStatementProps {
  userUid: string;
  companyName: string;
  customerName: string;
  orders: Order[];
  employeeVerification?: EmployeeVerification | null;
  userProfile?: UserProfile | null;
  onGoToTrackOrders?: () => void;
}

function getMonthKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

function formatArabicMonthYear(date: Date): string {
  return date.toLocaleDateString('ar-EG', { month: 'long', year: 'numeric' });
}

function formatShortArabicDate(date: Date): string {
  return date.toLocaleDateString('ar-EG', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

const STATUS_LABEL_MAP: Record<InstallmentRow['status'], { label: string; className: string }> = {
  paid: { label: 'تم السداد · عاد المبلغ لحدك ✓', className: 'text-emerald-700 font-bold' },
  due_soon: { label: 'مستحق في الراتب القادم', className: 'text-[#C86D24] font-semibold' },
  upcoming: { label: 'قسط مجدول قادم', className: 'text-slate-600' },
};

export function EmployeeCreditStatement({
  userUid,
  companyName,
  customerName,
  orders,
  employeeVerification = null,
  userProfile = null,
  onGoToTrackOrders,
}: EmployeeCreditStatementProps) {
  const [companyLimitEgp, setCompanyLimitEgp] = useState<number>(DEFAULT_MONTHLY_CREDIT_LIMIT_EGP);
  const [loadingLimit, setLoadingLimit] = useState(false);

  useEffect(() => {
    const cleanCompany = companyName.trim();
    if (!userUid || !cleanCompany) {
      setCompanyLimitEgp(DEFAULT_MONTHLY_CREDIT_LIMIT_EGP);
      return;
    }

    let cancelled = false;
    setLoadingLimit(true);
    const compId = companyNameToId(cleanCompany);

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
      })
      .finally(() => {
        if (!cancelled) setLoadingLimit(false);
      });

    return () => {
      cancelled = true;
    };
  }, [userUid, companyName]);

  const resolvedLimit = resolveEffectiveCreditLimit(
    employeeVerification,
    companyLimitEgp,
    userProfile
  );

  const statement = useMemo(() => {
    const now = new Date();
    const nextPaydayDate = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    const nextPaydayKey = getMonthKey(nextPaydayDate);

    const credit = calculateRevolvingCreditSummary(orders, resolvedLimit.totalLimit);
    const schedule = buildInstallmentSchedule(orders);
    const upcomingRows = schedule.filter((r) => r.status !== 'paid');
    const dueNextPayday = upcomingRows
      .filter((r) => getMonthKey(r.dueDate) === nextPaydayKey || r.status === 'due_soon')
      .reduce((sum, r) => sum + r.amount, 0);

    const monthGroupsMap = new Map<
      string,
      { monthKey: string; label: string; total: number; unpaidTotal: number; rows: InstallmentRow[] }
    >();

    for (const row of schedule) {
      const key = getMonthKey(row.dueDate);
      const existing = monthGroupsMap.get(key);
      const unpaidDelta = row.status === 'paid' ? 0 : row.amount;
      if (existing) {
        existing.total += row.amount;
        existing.unpaidTotal += unpaidDelta;
        existing.rows.push(row);
      } else {
        monthGroupsMap.set(key, {
          monthKey: key,
          label: formatArabicMonthYear(row.dueDate),
          total: row.amount,
          unpaidTotal: unpaidDelta,
          rows: [row],
        });
      }
    }

    const monthGroups = Array.from(monthGroupsMap.values()).sort((a, b) =>
      a.monthKey.localeCompare(b.monthKey)
    );

    return {
      currentMonthLabel: formatArabicMonthYear(now),
      nextPaydayLabel: formatArabicMonthYear(nextPaydayDate),
      totalLimit: credit.totalLimit,
      usedCredit: credit.usedCredit,
      remainingCredit: credit.availableCredit,
      restoredCredit: credit.restoredCredit,
      paidInstallmentsCount: credit.paidInstallmentsCount,
      usagePercent: credit.usagePercent,
      activeCreditOrdersCount: credit.activeCreditOrdersCount,
      dueNextPayday,
      totalUpcomingAmount: credit.usedCredit,
      schedule,
      monthGroups,
    };
  }, [orders, resolvedLimit.totalLimit]);

  function handleExportStatementCsv() {
    const headers = [
      'اسم الموظف',
      'الشركة',
      'رقم الطلب',
      'طريقة السداد',
      'بيان القسط',
      'تاريخ الاستحقاق',
      'المبلغ (ج.م)',
      'الحالة',
    ];
    const rows = statement.schedule.map((row) => [
      customerName || 'عميل سند',
      companyName || 'غير محدد',
      row.orderNumber,
      row.paymentMethod === 'salary' ? 'الدفع عند المرتب' : 'تقسيط 3 شهور',
      row.label,
      formatShortArabicDate(row.dueDate),
      Math.round(row.amount),
      STATUS_LABEL_MAP[row.status].label,
    ]);
    downloadArabicCsv(
      `sanad-employee-statement-${new Date().toISOString().slice(0, 10)}.csv`,
      headers,
      rows
    );
  }

  return (
    <section
      aria-labelledby="employee-credit-statement-heading"
      className="bg-white border border-slate-200 rounded-2xl overflow-hidden"
    >
      {/* Header */}
      <div className="px-5 sm:px-6 py-5 border-b border-slate-200 bg-[#F8F9FA] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#13202C] text-white flex items-center justify-center shrink-0">
            <Wallet className="w-5 h-5 text-[#F59E0B]" />
          </div>
          <div>
            <h2
              id="employee-credit-statement-heading"
              className="font-display text-base font-bold text-[#13202C]"
            >
              كشف حساب الرصيد الشهري والأقساط
            </h2>
            <p className="text-xs text-slate-600 mt-0.5 flex flex-wrap items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 text-[#C86D24]" />
              <span>{companyName.trim() || 'أضف اسم شركتك لحساب الحد الائتماني المخصص'}</span>
              <span aria-hidden="true">·</span>
              <span>{statement.currentMonthLabel}</span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {statement.schedule.length > 0 && (
            <button
              type="button"
              onClick={handleExportStatementCsv}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#13202C] bg-white border border-slate-200 hover:border-[#C86D24] hover:text-[#C86D24] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>تصدير كشف حسابي</span>
            </button>
          )}
          {onGoToTrackOrders && (
            <button
              type="button"
              onClick={onGoToTrackOrders}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-[#13202C] hover:bg-[#1E3142] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <Receipt className="w-3.5 h-3.5" />
              <span>تتبع طلباتي</span>
            </button>
          )}
        </div>
      </div>

      <div className="p-5 sm:p-6 space-y-6">
        {/* Revolving Credit Limit Progress */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <div className="text-xs text-slate-500 flex items-center gap-1.5">
                <RefreshCw className="w-3.5 h-3.5 text-emerald-600" />
                <span>الرصيد المتاح الآن (حد ائتماني متجدد)</span>
              </div>
              <div className="font-mono-nums text-2xl font-extrabold text-emerald-700 tabular-nums mt-0.5">
                {loadingLimit ? '...' : formatEGP(statement.remainingCredit)}
              </div>
            </div>
            <div className="text-left text-xs text-slate-600 font-mono-nums tabular-nums">
              المستخدم حالياً (أقساط غير مسددة):{' '}
              <strong className="text-[#13202C]">{formatEGP(statement.usedCredit)}</strong>
              {' / '}
              <span>{formatEGP(statement.totalLimit)}</span>
            </div>
          </div>

          <div
            className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden border border-slate-200/70"
            role="progressbar"
            aria-valuenow={statement.usagePercent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="نسبة استخدام الحد الائتماني المتجدد"
          >
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                statement.usagePercent >= 90
                  ? 'bg-rose-600'
                  : statement.usagePercent >= 65
                  ? 'bg-[#C86D24]'
                  : 'bg-emerald-600'
              }`}
              style={{ width: `${statement.usagePercent}%` }}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 tabular-nums">
            <span>نسبة الاستخدام الحالي: {statement.usagePercent}%</span>
            <span className="text-emerald-700 font-medium">
              كل قسط يتم سداده (الأول ثم الثاني ثم الثالث) يعود مبلغه تلقائياً لرصيدك المتاح
            </span>
          </div>
        </div>

        {/* 4 KPI Summary Cells */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-slate-100">
          <div className="p-3.5 rounded-xl bg-[#F8F9FA] border border-slate-200/80">
            <div className="text-[11px] text-slate-500">
              {resolvedLimit.source === 'employee'
                ? 'حدك الائتماني المخصص'
                : 'الحد الائتماني للشركة'}
            </div>
            <div className="font-mono-nums text-base font-bold text-[#13202C] tabular-nums mt-1">
              {formatEGP(statement.totalLimit)}
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200">
            <div className="text-[11px] text-emerald-800 flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>مبالغ عادت لحدك (مسددة)</span>
            </div>
            <div className="font-mono-nums text-base font-bold text-emerald-700 tabular-nums mt-1">
              {formatEGP(statement.restoredCredit)}
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-[#F8F9FA] border border-slate-200/80">
            <div className="text-[11px] text-slate-500">
              المستحق في راتب ({statement.nextPaydayLabel})
            </div>
            <div className="font-mono-nums text-base font-bold text-[#C86D24] tabular-nums mt-1">
              {formatEGP(statement.dueNextPayday)}
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-[#F8F9FA] border border-slate-200/80">
            <div className="text-[11px] text-slate-500">إجمالي الأقساط المتبقية</div>
            <div className="font-mono-nums text-base font-bold text-[#13202C] tabular-nums mt-1">
              {formatEGP(statement.totalUpcomingAmount)}
            </div>
          </div>
        </div>

        {/* Monthly Installments Breakdown */}
        <div className="space-y-3 pt-2 border-t border-slate-100">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-[#13202C]">
              <Calendar className="w-4 h-4 text-[#C86D24]" />
              <span>جدول الخصومات والأقساط الشهرية (عند المرتب / 3 شهور)</span>
            </div>
            <span className="text-[11px] text-slate-500 font-mono-nums tabular-nums">
              {statement.schedule.length} دفعة مجدولة
            </span>
          </div>

          {statement.monthGroups.length === 0 ? (
            <div className="p-5 rounded-xl bg-[#F8F9FA] border border-slate-200/80 text-center space-y-1.5">
              <CreditCard className="w-6 h-6 text-slate-400 mx-auto" />
              <div className="text-xs font-semibold text-[#13202C]">
                لا توجد أقساط أو خصومات مرتب مسجلة حالياً
              </div>
              <p className="text-[11px] text-slate-500">
                عند إتمام أي طلب بخيار «الدفع عند المرتب» أو «التقسيط على ثلاث شهور»، سيظهر جدول
                الدفعات ومواعيدها تلقائياً هنا.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {statement.monthGroups.map((group) => (
                <div
                  key={group.monthKey}
                  className="rounded-xl border border-slate-200 overflow-hidden"
                >
                  <div className="px-4 py-2.5 bg-[#F8F9FA] border-b border-slate-200 flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-[#13202C]">استحقاق {group.label}</span>
                    <span className="font-mono-nums font-extrabold text-[#C86D24] tabular-nums">
                      إجمالي الشهر: {formatEGP(group.total)}
                    </span>
                  </div>

                  <div className="divide-y divide-slate-100">
                    {group.rows.map((row) => (
                      <div
                        key={row.id}
                        className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                      >
                        <div className="space-y-0.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono-nums font-bold text-[#13202C]">
                              {row.orderNumber}
                            </span>
                            <span aria-hidden="true" className="text-slate-300">
                              ·
                            </span>
                            <span className="font-semibold text-slate-700">{row.label}</span>
                          </div>
                          <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                            <span>تاريخ الاستحقاق: {formatShortArabicDate(row.dueDate)}</span>
                            <span aria-hidden="true">·</span>
                            <span className={STATUS_LABEL_MAP[row.status].className}>
                              {STATUS_LABEL_MAP[row.status].label}
                            </span>
                          </div>
                        </div>

                        <div className="font-mono-nums text-sm font-bold text-[#13202C] tabular-nums whitespace-nowrap shrink-0">
                          {formatEGP(row.amount)}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
