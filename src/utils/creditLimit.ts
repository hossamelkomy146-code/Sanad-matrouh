import {
  DEFAULT_MONTHLY_CREDIT_LIMIT_EGP,
  EmployeeVerification,
  Order,
  UserProfile,
} from '../types';
import { getOrderCreatedDate } from './exportUtils';

export interface OrderInstallmentSlot {
  number: 1 | 2 | 3;
  label: string;
  shortLabel: string;
  amount: number;
  dueDate: Date;
  isPaid: boolean;
}

export interface RevolvingCreditSummary {
  totalLimit: number;
  usedCredit: number;
  availableCredit: number;
  restoredCredit: number;
  usagePercent: number;
  activeCreditOrdersCount: number;
  paidInstallmentsCount: number;
  unpaidInstallmentsCount: number;
}

export interface ResolvedCreditLimit {
  totalLimit: number;
  source: 'employee' | 'company' | 'default';
}

/**
 * Resolves the employee's effective revolving credit limit:
 * 1. Individual limit explicitly set by Supervisor / Owner on `users/{uid}.customCreditLimitEgp`
 * 2. Individual limit explicitly set by Supervisor / Owner / HR on `employeeVerification`
 * 3. Otherwise the company's configured credit limit (`companyLimits`)
 * 4. Otherwise the default 5,000 EGP limit
 */
export function resolveEffectiveCreditLimit(
  employeeVerification?: Pick<EmployeeVerification, 'approvedCreditLimitEgp'> | null,
  companyLimitEgp?: number | null,
  userProfile?: Pick<UserProfile, 'customCreditLimitEgp'> | null
): ResolvedCreditLimit {
  const userCustom = userProfile?.customCreditLimitEgp;
  if (typeof userCustom === 'number' && Number.isFinite(userCustom) && userCustom >= 500) {
    return { totalLimit: Math.round(userCustom), source: 'employee' };
  }
  const individual = employeeVerification?.approvedCreditLimitEgp;
  if (typeof individual === 'number' && Number.isFinite(individual) && individual >= 500) {
    return { totalLimit: Math.round(individual), source: 'employee' };
  }
  if (
    typeof companyLimitEgp === 'number' &&
    Number.isFinite(companyLimitEgp) &&
    companyLimitEgp >= 500
  ) {
    return { totalLimit: Math.round(companyLimitEgp), source: 'company' };
  }
  return { totalLimit: DEFAULT_MONTHLY_CREDIT_LIMIT_EGP, source: 'default' };
}

/**
 * Returns the exact installment breakdown for a credit order (`salary` = 1 installment,
 * `installment3` = 3 installments) with real repayment status from `order.paidInstallments`.
 */
export function getOrderInstallmentSlots(order: Order): OrderInstallmentSlot[] {
  if (order.status === 'cancelled') return [];
  if (order.paymentMethod !== 'salary' && order.paymentMethod !== 'installment3') {
    return [];
  }

  const paidSet = new Set<number>(
    Array.isArray(order.paidInstallments)
      ? order.paidInstallments.filter((n) => typeof n === 'number' && n >= 1 && n <= 3)
      : []
  );
  const baseDate = getOrderCreatedDate(order);

  if (order.paymentMethod === 'salary') {
    const dueDate = new Date(baseDate.getFullYear(), baseDate.getMonth() + 1, 1);
    return [
      {
        number: 1,
        label: 'دفعة عند المرتب',
        shortLabel: 'دفعة المرتب',
        amount: Math.max(0, Math.round(order.finalTotal)),
        dueDate,
        isPaid: paidSet.has(1),
      },
    ];
  }

  const labels: [string, string, string] = [
    'القسط الأول (1 من 3)',
    'القسط الثاني (2 من 3)',
    'القسط الثالث (3 من 3)',
  ];
  const shortLabels: [string, string, string] = ['القسط الأول', 'القسط الثاني', 'القسط الثالث'];
  const splitAmounts = computeInstallment3Split(order.finalTotal, order.monthlyInstallment);

  return ([1, 2, 3] as const).map((num) => {
    const dueDate = new Date(baseDate.getFullYear(), baseDate.getMonth() + num, 1);
    return {
      number: num,
      label: labels[num - 1],
      shortLabel: shortLabels[num - 1],
      amount: splitAmounts[num - 1],
      dueDate,
      isPaid: paidSet.has(num),
    };
  });
}

/**
 * Splits a 3-month installment order total into exact integer amounts [m1, m2, m3]
 * whose sum ALWAYS equals Math.max(0, Math.round(finalTotal)) with zero rounding drift.
 */
export function computeInstallment3Split(
  finalTotal: number,
  monthlyInstallment?: number
): [number, number, number] {
  const total = Math.max(0, Math.round(Number(finalTotal) || 0));
  if (total === 0) return [0, 0, 0];
  const rawMonthly =
    typeof monthlyInstallment === 'number' && Number.isFinite(monthlyInstallment) && monthlyInstallment > 0
      ? Math.round(monthlyInstallment)
      : Math.ceil(total / 3);
  const first = Math.min(total, Math.max(1, rawMonthly));
  const remainingAfterFirst = Math.max(0, total - first);
  const second = Math.min(remainingAfterFirst, rawMonthly);
  const third = Math.max(0, total - first - second);
  return [first, second, third];
}

/**
 * Computes the employee's real-time Revolving Credit Limit balance:
 * - Placing a credit order (`salary` / `installment3`) decreases `availableCredit` by the unpaid amount.
 * - Each confirmed paid installment (1st, 2nd, 3rd) immediately restores its amount back into `availableCredit`.
 * - Cancelling an order automatically releases its unpaid balance back into `availableCredit`.
 */
export function calculateRevolvingCreditSummary(
  orders: Order[],
  totalLimit: number
): RevolvingCreditSummary {
  const safeLimit = Math.max(0, Math.round(totalLimit));
  let usedCredit = 0;
  let restoredCredit = 0;
  let activeCreditOrdersCount = 0;
  let paidInstallmentsCount = 0;
  let unpaidInstallmentsCount = 0;

  for (const order of orders) {
    if (order.status === 'cancelled') continue;
    if (order.paymentMethod !== 'salary' && order.paymentMethod !== 'installment3') continue;

    const slots = getOrderInstallmentSlots(order);
    let hasUnpaid = false;

    for (const slot of slots) {
      if (slot.isPaid) {
        restoredCredit += slot.amount;
        paidInstallmentsCount += 1;
      } else {
        usedCredit += slot.amount;
        unpaidInstallmentsCount += 1;
        hasUnpaid = true;
      }
    }

    if (hasUnpaid) {
      activeCreditOrdersCount += 1;
    }
  }

  const availableCredit = Math.max(0, safeLimit - usedCredit);
  const usagePercent =
    safeLimit > 0 ? Math.min(100, Math.round((usedCredit / safeLimit) * 100)) : 0;

  return {
    totalLimit: safeLimit,
    usedCredit,
    availableCredit,
    restoredCredit,
    usagePercent,
    activeCreditOrdersCount,
    paidInstallmentsCount,
    unpaidInstallmentsCount,
  };
}

/**
 * Computes the next strictly-valid `paidInstallments` array when toggling an installment's paid state.
 */
export function buildNextPaidInstallments(
  order: Order,
  installmentNumber: 1 | 2 | 3,
  markPaid: boolean
): number[] {
  const maxAllowed = order.paymentMethod === 'salary' ? 1 : 3;
  const current = new Set<number>(
    Array.isArray(order.paidInstallments)
      ? order.paidInstallments.filter(
          (n): n is number => Number.isInteger(n) && n >= 1 && n <= maxAllowed
        )
      : []
  );

  if (installmentNumber >= 1 && installmentNumber <= maxAllowed) {
    if (markPaid) {
      current.add(installmentNumber);
    } else {
      current.delete(installmentNumber);
    }
  }

  return Array.from(current).sort((a, b) => a - b);
}
