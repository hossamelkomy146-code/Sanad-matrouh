import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Award,
  CheckCircle2,
  Clock,
  Loader2,
  Search,
  ShieldCheck,
  Star,
  Users,
} from 'lucide-react';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '../lib/firebase';
import {
  ADMIN_AUDIT_CATEGORY_LABELS,
  getEffectiveStaffRole,
  getStaffRoleLabel,
  type AdminAuditCategory,
  type AdminAuditLog,
  type StaffHrAction,
  type StaffShiftLog,
  type StaffTask,
  type Supervisor,
  type SupportThread,
} from '../types';

function tsToMillis(val: unknown): number {
  if (val && typeof val === 'object' && 'toMillis' in val && typeof (val as { toMillis: unknown }).toMillis === 'function') {
    return (val as { toMillis: () => number }).toMillis();
  }
  return 0;
}

function formatArabicDateTime(val: unknown): string {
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

interface AdminAuditAndKpisPanelProps {
  /** 'both' for Owner/CEO, 'kpis' for Internal HR */
  mode?: 'both' | 'kpis';
}

export function AdminAuditAndKpisPanel({ mode = 'both' }: AdminAuditAndKpisPanelProps) {
  const [subTab, setSubTab] = useState<'kpis' | 'audit'>(mode === 'both' ? 'audit' : 'kpis');
  const [loading, setLoading] = useState(true);

  const [staff, setStaff] = useState<Supervisor[]>([]);
  const [shiftLogs, setShiftLogs] = useState<StaffShiftLog[]>([]);
  const [tasks, setTasks] = useState<StaffTask[]>([]);
  const [hrActions, setHrActions] = useState<StaffHrAction[]>([]);
  const [threads, setThreads] = useState<SupportThread[]>([]);
  const [auditLogs, setAuditLogs] = useState<AdminAuditLog[]>([]);

  const [auditCat, setAuditCat] = useState<'all' | AdminAuditCategory>('all');
  const [auditSearch, setAuditSearch] = useState('');

  useEffect(() => {
    const unsubs = [
      onSnapshot(
        collection(db, 'supervisors'),
        (snap) => {
          setStaff(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Supervisor, 'id'>) })));
          setLoading(false);
        },
        () => setLoading(false)
      ),
      onSnapshot(
        collection(db, 'staffShiftLogs'),
        (snap) => setShiftLogs(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<StaffShiftLog, 'id'>) }))),
        () => {}
      ),
      onSnapshot(
        collection(db, 'staffTasks'),
        (snap) => setTasks(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<StaffTask, 'id'>) }))),
        () => {}
      ),
      onSnapshot(
        collection(db, 'staffHrActions'),
        (snap) => setHrActions(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<StaffHrAction, 'id'>) }))),
        () => {}
      ),
      onSnapshot(
        collection(db, 'supportThreads'),
        (snap) => setThreads(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SupportThread, 'id'>) }))),
        () => {}
      ),
    ];

    if (mode === 'both') {
      unsubs.push(
        onSnapshot(
          collection(db, 'adminAuditLogs'),
          (snap) => {
            const list = snap.docs
              .map((d) => ({ id: d.id, ...(d.data() as Omit<AdminAuditLog, 'id'>) }))
              .sort((a, b) => tsToMillis(b.createdAt) - tsToMillis(a.createdAt));
            setAuditLogs(list);
          },
          () => {}
        )
      );
    }

    return () => unsubs.forEach((u) => u());
  }, [mode]);

  const kpiRows = useMemo(() => {
    const thirtyDaysAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;
    return staff.map((member) => {
      const role = getEffectiveStaffRole(member);
      const memberShifts = shiftLogs.filter(
        (l) => l.staffDocId === member.id && tsToMillis(l.createdAt) >= thirtyDaysAgo
      );
      const totalShiftMinutes = memberShifts.reduce((s, l) => s + (l.durationMinutes || 0), 0);
      const isOnlineNow = memberShifts.some((l) => l.status === 'active');

      const assignedTasks = tasks.filter(
        (t) => t.assigneeDocId === member.id || t.assigneeDocId === 'all'
      );
      const completedTasks = assignedTasks.filter(
        (t) => t.status === 'done' && (t.assigneeDocId === member.id || t.completedByName === member.name)
      ).length;

      const memberActions = hrActions.filter((a) => a.staffDocId === member.id);
      const ratings = memberActions
        .filter((a) => a.actionType === 'evaluation' && typeof a.ratingScore === 'number' && a.ratingScore > 0)
        .map((a) => a.ratingScore as number);
      const avgRating =
        ratings.length > 0
          ? Math.round((ratings.reduce((s, r) => s + r, 0) / ratings.length) * 10) / 10
          : null;
      const incentivesEgp = memberActions
        .filter((a) => a.actionType === 'incentive')
        .reduce((s, a) => s + (a.amountEgp || 0), 0);
      const warningsCount = memberActions.filter((a) => a.actionType === 'warning').length;

      const escalatedByMe = threads.filter((t) => t.escalatedByName === member.name).length;

      return {
        member,
        role,
        isOnlineNow,
        shiftsCount: memberShifts.length,
        totalShiftHours: Math.round((totalShiftMinutes / 60) * 10) / 10,
        assignedTasksCount: assignedTasks.length,
        completedTasks,
        avgRating,
        incentivesEgp,
        warningsCount,
        escalatedByMe,
      };
    });
  }, [staff, shiftLogs, tasks, hrActions, threads]);

  const supportStats = useMemo(() => {
    const total = threads.length;
    const closed = threads.filter((t) => t.status === 'closed').length;
    const replied = threads.filter((t) => t.status === 'replied').length;
    const unread = threads.filter((t) => t.unreadBySupervisor).length;
    const escalated = threads.filter((t) => t.escalationStatus === 'escalated').length;
    const resolutionPct = total > 0 ? Math.round(((closed + replied) / total) * 100) : 100;
    return { total, closed, replied, unread, escalated, resolutionPct };
  }, [threads]);

  const filteredAudit = useMemo(() => {
    const q = auditSearch.trim().toLowerCase();
    return auditLogs.filter((log) => {
      if (auditCat !== 'all' && log.category !== auditCat) return false;
      if (!q) return true;
      return (
        log.actorName.toLowerCase().includes(q) ||
        log.action.toLowerCase().includes(q) ||
        log.summary.toLowerCase().includes(q) ||
        log.targetLabel.toLowerCase().includes(q)
      );
    });
  }, [auditLogs, auditCat, auditSearch]);

  return (
    <div dir="rtl" className="space-y-4">
      {mode === 'both' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-2 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSubTab('audit')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-extrabold transition-colors cursor-pointer ${
              subTab === 'audit' ? 'bg-[#13202C] text-white' : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <ShieldCheck className="w-4 h-4 text-[#C86D24]" />
            <span>سجل الرقابة الإدارية ({auditLogs.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('kpis')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-extrabold transition-colors cursor-pointer ${
              subTab === 'kpis' ? 'bg-[#13202C] text-white' : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Activity className="w-4 h-4 text-[#C86D24]" />
            <span>مؤشرات أداء الفريق (KPIs)</span>
          </button>
        </div>
      )}

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 flex items-center justify-center gap-2 text-xs font-bold text-slate-500">
          <Loader2 className="w-5 h-5 animate-spin text-[#C86D24]" />
          <span>جارٍ تجميع بيانات الأداء والرقابة...</span>
        </div>
      ) : subTab === 'audit' && mode === 'both' ? (
        <div className="space-y-3">
          {/* Audit Filter Toolbar */}
          <div className="bg-white rounded-2xl border border-slate-200 p-3.5 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => setAuditCat('all')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                  auditCat === 'all' ? 'bg-[#13202C] text-white' : 'bg-slate-100 text-slate-700'
                }`}
              >
                الكل ({auditLogs.length})
              </button>
              {(Object.keys(ADMIN_AUDIT_CATEGORY_LABELS) as AdminAuditCategory[]).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setAuditCat(cat)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                    auditCat === cat ? 'bg-[#C86D24] text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {ADMIN_AUDIT_CATEGORY_LABELS[cat]}
                </button>
              ))}
            </div>
            <div className="relative min-w-[200px] flex-1 sm:flex-initial">
              <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={auditSearch}
                onChange={(e) => setAuditSearch(e.target.value)}
                placeholder="بحث بالموظف أو الإجراء..."
                className="w-full pr-9 pl-3 py-1.5 rounded-xl border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-[#C86D24]"
              />
            </div>
          </div>

          {filteredAudit.length === 0 ? (
            <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center text-xs font-bold text-slate-500">
              لا توجد حركات مسجلة في سجل الرقابة الإدارية مطابقة للفلتر الحالي بعد.
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100 overflow-hidden">
              {filteredAudit.slice(0, 100).map((log) => (
                <div key={log.id} className="px-4 py-3.5 flex flex-wrap items-start justify-between gap-2 hover:bg-slate-50/70">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-amber-900 text-[11px] font-extrabold">
                        {ADMIN_AUDIT_CATEGORY_LABELS[log.category] || log.category}
                      </span>
                      <span className="text-xs font-extrabold text-[#13202C]">{log.action}</span>
                      {log.targetLabel && (
                        <span className="text-[11px] text-slate-500">· المستهدف: {log.targetLabel}</span>
                      )}
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">{log.summary}</p>
                  </div>
                  <div className="text-left shrink-0 text-[11px] text-slate-500 space-y-0.5">
                    <div className="font-bold text-slate-800">{log.actorName}</div>
                    <div className="font-mono-nums">{formatArabicDateTime(log.createdAt)}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {/* Support & Operations Summary Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <div className="text-[11px] text-slate-500 font-semibold">نسبة الاستجابة لتذاكر العملاء</div>
              <div className="text-2xl font-extrabold text-emerald-700 font-mono-nums mt-1">
                {supportStats.resolutionPct}%
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                {supportStats.closed + supportStats.replied} من {supportStats.total} محادثة
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <div className="text-[11px] text-slate-500 font-semibold">تذاكر غير مقروءة / مصعّدة</div>
              <div className="text-2xl font-extrabold text-amber-700 font-mono-nums mt-1">
                {supportStats.unread} / {supportStats.escalated}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">تحتاج متابعة فورية</div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <div className="text-[11px] text-slate-500 font-semibold">المهام الداخلية المنجزة</div>
              <div className="text-2xl font-extrabold text-[#13202C] font-mono-nums mt-1">
                {tasks.filter((t) => t.status === 'done').length} / {tasks.length}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">إجمالي مهام الفريق</div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <div className="text-[11px] text-slate-500 font-semibold">متواجدون في الشيفت الآن</div>
              <div className="text-2xl font-extrabold text-emerald-700 font-mono-nums mt-1">
                {shiftLogs.filter((l) => l.status === 'active').length}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">من إجمالي {staff.length} عضو</div>
            </div>
          </div>

          {/* Per-Staff KPIs Table */}
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 bg-[#FAF9F7] flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-[#13202C] flex items-center gap-2">
                <Users className="w-4 h-4 text-[#C86D24]" />
                <span>بطاقة أداء أعضاء الفريق (آخر 30 يوم)</span>
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-right">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4 font-extrabold">الموظف والدور</th>
                    <th className="py-3 px-3 font-extrabold">الحضور (30 يوم)</th>
                    <th className="py-3 px-3 font-extrabold">المهام المنجزة</th>
                    <th className="py-3 px-3 font-extrabold">التقييم HR</th>
                    <th className="py-3 px-3 font-extrabold">الحوافز / التنبيهات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {kpiRows.map((row) => (
                    <tr key={row.member.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <span
                            className={`w-2 h-2 rounded-full shrink-0 ${
                              row.isOnlineNow ? 'bg-emerald-500' : 'bg-slate-300'
                            }`}
                            title={row.isOnlineNow ? 'في الشيفت الآن' : 'غير مسجل حضور الآن'}
                          />
                          <div>
                            <div className="font-extrabold text-[#13202C]">{row.member.name}</div>
                            <div className="text-[11px] text-slate-500">
                              {getStaffRoleLabel(row.role)}
                              {row.member.active === false ? ' · موقوف مؤقتاً' : ''}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3 font-mono-nums">
                        <div className="inline-flex items-center gap-1 font-bold text-slate-800">
                          <Clock className="w-3.5 h-3.5 text-[#C86D24]" />
                          <span>{row.shiftsCount} شيفت</span>
                        </div>
                        <div className="text-[11px] text-slate-500">{row.totalShiftHours} ساعة عمل</div>
                      </td>
                      <td className="py-3 px-3 font-mono-nums">
                        <span className="inline-flex items-center gap-1 font-bold text-emerald-700">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {row.completedTasks} مهمة
                        </span>
                        {row.escalatedByMe > 0 && (
                          <div className="text-[11px] text-slate-500">تصعيدات دعم: {row.escalatedByMe}</div>
                        )}
                      </td>
                      <td className="py-3 px-3">
                        {row.avgRating !== null ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-amber-900 font-bold font-mono-nums">
                            <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                            {row.avgRating} / 5
                          </span>
                        ) : (
                          <span className="text-slate-400">لم يُقيّم بعد</span>
                        )}
                      </td>
                      <td className="py-3 px-3 font-mono-nums">
                        <div className="inline-flex items-center gap-1 text-emerald-700 font-bold">
                          <Award className="w-3.5 h-3.5" />
                          {row.incentivesEgp.toLocaleString('ar-EG')} ج.م
                        </div>
                        {row.warningsCount > 0 && (
                          <div className="text-[11px] text-rose-600 font-bold">
                            {row.warningsCount} تنبيه إداري
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                  {kpiRows.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-400">
                        لا يوجد أعضاء فريق مسجلون حالياً.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
