import { CLINIC_WORKING_DAYS, ClinicBooking, ClinicWorkingDay } from '../types';

export const QUICK_VISIT_TIME_SLOTS = [
  '11:00 صباحاً',
  '01:00 ظهراً',
  '05:00 مساءً',
  '06:00 مساءً',
  '07:00 مساءً',
  '08:00 مساءً',
  '09:00 مساءً',
];

export const PATIENT_CANCEL_REASONS = [
  'ظرف طارئ حال دون الحضور',
  'تغيير الموعد ليوم آخر',
  'تم الحجز بالخطأ',
  'تحسّن الحالة الصحية الحمد لله',
];

export const DEFAULT_WORKING_DAYS: ClinicWorkingDay[] = ['sat', 'sun', 'mon', 'tue', 'wed', 'thu'];

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatDoctorTitle(name: string): string {
  const trimmed = name.trim();
  if (
    /^(د\.|د\/|أ\.د\.|مستشفى|مركز|المركز|عيادة|عيادات|معمل|معامل|دار|[A-Za-z])/u.test(trimmed)
  ) {
    return trimmed;
  }
  return `د. ${trimmed}`;
}

export function getWorkingDayKeyForIsoDate(isoDate: string): ClinicWorkingDay | null {
  const parts = isoDate.split('-').map((p) => Number(p));
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return null;
  const dateObj = new Date(parts[0], parts[1] - 1, parts[2]);
  const jsDay = dateObj.getDay();
  const found = CLINIC_WORKING_DAYS.find((d) => d.jsDay === jsDay);
  return found ? found.key : null;
}

export function computeDiscountedPrice(fee: number, discountPercent: number): number {
  if (fee <= 0) return 0;
  if (discountPercent <= 0) return fee;
  return Math.max(0, Math.round(fee * (1 - discountPercent / 100)));
}

export function getUpcomingReminderInfo(
  booking: ClinicBooking
): { urgency: 'today' | 'tomorrow'; label: string } | null {
  if (booking.status !== 'confirmed') return null;
  const targetIso = (booking.confirmedVisitDate || booking.preferredDate || '').trim();
  const parts = targetIso.split('-').map((p) => Number(p));
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return null;

  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const targetStart = new Date(parts[0], parts[1] - 1, parts[2]).getTime();
  const diffDays = Math.round((targetStart - todayStart) / 86_400_000);

  if (diffDays === 0) {
    return { urgency: 'today', label: 'موعدك اليوم!' };
  }
  if (diffDays === 1) {
    return { urgency: 'tomorrow', label: 'موعدك غداً (خلال 24 ساعة)' };
  }
  return null;
}

export function formatDurationBadge(sec?: number): string {
  const safe = Math.max(0, Math.round(sec || 0));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
