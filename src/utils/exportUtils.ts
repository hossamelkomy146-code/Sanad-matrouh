import { Order } from '../types';
import { computeInstallment3Split } from './creditLimit';

/**
 * Escapes a cell value for safe CSV export (handles commas, quotes, newlines,
 * and neutralizes spreadsheet formula injection prefixes like =, +, -, @).
 */
function escapeCsvCell(value: string | number | null | undefined): string {
  if (value == null) return '';
  if (typeof value === 'number') {
    return Number.isFinite(value) ? String(value) : '';
  }
  let str = String(value);
  if (/^[\t\r]*[=+\-@]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Triggers a client-side download of a UTF-8 BOM CSV file that opens cleanly
 * with Arabic characters in Microsoft Excel and Google Sheets.
 */
export function downloadArabicCsv(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number | null | undefined>>
): void {
  const headerLine = headers.map(escapeCsvCell).join(',');
  const dataLines = rows.map((row) => row.map(escapeCsvCell).join(','));
  const csvContent = `\uFEFF${[headerLine, ...dataLines].join('\r\n')}`;

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename.endsWith('.csv') ? filename : `${filename}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export interface InstallmentRow {
  id: string;
  orderNumber: string;
  orderId: string;
  installmentNumber: 1 | 2 | 3;
  label: string;
  dueDate: Date;
  amount: number;
  paymentMethod: 'salary' | 'installment3';
  status: 'paid' | 'due_soon' | 'upcoming';
}

export function getOrderCreatedDate(order: Order): Date {
  const ts = order.createdAt as { toDate?: () => Date } | undefined;
  if (ts && typeof ts.toDate === 'function') {
    return ts.toDate();
  }
  return new Date();
}

/**
 * Builds the employee's upcoming & paid monthly installment schedule from active
 * salary-deduction and 3-month installment orders.
 * Paid status reflects actual confirmed installment repayments (`order.paidInstallments`)
 * which automatically restore the employee's revolving credit limit.
 */
export function buildInstallmentSchedule(orders: Order[]): InstallmentRow[] {
  const now = new Date();
  const rows: InstallmentRow[] = [];

  for (const order of orders) {
    if (order.status === 'cancelled') continue;
    const baseDate = getOrderCreatedDate(order);
    const paidSet = new Set<number>(
      Array.isArray(order.paidInstallments) ? order.paidInstallments : []
    );

    if (order.paymentMethod === 'salary') {
      const dueDate = new Date(baseDate.getFullYear(), baseDate.getMonth() + 1, 1);
      const isPaid = paidSet.has(1);
      const diffDays = (dueDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24);
      rows.push({
        id: `${order.id}_salary`,
        orderNumber: order.orderNumber,
        orderId: order.id,
        installmentNumber: 1,
        label: 'دفعة عند المرتب',
        dueDate,
        amount: order.finalTotal,
        paymentMethod: 'salary',
        status: isPaid ? 'paid' : diffDays <= 31 ? 'due_soon' : 'upcoming',
      });
    } else if (order.paymentMethod === 'installment3') {
      const installmentLabels = [
        'القسط الأول (1 من 3)',
        'القسط الثاني (2 من 3)',
        'القسط الثالث (3 من 3)',
      ];
      const splitAmounts = computeInstallment3Split(order.finalTotal, order.monthlyInstallment);
      for (const m of [1, 2, 3] as const) {
        const dueDate = new Date(baseDate.getFullYear(), baseDate.getMonth() + m, 1);
        const amount = splitAmounts[m - 1];
        const isPaid = paidSet.has(m);
        const diffDays = (dueDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24);
        rows.push({
          id: `${order.id}_inst_${m}`,
          orderNumber: order.orderNumber,
          orderId: order.id,
          installmentNumber: m,
          label: installmentLabels[m - 1],
          dueDate,
          amount,
          paymentMethod: 'installment3',
          status: isPaid ? 'paid' : diffDays <= 31 ? 'due_soon' : 'upcoming',
        });
      }
    }
  }

  return rows.sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime());
}
