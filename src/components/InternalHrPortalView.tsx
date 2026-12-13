import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  CalendarDays,
  CheckCircle2,
  Clock,
  FileImage,
  Loader2,
  Save,
  Star,
  Trash2,
  UserCheck,
  Users,
  XCircle,
} from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  type CourierHrAdjustment,
  getEffectiveStaffRole,
  getStaffRoleLabel,
  STAFF_HR_ACTION_LABELS,
  STAFF_LEAVE_TYPE_LABELS,
  STAFF_SHIFT_LABELS,
  type StaffHrAction,
  type StaffHrActionType,
  type StaffLeaveRequest,
  type StaffShiftLog,
  type StaffShiftType,
  type Supervisor,
} from '../types';
import { formatEGP } from '../utils/pricing';
import { logAdminAction } from '../utils/adminAuditLog';
import { AdminAuditAndKpisPanel } from './AdminAuditAndKpisPanel';
import { HrCareersScreeningPanel } from './HrCareersScreeningPanel';
import { StaffLeaveRequestModal } from './StaffLeaveRequestModal';
import { StaffOperationsHubPanel } from './StaffOperationsHubPanel';
import { StaffShiftStatusBar } from './StaffShiftStatusBar';

interface InternalHrPortalViewProps {
  userUid: string;
  userEmail: string;
  userDisplayName: string;
  isSiteOwner: boolean;
  isCeo: boolean;
  staffProfile: Supervisor | null;
  onBackToStore: () => void;
}

export function InternalHrPortalView({
  userUid,
  userEmail,
  userDisplayName,
  isSiteOwner,
  isCeo,
  staffProfile,
  onBackToStore,
}: InternalHrPortalViewProps) {
  const [activeTab, setActiveTab] = useState<
    'leaves' | 'courier_hr' | 'shifts' | 'attendance' | 'actions' | 'careers' | 'ops' | 'kpis'
  >('leaves');
  const [staffList, setStaffList] = useState<Supervisor[]>([]);
  const [leaveRequests, setLeaveRequests] = useState<StaffLeaveRequest[]>([]);
  const [hrActions, setHrActions] = useState<StaffHrAction[]>([]);
  const [shiftLogs, setShiftLogs] = useState<StaffShiftLog[]>([]);
  const [courierAdjustments, setCourierAdjustments] = useState<CourierHrAdjustment[]>([]);
  const [courierAdjNotes, setCourierAdjNotes] = useState<Record<string, string>>({});
  const [processingCourierAdjId, setProcessingCourierAdjId] = useState<string | null>(null);
  const [courierAdjFilter, setCourierAdjFilter] = useState<'pending_hr' | 'all'>('pending_hr');
  const [loading, setLoading] = useState(true);

  // Leave approval state
  const [leaveFilter, setLeaveFilter] = useState<'pending' | 'all'>('pending');
  const [decisionNotes, setDecisionNotes] = useState<Record<string, string>>({});
  const [processingLeaveId, setProcessingLeaveId] = useState<string | null>(null);
  const [previewImg, setPreviewImg] = useState<string | null>(null);

  // Shift inline editor drafts
  const [shiftDrafts, setShiftDrafts] = useState<
    Record<string, { shiftType: StaffShiftType; shiftHours: string; shiftDays: string; jobTitle: string }>
  >({});
  const [savingShiftId, setSavingShiftId] = useState<string | null>(null);
  const [savedShiftId, setSavedShiftId] = useState<string | null>(null);

  // HR Actions (Incentives / Evaluations / Promotions / Warnings)
  const [targetStaffId, setTargetStaffId] = useState('');
  const [actionType, setActionType] = useState<StaffHrActionType>('incentive');
  const [actionTitle, setActionTitle] = useState('');
  const [actionDetails, setActionDetails] = useState('');
  const [actionAmount, setActionAmount] = useState('');
  const [actionRating, setActionRating] = useState('5');
  const [actionNewTitle, setActionNewTitle] = useState('');
  const [actionPeriod, setActionPeriod] = useState('');
  const [savingAction, setSavingAction] = useState(false);
  const [actionFilterStaff, setActionFilterStaff] = useState('all');

  // Own leave modal (Internal HR requests leave directly from Site Owner)
  const [leaveModalOpen, setLeaveModalOpen] = useState(false);

  useEffect(() => {
    const unsubStaff = onSnapshot(
      collection(db, 'supervisors'),
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Supervisor, 'id'>),
        }));
        setStaffList(list);
        setLoading(false);
      },
      (err) => {
        setLoading(false);
        handleFirestoreError(err, OperationType.LIST, 'supervisors');
      }
    );

    // Internal HR reads leaves targeted to 'internal_hr'; Site Owner sees all leaves
    const leavesQuery = isSiteOwner
      ? collection(db, 'staffLeaveRequests')
      : query(collection(db, 'staffLeaveRequests'), where('approverTarget', '==', 'internal_hr'));

    const unsubLeaves = onSnapshot(
      leavesQuery,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<StaffLeaveRequest, 'id'>) }))
          .sort((a, b) => {
            const ta = (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            const tb = (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            return tb - ta;
          });
        setLeaveRequests(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'staffLeaveRequests')
    );

    const unsubActions = onSnapshot(
      collection(db, 'staffHrActions'),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<StaffHrAction, 'id'>) }))
          .sort((a, b) => {
            const ta = (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            const tb = (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            return tb - ta;
          });
        setHrActions(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'staffHrActions')
    );

    const unsubShiftLogs = onSnapshot(
      collection(db, 'staffShiftLogs'),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<StaffShiftLog, 'id'>) }))
          .sort((a, b) => {
            const ta = (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            const tb = (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            return tb - ta;
          });
        setShiftLogs(list);
      },
      () => {}
    );

    const unsubCourierAdj = onSnapshot(
      collection(db, 'courierHrAdjustments'),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<CourierHrAdjustment, 'id'>) }))
          .sort((a, b) => {
            const ta = (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            const tb = (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            return tb - ta;
          });
        setCourierAdjustments(list);
      },
      () => {}
    );

    return () => {
      unsubStaff();
      unsubLeaves();
      unsubActions();
      unsubShiftLogs();
      unsubCourierAdj();
    };
  }, [isSiteOwner]);

  // Staff managed by Internal HR: Scoped Supervisors, Customer Service, and General Supervisor (shifts/records)
  const managedStaff = useMemo(
    () =>
      staffList.filter((s) => {
        const r = getEffectiveStaffRole(s);
        return r === 'scoped' || r === 'customer_service' || r === 'general';
      }),
    [staffList]
  );

  const visibleLeaves = useMemo(
    () =>
      leaveRequests.filter((l) => {
        if (leaveFilter === 'pending' && l.status !== 'pending') return false;
        return true;
      }),
    [leaveRequests, leaveFilter]
  );

  const pendingLeavesCount = leaveRequests.filter((l) => l.status === 'pending').length;
  const morningCount = managedStaff.filter((s) => s.active !== false && s.shiftType === 'morning').length;
  const eveningCount = managedStaff.filter((s) => s.active !== false && s.shiftType === 'evening').length;
  const totalIncentivesEgp = hrActions
    .filter((a) => a.actionType === 'incentive')
    .reduce((sum, a) => sum + (a.amountEgp ?? 0), 0);

  const handleLeaveDecision = async (leave: StaffLeaveRequest, status: 'approved' | 'rejected') => {
    setProcessingLeaveId(leave.id);
    const note = (decisionNotes[leave.id] ?? '').trim().slice(0, 400);
    const path = `staffLeaveRequests/${leave.id}`;
    try {
      await updateDoc(doc(db, 'staffLeaveRequests', leave.id), {
        status,
        decisionNote: note,
        reviewedByUid: userUid,
        reviewedByName: (staffProfile?.name || userDisplayName || 'الموارد البشرية').slice(0, 120),
        reviewedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      void logAdminAction({
        category: 'hr',
        action: status === 'approved' ? 'الموافقة على إجازة موظف' : 'رفض طلب إجازة موظف',
        summary: `${status === 'approved' ? 'تمت الموافقة على' : 'تم رفض'} طلب إجازة ${leave.staffName} (${leave.startDate} — ${leave.durationDays} يوم)`,
        targetId: leave.id,
        targetLabel: leave.staffName,
        actorUid: userUid,
        actorName: staffProfile?.name || userDisplayName || 'الموارد البشرية',
        actorRole: isSiteOwner ? 'owner' : isCeo ? 'ceo' : 'internal_hr',
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    } finally {
      setProcessingLeaveId(null);
    }
  };

  const pendingCourierAdjCount = courierAdjustments.filter((a) => a.status === 'pending_hr').length;

  const handleCourierAdjustmentDecision = async (
    adj: CourierHrAdjustment,
    status: 'approved' | 'rejected'
  ) => {
    setProcessingCourierAdjId(adj.id);
    const note = (courierAdjNotes[adj.id] ?? '').trim().slice(0, 400);
    const path = `courierHrAdjustments/${adj.id}`;
    try {
      await updateDoc(doc(db, 'courierHrAdjustments', adj.id), {
        status,
        hrDecisionNote: note,
        hrReviewedByUid: userUid,
        hrReviewedByName: (staffProfile?.name || userDisplayName || 'الموارد البشرية').slice(0, 120),
        hrReviewedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      void logAdminAction({
        category: 'hr',
        action:
          status === 'approved'
            ? `اعتماد ${adj.type === 'incentive' ? 'حافز' : 'خصم'} لمندوب توصيل`
            : `رفض ${adj.type === 'incentive' ? 'حافز' : 'خصم'} لمندوب توصيل`,
        summary: `${adj.courierName} — ${formatEGP(adj.amountEgp)} (مرفوع من ${adj.submittedByName})`,
        targetId: adj.id,
        targetLabel: adj.courierName,
        actorUid: userUid,
        actorName: staffProfile?.name || userDisplayName || 'الموارد البشرية',
        actorRole: isSiteOwner ? 'owner' : isCeo ? 'ceo' : 'internal_hr',
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    } finally {
      setProcessingCourierAdjId(null);
    }
  };

  const getShiftDraft = (sup: Supervisor) =>
    shiftDrafts[sup.id] ?? {
      shiftType: sup.shiftType ?? 'morning',
      shiftHours: sup.shiftHours ?? '09:00 ص - 05:00 م',
      shiftDays: sup.shiftDays ?? 'السبت - الخميس',
      jobTitle: sup.jobTitle ?? '',
    };

  const handleSaveShift = async (sup: Supervisor) => {
    const draft = getShiftDraft(sup);
    setSavingShiftId(sup.id);
    const path = `supervisors/${sup.id}`;
    try {
      await updateDoc(doc(db, 'supervisors', sup.id), {
        shiftType: draft.shiftType,
        shiftHours: draft.shiftHours.trim().slice(0, 80),
        shiftDays: draft.shiftDays.trim().slice(0, 80),
        jobTitle: draft.jobTitle.trim().slice(0, 100),
        updatedAt: serverTimestamp(),
      });
      void logAdminAction({
        category: 'staff_roles',
        action: 'تعديل شيفت ومسمى موظف',
        summary: `تم تحديث شيفت ${sup.name} إلى ${STAFF_SHIFT_LABELS[draft.shiftType]} (${draft.shiftHours.trim()})`,
        targetId: sup.id,
        targetLabel: sup.name,
        actorUid: userUid,
        actorName: staffProfile?.name || userDisplayName || 'الموارد البشرية',
        actorRole: isSiteOwner ? 'owner' : isCeo ? 'ceo' : 'internal_hr',
      });
      setSavedShiftId(sup.id);
      setTimeout(() => setSavedShiftId((cur) => (cur === sup.id ? null : cur)), 2500);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    } finally {
      setSavingShiftId(null);
    }
  };

  const handleCreateHrAction = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = managedStaff.find((s) => s.id === targetStaffId);
    if (!target || actionTitle.trim().length < 2) return;

    setSavingAction(true);
    const actionId = `hr_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const path = `staffHrActions/${actionId}`;
    const createdByRole: StaffHrAction['createdByRole'] = isSiteOwner
      ? 'owner'
      : isCeo
      ? 'ceo'
      : 'internal_hr';

    const payload: Record<string, unknown> = {
      staffDocId: target.id,
      staffName: target.name.slice(0, 120),
      staffEmail: target.email.toLowerCase().slice(0, 160),
      staffRole: getEffectiveStaffRole(target),
      actionType,
      title: actionTitle.trim().slice(0, 140),
      details: actionDetails.trim().slice(0, 800),
      periodLabel: actionPeriod.trim().slice(0, 60),
      createdByUid: userUid,
      createdByName: (staffProfile?.name || userDisplayName || 'الموارد البشرية').slice(0, 120),
      createdByRole,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    if (actionType === 'incentive') {
      const amt = Math.max(0, Math.min(100000, Number(actionAmount) || 0));
      payload.amountEgp = amt;
    }
    if (actionType === 'evaluation') {
      payload.ratingScore = Math.max(1, Math.min(5, Math.round(Number(actionRating) || 5)));
    }
    if (actionType === 'promotion' && actionNewTitle.trim()) {
      payload.newTitle = actionNewTitle.trim().slice(0, 100);
    }

    try {
      await setDoc(doc(db, 'staffHrActions', actionId), payload);
      // If promotion specifies a new job title, sync jobTitle on staff profile automatically
      if (actionType === 'promotion' && actionNewTitle.trim()) {
        await updateDoc(doc(db, 'supervisors', target.id), {
          jobTitle: actionNewTitle.trim().slice(0, 100),
          updatedAt: serverTimestamp(),
        });
      }
      void logAdminAction({
        category: 'hr',
        action: `إجراء HR: ${STAFF_HR_ACTION_LABELS[actionType]}`,
        summary: `تم تسجيل "${actionTitle.trim()}" للموظف ${target.name}`,
        targetId: target.id,
        targetLabel: target.name,
        actorUid: userUid,
        actorName: staffProfile?.name || userDisplayName || 'الموارد البشرية',
        actorRole: createdByRole,
      });
      setActionTitle('');
      setActionDetails('');
      setActionAmount('');
      setActionNewTitle('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    } finally {
      setSavingAction(false);
    }
  };

  const handleDeleteHrAction = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'staffHrActions', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `staffHrActions/${id}`);
    }
  };

  const filteredActions = useMemo(
    () =>
      actionFilterStaff === 'all'
        ? hrActions
        : hrActions.filter((a) => a.staffDocId === actionFilterStaff),
    [hrActions, actionFilterStaff]
  );

  return (
    <div dir="rtl" className="max-w-[1400px] mx-auto px-4 py-6 space-y-5">
      {/* Header */}
      <div className="bg-white rounded-2xl border border-slate-200 px-6 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-indigo-900 text-white flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">إدارة الموارد البشرية وشؤون العاملين (HR)</h1>
            <p className="text-xs text-slate-600 mt-0.5">
              الإجازات · تنظيم الشيفتات الصباحية والمسائية · الحوافز · التقييمات · الترقيات لفريق المشرفين وخدمة العملاء
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {staffProfile && !isSiteOwner && (
            <button
              type="button"
              onClick={() => setLeaveModalOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-semibold transition-colors whitespace-nowrap"
            >
              <CalendarDays className="w-4 h-4" />
              <span>طلب إجازة للمالك</span>
            </button>
          )}
          <button
            type="button"
            onClick={onBackToStore}
            className="px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 whitespace-nowrap"
          >
            العودة للمتجر
          </button>
        </div>
      </div>

      {/* Live Shift Check-In & Handover Bar */}
      <StaffShiftStatusBar
        userUid={userUid}
        userEmail={userEmail}
        userDisplayName={userDisplayName}
        staffProfile={staffProfile}
        isSiteOwner={isSiteOwner}
      />

      {/* KPI Summary Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-xs text-slate-500">إجمالي المشرفين وخدمة العملاء</div>
          <div className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">{managedStaff.length}</div>
          <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
            نشط: {managedStaff.filter((s) => s.active !== false).length}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-xs text-slate-500">طلبات إجازات بانتظار القرار</div>
          <div className="text-2xl font-bold text-amber-700 mt-1 tabular-nums">{pendingLeavesCount}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">من المشرفين وخدمة العملاء</div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-xs text-slate-500">توزيع الشيفتات</div>
          <div className="text-base font-bold text-slate-900 mt-1.5 tabular-nums">
            صباحي: {morningCount} · مسائي: {eveningCount}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            متواجدون بالشيفت الآن: {shiftLogs.filter((l) => l.status === 'active').length}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-xs text-slate-500">إجمالي الحوافز المسجلة</div>
          <div className="text-2xl font-bold text-emerald-700 mt-1 tabular-nums">
            {totalIncentivesEgp.toLocaleString('ar-EG')} ج.م
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">{hrActions.length} قرار إداري</div>
        </div>
      </div>

      {/* Segmented Tabs */}
      <div className="flex flex-wrap items-center gap-2 bg-white p-2 rounded-2xl border border-slate-200">
        {(
          [
            ['leaves', `طلبات الإجازات (${pendingLeavesCount})`],
            ['courier_hr', `حوافز وخصومات الدليفري (${pendingCourierAdjCount})`],
            ['attendance', `الحضور وتسليم الشيفت (${shiftLogs.length})`],
            ['shifts', `تنظيم الشيفتات (${managedStaff.length})`],
            ['actions', `الحوافز والتقييمات (${hrActions.length})`],
            ['careers', 'طلبات التوظيف (فرز أولي)'],
            ['ops', 'المهام والتعميمات'],
            ['kpis', 'مؤشرات أداء الفريق'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setActiveTab(id)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === id
                ? 'bg-indigo-900 text-white'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-500 flex flex-col items-center gap-2">
          <Loader2 className="w-6 h-6 animate-spin text-indigo-700" />
          <span className="text-xs">جارٍ تحميل بيانات الموارد البشرية...</span>
        </div>
      ) : (
        <>
          {/* Tab 1: Leave Requests Approval */}
          {activeTab === 'leaves' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-base font-bold text-slate-900">
                  مراجعة واعتماد إجازات المشرفين وخدمة العملاء
                </h2>
                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => setLeaveFilter('pending')}
                    className={`px-3 py-1.5 rounded-md ${
                      leaveFilter === 'pending' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    قيد المراجعة ({pendingLeavesCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => setLeaveFilter('all')}
                    className={`px-3 py-1.5 rounded-md ${
                      leaveFilter === 'all' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    الكل ({leaveRequests.length})
                  </button>
                </div>
              </div>

              {visibleLeaves.length === 0 ? (
                <div className="py-10 text-center text-sm text-slate-500">
                  <CalendarDays className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                  لا توجد طلبات إجازة في هذا القسم حالياً.
                </div>
              ) : (
                <div className="space-y-3">
                  {visibleLeaves.map((leave) => (
                    <div
                      key={leave.id}
                      className="p-4 rounded-xl border border-slate-200 bg-slate-50/40 space-y-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="text-sm font-bold text-slate-900">
                            {leave.staffName} ·{' '}
                            <span className="text-indigo-800">{getStaffRoleLabel(leave.staffRole)}</span>
                          </div>
                          <div className="text-xs text-slate-600 mt-1">
                            {STAFF_LEAVE_TYPE_LABELS[leave.leaveType]} · البداية:{' '}
                            <span className="font-mono tabular-nums font-semibold">{leave.startDate}</span> ({leave.dayName}) · المدة:{' '}
                            <strong className="tabular-nums">{leave.durationDays} يوم</strong>
                          </div>
                        </div>
                        <div className="text-xs font-bold">
                          {leave.status === 'pending' && <span className="text-amber-700">قيد المراجعة</span>}
                          {leave.status === 'approved' && <span className="text-emerald-700">تمت الموافقة</span>}
                          {leave.status === 'rejected' && <span className="text-rose-700">مرفوض</span>}
                        </div>
                      </div>

                      <p className="text-xs text-slate-700 bg-white p-3 rounded-lg border border-slate-200">
                        {leave.reason}
                      </p>

                      {leave.attachmentUrl && (
                        <div>
                          <button
                            type="button"
                            onClick={() => setPreviewImg(leave.attachmentUrl || null)}
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-700 hover:underline"
                          >
                            <FileImage className="w-4 h-4" />
                            <span>عرض صورة المستند / التقرير المرفق</span>
                          </button>
                        </div>
                      )}

                      {leave.status === 'pending' ? (
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <input
                            type="text"
                            value={decisionNotes[leave.id] ?? ''}
                            onChange={(e) =>
                              setDecisionNotes((prev) => ({ ...prev, [leave.id]: e.target.value }))
                            }
                            placeholder="ملاحظة قرار الموارد البشرية (اختياري)..."
                            className="flex-1 min-w-[200px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                          />
                          <button
                            type="button"
                            disabled={processingLeaveId === leave.id}
                            onClick={() => handleLeaveDecision(leave, 'approved')}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                            <span>موافقة</span>
                          </button>
                          <button
                            type="button"
                            disabled={processingLeaveId === leave.id}
                            onClick={() => handleLeaveDecision(leave, 'rejected')}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-semibold"
                          >
                            <XCircle className="w-4 h-4" />
                            <span>رفض</span>
                          </button>
                        </div>
                      ) : (
                        leave.decisionNote && (
                          <div className="text-xs text-slate-600">
                            <strong>قرار {leave.reviewedByName}:</strong> {leave.decisionNote}
                          </div>
                        )
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Tab 2: Shift Scheduling & Staff Roster */}
          {activeTab === 'shifts' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
              <h2 className="text-base font-bold text-slate-900">
                تنظيم الشيفتات (صباحي / مسائي) والمسميات الوظيفية
              </h2>
              {managedStaff.length === 0 ? (
                <div className="py-10 text-center text-sm text-slate-500">
                  لا يوجد مشرفون أو موظفو خدمة عملاء مسجلون حالياً.
                </div>
              ) : (
                <div className="space-y-3">
                  {managedStaff.map((sup) => {
                    const draft = getShiftDraft(sup);
                    const isSuspended = sup.active === false;
                    return (
                      <div
                        key={sup.id}
                        className="p-4 rounded-xl border border-slate-200 bg-slate-50/40 space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="text-sm font-bold text-slate-900">
                              {sup.name} ·{' '}
                              <span className="text-indigo-800">{getStaffRoleLabel(sup.role)}</span>
                            </div>
                            <div className="text-xs text-slate-500">{sup.email}</div>
                          </div>
                          <div className="text-xs font-semibold">
                            {isSuspended ? (
                              <span className="text-rose-700">حساب موقوف مؤقتاً</span>
                            ) : (
                              <span className="text-emerald-700 flex items-center gap-1">
                                <UserCheck className="w-3.5 h-3.5" /> نشط على رأس العمل
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                              الفترة / الشيفت
                            </label>
                            <select
                              value={draft.shiftType}
                              onChange={(e) =>
                                setShiftDrafts((prev) => ({
                                  ...prev,
                                  [sup.id]: { ...draft, shiftType: e.target.value as StaffShiftType },
                                }))
                              }
                              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold"
                            >
                              {(Object.keys(STAFF_SHIFT_LABELS) as StaffShiftType[]).map((k) => (
                                <option key={k} value={k}>
                                  {STAFF_SHIFT_LABELS[k]}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                              مواعيد العمل
                            </label>
                            <input
                              type="text"
                              value={draft.shiftHours}
                              onChange={(e) =>
                                setShiftDrafts((prev) => ({
                                  ...prev,
                                  [sup.id]: { ...draft, shiftHours: e.target.value },
                                }))
                              }
                              placeholder="09:00 ص - 05:00 م"
                              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                              أيام العمل
                            </label>
                            <input
                              type="text"
                              value={draft.shiftDays}
                              onChange={(e) =>
                                setShiftDrafts((prev) => ({
                                  ...prev,
                                  [sup.id]: { ...draft, shiftDays: e.target.value },
                                }))
                              }
                              placeholder="السبت - الخميس"
                              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                              المسمى الوظيفي
                            </label>
                            <input
                              type="text"
                              value={draft.jobTitle}
                              onChange={(e) =>
                                setShiftDrafts((prev) => ({
                                  ...prev,
                                  [sup.id]: { ...draft, jobTitle: e.target.value },
                                }))
                              }
                              placeholder="مشرف أول / ممثل خدمة عملاء"
                              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                            />
                          </div>
                        </div>

                        <div className="flex justify-end items-center gap-3">
                          {savedShiftId === sup.id && (
                            <span className="text-xs font-semibold text-emerald-700">تم حفظ الشيفت بنجاح</span>
                          )}
                          <button
                            type="button"
                            disabled={savingShiftId === sup.id}
                            onClick={() => handleSaveShift(sup)}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-800 hover:bg-indigo-900 disabled:opacity-50 text-white text-xs font-semibold"
                          >
                            {savingShiftId === sup.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Save className="w-3.5 h-3.5" />
                            )}
                            <span>حفظ الشيفت والمسمى</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Tab 3: Incentives, Evaluations, Promotions & HR Actions */}
          {activeTab === 'actions' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <form
                onSubmit={handleCreateHrAction}
                className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 space-y-3.5"
              >
                <h2 className="text-base font-bold text-slate-900">
                  إضافة حافز / تقييم / ترقية / إجراء إداري
                </h2>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    اختر الموظف (مشرف أو خدمة عملاء)
                  </label>
                  <select
                    required
                    value={targetStaffId}
                    onChange={(e) => setTargetStaffId(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-semibold"
                  >
                    <option value="">-- اختر الموظف --</option>
                    {managedStaff.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({getStaffRoleLabel(s.role)})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      نوع القرار
                    </label>
                    <select
                      value={actionType}
                      onChange={(e) => setActionType(e.target.value as StaffHrActionType)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-semibold"
                    >
                      {(Object.keys(STAFF_HR_ACTION_LABELS) as StaffHrActionType[]).map((k) => (
                        <option key={k} value={k}>
                          {STAFF_HR_ACTION_LABELS[k]}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      الفترة / الشهر
                    </label>
                    <input
                      type="text"
                      value={actionPeriod}
                      onChange={(e) => setActionPeriod(e.target.value)}
                      placeholder="نوفمبر 2026"
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    عنوان القرار / التقييم
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={140}
                    value={actionTitle}
                    onChange={(e) => setActionTitle(e.target.value)}
                    placeholder="مثال: مكافأة التميز في سرعة الرد على العملاء"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs"
                  />
                </div>

                {actionType === 'incentive' && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      قيمة الحافز / المكافأة (ج.م)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={100000}
                      value={actionAmount}
                      onChange={(e) => setActionAmount(e.target.value)}
                      placeholder="500"
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-mono tabular-nums"
                    />
                  </div>
                )}

                {actionType === 'evaluation' && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      درجة التقييم (من 1 إلى 5)
                    </label>
                    <select
                      value={actionRating}
                      onChange={(e) => setActionRating(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-semibold"
                    >
                      <option value="5">5 / 5 — ممتاز</option>
                      <option value="4">4 / 5 — جيد جداً</option>
                      <option value="3">3 / 5 — جيد</option>
                      <option value="2">2 / 5 — يحتاج تحسين</option>
                      <option value="1">1 / 5 — ضعيف</option>
                    </select>
                  </div>
                )}

                {actionType === 'promotion' && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      المسمى الوظيفي الجديد (يُحدّث تلقائياً في ملف الموظف)
                    </label>
                    <input
                      type="text"
                      maxLength={100}
                      value={actionNewTitle}
                      onChange={(e) => setActionNewTitle(e.target.value)}
                      placeholder="مثال: مشرف أول عمليات / قائد فريق خدمة العملاء"
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    تفاصيل وملاحظات
                  </label>
                  <textarea
                    rows={3}
                    maxLength={800}
                    value={actionDetails}
                    onChange={(e) => setActionDetails(e.target.value)}
                    placeholder="اكتب أسباب الحافز أو نقاط القوة في التقييم أو تفاصيل الترقية..."
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs"
                  />
                </div>

                <button
                  type="submit"
                  disabled={savingAction || !targetStaffId || actionTitle.trim().length < 2}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-indigo-800 hover:bg-indigo-900 disabled:opacity-50 text-white text-xs font-bold"
                >
                  {savingAction ? <Loader2 className="w-4 h-4 animate-spin" /> : <Award className="w-4 h-4" />}
                  <span>حفظ وتسجيل القرار في ملف الموظف</span>
                </button>
              </form>

              <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-base font-bold text-slate-900">سجل الحوافز والتقييمات والترقيات</h2>
                  <select
                    value={actionFilterStaff}
                    onChange={(e) => setActionFilterStaff(e.target.value)}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold"
                  >
                    <option value="all">كل الموظفين ({hrActions.length})</option>
                    {managedStaff.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>

                {filteredActions.length === 0 ? (
                  <div className="py-10 text-center text-xs text-slate-500">
                    لا توجد سجلات حوافز أو تقييمات مطابقة.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {filteredActions.map((act) => (
                      <div
                        key={act.id}
                        className="p-4 rounded-xl border border-slate-200 bg-slate-50/40 space-y-1.5"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <div className="text-sm font-bold text-slate-900">{act.title}</div>
                            <div className="text-xs text-slate-600 mt-0.5">
                              {act.staffName} · {STAFF_HR_ACTION_LABELS[act.actionType]}
                              {act.periodLabel ? ` · ${act.periodLabel}` : ''}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDeleteHrAction(act.id)}
                            title="حذف السجل"
                            className="p-1.5 text-slate-400 hover:text-rose-600"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>

                        {typeof act.amountEgp === 'number' && act.amountEgp > 0 && (
                          <div className="text-xs font-bold text-emerald-700 tabular-nums">
                            مكافأة / حافز: {act.amountEgp.toLocaleString('ar-EG')} ج.م
                          </div>
                        )}
                        {typeof act.ratingScore === 'number' && act.ratingScore > 0 && (
                          <div className="text-xs font-bold text-amber-700 inline-flex items-center gap-1 tabular-nums">
                            <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                            <span>التقييم: {act.ratingScore} / 5</span>
                          </div>
                        )}
                        {act.newTitle && (
                          <div className="text-xs font-bold text-indigo-800">
                            ترقية إلى: {act.newTitle}
                          </div>
                        )}
                        {act.details && <p className="text-xs text-slate-700">{act.details}</p>}
                        <div className="text-[11px] text-slate-400 flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          <span>بواسطة: {act.createdByName}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Tab: Attendance & Shift Handover Logs */}
          {activeTab === 'attendance' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-slate-900">سجل الحضور والانصراف وتقارير تسليم الشيفت</h2>
                  <p className="text-xs text-slate-500">متابعة تواجد المشرفين وخدمة العملاء وساعات العمل وملاحظات التسليم بين الشيفتات</p>
                </div>
                <span className="px-3 py-1 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
                  في الشيفت حالياً: {shiftLogs.filter((l) => l.status === 'active').length}
                </span>
              </div>

              {shiftLogs.length === 0 ? (
                <div className="p-10 text-center text-xs text-slate-500 border border-dashed border-slate-300 rounded-xl">
                  لم يتم تسجيل أي حركات حضور أو تسليم شيفت بعد.
                </div>
              ) : (
                <div className="space-y-3">
                  {shiftLogs.slice(0, 60).map((log) => (
                    <div key={log.id} className="p-4 rounded-xl border border-slate-200 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className={`px-2 py-0.5 rounded-md text-[11px] font-extrabold border ${
                              log.status === 'active'
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                : 'bg-slate-100 text-slate-700 border-slate-200'
                            }`}
                          >
                            {log.status === 'active' ? 'في الشيفت الآن' : 'مكتمل'}
                          </span>
                          <strong className="text-sm text-slate-900">{log.staffName}</strong>
                          <span className="text-xs text-slate-500">
                            · {STAFF_SHIFT_LABELS[log.shiftType]} · {log.shiftDate}
                          </span>
                        </div>
                        <span className="text-xs font-mono-nums font-bold text-indigo-800">
                          {log.status === 'completed'
                            ? `مدة العمل: ${Math.floor(log.durationMinutes / 60)} س ${log.durationMinutes % 60} د`
                            : 'الشيفت جارٍ'}
                        </span>
                      </div>
                      {log.handoverSummary && (
                        <p className="text-xs text-slate-700 bg-slate-50 rounded-lg px-3 py-2">
                          <strong>ملخص الإنجاز:</strong> {log.handoverSummary}
                        </p>
                      )}
                      {log.pendingItemsNote && (
                        <p className="text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
                          <strong>معلّقات للشيفت التالي:</strong> {log.pendingItemsNote}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Tab: Careers Preliminary Screening */}
          {activeTab === 'careers' && (
            <HrCareersScreeningPanel
              hrUid={userUid}
              hrName={staffProfile?.name || userDisplayName || 'الموارد البشرية'}
              hrRole={isSiteOwner ? 'owner' : isCeo ? 'ceo' : 'internal_hr'}
            />
          )}

          {/* Tab: Internal Tasks & Announcements */}
          {activeTab === 'ops' && (
            <StaffOperationsHubPanel
              userUid={userUid}
              userEmail={userEmail}
              userDisplayName={userDisplayName}
              staffProfile={staffProfile}
              isSiteOwner={isSiteOwner}
              canManage={true}
            />
          )}

          {/* Tab: Courier Incentives & Deductions Approval (Submitted by Delivery Supervisor) */}
          {activeTab === 'courier_hr' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    اعتماد حوافز وخصومات مناديب التوصيل (مرفوعة من مشرف الدليفري)
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    مراجعة طلبات الحوافز والمكافآت والخصومات المقدّمة من مشرف قسم الدليفري واعتمادها رسمياً.
                  </p>
                </div>
                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => setCourierAdjFilter('pending_hr')}
                    className={`px-3 py-1.5 rounded-md cursor-pointer ${
                      courierAdjFilter === 'pending_hr'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600'
                    }`}
                  >
                    بانتظار الاعتماد ({pendingCourierAdjCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => setCourierAdjFilter('all')}
                    className={`px-3 py-1.5 rounded-md cursor-pointer ${
                      courierAdjFilter === 'all'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600'
                    }`}
                  >
                    الكل ({courierAdjustments.length})
                  </button>
                </div>
              </div>

              {courierAdjustments.filter((a) =>
                courierAdjFilter === 'pending_hr' ? a.status === 'pending_hr' : true
              ).length === 0 ? (
                <div className="py-10 text-center text-sm text-slate-500">
                  <Award className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                  لا توجد طلبات حوافز أو خصومات للدليفري في هذا القسم حالياً.
                </div>
              ) : (
                <div className="space-y-3">
                  {courierAdjustments
                    .filter((a) =>
                      courierAdjFilter === 'pending_hr' ? a.status === 'pending_hr' : true
                    )
                    .map((adj) => (
                      <div
                        key={adj.id}
                        className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-3"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-bold text-slate-900">
                                {adj.courierName}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded-md text-[11px] font-bold border ${
                                  adj.type === 'incentive'
                                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                    : 'bg-rose-50 text-rose-800 border-rose-200'
                                }`}
                              >
                                {adj.type === 'incentive' ? 'حافز / مكافأة' : 'خصم'}:{' '}
                                <span className="font-mono-nums">{formatEGP(adj.amountEgp)}</span>
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded-md text-[11px] font-bold border ${
                                  adj.status === 'approved'
                                    ? 'bg-emerald-600 text-white border-emerald-600'
                                    : adj.status === 'rejected'
                                      ? 'bg-rose-600 text-white border-rose-600'
                                      : 'bg-amber-50 text-amber-800 border-amber-200'
                                }`}
                              >
                                {adj.status === 'approved'
                                  ? 'معتمد ✓'
                                  : adj.status === 'rejected'
                                    ? 'مرفوض'
                                    : 'بانتظار اعتماد HR'}
                              </span>
                            </div>
                            <div className="text-xs text-slate-600 flex flex-wrap gap-x-3 gap-y-1">
                              <span>
                                مرفوع من: <strong>{adj.submittedByName}</strong>
                              </span>
                              {adj.periodLabel && <span>الفترة: {adj.periodLabel}</span>}
                              <span dir="ltr" className="font-mono-nums">
                                {adj.courierPhone}
                              </span>
                            </div>
                          </div>
                        </div>

                        <p className="text-xs text-slate-700 bg-white border border-slate-200/80 rounded-lg p-2.5 leading-relaxed">
                          <strong>السبب:</strong> {adj.reason}
                        </p>

                        {adj.status === 'pending_hr' ? (
                          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-2 border-t border-slate-200">
                            <input
                              type="text"
                              value={courierAdjNotes[adj.id] ?? ''}
                              onChange={(e) =>
                                setCourierAdjNotes((prev) => ({
                                  ...prev,
                                  [adj.id]: e.target.value,
                                }))
                              }
                              maxLength={400}
                              placeholder="ملاحظة إدارة الموارد البشرية (اختياري)..."
                              className="flex-1 text-xs px-3 py-2 bg-white border border-slate-200 rounded-lg"
                            />
                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                disabled={processingCourierAdjId === adj.id}
                                onClick={() =>
                                  void handleCourierAdjustmentDecision(adj, 'approved')
                                }
                                className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>اعتماد القرار</span>
                              </button>
                              <button
                                type="button"
                                disabled={processingCourierAdjId === adj.id}
                                onClick={() =>
                                  void handleCourierAdjustmentDecision(adj, 'rejected')
                                }
                                className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold cursor-pointer disabled:opacity-50"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                                <span>رفض</span>
                              </button>
                            </div>
                          </div>
                        ) : (
                          adj.hrDecisionNote && (
                            <div className="text-[11px] text-slate-600">
                              <strong>قرار {adj.hrReviewedByName}:</strong> {adj.hrDecisionNote}
                            </div>
                          )
                        )}
                      </div>
                    ))}
                </div>
              )}
            </div>
          )}

          {/* Tab: Staff KPIs */}
          {activeTab === 'kpis' && <AdminAuditAndKpisPanel mode="kpis" />}
        </>
      )}

      {previewImg && (
        <div
          className="fixed inset-0 z-60 bg-black/80 flex items-center justify-center p-6"
          onClick={() => setPreviewImg(null)}
        >
          <img
            src={previewImg}
            alt="مستند مرفق"
            className="max-w-full max-h-[85vh] rounded-xl shadow-2xl border border-white/20"
          />
        </div>
      )}

      {staffProfile && !isSiteOwner && (
        <StaffLeaveRequestModal
          userUid={userUid}
          userEmail={userEmail}
          userDisplayName={userDisplayName}
          staffProfile={staffProfile}
          open={leaveModalOpen}
          onClose={() => setLeaveModalOpen(false)}
        />
      )}
    </div>
  );
}
