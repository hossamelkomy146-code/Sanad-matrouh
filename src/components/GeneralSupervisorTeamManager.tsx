import React, { useEffect, useMemo, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  Clock,
  Edit3,
  Loader2,
  Save,
  Shield,
  UserCheck,
  UserPlus,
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
  ALL_SUPERVISOR_SCOPES,
  getEffectiveStaffRole,
  getStaffRoleLabel,
  getSupervisorScopeLabel,
  STAFF_SHIFT_LABELS,
  SUPERVISOR_SCOPES_META,
  type StaffShiftType,
  type Supervisor,
  type SupervisorScope,
} from '../types';

function emailToId(email: string): string {
  return email.trim().toLowerCase().replace(/[^a-z0-9]/g, '_');
}

interface GeneralSupervisorTeamManagerProps {
  currentUserUid: string;
  currentUserName: string;
}

export function GeneralSupervisorTeamManager({
  currentUserUid,
  currentUserName,
}: GeneralSupervisorTeamManagerProps) {
  const [staff, setStaff] = useState<Supervisor[]>([]);
  const [loading, setLoading] = useState(true);

  // Add new scoped supervisor or customer service agent
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newRole, setNewRole] = useState<'scoped' | 'customer_service'>('scoped');
  const [newScopes, setNewScopes] = useState<SupervisorScope[]>([]);
  const [newShiftType, setNewShiftType] = useState<StaffShiftType>('morning');
  const [newShiftHours, setNewShiftHours] = useState('09:00 ص - 05:00 م');
  const [adding, setAdding] = useState(false);
  const [formMsg, setFormMsg] = useState<string | null>(null);
  const [formErr, setFormErr] = useState<string | null>(null);

  // Edit existing scoped supervisor / CS
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editRole, setEditRole] = useState<'scoped' | 'customer_service'>('scoped');
  const [editScopes, setEditScopes] = useState<SupervisorScope[]>([]);
  const [editShiftType, setEditShiftType] = useState<StaffShiftType>('morning');
  const [editShiftHours, setEditShiftHours] = useState('');
  const [editShiftDays, setEditShiftDays] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  // Suspend modal state
  const [suspendingTarget, setSuspendingTarget] = useState<Supervisor | null>(null);
  const [suspendReason, setSuspendReason] = useState('');
  const [savingSuspend, setSavingSuspend] = useState(false);

  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, 'supervisors'),
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Supervisor, 'id'>),
        }));
        setStaff(list);
        setLoading(false);
      },
      (err) => {
        setLoading(false);
        handleFirestoreError(err, OperationType.LIST, 'supervisors');
      }
    );
    return () => unsub();
  }, []);

  // General Supervisor manages Scoped Supervisors & Customer Service agents (never CEO/CFO/HR/General)
  const manageableTeam = useMemo(
    () =>
      staff.filter((s) => {
        const r = getEffectiveStaffRole(s);
        return r === 'scoped' || r === 'customer_service';
      }),
    [staff]
  );

  const toggleScope = (list: SupervisorScope[], sc: SupervisorScope): SupervisorScope[] =>
    list.includes(sc) ? list.filter((x) => x !== sc) : [...list, sc];

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormErr(null);
    setFormMsg(null);
    const cleanEmail = newEmail.trim().toLowerCase();
    const cleanName = newName.trim();
    if (!cleanEmail.includes('@') || cleanName.length < 2) {
      setFormErr('يرجى إدخال الاسم والبريد الإلكتروني بشكل صحيح.');
      return;
    }
    if (newRole === 'scoped' && newScopes.length === 0) {
      setFormErr('يرجى اختيار خدمة واحدة على الأقل للمشرف المخصص.');
      return;
    }

    setAdding(true);
    const docId = emailToId(cleanEmail);
    const path = `supervisors/${docId}`;
    try {
      await setDoc(doc(db, 'supervisors', docId), {
        email: cleanEmail,
        name: cleanName.slice(0, 120),
        role: newRole,
        scopes: newRole === 'scoped' ? newScopes : [],
        active: true,
        shiftType: newShiftType,
        shiftHours: newShiftHours.trim().slice(0, 80),
        shiftDays: 'السبت - الخميس',
        addedBy: currentUserUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setNewName('');
      setNewEmail('');
      setNewScopes([]);
      setFormMsg(`تمت إضافة ${cleanName} إلى الفريق بنجاح.`);
    } catch (err) {
      setFormErr('تعذر إضافة العضو. تأكد من عدم وجود هذا الحساب بصلاحية إدارية أعلى.');
      handleFirestoreError(err, OperationType.CREATE, path);
    } finally {
      setAdding(false);
    }
  };

  const startEdit = (sup: Supervisor) => {
    setEditingId(sup.id);
    setEditRole(sup.role === 'customer_service' ? 'customer_service' : 'scoped');
    setEditScopes(Array.isArray(sup.scopes) ? sup.scopes : []);
    setEditShiftType(sup.shiftType ?? 'morning');
    setEditShiftHours(sup.shiftHours ?? '09:00 ص - 05:00 م');
    setEditShiftDays(sup.shiftDays ?? 'السبت - الخميس');
  };

  const handleSaveEdit = async (sup: Supervisor) => {
    if (editRole === 'scoped' && editScopes.length === 0) {
      setFormErr('يجب اختيار خدمة واحدة على الأقل عند تعيين الدور كمشرف خدمات محددة.');
      return;
    }
    setSavingEdit(true);
    setFormErr(null);
    const path = `supervisors/${sup.id}`;
    try {
      await updateDoc(doc(db, 'supervisors', sup.id), {
        role: editRole,
        scopes: editRole === 'scoped' ? editScopes : [],
        shiftType: editShiftType,
        shiftHours: editShiftHours.trim().slice(0, 80),
        shiftDays: editShiftDays.trim().slice(0, 80),
        updatedAt: serverTimestamp(),
      });
      setEditingId(null);
      setFormMsg(`تم تحديث صلاحيات وشيفت ${sup.name} بنجاح.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleConfirmSuspend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!suspendingTarget) return;
    setSavingSuspend(true);
    const path = `supervisors/${suspendingTarget.id}`;
    try {
      await updateDoc(doc(db, 'supervisors', suspendingTarget.id), {
        active: false,
        suspensionReason: (suspendReason.trim() || 'إيقاف مؤقت بواسطة المشرف العام').slice(0, 300),
        suspendedBy: currentUserName.slice(0, 120),
        suspendedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setSuspendingTarget(null);
      setSuspendReason('');
      setFormMsg(`تم إيقاف حساب ${suspendingTarget.name} مؤقتاً ومنع وصوله للوحات الإشراف فوراً.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    } finally {
      setSavingSuspend(false);
    }
  };

  const handleReactivate = async (sup: Supervisor) => {
    const path = `supervisors/${sup.id}`;
    try {
      await updateDoc(doc(db, 'supervisors', sup.id), {
        active: true,
        suspensionReason: '',
        suspendedBy: '',
        updatedAt: serverTimestamp(),
      });
      setFormMsg(`تمت إعادة تفعيل حساب ${sup.name} بنجاح.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  return (
    <div className="space-y-5">
      {formMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-700" />
            <span>{formMsg}</span>
          </div>
          <button type="button" onClick={() => setFormMsg(null)}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
      {formErr && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
          {formErr}
        </div>
      )}

      {/* Add Scoped Supervisor or Customer Service */}
      <form
        onSubmit={handleAddMember}
        className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4"
      >
        <div className="flex items-center gap-2">
          <UserPlus className="w-5 h-5 text-emerald-700" />
          <h3 className="text-base font-bold text-slate-900">
            إضافة مشرف خدمة أو موظف خدمة عملاء وتحديد الشيفت
          </h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <input
            type="text"
            required
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="الاسم الكامل"
            className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-xs"
          />
          <input
            type="email"
            required
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
            placeholder="البريد الإلكتروني (Gmail)"
            className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-xs"
          />
          <select
            value={newRole}
            onChange={(e) => setNewRole(e.target.value as 'scoped' | 'customer_service')}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-semibold"
          >
            <option value="scoped">مشرف خدمات محددة</option>
            <option value="customer_service">خدمة عملاء</option>
          </select>
          <select
            value={newShiftType}
            onChange={(e) => setNewShiftType(e.target.value as StaffShiftType)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-semibold"
          >
            {(Object.keys(STAFF_SHIFT_LABELS) as StaffShiftType[]).map((k) => (
              <option key={k} value={k}>
                {STAFF_SHIFT_LABELS[k]}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <input
            type="text"
            value={newShiftHours}
            onChange={(e) => setNewShiftHours(e.target.value)}
            placeholder="ساعات الشيفت (مثال: 09:00 ص - 05:00 م)"
            className="rounded-xl border border-slate-300 px-3.5 py-2 text-xs"
          />
        </div>

        {newRole === 'scoped' && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-slate-700">اختر الخدمات المسندة للمشرف:</span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setNewScopes(ALL_SUPERVISOR_SCOPES)}
                  className="text-emerald-700 font-semibold hover:underline"
                >
                  تحديد الكل
                </button>
                <button
                  type="button"
                  onClick={() => setNewScopes([])}
                  className="text-slate-500 font-semibold hover:underline"
                >
                  مسح
                </button>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {SUPERVISOR_SCOPES_META.map((sc) => {
                const checked = newScopes.includes(sc.id);
                return (
                  <label
                    key={sc.id}
                    className={`flex items-center gap-2 p-2.5 rounded-xl border text-xs cursor-pointer transition-colors ${
                      checked
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-950 font-semibold'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => setNewScopes((prev) => toggleScope(prev, sc.id))}
                      className="accent-emerald-700"
                    />
                    <span className="truncate">{sc.labelAr}</span>
                  </label>
                );
              })}
            </div>
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={adding}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-xs font-bold"
          >
            {adding ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />}
            <span>إضافة للفريق</span>
          </button>
        </div>
      </form>

      {/* Live Roster Management */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-900">
            تنظيم أعمال المشرفين وتنقل الصلاحيات والشيفتات والإيقاف المؤقت ({manageableTeam.length})
          </h3>
        </div>

        {loading ? (
          <div className="py-8 text-center text-xs text-slate-500">جارٍ تحميل الفريق...</div>
        ) : manageableTeam.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-500">
            لا يوجد مشرفو خدمات أو موظفو خدمة عملاء مسجلون حالياً.
          </div>
        ) : (
          <div className="space-y-3">
            {manageableTeam.map((sup) => {
              const isEditing = editingId === sup.id;
              const isSuspended = sup.active === false;
              return (
                <div
                  key={sup.id}
                  className={`p-4 rounded-xl border space-y-3 ${
                    isSuspended ? 'border-rose-200 bg-rose-50/40' : 'border-slate-200 bg-slate-50/40'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="text-sm font-bold text-slate-900 flex items-center gap-2">
                        <span>{sup.name}</span>
                        <span className="text-xs font-semibold text-teal-800">
                          · {getStaffRoleLabel(sup.role)}
                        </span>
                        {isSuspended && (
                          <span className="text-xs font-bold text-rose-700">· موقوف مؤقتاً</span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5 flex flex-wrap items-center gap-2">
                        <span>{sup.email}</span>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" />
                          {sup.shiftType ? STAFF_SHIFT_LABELS[sup.shiftType] : 'شيفت غير محدد'}
                          {sup.shiftHours ? ` (${sup.shiftHours})` : ''}
                        </span>
                      </div>
                      {sup.role === 'scoped' && Array.isArray(sup.scopes) && sup.scopes.length > 0 && (
                        <div className="text-xs text-slate-700 mt-1.5">
                          <strong>الخدمات المسندة:</strong>{' '}
                          {sup.scopes.map((s) => getSupervisorScopeLabel(s)).join(' · ')}
                        </div>
                      )}
                      {isSuspended && sup.suspensionReason && (
                        <div className="text-xs text-rose-800 mt-1">
                          <strong>سبب الإيقاف:</strong> {sup.suspensionReason}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => (isEditing ? setEditingId(null) : startEdit(sup))}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-800"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>{isEditing ? 'إغلاق التعديل' : 'نقل الصلاحيات والشيفت'}</span>
                      </button>

                      {isSuspended ? (
                        <button
                          type="button"
                          onClick={() => handleReactivate(sup)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold"
                        >
                          <UserCheck className="w-3.5 h-3.5" />
                          <span>إعادة تفعيل</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setSuspendingTarget(sup);
                            setSuspendReason('');
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-700 hover:bg-rose-800 text-white text-xs font-semibold"
                        >
                          <Ban className="w-3.5 h-3.5" />
                          <span>إيقاف مؤقت</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {isEditing && (
                    <div className="pt-3 border-t border-slate-200 space-y-3 bg-white p-4 rounded-xl">
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            الدور الوظيفي
                          </label>
                          <select
                            value={editRole}
                            onChange={(e) => setEditRole(e.target.value as 'scoped' | 'customer_service')}
                            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold"
                          >
                            <option value="scoped">مشرف خدمات محددة</option>
                            <option value="customer_service">خدمة عملاء</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            فترة الشيفت
                          </label>
                          <select
                            value={editShiftType}
                            onChange={(e) => setEditShiftType(e.target.value as StaffShiftType)}
                            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold"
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
                            ساعات العمل
                          </label>
                          <input
                            type="text"
                            value={editShiftHours}
                            onChange={(e) => setEditShiftHours(e.target.value)}
                            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            أيام العمل
                          </label>
                          <input
                            type="text"
                            value={editShiftDays}
                            onChange={(e) => setEditShiftDays(e.target.value)}
                            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                          />
                        </div>
                      </div>

                      {editRole === 'scoped' && (
                        <div className="space-y-2">
                          <div className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                            <Shield className="w-4 h-4 text-emerald-700" />
                            <span>إضافة أو إزالة الخدمات المسندة لهذا المشرف:</span>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                            {SUPERVISOR_SCOPES_META.map((sc) => {
                              const checked = editScopes.includes(sc.id);
                              return (
                                <label
                                  key={sc.id}
                                  className={`flex items-center gap-2 p-2 rounded-lg border text-xs cursor-pointer ${
                                    checked
                                      ? 'border-emerald-600 bg-emerald-50 text-emerald-950 font-semibold'
                                      : 'border-slate-200 bg-white text-slate-700'
                                  }`}
                                >
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() => setEditScopes((prev) => toggleScope(prev, sc.id))}
                                    className="accent-emerald-700"
                                  />
                                  <span className="truncate">{sc.labelAr}</span>
                                </label>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="px-3.5 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700"
                        >
                          إلغاء
                        </button>
                        <button
                          type="button"
                          disabled={savingEdit}
                          onClick={() => handleSaveEdit(sup)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold"
                        >
                          {savingEdit ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                          <span>حفظ التعديلات</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Temporary Suspension Confirm Modal */}
      {suspendingTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"
          onClick={() => setSuspendingTarget(null)}
        >
          <form
            onSubmit={handleConfirmSuspend}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white rounded-2xl border border-slate-200 p-6 space-y-4 shadow-2xl"
          >
            <h3 className="text-base font-bold text-slate-900">
              تأكيد الإيقاف المؤقت لحساب: {suspendingTarget.name}
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              سيتم منع هذا الموظف فوراً من فتح لوحة الإشراف أو تنفيذ أي إجراءات لحين إعادة تفعيله.
            </p>
            <textarea
              rows={3}
              required
              maxLength={300}
              value={suspendReason}
              onChange={(e) => setSuspendReason(e.target.value)}
              placeholder="اكتب سبب الإيقاف المؤقت..."
              className="w-full rounded-xl border border-slate-300 p-3 text-xs"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSuspendingTarget(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={savingSuspend}
                className="px-4 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold"
              >
                {savingSuspend ? 'جارٍ الإيقاف...' : 'تأكيد الإيقاف المؤقت'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
