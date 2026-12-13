import React, { useEffect, useMemo, useState } from 'react';
import {
  Car,
  Check,
  CheckCircle2,
  Clock,
  Flag,
  MapPin,
  Navigation,
  Radio,
  Search,
  XCircle,
} from 'lucide-react';
import { CarIntercityRequest, CarRide } from '../types';
import { haversineDistanceKm, isInsideMatrouhGovernorate } from '../utils/matrouhGeo';

export type TripStatusViewerRole = 'customer' | 'driver' | 'supervisor';

type SanadCarTripStatusIndicatorProps =
  | {
      mode: 'local';
      viewerRole: TripStatusViewerRole;
      ride: CarRide;
      compact?: boolean;
    }
  | {
      mode: 'intercity';
      viewerRole: TripStatusViewerRole;
      intercityTrip: CarIntercityRequest;
      compact?: boolean;
    };

type NormalizedStageKey =
  | 'waiting'
  | 'on_the_way'
  | 'driver_arrived'
  | 'trip_started'
  | 'completed'
  | 'cancelled';

interface MilestoneNode {
  key: Exclude<NormalizedStageKey, 'cancelled'>;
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

const STAGE_ORDER: Record<Exclude<NormalizedStageKey, 'cancelled'>, number> = {
  waiting: 0,
  on_the_way: 1,
  driver_arrived: 2,
  trip_started: 3,
  completed: 4,
};

export function SanadCarTripStatusIndicator(props: SanadCarTripStatusIndicatorProps) {
  const { viewerRole, compact = false } = props;

  // Normalize local vs intercity into a single structured live state
  const normalized = useMemo(() => {
    if (props.mode === 'local') {
      const { ride } = props;
      const stage: NormalizedStageKey =
        ride.status === 'cancelled'
          ? 'cancelled'
          : ride.status === 'completed'
            ? 'completed'
            : ride.status === 'in_progress'
              ? 'trip_started'
              : ride.status === 'driver_arrived'
                ? 'driver_arrived'
                : ride.status === 'accepted'
                  ? 'on_the_way'
                  : 'waiting';

      const milestones: MilestoneNode[] = [
        {
          key: 'waiting',
          labelAr: 'تم الطلب',
          labelEn: 'Requested',
          timestampMs: toMillis(ride.createdAt),
        },
        {
          key: 'on_the_way',
          labelAr: 'في الطريق',
          labelEn: 'On the way',
          timestampMs: toMillis(ride.acceptedAt),
        },
        {
          key: 'driver_arrived',
          labelAr: 'وصل الكابتن',
          labelEn: 'Arrived',
          timestampMs: toMillis(ride.arrivedAt),
        },
        {
          key: 'trip_started',
          labelAr: 'بدأت الرحلة',
          labelEn: 'Trip Started',
          timestampMs: toMillis(ride.startedAt),
        },
        {
          key: 'completed',
          labelAr: 'تم الوصول',
          labelEn: 'Arrived',
          timestampMs: toMillis(ride.completedAt),
        },
      ];

      const hasDriverCoords =
        ride.driverLat !== 0 &&
        ride.driverLng !== 0 &&
        isInsideMatrouhGovernorate(ride.driverLat, ride.driverLng);

      let liveDistanceKm: number | null = null;
      let liveDistanceTarget: 'pickup' | 'dropoff' | null = null;
      if (hasDriverCoords) {
        if (stage === 'on_the_way') {
          liveDistanceKm = haversineDistanceKm(
            { lat: ride.driverLat, lng: ride.driverLng },
            { lat: ride.pickupLat, lng: ride.pickupLng }
          );
          liveDistanceTarget = 'pickup';
        } else if (stage === 'trip_started') {
          liveDistanceKm = haversineDistanceKm(
            { lat: ride.driverLat, lng: ride.driverLng },
            { lat: ride.dropoffLat, lng: ride.dropoffLng }
          );
          liveDistanceTarget = 'dropoff';
        }
      }

      return {
        stage,
        milestones,
        startedAtMs: toMillis(ride.startedAt),
        updatedAtMs: toMillis(ride.updatedAt) || toMillis(ride.createdAt),
        cancellationReason: ride.cancellationReason,
        cancelledByRole: ride.cancelledByRole,
        liveDistanceKm,
        liveDistanceTarget,
        destinationTitle: ride.dropoffLabel,
      };
    }

    const { intercityTrip } = props;
    const stage: NormalizedStageKey =
      intercityTrip.status === 'cancelled'
        ? 'cancelled'
        : intercityTrip.status === 'completed' || intercityTrip.liveTripStage === 'arrived'
          ? 'completed'
          : intercityTrip.liveTripStage === 'in_progress'
            ? 'trip_started'
            : intercityTrip.liveTripStage === 'driver_arrived'
              ? 'driver_arrived'
              : intercityTrip.liveTripStage === 'on_the_way'
                ? 'on_the_way'
                : 'waiting';

    const milestones: MilestoneNode[] = [
      {
        key: 'waiting',
        labelAr: 'حجز مؤكد',
        labelEn: 'Confirmed',
        timestampMs: toMillis(intercityTrip.confirmedAt) || toMillis(intercityTrip.createdAt),
      },
      {
        key: 'on_the_way',
        labelAr: 'في الطريق',
        labelEn: 'On the way',
        timestampMs: toMillis(intercityTrip.onTheWayAt),
      },
      {
        key: 'driver_arrived',
        labelAr: 'وصل الكابتن',
        labelEn: 'Arrived',
        timestampMs: toMillis(intercityTrip.arrivedPickupAt),
      },
      {
        key: 'trip_started',
        labelAr: 'بدأت الرحلة',
        labelEn: 'Trip Started',
        timestampMs: toMillis(intercityTrip.startedAt),
      },
      {
        key: 'completed',
        labelAr: 'تم الوصول',
        labelEn: 'Arrived',
        timestampMs: toMillis(intercityTrip.completedAt),
      },
    ];

    return {
      stage,
      milestones,
      startedAtMs: toMillis(intercityTrip.startedAt),
      updatedAtMs: toMillis(intercityTrip.updatedAt) || toMillis(intercityTrip.createdAt),
      cancellationReason: intercityTrip.cancellationReason,
      cancelledByRole: intercityTrip.cancelledByRole,
      liveDistanceKm: null as number | null,
      liveDistanceTarget: null as 'pickup' | 'dropoff' | null,
      destinationTitle: intercityTrip.destinationGovernorate,
    };
  }, [props]);

  const isLiveActive =
    normalized.stage === 'waiting' ||
    normalized.stage === 'on_the_way' ||
    normalized.stage === 'driver_arrived' ||
    normalized.stage === 'trip_started';

  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    if (!isLiveActive) return;
    const intervalMs = normalized.stage === 'trip_started' ? 1000 : 15000;
    const timer = window.setInterval(() => setNowMs(Date.now()), intervalMs);
    return () => window.clearInterval(timer);
  }, [isLiveActive, normalized.stage]);

  // Role-aware copy and semantic styling (never hue-only; paired with explicit icon & label)
  const copy = useMemo(() => {
    const isIntercity = props.mode === 'intercity';
    switch (normalized.stage) {
      case 'waiting':
        return {
          titleAr: isIntercity
            ? viewerRole === 'driver'
              ? 'الرحلة مؤكدة وجاهزة للانطلاق'
              : 'الحجز مؤكد — بانتظار تحرّك الكابتن'
            : viewerRole === 'driver'
              ? 'طلب مشوار بانتظار القبول'
              : 'جاري البحث عن أقرب كابتن متاح',
          titleEn: isIntercity ? 'Confirmed' : 'Searching',
          subtitle: isIntercity
            ? viewerRole === 'driver'
              ? 'اضغط «في الطريق للعميل» بمجرد تحرّكك لإرسال تحديث مباشر للعميل.'
              : 'سيصلك تحديث مباشر هنا فور تحرّك الكابتن إليك وبدء الرحلة.'
            : 'تم إرسال الطلب للكباتن المعتمدين في مطروح وسيظهر التحديث المباشر فور القبول.',
          surfaceClass: 'bg-amber-50/90 border-amber-200 text-amber-950',
          iconBgClass: 'bg-amber-600 text-white',
          accentTextClass: 'text-amber-800',
          barFillClass: 'bg-amber-500',
          Icon: isIntercity ? Clock : Search,
        };
      case 'on_the_way':
        return {
          titleAr:
            viewerRole === 'driver'
              ? 'في الطريق لموقع العميل'
              : 'الكابتن في الطريق إليك',
          titleEn: 'On the way',
          subtitle:
            viewerRole === 'driver'
              ? 'العميل يرى الآن أنك في الطريق إليه — اضغط «وصلت لموقع العميل» عند الوصول.'
              : 'الكابتن تحرّك الآن ومتجه إلى نقطة الالتقاء الخاصة بك.',
          surfaceClass: 'bg-sky-50/90 border-sky-200 text-sky-950',
          iconBgClass: 'bg-sky-600 text-white',
          accentTextClass: 'text-sky-800',
          barFillClass: 'bg-sky-600',
          Icon: Navigation,
        };
      case 'driver_arrived':
        return {
          titleAr:
            viewerRole === 'driver'
              ? 'وصلت لموقع الالتقاء'
              : 'وصل الكابتن لموقعك',
          titleEn: 'Arrived',
          subtitle:
            viewerRole === 'driver'
              ? 'تم تنبيه العميل بوصولك — اضغط «بدء الرحلة» فور ركوب العميل.'
              : 'الكابتن وصل الآن وبانتظارك عند نقطة الالتقاء.',
          surfaceClass: 'bg-indigo-50/90 border-indigo-200 text-indigo-950',
          iconBgClass: 'bg-indigo-600 text-white',
          accentTextClass: 'text-indigo-800',
          barFillClass: 'bg-indigo-600',
          Icon: MapPin,
        };
      case 'trip_started':
        return {
          titleAr: isIntercity ? 'بدأت الرحلة نحو المحافظة' : 'بدأت الرحلة الآن',
          titleEn: 'Trip Started',
          subtitle:
            viewerRole === 'driver'
              ? `الرحلة جارية نحو ${normalized.destinationTitle} — اضغط «تم الوصول» عند انتهاء المشوار.`
              : `رحلة سعيدة! أنت الآن في الطريق إلى ${normalized.destinationTitle}.`,
          surfaceClass: 'bg-teal-50/90 border-teal-200 text-teal-950',
          iconBgClass: 'bg-teal-600 text-white',
          accentTextClass: 'text-teal-800',
          barFillClass: 'bg-teal-600',
          Icon: Car,
        };
      case 'completed':
        return {
          titleAr: 'تم الوصول بنجاح',
          titleEn: 'Arrived',
          subtitle:
            viewerRole === 'driver'
              ? 'تم إتمام الرحلة وتسجيل الوصول بنجاح.'
              : 'الحمد لله على السلامة! تم الوصول إلى وجهتك بنجاح.',
          surfaceClass: 'bg-emerald-50/90 border-emerald-200 text-emerald-950',
          iconBgClass: 'bg-emerald-600 text-white',
          accentTextClass: 'text-emerald-800',
          barFillClass: 'bg-emerald-600',
          Icon: CheckCircle2,
        };
      case 'cancelled':
      default:
        return {
          titleAr: 'تم إلغاء الرحلة',
          titleEn: 'Cancelled',
          subtitle: normalized.cancellationReason || 'تم إلغاء هذا المشوار.',
          surfaceClass: 'bg-rose-50/90 border-rose-200 text-rose-950',
          iconBgClass: 'bg-rose-600 text-white',
          accentTextClass: 'text-rose-800',
          barFillClass: 'bg-rose-500',
          Icon: XCircle,
        };
    }
  }, [normalized.stage, normalized.cancellationReason, normalized.destinationTitle, props.mode, viewerRole]);

  const currentStepIdx =
    normalized.stage === 'cancelled' ? -1 : STAGE_ORDER[normalized.stage];
  const progressPercent =
    currentStepIdx < 0 ? 0 : Math.round((currentStepIdx / 4) * 100);
  const elapsedLabel =
    normalized.stage === 'trip_started' && normalized.startedAtMs > 0
      ? formatElapsedMmSs(normalized.startedAtMs, nowMs)
      : '';

  const StatusIcon = copy.Icon;

  // Compact variant for Supervisor monitor or trip history cards
  if (compact) {
    return (
      <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 space-y-2">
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
            <span>{formatRelativeSyncAr(normalized.updatedAtMs, nowMs)}</span>
          </div>
        </div>

        {normalized.stage !== 'cancelled' && (
          <div className="grid grid-cols-5 gap-1">
            {normalized.milestones.map((step, idx) => {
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
                    className={`text-[10px] truncate text-center ${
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
      aria-label="تحديث حالة الرحلة المباشر"
      className={`rounded-2xl border p-4 space-y-3.5 transition-colors duration-200 ${copy.surfaceClass}`}
    >
      {/* Top Status Header + Real-Time Sync Metadata */}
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

        {/* Live Firestore Stream Indicator (real onSnapshot status) */}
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
            {formatRelativeSyncAr(normalized.updatedAtMs, nowMs)}
          </div>
        </div>
      </div>

      {/* Real-Time Telemetry Line (unboxed clean metadata with typographic separators) */}
      {(elapsedLabel || normalized.liveDistanceKm !== null || normalized.updatedAtMs > 0) &&
        normalized.stage !== 'cancelled' && (
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-slate-700 pt-1 border-t border-black/5 font-mono-nums tabular-nums">
            {elapsedLabel && (
              <>
                <span className="font-extrabold text-teal-800">
                  مدة الرحلة: {elapsedLabel}
                </span>
                <span className="text-slate-400" aria-hidden="true">
                  ·
                </span>
              </>
            )}
            {normalized.liveDistanceKm !== null && normalized.liveDistanceTarget && (
              <>
                <span className="font-bold text-[#13202C]">
                  {normalized.liveDistanceTarget === 'pickup'
                    ? viewerRole === 'driver'
                      ? `المتبقي لموقع العميل: ~${normalized.liveDistanceKm.toFixed(1)} كم`
                      : `يبعد الكابتن: ~${normalized.liveDistanceKm.toFixed(1)} كم`
                    : `المتبقي للوجهة: ~${normalized.liveDistanceKm.toFixed(1)} كم`}
                </span>
                <span className="text-slate-400" aria-hidden="true">
                  ·
                </span>
              </>
            )}
            <span className="text-slate-600">
              تقدم الرحلة: {progressPercent}%
            </span>
          </div>
        )}

      {/* Visual Connected 5-Stage Live Timeline */}
      {normalized.stage !== 'cancelled' && (
        <div className="pt-1">
          {/* Continuous Progress Rail */}
          <div className="relative h-1.5 rounded-full bg-slate-200/90 overflow-hidden mb-3">
            <div
              className={`h-full rounded-full transition-all duration-300 ${copy.barFillClass}`}
              style={{ width: `${Math.max(8, progressPercent)}%` }}
            />
          </div>

          <ol className="grid grid-cols-5 gap-1.5">
            {normalized.milestones.map((step, idx) => {
              const isCompleted = idx < currentStepIdx || normalized.stage === 'completed';
              const isCurrent = idx === currentStepIdx && normalized.stage !== 'completed';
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
                    className={`text-[10px] sm:text-[11px] leading-tight truncate w-full ${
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
