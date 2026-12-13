import React, { useMemo, useState } from 'react';
import {
  deleteDoc,
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  CalendarCheck2,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  HeartHandshake,
  MapPin,
  Phone,
  Plus,
  Search,
  Stethoscope,
  Trash2,
  XCircle,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  CLINIC_BOOKING_STATUS_META,
  CLINIC_DOCTOR_STATUS_META,
  CLINIC_SPECIALTIES,
  CLINIC_VISIT_TYPE_LABELS,
  ClinicBooking,
  ClinicBookingStatus,
  ClinicDoctor,
  ClinicDoctorStatus,
} from '../types';

interface SupervisorClinicManagerProps {
  supervisorUid: string;
  supervisorName: string;
  doctors: ClinicDoctor[];
  bookings: ClinicBooking[];
}

export function SupervisorClinicManager({
  supervisorUid,
  supervisorName,
  doctors,
  bookings,
}: SupervisorClinicManagerProps) {
  const [innerTab, setInnerTab] = useState<'doctors' | 'bookings'>('doctors');
  const [doctorFilter, setDoctorFilter] = useState<'all' | ClinicDoctorStatus>('all');
  const [bookingFilter, setBookingFilter] = useState<'all' | ClinicBookingStatus>('all');
  const [searchText, setSearchText] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rejectingDoctorId, setRejectingDoctorId] = useState<string | null>(null);
  const [rejectReasonDraft, setRejectReasonDraft] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  // Quick-add approved doctor directly by supervisor
  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newSpecialty, setNewSpecialty] = useState<string>(CLINIC_SPECIALTIES[0]);
  const [newAddress, setNewAddress] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newHours, setNewHours] = useState('');
  const [newNotes, setNewNotes] = useState('');
  const [savingNew, setSavingNew] = useState(false);

  const pendingDoctorsCount = useMemo(
    () => doctors.filter((d) => d.status === 'pending').length,
    [doctors]
  );
  const approvedDoctorsCount = useMemo(
    () => doctors.filter((d) => d.status === 'approved' && d.active).length,
    [doctors]
  );
  const pendingBookingsCount = useMemo(
    () => bookings.filter((b) => b.status === 'pending').length,
    [bookings]
  );

  const filteredDoctors = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return doctors.filter((d) => {
      if (doctorFilter !== 'all' && d.status !== doctorFilter) return false;
      if (!q) return true;
      return `${d.doctorName} ${d.specialty} ${d.address} ${d.clinicPhone} ${d.bookingHours}`
        .toLowerCase()
        .includes(q);
    });
  }, [doctors, doctorFilter, searchText]);

  const filteredBookings = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return bookings.filter((b) => {
      if (bookingFilter !== 'all' && b.status !== bookingFilter) return false;
      if (!q) return true;
      return `${b.bookingNumber} ${b.doctorName} ${b.doctorSpecialty} ${b.patientName} ${b.patientPhone} ${b.preferredDate}`
        .toLowerCase()
        .includes(q);
    });
  }, [bookings, bookingFilter, searchText]);

  async function handleApproveDoctor(doctor: ClinicDoctor) {
    setBusyId(doctor.id);
    setFeedback(null);
    const path = `clinicDoctors/${doctor.id}`;
    try {
      await updateDoc(doc(db, 'clinicDoctors', doctor.id), {
        status: 'approved',
        active: true,
        communityPartnerBadge: true,
        rejectionReason: '',
        approvedByName: supervisorName.slice(0, 120),
        updatedAt: serverTimestamp(),
      });
      setFeedback(`تم اعتماد د. ${doctor.doctorName} وإظهاره للمستخدمين في سند عيادة بنجاح.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    } finally {
      setBusyId(null);
    }
  }

  async function handleConfirmRejectDoctor(doctor: ClinicDoctor) {
    setBusyId(doctor.id);
    setFeedback(null);
    const path = `clinicDoctors/${doctor.id}`;
    try {
      await updateDoc(doc(db, 'clinicDoctors', doctor.id), {
        status: 'rejected',
        active: false,
        rejectionReason:
          rejectReasonDraft.trim().slice(0, 300) ||
          'يرجى مراجعة بيانات العيادة ورقم الهاتف وإعادة إرسال الطلب.',
        approvedByName: supervisorName.slice(0, 120),
        updatedAt: serverTimestamp(),
      });
      setRejectingDoctorId(null);
      setRejectReasonDraft('');
      setFeedback(`تم رفض طلب د. ${doctor.doctorName}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    } finally {
      setBusyId(null);
    }
  }

  async function handleToggleDoctorVisibility(doctor: ClinicDoctor) {
    setBusyId(doctor.id);
    setFeedback(null);
    const path = `clinicDoctors/${doctor.id}`;
    try {
      await updateDoc(doc(db, 'clinicDoctors', doctor.id), {
        active: !doctor.active,
        updatedAt: serverTimestamp(),
      });
      setFeedback(
        !doctor.active
          ? `تم إعادة إظهار د. ${doctor.doctorName} للمستخدمين.`
          : `تم إخفاء د. ${doctor.doctorName} مؤقتاً من صفحة الحجز.`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    } finally {
      setBusyId(null);
    }
  }

  async function handleDeleteDoctor(doctor: ClinicDoctor) {
    setBusyId(doctor.id);
    setFeedback(null);
    const path = `clinicDoctors/${doctor.id}`;
    try {
      await deleteDoc(doc(db, 'clinicDoctors', doctor.id));
      setFeedback(`تم حذف سجل د. ${doctor.doctorName}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    } finally {
      setBusyId(null);
    }
  }

  async function handleQuickAddDoctor(e: React.FormEvent) {
    e.preventDefault();
    if (
      newName.trim().length < 2 ||
      newAddress.trim().length < 5 ||
      newPhone.trim().length < 7 ||
      newHours.trim().length < 3
    ) {
      return;
    }
    setSavingNew(true);
    setFeedback(null);
    const id = `doc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const path = `clinicDoctors/${id}`;
    try {
      await setDoc(doc(db, 'clinicDoctors', id), {
        doctorName: newName.trim().slice(0, 120),
        specialty: newSpecialty.trim().slice(0, 80),
        address: newAddress.trim().slice(0, 300),
        clinicPhone: newPhone.trim().slice(0, 25),
        bookingHours: newHours.trim().slice(0, 200),
        notes: newNotes.trim().slice(0, 400),
        checkupFeeEgp: 0,
        consultationFeeEgp: 0,
        sanadDiscountPercent: 0,
        workingDays: ['sat', 'sun', 'mon', 'tue', 'wed', 'thu'],
        dailyBookingLimit: 0,
        closedDates: [],
        vacationNote: '',
        communityPartnerBadge: true,
        status: 'approved',
        active: true,
        submittedByUid: supervisorUid,
        rejectionReason: '',
        approvedByName: supervisorName.slice(0, 120),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setNewName('');
      setNewAddress('');
      setNewPhone('');
      setNewHours('');
      setNewNotes('');
      setShowAddForm(false);
      setFeedback('تمت إضافة الدكتور واعتماده مباشرة للظهور في سند عيادة.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    } finally {
      setSavingNew(false);
    }
  }

  async function handleUpdateBookingStatus(
    booking: ClinicBooking,
    nextStatus: ClinicBookingStatus
  ) {
    setBusyId(booking.id);
    const path = `clinicBookings/${booking.id}`;
    try {
      const updates: Record<string, unknown> = {
        status: nextStatus,
        doctorSeen: true,
        statusNote: `تم التحديث بواسطة ${supervisorName.slice(0, 80)}`,
        updatedAt: serverTimestamp(),
      };
      if (nextStatus === 'confirmed') {
        updates.confirmedVisitDate = booking.confirmedVisitDate || booking.preferredDate;
        updates.confirmedVisitTime = booking.confirmedVisitTime || 'حسب مواعيد فتح الحجز بالعيادة';
        updates.confirmedAt = serverTimestamp();
        updates.patientConfirmationSeen = false;
      }
      await updateDoc(doc(db, 'clinicBookings', booking.id), updates);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5">
      {/* Header + Free Community Notice */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700">
            <HeartHandshake className="w-4 h-4" />
            <span>سند عيادة — خدمة مجتمعية مجانية تماماً</span>
          </div>
          <h2 className="font-display text-xl font-extrabold text-[#13202C]">
            إدارة الأطباء وطلبات الانضمام وحجوزات العيادات
          </h2>
          <p className="text-xs text-slate-500">
            مراجعة واعتماد طلبات إضافة الأطباء الجدد وإظهارهم للمستخدمين، ومتابعة حجوزات الكشف الجديد
            والاستشارات.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAddForm((prev) => !prev)}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold transition-colors whitespace-nowrap self-start sm:self-center cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>{showAddForm ? 'إغلاق النموذج' : 'إضافة دكتور معتمد مباشرة'}</span>
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
          <div className="text-[11px] font-bold text-amber-800">طلبات أطباء بانتظار الموافقة</div>
          <div className="font-mono-nums text-2xl font-extrabold text-amber-900 mt-1">
            {pendingDoctorsCount}
          </div>
        </div>
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4">
          <div className="text-[11px] font-bold text-emerald-800">الأطباء المعتمدون والظاهرون</div>
          <div className="font-mono-nums text-2xl font-extrabold text-emerald-900 mt-1">
            {approvedDoctorsCount}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-[11px] font-bold text-slate-500">إجمالي حجوزات المرضى</div>
          <div className="font-mono-nums text-2xl font-extrabold text-[#13202C] mt-1">
            {bookings.length}
          </div>
        </div>
        <div className="bg-sky-50 border border-sky-200 rounded-xl p-4">
          <div className="text-[11px] font-bold text-sky-800">حجوزات بانتظار التأكيد</div>
          <div className="font-mono-nums text-2xl font-extrabold text-sky-900 mt-1">
            {pendingBookingsCount}
          </div>
        </div>
      </div>

      {/* Supervisor Quick-Add Doctor Form */}
      {showAddForm && (
        <form
          onSubmit={handleQuickAddDoctor}
          className="bg-emerald-50/40 border border-emerald-200 rounded-2xl p-5 space-y-4"
        >
          <h3 className="font-display text-sm font-extrabold text-[#13202C]">
            إضافة طبيب واعتماده مباشرة في سند عيادة
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <input
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="اسم الدكتور (مثال: د. محمد علي)"
              className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl"
            />
            <select
              value={newSpecialty}
              onChange={(e) => setNewSpecialty(e.target.value)}
              className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl"
            >
              {CLINIC_SPECIALTIES.filter((s) => s !== 'تخصص آخر').map((spec) => (
                <option key={spec} value={spec}>
                  {spec}
                </option>
              ))}
            </select>
            <input
              type="tel"
              required
              dir="ltr"
              value={newPhone}
              onChange={(e) => setNewPhone(e.target.value)}
              placeholder="رقم العيادة للحجز"
              className="px-3 py-2 text-xs text-right font-mono-nums bg-white border border-slate-200 rounded-xl"
            />
            <input
              type="text"
              required
              value={newAddress}
              onChange={(e) => setNewAddress(e.target.value)}
              placeholder="عنوان العيادة بالتفصيل"
              className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl sm:col-span-2"
            />
            <input
              type="text"
              required
              value={newHours}
              onChange={(e) => setNewHours(e.target.value)}
              placeholder="مواعيد فتح الحجز (مثال: 5 م - 10 م)"
              className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl"
            />
            <input
              type="text"
              value={newNotes}
              onChange={(e) => setNewNotes(e.target.value)}
              placeholder="ملاحظات إضافية (اختياري)"
              className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl sm:col-span-2"
            />
            <button
              type="submit"
              disabled={savingNew}
              className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
            >
              {savingNew ? 'جاري الحفظ...' : 'حفظ واعتماد فوراً'}
            </button>
          </div>
        </form>
      )}

      {feedback && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Sub-tabs & Search */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
            <button
              type="button"
              onClick={() => setInnerTab('doctors')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-md cursor-pointer ${
                innerTab === 'doctors'
                  ? 'bg-white text-[#13202C] shadow-xs'
                  : 'text-slate-600 hover:text-[#13202C]'
              }`}
            >
              <Stethoscope className="w-3.5 h-3.5" />
              <span>الأطباء وطلبات الاعتماد ({doctors.length})</span>
              {pendingDoctorsCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-[#C86D24] text-white font-mono-nums text-[10px]">
                  {pendingDoctorsCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setInnerTab('bookings')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-md cursor-pointer ${
                innerTab === 'bookings'
                  ? 'bg-white text-[#13202C] shadow-xs'
                  : 'text-slate-600 hover:text-[#13202C]'
              }`}
            >
              <CalendarCheck2 className="w-3.5 h-3.5" />
              <span>سجل الحجوزات ({bookings.length})</span>
            </button>
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="بحث بالاسم أو التخصص أو الهاتف..."
              className="w-full pr-9 pl-3 py-2 text-xs bg-[#F8F9FA] border border-slate-200 rounded-xl focus:outline-none focus:border-[#C86D24]"
            />
          </div>
        </div>

        {/* Filter Chips */}
        {innerTab === 'doctors' ? (
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['all', `الكل (${doctors.length})`],
                ['pending', `بانتظار الموافقة (${pendingDoctorsCount})`],
                ['approved', `معتمد (${doctors.filter((d) => d.status === 'approved').length})`],
                ['rejected', `مرفوض (${doctors.filter((d) => d.status === 'rejected').length})`],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setDoctorFilter(key)}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer ${
                  doctorFilter === key
                    ? 'bg-[#13202C] text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['all', `الكل (${bookings.length})`],
                ['pending', `قيد التأكيد (${pendingBookingsCount})`],
                ['confirmed', `مؤكد (${bookings.filter((b) => b.status === 'confirmed').length})`],
                ['completed', `تم الكشف (${bookings.filter((b) => b.status === 'completed').length})`],
                ['cancelled', `ملغي (${bookings.filter((b) => b.status === 'cancelled').length})`],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setBookingFilter(key)}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer ${
                  bookingFilter === key
                    ? 'bg-[#13202C] text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* DOCTORS LIST */}
      {innerTab === 'doctors' && (
        <div className="space-y-3">
          {filteredDoctors.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-xs text-slate-500">
              لا توجد طلبات أطباء مطابقة للفلتر الحالي.
            </div>
          ) : (
            filteredDoctors.map((docItem) => {
              const meta = CLINIC_DOCTOR_STATUS_META[docItem.status];
              return (
                <div
                  key={docItem.id}
                  className={`bg-white border rounded-2xl p-4 sm:p-5 space-y-3 ${
                    docItem.status === 'pending'
                      ? 'border-amber-300 bg-amber-50/20'
                      : 'border-slate-200'
                  }`}
                >
                  <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-display text-base font-extrabold text-[#13202C]">
                          {docItem.doctorName}
                        </h3>
                        <span className="px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold">
                          {docItem.specialty}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-md border text-[11px] font-bold ${meta.bgClass} ${meta.textClass}`}
                        >
                          {meta.label}
                        </span>
                        {docItem.status === 'approved' && !docItem.active && (
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[11px] font-bold">
                            مخفي مؤقتاً
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-[#C86D24]" />
                          {docItem.address}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Phone className="w-3.5 h-3.5 text-emerald-600" />
                          <span dir="ltr" className="font-mono-nums font-bold">
                            {docItem.clinicPhone}
                          </span>
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 text-sky-600" />
                          مواعيد فتح الحجز: {docItem.bookingHours}
                        </span>
                      </div>

                      {((docItem.checkupFeeEgp ?? 0) > 0 ||
                        (docItem.consultationFeeEgp ?? 0) > 0 ||
                        (docItem.sanadDiscountPercent ?? 0) > 0 ||
                        (docItem.dailyBookingLimit ?? 0) > 0) && (
                        <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                          {(docItem.checkupFeeEgp ?? 0) > 0 && (
                            <span className="px-2 py-0.5 rounded bg-slate-100 text-[#13202C] font-mono-nums">
                              سعر الكشف: {docItem.checkupFeeEgp} ج.م
                            </span>
                          )}
                          {(docItem.consultationFeeEgp ?? 0) > 0 && (
                            <span className="px-2 py-0.5 rounded bg-slate-100 text-[#13202C] font-mono-nums">
                              الاستشارة: {docItem.consultationFeeEgp} ج.م
                            </span>
                          )}
                          {(docItem.sanadDiscountPercent ?? 0) > 0 && (
                            <span className="px-2 py-0.5 rounded bg-amber-50 border border-amber-200 text-[#9A4E12] font-mono-nums">
                              خصم عملاء سند: {docItem.sanadDiscountPercent}%
                            </span>
                          )}
                          {(docItem.dailyBookingLimit ?? 0) > 0 && (
                            <span className="px-2 py-0.5 rounded bg-sky-50 border border-sky-200 text-sky-800 font-mono-nums">
                              حد يومي: {docItem.dailyBookingLimit} كشف
                            </span>
                          )}
                        </div>
                      )}

                      {docItem.notes && (
                        <p className="text-xs text-slate-500">ملاحظات: {docItem.notes}</p>
                      )}
                      {docItem.rejectionReason && (
                        <p className="text-xs text-rose-700 font-semibold">
                          سبب الرفض: {docItem.rejectionReason}
                        </p>
                      )}
                    </div>

                    {/* Action Controls */}
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {docItem.status !== 'approved' && (
                        <button
                          type="button"
                          disabled={busyId === docItem.id}
                          onClick={() => void handleApproveDoctor(docItem)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          <span>موافقة وإظهار للمستخدمين</span>
                        </button>
                      )}

                      {docItem.status === 'pending' && (
                        <button
                          type="button"
                          disabled={busyId === docItem.id}
                          onClick={() => {
                            setRejectingDoctorId(
                              rejectingDoctorId === docItem.id ? null : docItem.id
                            );
                            setRejectReasonDraft('');
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold cursor-pointer"
                        >
                          <XCircle className="w-4 h-4" />
                          <span>رفض</span>
                        </button>
                      )}

                      {docItem.status === 'approved' && (
                        <button
                          type="button"
                          disabled={busyId === docItem.id}
                          onClick={() => void handleToggleDoctorVisibility(docItem)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#13202C] text-xs font-bold cursor-pointer"
                        >
                          {docItem.active ? (
                            <>
                              <EyeOff className="w-3.5 h-3.5" />
                              <span>إخفاء مؤقت</span>
                            </>
                          ) : (
                            <>
                              <Eye className="w-3.5 h-3.5" />
                              <span>إعادة إظهار</span>
                            </>
                          )}
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={busyId === docItem.id}
                        onClick={() => void handleDeleteDoctor(docItem)}
                        title="حذف السجل"
                        className="p-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {rejectingDoctorId === docItem.id && (
                    <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-slate-100">
                      <input
                        type="text"
                        value={rejectReasonDraft}
                        onChange={(e) => setRejectReasonDraft(e.target.value)}
                        placeholder="اكتب سبب الرفض (يظهر للطبيب لتعديله)..."
                        className="flex-1 px-3 py-2 text-xs bg-[#F8F9FA] border border-rose-200 rounded-xl"
                      />
                      <button
                        type="button"
                        disabled={busyId === docItem.id}
                        onClick={() => void handleConfirmRejectDoctor(docItem)}
                        className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
                      >
                        تأكيد الرفض
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* BOOKINGS LIST */}
      {innerTab === 'bookings' && (
        <div className="space-y-3">
          {filteredBookings.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-xs text-slate-500">
              لا توجد حجوزات مطابقة للفلتر الحالي.
            </div>
          ) : (
            filteredBookings.map((bk) => {
              const statusMeta = CLINIC_BOOKING_STATUS_META[bk.status];
              const visitMeta = CLINIC_VISIT_TYPE_LABELS[bk.visitType];
              return (
                <div
                  key={bk.id}
                  className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3"
                >
                  <div className="space-y-1 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono-nums font-extrabold text-[#C86D24]">
                        {bk.bookingNumber}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-[#13202C] font-bold">
                        {visitMeta.label}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded border font-bold ${statusMeta.bgClass} ${statusMeta.textClass}`}
                      >
                        {statusMeta.label}
                      </span>
                    </div>
                    <div className="font-bold text-[#13202C]">
                      المريض: {bk.patientName} (
                      <span dir="ltr" className="font-mono-nums">
                        {bk.patientPhone}
                      </span>
                      ) ← {bk.doctorName} ({bk.doctorSpecialty})
                    </div>
                    <div className="text-slate-500">
                      التاريخ المطلوب: <strong className="font-mono-nums">{bk.preferredDate}</strong> ·
                      هاتف العيادة:{' '}
                      <span dir="ltr" className="font-mono-nums">
                        {bk.clinicPhone}
                      </span>
                    </div>
                    {(bk.confirmedVisitDate || bk.confirmedVisitTime) && (
                      <div className="text-emerald-800 font-bold">
                        ميعاد الزيارة المؤكد:{' '}
                        <span className="font-mono-nums">
                          {bk.confirmedVisitDate || bk.preferredDate}
                        </span>
                        {bk.confirmedVisitTime ? ` · ${bk.confirmedVisitTime}` : ''}
                        {(bk.queueNumber ?? 0) > 0 ? ` · رقم الدور #${bk.queueNumber}` : ''}
                      </div>
                    )}
                    {bk.attendanceStatus === 'confirmed_coming' && (
                      <div className="text-emerald-700 font-bold">✓ المريض أكد حضوره للموعد</div>
                    )}
                    {bk.status === 'cancelled' && bk.cancellationReason && (
                      <div className="text-rose-700 font-semibold">
                        سبب الإلغاء ({bk.cancelledByRole === 'patient' ? 'بواسطة المريض' : 'العيادة'}):{' '}
                        {bk.cancellationReason}
                      </div>
                    )}
                    {bk.patientNotes && (
                      <div className="text-slate-600">ملاحظات: {bk.patientNotes}</div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    {(['pending', 'confirmed', 'completed', 'cancelled'] as ClinicBookingStatus[]).map(
                      (st) => (
                        <button
                          key={st}
                          type="button"
                          disabled={busyId === bk.id || bk.status === st}
                          onClick={() => void handleUpdateBookingStatus(bk, st)}
                          className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-50 ${
                            bk.status === st
                              ? 'bg-[#13202C] text-white'
                              : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                          }`}
                        >
                          {CLINIC_BOOKING_STATUS_META[st].label}
                        </button>
                      )
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
