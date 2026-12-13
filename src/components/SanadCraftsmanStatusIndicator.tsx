import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Hammer,
  Navigation,
  Receipt,
  UserCheck,
  Wrench,
  XCircle,
} from 'lucide-react';
import {
  CRAFTSMAN_STATUS_META,
  CraftsmanRequest,
  CraftsmanRequestStatus,
} from '../types';

interface SanadCraftsmanStatusIndicatorProps {
  request: CraftsmanRequest;
  viewerRole?: 'customer' | 'craftsman' | 'supervisor';
  compact?: boolean;
}

const CRAFTSMAN_STAGES: Array<{
  key: Exclude<CraftsmanRequestStatus, 'cancelled'>;
  shortLabel: string;
  customerTitle: string;
  craftsmanTitle: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    key: 'pending_review',
    shortLabel: 'استلام الطلب',
    customerTitle: 'تم استلام طلبك وجارٍ مراجعته من الإشراف وتحديد التكلفة',
    craftsmanTitle: 'طلب صيانة جديد بانتظار المراجعة والتوجيه',
    icon: Clock,
  },
  {
    key: 'quoted',
    shortLabel: 'تم التسعير',
    customerTitle: 'تم تحديد التكلفة الإجمالية — بانتظار موافقتك للتأكيد',
    craftsmanTitle: 'تم إرسال التسعيرة للعميل وبانتظار موافقته',
    icon: Receipt,
  },
  {
    key: 'assigned',
    shortLabel: 'تم التكليف',
    customerTitle: 'تم تأكيد الحجز وتكليف الصنايعي بالموعد المحدد',
    craftsmanTitle: 'تم تأكيد الطلب وتكليفك به — اضغط عند التحرك للعميل',
    icon: UserCheck,
  },
  {
    key: 'on_the_way',
    shortLabel: 'في الطريق',
    customerTitle: 'الصنايعي في الطريق إلى عنوانك الآن',
    craftsmanTitle: 'أنت في الطريق إلى موقع العميل الآن',
    icon: Navigation,
  },
  {
    key: 'working',
    shortLabel: 'جاري التنفيذ',
    customerTitle: 'الصنايعي وصل وجارٍ تنفيذ أعمال الصيانة الآن',
    craftsmanTitle: 'أعمال الصيانة جارية الآن — اضغط إنهاء عند التسليم',
    icon: Hammer,
  },
  {
    key: 'completed',
    shortLabel: 'تم الانتهاء',
    customerTitle: 'تم الانتهاء من أعمال الصيانة بنجاح',
    craftsmanTitle: 'تم إنهاء المهمة وتسليم العمل بنجاح',
    icon: CheckCircle2,
  },
];

function toDateObj(ts: unknown): Date | null {
  if (!ts) return null;
  if (typeof ts === 'object' && ts !== null && 'toDate' in ts && typeof (ts as { toDate: () => Date }).toDate === 'function') {
    return (ts as { toDate: () => Date }).toDate();
  }
  if (typeof ts === 'number') return new Date(ts);
  return null;
}

function formatTimeShort(ts: unknown): string {
  const d = toDateObj(ts);
  if (!d) return '';
  try {
    return d.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export const SanadCraftsmanStatusIndicator: React.FC<SanadCraftsmanStatusIndicatorProps> = ({
  request,
  viewerRole = 'customer',
  compact = false,
}) => {
  const [elapsedMin, setElapsedMin] = useState<number>(0);

  useEffect(() => {
    if (request.status !== 'working') {
      setElapsedMin(0);
      return;
    }
    const start = toDateObj(request.workingAt) || toDateObj(request.updatedAt);
    if (!start) return;
    const calc = () => {
      const diff = Math.max(0, Math.floor((Date.now() - start.getTime()) / 60000));
      setElapsedMin(diff);
    };
    calc();
    const timer = window.setInterval(calc, 30000);
    return () => window.clearInterval(timer);
  }, [request.status, request.workingAt, request.updatedAt]);

  const meta = CRAFTSMAN_STATUS_META[request.status] || CRAFTSMAN_STATUS_META.pending_review;
  const activeStepIndex = meta.stepIndex;

  if (request.status === 'cancelled') {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-rose-800">
        <div className="flex items-center gap-2 text-xs font-extrabold">
          <XCircle className="h-4 w-4 shrink-0" />
          <span>{meta.label}</span>
          {request.cancelledAt ? (
            <span className="mr-auto text-[10px] font-semibold opacity-80">
              {formatTimeShort(request.cancelledAt)}
            </span>
          ) : null}
        </div>
        {request.cancellationReason && (
          <p className="mt-1 text-[11px] font-semibold text-rose-700">
            السبب: {request.cancellationReason}
          </p>
        )}
      </div>
    );
  }

  const stageObj = CRAFTSMAN_STAGES[Math.max(0, Math.min(CRAFTSMAN_STAGES.length - 1, activeStepIndex))];
  const headline =
    viewerRole === 'craftsman'
      ? stageObj.craftsmanTitle
      : stageObj.customerTitle;

  const isLivePulse =
    request.status === 'pending_review' ||
    request.status === 'quoted' ||
    request.status === 'assigned' ||
    request.status === 'on_the_way' ||
    request.status === 'working';

  return (
    <div
      className={`rounded-2xl border ${
        request.status === 'completed'
          ? 'border-emerald-200 bg-emerald-50/70'
          : request.status === 'working'
            ? 'border-teal-200 bg-teal-50/70'
            : request.status === 'on_the_way'
              ? 'border-orange-200 bg-orange-50/70'
              : 'border-slate-200 bg-slate-50/80'
      } ${compact ? 'p-3' : 'p-4'}`}
    >
      {/* Live Status Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="relative flex h-2.5 w-2.5 shrink-0">
            {isLivePulse && (
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-500 opacity-75" />
            )}
            <span
              className={`relative inline-flex h-2.5 w-2.5 rounded-full ${
                request.status === 'completed'
                  ? 'bg-emerald-600'
                  : request.status === 'working'
                    ? 'bg-teal-600'
                    : request.status === 'on_the_way'
                      ? 'bg-orange-500'
                      : 'bg-amber-500'
              }`}
            />
          </span>
          <span className="text-xs font-extrabold text-[#13202C]">{headline}</span>
        </div>

        <div className="flex items-center gap-2">
          {request.status === 'working' && (
            <span className="inline-flex items-center gap-1 rounded-lg bg-teal-100 px-2 py-0.5 text-[11px] font-extrabold text-teal-900">
              <Wrench className="h-3 w-3" />
              منذ {elapsedMin} دقيقة
            </span>
          )}
          <span className={`rounded-lg border px-2 py-0.5 text-[10px] font-extrabold ${meta.bgClass} ${meta.textClass}`}>
            {stageObj.shortLabel}
          </span>
        </div>
      </div>

      {/* 6-Stage Visual Stepper */}
      <div className={`grid grid-cols-3 sm:grid-cols-6 gap-1.5 ${compact ? 'mt-2.5' : 'mt-3.5'}`}>
        {CRAFTSMAN_STAGES.map((stage, idx) => {
          const Icon = stage.icon;
          const isDone = activeStepIndex > idx || (request.status === 'completed' && idx === 5);
          const isCurrent = activeStepIndex === idx && request.status !== 'completed';
          const stageTime =
            stage.key === 'pending_review'
              ? formatTimeShort(request.createdAt)
              : stage.key === 'quoted'
                ? formatTimeShort(request.quotedAt)
                : stage.key === 'assigned'
                  ? formatTimeShort(request.assignedAt)
                  : stage.key === 'on_the_way'
                    ? formatTimeShort(request.onTheWayAt)
                    : stage.key === 'working'
                      ? formatTimeShort(request.workingAt)
                      : formatTimeShort(request.completedAt);

          return (
            <div
              key={stage.key}
              className={`flex flex-col items-center rounded-xl border px-1.5 py-2 text-center transition ${
                isDone
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                  : isCurrent
                    ? 'border-amber-400 bg-white text-[#13202C] shadow-xs ring-2 ring-amber-200/70'
                    : 'border-slate-200/80 bg-white/50 text-slate-400'
              }`}
            >
              <Icon
                className={`h-3.5 w-3.5 ${
                  isDone ? 'text-emerald-600' : isCurrent ? 'text-[#C86D24]' : 'text-slate-300'
                }`}
              />
              <span className="mt-1 text-[10px] font-extrabold leading-tight">{stage.shortLabel}</span>
              {!compact && stageTime && (
                <span className="mt-0.5 text-[9px] font-semibold opacity-75">{stageTime}</span>
              )}
            </div>
          );
        })}
      </div>

      {/* Assigned Craftsman Chip */}
      {!compact && request.assignedCraftsmanName && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-[11px]">
          <div className="flex items-center gap-2 font-bold text-[#13202C]">
            <Wrench className="h-3.5 w-3.5 text-[#C86D24]" />
            <span>الصنايعي المكلّف: {request.assignedCraftsmanName}</span>
            {request.assignedCraftsmanTradeLabel && (
              <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                {request.assignedCraftsmanTradeLabel}
              </span>
            )}
          </div>
          {request.assignedCraftsmanPhone && viewerRole !== 'craftsman' && (
            <a
              href={`tel:${request.assignedCraftsmanPhone}`}
              className="font-extrabold text-[#0F766E] hover:underline"
              dir="ltr"
            >
              {request.assignedCraftsmanPhone}
            </a>
          )}
        </div>
      )}
    </div>
  );
};
