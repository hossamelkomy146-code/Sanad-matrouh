import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  Hammer,
  MapPin,
  PauseCircle,
  Phone,
  PlayCircle,
  Plus,
  ShieldCheck,
  Trash2,
  Truck,
  X,
  XCircle,
} from 'lucide-react';
import { deleteDoc, doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { triggerHaptic } from '../utils/appExperience';
import { useLanguage } from '../i18n/LanguageContext';
import {
  MOVING_PROVIDER_SPECIALTY_LABELS,
  MovingProvider,
  MovingProviderSpecialty,
  UserProfile,
} from '../types';

interface MovingProviderPortalPanelProps {
  userUid: string | null;
  isVerifiedUser: boolean;
  isSupervisor: boolean;
  userDisplayName: string | null;
  userProfile: UserProfile | null;
  providers: MovingProvider[];
  myProviders: MovingProvider[];
  onRequestAuth: () => void;
}

const SPECIALTY_OPTIONS: MovingProviderSpecialty[] = [
  'full_moving',
  'carpentry_assembly',
  'winch_lift',
  'packing_crew',
];

export function MovingProviderPortalPanel({
  userUid,
  isVerifiedUser,
  isSupervisor,
  userDisplayName,
  userProfile,
  providers,
  myProviders,
  onRequestAuth,
}: MovingProviderPortalPanelProps) {
  const { isEn } = useLanguage();

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [companyName, setCompanyName] = useState('');
  const [specialty, setSpecialty] = useState<MovingProviderSpecialty>('full_moving');
  const [phone, setPhone] = useState(userProfile?.phone || '');
  const [coverageArea, setCoverageArea] = useState('مرسى مطروح والساحل الشمالي');
  const [vehicleInfo, setVehicleInfo] = useState('');
  const [hasWinch, setHasWinch] = useState(false);
  const [hasCarpenters, setHasCarpenters] = useState(true);
  const [priceNote, setPriceNote] = useState('');

  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [rejectDrafts, setRejectDrafts] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);

  const visibleList = useMemo(() => {
    if (isSupervisor) return providers;
    return myProviders;
  }, [isSupervisor, providers, myProviders]);

  const pendingCount = useMemo(
    () => providers.filter((p) => p.status === 'pending').length,
    [providers]
  );

  function resetForm() {
    setEditingId(null);
    setCompanyName('');
    setSpecialty('full_moving');
    setPhone(userProfile?.phone || '');
    setCoverageArea('مرسى مطروح والساحل الشمالي');
    setVehicleInfo('');
    setHasWinch(false);
    setHasCarpenters(true);
    setPriceNote('');
  }

  function startEdit(provider: MovingProvider) {
    setEditingId(provider.id);
    setCompanyName(provider.companyName);
    setSpecialty(provider.specialty);
    setPhone(provider.phone);
    setCoverageArea(provider.coverageArea);
    setVehicleInfo(provider.vehicleInfo);
    setHasWinch(provider.hasWinch);
    setHasCarpenters(provider.hasCarpenters);
    setPriceNote(provider.priceNote);
    setShowForm(true);
    setFeedback(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    if (!userUid || !isVerifiedUser) {
      onRequestAuth();
      return;
    }
    const cleanCompany = companyName.trim().slice(0, 120);
    const cleanPhone = phone.trim().slice(0, 25);
    const cleanCoverage = coverageArea.trim().slice(0, 200);
    const cleanVehicle = vehicleInfo.trim().slice(0, 180);
    const cleanPriceNote = priceNote.trim().slice(0, 300);
    const cleanOwner = (userProfile?.fullName || userDisplayName || 'شريك نقل عفش')
      .trim()
      .slice(0, 120);

    if (cleanCompany.length < 2) {
      setFeedback({
        type: 'error',
        msg: isEn
          ? 'Please enter the company or crew name (at least 2 characters).'
          : 'يرجى كتابة اسم شركة النقل أو طاقم النجارين (حرفين على الأقل).',
      });
      return;
    }
    if (cleanPhone.length < 8) {
      setFeedback({
        type: 'error',
        msg: isEn ? 'Please enter a valid contact phone number.' : 'يرجى إدخال رقم هاتف صحيح للتواصل.',
      });
      return;
    }
    if (cleanCoverage.length < 3) {
      setFeedback({
        type: 'error',
        msg: isEn
          ? 'Please specify your coverage area in Matrouh or other governorates.'
          : 'يرجى تحديد نطاق التغطية (مثال: مرسى مطروح / الساحل / الإسكندرية).',
      });
      return;
    }

    setSaving(true);
    try {
      if (editingId) {
        await updateDoc(doc(db, 'movingProviders', editingId), {
          companyName: cleanCompany,
          specialty,
          phone: cleanPhone,
          coverageArea: cleanCoverage,
          vehicleInfo: cleanVehicle,
          hasWinch,
          hasCarpenters,
          priceNote: cleanPriceNote,
          updatedAt: serverTimestamp(),
        });
        triggerHaptic('success');
        setFeedback({
          type: 'success',
          msg: isEn ? 'Partner crew profile updated.' : 'تم تحديث بيانات فريق النقل بنجاح.',
        });
        resetForm();
        setShowForm(false);
      } else {
        const providerId = `mvpr_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        const directApprove = isSupervisor;
        await setDoc(doc(db, 'movingProviders', providerId), {
          companyName: cleanCompany,
          specialty,
          ownerUid: userUid,
          ownerName: cleanOwner.length >= 2 ? cleanOwner : 'شريك نقل عفش',
          phone: cleanPhone,
          coverageArea: cleanCoverage,
          vehicleInfo: cleanVehicle,
          hasWinch,
          hasCarpenters,
          priceNote: cleanPriceNote,
          status: directApprove ? 'approved' : 'pending',
          active: directApprove,
          rejectionReason: '',
          approvedByName: directApprove ? cleanOwner : '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        triggerHaptic('success');
        setFeedback({
          type: 'success',
          msg: directApprove
            ? isEn
              ? 'Moving partner added and approved immediately.'
              : 'تمت إضافة واعتماد شركة/طاقم النقل فوراً وأصبح متاحاً للعملاء.'
            : isEn
              ? 'Registration submitted! Sanad supervisors will review and activate your team shortly.'
              : 'تم إرسال طلب الانضمام بنجاح! سيراجع فريق إشراف سند البيانات وتفعيلكم لاستقبال طلبات النقل.',
        });
        resetForm();
        setShowForm(false);
      }
    } catch (err) {
      handleFirestoreError(
        err,
        editingId ? OperationType.UPDATE : OperationType.CREATE,
        'movingProviders'
      );
      setFeedback({
        type: 'error',
        msg: isEn
          ? 'Could not save partner details. Make sure your account is verified.'
          : 'تعذر حفظ البيانات — تأكد من توثيق حسابك وحاول مرة أخرى.',
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleSupervisorUpdate(
    provider: MovingProvider,
    updates: Partial<Pick<MovingProvider, 'status' | 'active' | 'rejectionReason'>>
  ) {
    if (!isSupervisor) return;
    setBusyId(provider.id);
    try {
      const approverName = (userProfile?.fullName || userDisplayName || 'إشراف سند').slice(0, 120);
      await updateDoc(doc(db, 'movingProviders', provider.id), {
        ...updates,
        ...(updates.status === 'approved' ? { approvedByName: approverName, rejectionReason: '' } : {}),
        updatedAt: serverTimestamp(),
      });
      triggerHaptic('success');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `movingProviders/${provider.id}`);
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(providerId: string) {
    if (!isSupervisor) return;
    setBusyId(providerId);
    try {
      await deleteDoc(doc(db, 'movingProviders', providerId));
      triggerHaptic('success');
      setConfirmDeleteId(null);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `movingProviders/${providerId}`);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="text-xs font-semibold text-slate-500">
            <span>{isEn ? 'Sanad Moving Network' : 'شبكة شركاء سند لنقل العفش'}</span>
            <span aria-hidden="true" className="mx-1.5">·</span>
            <span>
              {isSupervisor
                ? isEn
                  ? `${providers.length} registered · ${pendingCount} pending review`
                  : `${providers.length} فريق مسجل · ${pendingCount} بانتظار الاعتماد`
                : isEn
                  ? 'Closed trucks, hydraulic winches & assembly carpenters'
                  : 'سيارات مغلقة · أوناش رفع · نجارو فك وتركيب'}
            </span>
          </div>
          <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#13202C]">
            {isSupervisor
              ? isEn
                ? 'Manage Partner Moving Companies & Carpentry Crews'
                : 'إدارة شركات النقل وأوناش الرفع وطواقم النجارين الشريكة'
              : isEn
                ? 'Join as a Moving Truck, Winch, or Carpentry Assembly Partner'
                : 'انضم لشبكة سند كشركة نقل عفش أو ونش رفع أو طاقم نجارين'}
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 max-w-2xl">
            {isEn
              ? 'Register your moving truck, hydraulic winch, or disassembly/assembly crew to receive scheduled bookings from households and verified employees across Matrouh.'
              : 'سجّل سياراتك المغلقة أو ونش رفع الأثاث أو طاقم النجارين لاستقبال طلبات نقل العفش والفك والتركيب من أهالي وموظفي مطروح بتحصيل مضمون.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            if (!userUid || !isVerifiedUser) {
              onRequestAuth();
              return;
            }
            if (showForm) {
              resetForm();
              setShowForm(false);
            } else {
              resetForm();
              setShowForm(true);
            }
          }}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
        >
          {showForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          <span>
            {showForm
              ? isEn
                ? 'Close Form'
                : 'إغلاق النموذج'
              : isSupervisor
                ? isEn
                  ? 'Add Approved Crew'
                  : 'إضافة فريق نقل معتمد'
                : isEn
                  ? 'Register Your Crew'
                  : 'سجّل شركتك / طاقمك الآن'}
          </span>
        </button>
      </div>

      {feedback && (
        <div
          className={`rounded-xl px-4 py-3 text-xs sm:text-sm font-semibold border ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-rose-50 border-rose-200 text-rose-900'
          }`}
        >
          {feedback.msg}
        </div>
      )}

      {/* Registration / Edit Form */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5"
        >
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <h3 className="font-display text-base font-extrabold text-[#13202C]">
              {editingId
                ? isEn
                  ? 'Edit Moving Partner Profile'
                  : 'تعديل بيانات شركة / طاقم النقل'
                : isSupervisor
                  ? isEn
                    ? 'Add Partner Crew (Approved Immediately)'
                    : 'إضافة فريق نقل جديد (يُعتمد فوراً)'
                  : isEn
                    ? 'Partner Moving Crew Application'
                    : 'نموذج انضمام شركة نقل عفش أو طاقم فك وتركيب'}
            </h3>
            <button
              type="button"
              onClick={() => {
                resetForm();
                setShowForm(false);
              }}
              className="p-1.5 text-slate-400 hover:text-[#13202C] rounded-lg cursor-pointer"
              aria-label={isEn ? 'Close' : 'إغلاق'}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-[#13202C]">
                {isEn ? 'Company / Crew Name *' : 'اسم شركة النقل أو طاقم النجارين *'}
              </label>
              <input
                type="text"
                required
                maxLength={120}
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder={isEn ? 'e.g. Al-Amana Moving Matrouh' : 'مثال: شركة الأمانة لنقل الأثاث بمطروح'}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-[#13202C] focus:outline-none focus:border-[#C86D24]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-[#13202C]">
                {isEn ? 'Primary Specialty *' : 'التخصص الرئيسي *'}
              </label>
              <select
                value={specialty}
                onChange={(e) => setSpecialty(e.target.value as MovingProviderSpecialty)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-[#13202C] focus:outline-none focus:border-[#C86D24]"
              >
                {SPECIALTY_OPTIONS.map((sp) => (
                  <option key={sp} value={sp}>
                    {isEn ? MOVING_PROVIDER_SPECIALTY_LABELS[sp].en : MOVING_PROVIDER_SPECIALTY_LABELS[sp].ar}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-[#13202C]">
                {isEn ? 'Contact Phone *' : 'رقم التواصل المباشر (موبايل / واتساب) *'}
              </label>
              <input
                type="tel"
                required
                maxLength={25}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="01xxxxxxxxx"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-mono-nums text-[#13202C] focus:outline-none focus:border-[#C86D24]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-[#13202C]">
                {isEn ? 'Coverage Area *' : 'نطاق التغطية والمناطق *'}
              </label>
              <input
                type="text"
                required
                maxLength={200}
                value={coverageArea}
                onChange={(e) => setCoverageArea(e.target.value)}
                placeholder={isEn ? 'Matrouh, North Coast, Alexandria' : 'مرسى مطروح، الساحل الشمالي، الإسكندرية، القاهرة'}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-[#13202C] focus:outline-none focus:border-[#C86D24]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-[#13202C]">
                {isEn ? 'Fleet & Equipment Info' : 'نوع السيارات والمعدات المتوفرة'}
              </label>
              <input
                type="text"
                maxLength={180}
                value={vehicleInfo}
                onChange={(e) => setVehicleInfo(e.target.value)}
                placeholder={isEn ? '2 closed box trucks + 4 workers' : 'مثال: سيارتان صندوق مغلق + 5 عمال مدربين'}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-[#13202C] focus:outline-none focus:border-[#C86D24]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-[#13202C]">
                {isEn ? 'Pricing & Service Notes' : 'ملاحظات التسعير أو العروض (اختياري)'}
              </label>
              <input
                type="text"
                maxLength={300}
                value={priceNote}
                onChange={(e) => setPriceNote(e.target.value)}
                placeholder={isEn ? 'e.g. Full apartment move from 1200 EGP' : 'مثال: نقل شقة داخل مطروح يبدأ من 1100 ج.م شامل العمال'}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-[#13202C] focus:outline-none focus:border-[#C86D24]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-1">
            <label className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#13202C] cursor-pointer">
              <input
                type="checkbox"
                checked={hasCarpenters}
                onChange={(e) => setHasCarpenters(e.target.checked)}
                className="w-4 h-4 accent-[#C86D24] rounded"
              />
              <span>{isEn ? 'Includes disassembly & assembly carpenters' : 'يتوفر نجارون لفك وتركيب الغرف والمطابخ'}</span>
            </label>

            <label className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#13202C] cursor-pointer">
              <input
                type="checkbox"
                checked={hasWinch}
                onChange={(e) => setHasWinch(e.target.checked)}
                className="w-4 h-4 accent-[#C86D24] rounded"
              />
              <span>{isEn ? 'Has hydraulic furniture lifting winch' : 'يتوفر ونش رفع أثاث هيدروليك للأدوار العليا'}</span>
            </label>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => {
                resetForm();
                setShowForm(false);
              }}
              className="px-4 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              {isEn ? 'Cancel' : 'إلغاء'}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#13202C] hover:bg-slate-800 disabled:opacity-50 text-white text-xs sm:text-sm font-bold cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>
                {saving
                  ? isEn
                    ? 'Saving...'
                    : 'جاري الحفظ...'
                  : editingId
                    ? isEn
                      ? 'Save Changes'
                      : 'حفظ التعديلات'
                    : isEn
                      ? 'Submit Partner Registration'
                      : 'إرسال التسجيل'}
              </span>
            </button>
          </div>
        </form>
      )}

      {/* Partner Directory / Management List */}
      {visibleList.length === 0 ? (
        <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-8 text-center space-y-2">
          <Truck className="w-8 h-8 text-slate-400 mx-auto" />
          <p className="text-sm font-bold text-[#13202C]">
            {isSupervisor
              ? isEn
                ? 'No partner moving companies registered yet.'
                : 'لا توجد شركات نقل عفش أو طواقم نجارين مسجلة حتى الآن.'
              : isEn
                ? 'You have not registered a moving team yet.'
                : 'لم تقم بتسجيل شركة نقل عفش أو طاقم فك وتركيب بعد.'}
          </p>
          <p className="text-xs text-slate-500">
            {isEn
              ? 'Click the registration button above to list your trucks, winch, or carpentry team.'
              : 'اضغط على زر التسجيل بالأعلى لإضافة سياراتك أو طاقم النجارين واستقبال الطلبات.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {visibleList.map((provider) => {
            const specLabel = isEn
              ? MOVING_PROVIDER_SPECIALTY_LABELS[provider.specialty]?.en
              : MOVING_PROVIDER_SPECIALTY_LABELS[provider.specialty]?.ar;
            const statusText =
              provider.status === 'approved'
                ? provider.active
                  ? isEn
                    ? 'Approved & Active'
                    : 'معتمد ونشط'
                  : isEn
                    ? 'Approved (Paused)'
                    : 'معتمد (متوقف مؤقتاً)'
                : provider.status === 'rejected'
                  ? isEn
                    ? 'Rejected'
                    : 'مرفوض'
                  : isEn
                    ? 'Pending Review'
                    : 'بانتظار مراجعة المشرف';
            const statusColor =
              provider.status === 'approved' && provider.active
                ? 'text-emerald-700'
                : provider.status === 'rejected'
                  ? 'text-rose-700'
                  : 'text-amber-700';

            const canEdit = isSupervisor || (userUid !== null && provider.ownerUid === userUid);
            const isBusy = busyId === provider.id;

            return (
              <div
                key={provider.id}
                className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-xs text-slate-500 flex flex-wrap items-center gap-1.5">
                        <span className={`font-bold ${statusColor}`}>{statusText}</span>
                        <span aria-hidden="true">·</span>
                        <span>{specLabel}</span>
                      </div>
                      <h4 className="font-display text-base font-extrabold text-[#13202C] mt-0.5 truncate">
                        {provider.companyName}
                      </h4>
                    </div>
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => startEdit(provider)}
                        className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:text-[#13202C] hover:bg-slate-50 shrink-0 cursor-pointer"
                        title={isEn ? 'Edit details' : 'تعديل البيانات'}
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  <div className="space-y-1.5 text-xs text-slate-600">
                    <div className="flex items-center gap-2">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>{provider.coverageArea}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="font-mono-nums">{provider.phone}</span>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span>{provider.ownerName}</span>
                    </div>
                    {provider.vehicleInfo && (
                      <div className="flex items-center gap-2">
                        <Truck className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>{provider.vehicleInfo}</span>
                      </div>
                    )}
                    <div className="flex items-center gap-2 text-slate-700 font-semibold">
                      <Hammer className="w-3.5 h-3.5 text-[#C86D24] shrink-0" />
                      <span>
                        {[
                          provider.hasCarpenters
                            ? isEn
                              ? 'Assembly carpenters'
                              : 'نجارو فك وتركيب'
                            : null,
                          provider.hasWinch
                            ? isEn
                              ? 'Hydraulic winch'
                              : 'ونش رفع هيدروليك'
                            : null,
                        ]
                          .filter(Boolean)
                          .join(' · ') || (isEn ? 'Standard moving crew' : 'طاقم نقل وتحميل')}
                      </span>
                    </div>
                    {provider.priceNote && (
                      <p className="text-xs text-slate-500 pt-1">{provider.priceNote}</p>
                    )}
                    {provider.rejectionReason && provider.status === 'rejected' && (
                      <p className="text-xs text-rose-700 font-semibold pt-1">
                        {isEn ? 'Rejection note: ' : 'سبب الرفض: '}
                        {provider.rejectionReason}
                      </p>
                    )}
                  </div>
                </div>

                {isSupervisor && (
                  <div className="pt-3 border-t border-slate-100 space-y-2.5">
                    {provider.status === 'pending' && (
                      <input
                        type="text"
                        maxLength={300}
                        value={rejectDrafts[provider.id] || ''}
                        onChange={(e) =>
                          setRejectDrafts((prev) => ({ ...prev, [provider.id]: e.target.value }))
                        }
                        placeholder={
                          isEn
                            ? 'Optional rejection reason before rejecting...'
                            : 'سبب الرفض (اختياري في حالة الرفض)...'
                        }
                        className="w-full px-3 py-1.5 rounded-lg border border-slate-200 text-xs text-[#13202C]"
                      />
                    )}
                    <div className="flex flex-wrap items-center gap-2">
                      {provider.status !== 'approved' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            handleSupervisorUpdate(provider, { status: 'approved', active: true })
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>{isEn ? 'Approve' : 'اعتماد وتفعيل'}</span>
                        </button>
                      )}
                      {provider.status === 'approved' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            handleSupervisorUpdate(provider, { active: !provider.active })
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-50 text-xs font-bold text-[#13202C] cursor-pointer"
                        >
                          {provider.active ? (
                            <>
                              <PauseCircle className="w-3.5 h-3.5 text-amber-600" />
                              <span>{isEn ? 'Pause' : 'إيقاف مؤقت'}</span>
                            </>
                          ) : (
                            <>
                              <PlayCircle className="w-3.5 h-3.5 text-emerald-600" />
                              <span>{isEn ? 'Resume' : 'إعادة التفعيل'}</span>
                            </>
                          )}
                        </button>
                      )}
                      {provider.status === 'pending' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            handleSupervisorUpdate(provider, {
                              status: 'rejected',
                              active: false,
                              rejectionReason: (rejectDrafts[provider.id] || '').trim().slice(0, 300),
                            })
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50 disabled:opacity-50 text-xs font-bold cursor-pointer"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>{isEn ? 'Reject' : 'رفض'}</span>
                        </button>
                      )}

                      {confirmDeleteId === provider.id ? (
                        <div className="inline-flex items-center gap-1.5 ms-auto">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleDelete(provider.id)}
                            className="px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
                          >
                            {isEn ? 'Confirm Delete' : 'تأكيد الحذف'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 cursor-pointer"
                          >
                            {isEn ? 'Cancel' : 'تراجع'}
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(provider.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-500 hover:text-rose-700 hover:bg-rose-50 ms-auto cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>{isEn ? 'Delete' : 'حذف'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
