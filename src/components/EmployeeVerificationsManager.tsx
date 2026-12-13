import { useMemo, useRef, useState } from 'react';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import {
  AlertTriangle,
  BadgeCheck,
  Building2,
  CheckCircle2,
  Clock,
  Columns2,
  CreditCard,
  Hash,
  Phone,
  ScanFace,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Users,
  Wallet,
  X,
  XCircle,
  ZoomIn,
} from 'lucide-react';
import { db } from '../lib/firebase';
import {
  DEFAULT_MONTHLY_CREDIT_LIMIT_EGP,
  EMPLOYEE_VERIFICATION_META,
  EmployeeVerification,
  EmployeeVerificationStatus,
} from '../types';
import { formatEGP } from '../utils/pricing';

interface EmployeeVerificationsManagerProps {
  reviewerUid: string;
  isSiteOwner: boolean;
  verifications: EmployeeVerification[];
  ownerEscalatedOnly?: boolean;
}

const QUICK_REJECTION_REASONS = [
  'الصورة الحيّة للوجه غير واضحة أو بإضاءة ضعيفة — يرجى إعادة التصوير',
  'صورة وجه أو ظهر البطاقة الشخصية غير واضحة — يرجى إعادة التصوير بوضوح',
  'الاسم الرباعي أو الرقم القومي غير مطابق للبطاقة الشخصية',
  'تاريخ صلاحية البطاقة منتهٍ أو بيانات الظهر غير مقروءة',
];

const QUICK_ESCALATION_REASONS = [
  'اشتباه في عدم تطابق ملامح الصورة الحيّة مع صورة البطاقة — للبتّ من صاحب الموقع',
  'العميل يعمل بشركة تحتاج مراجعة الحد الائتماني من صاحب الموقع',
  'بيانات الوظيفة بظهر البطاقة أو الكارنيه تحتاج قرار صاحب الموقع',
  'طلب مراجعة استثنائية قبل نزول الرصيد للحساب',
];

function formatDateTimeAr(ts: unknown): string {
  const date = (ts as { toDate?: () => Date } | null | undefined)?.toDate?.();
  if (!date) return 'الآن';
  return date.toLocaleString('ar-EG', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function EmployeeVerificationsManager({
  reviewerUid,
  isSiteOwner,
  verifications,
  ownerEscalatedOnly = false,
}: EmployeeVerificationsManagerProps) {
  const [searchText, setSearchText] = useState('');
  const [statusFilter, setStatusFilter] = useState<EmployeeVerificationStatus | 'all'>(
    ownerEscalatedOnly ? 'suspended' : 'all'
  );
  const [busyId, setBusyId] = useState<string | null>(null);
  const busyRef = useRef(false);
  const [actionDraftId, setActionDraftId] = useState<string | null>(null);
  const [actionDraftType, setActionDraftType] = useState<'rejected' | 'suspended'>('suspended');
  const [reasonDraft, setReasonDraft] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [zoomedImage, setZoomedImage] = useState<{ title: string; url: string } | null>(null);
  const [compareRecord, setCompareRecord] = useState<EmployeeVerification | null>(null);
  const [creditLimitDrafts, setCreditLimitDrafts] = useState<Record<string, string>>({});

  const scopedList = useMemo(() => {
    if (!ownerEscalatedOnly) return verifications;
    return verifications.filter((v) => v.status === 'suspended' || v.escalatedToOwner === true);
  }, [verifications, ownerEscalatedOnly]);

  const counts = useMemo(() => {
    let pending = 0;
    let verified = 0;
    let rejected = 0;
    let suspended = 0;
    scopedList.forEach((v) => {
      if (v.status === 'pending') pending += 1;
      else if (v.status === 'verified') verified += 1;
      else if (v.status === 'rejected') rejected += 1;
      else if (v.status === 'suspended') suspended += 1;
    });
    return { pending, verified, rejected, suspended };
  }, [scopedList]);

  const awaitingNamesList = useMemo(
    () =>
      ownerEscalatedOnly
        ? scopedList
        : scopedList.filter((v) => v.status === 'pending'),
    [scopedList, ownerEscalatedOnly]
  );

  const filtered = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return scopedList.filter((v) => {
      if (!ownerEscalatedOnly && statusFilter !== 'all' && v.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        v.fullName.toLowerCase().includes(q) ||
        v.companyName.toLowerCase().includes(q) ||
        (v.employeeCode || '').toLowerCase().includes(q) ||
        v.nationalId.includes(q) ||
        v.phone.includes(q)
      );
    });
  }, [scopedList, searchText, statusFilter, ownerEscalatedOnly]);

  function getResolvedDraftLimit(record: EmployeeVerification): number {
    const raw = creditLimitDrafts[record.id];
    const parsed = raw !== undefined ? Number(raw) : record.approvedCreditLimitEgp;
    if (typeof parsed === 'number' && Number.isFinite(parsed) && parsed >= 500 && parsed <= 500000) {
      return Math.round(parsed);
    }
    return DEFAULT_MONTHLY_CREDIT_LIMIT_EGP;
  }

  async function handleSaveIndividualCreditLimit(record: EmployeeVerification) {
    if (busyRef.current) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setErrorMsg('لا يوجد اتصال بالإنترنت حالياً. يرجى التأكد من الاتصال ثم إعادة المحاولة.');
      return;
    }
    const safeLimit = getResolvedDraftLimit(record);
    busyRef.current = true;
    setBusyId(record.id);
    setFeedback(null);
    setErrorMsg(null);
    try {
      await updateDoc(doc(db, 'employeeVerifications', record.id), {
        approvedCreditLimitEgp: safeLimit,
        reviewedBy: reviewerUid,
        updatedAt: serverTimestamp(),
      });
      setFeedback(
        `تم تحديث الحد الائتماني المتجدد للموظف «${record.fullName}» إلى ${formatEGP(safeLimit)} بنجاح ✓`
      );
    } catch (err) {
      console.error('Failed to update individual credit limit:', err);
      const code = (err as { code?: string })?.code;
      setErrorMsg(
        code === 'permission-denied'
          ? 'ليس لديك صلاحية لتعديل هذا السجل حالياً (ربما تم إحالته إلى صاحب الموقع).'
          : 'تعذر حفظ تعديل الحد الائتماني حالياً. يرجى التحقق من الاتصال والمحاولة مرة أخرى.'
      );
    } finally {
      busyRef.current = false;
      setBusyId(null);
    }
  }

  async function handleUpdateStatus(
    record: EmployeeVerification,
    nextStatus: EmployeeVerificationStatus,
    reason = ''
  ) {
    if (busyRef.current) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setErrorMsg('لا يوجد اتصال بالإنترنت حالياً. يرجى التأكد من الاتصال ثم إعادة المحاولة.');
      return;
    }
    busyRef.current = true;
    setBusyId(record.id);
    setFeedback(null);
    setErrorMsg(null);

    const isEscalating = nextStatus === 'suspended';
    const approvedLimit = getResolvedDraftLimit(record);

    try {
      const updatePayload: Record<string, unknown> = {
        status: nextStatus,
        rejectionReason: nextStatus === 'verified' ? '' : reason.trim().slice(0, 300),
        reviewedBy: reviewerUid,
        escalatedToOwner: isEscalating,
        escalatedBy: isEscalating ? reviewerUid : '',
        updatedAt: serverTimestamp(),
      };
      if (nextStatus === 'verified') {
        updatePayload.approvedCreditLimitEgp = approvedLimit;
      }

      await updateDoc(doc(db, 'employeeVerifications', record.id), updatePayload);
      setActionDraftId(null);
      setReasonDraft('');
      setFeedback(
        nextStatus === 'verified'
          ? `تمت الموافقة وتنزيل الحد المتجدد (${formatEGP(approvedLimit)}) وتفعيل حساب «${record.fullName}» بنجاح ✓`
          : nextStatus === 'suspended'
            ? `تم تعليق عملية العميل «${record.fullName}» وإرسالها فوراً إلى صاحب الموقع للبتّ في أمرها.`
            : `تم رفض الطلب وإرسال السبب للعميل «${record.fullName}» لإعادة التصوير.`
      );
    } catch (err) {
      console.error('Failed to update employee verification status:', err);
      const code = (err as { code?: string })?.code;
      setErrorMsg(
        code === 'permission-denied'
          ? 'تعذر تنفيذ الإجراء لأن صلاحية البتّ في هذا الطلب محجوزة حالياً لصاحب الموقع أو تم تحديثه بالفعل.'
          : 'تعذر حفظ القرار حالياً. يرجى التحقق من الاتصال والمحاولة مرة أخرى.'
      );
    } finally {
      busyRef.current = false;
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5">
      {/* Quick-Glance Roster of Names Awaiting Credit Approval */}
      {awaitingNamesList.length > 0 && (
        <div
          className={`rounded-2xl border p-4 space-y-2.5 ${
            ownerEscalatedOnly
              ? 'bg-orange-50/80 border-orange-300'
              : 'bg-amber-50/75 border-amber-200'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Users
                className={`w-4 h-4 shrink-0 ${
                  ownerEscalatedOnly ? 'text-orange-700' : 'text-[#C86D24]'
                }`}
              />
              <h3
                className={`font-display text-sm font-bold ${
                  ownerEscalatedOnly ? 'text-orange-950' : 'text-amber-950'
                }`}
              >
                {ownerEscalatedOnly
                  ? `العملاء المعلّقة عملياتهم للبتّ النهائي (${awaitingNamesList.length}):`
                  : `أسماء المستخدمين المطلوب الموافقة عليهم لنزول الرصيد (${awaitingNamesList.length}):`}
              </h3>
            </div>
            {!ownerEscalatedOnly && statusFilter !== 'pending' && (
              <button
                type="button"
                onClick={() => setStatusFilter('pending')}
                className="text-xs font-bold text-[#C86D24] hover:underline cursor-pointer"
              >
                عرض المطلوب الموافقة عليهم فقط
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            {awaitingNamesList.map((u) => (
              <button
                key={u.id}
                type="button"
                onClick={() => {
                  setSearchText(u.fullName);
                  if (!ownerEscalatedOnly) setStatusFilter('pending');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-amber-100/70 border border-amber-200 rounded-xl text-xs font-bold text-[#13202C] transition-colors cursor-pointer"
              >
                <span>{u.fullName}</span>
                <span className="text-[11px] font-normal text-slate-500">({u.companyName})</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* KPI Summary Row (Full Supervisor Mode) */}
      {!ownerEscalatedOnly && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <button
            type="button"
            onClick={() => setStatusFilter('pending')}
            className={`text-right p-4 rounded-xl border transition-colors cursor-pointer ${
              statusFilter === 'pending'
                ? 'bg-amber-50 border-amber-400'
                : 'bg-white border-slate-200 hover:border-amber-300'
            }`}
          >
            <div className="text-[11px] font-semibold text-amber-800">
              بانتظار الموافقة لنزول الرصيد
            </div>
            <div className="font-mono-nums text-2xl font-extrabold text-[#C86D24] mt-1">
              {counts.pending}
            </div>
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter('suspended')}
            className={`text-right p-4 rounded-xl border transition-colors cursor-pointer ${
              statusFilter === 'suspended'
                ? 'bg-orange-50 border-orange-400'
                : 'bg-white border-slate-200 hover:border-orange-300'
            }`}
          >
            <div className="text-[11px] font-semibold text-orange-800">
              معلّقة ومحالة لصاحب الموقع
            </div>
            <div className="font-mono-nums text-2xl font-extrabold text-orange-700 mt-1">
              {counts.suspended}
            </div>
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter('verified')}
            className={`text-right p-4 rounded-xl border transition-colors cursor-pointer ${
              statusFilter === 'verified'
                ? 'bg-emerald-50 border-emerald-400'
                : 'bg-white border-slate-200 hover:border-emerald-300'
            }`}
          >
            <div className="text-[11px] font-semibold text-emerald-800">
              تمت الموافقة ونزول الرصيد ✓
            </div>
            <div className="font-mono-nums text-2xl font-extrabold text-emerald-700 mt-1">
              {counts.verified}
            </div>
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter('all')}
            className={`text-right p-4 rounded-xl border transition-colors cursor-pointer ${
              statusFilter === 'all'
                ? 'bg-sky-50 border-sky-400'
                : 'bg-white border-slate-200 hover:border-sky-300'
            }`}
          >
            <div className="text-[11px] font-semibold text-slate-600">إجمالي الطلبات</div>
            <div className="font-mono-nums text-2xl font-extrabold text-[#13202C] mt-1">
              {scopedList.length}
            </div>
          </button>
        </div>
      )}

      {/* Search & Filter Bar */}
      {!ownerEscalatedOnly && (
        <div className="bg-white border border-slate-200 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="ابحث بالاسم الرباعي، الشركة، الرقم القومي، الكود الوظيفي، أو رقم التليفون..."
              className="w-full text-xs pr-9 pl-3 py-2 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
            />
          </div>

          <div className="flex items-center gap-2">
            {searchText && (
              <button
                type="button"
                onClick={() => setSearchText('')}
                className="text-xs font-semibold text-slate-500 hover:text-[#13202C] px-2 py-1.5 cursor-pointer"
              >
                مسح البحث
              </button>
            )}
            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as EmployeeVerificationStatus | 'all')
              }
              className="text-xs font-semibold px-3 py-2 bg-[#F8F9FA] border border-slate-200 rounded-lg text-[#13202C] focus:outline-none focus:border-[#C86D24] cursor-pointer"
            >
              <option value="all">كل الحالات ({scopedList.length})</option>
              <option value="pending">مطلوب الموافقة لنزول الرصيد ({counts.pending})</option>
              <option value="suspended">معلّق لصاحب الموقع ({counts.suspended})</option>
              <option value="verified">موثّق ومفعّل ({counts.verified})</option>
              <option value="rejected">مرفوض ({counts.rejected})</option>
            </select>
          </div>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="bg-rose-50 border border-rose-200 text-rose-800 rounded-xl px-4 py-3 text-xs font-semibold flex items-center justify-between gap-2"
        >
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="text-rose-600 hover:text-rose-800 p-0.5 cursor-pointer"
            aria-label="إغلاق التنبيه"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {feedback && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl px-4 py-3 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {/* List */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-2">
          <ShieldCheck className="w-9 h-9 mx-auto text-slate-300" />
          <div className="font-display text-base font-bold text-[#13202C]">
            {ownerEscalatedOnly
              ? 'لا توجد عمليات معلّقة محالة من المشرفين حالياً ✓'
              : 'لا توجد طلبات توثيق مطابقة للفلتر الحالي'}
          </div>
          <p className="text-xs text-slate-500">
            {ownerEscalatedOnly
              ? 'عند قيام أي مشرف بتعليق عملية عميل أثناء مراجعة الصور، ستظهر هنا فوراً لتتخذ فيها القرار النهائي.'
              : 'عندما يصور أي عميل بطاقته وش وظهر مع الصورة الحيّة للوجه ستظهر هنا فوراً للمطابقة والموافقة على نزول الرصيد.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((record) => {
            const meta =
              EMPLOYEE_VERIFICATION_META[record.status] ?? EMPLOYEE_VERIFICATION_META.pending;
            const isBusy = busyId === record.id;
            const isDraftingAction = actionDraftId === record.id;
            const isLockedForSupervisor = !isSiteOwner && record.escalatedToOwner === true;

            const photoCards: Array<{
              key: string;
              label: string;
              badge?: string;
              url?: string;
              optional?: boolean;
            }> = [
              {
                key: 'selfie',
                label: 'الصورة الحيّة للوجه (كاميرا)',
                badge: 'صورة حيّة',
                url: record.liveSelfieImageUrl,
              },
              {
                key: 'id_front',
                label: 'البطاقة الشخصية — الوجه الأمامي',
                url: record.idCardImageUrl,
              },
              {
                key: 'id_back',
                label: 'البطاقة الشخصية — الظهر',
                url: record.idCardBackImageUrl,
              },
              {
                key: 'badge',
                label: 'كارنيه العمل (إن وجد)',
                url: record.companyBadgeImageUrl,
                optional: true,
              },
              {
                key: 'proof',
                label: 'إثبات الوظيفة (إن وجد)',
                url: record.employmentProofImageUrl,
                optional: true,
              },
            ];

            return (
              <article
                key={record.id}
                className={`bg-white border rounded-2xl p-5 space-y-4 shadow-2xs ${
                  record.status === 'suspended' || record.escalatedToOwner
                    ? 'border-orange-300 bg-orange-50/20'
                    : record.status === 'pending'
                      ? 'border-amber-300 bg-amber-50/20'
                      : 'border-slate-200'
                }`}
              >
                {/* Top Header */}
                <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-100">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-base font-bold text-[#13202C]">
                        {record.fullName}
                      </h3>
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md border text-[11px] font-bold ${meta.bgClass} ${meta.textClass}`}
                      >
                        {record.status === 'verified' ? (
                          <BadgeCheck className="w-3.5 h-3.5" />
                        ) : record.status === 'pending' ? (
                          <Clock className="w-3.5 h-3.5" />
                        ) : (
                          <ShieldAlert className="w-3.5 h-3.5" />
                        )}
                        <span>{meta.label}</span>
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                      <span className="inline-flex items-center gap-1">
                        <Building2 className="w-3.5 h-3.5 text-slate-400" />
                        <strong className="text-[#13202C]">{record.companyName}</strong>
                      </span>
                      {record.employeeCode && (
                        <span className="inline-flex items-center gap-1">
                          <Hash className="w-3.5 h-3.5 text-slate-400" />
                          <span>الكود:</span>
                          <strong className="font-mono-nums text-[#13202C]">
                            {record.employeeCode}
                          </strong>
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1">
                        <CreditCard className="w-3.5 h-3.5 text-slate-400" />
                        <span>الرقم القومي:</span>
                        <strong className="font-mono-nums text-[#13202C]" dir="ltr">
                          {record.nationalId}
                        </strong>
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Phone className="w-3.5 h-3.5 text-slate-400" />
                        <strong className="font-mono-nums text-[#13202C]" dir="ltr">
                          {record.phone}
                        </strong>
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-col items-end gap-1.5 shrink-0">
                    <div className="text-[11px] text-slate-400">
                      تاريخ التقديم: {formatDateTimeAr(record.createdAt)}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md">
                        <ShieldCheck className="w-3 h-3" />
                        <span>بيانات وصورة بطاقة غير مكررة ✓</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setCompareRecord(record)}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-sky-800 bg-sky-50 hover:bg-sky-100 border border-sky-200 px-2.5 py-1 rounded-lg transition-colors cursor-pointer"
                      >
                        <Columns2 className="w-3.5 h-3.5" />
                        <span>مطابقة الصور جنباً إلى جنب</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Photos Matching Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {photoCards.map((item) => {
                    if (item.optional && !item.url) {
                      return (
                        <div
                          key={item.key}
                          className="bg-slate-50/70 border border-dashed border-slate-200 rounded-xl p-3 flex flex-col items-center justify-center text-center min-h-[120px] gap-1"
                        >
                          <span className="text-xs font-bold text-slate-500">{item.label}</span>
                          <span className="text-[11px] text-slate-400">لم يتم إرفاقه (اختياري)</span>
                        </div>
                      );
                    }

                    return (
                      <div
                        key={item.key}
                        className={`border rounded-xl p-2.5 space-y-2 ${
                          item.key === 'selfie'
                            ? 'bg-sky-50/40 border-sky-200'
                            : 'bg-[#F8F9FA] border-slate-200'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-xs font-bold text-[#13202C]">
                          <span className="truncate flex items-center gap-1">
                            {item.key === 'selfie' && (
                              <ScanFace className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                            )}
                            <span>{item.label}</span>
                          </span>
                          {item.url && (
                            <button
                              type="button"
                              onClick={() =>
                                setZoomedImage({
                                  title: `${item.label} — ${record.fullName}`,
                                  url: item.url as string,
                                })
                              }
                              className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[#C86D24] hover:underline cursor-pointer shrink-0"
                            >
                              <ZoomIn className="w-3.5 h-3.5" />
                              <span>تكبير</span>
                            </button>
                          )}
                        </div>

                        {item.url ? (
                          <button
                            type="button"
                            onClick={() =>
                              setZoomedImage({
                                title: `${item.label} — ${record.fullName}`,
                                url: item.url as string,
                              })
                            }
                            className="block w-full overflow-hidden rounded-lg border border-slate-200 bg-white cursor-zoom-in"
                          >
                            <img
                              src={item.url}
                              alt={`${item.label} - ${record.fullName}`}
                              className="w-full h-40 object-contain bg-white"
                            />
                          </button>
                        ) : (
                          <div className="w-full h-40 rounded-lg border border-dashed border-slate-200 bg-white flex items-center justify-center text-[11px] text-slate-400">
                            غير مرفقة (طلب سابق)
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {record.rejectionReason && (
                  <div className="text-xs text-orange-950 bg-orange-50 border border-orange-200 rounded-xl px-3.5 py-2.5 flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-orange-600 shrink-0 mt-0.5" />
                    <div>
                      <strong>
                        {record.status === 'suspended'
                          ? 'سبب تعليق المشرف وإحالة العملية لصاحب الموقع:'
                          : 'الملاحظة / السبب المسجل:'}
                      </strong>{' '}
                      {record.rejectionReason}
                    </div>
                  </div>
                )}

                {/* Locked State Notice for Regular Supervisor when Escalated to Owner */}
                {isLockedForSupervisor ? (
                  <div className="bg-orange-50 border border-orange-300 rounded-xl px-4 py-3 text-xs font-bold text-orange-950 flex items-center gap-2">
                    <Send className="w-4 h-4 text-orange-600 shrink-0" />
                    <span>
                      تم تعليق هذه العملية وإرسالها إلى صاحب الموقع — القرار النهائي الآن لدى صاحب
                      الموقع فقط.
                    </span>
                  </div>
                ) : !isDraftingAction ? (
                  <div className="space-y-3 pt-1">
                    {/* Individual Revolving Credit Limit Control */}
                    <div className="p-3.5 rounded-xl bg-emerald-50/60 border border-emerald-200 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-950">
                          <Wallet className="w-4 h-4 text-emerald-700" />
                          <span>الحد الائتماني المتجدد للموظف (ج.م)</span>
                        </span>
                        {typeof record.approvedCreditLimitEgp === 'number' && (
                          <span className="text-[11px] font-mono-nums font-bold text-emerald-800 bg-white border border-emerald-200 px-2 py-0.5 rounded-md">
                            الحد الحالي: {formatEGP(record.approvedCreditLimitEgp)}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="number"
                          min={500}
                          max={500000}
                          step={250}
                          value={
                            creditLimitDrafts[record.id] ??
                            String(record.approvedCreditLimitEgp ?? DEFAULT_MONTHLY_CREDIT_LIMIT_EGP)
                          }
                          onChange={(e) =>
                            setCreditLimitDrafts((prev) => ({
                              ...prev,
                              [record.id]: e.target.value,
                            }))
                          }
                          aria-label={`الحد الائتماني للموظف ${record.fullName}`}
                          className="w-32 font-mono-nums text-xs font-bold px-3 py-2 bg-white border border-emerald-300 rounded-lg focus:outline-none focus:border-[#C86D24]"
                        />

                        <div className="flex flex-wrap items-center gap-1">
                          {[3000, 5000, 8000, 10000, 15000].map((preset) => (
                            <button
                              key={preset}
                              type="button"
                              onClick={() =>
                                setCreditLimitDrafts((prev) => ({
                                  ...prev,
                                  [record.id]: String(preset),
                                }))
                              }
                              className="px-2 py-1 text-[11px] font-mono-nums font-semibold rounded-md bg-white border border-slate-200 hover:border-emerald-500 text-slate-700 cursor-pointer"
                            >
                              {preset.toLocaleString('en-US')}
                            </button>
                          ))}
                        </div>

                        {record.status === 'verified' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleSaveIndividualCreditLimit(record)}
                            className="px-3 py-2 bg-[#13202C] hover:bg-[#C86D24] text-white text-xs font-bold rounded-lg disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
                          >
                            {isBusy ? 'جاري الحفظ...' : 'حفظ تعديل الحد'}
                          </button>
                        )}
                      </div>

                      <p className="text-[11px] text-emerald-900/80 leading-relaxed">
                        حد متجدد تلقائياً: ينقص بقيمة الطلب عند الشراء، ويعود كل قسط يسدده الموظف
                        (الأول ثم الثاني ثم الثالث) مباشرة لرصيده المتاح.
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                    {record.status !== 'verified' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleUpdateStatus(record, 'verified', '')}
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl disabled:opacity-50 transition-colors cursor-pointer"
                      >
                        <BadgeCheck className="w-4 h-4" />
                        <span>
                          {isBusy
                            ? 'جاري التنفيذ...'
                            : isSiteOwner && record.escalatedToOwner
                              ? `قرار صاحب الموقع: موافقة وتنزيل ${formatEGP(getResolvedDraftLimit(record))} ✓`
                              : `موافقة وتنزيل حد ${formatEGP(getResolvedDraftLimit(record))} وتفعيل الحساب ✓`}
                        </span>
                      </button>
                    )}

                    {/* Suspend & Escalate to Site Owner (Supervisor or Owner suspending active) */}
                    {record.status !== 'suspended' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          setActionDraftId(record.id);
                          setActionDraftType('suspended');
                          setReasonDraft(QUICK_ESCALATION_REASONS[0]);
                        }}
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-orange-50 hover:bg-orange-100 text-orange-900 border border-orange-300 text-xs font-bold rounded-xl disabled:opacity-50 transition-colors cursor-pointer"
                      >
                        <Send className="w-4 h-4 text-orange-600" />
                        <span>
                          {isSiteOwner
                            ? 'تعليق العملية مؤقتاً'
                            : 'تعليق عملية العميل وإرسالها لصاحب الموقع'}
                        </span>
                      </button>
                    )}

                    {/* Reject for Re-capture */}
                    {record.status !== 'rejected' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          setActionDraftId(record.id);
                          setActionDraftType('rejected');
                          setReasonDraft(QUICK_REJECTION_REASONS[0]);
                        }}
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold rounded-xl disabled:opacity-50 transition-colors cursor-pointer"
                      >
                        <XCircle className="w-4 h-4" />
                        <span>
                          {isSiteOwner && record.escalatedToOwner
                            ? 'قرار صاحب الموقع: رفض وإعادة التصوير'
                            : 'رفض مع سبب (إعادة تصوير)'}
                        </span>
                      </button>
                    )}
                    </div>
                  </div>
                ) : (
                  <div
                    className={`border rounded-xl p-4 space-y-3 ${
                      actionDraftType === 'suspended'
                        ? 'bg-orange-50/70 border-orange-200'
                        : 'bg-rose-50/70 border-rose-200'
                    }`}
                  >
                    <div
                      className={`text-xs font-bold ${
                        actionDraftType === 'suspended' ? 'text-orange-950' : 'text-rose-900'
                      }`}
                    >
                      {actionDraftType === 'suspended'
                        ? 'اكتب سبب تعليق عملية العميل (سيصل فوراً لصاحب الموقع للبتّ في أمرها):'
                        : 'اكتب سبب رفض الصور (سيصل للعميل ليتمكن من إعادة التصوير):'}
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {(actionDraftType === 'suspended'
                        ? QUICK_ESCALATION_REASONS
                        : QUICK_REJECTION_REASONS
                      ).map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setReasonDraft(preset)}
                          className={`text-[11px] px-2.5 py-1 rounded-lg border transition-colors cursor-pointer ${
                            reasonDraft === preset
                              ? actionDraftType === 'suspended'
                                ? 'bg-orange-600 text-white border-orange-600'
                                : 'bg-rose-600 text-white border-rose-600'
                              : 'bg-white text-slate-700 border-slate-200 hover:border-orange-400'
                          }`}
                        >
                          {preset}
                        </button>
                      ))}
                    </div>

                    <input
                      type="text"
                      value={reasonDraft}
                      onChange={(e) => setReasonDraft(e.target.value)}
                      maxLength={300}
                      placeholder="اكتب السبب بوضوح..."
                      className="w-full text-xs px-3 py-2 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
                    />

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={isBusy || reasonDraft.trim().length < 3}
                        onClick={() => handleUpdateStatus(record, actionDraftType, reasonDraft)}
                        className={`px-4 py-2 text-white text-xs font-bold rounded-lg disabled:opacity-50 cursor-pointer ${
                          actionDraftType === 'suspended'
                            ? 'bg-orange-600 hover:bg-orange-700'
                            : 'bg-rose-600 hover:bg-rose-700'
                        }`}
                      >
                        {isBusy
                          ? 'جاري الحفظ...'
                          : actionDraftType === 'suspended'
                            ? 'تأكيد التعليق والإرسال لصاحب الموقع'
                            : 'تأكيد الرفض وإشعار العميل'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setActionDraftId(null);
                          setReasonDraft('');
                        }}
                        className="px-4 py-2 bg-white border border-slate-200 text-slate-700 text-xs font-semibold rounded-lg hover:bg-slate-50 cursor-pointer"
                      >
                        إلغاء
                      </button>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Side-by-Side Face & ID Matching Comparison Modal */}
      {compareRecord && (
        <div
          dir="rtl"
          className="fixed inset-0 z-50 bg-[#13202C]/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
          role="dialog"
          aria-modal="true"
          onClick={() => setCompareRecord(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-5xl w-full overflow-hidden shadow-2xl border border-slate-200 flex flex-col max-h-[92dvh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3 bg-gradient-to-l from-sky-50 via-white to-amber-50/70">
              <div className="min-w-0">
                <h3 className="font-display text-sm sm:text-base font-bold text-[#13202C] truncate">
                  لوحة مطابقة الملامح والبطاقة — {compareRecord.fullName}
                </h3>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  الشركة: <strong>{compareRecord.companyName}</strong> · الرقم القومي:{' '}
                  <strong className="font-mono-nums" dir="ltr">
                    {compareRecord.nationalId}
                  </strong>{' '}
                  · الهاتف:{' '}
                  <strong className="font-mono-nums" dir="ltr">
                    {compareRecord.phone}
                  </strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCompareRecord(null)}
                aria-label="إغلاق لوحة المطابقة"
                className="p-1.5 text-slate-500 hover:text-[#13202C] rounded-lg cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
              {/* Top pair: Live Selfie vs ID Card Front */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="border-2 border-sky-200 rounded-xl p-3 bg-sky-50/30 space-y-2">
                  <div className="text-xs font-bold text-sky-900 flex items-center gap-1.5">
                    <ScanFace className="w-4 h-4 text-sky-600" />
                    <span>الصورة الحيّة للوجه (الكاميرا المباشرة)</span>
                  </div>
                  {compareRecord.liveSelfieImageUrl ? (
                    <img
                      src={compareRecord.liveSelfieImageUrl}
                      alt="الصورة الحيّة للوجه"
                      className="w-full h-72 object-contain rounded-lg bg-white border border-sky-100"
                    />
                  ) : (
                    <div className="w-full h-72 rounded-lg bg-white border border-dashed border-slate-200 flex items-center justify-center text-xs text-slate-400">
                      لا توجد صورة حيّة (طلب سابق)
                    </div>
                  )}
                </div>

                <div className="border-2 border-amber-200 rounded-xl p-3 bg-amber-50/30 space-y-2">
                  <div className="text-xs font-bold text-amber-950 flex items-center gap-1.5">
                    <CreditCard className="w-4 h-4 text-[#C86D24]" />
                    <span>البطاقة الشخصية — الوجه الأمامي</span>
                  </div>
                  <img
                    src={compareRecord.idCardImageUrl}
                    alt="وجه البطاقة الشخصية"
                    className="w-full h-72 object-contain rounded-lg bg-white border border-amber-100"
                  />
                </div>
              </div>

              {/* Bottom row: ID Back + Optional Badge + Optional Proof */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                <div className="border border-slate-200 rounded-xl p-3 bg-[#F8F9FA] space-y-2">
                  <div className="text-xs font-bold text-[#13202C]">
                    البطاقة الشخصية — الظهر
                  </div>
                  {compareRecord.idCardBackImageUrl ? (
                    <img
                      src={compareRecord.idCardBackImageUrl}
                      alt="ظهر البطاقة الشخصية"
                      className="w-full h-48 object-contain rounded-lg bg-white border border-slate-200"
                    />
                  ) : (
                    <div className="w-full h-48 rounded-lg bg-white border border-dashed border-slate-200 flex items-center justify-center text-xs text-slate-400">
                      غير مرفقة
                    </div>
                  )}
                </div>

                <div className="border border-slate-200 rounded-xl p-3 bg-[#F8F9FA] space-y-2">
                  <div className="text-xs font-bold text-[#13202C]">كارنيه العمل (إن وجد)</div>
                  {compareRecord.companyBadgeImageUrl ? (
                    <img
                      src={compareRecord.companyBadgeImageUrl}
                      alt="كارنيه العمل"
                      className="w-full h-48 object-contain rounded-lg bg-white border border-slate-200"
                    />
                  ) : (
                    <div className="w-full h-48 rounded-lg bg-white border border-dashed border-slate-200 flex items-center justify-center text-xs text-slate-400">
                      غير مرفق (اختياري)
                    </div>
                  )}
                </div>

                <div className="border border-slate-200 rounded-xl p-3 bg-[#F8F9FA] space-y-2">
                  <div className="text-xs font-bold text-[#13202C]">إثبات الوظيفة (إن وجد)</div>
                  {compareRecord.employmentProofImageUrl ? (
                    <img
                      src={compareRecord.employmentProofImageUrl}
                      alt="إثبات الوظيفة"
                      className="w-full h-48 object-contain rounded-lg bg-white border border-slate-200"
                    />
                  ) : (
                    <div className="w-full h-48 rounded-lg bg-white border border-dashed border-slate-200 flex items-center justify-center text-xs text-slate-400">
                      غير مرفق (اختياري)
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Single Lightbox Image Zoom Modal */}
      {zoomedImage && (
        <div
          className="fixed inset-0 z-50 bg-[#13202C]/75 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setZoomedImage(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-2xl w-full overflow-hidden shadow-2xl border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-2 bg-[#F8F9FA]">
              <h3 className="font-display text-sm font-bold text-[#13202C] truncate">
                {zoomedImage.title}
              </h3>
              <button
                type="button"
                onClick={() => setZoomedImage(null)}
                aria-label="إغلاق المعاينة"
                className="p-1.5 text-slate-500 hover:text-[#13202C] rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 bg-white flex items-center justify-center max-h-[75vh] overflow-auto">
              <img
                src={zoomedImage.url}
                alt={zoomedImage.title}
                className="max-w-full max-h-[68vh] object-contain rounded-lg"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
