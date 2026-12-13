import React, { useMemo, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Lock } from 'lucide-react';
import { ApartmentCalendarBlock } from '../types';

export interface CalendarDateRange {
  checkInDate: string;
  checkOutDate: string;
  status: 'pending' | 'confirmed' | 'blocked_by_owner' | 'cancelled';
}

interface ApartmentAvailabilityCalendarProps {
  blocks: CalendarDateRange[];
  selectedCheckIn?: string;
  selectedCheckOut?: string;
  onSelectDate?: (isoDate: string) => void;
  title?: string;
  compact?: boolean;
}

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

const ARABIC_WEEKDAYS = ['ح', 'ن', 'ث', 'ر', 'خ', 'ج', 'س'];

function toIsoDate(year: number, monthIndex: number, day: number): string {
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function getTodayIso(): string {
  const d = new Date();
  return toIsoDate(d.getFullYear(), d.getMonth(), d.getDate());
}

/**
 * Checks whether [startA, endA) overlaps [startB, endB).
 * Uses half-open checkout semantics so a guest checking out on the 10th
 * does NOT block another guest checking in on the 10th.
 */
export function hasDateRangeOverlap(
  startA: string,
  endA: string,
  blocks: Array<Pick<ApartmentCalendarBlock, 'checkInDate' | 'checkOutDate' | 'status'>>
): boolean {
  if (!startA || !endA || endA <= startA) return false;
  for (const b of blocks) {
    if (b.status === 'cancelled') continue;
    const bStart = b.checkInDate;
    const bEnd = b.checkOutDate > b.checkInDate ? b.checkOutDate : b.checkInDate;
    if (startA < bEnd && endA > bStart) {
      return true;
    }
  }
  return false;
}

export function ApartmentAvailabilityCalendar({
  blocks,
  selectedCheckIn = '',
  selectedCheckOut = '',
  onSelectDate,
  title = 'تقويم التوافر الشهري للشقة',
  compact = false,
}: ApartmentAvailabilityCalendarProps) {
  const initialDate = useMemo(() => {
    if (selectedCheckIn && /^\d{4}-\d{2}-\d{2}$/.test(selectedCheckIn)) {
      const [y, m] = selectedCheckIn.split('-').map(Number);
      return { year: y, month: m - 1 };
    }
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  }, [selectedCheckIn]);

  const [viewYear, setViewYear] = useState(initialDate.year);
  const [viewMonth, setViewMonth] = useState(initialDate.month);
  const todayIso = useMemo(() => getTodayIso(), []);

  const dayStatusMap = useMemo(() => {
    const map = new Map<string, 'confirmed' | 'pending' | 'blocked_by_owner'>();
    const firstOfMonth = toIsoDate(viewYear, viewMonth, 1);
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const lastOfMonth = toIsoDate(viewYear, viewMonth, daysInMonth);

    for (const b of blocks) {
      if (b.status === 'cancelled') continue;
      if (b.checkOutDate < firstOfMonth || b.checkInDate > lastOfMonth) continue;
      for (let day = 1; day <= daysInMonth; day++) {
        const iso = toIsoDate(viewYear, viewMonth, day);
        // Half-open: check-in night inclusive, check-out morning available for next guest
        const isCovered =
          b.checkOutDate > b.checkInDate
            ? iso >= b.checkInDate && iso < b.checkOutDate
            : iso === b.checkInDate;
        if (isCovered) {
          const prev = map.get(iso);
          if (!prev || b.status === 'confirmed') {
            map.set(iso, b.status);
          }
        }
      }
    }
    return map;
  }, [blocks, viewYear, viewMonth]);

  const firstWeekday = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const cells: Array<number | null> = [];
  for (let i = 0; i < firstWeekday; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const bookedCountInMonth = dayStatusMap.size;

  return (
    <div
      className={`rounded-xl border border-slate-200 bg-[#F8F9FA] ${
        compact ? 'p-3 space-y-2.5' : 'p-4 space-y-3'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <CalendarDays className="w-4 h-4 text-[#C86D24] shrink-0" />
          <div className="min-w-0">
            <div className="text-xs font-extrabold text-[#13202C] truncate">{title}</div>
            <div className="text-[10px] text-slate-500">
              {bookedCountInMonth > 0
                ? `${bookedCountInMonth} يوم محجوز أو محظور في ${ARABIC_MONTHS[viewMonth]}`
                : `كل أيام ${ARABIC_MONTHS[viewMonth]} متاحة للحجز حالياً`}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={handlePrevMonth}
            aria-label="الشهر السابق"
            className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 hover:border-[#C86D24] cursor-pointer"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
          <span className="px-2 text-xs font-extrabold text-[#13202C] whitespace-nowrap">
            {ARABIC_MONTHS[viewMonth]} {viewYear}
          </span>
          <button
            type="button"
            onClick={handleNextMonth}
            aria-label="الشهر التالي"
            className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 hover:border-[#C86D24] cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Weekday headers */}
      <div className="grid grid-cols-7 gap-1 text-center">
        {ARABIC_WEEKDAYS.map((wd) => (
          <div key={wd} className="text-[10px] font-bold text-slate-500 py-1">
            {wd}
          </div>
        ))}
      </div>

      {/* Day Grid */}
      <div className="grid grid-cols-7 gap-1">
        {cells.map((day, idx) => {
          if (day === null) {
            return <div key={`empty_${idx}`} className="h-8" />;
          }
          const iso = toIsoDate(viewYear, viewMonth, day);
          const isPast = iso < todayIso;
          const blockStatus = dayStatusMap.get(iso);
          const isBlocked = Boolean(blockStatus);
          const isStart = selectedCheckIn === iso;
          const isEnd = selectedCheckOut === iso;
          const isInSelection =
            Boolean(selectedCheckIn && selectedCheckOut) &&
            iso >= selectedCheckIn &&
            iso <= selectedCheckOut;

          let cellClasses =
            'h-8 rounded-lg text-[11px] font-bold font-mono-nums flex items-center justify-center relative transition-colors ';

          if (isBlocked) {
            cellClasses +=
              blockStatus === 'confirmed'
                ? 'bg-rose-100 text-rose-700 border border-rose-200 line-through cursor-not-allowed'
                : blockStatus === 'blocked_by_owner'
                  ? 'bg-slate-200 text-slate-600 border border-slate-300 cursor-not-allowed'
                  : 'bg-amber-100 text-amber-800 border border-amber-200 cursor-not-allowed';
          } else if (isPast) {
            cellClasses += 'bg-slate-100/60 text-slate-300 cursor-not-allowed';
          } else if (isStart || isEnd) {
            cellClasses += 'bg-[#13202C] text-white border border-[#13202C] shadow-xs';
          } else if (isInSelection) {
            cellClasses += 'bg-amber-100/90 text-[#9A4E12] border border-[#C86D24]/40';
          } else {
            cellClasses +=
              'bg-white text-[#13202C] border border-slate-200 hover:border-[#C86D24] hover:bg-amber-50/40 cursor-pointer';
          }

          return (
            <button
              key={iso}
              type="button"
              disabled={isPast || isBlocked || !onSelectDate}
              onClick={() => onSelectDate?.(iso)}
              title={
                blockStatus === 'confirmed'
                  ? 'محجوز ومؤكد'
                  : blockStatus === 'pending'
                    ? 'حجز قيد التأكيد'
                    : blockStatus === 'blocked_by_owner'
                      ? 'محجوب بواسطة المالك'
                      : iso
              }
              className={cellClasses}
            >
              <span>{day}</span>
              {blockStatus === 'blocked_by_owner' && (
                <Lock className="w-2.5 h-2.5 absolute top-0.5 right-0.5 opacity-60" />
              )}
            </button>
          );
        })}
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-3 pt-1 border-t border-slate-200/80 text-[10px] font-semibold text-slate-600">
        <span className="inline-flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded bg-white border border-slate-300 inline-block" />
          متاح
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded bg-rose-200 border border-rose-300 inline-block" />
          محجوز مؤكد
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded bg-amber-200 border border-amber-300 inline-block" />
          حجز قيد المراجعة
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded bg-slate-300 border border-slate-400 inline-block" />
          محجوب من المالك
        </span>
        {selectedCheckIn && (
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded bg-[#13202C] inline-block" />
            فترة اختيارك
          </span>
        )}
      </div>
    </div>
  );
}
