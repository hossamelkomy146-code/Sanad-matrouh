import { useEffect, useMemo, useState } from 'react';
import { collection, onSnapshot, orderBy, query } from 'firebase/firestore';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Globe,
  Laptop,
  Loader2,
  LogOut,
  MapPin,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Tablet,
  Trash2,
} from 'lucide-react';
import { db } from '../lib/firebase';
import { USER_LOGIN_METHOD_LABELS, UserLinkedDevice } from '../types';
import {
  getOrCreateCurrentDeviceId,
  removeRevokedLinkedDevice,
  revokeAllOtherLinkedDevices,
  revokeLinkedDevice,
} from '../utils/accountSecurity';

interface LinkedDevicesPanelProps {
  userUid: string | null;
  onOpenActivityLog?: () => void;
  compact?: boolean;
}

function toTimestampMs(val: unknown): number {
  if (!val) return 0;
  if (typeof val === 'number') return val;
  if (typeof val === 'object' && val !== null) {
    const maybe = val as { toMillis?: () => number; seconds?: number };
    if (typeof maybe.toMillis === 'function') return maybe.toMillis();
    if (typeof maybe.seconds === 'number') return maybe.seconds * 1000;
  }
  return 0;
}

function formatDateTimeAr(val: unknown): string {
  const ms = toTimestampMs(val);
  if (!ms) return 'الآن';
  const diffMin = Math.floor((Date.now() - ms) / 60000);
  if (diffMin < 1) return 'نشط الآن';
  if (diffMin < 60) return `منذ ${diffMin} دقيقة`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `منذ ${diffHours} ساعة`;
  return new Date(ms).toLocaleString('ar-EG', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function LinkedDevicesPanel({
  userUid,
  onOpenActivityLog,
  compact = false,
}: LinkedDevicesPanelProps) {
  const [devices, setDevices] = useState<UserLinkedDevice[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyDeviceId, setBusyDeviceId] = useState<string | null>(null);
  const [bulkRevoking, setBulkRevoking] = useState(false);
  const [confirmDeviceId, setConfirmDeviceId] = useState<string | null>(null);
  const [confirmBulk, setConfirmBulk] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  const currentDeviceId = useMemo(() => getOrCreateCurrentDeviceId(), []);

  useEffect(() => {
    if (!userUid) {
      setDevices([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const q = query(
      collection(db, 'users', userUid, 'devices'),
      orderBy('lastActiveAt', 'desc')
    );

    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: UserLinkedDevice[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<UserLinkedDevice, 'id'>),
        }));
        // Sort current device first, then active devices by lastActiveAt, then revoked devices
        list.sort((a, b) => {
          const aCurrent = a.deviceId === currentDeviceId ? 1 : 0;
          const bCurrent = b.deviceId === currentDeviceId ? 1 : 0;
          if (aCurrent !== bCurrent) return bCurrent - aCurrent;
          if (a.revoked !== b.revoked) return a.revoked ? 1 : -1;
          return toTimestampMs(b.lastActiveAt) - toTimestampMs(a.lastActiveAt);
        });
        setDevices(list);
        setLoading(false);
      },
      (err) => {
        console.warn('Failed to listen to linked devices:', err);
        setLoading(false);
      }
    );

    return () => unsub();
  }, [userUid, currentDeviceId]);

  const activeDevices = useMemo(() => devices.filter((d) => !d.revoked), [devices]);
  const otherActiveDevices = useMemo(
    () => activeDevices.filter((d) => d.deviceId !== currentDeviceId),
    [activeDevices, currentDeviceId]
  );

  async function handleRevokeDevice(device: UserLinkedDevice) {
    if (!userUid || busyDeviceId) return;
    setBusyDeviceId(device.deviceId);
    setFeedback(null);
    try {
      await revokeLinkedDevice(userUid, device, currentDeviceId);
      setConfirmDeviceId(null);
      setFeedback({
        type: 'success',
        text: `تم تسجيل الخروج عن بُعد من «${device.deviceName}» بنجاح وسيتم إنهاء جلسته فوراً.`,
      });
    } catch {
      setFeedback({
        type: 'error',
        text: 'تعذر إنهاء جلسة هذا الجهاز حالياً. يرجى المحاولة مرة أخرى.',
      });
    } finally {
      setBusyDeviceId(null);
    }
  }

  async function handleRevokeAllOthers() {
    if (!userUid || bulkRevoking || otherActiveDevices.length === 0) return;
    setBulkRevoking(true);
    setFeedback(null);
    try {
      const count = await revokeAllOtherLinkedDevices(userUid, devices, currentDeviceId);
      setConfirmBulk(false);
      setFeedback({
        type: 'success',
        text: `تم تسجيل الخروج عن بُعد من ${count} أجهزة أخرى بنجاح، وبقي جهازك الحالي فقط متصلاً.`,
      });
    } catch {
      setFeedback({
        type: 'error',
        text: 'تعذر تسجيل الخروج من الأجهزة الأخرى حالياً. يرجى المحاولة مرة أخرى.',
      });
    } finally {
      setBulkRevoking(false);
    }
  }

  async function handleRemoveRevoked(device: UserLinkedDevice) {
    if (!userUid || busyDeviceId) return;
    setBusyDeviceId(device.deviceId);
    setFeedback(null);
    try {
      await removeRevokedLinkedDevice(userUid, device.deviceId);
      setFeedback({
        type: 'success',
        text: `تمت إزالة سجل الجهاز المنتهي «${device.deviceName}» من القائمة.`,
      });
    } catch {
      setFeedback({
        type: 'error',
        text: 'تعذر إزالة سجل الجهاز حالياً.',
      });
    } finally {
      setBusyDeviceId(null);
    }
  }

  if (!userUid) return null;

  return (
    <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
      {/* Header */}
      <div className="px-5 py-4 border-b border-slate-200 bg-[#F8F9FA] flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Laptop className="w-4 h-4 text-[#C86D24] shrink-0" />
            <h2 className="font-display text-base font-extrabold text-[#13202C]">
              الأجهزة المرتبطة بحسابك
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            راجع الأجهزة المسجّل بها دخولك الآن وسجّل الخروج فوراً من أي جهاز غير معروف ·{' '}
            <span className="font-mono-nums font-bold text-[#13202C]">{activeDevices.length}</span>{' '}
            {activeDevices.length === 1 ? 'جهاز نشط' : 'أجهزة نشطة'}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {otherActiveDevices.length > 0 && !confirmBulk && (
            <button
              type="button"
              onClick={() => setConfirmBulk(true)}
              disabled={bulkRevoking}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              <span>تسجيل الخروج من جميع الأجهزة الأخرى ({otherActiveDevices.length})</span>
            </button>
          )}

          {onOpenActivityLog && (
            <button
              type="button"
              onClick={onOpenActivityLog}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-[#13202C] bg-white hover:bg-slate-50 border border-slate-200 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-[#C86D24] shrink-0" />
              <span>فتح سجل النشاط الكامل</span>
            </button>
          )}
        </div>
      </div>

      {/* Inline Bulk Revoke Confirmation */}
      {confirmBulk && otherActiveDevices.length > 0 && (
        <div className="px-5 py-3.5 bg-rose-50/80 border-b border-rose-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs text-rose-900">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-extrabold">تأكيد إنهاء جلسات جميع الأجهزة الأخرى؟</p>
              <p className="text-rose-800/90 mt-0.5">
                سيتم تسجيل الخروج فوراً من{' '}
                <span className="font-mono-nums font-bold">{otherActiveDevices.length}</span> أجهزة
                أخرى، وسيبقى جهازك الحالي فقط قيد التشغيل.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleRevokeAllOthers}
              disabled={bulkRevoking}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-extrabold bg-rose-600 hover:bg-rose-700 text-white rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
            >
              {bulkRevoking ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <LogOut className="w-3.5 h-3.5" />
              )}
              <span>نعم، تسجيل الخروج من الكل</span>
            </button>
            <button
              type="button"
              onClick={() => setConfirmBulk(false)}
              disabled={bulkRevoking}
              className="px-3 py-2 text-xs font-bold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              إلغاء
            </button>
          </div>
        </div>
      )}

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`px-5 py-3 text-xs font-semibold flex items-center gap-2 border-b ${
            feedback.type === 'success'
              ? 'bg-emerald-50 text-emerald-900 border-emerald-200'
              : 'bg-rose-50 text-rose-900 border-rose-200'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : (
            <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Devices List */}
      <div className="divide-y divide-slate-200">
        {loading ? (
          <div className="px-5 py-8 flex items-center justify-center gap-2 text-xs text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin text-[#C86D24]" />
            <span>جاري تحميل الأجهزة المرتبطة...</span>
          </div>
        ) : devices.length === 0 ? (
          <div className="px-5 py-8 text-center text-xs text-slate-500">
            لا توجد أجهزة مسجّلة بعد — سيتم تسجيل جهازك الحالي تلقائياً مع الجلسة النشطة.
          </div>
        ) : (
          (compact ? devices.slice(0, 6) : devices).map((device) => {
            const isCurrent = device.deviceId === currentDeviceId;
            const isBusy = busyDeviceId === device.deviceId;
            const isConfirming = confirmDeviceId === device.deviceId;
            const DeviceIcon =
              device.deviceType === 'mobile'
                ? Smartphone
                : device.deviceType === 'tablet'
                  ? Tablet
                  : Laptop;

            return (
              <div
                key={device.deviceId}
                className={`px-5 py-4 transition-colors ${
                  device.revoked ? 'bg-slate-50/70' : 'bg-white'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                        isCurrent
                          ? 'bg-[#13202C] text-white border-[#13202C]'
                          : device.revoked
                            ? 'bg-slate-100 text-slate-400 border-slate-200'
                            : 'bg-amber-50 text-[#9A4E12] border-amber-200'
                      }`}
                    >
                      <DeviceIcon className="w-5 h-5" />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-display text-sm font-extrabold text-[#13202C] truncate">
                          {device.deviceName}
                        </span>
                        {isCurrent && !device.revoked && (
                          <span className="text-[11px] font-extrabold text-emerald-700">
                            · هذا الجهاز
                          </span>
                        )}
                        {!isCurrent && !device.revoked && !device.trusted && (
                          <span className="text-[11px] font-extrabold text-amber-700">
                            · جهاز جديد
                          </span>
                        )}
                        {device.revoked && (
                          <span className="text-[11px] font-bold text-rose-700">
                            · تم تسجيل الخروج عن بُعد
                          </span>
                        )}
                      </div>

                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span>{device.locationLabel}</span>
                        </span>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1 font-mono-nums">
                          <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span>
                            {device.revoked
                              ? `أُنهيت الجلسة: ${formatDateTimeAr(device.revokedAt)}`
                              : `آخر نشاط: ${formatDateTimeAr(device.lastActiveAt)}`}
                          </span>
                        </span>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1">
                          <Globe className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span>{USER_LOGIN_METHOD_LABELS[device.loginMethod] || 'جلسة مسجّلة'}</span>
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Row Actions */}
                  <div className="flex items-center gap-2 shrink-0">
                    {!isCurrent && !device.revoked && !isConfirming && (
                      <button
                        type="button"
                        onClick={() => setConfirmDeviceId(device.deviceId)}
                        disabled={isBusy}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
                      >
                        <LogOut className="w-3.5 h-3.5 shrink-0" />
                        <span>تسجيل الخروج من الجهاز</span>
                      </button>
                    )}

                    {!isCurrent && !device.revoked && isConfirming && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleRevokeDevice(device)}
                          disabled={isBusy}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-extrabold bg-rose-600 hover:bg-rose-700 text-white rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
                        >
                          {isBusy ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <LogOut className="w-3.5 h-3.5" />
                          )}
                          <span>تأكيد الإخراج</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeviceId(null)}
                          disabled={isBusy}
                          className="px-2.5 py-1.5 text-xs font-semibold text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
                        >
                          تراجع
                        </button>
                      </div>
                    )}

                    {device.revoked && (
                      <button
                        type="button"
                        onClick={() => handleRemoveRevoked(device)}
                        disabled={isBusy}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-slate-500 hover:text-rose-700 bg-white border border-slate-200 hover:border-rose-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
                      >
                        {isBusy ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="w-3.5 h-3.5" />
                        )}
                        <span>إزالة من السجل</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {compact && devices.length > 6 && onOpenActivityLog && (
        <div className="px-5 py-3 bg-[#F8F9FA] border-t border-slate-200 flex items-center justify-between text-xs">
          <span className="text-slate-500">
            يتم عرض أحدث 6 أجهزة من أصل{' '}
            <span className="font-mono-nums font-bold text-[#13202C]">{devices.length}</span>
          </span>
          <button
            type="button"
            onClick={onOpenActivityLog}
            className="font-bold text-[#C86D24] hover:underline cursor-pointer"
          >
            عرض جميع الأجهزة وسجل النشاط
          </button>
        </div>
      )}
    </section>
  );
}
