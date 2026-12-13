import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Loader2,
  Megaphone,
  Pin,
  Plus,
  Trash2,
  Users,
} from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  getEffectiveStaffRole,
  getStaffRoleLabel,
  STAFF_ANNOUNCEMENT_AUDIENCE_LABELS,
  type StaffAnnouncement,
  type StaffAnnouncementAudience,
  type StaffTask,
  type StaffTaskPriority,
  type StaffTaskStatus,
  type Supervisor,
} from '../types';
import { logAdminAction } from '../utils/adminAuditLog';
import { sendSanadNotification } from '../utils/sanadNotifications';

function emailToId(email: string): string {
  return email.trim().toLowerCase().replace(/[^a-z0-9]/g, '_');
}

function tsToMillis(val: unknown): number {
  if (val && typeof val === 'object' && 'toMillis' in val && typeof (val as { toMillis: unknown }).toMillis === 'function') {
    return (val as { toMillis: () => number }).toMillis();
  }
  return 0;
}

function formatArabicDate(val: unknown): string {
  const ms = tsToMillis(val);
  if (!ms) return 'الآن';
  try {
    return new Intl.DateTimeFormat('ar-EG', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ms));
  } catch {
    return 'الآن';
  }
}

const TASK_STATUS_META: Record<StaffTaskStatus, { labelAr: string; cls: string }> = {
  todo: { labelAr: 'جديدة', cls: 'bg-amber-50 text-amber-900 border-amber-200' },
  in_progress: { labelAr: 'قيد التنفيذ', cls: 'bg-sky-50 text-sky-900 border-sky-200' },
  done: { labelAr: 'مكتملة ✓', cls: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
};

interface StaffOperationsHubPanelProps {
  userUid: string;
  userEmail: string;
  userDisplayName: string;
  staffProfile: Supervisor | null;
  isSiteOwner?: boolean;
  /** True for Owner, CEO, General Supervisor, Internal HR */
  canManage: boolean;
}

export function StaffOperationsHubPanel({
  userUid,
  userEmail,
  userDisplayName,
  staffProfile,
  isSiteOwner = false,
  canManage,
}: StaffOperationsHubPanelProps) {
  const [activeTab, setActiveTab] = useState<'tasks' | 'announcements'>('tasks');
  const [staffList, setStaffList] = useState<Supervisor[]>([]);
  const [tasks, setTasks] = useState<StaffTask[]>([]);
  const [announcements, setAnnouncements] = useState<StaffAnnouncement[]>([]);
  const [loading, setLoading] = useState(true);

  // Task creation form
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDesc, setTaskDesc] = useState('');
  const [taskAssignee, setTaskAssignee] = useState('all');
  const [taskPriority, setTaskPriority] = useState<StaffTaskPriority>('normal');
  const [taskDueDate, setTaskDueDate] = useState('');
  const [taskFilter, setTaskFilter] = useState<'active' | 'done' | 'all'>('active');
  const [savingTask, setSavingTask] = useState(false);
  const [completionNotes, setCompletionNotes] = useState<Record<string, string>>({});

  // Announcement creation form
  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');
  const [annAudience, setAnnAudience] = useState<StaffAnnouncementAudience>('all_staff');
  const [annPriority, setAnnPriority] = useState<StaffTaskPriority>('normal');
  const [annPinned, setAnnPinned] = useState(false);
  const [savingAnn, setSavingAnn] = useState(false);

  const myDocId = staffProfile?.id || emailToId(userEmail || '');
  const myName = (staffProfile?.name || userDisplayName || 'الإدارة').slice(0, 120);
  const myRole = isSiteOwner ? 'owner' : getEffectiveStaffRole(staffProfile || undefined);
  const myAckToken = `${myDocId}|${myName}`;

  useEffect(() => {
    const unsubs = [
      onSnapshot(
        collection(db, 'staffTasks'),
        (snap) => {
          const list = snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<StaffTask, 'id'>) }))
            .sort((a, b) => tsToMillis(b.createdAt) - tsToMillis(a.createdAt));
          setTasks(list);
          setLoading(false);
        },
        (err) => {
          setLoading(false);
          handleFirestoreError(err, OperationType.LIST, 'staffTasks');
        }
      ),
      onSnapshot(
        collection(db, 'staffAnnouncements'),
        (snap) => {
          const list = snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<StaffAnnouncement, 'id'>) }))
            .sort((a, b) => {
              if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
              return tsToMillis(b.createdAt) - tsToMillis(a.createdAt);
            });
          setAnnouncements(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'staffAnnouncements')
      ),
    ];

    if (canManage) {
      unsubs.push(
        onSnapshot(
          collection(db, 'supervisors'),
          (snap) => {
            setStaffList(
              snap.docs
                .map((d) => ({ id: d.id, ...(d.data() as Omit<Supervisor, 'id'>) }))
                .filter((s) => s.active !== false)
            );
          },
          () => {}
        )
      );
    }

    return () => unsubs.forEach((u) => u());
  }, [canManage]);

  const visibleTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (taskFilter === 'active' && t.status === 'done') return false;
      if (taskFilter === 'done' && t.status !== 'done') return false;
      return true;
    });
  }, [tasks, taskFilter]);

  const visibleAnnouncements = useMemo(() => {
    if (canManage) return announcements;
    return announcements.filter((a) => {
      if (a.audience === 'all_staff') return true;
      if (a.audience === 'customer_service') return myRole === 'customer_service';
      if (a.audience === 'supervisors') return myRole !== 'customer_service';
      return true;
    });
  }, [announcements, canManage, myRole]);

  const unreadAnnouncementsCount = useMemo(
    () =>
      visibleAnnouncements.filter(
        (a) => !(a.acknowledgedBy || []).some((entry) => entry.startsWith(`${myDocId}|`))
      ).length,
    [visibleAnnouncements, myDocId]
  );

  const openTasksCount = useMemo(() => tasks.filter((t) => t.status !== 'done').length, [tasks]);

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage || !taskTitle.trim()) return;
    setSavingTask(true);
    const taskId = `tsk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const chosenStaff = staffList.find((s) => s.id === taskAssignee);
    const assigneeName = taskAssignee === 'all' ? 'جميع الفريق' : chosenStaff?.name || taskAssignee;
    try {
      await setDoc(doc(db, 'staffTasks', taskId), {
        title: taskTitle.trim().slice(0, 140),
        description: taskDesc.trim().slice(0, 800),
        assigneeDocId: taskAssignee,
        assigneeName: assigneeName.slice(0, 120),
        priority: taskPriority,
        status: 'todo',
        dueDate: /^\d{4}-\d{2}-\d{2}$/.test(taskDueDate) ? taskDueDate : '',
        assignedByUid: userUid,
        assignedByName: myName,
        assignedByRole: myRole,
        completionNote: '',
        completedByName: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      void sendSanadNotification({
        recipientScope: 'all_supervisors',
        senderUid: userUid,
        category: 'system',
        title: `مهمة إدارية جديدة (${assigneeName})`,
        body: taskTitle.trim().slice(0, 300),
        targetPage: 'supervisor',
        refId: taskId,
      });
      void logAdminAction({
        category: 'operations',
        action: 'إسناد مهمة داخلية',
        summary: `أسند ${myName} مهمة "${taskTitle.trim()}" إلى ${assigneeName}`,
        targetId: taskId,
        targetLabel: assigneeName,
        actorUid: userUid,
        actorName: myName,
        actorRole: myRole,
      });
      setTaskTitle('');
      setTaskDesc('');
      setTaskDueDate('');
      setTaskPriority('normal');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `staffTasks/${taskId}`);
    } finally {
      setSavingTask(false);
    }
  };

  const handleUpdateTaskStatus = async (task: StaffTask, nextStatus: StaffTaskStatus) => {
    const note = (completionNotes[task.id] ?? task.completionNote ?? '').trim().slice(0, 500);
    try {
      await updateDoc(doc(db, 'staffTasks', task.id), {
        status: nextStatus,
        completionNote: note,
        completedByName: nextStatus === 'done' ? myName : task.completedByName || '',
        updatedAt: serverTimestamp(),
      });
      if (nextStatus === 'done') {
        void logAdminAction({
          category: 'operations',
          action: 'إنجاز مهمة إدارية',
          summary: `أنجز ${myName} المهمة: ${task.title}`,
          targetId: task.id,
          targetLabel: task.title,
          actorUid: userUid,
          actorName: myName,
          actorRole: myRole,
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `staffTasks/${task.id}`);
    }
  };

  const handleDeleteTask = async (taskId: string) => {
    if (!canManage) return;
    try {
      await deleteDoc(doc(db, 'staffTasks', taskId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `staffTasks/${taskId}`);
    }
  };

  const handleCreateAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage || !annTitle.trim() || !annBody.trim()) return;
    setSavingAnn(true);
    const annId = `ann_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    try {
      await setDoc(doc(db, 'staffAnnouncements', annId), {
        title: annTitle.trim().slice(0, 140),
        body: annBody.trim().slice(0, 1500),
        audience: annAudience,
        priority: annPriority,
        pinned: annPinned,
        createdByUid: userUid,
        createdByName: myName,
        createdByRole: myRole,
        acknowledgedBy: [],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      void sendSanadNotification({
        recipientScope: 'all_supervisors',
        senderUid: userUid,
        category: 'system',
        title: `تعميم إداري: ${annTitle.trim().slice(0, 100)}`,
        body: annBody.trim().slice(0, 320),
        targetPage: 'supervisor',
        refId: annId,
      });
      void logAdminAction({
        category: 'operations',
        action: 'نشر تعميم إداري',
        summary: `نشر ${myName} تعميماً بعنوان "${annTitle.trim()}" موجهاً إلى ${STAFF_ANNOUNCEMENT_AUDIENCE_LABELS[annAudience]}`,
        targetId: annId,
        targetLabel: annTitle.trim(),
        actorUid: userUid,
        actorName: myName,
        actorRole: myRole,
      });
      setAnnTitle('');
      setAnnBody('');
      setAnnPriority('normal');
      setAnnPinned(false);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `staffAnnouncements/${annId}`);
    } finally {
      setSavingAnn(false);
    }
  };

  const handleAcknowledgeAnnouncement = async (ann: StaffAnnouncement) => {
    const existing = Array.isArray(ann.acknowledgedBy) ? ann.acknowledgedBy : [];
    if (existing.some((entry) => entry.startsWith(`${myDocId}|`))) return;
    const nextList = [...existing, myAckToken].slice(0, 80);
    try {
      await updateDoc(doc(db, 'staffAnnouncements', ann.id), {
        acknowledgedBy: nextList,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `staffAnnouncements/${ann.id}`);
    }
  };

  const handleDeleteAnnouncement = async (annId: string) => {
    if (!canManage) return;
    try {
      await deleteDoc(doc(db, 'staffAnnouncements', annId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `staffAnnouncements/${annId}`);
    }
  };

  return (
    <div dir="rtl" className="space-y-4">
      {/* Switch Tabs */}
      <div className="bg-white rounded-2xl border border-slate-200 p-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setActiveTab('tasks')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-extrabold transition-colors cursor-pointer ${
              activeTab === 'tasks'
                ? 'bg-[#13202C] text-white'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <ClipboardCheck className="w-4 h-4 text-[#C86D24]" />
            <span>المهام الداخلية</span>
            <span className="px-1.5 py-0.5 rounded bg-white/15 font-mono-nums text-[11px]">
              {openTasksCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('announcements')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-extrabold transition-colors cursor-pointer ${
              activeTab === 'announcements'
                ? 'bg-[#13202C] text-white'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Megaphone className="w-4 h-4 text-[#C86D24]" />
            <span>التعميمات الإدارية</span>
            {unreadAnnouncementsCount > 0 && (
              <span className="px-1.5 py-0.5 rounded bg-rose-600 text-white font-mono-nums text-[11px]">
                {unreadAnnouncementsCount} جديد
              </span>
            )}
          </button>
        </div>

        {activeTab === 'tasks' && (
          <div className="flex items-center gap-1.5">
            {(
              [
                ['active', 'قيد التنفيذ'],
                ['done', 'المكتملة'],
                ['all', 'الكل'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTaskFilter(id)}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                  taskFilter === id
                    ? 'bg-[#C86D24] text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </div>

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 flex items-center justify-center gap-2 text-slate-500 text-xs font-bold">
          <Loader2 className="w-5 h-5 animate-spin text-[#C86D24]" />
          <span>جارٍ تحميل المهام والتعميمات...</span>
        </div>
      ) : activeTab === 'tasks' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {canManage && (
            <form
              onSubmit={handleCreateTask}
              className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-5 space-y-3.5 h-fit"
            >
              <h3 className="text-sm font-extrabold text-[#13202C] flex items-center gap-2">
                <Plus className="w-4 h-4 text-[#C86D24]" />
                <span>إسناد مهمة جديدة للفريق</span>
              </h3>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">عنوان المهمة *</label>
                <input
                  type="text"
                  required
                  maxLength={140}
                  value={taskTitle}
                  onChange={(e) => setTaskTitle(e.target.value)}
                  placeholder="مثال: مراجعة تسعير خدمات التنظيف قبل الويك إند"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-[#C86D24]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">توجيه إلى</label>
                <select
                  value={taskAssignee}
                  onChange={(e) => setTaskAssignee(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-[#13202C]"
                >
                  <option value="all">جميع أعضاء الفريق الإداري</option>
                  {staffList.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} — {getStaffRoleLabel(getEffectiveStaffRole(s))}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">الأولوية</label>
                  <select
                    value={taskPriority}
                    onChange={(e) => setTaskPriority(e.target.value as StaffTaskPriority)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold"
                  >
                    <option value="normal">عادية</option>
                    <option value="urgent">عاجلة ⚡</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">موعد التسليم</label>
                  <input
                    type="date"
                    value={taskDueDate}
                    onChange={(e) => setTaskDueDate(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-300 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">تفاصيل المهمة</label>
                <textarea
                  rows={3}
                  maxLength={800}
                  value={taskDesc}
                  onChange={(e) => setTaskDesc(e.target.value)}
                  placeholder="اشرح المطلوب تنفيذه وأي تعليمات مهمة..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-[#C86D24]"
                />
              </div>

              <button
                type="submit"
                disabled={savingTask || !taskTitle.trim()}
                className="w-full py-2.5 rounded-xl bg-[#C86D24] hover:bg-[#AE5D1D] disabled:opacity-50 text-white text-xs font-extrabold transition-colors cursor-pointer"
              >
                {savingTask ? 'جارٍ الإرسال...' : 'إسناد المهمة وإشعار الموظف'}
              </button>
            </form>
          )}

          <div className={`${canManage ? 'lg:col-span-8' : 'lg:col-span-12'} space-y-3`}>
            {visibleTasks.length === 0 ? (
              <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center text-xs font-bold text-slate-500">
                لا توجد مهام إدارية مطابقة لهذا التصنيف حالياً.
              </div>
            ) : (
              visibleTasks.map((task) => {
                const st = TASK_STATUS_META[task.status];
                return (
                  <div
                    key={task.id}
                    className={`bg-white rounded-2xl border p-4 space-y-3 ${
                      task.priority === 'urgent' && task.status !== 'done'
                        ? 'border-rose-300 bg-rose-50/20'
                        : 'border-slate-200'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          {task.priority === 'urgent' && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-600 text-white text-[10px] font-extrabold">
                              <AlertTriangle className="w-3 h-3" />
                              عاجلة
                            </span>
                          )}
                          <span className={`px-2 py-0.5 rounded-md border text-[11px] font-extrabold ${st.cls}`}>
                            {st.labelAr}
                          </span>
                          <span className="text-[11px] font-bold text-slate-600">
                            المُكلّف: <strong className="text-[#13202C]">{task.assigneeName}</strong>
                          </span>
                          {task.dueDate && (
                            <span className="inline-flex items-center gap-1 text-[11px] text-amber-800 font-mono-nums font-bold">
                              <Clock className="w-3 h-3" />
                              التسليم: {task.dueDate}
                            </span>
                          )}
                        </div>
                        <h4 className="text-sm font-extrabold text-[#13202C]">{task.title}</h4>
                        {task.description && (
                          <p className="text-xs text-slate-600 whitespace-pre-wrap leading-relaxed">
                            {task.description}
                          </p>
                        )}
                        <div className="text-[11px] text-slate-400">
                          بواسطة: {task.assignedByName} · {formatArabicDate(task.createdAt)}
                        </div>
                      </div>

                      {canManage && (
                        <button
                          type="button"
                          onClick={() => handleDeleteTask(task.id)}
                          title="حذف المهمة"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    {task.status === 'done' ? (
                      <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs text-emerald-900">
                        <strong>تم الإنجاز بواسطة {task.completedByName || task.assigneeName}</strong>
                        {task.completionNote ? ` — ${task.completionNote}` : ''}
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                        <input
                          type="text"
                          value={completionNotes[task.id] ?? task.completionNote ?? ''}
                          onChange={(e) =>
                            setCompletionNotes((prev) => ({ ...prev, [task.id]: e.target.value }))
                          }
                          maxLength={500}
                          placeholder="أضف ملاحظة تنفيذ (اختياري)..."
                          className="flex-1 min-w-[180px] px-3 py-1.5 rounded-xl border border-slate-300 text-xs"
                        />
                        {task.status === 'todo' && (
                          <button
                            type="button"
                            onClick={() => handleUpdateTaskStatus(task, 'in_progress')}
                            className="px-3 py-1.5 rounded-xl bg-sky-700 hover:bg-sky-800 text-white text-xs font-bold cursor-pointer"
                          >
                            بدء التنفيذ
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleUpdateTaskStatus(task, 'done')}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>تم الإنجاز</span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {canManage && (
            <form
              onSubmit={handleCreateAnnouncement}
              className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-5 space-y-3.5 h-fit"
            >
              <h3 className="text-sm font-extrabold text-[#13202C] flex items-center gap-2">
                <Bell className="w-4 h-4 text-[#C86D24]" />
                <span>نشر تعميم إداري للفريق</span>
              </h3>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">عنوان التعميم *</label>
                <input
                  type="text"
                  required
                  maxLength={140}
                  value={annTitle}
                  onChange={(e) => setAnnTitle(e.target.value)}
                  placeholder="مثال: تحديث مواعيد التوصيل في عطلة نهاية الأسبوع"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-[#C86D24]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">الفئة المستهدفة</label>
                  <select
                    value={annAudience}
                    onChange={(e) => setAnnAudience(e.target.value as StaffAnnouncementAudience)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold"
                  >
                    <option value="all_staff">جميع الفريق</option>
                    <option value="supervisors">المشرفون فقط</option>
                    <option value="customer_service">خدمة العملاء فقط</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">الأهمية</label>
                  <select
                    value={annPriority}
                    onChange={(e) => setAnnPriority(e.target.value as StaffTaskPriority)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold"
                  >
                    <option value="normal">تعميم عادي</option>
                    <option value="urgent">قرار هام وعاجل</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">نص التعميم *</label>
                <textarea
                  rows={4}
                  required
                  maxLength={1500}
                  value={annBody}
                  onChange={(e) => setAnnBody(e.target.value)}
                  placeholder="اكتب القرار أو التعليمات الإدارية بوضوح ليقرأها الفريق ويؤكد الاطلاع عليها..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-[#C86D24]"
                />
              </div>

              <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={annPinned}
                  onChange={(e) => setAnnPinned(e.target.checked)}
                  className="rounded border-slate-300"
                />
                <span>تثبيت التعميم في أعلى القائمة</span>
              </label>

              <button
                type="submit"
                disabled={savingAnn || !annTitle.trim() || !annBody.trim()}
                className="w-full py-2.5 rounded-xl bg-[#13202C] hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-extrabold transition-colors cursor-pointer"
              >
                {savingAnn ? 'جارٍ النشر...' : 'نشر التعميم للفريق'}
              </button>
            </form>
          )}

          <div className={`${canManage ? 'lg:col-span-8' : 'lg:col-span-12'} space-y-3`}>
            {visibleAnnouncements.length === 0 ? (
              <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center text-xs font-bold text-slate-500">
                لا توجد تعميمات إدارية منشورة حالياً.
              </div>
            ) : (
              visibleAnnouncements.map((ann) => {
                const acks = Array.isArray(ann.acknowledgedBy) ? ann.acknowledgedBy : [];
                const isAckedByMe = acks.some((entry) => entry.startsWith(`${myDocId}|`));
                const ackNames = acks.map((entry) => entry.split('|')[1] || entry);

                return (
                  <article
                    key={ann.id}
                    className={`bg-white rounded-2xl border p-4 space-y-3 ${
                      !isAckedByMe
                        ? 'border-amber-300 ring-1 ring-amber-200/70'
                        : 'border-slate-200'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          {ann.pinned && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-900 text-white text-[10px] font-bold">
                              <Pin className="w-3 h-3" />
                              مثبّت
                            </span>
                          )}
                          {ann.priority === 'urgent' && (
                            <span className="px-2 py-0.5 rounded-md bg-rose-600 text-white text-[10px] font-extrabold">
                              هام وعاجل
                            </span>
                          )}
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-bold">
                            {STAFF_ANNOUNCEMENT_AUDIENCE_LABELS[ann.audience]}
                          </span>
                          <span className="text-[11px] text-slate-400">
                            بواسطة {ann.createdByName} · {formatArabicDate(ann.createdAt)}
                          </span>
                        </div>
                        <h4 className="text-sm font-extrabold text-[#13202C]">{ann.title}</h4>
                      </div>

                      {canManage && (
                        <button
                          type="button"
                          onClick={() => handleDeleteAnnouncement(ann.id)}
                          title="حذف التعميم"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    <p className="text-xs text-slate-700 whitespace-pre-wrap leading-relaxed bg-[#FAF9F7] rounded-xl p-3 border border-slate-100">
                      {ann.body}
                    </p>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                      <div className="text-[11px] text-slate-500 flex items-center gap-1.5 flex-wrap">
                        <Users className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                        <span>
                          اطّلع عليه <strong className="text-[#13202C]">{acks.length}</strong> موظف
                        </span>
                        {canManage && ackNames.length > 0 && (
                          <span className="text-slate-400 truncate max-w-md">
                            ({ackNames.slice(0, 6).join('، ')}
                            {ackNames.length > 6 ? ` +${ackNames.length - 6}` : ''})
                          </span>
                        )}
                      </div>

                      {isAckedByMe ? (
                        <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-extrabold">
                          <Check className="w-3.5 h-3.5" />
                          <span>تم تأكيد الاطلاع</span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleAcknowledgeAnnouncement(ann)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-xs font-extrabold cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>تمت القراءة والاطلاع</span>
                        </button>
                      )}
                    </div>
                  </article>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
