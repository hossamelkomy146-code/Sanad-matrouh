import React, { useEffect, useState } from 'react';
import { doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import {
  AlertCircle,
  CalendarOff,
  CheckCircle2,
  HeartHandshake,
  Percent,
  RefreshCw,
  Settings2,
  UserPlus,
  X,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import {
  CLINIC_DOCTOR_STATUS_META,
  CLINIC_SPECIALTIES,
  CLINIC_WORKING_DAYS,
  ClinicDoctor,
  ClinicWorkingDay,
  UserProfile,
} from '../../types';
import { triggerHaptic } from '../../utils/appExperience';
import { DEFAULT_WORKING_DAYS, formatDoctorTitle } from '../../utils/clinicHelpers';

export interface ClinicDoctorRegisterTabProps {
  userUid: string | null;
  userProfile: UserProfile | null;
  isSupervisor: boolean;
  todayIso: string;
  mySubmittedDoctors: ClinicDoctor[];
  prefillDirectoryDoctor?: ClinicDoctor | null;
  onClearPrefill?: () => void;
  onRequestAuth: (actionLabel?: string) => void;
}

export function ClinicDoctorRegisterTab({
  userUid,
  userProfile,
  isSupervisor,
  todayIso,
  mySubmittedDoctors,
  prefillDirectoryDoctor,
  onClearPrefill,
  onRequestAuth,
}: ClinicDoctorRegisterTabProps) {
  const [editingDoctorId, setEditingDoctorId] = useState<string | null>(null);
  const [docName, setDocName] = useState('');
  const [docSpecialtyChoice, setDocSpecialtyChoice] = useState<string>(CLINIC_SPECIALTIES[0]);
  const [docCustomSpecialty, setDocCustomSpecialty] = useState('');
  const [docAddress, setDocAddress] = useState('');
  const [docPhone, setDocPhone] = useState('');
  const [docBookingHours, setDocBookingHours] = useState('');
  const [docNotes, setDocNotes] = useState('');
  const [docCheckupFee, setDocCheckupFee] = useState('');
  const [docConsultationFee, setDocConsultationFee] = useState('');
  const [docSanadDiscount, setDocSanadDiscount] = useState('');
  const [docWorkingDays, setDocWorkingDays] = useState<ClinicWorkingDay[]>(DEFAULT_WORKING_DAYS);
  const [docDailyLimit, setDocDailyLimit] = useState('');
  const [docVacationNote, setDocVacationNote] = useState('');
  const [submittingDoctor, setSubmittingDoctor] = useState(false);
  const [doctorFormError, setDoctorFormError] = useState<string | null>(null);
  const [doctorFormSuccess, setDoctorFormSuccess] = useState<string | null>(null);
  const [closedDateInputByDoc, setClosedDateInputByDoc] = useState<Record<string, string>>({});
  const [savingDoctorQuickId, setSavingDoctorQuickId] = useState<string | null>(null);

  useEffect(() => {
    if (!prefillDirectoryDoctor) return;
    setEditingDoctorId(null);
    setDocName(prefillDirectoryDoctor.doctorName);
    if (CLINIC_SPECIALTIES.includes(prefillDirectoryDoctor.specialty)) {
      setDocSpecialtyChoice(prefillDirectoryDoctor.specialty);
      setDocCustomSpecialty('');
    } else {
      setDocSpecialtyChoice('تخصص آخر');
      setDocCustomSpecialty(prefillDirectoryDoctor.specialty);
    }
    setDocAddress(prefillDirectoryDoctor.address || '');
    setDocPhone(prefillDirectoryDoctor.clinicPhone || '');
    setDocBookingHours(
      prefillDirectoryDoctor.bookingHours &&
        !prefillDirectoryDoctor.bookingHours.includes('يُنصح بالاتصال')
        ? prefillDirectoryDoctor.bookingHours
        : ''
    );
    setDocNotes(prefillDirectoryDoctor.notes || '');
    setDoctorFormError(null);
    setDoctorFormSuccess(null);
  }, [prefillDirectoryDoctor]);

  function startEditingMyDoctor(doctor: ClinicDoctor) {
    setEditingDoctorId(doctor.id);
    setDocName(doctor.doctorName);
    if (CLINIC_SPECIALTIES.includes(doctor.specialty)) {
      setDocSpecialtyChoice(doctor.specialty);
      setDocCustomSpecialty('');
    } else {
      setDocSpecialtyChoice('تخصص آخر');
      setDocCustomSpecialty(doctor.specialty);
    }
    setDocAddress(doctor.address);
    setDocPhone(doctor.clinicPhone);
    setDocBookingHours(doctor.bookingHours);
    setDocNotes(doctor.notes || '');
    setDocCheckupFee(doctor.checkupFeeEgp ? String(doctor.checkupFeeEgp) : '');
    setDocConsultationFee(doctor.consultationFeeEgp ? String(doctor.consultationFeeEgp) : '');
    setDocSanadDiscount(doctor.sanadDiscountPercent ? String(doctor.sanadDiscountPercent) : '');
    setDocWorkingDays(
      doctor.workingDays && doctor.workingDays.length > 0
        ? doctor.workingDays
        : DEFAULT_WORKING_DAYS
    );
    setDocDailyLimit(doctor.dailyBookingLimit ? String(doctor.dailyBookingLimit) : '');
    setDocVacationNote(doctor.vacationNote || '');
    setDoctorFormError(null);
    setDoctorFormSuccess(null);
  }

  function resetDoctorForm() {
    setEditingDoctorId(null);
    setDocName('');
    setDocSpecialtyChoice(CLINIC_SPECIALTIES[0]);
    setDocCustomSpecialty('');
    setDocAddress('');
    setDocPhone('');
    setDocBookingHours('');
    setDocNotes('');
    setDocCheckupFee('');
    setDocConsultationFee('');
    setDocSanadDiscount('');
    setDocWorkingDays(DEFAULT_WORKING_DAYS);
    setDocDailyLimit('');
    setDocVacationNote('');
    setDoctorFormError(null);
    onClearPrefill?.();
  }

  function toggleWorkingDay(dayKey: ClinicWorkingDay) {
    setDocWorkingDays((prev) =>
      prev.includes(dayKey) ? prev.filter((d) => d !== dayKey) : [...prev, dayKey]
    );
  }

  async function handleToggleClosedDateForDoctor(doctor: ClinicDoctor, isoDate: string) {
    if (!userUid || !isoDate) return;
    const current = doctor.closedDates || [];
    const exists = current.includes(isoDate);
    let next: string[];
    if (exists) {
      next = current.filter((d) => d !== isoDate);
    } else {
      if (current.length >= 30) {
        next = [...current.slice(1), isoDate];
      } else {
        next = [...current, isoDate].sort();
      }
    }

    setSavingDoctorQuickId(doctor.id);
    const path = `clinicDoctors/${doctor.id}`;
    try {
      await updateDoc(doc(db, 'clinicDoctors', doctor.id), {
        closedDates: next,
        updatedAt: serverTimestamp(),
      });
      triggerHaptic('success');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    } finally {
      setSavingDoctorQuickId(null);
    }
  }

  async function handleSubmitDoctorForm(e: React.FormEvent) {
    e.preventDefault();
    if (!userUid) {
      onRequestAuth('إضافة دكتور في سند عيادة');
      return;
    }

    const cleanName = docName.trim().slice(0, 120);
    const resolvedSpecialty = (
      docSpecialtyChoice === 'تخصص آخر' ? docCustomSpecialty : docSpecialtyChoice
    )
      .trim()
      .slice(0, 80);
    const cleanAddress = docAddress.trim().slice(0, 300);
    const cleanPhone = docPhone.trim().slice(0, 25);
    const cleanHours = docBookingHours.trim().slice(0, 200);
    const cleanNotes = docNotes.trim().slice(0, 400);
    const checkupFeeEgp = Math.max(0, Math.min(20000, Math.round(Number(docCheckupFee) || 0)));
    const consultationFeeEgp = Math.max(
      0,
      Math.min(20000, Math.round(Number(docConsultationFee) || 0))
    );
    const sanadDiscountPercent = Math.max(
      0,
      Math.min(80, Math.round(Number(docSanadDiscount) || 0))
    );
    const dailyBookingLimit = Math.max(0, Math.min(200, Math.round(Number(docDailyLimit) || 0)));
    const vacationNote = docVacationNote.trim().slice(0, 200);

    if (cleanName.length < 2) {
      setDoctorFormError('يرجى إدخال اسم الدكتور بالكامل.');
      return;
    }
    if (resolvedSpecialty.length < 2) {
      setDoctorFormError('يرجى تحديد التخصص الطبي للدكتور.');
      return;
    }
    if (cleanAddress.length < 5) {
      setDoctorFormError('يرجى إدخال عنوان العيادة بالتفصيل.');
      return;
    }
    if (cleanPhone.length < 7) {
      setDoctorFormError('يرجى إدخال رقم هاتف العيادة الصحيح للحجز.');
      return;
    }
    if (cleanHours.length < 3) {
      setDoctorFormError('يرجى إدخال مواعيد فتح الحجز (مثال: يومياً من 5 مساءً حتى 10 مساءً).');
      return;
    }

    setSubmittingDoctor(true);
    setDoctorFormError(null);
    setDoctorFormSuccess(null);

    try {
      const existingOwned = editingDoctorId
        ? mySubmittedDoctors.find((d) => d.id === editingDoctorId)
        : null;

      if (existingOwned && existingOwned.status === 'approved') {
        await updateDoc(doc(db, 'clinicDoctors', existingOwned.id), {
          address: cleanAddress,
          clinicPhone: cleanPhone,
          bookingHours: cleanHours,
          notes: cleanNotes,
          checkupFeeEgp,
          consultationFeeEgp,
          sanadDiscountPercent,
          workingDays: docWorkingDays,
          dailyBookingLimit,
          vacationNote,
          updatedAt: serverTimestamp(),
        });
        triggerHaptic('success');
        setDoctorFormSuccess('تم تحديث بيانات وأسعار ومواعيد عيادتك المعتمدة بنجاح.');
        resetDoctorForm();
      } else if (existingOwned && existingOwned.status === 'rejected') {
        await updateDoc(doc(db, 'clinicDoctors', existingOwned.id), {
          doctorName: cleanName,
          specialty: resolvedSpecialty,
          address: cleanAddress,
          clinicPhone: cleanPhone,
          bookingHours: cleanHours,
          notes: cleanNotes,
          checkupFeeEgp,
          consultationFeeEgp,
          sanadDiscountPercent,
          workingDays: docWorkingDays,
          dailyBookingLimit,
          vacationNote,
          status: 'pending',
          active: false,
          rejectionReason: '',
          approvedByName: '',
          updatedAt: serverTimestamp(),
        });
        triggerHaptic('success');
        setDoctorFormSuccess(
          'تم تعديل البيانات وإعادة إرسال طلب إضافة الدكتور للمشرفين بنجاح. سيظهر للمستخدمين فور الموافقة.'
        );
        resetDoctorForm();
      } else {
        const newDoctorId = `doc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        await setDoc(doc(db, 'clinicDoctors', newDoctorId), {
          doctorName: cleanName,
          specialty: resolvedSpecialty,
          address: cleanAddress,
          clinicPhone: cleanPhone,
          bookingHours: cleanHours,
          notes: cleanNotes,
          checkupFeeEgp,
          consultationFeeEgp,
          sanadDiscountPercent,
          workingDays: docWorkingDays,
          dailyBookingLimit,
          closedDates: [],
          vacationNote,
          communityPartnerBadge: isSupervisor,
          status: isSupervisor ? 'approved' : 'pending',
          active: isSupervisor,
          submittedByUid: userUid,
          rejectionReason: '',
          approvedByName: isSupervisor ? userProfile?.fullName || 'مشرف سند' : '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        triggerHaptic('success');
        setDoctorFormSuccess(
          isSupervisor
            ? `تمت إضافة ${formatDoctorTitle(cleanName)} واعتماده فوراً للظهور في سند عيادة.`
            : `تم إرسال طلب إضافة ${formatDoctorTitle(cleanName)} إلى المشرفين بنجاح! سيظهر الدكتور للمستخدمين للحجز فور اعتماد المشرفين.`
        );
        resetDoctorForm();
      }
    } catch (err) {
      setDoctorFormError('تعذر إرسال البيانات حالياً. يرجى المحاولة مرة أخرى.');
      handleFirestoreError(err, OperationType.WRITE, 'clinicDoctors');
    } finally {
      setSubmittingDoctor(false);
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Registration / Settings Form */}
      <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="space-y-1">
            <h2 className="font-display text-lg font-extrabold text-[#13202C] flex items-center gap-2">
              <UserPlus className="w-5 h-5 text-emerald-700" />
              <span>
                {editingDoctorId
                  ? 'تعديل بيانات وأسعار ومواعيد العيادة'
                  : prefillDirectoryDoctor
                    ? `ربط حساب ${formatDoctorTitle(prefillDirectoryDoctor.doctorName)}`
                    : 'إضافة دكتور جديد في سند عيادة'}
              </span>
            </h2>
            <p className="text-xs text-slate-500 leading-relaxed">
              {prefillDirectoryDoctor
                ? 'تم تعبئة بيانات العيادة تلقائياً من دليل مطروح الطبي — راجع رقم الهاتف ومواعيد الحجز واضغط إرسال لربط الحساب واستلام تنبيهات الحجز المباشر فوراً.'
                : 'املأ بيانات العيادة والأسعار وأيام العمل ليتم إرسال الطلب للمشرفين للموافقة، وفور الاعتماد تظهر العيادة بشارة «شريك سند المجتمعي» للحجز المجاني.'}
            </p>
          </div>
          {(editingDoctorId || prefillDirectoryDoctor) && (
            <button
              type="button"
              onClick={resetDoctorForm}
              className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 cursor-pointer shrink-0"
            >
              إلغاء التعديل
            </button>
          )}
        </div>

        {/* Free Community Reminder inside Add Doctor Page */}
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3.5 flex items-start gap-2.5 text-xs text-emerald-900">
          <HeartHandshake className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
          <div className="leading-relaxed">
            <strong>إدراج العيادة وحجز المرضى مجاني تماماً 100%:</strong> لا يتقاضى تطبيق سند أي
            رسوم اشتراك أو عمولات على الكشوفات أو الاستشارات — الخدمة مقدمة بالكامل ضمن{' '}
            <strong>الدور المجتمعي الذي يقدمه سند</strong>.
          </div>
        </div>

        {!userUid ? (
          <div className="rounded-xl bg-amber-50 border border-amber-200 p-5 text-center space-y-3">
            <p className="text-xs font-bold text-[#13202C]">
              يرجى تسجيل الدخول أولاً لتتمكن من إرسال طلب إضافة الدكتور ومتابعة حالة الموافقة
              وحجوزات عيادتك.
            </p>
            <button
              type="button"
              onClick={() => onRequestAuth('تسجيل دكتور في سند عيادة')}
              className="px-5 py-2.5 rounded-xl bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-xs font-extrabold cursor-pointer"
            >
              تسجيل الدخول الآن
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmitDoctorForm} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-[#13202C]">
                  اسم الدكتور <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  disabled={
                    !!editingDoctorId &&
                    mySubmittedDoctors.find((d) => d.id === editingDoctorId)?.status === 'approved'
                  }
                  value={docName}
                  onChange={(e) => setDocName(e.target.value)}
                  placeholder="مثال: د. أحمد محمود علي"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F8F9FA] border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600 focus:bg-white disabled:opacity-60"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-[#13202C]">
                  التخصص الطبي <span className="text-rose-600">*</span>
                </label>
                <select
                  value={docSpecialtyChoice}
                  disabled={
                    !!editingDoctorId &&
                    mySubmittedDoctors.find((d) => d.id === editingDoctorId)?.status === 'approved'
                  }
                  onChange={(e) => setDocSpecialtyChoice(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F8F9FA] border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600 focus:bg-white disabled:opacity-60 cursor-pointer"
                >
                  {CLINIC_SPECIALTIES.map((spec) => (
                    <option key={spec} value={spec}>
                      {spec}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {docSpecialtyChoice === 'تخصص آخر' && (
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-[#13202C]">
                  اكتب التخصص الطبي <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={docCustomSpecialty}
                  onChange={(e) => setDocCustomSpecialty(e.target.value)}
                  placeholder="مثال: تغذية علاجية / جراحة أوعية دموية..."
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F8F9FA] border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600 focus:bg-white"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-[#13202C]">
                عنوان العيادة بالتفصيل <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                required
                value={docAddress}
                onChange={(e) => setDocAddress(e.target.value)}
                placeholder="مثال: شارع الجمهورية - برج الأطباء - الدور الثالث - أعلى صيدلية الشفاء"
                className="w-full px-3.5 py-2.5 text-sm bg-[#F8F9FA] border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600 focus:bg-white"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-[#13202C]">
                  رقم العيادة للحجز <span className="text-rose-600">*</span>
                </label>
                <input
                  type="tel"
                  required
                  dir="ltr"
                  value={docPhone}
                  onChange={(e) => setDocPhone(e.target.value)}
                  placeholder="01012345678"
                  className="w-full px-3.5 py-2.5 text-sm text-right font-mono-nums bg-[#F8F9FA] border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600 focus:bg-white"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-[#13202C]">
                  مواعيد فتح الحجز <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={docBookingHours}
                  onChange={(e) => setDocBookingHours(e.target.value)}
                  placeholder="مثال: السبت إلى الخميس من 5 م حتى 10 م"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F8F9FA] border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600 focus:bg-white"
                />
              </div>
            </div>

            {/* Transparent Clinic Fees + Optional Sanad Discount */}
            <div className="rounded-xl bg-amber-50/60 border border-amber-200 p-4 space-y-3">
              <div className="text-xs font-extrabold text-[#13202C] flex items-center gap-1.5">
                <Percent className="w-4 h-4 text-[#C86D24]" />
                <span>سعر الكشف والاستشارة وخصم عملاء سند (اختياري)</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="block text-[11px] font-bold text-slate-700">
                    سعر الكشف (ج.م)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={20000}
                    value={docCheckupFee}
                    onChange={(e) => setDocCheckupFee(e.target.value)}
                    placeholder="مثال: 250"
                    className="w-full px-3 py-2 text-sm font-mono-nums bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] font-bold text-slate-700">
                    سعر الاستشارة (ج.م)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={20000}
                    value={docConsultationFee}
                    onChange={(e) => setDocConsultationFee(e.target.value)}
                    placeholder="مثال: 100"
                    className="w-full px-3 py-2 text-sm font-mono-nums bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] font-bold text-[#9A4E12]">
                    خصم خاص لعملاء سند (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={80}
                    value={docSanadDiscount}
                    onChange={(e) => setDocSanadDiscount(e.target.value)}
                    placeholder="مثال: 15"
                    className="w-full px-3 py-2 text-sm font-mono-nums bg-white border border-amber-300 rounded-xl focus:outline-none focus:border-[#C86D24]"
                  />
                </div>
              </div>
            </div>

            {/* Working Days + Daily Limit + Vacation Note */}
            <div className="rounded-xl bg-[#F8F9FA] border border-slate-200 p-4 space-y-3">
              <div className="text-xs font-extrabold text-[#13202C] flex items-center gap-1.5">
                <Settings2 className="w-4 h-4 text-emerald-700" />
                <span>جدول أيام العمل والحد اليومي للحجز</span>
              </div>
              <div className="space-y-1.5">
                <label className="block text-[11px] font-bold text-slate-600">
                  أيام عمل العيادة الأسبوعية:
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {CLINIC_WORKING_DAYS.map((day) => {
                    const active = docWorkingDays.includes(day.key);
                    return (
                      <button
                        key={day.key}
                        type="button"
                        onClick={() => toggleWorkingDay(day.key)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                          active
                            ? 'bg-emerald-700 text-white border-emerald-700'
                            : 'bg-white text-slate-600 border-slate-200 hover:border-emerald-400'
                        }`}
                      >
                        {day.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-[11px] font-bold text-slate-700">
                    الحد الأقصى للحجوزات اليومية (0 = مفتوح)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={200}
                    value={docDailyLimit}
                    onChange={(e) => setDocDailyLimit(e.target.value)}
                    placeholder="مثال: 20"
                    className="w-full px-3 py-2 text-sm font-mono-nums bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] font-bold text-slate-700">
                    تنبيه إجازة أو ملاحظة مواعيد (اختياري)
                  </label>
                  <input
                    type="text"
                    maxLength={200}
                    value={docVacationNote}
                    onChange={(e) => setDocVacationNote(e.target.value)}
                    placeholder="مثال: العيادة إجازة يوم الجمعة فقط"
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-[#13202C]">
                نبذة أو ملاحظات إضافية (اختياري)
              </label>
              <textarea
                rows={3}
                value={docNotes}
                onChange={(e) => setDocNotes(e.target.value)}
                placeholder="مثال: استشاري الباطنة والسكر — الحجز بأسبقية الحضور أو بالموعد المسبق..."
                className="w-full px-3.5 py-2.5 text-sm bg-[#F8F9FA] border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600 focus:bg-white resize-none"
              />
            </div>

            {doctorFormError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{doctorFormError}</span>
              </div>
            )}

            {doctorFormSuccess && (
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs font-bold flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>{doctorFormSuccess}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submittingDoctor}
              className="w-full py-3.5 px-5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-extrabold transition-colors disabled:opacity-50 cursor-pointer flex items-center justify-center gap-2"
            >
              <UserPlus className="w-4 h-4" />
              <span>
                {submittingDoctor
                  ? 'جاري إرسال الطلب...'
                  : editingDoctorId
                    ? 'حفظ التعديلات'
                    : 'إرسال طلب إضافة الدكتور للمشرفين'}
              </span>
            </button>
          </form>
        )}
      </div>

      {/* Right Column: How it works + My Submitted Clinics + Quick Vacation/Off-Days Manager */}
      <div className="lg:col-span-5 space-y-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
          <h3 className="font-display text-sm font-extrabold text-[#13202C]">
            مميزات انضمام العيادة في سند عيادة
          </h3>
          <ol className="space-y-2.5 text-xs text-slate-600 leading-relaxed">
            <li className="flex items-start gap-2.5">
              <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-800 font-mono-nums font-extrabold text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                1
              </span>
              <span>
                ظهور العيادة بشارة <strong>«شريك سند المجتمعي»</strong> أمام موظفي الشركات وأسرهم
                مجاناً تماماً بدون عمولات.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-800 font-mono-nums font-extrabold text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                2
              </span>
              <span>
                تحكم كامل في <strong>أيام العمل والإجازات وإغلاق الحجز ليوم محدد</strong> بضغطة
                واحدة، مع ترقيم تلقائي لأدوار المرضى.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-800 font-mono-nums font-extrabold text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                3
              </span>
              <span>
                كتابة <strong>روشتة رقمية وملخص طبي</strong> بعد الكشف يظهر فوراً في حساب المريض،
                ودردشة حية مع رسائل صوتية للاستفسارات.
              </span>
            </li>
          </ol>
        </div>

        {userUid && mySubmittedDoctors.length > 0 && (
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
            <h3 className="font-display text-sm font-extrabold text-[#13202C]">
              طلباتي وعياداتي المسجّلة ({mySubmittedDoctors.length})
            </h3>
            <div className="space-y-3">
              {mySubmittedDoctors.map((docItem) => {
                const meta = CLINIC_DOCTOR_STATUS_META[docItem.status];
                const closedDates = docItem.closedDates || [];
                const isClosedToday = closedDates.includes(todayIso);
                const dateInput = closedDateInputByDoc[docItem.id] || todayIso;

                return (
                  <div
                    key={docItem.id}
                    className="rounded-xl border border-slate-200 bg-[#F8F9FA] p-3.5 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-[#13202C] truncate">
                          {docItem.doctorName}
                        </div>
                        <div className="text-[11px] text-slate-500">{docItem.specialty}</div>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-md border text-[10px] font-bold shrink-0 ${meta.bgClass} ${meta.textClass}`}
                      >
                        {meta.label}
                      </span>
                    </div>

                    <div className="text-[11px] text-slate-600 space-y-1">
                      <div>العنوان: {docItem.address}</div>
                      <div>مواعيد الحجز: {docItem.bookingHours}</div>
                      {((docItem.checkupFeeEgp ?? 0) > 0 ||
                        (docItem.sanadDiscountPercent ?? 0) > 0) && (
                        <div className="font-bold text-emerald-800">
                          {(docItem.checkupFeeEgp ?? 0) > 0
                            ? `الكشف: ${docItem.checkupFeeEgp} ج.م`
                            : ''}
                          {(docItem.sanadDiscountPercent ?? 0) > 0
                            ? ` · خصم سند: ${docItem.sanadDiscountPercent}%`
                            : ''}
                        </div>
                      )}
                    </div>

                    {docItem.status === 'rejected' && docItem.rejectionReason && (
                      <div className="text-[11px] text-rose-800 bg-rose-50 border border-rose-200 rounded-lg p-2">
                        <strong>سبب الرفض:</strong> {docItem.rejectionReason}
                      </div>
                    )}

                    {/* Quick Off-Days / Close Booking Control for Approved Clinics */}
                    {docItem.status === 'approved' && (
                      <div className="rounded-lg bg-white border border-slate-200 p-3 space-y-2.5">
                        <div className="text-[11px] font-extrabold text-[#13202C] flex items-center gap-1.5">
                          <CalendarOff className="w-3.5 h-3.5 text-rose-600" />
                          <span>إدارة الإجازات وإغلاق أيام الحجز</span>
                        </div>

                        <button
                          type="button"
                          disabled={savingDoctorQuickId === docItem.id}
                          onClick={() => void handleToggleClosedDateForDoctor(docItem, todayIso)}
                          className={`w-full py-2 px-3 rounded-lg text-[11px] font-extrabold transition-colors cursor-pointer disabled:opacity-50 ${
                            isClosedToday
                              ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                              : 'bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200'
                          }`}
                        >
                          {isClosedToday
                            ? '✓ إعادة فتح الحجز لليوم'
                            : 'إغلاق حجز اليوم (إجازة / اكتمل العدد)'}
                        </button>

                        <div className="flex items-center gap-1.5">
                          <input
                            type="date"
                            min={todayIso}
                            value={dateInput}
                            onChange={(e) =>
                              setClosedDateInputByDoc((prev) => ({
                                ...prev,
                                [docItem.id]: e.target.value,
                              }))
                            }
                            className="flex-1 px-2.5 py-1.5 text-xs font-mono-nums bg-[#F8F9FA] border border-slate-200 rounded-lg"
                          />
                          <button
                            type="button"
                            disabled={savingDoctorQuickId === docItem.id || !dateInput}
                            onClick={() => void handleToggleClosedDateForDoctor(docItem, dateInput)}
                            className="px-3 py-1.5 rounded-lg bg-[#13202C] hover:bg-[#1E3142] text-white text-[11px] font-bold cursor-pointer disabled:opacity-50 shrink-0"
                          >
                            {closedDates.includes(dateInput) ? 'إعادة فتح' : 'إغلاق اليوم'}
                          </button>
                        </div>

                        {closedDates.length > 0 && (
                          <div className="flex flex-wrap gap-1 pt-0.5">
                            {closedDates.map((dIso) => (
                              <button
                                key={dIso}
                                type="button"
                                onClick={() => void handleToggleClosedDateForDoctor(docItem, dIso)}
                                title="اضغط لإزالة هذا اليوم من الإجازات"
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-50 border border-rose-200 text-rose-700 font-mono-nums text-[10px] font-bold hover:bg-rose-100 cursor-pointer"
                              >
                                <span>{dIso}</span>
                                <X className="w-3 h-3" />
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {(docItem.status === 'rejected' || docItem.status === 'approved') && (
                      <button
                        type="button"
                        onClick={() => startEditingMyDoctor(docItem)}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 hover:underline cursor-pointer"
                      >
                        <RefreshCw className="w-3 h-3" />
                        <span>
                          {docItem.status === 'rejected'
                            ? 'تعديل البيانات وإعادة الإرسال'
                            : 'تعديل الأسعار وأيام العمل وبيانات العيادة'}
                        </span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
