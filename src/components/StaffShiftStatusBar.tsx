import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  Clock,
  Loader2,
  LogIn,
  LogOut,
  MessageSquareText,
  X,
} from 'lucide-react';
import {
  collection,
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
  STAFF_SHIFT_LABELS,
  type StaffShiftLog,
  type StaffShiftType,
  type Supervisor,
} from '../types';
import { logAdminAction } from '../utils/adminAuditLog';

function emailToId(email: string): string {
  return email.trim().toLowerCase().replace(/[^a-z0-9]/g, '_');
}

function getTodayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function tsToMillis(val: unknown): number {
  if (val && typeof val === 'object' && 'toMillis' in val && typeof (val as { toMillis: unknown }).toMillis === 'function') {
    return (val as { toMillis: () => number }).toMillis();
  }
  return 0;
}

function formatTimeAr(val: unknown): string {
  const ms = tsToMillis(val);
  if (!ms) return 'الآن';
  try {
    return new Intl.DateTimeFormat('ar-EG', {
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ms));
  } catch {
    return '';
  }
}

function formatDurationAr(mins: number): string {
  const safe = Math.max(0, Math.round(mins));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  if (h === 0) return `${m} دقيقة`;
  return `${h} س ${m} د`;
}

interface StaffShiftStatusBarProps {
  userUid: string;
  userEmail: string;
  userDisplayName: string;
  staffProfile: Supervisor | null;
  isSiteOwner?: boolean;
}

export function StaffShiftStatusBar({
  userUid,
  userEmail,
  userDisplayName,
  staffProfile,
  isSiteOwner = false,
}: StaffShiftStatusBarProps) {
  const [logs, setLogs] = useState<StaffShiftLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [handoverModalOpen, setHandoverModalOpen] = useState(false);
  const [handoverSummary, setHandoverSummary] = useState('');
  const [pendingItemsNote, setPendingItemsNote] = useState('');
  const [showLatestHandover, setShowLatestHandover] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const myDocId = staffProfile?.id || emailToId(userEmail || '');
  const myName = (staffProfile?.name || userDisplayName || 'موظف سند').slice(0, 120);
  const myRole = isSiteOwner ? 'owner' : getEffectiveStaffRole(staffProfile || undefined);
  const myShiftType: StaffShiftType = staffProfile?.shiftType || 'morning';

  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, 'staffShiftLogs'),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<StaffShiftLog, 'id'>) }))
          .sort((a, b) => tsToMillis(b.createdAt) - tsToMillis(a.createdAt));
        setLogs(list);
        setLoading(false);
      },
      (err) => {
        setLoading(false);
        handleFirestoreError(err, OperationType.LIST, 'staffShiftLogs');
      }
    );
    return () => unsub();
  }, []);

  // Active open shift for this staff member
  const myActiveShift = useMemo(
    () =>
      logs.find(
        (l) =>
          l.status === 'active' &&
          (l.staffUid === userUid || (myDocId && l.staffDocId === myDocId))
      ) || null,
    [logs, userUid, myDocId]
  );

  // Tick elapsed timer every 60s when shift is active
  useEffect(() => {
    if (!myActiveShift) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 60000);
    return () => window.clearInterval(id);
  }, [myActiveShift]);

  // Latest completed shift handover from another colleague (or most recent handover with notes)
  const latestHandover = useMemo(
    () =>
      logs.find(
        (l) =>
          l.status === 'completed' &&
          (l.handoverSummary.trim().length > 0 || l.pendingItemsNote.trim().length > 0)
      ) || null,
    [logs]
  );

  const activeColleaguesCount = useMemo(
    () => logs.filter((l) => l.status === 'active').length,
    [logs]
  );

  const elapsedMinutes = useMemo(() => {
    if (!myActiveShift) return 0;
    const startMs = tsToMillis(myActiveShift.checkInAt) || tsToMillis(myActiveShift.createdAt);
    if (!startMs) return 0;
    return Math.max(0, Math.floor((nowMs - startMs) / 60000));
  }, [myActiveShift, nowMs]);

  const handleCheckIn = async () => {
    if (busy || myActiveShift) return;
    setBusy(true);
    const logId = `shf_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    try {
      await setDoc(doc(db, 'staffShiftLogs', logId), {
        staffUid: userUid,
        staffDocId: myDocId.slice(0, 120),
        staffName: myName,
        staffRole: myRole,
        shiftType: myShiftType,
        shiftDate: getTodayIso(),
        status: 'active',
        checkInAt: serverTimestamp(),
        durationMinutes: 0,
        handoverSummary: '',
        pendingItemsNote: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      void logAdminAction({
        category: 'hr',
        action: 'تسجيل حضور وبداية شيفت',
        summary: `بدأ ${myName} (${getStaffRoleLabel(myRole === 'owner' ? 'ceo' : (myRole as Supervisor['role']))}) شيفت ${STAFF_SHIFT_LABELS[myShiftType]}`,
        targetId: logId,
        targetLabel: myName,
        actorUid: userUid,
        actorName: myName,
        actorRole: myRole,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `staffShiftLogs/${logId}`);
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmCheckOut = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!myActiveShift || busy) return;
    setBusy(true);
    const startMs = tsToMillis(myActiveShift.checkInAt) || tsToMillis(myActiveShift.createdAt);
    const durationMinutes = startMs ? Math.max(1, Math.round((Date.now() - startMs) / 60000)) : 1;
    try {
      await updateDoc(doc(db, 'staffShiftLogs', myActiveShift.id), {
        status: 'completed',
        checkOutAt: serverTimestamp(),
        durationMinutes,
        handoverSummary: handoverSummary.trim().slice(0, 600),
        pendingItemsNote: pendingItemsNote.trim().slice(0, 600),
        updatedAt: serverTimestamp(),
      });
      void logAdminAction({
        category: 'hr',
        action: 'إنهاء وتسليم الشيفت',
        summary: `أنهى ${myName} الشيفت بعد ${formatDurationAr(durationMinutes)}${pendingItemsNote.trim() ? ' مع ملاحظات تسليم للشيفت التالي' : ''}`,
        targetId: myActiveShift.id,
        targetLabel: myName,
        actorUid: userUid,
        actorName: myName,
        actorRole: myRole,
      });
      setHandoverSummary('');
      setPendingItemsNote('');
      setHandoverModalOpen(false);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `staffShiftLogs/${myActiveShift.id}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div dir="rtl" className="bg-white rounded-2xl border border-slate-200 px-4 py-3 shadow-2xs space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
              myActiveShift
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                : 'bg-amber-50 text-[#C86D24] border border-amber-200'
            }`}
          >
            <Clock className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-extrabold text-[#13202C]">
                {myActiveShift ? 'أنت الآن في الخدمة (شيفت نشط)' : 'لم يتم تسجيل بدء الشيفت اليوم'}
              </span>
              {myActiveShift && (
                <span className="px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold font-mono-nums">
                  منذ {formatTimeAr(myActiveShift.checkInAt)} · {formatDurationAr(elapsedMinutes)}
                </span>
              )}
              <span className="text-[11px] text-slate-500 font-semibold">
                · متواجدون الآن من الفريق: <strong className="text-[#13202C]">{activeColleaguesCount}</strong>
              </span>
            </div>
            <p className="text-[11px] text-slate-500 truncate mt-0.5">
              شيفتك المعتمد: {STAFF_SHIFT_LABELS[myShiftType]}
              {staffProfile?.shiftHours ? ` (${staffProfile.shiftHours})` : ''}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap shrink-0">
          {latestHandover && (
            <button
              type="button"
              onClick={() => setShowLatestHandover((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-amber-200 bg-amber-50/80 hover:bg-amber-100/80 text-amber-900 text-xs font-bold transition-colors cursor-pointer"
            >
              <MessageSquareText className="w-3.5 h-3.5 text-[#C86D24]" />
              <span>ملاحظة تسليم الشيفت السابق</span>
            </button>
          )}

          {loading ? (
            <Loader2 className="w-4 h-4 animate-spin text-slate-400" />
          ) : !myActiveShift ? (
            <button
              type="button"
              disabled={busy}
              onClick={handleCheckIn}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-xs font-extrabold transition-colors cursor-pointer"
            >
              {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <LogIn className="w-3.5 h-3.5" />}
              <span>تسجيل حضور (بدء الشيفت)</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={() => setHandoverModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#13202C] hover:bg-slate-800 disabled:opacity-60 text-white text-xs font-extrabold transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5 text-amber-400" />
              <span>إنهاء وتسليم الشيفت</span>
            </button>
          )}
        </div>
      </div>

      {/* Latest Handover Preview Drawer */}
      {showLatestHandover && latestHandover && (
        <div className="rounded-xl bg-[#FAF9F7] border border-amber-200/80 p-3 text-xs space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-amber-950 font-extrabold">
            <span className="inline-flex items-center gap-1.5">
              <ClipboardList className="w-3.5 h-3.5 text-[#C86D24]" />
              تقرير تسليم الشيفت من: {latestHandover.staffName} ({STAFF_SHIFT_LABELS[latestHandover.shiftType]})
            </span>
            <span className="text-[11px] font-mono-nums text-slate-500">
              {latestHandover.shiftDate} · {formatTimeAr(latestHandover.checkOutAt)}
            </span>
          </div>
          {latestHandover.handoverSummary && (
            <p className="text-slate-700 leading-relaxed">
              <strong className="text-slate-900">ما تم إنجازه:</strong> {latestHandover.handoverSummary}
            </p>
          )}
          {latestHandover.pendingItemsNote && (
            <p className="text-rose-800 bg-rose-50 border border-rose-200 rounded-lg px-2.5 py-1.5 leading-relaxed">
              <strong>طلبات/مهام معلّقة للشيفت الحالي:</strong> {latestHandover.pendingItemsNote}
            </p>
          )}
        </div>
      )}

      {/* Handover & Check-Out Modal */}
      {handoverModalOpen && myActiveShift && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setHandoverModalOpen(false)}
        >
          <form
            onSubmit={handleConfirmCheckOut}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 bg-[#13202C] text-white flex items-center justify-between">
              <div>
                <h3 className="text-sm font-extrabold">إنهاء وتسليم الشيفت (Shift Handover)</h3>
                <p className="text-[11px] text-slate-300 mt-0.5">
                  مدة العمل حتى الآن: {formatDurationAr(elapsedMinutes)} · يصل التقرير للشيفت التالي ولقسم HR
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHandoverModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-300 hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-extrabold text-[#13202C] mb-1.5">
                  ملخص سريع لما تم إنجازه خلال الشيفت
                </label>
                <textarea
                  rows={2}
                  maxLength={600}
                  value={handoverSummary}
                  onChange={(e) => setHandoverSummary(e.target.value)}
                  placeholder="مثال: تمت مراجعة جميع طلبات الصباح والرد على شكاوى التوصيل..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-[#C86D24]"
                />
              </div>

              <div>
                <label className="block text-xs font-extrabold text-rose-800 mb-1.5">
                  الطلبات أو المهام المعلّقة المطلوب متابعتها في الشيفت التالي (اختياري)
                </label>
                <textarea
                  rows={2}
                  maxLength={600}
                  value={pendingItemsNote}
                  onChange={(e) => setPendingItemsNote(e.target.value)}
                  placeholder="مثال: طلب #4821 ينتظر تأكيد العميل على موعد التوصيل الساعة 6 مساءً..."
                  className="w-full px-3 py-2 rounded-xl border border-rose-200 bg-rose-50/40 text-xs focus:outline-none focus:ring-2 focus:ring-rose-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setHandoverModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#C86D24] hover:bg-[#AE5D1D] disabled:opacity-60 text-white text-xs font-extrabold cursor-pointer"
                >
                  {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                  <span>تأكيد الانصراف وتسليم الشيفت</span>
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
