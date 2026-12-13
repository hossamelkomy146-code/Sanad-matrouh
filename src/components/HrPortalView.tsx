import { useEffect, useMemo, useRef, useState } from 'react';
import {
  collection,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  AlertTriangle,
  BadgeCheck,
  Building2,
  CheckCircle2,
  CreditCard,
  Eye,
  FileSpreadsheet,
  MessageCircle,
  ShieldAlert,
  ShieldCheck,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  CompanyLimit,
  companyNameToId,
  DEFAULT_MONTHLY_CREDIT_LIMIT_EGP,
  EMPLOYEE_VERIFICATION_META,
  EmployeeVerification,
  GameyaSubscription,
  HrRepresentative,
  Order,
} from '../types';
import { formatEGP } from '../utils/pricing';
import {
  buildHrVerificationWhatsAppMessage,
  buildWhatsAppUrl,
} from '../utils/whatsappMessages';
import { CompanyPayrollExportSection } from './CompanyPayrollExportSection';

interface HrPortalViewProps {
  userUid: string | null;
  isSiteOwner: boolean;
  myHrRep: HrRepresentative | null;
  myHrRepLoaded: boolean;
  onBack: () => void;
}

export function HrPortalView({
  userUid,
  isSiteOwner,
  myHrRep,
  myHrRepLoaded,
  onBack,
}: HrPortalViewProps) {
  const [activeTab, setActiveTab] = useState<'payroll' | 'verifications'>('payroll');
  const [verFilter, setVerFilter] = useState<'all' | 'pending' | 'verified' | 'rejected'>('all');
  const [allHrReps, setAllHrReps] = useState<HrRepresentative[]>([]);
  const [previewHrId, setPreviewHrId] = useState<string>('');

  const [companyOrders, setCompanyOrders] = useState<Order[]>([]);
  const [companyGameyas, setCompanyGameyas] = useState<GameyaSubscription[]>([]);
  const [companyVerifications, setCompanyVerifications] = useState<EmployeeVerification[]>([]);
  const [companyLimitDoc, setCompanyLimitDoc] = useState<CompanyLimit | null>(null);

  const [rejectTargetId, setRejectTargetId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const busyRef = useRef(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lightboxImg, setLightboxImg] = useState<{ title: string; url: string } | null>(null);

  // If Site Owner opens HR Portal, allow previewing any registered HR representative's company view
  useEffect(() => {
    if (!isSiteOwner) {
      setAllHrReps([]);
      return;
    }
    const unsub = onSnapshot(
      collection(db, 'hrRepresentatives'),
      (snap) => {
        const list: HrRepresentative[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<HrRepresentative, 'id'>) }))
          .sort((a, b) => a.companyName.localeCompare(b.companyName, 'ar'));
        setAllHrReps(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'hrRepresentatives')
    );
    return () => unsub();
  }, [isSiteOwner]);

  useEffect(() => {
    if (!isSiteOwner) return;
    if (previewHrId && allHrReps.some((h) => h.id === previewHrId)) return;
    if (myHrRep?.active) {
      setPreviewHrId(myHrRep.id);
    } else if (allHrReps.length > 0) {
      setPreviewHrId(allHrReps[0].id);
    }
  }, [isSiteOwner, allHrReps, previewHrId, myHrRep]);

  const activeHr: HrRepresentative | null = useMemo(() => {
    if (myHrRep?.active && !isSiteOwner) return myHrRep;
    if (isSiteOwner) {
      const found = allHrReps.find((h) => h.id === previewHrId);
      return found ?? (myHrRep?.active ? myHrRep : null);
    }
    return null;
  }, [myHrRep, isSiteOwner, allHrReps, previewHrId]);

  const activeCompanyName = activeHr?.companyName || '';
  const activeCompanyId = activeHr?.companyId || (activeCompanyName ? companyNameToId(activeCompanyName) : '');

  // Scoped real-time listeners strictly filtered to activeCompanyName
  useEffect(() => {
    if (!activeCompanyName) {
      setCompanyOrders([]);
      setCompanyGameyas([]);
      setCompanyVerifications([]);
      setCompanyLimitDoc(null);
      return;
    }

    const unsubOrders = onSnapshot(
      query(collection(db, 'orders'), where('companyName', '==', activeCompanyName)),
      (snap) => {
        setCompanyOrders(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Order, 'id'>) })));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'orders')
    );

    const unsubGameyas = onSnapshot(
      query(collection(db, 'gameyaSubscriptions'), where('companyName', '==', activeCompanyName)),
      (snap) => {
        setCompanyGameyas(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<GameyaSubscription, 'id'>) }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'gameyaSubscriptions')
    );

    const unsubVers = onSnapshot(
      query(collection(db, 'employeeVerifications'), where('companyName', '==', activeCompanyName)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<EmployeeVerification, 'id'>) }))
          .sort((a, b) => {
            if (a.status === 'pending' && b.status !== 'pending') return -1;
            if (b.status === 'pending' && a.status !== 'pending') return 1;
            const ta = (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            const tb = (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            return tb - ta;
          });
        setCompanyVerifications(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'employeeVerifications')
    );

    const unsubLimit = onSnapshot(
      doc(db, 'companyLimits', activeCompanyId),
      (snap) => {
        if (snap.exists()) {
          setCompanyLimitDoc({ id: snap.id, ...(snap.data() as Omit<CompanyLimit, 'id'>) });
        } else {
          setCompanyLimitDoc(null);
        }
      },
      (err) => {
        if (err.code !== 'permission-denied') {
          handleFirestoreError(err, OperationType.GET, `companyLimits/${activeCompanyId}`);
        }
      }
    );

    return () => {
      unsubOrders();
      unsubGameyas();
      unsubVers();
      unsubLimit();
    };
  }, [activeCompanyName, activeCompanyId]);

  const companyLimitsMap = useMemo(() => {
    if (!companyLimitDoc) return undefined;
    return { [companyLimitDoc.id]: companyLimitDoc };
  }, [companyLimitDoc]);

  const stats = useMemo(() => {
    const verifiedCount = companyVerifications.filter((v) => v.status === 'verified').length;
    const pendingCount = companyVerifications.filter((v) => v.status === 'pending').length;
    const activeDeferredOrders = companyOrders.filter(
      (o) => o.status !== 'cancelled' && (o.paymentMethod === 'salary' || o.paymentMethod === 'installment3')
    );
    const activeGameyasCount = companyGameyas.filter(
      (g) => g.status === 'approved' || g.status === 'paid_out'
    ).length;

    return {
      verifiedCount,
      pendingCount,
      activeDeferredOrdersCount: activeDeferredOrders.length,
      activeGameyasCount,
      creditLimit: companyLimitDoc?.monthlyLimitEgp ?? DEFAULT_MONTHLY_CREDIT_LIMIT_EGP,
    };
  }, [companyVerifications, companyOrders, companyGameyas, companyLimitDoc]);

  const filteredVerifications = useMemo(() => {
    if (verFilter === 'all') return companyVerifications;
    return companyVerifications.filter((v) => v.status === verFilter);
  }, [companyVerifications, verFilter]);

  async function handleApproveVerification(ver: EmployeeVerification) {
    if (!userUid || busyRef.current) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setErrorMsg('لا يوجد اتصال بالإنترنت حالياً. يرجى التأكد من الاتصال ثم إعادة المحاولة.');
      return;
    }
    busyRef.current = true;
    setBusyId(ver.id);
    setErrorMsg(null);
    setFeedback(null);
    try {
      await updateDoc(doc(db, 'employeeVerifications', ver.id), {
        status: 'verified',
        rejectionReason: '',
        reviewedBy: userUid,
        updatedAt: serverTimestamp(),
      });
      setFeedback(`تم اعتماد توثيق الموظف «${ver.fullName}» وتفعيل رصيده الشهري بنجاح ✓`);
      window.setTimeout(() => setFeedback(null), 4000);
    } catch (err) {
      console.error('Failed to approve HR employee verification:', err);
      const code = (err as { code?: string })?.code;
      setErrorMsg(
        code === 'permission-denied'
          ? 'تعذر اعتماد هذا الطلب حالياً (قد يكون محالاً لصاحب الموقع أو خارج نطاق شركتك).'
          : 'تعذر حفظ اعتماد التوثيق حالياً. يرجى المحاولة مرة أخرى.'
      );
    } finally {
      busyRef.current = false;
      setBusyId(null);
    }
  }

  async function handleRejectVerification(ver: EmployeeVerification) {
    if (!userUid || busyRef.current) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setErrorMsg('لا يوجد اتصال بالإنترنت حالياً. يرجى التأكد من الاتصال ثم إعادة المحاولة.');
      return;
    }
    const reason = rejectReason.trim() || 'البيانات أو المستندات غير مطابقة لسجلات الشركة.';
    busyRef.current = true;
    setBusyId(ver.id);
    setErrorMsg(null);
    setFeedback(null);
    try {
      await updateDoc(doc(db, 'employeeVerifications', ver.id), {
        status: 'rejected',
        rejectionReason: reason.slice(0, 300),
        reviewedBy: userUid,
        updatedAt: serverTimestamp(),
      });
      setRejectTargetId(null);
      setRejectReason('');
      setFeedback(`تم رفض طلب توثيق «${ver.fullName}» وإبلاغه بالسبب.`);
      window.setTimeout(() => setFeedback(null), 4000);
    } catch (err) {
      console.error('Failed to reject HR employee verification:', err);
      const code = (err as { code?: string })?.code;
      setErrorMsg(
        code === 'permission-denied'
          ? 'تعذر رفض هذا الطلب حالياً (قد يكون محالاً لصاحب الموقع أو خارج نطاق شركتك).'
          : 'تعذر تسجيل الرفض حالياً. يرجى المحاولة مرة أخرى.'
      );
    } finally {
      busyRef.current = false;
      setBusyId(null);
    }
  }

  if (!myHrRepLoaded && !isSiteOwner) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-sm text-slate-500">
        جاري تحميل بوابة الموارد البشرية (HR)...
      </div>
    );
  }

  if (!activeHr) {
    return (
      <div className="max-w-xl mx-auto bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-4">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-50 border border-amber-200 text-[#C86D24] flex items-center justify-center">
          <ShieldAlert className="w-7 h-7" />
        </div>
        <h1 className="font-display text-xl font-bold text-[#13202C]">
          بوابة مسؤولي الـ HR للشركات المتعاقدة
        </h1>
        <p className="text-sm text-slate-600 leading-relaxed">
          {isSiteOwner
            ? 'لم يتم تسجيل أي مسؤول HR لشركة متعاقدة بعد. يمكنك إضافة مسؤولي الموارد البشرية لكل شركة من لوحة صاحب الموقع.'
            : 'هذه البوابة مخصصة لمسؤولي الموارد البشرية (HR) المعتمدين لدى الشركات المتعاقدة مع سند فقط.'}
        </p>
        <button
          type="button"
          onClick={onBack}
          className="px-5 py-2.5 bg-[#13202C] text-white text-xs font-bold rounded-lg hover:bg-[#C86D24] transition-colors cursor-pointer"
        >
          العودة للمتجر
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-l from-[#13202C] to-[#1C3347] text-white rounded-2xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-12 h-12 rounded-xl bg-[#C86D24] text-white flex items-center justify-center shrink-0">
            <Building2 className="w-6 h-6" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-xl sm:text-2xl font-extrabold">
                بوابة الـ HR — {activeHr.companyName}
              </h1>
              <span className="px-2.5 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-400/30 text-emerald-200 text-[11px] font-bold">
                نطاق خاص بالشركة فقط
              </span>
            </div>
            <p className="text-xs text-slate-300 mt-1">
              مرحباً أ/ {activeHr.name} · مراجعة وتوثيق موظفي شركتك وتصدير كشف الاستقطاعات الشهرية للرواتب بضغطة زر.
            </p>
          </div>
        </div>

        {isSiteOwner && allHrReps.length > 0 && (
          <div className="flex items-center gap-2 bg-white/10 border border-white/15 rounded-xl px-3 py-2 shrink-0">
            <span className="text-[11px] text-slate-200 whitespace-nowrap">معاينة شركة:</span>
            <select
              value={previewHrId}
              onChange={(e) => setPreviewHrId(e.target.value)}
              className="bg-transparent text-xs font-bold text-white focus:outline-none cursor-pointer"
            >
              {allHrReps.map((h) => (
                <option key={h.id} value={h.id} className="text-[#13202C] bg-white">
                  {h.companyName} — {h.name} {!h.active ? '[موقوف]' : ''}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>موظفون موثّقون</span>
            <BadgeCheck className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="font-mono-nums text-2xl font-extrabold text-emerald-700 mt-1">
            {stats.verifiedCount}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">موظف معتمد من {activeHr.companyName}</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>طلبات توثيق معلقة</span>
            <ShieldCheck className="w-4 h-4 text-[#C86D24]" />
          </div>
          <div className="font-mono-nums text-2xl font-extrabold text-[#C86D24] mt-1">
            {stats.pendingCount}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">بانتظار مراجعة واعتماد الـ HR</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>الحد الشهري للموظف</span>
            <CreditCard className="w-4 h-4 text-sky-600" />
          </div>
          <div className="font-mono-nums text-2xl font-extrabold text-[#13202C] mt-1">
            {formatEGP(stats.creditLimit)}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">السقف الائتماني المتفق عليه للشركة</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>طلبات آجل وجمعيات نشطة</span>
            <Users className="w-4 h-4 text-[#13202C]" />
          </div>
          <div className="font-mono-nums text-2xl font-extrabold text-[#13202C] mt-1">
            {stats.activeDeferredOrdersCount + stats.activeGameyasCount}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {stats.activeDeferredOrdersCount} طلب آجل · {stats.activeGameyasCount} سند جمعية
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3 print:hidden">
        <button
          type="button"
          onClick={() => setActiveTab('payroll')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
            activeTab === 'payroll'
              ? 'bg-[#13202C] text-white shadow-xs'
              : 'bg-white border border-slate-200 text-slate-700 hover:border-[#C86D24]'
          }`}
        >
          <FileSpreadsheet className="w-4 h-4 text-[#F59E0B]" />
          <span>كشف الاستقطاعات الشهرية (Excel / PDF)</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('verifications')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
            activeTab === 'verifications'
              ? 'bg-[#C86D24] text-white shadow-xs'
              : 'bg-white border border-slate-200 text-slate-700 hover:border-[#C86D24]'
          }`}
        >
          <ShieldCheck className="w-4 h-4" />
          <span>توثيق موظفي الشركة</span>
          {stats.pendingCount > 0 && (
            <span className="font-mono-nums text-[11px] font-extrabold px-1.5 py-0.5 rounded-full bg-rose-600 text-white leading-none">
              {stats.pendingCount}
            </span>
          )}
        </button>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold rounded-xl px-4 py-3 flex items-center justify-between gap-2"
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
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold rounded-xl px-4 py-3">
          {feedback}
        </div>
      )}

      {/* TAB 1: SCOPED MONTHLY PAYROLL DEDUCTIONS & EXCEL EXPORT */}
      {activeTab === 'payroll' && (
        <CompanyPayrollExportSection
          orders={companyOrders}
          gameyaSubscriptions={companyGameyas}
          companyLimits={companyLimitsMap}
          recorderUid={userUid}
          headingTitle={`كشف خصم المرتبات والأقساط الشهرية — ${activeHr.companyName}`}
          headingSubtitle="تقرير مخصص وحصري لموظفي شركتك فقط بجميع الاستقطاعات الشهرية (الدفع عند المرتب + أقساط 3 شهور + اشتراكات سند جمعية) جاهز للتصدير بصيغة Excel أو الطباعة وتأكيد سداد الأقساط لتجديد حد الموظف تلقائياً."
        />
      )}

      {/* TAB 2: SCOPED COMPANY EMPLOYEE VERIFICATIONS */}
      {activeTab === 'verifications' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-[#13202C]">
                مراجعة وتوثيق موظفي {activeHr.companyName}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                اعتمادك لتوثيق الموظف يفعّل له مباشرة الشراء بالدفع عند المرتب والتقسيط على 3 شهور ضمن الحد الشهري للشركة.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  ['all', `الكل (${companyVerifications.length})`],
                  ['pending', `معلقة (${stats.pendingCount})`],
                  ['verified', `موثّق (${stats.verifiedCount})`],
                  [
                    'rejected',
                    `مرفوض (${companyVerifications.filter((v) => v.status === 'rejected').length})`,
                  ],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setVerFilter(key)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                    verFilter === key
                      ? 'bg-[#13202C] text-white border-[#13202C]'
                      : 'bg-white text-slate-600 border-slate-200 hover:border-[#C86D24]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {filteredVerifications.length === 0 ? (
            <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-10 text-center space-y-2">
              <Users className="w-8 h-8 text-slate-300 mx-auto" />
              <div className="text-sm font-bold text-[#13202C]">
                لا توجد طلبات توثيق في هذا القسم
              </div>
              <p className="text-xs text-slate-500">
                عندما يقدّم أي موظف من {activeHr.companyName} بياناته لتفعيل الرصيد، سيظهر هنا فوراً للمراجعة.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredVerifications.map((ver) => {
                const meta = EMPLOYEE_VERIFICATION_META[ver.status] || EMPLOYEE_VERIFICATION_META.pending;
                const isEscalated = Boolean(ver.escalatedToOwner);
                const waUrl = buildWhatsAppUrl(
                  ver.phone,
                  buildHrVerificationWhatsAppMessage({
                    employeeName: ver.fullName,
                    companyName: ver.companyName,
                    status:
                      ver.status === 'verified'
                        ? 'verified'
                        : ver.status === 'rejected'
                          ? 'rejected'
                          : 'pending',
                    rejectionReason: ver.rejectionReason,
                  })
                );

                const docs: { label: string; url?: string }[] = [
                  { label: 'سيلفي مباشر', url: ver.liveSelfieImageUrl },
                  { label: 'البطاقة (أمام)', url: ver.idCardImageUrl },
                  { label: 'البطاقة (خلف)', url: ver.idCardBackImageUrl },
                  { label: 'كارنيه الشركة', url: ver.companyBadgeImageUrl },
                  { label: 'إثبات التعيين', url: ver.employmentProofImageUrl },
                ].filter((d) => Boolean(d.url));

                return (
                  <div
                    key={ver.id}
                    className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-display text-base font-extrabold text-[#13202C]">
                            {ver.fullName}
                          </span>
                          <span
                            className={`px-2.5 py-0.5 rounded-md text-[11px] font-bold border ${meta.bgClass} ${meta.textClass}`}
                          >
                            {meta.shortLabel}
                          </span>
                        </div>
                        <div className="text-xs text-slate-600 flex flex-wrap items-center gap-3 font-mono-nums">
                          <span>الرقم القومي: <strong>{ver.nationalId}</strong></span>
                          {ver.employeeCode && <span>كود الموظف: <strong>{ver.employeeCode}</strong></span>}
                          <span dir="ltr">{ver.phone}</span>
                        </div>
                      </div>

                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-600 text-emerald-800 hover:text-white border border-emerald-200 text-xs font-bold transition-colors"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>واتساب الموظف</span>
                      </a>
                    </div>

                    {/* Verification Document Thumbnails */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5">
                      {docs.map((docItem) => (
                        <button
                          key={docItem.label}
                          type="button"
                          onClick={() =>
                            docItem.url && setLightboxImg({ title: `${ver.fullName} — ${docItem.label}`, url: docItem.url })
                          }
                          className="group relative rounded-xl overflow-hidden border border-slate-200 bg-slate-50 aspect-[4/3] text-right cursor-pointer"
                        >
                          <img
                            src={docItem.url}
                            alt={docItem.label}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                          />
                          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent px-2 py-1.5 flex items-center justify-between text-[10px] font-bold text-white">
                            <span>{docItem.label}</span>
                            <Eye className="w-3 h-3" />
                          </div>
                        </button>
                      ))}
                    </div>

                    {ver.rejectionReason && ver.status === 'rejected' && (
                      <div className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
                        <strong>سبب الرفض السابق:</strong> {ver.rejectionReason}
                      </div>
                    )}

                    {isEscalated ? (
                      <div className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 font-semibold">
                        هذا الطلب مُحال حالياً إلى إدارة منصة سند العليا للبتّ النهائي فيه.
                      </div>
                    ) : (
                      <div className="space-y-2.5 pt-1">
                        {rejectTargetId === ver.id && (
                          <div className="flex flex-col sm:flex-row gap-2 bg-rose-50/70 border border-rose-200 rounded-xl p-3">
                            <input
                              type="text"
                              value={rejectReason}
                              onChange={(e) => setRejectReason(e.target.value)}
                              maxLength={300}
                              placeholder="اكتب سبب الرفض (مثال: الموظف غير مسجل بكشوف الشركة أو الصورة غير واضحة)..."
                              className="flex-1 text-xs px-3 py-2 bg-white border border-rose-200 rounded-lg focus:outline-none focus:border-rose-500"
                            />
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                disabled={busyId === ver.id}
                                onClick={() => handleRejectVerification(ver)}
                                className="px-3.5 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-lg cursor-pointer disabled:opacity-50"
                              >
                                تأكيد الرفض
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setRejectTargetId(null);
                                  setRejectReason('');
                                }}
                                className="px-3 py-2 bg-white border border-slate-200 text-slate-600 text-xs font-semibold rounded-lg cursor-pointer"
                              >
                                إلغاء
                              </button>
                            </div>
                          </div>
                        )}

                        <div className="flex flex-wrap items-center justify-end gap-2">
                          {ver.status !== 'verified' && (
                            <button
                              type="button"
                              disabled={busyId === ver.id}
                              onClick={() => handleApproveVerification(ver)}
                              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors disabled:opacity-50 cursor-pointer"
                            >
                              <CheckCircle2 className="w-4 h-4" />
                              <span>اعتماد وتوثيق الموظف ✓</span>
                            </button>
                          )}
                          {ver.status !== 'rejected' && (
                            <button
                              type="button"
                              disabled={busyId === ver.id}
                              onClick={() => {
                                setRejectTargetId(ver.id);
                                setRejectReason('');
                              }}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold transition-colors disabled:opacity-50 cursor-pointer"
                            >
                              <XCircle className="w-4 h-4" />
                              <span>رفض التوثيق</span>
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Lightbox modal for inspecting ID/selfie/badge */}
      {lightboxImg && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          onClick={() => setLightboxImg(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-2xl w-full overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200">
              <span className="font-display text-sm font-bold text-[#13202C]">
                {lightboxImg.title}
              </span>
              <button
                type="button"
                onClick={() => setLightboxImg(null)}
                className="p-1.5 text-slate-500 hover:text-[#13202C] rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 bg-slate-900 flex items-center justify-center max-h-[75vh]">
              <img
                src={lightboxImg.url}
                alt={lightboxImg.title}
                className="max-h-[70vh] max-w-full object-contain rounded-lg"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
