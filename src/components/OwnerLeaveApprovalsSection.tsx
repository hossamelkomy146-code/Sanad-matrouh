import React, { useEffect, useMemo, useState } from 'react';
import {
  CalendarDays,
  CheckCircle2,
  FileImage,
  Loader2,
  XCircle,
} from 'lucide-react';
import {
  collection,
  doc,
  onSnapshot,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  getStaffRoleLabel,
  STAFF_LEAVE_TYPE_LABELS,
  type StaffLeaveRequest,
} from '../types';

interface OwnerLeaveApprovalsSectionProps {
  ownerUid: string;
  ownerName: string;
}

export function OwnerLeaveApprovalsSection({
  ownerUid,
  ownerName,
}: OwnerLeaveApprovalsSectionProps) {
  const [leaves, setLeaves] = useState<StaffLeaveRequest[]>([]);
  const [filter, setFilter] = useState<'owner_pending' | 'all_pending' | 'all'>('owner_pending');
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [previewImg, setPreviewImg] = useState<string | null>(null);

  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, 'staffLeaveRequests'),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<StaffLeaveRequest, 'id'>) }))
          .sort((a, b) => {
            const ta = (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            const tb = (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            return tb - ta;
          });
        setLeaves(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'staffLeaveRequests')
    );
    return () => unsub();
  }, []);

  const ownerPendingCount = leaves.filter(
    (l) => l.approverTarget === 'owner' && l.status === 'pending'
  ).length;
  const allPendingCount = leaves.filter((l) => l.status === 'pending').length;

  const visible = useMemo(() => {
    return leaves.filter((l) => {
      if (filter === 'owner_pending') return l.approverTarget === 'owner' && l.status === 'pending';
      if (filter === 'all_pending') return l.status === 'pending';
      return true;
    });
  }, [leaves, filter]);

  const handleDecision = async (leave: StaffLeaveRequest, status: 'approved' | 'rejected') => {
    setBusyId(leave.id);
    const path = `staffLeaveRequests/${leave.id}`;
    try {
      await updateDoc(doc(db, 'staffLeaveRequests', leave.id), {
        status,
        decisionNote: (notes[leave.id] ?? '').trim().slice(0, 400),
        reviewedByUid: ownerUid,
        reviewedByName: ownerName.slice(0, 120),
        reviewedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center">
            <CalendarDays className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">
              طلبات إجازات القيادات والإدارة (قرار المالك المباشر)
            </h2>
            <p className="text-xs text-slate-500">
              تصل هنا مباشرة طلبات إجازات المشرف العام، الموارد البشرية (HR)، المدير التنفيذي (CEO)، والمدير المالي (CFO)
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg text-xs font-semibold">
          <button
            type="button"
            onClick={() => setFilter('owner_pending')}
            className={`px-3 py-1.5 rounded-md ${
              filter === 'owner_pending' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            إجازات القيادات ({ownerPendingCount})
          </button>
          <button
            type="button"
            onClick={() => setFilter('all_pending')}
            className={`px-3 py-1.5 rounded-md ${
              filter === 'all_pending' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            كل المعلق ({allPendingCount})
          </button>
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`px-3 py-1.5 rounded-md ${
              filter === 'all' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            السجل الكامل ({leaves.length})
          </button>
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="py-8 text-center text-xs text-slate-500">
          لا توجد طلبات إجازة مطابقة للتصفية الحالية.
        </div>
      ) : (
        <div className="space-y-3">
          {visible.map((leave) => (
            <div
              key={leave.id}
              className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-2.5"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="text-sm font-bold text-slate-900">
                    {leave.staffName} ·{' '}
                    <span className="text-emerald-800">{getStaffRoleLabel(leave.staffRole)}</span>
                  </div>
                  <div className="text-xs text-slate-600 mt-0.5">
                    {STAFF_LEAVE_TYPE_LABELS[leave.leaveType]} · البداية:{' '}
                    <span className="font-mono tabular-nums font-semibold">{leave.startDate}</span> (
                    {leave.dayName}) · المدة:{' '}
                    <strong className="tabular-nums">{leave.durationDays} يوم</strong>
                  </div>
                </div>
                <div className="text-xs font-bold">
                  {leave.status === 'pending' && <span className="text-amber-700">بانتظار قرار المالك</span>}
                  {leave.status === 'approved' && <span className="text-emerald-700">تمت الموافقة</span>}
                  {leave.status === 'rejected' && <span className="text-rose-700">مرفوض</span>}
                </div>
              </div>

              <p className="text-xs text-slate-700 bg-white p-3 rounded-lg border border-slate-200">
                {leave.reason}
              </p>

              {leave.attachmentUrl && (
                <button
                  type="button"
                  onClick={() => setPreviewImg(leave.attachmentUrl || null)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 hover:underline"
                >
                  <FileImage className="w-4 h-4" /> عرض المستند المرفق
                </button>
              )}

              {leave.status === 'pending' ? (
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={notes[leave.id] ?? ''}
                    onChange={(e) => setNotes((prev) => ({ ...prev, [leave.id]: e.target.value }))}
                    placeholder="ملاحظة المالك (اختياري)..."
                    className="flex-1 min-w-[200px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                  />
                  <button
                    type="button"
                    disabled={busyId === leave.id}
                    onClick={() => handleDecision(leave, 'approved')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold"
                  >
                    {busyId === leave.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                    <span>موافقة</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyId === leave.id}
                    onClick={() => handleDecision(leave, 'rejected')}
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
    </section>
  );
}
