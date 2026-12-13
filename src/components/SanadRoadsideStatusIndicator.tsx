import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Flag,
  MapPin,
  Radio,
  Receipt,
  Truck,
  Wrench,
  XCircle,
} from 'lucide-react';
import { RoadsideRequest, RoadsideRequestStatus } from '../types';
import { haversineDistanceKm } from '../utils/matrouhGeo';
import { isInsideEgyptBounds } from './SanadRoadsideMap';

export type RoadsideViewerRole = 'customer' | 'provider' | 'supervisor';

interface SanadRoadsideStatusIndicatorProps {
  request: RoadsideRequest;
  viewerRole: RoadsideViewerRole;
  compact?: boolean;
}

type ActiveStageKey = Exclude<RoadsideRequestStatus, 'cancelled'>;

interface RescueMilestone {
  key: ActiveStageKey;
  labelAr: string;
  labelEn: string;
  timestampMs: number;
}

function toMillis(ts: unknown): number {
  if (!ts) return 0;
  if (typeof ts === 'number' && Number.isFinite(ts)) return ts;
  if (typeof ts === 'object' && ts !== null && 'toMillis' in ts) {
    const fn = (ts as { toMillis?: () => number }).toMillis;
    if (typeof fn === 'function') return fn();
  }
  if (typeof ts === 'object' && ts !== null && 'seconds' in ts) {
    const sec = (ts as { seconds?: number }).seconds;
    if (typeof sec === 'number') return sec * 1000;
  }
  return 0;
}

function formatTimeAr(ms: number): string {
  if (!ms || ms <= 0) return '';
  try {
    return new Intl.DateTimeFormat('ar-EG', {
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ms));
  } catch {
    return '';
  }
}

function formatElapsedMmSs(startedMs: number, nowMs: number): string {
  if (!startedMs || startedMs <= 0) return '';
  const diffSec = Math.max(0, Math.floor((nowMs - startedMs) / 1000));
  const hrs = Math.floor(diffSec / 3600);
  const mins = Math.floor((diffSec % 3600) / 60);
  const secs = diffSec % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function formatRelativeSyncAr(updatedMs: number, nowMs: number): string {
  if (!updatedMs || updatedMs <= 0) return 'متصل الآن';
  const diffSec = Math.max(0, Math.floor((nowMs - updatedMs) / 1000));
  if (diffSec < 15) return 'محدّث الآن';
  if (diffSec < 60) return `منذ ${diffSec} ث`;
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `منذ ${mins} د`;
  return `الساعة ${formatTimeAr(updatedMs)}`;
}

const STAGE_ORDER: Record<ActiveStageKey, number> = {
  pending_dispatch: 0,
  quoted: 1,
  dispatched: 2,
  arrived: 3,
  working: 4,
  completed: 5,
};

export function SanadRoadsideStatusIndicator({
  request,
  viewerRole,
  compact = false,
}: SanadRoadsideStatusIndicatorProps) {
  const isLiveActive =
    request.status === 'pending_dispatch' ||
    request.status === 'quoted' ||
    request.status === 'dispatched' ||
    request.status === 'arrived' ||
    request.status === 'working';

  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    if (!isLiveActive) return;
    const intervalMs = request.status === 'working' ? 1000 : 15000;
    const timer = window.setInterval(() => setNowMs(Date.now()), intervalMs);
    return () => window.clearInterval(timer);
  }, [isLiveActive, request.status]);

  const milestones: RescueMilestone[] = useMemo(
    () => [
      {
        key: 'pending_dispatch',
        labelAr: 'تم الإرسال',
        labelEn: 'Sent',
        timestampMs: toMillis(request.createdAt),
      },
      {
        key: 'quoted',
        labelAr: 'التسعير',
        labelEn: 'Quoted',
        timestampMs: toMillis(request.quotedAt),
      },
      {
        key: 'dispatched',
        labelAr: 'في الطريق',
        labelEn: 'On the way',
        timestampMs: toMillis(request.dispatchedAt),
      },
      {
        key: 'arrived',
        labelAr: 'وصل الموقع',
        labelEn: 'Arrived',
        timestampMs: toMillis(request.arrivedAt),
      },
      {
        key: 'working',
        labelAr: 'جاري الإنقاذ',
        labelEn: 'In Progress',
        timestampMs: toMillis(request.workingAt),
      },
      {
        key: 'completed',
        labelAr: 'تم الإنقاذ',
        labelEn: 'Completed',
        timestampMs: toMillis(request.completedAt),
      },
    ],
    [
      request.createdAt,
      request.quotedAt,
      request.dispatchedAt,
      request.arrivedAt,
      request.workingAt,
      request.completedAt,
    ]
  );

  const liveDistanceKm = useMemo(() => {
    if (request.status !== 'dispatched') return null;
    if (
      request.providerLat !== 0 &&
      request.providerLng !== 0 &&
      isInsideEgyptBounds(request.providerLat, request.providerLng) &&
      isInsideEgyptBounds(request.locationLat, request.locationLng)
    ) {
      return haversineDistanceKm(
        { lat: request.providerLat, lng: request.providerLng },
        { lat: request.locationLat, lng: request.locationLng }
      );
    }
    return null;
  }, [
    request.status,
    request.providerLat,
    request.providerLng,
    request.locationLat,
    request.locationLng,
  ]);

  const updatedAtMs = toMillis(request.updatedAt) || toMillis(request.createdAt);
  const workingAtMs = toMillis(request.workingAt);
  const elapsedLabel =
    request.status === 'working' && workingAtMs > 0
      ? formatElapsedMmSs(workingAtMs, nowMs)
      : '';

  const copy = useMemo(() => {
    switch (request.status) {
      case 'pending_dispatch':
        return {
          titleAr:
            viewerRole === 'supervisor'
              ? 'طلب إنقاذ جديد بانتظار التوجيه والتسعير'
              : 'جاري مراجعة طلبك وتحديد أقرب وحدة إنقاذ',
          titleEn: 'Dispatching',
          subtitle:
            viewerRole === 'supervisor'
              ? 'حدّد صافي مستحق صاحب الونش / الفني واختر أقرب وحدة متاحة.'
              : 'وصل بلاغك لغرفة عمليات سند إنقاذ طريق — سيتم الرد بالتسعيرة وتوجيه أقرب وحدة خلال دقائق.',
          surfaceClass: 'bg-amber-50/90 border-amber-200 text-amber-950',
          iconBgClass: 'bg-amber-600 text-white',
          accentTextClass: 'text-amber-800',
          barFillClass: 'bg-amber-500',
          Icon: Clock,
        };
      case 'quoted':
        return {
          titleAr:
            viewerRole === 'customer'
              ? 'وصلت التسعيرة — بانتظار تأكيدك للانطلاق'
              : 'تم إرسال التسعيرة بانتظار تأكيد العميل',
          titleEn: 'Quote Ready',
          subtitle:
            viewerRole === 'customer'
              ? 'راجع السعر الإجمالي وبيانات الوحدة بالأسفل واضغط «تأكيد وانطلاق وحدة الإنقاذ».'
              : 'بمجرد موافقة العميل ستنطلق الوحدة المختارة فوراً إلى موقع العطل.',
          surfaceClass: 'bg-sky-50/90 border-sky-200 text-sky-950',
          iconBgClass: 'bg-sky-600 text-white',
          accentTextClass: 'text-sky-800',
          barFillClass: 'bg-sky-600',
          Icon: Receipt,
        };
      case 'dispatched':
        return {
          titleAr:
            viewerRole === 'provider'
              ? 'في الطريق إلى موقع السيارة المعطلة'
              : 'وحدة الإنقاذ في الطريق إليك الآن',
          titleEn: 'On the way',
          subtitle:
            viewerRole === 'provider'
              ? 'العميل يتابع حالتك مباشرة — اضغط «وصلت للموقع» فور وصولك.'
              : `${request.assignedProviderName || 'وحدة الإنقاذ'} تحركت الآن ومتجهة نحو موقع سيارتك.`,
          surfaceClass: 'bg-orange-50/90 border-orange-200 text-orange-950',
          iconBgClass: 'bg-[#C86D24] text-white',
          accentTextClass: 'text-orange-800',
          barFillClass: 'bg-[#C86D24]',
          Icon: Truck,
        };
      case 'arrived':
        return {
          titleAr:
            viewerRole === 'provider'
              ? 'وصلت إلى موقع العميل'
              : 'وصلت وحدة الإنقاذ إلى موقعك',
          titleEn: 'Arrived',
          subtitle:
            viewerRole === 'provider'
              ? 'تم إشعار العميل بوصولك — اضغط «بدء الإنقاذ / السحب» عند بدء العمل.'
              : 'الونش / الفني وصل إلى موقع سيارتك الآن.',
          surfaceClass: 'bg-indigo-50/90 border-indigo-200 text-indigo-950',
          iconBgClass: 'bg-indigo-600 text-white',
          accentTextClass: 'text-indigo-800',
          barFillClass: 'bg-indigo-600',
          Icon: MapPin,
        };
      case 'working':
        return {
          titleAr:
            viewerRole === 'provider'
              ? 'جاري تنفيذ الإنقاذ / السحب الآن'
              : 'جاري إنقاذ / سحب سيارتك الآن',
          titleEn: 'In Progress',
          subtitle:
            viewerRole === 'provider'
              ? 'اضغط «تم الإنقاذ بنجاح» فور الانتهاء وتسليم السيارة.'
              : 'وحدة الإنقاذ تعمل حالياً على حل العطل أو توصيل سيارتك بأمان.',
          surfaceClass: 'bg-teal-50/90 border-teal-200 text-teal-950',
          iconBgClass: 'bg-teal-600 text-white',
          accentTextClass: 'text-teal-800',
          barFillClass: 'bg-teal-600',
          Icon: Wrench,
        };
      case 'completed':
        return {
          titleAr: 'تم الإنقاذ وإنهاء الطلب بنجاح',
          titleEn: 'Completed',
          subtitle:
            viewerRole === 'provider'
              ? 'تم تسجيل إتمام عملية الإنقاذ بنجاح.'
              : 'الحمد لله على السلامة! يمكنك تقييم خدمة وحدة الإنقاذ بالأسفل.',
          surfaceClass: 'bg-emerald-50/90 border-emerald-200 text-emerald-950',
          iconBgClass: 'bg-emerald-600 text-white',
          accentTextClass: 'text-emerald-800',
          barFillClass: 'bg-emerald-600',
          Icon: CheckCircle2,
        };
      case 'cancelled':
      default:
        return {
          titleAr: 'تم إلغاء طلب الإنقاذ',
          titleEn: 'Cancelled',
          subtitle: request.cancellationReason || 'تم إلغاء هذا الطلب.',
          surfaceClass: 'bg-rose-50/90 border-rose-200 text-rose-950',
          iconBgClass: 'bg-rose-600 text-white',
          accentTextClass: 'text-rose-800',
          barFillClass: 'bg-rose-500',
          Icon: XCircle,
        };
    }
  }, [request.status, request.assignedProviderName, request.cancellationReason, viewerRole]);

  const currentStepIdx =
    request.status === 'cancelled' ? -1 : STAGE_ORDER[request.status];
  const progressPercent =
    currentStepIdx < 0 ? 0 : Math.round((currentStepIdx / 5) * 100);
  const StatusIcon = copy.Icon;

  if (compact) {
    return (
      <div className="rounded-xl border border-slate-200 bg-slate-50/80 px-3 py-2.5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${copy.iconBgClass}`}
            >
              <StatusIcon className="w-3.5 h-3.5" />
            </span>
            <span className="font-extrabold text-[#13202C] truncate">{copy.titleAr}</span>
            <span className="text-[11px] font-semibold text-slate-500 whitespace-nowrap">
              · {copy.titleEn}
            </span>
          </div>
          <div className="flex items-center gap-2 text-[11px] text-slate-500 font-mono-nums tabular-nums">
            {elapsedLabel && (
              <>
                <span className="font-bold text-teal-700">{elapsedLabel}</span>
                <span aria-hidden="true">·</span>
              </>
            )}
            <span>{formatRelativeSyncAr(updatedAtMs, nowMs)}</span>
          </div>
        </div>

        {request.status !== 'cancelled' && (
          <div className="grid grid-cols-6 gap-1">
            {milestones.map((step, idx) => {
              const reached = idx <= currentStepIdx;
              const isCurrent = idx === currentStepIdx;
              return (
                <div key={step.key} className="space-y-1">
                  <div
                    className={`h-1.5 rounded-full transition-all duration-200 ${
                      reached ? copy.barFillClass : 'bg-slate-200'
                    }`}
                  />
                  <div
                    className={`text-[9.5px] truncate text-center ${
                      isCurrent
                        ? 'font-extrabold text-[#13202C]'
                        : reached
                          ? 'font-semibold text-slate-600'
                          : 'text-slate-400'
                    }`}
                  >
                    {step.labelAr}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  return (
    <section
      aria-label="تحديث حالة الإنقاذ المباشر"
      className={`rounded-2xl border p-4 space-y-3.5 transition-colors duration-200 ${copy.surfaceClass}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-xs ${copy.iconBgClass}`}
          >
            <StatusIcon className="w-5 h-5" />
          </div>
          <div className="min-w-0 space-y-0.5">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <h3 className="text-sm sm:text-base font-extrabold text-[#13202C] leading-snug">
                {copy.titleAr}
              </h3>
              <span className={`text-[11px] font-bold ${copy.accentTextClass}`}>
                · {copy.titleEn}
              </span>
            </div>
            <p className="text-xs text-slate-700 leading-relaxed">{copy.subtitle}</p>
          </div>
        </div>

        <div className="shrink-0 text-end space-y-0.5">
          {isLiveActive ? (
            <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-[#13202C]">
              <Radio className="w-3.5 h-3.5 text-emerald-600 animate-pulse" />
              <span>مباشر</span>
            </div>
          ) : (
            <div className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-600">
              <Flag className="w-3.5 h-3.5" />
              <span>مكتمل</span>
            </div>
          )}
          <div className="text-[10px] text-slate-500 font-mono-nums tabular-nums whitespace-nowrap">
            {formatRelativeSyncAr(updatedAtMs, nowMs)}
          </div>
        </div>
      </div>

      {/* Real-Time Telemetry Line */}
      {request.status !== 'cancelled' && (
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-slate-700 pt-1.5 border-t border-black/5 font-mono-nums tabular-nums">
          {elapsedLabel && (
            <>
              <span className="font-extrabold text-teal-800">
                مدة التنفيذ: {elapsedLabel}
              </span>
              <span className="text-slate-400" aria-hidden="true">
                ·
              </span>
            </>
          )}
          {liveDistanceKm !== null && (
            <>
              <span className="font-bold text-[#13202C]">
                {viewerRole === 'provider'
                  ? `المتبقي لموقع العطل: ~${liveDistanceKm.toFixed(1)} كم`
                  : `تبعد وحدة الإنقاذ: ~${liveDistanceKm.toFixed(1)} كم`}
              </span>
              <span className="text-slate-400" aria-hidden="true">
                ·
              </span>
            </>
          )}
          <span className="text-slate-600">
            تقدم الإنقاذ: {progressPercent}%
          </span>
        </div>
      )}

      {/* 6-Stage Connected Timeline */}
      {request.status !== 'cancelled' && (
        <div className="pt-1">
          <div className="relative h-1.5 rounded-full bg-slate-200/90 overflow-hidden mb-3">
            <div
              className={`h-full rounded-full transition-all duration-300 ${copy.barFillClass}`}
              style={{ width: `${Math.max(8, progressPercent)}%` }}
            />
          </div>

          <ol className="grid grid-cols-6 gap-1">
            {milestones.map((step, idx) => {
              const isCompleted = idx < currentStepIdx || request.status === 'completed';
              const isCurrent = idx === currentStepIdx && request.status !== 'completed';
              const timeStr = formatTimeAr(step.timestampMs);

              return (
                <li
                  key={step.key}
                  aria-current={isCurrent ? 'step' : undefined}
                  className="flex flex-col items-center text-center gap-1 min-w-0"
                >
                  <div
                    className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-extrabold transition-all duration-200 ${
                      isCompleted
                        ? 'bg-emerald-600 text-white'
                        : isCurrent
                          ? `${copy.iconBgClass} ring-4 ring-black/10 scale-105`
                          : 'bg-white border border-slate-300 text-slate-400'
                    }`}
                  >
                    {isCompleted ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : (
                      <span className="font-mono-nums">{idx + 1}</span>
                    )}
                  </div>
                  <div
                    className={`text-[9.5px] sm:text-[10.5px] leading-tight truncate w-full ${
                      isCurrent
                        ? 'font-extrabold text-[#13202C]'
                        : isCompleted
                          ? 'font-bold text-slate-700'
                          : 'font-medium text-slate-400'
                    }`}
                  >
                    {step.labelAr}
                  </div>
                  <div className="text-[9px] text-slate-500 font-mono-nums tabular-nums h-3.5 truncate w-full">
                    {timeStr || (isCurrent ? 'الآن' : '—')}
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      )}
    </section>
  );
}
