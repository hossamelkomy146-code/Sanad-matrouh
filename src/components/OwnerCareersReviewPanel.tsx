import { useEffect, useMemo, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  Briefcase,
  CheckCircle2,
  Download,
  Eye,
  FileText,
  IdCard,
  Loader2,
  MapPin,
  MessageCircle,
  Phone,
  Search,
  Send,
  Trash2,
  UserPlus,
  Users,
  Wrench,
  X,
  XCircle,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  getStaffRoleLabel,
  HR_SCREENING_RECOMMENDATION_META,
  JOB_APPLICATION_STATUS_META,
  STAFF_SHIFT_LABELS,
  SUPERVISOR_SCOPES_META,
  type HrScreeningRecommendation,
  type JobApplication,
  type JobApplicationStatus,
  type JobApplicationTrack,
  type StaffShiftType,
  type SupervisorRole,
  type SupervisorScope,
} from '../types';
import { logAdminAction } from '../utils/adminAuditLog';
import { sendSanadNotification } from '../utils/sanadNotifications';
import { buildWhatsAppUrl } from '../utils/whatsappMessages';

function emailToId(email: string): string {
  return email.trim().toLowerCase().replace(/[^a-z0-9]/g, '_');
}

function mapAdminJobRoleToSupervisorRole(roleId: string): SupervisorRole {
  switch (roleId) {
    case 'customer_service':
      return 'customer_service';
    case 'department_supervisor':
      return 'scoped';
    case 'supervision_manager':
      return 'general';
    case 'financial_manager':
      return 'cfo';
    case 'hr_specialist':
      return 'internal_hr';
    default:
      return 'scoped';
  }
}

interface OwnerCareersReviewPanelProps {
  ownerUid: string;
  ownerName: string;
  onPendingCountChange?: (count: number) => void;
}

function formatArabicDate(val: unknown): string {
  try {
    let ms = 0;
    if (
      val &&
      typeof val === 'object' &&
      'toMillis' in val &&
      typeof (val as { toMillis: unknown }).toMillis === 'function'
    ) {
      ms = (val as { toMillis: () => number }).toMillis();
    }
    if (!ms) return 'الآن';
    return new Intl.DateTimeFormat('ar-EG', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ms));
  } catch {
    return 'الآن';
  }
}

export function OwnerCareersReviewPanel({
  ownerUid,
  ownerName,
  onPendingCountChange,
}: OwnerCareersReviewPanelProps) {
  const [applications, setApplications] = useState<JobApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [trackFilter, setTrackFilter] = useState<'all' | JobApplicationTrack>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | JobApplicationStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [lightboxImage, setLightboxImage] = useState<{ src: string; title: string } | null>(null);

  // One-click onboarding modal state
  const [onboardingApp, setOnboardingApp] = useState<JobApplication | null>(null);
  const [onboardEmail, setOnboardEmail] = useState('');
  const [onboardRole, setOnboardRole] = useState<SupervisorRole>('customer_service');
  const [onboardScopes, setOnboardScopes] = useState<SupervisorScope[]>(['store_ops']);
  const [onboardShiftType, setOnboardShiftType] = useState<StaffShiftType>('morning');
  const [onboardShiftHours, setOnboardShiftHours] = useState('09:00 ص - 05:00 م');
  const [onboardBusy, setOnboardBusy] = useState(false);
  const [onboardErr, setOnboardErr] = useState<string | null>(null);

  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, 'jobApplications'),
      (snap) => {
        const list: JobApplication[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<JobApplication, 'id'>) }))
          .sort((a, b) => {
            const ta = (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            const tb = (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            return tb - ta;
          });
        setApplications(list);
        setLoading(false);
      },
      (err) => {
        setLoading(false);
        handleFirestoreError(err, OperationType.LIST, 'jobApplications');
      }
    );
    return () => unsub();
  }, []);

  const stats = useMemo(() => {
    let pending = 0;
    let serviceCount = 0;
    let adminCount = 0;
    let accepted = 0;
    for (const app of applications) {
      if (app.status === 'pending' || app.status === 'under_review') pending += 1;
      if (app.track === 'service_field') serviceCount += 1;
      else adminCount += 1;
      if (app.status === 'accepted') accepted += 1;
    }
    return { total: applications.length, pending, serviceCount, adminCount, accepted };
  }, [applications]);

  useEffect(() => {
    onPendingCountChange?.(stats.pending);
  }, [stats.pending, onPendingCountChange]);

  const filteredApps = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return applications.filter((app) => {
      if (trackFilter !== 'all' && app.track !== trackFilter) return false;
      if (statusFilter !== 'all' && app.status !== statusFilter) return false;
      if (!q) return true;
      return (
        app.fullName.toLowerCase().includes(q) ||
        app.phone.toLowerCase().includes(q) ||
        app.roleLabel.toLowerCase().includes(q) ||
        app.applicationNumber.toLowerCase().includes(q) ||
        app.address.toLowerCase().includes(q)
      );
    });
  }, [applications, trackFilter, statusFilter, searchQuery]);

  async function handleOwnerDecision(app: JobApplication, nextStatus: JobApplicationStatus) {
    const draft = (replyDrafts[app.id] ?? app.ownerReply ?? '').trim().slice(0, 600);
    const defaultReply =
      draft ||
      (nextStatus === 'accepted'
        ? 'تم قبول طلبك مبدئياً للانضمام إلى فريق سند! سيتم التواصل معك هاتفياً لتحديد موعد المقابلة واستكمال الإجراءات.'
        : nextStatus === 'under_review'
          ? 'طلبك قيد الدراسة حالياً من قِبل الإدارة وسيتم الرد عليك قريباً.'
          : 'شكراً لتقدمك لشركة سند. نعتذر عن عدم إمكانية القبول في الوقت الحالي وسنحتفظ ببياناتك للفرص القادمة.');

    try {
      setSavingId(app.id);
      await updateDoc(doc(db, 'jobApplications', app.id), {
        status: nextStatus,
        ownerReply: defaultReply,
        reviewedByName: (ownerName || 'المالك').slice(0, 120),
        updatedAt: serverTimestamp(),
      });

      const statusLabel = JOB_APPLICATION_STATUS_META[nextStatus].labelAr;
      void sendSanadNotification({
        recipientUid: app.applicantUid,
        senderUid: ownerUid,
        category: 'system',
        title: `تحديث على طلب التوظيف (${app.applicationNumber}): ${statusLabel}`,
        body: defaultReply.slice(0, 380),
        targetPage: 'careers',
        targetTab: 'my_applications',
        refId: app.id,
      });
      void logAdminAction({
        category: 'careers',
        action: `قرار توظيف (${statusLabel})`,
        summary: `حدّث ${ownerName} حالة طلب ${app.fullName} (${app.roleLabel}) إلى "${statusLabel}"`,
        targetId: app.id,
        targetLabel: app.fullName,
        actorUid: ownerUid,
        actorName: ownerName,
        actorRole: 'owner',
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `jobApplications/${app.id}`);
    } finally {
      setSavingId(null);
    }
  }

  function openOnboardingModal(app: JobApplication) {
    setOnboardingApp(app);
    setOnboardEmail(app.onboardedEmail || '');
    setOnboardRole(mapAdminJobRoleToSupervisorRole(app.roleId));
    setOnboardScopes(['store_ops']);
    setOnboardShiftType('morning');
    setOnboardShiftHours('09:00 ص - 05:00 م');
    setOnboardErr(null);
  }

  async function handleConfirmOnboarding(e: React.FormEvent) {
    e.preventDefault();
    if (!onboardingApp) return;
    const cleanEmail = onboardEmail.trim().toLowerCase();
    if (!cleanEmail.includes('@') || cleanEmail.length < 5) {
      setOnboardErr('يرجى إدخال البريد الإلكتروني (Google) الخاص بالموظف بشكل صحيح.');
      return;
    }
    if (onboardRole === 'scoped' && onboardScopes.length === 0) {
      setOnboardErr('يرجى اختيار خدمة واحدة على الأقل لمشرف القسم.');
      return;
    }
    setOnboardBusy(true);
    setOnboardErr(null);
    const supId = emailToId(cleanEmail);
    try {
      await setDoc(doc(db, 'supervisors', supId), {
        email: cleanEmail,
        name: onboardingApp.fullName.trim().slice(0, 120),
        role: onboardRole,
        scopes: onboardRole === 'scoped' ? onboardScopes : [],
        active: true,
        shiftType: onboardShiftType,
        shiftHours: onboardShiftHours.trim().slice(0, 80),
        shiftDays: 'السبت - الخميس',
        jobTitle: onboardingApp.roleLabel.slice(0, 100),
        addedBy: ownerUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const welcomeReply =
        (replyDrafts[onboardingApp.id] || onboardingApp.ownerReply || '').trim() ||
        `مبروك! تم قبولك وتفعيل حسابك الإداري في فريق سند بوظيفة (${getStaffRoleLabel(onboardRole)}). يمكنك الدخول الآن بنفس بريدك الإلكتروني (${cleanEmail}).`;

      await updateDoc(doc(db, 'jobApplications', onboardingApp.id), {
        status: 'accepted',
        ownerReply: welcomeReply.slice(0, 600),
        reviewedByName: (ownerName || 'المالك').slice(0, 120),
        onboardedEmail: cleanEmail.slice(0, 160),
        onboardedRole: onboardRole,
        onboardedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      void sendSanadNotification({
        recipientUid: onboardingApp.applicantUid,
        senderUid: ownerUid,
        category: 'system',
        title: `تم تعيينك وتفعيل صلاحيتك في فريق سند (${getStaffRoleLabel(onboardRole)})`,
        body: welcomeReply.slice(0, 380),
        targetPage: 'careers',
        targetTab: 'my_applications',
        refId: onboardingApp.id,
      });

      void logAdminAction({
        category: 'careers',
        action: 'تعيين وتفعيل فوري لموظف جديد',
        summary: `تم تفعيل ${onboardingApp.fullName} (${cleanEmail}) مباشرة في الفريق بدور "${getStaffRoleLabel(onboardRole)}"`,
        targetId: supId,
        targetLabel: onboardingApp.fullName,
        actorUid: ownerUid,
        actorName: ownerName,
        actorRole: 'owner',
      });

      setOnboardingApp(null);
    } catch (err) {
      setOnboardErr('تعذر تفعيل الحساب. تحقق من البريد الإلكتروني وصلاحيات Firestore.');
      handleFirestoreError(err, OperationType.WRITE, `supervisors/${supId}`);
    } finally {
      setOnboardBusy(false);
    }
  }

  async function handleDeleteApplication(app: JobApplication) {
    try {
      setSavingId(app.id);
      await deleteDoc(doc(db, 'jobApplications', app.id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `jobApplications/${app.id}`);
    } finally {
      setSavingId(null);
    }
  }

  function handleDownloadCv(app: JobApplication) {
    if (!app.cvDataUrl) return;
    const link = document.createElement('a');
    link.href = app.cvDataUrl;
    link.download = app.cvFileName || `${app.applicationNumber}-CV`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  return (
    <div dir="rtl" className="space-y-4">
      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
        <div className="bg-white border border-slate-200 rounded-xl p-3.5">
          <div className="text-[11px] font-semibold text-slate-500">إجمالي الطلبات</div>
          <div className="font-mono-nums text-xl font-extrabold text-[#13202C] mt-0.5">
            {stats.total}
          </div>
        </div>
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-3.5">
          <div className="text-[11px] font-semibold text-amber-800">بانتظار الرد</div>
          <div className="font-mono-nums text-xl font-extrabold text-amber-900 mt-0.5">
            {stats.pending}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-3.5">
          <div className="text-[11px] font-semibold text-slate-500">وظائف الخدمات</div>
          <div className="font-mono-nums text-xl font-extrabold text-[#C86D24] mt-0.5">
            {stats.serviceCount}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-3.5">
          <div className="text-[11px] font-semibold text-slate-500">الوظائف الإدارية</div>
          <div className="font-mono-nums text-xl font-extrabold text-emerald-700 mt-0.5">
            {stats.adminCount}
          </div>
        </div>
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3.5 col-span-2 sm:col-span-1">
          <div className="text-[11px] font-semibold text-emerald-800">مقبول مبدئياً</div>
          <div className="font-mono-nums text-xl font-extrabold text-emerald-900 mt-0.5">
            {stats.accepted}
          </div>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 flex-wrap">
          {(
            [
              { id: 'all', label: 'الكل', icon: Users },
              { id: 'service_field', label: 'وظائف الخدمات', icon: Wrench },
              { id: 'administrative', label: 'الوظائف الإدارية', icon: Briefcase },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = trackFilter === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTrackFilter(item.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#13202C] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | JobApplicationStatus)}
            className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-[#13202C]"
          >
            <option value="all">كل الحالات</option>
            <option value="pending">قيد الانتظار</option>
            <option value="under_review">جاري الدراسة</option>
            <option value="accepted">مقبول مبدئياً</option>
            <option value="rejected">مرفوض</option>
          </select>

          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="بحث بالاسم أو الرقم أو الوظيفة..."
              className="w-full pr-9 pl-3 py-1.5 rounded-lg border border-slate-300 text-xs text-[#13202C] focus:outline-none focus:ring-2 focus:ring-[#C86D24]"
            />
          </div>
        </div>
      </div>

      {/* Applications List */}
      {loading ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 flex items-center justify-center gap-2 text-slate-500 text-sm font-bold">
          <Loader2 className="w-5 h-5 animate-spin text-[#C86D24]" />
          <span>جاري تحميل طلبات التوظيف...</span>
        </div>
      ) : filteredApps.length === 0 ? (
        <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-10 text-center text-sm font-bold text-slate-500">
          لا توجد طلبات توظيف مطابقة للفلتر الحالي.
        </div>
      ) : (
        <div className="space-y-4">
          {filteredApps.map((app) => {
            const statusMeta = JOB_APPLICATION_STATUS_META[app.status];
            const draftValue = replyDrafts[app.id] ?? app.ownerReply ?? '';
            const waUrl = buildWhatsAppUrl(
              app.phone,
              `مرحباً ${app.fullName}، معك إدارة شركة سند بخصوص طلب التوظيف رقم ${app.applicationNumber} (${app.roleLabel}).`
            );

            return (
              <article
                key={app.id}
                className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-xs space-y-4"
              >
                {/* Top Meta Row */}
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono-nums text-xs font-extrabold text-slate-500">
                        {app.applicationNumber}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-md text-[11px] font-extrabold ${
                          app.track === 'administrative'
                            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                            : 'bg-amber-50 text-amber-900 border border-amber-200'
                        }`}
                      >
                        {app.track === 'administrative' ? 'وظيفة إدارية' : 'انضم لفريق سند (خدمات)'}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-md text-[11px] font-extrabold border ${statusMeta.bgClass} ${statusMeta.textClass}`}
                      >
                        {statusMeta.labelAr}
                      </span>
                      {app.hrRecommendation && app.hrRecommendation in HR_SCREENING_RECOMMENDATION_META && (
                        <span
                          className={`px-2 py-0.5 rounded-md text-[11px] font-extrabold border ${
                            HR_SCREENING_RECOMMENDATION_META[app.hrRecommendation as HrScreeningRecommendation].badgeClass
                          }`}
                        >
                          {HR_SCREENING_RECOMMENDATION_META[app.hrRecommendation as HrScreeningRecommendation].labelAr}
                        </span>
                      )}
                      {app.onboardedEmail && (
                        <span className="px-2 py-0.5 rounded-md text-[11px] font-extrabold bg-indigo-50 text-indigo-800 border border-indigo-200">
                          مُفعّل بالفريق ✓ ({app.onboardedEmail})
                        </span>
                      )}
                    </div>

                    {app.hrScreeningNote && (
                      <div className="text-[11px] text-slate-700 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 mt-1">
                        <strong>ملاحظة الفرز من HR ({app.hrScreenedByName || 'الموارد البشرية'}):</strong> {app.hrScreeningNote}
                      </div>
                    )}

                    <h3 className="font-display text-base font-extrabold text-[#13202C]">
                      {app.fullName}
                    </h3>
                    <div className="flex items-center gap-3 flex-wrap text-xs text-slate-600">
                      <span className="font-extrabold text-[#C86D24]">{app.roleLabel}</span>
                      <span>·</span>
                      <span className="font-mono-nums font-bold">{app.phone}</span>
                      {app.address && (
                        <>
                          <span>·</span>
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5 text-slate-400" />
                            {app.address}
                          </span>
                        </>
                      )}
                      <span>·</span>
                      <span className="text-slate-400">{formatArabicDate(app.createdAt)}</span>
                    </div>
                  </div>

                  {/* Quick Contact Actions */}
                  <div className="flex items-center gap-2 shrink-0">
                    <a
                      href={`tel:${app.phone}`}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-[#13202C] text-xs font-bold"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      <span>اتصال</span>
                    </a>
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-bold"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>واتساب</span>
                    </a>
                    <button
                      type="button"
                      disabled={savingId === app.id}
                      onClick={() => handleDeleteApplication(app)}
                      title="حذف الطلب"
                      className="p-2 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Notes if any */}
                {app.notes && (
                  <div className="rounded-xl bg-slate-50 border border-slate-200/80 px-3.5 py-2.5 text-xs text-slate-700">
                    <span className="font-extrabold text-[#13202C]">ملاحظات المتقدم: </span>
                    {app.notes}
                  </div>
                )}

                {/* Attachments: National ID (Front & Back) OR CV File */}
                {app.track === 'service_field' ? (
                  <div className="space-y-2">
                    <div className="text-xs font-extrabold text-[#13202C] flex items-center gap-1.5">
                      <IdCard className="w-4 h-4 text-[#C86D24]" />
                      <span>صور البطاقة الشخصية (وش وظهر)</span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {app.idFrontPhotoUrl && (
                        <button
                          type="button"
                          onClick={() =>
                            setLightboxImage({
                              src: app.idFrontPhotoUrl,
                              title: `وش البطاقة — ${app.fullName}`,
                            })
                          }
                          className="group relative rounded-xl overflow-hidden border border-slate-200 bg-slate-100 aspect-[16/10] cursor-pointer"
                        >
                          <img
                            src={app.idFrontPhotoUrl}
                            alt="وش البطاقة"
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                          />
                          <span className="absolute bottom-1 right-1 px-2 py-0.5 rounded bg-black/65 text-white text-[10px] font-bold">
                            وش البطاقة
                          </span>
                        </button>
                      )}
                      {app.idBackPhotoUrl && (
                        <button
                          type="button"
                          onClick={() =>
                            setLightboxImage({
                              src: app.idBackPhotoUrl,
                              title: `ظهر البطاقة — ${app.fullName}`,
                            })
                          }
                          className="group relative rounded-xl overflow-hidden border border-slate-200 bg-slate-100 aspect-[16/10] cursor-pointer"
                        >
                          <img
                            src={app.idBackPhotoUrl}
                            alt="ظهر البطاقة"
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                          />
                          <span className="absolute bottom-1 right-1 px-2 py-0.5 rounded bg-black/65 text-white text-[10px] font-bold">
                            ظهر البطاقة
                          </span>
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-emerald-700 text-white flex items-center justify-center shrink-0">
                        <FileText className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-[#13202C] truncate">
                          السيرة الذاتية: {app.cvFileName || 'ملف السيرة الذاتية'}
                        </div>
                        <div className="text-[11px] text-emerald-800">{app.cvMimeType || 'ملف مرفق'}</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {app.cvMimeType.startsWith('image/') && (
                        <button
                          type="button"
                          onClick={() =>
                            setLightboxImage({
                              src: app.cvDataUrl,
                              title: `السيرة الذاتية — ${app.fullName}`,
                            })
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-emerald-300 text-emerald-900 text-xs font-bold hover:bg-emerald-50 cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>معاينة</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDownloadCv(app)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>تحميل السيرة الذاتية</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Owner Official Reply & Status Decision */}
                <div className="rounded-2xl bg-[#F8F9FA] border border-slate-200 p-3.5 space-y-2.5">
                  <label className="block text-xs font-extrabold text-[#13202C]">
                    رد المالك الرسمي (يصل للمتقدم فوراً داخل التطبيق):
                  </label>
                  <textarea
                    rows={2}
                    value={draftValue}
                    onChange={(e) =>
                      setReplyDrafts((prev) => ({ ...prev, [app.id]: e.target.value }))
                    }
                    maxLength={600}
                    placeholder="اكتب الرد للمتقدم (موعد المقابلة، طلب تفاصيل إضافية، أو قرار القبول/الاعتذار)..."
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm text-[#13202C] focus:outline-none focus:ring-2 focus:ring-[#C86D24]"
                  />

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={savingId === app.id}
                      onClick={() => handleOwnerDecision(app, 'accepted')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-xs font-extrabold cursor-pointer"
                    >
                      {savingId === app.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      )}
                      <span>قبول وإرسال الرد</span>
                    </button>

                    <button
                      type="button"
                      disabled={savingId === app.id}
                      onClick={() => handleOwnerDecision(app, 'under_review')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-700 hover:bg-sky-800 disabled:opacity-60 text-white text-xs font-extrabold cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>قيد الدراسة وإرسال الرد</span>
                    </button>

                    <button
                      type="button"
                      disabled={savingId === app.id}
                      onClick={() => handleOwnerDecision(app, 'rejected')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-xs font-extrabold cursor-pointer"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>رفض وإرسال الرد</span>
                    </button>

                    {app.track === 'administrative' && !app.onboardedEmail && (
                      <button
                        type="button"
                        onClick={() => openOnboardingModal(app)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#13202C] hover:bg-slate-800 text-white text-xs font-extrabold cursor-pointer mr-auto"
                      >
                        <UserPlus className="w-3.5 h-3.5 text-amber-400" />
                        <span>تفعيل وتعيين فوري في الفريق</span>
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Fullscreen Image Lightbox for National ID / Image CV */}
      {lightboxImage && (
        <div
          dir="rtl"
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setLightboxImage(null)}
        >
          <div
            className="max-w-3xl w-full bg-white rounded-2xl overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
              <span className="font-display text-sm font-extrabold text-[#13202C]">
                {lightboxImage.title}
              </span>
              <button
                type="button"
                onClick={() => setLightboxImage(null)}
                className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-3 bg-slate-900 flex items-center justify-center max-h-[80dvh]">
              <img
                src={lightboxImage.src}
                alt={lightboxImage.title}
                className="max-h-[74dvh] max-w-full object-contain rounded-lg"
              />
            </div>
          </div>
        </div>
      )}

      {/* One-Click Staff Onboarding Modal */}
      {onboardingApp && (
        <div
          dir="rtl"
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setOnboardingApp(null)}
        >
          <form
            onSubmit={handleConfirmOnboarding}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl max-h-[90dvh] overflow-y-auto bg-white rounded-2xl border border-slate-200 shadow-2xl"
          >
            <div className="px-5 py-4 bg-[#13202C] text-white flex items-center justify-between">
              <div>
                <h3 className="text-sm font-extrabold">تفعيل وتعيين فوري في فريق سند</h3>
                <p className="text-[11px] text-slate-300 mt-0.5">
                  المتقدم: {onboardingApp.fullName} — {onboardingApp.roleLabel}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOnboardingApp(null)}
                className="p-1.5 rounded-lg text-slate-300 hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {onboardErr && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-800">
                  {onboardErr}
                </div>
              )}

              <div>
                <label className="block text-xs font-extrabold text-[#13202C] mb-1">
                  البريد الإلكتروني (Google) الذي سيسجل به الموظف الدخول *
                </label>
                <input
                  type="email"
                  required
                  dir="ltr"
                  value={onboardEmail}
                  onChange={(e) => setOnboardEmail(e.target.value)}
                  placeholder="employee@gmail.com"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-[#C86D24]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-extrabold text-[#13202C] mb-1">الدور الإداري</label>
                  <select
                    value={onboardRole}
                    onChange={(e) => setOnboardRole(e.target.value as SupervisorRole)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold"
                  >
                    <option value="customer_service">خدمة العملاء</option>
                    <option value="scoped">مشرف قسم (خدمات محددة)</option>
                    <option value="general">مشرف عام (مدير إشراف)</option>
                    <option value="cfo">المدير المالي (CFO)</option>
                    <option value="internal_hr">الموارد البشرية الداخلية (HR)</option>
                    <option value="ceo">المدير التنفيذي (CEO)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-extrabold text-[#13202C] mb-1">الشيفت المعتمد</label>
                  <select
                    value={onboardShiftType}
                    onChange={(e) => {
                      const v = e.target.value as StaffShiftType;
                      setOnboardShiftType(v);
                      setOnboardShiftHours(
                        v === 'morning'
                          ? '09:00 ص - 05:00 م'
                          : v === 'evening'
                          ? '05:00 م - 01:00 ص'
                          : 'شيفت كامل مرن'
                      );
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold"
                  >
                    {(Object.keys(STAFF_SHIFT_LABELS) as StaffShiftType[]).map((st) => (
                      <option key={st} value={st}>
                        {STAFF_SHIFT_LABELS[st]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-extrabold text-[#13202C] mb-1">ساعات العمل</label>
                <input
                  type="text"
                  maxLength={80}
                  value={onboardShiftHours}
                  onChange={(e) => setOnboardShiftHours(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                />
              </div>

              {onboardRole === 'scoped' && (
                <div>
                  <label className="block text-xs font-extrabold text-[#13202C] mb-1.5">
                    اختر الأقسام/الخدمات المُسندة للمشرف *
                  </label>
                  <div className="grid grid-cols-2 gap-1.5 max-h-48 overflow-y-auto p-2 rounded-xl bg-slate-50 border border-slate-200">
                    {SUPERVISOR_SCOPES_META.map((sc) => {
                      const checked = onboardScopes.includes(sc.id);
                      return (
                        <label
                          key={sc.id}
                          className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer border ${
                            checked
                              ? 'bg-amber-50 border-[#C86D24] text-[#13202C]'
                              : 'bg-white border-slate-200 text-slate-600'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setOnboardScopes((prev) =>
                                prev.includes(sc.id) ? prev.filter((x) => x !== sc.id) : [...prev, sc.id]
                              )
                            }
                          />
                          <span className="truncate">{sc.labelAr}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setOnboardingApp(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={onboardBusy}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-xs font-extrabold cursor-pointer"
                >
                  {onboardBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <UserPlus className="w-3.5 h-3.5" />}
                  <span>تأكيد التعيين وتفعيل الحساب فوراً</span>
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
