import { useEffect, useMemo, useState } from 'react';
import { collection, limit, onSnapshot, orderBy, query } from 'firebase/firestore';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  CheckCircle2,
  CreditCard,
  Download,
  KeyRound,
  Laptop,
  Loader2,
  LogIn,
  Mail,
  MapPin,
  Search,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  XCircle,
} from 'lucide-react';
import { db } from '../lib/firebase';
import {
  EmployeeVerification,
  isHonoraryOwnerEmail,
  Order,
  USER_ACTIVITY_CATEGORY_META,
  UserActivityCategory,
  UserActivityLog,
  UserLinkedDevice,
  UserProfile,
} from '../types';
import { formatEGP } from '../utils/pricing';
import {
  acknowledgeSecurityAlertLog,
  buildSecurityAlertMailtoHref,
  getSecurityAlertPreferences,
  markSecurityAlertEmailStatus,
  saveSecurityAlertPreferences,
  SecurityAlertPreferences,
} from '../utils/accountSecurity';
import {
  getNotificationPermissionState,
  requestMobileNotificationPermission,
} from '../utils/mobileNotifications';
import { LinkedDevicesPanel } from './LinkedDevicesPanel';

interface AccountActivityLogViewProps {
  userUid: string | null;
  userEmail: string | null;
  userProfile: UserProfile | null;
  employeeVerification: EmployeeVerification | null;
  customerOrders: Order[];
  isSupervisor: boolean;
  isSiteOwner: boolean;
  onBackToAccount: () => void;
  onGoToAuth: () => void;
}

type ActivityTab = 'all' | 'login' | 'payment' | 'permission' | 'devices';

interface UnifiedActivityRow {
  id: string;
  source: 'firestore_log' | 'order_payment' | 'verification_snapshot';
  category: UserActivityCategory;
  title: string;
  details: string;
  status: 'success' | 'warning' | 'failed';
  deviceName: string;
  locationLabel: string;
  timestampMs: number;
  amountEgp?: number;
  orderNumber?: string;
  paymentMethodLabel?: string;
  isUnrecognizedAlert?: boolean;
  alertAcknowledged?: boolean;
  emailAlertStatus?: 'none' | 'prepared' | 'sent';
  rawActionType?: string;
}

function toMs(val: unknown): number {
  if (!val) return 0;
  if (typeof val === 'number') return val;
  if (typeof val === 'object' && val !== null) {
    const maybe = val as { toMillis?: () => number; seconds?: number };
    if (typeof maybe.toMillis === 'function') return maybe.toMillis();
    if (typeof maybe.seconds === 'number') return maybe.seconds * 1000;
  }
  return 0;
}

function formatTimestampAr(ms: number): string {
  if (!ms) return 'الآن';
  return new Date(ms).toLocaleString('ar-EG', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function paymentMethodAr(method?: string): string {
  if (method === 'cod') return 'الدفع عند الاستلام';
  if (method === 'salary') return 'خصم عند المرتب';
  if (method === 'installment3') return 'تقسيط 3 شهور';
  return '';
}

export function AccountActivityLogView({
  userUid,
  userEmail,
  userProfile,
  employeeVerification,
  customerOrders,
  isSupervisor,
  isSiteOwner,
  onBackToAccount,
  onGoToAuth,
}: AccountActivityLogViewProps) {
  const [logs, setLogs] = useState<UserActivityLog[]>([]);
  const [devices, setDevices] = useState<UserLinkedDevice[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(true);
  const [activeTab, setActiveTab] = useState<ActivityTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [ackBusyId, setAckBusyId] = useState<string | null>(null);
  const [pushPerm, setPushPerm] = useState(() => getNotificationPermissionState());
  const [pushStatusMsg, setPushStatusMsg] = useState<string | null>(null);
  const [alertPrefs, setAlertPrefs] = useState<SecurityAlertPreferences>(() =>
    getSecurityAlertPreferences(userUid, userProfile?.email || userEmail)
  );
  const [prefsSavedMsg, setPrefsSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    setAlertPrefs(getSecurityAlertPreferences(userUid, userProfile?.email || userEmail));
  }, [userUid, userProfile?.email, userEmail]);

  useEffect(() => {
    if (!userUid) {
      setLogs([]);
      setDevices([]);
      setLoadingLogs(false);
      return;
    }

    setLoadingLogs(true);
    const logsQuery = query(
      collection(db, 'users', userUid, 'activityLogs'),
      orderBy('createdAt', 'desc'),
      limit(120)
    );
    const unsubLogs = onSnapshot(
      logsQuery,
      (snap) => {
        setLogs(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<UserActivityLog, 'id'>),
          }))
        );
        setLoadingLogs(false);
      },
      (err) => {
        console.warn('Activity logs listener error:', err);
        setLoadingLogs(false);
      }
    );

    const devicesQuery = query(
      collection(db, 'users', userUid, 'devices'),
      orderBy('lastActiveAt', 'desc')
    );
    const unsubDevices = onSnapshot(
      devicesQuery,
      (snap) => {
        setDevices(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<UserLinkedDevice, 'id'>),
          }))
        );
      },
      () => {
        // Ignore silent listener errors
      }
    );

    return () => {
      unsubLogs();
      unsubDevices();
    };
  }, [userUid]);

  // Merge Firestore activity logs with historical customerOrders payment entries (avoiding duplicates by orderNumber)
  const unifiedRows = useMemo<UnifiedActivityRow[]>(() => {
    const loggedOrderNumbers = new Set<string>();
    const rows: UnifiedActivityRow[] = logs.map((log) => {
      if (log.orderNumber) loggedOrderNumbers.add(log.orderNumber);
      return {
        id: log.id,
        source: 'firestore_log',
        category: log.category,
        title: log.title,
        details: log.details,
        status: log.status,
        deviceName: log.deviceName || 'جهاز غير محدد',
        locationLabel: log.locationLabel || 'غير محدد',
        timestampMs: toMs(log.createdAt) || Date.now(),
        amountEgp: log.amountEgp,
        orderNumber: log.orderNumber,
        paymentMethodLabel: paymentMethodAr(log.paymentMethod),
        isUnrecognizedAlert: log.isUnrecognizedAlert,
        alertAcknowledged: log.alertAcknowledged,
        emailAlertStatus: log.emailAlertStatus,
        rawActionType: log.actionType,
      };
    });

    for (const order of customerOrders.slice(0, 40)) {
      if (loggedOrderNumbers.has(order.orderNumber)) continue;
      const isCancelled = order.status === 'cancelled';
      rows.push({
        id: `ord_hist_${order.id}`,
        source: 'order_payment',
        category: 'payment',
        title: isCancelled
          ? `عملية دفع ملغاة — طلب #${order.orderNumber}`
          : `عملية دفع وطلب مؤكد — #${order.orderNumber}`,
        details: `${paymentMethodAr(order.paymentMethod)} · ${order.totalUnits} صنف · الإجمالي ${formatEGP(order.finalTotal)}`,
        status: isCancelled ? 'failed' : 'success',
        deviceName: 'سجل الطلبات المعتمد',
        locationLabel: order.detailedAddress || 'متجر سند',
        timestampMs: toMs(order.createdAt),
        amountEgp: order.finalTotal,
        orderNumber: order.orderNumber,
        paymentMethodLabel: paymentMethodAr(order.paymentMethod),
      });
    }

    if (employeeVerification && employeeVerification.status) {
      const verMs = toMs(employeeVerification.updatedAt) || toMs(employeeVerification.createdAt);
      const statusTitle =
        employeeVerification.status === 'verified'
          ? 'توثيق حساب الموظف وتفعيل صلاحيات التقسيط والراتب'
          : employeeVerification.status === 'rejected'
            ? 'مراجعة توثيق الموظف — مطلوب تحديث المستندات'
            : employeeVerification.status === 'suspended'
              ? 'تعليق مؤقت لصلاحيات التوثيق قيد المراجعة'
              : 'تقديم طلب توثيق صلاحيات الموظف';
      rows.push({
        id: `ver_snap_${employeeVerification.id}`,
        source: 'verification_snapshot',
        category: 'permission',
        title: statusTitle,
        details: `الشركة: ${employeeVerification.companyName || '—'} · كود الموظف: ${employeeVerification.employeeCode || '—'}`,
        status:
          employeeVerification.status === 'verified'
            ? 'success'
            : employeeVerification.status === 'pending'
              ? 'warning'
              : 'failed',
        deviceName: 'نظام صلاحيات سند',
        locationLabel: 'توثيق الحساب',
        timestampMs: verMs,
      });
    }

    rows.sort((a, b) => b.timestampMs - a.timestampMs);
    return rows;
  }, [logs, customerOrders, employeeVerification]);

  const unacknowledgedAlerts = useMemo(
    () =>
      logs.filter((l) => l.isUnrecognizedAlert && !l.alertAcknowledged),
    [logs]
  );

  const stats = useMemo(() => {
    const loginCount = unifiedRows.filter((r) => r.category === 'login').length;
    const paymentCount = unifiedRows.filter((r) => r.category === 'payment').length;
    const permSecCount = unifiedRows.filter(
      (r) => r.category === 'permission' || r.category === 'security'
    ).length;
    const activeDevicesCount = devices.filter((d) => !d.revoked).length;
    return { loginCount, paymentCount, permSecCount, activeDevicesCount };
  }, [unifiedRows, devices]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return unifiedRows.filter((row) => {
      if (activeTab === 'login' && row.category !== 'login') return false;
      if (activeTab === 'payment' && row.category !== 'payment') return false;
      if (
        activeTab === 'permission' &&
        row.category !== 'permission' &&
        row.category !== 'security'
      ) {
        return false;
      }
      if (!q) return true;
      return (
        row.title.toLowerCase().includes(q) ||
        row.details.toLowerCase().includes(q) ||
        row.deviceName.toLowerCase().includes(q) ||
        row.locationLabel.toLowerCase().includes(q) ||
        (row.orderNumber || '').toLowerCase().includes(q)
      );
    });
  }, [unifiedRows, activeTab, searchQuery]);

  async function handleAcknowledgeAlert(log: UserActivityLog) {
    if (!userUid || ackBusyId) return;
    setAckBusyId(log.id);
    try {
      await acknowledgeSecurityAlertLog(userUid, log.id);
    } finally {
      setAckBusyId(null);
    }
  }

  async function handleSendEmailAlertCopy(log: UserActivityLog) {
    const recipient = (alertPrefs.alertEmail || userProfile?.email || userEmail || '').trim();
    if (!recipient) return;
    const href = buildSecurityAlertMailtoHref({
      recipientEmail: recipient,
      deviceName: log.deviceName || 'جهاز جديد',
      locationLabel: log.locationLabel || 'موقع جديد',
      detectedAtLabel: formatTimestampAr(toMs(log.createdAt) || Date.now()),
      isNewDevice: log.actionType === 'new_device_login',
      isNewLocation: log.actionType === 'new_location_login',
    });
    window.location.href = href;
    if (userUid) {
      await markSecurityAlertEmailStatus(userUid, log.id, 'sent');
    }
  }

  function updatePref<K extends keyof SecurityAlertPreferences>(
    key: K,
    value: SecurityAlertPreferences[K]
  ) {
    const next = { ...alertPrefs, [key]: value };
    setAlertPrefs(next);
    saveSecurityAlertPreferences(userUid, next);
    setPrefsSavedMsg('تم حفظ تفضيلات تنبيهات الأمان.');
    window.setTimeout(() => setPrefsSavedMsg(null), 2600);
  }

  async function handleEnablePushAlerts() {
    const res = await requestMobileNotificationPermission();
    setPushPerm(res.permission);
    setPushStatusMsg(res.statusText);
    if (res.granted) {
      updatePref('pushEnabled', true);
    }
  }

  function handleExportCsv() {
    const headers = ['التاريخ والوقت', 'التصنيف', 'الحدث', 'التفاصيل', 'الجهاز', 'الموقع', 'الحالة'];
    const escapeCell = (s: string) => {
      const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
      return `"${safe.replace(/"/g, '""')}"`;
    };
    const lines = [
      headers.map(escapeCell).join(','),
      ...filteredRows.map((r) =>
        [
          formatTimestampAr(r.timestampMs),
          USER_ACTIVITY_CATEGORY_META[r.category]?.labelAr || r.category,
          r.title,
          r.details,
          r.deviceName,
          r.locationLabel,
          r.status === 'success' ? 'ناجح' : r.status === 'warning' ? 'تنبيه' : 'فشل / ملغى',
        ]
          .map(escapeCell)
          .join(',')
      ),
    ];
    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sanad-activity-log-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  if (!userUid) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-10">
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center mx-auto">
            <ShieldCheck className="w-6 h-6 text-[#C86D24]" />
          </div>
          <h1 className="font-display text-xl font-extrabold text-[#13202C]">
            سجل النشاط والأجهزة المرتبطة
          </h1>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            سجّل الدخول إلى حسابك لمراجعة عمليات تسجيل الدخول الأخيرة، محاولات الدفع، تغييرات
            الصلاحيات، والتحكم في الأجهزة المرتبطة بحسابك.
          </p>
          <button
            type="button"
            onClick={onGoToAuth}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#13202C] hover:bg-[#C86D24] text-white text-sm font-bold rounded-xl transition-colors cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            <span>تسجيل الدخول لحسابي</span>
          </button>
        </div>
      </div>
    );
  }

  const roleSummaryLabel = isSiteOwner
    ? 'صاحب الموقع (صلاحية كاملة)'
    : isHonoraryOwnerEmail(userEmail)
      ? 'صاحب الموقع'
      : isSupervisor
        ? 'مشرف معتمد في المنصة'
        : employeeVerification?.status === 'verified'
          ? 'موظف موثّق (دفع كاش + مرتب + تقسيط)'
          : 'عميل مسجّل (دفع عند الاستلام)';

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* Top Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <button
            type="button"
            onClick={onBackToAccount}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-[#C86D24] mb-2 cursor-pointer"
          >
            <ArrowRight className="w-3.5 h-3.5" />
            <span>العودة إلى صفحة حسابي</span>
          </button>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#13202C] tracking-tight">
            سجل النشاط وأمان الحساب
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            شفافية كاملة لعمليات تسجيل الدخول، محاولات الدفع، تغييرات الصلاحيات، والأجهزة المرتبطة
            بحسابك · <span className="font-semibold text-[#13202C]">{roleSummaryLabel}</span>
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          disabled={filteredRows.length === 0}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold text-[#13202C] bg-white hover:bg-slate-50 border border-slate-200 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
        >
          <Download className="w-4 h-4 text-[#C86D24]" />
          <span>تصدير السجل (CSV)</span>
        </button>
      </div>

      {/* Unrecognized Login Security Alerts Banner */}
      {unacknowledgedAlerts.length > 0 && (
        <section className="bg-amber-50 border border-amber-300 rounded-2xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-amber-200 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-amber-950">
              <ShieldAlert className="w-5 h-5 text-amber-700 shrink-0" />
              <h2 className="font-display text-sm font-extrabold">
                تنبيهات أمان بانتظار مراجعتك ({unacknowledgedAlerts.length})
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('devices')}
              className="text-xs font-extrabold text-amber-900 hover:underline whitespace-nowrap cursor-pointer"
            >
              إدارة الأجهزة المرتبطة
            </button>
          </div>
          <div className="divide-y divide-amber-200/80">
            {unacknowledgedAlerts.slice(0, 4).map((alert) => (
              <div
                key={alert.id}
                className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-xs sm:text-sm font-extrabold text-amber-950">{alert.title}</p>
                  <p className="text-xs text-amber-900/90 mt-0.5">
                    {alert.deviceName} · {alert.locationLabel} ·{' '}
                    <span className="font-mono-nums">
                      {formatTimestampAr(toMs(alert.createdAt))}
                    </span>
                  </p>
                </div>
                <div className="flex items-center gap-2 flex-wrap shrink-0">
                  <button
                    type="button"
                    onClick={() => handleAcknowledgeAlert(alert)}
                    disabled={ackBusyId === alert.id}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
                  >
                    {ackBusyId === alert.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    )}
                    <span>هذا أنا (تأكيد)</span>
                  </button>
                  {(alertPrefs.alertEmail || userProfile?.email || userEmail) && (
                    <button
                      type="button"
                      onClick={() => handleSendEmailAlertCopy(alert)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-white hover:bg-amber-100 text-amber-950 border border-amber-300 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <Mail className="w-3.5 h-3.5" />
                      <span>إرسال نسخة للبريد</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setActiveTab('devices')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Laptop className="w-3.5 h-3.5" />
                    <span>إخراج الجهاز</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="text-xs font-semibold text-slate-500 flex items-center gap-1.5">
            <LogIn className="w-3.5 h-3.5 text-[#C86D24]" />
            <span>تسجيلات الدخول</span>
          </div>
          <div className="mt-2 font-mono-nums text-2xl font-extrabold text-[#13202C]">
            {stats.loginCount}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="text-xs font-semibold text-slate-500 flex items-center gap-1.5">
            <CreditCard className="w-3.5 h-3.5 text-emerald-600" />
            <span>محاولات الدفع</span>
          </div>
          <div className="mt-2 font-mono-nums text-2xl font-extrabold text-[#13202C]">
            {stats.paymentCount}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="text-xs font-semibold text-slate-500 flex items-center gap-1.5">
            <KeyRound className="w-3.5 h-3.5 text-sky-600" />
            <span>الصلاحيات والأمان</span>
          </div>
          <div className="mt-2 font-mono-nums text-2xl font-extrabold text-[#13202C]">
            {stats.permSecCount}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="text-xs font-semibold text-slate-500 flex items-center gap-1.5">
            <Smartphone className="w-3.5 h-3.5 text-[#13202C]" />
            <span>الأجهزة النشطة</span>
          </div>
          <div className="mt-2 font-mono-nums text-2xl font-extrabold text-[#13202C]">
            {stats.activeDevicesCount}
          </div>
        </div>
      </div>

      {/* Real-Time Unrecognized Login Notification Channel Settings */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-sm sm:text-base font-extrabold text-[#13202C] flex items-center gap-2">
              <Bell className="w-4 h-4 text-[#C86D24]" />
              <span>تنبيهات تسجيل الدخول من جهاز أو موقع جغرافي جديد</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              يتم رصد أي جهاز غير معروف أو منطقة جغرافية جديدة تلقائياً وإرسال إشعار لحظي عبر القنوات
              المفعّلة أدناه.
            </p>
          </div>
          {prefsSavedMsg && (
            <span className="text-xs font-bold text-emerald-700">{prefsSavedMsg}</span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {/* In-App Alert Toggle */}
          <label className="flex items-start justify-between gap-3 p-3.5 rounded-xl border border-slate-200 bg-[#F8F9FA]/70 cursor-pointer">
            <div className="min-w-0">
              <div className="text-xs font-extrabold text-[#13202C]">إشعار لحظي داخل التطبيق</div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                تنبيه فوري مع صوت تحذير وخيار إخراج الجهاز فوراً
              </div>
            </div>
            <input
              type="checkbox"
              checked={alertPrefs.inAppEnabled}
              onChange={(e) => updatePref('inAppEnabled', e.target.checked)}
              className="mt-0.5 w-4 h-4 accent-[#C86D24] cursor-pointer shrink-0"
            />
          </label>

          {/* OS / PWA Push Alert Toggle */}
          <div className="flex items-start justify-between gap-3 p-3.5 rounded-xl border border-slate-200 bg-[#F8F9FA]/70">
            <div className="min-w-0">
              <div className="text-xs font-extrabold text-[#13202C]">إشعارات الهاتف والمتصفح</div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                {pushPerm === 'granted'
                  ? 'مفعّلة — يصلك التنبيه على شاشة الهاتف مباشرة'
                  : 'فعّل إذن الإشعارات لتنبيهك خارج التطبيق'}
              </div>
              {pushPerm !== 'granted' && (
                <button
                  type="button"
                  onClick={handleEnablePushAlerts}
                  className="mt-1.5 text-[11px] font-extrabold text-[#C86D24] hover:underline cursor-pointer"
                >
                  تفعيل إشعارات الجهاز الآن
                </button>
              )}
            </div>
            <input
              type="checkbox"
              checked={alertPrefs.pushEnabled}
              onChange={(e) => updatePref('pushEnabled', e.target.checked)}
              className="mt-0.5 w-4 h-4 accent-[#C86D24] cursor-pointer shrink-0"
            />
          </div>

          {/* Email Alert Preference */}
          <div className="flex flex-col gap-2 p-3.5 rounded-xl border border-slate-200 bg-[#F8F9FA]/70">
            <label className="flex items-start justify-between gap-3 cursor-pointer">
              <div className="min-w-0">
                <div className="text-xs font-extrabold text-[#13202C]">تنبيه عبر البريد الإلكتروني</div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  تجهيز إشعار أمان فوري لإرساله لبريدك المسجّل عند دخول غير معروف
                </div>
              </div>
              <input
                type="checkbox"
                checked={alertPrefs.emailEnabled}
                onChange={(e) => updatePref('emailEnabled', e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-[#C86D24] cursor-pointer shrink-0"
              />
            </label>
            {alertPrefs.emailEnabled && (
              <input
                type="email"
                dir="ltr"
                value={alertPrefs.alertEmail}
                onChange={(e) => updatePref('alertEmail', e.target.value)}
                placeholder="name@example.com"
                className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-[#13202C] focus:outline-none focus:border-[#C86D24]"
              />
            )}
          </div>
        </div>

        {pushStatusMsg && (
          <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2">
            {pushStatusMsg}
          </p>
        )}
      </section>

      {/* Segmented Navigation Tabs + Search */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {(
            [
              { id: 'all', label: 'كل الأنشطة' },
              { id: 'login', label: 'تسجيلات الدخول' },
              { id: 'payment', label: 'محاولات الدفع' },
              { id: 'permission', label: 'الصلاحيات والأمان' },
              { id: 'devices', label: `الأجهزة المرتبطة (${stats.activeDevicesCount})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-3.5 py-2 text-xs font-bold rounded-xl border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-[#13202C] text-white border-[#13202C]'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-[#C86D24] hover:text-[#13202C]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {activeTab !== 'devices' && (
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث بالجهاز أو الموقع أو رقم الطلب..."
              className="w-full pr-9 pl-3 py-2 text-xs bg-white border border-slate-200 rounded-xl text-[#13202C] focus:outline-none focus:border-[#C86D24]"
            />
          </div>
        )}
      </div>

      {/* Main Content Area: Either Linked Devices Panel or Activity Timeline */}
      {activeTab === 'devices' ? (
        <LinkedDevicesPanel userUid={userUid} />
      ) : (
        <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 bg-[#F8F9FA] flex items-center justify-between gap-2 text-xs text-slate-500">
            <span className="font-bold text-[#13202C]">الجدول الزمني للنشاط</span>
            <span className="font-mono-nums">
              {filteredRows.length} {filteredRows.length === 1 ? 'سجل' : 'سجلات'}
            </span>
          </div>

          {loadingLogs ? (
            <div className="px-5 py-12 flex items-center justify-center gap-2 text-xs text-slate-500">
              <Loader2 className="w-4 h-4 animate-spin text-[#C86D24]" />
              <span>جاري تحميل سجل النشاط...</span>
            </div>
          ) : filteredRows.length === 0 ? (
            <div className="px-5 py-12 text-center space-y-2">
              <ShieldCheck className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="text-sm font-bold text-[#13202C]">لا توجد سجلات مطابقة لهذا الفلتر</p>
              <p className="text-xs text-slate-500">
                سيتم تسجيل عمليات الدخول ومحاولات الدفع وتغييرات الأمان تلقائياً فور حدوثها.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {filteredRows.map((row) => {
                const CategoryIcon =
                  row.category === 'login'
                    ? LogIn
                    : row.category === 'payment'
                      ? CreditCard
                      : row.category === 'permission'
                        ? KeyRound
                        : ShieldCheck;

                const statusText =
                  row.status === 'success'
                    ? 'مؤكد'
                    : row.status === 'warning'
                      ? 'تنبيه أمان'
                      : 'فشل / محظور';

                const statusTextClass =
                  row.status === 'success'
                    ? 'text-emerald-700'
                    : row.status === 'warning'
                      ? 'text-amber-700'
                      : 'text-rose-700';

                const StatusIcon =
                  row.status === 'success'
                    ? CheckCircle2
                    : row.status === 'warning'
                      ? AlertTriangle
                      : XCircle;

                return (
                  <div
                    key={row.id}
                    className={`px-5 py-4 transition-colors ${
                      row.isUnrecognizedAlert && !row.alertAcknowledged
                        ? 'bg-amber-50/50'
                        : 'hover:bg-slate-50/60'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        <div
                          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                            row.status === 'failed'
                              ? 'bg-rose-50 text-rose-600 border-rose-200'
                              : row.status === 'warning'
                                ? 'bg-amber-50 text-amber-700 border-amber-200'
                                : 'bg-slate-50 text-[#13202C] border-slate-200'
                          }`}
                        >
                          <CategoryIcon className="w-4 h-4" />
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                            <h3 className="font-display text-sm font-extrabold text-[#13202C]">
                              {row.title}
                            </h3>
                            <span
                              className={`inline-flex items-center gap-1 text-[11px] font-bold ${statusTextClass}`}
                            >
                              <StatusIcon className="w-3.5 h-3.5 shrink-0" />
                              <span>{statusText}</span>
                            </span>
                            {typeof row.amountEgp === 'number' && row.amountEgp > 0 && (
                              <span className="font-mono-nums text-xs font-extrabold text-[#13202C]">
                                · {formatEGP(row.amountEgp)}
                              </span>
                            )}
                          </div>

                          {row.details && (
                            <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                              {row.details}
                            </p>
                          )}

                          <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-slate-500">
                            <span>{USER_ACTIVITY_CATEGORY_META[row.category]?.labelAr}</span>
                            <span>·</span>
                            <span>{row.deviceName}</span>
                            <span>·</span>
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                              <span>{row.locationLabel}</span>
                            </span>
                            {row.paymentMethodLabel && (
                              <>
                                <span>·</span>
                                <span>{row.paymentMethodLabel}</span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="text-[11px] font-mono-nums text-slate-500 whitespace-nowrap shrink-0">
                        {formatTimestampAr(row.timestampMs)}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
