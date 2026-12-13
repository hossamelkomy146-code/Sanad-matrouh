import { memo } from 'react';
import { Clock } from 'lucide-react';
import { Product } from '../types';
import {
  computeCountdownParts,
  pad2,
  resolveCampaignBannerDeadline,
  resolveOfferDeadline,
  useSharedOfferClock,
} from '../utils/offerCountdown';

interface OfferCountdownTimerProps {
  variant: 'card' | 'banner' | 'detail';
  product?: Pick<Product, 'id' | 'offerEndsAt'>;
  offerProducts?: Array<Pick<Product, 'id' | 'offerEndsAt'>>;
  savingsPercent?: number | null;
}

export const OfferCountdownTimer = memo(function OfferCountdownTimer({
  variant,
  product,
  offerProducts = [],
  savingsPercent = null,
}: OfferCountdownTimerProps) {
  const nowMs = useSharedOfferClock(true);

  const deadline = product
    ? resolveOfferDeadline(product, nowMs)
    : resolveCampaignBannerDeadline(offerProducts, nowMs);

  const parts = computeCountdownParts(deadline.targetMs, nowMs, deadline.windowMs);

  if (parts.isExpired) {
    if (variant === 'card') {
      return (
        <div className="px-2 sm:px-3.5 py-1.5 bg-slate-50 border-y border-slate-200/80 text-[10px] sm:text-[11px] font-semibold text-slate-500 flex items-center justify-between gap-1.5">
          <span>انتهى وقت العرض</span>
        </div>
      );
    }
    return null;
  }

  const totalHoursWhenUnderDay = parts.days === 0 ? parts.hours : parts.hours;
  const timeHMS = `${pad2(totalHoursWhenUnderDay)}:${pad2(parts.minutes)}:${pad2(parts.seconds)}`;

  if (variant === 'banner') {
    const units =
      parts.days > 0
        ? [
            { value: pad2(parts.days), label: 'يوم' },
            { value: pad2(parts.hours), label: 'ساعة' },
            { value: pad2(parts.minutes), label: 'دقيقة' },
            { value: pad2(parts.seconds), label: 'ثانية' },
          ]
        : [
            { value: pad2(parts.hours), label: 'ساعة' },
            { value: pad2(parts.minutes), label: 'دقيقة' },
            { value: pad2(parts.seconds), label: 'ثانية' },
          ];

    return (
      <div
        role="timer"
        aria-live="off"
        aria-label={`الوقت المتبقي لانتهاء العروض: ${parts.days > 0 ? `${parts.days} يوم و` : ''}${parts.hours} ساعة و${parts.minutes} دقيقة و${parts.seconds} ثانية`}
        className={`flex items-center gap-3 px-3.5 py-2 rounded-xl border ${
          parts.isUrgent
            ? 'bg-rose-50/70 border-rose-200/90'
            : 'bg-amber-50/70 border-amber-200/90'
        }`}
      >
        <div className="flex items-center gap-1.5 shrink-0">
          <Clock
            className={`w-4 h-4 shrink-0 ${
              parts.isUrgent ? 'text-rose-700' : 'text-[#C86D24]'
            }`}
          />
          <span
            className={`text-[11px] sm:text-xs font-bold whitespace-nowrap ${
              parts.isUrgent ? 'text-rose-800' : 'text-[#9A4E12]'
            }`}
          >
            {parts.isUrgent ? 'تنتهي قريباً:' : 'تنتهي العروض خلال:'}
          </span>
        </div>

        <div className="flex items-center gap-1.5" dir="ltr">
          {units.map((unit, idx) => (
            <div key={unit.label} className="flex items-center gap-1.5">
              <div className="min-w-[38px] sm:min-w-[44px] px-1.5 py-1 rounded-lg bg-white border border-slate-200/90 text-center">
                <div
                  className={`font-mono-nums tabular-nums text-xs sm:text-sm font-extrabold leading-none ${
                    parts.isUrgent ? 'text-rose-700' : 'text-[#13202C]'
                  }`}
                >
                  {unit.value}
                </div>
                <div className="text-[9px] font-semibold text-slate-500 mt-0.5 leading-none">
                  {unit.label}
                </div>
              </div>
              {idx < units.length - 1 && (
                <span
                  aria-hidden="true"
                  className="font-mono-nums font-bold text-slate-400 text-xs"
                >
                  :
                </span>
              )}
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (variant === 'detail') {
    const units =
      parts.days > 0
        ? [
            { value: pad2(parts.days), label: 'يوم' },
            { value: pad2(parts.hours), label: 'ساعة' },
            { value: pad2(parts.minutes), label: 'دقيقة' },
            { value: pad2(parts.seconds), label: 'ثانية' },
          ]
        : [
            { value: pad2(parts.hours), label: 'ساعة' },
            { value: pad2(parts.minutes), label: 'دقيقة' },
            { value: pad2(parts.seconds), label: 'ثانية' },
          ];

    return (
      <div
        role="timer"
        aria-live="off"
        className={`rounded-xl border p-3.5 space-y-2.5 ${
          parts.isUrgent
            ? 'bg-rose-50/75 border-rose-200'
            : 'bg-amber-50/75 border-amber-200'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Clock
              className={`w-4 h-4 shrink-0 ${
                parts.isUrgent ? 'text-rose-700' : 'text-[#C86D24]'
              }`}
            />
            <span
              className={`text-xs font-bold ${
                parts.isUrgent ? 'text-rose-900' : 'text-[#13202C]'
              }`}
            >
              {parts.isUrgent
                ? 'ينتهي هذا العرض قريباً — اغتنم الفرصة'
                : 'عرض محدود — الوقت المتبقي للانتهاء'}
            </span>
          </div>

          {savingsPercent && savingsPercent > 0 ? (
            <span className="text-xs font-extrabold text-[#C86D24] font-mono-nums tabular-nums">
              توفير {savingsPercent}%
            </span>
          ) : null}
        </div>

        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2" dir="ltr">
          {units.map((unit) => (
            <div
              key={unit.label}
              className="py-1.5 px-2 rounded-lg bg-white border border-slate-200/90 text-center"
            >
              <div
                className={`font-mono-nums tabular-nums text-sm sm:text-base font-extrabold leading-tight ${
                  parts.isUrgent ? 'text-rose-700' : 'text-[#13202C]'
                }`}
              >
                {unit.value}
              </div>
              <div className="text-[10px] font-semibold text-slate-500">{unit.label}</div>
            </div>
          ))}
        </div>

        <div className="h-1.5 w-full rounded-full bg-white/90 overflow-hidden border border-slate-200/60">
          <div
            className={`h-full w-full origin-right transition-transform duration-700 ${
              parts.isUrgent ? 'bg-rose-600' : 'bg-[#C86D24]'
            }`}
            style={{ transform: `scaleX(${parts.progress})` }}
          />
        </div>
      </div>
    );
  }

  // variant === 'card' — sleek, crisp offer strip tailored for 3-col mobile & spacious desktop cards
  return (
    <div
      role="timer"
      aria-live="off"
      aria-label={`ينتهي العرض خلال ${parts.days > 0 ? `${parts.days} يوم و` : ''}${timeHMS}`}
      className={`border-y transition-colors ${
        parts.isUrgent
          ? 'bg-rose-50/80 border-rose-200/80'
          : 'bg-amber-50/75 border-amber-200/80'
      }`}
    >
      <div className="px-2 sm:px-3.5 py-1.5 flex items-center justify-between gap-1.5 min-w-0">
        <span
          className={`inline-flex items-center gap-1 text-[9px] sm:text-[11px] font-bold truncate ${
            parts.isUrgent ? 'text-rose-800' : 'text-[#9A4E12]'
          }`}
        >
          <Clock className="w-2.5 h-2.5 sm:w-3.5 sm:h-3.5 shrink-0" />
          <span className="hidden sm:inline whitespace-nowrap">
            {parts.isUrgent ? 'ينتهي قريباً' : 'ينتهي خلال'}
          </span>
          <span className="sm:hidden whitespace-nowrap">متبقي</span>
        </span>

        <span
          dir="ltr"
          className={`font-mono-nums tabular-nums text-[10px] sm:text-xs font-extrabold whitespace-nowrap shrink-0 tracking-tight ${
            parts.isUrgent ? 'text-rose-700' : 'text-[#13202C]'
          }`}
        >
          {parts.days > 0 ? (
            <>
              <span>{parts.days}ي</span>
              <span className="text-slate-400 mx-0.5 sm:mx-1">·</span>
              <span>{timeHMS}</span>
            </>
          ) : (
            timeHMS
          )}
        </span>
      </div>

      {/* Subtle compositor-only time-remaining bar */}
      <div className="h-[3px] w-full bg-white/80 overflow-hidden">
        <div
          className={`h-full w-full origin-right transition-transform duration-700 ${
            parts.isUrgent ? 'bg-rose-600' : 'bg-[#C86D24]'
          }`}
          style={{ transform: `scaleX(${parts.progress})` }}
        />
      </div>
    </div>
  );
});
