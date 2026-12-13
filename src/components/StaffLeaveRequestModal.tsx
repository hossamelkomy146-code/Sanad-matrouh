import React, { useEffect, useMemo, useState } from 'react';
import {
  CalendarDays,
  CheckCircle2,
  Clock,
  FileImage,
  Loader2,
  Paperclip,
  Send,
  Trash2,
  X,
  XCircle,
  AlertCircle,
  Award,
  Briefcase,
} from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  getArabicWeekdayFromIsoDate,
  getEffectiveStaffRole,
  getLeaveApproverTarget,
  getStaffRoleLabel,
  STAFF_HR_ACTION_LABELS,
  STAFF_LEAVE_TYPE_LABELS,
  STAFF_SHIFT_LABELS,
  type StaffHrAction,
  type StaffLeaveRequest,
  type StaffLeaveType,
  type Supervisor,
} from '../types';
import { compressImageFileToDataUrl } from '../utils/imageUpload';

interface StaffLeaveRequestModalProps {
  userUid: string;
  userEmail: string;
  userDisplayName: string;
  staffProfile: Supervisor;
  open: boolean;
  onClose: () => void;
}

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function StaffLeaveRequestModal({
  userUid,
  userEmail,
  userDisplayName,
  staffProfile,
  open,
  onClose,
}: StaffLeaveRequestModalProps) {
  const [activeSection, setActiveSection] = useState<'new' | 'history' | 'hr_records'>('new');
  const [leaveType, setLeaveType] = useState<StaffLeaveType>('annual');
  const [startDate, setStartDate] = useState<string>(getTodayIso);
  const [durationDays, setDurationDays] = useState<string>('1');
  const [reason, setReason] = useState<string>('');
  const [attachmentUrl, setAttachmentUrl] = useState<string>('');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [myLeaves, setMyLeaves] = useState<StaffLeaveRequest[]>([]);
  const [myHrActions, setMyHrActions] = useState<StaffHrAction[]>([]);
  const [previewImg, setPreviewImg] = useState<string | null>(null);

  const staffRole = getEffectiveStaffRole(staffProfile);
  const approverTarget = getLeaveApproverTarget(staffRole);
  const dayName = useMemo(() => getArabicWeekdayFromIsoDate(startDate), [startDate]);

  useEffect(() => {
    if (!open || !userUid) return;
    const leavesQ = query(
      collection(db, 'staffLeaveRequests'),
      where('staffUid', '==', userUid)
    );
    const unsubLeaves = onSnapshot(
      leavesQ,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<StaffLeaveRequest, 'id'>) }))
          .sort((a, b) => {
            const ta = (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            const tb = (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            return tb - ta;
          });
        setMyLeaves(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'staffLeaveRequests')
    );

    const actionsQ = query(
      collection(db, 'staffHrActions'),
      where('staffDocId', '==', staffProfile.id)
    );
    const unsubActions = onSnapshot(
      actionsQ,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<StaffHrAction, 'id'>) }))
          .sort((a, b) => {
            const ta = (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            const tb = (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            return tb - ta;
          });
        setMyHrActions(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'staffHrActions')
    );

    return () => {
      unsubLeaves();
      unsubActions();
    };
  }, [open, userUid, staffProfile.id]);

  if (!open) return null;

  const handleUploadProof = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setUploadingImage(true);
    try {
      const { dataUrl } = await compressImageFileToDataUrl(file, 88000);
      setAttachmentUrl(dataUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر ضغط وإرفاق الصورة.');
    } finally {
      setUploadingImage(false);
      e.target.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    const daysNum = Number(durationDays);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate)) {
      setError('يرجى اختيار تاريخ بداية الإجازة بشكل صحيح.');
      return;
    }
    if (!Number.isInteger(daysNum) || daysNum < 1 || daysNum > 60) {
      setError('مدة الإجازة يجب أن تكون بين 1 و 60 يوماً.');
      return;
    }
    const cleanReason = reason.trim();
    if (cleanReason.length < 4 || cleanReason.length > 600) {
      setError('يرجى كتابة سبب الإجازة (من 4 إلى 600 حرف).');
      return;
    }

    setSubmitting(true);
    const leaveId = `leave_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const path = `staffLeaveRequests/${leaveId}`;
    try {
      await setDoc(doc(db, 'staffLeaveRequests', leaveId), {
        staffDocId: staffProfile.id,
        staffUid: userUid,
        staffName: (staffProfile.name || userDisplayName || userEmail).slice(0, 120),
        staffEmail: (staffProfile.email || userEmail).toLowerCase().slice(0, 160),
        staffRole,
        approverTarget,
        leaveType,
        startDate,
        dayName: dayName || 'يوم عمل',
        durationDays: daysNum,
        reason: cleanReason,
        attachmentUrl: attachmentUrl || '',
        status: 'pending',
        decisionNote: '',
        reviewedByUid: '',
        reviewedByName: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setReason('');
      setAttachmentUrl('');
      setDurationDays('1');
      setSuccess(
        approverTarget === 'owner'
          ? 'تم إرسال طلب الإجازة بنجاح إلى المالك مباشرة لاتخاذ القرار.'
          : 'تم إرسال طلب الإجازة بنجاح إلى قسم الموارد البشرية (HR) للمراجعة.'
      );
      setActiveSection('history');
    } catch (err) {
      setError('تعذر إرسال طلب الإجازة، يرجى المحاولة مرة أخرى.');
      handleFirestoreError(err, OperationType.CREATE, path);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelLeave = async (leaveId: string) => {
    const path = `staffLeaveRequests/${leaveId}`;
    try {
      await deleteDoc(doc(db, 'staffLeaveRequests', leaveId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  const pendingCount = myLeaves.filter((l) => l.status === 'pending').length;

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] flex flex-col bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-slate-200 bg-slate-50">
          <div>
            <h2 className="text-lg font-bold text-slate-900">بوابة الإجازات والشيفتات الشخصية</h2>
            <p className="text-xs text-slate-600 mt-0.5">
              {staffProfile.name} · {getStaffRoleLabel(staffRole)} · جهة الاعتماد:{' '}
              <span className="font-semibold text-slate-900">
                {approverTarget === 'owner' ? 'المالك مباشرة' : 'إدارة الموارد البشرية (HR)'}
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Assigned Shift Summary Bar */}
        <div className="px-6 py-3 bg-emerald-50/70 border-b border-emerald-100 flex flex-wrap items-center justify-between gap-3 text-xs text-emerald-950">
          <div className="flex items-center gap-2 font-medium">
            <Clock className="w-4 h-4 text-emerald-700 shrink-0" />
            <span>
              الشيفت المعتمد:{' '}
              <strong>
                {staffProfile.shiftType ? STAFF_SHIFT_LABELS[staffProfile.shiftType] : 'لم يُحدد بعد'}
              </strong>
            </span>
            {staffProfile.shiftHours && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{staffProfile.shiftHours}</span>
              </>
            )}
            {staffProfile.shiftDays && (
              <>
                <span aria-hidden="true">·</span>
                <span>{staffProfile.shiftDays}</span>
              </>
            )}
          </div>
          {staffProfile.jobTitle && (
            <div className="flex items-center gap-1.5 text-emerald-800 font-semibold">
              <Briefcase className="w-3.5 h-3.5" />
              <span>{staffProfile.jobTitle}</span>
            </div>
          )}
        </div>

        {/* Segmented Navigation */}
        <div className="px-6 pt-4 pb-2 border-b border-slate-100 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveSection('new')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
              activeSection === 'new'
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            تقديم طلب إجازة جديد
          </button>
          <button
            type="button"
            onClick={() => setActiveSection('history')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
              activeSection === 'history'
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            طلباتي السابقة ({myLeaves.length})
            {pendingCount > 0 ? ` · ${pendingCount} معلق` : ''}
          </button>
          <button
            type="button"
            onClick={() => setActiveSection('hr_records')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
              activeSection === 'hr_records'
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            تقييماتي وحوافزي ({myHrActions.length})
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}
          {success && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{success}</span>
            </div>
          )}

          {activeSection === 'new' && (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    نوع الإجازة
                  </label>
                  <select
                    value={leaveType}
                    onChange={(e) => setLeaveType(e.target.value as StaffLeaveType)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  >
                    {(Object.keys(STAFF_LEAVE_TYPE_LABELS) as StaffLeaveType[]).map((key) => (
                      <option key={key} value={key}>
                        {STAFF_LEAVE_TYPE_LABELS[key]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    مدة الإجازة (بالأيام)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={60}
                    required
                    value={durationDays}
                    onChange={(e) => setDurationDays(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    تاريخ بداية الإجازة
                  </label>
                  <input
                    type="date"
                    required
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    اليوم (تلقائي)
                  </label>
                  <input
                    type="text"
                    readOnly
                    value={dayName || '—'}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-800"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  سبب الإجازة والتفاصيل
                </label>
                <textarea
                  rows={3}
                  required
                  maxLength={600}
                  placeholder="اكتب سبب الإجازة وأي تفاصيل تخص تغطية العمل خلال الفترة..."
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  إرفاق مستند أو صورة إثبات (اختياري — مثل روشتة أو تقرير طبي أو مستند رسمي)
                </label>
                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-dashed border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer transition-colors">
                    {uploadingImage ? (
                      <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
                    ) : (
                      <Paperclip className="w-4 h-4 text-emerald-700" />
                    )}
                    <span>{uploadingImage ? 'جارٍ تجهيز الصورة...' : 'رفع صورة إثبات / مستند'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handleUploadProof}
                      disabled={uploadingImage}
                    />
                  </label>
                  {attachmentUrl && (
                    <div className="flex items-center gap-2">
                      <img
                        src={attachmentUrl}
                        alt="مرفق طلب الإجازة"
                        className="w-12 h-12 rounded-lg object-cover border border-slate-200 cursor-pointer"
                        onClick={() => setPreviewImg(attachmentUrl)}
                      />
                      <button
                        type="button"
                        onClick={() => setAttachmentUrl('')}
                        className="text-xs text-rose-600 hover:text-rose-700 font-semibold"
                      >
                        إزالة المرفق
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={submitting || uploadingImage}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-sm font-semibold transition-colors"
                >
                  {submitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                  <span>
                    {approverTarget === 'owner'
                      ? 'إرسال طلب الإجازة للمالك'
                      : 'إرسال طلب الإجازة للموارد البشرية'}
                  </span>
                </button>
              </div>
            </form>
          )}

          {activeSection === 'history' && (
            <div className="space-y-3">
              {myLeaves.length === 0 ? (
                <div className="text-center py-10 text-slate-500 text-sm">
                  <CalendarDays className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                  لم تقم بتقديم أي طلبات إجازة حتى الآن.
                </div>
              ) : (
                myLeaves.map((leave) => (
                  <div
                    key={leave.id}
                    className="p-4 rounded-xl border border-slate-200 bg-white space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-sm font-bold text-slate-900">
                        {STAFF_LEAVE_TYPE_LABELS[leave.leaveType]} ·{' '}
                        <span className="font-mono tabular-nums">{leave.startDate}</span> ({leave.dayName}) ·{' '}
                        <span className="tabular-nums">{leave.durationDays} يوم</span>
                      </div>
                      <div className="flex items-center gap-2 text-xs font-semibold">
                        {leave.status === 'pending' && (
                          <span className="text-amber-700 flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5" /> قيد المراجعة ({leave.approverTarget === 'owner' ? 'المالك' : 'HR'})
                          </span>
                        )}
                        {leave.status === 'approved' && (
                          <span className="text-emerald-700 flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" /> تمت الموافقة
                          </span>
                        )}
                        {leave.status === 'rejected' && (
                          <span className="text-rose-700 flex items-center gap-1">
                            <XCircle className="w-3.5 h-3.5" /> مرفوض
                          </span>
                        )}
                        {leave.status === 'pending' && (
                          <button
                            type="button"
                            onClick={() => handleCancelLeave(leave.id)}
                            title="إلغاء الطلب"
                            className="p-1 text-slate-400 hover:text-rose-600 transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                    <p className="text-xs text-slate-700 leading-relaxed">{leave.reason}</p>
                    {leave.attachmentUrl && (
                      <button
                        type="button"
                        onClick={() => setPreviewImg(leave.attachmentUrl || null)}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 hover:underline"
                      >
                        <FileImage className="w-3.5 h-3.5" /> عرض المستند المرفق
                      </button>
                    )}
                    {leave.decisionNote && (
                      <div className="pt-2 border-t border-slate-100 text-xs text-slate-600">
                        <span className="font-semibold text-slate-800">
                          رد {leave.reviewedByName || 'الإدارة'}:
                        </span>{' '}
                        {leave.decisionNote}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {activeSection === 'hr_records' && (
            <div className="space-y-3">
              {myHrActions.length === 0 ? (
                <div className="text-center py-10 text-slate-500 text-sm">
                  <Award className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                  لا توجد تقييمات أو حوافز مسجلة حتى الآن.
                </div>
              ) : (
                myHrActions.map((act) => (
                  <div
                    key={act.id}
                    className="p-4 rounded-xl border border-slate-200 bg-white space-y-1.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-bold text-slate-900">{act.title}</span>
                      <span className="text-xs font-semibold text-slate-600">
                        {STAFF_HR_ACTION_LABELS[act.actionType]}
                        {act.periodLabel ? ` · ${act.periodLabel}` : ''}
                      </span>
                    </div>
                    {typeof act.amountEgp === 'number' && act.amountEgp > 0 && (
                      <div className="text-xs font-bold text-emerald-700 tabular-nums">
                        قيمة الحافز / المكافأة: {act.amountEgp.toLocaleString('ar-EG')} ج.م
                      </div>
                    )}
                    {typeof act.ratingScore === 'number' && act.ratingScore > 0 && (
                      <div className="text-xs font-bold text-amber-700 tabular-nums">
                        درجة التقييم: {act.ratingScore} / 5
                      </div>
                    )}
                    {act.newTitle && (
                      <div className="text-xs font-bold text-indigo-700">
                        المسمى الجديد بعد الترقية: {act.newTitle}
                      </div>
                    )}
                    {act.details && (
                      <p className="text-xs text-slate-600 leading-relaxed">{act.details}</p>
                    )}
                    <div className="text-[11px] text-slate-400">
                      بواسطة: {act.createdByName}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>

      {previewImg && (
        <div
          className="fixed inset-0 z-60 bg-black/80 flex items-center justify-center p-6"
          onClick={() => setPreviewImg(null)}
        >
          <img
            src={previewImg}
            alt="معاينة المرفق"
            className="max-w-full max-h-[85vh] rounded-xl shadow-2xl border border-white/20"
          />
        </div>
      )}
    </div>
  );
}
